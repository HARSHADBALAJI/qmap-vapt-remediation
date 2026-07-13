import React, { useState } from "react";
import { Sparkles, Download } from "lucide-react";
import API from "../../api/axios";

export default function ReportSummaryAI({ audit, metaData, onGeneratePDF, onBack }) {
  const [aiData, setAiData] = useState(() => {
    const defaultData = {
      "Summary Intro": metaData.execution_summary_text || "",
      "Manual Reference": `The Department has prepared the "QMS Manual", No. ${metaData.document_number || "---"} to describe Department's Quality Management System to address requirements of ISO 9001:2015.`,
      "Criteria Title": "The audit was carried out using the following criteria:",
      "Criteria List (Comma Separated)": `"Quality Management Manual", No. ${metaData.document_number || "---"}, ISO 9001:2015 Requirements, Established Internal QMS procedures and standards.`,
      "Assessment Summary Intro": "The compliance and effectiveness of following elements of ISO 9001 were assessed in the recognized Functions/Processes of the Department:",
      "General Considerations": "",
      "Strengths, Good Practices": "",
      "Key Observations": "",
      "Recommendations": "",
      "Conclusion": ""
    };

    if (metaData.ai_summary && Object.keys(metaData.ai_summary).length > 0) {
      // Filter out any "Category" or "Description" keys that mightHave been saved previously
      const filteredAI = { ...metaData.ai_summary };
      const excludeKeys = ["Non-conformance", "Observation", "OFI", "Compliance", "Category of findings", "Description"];
      excludeKeys.forEach(k => delete filteredAI[k]);
      return { ...defaultData, ...filteredAI };
    }
    return defaultData;
  });
  
  const [loadingAI, setLoadingAI] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleGenerateAI = async () => {
    setLoadingAI(true);
    try {
      const res = await API.post(`/audit/slots/${audit.id}/generate_ai_summary/`, {}, {
        headers: { "Authorization": `Token ${localStorage.getItem("token")}` }
      });
      setAiData(res.data);
    } catch (err) {
      console.error(err);
      alert("Error generating AI Summary.");
    } finally {
      setLoadingAI(false);
    }
  };

  const handleChange = (section, value) => {
    setAiData({ ...aiData, [section]: value });
  };

  const handleSaveAndGenerate = async () => {
    setSaving(true);
    try {
      // 1. Save modified summary to DB
      const res = await API.post(`/audit/slots/${audit.id}/report_meta/`, { ...metaData, ai_summary: aiData }, {
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Token ${localStorage.getItem("token")}`
        }
      });
      
      if (res.data) {
        // 2. Trigger PDF Generation
        onGeneratePDF();
      } else {
        alert("Failed to save AI summary before generating PDF.");
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={s.card}>
       <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <div>
             <h3 style={s.cardTitle}> Page 2 - Executive Summary</h3>
             <p style={s.cardDesc}>Generate an intelligent summary based on your audit findings, or edit the content manually.</p>
          </div>
          <button onClick={handleGenerateAI} disabled={loadingAI} style={s.aiBtn}>
             <Sparkles size={16} />
             {loadingAI ? "Generating..." : "Generate AI Summary"}
          </button>
       </div>

       <div style={s.form}>
         {Object.entries(aiData).map(([sectionTitle, content]) => (
           <div key={sectionTitle} style={s.field}>
              <label style={s.label}>{sectionTitle}</label>
              <textarea 
                 value={content}
                 onChange={(e) => handleChange(sectionTitle, e.target.value)}
                 style={s.textarea}
                 placeholder={`Provide the ${sectionTitle}...`}
                 rows={4}
              />
           </div>
         ))}
       </div>

       <div style={s.actions}>
          <button onClick={onBack} style={s.cancelBtn}>← Back</button>
          <button onClick={handleSaveAndGenerate} disabled={saving} style={s.saveBtn}>
            <Download size={16} /> 
            {saving ? "Saving Data..." : "Save Summary & Generate PDF"}
          </button>
       </div>
    </div>
  );
}

const s = {
  card: { background: "#fff", padding: 32, borderRadius: 16, boxShadow: "0 4px 20px rgba(0,0,0,0.06)" },
  cardTitle: { margin: "0 0 8px", fontSize: 22, color: "#1e3a5f", fontWeight: 700 },
  cardDesc: { margin: "0 0 24px", color: "#64748b", fontSize: 14 },
  form: { display: "flex", flexDirection: "column", gap: 20 },
  field: { display: "flex", flexDirection: "column", gap: 6 },
  label: { fontSize: 14, fontWeight: 700, color: "#1e3a8a", textTransform: "uppercase", letterSpacing: 0.5 },
  textarea: { padding: "14px", borderRadius: 8, border: "1px solid #cbd5e1", fontSize: 14, outline: "none", resize: "vertical", background: "#f8fafc", lineHeight: 1.5, fontFamily: "inherit" },
  actions: { display: "flex", justifyContent: "space-between", marginTop: 32, paddingTop: 20, borderTop: "1px solid #e2e8f0" },
  cancelBtn: { padding: "12px 24px", background: "#f3f4f6", color: "#4b5563", border: "none", borderRadius: 8, fontWeight: 600, cursor: "pointer" },
  saveBtn: { padding: "12px 28px", background: "linear-gradient(90deg, #10b981, #059669)", display: "flex", alignItems: "center", gap: 8, color: "#fff", border: "none", borderRadius: 8, fontWeight: 600, cursor: "pointer", boxShadow: "0 4px 10px rgba(16,185,129,0.3)" },
  aiBtn: { padding: "10px 20px", background: "#f5f3ff", color: "#6d28d9", border: "1px solid #c4b5fd", borderRadius: 20, fontWeight: 700, cursor: "pointer", display: "flex", alignItems: "center", gap: 8, fontSize: 13, transition: "0.2s" }
};
