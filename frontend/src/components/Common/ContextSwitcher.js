import React from 'react';
import styled from 'styled-components';
import { useLocation } from 'react-router-dom';
import { useAudit } from '../../context/AuditContext';
import { ChevronDown, ShieldCheck, HardHat, UserCircle } from 'lucide-react';

const SwitchWrapper = styled.div`
  position: relative;
  min-width: 200px;
`;

const SelectBox = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  background: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.2);
  padding: 8px 16px;
  border-radius: 12px;
  cursor: pointer;
  transition: all 0.2s;
  color: #fff;
  &:hover { background: rgba(255, 255, 255, 0.2); }
`;

const LabelGroup = styled.div`
  display: flex;
  flex-direction: column;
`;

const UnitName = styled.span`
  font-size: 13px;
  fontWeight: 700;
  line-height: 1.2;
`;

const RoleTag = styled.span`
  font-size: 10px;
  color: rgba(255, 255, 255, 0.8);
  text-transform: uppercase;
  letter-spacing: 0.5px;
`;

const Dropdown = styled.div`
  position: absolute;
  top: 110%;
  right: 0;
  width: 260px;
  background: #fff;
  border-radius: 14px;
  box-shadow: 0 10px 40px rgba(0,0,0,0.2);
  padding: 12px;
  z-index: 1000;
  display: flex;
  flex-direction: column;
  gap: 4px;
`;

const DropdownHeader = styled.div`
  padding: 8px 12px 12px;
  font-size: 11px;
  font-weight: 700;
  color: #64748b;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  border-bottom: 1px solid #f1f5f9;
  margin-bottom: 8px;
`;

const Option = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  border-radius: 10px;
  cursor: pointer;
  background: ${props => props.$active ? '#eff6ff' : 'transparent'};
  border: 1px solid ${props => props.$active ? '#bfdbfe' : 'transparent'};
  transition: all 0.2s;
  &:hover { background: #f8fafc; }
`;

const RoleSection = styled.div`
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid #f1f5f9;
  display: flex;
  flex-direction: column;
  gap: 4px;
`;

const RoleOption = styled.div`
  padding: 8px 12px;
  border-radius: 8px;
  font-size: 12px;
  font-weight: 600;
  color: ${props => props.$active ? '#1e40af' : '#64748b'};
  background: ${props => props.$active ? '#dbeafe' : 'transparent'};
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 8px;
  &:hover { background: ${props => props.$active ? '#dbeafe' : '#f1f5f9'}; }
`;

