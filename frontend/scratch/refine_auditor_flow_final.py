import os

filepath = r"c:\Users\Vimala\Desktop\qmap_app\frontend\src\pages\AuditSchedule\index.js"
with open(filepath, 'r', encoding='utf-8') as f:
    content = f.read()

# 1. Ensure state variables exist
if "const [showDateStep, setShowDateStep] = useState(false);" not in content:
    content = content.replace("const [auditorDepts, setAuditorDepts] = useState([]);", "const [auditorDepts, setAuditorDepts] = useState([]);\n  const [showDateStep, setShowDateStep] = useState(false);")

# 2. Add reset logic to the cell click handler
old_click_logic = 'if (status === "assigned") {\n        setAgendaItems(cell.agenda?.length > 0 ? cell.agenda : DEFAULT_AGENDA);\n        setModal({ row, month, mode: "auditor_response" });'
new_click_logic = 'if (status === "assigned") {\n        setAgendaItems(cell.agenda?.length > 0 ? cell.agenda : DEFAULT_AGENDA);\n        setAuditorDepts(cell.departments || []);\n        setShowDateStep(false);\n        setModal({ row, month, mode: "auditor_response" });'

if old_click_logic in content:
    content = content.replace(old_click_logic, new_click_logic)

# 3. Replace the entire {modal.mode === "auditor_response" && (...)} block
# From roughly 1619 to 1686

new_auditor_response_block = """            {modal.mode === "auditor_response" && (
              <>
                <div style={st.responseInfo}>
                  <p style={{ margin: "0 0 4px", fontSize: 14, color: "#1a2332" }}>
                    You have been assigned to audit <strong>{modal.row}</strong> in{" "}
                    <strong>{modal.month} {YEAR_OF(modal.month)}</strong>.
                  </p>
                </div>

                {/* HQ PROJECT STEP-BY-STEP FLOW */}
                {scheduleType === 'hq' && !MASTER_HQ.includes(modal.row) ? (
                  <div style={{ marginBottom: 24 }}>
                    {!showDateStep ? (
                      <div style={{ padding: 20, background: "#f8f9ff", borderRadius: 12, border: "1px solid #e0e7ef" }}>
                        <div style={st.mLabel}>Select Departments in Scope <span style={st.req}>*</span></div>
                        <select 
                          multiple
                          value={auditorDepts}
                          onChange={(e) => setAuditorDepts(Array.from(e.target.selectedOptions, option => option.value))}
                          style={{ width: "100%", padding: 10, borderRadius: 8, border: "1px solid #cbd5e1", marginTop: 10, minHeight: 120 }}
                        >
                          {projectDepartments.map(d => <option key={d} value={d}>{d}</option>)}
                        </select>
                        <p style={{ fontSize: 11, color: "#64748b", marginTop: 6 }}>Hold Ctrl (Cmd) to select multiple departments.</p>
                        
                        <button 
                          type="button"
                          onClick={() => {
                            if(auditorDepts.length === 0) return alert("Please select at least one department.");
                            setShowDateStep(true);
                          }}
                          style={{ marginTop: 16, width: "100%", padding: 12, background: "#1e3a8a", color: "#fff", border: "none", borderRadius: 8, fontWeight: 700, cursor: "pointer" }}
                        >
                          Set Dates & Proposed Agenda →
                        </button>
                      </div>
                    ) : (
                      <div style={{ padding: 12, background: "#f0fdf4", borderRadius: 12, border: "1px solid #bbf7d0", marginBottom: 12, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <div style={{ fontSize: 13, color: "#166534", fontWeight: 600 }}>
                          Scope: {auditorDepts.join(", ")}
                        </div>
                        <button onClick={() => setShowDateStep(false)} style={{ background: "none", border: "none", color: "#1e3a8a", fontSize: 11, textDecoration: "underline", cursor: "pointer", fontWeight: 700 }}>Change Scope</button>
                      </div>
                    )}
                  </div>
                ) : null}

                {/* DATE & AGENDA SECTION: Only shown if (not HQ Project) OR (showDateStep is true) */}
                {((scheduleType !== 'hq' || MASTER_HQ.includes(modal.row)) || showDateStep) && (
                  <>
                    <div style={{...st.dateRow, background: "#f8fafc", padding: "16px", borderRadius: 12, border: "1px solid #e2e8f0", marginBottom: 20}}>
                      <div style={{ flex: 1 }}>
                        <div style={st.mLabel}>Start Date <span style={st.req}>*</span></div>
                        <input style={st.mInput} type="date" value={propStart}
                          onChange={e => { setPropStart(e.target.value); setModalError(""); }} />
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={st.mLabel}>End Date <span style={st.req}>*</span></div>
                        <input style={st.mInput} type="date" value={propEnd}
                          onChange={e => { setPropEnd(e.target.value); setModalError(""); }} />
                      </div>
                    </div>

                    <div style={{ fontWeight: 800, fontSize: 11, color: "#1e293b", margin: "24px 0 12px", textTransform: "uppercase", letterSpacing: 0.5 }}>AUDIT AGENDA</div>

                    <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 16 }}>
                      {agendaItems.map((item, idx) => (
                        <div key={item.id} style={st.agendaItemRow}>
                          <div style={st.agendaIdx}>{idx + 1}</div>
                          <div style={{ ...st.agendaText, flex: 1 }}>{item.text}</div>
                          <button style={st.agendaRemove} onClick={() => handleRemoveAgendaItem(item.id)}>×</button>
                        </div>
                      ))}
                    </div>

                    <div style={{ display: "flex", gap: 10, marginBottom: 24 }}>
                      <input style={{ ...st.mInput, flex: 1, margin: 0 }} placeholder="Add agenda item..." value={newAgendaItem} onChange={(e) => setNewAgendaItem(e.target.value)} onKeyPress={(e) => e.key === "Enter" && handleAddAgendaItem()} />
                      <button style={st.agendaAddBtn} onClick={handleAddAgendaItem}>+ Add</button>
                    </div>

                    {modalError && <p style={{ color: "#ef4444", fontSize: 12, marginBottom: 16, fontWeight: 600 }}>{modalError}</p>}

                    <div style={st.mBtns}>
                      <button style={st.cancelBtn} onClick={() => setModal(null)}>Cancel</button>
                      <button style={st.primaryBtn} onClick={handleAuditorAccept}>
                        Confirm &amp; Notify Auditee →
                      </button>
                    </div>
                  </>
                )}
              </>
            )}"""

# Search for the block by markers
if '{modal.mode === "auditor_response" && (' in content:
    import re
    # We'll use a very specific block replacement
    start_tag = '{modal.mode === "auditor_response" && ('
    end_tag = ')}' # This is tricky since there are many 
    # I'll just find the "Confirm & Notify Auditee" button to define the end
    
    # Let's use string find to be safe
    start_idx = content.find(start_tag)
    end_marker = 'Confirm &amp; Notify Auditee →'
    end_btn_row = content.find('</div>', content.find('</button>', content.find(end_marker)))
    # The end of the block is the next ')}' after the btnRow
    end_idx = content.find(')}', end_btn_row) + 2
    
    if start_idx != -1 and end_idx != -1:
        content = content[:start_idx] + new_auditor_response_block + content[end_idx:]

with open(filepath, 'w', encoding='utf-8') as f:
    f.write(content)

print("Auditor workflow definitively updated.")
