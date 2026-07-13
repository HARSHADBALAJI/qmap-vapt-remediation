import { Navigate } from 'react-router-dom';
import { useAudit } from '../../context/AuditContext';

export default function RequireRole({ roles, children }) {
  const { effectiveRole } = useAudit();
  const token = localStorage.getItem('token');
  const userRole = effectiveRole || localStorage.getItem('userRole');

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  if ((userRole || '').toLowerCase() === 'super admin') {
    return children;
  }

  if (!roles.some(r => r.toLowerCase() === (userRole || '').toLowerCase())) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}
