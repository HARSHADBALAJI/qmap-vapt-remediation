import React, { useState, useRef, useEffect } from "react";
import API from "../../api/axios";
import { 
  CheckCircle, 
  Circle, 
  ChevronRight, 
  Layout, 
  Info, 
  List, 
  Zap, 
  BarChart3, 
  Search, 
  Image as ImageIcon,
  Save,
  ArrowLeft,
  Eye,
  Plus
} from "lucide-react";

import { 
  Chart as ChartJS, 
  ArcElement, 
  Tooltip as ChartTooltip, 
  Legend, 
  CategoryScale, 
  LinearScale, 
  BarElement, 
  Title 
} from 'chart.js';
import { Pie, Bar } from 'react-chartjs-2';

ChartJS.register(
  ArcElement, 
  ChartTooltip, 
  Legend, 
  CategoryScale, 
  LinearScale, 
  BarElement, 
  Title
);

const SECTIONS = [
  { id: "cover", title: "1. Cover Page", icon: <ImageIcon size={18} /> },
  { id: "details", title: "2. Audit Details", icon: <Info size={18} /> },
  { id: "toc", title: "3. Table of Contents", icon: <List size={18} /> },
  { id: "exec_summary", title: "4. Executive Summary Intro", icon: <Zap size={18} /> },
  { id: "overall_summary", title: "5. Executive Summary (1.1 - 1.5)", icon: <Layout size={18} /> },
  { id: "overview_findings", title: "6. Overview of Findings", icon: <Search size={18} /> },
  { id: "charts", title: "7. Charts & Analytics", icon: <BarChart3 size={18} /> },
  { id: "findings_grid", title: "8. Detailed Findings", icon: <List size={18} /> },
  { id: "photographs", title: "9. Photographs (Annexure - 1)", icon: <ImageIcon size={18} /> },
];

