import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAudit } from "../../context/AuditContext";
import AuditChecklist from "./AuditChecklist";
import ReviewerView from "./ReviewerView";
import AuditeeResponse from "./AuditeeResponse";
import FinalReview from "./FinalReview";
import { Users, ClipboardCheck, CheckCircle, PlayCircle } from 'lucide-react';
import API from '../../api/axios';
import { useDynamicMasterData } from '../../hooks/useDynamicMasterData';
import { getRoleByEmail, isProjectCoordinator, getProjectForEmail, getAllStakeholdersForAudit, getUserRole } from '../../data/roleMapping';

const toBase64 = file => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result);
    reader.onerror = error => reject(error);
});

const ExpandableText = ({ text, wordLimit = 30 }) => {
  const [expanded, setExpanded] = React.useState(false);
  if (!text) return null;
  const words = text.split(/\s+/);
  if (words.length <= wordLimit) return <span>{text}</span>;

  return (
    <span>
      {expanded ? text : words.slice(0, wordLimit).join(" ") + "..."}
      <button 
        type="button" 
        onClick={(e) => { e.preventDefault(); e.stopPropagation(); setExpanded(!expanded); }} 
        style={{ background: "none", border: "none", color: "#2563eb", cursor: "pointer", fontSize: 11, fontWeight: 700, padding: 0, marginLeft: 6, textDecoration: "underline" }}
      >
        {expanded ? "Show Less" : "Show More"}
      </button>
    </span>
  );
};

const viewBase64 = (base64Data) => {
  const parts = base64Data.split(';base64,');
  const contentType = parts[0]?.split(':')[1] || 'application/octet-stream';
  const raw = window.atob(parts[1]);
  const rawLength = raw.length;
  const uInt8Array = new Uint8Array(rawLength);
  for (let i = 0; i < rawLength; ++i) uInt8Array[i] = raw.charCodeAt(i);
  const blob = new Blob([uInt8Array], { type: contentType });
  const url = URL.createObjectURL(blob);
  window.open(url, '_blank');
};

const Modal = ({ title, onClose, children }) => (
  <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(0,0,0,0.5)", display: "flex", justifyContent: "center", alignItems: "center", zIndex: 1000, padding: 20 }}>
     <div style={{ background: "#fff", borderRadius: 12, width: "100%", maxWidth: 650, maxHeight: "90vh", overflowY: "auto", boxShadow: "0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)" }}>
        <div style={{ padding: "20px 24px", borderBottom: "1px solid #e2e8f0", display: "flex", justifyContent: "space-between", alignItems: "center", position: "sticky", top: 0, background: "#fff", zIndex: 10 }}>
           <h3 style={{ margin: 0, fontSize: 18, color: "#1e3a8a", fontWeight: 800 }}>{title}</h3>
           <button onClick={onClose} style={{ background: "none", border: "none", fontSize: 24, lineHeight: 1, cursor: "pointer", color: "#64748b" }}>&times;</button>
        </div>
        <div style={{ padding: 24 }}>
           {children}
        </div>
     </div>
  </div>
);


