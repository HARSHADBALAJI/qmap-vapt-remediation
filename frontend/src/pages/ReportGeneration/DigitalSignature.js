import React, { useState } from "react";

export default function DigitalSignature({ reportData, reviewerFeedback, onSubmit, onBack }) {
  const [form, setForm] = useState({
    auditorName: reportData?.auditorName || "",
    designation: "", signatureDate: "",
    employeeId: "", remarks: "",
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit(form);
  };

  return (
    <div style={s.card}>
      <h3 style={s.cardTitle}> Auditor — Add Digital Signature</h3>
      <p style={s.cardDesc}>
        Report approved by reviewer. Add your digital signature to finalise.
      </p>

      {/* Reviewer approval badge */}
      <div style={s.approvedBox}>
         <strong>Approved by Reviewer</strong> —{" "}
        {reviewerFeedback?.comments || "No comments"}
      </div>

      <form onSubmit={handleSubmit}>
        <div style={s.grid}>
          <div style={s.field}>
            <label style={s.label}>Auditor Full Name <span style={s.req}>*</span></label>
            <input style={s.input} type="text" placeholder="Enter full name"
              value={form.auditorName}
              onChange={e => setForm(p => ({ ...p, auditorName: e.target.value }))} required />
          </div>
          <div style={s.field}>
            <label style={s.label}>Designation <span style={s.req}>*</span></label>
            <input style={s.input} type="text" placeholder="Enter designation"
              value={form.designation}
              onChange={e => setForm(p => ({ ...p, designation: e.target.value }))} required />
          </div>
          <div style={s.field}>
            <label style={s.label}>Employee ID <span style={s.req}>*</span></label>
            <input style={s.input} type="text" placeholder="Enter employee ID"
              value={form.employeeId}
              onChange={e => setForm(p => ({ ...p, employeeId: e.target.value }))} required />
          </div>
          <div style={s.field}>
            <label style={s.label}>Signature Date <span style={s.req}>*</span></label>
            <input style={s.input} type="date"
              value={form.signatureDate}
              onChange={e => setForm(p => ({ ...p, signatureDate: e.target.value }))} required />
          </div>
          <div style={{ ...s.field, gridColumn: "1 / -1" }}>
            <label style={s.label}>Remarks</label>
            <textarea style={{ ...s.input, height: 80, resize: "vertical" }}
              placeholder="Any additional remarks..."
              value={form.remarks}
              onChange={e => setForm(p => ({ ...p, remarks: e.target.value }))} />
          </div>
        </div>

        {/* Signature Preview */}
        {form.auditorName && form.designation && (
          <div style={s.sigPreview}>
            <p style={s.sigLabel}>Digital Signature Preview:</p>
            <p style={s.sigText}>{form.auditorName}</p>
            <p style={s.sigDesig}>{form.designation} | EMP ID: {form.employeeId}</p>
            <p style={s.sigDate}>{form.signatureDate}</p>
            <div style={s.sigStamp}>  DIGITALLY SIGNED</div>
          </div>
        )}

        <div style={s.btnRow}>
          <button type="button" style={s.backBtn} onClick={onBack}>← Back</button>
          <button type="submit" style={s.submitBtn}>
            Sign & Distribute Report →
          </button>
        </div>
      </form>
    </div>
  );
}

const s = {
  card: { background: "#fff", borderRadius: 16, padding: "32px", boxShadow: "0 2px 16px rgba(0,0,0,0.08)", marginBottom: 24 },
  cardTitle: { fontSize: 20, fontWeight: 700, color: "#1e3a5f", marginBottom: 6 },
  cardDesc: { fontSize: 14, color: "#6b7280", marginBottom: 20 },
  approvedBox: { background: "#f0fdf4", border: "1px solid #bbf7d0", borderRadius: 10, padding: "12px 16px", fontSize: 14, color: "#16a34a", marginBottom: 24 },
  grid: { display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 20 },
  field: { display: "flex", flexDirection: "column" },
  label: { fontSize: 13, fontWeight: 600, color: "#374151", marginBottom: 7 },
  req: { color: "#ef4444" },
  input: { padding: "10px 13px", borderRadius: 8, border: "1.5px solid #d1d5db", fontSize: 14, outline: "none", fontFamily: "'Segoe UI', sans-serif" },
  sigPreview: { background: "#f8fafc", border: "2px dashed #1a3a6b", borderRadius: 12, padding: "20px 24px", marginTop: 20, textAlign: "center" },
  sigLabel: { fontSize: 12, color: "#6b7280", fontWeight: 600, marginBottom: 8, textTransform: "uppercase" },
  sigText: { fontSize: 22, fontWeight: 700, color: "#1a3a6b", fontStyle: "italic", margin: 0 },
  sigDesig: { fontSize: 13, color: "#374151", margin: "4px 0" },
  sigDate: { fontSize: 12, color: "#6b7280", margin: "2px 0 10px" },
  sigStamp: { background: "#1a3a6b", color: "#fff", display: "inline-block", padding: "6px 20px", borderRadius: 6, fontSize: 12, fontWeight: 700, letterSpacing: 1 },
  btnRow: { display: "flex", justifyContent: "space-between", marginTop: 28 },
  backBtn: { background: "#f3f4f6", color: "#374151", border: "1px solid #d1d5db", borderRadius: 8, padding: "10px 24px", fontSize: 14, fontWeight: 600, cursor: "pointer" },
  submitBtn: { background: "linear-gradient(90deg, #1a3a6b, #2196f3)", color: "#fff", border: "none", borderRadius: 8, padding: "10px 28px", fontSize: 14, fontWeight: 600, cursor: "pointer" },
};
