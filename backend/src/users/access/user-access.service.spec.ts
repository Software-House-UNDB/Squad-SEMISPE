import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { EntityManager, Repository } from 'typeorm';
import { Role, User } from '../entities/user.entity';
import { AccessAction, UserAccessEvent } from './user-access-event.entity';
import { UserAccessService } from './user-access.service';

const user = (id: number, role: Role, deactivatedAt: Date | null = null) =>
  Object.assign(new User(), {
    id,
    name: `Conta ${id}`,
    role,
    deactivatedAt,
    tokenVersion: 0,
  });

describe('UserAccessService', () => {
  const adminsQb = {
    where: jest.fn(),
    andWhere: jest.fn(),
    orderBy: jest.fn(),
    setLock: jest.fn(),
    getMany: jest.fn(),
  };
  const manager = {
    createQueryBuilder: jest.fn(),
    findOne: jest.fn(),
    save: jest.fn(),
    create: jest.fn(),
  };
  const listQb = {
    where: jest.fn(),
    andWhere: jest.fn(),
    orderBy: jest.fn(),
    addOrderBy: jest.fn(),
    skip: jest.fn(),
    take: jest.fn(),
    getManyAndCount: jest.fn(),
  };
  const users = {
    createQueryBuilder: jest.fn(),
    findOneBy: jest.fn(),
    manager: { transaction: jest.fn(), count: jest.fn() },
  };
  const events = { find: jest.fn() };
  let service: UserAccessService;
  let target: User;
  let admins: User[];

  beforeEach(() => {
    jest.resetAllMocks();
    admins = [user(1, Role.ADMIN), user(9, Role.ADMIN)];
    target = user(2, Role.USER);
    Object.values(adminsQb).forEach((fn) => fn.mockReturnValue(adminsQb));
    adminsQb.getMany.mockImplementation(() => Promise.resolve(admins));
    Object.values(listQb).forEach((fn) => fn.mockReturnValue(listQb));
    listQb.getManyAndCount.mockResolvedValue([[target], 1]);
    users.createQueryBuilder.mockReturnValue(listQb);
    manager.createQueryBuilder.mockReturnValue(adminsQb);
    manager.findOne.mockImplementation(() => Promise.resolve(target));
    manager.create.mockImplementation((_e: unknown, data: object) => data);
    manager.save.mockImplementation((_e: unknown, data: object) =>
      Promise.resolve(data),
    );
    users.manager.transaction.mockImplementation(
      (callback: (em: EntityManager) => unknown) =>
        callback(manager as unknown as EntityManager),
    );
    service = new UserAccessService(
      users as unknown as Repository<User>,
      events as unknown as Repository<UserAccessEvent>,
    );
  });

  const savedEvents = () =>
    manager.save.mock.calls
      .filter(([entity]) => entity === UserAccessEvent)
      .map(([, data]) => data as object);

  describe('listagem', () => {
    it('pagina, ordena e filtra por perfil e situação', async () => {
      await expect(
        service.list({
          role: Role.ADMIN,
          status: 'inactive',
          page: 2,
          limit: 20,
        }),
      ).resolves.toEqual({ items: [target], total: 1, page: 2, limit: 20 });
      expect(listQb.andWhere).toHaveBeenCalledWith('user.role = :role', {
        role: Role.ADMIN,
      });
      expect(listQb.andWhere).toHaveBeenCalledWith(
        'user.deactivatedAt IS NOT NULL',
      );
      expect(listQb.skip).toHaveBeenCalledWith(20);
      expect(listQb.take).toHaveBeenCalledWith(20);
    });

    it('trata %, _ e barra da busca como texto', async () => {
      await service.list({ search: '50%_a\\b', page: 1, limit: 20 });
      expect(listQb.andWhere).toHaveBeenCalledWith(
        '(user.name LIKE :term OR user.email LIKE :term)',
        { term: '%50\\%\\_a\\\\b%' },
      );
    });
  });

  describe('mudanças de perfil', () => {
    it('não deixa o admin mudar a própria conta', async () => {
      await expect(service.changeRole(1, 1, Role.USER)).rejects.toThrow(
        new ForbiddenException(
          'Você não pode alterar o perfil ou a situação da sua própria conta.',
        ),
      );
      expect(manager.save).not.toHaveBeenCalled();
    });

    it('promove registrando o evento, sem derrubar a sessão', async () => {
      const result = await service.changeRole(1, 2, Role.ADMIN);
      expect(result.role).toBe(Role.ADMIN);
      expect(result.tokenVersion).toBe(0);
      expect(savedEvents()).toEqual([
        { userId: 2, action: AccessAction.PROMOTED, actorId: 1 },
      ]);
      expect(adminsQb.setLock).toHaveBeenCalledWith('pessimistic_write');
    });

    it('rebaixa derrubando a sessão', async () => {
      target = user(9, Role.ADMIN);
      const result = await service.changeRole(1, 9, Role.USER);
      expect(result.role).toBe(Role.USER);
      expect(result.tokenVersion).toBe(1);
      expect(savedEvents()).toEqual([
        { userId: 9, action: AccessAction.DEMOTED, actorId: 1 },
      ]);
    });

    it('não promove conta desativada', async () => {
      target = user(2, Role.USER, new Date());
      await expect(service.changeRole(1, 2, Role.ADMIN)).rejects.toThrow(
        new ConflictException('Reative a conta antes de promovê-la.'),
      );
    });

    it('não grava nada quando o perfil já é o pedido', async () => {
      await service.changeRole(1, 2, Role.USER);
      expect(manager.save).not.toHaveBeenCalled();
    });

    it('recusa quem deixou de ser admin ativo durante a operação', async () => {
      admins = [user(9, Role.ADMIN)];
      await expect(service.changeRole(1, 2, Role.ADMIN)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      expect(manager.save).not.toHaveBeenCalled();
    });

    it('retorna 404 para conta inexistente', async () => {
      manager.findOne.mockResolvedValue(null);
      await expect(
        service.changeRole(1, 77, Role.ADMIN),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('situação da conta', () => {
    it('desativa derrubando a sessão e registra o evento', async () => {
      const result = await service.changeStatus(1, 2, false);
      expect(result.deactivatedAt).toBeInstanceOf(Date);
      expect(result.tokenVersion).toBe(1);
      expect(savedEvents()).toEqual([
        { userId: 2, action: AccessAction.DEACTIVATED, actorId: 1 },
      ]);
    });

    it('reativa e registra o evento', async () => {
      target = user(2, Role.USER, new Date());
      const result = await service.changeStatus(1, 2, true);
      expect(result.deactivatedAt).toBeNull();
      expect(savedEvents()).toEqual([
        { userId: 2, action: AccessAction.REACTIVATED, actorId: 1 },
      ]);
    });

    it('não deixa o admin desativar a si mesmo', async () => {
      await expect(service.changeStatus(1, 1, false)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });

    it('não grava nada quando a situação já é a pedida', async () => {
      await service.changeStatus(1, 2, true);
      expect(manager.save).not.toHaveBeenCalled();
    });
  });

  describe('detalhes', () => {
    it('conta reservas e ideias e mostra o histórico sem dados sensíveis do ator', async () => {
      users.findOneBy.mockResolvedValue(target);
      users.manager.count.mockResolvedValueOnce(2).mockResolvedValueOnce(0);
      const createdAt = new Date('2026-12-02T19:40:00Z');
      events.find.mockResolvedValue([
        {
          id: 5,
          action: AccessAction.PROMOTED,
          createdAt,
          actor: {
            id: 1,
            name: 'Pedro Brasil',
            password: 'hash',
            tokenVersion: 3,
          },
        },
        { id: 4, action: AccessAction.DEACTIVATED, createdAt, actor: null },
      ]);
      await expect(service.details(2)).resolves.toEqual({
        reservations: 2,
        ideas: 0,
        events: [
          {
            id: 5,
            action: AccessAction.PROMOTED,
            createdAt,
            actor: { id: 1, name: 'Pedro Brasil' },
          },
          { id: 4, action: AccessAction.DEACTIVATED, createdAt, actor: null },
        ],
      });
    });

    it('retorna 404 para conta inexistente', async () => {
      users.findOneBy.mockResolvedValue(null);
      await expect(service.details(77)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });
});
