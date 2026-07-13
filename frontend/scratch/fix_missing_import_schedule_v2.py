import os

filepath = r"c:\Users\Vimala\Desktop\qmap_app\frontend\src\pages\AuditSchedule\index.js"
with open(filepath, 'r', encoding='utf-8') as f:
    lines = f.readlines()

new_lines = []
for line in lines:
    if 'from "../../data/masterData"' in line and 'projectDepartments' not in line:
        new_lines.append('import { hqFunctions as MASTER_HQ, projectDepartments } from "../../data/masterData";\n')
    elif "from '../../data/masterData'" in line and 'projectDepartments' not in line:
        new_lines.append("import { hqFunctions as MASTER_HQ, projectDepartments } from '../../data/masterData';\n")
    else:
        new_lines.append(line)

with open(filepath, 'w', encoding='utf-8') as f:
    f.writelines(new_lines)

print("Import definitively fixed.")
