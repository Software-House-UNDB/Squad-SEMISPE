import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { AdminSpace } from '../../../models/admin-space.model';
import { adminQueryKey } from '../../../viewmodels/useAdminReservationsViewModel';
import { fetchAdminSpaces } from '../../../services/admin-spaces.service';
import { AdminSpaces } from './AdminSpaces';

vi.mock('../../../services/space-blocks.service', () => ({
  fetchSpaceBlocks: vi.fn().mockResolvedValue([]),
  fetchBlockConflicts: vi.fn(),
  createSpaceBlock: vi.fn(),
  deleteSpaceBlock: vi.fn(),
}));
vi.mock('../../../services/admin-spaces.service', () => ({
  fetchAdminSpaces: vi.fn(),
  createSpace: vi.fn(),
  updateSpace: vi.fn(),
  deleteSpace: vi.fn(),
}));

const base: AdminSpace = {
  id: 3,
  name: 'Sala de Reunião 1',
  description: null,
  location: 'Bloco A',
  capacity: 8,
  photoUrls: [],
  equipment: [],
  amenities: [],
  state: 'active',
  reservations: { total: 0, upcomingPending: 0, upcomingApproved: 0 },
};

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
      <MemoryRouter initialEntries={['/admin/espacos']}>
        <AdminSpaces token="admin-token" accountId={1} onSessionExpired={vi.fn()} />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('AdminSpaces', () => {
  it('desabilita a exclusão de espaço com reservas e explica o motivo', async () => {
    vi.mocked(fetchAdminSpaces).mockResolvedValue([
      base,
      {
        ...base,
        id: 6,
        name: 'Espaço Multiuso',
        state: 'inactive',
        reservations: { total: 2, upcomingPending: 0, upcomingApproved: 1 },
      },
    ]);
    show();
    const blocked = await screen.findByRole('button', { name: 'Excluir Espaço Multiuso' });
    expect(blocked.hasAttribute('disabled')).toBe(true);
    expect(screen.getByText('Possui reservas — use desativar')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Excluir Sala de Reunião 1' }).hasAttribute('disabled')).toBe(false);
    expect(screen.getByRole('button', { name: 'Ativar Espaço Multiuso' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Desativar Sala de Reunião 1' })).toBeTruthy();
  });

  it('mostra o estado vazio', async () => {
    vi.mocked(fetchAdminSpaces).mockResolvedValue([]);
    show();
    expect(await screen.findByText('Nenhum espaço cadastrado.')).toBeTruthy();
  });

  it('mostra o erro de carregamento com opção de tentar de novo', async () => {
    vi.mocked(fetchAdminSpaces).mockRejectedValue(new Error('offline'));
    show();
    // Erros de rede têm uma nova tentativa automática antes de aparecer o aviso.
    expect(await screen.findByRole('button', { name: 'Tentar novamente' }, { timeout: 4000 })).toBeTruthy();
  });

  it('não reaproveita a lista pública de espaços guardada pelo módulo de reservas', async () => {
    // O módulo de reservas guarda Space[] (sem contagem) sob a chave administrativa.
    const { reservations: _, ...publicSpace } = base;
    client.setQueryData([...adminQueryKey, 1, 'spaces'], [publicSpace]);
    vi.mocked(fetchAdminSpaces).mockResolvedValue([base]);
    show();
    expect(await screen.findByRole('button', { name: 'Excluir Sala de Reunião 1' })).toBeTruthy();
    expect(fetchAdminSpaces).toHaveBeenCalled();
  });

  it('usa o singular no contador quando há um espaço', async () => {
    vi.mocked(fetchAdminSpaces).mockResolvedValue([base]);
    show();
    expect(await screen.findByText('1 espaço')).toBeTruthy();
  });

  it('mostra o texto padrão quando a localização está vazia', async () => {
    vi.mocked(fetchAdminSpaces).mockResolvedValue([{ ...base, location: '' }]);
    show();
    expect(await screen.findByText('Localização não informada')).toBeTruthy();
  });

  it('abre os bloqueios de um espaço pelo botão da lista', async () => {
    vi.mocked(fetchAdminSpaces).mockResolvedValue([base]);
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Bloqueios de Sala de Reunião 1' }));
    expect(await screen.findByRole('heading', { name: 'Bloqueios de Sala de Reunião 1' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Espaços cadastrados' })).toBeNull();
  });
});
