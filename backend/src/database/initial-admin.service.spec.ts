import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { DataSource } from 'typeorm';
import { Role, User } from '../users/entities/user.entity';
import { InitialAdminService } from './initial-admin.service';

describe('InitialAdminService', () => {
  const credentials = {
    nodeEnv: 'production',
    BOOTSTRAP_ADMIN_EMAIL: '  Bootstrap@Example.com ',
    BOOTSTRAP_ADMIN_PASSWORD: 'A-test-only-password-123!',
  };

  function setup(overrides: Record<string, string | undefined> = {}) {
    const users = {
      existsBy: jest.fn().mockResolvedValue(false),
      create: jest.fn((value: unknown) => value),
      save: jest.fn((value: Partial<User>) => Promise.resolve(value)),
    };
    const runner = {
      connect: jest.fn().mockResolvedValue(undefined),
      query: jest
        .fn<Promise<{ acquired: number }[]>, [string, unknown[]?]>()
        .mockResolvedValue([{ acquired: 1 }]),
      manager: { getRepository: jest.fn(() => users) },
      isTransactionActive: false,
      startTransaction: jest.fn().mockImplementation(() => {
        runner.isTransactionActive = true;
        return Promise.resolve();
      }),
      commitTransaction: jest.fn().mockImplementation(() => {
        runner.isTransactionActive = false;
        return Promise.resolve();
      }),
      rollbackTransaction: jest.fn().mockResolvedValue(undefined),
      release: jest.fn().mockResolvedValue(undefined),
    };
    const source = {
      options: { database: 'isolated-bootstrap-test' },
      createQueryRunner: jest.fn(() => runner),
    };
    const config = new ConfigService({ ...credentials, ...overrides });
    const service = new InitialAdminService(
      source as unknown as DataSource,
      config,
    );
    return { users, runner, source, service };
  }

  let log: jest.SpyInstance;
  beforeEach(() => {
    log = jest
      .spyOn(Logger.prototype, 'log')
      .mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  it('cria o primeiro administrador com e-mail normalizado e hash bcrypt, sem registrar credenciais', async () => {
    const { service, users, runner } = setup();
    await service.onApplicationBootstrap();
    const user = users.save.mock.calls[0][0] as {
      email: string;
      password: string;
      role: Role;
      name: string;
    };
    expect(user).toMatchObject({
      email: 'bootstrap@example.com',
      role: Role.ADMIN,
      name: 'Administração do portal',
    });
    expect(user.password).not.toEqual(credentials.BOOTSTRAP_ADMIN_PASSWORD);
    expect(
      await bcrypt.compare(credentials.BOOTSTRAP_ADMIN_PASSWORD, user.password),
    ).toBe(true);
    expect(runner.commitTransaction).toHaveBeenCalledTimes(1);
    expect(runner.query.mock.calls[0][0]).toContain('GET_LOCK');
    expect(runner.query.mock.calls.at(-1)?.[0]).toContain('RELEASE_LOCK');
    expect(runner.release).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(log.mock.calls)).not.toContain(
      'bootstrap@example.com',
    );
    expect(JSON.stringify(log.mock.calls)).not.toContain(
      credentials.BOOTSTRAP_ADMIN_PASSWORD,
    );
    expect(JSON.stringify(log.mock.calls)).not.toContain(user.password);
  });

  it.each(['development', 'test'])(
    'não inicializa contas no ambiente %s',
    async (nodeEnv) => {
      const { service, source } = setup({ nodeEnv });
      await service.onApplicationBootstrap();
      expect(source.createQueryRunner).not.toHaveBeenCalled();
    },
  );

  it('não cria conta quando ambos os Secrets estão ausentes', async () => {
    const { service, source } = setup({
      BOOTSTRAP_ADMIN_EMAIL: '',
      BOOTSTRAP_ADMIN_PASSWORD: '',
    });
    await service.onApplicationBootstrap();
    expect(source.createQueryRunner).not.toHaveBeenCalled();
  });

  it.each([
    { BOOTSTRAP_ADMIN_EMAIL: '' },
    { BOOTSTRAP_ADMIN_PASSWORD: '' },
    { BOOTSTRAP_ADMIN_EMAIL: 'invalid-address' },
    { BOOTSTRAP_ADMIN_PASSWORD: 'too-short' },
    { BOOTSTRAP_ADMIN_PASSWORD: '             ' },
    { BOOTSTRAP_ADMIN_PASSWORD: 'á'.repeat(37) },
    { BOOTSTRAP_ADMIN_NAME: 'x'.repeat(151) },
  ])(
    'rejeita configuração parcial ou inválida antes de acessar o banco: %j',
    async (overrides) => {
      const { service, source } = setup(overrides);
      await expect(service.onApplicationBootstrap()).rejects.toThrow();
      expect(source.createQueryRunner).not.toHaveBeenCalled();
    },
  );

  it('preserva todos os usuários e senhas quando já existe algum administrador', async () => {
    const { service, users } = setup();
    users.existsBy.mockResolvedValue(true);
    await service.onApplicationBootstrap();
    expect(users.existsBy).toHaveBeenCalledTimes(1);
    expect(users.existsBy).toHaveBeenCalledWith({ role: Role.ADMIN });
    expect(users.create).not.toHaveBeenCalled();
    expect(users.save).not.toHaveBeenCalled();
  });

  it('não promove conta comum com o e-mail informado', async () => {
    const { service, users, runner } = setup();
    users.existsBy.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    await expect(service.onApplicationBootstrap()).rejects.toThrow(
      'Nenhuma conta foi promovida',
    );
    expect(users.save).not.toHaveBeenCalled();
    expect(runner.rollbackTransaction).toHaveBeenCalledTimes(1);
    expect(runner.release).toHaveBeenCalledTimes(1);
    expect(runner.query.mock.calls.at(-1)?.[0]).toContain('RELEASE_LOCK');
  });

  it('não escreve no banco sem obter o bloqueio entre instâncias', async () => {
    const { service, users, runner } = setup();
    runner.query.mockResolvedValue([{ acquired: 0 }]);
    await expect(service.onApplicationBootstrap()).rejects.toThrow('bloquear');
    expect(users.save).not.toHaveBeenCalled();
    expect(runner.startTransaction).not.toHaveBeenCalled();
    expect(runner.release).toHaveBeenCalledTimes(1);
  });

  it('reverte e libera o bloqueio se a gravação falhar', async () => {
    const { service, users, runner } = setup();
    users.save.mockRejectedValue(new Error('simulated database failure'));
    await expect(service.onApplicationBootstrap()).rejects.toThrow(
      'simulated database failure',
    );
    expect(runner.commitTransaction).not.toHaveBeenCalled();
    expect(runner.rollbackTransaction).toHaveBeenCalledTimes(1);
    expect(runner.query.mock.calls.at(-1)?.[0]).toContain('RELEASE_LOCK');
    expect(runner.release).toHaveBeenCalledTimes(1);
  });
});
