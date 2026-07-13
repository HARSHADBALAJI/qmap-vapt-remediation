import React, { useState, useEffect } from "react";
import { iso9001Checklist } from "../../data/iso9001Checklist";
import { ChevronDown, ChevronRight, CheckSquare, Square, FileText, Image, PlusCircle, Trash2 } from "lucide-react";

const FINDING_OPTIONS = ["Nonconformity", "Observation", "Opportunities for Improvement", "Compliance"];
const RISK_LEVEL_OPTIONS = ["Critical", "High", "Medium", "Low"];

const toBase64 = file => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result);
    reader.onerror = error => reject(error);
});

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

export default function AuditChecklist({ 
  initialRows, 
  initialSelectedIds, 
  initialDeptChecklists,
  reviewerNote, 
  isProjectAudit, 
  onSubmit, 
  onPreview,
  onBack, 
  onViewFeedback, 
  allowedDepts,
  isReadOnly,
  isLeadAuditor
}) {
  const [submitting, setSubmitting] = useState(false);
  const [activeDept, setActiveDept] = useState(allowedDepts && allowedDepts.length > 0 ? allowedDepts[0] : null);

  // Initialize data for all departments
  const [deptData, setDeptData] = useState(() => {
    const data = {};
    const depts = allowedDepts && allowedDepts.length > 0 ? allowedDepts : [null];
    
    depts.forEach(d => {
      const stored = initialDeptChecklists ? initialDeptChecklists[d] : null;
      
      const rawRows = stored?.rows || initialRows;
      const base = (rawRows && rawRows.length > 0) ? rawRows : iso9001Checklist;
      
      data[d] = {
        rows: base.map(r => ({
          ...r,
          finding: r.finding || "",
          currentEvidence: r.currentEvidence || "",
          areaOfFinding: r.areaOfFinding || "",
          requirements: r.requirements || "",
          ownerDept: r.ownerDept || d || "", // Default owner to current dept
          attachments: r.attachments || [],
          riskLevel: r.riskLevel || "",
          targetDate: r.targetDate || ""
        })),
        selectedIds: stored?.selectedIds || (initialSelectedIds && initialSelectedIds.length > 0 ? initialSelectedIds.map(Number) : [])
      };
    });
    return data;
  });
  
  // Sync with parent data (polling updates from other auditors)
  useEffect(() => {
    setDeptData(prev => {
      const updated = { ...prev };
      
      // 1. Sync from Departmental Checklists (Project Audits)
      if (initialDeptChecklists) {
        Object.keys(initialDeptChecklists).forEach(d => {
          // Skip updating the active department to avoid overwriting current user's unsaved edits
          if (d !== activeDept) {
             const stored = initialDeptChecklists[d];
             if (stored) {
                updated[d] = {
                  rows: (stored.rows || []).map(r => ({
                    ...r,
                    finding: r.finding || "",
                    currentEvidence: r.currentEvidence || "",
                    areaOfFinding: r.areaOfFinding || "",
                    requirements: r.requirements || "",
                    ownerDept: r.ownerDept || d || "",
                    attachments: r.attachments || [],
                    riskLevel: r.riskLevel || "",
                    targetDate: r.targetDate || ""
                  })),
                  selectedIds: stored.selectedIds || []
                };
             }
          }
        });
      }

      // 2. Sync from Global Rows (HQ Audits or if no depts are used)
      if (!activeDept && initialRows && initialRows.length > 0) {
         // If we are in an HQ audit (activeDept is null), we only sync if the remote data changed
         // and we aren't currently middle of an edit session (handled by skipping if possible, 
         // but for null dept we just merge the rows if they are different)
         // To be safe, we only update if the lengths or some key fields differ
         const currentNullDept = updated[null];
         if (!currentNullDept || JSON.stringify(currentNullDept.selectedIds) !== JSON.stringify(initialSelectedIds)) {
             updated[null] = {
                 rows: initialRows.map(r => ({
                    ...r,
                    finding: r.finding || "",
                    currentEvidence: r.currentEvidence || "",
                    attachments: r.attachments || [],
                    riskLevel: r.riskLevel || "",
                    targetDate: r.targetDate || ""
                 })),
                 selectedIds: initialSelectedIds || []
             };
         }
      }
      
      return updated;
    });
  }, [initialDeptChecklists, initialRows, initialSelectedIds, activeDept]);

  const currentData = deptData[activeDept] || { rows: [], selectedIds: [] };
  const rows = currentData.rows;
  const selectedIds = currentData.selectedIds;

  const paragraphs = [...new Set(rows.map(r => r.par))].filter(Boolean).sort((a,b) => {
    if (a === "Ad-hoc") return 1;
    if (b === "Ad-hoc") return -1;
    return Number(a) - Number(b);
  });

  const [expandedPars, setExpandedPars] = useState(["4"]);

  const handleToggleClause = (id) => {
    if (isReadOnly) return;
    const targetId = typeof id === "string" ? parseInt(id, 10) : id;
    const newSelectedIds = selectedIds.includes(targetId) 
      ? selectedIds.filter(x => x !== targetId) 
      : [...selectedIds, targetId];
    
    setDeptData(prev => ({
      ...prev,
      [activeDept]: { ...prev[activeDept], selectedIds: newSelectedIds }
    }));
  };

  const updateRow = (id, field, val) => {
    if (isReadOnly) return;
    setDeptData(prev => ({
      ...prev,
      [activeDept]: {
        ...prev[activeDept],
        rows: prev[activeDept].rows.map(r => (r.id === id) ? { ...r, [field]: val } : r)
      }
    }));
  };

  const duplicateRow = (id) => {
    if (isReadOnly) return;
    const original = rows.find(r => r.id === id);
    if (!original) return;
    
    const newId = Date.now() + Math.random();
    const newRow = {
      ...original,
      id: newId,
      finding: "",
      currentEvidence: "",
      attachments: [],
      riskLevel: "",
      targetDate: "",
      ownerDept: activeDept || "",
      isDuplicate: true
    };
    
    setDeptData(prev => {
      const idx = prev[activeDept].rows.findIndex(r => r.id === id);
      const nextRows = [...prev[activeDept].rows];
      nextRows.splice(idx + 1, 0, newRow);
      return {
        ...prev,
        [activeDept]: { 
          ...prev[activeDept], 
          rows: nextRows,
          selectedIds: [...prev[activeDept].selectedIds, newId]
        }
      };
    });
  };

  const handleAddAdhocRow = () => {
     if (isReadOnly) return;
     const newId = Date.now() + Math.random();
     const newRow = {
       id: newId,
       par: "Ad-hoc",
       paragraphTitle: "Custom Observations / Manual Entry",
       clauseNo: "",
       clauseTitle: "",
       description: "",
       finding: "",
       currentEvidence: "",
       attachments: [],
       riskLevel: "",
       targetDate: "",
       ownerDept: activeDept || "",
       isAdhoc: true
     };
     setDeptData(prev => ({
       ...prev,
       [activeDept]: {
         ...prev[activeDept],
         rows: [...prev[activeDept].rows, newRow],
         selectedIds: [...prev[activeDept].selectedIds, newId]
       }
     }));
     setExpandedPars(prev => prev.includes("Ad-hoc") ? prev : [...prev, "Ad-hoc"]);
  };

  const removeRow = (id) => {
    if (isReadOnly) return;
    setDeptData(prev => ({
      ...prev,
      [activeDept]: {
        ...prev[activeDept],
        rows: prev[activeDept].rows.filter(r => r.id !== id),
        selectedIds: prev[activeDept].selectedIds.filter(sid => sid !== id)
      }
    }));
  };

  const addAttachment = async (id, file) => {
    if (isReadOnly) return;
    if (!file) return;
    const b64 = await toBase64(file);
    setDeptData(prev => ({
      ...prev,
      [activeDept]: {
        ...prev[activeDept],
        rows: prev[activeDept].rows.map(r => {
          if (r.id === id) {
            return { ...r, attachments: [...(r.attachments || []), { name: file.name, data: b64, type: file.type }] };
          }
          return r;
        })
      }
    }));
  };

  const removeAttachment = (id, idx) => {
    if (isReadOnly) return;
    setDeptData(prev => ({
      ...prev,
      [activeDept]: {
        ...prev[activeDept],
        rows: prev[activeDept].rows.map(r => {
          if (r.id === id) {
            const newer = [...(r.attachments || [])];
            newer.splice(idx, 1);
            return { ...r, attachments: newer };
          }
          return r;
        })
      }
    }));
  };

  const handlePreviewChecklist = () => {
    // Basic validation for current dept
    const missingFindings = rows.filter(r => selectedIds.includes(r.id) && !r.finding);
    if (missingFindings.length > 0) {
      alert(`Finding classification is mandatory for selected clauses in ${activeDept}.\nMissing: ${missingFindings.map(r => r.clauseNo || "(Ad-hoc)").join(", ")}`);
      return;
    }

    setSubmitting(true);
    try {
      if (onPreview) {
        onPreview(rows, selectedIds, activeDept, deptData);
      } else {
        onSubmit(rows, selectedIds, true, activeDept, deptData);
      }
    } catch (err) {
      setSubmitting(false);
    }
  };

  return (
    <div style={s.container}>
      {/* Department Tab Bar */}
      {allowedDepts && allowedDepts.length > 0 && (
        <div style={{ display: "flex", gap: 4, marginBottom: 16, borderBottom: "1px solid #e2e8f0", paddingBottom: "1px" }}>
          {allowedDepts.map(dept => (
            <button
              key={dept}
              onClick={() => setActiveDept(dept)}
              style={{
                padding: "10px 20px",
                borderRadius: "8px 8px 0 0",
                border: "1px solid #e2e8f0",
                borderBottom: activeDept === dept ? "3px solid #1e3a8a" : "1px solid #e2e8f0",
                background: activeDept === dept ? "#fff" : "#f8fafc",
                color: activeDept === dept ? "#1e3a8a" : "#64748b",
                fontWeight: 700,
                fontSize: 13,
                cursor: "pointer",
                transition: "all 0.2s"
              }}
            >
              {dept}
            </button>
          ))}
        </div>
      )}

      <div style={s.card}>
        {reviewerNote && (
          <div style={s.reviewerAlert}>
            <strong>🚩 Reviewer Feedback:</strong>
            <p style={{ margin: "4px 0 0", fontSize: 13 }}>{reviewerNote}</p>
          </div>
        )}

        <div style={s.headerRow}>
          <div style={{ flex: "1 1 300px" }}>
            <h3 style={s.cardTitle}>
                Audit Execution Grid {activeDept ? ` — ${activeDept}` : ""}
              <span style={{ marginLeft: 12, fontSize: 10, background: "#1e3a8a", padding: "4px 10px", borderRadius: 6, color: "#fff", fontWeight: 800, textTransform: "uppercase", display: "inline-flex", alignItems: "center" }}>
                {isProjectAudit ? "PROJECT AUDIT" : "HQ AUDIT"}
              </span>
            </h3>
            <p style={s.cardDesc}>Select clauses to enable the full spreadsheet recording row.</p>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", justifyContent: "flex-end" }}>
             {!isReadOnly && (
                <button type="button" style={{ ...s.submitBtn, background: "#3b82f6" }} onClick={handleAddAdhocRow}>
                    + Add Custom Finding
                </button>
             )}
             {onBack && <button type="button" style={s.backBtn} onClick={onBack}>← Back</button>}
             {!isReadOnly && (
                <button 
                  type="button" 
                  disabled={submitting}
                  style={{ ...s.submitBtn, background: "#059669", opacity: submitting ? 0.7 : 1 }} 
                  onClick={async () => {
                    setSubmitting(true);
                    try {
                      await onSubmit(rows, selectedIds, false, activeDept, deptData);
                    } finally {
                      setSubmitting(false);
                    }
                  }}
                >
                    {submitting ? "Saving..." : "Save Progress"}
                </button>
             )}
             {onViewFeedback && (
                 <button type="button" disabled={submitting} style={{ ...s.submitBtn, background: "#dc2626", border: "1px solid #991b1b" }} onClick={() => onViewFeedback(rows, selectedIds)}>
                       View Manager Feedback
                 </button>
             )}
              {!isReadOnly && (
                <button type="button" disabled={submitting} style={{ ...s.submitBtn, opacity: submitting ? 0.7 : 1 }} onClick={handlePreviewChecklist}>
                    {submitting ? "Processing..." : "Preview Checklist"}
                </button>
              )}
          </div>
        </div>

        <div style={s.accordionWrap}>
          {paragraphs.map(p => {
            const parRows = rows.filter(r => r.par === p);
            const parTitle = parRows[0]?.paragraphTitle || `Clause ${p}`;
            const isExpanded = expandedPars.includes(p);
            const selectedCount = parRows.filter(c => selectedIds.includes(c.id)).length;

            return (
              <div key={p} style={s.accordionItem}>
                {/* Accordion Header */}
                <div onClick={() => setExpandedPars(prev => prev.includes(p) ? prev.filter(x => x !== p) : [...prev, p])} style={s.accordionHeader}>
                  <div style={s.headerLeft}>
                    {isExpanded ? <ChevronDown size={20} color="#1e3a8a" /> : <ChevronRight size={20} color="#1e3a8a" />}
                    <h4 style={s.clauseHeading}>{p} - {parTitle}</h4>
                    {selectedCount > 0 && <span style={s.badgeInfo}>{selectedCount} RECORDED</span>}
                  </div>
                </div>

                {/* Spreadsheet Grid Body */}
                {isExpanded && (
                  <div style={s.accordionBody}>
                    <div style={s.tableContainer}>
                      <table style={s.table}>
                        <thead>
                          <tr>
                            <th style={{...s.th, width: 30, textAlign: "center"}}>☑</th>
                            <th style={{...s.th, width: 40}}>Cl. No</th>
                            <th style={{...s.th, width: 140}}>Clause Title</th>
                            <th style={{...s.th, width: 250}}>Clause Description</th>
                            <th style={{...s.th, width: 350}}>Findings Description</th>
                            <th style={{...s.th, width: 150}}>Finding</th>
                            <th style={{...s.th, width: 120}}>Risk Level</th>
                            <th style={{...s.th, width: 120}}>Target Date</th>
                            {isProjectAudit && <th style={{...s.th, width: 120}}>Owner</th>}
                          </tr>
                        </thead>
                        <tbody>
                          {parRows.map((c) => {
                            const isSelected = selectedIds.includes(c.id);
                            return (
                              <tr key={`row-${c.id}`} style={{ background: isSelected ? "#eef2ff" : "#fff" }}>
                                {/* Checkbox */}
                                <td style={{...s.td, textAlign: "center", cursor: "pointer"}} onClick={() => handleToggleClause(c.id)}>
                                  {isSelected ? <CheckSquare size={18} color="#2563eb" /> : <Square size={18} color="#cbd5e1" />}
                                </td>
                                
                                {/* Read-Only Reference Data (Editable if Ad-hoc) */}
                                <td style={{...s.td, fontWeight: "bold", textAlign: "center"}}>
                                  <div style={{ display: "flex", flexDirection: "column", gap: 8, alignItems: "center" }}>
                                    {c.isAdhoc ? (
                                      <input disabled={isReadOnly} style={s.cellInputSmall} value={c.clauseNo || ""} onChange={e => updateRow(c.id, "clauseNo", e.target.value)} placeholder="No." />
                                    ) : (
                                      <span>{c.clauseNo}</span>
                                    )}
                                    {!isReadOnly && (
                                      <div style={{ display: "flex", gap: 4 }}>
                                        <button type="button" onClick={(e) => { e.stopPropagation(); duplicateRow(c.id); }} title="Add another finding for this clause" style={s.duplicateBtn}>
                                          <PlusCircle size={14} color="#2563eb" />
                                        </button>
                                        {(c.isDuplicate || c.isAdhoc) && (
                                          <button type="button" onClick={(e) => { e.stopPropagation(); removeRow(c.id); }} title="Remove this row" style={s.deleteRowBtn}>
                                            <Trash2 size={14} color="#dc2626" />
                                          </button>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                </td>
                                <td style={s.td}>
                                  {c.isAdhoc ? <input disabled={isReadOnly} style={s.cellInputSmall} value={c.clauseTitle || ""} onChange={e => updateRow(c.id, "clauseTitle", e.target.value)} placeholder="Title" /> : c.clauseTitle}
                                </td>
                                <td style={{...s.td, fontSize: 11}}>
                                  {c.isAdhoc ? <textarea disabled={isReadOnly} style={{...s.cellInputSmall, minHeight: 60}} value={c.description || ""} onChange={e => updateRow(c.id, "description", e.target.value)} placeholder="Module/Description" /> : c.description}
                                </td>

                                {/* Input Areas (Only visible if selected) */}
                                {isSelected ? (
                                  <>
                                    <td style={s.td}>
                                      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                                        {c.finding === "Nonconformity" && (
                                          <>
                                            <div>
                                              <label style={{ fontSize: 9, fontWeight: 800, color: '#1e3a8a', display: 'block', marginBottom: 2 }}>AREA / LOCATION:</label>
                                              <input 
                                                disabled={isReadOnly}
                                                style={{ ...s.cellInputSmall, fontSize: 10, padding: '4px 8px' }}
                                                placeholder="Specify exact location..."
                                                value={c.areaOfFinding || ""}
                                                onChange={e => updateRow(c.id, "areaOfFinding", e.target.value)}
                                              />
                                            </div>
                                            <div>
                                              <label style={{ fontSize: 9, fontWeight: 800, color: '#1e3a8a', display: 'block', marginBottom: 2 }}>REQUIREMENT / REF:</label>
                                              <input 
                                                disabled={isReadOnly}
                                                style={{ ...s.cellInputSmall, fontSize: 10, padding: '4px 8px' }}
                                                placeholder="Document reference..."
                                                value={c.requirements || ""}
                                                onChange={e => updateRow(c.id, "requirements", e.target.value)}
                                              />
                                            </div>
                                          </>
                                        )}
                                        <div>
                                          <label style={{ fontSize: 9, fontWeight: 800, color: '#1e3a8a', display: 'block', marginBottom: 2 }}>FINDINGS DESCRIPTION:</label>
                                          <textarea 
                                            disabled={isReadOnly}
                                            style={{ ...s.evidenceTypeArea, minHeight: 80, padding: '8px' }} 
                                            placeholder="Detail the non-compliance observed..."
                                            value={c.currentEvidence || ""}
                                            onChange={e => updateRow(c.id, "currentEvidence", e.target.value)}
                                          />
                                        </div>
                                      </div>
                                      
                                      {c.reviewerComment && (
                                        <div style={{ marginTop: 8, padding: 8, background: "#fee2e2", borderLeft: "3px solid #dc2626", borderRadius: 4, fontSize: 11 }}>
                                           <strong style={{ color: "#991b1b" }}>QA Manager Comment: </strong>
                                           <span style={{ color: "#7f1d1d" }}>{c.reviewerComment}</span>
                                        </div>
                                      )}
                                      <div style={s.attachmentZone}>
                                        <div style={s.attachHeader}>
                                           <span style={{ fontSize: 9, fontWeight: 700, color: "#64748b" }}>EVIDENCE ATTACHMENTS</span>
                                           {!isReadOnly && (
                                              <label style={s.addFileBtn}>+ Add <input type="file" multiple style={{ display: "none" }} onChange={(e) => {
                                                   Array.from(e.target.files).forEach(f => addAttachment(c.id, f));
                                              }} /></label>
                                           )}
                                        </div>
                                        <div style={s.fileList}>
                                           {(c.attachments || []).map((file, idx) => (
                                              <div key={idx} style={s.fileItemCompact}>
                                                 <span style={s.fileName} title={file.name}>
                                                    {file.type?.includes("image") ? <Image size={10} /> : <FileText size={10} />} {file.name.length > 15 ? file.name.slice(0, 15) + "..." : file.name}
                                                 </span>
                                                 <div style={s.fileActions}>
                                                    <button type="button" onClick={() => viewBase64(file.data)} style={s.viewFile}>View</button>
                                                    {!isReadOnly && <button type="button" onClick={() => removeAttachment(c.id, idx)} style={s.removeFile}>✕</button>}
                                                 </div>
                                              </div>
                                           ))}
                                        </div>
                                      </div>
                                    </td>
                                    
                                    <td style={s.td}>
                                      <select 
                                        disabled={isReadOnly}
                                        style={{
                                          ...s.cellSelectSmall,
                                          border: (isSelected && !c.finding) ? "1.5px solid #dc2626" : "1px solid #cbd5e1",
                                          background: (isSelected && !c.finding) ? "#fef2f2" : "#fff"
                                        }} 
                                        value={c.finding || ""} 
                                        onChange={e => updateRow(c.id, "finding", e.target.value)}
                                      >
                                        <option value="">- Select Finding -</option>
                                        {FINDING_OPTIONS.map(o => <option key={o} value={o}>{o}</option>)}
                                      </select>
                                    </td>

                                    <td style={s.td}>
                                      <select disabled={isReadOnly} style={s.cellSelectSmall} value={c.riskLevel || ""} onChange={e => updateRow(c.id, "riskLevel", e.target.value)}>
                                        <option value="">- Risk Level -</option>
                                        {RISK_LEVEL_OPTIONS.map(v => <option key={v} value={v}>{v}</option>)}
                                      </select>
                                    </td>

                                    <td style={s.td}>
                                      <input 
                                        type="date" 
                                        disabled={isReadOnly}
                                        style={{
                                          ...s.cellInputSmall, 
                                          border: ((c.finding === "Nonconformity" || c.finding === "Observation") && !c.targetDate) ? "1.5px solid #dc2626" : "1px solid #cbd5e1",
                                          background: ((c.finding === "Nonconformity" || c.finding === "Observation") && !c.targetDate) ? "#fef2f2" : "#fff"
                                        }} 
                                        value={c.targetDate || ""} 
                                        onChange={e => updateRow(c.id, "targetDate", e.target.value)} 
                                      />
                                    </td>

                                    {isProjectAudit && (
                                      <td style={s.td}>
                                        <select disabled={isReadOnly} style={s.cellSelectSmall} value={c.ownerDept || ""} onChange={e => updateRow(c.id, "ownerDept", e.target.value)}>
                                          <option value="">- Select Owner -</option>
                                          {(allowedDepts && allowedDepts.length > 0 ? allowedDepts : []).map(d => <option key={d} value={d}>{d}</option>)}
                                        </select>
                                      </td>
                                    )}
                                  </>
                                ) : (
                                  <td colSpan={isProjectAudit ? 5 : 4} style={{...s.td, background: "#f8fafc", color: "#94a3b8", fontStyle: "italic", textAlign: "center"}}>
                                    Select requirement to record findings
                                  </td>
                                )}
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

const s = {
  container: { padding: "8px" },
  card: { background: "#fff", borderRadius: 12, padding: "20px", boxShadow: "0 2px 12px rgba(0,0,0,0.06)", border: "1px solid #e2e8f0" },
  reviewerAlert: { background: "#fef2f2", border: "1px solid #fecaca", color: "#991b1b", padding: "14px 20px", borderRadius: 10, marginBottom: 20 },
  headerRow: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24, flexWrap: "wrap", gap: 16 },
  cardTitle: { fontSize: 20, fontWeight: 900, color: "#1e3a8a", margin: 0, display: "flex", alignItems: "center", flexWrap: "wrap", gap: 8 },
  cardDesc: { fontSize: 13, color: "#64748b", marginTop: 4 },
  
  submitBtn: { background: "linear-gradient(135deg, #1e40af 0%, #2563eb 100%)", color: "#fff", border: "none", borderRadius: 8, padding: "10px 20px", fontSize: 13, fontWeight: 700, cursor: "pointer", display: "flex", alignItems: "center", gap: 8, minHeight: "40px" },
  backBtn: { background: "#f1f5f9", color: "#475569", border: "none", borderRadius: 8, padding: "10px 16px", fontSize: 13, fontWeight: 600, cursor: "pointer", minHeight: "40px" },

  accordionWrap: { display: "flex", flexDirection: "column", gap: 10 },
  accordionItem: { background: "#fff", border: "1px solid #e2e8f0", borderRadius: 8, overflow: "hidden" },
  accordionHeader: { padding: "12px 16px", display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer", background: "#fcfdfe" },
  headerLeft: { display: "flex", alignItems: "center", gap: 10, flex: 1 },
  clauseHeading: { fontSize: 15, fontWeight: 800, color: "#1e3a8a", margin: 0 },
  badgeInfo: { fontSize: 10, background: "#eff6ff", color: "#1e40af", padding: "2px 8px", borderRadius: 12, fontWeight: 800 },

  accordionBody: { borderTop: "1px solid #e2e8f0" },
  
  tableContainer: { overflowX: "auto", maxWidth: "100%", paddingBottom: "10px" },
  table: { width: "100%", minWidth: "1200px", borderCollapse: "collapse", border: "1px solid #cbd5e1" },
  th: { background: "#1e3a8a", color: "#fff", padding: "10px", fontSize: 11, fontWeight: 600, borderRight: "1px solid #1e40af", borderBottom: "1px solid #1e40af", textTransform: "none", letterSpacing: "0.02em", whiteSpace: "nowrap" },
  td: { padding: "10px", border: "1px solid #cbd5e1", fontSize: 12, color: "#334155", verticalAlign: "top" },
  
  evidenceTypeArea: { width: "100%", padding: "10px", borderRadius: 4, border: "1px solid #cbd5e1", fontSize: 12, outline: "none", minHeight: "180px", background: "#fff", boxSizing: "border-box", fontFamily: "inherit", resize: "vertical" },
  
  attachmentZone: { background: "#f8fafc", border: "1px dashed #cbd5e1", borderRadius: 4, padding: "6px", marginTop: 6 },
  attachHeader: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 },
  addFileBtn: { fontSize: 10, fontWeight: 700, color: "#2563eb", cursor: "pointer" },
  fileList: { display: "flex", flexDirection: "column", gap: 2 },
  fileItemCompact: { display: "flex", justifyContent: "space-between", alignItems: "center", background: "#fff", padding: "2px 6px", borderRadius: 4, border: "1px solid #e2e8f0" },
  fileName: { fontSize: 10, color: "#1e293b", fontWeight: 600, display: "flex", alignItems: "center", gap: 4 },
  fileActions: { display: "flex", gap: 6 },
  viewFile: { background: "none", border: "none", color: "#2563eb", fontSize: 9, fontWeight: 700, cursor: "pointer", padding: 0, textDecoration: "underline" },
  removeFile: { background: "none", border: "none", color: "#dc2626", fontSize: 10, fontWeight: 700, cursor: "pointer", padding: 0 },

  cellInputSmall: { width: "100%", padding: "6px", borderRadius: 4, border: "1px solid #cbd5e1", fontSize: 11, background: "#fff", outline: "none", boxSizing: "border-box" },
  cellSelectSmall: { width: "100%", padding: "6px", borderRadius: 4, border: "1px solid #cbd5e1", fontSize: 11, background: "#fff", cursor: "pointer", boxSizing: "border-box" },

  duplicateBtn: { background: "none", border: "none", cursor: "pointer", padding: 2, display: "flex", borderRadius: "50%", marginTop: 4 },
  deleteRowBtn: { background: "none", border: "none", cursor: "pointer", padding: 2, display: "flex", borderRadius: "50%", marginTop: 4 }
};
