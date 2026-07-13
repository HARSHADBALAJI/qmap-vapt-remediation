import os

filepath = r"c:\Users\Vimala\Desktop\qmap_app\frontend\src\pages\AuditSchedule\index.js"
with open(filepath, 'r', encoding='utf-8') as f:
    content = f.read()

# 1. Add projectDepartments import if missing
if 'import { hqFunctions as MASTER_HQ' in content:
    content = content.replace(\
        \"import { hqFunctions as MASTER_HQ } from '../../data/masterData';\", \
        \"import { hqFunctions as MASTER_HQ, projectDepartments } from '../../data/masterData';\")

# 2. Add local state for the auditor's department selection in the main component
if \"const [auditorDepts, setAuditorDepts] = useState([]);\" not in content:
    content = content.replace(\
        \"const [selAuditors, setSelAuditors] = useState([]);\", \
        \"const [selAuditors, setSelAuditors] = useState([]);\n  const [auditorDepts, setAuditorDepts] = useState([]);\")

# 3. Inject the UI into the auditor_response mode
# Locate the mode check
target_area = '      if (status === \"assigned\") {\n        setAgendaItems(cell.agenda?.length > 0 ? cell.agenda : DEFAULT_AGENDA);\n        setModal({ row, month, mode: \"auditor_response\" });'

new_state_logic = '      if (status === \"assigned\") {\n        setAgendaItems(cell.agenda?.length > 0 ? cell.agenda : DEFAULT_AGENDA);\n        setAuditorDepts(cell.departments || []); // Pre-fill if exists\n        setModal({ row, month, mode: \"auditor_response\" });'

content = content.replace(target_area, new_state_logic)

# 4. Update the render logic for the modal
# Look for MODE: AUDITOR RESPONSE UI
ui_insertion_point = '{/* Decision Grid */}' # This is a common pattern in the modal
dept_picker_ui = """                {/* HQ Project Department Picker */}
                {scheduleType === 'hq' && !MASTER_HQ.includes(modal.row) && (
                  <div style={{ marginBottom: 24, padding: 16, background: "#f8f9ff", borderRadius: 12, border: "1px solid #e0e7ef" }}>
                    <div style={st.mLabel}>Select Departments to Audit <span style={st.req}>*</span></div>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 10 }}>
                      {projectDepartments.map(d => {
                        const isSel = auditorDepts.includes(d);
                        return (
                          <button 
                            key={d} type="button"
                            onClick={() => setAuditorDepts(prev => prev.includes(d) ? prev.filter(x => x !== d) : [...prev, d])}
                            style={{
                              padding: "6px 12px", borderRadius: 6, fontSize: 11, fontWeight: 700, cursor: "pointer",
                              background: isSel ? "#1e3a8a" : "#fff", color: isSel ? "#fff" : "#475569",
                              border: isSel ? "1px solid #1e3a8a" : "1px solid #e2e8f0", transition: "all 0.2s"
                            }}
                          >{d}</button>
                        );
                      })}
                    </div>
                  </div>
                )}
"""

# I'll search for the Modal code specifically
modal_search = '            {/* ── MODE: AUDITOR RESPONSE (Auditor) ── */}'
content = content.replace(modal_search, modal_search + '\n' + dept_picker_ui)

# 5. Update handleAuditorAccept to include the departments
old_accept_payload = '      agenda: agendaItems,'
new_accept_payload = '      agenda: agendaItems,\n      departments: auditorDepts,'

content = content.replace(old_accept_payload, new_accept_payload)

with open(filepath, 'w', encoding='utf-8') as f:
    f.write(content)

print("Schedule modal updated with Department selection for Auditors.")
