import React, { createContext, useContext, useState, useEffect } from 'react';
import API from '../api/axios';
import { getRoleByEmail, getProjectForEmail, isProjectCoordinator, setUserContexts, fetchAssignments } from '../data/roleMapping';

const AuditContext = createContext();

export function AuditProvider({ children }) {
  const [availableContexts, setAvailableContexts] = useState([]);
  const [activeContext, setActiveContext] = useState(null);
  const [effectiveRole, setEffectiveRole] = useState(localStorage.getItem('userRole'));
  const [loading, setLoading] = useState(true);
  const [activeDelegations, setActiveDelegations] = useState([])
  const [activeDelegation, setActiveDelegation] = useState(null)
  const [upcomingDelegations, setUpcomingDelegations] = useState([])
  const [isUsingDelegation, setIsUsingDelegation] = useState(false)

  const fetchContexts = async () => {
    try {
      setLoading(true);
      const res = await API.get('/audit/profiles/my_contexts/', {
        headers: { Authorization: `Token ${localStorage.getItem('token')}` }
      });
      setAvailableContexts(res.data);
      setUserContexts(res.data);
      fetchAssignments();

      // Store the user's backend unit in localStorage for getProjectForEmail fallback
      const backendCtx = res.data.find(c => c.unit_name && c.unit_name !== "Global");
      if (backendCtx) {
        localStorage.setItem('backendUserUnit', backendCtx.unit_name);
      }

      // Default selection logic
      if (res.data.length > 0) {
        const savedId = localStorage.getItem('lastContextId');
        const savedName = localStorage.getItem('lastContextName');
        
        let found = null;
        if (savedId) {
          found = res.data.find(c => String(c.unit_id) === String(savedId));
        }
        
        // If no ID match or first login with a name preference (Auditee flow)
        if (!found && savedName) {
          found = res.data.find(c => c.unit_name === savedName);
          if (found) localStorage.setItem('lastContextId', found.unit_id);
        }

        setActiveContext(found || res.data[0]);
        if (!found) {
          localStorage.setItem('lastContextId', res.data[0].unit_id);
        }

        // Auto-sync internal manager flag for existing sessions
        const email = localStorage.getItem('userEmail');
        const currentRole = localStorage.getItem('userRole');
        const refinedRole = getRoleByEmail(email, currentRole);
        if (refinedRole.toLowerCase().includes('internal qa manager')) {
          localStorage.setItem('isInternalQAManagerAccount', 'true');
        }
      } else {
        // Fallback: If no DB contexts, check if they are mapped to a project in the frontend
        const email = localStorage.getItem('userEmail');
        const mappedProject = getProjectForEmail(email);
        
        if (mappedProject) {
          const isCoord = isProjectCoordinator(email, mappedProject);
          const mockContext = {
            unit_id: `mock-${mappedProject}`,
            unit_name: mappedProject,
            unit_type: 'project',
            base_role: isCoord ? 'qms_coordinator' : 'project_manager',
            permissions: isCoord ? ['internal_qa_manager'] : ['project_view']
          };
          setAvailableContexts([mockContext]);
          setUserContexts([mockContext]);
          setActiveContext(mockContext);
          
          const currentRole = localStorage.getItem('userRole');
          const refinedRole = getRoleByEmail(email, currentRole);
          if (refinedRole.toLowerCase().includes('internal qa manager')) {
            localStorage.setItem('isInternalQAManagerAccount', 'true');
          }
        } else {
          setActiveContext(null);
        }
      }
    } catch (err) {
      console.error("Failed to fetch audit contexts", err);
    } finally {
      setLoading(false);
    }
  };

  const switchContext = (ctxId) => {
    const found = availableContexts.find(c => String(c.unit_id) === String(ctxId));
    if (found) {
      setActiveContext(found);
      localStorage.setItem('lastContextId', ctxId);
      
      // Don't override role while using delegated role
      if (isUsingDelegation) return;
      
      const email = localStorage.getItem('userEmail');
      let baseRole = found.base_role.replace(/_/g, ' ');
      if (found.permissions.includes('internal_qa_manager')) baseRole = 'Internal QA Manager';
      else if (found.permissions.includes('hq_qa_manager')) baseRole = 'HQ QA Manager';
      else if (found.base_role === 'auditor') baseRole = 'Auditor';
      const refinedRole = getRoleByEmail(email, baseRole);
      
      setEffectiveRole(refinedRole);
      localStorage.setItem('userRole', refinedRole);
    }
  };

  const switchRole = (newRole) => {
    setEffectiveRole(newRole);
    localStorage.setItem('userRole', newRole);
  };

  // --- Client-side expiry: check if stored end_date has passed ---
  const checkClientExpiry = () => {
    const endDate = localStorage.getItem('activeDelegationEndDate');
    if (!endDate) return false;
    const today = new Date().toISOString().split('T')[0];
    if (today > endDate) {
      const original = localStorage.getItem('originalUserRole');
      if (original) {
        localStorage.setItem('userRole', original);
        setEffectiveRole(original);
      }
      setActiveDelegation(null);
      setIsUsingDelegation(false);
      localStorage.removeItem('originalUserRole');
      localStorage.removeItem('activeDelegationId');
      localStorage.removeItem('activeDelegationEndDate');
      return true;
    }
    return false;
  };

  const fetchActiveDelegations = async () => {
    try {
      const res = await API.get('/delegations/active/', {
        headers: { Authorization: `Token ${localStorage.getItem('token')}` }
      });
      const all = res.data;
      const upcoming = all.filter(d => d.is_upcoming);
      const active = all.filter(d => d.is_active);

      setUpcomingDelegations(upcoming);
      setActiveDelegations(active);

      // If we have a stored active delegation but it's gone from backend — revoked/expired
      if (activeDelegation) {
        const stillActive = active.find(d => d.id === activeDelegation.id);
        if (!stillActive) {
          const original = localStorage.getItem('originalUserRole') || effectiveRole;
          localStorage.setItem('userRole', original);
          setEffectiveRole(original);
          setActiveDelegation(null);
          setIsUsingDelegation(false);
          localStorage.removeItem('originalUserRole');
          localStorage.removeItem('activeDelegationId');
          localStorage.removeItem('activeDelegationEndDate');
          return;
        }
      }

      // Auto-restore: find delegation by stored ID, or auto-activate if new
      // Skip auto-activation if user explicitly ended a delegation
      if (localStorage.getItem('manualDelegationEnd')) {
        return;
      }
      if (active.length > 0 && !activeDelegation) {
        const delegationId = localStorage.getItem('activeDelegationId');
        if (delegationId) {
          const match = active.find(d => d.id === parseInt(delegationId));
          if (match) {
            setActiveDelegation(match);
            localStorage.setItem('activeDelegationEndDate', match.end_date);
            const storedRole = localStorage.getItem('userRole');
            setIsUsingDelegation(storedRole === match.delegator_role);
          } else {
            setActiveDelegation(null);
            setIsUsingDelegation(false);
            localStorage.removeItem('originalUserRole');
            localStorage.removeItem('activeDelegationId');
            localStorage.removeItem('activeDelegationEndDate');
          }
        } else {
          // New active delegation (just started) — auto-activate
          const first = active[0];
          const original = effectiveRole;
          localStorage.setItem('originalUserRole', original);
          localStorage.setItem('userRole', first.delegator_role);
          localStorage.setItem('activeDelegationId', first.id);
          localStorage.setItem('activeDelegationEndDate', first.end_date);
          setEffectiveRole(first.delegator_role);
          setActiveDelegation(first);
          setIsUsingDelegation(true);
        }
      }
    } catch (err) {
      console.error("Failed to fetch active delegations", err);
    }
  };

  const activateDelegation = (delegation) => {
    localStorage.removeItem('manualDelegationEnd');
    const original = effectiveRole;
    localStorage.setItem('originalUserRole', original);
    localStorage.setItem('userRole', delegation.delegator_role);
    localStorage.setItem('activeDelegationId', delegation.id);
    localStorage.setItem('activeDelegationEndDate', delegation.end_date);
    setEffectiveRole(delegation.delegator_role);
    setActiveDelegation(delegation);
    setIsUsingDelegation(true);
  };

  const switchToOwnRole = () => {
    const original = localStorage.getItem('originalUserRole');
    if (original) {
      setEffectiveRole(original);
      localStorage.setItem('userRole', original);
      setIsUsingDelegation(false);
    }
  };

  const switchToDelegatedRole = () => {
    if (activeDelegation) {
      setEffectiveRole(activeDelegation.delegator_role);
      localStorage.setItem('userRole', activeDelegation.delegator_role);
      setIsUsingDelegation(true);
    }
  };

  const deactivateDelegation = async () => {
    // Try to end the delegation on the backend
    if (activeDelegation) {
      try {
        await API.post(`/delegations/${activeDelegation.id}/end/`, {}, {
          headers: { Authorization: `Token ${localStorage.getItem('token')}` }
        });
        window.dispatchEvent(new CustomEvent('delegation-change', {
          detail: { action: 'end', delegationId: activeDelegation.id }
        }));
      } catch (_) {
        // Backend will also be handled by polling/fetchActiveDelegations
      }
    }
    localStorage.setItem('manualDelegationEnd', 'true');
    const original = localStorage.getItem('originalUserRole') || effectiveRole;
    localStorage.setItem('userRole', original);
    setEffectiveRole(original);
    setActiveDelegation(null);
    setIsUsingDelegation(false);
    localStorage.removeItem('originalUserRole');
    localStorage.removeItem('activeDelegationId');
    localStorage.removeItem('activeDelegationEndDate');
  };

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (token) {
      fetchContexts();
      checkClientExpiry();
      fetchActiveDelegations();
      const email = localStorage.getItem('userEmail');
      const currentRole = localStorage.getItem('userRole');
      const resolved = getRoleByEmail(email, currentRole);
      if (resolved) {
        setEffectiveRole(resolved);
        if (resolved !== currentRole) {
          localStorage.setItem('userRole', resolved);
        }
      }
      // Server-side role verification: override any localStorage tampering
      API.get('/profile/', {
        headers: { Authorization: `Token ${token}` }
      }).then(res => {
        const serverRole = res.data.role;
        const hasDelegation = localStorage.getItem('originalUserRole') !== null;
        if (!hasDelegation) {
          localStorage.setItem('userRole', serverRole);
          setEffectiveRole(serverRole);
        }
      }).catch(() => {});
    }
  }, []);

  // Periodic polling every 30s to detect expiration/revocation
  useEffect(() => {
    const interval = setInterval(() => {
      if (activeDelegation) {
        if (!checkClientExpiry()) fetchActiveDelegations();
      }
    }, 30000);
    return () => clearInterval(interval);
  }, [activeDelegation]);

  // Visibility change + cross-tab localStorage sync
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkClientExpiry();
        fetchActiveDelegations();
      }
    };
    const handleStorage = (e) => {
      if (e.key === 'activeDelegationId' && !e.newValue) {
        // Another tab cleared the delegation — deactivate
        setActiveDelegation(null);
        setIsUsingDelegation(false);
      }
      if (e.key === 'userRole') {
        setEffectiveRole(e.newValue);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('storage', handleStorage);

    let debounceTimer;
    const handler = () => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => { checkClientExpiry(); fetchActiveDelegations(); }, 400);
    };
    window.addEventListener('delegation-change', handler);

    return () => {
      clearTimeout(debounceTimer);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('delegation-change', handler);
    };
  }, [activeDelegation]);

  const canDo = (permission) => {
    const role = (effectiveRole || localStorage.getItem('userRole') || "").toLowerCase();
    const roleMap = {
      'super admin': '*',
      'hq qa manager': ['hq_qa_manager', 'auditor', 'view_reports'],
      'internal qa manager': ['internal_qa_manager', 'auditor', 'view_reports'],
      'auditor': ['auditor', 'conduct_audit'],
      'auditee': ['respond_audit', 'view_reports']
    };
    const allowed = roleMap[role] || [];
    if (allowed === '*') return true;
    if (allowed.includes(permission)) return true;
    return activeContext?.permissions?.includes(permission) || false;
  };

  return (
    <AuditContext.Provider value={{
      availableContexts,
      activeContext,
      effectiveRole,
      switchContext,
      switchRole,
      activeDelegations,
      activeDelegation,
      upcomingDelegations,
      isUsingDelegation,
      activateDelegation,
      switchToOwnRole,
      switchToDelegatedRole,
      deactivateDelegation,
      loading,
      refreshContexts: fetchContexts,
      canDo,
    }}>
      {children}
    </AuditContext.Provider>
  );
}

export const useAudit = () => useContext(AuditContext);
// End of file
