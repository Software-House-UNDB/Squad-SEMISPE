import { describe, expect, it } from 'vitest';
import { ACCESS_ACTION_LABELS, ROLE_LABELS, availableActions, type AdminUser } from './admin-user.model';

const account = (id: number, role: 'user' | 'admin', deactivatedAt: string | null = null): AdminUser => ({
  id,
  name: `Conta ${id}`,
  email: `c${id}@example.com`,
  phone: null,
  institution: null,
  cpf: null,
  cnpj: null,
  role,
  deactivatedAt,
  createdAt: '2026-01-01T12:00:00.000Z',
});

describe('usuários: modelo', () => {
  it('centraliza os rótulos de perfil e de histórico', () => {
    expect(ROLE_LABELS).toEqual({ user: 'Usuário', admin: 'Administrador' });
    expect(ACCESS_ACTION_LABELS).toEqual({
      promoted: 'Promovida a administradora',
      demoted: 'Tornada usuária comum',
      deactivated: 'Desativada',
      reactivated: 'Reativada',
    });
  });

  it.each([
    ['a própria conta', account(1, 'admin'), []],
    ['admin ativo', account(2, 'admin'), ['demote', 'deactivate']],
    ['usuário ativo', account(2, 'user'), ['promote', 'deactivate']],
    ['usuário desativado', account(2, 'user', '2026-12-01T12:00:00.000Z'), ['reactivate']],
    ['admin desativado', account(2, 'admin', '2026-12-01T12:00:00.000Z'), ['demote', 'reactivate']],
  ])('ações disponíveis para %s', (_, user, actions) => {
    expect(availableActions(user, 1)).toEqual(actions);
  });
});
