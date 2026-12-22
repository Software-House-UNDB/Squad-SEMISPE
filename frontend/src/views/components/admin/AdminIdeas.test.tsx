import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { AdminIdea } from '../../../models/admin-idea.model';
import { fetchAdminIdea, fetchAdminIdeas, reviewIdea } from '../../../services/admin-ideas.service';
import { ApiError } from '../../../services/api';
import { AdminIdeas } from './AdminIdeas';

vi.mock('../../../services/admin-ideas.service', () => ({
  fetchAdminIdea: vi.fn(),
  fetchAdminIdeas: vi.fn(),
  reviewIdea: vi.fn(),
}));
const idea: AdminIdea = {
  id: 7,
  title: 'Mobilidade acessível',
  category: 'mobility',
  status: 'submitted',
  problem: 'Problema identificado',
  solution: 'Solução proposta pela comunidade',
  expectedBenefits: 'Mais inclusão',
  targetAudience: 'Moradores',
  applicationArea: 'São Luís',
  residenceNeighborhood: 'Centro',
  createdAt: '2026-12-01T12:00:00.000Z',
  updatedAt: '2026-12-01T12:00:00.000Z',
  author: {
    id: 2,
    name: 'Maria Silva',
    email: 'maria@example.com',
    phone: '98999999999',
    institution: 'Comunidade',
  },
  reviews: [],
};
let client: QueryClient;
let expired: () => void;
beforeEach(() => {
  vi.resetAllMocks();
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  expired = vi.fn();
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '');
  };
  vi.mocked(fetchAdminIdeas).mockResolvedValue({ items: [idea], total: 1, page: 1, limit: 20 });
  vi.mocked(fetchAdminIdea).mockResolvedValue(idea);
  vi.mocked(reviewIdea).mockResolvedValue({ ...idea, status: 'evaluation' });
});
afterEach(() => {
  cleanup();
  client.clear();
});
function show(url = '/admin/ideias?ideia=7') {
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[url]}>
        <AdminIdeas token="admin-token" accountId={1} onSessionExpired={expired} />
      </MemoryRouter>
    </QueryClientProvider>
  );
}
async function detail() {
  return (await screen.findByRole('heading', { name: 'Mobilidade acessível' })).closest('section')!;
}
function draft(note = 'Conferir a viabilidade') {
  fireEvent.change(screen.getByLabelText('Etapa da ideia'), { target: { value: 'evaluation' } });
  fireEvent.change(screen.getByLabelText('Observação interna (opcional)'), { target: { value: note } });
  fireEvent.click(screen.getByRole('button', { name: 'Revisar atualização' }));
}

