import {
  ArrowLeft,
  CalendarDays,
  ClipboardList,
  MapPin,
  Mic2,
  Ticket,
} from "lucide-react";
import { Link, useLocation, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { eventStatus, todayInSaoLuis } from "../../models/event.model";
import { eventsQueryKey, fetchEvent } from "../../services/events.service";
import { ApiError } from "../../services/api";
import { EventsLayout } from "../components/EventsLayout";
import { EVENT_STATUS_LABEL } from "../components/EventCard";
import { BrandStripe } from "../components/ui/BrandStripe";
import { secondaryButtonClass } from "../components/ui/formStyles";

const DARK_STATUS_CLASS = {
  past: "bg-white/10 text-semispe-gelo",
  upcoming: "bg-semispe-yellow text-semispe-navy",
  ongoing: "bg-semispe-teal text-white",
} as const;

export function EventoPage() {
  const { eventId } = useParams();
  const { search } = useLocation();
  const query = useQuery({
    queryKey: [...eventsQueryKey, "detail", eventId],
    queryFn: ({ signal }) => fetchEvent(eventId!, signal),
    enabled: Boolean(eventId),
    retry: (count, error) =>
      !(error instanceof ApiError && error.status < 500) && count < 1,
  });
  const event = query.data;
  if (query.isPending)
    return (
      <EventsLayout>
        <p
          role="status"
          className="px-4 py-20 text-center text-base font-bold text-semispe-blue-dark/75"
        >
          Carregando evento…
        </p>
      </EventsLayout>
    );
  if (
    query.isError &&
    !(query.error instanceof ApiError && query.error.status === 404)
  )
    return (
      <EventsLayout>
        <div
          role="alert"
          className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8"
        >
          <h1 className="text-3xl font-black">
            Não foi possível carregar o evento
          </h1>
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => void query.refetch()}
              className={secondaryButtonClass}
            >
              Tentar novamente
            </button>
            <Link to="/eventos" className={secondaryButtonClass}>
              Voltar para eventos
            </Link>
          </div>
        </div>
      </EventsLayout>
    );
  if (!event)
    return (
      <EventsLayout>
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <h1 className="text-3xl font-black">Evento não encontrado</h1>
          <p className="mt-4 text-base text-semispe-blue-dark/75">
            O evento solicitado não está disponível no catálogo.
          </p>
          <Link to="/eventos" className={`${secondaryButtonClass} mt-6`}>
            Voltar para eventos
          </Link>
        </div>
      </EventsLayout>
    );
  const status = eventStatus(event, todayInSaoLuis());
  return (
    <EventsLayout>
      <header className="relative overflow-hidden bg-semispe-navy text-white">
        <div className="mx-auto max-w-7xl px-4 pt-8 pb-12 sm:px-6 lg:px-8 lg:pt-12 lg:pb-16">
          <nav
            aria-label="Caminho da página"
            className="mb-7 flex flex-wrap items-center gap-2 text-sm text-semispe-gelo"
          >
            <Link
              to="/"
              className="underline underline-offset-4 transition-colors hover:text-white"
            >
              Início
            </Link>
            <span aria-hidden="true">/</span>
            <Link
              to={`/eventos${search}`}
              className="underline underline-offset-4 transition-colors hover:text-white"
            >
              Eventos
            </Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page" className="text-white/70">
              Detalhes
            </span>
          </nav>

          <div className="flex flex-wrap items-center gap-3">
            <span
              className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-xs font-bold tracking-wider uppercase text-white backdrop-blur"
              style={{ borderColor: `${event.accent.onDark}66` }}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ background: event.accent.onDark }}
                aria-hidden="true"
              />
              {event.category}
            </span>
            <span
              className={`rounded-full px-3 py-1 text-xs font-bold ${DARK_STATUS_CLASS[status]}`}
            >
              {EVENT_STATUS_LABEL[status]}
            </span>
          </div>

          <h1 className="mt-5 max-w-4xl text-3xl font-black leading-tight tracking-tight sm:text-5xl">
            {event.title}
          </h1>

          <div className="mt-6 flex flex-wrap gap-x-7 gap-y-3 text-base text-semispe-gelo">
            <p className="flex items-center gap-2 font-bold text-white">
              <CalendarDays
                className="h-5 w-5 shrink-0"
                style={{ color: event.accent.onDark }}
                aria-hidden="true"
              />
              {event.date}
            </p>
            <p className="flex items-start gap-2">
              <MapPin
                className="mt-0.5 h-5 w-5 shrink-0 text-semispe-gelo/80"
                aria-hidden="true"
              />
              {event.location}
            </p>
          </div>
        </div>
        <BrandStripe className="h-1" />
      </header>

      <div className="mx-auto grid max-w-7xl items-start gap-10 px-4 py-10 sm:px-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:px-8 lg:py-14">
        <div className="min-w-0 space-y-10">
          <figure className="overflow-hidden rounded-2xl bg-semispe-areia ring-1 ring-semispe-blue-dark/10">
            {event.image ? (
              <img
                src={event.image}
                alt={event.imageAlt ?? event.title}
                className="aspect-[16/10] w-full object-cover"
                fetchPriority="high"
              />
            ) : (
              <div className="flex aspect-[16/10] items-center justify-center bg-semispe-navy text-white">
                <CalendarDays className="h-16 w-16" aria-hidden="true" />
                <span className="sr-only">Evento sem imagem</span>
              </div>
            )}
            <figcaption className="px-5 py-3 text-sm text-semispe-blue-dark/75">
              {event.imageAlt ?? event.title}
            </figcaption>
          </figure>

          <section
            aria-labelledby="sobre-evento"
            className="border-t-4 pt-6"
            style={{ borderColor: event.accent.onLight }}
          >
            <h2 id="sobre-evento" className="text-2xl font-black tracking-tight">
              Sobre o evento
            </h2>
            <p className="mt-4 whitespace-pre-line text-base leading-relaxed text-semispe-blue-dark/80">
              {event.description}
            </p>
          </section>

          <section
            aria-labelledby="programacao-evento"
            className="border-t border-semispe-blue-dark/15 pt-8"
          >
            <h2
              id="programacao-evento"
              className="flex items-center gap-3 text-2xl font-black tracking-tight"
            >
              <ClipboardList
                className="h-6 w-6 shrink-0"
                style={{ color: event.accent.onLight }}
                aria-hidden="true"
              />
              Programação
            </h2>
            {event.program.length ? (
              <ol className="mt-5 divide-y divide-semispe-blue-dark/10">
                {event.program.map((item, index) => (
                  <li key={`${item.time}-${index}`} className="flex gap-4 py-4">
                    <span className="text-sm font-black">{item.time}</span>
                    <div>
                      <h3 className="font-bold">{item.title}</h3>
                      {item.description && (
                        <p className="mt-1 text-base text-semispe-blue-dark/75">
                          {item.description}
                        </p>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-4 text-base leading-relaxed text-semispe-blue-dark/75">
                A programação deste evento ainda não foi disponibilizada nesta
                página.
              </p>
            )}
          </section>

          <section
            aria-labelledby="palestrantes-evento"
            className="border-t border-semispe-blue-dark/15 pt-8"
          >
            <h2
              id="palestrantes-evento"
              className="flex items-center gap-3 text-2xl font-black tracking-tight"
            >
              <Mic2
                className="h-6 w-6 shrink-0"
                style={{ color: event.accent.onLight }}
                aria-hidden="true"
              />
              Palestrantes
            </h2>
            {event.speakers.length ? (
              <ul className="mt-5 grid gap-4 sm:grid-cols-2">
                {event.speakers.map((speaker, index) => (
                  <li
                    key={`${speaker.name}-${index}`}
                    className="rounded-xl bg-semispe-areia p-4 ring-1 ring-semispe-blue-dark/10"
                  >
                    <h3 className="font-bold">{speaker.name}</h3>
                    <p className="mt-1 text-base text-semispe-blue-dark/75">
                      {speaker.role}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 text-base leading-relaxed text-semispe-blue-dark/75">
                Os palestrantes deste evento ainda não foram informados nesta
                página.
              </p>
            )}
          </section>
        </div>

        <aside
          aria-labelledby="inscricao-evento"
          className="rounded-2xl bg-semispe-areia p-6 ring-1 ring-semispe-blue-dark/10 lg:sticky lg:top-24"
        >
          <span
            className="grid h-12 w-12 place-items-center rounded-xl"
            style={{
              background: event.accent.tint,
              color: event.accent.onLight,
            }}
            aria-hidden="true"
          >
            <Ticket className="h-6 w-6" />
          </span>
          <h2 id="inscricao-evento" className="mt-4 text-2xl font-black tracking-tight">
            {status === "past"
              ? "Inscrições encerradas"
              : "Participe do evento"}
          </h2>
          {status === "past" ? (
            <p className="mt-3 text-base leading-relaxed text-semispe-blue-dark/75">
              Este evento já foi realizado. Explore a agenda para conhecer os
              outros encontros do Parque.
            </p>
          ) : (
            <p className="mt-3 text-base leading-relaxed text-semispe-blue-dark/75">
              As inscrições para este evento não estão disponíveis nesta página.
            </p>
          )}
          <Link
            to={`/eventos${search}`}
            className={`${secondaryButtonClass} mt-6 w-full bg-white`}
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Voltar para eventos
          </Link>
          <p className="mt-6 border-t border-semispe-blue-dark/10 pt-5 text-sm leading-relaxed text-semispe-blue-dark/75">
            Precisa de informações?{" "}
            <Link
              to="/contato"
              className="font-bold underline underline-offset-4"
            >
              Fale conosco
            </Link>
            .
          </p>
        </aside>
      </div>
    </EventsLayout>
  );
}
