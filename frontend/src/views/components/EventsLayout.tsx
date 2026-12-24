import { useEffect, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { usePageNavigation } from "../../viewmodels/usePageNavigation";
import { Navbar } from "./Navbar";
import { SiteFooter } from "./SiteFooter";

export function EventsLayout({ children }: { children: ReactNode }) {
  const vm = usePageNavigation("eventos");
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return (
    <div className="flex min-h-svh flex-col bg-white font-sans text-semispe-blue-dark selection:bg-semispe-yellow selection:text-semispe-dark">
      <Navbar
        navItems={vm.navItems}
        activeSection={vm.activeSection}
        isMobileMenuOpen={vm.isMobileMenuOpen}
        onToggleMobileMenu={vm.toggleMobileMenu}
        onNavItemClick={vm.onNavigateToSection}
        isSolid
      />
      <main id="conteudo-eventos" className="flex-1">
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
