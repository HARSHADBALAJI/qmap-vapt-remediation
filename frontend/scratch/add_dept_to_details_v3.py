import os

filepath = r"c:\Users\Vimala\Desktop\qmap_app\frontend\src\pages\AuditSchedule\index.js"
with open(filepath, 'r', encoding='utf-8') as f:
    content = f.read()

# Add Departments logic to the Info Box
new_dept_rows = """              {modalCell?.departments && modalCell.departments.length > 0 && (
                <div style={st.modalInfoRow}>
                  <span style={{ fontSize: 13, color: "#6b7280", minWidth: 100, fontWeight: 500 }}>Departments</span>
                   <div style={{ display: "flex", flexWrap: "wrap", gap: 6, flex: 1 }}>
                    {modalCell.departments.map(d => (
                      <span key={d} style={{ background: "#eff6ff", color: "#1e40af", padding: "3px 10px", borderRadius: 6, fontSize: 11, fontWeight: 700, border: "1px solid #bfdbfe" }}>{d}</span>
                    ))}
                  </div>
                </div>
              )}"""

if "{modalCell?.propStart && (" in content:
    content = content.replace("{modalCell?.propStart && (", new_dept_rows + "\n\n              {modalCell?.propStart && (")

with open(filepath, 'w', encoding='utf-8') as f:
    f.write(content)

print("Audit Details popup updated with Departments.")
