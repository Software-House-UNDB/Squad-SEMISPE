import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { MemoryRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MAIN_NAV_ITEMS } from '../../models/navigation.model';
import type { Station } from '../../models/station.model';
import { listStations } from '../../services/stationsService';
import { AirQualityPanel } from '../components/AirQualityPanel';
import { IndicadorComingSoonPanel } from '../components/IndicadorComingSoonPanel';
import { IndicadoresPage } from './IndicadoresPage';

vi.mock('../../services/stationsService', () => ({
  listStations: vi.fn(),
}));

vi.mock('../components/StationMap', () => ({
  default: ({ stations }: { stations: readonly Station[] }) => (
    <div data-testid="station-map">
      {stations.map((station) => (
        <span key={station.id} data-testid="map-pin">
          {station.name}
        </span>
      ))}
    </div>
  ),
}));

const SAMPLE_STATIONS: Station[] = [
  {
    id: 1,
    name: 'Trapiche Santo Ângelo',
    latitude: -2.53,
    longitude: -44.3,
    online: true,
    lastDataReceivedAt: '2026-12-29T11:45:00.000Z',
    aqi: 38,
    parameters: [{ key: 'pm25', name: 'PM2.5', unit: 'µg/m³', value: 9.4 }],
  },
  {
    id: 2,
    name: 'Itaqui-Bacanga',
    latitude: -2.56,
    longitude: -44.34,
    online: true,
    lastDataReceivedAt: '2026-12-29T11:40:00.000Z',
    aqi: 118,
    parameters: [{ key: 'pm10', name: 'PM10', unit: 'µg/m³', value: 86.4 }],
  },
];

let client: QueryClient;

beforeEach(() => {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  vi.mocked(listStations).mockResolvedValue({
    stations: SAMPLE_STATIONS,
    generatedAt: '2026-12-29T11:45:00.000Z',
  });
  client = new QueryClient();
});

afterEach(() => {
  cleanup();
  client.clear();
  vi.restoreAllMocks();
});

function setup(initialUrl = '/indicadores') {
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[initialUrl]}>
        <Routes>
          <Route path="/indicadores" element={<IndicadoresPage />}>
            <Route index element={<AirQualityPanel />} />
            <Route
              path="imoveis-ociosos"
              element={<IndicadorComingSoonPanel itemId="imoveis-ociosos" />}
            />
            <Route
              path="economia-criativa"
              element={<IndicadorComingSoonPanel itemId="economia-criativa" />}
            />
          </Route>
          <Route path="/estacoes" element={<Navigate to="/indicadores" replace />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

it('remove AR do menu superior e centraliza acesso em Indicadores', () => {
  expect(MAIN_NAV_ITEMS.find((item) => item.id === 'ar')).toBeUndefined();
  expect(MAIN_NAV_ITEMS.find((item) => item.id === 'indicadores')?.href).toBe('/indicadores');
});

it('redireciona /estacoes para /indicadores exibindo o monitoramento e legenda de Qualidade do Ar', async () => {
  setup('/estacoes');
  expect(await screen.findByRole('heading', { level: 1, name: /Qualidade do ar/i })).toBeTruthy();
  await waitFor(() => expect(screen.getAllByTestId('map-pin')).toHaveLength(2));
  expect(screen.getByText(/Dados atualizados em/i)).toBeTruthy();
  expect(screen.getByText('Bom')).toBeTruthy();
  expect(screen.getByText('Poluído')).toBeTruthy();
  expect(screen.getByText('Sem dados')).toBeTruthy();
});

it('navega pelos indicadores em breve na barra lateral e volta para Qualidade do Ar', async () => {
  setup('/indicadores');
  await waitFor(() => expect(screen.getAllByTestId('map-pin')).toHaveLength(2));

  fireEvent.click(screen.getByRole('link', { name: /Imóveis Ociosos/i }));
  expect(await screen.findByRole('heading', { level: 1, name: 'Imóveis Ociosos' })).toBeTruthy();

  fireEvent.click(screen.getByRole('link', { name: /Economia Criativa/i }));
  expect(
    await screen.findByRole('heading', { level: 1, name: 'Mapa da Economia Criativa' })
  ).toBeTruthy();

  fireEvent.click(screen.getByRole('link', { name: 'Voltar para Qualidade do Ar' }));
  expect(await screen.findByRole('heading', { level: 1, name: /Qualidade do ar/i })).toBeTruthy();
});

it('trata estado de erro com nova tentativa e estado sem estações', async () => {
  vi.mocked(listStations)
    .mockRejectedValueOnce(new Error('Falha de conexão'))
    .mockResolvedValueOnce({ stations: [], generatedAt: null });

  setup('/indicadores');

  const alert = await screen.findByRole('alert');
  expect(alert.textContent).toContain('Falha de conexão');

  fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
  expect(
    await screen.findByRole('heading', { name: 'Nenhuma estação disponível no momento' })
  ).toBeTruthy();
});
