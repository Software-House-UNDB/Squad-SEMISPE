import { useEffect, useRef, type ReactNode } from 'react';
import { cn } from '../../../utils/cn';
import { primaryButtonClass, secondaryButtonClass } from '../ui/formStyles';

/** Confirmação em <dialog> no padrão do painel; Esc cancela quando não está salvando */
export function ConfirmDialog({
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
