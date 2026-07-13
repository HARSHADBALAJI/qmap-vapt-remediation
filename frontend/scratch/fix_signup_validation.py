import os

filepath = r"c:\Users\Vimala\Desktop\qmap_app\frontend\src\pages\Auth\AuthPages.js"
with open(filepath, 'r', encoding='utf-8') as f:
    content = f.read()

# Add "Project Level" as an option in the department selector for Registration
old_dept_loop = """                    <option value="">Select Department</option>
                    {projectDepartments.map(d => (
                      <option key={d} value={d}>{d}</option>
                    ))}"""

new_dept_loop = """                    <option value="">Select Department</option>
                    <option value="Project Level">Project Level (Entire Project)</option>
                    {projectDepartments.map(d => (
                      <option key={d} value={d}>{d}</option>
                    ))}"""

if old_dept_loop in content:
    content = content.replace(old_dept_loop, new_dept_loop)

# Also update the Login Page's department selector for consistency
if "Project Level" not in content:
     # (The same block appears in LoginPage around line 385)
     content = content.replace('                    <option value="">Select Department</option>', '                    <option value="">Select Department</option>\n                    <option value="Project Level">Project Level (Entire Project)</option>', 1)

with open(filepath, 'w', encoding='utf-8') as f:
    f.write(content)

print("Sign-Up page updated with 'Project Level' option.")
