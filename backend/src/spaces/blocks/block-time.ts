import type { ValueTransformer } from 'typeorm';

/**
 * Bloqueios usam horário local de São Luís, sem fuso, no formato YYYY-MM-DDTHH:mm.
 * Nenhuma conversão de fuso acontece entre a API e o banco.
 */
export function toSqlDateTime(value: string): string {
  return `${value.replace('T', ' ')}:00`;
}

const pad = (value: number) => String(value).padStart(2, '0');

export const blockDateTimeTransformer: ValueTransformer = {
  to: (value: string | null | undefined) =>
    typeof value === 'string' ? toSqlDateTime(value) : value,
  // O mysql2 cria o Date com os componentes do DATETIME no horário local do
  // processo; os getters locais devolvem exatamente o que foi gravado.
  from: (value: Date | string | null) => {
    if (value == null) return value;
    if (typeof value === 'string') return value.replace(' ', 'T').slice(0, 16);
    return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}T${pad(value.getHours())}:${pad(value.getMinutes())}`;
  },
};

/** Trecho do bloqueio que cai no dia informado (HH:mm:ss). */
export function slotOnDate(
  block: { startAt: string; endAt: string },
  date: string,
): { startTime: string; endTime: string } {
  return {
    startTime:
      block.startAt.slice(0, 10) < date
        ? '00:00:00'
        : `${block.startAt.slice(11, 16)}:00`,
    endTime:
      block.endAt.slice(0, 10) > date
        ? '23:59:59'
        : `${block.endAt.slice(11, 16)}:00`,
  };
}
