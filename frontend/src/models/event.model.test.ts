import { describe, expect, it } from "vitest";
import { EVENT_CATALOG } from "../data/events";
import {
  eventStatus,
  formatEventDateParts,
  sanitizeEventImageUrl,
  todayInSaoLuis,
} from "./event.model";

const jam = EVENT_CATALOG.find(
  (event) => event.id === "evento-global-game-jam",
)!;

describe("catálogo de eventos", () => {
  it("considera o último dia de eventos de vários dias e o fuso de São Luís", () => {
    expect(eventStatus(jam, "2026-01-29")).toBe("upcoming");
    expect(eventStatus(jam, "2026-02-01")).toBe("ongoing");
    expect(eventStatus(jam, "2026-02-02")).toBe("past");
    expect(todayInSaoLuis(new Date("2026-02-02T01:00:00Z"))).toBe("2026-02-01");
  });

  it("extrai dia(s), mês(es) e ano(s) em 3 linhas fixas sem conversão de fuso", () => {
    expect(formatEventDateParts("2026-09-19", "2026-09-19")).toEqual({
      day: "19",
      month: "SET",
      year: "2026",
    });
    expect(formatEventDateParts("2027-02-18", "2027-02-19")).toEqual({
      day: "18–19",
      month: "FEV",
      year: "2027",
    });
    expect(formatEventDateParts("2026-01-30", "2026-02-01")).toEqual({
      day: "30–01",
      month: "JAN–FEV",
      year: "2026",
    });
    expect(formatEventDateParts("2026-12-30", "2027-01-02")).toEqual({
      day: "30–02",
      month: "DEZ–JAN",
      year: "2026–2027",
    });
  });

  it("sanitiza URLs de imagem rejeitando esquemas perigosos", () => {
    expect(sanitizeEventImageUrl("javascript:alert(1)")).toBeUndefined();
    expect(sanitizeEventImageUrl("data:text/html,<script>")).toBeUndefined();
    expect(sanitizeEventImageUrl("//evil.example/img.png")).toBeUndefined();
    expect(sanitizeEventImageUrl("/uploads/evento.webp")).toBe(
      "/uploads/evento.webp",
    );
    expect(sanitizeEventImageUrl("https://cdn.example.com/e.webp")).toBe(
      "https://cdn.example.com/e.webp",
    );
  });
});
