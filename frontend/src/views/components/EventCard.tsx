import { CalendarDays, MapPin } from "lucide-react";
import { Link } from "react-router-dom";
import { eventStatus, type ParkEvent } from "../../models/event.model";

export const EVENT_STATUS_LABEL = {
  past: "Realizado",
  upcoming: "Em breve",
  ongoing: "Em andamento",
} as const;

export function EventCard({
  event,
  today,
  search,
}: {
  event: ParkEvent;
  today: string;
  search: string;
}) {
  const status = eventStatus(event, today);
  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-semispe-blue-dark/10 transition-shadow hover:shadow-lg">
      <div className="relative aspect-[16/10] overflow-hidden bg-semispe-blue-dark">
        {event.image ? (
          <img
            src={event.image}
            alt={event.imageAlt ?? event.title}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 motion-safe:group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-white/70">
            <CalendarDays className="h-14 w-14" aria-hidden="true" />
            <span className="sr-only">Evento sem imagem</span>
          </div>
        )}
        <span className="absolute left-4 top-4 rounded-full bg-white px-3 py-1.5 text-sm font-bold shadow-sm">
          {event.category}
        </span>
      </div>
      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <span className="inline-flex items-center gap-2 font-bold">
            <CalendarDays className="h-4 w-4 shrink-0" aria-hidden="true" />
            {event.date}
          </span>
          <span
            className={`rounded-full px-2.5 py-1 text-xs font-bold ${status === "past" ? "bg-semispe-surface text-semispe-blue-dark/70" : "bg-semispe-yellow-soft"}`}
          >
            {EVENT_STATUS_LABEL[status]}
          </span>
        </div>
        <h3 className="mt-4 text-xl font-black leading-tight">
          <Link
            to={`/eventos/${event.id}${search}`}
            className="rounded-sm underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-semispe-blue"
          >
            {event.title}
          </Link>
        </h3>
        <p className="mt-3 line-clamp-3 text-base leading-relaxed text-semispe-blue-dark/75">
          {event.description}
        </p>
        <p className="mb-5 mt-4 flex items-start gap-2 text-sm leading-relaxed text-semispe-blue-dark/75">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {event.location}
        </p>
        <Link
          to={`/eventos/${event.id}${search}`}
          aria-label={`Ver detalhes de ${event.title}`}
          className="mt-auto inline-flex w-fit rounded-lg border border-semispe-blue-dark/20 px-4 py-2.5 text-sm font-black transition-colors hover:bg-semispe-blue-dark hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-semispe-blue"
        >
          Ver detalhes
        </Link>
      </div>
    </article>
  );
}
