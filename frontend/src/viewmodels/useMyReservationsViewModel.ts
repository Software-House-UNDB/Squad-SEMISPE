import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '../services/api';
import {
  cancelMyReservation,
  downloadMyReservationAttachment,
  fetchMyReservation,
  fetchMyReservations,
} from '../services/my-reservations.service';
import type { ReservationAttachment, ReservationStatus } from '../models/admin-reservation.model';

export const myReservationsQueryKey = ['my-reservations'] as const;
export function useMyReservationsViewModel(accountId: number, token: string, onExpired: () => void) {
  const client = useQueryClient();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<ReservationStatus | 'all'>('all');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [cancelId, setCancelId] = useState<number | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);
  const [notice, setNotice] = useState<{ error: boolean; message: string } | null>(null);
  const cancelling = useRef(false);
  const downloadController = useRef<AbortController | null>(null);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      downloadController.current?.abort();
    };
  }, []);
  const key = [...myReservationsQueryKey, accountId, token];
  const check = async <T>(request: Promise<T>): Promise<T> => {
    try {
      return await request;
    } catch (error) {
      if (error instanceof ApiError && error.status === 401 && alive.current) onExpired();
      throw error;
    }
  };
  const retry = (count: number, error: Error) =>
    !(error instanceof ApiError && error.status < 500) && count < 1;
  const list = useQuery({
    queryKey: [...key, 'list', page, status],
    queryFn: ({ signal }) => check(fetchMyReservations(page, status, token, signal)),
    gcTime: 0,
    staleTime: 0,
    refetchInterval: 30_000,
    retry,
  });
  const detail = useQuery({
    queryKey: [...key, 'detail', selectedId],
    queryFn: ({ signal }) => check(fetchMyReservation(selectedId!, token, signal)),
    enabled: selectedId !== null,
    gcTime: 0,
    staleTime: 0,
    refetchInterval: 30_000,
    retry,
  });
  const refresh = () => client.invalidateQueries({ queryKey: key });
  const changeStatus = (value: ReservationStatus | 'all') => {
    setStatus(value);
    setPage(1);
    setSelectedId(null);
    setCancelId(null);
    setNotice(null);
  };
  const changePage = (value: number) => {
    setPage(value);
    setSelectedId(null);
    setCancelId(null);
    setNotice(null);
  };
  const confirmCancel = async () => {
    if (cancelId === null || cancelling.current) return;
    cancelling.current = true;
    setIsCancelling(true);
    setNotice(null);
    try {
      await check(cancelMyReservation(cancelId, token));
      if (!alive.current) return;
      setNotice({ error: false, message: 'Reserva cancelada com sucesso.' });
      setCancelId(null);
      if (page > 1) {
        setPage(1);
        setSelectedId(null);
      }
    } catch (error) {
      if (!alive.current) return;
      setNotice({
        error: true,
        message:
          error instanceof ApiError && error.status < 500
            ? error.message
            : 'Não foi possível confirmar o cancelamento. Atualize a lista para conferir o status antes de tentar novamente.',
      });
      setCancelId(null);
    } finally {
      if (alive.current) {
        await Promise.all([
          refresh(),
          client.invalidateQueries({ queryKey: ['schedule'] }),
          client.invalidateQueries({ queryKey: ['admin-reservations'] }),
        ]);
        setIsCancelling(false);
      }
      cancelling.current = false;
    }
  };
  const download = async (attachment: ReservationAttachment) => {
    if (selectedId === null || downloadController.current) return;
    const controller = new AbortController();
    downloadController.current = controller;
    setDownloadingId(attachment.id);
    try {
      const blob = await check(
        downloadMyReservationAttachment(selectedId, attachment.id, token, controller.signal),
      );
      if (!alive.current || controller.signal.aborted) return;
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = attachment.originalName.replaceAll('/', '_').replaceAll('\\', '_');
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      if (alive.current && !controller.signal.aborted)
        setNotice({
          error: true,
          message:
            error instanceof ApiError && error.status < 500
              ? error.message
              : 'Não foi possível baixar o documento.',
        });
    } finally {
      downloadController.current = null;
      if (alive.current) setDownloadingId(null);
    }
  };
  return {
    list,
    detail,
    page,
    status,
    selectedId,
    cancelId,
    isCancelling,
    downloadingId,
    notice,
    changePage,
    changeStatus,
    select: (id: number) => setSelectedId((previous) => (previous === id ? null : id)),
    askCancel: (id: number) => {
      setCancelId(id);
      setNotice(null);
    },
    dismissCancel: () => setCancelId(null),
    confirmCancel,
    refresh,
    download,
  };
}
