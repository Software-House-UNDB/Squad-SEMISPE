import type { ReservationRequest } from './reservation.model';
import type { Space } from './space.model';
import type { ReservationStatus, ReservationAttachment } from './admin-reservation.model';

export interface MyReservation extends ReservationRequest {
  id: number;
  space: Space;
  status: ReservationStatus;
  reviewNote: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
  canCancel: boolean;
}
export interface MyReservationDetail extends MyReservation {
  attachments: ReservationAttachment[];
}
export interface MyReservationPage {
  items: MyReservation[];
  total: number;
  page: number;
  limit: number;
}
