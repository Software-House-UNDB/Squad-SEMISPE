import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { SpaceBlock } from '../../../models/space-block.model';
import { fetchSpaceBlocks } from '../../../services/space-blocks.service';
import { SpaceBlocksPanel } from './SpaceBlocksPanel';

vi.mock('../../../services/space-blocks.service', () => ({
  fetchSpaceBlocks: vi.fn(),
  fetchBlockConflicts: vi.fn(),
  createSpaceBlock: vi.fn(),
  deleteSpaceBlock: vi.fn(),
}));

const make = (id: number, startAt: string, endAt: string): SpaceBlock => ({
  id,
  spaceId: 6,
  startAt,
  endAt,
  reason: 'maintenance',
  note: 'Troca do ar',
  createdAt: '2026-01-01T12:00:00.000Z',
  createdBy: { id: 7, name: 'Maria' },
});

let client: QueryClient;
beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});
afterEach(() => {
  cleanup();
  client.clear();
});
function show() {
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <SpaceBlocksPanel
          space={{ id: 6, name: 'Espaço Multiuso' }}
          token="admin-token"
          accountId={1}
          onSessionExpired={vi.fn()}
          onBack={vi.fn()}
        />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('SpaceBlocksPanel', () => {
  it('separa próximos e encerrados; só os próximos podem ser removidos', async () => {
    vi.mocked(fetchSpaceBlocks).mockResolvedValue([
      make(2, '2099-06-10T14:00', '2099-06-12T09:30'),
      make(1, '2000-01-10T08:00', '2000-01-10T12:00'),
    ]);
    show();
    const current = await screen.findByRole('region', { name: 'Próximos e em andamento' });
    expect(within(current).getByText('Manutenção')).toBeTruthy();
    expect(within(current).getByText(/Criado por Maria/)).toBeTruthy();
    expect(within(current).getByRole('button', { name: /Remover bloqueio/ })).toBeTruthy();
    const ended = screen.getByRole('region', { name: 'Encerrados' });
    expect(within(ended).queryByRole('button', { name: /Remover bloqueio/ })).toBeNull();
  });

  it('mostra o estado vazio', async () => {
    vi.mocked(fetchSpaceBlocks).mockResolvedValue([]);
    show();
    expect(await screen.findByText('Nenhum bloqueio cadastrado.')).toBeTruthy();
  });

  it('troca data e hora por datas ao marcar dia inteiro', async () => {
    vi.mocked(fetchSpaceBlocks).mockResolvedValue([]);
    show();
    const start = await screen.findByLabelText('Início');
    expect(start.getAttribute('type')).toBe('datetime-local');
    fireEvent.click(screen.getByRole('checkbox', { name: 'Dia inteiro' }));
    expect(screen.getByLabelText('Primeiro dia').getAttribute('type')).toBe('date');
    expect(screen.getByLabelText('Último dia').getAttribute('type')).toBe('date');
    expect(screen.queryByLabelText('Início')).toBeNull();
  });
});
