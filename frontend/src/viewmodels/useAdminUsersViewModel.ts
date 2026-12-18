import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import type { AdminUser, UserAction, UserFilters } from '../models/admin-user.model';
import { ApiError } from '../services/api';
import { changeUserRole, changeUserStatus, fetchAdminUsers, fetchUserAccess } from '../services/admin-users.service';
import { adminQueryKey } from './useAdminReservationsViewModel';

const retry = (count: number, error: Error) => !(error instanceof ApiError && error.status < 500) && count < 1;

export function usersAdminError(error: unknown): string {
  if (error instanceof ApiError && error.status < 500) return error.message;
  return 'Não foi possível concluir a operação. Confira a conexão e tente novamente.';
}

const SUCCESS: Record<UserAction, (name: string) => string> = {
  promote: (name) => `${name} agora é administrador.`,
  demote: (name) => `${name} agora é usuário comum.`,
  deactivate: (name) => `A conta de ${name} foi desativada.`,
  reactivate: (name) => `A conta de ${name} foi reativada.`,
};

export function useAdminUsersViewModel(token: string, accountId: number, onSessionExpired: () => void) {
  const client = useQueryClient();
  const [params, setParams] = useSearchParams();
  const rawRole = params.get('perfil');
  const rawStatus = params.get('situacao');
  const filters: UserFilters = {
    search: (params.get('busca') ?? '').slice(0, 100),
    role: rawRole === 'user' || rawRole === 'admin' ? rawRole : 'all',
    status: rawStatus === 'active' || rawStatus === 'inactive' ? rawStatus : 'all',
    page: Math.min(1_000_000, Math.max(1, Math.floor(Number(params.get('pagina'))) || 1)),
  };
  const rawId = Number(params.get('conta'));
  const selectedId = Number.isInteger(rawId) && rawId > 0 ? rawId : null;
  const [pendingAction, setPendingAction] = useState<{ action: UserAction; user: AdminUser } | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const saving = useRef(false);
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);
  // Última versão conhecida da conta alterada: mantém o detalhe aberto mesmo
  // quando a mudança a tira do filtro atual (ex.: rebaixar com "Administradores").
  const [changed, setChanged] = useState<AdminUser | null>(null);
  // Sob adminQueryKey: o logout do painel descarta estas respostas.
  const key = [...adminQueryKey, accountId, 'users'];
  const list = useQuery({
    queryKey: [...key, 'list', filters],
    queryFn: ({ signal }) => fetchAdminUsers(filters, token, signal),
    retry,
  });
  const detail = useQuery({
    queryKey: [...key, 'access', selectedId],
    queryFn: ({ signal }) => fetchUserAccess(selectedId!, token, signal),
    enabled: Boolean(selectedId),
    retry,
    staleTime: 0,
  });
  const unauthorized = [list.error, detail.error].some((error) => error instanceof ApiError && error.status === 401);
  useEffect(() => {
    if (unauthorized) onSessionExpired();
  }, [unauthorized, onSessionExpired]);

  const writeParams = (next: UserFilters, conta: number | null) => {
    const query = new URLSearchParams();
    if (next.search) query.set('busca', next.search);
    if (next.role !== 'all') query.set('perfil', next.role);
    if (next.status !== 'all') query.set('situacao', next.status);
    if (next.page > 1) query.set('pagina', String(next.page));
    if (conta) query.set('conta', String(conta));
    setParams(query);
  };
  const changeFilters = (next: Partial<UserFilters>) => {
    writeParams({ ...filters, ...next, page: next.page ?? 1 }, selectedId);
    setNotice(null);
  };
  const select = (id: number | null) => {
    if (saving.current) return;
    writeParams(filters, id);
    setNotice(null);
  };

  const confirmAction = async () => {
    if (saving.current || !pendingAction) return;
    const { action, user } = pendingAction;
    saving.current = true;
    setIsSaving(true);
    setNotice(null);
    try {
      const updated =
        action === 'promote' || action === 'demote'
          ? await changeUserRole(user.id, action === 'promote' ? 'admin' : 'user', token)
          : await changeUserStatus(user.id, action === 'reactivate', token);
      setChanged(updated);
      setNotice({ kind: 'success', message: SUCCESS[action](user.name) });
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        onSessionExpired();
        return;
      }
      setNotice({ kind: 'error', message: usersAdminError(error) });
    } finally {
      saving.current = false;
      setIsSaving(false);
      setPendingAction(null);
      await client.invalidateQueries({ queryKey: key });
    }
  };

  return {
    filters,
    changeFilters,
    list,
    selectedId,
    selected:
      list.data?.items.find((user) => user.id === selectedId) ?? (changed?.id === selectedId ? changed : null),
    select,
    detail,
    pendingAction,
    requestAction: (action: UserAction, user: AdminUser) => {
      if (saving.current) return;
      setNotice(null);
      setPendingAction({ action, user });
    },
    cancelAction: () => {
      if (!saving.current) setPendingAction(null);
    },
    confirmAction,
    isSaving,
    notice,
    clearNotice: () => setNotice(null),
    refresh: () => client.invalidateQueries({ queryKey: key }),
  };
}
