import {
  CalendarDays,
  MapPin,
  Mic2,
  ClipboardList,
  Ticket,
} from "lucide-react";
import { Link, useLocation, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { eventStatus, todayInSaoLuis } from "../../models/event.model";
import { eventsQueryKey, fetchEvent } from "../../services/events.service";
import { ApiError } from "../../services/api";
import { EventsLayout } from "../components/EventsLayout";
import { EVENT_STATUS_LABEL } from "../components/EventCard";
import { secondaryButtonClass } from "../components/ui/formStyles";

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
        <p role="status" className="px-4 py-20 text-center">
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
        <div role="alert" className="mx-auto max-w-7xl px-4 py-20">
          <h1 className="text-3xl font-black">
            Não foi possível carregar o evento
          </h1>
          <button
            type="button"
            onClick={() => void query.refetch()}
            className={`${secondaryButtonClass} mt-5`}
          >
            Tentar novamente
          </button>
          <Link to="/eventos" className={`${secondaryButtonClass} ml-3 mt-5`}>
            Voltar para eventos
          </Link>
        </div>
      </EventsLayout>
    );
  if (!event)
    return (
      <EventsLayout>
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <h1 className="text-3xl font-black">Evento não encontrado</h1>
          <p className="mt-4 text-base">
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
      <header className="border-b border-semispe-blue-dark/10 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
          <nav
            aria-label="Caminho da página"
            className="mb-7 flex flex-wrap gap-2 text-sm"
          >
            <Link to="/" className="underline underline-offset-4">
              Início
            </Link>
            <span aria-hidden="true">/</span>
            <Link
              to={`/eventos${search}`}
              className="underline underline-offset-4"
            >
              Eventos
            </Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page" className="text-semispe-blue-dark/70">
              Detalhes
            </span>
          </nav>
          <div className="flex flex-wrap items-center gap-3">
            <span className="rounded-full bg-semispe-yellow-soft px-3 py-1.5 text-sm font-bold">
              {event.category}
            </span>
            <span className="text-sm font-bold text-semispe-teal">
              {EVENT_STATUS_LABEL[status]}
            </span>
          </div>
          <h1 className="mt-5 max-w-4xl text-3xl font-black leading-tight tracking-tight sm:text-5xl">
            {event.title}
          </h1>
          <div className="mt-5 flex flex-wrap gap-x-7 gap-y-3 text-base">
            <p className="flex items-center gap-2 font-bold">
              <CalendarDays className="h-5 w-5 shrink-0" aria-hidden="true" />
              {event.date}
            </p>
            <p className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              {event.location}
            </p>
          </div>
        </div>
      </header>
      <div className="mx-auto grid max-w-7xl items-start gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:px-8 lg:py-12">
        <div className="min-w-0 space-y-8">
          <figure className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-semispe-blue-dark/10">
            {event.image ? (
              <img
                src={event.image}
                alt={event.imageAlt ?? event.title}
                className="aspect-[16/10] w-full object-cover"
                fetchPriority="high"
              />
            ) : (
              <div className="flex aspect-[16/10] items-center justify-center bg-semispe-blue-dark text-white">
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
            className="rounded-2xl bg-white p-6 ring-1 ring-semispe-blue-dark/10 sm:p-8"
          >
            <h2 id="sobre-evento" className="text-2xl font-black">
              Sobre o evento
            </h2>
            <p className="mt-4 whitespace-pre-line text-base leading-relaxed text-semispe-blue-dark/80">
              {event.description}
            </p>
          </section>
          <section
            aria-labelledby="programacao-evento"
            className="rounded-2xl bg-white p-6 ring-1 ring-semispe-blue-dark/10 sm:p-8"
          >
            <h2
              id="programacao-evento"
              className="flex items-center gap-3 text-2xl font-black"
            >
              <ClipboardList className="h-6 w-6 shrink-0" aria-hidden="true" />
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
            className="rounded-2xl bg-white p-6 ring-1 ring-semispe-blue-dark/10 sm:p-8"
          >
            <h2
              id="palestrantes-evento"
              className="flex items-center gap-3 text-2xl font-black"
            >
              <Mic2 className="h-6 w-6 shrink-0" aria-hidden="true" />
              Palestrantes
            </h2>
            {event.speakers.length ? (
              <ul className="mt-5 grid gap-4 sm:grid-cols-2">
                {event.speakers.map((speaker, index) => (
                  <li
                    key={`${speaker.name}-${index}`}
                    className="rounded-xl bg-semispe-surface p-4"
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
          className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-semispe-blue-dark/10 lg:sticky lg:top-24"
        >
          <Ticket className="h-8 w-8" aria-hidden="true" />
          <h2 id="inscricao-evento" className="mt-4 text-2xl font-black">
            {status === "past"
              ? "Inscrições encerradas"
              : "Participe do evento"}
          </h2>
          {status === "past" ? (
            <p className="mt-4 text-base leading-relaxed text-semispe-blue-dark/75">
              Este evento já foi realizado. Explore a agenda para conhecer os
              outros encontros do Parque.
            </p>
          ) : (
            <p className="mt-4 text-base leading-relaxed text-semispe-blue-dark/75">
              As inscrições para este evento não estão disponíveis nesta página.
            </p>
          )}
          <Link
            to={`/eventos${search}`}
            className={`${secondaryButtonClass} mt-6 w-full`}
          >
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
