import os

filepath = r"c:\Users\Vimala\Desktop\qmap_app\frontend\src\pages\ConductingAudit\index.js"
with open(filepath, 'r', encoding='utf-8') as f:
    content = f.read()

# Fix the Checklist button step number (it was incorrectly set to Step 1)
checklist_btn_fixed = """type="button" onClick={() => {
                   const s = selectedAudit?.status;
                   if (['under_review', 'auditor_review', 'auditee_reply', 'final_review', 'closed'].includes(s)) {
                      alert(" Audit is in an advanced state. Audit Execution checklist is locked.");
                   } else {
                      setStep(2);
                   }
                }}"""

# We look for the SECOND occurrence of the onClick logic in Step 0.5
# Or just replace the one that follows the Audit Execution label
pattern = 'h4 style={{ margin: \"0 0 4px\", fontSize: 18, color: isOpeningSubmitted ? \"#1e3a8a\" : \"#94a3b8\", fontWeight: 800 }}>Audit Execution & Preview'
# Wait, I'll just search for the specific lines I see in view_file
target_to_replace = """type="button" onClick={() => {
                   const s = selectedAudit?.status;
                   if (['under_review', 'auditor_review', 'auditee_reply', 'final_review', 'closed'].includes(s)) {
                      alert(" Audit is in an advanced state. Opening Meeting is now read-only and cannot be altered.");
                   } else {
                      setStep(1);
                   }
                }}

                disabled={!isOpeningSubmitted}"""

new_replacement = """type="button" onClick={() => {
                   const s = selectedAudit?.status;
                   if (['under_review', 'auditor_review', 'auditee_reply', 'final_review', 'closed'].includes(s)) {
                      alert(" Audit is in an advanced state. Audit Execution checklist is locked.");
                   } else {
                      setStep(2);
                   }
                }}

                disabled={!isOpeningSubmitted}"""

if target_to_replace in content:
    content = content.replace(target_to_replace, new_replacement)

with open(filepath, 'w', encoding='utf-8') as f:
    f.write(content)

print("Checklist step number corrected.")
