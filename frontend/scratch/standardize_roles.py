import os

filepath = r"c:\Users\Vimala\Desktop\qmap_app\frontend\src\pages\ConductingAudit\index.js"
with open(filepath, 'r', encoding='utf-8') as f:
    content = f.read()

# Add the helper at the top
helper_code = """
const getUserRole = () => {
  const rawRole = localStorage.getItem("userRole") || "Auditee";
  if (rawRole.includes("QA Manager")) return "qa_manager";
  if (rawRole.includes("Auditor")) return "auditor";
  return "auditee";
};
"""

if 'const getUserRole = () =>' not in content:
    # Insert before the component
    content = content.replace('export default function ConductingAudit() {', helper_code + '\nexport default function ConductingAudit() {')

# Update the role assignment inside the component
old_role_assign = 'const role = localStorage.getItem(\"userRole\");'
new_role_assign = 'const role = getUserRole(); // Standardized role logic'

if old_role_assign in content:
    content = content.replace(old_role_assign, new_role_assign)

# Update some specific checks that were hardcoded to exact string 'Auditor'
content = content.replace('role === \"Auditor\"', 'role === \"auditor\"')
content = content.replace('safeRole !== \"Auditor\"', 'role !== \"auditor\"')

with open(filepath, 'w', encoding='utf-8') as f:
    f.write(content)

print("Standardized role logic in Conducting Audit.")
