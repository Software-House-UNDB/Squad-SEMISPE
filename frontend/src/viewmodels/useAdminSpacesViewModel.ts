import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { canDelete, type AdminSpace, type SpaceAction, type SpaceInput } from '../models/admin-space.model';
import { ApiError } from '../services/api';
import { createSpace, deleteSpace, fetchAdminSpaces, updateSpace } from '../services/admin-spaces.service';
import { spacesQueryKey } from '../services/spaces.service';
import { adminQueryKey } from './useAdminReservationsViewModel';

const retry = (count: number, error: Error) => !(error instanceof ApiError && error.status < 500) && count < 1;

export function spacesAdminError(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 403)
      return 'Sua conta não tem permissão para esta operação. Entre novamente com uma conta administrativa.';
    if (error.status === 404) return 'O espaço não foi encontrado. Atualize a lista.';
    if (error.status < 500) return error.message;
  }
  return 'Não foi possível concluir a operação. Confira a conexão e tente novamente.';
}

/** Campos do formulário que mudaram em relação ao espaço salvo */
function changedFields(space: AdminSpace, input: SpaceInput): Partial<SpaceInput> {
  const changes: Partial<SpaceInput> = {};
  for (const field of Object.keys(input) as (keyof SpaceInput)[]) {
    const before = space[field];
    const after = input[field];
    const same =
      Array.isArray(before) && Array.isArray(after)
        ? before.length === after.length && before.every((item, index) => item === after[index])
        : before === after;
    if (!same) Object.assign(changes, { [field]: after });
  }
  return changes;
}

const SUCCESS: Record<SpaceAction, (name: string) => string> = {
  activate: (name) => `${name} foi ativado e voltou a receber solicitações.`,
  deactivate: (name) => `${name} foi desativado e não recebe novas solicitações.`,
  delete: (name) => `${name} foi excluído.`,
};

export function useAdminSpacesViewModel(token: string, accountId: number, onSessionExpired: () => void) {
  const client = useQueryClient();
  const [params, setParams] = useSearchParams();
  const [requested, setRequested] = useState<{ action: SpaceAction; space: AdminSpace } | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const saving = useRef(false);
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);
  // Sob adminQueryKey: o logout do painel descarta estas respostas. O segmento
  // não pode ser 'spaces', já usado pelas reservas para a lista pública (sem contagens).
  const key = [...adminQueryKey, accountId, 'space-management'];
  const spaces = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => fetchAdminSpaces(token, signal),
    retry,
  });

  const unauthorized = spaces.error instanceof ApiError && spaces.error.status === 401;
  useEffect(() => {
    if (unauthorized) onSessionExpired();
  }, [unauthorized, onSessionExpired]);

  const rawEditing = params.get('espaco');
  const showBlocks = params.get('bloqueios') === '1';
  const selected = /^\d+$/.test(rawEditing ?? '')
    ? (spaces.data?.find((space) => space.id === Number(rawEditing)) ?? null)
    : null;
  // ?espaco=<id>&bloqueios=1 abre os bloqueios; ?espaco=<id> sozinho, a edição.
  const blocksFor: AdminSpace | null = showBlocks ? selected : null;
  const editing: AdminSpace | 'new' | null = showBlocks ? null : rawEditing === 'novo' ? 'new' : selected;

  const setEditing = (value: string | null, blocks = false) => {
    if (saving.current) return;
    const query = new URLSearchParams(params);
    if (value) query.set('espaco', value);
    else query.delete('espaco');
    if (blocks) query.set('bloqueios', '1');
    else query.delete('bloqueios');
    setParams(query);
  };

  const refresh = () =>
    Promise.all([
      client.invalidateQueries({ queryKey: key }),
      client.invalidateQueries({ queryKey: spacesQueryKey }),
    ]);

  /** Executa uma alteração com proteção contra duplo clique e tratamento de sessão */
  const run = async (operation: () => Promise<unknown>, success: string): Promise<boolean> => {
    saving.current = true;
    setIsSaving(true);
    setNotice(null);
    try {
      await operation();
      setNotice({ kind: 'success', message: success });
      await refresh();
      return true;
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        onSessionExpired();
        return false;
      }
      setNotice({ kind: 'error', message: spacesAdminError(error) });
      await refresh();
      return false;
    } finally {
      saving.current = false;
      setIsSaving(false);
    }
  };

  // A confirmação usa as contagens mais recentes; o retrato do clique só vale até a lista recarregar.
  const pendingAction = requested && {
    action: requested.action,
    space: spaces.data?.find((space) => space.id === requested.space.id) ?? requested.space,
  };

  const save = async (input: SpaceInput): Promise<boolean> => {
    if (saving.current || !editing) return false;
    const target = editing;
    // Só envia o que mudou: renomear não deve disparar a checagem de reservas do back-end.
    const changes = target === 'new' ? input : changedFields(target, input);
    if (target !== 'new' && Object.keys(changes).length === 0) {
      setEditing(null);
      return true;
    }
    const saved = await run(
      () => (target === 'new' ? createSpace(input, token) : updateSpace(target.id, changes, token)),
      target === 'new' ? `${input.name} foi cadastrado.` : `${input.name} foi atualizado.`
    );
    if (saved) setEditing(null);
    return saved;
  };

  const requestAction = (action: SpaceAction, space: AdminSpace) => {
    if (saving.current) return;
    // O botão já fica desabilitado; esta guarda evita abrir o modal por outro caminho.
    if (action === 'delete' && !canDelete(space)) return;
    setNotice(null);
    setRequested({ action, space });
    void spaces.refetch();
  };

  const confirmAction = async () => {
    if (saving.current || !pendingAction) return;
    const { action, space } = pendingAction;
    await run(
      () =>
        action === 'delete'
          ? deleteSpace(space.id, token)
          : updateSpace(space.id, { state: action === 'activate' ? 'active' : 'inactive' }, token),
      SUCCESS[action](space.name)
    );
    setRequested(null);
  };

  return {
    spaces,
    editing,
    openNew: () => setEditing('novo'),
    openEdit: (id: number) => setEditing(String(id)),
    closeForm: () => setEditing(null),
    blocksFor,
    openBlocks: (id: number) => setEditing(String(id), true),
    closeBlocks: () => setEditing(null),
    save,
    pendingAction,
    requestAction,
    cancelAction: () => {
      if (!saving.current) setRequested(null);
    },
    confirmAction,
    isSaving,
    notice,
    clearNotice: () => setNotice(null),
    refresh,
  };
}
