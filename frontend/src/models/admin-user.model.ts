import type { UserAccount, UserRole } from './auth.model';

/** Conta como volta de GET /api/users (sem senha nem tokenVersion) */
export interface AdminUser extends UserAccount {
  /** null = ativa */
  deactivatedAt: string | null;
  createdAt: string;
}

export interface UserPage {
  items: AdminUser[];
  total: number;
  page: number;
  limit: number;
}

export interface UserFilters {
  search: string;
  role: 'all' | UserRole;
  status: 'all' | 'active' | 'inactive';
  page: number;
}

export type AccessAction = 'promoted' | 'demoted' | 'deactivated' | 'reactivated';

export interface AccessEvent {
  id: number;
  action: AccessAction;
  createdAt: string;
  actor: { id: number; name: string } | null;
}

export interface UserAccessDetails {
  reservations: number;
  ideas: number;
  events: AccessEvent[];
}

/** Rótulos centralizados: um perfil novo entra aqui e no enum do back-end */
export const ROLE_LABELS: Record<UserRole, string> = {
  user: 'Usuário',
  admin: 'Administrador',
};

export const ACCESS_ACTION_LABELS: Record<AccessAction, string> = {
  promoted: 'Promovida a administradora',
  demoted: 'Tornada usuária comum',
  deactivated: 'Desativada',
  reactivated: 'Reativada',
};

export type UserAction = 'promote' | 'demote' | 'deactivate' | 'reactivate';

/** Ações que o admin logado pode fazer nesta conta; nenhuma na própria */
export function availableActions(user: AdminUser, accountId: number): UserAction[] {
  if (user.id === accountId) return [];
  const actions: UserAction[] = [];
  if (user.role === 'admin') actions.push('demote');
  else if (!user.deactivatedAt) actions.push('promote');
  actions.push(user.deactivatedAt ? 'reactivate' : 'deactivate');
  return actions;
}
