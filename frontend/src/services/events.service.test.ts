import { afterEach, expect, it, vi } from "vitest";
import {
  fetchEvent,
  fetchEvents,
  toParkEvent,
  type EventResponse,
} from "./events.service";
import { ApiError } from "./api";

const event: EventResponse = {
  id: 42,
  slug: "evento-novo",
  title: "Workshop",
  category: "workshop",
  startsOn: "2099-01-30",
  endsOn: "2099-02-01",
  location: "Parque",
  description: "Descrição",
  program: [],
  speakers: [],
  imageUrl: null,
  imageAlt: null,
};
afterEach(() => vi.unstubAllGlobals());
it("consulta filtros e paginação na API e repassa cancelamento da requisição", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValue(
      new Response(
        JSON.stringify({ items: [event], page: 2, total: 13, limit: 12 }),
        { status: 200 },
      ),
    );
  vi.stubGlobal("fetch", fetch);
  const signal = new AbortController().signal;
  const result = await fetchEvents(
    {
      period: "upcoming",
      category: "Workshop",
      month: "2099-02",
      search: " Inovação ",
    },
    2,
    signal,
  );
  const [rawUrl, options] = fetch.mock.calls[0] as unknown as [
    string,
    RequestInit,
  ];
  const url = new URL(rawUrl);
  expect(Object.fromEntries(url.searchParams)).toEqual({
    page: "2",
    limit: "12",
    period: "upcoming",
    category: "workshop",
    month: "2099-02",
    search: "Inovação",
  });
  expect(options.signal).toBe(signal);
  expect(result.items[0]).toMatchObject({
    id: "evento-novo",
    category: "Workshop",
    date: "30/01/2099 a 01/02/2099",
    image: undefined,
  });
});
it("usa a foto histórica apenas no registro correspondente, sem substituir conteúdo da API", () => {
  const result = toParkEvent({
    ...event,
    slug: "evento-jornada-inova",
    title: "Título atualizado",
  });
  expect(result.title).toBe("Título atualizado");
  expect(result.description).toBe("Descrição");
  expect(result.image).toBeTruthy();
});
it("propaga falhas da API sem servir catálogo local como se fosse uma resposta real", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ message: "Não encontrado" }), {
          status: 404,
        }),
      ),
  );
  await expect(fetchEvent("inexistente")).rejects.toBeInstanceOf(ApiError);
});
