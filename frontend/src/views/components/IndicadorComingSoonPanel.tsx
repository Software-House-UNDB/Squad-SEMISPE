import { Building2, Construction, Palette, type LucideIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import { BRAND_ACCENTS } from '../../models/brand.model';
import type { IndicadorMenuId } from '../../models/indicadores.model';
import { useIndicadoresContext } from '../../viewmodels/useIndicadoresViewModel';

const COMING_SOON_STYLES: Record<
  Exclude<IndicadorMenuId, 'qualidade-do-ar'>,
  { icon: LucideIcon; bg: string; fg: string }
> = {
  'imoveis-ociosos': {
    icon: Building2,
    bg: BRAND_ACCENTS.verdePetroleo.tint,
    fg: BRAND_ACCENTS.verdePetroleo.onLight,
  },
  'economia-criativa': {
    icon: Palette,
    bg: BRAND_ACCENTS.verdeOliva.tint,
    fg: BRAND_ACCENTS.verdeOliva.onLight,
  },
};

/** Tela provisória dos indicadores que ainda estão em construção */
export function IndicadorComingSoonPanel({
  itemId,
}: {
  itemId: Exclude<IndicadorMenuId, 'qualidade-do-ar'>;
}) {
  const vm = useIndicadoresContext();
  const item = vm.menu.find((menuItem) => menuItem.id === itemId);
  const style = COMING_SOON_STYLES[itemId];
  const Icon = style?.icon ?? Construction;

  return (
    <section
      aria-labelledby={`indicador-breve-${itemId}`}
      className="max-w-2xl rounded-2xl bg-white p-7 sm:p-9 shadow-sm ring-1 ring-semispe-blue-dark/10"
    >
      <div className="flex items-center gap-3">
        <span
          className="grid h-12 w-12 place-items-center rounded-2xl"
          style={{ backgroundColor: style.bg, color: style.fg }}
          aria-hidden="true"
        >
          <Icon className="h-6 w-6" />
        </span>
        <span
          className="rounded-full px-3 py-1 text-xs font-black uppercase tracking-wider"
          style={{ backgroundColor: style.bg, color: style.fg }}
        >
          Em breve
        </span>
      </div>

      <h1
        id={`indicador-breve-${itemId}`}
        className="mt-5 text-3xl font-black tracking-tight text-semispe-blue-dark"
      >
        {item?.title ?? item?.label}
      </h1>

      <p className="mt-3 text-sm sm:text-base leading-relaxed text-semispe-blue-dark/75">
        {item?.description ?? 'Este indicador está em construção e chega nas próximas etapas.'}
      </p>

      {item?.highlights && item.highlights.length > 0 && (
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {item.highlights.map((highlight) => (
            <div key={highlight.title} className="rounded-xl bg-semispe-surface p-4">
              <h2 className="text-xs font-black text-semispe-blue-dark">{highlight.title}</h2>
              <p className="mt-1 text-xs leading-relaxed text-semispe-blue-dark/70">
                {highlight.text}
              </p>
            </div>
          ))}
        </div>
      )}

      <Link
        to="/indicadores"
        className="mt-7 inline-flex items-center rounded-xl bg-semispe-blue-dark px-5 py-3 text-xs font-black tracking-wider uppercase text-white transition-colors hover:bg-[#2f7d00] focus:outline-none focus-visible:ring-2 focus-visible:ring-semispe-blue-dark focus-visible:ring-offset-2"
      >
        Voltar para Qualidade do Ar
      </Link>
    </section>
  );
}
