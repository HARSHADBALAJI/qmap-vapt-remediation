import React, { useState, useMemo } from "react";
import { iso9001Checklist } from "../../data/iso9001Checklist";

const toBase64 = file => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result);
    reader.onerror = error => reject(error);
});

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

export default function AuditeeResponse({ responses, onSubmit, onBack, report, auditSlot, isReadOnly = false }) {
  // Re-enrich rows with static checklist data
  const enrichedRows = useMemo(() => {
    return (responses || []).map(row => {
      const staticData = iso9001Checklist.find(s => s.id === row.id) || 
                         iso9001Checklist.find(s => s.clauseNo === (row.isoClauseNo || row.clauseNo || row.clause));
      if (staticData) {
        return {
          ...staticData,
          ...row,
          isoClauseNo: staticData.clauseNo || row.isoClauseNo || row.clauseNo || row.clause,
          isoClauseTitle: staticData.clauseTitle || row.isoClauseTitle || row.clauseTitle
        };
      }
      return row;
    });
  }, [responses]);

  const [rows, setRows] = useState(enrichedRows);

  // Sync rows if responses prop changes
  React.useEffect(() => {
     setRows(enrichedRows);
  }, [enrichedRows]);

  const update = (id, field, val) =>
    setRows(prev => prev.map(r => r.id === id ? { ...r, [field]: val } : r));

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit(rows);
  };

  return (
    <div style={s.card}>
      <h3 style={s.cardTitle}>📨 Auditee — View Report & Submit Response</h3>
      <p style={s.cardDesc}>
        Please review the audit report and specify corrective actions for each finding.
      </p>
      
      {/* Header Audit Info */}
      <div style={{ background: "#f8fafc", padding: "24px", borderRadius: 12, marginBottom: 28, border: "1px solid #e2e8f0" }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px 32px" }}>
            <div style={s.infoLine}><strong>Unit Name:</strong> {auditSlot?.unit_name}</div>
            <div style={s.infoLine}><strong>Auditor(s):</strong> {Array.isArray(auditSlot?.auditor) ? auditSlot.auditor.join(", ") : auditSlot?.auditor}</div>
            <div style={s.infoLine}><strong>Audit Date:</strong> {report?.opening?.meetingDate || "—"}</div>
            <div style={s.infoLine}><strong>Audit Category:</strong> {auditSlot?.audit_type === 'hq' ? "Head Office" : "Internal"} Audit</div>
            <div style={s.infoLine}><strong>Standard:</strong> ISO 9001:2015</div>
            <div style={s.infoLine}><strong>Location:</strong> {report?.opening?.location || "—"}</div>
        </div>
        
        <div style={{ marginTop: 20, paddingTop: 16, borderTop: "1px solid #e2e8f0" }}>
            <div style={{ fontSize: 13, marginBottom: 4 }}><strong>Description / Scope :</strong></div>
            <div style={{ fontSize: 13, color: "#4b5563" }}>{report?.opening?.briefDesc || "No scope specified."}</div>
        </div>
        
        <div style={{ marginTop: 16, background: "#fff", padding: "16px", borderLeft: "4px solid #1a3a6b", borderRadius: 4, boxShadow: "0 1px 3px rgba(0,0,0,0.05)" }}>
           <div style={{ fontSize: 13, fontWeight: 700, color: "#1e3a5f" }}>📝 Auditor's Conclusion / Closeout Summary:</div>
           <p style={{ margin: "6px 0 16px", fontSize: 13, fontStyle: "italic", color: "#475569", lineHeight: 1.5 }}>
              {report?.closeout?.summary || "General conclusion not specified."}
           </p>
           
           {report?.closeout?.attachments && report.closeout.attachments.length > 0 && (
             <div style={{ display: "flex", flexDirection: "column", gap: 10, paddingTop: 12, borderTop: "1px solid #f1f5f9" }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: "#1e3a8a" }}>📎 Closeout Meeting Attachments:</span>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                  {report.closeout.attachments.map((att, idx) => (
                    <div key={idx} style={{ background: "#eff6ff", border: "1px solid #bfdbfe", padding: "6px 12px", borderRadius: 8, display: "flex", alignItems: "center", gap: 8 }}>
                      <span style={{ fontSize: 11, color: "#1e40af", fontWeight: 600 }}>{att.name}</span>
                      <button 
                        type="button" 
                        onClick={() => viewBase64(att.data)}
                        style={{ background: "none", border: "none", color: "#2563eb", cursor: "pointer", fontSize: 10, fontWeight: 800, textDecoration: "underline" }}
                      >View File</button>
                    </div>
                  ))}
                </div>
             </div>
           )}
        </div>
      </div>

      <form onSubmit={handleSubmit}>
        <div style={{ overflowX: "auto" }}>
          <table style={s.table}>
            <thead>
              <tr>
                <th style={s.th}>#</th>
                <th style={s.th}>ISO Clause</th>
                <th style={s.th}>Findings / Category</th>
                <th style={s.th}>Risk Level</th>
                <th style={s.th}>Target Date</th>
                <th style={{ ...s.th, background: "#15603a" }}>Action Taken *</th>
                <th style={{ ...s.th, background: "#15603a" }}>Evidence *</th>
                <th style={{ ...s.th, background: "#15603a" }}>NC Closure *</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, idx) => (
                <tr key={row.id} style={{ background: idx % 2 === 0 ? "#fff" : "#f9fafb" }}>
                  <td style={{ ...s.td, textAlign: "center" }}>{idx + 1}</td>
                  <td style={s.td}>
                    <strong>{row.isoClauseNo}</strong>
                    <br />
                    <span style={{ fontSize: 11, color: "#6b7280" }}>{row.isoClauseTitle}</span>
                  </td>
                  <td style={s.td}>
                     <div style={{ fontWeight: 600, fontSize: 13 }}>{row.findings}</div>
                     <CatBadge cat={row.category} />
                  </td>
                  <td style={s.td}>
                      <div style={{ fontWeight: 600, fontSize: 13, color: row.riskLevel === "Critical" ? "#dc2626" : row.riskLevel === "High" ? "#ea580c" : "#475569" }}>
                        {row.riskLevel || "—"}
                      </div>
                   </td>
                  <td style={s.td}>{row.targetDate}</td>
                  <td style={s.td}>
                    {isReadOnly ? (
                      <div style={{ fontSize: 13, background: "#f8fafc", padding: 12, borderRadius: 6, border: "1px solid #e2e8f0" }}>
                        {row.actionTaken || <em style={{ color: "#94a3b8" }}>No response yet</em>}
                      </div>
                    ) : (
                      <textarea style={{ ...s.ti, height: 75, resize: "vertical" }}
                        placeholder="Describe corrective action taken..."
                        value={row.actionTaken}
                        onChange={e => update(row.id, "actionTaken", e.target.value)}
                        required />
                    )}
                  </td>
                  <td style={s.td}>
                    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                      {!isReadOnly && (
                        <label style={{ 
                          display: "inline-flex", 
                          alignItems: "center", 
                          gap: 8, 
                          padding: "8px 12px", 
                          background: "#f1f5f9", 
                          border: "#1px solid #cbd5e1", 
                          borderRadius: 6, 
                          cursor: "pointer",
                          fontSize: 12,
                          fontWeight: 600,
                          color: "#475569"
                        }}>
                          📎 Attach Evidence
                          <input type="file" style={{ display: "none" }}
                            accept="image/*,.pdf,.doc,.docx"
                            onChange={async (e) => {
                              const f = e.target.files[0];
                              if (f) {
                                const b64 = await toBase64(f);
                                update(row.id, "evidenceFile", f.name);
                                update(row.id, "evidence_preview", b64);
                              }
                            }} />
                        </label>
                      )}

                      {row.evidenceFile && (
                        <div style={{ background: "#f0fdf4", padding: "6px 10px", borderRadius: 6, display: "flex", alignItems: "center", justifyContent: "space-between", border: "1px solid #dcfce7" }}>
                           <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                              <span style={{ fontSize: 11, fontWeight: 700, color: "#166534" }}>📎 {row.evidenceFile}</span>
                              {row.evidence_preview && (
                                <button 
                                  type="button" 
                                  onClick={() => viewBase64(row.evidence_preview)}
                                  style={{ fontSize: 10, color: "#2563eb", textDecoration: "underline", fontWeight: 700, background: "none", border: "none", cursor: "pointer" }}
                                >
                                  View File →
                                </button>
                              )}
                           </div>
                           {!isReadOnly && (
                             <button 
                               type="button" 
                               style={{ background: "#ef4444", color: "#fff", border: "none", borderRadius: "50%", width: 16, height: 16, fontSize: 10, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}
                               onClick={() => { update(row.id, "evidenceFile", null); update(row.id, "evidence_preview", null); }}
                             >✕</button>
                           )}
                        </div>
                      )}
                    </div>
                  </td>
                  <td style={s.td}>
                    {isReadOnly ? (
                      <div style={{ fontSize: 13, background: "#f8fafc", padding: 12, borderRadius: 6, border: "1px solid #e2e8f0" }}>
                        {row.ncClosure || <em style={{ color: "#94a3b8" }}>N/A</em>}
                      </div>
                    ) : (
                      <textarea style={{ ...s.ti, height: 75, resize: "vertical" }}
                        placeholder="NC closure details..."
                        value={row.ncClosure}
                        onChange={e => update(row.id, "ncClosure", e.target.value)}
                        required />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {!isReadOnly && (
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 24 }}>
            <button type="button" style={s.backBtn} onClick={onBack}>← Back</button>
            <button type="submit" style={s.submitBtn}>
              Submit Response to Auditor →
            </button>
          </div>
        )}

        {isReadOnly && (
          <div style={{ display: "flex", justifyContent: "center", marginTop: 24 }}>
            <button type="button" style={s.backBtn} onClick={onBack}>← Return to Selection</button>
          </div>
        )}

      </form>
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
  card: { background: "#fff", borderRadius: 16, padding: "32px", boxShadow: "0 2px 16px rgba(0,0,0,0.08)", marginBottom: 24 },
  cardTitle: { fontSize: 24, fontWeight: 800, color: "#1a3a6b", marginBottom: 4 },
  cardDesc: { fontSize: 14, color: "#64748b", marginBottom: 28 },
  infoLine: { fontSize: 13.5, color: "#1e293b" },
  table: { width: "100%", borderCollapse: "collapse", fontSize: 13 },
  th: { background: "#1a3a6b", color: "#fff", padding: "10px", textAlign: "left", fontWeight: 600, whiteSpace: "nowrap", border: "1px solid #2d5a9e" },
  td: { padding: "8px 10px", border: "1px solid #e5e7eb", verticalAlign: "top" },
  ti: { width: "100%", padding: "7px 9px", borderRadius: 6, border: "1px solid #d1d5db", fontSize: 13, outline: "none", boxSizing: "border-box", fontFamily: "'Segoe UI', sans-serif" },
  backBtn: { background: "#f3f4f6", color: "#374151", border: "1px solid #d1d5db", borderRadius: 8, padding: "10px 24px", fontSize: 14, fontWeight: 600, cursor: "pointer" },
  submitBtn: { background: "linear-gradient(90deg, #1a3a6b, #2196f3)", color: "#fff", border: "none", borderRadius: 8, padding: "10px 28px", fontSize: 14, fontWeight: 600, cursor: "pointer" },
};
