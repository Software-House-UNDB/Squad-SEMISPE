import { useState } from 'react';
import {
  ArrowDown,
  CalendarDays,
  LayoutGrid,
  List,
  Search,
} from 'lucide-react';
import { useLocation } from 'react-router-dom';
import graphicTriangulos from '../../assets/graphics/graphic-brand-triangles.svg';
import photoAuditorio from '../../assets/photos/eventos/forum-cidades-digitais-plateia.webp';
import { EVENT_CATALOG } from '../../data/events';
import { EVENT_CATEGORIES, type EventPeriod } from '../../models/event.model';
import { MAIN_NAV_ITEMS } from '../../models/navigation.model';
import { useEventosViewModel } from '../../viewmodels/useEventosViewModel';
import { EstruturaCallout } from '../components/EstruturaCallout';
import { EventCard } from '../components/EventCard';
import { EventsLayout } from '../components/EventsLayout';
import { BrandStripe } from '../components/ui/BrandStripe';
import { SectionPill } from '../components/ui/SectionPill';
import { secondaryButtonClass } from '../components/ui/formStyles';

const EVENTOS_SECTION = MAIN_NAV_ITEMS.find((item) => item.id === 'eventos')!;
const ESTRUTURA_SECTION = MAIN_NAV_ITEMS.find(
  (item) => item.id === 'estrutura',
)!;

const EVENTS_ESTRUTURA_CALLOUT = {
  title: 'Seu próximo encontro pode ser aqui.',
  text: 'Conheça os espaços do Parque no Trapiche Santo Ângelo para reuniões, eventos e atividades do ecossistema de inovação.',
  photo: {
    src: photoAuditorio,
    alt: 'Plateia reunida no espaço de eventos do Parque Tecnológico de São Luís durante o Fórum de Cidades Digitais e Inteligentes',
  },
};

const filterFieldClass =
  'w-full min-w-0 rounded-xl bg-white px-4 py-3 text-sm text-semispe-blue-dark placeholder:text-semispe-blue-dark/45 ring-1 ring-semispe-blue-dark/15 transition-shadow focus:outline-none focus:ring-2 focus:ring-semispe-blue-dark';

