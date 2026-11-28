import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, ChevronDown, Download, RefreshCw, Users } from 'lucide-react';
import { useMyReservationsViewModel } from '../../viewmodels/useMyReservationsViewModel';
import {
  RESERVATION_STATUS,
  ATTACHMENT_LABELS,
  type ReservationStatus,
} from '../../models/admin-reservation.model';
import {
  formatCnpj,
  formatCpf,
  formatFileSize,
  formatLongDate,
  formatPhone,
  formatTime,
} from '../../utils/formatters';
import { fieldClass, primaryButtonClass, secondaryButtonClass } from './ui/formStyles';

function DataItem({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-semispe-blue-dark/60">{label}</dt>
      <dd className="mt-1 whitespace-pre-wrap break-words text-sm font-bold">{children}</dd>
    </div>
  );
}

export function MyReservations({
  accountId,
  token,
  onExpired,
}: {
  accountId: number;
  token: string;
  onExpired: () => void;
}) {
  const vm = useMyReservationsViewModel(accountId, token, onExpired);
  return (
    <div className="mt-8 space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <label className="grid gap-2 text-xs font-bold">
          Filtrar por status
          <select
            value={vm.status}
            disabled={vm.isCancelling}
            onChange={(event) => vm.changeStatus(event.target.value as ReservationStatus | 'all')}
            className={`${fieldClass} min-w-44`}
          >
            <option value="all">Todas as reservas</option>
            {Object.entries(RESERVATION_STATUS).map(([value, item]) => (
              <option key={value} value={value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className={secondaryButtonClass}
          disabled={vm.list.isFetching || vm.isCancelling}
          onClick={() => void vm.refresh()}
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Atualizar
        </button>
      </div>
      {vm.notice && (
        <p
          role={vm.notice.error ? 'alert' : 'status'}
          className={`rounded-xl p-4 text-sm ${vm.notice.error ? 'bg-red-50 text-red-800' : 'bg-green-50 text-green-800'}`}
        >
          {vm.notice.message}
        </p>
      )}
      {vm.list.isPending ? (
        <p role="status">Carregando suas reservas…</p>
      ) : vm.list.isError ? (
        <div role="alert" className="rounded-2xl bg-white p-6">
          <p>Não foi possível consultar suas reservas.</p>
          <button type="button" className={`${secondaryButtonClass} mt-4`} onClick={() => void vm.refresh()}>
            Tentar novamente
          </button>
        </div>
      ) : vm.list.data.items.length === 0 ? (
        <section className="rounded-2xl bg-white p-8 text-center shadow-sm ring-1 ring-semispe-blue-dark/10">
          <CalendarDays className="mx-auto h-9 w-9 text-semispe-blue/60" aria-hidden="true" />
          <h2 className="mt-4 text-xl font-black">
            {vm.status === 'all' ? 'Você ainda não tem reservas' : 'Nenhuma reserva com este status'}
          </h2>
          <p className="mt-3 text-sm text-semispe-blue-dark/70">
            As solicitações feitas com sua conta aparecem aqui para acompanhamento.
          </p>
          <Link to="/estrutura" className={`${primaryButtonClass} mt-5`}>
            Conhecer os espaços
          </Link>
        </section>
      ) : (
        <>
          <p className="text-xs text-semispe-blue-dark/60">
            {vm.list.data.total} {vm.list.data.total === 1 ? 'reserva encontrada' : 'reservas encontradas'} ·
            Horários de São Luís (MA)
          </p>
          <ul className="space-y-5">
            {vm.list.data.items.map((r) => {
              const state = RESERVATION_STATUS[r.status];
              const open = vm.selectedId === r.id;
              const d = open ? vm.detail.data : undefined;
              return (
                <li key={r.id}>
                  <article
                    aria-labelledby={`my-reservation-${r.id}`}
                    className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-semispe-blue-dark/10"
                  >
                    <div className="p-5 sm:p-6">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="text-[10px] font-black uppercase tracking-widest text-semispe-blue-dark/50">
                            Reserva #{r.id}
                          </p>
                          <h2 id={`my-reservation-${r.id}`} className="mt-1 text-xl font-black">
                            {r.space?.name ?? `Espaço #${r.spaceId}`}
                          </h2>
                        </div>
                        <span className={`rounded-full px-3 py-1.5 text-xs font-bold ${state.className}`}>
                          {state.label}
                        </span>
                      </div>
                      <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm">
                        <span className="inline-flex items-center gap-2 capitalize">
                          <CalendarDays className="h-4 w-4 text-semispe-blue" aria-hidden="true" />
                          {formatLongDate(r.date)}
                        </span>
                        <span className="font-bold tabular-nums">
                          {formatTime(r.startTime)} às {formatTime(r.endTime)}
                        </span>
                        <span className="inline-flex items-center gap-2">
                          <Users className="h-4 w-4 text-semispe-blue" aria-hidden="true" />
                          {r.participants} participantes
                        </span>
                      </div>
                      <p className="mt-3 break-words text-sm text-semispe-blue-dark/70">{r.subject}</p>
                      <div className="mt-5 flex flex-wrap gap-3">
                        <button
                          type="button"
                          disabled={vm.isCancelling}
                          aria-expanded={open}
                          aria-controls={`my-reservation-details-${r.id}`}
                          className={secondaryButtonClass}
                          onClick={() => vm.select(r.id)}
                        >
                          {open ? 'Ocultar detalhes' : 'Ver detalhes'}
                          <ChevronDown className={`h-4 w-4 ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
                        </button>
                        {r.canCancel && vm.cancelId !== r.id && (
                          <button
                            type="button"
                            disabled={vm.isCancelling}
                            className={`${secondaryButtonClass} text-red-800`}
                            onClick={() => vm.askCancel(r.id)}
                          >
                            Cancelar reserva
                          </button>
                        )}
                      </div>
                      {vm.cancelId === r.id && (
                        <div
                          role="group"
                          aria-label={`Confirmar cancelamento da reserva ${r.id}`}
                          className="mt-5 rounded-xl border border-red-100 bg-red-50 p-4"
                        >
                          <h3 className="font-black text-red-900">Cancelar a reserva #{r.id}?</h3>
                          <p className="mt-2 text-sm text-red-900/80">
                            A solicitação será cancelada e não poderá ser reativada. Você poderá solicitar uma
                            nova reserva depois.
                          </p>
                          <div className="mt-4 flex flex-wrap gap-3">
                            <button
                              type="button"
                              disabled={vm.isCancelling}
                              className={secondaryButtonClass}
                              onClick={vm.dismissCancel}
                            >
                              Manter reserva
                            </button>
                            <button
                              type="button"
                              disabled={vm.isCancelling}
                              className="rounded-xl bg-red-700 px-5 py-3 text-xs font-black uppercase text-white hover:bg-red-800 disabled:opacity-50"
                              onClick={() => void vm.confirmCancel()}
                            >
                              {vm.isCancelling ? 'Cancelando…' : 'Confirmar cancelamento'}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                    {open && (
                      <section
                        id={`my-reservation-details-${r.id}`}
                        aria-label={`Detalhes da reserva ${r.id}`}
                        className="border-t border-semispe-blue-dark/10 bg-semispe-surface/50 p-5 sm:p-6"
                      >
                        {vm.detail.isPending ? (
                          <p role="status">Carregando detalhes…</p>
                        ) : vm.detail.isError ? (
                          <div role="alert">
                            <p>Não foi possível consultar os detalhes.</p>
                            <button
                              type="button"
                              className={`${secondaryButtonClass} mt-3`}
                              onClick={() => void vm.detail.refetch()}
                            >
                              Tentar novamente
                            </button>
                          </div>
                        ) : (
                          d && (
                            <>
                              <h3 className="font-black">Informações da solicitação</h3>
                              <p className="mt-1 text-xs text-semispe-blue-dark/60">
                                Os dados abaixo são somente para consulta.
                              </p>
                              <dl className="mt-5 grid gap-5 sm:grid-cols-2">
                                <DataItem label="Nome">{d.requester.name}</DataItem>
                                <DataItem label="E-mail">{d.requester.email}</DataItem>
                                <DataItem label="Telefone">{formatPhone(d.requester.phone)}</DataItem>
                                <DataItem label={d.requester.type === 'instituicao' ? 'CNPJ' : 'CPF'}>
                                  {d.requester.type === 'instituicao'
                                    ? formatCnpj(d.requester.document)
                                    : formatCpf(d.requester.document)}
                                </DataItem>
                                {d.requester.institution && (
                                  <DataItem label="Instituição">{d.requester.institution}</DataItem>
                                )}
                                <DataItem label="Tipo de evento">{d.eventType}</DataItem>
                                <DataItem label="Apoio de TI">
                                  {d.needsItSupport ? 'Solicitado' : 'Não solicitado'}
                                </DataItem>
                                <DataItem label="Equipamentos">{d.equipment.join(', ') || 'Nenhum'}</DataItem>
                                <DataItem label="Solicitada em">
                                  {new Intl.DateTimeFormat('pt-BR', {
                                    dateStyle: 'short',
                                    timeStyle: 'short',
                                    timeZone: 'America/Fortaleza',
                                  }).format(new Date(d.createdAt))}
                                </DataItem>
                                <DataItem label="Autorização de uso dos dados">
                                  {d.consent ? 'Informada' : 'Não informada'}
                                </DataItem>
                                {d.reviewNote && (
                                  <DataItem label="Observação da equipe">{d.reviewNote}</DataItem>
                                )}
                              </dl>
                              <h3 className="mt-6 font-black">Documentos enviados</h3>
                              {d.attachments.length ? (
                                <ul className="mt-3 space-y-2">
                                  {d.attachments.map((attachment) => (
                                    <li
                                      key={attachment.id}
                                      className="flex items-center justify-between gap-3 rounded-xl bg-white p-3 ring-1 ring-semispe-blue-dark/10"
                                    >
                                      <div className="min-w-0">
                                        <p className="text-xs font-bold">
                                          {ATTACHMENT_LABELS[attachment.kind] ?? 'Documento'} ·{' '}
                                          {formatFileSize(attachment.size)}
                                        </p>
                                        <p className="mt-1 break-all text-xs text-semispe-blue-dark/60">
                                          {attachment.originalName}
                                        </p>
                                      </div>
                                      <button
                                        type="button"
                                        disabled={vm.downloadingId !== null}
                                        onClick={() => void vm.download(attachment)}
                                        aria-label={`Baixar ${attachment.originalName}`}
                                        className="rounded-lg p-2 hover:bg-semispe-surface disabled:opacity-40"
                                      >
                                        <Download className="h-4 w-4" aria-hidden="true" />
                                      </button>
                                    </li>
                                  ))}
                                </ul>
                              ) : (
                                <p className="mt-2 text-sm text-semispe-blue-dark/60">
                                  Nenhum documento disponível.
                                </p>
                              )}
                            </>
                          )
                        )}
                      </section>
                    )}
                  </article>
                </li>
              );
            })}
          </ul>
        </>
      )}
      {vm.list.data && vm.list.data.total > 10 && (
        <nav
          aria-label="Paginação das reservas"
          className="flex flex-wrap items-center justify-between gap-3"
        >
          <button
            type="button"
            className={secondaryButtonClass}
            disabled={vm.page <= 1 || vm.isCancelling || vm.list.isFetching}
            onClick={() => vm.changePage(vm.page - 1)}
          >
            Anterior
          </button>
          <p className="text-sm">
            Página {vm.page} de {Math.max(1, Math.ceil(vm.list.data.total / 10))}
          </p>
          <button
            type="button"
            className={secondaryButtonClass}
            disabled={vm.page * 10 >= vm.list.data.total || vm.isCancelling || vm.list.isFetching}
            onClick={() => vm.changePage(vm.page + 1)}
          >
            Próxima
          </button>
        </nav>
      )}
    </div>
  );
}
