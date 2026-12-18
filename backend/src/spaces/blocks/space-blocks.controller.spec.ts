import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import type { Server } from 'node:http';
import * as request from 'supertest';
import { Role, User } from '../../users/entities/user.entity';
import { Space } from '../entities/space.entity';
import { SpacesModule } from '../spaces.module';
import { BlockReason, SpaceBlock } from './space-block.entity';
import { SpaceBlocksService } from './space-blocks.service';
import { UserAccessEvent } from '../../users/access/user-access-event.entity';

describe('SpaceBlocksController (permissões e repasse)', () => {
  let app: INestApplication<Server>;
  let adminToken: string;
  let userToken: string;
  const body = {
    startAt: '2099-06-10T14:00',
    endAt: '2099-06-12T09:30',
    reason: BlockReason.MAINTENANCE,
  };
  const service = {
    findForSpace: jest.fn().mockResolvedValue([]),
    conflicts: jest.fn().mockResolvedValue({ pending: 1, approved: 2 }),
    create: jest.fn().mockResolvedValue({ id: 5 }),
    remove: jest.fn().mockResolvedValue(undefined),
  };
  const routes: [string, 'get' | 'post' | 'delete', string][] = [
    ['listar', 'get', '/api/spaces/1/blocks'],
    [
      'conflitos',
      'get',
      '/api/spaces/1/blocks/conflicts?startAt=2099-06-10T14:00&endAt=2099-06-12T09:30',
    ],
    ['criar', 'post', '/api/spaces/1/blocks'],
    ['remover', 'delete', '/api/spaces/1/blocks/5'],
  ];

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [
            () => ({ jwt: { secret: 'blocks-spec-secret', expiresIn: '1h' } }),
          ],
        }),
        SpacesModule,
      ],
    })
      .overrideProvider(getRepositoryToken(Space))
      .useValue({})
      .overrideProvider(getRepositoryToken(SpaceBlock))
      .useValue({})
      .overrideProvider(getRepositoryToken(UserAccessEvent))
      .useValue({})
      .overrideProvider(getRepositoryToken(User))
      .useValue({
        findOneBy: jest.fn().mockImplementation(({ id }: { id: number }) =>
          Promise.resolve({
            id,
            tokenVersion: 0,
            role: id === 1 ? Role.ADMIN : Role.USER,
          }),
        ),
      })
      .overrideProvider(SpaceBlocksService)
      .useValue(service)
      .compile();
    app = module.createNestApplication<INestApplication<Server>>();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
        forbidNonWhitelisted: true,
      }),
    );
    await app.init();
    const jwt = module.get(JwtService);
    adminToken = await jwt.signAsync({
      tokenVersion: 0,
      sub: 1,
      email: 'a@example.com',
      role: Role.ADMIN,
    });
    userToken = await jwt.signAsync({
      tokenVersion: 0,
      sub: 2,
      email: 'u@example.com',
      role: Role.USER,
    });
  });
  beforeEach(() => jest.clearAllMocks());
  afterAll(() => app?.close());

  const call = (
    method: 'get' | 'post' | 'delete',
    path: string,
    token?: string,
  ) => {
    const req = request(app.getHttpServer())[method](path);
    return (token ? req.set('Authorization', `Bearer ${token}`) : req).send(
      method === 'post' ? body : undefined,
    );
  };

  it.each(routes)('exige autenticação para %s', async (_, method, path) => {
    await call(method, path).expect(401);
  });

  it.each(routes)('recusa usuário comum ao %s', async (_, method, path) => {
    await call(method, path, userToken).expect(403);
    expect(
      Object.values(service).every((fn) => fn.mock.calls.length === 0),
    ).toBe(true);
  });

  it('cria com o administrador do token', async () => {
    await call('post', '/api/spaces/1/blocks', adminToken).expect(201);
    expect(service.create).toHaveBeenCalledWith(1, body, 1);
  });

  it('consulta conflitos repassando o período', async () => {
    const response = await call('get', routes[1][2], adminToken).expect(200);
    expect(response.body).toEqual({ pending: 1, approved: 2 });
    expect(response.headers['cache-control']).toBe('no-store');
    expect(service.conflicts).toHaveBeenCalledWith(
      1,
      '2099-06-10T14:00',
      '2099-06-12T09:30',
    );
  });

  it('remove pelo id do espaço e do bloqueio', async () => {
    await call('delete', '/api/spaces/1/blocks/5', adminToken).expect(200);
    expect(service.remove).toHaveBeenCalledWith(1, 5);
  });
});
