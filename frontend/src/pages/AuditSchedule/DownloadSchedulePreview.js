import React, { useState, useRef } from "react";
import html2pdf from "html2pdf.js";
import ltLogo from "../../assets/lt_logo.png";

const SHORT = {
  April: "Apr", May: "May", June: "Jun", July: "Jul", August: "Aug", September: "Sep",
  October: "Oct", November: "Nov", December: "Dec",
  January: "Jan", February: "Feb", March: "Mar",
};

export default function DownloadSchedulePreview({ 
  onClose,
  cellData,
  scheduleType, // 'hq' or 'internal'
  dynamicHQ,
  dynamicHQProjects,
  dynamicInternalProjects,
  fyStart,
  fyEnd,
  MONTHS_Y1,
  MONTHS_Y2,
  filteredRows = []
}) {
  const [signature, setSignature] = useState(null);
  const [approverName, setApproverName] = useState("Neeraj Jain");
  const [approverRole, setApproverRole] = useState("Head - Quality");
  const printRef = useRef(null);

  const isPlanned = (row, month) => {
    const k = `${row}||${month}||${scheduleType}`;
    const cell = cellData[k];
    return cell && cell.planned ? 1 : 0;
  };

  const handleSignatureUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => setSignature(event.target.result);
      reader.readAsDataURL(file);
    }
  };

  const handleDownloadPDF = () => {
    const element = printRef.current;
    
    const opt = {
      margin:       0.3,
      filename:     `QMS_Audit_Programme_${fyStart}-${fyEnd}.pdf`,
      image:        { type: 'jpeg', quality: 1.0 },
      html2canvas:  { scale: 2, useCORS: true },
      jsPDF:        { unit: 'in', format: 'a4', orientation: 'landscape' }
    };

    html2pdf().set(opt).from(element).save();
  };

  // Pre-calculate structure based on scheduleType
  let rowsObj = {};
  if (scheduleType === 'hq') {
     // Filter master data by what the user actually sees on screen
     const hqItems = dynamicHQ.filter(u => filteredRows.includes(u));
     const projItems = dynamicHQProjects.filter(u => filteredRows.includes(u));
     
     if (hqItems.length > 0) rowsObj['Head_Office'] = hqItems;
     if (projItems.length > 0) rowsObj['Project'] = projItems;
  } else {
     // For Internal, dynamicInternalProjects is an object: { 'Project A': ['Dept 1', 'Dept 2'] }
     // We must filter both the project and the departments
     Object.entries(dynamicInternalProjects).forEach(([proj, depts]) => {
        const visibleDepts = depts.filter(d => filteredRows.includes(`${proj} — ${d}`));
        if (visibleDepts.length > 0) {
           rowsObj[proj] = visibleDepts;
        }
     });
  }

  const sections = Object.keys(rowsObj);

  // Helper for row totals
  const getRowTotalY1 = (row) => MONTHS_Y1.reduce((s, m) => s + isPlanned(row, m), 0);
  const getRowTotalY2 = (row) => MONTHS_Y2.reduce((s, m) => s + isPlanned(row, m), 0);
  const getGrandTotal = (row) => getRowTotalY1(row) + getRowTotalY2(row);

  // Helper for column totals
  const getColTotal = (m, lines) => lines.reduce((s, row) => s + isPlanned(row, m), 0);
  
  // Total array of all lines for the Grand Total row
  const allLines = sections.flatMap(sec => rowsObj[sec] || []);
  // Wait, for Internal audits, the row name is `Project — Dept`
  const getAllLines = () => {
     let lines = [];
     Object.entries(rowsObj).forEach(([sec, items]) => {
        items.forEach(item => {
           if (scheduleType === 'internal') {
              lines.push(`${sec} — ${item}`);
           } else {
              lines.push(item);
           }
        });
     });
     return lines;
  };
  const activeLines = getAllLines();

  return (
    <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(0,0,0,0.6)", zIndex: 10000, display: "flex", justifyContent: "center", alignItems: "center", padding: "20px" }}>
      <div style={{ background: "#fff", width: "95%", maxWidth: "1200px", height: "90vh", borderRadius: "12px", display: "flex", flexDirection: "column", boxShadow: "0 10px 30px rgba(0,0,0,0.3)", overflow: "hidden" }}>
        
        {/* Modal Header */}
        <div style={{ padding: "16px 24px", background: "#f8fafc", borderBottom: "1px solid #e2e8f0", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h2 style={{ fontSize: "1.25rem", margin: 0, color: "#1e293b", fontWeight: 700 }}>Preview & Download Schedule</h2>
          <button onClick={onClose} style={{ border: "none", background: "none", fontSize: "1.5rem", cursor: "pointer", color: "#64748b" }}>×</button>
        </div>

        {/* Modal Body (Scrollable) */}
        <div style={{ padding: "24px", overflowY: "auto", flex: 1, display: "flex", flexDirection: "column", alignItems: "center" }}>
          
          <div style={{ display: "flex", gap: "20px", width: "100%", maxWidth: "1000px", marginBottom: "20px" }}>
             <div style={{ flex: 1.5, padding: "16px", background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "10px", display: "flex", gap: "15px", alignItems: "flex-end" }}>
               <div style={{ flex: 1 }}>
                 <label style={{ display: "block", fontSize: "0.75rem", fontWeight: 700, color: "#475569", marginBottom: "4px" }}>Approver Name</label>
                 <input 
                    style={{ width: "100%", padding: "8px", border: "1px solid #cbd5e1", borderRadius: "6px", fontSize: "0.85rem" }} 
                    value={approverName} 
                    onChange={e => setApproverName(e.target.value)}
                 />
               </div>
               <div style={{ flex: 1 }}>
                 <label style={{ display: "block", fontSize: "0.75rem", fontWeight: 700, color: "#475569", marginBottom: "4px" }}>Designation</label>
                 <input 
                    style={{ width: "100%", padding: "8px", border: "1px solid #cbd5e1", borderRadius: "6px", fontSize: "0.85rem" }} 
                    value={approverRole} 
                    onChange={e => setApproverRole(e.target.value)}
                 />
               </div>
               <div style={{ flex: 1 }}>
                 <label style={{ display: "block", fontSize: "0.75rem", fontWeight: 700, color: "#475569", marginBottom: "4px" }}>Signature Image</label>
                 <input type="file" accept="image/*" onChange={handleSignatureUpload} style={{ fontSize: "0.75rem" }} />
               </div>
             </div>
             <div style={{ flex: 0.5, padding: "16px", background: "#ebf8ff", border: "1px solid #bee3f8", borderRadius: "10px", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <button onClick={handleDownloadPDF} style={{ width: "100%", padding: "12px 20px", background: "#2563eb", color: "#fff", border: "none", borderRadius: "8px", fontWeight: 700, cursor: "pointer", fontSize: "1rem", boxShadow: "0 4px 10px rgba(37,99,235,0.2)" }}>
                  Download PDF
                </button>
             </div>
          </div>

          <div style={{ width: "100%", maxWidth: "1000px", border: "1px solid #ccc", padding: "40px", background: "#fff", boxShadow: "0 4px 6px rgba(0,0,0,0.05)" }}>
            {/* THIS IS THE PRINTABLE AREA */}
            <div ref={printRef} style={{ background: "#fff", padding: "10px", color: "#000", fontFamily: "Arial, sans-serif" }}>
              
              {/* Header Table */}
              <table style={{ width: "100%", borderCollapse: "collapse", border: "2px solid #555", marginBottom: "15px", fontSize: "10px" }}>
                <tbody>
                  <tr>
                    <td rowSpan="3" style={{ border: "1px solid #888", width: "40%", padding: "8px", textAlign: "left" }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <img src={ltLogo} alt="L&T Logo" style={{ height: "45px", width: "45px", objectFit: "contain" }} onError={(e) => e.target.style.display='none'} />
                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                           <div style={{ color: "#004B87", fontWeight: "800", fontSize: "16px", lineHeight: "1.1" }}>L&amp;T Construction</div>
                           <div style={{ color: "#008AD2", fontSize: "10px", fontWeight: "600" }}>Transportation Infrastructure</div>
                        </div>
                      </div>
                      <div style={{ marginTop: "10px", fontWeight: "bold", fontStyle: "italic", fontSize: "10px" }}>Roads Bridges &amp; Formations SBG</div>
                    </td>
                    <td style={{ border: "1px solid #888", padding: "4px 8px", fontWeight: "bold", background: "#f8f9fa", width: "15%" }}>Document Title:</td>
                    <td style={{ border: "1px solid #888", padding: "4px 8px", width: "25%" }}>QMS Audit Programme</td>
                    <td style={{ border: "1px solid #888", padding: "4px 8px", fontWeight: "bold", background: "#f8f9fa", width: "10%" }}>Financial Year:</td>
                    <td style={{ border: "1px solid #888", padding: "4px 8px", width: "10%" }}>{fyStart}-{fyEnd.toString().slice(-2)}</td>
                  </tr>
                  <tr>
                    <td style={{ border: "1px solid #888", padding: "4px 8px", fontWeight: "bold", background: "#f8f9fa" }}>Document Number:</td>
                    <td style={{ border: "1px solid #888", padding: "4px 8px" }}>LT-TI-RBF-SBG-QMS-DOC-AP-ALL-ALS-001-0</td>
                    <td style={{ border: "1px solid #888", padding: "4px 8px", fontWeight: "bold", background: "#f8f9fa" }}>Date of Preparation:</td>
                    <td style={{ border: "1px solid #888", padding: "4px 8px" }}>{new Date().toLocaleDateString('en-GB').replace(/\//g, '-')}</td>
                  </tr>
                  <tr>
                    <td style={{ border: "1px solid #888", padding: "4px 8px", fontWeight: "bold", background: "#f8f9fa" }}>Department:</td>
                    <td style={{ border: "1px solid #888", padding: "4px 8px" }} colSpan="3">RBF SBG</td>
                  </tr>
                </tbody>
              </table>

              {/* Schedule Table */}
              <table style={{ width: "100%", borderCollapse: "collapse", border: "2px solid #555", fontSize: "9px", textAlign: "center", tableLayout: "fixed" }}>
                <thead>
                  <tr style={{ background: "#bae6fd", color: "#000", fontSize: "10px", fontWeight: "bold" }}>
                    <th style={{ border: "1px solid #888", width: "20%" }}></th>
                    <th colSpan="9" style={{ border: "1px solid #888", padding: "4px" }}>{fyStart}</th>
                    <th style={{ border: "1px solid #888", width: "7%", background: "#cbd5e1" }}></th>
                    <th colSpan="3" style={{ border: "1px solid #888", padding: "4px" }}>{fyEnd}</th>
                    <th style={{ border: "1px solid #888", width: "7%", background: "#cbd5e1" }}></th>
                    <th style={{ border: "1px solid #888", width: "8%" }}></th>
                  </tr>
                  <tr style={{ background: "#bae6fd", color: "#000", fontSize: "8px", fontWeight: "bold" }}>
                    <th style={{ border: "1px solid #888", padding: "8px 5px", textAlign: "left" }}>Unit (HQ Function/ Project)</th>
                    {MONTHS_Y1.map(m => <th key={m} style={{ border: "1px solid #888", padding: "4px" }}>{SHORT[m]}</th>)}
                    <th style={{ border: "1px solid #888", padding: "4px", background: "#cbd5e1" }}>{fyStart} Total</th>
                    {MONTHS_Y2.map(m => <th key={m} style={{ border: "1px solid #888", padding: "4px" }}>{SHORT[m]}</th>)}
                    <th style={{ border: "1px solid #888", padding: "4px", background: "#cbd5e1" }}>{fyEnd} Total</th>
                    <th style={{ border: "1px solid #888", padding: "4px" }}>Grand Total</th>
                  </tr>
                </thead>
                <tbody>
                  {sections.map(sectionName => {
                     const isInternal = scheduleType === 'internal';
                     // Array of lines to render for this section
                     // If HQ, it's just strings like "EDRC".
                     // If Internal, sectionName is the Project, and lines are the Departments.
                     const subItems = rowsObj[sectionName] || [];
                     if (subItems.length === 0) return null;

                     // Determine the fully qualified row keys
                     const sectionKeys = isInternal 
                        ? subItems.map(d => `${sectionName} — ${d}`)
                        : subItems; // for HQ, the unit is just its name
                     
                     // Calculate Section Totals
                     const tY1 = MONTHS_Y1.reduce((s, m) => s + getColTotal(m, sectionKeys), 0);
                     const tY2 = MONTHS_Y2.reduce((s, m) => s + getColTotal(m, sectionKeys), 0);

                     return (
                        <React.Fragment key={sectionName}>
                          <tr style={{ background: "#e2e8f0", fontWeight: "bold" }}>
                            <td style={{ border: "1px solid #888", padding: "4px 8px", textAlign: "left" }}>{sectionName.replace('_', ' ')}</td>
                            {MONTHS_Y1.map(m => <td key={m} style={{ border: "1px solid #888" }}>{getColTotal(m, sectionKeys) || ""}</td>)}
                            <td style={{ border: "1px solid #888", background: "#cbd5e1" }}>{tY1 || ""}</td>
                            {MONTHS_Y2.map(m => <td key={m} style={{ border: "1px solid #888" }}>{getColTotal(m, sectionKeys) || ""}</td>)}
                            <td style={{ border: "1px solid #888", background: "#cbd5e1" }}>{tY2 || ""}</td>
                            <td style={{ border: "1px solid #888", background: "#bae6fd" }}>{tY1+tY2 || ""}</td>
                          </tr>
                          
                          {subItems.map(item => {
                            const fullKey = isInternal ? `${sectionName} — ${item}` : item;
                            const r25 = getRowTotalY1(fullKey);
                            const r26 = getRowTotalY2(fullKey);
                            return (
                              <tr key={fullKey}>
                                <td style={{ border: "1px solid #888", padding: "2px 8px", textAlign: "left", paddingLeft: isInternal ? "20px" : "8px" }}>
                                  {item}
                                </td>
                                {MONTHS_Y1.map(m => {
                                  const k = `${fullKey}||${m}||${scheduleType}`;
                                  const cell = cellData[k];
                                  const status = cell?.status || "planned";
                                  
                                  const isConfirmed = ["confirmed", "auditee_accepted", "opening_meeting", "conducting", "closing_meeting", "report_generated", "under_review", "needs_correction", "auditor_review", "auditee_reply", "final_review", "closed", "waiting_for_auditee", "responded_by_auditee", "sent_to_reviewer", "decision_pending"].includes(status);
                                  const isAgendaOrAssigned = ["aud_accepted", "agenda_shared", "aud_accepted_auditee_pending", "assigned"].includes(status);
                                  const isDateChange = status === "date_change_requested";

                                  const icon = isConfirmed ? "✓" 
                                     : isDateChange ? "⚠"
                                     : isAgendaOrAssigned ? "●" 
                                     : (cell && cell.planned) ? "1" 
                                     : "";
                                  return <td key={m} style={{ border: "1px solid #888", fontSize: isConfirmed ? "11px" : "9px", fontWeight: "bold" }}>{icon}</td>;
                                })}
                                <td style={{ border: "1px solid #888", background: "#f1f5f9", fontWeight: "bold" }}>{r25 || ""}</td>
                                {MONTHS_Y2.map(m => {
                                  const k = `${fullKey}||${m}||${scheduleType}`;
                                  const cell = cellData[k];
                                  const status = cell?.status || "planned";
                                  
                                  const isConfirmed = ["confirmed", "auditee_accepted", "opening_meeting", "conducting", "closing_meeting", "report_generated", "under_review", "needs_correction", "auditor_review", "auditee_reply", "final_review", "closed", "waiting_for_auditee", "responded_by_auditee", "sent_to_reviewer", "decision_pending"].includes(status);
                                  const isAgendaOrAssigned = ["aud_accepted", "agenda_shared", "aud_accepted_auditee_pending", "assigned"].includes(status);
                                  const isDateChange = status === "date_change_requested";

                                  const icon = isConfirmed ? "✓" 
                                     : isDateChange ? "⚠"
                                     : isAgendaOrAssigned ? "●" 
                                     : (cell && cell.planned) ? "1" 
                                     : "";
                                  return <td key={m} style={{ border: "1px solid #888", fontSize: isConfirmed ? "11px" : "9px", fontWeight: "bold" }}>{icon}</td>;
                                })}
                                <td style={{ border: "1px solid #888", background: "#f1f5f9", fontWeight: "bold" }}>{r26 || ""}</td>
                                <td style={{ border: "1px solid #888", background: "#e0f2fe", fontWeight: "bold" }}>{r25 + r26 || ""}</td>
                              </tr>
                            );
                          })}
                        </React.Fragment>
                     );
                  })}
                  
                  {/* GRAND TOTAL ROW */}
                  <tr style={{ background: "#7dd3fc", fontWeight: "bold" }}>
                    <td style={{ border: "1px solid #888", padding: "4px 8px", textAlign: "left" }}>Grand Total</td>
                    {MONTHS_Y1.map(m => <td key={m} style={{ border: "1px solid #888" }}>{getColTotal(m, activeLines) || ""}</td>)}
                    <td style={{ border: "1px solid #888" }}>{MONTHS_Y1.reduce((s, m) => s + getColTotal(m, activeLines), 0) || ""}</td>
                    {MONTHS_Y2.map(m => <td key={m} style={{ border: "1px solid #888" }}>{getColTotal(m, activeLines) || ""}</td>)}
                    <td style={{ border: "1px solid #888" }}>{MONTHS_Y2.reduce((s, m) => s + getColTotal(m, activeLines), 0) || ""}</td>
                    <td style={{ border: "1px solid #888" }}>
                       {MONTHS_Y1.reduce((s, m) => s + getColTotal(m, activeLines), 0) + MONTHS_Y2.reduce((s, m) => s + getColTotal(m, activeLines), 0) || ""}
                    </td>
                  </tr>
                </tbody>
              </table>

              {/* Signature Area */}
              <div style={{ marginTop: "40px", display: "flex", justifyContent: "space-between", fontSize: "10px" }}>
                <div style={{ color: "#666" }}>
                  <p># Sensitivity: LNT Construction Internal Use</p>
                </div>
                <div style={{ textAlign: "center", width: "200px" }}>
                  <p style={{ margin: "0 0 10px 0", fontWeight: "bold" }}>Approved by</p>
                  <div style={{ height: "60px", marginBottom: "5px", borderBottom: "1px solid #ccc", display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
                    {signature ? (
                       <img src={signature} alt="Signature" style={{ maxHeight: "100%", maxWidth: "100%" }} />
                    ) : (
                       <span style={{ color: "#aaa", fontStyle: "italic", paddingBottom: "5px" }}>Signature Block</span>
                    )}
                  </div>
                  <p style={{ margin: 0, fontWeight: "bold" }}>{approverName}</p>
                  <p style={{ margin: 0 }}>{approverRole}</p>
                </div>
              </div>

            </div> {/* End Print Ref */}
          </div>
        </div>
      </div>
    </div>
  );
}
