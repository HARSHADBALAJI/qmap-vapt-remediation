import React, { useState, useMemo } from "react";
import { iso9001Checklist } from "../../data/iso9001Checklist";
import { DownloadCloud, ArrowLeft, Printer, Save, MonitorCheck, CheckCircle } from "lucide-react";
import API from "../../api/axios";
import ltLogo from "../../assets/lt_logo.png";
import {
  Chart as ChartJS, ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement, Title
} from "chart.js";
import { Pie, Bar } from "react-chartjs-2";
import ChartDataLabels from "chartjs-plugin-datalabels";

import { useDynamicMasterData } from '../../hooks/useDynamicMasterData';
import { useAudit } from "../../context/AuditContext";

ChartJS.register(ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement, Title, ChartDataLabels);

const COLORS = {
  LT_BLUE: '#1F4E79',
  LT_MID_BLUE: '#1F4E79',
  LT_LIGHT_BLUE: '#DEEAF6',
  LT_RED: '#FF0000',
  LT_GREY: '#D9D9D9',
  LT_ORANGE: '#F4B183',
  LT_GREEN: '#92D050',
  LT_GREY_ROW: '#F2F2F2',
  LT_BORDER: '#000000'
};

const DOC_META = {
  template_ref: 'LT-TI-RBF-SBG-QMS-DOC-TE-ALL-QMS-003-0; 12-06-2024',
  sensitivity: 'LNT Construction Internal Use'
};

