import { Equals } from 'class-validator';
import { ReservationStatus } from '../entities/reservation.entity';

export class CancelReservationDto {
  @Equals(ReservationStatus.CANCELLED)
  status: ReservationStatus.CANCELLED;
}
