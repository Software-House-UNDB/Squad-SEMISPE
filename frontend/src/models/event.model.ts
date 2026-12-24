import { BRAND_ACCENTS, type SectionAccent } from "./brand.model";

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

export const EVENT_CATEGORY_ACCENTS: Record<string, SectionAccent> = {
  Hackathon: BRAND_ACCENTS.verdeOliva,
  Workshop: BRAND_ACCENTS.verdeClaro,
  Curso: BRAND_ACCENTS.azul,
  Capacitação: BRAND_ACCENTS.verde,
  Fórum: BRAND_ACCENTS.azul,
  Lançamento: BRAND_ACCENTS.amarelo,
  "Game Jam": BRAND_ACCENTS.verdePetroleo,
};

const SHORT_MONTHS = [
  "JAN",
  "FEV",
  "MAR",
  "ABR",
  "MAI",
  "JUN",
  "JUL",
  "AGO",
  "SET",
  "OUT",
  "NOV",
  "DEZ",
] as const;

export interface EventDateParts {
  day: string;
  month: string;
  year: string;
}

/**
 * Extrai dia(s), mês(es) e ano(s) diretamente das datas civis (YYYY-MM-DD),
 * sempre em 3 linhas fixas:
 * - 1 dia:      22 / DEZ / 2026
 * - mesmo mês:  18–19 / FEV / 2027
 * - outro mês:  30–01 / JAN–FEV / 2026
 */
export function formatEventDateParts(
  startsOn: string,
  endsOn?: string,
): EventDateParts {
  const startMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(startsOn);
  if (!startMatch) {
    return { day: "--", month: "", year: "" };
  }
  const [, sYear, sMonthNum, sDay] = startMatch;
  const sMonth = SHORT_MONTHS[Number(sMonthNum) - 1] ?? sMonthNum;

  if (endsOn && endsOn !== startsOn) {
    const endMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(endsOn);
    if (endMatch) {
      const [, eYear, eMonthNum, eDay] = endMatch;
      const eMonth = SHORT_MONTHS[Number(eMonthNum) - 1] ?? eMonthNum;
      return {
        day: `${sDay}–${eDay}`,
        month: eMonthNum === sMonthNum && eYear === sYear ? sMonth : `${sMonth}–${eMonth}`,
        year: eYear === sYear ? sYear : `${sYear}–${eYear}`,
      };
    }
  }

  return { day: sDay, month: sMonth, year: sYear };
}

/** Aceita apenas URLs http(s) ou caminhos relativos seguros para imagens vindas da API. */
export function sanitizeEventImageUrl(
  url: string | null | undefined,
): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return trimmed;
    }
  } catch {
    return undefined;
  }
  return undefined;
}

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
