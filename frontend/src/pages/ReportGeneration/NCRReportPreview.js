import React from "react";
import ltLogo from "../../assets/lt_logo.png";

const COLORS = {
  LT_BLUE: '#1F4E79',
  LT_MID_BLUE: '#2E75B6',
  LT_LIGHT_BLUE: '#DEEAF6',
  LT_RED: '#FF0000',
  LT_YELLOW: '#FFF2CC'
};

const s = {
  overlay: { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000, padding: 20 },
  modal: { background: '#fff', width: '100%', maxWidth: '850px', maxHeight: '95vh', borderRadius: 4, display: 'flex', flexDirection: 'column', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)', overflow: 'hidden' },
  modalHeader: { padding: '12px 24px', background: '#1F4E79', color: '#fff', display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
  closeBtn: { background: 'none', border: 'none', color: '#fff', fontSize: 16, cursor: 'pointer', fontWeight: 700 },
  paper: { flex: 1, overflowY: 'auto', padding: '30px', background: '#fff', fontFamily: '"Arial", sans-serif' },
  
  // Matrix Styles
  m: { width: '100%', borderCollapse: 'collapse', border: '1px solid #334155', color: '#000', marginBottom: -1 },
  cell: { border: '1px solid #334155', padding: '6px 10px', fontSize: '11px', verticalAlign: 'middle' },
  label: { fontWeight: '700', background: '#fff', width: '150px' },
  headerCol: { width: '25%' },
  
  logoCell: { width: '35%', textAlign: 'center', padding: '10px' },
  logoText: { fontSize: '18px', fontWeight: '800', color: '#1F4E79', display: 'block' },
  logoSub: { fontSize: '10px', fontStyle: 'italic', fontWeight: '700', color: '#2E75B6' },
  logoDiv: { fontSize: '12px', fontWeight: '800', fontStyle: 'italic', color: '#1e40af', marginTop: 5 },
  
  titleCell: { background: '#fff', fontWeight: '700', width: '120px' },
  valCell: { width: '200px' },

  sectionHeader: { fontWeight: '700', fontSize: '12px', padding: '8px 10px', background: '#fff', border: '1px solid #334155' },
  findBox: { padding: '10px', fontSize: '12px', lineHeight: '1.6', border: '1px solid #334155', height: '100px', overflow: 'hidden' },
  reqBox: { padding: '10px', fontSize: '11px', lineHeight: '1.5', border: '1px solid #334155', background: '#fff', minHeight: 60 },
  
  photoFullContainer: { padding: '15px 0', borderTop: '1px solid #334155', marginTop: 15, display: 'flex', flexDirection: 'column', gap: 20 },
  photoFullItemWrapper: { width: '100%', textAlign: 'center' },
  photoFullItem: { width: '100%', maxWidth: '680px', border: '1.5px solid #000', borderRadius: 2, objectFit: 'contain' }
};

export default function NCRReportPreview({ audit, findings = [], auditorProfiles = {}, onClose, isExportMode = false }) {

  const formatDate = (d) => d ? new Date(d).toLocaleDateString('en-GB') : "---";

  const getFullAuditorName = (user) => {
    if (!user) return "";
    const key = String(user).toLowerCase().trim();
    // Use the profiles map we just improved in index.js
    if (auditorProfiles && auditorProfiles[key]) return auditorProfiles[key];
    if (auditorProfiles && auditorProfiles[key.split('@')[0]]) return auditorProfiles[key.split('@')[0]];
    
    // Fallback if not in map
    if (user.includes('@')) return user.split('@')[0];
    return user;
  };

  const getAuditeeNames = () => {
    // 1. Try from slot auditee field (most reliable if it's a name)
    if (audit.auditee && !audit.auditee.includes('@')) return audit.auditee;
    
    // 2. Try mapping if it's an email
    if (audit.auditee && audit.auditee.includes('@')) return getFullAuditorName(audit.auditee);

    // 3. Check various paths where auditee name might be stored in execution_data
    const fromExec = audit.execution_data?.opening?.auditeeName || 
                    audit.execution_data?.opening_meeting?.auditeeName ||
                    audit.execution_data?.auditee_name;
    
    if (fromExec) return fromExec;

    const fromParticipants = (audit.execution_data?.opening_meeting?.participants || [])
      .filter(p => p.role?.toLowerCase().includes("auditee"))
      .map(p => p.name)
      .join(", ");

    if (fromParticipants) return fromParticipants;

    const fromAuditeesArray = (audit.execution_data?.opening?.auditees || audit.execution_data?.opening_meeting?.auditees || [])
      .map(a => (typeof a === 'string' ? (a.includes('@') ? getFullAuditorName(a) : a) : (a.name || a.email)))
      .join(", ");

    return fromAuditeesArray || audit.auditee_name || "---";
  };

  const getAuditorNames = () => {
    // 1. Try slot auditor names first (now passed from index/tracking)
    if (audit.auditor_names) return audit.auditor_names;

    // 2. Try root auditor field with mapping
    if (audit.auditor) {
      const auditors = Array.isArray(audit.auditor) ? audit.auditor : [audit.auditor];
      const names = auditors.map(a => getFullAuditorName(a)).filter(Boolean);
      if (names.length > 0) return names.join(" & ");
    }

    // 3. Try opening meeting participants (most accurate if manual entry was used)
    const fromParticipants = (audit.execution_data?.opening_meeting?.participants || [])
      .filter(p => p.role?.toLowerCase().includes("auditor"))
      .map(p => p.name)
      .join(" & ");

    if (fromParticipants) return fromParticipants;

    // 4. Try explicit auditorName field from opening meeting
    const fromOpening = audit.execution_data?.opening?.auditorName || audit.execution_data?.opening_meeting?.auditorName;

    return fromOpening || "---";
  };

  const totalPages = findings.length * 2;
  const auditeeName = getAuditeeNames();
  const auditorNames = getAuditorNames();

  const renderHeader = (f, pNum) => (
    <table style={{ ...s.m, tableLayout: 'fixed', marginBottom: 0 }}>
      <tbody>
        <tr>
          <td rowSpan={4} style={s.logoCell}>
            <img src={ltLogo} alt="L&T" style={{ height: 48, marginBottom: 4, display: 'block', margin: '0 auto' }} />
            <div style={{ fontSize: '18px', fontWeight: '900', color: '#1F4E79', lineHeight: 1, marginTop: 4 }}>L&T Construction</div>
            <div style={{ fontSize: '10px', fontWeight: '700', color: '#2E75B6', fontStyle: 'italic', marginBottom: 2 }}>Transportation Infrastructure</div>
            <div style={{ fontSize: '12px', fontWeight: '900', color: '#1e40af', fontStyle: 'italic', marginTop: 3 }}>Roads, Bridges & Formations</div>
          </td>
          <td style={{ ...s.cell, fontWeight: '700', width: '25%' }}>Document Title:</td>
          <td style={s.cell} colSpan={2}>Nonconformity Report</td>
        </tr>
        <tr>
          <td style={{ ...s.cell, fontWeight: '700' }}>Document Number:</td>
          <td style={s.cell} colSpan={2}>{f.ncr_no || "---"}</td>
        </tr>
        <tr>
          <td style={{ ...s.cell, fontWeight: '700' }}>Department:</td>
          <td style={s.cell} colSpan={2}>{audit.department || "Quality Management"}</td>
        </tr>
        <tr>
          <td style={{ ...s.cell, height: '24px' }}></td>
          <td style={s.cell}>Date: {formatDate(new Date())}</td>
          <td style={{ ...s.cell, width: '100px', textAlign: 'center' }}>Page {pNum} of {totalPages}</td>
        </tr>
      </tbody>
    </table>
  );

  const reportBody = (
    <div style={isExportMode ? { background: '#fff', width: '210mm' } : s.paper}>
      {findings.map((f, fidx) => {
        const p1Num = fidx * 2 + 1;
        const p2Num = fidx * 2 + 2;

        const pageStyle = (isFirst) => ({
          width: '210mm',
          height: '296.5mm', // Slightly less than 297 to avoid phantom blank pages
          padding: '12mm',
          boxSizing: 'border-box',
          border: '2px solid #000',
          position: 'relative',
          background: '#fff',
          pageBreakBefore: isFirst ? 'avoid' : 'always',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden'
        });

        return (
          <React.Fragment key={f.id}>
            {/* PAGE 1: NC DESCRIPTION */}
            <div style={pageStyle(fidx === 0)}>
              {renderHeader(f, p1Num)}

              <table style={{ ...s.m, pageBreakInside: 'avoid' }}>
                <tbody>
                  <tr>
                    <td style={{ ...s.cell, ...s.label, width: '25%' }}>Project/Department Name</td>
                    <td style={{ ...s.cell, width: '35%' }}>{audit.unit_name}</td>
                    <td style={{ ...s.cell, ...s.label, width: '15%' }}>Date of Audit</td>
                    <td style={{ ...s.cell, width: '25%' }}>{formatDate(audit.prop_start)} to {formatDate(audit.prop_end)}</td>
                  </tr>
                  <tr>
                    <td style={{ ...s.cell, ...s.label }}>Auditor</td>
                    <td style={s.cell}>{auditorNames}</td>
                    <td style={{ ...s.cell, ...s.label }}>Auditee</td>
                    <td style={s.cell}>{auditeeName}</td>
                  </tr>
                </tbody>
              </table>

              <table style={{ ...s.m, pageBreakInside: 'avoid' }}>
                <tbody>
                  <tr>
                    <td style={{ ...s.cell, ...s.label, width: '60%' }}>Document/Requirement Reference:</td>
                    <td style={{ ...s.cell, ...s.label, width: '40%' }}>ISO 9001 Reference Clause(s):</td>
                  </tr>
                  <tr>
                    <td style={{ ...s.cell, height: 40 }}>{f.ref_doc || "Quality Manual / Project Specifications"}</td>
                    <td style={{ ...s.cell, height: 40 }}>{f.clause} - {f.clause_title || "Standard Requirement"}</td>
                  </tr>
                </tbody>
              </table>

              <div style={s.sectionHeader}>
                Area / Location of Nonconformity: <span style={{ fontWeight: 'normal', marginLeft: '5px' }}>{f.area}</span>
              </div>

              <div style={s.sectionHeader}>Requirements:</div>
              <div style={s.reqBox}>
                {f.requirements || "Process execution and compliance shall be as per approved QAP, project specifications, and ISO standards."}
              </div>

              <div style={{ ...s.sectionHeader, marginTop: 15 }}>Description of Nonconformity:</div>
              <div style={{ ...s.reqBox, minHeight: 80, height: 'auto', overflow: 'hidden' }}>
                <p style={{ margin: '0 0 10px 0', fontSize: 12, lineHeight: '1.4' }}>{f.finding_desc}</p>
                <div style={s.photoFullContainer}>
                  {f.photoAnnexure && f.photoAnnexure.length > 0 ? (
                    f.photoAnnexure.slice(0, 3).map((p, pidx) => (
                      <div key={pidx} style={{ ...s.photoFullItemWrapper, marginBottom: 15 }}>
                        <img src={p.url} alt="NCR Evidence" style={{ ...s.photoFullItem, maxHeight: '350px' }} />
                      </div>
                    ))
                  ) : null}
                </div>
              </div>

              <div style={{ border: '1px solid #334155', borderTop: 'none', padding: '10px', fontWeight: 700, fontSize: 13, marginTop: 'auto' }}>
                Target Date of Nonconformity Closure: {formatDate(f.targetDate)}
              </div>
            </div>

            {/* PAGE 2: RESPONSE ANNEXURE */}
            <div style={pageStyle(false)}>
              {renderHeader(f, p2Num)}
              
              <div style={{ ...s.sectionHeader, borderTop: 'none' }}>Correction:</div>
              <div style={{ ...s.reqBox, borderTop: 'none', minHeight: 80 }}>{f.correction}</div>

              <div style={{ ...s.sectionHeader, borderTop: 'none' }}>Root Cause of Nonconformity:</div>
              <div style={{ ...s.reqBox, borderTop: 'none', minHeight: 100 }}>{f.rootCause}</div>

              <div style={{ ...s.sectionHeader, borderTop: 'none' }}>Corrective Action:</div>
              <div style={{ ...s.reqBox, borderTop: 'none', minHeight: 100 }}>{f.correctiveAction}</div>

              <div style={{ ...s.sectionHeader, borderTop: 'none' }}>Objective Evidence Reference:</div>
              <div style={{ ...s.reqBox, borderTop: 'none', minHeight: 40 }}>{f.objectiveEvidence}</div>

              <table style={{ ...s.m, borderTop: 'none', pageBreakInside: 'avoid' }}>
                <thead>
                  <tr>
                    <th style={{ ...s.cell, width: '150px' }}></th>
                    <th style={{ ...s.cell, fontWeight: 700 }}>Name</th>
                    <th style={{ ...s.cell, fontWeight: 700 }}>Signature</th>
                    <th style={{ ...s.cell, fontWeight: 700 }}>Date</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td style={{ ...s.cell, fontWeight: 700 }}>Submitted by:</td>
                    <td style={s.cell}>{f.submittedBy || ""}</td>
                    <td style={{ ...s.cell, textAlign: 'center' }}>
                      {f.auditeeSignature ? (
                        <img src={f.auditeeSignature} alt="Signature" style={{ maxHeight: 25, display: 'block', margin: '0 auto' }} />
                      ) : (f.submittedBy ? "[Digital]" : "")}
                    </td>
                    <td style={s.cell}>{f.submissionDate ? formatDate(f.submissionDate) : ""}</td>
                  </tr>
                  <tr>
                    <td style={{ ...s.cell, fontWeight: 700 }}>Accepted by:</td>
                    <td style={s.cell}>{f.acceptedBy || ""}</td>
                    <td style={{ ...s.cell, textAlign: 'center' }}>
                      {f.auditorSignature ? (
                        <img src={f.auditorSignature} alt="Auditor Signature" style={{ maxHeight: 25, display: 'block', margin: '0 auto' }} />
                      ) : (f.acceptedBy ? "[Digital]" : "")}
                    </td>
                    <td style={s.cell}>{f.acceptanceDate ? formatDate(f.acceptanceDate) : ""}</td>
                  </tr>
                </tbody>
              </table>

              <div style={{ ...s.sectionHeader, marginTop: 20, borderTop: 'none' }}>
                {f.decision === 'Rejected' ? 'Refusal Comment / Verification:' : 'Effectiveness of Corrective Action / Verification:'}
              </div>
              <div style={{ ...s.reqBox, minHeight: 100, borderTop: 'none' }}>
                {f.verificationNote}
              </div>

              {f.reviewerDecision === 'Rejected' && (
                <>
                  <div style={{ ...s.sectionHeader, marginTop: 10, borderTop: 'none', background: '#fef2f2', color: '#991b1b' }}>{audit?.audit_type === 'internal' ? 'Internal QA Manager' : 'HQ Reviewer'} Refusal Comment:</div>
                  <div style={{ ...s.reqBox, minHeight: 60, borderTop: 'none', background: '#fffafb' }}>
                    {f.reviewerRefusal}
                  </div>
                </>
              )}

              <table style={{ ...s.m, borderTop: 'none', pageBreakInside: 'avoid', marginTop: 'auto' }}>
                <thead>
                  <tr>
                    <th style={{ ...s.cell, width: '150px' }}></th>
                    <th style={{ ...s.cell, fontWeight: 700 }}>Name</th>
                    <th style={{ ...s.cell, fontWeight: 700 }}>Signature</th>
                    <th style={{ ...s.cell, fontWeight: 700 }}>Date</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td style={{ ...s.cell, fontWeight: 700 }}>Reviewed by:</td>
                    <td style={s.cell}>{f.reviewedBy || ""}</td>
                    <td style={{ ...s.cell, textAlign: 'center' }}>
                      {f.reviewerSignature ? (
                        <img src={f.reviewerSignature} alt="Reviewer Signature" style={{ maxHeight: 25, display: 'block', margin: '0 auto' }} />
                      ) : (f.reviewedBy ? "[Digital]" : "")}
                    </td>
                    <td style={s.cell}>{f.reviewDate ? formatDate(f.reviewDate) : ""}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </React.Fragment>
        );
      })}


      <div style={{ marginTop: 20, fontSize: 10, fontStyle: 'italic', color: '#666', textAlign: 'center' }}>
        *** Confidential - QMAP Application High-Fidelity Report ***
      </div>
    </div>
  );

  if (isExportMode) {
     return reportBody;
  }

  return (
    <div style={s.overlay}>
      <div style={s.modal}>
        <div style={s.modalHeader}>
          <h3 style={{ margin: 0, fontSize: 16 }}>Nonconformity Report - High Fidelity Preview</h3>
          <button onClick={onClose} style={s.closeBtn}>✕ Close</button>
        </div>
        {reportBody}
      </div>
    </div>
  );
}

const styles = {}; // Legacy override
