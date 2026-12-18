import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import type { Server } from 'node:http';
import * as request from 'supertest';
import { AuthModule } from '../../auth/auth.module';
import { Role, User } from '../entities/user.entity';
import { UsersService } from '../users.service';
import { UserAccessEvent } from './user-access-event.entity';
import { UserAccessService } from './user-access.service';

describe('Rotas administrativas de acesso', () => {
  let app: INestApplication<Server>;
  let adminToken: string;
  let userToken: string;
  const account = (id: number, role: Role) =>
    Object.assign(new User(), {
      id,
      role,
      email: `c${id}@example.com`,
      password: 'never-expose',
      tokenVersion: 4,
    });
  const users = {
    findOne: jest
      .fn()
      .mockImplementation((id: number) =>
        Promise.resolve(account(id, id === 1 ? Role.ADMIN : Role.USER)),
      ),
  };
  const access = {
    list: jest.fn().mockResolvedValue({
      items: [account(2, Role.USER)],
      total: 1,
      page: 1,
      limit: 20,
    }),
    details: jest
      .fn()
      .mockResolvedValue({ reservations: 0, ideas: 0, events: [] }),
    changeRole: jest
      .fn()
      .mockImplementation(() => Promise.resolve(account(2, Role.ADMIN))),
    changeStatus: jest
      .fn()
      .mockImplementation(() => Promise.resolve(account(2, Role.USER))),
  };
  const routes: [string, 'get' | 'patch', string, object?][] = [
    ['listar', 'get', '/api/users', undefined],
    ['detalhar', 'get', '/api/users/2/access', undefined],
    ['mudar perfil', 'patch', '/api/users/2/role', { role: 'admin' }],
    ['mudar situação', 'patch', '/api/users/2/status', { active: false }],
  ];

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [
            () => ({ jwt: { secret: 'access-spec-secret', expiresIn: '1h' } }),
          ],
        }),
        AuthModule,
      ],
    })
      .overrideProvider(getRepositoryToken(UserAccessEvent))
      .useValue({})
      .overrideProvider(getRepositoryToken(User))
      .useValue({})
      .overrideProvider(UsersService)
      .useValue(users)
      .overrideProvider(UserAccessService)
      .useValue(access)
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
      tokenVersion: 4,
      sub: 1,
      email: 'a@example.com',
      role: Role.ADMIN,
    });
    userToken = await jwt.signAsync({
      tokenVersion: 4,
      sub: 2,
      email: 'u@example.com',
      role: Role.USER,
    });
  });
  afterAll(() => app?.close());
  beforeEach(() => jest.clearAllMocks());

  const call = (
    method: 'get' | 'patch',
    path: string,
    body?: object,
    token?: string,
  ) => {
    const req = request(app.getHttpServer())[method](path);
    return (token ? req.set('Authorization', `Bearer ${token}`) : req).send(
      body,
    );
  };

  it.each(routes)(
    'exige autenticação para %s',
    async (_, method, path, body) => {
      await call(method, path, body).expect(401);
    },
  );

  it.each(routes)(
    'recusa usuário comum ao %s',
    async (_, method, path, body) => {
      await call(method, path, body, userToken).expect(403);
      expect(
        Object.values(access).every((fn) => fn.mock.calls.length === 0),
      ).toBe(true);
    },
  );

  it('lista com filtros e sem dados sensíveis', async () => {
    const response = await call(
      'get',
      '/api/users?search=maria&role=user&status=active&page=1',
      undefined,
      adminToken,
    ).expect(200);
    expect(response.headers['cache-control']).toBe('no-store');
    expect(access.list).toHaveBeenCalledWith({
      search: 'maria',
      role: 'user',
      status: 'active',
      page: 1,
      limit: 20,
    });
    expect(JSON.stringify(response.body)).not.toMatch(
      /password|tokenVersion|never-expose/,
    );
  });

  it('repassa o administrador do token ao mudar perfil e situação', async () => {
    const role = await call(
      'patch',
      '/api/users/2/role',
      { role: 'admin' },
      adminToken,
    ).expect(200);
    expect(access.changeRole).toHaveBeenCalledWith(1, 2, 'admin');
    expect(JSON.stringify(role.body)).not.toMatch(/password|tokenVersion/);
    await call(
      'patch',
      '/api/users/2/status',
      { active: false },
      adminToken,
    ).expect(200);
    expect(access.changeStatus).toHaveBeenCalledWith(1, 2, false);
  });

  it('consulta detalhes da conta', async () => {
    const response = await call(
      'get',
      '/api/users/2/access',
      undefined,
      adminToken,
    ).expect(200);
    expect(response.body).toEqual({ reservations: 0, ideas: 0, events: [] });
    expect(access.details).toHaveBeenCalledWith(2);
  });
});
