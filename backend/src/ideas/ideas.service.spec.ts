import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../auth/strategies/jwt.strategy';
import { Role, User } from '../users/entities/user.entity';
import { Idea, IdeaCategory, IdeaStatus } from './entities/idea.entity';
import { IdeasService } from './ideas.service';
import { IdeaReview } from './entities/idea-review.entity';

describe('IdeasService (regras de dono e de status)', () => {
  const author: AuthenticatedUser = {
    userId: 2,
    email: 'autor@example.com',
    role: Role.USER,
  };
  const stranger: AuthenticatedUser = {
    userId: 3,
    email: 'outro@example.com',
    role: Role.USER,
  };
  const admin: AuthenticatedUser = {
    userId: 1,
    email: 'admin@example.com',
    role: Role.ADMIN,
  };

  let stored: Idea | null;
  let repository: {
    create: jest.Mock;
    save: jest.Mock;
    find: jest.Mock;
    findOne: jest.Mock;
    findOneBy: jest.Mock;
    update: jest.Mock;
    delete: jest.Mock;
    manager: { transaction: jest.Mock };
  };
  let manager: {
    findOne: jest.Mock;
    save: jest.Mock;
    create: jest.Mock;
    getRepository: jest.Mock;
  };
  let service: IdeasService;

  const buildIdea = (status = IdeaStatus.SUBMITTED): Idea =>
    Object.assign(new Idea(), {
      id: 10,
      title: 'Ideia',
      category: IdeaCategory.OTHER,
      authorId: author.userId,
      status,
    });

  beforeEach(() => {
    stored = buildIdea();
    repository = {
      create: jest.fn((data: Partial<Idea>) => Object.assign(new Idea(), data)),
      save: jest.fn((idea: Idea) => Promise.resolve({ ...idea, id: 10 })),
      find: jest.fn().mockResolvedValue([]),
      findOne: jest.fn(() => Promise.resolve(stored)),
      findOneBy: jest.fn(() => Promise.resolve(stored)),
      update: jest.fn().mockResolvedValue({ affected: 1 }),
      delete: jest.fn().mockResolvedValue({ affected: 1 }),
      manager: {
        transaction: jest.fn(
          (operation: (value: typeof manager) => Promise<unknown>) =>
            operation(manager),
        ),
      },
    };
    manager = {
      findOne: jest.fn((entity: unknown) =>
        Promise.resolve(
          entity === User ? { id: 1, name: 'Admin', role: Role.ADMIN } : stored,
        ),
      ),
      save: jest.fn().mockResolvedValue(undefined),
      create: jest.fn((_entity: unknown, data: unknown) => data),
      getRepository: jest.fn(() => repository),
    };
    service = new IdeasService(repository as never);
  });

  it('grava o autor recebido e devolve a ideia com o proponente', async () => {
    const result = await service.create(
      {
        title: 'Ideia',
        category: IdeaCategory.OTHER,
        problem: 'p',
        solution: 's',
        expectedBenefits: 'b',
        targetAudience: 't',
        applicationArea: 'a',
        residenceNeighborhood: 'Centro',
      },
      author.userId,
    );
    expect(repository.create).toHaveBeenCalledWith(
      expect.objectContaining({ authorId: author.userId }),
    );
    expect(repository.findOne).toHaveBeenCalledWith(
      expect.objectContaining({ relations: { author: true } }),
    );
    expect(result).toEqual(stored);
  });

  it('nunca seleciona senha, CPF, CNPJ ou role do autor', async () => {
    await service.findAll();
    const [{ select }] = repository.find.mock.calls[0] as [
      { select: { author: Record<string, boolean> } },
    ];
    expect(Object.keys(select.author).sort()).toEqual(
      ['email', 'id', 'institution', 'name', 'phone'].sort(),
    );
  });

  describe('findOne', () => {
    it('permite ao autor e ao admin', async () => {
      await expect(service.findOne(10, author)).resolves.toEqual(stored);
      await expect(service.findOne(10, admin)).resolves.toEqual(stored);
    });

    it('retorna 403 para outro usuário', async () => {
      await expect(service.findOne(10, stranger)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });

    it('retorna 404 para ideia inexistente', async () => {
      stored = null;
      await expect(service.findOne(10, admin)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('update (conteúdo)', () => {
    it('permite ao autor enquanto a ideia está submitted', async () => {
      await service.update(10, { title: 'Novo' }, author);
      expect(repository.update).toHaveBeenCalledWith(
        { id: 10, authorId: author.userId, status: IdeaStatus.SUBMITTED },
        { title: 'Novo' },
      );
    });

    it('retorna 409 depois que a avaliação começou', async () => {
      stored = buildIdea(IdeaStatus.EVALUATION);
      await expect(
        service.update(10, { title: 'Novo' }, author),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(repository.update).not.toHaveBeenCalled();
    });

    it('retorna 409 se o status mudar durante a gravação', async () => {
      repository.update.mockResolvedValue({ affected: 0 });
      await expect(
        service.update(10, { title: 'Novo' }, author),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it.each([
      ['outro usuário', stranger],
      ['admin que não é o autor', admin],
    ])('retorna 403 para %s', async (_, user) => {
      await expect(
        service.update(10, { title: 'Novo' }, user),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(repository.update).not.toHaveBeenCalled();
    });

    it('retorna 404 para ideia inexistente', async () => {
      stored = null;
      await expect(
        service.update(10, { title: 'Novo' }, author),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('não grava nada quando o corpo está vazio', async () => {
      await expect(service.update(10, {}, author)).resolves.toEqual(stored);
      expect(repository.update).not.toHaveBeenCalled();
    });
  });

  describe('updateStatus', () => {
    it('altera o status de qualquer ideia', async () => {
      stored = buildIdea(IdeaStatus.APPROVED);
      await expect(
        service.updateStatus(
          10,
          { status: IdeaStatus.SUBMITTED },
          admin.userId,
        ),
      ).resolves.toEqual(stored);
      expect(manager.save).toHaveBeenCalledWith(
        IdeaReview,
        expect.objectContaining({
          ideaId: 10,
          fromStatus: IdeaStatus.APPROVED,
          toStatus: IdeaStatus.SUBMITTED,
          reviewerId: admin.userId,
          reviewerName: 'Admin',
        }),
      );
    });

    it('retorna 404 para ideia inexistente', async () => {
      stored = null;
      await expect(
        service.updateStatus(10, { status: IdeaStatus.APPROVED }, admin.userId),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('recusa uma etapa de referência desatualizada sem alterar a ideia ou histórico', async () => {
      stored = buildIdea(IdeaStatus.EVALUATION);
      await expect(
        service.updateStatus(
          10,
          { status: IdeaStatus.APPROVED, expectedStatus: IdeaStatus.SUBMITTED },
          admin.userId,
        ),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(manager.save).not.toHaveBeenCalled();
    });

    it('registra observação na mesma etapa sem exigir mudança de status', async () => {
      await service.updateStatus(
        10,
        { status: IdeaStatus.SUBMITTED, note: '  Em triagem  ' },
        admin.userId,
      );
      expect(manager.save).toHaveBeenCalledWith(
        IdeaReview,
        expect.objectContaining({
          fromStatus: IdeaStatus.SUBMITTED,
          toStatus: IdeaStatus.SUBMITTED,
          note: 'Em triagem',
        }),
      );
    });

    it('não gera histórico vazio quando nada mudou', async () => {
      await service.updateStatus(
        10,
        { status: IdeaStatus.SUBMITTED, note: '  ' },
        admin.userId,
      );
      expect(manager.save).not.toHaveBeenCalled();
    });

    it('não grava análise se o administrador perdeu acesso', async () => {
      manager.findOne.mockResolvedValueOnce(null);
      await expect(
        service.updateStatus(
          10,
          { status: IdeaStatus.EVALUATION },
          admin.userId,
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(manager.save).not.toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    it('permite ao autor enquanto a ideia está submitted', async () => {
      await service.remove(10, author);
      expect(repository.delete).toHaveBeenCalledWith({
        id: 10,
        authorId: author.userId,
        status: IdeaStatus.SUBMITTED,
      });
    });

    it('retorna 409 para o autor depois que a avaliação começou', async () => {
      stored = buildIdea(IdeaStatus.UNDER_ANALYSIS);
      await expect(service.remove(10, author)).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(repository.delete).not.toHaveBeenCalled();
    });

    it('retorna 403 para outro usuário', async () => {
      await expect(service.remove(10, stranger)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      expect(repository.delete).not.toHaveBeenCalled();
    });

    it('permite ao admin em qualquer status', async () => {
      stored = buildIdea(IdeaStatus.IMPLEMENTED);
      await service.remove(10, admin);
      expect(repository.delete).toHaveBeenCalledWith({ id: 10 });
      expect(repository.findOneBy).not.toHaveBeenCalled();
    });

    it('retorna 404 ao admin para ideia inexistente', async () => {
      repository.delete.mockResolvedValue({ affected: 0 });
      await expect(service.remove(10, admin)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });
});
