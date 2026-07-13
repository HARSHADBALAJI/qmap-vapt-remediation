import React, { useState } from "react";

export default function ReportPreparation({ onSubmit }) {
  const [form, setForm] = useState({
    title: "", auditType: "", department: "",
    auditorName: "", auditDate: "", reportDate: "",
    scope: "", methodology: "", summary: "",
    recommendations: "",
  });

  const [findings, setFindings] = useState([
    { id: 1, clause: "", area: "", finding: "", category: "", targetDate: "" }
  ]);

  const updateForm = (field, val) => setForm(p => ({ ...p, [field]: val }));

  const updateFinding = (id, field, val) =>
    setFindings(prev => prev.map(f => f.id === id ? { ...f, [field]: val } : f));

  const addFinding = () =>
    setFindings(prev => [...prev, {
      id: Date.now(), clause: "", area: "",
      finding: "", category: "", targetDate: ""
    }]);

  const removeFinding = (id) =>
    setFindings(prev => prev.filter(f => f.id !== id));

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit({ ...form, findings });
  };

  return (
    <div style={s.card}>
      <h3 style={s.cardTitle}> Report Preparation by Auditor</h3>
      <p style={s.cardDesc}>Prepare the complete audit report before sending for review</p>

      <form onSubmit={handleSubmit}>
        {/* Basic Info */}
        <h4 style={s.sectionLabel}> Report Details</h4>
        <div style={s.grid}>
          <Field label="Report Title" req>
            <input style={s.input} type="text" placeholder="Enter report title"
              value={form.title} onChange={e => updateForm("title", e.target.value)} required />
          </Field>
          <Field label="Audit Type" req>
            <select style={s.input} value={form.auditType}
              onChange={e => updateForm("auditType", e.target.value)} required>
              <option value="">-- Select --</option>
              <option>Internal Audit</option>
              <option>HQ Audit</option>
            </select>
          </Field>
          <Field label="Department / Project" req>
            <input style={s.input} type="text" placeholder="Department or project name"
              value={form.department}
              onChange={e => updateForm("department", e.target.value)} required />
          </Field>
          <Field label="Auditor Name" req>
            <input style={s.input} type="text" placeholder="Enter auditor name"
              value={form.auditorName}
              onChange={e => updateForm("auditorName", e.target.value)} required />
          </Field>
          <Field label="Audit Date" req>
            <input style={s.input} type="date" value={form.auditDate}
              onChange={e => updateForm("auditDate", e.target.value)} required />
          </Field>
          <Field label="Report Date" req>
            <input style={s.input} type="date" value={form.reportDate}
              onChange={e => updateForm("reportDate", e.target.value)} required />
          </Field>
          <Field label="Audit Scope" req full>
            <textarea style={{ ...s.input, height: 80, resize: "vertical" }}
              placeholder="Describe the audit scope"
              value={form.scope}
              onChange={e => updateForm("scope", e.target.value)} required />
          </Field>
          <Field label="Methodology" full>
            <textarea style={{ ...s.input, height: 80, resize: "vertical" }}
              placeholder="Describe methodology used"
              value={form.methodology}
              onChange={e => updateForm("methodology", e.target.value)} />
          </Field>
          <Field label="Executive Summary" req full>
            <textarea style={{ ...s.input, height: 100, resize: "vertical" }}
              placeholder="Write executive summary of the audit"
              value={form.summary}
              onChange={e => updateForm("summary", e.target.value)} required />
          </Field>
          <Field label="Recommendations" full>
            <textarea style={{ ...s.input, height: 80, resize: "vertical" }}
              placeholder="Recommendations based on audit findings"
              value={form.recommendations}
              onChange={e => updateForm("recommendations", e.target.value)} />
          </Field>
        </div>

        {/* Findings Table */}
        <div style={{ marginTop: 28 }}>
          <div style={s.rowBetween}>
            <h4 style={s.sectionLabel}> Audit Findings</h4>
            <button type="button" style={s.addBtn} onClick={addFinding}>+ Add Finding</button>
          </div>
          <div style={{ overflowX: "auto" }}>
            <table style={s.table}>
              <thead>
                <tr>
                  <th style={s.th}>#</th>
                  <th style={{ ...s.th, minWidth: 100 }}>ISO Clause</th>
                  <th style={{ ...s.th, minWidth: 100 }}>Area</th>
                  <th style={{ ...s.th, minWidth: 180 }}>Finding</th>
                  <th style={{ ...s.th, minWidth: 130 }}>Category</th>
                  <th style={{ ...s.th, minWidth: 120 }}>Target Date</th>
                  <th style={s.th}>Remove</th>
                </tr>
              </thead>
              <tbody>
                {findings.map((f, idx) => (
                  <tr key={f.id} style={{ background: idx % 2 === 0 ? "#fff" : "#f9fafb" }}>
                    <td style={{ ...s.td, textAlign: "center", color: "#6b7280", fontWeight: 700 }}>{idx + 1}</td>
                    <td style={s.td}>
                      <input style={s.ti} placeholder="e.g. 8.1"
                        value={f.clause} onChange={e => updateFinding(f.id, "clause", e.target.value)} />
                    </td>
                    <td style={s.td}>
                      <input style={s.ti} placeholder="Area"
                        value={f.area} onChange={e => updateFinding(f.id, "area", e.target.value)} />
                    </td>
                    <td style={s.td}>
                      <textarea style={{ ...s.ti, height: 60, resize: "vertical" }}
                        placeholder="Describe finding"
                        value={f.finding} onChange={e => updateFinding(f.id, "finding", e.target.value)} />
                    </td>
                    <td style={s.td}>
                      <select style={s.ti} value={f.category}
                        onChange={e => updateFinding(f.id, "category", e.target.value)}>
                        <option value="">Select</option>
                        <option>NC - Non Conformance</option>
                        <option>OB - Observation</option>
                        <option>OK - Conformance</option>
                      </select>
                    </td>
                    <td style={s.td}>
                      <input style={s.ti} type="date" value={f.targetDate}
                        onChange={e => updateFinding(f.id, "targetDate", e.target.value)} />
                    </td>
                    <td style={{ ...s.td, textAlign: "center" }}>
                      <button type="button" style={s.delBtn}
                        onClick={() => removeFinding(f.id)}>✕</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div style={s.btnRow}>
          <div />
          <button type="submit" style={s.submitBtn}>
            Send to Reviewer for Approval →
          </button>
        </div>
      </form>
    </div>
  );
}

function Field({ label, req, full, children }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gridColumn: full ? "1 / -1" : undefined, marginBottom: 4 }}>
      <label style={{ fontSize: 13, fontWeight: 600, color: "#374151", marginBottom: 7 }}>
        {label} {req && <span style={{ color: "#ef4444" }}>*</span>}
      </label>
      {children}
    </div>
  );
}

