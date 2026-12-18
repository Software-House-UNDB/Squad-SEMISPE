import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AdminSpace } from '../../../models/admin-space.model';
import { AdminSpaceForm } from './AdminSpaceForm';

afterEach(cleanup);

const existing: AdminSpace = {
  id: 3,
  name: 'Sala de Reunião 1',
  description: 'Sala com mesa.',
  location: 'Bloco A',
  capacity: 8,
  photoUrls: [],
  equipment: ['TV'],
  amenities: ['Ar-condicionado', 'Copa'],
  state: 'active',
  reservations: { total: 0, upcomingPending: 0, upcomingApproved: 0 },
};

describe('AdminSpaceForm', () => {
  it('cadastra com textos opcionais vazios enviados como null', async () => {
    const onSubmit = vi.fn().mockResolvedValue(true);
    render(<AdminSpaceForm initial={null} busy={false} onSubmit={onSubmit} onCancel={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('Nome'), { target: { value: '  Copa  ' } });
    fireEvent.change(screen.getByLabelText('Capacidade (pessoas)'), { target: { value: '4' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cadastrar espaço' }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit).toHaveBeenCalledWith({
      name: 'Copa',
      description: null,
      location: null,
      capacity: 4,
      photoUrls: [],
      equipment: [],
      amenities: [],
    });
  });

  it('não envia e mostra o erro quando a capacidade é inválida', async () => {
    const onSubmit = vi.fn();
    render(<AdminSpaceForm initial={null} busy={false} onSubmit={onSubmit} onCancel={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('Nome'), { target: { value: 'Copa' } });
    fireEvent.change(screen.getByLabelText('Capacidade (pessoas)'), { target: { value: '0' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cadastrar espaço' }));
    expect(await screen.findByText('A capacidade deve ser maior que zero.')).toBeTruthy();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('preenche a edição com os dados atuais e as comodidades padrão marcadas', () => {
    render(<AdminSpaceForm initial={existing} busy={false} onSubmit={vi.fn()} onCancel={vi.fn()} />);
    expect((screen.getByLabelText('Nome') as HTMLInputElement).value).toBe('Sala de Reunião 1');
    expect((screen.getByLabelText('Localização') as HTMLInputElement).value).toBe('Bloco A');
    expect((screen.getByRole('checkbox', { name: 'Ar-condicionado' }) as HTMLInputElement).checked).toBe(true);
    expect((screen.getByRole('checkbox', { name: 'Wi-Fi gratuito' }) as HTMLInputElement).checked).toBe(false);
    expect(screen.getByRole('button', { name: 'Remover Copa' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Salvar alterações' })).toBeTruthy();
  });
});
