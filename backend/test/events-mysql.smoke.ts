import { INestApplication, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { strict as assert } from 'node:assert';
import type { Server } from 'node:http';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import dataSource from '../src/database/data-source';
import { Event, EventCategory } from '../src/events/entities/event.entity';
import { todayInSaoLuis } from '../src/events/events.service';
import { Role, User } from '../src/users/entities/user.entity';

async function main() {
  assert.match(
    process.env.DB_DATABASE ?? '',
    /^semispe_events_test_[a-z0-9_]+$/,
  );
  assert.equal(process.env.NODE_ENV, 'production');
  let app: INestApplication<Server> | undefined;
  try {
    await dataSource.initialize();
    const migrations = await dataSource.runMigrations();
    const eventsIndex = migrations.findIndex(
      (migration) => migration.name === 'CreateEvents1795900000000',
    );
    assert.ok(eventsIndex >= 0);
    assert.equal((await dataSource.runMigrations()).length, 0);
    const revertedCount = migrations.length - eventsIndex;
    for (let i = 0; i < revertedCount; i++)
      await dataSource.undoLastMigration();
    const runner = dataSource.createQueryRunner();
    try {
      assert.equal(await runner.hasTable('events'), false);
    } finally {
      await runner.release();
    }
    assert.equal((await dataSource.runMigrations()).length, revertedCount);
    const schema = await dataSource.driver.createSchemaBuilder().log();
    assert.deepEqual(
      schema.upQueries.filter((query) => /\bevents\b/.test(query.query)),
      [],
    );
    console.log(
      'Migrations: instalação, repetição, reversão e alinhamento com a entity OK.',
    );
    const users = dataSource.getRepository(User);
    const admin = await users.save(
      users.create({
        name: 'Admin de teste',
        email: 'events-admin@example.invalid',
        password: 'unused-test-hash',
        role: Role.ADMIN,
      }),
    );
    const user = await users.save(
      users.create({
        name: 'Usuário de teste',
        email: 'events-user@example.invalid',
        password: 'unused-test-hash',
        role: Role.USER,
      }),
    );
    app = await NestFactory.create<INestApplication<Server>>(AppModule, {
      logger: false,
    });
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    );
    await app.init();
    const jwt = app.get(JwtService);
    const auth = {
      Authorization: `Bearer ${await jwt.signAsync({ sub: admin.id, tokenVersion: 0 })}`,
    };
    const userAuth = {
      Authorization: `Bearer ${await jwt.signAsync({ sub: user.id, tokenVersion: 0 })}`,
    };
    const http = () => request(app!.getHttpServer());
    const payload = {
      title: 'Workshop de inovação',
      category: EventCategory.WORKSHOP,
      startsOn: '2099-01-30',
      endsOn: '2099-02-01',
      location: 'Parque Tecnológico',
      description: 'Conteúdo do evento',
      program: [
        { time: '09h', title: 'Abertura', description: 'Apresentação' },
      ],
      speakers: [{ name: 'Pessoa de teste', role: 'Facilitador' }],
    };
    await http().post('/api/events').send(payload).expect(401);
    await http().post('/api/events').set(userAuth).send(payload).expect(403);
    await http().get('/api/events/admin').set(userAuth).expect(403);
    const first = (
      await http().post('/api/events').set(auth).send(payload).expect(201)
    ).body as Event;
    assert.equal(first.status, 'draft');
    assert.match(first.slug, /^workshop-de-inovacao-/);
    await http().get(`/api/events/${first.id}`).expect(404);
    await http().get(`/api/events/slug/${first.slug}`).expect(404);
    assert.equal(
      ((await http().get('/api/events').expect(200)).body as { total: number })
        .total,
      0,
    );
    await http().get('/api/events?status=draft').expect(400);
    await http()
      .post(`/api/events/${first.id}/publish`)
      .set(userAuth)
      .expect(403);
    const published = (
      await http().post(`/api/events/${first.id}/publish`).set(auth).expect(200)
    ).body as Event;
    const again = (
      await http().post(`/api/events/${first.id}/publish`).set(auth).expect(200)
    ).body as Event;
    assert.equal(again.publishedAt, published.publishedAt);
    const detail = (
      await http().get(`/api/events/slug/${first.slug}`).expect(200)
    ).body as Event;
    assert.deepEqual(detail.program, payload.program);
    assert.deepEqual(detail.speakers, payload.speakers);
    for (const month of ['2099-01', '2099-02']) {
      assert.equal(
        (
          (await http().get('/api/events').query({ month }).expect(200))
            .body as { total: number }
        ).total,
        1,
      );
    }
    assert.equal(
      (
        (await http().get('/api/events?month=2099-03').expect(200)).body as {
          total: number;
        }
      ).total,
      0,
    );
    const past = (
      await http()
        .post('/api/events')
        .set(auth)
        .send({
          ...payload,
          slug: 'passado',
          title: 'Evento passado 100%_=',
          startsOn: '2020-01-01',
          endsOn: '2020-01-01',
        })
        .expect(201)
    ).body as Event;
    const current = (
      await http()
        .post('/api/events')
        .set(auth)
        .send({
          ...payload,
          slug: 'hoje',
          startsOn: todayInSaoLuis(),
          endsOn: todayInSaoLuis(),
        })
        .expect(201)
    ).body as Event;
    for (const event of [past, current])
      await http()
        .post(`/api/events/${event.id}/publish`)
        .set(auth)
        .expect(200);
    const summary = await http().get('/api/events/summary').expect(200);
    assert.deepEqual(summary.body, { all: 3, upcoming: 2, past: 1 });
    const list = (await http().get('/api/events').expect(200)).body as {
      items: Event[];
      total: number;
    };
    assert.deepEqual(
      list.items.map(({ id }) => id),
      [current.id, first.id, past.id],
    );
    const page = (await http().get('/api/events?page=2&limit=1').expect(200))
      .body as { items: Event[]; total: number };
    assert.equal(page.total, 3);
    assert.equal(page.items[0].id, first.id);
    assert.equal(
      (
        (await http().get('/api/events?period=past').expect(200)).body as {
          total: number;
        }
      ).total,
      1,
    );
    assert.equal(
      (
        (await http().get('/api/events?period=upcoming').expect(200)).body as {
          total: number;
        }
      ).total,
      2,
    );
    assert.equal(
      (
        (await http().get('/api/events?category=course').expect(200)).body as {
          total: number;
        }
      ).total,
      0,
    );
    assert.equal(
      (
        (
          await http()
            .get('/api/events')
            .query({ search: '100%_=' })
            .expect(200)
        ).body as { total: number }
      ).total,
      1,
    );
    assert.equal(
      (
        (
          await http()
            .get('/api/events')
            .query({ search: "' OR 1=1 --" })
            .expect(200)
        ).body as { total: number }
      ).total,
      0,
    );
    console.log(
      'HTTP/MySQL: publicação, proteção de rascunhos, busca, filtros, contagens e paginação OK.',
    );
    await http()
      .post('/api/events')
      .set(auth)
      .send({ ...payload, startsOn: '2099-02-02' })
      .expect(400);
    await http()
      .patch(`/api/events/${first.id}`)
      .set(auth)
      .send({ startsOn: '2099-02-02' })
      .expect(400);
    assert.equal(
      (await dataSource.getRepository(Event).findOneByOrFail({ id: first.id }))
        .startsOn,
      payload.startsOn,
    );
    await Promise.all([
      http()
        .patch(`/api/events/${first.id}`)
        .set(auth)
        .send({ title: 'Novo título' })
        .expect(200),
      http()
        .patch(`/api/events/${first.id}`)
        .set(auth)
        .send({ location: 'Outro local' })
        .expect(200),
    ]);
    const changed = (await http().get(`/api/events/${first.id}`).expect(200))
      .body as Event;
    assert.equal(changed.title, 'Novo título');
    assert.equal(changed.location, 'Outro local');
    assert.equal(changed.slug, first.slug);
    const duplicates = await Promise.all(
      [1, 2].map(() =>
        http()
          .post('/api/events')
          .set(auth)
          .send({ ...payload, slug: 'duplicado' }),
      ),
    );
    assert.deepEqual(duplicates.map(({ status }) => status).sort(), [201, 409]);
    await http()
      .patch(`/api/events/${first.id}`)
      .set(auth)
      .send({ slug: 'duplicado' })
      .expect(409);
    await http()
      .post('/api/events')
      .set(auth)
      .send({ ...payload, registrationUrl: 'https://example.com' })
      .expect(400);
    await http()
      .post(`/api/events/${first.id}/unpublish`)
      .set(auth)
      .expect(200);
    await http().get(`/api/events/slug/${first.slug}`).expect(404);
    await http().get(`/api/events/admin/${first.id}`).set(auth).expect(200);
    await http().delete(`/api/events/${first.id}`).set(userAuth).expect(403);
    await http().delete(`/api/events/${first.id}`).set(auth).expect(204);
    await http().delete(`/api/events/${first.id}`).set(auth).expect(404);
    console.log(
      'HTTP/MySQL: edição concorrente, rollback, slug único, remoção e inscrições fora do escopo OK.',
    );
  } finally {
    await app?.close();
    if (dataSource.isInitialized) await dataSource.destroy();
  }
}
void main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
