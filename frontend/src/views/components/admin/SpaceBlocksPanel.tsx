import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, CalendarX2, Trash2, XCircle } from 'lucide-react';
import {
  BLOCK_REASONS,
  blockFormSchema,
  formatBlockPeriod,
  toBlockInput,
  type BlockFormData,
  type BlockReason,
  type SpaceBlock,
} from '../../../models/space-block.model';
import { useSpaceBlocksViewModel } from '../../../viewmodels/useSpaceBlocksViewModel';
import { spacesAdminError } from '../../../viewmodels/useAdminSpacesViewModel';
import { cn } from '../../../utils/cn';
import { fieldClass, primaryButtonClass, secondaryButtonClass } from '../ui/formStyles';
import { BlockCreateDialog, BlockRemoveDialog } from './BlockDialogs';

const EMPTY_FORM: BlockFormData = {
  wholeDay: false,
  startAt: '',
  endAt: '',
  startDate: '',
  endDate: '',
  reason: 'maintenance',
  note: '',
};

function Field({ id, label, error, children }: { id: string; label: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1.5 block text-xs font-bold">
        {label}
      </label>
      {children}
      {error && (
        <p id={`${id}-erro`} role="alert" className="mt-1 text-[11px] text-red-800">
          {error}
        </p>
      )}
    </div>
  );
}

function BlockForm({ busy, onSubmit }: { busy: boolean; onSubmit: (form: BlockFormData) => void }) {
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<BlockFormData>({ resolver: zodResolver(blockFormSchema), defaultValues: EMPTY_FORM });
  const wholeDay = useWatch({ control, name: 'wholeDay' });
  const input = (name: keyof BlockFormData, type: string, label: string) => (
    <Field id={`block-${name}`} label={label} error={errors[name]?.message}>
      <input
        id={`block-${name}`}
        type={type}
        {...register(name)}
        aria-invalid={errors[name] ? true : undefined}
        aria-describedby={errors[name] ? `block-${name}-erro` : undefined}
        className={cn(fieldClass, errors[name] && 'ring-red-700/50')}
      />
    </Field>
  );
  return (
    <form
      noValidate
      onSubmit={handleSubmit(onSubmit)}
      aria-labelledby="block-form-title"
      className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-semispe-blue-dark/10"
    >
      <h2 id="block-form-title" className="font-black">
        Novo bloqueio
      </h2>
      <p className="mt-1 text-xs text-semispe-blue-dark/65">Horário de São Luís (MA).</p>
      <fieldset disabled={busy} className="mt-5 grid gap-4 sm:grid-cols-2">
        <label className="flex items-center gap-2 text-sm font-bold sm:col-span-2">
          <input type="checkbox" className="h-4 w-4 accent-semispe-blue-dark" {...register('wholeDay')} />
          Dia inteiro
        </label>
        {wholeDay ? (
          <>
            {input('startDate', 'date', 'Primeiro dia')}
            {input('endDate', 'date', 'Último dia')}
          </>
        ) : (
          <>
            {input('startAt', 'datetime-local', 'Início')}
            {input('endAt', 'datetime-local', 'Fim')}
          </>
        )}
        <Field id="block-reason" label="Motivo" error={errors.reason?.message}>
          <select id="block-reason" {...register('reason')} className={fieldClass}>
            {(Object.entries(BLOCK_REASONS) as [BlockReason, string][]).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        <div className="sm:col-span-2">
          <Field id="block-note" label="Observação (opcional, só aparece no painel)" error={errors.note?.message}>
            <textarea
              id="block-note"
              rows={2}
              maxLength={500}
              {...register('note')}
              className={cn(fieldClass, 'resize-y')}
            />
          </Field>
        </div>
      </fieldset>
      <div className="mt-6 flex justify-end">
        <button type="submit" className={primaryButtonClass} disabled={busy}>
          <CalendarX2 className="h-4 w-4" aria-hidden="true" />
          {busy ? 'Conferindo…' : 'Revisar e bloquear'}
        </button>
      </div>
    </form>
  );
}

function BlockItem({ block, onRemove, busy }: { block: SpaceBlock; onRemove?: () => void; busy: boolean }) {
  const period = formatBlockPeriod(block.startAt, block.endAt);
  return (
    <li className="flex flex-wrap items-start justify-between gap-3 p-5">
      <div className="min-w-0">
        <p className="font-black">{period}</p>
        <p className="mt-1 text-sm">
          <span className="rounded-full bg-semispe-surface px-2.5 py-0.5 text-xs font-bold">
            {BLOCK_REASONS[block.reason]}
          </span>
          {block.note && <span className="ml-2 text-semispe-blue-dark/75">{block.note}</span>}
        </p>
        <p className="mt-1 text-xs text-semispe-blue-dark/60">
          Criado por {block.createdBy?.name ?? 'conta removida'}
        </p>
      </div>
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          disabled={busy}
          aria-label={`Remover bloqueio de ${period}`}
          className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold text-red-800 ring-1 ring-semispe-blue-dark/15 hover:bg-semispe-surface disabled:opacity-40"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          Remover
        </button>
      )}
    </li>
  );
}

