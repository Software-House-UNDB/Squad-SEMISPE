import { useAdminContext } from '../../viewmodels/useAdminContext';
import { AdminUsers } from '../components/admin/AdminUsers';

export function AdminUsersPage() {
  const context = useAdminContext();
  return <AdminUsers {...context} />;
}
