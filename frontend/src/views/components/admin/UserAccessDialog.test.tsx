import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { AdminUser } from '../../../models/admin-user.model';
import { UserAccessDialog } from './UserAccessDialog';

beforeAll(() => {
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.open = true;
  };
});
afterEach(cleanup);

const maria: AdminUser = {
  id: 2,
  name: 'Maria Silva',
  email: 'maria@example.com',
  phone: null,
  institution: null,
  cpf: null,
  cnpj: null,
  role: 'user',
  deactivatedAt: null,
  createdAt: '2026-01-01T12:00:00.000Z',
};

describe('UserAccessDialog', () => {
  it('explica as consequências de desativar', () => {
    const onConfirm = vi.fn();
    render(<UserAccessDialog action="deactivate" user={maria} busy={false} onConfirm={onConfirm} onCancel={vi.fn()} />);
    expect(
      screen.getByText(
        'O login será bloqueado e as sessões abertas serão encerradas. Reservas e ideias continuam registradas.'
      )
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Desativar conta' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('explica o acesso total ao promover', () => {
    render(<UserAccessDialog action="promote" user={maria} busy={false} onConfirm={vi.fn()} onCancel={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Promover a administrador' })).toBeTruthy();
    expect(screen.getByText(/acesso total ao painel/)).toBeTruthy();
  });

  it('confirma o rebaixamento', () => {
    render(
      <UserAccessDialog action="demote" user={{ ...maria, role: 'admin' }} busy={false} onConfirm={vi.fn()} onCancel={vi.fn()} />
    );
    expect(screen.getByRole('button', { name: 'Tornar usuário comum' })).toBeTruthy();
  });

  it('bloqueia os botões enquanto salva', () => {
    render(<UserAccessDialog action="reactivate" user={maria} busy onConfirm={vi.fn()} onCancel={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Salvando…' }).hasAttribute('disabled')).toBe(true);
    expect(screen.getByRole('button', { name: 'Voltar' }).hasAttribute('disabled')).toBe(true);
  });
});
