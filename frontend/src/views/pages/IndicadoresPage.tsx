import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { useIndicadoresViewModel } from '../../viewmodels/useIndicadoresViewModel';
import { Navbar } from '../components/Navbar';
import { IndicadoresSidebar } from '../components/IndicadoresSidebar';
import { IndicadoresInfo } from '../components/IndicadoresInfo';
import { SiteFooter } from '../components/SiteFooter';

/**
 * Indicadores: menu lateral com os mapas/indicadores temáticos (Qualidade do Ar,
 * Imóveis Ociosos, Economia Criativa) e o painel selecionado ao lado, seguindo
 * o mesmo padrão visual da página Estrutura.
 */
export function IndicadoresPage() {
  const vm = useIndicadoresViewModel();
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  const info = <IndicadoresInfo />;

  return (
    <div className="min-h-svh bg-semispe-surface text-semispe-blue-dark flex flex-col font-sans selection:bg-semispe-yellow selection:text-semispe-dark">
      <Navbar
        navItems={vm.navItems}
        activeSection={vm.activeSection}
        isMobileMenuOpen={vm.isMobileMenuOpen}
        onToggleMobileMenu={vm.toggleMobileMenu}
        onNavItemClick={vm.onNavigateToSection}
        isSolid
      />

      <div className="flex-1 lg:flex">
        <IndicadoresSidebar menu={vm.menu} footer={info} />

        <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-10 xl:px-14 py-8 lg:py-10">
          <Outlet context={vm} />
          {/* No celular o menu vira faixa no topo; fonte e link da Home vão para o fim */}
          <div className="lg:hidden mt-10">{info}</div>
        </main>
      </div>

      <SiteFooter />
    </div>
  );
}
