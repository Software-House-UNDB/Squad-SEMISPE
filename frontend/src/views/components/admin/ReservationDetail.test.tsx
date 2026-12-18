import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { AdminReservationDetail, ReservationStatus } from '../../../models/admin-reservation.model';
import { ReservationDetail } from './ReservationDetail';

afterEach(cleanup);
const reservation: AdminReservationDetail = {
  id: 71, userId: 21, status: 'approved', spaceId: 47,
  space: { id: 47, name: 'Sala de Reunião', capacity: 8, description: null, equipment: [], photoUrls: [], location: null, amenities: [], state: 'active' },
  date: '2099-06-10', startTime: '09:00', endTime: '10:00', participants: 5,
  eventType: 'Reunião', subject: 'Planejamento', equipment: [], needsItSupport: false, consent: true,
  requester: { name: 'Maria Silva', email: 'maria@example.test', phone: '98999999999', type: 'pessoa-fisica', document: '52998224725', institution: null },
  attachments: [], reviewNote: 'Aprovado', reviewedAt: '2026-11-28T12:00:00Z', reviewedBy: 1,
  createdAt: '2026-11-27T12:00:00Z', updatedAt: '2026-11-28T12:00:00Z',
};
function setup(status: ReservationStatus, busy = false) {
  const onDecision = vi.fn();
  render(<ReservationDetail reservation={{ ...reservation, status }} onClose={vi.fn()} onDecision={onDecision}
    onDownload={vi.fn()} downloadingId={null} busy={busy} refreshing={false} />);
  return onDecision;
}
it('oferece cancelamento de aprovada e abre a decisão sem gravar diretamente', () => {
  const decide = setup('approved');
  fireEvent.click(screen.getByRole('button', { name: 'Cancelar reserva' }));
  expect(decide).toHaveBeenCalledWith('cancelled');
  expect(screen.queryByRole('button', { name: 'Aprovar reserva' })).toBeNull();
});
it.each(['pending', 'rejected', 'cancelled'] as const)('não oferece cancelar uma %s', (status) => {
  setup(status);
  expect(screen.queryByRole('button', { name: 'Cancelar reserva' })).toBeNull();
});
it('bloqueia cancelamento enquanto outra gravação está em andamento', () => {
  const decide = setup('approved', true);
  fireEvent.click(screen.getByRole('button', { name: 'Cancelar reserva' }));
  expect(decide).not.toHaveBeenCalled();
});
