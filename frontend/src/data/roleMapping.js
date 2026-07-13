import API from '../api/axios';

let _userContexts = [];
let _assignments = [];

export const setUserContexts = (contexts) => {
  _userContexts = contexts || [];
};

export const setAssignments = (data) => {
  _assignments = data || [];
};

export const fetchAssignments = async () => {
  try {
    const res = await API.get('/audit/assignments/');
    _assignments = res.data || [];
    return _assignments;
  } catch {
    _assignments = [];
    return [];
  }
};

const _findAssignment = (email) => {
  if (!email || _assignments.length === 0) return null;
  const e = email.toLowerCase().trim();
  return _assignments.find(a => (a.user_email || '').toLowerCase().trim() === e) || null;
};

const _findAssignments = (email) => {
  if (!email || _assignments.length === 0) return [];
  const e = email.toLowerCase().trim();
  return _assignments.filter(a => (a.user_email || '').toLowerCase().trim() === e);
};

export const getUserRole = (rawRole) => {
  const r = (rawRole || "").toLowerCase();
  if (r === "super admin") return "super_admin";
  if (r.includes("qa manager")) return "qa_manager";
  if (r.includes("auditor")) return "auditor";
  return "auditee";
};

const BACKEND_ROLES = ['Super Admin', 'HQ QA Manager', 'Internal QA Manager', 'Auditor', 'Auditee'];

const ROLE_DISPLAY_MAP = {
  'project_manager': 'Project Manager (HQ Project)',
  'qms_coordinator': 'QMS Coordinator (HQ Project)',
  'hq_hod': 'HQ Function HOD',
  'hq_coordinator': 'HQ Function Coordinator',
  'hod': 'Dept HOD',
  'coordinator': 'Dept Coordinator',
  'internal_qa_manager': 'Internal QA Manager',
};

export const getRoleByEmail = (email, currentRole = "") => {
  if (!email) return currentRole || "User";

  if (currentRole && BACKEND_ROLES.includes(currentRole)) {
    return currentRole;
  }

  if (currentRole && currentRole.includes('(')) {
    return currentRole;
  }

  if (_assignments.length > 0) {
    const assignment = _findAssignment(email);
    if (assignment && ROLE_DISPLAY_MAP[assignment.role]) {
      return ROLE_DISPLAY_MAP[assignment.role];
    }
  }

  return currentRole;
};

export const getProjectForEmail = (email) => {
  if (!email) return null;

  if (_userContexts.length > 0) {
    for (const ctx of _userContexts) {
      if (ctx.unit_name && ctx.unit_name !== "Global") {
        return ctx.unit_name;
      }
    }
  }

  const backendUnit = localStorage.getItem('backendUserUnit');
  if (backendUnit) return backendUnit;

  if (_assignments.length > 0) {
    const userAssignments = _findAssignments(email);
    for (const a of userAssignments) {
      if (a.unit_name) return a.unit_name;
    }
  }

  return null;
};

export const isProjectCoordinator = (email, projectName) => {
  if (!email || !projectName) return false;
  const p = projectName.toLowerCase().trim();

  if (_assignments.length > 0) {
    const userAssignments = _findAssignments(email);
    for (const a of userAssignments) {
      if ((a.unit_name || '').toLowerCase().trim() === p &&
          (a.role === 'qms_coordinator' || a.role === 'internal_qa_manager')) {
        return true;
      }
    }
  }

  return false;
};

export const getAllStakeholdersForAudit = (projectName, departmentName) => {
  const emails = new Set();
  if (!projectName) return [];

  const p = projectName.toUpperCase().trim();
  const d = (departmentName || "").trim();

  if (_assignments.length > 0) {
    const relevant = _assignments.filter(a => {
      const unitMatch = a.unit_name && a.unit_name.toUpperCase().trim() === p;
      const deptMatch = !d || (a.department_name || '').toUpperCase().trim() === d.toUpperCase().trim();
      const roleMatch = ['project_manager', 'qms_coordinator', 'hod', 'coordinator'].includes(a.role);
      return unitMatch && deptMatch && roleMatch;
    });
    for (const a of relevant) {
      if (a.user_email) emails.add(a.user_email.toLowerCase().trim());
    }
    if (emails.size > 0) return Array.from(emails);
  }

  return Array.from(emails);
};
