import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import type { Server } from 'node:http';
import * as request from 'supertest';
import { Role, User } from '../users/entities/user.entity';
import { Event, EventCategory } from './entities/event.entity';
import { EventsModule } from './events.module';
import { EventsService } from './events.service';
import { UserAccessEvent } from '../users/access/user-access-event.entity';

describe('EventsController (HTTP)', () => {
  let app: INestApplication<Server>;
  let admin: string;
  let user: string;
  const payload = {
    title: 'Título da notícia',
    description: 'Texto completo.',
    location: 'Parque Tecnológico',
    startsOn: '2099-06-10',
    endsOn: '2099-06-10',
    category: EventCategory.HACKATHON,
  };
  const events = {
    id: 1,
    ...payload,
    slug: 'titulo-da-noticia',
    status: 'draft',
    publishedAt: null,
  };
  const service = {
    create: jest.fn().mockResolvedValue(events),
    update: jest.fn().mockResolvedValue(events),
    remove: jest.fn().mockResolvedValue(undefined),
    findPublic: jest
      .fn()
      .mockResolvedValue({ items: [], total: 0, page: 1, limit: 12 }),
    findAdmin: jest
      .fn()
      .mockResolvedValue({ items: [events], total: 1, page: 1, limit: 12 }),
    findAdminById: jest.fn().mockResolvedValue(events),
    findPublicById: jest.fn().mockResolvedValue(events),
    findPublicBySlug: jest.fn().mockResolvedValue(events),
    summary: jest.fn().mockResolvedValue({ all: 0, upcoming: 0, past: 0 }),
    setPublication: jest.fn().mockResolvedValue(events),
  };
  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [
            () => ({ jwt: { secret: 'events-http-spec', expiresIn: '1h' } }),
          ],
        }),
        EventsModule,
      ],
    })
      .overrideProvider(getRepositoryToken(Event))
      .useValue({})
      .overrideProvider(getRepositoryToken(UserAccessEvent))
      .useValue({})
      .overrideProvider(getRepositoryToken(User))
      .useValue({
        findOneBy: jest.fn().mockImplementation(({ id }: { id: number }) =>
          Promise.resolve({
            tokenVersion: 0,
            id,
            email: 'test@example.com',
            role: id === 1 ? Role.ADMIN : Role.USER,
          }),
        ),
      })
      .overrideProvider(EventsService)
      .useValue(service)
      .compile();
    app = module.createNestApplication<INestApplication<Server>>();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    );
    await app.init();
    const jwt = module.get(JwtService);
    admin = await jwt.signAsync({ tokenVersion: 0, sub: 1 });
    user = await jwt.signAsync({ tokenVersion: 0, sub: 2 });
  });
  beforeEach(() => jest.clearAllMocks());
  afterAll(async () => {
    await app?.close();
  });
  const http = () => request(app.getHttpServer());
  const auth = () => ({ Authorization: `Bearer ${admin}` });

  it('disponibiliza categorias, listagem e detalhes públicos', async () => {
    const categories = await http().get('/api/events/categories').expect(200);
    expect(
      (categories.body as { value: string }[]).map(({ value }) => value),
    ).toEqual(Object.values(EventCategory));
    await http().get('/api/events').expect(200);
    await http().get('/api/events/1').expect(200);
    expect(service.findPublicById).toHaveBeenCalledWith(1);
    await http().get('/api/events/slug/titulo-da-noticia').expect(200);
    expect(service.findPublicBySlug).toHaveBeenCalledWith('titulo-da-noticia');
  });
  it('valida filtros e não aceita consultar rascunhos pela rota pública', async () => {
    await http()
      .get('/api/events?category=hackathon&search=local&page=2&limit=5')
      .expect(200);
    expect(service.findPublic).toHaveBeenCalledWith({
      category: 'hackathon',
      search: 'local',
      page: 2,
      limit: 5,
    });
    for (const query of [
      'status=draft',
      'category=invalid',
      'page=0',
      'limit=101',
    ])
      await http().get(`/api/events?${query}`).expect(400);
    await http().get('/api/events/invalid').expect(400);
  });
  it.each([
    { method: 'get' as const, path: '/api/events/admin', status: 200 },
    { method: 'get' as const, path: '/api/events/admin/1', status: 200 },
    { method: 'post' as const, path: '/api/events', status: 201 },
    { method: 'patch' as const, path: '/api/events/1', status: 200 },
    { method: 'delete' as const, path: '/api/events/1', status: 204 },
    { method: 'post' as const, path: '/api/events/1/publish', status: 200 },
    { method: 'post' as const, path: '/api/events/1/unpublish', status: 200 },
  ])('protege $method $path', async ({ method, path, status }) => {
    await http()[method](path).send(payload).expect(401);
    await http()
      [method](path)
      .set('Authorization', 'Bearer invalid')
      .send(payload)
      .expect(401);
    await http()
      [method](path)
      .set('Authorization', `Bearer ${user}`)
      .send(payload)
      .expect(403);
    await http()[method](path).set(auth()).send(payload).expect(status);
  });
  it('normaliza textos, aceita categorias e slugs personalizados', async () => {
    for (const category of Object.values(EventCategory)) {
      await http()
        .post('/api/events')
        .set(auth())
        .send({
          ...payload,
          title: ' Título da notícia ',
          category,
          slug: `noticia-${category.replaceAll('_', '-')}`,
        })
        .expect(201);
      expect(service.create).toHaveBeenLastCalledWith({
        ...payload,
        category,
        slug: `noticia-${category.replaceAll('_', '-')}`,
      });
    }
  });
  it.each([
    {},
    { ...payload, startsOn: '2026-02-30' },
    { ...payload, startsOn: '0000-01-01' },
    { ...payload, program: [[]] },
    { ...payload, speakers: [[]] },
    { ...payload, endsOn: '2026-01-01T12:00:00Z' },
    { ...payload, program: [{ time: '09h', title: '' }] },
    { ...payload, program: [null] },
    {
      ...payload,
      speakers: [
        { name: 'Nome', role: 'Palestrante', email: 'hidden@example.test' },
      ],
    },
    { ...payload, registrationUrl: 'https://example.com' },
    { ...payload, title: '  ' },
    { ...payload, title: null },
    { ...payload, title: 'x'.repeat(201) },
    { ...payload, location: 'x'.repeat(301) },
    { ...payload, description: '' },
    { ...payload, description: 'x'.repeat(20001) },
    { ...payload, category: 'invalid' },
    { ...payload, imageUrl: 'javascript:alert(1)' },
    { ...payload, imageUrl: 'ftp://example.com' },
    { ...payload, imageUrl: 'https://user:pass@example.com' },
    { ...payload, imageAlt: '  ' },
    { ...payload, slug: 'Notícia inválida' },
    { ...payload, slug: null },
    { ...payload, slug: 'foo--bar' },
    { ...payload, slug: 'x'.repeat(201) },
    { ...payload, publishedAt: '2020-01-01' },
    { ...payload, status: 'published' },
  ])(
    'rejeita dados inválidos e campos controlados pelo servidor: %j',
    async (body) => {
      await http().post('/api/events').set(auth()).send(body).expect(400);
      expect(service.create).not.toHaveBeenCalled();
    },
  );
  it.each([
    'title',
    'description',
    'location',
    'category',
    'slug',
    'startsOn',
    'endsOn',
    'program',
    'speakers',
  ])('PATCH rejeita null em %s', async (field) => {
    await http()
      .patch('/api/events/1')
      .set(auth())
      .send({ [field]: null })
      .expect(400);
  });
  it('permite limpar metadados opcionais e editar parcialmente', async () => {
    await http()
      .patch('/api/events/1')
      .set(auth())
      .send({ imageUrl: null, imageAlt: null })
      .expect(200);
    await http()
      .patch('/api/events/1')
      .set(auth())
      .send({ title: 'Novo título' })
      .expect(200);
    expect(service.update).toHaveBeenLastCalledWith(1, {
      title: 'Novo título',
    });
    await http()
      .patch('/api/events/1')
      .set(auth())
      .send({ status: 'published' })
      .expect(400);
    await http()
      .get('/api/events/admin?status=draft&page=1')
      .set(auth())
      .expect(200);
    expect(service.findAdmin).toHaveBeenCalledWith({
      status: 'draft',
      page: 1,
      limit: 12,
    });
  });
});