export default function ConductingAudit() {
  const { activeContext, effectiveRole } = useAudit();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [audits, setAudits] = useState([]);
  const [selectedAudit, setSelectedAudit] = useState(null);
  const [step, setStep] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const role = getUserRole(effectiveRole);
  const isAuditor = role === "auditor";
  const userEmail = (localStorage.getItem("userEmail") || "").toLowerCase().trim();
  const rawRole = (effectiveRole || localStorage.getItem("userRole") || "").toLowerCase();
  const rawUserRole = getRoleByEmail(userEmail, effectiveRole || localStorage.getItem("userRole") || "").toLowerCase();
  const isHQFunctionAuditee = rawRole.includes("hq function") || rawUserRole.includes("hq function");
  const { hqFunctions } = useDynamicMasterData();

  // LEAD AUDITOR LOGIC: The first email in the auditor list is the Lead Auditor
  const getAuditorList = (input) => {
    if (!input) return [];
    if (Array.isArray(input)) return input.map(e => (e || "").toLowerCase().trim());
    if (typeof input === 'string') return input.split(',').map(e => (e || "").trim().toLowerCase());
    return [];
  };
  const auditorList = getAuditorList(selectedAudit?.auditor);
  const isLeadAuditor = isAuditor && auditorList.length > 0 && auditorList[0] === userEmail;

  const [opening, setOpening] = useState({
    meetingDate: "", meetingTime: "", location: "",
    department: "", auditeeName: "", briefDesc: "",
    attendees: [{ name: "", role: "" }],
    mainAuditees: [{ role: "Project Manager", name: "" }, { role: "QMS Coordinator", name: "" }, { role: "HOD", name: "" }],
    selectedDepts: []
  });

  const [checklistRows, setChecklistRows] = useState([]);
  const [deptChecklists, setDeptChecklists] = useState({}); // { "DeptName": { rows: [], selectedIds: [] } }
  const [closeout, setCloseout] = useState({
    meetingDate: "", meetingTime: "", attendees: [{ name: "", role: "" }],
    mainAuditees: [{ role: "Project Manager", name: "" }, { role: "QMS Coordinator", name: "" }, { role: "HOD", name: "" }],
    summary: "", attachments: []
  });

  const [activeTab, setActiveTab] = useState("all");
  const [activeAuditTypeTab, setActiveAuditTypeTab] = useState(() => {
    const email = (localStorage.getItem("userEmail") || "").toLowerCase().trim();
    const roleStr = (rawRole || "").toLowerCase();
    const mappedRole = getRoleByEmail(email, rawRole || "").toLowerCase();
    
    if (roleStr.includes("internal qa manager") || mappedRole.includes("internal qa manager")) return "internal";
    if (roleStr.includes("hq function") || mappedRole.includes("hq function") || roleStr.includes("hq qa manager") || mappedRole.includes("hq qa manager")) return "hq";
    return "internal";
  });
  const [searchQuery, setSearchQuery] = useState("");

  const statusOrder = useMemo(() => ['assigned', 'confirmed', 'opening_meeting', 'conducting', 'closing_meeting', 'report_generated', 'under_review', 'needs_correction', 'auditor_review', 'auditee_reply', 'final_review', 'waiting_for_auditee', 'responded_by_auditee', 'sent_to_reviewer', 'decision_pending', 'closed'], []);

  const filteredGroupedAudits = useMemo(() => {
    if (!audits) return [];
    const searchLower = searchQuery.toLowerCase().trim();
    const isInternalTab = activeAuditTypeTab === 'internal';

    // 1. Filtering
    const filtered = audits.filter(a => {
      if (searchLower && !(a.unit_name || "").toLowerCase().includes(searchLower)) return false;

      // Categorize based on audit_type
      const isSlotInternal = a.audit_type === 'internal';
      
      if (isInternalTab !== isSlotInternal) return false;
      
      if (activeTab === "all") return true;
      if (activeTab === "confirmed") return a.status === "confirmed";
      if (activeTab === "conducting") {
         return ["opening_meeting", "conducting", "report_generated", "under_review", "needs_correction", "auditor_review", "auditee_reply", "final_review", "waiting_for_auditee", "responded_by_auditee", "sent_to_reviewer"].includes(a.status);
      }
      if (activeTab === "under_review") {
         return ["report_generated", "under_review", "needs_correction", "auditor_review", "auditee_reply", "final_review", "waiting_for_auditee", "responded_by_auditee", "sent_to_reviewer"].includes(a.status);
      }
      if (activeTab === "closed") return ["closed", "decision_pending"].includes(a.status);
      return true;
    });

    // 2. Grouping
    const groups = {};
    filtered.forEach(a => {
      const unitName = a.unit_name || "";
      const isSlotInternal = a.audit_type === 'internal';
      const projectName = isSlotInternal && unitName.includes(' — ') ? unitName.split(' — ')[0] : unitName;
      const key = `${projectName}||${a.month}||${a.year}||${a.audit_type}`;
      
      if (!groups[key]) {
        groups[key] = {
          ...a,
          projectName,
          allDepartments: isSlotInternal && unitName.includes(' — ') ? [unitName.split(' — ')[1]] : (a.departments || []),
          childSlots: [a]
        };
      } else {
        if (isSlotInternal) {
          const parts = unitName.split(' — ');
          const dept = parts[1];
          if (dept && !groups[key].allDepartments.includes(dept)) {
            groups[key].allDepartments.push(dept);
          }
        }
        groups[key].childSlots.push(a);
        
        if (statusOrder.indexOf(a.status) > statusOrder.indexOf(groups[key].status)) {
           const savedDepts = groups[key].allDepartments;
           const savedSlots = groups[key].childSlots;
           Object.assign(groups[key], a);
           groups[key].allDepartments = savedDepts;
           groups[key].childSlots = savedSlots;
        }
      }
    });
    return Object.values(groups);
  }, [audits, searchQuery, activeAuditTypeTab, activeTab, statusOrder]);

  // Force HQ tab for functional users if the toggle is hidden
  useEffect(() => {
    if (isHQFunctionAuditee && activeAuditTypeTab !== 'hq') {
      setActiveAuditTypeTab('hq');
    }
  }, [isHQFunctionAuditee, activeAuditTypeTab]);

  const [report, setReport] = useState(null);
  const [reviewerNote, setReviewerNote] = useState("");
  const [auditeeResponses, setAuditeeResponses] = useState([]);
  const [finalDecisions, setFinalDecisions] = useState({});
  const [showSubmittedReport, setShowSubmittedReport] = useState(false);
  const [showFinalChecklistPreview, setShowFinalChecklistPreview] = useState(false);
  const [showOpeningPreview, setShowOpeningPreview] = useState(false);
  const [showCloseoutPreview, setShowCloseoutPreview] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const [allAuditees, setAllAuditees] = useState([]);
  const [allAuditors, setAllAuditors] = useState([]);
  const [isOpeningSubmitted, setIsOpeningSubmitted] = useState(false);
  const [isChecklistSubmitted, setIsChecklistSubmitted] = useState(false);
  const [isCloseoutSubmitted, setIsCloseoutSubmitted] = useState(false);
  const [previewSearch, setPreviewSearch] = useState("");
  const [previewFinding, setPreviewFinding] = useState("");
  const [activePreviewDept, setActivePreviewDept] = useState(null);

  const isInternalAudit = selectedAudit?.audit_type === 'internal';
  const isHQAudit = selectedAudit?.audit_type === 'hq';
  const isHQProjectInternal = isHQAudit && !hqFunctions.includes(selectedAudit?.unit_name);

  // Derive role flags for current selection
  const localStorageUnit = (localStorage.getItem("userUnit") || "").toLowerCase().trim();
  const contextUnit = (activeContext?.unit_name || "").toLowerCase().trim();
  const safeUserUnit = contextUnit || localStorageUnit;
  const safeSlotUnit = (selectedAudit?.unit_name || "").toLowerCase().trim();
  const rawRoleLabel = (effectiveRole || localStorage.getItem("userRole") || "").toLowerCase().trim();
  const isAuditee = (role === "auditee" || rawRoleLabel.includes("hod") || rawRoleLabel.includes("coordinator") || rawRoleLabel.includes("head") || (rawRoleLabel.includes("manager") && !rawRoleLabel.includes("qa"))) && (
    safeSlotUnit === safeUserUnit || 
    safeSlotUnit.startsWith(safeUserUnit + " — ") ||
    safeUserUnit.startsWith(safeSlotUnit + " — ") ||
    (selectedAudit?.departments || []).some(d => {
       const projectRoot = (selectedAudit?.unit_name || "").split(' — ')[0].toLowerCase().trim();
       return `${projectRoot} — ${d.toLowerCase().trim()}` === safeUserUnit;
    }) ||
    (opening.selectedDepts || []).some(d => {
       const projectRoot = (selectedAudit?.unit_name || "").split(' — ')[0].toLowerCase().trim();
       return `${projectRoot} — ${d.toLowerCase().trim()}` === safeUserUnit || d.toLowerCase().trim() === safeUserUnit;
    })
  );



  // 1. Sync activeAuditTypeTab with context and role
  useEffect(() => {
    const rawRole = (effectiveRole || localStorage.getItem("userRole") || "").toLowerCase();
    if (rawRole.includes("internal qa manager")) {
      setActiveAuditTypeTab("internal");
    } else if (rawRole.includes("coordinator")) {
      setActiveAuditTypeTab("hq");
    } else if (activeContext) {
      // Projects site/project units are typically Internal Audits in the dashboard context
      const isInternal = activeContext.unit_type === 'project' || activeContext.unit_name?.includes(' — ');
      setActiveAuditTypeTab(isInternal ? "internal" : "hq");
    }
  }, [activeContext]);

  // 2. Fetch relevant audits
  useEffect(() => {
    fetchAudits();
    fetchAuditees();
    fetchAuditors();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeContext, step === 0]);

  const fetchAuditees = async () => {
    try {
      const res = await API.get('/auditees/', {
        headers: { Authorization: `Token ${localStorage.getItem("token")}` }
      });
      setAllAuditees(res.data);
    } catch (err) {
      console.error("Fetch auditees error:", err);
    }
  };

  const fetchAuditors = async () => {
    try {
      const res = await API.get('/auditors/', {
        headers: { Authorization: `Token ${localStorage.getItem("token")}` }
      });
      setAllAuditors(res.data);
    } catch (err) {
      console.error("Fetch auditors error:", err);
    }
  };

  const userMap = React.useMemo(() => {
    const map = new Map();
    [...allAuditors, ...allAuditees].forEach(u => {
      if (u.email) map.set(u.email.toLowerCase().trim(), u.full_name);
    });
    return map;
  }, [allAuditors, allAuditees]);

  const getName = useCallback((email) => {
    if (!email) return "";
    const e = email.toLowerCase().trim();
    return userMap.get(e) || email;
  }, [userMap]);

  const getAuditorNames = useCallback((auditorInput) => {
    if (!auditorInput) return "Unassigned";
    const emails = Array.isArray(auditorInput) ? auditorInput : [auditorInput];
    return emails.map(e => getName(e)).join(", ");
  }, [getName]);

  const notifyStakeholders = async (stage, customMsg = null) => {
    const currentUnit = (selectedAudit?.unit_name || "").toLowerCase().trim();
    const depts = opening.selectedDepts || [];
    
    // 1. Identify recipients
    const recipients = allAuditees.filter(aud => {
      const u = (aud.unit_name || "").toLowerCase().trim();
      const isProjectHead = u.includes(currentUnit) && (u.includes("head") || u.includes("manager") || u.includes("director"));
      const isProjectCoordinator = u.includes(currentUnit) && (u.includes("coordinator") || u.includes("qms"));
      const isDeptStakeholder = depts.some(d => {
        const deptName = d.toLowerCase().trim();
        return u.includes(deptName) && (u.includes(currentUnit) || u.length < 50);
      });

      if (stage === 'opening_approval') return isProjectHead || isProjectCoordinator;
      if (stage === 'confirmed') return isDeptStakeholder;
      if (stage === 'closeout') return isProjectHead || isProjectCoordinator || isDeptStakeholder;
      return false;
    });

    const defaultMsgs = {
       opening_approval: `The Auditor has proposed dates and departments for the audit of "${selectedAudit.unit_name}". QMS Coordinator, please review and accept in the Conducting Audit module.`,
       confirmed: `The audit for "${selectedAudit.unit_name}" has been confirmed. Department HODs/Coordinators, please prepare for the audit as per the scheduled checklist.`,
       closeout: `Closing Meeting details for audit "${selectedAudit.unit_name}" are now available for review.`
    };
    const msg = customMsg || defaultMsgs[stage] || `Update for audit "${selectedAudit.unit_name}"`;

    for (const rec of recipients) {
      try {
        await API.post('/notifications/create/', { email: rec.email, message: msg }, {
          headers: { Authorization: `Token ${localStorage.getItem("token")}` }
        });
      } catch (e) {
        console.error("Notification failed for:", rec.email, e);
      }
    }
  };

  useEffect(() => {
    const rawUnit = (selectedAudit?.unit_name || "").trim();
    if (!rawUnit) return;

    // Clean project root (handle "Project", "Site" suffixes)
    const cleanUnit = rawUnit.replace(/ project$/gi, "").replace(/ site$/gi, "").trim();
    const projectRoot = cleanUnit.includes(' — ') ? cleanUnit.split(' — ')[0].trim().toUpperCase() : cleanUnit.toUpperCase();

    // 1. FETCH NAMES IF NOT ALREADY FETCHED
    if (opening.selectedDepts && opening.selectedDepts.length > 0 && (allAuditees.length > 0 || allAuditors.length > 0)) {
      
      const isHOFunctionAudit = selectedAudit && hqFunctions.includes(selectedAudit.unit_name);
      const isInternalAuditFlow = (selectedAudit?.unit_name || "").includes(' — ');

      const newMainAuditees = (isHOFunctionAudit || isInternalAuditFlow)
        ? [
            { role: "HOD", name: "" },
            { role: "Dept. Coordinator", name: "" }
          ]
        : [
            { role: "Project Manager", name: "" },
            { role: "QMS Coordinator", name: "" },
            { role: "HOD", name: "" },
            { role: "Dept. Coordinator", name: "" }
          ];

      const getName = (email) => {
        if (!email) return "";
        const e = email.toLowerCase().trim();
        return userMap.get(e) || email;
      };

      if (!isHOFunctionAudit && !isInternalAuditFlow) {
        const projChart = null;
        if (projChart) {
          if (projChart.PROJECT_MANAGER && newMainAuditees[0]) {
             newMainAuditees[0].name = getName(projChart.PROJECT_MANAGER);
          }
          if (projChart.QMS_COORDINATOR && newMainAuditees[1]) {
             newMainAuditees[1].name = getName(projChart.QMS_COORDINATOR);
          }
        }
      }

      const hodNames = new Set();
      const coordNames = new Set();

      opening.selectedDepts.forEach(dept => {
        const d = (dept || "").trim();
        const deptChart = null;
        if (deptChart) {
           if (deptChart.HOD) hodNames.add(getName(deptChart.HOD));
           if (deptChart.COORDINATOR) coordNames.add(getName(deptChart.COORDINATOR));
        }
        const hoChart = null;
        if (hoChart) {
           if (hoChart.HOD) hodNames.add(getName(hoChart.HOD));
           if (hoChart.COORDINATOR) coordNames.add(getName(hoChart.COORDINATOR));
        }
      });

      const hodIdx = (isHOFunctionAudit || isInternalAuditFlow) ? 0 : 2;
      const coordIdx = (isHOFunctionAudit || isInternalAuditFlow) ? 1 : 3;

      if (hodNames.size > 0 && newMainAuditees[hodIdx]) {
        newMainAuditees[hodIdx].name = Array.from(hodNames).join(", ");
      }
      if (coordNames.size > 0 && newMainAuditees[coordIdx]) {
        newMainAuditees[coordIdx].name = Array.from(coordNames).join(", ");
      }
      
      // ONLY initialize if the current state is empty - prevents overwriting user edits
      const isOpeningEmpty = !opening.mainAuditees || opening.mainAuditees.every(a => !a.name);
      if (isOpeningEmpty && !isOpeningSubmitted) {
        setOpening(p => ({ ...p, mainAuditees: newMainAuditees }));
      }

      const isCloseoutEmpty = !closeout.mainAuditees || closeout.mainAuditees.every(a => !a.name);
      if (isCloseoutEmpty && !isCloseoutSubmitted) {
        setCloseout(p => ({ ...p, mainAuditees: newMainAuditees.map(a => ({...a})) }));
      }
    }

  // 2. NO LONGER SYNCING ATTENDEES AUTOMATICALLY 
  // (User wants attendees filled manually for each meeting)
  }, [opening.selectedDepts, allAuditees, allAuditors, isOpeningSubmitted, isCloseoutSubmitted, selectedAudit]);


  const fetchAudits = async () => {
    try {
      setLoading(true);
      const res = await API.get('/audit/slots/', {
        headers: { Authorization: `Token ${localStorage.getItem("token")}` }
      });
      const data = res.data;
        // Audits ready for execution or already in execution
        const activeStatuses = [
          'confirmed', 'opening_meeting', 'conducting', 'closing_meeting', 
          'under_review', 'needs_correction', 'auditor_review', 'auditee_reply', 
          'final_review', 'waiting_for_auditee', 'responded_by_auditee', 
          'sent_to_reviewer', 'decision_pending', 'closed'
        ];

        
        const filtered = data.filter(s => {
          const safeRole = role || "";
          const email = localStorage.getItem("userEmail") || "";
          const mappedUnit = getProjectForEmail(email) || "";
          const contextUnit = (activeContext?.unit_name || "").toLowerCase().trim();
          const safeUserUnit = (localStorage.getItem("userUnit") || contextUnit || mappedUnit).toLowerCase().trim();
          const safeSlotUnit = (s.unit_name || "").toLowerCase().trim();
          
          const safeEmail = email.toLowerCase().trim();
          const rawActiveUnit = (activeContext?.unit_name || "").toLowerCase().trim();
          const activeUnitName = rawActiveUnit.replace(/ project$/gi, "").replace(/ site$/gi, "").trim();
          
          const auditorList = Array.isArray(s.auditor) ? s.auditor.map(e => (e||"").toLowerCase().trim()) : [(s.auditor||"").toLowerCase().trim()];
          const rawRoleLow = (effectiveRole || localStorage.getItem("userRole") || "").toLowerCase().trim();
          const isHQStakeholder = rawRoleLow.includes("(hq project)") || rawRoleLow.startsWith("dept ");
          const isInternalFlow = s.audit_type === 'internal';
          const isHQFlow = s.audit_type === 'hq';
          const isHQFunctionFlow = isHQFlow && hqFunctions.map(f => f.toLowerCase()).includes(safeSlotUnit);
          const isHQProjectFlow = isHQFlow && !isHQFunctionFlow;

          const isHQManager = rawRoleLow === "hq qa manager" || rawRoleLow === "qa manager" || activeContext?.base_role === 'hq_qa_manager';
          const isInternalManager = rawRoleLow.includes("internal qa manager");
          const isAuditor = auditorList.includes(safeEmail);
          const slotProject = (s.unit_name || "").includes(' — ') ? s.unit_name.split(' — ')[0].toLowerCase().trim() : safeSlotUnit;
          
          // Contextual visibility
          const isAtHeadOffice = activeUnitName === "head office" || activeUnitName === "hq" || activeUnitName.includes("office");
          const matchesContext = !activeContext || 
                                 (isAtHeadOffice && (isInternalFlow || isHQFunctionFlow)) || 
                                 (safeSlotUnit.includes(activeUnitName) || activeUnitName.includes(safeSlotUnit)) ||
                                 (s.departments || []).some(d => {
                                    const combined = `${slotProject} — ${d.toLowerCase().trim()}`;
                                    return combined === safeUserUnit || combined.includes(activeUnitName) || activeUnitName.includes(combined);
                                 });

          const isAuditeeInDept = (s.departments || []).some(d => {
             const deptName = d.toLowerCase().trim();
             const combined = `${slotProject} — ${deptName}`;
             return combined === safeUserUnit || deptName === safeUserUnit || safeUserUnit.endsWith(` — ${deptName}`);
          });

          const isAuditee = (
            (safeRole === 'auditee' && (safeSlotUnit === safeUserUnit || safeSlotUnit.startsWith(safeUserUnit + ' — ') || safeUserUnit.startsWith(safeSlotUnit + ' — ') || isAuditeeInDept)) ||
            ((rawRoleLow.includes('hod') || rawRoleLow.includes('coordinator') || rawRoleLow.includes('manager') || rawRoleLow.includes('head')) && 
              !rawRoleLow.includes('qa') &&
             (safeSlotUnit === safeUserUnit || safeSlotUnit.startsWith(safeUserUnit + ' — ') || safeUserUnit.startsWith(safeSlotUnit + ' — ') || isAuditeeInDept))
          );
          
          const showToAllHQ = isHQStakeholder && isHQProjectFlow && s.status === 'confirmed';
          
          // --- STRICT ROLE-BASED VISIBILITY RULES ---
          const rawRoleExact = rawRoleLow.trim();
          const isAuditorRole = rawRoleExact.includes("auditor");
          let isRelevant = false;

          // Rule 0: HQ Function HODs/Coordinators (Prioritize)
          if (isHQFunctionAuditee) {
             isRelevant = isHQFunctionFlow;
          }
          // Rule 3: Auditor Role -> BOTH (Show anything assigned to them)
          else if (isAuditorRole && isAuditor) {
             isRelevant = true;
          } 
          // Rule 1: Internal QA Manager -> ONLY Internal Audits
          else if (isInternalManager) {
             isRelevant = isInternalFlow && matchesContext;
          }
          // Rule 2: QMS Coordinator -> ONLY HQ Audits
          else if (rawRoleExact.includes("coordinator")) {
             isRelevant = !isInternalFlow && matchesContext && (isAuditee || isAuditor);
          }
          // Rule SA: Super Admin sees all audits
          else if (rawRoleExact === "super admin") {
             isRelevant = true;
          }
          // Rule 4: Global HQ Managers -> See ALL for tracking, but access restricted in handleSelectAudit
          else if (isHQManager || rawRoleExact.includes("qa manager")) {
             isRelevant = true;
          }
          // Default: General Auditees / Others
          else {
             // If you are specifically assigned as an auditee, you should ALWAYS see it
             // regardless of the context filter.
             isRelevant = isAuditee || (showToAllHQ && matchesContext);
          }
          
          return isRelevant && activeStatuses.includes(s.status);
        });
        setAudits(filtered);
    } catch (err) {
      console.error("Fetch audits error:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectAudit = async (a, groupDepts = null) => {
    // 0. QUICK PERMISSION CHECK (PREVENT UNNECESSARY LOADING)
    const safeEmail = (userEmail || "").toLowerCase().trim();
    const getAuditorList = (input) => {
      if (!input) return [];
      if (Array.isArray(input)) return input.map(e => (e || "").toLowerCase().trim());
      if (typeof input === 'string') return input.split(',').map(e => (e || "").trim().toLowerCase());
      return [];
    };
    const auditorList = getAuditorList(a.auditor);
    const isSlotAuditor = auditorList.includes(safeEmail);
    const isSlotLead = auditorList.length > 0 && auditorList[0] === safeEmail;
    const hasDataAlready = a.execution_data && Object.keys(a.execution_data).length > 0;

    if (a.status === 'confirmed' && !hasDataAlready && !isSlotAuditor && !role.includes("auditor")) {
       alert("Only the assigned Auditor can start the Opening Meeting.");
       return;
    }

    // 1. CLEAR PREVIOUS STATE TO PREVENT DATA LEAKAGE
    setLoading(true);
    setOpening({
      meetingDate: "", meetingTime: "", location: "",
      department: "", auditeeName: "", briefDesc: "",
      attendees: [{ name: "", role: "" }],
      mainAuditees: [{ role: "Project Manager", name: "" }, { role: "QMS Coordinator", name: "" }, { role: "HOD", name: "" }],
    });
    setChecklistRows([]);
    setSelectedIds([]);
    setDeptChecklists({});
    setCloseout({ 
      meetingDate: "", meetingTime: "", summary: "", auditeeAccepts: "",
      attendees: [{ name: "", role: "" }], 
      attachments: [] 
    });
    setReport(null);
    setReviewerNote("");
    setAuditeeResponses([]);
    setFinalDecisions({});
    setIsOpeningSubmitted(false);
    setIsChecklistSubmitted(false);
    setIsCloseoutSubmitted(false);
    setActivePreviewDept(null);
    setPreviewSearch("");
    setPreviewFinding("");

    try {
      // 2. FETCH FULL DETAILS FOR THE SELECTED AUDIT (INCLUDING EXECUTION DATA)
      const res = await API.get(`/audit/slots/${a.id}/`, {
        headers: { Authorization: `Token ${localStorage.getItem("token")}` }
      });
      const fullAudit = res.data;

      // 3. SET NEW SELECTION
      setSelectedAudit(fullAudit);
      
      const hasData = fullAudit.execution_data && Object.keys(fullAudit.execution_data).length > 0;
      
      if (hasData) {
        const ed = fullAudit.execution_data;
        if (ed.opening) {
          setOpening(ed.opening);
          setIsOpeningSubmitted(!!ed.opening.isSubmitted);
        }
        if (ed.deptChecklists) {
          setDeptChecklists(ed.deptChecklists);
        }
        if (ed.checklistRows) {
          setChecklistRows(ed.checklistRows);
          if (ed.checklistIds) setSelectedIds(ed.checklistIds);
          else if (ed.checklistRows.length < 90) setSelectedIds(ed.checklistRows.map(r => r.id));
          else setSelectedIds([]);
        }
        if (ed.closeout) {
          setCloseout(ed.closeout);
          if (ed.closeout.meetingDate) setIsCloseoutSubmitted(true);
        }
        if (ed.isChecklistSubmitted) setIsChecklistSubmitted(ed.isChecklistSubmitted);
        if (ed.report) setReport(ed.report);
        if (ed.reviewerNote) setReviewerNote(ed.reviewerNote);
        if (ed.auditeeResponses) setAuditeeResponses(ed.auditeeResponses);
        if (ed.finalDecisions) setFinalDecisions(ed.finalDecisions);
      }

      // Step indices in this component:
      // 1: Opening, 2: Checklist, 2.5: Preview, 3: Closeout, 5: Reviewer, 5.2: Needs Correction, 5.5: Final Prep, 6: Auditee Response, 7: Final Review, 8: Closed
      const auditorMap = {
        'confirmed': 1, 'opening_meeting': 1, 'conducting': 2, 'closing_meeting': 3,
        'report_generated': 2.5, 'under_review': 5, 'needs_correction': 5.2,
        'auditor_review': 5.5, 'auditee_reply': 5, 'final_review': 7, 'closed': 8,
        'waiting_for_auditee': 2.5, 'responded_by_auditee': 7, 'sent_to_reviewer': 7,
        'decision_pending': 8
      };

      const managerMap = {
        'confirmed': 0, 'under_review': 5, 'needs_correction': 5, 'auditor_review': 5, 
        'auditee_reply': 5, 'final_review': 5, 'closed': 8,
        'sent_to_reviewer': 5, 'decision_pending': 5
      };

      const auditeeMap = {
        'confirmed': 0.5, 'opening_meeting': 0.5, 'conducting': 0.5, 'closing_meeting': 0.5,
        'report_generated': 0.5, 'under_review': 0.5, 'needs_correction': 0.5, 'auditor_review': 0.5,
        'auditee_reply': 6, 'final_review': 6, 'closed': 8, 'waiting_for_auditee': 6
      };

      const initialStep = (role === "auditor" || role === "super_admin") ? (auditorMap[fullAudit.status] || 0) 
                        : (role === "qa_manager") ? (managerMap[fullAudit.status] || 0) 
                        : (auditeeMap[fullAudit.status] || 3);

      const sSlotUnit = (fullAudit.unit_name || "").toLowerCase().trim();
      const isAuditorSelection = auditorList.includes(safeEmail);
      // ONLY actual QA Managers (HQ or Internal) should go to step 0.5/5. 
      const isManager = (role === "qa_manager");
      const isAuditee = !isAuditorSelection && !isManager && role !== "super_admin";

      // Handle Fresh Audits (Status confirmed but no data yet)
      if (fullAudit.status === 'confirmed' && !hasData) {
        if (!isSlotAuditor) {
          alert("Only the assigned Auditor can start the Opening Meeting.");
          setLoading(false);
          return;
        }
        
        // Lead Auditor goes to Opening, Assists go to Hub
        if (!isSlotLead) {
           setStep(0.5);
        } else {
           // Group logic: If this is a grouped internal audit, merge all departments
           const finalDepts = groupDepts && groupDepts.length > 0 ? groupDepts : (fullAudit.departments || []);
           const projectName = (fullAudit.unit_name || "").includes(' — ') ? fullAudit.unit_name.split(' — ')[0] : fullAudit.unit_name;

           setOpening(p => ({
             ...p,
             department: projectName,
             meetingDate: fullAudit.prop_start || "",
             selectedDepts: finalDepts,
           }));
           setStep(0.5);
        }
      } else {
        // Direct routing based on role and status
        if (isAuditee) {
           if (initialStep < 6) setStep(3);
           else setStep(initialStep);
        } else if (isManager) {
           const isHQMan = rawUserRole.includes("hq") || rawUserRole === "qa manager";
           const isInternalMan = rawUserRole.includes("internal");
           const isInternalSlot = fullAudit.audit_type === 'internal';
           const isHQSlot = fullAudit.audit_type === 'hq';

           // 1. Cross-Type Restriction: Managers see the plan for tracking but can only open CLOSED audits of the other type
           if (isHQMan && isInternalSlot && fullAudit.status !== 'closed') {
              alert("Access Restricted: This is an Internal Project Audit. You can view the final report once it is fully closed.");
              setLoading(false);
              return;
           }
           if (isInternalMan && isHQSlot && fullAudit.status !== 'closed') {
              alert("Access Restricted: This is an HQ Audit. You can view the final report once it is fully closed.");
              setLoading(false);
              return;
           }

           // 2. Normal Reviewer Restriction: Cannot open own type until it's submitted for review (Step 5) or closed (Step 8)
           if (initialStep >= 5) setStep(initialStep);
           else {
              alert("Audit is still being conducted by the Auditor. You will be able to review once it is submitted.");
              setStep(0);
           }
        } else {
           if (fullAudit.status === 'opening_meeting') {
              setStep(1); 
           } else {
              const routeTo = (initialStep >= 1 && initialStep <= 3) ? 0.5 : initialStep;
              setStep(role === "auditor" ? routeTo : initialStep);
           }
        }
      }
    } catch (err) {
      console.error("Error selecting audit:", err);
      alert("Error loading audit data. Please try again.");
    } finally {
      setLoading(false);
    }
  };
  // Polling for real-time collaboration updates
  useEffect(() => {
    let interval;
    if (selectedAudit && ['conducting', 'opening_meeting', 'confirmed', 'needs_correction'].includes(selectedAudit.status)) {
      interval = setInterval(async () => {
        try {
          const res = await API.get(`/audit/slots/${selectedAudit.id}/`, {
            headers: { 'Authorization': `Token ${localStorage.getItem('token')}` }
          });
          const data = res.data;
          if (data.execution_data) {
             const ex = data.execution_data;
             // Protect local edits for Lead Auditor while on the specific step
             if (ex.opening && !(step === 1 && isLeadAuditor)) {
               setOpening(ex.opening);
               setIsOpeningSubmitted(!!ex.opening.isSubmitted);
             }
             // Protect checklist data while Auditor is editing or previewing
             if (ex.checklistRows && step !== 2 && step !== 2.5) setChecklistRows(ex.checklistRows);
             if (ex.checklistIds && step !== 2 && step !== 2.5) setSelectedIds(ex.checklistIds);
             if (ex.deptChecklists && step !== 2 && step !== 2.5) setDeptChecklists(ex.deptChecklists);
             if (ex.closeout && !(step === 3 && isLeadAuditor)) {
               setCloseout(ex.closeout);
               if (ex.closeout.meetingDate) setIsCloseoutSubmitted(true);
             }
             if (ex.report) setReport(ex.report);
             if (ex.reviewerNote) setReviewerNote(ex.reviewerNote);
          }
          if (data.status !== selectedAudit.status) {
              setSelectedAudit(data);
          }
        } catch (err) {
          console.error("Polling error:", err);
        }
      }, 10000); // 10 seconds
    }
    return () => clearInterval(interval);
  }, [selectedAudit?.id, selectedAudit?.status, step, isLeadAuditor]);

  const syncProgress = async (nextStep, updatedData = {}, overrideStatus = null) => {
    if (!selectedAudit) return;
    
    const newExData = {
       opening, checklistRows, deptChecklists, closeout, report, 
       reviewerNote, auditeeResponses, finalDecisions,
       ...updatedData
    };

    try {
      const statusMapArr = {
        0.5: 'conducting',
        1: 'confirmed',
         2: 'conducting',
        2.5: 'conducting',
        3: 'conducting',
        4: 'report_generated',
        5: 'under_review',
        5.2: 'needs_correction',
        5.5: 'auditor_review',
        6: 'auditee_reply',
        7: 'final_review',
        8: 'closed'
      };
      
      const payloadStatus = overrideStatus || statusMapArr[nextStep] || 'under_review';
      const payload = { execution_data: newExData, status: payloadStatus };

      const response = await API.patch(`/audit/slots/${selectedAudit.id}/`, payload, {
        headers: { Authorization: `Token ${localStorage.getItem("token")}` }
      });
      
      setSelectedAudit(response.data);

      setStep(nextStep);

    } catch (err) {
      console.error("Sync error:", err);
      setStep(nextStep);
    }
  };

  const addAttendee = () =>
    setOpening(p => ({ ...p, attendees: [...p.attendees, { name: "", role: "" }] }));

  const updateAttendee = (idx, field, val) =>
    setOpening(p => {
      const a = [...p.attendees];
      a[idx][field] = val;
      return { ...p, attendees: a };
    });

  const removeAttendee = (idx) =>
    setOpening(p => ({ ...p, attendees: p.attendees.filter((_, i) => i !== idx) }));

  const submitOpening = async (e) => {
    e.preventDefault();
    const isHQProject = !(selectedAudit?.unit_name || "").includes(' — ') && !hqFunctions.includes(selectedAudit?.unit_name);
    
    // Flatten mainAuditees to auditeeName for report compatibility
    const combined = (opening.mainAuditees || []).map(a => a.name).filter(Boolean).join(", ");
    const updatedOpening = { ...opening, auditeeName: combined, isSubmitted: true };
    setOpening(updatedOpening);

    const nextStatus = (isHQProject && selectedAudit?.status === 'assigned') ? 'opening_meeting' : (selectedAudit?.status === 'opening_meeting' ? 'opening_meeting' : 'conducting');
    
    await syncProgress(0.5, { opening: updatedOpening }, nextStatus);
    setIsOpeningSubmitted(true);
    
    if (nextStatus === 'opening_meeting') {
       notifyStakeholders('opening_approval');
       alert(" Opening Meeting details sent to Project PM and QMS Coordinator for approval.");
    } else {
       alert(" Opening meeting details saved.");
    }
  };

  const handleApproveOpening = async () => {
    if (!selectedAudit) return;
    await syncProgress(3, {}, 'confirmed'); 
    notifyStakeholders('confirmed');
    alert(" Audit schedule and departments accepted. Audit is now formally CONFIRMED.");
    setStep(0); 
  };

  const submitChecklist = (rows, ids, shouldAdvance = true, activeDept = null, allDeptsData = null) => {
    let updatedDeptChecklists = allDeptsData || { ...deptChecklists };
    if (activeDept) {
      updatedDeptChecklists[activeDept] = { rows, selectedIds: ids };
      setDeptChecklists(updatedDeptChecklists);
    } else {
      setChecklistRows(rows);
      setSelectedIds(ids);
    }

    if (shouldAdvance) {
      syncProgress(2.5, { 
        checklistRows: activeDept ? checklistRows : rows, 
        checklistIds: activeDept ? selectedIds : ids,
        deptChecklists: updatedDeptChecklists
      }, 'conducting');
    } else {
      syncProgress(2, { 
        checklistRows: activeDept ? checklistRows : rows, 
        checklistIds: activeDept ? selectedIds : ids,
        deptChecklists: updatedDeptChecklists
      }, selectedAudit?.status || 'conducting');
      const msg = isLeadAuditor 
        ? "Audit progress saved successfully. You can continue editing."
        : "Audit progress saved and synchronized with the Lead Auditor.";
      alert(`✅ ${msg}`);
    }
  };

  const handlePreviewChecklist = (rows, ids, activeDept = null, allDeptsData = null) => {
    let updatedDeptChecklists = allDeptsData || { ...deptChecklists };
    if (activeDept && !allDeptsData) {
      updatedDeptChecklists[activeDept] = { rows, selectedIds: ids };
    }
    
    setDeptChecklists(updatedDeptChecklists);
    
    // Update main state for the preview page to consume
    if (!activeDept) {
      setChecklistRows(rows);
      setSelectedIds(ids);
    } else {
      // If dept-based, the preview page logic already handles merging or individual view
      // But we should ensure the activePreviewDept is set
      if (!activePreviewDept) setActivePreviewDept(activeDept);
    }

    // Local transition for speed - skipping network sync here
    // Progress will be saved when they click 'Finalize' or 'Save Progress'
    setStep(2.5);
  };

  const finalizeAndSendToReviewer = async (rows, ids, activeDept = null, allDeptsData = null) => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      let finalRows = rows;
    let finalIds = ids;
    let updatedDeptChecklists = allDeptsData || { ...deptChecklists };

    if (activeDept && !allDeptsData) {
      updatedDeptChecklists[activeDept] = { rows, selectedIds: ids };
    }
    
    setDeptChecklists(updatedDeptChecklists);
    
    if (Object.keys(updatedDeptChecklists).length > 0) {
      finalRows = [];
      finalIds = [];
      Object.entries(updatedDeptChecklists).forEach(([dept, data]) => {
        data.rows.forEach(r => {
           if (data.selectedIds.includes(r.id)) {
              finalRows.push({ ...r, deptName: (dept === "null" || !dept) ? "General" : dept });
              finalIds.push(r.id);
           }
        });
      });
    }

    const finalizedFindings = finalRows.filter(r => finalIds.includes(r.id));
    const newReport = { opening, checklistRows: finalizedFindings, deptChecklists: updatedDeptChecklists, generatedAt: new Date().toLocaleString() };
    const newResponses = finalizedFindings
      .filter(r => (r.finding && r.finding !== "Compliance" && r.finding !== "N/A"))
      .map(r => ({
      ...r,
      isoClauseNo: r.clauseNo,
      isoClauseTitle: r.clauseTitle,
      area: r.areaOfFinding,
      findings: r.currentEvidence,
      category: r.finding,
      riskLevel: r.riskLevel || "",
      targetDate: r.targetDate || "",
      actionTaken: "",
      evidenceFile: null,
      ncClosure: ""
    }));

    setReport(newReport);
    setAuditeeResponses(newResponses);
    await syncProgress(5, { 
      checklistRows: finalRows, 
      checklistIds: finalIds, 
      deptChecklists: updatedDeptChecklists,
      report: newReport, 
      auditeeResponses: newResponses, 
      isChecklistSubmitted: true 
    }, 'under_review');
    
    alert(`✅ Audit Report and findings finalized and sent to ${selectedAudit?.audit_type === 'hq' ? "HQ QA Manager" : "Internal QA Manager"} for formal verification.`);
    
    // Automatically return to the main list after finalizing
    setStep(0);
    setSelectedAudit(null);
    } catch (err) {
      console.error("Finalize error:", err);
      alert("Error finalizing audit. Please check your connection and try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const submitToReviewer = async () => {
    if (!report) {
       alert("Please finalize the checklist first.");
       return;
    }
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      await syncProgress(5, {}, 'under_review');
      alert(` Audit Report and findings sent to ${selectedAudit?.audit_type === 'hq' ? "HQ QA Manager" : "Internal QA Manager"} for formal verification.`);
      setStep(0);
      setSelectedAudit(null);
    } catch (err) {
      console.error("Submit to reviewer error:", err);
      alert("Error sending to reviewer. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };



  const submitCloseout = async (e) => {
    e.preventDefault();
    
    // 1. Prepare data
    const finalizedFindings = checklistRows.filter(r => selectedIds.includes(r.id));
    
    const newReport = { 
      opening, 
      checklistRows: finalizedFindings, 
      closeout, 
      generatedAt: new Date().toLocaleString() 
    };
    
    const newResponses = finalizedFindings
      .filter(r => (r.finding && r.finding !== "Compliance" && r.finding !== "N/A"))
      .map(r => ({
        ...r,
        isoClauseNo: r.clauseNo,
        isoClauseTitle: r.clauseTitle,
        area: r.areaOfFinding,
        findings: r.currentEvidence,
        category: r.finding,
        riskLevel: r.riskLevel || "",
        targetDate: r.targetDate || "",
        actionTaken: "",
        evidenceFile: null,
        ncClosure: ""
    }));
    
    // 2. Update local state
    setReport(newReport);
    setAuditeeResponses(newResponses);
    setIsCloseoutSubmitted(true);
    
    // 3. Determine status transition
    // Only send to auditee (auditee_reply) if BOTH checklist and closeout are done.
    // Otherwise, just keep it in 'conducting' so they can still fill the other parts.
    const isReadyForFinalCirculation = isChecklistSubmitted && finalizedFindings.length > 0;
    
    let nextStatus = selectedAudit?.status || 'conducting';
    if (isReadyForFinalCirculation) {
       nextStatus = 'auditee_reply';
    }
    
    const nextStep = 0.5; // Back to hub
    
    await syncProgress(nextStep, { 
      closeout, 
      report: newReport, 
      auditeeResponses: newResponses, 
      isCloseoutSubmitted: true,
      deptChecklists
    }, nextStatus);
    
    if (nextStatus === 'auditee_reply') {
      alert(" Closing meeting details submitted. Audit report sent to Auditee for response.");
      notifyStakeholders('closeout');
    } else {
      alert(" Closing meeting details saved! You can now continue with the Checklist Execution.");
    }
  };



  const submitReviewer = (note, status = "approved", updatedRows) => {
    setReviewerNote(note);
    const newReport = updatedRows ? { ...report, checklistRows: updatedRows } : report;
    if (updatedRows) setReport(newReport);
    
    if (status === "rejected") {
      syncProgress(5.2, { reviewerNote: note, report: newReport }, 'needs_correction'); 
      alert(" Report sent back to Auditor for corrections.");
    } else {
      syncProgress(5.5, { reviewerNote: note, report: newReport }, 'auditor_review'); 
      alert(" Report verified! Sent to Auditor for final circulation.");
    }
  };



  const closeAuditPermanently = () => {
    if (!isCloseoutSubmitted) {
      alert(" You must fill out the Closing Meeting details before permanently closing the audit.");
      return;
    }
    syncProgress(8); 
    alert(" Audit Closed Successfully!");
  };


  const submitAuditeeResponse = (responses) => {
    setAuditeeResponses(responses);
    const decisions = Object.fromEntries(responses.map(r => [r.id, ""]));
    setFinalDecisions(decisions);
    syncProgress(7, { auditeeResponses: responses, finalDecisions: decisions });
    alert(" Response submitted! Auditor notified to review evidence.");
  };

  const submitFinalReview = (decisions) => {
    setFinalDecisions(decisions);
    const anyRejected = Object.values(decisions).some(v => v === "Rejected");
    if (anyRejected) {
      alert("❌ Some findings rejected. Auditee notified to resubmit corrections.");
      syncProgress(6, { finalDecisions: decisions });
    } else {
      if (!isCloseoutSubmitted) {
        alert(" All findings are accepted, but you must complete the Closing Meeting details before the audit can be fully closed. Please click the 'Fill Closing Meeting' button.");
        syncProgress(7, { finalDecisions: decisions }); 
        return;
      }
      alert(" All findings accepted! Final Audit Closure Report sent to Auditee.");
      syncProgress(8, { finalDecisions: decisions });
    }
  };

  return (
    <div style={s.page}>
      {/* Header */}
      <header style={s.header}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <h1 style={s.headerTitle}>L & T Construction</h1>
          <span style={{ color: 'rgba(255,255,255,0.7)', fontSize: '0.9rem' }}>| Conducting Audit</span>
        </div>
        <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', marginRight: 8 }}>
            <span style={{ color: '#fff', fontSize: '0.85rem', fontWeight: 700, lineHeight: 1.2 }}>{localStorage.getItem('userName') || "Profile"}</span>
            <span style={{ color: 'rgba(255,255,255,0.8)', fontSize: '0.75rem', lineHeight: 1.2 }}>{rawRole || "User"}</span>
          </div>
          <button onClick={() => navigate("/dashboard")} style={s.logoutBtn}>Home</button>
        </div>
      </header>


      <div style={s.main}>
        <h2 style={s.pageTitle}>🔍 Conducting Audit</h2>
        <p style={s.pageSubtitle}>Module 3 — Perform and record audit findings</p>




        {/* STEP 0.5: Category Hub for Audit Execution */}
        {step === 0.5 && selectedAudit && (
          <div style={s.card}>
            {reviewerNote && selectedAudit?.status !== 'closed' && (
               <div style={{ background: "#f0f9ff", border: "1px solid #bae6fd", borderLeft: "5px solid #0284c7", padding: "16px 20px", borderRadius: 12, marginBottom: 24 }}>
                  <strong style={{ color: "#0369a1", fontSize: 15, display: "block", marginBottom: 4 }}>📝 Reviewer's Feedback & Instructions:</strong>
                  <p style={{ margin: 0, fontSize: 14, color: "#0c4a6e", fontStyle: "italic", lineHeight: 1.5 }}>"{reviewerNote}"</p>
               </div>
            )}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
              <div>
                <h3 style={{ margin: "0 0 8px", fontSize: 22, color: "#1e3a8a", fontWeight: 800 }}>🎯 Audit Execution Categories</h3>
                <p style={{ margin: 0, fontSize: 14, color: "#64748b" }}>Select a module to execute for {selectedAudit.unit_name.includes(' — ') ? selectedAudit.unit_name.split(' — ')[0] : selectedAudit.unit_name}.</p>
              </div>
              <button style={s.backBtn} onClick={() => { setStep(0); setSelectedAudit(null); }}>← Back to Audit List</button>
            </div>
            
            <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: 16 }}>
              <button 
                type="button" onClick={() => {
                    if (!isOpeningSubmitted && (role === "auditee" || (!isLeadAuditor && role !== "super_admin"))) {
                       alert("⚠️ Restricted: Only the Lead Auditor can record the Opening Meeting. Auditees can view these details once submitted.");
                   } else {
                      setStep(1);
                   }
                }}

                style={{ ...s.card, boxShadow: "none", cursor: "pointer", transition: "all 0.2s", display: "flex", alignItems: "center", padding: 24, margin: 0, textAlign: "left", background: isOpeningSubmitted ? "#f0fdf4" : "#fff", position: "relative", border: isOpeningSubmitted ? "2px solid #86efac" : "1.5px solid #e2e8f0" }}
              >
                <div style={{ marginRight: 20, color: isOpeningSubmitted ? "#166534" : "#3b82f6" }}>
                   {isOpeningSubmitted ? <CheckCircle size={36} strokeWidth={2.5} /> : <Users size={36} strokeWidth={2} />}
                </div>
                <div style={{ flex: 1 }}>
                   <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                      <h4 style={{ margin: "0 0 4px", fontSize: 18, color: "#1e3a8a", fontWeight: 800 }}>Opening Meeting</h4>
                      {isOpeningSubmitted && <span style={{ fontSize: 10, background: "#dcfce7", color: "#166534", padding: "2px 8px", borderRadius: 12, fontWeight: 700 }}>COMPLETED</span>}
                   </div>
                   <p style={{ margin: 0, fontSize: 13, color: "#64748b" }}>Record the meeting date, location, attendees, and audit scope details.</p>
                </div>
                <div style={{ color: "#3b82f6", fontWeight: "bold" }}>{isOpeningSubmitted ? "View Details →" : "Enter Category →"}</div>
              </button>
              
              <button 
                type="button" 
                onClick={() => {
                   const hasChecklistData = (checklistRows && checklistRows.length > 0) || 
                                            (deptChecklists && Object.keys(deptChecklists).length > 0);
                   
                    if (!isOpeningSubmitted && !isLeadAuditor && role !== "super_admin") {
                       alert("⚠️ Restricted: The Lead Auditor must complete the Opening Meeting before other auditors can access the checklist.");
                    } else if (isOpeningSubmitted && !hasChecklistData && !isLeadAuditor) {
                      alert("⚠️ Access Pending: The Lead Auditor has not yet initiated the checklist. Support Auditors can join once the Lead Auditor has started the audit execution.");
                   } else {
                      setStep(2);
                   }
                }}

                style={{ ...s.card, boxShadow: "none", cursor: "pointer", transition: "all 0.2s", display: "flex", alignItems: "center", padding: 24, margin: 0, textAlign: "left", 
                  background: isChecklistSubmitted ? "#f0fdf4" : "#fff", 
                  border: isChecklistSubmitted ? "2px solid #86efac" : "1.5px solid #e2e8f0", 
                  opacity: (!isOpeningSubmitted && !isLeadAuditor) ? 0.6 : 1
                }}
              >
                <div style={{ marginRight: 20, color: isChecklistSubmitted ? "#166534" : "#3b82f6" }}>
                   {isChecklistSubmitted ? <CheckCircle size={36} strokeWidth={2.5} /> : <ClipboardCheck size={36} strokeWidth={2} />}
                </div>
                <div style={{ flex: 1 }}>
                   <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                      <h4 style={{ margin: "0 0 4px", fontSize: 18, color: "#1e3a8a", fontWeight: 800 }}>Audit Execution & Preview</h4>
                      {isChecklistSubmitted ? (
                        <span style={{ fontSize: 10, background: "#dcfce7", color: "#166534", padding: "2px 8px", borderRadius: 12, fontWeight: 700 }}>COMPLETED</span>
                      ) : (
                        checklistRows.some(r => r.currentEvidence) && <span style={{ fontSize: 10, background: "#eff6ff", color: "#1e40af", padding: "2px 8px", borderRadius: 12, fontWeight: 700 }}>IN PROGRESS</span>
                      )}
                   </div>
                   <p style={{ margin: 0, fontSize: 13, color: "#64748b" }}>Select requirements, apply findings, calculate risks, and preview the checklist.</p>
                </div>
                <div style={{ color: "#3b82f6", fontWeight: "bold" }}>{isChecklistSubmitted ? "View Details →" : "Enter Category →"}</div>
              </button>

              <button 
                type="button" onClick={() => {
                   if (!isOpeningSubmitted && !isLeadAuditor && role !== "super_admin") {
                      alert("⚠️ Restricted: The Lead Auditor must complete the Opening Meeting before other auditors can access the Closing Meeting.");
                   } else if (!isCloseoutSubmitted && (role === "auditee" || (!isLeadAuditor && role !== "super_admin"))) {
                      alert("⚠️ Restricted: Only the Lead Auditor can conduct the Closing Meeting. Auditees can view these details once submitted.");
                   } else {
                      setStep(3);
                   }
                }}
                style={{ ...s.card, boxShadow: "none", cursor: "pointer", transition: "all 0.2s", display: "flex", alignItems: "center", padding: 24, margin: 0, textAlign: "left", 
                  background: isCloseoutSubmitted ? "#f0fdf4" : "#fff", 
                  border: isCloseoutSubmitted ? "2px solid #86efac" : "1.5px solid #e2e8f0", 
                  opacity: (!isOpeningSubmitted && !isLeadAuditor) ? 0.6 : 1
                }}
              >
                <div style={{ marginRight: 20, color: isCloseoutSubmitted ? "#166534" : "#3b82f6" }}>
                   {isCloseoutSubmitted ? <CheckCircle size={36} strokeWidth={2.5} /> : <PlayCircle size={36} strokeWidth={2} />}
                </div>
                <div style={{ flex: 1 }}>
                   <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                      <h4 style={{ margin: "0 0 4px", fontSize: 18, color: "#1e3a8a", fontWeight: 800 }}>Closing Meeting</h4>
                      {isCloseoutSubmitted && <span style={{ fontSize: 10, background: "#dcfce7", color: "#166534", padding: "2px 8px", borderRadius: 12, fontWeight: 700 }}>COMPLETED</span>}
                   </div>
                   <p style={{ margin: 0, fontSize: 13, color: "#64748b" }}>Formalize the final meeting times, summarize conclusions, and generate the final report.</p>
                </div>
                <div style={{ color: "#3b82f6", fontWeight: "bold" }}>{isCloseoutSubmitted ? "View Details →" : "Enter Category →"}</div>
              </button>

              {isOpeningSubmitted && isChecklistSubmitted && (
                 <div style={{ ...s.card, background: "#eff6ff", border: "1px solid #bfdbfe", padding: 20 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                       <div style={{ flex: 1 }}>
                          <h4 style={{ margin: "0 0 4px", fontSize: 16, color: "#1e3a8a", fontWeight: 800 }}>Formal Report Verification</h4>
                          <p style={{ margin: 0, fontSize: 12, color: "#475569" }}>Send the finalized execution findings to the {selectedAudit?.audit_type === 'hq' ? "HQ QA Manager" : "Internal QA Manager"} for review.</p>
                       </div>
                       <button 
                          style={{ ...s.submitBtn, background: (report && (selectedAudit.status === 'report_generated' || selectedAudit.status === 'conducting')) ? "linear-gradient(90deg, #1e3a8a, #3b82f6)" : "#94a3b8", opacity: isSubmitting ? 0.7 : 1 }} 
                          disabled={isSubmitting || !report || (selectedAudit.status !== 'report_generated' && selectedAudit.status !== 'conducting')}
                          onClick={submitToReviewer}>
                            {isSubmitting ? "Sending..." : `Send to ${selectedAudit?.audit_type === 'hq' ? "HQ QA Manager" : "Internal QA Manager"}`}
                        </button>
                    </div>
                 </div>
              )}
            </div>
          </div>
        )}

        {/* STEP 0: Selection (Visible to all authorized roles) */}
        {step === 0 && (
          <div style={s.card}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginBottom: 24, flexWrap: "wrap", gap: 16 }}>
              <div>
                <h3 style={{ ...s.cardTitle, marginBottom: 4 }}> Audit Assignments</h3>
                <p style={s.cardDesc}>Select an audit module to begin execution or continue tracking.</p>
              </div>
              <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                 <div style={{ position: "relative" }}>
                    <input 
                      type="text" 
                      placeholder="Search department..." 
                      value={searchQuery}
                      onChange={e => setSearchQuery(e.target.value)}
                      style={{ ...s.input, width: 240, paddingLeft: 36, borderRadius: 20, fontSize: 13 }}
                    />
                    <span style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: "#94a3b8" }}>🔍</span>
                 </div>
              </div>
            </div>

            {/* Main Tabs for Audit Type - Separating Internal vs HQ Audits */}
            {(() => {
              const rawRole = (effectiveRole || localStorage.getItem("userRole") || "").toLowerCase();
              const showTypeToggle = !rawRole.includes("internal qa manager") && !rawRole.includes("coordinator") && rawRole !== "hq qa manager" && !isHQFunctionAuditee;
              if (!showTypeToggle || audits.length === 0) return null;
              
              return (
                <div style={{ display: "flex", gap: 8, marginBottom: 20, background: "#f1f5f9", padding: 4, borderRadius: 12, width: "fit-content" }}>
                  {["internal", "hq"].map(type => (
                      <button 
                        key={type} 
                        onClick={() => setActiveAuditTypeTab(type)}
                        style={{
                          background: activeAuditTypeTab === type ? "#fff" : "transparent",
                          border: "none", padding: "8px 24px", fontSize: 13, fontWeight: 700, cursor: "pointer",
                          color: activeAuditTypeTab === type ? "#1e3a8a" : "#64748b",
                          borderRadius: 8,
                          boxShadow: activeAuditTypeTab === type ? "0 2px 4px rgba(0,0,0,0.05)" : "none",
                          transition: "all 0.2s"
                        }}
                      >
                        {type === "internal" ? "Internal Audits" : "HQ Audits"}
                      </button>
                  ))}
                </div>
              );
            })()}

            {/* Tabs for filtering */}
            <div style={{ display: "flex", gap: 12, marginBottom: 20, borderBottom: "1px solid #e2e8f0", paddingBottom: 12, overflowX: "auto" }}>
               {(role === "auditee" ? ["all", "confirmed", "conducting", "closed"] : ["all", "confirmed", "conducting", "under_review", "closed"]).map(tab => (
                  <button 
                    key={tab} 
                    onClick={() => setActiveTab(tab)}
                    style={{
                       background: "none", border: "none", padding: "6px 12px", fontSize: 12, fontWeight: 700, cursor: "pointer",
                       color: activeTab === tab ? "#2563eb" : "#64748b",
                       borderBottom: activeTab === tab ? "2px solid #2563eb" : "2px solid transparent",
                       transition: "all 0.2s", whiteSpace: "nowrap"
                    }}
                  >
                     {tab === "all" ? "All" : tab === "confirmed" ? "Confirmed" : tab === "conducting" ? "Conducting" : tab === "under_review" ? "Under Review" : "Closed"}
                  </button>
               ))}
            </div>

            {loading ? (
              <div style={{ textAlign: "center", padding: "40px" }}>Loading available audits...</div>
            ) : (
              filteredGroupedAudits.length === 0 ? (
                <div style={{ ...s.notifBox, textAlign: "center", padding: "40px", background: "#f8fafc" }}>
                  <div style={{ fontSize: 32, marginBottom: 12 }}>🔍</div>
                  <p style={{ margin: 0, color: "#64748b" }}>No audits found matching your criteria.</p>
                </div>
              ) : (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 16 }}>
                  {filteredGroupedAudits.map(a => (
                    <div key={`${a.projectName}-${a.month}-${a.year}`} style={{
                      borderRadius: 12, padding: 18, border: "1.5px solid #e2e8f0", background: "#fff", cursor: "pointer",
                      boxShadow: "0 2px 4px rgba(0,0,0,0.04)", transition: "all 0.2s"
                    }} 
                    onMouseEnter={e => {
                      e.currentTarget.style.transform = "translateY(-3px)";
                      e.currentTarget.style.boxShadow = "0 12px 20px rgba(0,0,0,0.08)";
                      e.currentTarget.style.borderColor = "#3b82f6";
                    }}
                    onMouseLeave={e => {
                      e.currentTarget.style.transform = "translateY(0)";
                      e.currentTarget.style.boxShadow = "0 2px 4px rgba(0,0,0,0.04)";
                      e.currentTarget.style.borderColor = "#e2e8f0";
                    }}
                    onClick={() => handleSelectAudit(a, a.allDepartments)}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                         <span style={{ 
                           fontSize: 10, fontWeight: 800, 
                            color: a.audit_type === 'internal' ? "#2563eb" : "#7c3aed", 
                            background: a.audit_type === 'internal' ? "#eff6ff" : "#f5f3ff", 
                            padding: "3px 8px", borderRadius: 4, textTransform: "uppercase" 
                          }}>
                              {a.audit_type === 'internal' ? "Internal Audit" : "HQ Audit"}
                         </span>
                         <span style={{ fontSize: 11, fontWeight: 700, color: "#64748b" }}>{a.month} {a.year}</span>
                      </div>
                      
                      <h4 style={{ margin: "0 0 12px", fontSize: 16, color: "#1e3a8a", fontWeight: 800, lineHeight: 1.3 }}>{a.projectName}</h4>
                      
                      {a.allDepartments && a.allDepartments.length > 0 && (
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginBottom: 16 }}>
                           {a.allDepartments.map(d => (
                             <span key={d} style={{ fontSize: 10, background: "#f1f5f9", color: "#475569", padding: "2px 8px", borderRadius: 4, border: "1px solid #e2e8f0" }}>{d}</span>
                           ))}
                        </div>
                      )}

                      <div style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: 16 }}>
                         <div style={{ fontSize: 12, color: "#475569" }}>
                            <strong>Auditor:</strong> {getAuditorNames(a.auditor)}
                         </div>
                      </div>

                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingTop: 12, borderTop: "1px solid #f1f5f9" }}>
                         <div style={{
                              fontSize: 10, fontWeight: 800, textTransform: "uppercase", padding: "4px 8px", borderRadius: 4,
                              background: a.status === "confirmed" ? "#dbeafe" : (role === "auditee" && !["confirmed", "closed"].includes(a.status)) ? "#f0fdf4" : (["opening_meeting", "conducting"].includes(a.status)) ? "#f0fdf4" : (a.status === 'under_review') ? "#fdf2f8" : "#f1f5f9",
                              color: a.status === "confirmed" ? "#1e40af" : (role === "auditee" && !["confirmed", "closed"].includes(a.status)) ? "#166534" : (["opening_meeting", "conducting"].includes(a.status)) ? "#166534" : (a.status === 'under_review') ? "#9d174d" : "#475569"
                         }}>
                             {( (a.status === 'closed' || ['waiting_for_auditee', 'responded_by_auditee', 'sent_to_reviewer', 'decision_pending'].includes(a.status)) ? 'CLOSED' : a.status === 'confirmed' ? 'Confirmed' : (role === 'auditee' && !['confirmed', 'closed'].includes(a.status)) ? 'Conducting' : (['opening_meeting', 'conducting'].includes(a.status)) ? 'In Progress' : a.status?.replace('_', ' ') )}
                         </div>
                         <span style={{ fontSize: 12, color: "#3b82f6", fontWeight: 700 }}>Open Project →</span>
                      </div>
                    </div>
                  ))}
                </div>
              )
            )}
          </div>
        )}

        {/* STEP 1: Opening Meeting */}
        {step === 1 && (
          false ? ( // Removed restriction to allow Auditees to view details
            <div style={s.card}><p style={{ color: "#dc2626", fontWeight: 700 }}>⚠️ Restricted: Only the assigned Auditor can perform the Opening Meeting.</p></div>
          ) : (
            <div style={s.card}>
              <h3 style={s.cardTitle}> Opening Meeting Details</h3>
              <p style={s.cardDesc}>Record or review the details of the audit opening meeting</p>
              
              {(() => {
                const isHQFunction = hqFunctions.includes(selectedAudit?.unit_name);
                const isHQProject = !(selectedAudit?.unit_name || "").includes(' — ') && !isHQFunction;
                const isPendingApproval = selectedAudit?.status === 'opening_meeting';
                const sUnit = (localStorage.getItem("userUnit") || "").toLowerCase().trim();
                const exactRole = getRoleByEmail(userEmail);
                
                // Read-only if submitted, pending approval (for non-auditors), or IF USER IS AUDITOR BUT NOT THE LEAD
                const showReadOnly = isOpeningSubmitted || (isPendingApproval && !isAuditor) || (isAuditor && !isLeadAuditor);

                let canApprove = false;
                let isViewOnly = false;
                let approverTitle = "QMS Coordinator";

                if (isHQFunction) {
                   approverTitle = "HOD";
                   if (exactRole === "HQ Function HOD") canApprove = true;
                   else if (exactRole === "HQ Function Coordinator") isViewOnly = true;
                   else {
                      // Fallbacks if role wasn't explicitly matched
                      if (sUnit.includes("manager") || sUnit.includes("head") || sUnit.includes("director")) canApprove = true;
                      else if (sUnit.includes("qms") || sUnit.includes("coordinator")) isViewOnly = true;
                   }
                } else {
                   // HQ Projects or Internal Projects
                   if (exactRole === "QMS Coordinator (HQ Project)" || sUnit.includes("qms") || sUnit.includes("coordinator")) canApprove = true;
                   else if (exactRole === "Project Manager (HQ Project)" || (sUnit.includes("manager") || sUnit.includes("head") || sUnit.includes("director"))) isViewOnly = true;
                }

                if (showReadOnly) {
                  return (
                    <div style={{ marginTop: 24, padding: 24, background: "#f8fafc", borderRadius: 12, border: "1px solid #e2e8f0" }}>
                      {isPendingApproval && (
                         <div style={{ background: "#eff6ff", border: "1px solid #3b82f6", color: "#1e40af", padding: 16, borderRadius: 10, marginBottom: 20, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                            <div>
                               <strong>⏳ Status: Pending Approval</strong>
                               <p style={{ margin: "4px 0 0", fontSize: 12 }}>The auditor has proposed these dates. {approverTitle} needs to accept them to confirm the audit.</p>
                            </div>
                            {canApprove && !isAuditor && (
                               <button onClick={handleApproveOpening} style={{ ...s.submitBtn, background: "#1e40af", padding: "8px 20px" }}>Accept Dates & Confirm Audit</button>
                            )}
                            {isViewOnly && !canApprove && (
                               <span style={{ fontSize: 11, fontWeight: 700, background: "#fff", padding: "4px 10px", borderRadius: 4 }}>VIEW ONLY ACCESS</span>
                            )}
                         </div>
                      )}
                      
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px 30px", marginBottom: 20 }}>
                         <div style={{ fontSize: 13, color: "#475569" }}><strong style={{ color: "#1e293b" }}>Meeting Date:</strong> {opening.meetingDate}</div>
                         <div style={{ fontSize: 13, color: "#475569" }}><strong style={{ color: "#1e293b" }}>Meeting Time:</strong> {opening.meetingTime}</div>
                         <div style={{ fontSize: 13, color: "#475569" }}><strong style={{ color: "#1e293b" }}>Location:</strong> {opening.location}</div>
                         <div style={{ fontSize: 13, color: "#475569" }}><strong style={{ color: "#1e293b" }}>Department / Project:</strong> {opening.department}</div>
                         
                         <div style={{ fontSize: 13, color: "#475569", gridColumn: "1 / -1", marginTop: 12 }}>
                             <strong style={{ color: "#1e293b", display: "block", marginBottom: 12 }}>Auditees List:</strong>
                             <table style={{ ...s.table, marginBottom: 0 }}>
                                <thead>
                                   <tr>
                                      <th style={{ ...s.th, fontSize: 11 }}>Name</th>
                                      <th style={{ ...s.th, fontSize: 11 }}>Role / Designation</th>
                                   </tr>
                                </thead>
                                <tbody>
                                   {(opening.mainAuditees || []).map((aud, i) => (
                                      <tr key={i}>
                                         <td style={{ ...s.td, fontSize: 12, fontWeight: 700, color: "#1e40af" }}>{aud.name || "—"}</td>
                                         <td style={{ ...s.td, fontSize: 11, color: "#64748b", fontWeight: 700 }}>{aud.role}</td>
                                      </tr>
                                   ))}
                                   {(!opening.mainAuditees || opening.mainAuditees.length === 0) && (
                                      <tr><td colSpan="2" style={{ ...s.td, textAlign: "center", fontStyle: "italic", color: "#94a3b8" }}>No auditees listed</td></tr>
                                   )}
                                </tbody>
                             </table>
                          </div>
                      </div>

                      <div style={{ marginBottom: 20 }}>
                         <strong style={{ fontSize: 14, color: "#1e293b" }}>Attendees ({opening.attendees.length}):</strong>
                         <ul style={{ margin: "6px 0 0", paddingLeft: 20, fontSize: 13, color: "#475569" }}>
                            {opening.attendees.map((att, i) => <li key={i}>{att.name} — <span style={{ fontStyle: "italic" }}>{att.role}</span></li>)}
                         </ul>
                      </div>
                      <div>
                         <strong style={{ fontSize: 14, color: "#1e293b" }}>Description / Scope:</strong>
                         <p style={{ margin: "6px 0 0", fontSize: 13, color: "#475569", lineHeight: 1.5, background: "#fff", padding: 12, borderRadius: 8, border: "1px solid #cbd5e1" }}>{opening.briefDesc}</p>
                      </div>
                      <div style={{ marginTop: 24, display: "flex", gap: 12 }}>
                         <button type="button" style={s.backBtn} onClick={() => setStep(0.5)}>← Back</button>
                      </div>
                    </div>
                  );
                }

                return (
                  <form onSubmit={submitOpening}>
                    <div style={s.formGrid}>
                      <div style={s.field}>
                        <label style={s.label}>Meeting Date <span style={s.req}>*</span></label>
                        <input style={s.input} type="date" value={opening.meetingDate}
                          onChange={e => setOpening(p => ({ ...p, meetingDate: e.target.value }))} required />
                      </div>
                      <div style={s.field}>
                        <label style={s.label}>Meeting Time <span style={s.req}>*</span></label>
                        <input style={s.input} type="time" value={opening.meetingTime}
                          onChange={e => setOpening(p => ({ ...p, meetingTime: e.target.value }))} required />
                      </div>
                      <div style={s.field}>
                        <label style={s.label}>Location <span style={s.req}>*</span></label>
                        <input style={s.input} type="text" placeholder="Enter location"
                          value={opening.location}
                          onChange={e => setOpening(p => ({ ...p, location: e.target.value }))} required />
                      </div>
                      <div style={s.field}>
                        <label style={s.label}>Department / Project <span style={s.req}>*</span></label>
                        <input style={s.input} type="text" placeholder="Enter department"
                          value={opening.department}
                          onChange={e => setOpening(p => ({ ...p, department: e.target.value }))} required />
                      </div>
                      {isHQProjectInternal && (
                        <div style={{ ...s.field, gridColumn: "1 / -1" }}>
                            <label style={s.label}>Selected Audit Scope <span style={s.req}>*</span></label>
                            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 8, padding: 12, background: "#f1f5f9", borderRadius: 8 }}>
                               {(selectedAudit?.departments || []).map(d => {
                                  const isSel = (opening.selectedDepts || []).includes(d);
                                  return (
                                    <button 
                                      key={d} type="button"
                                      onClick={() => {
                                        setOpening(p => {
                                          const prev = p.selectedDepts || [];
                                          const next = prev.includes(d) 
                                            ? prev.filter(x => x !== d)
                                            : [...prev, d];
                                          return { ...p, selectedDepts: next };
                                        });
                                      }} style={{
                                          padding: "6px 12px", borderRadius: 6, fontSize: 11, fontWeight: 700, cursor: "pointer",
                                          background: isSel ? "#1e40af" : "#fff", color: isSel ? "#fff" : "#475569",
                                          border: isSel ? "1px solid #1e40af" : "1px solid #e2e8f0", transition: "all 0.2s"
                                      }}
                                    >{d}</button>
                                  );
                               })}
                            </div>
                            {(!opening.selectedDepts || opening.selectedDepts.length === 0) && <span style={{ color: "#ef4444", fontSize: 10 }}>Please select at least one department for the audit scope.</span>}
                        </div>
                      )}
                      
                      <div style={{ ...s.field, gridColumn: "1 / -1", marginTop: 12 }}>
                        <label style={s.label}>Auditees List (Key Stakeholders) <span style={s.req}> *</span></label>
                        <div style={{ background: "#f8fafc", padding: 16, borderRadius: 12, border: "1px solid #e2e8f0" }}>
                          <table style={{ ...s.table, background: "transparent", marginBottom: 0 }}>
                            <thead>
                              <tr>
                                <th style={{ ...s.th, background: "#f1f5f9", color: "#1e3a8a" }}>Name</th>
                                <th style={{ ...s.th, background: "#f1f5f9", color: "#1e3a8a", width: "40%" }}>Designation / Role</th>
                                <th style={{ ...s.th, background: "#f1f5f9", color: "#1e3a8a", width: 60 }}>Action</th>
                              </tr>
                            </thead>
                            <tbody>
                              {(opening.mainAuditees || []).map((aud, idx) => (
                                <tr key={idx}>
                                  <td style={s.td}>
                                    <input 
                                      style={s.tableInput}
                                      placeholder="Enter name"
                                      value={aud.name} 
                                      onChange={e => {
                                        const arr = [...opening.mainAuditees];
                                        arr[idx].name = e.target.value;
                                        setOpening(p => ({ ...p, mainAuditees: arr }));
                                      }}
                                    />
                                  </td>
                                  <td style={s.td}>
                                    <input 
                                      style={s.tableInput}
                                      value={aud.role} 
                                      onChange={e => {
                                        const arr = [...opening.mainAuditees];
                                        arr[idx].role = e.target.value;
                                        setOpening(p => ({ ...p, mainAuditees: arr }));
                                      }}
                                    />
                                  </td>
                                  <td style={{ ...s.td, textAlign: "center" }}>
                                    <button type="button" style={s.deleteBtn} onClick={() => {
                                      setOpening(p => ({ ...p, mainAuditees: p.mainAuditees.filter((_, i) => i !== idx) }));
                                    }}>✕</button>
                                  </td>
                                </tr>
                              ))}
                              <tr>
                                <td colSpan="3" style={{ padding: "8px 0" }}>
                                  <button 
                                    type="button" 
                                    onClick={() => setOpening(p => ({ ...p, mainAuditees: [...(p.mainAuditees || []), { role: "Auditee", name: "" }] }))}
                                    style={{ background: "#f1f5f9", border: "1px dashed #cbd5e1", color: "#64748b", width: "100%", padding: "6px", borderRadius: 6, fontSize: 11, cursor: "pointer" }}
                                  >+ Add Another Main Auditee</button>
                                </td>
                              </tr>
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </div>

                    <div style={{ marginTop: 28 }}>
                      <div style={s.rowBetween}>
                        <h4 style={s.sectionLabel}>👥 Attendees</h4>
                        <button type="button" style={s.addRowBtn} onClick={addAttendee}>+ Add Attendee</button>
                      </div>
                      <table style={s.table}>
                        <thead>
                          <tr>
                            <th style={s.th}>Name</th>
                            <th style={s.th}>Role / Designation</th>
                            <th style={s.th}>Remove</th>
                          </tr>
                        </thead>
                        <tbody>
                          {opening.attendees.map((att, idx) => (
                            <tr key={idx}>
                              <td style={s.td}>
                                <input style={s.tableInput} placeholder="Enter name"
                                  value={att.name} onChange={e => updateAttendee(idx, "name", e.target.value)} />
                              </td>
                              <td style={s.td}>
                                <input style={s.tableInput} placeholder="Enter role"
                                  value={att.role} onChange={e => updateAttendee(idx, "role", e.target.value)} />
                              </td>
                              <td style={{ ...s.td, textAlign: "center" }}>
                                <button type="button" style={s.deleteBtn} onClick={() => removeAttendee(idx)}>✕</button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div style={{ ...s.field, marginTop: 24 }}>
                      <label style={s.label}>Description / Scope <span style={s.req}>*</span></label>
                      <textarea style={{ ...s.input, height: 100, resize: "vertical" }}
                        placeholder="Provide a brief description..."
                        value={opening.briefDesc}
                        onChange={e => setOpening(p => ({ ...p, briefDesc: e.target.value }))} required />
                    </div>

                    <div style={s.btnRow}>
                      <button type="button" style={s.backBtn} onClick={() => setStep(0.5)}>← Back</button>
                      <button type="submit" style={s.submitBtn}>Submit Opening Meeting</button>
                    </div>
                  </form>
                );
              })()}
            </div>
          )
        )}

        {/* STEP 2: Audit Checklist (AUDITOR ONLY) */}
        {step === 2 && (
          !role.includes("auditor") ? (
             <div style={s.card}>
                <div style={{ fontSize: 48, textAlign: "center", marginBottom: 16 }}>{selectedAudit?.status === 'conducting' ? "📝" : "🛠️"}</div>
                <h3 style={{ ...s.cardTitle, justifyContent: "center" }}>
                   {selectedAudit?.status === 'conducting' ? "Audit Execution in Progress" : "Auditor Addressing Feedback"}
                </h3>
                <p style={{ ...s.cardDesc, textAlign: "center" }}>
                   {selectedAudit?.status === 'conducting' 
                     ? "The Auditor is currently recording findings and evidence. Once they finalize the checklist and hold the closing meeting, you will be able to review the results."
                     : "The Auditor has been notified of your corrections and is currently updating the checklist."}
                </p>
                {reviewerNote && (
                  <div style={{ ...s.notifBox, background: "#f8fafc", borderColor: "#e2e8f0", color: "#475569", marginTop: 12 }}>
                    <strong>Your Feedback:</strong>
                    <p style={{ margin: "4px 0 0", fontStyle: "italic" }}>{reviewerNote}</p>
                  </div>
                )}
                <div style={{ display: "flex", justifyContent: "center", marginTop: 24 }}>
                   <button style={s.backBtn} onClick={() => { setStep(0); setSelectedAudit(null); }}>← Back to Assignment List</button>
                </div>
             </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                    <AuditChecklist
               initialRows={checklistRows}
               initialSelectedIds={selectedIds}
               initialDeptChecklists={deptChecklists}
               reviewerNote={reviewerNote}
               isProjectAudit={isHQProjectInternal}
               allowedDepts={opening.selectedDepts}
               onSubmit={submitChecklist}
               onPreview={handlePreviewChecklist}
               onFinalize={finalizeAndSendToReviewer}
               onBack={() => setStep(0.5)}
               onViewFeedback={['needs_correction', 'auditor_review', 'auditee_reply', 'final_review'].includes(selectedAudit?.status) ? () => setStep(5.2) : null}
               isReadOnly={isChecklistSubmitted}
               isLeadAuditor={isLeadAuditor}
            />
            </div>
          )
        )}

        {/* STEP 2.5: Audit execution preview (AUDITOR ONLY) */}
        {step === 2.5 && role.includes("auditor") && (
          <div style={s.card}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
               <div>
                  <h3 style={s.cardTitle}> Audit Review Preview</h3>
                  <p style={s.cardDesc}>Verify the recorded findings for the customized checklist before proceeding to the Closeout Meeting.</p>
               </div>
               <button type="button" style={s.backBtn} onClick={() => setStep(0.5)}>← Back to Hub</button>
            </div>

            {/* Department Tabs for Preview */}
            {opening.selectedDepts && opening.selectedDepts.length > 0 && (
               <div style={{ display: "flex", gap: 4, marginBottom: 16, borderBottom: "1px solid #e2e8f0" }}>
                  {opening.selectedDepts.map(dept => (
                     <button
                        key={dept}
                        onClick={() => setActivePreviewDept(dept)}
                        style={{
                           padding: "10px 20px", borderRadius: "8px 8px 0 0", border: "1px solid #e2e8f0",
                           borderBottom: activePreviewDept === dept ? "3px solid #1e3a8a" : "1px solid #e2e8f0",
                           background: activePreviewDept === dept ? "#fff" : "#f8fafc",
                           color: activePreviewDept === dept ? "#1e3a8a" : "#64748b",
                           fontWeight: 700, fontSize: 12, cursor: "pointer"
                        }}
                     >{dept}</button>
                  ))}
               </div>
            )}
            
            <div style={{ display: "flex", gap: 12, marginBottom: 16 }}>
               <input 
                 type="text" 
                 placeholder="Search in descriptions & findings..." 
                 value={previewSearch}
                 onChange={e => setPreviewSearch(e.target.value)}
                 style={{ ...s.input, width: 280 }}
               />
               <select 
                 value={previewFinding}
                 onChange={e => setPreviewFinding(e.target.value)}
                 style={{ ...s.input, width: 200 }}
               >
                 <option value="">All Findings</option>
                 <option value="Nonconformity">Nonconformity</option>
                 <option value="Observation">Observation</option>
                 <option value="Opportunities for Improvement">Opportunities for Improvement</option>
                 <option value="Compliance">Compliance</option>
               </select>
            </div>

            <div style={{ overflowX: "auto", border: "1px solid #e5e7eb", borderRadius: 8 }}>
               <table style={s.table}>
                 <thead>
                   <tr>
                     <th style={s.th}>Clause No.</th>
                     <th style={{...s.th, minWidth: 150}}>Clause Title</th>
                     <th style={{...s.th, minWidth: 200}}>Clause Description</th>
                     <th style={{...s.th, minWidth: 250}}>Findings Description</th>
                     <th style={s.th}>Finding</th>
                     <th style={s.th}>Target Date</th>
                     {(selectedAudit?.unit_name || "").includes(" — ") && <th style={s.th}>Owner</th>}
                     <th style={s.th}>Risk Level</th>
                   </tr>
                 </thead>
                 <tbody>
                   {(() => {
                       let currentActiveDept = activePreviewDept;
                       if (!currentActiveDept && opening.selectedDepts && opening.selectedDepts.length > 0) {
                          currentActiveDept = opening.selectedDepts[0];
                       }
                       const deptInfo = deptChecklists[currentActiveDept] || { rows: [], selectedIds: [] };
                       const targetRows = currentActiveDept ? deptInfo.rows : checklistRows;
                       const targetIds = currentActiveDept ? deptInfo.selectedIds : selectedIds;

                      const previewRows = targetRows.filter(r => {
                          if (!targetIds.includes(r.id)) return false;
                          const matchFilter = previewFinding ? r.finding === previewFinding : true;
                          const keywords = previewSearch.toLowerCase();
                          const evidenceMatch = (r.currentEvidence || "").toLowerCase().includes(keywords);
                          const descMatch = (r.description || "").toLowerCase().includes(keywords);
                          const findingMatch = (r.finding || "").toLowerCase().includes(keywords);
                          const matchSearch = !keywords || evidenceMatch || findingMatch || descMatch;
                          return matchFilter && matchSearch;
                      });

                      if (previewRows.length === 0) {
                         return (
                           <tr>
                             <td colSpan={(selectedAudit?.unit_name || "").includes(" — ") ? 8 : 7} style={{...s.td, textAlign: "center", padding: "30px", color: "#6b7280"}}>
                                No recorded findings found for {activePreviewDept || "this audit"}.
                             </td>
                           </tr>
                         );
                      }

                      return previewRows.map(r => (
                        <tr key={r.id}>
                          <td style={{...s.td, fontWeight: "bold", textAlign: "center"}}>{r.clauseNo}</td>
                          <td style={{...s.td, fontSize: 13, fontWeight: 600, color: "#1e3a8a"}}>{r.clauseTitle}</td>
                          <td style={{...s.td, fontSize: 11}}>
                            <ExpandableText text={r.description} wordLimit={30} />
                          </td>
                          <td style={{...s.td, fontSize: 12}}>
                             {r.areaOfFinding && (
                                <div style={{ marginBottom: 8 }}>
                                   <div style={{ fontSize: 9, fontWeight: 800, color: '#1e3a8a', textTransform: 'uppercase', marginBottom: 2 }}>Area / Location:</div>
                                   <div style={{ fontWeight: 700, color: '#1e3a8a', fontSize: 11 }}>📍 {r.areaOfFinding}</div>
                                </div>
                             )}
                             {r.requirements && (
                                <div style={{ marginBottom: 8 }}>
                                   <div style={{ fontSize: 9, fontWeight: 800, color: '#1e3a8a', textTransform: 'uppercase', marginBottom: 2 }}>Requirement / Ref:</div>
                                   <div style={{ padding: '4px 8px', background: '#eff6ff', borderRadius: 6, fontSize: 10, borderLeft: '3px solid #3b82f6', color: '#1e3a8a' }}>{r.requirements}</div>
                                </div>
                             )}
                             <div style={{ fontSize: 9, fontWeight: 800, color: '#64748b', textTransform: 'uppercase', marginBottom: 2 }}>Findings:</div>
                             <div style={{ fontStyle: r.currentEvidence ? "normal" : "italic", color: r.currentEvidence ? "#1e293b" : "#94a3b8" }}>
                                {r.currentEvidence ? <ExpandableText text={r.currentEvidence} wordLimit={30} /> : "No evidence recorded"}
                             </div>
                            {r.attachments && r.attachments.length > 0 && (
                               <div style={{marginTop: 8, display: "flex", flexDirection: "column", gap: 4}}>
                                  {r.attachments.map((att, idx) => (
                                     <div key={idx} style={{fontSize: 10, display: "flex", justifyContent: "space-between", background: "#f8fafc", padding: "4px 8px", borderRadius: 4, border: "1px solid #cbd5e1"}}>
                                        <span style={{color: "#1e293b", fontWeight: 600}}>  {att.name.slice(0, 15)}...</span>
                                        <button type="button" onClick={() => viewBase64(att.data)} style={{background: "none", border: "none", color: "#2563eb", fontSize: 10, fontWeight: 700, cursor: "pointer", textDecoration: "underline", padding: 0}}>View</button>
                                     </div>
                                  ))}
                               </div>
                            )}
                          </td>
                          <td style={{...s.td, textAlign: "center"}}>
                             <CatBadge cat={r.finding} />
                          </td>
                          <td style={{...s.td, textAlign: "center"}}>{r.targetDate || "—"}</td>
                          {(selectedAudit?.unit_name || "").includes(" — ") && <td style={s.td}>{r.ownerDept || "—"}</td>}
                          <td style={s.td}>{r.riskLevel || "—"}</td>
                        </tr>
                      ));
                   })()}
                 </tbody>
               </table>
            </div>

            <div style={{ ...s.btnRow, marginTop: 24, justifyContent: isLeadAuditor ? "flex-end" : "center" }}>
               {isLeadAuditor ? (
                 <button 
                    type="button" 
                    disabled={isSubmitting}
                    style={{ ...s.submitBtn, background: "#059669", opacity: isSubmitting ? 0.7 : 1, minWidth: 200, justifyContent: 'center' }} 
                    onClick={() => finalizeAndSendToReviewer(checklistRows, selectedIds)}
                 >
                     {isSubmitting ? "Finalizing Audit..." : "Finalize Checklist & Send to Reviewer"}
                 </button>
               ) : (
                 <p style={{ color: "#64748b", fontSize: "0.85rem", fontStyle: "italic" }}>
                    Your findings are automatically synced with the Lead Auditor.
                 </p>
               )}
            </div>
          </div>
        )}

        {/* STEP 3: Closeout Meeting (Strict Lead Auditor Rule) */}
        {step === 3 && (
          (() => {
            const showReadOnly = isCloseoutSubmitted;
            const canEdit = isLeadAuditor && !isCloseoutSubmitted;
            const isAssistingAuditor = isAuditor && !isLeadAuditor;

            if (showReadOnly) {
              return (
                <div style={s.card}>
                  <h3 style={s.cardTitle}> Auditor's Closeout Meeting Report</h3>
                  <p style={s.cardDesc}>Review the summary and attachments finalized by the Lead Auditor.</p>

                  <div style={{ marginTop: 24, padding: 24, background: "#f8fafc", borderRadius: 12, border: "1px solid #e2e8f0" }}>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px 30px", marginBottom: 20 }}>
                       <div style={{ fontSize: 13, color: "#475569" }}><strong style={{ color: "#1e293b" }}>Closing Date:</strong> {closeout.meetingDate}</div>
                       <div style={{ fontSize: 13, color: "#475569" }}><strong style={{ color: "#1e293b" }}>Closing Time:</strong> {closeout.meetingTime}</div>
                    </div>
                    
                    {closeout.mainAuditees && closeout.mainAuditees.some(a => a.name) && (
                      <div style={{ marginBottom: 20 }}>
                         <strong style={{ fontSize: 14, color: "#1e293b" }}>Key Stakeholders (Auditees):</strong>
                         <table style={{ ...s.table, marginBottom: 0 }}>
                            <thead>
                               <tr>
                                  <th style={{ ...s.th, fontSize: 11 }}>Name</th>
                                  <th style={{ ...s.th, fontSize: 11 }}>Role / Designation</th>
                               </tr>
                            </thead>
                            <tbody>
                               {closeout.mainAuditees.filter(a => a.name).map((aud, i) => (
                                  <tr key={i}>
                                     <td style={{ ...s.td, fontSize: 12, fontWeight: 700, color: "#1e40af" }}>{aud.name}</td>
                                     <td style={{ ...s.td, fontSize: 11, color: "#64748b", fontWeight: 700 }}>{aud.role}</td>
                                  </tr>
                               ))}
                            </tbody>
                         </table>
                      </div>
                    )}

                    {closeout.attendees && closeout.attendees.some(a => a.name) && (
                      <div style={{ marginBottom: 20 }}>
                         <strong style={{ fontSize: 14, color: "#1e293b" }}>Other Attendees:</strong>
                         <ul style={{ margin: "6px 0 0", paddingLeft: 20, fontSize: 13, color: "#475569" }}>
                            {closeout.attendees.filter(a => a.name).map((att, i) => <li key={i}>{att.name} — <span style={{ fontStyle: "italic" }}>{att.role}</span></li>)}
                         </ul>
                      </div>
                    )}

                    {closeout.attachments && closeout.attachments.length > 0 && (
                      <div style={{ marginBottom: 20 }}>
                         <strong style={{ fontSize: 14, color: "#1e293b" }}>Attachments:</strong>
                         <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 8 }}>
                            {closeout.attachments.map((att, idx) => (
                              <div key={idx} style={{ background: "#eff6ff", border: "1px solid #bfdbfe", padding: "6px 12px", borderRadius: 8, display: "flex", alignItems: "center", gap: 8 }}>
                                 <span style={{ fontSize: 11, color: "#1e40af", fontWeight: 600 }}>{att.name}</span>
                                 <button type="button" onClick={() => viewBase64(att.data)} style={{ background: "none", border: "none", color: "#2563eb", cursor: "pointer", fontSize: 10, fontWeight: 800, textDecoration: "underline" }}>View File</button>
                              </div>
                            ))}
                         </div>
                      </div>
                    )}

                    <div>
                       <strong style={{ fontSize: 14, color: "#1e293b" }}>Summary / Conclusions:</strong>
                       <p style={{ 
                          margin: "6px 0 0", 
                          fontSize: 13, 
                          color: "#475569", 
                          lineHeight: 1.5, 
                          background: "#fff", 
                          padding: 12, 
                          borderRadius: 8, 
                          border: "1px solid #cbd5e1", 
                          whiteSpace: "pre-wrap",
                          overflowWrap: "break-word",
                          wordBreak: "break-all"
                        }}>{closeout.summary}</p>
                    </div>

                    <div style={{ marginTop: 24, display: "flex", gap: 12 }}>
                       <button type="button" style={s.backBtn} onClick={() => { setStep(0); setSelectedAudit(null); }}>← Back to Assignment List</button>
                    </div>
                  </div>
                </div>
              );
            }

            if (!canEdit) {
               return (
                 <div style={s.card}>
                   <div style={{ fontSize: 48, textAlign: "center", marginBottom: 12 }}>⏳</div>
                   <h3 style={{ ...s.cardTitle, justifyContent: "center" }}>Waiting for Lead Auditor</h3>
                   <p style={{ ...s.cardDesc, textAlign: "center" }}>
                     {isAssistingAuditor 
                       ? "You are an assisting auditor. Only the Lead Auditor can modify the closeout details." 
                       : "The Lead Auditor is currently finalizing the closeout meeting details. This page will be updated once submitted."}
                   </p>
                   <div style={{ display: "flex", justifyContent: "center", marginTop: 24 }}>
                      <button style={s.backBtn} onClick={() => { setStep(0); setSelectedAudit(null); }}>← Back to Assignment List</button>
                   </div>
                 </div>
               );
            }

            return (
              <div style={s.card}>
                {reviewerNote && (
                  <div style={{ ...s.notifBox, background: "#fef2f2", borderColor: "#fecaca", color: "#991b1b", marginBottom: 24 }}>
                    <strong> Correction requested by Manager:</strong>
                    <p style={{ margin: "4px 0 0", fontSize: 13 }}>{reviewerNote}</p>
                  </div>
                )}
                <h3 style={s.cardTitle}> Conducting Closeout Meeting</h3>
                <p style={s.cardDesc}>Summarise findings and record auditee participation.</p>
                
                <form onSubmit={submitCloseout} style={{ marginTop: 24 }}>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 16 }}>
                    <div style={s.field}>
                      <label style={s.label}>Closing Date <span style={s.req}>*</span></label>
                      <input type="date" style={s.input} value={closeout.meetingDate || ""} onChange={e => setCloseout(p => ({ ...p, meetingDate: e.target.value }))} required />
                    </div>
                    <div style={s.field}>
                      <label style={s.label}>Closing Time <span style={s.req}>*</span></label>
                      <input type="time" style={s.input} value={closeout.meetingTime || ""} onChange={e => setCloseout(p => ({ ...p, meetingTime: e.target.value }))} required />
                    </div>
                  </div>

                  <div style={{ ...s.field, gridColumn: "1 / -1", marginTop: 12 }}>
                    <label style={s.label}>Auditees List (Key Stakeholders) <span style={s.req}> *</span></label>
                    <div style={{ background: "#f8fafc", padding: 16, borderRadius: 12, border: "1px solid #e2e8f0" }}>
                      <table style={{ ...s.table, background: "transparent", marginBottom: 0 }}>
                        <thead>
                          <tr>
                            <th style={{ ...s.th, background: "#f1f5f9", color: "#1e3a8a" }}>Name</th>
                            <th style={{ ...s.th, background: "#f1f5f9", color: "#1e3a8a", width: "40%" }}>Designation / Role</th>
                            <th style={{ ...s.th, background: "#f1f5f9", color: "#1e3a8a", width: 60 }}>Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(closeout.mainAuditees || []).map((aud, idx) => (
                            <tr key={idx}>
                              <td style={s.td}>
                                <input 
                                  style={s.tableInput}
                                  placeholder="Enter name"
                                  value={aud.name} 
                                  onChange={e => {
                                    const arr = [...closeout.mainAuditees];
                                    arr[idx].name = e.target.value;
                                    setCloseout(p => ({ ...p, mainAuditees: arr }));
                                  }}
                                />
                              </td>
                              <td style={s.td}>
                                <input 
                                  style={s.tableInput}
                                  value={aud.role} 
                                  onChange={e => {
                                    const arr = [...closeout.mainAuditees];
                                    arr[idx].role = e.target.value;
                                    setCloseout(p => ({ ...p, mainAuditees: arr }));
                                  }}
                                />
                              </td>
                              <td style={{ ...s.td, textAlign: "center" }}>
                                <button type="button" style={s.deleteBtn} onClick={() => {
                                  setCloseout(p => ({ ...p, mainAuditees: p.mainAuditees.filter((_, i) => i !== idx) }));
                                }}>✕</button>
                              </td>
                            </tr>
                          ))}
                          <tr>
                            <td colSpan="3" style={{ padding: "8px 0" }}>
                              <button 
                                type="button" 
                                onClick={() => setCloseout(p => ({ ...p, mainAuditees: [...(p.mainAuditees || []), { role: "Auditee", name: "" }] }))}
                                style={{ background: "#f1f5f9", border: "1px dashed #cbd5e1", color: "#64748b", width: "100%", padding: "6px", borderRadius: 6, fontSize: 11, cursor: "pointer" }}
                              >+ Add Another Main Auditee</button>
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div style={{ marginTop: 28, marginBottom: 24 }}>
                    <div style={s.rowBetween}>
                      <h4 style={s.sectionLabel}>👥 Attendees</h4>
                      <button type="button" style={s.addRowBtn} onClick={() => setCloseout(p => ({ ...p, attendees: [...(p.attendees || []), { name: "", role: "" }] }))}>+ Add Attendee</button>
                    </div>
                    <table style={s.table}>
                      <thead>
                        <tr>
                          <th style={s.th}>Name</th>
                          <th style={s.th}>Role / Designation</th>
                          <th style={s.th}>Remove</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(closeout.attendees || []).map((att, idx) => (
                          <tr key={idx}>
                            <td style={s.td}>
                              <input style={s.tableInput} placeholder="Enter name"
                                value={att.name} onChange={e => {
                                  const arr = [...closeout.attendees];
                                  arr[idx].name = e.target.value;
                                  setCloseout(p => ({ ...p, attendees: arr }));
                                }} />
                            </td>
                            <td style={s.td}>
                              <input style={s.tableInput} placeholder="Enter role"
                                value={att.role} onChange={e => {
                                  const arr = [...closeout.attendees];
                                  arr[idx].role = e.target.value;
                                  setCloseout(p => ({ ...p, attendees: arr }));
                                }} />
                            </td>
                            <td style={{ ...s.td, textAlign: "center" }}>
                              <button type="button" style={s.deleteBtn} onClick={() => setCloseout(p => ({ ...p, attendees: p.attendees.filter((_, i) => i !== idx) }))}>✕</button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Closeout Meeting Attachments */}
                  <div style={{ ...s.field, marginBottom: 24 }}>
                     <label style={s.label}>📎 Attachments (PDF, PPT, etc.)</label>
                     <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 8 }}>
                        <label style={{
                          display: "flex", alignItems: "center", gap: 8, padding: "10px 16px", background: "#f8fafc", border: "1.5px dashed #cbd5e1", borderRadius: 8, cursor: "pointer", fontSize: 13, color: "#1e3a8a", fontWeight: 700
                        }}>
                           <span>+ Upload File</span>
                           <input 
                             type="file" 
                             multiple 
                             style={{ display: "none" }} 
                             onChange={async (e) => {
                               const files = Array.from(e.target.files);
                               const newAtts = await Promise.all(files.map(async f => {
                                 const b64 = await toBase64(f);
                                 return { name: f.name, data: b64, type: f.type };
                               }));
                               setCloseout(p => ({ ...p, attachments: [...(p.attachments || []), ...newAtts] }));
                             }}
                           />
                        </label>
                        {(closeout.attachments || []).map((att, idx) => (
                          <div key={idx} style={{ display: "flex", alignItems: "center", gap: 8, background: "#eff6ff", border: "1px solid #bfdbfe", padding: "6px 12px", borderRadius: 8 }}>
                             <span style={{ fontSize: 12, color: "#1e40af", fontWeight: 600 }}>{att.name.length > 20 ? att.name.slice(0, 17) + "..." : att.name}</span>
                             <div style={{ display: "flex", gap: 4 }}>
                                <button 
                                  type="button" 
                                  onClick={() => viewBase64(att.data)}
                                  style={{ background: "none", border: "none", color: "#2563eb", cursor: "pointer", fontSize: 10, fontWeight: 800, textDecoration: "underline" }}
                                >View</button>
                                <button 
                                  type="button" 
                                  onClick={() => setCloseout(p => ({ ...p, attachments: p.attachments.filter((_, i) => i !== idx) }))}
                                  style={{ background: "none", border: "none", color: "#ef4444", cursor: "pointer", fontSize: 14, fontWeight: 800 }}
                                >✕</button>
                             </div>
                          </div>
                        ))}
                     </div>
                  </div>

                  <div style={s.field}>
                    <label style={s.label}>
                      Closeout Meeting Summary <span style={s.req}>*</span>
                    </label>
                    <textarea style={{ ...s.input, height: 120, resize: "vertical" }}
                      placeholder="Summarise the audit findings, discussions and conclusions"
                      value={closeout.summary}
                      onChange={e => setCloseout(p => ({ ...p, summary: e.target.value }))}
                      required />
                  </div>

                  <div style={s.btnRow}>
                    <button type="button" style={s.backBtn} onClick={() => setStep(0.5)}>← Back</button>


                    <button type="submit" style={{ ...s.submitBtn, background: (closeout.meetingDate && closeout.meetingTime && closeout.summary) ? "linear-gradient(90deg, #16a34a, #22c55e)" : "linear-gradient(90deg, #1a3a6b, #2196f3)" }}>
                      Send to Auditee
                    </button>
                  </div>

                </form>
              </div>
            );
          })()
        )}

        {/* STEP 5.2: Needs Correction (Auditor View) */}
        {step === 5.2 && report && (
           <ReviewerView 
             report={report}
             reviewerNote={reviewerNote}
             isReadOnly={true}
             title=" Feedback from QA Manager"
             desc={role === "auditor" ? "The QA Manager has requested changes. Review the comments below and click 'Edit Report' to make corrections." : "The report was sent back to the Auditor for corrections. They are currently reviewing the comments below."}
             actionRow={
                <div style={{ display: "flex", justifyContent: "flex-end", gap: 12 }}>
                  {role === "auditor" && (
                    <button style={{ ...s.submitBtn, background: "#dc2626" }} onClick={() => setStep(2)}>
                       ← Back to Edit Checklist
                    </button>
                  )}
                </div>
              }
           />
        )}

        {/* STEP 5: Reviewer - Explicit Role Correction */}
        {step === 5 && report && (
          (() => {
            const isHQAudit = selectedAudit.audit_type === 'hq';
            const isHQManager = rawRoleLabel.includes("hq qa manager") || rawRoleLabel === "hq qa manager";
            const isPendingReview = ['under_review', 'sent_to_reviewer', 'decision_pending'].includes(selectedAudit.status);
            
            // Check if internal manager is authorized
            const isAuthorizedInternalManager = rawRoleLabel.includes("internal qa manager");
            
            const canVerify = isPendingReview && (isHQAudit ? isHQManager : (isAuthorizedInternalManager || rawRoleLabel === "qa manager"));
            const canViewReadOnly = (isHQAudit ? (rawRoleLabel.includes("internal qa manager") || rawRoleLabel === "qa manager") : isHQManager) || (!isPendingReview);

            if (canVerify) {
              return (
                <ReviewerView 
                  report={report} 
                  onBack={() => setStep(0)} 
                  onSubmit={submitReviewer} 
                  initialDeptChecklists={deptChecklists}
                />
              );
            } else if (canViewReadOnly) {
              return (
                <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                  <ReviewerView
                    report={report}
                    reviewerNote={reviewerNote}
                    isReadOnly={true}
                    title={isHQAudit ? " Viewing HQ Audit Report" : " Viewing Internal Audit Report"}
                    desc="Reading through the auditor's findings and closeout summary."
                    onBack={() => setStep(0)}
                  />
                </div>
              );
            } else if (role === "HQ QA Manager" || role === "Internal QA Manager" || role === "QA Manager") {
              return (
                <div style={s.card}>
                  <div style={{ fontSize: 48, textAlign: "center", marginBottom: 12 }}> </div>
                  <h3 style={{ ...s.cardTitle, justifyContent: "center" }}>Access Restricted</h3>
                  <p style={{ ...s.cardDesc, textAlign: "center" }}>
                    { isHQAudit 
                      ? "This is an HQ Audit. It must be verified ONLY by the HQ QA Manager."
                      : "This is an Internal Audit. It must be verified ONLY by the local QA Manager."
                    }
                  </p>
                  <p style={{ textAlign: "center", fontStyle: "italic", fontSize: 13, color: "#6b7280" }}>
                    Return to the dashboard.
                  </p>
                  <div style={{ display: "flex", justifyContent: "center", marginTop: 24 }}>
                    <button style={s.backBtn} onClick={() => navigate("/dashboard")}>← Return to Home</button>
                  </div>
                </div>
              );
            } else if (role === "auditor" && report) {
              if (showSubmittedReport) {
                return (
                  <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: "#e0f2fe", padding: "12px 20px", borderRadius: 10, border: "1px solid #7dd3fc", color: "#0369a1" }}>
                      <span> <strong>Viewing Submitted Report:</strong> This is a read-only copy.</span>
                      <button style={{ ...s.backBtn, padding: "6px 16px", fontSize: 12 }} onClick={() => setShowSubmittedReport(false)}>✕ Close Preview</button>
                    </div>
                    <ReviewerView
                      report={report}
                      reviewerNote={reviewerNote}
                      isReadOnly={true}
                      onBack={() => setShowSubmittedReport(false)}
                    />
                  </div>
                );
              }

              return (
                <div style={s.card}>
                  <div style={{ fontSize: 48, textAlign: "center", marginBottom: 12 }}> </div>
                  <h3 style={{ ...s.cardTitle, justifyContent: "center" }}>Under Review</h3>
                  <p style={{ ...s.cardDesc, textAlign: "center" }}>
                    The report has been submitted for verification. It is currently being reviewed by the {isHQAudit ? "HQ QA Manager" : "Internal QA Manager"}.
                  </p>
                  <div style={{ display: "flex", justifyContent: "center", gap: 16, marginTop: 24, flexWrap: "wrap" }}>
                    {!isCloseoutSubmitted && role === "auditor" && (
                       <button style={{ ...s.backBtn, color: '#16a34a', borderColor: '#16a34a', background: "#f0fdf4" }} onClick={() => setStep(3)}>
                           Fill Closing Meeting
                       </button>
                    )}
                    {isOpeningSubmitted && (
                       <button style={{ ...s.backBtn, color: '#0284c7', borderColor: '#0284c7' }} onClick={() => setShowOpeningPreview(true)}>
                          View Opening Meeting
                       </button>
                    )}
                    {isCloseoutSubmitted && (
                      <button style={{ ...s.backBtn, color: '#16a34a', borderColor: '#16a34a' }} onClick={() => setShowCloseoutPreview(true)}>
                         View Closing Meeting
                      </button>
                    )}
                    {isChecklistSubmitted && report && (
                      <button style={{ ...s.submitBtn, background: "linear-gradient(90deg, #1e3a8a, #3b82f6)" }} onClick={() => setShowSubmittedReport(true)}>
                         View Submitted Checklist
                      </button>
                    )}
                  </div>
                  <div style={{ display: "flex", justifyContent: "center", marginTop: 24 }}>
                     <button style={s.backBtn} onClick={() => { setStep(0); setSelectedAudit(null); }}>← Back to Audit List</button>
                  </div>
                </div>
              );
            } else {
              return (
                <div style={s.card}>
                  <div style={{ fontSize: 48, textAlign: "center", marginBottom: 12 }}> </div>
                  <h3 style={{ ...s.cardTitle, justifyContent: "center" }}>Under Review</h3>
                  <p style={{ ...s.cardDesc, textAlign: "center" }}>
                    The report has been submitted for verification. It is currently being reviewed by the {isHQAudit ? "HQ QA Manager" : "Internal QA Manager"}.
                  </p>
                  <div style={s.notifBox}>
                      The reviewer has been notified. You will be alerted once the review is complete.
                  </div>
                  <div style={{ display: "flex", justifyContent: "center", gap: 12, marginTop: 24, flexWrap: "wrap" }}>
                    <button style={s.backBtn} onClick={() => navigate("/dashboard")}>← Return to Home</button>
                    {isOpeningSubmitted && (
                       <button style={{ ...s.backBtn, color: '#0284c7', borderColor: '#0284c7' }} onClick={() => setShowOpeningPreview(true)}>
                          View Opening Meeting
                       </button>
                    )}
                    {isCloseoutSubmitted && (
                      <button style={{ ...s.backBtn, color: '#16a34a', borderColor: '#16a34a' }} onClick={() => setShowCloseoutPreview(true)}>
                         View Closing Meeting
                      </button>
                    )}
                    {isChecklistSubmitted && report && (
                      <button style={{ ...s.submitBtn, background: "linear-gradient(90deg, #1e3a8a, #3b82f6)" }} onClick={() => setShowSubmittedReport(true)}>
                         View Submitted Checklist
                      </button>
                    )}
                  </div>
                </div>
              );
            }
          })()
        )}




        {step === 5.5 && report && (
          isLeadAuditor ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                 <div style={s.card}>
                   <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
                     <h3 style={s.cardTitle}>  Auditor — Final Closure</h3>
                     <span style={{ background: "#dcfce7", color: "#16a34a", padding: "4px 12px", borderRadius: 20, fontSize: 12, fontWeight: 700 }}>
                        VERIFIED BY {selectedAudit.audit_type === 'hq' ? "HQ QA MANAGER" : "INTERNAL QA MANAGER"}
                     </span>
                   </div>
                   <p style={s.cardDesc}>The report has been verified. Finalize the audit record to permanently close this session.</p>
                   
                   {reviewerNote && (
                     <div style={s.notifBox}>
                       <strong> Reviewer Note:</strong> {reviewerNote}
                     </div>
                   )}
     
                   <div style={s.btnRow}>
                      <button style={s.backBtn} onClick={() => setShowFinalChecklistPreview(!showFinalChecklistPreview)}>
                         {showFinalChecklistPreview ? "✕ Close Checklist" : " Review Checklist"}
                      </button>
                      {isOpeningSubmitted && <button style={{ ...s.backBtn, color: '#0284c7', borderColor: '#0284c7' }} onClick={() => setShowOpeningPreview(true)}>👁️ View Opening Meeting</button>}
                      {!isCloseoutSubmitted && role === "auditor" && (
                         <button style={{ ...s.backBtn, color: '#16a34a', borderColor: '#16a34a', background: "#f0fdf4" }} onClick={() => setStep(3)}>
                             Fill Closing Meeting
                         </button>
                      )}
                      {isCloseoutSubmitted && <button style={{ ...s.backBtn, color: '#16a34a', borderColor: '#16a34a' }} onClick={() => setShowCloseoutPreview(true)}>👁️ View Closing Meeting</button>}
                      <button 
                        style={{ ...s.submitBtn, background: isCloseoutSubmitted ? "linear-gradient(90deg, #16a34a, #22c55e)" : "#9ca3af", cursor: isCloseoutSubmitted ? "pointer" : "not-allowed" }} 
                        onClick={() => {
                          if (!isCloseoutSubmitted) {
                             alert("Please complete the Closing Meeting first.");
                             setStep(3); 
                             return;
                          }
                          syncProgress(8, {}, 'closed');
                          alert("Audit successfully closed! The findings are now available in the Report Generation and Tracking modules.");
                        }}>✓ Finalize & Close Audit →</button>
                    </div>
                 </div>

               {showFinalChecklistPreview && (
                 <ReviewerView
                   report={report}
                   isReadOnly={true}
                   onBack={() => setShowFinalChecklistPreview(false)}
                 />
               )}
            </div>
          ) : (
            <div style={s.card}>
              <div style={{ fontSize: 48, textAlign: "center", marginBottom: 12 }}> </div>
              <h3 style={{ ...s.cardTitle, justifyContent: "center" }}>Waiting for Auditor Circulation</h3>
              <p style={{ ...s.cardDesc, textAlign: "center" }}>The report has been verified. The Auditor is now performing the final circulation to the Auditee.</p>
              <div style={{ display: "flex", justifyContent: "center", marginTop: 24 }}>
                <button style={s.backBtn} onClick={() => navigate("/dashboard")}>← Return to Home</button>
              </div>
            </div>
          )
        )}

        {/* STEP 6: Auditee Response */}
        {step === 6 && (
          isAuditee ? (
            <AuditeeResponse
              responses={(() => {
                const slotUnitName = (selectedAudit.unit_name || "").toLowerCase().trim();
                const isHQFunction = hqFunctions.some(f => f.toLowerCase() === slotUnitName);
                if (isHQFunction) return auditeeResponses;
                
                const userDept = (activeContext?.unit_name || "").includes(" — ") 
                  ? (activeContext.unit_name.split(" — ").pop() || "").trim().toLowerCase() 
                  : "";
                if (!userDept) return auditeeResponses;
                
                return auditeeResponses.filter(r => {
                  const rowDept = (r.ownerDept || r.department || "").toLowerCase();
                  return rowDept.includes(userDept) || userDept.includes(rowDept);
                });
              })()}

              onSubmit={submitAuditeeResponse}
              onBack={() => setStep(0)}
              report={report}
              auditSlot={selectedAudit}
              isReadOnly={(() => {
                const isHQAudit = selectedAudit.audit_type === 'hq';
                const isHQFunction = hqFunctions.includes(selectedAudit.unit_name);
                const isHQProject = isHQAudit && !isHQFunction;
                
                if (isHQProject) {
                   if (role === "Project Manager (HQ Project)") return true;
                   if (role === "QMS Coordinator (HQ Project)") return false;
                }
                if (isHQFunction) {
                   if (role === "QMS Coordinator (HQ)") return true; 
                   if (role === "HOD") return false; 
                }
                return false; 
              })()}
            />
          ) : (
            <div style={s.card}>
               <div style={{ fontSize: 48, textAlign: "center", marginBottom: 12 }}> </div>
               <h3 style={{ ...s.cardTitle, justifyContent: "center" }}>Waiting for Auditee Response</h3>
               <p style={{ ...s.cardDesc, textAlign: "center" }}>The report has been circulated. The Auditee is currently recording their responses and evidence.</p>
               <div style={{ display: "flex", justifyContent: "center", marginTop: 24 }}>
                  <button style={s.backBtn} onClick={() => setStep(0)}>← Back to Home</button>
               </div>
            </div>
          )
        )}


        {/* STEP 7: Final Review - Restricted to Auditor */}
        {step === 7 && (
          isLeadAuditor ? (
            <div>
              <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
                 {isOpeningSubmitted && <button style={{ ...s.backBtn, background: '#fff', color: '#0284c7', borderColor: '#0284c7' }} onClick={() => setShowOpeningPreview(true)}>👁️ View Opening Meeting</button>}
                 {!isCloseoutSubmitted && role === "auditor" && (
                    <button style={{ ...s.backBtn, background: '#fff', color: '#16a34a', borderColor: '#16a34a' }} onClick={() => setStep(3)}>
                        Fill Closing Meeting
                    </button>
                 )}
                 {isCloseoutSubmitted && <button style={{ ...s.backBtn, background: '#fff', color: '#16a34a', borderColor: '#16a34a' }} onClick={() => setShowCloseoutPreview(true)}>👁️ View Closing Meeting</button>}
              </div>
              <FinalReview
                responses={auditeeResponses}
                initialDecisions={finalDecisions}
                onSubmit={submitFinalReview}
                onBack={() => setStep(6)}
                report={report}
                auditSlot={selectedAudit}
              />
            </div>
          ) : (
            <div style={s.card}>
              <div style={{ fontSize: 48, textAlign: "center", marginBottom: 12 }}> </div>
              <h3 style={{ ...s.cardTitle, justifyContent: "center" }}>Waiting for Final Decision</h3>
              <p style={{ ...s.cardDesc, textAlign: "center" }}>
                The Auditee has submitted their responses. The Auditor is currently reviewing the evidence and closing the findings.
              </p>
              <div style={s.notifBox}>
                  You will be notified once the audit is fully closed.
              </div>
              <div style={{ display: "flex", justifyContent: "center", marginTop: 24 }}>
                <button style={s.backBtn} onClick={() => navigate("/dashboard")}>← Return to Home</button>
              </div>
            </div>
          )
        )}


        {/* STEP 8: Audit Closed */}
        {step === 8 && report && (
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div style={s.card}>
              <div style={{ fontSize: 64, textAlign: "center", marginBottom: 16 }}> </div>
              <h3 style={{ ...s.cardTitle, justifyContent: "center", fontSize: 24 }}>
                Audit Closed Successfully!
              </h3>
              <p style={{ ...s.cardDesc, textAlign: "center" }}>
                All findings accepted. Final Audit Closure Report sent to Auditee.
              </p>

              <div style={s.summaryTable}>
                {[
                  ["Department", report.opening?.department],
                  ["Auditee", report.opening?.auditeeName],
                  ["Audit Date", report.opening?.meetingDate],
                  ["Location", report.opening?.location],
                  ["Total Findings", `${report.checklistRows?.length || 0}`],
                  ["Status", "✓ All Findings Accepted & Closed"],
                ].map(([k, v]) => (
                  <div key={k} style={s.summaryRow}>
                    <span style={s.summaryKey}>{k}</span>
                    <span style={{
                      ...s.summaryVal,
                      color: k === "Status" ? "#16a34a" : "#1e3a5f",
                      fontWeight: k === "Status" ? 700 : 500
                    }}>{v}</span>
                  </div>
                ))}
              </div>


              <div style={{ display: 'flex', justifyContent: 'center', flexWrap: 'wrap', gap: 12, marginTop: 24 }}>
                 {isOpeningSubmitted && (isAuditor || role === "qa_manager") && (
                    <button type="button" style={{ ...s.backBtn, color: '#0284c7', borderColor: '#0284c7' }} onClick={() => setShowOpeningPreview(true)}>👁️ View Opening Meeting</button>
                 )}
                 {(isAuditor || role === "qa_manager") && (
                   <button type="button" style={s.backBtn} onClick={() => setShowFinalChecklistPreview(!showFinalChecklistPreview)}>
                      {showFinalChecklistPreview ? "✕ Close Checklist" : "👁️ View Checklist"}
                   </button>
                 )}
                 {isCloseoutSubmitted && (
                    <button type="button" style={{ ...s.backBtn, color: '#16a34a', borderColor: '#16a34a' }} onClick={() => setShowCloseoutPreview(true)}>👁️ View Closing Meeting</button>
                 )}
               </div>

              <div style={{ display: "flex", justifyContent: "center", gap: 16, marginTop: 32, paddingTop: 24, borderTop: "1px solid #e2e8f0" }}>
              </div>
            </div>

            {showFinalChecklistPreview && (
               <ReviewerView
                  report={report}
                  isReadOnly={true}
               />
            )}
          </div>
        )}

        {showOpeningPreview && (
          <Modal title=" View Opening Meeting" onClose={() => setShowOpeningPreview(false)}>
             <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px 30px", marginBottom: 20 }}>
                <div style={{ fontSize: 13, color: "#475569" }}><strong style={{ color: "#1e293b" }}>Meeting Date:</strong> {opening?.meetingDate}</div>
                <div style={{ fontSize: 13, color: "#475569" }}><strong style={{ color: "#1e293b" }}>Meeting Time:</strong> {opening?.meetingTime}</div>
                <div style={{ fontSize: 13, color: "#475569" }}><strong style={{ color: "#1e293b" }}>Location:</strong> {opening?.location}</div>
                <div style={{ fontSize: 13, color: "#475569" }}><strong style={{ color: "#1e293b" }}>Department:</strong> {opening?.department}</div>
             </div>
             
             <div style={{ marginBottom: 24 }}>
                <strong style={{ fontSize: 14, color: "#1e293b", display: "block", marginBottom: 12 }}>Auditees List:</strong>
                <table style={s.table}>
                   <thead>
                      <tr>
                         <th style={s.th}>Name</th>
                         <th style={s.th}>Designation</th>
                      </tr>
                   </thead>
                   <tbody>
                      {(opening.mainAuditees || []).map((aud, i) => (
                         <tr key={i}>
                            <td style={{ ...s.td, color: "#1e40af", fontWeight: 700 }}>{aud.name || "—"}</td>
                            <td style={{ ...s.td, fontWeight: 700 }}>{aud.role}</td>
                         </tr>
                      ))}
                   </tbody>
                </table>
             </div>

             <div style={{ marginBottom: 20 }}>
                <strong style={{ fontSize: 14, color: "#1e293b" }}>Attendees ({opening?.attendees?.length || 0}):</strong>
                <ul style={{ margin: "6px 0 0", paddingLeft: 20, fontSize: 13, color: "#475569" }}>
                   {opening?.attendees?.map((att, i) => <li key={i}>{att.name} — <span style={{ fontStyle: "italic" }}>{att.role}</span></li>)}
                </ul>
             </div>
             <div>
                <strong style={{ fontSize: 14, color: "#1e293b" }}>Brief Description / Scope Focus:</strong>
                <p style={{ margin: "6px 0 0", fontSize: 13, color: "#475569", lineHeight: 1.5, background: "#f8fafc", padding: 12, borderRadius: 8, border: "1px solid #cbd5e1" }}>{opening?.briefDesc}</p>
             </div>
          </Modal>
        )}

        {showCloseoutPreview && (
          <Modal title=" View Closing Meeting" onClose={() => setShowCloseoutPreview(false)}>
             <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px 30px", marginBottom: 20 }}>
                <div style={{ fontSize: 13, color: "#475569" }}><strong style={{ color: "#1e293b" }}>Closing Date:</strong> {closeout?.meetingDate}</div>
                <div style={{ fontSize: 13, color: "#475569" }}><strong style={{ color: "#1e293b" }}>Closing Time:</strong> {closeout?.meetingTime}</div>
             </div>
             {closeout?.attendees && closeout.attendees.length > 0 && (
               <div style={{ marginBottom: 20 }}>
                  <strong style={{ fontSize: 14, color: "#1e293b" }}>Attendees ({closeout.attendees.length}):</strong>
                  <ul style={{ margin: "6px 0 0", paddingLeft: 20, fontSize: 13, color: "#475569" }}>
                     {closeout.attendees.map((att, i) => <li key={i}>{att.name} — <span style={{ fontStyle: "italic" }}>{att.role}</span></li>)}
                  </ul>
               </div>
             )}
             {closeout?.attachments && closeout.attachments.length > 0 && (
               <div style={{ marginBottom: 20 }}>
                  <strong style={{ fontSize: 14, color: "#1e293b" }}>Attachments:</strong>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 8 }}>
                     {closeout.attachments.map((att, idx) => (
                       <div key={idx} style={{ background: "#eff6ff", border: "1px solid #bfdbfe", padding: "6px 12px", borderRadius: 8, display: "flex", alignItems: "center", gap: 8 }}>
                          <span style={{ fontSize: 11, color: "#1e40af", fontWeight: 600 }}>{att.name}</span>
                          <button type="button" onClick={() => viewBase64(att.data)} style={{ background: "none", border: "none", color: "#2563eb", cursor: "pointer", fontSize: 10, fontWeight: 800, textDecoration: "underline" }}>View</button>
                       </div>
                     ))}
                  </div>
               </div>
             )}
             <div>
                <strong style={{ fontSize: 14, color: "#1e293b" }}>Summary / Conclusions:</strong>
                <p style={{ 
                  margin: "6px 0 0", 
                  fontSize: 13, 
                  color: "#475569", 
                  lineHeight: 1.5, 
                  background: "#f8fafc", 
                  padding: 12, 
                  borderRadius: 8, 
                  border: "1px solid #cbd5e1",
                  whiteSpace: "pre-wrap",
                  overflowWrap: "break-word",
                  wordBreak: "break-all"
                }}>{closeout?.summary}</p>
             </div>
          </Modal>
        )}
      </div>
    </div>
  );
}

