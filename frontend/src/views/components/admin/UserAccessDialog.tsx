import { ROLE_LABELS, type AdminUser, type UserAction } from '../../../models/admin-user.model';
import { ConfirmDialog } from './ConfirmDialog';

const COPY: Record<UserAction, { title: (name: string) => string; text: string; confirm: string; danger?: boolean }> = {
  promote: {
    title: (name) => `Promover ${name}?`,
    text: 'A conta passa a ter acesso total ao painel de administração, inclusive à gestão de usuários.',
    confirm: 'Promover a administrador',
  },
  demote: {
    title: (name) => `Tornar ${name} usuário comum?`,
    text: 'A conta perde o acesso ao painel e as sessões abertas serão encerradas.',
    confirm: 'Tornar usuário comum',
    danger: true,
  },
  deactivate: {
    title: (name) => `Desativar a conta de ${name}?`,
    text: 'O login será bloqueado e as sessões abertas serão encerradas. Reservas e ideias continuam registradas.',
    confirm: 'Desativar conta',
    danger: true,
  },
  reactivate: {
    title: (name) => `Reativar a conta de ${name}?`,
    text: 'A pessoa volta a poder entrar com o mesmo e-mail e senha.',
    confirm: 'Reativar conta',
  },
};

export function UserAccessDialog({
  action,
  user,
  busy,
  onConfirm,
  onCancel,
}: {
  action: UserAction;
  user: AdminUser;
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const copy = COPY[action];
  return (
    <ConfirmDialog
      id="user-access"
      title={copy.title(user.name)}
      busy={busy}
      confirmLabel={copy.confirm}
      danger={copy.danger}
      onConfirm={onConfirm}
      onCancel={onCancel}
    >
      <p>{copy.text}</p>
      <p className="mt-2 text-xs text-semispe-blue-dark/65">
        {user.email} · perfil atual: {ROLE_LABELS[user.role]}. A mudança fica registrada no histórico de acesso.
      </p>
    </ConfirmDialog>
  );
}
