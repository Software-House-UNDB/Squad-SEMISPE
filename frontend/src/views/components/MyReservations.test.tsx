import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MyReservations } from './MyReservations';
import {
  cancelMyReservation,
  fetchMyReservation,
  fetchMyReservations,
} from '../../services/my-reservations.service';
import { ApiError } from '../../services/api';
import type { MyReservation } from '../../models/my-reservation.model';
vi.mock('../../services/my-reservations.service', () => ({
  cancelMyReservation: vi.fn(),
  downloadMyReservationAttachment: vi.fn(),
  fetchMyReservation: vi.fn(),
  fetchMyReservations: vi.fn(),
}));
const expired = vi.fn();
const reservation: MyReservation = {
  id: 12,
  spaceId: 2,
  space: {
    id: 2,
    name: 'Sala de Reunião 1',
    capacity: 8,
    description: null,
    photoUrls: [],
    equipment: [],
    location: null,
    amenities: [],
    state: 'active',
  },
  requester: {
    name: 'Maria Silva',
    email: 'maria@example.com',
    phone: '98999999999',
    document: '52998224725',
    type: 'pessoa-fisica',
    institution: null,
  },
  date: '2099-06-10',
  startTime: '09:00:00',
  endTime: '10:00:00',
  participants: 5,
  eventType: 'Reunião',
  equipment: [],
  needsItSupport: false,
  subject: 'Planejamento da equipe',
  consent: true,
  status: 'pending',
  reviewNote: null,
  reviewedAt: null,
  createdAt: '2026-11-28T12:00:00Z',
  updatedAt: '2026-11-28T12:00:00Z',
  canCancel: true,
};
let current: MyReservation;
let clients: QueryClient[] = [];
function setup(accountId = 2, token = 'conta-2') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  clients.push(client);
  const view = render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <MyReservations
          key={`${accountId}:${token}`}
          accountId={accountId}
          token={token}
          onExpired={expired}
        />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return Object.assign(view, { queryClient: client });
}
beforeEach(() => {
  vi.clearAllMocks();
  current = { ...reservation };
  vi.mocked(fetchMyReservations).mockImplementation(async () => ({
    items: [current],
    total: 1,
    page: 1,
    limit: 10,
  }));
  vi.mocked(fetchMyReservation).mockImplementation(async () => ({ ...current, attachments: [] }));
  vi.mocked(cancelMyReservation).mockImplementation(async () => {
    current = { ...current, status: 'cancelled', canCancel: false };
    return current;
  });
});
afterEach(() => {
  cleanup();
  clients.forEach((client) => client.clear());
  clients = [];
});
it('exibe detalhes somente leitura e status', async () => {
  setup();
  await screen.findByRole('heading', { name: 'Sala de Reunião 1' });
  expect(screen.getByText('Pendente', { selector: 'span' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Ver detalhes' }));
  const region = await screen.findByRole('region', { name: 'Detalhes da reserva 12' });
  await within(region).findByText('Maria Silva');
  expect(within(region).queryByRole('textbox')).toBeNull();
  expect(within(region).queryByRole('button', { name: /editar|aprovar/i })).toBeNull();
  expect(fetchMyReservation).toHaveBeenCalledWith(12, 'conta-2', expect.any(AbortSignal));
});
it('solicita confirmação e permite manter a reserva', async () => {
  setup();
  await screen.findByRole('button', { name: 'Cancelar reserva' });
  fireEvent.click(screen.getByRole('button', { name: 'Cancelar reserva' }));
  expect(screen.getByRole('group', { name: 'Confirmar cancelamento da reserva 12' })).toBeTruthy();
  expect(cancelMyReservation).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Manter reserva' }));
  expect(screen.queryByRole('button', { name: 'Confirmar cancelamento' })).toBeNull();
  expect(cancelMyReservation).not.toHaveBeenCalled();
});
it('confirma cancelamento uma vez e atualiza o status', async () => {
  setup();
  await screen.findByRole('button', { name: 'Cancelar reserva' });
  fireEvent.click(screen.getByRole('button', { name: 'Cancelar reserva' }));
  fireEvent.click(screen.getByRole('button', { name: 'Confirmar cancelamento' }));
  await screen.findByText('Reserva cancelada com sucesso.');
  await screen.findByText('Cancelada', { selector: 'span' });
  expect(cancelMyReservation).toHaveBeenCalledExactlyOnceWith(12, 'conta-2');
  expect(screen.queryByRole('button', { name: 'Cancelar reserva' })).toBeNull();
});
it('não oferece cancelamento quando não é permitido', async () => {
  current = { ...current, status: 'approved', canCancel: false };
  setup();
  await screen.findByRole('heading', { name: 'Sala de Reunião 1' });
  expect(screen.getByText('Aprovada', { selector: 'span' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Cancelar reserva' })).toBeNull();
});
it('revalida a lista após conflito sem repetir o PATCH', async () => {
  vi.mocked(cancelMyReservation).mockRejectedValue(new ApiError(409, 'Esta reserva já foi analisada.'));
  setup();
  await screen.findByRole('button', { name: 'Cancelar reserva' });
  fireEvent.click(screen.getByRole('button', { name: 'Cancelar reserva' }));
  fireEvent.click(screen.getByRole('button', { name: 'Confirmar cancelamento' }));
  await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('já foi analisada'));
  expect(cancelMyReservation).toHaveBeenCalledTimes(1);
  expect(screen.queryByText('Reserva cancelada com sucesso.')).toBeNull();
  expect(vi.mocked(fetchMyReservations).mock.calls.length).toBeGreaterThan(1);
});
it('encerra sessão quando a API devolve 401', async () => {
  vi.mocked(fetchMyReservations).mockRejectedValue(new ApiError(401, 'Sessão expirada'));
  setup();
  await waitFor(() => expect(expired).toHaveBeenCalled());
});
it('não conserva reservas ao mudar de conta', async () => {
  const view = setup();
  await screen.findByRole('heading', { name: 'Sala de Reunião 1' });
  vi.mocked(fetchMyReservations).mockResolvedValue({ items: [], total: 0, page: 1, limit: 10 });
  view.rerender(<QueryClientProvider client={view.queryClient}><MemoryRouter><MyReservations key="conta-3" accountId={3} token="conta-3" onExpired={expired} /></MemoryRouter></QueryClientProvider>);
  await screen.findByRole('heading', { name: 'Você ainda não tem reservas' });
  expect(screen.queryByText('Planejamento da equipe')).toBeNull();
});
