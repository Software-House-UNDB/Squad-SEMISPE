import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { ReactNode } from 'react';
import type { AdminSpace, SpaceInput } from '../models/admin-space.model';
import { ApiError } from '../services/api';
import { createSpace, deleteSpace, fetchAdminSpaces, updateSpace } from '../services/admin-spaces.service';
import { useAdminSpacesViewModel } from './useAdminSpacesViewModel';

vi.mock('../services/admin-spaces.service', () => ({
  fetchAdminSpaces: vi.fn(),
  createSpace: vi.fn(),
  updateSpace: vi.fn(),
  deleteSpace: vi.fn(),
}));

const free: AdminSpace = {
  id: 3,
  name: 'Sala de Reunião 1',
  description: null,
  location: 'Bloco A',
  capacity: 8,
  photoUrls: [],
  equipment: [],
  amenities: ['Ar-condicionado'],
  state: 'active',
  reservations: { total: 0, upcomingPending: 0, upcomingApproved: 0 },
};
const reserved: AdminSpace = {
  ...free,
  id: 6,
  name: 'Espaço Multiuso',
  reservations: { total: 5, upcomingPending: 2, upcomingApproved: 3 },
};
const input: SpaceInput = {
  name: 'Copa',
  description: null,
  location: null,
  capacity: 4,
  photoUrls: [],
  equipment: [],
  amenities: [],
};

let client: QueryClient;
beforeEach(() => {
  vi.resetAllMocks();
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  vi.mocked(fetchAdminSpaces).mockResolvedValue([free, reserved]);
  vi.mocked(updateSpace).mockResolvedValue(free);
  vi.mocked(createSpace).mockResolvedValue({ ...free, id: 9 });
  vi.mocked(deleteSpace).mockResolvedValue(undefined);
});
afterEach(() => {
  cleanup();
  client.clear();
});
function setup(url = '/admin/espacos') {
  const expired = vi.fn();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[url]}>{children}</MemoryRouter>
    </QueryClientProvider>
  );
  const hook = renderHook(() => useAdminSpacesViewModel('admin-token', 1, expired), { wrapper });
  return { ...hook, expired };
}
async function loaded(url?: string) {
  const hook = setup(url);
  await waitFor(() => expect(hook.result.current.spaces.isSuccess).toBe(true));
  return hook;
}

