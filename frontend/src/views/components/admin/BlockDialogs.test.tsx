import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import type { BlockInput, SpaceBlock } from '../../../models/space-block.model';
import { BlockCreateDialog, BlockRemoveDialog } from './BlockDialogs';

beforeAll(() => {
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.open = true;
  };
});
afterEach(cleanup);

const space = { id: 6, name: 'Espaço Multiuso' };
const input: BlockInput = { startAt: '2099-06-10T14:00', endAt: '2099-06-12T09:30', reason: 'maintenance', note: null };

function showCreate(conflicts: { pending: number; approved: number }, busy = false) {
  const onConfirm = vi.fn();
  render(
    <MemoryRouter>
      <BlockCreateDialog space={space} input={input} conflicts={conflicts} busy={busy} onConfirm={onConfirm} onCancel={vi.fn()} />
    </MemoryRouter>
  );
  return onConfirm;
}

describe('BlockCreateDialog', () => {
  it('avisa sobre reservas no período e leva até elas', () => {
    const onConfirm = showCreate({ approved: 2, pending: 1 });
    expect(screen.getByText(/2 reservas aprovadas neste período continuam registradas/)).toBeTruthy();
    expect(screen.getByText(/1 solicitação pendente neste período continua registrada/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Ver reservas deste espaço' }).getAttribute('href')).toBe(
      '/admin/reservas?espaco=6&status=all'
    );
    expect(screen.getByText(/De 10\/06\/2099 às 14:00 até 12\/06\/2099 às 09:30/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Bloquear mesmo assim' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('confirma de forma simples sem reservas no período', () => {
    showCreate({ approved: 0, pending: 0 });
    expect(screen.getByRole('button', { name: 'Bloquear' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Ver reservas deste espaço' })).toBeNull();
  });

  it('bloqueia os botões enquanto salva', () => {
    showCreate({ approved: 0, pending: 0 }, true);
    expect(screen.getByRole('button', { name: 'Salvando…' }).hasAttribute('disabled')).toBe(true);
  });
});

describe('BlockRemoveDialog', () => {
  it('pede confirmação para remover', () => {
    const block: SpaceBlock = { id: 4, spaceId: 6, ...input, createdAt: '', createdBy: null };
    const onConfirm = vi.fn();
    render(<BlockRemoveDialog block={block} busy={false} onConfirm={onConfirm} onCancel={vi.fn()} />);
    expect(screen.getByRole('heading', { name: 'Remover este bloqueio?' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Remover' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});
