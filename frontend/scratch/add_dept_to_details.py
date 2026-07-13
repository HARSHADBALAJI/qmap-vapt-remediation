import os

filepath = r"c:\Users\Vimala\Desktop\qmap_app\frontend\src\pages\AuditSchedule\index.js"
with open(filepath, 'r', encoding='utf-8') as f:
    content = f.read()

# Locate the "Audit Details" info box (around line 1750 in recent view)
# We'll add the Departments row after Auditor(s)

old_info_rows = """                      <div style={{...st.modalInfoRow, border: \"none\"}}>
                         <span style={st.mik}> Proposed End</span>
                         <span style={{...st.miv, color: \"#1d4ed8\", fontWeight: 700}}>
                           {modalCell?.propEnd || modalCell?.newPropEnd || (modalCell?.status === 'assigned' ? \"Waiting for Auditor...\" : \"Not Set\")}
                         </span>
                      </div>"""

# I'll insert 'Departments' before the Dates for better flow
dept_row = """                      {modalCell?.departments && modalCell.departments.length > 0 && (
                        <div style={st.modalInfoRow}>
                           <span style={st.mik}>Departments</span>
                           <div style={{ ...st.miv, display: \"flex\", flexWrap: \"wrap\", gap: 4, marginTop: 4 }}>
                              {modalCell.departments.map(d => (
                                <span key={d} style={{ background: \"#eff6ff\", color: \"#1d4ed8\", padding: \"2px 8px\", borderRadius: 4, fontSize: 11, fontWeight: 700, border: \"1px solid #bfdbfe\" }}>{d}</span>
                              ))}
                           </div>
                        </div>
                      )}"""

# Search for the Auditor row to insert after it
if "Auditor(s)</span>" in content:
    import re
    # Find the end of the auditor info row </div>
    # pattern: <span style={st.mik}> ... Auditor(s)</span> ... </span>\s+</div>
    pattern = r'(<div style=\{st\.modalInfoRow\}>\s+<span style=\{st\.mik\}>.*?Auditor\(s\).*?</span>\s+<span style=\{st\.miv\}>.*?</span>\s+</div>)'
    content = re.sub(pattern, r'\1\n' + dept_row.replace('\"', '\\"'), content)

with open(filepath, 'w', encoding='utf-8') as f:
    f.write(content)

print("Audit Details view updated with Departments display.")
