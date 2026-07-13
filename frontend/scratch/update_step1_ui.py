import os

filepath = r"c:\Users\Vimala\Desktop\qmap_app\frontend\src\pages\ConductingAudit\index.js"
with open(filepath, 'r', encoding='utf-8') as f:
    content = f.read()

# 1. Detection Helpers
# Add detection for HQ Project in the main component scope if not already present
detect_logic = """  const isHQAudit = selectedAudit ? !(selectedAudit.unit_name || "").includes(' — ') : false;
  const isHQProjectInternal = selectedAudit && isHQAudit && !hqFunctions.includes(selectedAudit.unit_name);"""

if 'const isHQProjectInternal' not in content:
    content = content.replace("const [searchQuery, setSearchQuery] = useState(\"\");", "const [searchQuery, setSearchQuery] = useState(\"\");\n" + detect_logic)

# 2. Inject Department Selector in Step 1
# Locate the Department input field
target_field = """                  <div style={s.field}>
                    <label style={s.label}>Department / Project <span style={s.req}>*</span></label>
                    <input style={s.input} type="text" placeholder="Enter department"
                      value={opening.department}
                      onChange={e => setOpening(p => ({ ...p, department: e.target.value }))} required />
                  </div>"""

# New Multi-select block
dept_selector_ui = """                  <div style={s.field}>
                    <label style={s.label}>Department / Project <span style={s.req}>*</span></label>
                    <input style={s.input} type="text" placeholder="Enter department"
                      value={opening.department}
                      onChange={e => setOpening(p => ({ ...p, department: e.target.value }))} required />
                  </div>
                  {isHQProjectInternal && (
                    <div style={{ ...s.field, gridColumn: "1 / -1" }}>
                        <label style={s.label}>Select Specific Departments in Scope <span style={s.req}>*</span></label>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 8, padding: 12, background: "#f1f5f9", borderRadius: 8 }}>
                           {projectDepartments.map(d => {
                              const isSel = (opening.selectedDepts || []).includes(d);
                              return (
                                <button 
                                  key={d} type="button"
                                  onClick={() => {
                                      const current = opening.selectedDepts || [];
                                      const next = current.includes(d) ? current.filter(x => x !== d) : [...current, d];
                                      setOpening(p => ({ ...p, selectedDepts: next }));
                                  }}
                                  style={{
                                      padding: "6px 12px", borderRadius: 6, fontSize: 11, fontWeight: 700, cursor: "pointer",
                                      background: isSel ? "#1e40af" : "#fff", color: isSel ? "#fff" : "#475569",
                                      border: isSel ? "1px solid #1e40af" : "1px solid #e2e8f0", transition: "all 0.2s"
                                  }}
                                >{d}</button>
                              );
                           })}
                        </div>
                        {(!opening.selectedDepts || opening.selectedDepts.length === 0) && <span style={{ color: "#ef4444", fontSize: 10 }}>Please select at least one department for HQ Project Audit scope.</span>}
                    </div>
                  )}"""

content = content.replace(target_field, dept_selector_ui)

with open(filepath, 'w', encoding='utf-8') as f:
    f.write(content)

print("Step 1 UI for HQ Project Audits successfully updated.")