const s = {
  card: { background: "#fff", borderRadius: 16, padding: "32px", boxShadow: "0 2px 16px rgba(0,0,0,0.08)", marginBottom: 24 },
  cardTitle: { fontSize: 20, fontWeight: 700, color: "#1e3a5f", marginBottom: 6 },
  cardDesc: { fontSize: 14, color: "#6b7280", marginBottom: 24 },
  sectionLabel: { fontSize: 15, fontWeight: 700, color: "#1e3a5f", margin: "0 0 14px 0" },
  grid: { display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 20 },
  input: { padding: "10px 13px", borderRadius: 8, border: "1.5px solid #d1d5db", fontSize: 14, outline: "none", fontFamily: "'Segoe UI', sans-serif" },
  rowBetween: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
  addBtn: { background: "#1a3a6b", color: "#fff", border: "none", borderRadius: 8, padding: "8px 16px", fontSize: 13, fontWeight: 600, cursor: "pointer" },
  table: { width: "100%", borderCollapse: "collapse", fontSize: 13 },
  th: { background: "#1a3a6b", color: "#fff", padding: "10px", textAlign: "left", fontWeight: 600, whiteSpace: "nowrap", border: "1px solid #2d5a9e" },
  td: { padding: "8px 10px", border: "1px solid #e5e7eb", verticalAlign: "top" },
  ti: { width: "100%", padding: "7px 9px", borderRadius: 6, border: "1px solid #d1d5db", fontSize: 13, outline: "none", boxSizing: "border-box", fontFamily: "'Segoe UI', sans-serif" },
  delBtn: { background: "#fee2e2", color: "#dc2626", border: "none", borderRadius: 6, padding: "5px 10px", cursor: "pointer", fontWeight: 700 },
  btnRow: { display: "flex", justifyContent: "space-between", marginTop: 28 },
  submitBtn: { background: "linear-gradient(90deg, #1a3a6b, #2196f3)", color: "#fff", border: "none", borderRadius: 8, padding: "10px 28px", fontSize: 14, fontWeight: 600, cursor: "pointer" },
};
