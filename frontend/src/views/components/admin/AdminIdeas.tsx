import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Inbox, RefreshCw, Search, X, XCircle } from 'lucide-react';
import type { AdminIdea, AdminIdeaFilters, IdeaReviewInput } from '../../../models/admin-idea.model';
import {
  IDEA_CATEGORIES,
  IDEA_CATEGORY_LABEL,
  IDEA_FLOW,
  IDEA_STATUS_INFO,
  type IdeaStatus,
} from '../../../models/idea.model';
import { ideasAdminError, useAdminIdeasViewModel } from '../../../viewmodels/useAdminIdeasViewModel';
import { formatPhone } from '../../../utils/formatters';
import { IdeaStatusBadge } from '../IdeaStatusBadge';
import { fieldClass, primaryButtonClass, secondaryButtonClass } from '../ui/formStyles';
import { ConfirmDialog } from './ConfirmDialog';

const dateTime = (value: string) =>
  new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Fortaleza',
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date(value));

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-bold text-semispe-blue-dark/60">{label}</dt>
      <dd className="mt-1 whitespace-pre-wrap text-sm leading-relaxed [overflow-wrap:anywhere]">
        {children}
      </dd>
    </div>
  );
}

function ReviewForm({
  idea,
  busy,
  onReview,
}: {
  idea: AdminIdea;
  busy: boolean;
  onReview: (input: IdeaReviewInput) => void;
}) {
  // Snapshot da abertura: um refetch não confirma silenciosamente a mudança de outro admin.
  const [baseStatus, setBaseStatus] = useState(idea.status);
  const [status, setStatus] = useState(idea.status);
  const [note, setNote] = useState('');
  const stale = baseStatus !== idea.status;
  const unchanged = status === baseStatus && !note.trim();
  return (
    <form
      className="mt-7 border-t border-semispe-blue-dark/10 pt-6"
      onSubmit={(event) => {
        event.preventDefault();
        if (busy || stale || unchanged || note.length > 2000) return;
        onReview({ status, expectedStatus: baseStatus, note: note.trim() || null });
      }}
    >
      <h3 className="font-black">Registrar análise</h3>
      <p className="mt-2 text-xs leading-relaxed text-semispe-blue-dark/65">
        O autor acompanha a etapa em Minhas ideias. As observações são internas e ficam visíveis apenas à
        administração.
      </p>
      {stale && (
        <div role="alert" className="mt-4 rounded-xl bg-semispe-yellow-soft p-4 text-sm">
          <p>
            A etapa foi alterada por outra pessoa. Confira o histórico antes de continuar. Sua observação foi
            preservada.
          </p>
          <button
            type="button"
            className={`${secondaryButtonClass} mt-3`}
            disabled={busy}
            onClick={() => {
              setBaseStatus(idea.status);
              setStatus(idea.status);
            }}
          >
            Usar etapa atual
          </button>
        </div>
      )}
      <fieldset disabled={busy} className="mt-4 grid gap-4">
        <label className="grid gap-2 text-xs font-bold">
          Etapa da ideia
          <select
            className={fieldClass}
            value={status}
            onChange={(event) => setStatus(event.target.value as IdeaStatus)}
          >
            {IDEA_FLOW.map((stage) => (
              <option key={stage.status} value={stage.status}>
                {stage.label}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-2 text-xs font-bold">
          Observação interna (opcional)
          <textarea
            className={`${fieldClass} resize-y`}
            rows={4}
            maxLength={2000}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            aria-describedby="idea-review-note-help"
          />
        </label>
        <p id="idea-review-note-help" className="text-xs text-semispe-blue-dark/60">
          Até 2.000 caracteres. Você também pode registrar uma observação sem mudar a etapa.
        </p>
        {status === 'submitted' && baseStatus !== 'submitted' && (
          <p className="rounded-xl bg-semispe-yellow-soft p-3 text-xs">
            Voltar para Submetida reabre a possibilidade de alteração da proposta pelo autor.
          </p>
        )}
        <button
          type="submit"
          className={`${primaryButtonClass} justify-self-end`}
          disabled={busy || stale || unchanged}
        >
          {busy ? 'Salvando…' : 'Revisar atualização'}
        </button>
      </fieldset>
    </form>
  );
}

function IdeaDetail({
  idea,
  busy,
  reviewVersion,
  onReview,
  onClose,
}: {
  idea: AdminIdea;
  busy: boolean;
  reviewVersion: number;
  onReview: (input: IdeaReviewInput) => void;
  onClose: () => void;
}) {
  const region = useRef<HTMLElement>(null);
  useEffect(() => {
    region.current?.focus({ preventScroll: true });
  }, [idea.id]);
  return (
    <section
      ref={region}
      tabIndex={-1}
      aria-labelledby="admin-idea-title"
      className="min-w-0 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-semispe-blue-dark/10 focus:outline-none sm:p-7"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[11px] font-black uppercase tracking-wider text-semispe-blue-dark/55">
            Proposta #{idea.id}
          </p>
          <h2 id="admin-idea-title" className="mt-2 text-xl font-black [overflow-wrap:anywhere]">
            {idea.title}
          </h2>
        </div>
        <button
          type="button"
          className="rounded-lg p-2 hover:bg-semispe-surface"
          aria-label="Fechar detalhes"
          disabled={busy}
          onClick={onClose}
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <IdeaStatusBadge status={idea.status} />
        <span className="text-xs text-semispe-blue-dark/65">{IDEA_CATEGORY_LABEL[idea.category]}</span>
      </div>
      <p className="mt-3 text-xs text-semispe-blue-dark/60">
        Recebida em <time dateTime={idea.createdAt}>{dateTime(idea.createdAt)}</time>
      </p>
      <h3 className="mt-7 font-black">Proponente</h3>
      <dl className="mt-3 grid gap-4 rounded-xl bg-semispe-surface p-4 sm:grid-cols-2">
        <Field label="Nome">{idea.author?.name ?? 'Não informado'}</Field>
        <Field label="Instituição">{idea.author?.institution || 'Não informada'}</Field>
        <Field label="Bairro de moradia no envio">{idea.residenceNeighborhood || 'Não informado'}</Field>
        <Field label="E-mail">{idea.author?.email ?? 'Não informado'}</Field>
        <Field label="Telefone">
          {idea.author?.phone ? formatPhone(idea.author.phone) : 'Não informado'}
        </Field>
      </dl>
      <h3 className="mt-7 font-black">Informações da ideia</h3>
      <dl className="mt-3 grid gap-5">
        <Field label="Problema identificado">{idea.problem}</Field>
        <Field label="Solução proposta">{idea.solution}</Field>
        <Field label="Benefícios esperados">{idea.expectedBenefits}</Field>
        <Field label="Público-alvo">{idea.targetAudience}</Field>
        <Field label="Área de aplicação">{idea.applicationArea}</Field>
      </dl>
      <ReviewForm key={`${idea.id}:${reviewVersion}`} idea={idea} busy={busy} onReview={onReview} />
      <section
        className="mt-7 border-t border-semispe-blue-dark/10 pt-6"
        aria-labelledby="idea-review-history"
      >
        <h3 id="idea-review-history" className="font-black">
          Histórico de análise
        </h3>
        {idea.reviews.length ? (
          <ol className="mt-4 space-y-3">
            {idea.reviews.map((review) => (
              <li key={review.id} className="rounded-xl bg-semispe-surface p-4 text-sm">
                <p className="font-bold">
                  {review.fromStatus === review.toStatus
                    ? `Observação em ${IDEA_STATUS_INFO[review.toStatus].label}`
                    : `${IDEA_STATUS_INFO[review.fromStatus].label} → ${IDEA_STATUS_INFO[review.toStatus].label}`}
                </p>
                <p className="mt-1 text-xs text-semispe-blue-dark/65">
                  <time dateTime={review.createdAt}>{dateTime(review.createdAt)}</time> ·{' '}
                  {review.reviewerName}
                  {review.reviewerId === null ? ' (conta removida)' : ''}
                </p>
                {review.note && (
                  <p className="mt-3 whitespace-pre-wrap [overflow-wrap:anywhere]">{review.note}</p>
                )}
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-3 text-sm text-semispe-blue-dark/65">
            Esta ideia ainda não possui análises registradas.
          </p>
        )}
      </section>
    </section>
  );
}

export function AdminIdeas({
  token,
  accountId,
  onSessionExpired,
}: {
  token: string;
  accountId: number;
  onSessionExpired: () => void;
}) {
  const vm = useAdminIdeasViewModel(token, accountId, onSessionExpired);
  const pages = Math.max(1, Math.ceil((vm.list.data?.total ?? 0) / (vm.list.data?.limit ?? 20)));
  return (
    <div className="mx-auto max-w-[1440px]">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-black uppercase tracking-[0.2em] text-semispe-blue-dark/55">
            Administração / Banco de ideias
          </p>
          <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">Ideias da comunidade</h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-semispe-blue-dark/70">
            Consulte as propostas recebidas pelo portal, conheça seus autores e acompanhe cada etapa de
            avaliação.
          </p>
        </div>
        <button
          type="button"
          className={`${secondaryButtonClass} bg-white`}
          disabled={vm.list.isFetching || vm.isSaving}
          onClick={() => void vm.refresh()}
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
          <button type="button" aria-label="Fechar aviso" onClick={vm.clearNotice}>
            <XCircle className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}
      <section
        aria-labelledby="ideas-filter-title"
        className="mt-7 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-semispe-blue-dark/10"
      >
        <h2 id="ideas-filter-title" className="text-sm font-black">
          Filtrar propostas
        </h2>
        <form
          key={vm.filters.search}
          className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-[1.6fr_1fr_1fr_auto]"
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            vm.changeFilters({ search: String(data.get('busca') ?? '').trim() });
          }}
        >
          <fieldset disabled={vm.isSaving} className="contents">
            <label className="min-w-0 text-xs font-bold">
              Título, nome ou e-mail do proponente
              <span className="mt-2 flex gap-2">
                <input
                  className={fieldClass}
                  type="search"
                  name="busca"
                  maxLength={100}
                  defaultValue={vm.filters.search}
                  placeholder="Buscar proposta"
                />
                <button type="submit" className={`${primaryButtonClass} shrink-0`} aria-label="Buscar ideias">
                  <Search className="h-4 w-4" aria-hidden="true" />
                </button>
              </span>
            </label>
            <label className="grid gap-2 text-xs font-bold">
              Categoria
              <select
                className={fieldClass}
                value={vm.filters.category}
                onChange={(event) =>
                  vm.changeFilters({ category: event.target.value as AdminIdeaFilters['category'] })
                }
              >
                <option value="all">Todas as categorias</option>
                {IDEA_CATEGORIES.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-2 text-xs font-bold">
              Etapa
              <select
                className={fieldClass}
                value={vm.filters.status}
                onChange={(event) =>
                  vm.changeFilters({ status: event.target.value as AdminIdeaFilters['status'] })
                }
              >
                <option value="all">Todas as etapas</option>
                {IDEA_FLOW.map((stage) => (
                  <option key={stage.status} value={stage.status}>
                    {stage.label}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className={`${secondaryButtonClass} self-end`}
              onClick={(event) => {
                event.currentTarget.form?.reset();
                vm.changeFilters({ search: '', category: 'all', status: 'all' });
              }}
            >
              Limpar filtros
            </button>
          </fieldset>
        </form>
      </section>
      <div
        className={`mt-6 grid items-start gap-6 ${vm.selectedId ? 'xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]' : ''}`}
      >
        <section
          aria-labelledby="admin-ideas-list-title"
          className="min-w-0 overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-semispe-blue-dark/10"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-semispe-blue-dark/10 p-5">
            <h2 id="admin-ideas-list-title" className="font-black">
              Propostas recebidas
            </h2>
            <span className="text-xs text-semispe-blue-dark/60">
              {vm.list.isFetching
                ? 'Atualizando…'
                : `${vm.list.data?.total ?? 0} ${(vm.list.data?.total ?? 0) === 1 ? 'proposta encontrada' : 'propostas encontradas'}`}
            </span>
          </div>
          {vm.list.isPending ? (
            <p role="status" className="p-8 text-center text-sm">
              Carregando ideias…
            </p>
          ) : vm.list.isError ? (
            <div role="alert" className="p-6 text-sm">
              <p>{ideasAdminError(vm.list.error)}</p>
              <button
                type="button"
                className={`${secondaryButtonClass} mt-4`}
                onClick={() => void vm.list.refetch()}
              >
                Tentar novamente
              </button>
            </div>
          ) : !vm.list.data.items.length ? (
            <div className="p-8 text-center text-sm">
              <Inbox className="mx-auto h-8 w-8 text-semispe-blue-dark/40" aria-hidden="true" />
              <p className="mt-3 font-bold">Nenhuma ideia encontrada.</p>
              <p className="mt-2 text-semispe-blue-dark/65">
                As propostas enviadas pelo Banco de ideias aparecerão aqui. Ajuste os filtros para consultar
                outras etapas.
              </p>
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
              {vm.list.data.items.map((idea) => (
                <li key={idea.id}>
                  <button
                    type="button"
                    disabled={vm.isSaving}
                    aria-current={idea.id === vm.selectedId ? 'true' : undefined}
                    onClick={() => vm.select(idea.id)}
                    className={`block w-full p-5 text-left hover:bg-semispe-surface/60 ${idea.id === vm.selectedId ? 'bg-semispe-yellow-soft/40' : ''}`}
                  >
                    <span className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-black text-semispe-blue-dark/60">IDEIA #{idea.id}</span>
                      <IdeaStatusBadge status={idea.status} />
                    </span>
                    <span className="mt-3 block font-black [overflow-wrap:anywhere]">{idea.title}</span>
                    <span className="mt-1 block text-sm text-semispe-blue-dark/75">
                      {idea.author?.name ?? 'Proponente não informado'}
                    </span>
                    <span className="mt-2 block text-xs text-semispe-blue-dark/60">
                      {IDEA_CATEGORY_LABEL[idea.category]} · {dateTime(idea.createdAt)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {pages > 1 && (
            <nav
              aria-label="Páginas de ideias"
              className="flex items-center justify-between gap-2 border-t border-semispe-blue-dark/10 p-4"
            >
              <button
                type="button"
                className={secondaryButtonClass}
                disabled={vm.filters.page <= 1 || vm.isSaving}
                onClick={() => vm.changeFilters({ page: vm.filters.page - 1 })}
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                Anterior
              </button>
              <span className="text-xs">
                Página {vm.filters.page} de {pages}
              </span>
              <button
                type="button"
                className={secondaryButtonClass}
                disabled={vm.filters.page >= pages || vm.isSaving}
                onClick={() => vm.changeFilters({ page: vm.filters.page + 1 })}
              >
                Próxima
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </nav>
          )}
        </section>
        {vm.selectedId &&
          (vm.detail.isPending ? (
            <p role="status" className="rounded-2xl bg-white p-7 text-sm shadow-sm">
              Carregando proposta…
            </p>
          ) : vm.detail.isError ? (
            <section
              role="alert"
              className="rounded-2xl bg-white p-6 text-sm shadow-sm ring-1 ring-semispe-blue-dark/10"
            >
              <p>{ideasAdminError(vm.detail.error)}</p>
              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  type="button"
                  className={secondaryButtonClass}
                  onClick={() => void vm.detail.refetch()}
                >
                  Tentar novamente
                </button>
                <button type="button" className={secondaryButtonClass} onClick={() => vm.select(null)}>
                  Fechar detalhes
                </button>
              </div>
            </section>
          ) : (
            <IdeaDetail
              key={vm.detail.data.id}
              idea={vm.detail.data}
              busy={vm.isSaving}
              reviewVersion={vm.reviewVersion}
              onReview={vm.requestReview}
              onClose={() => vm.select(null)}
            />
          ))}
      </div>
      {vm.pendingReview && (
        <ConfirmDialog
          id="idea-review"
          title="Confirmar análise da ideia?"
          confirmLabel="Registrar análise"
          busy={vm.isSaving}
          onConfirm={() => void vm.confirmReview()}
          onCancel={vm.cancelReview}
        >
          <p className="font-bold [overflow-wrap:anywhere]">
            #{vm.pendingReview.id} · {vm.pendingReview.title}
          </p>
          <p className="mt-3">
            {IDEA_STATUS_INFO[vm.pendingReview.input.expectedStatus].label} →{' '}
            {IDEA_STATUS_INFO[vm.pendingReview.input.status].label}
          </p>
          {vm.pendingReview.input.note && (
            <p className="mt-3 max-h-48 overflow-y-auto whitespace-pre-wrap rounded-xl bg-semispe-surface p-3 [overflow-wrap:anywhere]">
              {vm.pendingReview.input.note}
            </p>
          )}
          <p className="mt-3 text-xs text-semispe-blue-dark/65">
            A análise ficará no histórico. A observação é interna; o autor acompanha a etapa pelo portal.
          </p>
        </ConfirmDialog>
      )}
    </div>
  );
}
