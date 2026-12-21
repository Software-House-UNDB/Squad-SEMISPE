import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, RefreshCw, Search, ShieldCheck, UserRound, XCircle } from 'lucide-react';
import {
  ACCESS_ACTION_LABELS,
  ROLE_LABELS,
  availableActions,
  type AdminUser,
  type UserAction,
} from '../../../models/admin-user.model';
import { useAdminUsersViewModel, usersAdminError } from '../../../viewmodels/useAdminUsersViewModel';
import { formatCnpj, formatCpf, formatPhone } from '../../../utils/formatters';
import { fieldClass, primaryButtonClass, secondaryButtonClass } from '../ui/formStyles';
import { UserAccessDialog } from './UserAccessDialog';

const ACTION_LABELS: Record<UserAction, string> = {
  promote: 'Promover a administrador',
  demote: 'Tornar usuário comum',
  deactivate: 'Desativar conta',
  reactivate: 'Reativar conta',
};

const dateTime = (iso: string) =>
  new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Fortaleza',
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date(iso));

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

function Badges({ user, isMe }: { user: AdminUser; isMe: boolean }) {
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      <span
        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${user.role === 'admin' ? 'bg-semispe-yellow-soft' : 'bg-semispe-surface'}`}
      >
        {ROLE_LABELS[user.role]}
      </span>
      {user.deactivatedAt && (
        <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-[11px] font-bold text-red-800">Desativada</span>
      )}
      {isMe && (
        <span className="rounded-full bg-semispe-blue-dark px-2.5 py-0.5 text-[11px] font-bold text-white">Você</span>
      )}
    </span>
  );
}

export function AdminUsers({
  token,
  accountId,
  onSessionExpired,
}: {
  token: string;
  accountId: number;
  onSessionExpired: () => void;
}) {
  const vm = useAdminUsersViewModel(token, accountId, onSessionExpired);
  const [search, setSearch] = useState(vm.filters.search);
  const detailRegion = useRef<HTMLElement>(null);
  const selected = vm.selected;
  const selectedUserId = selected?.id;
  // Ao abrir outra conta, o foco vai para o detalhe (leitores de tela e teclado).
  useEffect(() => {
    if (selectedUserId) detailRegion.current?.focus({ preventScroll: true });
  }, [selectedUserId]);
  const pageCount = Math.max(1, Math.ceil((vm.list.data?.total ?? 0) / (vm.list.data?.limit ?? 20)));
  const actions = selected ? availableActions(selected, accountId) : [];
  return (
    <div className="mx-auto max-w-[1440px]">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-black uppercase tracking-[0.2em] text-semispe-blue-dark/55">
            Administração / Usuários e permissões
          </p>
          <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">Usuários e permissões</h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-semispe-blue-dark/70">
            Consulte as contas da plataforma, defina quem administra o painel e desative acessos sem perder o histórico.
          </p>
        </div>
        <button
          type="button"
          className={`${secondaryButtonClass} bg-white`}
          onClick={() => void vm.refresh()}
          disabled={vm.list.isFetching || vm.isSaving}
        >
          <RefreshCw className={`h-4 w-4 ${vm.list.isFetching ? 'animate-spin' : ''}`} aria-hidden="true" />
          Atualizar
        </button>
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

      <section
        aria-labelledby="users-filters"
        className="mt-7 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-semispe-blue-dark/10"
      >
        <h2 id="users-filters" className="text-sm font-black">
          Filtrar contas
        </h2>
        <form
          className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-[1.6fr_1fr_1fr_auto]"
          onSubmit={(event) => {
            event.preventDefault();
            vm.changeFilters({ search: search.trim() });
          }}
        >
          <label className="min-w-0 text-xs font-bold">
            Nome ou e-mail
            <span className="mt-2 flex gap-2">
              <input
                className={fieldClass}
                value={search}
                maxLength={100}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Buscar conta"
              />
              <button type="submit" className={`${primaryButtonClass} shrink-0`} aria-label="Buscar">
                <Search className="h-4 w-4" aria-hidden="true" />
              </button>
            </span>
          </label>
          <label className="min-w-0 text-xs font-bold">
            Perfil
            <select
              className={`${fieldClass} mt-2`}
              value={vm.filters.role}
              onChange={(event) => vm.changeFilters({ role: event.target.value as 'all' | 'user' | 'admin' })}
            >
              <option value="all">Todos</option>
              <option value="user">Usuários</option>
              <option value="admin">Administradores</option>
            </select>
          </label>
          <label className="min-w-0 text-xs font-bold">
            Situação
            <select
              className={`${fieldClass} mt-2`}
              value={vm.filters.status}
              onChange={(event) =>
                vm.changeFilters({ status: event.target.value as 'all' | 'active' | 'inactive' })
              }
            >
              <option value="all">Todas</option>
              <option value="active">Ativas</option>
              <option value="inactive">Desativadas</option>
            </select>
          </label>
          <button
            type="button"
            className={`${secondaryButtonClass} self-end`}
            onClick={() => {
              setSearch('');
              vm.changeFilters({ search: '', role: 'all', status: 'all' });
            }}
          >
            Limpar filtros
          </button>
        </form>
      </section>

      <div className={`mt-6 grid items-start gap-6 ${vm.selectedId ? 'xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]' : ''}`}>
        <section
          aria-labelledby="users-list-title"
          className="min-w-0 overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-semispe-blue-dark/10"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-semispe-blue-dark/10 p-5">
            <h2 id="users-list-title" className="font-black">
              Contas
            </h2>
            <span className="text-xs text-semispe-blue-dark/60">
              {vm.list.isFetching
                ? 'Atualizando…'
                : plural(vm.list.data?.total ?? 0, 'conta encontrada', 'contas encontradas')}
            </span>
          </div>
          {vm.list.isPending ? (
            <p role="status" className="p-8 text-center text-sm">
              Carregando contas…
            </p>
          ) : vm.list.isError ? (
            <div role="alert" className="p-6 text-sm">
              <p>{usersAdminError(vm.list.error)}</p>
              <button className={`${secondaryButtonClass} mt-4`} onClick={() => void vm.list.refetch()}>
                Tentar novamente
              </button>
            </div>
          ) : !vm.list.data.items.length ? (
            <div className="p-8 text-center text-sm">
              <p className="font-bold">Nenhuma conta encontrada com esses filtros.</p>
              {vm.filters.page > 1 && (
                <button
                  type="button"
                  className={`${secondaryButtonClass} mt-4`}
                  onClick={() => vm.changeFilters({ page: 1 })}
                >
                  Ir para a primeira página
                </button>
              )}
            </div>
          ) : (
            <ul className="divide-y divide-semispe-blue-dark/10">
              {vm.list.data.items.map((user) => (
                <li key={user.id}>
                  <button
                    type="button"
                    onClick={() => vm.select(user.id)}
                    aria-current={user.id === vm.selectedId ? 'true' : undefined}
                    className={`flex w-full flex-wrap items-center justify-between gap-3 p-5 text-left hover:bg-semispe-surface/60 ${user.id === vm.selectedId ? 'bg-semispe-yellow-soft/40' : ''}`}
                  >
                    <span className="min-w-0">
                      <span className="block font-black">{user.name}</span>
                      <span className="block break-all text-xs text-semispe-blue-dark/65">{user.email}</span>
                    </span>
                    <Badges user={user} isMe={user.id === accountId} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {pageCount > 1 && (
            <nav aria-label="Páginas" className="flex items-center justify-between border-t border-semispe-blue-dark/10 p-4">
              <button
                type="button"
                className={secondaryButtonClass}
                disabled={vm.filters.page <= 1}
                onClick={() => vm.changeFilters({ page: vm.filters.page - 1 })}
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" /> Anterior
              </button>
              <span className="text-xs">
                Página {vm.filters.page} de {pageCount}
              </span>
              <button
                type="button"
                className={secondaryButtonClass}
                disabled={vm.filters.page >= pageCount}
                onClick={() => vm.changeFilters({ page: vm.filters.page + 1 })}
              >
                Próxima <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </nav>
          )}
        </section>

        {vm.selectedId && (
          <section
            ref={detailRegion}
            tabIndex={-1}
            aria-labelledby="user-detail-title"
            className="min-w-0 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-semispe-blue-dark/10 focus:outline-none"
          >
            {!selected ? (
              <p className="text-sm">
                {vm.list.isPending ? 'Carregando conta…' : 'Esta conta não está na página atual da lista.'}
              </p>
            ) : (
              <>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 id="user-detail-title" className="flex items-center gap-2 text-xl font-black">
                      {selected.role === 'admin' ? (
                        <ShieldCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
                      ) : (
                        <UserRound className="h-5 w-5 shrink-0" aria-hidden="true" />
                      )}
                      {selected.name}
                    </h2>
                    <div className="mt-2">
                      <Badges user={selected} isMe={selected.id === accountId} />
                    </div>
                  </div>
                  <button type="button" className={secondaryButtonClass} onClick={() => vm.select(null)}>
                    Fechar
                  </button>
                </div>
                <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-xs font-bold text-semispe-blue-dark/60">E-mail</dt>
                    <dd className="break-all">{selected.email}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-bold text-semispe-blue-dark/60">Telefone</dt>
                    <dd>{selected.phone ? formatPhone(selected.phone) : 'Não informado'}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-bold text-semispe-blue-dark/60">
                      {selected.cnpj ? 'CNPJ' : 'CPF'}
                    </dt>
                    <dd>
                      {selected.cnpj
                        ? formatCnpj(selected.cnpj)
                        : selected.cpf
                          ? formatCpf(selected.cpf)
                          : 'Não informado'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-bold text-semispe-blue-dark/60">Instituição</dt>
                    <dd>{selected.institution ?? 'Não informada'}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-bold text-semispe-blue-dark/60">Cadastro</dt>
                    <dd>{dateTime(selected.createdAt)}</dd>
                  </div>
                  {selected.deactivatedAt && (
                    <div>
                      <dt className="text-xs font-bold text-semispe-blue-dark/60">Desativada em</dt>
                      <dd>{dateTime(selected.deactivatedAt)}</dd>
                    </div>
                  )}
                </dl>

                {vm.detail.isPending ? (
                  <p role="status" className="mt-5 text-sm">
                    Carregando histórico…
                  </p>
                ) : vm.detail.isError ? (
                  <p role="alert" className="mt-5 text-sm">
                    {usersAdminError(vm.detail.error)}
                  </p>
                ) : (
                  <>
                    <p className="mt-5 flex flex-wrap gap-2 text-sm">
                      <span className="rounded-full bg-semispe-surface px-3 py-1 font-bold">
                        {plural(vm.detail.data.reservations, 'reserva', 'reservas')}
                      </span>
                      <span className="rounded-full bg-semispe-surface px-3 py-1 font-bold">
                        {plural(vm.detail.data.ideas, 'ideia', 'ideias')}
                      </span>
                    </p>
                    <h3 className="mt-6 font-black">Histórico de acesso</h3>
                    {vm.detail.data.events.length ? (
                      <ol className="mt-3 space-y-2 text-sm">
                        {vm.detail.data.events.map((event) => (
                          <li key={event.id} className="flex flex-wrap gap-x-3">
                            <time className="tabular-nums text-semispe-blue-dark/60" dateTime={event.createdAt}>
                              {dateTime(event.createdAt)}
                            </time>
                            <span>
                              {ACCESS_ACTION_LABELS[event.action]}
                              {event.actor ? ` por ${event.actor.name}` : ' (conta de quem alterou foi excluída)'}
                            </span>
                          </li>
                        ))}
                      </ol>
                    ) : (
                      <p className="mt-3 text-sm text-semispe-blue-dark/65">Nenhuma mudança de acesso registrada.</p>
                    )}
                  </>
                )}

                <div className="mt-6 border-t border-semispe-blue-dark/10 pt-5">
                  {actions.length ? (
                    <div className="flex flex-wrap gap-3">
                      {actions.map((action) => (
                        <button
                          key={action}
                          type="button"
                          disabled={vm.isSaving}
                          onClick={() => vm.requestAction(action, selected)}
                          className={
                            action === 'deactivate' || action === 'demote'
                              ? `${secondaryButtonClass} text-red-800`
                              : primaryButtonClass
                          }
                        >
                          {ACTION_LABELS[action]}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-semispe-blue-dark/70">
                      Você não pode alterar o perfil ou a situação da sua própria conta.
                    </p>
                  )}
                </div>
              </>
            )}
          </section>
        )}
      </div>

      {vm.pendingAction && (
        <UserAccessDialog
          action={vm.pendingAction.action}
          user={vm.pendingAction.user}
          busy={vm.isSaving}
          onConfirm={() => void vm.confirmAction()}
          onCancel={vm.cancelAction}
        />
      )}
    </div>
  );
}
