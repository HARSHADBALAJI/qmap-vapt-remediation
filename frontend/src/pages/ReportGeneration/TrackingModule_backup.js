import React, { useState, useEffect } from "react";
import { useAudit } from "../../context/AuditContext";
import { 
  Calendar, CheckSquare, Users, FileText, ChevronRight, ArrowLeft, 
  Clock, MapPin, ClipboardCheck, AlertTriangle, Briefcase, UserCheck,
  ClipboardList, DownloadCloud, ArrowRight, ChevronLeft
} from "lucide-react";
import NCRReportPreview from "./NCRReportPreview";
import html2pdf from "html2pdf.js";
import ReviewerView from "../ConductingAudit/ReviewerView";
import API from "../../api/axios";
import { useDynamicMasterData } from '../../hooks/useDynamicMasterData';
import { getRoleByEmail } from "../../data/roleMapping";
import InternalReportPreview from "./InternalReportPreview";
import ReportPreview from "./ReportPreview";


const viewBase64 = (base64Data) => {
  if (!base64Data) return;
  const parts = base64Data.split(';base64,');
  if (parts.length < 2) return;
  const contentType = parts[0].split(':')[1];
  const raw = window.atob(parts[1]);
  const rawLength = raw.length;
  const uInt8Array = new Uint8Array(rawLength);
  for (let i = 0; i < rawLength; ++i) uInt8Array[i] = raw.charCodeAt(i);
  const blob = new Blob([uInt8Array], { type: contentType });
  const url = URL.createObjectURL(blob);
  window.open(url, '_blank');
};


const ExpandableText = ({ text, wordLimit = 30 }) => {
  const [expanded, React_useState] = React.useState(false);
  if (!text) return null;
  const words = text.split(/\s+/);
  if (words.length <= wordLimit) return <span>{text}</span>;
  return (
    <span>
      {expanded ? text : words.slice(0, wordLimit).join(" ") + "..."}
      <button 
        type="button" 
        onClick={(e) => { e.preventDefault(); React_useState(!expanded); }} 
        style={{ background: "none", border: "none", color: "#2563eb", cursor: "pointer", fontSize: 11, fontWeight: 700, padding: 0, marginLeft: 6, textDecoration: "underline" }}
      >
        {expanded ? "Show Less" : "Show More"}
      </button>
    </span>
  );
};

