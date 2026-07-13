import React, { useEffect, useState } from "react";
import { DownloadCloud, CheckCircle, FileText } from "lucide-react";
import html2pdf from 'html2pdf.js';
import ReportPreview from "./ReportPreview";
import InternalReportPreview from "./InternalReportPreview";

export default function ReportPDFDownload({ audit, formData, auditorProfiles, onBackToPreview }) {
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setLoading(false);
    }, 4000); 
    return () => clearTimeout(timer);
  }, [audit.id]);

  const downloadReport = async () => {
    setDownloading(true);
    // Give a small delay to ensure UI updates before capture
    setTimeout(async () => {
        try {
            const element = document.getElementById('pdf-export-content');
            if (!element) {
                alert("Export content not found.");
                setDownloading(false);
                return;
            }

            // Force scroll to top
            window.scrollTo(0, 0);

            const isInternal = (audit.unit_name || "").includes(" — ");
            const fileName = `${isInternal ? "Internal" : "HQ"}_Audit_Report_${audit.unit_name.replace(/\s+/g, "_")}.pdf`;

            const opt = {
              margin: 0,
              filename: fileName,
              image: { type: 'jpeg', quality: 1.0 },
              html2canvas: { 
                scale: 2, 
                useCORS: true, 
                letterRendering: true,
                scrollX: 0,
                scrollY: 0,
                logging: false
              },
              jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait', compress: true },
              pagebreak: { mode: ['css', 'legacy'] }
            };

            await html2pdf().set(opt).from(element).save();
            setDownloading(false);

        } catch (err) {
            console.error(err);
            alert("Error downloading PDF: " + err.message);
            setDownloading(false);
        }
    }, 500);
  };

  const isInternal = (audit.unit_name || "").includes(" — ");
  const reportTypeName = isInternal ? "Internal" : "HQ";

  return (
    <div style={styles.card}>
      <div>
        {loading || downloading ? (
           <div style={styles.loaderWrap}>
              <div style={styles.spinner}></div>
              <h3 style={styles.loaderTitle}>{downloading ? "Generating PDF File..." : `Compiling L&T ${reportTypeName} Audit Report...`}</h3>
              <p style={styles.loaderText}>Finalizing pagination and rendering elements...</p>
           </div>
        ) : (
           <div style={styles.successWrap}>
              <CheckCircle size={64} color="#10b981" style={{ marginBottom: 16 }} />
              <h3 style={styles.successTitle}>Report Generation Complete!</h3>
              <p style={styles.successText}>The {reportTypeName} Audit Report has been successfully generated for {audit.unit_name}.</p>
              
              <div style={styles.fileBox}>
                 <FileText size={32} color="#1e3a5f" />
                 <div style={{ marginLeft: 16, textAlign: "left" }}>
                    <div style={{ fontWeight: 700, color: "#1e3a5f" }}>{reportTypeName}_Audit_Report_{audit.unit_name.replace(/\s+/g, "_")}.pdf</div>
                    <div style={{ fontSize: 13, color: "#64748b" }}>Ready for Download</div>
                 </div>
                 <button onClick={downloadReport} style={styles.downloadBtn}>
                    <DownloadCloud size={16} /> Download PDF
                 </button>
              </div>
              <button onClick={onBackToPreview} style={styles.homeBtn}>← Return to Preview Report</button>
           </div>
        )}
      </div>

      {/* Capture Container: Always mounted but hidden */}
      <div style={{ 
          position: 'absolute', 
          top: '-9999px', 
          left: '-9999px', 
          width: '794px', // Standard A4 width at 96dpi (approx 210mm)
          opacity: 1, // Keep at 1 but off-screen
          pointerEvents: 'none', 
          zIndex: -9999,
          background: '#fff'
      }}>
         <div id="pdf-export-content" style={{ background: '#fff', width: '794px' }}>
           {isInternal ? (
              <InternalReportPreview 
                audit={audit} 
                formData={formData} 
                auditorProfiles={auditorProfiles} 
                isExportMode={true} 
              />
           ) : (
              <ReportPreview 
                audit={audit} 
                formData={formData} 
                auditorProfiles={auditorProfiles} 
                isExportMode={true} 
              />
           )}
         </div>
      </div>

      <style>{`
        @keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
      `}</style>
    </div>
  );
}

const styles = {
  card: { background: "#fff", padding: "48px 32px", borderRadius: 16, boxShadow: "0 4px 20px rgba(0,0,0,0.06)", textAlign: "center", minHeight: 400 },
  loaderWrap: { display: "flex", flexDirection: "column", alignItems: "center" },
  spinner: { width: 50, height: 50, border: "4px solid #e0e7ff", borderTop: "4px solid #3b82f6", borderRadius: "50%", animation: "spin 1s linear infinite", marginBottom: 24 },
  loaderTitle: { fontSize: 22, color: "#1e3a8a", margin: "0 0 8px", fontWeight: 700 },
  loaderText: { fontSize: 14, color: "#64748b", margin: 0 },
  successWrap: { display: "flex", flexDirection: "column", alignItems: "center" },
  successTitle: { fontSize: 24, color: "#10b981", margin: "0 0 8px", fontWeight: 800 },
  successText: { fontSize: 15, color: "#64748b", margin: "0 0 32px", maxWidth: 450, lineHeight: 1.5 },
  fileBox: { display: "flex", alignItems: "center", background: "#f8fafc", border: "1px solid #cbd5e1", borderRadius: 12, padding: "16px 24px", width: "100%", maxWidth: 500, margin: "0 auto 32px" },
  downloadBtn: { marginLeft: "auto", background: "#3b82f6", color: "#fff", border: "none", padding: "8px 16px", display: "flex", alignItems: "center", gap: 8, borderRadius: 8, fontWeight: 700, cursor: "pointer" },
  homeBtn: { background: "#f3f4f6", color: "#374151", border: "none", borderRadius: 8, padding: "12px 24px", fontSize: 14, fontWeight: 700, cursor: "pointer" }
};