describe('gestão administrativa de espaços', () => {
  it('só desativa depois da confirmação e envia state inactive uma única vez', async () => {
    const hook = await loaded();
    act(() => hook.result.current.requestAction('deactivate', reserved));
    expect(updateSpace).not.toHaveBeenCalled();
    expect(hook.result.current.pendingAction).toEqual({ action: 'deactivate', space: reserved });
    act(() => {
      void hook.result.current.confirmAction();
      void hook.result.current.confirmAction();
    });
    await waitFor(() => expect(hook.result.current.isSaving).toBe(false));
    expect(updateSpace).toHaveBeenCalledTimes(1);
    expect(updateSpace).toHaveBeenCalledWith(6, { state: 'inactive' }, 'admin-token');
    expect(hook.result.current.pendingAction).toBeNull();
    expect(hook.result.current.notice?.kind).toBe('success');
    // Carga inicial, recarga ao abrir a confirmação e recarga após salvar.
    expect(fetchAdminSpaces).toHaveBeenCalledTimes(3);
  });

  it('ativa enviando state active', async () => {
    const hook = await loaded();
    act(() => hook.result.current.requestAction('activate', { ...free, state: 'inactive' }));
    await act(() => hook.result.current.confirmAction());
    expect(updateSpace).toHaveBeenCalledWith(3, { state: 'active' }, 'admin-token');
  });

  it('exclui espaço sem reservas após confirmação', async () => {
    const hook = await loaded();
    act(() => hook.result.current.requestAction('delete', free));
    await act(() => hook.result.current.confirmAction());
    expect(deleteSpace).toHaveBeenCalledWith(3, 'admin-token');
    expect(hook.result.current.notice?.message).toContain('Sala de Reunião 1');
  });

  it('não abre a confirmação de exclusão para espaço com reservas', async () => {
    const hook = await loaded();
    act(() => hook.result.current.requestAction('delete', reserved));
    expect(hook.result.current.pendingAction).toBeNull();
  });

  it('mostra a mensagem do back-end em conflito e recarrega a lista', async () => {
    vi.mocked(deleteSpace).mockRejectedValue(
      new ApiError(409, 'O espaço possui reservas e não pode ser excluído. Desative-o para impedir novas solicitações.')
    );
    const hook = await loaded();
    act(() => hook.result.current.requestAction('delete', free));
    await act(() => hook.result.current.confirmAction());
    expect(hook.result.current.notice).toEqual({
      kind: 'error',
      message: 'O espaço possui reservas e não pode ser excluído. Desative-o para impedir novas solicitações.',
    });
    expect(hook.result.current.pendingAction).toBeNull();
    expect(fetchAdminSpaces).toHaveBeenCalledTimes(3);
  });

  it('encerra a sessão quando uma alteração recebe 401', async () => {
    vi.mocked(updateSpace).mockRejectedValue(new ApiError(401, 'Unauthorized'));
    const hook = await loaded();
    act(() => hook.result.current.requestAction('deactivate', free));
    await act(() => hook.result.current.confirmAction());
    expect(hook.expired).toHaveBeenCalled();
  });

  it('encerra a sessão quando a listagem recebe 401', async () => {
    vi.mocked(fetchAdminSpaces).mockRejectedValue(new ApiError(401, 'Unauthorized'));
    const hook = setup();
    await waitFor(() => expect(hook.expired).toHaveBeenCalled());
  });

  it('abre o formulário de cadastro pela URL e cria o espaço', async () => {
    const hook = await loaded('/admin/espacos?espaco=novo');
    expect(hook.result.current.editing).toBe('new');
    let saved = false;
    await act(async () => {
      saved = await hook.result.current.save(input);
    });
    expect(saved).toBe(true);
    expect(createSpace).toHaveBeenCalledWith(input, 'admin-token');
    expect(hook.result.current.editing).toBeNull();
  });

  it('edita o espaço aberto pela URL', async () => {
    const hook = await loaded('/admin/espacos?espaco=3');
    expect(hook.result.current.editing).toEqual(free);
    await act(async () => {
      await hook.result.current.save(input);
    });
    // Só os campos que diferem do espaço salvo.
    expect(updateSpace).toHaveBeenCalledWith(
      3,
      { name: 'Copa', location: null, capacity: 4, amenities: [] },
      'admin-token'
    );
  });

  it('mantém o formulário aberto quando o cadastro falha', async () => {
    vi.mocked(createSpace).mockRejectedValue(new ApiError(400, 'O nome é obrigatório.'));
    const hook = await loaded('/admin/espacos?espaco=novo');
    let saved = true;
    await act(async () => {
      saved = await hook.result.current.save(input);
    });
    expect(saved).toBe(false);
    expect(hook.result.current.editing).toBe('new');
    expect(hook.result.current.notice).toEqual({ kind: 'error', message: 'O nome é obrigatório.' });
  });

  it('recarrega as contagens ao abrir a confirmação, para o aviso não ficar desatualizado', async () => {
    const hook = await loaded();
    const fresh = { ...reserved, reservations: { total: 7, upcomingPending: 3, upcomingApproved: 4 } };
    vi.mocked(fetchAdminSpaces).mockResolvedValue([free, fresh]);
    act(() => hook.result.current.requestAction('deactivate', reserved));
    await waitFor(() => expect(hook.result.current.pendingAction?.space.reservations.upcomingApproved).toBe(4));
    expect(fetchAdminSpaces).toHaveBeenCalledTimes(2);
  });

  it('na edição envia só os campos alterados', async () => {
    const hook = await loaded('/admin/espacos?espaco=3');
    await act(async () => {
      await hook.result.current.save({
        name: 'Sala Renomeada',
        description: free.description,
        location: free.location,
        capacity: free.capacity,
        photoUrls: [...free.photoUrls],
        equipment: [...free.equipment],
        amenities: [...free.amenities],
      });
    });
    expect(updateSpace).toHaveBeenCalledWith(3, { name: 'Sala Renomeada' }, 'admin-token');
  });

  it('não chama a API quando nada mudou na edição', async () => {
    const hook = await loaded('/admin/espacos?espaco=3');
    let saved = false;
    await act(async () => {
      saved = await hook.result.current.save({
        name: free.name,
        description: free.description,
        location: free.location,
        capacity: free.capacity,
        photoUrls: [],
        equipment: [],
        amenities: ['Ar-condicionado'],
      });
    });
    expect(saved).toBe(true);
    expect(updateSpace).not.toHaveBeenCalled();
    expect(hook.result.current.editing).toBeNull();
  });

  it('abre o painel de bloqueios pela URL em vez do formulário', async () => {
    const hook = await loaded('/admin/espacos?espaco=3&bloqueios=1');
    expect(hook.result.current.blocksFor?.id).toBe(3);
    expect(hook.result.current.editing).toBeNull();
  });
});
