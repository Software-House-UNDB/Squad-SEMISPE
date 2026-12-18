import {
  blockDateTimeTransformer,
  slotOnDate,
  toSqlDateTime,
} from './block-time';

describe('horário dos bloqueios', () => {
  it('converte o formato da API para DATETIME sem fuso', () => {
    expect(toSqlDateTime('2099-06-10T14:00')).toBe('2099-06-10 14:00:00');
    expect(blockDateTimeTransformer.to('2099-06-10T14:00')).toBe(
      '2099-06-10 14:00:00',
    );
  });

  it('lê o DATETIME do banco de volta sem deslocar o horário', () => {
    // O mysql2 entrega DATETIME como Date no horário local do processo.
    expect(blockDateTimeTransformer.from(new Date(2099, 5, 10, 14, 0))).toBe(
      '2099-06-10T14:00',
    );
    expect(blockDateTimeTransformer.from('2099-06-10 14:00:00')).toBe(
      '2099-06-10T14:00',
    );
  });

  describe('slotOnDate', () => {
    const block = { startAt: '2099-06-10T14:00', endAt: '2099-06-12T09:30' };

    it('recorta o primeiro dia a partir do início', () => {
      expect(slotOnDate(block, '2099-06-10')).toEqual({
        startTime: '14:00:00',
        endTime: '23:59:59',
      });
    });

    it('cobre o dia inteiro nos dias do meio', () => {
      expect(slotOnDate(block, '2099-06-11')).toEqual({
        startTime: '00:00:00',
        endTime: '23:59:59',
      });
    });

    it('recorta o último dia até o fim', () => {
      expect(slotOnDate(block, '2099-06-12')).toEqual({
        startTime: '00:00:00',
        endTime: '09:30:00',
      });
    });
  });
});
