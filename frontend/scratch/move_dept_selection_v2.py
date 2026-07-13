import os

filepath = r"c:\Users\Vimala\Desktop\qmap_app\frontend\src\pages\AuditSchedule\index.js"
with open(filepath, 'r', encoding='utf-8') as f:
    content = f.read()

# 1. Add projectDepartments import
if 'projectDepartments' not in content:
    content = content.replace("import { hqFunctions as MASTER_HQ } from '../../data/masterData';", "import { hqFunctions as MASTER_HQ, projectDepartments } from '../../data/masterData';")

# 2. Add local state
if "const [auditorDepts, setAuditorDepts] = useState([]);" not in content:
    content = content.replace("const [selAuditors, setSelAuditors] = useState([]);", "const [selAuditors, setSelAuditors] = useState([]);\n  const [auditorDepts, setAuditorDepts] = useState([]);")

# 3. Inject logic to clear/set depts when opening modal
old_logic = 'if (status === "assigned") {\n        setAgendaItems(cell.agenda?.length > 0 ? cell.agenda : DEFAULT_AGENDA);\n        setModal({ row, month, mode: "auditor_response" });'
new_logic = 'if (status === "assigned") {\n        setAgendaItems(cell.agenda?.length > 0 ? cell.agenda : DEFAULT_AGENDA);\n        setAuditorDepts(cell.departments || []);\n        setModal({ row, month, mode: "auditor_response" });'
content = content.replace(old_logic, new_logic)

# 4. Inject UI
modal_header = '{/* ── MODE: AUDITOR RESPONSE (Auditor) ── */}'
dept_ui = """                {/* HQ Project Department Picker */}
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

if 'Select Departments to Audit' not in content:
    content = content.replace(modal_header, modal_header + '\n' + dept_ui)

# 5. Update payload
content = content.replace('agenda: agendaItems,', 'agenda: agendaItems, departments: auditorDepts,')

with open(filepath, 'w', encoding='utf-8') as f:
    f.write(content)

print("Schedule modal successfully updated.")
