import React, { useState, useMemo } from "react";
import { iso9001Checklist } from "../../data/iso9001Checklist";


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
  const [expanded, setExpanded] = React.useState(false);
  if (!text) return null;
  const words = text.split(/\s+/);
  if (words.length <= wordLimit) return <span>{text}</span>;

  return (
    <span>
      {expanded ? text : words.slice(0, wordLimit).join(" ") + "..."}
      <button 
        type="button" 
        onClick={(e) => { e.preventDefault(); setExpanded(!expanded); }} 
        style={{ background: "none", border: "none", color: "#2563eb", cursor: "pointer", fontSize: 11, fontWeight: 700, padding: 0, marginLeft: 6, textDecoration: "underline" }}
      >
        {expanded ? "Show Less" : "Show More"}
      </button>
    </span>
  );
};

export default function ReviewerView({ report, reviewerNote, onSubmit, onCirculate, onBack, isReadOnly = false, title, desc, actionRow, initialDeptChecklists }) {
  const [note, setNote] = useState("");
  const [previewSearch, setPreviewSearch] = useState("");
  const [previewFinding, setPreviewFinding] = useState("");
  const [showClauseComments, setShowClauseComments] = useState(false);

  // Re-enrich rows with static checklist data
  const enrichedRows = useMemo(() => {
    const rawRows = report?.checklistRows || [];
    return rawRows.map(row => {
      const staticData = iso9001Checklist.find(s => s.id === row.id) || 
                         iso9001Checklist.find(s => s.clauseNo === (row.clauseNo || row.clause));
      if (staticData) {
        return {
          ...staticData,
          ...row,
          clauseNo: staticData.clauseNo || row.clauseNo || row.clause,
          clauseTitle: staticData.clauseTitle || row.clauseTitle,
          description: staticData.description || row.description
        };
      }
      return row;
    });
  }, [report?.checklistRows]);

  // Use the enriched rows as the source of truth
  const [allRows, setAllRows] = useState(enrichedRows);

  // Sync rows if report changes
  React.useEffect(() => {
     setAllRows(enrichedRows);
  }, [enrichedRows]);

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit(note, "approved", allRows);
  };

  return (
    <>
      <div style={s.card}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 20 }}>
          <div>
            <h3 style={s.cardTitle}>{title || " Reviewer — Audit Report Verification"}</h3>
            <p style={s.cardDesc}>
              {desc || "Comprehensive display of selected clauses, standard requirements, and findings."}
            </p>
          </div>
          {onBack && <button type="button" style={s.backBtn} onClick={onBack}>← Back</button>}
        </div>

        {reviewerNote && (
           <div style={{ background: "#f0f9ff", border: "1px solid #bae6fd", borderLeft: "5px solid #0284c7", padding: "16px 20px", borderRadius: 10, marginBottom: 28 }}>
              <strong style={{ color: "#0369a1", fontSize: 15, display: "block", marginBottom: 4 }}>📝 Reviewer's Overall Feedback:</strong>
              <p style={{ margin: 0, fontSize: 14, color: "#0c4a6e", fontStyle: "italic", lineHeight: 1.5 }}>"{reviewerNote}"</p>
           </div>
        )}


        {/* Audit Info Header */}
        <div style={{ background: "#f8fafc", padding: "20px 24px", borderRadius: 12, marginBottom: 28, border: "1px solid #e2e8f0" }}>
           <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px 30px" }}>
              <div style={s.infoLine}><strong>Unit:</strong> {report?.opening?.department}</div>
              <div style={s.infoLine}><strong>Auditee:</strong> {report?.opening?.auditeeName}</div>
              <div style={s.infoLine}><strong>Opening Date:</strong> {report?.opening?.meetingDate || "—"}</div>
              <div style={s.infoLine}><strong>Opening Time:</strong> {report?.opening?.meetingTime || "—"}</div>
           </div>
            {report?.opening?.briefDesc && (
              <div style={{ marginTop: 16, paddingTop: 12, borderTop: "1px solid #e2e8f0" }}>
                 <strong>🎯 Audit Description & Scope:</strong>
                 <p style={{ 
                   margin: "4px 0 0", 
                   fontSize: 13, 
                   color: "#475569",
                   overflowWrap: "break-word",
                   wordBreak: "break-all"
                 }}>{report.opening.briefDesc}</p>
              </div>
            )}

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20, marginTop: 16, paddingTop: 12, borderTop: "1px solid #e2e8f0" }}>
               {report?.opening?.attendees && report.opening.attendees.length > 0 && (
                 <div>
                   <strong>👥 Opening Meeting Attendees:</strong>
                   <ul style={{ margin: "8px 0 0", paddingLeft: 16, fontSize: 13, color: "#475569" }}>
                     {report.opening.attendees.map((a, i) => (
                        <li key={i}>{a.name} <span style={{fontSize: 11, color: "#94a3b8"}}>({a.role || "N/A"})</span></li>
                     ))}
                   </ul>
                 </div>
               )}
               {report?.closeout?.attendees && report.closeout.attendees.length > 0 && (
                 <div>
                   <strong>👥 Closing Meeting Attendees:</strong>
                   <ul style={{ margin: "8px 0 0", paddingLeft: 16, fontSize: 13, color: "#475569" }}>
                     {report.closeout.attendees.map((a, i) => (
                        <li key={i}>{a.name} <span style={{fontSize: 11, color: "#94a3b8"}}>({a.role || "N/A"})</span></li>
                     ))}
                   </ul>
                 </div>
               )}
            </div>

            {report?.closeout?.summary && (
               <div style={{ marginTop: 16, paddingTop: 12, borderTop: "1px solid #e2e8f0" }}>
                  <strong> Closeout Summary:</strong>
                  <p style={{ 
                    margin: "4px 0 0", 
                    fontStyle: "italic", 
                    fontSize: 13, 
                    color: "#475569",
                    overflowWrap: "break-word",
                    wordBreak: "break-all"
                  }}>{report.closeout.summary}</p>
                  
                  {report.closeout.attachments && report.closeout.attachments.length > 0 && (
                    <div style={{ marginTop: 10, display: "flex", flexWrap: "wrap", gap: 8 }}>
                       {report.closeout.attachments.map((att, idx) => (
                         <div key={idx} style={{ background: "#f1f5f9", padding: "4px 10px", borderRadius: 6, fontSize: 11, border: "1px solid #cbd5e1", display: "flex", alignItems: "center", gap: 6 }}>
                            <span style={{ fontWeight: 600 }}>  {att.name}</span>
                            <button 
                              type="button" 
                              onClick={() => viewBase64(att.data)}
                              style={{ background: "none", border: "none", color: "#2563eb", fontSize: 10, fontWeight: 700, cursor: "pointer", textDecoration: "underline", padding: 0 }}
                            >View</button>
                         </div>
                       ))}
                    </div>
                  )}
               </div>
            )}
        </div>

        <div style={{ display: "flex", gap: 12, marginBottom: 16 }}>
           <input 
             type="text" 
             placeholder="Search in descriptions & findings..." 
             value={previewSearch}
             onChange={e => setPreviewSearch(e.target.value)}
             style={{ padding: "8px 12px", border: "1px solid #cbd5e1", borderRadius: 8, fontSize: 13, width: 280, outline: "none", fontFamily: "inherit" }}
           />
           <select 
             value={previewFinding}
             onChange={e => setPreviewFinding(e.target.value)}
             style={{ padding: "8px 12px", border: "1px solid #cbd5e1", borderRadius: 8, fontSize: 13, width: 200, outline: "none", fontFamily: "inherit" }}
           >
             <option value="">All Findings</option>
             <option value="Nonconformity">Nonconformity</option>
             <option value="Observation">Observation</option>
             <option value="Opportunities for Improvement">Opportunities for Improvement</option>
             <option value="Compliance">Compliance</option>
           </select>
        </div>

        <div>
          {(() => {
            const isProjectAudit = (report?.opening?.department || "").includes(" — ");
            
            // Group the filtered rows by department
            const groupedRows = allRows.reduce((acc, r) => {
                const matchFilter = previewFinding ? r.finding === previewFinding : true;
                const keywords = previewSearch.toLowerCase();
                const evidenceMatch = (r.currentEvidence || "").toLowerCase().includes(keywords);
                const descMatch = (r.description || "").toLowerCase().includes(keywords);
                const findingMatch = (r.finding || "").toLowerCase().includes(keywords);
                const matchSearch = !keywords || evidenceMatch || findingMatch || descMatch;
                
                if (matchFilter && matchSearch) {
                   const dept = r.deptName || "General / Other";
                   if (!acc[dept]) acc[dept] = [];
                   acc[dept].push(r);
                }
                return acc;
            }, {});

            const departments = Object.keys(groupedRows).sort();

            if (departments.length === 0) {
               return (
                  <div style={{ padding: "30px", textAlign: "center", color: "#64748b", border: "1px solid #e2e8f0", borderRadius: 12 }}>
                     No matching findings found.
                  </div>
               );
            }

            return departments.map(dept => (
              <div key={dept} style={{ marginBottom: 40 }}>
                <div style={{ 
                  background: "#1a3a6b", color: "#fff", padding: "10px 20px", 
                  borderRadius: "8px 8px 0 0", fontSize: 15, fontWeight: 800,
                  display: "flex", alignItems: "center", gap: 10
                }}>
                  🏢 Department: {dept}
                </div>
                
                <div style={{ overflowX: "auto", border: "1px solid #1a3a6b", borderRadius: "0 0 8px 8px" }}>
                  <table style={{ ...s.table, border: "none" }}>
                    <thead>
                      <tr>
                        <th style={{ ...s.th, background: "#f1f5f9", color: "#1a3a6b", borderBottom: "2px solid #1a3a6b", width: "60px" }}>No</th>
                        <th style={{ ...s.th, background: "#f1f5f9", color: "#1a3a6b", borderBottom: "2px solid #1a3a6b", width: "350px" }}>Clause Description</th>
                        <th style={{ ...s.th, background: "#f1f5f9", color: "#1a3a6b", borderBottom: "2px solid #1a3a6b", width: "300px" }}>Findings Description</th>
                        <th style={{ ...s.th, background: "#f1f5f9", color: "#1a3a6b", borderBottom: "2px solid #1a3a6b", width: "150px" }}>Finding</th>
                        <th style={{ ...s.th, background: "#f1f5f9", color: "#1a3a6b", borderBottom: "2px solid #1a3a6b", width: "120px" }}>Target Date</th>
                        {isProjectAudit && <th style={{ ...s.th, background: "#f1f5f9", color: "#1a3a6b", borderBottom: "2px solid #1a3a6b", width: "150px" }}>Owner</th>}
                        <th style={{ ...s.th, background: "#f1f5f9", color: "#1a3a6b", borderBottom: "2px solid #1a3a6b", width: "150px" }}>Risk Level</th>
                      </tr>
                    </thead>
                    <tbody>
                      {groupedRows[dept].map((row, idx) => (
                        <tr key={row.id} style={{ background: idx % 2 === 0 ? "#fff" : "#f8fafc" }}>
                          <td style={{ ...s.td, textAlign: "center" }}>
                            <div style={s.clauseId}>{row.clauseNo}</div>
                          </td>
                          <td style={s.td}>
                            <div style={{...s.reqText, fontSize: 13, fontWeight: 800, color: "#1e3a8a", marginBottom: 6}}>{row.clauseTitle}</div>
                            <div style={s.reqText}>
                              <ExpandableText text={row.description} wordLimit={30} />
                            </div>
                          </td>
                          <td style={s.td}>
                            <div style={s.evidenceWrap}>
                              {row.finding === "Nonconformity" && row.areaOfFinding && (
                                <div style={{ marginBottom: 12 }}>
                                   <div style={{ fontSize: 9, fontWeight: 800, color: '#1e3a8a', textTransform: 'uppercase', marginBottom: 2 }}>Area / Location:</div>
                                   <div style={{ fontWeight: 700, color: '#1e3a8a', fontSize: 12 }}>
                                      📍 {row.areaOfFinding}
                                   </div>
                                </div>
                              )}
                              
                              {row.finding === "Nonconformity" && row.requirements && (
                                 <div style={{ marginBottom: 12 }}>
                                    <div style={{ fontSize: 9, fontWeight: 800, color: '#1e3a8a', textTransform: 'uppercase', marginBottom: 2 }}>Requirement / Ref:</div>
                                    <div style={{ padding: '6px 10px', background: '#eff6ff', borderRadius: 8, fontSize: 11, borderLeft: '3px solid #3b82f6', color: '#1e3a8a' }}>
                                       {row.requirements}
                                    </div>
                                 </div>
                               )}

                              <div style={{ fontSize: 9, fontWeight: 800, color: '#64748b', textTransform: 'uppercase', marginBottom: 2 }}>Findings Description:</div>
                              <div style={s.evidenceBody}>
                                {row.currentEvidence ? <ExpandableText text={row.currentEvidence} wordLimit={30} /> : <em style={{color: "#94a3b8"}}>No evidence recorded</em>}
                              </div>
                              
                              {row.attachments && row.attachments.length > 0 && (
                                 <div style={{marginTop: 8, display: "flex", flexDirection: "column", gap: 4}}>
                                    {row.attachments.map((att, i) => (
                                       <div key={i} style={{fontSize: 10, display: "flex", justifyContent: "space-between", background: "#f8fafc", padding: "4px 8px", borderRadius: 4, border: "1px solid #cbd5e1"}}>
                                          <span style={{color: "#1e293b", fontWeight: 600}}>📁 {att.name.slice(0, 15)}...</span>
                                          <button type="button" onClick={() => viewBase64(att.data)} style={{background: "none", border: "none", color: "#2563eb", fontSize: 10, fontWeight: 700, cursor: "pointer", textDecoration: "underline", padding: 0}}>View</button>
                                       </div>
                                    ))}
                                 </div>
                              )}
                              


                              {/* INDIVIDUAL REVIEWER COMMENTS (Visible only on Rejection mode) */}
                              {!isReadOnly && showClauseComments && (
                                <div style={{marginTop: 16}}>
                                  <label style={{...s.label, fontSize: 11, color: "#dc2626", marginBottom: 4}}>Refusal Note for this specific clause:</label>
                                  <textarea 
                                    style={{...s.input, width: "100%", height: 50, fontSize: 12, padding: "8px", boxSizing: "border-box", borderColor: "#fecaca"}} 
                                    placeholder="Explain why this specific requirement was rejected..."
                                    value={row.reviewerComment || ""}
                                    onChange={(e) => {
                                       const newRows = allRows.map(r => (r.id === row.id && r.deptName === row.deptName) ? { ...r, reviewerComment: e.target.value } : r);
                                       setAllRows(newRows);
                                    }}
                                  />
                                </div>
                              )}
                              {isReadOnly && row.reviewerComment && (
                                <div style={{marginTop: 16, background: "#eff6ff", padding: "8px 12px", borderRadius: 8, borderLeft: "3px solid #3b82f6"}}>
                                   <strong style={{fontSize: 11, color: "#1e3a8a"}}>Reviewer Note:</strong>
                                   <p style={{margin: "4px 0 0", fontSize: 12, color: "#334155"}}>{row.reviewerComment}</p>
                                </div>
                              )}
                            </div>
                          </td>
                          <td style={{ ...s.td, textAlign: "center" }}>
                            <CatBadge cat={row.finding} />
                          </td>
                          <td style={{ ...s.td, textAlign: "center" }}>
                            <div style={{ fontWeight: 600, color: "#1e3a8a" }}>{row.targetDate || "—"}</div>
                          </td>
                          {isProjectAudit && (
                            <td style={s.td}>
                              <div style={{ fontWeight: 600, color: "#334155" }}>{row.ownerDept || "Unassigned"}</div>
                            </td>
                          )}
                          <td style={s.td}>
                            <div style={s.metaWrap}>
                              <div style={s.metaItem}>{row.riskLevel || "—"}</div>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ));
          })()}
        </div>

        {!isReadOnly && (
          <form onSubmit={handleSubmit}>
            <div style={s.field}>
              <label style={s.label}>Reviewer Verification Comments</label>
              <textarea style={{ ...s.input, height: 100, resize: "vertical" }}
                placeholder="Provide final comments or instructions for the auditor/auditee..."
                value={note}
                onChange={e => setNote(e.target.value)} />
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 12, marginTop: 24 }}>
              {!showClauseComments && (
                 <button 
                   type="button" 
                   style={{ ...s.submitBtn, background: "#dc2626" }}
                   onClick={() => {
                     setShowClauseComments(true);
                     alert("Clause commenting mode enabled. You can now add feedback under each specific clause, then click 'Send changes to auditor' at the bottom when finished.");
                   }}
                 >
                   Changes needed and add comments
                 </button>
              )}
              {showClauseComments && (
                 <button 
                   type="button" 
                   style={{ ...s.submitBtn, background: "#991b1b" }}
                   onClick={() => {
                     if(!note.trim()){ alert("Please provide general comments in the box below to explain the changes needed."); return; }
                     onSubmit(note, "rejected", allRows);
                   }}
                 >
                   Send changes to auditor
                 </button>
              )}
              {!showClauseComments && (
                 <button type="submit" style={s.submitBtn}>
                   Approve and notify auditor
                 </button>
              )}
            </div>

            {actionRow}
          </form>
        )}
        
        {/* Custom Actions Block For Non-Forms */}
        {isReadOnly && actionRow && (
          <div style={{ marginTop: 24, paddingTop: 20, borderTop: "1px solid #e2e8f0" }}>
             {actionRow}
          </div>
        )}
      </div>

      {/* Removed separate Auditor circulation card from this view */}
    </>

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
  card: { background: "#fff", borderRadius: 16, padding: "32px", boxShadow: "0 4px 20px rgba(0,0,0,0.06)", border: "1px solid #e2e8f0", marginBottom: 20 },
  greenCard: { background: "#f0fdf4", border: "1px solid #bbf7d0", borderRadius: 16, padding: "32px", marginBottom: 40, boxShadow: "0 4px 15px rgba(22,163,74,0.1)" },
  cardTitle: { fontSize: 22, fontWeight: 800, color: "#1e3a8a", margin: "0 0 4px 0", letterSpacing: "-0.01em" },
  cardDesc: { fontSize: 14, color: "#64748b", margin: 0 },
  infoLine: { fontSize: 13, color: "#374151" },
  
  table: { width: "100%", borderCollapse: "collapse", fontSize: 13, tableLayout: "fixed" },
  th: { background: "#f8fafc", color: "#64748b", padding: "14px 16px", textAlign: "left", fontWeight: 700, textTransform: "uppercase", fontSize: 11, borderBottom: "2px solid #e2e8f0" },
  td: { padding: "20px 16px", borderBottom: "1px solid #f1f5f9", verticalAlign: "top" },
  
  clauseId: { background: "#f1f5f9", color: "#334155", padding: "6px 10px", borderRadius: 6, fontWeight: 800, fontSize: 13, display: "inline-block" },
  reqText: { fontSize: 13, color: "#1e293b", marginBottom: 12, lineHeight: 1.5, fontWeight: 600 },
  qBox: { fontSize: 12, color: "#475569", background: "#f0f7ff", padding: "10px 14px", borderRadius: 8, borderLeft: "4px solid #3b82f6", lineHeight: 1.5 },
  
  evidenceWrap: { display: "flex", flexDirection: "column" },
  evidenceLabel: { fontSize: 11, fontWeight: 800, color: "#94a3b8", textTransform: "uppercase", marginBottom: 4 },
  evidenceBody: { fontSize: 13, color: "#334155", lineHeight: 1.5, background: "#fff", padding: "8px 12px", borderRadius: 8, border: "1px solid #f1f5f9" },
  filePill: { marginTop: 8, padding: "4px 10px", borderRadius: 6, background: "#f1f5f9", fontSize: 11, color: "#475569", display: "inline-block", alignSelf: "flex-start", border: "1px solid #e2e8f0" },
  
  metaWrap: { display: "flex", flexDirection: "column", gap: 4 },
  metaItem: { fontSize: 11, fontWeight: 700, color: "#64748b" },

  field: { display: "flex", flexDirection: "column" },
  label: { fontSize: 14, fontWeight: 700, color: "#1e293b", marginBottom: 10 },
  input: { padding: "12px 16px", borderRadius: 10, border: "1.5px solid #e2e8f0", fontSize: 14, outline: "none", color: "#1e293b", background: "#fcfdfe" },
  
  backBtn: { background: "#fff", color: "#475569", border: "1px solid #cbd5e1", borderRadius: 10, padding: "10px 24px", fontSize: 14, fontWeight: 600, cursor: "pointer" },
  submitBtn: { background: "linear-gradient(135deg, #1e3a8a 0%, #2563eb 100%)", color: "#fff", border: "none", borderRadius: 10, padding: "12px 32px", fontSize: 14, fontWeight: 700, cursor: "pointer", boxShadow: "0 4px 12px rgba(37,99,235,0.2)" },
  greenBtn: { background: "linear-gradient(135deg, #15803d 0%, #16a34a 100%)", color: "#fff", border: "none", borderRadius: 10, padding: "14px 32px", fontSize: 15, fontWeight: 700, cursor: "pointer", boxShadow: "0 4px 12px rgba(22,163,74,0.2)" },
};
