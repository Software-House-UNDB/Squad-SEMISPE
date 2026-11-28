import { apiClient, apiDownload } from './api';
import type { MyReservation, MyReservationDetail, MyReservationPage } from '../models/my-reservation.model';
import type { ReservationStatus } from '../models/admin-reservation.model';

const options = (token: string, signal?: AbortSignal) => ({ token, signal, cache: 'no-store' as const });
export function fetchMyReservations(
  page: number,
  status: ReservationStatus | 'all',
  token: string,
  signal?: AbortSignal,
): Promise<MyReservationPage> {
  const query = new URLSearchParams({ page: String(page), limit: '10' });
  if (status !== 'all') query.set('status', status);
  return apiClient(`reservations/mine?${query}`, options(token, signal));
}
export function fetchMyReservation(
  id: number,
  token: string,
  signal?: AbortSignal,
): Promise<MyReservationDetail> {
  return apiClient(`reservations/mine/${id}`, options(token, signal));
}
export function cancelMyReservation(id: number, token: string): Promise<MyReservation> {
  return apiClient(`reservations/mine/${id}/cancel`, {
    ...options(token),
    method: 'PATCH',
    body: JSON.stringify({ status: 'cancelled' }),
  });
}
export function downloadMyReservationAttachment(
  id: number,
  attachmentId: number,
  token: string,
  signal?: AbortSignal,
) {
  return apiDownload(`reservations/mine/${id}/attachments/${attachmentId}`, options(token, signal));
}
