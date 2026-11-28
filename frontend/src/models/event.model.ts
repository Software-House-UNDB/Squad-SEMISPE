import { type SectionAccent } from "./brand.model";

export interface EventHighlight {
  id: string;
  title: string;
  /** Data já formatada para exibição */
  date: string;
  /** Tipo do evento (Hackathon, Meetup, Workshop...) */
  category: string;
  /** Cor do slide enquanto não há foto, e do marcador da categoria */
  accent: SectionAccent;
  /** Foto do evento; sem ela o slide mostra uma arte provisória na cor do evento */
  image?: string;
  imageAlt?: string;
}

export interface ParkEvent extends EventHighlight {
  /** Datas civis em São Luís, sem conversão para UTC. */
  startsOn: string;
  endsOn: string;
  location: string;
  description: string;
  program: { time: string; title: string; description?: string }[];
  speakers: { name: string; role: string }[];
}

export type EventPeriod = "all" | "upcoming" | "past";
export interface EventFilters {
  period: EventPeriod;
  category: string;
  search: string;
  month: string;
}

export const EVENT_CATEGORIES = [
  "Hackathon",
  "Workshop",
  "Curso",
  "Capacitação",
  "Fórum",
  "Lançamento",
  "Game Jam",
] as const;

export function todayInSaoLuis(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Fortaleza",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function eventStatus(
  event: ParkEvent,
  today: string,
): "upcoming" | "ongoing" | "past" {
  if (event.endsOn < today) return "past";
  return event.startsOn > today ? "upcoming" : "ongoing";
}
