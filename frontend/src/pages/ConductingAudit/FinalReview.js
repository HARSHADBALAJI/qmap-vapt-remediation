import React, { useState } from "react";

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

export default function FinalReview({ responses, initialDecisions, onSubmit, onBack, report, auditSlot }) {
  const [decisions, setDecisions] = useState(initialDecisions);

  // Group findings by department
  const groupedResponses = responses.reduce((acc, r) => {
    const dept = r.deptName || "General / Other";
    if (!acc[dept]) acc[dept] = [];
    acc[dept].push(r);
    return acc;
  }, {});

  const departments = Object.keys(groupedResponses).sort();

  return (
    <div style={s.card}>
      <h3 style={s.cardTitle}>🔍 Auditor — Review Evidence & Final Decision</h3>
      <p style={s.cardDesc}>
        Accept or Reject each finding. If all accepted, audit closure report is generated.
      </p>
      
      {/* Header Audit Info */}
      <div style={{ background: "#f8fafc", padding: "24px", borderRadius: 12, marginBottom: 20, border: "1px solid #e2e8f0" }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px 32px" }}>
            <div style={s.infoLine}><strong>Unit Name:</strong> {auditSlot?.unit_name}</div>
            <div style={s.infoLine}><strong>Auditor(s):</strong> {Array.isArray(auditSlot?.auditor) ? auditSlot.auditor.join(", ") : auditSlot?.auditor}</div>
            <div style={s.infoLine}><strong>Audit Date:</strong> {report?.opening?.meetingDate || "—"}</div>
            <div style={s.infoLine}><strong>Location:</strong> {report?.opening?.location || "—"}</div>
        </div>
        
        <div style={{ marginTop: 16, background: "#fff", padding: "12px", borderLeft: "4px solid #b45309", borderRadius: 4 }}>
           <div style={{ fontSize: 13, fontWeight: 700, color: "#1e3a5f" }}>📝 Closeout Meeting Summary:</div>
           <p style={{ margin: "4px 0 0", fontSize: 13, fontStyle: "italic", color: "#475569" }}>
              {report?.closeout?.summary || "No summary specified."}
           </p>
        </div>
      </div>

      {/* Grouped Department Sections */}
      {departments.map((dept) => (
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
                  <th style={{ ...s.th, background: "#f1f5f9", color: "#1a3a6b", borderBottom: "2px solid #1a3a6b" }}>#</th>
                  <th style={{ ...s.th, background: "#f1f5f9", color: "#1a3a6b", borderBottom: "2px solid #1a3a6b" }}>ISO Clause</th>
                  <th style={{ ...s.th, background: "#f1f5f9", color: "#1a3a6b", borderBottom: "2px solid #1a3a6b" }}>Findings / Category</th>
                  <th style={{ ...s.th, background: "#f1f5f9", color: "#1a3a6b", borderBottom: "2px solid #1a3a6b" }}>Risk</th>
                  <th style={{ ...s.th, background: "#f1f5f9", color: "#1a3a6b", borderBottom: "2px solid #1a3a6b" }}>Action Taken / Evidence</th>
                  <th style={{ ...s.th, background: "#b45309", borderBottom: "2px solid #78350f" }}>Decision *</th>
                </tr>
              </thead>
              <tbody>
                {groupedResponses[dept].map((row, idx) => {
                  const decision = decisions[row.id];
                  return (
                    <tr key={row.id} style={{ background: idx % 2 === 0 ? "#fff" : "#f9fafb" }}>
                      <td style={{ ...s.td, textAlign: "center", width: 40 }}>{idx + 1}</td>
                      <td style={{ ...s.td, width: 150 }}>
                        <strong>{row.isoClauseNo}</strong>
                        <br />
                        <span style={{ fontSize: 11, color: "#6b7280" }}>{row.isoClauseTitle}</span>
                      </td>
                      <td style={{ ...s.td, minWidth: 250 }}>
                         <div style={{ fontSize: 13, fontWeight: 600 }}>{row.findings}</div>
                         <CatBadge cat={row.category} />
                      </td>
                      <td style={{ ...s.td, width: 120 }}>
                         <div style={{ fontSize: 12 }}><strong>Impact:</strong> {row.impact || "—"}</div>
                         <div style={{ fontSize: 12 }}><strong>Likelihood:</strong> {row.likelihood || "—"}</div>
                      </td>
                      <td style={{ ...s.td, minWidth: 250 }}>
                         <div style={{ fontSize: 13, marginBottom: 6 }}>{row.actionTaken}</div>
                         
                         {row.evidenceFile && (
                           <div style={{ background: "#f0f9ff", padding: "6px 10px", borderRadius: 8, border: "1px solid #bae6fd", display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                              <span style={{ fontSize: 11, fontWeight: 700, color: "#0369a1" }}>📎 {row.evidenceFile}</span>
                              {row.evidence_preview && (
                                <button 
                                  type="button"
                                  onClick={() => viewBase64(row.evidence_preview)}
                                  style={{ fontSize: 10, color: "#2563eb", textDecoration: "underline", fontWeight: 700, background: "none", border: "none", cursor: "pointer" }}
                                >
                                  View →
                                </button>
                              )}
                           </div>
                         )}
                         {row.ncClosure && <div style={{ fontSize: 12, fontStyle: "italic", color: "#64748b" }}><strong>Summary:</strong> {row.ncClosure}</div>}
                      </td>
                      <td style={{ ...s.td, width: 120 }}>
                        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                          {["Accepted", "Rejected"].map(opt => (
                            <button
                              key={opt}
                              type="button"
                              style={{
                                border: "1.5px solid", borderRadius: 6, padding: "4px 8px", fontSize: 11, fontWeight: 700, cursor: "pointer",
                                borderColor: decision === opt ? (opt === "Accepted" ? "#16a34a" : "#dc2626") : "#d1d5db",
                                background: decision === opt ? (opt === "Accepted" ? "#16a34a" : "#dc2626") : "#fff",
                                color: decision === opt ? "#fff" : "#475569",
                              }}
                              onClick={() => setDecisions(p => ({ ...p, [row.id]: opt }))}
                            >
                              {opt === "Accepted" ? "✓ Accept" : "✕ Reject"}
                            </button>
                          ))}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ))}

      <div style={s.btnRow}>
        <button style={s.backBtn} onClick={onBack}>← Back</button>
        <button style={s.submitBtn} onClick={() => onSubmit(decisions)}>
          Submit Final Review →
        </button>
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
  card: { background: "#fff", borderRadius: 16, padding: "32px", boxShadow: "0 2px 16px rgba(0,0,0,0.08)", marginBottom: 24 },
  cardTitle: { fontSize: 24, fontWeight: 800, color: "#1a3a6b", marginBottom: 4 },
  cardDesc: { fontSize: 14, color: "#64748b", marginBottom: 20 },
  infoLine: { fontSize: 13, color: "#1e293b" },
  table: { width: "100%", borderCollapse: "collapse", fontSize: 13 },
  th: { background: "#1a3a6b", color: "#fff", padding: "10px", textAlign: "left", fontWeight: 600, whiteSpace: "nowrap", border: "1px solid #2d5a9e" },
  td: { padding: "8px 10px", border: "1px solid #e5e7eb", verticalAlign: "top" },
  btnRow: { display: "flex", justifyContent: "space-between", marginTop: 28 },
  backBtn: { background: "#f3f4f6", color: "#374151", border: "1px solid #d1d5db", borderRadius: 8, padding: "10px 24px", fontSize: 14, fontWeight: 600, cursor: "pointer" },
  submitBtn: { background: "linear-gradient(90deg, #1a3a6b, #2196f3)", color: "#fff", border: "none", borderRadius: 8, padding: "10px 28px", fontSize: 14, fontWeight: 600, cursor: "pointer" },
};
