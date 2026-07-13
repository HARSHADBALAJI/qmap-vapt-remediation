import os

filepath = r"c:\Users\Vimala\Desktop\qmap_app\frontend\src\pages\ConductingAudit\index.js"
with open(filepath, 'r', encoding='utf-8') as f:
    lines = f.readlines()

# Check if imports already exist to avoid duplicates
content = "".join(lines)
imports_to_add = []

if "import API from '../../api/axios';" not in content:
    imports_to_add.append("import API from '../../api/axios';\n")
if "import { hqFunctions, projectDepartments } from '../../data/masterData';" not in content:
    imports_to_add.append("import { hqFunctions, projectDepartments } from '../../data/masterData';\n")
if "import { getRoleByEmail } from '../../data/roleMapping';" not in content:
    imports_to_add.append("import { getRoleByEmail } from '../../data/roleMapping';\n")

if imports_to_add:
    # Insert after the first few imports
    new_lines = lines[:7] + imports_to_add + lines[7:]
    with open(filepath, 'w', encoding='utf-8') as f:
        f.writelines(new_lines)
    print("Imports added successfully.")
else:
    print("Imports already present.")
