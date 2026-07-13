import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import API from '../../api/axios';
import Select from 'react-select';
import styled, { keyframes } from 'styled-components';
import DatePicker from 'react-datepicker';
import "react-datepicker/dist/react-datepicker.css";
import { 
  Calendar, Check, UserPlus, ChevronRight, Layout, 
  Search, PlusCircle, Trash2
} from 'lucide-react';
import { useDynamicMasterData } from '../../hooks/useDynamicMasterData';
import { useAudit } from "../../context/AuditContext";
import { isProjectCoordinator, getProjectForEmail } from '../../data/roleMapping';

// ─── Animations ───────────────────────────────────────────────────────────────
const fadeUp = keyframes`
  from { opacity: 0; transform: translateY(16px); }
  to   { opacity: 1; transform: translateY(0); }
`;

// ─── Layout ───────────────────────────────────────────────────────────────────
const Page = styled.div`
  min-height: 100vh;
  background: #f0f4f8;
  font-family: 'Segoe UI', system-ui, sans-serif;
  display: flex;
  flex-direction: column;
`;

const Header = styled.header`
  background: linear-gradient(90deg, #0d47a1 0%, #1976d2 60%, #42a5f5 100%);
  padding: 0 40px;
  height: 68px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  box-shadow: 0 2px 12px rgba(13,71,161,0.3);
`;

const HeaderTitle = styled.h1`
  color: #ffffff;
  font-size: 1.3rem;
  font-weight: 700;
  margin: 0;
`;

const HeaderRight = styled.div`
  display: flex;
  align-items: center;
  gap: 16px;
`;


const HeaderBtn = styled.button`
  background: rgba(255,255,255,0.1);
  border: 1px solid rgba(255,255,255,0.3);
  color: #ffffff;
  padding: 6px 16px;
  border-radius: 8px;
  font-size: 0.85rem;
  cursor: pointer;
  &:hover { background: rgba(255,255,255,0.2); }
`;

const Content = styled.main`
  flex: 1;
  padding: 40px;
  max-width: 860px;
  margin: 0 auto;
  width: 100%;
`;

// ─── Progress Steps ───────────────────────────────────────────────────────────
const StepsRow = styled.div`
  display: flex;
  align-items: center;
  margin-bottom: 36px;
  animation: ${fadeUp} 0.3s ease;
`;

const StepItem = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
`;

const StepCircle = styled.div`
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: ${({ $active, $done }) =>
    $done ? '#00695c' : $active ? '#1565c0' : '#d0d8e8'};
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.85rem;
  font-weight: 700;
  flex-shrink: 0;
  transition: background 0.3s;
`;

const StepLabel = styled.span`
  font-size: 0.8rem;
  font-weight: 600;
  color: ${({ $active, $done }) =>
    $done ? '#00695c' : $active ? '#1565c0' : '#9eaabf'};
  white-space: nowrap;
`;

const StepLine = styled.div`
  flex: 1;
  height: 2px;
  background: ${({ $done }) => ($done ? '#00695c' : '#d0d8e8')};
  margin: 0 8px;
  transition: background 0.3s;
`;

// ─── Card ─────────────────────────────────────────────────────────────────────
const Card = styled.div`
  background: #ffffff;
  border-radius: 16px;
  box-shadow: 0 2px 16px rgba(0,0,0,0.07);
  padding: 36px 40px;
  animation: ${fadeUp} 0.4s ease;
`;

const CardTitle = styled.h2`
  color: #0d47a1;
  font-size: 1.25rem;
  font-weight: 700;
  margin: 0 0 6px;
`;

const CardSub = styled.p`
  color: #5a6a7a;
  font-size: 0.88rem;
  margin: 0 0 28px;
`;

const SavedPlansHeader = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 48px;
  margin-bottom: 20px;
  animation: ${fadeUp} 0.5s ease;
`;

const SavedPlanList = styled.div`
  display: grid;
  gap: 16px;
  margin-bottom: 60px;
  animation: ${fadeUp} 0.6s ease;
`;

const SavedPlanCard = styled.div`
  background: white;
  border-radius: 12px;
  padding: 20px;
  border: 1px solid #e0e7ef;
  display: flex;
  justify-content: space-between;
  align-items: center;
  transition: all 0.2s;
  cursor: pointer;
  position: relative;
  overflow: hidden;
  &:hover {
    border-color: #1565c0;
    box-shadow: 0 4px 12px rgba(0,0,0,0.06);
    transform: translateY(-2px);
  }
`;

const PlanContent = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
`;

const PlanType = styled.span`
  font-size: 0.7rem;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  color: ${({ $isHQ }) => ($isHQ ? '#7e22ce' : '#1565c0')};
  background: ${({ $isHQ }) => ($isHQ ? '#f5f3ff' : '#eff6ff')};
  padding: 2px 8px;
  border-radius: 4px;
  width: fit-content;
`;

const PlanTitle = styled.div`
  font-size: 0.95rem;
  font-weight: 700;
  color: #1a2332;
`;

const PlanMeta = styled.div`
  font-size: 0.8rem;
  color: #6b7280;
  display: flex;
  gap: 12px;
  align-items: center;
`;

const PlanAction = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  color: #1565c0;
  font-weight: 600;
  font-size: 0.85rem;
`;

const Divider = styled.hr`
  border: none;
  border-top: 1px solid #e8eef4;
  margin: 0 0 28px;
`;

// ─── Form Elements ────────────────────────────────────────────────────────────
const FormGroup = styled.div`
  margin-bottom: 24px;
`;

const Label = styled.label`
  display: block;
  font-size: 0.85rem;
  font-weight: 600;
  color: #1a2332;
  margin-bottom: 8px;
  text-transform: uppercase;
  letter-spacing: 0.4px;
`;

const Required = styled.span`
  color: #d32f2f;
  margin-left: 3px;
`;

const ErrorMsg = styled.span`
  display: block;
  color: #d32f2f;
  font-size: 0.78rem;
  margin-top: 5px;
`;

// ─── Type of Audit selector cards ────────────────────────────────────────────
const TypeGrid = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
`;

const TypeCard = styled.div`
  border: 2px solid ${({ $selected }) => ($selected ? '#1565c0' : '#d0d8e8')};
  border-radius: 12px;
  padding: 20px;
  cursor: pointer;
  background: ${({ $selected }) => ($selected ? '#e3f2fd' : '#fafbfd')};
  transition: all 0.2s;
  text-align: center;

  &:hover {
    border-color: #1565c0;
    background: #f0f7ff;
  }
`;


const TypeTitle = styled.div`
  font-weight: 700;
  color: #0d47a1;
  font-size: 0.95rem;
  margin-bottom: 4px;
`;

const TypeDesc = styled.div`
  font-size: 0.78rem;
  color: #5a6a7a;
`;

// ─── Add new item input ───────────────────────────────────────────────────────
const AddRow = styled.div`
  display: flex;
  gap: 10px;
  margin-top: 10px;
