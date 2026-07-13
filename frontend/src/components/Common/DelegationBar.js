import { useAudit } from '../../context/AuditContext';
import { useLocation } from 'react-router-dom';

export default function DelegationBar() {
  const {
    activeDelegation, activeDelegations, upcomingDelegations,
    isUsingDelegation, activateDelegation,
    switchToOwnRole, switchToDelegatedRole, deactivateDelegation
  } = useAudit();
  const location = useLocation();

  const isLoginPage = location.pathname === '/login' || location.pathname === '/register'
    || location.pathname === '/forgot-password' || location.pathname === '/reset-password-confirm';

  if (isLoginPage) return null;

  return (
    <>
      {upcomingDelegations.length > 0 && (
        <div style={{
          background: 'linear-gradient(135deg, #0d9488, #14b8a6)',
          padding: '8px 40px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          color: '#fff',
          fontSize: '0.8rem',
          fontWeight: 500,
          zIndex: 999,
          position: 'relative',
        }}>
          <span>
            You have {upcomingDelegations.length} upcoming delegation{upcomingDelegations.length > 1 ? 's' : ''}:
            {upcomingDelegations.map((d, i) => (
              <span key={d.id}>
                {i > 0 && ', '}
                <strong>{d.delegator_name}</strong> ({d.delegator_role}) from{' '}
                {new Date(d.start_date + 'T00:00:00').toLocaleDateString('en-GB')} to{' '}
                {new Date(d.end_date + 'T00:00:00').toLocaleDateString('en-GB')}
              </span>
            ))}
          </span>
        </div>
      )}

      {activeDelegation && (
        <div style={{
          background: isUsingDelegation
            ? 'linear-gradient(135deg, #1e40af, #3b82f6)'
            : 'linear-gradient(135deg, #7c3aed, #8b5cf6)',
          padding: '10px 40px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          color: '#fff',
          fontSize: '0.85rem',
          fontWeight: 500,
          zIndex: 999,
          position: 'relative',
        }}>
          <span>
            {isUsingDelegation ? (
              <>Acting as <strong>{activeDelegation.delegator_name}</strong> ({activeDelegation.delegator_role})</>
            ) : (
              <>Delegation from <strong>{activeDelegation.delegator_name}</strong> ({activeDelegation.delegator_role}) is active</>
            )}
            {' — '}until{' '}
            {new Date(activeDelegation.end_date + 'T00:00:00').toLocaleDateString('en-GB')}
          </span>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            {activeDelegations.length > 1 && (
              <select
                value={activeDelegation.id}
                onChange={e => {
                  const d = activeDelegations.find(d => d.id === Number(e.target.value));
                  if (d) activateDelegation(d);
                }}
                style={{
                  padding: '4px 8px', borderRadius: 6, border: '1px solid rgba(255,255,255,0.3)',
                  background: 'rgba(255,255,255,0.15)', color: '#fff', fontSize: '0.78rem',
                  cursor: 'pointer', outline: 'none',
                }}
              >
                {activeDelegations.map(d => (
                  <option key={d.id} value={d.id} style={{ color: '#000' }}>
                    {d.delegator_name} ({d.delegator_role})
                  </option>
                ))}
              </select>
            )}
            {isUsingDelegation ? (
              <button
                onClick={switchToOwnRole}
                style={{
                  background: 'rgba(255,255,255,0.2)',
                  border: '1px solid rgba(255,255,255,0.3)',
                  borderRadius: 6, padding: '4px 12px',
                  color: '#fff', cursor: 'pointer', fontSize: '0.78rem',
                  fontWeight: 600,
                }}
              >
                Switch to My Role
              </button>
            ) : (
              <button
                onClick={switchToDelegatedRole}
                style={{
                  background: 'rgba(255,255,255,0.2)',
                  border: '1px solid rgba(255,255,255,0.3)',
                  borderRadius: 6, padding: '4px 12px',
                  color: '#fff', cursor: 'pointer', fontSize: '0.78rem',
                  fontWeight: 600,
                }}
              >
                Use Delegated Role
              </button>
            )}
            <button
              onClick={deactivateDelegation}
              style={{
                background: 'rgba(239,68,68,0.3)',
                border: '1px solid rgba(239,68,68,0.5)',
                borderRadius: 6, padding: '4px 12px',
                color: '#fff', cursor: 'pointer', fontSize: '0.78rem',
                fontWeight: 600,
              }}
            >
              End Delegation
            </button>
          </div>
        </div>
      )}
    </>
  );
}
