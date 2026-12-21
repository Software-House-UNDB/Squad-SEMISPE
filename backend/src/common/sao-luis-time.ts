/** Data e hora locais de São Luís (UTC-03:00), no formato das colunas DATE e TIME. */
export function saoLuisNow(): { date: string; time: string } {
  const local = new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString();
  return { date: local.slice(0, 10), time: local.slice(11, 19) };
}
