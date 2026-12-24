import { ArrowRight, CalendarDays, MapPin } from "lucide-react";
import { Link } from "react-router-dom";
import {
  eventStatus,
  formatEventDateParts,
  type ParkEvent,
} from "../../models/event.model";

export const EVENT_STATUS_LABEL = {
  past: "Realizado",
  upcoming: "Em breve",
  ongoing: "Em andamento",
} as const;

const STATUS_BADGE_CLASS = {
  past: "bg-semispe-areia text-semispe-blue-dark/75",
  upcoming: "bg-semispe-yellow-soft text-semispe-blue-dark",
  ongoing: "bg-semispe-teal text-white",
} as const;

export function EventCard({
  event,
  today,
  search,
  layout = "list",
}: {
  event: ParkEvent;
  today: string;
  search: string;
  layout?: "list" | "grid";
}) {
  const status = eventStatus(event, today);
  const dateParts = formatEventDateParts(event.startsOn, event.endsOn);
  const detailHref = `/eventos/${event.id}${search}`;

  if (layout === "grid") {
    return (
      <article
        className="group flex h-full flex-col border-t-4 pt-5"
        style={{ borderColor: event.accent.onLight }}
      >
        <div className="relative aspect-[16/10] overflow-hidden rounded-2xl bg-semispe-navy shadow-sm">
          {event.image ? (
            <img
              src={event.image}
              alt={event.imageAlt ?? event.title}
              loading="lazy"
              className="h-full w-full object-cover transition-transform duration-500 motion-safe:group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-white/70">
              <CalendarDays className="h-12 w-12" aria-hidden="true" />
              <span className="sr-only">Evento sem imagem</span>
            </div>
          )}
        </div>

        <div className="mt-4 flex flex-1 flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-bold"
              style={{
                background: event.accent.tint,
                color: event.accent.onLight,
              }}
            >
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ background: event.accent.color }}
                aria-hidden="true"
              />
              {event.category}
            </span>
            <span
              className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${STATUS_BADGE_CLASS[status]}`}
            >
              {EVENT_STATUS_LABEL[status]}
            </span>
          </div>

          <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-semispe-blue-dark/80">
            <CalendarDays className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {event.date}
          </p>

          <h3 className="mt-2 text-xl font-black leading-snug tracking-tight">
            <Link
              to={detailHref}
              className="rounded-sm underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-semispe-blue"
            >
              {event.title}
            </Link>
          </h3>

          <p className="mt-2.5 line-clamp-3 text-sm leading-relaxed text-semispe-blue-dark/75">
            {event.description}
          </p>

          <p className="mt-3 flex items-start gap-1.5 text-xs leading-relaxed text-semispe-blue-dark/70">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {event.location}
          </p>

          <div className="mt-auto pt-5">
            <Link
              to={detailHref}
              aria-label={`Ver detalhes de ${event.title}`}
              className="inline-flex items-center gap-2 text-xs font-black tracking-wider uppercase text-semispe-blue-dark transition-colors hover:text-semispe-blue focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-semispe-blue"
            >
              Ver detalhes
              <ArrowRight
                className="h-4 w-4 transition-transform duration-200 motion-safe:group-hover:translate-x-1"
                aria-hidden="true"
              />
            </Link>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className="group -mx-3 grid grid-cols-1 gap-4 rounded-2xl px-3 py-6 transition-colors hover:bg-semispe-areia/50 sm:py-7 md:grid-cols-[108px_220px_minmax(0,1fr)_auto] md:items-center md:gap-6 lg:gap-8">
      {/* Coluna de data editorial (3 linhas fixas sem quebra: DD ou DD–DD / MÊS / AAAA) */}
      <div
        className="flex items-baseline gap-2 md:block md:border-r md:border-semispe-blue-dark/10 md:pr-5 md:text-center"
        aria-hidden="true"
      >
        <span className="block whitespace-nowrap text-2xl font-black leading-none tracking-tight tabular-nums text-semispe-blue-dark">
          {dateParts.day}
        </span>
        <span
          className="mt-1.5 block whitespace-nowrap text-[11px] font-black tracking-[0.14em] uppercase"
          style={{ color: event.accent.onLight }}
        >
          {dateParts.month}
        </span>
        <span className="mt-0.5 block whitespace-nowrap text-[11px] font-bold tracking-[0.12em] tabular-nums text-semispe-blue-dark/60">
          {dateParts.year}
        </span>
      </div>

      {/* Miniatura 16:10 com filete de identidade da categoria */}
      <div
        className="relative aspect-[16/10] overflow-hidden rounded-xl border-l-4 bg-semispe-navy shadow-sm"
        style={{ borderColor: event.accent.color }}
      >
        {event.image ? (
          <img
            src={event.image}
            alt={event.imageAlt ?? event.title}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 motion-safe:group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-white/70">
            <CalendarDays className="h-10 w-10" aria-hidden="true" />
            <span className="sr-only">Evento sem imagem</span>
          </div>
        )}
      </div>

      {/* Conteúdo principal */}
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span
            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-bold"
            style={{
              background: event.accent.tint,
              color: event.accent.onLight,
            }}
          >
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ background: event.accent.color }}
              aria-hidden="true"
            />
            {event.category}
          </span>
          <span className="inline-flex items-center gap-1.5 font-bold text-semispe-blue-dark/75">
            <CalendarDays className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {event.date}
          </span>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${STATUS_BADGE_CLASS[status]}`}
          >
            {EVENT_STATUS_LABEL[status]}
          </span>
        </div>

        <h3 className="mt-2.5 text-xl font-black leading-snug tracking-tight">
          <Link
            to={detailHref}
            className="rounded-sm underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-semispe-blue"
          >
            {event.title}
          </Link>
        </h3>

        <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-semispe-blue-dark/75 sm:text-base">
          {event.description}
        </p>

        <p className="mt-2.5 flex items-start gap-1.5 text-xs leading-relaxed text-semispe-blue-dark/70 sm:text-sm">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {event.location}
        </p>
      </div>

      {/* Ação */}
      <div className="pt-1 md:pt-0">
        <Link
          to={detailHref}
          aria-label={`Ver detalhes de ${event.title}`}
          className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl border border-semispe-blue-dark/20 bg-white px-4 py-2.5 text-xs font-black tracking-wider uppercase text-semispe-blue-dark transition-colors hover:border-semispe-blue-dark hover:bg-semispe-blue-dark hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-semispe-blue"
        >
          Ver detalhes
          <ArrowRight
            className="h-3.5 w-3.5 transition-transform duration-200 motion-safe:group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </Link>
      </div>
    </article>
  );
}
