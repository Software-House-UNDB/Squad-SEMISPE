import { apiClient } from './api';
import type { UserRole } from '../models/auth.model';
import type { AdminUser, UserAccessDetails, UserFilters, UserPage } from '../models/admin-user.model';

const privateOptions = (token: string, signal?: AbortSignal) => ({ token, signal, cache: 'no-store' as const });

export function fetchAdminUsers(filters: UserFilters, token: string, signal?: AbortSignal): Promise<UserPage> {
  const query = new URLSearchParams({ page: String(filters.page), limit: '20' });
  if (filters.search) query.set('search', filters.search);
  if (filters.role !== 'all') query.set('role', filters.role);
  if (filters.status !== 'all') query.set('status', filters.status);
  return apiClient(`users?${query}`, privateOptions(token, signal));
}
export function fetchUserAccess(id: number, token: string, signal?: AbortSignal): Promise<UserAccessDetails> {
  return apiClient(`users/${id}/access`, privateOptions(token, signal));
}
export function changeUserRole(id: number, role: UserRole, token: string): Promise<AdminUser> {
  return apiClient(`users/${id}/role`, { method: 'PATCH', token, body: JSON.stringify({ role }) });
}
export function changeUserStatus(id: number, active: boolean, token: string): Promise<AdminUser> {
  return apiClient(`users/${id}/status`, { method: 'PATCH', token, body: JSON.stringify({ active }) });
}
