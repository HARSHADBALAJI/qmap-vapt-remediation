import os

filepath = r"c:\Users\Vimala\Desktop\qmap_app\frontend\src\pages\AuditSchedule\index.js"
with open(filepath, 'r', encoding='utf-8') as f:
    content = f.read()

# 1. State for controlling the sequence: "Show Dates" flag
if "const [showDateStep, setShowDateStep] = useState(false);" not in content:
    content = content.replace(\
        "const [auditorDepts, setAuditorDepts] = useState([]);", \
        "const [auditorDepts, setAuditorDepts] = useState([]);\n  const [showDateStep, setShowDateStep] = useState(false);")

# 2. Reset the step when opening the modal
old_modal_logic = 'if (status === \"assigned\") {\n        setAgendaItems(cell.agenda?.length > 0 ? cell.agenda : DEFAULT_AGENDA);\n        setAuditorDepts(cell.departments || []);\n        setModal({ row, month, mode: \"auditor_response\" });'
new_modal_logic = 'if (status === \"assigned\") {\n        setAgendaItems(cell.agenda?.length > 0 ? cell.agenda : DEFAULT_AGENDA);\n        setAuditorDepts(cell.departments || []);\n        setShowDateStep(false);\n        setModal({ row, month, mode: \"auditor_response\" });'

content = content.replace(old_modal_logic, new_modal_logic)

# 3. Redesign the UI for Step-by-Step Dropdown then Dates
# We look for the UI block I added earlier
old_ui_block = """                {/* HQ Project Department Picker */}
                {scheduleType === 'hq' && !MASTER_HQ.includes(modal.row) && (
"""

# New UI with Dropdown and Step logic
new_ui_block = """                {/* HQ Project: Step-by-Step Scheduling */}
                {scheduleType === 'hq' && !MASTER_HQ.includes(modal.row) && (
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
                      <div style={{ padding: 16, background: "#f0fdf4", borderRadius: 12, border: "1px solid #bbf7d0", marginBottom: 12, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <div style={{ fontSize: 13, color: "#166534", fontWeight: 600 }}>
                          Scope: {auditorDepts.join(", ")}
                        </div>
                        <button onClick={() => setShowDateStep(false)} style={{ background: "none", border: "none", color: "#1e3a8a", fontSize: 11, textDecoration: "underline", cursor: "pointer", fontWeight: 700 }}>Change Scope</button>
                      </div>
                    )}
                  </div>
                )}

                {/* Only show dates if not an HQ Project OR if showDateStep is true */}
                {(! (scheduleType === 'hq' && !MASTER_HQ.includes(modal.row)) || showDateStep) && (
"""

# I need to find the specific block to replace
# Looking for the old picker block from my previous turn
pattern = r'\{\/\* HQ Project Department Picker \*\/\}[\s\S]*?\{\/\* Decision Grid \*\/\}.*?'
# This is risky. I'll search for the actual start marker again.
if "Select Departments to Audit" in content:
    import re
    # The block I'm replacing covers the old picker.
    # I'll just look for the "Decision Grid" comment which usually marks the end of attributes
    content = re.sub(r'\{\/\* HQ Project Department Picker \*\/\}[\s\S]*?MASTER_HQ\.includes\(modal\.row\)\s*\&\&\s*\(', new_ui_block, content)

# 4. We must close the conditional at step 4
# I'll add the closing tag after the proposed dates area
if "setShowDateStep(false)" in content:
    content = content.replace("{/* Decision Grid */}", ")}\n                {/* Decision Grid */}")

with open(filepath, 'w', encoding='utf-8') as f:
    f.write(content)

print("Schedule modal updated to multi-step dropdown workflow.")
