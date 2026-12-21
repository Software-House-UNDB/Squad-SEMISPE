import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import type { AdminIdeaFilters, IdeaReviewInput } from '../models/admin-idea.model';
import { IDEA_CATEGORIES, IDEA_FLOW } from '../models/idea.model';
import { ApiError } from '../services/api';
import { fetchAdminIdea, fetchAdminIdeas, reviewIdea } from '../services/admin-ideas.service';
import { myIdeasQueryKey } from '../services/ideas.service';
import { adminQueryKey } from './useAdminReservationsViewModel';

const retry = (count: number, error: Error) =>
  !(error instanceof ApiError && error.status < 500) && count < 1;
export function ideasAdminError(error: unknown): string {
  if (error instanceof ApiError && error.status < 500) return error.message;
  return 'Não foi possível concluir a operação. Confira a conexão e tente novamente.';
}

export function useAdminIdeasViewModel(token: string, accountId: number, onSessionExpired: () => void) {
  const client = useQueryClient();
  const [params, setParams] = useSearchParams();
  const filters: AdminIdeaFilters = {
    search: (params.get('busca') ?? '').slice(0, 100),
    category: IDEA_CATEGORIES.find((item) => item.id === params.get('categoria'))?.id ?? 'all',
    status: IDEA_FLOW.find((item) => item.status === params.get('etapa'))?.status ?? 'all',
    page: Math.min(1_000_000, Math.max(1, Math.floor(Number(params.get('pagina'))) || 1)),
  };
  const rawId = Number(params.get('ideia'));
  const selectedId = Number.isSafeInteger(rawId) && rawId > 0 && rawId <= 2147483647 ? rawId : null;
  const key = [...adminQueryKey, accountId, 'ideas'];
  const list = useQuery({
    queryKey: [...key, 'list', filters],
    queryFn: ({ signal }) => fetchAdminIdeas(filters, token, signal),
    retry,
    refetchInterval: 30_000,
  });
  const detail = useQuery({
    queryKey: [...key, 'detail', selectedId],
    queryFn: ({ signal }) => fetchAdminIdea(selectedId!, token, signal),
    enabled: Boolean(selectedId),
    retry,
    refetchInterval: 30_000,
  });
  const [pendingReview, setPendingReview] = useState<{
    id: number;
    title: string;
    input: IdeaReviewInput;
  } | null>(null);
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [reviewVersion, setReviewVersion] = useState(0);
  const saving = useRef(false);
  const unauthorized = [list.error, detail.error].some(
    (error) => error instanceof ApiError && error.status === 401
  );
  useEffect(() => {
    if (unauthorized) onSessionExpired();
  }, [unauthorized, onSessionExpired]);

  const write = (next: AdminIdeaFilters, id: number | null) => {
    const query = new URLSearchParams();
    if (next.search) query.set('busca', next.search);
    if (next.category !== 'all') query.set('categoria', next.category);
    if (next.status !== 'all') query.set('etapa', next.status);
    if (next.page > 1) query.set('pagina', String(next.page));
    if (id) query.set('ideia', String(id));
    setParams(query);
  };
  const refresh = () => client.invalidateQueries({ queryKey: key });

  const confirmReview = async () => {
    if (saving.current || !pendingReview) return;
    const pending = pendingReview;
    saving.current = true;
    setIsSaving(true);
    setNotice(null);
    let saved = false;
    try {
      await reviewIdea(pending.id, pending.input, token);
      saved = true;
      setNotice({ kind: 'success', message: `Análise da ideia #${pending.id} registrada.` });
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) onSessionExpired();
      else setNotice({ kind: 'error', message: ideasAdminError(error) });
    } finally {
      await Promise.all([refresh(), client.invalidateQueries({ queryKey: myIdeasQueryKey })]);
      if (saved) setReviewVersion((version) => version + 1);
      setPendingReview(null);
      saving.current = false;
      setIsSaving(false);
    }
  };

  return {
    list,
    detail,
    filters,
    selectedId,
    pendingReview,
    isSaving,
    notice,
    reviewVersion,
    clearNotice: () => setNotice(null),
    refresh,
    changeFilters: (next: Partial<AdminIdeaFilters>) => {
      if (saving.current) return;
      write({ ...filters, ...next, page: next.page ?? 1 }, selectedId);
      setNotice(null);
    },
    select: (id: number | null) => {
      if (saving.current) return;
      write(filters, id);
      setNotice(null);
    },
    requestReview: (input: IdeaReviewInput) => {
      if (saving.current || !detail.data || detail.data.id !== selectedId) return;
      setNotice(null);
      setPendingReview({ id: detail.data.id, title: detail.data.title, input });
    },
    cancelReview: () => {
      if (!saving.current) setPendingReview(null);
    },
    confirmReview,
  };
}
