import { useCallback, useEffect, useState } from 'react';
import { LogIn } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../viewmodels/useAuth';
import { usePageNavigation } from '../../viewmodels/usePageNavigation';
import { myReservationsQueryKey } from '../../viewmodels/useMyReservationsViewModel';
import { Navbar } from '../components/Navbar';
import { SiteFooter } from '../components/SiteFooter';
import { MyReservations } from '../components/MyReservations';
import { AuthModal } from '../components/AuthModal';
import { primaryButtonClass } from '../components/ui/formStyles';

export function MyReservationsPage() {
  const auth = useAuth();
  const nav = usePageNavigation('');
  const client = useQueryClient();
  const [loginOpen, setLoginOpen] = useState(false);
  const [expired, setExpired] = useState(false);
  const logout = auth.logout;
  const onExpired = useCallback(() => {
    setExpired(true);
    logout();
    void client.cancelQueries({ queryKey: myReservationsQueryKey });
    client.removeQueries({ queryKey: myReservationsQueryKey });
  }, [logout, client]);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  return (
    <div className="min-h-svh flex flex-col bg-semispe-surface font-sans text-semispe-blue-dark">
      <Navbar
        navItems={nav.navItems}
        activeSection=""
        isMobileMenuOpen={nav.isMobileMenuOpen}
        onToggleMobileMenu={nav.toggleMobileMenu}
        onNavItemClick={nav.onNavigateToSection}
        isSolid
      />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        <p className="text-[11px] font-black uppercase tracking-[0.2em] text-semispe-blue-dark/55">
          Minha conta
        </p>
        <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">Minhas reservas</h1>
        <p className="mt-3 text-sm leading-relaxed text-semispe-blue-dark/70">
          Acompanhe o status e consulte as informações das suas solicitações. Reservas pendentes ou aprovadas
          podem ser canceladas antes do início.
        </p>
        {auth.status === 'checking' ? (
          <p role="status" className="mt-8">
            Conferindo sua sessão…
          </p>
        ) : auth.status === 'anonymous' ? (
          <section className="mt-7 rounded-2xl bg-white p-8 shadow-sm ring-1 ring-semispe-blue-dark/10">
            <h2 className="text-xl font-black">Entre para consultar suas reservas</h2>
            <p className="mt-3 text-sm">
              {expired
                ? 'Sua sessão expirou. Entre novamente para continuar.'
                : 'Use a conta com a qual você fez a solicitação.'}
            </p>
            <button type="button" onClick={() => setLoginOpen(true)} className={`${primaryButtonClass} mt-5`}>
              <LogIn className="h-4 w-4" aria-hidden="true" />
              Entrar na minha conta
            </button>
          </section>
        ) : (
          <MyReservations
            key={`${auth.account.id}:${auth.accessToken}`}
            accountId={auth.account.id}
            token={auth.accessToken}
            onExpired={onExpired}
          />
        )}
      </main>
      <SiteFooter />
      {auth.status === 'anonymous' && loginOpen && (
        <AuthModal
          purpose="account"
          initialMode="entrar"
          onClose={() => setLoginOpen(false)}
          onSuccess={() => setLoginOpen(false)}
        />
      )}
    </div>
  );
}
