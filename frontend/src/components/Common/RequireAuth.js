import { Navigate } from 'react-router-dom';
import { useAudit } from '../../context/AuditContext';

export default function RequireAuth({ children }) {
  const { loading, effectiveRole } = useAudit();
  const token = localStorage.getItem('token');

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  if (loading || effectiveRole === null) {
    return null;
  }

  return children;
}
