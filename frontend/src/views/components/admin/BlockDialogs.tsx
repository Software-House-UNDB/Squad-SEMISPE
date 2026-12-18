import { useEffect, useRef, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import {
  BLOCK_REASONS,
  formatBlockPeriod,
  type BlockConflicts,
  type BlockInput,
  type SpaceBlock,
} from '../../../models/space-block.model';
import { cn } from '../../../utils/cn';
import { primaryButtonClass, secondaryButtonClass } from '../ui/formStyles';

function ConfirmDialog({
  id,
  title,
  busy,
  confirmLabel,
  danger = false,
  onConfirm,
  onCancel,
  children,
}: {
  id: string;
  title: string;
  busy: boolean;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <dialog
      ref={dialog}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onCancel();
      }}
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-description`}
      className="m-auto max-h-[calc(100svh-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-2xl bg-white p-6 text-semispe-blue-dark shadow-2xl backdrop:bg-semispe-blue-dark/60"
    >
      <h2 id={`${id}-title`} className="text-2xl font-black">
        {title}
      </h2>
      <div id={`${id}-description`} className="mt-3 text-sm leading-relaxed">
        {children}
      </div>
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <button className={secondaryButtonClass} type="button" onClick={onCancel} disabled={busy}>
          Voltar
        </button>
        <button
          className={cn(primaryButtonClass, danger && 'bg-red-800 hover:bg-red-900 hover:text-white')}
          type="button"
          onClick={onConfirm}
          disabled={busy}
        >
          {busy ? 'Salvando…' : confirmLabel}
        </button>
      </div>
    </dialog>
  );
}

/** Confirmação do bloqueio, com aviso das reservas que caem no período */
export function BlockCreateDialog({
  space,
  input,
  conflicts,
  busy,
  onConfirm,
  onCancel,
}: {
  space: { id: number; name: string };
  input: BlockInput;
  conflicts: BlockConflicts;
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { approved, pending } = conflicts;
  const hasReservations = approved + pending > 0;
  return (
    <ConfirmDialog
      id="block-create"
      title={`Bloquear ${space.name}?`}
      busy={busy}
      confirmLabel={hasReservations ? 'Bloquear mesmo assim' : 'Bloquear'}
      onConfirm={onConfirm}
      onCancel={onCancel}
    >
      <p>
        <strong>{formatBlockPeriod(input.startAt, input.endAt)}</strong> · {BLOCK_REASONS[input.reason]}. Nesse
        período o espaço não recebe novas solicitações de reserva.
      </p>
      {hasReservations && (
        <div className="mt-4 rounded-xl bg-semispe-yellow-soft p-4">
          <ul className="space-y-1.5">
            {approved > 0 && (
              <li>
                {approved === 1
                  ? '1 reserva aprovada neste período continua registrada.'
                  : `${approved} reservas aprovadas neste período continuam registradas.`}
              </li>
            )}
            {pending > 0 && (
              <li>
                {pending === 1
                  ? '1 solicitação pendente neste período continua registrada.'
                  : `${pending} solicitações pendentes neste período continuam registradas.`}
              </li>
            )}
          </ul>
          <p className="mt-2">Se necessário, cancele ou rejeite essas reservas em Reservas.</p>
          <Link
            to={`/admin/reservas?espaco=${space.id}&status=all`}
            className="mt-3 inline-flex items-center gap-1 font-bold underline underline-offset-2"
          >
            Ver reservas deste espaço
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      )}
    </ConfirmDialog>
  );
}

export function BlockRemoveDialog({
  block,
  busy,
  onConfirm,
  onCancel,
}: {
  block: SpaceBlock;
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <ConfirmDialog
      id="block-remove"
      title="Remover este bloqueio?"
      busy={busy}
      confirmLabel="Remover"
      danger
      onConfirm={onConfirm}
      onCancel={onCancel}
    >
      <p>
        <strong>{formatBlockPeriod(block.startAt, block.endAt)}</strong> · {BLOCK_REASONS[block.reason]}. O período
        volta a aceitar solicitações de reserva.
      </p>
    </ConfirmDialog>
  );
}
