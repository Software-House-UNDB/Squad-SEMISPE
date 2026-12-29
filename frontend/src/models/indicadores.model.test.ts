import { describe, expect, it } from 'vitest';
import type { Station } from './station.model';
import { resolveLatestMeasurementAt } from './indicadores.model';

const MOCK_STATIONS: Station[] = [
  {
    id: 1,
    name: 'Trapiche Santo Ângelo',
    latitude: -2.53,
    longitude: -44.3,
    online: true,
    lastDataReceivedAt: '2026-12-29T10:00:00.000Z',
    aqi: 38,
    parameters: [{ key: 'pm25', name: 'PM2.5', unit: 'µg/m³', value: 9.4 }],
  },
  {
    id: 2,
    name: 'Itaqui-Bacanga',
    latitude: -2.56,
    longitude: -44.34,
    online: true,
    lastDataReceivedAt: '2026-12-29T11:30:00.000Z',
    aqi: 120,
    parameters: [{ key: 'pm10', name: 'PM10', unit: 'µg/m³', value: 86.4 }],
  },
  {
    id: 3,
    name: 'Cidade Operária',
    latitude: -2.57,
    longitude: -44.2,
    online: false,
    lastDataReceivedAt: null,
    aqi: null,
    parameters: [],
  },
];

describe('indicadores.model', () => {
  it('prioriza generatedAt e, na ausência, usa a leitura mais recente entre as estações', () => {
    expect(resolveLatestMeasurementAt('2026-12-29T12:00:00.000Z', MOCK_STATIONS)).toBe(
      '2026-12-29T12:00:00.000Z'
    );
    expect(resolveLatestMeasurementAt(null, MOCK_STATIONS)).toBe('2026-12-29T11:30:00.000Z');
    expect(resolveLatestMeasurementAt(null, [])).toBeNull();
  });
});
