import { useAdminContext } from '../../viewmodels/useAdminContext';
import { AdminSpaces } from '../components/admin/AdminSpaces';

export function AdminSpacesPage() {
  const context = useAdminContext();
  return <AdminSpaces {...context} />;
}
