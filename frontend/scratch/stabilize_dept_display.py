import os

filepath = r"c:\Users\Vimala\Desktop\qmap_app\frontend\src\pages\AuditSchedule\index.js"
with open(filepath, 'r', encoding='utf-8') as f:
    content = f.read()

# Make the detection of Projects more robust so Departments show correctly.
# We'll use the hqFunctions list to know what is a "Function" and everything else as a project.

# First, let's ensure the Dept row is placed higher up and is always visible for Projects.
old_dept_block = """              {/* Universal Department Display for Projects */}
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

new_dept_block = """              {/* Universal Department Display for Projects (Anything not in MASTER_HQ) */}
               {(!MASTER_HQ.some(f => f.name === modal.row || f === modal.row)) && (
                <div style={{...st.modalInfoRow, borderTop: "1px dashed #dbeafe", paddingTop: 12, marginTop: 4}}>
                  <span style={{ fontSize: 13, color: "#6b7280", minWidth: 100, fontWeight: 500 }}>Departments</span>
                   <div style={{ display: "flex", flexWrap: "wrap", gap: 6, flex: 1 }}>
                    {modalCell?.departments && modalCell.departments.length > 0 ? (
                      modalCell.departments.map(d => (
                        <span key={d} style={{ background: "#eff6ff", color: "#1e40af", padding: "4px 12px", borderRadius: 8, fontSize: 11, fontWeight: 800, border: "1px solid #bfdbfe", textTransform: "uppercase" }}>{d}</span>
                      ))
                    ) : (
                      <span style={{ color: "#94a3b8", fontSize: 13, fontStyle: "italic" }}>No departments selected yet</span>
                    )}
                  </div>
                </div>
              )}"""

if old_dept_block in content:
    content = content.replace(old_dept_block, new_dept_block)
else:
    # If it was somewhere else, I'll insert it after the Month/Year row.
    anchor = "Month / Year</span>"
    if anchor in content:
        # Find the end of that div and insert
        idx = content.find(anchor)
        end_idx = content.find("</div>", idx) + 6
        content = content[:end_idx] + "\n\n" + new_dept_block + content[end_idx:]

with open(filepath, 'w', encoding='utf-8') as f:
    f.write(content)

print("Universal Project-Department display improved and stabilized.")
