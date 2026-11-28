import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  EVENT_CATEGORIES,
  todayInSaoLuis,
  type EventFilters,
} from "../models/event.model";
import {
  eventsQueryKey,
  fetchEvents,
  fetchEventSummary,
} from "../services/events.service";
import { ApiError } from "../services/api";

export function useEventosViewModel() {
  const [params, setParams] = useSearchParams();
  const [today, setToday] = useState(todayInSaoLuis);
  useEffect(() => {
    const timer = window.setInterval(() => setToday(todayInSaoLuis()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const period = params.get("periodo");
  const category = params.get("categoria");
  const month = params.get("mes") ?? "";
  const page = Math.min(
    1_000_000,
    Math.max(1, Math.floor(Number(params.get("pagina"))) || 1),
  );
  const filters: EventFilters = {
    period: period === "past" || period === "upcoming" ? period : "all",
    category: EVENT_CATEGORIES.some((item) => item === category)
      ? category!
      : "all",
    month: /^\d{4}-(0[1-9]|1[0-2])$/.test(month) ? month : "",
    search: params.get("busca") ?? "",
  };
  const changeFilters = (patch: Partial<EventFilters>, nextPage = 1) => {
    const next = { ...filters, ...patch };
    const query = new URLSearchParams();
    if (next.period !== "all") query.set("periodo", next.period);
    if (next.category !== "all") query.set("categoria", next.category);
    if (next.month) query.set("mes", next.month);
    if (next.search) query.set("busca", next.search);
    if (nextPage > 1) query.set("pagina", String(nextPage));
    setParams(query, { replace: true });
  };
  const clearFilters = () => setParams({}, { replace: true });
  const retry = (count: number, error: Error) =>
    !(error instanceof ApiError && error.status < 500) && count < 1;
  const list = useQuery({
    queryKey: [...eventsQueryKey, "list", filters, page, today],
    queryFn: ({ signal }) => fetchEvents(filters, page, signal),
    retry,
    staleTime: 30_000,
  });
  const summary = useQuery({
    queryKey: [...eventsQueryKey, "summary", today],
    queryFn: ({ signal }) => fetchEventSummary(signal),
    retry,
    staleTime: 30_000,
  });
  return {
    filters,
    changeFilters,
    clearFilters,
    counts: summary.data,
    today,
    events: list.data?.items ?? [],
    list,
    summary,
    page,
    pageCount: Math.max(1, Math.ceil((list.data?.total ?? 0) / 12)),
    changePage: (next: number) => changeFilters({}, next),
  };
}
