import { describe, expect, it } from 'vitest';
import { EMPTY_REGISTER_FORM, registerSchema } from './auth.model';

const form = { ...EMPTY_REGISTER_FORM, name: 'Maria Silva', email: 'maria@example.test', password: 'Password123!' };

describe('documento obrigatório no cadastro', () => {
  it('rejeita os dois documentos vazios e indica os campos', () => {
    const result = registerSchema.safeParse(form);
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues.map((issue) => issue.path[0])).toEqual(['cpf', 'cnpj']);
  });
  it.each([{ cpf: '529.982.247-25' }, { cnpj: '11.222.333/0001-81' }])('aceita apenas um documento válido: %j', (document) => {
    expect(registerSchema.safeParse({ ...form, ...document }).success).toBe(true);
  });
  it('rejeita documento inválido mesmo com o outro válido', () => {
    expect(registerSchema.safeParse({ ...form, cpf: '11111111111', cnpj: '11222333000181' }).success).toBe(false);
  });
});
