import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  BLOCK_REASONS,
  blockFormSchema,
  formatBlockPeriod,
  splitBlocks,
  toBlockInput,
  type SpaceBlock,
} from './space-block.model';

const base = {
  wholeDay: false,
  startAt: '2099-06-10T14:00',
  endAt: '2099-06-12T09:30',
  startDate: '',
  endDate: '',
  reason: 'maintenance' as const,
  note: '',
};

const block = (id: number, endAt: string): SpaceBlock => ({
  id,
  spaceId: 1,
  startAt: '2099-06-01T08:00',
  endAt,
  reason: 'internal_use',
  note: null,
  createdAt: '2099-05-01T12:00:00.000Z',
  createdBy: { id: 7, name: 'Maria' },
});

describe('bloqueios: modelo', () => {
  it('traduz os motivos', () => {
    expect(BLOCK_REASONS).toEqual({
      maintenance: 'Manutenção',
      internal_use: 'Uso interno',
      institutional_event: 'Evento institucional',
      other: 'Outro',
    });
  });

  it('converte um período com horário e trata observação vazia como null', () => {
    expect(toBlockInput(base)).toEqual({
      startAt: '2099-06-10T14:00',
      endAt: '2099-06-12T09:30',
      reason: 'maintenance',
      note: null,
    });
  });

  it('converte dia inteiro para 00:00 do primeiro dia até 23:59 do último', () => {
    expect(
      toBlockInput({ ...base, wholeDay: true, startDate: '2099-06-10', endDate: '2099-06-12', note: ' Obra ' })
    ).toEqual({ startAt: '2099-06-10T00:00', endAt: '2099-06-12T23:59', reason: 'maintenance', note: 'Obra' });
  });

  it('aceita dia inteiro de um único dia', () => {
    expect(
      blockFormSchema.safeParse({ ...base, wholeDay: true, startDate: '2099-06-10', endDate: '2099-06-10' }).success
    ).toBe(true);
  });

  it.each([
    ['fim antes do início', { endAt: '2099-06-10T13:00' }],
    ['fim igual ao início', { endAt: '2099-06-10T14:00' }],
    ['início ausente', { startAt: '' }],
    ['dia inteiro sem datas', { wholeDay: true }],
    ['dia inteiro com data final anterior', { wholeDay: true, startDate: '2099-06-12', endDate: '2099-06-10' }],
    ['observação longa', { note: 'a'.repeat(501) }],
  ])('recusa %s', (_, override) => {
    expect(blockFormSchema.safeParse({ ...base, ...override }).success).toBe(false);
  });

  it('separa bloqueios em andamento ou futuros dos encerrados', () => {
    const { current, ended } = splitBlocks([block(1, '2099-06-10T09:30'), block(2, '2099-06-10T09:31')], '2099-06-10T09:30');
    expect(current.map((item) => item.id)).toEqual([2]);
    expect(ended.map((item) => item.id)).toEqual([1]);
  });

  it.each([
    ['2099-06-10T14:00', '2099-06-10T18:00', '10/06/2099, das 14:00 às 18:00'],
    ['2099-06-10T14:00', '2099-06-12T09:30', 'De 10/06/2099 às 14:00 até 12/06/2099 às 09:30'],
    ['2099-06-10T00:00', '2099-06-10T23:59', '10/06/2099 (dia inteiro)'],
    ['2099-06-10T00:00', '2099-06-12T23:59', 'De 10/06/2099 a 12/06/2099 (dias inteiros)'],
  ])('descreve o período %s – %s', (startAt, endAt, text) => {
    expect(formatBlockPeriod(startAt, endAt)).toBe(text);
  });

  describe('fim no passado', () => {
    afterEach(() => vi.useRealTimers());

    it('recusa período que já terminou, no horário do Parque', () => {
      // 12:31 UTC = 09:31 em São Luís
      vi.useFakeTimers({ toFake: ['Date'] }).setSystemTime(new Date('2099-06-10T12:31:00Z'));
      const result = blockFormSchema.safeParse({ ...base, startAt: '2099-06-10T08:00', endAt: '2099-06-10T09:30' });
      expect(result.success).toBe(false);
      expect(result.error?.issues.map((issue) => issue.message)).toContain('O bloqueio precisa terminar no futuro.');
      expect(
        blockFormSchema.safeParse({ ...base, startAt: '2099-06-10T08:00', endAt: '2099-06-10T09:32' }).success
      ).toBe(true);
    });

    it('aceita dia inteiro de hoje enquanto o dia não acabou', () => {
      vi.useFakeTimers({ toFake: ['Date'] }).setSystemTime(new Date('2099-06-10T12:31:00Z'));
      expect(
        blockFormSchema.safeParse({ ...base, wholeDay: true, startDate: '2099-06-10', endDate: '2099-06-10' }).success
      ).toBe(true);
    });
  });

  it('ordena próximos do mais perto ao mais distante e encerrados do mais recente ao mais antigo', () => {
    const at = (id: number, startAt: string, endAt: string) => ({ ...block(id, endAt), startAt });
    const { current, ended } = splitBlocks(
      [
        at(1, '2099-08-01T08:00', '2099-08-01T09:00'),
        at(2, '2099-07-01T08:00', '2099-07-01T09:00'),
        at(3, '2000-01-01T08:00', '2000-01-01T09:00'),
        at(4, '2000-05-01T08:00', '2000-05-01T09:00'),
      ],
      '2099-06-10T09:30'
    );
    expect(current.map((item) => item.id)).toEqual([2, 1]);
    expect(ended.map((item) => item.id)).toEqual([4, 3]);
  });
});
