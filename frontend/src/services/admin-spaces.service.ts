import { apiClient } from './api';
import type { Space, SpaceState } from '../models/space.model';
import type { AdminSpace, SpaceInput } from '../models/admin-space.model';

const privateOptions = (token: string, signal?: AbortSignal) => ({ token, signal, cache: 'no-store' as const });

export function fetchAdminSpaces(token: string, signal?: AbortSignal): Promise<AdminSpace[]> {
  return apiClient('spaces/admin', privateOptions(token, signal));
}
export function createSpace(input: SpaceInput, token: string): Promise<Space> {
  return apiClient('spaces', { method: 'POST', token, body: JSON.stringify(input) });
}
export function updateSpace(
  id: number,
  input: Partial<SpaceInput> & { state?: SpaceState },
  token: string
): Promise<Space> {
  return apiClient(`spaces/${id}`, { method: 'PATCH', token, body: JSON.stringify(input) });
}
export function deleteSpace(id: number, token: string): Promise<void> {
  return apiClient(`spaces/${id}`, { method: 'DELETE', token });
}
