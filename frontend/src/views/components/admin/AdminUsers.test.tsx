import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { AdminUser } from '../../../models/admin-user.model';
import { fetchAdminUsers, fetchUserAccess } from '../../../services/admin-users.service';
import { AdminUsers } from './AdminUsers';

vi.mock('../../../services/admin-users.service', () => ({
  fetchAdminUsers: vi.fn(),
  fetchUserAccess: vi.fn(),
  changeUserRole: vi.fn(),
  changeUserStatus: vi.fn(),
}));

const account = (id: number, name: string, role: 'user' | 'admin', deactivatedAt: string | null = null): AdminUser => ({
  id,
  name,
  email: `c${id}@example.com`,
  phone: '98999999999',
  institution: null,
  cpf: '52998224725',
  cnpj: null,
  role,
  deactivatedAt,
  createdAt: '2026-01-01T12:00:00.000Z',
});
const eu = account(1, 'Ana Admin', 'admin');
const maria = account(2, 'Maria Silva', 'user', '2026-12-01T12:00:00.000Z');

let client: QueryClient;
beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  vi.mocked(fetchAdminUsers).mockResolvedValue({ items: [eu, maria], total: 2, page: 1, limit: 20 });
  vi.mocked(fetchUserAccess).mockResolvedValue({
    reservations: 2,
    ideas: 0,
    events: [
      {
        id: 3,
        action: 'promoted',
        createdAt: '2026-12-02T19:40:00.000Z',
        actor: { id: 9, name: 'Pedro Brasil' },
      },
    ],
  });
});
afterEach(() => {
  cleanup();
  client.clear();
});
function show(url = '/admin/usuarios') {
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[url]}>
        <AdminUsers token="admin-token" accountId={1} onSessionExpired={vi.fn()} />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('AdminUsers', () => {
  it('mostra perfil, situação e marca a própria conta', async () => {
    show();
    const mine = (await screen.findByText('Ana Admin')).closest('li')!;
    expect(within(mine).getByText('Você')).toBeTruthy();
    expect(within(mine).getByText('Administrador')).toBeTruthy();
    const other = screen.getByText('Maria Silva').closest('li')!;
    expect(within(other).getByText('Desativada')).toBeTruthy();
    expect(within(other).getByText('Usuário')).toBeTruthy();
  });

  it('mostra dados, vínculos e histórico de outra conta com as ações possíveis', async () => {
    show('/admin/usuarios?conta=2');
    expect(await screen.findByText('2 reservas')).toBeTruthy();
    expect(screen.getByText('0 ideias')).toBeTruthy();
    expect(screen.getByText(/Promovida a administradora por Pedro Brasil/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Reativar conta' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Promover a administrador' })).toBeNull();
  });

  it('não oferece ações na própria conta e explica o motivo', async () => {
    show('/admin/usuarios?conta=1');
    expect(await screen.findByText('Você não pode alterar o perfil ou a situação da sua própria conta.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Desativar conta|Tornar usuário comum/ })).toBeNull();
  });

  it('mostra o estado vazio', async () => {
    vi.mocked(fetchAdminUsers).mockResolvedValue({ items: [], total: 0, page: 1, limit: 20 });
    show();
    expect(await screen.findByText('Nenhuma conta encontrada com esses filtros.')).toBeTruthy();
  });

  it('mostra erro com opção de tentar de novo', async () => {
    vi.mocked(fetchAdminUsers).mockRejectedValue(new Error('offline'));
    show();
    expect(await screen.findByRole('button', { name: 'Tentar novamente' }, { timeout: 4000 })).toBeTruthy();
  });

  it('oferece voltar à primeira página quando a página atual ficou vazia', async () => {
    vi.mocked(fetchAdminUsers).mockResolvedValue({ items: [], total: 3, page: 3, limit: 20 });
    show('/admin/usuarios?situacao=active&pagina=3');
    fireEvent.click(await screen.findByRole('button', { name: 'Ir para a primeira página' }));
    await waitFor(() =>
      expect(fetchAdminUsers).toHaveBeenLastCalledWith(
        { search: '', role: 'all', status: 'active', page: 1 },
        'admin-token',
        expect.any(AbortSignal)
      )
    );
  });
});
