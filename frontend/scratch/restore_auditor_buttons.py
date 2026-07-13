import os

filepath = r"c:\Users\Vimala\Desktop\qmap_app\frontend\src\pages\ConductingAudit\index.js"
with open(filepath, 'r', encoding='utf-8') as f:
    content = f.read()

# 1. Restore the "Back to Audit List" button logic
content = content.replace(\
    'button style={s.backBtn} onClick={() => null}>← Back to Audit List</button>', \
    'button style={s.backBtn} onClick={() => { setStep(0); setSelectedAudit(null); }}>← Back to Audit List</button>')

# 2. Restore the Opening Meeting button logic
opening_btn_broken = 'type="button" onClick={() => null} // Fixed read-only logic'
opening_btn_restored = """type="button" onClick={() => {
                   const s = selectedAudit?.status;
                   if (['under_review', 'auditor_review', 'auditee_reply', 'final_review', 'closed'].includes(s)) {
                      alert(" Audit is in an advanced state. Opening Meeting is now read-only and cannot be altered.");
                   } else {
                      setStep(1);
                   }
                }}"""

content = content.replace(opening_btn_broken, opening_btn_restored)

# 3. Restore the Checklist button logic (further down)
checklist_btn_broken = 'type=\"button\" onClick={() => null} // Fixed read-only logic'
checklist_btn_restored = """type="button" onClick={() => {
                   const s = selectedAudit?.status;
                   if (['under_review', 'auditor_review', 'auditee_reply', 'final_review', 'closed'].includes(s)) {
                      alert(" Audit is in an advanced state. Audit Execution checklist is locked.");
                   } else {
                      setStep(2);
                   }
                }}"""

# Use a count because the "Fixed read-only logic" string might appear twice
if opening_btn_broken in content:
    content = content.replace(opening_btn_broken, checklist_btn_restored, 1)

with open(filepath, 'w', encoding='utf-8') as f:
    f.write(content)

print("Auditor buttons restored and syntax finalized.")
