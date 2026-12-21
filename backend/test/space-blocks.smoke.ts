import { ConflictException } from '@nestjs/common';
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
import {
  BlockReason,
  SpaceBlock,
} from '../src/spaces/blocks/space-block.entity';
import { SpaceBlocksService } from '../src/spaces/blocks/space-blocks.service';
import { Space } from '../src/spaces/entities/space.entity';
import { SpacesService } from '../src/spaces/spaces.service';
import { User } from '../src/users/entities/user.entity';

/** Bloqueios no MySQL real: horário sem deslocamento de fuso, conflitos e recorte da agenda. */
async function main(): Promise<void> {
  if (process.env.NODE_ENV !== 'development') {
    throw new Error(
      'Execute este teste apenas no ambiente local de desenvolvimento.',
    );
  }
  await dataSource.initialize();
  const spaces = dataSource.getRepository(Space);
  const users = dataSource.getRepository(User);
  const reservations = dataSource.getRepository(Reservation);
  const marker = `Teste automático de bloqueios ${randomUUID()}`;
  let spaceId: number | undefined;
  let userId: number | undefined;
  try {
    const space = await spaces.save(
      spaces.create({ name: marker, capacity: 10 }),
    );
    spaceId = space.id;
    const user = await users.save(
      users.create({
        name: 'Admin de teste dos bloqueios',
        email: `${randomUUID()}@example.com`,
        password: 'hash-de-teste',
      }),
    );
    userId = user.id;
    const module = await Test.createTestingModule({
      providers: [
        SpacesService,
        SpaceBlocksService,
        { provide: getRepositoryToken(Space), useValue: spaces },
        {
          provide: getRepositoryToken(SpaceBlock),
          useValue: dataSource.getRepository(SpaceBlock),
        },
      ],
    }).compile();
    const blocks = module.get(SpaceBlocksService);
    try {
      const created = await blocks.create(
        space.id,
        {
          startAt: '2099-06-10T14:00',
          endAt: '2099-06-12T09:30',
          reason: BlockReason.MAINTENANCE,
        },
        user.id,
      );
      const [listed] = await blocks.findForSpace(space.id);
      assert.equal(listed.id, created.id);
      assert.equal(listed.startAt, '2099-06-10T14:00');
      assert.equal(listed.endAt, '2099-06-12T09:30');
      assert.deepEqual(listed.createdBy, {
        id: user.id,
        name: 'Admin de teste dos bloqueios',
      });

      const reservation = (
        status: ReservationStatus,
        date: string,
        startTime: string,
        endTime: string,
      ) =>
        reservations.create({
          userId: null,
          spaceId: space.id,
          requester: {
            name: 'Teste',
            email: 'teste@example.com',
            phone: '98999999999',
            type: RequesterType.PERSON,
            institution: null,
            document: '12345678901',
          },
          date,
          startTime,
          endTime,
          participants: 1,
          eventType: 'Reunião',
          equipment: [],
          needsItSupport: false,
          subject: marker,
          consent: true,
          status,
        });
      await reservations.save([
        reservation(ReservationStatus.APPROVED, '2099-06-11', '09:00', '10:00'),
        reservation(ReservationStatus.PENDING, '2099-06-12', '09:00', '10:00'),
        // Começa quando o bloqueio termina: encostar não conflita.
        reservation(ReservationStatus.PENDING, '2099-06-12', '09:30', '10:00'),
        reservation(ReservationStatus.REJECTED, '2099-06-11', '11:00', '12:00'),
      ]);
      assert.deepEqual(
        await blocks.conflicts(
          space.id,
          '2099-06-10T14:00',
          '2099-06-12T09:30',
        ),
        { pending: 1, approved: 1 },
      );

      assert.deepEqual(await blocks.blockedSlotsOn(space.id, '2099-06-11'), [
        { startTime: '00:00:00', endTime: '23:59:59' },
      ]);
      assert.deepEqual(await blocks.blockedSlotsOn(space.id, '2099-06-12'), [
        { startTime: '00:00:00', endTime: '09:30:00' },
      ]);
      assert.deepEqual(await blocks.blockedSlotsOn(space.id, '2099-06-13'), []);

      await dataSource.transaction(async (manager) => {
        await assert.rejects(
          () =>
            blocks.assertNotBlocked(manager, {
              spaceId: space.id,
              date: '2099-06-12',
              startTime: '09:00',
              endTime: '10:00',
            }),
          ConflictException,
        );
        await blocks.assertNotBlocked(manager, {
          spaceId: space.id,
          date: '2099-06-12',
          startTime: '09:30',
          endTime: '10:00',
        });
      });

      await assert.rejects(
        () =>
          blocks.create(
            space.id,
            {
              startAt: '2099-06-12T09:00',
              endAt: '2099-06-12T12:00',
              reason: BlockReason.OTHER,
            },
            user.id,
          ),
        ConflictException,
      );

      await blocks.remove(space.id, created.id);
      assert.deepEqual(await blocks.findForSpace(space.id), []);
    } finally {
      await module.close();
    }
  } finally {
    try {
      await reservations.delete({ subject: marker });
      if (spaceId) await spaces.delete(spaceId);
      if (userId) await users.delete(userId);
      assert.equal(await spaces.countBy({ name: marker }), 0);
    } finally {
      await dataSource.destroy();
    }
  }
  console.log(
    'Bloqueios de espaços no MySQL: OK. Registros de teste removidos.',
  );
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
