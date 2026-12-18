import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import type { BlockInput, SpaceBlock } from '../models/space-block.model';
import { ApiError } from '../services/api';
import {
  createSpaceBlock,
  deleteSpaceBlock,
  fetchBlockConflicts,
  fetchSpaceBlocks,
} from '../services/space-blocks.service';
import { useSpaceBlocksViewModel } from './useSpaceBlocksViewModel';

vi.mock('../services/space-blocks.service', () => ({
  fetchSpaceBlocks: vi.fn(),
  fetchBlockConflicts: vi.fn(),
  createSpaceBlock: vi.fn(),
  deleteSpaceBlock: vi.fn(),
}));

const input: BlockInput = { startAt: '2099-06-10T14:00', endAt: '2099-06-12T09:30', reason: 'maintenance', note: null };
const block: SpaceBlock = {
  id: 4,
  spaceId: 6,
  ...input,
  createdAt: '2099-06-01T12:00:00.000Z',
  createdBy: { id: 7, name: 'Maria' },
};

let client: QueryClient;
beforeEach(() => {
  vi.resetAllMocks();
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  vi.mocked(fetchSpaceBlocks).mockResolvedValue([block]);
  vi.mocked(fetchBlockConflicts).mockResolvedValue({ pending: 1, approved: 2 });
  vi.mocked(createSpaceBlock).mockResolvedValue(block);
  vi.mocked(deleteSpaceBlock).mockResolvedValue(undefined);
});
afterEach(() => {
  cleanup();
  client.clear();
});
async function setup() {
  const expired = vi.fn();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const hook = renderHook(() => useSpaceBlocksViewModel(6, 'admin-token', 1, expired), { wrapper });
  await waitFor(() => expect(hook.result.current.blocks.isSuccess).toBe(true));
  return { ...hook, expired };
}

describe('bloqueios: viewmodel', () => {
  it('consulta as reservas do período antes de criar e só cria após confirmar, uma vez', async () => {
    const hook = await setup();
    const invalidate = vi.spyOn(client, 'invalidateQueries');
    await act(() => hook.result.current.review(input));
    expect(fetchBlockConflicts).toHaveBeenCalledWith(6, input, 'admin-token');
    expect(createSpaceBlock).not.toHaveBeenCalled();
    expect(hook.result.current.pendingCreate).toEqual({ input, conflicts: { pending: 1, approved: 2 } });
    const formKey = hook.result.current.formKey;
    act(() => {
      void hook.result.current.confirmCreate();
      void hook.result.current.confirmCreate();
    });
    await waitFor(() => expect(hook.result.current.isSaving).toBe(false));
    expect(createSpaceBlock).toHaveBeenCalledTimes(1);
    expect(createSpaceBlock).toHaveBeenCalledWith(6, input, 'admin-token');
    expect(hook.result.current.pendingCreate).toBeNull();
    expect(hook.result.current.formKey).not.toBe(formKey);
    expect(hook.result.current.notice?.kind).toBe('success');
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['schedule'] });
  });

  it('cancelar a confirmação não cria nada', async () => {
    const hook = await setup();
    await act(() => hook.result.current.review(input));
    act(() => hook.result.current.cancelCreate());
    expect(hook.result.current.pendingCreate).toBeNull();
    expect(createSpaceBlock).not.toHaveBeenCalled();
  });

  it('remove após confirmação', async () => {
    const hook = await setup();
    act(() => hook.result.current.requestRemove(block));
    expect(hook.result.current.pendingRemove).toEqual(block);
    await act(() => hook.result.current.confirmRemove());
    expect(deleteSpaceBlock).toHaveBeenCalledWith(6, 4, 'admin-token');
    expect(hook.result.current.pendingRemove).toBeNull();
  });

  it('mostra a mensagem do back-end em conflito e recarrega a lista', async () => {
    vi.mocked(deleteSpaceBlock).mockRejectedValue(
      new ApiError(409, 'Bloqueios encerrados ficam no histórico e não podem ser removidos.')
    );
    const hook = await setup();
    act(() => hook.result.current.requestRemove(block));
    await act(() => hook.result.current.confirmRemove());
    expect(hook.result.current.notice).toEqual({
      kind: 'error',
      message: 'Bloqueios encerrados ficam no histórico e não podem ser removidos.',
    });
    expect(fetchSpaceBlocks).toHaveBeenCalledTimes(2);
  });

  it('erro na consulta de conflitos vira aviso e não abre a confirmação', async () => {
    vi.mocked(fetchBlockConflicts).mockRejectedValue(new ApiError(400, 'O fim deve ser depois do início.'));
    const hook = await setup();
    await act(() => hook.result.current.review(input));
    expect(hook.result.current.pendingCreate).toBeNull();
    expect(hook.result.current.notice).toEqual({ kind: 'error', message: 'O fim deve ser depois do início.' });
  });

  it('encerra a sessão quando uma alteração recebe 401', async () => {
    vi.mocked(createSpaceBlock).mockRejectedValue(new ApiError(401, 'Unauthorized'));
    const hook = await setup();
    await act(() => hook.result.current.review(input));
    await act(() => hook.result.current.confirmCreate());
    expect(hook.expired).toHaveBeenCalled();
  });

  it('mostra a mensagem do back-end quando o bloqueio já não existe', async () => {
    vi.mocked(deleteSpaceBlock).mockRejectedValue(new ApiError(404, 'Bloqueio não encontrado.'));
    const hook = await setup();
    act(() => hook.result.current.requestRemove(block));
    await act(() => hook.result.current.confirmRemove());
    expect(hook.result.current.notice).toEqual({ kind: 'error', message: 'Bloqueio não encontrado.' });
  });
});
