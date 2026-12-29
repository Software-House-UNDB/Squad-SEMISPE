import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';

/** Bloco informativo fixo no pé do menu lateral de Indicadores (e no fim da página no mobile) */
export function IndicadoresInfo() {
  return (
    <div className="rounded-2xl bg-semispe-surface p-4 ring-1 ring-semispe-blue-dark/8 space-y-3">
      <div>
        <p className="text-[11px] font-black uppercase tracking-wider text-semispe-teal">
          Fonte dos dados
        </p>
        <p className="mt-1 text-xs leading-relaxed text-semispe-blue-dark/75">
          Rede de sensores integrados ao Parque Tecnológico de São Luís (SEMISPE).
        </p>
      </div>
      <div className="border-t border-semispe-blue-dark/10 pt-2.5">
        <Link
          to="/#indicadores"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-semispe-blue hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-semispe-blue-dark focus-visible:ring-offset-2 rounded-sm"
        >
          Ver resultados institucionais na Home
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
