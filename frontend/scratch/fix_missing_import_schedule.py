import os

filepath = r"c:\Users\Vimala\Desktop\qmap_app\frontend\src\pages\AuditSchedule\index.js"
with open(filepath, 'r', encoding='utf-8') as f:
    content = f.read()

# Add projectDepartments to the masterData import if it's missing
if 'projectDepartments' not in content[:1000]: # Check only near the top
    content = content.replace( \
        "import { hqFunctions as MASTER_HQ } from '../../data/masterData';", \
        "import { hqFunctions as MASTER_HQ, projectDepartments } from '../../data/masterData';")

with open(filepath, 'w', encoding='utf-8') as f:
    f.write(content)

print("Missing import 'projectDepartments' added to Audit Schedule.")
