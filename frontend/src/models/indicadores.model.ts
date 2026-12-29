import type { Station } from './station.model';

/** Opções do menu lateral de Indicadores */
export type IndicadorMenuId = 'qualidade-do-ar' | 'imoveis-ociosos' | 'economia-criativa';

export interface IndicadorHighlight {
  title: string;
  text: string;
}

export interface IndicadorMenuItem {
  id: IndicadorMenuId;
  label: string;
  /** Título exibido no cabeçalho da tela do indicador */
  title: string;
  /** Rota da opção */
  to: string;
  /** Falso enquanto o painel do indicador ainda está em construção */
  isReady: boolean;
  description: string;
  highlights?: readonly IndicadorHighlight[];
}

/**
 * Retorna a data mais recente disponível entre o snapshot gerado (`generatedAt`)
 * e as últimas leituras das estações (`lastDataReceivedAt`).
 */
export function resolveLatestMeasurementAt(
  generatedAt: string | null,
  stations: readonly Station[]
): string | null {
  if (generatedAt) return generatedAt;

  let latestTimestamp = -Infinity;
  let latestIso: string | null = null;

  for (const station of stations) {
    if (!station.lastDataReceivedAt) continue;
    const parsed = Date.parse(station.lastDataReceivedAt);
    if (!Number.isNaN(parsed) && parsed > latestTimestamp) {
      latestTimestamp = parsed;
      latestIso = station.lastDataReceivedAt;
    }
  }

  return latestIso;
}
