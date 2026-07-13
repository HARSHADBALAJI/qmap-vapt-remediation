import os

filepath = r"c:\Users\Vimala\Desktop\qmap_app\frontend\src\pages\ConductingAudit\index.js"
with open(filepath, 'r', encoding='utf-8') as f:
    content = f.read()

# 1. Add hqFunctions import to detect HQ Project vs HQ Function
if 'import { hqFunctions } from ' not in content:
    content = content.replace("import API from '../../api/axios';", "import API from '../../api/axios';\nimport { hqFunctions, projectDepartments } from '../../data/masterData';")

# 2. Update isReadOnly logic for HQ Project Audits in handleSelectAudit
old_step6_call = """            <AuditeeResponse
              responses={auditeeResponses}
              onSubmit={submitAuditeeResponse}
              onBack={() => setStep(0)}
              report={report}
              auditSlot={selectedAudit}
              isReadOnly={role === 'QMS Coordinator (HQ)'}
            />"""

# Refined dynamic ReadOnly logic
new_step6_call = """            <AuditeeResponse
              responses={auditeeResponses}
              onSubmit={submitAuditeeResponse}
              onBack={() => setStep(0)}
              report={report}
              auditSlot={selectedAudit}
              isReadOnly={(() => {
                const isHQAudit = selectedAudit.audit_type === 'hq';
                const isHQFunction = hqFunctions.includes(selectedAudit.unit_name);
                const isHQProject = isHQAudit && !isHQFunction;
                
                if (isHQProject) {
                   if (role === "Project Manager (HQ Project)") return true;
                   if (role === "QMS Coordinator (HQ Project)") return false;
                }
                if (isHQFunction) {
                   if (role === "QMS Coordinator (HQ)") return true; // Coord is viewer in Functions
                   if (role === "HOD") return false; // HOD is editor in Functions
                }
                return false; // Default
              })()}
            />"""

content = content.replace(old_step6_call, new_step6_call)

with open(filepath, 'w', encoding='utf-8') as f:
    f.write(content)

print("Workflow logic for HQ Project Audits successfully injected.")
