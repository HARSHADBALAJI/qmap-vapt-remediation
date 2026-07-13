import os

filepath = r"c:\Users\Vimala\Desktop\qmap_app\frontend\src\pages\AuditSchedule\index.js"
with open(filepath, 'r', encoding='utf-8') as f:
    content = f.read()

# Restore HQ Projects to use flat renderRow instead of renderProjectAccordion
# This ensures the site names (HSR C6, etc) appear as standard rows in the HQ view.

old_hq_loop = "{hqProjectsFlat.filter(p => !activeHQ.includes(p)).map((proj, i) => renderProjectAccordion(proj, i))}"
new_hq_loop = "{filteredRows.filter(r => hqProjectsFlat.includes(r) && !activeHQ.includes(r)).map((row, i) => renderRow(row, i))}"

if old_hq_loop in content:
    content = content.replace(old_hq_loop, new_hq_loop)

with open(filepath, 'w', encoding='utf-8') as f:
    f.write(content)

print("HQ Projects restored to flat row rendering for visibility.")
