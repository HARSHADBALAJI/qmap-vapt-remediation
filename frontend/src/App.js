import React from 'react';
import { AuditProvider } from './context/AuditContext';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { LoginPage, RegisterPage, ForgotPasswordPage, ResetPasswordConfirmPage } from './pages/Auth/AuthPages';
import ProfilePage from './pages/Auth/ProfilePage';
import Dashboard from './pages/Dashboard/index';
import AuditPlan from './pages/AuditPlan/index';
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
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/audit-plan" element={<RequireRole roles={['HQ QA Manager', 'Internal QA Manager', 'Super Admin']}><AuditPlan /></RequireRole>} />
        <Route path="/audit-schedule" element={<AuditSchedule />} />
        <Route path="/auditee-response" element={<AuditeeResponse />} />
        <Route path="/conducting-audit" element={<RequireRole roles={['Auditor', 'HQ QA Manager', 'Internal QA Manager', 'Super Admin', 'Auditee', 'Dept HOD', 'Dept Coordinator']}><ConductingAudit /></RequireRole>} />
        <Route path="/report-generation" element={<RequireRole roles={['Auditor', 'HQ QA Manager', 'Internal QA Manager', 'Auditee', 'Super Admin']}><ReportGeneration /></RequireRole>} />
        <Route path="/admin/users" element={<RequireRole roles={['Super Admin']}><UserManagement /></RequireRole>} />
        <Route path="/admin/delegations" element={<RequireRole roles={['Super Admin']}><DelegationManagement /></RequireRole>} />
        <Route path="/admin/hq-functions" element={<RequireRole roles={['Super Admin']}><HqFunctionManagement /></RequireRole>} />
        <Route path="/admin/hq-projects" element={<RequireRole roles={['Super Admin']}><HqProjectManagement /></RequireRole>} />
        <Route path="/admin/departments" element={<RequireRole roles={['Super Admin']}><DepartmentManagement /></RequireRole>} />
      </Routes>
      </AuditProvider>
    </BrowserRouter>
  );
}

export default App;
