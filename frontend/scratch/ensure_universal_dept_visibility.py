import os

filepath = r"c:\Users\Vimala\Desktop\qmap_app\frontend\src\pages\AuditSchedule\index.js"
with open(filepath, 'r', encoding='utf-8') as f:
    content = f.read()

# Fix 1: Ensure departments are saved during handleAuditorAccept
old_save_logic = """    const payload = {
      status: "aud_accepted",
      auditor: selAuditors.map(a => a.value),
      propStart, propEnd,
      history: [{ action: 'Auditor Accepted & Proposed Dates', by: userName, date: new Date().toLocaleDateString() }]
    };"""

new_save_logic = """    const payload = {
      status: "aud_accepted",
      auditor: selAuditors.map(a => a.value),
      departments: auditorDepts, // SAVE THE DEPARTMENTS HERE
      propStart, propEnd,
      history: [{ action: 'Auditor Accepted & Proposed Dates', by: userName, date: new Date().toLocaleDateString() }]
    };"""

if old_save_logic in content:
    content = content.replace(old_save_logic, new_save_logic)

# Fix 2: Make the Department display row in Audit Details MORE robust
# We will show it whenever the row is a project, even if the departments array is empty (showing 'Not Specified' as fallback)

old_dept_display = """              {modalCell?.departments && modalCell.departments.length > 0 && (
                <div style={st.modalInfoRow}>
                  <span style={{ fontSize: 13, color: "#6b7280", minWidth: 100, fontWeight: 500 }}>Departments</span>
                   <div style={{ display: "flex", flexWrap: "wrap", gap: 6, flex: 1 }}>
                    {modalCell.departments.map(d => (
                      <span key={d} style={{ background: "#eff6ff", color: "#1e40af", padding: "3px 10px", borderRadius: 6, fontSize: 11, fontWeight: 700, border: "1px solid #bfdbfe" }}>{d}</span>
                    ))}
                  </div>
                </div>
              )}"""

new_dept_display = """              {/* Universal Department Display for Projects */}
               {(!MASTER_HQ.includes(modal.row)) && (
                <div style={st.modalInfoRow}>
                  <span style={{ fontSize: 13, color: "#6b7280", minWidth: 100, fontWeight: 500 }}>Departments</span>
                   <div style={{ display: "flex", flexWrap: "wrap", gap: 6, flex: 1 }}>
                    {modalCell?.departments && modalCell.departments.length > 0 ? (
                      modalCell.departments.map(d => (
                        <span key={d} style={{ background: "#eff6ff", color: "#1e40af", padding: "3px 10px", borderRadius: 6, fontSize: 11, fontWeight: 700, border: "1px solid #bfdbfe" }}>{d}</span>
                      ))
                    ) : (
                      <span style={{ color: "#94a3b8", fontSize: 13, italic: true }}>Not Selected</span>
                    )}
                  </div>
                </div>
              )}"""

if old_dept_display in content:
    content = content.replace(old_dept_display, new_dept_display)

with open(filepath, 'w', encoding='utf-8') as f:
    f.write(content)

print("Department saving and universal display fixed for all users.")
