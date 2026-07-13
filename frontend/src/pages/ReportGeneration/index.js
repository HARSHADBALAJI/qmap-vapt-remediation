import React, { useState, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import ReportPDFDownload from "./ReportPDFDownload";
import ReportBuilder from "./ReportBuilder";
import ReportPreview from "./ReportPreview";
import InternalReportBuilder from "./InternalReportBuilder";
import InternalReportPreview from "./InternalReportPreview";
import TrackingModule from "./TrackingModule";
import { ClipboardList, MonitorCheck, ArrowRight, ChevronLeft, FileText } from "lucide-react";
import { useDynamicMasterData } from '../../hooks/useDynamicMasterData';
import { useAudit } from "../../context/AuditContext";
import API from "../../api/axios";

export default function ReportGeneration() {
  const navigate = useNavigate();
  const location = useLocation();
  const { activeContext, effectiveRole } = useAudit();
  const { hqFunctions } = useDynamicMasterData();
  const [audits, setAudits] = useState([]);
  const [loading, setLoading] = useState(true);
  
  const [selectedAudit, setSelectedAudit] = useState(null);
  const [metaData, setMetaData] = useState(null);
  const [previewData, setPreviewData] = useState(null);
  const [profiles, setProfiles] = useState({});
  
  const [viewMode, setViewMode] = useState("menu");
  const [genStep, setGenStep] = useState(0);
  const [activeAuditTypeTab, setActiveAuditTypeTab] = useState(() => {
    const roleStr = (localStorage.getItem("userRole") || "").toLowerCase();
    if (roleStr.includes("internal qa manager") || roleStr.includes("auditor")) return "internal";
    if (roleStr.includes("hq function") || roleStr.includes("coordinator")) return "hq";
    return "internal";
  });
  const [activeReportStatusTab, setActiveReportStatusTab] = useState("all");

  const userRole = (effectiveRole || localStorage.getItem("userRole") || "").toLowerCase();
  const isSuperAdmin = userRole === 'super admin';
  const isReviewer = userRole.includes("qa manager") || userRole.includes("hq") || isSuperAdmin;

  useEffect(() => {
    fetchAudits();
    const params = new URLSearchParams(location.search);
    const mode = params.get('mode');
    
    // Security check for Report Generation mode
    const r = (effectiveRole || localStorage.getItem("userRole") || "").toLowerCase();
    const isAuditor = r.includes("auditor");
    const isManager = r.includes("qa manager");
    if (mode === 'report' && !isAuditor && !isManager && !isSuperAdmin) {
      alert("Access Denied: Report Generation is restricted to Auditors and QA Managers.");
      navigate("/dashboard");
      return;
    }

    if (mode === 'report') setViewMode("generation");
    if (mode === 'response') setViewMode("tracking");
  }, [location.search, activeContext]);

  const fetchAudits = React.useCallback(async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const res = await API.get('/audit/slots/', {
        headers: { Authorization: `Token ${localStorage.getItem("token")}` }
      });
      const data = res.data;
      const email = (localStorage.getItem("userEmail") || "").toLowerCase().trim();
      const username = (localStorage.getItem("username") || "").toLowerCase().trim();

      const filtered = data.filter(s => {
        const rawRole = (effectiveRole || localStorage.getItem("userRole") || "").toLowerCase();
        const fullRole = localStorage.getItem("userRole") || "";
        const isHQManager = rawRole === "hq qa manager" || rawRole === "qa manager" || activeContext?.base_role === 'hq_qa_manager';
        const isInternalManager = rawRole.includes("internal qa manager");
        const isHQStakeholder = fullRole.includes("(HQ Project)") || fullRole.startsWith("Dept ");

        const auditorList = Array.from(new Set(Array.isArray(s.auditor) ? s.auditor : [s.auditor]))
          .filter(Boolean)
          .map(e => String(e).toLowerCase().trim());
        const isAuditor = (auditorList.includes(email) || auditorList.includes(username)) && rawRole.includes("auditor");

        const slotUnitName = String(s.business_unit_name || s.unit_name || s.department || "").toLowerCase().trim();
        const userUnitName = String(activeContext?.unit_name || activeContext?.unit?.name || localStorage.getItem("lastContextName") || localStorage.getItem("userUnit") || "").toLowerCase().trim();
        const isInternalAudit = s.audit_type === 'internal';
        
        const slotProject = slotUnitName.split(' — ')[0];
        const userProject = userUnitName.split(' — ')[0];

        const isUnitMatch = (slotUnitName !== "" && userUnitName !== "" && (slotUnitName === userUnitName || slotProject === userProject));
        const isDeptOfProject = (isHQStakeholder && (userUnitName.startsWith(slotUnitName + ' — ') || slotUnitName === userProject));
        const isAuditee = isUnitMatch || isDeptOfProject || String(s.requested_by || "").toLowerCase() === email || String(s.requested_by || "").toLowerCase() === username;

        const status = (s.status || "").toLowerCase();
        const isTrackingStatus = [
          'not_sent', 'waiting_for_auditee', 'responded_by_auditee', 
          'sent_to_reviewer', 'decision_pending', 'auditee_reply'
        ].includes(status);
        
        const isClosed = status === "closed" || status === "report_generated" || isTrackingStatus;
        
        const currentView = new URLSearchParams(window.location.search).get('mode') || viewMode;
        const isTrackingView = currentView === "tracking" || currentView === "response";
        const isGenView = currentView === "generation" || currentView === "report";

        if (isGenView && !isClosed) return false;
        if (isTrackingView && !isClosed) return false;

        const isInternalFlow = s.audit_type === 'internal';
        const isHQFlow = s.audit_type === 'hq';
        const isHQFunctionFlow = isHQFlow && hqFunctions.map(f => f.toLowerCase()).includes(slotUnitName);
        const isHQProjectFlow = isHQFlow && !isHQFunctionFlow;

        let isRelevant = false;

        if (isSuperAdmin) {
          isRelevant = true;
        } else if (isTrackingView) {
          if (isAuditor) isRelevant = true;
          else if (isHQManager || isInternalManager) {
            const isSentToReviewer = !!s.execution_data?.sentToReviewer || status === 'sent_to_reviewer' || status === 'decision_pending';
            const hasDecision = !!s.execution_data?.reviewerDecision;
            if (isSentToReviewer || hasDecision) isRelevant = true;
          }
          else if (isAuditee) {
            const isSentToAuditeeM5 = Boolean(s.sent_to_auditee_m5 || s.execution_data?.sentToAuditeeModule5 || status === 'waiting_for_auditee');
            const isSentToAuditeeM3 = Boolean(s.sent_to_auditee || s.execution_data?.sentToAuditee);
            if (isSentToAuditeeM5 || isSentToAuditeeM3 || status === 'auditee_reply' || status === 'responded_by_auditee') {
              isRelevant = true;
            }
          }
          if (status === 'closed' || status === 'not_sent') {
            if (isAuditor) isRelevant = true;
          }
        } else {
          if (isAuditor) isRelevant = true;
          if (isHQManager && (isHQFunctionFlow || isHQProjectFlow)) isRelevant = true;
          if (isInternalManager && isInternalFlow) isRelevant = true;
        }

        return isRelevant;
      });
      setAudits(filtered);
      fetchProfiles();
    } catch (err) {
      console.error("Failed to fetch audits", err);
    } finally {
      setLoading(false);
    }
  }, [activeContext, viewMode, hqFunctions]);

  const fetchProfiles = async () => {
    try {
      const [auditorRes, auditeeRes] = await Promise.all([
        API.get("/auditors/", { headers: { "Authorization": `Token ${localStorage.getItem("token")}` } }),
        API.get("/auditees/", { headers: { "Authorization": `Token ${localStorage.getItem("token")}` } })
      ]);
      
      const pMap = {};
      const allUsers = [...(auditorRes.data || []), ...(auditeeRes.data || [])];

      allUsers.forEach(u => {
        const email = (u.email || '').toLowerCase().trim();
        if (!email) return;

        let fullName = (u.full_name || '').trim();
        if (!fullName || fullName === email) {
          const first = (u.first_name || '').trim();
          const last = (u.last_name || '').trim();
          if (first || last) fullName = `${first} ${last}`.trim();
        }

        if (fullName && fullName !== email) {
          pMap[email] = fullName;
          pMap[email.split('@')[0]] = fullName;
        }
      });
      setProfiles(pMap);
    } catch (e) {
      console.error("Error fetching profiles:", e);
    }
  };

  const handleSelectAudit = async (audit, silent = false) => {
    const roleForCheck = (effectiveRole || localStorage.getItem("userRole") || "").toLowerCase();
    const isReviewer = roleForCheck.includes("qa manager") || roleForCheck.includes("hq");

    if (!roleForCheck.includes("auditor") && !isReviewer && !roleForCheck.includes("super admin") && viewMode === "generation" && !silent) {
       alert("Access Denied: The Report Generation suite is restricted to the Auditor and QA Managers.");
       return;
    }

    // Lead Auditor Enforcement
    const email = (localStorage.getItem("userEmail") || "").toLowerCase().trim();
    const username = (localStorage.getItem("username") || "").toLowerCase().trim();
    
    const auditorList = Array.isArray(audit.auditor) ? audit.auditor.map(e => String(e).toLowerCase().trim()) : [];
    const leadInSlot = (audit.lead_auditor || "").toLowerCase().trim();
    
    // Lead is either the explicit lead_auditor field OR the first person in the auditor list
    const isLeadAuditor = leadInSlot === email || leadInSlot === username || (auditorList.length > 0 && (auditorList[0] === email || auditorList[0] === username));
    
    if (viewMode === "generation" && roleForCheck.includes("auditor") && !isLeadAuditor && !silent) {
       alert("The audit report is in progress, you will see once the audit is submitted.");
       return;
    }

    let fullAudit = audit;
    try {
      const auditRes = await API.get(`/audit/slots/${audit.id}/`, {
        headers: { Authorization: `Token ${localStorage.getItem("token")}` }
      });
      fullAudit = auditRes.data;
    } catch (err) { console.warn(err); }
    
    setSelectedAudit(fullAudit);
    let currentMeta = {};
    try {
      const res = await API.get(`/audit/slots/${audit.id}/report_meta/`, {
        headers: { Authorization: `Token ${localStorage.getItem("token")}` }
      });
      currentMeta = res.data;
    } catch (err) { console.warn(err); }
    setMetaData(currentMeta);

    if (!silent) {
      // Determine if this is an HQ Project Audit
      const slotUnitName = String(fullAudit.business_unit_name || fullAudit.unit_name || "").toLowerCase().trim();
      const isInternalFlow = fullAudit.audit_type === 'internal' || (fullAudit.unit_name || "").includes(" — ");
      const isHQFunctionFlow = (fullAudit.audit_type === 'hq' || !isInternalFlow) && hqFunctions.map(f => f.toLowerCase()).includes(slotUnitName);
      const isHQProjectFlow = fullAudit.audit_type === 'hq' || (!isInternalFlow && !isHQFunctionFlow);

      const isAuditorRole = roleForCheck.includes("auditor");
      const isReviewerRole = roleForCheck.includes("qa manager") || roleForCheck.includes("hq") || roleForCheck.includes("super admin");

      // Block Reviewer if it's a completely fresh report (not yet sent and not yet rejected)
      const isNeverSent = !currentMeta.is_sent_to_reviewer && !currentMeta.reviewer_decision;

      if (isReviewerRole && isNeverSent && !roleForCheck.includes("super admin") && !silent) {
         alert("Access restricted: The Auditor is still preparing the initial report. It will be available for your review once they formally submit it.");
         return;
      }

      let shouldShowPreview = false;
      if (isReviewerRole) {
         shouldShowPreview = true; // Reviewers always go straight to the read-only/review preview
      } else if (isAuditorRole) {
         // Auditor sees preview if it's submitted and pending review/accepted
         if (currentMeta.is_sent_to_reviewer && currentMeta.reviewer_decision !== 'Rejected') {
            shouldShowPreview = true;
         } else {
            // If they are still working on it, default to preview ONLY if they explicitly saved it previously
            shouldShowPreview = !!currentMeta.is_preview_saved;
         }
      }

      if (shouldShowPreview) {
         let pMap = {};
          try {
             const [auditorRes, auditeeRes] = await Promise.all([
                API.get("/auditors/", { headers: { "Authorization": `Token ${localStorage.getItem("token")}` } }),
                API.get("/auditees/", { headers: { "Authorization": `Token ${localStorage.getItem("token")}` } })
             ]);
             
             const auditorDataList = auditorRes.data || [];
             const auditeeDataList = auditeeRes.data || [];
             const allUsers = [...auditorDataList, ...auditeeDataList];

             allUsers.forEach(u => {
                const email = (u.email || '').toLowerCase().trim();
                if (!email) return;

                let fullName = (u.full_name || '').trim();
                if (!fullName || fullName === email) {
                   const first = (u.first_name || '').trim();
                   const last = (u.last_name || '').trim();
                   if (first || last) fullName = `${first} ${last}`.trim();
                }

                if (fullName && fullName !== email) {
                   pMap[email] = fullName;
                   pMap[email.split('@')[0]] = fullName;
                }
             });
          } catch(e) { console.error("Error fetching names:", e); }
         
         setPreviewData({ formData: currentMeta, profiles: pMap });
         setGenStep(3); 
      } else {
         setGenStep(1);
      }
    }
  };

  const isForcedMode = new URLSearchParams(location.search).has('mode');
  const activeMode = new URLSearchParams(location.search).get('mode');

  return (
    <div style={s.page}>
      <header style={s.header}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <h1 style={s.headerTitle}>L & T Construction</h1>
          <span style={{ color: 'rgba(255,255,255,0.7)', fontSize: '0.9rem' }}>| {activeMode === 'report' ? 'Report Generation' : 'Findings Response & Closure'}</span>
        </div>
        <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
          <button onClick={() => navigate("/dashboard")} style={s.logoutBtn}>Back to Dashboard</button>
        </div>
      </header>

      <div style={s.main}>
        <div style={{ marginBottom: 32 }}>
           {!isForcedMode && viewMode !== "menu" && (
             <button onClick={() => setViewMode("menu")} style={s.backToMenuBtn}>
                <ChevronLeft size={16} /> Back to Selection Menu
             </button>
           )}
           <h2 style={s.pageTitle}>{viewMode === 'generation' ? 'Module 4: Analysis & Reporting' : 'Module 5: Findings Response & Closure'}</h2>
           <p style={s.pageSubtitle}>
              {viewMode === 'generation' 
                ? 'Compile metadata, generate AI executive summaries, and export final L&T formatted PDF Audit Reports.' 
                : 'Track Non-conformities, manage Auditee responses, and monitor real-time escalation matrix levels.'}
           </p>
        </div>

         {viewMode === "menu" && !isForcedMode && (
          <div style={s.menuGrid}>
             {(userRole === "auditor" || userRole.includes("qa manager") || isSuperAdmin) && (
               <div style={s.menuCard} onClick={() => setViewMode("generation")}>
                  <div style={s.iconCircle}><ClipboardList size={48} color="#1e3a8a" /></div>
                  <h3 style={s.menuCardTitle}>Report Generation</h3>
                  <p style={s.menuCardDesc}>
                     Compile metadata, generate AI summaries, and export final L&T formatted PDF Audit Reports.
                  </p>
                  <div style={s.arrowLink}>Open Report Suite <ArrowRight size={18} /></div>
               </div>
             )}

             <div style={s.menuCard} onClick={() => setViewMode("tracking")}>
                <div style={{ ...s.iconCircle, background: "#ecfdf5", border: "1px solid #d1fae5" }}><MonitorCheck size={48} color="#059669" /></div>
                <h3 style={s.menuCardTitle}>Findings Response</h3>
                <p style={s.menuCardDesc}>
                   Track Non-conformities, manage Auditee responses, and monitor real-time escalation levels.
                </p>
                <div style={{ ...s.arrowLink, color: "#059669" }}>Launch Response Desk <ArrowRight size={18} /></div>
             </div>
          </div>
        )}

        {viewMode === "generation" && (
           <>
             {genStep === 0 && (
               <div style={s.listWrap}>
                  <div style={{ display: "flex", flexDirection: "column", gap: 16, marginBottom: 24 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <h3 style={{ fontSize: 20, fontWeight: 700, color: "#1e3a5f", margin: 0 }}>Report Generation Dashboard</h3>
                      
                      {/* Audit Type Toggle */}
                      <div style={{ display: "flex", gap: 8, background: "#f1f5f9", padding: 4, borderRadius: 12 }}>
                        {["internal", "hq"].map(type => {
                          const isActive = activeAuditTypeTab === type;
                          return (
                            <button 
                              key={type} 
                              onClick={() => setActiveAuditTypeTab(type)}
                              style={{
                                background: isActive ? "#fff" : "transparent",
                                border: "none", padding: "8px 24px", fontSize: 13, fontWeight: 700, cursor: "pointer",
                                color: isActive ? "#1e3a8a" : "#64748b",
                                borderRadius: 8,
                                boxShadow: isActive ? "0 2px 4px rgba(0,0,0,0.05)" : "none",
                                transition: "all 0.2s"
                              }}
                            >
                              {type === "internal" ? "Internal Audits" : "HQ Audits"}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Report Status Toggle */}
                    <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 4 }}>
                      {(isReviewer ? [
                        { id: "all", label: "All" },
                        { id: "under_review", label: "Under Review" },
                        { id: "closed", label: "Closed" }
                      ] : [
                        { id: "all", label: "All Closed Audits" },
                        { id: "in_progress", label: "In Progress" },
                        { id: "sent", label: "Sent to Reviewer" },
                        { id: "finalized", label: "Finalized" }
                      ]).map(tab => {
                        const isActive = activeReportStatusTab === tab.id;
                        return (
                          <button 
                            key={tab.id} 
                            onClick={() => setActiveReportStatusTab(tab.id)}
                            style={{
                              background: isActive ? "#1e3a8a" : "#fff",
                              border: isActive ? "1px solid #1e3a8a" : "1px solid #e2e8f0", 
                              padding: "6px 20px", fontSize: 12, fontWeight: 700, cursor: "pointer",
                              color: isActive ? "#fff" : "#64748b",
                              borderRadius: 20,
                              transition: "all 0.2s",
                              whiteSpace: "nowrap"
                            }}
                          >
                            {tab.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {loading ? <p>Loading eligible audits...</p> : (
                    (() => {
                      const isReviewerRole = userRole.includes("qa manager") || userRole.includes("hq") || isSuperAdmin;
                      
                      const filtered = audits.filter(a => {
                        // 1. Filter by Audit Type
                        // Internal audits are those with 'internal' type AND a department separator ' — '
                        const isInternal = a.audit_type === 'internal';
                        const isHQ = a.audit_type === 'hq';
                        const typeMatch = activeAuditTypeTab === 'internal' ? isInternal : isHQ;
                        if (!typeMatch) return false;

                        // 2. Filter by Report Status
                        const meta = a.report_meta_info;

                        // Reviewer Logic
                        if (isReviewerRole) {
                           const isSent = meta && meta.is_sent_to_reviewer;
                           const isAccepted = meta && meta.reviewer_decision === 'Accepted';
                           const isPending = isSent && meta.reviewer_decision === 'Pending';

                           if (activeReportStatusTab === 'all') return isSent || isAccepted;
                           if (activeReportStatusTab === 'under_review') return isPending;
                           if (activeReportStatusTab === 'closed') return isAccepted;
                           return isSent || isAccepted;
                        }

                        // Auditor Logic
                        if (activeReportStatusTab === 'all') return true;
                        
                        if (activeReportStatusTab === 'in_progress') {
                          return meta && meta.is_preview_saved && !meta.is_sent_to_reviewer;
                        }
                        if (activeReportStatusTab === 'sent') {
                          return meta && meta.is_sent_to_reviewer && meta.reviewer_decision !== 'Accepted';
                        }
                        if (activeReportStatusTab === 'finalized') {
                          return meta && meta.reviewer_decision === 'Accepted';
                        }
                        return true;
                      });

                      if (filtered.length === 0) return (
                        <div style={{ textAlign: "center", padding: "60px 40px", background: "#f8fafc", borderRadius: 16, border: "2px dashed #e2e8f0" }}>
                          <p style={{ color: "#94a3b8", fontSize: 15, margin: 0 }}>
                            No audits found matching these filters.
                          </p>
                        </div>
                      );

                      return filtered.map(a => (
                        <div key={a.id} style={{ ...s.auditCard, flexDirection: "column", alignItems: "flex-start", gap: 12, position: "relative", padding: "16px 24px 20px" }} onClick={() => handleSelectAudit(a)}>
                           {/* Top Badge Row */}
                           <div style={{ display: "flex", justifyContent: "space-between", width: "100%", alignItems: "center" }}>
                              <span style={{ 
                                fontSize: 10, fontWeight: 800, textTransform: "uppercase",
                                background: (a.unit_name || "").includes(' — ') ? "#eff6ff" : "#f5f3ff", 
                                color: (a.unit_name || "").includes(' — ') ? "#2563eb" : "#7c3aed", 
                                padding: "4px 10px", borderRadius: 4, letterSpacing: "0.02em"
                              }}>
                                {(() => {
                                  const isSlotInternal = a.audit_type === 'internal';
                                  const isHQFunction = hqFunctions.some(f => f.toLowerCase() === (a.unit_name || "").toLowerCase().trim());
                                  if (isSlotInternal) return "Internal Audit";
                                  if (isHQFunction) return "HQ Function";
                                  return "HQ Project";
                                })()}
                              </span>
                              
                              {a.report_meta_info && (
                                <span style={{ 
                                  fontSize: 10, fontWeight: 800, textTransform: "uppercase",
                                  background: a.report_meta_info.reviewer_decision === 'Accepted' ? "#dcfce7" : "#fef3c7", 
                                  color: a.report_meta_info.reviewer_decision === 'Accepted' ? "#166534" : "#92400e", 
                                  padding: "4px 12px", borderRadius: 12, border: "1px solid currentColor", borderOpacity: 0.2
                                }}>
                                  Report: {a.report_meta_info.reviewer_decision === 'Accepted' ? "Finalized" : (a.report_meta_info.is_sent_to_reviewer ? "Sent to Reviewer" : "In Progress")}
                                </span>
                              )}
                           </div>

                           {/* Main Content Row */}
                           <div style={{ display: "flex", alignItems: "center", gap: 16, width: "100%" }}>
                             <div style={s.iconWrap}><FileText size={24} color="#1e3a8a" /></div>
                             <div style={{ flex: 1 }}>
                                <h4 style={{ ...s.auditTitle, fontSize: 17, marginBottom: 0 }}>
                                  {a.unit_name.includes(' — ') ? a.unit_name.split(' — ')[0] : a.unit_name}
                                  {a.departments && a.departments.length > 0 ? ` (${a.departments.join(', ')})` : ''} — {a.month} {a.year}
                                </h4>
                             </div>
                             <ArrowRight size={20} color="#9ca3af" />
                           </div>
                        </div>
                      ));
                    })()
                  )}
               </div>
             )}

              {(genStep === 1 || genStep === 2) && selectedAudit && (
                (() => {
                  const slotUnitName = String(selectedAudit.business_unit_name || selectedAudit.unit_name || "").toLowerCase().trim();
                  const isInternalFlow = (selectedAudit.unit_name || "").includes(" — ");
                  const isHQFunctionFlow = (selectedAudit.audit_type === 'hq' || !isInternalFlow) && hqFunctions.map(f => f.toLowerCase()).includes(slotUnitName);
                  const isHQProjectFlow = (selectedAudit.audit_type === 'hq' || !isInternalFlow) && !isHQFunctionFlow;

                  let Builder = ReportBuilder;
                  if (selectedAudit.audit_type === 'internal') Builder = InternalReportBuilder;
                  else Builder = ReportBuilder;

                  return (
                    <Builder 
                      audit={selectedAudit}
                      metaData={metaData}
                      onBack={() => setGenStep(0)}
                      onPreview={(fd, profiles) => {
                        setPreviewData({ formData: fd, profiles });
                        setGenStep(3);
                      }}
                    />
                  );
                })()
              )}

             {genStep === 3 && selectedAudit && previewData && (
                (() => {
                  const slotUnitName = String(selectedAudit.business_unit_name || selectedAudit.unit_name || "").toLowerCase().trim();
                  const isInternalFlow = (selectedAudit.unit_name || "").includes(" — ");
                  const isHQFunctionFlow = (selectedAudit.audit_type === 'hq' || !isInternalFlow) && hqFunctions.map(f => f.toLowerCase()).includes(slotUnitName);
                  const isHQProjectFlow = (selectedAudit.audit_type === 'hq' || !isInternalFlow) && !isHQFunctionFlow;

                  let Preview = ReportPreview;
                  if (selectedAudit.audit_type === 'internal') Preview = InternalReportPreview;
                  else Preview = ReportPreview;

                  return (
                    <Preview 
                      audit={selectedAudit}
                      formData={previewData.formData}
                      auditorProfiles={previewData.profiles}
                      onBack={async () => {
                        const auditRes = await API.get(`/audit/slots/${selectedAudit.id}/report_meta/`, {
                           headers: { Authorization: `Token ${localStorage.getItem("token")}` }
                        });
                        let latestMeta = metaData;
                        if (auditRes.data) {
                           latestMeta = auditRes.data;
                           setMetaData(latestMeta);
                        }
                        const rawRole = (effectiveRole || localStorage.getItem("userRole") || "").toLowerCase();
                        const isReviewer = rawRole.includes("qa manager") || rawRole.includes("hq") || rawRole.includes("super admin") || activeContext?.base_role === 'hq_qa_manager';

                        if (latestMeta?.is_preview_saved || isReviewer) setGenStep(0);
                        else setGenStep(1);
                      }}
                      onDownload={() => setGenStep(4)}
                    />
                  );
                })()
             )}

             {genStep === 4 && selectedAudit && (
                <ReportPDFDownload 
                  audit={selectedAudit}
                  formData={previewData?.formData}
                  auditorProfiles={previewData?.profiles}
                  onBackToPreview={() => setGenStep(3)}
                />
             )}
           </>
        )}

        {viewMode === "tracking" && (
          <TrackingModule audits={audits} loading={loading} onRefresh={fetchAudits} auditorProfiles={profiles} />
        )}
      </div>
    </div>
  );
}

const s = {
  page: { minHeight: "100vh", backgroundColor: "#f8fafc", fontFamily: "'Segoe UI', sans-serif" },
  header: { background: "linear-gradient(90deg, #1e3a8a, #3b82f6)", padding: "16px 32px", display: "flex", justifyContent: "space-between", alignItems: "center", margin: "16px", borderRadius: 10, boxShadow: "0 4px 15px rgba(26,58,107,0.3)" },
  headerTitle: { color: "#fff", fontSize: 22, fontWeight: 700, margin: 0 },
  logoutBtn: { background: "rgba(255,255,255,0.2)", color: "#fff", border: "1px solid rgba(255,255,255,0.4)", borderRadius: 8, padding: "8px 18px", cursor: "pointer", fontSize: 13, fontWeight: 600 },
  main: { maxWidth: 1100, margin: "0 auto", padding: "20px 20px 40px" },
  backToMenuBtn: { background: "none", border: "none", color: "#3b82f6", display: "flex", alignItems: "center", gap: 6, fontSize: 14, fontWeight: 700, cursor: "pointer", marginBottom: 16, padding: 0 },
  pageTitle: { fontSize: 28, fontWeight: 800, color: "#1e293b", marginBottom: 6 },
  pageSubtitle: { fontSize: 15, color: "#64748b", marginBottom: 32 },
  menuGrid: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: "32px", marginTop: 40 },
  menuCard: { background: "#fff", borderRadius: 24, padding: "48px 40px", border: "1px solid #e2e8f0", cursor: "pointer", transition: "0.3s cubic-bezier(0.4, 0, 0.2, 1)", display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", boxShadow: "0 10px 25px -5px rgba(0,0,0,0.05), 0 8px 10px -6px rgba(0,0,0,0.05)" },
  iconCircle: { width: 110, height: 110, borderRadius: "30%", background: "linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%)", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 28, border: "1px solid #bfdbfe", boxShadow: "inset 0 2px 4px rgba(255,255,255,0.8)" },
  menuCardTitle: { fontSize: 24, fontWeight: 800, color: "#1e3a8a", margin: "0 0 16px", letterSpacing: "-0.025em" },
  menuCardDesc: { fontSize: 16, color: "#64748b", margin: "0 0 36px", lineHeight: 1.6, maxWidth: "300px" },
  arrowLink: { display: "flex", alignItems: "center", gap: 10, color: "#2563eb", fontWeight: 700, fontSize: 16, textTransform: "uppercase", letterSpacing: "0.05em" },
  listWrap: { display: "flex", flexDirection: "column", gap: 16 },
  auditCard: { background: "#fff", padding: "20px 24px", borderRadius: 12, border: "1px solid #e2e8f0", display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer", transition: "0.2s", boxShadow: "0 2px 4px rgba(0,0,0,0.02)" },
  iconWrap: { background: "#eff6ff", width: 48, height: 48, borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center" },
  auditTitle: { margin: "0 0 4px", fontSize: 16, fontWeight: 700, color: "#1e293b" },
  auditStatus: { fontSize: 12, fontWeight: 600, color: "#6366f1", background: "#e0e7ff", padding: "2px 8px", borderRadius: 12 }
};
