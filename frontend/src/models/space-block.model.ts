import { z } from 'zod';
import { parkDateTime } from '../utils/reservationSchedule';

export type BlockReason = 'maintenance' | 'internal_use' | 'institutional_event' | 'other';

export const BLOCK_REASONS: Record<BlockReason, string> = {
  maintenance: 'Manutenção',
  internal_use: 'Uso interno',
  institutional_event: 'Evento institucional',
  other: 'Outro',
};

/** Formato de `GET /api/spaces/:id/blocks`; datas em YYYY-MM-DDTHH:mm, horário de São Luís */
export interface SpaceBlock {
  id: number;
  spaceId: number;
  startAt: string;
  endAt: string;
  reason: BlockReason;
  note: string | null;
  createdAt: string;
  createdBy: { id: number; name: string } | null;
}

export interface BlockInput {
  startAt: string;
  endAt: string;
  reason: BlockReason;
  note: string | null;
}

export interface BlockConflicts {
  pending: number;
  approved: number;
}

const END_AFTER_START = 'O fim deve ser depois do início.';

/** Formulário do painel: período com horário ou dias inteiros */
export const blockFormSchema = z
  .object({
    wholeDay: z.boolean(),
    startAt: z.string(),
    endAt: z.string(),
    startDate: z.string(),
    endDate: z.string(),
    reason: z.enum(['maintenance', 'internal_use', 'institutional_event', 'other'], {
      error: 'Escolha um motivo.',
    }),
    note: z.string().trim().max(500, 'A observação deve ter até 500 caracteres.'),
  })
  .superRefine((form, context) => {
    const [start, end, startField, endField] = form.wholeDay
      ? [form.startDate, form.endDate, 'startDate', 'endDate']
      : [form.startAt, form.endAt, 'startAt', 'endAt'];
    if (!start) context.addIssue({ code: 'custom', path: [startField], message: 'Informe o início.' });
    if (!end) context.addIssue({ code: 'custom', path: [endField], message: 'Informe o fim.' });
    // Dia inteiro aceita o mesmo dia; com horário, o fim precisa ser posterior.
    if (start && end && (form.wholeDay ? end < start : end <= start))
      context.addIssue({ code: 'custom', path: [endField], message: END_AFTER_START });
    // Mesma regra do back-end, avisada antes de abrir a confirmação.
    else if (end && (form.wholeDay ? `${end}T23:59` : end) <= parkDateTime())
      context.addIssue({ code: 'custom', path: [endField], message: 'O bloqueio precisa terminar no futuro.' });
  });

export type BlockFormData = z.infer<typeof blockFormSchema>;

export function toBlockInput(form: BlockFormData): BlockInput {
  return {
    startAt: form.wholeDay ? `${form.startDate}T00:00` : form.startAt,
    endAt: form.wholeDay ? `${form.endDate}T23:59` : form.endAt,
    reason: form.reason,
    note: form.note.trim() || null,
  };
}

/** Separa por `now` (YYYY-MM-DDTHH:mm, horário do Parque): encerrado quando endAt <= now */
export function splitBlocks(
  blocks: readonly SpaceBlock[],
  now: string
): { current: SpaceBlock[]; ended: SpaceBlock[] } {
  const byStart = (a: SpaceBlock, b: SpaceBlock) => a.startAt.localeCompare(b.startAt);
  return {
    // Próximos: o mais perto primeiro. Encerrados: o mais recente primeiro.
    current: blocks.filter((block) => block.endAt > now).sort(byStart),
    ended: blocks.filter((block) => block.endAt <= now).sort((a, b) => byStart(b, a)),
  };
}

const day = (value: string) => value.slice(0, 10).split('-').reverse().join('/');
const time = (value: string) => value.slice(11, 16);

/** Período legível; 00:00 até 23:59 é tratado como dia inteiro */
export function formatBlockPeriod(startAt: string, endAt: string): string {
  const sameDay = startAt.slice(0, 10) === endAt.slice(0, 10);
  if (time(startAt) === '00:00' && time(endAt) === '23:59')
    return sameDay ? `${day(startAt)} (dia inteiro)` : `De ${day(startAt)} a ${day(endAt)} (dias inteiros)`;
  return sameDay
    ? `${day(startAt)}, das ${time(startAt)} às ${time(endAt)}`
    : `De ${day(startAt)} às ${time(startAt)} até ${day(endAt)} às ${time(endAt)}`;
}
