import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { Space } from '../../models/space.model';
import { fetchSchedule, type SpaceSchedule } from '../../services/reservations.service';
import { AgendaPanel } from './AgendaPanel';

const space: Space = {
  id: 6,
  name: 'Espaço Multiuso',
  description: null,
  location: null,
  capacity: 200,
  photoUrls: [],
  equipment: [],
  amenities: [],
  state: 'active',
};
vi.mock('../../viewmodels/useEstruturaViewModel', () => ({
  useEstruturaContext: () => ({
    spaces: [space],
    spacesLoading: false,
    spacesError: false,
    retrySpaces: vi.fn(),
    reservaHref: (id: number) => `/estrutura/reserva?espaco=${id}`,
  }),
}));
vi.mock('../../services/reservations.service', () => ({ fetchSchedule: vi.fn() }));

let client: QueryClient;
beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});
afterEach(() => {
  cleanup();
  client.clear();
});
function show(schedule: Partial<SpaceSchedule>) {
  vi.mocked(fetchSchedule).mockResolvedValue({
    spaceId: 6,
    date: '2099-06-10',
    active: true,
    occupied: [],
    blocked: [],
    ...schedule,
  });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <AgendaPanel />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('AgendaPanel', () => {
  it('mostra trechos bloqueados como indisponíveis, sem motivo', async () => {
    show({ blocked: [{ startTime: '14:00:00', endTime: '23:59:59' }] });
    expect(await screen.findByText('1 intervalo indisponível')).toBeTruthy();
    expect(screen.getByText('Indisponível')).toBeTruthy();
    expect(screen.getByText('14:00')).toBeTruthy();
    expect(screen.queryByText('Nenhuma reserva aprovada para este espaço nesta data.')).toBeNull();
  });

  it('soma ocupados e bloqueados no contador', async () => {
    show({
      occupied: [{ startTime: '09:00:00', endTime: '10:00:00' }],
      blocked: [{ startTime: '14:00:00', endTime: '16:00:00' }],
    });
    expect(await screen.findByText('2 intervalos indisponíveis')).toBeTruthy();
    expect(screen.getByText('Ocupado')).toBeTruthy();
  });

  it('mantém o texto de dia livre quando não há nada', async () => {
    show({});
    expect(await screen.findByText('Nenhuma reserva aprovada para este espaço nesta data.')).toBeTruthy();
  });
});