export default function ReportPreview({ audit, formData, auditorProfiles, onBack, onDownload, isExportMode = false }) {
  const { hqFunctions } = useDynamicMasterData();
  const [saving, setSaving] = useState(false);
  const [savedPreview, setSavedPreview] = useState(formData?.is_preview_saved || false);

  const [sentToReviewer, setSentToReviewer] = useState(formData?.is_sent_to_reviewer || false);
  const [reviewerDecision, setReviewerDecision] = useState(formData?.reviewer_decision || null);
  const [revComments, setRevComments] = useState(formData?.reviewer_comments || "");
  const [showRevComments, setShowRevComments] = useState(false);

  // Re-enrich rows with static checklist data
  const enrichedRows = useMemo(() => {
    const rawRows = audit.execution_data?.checklistRows || [];
    return rawRows.map(row => {
      const staticData = iso9001Checklist.find(s => s.id === row.id) || 
                         iso9001Checklist.find(s => s.clauseNo === (row.clauseNo || row.clause));
      if (staticData) {
        return {
          ...staticData,
          ...row,
          clauseNo: staticData.clauseNo || row.clauseNo || row.clause,
          clauseTitle: staticData.clauseTitle || row.clauseTitle,
          description: staticData.description || row.description,
          par: staticData.par || row.par
        };
      }
      return row;
    });
  }, [audit.execution_data?.checklistRows]);

  const { effectiveRole } = useAudit();
  const userRoleRaw = (effectiveRole || localStorage.getItem("userRole") || "").toLowerCase();
  const isReviewer = userRoleRaw.includes("qa manager");
  const isAuditor = userRoleRaw.includes("auditor");

  const handleSavePreview = async () => {
    setSaving(true);
    try {
      await API.post(`/audit/slots/${audit.id}/report_meta/`, { ...formData, is_preview_saved: true }, {
        headers: { "Authorization": `Token ${localStorage.getItem("token")}` }
      });
      setSavedPreview(true); 
      alert("Report Finalized and Saved locally!"); 
    } catch (err) { console.error(err); } finally { setSaving(false); }
  };

  const handleSendToReviewer = async () => {
     setSaving(true);
     try {
       await API.post(`/audit/slots/${audit.id}/report_meta/`, { ...formData, is_sent_to_reviewer: true, reviewer_decision: 'Pending', is_preview_saved: true }, {
         headers: { "Authorization": `Token ${localStorage.getItem("token")}` }
       });
       setSentToReviewer(true);
       setReviewerDecision('Pending');
        alert(`Report formally sent to ${audit?.audit_type === 'hq' ? "HQ QA Manager" : "Internal QA Manager"} for review!`);
     } catch(err) { console.error(err); } finally { setSaving(false); }
  };

  const handleReviewerAction = async (decision) => {
     if (decision === 'Rejected' && !revComments) {
        alert("Please provide refusal comments for rejection.");
        return;
     }
     setSaving(true);
     try {
       await API.post(`/audit/slots/${audit.id}/report_meta/`, { ...formData, reviewer_decision: decision, reviewer_comments: revComments, is_preview_saved: decision === 'Accepted' }, {
         headers: { "Authorization": `Token ${localStorage.getItem("token")}` }
       });
       setReviewerDecision(decision);
       alert(`Audit Report ${decision} successfully!`);
       onBack();
     } catch(err) { console.error(err); } finally { setSaving(false); }
  };

  const getFullAuditorName = (username) => {
    if (!username) return "N/A";
    const key = String(username).toLowerCase().trim();
    return auditorProfiles?.[key] || auditorProfiles?.[key.split('@')[0]] || username.split('@')[0];
  };
  const getAuditors = () => Array.isArray(audit.auditor) ? audit.auditor : (audit.auditor ? [audit.auditor] : []);
  const getAuditees = () => Array.isArray(audit.auditee) ? audit.auditee : (audit.auditee ? [audit.auditee] : []);

  const getProjectHead = () => {
    const email = formData.project_head_email || formData.project_head;
    if (email && email.includes('@')) return getFullAuditorName(email);
    if (formData.project_head) return formData.project_head;
    
    return formData.hod_name || "N/A";
  };

  const getAuditeesTableData = () => {
    const unitName = audit.unit_name || "";
    const parts = unitName.split(" — ");
    const deptKey = parts[1];

    const data = [];

    if (data.length === 0) {
        data.push({ dept: deptKey || "Auditee", names: audit.execution_data?.opening?.auditeeName || audit.execution_data?.auditee_name || "---" });
    }

    return data;
  };

  const getAuditeeNames = () => {
    const fromExec = audit.execution_data?.opening?.auditeeName || audit.execution_data?.auditee_name;
    const names = getAuditees().map(a => getFullAuditorName(a)).join(", ");
    return names || fromExec || "N/A";
  };

  const calculateDuration = () => {
    if (audit.prop_start && audit.prop_end) {
      const s = new Date(audit.prop_start);
      const e = new Date(audit.prop_end);
      return `${Math.ceil((e - s) / (1000 * 60 * 60 * 24)) + 1} day`;
    }
    return "1 day";
  };

  const getStackedData = () => {
    const labels = ["4", "5", "6", "7", "8", "9", "10"];
    const cats = [
      { l: "Compliance", c: COLORS.LT_GREEN, f: (r) => r.finding?.toLowerCase().includes("compliance") },
      { l: "Opportunities for Improvement", c: COLORS.LT_ORANGE, f: (r) => r.finding?.toLowerCase().includes("improvement") || r.finding === "OFI" },
      { l: "Observation", c: COLORS.LT_GREY, f: (r) => r.finding?.toLowerCase().includes("observation") },
      { l: "Nonconformity", c: COLORS.LT_RED, f: (r) => r.finding?.toLowerCase().includes("non-conformance") || r.finding?.toLowerCase().includes("nonconformity") }
    ];
    return {
      labels: ["Context of the organization", "Leadership", "Planning", "Support", "Operation", "Performance evaluation", "Improvement"],
      datasets: cats.map(cat => ({
        label: cat.l,
        backgroundColor: cat.c,
        data: labels.map(l => enrichedRows.filter(r => (r.clauseNo?.startsWith(l) || r.par === l) && cat.f(r)).length)
      }))
    };
  };

  const auditorData = formData.auditor_details || getAuditors().map(a => ({ name: a, designation: "", signature: null }));
  const stats = {
    "Non-conformance": enrichedRows.filter(r => r.finding === "Nonconformity" || r.finding === "Non-conformance").length,
    "Observation": enrichedRows.filter(r => r.finding === "Observation").length,
    "Opportunities for Improvement": enrichedRows.filter(r => r.finding === "Opportunities for Improvement" || r.finding === "OFI").length,
    "Compliance": enrichedRows.filter(r => r.finding === "Compliance").length
  };

  const pieData = {
    labels: ["Compliance", "Opportunities for Improvement", "Observation", "Nonconformity"],
    datasets: [{
      data: [stats["Compliance"], stats["Opportunities for Improvement"], stats["Observation"], stats["Non-conformance"]],
      backgroundColor: [COLORS.LT_GREEN, COLORS.LT_ORANGE, COLORS.LT_GREY_ROW, COLORS.LT_RED],
      borderColor: "#fff",
      borderWidth: 2
    }]
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    animation: false,
    plugins: {
      legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 10 }, padding: 15, usePointStyle: true, pointStyle: 'rect' } },
      title: { display: true, text: 'Distribution of Findings', font: { size: 16, weight: '500' }, color: '#666', padding: { bottom: 10 } },
      datalabels: {
        color: '#444', font: { weight: 'bold', size: 11 },
        formatter: (value, ctx) => {
          if (value === 0) return null;
          let sum = 0;
          ctx.chart.data.datasets[0].data.forEach(data => { sum += data; });
          return sum > 0 ? value + ", " + (value * 100 / sum).toFixed(0) + "%" : null;
        }
      }
    }
  };

  const QmsDiagram = () => (
    <div style={{ margin: '20px auto', width: '100%', maxWidth: 460, textAlign: 'center' }}>
      <svg viewBox="0 0 500 500" style={{ width: '100%', height: 'auto' }}>
        <circle cx="250" cy="250" r="85" fill="#7dabda" fillOpacity="0.75" />
        <text x="250" y="262" textAnchor="middle" style={{ fontSize: 32, fontWeight: 700, fill: '#000', fontFamily: 'Arial' }}>QMS</text>
        {[
          { angle: -90, text: ["Context of", "the", "organization"] },
          { angle: -38.5, text: ["Leadership"] },
          { angle: 12.8, text: ["Planning"] },
          { angle: 64.2, text: ["Support"] },
          { angle: 115.7, text: ["Operation"] },
          { angle: 167.1, text: ["Performance", "Evaluation"] },
          { angle: 218.5, text: ["Improvement"] }
        ].map((item, i) => {
          const r = 165;
          const cx = 250 + r * Math.cos(item.angle * Math.PI / 180);
          const cy = 250 + r * Math.sin(item.angle * Math.PI / 180);
          return (
            <g key={i}>
              <circle cx={cx} cy={cy} r="65" fill="#7dabda" fillOpacity="0.55" stroke="#fff" strokeWidth="1.5" />
              {item.text.map((line, li) => (
                <text key={li} x={cx} y={cy + (li - (item.text.length - 1) / 2) * 16} textAnchor="middle" style={{ fontSize: 13, fontWeight: 600, fill: '#000', fontFamily: 'Arial' }}>{line}</text>
              ))}
            </g>
          );
        })}
      </svg>
    </div>
  );

  const ReportHeader = ({ pageNum }) => (
    <table style={{ borderCollapse: 'collapse', width: '100%', border: '0.75pt solid #000', fontSize: 13, marginBottom: 20, tableLayout: 'fixed' }} border="1" cellPadding="0">
      <tbody>
        <tr style={{ height: '60px' }}>
          <td rowSpan={2} style={{ width: '25%', padding: '10px 8px', border: '0.75pt solid #000' }}>
            <div style={{ display: 'flex', flexDirection: 'column', textAlign: 'left' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <img src={ltLogo} style={{ height: 32 }} alt="L&T Logo" />
                <div style={{ fontWeight: 800, fontSize: 15, color: COLORS.LT_BLUE, lineHeight: 1.1 }}>L&T Construction</div>
              </div>
              <div style={{ fontSize: 9, color: COLORS.LT_BLUE, fontWeight: 700, marginLeft: 38, marginTop: -2 }}>Transportation Infrastructure</div>
              <div style={{ fontSize: 11, color: COLORS.LT_BLUE, fontStyle: 'italic', fontWeight: 600, marginTop: 4 }}>Roads Bridges Formations</div>
            </div>
          </td>
          <td style={{ padding: '6px 8px', width: '37.5%', verticalAlign: 'top', border: '0.75pt solid #000' }}>
            <div style={{ color: COLORS.LT_BLUE, fontStyle: 'italic', fontSize: '8pt', marginBottom: 2 }}>Document Name:</div>
            <div style={{ fontSize: '10pt', fontWeight: 500 }}>QMS Audit Report</div>
          </td>
          <td style={{ padding: '6px 8px', width: '37.5%', verticalAlign: 'top', border: '0.75pt solid #000' }}>
            <div style={{ color: COLORS.LT_BLUE, fontStyle: 'italic', fontSize: '8pt', marginBottom: 2 }}>Document Number:</div>
            <div style={{ fontSize: '10pt', fontWeight: 500, wordBreak: 'break-all' }}>{formData.document_number}</div>
          </td>
        </tr>
        <tr style={{ height: '35px' }}>
          <td style={{ padding: '6px 8px', fontSize: '11pt', border: '0.75pt solid #000' }}>
            <div style={{ color: COLORS.LT_BLUE, fontStyle: 'italic', fontSize: '8pt', marginBottom: 2 }}>Department Name:</div>
            <div style={{ fontWeight: 500, fontSize: '10pt' }}>{audit.unit_name}</div>
          </td>
          <td style={{ padding: '6px 8px', fontSize: '11pt', border: '0.75pt solid #000' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div><span style={{ color: COLORS.LT_BLUE, fontStyle: 'italic', fontSize: '8pt' }}>Date:</span> <span style={{ fontWeight: 500, fontSize: '10pt' }}>{formData.date_of_report?.replace(/\//g, '-')}</span></div>
              <div><span style={{ color: COLORS.LT_BLUE, fontStyle: 'italic', fontSize: '8pt' }}>Page</span> <span style={{ fontWeight: 500, fontSize: '10pt' }}>{pageNum}</span> of 18</div>
            </div>
          </td>
        </tr>
      </tbody>
    </table>
  );

  const pStyle = isExportMode ? { ...s.page, margin: 0, boxShadow: 'none', height: '296mm', width: '210mm', padding: '15mm' } : s.page;
  const pLStyle = isExportMode ? { 
      ...s.pageLandscape, 
      margin: 0, 
      boxShadow: 'none', 
      width: '297mm', 
      height: '210mm',
      transform: 'rotate(-90deg)', 
      transformOrigin: 'top left',
      marginTop: '296mm',
      minHeight: '210mm',
      overflow: 'visible'
  } : s.pageLandscape;

  const isHQFunction = hqFunctions.some(f => f.toLowerCase() === (audit.unit_name || "").toLowerCase().trim());

  const ReportPages = (
    <div id={isExportMode ? "pdf-export-inner" : "report-content"} style={{ ...s.reportFrame, width: isExportMode ? "794px" : "100%", maxWidth: isExportMode ? "794px" : 1122 }}>
      
      {/* PAGE 1: COVER */}
      <div style={pStyle} className="html2pdf__page-break">
        <div style={s.innerBorder}>
          <ReportHeader pageNum="1" />
          <div style={{ marginTop: 5 }}>
            {formData.site_photo && !isHQFunction && (
                <div style={{ border: '0.75pt solid #000', borderBottom: 'none', padding: '10px', display: 'flex', justifyContent: 'center', background: '#fff' }}>
                    <img src={formData.site_photo} style={{ maxHeight: 220, maxWidth: '65%', objectFit: 'contain' }} alt="Project" />
                </div>
            )}
            <table style={{ borderCollapse: 'collapse', width: '100%', border: '0.75pt solid #000', fontSize: 13 }} border="1" cellPadding="10">
              <tbody>
                <tr><td style={{ backgroundColor: COLORS.LT_LIGHT_BLUE, color: COLORS.LT_BLUE, width: '25%', fontWeight: 700, fontSize: '10pt', border: '0.75pt solid #000' }}>JOB CODE:</td><td style={{ fontWeight: 500, fontSize: '10pt', border: '0.75pt solid #000' }}>{formData.job_code || "N/A"}</td></tr>
                {isHQFunction ? (
                  <tr><td style={{ backgroundColor: COLORS.LT_LIGHT_BLUE, color: COLORS.LT_BLUE, width: '25%', fontWeight: 700, fontSize: '10pt', border: '0.75pt solid #000' }}>DEPARTMENT NAME:</td><td style={{ fontWeight: 500, fontSize: '10pt', border: '0.75pt solid #000' }}>{audit.unit_name}</td></tr>
                ) : (
                  <tr><td style={{ backgroundColor: COLORS.LT_LIGHT_BLUE, color: COLORS.LT_BLUE, width: '25%', fontWeight: 700, fontSize: '10pt', border: '0.75pt solid #000' }}>PROJECT NAME:</td><td style={{ fontWeight: 500, fontSize: '10pt', border: '0.75pt solid #000' }}>{formData.project_name || audit.unit_name}</td></tr>
                )}
                <tr><td style={{ backgroundColor: COLORS.LT_LIGHT_BLUE, color: COLORS.LT_BLUE, fontWeight: 700, fontSize: '10pt', border: '0.75pt solid #000' }}>{isHQFunction ? "HEAD OF DEPARTMENT:" : "HEAD OF DEPARTMENT / PROJECT HEAD:"}</td><td style={{ fontWeight: 500, fontSize: '10pt', border: '0.75pt solid #000' }}>{getProjectHead()}</td></tr>
                <tr>
                  <td style={{ backgroundColor: COLORS.LT_LIGHT_BLUE, color: COLORS.LT_BLUE, fontWeight: 700, fontSize: '10pt', verticalAlign: 'middle', border: '0.75pt solid #000' }}>AUDIT PERIOD:</td>
                  <td style={{ padding: 0, border: '0.75pt solid #000' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse' }} border="0">
                      <tbody>
                      <tr style={{ backgroundColor: COLORS.LT_LIGHT_BLUE, color: COLORS.LT_BLUE }}>
                        <th style={{ width: '33.33%', textAlign: 'center', padding: '6px', fontWeight: 700, borderRight: '0.75pt solid #000', borderBottom: isHQFunction ? 'none' : '0.75pt solid #000', fontSize: '9pt' }}>START DATE</th>
                        <th style={{ width: '33.33%', textAlign: 'center', padding: '6px', fontWeight: 700, borderRight: '0.75pt solid #000', borderBottom: isHQFunction ? 'none' : '0.75pt solid #000', fontSize: '9pt' }}>END DATE</th>
                        <th style={{ width: '33.33%', textAlign: 'center', padding: '6px', fontWeight: 700, borderBottom: isHQFunction ? 'none' : '0.75pt solid #000', fontSize: '9pt' }}>DURATION</th>
                      </tr>
                      <tr style={{ borderTop: isHQFunction ? '0.75pt solid #ccc' : 'none', fontWeight: 500, fontSize: '10pt' }}>
                          <td style={{ textAlign: 'center', padding: '6px', borderRight: '0.75pt solid #000' }}>{audit.prop_start ? new Date(audit.prop_start).toLocaleDateString('en-GB').replace(/\//g, '-') : "N/A"}</td>
                          <td style={{ textAlign: 'center', padding: '6px', borderRight: '0.75pt solid #000' }}>{audit.prop_end ? new Date(audit.prop_end).toLocaleDateString('en-GB').replace(/\//g, '-') : "N/A"}</td>
                          <td style={{ textAlign: 'center', padding: '6px' }}>{calculateDuration()}</td>
                        </tr>
                      </tbody>
                    </table>
                  </td>
                </tr>
                <tr><td style={{ backgroundColor: COLORS.LT_LIGHT_BLUE, color: COLORS.LT_BLUE, fontWeight: 700, fontSize: '10pt', border: '0.75pt solid #000' }}>AUDITORS:</td><td style={{ fontWeight: 500, fontSize: '10pt', border: '0.75pt solid #000' }}>{getAuditors().map(a => getFullAuditorName(a)).join(", ")}</td></tr>
                <tr style={{ height: isHQFunction ? 'auto' : '120px' }}>
                  <td style={{ backgroundColor: COLORS.LT_LIGHT_BLUE, color: COLORS.LT_BLUE, fontWeight: 700, fontSize: '10pt', verticalAlign: 'middle', border: '0.75pt solid #000' }}>AUDITEES:</td>
                  <td style={{ padding: 0, border: '0.75pt solid #000' }}>
                    {!isHQFunction ? (
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '10pt' }}>
                          <thead>
                              <tr style={{ color: COLORS.LT_BLUE, borderBottom: '0.75pt solid #000', backgroundColor: COLORS.LT_LIGHT_BLUE }}>
                                  <th style={{ padding: '6px', borderRight: '0.75pt solid #000', textAlign: 'center', fontWeight: 700 }}>Department</th>
                                  <th style={{ padding: '6px', textAlign: 'center', fontWeight: 700 }}>Name of Auditee/s</th>
                              </tr>
                          </thead>
                            <tbody>
                                {getAuditeesTableData().map((row, idx) => (
                                    <tr key={idx} style={{ borderBottom: idx === getAuditeesTableData().length - 1 ? 'none' : '0.75pt solid #ccc', fontWeight: 500 }}>
                                        <td style={{ padding: '6px', borderRight: '0.75pt solid #000' }}>{row.dept}</td>
                                        <td style={{ padding: '6px' }}>{row.names}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    ) : (
                        <div style={{ padding: '10px', fontWeight: 500, fontSize: 12 }}>{getAuditeeNames()}</div>
                    )}
                  </td>
                </tr>
              </tbody>
            </table>
            <table style={{ borderCollapse: 'collapse', width: '100%', borderColor: '#000', fontSize: 11, marginTop: 20 }} border="1" cellPadding="8">
              <thead><tr style={{ background: COLORS.LT_LIGHT_BLUE, color: COLORS.LT_BLUE }}><th style={{ textAlign: 'center', fontWeight: 700, width: '25%' }}>NAME OF AUDITOR</th><th style={{ textAlign: 'center', fontWeight: 700, width: '30%' }}>DESIGNATION</th><th style={{ textAlign: 'center', fontWeight: 700, width: '25%' }}>SIGNATURE</th><th style={{ textAlign: 'center', fontWeight: 700, width: '20%' }}>DATE OF REPORT</th></tr></thead>
              <tbody>
                {auditorData.map((aud, i) => (
                  <tr key={i} style={{ height: isHQFunction ? '70px' : '45px' }}>
                    <td style={{ verticalAlign: 'middle', textAlign: 'center' }}>{getFullAuditorName(aud.name)}</td>
                    <td style={{ verticalAlign: 'middle', textAlign: 'center' }}>{aud.designation}</td>
                    <td style={{ textAlign: 'center', verticalAlign: 'middle' }}>{aud.signature ? <img src={aud.signature} style={{ maxHeight: isHQFunction ? 60 : 35 }} alt="Sig" /> : ""}</td>
                    <td style={{ verticalAlign: 'middle', textAlign: 'center' }}>{formData.date_of_report || formData.date}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div style={{ marginTop: 'auto', borderTop: '0.5pt solid #ccc', paddingTop: 10, fontSize: '7pt', color: '#666' }}>
                <div>Template ref.No.: LT-TI-RBF-SBG-QMS-DOC-TE-ALL-QMS-003-0; 12-06-2024</div>
                <div style={{ fontWeight: 600 }}>Sensitivity: LNT Construction Internal Use</div>
            </div>
          </div>
          <div style={s.reportFooter}>
              <div style={{ textAlign: 'left', flex: 1 }}>
                  <div>Template ref.No.: {DOC_META.template_ref.split(';')[0]}; {new Date().toLocaleDateString('en-GB').replace(/\//g, '-')}</div>
                  <div>Sensitivity: {DOC_META.sensitivity}</div>
              </div>
          </div>
        </div>
      </div>

      {/* PAGE 2: TABLE OF CONTENTS */}
      <div style={pStyle} className="html2pdf__page-break">
        <div style={s.innerBorder}>
          <ReportHeader pageNum="2" />
          <div style={{ color: '#1F4E79', fontSize: 20, fontWeight: 700, marginBottom: 20, marginTop: 40, fontFamily: 'Arial' }}>Table of Contents</div>
          <div style={{ padding: '0 5px' }}>
            <div style={{ ...s.tocRow, fontWeight: 700, marginBottom: 8 }}><span style={{ ...s.tocChapterNum, fontSize: 13 }}>1</span><span style={{ fontSize: 13 }}>Executive Summary</span><div style={s.tocDotLeader}></div><span style={{ ...s.tocPageNum, fontSize: 13 }}>3</span></div>
            {[
              { n: '1.1', t: 'General Considerations', p: '4' },
              { n: '1.2', t: 'Strengths, Good Practices', p: '4' },
              { n: '1.3', t: 'Key Observations and Action Points', p: '4' },
              { n: '1.4', t: 'Recommendations', p: '5' },
              { n: '1.5', t: 'Conclusion', p: '5' }
            ].map(item => (
              <div key={item.n} style={{ ...s.tocRow, paddingLeft: 22, marginBottom: 6 }}>
                <span style={{ ...s.tocSubNum, fontSize: 11.5 }}>{item.n}</span><span style={{ ...s.tocSubTitle, fontSize: 11.5 }}>{item.t}</span><div style={s.tocDotLeader}></div><span style={{ ...s.tocPageNum, fontSize: 11.5 }}>{item.p}</span>
              </div>
            ))}
            <div style={{ marginTop: 12 }}></div>
            <div style={{ ...s.tocRow, fontWeight: 700, marginBottom: 8 }}><span style={{ ...s.tocChapterNum, fontSize: 13 }}>2</span><span style={{ fontSize: 13 }}>Overview of Audit Findings</span><div style={s.tocDotLeader}></div><span style={{ ...s.tocPageNum, fontSize: 13 }}>6</span></div>
            {[
              { n: '2.1', t: 'Categories of Audit Findings', p: '6' },
              { n: '2.2', t: 'Distribution of Audit Findings', p: '6' },
              { n: '2.3', t: 'Analysis of Findings', p: '7' }
            ].map(item => (
              <div key={item.n} style={{ ...s.tocRow, paddingLeft: 22, marginBottom: 6 }}>
                <span style={{ ...s.tocSubNum, fontSize: 11.5 }}>{item.n}</span><span style={{ ...s.tocSubTitle, fontSize: 11.5 }}>{item.t}</span><div style={s.tocDotLeader}></div><span style={{ ...s.tocPageNum, fontSize: 11.5 }}>{item.p}</span>
              </div>
            ))}
            <div style={{ marginTop: 12 }}></div>
            <div style={{ ...s.tocRow, fontWeight: 700, marginBottom: 8 }}><span style={{ ...s.tocChapterNum, fontSize: 13 }}>3</span><span style={{ fontSize: 13 }}>Audit Findings</span><div style={s.tocDotLeader}></div><span style={{ ...s.tocPageNum, fontSize: 13 }}>8</span></div>
          </div>
          <div style={s.reportFooter}>
              <div style={{ textAlign: 'left', flex: 1 }}>
                  <div>Template ref.No.: {DOC_META.template_ref.split(';')[0]}; {new Date().toLocaleDateString('en-GB').replace(/\//g, '-')}</div>
                  <div>Sensitivity: {DOC_META.sensitivity}</div>
              </div>
          </div>
        </div>
      </div>

      {/* PAGE 3: EXECUTIVE SUMMARY */}
      <div style={pStyle} className="html2pdf__page-break">
        <div style={s.innerBorder}>
          <ReportHeader pageNum="3" />
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 15, marginBottom: 15, marginTop: 10 }}>
            <div style={{ color: COLORS.LT_MID_BLUE, fontSize: 18, fontWeight: 700 }}>1</div>
            <div style={{ color: COLORS.LT_MID_BLUE, fontSize: 18, fontWeight: 700 }}>Executive Summary</div>
          </div>
          
          <div style={{ ...s.bodyText, marginBottom: 15, textAlign: 'justify' }}>
            {formData.ai_summary?.["Summary Intro"] || formData.execution_summary_text || ""}
          </div>

          <div style={{ textAlign: 'center', marginBottom: 30, marginTop: 20 }}>
            <QmsDiagram />
            <div style={{ fontWeight: 700, marginTop: -15, fontSize: 11, color: '#444' }}>Figure 1 – Audit Elements of ISO 9001:2015</div>
          </div>

          <div style={s.reportFooter}>
              <div style={{ textAlign: 'left', flex: 1 }}>
                  <div>Template ref.No.: {DOC_META.template_ref.split(';')[0]}; {new Date().toLocaleDateString('en-GB').replace(/\//g, '-')}</div>
                  <div>Sensitivity: {DOC_META.sensitivity}</div>
              </div>
          </div>
        </div>
      </div>

      <div style={pStyle} className="html2pdf__page-break">
        <div style={s.innerBorder}>
          <ReportHeader pageNum="4" />
          
          <div style={s.subSection}>
            <div style={s.subTitle}>1.1 General Considerations</div>
            <div style={s.bodyText}>{formData.ai_summary?.["General Considerations"] || "No data available."}</div>
          </div>

          {[
            { key: "Strengths, Good Practices", label: "1.2 Strengths & Good Practices" },
            { key: "Key Observations", label: "1.3 Key Observations and Action Points" }
          ].map(item => (
            <div key={item.key} style={s.subSection}>
              <div style={s.subTitle}>{item.label}</div>
              <div style={s.bodyText}>{formData.ai_summary?.[item.key] || "No data available."}</div>
            </div>
          ))}

          <div style={s.reportFooter}>
              <div style={{ textAlign: 'left', flex: 1 }}>
                  <div>Template ref.No.: {DOC_META.template_ref.split(';')[0]}; {new Date().toLocaleDateString('en-GB').replace(/\//g, '-')}</div>
                  <div>Sensitivity: {DOC_META.sensitivity}</div>
              </div>
          </div>
        </div>
      </div>

      <div style={pStyle} className="html2pdf__page-break">
        <div style={s.innerBorder}>
          <ReportHeader pageNum="5" />
          
          <div style={s.subSection}>
            <div style={s.subTitle}>1.4 Recommendations</div>
            <div style={s.bodyText}>{formData.ai_summary?.["Recommendations"] || "No data available."}</div>
          </div>

          <div style={s.subSection}>
            <div style={s.subTitle}>1.5 Conclusion</div>
            <div style={{ ...s.bodyText, textAlign: 'justify' }}>{formData.ai_summary?.["Conclusion"] || "No data available."}</div>
          </div>

          <div style={s.reportFooter}>
              <div style={{ textAlign: 'left', flex: 1 }}>
                  <div>Template ref.No.: {DOC_META.template_ref.split(';')[0]}; {new Date().toLocaleDateString('en-GB').replace(/\//g, '-')}</div>
                  <div>Sensitivity: {DOC_META.sensitivity}</div>
              </div>
          </div>
        </div>
      </div>

      {/* PAGE 6: OVERVIEW (CHARTS) */}
      <div style={pStyle} className="html2pdf__page-break">
        <div style={s.innerBorder}>
          <ReportHeader pageNum="6" />

          <div style={{ display: 'flex', alignItems: 'baseline', gap: 15, marginBottom: 10, marginTop: 10 }}>
            <div style={{ color: COLORS.LT_MID_BLUE, fontSize: 18, fontWeight: 700 }}>2</div>
            <div style={{ color: COLORS.LT_MID_BLUE, fontSize: 18, fontWeight: 700 }}>Overview of Audit Findings</div>
          </div>

          <div style={{ ...s.bodyText, fontWeight: 700, color: COLORS.LT_BLUE, fontSize: 14, marginBottom: 5 }}>2.1  Categories of Audit Findings</div>
          <table style={{ borderCollapse: 'collapse', width: '100%', borderColor: '#000', marginBottom: 2 }} border="1" cellPadding="4">
            <thead>
              <tr style={{ background: COLORS.LT_LIGHT_BLUE, color: COLORS.LT_BLUE, fontSize: 11 }}>
                <th style={{ ...s.th, width: '30%', fontWeight: 700 }}>Category of findings</th>
                <th style={{ ...s.th, fontWeight: 700 }}>Description</th>
              </tr>
            </thead>
            <tbody>
              <tr style={{ fontSize: 11 }}><td style={{ ...s.td, background: COLORS.LT_RED, color: '#fff', fontWeight: 700 }}>Non-conformance</td><td style={s.td}>Direct impact on Cost, Quality, Progress, Brand Image or resulting in breakdown of QMS</td></tr>
              <tr style={{ fontSize: 11 }}><td style={{ ...s.td, background: COLORS.LT_GREY, fontWeight: 700 }}>Observation</td><td style={s.td}>Deviation from compliance, however, has no direct bearing on cost, quality, progress or brand image</td></tr>
              <tr style={{ fontSize: 11 }}><td style={{ ...s.td, background: COLORS.LT_ORANGE, fontWeight: 700 }}>Opportunities for Improvement</td><td style={s.td}>Compliance, but improvement possible for better control on process / quality</td></tr>
              <tr style={{ fontSize: 11 }}><td style={{ ...s.td, background: COLORS.LT_GREEN, fontWeight: 700 }}>Compliance</td><td style={s.td}>Conforming to requirements, standard practices or good practices</td></tr>
            </tbody>
          </table>
          <div style={{ textAlign: 'center', fontSize: 10, fontStyle: 'italic', marginBottom: 10 }}>Table 1 - Categories of Findings</div>

          <div style={{ ...s.bodyText, fontWeight: 700, color: COLORS.LT_BLUE, fontSize: 14, marginBottom: 5 }}>2.2  Distribution of Audit Findings</div>
          <table style={{ borderCollapse: 'collapse', width: '100%', borderColor: '#000', marginBottom: 2, textAlign: 'center' }} border="1" cellPadding="4">
            <thead>
              <tr style={{ background: COLORS.LT_LIGHT_BLUE, color: COLORS.LT_BLUE, fontWeight: 700, fontSize: 10 }}>
                <th style={{ ...s.th, textAlign: 'left' }}>Category:</th>
                <th style={{ ...s.th, background: COLORS.LT_RED, color: '#fff' }}>Non-conformance</th>
                <th style={{ ...s.th, background: COLORS.LT_GREY }}>Observation</th>
                <th style={{ ...s.th, background: COLORS.LT_ORANGE }}>Opportunities for Improvement</th>
                <th style={{ ...s.th, background: COLORS.LT_GREEN }}>Compliance</th>
                <th style={s.th}>Grand Total</th>
              </tr>
            </thead>
            <tbody>
              <tr style={{ fontWeight: 700, fontSize: 11 }}>
                <td style={{ ...s.td, textAlign: 'left', background: '#f8fafc' }}>Count of Findings</td>
                <td style={s.td}>{stats["Non-conformance"]}</td>
                <td style={s.td}>{stats["Observation"]}</td>
                <td style={s.td}>{stats["Opportunities for Improvement"]}</td>
                <td style={s.td}>{stats["Compliance"]}</td>
                <td style={s.td}>{stats["Non-conformance"] + stats["Observation"] + stats["Opportunities for Improvement"] + stats["Compliance"]}</td>
              </tr>
            </tbody>
          </table>
          <div style={{ textAlign: 'center', fontSize: 10, fontStyle: 'italic', marginBottom: 10 }}>Table 2 - Breakdown of Audit Findings</div>

          <div style={{ background: '#F2F2F2', padding: '15px 10px', border: '0.75pt solid #ccc', borderRadius: 4, textAlign: 'center', marginBottom: 2, marginTop: 10 }}>
            <div style={{ height: isExportMode ? 350 : 280, width: '90%', margin: '0 auto' }}>
              <Pie 
                data={pieData} 
                options={{ 
                  ...chartOptions, 
                  maintainAspectRatio: true,
                  animation: false,
                  layout: { padding: { bottom: 10 } },
                  plugins: { ...chartOptions.plugins, title: { display: false }, legend: { position: 'bottom', labels: { padding: 15 } } } 
                }} 
              />
            </div>
          </div>
          <div style={{ textAlign: 'center', fontSize: 10, fontStyle: 'italic', marginBottom: 5 }}>Figure 2 - Breakdown of Findings per Category</div>

          <div style={s.reportFooter}>
              <div style={{ textAlign: 'left', flex: 1 }}>
                  <div>Template ref.No.: {DOC_META.template_ref.split(';')[0]}; {new Date().toLocaleDateString('en-GB').replace(/\//g, '-')}</div>
                  <div>Sensitivity: {DOC_META.sensitivity}</div>
              </div>
          </div>
        </div>
      </div>

      {/* PAGE 7: ANALYSIS OF FINDINGS */}
      <div style={pStyle} className="html2pdf__page-break">
        <div style={s.innerBorder}>
          <ReportHeader pageNum="7" />
          
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 15, marginBottom: 15, marginTop: 10 }}>
            <div style={{ color: COLORS.LT_MID_BLUE, fontSize: 18, fontWeight: 700 }}>2.3</div>
            <div style={{ color: COLORS.LT_MID_BLUE, fontSize: 18, fontWeight: 700 }}>Analysis of Findings</div>
          </div>

          <div style={{ background: '#F2F2F2', padding: '15px 10px', border: '0.75pt solid #ccc', borderRadius: 4, marginBottom: 5, textAlign: 'center', display: 'flex', flexDirection: 'column', minHeight: 350 }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: '#1F4E79', marginBottom: 10 }}>Analysis of Findings w.r.t. ISO 9001:2015 Clauses</div>
            <div style={{ height: isExportMode ? 380 : 320, width: '95%', margin: '0 auto' }}>
              <Bar 
                data={getStackedData()} 
                options={{
                  indexAxis: 'y',
                  responsive: true,
                  maintainAspectRatio: false,
                  animation: false,
                  layout: { padding: { bottom: 10, top: 5, left: 5, right: 15 } },
                  scales: { 
                    x: { stacked: true, grid: { display: true }, ticks: { stepSize: 1, font: { size: 9 } } }, 
                    y: { stacked: true, grid: { display: false }, ticks: { font: { size: 9, weight: 'bold' } } } 
                  },
                  plugins: { 
                    legend: { position: 'bottom', labels: { boxWidth: 10, font: { size: 9 }, usePointStyle: true, pointStyle: 'rect', padding: 15 } },
                    datalabels: { color: '#000', font: { weight: 'bold', size: 9 }, formatter: (v) => v || "" } 
                  }
                }} 
              />
            </div>
          </div>
          <div style={{ textAlign: 'center', fontSize: 11, fontStyle: 'italic', marginBottom: 20 }}>Figure 3 - Clause-wise Analysis of Findings</div>

          <div style={s.reportFooter}>
              <div style={{ textAlign: 'left', flex: 1 }}>
                  <div>Template ref.No.: {DOC_META.template_ref.split(';')[0]}; {new Date().toLocaleDateString('en-GB').replace(/\//g, '-')}</div>
                  <div>Sensitivity: {DOC_META.sensitivity}</div>
              </div>
          </div>
        </div>
      </div>

      {/* PAGE 8+: FINDINGS */}
      {(() => {
        const filtered = enrichedRows.filter(r => (r.finding && r.finding !== 'Compliance') || (r.currentEvidence && r.currentEvidence.trim() !== ''));
        const grouped = {};
        filtered.forEach(row => {
          const dept = row.deptName || row.ownerDept || 'General / Project-Wide';
          if (!grouped[dept]) grouped[dept] = [];
          grouped[dept].push(row);
        });

        const pages = [];
        let globalPageIdx = 8;
        Object.entries(grouped).forEach(([dept, deptRows]) => {
           for (let i = 0; i < deptRows.length; i += 3) {
              const chunk = deptRows.slice(i, i + 3);
              pages.push(
                <div key={`findings-pg-${dept}-${i}`} className="html2pdf__page-break" style={isExportMode ? { height: '296mm', width: '210mm', overflow: 'hidden' } : {}}>
                  <div style={pLStyle}>
                    <div style={s.innerBorder}>
                      <ReportHeader pageNum={globalPageIdx} />
                      <div style={{ ...s.chapterTitle, textAlign: 'left' }}>3  Audit Findings - {dept}</div>
                      <table style={{ borderCollapse: 'collapse', width: '100%', borderColor: '#000', marginTop: 10 }} border="1" cellPadding="6">
                        <thead><tr style={{ background: COLORS.LT_LIGHT_BLUE, color: COLORS.LT_MID_BLUE }}>
                          <th style={{ ...s.th, textAlign: 'center', width: '30px' }}>Sl. No.</th>
                          <th style={{ ...s.th, textAlign: 'center', width: '50px' }}>ISO Clause</th>
                          <th style={{ ...s.th, width: '100px' }}>Clause Title</th>
                          <th style={{ ...s.th, width: '150px' }}>Clause Description</th>
                          <th style={{ ...s.th }}>Findings/Evidence</th>
                          <th style={{ ...s.th, textAlign: 'center', width: '80px' }}>Category</th>
                        </tr></thead>
                        <tbody>
                          {chunk.map((item, subIdx) => {
                            const cat = item.finding || "Compliance";
                            const isNC = cat.toLowerCase().includes("non-conformance") || cat.toLowerCase().includes("nonconformity");
                            const isObs = cat.toLowerCase().includes("observation");
                            const isOFI = cat.toLowerCase().includes("opportunities for improvement") || cat.toLowerCase().includes("ofi");
                            const isComp = cat.toLowerCase().includes("compliance");
                            const bgColor = isNC ? COLORS.LT_RED : (isObs ? COLORS.LT_GREY : (isOFI ? COLORS.LT_ORANGE : (isComp ? COLORS.LT_GREEN : COLORS.LT_GREY_ROW)));
                            return (
                              <tr key={item.id || subIdx} style={{ background: subIdx % 2 === 1 ? COLORS.LT_GREY_ROW : '#fff' }}>
                                <td style={{ ...s.td, textAlign: 'center', fontWeight: 700 }}>{i + subIdx + 1})</td>
                                <td style={{ ...s.td, textAlign: 'center' }}>{item.clauseNo || item.clause}</td>
                                <td style={{ ...s.td, fontSize: 10, fontWeight: 600 }}>{item.clauseTitle}</td>
                                <td style={{ ...s.td, fontSize: 9, fontStyle: 'italic', color: '#555' }}>{item.description || item.clauseDescription || "N/A"}</td>
                                <td style={{ ...s.td, fontSize: 10, whiteSpace: 'pre-wrap' }}>{item.currentEvidence}</td>
                                <td style={{ ...s.td, textAlign: 'center', fontWeight: 700, fontSize: 9, background: bgColor, color: isNC ? '#fff' : '#000' }}>{cat}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                      <div style={s.reportFooter}>
                        <div style={{ textAlign: 'left', flex: 1 }}>
                          <div>Template ref.No.: {DOC_META.template_ref.split(';')[0]}; {new Date().toLocaleDateString('en-GB').replace(/\//g, '-')}</div>
                          <div>Sensitivity: {DOC_META.sensitivity}</div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
              globalPageIdx++;
           }
        });
        return pages;
      })()}
    </div>
  );

  if (isExportMode) return <>{ReportPages}</>;

  const containerStyle = isExportMode ? { background: '#fff', padding: 0, minHeight: 'auto' } : s.container;

  return (
    <div style={containerStyle}>
      <div className="no-print" style={s.controls}>
        {isAuditor && (reviewerDecision === null || reviewerDecision === 'Rejected') && (
           <button onClick={onBack} style={s.backBtn}><ArrowLeft size={18} /> Edit</button>
        )}
        
        {isAuditor && reviewerDecision === 'Pending' && (
           <div style={{ ...s.statusBadge, background: '#f0fdf4', color: '#166534', border: '1px solid #bbf7d0', padding: '10px 20px', fontSize: 14 }}>
              <MonitorCheck size={20} /> Audit Report formally submitted for HQ QA Review
           </div>
        )}

        {isAuditor && reviewerDecision === 'Accepted' && (
           <div style={{ ...s.statusBadge, background: '#dcfce7', color: '#166534', border: '1px solid #10b981', padding: '10px 20px', fontSize: 14 }}>
              <CheckCircle size={20} /> {audit?.audit_type === 'hq' ? "HQ QA Manager" : "Internal QA Manager"} accepted the report
           </div>
        )}

        {isReviewer && reviewerDecision === 'Pending' && (
           <div style={{ background: '#fff', borderRadius: 8, padding: '12px 20px', display: 'flex', alignItems: 'center', gap: 15, border: '2px solid #1e3a8a' }}>
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                  <span style={{ fontWeight: 800, color: '#1e3a8a', fontSize: 13 }}>{audit?.audit_type === 'hq' ? 'HQ' : 'Internal'} REVIEW PENDING:</span>
                 <span style={{ fontSize: 11, color: '#64748b' }}>Submitted by Auditor for formal approval</span>
              </div>
              <div style={{ height: 30, width: 2, background: '#e2e8f0' }}></div>
              <button disabled={saving} onClick={() => handleReviewerAction('Accepted')} style={{ ...s.smallBtn, background: '#10b981', color: '#fff' }}>Accept Report</button>
              <button disabled={saving} onClick={() => setShowRevComments(!showRevComments)} style={{ ...s.smallBtn, background: '#ef4444', color: '#fff' }}>{showRevComments ? 'Hide Comments' : 'Reject & Return'}</button>
           </div>
        )}

        {isReviewer && reviewerDecision === 'Accepted' && (
           <div style={{ ...s.statusBadge, background: '#dcfce7', color: '#166534', border: '1px solid #10b981', padding: '10px 20px', fontSize: 14 }}>
              <CheckCircle size={20} /> Review Completed: Report Signed-Off
           </div>
        )}

        {isReviewer && reviewerDecision === 'Rejected' && (
           <div style={{ ...s.statusBadge, background: '#fef2f2', color: '#b91c1c', border: '1px solid #f87171', padding: '10px 20px', fontSize: 14 }}>
              <MonitorCheck size={20} /> Rejection Sent - Waiting for Auditor Revision
           </div>
        )}

        {isReviewer && (
           <button onClick={onBack} style={s.backBtn}><ArrowLeft size={18} /> Back to List</button>
        )}

        <div style={{ display: 'flex', gap: 12, marginLeft: 'auto' }}>
          {isAuditor && (!sentToReviewer || reviewerDecision === 'Rejected') && (
             <button onClick={handleSendToReviewer} disabled={saving} style={{ ...s.downloadBtn, background: '#059669' }}>
                <Save size={18} /> Send to Reviewer
             </button>
          )}
          <button onClick={() => window.print()} style={s.printBtn}><Printer size={18} /> Print / Export</button>
          <button onClick={onDownload} style={s.downloadBtn}><DownloadCloud size={18} /> Download</button>
        </div>
      </div>

      {isReviewer && showRevComments && (
        <div className="no-print" style={{ maxWidth: 842, margin: '0 auto 20px', background: '#f8fafc', padding: 20, borderRadius: 12, border: '1px solid #e2e8f0' }}>
           <label style={{ display: 'block', fontWeight: 700, marginBottom: 8, color: '#1e3a8a' }}>HQ Reviewer Refusal Comments (Mandatory for Rejection):</label>
           <textarea 
             style={{ width: '100%', padding: 12, borderRadius: 8, border: '1px solid #cbd5e1', minHeight: 80, outline: 'none' }}
             value={revComments} 
             onChange={e => setRevComments(e.target.value)} 
             placeholder="Provide reason for rejecting the report format/data..."
           />
           <div style={{ marginTop: 12, display: 'flex', justifyContent: 'flex-end' }}>
              <button onClick={() => handleReviewerAction('Rejected')} style={{ ...s.smallBtn, background: '#ef4444', color: '#fff' }}>Confirm Rejection & Send to Auditor</button>
           </div>
        </div>
      )}

      {reviewerDecision === 'Rejected' && revComments && (
         <div className="no-print" style={{ maxWidth: 842, margin: '0 auto 20px', background: '#fef2f2', padding: 20, borderRadius: 12, border: '1px solid #ef4444' }}>
            <h4 style={{ color: '#ef4444', margin: '0 0 8px 0', fontWeight: 800 }}>🚨 Report Rejected by HQ Manager</h4>
            <p style={{ color: '#333', fontSize: 14, margin: 0 }}><strong>Comments:</strong> {revComments}</p>
         </div>
      )}

      {ReportPages}
    </div>
  );
}

const s = {
  container: { background: "#525659", minHeight: "100vh", padding: "40px 20px" },
  controls: { maxWidth: 842, margin: "0 auto 20px", display: "flex", justifyContent: "space-between", alignItems: "center" },
  backBtn: { background: "rgba(255,255,255,0.1)", border: "1px solid rgba(255,255,255,0.2)", color: "#fff", padding: "8px 16px", borderRadius: 8, cursor: "pointer", display: "flex", alignItems: "center", gap: 8, fontWeight: 600 },
  printBtn: { background: "#fff", color: "#333", border: "none", padding: "8px 16px", borderRadius: 8, cursor: "pointer", display: "flex", alignItems: "center", gap: 8, fontWeight: 600 },
  downloadBtn: { background: "#2563eb", color: "#fff", border: "none", padding: "8px 16px", borderRadius: 8, cursor: "pointer", display: "flex", alignItems: "center", gap: 8, fontWeight: 700 },
  statusBadge: { padding: '8px 16px', borderRadius: 8, fontSize: 13, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 8 },
  smallBtn: { padding: '6px 16px', borderRadius: 6, border: 'none', fontWeight: 700, cursor: 'pointer', fontSize: 13 },
  reportFrame: { background: "none", width: "100%", maxWidth: 1122, margin: "0 auto" },
  page: { background: "#fff", padding: "15mm", boxShadow: "0 15px 35px rgba(0,0,0,0.25)", height: "297mm", width: "210mm", position: 'relative', margin: '0 auto 40px', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', overflow: 'hidden' },
  pageLandscape: { background: "#fff", padding: "15mm", boxShadow: "0 15px 35px rgba(0,0,0,0.25)", height: "210mm", width: "297mm", position: 'relative', margin: '0 auto 40px', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', overflow: 'hidden' },
  innerBorder: { border: "0.75pt solid #000", height: "100%", width: "100%", padding: "5mm 10mm 15mm", boxSizing: "border-box", position: "relative", display: "flex", flexDirection: "column", overflow: 'hidden' },
  th: { padding: "8px", border: "1px solid #000", fontSize: 11, textAlign: "left" },
  td: { padding: "8px", border: "1px solid #000", fontSize: 11 },
  chapterTitle: { background: COLORS.LT_MID_BLUE, color: "#fff", padding: "8px 16px", fontWeight: 700, fontSize: 16, margin: "10px 0 10px", textTransform: "uppercase" },
  subSection: { marginBottom: 12 },
  subTitle: { fontWeight: 700, fontSize: 14, color: COLORS.LT_MID_BLUE, marginBottom: 4, borderBottom: "1px solid #cbd5e1", paddingBottom: 2 },
  bodyText: { fontSize: 11.5, color: "#333", lineHeight: 1.4, textAlign: "justify", whiteSpace: "pre-wrap" },
  introText: { fontSize: 12.5, fontStyle: "italic", color: "#475569", marginBottom: 10, paddingLeft: 12, borderLeft: "4px solid #3b82f6" },
  tocRow: { display: 'flex', alignItems: 'flex-end', marginBottom: 8, gap: 8 },
  tocChapterNum: { width: 30, fontWeight: 700, fontSize: 13 },
  tocDotLeader: { flex: 1, borderBottom: '1px dotted #ccc', marginBottom: 4 },
  tocPageNum: { width: 40, textAlign: 'right', fontWeight: 700, fontSize: 13 },
  tocSubNum: { width: 40, fontSize: 12 },
  tocSubTitle: { flex: 1, fontSize: 12 },
  reportFooter: { marginTop: 'auto', display: 'flex', justifyContent: 'space-between', fontSize: 9, color: '#64748b', borderTop: '1px solid #e2e8f0', paddingTop: 8 }
};