export default function ContextSwitcher() {
  const { availableContexts, activeContext, switchContext, switchRole, effectiveRole, loading } = useAudit();
  const [isOpen, setIsOpen] = React.useState(false);
  const location = useLocation();
  const email = localStorage.getItem('userEmail') || "";

  const isDashboard = location.pathname.startsWith('/dashboard');

  const storedRole = localStorage.getItem('userRole') || 'User';
  const userName = localStorage.getItem('userName') || 'User';
  const isSuperAdmin = (effectiveRole || storedRole).toLowerCase() === 'super admin';
  const isHQQA = (effectiveRole || storedRole).toLowerCase().includes('hq qa manager');

  // --- DYNAMIC CHECKS ---
  const isSystemAuditor = availableContexts.some(ctx => ctx.base_role === 'auditor' || ctx.permissions?.includes('auditor'));
  const isQMSCoord = availableContexts.some(ctx => ctx.base_role === 'qms_coordinator');
  // If the user has any 'Contexts'assigned in the database,or they are on Internal QA Manager,they can switc
  const canSwitchRoles = (storedRole === 'Internal Qa Manager' || effectiveRole === 'Internal QA Manager' || availableContexts.length > 0);
  const showDropdown = canSwitchRoles;

  if (loading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', color: '#fff', textAlign: 'right', opacity: 0.7 }}>
        <span style={{ fontSize: '10px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Loading...</span>
        <span style={{ fontSize: '13px', fontWeight: 800 }}>{storedRole}</span>
      </div>
    );
  }

  // Helper to render the identity labels
  const renderIdentity = () => (
    <LabelGroup>
      <UnitName>{userName || 'User'}</UnitName>
      <RoleTag>
        {effectiveRole || storedRole}
        {activeContext && activeContext.unit_name !== 'Global' && ` | ${activeContext.unit_name}`}
      </RoleTag>
    </LabelGroup>
  );

  // --- SUPER ADMIN OVERRIDE ---
  if (isSuperAdmin) {
    return (
      <SwitchWrapper>
        <SelectBox style={{ cursor: 'default', background: 'rgba(255, 255, 255, 0.15)', border: '1px solid rgba(255, 255, 255, 0.3)' }}>
          <ShieldCheck size={18} />
          {renderIdentity()}
        </SelectBox>
      </SwitchWrapper>
    );
  }

  // --- HQ QA MANAGER OVERRIDE ---
  if (isHQQA) {
    return (
      <SwitchWrapper>
        <SelectBox style={{ cursor: 'default', background: 'rgba(255, 255, 255, 0.15)', border: '1px solid rgba(255, 255, 255, 0.3)' }}>
          <UserCircle size={18} />
          {renderIdentity()}
        </SelectBox>
      </SwitchWrapper>
    );
  }

  // Determine Icon based on context
  const ContextIcon = activeContext 
    ? (activeContext.unit_type === 'hq_function' ? ShieldCheck : HardHat) 
    : UserCircle;

  // --- STANDARD USER (AUDITOR / AUDITEE / INTERNAL MGR) ---
  return (
    <SwitchWrapper onMouseLeave={() => setIsOpen(false)}>
      <SelectBox 
        onClick={() => showDropdown && setIsOpen(!isOpen)} 
        style={{ cursor: showDropdown ? 'pointer' : 'default' }}
      >
        <ContextIcon size={18} />
        {renderIdentity()}
        {showDropdown && (
          <ChevronDown size={14} style={{ marginLeft: 'auto', transform: isOpen ? 'rotate(180deg)' : 'none', transition: '0.2s' }} />
        )}
      </SelectBox>

      {isOpen && showDropdown && (
        <Dropdown>
           {availableContexts.length > 0 && (
             <>
               <DropdownHeader>Select a Project</DropdownHeader>
               {availableContexts.map(ctx => (
                 <Option key={ctx.unit_id} $active={activeContext?.unit_id === ctx.unit_id} onClick={() => { switchContext(ctx.unit_id); setIsOpen(false); }}>
                   <HardHat size={16} /> {ctx.unit_name}
                 </Option>
               ))}
             </>
           )}
           
           <RoleSection>
             <DropdownHeader>View As</DropdownHeader>
             <RoleOption 
               $active={effectiveRole === 'Internal QA Manager'} 
               onClick={() => { switchRole('Internal QA Manager'); setIsOpen(false); }}
             >
               <ShieldCheck size={14} /> Internal QA Manager
             </RoleOption>
             {isSystemAuditor && (
               <RoleOption 
                 $active={effectiveRole === 'Internal Auditor' || effectiveRole === 'Auditor'} 
                 onClick={() => { switchRole('Internal Auditor'); setIsOpen(false); }}
               >
                 <UserCircle size={14} /> Internal Auditor
               </RoleOption>
             )}
             {isQMSCoord && (
               <RoleOption 
                 $active={effectiveRole === 'QMS Coordinator (HQ Project)'} 
                 onClick={() => { switchRole('QMS Coordinator (HQ Project)'); setIsOpen(false); }}
               >
                 <HardHat size={14} /> QMS Coordinator
               </RoleOption>
             )}
           </RoleSection>
        </Dropdown>
      )}
    </SwitchWrapper>
  );
}
