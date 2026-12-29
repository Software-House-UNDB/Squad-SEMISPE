import { useCallback, useEffect, useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  resolveLatestMeasurementAt,
  type IndicadorMenuItem,
} from '../models/indicadores.model';
import type { Station } from '../models/station.model';
import { listStations } from '../services/stationsService';
import { usePageNavigation, type PageNavigationViewModel } from './usePageNavigation';

export const INDICADORES_MENU: readonly IndicadorMenuItem[] = [
  {
    id: 'qualidade-do-ar',
    label: 'Qualidade do Ar',
    title: 'Qualidade do Ar',
    to: '/indicadores',
    isReady: true,
    description: 'Medições das estações de monitoramento instaladas em São Luís.',
  },
  {
    id: 'imoveis-ociosos',
    label: 'Imóveis Ociosos',
    title: 'Imóveis Ociosos',
    to: '/indicadores/imoveis-ociosos',
    isReady: false,
    description:
      'Este painel está em construção e reunirá o mapeamento georreferenciado de imóveis ociosos e oportunidades de requalificação urbana em São Luís, com filtros por região, situação cadastral e potencial de uso.',
    highlights: [
      {
        title: 'O que será exibido',
        text: 'Mapa interativo por bairro, área estimada e status de disponibilidade.',
      },
      {
        title: 'Integração prevista',
        text: 'Base municipal com datas de atualização e consulta pública organizada.',
      },
    ],
  },
  {
    id: 'economia-criativa',
    label: 'Economia Criativa',
    title: 'Mapa da Economia Criativa',
    to: '/indicadores/economia-criativa',
    isReady: false,
    description:
      'Este painel está em construção e trará o mapeamento de coletivos, ateliês, estúdios, hubs culturais, startups criativas e equipamentos de apoio à economia criativa em São Luís.',
    highlights: [
      {
        title: 'Segmentos mapeados',
        text: 'Design, audiovisual, música, artesanato, jogos digitais e patrimônio cultural.',
      },
      {
        title: 'Consulta territorial',
        text: 'Filtros por setor criativo e visualização distribuída por território.',
      },
    ],
  },
];

export interface IndicadoresViewModel extends PageNavigationViewModel {
  menu: readonly IndicadorMenuItem[];
  stations: readonly Station[];
  latestMeasurementAt: string | null;
  isLoading: boolean;
  error: string | null;
  retryStations: () => void;
}

export function useIndicadoresViewModel(): IndicadoresViewModel {
  const navigation = usePageNavigation('indicadores');
  const [stations, setStations] = useState<Station[]>([]);
  const [generatedAt, setGeneratedAt] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let ignore = false;

    listStations()
      .then((data) => {
        if (ignore) return;
        setStations(data.stations);
        setGeneratedAt(data.generatedAt);
      })
      .catch((err: unknown) => {
        if (!ignore) {
          setStations([]);
          setGeneratedAt(null);
          setError(
            err instanceof Error
              ? err.message
              : 'Não foi possível carregar as estações de monitoramento.'
          );
        }
      })
      .finally(() => {
        if (!ignore) setIsLoading(false);
      });

    return () => {
      ignore = true;
    };
  }, [reloadToken]);

  const retryStations = useCallback(() => {
    setIsLoading(true);
    setError(null);
    setReloadToken((current) => current + 1);
  }, []);

  const latestMeasurementAt = useMemo(
    () => resolveLatestMeasurementAt(generatedAt, stations),
    [generatedAt, stations]
  );

  return {
    ...navigation,
    menu: INDICADORES_MENU,
    stations,
    latestMeasurementAt,
    isLoading,
    error,
    retryStations,
  };
}

/** ViewModel de Indicadores nas telas abertas dentro do layout lateral */
export function useIndicadoresContext(): IndicadoresViewModel {
  return useOutletContext<IndicadoresViewModel>();
}
