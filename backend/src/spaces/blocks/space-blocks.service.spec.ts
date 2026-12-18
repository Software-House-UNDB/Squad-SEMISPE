import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { EntityManager, Repository } from 'typeorm';
import { Space } from '../entities/space.entity';
import { SpacesService } from '../spaces.service';
import { BlockReason, SpaceBlock } from './space-block.entity';
import { SpaceBlocksService } from './space-blocks.service';

describe('SpaceBlocksService', () => {
  const qb = {
    where: jest.fn(),
    andWhere: jest.fn(),
    setLock: jest.fn(),
    getOne: jest.fn(),
  };
  const manager = {
    findOne: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    createQueryBuilder: jest.fn(),
  };
  const repo = {
    findOne: jest.fn(),
    delete: jest.fn(),
    manager: { transaction: jest.fn() },
  };
  const spaces = { findOne: jest.fn() };
  let service: SpaceBlocksService;
  const dto = {
    startAt: '2099-06-10T14:00',
    endAt: '2099-06-12T09:30',
    reason: BlockReason.MAINTENANCE,
  };

  beforeEach(() => {
    jest.resetAllMocks();
    jest.useFakeTimers().setSystemTime(new Date('2099-06-10T12:31:00Z'));
    Object.values(qb).forEach((fn) => fn.mockReturnValue(qb));
    qb.getOne.mockResolvedValue(null);
    manager.createQueryBuilder.mockReturnValue(qb);
    manager.findOne.mockResolvedValue(Object.assign(new Space(), { id: 1 }));
    manager.create.mockImplementation((_e: unknown, data: object) => data);
    manager.save.mockImplementation((_e: unknown, data: object) =>
      Promise.resolve({ ...data, id: 5, createdAt: new Date() }),
    );
    repo.manager.transaction.mockImplementation(
      (callback: (em: EntityManager) => unknown) =>
        callback(manager as unknown as EntityManager),
    );
    spaces.findOne.mockResolvedValue({ id: 1 });
    service = new SpaceBlocksService(
      repo as unknown as Repository<SpaceBlock>,
      spaces as unknown as SpacesService,
    );
  });
  afterEach(() => jest.useRealTimers());

  it('cria o bloqueio registrando o administrador, sem expor dados da conta', async () => {
    manager.findOne.mockImplementation((entity: unknown) =>
      Promise.resolve(
        entity === Space
          ? Object.assign(new Space(), { id: 1 })
          : {
              id: 5,
              spaceId: 1,
              ...dto,
              note: null,
              createdAt: new Date(),
              creator: { id: 7, name: 'Maria', password: 'hash' },
            },
      ),
    );
    const block = await service.create(1, dto, 7);
    expect(manager.save).toHaveBeenCalledWith(
      SpaceBlock,
      expect.objectContaining({ spaceId: 1, createdBy: 7, ...dto }),
    );
    expect(block).toMatchObject({ id: 5, spaceId: 1, ...dto });
    expect(block.createdBy).toEqual({ id: 7, name: 'Maria' });
    expect(manager.findOne).toHaveBeenCalledWith(
      Space,
      expect.objectContaining({ lock: { mode: 'pessimistic_write' } }),
    );
  });

  it.each([
    [{ endAt: '2099-06-10T14:00' }, 'O fim deve ser depois do início.'],
    [
      { startAt: '2099-06-10T08:00', endAt: '2099-06-10T09:30' },
      'O bloqueio precisa terminar no futuro.',
    ],
    [
      { endAt: '2100-06-12T14:00' },
      'O bloqueio pode durar no máximo 366 dias.',
    ],
  ])('recusa período inválido %j', async (override, message) => {
    await expect(service.create(1, { ...dto, ...override }, 7)).rejects.toThrow(
      new BadRequestException(message),
    );
    expect(manager.save).not.toHaveBeenCalled();
  });

  it('lê bloqueios com trava, sem depender da ordem das consultas', async () => {
    await service.create(1, dto, 7);
    await service.assertNotBlocked(manager as unknown as EntityManager, {
      spaceId: 1,
      date: '2099-06-11',
      startTime: '09:00',
      endTime: '10:00',
    });
    expect(qb.setLock).toHaveBeenCalledTimes(2);
    expect(qb.setLock).toHaveBeenCalledWith('pessimistic_read');
  });

  it('recusa bloqueio sobreposto a outro do mesmo espaço', async () => {
    qb.getOne.mockResolvedValue({ id: 2 });
    await expect(service.create(1, dto, 7)).rejects.toThrow(
      new ConflictException('Já existe um bloqueio neste período.'),
    );
    expect(manager.save).not.toHaveBeenCalled();
  });

  it('não remove bloqueio encerrado', async () => {
    repo.findOne.mockResolvedValue({
      id: 3,
      spaceId: 1,
      startAt: '2099-06-09T08:00',
      endAt: '2099-06-10T09:30',
    });
    await expect(service.remove(1, 3)).rejects.toThrow(
      new ConflictException(
        'Bloqueios encerrados ficam no histórico e não podem ser removidos.',
      ),
    );
    expect(repo.delete).not.toHaveBeenCalled();
  });

  it('remove bloqueio em andamento', async () => {
    repo.findOne.mockResolvedValue({
      id: 3,
      spaceId: 1,
      endAt: '2099-06-10T09:32',
    });
    await service.remove(1, 3);
    expect(repo.delete).toHaveBeenCalledWith(3);
  });

  it('retorna 404 para bloqueio de outro espaço', async () => {
    repo.findOne.mockResolvedValue(null);
    await expect(service.remove(1, 3)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(repo.findOne).toHaveBeenCalledWith({
      where: { id: 3, spaceId: 1 },
    });
  });
});
