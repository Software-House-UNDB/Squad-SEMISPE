import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { BlockReason } from '../space-block.entity';
import { BlockConflictsQueryDto } from './block-conflicts-query.dto';
import { CreateSpaceBlockDto } from './create-space-block.dto';

describe('DTOs de bloqueio', () => {
  const pipe = new ValidationPipe({
    whitelist: true,
    transform: true,
    forbidNonWhitelisted: true,
  });
  const valid = {
    startAt: '2099-06-10T14:00',
    endAt: '2099-06-12T09:30',
    reason: BlockReason.MAINTENANCE,
  };
  const create = (payload: Record<string, unknown>) =>
    pipe.transform(payload, { type: 'body', metatype: CreateSpaceBlockDto });
  const messages = async (payload: Record<string, unknown>) => {
    const error = (await create(payload).catch(
      (e: unknown) => e,
    )) as BadRequestException;
    expect(error).toBeInstanceOf(BadRequestException);
    return (error.getResponse() as { message: string[] }).message;
  };

  it('aceita um bloqueio válido e limpa a observação', async () => {
    expect(await create({ ...valid, note: '  Troca do ar  ' })).toEqual({
      ...valid,
      note: 'Troca do ar',
    });
  });

  it.each(['2099-06-10 14:00', '2099-06-10', '10/06/2099 14:00', 1])(
    'recusa data e hora fora do formato: %j',
    async (startAt) => {
      expect(await messages({ ...valid, startAt })).toContain(
        'Informe data e hora no formato AAAA-MM-DDTHH:mm.',
      );
    },
  );

  it.each([
    '2099-02-30T10:00',
    '2099-06-10T25:00',
    '2099-13-45T10:00',
    '2099-06-10T10:60',
  ])('recusa data ou hora impossível: %s', async (endAt) => {
    expect(await messages({ ...valid, endAt })).toContain(
      'Informe data e hora no formato AAAA-MM-DDTHH:mm.',
    );
  });

  it('aceita 29 de fevereiro em ano bissexto', async () => {
    await expect(
      create({
        ...valid,
        startAt: '2096-02-29T08:00',
        endAt: '2096-02-29T09:00',
      }),
    ).resolves.toMatchObject({ startAt: '2096-02-29T08:00' });
  });

  it('recusa motivo desconhecido', async () => {
    expect(await messages({ ...valid, reason: 'ferias' })).toContain(
      'Escolha um motivo válido.',
    );
  });

  it('recusa observação com mais de 500 caracteres', async () => {
    expect(await messages({ ...valid, note: 'a'.repeat(501) })).toContain(
      'A observação deve ter no máximo 500 caracteres.',
    );
  });

  it.each(['amanhã', '2099-02-30T10:00'])(
    'valida a consulta de conflitos com o mesmo formato: %s',
    async (endAt) => {
      await expect(
        pipe.transform(
          { startAt: '2099-06-10T14:00', endAt },
          { type: 'query', metatype: BlockConflictsQueryDto },
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    },
  );
});
