import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import type { AdminSpace, SpaceAction } from '../../../models/admin-space.model';
import { SpaceActionDialog } from './SpaceActionDialog';

beforeAll(() => {
  // O jsdom não implementa showModal; abrir o dialog basta para o teste.
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.open = true;
  };
});
afterEach(cleanup);

const space = (upcomingPending: number, upcomingApproved: number): AdminSpace => ({
  id: 6,
  name: 'Espaço Multiuso',
  description: null,
  location: null,
  capacity: 200,
  photoUrls: [],
  equipment: [],
  amenities: [],
  state: 'active',
  reservations: { total: upcomingPending + upcomingApproved, upcomingPending, upcomingApproved },
});

function show(action: SpaceAction, target: AdminSpace, busy = false) {
  const onConfirm = vi.fn();
  const onCancel = vi.fn();
  render(
    <MemoryRouter>
      <SpaceActionDialog action={action} space={target} busy={busy} onConfirm={onConfirm} onCancel={onCancel} />
    </MemoryRouter>
  );
  return { onConfirm, onCancel };
}

describe('SpaceActionDialog', () => {
  it('avisa sobre reservas futuras antes de desativar e leva às reservas do espaço', () => {
    const { onConfirm } = show('deactivate', space(2, 3));
    expect(screen.getByText(/3 reservas aprovadas a partir de hoje continuam valendo/)).toBeTruthy();
    expect(
      screen.getByText(/2 solicitações pendentes ficam aguardando e só poderão ser aprovadas se o espaço for reativado/)
    ).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Ver reservas deste espaço' }).getAttribute('href')).toBe(
      '/admin/reservas?espaco=6&status=all'
    );
    fireEvent.click(screen.getByRole('button', { name: 'Desativar mesmo assim' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('usa o singular para uma reserva', () => {
    show('deactivate', space(1, 1));
    expect(screen.getByText(/1 reserva aprovada a partir de hoje continua valendo/)).toBeTruthy();
    expect(screen.getByText(/1 solicitação pendente fica aguardando e só poderá ser aprovada/)).toBeTruthy();
  });

  it('confirma a desativação de forma simples quando não há reservas futuras', () => {
    show('deactivate', space(0, 0));
    expect(screen.getByRole('button', { name: 'Desativar' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Ver reservas deste espaço' })).toBeNull();
  });

  it('confirma a ativação', () => {
    const { onConfirm } = show('activate', { ...space(0, 0), state: 'inactive' });
    fireEvent.click(screen.getByRole('button', { name: 'Ativar' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('alerta que a exclusão não pode ser desfeita', () => {
    const { onConfirm, onCancel } = show('delete', space(0, 0));
    expect(screen.getByText(/Esta ação não pode ser desfeita\./)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Voltar' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Excluir' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('bloqueia os botões enquanto salva', () => {
    show('delete', space(0, 0), true);
    expect(screen.getByRole('button', { name: 'Salvando…' }).hasAttribute('disabled')).toBe(true);
    expect(screen.getByRole('button', { name: 'Voltar' }).hasAttribute('disabled')).toBe(true);
  });
});