function CatBadge({ cat }) {
  const safeCat = cat || "";
  const isNC = safeCat.includes("Non-conformance") || safeCat.includes("Nonconformity") || safeCat === "NC";
  const isOB = safeCat.includes("Observation") || safeCat === "OB";
  const isOPP = safeCat.includes("Opportunities") || safeCat === "OFI";
  const isComp = safeCat.includes("Compliance");

  let bg = "#f1f5f9", co = "#000";
  if (isNC) { bg = "#FF0000"; co = "#fff"; }
  else if (isOB) { bg = "#D9D9D9"; co = "#000"; }
  else if (isComp) { bg = "#92D050"; co = "#000"; }
  else if (isOPP) { bg = "#F4B183"; co = "#000"; }

  return (
    <span style={{
      fontSize: 10, fontWeight: 700, padding: "4px 10px", borderRadius: 4,
      background: bg, color: co, border: `1px solid #000`,
      whiteSpace: "nowrap", textTransform: "none"
    }}>{cat || "—"}</span>
  );
}

const s = {
  page: { minHeight: "100vh", backgroundColor: "#f8fafc", fontFamily: "'Segoe UI', Roboto, sans-serif" },
  header: { background: "linear-gradient(90deg, #1e3a8a, #3b82f6)", padding: "16px 32px", color: "white", display: "flex", justifyContent: "space-between", alignItems: "center" },
  headerTitle: { margin: 0, fontSize: 20, fontWeight: 700 },
  logoutBtn: { background: "rgba(255,255,255,0.2)", color: "#fff", border: "1px solid rgba(255,255,255,0.4)", padding: "6px 16px", borderRadius: 20, cursor: "pointer", fontSize: 13, fontWeight: 600 },
  main: { padding: "32px", maxWidth: 1200, margin: "0 auto" },
  pageTitle: { margin: "0 0 8px", color: "#1e293b", fontSize: 28, fontWeight: 800 },
  pageSubtitle: { margin: "0 0 24px", color: "#64748b", fontSize: 15 },
  card: { background: "#fff", borderRadius: 12, padding: "24px", border: "1px solid #e2e8f0", boxShadow: "0 1px 3px rgba(0,0,0,0.05)", marginBottom: 24 },
  cardTitle: { margin: "0 0 8px", fontSize: 18, color: "#1e3a8a", display: "flex", alignItems: "center", gap: 8, fontWeight: 800 },
  cardDesc: { margin: "0 0 20px", fontSize: 14, color: "#64748b" },
  formGrid: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: "20px" },
  field: { display: "flex", flexDirection: "column", gap: 6 },
  label: { fontSize: 13, fontWeight: 700, color: "#334155" },
  req: { color: "#dc2626" },
  input: { padding: "10px 14px", borderRadius: 8, border: "1px solid #cbd5e1", fontSize: 14, outline: "none", boxSizing: "border-box", fontFamily: "inherit", overflowWrap: "break-word", wordBreak: "break-word" },
  rowBetween: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
  sectionLabel: { fontSize: 15, fontWeight: 700, color: "#1e3a5f", margin: 0 },
  addRowBtn: { background: "#1a3a6b", color: "#fff", border: "none", borderRadius: 8, padding: "8px 16px", fontSize: 13, fontWeight: 600, cursor: "pointer" },
  table: { width: "100%", borderCollapse: "collapse", fontSize: 13 },
  th: { background: "#1a3a6b", color: "#fff", padding: "10px", textAlign: "left", fontWeight: 600, whiteSpace: "nowrap", border: "1px solid #2d5a9e" },
  td: { padding: "8px 10px", border: "1px solid #e5e7eb", verticalAlign: "top" },
  tableInput: { width: "100%", padding: "7px 9px", borderRadius: 6, border: "1px solid #d1d5db", fontSize: 13, outline: "none", boxSizing: "border-box", fontFamily: "'Segoe UI', sans-serif" },
  deleteBtn: { background: "#fee2e2", color: "#dc2626", border: "none", borderRadius: 6, padding: "5px 10px", cursor: "pointer", fontWeight: 700, fontSize: 13 },
  radioGroup: { display: "flex", flexDirection: "column", gap: 12, marginTop: 10 },
  radioLabel: { display: "flex", alignItems: "center", border: "2px solid #e5e7eb", borderRadius: 10, padding: "14px 18px", cursor: "pointer", transition: "all 0.15s" },
  warningBox: { background: "#fef9c3", border: "1px solid #fde68a", borderRadius: 10, padding: "12px 16px", fontSize: 14, color: "#b45309", marginTop: 16 },
  successBox: { background: "#f0fdf4", border: "1px solid #bbf7d0", borderRadius: 10, padding: "12px 16px", fontSize: 14, color: "#16a34a", marginTop: 16 },
  notifBox: { background: "#eff6ff", border: "1px solid #bfdbfe", borderRadius: 10, padding: "14px 18px", fontSize: 14, color: "#1a3a6b", marginBottom: 20 },
  summaryTable: { background: "#f8fafc", borderRadius: 12, border: "1px solid #e5e7eb", overflow: "hidden", marginBottom: 20 },
  summaryRow: { display: "flex", borderBottom: "1px solid #e5e7eb", padding: "12px 20px" },
  summaryKey: { width: 160, fontSize: 13, fontWeight: 600, color: "#6b7280", flexShrink: 0 },
  summaryVal: { fontSize: 13, color: "#1e3a5f", fontWeight: 500 },
  btnRow: { display: "flex", justifyContent: "space-between", marginTop: 28 },
  backBtn: { background: "#f3f4f6", color: "#374151", border: "1px solid #d1d5db", borderRadius: 8, padding: "10px 24px", fontSize: 14, fontWeight: 600, cursor: "pointer" },
  submitBtn: { background: "linear-gradient(90deg, #1a3a6b, #2196f3)", color: "#fff", border: "none", borderRadius: 8, padding: "10px 28px", fontSize: 14, fontWeight: 600, cursor: "pointer" },
};
