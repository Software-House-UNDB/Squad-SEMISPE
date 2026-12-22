import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  EntityManager,
  FindOptionsSelect,
  IsNull,
  QueryFailedError,
  Repository,
} from 'typeorm';
import type { AuthenticatedUser } from '../auth/strategies/jwt.strategy';
import { Role, User } from '../users/entities/user.entity';
import { CreateIdeaDto } from './dto/create-idea.dto';
import { UpdateIdeaDto } from './dto/update-idea.dto';
import { Idea, IdeaCategory, IdeaStatus } from './entities/idea.entity';
import { IdeaReview } from './entities/idea-review.entity';
import { ListAdminIdeasQueryDto } from './dto/list-admin-ideas-query.dto';
import { UpdateIdeaStatusDto } from './dto/update-idea-status.dto';

export interface IdeaFilters {
  category?: IdeaCategory;
  status?: IdeaStatus;
}

type IdeaWithAuthor = Omit<Idea, 'author'> & {
  author?: Pick<User, 'id' | 'name' | 'institution' | 'email' | 'phone'> | null;
};

// A projeção também elimina propriedades inicializadas na classe User, mesmo
// quando elas não foram selecionadas pelo TypeORM.
function publicAuthor(idea: Idea): IdeaWithAuthor {
  const author = idea.author;
  return {
    ...idea,
    author: author
      ? {
          id: author.id,
          name: author.name,
          institution: author.institution,
          email: author.email,
          phone: author.phone,
        }
      : author,
  };
}

// Dados do proponente devolvidos junto da ideia: nunca senha, CPF, CNPJ ou role.
const SELECT_WITH_AUTHOR: FindOptionsSelect<Idea> = {
  id: true,
  title: true,
  category: true,
  residenceNeighborhood: true,
  problem: true,
  solution: true,
  expectedBenefits: true,
  targetAudience: true,
  applicationArea: true,
  status: true,
  authorId: true,
  createdAt: true,
  updatedAt: true,
  author: { id: true, name: true, institution: true, email: true, phone: true },
};

const LOCKED_MESSAGE =
  'A ideia já está em avaliação e não pode mais ser alterada.';

@Injectable()
export class IdeasService {
  constructor(
    @InjectRepository(Idea)
    private readonly ideasRepository: Repository<Idea>,
  ) {}

  async create(dto: CreateIdeaDto, authorId: number): Promise<IdeaWithAuthor> {
    const idea = this.ideasRepository.create({ ...dto, authorId });
    const saved = await this.ideasRepository.save(idea);
    return this.findWithAuthor(saved.id);
  }

  async findAll(filters: IdeaFilters = {}): Promise<IdeaWithAuthor[]> {
    const ideas = await this.ideasRepository.find({
      // Filtros undefined são ignorados pelo TypeORM.
      where: { category: filters.category, status: filters.status },
      relations: { author: true },
      select: SELECT_WITH_AUTHOR,
      order: { createdAt: 'DESC', id: 'DESC' },
    });
    return ideas.map(publicAuthor);
  }

  findMine(authorId: number): Promise<Idea[]> {
    return this.ideasRepository.find({
      where: { authorId },
      order: { createdAt: 'DESC', id: 'DESC' },
    });
  }

  async findAdmin(query: ListAdminIdeasQueryDto) {
    const builder = this.ideasRepository
      .createQueryBuilder('idea')
      .leftJoin('idea.author', 'author')
      .select([
        'idea.id',
        'idea.title',
        'idea.category',
        'idea.status',
        'idea.authorId',
        'idea.createdAt',
        'idea.updatedAt',
        'author.id',
        'author.name',
      ])
      .where('1 = 1');
    if (query.search) {
      const term = `%${query.search.replace(/[\\%_]/g, (character) => `\\${character}`)}%`;
      builder.andWhere(
        '(idea.title LIKE :term OR author.name LIKE :term OR author.email LIKE :term)',
        { term },
      );
    }
    if (query.category)
      builder.andWhere('idea.category = :category', {
        category: query.category,
      });
    if (query.status)
      builder.andWhere('idea.status = :status', { status: query.status });
    const [items, total] = await builder
      .orderBy('idea.createdAt', 'DESC')
      .addOrderBy('idea.id', 'DESC')
      .skip((query.page - 1) * query.limit)
      .take(query.limit)
      .getManyAndCount();
    return {
      items: items.map(({ author, ...idea }) => ({
        ...idea,
        author: author ? { id: author.id, name: author.name } : null,
      })),
      total,
      page: query.page,
      limit: query.limit,
    };
  }

  async adminDetail(id: number) {
    // A proposta e seu histórico representam a mesma leitura do banco.
    return this.ideasRepository.manager.transaction(async (manager) => {
      const idea = await this.findWithAuthor(id, manager);
      const reviews = await manager.getRepository(IdeaReview).find({
        where: { ideaId: id },
        select: {
          id: true,
          fromStatus: true,
          toStatus: true,
          note: true,
          reviewerId: true,
          reviewerName: true,
          createdAt: true,
        },
        order: { createdAt: 'DESC', id: 'DESC' },
      });
      return { ...idea, reviews };
    });
  }

