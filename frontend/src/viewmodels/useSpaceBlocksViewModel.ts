import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { splitBlocks, type BlockConflicts, type BlockInput, type SpaceBlock } from '../models/space-block.model';
import { ApiError } from '../services/api';
import {
  createSpaceBlock,
  deleteSpaceBlock,
  fetchBlockConflicts,
  fetchSpaceBlocks,
} from '../services/space-blocks.service';
import { localParkTime } from '../utils/reservationSchedule';
import { minutesToTime } from '../utils/formatters';
import { adminQueryKey } from './useAdminReservationsViewModel';
import { spacesAdminError } from './useAdminSpacesViewModel';

const retry = (count: number, error: Error) => !(error instanceof ApiError && error.status < 500) && count < 1;

/** Agora no horário do Parque, no formato dos bloqueios (YYYY-MM-DDTHH:mm) */
function parkNow(): string {
  const { today, nowMinutes } = localParkTime();
  return `${today}T${minutesToTime(nowMinutes)}`;
}

export function useSpaceBlocksViewModel(
  spaceId: number,
  token: string,
  accountId: number,
  onSessionExpired: () => void
) {
  const client = useQueryClient();
  const [pendingCreate, setPendingCreate] = useState<{ input: BlockInput; conflicts: BlockConflicts } | null>(null);
  const [pendingRemove, setPendingRemove] = useState<SpaceBlock | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const saving = useRef(false);
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);
  const [formKey, setFormKey] = useState(0);
  // Sob adminQueryKey: o logout do painel descarta estas respostas.
  const key = [...adminQueryKey, accountId, 'space-blocks', spaceId];
  const blocks = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => fetchSpaceBlocks(spaceId, token, signal),
    retry,
  });

  const unauthorized = blocks.error instanceof ApiError && blocks.error.status === 401;
  useEffect(() => {
    if (unauthorized) onSessionExpired();
  }, [unauthorized, onSessionExpired]);

  const refresh = () =>
    Promise.all([
      client.invalidateQueries({ queryKey: key }),
      // A agenda pública e o formulário de reserva dependem dos bloqueios.
      client.invalidateQueries({ queryKey: ['schedule'] }),
    ]);

  /** Executa com proteção contra duplo clique; devolve se deu certo */
  const run = async (operation: () => Promise<unknown>, success?: string): Promise<boolean> => {
    saving.current = true;
    setIsSaving(true);
    setNotice(null);
    try {
      await operation();
      if (success) setNotice({ kind: 'success', message: success });
      return true;
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        onSessionExpired();
        return false;
      }
      setNotice({ kind: 'error', message: spacesAdminError(error) });
      return false;
    } finally {
      saving.current = false;
      setIsSaving(false);
    }
  };

  const review = async (input: BlockInput) => {
    if (saving.current) return;
    let conflicts: BlockConflicts | null = null;
    await run(async () => {
      conflicts = await fetchBlockConflicts(spaceId, input, token);
    });
    if (conflicts) setPendingCreate({ input, conflicts });
  };

  const confirmCreate = async () => {
    if (saving.current || !pendingCreate) return;
    const created = await run(() => createSpaceBlock(spaceId, pendingCreate.input, token), 'Bloqueio criado.');
    setPendingCreate(null);
    if (created) setFormKey((value) => value + 1);
    await refresh();
  };

  const confirmRemove = async () => {
    if (saving.current || !pendingRemove) return;
    await run(() => deleteSpaceBlock(spaceId, pendingRemove.id, token), 'Bloqueio removido.');
    setPendingRemove(null);
    await refresh();
  };

  return {
    blocks,
    split: splitBlocks(blocks.data ?? [], parkNow()),
    review,
    pendingCreate,
    confirmCreate,
    cancelCreate: () => {
      if (!saving.current) setPendingCreate(null);
    },
    pendingRemove,
    requestRemove: (block: SpaceBlock) => {
      if (saving.current) return;
      setNotice(null);
      setPendingRemove(block);
    },
    confirmRemove,
    cancelRemove: () => {
      if (!saving.current) setPendingRemove(null);
    },
    isSaving,
    notice,
    clearNotice: () => setNotice(null),
    formKey,
  };
}
