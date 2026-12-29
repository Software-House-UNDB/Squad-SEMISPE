import { MapPinOff, RotateCw } from 'lucide-react';
import {
  AIR_QUALITY_COLOR,
  AIR_QUALITY_LABEL,
  POLLUTED_AQI_THRESHOLD,
  type AirQuality,
} from '../../utils/airQuality';
import { useIndicadoresContext } from '../../viewmodels/useIndicadoresViewModel';
import StationMap from './StationMap';

const LEGEND: readonly AirQuality[] = ['good', 'polluted', 'unknown'];

export function AirQualityPanel() {
  const vm = useIndicadoresContext();
  const hasStations = vm.stations.length > 0;

  return (
    <section aria-labelledby="indicador-ar-titulo" className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="text-[11px] font-black uppercase tracking-[0.2em] text-semispe-teal">
            Ar
          </p>
          <h1
            id="indicador-ar-titulo"
            className="mt-2.5 text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-semispe-blue-dark"
          >
            Qualidade do <span className="text-semispe-blue">ar</span>
          </h1>
          <p className="mt-3 max-w-2xl text-sm sm:text-base leading-relaxed text-semispe-blue-dark/75">
            Medições das estações de monitoramento instaladas em São Luís.
          </p>
          {vm.latestMeasurementAt && (
            <p className="mt-2 text-sm text-semispe-blue-dark/60">
              Dados atualizados em{' '}
              {new Date(vm.latestMeasurementAt).toLocaleString('pt-BR', {
                dateStyle: 'short',
                timeStyle: 'short',
              })}
            </p>
          )}
        </div>

        <ul className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-semibold">
          {LEGEND.map((quality) => (
            <li key={quality} className="flex items-center gap-2">
              <span
                className="h-3 w-3 rounded-full shrink-0"
                style={{ backgroundColor: AIR_QUALITY_COLOR[quality] }}
                aria-hidden="true"
              />
              {AIR_QUALITY_LABEL[quality]}
              {quality === 'polluted' && (
                <span className="font-normal text-semispe-blue-dark/60">
                  (AQI &gt; {POLLUTED_AQI_THRESHOLD})
                </span>
              )}
            </li>
          ))}
        </ul>
      </header>

      {vm.error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700 ring-1 ring-red-200"
        >
          <span>{vm.error}</span>
          <button
            type="button"
            onClick={vm.retryStations}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-red-700 px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-red-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-700 focus-visible:ring-offset-2"
          >
            <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
            Tentar novamente
          </button>
        </div>
      )}

      <div className="relative h-[65vh] min-h-[26rem] overflow-hidden rounded-2xl bg-white ring-1 ring-semispe-blue-dark/10">
        <StationMap stations={vm.stations} />

        {vm.isLoading && (
          <div
            role="status"
            aria-live="polite"
            className="absolute inset-0 z-[500] flex flex-col items-center justify-center bg-white/85 p-6 text-center backdrop-blur-[2px]"
          >
            <div className="h-9 w-9 animate-spin rounded-full border-4 border-semispe-blue/20 border-t-semispe-blue" />
            <p className="mt-3 text-sm font-bold text-semispe-blue-dark/80">
              Carregando estações...
            </p>
          </div>
        )}

        {!vm.isLoading && !vm.error && !hasStations && (
          <div
            role="status"
            className="absolute inset-0 z-[500] flex flex-col items-center justify-center bg-white/92 p-6 text-center"
          >
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-semispe-surface text-semispe-blue-dark/60">
              <MapPinOff className="h-6 w-6" aria-hidden="true" />
            </span>
            <h2 className="mt-3 text-base font-black text-semispe-blue-dark">
              Nenhuma estação disponível no momento
            </h2>
            <p className="mt-1 max-w-md text-xs text-semispe-blue-dark/70">
              Não encontramos medições publicadas no momento. Tente atualizar novamente em instantes.
            </p>
            <button
              type="button"
              onClick={vm.retryStations}
              className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-semispe-blue-dark px-4 py-2 text-xs font-black uppercase tracking-wider text-white transition-colors hover:bg-semispe-blue"
            >
              <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
              Atualizar
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
