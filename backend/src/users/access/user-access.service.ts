import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { Idea } from '../../ideas/entities/idea.entity';
import { Reservation } from '../../reservations/entities/reservation.entity';
import { Role, User } from '../entities/user.entity';
import { ListUsersQueryDto } from './dto/list-users-query.dto';
import { AccessAction, UserAccessEvent } from './user-access-event.entity';

export const SELF_CHANGE_MESSAGE =
  'Você não pode alterar o perfil ou a situação da sua própria conta.';
export const LAST_ADMIN_MESSAGE =
  'O sistema precisa de pelo menos um administrador ativo.';

export interface UserAccessDetails {
  reservations: number;
  ideas: number;
  events: {
    id: number;
    action: AccessAction;
    createdAt: Date;
    actor: { id: number; name: string } | null;
  }[];
}

/** Escapa curingas do LIKE para buscar o texto literal. */
const likeTerm = (search: string) =>
  `%${search.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;

/**
 * Trava os administradores ativos, sempre na mesma ordem (por id), antes de
 * qualquer outra linha: dois admins alterando um ao outro não entram em deadlock
 * e o segundo vê o resultado do primeiro.
 */
export async function lockActiveAdmins(
  manager: EntityManager,
): Promise<User[]> {
  return manager
    .createQueryBuilder(User, 'admin')
    .where('admin.role = :role', { role: Role.ADMIN })
    .andWhere('admin.deactivatedAt IS NULL')
    .orderBy('admin.id', 'ASC')
    .setLock('pessimistic_write')
    .getMany();
}

@Injectable()
export class UserAccessService {
  constructor(
    @InjectRepository(User)
    private readonly users: Repository<User>,
    @InjectRepository(UserAccessEvent)
    private readonly events: Repository<UserAccessEvent>,
  ) {}

  async list(query: ListUsersQueryDto) {
    const builder = this.users.createQueryBuilder('user');
    builder.where('1 = 1');
    if (query.search)
      builder.andWhere('(user.name LIKE :term OR user.email LIKE :term)', {
        term: likeTerm(query.search),
      });
    if (query.role) builder.andWhere('user.role = :role', { role: query.role });
    if (query.status === 'active')
      builder.andWhere('user.deactivatedAt IS NULL');
    if (query.status === 'inactive')
      builder.andWhere('user.deactivatedAt IS NOT NULL');
    const [items, total] = await builder
      .orderBy('user.name', 'ASC')
      .addOrderBy('user.id', 'ASC')
      .skip((query.page - 1) * query.limit)
      .take(query.limit)
      .getManyAndCount();
    return { items, total, page: query.page, limit: query.limit };
  }

  async details(id: number): Promise<UserAccessDetails> {
    const user = await this.users.findOneBy({ id });
    if (!user) throw new NotFoundException('Conta não encontrada.');
    const reservations = await this.users.manager.count(Reservation, {
      where: { userId: id },
    });
    const ideas = await this.users.manager.count(Idea, {
      where: { authorId: id },
    });
    const events = await this.events.find({
      where: { userId: id },
      relations: { actor: true },
      order: { createdAt: 'DESC', id: 'DESC' },
    });
    return {
      reservations,
      ideas,
      // Do ator, só o necessário para o histórico.
      events: events.map((event) => ({
        id: event.id,
        action: event.action,
        createdAt: event.createdAt,
        actor: event.actor
          ? { id: event.actor.id, name: event.actor.name }
          : null,
      })),
    };
  }

  changeRole(actorId: number, targetId: number, role: Role): Promise<User> {
    return this.change(actorId, targetId, (target, admins) => {
      if (target.role === role) return null;
      if (role === Role.ADMIN) {
        if (target.deactivatedAt)
          throw new ConflictException('Reative a conta antes de promovê-la.');
        target.role = Role.ADMIN;
        return AccessAction.PROMOTED;
      }
      this.assertNotLastAdmin(target, admins);
      target.role = role;
      target.tokenVersion++;
      return AccessAction.DEMOTED;
    });
  }

  changeStatus(
    actorId: number,
    targetId: number,
    active: boolean,
  ): Promise<User> {
    return this.change(actorId, targetId, (target, admins) => {
      if (active === (target.deactivatedAt === null)) return null;
      if (active) {
        target.deactivatedAt = null;
        return AccessAction.REACTIVATED;
      }
      this.assertNotLastAdmin(target, admins);
      target.deactivatedAt = new Date();
      target.tokenVersion++;
      return AccessAction.DEACTIVATED;
    });
  }

  /** Aplica a mudança e grava o histórico na mesma transação. */
  private async change(
    actorId: number,
    targetId: number,
    apply: (target: User, admins: User[]) => AccessAction | null,
  ): Promise<User> {
    if (actorId === targetId) throw new ForbiddenException(SELF_CHANGE_MESSAGE);
    return this.users.manager.transaction(async (manager) => {
      const admins = await lockActiveAdmins(manager);
      if (!admins.some((admin) => admin.id === actorId))
        throw new ForbiddenException(
          'Sua conta não tem mais permissão de administrador.',
        );
      const target = await manager.findOne(User, {
        where: { id: targetId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!target) throw new NotFoundException('Conta não encontrada.');
      const action = apply(target, admins);
      if (!action) return target;
      const saved = await manager.save(User, target);
      await manager.save(
        UserAccessEvent,
        manager.create(UserAccessEvent, { userId: targetId, action, actorId }),
      );
      return saved;
    });
  }

  private assertNotLastAdmin(target: User, admins: User[]) {
    const isActiveAdmin = admins.some((admin) => admin.id === target.id);
    if (isActiveAdmin && admins.length <= 1)
      throw new ConflictException(LAST_ADMIN_MESSAGE);
  }
}
