import os

filepath = r"c:\Users\Vimala\Desktop\qmap_app\frontend\src\pages\AuditSchedule\index.js"
with open(filepath, 'r', encoding='utf-8') as f:
    content = f.read()

# Define isPMViewOnly at the top level of the component so it's available in the JSX return
if "const isPMViewOnly =" not in content or "const isPMViewOnly = localStorage.getItem(\"userRole\") === \"Project Manager (HQ Project)\";" not in content[:1000]:
    content = content.replace("const role = getUserRole();", "const role = getUserRole();\n  const isPMViewOnly = localStorage.getItem(\"userRole\") === \"Project Manager (HQ Project)\";")

# Remove the redundant/local definitions inside handleCellClick to avoid confusion
content = content.replace("\n    const isPMViewOnly = localStorage.getItem(\"userRole\") === \"Project Manager (HQ Project)\";", "")

with open(filepath, 'w', encoding='utf-8') as f:
    f.write(content)

print("isPMViewOnly moved to component top-level.")
