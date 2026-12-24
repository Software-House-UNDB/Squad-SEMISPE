import { apiClient } from "./api";
import { DEFAULT_EVENT_HIGHLIGHTS } from "../data/events";
import {
  EVENT_CATEGORY_ACCENTS,
  sanitizeEventImageUrl,
  type EventFilters,
  type ParkEvent,
} from "../models/event.model";

export const EVENT_CATEGORY_LABELS = {
  hackathon: "Hackathon",
  workshop: "Workshop",
  course: "Curso",
  training: "Capacitação",
  forum: "Fórum",
  launch: "Lançamento",
  game_jam: "Game Jam",
} as const;
export interface EventResponse {
  id: number;
  slug: string;
  title: string;
  category: keyof typeof EVENT_CATEGORY_LABELS;
  startsOn: string;
  endsOn: string;
  location: string;
  description: string;
  program: ParkEvent["program"];
  speakers: ParkEvent["speakers"];
  imageUrl: string | null;
  imageAlt: string | null;
}
export interface EventPage {
  items: ParkEvent[];
  total: number;
  page: number;
  limit: number;
}
export interface EventSummary {
  all: number;
  upcoming: number;
  past: number;
}
export const eventsQueryKey = ["events"] as const;
const dateLabel = (iso: string) =>
  new Intl.DateTimeFormat("pt-BR", {
    timeZone: "UTC",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(`${iso}T12:00:00Z`));
export function toParkEvent(event: EventResponse): ParkEvent {
  const original = DEFAULT_EVENT_HIGHLIGHTS.find(
    (item) => item.id === event.slug,
  );
  const category = EVENT_CATEGORY_LABELS[event.category];
  return {
    id: event.slug,
    title: event.title,
    category,
    date:
      event.startsOn === event.endsOn
        ? dateLabel(event.startsOn)
        : `${dateLabel(event.startsOn)} a ${dateLabel(event.endsOn)}`,
    startsOn: event.startsOn,
    endsOn: event.endsOn,
    location: event.location,
    description: event.description,
    program: event.program,
    speakers: event.speakers,
    image: sanitizeEventImageUrl(event.imageUrl) ?? original?.image,
    imageAlt: event.imageAlt ?? original?.imageAlt ?? event.title,
    accent:
      original?.accent ??
      EVENT_CATEGORY_ACCENTS[category] ??
      DEFAULT_EVENT_HIGHLIGHTS[0].accent,
  };
}
export async function fetchEvents(
  filters: EventFilters,
  page: number,
  signal?: AbortSignal,
): Promise<EventPage> {
  const query = new URLSearchParams({ page: String(page), limit: "12" });
  if (filters.period !== "all") query.set("period", filters.period);
  if (filters.month) query.set("month", filters.month);
  if (filters.search.trim()) query.set("search", filters.search.trim());
  const category = Object.entries(EVENT_CATEGORY_LABELS).find(
    ([, label]) => label === filters.category,
  )?.[0];
  if (category) query.set("category", category);
  const result = await apiClient<{
    items: EventResponse[];
    total: number;
    page: number;
    limit: number;
  }>(`events?${query}`, { signal });
  return { ...result, items: result.items.map(toParkEvent) };
}
export function fetchEventSummary(signal?: AbortSignal): Promise<EventSummary> {
  return apiClient("events/summary", { signal });
}
export async function fetchEvent(
  slug: string,
  signal?: AbortSignal,
): Promise<ParkEvent> {
  return toParkEvent(
    await apiClient<EventResponse>(`events/slug/${encodeURIComponent(slug)}`, {
      signal,
    }),
  );
}
