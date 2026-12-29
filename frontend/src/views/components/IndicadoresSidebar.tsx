import { Building2, Palette, Wind, type LucideIcon } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { BRAND_ACCENTS, BRAND_STRIPE_COLORS } from '../../models/brand.model';
import type { IndicadorMenuId, IndicadorMenuItem } from '../../models/indicadores.model';

export interface IndicadoresSidebarProps {
  menu: readonly IndicadorMenuItem[];
  /** Conteúdo fixo no pé do menu (só no desktop) */
  footer?: React.ReactNode;
}

const MENU_ICONS: Record<IndicadorMenuId, LucideIcon> = {
  'qualidade-do-ar': Wind,
  'imoveis-ociosos': Building2,
  'economia-criativa': Palette,
};

const MENU_COLORS: Record<IndicadorMenuId, { tile: string; icon: string }> = {
  'qualidade-do-ar': { tile: BRAND_ACCENTS.azul.onLight, icon: '#ffffff' },
  'imoveis-ociosos': { tile: BRAND_ACCENTS.verdePetroleo.onLight, icon: '#ffffff' },
  'economia-criativa': { tile: BRAND_ACCENTS.verdeOliva.onLight, icon: '#ffffff' },
};

const BRAND_BAR = `linear-gradient(90deg, ${BRAND_STRIPE_COLORS.join(', ')})`;

/**
 * Menu lateral de Indicadores no mesmo padrão da Estrutura: coluna fixa branca
 * à esquerda no desktop e faixa rolável na horizontal no celular.
 */
export function IndicadoresSidebar({ menu, footer }: IndicadoresSidebarProps) {
  return (
    <div className="shrink-0 bg-white text-semispe-blue-dark border-b border-semispe-blue-dark/10 lg:w-72 xl:w-80 lg:border-b-0 lg:border-r">
      <aside className="flex flex-col lg:sticky lg:top-[66px] lg:h-[calc(100svh-66px)] lg:overflow-y-auto">
        <div className="px-4 sm:px-6 pt-6 pb-4 lg:px-7 lg:pt-10 lg:pb-6">
          <span
            className="block w-16 h-[5px] rounded-full"
            style={{ background: BRAND_BAR }}
            aria-hidden="true"
          />
          <p
            className="mt-3 text-[11px] font-black tracking-[0.25em] uppercase"
            style={{ color: BRAND_ACCENTS.verde.onLight }}
          >
            Indicadores
          </p>
          <p className="mt-1 text-2xl lg:text-[1.7rem] font-black tracking-tight leading-tight">
            Dados de São Luís
          </p>
          <p className="mt-1.5 text-xs text-semispe-blue-dark/65 leading-relaxed">
            Acompanhe os mapas e indicadores monitorados pelo Parque Tecnológico.
          </p>
        </div>

        <nav
          aria-label="Opções de Indicadores"
          className="flex gap-2 overflow-x-auto px-4 sm:px-6 pb-4 lg:flex-col lg:gap-1.5 lg:shrink-0 lg:overflow-visible lg:px-3 lg:pb-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {menu.map((item) => {
            const Icon = MENU_ICONS[item.id];
            const colors = MENU_COLORS[item.id];
            return (
              <NavLink
                key={item.id}
                to={item.to}
                end
                className={({ isActive }) =>
                  `flex items-center gap-2.5 shrink-0 whitespace-nowrap lg:w-full lg:min-w-0 lg:whitespace-normal rounded-full lg:rounded-xl pl-1.5 pr-3.5 py-1.5 lg:px-2.5 lg:py-2.5 text-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-semispe-blue-dark focus-visible:ring-offset-2 ${
                    isActive
                      ? 'bg-[#e7f2de] font-black text-semispe-blue-dark'
                      : 'bg-semispe-surface lg:bg-transparent font-bold hover:bg-semispe-blue-dark/[0.05]'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      className="grid place-items-center w-7 h-7 lg:w-[30px] lg:h-[30px] shrink-0 rounded-full lg:rounded-[9px]"
                      style={{ background: colors.tile, color: colors.icon }}
                      aria-hidden="true"
                    >
                      <Icon className="w-4 h-4" />
                    </span>
                    <span className="lg:min-w-0 lg:flex-1 leading-tight">{item.label}</span>
                    {item.isReady ? (
                      <span
                        className="hidden lg:inline-block shrink-0 w-2 h-2 rounded-full bg-[#16a34a]"
                        aria-hidden="true"
                      />
                    ) : (
                      <span
                        className={`ml-auto shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[9px] font-black tracking-wider uppercase ${
                          isActive
                            ? 'bg-semispe-blue-dark/10'
                            : 'bg-semispe-blue-dark/[0.06] text-semispe-blue-dark/60'
                        }`}
                      >
                        Em breve
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        {footer && <div className="hidden lg:block mt-auto px-4 pt-8 pb-6">{footer}</div>}
      </aside>
    </div>
  );
}
