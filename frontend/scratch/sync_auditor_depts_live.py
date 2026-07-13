import os

filepath = r"c:\Users\Vimala\Desktop\qmap_app\frontend\src\pages\AuditSchedule\index.js"
with open(filepath, 'r', encoding='utf-8') as f:
    content = f.read()

# 1. Update the universal info box to show local auditorDepts when in auditor_response mode
old_dept_logic = """                    {modalCell?.departments && modalCell.departments.length > 0 ? (
                      modalCell.departments.map(d => (
                        <span key={d} style={{ background: "#eff6ff", color: "#1e40af", padding: "4px 12px", borderRadius: 8, fontSize: 11, fontWeight: 800, border: "1px solid #bfdbfe", textTransform: "uppercase" }}>{d}</span>
                      ))
                    ) : (
                      <span style={{ color: "#94a3b8", fontSize: 13, fontStyle: "italic" }}>No departments selected yet</span>
                    )}"""

# We'll use a helper to determine which departments to show
new_dept_logic = """                    {(() => {
                      const displayDepts = (modal.mode === 'auditor_response' && auditorDepts.length > 0) 
                        ? auditorDepts 
                        : (modalCell?.departments || []);
                      
                      return displayDepts.length > 0 ? (
                        displayDepts.map(d => (
                          <span key={d} style={{ background: "#eff6ff", color: "#1e40af", padding: "4px 12px", borderRadius: 8, fontSize: 11, fontWeight: 800, border: "1px solid #bfdbfe", textTransform: "uppercase" }}>{d}</span>
                        ))
                      ) : (
                        <span style={{ color: "#94a3b8", fontSize: 13, fontStyle: "italic" }}>No departments selected yet</span>
                      );
                    })()}"""

if old_dept_logic in content:
    content = content.replace(old_dept_logic, new_dept_logic)

with open(filepath, 'w', encoding='utf-8') as f:
    f.write(content)

print("Modal info box updated to show live department selections for Auditors.")
