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

const SUCCESS: Record<SpaceAction, (name: string) => string> = {
  activate: (name) => `${name} foi ativado e voltou a receber solicitações.`,
  deactivate: (name) => `${name} foi desativado e não recebe novas solicitações.`,
  delete: (name) => `${name} foi excluído.`,
};

export function useAdminSpacesViewModel(token: string, accountId: number, onSessionExpired: () => void) {
  const client = useQueryClient();
  const [params, setParams] = useSearchParams();
  const [pendingAction, setPendingAction] = useState<{ action: SpaceAction; space: AdminSpace } | null>(null);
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
  const editing: AdminSpace | 'new' | null =
    rawEditing === 'novo'
      ? 'new'
      : /^\d+$/.test(rawEditing ?? '')
        ? (spaces.data?.find((space) => space.id === Number(rawEditing)) ?? null)
        : null;

  const setEditing = (value: string | null) => {
    if (saving.current) return;
    const query = new URLSearchParams(params);
    if (value) query.set('espaco', value);
    else query.delete('espaco');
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

  const save = async (input: SpaceInput): Promise<boolean> => {
    if (saving.current || !editing) return false;
    const target = editing;
    const saved = await run(
      () => (target === 'new' ? createSpace(input, token) : updateSpace(target.id, input, token)),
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
    setPendingAction({ action, space });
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
    setPendingAction(null);
  };

  return {
    spaces,
    editing,
    openNew: () => setEditing('novo'),
    openEdit: (id: number) => setEditing(String(id)),
    closeForm: () => setEditing(null),
    save,
    pendingAction,
    requestAction,
    cancelAction: () => {
      if (!saving.current) setPendingAction(null);
    },
    confirmAction,
    isSaving,
    notice,
    clearNotice: () => setNotice(null),
    refresh,
  };
}
