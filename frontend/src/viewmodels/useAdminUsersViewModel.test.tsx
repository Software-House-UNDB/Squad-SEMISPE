import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { ReactNode } from 'react';
import type { AdminUser } from '../models/admin-user.model';
import { ApiError } from '../services/api';
import {
  changeUserRole,
  changeUserStatus,
  fetchAdminUsers,
  fetchUserAccess,
} from '../services/admin-users.service';
import { useAdminUsersViewModel } from './useAdminUsersViewModel';

vi.mock('../services/admin-users.service', () => ({
  fetchAdminUsers: vi.fn(),
  fetchUserAccess: vi.fn(),
  changeUserRole: vi.fn(),
  changeUserStatus: vi.fn(),
}));

const maria: AdminUser = {
  id: 2,
  name: 'Maria',
  email: 'maria@example.com',
  phone: null,
  institution: null,
  cpf: '52998224725',
  cnpj: null,
  role: 'user',
  deactivatedAt: null,
  createdAt: '2026-01-01T12:00:00.000Z',
};

let client: QueryClient;
beforeEach(() => {
  vi.resetAllMocks();
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  vi.mocked(fetchAdminUsers).mockResolvedValue({ items: [maria], total: 1, page: 1, limit: 20 });
  vi.mocked(fetchUserAccess).mockResolvedValue({ reservations: 2, ideas: 0, events: [] });
  vi.mocked(changeUserRole).mockResolvedValue({ ...maria, role: 'admin' });
  vi.mocked(changeUserStatus).mockResolvedValue(maria);
});
afterEach(() => {
  cleanup();
  client.clear();
});
async function setup(url = '/admin/usuarios') {
  const expired = vi.fn();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[url]}>{children}</MemoryRouter>
    </QueryClientProvider>
  );
  const hook = renderHook(() => useAdminUsersViewModel('admin-token', 1, expired), { wrapper });
  await waitFor(() => expect(hook.result.current.list.isSuccess).toBe(true));
  return { ...hook, expired };
}

describe('usuários: viewmodel', () => {
  it('lê os filtros da URL e volta para a primeira página ao filtrar', async () => {
    const hook = await setup('/admin/usuarios?busca=maria&perfil=admin&situacao=inactive&pagina=3');
    expect(hook.result.current.filters).toEqual({ search: 'maria', role: 'admin', status: 'inactive', page: 3 });
    expect(fetchAdminUsers).toHaveBeenCalledWith(hook.result.current.filters, 'admin-token', expect.any(AbortSignal));
    act(() => hook.result.current.changeFilters({ role: 'user' }));
    expect(hook.result.current.filters).toEqual({ search: 'maria', role: 'user', status: 'inactive', page: 1 });
  });

  it('abre o detalhe da conta selecionada', async () => {
    const hook = await setup('/admin/usuarios?conta=2');
    await waitFor(() => expect(hook.result.current.detail.isSuccess).toBe(true));
    expect(hook.result.current.selected).toEqual(maria);
    expect(fetchUserAccess).toHaveBeenCalledWith(2, 'admin-token', expect.any(AbortSignal));
  });

  it('promove só após confirmar, uma única vez', async () => {
    const hook = await setup();
    act(() => hook.result.current.requestAction('promote', maria));
    expect(changeUserRole).not.toHaveBeenCalled();
    act(() => {
      void hook.result.current.confirmAction();
      void hook.result.current.confirmAction();
    });
    await waitFor(() => expect(hook.result.current.isSaving).toBe(false));
    expect(changeUserRole).toHaveBeenCalledTimes(1);
    expect(changeUserRole).toHaveBeenCalledWith(2, 'admin', 'admin-token');
    expect(hook.result.current.pendingAction).toBeNull();
    expect(hook.result.current.notice?.kind).toBe('success');
  });

  it.each([
    ['demote', () => expect(changeUserRole).toHaveBeenCalledWith(2, 'user', 'admin-token')],
    ['deactivate', () => expect(changeUserStatus).toHaveBeenCalledWith(2, false, 'admin-token')],
    ['reactivate', () => expect(changeUserStatus).toHaveBeenCalledWith(2, true, 'admin-token')],
  ] as const)('envia a ação %s', async (action, check) => {
    const hook = await setup();
    act(() => hook.result.current.requestAction(action, maria));
    await act(() => hook.result.current.confirmAction());
    check();
  });

  it('mostra a mensagem do back-end em conflito', async () => {
    vi.mocked(changeUserRole).mockRejectedValue(
      new ApiError(409, 'O sistema precisa de pelo menos um administrador ativo.')
    );
    const hook = await setup();
    act(() => hook.result.current.requestAction('demote', { ...maria, role: 'admin' }));
    await act(() => hook.result.current.confirmAction());
    expect(hook.result.current.notice).toEqual({
      kind: 'error',
      message: 'O sistema precisa de pelo menos um administrador ativo.',
    });
  });

  it('encerra a sessão quando recebe 401', async () => {
    vi.mocked(changeUserStatus).mockRejectedValue(new ApiError(401, 'Unauthorized'));
    const hook = await setup();
    act(() => hook.result.current.requestAction('deactivate', maria));
    await act(() => hook.result.current.confirmAction());
    expect(hook.expired).toHaveBeenCalled();
  });

  it('mantém o detalhe aberto quando a conta sai do filtro depois da ação', async () => {
    const admin = { ...maria, role: 'admin' as const };
    vi.mocked(fetchAdminUsers).mockResolvedValue({ items: [admin], total: 1, page: 1, limit: 20 });
    vi.mocked(changeUserRole).mockResolvedValue({ ...maria, role: 'user' });
    const hook = await setup('/admin/usuarios?perfil=admin&conta=2');
    expect(hook.result.current.selected?.role).toBe('admin');
    vi.mocked(fetchAdminUsers).mockResolvedValue({ items: [], total: 0, page: 1, limit: 20 });
    act(() => hook.result.current.requestAction('demote', admin));
    await act(() => hook.result.current.confirmAction());
    await waitFor(() => expect(hook.result.current.list.data?.items).toEqual([]));
    expect(hook.result.current.selected).toEqual({ ...maria, role: 'user' });
  });
});
