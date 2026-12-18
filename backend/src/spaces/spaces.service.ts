import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { CreateSpaceDto } from './dto/create-space.dto';
import { UpdateSpaceDto } from './dto/update-space.dto';
import { Space } from './entities/space.entity';
import {
  Reservation,
  ReservationStatus,
} from '../reservations/entities/reservation.entity';

export interface SpaceReservationCounts {
  total: number;
  upcomingPending: number;
  upcomingApproved: number;
}

export type AdminSpace = Space & { reservations: SpaceReservationCounts };

/** Data e hora locais de São Luís (UTC-03:00), no formato das colunas DATE e TIME. */
function saoLuisNow(): { date: string; time: string } {
  const local = new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString();
  return { date: local.slice(0, 10), time: local.slice(11, 19) };
}

// Reserva ainda não encerrada: depois de hoje, ou hoje com término por vir.
const NOT_ENDED =
  '(reservation.date > :today OR (reservation.date = :today AND reservation.endTime > :time))';

@Injectable()
export class SpacesService {
  constructor(
    @InjectRepository(Space)
    private readonly spacesRepository: Repository<Space>,
  ) {}

  create(dto: CreateSpaceDto): Promise<Space> {
    const space = this.spacesRepository.create(dto);
    return this.spacesRepository.save(space);
  }

  findAll(): Promise<Space[]> {
    return this.spacesRepository.find();
  }

  /** Espaços com a contagem de reservas, para o painel decidir exclusão e avisos. */
  async findAllForAdmin(): Promise<AdminSpace[]> {
    const spaces = await this.spacesRepository.find({ order: { name: 'ASC' } });
    const { date, time } = saoLuisNow();
    const rows = await this.spacesRepository.manager
      .createQueryBuilder(Reservation, 'reservation')
      .select('reservation.spaceId', 'spaceId')
      .addSelect('COUNT(*)', 'total')
      .addSelect(
        `SUM(CASE WHEN reservation.status = :pending AND ${NOT_ENDED} THEN 1 ELSE 0 END)`,
        'upcomingPending',
      )
      .addSelect(
        `SUM(CASE WHEN reservation.status = :approved AND ${NOT_ENDED} THEN 1 ELSE 0 END)`,
        'upcomingApproved',
      )
      .setParameters({
        today: date,
        time,
        pending: ReservationStatus.PENDING,
        approved: ReservationStatus.APPROVED,
      })
      .groupBy('reservation.spaceId')
      .getRawMany<{
        spaceId: number | string;
        total: string;
        upcomingPending: string;
        upcomingApproved: string;
      }>();
    const counts = new Map(rows.map((row) => [Number(row.spaceId), row]));
    return spaces.map((space) => {
      const row = counts.get(space.id);
      return Object.assign(space, {
        reservations: {
          total: Number(row?.total ?? 0),
          upcomingPending: Number(row?.upcomingPending ?? 0),
          upcomingApproved: Number(row?.upcomingApproved ?? 0),
        },
      });
    });
  }

  async findOne(id: number): Promise<Space> {
    const space = await this.spacesRepository.findOneBy({ id });
    if (!space) {
      throw new NotFoundException(`Espaço com id ${id} não encontrado.`);
    }
    return space;
  }

  async update(id: number, dto: UpdateSpaceDto): Promise<Space> {
    return this.spacesRepository.manager.transaction(async (manager) => {
      // Mesma ordem dos locks de criação/aprovação: primeiro o espaço.
      const space = await manager.findOne(Space, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!space)
        throw new NotFoundException(`Espaço com id ${id} não encontrado.`);
      Object.assign(
        space,
        Object.fromEntries(
          Object.entries(dto).filter(([, value]) => value !== undefined),
        ),
      );
      if (dto.capacity !== undefined || dto.equipment !== undefined) {
        const { date, time } = saoLuisNow();
        const reservations = await manager
          .createQueryBuilder(Reservation, 'reservation')
          .where('reservation.spaceId = :spaceId', { spaceId: id })
          .andWhere('reservation.status = :status', {
            status: ReservationStatus.APPROVED,
          })
          .andWhere(NOT_ENDED, { today: date, time })
          .setLock('pessimistic_write')
          .getMany();
        if (
          reservations.some(
            (reservation) =>
              reservation.participants > space.capacity ||
              reservation.equipment.some(
                (equipment) => !space.equipment.includes(equipment),
              ),
          )
        ) {
          throw new ConflictException(
            'A alteração é incompatível com reservas aprovadas futuras ou em andamento. Reavalie ou cancele essas reservas antes de alterar o espaço.',
          );
        }
      }
      return manager.save(Space, space);
    });
  }

  async remove(id: number): Promise<void> {
    try {
      const result = await this.spacesRepository.delete(id);
      if (result.affected === 0) {
        throw new NotFoundException(`Espaço com id ${id} não encontrado.`);
      }
    } catch (error) {
      if (
        error instanceof QueryFailedError &&
        (error.driverError as { code?: string }).code ===
          'ER_ROW_IS_REFERENCED_2'
      ) {
        throw new ConflictException(
          'O espaço possui reservas e não pode ser excluído. Desative-o para impedir novas solicitações.',
        );
      }
      throw error;
    }
  }
}
