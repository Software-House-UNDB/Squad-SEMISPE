import { useAdminContext } from '../../viewmodels/useAdminContext';
import { AdminIdeas } from '../components/admin/AdminIdeas';

export function AdminIdeasPage() {
  const context = useAdminContext();
  return <AdminIdeas {...context} />;
}
