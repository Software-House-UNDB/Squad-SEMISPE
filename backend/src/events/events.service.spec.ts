import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { EntityManager, QueryFailedError, Repository } from 'typeorm';
import { Event, EventCategory, EventStatus } from './entities/event.entity';
import { EventsService } from './events.service';

describe('EventsService', () => {
  const payload = {
    title: 'Inovação em São Luís',
    category: EventCategory.WORKSHOP,
    startsOn: '2099-01-30',
    endsOn: '2099-02-01',
    location: 'Parque',
    description: 'Descrição',
  };
  const manager = {
    transaction: jest.fn(),
    findOne: jest.fn(),
    save: jest.fn(),
  };
  const repository = {
    create: jest.fn(),
    save: jest.fn(),
    findOneBy: jest.fn(),
    delete: jest.fn(),
    createQueryBuilder: jest.fn(),
    manager,
  };
  const qb = {
    andWhere: jest.fn(),
    where: jest.fn(),
    select: jest.fn(),
    addSelect: jest.fn(),
    setParameter: jest.fn(),
    orderBy: jest.fn(),
    addOrderBy: jest.fn(),
    skip: jest.fn(),
    take: jest.fn(),
    getManyAndCount: jest.fn(),
    getRawOne: jest.fn(),
  };
  let event: Event;
  let service: EventsService;
  beforeEach(() => {
    jest.resetAllMocks();
    event = Object.assign(new Event(), payload, {
      id: 1,
      slug: 'estavel',
      program: [],
      speakers: [],
      status: EventStatus.DRAFT,
      publishedAt: null,
    });
    repository.create.mockImplementation((value: object) => value);
    repository.save.mockImplementation((value: object) =>
      Promise.resolve({ id: 1, ...value }),
    );
    repository.findOneBy.mockResolvedValue(event);
    repository.delete.mockResolvedValue({ affected: 1 });
    manager.findOne.mockResolvedValue(event);
    manager.save.mockImplementation((_: unknown, value: Event) =>
      Promise.resolve(value),
    );
    manager.transaction.mockImplementation(
      (fn: (em: EntityManager) => unknown) =>
        fn(manager as unknown as EntityManager),
    );
    Object.values(qb).forEach((fn) => fn.mockReturnValue(qb));
    qb.getManyAndCount.mockResolvedValue([[event], 1]);
    qb.getRawOne.mockResolvedValue({ total: '3', upcoming: '1', past: '2' });
    repository.createQueryBuilder.mockReturnValue(qb);
    service = new EventsService(repository as unknown as Repository<Event>);
  });
  it('cria rascunho com slug estável e listas vazias por padrão', async () => {
    const result = await service.create(payload);
    expect(result).toMatchObject({
      status: 'draft',
      publishedAt: null,
      program: [],
      speakers: [],
    });
    expect(result.slug).toMatch(/^inovacao-em-sao-luis-[a-f0-9-]{36}$/);
  });
  it('rejeita datas invertidas ao criar e ao editar parcialmente sob lock', async () => {
    await expect(
      service.create({ ...payload, endsOn: '2099-01-29' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      service.update(1, { startsOn: '2099-02-02' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(manager.save).not.toHaveBeenCalled();
    expect(manager.findOne).toHaveBeenCalledWith(Event, {
      where: { id: 1 },
      lock: { mode: 'pessimistic_write' },
    });
  });
  it('preserva campos omitidos, slug e programação ao editar', async () => {
    event.program = [{ time: '09h', title: 'Abertura' }];
    await expect(
      service.update(1, { title: 'Outro título', description: undefined }),
    ).resolves.toMatchObject({
      title: 'Outro título',
      slug: 'estavel',
      description: payload.description,
      program: event.program,
    });
  });
  it('publica de modo idempotente e retira publicação', async () => {
    const result = await service.setPublication(1, true);
    const date = result.publishedAt;
    expect(date).toBeInstanceOf(Date);
    expect((await service.setPublication(1, true)).publishedAt).toBe(date);
    await expect(service.setPublication(1, false)).resolves.toMatchObject({
      status: 'draft',
      publishedAt: null,
    });
  });
  it('oculta rascunhos nas consultas por id e slug', async () => {
    await service.findPublicById(1);
    await service.findPublicBySlug('estavel');
    expect(repository.findOneBy).toHaveBeenCalledWith({
      id: 1,
      status: EventStatus.PUBLISHED,
    });
    expect(repository.findOneBy).toHaveBeenCalledWith({
      slug: 'estavel',
      status: EventStatus.PUBLISHED,
    });
  });
  it('combina filtros e escapa curingas, paginando apenas publicados', async () => {
    await service.findPublic({
      page: 2,
      limit: 5,
      period: 'past',
      month: '2099-02',
      search: '100%_=',
      category: EventCategory.WORKSHOP,
    });
    expect(qb.andWhere).toHaveBeenCalledWith('event.status = :status', {
      status: 'published',
    });
    expect(qb.andWhere).toHaveBeenCalledWith(
      'event.endsOn < :today',
      expect.any(Object),
    );
    expect(qb.andWhere).toHaveBeenCalledWith(
      expect.stringContaining('LAST_DAY'),
      { month: '2099-02' },
    );
    expect(qb.andWhere).toHaveBeenCalledWith(expect.any(String), {
      search: '%100=%=_==%',
    });
    expect(qb.skip).toHaveBeenCalledWith(5);
  });
  it('devolve contagens públicas numéricas', async () => {
    await expect(service.summary()).resolves.toEqual({
      all: 3,
      upcoming: 1,
      past: 2,
    });
    expect(qb.where).toHaveBeenCalledWith('event.status = :status', {
      status: 'published',
    });
  });
  it('traduz duplicidade de slug em conflito e preserva outros erros', async () => {
    repository.save.mockRejectedValue(
      new QueryFailedError(
        'sql',
        [],
        Object.assign(new Error('duplicado'), { code: 'ER_DUP_ENTRY' }),
      ),
    );
    await expect(service.create(payload)).rejects.toBeInstanceOf(
      ConflictException,
    );
    repository.save.mockRejectedValue(new Error('offline'));
    await expect(service.create(payload)).rejects.toThrow('offline');
  });
  it('retorna 404 para consulta, edição e remoção inexistentes', async () => {
    repository.findOneBy.mockResolvedValue(null);
    manager.findOne.mockResolvedValue(null);
    repository.delete.mockResolvedValue({ affected: 0 });
    await expect(service.findPublicById(1)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(service.update(1, {})).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(service.remove(1)).rejects.toBeInstanceOf(NotFoundException);
  });
});
