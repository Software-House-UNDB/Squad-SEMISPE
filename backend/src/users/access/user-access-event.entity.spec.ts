import { getMetadataArgsStorage } from 'typeorm';
import { User } from '../entities/user.entity';
import { AccessAction, UserAccessEvent } from './user-access-event.entity';

describe('modelo de acesso', () => {
  it('conta nova começa ativa', () => {
    expect(new User().deactivatedAt).toBeNull();
  });

  it('registra as quatro ações de acesso', () => {
    expect(Object.values(AccessAction)).toEqual([
      'promoted',
      'demoted',
      'deactivated',
      'reactivated',
    ]);
  });

  it('guarda o histórico na tabela user_access_events', () => {
    const table = getMetadataArgsStorage().tables.find(
      (item) => item.target === UserAccessEvent,
    );
    expect(table?.name).toBe('user_access_events');
  });
});