export default function TrackingModule({ audits = [], loading = false, onRefresh }) {
  const { hqFunctions } = useDynamicMasterData();
  const { activeContext } = useAudit();
  const [selectedAudit, setSelectedAudit] = useState(null);
  const [trackStep, setTrackStep] = useState(0); 
  const [subModule, setSubModule] = useState(null); // 'hq' or 'internal' or null
  const [statusTab, setStatusTab] = useState("All");
  const [metaData, setMetaData] = useState({});
  const [auditorProfiles, setAuditorProfiles] = useState({});

  const email = (localStorage.getItem("userEmail") || "").toLowerCase().trim();
  const username = (localStorage.getItem("userName") || localStorage.getItem("username") || "").toLowerCase().trim();
  const rawRole = (localStorage.getItem("userRole") || "").toLowerCase();
  const audList = Array.from(new Set(Array.isArray(selectedAudit?.auditor) ? selectedAudit?.auditor : [selectedAudit?.auditor])).filter(Boolean).map(e => String(e).toLowerCase().trim());
  const isAuditorMatch = audList.includes(email) || audList.includes(username) || rawRole.includes("auditor");
  const isManagerMatch = rawRole.includes("qa manager") || activeContext?.base_role === 'hq_qa_manager' || rawRole.includes("reviewer");
  const slotUnitName = (selectedAudit?.unit_name || "").toLowerCase().trim();
  const isHQFunction = hqFunctions.some(f => f.toLowerCase() === slotUnitName);
  
  const refinedRole = getRoleByEmail(email, localStorage.getItem("userRole") || "").toLowerCase();
  const isHOD = rawRole.includes("hod") || refinedRole.includes("hod");
  const isCoordinator = (rawRole.includes("coordinator") || refinedRole.includes("coordinator") || rawRole.includes("coord") || refinedRole.includes("coord")) || (isHQFunction && !isHOD && (isAuditorMatch === false && isManagerMatch === false));
  const currentUserRole = isManagerMatch ? 'reviewer' : (isAuditorMatch ? 'auditor' : 'auditee');

  // Determine user's department for filtering (e.g. "Planning" from "NABP — Planning")
  const userDeptName = (activeContext?.unit_name || "").includes(" — ") 
    ? (activeContext.unit_name.split(" — ").pop() || "").trim().toLowerCase() 
    : "";

  // --- GLOBAL STATUS VARIABLES FOR SCOPE ---
  const ed = selectedAudit?.execution_data || {};
  const isInternalAudit = selectedAudit?.audit_type === 'internal' || slotUnitName.includes(" — ");
  const isInternalProject = selectedAudit ? (isInternalAudit && !isHQFunction) : false;
  const deptStatus = ed.deptStatus || {};

  // Data Reconstruction for Checklist Groups
  const allRows = (ed.report && ed.report.checklistRows) ? ed.report.checklistRows : ed.checklistRows || [];
  const deptData = (ed.report && ed.report.deptChecklists) ? ed.report.deptChecklists : ed.deptChecklists || {};
  
  const enrichedAllRows = [];
  const globalSelectedIds = (ed.report && ed.report.checklistIds) 
      ? ed.report.checklistIds.map(String) 
      : (ed.checklistIds || []).map(String);

  allRows.forEach(r => {
     const isSelected = (ed.report && ed.report.checklistRows) || globalSelectedIds.includes(String(r.id));
     if (isSelected) {
        let rowDept = "";
        if (Object.keys(deptData).length > 0) {
           const foundDept = Object.keys(deptData).find(d => 
              (deptData[d].selectedIds || []).map(String).includes(String(r.id))
           );
           if (foundDept) rowDept = foundDept;
        }
        if (!rowDept) rowDept = r.department || r.ownerDept || "";
        if (!rowDept) rowDept = "General";
        enrichedAllRows.push({ ...r, department: rowDept });
     }
  });

  const uniqueAllRows = [];
  const seenIdsAll = new Set();
  enrichedAllRows.forEach(r => {
     if (!seenIdsAll.has(r.id)) {
        uniqueAllRows.push(r);
        seenIdsAll.add(r.id);
     }
  });

  let displayRows = uniqueAllRows;
  if (currentUserRole === 'auditee' && userDeptName) {
     displayRows = uniqueAllRows.filter(r => {
        const normalize = s => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, '');
        const rowDept = normalize(r.department);
        const uDept = normalize(userDeptName);
        return rowDept.includes(uDept) || uDept.includes(rowDept);
     });
  }

  const grouped = {};
  displayRows.forEach(r => {
     const d = r.department || "General";
     if (!grouped[d]) grouped[d] = [];
     grouped[d].push(r);
  });
  // -----------------------------------------


  const [trackSubStep, setTrackSubStep] = useState(1);
  const [findings, setFindings] = useState([]);
  const [showIssueConfirmation, setShowIssueConfirmation] = useState(false);
  const [showOverallReport, setShowOverallReport] = useState(false);
  const [activeMetaView, setActiveMetaView] = useState(null);
  const [categoryFilter, setCategoryFilter] = useState("");

  const [signatureImg, setSignatureImg] = useState(null);
  const [submittedByName, setSubmittedByName] = useState("");
  const [submissionDate, setSubmissionDate] = useState(new Date().toISOString().split('T')[0]);
  
  const [auditorSignature, setAuditorSignature] = useState(null);
  const [acceptedByName, setAcceptedByName] = useState("");
  const [auditorDecision, setAuditorDecision] = useState(null); 
  const [pendingDecision, setPendingDecision] = useState(null); 

  const [reviewerSignature, setReviewerSignature] = useState(null);
  const [reviewedByName, setReviewedByName] = useState("");
  const [reviewerDecision, setReviewerDecision] = useState(null);
  const [pendingReviewerDecision, setPendingReviewerDecision] = useState(null);

  const [allAuditees, setAllAuditees] = useState([]);
  const [allAuditors, setAllAuditors] = useState([]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [auditeesRes, auditorsRes] = await Promise.all([
          API.get('/auditees/', { headers: { Authorization: `Token ${localStorage.getItem("token")}` } }),
          API.get('/auditors/', { headers: { Authorization: `Token ${localStorage.getItem("token")}` } })
        ]);
        setAllAuditees(auditeesRes.data);
        setAllAuditors(auditorsRes.data);
      } catch (err) {
        console.error("Error fetching name mappings:", err);
      }
    };
    fetchData();
  }, []);

  const getFullName = (email) => {
    if (!email) return "";
    const e = String(email).toLowerCase().trim();
    const match = allAuditors.find(aud => (aud.email || "").toLowerCase().trim() === e) || 
                  allAuditees.find(aud => (aud.email || "").toLowerCase().trim() === e);
    return match ? match.full_name : email;
  };

  const [isEditing, setIsEditing] = useState(false);

  const handleAuditorSignature = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => setAuditorSignature(reader.result);
      reader.readAsDataURL(file);
    }
  };

  const removeAuditorSignature = () => setAuditorSignature(null);

  const handleAuditorDecision = (decision) => {
    setPendingDecision(decision);
  };

  const commitAuditorDecision = async () => {
    if (pendingDecision === 'Accepted' && (!acceptedByName || !auditorSignature)) {
      alert("Name and Signature are mandatory for Acceptance.");
      return;
    }
    
    try {
      const isRejection = pendingDecision === 'Rejected';
      
      const updatedFindings = findings.map(f => ({
        ...f,
        acceptedBy: isRejection ? "" : acceptedByName,
        auditorSignature: isRejection ? null : auditorSignature,
        acceptanceDate: isRejection ? "" : new Date().toISOString().split('T')[0],
        decision: pendingDecision
      }));
      setFindings(updatedFindings);

      const ed = { 
        ...selectedAudit.execution_data, 
        auditorDecision: isRejection ? null : pendingDecision, 
        auditeeSubmitted: isRejection ? false : true,
        requiresRevision: isRejection ? true : false,
        lastAuditorFailure: isRejection ? (acceptedByName || "Auditor") : "",
        auditorAcceptedBy: isRejection ? "" : acceptedByName,
        auditorSignature: isRejection ? null : auditorSignature,
        auditorAcceptanceDate: isRejection ? "" : new Date().toISOString().split('T')[0],
        auditeeFindingsResponse: updatedFindings
      };

      const res = await API.patch(`/audit/slots/${selectedAudit.id}/`, {
         execution_data: ed,
         status: isRejection ? 'waiting_for_auditee' : 'responded_by_auditee'
      }, {
         headers: { Authorization: `Token ${localStorage.getItem("token")}` }
      });
      
      setSelectedAudit(res.data);
      if (onRefresh) onRefresh();
      alert(isRejection 
        ? " Response rejected. Sent back to Auditee for revision." 
        : ` Audit findings response ${pendingDecision} strictly.`
      );
      
      if (isRejection) {
        setPendingDecision(null);
        setAuditorDecision(null);
        setTrackStep(0); // Move back to summary to show the new status
      } else {
        setAuditorDecision(pendingDecision);
      }
    } catch (err) {
      console.error(err);
      alert("Failed to save auditor decision.");
    }
  };

  const handleSendToReviewer = async () => {
    try {
      const ed = { 
        ...selectedAudit.execution_data, 
        sentToReviewer: true 
      };
      const res = await API.patch(`/audit/slots/${selectedAudit.id}/`, {
         execution_data: ed,
         status: 'sent_to_reviewer'
      }, {
         headers: { Authorization: `Token ${localStorage.getItem("token")}` }
      });
      setSelectedAudit(res.data);
      if (onRefresh) onRefresh();
      alert(" Audit report successfully sent to QA Manager for review.");
    } catch (err) {
      console.error(err);
      alert("Failed to send to reviewer.");
    }
  };

  const handleReviewerSignature = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => setReviewerSignature(reader.result);
      reader.readAsDataURL(file);
    }
  };

  const commitReviewerDecision = async () => {
    if (pendingReviewerDecision === 'Accepted' && (!reviewedByName || !reviewerSignature)) {
      alert("Name and Signature are mandatory for Review completion.");
      return;
    }
    
    try {
      const isRejection = pendingReviewerDecision === 'Rejected';
      const updatedFindings = findings.map(f => ({
        ...f,
        reviewedBy: isRejection ? "" : reviewedByName,
        reviewerSignature: isRejection ? null : reviewerSignature,
        reviewDate: isRejection ? "" : new Date().toISOString().split('T')[0],
        reviewerDecision: pendingReviewerDecision
      }));
      setFindings(updatedFindings);

      const ed = { 
        ...selectedAudit.execution_data, 
        reviewerDecision: isRejection ? null : pendingReviewerDecision,
        sentToReviewer: isRejection ? false : true,
        requiresReviewerRevision: isRejection ? true : false,
        lastReviewerFailure: isRejection ? (reviewedByName || "QA Manager") : "",
        hqReviewedBy: isRejection ? "" : reviewedByName,
        reviewerSignature: isRejection ? null : reviewerSignature,
        reviewerAcceptanceDate: isRejection ? "" : new Date().toISOString().split('T')[0],
        auditeeFindingsResponse: updatedFindings
      };

      const res = await API.patch(`/audit/slots/${selectedAudit.id}/`, {
         execution_data: ed,
         status: isRejection ? 'not_sent' : 'decision_pending'
      }, {
         headers: { Authorization: `Token ${localStorage.getItem("token")}` }
      });
      
      setSelectedAudit(res.data);
      if (onRefresh) onRefresh();
      alert(isRejection 
        ? " Report rejected. Sent back to Auditor for revision." 
        : ` Audit review ${pendingReviewerDecision} successfully and notification sent to Auditor & Auditee.`
      );
      
      if (isRejection) {
        setPendingReviewerDecision(null);
        setReviewerDecision(null);
        setTrackStep(0);
      } else {
        setReviewerDecision(pendingReviewerDecision);
      }
    } catch (err) {
      console.error(err);
      alert("Failed to save reviewer decision.");
    }
  };

  const handleSignatureUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => setSignatureImg(reader.result);
      reader.readAsDataURL(file);
    }
  };

  const removeSignature = () => setSignatureImg(null);

  const handleSendToAuditee = async () => {
    try {
      const ed = { ...selectedAudit.execution_data, sentToAuditee: true };
      const res = await API.patch(`/audit/slots/${selectedAudit.id}/`, {
         execution_data: ed
      }, {
         headers: { Authorization: `Token ${localStorage.getItem("token")}` }
      });
      setSelectedAudit(res.data);
      alert(" Checklist successfully sent to Auditee for response.");
    } catch (err) {
      console.error(err);
      alert("Failed to send checklist.");
    }
  };


  const isSubmitted = !!selectedAudit?.execution_data?.auditeeSubmitted;

  const handleSelectAudit = async (audit) => {
    // Role-based access check for HQ Project Auditees
    const rawRoleForCheck = (localStorage.getItem("userRole") || "").toLowerCase();
    const isHQProjectStakeholder = rawRoleForCheck.includes("(hq project)") || rawRoleForCheck.startsWith("dept ");
    
    if (isHQProjectStakeholder && !audit.execution_data?.sentToAuditee) {
       alert("The Auditor is currently performing the audit and recording findings. The checklist will be available here once they formally send it to you for response.");
       return;
    }

    try {
      const res = await API.get(`/audit/slots/${audit.id}/`, {
        headers: { Authorization: `Token ${localStorage.getItem("token")}` }
      });
      const fullAudit = res.data;
      setSelectedAudit(fullAudit);
      const ed = fullAudit.execution_data || {};
      
      const savedFindings = ed.auditeeFindingsResponse || [];
      // Always prioritize live execution data over frozen report snapshot to ensure latest Area/Requirements are shown
      let rowsToProcess = ed.checklistRows || (ed.report && ed.report.checklistRows) || [];
      
      // Filter by selected IDs if we are using the raw checklistRows
      const selectedIds = (ed.report && ed.report.checklistIds) ? ed.report.checklistIds : (ed.checklistIds || []);
      if (selectedIds.length > 0) {
         rowsToProcess = rowsToProcess.filter(r => selectedIds.map(String).includes(String(r.id)));
      }
      
      const derived = rowsToProcess.map((r, idx) => {
        const saved = savedFindings.find(sf => sf.id === r.id);
        return {
          ...r,
          ncr_no: r.ncr_no || `LT-TI-RBF-SBG-QMS-RPT-NC-${fullAudit.unit_name}-${String(idx + 1).padStart(3, '0')}`,
          id: r.id || idx,
          clause: r.clauseNo || r.isoClauseNo || "",
          clause_title: r.clauseTitle || r.title || "",
          description: r.description || "",
          area: r.areaOfFinding || r.area || fullAudit?.unit_name || "",
          finding_desc: r.currentEvidence || r.findings || "",
          category: r.finding || r.category || "",
          department: (() => {
             // 1. Prioritize mapping from deptChecklists (explicit auditor assignment)
             const deptData = (ed.report && ed.report.deptChecklists) ? ed.report.deptChecklists : ed.deptChecklists || {};
             if (deptData) {
                const foundDept = Object.keys(deptData).find(d => (deptData[d].selectedIds || []).includes(r.id));
                if (foundDept) return foundDept;
             }
             // 2. Fallback to row-level department
             if (r.department || r.ownerDept) return r.department || r.ownerDept;
             // 3. Final Fallback
             return fullAudit.department || "Quality Management";
          })(),
          requirements: r.requirements || "Process execution and compliance shall be as per approved QAP, project specifications, and ISO standards.",
          ref_doc: r.ref_doc || "Quality Manual / Project Specifications",
          attachments: r.attachments || [],
          photoAnnexure: r.photos ? (Array.isArray(r.photos) ? r.photos : [r.photos]) : [],
          status: "Open",
          // Load saved responses if any
          correction: saved?.correction || r.correction || "",
          rootCause: saved?.rootCause || r.rootCause || "",
          correctiveAction: saved?.correctiveAction || r.correctiveAction || "",
          objectiveEvidence: saved?.objectiveEvidence || r.objectiveEvidence || "",
          submittedBy: saved?.submittedBy || r.submittedBy || "",
          auditeeSignature: saved?.auditeeSignature || r.auditeeSignature || "",
          submissionDate: saved?.submissionDate || r.submissionDate || "",
          // Auditor fields
          effectiveness: saved?.effectiveness || "",
          acceptedBy: saved?.acceptedBy || "",
          auditorSignature: saved?.auditorSignature || "",
          acceptanceDate: saved?.acceptanceDate || "",
          decision: saved?.decision || "",
          refusalComment: saved?.refusalComment || "",
          effectiveness: saved?.effectiveness || "",
          // Reviewer fields
          reviewerRefusal: saved?.reviewerRefusal || "",
          reviewedBy: saved?.reviewedBy || "",
          reviewerSignature: saved?.reviewerSignature || "",
          reviewDate: saved?.reviewDate || "",
          reviewerDecision: saved?.reviewerDecision || ""
        };
      });

      const slotUnitName = String(fullAudit.unit_name || "").toLowerCase().trim();
      const isHQFunctionForFilter = hqFunctions.some(f => f.toLowerCase() === slotUnitName);
      let finalFindings = derived;
      if (!isHQFunctionForFilter && currentUserRole === 'auditee' && userDeptName) {
         finalFindings = derived.filter(f => {
            const normalize = s => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, '');
            const rowDept = normalize(f.department);
            const uDept = normalize(userDeptName);
            return rowDept.includes(uDept) || uDept.includes(rowDept);
         });
      }
      setFindings(finalFindings);

      const audDecision = ed.auditorDecision;
      setAuditorDecision(audDecision);
      setPendingDecision(audDecision);

      setReviewerDecision(ed.reviewerDecision || null);
      setPendingReviewerDecision(ed.reviewerDecision || null);
      if (ed.reviewerSignature) setReviewerSignature(ed.reviewerSignature);
      if (ed.hqReviewedBy) setReviewedByName(ed.hqReviewedBy);

      if (ed.auditorSignature) setAuditorSignature(ed.auditorSignature);
      if (ed.auditorAcceptedBy) setAcceptedByName(ed.auditorAcceptedBy);

      if (ed.auditeeSignature) setSignatureImg(ed.auditeeSignature);
      if (ed.submittedByName) setSubmittedByName(ed.submittedByName);
      if (ed.submissionDate) setSubmissionDate(ed.submissionDate);

      // New: Load only selected checklist with department info
      const fullChecklist = ed.checklistRows || [];
      const deptData = ed.deptChecklists || {}; // From Module 3
      const globalSelectedIds = ed.checklistIds || [];
      
      let enrichedRows = [];
      if (Object.keys(deptData).length > 0) {
         Object.keys(deptData).forEach(deptName => {
            const info = deptData[deptName];
            const selectedIds = info.selectedIds || [];
            const rows = (info.rows || []).filter(r => selectedIds.includes(r.id)).map(r => ({ ...r, department: deptName }));
            enrichedRows = [...enrichedRows, ...rows];
         });
      } else {
         enrichedRows = fullChecklist.filter(r => globalSelectedIds.includes(r.id)).map(r => ({ ...r, department: r.ownerDept || r.department || "General" }));
      }
      
      // Filter out duplicates if any (by id)
      const uniqueRows = [];
      const seenIds = new Set();
      enrichedRows.forEach(r => {
         if (!seenIds.has(r.id)) {
            uniqueRows.push(r);
            seenIds.add(r.id);
         }
      });
      
      // Fetch metadata and profiles for the report preview
      try {
         const metaRes = await API.get(`/audit/slots/${fullAudit.id}/report_meta/`, {
            headers: { Authorization: `Token ${localStorage.getItem("token")}` }
         });
         setMetaData(metaRes.data || {});
         
         const profRes = await API.get("/auditors/", {
            headers: { "Authorization": `Token ${localStorage.getItem("token")}` }
         });
         const pMap = {};
         (profRes.data || []).forEach(u => {
            const fullName = (u.full_name || '').trim();
            if (fullName) {
               pMap[u.email] = fullName;
               pMap[u.email.split('@')[0]] = fullName;
            }
         });
         setAuditorProfiles(pMap);
      } catch (err) { console.warn("Meta/Profiles fetch failed", err); }

      setTrackStep(0);
    } catch (err) {

      console.error("Failed to fetch full audit data", err);
    }
  };

  const updateFinding = (id, field, val) => {
    if (isSubmitted && currentUserRole === 'auditee') return;
    if (auditorDecision && currentUserRole === 'auditor') return; 
    setFindings(prev => prev.map(f => f.id === id ? { ...f, [field]: val } : f));
  };

  const submitCompliance = () => {
    // 1. Check Nonconformities (NC)
    const ncFindings = findings.filter(f => {
       const catStr = (f.category || f.finding || "").toLowerCase();
       return catStr.includes("nonconformity") || catStr === "nc";
    });
    
    if (ncFindings.some(f => !String(f.correction || "").trim() || !String(f.rootCause || "").trim() || !String(f.correctiveAction || "").trim() || !String(f.objectiveEvidence || "").trim())) {
      alert("For Nonconformity findings, all four fields (Correction, Root Cause, Corrective Action, and Objective Evidence) are mandatory. Please fill all fields to proceed.");
      return;
    }

    // 2. Check Observations (OB)
    const obFindings = findings.filter(f => {
       const catStr = (f.category || f.finding || "").toLowerCase();
       return catStr.includes("observation") || catStr === "ob";
    });

    if (obFindings.some(f => !String(f.correction || "").trim() || !String(f.objectiveEvidence || "").trim())) {
      alert("For Observations, the Correction and Objective Evidence fields are mandatory. Please fill them to proceed.");
      return;
    }

    if (!isSubmitted && (!submittedByName || !signatureImg)) {
      alert("Name and Digital Signature are mandatory for submission.");
      return;
    }

    confirmAuditeeSend(); 
  };

  const confirmAuditeeSend = async () => {
    try {
      // Add signature details to all findings for the report
      const updatedFindings = findings.map(f => ({
        ...f,
        submittedBy: submittedByName,
        auditeeSignature: signatureImg,
        submissionDate: submissionDate
      }));
      setFindings(updatedFindings);

      const existingFindings = ed?.auditeeFindingsResponse || [];
      const mergedFindings = [...existingFindings];
      updatedFindings.forEach(uf => {
         const idx = mergedFindings.findIndex(mf => String(mf.id) === String(uf.id));
         if (idx > -1) mergedFindings[idx] = uf;
         else mergedFindings.push(uf);
      });

      const updatedEd = { 
        ...ed, 
        auditeeSubmitted: true,
        auditeeFindingsResponse: mergedFindings,
        auditeeSignature: signatureImg,
        submittedByName: submittedByName,
        submissionDate: submissionDate
      };

      if (isInternalProject && userDeptName) {
         const deptKey = userDeptName.charAt(0).toUpperCase() + userDeptName.slice(1);
         const newDeptStatus = { ...(updatedEd.deptStatus || {}) };
         newDeptStatus[deptKey] = {
            submitted: true,
            name: submittedByName,
            signature: signatureImg,
            date: submissionDate
         };
         updatedEd.deptStatus = newDeptStatus;
      }

      const res = await API.patch(`/audit/slots/${selectedAudit.id}/`, {
         execution_data: updatedEd,
         status: 'responded_by_auditee'
      }, {
         headers: { Authorization: `Token ${localStorage.getItem("token")}` }
      });
      
      setSelectedAudit(res.data);
      if (onRefresh) onRefresh();
      alert(" Response Checklist submitted to Auditor for verification.");
    } catch (err) {
      console.error(err);
      alert("Failed to save submission.");
    }
  };

  const saveProgress = async () => {
    try {
      const existingFindings = ed?.auditeeFindingsResponse || [];
      const mergedFindings = [...existingFindings];
      findings.forEach(uf => {
         const idx = mergedFindings.findIndex(mf => String(mf.id) === String(uf.id));
         if (idx > -1) mergedFindings[idx] = uf;
         else mergedFindings.push(uf);
      });

      const updatedEd = { 
        ...ed, 
        auditeeFindingsResponse: mergedFindings,
        auditeeSignature: signatureImg,
        submittedByName: submittedByName,
        submissionDate: submissionDate
      };

      const res = await API.patch(`/audit/slots/${selectedAudit.id}/`, {
         execution_data: updatedEd
      }, {
         headers: { Authorization: `Token ${localStorage.getItem("token")}` }
      });
      
      setSelectedAudit(res.data);
      alert("✅ Progress saved successfully! You can come back later to complete the submission.");
    } catch (err) {
      console.error(err);
      alert("Failed to save progress.");
    }
  };

  const downloadNCReport = async (type = 'hq') => {
    const elementId = type === 'hq' ? "ncr-pdf-export" : "internal-pdf-export";
    const element = document.getElementById(elementId);
    if (!element) {
      alert("Export template not found. Please try again.");
      return;
    }

    if (type === 'hq') {
      const ncCount = findings.filter(f => {
        const catStr = (f.category || "").toLowerCase();
        return catStr.includes("nonconformity") || catStr === "nc";
      }).length;
  
      if (ncCount === 0) {
        alert("No Nonconformity (NC) findings found for this audit. Only NCs are included in the formal NC Report.");
        return;
      }
    }

    const opt = {
      margin:       0,
      filename:     `NC_Report_${selectedAudit?.unit_name?.replace(/\s+/g, "_") || "Audit"}.pdf`,
      image:        { type: 'jpeg', quality: 0.98 },
      html2canvas:  { 
        scale: 2, 
        useCORS: true, 
        letterRendering: true, 
        windowWidth: 1200,
        backgroundColor: '#ffffff'
      },
      jsPDF:        { unit: 'mm', format: 'a4', orientation: 'portrait' },
      pagebreak:    { mode: ['css', 'legacy'] }
    };

    try {
      await html2pdf().set(opt).from(element).save();
    } catch (err) {
      console.error("PDF Export Error:", err);
      alert("Failed to generate PDF: " + err.message);
    }
  };

  // 1. SELECT AUDIT VIEW
  if (!selectedAudit && !subModule) {
    return (
      <div style={{ padding: "20px 0" }}>
        <div style={{ textAlign: 'center', marginBottom: 40 }}>
           <h2 style={{ ...s.pageTitle, fontSize: 32, marginBottom: 8 }}>NCR Tracking & Closure</h2>
           <p style={{ color: '#64748b', fontSize: 16 }}>Select the audit category you wish to monitor and respond to.</p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 30, maxWidth: 900, margin: '0 auto' }}>
           {/* HQ CARD */}
           <div 
             onClick={() => setSubModule('hq')}
             style={{ ...s.menuCard, borderTop: '6px solid #dc2626' }}
           >
              <div style={{ ...s.iconCircle, background: '#fef2f2', border: '1px solid #fee2e2' }}>
                 <Users size={48} color="#dc2626" />
              </div>
              <h3 style={s.menuCardTitle}>HQ HO Functions</h3>
              <p style={s.menuCardDesc}>Track and respond to NCs raised for HQ corporate departments and core functions.</p>
              <div style={{ ...s.arrowLink, color: '#dc2626' }}>
                Open Module <ArrowRight size={18} />
              </div>
           </div>

           {/* INTERNAL CARD */}
           <div 
             onClick={() => setSubModule('internal')}
             style={{ ...s.menuCard, borderTop: '6px solid #1e3a8a' }}
           >
              <div style={{ ...s.iconCircle, background: '#eff6ff', border: '1px solid #dbeafe' }}>
                 <ClipboardList size={48} color="#1e3a8a" />
              </div>
              <h3 style={s.menuCardTitle}>Internal Project Audits</h3>
              <p style={s.menuCardDesc}>Monitor and close findings for Project Sites, Clusters, and Regional operations.</p>
              <div style={{ ...s.arrowLink, color: '#1e3a8a' }}>
                Open Module <ArrowRight size={18} />
              </div>
           </div>
        </div>
      </div>
    );
  }

  if (!selectedAudit) {
    const filteredAudits = audits.filter(s => {
      const unit = (s.unit_name || "").toLowerCase().trim();
      const isHQ = hqFunctions.some(f => f.toLowerCase() === unit);
      const isInt = s.audit_type === 'internal' || unit.includes(" — ");
      
      const matchModule = subModule === 'hq' ? isHQ : (subModule === 'internal' ? (isInt && !isHQ) : true);
      if (!matchModule) return false;

      const isAccepted = s.status === 'decision_pending' || s.execution_data?.reviewerDecision === 'Accepted';
      const isSentReviewer = s.status === 'sent_to_reviewer' || isAccepted || s.execution_data?.sentToReviewer;
      const isResponded = s.status === 'responded_by_auditee' || isSentReviewer || s.execution_data?.auditeeSubmitted;
      const isSentAuditee = s.status === 'waiting_for_auditee' || isResponded || s.sent_to_auditee_m5 || s.execution_data?.sentToAuditeeModule5;

      if (statusTab === "Not Sent") return !isSentAuditee || s.status === 'not_sent';
      if (statusTab === "Waiting for Auditee") return isSentAuditee && !isResponded;
      if (statusTab === "Responded by Auditee") return isResponded && !isSentReviewer;
      if (statusTab === "Sent to Reviewer") return isSentReviewer && !isAccepted;
      if (statusTab === "Decision") return isAccepted;

      return true;
    });

    const TABS = ["All", "Not Sent", "Waiting for Auditee", "Responded by Auditee", "Sent to Reviewer", "Decision"];

    return (
      <div style={s.listWrap}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 30 }}>
           <button 
             onClick={() => setSubModule(null)}
             style={{ ...s.backBtn, color: '#64748b', fontSize: 14, padding: '6px 12px', border: '1px solid #e2e8f0', background: '#fff', borderRadius: 8, display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}
           >
             <ChevronLeft size={16} /> Back to Categories
           </button>
           <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: subModule === 'hq' ? '#dc2626' : '#1e3a8a', textTransform: 'uppercase' }}>
                Currently Viewing: {subModule === 'hq' ? "HQ HO Functions" : "Internal Project Audits"}
              </div>
           </div>
        </div>

        {/* TABS HEADER */}
        {(currentUserRole === 'auditor' || currentUserRole === 'reviewer') && (
          <div style={{ display: 'flex', borderBottom: '1px solid #e2e8f0', marginBottom: 30, gap: 30 }}>
            {TABS.map(tab => (
              <div 
                key={tab}
                onClick={() => setStatusTab(tab)}
                onMouseEnter={(e) => { if (statusTab !== tab) e.currentTarget.style.color = '#1e3a8a'; }}
                onMouseLeave={(e) => { if (statusTab !== tab) e.currentTarget.style.color = '#64748b'; }}
                style={{
                  padding: '12px 4px',
                  fontSize: 14,
                  fontWeight: statusTab === tab ? 800 : 600,
                  color: statusTab === tab ? '#1e3a8a' : '#64748b',
                  cursor: 'pointer',
                  borderBottom: statusTab === tab ? '3px solid #1e3a8a' : '3px solid transparent',
                  transition: 'all 0.2s ease',
                  position: 'relative'
                }}
              >
                {tab}
                {tab !== 'All' && (
                  <span style={{ 
                    marginLeft: 8, 
                    fontSize: 10, 
                    background: statusTab === tab ? '#1e3a8a' : '#f1f5f9', 
                    color: statusTab === tab ? '#fff' : '#64748b',
                    padding: '2px 6px',
                    borderRadius: 10
                  }}>
                    {audits.filter(s => {
                       const unit = (s.unit_name || "").toLowerCase().trim();
                       const isHQ = hqFunctions.some(f => f.toLowerCase() === unit);
                       const isInt = s.audit_type === 'internal' || unit.includes(" — ");
                       const matchModule = subModule === 'hq' ? isHQ : (subModule === 'internal' ? (isInt && !isHQ) : true);
                       if (!matchModule) return false;

                       const isAccepted = s.status === 'decision_pending' || s.execution_data?.reviewerDecision === 'Accepted';
                       const isSentReviewer = s.status === 'sent_to_reviewer' || isAccepted || s.execution_data?.sentToReviewer;
                       const isResponded = s.status === 'responded_by_auditee' || isSentReviewer || s.execution_data?.auditeeSubmitted;
                       const isSentAuditee = s.status === 'waiting_for_auditee' || isResponded || s.sent_to_auditee_m5 || s.execution_data?.sentToAuditeeModule5;

                       if (tab === "Not Sent") return !isSentAuditee || s.status === 'not_sent';
                       if (tab === "Waiting for Auditee") return isSentAuditee && !isResponded;
                       if (tab === "Responded by Auditee") return isResponded && !isSentReviewer;
                       if (tab === "Sent to Reviewer") return isSentReviewer && !isAccepted;
                       if (tab === "Decision") return isAccepted;
                       return true;
                    }).length}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}

        <h3 style={{ fontSize: 20, fontWeight: 700, color: "#1e3a5f", marginBottom: 20 }}>Select Audit for Tracking</h3>
        {loading ? <p>Loading eligible audits...</p> : (
          filteredAudits.length === 0 ? (
            <div style={{ padding: '60px 20px', textAlign: 'center', background: '#f8fafc', borderRadius: 12, border: '1px dotted #cbd5e1' }}>
               <AlertTriangle size={48} color="#94a3b8" style={{ marginBottom: 16 }} />
               <p style={{ color: "#64748b", fontStyle: "italic", margin: 0 }}>No audits found in the "{statusTab}" status for this category.</p>
            </div>
          ) : (
            <div style={s.listWrap}>
              {filteredAudits.map((a) => (
                <div key={a.id} style={s.auditCard} onClick={() => handleSelectAudit(a)}>
                  <div style={s.iconWrap}><ClipboardCheck color="#16a34a" /></div>
                  <div style={{ flex: 1, marginLeft: 20 }}>
                    <h4 style={s.auditTitle}>
                      {a.unit_name.includes(' — ') ? a.unit_name.split(' — ')[0] : a.unit_name}
                      {a.departments && a.departments.length > 0 ? ` (${a.departments.join(', ')})` : ''}
                    </h4>
                    <div style={{ fontSize: 13, color: "#64748b" }}>{a.month} {a.year} • {a.auditor.join(", ")}</div>
                  </div>
                  <div style={{ 
                    ...s.auditStatus, 
                    background: a.status === 'decision_pending' ? '#f0fdf4' : (a.status === 'not_sent' ? '#f8fafc' : '#eff6ff'),
                    color: a.status === 'decision_pending' ? '#166534' : (a.status === 'not_sent' ? '#64748b' : '#1e3a8a'),
                    border: `1px solid ${a.status === 'decision_pending' ? '#bbf7d0' : (a.status === 'not_sent' ? '#e2e8f0' : '#bfdbfe')}`
                  }}>
                     {(() => {
                        const labels = {
                           'not_sent': 'Draft / Not Sent',
                           'waiting_for_auditee': 'Awaiting Response',
                           'responded_by_auditee': 'Responded',
                           'sent_to_reviewer': 'Under Review',
                           'decision_pending': 'Completed'
                        };
                        return labels[a.status] || "Assigned";
                     })()}
                  </div>
                  <ChevronRight color="#cbd5e1" style={{ marginLeft: 15 }} />
                </div>
              ))}
            </div>
          )
        )}
      </div>
    );
  }

  const opening = ed.opening || ed.opening_meeting || {};
  const closeout = ed.closeout || ed.closing_meeting || {};
  const checklist = ed.checklistRows || [];

  return (
    <>
      <div style={{ paddingBottom: 60 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 25 }}>
        <button onClick={() => setSelectedAudit(null)} style={s.backBtnSmall}>
          <ArrowLeft size={16} /> Back to Audit List
        </button>
      </div>

      {trackStep === 0 && (
        <div style={s.card}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 15 }}>
              <h3 style={s.cardTitle}> Audit Checklist Evaluation</h3>
              <select style={{...s.ti, width: 220, padding: 8}} value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)}>
                 <option value="">All Findings</option>
                 <option value="Nonconformity">Nonconformity</option>
                 <option value="Observation">Observation</option>
                 <option value="Opportunities for Improvement">Opportunities for Improvement</option>
                 <option value="Compliance">Compliance</option>
              </select>
            </div>
          </div>
          
          {/* Reviewer Restriction: Hide everything if not sent yet */}
          {currentUserRole === 'reviewer' && !ed.sentToReviewer && !ed.reviewerDecision ? (
            <div style={{ padding: '60px 20px', textAlign: 'center', background: '#f8fafc', borderRadius: 12, border: '1px dotted #cbd5e1', margin: '20px 0' }}>
               <Clock size={48} color="#94a3b8" style={{ marginBottom: 16 }} />
               <h4 style={{ color: '#1e293b', fontSize: 18, fontWeight: 700, margin: '0 0 8px 0' }}>Pending Auditor Submission</h4>
               <p style={{ color: '#64748b', fontSize: 14, margin: 0, maxWidth: 400, marginLeft: 'auto', marginRight: 'auto' }}>
                 The Lead Auditor is currently verifying findings and preparing the final NC report. 
                 The checklist will become visible for your HQ review once they formally submit it.
               </p>
            </div>
          ) : (
            <>
          {isHQFunction ? (
              // ORIGINAL VIEW for HQ Functions
              <div style={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: 12 }}>
                <table style={{ ...s.table, minWidth: 1000}}>
                  <thead>
                    <tr style={s.thRow}>
                      <th style={{...s.th, width: "8%"}}>Clause No.</th>
                      <th style={{...s.th, width: "25%"}}>Clause Description</th>
                      <th style={{...s.th, width: "40%"}}>Findings Description</th>
                      <th style={{...s.th, width: "12%"}}>Finding</th>
                      <th style={{...s.th, width: "8%"}}>Target Date</th>
                      <th style={{...s.th, width: "7%"}}>Risk Level</th>
                    </tr>
                  </thead>
                  <tbody>
                    {findings.filter(f => !categoryFilter || (f.category || "").toLowerCase() === categoryFilter.toLowerCase()).length === 0 ? (
                      <tr><td colSpan={6} style={{ textAlign: 'center', padding: 20 }}>No findings recorded.</td></tr>
                    ) : findings.filter(f => !categoryFilter || (f.category || "").toLowerCase() === categoryFilter.toLowerCase()).map(f => (
                      <tr key={f.id} style={s.tr}>
                        <td style={{...s.td, fontWeight: 'bold'}}>{f.clause}</td>
                        <td style={{...s.td, fontSize: 11}}>
                           {f.clause_title && <div style={{ fontWeight: 800, color: '#1e3a8a', marginBottom: 4 }}>{f.clause_title}</div>}
                           {f.description && <div style={{ color: '#64748b', marginBottom: 8 }}><ExpandableText text={f.description} wordLimit={20}/></div>}
                        </td>
                        <td style={{...s.td, fontSize: 11}}>
                           {(f.category === "Nonconformity" || f.category === "Non-conformance") && f.area && (
                             <div style={{ marginBottom: 10 }}>
                                <div style={{ fontSize: 9, fontWeight: 800, color: '#1e3a8a', textTransform: 'uppercase', marginBottom: 2 }}>Area / Location:</div>
                                <div style={{ fontWeight: 700, color: '#1e3a8a', fontSize: 12 }}>
                                   📍 {f.area}
                                </div>
                             </div>
                           )}

                           {(f.category === "Nonconformity" || f.category === "Non-conformance") && f.requirements && (
                             <div style={{ marginBottom: 10 }}>
                                <div style={{ fontSize: 9, fontWeight: 800, color: '#1e3a8a', textTransform: 'uppercase', marginBottom: 2 }}>Requirement / Ref:</div>
                                <div style={{ padding: '6px 10px', background: '#eff6ff', borderRadius: 8, fontSize: 11, borderLeft: '3px solid #3b82f6', color: '#1e3a8a' }}>
                                   {f.requirements}
                                </div>
                             </div>
                           )}

                           <div style={{ fontSize: 9, fontWeight: 800, color: '#64748b', textTransform: 'uppercase', marginBottom: 2 }}>Findings Description:</div>
                           <ExpandableText text={f.finding_desc} wordLimit={20}/>
                           
                           {f.attachments && f.attachments.length > 0 && (
                             <div style={{ marginTop: 12 }}>
                                <div style={{ fontSize: 9, fontWeight: 800, color: '#64748b', textTransform: 'uppercase', marginBottom: 4 }}>Auditor Attachments:</div>
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                                   {f.attachments.map((att, idx) => (
                                     <div key={idx} style={{ background: '#f8fafc', border: '1px solid #cbd5e1', padding: '2px 6px', borderRadius: 4, display: 'flex', alignItems: 'center', gap: 4, fontSize: 9 }}>
                                        <span style={{ color: '#475569' }}>📎 {att.name.slice(0, 15)}...</span>
                                        <button type="button" onClick={() => viewBase64(att.data)} style={{ background: 'none', border: 'none', color: '#2563eb', cursor: 'pointer', textDecoration: 'underline', padding: 0, fontSize: 9 }}>View</button>
                                     </div>
                                   ))}
                                </div>
                             </div>
                           )}
                        </td>
                        <td style={s.td}><CatBadge cat={f.category} /></td>
                        <td style={s.td}>{f.targetDate || "—"}</td>
                        <td style={s.td}>{f.riskLevel || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
          ) : (
             // NEW MODULE 5 VIEW for Internal and HQ Project
             <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
               {Object.keys(grouped).length === 0 ? (
                 <div style={s.emptyBox}>No relevant checklist clauses found for your department.</div>
               ) : Object.keys(grouped).sort().map(dept => {
                   const ds = deptStatus[dept] || {};
                   const isDeptSubmitted = !!ds.submitted;
                   const isDeptAccepted = ds.auditorDecision === 'Accepted';
                   const isDeptRejected = ds.auditorDecision === 'Rejected';

                   return (
                     <div key={dept} style={{ border: '1px solid #e2e8f0', borderRadius: 12, overflow: 'hidden', background: '#fff' }}>
                       <div style={{ 
                          background: isDeptAccepted ? '#f0fdf4' : (isDeptRejected ? '#fef2f2' : 'linear-gradient(90deg, #f1f5f9 0%, #fff 100%)'), 
                          padding: '12px 20px', 
                          borderBottom: '1px solid #e2e8f0', 
                          display: 'flex', 
                          justifyContent: 'space-between',
                          alignItems: 'center' 
                       }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                             <div style={{ background: '#1e3a8a', padding: 6, borderRadius: 6, display: 'flex' }}>
                                <ClipboardList size={14} color="#fff" />
                             </div>
                             <span style={{ fontWeight: 800, color: '#1e3a8a', fontSize: 14, letterSpacing: '0.025em' }}>{dept.toUpperCase()}</span>
                             {isInternalProject && (
                               <span style={{ 
                                 fontSize: 10, 
                                 fontWeight: 800, 
                                 padding: '2px 8px', 
                                 borderRadius: 4, 
                                 marginLeft: 8,
                                 background: isDeptAccepted ? '#16a34a' : (isDeptRejected ? '#dc2626' : (isDeptSubmitted ? '#3b82f6' : '#94a3b8')),
                                 color: '#fff'
                               }}>
                                 {isDeptAccepted ? "ACCEPTED" : (isDeptRejected ? "REJECTED" : (isDeptSubmitted ? "SUBMITTED" : "PENDING RESPONSE"))}
                               </span>
                             )}
                          </div>
                          <span style={{ fontSize: 11, fontWeight: 700, color: '#64748b', background: '#fff', padding: '2px 10px', borderRadius: 20, border: '1px solid #e2e8f0' }}>
                             {grouped[dept].length} Clauses
                          </span>
                       </div>
                       <table style={s.table}>
                         <thead>
                           <tr style={s.thRow}>
                             <th style={{...s.th, width: "8%"}}>Clause</th>
                             <th style={{...s.th, width: "25%"}}>Description</th>
                             <th style={{...s.th, width: "40%"}}>Findings</th>
                             <th style={{...s.th, width: "12%"}}>Category</th>
                             <th style={{...s.th, width: "8%"}}>Target Date</th>
                             <th style={{...s.th, width: "7%"}}>Risk</th>
                           </tr>
                         </thead>
                         <tbody>
                           {grouped[dept].map(r => (
                             <tr key={r.id} style={s.tr}>
                                <td style={{...s.td, fontWeight: 'bold'}}>{r.clause}</td>
                                <td style={{...s.td, fontSize: 11}}>
                                   {r.clause_title && <div style={{ fontWeight: 800, color: '#1e3a8a', marginBottom: 4 }}>{r.clause_title}</div>}
                                   {r.description && <div style={{ color: '#64748b', marginBottom: 8 }}><ExpandableText text={r.description} wordLimit={15} /></div>}
                                </td>
                                <td style={{...s.td, fontSize: 11}}>
                                   {(r.finding === "Nonconformity" || r.category === "Nonconformity") && r.area && (
                                     <div style={{ marginBottom: 10 }}>
                                        <div style={{ fontSize: 9, fontWeight: 800, color: '#1e3a8a', textTransform: 'uppercase', marginBottom: 2 }}>Area / Location:</div>
                                        <div style={{ fontWeight: 700, color: '#1e3a8a', fontSize: 12 }}>
                                           📍 {r.area}
                                        </div>
                                     </div>
                                   )}

                                   {(r.finding === "Nonconformity" || r.category === "Nonconformity") && r.requirements && (
                                     <div style={{ marginBottom: 10 }}>
                                        <div style={{ fontSize: 9, fontWeight: 800, color: '#1e3a8a', textTransform: 'uppercase', marginBottom: 2 }}>Requirement / Ref:</div>
                                        <div style={{ padding: '6px 10px', background: '#eff6ff', borderRadius: 8, fontSize: 11, borderLeft: '3px solid #3b82f6', color: '#1e3a8a' }}>
                                           {r.requirements}
                                        </div>
                                     </div>
                                   )}

                                   <div style={{ fontSize: 9, fontWeight: 800, color: '#64748b', textTransform: 'uppercase', marginBottom: 2 }}>Findings Description:</div>
                                   {r.finding_desc ? <ExpandableText text={r.finding_desc} wordLimit={20} /> : <span style={{ fontStyle: 'italic', color: '#94a3b8' }}>No findings recorded</span>}
                                   
                                   {r.attachments && r.attachments.length > 0 && (
                                     <div style={{ marginTop: 12 }}>
                                        <div style={{ fontSize: 9, fontWeight: 800, color: '#64748b', textTransform: 'uppercase', marginBottom: 4 }}>Auditor Attachments:</div>
                                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                                           {r.attachments.map((att, idx) => (
                                             <div key={idx} style={{ background: '#f8fafc', border: '1px solid #cbd5e1', padding: '2px 6px', borderRadius: 4, display: 'flex', alignItems: 'center', gap: 4, fontSize: 9 }}>
                                                <span style={{ color: '#475569' }}>📎 {att.name.slice(0, 15)}...</span>
                                                <button type="button" onClick={() => viewBase64(att.data)} style={{ background: 'none', border: 'none', color: '#2563eb', cursor: 'pointer', textDecoration: 'underline', padding: 0, fontSize: 9 }}>View</button>
                                             </div>
                                           ))}
                                        </div>
                                     </div>
                                   )}
                                </td>
                                <td style={s.td}><CatBadge cat={r.category} /></td>
                                <td style={s.td}>{r.targetDate || "—"}</td>
                                <td style={s.td}>{r.riskLevel || "—"}</td>
                             </tr>
                           ))}
                         </tbody>
                       </table>

                       {/* PER-DEPARTMENT AUDITOR CONTROLS (Internal Project Only) */}
                       {isInternalProject && currentUserRole === 'auditor' && isDeptSubmitted && !isDeptAccepted && !isDeptRejected && (
                         <div style={{ padding: '15px 20px', background: '#f8fafc', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
                            <span style={{ fontSize: 12, fontWeight: 600, color: '#475569', marginRight: 'auto', alignSelf: 'center' }}>
                              Auditee response received for this department. Review and decide:
                            </span>
                            <button 
                              style={{ ...s.submitBtn, background: '#dc2626', padding: '6px 16px', fontSize: 12 }}
                              onClick={async () => {
                                if (!window.confirm(`Reject response for ${dept}?`)) return;
                                const newDeptStatus = { ...deptStatus, [dept]: { ...ds, auditorDecision: 'Rejected' } };
                                const newEd = { ...ed, deptStatus: newDeptStatus };
                                await API.patch(`/audit/slots/${selectedAudit.id}/`, { execution_data: newEd }, { headers: { Authorization: `Token ${localStorage.getItem("token")}` } });
                                setSelectedAudit({ ...selectedAudit, execution_data: newEd });
                              }}
                            >
                              Reject Dept
                            </button>
                            <button 
                              style={{ ...s.submitBtn, background: '#16a34a', padding: '6px 16px', fontSize: 12 }}
                              onClick={async () => {
                                if (!window.confirm(`Accept response for ${dept}?`)) return;
                                const newDeptStatus = { ...deptStatus, [dept]: { ...ds, auditorDecision: 'Accepted' } };
                                const newEd = { ...ed, deptStatus: newDeptStatus };
                                await API.patch(`/audit/slots/${selectedAudit.id}/`, { execution_data: newEd }, { headers: { Authorization: `Token ${localStorage.getItem("token")}` } });
                                setSelectedAudit({ ...selectedAudit, execution_data: newEd });
                              }}
                            >
                              Accept Dept
                            </button>
                         </div>
                       )}
                       {isInternalProject && (isDeptAccepted || isDeptRejected) && (
                         <div style={{ padding: '10px 20px', background: isDeptAccepted ? '#f0fdf4' : '#fef2f2', borderTop: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', gap: 8 }}>
                            {isDeptAccepted ? <UserCheck size={14} color="#16a34a" /> : <AlertTriangle size={14} color="#dc2626" />}
                            <span style={{ fontSize: 11, fontWeight: 700, color: isDeptAccepted ? '#166534' : '#991b1b' }}>
                              Auditor {isDeptAccepted ? "ACCEPTED" : "REJECTED"} this department's response.
                            </span>
                            {currentUserRole === 'auditor' && (
                               <button 
                                 style={{ marginLeft: 'auto', background: 'none', border: 'none', color: '#6366f1', fontSize: 11, fontWeight: 700, cursor: 'pointer', textDecoration: 'underline' }}
                                 onClick={async () => {
                                    const newDeptStatus = { ...deptStatus, [dept]: { ...ds, auditorDecision: null } };
                                    const newEd = { ...ed, deptStatus: newDeptStatus };
                                    await API.patch(`/audit/slots/${selectedAudit.id}/`, { execution_data: newEd }, { headers: { Authorization: `Token ${localStorage.getItem("token")}` } });
                                    setSelectedAudit({ ...selectedAudit, execution_data: newEd });
                                 }}
                               >
                                 Reset Decision
                               </button>
                            )}
                         </div>
                       )}
                     </div>
                   );
                 })}
               </div>
            )}
            </>
          )}

          {currentUserRole === 'auditor' && !selectedAudit.execution_data?.sentToAuditeeModule5 && (
            <div style={{ marginTop: 32, textAlign: 'center', padding: 30, background: '#f0fdf4', borderRadius: 16, border: '1px dashed #16a34a' }}>
               <button 
                  style={{ 
                    ...s.submitBtn, 
                    background: 'linear-gradient(135deg, #059669 0%, #10b981 100%)',
                    padding: '14px 32px',
                    boxShadow: '0 4px 12px rgba(5, 150, 105, 0.2)',
                    fontSize: 15
                  }} 
                  onClick={async () => {
                    if (!window.confirm("Are you sure you want to send the entire selected checklist to respective department auditees for response?")) return;
                    try {
                      const newEd = { ...selectedAudit.execution_data, sentToAuditeeModule5: true };
                      const res = await API.patch(`/audit/slots/${selectedAudit.id}/`, { 
                        execution_data: newEd,
                        status: 'waiting_for_auditee'
                      }, {
                        headers: { Authorization: `Token ${localStorage.getItem("token")}` }
                      });
                      setSelectedAudit(res.data);
                      if (onRefresh) onRefresh();
                      alert("✅ Checklist successfully distributed to respective department auditees.");
                    } catch (err) {
                      alert("Failed to send checklist.");
                    }
                  }}
               >
                 Send Selected Checklist to Auditees <ChevronRight size={18} />
               </button>
            </div>
          )}


          {currentUserRole === 'auditor' && (selectedAudit.execution_data?.sentToAuditee || selectedAudit.execution_data?.sentToAuditeeModule5) && (
            <div style={{ marginTop: 24, padding: '20px 25px', background: selectedAudit.execution_data?.auditeeSubmitted ? '#f0fdf4' : (selectedAudit.execution_data?.requiresRevision ? '#fef2f2' : '#fffbeb'), borderRadius: 12, border: `1px solid ${selectedAudit.execution_data?.auditeeSubmitted ? '#16a34a' : (selectedAudit.execution_data?.requiresRevision ? '#dc2626' : '#d97706')}` }}>
                {selectedAudit.execution_data?.auditeeSubmitted ? (
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                     <div>
                        <p style={{ color: '#166534', fontWeight: 800, margin: '0 0 4px 0', fontSize: 16 }}> Auditee Response Received</p>
                        <p style={{ color: '#166534', margin: 0, fontSize: 13, opacity: 0.8 }}>Verification required. Access the checklist to evaluate the proposed corrections and root causes.</p>
                     </div>
                     <button style={{ ...s.submitBtn, background: '#16a34a' }} onClick={() => setTrackStep(1)}>
                        Review Responses <ChevronRight size={18} />
                     </button>
                  </div>
                ) : (
                  selectedAudit.execution_data?.requiresRevision ? (
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                       <div>
                          <p style={{ color: '#991b1b', fontWeight: 800, margin: '0 0 4px 0', fontSize: 16 }}> Response Rejected</p>
                          <p style={{ color: '#991b1b', margin: 0, fontSize: 13, opacity: 0.8 }}>The auditee has been notified to revise their response based on your feedback.</p>
                       </div>
                       <button style={{ ...s.submitBtn, background: '#dc2626' }} onClick={() => setTrackStep(1)}>
                          View Details <ChevronRight size={18} />
                       </button>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                       <div>
                          <p style={{ color: '#d97706', fontWeight: 800, margin: '0 0 4px 0', fontSize: 16 }}>⏳ Waiting for Auditee Response</p>
                          <p style={{ color: '#b45309', margin: 0, fontSize: 13, opacity: 0.8 }}>The checklist has been distributed. You will be notified once the auditees submit their analysis.</p>
                       </div>
                       <div style={{ padding: '6px 12px', background: '#fffbeb', border: '1px solid #fde68a', color: '#d97706', borderRadius: 20, fontSize: 12, fontWeight: 700 }}>In Progress</div>
                    </div>
                  )
                )}
            </div>
          )}

          {currentUserRole === 'auditee' && (
            <div style={{ marginTop: 24, textAlign: 'right' }}>
               {selectedAudit.execution_data?.reviewerDecision === 'Accepted' && (
                  <div style={{ background: '#f0fdf4', padding: 20, borderRadius: 12, border: '1px solid #16a34a', marginBottom: 20, textAlign: 'left', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                     <div>
                        <p style={{ color: '#166534', fontWeight: 800, margin: '0 0 5px 0' }}>✨ Audit Workflow Completed</p>
                        <p style={{ color: '#166534', margin: 0, fontSize: 13, opacity: 0.8 }}>Your response has been formally accepted and verified by the HQ Quality Manager.</p>
                     </div>
                     <div style={{ padding: '6px 12px', background: '#16a34a', color: '#fff', borderRadius: 20, fontSize: 12, fontWeight: 700 }}>Accepted by HQ</div>
                  </div>
               )}
               {selectedAudit.execution_data?.requiresRevision && !isSubmitted && (
                  <div style={{ background: '#fef2f2', padding: 15, borderRadius: 8, border: '1px solid #fecaca', marginBottom: 15, textAlign: 'left' }}>
                     <p style={{ color: '#991b1b', fontWeight: 700, margin: '0 0 5px 0' }}> Revision Required</p>
                     <p style={{ color: '#7f1d1d', margin: 0, fontSize: 13 }}>Your response was rejected by the Auditor ({selectedAudit.execution_data?.lastAuditorFailure}). Please check the "Refusal Comments" in the checklist, modify your response, and re-submit.</p>
                  </div>
               )}
               <button 
                  style={{ ...s.submitBtn, background: selectedAudit.execution_data?.reviewerDecision === 'Accepted' ? '#16a34a' : (isSubmitted ? '#64748b' : (selectedAudit.execution_data?.requiresRevision ? '#dc2626' : '#166534')) }} 
                  onClick={() => setTrackStep(1)}
               >
                  {selectedAudit.execution_data?.reviewerDecision === 'Accepted' ? "View Final Full Checklist" : (isSubmitted ? "View Submitted Response" : (selectedAudit.execution_data?.requiresRevision ? (isCoordinator ? "View Rejected Response" : "View & Edit Rejected Response") : (isCoordinator ? "View Response Updates" : "Response Checklist")))} <ChevronRight size={18} />
               </button>
            </div>
          )}

          {currentUserRole === 'reviewer' && (
            <div style={{ marginTop: 24, textAlign: 'right' }}>
               {selectedAudit.execution_data?.sentToReviewer || selectedAudit.execution_data?.reviewerDecision === 'Accepted' ? (
                 <>
                   <div style={{ background: '#eff6ff', padding: 15, borderRadius: 8, border: '1px solid #bfdbfe', marginBottom: 15, textAlign: 'left' }}>
                      <p style={{ color: '#1e40af', fontWeight: 700, margin: '0 0 5px 0' }}> HQ Quality Management Review</p>
                      <p style={{ color: '#1e3a8a', margin: 0, fontSize: 13 }}>
                        {selectedAudit.execution_data?.reviewerDecision === 'Accepted' 
                          ? "Formal review completed. Access the checklist below to view the final signed-off responses."
                          : "You are reviewing the verified NC report. Access the checklist below to provide final approval or reject for Auditor correction."}
                      </p>
                   </div>
                   <button style={{ ...s.submitBtn, background: '#1e40af' }} onClick={() => setTrackStep(1)}>
                      {selectedAudit.execution_data?.reviewerDecision === 'Accepted' ? "View Final Full Checklist" : "View Checklist for Review"} <ChevronRight size={18} />
                   </button>
                 </>
               ) : (
                 <div style={{ background: '#f8fafc', padding: 25, borderRadius: 12, border: '1px dotted #cbd5e1', textAlign: 'center' }}>
                    <p style={{ color: '#64748b', fontWeight: 700, margin: 0 }}> Waiting for Auditor to verify findings and send for formal HQ review.</p>
                 </div>
               )}
            </div>
          )}

          {currentUserRole === 'auditor' && auditorDecision === 'Accepted' && (
            <div style={{ marginTop: 24, padding: 25, background: selectedAudit.execution_data?.reviewerDecision === 'Accepted' ? '#f0fdf4' : (selectedAudit.execution_data?.sentToReviewer ? '#f0fdf4' : (selectedAudit.execution_data?.requiresReviewerRevision ? '#fef2f2' : '#f8fafc')), borderRadius: 12, border: selectedAudit.execution_data?.reviewerDecision === 'Accepted' ? '1px solid #16a34a' : (selectedAudit.execution_data?.sentToReviewer ? '1px solid #16a34a' : (selectedAudit.execution_data?.requiresReviewerRevision ? '1px solid #dc2626' : '1px dotted #1e40af')) }}>
               {selectedAudit.execution_data?.reviewerDecision === 'Accepted' ? (
                 <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                        <p style={{ color: '#166534', fontWeight: 800, margin: '0 0 5px 0' }}> Final Report Accepted by HQ Manager</p>
                        <p style={{ color: '#64748b', margin: 0, fontSize: 13 }}>The corporate review is complete. All participants can now download the final signed NC report.</p>
                    </div>
                    <button style={{ ...s.submitBtn, background: '#16a34a' }} onClick={() => setTrackStep(1)}>
                       View Final Full Checklist <ChevronRight size={18} />
                    </button>
                 </div>
               ) : selectedAudit.execution_data?.sentToReviewer ? (
                 <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <p style={{ color: '#166534', fontWeight: 800, margin: 0 }}> Report is with QA Manager for final review.</p>
                    <div style={{ padding: '6px 12px', background: '#16a34a', color: '#fff', borderRadius: 20, fontSize: 12, fontWeight: 700 }}>Under Review</div>
                 </div>
               ) : (
                 <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                       <p style={{ color: selectedAudit.execution_data?.requiresReviewerRevision ? '#991b1b' : '#1e40af', fontWeight: 800, margin: '0 0 5px 0' }}>
                          {selectedAudit.execution_data?.requiresReviewerRevision ? " QA Manager Rejected the Report" : "✅ Findings Verified & Accepted"}
                       </p>
                       <p style={{ color: '#64748b', margin: 0, fontSize: 13 }}>
                          {selectedAudit.execution_data?.requiresReviewerRevision 
                            ? `HQ feedback: ${selectedAudit.execution_data?.lastReviewerFailure} requested changes. Please revise and re-submit.` 
                            : "Findings are formally accepted. Send to QA Manager for final sign-off."}
                       </p>
                    </div>
                    <button style={{ ...s.submitBtn, background: selectedAudit.execution_data?.requiresReviewerRevision ? '#dc2626' : '#1e40af' }} onClick={handleSendToReviewer}>
                       {selectedAudit.execution_data?.requiresReviewerRevision ? "Re-submit to Reviewer" : "Send to HQ Manager for Review"} <ChevronRight size={18} />
                    </button>
                 </div>
               )}
            </div>
          )}
        </div>
      )}

      {(trackStep === 1) && (currentUserRole === 'auditee' || (currentUserRole === 'reviewer' && (selectedAudit.execution_data?.sentToReviewer || selectedAudit.execution_data?.reviewerDecision === 'Accepted')) || (currentUserRole === 'auditor' && (selectedAudit.execution_data?.auditeeSubmitted || selectedAudit.execution_data?.requiresRevision))) && (
        <div style={s.card}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 15 }}>
              <button onClick={() => { setTrackStep(0); setIsEditing(false); }} style={{ ...s.backBtnSmall, marginBottom: 0 }}>
                <ArrowLeft size={16} /> Back
              </button>
              <div>
                <h3 style={s.cardTitle}> {selectedAudit.execution_data?.requiresRevision && !isSubmitted ? "Reject Response Review" : "Response Checklist"}</h3>
                <p style={s.cardDesc}>
                  {currentUserRole === 'auditor' 
                    ? "Reviewing the submitted auditee responses and digital signatures. This view is read-only." 
                    : (currentUserRole === 'reviewer' ? "QA Manager Review: Evaluate the findings and responses for compliance." : (isSubmitted ? "Your response has been submitted and is now read-only." : (selectedAudit.execution_data?.requiresRevision ? (isCoordinator ? "Reviewing refusal comments. This view is read-only for Coordinators." : "Review the refusal comments below and click 'Edit' to revise.") : (isCoordinator ? "Viewing departmental updates. Response capability restricted to HOD." : "Provide technical analysis and correction plans. Read-only for Compliance and OFIs."))))}
                </p>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 15 }}>
              {currentUserRole === 'auditee' && !isCoordinator && selectedAudit.execution_data?.requiresRevision && !isSubmitted && !isEditing && (
                <button 
                  onClick={() => setIsEditing(true)}
                  style={{ ...s.submitBtn, background: '#dc2626', gap: 6 }}
                >
                  <Briefcase size={16} /> Edit Response
                </button>
              )}
              <select style={{...s.ti, width: 220, padding: 8}} value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)}>
                 <option value="">All Findings</option>
                 <option value="Nonconformity">Nonconformity</option>
                 <option value="Observation">Observation</option>
                 <option value="Opportunities for Improvement">Opportunities for Improvement</option>
                 <option value="Compliance">Compliance</option>
              </select>
            </div>
          </div>
          
          <div style={{ overflowX: 'auto', border: `1px solid ${isSubmitted ? '#64748b' : '#16a34a'}`, borderRadius: 12 }}>
            <table style={{ ...s.table, minWidth: 1600}}>
              <thead>
                <tr style={{...s.thRow, background: isSubmitted ? '#f8fafc' : '#f0fdf4'}}>
                  <th style={{...s.th, minWidth: 60}}>Clause No.</th>
                  <th style={{...s.th, minWidth: 150}}>Clause Description</th>
                  <th style={{...s.th, minWidth: 150}}>Findings Description</th>
                  <th style={{...s.th, minWidth: 120}}>Finding</th>
                  <th style={{...s.th, minWidth: 100}}>Target Date</th>
                  <th style={{...s.th, minWidth: 100}}>Risk Level</th>
                  <th style={{...s.th, background: isSubmitted ? '#f1f5f9' : '#dcfce7', color: isSubmitted ? '#475569' : '#166534', minWidth: 150}}>Correction</th>
                  <th style={{...s.th, background: isSubmitted ? '#f1f5f9' : '#dcfce7', color: isSubmitted ? '#475569' : '#166534', minWidth: 150}}>Root Cause of Nonconformity</th>
                  <th style={{...s.th, background: isSubmitted ? '#f1f5f9' : '#dcfce7', color: isSubmitted ? '#475569' : '#166534', minWidth: 150}}>Corrective Action</th>
                  <th style={{...s.th, background: isSubmitted ? '#f1f5f9' : '#dcfce7', color: isSubmitted ? '#475569' : '#166534', minWidth: 150}}>Objective Evidence Reference</th>
                  {(pendingDecision || selectedAudit.execution_data?.requiresRevision) && (
                    <th style={{...s.th, background: '#eff6ff', color: '#1e40af', minWidth: 180}}>
                      {(pendingDecision === 'Rejected' || selectedAudit.execution_data?.requiresRevision) ? 'Refusal Comment' : 'Effectiveness of Corrective Action / Verification'}
                    </th>
                  )}
                  {(pendingReviewerDecision === 'Rejected' || selectedAudit.execution_data?.requiresReviewerRevision) && (
                    <th style={{...s.th, background: '#fef2f2', color: '#991b1b', minWidth: 180}}>Reviewer Refusal Comments</th>
                  )}
                </tr>
              </thead>
              <tbody>
                {findings.filter(f => !categoryFilter || (f.category || "").toLowerCase() === categoryFilter.toLowerCase()).length === 0 ? (
                  <tr><td colSpan={(pendingDecision || selectedAudit.execution_data?.requiresRevision) ? ((pendingReviewerDecision === 'Rejected' || selectedAudit.execution_data?.requiresReviewerRevision) ? 12 : 11) : 10} style={{ textAlign: 'center', padding: 20 }}>No findings recorded.</td></tr>
                ) : findings.filter(f => !categoryFilter || (f.category || "").toLowerCase() === categoryFilter.toLowerCase()).map(f => {
                   const catStr = (f.category || "").toLowerCase();
                   
                   // CRITICAL: Updated isEditable to require isEditing if in revision mode
                   const canActuallyEdit = selectedAudit.execution_data?.requiresRevision ? isEditing : !isSubmitted;
                   
                   const isNC = catStr.includes("nonconformity") || catStr === "nc";
                   const isOB = catStr.includes("observation") || catStr === "ob";
                   
                   const isEditable = canActuallyEdit && currentUserRole === 'auditee' && (isNC || isOB) && !isCoordinator;
                   
                   // Specific field blocking based on category as requested
                   const canEditCorrection = isEditable && (isNC || isOB);
                   const canEditRootCause = isEditable && isNC;
                   const canEditCorrectiveAction = isEditable && isNC;
                   const canEditEvidence = isEditable && (isNC || isOB);

                   // Auditor can only edit if auditee has active submission and no decision is made yet
                   const canAuditorEdit = !!selectedAudit.execution_data?.auditeeSubmitted && !auditorDecision;
                   
                   const isAuditorEditable = canAuditorEdit && currentUserRole === 'auditor' && (isNC || isOB);
                   const isReviewerEditable = !reviewerDecision && currentUserRole === 'reviewer' && (isNC || isOB);
                                      
                   return (
                     <tr key={f.id} style={s.tr}>
                       <td style={{...s.td, fontWeight: 'bold'}}>{f.clause}</td>
                       <td style={{...s.td, fontSize: 11}}>
                           {f.clause_title && <div style={{ fontWeight: 800, color: '#1e3a8a', marginBottom: 4 }}>{f.clause_title}</div>}
                           {f.description && <div style={{ color: '#64748b', marginBottom: 8 }}><ExpandableText text={f.description} wordLimit={15}/></div>}
                           {(f.category === "Nonconformity" || f.category === "Non-conformance") && f.requirements && (
                             <div style={{ marginTop: 10 }}>
                                <div style={{ fontSize: 9, fontWeight: 800, color: '#1e3a8a', textTransform: 'uppercase', marginBottom: 2 }}>Requirement / Ref:</div>
                                <div style={{ padding: '6px 10px', background: '#eff6ff', borderRadius: 8, fontSize: 11, borderLeft: '3px solid #3b82f6', color: '#1e3a8a' }}>
                                   {f.requirements}
                                </div>
                             </div>
                           )}
                        </td>
                        <td style={{...s.td, fontSize: 11}}>
                           {(f.category === "Nonconformity" || f.category === "Non-conformance") && f.area && (
                             <div style={{ marginBottom: 10 }}>
                                <div style={{ fontSize: 9, fontWeight: 800, color: '#1e3a8a', textTransform: 'uppercase', marginBottom: 2 }}>Area / Location:</div>
                                <div style={{ fontWeight: 700, color: '#1e3a8a', fontSize: 12 }}>
                                   📍 {f.area}
                                </div>
                             </div>
                           )}
                           <div style={{ fontSize: 9, fontWeight: 800, color: '#64748b', textTransform: 'uppercase', marginBottom: 2 }}>Findings Description:</div>
                           <ExpandableText text={f.finding_desc} wordLimit={15}/>
                           
                           {f.attachments && f.attachments.length > 0 && (
                             <div style={{ marginTop: 12 }}>
                                <div style={{ fontSize: 9, fontWeight: 800, color: '#64748b', textTransform: 'uppercase', marginBottom: 4 }}>Auditor Attachments:</div>
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                                   {f.attachments.map((att, idx) => (
                                     <div key={idx} style={{ background: '#f8fafc', border: '1px solid #cbd5e1', padding: '2px 6px', borderRadius: 4, display: 'flex', alignItems: 'center', gap: 4, fontSize: 9 }}>
                                        <span style={{ color: '#475569' }}>📎 {att.name.slice(0, 15)}...</span>
                                        <button type="button" onClick={() => viewBase64(att.data)} style={{ background: 'none', border: 'none', color: '#2563eb', cursor: 'pointer', textDecoration: 'underline', padding: 0, fontSize: 9 }}>View</button>
                                     </div>
                                   ))}
                                </div>
                             </div>
                           )}
                        </td>
                       <td style={s.td}><CatBadge cat={f.category} /></td>
                       <td style={s.td}>{f.targetDate || "—"}</td>
                       <td style={s.td}>{f.riskLevel || "—"}</td>
                       <td style={s.td}>
                         <textarea 
                           style={{...s.tiAreaSmall, background: canEditCorrection ? '#fff' : '#f1f5f9'}} 
                           value={f.correction || ""} 
                           onChange={e => updateFinding(f.id, 'correction', e.target.value)} 
                           disabled={!canEditCorrection}
                         />
                       </td>
                       <td style={s.td}>
                         <textarea 
                           style={{...s.tiAreaSmall, background: canEditRootCause ? '#fff' : '#f1f5f9'}} 
                           value={f.rootCause || ""} 
                           onChange={e => updateFinding(f.id, 'rootCause', e.target.value)} 
                           disabled={!canEditRootCause}
                           placeholder={isOB ? "N/A for Observation" : ""}
                         />
                       </td>
                       <td style={s.td}>
                         <textarea 
                           style={{...s.tiAreaSmall, background: canEditCorrectiveAction ? '#fff' : '#f1f5f9'}} 
                           value={f.correctiveAction || ""} 
                           onChange={e => updateFinding(f.id, 'correctiveAction', e.target.value)} 
                           disabled={!canEditCorrectiveAction}
                           placeholder={isOB ? "N/A for Observation" : ""}
                         />
                       </td>
                       <td style={s.td}>
                         <textarea 
                           style={{...s.tiAreaSmall, background: canEditEvidence ? '#fff' : '#f1f5f9'}} 
                           value={f.objectiveEvidence || ""} 
                           onChange={e => updateFinding(f.id, 'objectiveEvidence', e.target.value)} 
                           disabled={!canEditEvidence}
                         />
                       </td>
                       {(pendingDecision || selectedAudit.execution_data?.requiresRevision) && (
                        <td style={s.td}>
                          <textarea 
                            style={{...s.tiAreaSmall, border: isAuditorEditable ? '1px solid #1e40af' : '1px solid #cbd5e1', background: isAuditorEditable ? '#fff' : '#f1f5f9'}} 
                            value={ (pendingDecision === 'Rejected' || selectedAudit.execution_data?.requiresRevision) ? (f.refusalComment || "") : (f.effectiveness || "")} 
                            onChange={e => updateFinding(f.id, (pendingDecision === 'Rejected' || selectedAudit.execution_data?.requiresRevision) ? 'refusalComment' : 'effectiveness', e.target.value)} 
                            disabled={!isAuditorEditable}
                            placeholder={isAuditorEditable ? ((pendingDecision === 'Rejected' || selectedAudit.execution_data?.requiresRevision) ? "Reason for refusal..." : "Type verification note...") : ""}
                          />
                        </td>
                       )}
                       {(pendingReviewerDecision === 'Rejected' || selectedAudit.execution_data?.requiresReviewerRevision) && (
                        <td style={s.td}>
                          <textarea 
                            style={{...s.tiAreaSmall, border: isReviewerEditable ? '1px solid #dc2626' : '1px solid #cbd5e1', background: isReviewerEditable ? '#fff' : '#fef2f2'}} 
                            value={f.reviewerRefusal || ""} 
                            onChange={e => updateFinding(f.id, 'reviewerRefusal', e.target.value)} 
                            disabled={!isReviewerEditable}
                            placeholder={isReviewerEditable ? "QA Reviewer refusal grounds..." : ""}
                          />
                        </td>
                       )}
                     </tr>
                   );
                })}
              </tbody>
            </table>
          </div>

          {/* AUDITEE SIGNATURE SECTION */}
          {currentUserRole === 'auditee' && !isCoordinator && (
            (() => {
               const deptKey = userDeptName ? (userDeptName.charAt(0).toUpperCase() + userDeptName.slice(1)) : "";
               const ds = deptStatus[deptKey] || {};
               const isThisDeptSubmitted = isInternalProject ? !!ds.submitted : isSubmitted;

               return (
                <div style={{ marginTop: 30, padding: 25, background: isThisDeptSubmitted ? '#f0fdf4' : '#f8fafc', borderRadius: 12, border: isThisDeptSubmitted ? '1px solid #16a34a' : '1px dotted #166534' }}>
                  <h4 style={{ margin: '0 0 15px 0', fontSize: 16, color: '#166534', fontWeight: 800 }}>{isThisDeptSubmitted ? "✅ Submission Record" : "Final Auditee Submission"}</h4>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 20 }}>
                    <div style={s.formField}>
                      <label style={s.formLabel}>Submitted by (Name) *</label>
                      <input 
                        type="text" 
                        style={s.ti} 
                        placeholder="Enter full name" 
                        value={submittedByName} 
                        onChange={e => setSubmittedByName(e.target.value)} 
                        readOnly={isThisDeptSubmitted}
                      />
                    </div>
                    <div style={s.formField}>
                      <label style={s.formLabel}>Signature Upload *</label>
                      {!signatureImg ? (
                        <input type="file" accept="image/*" onChange={handleSignatureUpload} style={s.ti} />
                      ) : (
                        <div style={{ position: 'relative', display: 'inline-block' }}>
                          <img src={signatureImg} alt="Signature" style={{ height: 50, border: '1px solid #cbd5e1', borderRadius: 4 }} />
                          {!isThisDeptSubmitted && (
                            <button 
                              onClick={removeSignature} 
                              style={{ position: 'absolute', top: -10, right: -10, background: '#ef4444', color: '#fff', border: 'none', borderRadius: '50%', width: 22, height: 22, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                            >✕</button>
                          )}
                        </div>
                      )}
                    </div>
                    <div style={s.formField}>
                      <label style={s.formLabel}>Date *</label>
                      <input type="date" value={submissionDate} readOnly style={{ ...s.ti, background: '#f1f5f9' }} />
                    </div>
                  </div>
                  {!isThisDeptSubmitted && (
                    <div style={{ marginTop: 20, textAlign: 'right', display: 'flex', justifyContent: 'flex-end', gap: 15 }}>
                      <button 
                        style={{ ...s.submitBtn, background: '#fff', color: '#16a34a', border: '1px solid #16a34a' }} 
                        onClick={saveProgress}
                      >
                        Save Draft Progress
                      </button>
                      <button style={{ ...s.submitBtn, background: '#16a34a' }} onClick={submitCompliance}>
                        Send Response to Auditor <ChevronRight size={18} />
                      </button>
                    </div>
                  )}
                </div>
               );
            })()
          )}

          {/* AUDITOR VERIFICATION & ACCEPTANCE SECTION (HQ ONLY - Internal uses per-dept controls) */}
          {currentUserRole === 'auditor' && !isInternalProject && (
            <div style={{ marginTop: 30, padding: 25, background: auditorDecision ? '#f0fdf4' : (pendingDecision ? '#eff6ff' : '#f8fafc'), borderRadius: 12, border: auditorDecision ? '1px solid #16a34a' : (pendingDecision ? '1px dotted #1e40af' : '1px solid #cbd5e1') }}>
              <h4 style={{ margin: '0 0 15px 0', fontSize: 16, color: '#1e40af', fontWeight: 800 }}>
                {auditorDecision ? ` Audit Findings ${auditorDecision}` : (pendingDecision ? `Auditor Response: ${pendingDecision}` : "Auditor Verification Decision")}
              </h4>
              
              {!selectedAudit?.execution_data?.auditeeSubmitted && selectedAudit?.execution_data?.requiresRevision && (
                 <div style={{ textAlign: 'center', padding: '20px 0', background: '#fffbeb', borderRadius: 8, border: '1px solid #fde68a' }}>
                    <p style={{ color: '#92400e', fontWeight: 700, margin: 0 }}> Awaiting revised response from Auditee based on your refusal comments.</p>
                 </div>
              )}

              {selectedAudit?.execution_data?.auditeeSubmitted && !auditorDecision && !pendingDecision && (
                 <div style={{ textAlign: 'center', padding: '20px 0' }}>
                   <p style={{ color: '#64748b', marginBottom: 20 }}>Please evaluate the auditee's responses and select a decision to proceed.</p>
                   <div style={{ display: 'flex', justifyContent: 'center', gap: 20 }}>
                      <button style={{ ...s.submitBtn, background: '#dc2626', width: 180 }} onClick={() => handleAuditorDecision('Rejected')}>
                        Reject Response <AlertTriangle size={18} style={{ marginLeft: 8 }}/>
                      </button>
                      <button style={{ ...s.submitBtn, background: '#16a34a', width: 180 }} onClick={() => handleAuditorDecision('Accepted')}>
                        Accept Response <UserCheck size={18} style={{ marginLeft: 8 }}/>
                      </button>
                   </div>
                 </div>
              )}

              {pendingDecision && pendingDecision === 'Accepted' && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 20, marginBottom: 25 }}>
                  <div style={s.formField}>
                    <label style={s.formLabel}>Accepted by (Auditor Name) *</label>
                    <input 
                      type="text" 
                      style={s.ti} 
                      placeholder="Enter Auditor name" 
                      value={acceptedByName} 
                      onChange={e => setAcceptedByName(e.target.value)} 
                      readOnly={!!auditorDecision}
                    />
                  </div>
                  <div style={s.formField}>
                    <label style={s.formLabel}>Auditor Signature *</label>
                    {!auditorSignature ? (
                      <input type="file" accept="image/*" onChange={handleAuditorSignature} style={s.ti} />
                    ) : (
                      <div style={{ position: 'relative', display: 'inline-block' }}>
                        <img src={auditorSignature} alt="Auditor Signature" style={{ height: 50, border: '1px solid #cbd5e1', borderRadius: 4 }} />
                        {!auditorDecision && (
                          <button 
                            onClick={removeAuditorSignature} 
                            style={{ position: 'absolute', top: -10, right: -10, background: '#ef4444', color: '#fff', border: 'none', borderRadius: '50%', width: 22, height: 22, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                          >✕</button>
                        )}
                      </div>
                    )}
                  </div>
                  <div style={s.formField}>
                    <label style={s.formLabel}>Verification Date *</label>
                    <input type="date" value={submissionDate} readOnly style={{ ...s.ti, background: '#f1f5f9' }} />
                  </div>
                </div>
              )}

              {pendingDecision && pendingDecision === 'Rejected' && (
                 <div style={{ background: '#fef2f2', padding: 15, borderRadius: 8, border: '1px solid #fee2e2', marginBottom: 20 }}>
                    <p style={{ color: '#991b1b', margin: 0, fontSize: 13, fontWeight: 600 }}>⚠️ You have selected to REJECT the current response. Please provide specific "Refusal Comments" in the table above for each clause before finalization.</p>
                 </div>
              )}
              
              {!auditorDecision && pendingDecision && (
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 15 }}>
                  <button 
                    style={{ ...s.submitBtn, background: '#64748b' }} 
                    onClick={() => setPendingDecision(null)}
                  >
                    Change Decision
                  </button>
                  <button 
                    style={{ ...s.submitBtn, background: pendingDecision === 'Rejected' ? '#dc2626' : '#16a34a' }} 
                    onClick={commitAuditorDecision}
                  >
                    Finalize {pendingDecision}
                  </button>
                </div>
              )}

              {(() => {
                const relevantDepts = Object.keys(grouped);
                const allDeptsAccepted = relevantDepts.length > 0 && relevantDepts.every(d => (deptStatus[d] || {}).auditorDecision === 'Accepted');
                const isSent = !!selectedAudit.execution_data?.sentToReviewer;
                
                const showButton = isInternalProject ? (allDeptsAccepted && !isSent) : (auditorDecision === 'Accepted' && !isSent);

                if (showButton) {
                   return (
                    <div style={{ marginTop: 25, textAlign: 'right', borderTop: '1px solid #bbf7d0', paddingTop: 20 }}>
                       <p style={{ fontSize: 13, color: '#166534', fontWeight: 600, marginBottom: 12 }}>
                         {isInternalProject ? "All departmental responses have been accepted." : "You have accepted this response."} Send it for final QA Review.
                       </p>
                       <button style={{ ...s.submitBtn, background: '#1e3a8a' }} onClick={handleSendToReviewer}>
                         Send to QA Manager for Review <ChevronRight size={18} />
                       </button>
                    </div>
                   );
                }
                
                if (isSent) {
                   return (
                     <div style={{ marginTop: 25, textAlign: 'right', borderTop: '1px solid #bbf7d0', paddingTop: 20 }}>
                        <p style={{ fontSize: 13, color: '#166534', fontWeight: 700 }}>✅ Sent to HQ Manager for final Review.</p>
                     </div>
                   );
                }
                
                if (isInternalProject && relevantDepts.length > 0 && !allDeptsAccepted && !isSent) {
                   const pending = relevantDepts.filter(d => (deptStatus[d] || {}).auditorDecision !== 'Accepted');
                   return (
                     <div style={{ marginTop: 25, textAlign: 'right', borderTop: '1px solid #e2e8f0', paddingTop: 20 }}>
                        <p style={{ fontSize: 13, color: '#64748b', fontWeight: 600 }}>
                          Awaiting acceptance of all departments ({pending.join(", ")}) before final review submission.
                        </p>
                     </div>
                   );
                }

                return null;
              })()}
            </div>
          )}

          {/* REVIEWER VERIFICATION & ACCEPTANCE SECTION */}
          {currentUserRole === 'reviewer' && selectedAudit.execution_data?.sentToReviewer && (
            <div style={{ marginTop: 30, padding: 25, background: reviewerDecision ? '#f0fdf4' : (pendingReviewerDecision ? '#eff6ff' : '#f8fafc'), borderRadius: 12, border: reviewerDecision ? '1px solid #16a34a' : (pendingReviewerDecision ? '1px dotted #1e40af' : '1px solid #cbd5e1') }}>
              <h4 style={{ margin: '0 0 15px 0', fontSize: 16, color: '#1e40af', fontWeight: 800 }}>
                {reviewerDecision ? `✅ QA Review ${reviewerDecision}` : (pendingReviewerDecision ? `Review Decision: ${pendingReviewerDecision}` : "QA Manager Review Decision")}
              </h4>
              
              {!reviewerDecision && !pendingReviewerDecision && (
                 <div style={{ textAlign: 'center', padding: '20px 0' }}>
                   <p style={{ color: '#64748b', marginBottom: 20 }}>Review the audit findings and responses. Select HQ final decision.</p>
                   <div style={{ display: 'flex', justifyContent: 'center', gap: 20 }}>
                      <button style={{ ...s.submitBtn, background: '#dc2626', width: 180 }} onClick={() => setPendingReviewerDecision('Rejected')}>
                        Reject Review <AlertTriangle size={18} style={{ marginLeft: 8 }}/>
                      </button>
                      <button style={{ ...s.submitBtn, background: '#16a34a', width: 180 }} onClick={() => setPendingReviewerDecision('Accepted')}>
                        Accept Review <UserCheck size={18} style={{ marginLeft: 8 }}/>
                      </button>
                   </div>
                 </div>
              )}

              {pendingReviewerDecision && pendingReviewerDecision === 'Accepted' && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 20, marginBottom: 25 }}>
                  <div style={s.formField}>
                    <label style={s.formLabel}>Reviewed by (HQ Manager Name) *</label>
                    <input 
                      type="text" 
                      style={s.ti} 
                      placeholder="Enter Manager name" 
                      value={reviewedByName} 
                      onChange={e => setReviewedByName(e.target.value)} 
                      readOnly={!!reviewerDecision}
                    />
                  </div>
                  <div style={s.formField}>
                    <label style={s.formLabel}>HQ Digital Signature *</label>
                    {!reviewerSignature ? (
                      <input type="file" accept="image/*" onChange={handleReviewerSignature} style={s.ti} />
                    ) : (
                      <div style={{ position: 'relative', display: 'inline-block' }}>
                        <img src={reviewerSignature} alt="HQ Signature" style={{ height: 50, border: '1px solid #cbd5e1', borderRadius: 4 }} />
                        {!reviewerDecision && (
                          <button 
                            onClick={() => setReviewerSignature(null)} 
                            style={{ position: 'absolute', top: -10, right: -10, background: '#ef4444', color: '#fff', border: 'none', borderRadius: '50%', width: 22, height: 22, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                          >✕</button>
                        )}
                      </div>
                    )}
                  </div>
                  <div style={s.formField}>
                    <label style={s.formLabel}>Review Date *</label>
                    <input type="date" value={submissionDate} readOnly style={{ ...s.ti, background: '#f1f5f9' }} />
                  </div>
                </div>
              )}

              {pendingReviewerDecision && pendingReviewerDecision === 'Rejected' && (
                 <div style={{ background: '#fef2f2', padding: 15, borderRadius: 8, border: '1px solid #fee2e2', marginBottom: 20 }}>
                    <p style={{ color: '#991b1b', margin: 0, fontSize: 13, fontWeight: 600 }}>⚠️ You have rejected this review. Please provide HQ refusal comments in the checklist table above.</p>
                 </div>
              )}
              
              {!reviewerDecision && pendingReviewerDecision && (
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 15 }}>
                  <button 
                    style={{ ...s.submitBtn, background: '#64748b' }} 
                    onClick={() => setPendingReviewerDecision(null)}
                  >
                    Change Decision
                  </button>
                  <button 
                    style={{ ...s.submitBtn, background: pendingReviewerDecision === 'Rejected' ? '#dc2626' : '#16a34a' }} 
                    onClick={commitReviewerDecision}
                  >
                    Finalize Review & Notify Auditor
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Download buttons for all roles */}
      <div style={{ marginTop: 30, display: 'flex', justifyContent: 'center', gap: 20 }}>
         {((currentUserRole === 'auditor') || 
           (currentUserRole === 'auditee') || 
           (currentUserRole === 'reviewer' && (selectedAudit.execution_data?.sentToReviewer || selectedAudit.execution_data?.reviewerDecision === 'Accepted'))) && (
           <>
            <button onClick={() => downloadNCReport('hq')} style={{ ...s.submitBtn, background: '#dc2626', padding: '12px 24px', fontSize: 14 }}>
              <DownloadCloud size={18} style={{ marginRight: 8 }} />
              Download NC Report (HQ)
            </button>
            
            {/* Auditor/Reviewer can also see Internal format if preferred */}
            {(currentUserRole === 'auditor' || currentUserRole === 'reviewer') && (
              <button onClick={() => downloadNCReport('internal')} style={{ ...s.submitBtn, background: '#1e3a8a', padding: '12px 24px', fontSize: 14 }}>
                <DownloadCloud size={18} style={{ marginRight: 8 }} />
                Download Internal NC Report
              </button>
            )}
           </>
         )}
      </div>
    </div>

    {/* Hidden export container - optimized for html2canvas */}
    <div style={{ position: "fixed", left: "-10000px", top: 0, opacity: 0, pointerEvents: "none" }}>
      {/* HQ NC Report Target */}
      <div id="ncr-pdf-export">
          <NCRReportPreview 
            audit={{
              ...selectedAudit,
              auditor_names: Array.isArray(selectedAudit?.auditor) 
                ? selectedAudit.auditor.map(getFullName).join(" & ") 
                : getFullName(selectedAudit?.auditor)
            }} 
            findings={findings.filter(f => {
                const catStr = (f.category || "").toLowerCase();
                return catStr.includes("nonconformity") || catStr === "nc";
              })
              .map(f => ({
                ...f,
                submittedBy: f.submittedBy || getFullName(f.submittedByUserData),
                auditeeSignature: f.auditeeSignature || signatureImg,
                submissionDate: f.submissionDate || submissionDate,
                acceptedBy: f.acceptedBy || acceptedByName,
                auditorSignature: f.auditorSignature || auditorSignature,
                acceptanceDate: f.acceptanceDate || (auditorDecision ? new Date().toISOString().split('T')[0] : ""),
                verificationNote: f.decision === 'Rejected' ? (f.refusalComment || "") : (f.effectiveness || ""),
                decision: f.decision || auditorDecision,
                reviewedBy: f.reviewedBy || reviewedByName,
                reviewerSignature: f.reviewerSignature || reviewerSignature,
                reviewDate: f.reviewDate || (reviewerDecision ? new Date().toISOString().split('T')[0] : ""),
                reviewerDecision: f.reviewerDecision || reviewerDecision,
                reviewerRefusal: f.reviewerRefusal || "",
                photoAnnexure: f.attachments && f.attachments.length > 0 
                  ? f.attachments.map(att => ({ url: att.data, name: att.name })) 
                  : (f.photoAnnexure || [])
              }))
            } 
            isExportMode={true} 
         />
      </div>

      {/* Internal Report Target */}
      <div id="internal-pdf-export">
          <InternalReportPreview 
             audit={{
               ...selectedAudit,
               auditor_names: Array.isArray(selectedAudit?.auditor) 
                 ? selectedAudit.auditor.map(getFullName).join(" & ") 
                 : getFullName(selectedAudit?.auditor)
             }} 
             formData={{
                ...metaData,
                auditor_details: Array.isArray(selectedAudit?.auditor) 
                   ? selectedAudit.auditor.map(a => ({ name: a, designation: "Auditor", signature: auditorSignature })) 
                   : [{ name: selectedAudit?.auditor, designation: "Auditor", signature: auditorSignature }]
             }}
             auditorProfiles={auditorProfiles}
             isExportMode={true}
          />
      </div>
    </div>
    </>
  );
}

function CatBadge({ cat }) {
  const safeCat = (cat || "").toLowerCase();
  const isNC = safeCat.includes("nonconformity") || safeCat === "nc";
  const isOB = safeCat.includes("observation") || safeCat === "ob";
  const isOPP = safeCat.includes("opportunities");
  const isComp = safeCat.includes("compliance");

  let bg = "#f1f5f9", co = "#475569";
  if (isNC) { bg = "#fee2e2"; co = "#dc2626"; }
  else if (isOB) { bg = "#ffedd5"; co = "#b45309"; }
  else if (isComp) { bg = "#dcfce7"; co = "#16a34a"; }
  else if (isOPP) { bg = "#eff6ff"; co = "#1e40af"; }
  else if (safeCat) { bg = "#f1f5f9"; co = "#475569"; } // Fallback

  return (
    <span style={{
      fontSize: 11, fontWeight: 700, padding: "4px 10px", borderRadius: 20,
      background: bg, color: co, border: `1px solid ${co}20`,
      whiteSpace: "nowrap", display: "inline-block"
    }}>{cat || "—"}</span>
  );
}

const s = {
  listWrap: { display: "flex", flexDirection: "column", gap: 16 },
  auditCard: { background: "#fff", padding: "20px 24px", borderRadius: 12, border: "1px solid #e2e8f0", display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer" },
  iconWrap: { background: "#f0fdf4", width: 44, height: 44, borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center" },
  auditTitle: { margin: "0 0 4px", fontSize: 16, fontWeight: 800 },
  auditStatus: { fontSize: 11, fontWeight: 800, color: "#16a34a", background: "#dcfce7", padding: "2px 8px", borderRadius: 12 },
  // New Menu Styles
  pageTitle: { fontSize: 28, fontWeight: 800, color: "#1e293b", marginBottom: 6 },
  menuCard: { background: "#fff", borderRadius: 20, padding: "32px 24px", border: "1px solid #e2e8f0", cursor: "pointer", transition: "all 0.3s ease", display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", boxShadow: "0 10px 15px -3px rgba(0,0,0,0.1), 0 4px 6px -2px rgba(0,0,0,0.05)" },
  iconCircle: { width: 80, height: 80, borderRadius: "20px", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 20, boxShadow: "inset 0 2px 4px rgba(255,255,255,0.8)" },
  menuCardTitle: { fontSize: 20, fontWeight: 800, color: "#1e3a8a", margin: "0 0 12px" },
  menuCardDesc: { fontSize: 14, color: "#64748b", margin: "0 0 24px", lineHeight: 1.5, maxWidth: "250px" },
  arrowLink: { display: "flex", alignItems: "center", gap: 8, fontWeight: 700, fontSize: 14, textTransform: "uppercase" },
  backBtnSmall: { border: 'none', background: 'none', color: '#6366f1', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', marginBottom: 20 },
  card: { background: "#fff", borderRadius: 16, padding: "30px", border: "1px solid #e2e8f0", boxShadow: "0 4px 6px rgba(0,0,0,0.02)" },
  cardTitle: { fontSize: 18, fontWeight: 800, color: "#1e293b", margin: 0 },
  cardDesc: { color: "#64748b", fontSize: 13, marginTop: 4, marginBottom: 20 },
  table: { width: "100%", borderCollapse: "collapse" },
  th: { background: "#f8fafc", padding: "12px", textAlign: "left", fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: 'uppercase' },
  td: { padding: "12px", borderBottom: "1px solid #f1f5f9", fontSize: 13 },
  submitBtn: { background: '#1e3a8a', color: '#fff', border: 'none', borderRadius: 8, padding: '10px 24px', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 8 },
  ncrBox: { border: "1px solid #e2e8f0", borderRadius: 12, marginBottom: 20, overflow: 'hidden' },
  ncrBoxHeader: { background: "#f8fafc", padding: "10px 20px", borderBottom: "1px solid #e2e8f0", display: 'flex', justifyContent: 'space-between' },
  formField: { display: 'flex', flexDirection: 'column', gap: 6 },
  formLabel: { fontSize: 12, fontWeight: 700, color: '#1e3a8a' },
  ti: { padding: '10px', borderRadius: 8, border: '1px solid #cbd5e1', outline: 'none' },
  tiArea: { padding: '10px', borderRadius: 8, border: '1px solid #cbd5e1', outline: 'none', minHeight: 60, fontFamily: 'inherit' },
  tiAreaSmall: { padding: '8px', borderRadius: 6, border: '1px solid #cbd5e1', outline: 'none', minHeight: 120, width: '100%', boxSizing: 'border-box', fontSize: 11, fontFamily: 'inherit', resize: 'vertical' },
  tr: { borderBottom: '1px solid #e2e8f0' },
  metaBtn: { background: '#fff', border: '1px solid #e2e8f0', borderRadius: 10, padding: '10px 16px', fontWeight: 700, color: '#1e3a8a', cursor: 'pointer', fontSize: 13 },
  roleBtn: { border: 'none', padding: '6px 16px', borderRadius: 6, fontSize: 12, fontWeight: 700, cursor: 'pointer', transition: '0.2s' },
  notifBox: { background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 12, padding: "16px", fontSize: 13, color: "#64748b", marginTop: 20, textAlign: 'center', maxWidth: 400, margin: '20px auto' },
  overlay: { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 },
  modal: { background: '#fff', borderRadius: 12, width: '90%', overflow: 'hidden' },
  modalHeader: { background: '#1e3a8a', color: '#fff', padding: '12px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
  closeBtn: { background: 'none', border: 'none', color: '#fff', fontSize: 14, cursor: 'pointer' },
  modalSection: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 15, background: '#f8fafc', padding: 15, borderRadius: 12, border: '1px solid #e2e8f0' },
  modalItem: { display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, color: '#1e293b' },
  statBox: { flex: 1, padding: '16px 10px', borderRadius: 12, textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 4 },
  statVal: { fontSize: 22, fontWeight: 800 },
  statLbl: { fontSize: 9, fontWeight: 700, letterSpacing: '0.05em' }
};
