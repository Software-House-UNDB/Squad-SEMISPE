import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { EventosPage } from './EventosPage';
import { EventoPage } from './EventoPage';
import { EVENT_CATALOG } from '../../data/events';
import {
  fetchEvents,
  fetchEventSummary,
  fetchEvent,
} from '../../services/events.service';
import { ApiError } from '../../services/api';
import { MAIN_NAV_ITEMS } from '../../models/navigation.model';
import { SiteRouter } from '../components/SiteRouter';

vi.mock('../../services/events.service', async (original) => ({
  ...(await original<typeof import('../../services/events.service')>()),
  fetchEvents: vi.fn(),
  fetchEventSummary: vi.fn(),
  fetchEvent: vi.fn(),
}));
let client: QueryClient;
beforeEach(() => {
  vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({ matches: true }));
  vi.mocked(fetchEvents).mockImplementation(async (filters, page) => {
    const items = EVENT_CATALOG.filter(
      (event) =>
        (filters.category === 'all' || event.category === filters.category) &&
        filters.period !== 'upcoming' &&
        event.title.toLowerCase().includes(filters.search.toLowerCase()),
    );
    return { items, total: items.length, page, limit: 12 };
  });
  vi.mocked(fetchEventSummary).mockResolvedValue({
    all: 5,
    upcoming: 0,
    past: 5,
  });
  vi.mocked(fetchEvent).mockImplementation(async (slug) => {
    const event = EVENT_CATALOG.find((item) => item.id === slug);
    if (!event) throw new ApiError(404, 'Evento não encontrado');
    return event;
  });
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  client = new QueryClient();
});
afterEach(() => {
  cleanup();
  client.clear();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  window.history.replaceState(null, '', '/');
});

it('preserva as rotas e filtros no Pages ao explorar e abrir detalhes', async () => {
  vi.stubEnv('BASE_URL', '/Squad-SEMISPE/');
  window.history.replaceState(
    null,
    '',
    '/Squad-SEMISPE/#/eventos?categoria=Hackathon',
  );
  render(
    <QueryClientProvider client={client}>
      <SiteRouter>
        <Routes>
          <Route path="/eventos" element={<EventosPage />} />
          <Route path="/eventos/:eventId" element={<EventoPage />} />
        </Routes>
      </SiteRouter>
    </QueryClientProvider>,
  );
  const details = await screen.findByRole('link', {
    name: 'Ver detalhes de Hackathon do Mercado',
  });
  const agenda = document.getElementById('agenda-eventos')!;
  agenda.scrollIntoView = vi.fn();
  fireEvent.click(screen.getByRole('button', { name: 'Explorar eventos' }));
  expect(agenda.scrollIntoView).toHaveBeenCalled();
  expect(window.location.hash).toBe('#/eventos?categoria=Hackathon');
  fireEvent.click(details);
  await screen.findByRole('heading', {
    name: 'Hackathon do Mercado',
    level: 1,
  });
  expect(window.location.hash).toBe(
    '#/eventos/evento-hackathon-mercado?categoria=Hackathon',
  );
});
function setup(url = '/eventos') {
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route path="/eventos" element={<EventosPage />} />
          <Route path="/eventos/:eventId" element={<EventoPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
it('lista os cinco eventos existentes e o menu aponta para a página', async () => {
  setup();
  await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(5));
  expect(MAIN_NAV_ITEMS.find((item) => item.id === 'eventos')?.href).toBe(
    '/eventos',
  );
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Eventos');
});
it('combina busca e categoria, informa vazio e limpa os filtros', async () => {
  setup();
  fireEvent.change(screen.getByRole('searchbox'), {
    target: { value: 'cidades' },
  });
  await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(1));
  fireEvent.change(screen.getByLabelText('Categoria'), {
    target: { value: 'Curso' },
  });
  expect(
    await screen.findByRole('heading', { name: 'Nenhum evento encontrado' }),
  ).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Limpar filtros' }));
  await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(5));
});
it('informa ausência de próximos eventos sem inventar novas datas', async () => {
  setup();
  fireEvent.click(screen.getByRole('button', { name: /Próximos eventos/ }));
  expect(
    await screen.findByRole('heading', { name: 'Novos encontros vêm por aí' }),
  ).toBeTruthy();
  expect(screen.queryAllByRole('article')).toHaveLength(0);
});
it('abre detalhes e preserva filtros ao voltar para a listagem', async () => {
  setup('/eventos?categoria=Hackathon');
  fireEvent.click(
    await screen.findByRole('link', {
      name: 'Ver detalhes de Hackathon do Mercado',
    }),
  );
  await waitFor(() =>
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
      'Hackathon do Mercado',
    ),
  );
  expect(screen.getByRole('heading', { name: 'Programação' })).toBeTruthy();
  expect(screen.getByRole('heading', { name: 'Palestrantes' })).toBeTruthy();
  expect(
    screen.getByRole('heading', { name: 'Inscrições encerradas' }),
  ).toBeTruthy();
  expect(screen.queryByRole('link', { name: /Abrir formulário/ })).toBeNull();
  fireEvent.click(screen.getByRole('link', { name: 'Voltar para eventos' }));
  expect(screen.getByLabelText('Categoria')).toHaveProperty(
    'value',
    'Hackathon',
  );
  await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(1));
});
it('abre detalhe diretamente e trata id inexistente', async () => {
  setup('/eventos/inexistente');
  expect(
    await screen.findByRole('heading', { name: 'Evento não encontrado' }),
  ).toBeTruthy();
  fireEvent.click(screen.getByRole('link', { name: 'Voltar para eventos' }));
  await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(5));
});
it('mostra falha da API e permite tentar novamente sem apresentar eventos locais', async () => {
  vi.mocked(fetchEvents).mockRejectedValueOnce(
    new ApiError(400, 'Falha de teste'),
  );
  setup();
  expect(
    await screen.findByRole('heading', {
      name: 'Não foi possível carregar os eventos',
    }),
  ).toBeTruthy();
  expect(screen.queryAllByRole('article')).toHaveLength(0);
  fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
  await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(5));
});
it('alterna entre visualização em lista e grade pelos botões de ícone', async () => {
  setup();
  await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(5));
  const listBtn = screen.getByRole('button', { name: 'Visualização em lista' });
  const gridBtn = screen.getByRole('button', { name: 'Visualização em grade' });
  expect(listBtn.getAttribute('aria-pressed')).toBe('true');
  expect(gridBtn.getAttribute('aria-pressed')).toBe('false');
  fireEvent.click(gridBtn);
  expect(listBtn.getAttribute('aria-pressed')).toBe('false');
  expect(gridBtn.getAttribute('aria-pressed')).toBe('true');
  expect(screen.getAllByRole('article')).toHaveLength(5);
});
