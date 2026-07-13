import os

filepath = r"c:\Users\Vimala\Desktop\qmap_app\frontend\src\pages\AuditSchedule\index.js"
with open(filepath, 'r', encoding='utf-8') as f:
    content = f.read()

# The Info Box is usually at the start of the modal content.
# I'll search for the "Proposed Dates" row and insert BEFORE it.

old_proposed_dates = """                      <div style={{...st.modalInfoRow, border: \"none\"}}>
                         <span style={st.mik}> Proposed Dates</span>"""

new_rows = """                      {modalCell?.departments && modalCell.departments.length > 0 && (
                        <div style={st.modalInfoRow}>
                           <span style={st.mik}>Departments</span>
                           <div style={{ ...st.miv, display: \"flex\", flexWrap: \"wrap\", gap: 4, marginTop: 4 }}>
                              {modalCell.departments.map(d => (
                                <span key={d} style={{ background: \"#eff6ff\", color: \"#1d4ed8\", padding: \"2px 8px\", borderRadius: 4, fontSize: 11, fontWeight: 700, border: \"1px solid #bfdbfe\" }}>{d}</span>
                              ))}
                           </div>
                        </div>
                      )}
                      
                      <div style={{...st.modalInfoRow, border: \"none\"}}>
                         <span style={st.mik}> Proposed Dates</span>"""

if old_proposed_dates in content:
    content = content.replace(old_proposed_dates, new_rows)

with open(filepath, 'w', encoding='utf-8') as f:
    f.write(content)

print("Departments added to the primary Audit Details summary box.")
