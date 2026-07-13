import React, { useState } from "react";
import { ChevronRight } from "lucide-react";
import API from "../../api/axios";

export default function ReportDetailsForm({ audit, initialData, onSubmit, onCancel }) {
  const [formData, setFormData] = useState({
    document_number: "",
    job_code: "",
    date_of_report: new Date().toISOString().split("T")[0],
    auditor_designation: "",
    site_photo: null, 
    auditor_signature: null,
    ...initialData
  });

  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleFileChange = (e, field) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setFormData({ ...formData, [field]: reader.result });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await API.post(`/audit/slots/${audit.id}/report_meta/`, formData, {
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Token ${localStorage.getItem("token")}`
        }
      });
      onSubmit(res.data);
    } catch (err) {
      console.error(err);
      alert("Error saving report metadata.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={s.card}>
      <h3 style={s.cardTitle}>📄 Page 1 - Report Details</h3>
      <p style={s.cardDesc}>Fill out the manual metadata required for the final comprehensive HQ Audit Report.</p>

      <form onSubmit={handleSave} style={s.form}>
        <div style={s.grid}>
          <div style={s.field}>
            <label style={s.label}>Document Number</label>
            <input required name="document_number" value={formData.document_number} onChange={handleChange} style={s.input} placeholder="e.g. LNT/RBF/QA/001" />
          </div>
          <div style={s.field}>
            <label style={s.label}>Job Code</label>
            <input required name="job_code" value={formData.job_code} onChange={handleChange} style={s.input} placeholder="e.g. J-12345" />
          </div>

          <div style={s.field}>
            <label style={s.label}>Date of Report</label>
            <input type="date" required name="date_of_report" value={formData.date_of_report} onChange={handleChange} style={s.input} />
          </div>
          <div style={s.field}>
            <label style={s.label}>Auditor Designation</label>
            <input required name="auditor_designation" value={formData.auditor_designation} onChange={handleChange} style={s.input} placeholder="e.g. Lead QA Engineer" />
          </div>
        </div>

        {/* File Uploads */}
        <div style={{ ...s.grid, marginTop: 24 }}>
          <div style={s.field}>
             <label style={s.label}>Site Photo (Cover Page)</label>
             <input type="file" accept="image/*" onChange={(e) => handleFileChange(e, "site_photo")} style={s.fileInput} />
             {formData.site_photo && <img src={formData.site_photo} alt="Site preview" style={s.previewImg} />}
          </div>
          <div style={s.field}>
             <label style={s.label}>Auditor Signature</label>
             <input type="file" accept="image/*" onChange={(e) => handleFileChange(e, "auditor_signature")} style={s.fileInput} />
             {formData.auditor_signature && <img src={formData.auditor_signature} alt="Signature preview" style={s.previewImg} />}
          </div>
        </div>

        <div style={s.actions}>
          <button type="button" onClick={onCancel} style={s.cancelBtn}>Cancel</button>
          <button type="submit" disabled={loading} style={s.saveBtn}>
            {loading ? "Saving..." : "Save & Continue to AI Summary"} <ChevronRight size={16} />
          </button>
        </div>
      </form>
    </div>
  );
}

const s = {
  card: { background: "#fff", padding: 32, borderRadius: 16, boxShadow: "0 4px 20px rgba(0,0,0,0.06)" },
  cardTitle: { margin: "0 0 8px", fontSize: 22, color: "#1e3a5f", fontWeight: 700 },
  cardDesc: { margin: "0 0 24px", color: "#64748b", fontSize: 14 },
  form: { display: "flex", flexDirection: "column", gap: 20 },
  grid: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: "20px" },
  field: { display: "flex", flexDirection: "column", gap: 6 },
  label: { fontSize: 13, fontWeight: 700, color: "#334155" },
  input: { padding: "12px", borderRadius: 8, border: "1px solid #cbd5e1", fontSize: 14, outline: "none", boxSizing: "border-box" },
  fileInput: { padding: "10px", fontSize: 13, background: "#f8fafc", border: "1px dashed #cbd5e1", borderRadius: 8, cursor: "pointer" },
  previewImg: { marginTop: 8, height: 80, width: "auto", borderRadius: 8, border: "1px solid #e2e8f0", objectFit: "cover" },
  actions: { display: "flex", justifyContent: "space-between", marginTop: 32, paddingTop: 20, borderTop: "1px solid #e2e8f0" },
  cancelBtn: { padding: "12px 24px", background: "#f3f4f6", color: "#4b5563", border: "none", borderRadius: 8, fontWeight: 600, cursor: "pointer" },
  saveBtn: { padding: "12px 28px", background: "linear-gradient(90deg, #1e3a8a, #3b82f6)", display: "flex", alignItems: "center", gap: 8, color: "#fff", border: "none", borderRadius: 8, fontWeight: 600, cursor: "pointer" }
};
