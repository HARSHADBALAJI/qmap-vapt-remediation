import React from 'react';
import { AuditProvider } from './context/AuditContext';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { LoginPage, RegisterPage, ForgotPasswordPage, ResetPasswordConfirmPage } from './pages/Auth/AuthPages';
import ProfilePage from './pages/Auth/ProfilePage';
import Dashboard from './pages/Dashboard/index';
import AuditPlan from './pages/AuditPlan/index';
import AssignAuditor from './pages/AuditPlan/AssignAuditor';
import UserManagement from './pages/Admin/UserManagement';
import DelegationManagement from './pages/Admin/DelegationManagement';
import HqFunctionManagement from './pages/Admin/HqFunctionManagement';
import HqProjectManagement from './pages/Admin/HqProjectManagement';
import DepartmentManagement from './pages/Admin/DepartmentManagement';
// import AuditMatrix from './pages/AuditPlan/AuditMatrix';
import AuditSchedule from './pages/AuditSchedule/index';
import AuditeeResponse from './pages/AuditSchedule/AuditeeResponse';
import ConductingAudit from "./pages/ConductingAudit/index";
import ReportGeneration from "./pages/ReportGeneration/index";
import RequireRole from './components/Common/RequireRole';
import RequireAuth from './components/Common/RequireAuth';
import DelegationBar from './components/Common/DelegationBar';

function App() {
  return (
    <BrowserRouter>
      <AuditProvider>
        <DelegationBar />
        <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password-confirm" element={<ResetPasswordConfirmPage />} />
        <Route path="/profile" element={<RequireAuth><ProfilePage /></RequireAuth>} />
        <Route path="/dashboard" element={<RequireAuth><Dashboard /></RequireAuth>} />
        <Route path="/audit-plan" element={<RequireAuth><RequireRole roles={['HQ QA Manager', 'Internal QA Manager', 'Super Admin']}><AuditPlan /></RequireRole></RequireAuth>} />
        <Route path="/assign-auditor" element={<RequireAuth><RequireRole roles={['HQ QA Manager', 'Internal QA Manager', 'Super Admin']}><AssignAuditor /></RequireRole></RequireAuth>} />
        <Route path="/audit-schedule" element={<RequireAuth><AuditSchedule /></RequireAuth>} />
        <Route path="/auditee-response" element={<RequireAuth><AuditeeResponse /></RequireAuth>} />
        <Route path="/conducting-audit" element={<RequireAuth><RequireRole roles={['Auditor', 'HQ QA Manager', 'Internal QA Manager', 'Super Admin', 'Auditee', 'Dept HOD', 'Dept Coordinator']}><ConductingAudit /></RequireRole></RequireAuth>} />
        <Route path="/report-generation" element={<RequireAuth><RequireRole roles={['Auditor', 'HQ QA Manager', 'Internal QA Manager', 'Auditee', 'Super Admin']}><ReportGeneration /></RequireRole></RequireAuth>} />
        <Route path="/admin/users" element={<RequireAuth><RequireRole roles={['Super Admin']}><UserManagement /></RequireRole></RequireAuth>} />
        <Route path="/admin/delegations" element={<RequireAuth><RequireRole roles={['Super Admin']}><DelegationManagement /></RequireRole></RequireAuth>} />
        <Route path="/admin/hq-functions" element={<RequireAuth><RequireRole roles={['Super Admin']}><HqFunctionManagement /></RequireRole></RequireAuth>} />
        <Route path="/admin/hq-projects" element={<RequireAuth><RequireRole roles={['Super Admin']}><HqProjectManagement /></RequireRole></RequireAuth>} />
        <Route path="/admin/departments" element={<RequireAuth><RequireRole roles={['Super Admin']}><DepartmentManagement /></RequireRole></RequireAuth>} />
      </Routes>
      </AuditProvider>
    </BrowserRouter>
  );
}

export default App;