export function EventosPage() {
  const vm = useEventosViewModel();
  const { search } = useLocation();
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');

  const periods: { value: EventPeriod; label: string }[] = [
    { value: 'all', label: 'Todos os eventos' },
    { value: 'upcoming', label: 'Próximos eventos' },
    { value: 'past', label: 'Eventos passados' },
  ];

  const featured = EVENT_CATALOG[0];

  return (
    <EventsLayout>
      {/* Hero institucional escuro com foto à frente e triângulos da marca atrás */}
      <header className="relative overflow-hidden bg-semispe-navy text-white">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-4 pt-10 pb-14 sm:px-6 lg:grid-cols-12 lg:gap-14 lg:px-8 lg:pt-16 lg:pb-20">
          <div
            className="lg:col-span-6"
            style={{ animation: 'fadeInUp 0.7s ease-out both' }}
          >
            <SectionPill
              label={EVENTOS_SECTION.label}
              accent={EVENTOS_SECTION.accent}
              tone="dark"
            />
            <h1 className="mt-5 text-4xl font-black tracking-tight leading-[1.08] sm:text-5xl lg:text-6xl">
              Eventos
            </h1>
            <p className="mt-5 max-w-xl text-xl font-bold leading-relaxed text-white/95">
              Encontros que conectam pessoas e transformam ideias.
            </p>
            <p className="mt-3 max-w-xl text-base leading-relaxed text-semispe-gelo">
              Explore os eventos do Parque Tecnológico de São Luís. Hackathons,
              workshops, cursos e experiências para compartilhar conhecimento e
              fortalecer a inovação.
            </p>
            <button
              type="button"
              onClick={() =>
                document.getElementById('agenda-eventos')?.scrollIntoView({
                  behavior: window.matchMedia(
                    '(prefers-reduced-motion: reduce)',
                  ).matches
                    ? 'instant'
                    : 'smooth',
                })
              }
              className="mt-7 inline-flex cursor-pointer items-center gap-2.5 rounded-xl bg-semispe-yellow px-6 py-3.5 text-sm font-black tracking-wider uppercase text-semispe-navy shadow-lg shadow-black/20 transition duration-200 hover:-translate-y-0.5 hover:bg-semispe-yellow-light focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-semispe-yellow"
            >
              <CalendarDays className="h-4 w-4" aria-hidden="true" />
              Explorar eventos
              <ArrowDown className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <figure
            className="lg:col-span-6"
            style={{ animation: 'fadeInRight 0.8s ease-out 0.15s both' }}
          >
            <div className="relative mx-auto max-w-xl lg:max-w-none">
              {/* Bloco translúcido deslocado atrás da foto para dar profundidade */}
              <div
                aria-hidden="true"
                className="absolute inset-0 z-0 translate-x-3 -translate-y-3 rounded-tl-[4.5rem] rounded-br-[4rem] bg-white/10 sm:translate-x-5 sm:-translate-y-5"
              />
              {/* Triângulos da marca atrás da foto */}
              <img
                src={graphicTriangulos}
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-6 -left-5 z-0 h-24 w-24 select-none object-contain drop-shadow-md sm:-left-7 sm:h-28 sm:w-28"
              />
              {/* Foto em primeiro plano com elevação e zoom suave no hover (igual aos cards) */}
              <div className="group relative z-10 aspect-[16/10] overflow-hidden rounded-tl-[4.5rem] rounded-br-[4rem] bg-semispe-blue-dark shadow-2xl shadow-black/35 transition duration-300 motion-safe:hover:-translate-y-1">
                <img
                  src={featured.image}
                  alt={featured.imageAlt}
                  className="h-full w-full object-cover transition-transform duration-500 motion-safe:group-hover:scale-105"
                  fetchPriority="high"
                />
              </div>
            </div>
            <figcaption className="mt-4 flex justify-end">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-xs font-bold text-white backdrop-blur">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ background: EVENTOS_SECTION.accent.onDark }}
                  aria-hidden="true"
                />
                {featured.title}
              </span>
            </figcaption>
          </figure>
        </div>
        <BrandStripe className="h-1" />
      </header>

      {/* Agenda editorial sobre fundo branco */}
      <section
        id="agenda-eventos"
        aria-labelledby="agenda-title"
        className="scroll-mt-20 bg-white py-12 lg:py-16"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div>
            <p className="text-[11px] font-black tracking-[0.2em] uppercase text-semispe-blue-dark/70">
              Agenda do Parque
            </p>
            <h2
              id="agenda-title"
              className="mt-2 text-3xl font-black tracking-tight sm:text-4xl"
            >
              Explore a agenda
            </h2>
            <p className="mt-2 text-base text-semispe-blue-dark/75">
              Acompanhe os próximos encontros e relembre o que já aconteceu.
            </p>
          </div>

          <div
            role="group"
            aria-label="Filtrar eventos por período"
            className="mt-7 flex flex-wrap gap-2"
          >
            {periods.map(({ value, label }) => {
              const active = vm.filters.period === value;
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => vm.changeFilters({ period: value })}
                  className={`inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-2.5 text-sm font-bold ring-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-semispe-blue ${
                    active
                      ? 'bg-semispe-blue-dark text-white ring-semispe-blue-dark'
                      : 'bg-white text-semispe-blue-dark ring-semispe-blue-dark/15 hover:ring-semispe-blue-dark/40'
                  }`}
                >
                  {label}
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-black ${
                      active
                        ? 'bg-white/15 text-white'
                        : 'bg-semispe-areia text-semispe-blue-dark/70'
                    }`}
                  >
                    {vm.counts?.[value] ?? '—'}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-5 grid gap-4 rounded-2xl bg-semispe-areia p-5 ring-1 ring-semispe-blue-dark/10 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_auto]">
            <label className="min-w-0 text-sm font-bold">
              Buscar evento
              <span className="relative mt-2 block">
                <Search
                  className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-semispe-blue-dark/55"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  maxLength={150}
                  value={vm.filters.search}
                  onChange={(e) => vm.changeFilters({ search: e.target.value })}
                  placeholder="Nome, tema ou local"
                  className={`${filterFieldClass} pl-10`}
                />
              </span>
            </label>
            <label className="min-w-0 text-sm font-bold">
              Categoria
              <select
                value={vm.filters.category}
                onChange={(e) => vm.changeFilters({ category: e.target.value })}
                className={`${filterFieldClass} mt-2`}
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
                className={`${filterFieldClass} mt-2 min-w-0`}
              />
            </label>
            <button
              type="button"
              onClick={vm.clearFilters}
              className={`${secondaryButtonClass} self-end bg-white`}
            >
              Limpar filtros
            </button>
          </div>

          {vm.list.isPending ? (
            <p role="status" className="mt-8 py-14 text-center text-base font-bold text-semispe-blue-dark/75">
              Carregando eventos…
            </p>
          ) : vm.list.isError ? (
            <div
              role="alert"
              className="mt-8 rounded-2xl bg-semispe-areia p-8 ring-1 ring-semispe-blue-dark/10"
            >
              <h3 className="text-xl font-black">
                Não foi possível carregar os eventos
              </h3>
              <p className="mt-3 text-base text-semispe-blue-dark/80">
                Confira a conexão e tente novamente.
              </p>
              <button
                type="button"
                onClick={() => void vm.list.refetch()}
                className={`${secondaryButtonClass} mt-5 bg-white`}
              >
                Tentar novamente
              </button>
            </div>
          ) : (
            <>
              <div className="mt-7 flex flex-wrap items-center justify-between gap-4">
                <p
                  role="status"
                  className="text-sm font-bold text-semispe-blue-dark/70"
                >
                  {vm.list.data?.total ?? 0}{' '}
                  {vm.list.data?.total === 1
                    ? 'evento encontrado'
                    : 'eventos encontrados'}
                </p>

                {/* Alternador de ícones: Lista editorial / Grade */}
                <div
                  role="group"
                  aria-label="Modo de visualização"
                  className="inline-flex items-center gap-1 rounded-xl bg-semispe-areia p-1 ring-1 ring-semispe-blue-dark/10"
                >
                  <button
                    type="button"
                    aria-label="Visualização em lista"
                    title="Visualização em lista"
                    aria-pressed={viewMode === 'list'}
                    onClick={() => setViewMode('list')}
                    className={`inline-flex cursor-pointer items-center justify-center rounded-lg p-2.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-semispe-blue ${
                      viewMode === 'list'
                        ? 'bg-semispe-blue-dark text-white shadow-sm'
                        : 'text-semispe-blue-dark/70 hover:bg-white hover:text-semispe-blue-dark'
                    }`}
                  >
                    <List className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label="Visualização em grade"
                    title="Visualização em grade"
                    aria-pressed={viewMode === 'grid'}
                    onClick={() => setViewMode('grid')}
                    className={`inline-flex cursor-pointer items-center justify-center rounded-lg p-2.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-semispe-blue ${
                      viewMode === 'grid'
                        ? 'bg-semispe-blue-dark text-white shadow-sm'
                        : 'text-semispe-blue-dark/70 hover:bg-white hover:text-semispe-blue-dark'
                    }`}
                  >
                    <LayoutGrid className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {vm.events.length ? (
                <ul
                  className={
                    viewMode === 'list'
                      ? 'mt-4 divide-y divide-semispe-blue-dark/10 border-y border-semispe-blue-dark/10'
                      : 'mt-6 grid gap-8 md:grid-cols-2 xl:grid-cols-3'
                  }
                >
                  {vm.events.map((event) => (
                    <li key={event.id}>
                      <EventCard
                        event={event}
                        today={vm.today}
                        search={search}
                        layout={viewMode}
                      />
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="mt-5 rounded-2xl border border-dashed border-semispe-blue-dark/25 bg-semispe-areia px-6 py-14 text-center">
                  <span
                    className="mx-auto grid h-14 w-14 place-items-center rounded-2xl"
                    style={{
                      background: EVENTOS_SECTION.accent.tint,
                      color: EVENTOS_SECTION.accent.onLight,
                    }}
                    aria-hidden="true"
                  >
                    <CalendarDays className="h-7 w-7" />
                  </span>
                  <h3 className="mt-5 text-xl font-black">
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
                    className={`${secondaryButtonClass} mt-6 bg-white`}
                  >
                    Ver todos os eventos
                  </button>
                </div>
              )}

              {vm.pageCount > 1 && (
                <nav
                  aria-label="Paginação de eventos"
                  className="mt-10 flex flex-wrap items-center justify-between gap-4"
                >
                  <p className="text-sm font-bold text-semispe-blue-dark/75">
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
        </div>
      </section>

      <EstruturaCallout
        content={EVENTS_ESTRUTURA_CALLOUT}
        section={ESTRUTURA_SECTION}
        espacosHref="/estrutura"
        reservaHref="/estrutura/reserva"
      />
    </EventsLayout>
  );
}
