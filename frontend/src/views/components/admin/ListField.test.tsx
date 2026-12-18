import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ListField } from './ListField';

afterEach(cleanup);

function show(values: string[], suggestions?: readonly string[], loose = true) {
  const onChange = vi.fn();
  render(
    <ListField
      id="amenities"
      label="Comodidades"
      values={values}
      onChange={onChange}
      suggestions={suggestions}
      looseMatch={loose}
    />
  );
  return onChange;
}
const type = (text: string) =>
  fireEvent.change(screen.getByRole('textbox', { name: 'Adicionar a Comodidades' }), { target: { value: text } });

describe('ListField', () => {
  it('adiciona o item digitado sem espaços nas bordas', () => {
    const onChange = show(['Copa']);
    type('  Acessibilidade  ');
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar' }));
    expect(onChange).toHaveBeenCalledWith(['Copa', 'Acessibilidade']);
  });

  it('adiciona com Enter sem enviar o formulário', () => {
    const onChange = show([]);
    type('Copa');
    const event = fireEvent.keyDown(screen.getByRole('textbox', { name: 'Adicionar a Comodidades' }), { key: 'Enter' });
    expect(event).toBe(false);
    expect(onChange).toHaveBeenCalledWith(['Copa']);
  });

  it('recusa item repetido mesmo com maiúsculas e acentos diferentes', () => {
    const onChange = show(['Wi-Fi gratuito']);
    type('wi-fi GRATUITO');
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar' }));
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByText('Este item já está na lista.')).toBeTruthy();
  });

  it('remove um item', () => {
    const onChange = show(['Copa', 'Projetor']);
    fireEvent.click(screen.getByRole('button', { name: 'Remover Copa' }));
    expect(onChange).toHaveBeenCalledWith(['Projetor']);
  });

  it('marca e desmarca sugestões como atalhos', () => {
    const onChange = show(['Ar-condicionado'], ['Ar-condicionado', 'Wi-Fi gratuito']);
    const ac = screen.getByRole('checkbox', { name: 'Ar-condicionado' }) as HTMLInputElement;
    expect(ac.checked).toBe(true);
    fireEvent.click(ac);
    expect(onChange).toHaveBeenLastCalledWith([]);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Wi-Fi gratuito' }));
    expect(onChange).toHaveBeenLastCalledWith(['Ar-condicionado', 'Wi-Fi gratuito']);
  });

  it('mostra sugestões apenas como atalhos, sem duplicá-las na lista de itens livres', () => {
    show(['Ar-condicionado', 'Copa'], ['Ar-condicionado']);
    expect(screen.queryByRole('button', { name: 'Remover Ar-condicionado' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Remover Copa' })).toBeTruthy();
  });

  it('adiciona o texto pendente ao sair do campo, para não perdê-lo ao salvar', () => {
    const onChange = show([]);
    type('Copa');
    fireEvent.blur(screen.getByRole('textbox', { name: 'Adicionar a Comodidades' }));
    expect(onChange).toHaveBeenCalledWith(['Copa']);
  });

  it('compara itens exatamente quando a lista não é de comodidades', () => {
    const onChange = show(['https://cdn.example.com/AbC_1.jpg'], undefined, false);
    type('https://cdn.example.com/abc-1.jpg');
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar' }));
    expect(onChange).toHaveBeenCalledWith(['https://cdn.example.com/AbC_1.jpg', 'https://cdn.example.com/abc-1.jpg']);
  });
});
