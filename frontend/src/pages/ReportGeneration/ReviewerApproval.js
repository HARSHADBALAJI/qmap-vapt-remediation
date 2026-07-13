import React, { useState } from "react";

export default function ReviewerApproval({ reportData, onSubmit, onBack }) {
  const [decision, setDecision] = useState("");
  const [comments, setComments] = useState("");

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!decision) { alert("Please select Approved or Not Approved."); return; }
    onSubmit({ decision, comments });
  };

  return (
    <div style={s.card}>
      <h3 style={s.cardTitle}>👁️ Reviewer — Comments & Approval</h3>
      <p style={s.cardDesc}>
        Review the report details below, provide feedback and approve or reject
      </p>

      {/* Report Summary */}
      <div style={s.summaryBox}>
        <h4 style={s.sectionLabel}>📋 Report Summary</h4>
        <div style={s.grid2}>
          {[
            ["Report Title", reportData?.title],
            ["Audit Type", reportData?.auditType],
            ["Department", reportData?.department],
            ["Auditor", reportData?.auditorName],
            ["Audit Date", reportData?.auditDate],
            ["Total Findings", `${reportData?.findings?.length || 0} findings`],
          ].map(([k, v]) => (
            <div key={k} style={s.summaryItem}>
              <span style={s.summaryKey}>{k}</span>
              <span style={s.summaryVal}>{v}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Findings table */}
      <h4 style={{ ...s.sectionLabel, marginTop: 20 }}>🔍 Audit Findings</h4>
      <div style={{ overflowX: "auto", marginBottom: 24 }}>
        <table style={s.table}>
          <thead>
            <tr>
              <th style={s.th}>#</th>
              <th style={s.th}>ISO Clause</th>
              <th style={s.th}>Area</th>
              <th style={s.th}>Finding</th>
              <th style={s.th}>Category</th>
              <th style={s.th}>Target Date</th>
            </tr>
          </thead>
          <tbody>
            {(reportData?.findings || []).map((f, idx) => (
              <tr key={f.id} style={{ background: idx % 2 === 0 ? "#fff" : "#f9fafb" }}>
                <td style={{ ...s.td, textAlign: "center" }}>{idx + 1}</td>
                <td style={s.td}>{f.clause}</td>
                <td style={s.td}>{f.area}</td>
                <td style={s.td}>{f.finding}</td>
                <td style={s.td}><CatBadge cat={f.category} /></td>
                <td style={s.td}>{f.targetDate}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Reviewer Form */}
      <form onSubmit={handleSubmit}>
        <div style={s.field}>
          <label style={s.label}>Reviewer Comments / Feedback <span style={s.req}>*</span></label>
          <textarea style={{ ...s.input, height: 100, resize: "vertical" }}
            placeholder="Provide detailed feedback on the report..."
            value={comments}
            onChange={e => setComments(e.target.value)}
            required />
        </div>

        <div style={{ marginTop: 20 }}>
          <label style={s.label}>Decision <span style={s.req}>*</span></label>
          <div style={s.decisionRow}>
            {["Approved", "Not Approved"].map(opt => (
              <div
                key={opt}
                style={{
                  ...s.decisionCard,
                  borderColor: decision === opt
                    ? opt === "Approved" ? "#16a34a" : "#dc2626"
                    : "#e5e7eb",
                  background: decision === opt
                    ? opt === "Approved" ? "#f0fdf4" : "#fef2f2"
                    : "#f9fafb",
                }}
                onClick={() => setDecision(opt)}
              >
                <span style={{ fontSize: 28 }}>
                  {opt === "Approved" ? "✅" : "❌"}
                </span>
                <span style={{
                  fontWeight: 700, fontSize: 15,
                  color: opt === "Approved" ? "#16a34a" : "#dc2626"
                }}>
                  {opt}
                </span>
                {opt === "Not Approved" && (
                  <span style={{ fontSize: 12, color: "#6b7280", textAlign: "center" }}>
                    Report sent back to Auditor
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>

        <div style={s.btnRow}>
          <button type="button" style={s.backBtn} onClick={onBack}>← Back</button>
          <button type="submit" style={s.submitBtn}>Submit Decision →</button>
        </div>
      </form>
    </div>
  );
}

function CatBadge({ cat }) {
  const safeCat = String(cat || "");
  const isNC = safeCat.startsWith("NC");
  const isOB = safeCat.startsWith("OB");
  return (
    <span style={{
      fontSize: 11, fontWeight: 700, padding: "3px 8px", borderRadius: 6,
      background: isNC ? "#fee2e2" : isOB ? "#fef9c3" : "#dcfce7",
      color: isNC ? "#dc2626" : isOB ? "#b45309" : "#16a34a",
    }}>{cat || "—"}</span>
  );
}

const s = {
  card: { background: "#fff", borderRadius: 16, padding: "32px", boxShadow: "0 2px 16px rgba(0,0,0,0.08)", marginBottom: 24 },
  cardTitle: { fontSize: 20, fontWeight: 700, color: "#1e3a5f", marginBottom: 6 },
  cardDesc: { fontSize: 14, color: "#6b7280", marginBottom: 24 },
  sectionLabel: { fontSize: 15, fontWeight: 700, color: "#1e3a5f", margin: "0 0 12px 0" },
  summaryBox: { background: "#f8fafc", borderRadius: 12, border: "1px solid #e5e7eb", padding: "20px", marginBottom: 8 },
  grid2: { display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12 },
  summaryItem: { display: "flex", flexDirection: "column", gap: 3 },
  summaryKey: { fontSize: 11, fontWeight: 600, color: "#6b7280", textTransform: "uppercase" },
  summaryVal: { fontSize: 14, fontWeight: 600, color: "#1e3a5f" },
  table: { width: "100%", borderCollapse: "collapse", fontSize: 13 },
  th: { background: "#1a3a6b", color: "#fff", padding: "10px", textAlign: "left", fontWeight: 600, whiteSpace: "nowrap", border: "1px solid #2d5a9e" },
  td: { padding: "8px 10px", border: "1px solid #e5e7eb", verticalAlign: "top" },
  field: { display: "flex", flexDirection: "column" },
  label: { fontSize: 13, fontWeight: 600, color: "#374151", marginBottom: 7 },
  req: { color: "#ef4444" },
  input: { padding: "10px 13px", borderRadius: 8, border: "1.5px solid #d1d5db", fontSize: 14, outline: "none", fontFamily: "'Segoe UI', sans-serif" },
  decisionRow: { display: "flex", gap: 16, marginTop: 10 },
  decisionCard: { flex: 1, border: "2px solid #e5e7eb", borderRadius: 12, padding: "20px", display: "flex", flexDirection: "column", alignItems: "center", gap: 8, cursor: "pointer", transition: "all 0.2s" },
  btnRow: { display: "flex", justifyContent: "space-between", marginTop: 28 },
  backBtn: { background: "#f3f4f6", color: "#374151", border: "1px solid #d1d5db", borderRadius: 8, padding: "10px 24px", fontSize: 14, fontWeight: 600, cursor: "pointer" },
  submitBtn: { background: "linear-gradient(90deg, #1a3a6b, #2196f3)", color: "#fff", border: "none", borderRadius: 8, padding: "10px 28px", fontSize: 14, fontWeight: 600, cursor: "pointer" },
};
