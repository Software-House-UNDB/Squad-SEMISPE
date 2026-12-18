import { describe, expect, it } from 'vitest';
import { ApiError } from '../services/api';
import { adminLoginErrorMessage } from './useAdminLoginViewModel';
import { authErrorMessage } from './useAuthModalViewModel';

const deactivated = new ApiError(401, 'Conta desativada. Procure a administração do Parque.');
const wrongPassword = new ApiError(401, 'Credenciais inválidas');

describe('mensagens de login', () => {
  it('mostra conta desativada no login do site', () => {
    expect(authErrorMessage(deactivated, 'entrar')).toBe('Conta desativada. Procure a administração do Parque.');
    expect(authErrorMessage(wrongPassword, 'entrar')).toBe('E-mail ou senha incorretos.');
  });

  it('mostra conta desativada no login do painel', () => {
    expect(adminLoginErrorMessage(deactivated)).toBe('Conta desativada. Procure a administração do Parque.');
    expect(adminLoginErrorMessage(wrongPassword)).toBe('E-mail ou senha incorretos.');
  });
});
