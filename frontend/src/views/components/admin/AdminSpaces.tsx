import { Building2, CalendarX2, MapPin, Pencil, Plus, Power, RefreshCw, Trash2, Users, XCircle } from 'lucide-react';
import { canDelete, type AdminSpace } from '../../../models/admin-space.model';
import { spacesAdminError, useAdminSpacesViewModel } from '../../../viewmodels/useAdminSpacesViewModel';
import { primaryButtonClass, secondaryButtonClass } from '../ui/formStyles';
import { AdminSpaceForm } from './AdminSpaceForm';
import { SpaceActionDialog } from './SpaceActionDialog';
import { SpaceBlocksPanel } from './SpaceBlocksPanel';

const actionClass =
  'inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold ring-1 ring-semispe-blue-dark/15 transition-colors hover:bg-semispe-surface disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent focus:outline-none focus-visible:ring-2 focus-visible:ring-semispe-blue-dark';

function StateBadge({ space }: { space: AdminSpace }) {
  const active = space.state === 'active';
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${active ? 'bg-green-50 text-green-800' : 'bg-semispe-surface text-semispe-blue-dark/70'}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
      {active ? 'Ativo' : 'Inativo'}
    </span>
  );
}

function upcomingText({ upcomingApproved, upcomingPending }: AdminSpace['reservations']): string {
  if (!upcomingApproved && !upcomingPending) return 'Sem reservas futuras';
  return [
    upcomingApproved && `${upcomingApproved} aprovada${upcomingApproved === 1 ? '' : 's'}`,
    upcomingPending && `${upcomingPending} pendente${upcomingPending === 1 ? '' : 's'}`,
  ]
    .filter(Boolean)
    .join(' · ');
}

