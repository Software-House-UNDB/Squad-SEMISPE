import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import type { AdminSpace, SpaceAction } from '../../../models/admin-space.model';
import { primaryButtonClass, secondaryButtonClass } from '../ui/formStyles';

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/** Confirmação de ativar, desativar ou excluir um espaço */
export function SpaceActionDialog({
  action,
  space,
  busy,
  onConfirm,
  onCancel,
}: {
  action: SpaceAction;
  space: AdminSpace;
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  const { upcomingApproved, upcomingPending } = space.reservations;
  const hasUpcoming = action === 'deactivate' && upcomingApproved + upcomingPending > 0;
  const title =
    action === 'delete'
      ? `Excluir ${space.name}?`
      : action === 'activate'
        ? `Ativar ${space.name}?`
        : `Desativar ${space.name}?`;
  const confirmLabel =
    action === 'delete' ? 'Excluir' : action === 'activate' ? 'Ativar' : hasUpcoming ? 'Desativar mesmo assim' : 'Desativar';
  return (
    <dialog
      ref={dialog}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onCancel();
      }}
      aria-labelledby="space-action-title"
      aria-describedby="space-action-description"
      className="m-auto max-h-[calc(100svh-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-2xl bg-white p-6 text-semispe-blue-dark shadow-2xl backdrop:bg-semispe-blue-dark/60"
    >
      <h2 id="space-action-title" className="text-2xl font-black">
        {title}
      </h2>
      <p id="space-action-description" className="mt-3 text-sm leading-relaxed">
        {action === 'delete'
          ? 'O espaço será removido do catálogo. Esta ação não pode ser desfeita.'
          : action === 'activate'
            ? 'O espaço voltará a aparecer no site e a receber solicitações de reserva.'
            : 'O espaço deixará de aparecer no site e de receber solicitações de reserva.'}
      </p>
      {hasUpcoming && (
        <div className="mt-4 rounded-xl bg-semispe-yellow-soft p-4 text-sm leading-relaxed">
          <ul className="space-y-1.5">
            {upcomingApproved > 0 && (
              <li>
                {plural(upcomingApproved, 'reserva aprovada', 'reservas aprovadas')} a partir de hoje{' '}
                {upcomingApproved === 1 ? 'continua valendo' : 'continuam valendo'}.
              </li>
            )}
            {upcomingPending > 0 && (
              <li>
                {plural(upcomingPending, 'solicitação pendente', 'solicitações pendentes')}{' '}
                {upcomingPending === 1
                  ? 'fica aguardando e só poderá ser aprovada'
                  : 'ficam aguardando e só poderão ser aprovadas'}{' '}
                se o espaço for reativado.
              </li>
            )}
          </ul>
          <Link
            to={`/admin/reservas?espaco=${space.id}&status=all`}
            className="mt-3 inline-flex items-center gap-1 font-bold underline underline-offset-2"
          >
            Ver reservas deste espaço
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      )}
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <button className={secondaryButtonClass} type="button" onClick={onCancel} disabled={busy}>
          Voltar
        </button>
        <button
          className={`${primaryButtonClass} ${action === 'delete' ? 'bg-red-800 hover:bg-red-900 hover:text-white' : ''}`}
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
