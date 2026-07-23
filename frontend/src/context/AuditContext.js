import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import API from '../api/axios';
import { getProjectForEmail, isProjectCoordinator, setUserContexts, fetchAssignments } from '../data/roleMapping';

const AuditContext = createContext();

export function AuditProvider({ children }) {
  const [availableContexts, setAvailableContexts] = useState([]);
  const [activeContext, setActiveContext] = useState(null);
  const [effectiveRole, setEffectiveRole] = useState(null);
  const [serverRole, setServerRole] = useState(null);
  const [userName, setUserName] = useState('');
  const [userEmail, setUserEmail] = useState('');
  const [loading, setLoading] = useState(true);
  const [activeDelegations, setActiveDelegations] = useState([])
  const [activeDelegation, setActiveDelegation] = useState(null)
  const [upcomingDelegations, setUpcomingDelegations] = useState([])
  const [isUsingDelegation, setIsUsingDelegation] = useState(false)
  const originalRoleRef = useRef(null);

  const fetchContexts = async (roleFromProfile) => {
    try {
      const res = await API.get('/audit/profiles/my_contexts/', {
        headers: { Authorization: `Token ${localStorage.getItem('token')}` }
      });
      setAvailableContexts(res.data);
      setUserContexts(res.data);
      fetchAssignments();

      const backendCtx = res.data.find(c => c.unit_name && c.unit_name !== "Global");
      if (backendCtx) {
        localStorage.setItem('backendUserUnit', backendCtx.unit_name);
      }

      if (res.data.length > 0) {
        const savedId = localStorage.getItem('lastContextId');
        const savedName = localStorage.getItem('lastContextName');
        
        let found = null;
        if (savedId) {
          found = res.data.find(c => String(c.unit_id) === String(savedId));
        }
        
        if (!found && savedName) {
          found = res.data.find(c => c.unit_name === savedName);
          if (found) localStorage.setItem('lastContextId', found.unit_id);
        }

        setActiveContext(found || res.data[0]);
        if (!found) {
          localStorage.setItem('lastContextId', res.data[0].unit_id);
        }
      } else {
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
        } else {
          setActiveContext(null);
        }
      }
    } catch (err) {
      console.error("Failed to fetch audit contexts", err);
    }
  };

  const switchContext = (ctxId) => {
    const found = availableContexts.find(c => String(c.unit_id) === String(ctxId));
    if (found) {
      setActiveContext(found);
      localStorage.setItem('lastContextId', ctxId);
      
      if (isUsingDelegation) return;
      
      let baseRole = found.base_role.replace(/_/g, ' ');
      if (found.permissions.includes('internal_qa_manager')) baseRole = 'Internal QA Manager';
      else if (found.permissions.includes('hq_qa_manager')) baseRole = 'HQ QA Manager';
      else if (found.base_role === 'auditor') baseRole = 'Auditor';
      
      setEffectiveRole(baseRole);
    }
  };

  const switchRole = (newRole) => {
    setEffectiveRole(newRole);
  };

  const checkClientExpiry = () => {
    const endDate = localStorage.getItem('activeDelegationEndDate');
    if (!endDate) return false;
    const today = new Date().toISOString().split('T')[0];
    if (today > endDate) {
      if (originalRoleRef.current) {
        setEffectiveRole(originalRoleRef.current);
      }
      setActiveDelegation(null);
      setIsUsingDelegation(false);
      originalRoleRef.current = null;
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

      if (activeDelegation) {
        const stillActive = active.find(d => d.id === activeDelegation.id);
        if (!stillActive) {
          if (originalRoleRef.current) {
            setEffectiveRole(originalRoleRef.current);
          }
          setActiveDelegation(null);
          setIsUsingDelegation(false);
          originalRoleRef.current = null;
          localStorage.removeItem('activeDelegationId');
          localStorage.removeItem('activeDelegationEndDate');
          return;
        }
      }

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
            const usingDelegated = effectiveRole === match.delegator_role;
            setIsUsingDelegation(usingDelegated);
          } else {
            setActiveDelegation(null);
            setIsUsingDelegation(false);
            originalRoleRef.current = null;
            localStorage.removeItem('activeDelegationId');
            localStorage.removeItem('activeDelegationEndDate');
          }
        } else {
          const first = active[0];
          originalRoleRef.current = effectiveRole;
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
    originalRoleRef.current = effectiveRole;
    localStorage.setItem('activeDelegationId', delegation.id);
    localStorage.setItem('activeDelegationEndDate', delegation.end_date);
    setEffectiveRole(delegation.delegator_role);
    setActiveDelegation(delegation);
    setIsUsingDelegation(true);
  };

  const switchToOwnRole = () => {
    if (originalRoleRef.current) {
      setEffectiveRole(originalRoleRef.current);
      setIsUsingDelegation(false);
    }
  };

  const switchToDelegatedRole = () => {
    if (activeDelegation) {
      setEffectiveRole(activeDelegation.delegator_role);
      setIsUsingDelegation(true);
    }
  };

  const deactivateDelegation = async () => {
    if (activeDelegation) {
      try {
        await API.post(`/delegations/${activeDelegation.id}/end/`, {}, {
          headers: { Authorization: `Token ${localStorage.getItem('token')}` }
        });
        window.dispatchEvent(new CustomEvent('delegation-change', {
          detail: { action: 'end', delegationId: activeDelegation.id }
        }));
      } catch (_) {}
    }
    localStorage.setItem('manualDelegationEnd', 'true');
    if (originalRoleRef.current) {
      setEffectiveRole(originalRoleRef.current);
    }
    setActiveDelegation(null);
    setIsUsingDelegation(false);
    originalRoleRef.current = null;
    localStorage.removeItem('activeDelegationId');
    localStorage.removeItem('activeDelegationEndDate');
  };

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      setLoading(false);
      return;
    }

    let cancelled = false;

    const initAuth = async () => {
      try {
        const profileRes = await API.get('/profile/', {
          headers: { Authorization: `Token ${token}` }
        });
        if (cancelled) return;

        const data = profileRes.data;
        const role = data.role;
        const email = data.email || '';
        const name = data.full_name || email;

        setServerRole(role);
        setEffectiveRole(role);
        setUserEmail(email);
        setUserName(name);
        localStorage.setItem('userEmail', email);
        localStorage.setItem('userName', name);
        if (data.unit_name) {
          localStorage.setItem('backendUserUnit', data.unit_name);
          localStorage.setItem('userUnit', data.unit_name);
        }

        await fetchContexts(role);
        if (!cancelled) {
          fetchActiveDelegations();
        }
      } catch (err) {
        if (!cancelled) {
          localStorage.clear();
          window.location.href = '/login';
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    initAuth();

    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      if (activeDelegation) {
        if (!checkClientExpiry()) fetchActiveDelegations();
      }
    }, 30000);
    return () => clearInterval(interval);
  }, [activeDelegation]);

  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkClientExpiry();
        fetchActiveDelegations();
      }
    };
    const handleStorage = (e) => {
      if (e.key === 'activeDelegationId' && !e.newValue) {
        setActiveDelegation(null);
        setIsUsingDelegation(false);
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
    const role = (effectiveRole || "").toLowerCase();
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
      serverRole,
      userName,
      userEmail,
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