  async findOne(id: number, user: AuthenticatedUser): Promise<IdeaWithAuthor> {
    const idea = await this.findWithAuthor(id);
    if (user.role !== Role.ADMIN && idea.authorId !== user.userId) {
      throw new ForbiddenException('Você não tem acesso a esta ideia.');
    }
    return idea;
  }

  async update(
    id: number,
    dto: UpdateIdeaDto,
    user: AuthenticatedUser,
  ): Promise<IdeaWithAuthor> {
    await this.ensureAuthorCanChange(id, user);

    if (Object.keys(dto).length > 0) {
      // O WHERE com status garante a regra mesmo se o admin mudar o status
      // entre a conferência acima e esta gravação.
      const result = await this.ideasRepository.update(
        { id, authorId: user.userId, status: IdeaStatus.SUBMITTED },
        dto,
      );
      if (result.affected === 0) {
        throw new ConflictException(LOCKED_MESSAGE);
      }
    }
    return this.findWithAuthor(id);
  }

  async updateStatus(
    id: number,
    dto: UpdateIdeaStatusDto,
    reviewerId: number,
  ): Promise<IdeaWithAuthor> {
    return this.ideasRepository.manager.transaction(async (manager) => {
      // O administrador permanece ativo durante a gravação. Trava usuário antes
      // da ideia, sem inverter a ordem usada pela gestão de contas.
      const reviewer = await manager.findOne(User, {
        where: { id: reviewerId, role: Role.ADMIN, deactivatedAt: IsNull() },
        lock: { mode: 'pessimistic_read' },
      });
      if (!reviewer)
        throw new ForbiddenException(
          'Sua conta não possui mais acesso administrativo.',
        );
      const idea = await manager.findOne(Idea, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!idea) throw this.notFound(id);
      if (
        dto.expectedStatus !== undefined &&
        dto.expectedStatus !== idea.status
      ) {
        throw new ConflictException(
          'A etapa da ideia foi alterada por outra pessoa. Confira os dados atualizados antes de confirmar.',
        );
      }
      const note = dto.note?.trim() || null;
      if (idea.status !== dto.status || note) {
        const fromStatus = idea.status;
        idea.status = dto.status;
        await manager.save(Idea, idea);
        await manager.save(
          IdeaReview,
          manager.create(IdeaReview, {
            ideaId: id,
            fromStatus,
            toStatus: dto.status,
            note,
            reviewerId,
            reviewerName: reviewer.name,
          }),
        );
      }
      return this.findWithAuthor(id, manager);
    });
  }

  async remove(id: number, user: AuthenticatedUser): Promise<void> {
    if (user.role === Role.ADMIN) {
      const result = await this.deletePreservingHistory({ id });
      if (result.affected === 0) {
        throw this.notFound(id);
      }
      return;
    }

    await this.ensureAuthorCanChange(id, user);
    const result = await this.deletePreservingHistory({
      id,
      authorId: user.userId,
      status: IdeaStatus.SUBMITTED,
    });
    if (result.affected === 0) {
      throw new ConflictException(LOCKED_MESSAGE);
    }
  }

  private async findWithAuthor(
    id: number,
    manager?: EntityManager,
  ): Promise<IdeaWithAuthor> {
    const idea = await (
      manager?.getRepository(Idea) ?? this.ideasRepository
    ).findOne({
      where: { id },
      relations: { author: true },
      select: SELECT_WITH_AUTHOR,
    });
    if (!idea) {
      throw this.notFound(id);
    }
    return publicAuthor(idea);
  }

  private async deletePreservingHistory(criteria: {
    id: number;
    authorId?: number;
    status?: IdeaStatus;
  }) {
    try {
      return await this.ideasRepository.delete(criteria);
    } catch (error) {
      if (
        error instanceof QueryFailedError &&
        (error.driverError as { code?: string }).code ===
          'ER_ROW_IS_REFERENCED_2'
      ) {
        throw new ConflictException(
          'A ideia possui histórico de análise e não pode ser excluída.',
        );
      }
      throw error;
    }
  }

  // Só o autor altera o conteúdo, e só enquanto a ideia está "submitted".
  private async ensureAuthorCanChange(
    id: number,
    user: AuthenticatedUser,
  ): Promise<void> {
    const idea = await this.ideasRepository.findOneBy({ id });
    if (!idea) {
      throw this.notFound(id);
    }
    if (idea.authorId !== user.userId) {
      throw new ForbiddenException(
        'Somente o autor pode alterar o conteúdo desta ideia.',
      );
    }
    if (idea.status !== IdeaStatus.SUBMITTED) {
      throw new ConflictException(LOCKED_MESSAGE);
    }
  }

  private notFound(id: number): NotFoundException {
    return new NotFoundException(`Ideia com id ${id} não encontrada.`);
  }
}
