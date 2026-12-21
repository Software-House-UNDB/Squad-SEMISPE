import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import type { Space } from '../../models/space.model';
import { DEFAULT_SPACE_AMENITIES } from '../../models/space.model';
import type { EstruturaViewModel } from '../../viewmodels/useEstruturaViewModel';
import { SpacesOverview } from './SpacesOverview';

const context = vi.hoisted(() => ({ current: {} as Partial<EstruturaViewModel> }));
vi.mock('../../viewmodels/useEstruturaViewModel', () => ({
  useEstruturaContext: () => context.current,
}));
afterEach(cleanup);

const make = (id: number, name: string, amenities: string[], location: string | null): Space => ({
  id,
  name,
  description: null,
  location,
  capacity: 10,
  photoUrls: [],
  equipment: [],
  amenities,
  state: 'active',
});
const withAmenities = make(1, 'Sala A', ['Wi-Fi gratuito', 'Copa'], 'Bloco A');
const without = make(2, 'Sala B', [], null);

function show(overrides: Partial<EstruturaViewModel> = {}) {
  const toggleAmenity = vi.fn();
  const clearAmenities = vi.fn();
  context.current = {
    spaces: [withAmenities, without],
    filteredSpaces: [withAmenities, without],
    spacesLoading: false,
    spacesError: false,
    retrySpaces: vi.fn(),
    amenities: DEFAULT_SPACE_AMENITIES,
    selectedAmenities: [],
    toggleAmenity,
    clearAmenities,
    reservaHref: (id: number) => `/estrutura/reserva?espaco=${id}`,
    ...overrides,
  };
  render(
    <MemoryRouter>
      <SpacesOverview />
    </MemoryRouter>
  );
  return { toggleAmenity, clearAmenities };
}

describe('SpacesOverview', () => {
  it('mostra a localização e as comodidades de cada espaço', () => {
    show();
    const card = screen.getByRole('heading', { name: 'Sala A' }).closest('article')!;
    expect(within(card).getByText('Bloco A')).toBeTruthy();
    const list = within(card).getByRole('list', { name: 'Comodidades do espaço' });
    expect(within(list).getByText('Wi-Fi gratuito')).toBeTruthy();
    expect(within(list).getByText('Copa')).toBeTruthy();
    const other = screen.getByRole('heading', { name: 'Sala B' }).closest('article')!;
    expect(within(other).queryByRole('list', { name: 'Comodidades do espaço' })).toBeNull();
  });

  it('transforma a faixa de comodidades em filtro', () => {
    const { toggleAmenity } = show({ selectedAmenities: ['wifi'] });
    const wifi = screen.getByRole('button', { name: 'Wi-Fi gratuito' });
    expect(wifi.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: 'Ar-condicionado' }).getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(screen.getByRole('button', { name: 'Caixa de som' }));
    expect(toggleAmenity).toHaveBeenCalledWith('som');
  });

  it('lista apenas os espaços filtrados e oferece limpar quando nenhum atende', () => {
    const { clearAmenities } = show({ selectedAmenities: ['lousa'], filteredSpaces: [] });
    expect(screen.queryByRole('heading', { name: 'Sala A' })).toBeNull();
    expect(screen.getByText('Nenhum espaço com todas as comodidades selecionadas.')).toBeTruthy();
    fireEvent.click(screen.getAllByRole('button', { name: 'Limpar filtros' })[0]);
    expect(clearAmenities).toHaveBeenCalled();
  });
});
