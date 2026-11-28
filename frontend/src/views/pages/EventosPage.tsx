import { CalendarDays, Search } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { EVENT_CATALOG } from '../../data/events';
import { EVENT_CATEGORIES, type EventPeriod } from '../../models/event.model';
import { useEventosViewModel } from '../../viewmodels/useEventosViewModel';
import { EventsLayout } from '../components/EventsLayout';
import { EventCard } from '../components/EventCard';
import { fieldClass, secondaryButtonClass } from '../components/ui/formStyles';

export function EventosPage() {
  const vm = useEventosViewModel();
  const { search } = useLocation();
  const periods: { value: EventPeriod; label: string }[] = [
    { value: 'all', label: 'Todos os eventos' },
    { value: 'upcoming', label: 'Próximos eventos' },
    { value: 'past', label: 'Eventos passados' },
  ];
  return (
    <EventsLayout>
      <header className="overflow-hidden border-b border-semispe-blue-dark/10 bg-white">
        <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 py-10 sm:px-6 lg:grid-cols-2 lg:gap-16 lg:px-8 lg:py-14">
          <div>
            <p className="text-sm font-black uppercase tracking-[0.18em] text-semispe-teal">
              Agenda do Parque
            </p>
            <h1 className="mt-3 text-4xl font-black tracking-tight sm:text-5xl lg:text-6xl">
              Eventos
            </h1>
            <p className="mt-5 max-w-xl text-xl font-bold leading-relaxed">
              Encontros que conectam pessoas e transformam ideias.
            </p>
            <p className="mt-3 max-w-xl text-base leading-relaxed text-semispe-blue-dark/75">
              Explore os eventos do Parque Tecnológico de São Luís. Hackathons,
              workshops, cursos e experiências para compartilhar conhecimento e
              fortalecer a inovação.
            </p>
            <button
              type="button"
              onClick={() =>
                document
                  .getElementById('agenda-eventos')
                  ?.scrollIntoView({
                    behavior: window.matchMedia(
                      '(prefers-reduced-motion: reduce)',
                    ).matches
                      ? 'instant'
                      : 'smooth',
                  })
              }
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-semispe-blue-dark px-5 py-3 text-sm font-black text-white hover:bg-semispe-blue focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-semispe-blue"
            >
              <CalendarDays className="h-5 w-5" aria-hidden="true" />
              Explorar eventos
            </button>
          </div>
          <figure className="relative overflow-hidden rounded-3xl bg-semispe-blue-dark">
            <img
              src={EVENT_CATALOG[0].image}
              alt={EVENT_CATALOG[0].imageAlt}
              className="aspect-[16/10] w-full object-cover"
              fetchPriority="high"
            />
            <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-semispe-blue-dark via-semispe-blue-dark/85 to-transparent px-6 pb-5 pt-12 text-white">
              <span className="block text-xs font-bold uppercase tracking-widest text-semispe-yellow-light">
                O Parque em movimento
              </span>
              <span className="mt-1 block text-lg font-black">
                {EVENT_CATALOG[0].title}
              </span>
            </figcaption>
          </figure>
        </div>
      </header>
      <section
        id="agenda-eventos"
        aria-labelledby="agenda-title"
        className="scroll-mt-20 py-10 lg:py-14"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 id="agenda-title" className="text-2xl font-black sm:text-3xl">
                Explore a agenda
              </h2>
              <p className="mt-2 text-base text-semispe-blue-dark/75">
                Acompanhe os próximos encontros e relembre o que já aconteceu.
              </p>
            </div>
          </div>
          <div
            role="group"
            aria-label="Filtrar eventos por período"
            className="mt-6 flex flex-wrap gap-2"
          >
            {periods.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                aria-pressed={vm.filters.period === value}
                onClick={() => vm.changeFilters({ period: value })}
                className={`rounded-full px-4 py-2.5 text-sm font-bold ring-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-semispe-blue ${vm.filters.period === value ? 'bg-semispe-blue-dark text-white ring-semispe-blue-dark' : 'bg-white ring-semispe-blue-dark/15 hover:ring-semispe-blue-dark/40'}`}
              >
                {label}
                <span
                  className={`ml-2 ${vm.filters.period === value ? 'text-white/75' : 'text-semispe-blue-dark/60'}`}
                >
                  {vm.counts?.[value] ?? '—'}
                </span>
              </button>
            ))}
          </div>
          <div className="mt-5 grid gap-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-semispe-blue-dark/10 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_auto]">
            <label className="min-w-0 text-sm font-bold">
              Buscar evento
              <span className="relative mt-2 block">
                <Search
                  className="absolute left-3 top-3.5 h-4 w-4"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  maxLength={150}
                  value={vm.filters.search}
                  onChange={(e) => vm.changeFilters({ search: e.target.value })}
                  placeholder="Nome, tema ou local"
                  className={`${fieldClass} pl-10`}
                />
              </span>
            </label>
            <label className="min-w-0 text-sm font-bold">
              Categoria
              <select
                value={vm.filters.category}
                onChange={(e) => vm.changeFilters({ category: e.target.value })}
                className={`${fieldClass} mt-2`}
              >
                <option value="all">Todas as categorias</option>
                {EVENT_CATEGORIES.map((category) => (
                  <option key={category}>{category}</option>
                ))}
              </select>
            </label>
            <label className="min-w-0 text-sm font-bold">
              Mês do evento
              <input
                type="month"
                value={vm.filters.month}
                onChange={(e) => vm.changeFilters({ month: e.target.value })}
                className={`${fieldClass} mt-2 min-w-0`}
              />
            </label>
            <button
              type="button"
              onClick={vm.clearFilters}
              className={`${secondaryButtonClass} self-end`}
            >
              Limpar filtros
            </button>
          </div>
          {vm.list.isPending ? (
            <p role="status" className="mt-6 py-12 text-center">
              Carregando eventos…
            </p>
          ) : vm.list.isError ? (
            <div
              role="alert"
              className="mt-6 rounded-2xl bg-white p-8 ring-1 ring-semispe-blue-dark/10"
            >
              <h3 className="text-xl font-black">
                Não foi possível carregar os eventos
              </h3>
              <p className="mt-3 text-base">
                Confira a conexão e tente novamente.
              </p>
              <button
                type="button"
                onClick={() => void vm.list.refetch()}
                className={`${secondaryButtonClass} mt-5`}
              >
                Tentar novamente
              </button>
            </div>
          ) : (
            <>
              <p
                role="status"
                className="mt-6 text-sm text-semispe-blue-dark/75"
              >
                {vm.list.data?.total ?? 0}{' '}
                {vm.list.data?.total === 1
                  ? 'evento encontrado'
                  : 'eventos encontrados'}
              </p>
              {vm.events.length ? (
                <ul className="mt-4 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
                  {vm.events.map((event) => (
                    <li key={event.id}>
                      <EventCard
                        event={event}
                        today={vm.today}
                        search={search}
                      />
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="mt-4 rounded-2xl border border-dashed border-semispe-blue-dark/25 bg-white px-6 py-14 text-center">
                  <CalendarDays
                    className="mx-auto h-10 w-10 text-semispe-blue-dark/50"
                    aria-hidden="true"
                  />
                  <h3 className="mt-4 text-xl font-black">
                    {vm.filters.period === 'upcoming' &&
                    vm.counts?.upcoming === 0
                      ? 'Novos encontros vêm por aí'
                      : 'Nenhum evento encontrado'}
                  </h3>
                  <p className="mx-auto mt-3 max-w-lg text-base leading-relaxed text-semispe-blue-dark/75">
                    {vm.filters.period === 'upcoming' &&
                    vm.counts?.upcoming === 0
                      ? 'Ainda não há próximos eventos publicados. Enquanto isso, conheça os encontros que já movimentaram o Parque.'
                      : 'Tente outro nome, categoria ou mês para encontrar um evento.'}
                  </p>
                  <button
                    type="button"
                    onClick={vm.clearFilters}
                    className={`${secondaryButtonClass} mt-5`}
                  >
                    Ver todos os eventos
                  </button>
                </div>
              )}
              {vm.pageCount > 1 && (
                <nav
                  aria-label="Paginação de eventos"
                  className="mt-8 flex flex-wrap items-center justify-between gap-4"
                >
                  <p className="text-sm">
                    Página {vm.page} de {vm.pageCount}
                  </p>
                  <div className="flex gap-3">
                    <button
                      type="button"
                      className={secondaryButtonClass}
                      disabled={vm.page <= 1}
                      onClick={() => vm.changePage(vm.page - 1)}
                    >
                      Anterior
                    </button>
                    <button
                      type="button"
                      className={secondaryButtonClass}
                      disabled={vm.page >= vm.pageCount}
                      onClick={() => vm.changePage(vm.page + 1)}
                    >
                      Próxima
                    </button>
                  </div>
                </nav>
              )}
            </>
          )}
          <aside className="mt-10 flex flex-wrap items-center justify-between gap-5 rounded-2xl bg-semispe-blue-dark p-6 text-white sm:p-8">
            <div>
              <h2 className="text-xl font-black">
                Seu próximo encontro pode ser aqui.
              </h2>
              <p className="mt-2 text-base text-white/80">
                Conheça os espaços do Parque para reuniões, eventos e
                atividades.
              </p>
            </div>
            <Link
              to="/estrutura"
              className="rounded-xl bg-semispe-yellow-light px-5 py-3 text-sm font-black text-semispe-blue-dark hover:bg-white"
            >
              Conhecer os espaços
            </Link>
          </aside>
        </div>
      </section>
    </EventsLayout>
  );
}
