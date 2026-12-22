import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { UserAccount } from '../../models/auth.model';
import {
  createIdea,
  fetchIdeaNeighborhoods,
  fetchMyIdeas,
  myIdeasQueryKey,
} from '../../services/ideas.service';
import { ApiError } from '../../services/api';
import { useAuth } from '../../viewmodels/useAuth';
import { useBancoIdeiasViewModel } from '../../viewmodels/useBancoIdeiasViewModel';
import { IdeaFormCard } from './IdeaFormCard';

vi.mock('../../viewmodels/useAuth', () => ({ useAuth: vi.fn() }));
vi.mock('../../services/ideas.service', () => ({
  createIdea: vi.fn(),
  fetchIdeaNeighborhoods: vi.fn(),
  fetchMyIdeas: vi.fn(),
  myIdeasQueryKey: ['my-ideas'],
}));
const account: UserAccount = {
  id: 2,
  name: 'Maria',
  email: 'maria@example.com',
  phone: '98999999999',
  institution: 'Comunidade',
  cpf: null,
  cnpj: null,
  role: 'user',
};
const payload = {
  title: 'Cidade acessível',
  category: 'mobility' as const,
  residenceNeighborhood: 'Centro',
  problem: 'Problema da cidade',
  solution: 'Solução da comunidade',
  expectedBenefits: 'Mais inclusão',
  targetAudience: 'Moradores',
  applicationArea: 'São Luís',
};
let client: QueryClient;
function Harness() {
  const vm = useBancoIdeiasViewModel();
  return <IdeaFormCard vm={vm} account={account} />;
}
function show() {
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <Harness />
      </MemoryRouter>
    </QueryClientProvider>
  );
}
function fillProposal() {
  for (const [label, value] of [
    ['Título da ideia', payload.title],
    ['Categoria', payload.category],
    ['Problema identificado', payload.problem],
    ['Solução proposta', payload.solution],
    ['Benefícios esperados', payload.expectedBenefits],
    ['Público-alvo', payload.targetAudience],
    ['Área de aplicação', payload.applicationArea],
  ]) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  }
}
beforeEach(() => {
  vi.resetAllMocks();
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  vi.mocked(useAuth).mockReturnValue({
    status: 'authenticated',
    account,
    accessToken: 'user-token',
    login: vi.fn(),
    createAccount: vi.fn(),
    logout: vi.fn(),
    updateProfile: vi.fn(),
  });
  vi.mocked(fetchIdeaNeighborhoods).mockResolvedValue(['Bequimão', 'Centro', 'Turu']);
  vi.mocked(fetchMyIdeas).mockResolvedValue([]);
  vi.mocked(createIdea).mockImplementation(async (input) => ({
    ...input,
    id: 7,
    status: 'submitted',
    createdAt: '2026-12-21T12:00:00.000Z',
    updatedAt: '2026-12-21T12:00:00.000Z',
  }));
});
afterEach(() => {
  cleanup();
  client.clear();
});

it('oferece bairros da API associados ao campo de moradia', async () => {
  show();
  const field = screen.getByLabelText('Bairro de moradia');
  await waitFor(() =>
    expect(
      document.getElementById(field.getAttribute('list')!)?.querySelector('option[value="Bequimão"]')
    ).toBeTruthy()
  );
  expect(fetchIdeaNeighborhoods).toHaveBeenCalledWith('user-token', expect.any(AbortSignal));
  expect(screen.getByText(/Informe onde você mora, não onde a ideia será aplicada/)).toBeTruthy();
});

it('exige bairro, envia junto da ideia e limpa o campo após a confirmação', async () => {
  show();
  fillProposal();
  fireEvent.click(screen.getByRole('button', { name: 'Enviar ideia' }));
  expect(await screen.findByText('Informe o bairro de moradia.')).toBeTruthy();
  expect(createIdea).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText('Bairro de moradia'), { target: { value: 'Centro' } });
  fireEvent.click(screen.getByRole('button', { name: 'Enviar ideia' }));
  expect(await screen.findByText('Ideia registrada!')).toBeTruthy();
  expect(createIdea).toHaveBeenCalledWith(payload, 'user-token');
  expect((screen.getByLabelText('Bairro de moradia') as HTMLInputElement).value).toBe('');
  expect(client.getQueryData([...myIdeasQueryKey, account.id])).toEqual([
    expect.objectContaining({ residenceNeighborhood: 'Centro' }),
  ]);
});

it('permite informar bairro ausente e remove espaços repetidos', async () => {
  show();
  fillProposal();
  fireEvent.change(screen.getByLabelText('Bairro de moradia'), {
    target: { value: ' Novo   Bairro Comunitário ' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Enviar ideia' }));
  await waitFor(() =>
    expect(createIdea).toHaveBeenCalledWith(
      { ...payload, residenceNeighborhood: 'Novo Bairro Comunitário' },
      'user-token'
    )
  );
});

it('mantém o envio disponível se não conseguir carregar as sugestões', async () => {
  vi.mocked(fetchIdeaNeighborhoods).mockRejectedValue(new ApiError(404, 'Indisponível'));
  show();
  fillProposal();
  expect(await screen.findByText(/As sugestões estão indisponíveis/)).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Bairro de moradia'), { target: { value: 'Centro' } });
  fireEvent.click(screen.getByRole('button', { name: 'Enviar ideia' }));
  expect(await screen.findByText('Ideia registrada!')).toBeTruthy();
});

it('preserva o bairro e o restante do rascunho quando o envio falha', async () => {
  vi.mocked(createIdea).mockRejectedValue(new ApiError(400, 'Confira a proposta.'));
  show();
  fillProposal();
  fireEvent.change(screen.getByLabelText('Bairro de moradia'), { target: { value: 'Centro' } });
  fireEvent.click(screen.getByRole('button', { name: 'Enviar ideia' }));
  expect(await screen.findByText('Confira a proposta.')).toBeTruthy();
  expect((screen.getByLabelText('Bairro de moradia') as HTMLInputElement).value).toBe('Centro');
  expect((screen.getByLabelText('Título da ideia') as HTMLInputElement).value).toBe(payload.title);
});
