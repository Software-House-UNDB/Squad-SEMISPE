import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { ChangeRoleDto } from './change-role.dto';
import { ChangeStatusDto } from './change-status.dto';
import { ListUsersQueryDto } from './list-users-query.dto';

describe('DTOs de acesso', () => {
  const pipe = new ValidationPipe({
    whitelist: true,
    transform: true,
    forbidNonWhitelisted: true,
  });
  const body = (metatype: new () => object, value: Record<string, unknown>) =>
    pipe.transform(value, { type: 'body', metatype });
  const messages = async (promise: Promise<unknown>) => {
    const error = (await promise.catch(
      (e: unknown) => e,
    )) as BadRequestException;
    expect(error).toBeInstanceOf(BadRequestException);
    return (error.getResponse() as { message: string[] }).message;
  };

  it('aplica padrões e converte a consulta da listagem', async () => {
    expect(
      await pipe.transform(
        { search: '  maria ', role: 'admin', status: 'inactive', page: '2' },
        { type: 'query', metatype: ListUsersQueryDto },
      ),
    ).toEqual({
      search: 'maria',
      role: 'admin',
      status: 'inactive',
      page: 2,
      limit: 20,
    });
  });

  it.each([
    { limit: '101' },
    { page: '0' },
    { status: 'apagada' },
    { role: 'root' },
  ])('recusa consulta inválida %j', async (query) => {
    await expect(
      pipe.transform(query, { type: 'query', metatype: ListUsersQueryDto }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('recusa perfil desconhecido', async () => {
    expect(await messages(body(ChangeRoleDto, { role: 'root' }))).toContain(
      'Escolha um perfil válido.',
    );
  });

  it('exige booleano na situação', async () => {
    expect(await messages(body(ChangeStatusDto, { active: 'sim' }))).toContain(
      'Informe se a conta deve ficar ativa.',
    );
  });
});
