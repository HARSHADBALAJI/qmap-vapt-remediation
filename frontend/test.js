import React, { useState, useEffect, useMemo, useCallback } from "react";
import { useAudit } from "../../context/AuditContext";
import { 
  Calendar, CheckSquare, Users, FileText, ChevronRight, ArrowLeft, 
  Clock, MapPin, ClipboardCheck, AlertTriangle, Briefcase, UserCheck,
  ClipboardList, DownloadCloud, ArrowRight, ChevronLeft, Send, Search, CheckCircle2, XCircle, Paperclip,
  MapPinned, Info
} from "lucide-react";
import API from "../../api/axios";
import html2pdf from 'html2pdf.js';
import { hqFunctions } from "../../data/masterData";
import { getRoleByEmail } from "../../data/roleMapping";

/**
 * MODULE 5: NCR TRACKING & CLOSURE (Multi-Column Response Layout)
 */

const formatDate = (dateInput) => {
  if (!dateInput) return "—";
  try {
    // If it's already in DD-MM-YYYY format, return as is
    if (typeof dateInput === 'string' && /^\d{2}-\d{2}-\d{4}$/.test(dateInput)) return dateInput;
    
    const d = new Date(dateInput);
    if (isNaN(d.getTime())) return dateInput;
    
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}-${month}-${year}`;
  } catch (e) {
    return dateInput;
  }
};

const parseName = (str) => {
  if (!str || typeof str !== 'string') return str || "";
  // If it's "Full Name <email@ext.com>"
  if (str.includes("<")) return str.split("<")[0].trim();
  // If it's "Full Name (email@ext.com)"
  if (str.includes("(")) return str.split("(")[0].trim();
  // If it's just an email "first.last@ext.com"
  if (str.includes("@") && !str.includes(" ")) {
    const part = str.split("@")[0];
    return part.split(/[\._]/).map(s => s.charAt(0).toUpperCase() + s.slice(1)).join(" ");
  }
  return str;
};

const getAuditeeDisplayNames = (audit) => {
  if (!audit) return "—";
  const ed = audit.execution_data || {};
  const fromExec = ed.opening?.auditeeName || ed.opening_meeting?.auditeeName || ed.auditee_name;
  const fromParticipants = (ed.opening_meeting?.participants || [])
    .filter(p => p.role?.toLowerCase().includes("auditee"))
    .map(p => p.name)
    .filter(Boolean)
    .join(", ");
  
  const fromDetails = (audit.auditee_details || [])
    .map(a => a.full_name || a.name || a.username)
    .filter(Boolean)
    .join(", ");

  const rawArray = (audit.auditee || []).map(a => parseName(typeof a === 'string' ? a : (a.name || a.email)));
  const raw = Array.isArray(audit.auditee) ? rawArray.join(", ") : parseName(audit.auditee);

  return fromExec || fromParticipants || fromDetails || raw || "—";
};

const getAuditorDisplayNames = (audit) => {
  if (!audit) return "—";
  const ed = audit.execution_data || {};
  
  // 1. Try meeting participants
  const fromParticipants = (ed.opening_meeting?.participants || [])
    .filter(p => p.role?.toLowerCase().includes("auditor"))
    .map(p => p.name)
    .filter(Boolean)
    .join(" & ");

  // 2. Try explicit fields
  const fromOpening = ed.opening?.auditorName || ed.opening_meeting?.auditorName;
  const fromSlotNames = audit.auditor_name || audit.auditor_names || ed.auditor_name || ed.auditorNames;
  
  // 3. Try details objects
  const fromDetails = (audit.auditor_details || [])
    .map(a => a.full_name || a.name || a.username)
    .filter(Boolean)
    .join(" & ");

  // 4. Parse raw strings
  const rawArray = (audit.auditor || []).map(a => parseName(typeof a === 'string' ? a : (a.name || a.email)));
  const raw = Array.isArray(audit.auditor) ? rawArray.join(" & ") : parseName(audit.auditor);

  return fromParticipants || fromOpening || fromDetails || fromSlotNames || raw || "—";
};

export default function TrackingModule({ audits = [], loading = false, onRefresh }) {
  // ... existing state ...
  const { activeContext } = useAudit();
  const [selectedAudit, setSelectedAudit] = useState(null);
  const [statusTab, setStatusTab] = useState("All");
  const [subModule, setSubModule] = useState(null); 
  const [searchQuery, setSearchQuery] = useState("");
  const [isFetchingDetails, setIsFetchingDetails] = useState(false);
  
  const [findings, setFindings] = useState([]);
  const [submittedByName, setSubmittedByName] = useState("");
  const [signatureImg, setSignatureImg] = useState(null);
  const [submissionDate, setSubmissionDate] = useState(new Date().toISOString().split('T')[0]);
  const [auditorSignature, setAuditorSignature] = useState(null);
  const [acceptedByName, setAcceptedByName] = useState("");
  const [reviewerSignature, setReviewerSignature] = useState(null);
  const [reviewedByName, setReviewedByName] = useState("");
  const [evidencePhoto, setEvidencePhoto] = useState(null);
  const [auditorVerifyDate, setAuditorVerifyDate] = useState(new Date().toISOString().split('T')[0]);
  const [reviewerVerifyDate, setReviewerVerifyDate] = useState(new Date().toISOString().split('T')[0]);
  const [refusalComments, setRefusalComments] = useState("");
  const [auditorVerified, setAuditorVerified] = useState(false);
  const [auditorAction, setAuditorAction] = useState(null); // 'accept' or 'reject'
  const [reviewerAction, setReviewerAction] = useState(null); // 'accept' or 'reject'

  const [ncDownloadCount, setNcDownloadCount] = useState(1);

  const ed = selectedAudit?.execution_data || {};
  const deptStatus = ed.deptStatus || {};
  const isInternalAudit = selectedAudit?.audit_type === 'internal' && (selectedAudit?.unit_name || "").includes(' — ');
  const isHQProject = selectedAudit && !isInternalAudit && !hqFunctions.some(f => f.toLowerCase() === (selectedAudit?.unit_name || "").toLowerCase().trim());
  const isProjectView = isInternalAudit || isHQProject;

  const grouped = useMemo(() => {
    const g = {};
    findings.forEach(f => {
      const d = f.department || "General";
      if (!g[d]) g[d] = [];
      g[d].push(f);
    });
    return g;
  }, [findings]);

  const handleDownloadNCReport = (ncOnly) => {
    if (!ncOnly || ncOnly.length === 0) return alert("No NCs found to download.");
    
    const renderPage = (nc, pageNum, totalPages, isVeryLastPage) => {
      let mainImg = null;
      if (nc.attachments && nc.attachments.length > 0) {
        const at = nc.attachments[0];
        mainImg = typeof at === 'string' ? at : (at.url || at.file || at.data);
      }
      if (!mainImg) mainImg = evidencePhoto;

      return `
        <div style="width: 210mm; height: 296mm; padding: 5mm; box-sizing: border-box; background: #fff; overflow: hidden; ${!isVeryLastPage ? 'page-break-after: always;' : ''}">
          <div style="width: 100%; border: 2px solid #000; padding: 8px; box-sizing: border-box; position: relative; font-family: Arial, sans-serif;">
            
            <!-- HEADER -->
            <table style="width: 100%; border-collapse: collapse; border: 1.5px solid #000; margin-bottom: 8px;">
              <tr>
                <td style="width: 30%; padding: 8px; border: 1.5px solid #000; text-align: center; vertical-align: middle;">
                  <img src="https://upload.wikimedia.org/wikipedia/commons/e/e5/L%26T_Construction_Logo.png" style="height: 35px;" />
                  <div style="font-size: 8px; font-weight: bold; color: #1e3a8a; font-style: italic; margin-top: 3px;">Roads Bridges Formations</div>
                </td>
                <td style="width: 70%; padding: 0; border: 1.5px solid #000; vertical-align: top;">
                  <table style="width: 100%; border-collapse: collapse; font-size: 9px;">
                    <tr>
                      <td style="padding: 4px 6px; border-bottom: 1px solid #000; font-weight: bold; width: 30%; background: #f8fafc;">Document Title:</td>
                      <td style="padding: 4px 6px; border-bottom: 1px solid #000; font-weight: bold;">Nonconformity Report</td>
                    </tr>
                    <tr>
                      <td style="padding: 4px 6px; border-bottom: 1px solid #000; font-weight: bold; background: #f8fafc;">Document Number:</td>
                      <td style="padding: 4px 6px; border-bottom: 1px solid #000;">LT-TI-RBF-SBG-QMS-RPT-NC-${selectedAudit.unit_name.substring(0,3).toUpperCase()}-00${nc.clause.split('.')[0]}</td>
                    </tr>
                    <tr>
                      <td style="padding: 4px 6px; border-bottom: 1px solid #000; font-weight: bold; background: #f8fafc;">Department:</td>
                      <td style="padding: 4px 6px; border-bottom: 1px solid #000;">${selectedAudit.unit_name}</td>
                    </tr>
                    <tr>
                      <td style="padding: 4px 6px; font-weight: bold;">Date: ${formatDate(new Date())}</td>
                      <td style="padding: 4px 6px; text-align: right; font-weight: bold;">Page ${pageNum} of ${totalPages}</td>
                    </tr>
                  </table>
                </td>
              </tr>
            </table>

            ${pageNum === 1 ? `
              <!-- PAGE 1 CONTENT -->
              <table style="width: 100%; border-collapse: collapse; font-size: 10px; border: 1.5px solid #000; margin-bottom: 0;">
                <tr>
                  <td style="width: 25%; padding: 5px; border: 1px solid #000; font-weight: bold; background: #f1f5f9;">Project/Department</td>
                  <td style="width: 35%; padding: 5px; border: 1px solid #000;">${selectedAudit.unit_name}</td>
                  <td style="width: 15%; padding: 5px; border: 1px solid #000; font-weight: bold; background: #f1f5f9;">Audit Date</td>
                  <td style="width: 25%; padding: 5px; border: 1px solid #000;">${selectedAudit.month} ${selectedAudit.year}</td>
                </tr>
                <tr>
                  <td style="padding: 5px; border: 1px solid #000; font-weight: bold; background: #f1f5f9;">Auditor</td>
                  <td style="padding: 5px; border: 1px solid #000;">${Array.isArray(selectedAudit.auditor) ? selectedAudit.auditor.join(", ") : (selectedAudit.auditor || "—")}</td>
                  <td style="padding: 5px; border: 1px solid #000; font-weight: bold; background: #f1f5f9;">Auditee</td>
                  <td style="padding: 5px; border: 1px solid #000;">${Array.isArray(selectedAudit.auditee) ? selectedAudit.auditee.join(", ") : (selectedAudit.auditee || "—")}</td>
                </tr>
              </table>

              <table style="width: 100%; border-collapse: collapse; font-size: 10px; border: 1.5px solid #000; border-top: none;">
                <tr>
                  <td style="width: 60%; padding: 6px; border-right: 1px solid #000; vertical-align: top;">
                    <div style="font-weight: bold; margin-bottom: 3px; text-decoration: underline;">Requirement Reference:</div>
                    <div style="font-size: 9px; line-height: 1.2;">${nc.requirements || "—"}</div>
                  </td>
                  <td style="width: 40%; padding: 6px; vertical-align: top; background: #f8fafc;">
                    <div style="font-weight: bold; margin-bottom: 3px;">ISO 9001 Clause:</div>
                    <div style="font-weight: bold; color: #1e3a8a;">${nc.clause}: ${nc.clause_title || ""}</div>
                  </td>
                </tr>
              </table>

              <div style="border: 1.5px solid #000; border-top: none; padding: 6px; font-size: 10px;">
                <div style="font-weight: bold; margin-bottom: 3px;">Area / Location:</div>
                <div style="color: #1e40af; font-weight: bold;">${nc.area || "—"}</div>
              </div>

              <div style="border: 1.5px solid #000; border-top: none; padding: 6px; font-size: 10px;">
                <div style="font-weight: bold; margin-bottom: 3px;">Detailed Requirements:</div>
                <div style="line-height: 1.2; color: #475569; font-style: italic;">${nc.clause_desc || "—"}</div>
              </div>

              <div style="border: 1.5px solid #000; border-top: none; padding: 6px; font-size: 10px; height: 160mm; box-sizing: border-box;">
                <div style="font-weight: bold; margin-bottom: 6px; font-size: 11px; border-bottom: 1px solid #eee; padding-bottom: 3px;">Description of Nonconformity:</div>
                <div style="line-height: 1.3; margin-bottom: 10px;">${nc.finding_desc}</div>
                
                ${mainImg ? `
                  <div style="text-align: center; margin-top: 5px;">
                    <img src="${mainImg}" style="max-width: 90%; max-height: 100mm; border: 1px solid #000;" />
                  </div>
                ` : ''}
              </div>

              <div style="position: absolute; bottom: 30px; left: 8px; right: 8px; border: 2px solid #000; padding: 8px; font-size: 11px; font-weight: bold; background: #fef2f2;">
                Target Date of Closure: <span style="color: #dc2626; font-size: 13px; margin-left: 10px;">${nc.targetDate || "—"}</span>
              </div>
            ` : `
              <!-- PAGE 2 CONTENT -->
              <div style="border: 1.5px solid #000; border-top: none; padding: 8px; font-size: 10px; height: 35mm; box-sizing: border-box;">
                <div style="font-weight: bold; margin-bottom: 3px; color: #1e3a8a;">Correction:</div>
                <div style="padding: 3px; border: 1px solid #f1f5f9; font-size: 9px; line-height: 1.2;">${nc.correction || ""}</div>
              </div>

              <div style="border: 1.5px solid #000; border-top: none; padding: 8px; font-size: 10px; height: 35mm; box-sizing: border-box;">
                <div style="font-weight: bold; margin-bottom: 3px; color: #1e3a8a;">Root Cause of Nonconformity:</div>
                <div style="padding: 3px; border: 1px solid #f1f5f9; font-size: 9px; line-height: 1.2;">${nc.rootCause || ""}</div>
              </div>

              <div style="border: 1.5px solid #000; border-top: none; padding: 8px; font-size: 10px; height: 35mm; box-sizing: border-box;">
                <div style="font-weight: bold; margin-bottom: 3px; color: #1e3a8a;">Corrective Action:</div>
                <div style="padding: 3px; border: 1px solid #f1f5f9; font-size: 9px; line-height: 1.2;">${nc.correctiveAction || ""}</div>
              </div>

              <div style="border: 1.5px solid #000; border-top: none; padding: 8px; font-size: 10px; height: 25mm; box-sizing: border-box;">
                <div style="font-weight: bold; margin-bottom: 3px; color: #1e3a8a;">Objective Evidence Reference:</div>
                <div style="padding: 3px; border: 1px solid #f1f5f9; font-size: 9px; line-height: 1.2;">${nc.objectiveEvidence || ""}</div>
              </div>

              <table style="width: 100%; border-collapse: collapse; font-size: 9px; border: 1.5px solid #000; border-top: none;">
                <tr style="background: #f8fafc;">
                  <td style="width: 25%; padding: 6px; border: 1px solid #000;">&nbsp;</td>
                  <td style="width: 30%; padding: 5px; border: 1px solid #000; font-weight: bold; text-align: center;">Name</td>
                  <td style="width: 25%; padding: 5px; border: 1px solid #000; font-weight: bold; text-align: center;">Signature</td>
                  <td style="width: 20%; padding: 5px; border: 1px solid #000; font-weight: bold; text-align: center;">Date</td>
                </tr>
                <tr>
                  <td style="padding: 6px; border: 1px solid #000; font-weight: bold;">Submitted by (Auditee):</td>
                  <td style="padding: 6px; border: 1px solid #000; text-align: center;">${submittedByName || ""}</td>
                  <td style="padding: 2px; border: 1px solid #000; text-align: center;">
                    ${signatureImg ? `<img src="${signatureImg}" style="height: 25px;" />` : ""}
                  </td>
                  <td style="padding: 6px; border: 1px solid #000; text-align: center;">${submissionDate || ""}</td>
                </tr>
                <tr>
                  <td style="padding: 6px; border: 1px solid #000; font-weight: bold;">Accepted by (Auditor):</td>
                  <td style="padding: 6px; border: 1px solid #000; text-align: center;">${acceptedByName || ""}</td>
                  <td style="padding: 2px; border: 1px solid #000; text-align: center;">
                    ${auditorSignature ? `<img src="${auditorSignature}" style="height: 25px;" />` : ""}
                  </td>
                  <td style="padding: 6px; border: 1px solid #000; text-align: center;">${selectedAudit.execution_data?.auditorVerifyDate || ""}</td>
                </tr>
              </table>

              <div style="border: 1.5px solid #000; border-top: none; padding: 6px; font-size: 10px; height: 20mm;">
                <div style="font-weight: bold; margin-bottom: 3px; color: #1e3a8a;">Effectiveness of Corrective Action:</div>
                <div style="font-style: italic; color: #64748b; font-size: 9px;">${nc.effectiveness || "To be filled during verification"}</div>
              </div>

              <table style="width: 100%; border-collapse: collapse; font-size: 9px; border: 1.5px solid #000; border-top: none;">
                <tr>
                  <td style="width: 25%; padding: 8px; border: 1px solid #000; font-weight: bold;">Reviewed by (HQ QAM):</td>
                  <td style="width: 30%; padding: 8px; border: 1px solid #000; text-align: center;">${reviewedByName || ""}</td>
                  <td style="width: 25%; padding: 2px; border: 1px solid #000; text-align: center;">
                    ${reviewerSignature ? `<img src="${reviewerSignature}" style="height: 25px;" />` : ""}
                  </td>
                  <td style="width: 20%; padding: 8px; border: 1px solid #000; text-align: center;">${selectedAudit.execution_data?.reviewerDate || ""}</td>
                </tr>
              </table>
            `}

            <div style="position: absolute; bottom: 8px; left: 8px; right: 8px; border-top: 1px solid #cbd5e1; padding-top: 3px; display: flex; justify-content: space-between; font-size: 8px; color: #94a3b8;">
              <span>Ref: LT-TI-RBF-SBG-QMS-DOC-TE-ALL-QMS-004-0; 12-06-2024</span>
              <span>Proprietary to L&T Construction - Roads Bridges Formations</span>
            </div>
          </div>
        </div>
      `;
    };

    let fullContent = "";
    ncOnly.forEach((nc, idx) => {
      const isVeryLast = idx === ncOnly.length - 1;
      fullContent += renderPage(nc, 1, 2, false); 
      fullContent += renderPage(nc, 2, 2, isVeryLast); 
    });

    const opt = {
      margin: 0,
      filename: `NC Report ${selectedAudit.unit_name} ${ncDownloadCount}.pdf`,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true, allowTaint: true },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
    };

    html2pdf().from(fullContent).set(opt).save().then(() => {
      setNcDownloadCount(prev => prev + 1);
    });
  };

  const handleViewFile = (url) => {
    if (!url || typeof url !== 'string') return;
    
    try {
      // 1. Handle Base64 Data URLs
      if (url.startsWith('data:')) {
        const win = window.open();
        if (win) {
          win.document.write(`<iframe src="${url}" frameborder="0" style="border:0; top:0px; left:0px; bottom:0px; right:0px; width:100%; height:100%;" allowfullscreen></iframe>`);
        } else {
          alert("Pop-up blocked. Please allow pop-ups for this site.");
        }
        return;
      }

      // 2. Handle Absolute URLs
      if (url.startsWith('http')) {
        window.open(url, '_blank');
        return;
      }

      // 3. Handle Relative Backend Paths
      const baseUrl = API.defaults.baseURL ? API.defaults.baseURL.replace(/\/api\/?$/, '') : '';
      const cleanPath = url.startsWith('/') ? url : `/${url}`;
      window.open(`${baseUrl}${cleanPath}`, '_blank');
      
    } catch (err) {
      console.error("Error viewing file:", err);
      alert("Unable to open file.");
    }
  };

  const email = (localStorage.getItem("userEmail") || "").toLowerCase().trim();
  const username = (localStorage.getItem("username") || "").toLowerCase().trim();
  const rawRole = getRoleByEmail(email, localStorage.getItem("userRole") || "").toLowerCase();
  
  const getDisplayRole = () => {
    // Check explicitly selected role first
    if (rawRole.includes("qa manager") || activeContext?.base_role === 'hq_qa_manager' || rawRole.includes("reviewer")) return 'reviewer';
    if (rawRole.includes("auditor")) return 'auditor';
    
    // Fallback if they are in the auditor list but their role isn't clear
    const audList = Array.from(new Set(Array.isArray(selectedAudit?.auditor) ? selectedAudit?.auditor : [selectedAudit?.auditor]))
      .filter(Boolean)
      .map(e => (typeof e === 'object' && e.email) ? String(e.email).toLowerCase().trim() : String(e).toLowerCase().trim());
      
    if (audList.includes(email) || audList.includes(username)) return 'auditor';
    
    return 'auditee';
  };
  const currentUserRole = getDisplayRole();

  // Lead Auditor Determination
  const audList = Array.from(new Set(Array.isArray(selectedAudit?.auditor) ? selectedAudit?.auditor : [selectedAudit?.auditor]))
    .filter(Boolean)
    .map(e => (typeof e === 'object' && e.email) ? String(e.email).toLowerCase().trim() : String(e).toLowerCase().trim());
  const leadInSlot = (selectedAudit?.lead_auditor || "").toLowerCase().trim();
  const isLeadAuditor = leadInSlot === email || leadInSlot === username || (audList.length > 0 && (audList[0] === email || audList[0] === username)) || (audList.length === 1 && (audList[0] === email || audList[0] === username));
  const isHOD = rawRole.includes("hod");
  const isCoordinator = rawRole.includes("coordinator") || rawRole.includes("qms");
  const isEditable = currentUserRole === 'auditee' && isHOD && !isCoordinator && 
    selectedAudit?.status === 'waiting_for_auditee' && 
    (isHQProject ? selectedAudit.execution_data?.sentToDepts : true);

  const ROLE_TABS = {
    auditor: ["All", "Not Sent", "Waiting for Auditee", "Responded by Auditee", "Sent to Reviewer", "Decision"],
    reviewer: ["All", "Under Review", "Awaiting Auditor Response", "Closed"],
    auditee: ["All", "NC Report to be filled", "Under Review", "Closed"]
  };
  const currentTabs = ROLE_TABS[currentUserRole] || ROLE_TABS.auditee;

  const baseFilteredAudits = useMemo(() => {
    return audits.filter(s => {
      const unit = (s.unit_name || "").toLowerCase().trim();
      const isSlotInternal = s.audit_type === 'internal' && (s.unit_name || "").includes(' — ');
      const matchModule = subModule === 'hq' ? !isSlotInternal : (subModule === 'internal' ? isSlotInternal : true);
      if (!matchModule) return false;
      if (searchQuery && !unit.includes(searchQuery.toLowerCase())) return false;
      return true;
    });
  }, [audits, subModule, searchQuery]);

  const matchesStatusTab = useCallback((a, tab, role) => {
    if (tab === "All") return true;
    const st = a.status || 'not_sent';
    const ed = a.execution_data || {};
    if (role === 'auditor') {
      if (tab === "Not Sent") return st === 'not_sent' || st === 'closed';
      if (tab === "Waiting for Auditee") return st === 'waiting_for_auditee';
      if (tab === "Responded by Auditee") return st === 'responded_by_auditee';
      if (tab === "Sent to Reviewer") return st === 'sent_to_reviewer';
      if (tab === "Decision") return st === 'decision_pending';
    }
    if (role === 'reviewer') {
      if (tab === "Under Review") return st === 'sent_to_reviewer';
      if (tab === "Awaiting Auditor Response") return (st === 'not_sent' || st === 'closed') && ed.reviewerDecision === 'Rejected';
      if (tab === "Closed") return st === 'decision_pending';
    }
    if (role === 'auditee') {
      if (tab === "NC Report to be filled") return st === 'waiting_for_auditee';
      if (tab === "Under Review") return st === 'responded_by_auditee' || st === 'sent_to_reviewer';
      if (tab === "Closed") return st === 'decision_pending';
    }
    return false;
  }, []);

  const filteredAudits = useMemo(() => {
    return baseFilteredAudits.filter(a => matchesStatusTab(a, statusTab, currentUserRole));
  }, [baseFilteredAudits, statusTab, currentUserRole, matchesStatusTab]);

  const handleSelectAudit = async (audit) => {
    setIsFetchingDetails(true);
    try {
      const res = await API.get(`/audit/slots/${audit.id}/`, {
        headers: { Authorization: `Token ${localStorage.getItem("token")}` }
      });
      const fullAudit = res.data;
      setSelectedAudit(fullAudit);
      const ed = fullAudit.execution_data || {};
      const rowMap = new Map();
      if (ed.checklistRows) {
        const sIds = (ed.checklistIds || []).map(String);
        ed.checklistRows.forEach(r => { if(sIds.length === 0 || sIds.includes(String(r.id))) rowMap.set(String(r.id), {...r}); });
      }
      if (ed.deptChecklists) {
        Object.keys(ed.deptChecklists).forEach(d => {
          const info = ed.deptChecklists[d];
          (info.rows || []).forEach(r => { if((info.selectedIds || []).map(String).includes(String(r.id))) rowMap.set(String(r.id), {...r, department: d}); });
        });
      }
      if (rowMap.size === 0 && ed.report?.checklistRows) ed.report.checklistRows.forEach(r => rowMap.set(String(r.id), {...r}));
      if (rowMap.size === 0 && ed.auditeeResponses) ed.auditeeResponses.forEach(r => rowMap.set(String(r.id), {...r}));

      const savedResp = ed.auditeeFindingsResponse || [];
      const initialFindings = Array.from(rowMap.values()).map((r, i) => {
        const saved = savedResp.find(sf => String(sf.id) === String(r.id));
        return {
          id: r.id || i,
          clause: r.clauseNo || r.isoClauseNo || "",
          clause_title: r.clauseTitle || "",
          clause_desc: r.description || "",
          finding_desc: r.currentEvidence || r.findings || r.finding_desc || r.evidence || r.finding_text || r.finding_details || r.description || "",
          category: r.finding || r.category || r.findingType || r.type || "",
          area: r.areaOfFinding || r.area || r.location || r.area_location || r.area_of_finding || r.site || r.unit || r.Area || r.Location || "",
          requirements: r.requirements || r.requirement || r.ref || r.standard_ref || r.requirement_ref || r.clause_ref || r.standard_reference || r.standardReference || r.Reference || r.Requirements || "",
          riskLevel: r.riskLevel || r.risk || r.risk_level || r.Risk || "",
          targetDate: r.targetDate || r.target_date || r.date || r.TargetDate || "",
          attachments: r.attachments || r.evidence_files || r.files || [],
          department: r.department || r.ownerDept || r.dept_name || r.deptName || "General",
          correction: saved?.correction || "",
          rootCause: saved?.rootCause || "",
          correctiveAction: saved?.correctiveAction || "",
          objectiveEvidence: saved?.objectiveEvidence || "",
          decision: saved?.decision || ""
        };
      }).filter(f => {
        const c = (f.category || "").toLowerCase();
        return c.includes("nc") || c.includes("nonconformity") || c.includes("ob") || c.includes("observation");
      });
      setFindings(initialFindings);
      setSubmittedByName(ed.submittedByName || localStorage.getItem("userName") || "");
      setSignatureImg(ed.auditeeSignature || null);
      setSubmissionDate(ed.submissionDate ? formatDate(ed.submissionDate) : formatDate(new Date()));
      
      const currentUserEmail = (localStorage.getItem("userEmail") || "").toLowerCase().trim();
      const currentUserName = localStorage.getItem("userName") || "";
      const leadEmail = (fullAudit.lead_auditor || "").toLowerCase().trim();
      
      // Find lead auditor object in details
      const leadObj = (fullAudit.auditor_details || []).find(a => (a.email || "").toLowerCase().trim() === leadEmail);
      let leadName = leadObj?.full_name || leadObj?.name || getAuditorDisplayNames(fullAudit).split(" & ")[0];

      // Prioritize the logged-in user's full name if they are the lead auditor
      if (currentUserEmail === leadEmail && currentUserName) {
          leadName = currentUserName;
      }
      
      setAcceptedByName(ed.auditorAcceptedBy || leadName || "");
      setAuditorVerifyDate(ed.auditorVerifyDate || new Date().toISOString().split('T')[0]);
      setAuditorSignature(ed.auditorSignature || null);
      setReviewedByName(ed.hqReviewedBy || (currentUserRole === 'reviewer' ? currentUserName : ""));
      setReviewerVerifyDate(ed.reviewerDate || new Date().toISOString().split('T')[0]);
      setReviewerSignature(ed.reviewerSignature || null);
      setEvidencePhoto(ed.auditeeEvidencePhoto || null);
      setRefusalComments(ed.refusalComments || "");
      setAuditorVerified(ed.auditorVerified || false);
      setAuditorAction(null);
      setReviewerAction(null);
    } catch (err) { console.error(err); } finally { setIsFetchingDetails(false); }
  };

  const updateStatus = async (newStatus, extraData = {}) => {
    try {
      const ed = { ...selectedAudit.execution_data, ...extraData, auditeeFindingsResponse: findings };
      const res = await API.patch(`/audit/slots/${selectedAudit.id}/`, 
        { status: newStatus, execution_data: ed },
        { headers: { Authorization: `Token ${localStorage.getItem("token")}` } }
      );
      setSelectedAudit(res.data);
      if (onRefresh) onRefresh();
      let msg = `Status updated to: ${newStatus.replace(/_/g, ' ').toUpperCase()}`;
      if (newStatus === 'waiting_for_auditee') msg = "The checklist has been successfully sent to the Auditees (HOD & Coordinator).";
      if (newStatus === 'responded_by_auditee') msg = "The response has been successfully submitted to the Auditor.";
      if (newStatus === 'sent_to_reviewer') msg = "The findings have been sent to the HQ Reviewer for final decision.";
      if (newStatus === 'decision_pending') msg = "The audit has been successfully closed and approved.";
      alert(msg);
    } catch (err) { console.error(err); alert("Failed to update status."); }
  };

  const handleSendToAuditee = () => updateStatus('waiting_for_auditee', { sentToAuditeeModule5: true });
  
  const handleSendToDepts = () => {
    if (!window.confirm("This will send the department-specific checklists to all respective HODs and Coordinators. Proceed?")) return;
    updateStatus('waiting_for_auditee', { sentToDepts: true });
  };
  
  const handleSubmitResponse = () => {
    if (!submittedByName || !signatureImg) {
      return alert("HOD Name and Digital Signature are mandatory for submission.");
    }
    const missingFields = findings.some(f => {
      const cat = (f.category || "").toLowerCase();
      if (cat.includes("nonconformity") || cat === 'nc') {
        return !f.rootCause || !f.correction || !f.correctiveAction || !f.objectiveEvidence;
      }
      if (cat.includes("observation") || cat === 'ob') {
        return !f.correction || !f.objectiveEvidence;
      }
      return false;
    });
    if (missingFields) {
      return alert("All response fields for NC and Observation findings are mandatory.");
    }
    updateStatus('responded_by_auditee', { 
      auditeeSubmitted: true, 
      submittedByName, 
      auditeeSignature: signatureImg, 
      auditeeEvidencePhoto: evidencePhoto,
      submissionDate: submissionDate || formatDate(new Date())
    });
  };

  const handleAuditorDecision = (decision) => {
    if (decision === 'Accept') {
      if (!acceptedByName || !auditorSignature) return alert("Auditor Name and Signature are mandatory to accept.");
      setAuditorVerified(true);
      alert("Responses verified. You can now send this to the HQ QA Manager.");
    } else {
      if (!refusalComments) return alert("Please provide refusal comments to send back to the auditee.");
      updateStatus('waiting_for_auditee', { 
        auditeeSubmitted: false, 
        refusalComments, 
        auditorVerified: false,
        requiresRevision: true 
      });
    }
  };

  const handleInternalDeptDecision = async (dept, decision) => {
    if (!window.confirm(`${decision} response for ${dept}?`)) return;
    const newDeptStatus = { ...deptStatus, [dept]: { ...deptStatus[dept], auditorDecision: decision === 'Accept' ? 'Accepted' : 'Rejected' } };
    const newEd = { ...selectedAudit.execution_data, deptStatus: newDeptStatus };
    try {
      const res = await API.patch(`/audit/slots/${selectedAudit.id}/`, { execution_data: newEd }, { headers: { Authorization: `Token ${localStorage.getItem("token")}` } });
      setSelectedAudit(res.data);
      alert(`Department ${dept} marked as ${decision === 'Accept' ? 'Accepted' : 'Rejected'}.`);
    } catch (err) { alert("Failed to update department status."); }
  };

  const handleSendToReviewer = () => {
    if (!acceptedByName || !auditorSignature) {
      return alert("Auditor Name and Signature are mandatory to accept.");
    }
    updateStatus('sent_to_reviewer', { 
      sentToReviewer: true, 
      auditorAcceptedBy: acceptedByName, 
      auditorSignature: auditorSignature,
      auditorVerifyDate: formatDate(auditorVerifyDate),
      auditorVerified: true
    });
  };

  const handleReviewDecision = (decision) => {
    if (decision === 'Accepted') {
      if (!reviewedByName || !reviewerSignature) return alert("Reviewer Name and Signature are mandatory.");
      updateStatus('decision_pending', { 
        reviewerDecision: 'Accepted', 
        hqReviewedBy: reviewedByName, 
        reviewerSignature: reviewerSignature,
        reviewerDate: formatDate(reviewerVerifyDate)
      });
    } else {
      if (!refusalComments) return alert("Please provide comments for rejection.");
      updateStatus('responded_by_auditee', { 
        reviewerDecision: 'Rejected', 
        reviewerRefusalComments: refusalComments,
        sentToReviewer: false 
      });
    }
  };

  if (!selectedAudit && !subModule) {
    return (
      <div style={{ padding: 40 }}>
        <div style={{ textAlign: 'center', marginBottom: 50 }}><h2 style={s.heroTitle}>NC Tracking & Closure</h2><p style={s.heroSubtitle}>Professional non-conformity management and resolution tracking.</p></div>
        <div style={s.menuGrid}>
           <div onClick={() => setSubModule('hq')} style={{ ...s.menuCard, borderTop: '6px solid #dc2626' }}><div style={{ ...s.iconCircle, background: '#fef2f2' }}><Users size={40} color="#dc2626" /></div><h3 style={s.menuCardTitle}>HQ Audits</h3><p style={s.menuCardDesc}>Manage findings for HQ Functions and HQ Projects.</p></div>
           <div onClick={() => setSubModule('internal')} style={{ ...s.menuCard, borderTop: '6px solid #1e3a8a' }}><div style={{ ...s.iconCircle, background: '#eff6ff' }}><ClipboardList size={40} color="#1e3a8a" /></div><h3 style={s.menuCardTitle}>Internal Audits</h3><p style={s.menuCardDesc}>Site-level NC tracking for internal project audits.</p></div>
        </div>
      </div>
    );
  }

  if (!selectedAudit) {
    return (
      <div style={{ padding: 20 }}>
        <div style={s.listHeader}><button onClick={() => setSubModule(null)} style={s.backBtnSmall}><ArrowLeft size={16} /> Back</button><div style={s.searchWrap}><Search size={18} color="#94a3b8" /><input placeholder="Search..." style={s.searchInput} value={searchQuery} onChange={e => setSearchQuery(e.target.value)} /></div></div>
        <div style={s.tabsRow}>{currentTabs.map(t => (
          <button 
            key={t} 
            onClick={() => setStatusTab(t)} 
            style={{ 
              ...s.tabBtn, 
              borderBottom: statusTab === t ? '3px solid #1e3a8a' : '3px solid transparent', 
              color: statusTab === t ? '#1e3a8a' : '#64748b' 
            }}
          >
            {t} <span style={s.badge}>{baseFilteredAudits.filter(a => matchesStatusTab(a, t, currentUserRole)).length}</span>
          </button>
        ))}</div>
        <div style={s.auditList}>{loading || isFetchingDetails ? <div style={s.emptyState}>Syncing data...</div> : filteredAudits.length === 0 ? <div style={s.emptyState}>No audits found for this stage.</div> : filteredAudits.map(a => (<div key={a.id} style={s.auditCard} onClick={() => handleSelectAudit(a)}><div style={s.cardLeft}><div style={s.unitIcon}><FileText size={20} color="#1e3a8a" /></div><div><h4 style={s.cardUnit}>{a.unit_name}</h4><p style={s.cardMeta}>{a.month} {a.year} • {(() => {
  const isSlotInternal = a.audit_type === 'internal' && (a.unit_name || "").includes(' — ');
  const isHQFunction = hqFunctions.some(f => f.toLowerCase() === (a.unit_name || "").toLowerCase().trim());
  if (isSlotInternal) return "INTERNAL AUDIT";
  if (isHQFunction) return "HQ FUNCTION";
  return "HQ PROJECT";
})()}</p></div></div><div style={s.cardRight}><StatusBadge status={a.status} /><ChevronRight size={20} color="#cbd5e1" /></div></div>))}</div>
      </div>
    );
  }

  return (
    <div style={{ padding: "10px 20px" }}>
      <div style={s.detailHeader}><button onClick={() => setSelectedAudit(null)} style={s.backBtnSmall}><ArrowLeft size={16} /> Back to Audit List</button><div style={s.detailInfo}><div style={s.detailTitleGroup}><h2 style={s.detailTitle}>{selectedAudit.unit_name}</h2><p style={s.detailSub}>{selectedAudit.month} {selectedAudit.year} • Evaluation Workspace</p></div><StatusBadge status={selectedAudit.status} /></div></div>

      <div style={s.workspaceWide}>
        {/* REJECTION BANNER: FROM AUDITOR TO AUDITEE */}
        {selectedAudit.execution_data?.requiresRevision && selectedAudit.status === 'waiting_for_auditee' && (
          <div style={{ background: '#fffafa', border: '1px solid #fecaca', padding: '16px 20px', borderRadius: 12, marginBottom: 25, display: 'flex', gap: 12 }}>
            <AlertTriangle size={20} color="#dc2626" style={{ flexShrink: 0, marginTop: 3 }} />
            <div style={{ flex: 1 }}>
              <h4 style={{ margin: '0 0 4px', fontSize: 14, fontWeight: 700, color: '#991b1b', textTransform: 'uppercase', letterSpacing: '0.02em' }}>Response Rejected by Auditor</h4>
              <p style={{ margin: '0 0 10px', fontSize: 13, color: '#b91c1c', fontWeight: 500, lineHeight: 1.4 }}>
                The Lead Auditor has requested revisions to your submission. Please address the comments below and resubmit.
              </p>
              <div style={{ background: '#fff', borderLeft: '3px solid #f87171', padding: '10px 15px', borderRadius: '4px', boxShadow: '0 1px 2px rgba(0,0,0,0.03)' }}>
                <span style={{ fontSize: 10, fontWeight: 700, color: '#ef4444', textTransform: 'uppercase', display: 'block', marginBottom: 2, letterSpacing: '0.05em' }}>Auditor Comments:</span>
                <p style={{ margin: 0, fontSize: 14, color: '#334155', fontWeight: 500, lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>
                  {selectedAudit.execution_data.refusalComments || "No specific comments provided."}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* REJECTION BANNER: FROM REVIEWER TO AUDITOR */}
        {['auditor', 'reviewer'].includes(currentUserRole) && selectedAudit.execution_data?.reviewerDecision === 'Rejected' && selectedAudit.status !== 'decision_pending' && selectedAudit.status !== 'closed' && (
          <div style={{ background: '#fffaf5', border: '1px solid #fed7aa', padding: '16px 20px', borderRadius: 12, marginBottom: 25, display: 'flex', gap: 12 }}>
            <XCircle size={20} color="#ea580c" style={{ flexShrink: 0, marginTop: 3 }} />
            <div style={{ flex: 1 }}>
              <h4 style={{ margin: '0 0 4px', fontSize: 14, fontWeight: 700, color: '#9a3412', textTransform: 'uppercase', letterSpacing: '0.02em' }}>Report Rejected by HQ Reviewer</h4>
              <p style={{ margin: '0 0 10px', fontSize: 13, color: '#c2410c', fontWeight: 500, lineHeight: 1.4 }}>
                The HQ Reviewer has rejected the report and requested changes from the Auditor.
              </p>
              <div style={{ background: '#fff', borderLeft: '3px solid #fb923c', padding: '10px 15px', borderRadius: '4px', boxShadow: '0 1px 2px rgba(0,0,0,0.03)' }}>
                <span style={{ fontSize: 10, fontWeight: 700, color: '#f97316', textTransform: 'uppercase', display: 'block', marginBottom: 2, letterSpacing: '0.05em' }}>Reviewer Comments:</span>
                <p style={{ margin: 0, fontSize: 14, color: '#334155', fontWeight: 500, lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>
                  {selectedAudit.execution_data.reviewerRefusalComments || "No specific comments provided."}
                </p>
              </div>
            </div>
          </div>
        )}
        {isProjectView ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 30 }}>
            {isCoordinator && selectedAudit.status === 'waiting_for_auditee' && !selectedAudit.execution_data?.sentToDepts && isHQProject && (
              <div style={{ ...s.premiumActionArea, background: '#f5f3ff', border: '1px solid #7c3aed', marginBottom: 5, padding: '20px 30px' }}>
                 <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
                    <div style={{ ...s.unitIcon, background: '#ede9fe' }}><Send size={20} color="#7c3aed" /></div>
                    <div style={{ flex: 1 }}>
                       <h4 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: '#5b21b6' }}>DELEGATE TO DEPARTMENTS</h4>
                       <p style={{ margin: '4px 0 0', fontSize: 13, color: '#7c3aed', fontWeight: 500 }}>
                         As QMS Coordinator, you must delegate the findings to the respective Department HODs before they can provide responses.
                       </p>
                    </div>
                    <button onClick={handleSendToDepts} style={{ ...s.premiumBtn, background: 'linear-gradient(135deg, #6d28d9 0%, #7c3aed 100%)', boxShadow: '0 4px 12px rgba(109, 40, 217, 0.2)' }}>
                       <Send size={18} /> Send to Dept HOD and Coordinator
                    </button>
                 </div>
              </div>
            )}
            {Object.keys(grouped).sort().map(dept => {
               const ds = deptStatus[dept] || {};
               const isDeptAccepted = ds.auditorDecision === 'Accepted';
               const isDeptRejected = ds.auditorDecision === 'Rejected';
               const isDeptSubmitted = !!ds.submitted;

               return (
                 <div key={dept} style={s.tableCard}>
                   <div style={{ ...s.cardHeader, background: isDeptAccepted ? '#f0fdf4' : (isDeptRejected ? '#fef2f2' : '#f8fafc') }}>
                     <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                       <div style={{ background: '#1e3a8a', padding: 8, borderRadius: 10, display: 'flex' }}>
                         <ClipboardList size={18} color="#fff" />
                       </div>
                       <div>
                         <h3 style={{ ...s.cardHeading, fontSize: 18, color: '#1e3a8a' }}>{dept.toUpperCase()}</h3>
                         <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginTop: 4 }}>
                            <span style={{ fontSize: 11, fontWeight: 700, color: '#64748b' }}>{grouped[dept].length} Clauses Found</span>
                            {isDeptSubmitted && (
                              <span style={{ 
                                fontSize: 10, fontWeight: 800, padding: '2px 10px', borderRadius: 20, 
                                background: isDeptAccepted ? '#16a34a' : (isDeptRejected ? '#dc2626' : '#3b82f6'), color: '#fff' 
                              }}>
                                {isDeptAccepted ? "VERIFIED" : (isDeptRejected ? "REJECTED" : "RESPONSE SUBMITTED")}
                              </span>
                            )}
                         </div>
                       </div>
                     </div>
                   </div>
                   <div style={s.tableScroll}>
                      <table style={{ ...s.findingsTable, tableLayout: 'fixed' }}>
                        <thead>
                          <tr>
                            <th style={{ ...s.th, width: '70px' }}>NO</th>
                            <th style={{ ...s.th, width: '300px' }}>CLAUSE DESCRIPTION</th>
                            <th style={{ ...s.th, width: '450px' }}>FINDINGS DESCRIPTION</th>
                            <th style={{ ...s.th, width: '150px' }}>FINDING</th>
                            <th style={{ ...s.th, width: '130px' }}>TARGET DATE</th>
                            <th style={{ ...s.th, width: '120px' }}>RISK LEVEL</th>
                          </tr>
                        </thead>
                        <tbody>
                          {grouped[dept].map(f => {
                            const cat = (f.category || "").toLowerCase();
                            const isNC = cat.includes("nonconformity") || cat === "nc";
                            return (
                              <tr key={f.id} style={s.tableRow}>
                                <td style={{ ...s.td, ...s.nonEditableTd, textAlign: 'center' }}><span style={s.noBadge}>{f.clause}</span></td>
                                <td style={{ ...s.td, ...s.nonEditableTd }}>
                                   <div style={s.clauseTitle}>{f.clause_title}</div>
                                   <ExpandableText text={f.clause_desc} wordLimit={15} />
                                </td>
                                <td style={{ ...s.td, ...s.nonEditableTd }}>
                                   {isNC && (
                                     <>
                                       <div style={s.metaRow}><span style={s.metaLabel}>AREA / LOCATION:</span></div>
                                       <div style={{ ...s.metaVal, marginBottom: 8 }}>{f.area || "—"}</div>
                                       <div style={s.fieldDivider} />
                                       <div style={s.metaRow}><span style={s.metaLabel}>REQUIREMENT / REF:</span></div>
                                       <div style={{ ...s.reqBox, marginBottom: 8 }}>{f.requirements || "—"}</div>
                                       <div style={s.fieldDivider} />
                                     </>
                                   )}
                                   <div style={s.metaRow}><span style={s.metaLabel}>FINDINGS:</span></div>
                                   <ExpandableText text={f.finding_desc} wordLimit={20} />
                                </td>
                                <td style={{ ...s.td, ...s.nonEditableTd }}><CatBadge cat={f.category} /></td>
                                <td style={{ ...s.td, ...s.nonEditableTd, fontWeight: 700, color: '#475569' }}>{f.targetDate || "—"}</td>
                                <td style={{ ...s.td, ...s.nonEditableTd }}>
                                  {f.riskLevel && <span style={{ ...s.riskBadge, background: f.riskLevel === 'Critical' ? '#fee2e2' : '#f1f5f9', color: f.riskLevel === 'Critical' ? '#dc2626' : '#64748b' }}>{f.riskLevel.toUpperCase()}</span>}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                   </div>

                   {/* PREMIUM AUDITOR DECISION AREA FOR THIS DEPT */}
                   {currentUserRole === 'auditor' && isDeptSubmitted && !isDeptAccepted && !isDeptRejected && (
                     <div style={s.premiumActionArea}>
                        <div style={s.actionGroup}>
                           <div style={s.actionInfo}>
                              <Info size={18} color="#1e40af" />
                              <span style={s.actionText}>Auditee response received for <b>{dept}</b>. Evaluate and decide:</span>
                           </div>
                           <div style={{ display: 'flex', gap: 15 }}>
                              <button onClick={() => handleInternalDeptDecision(dept, 'Reject')} style={{ ...s.premiumBtn, background: 'linear-gradient(135deg, #b91c1c 0%, #dc2626 100%)', boxShadow: '0 4px 12px rgba(185, 28, 28, 0.2)' }}>
                                 <XCircle size={18} /> Reject Department
                              </button>
                              <button onClick={() => handleInternalDeptDecision(dept, 'Accept')} style={{ ...s.premiumBtn, background: 'linear-gradient(135deg, #065f46 0%, #10b981 100%)', boxShadow: '0 4px 12px rgba(6, 95, 70, 0.2)' }}>
                                 <CheckCircle2 size={18} /> Accept Department
                              </button>
                           </div>
                        </div>
                     </div>
                   )}
                   {(isDeptAccepted || isDeptRejected) && (
                     <div style={{ ...s.premiumActionArea, background: isDeptAccepted ? '#f0fdf4' : '#fef2f2', padding: '15px 30px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                           {isDeptAccepted ? <CheckCircle2 size={16} color="#16a34a" /> : <XCircle size={16} color="#dc2626" />}
                           <span style={{ fontSize: 13, fontWeight: 700, color: isDeptAccepted ? '#166534' : '#991b1b' }}>
                             Auditor {isDeptAccepted ? "ACCEPTED" : "REJECTED"} this department's response.
                           </span>
                           {currentUserRole === 'auditor' && (
                             <button 
                               style={{ marginLeft: 'auto', background: 'none', border: 'none', color: '#6366f1', fontSize: 12, fontWeight: 800, cursor: 'pointer', textDecoration: 'underline' }}
                               onClick={() => handleInternalDeptDecision(dept, 'Reset')}
                             >
                               Reset Decision
                             </button>
                           )}
                        </div>
                     </div>
                   )}
                 </div>
               );
            })}
          </div>
        ) : (
          <div style={s.tableCard}>
            <div style={s.cardHeader}>
              <div>
                <h3 style={s.cardHeading}>Audit Checklist Evaluation</h3>
                <p style={{ fontSize: 11, color: '#64748b', margin: '4px 0 0' }}>Response Checklist: Resolution details for Nonconformities and Observations.</p>
              </div>
              <span style={s.countBadge}>{findings.length} Items</span>
            </div>
            <div style={s.tableScroll}>
            {isFetchingDetails ? <div style={s.emptyState}>Loading checklist...</div> : (
              <table style={{ ...s.findingsTable, tableLayout: 'fixed' }}>
                <thead>
                  <tr>
                    <th style={{ ...s.th, width: '70px' }}>NO</th>
                    <th style={{ ...s.th, width: '300px' }}>CLAUSE DESCRIPTION</th>
                    <th style={{ ...s.th, width: '450px' }}>FINDINGS DESCRIPTION</th>
                    <th style={{ ...s.th, width: '150px' }}>FINDING</th>
                    <th style={{ ...s.th, width: '130px' }}>TARGET DATE</th>
                    <th style={{ ...s.th, width: '120px' }}>RISK LEVEL</th>
                    
                    {/* RESPONSE COLUMNS - VISIBLE TO AUDITEE OR AUDITORS AFTER RESPONSE */}
                    {(currentUserRole !== 'auditor' || ['responded_by_auditee', 'sent_to_reviewer', 'decision_pending', 'closed'].includes(selectedAudit?.status)) && (
                      <>
                        <th style={{ ...s.th, width: '250px' }}>ROOT CAUSE <span style={{ color: '#ef4444' }}>*</span></th>
                        <th style={{ ...s.th, width: '250px' }}>CORRECTION <span style={{ color: '#ef4444' }}>*</span></th>
                        <th style={{ ...s.th, width: '250px' }}>CORRECTIVE ACTION <span style={{ color: '#ef4444' }}>*</span></th>
                        <th style={{ ...s.th, width: '250px' }}>OBJECTIVE EVIDENCE REF <span style={{ color: '#ef4444' }}>*</span></th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {findings.length === 0 ? (<tr><td colSpan={currentUserRole !== 'auditor' ? "10" : "6"} style={s.emptyTable}>No checklist findings found.</td></tr>) : findings.map(f => {
                    const cat = (f.category || "").toLowerCase();
                    const isNC = cat.includes("nonconformity") || cat === "nc";
                    const isOB = cat.includes("observation") || cat === "ob";
                    const isEditable = isHOD && !isCoordinator && selectedAudit.status === 'waiting_for_auditee' && (isHQProject ? selectedAudit.execution_data?.sentToDepts : true);
                    const isAwaiting = selectedAudit.status === 'waiting_for_auditee' || selectedAudit.status === 'responded_by_auditee'; // Show even if responded
                    const showResp = currentUserRole !== 'auditor' || ['responded_by_auditee', 'sent_to_reviewer', 'decision_pending', 'closed'].includes(selectedAudit?.status);

                    const updateFinding = (id, field, value) => {
                      setFindings(prev => prev.map(f => String(f.id) === String(id) ? { ...f, [field]: value } : f));
                    };
                    return (
                      <tr key={f.id} style={s.tableRow}>
                        <td style={{ ...s.td, ...s.nonEditableTd, textAlign: 'center' }}><span style={s.noBadge}>{f.clause}</span></td>
                        <td style={{ ...s.td, ...s.nonEditableTd }}>
                           <div style={s.clauseTitle}>{f.clause_title}</div>
                           <ExpandableText text={f.clause_desc} wordLimit={20} />
                        </td>
                        <td style={{ ...s.td, ...s.nonEditableTd }}>
                           {isNC && (
                             <>
                               <div style={{ ...s.metaRow, marginTop: 0 }}><span style={s.metaLabel}>AREA / LOCATION:</span></div>
                               <div style={{ ...s.metaVal, marginBottom: 12 }}>{f.area || "—"}</div>
                               <div style={s.fieldDivider} />
                               <div style={s.metaRow}><span style={s.metaLabel}>REQUIREMENT / REF:</span></div>
                               <div style={{ ...s.reqBox, marginBottom: 12 }}>{f.requirements || "—"}</div>
                               <div style={s.fieldDivider} />
                             </>
                           )}
                           <div style={s.metaRow}><span style={s.metaLabel}>FINDINGS DESCRIPTION:</span></div>
                           <div style={{ ...s.findingBox, marginBottom: 12 }}><ExpandableText text={f.finding_desc} wordLimit={30} /></div>
                           {f.attachments?.length > 0 && (
                             <div style={s.attachmentRow}>
                               <span style={s.metaLabel}>ATTACHMENTS:</span>
                               <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 6 }}>
                                  {f.attachments.map((at, idx) => {
                                    const fileUrl = typeof at === 'string' ? at : (at?.url || at?.file || at?.data || null);
                                    if (!fileUrl) return null;
                                    return (
                                      <button key={idx} onClick={() => handleViewFile(fileUrl)} style={s.viewFileBtn}>View File {idx + 1}</button>
                                    );
                                  })}
                                </div>
                             </div>
                           )}
                        </td>
                        <td style={{ ...s.td, ...s.nonEditableTd }}><CatBadge cat={f.category} /></td>
                        <td style={{ ...s.td, ...s.nonEditableTd, fontWeight: 700, color: '#475569' }}>{f.targetDate || "—"}</td>
                        <td style={{ ...s.td, ...s.nonEditableTd }}>
                          {f.riskLevel && <span style={{ ...s.riskBadge, background: f.riskLevel === 'Critical' ? '#fee2e2' : '#f1f5f9', color: f.riskLevel === 'Critical' ? '#dc2626' : '#64748b' }}>{f.riskLevel.toUpperCase()}</span>}
                        </td>

                        {showResp && (
                          <>
                            {/* ROOT CAUSE COLUMN - NC ONLY */}
                            <td style={{ ...s.td, padding: 0, background: isNC ? (isAwaiting ? '#fff' : 'transparent') : '#cbd5e1', verticalAlign: 'middle' }}>
                               {isNC ? (
                                  (isAwaiting && isEditable) ? (
                                    <textarea 
                                      style={s.areaTiSmall} 
                                      value={f.rootCause || ""} 
                                      onChange={e => updateFinding(f.id, 'rootCause', e.target.value)} 
                                    />
                                  ) : <div style={{ ...s.responseView, padding: '10px 15px 20px 20px' }}>{f.rootCause || "—"}</div>
                               ) : <div style={s.disabledField}>N/A</div>}
                            </td>

                            <td style={{ ...s.td, padding: 0, background: (isNC || isOB) ? (isAwaiting ? '#fff' : 'transparent') : '#cbd5e1', verticalAlign: 'middle' }}>
                               {(isNC || isOB) ? (
                                  (isAwaiting && isEditable) ? (
                                    <textarea 
                                      style={s.areaTiSmall} 
                                      value={f.correction || ""} 
                                      onChange={e => updateFinding(f.id, 'correction', e.target.value)} 
                                    />
                                  ) : <div style={{ ...s.responseView, padding: '10px 15px 20px 20px' }}>{f.correction || "—"}</div>
                               ) : <div style={s.disabledField}>N/A</div>}
                            </td>

                            <td style={{ ...s.td, padding: 0, background: isNC ? (isAwaiting ? '#fff' : 'transparent') : '#cbd5e1', verticalAlign: 'middle' }}>
                               {isNC ? (
                                  (isAwaiting && isEditable) ? (
                                    <textarea 
                                      style={s.areaTiSmall} 
                                      value={f.correctiveAction || ""} 
                                      onChange={e => updateFinding(f.id, 'correctiveAction', e.target.value)} 
                                    />
                                  ) : <div style={{ ...s.responseView, padding: '10px 15px 20px 20px' }}>{f.correctiveAction || "—"}</div>
                               ) : <div style={s.disabledField}>N/A</div>}
                            </td>

                            <td style={{ ...s.td, padding: 0, background: (isNC || isOB) ? (isAwaiting ? '#fff' : 'transparent') : '#cbd5e1', verticalAlign: 'middle' }}>
                               {(isNC || isOB) ? (
                                  (isAwaiting && isEditable) ? (
                                    <textarea 
                                      style={s.areaTiSmall} 
                                      value={f.objectiveEvidence || ""} 
                                      onChange={e => updateFinding(f.id, 'objectiveEvidence', e.target.value)} 
                                    />
                                  ) : <div style={{ ...s.responseView, padding: '10px 15px 20px 20px' }}>{f.objectiveEvidence || "—"}</div>
                               ) : <div style={s.disabledField}>N/A</div>}
                            </td>
                          </>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
</div>
)}

{!isFetchingDetails && (
            <div style={s.premiumActionArea}>
               {/* 1. AUDITOR: INITIAL SEND (Handled in Dual Row Below) */}

               {/* 2. AUDITEE: HOD SUBMISSION */}
               {currentUserRole === 'auditee' && selectedAudit.status === 'waiting_for_auditee' && (
                 <div style={{ ...s.actionGroup, marginTop: 10 }}>
                     <h3 style={{ ...s.cardHeading, fontSize: 19, marginBottom: 4, color: '#1e3a8a', borderBottom: '1px solid #e2e8f0', paddingBottom: 6 }}>Final Response Details</h3>
                     <p style={{ fontSize: 12, color: '#64748b', marginBottom: 12, fontStyle: 'italic', maxWidth: 900 }}>I hereby acknowledge that the root causes have been analyzed and corrections/corrective actions have been implemented as described above.</p>
                    
                    {isCoordinator ? (
                      <div style={s.coordBanner}><Info size={18} /> <span>Coordinator: <strong>View-Only</strong> access. HOD will submit the final response once all fields are filled.</span></div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 30 }}>
                          <div style={{ ...s.signatureBox, width: '100%', alignItems: 'center' }}>
                             <div style={s.sigField}>
                                <label style={s.sigLabel}>AUDITEE NAME</label>
                                <div style={s.inputIconWrap}><UserCheck size={16} color="#64748b" /><input style={s.premiumTi} placeholder="Full Name" value={submittedByName} onChange={e => setSubmittedByName(e.target.value)} /></div>
                             </div>
                             <div style={{ ...s.sigField, alignItems: 'center' }}>
                                <label style={s.sigLabel}>DIGITAL SIGNATURE</label>
                                <label style={s.premiumFileBtn}>
                                   {signatureImg ? <img src={signatureImg} style={s.sigPreview} alt="S" /> : <div style={s.sigPlaceholder}><CheckCircle2 size={16} /><span>Upload Sign</span></div>}
                                   <input type="file" style={{ display: 'none' }} accept="image/*" onChange={e => { const f=e.target.files[0]; if(f){ const r=new FileReader(); r.onloadend=()=>setSignatureImg(r.result); r.readAsDataURL(f); } }} />
                                 </label>
                             </div>
                             <div style={{ ...s.sigField, alignItems: 'flex-start' }}>
                                <label style={s.sigLabel}>SUBMISSION DATE</label>
                                <div style={s.dateDisplay}>
                                  <Calendar size={14} color="#64748b" />
                                  <input 
                                    type="text" 
                                    style={{ border: 'none', background: 'none', outline: 'none', fontSize: 13, color: '#1e293b', cursor: 'pointer', width: 100 }} 
                                    value={submissionDate} 
                                    onChange={e => setSubmissionDate(e.target.value)} 
                                    placeholder="DD-MM-YYYY"
                                  />
                               </div>
                             </div>
                          </div>
                         
                         <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 15 }}>
                            <button 
                              style={{ ...s.shortPremiumBtn, background: '#10b981', padding: '12px 25px' }} 
                              onClick={handleSubmitResponse}
                            >
                               <Send size={16} /> Submit Response to Auditor
                            </button>
                         </div>
                      </div>
                    )}
                 </div>
               )}

                {/* 2.5 AUDITEE: VIEW SUBMITTED RESPONSE */}
                {currentUserRole === 'auditee' && selectedAudit.status !== 'waiting_for_auditee' && selectedAudit.status !== 'decision_pending' && selectedAudit.status !== 'closed' && selectedAudit.execution_data?.auditeeSubmitted && (
                  <div style={{ ...s.actionGroup, marginTop: 10 }}>
                     <h3 style={{ ...s.cardHeading, fontSize: 20, marginBottom: 20, color: '#1e3a8a', borderBottom: '2px solid #e2e8f0', paddingBottom: 10 }}>Submitted Response Details</h3>
                     <div style={{ ...s.signatureBox, width: '100%', justifyContent: 'space-between', background: '#f8fafc', border: '1px dashed #cbd5e1' }}>
                        <div style={s.sigField}>
                           <label style={s.sigLabel}>SUBMITTED BY (AUDITEE)</label>
                           <div style={{ ...s.dateDisplay, background: 'transparent', border: 'none', fontSize: 16, fontWeight: 700 }}>{selectedAudit.execution_data?.submittedByName || "—"}</div>
                        </div>
                         <div style={s.sigField}>
                            <label style={s.sigLabel}>AUDITEE SIGNATURE</label>
                            {selectedAudit.execution_data?.auditeeSignature ? (
                              <img src={selectedAudit.execution_data.auditeeSignature} style={{ ...s.sigPreview, border: '1px solid #e2e8f0', padding: 4, maxHeight: 80, width: 160 }} alt="S" />
                            ) : "—"}
                         </div>
                        <div style={s.sigField}>
                           <label style={s.sigLabel}>SUBMISSION DATE</label>
                           <div style={{ ...s.dateDisplay, background: 'transparent', border: 'none', fontSize: 16, fontWeight: 700 }}><Calendar size={14} /> {formatDate(selectedAudit.execution_data?.submissionDate) || "—"}</div>
                        </div>
                     </div>
                  </div>
                )}

                {/* 3. AUDITOR: REVIEW RESPONSE */}
                {currentUserRole === 'auditor' && selectedAudit.status === 'responded_by_auditee' && (
                  <div style={s.actionGroup}>
                      {!auditorAction ? (
                        <div style={{ display: 'flex', gap: 20, justifyContent: 'center', padding: '20px 0' }}>
                           {isLeadAuditor ? (
                             <>
                               <button 
                                 style={{ ...s.premiumBtn, background: '#10b981', padding: '8px 20px', fontSize: 14 }} 
                                 onClick={() => setAuditorAction('accept')}
                               >
                                 <CheckCircle2 size={18} /> Accept Response
                               </button>
                               <button 
                                 style={{ ...s.premiumBtn, background: '#ef4444', padding: '8px 20px', fontSize: 14 }} 
                                 onClick={() => { setAuditorAction('reject'); setRefusalComments(""); }}
                               >
                                 <XCircle size={18} /> Reject Response
                               </button>
                             </>
                           ) : (
                             <div style={s.coordBanner}><Info size={18} /> <span>Support Auditor: <strong>View-Only</strong> access. Only the Lead Auditor can Accept/Reject the response.</span></div>
                           )}
                        </div>
                     ) : (
                       <div style={s.signatureBox}>
                          {auditorAction === 'accept' ? (
                             <div style={{ display: 'flex', flexDirection: 'column', gap: 20, width: '100%' }}>
                                <h4 style={{ color: '#059669', margin: 0, display: 'flex', alignItems: 'center', gap: 8, fontSize: 18 }}>
                                  <CheckCircle2 size={22} /> ACCEPTING RESPONSE
                                </h4>
                                <div style={{ height: 1, background: '#e2e8f0', width: '100%' }}></div>
                                
                                <div style={{ display: 'flex', gap: 60, alignItems: 'flex-start', justifyContent: 'center', background: '#f8fafc', padding: 25, borderRadius: 12, border: '1px solid #e2e8f0' }}>
                                  <div style={{ ...s.sigField, flex: '0 1 240px' }}>
                                    <label style={s.sigLabel}>AUDITOR NAME</label>
                                    <div style={{ ...s.inputIconWrap, width: '100%' }}><UserCheck size={16} color="#64748b" /><input style={s.premiumTi} placeholder="Auditor Name" value={acceptedByName} onChange={e => setAcceptedByName(e.target.value)} /></div>
                                  </div>
                                  
                                  <div style={{ ...s.sigField, flex: '0 0 160px', alignItems: 'center' }}>
                                    <label style={s.sigLabel}>SIGNATURE</label>
                                    <label style={{ ...s.premiumFileBtn, minWidth: 140 }}>
                                      {auditorSignature ? <img src={auditorSignature} style={s.sigPreview} alt="S" /> : <div style={s.sigPlaceholder}><CheckCircle2 size={16} /><span>Sign</span></div>}
                                      <input type="file" style={{ display: 'none' }} accept="image/*" onChange={e => { const f=e.target.files[0]; if(f){ const r=new FileReader(); r.onloadend=()=>setAuditorSignature(r.result); r.readAsDataURL(f); } }} />
                                    </label>
                                  </div>
 
                                  <div style={{ ...s.sigField, flex: '0 1 200px' }}>
                                    <label style={s.sigLabel}>VERIFICATION DATE</label>
                                    <div style={{ ...s.inputIconWrap, width: '100%' }}>
                                      <Calendar size={16} color="#64748b" />
                                      <input 
                                        type="date" 
                                        style={{ ...s.premiumTi, cursor: 'pointer' }} 
                                        value={auditorVerifyDate} 
                                        onChange={e => setAuditorVerifyDate(e.target.value)} 
                                      />
                                    </div>
                                  </div>
                                </div>
                                
                                <div style={{ display: 'flex', gap: 15, justifyContent: 'flex-end', marginTop: 10 }}>
                                  <button style={{ ...s.shortPremiumBtn, background: '#64748b', padding: '10px 25px' }} onClick={() => setAuditorAction(null)}>Back</button>
                                  <button style={{ ...s.shortPremiumBtn, padding: '10px 30px' }} onClick={handleSendToReviewer}>
                                    <Send size={18} /> Send to Reviewer
                                  </button>
                                </div>
                             </div>
                          ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 20, flex: 1 }}>
                               <h4 style={{ color: '#dc2626', marginBottom: 10, display: 'flex', alignItems: 'center', gap: 8 }}>
                                 <XCircle size={20} /> REJECTING RESPONSE
                               </h4>
                               <div style={s.sigField}>
                                 <label style={s.sigLabel}>REFUSAL COMMENTS (MANDATORY)</label>
                                 <textarea 
                                   style={{ ...s.areaTiSmall, minHeight: 120 }} 
                                   placeholder="Please provide detailed reasons for rejection..." 
                                   value={refusalComments} 
                                   onChange={e => setRefusalComments(e.target.value)} 
                                 />
                               </div>
                               <div style={{ display: 'flex', gap: 15, justifyContent: 'flex-end', marginTop: 10 }}>
                                 <button style={{ ...s.shortPremiumBtn, background: '#64748b', padding: '10px 25px' }} onClick={() => setAuditorAction(null)}>Back</button>
                                 <button style={{ ...s.shortPremiumBtn, background: '#ef4444', padding: '10px 30px' }} onClick={() => handleAuditorDecision('Reject')}>
                                   <Send size={18} /> Submit Rejection to Auditee
                                 </button>
                               </div>
                            </div>
                          )}
                       </div>
                     )}
                  </div>
                )}

               {/* 4. HQ REVIEWER: FINAL APPROVAL */}
                {currentUserRole === 'reviewer' && selectedAudit.status === 'sent_to_reviewer' && (
                  <div style={s.actionGroup}>
                     {!reviewerAction ? (
                       <div style={{ display: 'flex', gap: 15, justifyContent: 'flex-end', padding: '10px 0' }}>
                          <button 
                            style={{ ...s.shortPremiumBtn, background: '#10b981', padding: '12px 30px' }} 
                            onClick={() => setReviewerAction('accept')}
                          >
                            <CheckCircle2 size={18} /> Approve & Close Audit
                          </button>
                          <button 
                            style={{ ...s.shortPremiumBtn, background: '#ef4444', padding: '12px 30px' }} 
                            onClick={() => { setReviewerAction('reject'); setRefusalComments(""); }}
                          >
                            <XCircle size={18} /> Reject to Auditor
                          </button>
                       </div>
                     ) : (
                       <div style={s.signatureBox}>
                          {reviewerAction === 'accept' ? (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 20, width: '100%' }}>
                               <h4 style={{ color: '#059669', margin: 0, display: 'flex', alignItems: 'center', gap: 8, fontSize: 18 }}>
                                 <CheckCircle2 size={22} /> FINAL APPROVAL & CLOSURE
                               </h4>
                               <div style={{ height: 1, background: '#e2e8f0', width: '100%' }}></div>
                               
                               <div style={{ display: 'flex', gap: 60, alignItems: 'flex-start', justifyContent: 'center', background: '#f8fafc', padding: 25, borderRadius: 12, border: '1px solid #e2e8f0' }}>
                                 <div style={{ ...s.sigField, flex: '0 1 240px' }}>
                                   <label style={s.sigLabel}>REVIEWER NAME</label>
                                   <div style={{ ...s.inputIconWrap, width: '100%' }}><UserCheck size={16} color="#64748b" /><input style={s.premiumTi} placeholder="Reviewer Name" value={reviewedByName} onChange={e => setReviewedByName(e.target.value)} /></div>
                                 </div>
                                 
                                 <div style={{ ...s.sigField, flex: '0 0 160px', alignItems: 'center' }}>
                                   <label style={s.sigLabel}>SIGNATURE</label>
                                   <label style={{ ...s.premiumFileBtn, minWidth: 140 }}>
                                     {reviewerSignature ? <img src={reviewerSignature} style={s.sigPreview} alt="S" /> : <div style={s.sigPlaceholder}><CheckCircle2 size={16} /><span>Sign</span></div>}
                                     <input type="file" style={{ display: 'none' }} accept="image/*" onChange={e => { const f=e.target.files[0]; if(f){ const r=new FileReader(); r.onloadend=()=>setReviewerSignature(r.result); r.readAsDataURL(f); } }} />
                                   </label>
                                 </div>

                                 <div style={{ ...s.sigField, flex: '0 1 200px' }}>
                                   <label style={s.sigLabel}>REVIEW DATE</label>
                                   <div style={{ ...s.inputIconWrap, width: '100%' }}>
                                     <Calendar size={16} color="#64748b" />
                                     <input 
                                       type="date" 
                                       style={{ ...s.premiumTi, cursor: 'pointer' }} 
                                       value={reviewerVerifyDate} 
                                       onChange={e => setReviewerVerifyDate(e.target.value)} 
                                     />
                                   </div>
                                 </div>
                               </div>
                               
                               <div style={{ display: 'flex', gap: 15, justifyContent: 'flex-end', marginTop: 10 }}>
                                 <button style={{ ...s.shortPremiumBtn, background: '#64748b', padding: '10px 25px' }} onClick={() => setReviewerAction(null)}>Back</button>
                                 <button style={{ ...s.shortPremiumBtn, padding: '10px 30px' }} onClick={() => handleReviewDecision('Accepted')}>
                                   <CheckSquare size={18} /> Confirm Approval & Close Audit
                                 </button>
                               </div>
                            </div>
                          ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 20, flex: 1 }}>
                               <h4 style={{ color: '#dc2626', marginBottom: 10, display: 'flex', alignItems: 'center', gap: 8 }}>
                                 <XCircle size={20} /> REJECTING TO AUDITOR
                               </h4>
                               <div style={s.sigField}>
                                 <label style={s.sigLabel}>REJECTION COMMENTS (MANDATORY)</label>
                                 <textarea 
                                   style={{ ...s.areaTiSmall, minHeight: 120 }} 
                                   placeholder="Why are you rejecting this report?" 
                                   value={refusalComments} 
                                   onChange={e => setRefusalComments(e.target.value)} 
                                 />
                               </div>
                               <div style={{ display: 'flex', gap: 15, justifyContent: 'flex-end', marginTop: 10 }}>
                                 <button style={{ ...s.shortPremiumBtn, background: '#64748b', padding: '10px 25px' }} onClick={() => setReviewerAction(null)}>Back</button>
                                 <button style={{ ...s.shortPremiumBtn, background: '#ef4444', padding: '10px 30px' }} onClick={() => handleReviewDecision('Rejected')}>
                                   <Send size={18} /> Submit Rejection to Auditor
                                 </button>
                               </div>
                            </div>
                          )}
                       </div>
                     )}
                  </div>
                )}


                {(selectedAudit.execution_data?.reviewerDecision === 'Accepted' && (selectedAudit.status === 'decision_pending' || selectedAudit.status === 'closed')) && (
                  <div style={{ marginTop: 30, padding: '25px', background: '#eff6ff', border: '1.5px solid #1e3a8a', position: 'relative' }}>
                     <h4 style={{ margin: '0 0 15px', fontSize: 18, fontWeight: 900, color: '#1e3a8a', textTransform: 'uppercase', letterSpacing: '0.05em' }}>AUDIT NC CLOSED SUCCESSFULLY</h4>
                     <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 14, color: '#1e293b' }}>
                        <div><strong style={{ color: '#1e3a8a', fontWeight: 700, width: 120, display: 'inline-block' }}>Closed Date:</strong> {formatDate(selectedAudit.execution_data?.reviewerDate || new Date())}</div>
                        <div><strong style={{ color: '#1e3a8a', fontWeight: 700, width: 120, display: 'inline-block' }}>Auditees:</strong> {getAuditeeDisplayNames(selectedAudit)}</div>
                        <div><strong style={{ color: '#1e3a8a', fontWeight: 700, width: 120, display: 'inline-block' }}>Lead Auditor:</strong> {getAuditorDisplayNames(selectedAudit)}</div>
                     </div>
                  </div>
                )}

               {/* AUDITOR ACTIONS */}
               {currentUserRole === 'auditor' && (
                 <div style={{ display: 'flex', flexDirection: 'column', gap: 20, marginTop: 30, width: '100%' }}>
                    {/* TOP ROW: Send Checklist to Auditee (Right Aligned) */}
                    {['not_sent', 'closed', 'report_generated'].includes((selectedAudit.status || "").toLowerCase()) && (
                       <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                          <button style={s.shortPremiumBtn} onClick={() => { if(findings.length===0) return alert("No findings found."); handleSendToAuditee(); }}>
                             <Send size={16} /> Send to Auditee
                          </button>
                       </div>
                    )}
                    
                    {/* BOTTOM ROW: Download NC Report (Centered) */}
                    <div style={{ display: 'flex', justifyContent: 'center' }}>
                       <button 
                         style={{ ...s.shortPremiumBtn, background: 'linear-gradient(135deg, #dc2626 0%, #991b1b 100%)', boxShadow: '0 4px 12px rgba(220, 38, 38, 0.2)' }} 
                         onClick={() => {
                           const ncOnly = findings.filter(f => (f.category || "").toLowerCase().includes("nonconformity") || (f.category || "").toLowerCase() === 'nc');
                           if (ncOnly.length === 0) return alert("No NCs found to download.");
                           handleDownloadNCReport(ncOnly);
                         }}
                       >
                          <DownloadCloud size={16} /> Download NC Report (PDF)
                       </button>
                    </div>
                 </div>
               )}

               {/* NON-AUDITOR DOWNLOAD (Stay centered if not Auditor) */}
               {currentUserRole !== 'auditor' && (
                  <div style={{ display: 'flex', justifyContent: 'center', marginTop: 30 }}>
                     <button 
                       style={{ ...s.shortPremiumBtn, background: 'linear-gradient(135deg, #dc2626 0%, #991b1b 100%)', boxShadow: '0 4px 12px rgba(220, 38, 38, 0.2)' }} 
                       onClick={() => {
                         const ncOnly = findings.filter(f => (f.category || "").toLowerCase().includes("nonconformity") || (f.category || "").toLowerCase() === 'nc');
                         if (ncOnly.length === 0) return alert("No NCs found to download.");
                         handleDownloadNCReport(ncOnly);
                       }}
                     >
                        <DownloadCloud size={16} /> Download NC Report (PDF)
                     </button>
                  </div>
               )}
            </div>
          )}
      </div>
    </div>
  );
}

const ExpandableText = ({ text, wordLimit = 40 }) => {
  const [expanded, setExpanded] = React.useState(false);
  if (!text) return null;
  const words = text.split(/\s+/);
  if (words.length <= wordLimit) return <div style={{ fontSize: 12, color: '#475569', lineHeight: 1.5 }}>{text}</div>;
  return (<div style={{ fontSize: 12, color: '#475569', lineHeight: 1.5 }}>{expanded ? text : words.slice(0, wordLimit).join(" ") + "..."} <button onClick={() => setExpanded(!expanded)} style={s.showMoreBtn}>{expanded ? "Show Less" : "Show More"}</button></div>);
};

function StatusBadge({ status }) {
  const map = { 
    'not_sent': { l: 'Not Sent', b: '#f8fafc', c: '#64748b' }, 
    'closed': { l: 'Not Sent', b: '#f8fafc', c: '#64748b' }, 
    'waiting_for_auditee': { l: 'Awaiting Response', b: '#fffbeb', c: '#854d0e' }, 
    'responded_by_auditee': { l: 'Responded', b: '#f0fdf4', c: '#166534' }, 
    'sent_to_reviewer': { l: 'Under Review', b: '#eff6ff', c: '#1e40af' }, 
    'decision_pending': { l: 'Final Decision', b: '#f0fdf4', c: '#16a34a' } 
  };
  const st = map[status] || { l: status, b: '#f8fafc', c: '#64748b' };
  return <span style={{ fontSize: 10, fontWeight: 800, padding: '4px 12px', borderRadius: 20, background: st.b, color: st.c, border: `1px solid ${st.c}30`, textTransform: 'uppercase', letterSpacing: '0.025em' }}>{st.l}</span>;
}

function CatBadge({ cat }) {
  const safeCat = (cat || "").toLowerCase();
  const isNC = safeCat.includes("nonconformity") || safeCat === "nc";
  const isOB = safeCat.includes("observation") || safeCat === "ob";
  const isOPP = safeCat.includes("opportunities") || safeCat === "ofi";
  const isComp = safeCat.includes("compliance");

  let bg = "#f1f5f9", co = "#475569";
  if (isNC) { bg = "#fee2e2"; co = "#dc2626"; }
  else if (isOB) { bg = "#ffedd5"; co = "#b45309"; }
  else if (isComp) { bg = "#dcfce7"; co = "#16a34a"; }
  else if (isOPP) { bg = "#eff6ff"; co = "#1e40af"; }

  return (
    <span style={{ 
      fontSize: 10, fontWeight: 900, padding: "4px 12px", borderRadius: 8, 
      background: bg, color: co, textTransform: 'uppercase', 
      boxShadow: '0 2px 4px rgba(0,0,0,0.05)', border: `1px solid ${co}20`,
      display: 'inline-block', whiteSpace: 'nowrap'
    }}>{cat || "—"}</span>
  );
}

const s = {
  heroTitle: { fontSize: 32, fontWeight: 900, color: "#1e3a8a", margin: 0, letterSpacing: '-0.03em' },
  heroSubtitle: { color: "#64748b", fontSize: 16, marginTop: 8, fontWeight: 500 },
  menuGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 30, maxWidth: 900, margin: '0 auto' },
  menuCard: { background: "#fff", borderRadius: 24, padding: "40px", border: "1px solid #e2e8f0", cursor: "pointer", transition: "all 0.3s ease", display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", boxShadow: '0 4px 6px -1px rgba(0,0,0,0.02)' },
  iconCircle: { width: 80, height: 80, borderRadius: "24px", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 20, boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.05)' },
  menuCardTitle: { fontSize: 22, fontWeight: 900, color: "#1e3a8a", margin: "0 0 12px", letterSpacing: '-0.02em' },
  menuCardDesc: { fontSize: 14, color: "#64748b", margin: 0, lineHeight: 1.6 },
  listHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 30 },
  searchWrap: { background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12, padding: '8px 16px', display: 'flex', alignItems: 'center', gap: 10, width: 300 },
  searchInput: { border: 'none', outline: 'none', fontSize: 14, width: '100%' },
  backBtnSmall: { border: 'none', background: 'none', color: '#1e3a8a', fontWeight: 700, cursor: 'pointer', display: 'flex', gap: 6 },
  tabsRow: { display: 'flex', gap: 20, borderBottom: '1px solid #e2e8f0', marginBottom: 25, overflowX: 'auto' },
  tabBtn: { padding: '12px 16px', border: 'none', background: 'none', fontWeight: 700, fontSize: 13, cursor: 'pointer', whiteSpace: 'nowrap' },
  badge: { background: '#f1f5f9', color: '#64748b', fontSize: 10, padding: '2px 6px', borderRadius: 6, marginLeft: 6 },
  auditList: { display: 'flex', flexDirection: 'column', gap: 10 },
  auditCard: { background: '#fff', padding: '16px 24px', borderRadius: 16, border: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' },
  cardLeft: { display: 'flex', gap: 16, alignItems: 'center' },
  unitIcon: { background: '#eff6ff', width: 40, height: 40, borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center' },
  cardUnit: { margin: 0, fontSize: 15, fontWeight: 800, color: '#1e293b' },
  cardMeta: { margin: 0, fontSize: 12, color: '#64748b' },
  cardRight: { display: 'flex', alignItems: 'center', gap: 15 },
  emptyState: { padding: 40, textAlign: 'center', color: '#94a3b8' },
  detailHeader: { marginBottom: 35 },
  detailInfo: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 15 },
  detailTitleGroup: {},
  detailTitle: { margin: 0, fontSize: 32, fontWeight: 900, color: '#1e3a8a', letterSpacing: '-0.02em' },
  detailSub: { margin: '4px 0 0', fontSize: 14, color: '#64748b', fontWeight: 600 },
  workspaceWide: { maxWidth: '100%', margin: '0 auto', padding: '0 5px' },
  tableCard: { background: '#fff', border: '1px solid #000', overflow: 'hidden', marginBottom: 40 },
  cardHeader: { padding: '16px 20px', borderBottom: '1px solid #000', display: 'flex', justifyContent: 'space-between' },
  cardHeading: { margin: 0, fontSize: 16, fontWeight: 900, color: '#1e293b' },
  countBadge: { fontSize: 11, fontWeight: 800, color: '#6366f1', background: '#e0e7ff', padding: '2px 8px', borderRadius: 20, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', lineHeight: 1, minWidth: 24 },
  tableScroll: { overflowX: 'auto' },
  findingsTable: { width: '100%', borderCollapse: 'collapse', border: '1px solid #000' },
  th: { textAlign: 'left', padding: '12px 15px', fontSize: 11, fontWeight: 900, color: '#fff', background: '#1e3a8a', borderBottom: '2px solid #000', borderRight: '1px solid #000', textTransform: 'uppercase' },
  tableRow: { borderBottom: '1px solid #000' },
  td: { padding: '20px', fontSize: 13, verticalAlign: 'top', borderBottom: '1px solid #000', borderRight: '1px solid #000' },
  noBadge: { background: '#f1f5f9', padding: '4px 10px', borderRadius: 6, fontWeight: 900, color: '#1e3a8a', fontSize: 12 },
  clauseTitle: { fontWeight: 900, color: '#1e3a8a', fontSize: 14, marginBottom: 4 },
  metaRow: { display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4, marginTop: 8 },
  metaLabel: { fontSize: 10, fontWeight: 900, color: '#1e3a8a', textTransform: 'uppercase' },
  metaVal: { fontSize: 13, color: '#1e293b', fontWeight: 600, marginLeft: 0 },
  reqBox: { fontSize: 13, color: '#1e293b', fontWeight: 600, margin: '4px 0 10px 0', lineHeight: 1.5 },
  findingBox: { padding: '4px 0', background: 'none', border: 'none', borderRadius: 0, margin: '4px 0 10px 0' },
  responseView: { fontSize: 13, color: '#000', fontWeight: 600, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', wordBreak: 'break-word' },
  naBadge: { fontSize: 10, color: '#94a3b8', fontStyle: 'italic', background: '#f8fafc', padding: '2px 8px', borderRadius: 4 },
  attachmentRow: { marginTop: 8, fontSize: 11, color: '#2563eb', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 },
  showMoreBtn: { background: 'none', border: 'none', color: '#2563eb', cursor: 'pointer', fontSize: 11, fontWeight: 900, textDecoration: 'underline', padding: 0 },
  riskBadge: { fontSize: 10, fontWeight: 900, padding: '2px 8px', borderRadius: 4 },
  premiumActionArea: { padding: '30px', background: '#f8fafc', borderTop: '1px solid #000' },
  actionGroup: { display: 'flex', flexDirection: 'column', gap: 20 },
  actionInfo: { display: 'flex', alignItems: 'center', gap: 10, background: '#eff6ff', padding: '12px 20px', border: '1px solid #000' },
  actionText: { fontSize: 14, color: '#1e40af', fontWeight: 600 },
  premiumBtn: { padding: '16px 40px', borderRadius: 12, border: 'none', color: '#fff', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 12, fontSize: 16, textTransform: 'uppercase', letterSpacing: '0.05em', background: '#10b981', transition: 'all 0.3s ease', width: 'fit-content' },
  shortPremiumBtn: { padding: '10px 20px', borderRadius: 10, border: 'none', color: '#fff', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, transition: 'transform 0.2s ease', background: 'linear-gradient(135deg, #1e3a8a 0%, #1e40af 100%)', boxShadow: 'none', width: 'fit-content' },
  signatureBox: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 40, background: '#fff', padding: '30px 40px', border: '1px solid #000', marginTop: 0, boxSizing: 'border-box' },
  sigField: { display: 'flex', flexDirection: 'column', gap: 8 },
  sigLabel: { fontSize: 10, fontWeight: 700, color: '#1e3a8a', letterSpacing: '0.1em', textTransform: 'uppercase' },
  inputIconWrap: { display: 'flex', alignItems: 'center', gap: 12, background: '#f8fafc', border: '1px solid #000', borderRadius: 10, padding: '0 15px', width: 300, transition: 'all 0.3s ease' },
  premiumTi: { border: 'none', background: 'none', padding: '12px 0', fontSize: 15, fontWeight: 600, color: '#1e293b', outline: 'none', width: '100%' },
  premiumFileBtn: { width: 180, height: 100, border: '2px dashed #000', borderRadius: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', background: '#f8fafc', transition: 'all 0.3s ease', overflow: 'hidden', position: 'relative' },
  sigPreview: { width: '100%', height: '100%', objectFit: 'contain', background: '#fff' },
  sigPlaceholder: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, color: '#64748b', fontSize: 11, fontWeight: 800 },
  coordBanner: { display: 'flex', alignItems: 'center', gap: 12, background: '#f1f5f9', padding: '15px 25px', borderRadius: 0, color: '#475569', fontSize: 14, border: '1px solid #000' },
  finalBanner: { display: 'flex', alignItems: 'center', gap: 20, background: '#f0fdf4', padding: '25px', borderRadius: 0, border: '1px solid #16a34a' },
  bannerIcon: { width: 60, height: 60, borderRadius: 0, background: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '2px solid #065f46' },
  bannerTitle: { margin: '0 0 4px', fontSize: 18, fontWeight: 900, color: '#065f46' },
  bannerText: { margin: 0, fontSize: 14, color: '#065f46', opacity: 0.8 },
  areaTiSmall: { padding: '10px 15px 20px 20px', border: 'none', background: 'none', fontSize: 13, width: '100%', height: '100%', minHeight: 180, outline: 'none', color: '#1e293b', resize: 'vertical', display: 'block', overflowY: 'auto', boxSizing: 'border-box', overflowWrap: 'anywhere', wordBreak: 'break-word' },
 bitumenFix: { display: 'none' },
  nonEditableTd: { background: '#f8fafc' },
  dateDisplay: { padding: '10px 15px', background: '#f8fafc', borderRadius: 10, border: '1px solid #000', fontSize: 14, fontWeight: 600, color: '#1e293b', display: 'flex', alignItems: 'center', gap: 10, outline: 'none' },
  submissionInfoPanel: { padding: '30px', background: '#fff', borderRadius: 0, border: '1px solid #000', display: 'flex', justifyContent: 'space-between', marginBottom: 20 },
  infoSide: { display: 'flex', flexDirection: 'column', gap: 12 },
  panelHeading: { margin: '0 0 15px', fontSize: 20, fontWeight: 700, color: '#1e3a8a', borderBottom: '2px solid #1e3a8a', paddingBottom: 10, width: 'fit-content', textTransform: 'uppercase', letterSpacing: '0.02em' },
  infoRow: { display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, color: '#475569' },
  visualSide: { display: 'flex', gap: 15 },
  visualItem: { display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'center' },
  visLabel: { fontSize: 10, fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase' },
  visImg: { height: 80, width: 120, objectFit: 'contain', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 10 },
  viewFileBtn: { background: '#eff6ff', border: '1px solid #bfdbfe', color: '#1e40af', fontSize: 10, fontWeight: 800, padding: '4px 8px', borderRadius: 6, cursor: 'pointer', display: 'flex', alignItems: 'center' },
  disabledField: { fontSize: 12, color: '#475569', fontStyle: 'italic', textAlign: 'center', fontWeight: 900, width: '100%' },
  fieldDivider: { borderTop: '1px solid #000', margin: '12px -20px' },
};