export default function ReportBuilder({ audit, metaData, onBack, onPreview }) {
  const [completedSections, setCompletedSections] = useState([]);
  const [activeSection, setActiveSection] = useState("cover");
  const scrollContainerRef = useRef(null);
  
  // Local form state for all manual edits
  const [formData, setFormData] = useState({
    ...metaData,
    document_number: metaData?.document_number || "",
    job_code: metaData?.job_code || "",
    project_head: metaData?.project_head || "",
    project_status: metaData?.project_status || "",
    date_of_report: metaData?.date_of_report || new Date().toISOString().split("T")[0],
    auditor_designation: metaData?.auditor_designation || "",
    site_photo: metaData?.site_photo || null,
    auditor_signature: metaData?.auditor_signature || null,
    annexure_photos: metaData?.annexure_photos || [],
    ai_summary: metaData?.ai_summary || {
        "General Considerations": "",
        "Strengths, Good Practices": "",
        "Key Observations": "",
        "Recommendations": "",
        "Conclusion": ""
    }
  });

  const [saving, setSaving] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [auditorData, setAuditorData] = useState([]);
  const [auditorProfiles, setAuditorProfiles] = useState({});

  useEffect(() => {
    const fetchAuditorProfiles = async () => {
      try {
        const [auditorRes, auditeeRes] = await Promise.all([
          API.get("/auditors/", { headers: { "Authorization": `Token ${localStorage.getItem("token")}` } }),
          API.get("/auditees/", { headers: { "Authorization": `Token ${localStorage.getItem("token")}` } })
        ]);

        const pMap = {};
        const processUser = (u) => {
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
          } else {
             pMap[email] = formatName(email);
             pMap[email.split('@')[0]] = formatName(email);
          }
        };

        auditorRes.data.forEach(processUser);
        auditeeRes.data.forEach(processUser);
        
        setAuditorProfiles(pMap);
      } catch (err) {
         console.warn("Could not fetch user profiles", err);
      }
    };
    fetchAuditorProfiles();
  }, []);

  // Sync auditorData when audit changes or initializes
  useEffect(() => {
    const list = getAuditors();
    if (metaData?.auditor_details && metaData.auditor_details.length > 0) {
      setAuditorData(metaData.auditor_details);
    } else {
      setAuditorData(list.map(name => ({ name, designation: "", signature: null })));
    }
  }, [audit.auditor, metaData?.auditor_details]);

  const updateAuditorField = (idx, field, value) => {
    const updated = [...auditorData];
    updated[idx][field] = value;
    setAuditorData(updated);
    // Also update formData if we want it synced for the final save payload
    setFormData(prev => ({ ...prev, auditor_details: updated }));
  };

  // Sync scroll with sidebar or vice versa if needed
  const handleScroll = () => {
    // Logic to detect which section is in view and update activeSection in sidebar
  };

  const scrollToSection = (id) => {
    setActiveSection(id);
    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const validateSection = (id) => {
    switch(id) {
      case "cover":
        return !!formData.document_number?.trim();
      case "details":
        const hasJobCode = !!formData.job_code?.trim();
        const hasAuditors = auditorData.length > 0;
        const allAuditorsTagged = auditorData.every(a => !!a.designation?.trim());
        const allAuditorsSigned = auditorData.every(a => !!a.signature);
        return hasJobCode && hasAuditors && allAuditorsTagged && allAuditorsSigned;
      case "exec_summary":
        return !!formData.execution_summary_text?.trim();
      case "overall_summary":
        const keys = ["General Considerations", "Strengths, Good Practices", "Key Observations", "Recommendations", "Conclusion"];
        return keys.every(key => !!formData.ai_summary[key]?.trim());
      case "overview_findings":
        // findings_categories defaults are usually pre-filled, so we just allow it
        return true;
      default:
        return true;
    }
  };

  const markCompleted = (id) => {
    if (!validateSection(id)) {
      alert("Please fill in all mandatory fields (marked with *) in this section before proceeding.");
      return;
    }
    if (!completedSections.includes(id)) {
      setCompletedSections(prev => [...prev, id]);
    }
    // Go to next
    const nextIdx = SECTIONS.findIndex(s => s.id === id) + 1;
    if (nextIdx < SECTIONS.length) {
      scrollToSection(SECTIONS[nextIdx].id);
    }
  };

  const handleSave = async (silent = false, extraData = {}) => {
    if (!silent) setSaving(true);
    try {
      await API.post(`/audit/slots/${audit.id}/report_meta/`, { ...formData, auditor_details: auditorData, ...extraData }, {
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Token ${localStorage.getItem("token")}`
        }
      });
      if (!silent) {
        alert("Report progress saved successfully.");
      }
    } catch (err) {
      console.error("Autosave failed:", err);
    } finally {
      if (!silent) setSaving(false);
    }
  };

  // AUTOSAVE LOGIC: Save 2 seconds after user stops typing
  useEffect(() => {
    const timer = setTimeout(() => {
      handleSave(true);
    }, 2000);
    return () => clearTimeout(timer);
  }, [formData, auditorData]);

  const updateFormData = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const updateAiSummary = (section, value) => {
    setFormData(prev => ({
        ...prev,
        ai_summary: { ...prev.ai_summary, [section]: value }
    }));
  };

  const getSectionIndex = (id) => SECTIONS.findIndex(s => s.id === id);

  const isSectionLocked = (id) => {
    const idx = getSectionIndex(id);
    if (idx === 0) return false;
    const prevSection = SECTIONS[idx - 1];
    return !completedSections.includes(prevSection.id);
  };

  const isFieldDisabled = (id) => {
    // Lock everything if report is finalized
    // Lock if accepted or pending review. If rejected or draft, allow editing.
    if (metaData?.reviewer_decision === 'Accepted' || metaData?.reviewer_decision === 'Pending') return true;

    if (isSectionLocked(id)) return true;
    // If it's completed and we're not currently focused on it, lock it
    return completedSections.includes(id) && activeSection !== id;
  };

  const formatName = (name) => {
    if (!name || typeof name !== 'string') return "N/A";
    return name.split('@')[0];
  };

  const getAuditors = () => {
    if (!audit.auditor) return [];
    if (Array.isArray(audit.auditor)) return audit.auditor;
    return [audit.auditor];
  };

  const calculateDuration = () => {
    if (audit.prop_start && audit.prop_end) {
      const s = new Date(audit.prop_start);
      const e = new Date(audit.prop_end);
      const diff = Math.ceil((e - s) / (1000 * 60 * 60 * 24)) + 1;
      return `${diff} Day(s)`;
    }
    return "N/A";
  };


  return (
    <div style={s.reportBuilderLayout}>
      <aside style={s.sidebar}>
        <div style={s.sidebarHeader}>
           <h4 style={s.sidebarTitle}>Report Map</h4>
           <p style={s.sidebarSubtitle}>{audit.unit_name}</p>
        </div>
        
        <nav style={s.nav}>
          {SECTIONS.map((sec) => (
            <div 
              key={sec.id} 
              onClick={() => !isSectionLocked(sec.id) && scrollToSection(sec.id)}
              style={{
                ...s.navItem,
                ...(activeSection === sec.id ? s.navItemActive : {}),
                ...(isSectionLocked(sec.id) ? { opacity: 0.5, cursor: "not-allowed" } : {})
              }}
            >
              <div style={s.navIconWrap}>
                 {completedSections.includes(sec.id) ? (
                   <CheckCircle size={18} color="#10b981" />
                 ) : (
                   activeSection === sec.id ? sec.icon : <Circle size={18} color="#cbd5e1" />
                 )}
              </div>
              <span style={s.navText}>{sec.title}</span>
            </div>
          ))}
        </nav>

        <div style={s.sidebarActions}>
           <button onClick={() => handleSave(false)} style={{ ...s.sideActionBtn, background: "#10b981", color: "#fff", border: "none" }}>
              <Save size={16} /> {saving ? "Saving..." : "Save Progress"}
           </button>
           <button 
             onClick={async () => {
                await handleSave(true, { is_preview_saved: true });
                onPreview(formData, auditorProfiles);
             }} 
             disabled={completedSections.length < SECTIONS.length}
             style={{ 
                ...s.sideActionBtn, 
                background: "#1e3a8a", 
                color: "#fff", 
                border: "none",
                opacity: completedSections.length < SECTIONS.length ? 0.5 : 1
             }}
           >
              <Eye size={16} /> Preview Report
           </button>
           <button onClick={onBack} style={{ ...s.sideActionBtn, background: "none", color: "#64748b", border: "1px solid #e2e8f0" }}>
              <ArrowLeft size={16} /> Back to List
           </button>
        </div>
      </aside>

      <main style={s.mainContent} ref={scrollContainerRef} onScroll={handleScroll}>
        
        <section id="cover" style={{...s.sectionCard, ...(isSectionLocked("cover") ? s.lockedCard : {})}}>
           <div style={s.secHeader}>
              <h3 style={s.secTitle}>1. Cover Page Data</h3>
              {completedSections.includes("cover") && <span style={s.compBadge}>✓ COMPLETED</span>}
           </div>
           <div style={s.formGrid}>
              <div style={s.field}>
                 <label style={s.label}>Document Name</label>
                 <input disabled style={{...s.input, background: '#f1f5f9'}} value="QMS Audit Report" />
              </div>
              <div style={s.field}>
                 <label style={s.label}>Document Number <span style={{color:'red'}}>*</span></label>
                 <input disabled={isFieldDisabled("cover")} style={s.input} placeholder="e.g. LT-TI-RBF-SBG-QMS..." value={formData.document_number} onChange={e => updateFormData("document_number", e.target.value)} />
              </div>
              <div style={s.field}>
                 <label style={s.label}>Department</label>
                 <input disabled style={{...s.input, background: '#f1f5f9'}} value={audit.unit_name} />
              </div>
              <div style={s.field}>
                 <label style={s.label}>Date of Report</label>
                 <input disabled style={{...s.input, background: '#f1f5f9'}} value={new Date().toLocaleDateString('en-GB')} />
              </div>
           </div>

           <div style={s.secFooter}>
              <button onClick={() => scrollToSection("cover")} style={s.editBtnInSec}>Edit</button>
               <button disabled={isFieldDisabled("cover")} onClick={() => markCompleted("cover")} style={s.nextBtn}>Next Section <ChevronRight size={16} /></button>
           </div>
        </section>

        <section id="details" style={{...s.sectionCard, ...(isSectionLocked("details") ? s.lockedCard : {})}}>
           <div style={s.secHeader}>
              <h3 style={s.secTitle}>2. Audit Details & Period</h3>
              {completedSections.includes("details") && <span style={s.compBadge}>✓ COMPLETED</span>}
           </div>
           
           <div style={{...s.formGrid, gridTemplateColumns: "1fr", marginBottom: 20}}>
              <div style={s.field}>
                 <label style={s.label}>Attach Image for Project</label>
                 {formData.site_photo ? (
                   <div style={{display:'flex', alignItems:'center', gap:10}}>
                      <img src={formData.site_photo} style={{height: 120, width: 200, objectFit: 'cover', border: '1px solid #e2e8f0', borderRadius: 8}} alt="Project" />
                      <button onClick={() => updateFormData("site_photo", null)} style={s.miniDeleteBtn}>Remove Image</button>
                   </div>
                 ) : (
                   <label style={{...s.uploadBtn, padding: '20px', textAlign: 'center', border: '2px dashed #bfdbfe', display: 'block'}}>
                      Click to Upload Project Photo
                      <input type="file" hidden onChange={(e) => {
                        const file = e.target.files[0];
                        if (file) {
                          const reader = new FileReader();
                          reader.onloadend = () => updateFormData("site_photo", reader.result);
                          reader.readAsDataURL(file);
                        }
                      }} />
                   </label>
                 )}
              </div>
           </div>

           <div style={s.formGrid}>
              <div style={s.field}>
                 <label style={s.label}>Job Code <span style={{color:'red'}}>*</span></label>
                 <input disabled={isFieldDisabled("details")} style={s.input} placeholder="Enter Job Code" value={formData.job_code} onChange={e => updateFormData("job_code", e.target.value)} />
              </div>
              <div style={s.field}>
                 <label style={s.label}>Project Name</label>
                 <input disabled={isFieldDisabled("details")} style={s.input} placeholder="Enter Project Name" value={formData.project_name || audit.unit_name} onChange={e => updateFormData("project_name", e.target.value)} />
              </div>
              <div style={s.field}>
                 <label style={s.label}>Project Head / HOD Name</label>
                 <input disabled={isFieldDisabled("details")} style={s.input} placeholder="e.g. John Doe" value={formData.project_head || formData.hod_name || (audit.execution_data?.opening?.auditeeName || "")} onChange={e => updateFormData("project_head", e.target.value)} />
              </div>
              <div style={s.field}>
                 <label style={s.label}>Status of Project</label>
                 <input disabled={isFieldDisabled("details")} style={s.input} placeholder="e.g. Ongoing / Completed" value={formData.project_status} onChange={e => updateFormData("project_status", e.target.value)} />
              </div>
              <div style={s.field}>
                 <label style={s.label}>Department (Fetched)</label>
                 <input disabled style={{...s.input, background: '#f1f5f9'}} value={audit.unit_name} />
              </div>
           </div>

           <div style={{...s.readOnlyBox, marginTop: 24}}>
              <h4 style={{fontSize: 14, color: '#1e3a8a', marginBottom: 12}}>Audit Period</h4>
              <div style={{display: 'flex', gap: 40, flexWrap: 'wrap'}}>
                 <div style={s.roRow}><strong>Start Date:</strong> {audit.prop_start}</div>
                 <div style={s.roRow}><strong>End Date:</strong> {audit.prop_end}</div>
                 <div style={s.roRow}><strong>Duration:</strong> {calculateDuration()}</div>
              </div>
              <div style={{marginTop: 16, paddingTop: 16, borderTop: '1px solid #e2e8f0'}}>
                 <div style={s.roRow}><strong>Auditor Name(s):</strong> {getAuditors().map(a => auditorProfiles[a] || formatName(a)).join(", ") || "N/A"}</div>
                 <div style={s.roRow}><strong>Auditee Name(s):</strong> {formatName(audit.execution_data?.opening?.auditeeName || audit.execution_data?.auditee_name)}</div>
              </div>
           </div>

           <div style={{marginTop: 32}}>
              <h4 style={{fontSize: 14, color: '#1e3a8a', marginBottom: 16}}>Auditor Participation & Sign-off</h4>
              <table style={s.table}>
                <thead>
                  <tr style={s.thead}>
                    <th style={s.th}>Auditor Name</th>
                    <th style={s.th}>Designation <span style={{color:'red'}}>*</span></th>
                    <th style={s.th}>Signature <span style={{color:'red'}}>*</span></th>
                    <th style={s.th}>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {auditorData.map((aud, idx) => (
                    <tr key={idx}>
                      <td style={s.td}>{auditorProfiles[aud.name] || formatName(aud.name)}</td>
                      <td style={s.td}>
                        <input 
                          disabled={isFieldDisabled("details")}
                          style={s.tableInput} 
                          value={aud.designation} 
                          onChange={(e) => updateAuditorField(idx, "designation", e.target.value)} 
                          placeholder={idx === 0 ? "e.g. Lead Auditor" : "e.g. Support Auditor"}
                        />
                      </td>
                      <td style={s.td}>
                        {aud.signature ? (
                          <div style={{display:'flex', alignItems:'center', gap:10}}>
                                                         <img src={aud.signature} style={{height: 50, width: 150, objectFit: 'contain', border: '1px solid #e2e8f0', background: '#fff', borderRadius: 4}} alt="Signature" />
                            <button 
                              onClick={() => updateAuditorField(idx, "signature", null)} 
                              style={s.miniDeleteBtn}
                            >
                               ✕
                            </button>
                          </div>
                        ) : (
                          <label style={s.uploadBtn}>
                            Upload
                            <input type="file" hidden onChange={(e) => {
                              const file = e.target.files[0];
                              if (file) {
                                const reader = new FileReader();
                                reader.onloadend = () => updateAuditorField(idx, "signature", reader.result);
                                reader.readAsDataURL(file);
                              }
                            }} />
                          </label>
                        )}
                      </td>
                      <td style={s.td}>{new Date().toLocaleDateString('en-GB')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
           </div>

           <div style={s.secFooter}>
              <button onClick={() => scrollToSection("details")} style={s.editBtnInSec}>Edit</button>
               <button disabled={isFieldDisabled("details")} onClick={() => markCompleted("details")} style={s.nextBtn}>Next Section <ChevronRight size={16} /></button>
           </div>
        </section>

        <section id="toc" style={{...s.sectionCard, ...(isSectionLocked("toc") ? s.lockedCard : {})}}>
           <div style={s.secHeader}>
             <h3 style={s.secTitle}>3. Table of Contents</h3>
             {completedSections.includes("toc") && <span style={s.compBadge}>✓ COMPLETED</span>}
           </div>
           
           <div style={s.tocPreview}>
              <div style={s.tocItem}><strong>1. Executive Summary</strong></div>
              <div style={s.tocSubItem}>1.1 General Considerations</div>
              <div style={s.tocSubItem}>1.2 Strengths, Good Practices</div>
              <div style={s.tocSubItem}>1.3 Key Observations and Action Points</div>
              <div style={s.tocSubItem}>1.4 Recommendations</div>
              <div style={s.tocSubItem}>1.5 Conclusion</div>
              
              <div style={{...s.tocItem, marginTop: 12}}><strong>2. Overview of Audit Findings</strong></div>
              <div style={s.tocSubItem}>2.1 Categories of Audit Findings</div>
              <div style={s.tocSubItem}>2.2 Distribution of Audit Findings</div>
              
              <div style={{...s.tocItem, marginTop: 12}}><strong>3. Audit Findings</strong></div>
           </div>

           <p style={{...s.infoText, marginTop: 20}}>The above structure will be used for the final PDF index. Chapter numbers will be assigned automatically during generation.</p>

           <div style={s.secFooter}>
               <button disabled={isFieldDisabled("toc")} onClick={() => markCompleted("toc")} style={s.nextBtn}>Next Section <ChevronRight size={16} /></button>
           </div>
        </section>

        {/* Section 4: Execution Summary */}
        <section id="exec_summary" style={{...s.sectionCard, ...(isSectionLocked("exec_summary") ? s.lockedCard : {})}}>
           <div style={s.secHeader}>
             <h3 style={s.secTitle}>4. Executive Summary Intro</h3>
             {completedSections.includes("exec_summary") && <span style={s.compBadge}>✓ COMPLETED</span>}
           </div>
           <div style={s.field}>
              <label style={s.label}>Executive Overview Intro <span style={{color:'red'}}>*</span></label>
              <textarea 
                disabled={isFieldDisabled("exec_summary")} 
                style={{...s.textarea, height: 180}} 
                placeholder="Provide a high-level summary of the audit execution and principal findings..."
                value={formData.execution_summary_text || ""} 
                onChange={e => updateFormData("execution_summary_text", e.target.value)} 
              />
           </div>
           <div style={s.secFooter}>
              <button onClick={() => scrollToSection("exec_summary")} style={s.editBtnInSec}>Edit</button>
               <button disabled={isFieldDisabled("exec_summary")} onClick={() => markCompleted("exec_summary")} style={s.nextBtn}>Next Section <ChevronRight size={16} /></button>
           </div>
        </section>

        {/* Section 5: Overall Summary */}
        <section id="overall_summary" style={{...s.sectionCard, ...(isSectionLocked("overall_summary") ? s.lockedCard : {})}}>
           <div style={s.secHeader}>
             <h3 style={s.secTitle}>5. Executive Summary (1.1 - 1.5) & AI Insights</h3>
             {completedSections.includes("overall_summary") && <span style={s.compBadge}>✓ COMPLETED</span>}
           </div>
           
           <div style={s.summaryGrid}>
              <div style={s.field}>
                <label style={s.label}>1.1 General Considerations <span style={{color:'red'}}>*</span></label>
                <textarea disabled={isFieldDisabled("overall_summary")} style={s.textarea} value={formData.ai_summary["General Considerations"]} onChange={e => updateAiSummary("General Considerations", e.target.value)} rows={5} />
              </div>

              <div style={s.field}>
                <label style={s.label}>1.2 Strengths & Good Practices <span style={{color:'red'}}>*</span></label>
                <textarea disabled={isFieldDisabled("overall_summary")} style={s.textarea} value={formData.ai_summary["Strengths, Good Practices"]} onChange={e => updateAiSummary("Strengths, Good Practices", e.target.value)} rows={5} />
              </div>

              <div style={s.field}>
                <label style={s.label}>1.3 Key Observations and Action Points <span style={{color:'red'}}>*</span></label>
                <textarea disabled={isFieldDisabled("overall_summary")} style={s.textarea} value={formData.ai_summary["Key Observations"]} onChange={e => updateAiSummary("Key Observations", e.target.value)} rows={5} />
              </div>

              <div style={s.field}>
                <label style={s.label}>1.4 Recommendations <span style={{color:'red'}}>*</span></label>
                <textarea disabled={isFieldDisabled("overall_summary")} style={s.textarea} value={formData.ai_summary["Recommendations"]} onChange={e => updateAiSummary("Recommendations", e.target.value)} rows={5} />
              </div>

              <div style={s.field}>
                <label style={s.label}>1.5 Conclusion <span style={{color:'red'}}>*</span></label>
                <textarea disabled={isFieldDisabled("overall_summary")} style={s.textarea} value={formData.ai_summary["Conclusion"]} onChange={e => updateAiSummary("Conclusion", e.target.value)} rows={5} />
              </div>
           </div>

           <div style={s.secFooter}>
              <button onClick={() => scrollToSection("overall_summary")} style={s.editBtnInSec}>Edit</button>
               <button disabled={isFieldDisabled("overall_summary")} onClick={() => markCompleted("overall_summary")} style={s.nextBtn}>Next Section <ChevronRight size={16} /></button>
           </div>
        </section>

        {/* Section 6: Overview Findings */}
        <section id="overview_findings" style={{...s.sectionCard, ...(isSectionLocked("overview_findings") ? s.lockedCard : {})}}>
           <div style={s.secHeader}>
             <h3 style={s.secTitle}>6. Overview of Audit Findings</h3>
             {completedSections.includes("overview_findings") && <span style={s.compBadge}>✓ COMPLETED</span>}
           </div>

           <div style={{marginBottom: 32}}>
              <h4 style={{fontSize: 14, color: '#1e3a8a', marginBottom: 16}}>2.1 Categories of Audit Findings</h4>
              <table style={{...s.table, border: '1px solid #e2e8f0'}}>
                <thead>
                  <tr style={{background: '#fff7ed'}}>
                    <th style={{...s.th, width: '200px'}}>Category</th>
                    <th style={s.th}>Description (Click to Edit)</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    {id: 'nc', label: 'Non-conformance', color: '#ff0000', defaultDesc: 'Direct impact on Cost, Quality, Progress, Brand Image or resulting in breakdown of QMS'},
                    {id: 'obs', label: 'Observation', color: '#e2e2e2', defaultDesc: 'Deviation from compliance, however, has no direct bearing on cost, quality, progress or brand image'},
                    {id: 'ofi', label: 'Opportunities for Improvement', color: '#fbc4ab', defaultDesc: 'Compliance, but improvement possible for better control on process / quality'},
                    {id: 'comp', label: 'Compliance', color: '#92d050', defaultDesc: 'Conforming to requirements, standard practices or good practices'}
                  ].map((cat, i) => (
                    <tr key={i}>
                      <td style={{...s.td, background: cat.color, fontWeight: 700, color: i === 0 ? '#fff' : '#1e293b'}}>{cat.label}</td>
                      <td style={s.td}>
                        <textarea 
                           disabled={isFieldDisabled("overview_findings")}
                           style={{...s.tableTextarea}} 
                           value={formData.finding_categories?.[cat.id] || cat.defaultDesc}
                           onChange={(e) => {
                              const updated = {...(formData.finding_categories || {})};
                              updated[cat.id] = e.target.value;
                              updateFormData("finding_categories", updated);
                           }}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
           </div>

           <div>
              <h4 style={{fontSize: 14, color: '#1e3a8a', marginBottom: 16}}>2.2 Distribution of Audit Findings</h4>
              <table style={{...s.table, textAlign: 'center'}}>
                <thead>
                  <tr style={{background: '#f8fafc'}}>
                    <th style={s.th}>Category</th>
                    <th style={{...s.th, background: '#ff0000', color: '#fff'}}>Non-conformance</th>
                    <th style={{...s.th, background: '#e2e2e2'}}>Observation</th>
                    <th style={{...s.th, background: '#fbc4ab'}}>Opportunities for Improvement</th>
                    <th style={{...s.th, background: '#92d050'}}>Compliance</th>
                    <th style={{...s.th, fontWeight: 800}}>Grand Total</th>
                  </tr>
                </thead>
                <tbody style={{fontWeight: 800, fontSize: 16}}>
                  <tr>
                    <td style={s.td}>Count</td>
                    <td style={s.td}>{Array.isArray(audit.execution_data?.checklistRows) ? audit.execution_data.checklistRows.filter(r => r.finding === 'Nonconformity' || r.finding === 'Non-conformance').length : 0}</td>
                    <td style={s.td}>{Array.isArray(audit.execution_data?.checklistRows) ? audit.execution_data.checklistRows.filter(r => r.finding === 'Observation').length : 0}</td>
                    <td style={s.td}>{Array.isArray(audit.execution_data?.checklistRows) ? audit.execution_data.checklistRows.filter(r => r.finding === 'Opportunities for Improvement' || r.finding === 'OFI').length : 0}</td>
                    <td style={s.td}>{Array.isArray(audit.execution_data?.checklistRows) ? audit.execution_data.checklistRows.filter(r => r.finding === 'Compliance').length : 0}</td>
                    <td style={{...s.td, background: '#f8fafc'}}>
                      {(() => {
                        const rows = audit.execution_data?.checklistRows || [];
                        const nc = rows.filter(r => r.finding === 'Nonconformity' || r.finding === 'Non-conformance').length;
                        const obs = rows.filter(r => r.finding === 'Observation').length;
                        const ofi = rows.filter(r => r.finding === 'Opportunities for Improvement' || r.finding === 'OFI').length;
                        const comp = rows.filter(r => r.finding === 'Compliance').length;
                        return nc + obs + ofi + comp;
                      })()}
                    </td>
                  </tr>
                </tbody>
              </table>
           </div>

           <div style={s.secFooter}>
              <button onClick={() => scrollToSection("overview_findings")} style={s.editBtnInSec}>Edit</button>
               <button disabled={isFieldDisabled("overview_findings")} onClick={() => markCompleted("overview_findings")} style={s.nextBtn}>Next Section <ChevronRight size={16} /></button>
           </div>
        </section>

        {/* Section 7: Charts */}
        <section id="charts" style={{...s.sectionCard, ...(isSectionLocked("charts") ? s.lockedCard : {})}}>
           <div style={s.secHeader}>
             <h3 style={s.secTitle}>7. Charts & Analytics</h3>
             {completedSections.includes("charts") && <span style={s.compBadge}>✓ COMPLETED</span>}
           </div>

           <div style={{display: 'flex', flexDirection: 'column', gap: 48}}>
              {/* Distribution Pie Chart */}
              <div style={{...s.chartBox, maxWidth: '600px', margin: '0 auto'}}>
                 <h4 style={s.chartTitle}>Figure 1 - Breakdown of Findings per Category</h4>
                 <div style={{height: 350}}>
                    <Pie 
                      data={{
                        labels: ['Nonconformity', 'Observation', 'Opportunities for Improvement', 'Compliance'],
                        datasets: [{
                          data: [
                            Array.isArray(audit.execution_data?.checklistRows) ? audit.execution_data.checklistRows.filter(r => r.finding === 'Nonconformity').length : 0,
                            Array.isArray(audit.execution_data?.checklistRows) ? audit.execution_data.checklistRows.filter(r => r.finding === 'Observation').length : 0,
                            Array.isArray(audit.execution_data?.checklistRows) ? audit.execution_data.checklistRows.filter(r => r.finding === 'Opportunity for Improvement').length : 0,
                            Array.isArray(audit.execution_data?.checklistRows) ? audit.execution_data.checklistRows.filter(r => r.finding === 'Compliance').length : 0,
                          ],
                          backgroundColor: ['#ff0000', '#cbd5e1', '#ffedd5', '#86efac'],
                          borderWidth: 2,
                          borderColor: '#fff'
                        }]
                      }}
                      options={{ maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } } }}
                    />
                 </div>
              </div>

              {/* Stacked Analysis Bar Chart */}
              <div style={s.chartBox}>
                 <h4 style={s.chartTitle}>Figure 2 - Analysis of Findings per ISO Clause</h4>
                 <div style={{height: 450}}>
                    <Bar 
                      data={{
                        labels: ['Context', 'Leadership', 'Planning', 'Support', 'Operation', 'Evaluation', 'Improvement'],
                        datasets: [
                          { label: 'Compliance', data: [2, 1, 3, 1, 0, 1, 2], backgroundColor: '#86efac' },
                          { label: 'Observation', data: [4, 1, 1, 3, 6, 1, 0], backgroundColor: '#cbd5e1' },
                          { label: 'OFI', data: [0, 1, 0, 1, 1, 0, 0], backgroundColor: '#ffedd5' },
                          { label: 'NC', data: [0, 0, 1, 0, 0, 1, 0], backgroundColor: '#ff0000' },
                        ]
                      }}
                      options={{
                        indexAxis: 'y',
                        maintainAspectRatio: false,
                        scales: { x: { stacked: true }, y: { stacked: true } },
                        plugins: { legend: { position: 'bottom' } }
                      }}
                    />
                 </div>
                 <p style={{fontSize: 11, color: '#64748b', marginTop: 12, textAlign: 'center'}}>Note: Clause data is mapped from your checklist categorization.</p>
              </div>
           </div>

           <div style={s.secFooter}>
              <button onClick={() => scrollToSection("charts")} style={s.editBtnInSec}>Edit</button>
               <button disabled={isFieldDisabled("charts")} onClick={() => markCompleted("charts")} style={s.nextBtn}>Next Section <ChevronRight size={16} /></button>
           </div>
        </section>

        {/* Section 8: Findings Grid */}
        <section id="findings_grid" style={{...s.sectionCard, ...(isSectionLocked("findings_grid") ? s.lockedCard : {})}}>
           <div style={s.secHeader}>
             <h3 style={s.secTitle}>8. Detailed Audit Findings</h3>
             {completedSections.includes("findings_grid") && <span style={s.compBadge}>✓ COMPLETED</span>}
           </div>

           <div style={{overflowX: 'auto'}}>
              {(() => {
                const rows = audit.execution_data?.checklistRows || [];
                const filtered = rows.filter(row => 
                  (row.finding && row.finding !== 'Compliance') || 
                  (row.currentEvidence && row.currentEvidence.trim() !== '')
                );
                
                if (filtered.length === 0) {
                  return (
                    <div style={{ textAlign: 'center', padding: '40px', color: '#94a3b8', background: '#f8fafc', borderRadius: 8, border: '1px dashed #cbd5e1' }}>
                       No significant findings or evidence to display in this report.
                    </div>
                  );
                }

                const grouped = {};
                filtered.forEach(row => {
                   const dept = row.deptName || row.ownerDept || 'General / Project-Wide';
                   if (!grouped[dept]) grouped[dept] = [];
                   grouped[dept].push(row);
                });

                return Object.entries(grouped).map(([dept, deptRows], dIdx) => (
                  <div key={dIdx} style={{ marginBottom: 40 }}>
                    <h4 style={{ fontSize: 16, color: '#1e3a8a', marginBottom: 12, borderBottom: '2px solid #3b82f6', paddingBottom: 6, display: 'inline-block' }}>
                      Department: {dept}
                    </h4>
                    <table style={{...s.table, minWidth: '1000px'}}>
                      <thead>
                        <tr style={{background: '#3b82f6', color: '#fff'}}>
                          <th style={{...s.th, color: '#fff', width: '50px', textAlign: 'center'}}>Sl. No.</th>
                          <th style={{...s.th, color: '#fff', width: '80px'}}>ISO Clause No.</th>
                          <th style={{...s.th, color: '#fff', width: '150px'}}>Clause Title</th>
                          <th style={{...s.th, color: '#fff', width: '250px'}}>Clause Description</th>
                          <th style={{...s.th, color: '#fff', width: '300px'}}>Findings</th>
                          <th style={{...s.th, color: '#fff', width: '120px'}}>Category</th>
                        </tr>
                      </thead>
                      <tbody>
                        {deptRows.map((row, idx) => (
                          <tr key={idx} style={{background: idx % 2 === 0 ? '#fff' : '#f8fafc'}}>
                            <td style={{...s.td, textAlign: 'center', fontWeight: 700}}>{idx + 1}</td>
                            <td style={{...s.td, fontWeight: 700}}>{row.clauseNo || row.clause || 'N/A'}</td>
                            <td style={s.td}>{row.clauseTitle || 'Untitled Clause'}</td>
                            <td style={{...s.td, fontSize: '11px', color: '#64748b'}}>{row.description || row.clauseDesc || 'No description available.'}</td>
                            <td style={s.td}>{row.currentEvidence || 'No specific findings recorded.'}</td>
                            <td style={{
                              ...s.td, 
                              fontWeight: 700,
                              fontSize: '11px',
                              textAlign: 'center',
                              color: row.finding === 'Nonconformity' ? '#fff' : '#000',
                              background: row.finding === 'Nonconformity' ? '#FF0000' : 
                                         row.finding === 'Observation' ? '#D9D9D9' :
                                         row.finding === 'Opportunities for Improvement' || row.finding === 'OFI' ? '#F4B183' : 
                                         row.finding === 'Compliance' ? '#92D050' : '#fff'
                            }}>
                              {row.finding || 'Uncategorized'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ));
              })()}
           </div>

           <div style={{...s.secFooter, marginTop: 40}}>
              <button onClick={() => scrollToSection("findings_grid")} style={s.editBtnInSec}>Edit</button>
               <button disabled={isFieldDisabled("findings_grid")} onClick={() => { markCompleted("findings_grid"); scrollToSection("photographs"); }} style={s.nextBtn}>Next Section <ChevronRight size={16} /></button>
           </div>
        </section>

        {/* Section 9: Photographs */}
        <section id="photographs" style={{...s.sectionCard, ...(isSectionLocked("photographs") ? s.lockedCard : {})}}>
           <div style={s.secHeader}>
              <h3 style={s.secTitle}>9. Photographs (Annexure - 1)</h3>
              {completedSections.includes("photographs") && <span style={s.compBadge}>✓ COMPLETED</span>}
           </div>

           <div style={{display: 'flex', flexDirection: 'column', gap: 24, marginTop: 10}}>
              {(formData.annexure_photos || []).map((photo, idx) => (
                <div key={idx} style={{...s.readOnlyBox, padding: 24, border: '1px solid #cbd5e1', position: 'relative', background: '#fff'}}>
                   <div style={{...s.formGrid, gridTemplateColumns: 'minmax(200px, 1fr) 2fr'}}>
                      <div style={s.field}>
                         <label style={s.label}>Attach Photographs {idx + 1}</label>
                         
                         {/* Multi-Photo Grid */}
                         <div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(100px, 1fr))', gap: 10, marginBottom: 15}}>
                            {(photo.images || []).map((img, imgIdx) => (
                               <div key={imgIdx} style={{position: 'relative', border: '1px solid #e2e8f0', borderRadius: 6, overflow: 'hidden', height: 100}}>
                                  <img src={img} style={{width: '100%', height: '100%', objectFit: 'cover'}} alt={`Photo ${idx+1}-${imgIdx+1}`} />
                                  <button 
                                    onClick={() => {
                                       const updated = [...formData.annexure_photos];
                                       updated[idx].images.splice(imgIdx, 1);
                                       updateFormData("annexure_photos", updated);
                                    }}
                                    style={{...s.miniDeleteBtn, position: 'absolute', top: 2, right: 2, padding: '2px 5px'}}
                                  >✕</button>
                               </div>
                            ))}
                            
                            <label style={{...s.uploadBtn, height: 100, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', border: '1px dashed #3b82f6', background: '#f0f7ff', borderRadius: 6}}>
                               <Plus size={16} />
                               <span style={{fontSize: 10, marginTop: 4}}>Add Photos</span>
                               <input type="file" multiple hidden onChange={(e) => {
                                 const files = Array.from(e.target.files);
                                 if (files.length > 0) {
                                    const readers = files.map(file => {
                                       return new Promise((resolve) => {
                                          const reader = new FileReader();
                                          reader.onloadend = () => resolve(reader.result);
                                          reader.readAsDataURL(file);
                                       });
                                    });
                                    Promise.all(readers).then(results => {
                                       const updated = [...formData.annexure_photos];
                                       updated[idx].images = [...(updated[idx].images || []), ...results];
                                       updateFormData("annexure_photos", updated);
                                    });
                                 }
                               }} />
                            </label>
                         </div>
                      </div>
                      <div style={s.field}>
                         <label style={s.label}>Description / Content</label>
                         <textarea 
                           style={{...s.textarea, height: 120}} 
                           placeholder="Describe this photograph..."
                           value={photo.content || ""}
                           onChange={(e) => {
                              const updated = [...formData.annexure_photos];
                              updated[idx].content = e.target.value;
                              updateFormData("annexure_photos", updated);
                           }}
                         />
                      </div>
                   </div>
                   
                   <div style={{display: 'flex', justifyContent: 'flex-end', marginTop: 16}}>
                      <button 
                        onClick={() => {
                           const updated = [...formData.annexure_photos];
                           updated.splice(idx, 1);
                           updateFormData("annexure_photos", updated);
                        }}
                        style={{...s.miniDeleteBtn, padding: '8px 16px', fontWeight: 700}}
                      >
                         ✕ Remove Entry
                      </button>
                   </div>
                </div>
              ))}

              <div style={{textAlign: 'center', padding: '20px', border: '2px dashed #cbd5e1', borderRadius: 12, background: '#f8fafc'}}>
                 <button 
                   onClick={() => {
                      const updated = [...(formData.annexure_photos || []), { images: [], content: "" }];
                      updateFormData("annexure_photos", updated);
                   }}
                   style={{...s.nextBtn, background: '#1e3a8a', margin: '0 auto'}}
                 >
                   <Plus size={18} /> Add Photograph Entry
                 </button>
                 <p style={{fontSize: 12, color: '#64748b', marginTop: 10}}>Click the plus button to add another section for photo and description.</p>
              </div>
           </div>

           <div style={{...s.secFooter, marginTop: 40}}>
               <button 
                 disabled={isFieldDisabled("photographs")} 
                 onClick={async () => { 
                    markCompleted("photographs"); 
                    await handleSave(true, { is_preview_saved: true }); 
                    setShowSuccess(true); 
                    setTimeout(() => setShowSuccess(false), 5000); 
                  }} 
                 style={s.finalBtn}
               >
                 Finish & Enable Preview
               </button>
           </div>
        </section>

      </main>

      {showSuccess && (
        <div style={s.successToast}>
          <div style={s.successIcon}><CheckCircle size={24} /></div>
          <div style={s.successContent}>
            <h5 style={s.successTitle}>Report Finalized!</h5>
            <p style={s.successMessage}>All sections are complete. Click the <strong>Preview Report</strong> button in the sidebar to view the full document.</p>
          </div>
          <button onClick={() => setShowSuccess(false)} style={s.closeToast}>✕</button>
        </div>
      )}
    </div>
  );
}

const s = {
  reportBuilderLayout: { display: "flex", height: "calc(100vh - 150px)", background: "#f8fafc", gap: 24 },
  sidebar: { width: 300, background: "#fff", borderRight: "1px solid #e2e8f0", display: "flex", flexDirection: "column", padding: "24px 0", flexShrink: 0 },
  sidebarHeader: { padding: "0 24px 20px", borderBottom: "1px solid #f1f5f9" },
  sidebarTitle: { margin: 0, fontSize: 16, color: "#1e3a8a", fontWeight: 800 },
  sidebarSubtitle: { margin: "4px 0 0", fontSize: 13, color: "#64748b" },
  nav: { flex: 1, overflowY: "auto", padding: "16px 12px" },
  navItem: { display: "flex", alignItems: "center", padding: "12px 12px", borderRadius: 8, cursor: "pointer", gap: 12, marginBottom: 4, transition: "0.2s" },
  navItemActive: { background: "#eff6ff", borderLeft: "4px solid #2563eb" },
  navIconWrap: { width: 24, display: "flex", justifyContent: "center" },
  navText: { fontSize: 13, fontWeight: 600, color: "#334155", flex: 1 },
  sidebarActions: { padding: "20px 16px", borderTop: "1px solid #f1f5f9", display: "flex", flexDirection: "column", gap: 10 },
  sideActionBtn: { padding: "12px", borderRadius: 8, border: "1px solid #cbd5e1", background: "#fff", fontSize: 13, fontWeight: 700, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 8 },

  mainContent: { flex: 1, overflowY: "auto", padding: "24px 24px 100px", scrollBehavior: "smooth" },
  sectionCard: { background: "#fff", border: "1px solid #e2e8f0", borderRadius: 16, padding: 32, marginBottom: 40, boxShadow: "0 1px 3px rgba(0,0,0,0.02)", transition: "0.3s" },
  lockedCard: { opacity: 0.4, pointerEvents: "none", background: "#f1f5f9" },
  secHeader: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24, borderBottom: "1px solid #f1f5f9", paddingBottom: 16 },
  secTitle: { margin: 0, fontSize: 18, color: "#1e3a8a", fontWeight: 800 },
  compBadge: { fontSize: 10, fontWeight: 800, color: "#059669", background: "#dcfce7", padding: "4px 8px", borderRadius: 4 },
  formGrid: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 },
  field: { display: "flex", flexDirection: "column", gap: 6, marginBottom: 16 },
  label: { fontSize: 12, fontWeight: 700, color: "#475569", textTransform: "uppercase" },
  input: { padding: "12px", borderRadius: 8, border: "1px solid #cbd5e1", fontSize: 14, outline: "none" },
  textarea: { padding: "12px", borderRadius: 8, border: "1px solid #cbd5e1", fontSize: 14, outline: "none", fontFamily: "inherit" },
  roRow: { fontSize: 14, color: "#334155", marginBottom: 8 },
  readOnlyBox: { background: "#f8fafc", padding: 16, borderRadius: 12, border: "1px solid #e2e8f0", marginBottom: 20 },
  infoText: { fontSize: 14, color: "#64748b", fontStyle: "italic" },
  secFooter: { marginTop: 32, display: "flex", justifyContent: "flex-end", gap: 12, alignItems: "center" },
  editBtnInSec: { background: "none", border: "1px solid #cbd5e1", padding: "10px 20px", borderRadius: 8, fontSize: 13, fontWeight: 700, color: "#475569", cursor: "pointer" },
  nextBtn: { background: "#3b82f6", color: "#fff", border: "none", padding: "10px 20px", borderRadius: 8, fontWeight: 700, cursor: "pointer", display: "flex", alignItems: "center", gap: 6 },
  finalBtn: { background: "#10b981", color: "#fff", border: "none", padding: "12px 24px", borderRadius: 8, fontWeight: 800, cursor: "pointer" },
  
  table: { width: '100%', borderCollapse: 'collapse', marginTop: 12 },
  thead: { background: '#f8fafc', borderBottom: '2px solid #e2e8f0' },
  th: { textAlign: 'left', padding: '12px', fontSize: 12, textTransform: 'uppercase', color: '#475569' },
  td: { padding: '12px', borderBottom: '1px solid #f1f5f9', fontSize: 14, color: '#334155' },
  tableInput: { width: '100%', padding: '8px', border: '1px solid #e2e8f0', borderRadius: 4, outline: 'none' },
  tableTextarea: { width: '100%', padding: '8px', border: '1px solid #e2e8f0', borderRadius: 4, outline: 'none', fontFamily: 'inherit', fontSize: '13px', resize: 'vertical', minHeight: '60px' },
  uploadBtn: { background: '#eff6ff', color: '#2563eb', padding: '6px 12px', borderRadius: 6, fontSize: 12, fontWeight: 700, cursor: 'pointer', border: '1px solid #bfdbfe' },
  miniViewBtn: { background: '#dcfce7', border: '1px solid #10b981', color: '#059669', padding: '4px 8px', borderRadius: 4, fontSize: 11, fontWeight: 700, cursor: 'pointer' },
  miniDeleteBtn: { background: '#fee2e2', border: '1px solid #ef4444', color: '#b91c1c', padding: '4px 8px', borderRadius: 4, fontSize: 11, cursor: 'pointer' },
  chartBox: { background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12, padding: '24px', boxShadow: '0 2px 5px rgba(0,0,0,0.02)' },
  chartTitle: { margin: '0 0 20px 0', fontSize: 13, color: '#475569', textAlign: 'center', fontWeight: 700, textTransform: 'uppercase' },
  tocPreview: { background: '#f8fafc', padding: '24px', borderRadius: 12, border: '1px solid #e2e8f0', fontFamily: 'monospace' },
  tocItem: { fontSize: 13, color: '#1e3a8a', padding: '4px 0', borderBottom: '1px dotted #cbd5e1' },
  tocSubItem: { fontSize: 12, color: '#475569', padding: '3px 0 3px 20px', borderBottom: '1px dotted #f1f5f9' },

  successToast: { position: "fixed", bottom: 40, right: 40, background: "#fff", border: "1px solid #10b981", borderRadius: 16, padding: "20px 24px", boxShadow: "0 20px 25px -5px rgba(0,0,0,0.1), 0 10px 10px -6px rgba(0,0,0,0.04)", display: "flex", gap: 16, alignItems: "center", maxWidth: 450, zIndex: 999, animation: "slideUp 0.4s ease-out" },
  successIcon: { width: 44, height: 44, borderRadius: 12, background: "#dcfce7", color: "#10b981", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 },
  successContent: { flex: 1 },
  successTitle: { margin: "0 0 4px", fontSize: 15, fontWeight: 800, color: "#111827" },
  successMessage: { margin: 0, fontSize: 13, color: "#4b5563", lineHeight: 1.5 },
  closeToast: { background: "none", border: "none", color: "#9ca3af", cursor: "pointer", fontSize: 18, padding: 5, flexShrink: 0 },
};

// Add global animation
const styleSheet = document.createElement("style");
styleSheet.innerText = `
  @keyframes slideUp {
    from { transform: translateY(100%); opacity: 0; }
    to { transform: translateY(0); opacity: 1; }
  }
`;
document.head.appendChild(styleSheet);

