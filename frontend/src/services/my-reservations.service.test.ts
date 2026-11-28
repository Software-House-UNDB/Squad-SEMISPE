import { afterEach, expect, it, vi } from 'vitest';
import {
  cancelMyReservation,
  downloadMyReservationAttachment,
  fetchMyReservation,
  fetchMyReservations,
} from './my-reservations.service';
afterEach(() => vi.unstubAllGlobals());
it('consulta rotas próprias autenticadas, sem userId e sem cache', async () => {
  const fetchMock = vi.fn().mockImplementation(async () => new Response('{}', { status: 200 }));
  vi.stubGlobal('fetch', fetchMock);
  await fetchMyReservations(2, 'approved', 'token');
  await fetchMyReservation(12, 'token');
  await downloadMyReservationAttachment(12, 7, 'token');
  expect(fetchMock.mock.calls[0][0]).toContain('reservations/mine?page=2&limit=10&status=approved');
  expect(fetchMock.mock.calls[1][0]).toContain('reservations/mine/12');
  expect(fetchMock.mock.calls[2][0]).toContain('reservations/mine/12/attachments/7');
  for (const [url, options] of fetchMock.mock.calls) {
    expect(url).not.toContain('userId');
    expect(options.cache).toBe('no-store');
    expect(options.headers.get('Authorization')).toBe('Bearer token');
  }
});
it('cancela com estado fixo e sem dados editáveis', async () => {
  const fetchMock = vi.fn().mockResolvedValue(new Response('{}', { status: 200 }));
  vi.stubGlobal('fetch', fetchMock);
  await cancelMyReservation(12, 'token');
  const [url, options] = fetchMock.mock.calls[0];
  expect(url).toContain('reservations/mine/12/cancel');
  expect(options.method).toBe('PATCH');
  expect(JSON.parse(options.body)).toEqual({ status: 'cancelled' });
});
