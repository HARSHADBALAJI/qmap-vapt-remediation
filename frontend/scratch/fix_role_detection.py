import os

def fix_role_helper(filepath):
    with open(filepath, 'r', encoding='utf-8') as f:
        content = f.read()
    
    # Old logic: if (rawRole === \"Auditor\") return \"auditor\";
    # New logic: if (rawRole.includes(\"Auditor\")) return \"auditor\";
    
    old_line = 'if (rawRole === \"Auditor\") return \"auditor\";'
    new_line = 'if (rawRole.includes(\"Auditor\")) return \"auditor\";'
    
    if old_line in content:
        content = content.replace(old_line, new_line)
        with open(filepath, 'w', encoding='utf-8') as f:
            f.write(content)
        print(f"Fixed role logic in {os.path.basename(filepath)}")
    else:
        print(f"Role logic already updated or not found in {os.path.basename(filepath)}")

# List of files to fix
files = [
    r"c:\Users\Vimala\Desktop\qmap_app\frontend\src\pages\AuditSchedule\index.js",
    r"c:\Users\Vimala\Desktop\qmap_app\frontend\src\pages\ConductingAudit\index.js"
]

for f in files:
    fix_role_helper(f)