/** Bloqueios de um espaço: lista, cadastro com aviso de reservas e remoção */
export function SpaceBlocksPanel({
  space,
  token,
  accountId,
  onSessionExpired,
  onBack,
}: {
  space: { id: number; name: string };
  token: string;
  accountId: number;
  onSessionExpired: () => void;
  onBack: () => void;
}) {
  const vm = useSpaceBlocksViewModel(space.id, token, accountId, onSessionExpired);
  const section = (title: string, items: SpaceBlock[], removable: boolean) => (
    <section aria-label={title} className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-semispe-blue-dark/10">
      <h3 className="border-b border-semispe-blue-dark/10 p-5 font-black">{title}</h3>
      {items.length ? (
        <ul className="divide-y divide-semispe-blue-dark/10">
          {items.map((block) => (
            <BlockItem
              key={block.id}
              block={block}
              busy={vm.isSaving}
              onRemove={removable ? () => vm.requestRemove(block) : undefined}
            />
          ))}
        </ul>
      ) : (
        <p className="p-5 text-sm text-semispe-blue-dark/65">Nada por aqui.</p>
      )}
    </section>
  );
  return (
    <div className="mt-7 grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
      <div className="xl:col-span-2">
        <button type="button" onClick={onBack} className={`${secondaryButtonClass} bg-white`}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Voltar aos espaços
        </button>
        <h2 className="mt-5 text-2xl font-black">Bloqueios de {space.name}</h2>
        <p className="mt-1 text-sm text-semispe-blue-dark/70">
          Durante um bloqueio o espaço não recebe solicitações de reserva. Na agenda pública o período aparece como
          indisponível, sem o motivo.
        </p>
      </div>
      <BlockForm
        key={vm.formKey}
        busy={vm.isSaving}
        onSubmit={(form) => void vm.review(toBlockInput(form))}
      />
      <div className="grid gap-6">
        {vm.blocks.isPending ? (
          <p role="status" className="rounded-2xl bg-white p-6 text-sm">
            Carregando bloqueios…
          </p>
        ) : vm.blocks.isError ? (
          <div role="alert" className="rounded-2xl bg-white p-6 text-sm">
            <p>{spacesAdminError(vm.blocks.error)}</p>
            <button className={`${secondaryButtonClass} mt-4`} onClick={() => void vm.blocks.refetch()}>
              Tentar novamente
            </button>
          </div>
        ) : !vm.blocks.data.length ? (
          <p className="rounded-2xl bg-white p-6 text-sm font-bold">Nenhum bloqueio cadastrado.</p>
        ) : (
          <>
            {section('Próximos e em andamento', vm.split.current, true)}
            {section('Encerrados', vm.split.ended, false)}
          </>
        )}
      </div>

      {vm.notice && (
        <div
          role={vm.notice.kind === 'error' ? 'alert' : 'status'}
          className={`fixed bottom-4 left-4 right-4 z-40 flex items-start gap-3 rounded-xl p-4 text-sm font-bold shadow-xl sm:left-auto sm:max-w-md ${vm.notice.kind === 'error' ? 'bg-red-50 text-red-800 ring-1 ring-red-100' : 'bg-green-50 text-green-800 ring-1 ring-green-100'}`}
        >
          <p>{vm.notice.message}</p>
          <button type="button" aria-label="Fechar aviso" onClick={vm.clearNotice} className="shrink-0 rounded-md p-1">
            <XCircle className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}
      {vm.pendingCreate && (
        <BlockCreateDialog
          space={space}
          input={vm.pendingCreate.input}
          conflicts={vm.pendingCreate.conflicts}
          busy={vm.isSaving}
          onConfirm={() => void vm.confirmCreate()}
          onCancel={vm.cancelCreate}
        />
      )}
      {vm.pendingRemove && (
        <BlockRemoveDialog
          block={vm.pendingRemove}
          busy={vm.isSaving}
          onConfirm={() => void vm.confirmRemove()}
          onCancel={vm.cancelRemove}
        />
      )}
    </div>
  );
}