describe('gestão do Banco de ideias', () => {
  it('mostra a proposta completa e o contato do autor sem editar o conteúdo', async () => {
    show();
    const panel = within(await detail());
    expect(panel.getByText('maria@example.com')).toBeTruthy();
    expect(panel.getByText('Solução proposta pela comunidade')).toBeTruthy();
    expect(panel.getByText('Mais inclusão')).toBeTruthy();
    expect(panel.getByText('Centro')).toBeTruthy();
    expect(panel.queryByDisplayValue(idea.title)).toBeNull();
    expect(panel.getByText('Esta ideia ainda não possui análises registradas.')).toBeTruthy();
    expect(panel.getByRole('button', { name: 'Revisar atualização' }).hasAttribute('disabled')).toBe(true);
  });

  it('mantém a consulta de ideias antigas sem bairro', async () => {
    vi.mocked(fetchAdminIdea).mockResolvedValue({ ...idea, residenceNeighborhood: null });
    show();
    expect(within(await detail()).getByText('Não informado')).toBeTruthy();
  });

  it('só envia após confirmar e atualiza a etapa, a lista e o acompanhamento público', async () => {
    const invalidation = vi.spyOn(client, 'invalidateQueries');
    show();
    await detail();
    draft();
    expect(reviewIdea).not.toHaveBeenCalled();
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Conferir a viabilidade')).toBeTruthy();
    vi.mocked(fetchAdminIdea).mockResolvedValue({
      ...idea,
      status: 'evaluation',
      reviews: [
        {
          id: 1,
          fromStatus: 'submitted',
          toStatus: 'evaluation',
          note: 'Conferir a viabilidade',
          reviewerId: 1,
          reviewerName: 'Ana Admin',
          createdAt: idea.createdAt,
        },
      ],
    });
    const confirm = within(dialog).getByRole('button', { name: 'Registrar análise' });
    fireEvent.click(confirm);
    fireEvent.click(confirm);
    expect(await screen.findByText('Análise da ideia #7 registrada.')).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(reviewIdea).toHaveBeenCalledTimes(1);
    expect(reviewIdea).toHaveBeenCalledWith(
      7,
      { status: 'evaluation', expectedStatus: 'submitted', note: 'Conferir a viabilidade' },
      'admin-token'
    );
    expect(screen.getByText(/Ana Admin/)).toBeTruthy();
    expect(invalidation).toHaveBeenCalledWith(expect.objectContaining({ queryKey: ['my-ideas'] }));
    expect((screen.getByLabelText('Observação interna (opcional)') as HTMLTextAreaElement).value).toBe('');
  });

  it('cancela a confirmação mantendo a observação digitada', async () => {
    show();
    await detail();
    draft();
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Voltar' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(reviewIdea).not.toHaveBeenCalled();
    expect((screen.getByLabelText('Observação interna (opcional)') as HTMLTextAreaElement).value).toBe(
      'Conferir a viabilidade'
    );
  });

  it('registra uma observação sem mudar a etapa', async () => {
    show();
    await detail();
    fireEvent.change(screen.getByLabelText('Observação interna (opcional)'), {
      target: { value: 'Somente anotação' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Revisar atualização' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Registrar análise' }));
    await waitFor(() =>
      expect(reviewIdea).toHaveBeenCalledWith(
        7,
        { status: 'submitted', expectedStatus: 'submitted', note: 'Somente anotação' },
        'admin-token'
      )
    );
  });

  it('preserva a observação se outro administrador muda a etapa e exige conferir a nova etapa', async () => {
    show();
    await detail();
    draft('Não perder este parecer');
    vi.mocked(reviewIdea).mockRejectedValue(new ApiError(409, 'A etapa mudou.'));
    vi.mocked(fetchAdminIdea).mockResolvedValue({ ...idea, status: 'approved' });
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Registrar análise' }));
    expect(await screen.findByText('A etapa mudou.')).toBeTruthy();
    expect(await screen.findByText(/Sua observação foi preservada/)).toBeTruthy();
    expect((screen.getByLabelText('Observação interna (opcional)') as HTMLTextAreaElement).value).toBe(
      'Não perder este parecer'
    );
    expect(screen.getByRole('button', { name: 'Revisar atualização' }).hasAttribute('disabled')).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Usar etapa atual' }));
    expect((screen.getByLabelText('Etapa da ideia') as HTMLSelectElement).value).toBe('approved');
    expect(screen.getByRole('button', { name: 'Revisar atualização' }).hasAttribute('disabled')).toBe(false);
  });

  it('combina filtros e reinicia a paginação mantendo o detalhe aberto', async () => {
    show('/admin/ideias?busca=Maria&categoria=mobility&etapa=submitted&pagina=3&ideia=7');
    await detail();
    expect(fetchAdminIdeas).toHaveBeenCalledWith(
      { search: 'Maria', category: 'mobility', status: 'submitted', page: 3 },
      'admin-token',
      expect.any(AbortSignal)
    );
    fireEvent.change(screen.getByLabelText('Categoria'), { target: { value: 'health' } });
    await waitFor(() =>
      expect(fetchAdminIdeas).toHaveBeenLastCalledWith(
        { search: 'Maria', category: 'health', status: 'submitted', page: 1 },
        'admin-token',
        expect.any(AbortSignal)
      )
    );
    expect(screen.getByRole('heading', { name: idea.title })).toBeTruthy();
  });

  it('busca texto e limpa os filtros', async () => {
    show('/admin/ideias');
    const input = screen.getByPlaceholderText('Buscar proposta');
    fireEvent.change(input, { target: { value: '  acessível  ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Buscar ideias' }));
    await waitFor(() =>
      expect(fetchAdminIdeas).toHaveBeenLastCalledWith(
        expect.objectContaining({ search: 'acessível', page: 1 }),
        'admin-token',
        expect.any(AbortSignal)
      )
    );
    fireEvent.click(screen.getByRole('button', { name: 'Limpar filtros' }));
    await waitFor(() =>
      expect(fetchAdminIdeas).toHaveBeenLastCalledWith(
        { search: '', category: 'all', status: 'all', page: 1 },
        'admin-token',
        expect.any(AbortSignal)
      )
    );
  });

  it('apresenta lista vazia e mantém detalhe independente dos filtros', async () => {
    vi.mocked(fetchAdminIdeas).mockResolvedValue({ items: [], total: 0, page: 1, limit: 20 });
    show();
    await detail();
    expect(await screen.findByText('Nenhuma ideia encontrada.')).toBeTruthy();
    expect(screen.getByLabelText('Etapa da ideia')).toBeTruthy();
  });

  it('explica falhas e permite tentar de novo', async () => {
    vi.mocked(fetchAdminIdeas).mockRejectedValue(new ApiError(403, 'Acesso administrativo necessário.'));
    show('/admin/ideias');
    expect(await screen.findByText('Acesso administrativo necessário.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Tentar novamente' })).toBeTruthy();
  });

  it('encerra a sessão expirada', async () => {
    vi.mocked(fetchAdminIdeas).mockRejectedValue(new ApiError(401, 'Sessão expirada.'));
    show('/admin/ideias');
    await waitFor(() => expect(expired).toHaveBeenCalled());
  });
});
