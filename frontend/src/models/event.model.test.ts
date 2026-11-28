import { describe, expect, it } from "vitest";
import { EVENT_CATALOG } from "../data/events";
import { eventStatus, todayInSaoLuis } from "./event.model";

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
});
