import type { AdminIdea, AdminIdeaFilters, AdminIdeaPage, IdeaReviewInput } from '../models/admin-idea.model';
import type { Idea } from '../models/idea.model';
import { apiClient } from './api';

export function fetchAdminIdeas(
  filters: AdminIdeaFilters,
  token: string,
  signal?: AbortSignal
): Promise<AdminIdeaPage> {
  const query = new URLSearchParams({ page: String(filters.page), limit: '20' });
  if (filters.search) query.set('search', filters.search);
  if (filters.category !== 'all') query.set('category', filters.category);
  if (filters.status !== 'all') query.set('status', filters.status);
  return apiClient(`ideas/admin?${query}`, { token, signal, cache: 'no-store' });
}

export function fetchAdminIdea(id: number, token: string, signal?: AbortSignal): Promise<AdminIdea> {
  return apiClient(`ideas/admin/${id}`, { token, signal, cache: 'no-store' });
}

export function reviewIdea(id: number, input: IdeaReviewInput, token: string): Promise<Idea> {
  return apiClient(`ideas/${id}/status`, { method: 'PATCH', token, body: JSON.stringify(input) });
}