export function AdminSpaces({
  token,
  accountId,
  onSessionExpired,
}: {
  token: string;
  accountId: number;
  onSessionExpired: () => void;
}) {
  const vm = useAdminSpacesViewModel(token, accountId, onSessionExpired);
  const formOpen = vm.editing !== null || vm.blocksFor !== null;
  return (
    <div className="mx-auto max-w-[1440px]">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-black uppercase tracking-[0.2em] text-semispe-blue-dark/55">
            Administração / Espaços
          </p>
          <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">Espaços do Parque</h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-semispe-blue-dark/70">
            Cadastre e atualize as salas, controle quais recebem solicitações de reserva e mantenha o catálogo do site
            em dia.
          </p>
        </div>
        {!formOpen && (
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              className={`${secondaryButtonClass} bg-white`}
              onClick={() => void vm.refresh()}
              disabled={vm.spaces.isFetching || vm.isSaving}
            >
              <RefreshCw className={`h-4 w-4 ${vm.spaces.isFetching ? 'animate-spin' : ''}`} aria-hidden="true" />
              Atualizar
            </button>
            <button type="button" className={primaryButtonClass} onClick={vm.openNew} disabled={vm.isSaving}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Novo espaço
            </button>
          </div>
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

      {vm.blocksFor ? (
        <SpaceBlocksPanel
          key={vm.blocksFor.id}
          space={vm.blocksFor}
          token={token}
          accountId={accountId}
          onSessionExpired={onSessionExpired}
          onBack={vm.closeBlocks}
        />
      ) : vm.editing ? (
        <div className="mt-7 max-w-3xl">
          <AdminSpaceForm
            key={vm.editing === 'new' ? 'new' : vm.editing!.id}
            initial={vm.editing === 'new' ? null : vm.editing}
            busy={vm.isSaving}
            onSubmit={vm.save}
            onCancel={vm.closeForm}
          />
        </div>
      ) : (
        <section
          aria-labelledby="spaces-list-title"
          className="mt-7 overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-semispe-blue-dark/10"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-semispe-blue-dark/10 p-5">
            <h2 id="spaces-list-title" className="font-black">
              Espaços cadastrados
            </h2>
            <span className="text-xs text-semispe-blue-dark/60">
              {vm.spaces.isFetching
                ? 'Atualizando…'
                : `${vm.spaces.data?.length ?? 0} ${vm.spaces.data?.length === 1 ? 'espaço' : 'espaços'}`}
            </span>
          </div>
          {vm.spaces.isPending ? (
            <p role="status" className="p-8 text-center text-sm">
              Carregando espaços…
            </p>
          ) : vm.spaces.isError ? (
            <div role="alert" className="p-6 text-sm">
              <p>{spacesAdminError(vm.spaces.error)}</p>
              <button className={`${secondaryButtonClass} mt-4`} onClick={() => void vm.spaces.refetch()}>
                Tentar novamente
              </button>
            </div>
          ) : !vm.spaces.data.length ? (
            <div className="p-8 text-center text-sm">
              <Building2 className="mx-auto h-8 w-8 text-semispe-blue-dark/40" aria-hidden="true" />
              <p className="mt-3 font-bold">Nenhum espaço cadastrado.</p>
              <p className="mt-1 text-semispe-blue-dark/65">Use “Novo espaço” para começar o catálogo.</p>
            </div>
          ) : (
            <ul className="divide-y divide-semispe-blue-dark/10">
              {vm.spaces.data.map((space) => {
                const deletable = canDelete(space);
                const active = space.state === 'active';
                return (
                  <li
                    key={space.id}
                    className="grid gap-4 p-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1.2fr)_auto] lg:items-center"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-black">{space.name}</h3>
                        <StateBadge space={space} />
                      </div>
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-semispe-blue-dark/65">
                        <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        {space.location || 'Localização não informada'}
                      </p>
                    </div>
                    <p className="flex items-center gap-1.5 text-sm">
                      <Users className="h-4 w-4 shrink-0 text-semispe-blue-dark/60" aria-hidden="true" />
                      Até {space.capacity} pessoas
                    </p>
                    <p className="text-sm text-semispe-blue-dark/75">{upcomingText(space.reservations)}</p>
                    <div className="flex flex-col gap-1.5 lg:items-end">
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          className={actionClass}
                          aria-label={`Editar ${space.name}`}
                          onClick={() => vm.openEdit(space.id)}
                          disabled={vm.isSaving}
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          Editar
                        </button>
                        <button
                          type="button"
                          className={actionClass}
                          aria-label={`Bloqueios de ${space.name}`}
                          onClick={() => vm.openBlocks(space.id)}
                          disabled={vm.isSaving}
                        >
                          <CalendarX2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Bloqueios
                        </button>
                        <button
                          type="button"
                          className={actionClass}
                          aria-label={`${active ? 'Desativar' : 'Ativar'} ${space.name}`}
                          onClick={() => vm.requestAction(active ? 'deactivate' : 'activate', space)}
                          disabled={vm.isSaving}
                        >
                          <Power className="h-3.5 w-3.5" aria-hidden="true" />
                          {active ? 'Desativar' : 'Ativar'}
                        </button>
                        <button
                          type="button"
                          className={`${actionClass} text-red-800`}
                          aria-label={`Excluir ${space.name}`}
                          aria-describedby={deletable ? undefined : `space-${space.id}-delete-hint`}
                          onClick={() => vm.requestAction('delete', space)}
                          disabled={vm.isSaving || !deletable}
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Excluir
                        </button>
                      </div>
                      {!deletable && (
                        <p id={`space-${space.id}-delete-hint`} className="text-[11px] text-semispe-blue-dark/60">
                          Possui reservas — use desativar
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {vm.pendingAction && (
        <SpaceActionDialog
          action={vm.pendingAction.action}
          space={vm.pendingAction.space}
          busy={vm.isSaving}
          onConfirm={() => void vm.confirmAction()}
          onCancel={vm.cancelAction}
        />
      )}
    </div>
  );
}
