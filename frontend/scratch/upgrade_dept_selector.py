import os

filepath = r"c:\Users\Vimala\Desktop\qmap_app\frontend\src\pages\AuditSchedule\index.js"
with open(filepath, 'r', encoding='utf-8') as f:
    content = f.read()

# Replace the native <select> block with a beautiful react-select component
# Specifically targeting lines 1634-1641 in the recent view_file output

old_select_block = """                        <select 
                          multiple
                          value={auditorDepts}
                          onChange={(e) => setAuditorDepts(Array.from(e.target.selectedOptions, option => option.value))}
                          style={{ width: "100%", padding: 10, borderRadius: 8, border: "1px solid #cbd5e1", marginTop: 10, minHeight: 120 }}
                        >
                          {projectDepartments.map(d => <option key={d} value={d}>{d}</option>)}
                        </select>
                        <p style={{ fontSize: 11, color: "#64748b", marginTop: 6 }}>Hold Ctrl (Cmd) to select multiple departments.</p>"""

new_select_block = """                        <Select
                          isMulti
                          options={projectDepartments.map(d => ({ value: d, label: d }))}
                          value={auditorDepts.map(d => ({ value: d, label: d }))}
                          onChange={(selected) => setAuditorDepts(selected ? selected.map(s => s.value) : [])}
                          placeholder="Search and select departments..."
                          styles={{
                            control: (base) => ({
                              ...base,
                              marginTop: 10,
                              borderRadius: 8,
                              borderColor: '#cbd5e1',
                              boxShadow: 'none',
                              '&:hover': { borderColor: '#1e3a8a' }
                            }),
                            multiValue: (base) => ({
                              ...base,
                              background: '#eff6ff',
                              borderRadius: 4,
                              border: '1px solid #bfdbfe'
                            }),
                            multiValueLabel: (base) => ({
                              ...base,
                              color: '#1e40af',
                              fontWeight: 700,
                              fontSize: 12
                            })
                          }}
                        />"""

if old_select_block in content:
    content = content.replace(old_select_block, new_select_block)
else:
    # Use re.sub for safety if spacing changed
    import re
    content = re.sub(r'<select\s+multiple[\s\S]*?</select>\s*<p[\s\S]*?</p>', new_select_block, content)

with open(filepath, 'w', encoding='utf-8') as f:
    f.write(content)

print("Department selector upgraded to searchable react-select dropdown.")
