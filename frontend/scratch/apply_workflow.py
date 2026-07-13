import os

frontend_path = r"c:\Users\Vimala\Desktop\qmap_app\frontend\src\pages\ConductingAudit\index.js"
with open(frontend_path, 'r', encoding='utf-8') as f:
    content = f.read()

# 1. Update isAuditee definition to include HOD and Coordinator
old_auditee_logic = "const isAuditee = (role === 'Auditee' || role === 'Unit Coordinator') && safeSlotUnit === safeUserUnit;"
new_auditee_logic = "const isAuditee = (role === 'Auditee' || role === 'Unit Coordinator' || role === 'HOD' || role === 'QMS Coordinator (HQ)') && safeSlotUnit === safeUserUnit;"
content = content.replace(old_auditee_logic, new_auditee_logic)

# 2. Update Step 6 call to pass isReadOnly
old_step6_render = """            <AuditeeResponse
              responses={auditeeResponses}
              onSubmit={submitAuditeeResponse}
              onBack={() => setStep(0)}
              report={report}
              auditSlot={selectedAudit}
              isReadOnly={false}
            />"""

new_step6_render = """            <AuditeeResponse
              responses={auditeeResponses}
              onSubmit={submitAuditeeResponse}
              onBack={() => setStep(0)}
              report={report}
              auditSlot={selectedAudit}
              isReadOnly={role === 'QMS Coordinator (HQ)'}
            />"""

content = content.replace(old_step6_render, new_step6_render)

with open(frontend_path, 'w', encoding='utf-8') as f:
    f.write(content)

# 3. Update AssignAuditor.js filtering
assign_path = r"c:\Users\Vimala\Desktop\qmap_app\frontend\src\pages\AuditPlan\AssignAuditor.js"
with open(assign_path, 'r', encoding='utf-8') as f:
    acontent = f.read()

# Add imports
if 'roleMapping' not in acontent:
    acontent = acontent.replace("import API from '../../api/axios';", "import API from '../../api/axios';\nimport { ROLE_GROUPS } from '../../data/roleMapping';\nimport { hqFunctions } from '../../data/masterData';")

# Update auditor filtering in the Modal
old_filter = ".filter(a => a.unit_name !== modal.unit) "
new_filter = """.filter(a => {
                  const isHQRow = hqFunctions.includes(modal.unit);
                  const hqEmails = ROLE_GROUPS.HQ_AUDITORS.map(e => e.toLowerCase());
                  const email = (a.user_email || a.email || "").toLowerCase();
                  if (isHQRow) return hqEmails.includes(email);
                  return a.unit_name !== modal.unit;
                }) """

acontent = acontent.replace(old_filter, new_filter)

with open(assign_path, 'w', encoding='utf-8') as f:
    f.write(acontent)

print("Workflow logic successfully updated.")
