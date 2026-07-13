import os

filepath = r"c:\Users\Vimala\Desktop\qmap_app\frontend\src\pages\AuditSchedule\index.js"
with open(filepath, 'r', encoding='utf-8') as f:
    content = f.read()

# I will insert the Departments row right after the Auditor(s) row in the Info Box

dept_display_code = """              {modalCell?.departments && modalCell.departments.length > 0 && (
                <div style={st.modalInfoRow}>
                  <span style={{ fontSize: 13, color: "#6b7280", minWidth: 100, fontWeight: 500 }}>Departments</span>
                   <div style={{ display: "flex", flexWrap: "wrap", gap: 6, flex: 1 }}>
                    {modalCell.departments.map(d => (
                      <span key={d} style={{ background: "#eff6ff", color: "#1e40af", padding: "3px 10px", borderRadius: 6, fontSize: 11, fontWeight: 700, border: "1px solid #bfdbfe" }}>{d}</span>
                    ))}
                  </div>
                </div>
              )}"""

if "{modalCell?.departments" not in content:
    # Find the proposed dates start and insert before it
    anchor = "{modalCell?.propStart && ("
    if anchor in content:
        content = content.replace(anchor, dept_display_code + "\n\n              " + anchor)

with open(filepath, 'w', encoding='utf-8') as f:
    f.write(content)

print("Departments display restored in Audit Details info box.")