`;

const AddInput = styled.input`
  flex: 1;
  padding: 10px 14px;
  border: 1.5px solid #d0d8e8;
  border-radius: 8px;
  font-size: 0.9rem;
  outline: none;
  &:focus { border-color: #1565c0; }
`;

const AddBtn = styled.button`
  padding: 10px 18px;
  background: #e3f2fd;
  color: #1565c0;
  border: 1.5px solid #1565c0;
  border-radius: 8px;
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  &:hover { background: #bbdefb; }
`;

// ─── Refined Month-Year Picker ───────────────────────────────────────────────

// ─── Navigation Buttons ───────────────────────────────────────────────────────
const NavRow = styled.div`
  display: flex;
  justify-content: space-between;
  margin-top: 32px;
  gap: 16px;
`;

const BackButton = styled.button`
  padding: 12px 32px;
  background: #ffffff;
  color: #1565c0;
  border: 2px solid #1565c0;
  border-radius: 10px;
  font-size: 0.95rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
  &:hover { background: #e3f2fd; }
`;

const NextButton = styled.button`
  padding: 12px 40px;
  background: linear-gradient(135deg, #1565c0, #1976d2);
  color: #ffffff;
  border: none;
  border-radius: 10px;
  font-size: 0.95rem;
  font-weight: 600;
  cursor: pointer;
  box-shadow: 0 4px 14px rgba(21,101,192,0.3);
  transition: all 0.2s;
  &:hover {
    background: linear-gradient(135deg, #0d47a1, #1565c0);
    transform: translateY(-1px);
  }
`;

// ─── Success View Components ──────────────────────────────────────────────────
const SuccessCard = styled.div`
  text-align: center;
  padding: 20px 0;
  animation: ${fadeUp} 0.5s ease;
`;

const SuccessIcon = styled.div`
  width: 80px;
  height: 80px;
  background: #e8f5e9;
  color: #2e7d32;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto 24px;
  font-size: 40px;
  box-shadow: 0 4px 12px rgba(46,125,50,0.15);
`;

const DetailRow = styled.div`
  display: flex;
  justify-content: space-between;
  padding: 14px 0;
  border-bottom: 1px solid #f1f5f9;
  font-size: 0.95rem;
`;

const DetailKey = styled.span`
  color: #64748b;
  font-weight: 600;
`;

const DetailValue = styled.span`
  color: #1e293b;
  font-weight: 700;
  text-align: right;
  max-width: 60%;
`;
const SummaryBox = styled.div`
  background: #f1f8fe;
  border: 1px solid #d1e9ff;
  border-radius: 12px;
  padding: 16px 20px;
  margin-bottom: 32px;
`;

const SummaryRow = styled.div`
  display: flex;
  gap: 32px;
  margin-bottom: 12px;
  &:last-child { margin-bottom: 0; }
`;

const SummaryKey = styled.span`
  color: #5a6a7a;
  font-weight: 500;
  font-size: 0.85rem;
  min-width: 120px;
`;

const SummaryVal = styled.span`
  color: #0d47a1;
  font-weight: 700;
  font-size: 0.85rem;
`;

// ─── react-select custom styles ───────────────────────────────────────────────
const selectStyles = {
  control: (base, state) => ({
    ...base,
    border: `1.5px solid ${state.isFocused ? '#1565c0' : '#d0d8e8'}`,
    borderRadius: '8px',
    boxShadow: 'none',
    background: '#f8f9ff',
    '&:hover': { border: '1.5px solid #1565c0' },
    minHeight: '44px',
  }),
  multiValue: (base) => ({
    ...base,
    background: '#e3f2fd',
    borderRadius: '6px',
  }),
  multiValueLabel: (base) => ({
    ...base,
    color: '#0d47a1',
    fontWeight: 600,
    fontSize: '0.82rem',
  }),
  multiValueRemove: (base) => ({
    ...base,
    color: '#1565c0',
    '&:hover': { background: '#bbdefb', color: '#0d47a1' },
  }),
  option: (base, state) => ({
    ...base,
    background: state.isSelected ? '#1565c0' : state.isFocused ? '#e3f2fd' : '#fff',
    color: state.isSelected ? '#fff' : '#1a2332',
    fontSize: '0.9rem',
  }),
};

// ─── MAIN COMPONENT ───────────────────────────────────────────────────────────
const AuditPlan = () => {
  const { hqOptions, hqFunctions, projectOptions, projects, projectDeptOptions, projectDepartments, monthOptions, months } = useDynamicMasterData();
  const navigate = useNavigate();
  const { effectiveRole } = useAudit();
  const rawRole = effectiveRole || localStorage.getItem('userRole') || '';
  const isSuperAdmin = rawRole === 'Super Admin';
  const [step, setStep] = useState(1);
  const [auditType, setAuditType] = useState('');

  // Context & Units
  const [availableUnits, setAvailableUnits] = useState([]);
  const [isCreating, setIsCreating] = useState(false);
  const [selectedProjects, setSelectedProjects] = useState(() => {
    const email = localStorage.getItem('userEmail');
    if (rawRole === 'Internal QA Manager' && email) {
      const p = getProjectForEmail(email);
     if (p) return [{ value: p, label: p }];
      return []; // Direct fallback for this specific user
    }
    return [];
  });

  const [selectedHQ, setSelectedHQ] = useState([]);
  const [selectedDepts, setSelectedDepts] = useState([]);
  const [unitMonths, setUnitMonths] = useState({});
  
  // Lists & Options
  const [projectOpts, setProjectOpts] = useState([]);
  const [hqOpts, setHqOpts] = useState([]);
  const [deptOpts, setDeptOpts] = useState(projectDeptOptions);



  // App States
  const [isSuccess, setIsSuccess] = useState(false);
  const [createdPlan, setCreatedPlan] = useState(null);
  const [savedPlans, setSavedPlans] = useState([]);
  const [assignedSlots, setAssignedSlots] = useState([]);
  const [loadingPlans, setLoadingPlans] = useState(true);
  const [registeredAuditors, setRegisteredAuditors] = useState([]);
  const [planLeadAuditor, setPlanLeadAuditor] = useState(null);
  const [planSupportAuditors, setPlanSupportAuditors] = useState([]);
  const [planSearch, setPlanSearch] = useState('');
  const [monthSearch, setMonthSearch] = useState('');
  const [hqSubCategory, setHqSubCategory] = useState(null); 
  const [deletingPlan, setDeletingPlan] = useState(null); 
  const [isDeletingEffect, setIsDeletingEffect] = useState(false);
  const [errors, setErrors] = useState({});

  const fetchAuditors = async () => {
    try {
      const res = await API.get("/auditors/", {
        headers: { Authorization: `Token ${localStorage.getItem("token")}` }
      });
      setRegisteredAuditors(res.data);
    } catch (err) {
      console.error("Failed to fetch auditors:", err);
    }
  };

  const fetchUnits = async () => {
    try {
      const res = await API.get("/audit/units/", {
        headers: { Authorization: `Token ${localStorage.getItem("token")}` }
      });
      setAvailableUnits(res.data);
      
      const userEmail = localStorage.getItem('userEmail');
      const allProjects = res.data.filter(u => u.unit_type === 'project');
      
      let projectOptsList = [];
      if (rawRole === 'Internal QA Manager' && !isSuperAdmin) {
        const mappedProjectName = getProjectForEmail(userEmail);
        if (mappedProjectName) {
          const matched = allProjects.filter(p => p.name === mappedProjectName);
          if (matched.length > 0) {
            projectOptsList = matched.map(u => ({ value: u.id, label: u.name }));
            setSelectedProjects(projectOptsList);
          } else {
            projectOptsList = [{ value: mappedProjectName, label: mappedProjectName }];
            setSelectedProjects(projectOptsList);
          }
        } else {
          projectOptsList = allProjects.map(u => ({ value: u.id, label: u.name }));
        }
      } else {
        projectOptsList = allProjects.map(u => ({ value: u.id, label: u.name }));
      }
      
      setProjectOpts(projectOptsList);
      setHqOpts(res.data.filter(u => u.unit_type === 'hq_function').map(u => ({ value: u.id, label: u.name })));
    } catch (err) {
      console.error("Fetch units error:", err);
    }
  };

  const fetchPlans = async () => {
    try {
      setLoadingPlans(true);
      const pRes = await API.get("/audit/plans/", {
        headers: { Authorization: `Token ${localStorage.getItem("token")}` }
      });
      setSavedPlans(pRes.data);

      const sRes = await API.get("/audit/slots/", {
        headers: { Authorization: `Token ${localStorage.getItem("token")}` }
      });
      setAssignedSlots(sRes.data.filter(s => {
        const hasAuditor = Array.isArray(s.auditor) ? s.auditor.length > 0 : !!s.auditor;
        return hasAuditor;
      }));
    } catch (err) {
      console.error("Fetch plans error:", err);
    } finally {
      setLoadingPlans(false);
    }
  };

  useEffect(() => {
    fetchPlans();
    fetchUnits();
    fetchAuditors();
  }, []);

  useEffect(() => {
    API.get('/audit/departments/', {
      headers: { Authorization: `Token ${localStorage.getItem("token")}` }
    }).then(res => {
      const depts = (res.data || []).filter(Boolean).map(d => ({ value: d.name, label: d.name }));
      if (depts.length > 0) setDeptOpts(depts);
    }).catch(() => {});
  }, []);

  const resetForm = () => {
    setStep(1); 
    setAuditType(''); 
    setPlanLeadAuditor(null);
    setPlanSupportAuditors([]);
    
    const email = localStorage.getItem('userEmail');
    if (rawRole === 'Internal QA Manager' && !isSuperAdmin) {
      const p = getProjectForEmail(email);
      if (p) setSelectedProjects([{ value: p, label: p }]);
    } else {
      setSelectedProjects([]);
    }
    
    setSelectedDepts([]);
    setSelectedHQ([]); setUnitMonths({}); setHqSubCategory(null); setErrors({}); setCreatedPlan(null);
  };

  const handleDeletePlan = async () => {
    if (!deletingPlan) return;
    try {
      setIsDeletingEffect(true);
      const targetMonth = deletingPlan.deleteOnlyMonth;
      
      if (targetMonth) {
        // --- SMART DELETE: Find all duplicate plans for this unit/month ---
        const targetUnits = (deletingPlan.business_unit_details || []).map(u => String(u.id));
        const matchingPlans = savedPlans.filter(p => {
          const hasMonth = (p.audit_months || []).includes(targetMonth);
          const hasUnit = (p.business_units || []).some(id => targetUnits.includes(String(id)));
          return hasMonth && hasUnit;
        });

        // Delete/Remove month from all matching plans to clear duplicates
        const deletePromises = matchingPlans.map(p => {
          if ((p.audit_months || []).length <= 1) {
            // If it's the last month, delete the whole plan
            return API.delete(`/audit/plans/${p.id}/`, {
              headers: { Authorization: `Token ${localStorage.getItem("token")}` }
            });
          } else {
            // Otherwise just remove that specific month
            return API.post(`/audit/plans/${p.id}/remove_month/`, { month: targetMonth }, {
              headers: { Authorization: `Token ${localStorage.getItem("token")}` }
            });
          }
        });

        await Promise.allSettled(deletePromises);
      } else {
        // Fallback: Delete the entire plan record
        await API.delete(`/audit/plans/${deletingPlan.id}/`, {
          headers: { Authorization: `Token ${localStorage.getItem("token")}` }
        });
      }
      
      setDeletingPlan(null);
      await fetchPlans();
    } catch (err) { 
      console.error("Delete error:", err);
      alert("Failed to delete. Please try again."); 
    } finally {
      setIsDeletingEffect(false);
    }
  };

  const validateStep2 = () => {
    const e = {};
    if (auditType === 'internal') {
      if (!selectedProjects.length) e.projects = 'Please select at least one project.';
      if (!selectedDepts.length) e.depts = 'Please select at least one department.';
    } else {
      if (!hqSubCategory) {
         e.hqSubCategory = 'Please select a sub-category.';
      } else if (hqSubCategory === 'functions') {
         if (!selectedHQ.length) e.hq = 'Please select at least one HQ function.';
      } else {
         if (!selectedProjects.length) e.projects = 'Please select at least one project.';
      }
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const validateStep3 = () => {
    let isValid = true;
    const e = {};
    const targetUnits = auditType === 'hq' 
        ? (hqSubCategory === 'functions' ? selectedHQ : selectedProjects)
        : selectedProjects;

    targetUnits.forEach(u => {
      if (!unitMonths[u.value] || unitMonths[u.value].length === 0) {
         e[`months_${u.value}`] = 'Please select at least one month for this unit.';
         isValid = false;
      }
    });

    if (!isValid) {
      e.months = 'Please ensure at least one month is selected for each audited unit.';
    }
    setErrors(e);
    return isValid;
  };
  const validateStep1 = () => {
    if (!auditType) {
      setErrors({ auditType: 'Please select a type of audit.' });
      return false;
    }
    setErrors({});
    return true;
  };

  const handleNext = async () => {
    if (step === 1 && validateStep1()) setStep(2);
    else if (step === 2 && validateStep2()) setStep(3);
    else if (step === 3 && validateStep3()) {
      try {
        setLoadingPlans(true);
        const targetUnits = auditType === 'hq' 
            ? (hqSubCategory === 'functions' ? selectedHQ : selectedProjects)
            : selectedProjects;
        
        // --- 1. DUPLICATE CHECK ---
        for (const u of targetUnits) {
          const selectedMonthsForUnit = unitMonths[u.value] || [];
          for (const m of selectedMonthsForUnit) {
            const exists = savedPlans.find(p => {
              const unitMatch = (p.business_units || []).map(id => String(id)).includes(String(u.value));
              const monthMatch = (p.audit_months || []).includes(m);
              return unitMatch && monthMatch && p.audit_type === auditType;
            });
            if (exists) {
              setErrors({ submit: `Audit plan already exists for ${u.label} in ${m}. Please select a different month or modify the existing plan.` });
              setLoadingPlans(false);
              return;
            }
          }
        }

        // --- 2. PARALLEL SUBMISSION ---
        const promises = targetUnits.map(u => {
          const planData = {
            audit_type: auditType,
            business_units: [u.value],
            projects: auditType === 'internal' || (auditType === 'hq' && hqSubCategory === 'projects') ? [String(u.value)] : [],
            departments: selectedDepts.map((d) => d.value),
            hq_functions: auditType === 'hq' && hqSubCategory === 'functions' ? [String(u.value)] : [],
            audit_months: unitMonths[u.value] || [],
            lead_auditor: null,
            support_auditors: [],
            auditor: [],
            status: "planned"
          };
          return API.post("/audit/plans/", planData, {
            headers: { Authorization: `Token ${localStorage.getItem("token")}` }
          });
        });

        const results = await Promise.all(promises);
        const lastResponseData = results[results.length - 1].data;

        if (lastResponseData) {
            setCreatedPlan({
                ...lastResponseData,
                business_units: targetUnits.map(u => u.value),
                audit_months: Array.from(new Set(Object.values(unitMonths).flat()))
            });
        }
        setIsSuccess(true);
        fetchPlans(); 
      } catch (err) {
        console.error("Submit plan error:", err);
        const errorData = err.response?.data;
        let msg = "Failed to create audit plan.";
        
        if (errorData) {
          if (typeof errorData === 'string') msg = errorData;
          else if (errorData.detail) msg = errorData.detail;
          else if (errorData.non_field_errors) msg = errorData.non_field_errors.join(", ");
          else {
            msg = Object.entries(errorData)
              .map(([field, errors]) => `${field}: ${Array.isArray(errors) ? errors.join(", ") : errors}`)
              .join(" | ");
          }
        }
        setErrors({ submit: msg });
      } finally {
        setLoadingPlans(false);
      }
    }
  };


  const handleBack = () => {
    const isHQManager = (rawRole === 'HQ QA Manager' || rawRole === 'HQ_QA_MANAGER' || rawRole === 'QA Manager');
    const isInternalManager = (rawRole === 'Internal QA Manager');

    if (step === 1) {
      setIsCreating(false);
      resetForm();
    } else if (step === 2 && (isHQManager || isInternalManager)) {
      // For Managers who skipped step 1, go back to main list
      setIsCreating(false);
      resetForm();
    } else {
      if (step === 2) setHqSubCategory(null);
      setStep(step - 1);
    }
  };

  // ── Add new options (disabled — projects/functions must come from Super Admin) ──


  // ── Steps labels ──────────────────────────────────────────────────────────────
  const steps = ['Type of Audit', 'Select Auditee', 'Audit Month', 'Assign Auditor'];

  return (
    <Page>
      {/* Header */}
      <Header>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <HeaderTitle>L &amp; T Construction</HeaderTitle>
          <span style={{ color: 'rgba(255,255,255,0.7)', fontSize: '0.9rem' }}>| Audit Plan</span>
        </div>
        <HeaderRight>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', marginRight: 12 }}>
            <span style={{ color: '#fff', fontSize: '0.85rem', fontWeight: 700, lineHeight: 1.2 }}>{localStorage.getItem('userName') || "Profile"}</span>
            <span style={{ color: 'rgba(255,255,255,0.8)', fontSize: '0.75rem', lineHeight: 1.2 }}>{rawRole || "User"}</span>
          </div>
          <HeaderBtn onClick={() => navigate('/dashboard')}>← Dashboard</HeaderBtn>
        </HeaderRight>
      </Header>


      <Content>
        {/* Progress Steps — Only shown when creating */}
        {isCreating && (
          <StepsRow>
            {steps.map((label, i) => (
              <StepItem key={label}>
                <StepCircle $active={step === i + 1} $done={step > i + 1}>
                  {step > i + 1 ? '✓' : i + 1}
                </StepCircle>
                <StepLabel $active={step === i + 1} $done={step > i + 1}>
                  {label}
                </StepLabel>
                {i < steps.length - 1 && <StepLine $done={step > i + 1} />}
              </StepItem>
            ))}
          </StepsRow>
        )}

          {/* ── SUCCESS VIEW ── */}
          {isSuccess && createdPlan && (
            <Card style={{ textAlign: 'center' }}>
              <SuccessCard>
                <SuccessIcon>✓</SuccessIcon>
                <CardTitle style={{ fontSize: '1.75rem', marginBottom: '8px' }}>Audit Plan Created Successfully!</CardTitle>
                <CardSub style={{ fontSize: '1rem', marginBottom: '32px' }}>Your new audit programme has been saved and is ready for auditor assignment.</CardSub>
                
                <div style={{ background: '#f8fafc', borderRadius: '16px', padding: '24px 32px', marginBottom: '36px', border: '1px solid #e2e8f0', textAlign: 'left' }}>
                  <DetailRow>
                    <DetailKey>Audit Type</DetailKey>
                    <DetailValue style={{ color: createdPlan.audit_type === 'hq' ? '#7e22ce' : '#1d4ed8' }}>
                      {createdPlan.audit_type === 'hq' ? 'HQ Function Audit' : 'Internal Project Audit'}
                    </DetailValue>
                  </DetailRow>
                  <DetailRow>
                    <DetailKey>
                      {createdPlan?.audit_type === 'hq' ? 'Auditee HQ Unit/Project' : 'Auditee Projects'}
                    </DetailKey>
                    <DetailValue>
                      {createdPlan?.business_units?.map(id => {
                        const unit = availableUnits.find(u => String(u.id) === String(id));
                        return unit ? unit.name : id;
                      }).join(', ')}
                    </DetailValue>
                  </DetailRow>
                  {createdPlan?.audit_type === 'internal' && (
                    <DetailRow>
                      <DetailKey>Departments</DetailKey>
                      <DetailValue>{createdPlan?.departments?.join(', ')}</DetailValue>
                    </DetailRow>
                  )}
                  <DetailRow style={{ borderBottom: 'none' }}>
                    <DetailKey>Proposed Dates</DetailKey>
                    <DetailValue>{createdPlan?.audit_months?.join(', ')}</DetailValue>
                  </DetailRow>
                </div>

                <div style={{ display: 'flex', gap: '16px' }}>
                  <button 
                    onClick={() => { resetForm(); setIsSuccess(false); setIsCreating(false); }}
                    style={{ flex: 1, padding: '14px', background: '#fff', color: '#64748b', border: '1.5px solid #e2e8f0', borderRadius: '12px', fontWeight: 700, cursor: 'pointer' }}
                  >
                    Back to Manage Plans
                  </button>
                  <button 
                    onClick={() => {
                      const rows = createdPlan.audit_type === 'hq' ? createdPlan.hq_functions : createdPlan.projects;
                      navigate('/audit-schedule', { state: { highlightUnits: rows, highlightMonths: createdPlan.audit_months } });
                    }}
                    style={{ flex: 2, padding: '14px', background: '#1d4ed8', color: '#fff', border: 'none', borderRadius: '12px', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', boxShadow: '0 4px 12px rgba(29,78,216,0.3)' }}
                  >
                    <UserPlus size={20} /> Assign Auditor Now →
                  </button>
                </div>
              </SuccessCard>
            </Card>
          )}

        {/* ── MANAGE VIEW — Shown when not creating ── */}
        {!isCreating && !isSuccess && (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 32 }}>
              <div>
                <h2 style={{ color: '#0d47a1', fontSize: '1.4rem', fontWeight: 700, margin: 0 }}>Manage Audit Plans</h2>
                <p style={{ color: '#5a6a7a', fontSize: '0.9rem', margin: '4px 0 0' }}>Review and manage your regional audit programmes.</p>
              </div>
              <NextButton 
                onClick={() => { 
                  resetForm(); 
                  if (rawRole === 'HQ QA Manager' || rawRole === 'HQ_QA_MANAGER' || rawRole === 'QA Manager') {
                    setAuditType('hq');
                    setStep(2);
                  } else if (rawRole === 'Internal QA Manager') {
                    setAuditType('internal');
                    setStep(2);
                  }
                  setIsCreating(true); 
                }} 
                style={{ padding: '10px 24px', display: 'flex', alignItems: 'center', gap: 10 }}
              >
                <PlusCircle size={20} /> Create New Audit Plan
              </NextButton>
            </div>

            <SavedPlansHeader style={{ marginTop: 0 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <h3 style={{ margin: 0, fontSize: '1.1rem', color: '#111827' }}>Current Year Programme</h3>
                <span style={{ fontSize: '0.8rem', color: '#6b7280' }}>Click a plan card to focus it in the Audit Schedule.</span>
              </div>
              <div style={{ display: 'flex', gap: '12px' }}>
                <div style={{ position: 'relative', width: 160 }}>
                  <select
                    value={monthSearch}
                    onChange={(e) => setMonthSearch(e.target.value)}
                    style={{
                      width: '100%', padding: '8px 32px 8px 12px', border: '1.5px solid #e2e8f0', 
                      borderRadius: '8px', fontSize: '0.85rem', outline: 'none', background: '#fff',
                      color: monthSearch ? '#111827' : '#6b7280', cursor: 'pointer', appearance: 'none'
                    }}
                  >
                    <option value="">All Months</option>
                    {['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'].map(m => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                  <div style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none', color: '#94a3b8', fontSize: '0.7rem' }}>▼</div>
                </div>

                <div style={{ position: 'relative', width: 240 }}>
                  <Search size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                  <input 
                    placeholder="Search anything (depts, projects...)"
                    style={{ width: '100%', padding: '8px 12px 8px 36px', border: '1.5px solid #e2e8f0', borderRadius: '8px', fontSize: '0.85rem', outline: 'none' }}
                    value={planSearch}
                    onChange={(e) => setPlanSearch(e.target.value)}
                  />
                </div>
              </div>
            </SavedPlansHeader>

            {loadingPlans ? (
              <div style={{ textAlign: 'center', padding: '40px', color: '#6b7280' }}>Loading plans...</div>
            ) : (
              <div style={{ marginTop: '16px' }}>
                {(() => {
                  const filteredPlans = savedPlans.filter(p => {
                    // Super Admin sees all plans
                    if (isSuperAdmin) {
                      // No filtering — show every plan type
                    } else {
                      const normalizedRole = (rawRole || "").toLowerCase().trim();
                      const isStrictHQ = normalizedRole === 'hq qa manager' || normalizedRole === 'hq_qa_manager';
                      const userEmail = localStorage.getItem('userEmail');
                      
                      // 1. HQ Managers see only HQ Audits (Global View)
                      if (isStrictHQ) {
                          if (p.audit_type !== 'hq') return false;
                      } 
                      // 2. Everyone else (Internal Managers, Auditors, etc.) is locked to their project
                      else {
                         if (p.audit_type !== 'internal') return false;
                         
                         const myProject = (getProjectForEmail(userEmail) || "").toLowerCase().trim();
                         if (!myProject) return false; // Hide everything if no project is assigned
                         
                         const planProjectNames = (p.business_unit_details?.map(u => (u.name || "").toLowerCase().trim()) || []);
                         const planProjectIds = (p.projects || []).map(id => String(id).toLowerCase().trim());
                         
                         const matchesProject = planProjectNames.includes(myProject) || 
                                                planProjectIds.includes(myProject);
                         
                         if (!matchesProject) return false;
                      }
                    }

                    const activeUnitsForPlan = p.business_unit_details || [];
                    const names = activeUnitsForPlan.map(u => u.name);
                    
                    const searchFields = [
                      ...names,
                      ...(p.departments || []),
                      ...p.audit_months,
                      p.audit_type === 'hq' ? 'hq audit functions hq projects' : 'internal audit',
                    ];
                    const text = searchFields.join(' ').toLowerCase();
                    const matchesSearch = text.includes(planSearch.toLowerCase());
                    
                    const matchesMonth = monthSearch 
                      ? p.audit_months?.some(m => m.toLowerCase().includes(monthSearch.toLowerCase()))
                      : true;
                      
                    return matchesSearch && matchesMonth;
                  });

                  if (savedPlans.length === 0) {
                    return (
                      <div style={{ textAlign: 'center', padding: '40px', background: '#fff', borderRadius: '12px', color: '#6b7280', border: '1px dashed #d1d5db' }}>
                        No audit plans found. Create your first plan above.
                      </div>
                    );
                  }

                  if (filteredPlans.length === 0) {
                    return (
                      <div style={{ textAlign: 'center', padding: '40px', background: '#fff', borderRadius: '12px', color: '#6b7280', border: '1px dashed #d1d5db' }}>
                        No audit plans found matching your search.
                      </div>
                    );
                  }

                  const internalPlans = [];
                  const hqPlans = [];
                  const seenKeys = new Set(); // To prevent visual duplicates in the exploded list
                  
                  filteredPlans.forEach(p => {
                    const months = p.audit_months || [];
                    const units = (p.business_unit_details || []).map(u => u.name).join(', ');

                    months.forEach(m => {
                      // If filtering by month, only show that specific month's exploded card
                      if (monthSearch && !m.toLowerCase().includes(monthSearch.toLowerCase())) return;

                      // Create a unique key for this specific audit window
                      const uniqueKey = `${p.audit_type}-${units}-${m}`;
                      if (seenKeys.has(uniqueKey)) return; // Skip if already added
                      
                      seenKeys.add(uniqueKey);
                      const exploded = { ...p, audit_months: [m] };
                      if (p.audit_type === 'hq') hqPlans.push(exploded);
                      else internalPlans.push(exploded);
                    });
                  });

                  const renderPlanCard = (p) => {
                    const isHQ = p.audit_type === 'hq';
                    const unitRecords = p.business_unit_details || [];
                    const names = unitRecords.map(u => u.name);
                    const currentMonth = p.audit_months?.[0]; // Current exploded month
                    
                    let assignedCount = 0;
                    let unitsToMatch = [];
                    
                    if (p.audit_type === 'internal') {
                      names?.forEach(proj => {
                        p.departments?.forEach(dept => {
                          unitsToMatch.push(`${proj} — ${dept}`);
                        });
                      });
                    } else {
                      unitsToMatch = names;
                    }

                    // 2. Cross-reference with assignedSlots for ONLY this specific month
                    unitsToMatch.forEach(unit => {
                      if (!currentMonth) return;
                      const parts = (currentMonth || "").trim().split(/\s+/).filter(Boolean);
                      if (parts.length < 2) return;
                      const m = parts.length === 3 ? parts[1] : parts[0];
                      const y = parts.length === 3 ? parts[2] : parts[1];
                      const match = assignedSlots.find(s => 
                        (s.unit_name || "").trim() === (unit || "").trim() && 
                        (s.month || "").trim() === (m || "").trim() && 
                        parseInt(s.year, 10) === parseInt(y, 10)
                      );
                      if (match) assignedCount++;
                    });

                    return (
                      <SavedPlanCard 
                        key={`${p.id}-${currentMonth}`} 
                        onClick={() => {
                          navigate('/audit-schedule');
                        }}
                      >
                        <PlanContent>
                          <PlanType $isHQ={isHQ}>
                            {isHQ ? 'HQ Audit' : 'Internal Audit'}
                          </PlanType>
                          <PlanTitle>{names.join(', ')}</PlanTitle>
                          <PlanMeta>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 5, color: '#111827', fontWeight: 700 }}><Calendar size={14} /> {currentMonth}</div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                              <Layout size={14} /> 
                              {isHQ 
                                ? 'Unit Scoped' 
                                : `Depts: ${(p.departments || []).join(', ')}`}
                            </div>
                          </PlanMeta>
                        </PlanContent>
                        <div 
                          style={{
                            position: 'absolute', top: 6, right: 6, padding: 6, borderRadius: '50%', color: '#9dabbd',
                            transition: 'all 0.2s', cursor: 'pointer', zIndex: 5,
                            background: 'rgba(241, 245, 249, 0.4)'
                          }}
                          onClick={(e) => {
                            e.stopPropagation();
                            // Store the specific month to be deleted
                            setDeletingPlan({ ...p, deleteOnlyMonth: p.audit_months[0] });
                          }}
                          onMouseEnter={(e) => { e.currentTarget.style.color = '#ef4444'; e.currentTarget.style.background = '#fee2e2'; }}
                          onMouseLeave={(e) => { e.currentTarget.style.color = '#9dabbd'; e.currentTarget.style.background = 'rgba(241, 245, 249, 0.4)'; }}
                        >
                          <Trash2 size={15} />
                        </div>
                        <PlanAction style={{ minWidth: 100 }}>
                          {!isHQ && assignedCount < unitsToMatch.length ? null : (
                            <div style={{ 
                              display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700,
                              padding: '8px 16px', borderRadius: '8px', 
                              background: assignedCount >= unitsToMatch.length ? '#16a34a' : (isHQ ? '#2563eb' : 'transparent'),
                              color: '#ffffff',
                              boxShadow: assignedCount >= unitsToMatch.length ? '0 4px 12px rgba(22, 163, 74, 0.25)' : (isHQ ? '0 4px 12px rgba(37, 99, 235, 0.25)' : 'none'),
                              transition: 'all 0.2s', marginRight: '8px'
                            }}>
                              {assignedCount >= unitsToMatch.length ? <Check size={16} /> : (isHQ ? 'Assign Auditor' : null)}
                            </div>
                          )}
                          <ChevronRight size={18} style={{ color: '#94a3b8' }} />
                        </PlanAction>
                      </SavedPlanCard>
                    );
                  };

                  return (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '32px', alignItems: 'start' }}>
                      {(isSuperAdmin || !['HQ QA Manager', 'HQ_QA_MANAGER'].includes(rawRole)) && (
                        <div>
                          <h4 style={{ color: '#0d47a1', fontSize: '1.05rem', margin: '0 0 16px', borderBottom: '2px solid #e3f2fd', paddingBottom: '8px' }}>Internal Audits</h4>
                          <SavedPlanList style={{ marginBottom: 0 }}>
                            {internalPlans.length > 0 ? (
                              internalPlans.map(renderPlanCard)
                            ) : (
                              <div style={{ padding: '30px', background: '#fff', borderRadius: '12px', color: '#9ca3af', border: '1px dashed #e5e7eb', textAlign: 'center', fontSize: '0.9rem' }}>
                                No internal audits planned.
                              </div>
                            )}
                          </SavedPlanList>
                        </div>
                      )}

                      {(isSuperAdmin || rawRole === 'HQ QA Manager' || rawRole === 'HQ_QA_MANAGER' || rawRole === 'QA Manager') && (
                        <div>
                          <h4 style={{ color: '#0d47a1', fontSize: '1.25rem', fontWeight: 700, margin: '40px 0 20px', borderBottom: '2px solid #e3f2fd', paddingBottom: '12px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>HQ AUDITS OVERSIGHT</h4>
                          
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', gap: '32px', alignItems: 'start' }}>
                            {/* COLUMN 1: HQ FUNCTIONS */}
                            <div>
                              <h5 style={{ color: '#1e3a8a', fontSize: '1.05rem', fontWeight: 700, margin: '0 0 16px', display: 'flex', alignItems: 'center', gap: 8 }}>
                                <div style={{ width: 8, height: 8, borderRadius: '2px', background: '#3b82f6' }}></div>
                                HQ Functions Audit
                              </h5>
                              <SavedPlanList style={{ marginBottom: 0 }}>
                                {hqPlans.filter(p => {
                                  const unitType = p.business_unit_details?.[0]?.unit_type;
                                  if (unitType) return unitType === 'hq_function';
                                  // Fallback for legacy data
                                  return (p.hq_functions && p.hq_functions.length > 0);
                                }).length > 0 ? (
                                  hqPlans.filter(p => {
                                    const unitType = p.business_unit_details?.[0]?.unit_type;
                                    if (unitType) return unitType === 'hq_function';
                                    return (p.hq_functions && p.hq_functions.length > 0);
                                  }).map(renderPlanCard)
                                ) : (
                                  <div style={{ padding: '30px', background: '#fff', borderRadius: '12px', color: '#9ca3af', border: '1px dashed #e5e7eb', textAlign: 'center', fontSize: '0.85rem' }}>
                                    No functional audits planned.
                                  </div>
                                )}
                              </SavedPlanList>
                            </div>

                            {/* VERTICAL DIVIDER */}
                            <div style={{ width: '1px', background: '#e2e8f0', alignSelf: 'stretch', marginTop: '10px', opacity: 0.8 }}></div>

                            {/* COLUMN 2: HQ PROJECTS */}
                            <div>
                              <h5 style={{ color: '#1e3a8a', fontSize: '1.05rem', fontWeight: 700, margin: '0 0 16px', display: 'flex', alignItems: 'center', gap: 8 }}>
                                <div style={{ width: 8, height: 8, borderRadius: '2px', background: '#3b82f6' }}></div>
                                HQ Projects Audit
                              </h5>
                              <SavedPlanList style={{ marginBottom: 0 }}>
                                {hqPlans.filter(p => {
                                  const unitType = p.business_unit_details?.[0]?.unit_type;
                                  if (unitType) return unitType === 'project';
                                  // Fallback for legacy data
                                  return (p.projects && p.projects.length > 0);
                                }).length > 0 ? (
                                  hqPlans.filter(p => {
                                    const unitType = p.business_unit_details?.[0]?.unit_type;
                                    if (unitType) return unitType === 'project';
                                    return (p.projects && p.projects.length > 0);
                                  }).map(renderPlanCard)
                                ) : (
                                  <div style={{ padding: '30px', background: '#fff', borderRadius: '12px', color: '#9ca3af', border: '1px dashed #e5e7eb', textAlign: 'center', fontSize: '0.85rem' }}>
                                    No project audits planned.
                                  </div>
                                )}
                              </SavedPlanList>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            )}
          </>
        )}

        {/* ── WIZARD VIEW — Shown only when creating ── */}
        {isCreating && (
          <>
            {/* ── STEP 1 — Type of Audit ── */}
            {step === 1 && (
              <Card>
                <CardTitle> New Audit Plan</CardTitle>
                <CardSub>Select the type of audit to begin the planning process.</CardSub>
                <Divider />

                <FormGroup>
                  <Label>Type of Audit <Required>*</Required></Label>
                  <TypeGrid>
                    {(isSuperAdmin || rawRole === 'Internal QA Manager' || rawRole === 'QA Manager') && (
                      <TypeCard
                        $selected={auditType === 'internal'}
                        onClick={() => { setAuditType('internal'); setErrors({}); setStep(2); }}
                      >
                        <TypeTitle>Internal Audit</TypeTitle>
                        <TypeDesc>Project Teams / Departments</TypeDesc>
                      </TypeCard>
                    )}
                    {(isSuperAdmin || rawRole === 'HQ QA Manager' || rawRole === 'QA Manager') && (
                      <TypeCard
                        $selected={auditType === 'hq'}
                        onClick={() => { setAuditType('hq'); setErrors({}); setStep(2); }}
                      >
                        <TypeTitle>HQ Audit</TypeTitle>
                        <TypeDesc>QMS Team / HQ Functions</TypeDesc>
                      </TypeCard>
                    )}
                  </TypeGrid>
                  {errors.auditType && <ErrorMsg>{errors.auditType}</ErrorMsg>}
                </FormGroup>

                <NavRow>
                  <BackButton onClick={() => setIsCreating(false)}>Cancel</BackButton>
                </NavRow>
              </Card>
            )}

        {/* ── STEP 2 — Select Auditee ── */}
        {step === 2 && auditType === 'internal' && (
          <Card>
            <CardTitle> Internal Audit — Select Auditee</CardTitle>
            <CardSub>Select projects and departments. Projects are configured by Super Admin.</CardSub>
            <Divider />

            {/* Projects */}
            <FormGroup>
              <Label>Name of Project <Required>*</Required></Label>
              {rawRole === 'Internal QA Manager' && getProjectForEmail(localStorage.getItem('userEmail')) ? (
                <div style={{ padding: '12px 16px', background: '#f0fdf4', border: '1px solid #86efac', borderRadius: '8px', color: '#166534', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Check size={18} color="#16a34a" />
                  {getProjectForEmail(localStorage.getItem('userEmail')) || selectedProjects[0]?.label || '—'}
                </div>
              ) : (
                <Select
                  isMulti
                  options={projectOpts}
                  value={selectedProjects}
                  onChange={(val) => { setSelectedProjects(val || []); setErrors({ ...errors, projects: '' }); }}
                  styles={selectStyles}
                  placeholder="Select project(s)..."
                  closeMenuOnSelect={false}
                />
              )}
              {errors.projects && <ErrorMsg>{errors.projects}</ErrorMsg>}

            </FormGroup>

            {/* Departments */}
            <FormGroup>
              <Label>Department <Required>*</Required></Label>
              <Select
                isMulti
                options={deptOpts}
                value={selectedDepts}
                onChange={(val) => { setSelectedDepts(val || []); setErrors({ ...errors, depts: '' }); }}
                styles={selectStyles}
                placeholder="Select department(s)..."
                closeMenuOnSelect={false}
              />
              {errors.depts && <ErrorMsg>{errors.depts}</ErrorMsg>}
            </FormGroup>

            <NavRow>
              <BackButton onClick={handleBack}>← Back</BackButton>
              <NextButton onClick={handleNext}>Next →</NextButton>
            </NavRow>
          </Card>
        )}

        {step === 2 && auditType === 'hq' && (
          <Card>
            <CardTitle> HQ Audit — Select Scope</CardTitle>
            <CardSub>Select whether you are auditing HQ functions or projects.</CardSub>
            <Divider />

            {!hqSubCategory ? (
              <TypeGrid>
                <TypeCard
                  $selected={hqSubCategory === 'functions'}
                  onClick={() => { setHqSubCategory('functions'); setErrors({}); setSelectedProjects([]); }}
                >
                  <TypeTitle> HQ Functions</TypeTitle>
                  <TypeDesc>Corporate & Support Departments</TypeDesc>
                </TypeCard>
                <TypeCard
                  $selected={hqSubCategory === 'projects'}
                  onClick={() => { setHqSubCategory('projects'); setErrors({}); setSelectedHQ([]); }}
                >
                  <TypeTitle> HQ Projects</TypeTitle>
                  <TypeDesc>L&T Global Project Audits</TypeDesc>
                </TypeCard>
              </TypeGrid>
            ) : (
              <>
                {hqSubCategory === 'functions' && (
                  <FormGroup>
                    <Label>HQ Function / Department <Required>*</Required></Label>
                    <Select
                      isMulti
                      options={hqOpts}
                      value={selectedHQ}
                      onChange={(val) => { setSelectedHQ(val || []); setErrors({}); }}
                      styles={selectStyles}
                      placeholder="Select HQ function(s)..."
                      closeMenuOnSelect={false}
                    />
                    {errors.hq && <ErrorMsg>{errors.hq}</ErrorMsg>}
                  </FormGroup>
                )}

                {hqSubCategory === 'projects' && (
                  <FormGroup>
                    <Label>Project Name <Required>*</Required></Label>
                    <Select
                      isMulti
                      options={projectOpts}
                      value={selectedProjects}
                      onChange={(val) => { setSelectedProjects(val || []); setErrors({ ...errors, projects: '' }); }}
                      styles={selectStyles}
                      placeholder="Select project(s)..."
                      closeMenuOnSelect={false}
                    />
                    {errors.projects && <ErrorMsg>{errors.projects}</ErrorMsg>}
                  </FormGroup>
                )}
                <div style={{ textAlign: 'center', marginBottom: 20 }}>
                  <button 
                    onClick={() => { setHqSubCategory(null); setSelectedHQ([]); setSelectedProjects([]); }}
                    style={{ background: 'none', border: 'none', color: '#1565c0', textDecoration: 'underline', cursor: 'pointer', fontSize: '0.85rem' }}
                  >
                    Change Category
                  </button>
                </div>
              </>
            )}

            <NavRow>
              <BackButton onClick={() => { 
                if (hqSubCategory) {
                  setHqSubCategory(null);
                  setSelectedHQ([]);
                  setSelectedProjects([]);
                } else {
                  handleBack();
                }
              }}>← Back</BackButton>
              {hqSubCategory && <NextButton onClick={handleNext}>Next →</NextButton>}
            </NavRow>
          </Card>
        )}

        {/* ── STEP 3 — Select Month ── */}
        {step === 3 && !isSuccess && (
          <Card>
            <CardTitle> Select Audit Month(s)</CardTitle>
            <CardSub>Choose one or more months for this audit plan.</CardSub>
            <Divider />

            {/* Summary of previous selections */}
            <SummaryBox>
              <SummaryRow>
                <SummaryKey>Audit Type:</SummaryKey>
                <SummaryVal>
                  {auditType === 'internal' ? ' Internal Audit' : ' HQ Audit'}
                </SummaryVal>
              </SummaryRow>
              {auditType === 'internal' && (
                <>
                  <SummaryRow>
                    <SummaryKey>Projects:</SummaryKey>
                    <SummaryVal>{selectedProjects.map((p) => p.label).join(', ')}</SummaryVal>
                  </SummaryRow>
                  <SummaryRow>
                    <SummaryKey>Departments:</SummaryKey>
                    <SummaryVal>{selectedDepts.map((d) => d.label).join(', ')}</SummaryVal>
                  </SummaryRow>
                </>
              )}
              {auditType === 'hq' && (
                <SummaryRow>
                  <SummaryKey>{hqSubCategory === 'functions' ? 'HQ Functions:' : 'Project Name:'}</SummaryKey>
                  <SummaryVal>
                    {hqSubCategory === 'functions' 
                      ? selectedHQ.map((h) => h.label).join(', ') 
                      : selectedProjects.map((p) => p.label).join(', ')}
                  </SummaryVal>
                </SummaryRow>
              )}
            </SummaryBox>

            <div style={{ marginTop: 24 }}>
              <style>
                  {`
                    .custom-datepicker {
                      width: 100%;
                      box-sizing: border-box;
                      padding: 10px 14px;
                      border: 1.5px solid #d0d8e8;
                      border-radius: 8px;
                      font-size: 0.95rem;
                      font-weight: 600;
                      color: #1a2332;
                      background: #fff;
                      outline: none;
                      box-shadow: 0 2px 4px rgba(0,0,0,0.02);
                      transition: border-color 0.2s;
                    }
                    .custom-datepicker:focus {
                      border-color: #1565c0;
                    }
                    .react-datepicker-wrapper {
                      width: 100%;
                      box-sizing: border-box;
                    }
                  `}
              </style>
              
              {(() => {
                const targetUnits = auditType === 'hq' 
                  ? (hqSubCategory === 'functions' ? selectedHQ : selectedProjects)
                  : selectedProjects;

                return targetUnits.map(u => (
                 <FormGroup key={u.value} style={{ marginBottom: 16, padding: '16px', background: '#f8fafc', borderRadius: '10px', border: '1px solid #e2e8f0', boxSizing: 'border-box' }}>
                   <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                     <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#3b82f6' }}></div>
                     <span style={{ fontSize: '1.05rem', color: '#0d47a1', fontWeight: 800 }}>{u.label}</span>
                     <span style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 600 }}>Proposed Audit Date(s) <Required>*</Required></span>
                   </div>
                   
                   <div style={{ width: '100%', boxSizing: 'border-box' }}>
                     <DatePicker
                       selected={null} // Intentional: allows multiple month picks
                       onChange={(date) => {
                         if (!date) return;
                         const monthName = date.toLocaleString('en-US', { month: 'long' });
                         const year = date.getFullYear();
                         const fullDate = `${monthName} ${year}`;
                         
                         const current = unitMonths[u.value] || [];
                         if (!current.includes(fullDate)) {
                           setUnitMonths({ ...unitMonths, [u.value]: [...current, fullDate] });
                         }
                         setErrors(prev => ({...prev, [`months_${u.value}`]: null, months: null}));
                       }}
                       dateFormat="MMMM yyyy"
                       showMonthYearPicker
                       className="custom-datepicker"
                       placeholderText={`Select auditing months for ${u.label}...`}
                       onKeyDown={(e) => e.preventDefault()}
                       autoComplete="off"
                     />
                   </div>

                   {errors[`months_${u.value}`] && <ErrorMsg style={{ marginTop: '12px' }}>{errors[`months_${u.value}`]}</ErrorMsg>}
                   
                   {(unitMonths[u.value] || []).length > 0 && (
                     <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 16 }}>
                       {(unitMonths[u.value] || []).map(m => (
                         <div 
                           key={m} 
                           style={{ 
                             background: '#e3f2fd', color: '#1565c0', padding: '6px 14px', 
                             borderRadius: '20px', fontSize: '0.85rem', fontWeight: 700, 
                             border: '1px solid #bbdefb', display: 'flex', alignItems: 'center', gap: 10
                           }}
                         >
                           {m}
                           <span 
                             onClick={() => setUnitMonths({
                               ...unitMonths,
                               [u.value]: unitMonths[u.value].filter(x => x !== m)
                             })}
                             style={{ cursor: 'pointer', fontSize: '1.2rem', lineHeight: 1, paddingBottom: 2 }}
                           >
                             ×
                           </span>
                         </div>
                       ))}
                     </div>
                   )}
                 </FormGroup>
                ))
              })()}
              
              {errors.submit && <ErrorMsg style={{ marginTop: '16px', fontSize: '1rem', fontWeight: 'bold' }}>{errors.submit}</ErrorMsg>}
              {errors.months && <ErrorMsg style={{ marginTop: '16px' }}>{errors.months}</ErrorMsg>}
            </div>

            <NavRow>
              <BackButton onClick={handleBack}>← Back</BackButton>
              <NextButton onClick={handleNext}>Submit Plan →</NextButton>
            </NavRow>
          </Card>
        )}
      </>
    )}

    {/* ── DELETE CONFIRMATION MODAL ── */}
        {deletingPlan && (
          <div style={{
            position: 'fixed', top: 0, left: 0, width: '100%', height: '100%',
            background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center',
            zIndex: 1000, backdropFilter: 'blur(4px)', animation: 'fadeIn 0.2s ease'
          }}>
            <div style={{
              background: '#fff', borderRadius: '20px', padding: '32px', width: '400px',
              textAlign: 'center', boxShadow: '0 20px 40px rgba(0,0,0,0.2)', animation: 'slideUp 0.3s ease'
            }}>
              <div style={{
                width: '64px', height: '64px', borderRadius: '50%', background: '#fee2e2',
                color: '#ef4444', display: 'flex', alignItems: 'center', justifyContent: 'center',
                margin: '0 auto 20px'
              }}>
                <Trash2 size={32} />
              </div>
              <h3 style={{ margin: '0 0 12px', fontSize: '1.25rem', color: '#111827' }}>Delete Audit Plan?</h3>
              <p style={{ margin: '0 0 24px', fontSize: '0.95rem', color: '#6b7280', lineHeight: 1.5 }}>
                Are you sure you want to delete this plan? This will also remove any scheduled slots in the calendar.
              </p>
              <div style={{ display: 'flex', gap: 12 }}>
                <button 
                  onClick={() => setDeletingPlan(null)}
                  style={{
                    flex: 1, padding: '12px', border: '1.5px solid #e5e7eb', borderRadius: '12px',
                    background: '#fff', color: '#374151', fontWeight: 600, cursor: 'pointer'
                  }}
                >
                  Cancel
                </button>
                <button 
                  onClick={handleDeletePlan}
                  disabled={isDeletingEffect}
                  style={{
                    flex: 1, padding: '12px', border: 'none', borderRadius: '12px',
                    background: isDeletingEffect ? '#9ca3af' : '#ef4444', 
                    color: '#fff', fontWeight: 600, cursor: isDeletingEffect ? 'not-allowed' : 'pointer',
                    boxShadow: isDeletingEffect ? 'none' : '0 4px 12px rgba(239,68,68,0.2)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8
                  }}
                >
                  {isDeletingEffect ? 'Deleting...' : 'Delete Plan'}
                </button>
              </div>
            </div>
          </div>
        )}
      </Content>
    </Page>
  );
};

export default AuditPlan;
