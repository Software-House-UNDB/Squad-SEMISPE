import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { saoLuisNow } from '../../common/sao-luis-time';
import {
  Reservation,
  ReservationStatus,
} from '../../reservations/entities/reservation.entity';
import { Space } from '../entities/space.entity';
import { SpacesService } from '../spaces.service';
import { CreateSpaceBlockDto } from './dto/create-space-block.dto';
import { slotOnDate, toSqlDateTime } from './block-time';
import { BlockReason, SpaceBlock } from './space-block.entity';

export interface SpaceBlockView {
  id: number;
  spaceId: number;
  startAt: string;
  endAt: string;
  reason: BlockReason;
  note: string | null;
  createdAt: Date;
  createdBy: { id: number; name: string } | null;
}

export const BLOCKED_MESSAGE = 'O espaço está bloqueado neste horário.';
const MAX_DURATION_MS = 366 * 24 * 60 * 60 * 1000;

/** Agora em São Luís, no formato dos bloqueios (YYYY-MM-DDTHH:mm). */
function nowLocal(): string {
  const { date, time } = saoLuisNow();
  return `${date}T${time.slice(0, 5)}`;
}

// Reserva (data + horários) que se sobrepõe ao período do bloqueio; encostar não conta.
const RESERVATION_OVERLAPS =
  'TIMESTAMP(reservation.date, reservation.startTime) < :endAt AND TIMESTAMP(reservation.date, reservation.endTime) > :startAt';

@Injectable()
export class SpaceBlocksService {
  constructor(
    @InjectRepository(SpaceBlock)
    private readonly blocks: Repository<SpaceBlock>,
    private readonly spaces: SpacesService,
  ) {}

  async findForSpace(spaceId: number): Promise<SpaceBlockView[]> {
    await this.spaces.findOne(spaceId);
    const blocks = await this.blocks.find({
      where: { spaceId },
      relations: { creator: true },
      order: { startAt: 'DESC' },
    });
    return blocks.map((block) => this.view(block));
  }

  async conflicts(
    spaceId: number,
    startAt: string,
    endAt: string,
  ): Promise<{ pending: number; approved: number }> {
    await this.spaces.findOne(spaceId);
    const row = await this.blocks.manager
      .createQueryBuilder(Reservation, 'reservation')
      .select(
        'SUM(CASE WHEN reservation.status = :pending THEN 1 ELSE 0 END)',
        'pending',
      )
      .addSelect(
        'SUM(CASE WHEN reservation.status = :approved THEN 1 ELSE 0 END)',
        'approved',
      )
      .where('reservation.spaceId = :spaceId')
      .andWhere(RESERVATION_OVERLAPS)
      .setParameters({
        spaceId,
        startAt: toSqlDateTime(startAt),
        endAt: toSqlDateTime(endAt),
        pending: ReservationStatus.PENDING,
        approved: ReservationStatus.APPROVED,
      })
      .getRawOne<{ pending: string | null; approved: string | null }>();
    return {
      pending: Number(row?.pending ?? 0),
      approved: Number(row?.approved ?? 0),
    };
  }

  async create(
    spaceId: number,
    dto: CreateSpaceBlockDto,
    adminId: number,
  ): Promise<SpaceBlockView> {
    if (dto.endAt <= dto.startAt) {
      throw new BadRequestException('O fim deve ser depois do início.');
    }
    if (dto.endAt <= nowLocal()) {
      throw new BadRequestException('O bloqueio precisa terminar no futuro.');
    }
    if (
      Date.parse(`${dto.endAt}:00Z`) - Date.parse(`${dto.startAt}:00Z`) >
      MAX_DURATION_MS
    ) {
      throw new BadRequestException(
        'O bloqueio pode durar no máximo 366 dias.',
      );
    }
    return this.blocks.manager.transaction(async (manager) => {
      // Mesma ordem de locks das reservas: primeiro o espaço.
      const space = await manager.findOne(Space, {
        where: { id: spaceId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!space) {
        throw new NotFoundException(`Espaço com id ${spaceId} não encontrado.`);
      }
      const overlapping = await manager
        .createQueryBuilder(SpaceBlock, 'block')
        .where('block.spaceId = :spaceId', { spaceId })
        .andWhere('block.startAt < :endAt AND block.endAt > :startAt', {
          startAt: toSqlDateTime(dto.startAt),
          endAt: toSqlDateTime(dto.endAt),
        })
        // Leitura travada: vê o bloqueio mais recente mesmo em REPEATABLE READ.
        .setLock('pessimistic_read')
        .getOne();
      if (overlapping) {
        throw new ConflictException('Já existe um bloqueio neste período.');
      }
      const saved = await manager.save(
        SpaceBlock,
        manager.create(SpaceBlock, {
          spaceId,
          startAt: dto.startAt,
          endAt: dto.endAt,
          reason: dto.reason,
          note: dto.note ?? null,
          createdBy: adminId,
        }),
      );
      const created = await manager.findOne(SpaceBlock, {
        where: { id: saved.id },
        relations: { creator: true },
      });
      return this.view(created ?? saved);
    });
  }

  async remove(spaceId: number, blockId: number): Promise<void> {
    const block = await this.blocks.findOne({
      where: { id: blockId, spaceId },
    });
    if (!block) throw new NotFoundException('Bloqueio não encontrado.');
    if (block.endAt <= nowLocal()) {
      throw new ConflictException(
        'Bloqueios encerrados ficam no histórico e não podem ser removidos.',
      );
    }
    await this.blocks.delete(blockId);
  }

  /** Recusa reserva cujo horário cai num bloqueio. Chamada dentro da transação da reserva. */
  async assertNotBlocked(
    manager: EntityManager,
    slot: { spaceId: number; date: string; startTime: string; endTime: string },
  ): Promise<void> {
    const block = await manager
      .createQueryBuilder(SpaceBlock, 'block')
      .where('block.spaceId = :spaceId', { spaceId: slot.spaceId })
      .andWhere(
        'block.startAt < TIMESTAMP(:date, :endTime) AND block.endAt > TIMESTAMP(:date, :startTime)',
        { date: slot.date, startTime: slot.startTime, endTime: slot.endTime },
      )
      .setLock('pessimistic_read')
      .getOne();
    if (block) throw new ConflictException(BLOCKED_MESSAGE);
  }

  /** Trechos bloqueados do espaço no dia, para a agenda pública. */
  async blockedSlotsOn(
    spaceId: number,
    date: string,
  ): Promise<{ startTime: string; endTime: string }[]> {
    const next = new Date(`${date}T00:00:00Z`);
    next.setUTCDate(next.getUTCDate() + 1);
    const blocks = await this.blocks
      .createQueryBuilder('block')
      .where('block.spaceId = :spaceId', { spaceId })
      .andWhere('block.startAt < :dayEnd AND block.endAt > :dayStart', {
        dayStart: `${date} 00:00:00`,
        dayEnd: `${next.toISOString().slice(0, 10)} 00:00:00`,
      })
      .orderBy('block.startAt', 'ASC')
      .getMany();
    return blocks.map((block) => slotOnDate(block, date));
  }

  private view(block: SpaceBlock): SpaceBlockView {
    return {
      id: block.id,
      spaceId: block.spaceId,
      startAt: block.startAt,
      endAt: block.endAt,
      reason: block.reason,
      note: block.note,
      createdAt: block.createdAt,
      // Nunca serializa a entidade do usuário (senha, tokenVersion).
      createdBy: block.creator
        ? { id: block.creator.id, name: block.creator.name }
        : null,
    };
  }
}
