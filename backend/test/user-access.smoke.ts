import { ForbiddenException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { strict as assert } from 'node:assert';
import { randomUUID } from 'node:crypto';
import dataSource from '../src/database/data-source';
import {
  RequesterType,
  Reservation,
  ReservationStatus,
} from '../src/reservations/entities/reservation.entity';
import { Role, User } from '../src/users/entities/user.entity';
import {
  AccessAction,
  UserAccessEvent,
} from '../src/users/access/user-access-event.entity';
import { UserAccessService } from '../src/users/access/user-access.service';

/**
 * Gestão de acesso no MySQL real, inclusive dois admins se rebaixando ao mesmo
 * tempo. Requer banco vazio e descartável semispe_users_test_*, criado fora.
 */
async function main(): Promise<void> {
  assert.match(
    process.env.DB_DATABASE ?? '',
    /^semispe_users_test_[a-z0-9_]+$/,
  );
  await dataSource.initialize();
  try {
    await dataSource.runMigrations();
    const users = dataSource.getRepository(User);
    const account = (name: string, role: Role) =>
      users.save(
        users.create({
          name,
          email: `${randomUUID()}@example.com`,
          password: 'hash-de-teste',
          role,
        }),
      );
    const module = await Test.createTestingModule({
      providers: [
        UserAccessService,
        { provide: getRepositoryToken(User), useValue: users },
        {
          provide: getRepositoryToken(UserAccessEvent),
          useValue: dataSource.getRepository(UserAccessEvent),
        },
      ],
    }).compile();
    const access = module.get(UserAccessService);

    const ana = await account('Ana Admin', Role.ADMIN);
    const bruno = await account('Bruno Admin', Role.ADMIN);
    const carla = await account('Carla 50% Usuária', Role.USER);

    // Promover, desativar e reativar, com histórico.
    await access.changeRole(ana.id, carla.id, Role.ADMIN);
    const deactivated = await access.changeStatus(ana.id, carla.id, false);
    assert.ok(deactivated.deactivatedAt instanceof Date);
    assert.equal(
      (await users.findOneByOrFail({ id: carla.id })).tokenVersion,
      1,
    );
    await access.changeStatus(bruno.id, carla.id, true);
    await access.changeRole(ana.id, carla.id, Role.USER);

    await dataSource.getRepository(Reservation).save(
      dataSource.getRepository(Reservation).create({
        userId: carla.id,
        spaceId: (
          await dataSource.query<{ id: number }[]>(
            'SELECT id FROM spaces ORDER BY id LIMIT 1',
          )
        )[0].id,
        requester: {
          name: 'Carla',
          email: 'carla@example.com',
          phone: '98999999999',
          type: RequesterType.PERSON,
          institution: null,
          document: '12345678901',
        },
        date: '2099-06-10',
        startTime: '09:00',
        endTime: '10:00',
        participants: 1,
        eventType: 'Reunião',
        equipment: [],
        needsItSupport: false,
        subject: 'Teste de acesso',
        consent: true,
        status: ReservationStatus.PENDING,
      }),
    );
    const details = await access.details(carla.id);
    assert.equal(details.reservations, 1);
    assert.equal(details.ideas, 0);
    assert.deepEqual(
      details.events.map((event) => [event.action, event.actor?.name]),
      [
        [AccessAction.DEMOTED, 'Ana Admin'],
        [AccessAction.REACTIVATED, 'Bruno Admin'],
        [AccessAction.DEACTIVATED, 'Ana Admin'],
        [AccessAction.PROMOTED, 'Ana Admin'],
      ],
    );

    // Busca com % é texto literal.
    const percent = await access.list({ search: '%', page: 1, limit: 20 });
    assert.deepEqual(
      percent.items.map((item) => item.id),
      [carla.id],
    );
    const inactive = await access.list({
      status: 'inactive',
      page: 1,
      limit: 20,
    });
    assert.equal(inactive.total, 0);

    // Dois admins se rebaixando ao mesmo tempo: só um consegue.
    const results = await Promise.allSettled([
      access.changeRole(ana.id, bruno.id, Role.USER),
      access.changeRole(bruno.id, ana.id, Role.USER),
    ]);
    assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1);
    const rejected = results.find(
      (r): r is PromiseRejectedResult => r.status === 'rejected',
    );
    // Recusa pela regra, não por deadlock: quem pediu já não é admin ativo.
    assert.ok(rejected?.reason instanceof ForbiddenException);
    assert.equal(
      rejected.reason.message,
      'Sua conta não tem mais permissão de administrador.',
    );
    const remaining = await users.findBy({ role: Role.ADMIN });
    assert.equal(remaining.length, 1);
    console.log(
      'Concorrência: um rebaixamento aceito, o outro recusado (403).',
    );
    await module.close();
  } finally {
    await dataSource.destroy();
  }
  console.log('Gestão de acesso no MySQL: OK.');
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
