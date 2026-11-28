import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { EntityManager, QueryFailedError, Repository } from 'typeorm';
import { CreateEventDto } from './dto/create-event.dto';
import { UpdateEventDto } from './dto/update-event.dto';
import { QueryAdminEventsDto, QueryEventsDto } from './dto/query-event.dto';
import { Event, EventCategory, EventStatus } from './entities/event.entity';

export const EVENT_CATEGORIES = [
  { value: EventCategory.HACKATHON, label: 'Hackathon' },
  { value: EventCategory.WORKSHOP, label: 'Workshop' },
  { value: EventCategory.COURSE, label: 'Curso' },
  { value: EventCategory.TRAINING, label: 'Capacitação' },
  { value: EventCategory.FORUM, label: 'Fórum' },
  { value: EventCategory.LAUNCH, label: 'Lançamento' },
  { value: EventCategory.GAME_JAM, label: 'Game Jam' },
];
export function todayInSaoLuis(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Fortaleza',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}
@Injectable()
export class EventsService {
  constructor(
    @InjectRepository(Event) private readonly events: Repository<Event>,
  ) {}

  async create(dto: CreateEventDto) {
    this.validatePeriod(dto.startsOn, dto.endsOn);
    const base =
      dto.title
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 160)
        .replace(/-$/, '') || 'evento';
    try {
      return await this.events.save(
        this.events.create({
          ...dto,
          slug: dto.slug ?? `${base}-${randomUUID()}`,
          program: dto.program ?? [],
          speakers: dto.speakers ?? [],
          status: EventStatus.DRAFT,
          publishedAt: null,
        }),
      );
    } catch (error) {
      this.writeError(error);
    }
  }
  findPublic(query: QueryEventsDto) {
    return this.list(query, EventStatus.PUBLISHED);
  }
  findAdmin(query: QueryAdminEventsDto) {
    return this.list(query, query.status, true);
  }
  async findPublicById(id: number) {
    return this.requireEvent({ id, status: EventStatus.PUBLISHED });
  }
  async findPublicBySlug(slug: string) {
    return this.requireEvent({ slug, status: EventStatus.PUBLISHED });
  }
  async findAdminById(id: number) {
    return this.requireEvent({ id });
  }
  private async requireEvent(where: {
    id?: number;
    slug?: string;
    status?: EventStatus;
  }) {
    const event = await this.events.findOneBy(where);
    if (!event) throw new NotFoundException('Evento não encontrado.');
    return event;
  }
  async summary() {
    const row = await this.events
      .createQueryBuilder('event')
      .select('COUNT(*)', 'total')
      .addSelect('COALESCE(SUM(event.endsOn >= :today), 0)', 'upcoming')
      .addSelect('COALESCE(SUM(event.endsOn < :today), 0)', 'past')
      .where('event.status = :status', { status: EventStatus.PUBLISHED })
      .setParameter('today', todayInSaoLuis())
      .getRawOne<{ total: string; upcoming: string; past: string }>();
    return {
      all: Number(row?.total ?? 0),
      upcoming: Number(row?.upcoming ?? 0),
      past: Number(row?.past ?? 0),
    };
  }
  async update(id: number, dto: UpdateEventDto) {
    try {
      return await this.events.manager.transaction(async (manager) => {
        const event = await this.lock(manager, id);
        const changes = Object.fromEntries(
          Object.entries(dto).filter(([, value]) => value !== undefined),
        );
        Object.assign(event, changes);
        this.validatePeriod(event.startsOn, event.endsOn);
        return manager.save(Event, event);
      });
    } catch (error) {
      this.writeError(error);
    }
  }
  setPublication(id: number, published: boolean) {
    return this.events.manager.transaction(async (manager) => {
      const event = await this.lock(manager, id);
      if (published) {
        if (event.status !== EventStatus.PUBLISHED)
          event.publishedAt = new Date();
        event.status = EventStatus.PUBLISHED;
      } else {
        event.status = EventStatus.DRAFT;
        event.publishedAt = null;
      }
      return manager.save(Event, event);
    });
  }
  async remove(id: number) {
    const result = await this.events.delete(id);
    if (!result.affected) throw new NotFoundException('Evento não encontrado.');
  }
  private async list(
    query: QueryEventsDto,
    status?: EventStatus,
    admin = false,
  ) {
    const today = todayInSaoLuis();
    const builder = this.events.createQueryBuilder('event');
    if (status) builder.andWhere('event.status = :status', { status });
    if (query.category)
      builder.andWhere('event.category = :category', {
        category: query.category,
      });
    if (query.period === 'past')
      builder.andWhere('event.endsOn < :today', { today });
    if (query.period === 'upcoming')
      builder.andWhere('event.endsOn >= :today', { today });
    if (query.month) {
      builder.andWhere(
        "event.startsOn <= LAST_DAY(CONCAT(:month, '-01')) AND event.endsOn >= CONCAT(:month, '-01')",
        { month: query.month },
      );
    }
    if (query.search)
      builder.andWhere(
        "(event.title LIKE :search ESCAPE '=' OR event.description LIKE :search ESCAPE '=' OR event.location LIKE :search ESCAPE '=')",
        { search: `%${query.search.replace(/[=%_]/g, '=$&')}%` },
      );
    if (admin) builder.orderBy('event.createdAt', 'DESC');
    else
      builder
        .setParameter('today', today)
        .orderBy('CASE WHEN event.endsOn < :today THEN 1 ELSE 0 END', 'ASC')
        .addOrderBy(
          'CASE WHEN event.endsOn >= :today THEN event.startsOn END',
          'ASC',
        )
        .addOrderBy(
          'CASE WHEN event.endsOn < :today THEN event.startsOn END',
          'DESC',
        );
    const [items, total] = await builder
      .addOrderBy('event.id', 'DESC')
      .skip((query.page - 1) * query.limit)
      .take(query.limit)
      .getManyAndCount();
    return { items, total, page: query.page, limit: query.limit };
  }
  private async lock(manager: EntityManager, id: number) {
    const event = await manager.findOne(Event, {
      where: { id },
      lock: { mode: 'pessimistic_write' },
    });
    if (!event) throw new NotFoundException('Evento não encontrado.');
    return event;
  }
  private validatePeriod(startsOn: string, endsOn: string) {
    if (endsOn < startsOn)
      throw new BadRequestException(
        'A data final não pode ser anterior à data inicial.',
      );
  }
  private writeError(error: unknown): never {
    if (
      error instanceof QueryFailedError &&
      (error.driverError as { code?: string }).code === 'ER_DUP_ENTRY'
    )
      throw new ConflictException(
        'Este endereço amigável já está em uso por outro evento.',
      );
    throw error;
  }
}
