import { Navigate } from 'react-router-dom';
import { useAudit } from '../../context/AuditContext';

export default function RequireRole({ roles, children }) {
  const { effectiveRole, loading } = useAudit();
  const token = localStorage.getItem('token');

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  if (loading || effectiveRole === null) {
    return null;
  }

  if (effectiveRole.toLowerCase() === 'super admin') {
    return children;
  }

  if (!roles.some(r => r.toLowerCase() === effectiveRole.toLowerCase())) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}
