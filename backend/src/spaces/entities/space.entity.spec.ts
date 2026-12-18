import { jsonListTransformer } from './space.entity';

describe('jsonListTransformer', () => {
  it('converte null lido do banco em lista vazia', () => {
    // Bancos de dev sincronizados criam a coluna JSON com valor null.
    expect(jsonListTransformer.from(null)).toEqual([]);
  });

  it('preserva listas lidas e gravadas', () => {
    expect(jsonListTransformer.from(['Copa'])).toEqual(['Copa']);
    expect(jsonListTransformer.to(['Copa'])).toEqual(['Copa']);
  });
});
