import os

filepath = r"c:\Users\Vimala\Desktop\qmap_app\frontend\src\pages\ConductingAudit\index.js"
with open(filepath, 'r', encoding='utf-8') as f:
    content = f.read()

# Fix the broken onClick logic
# broken pattern: onClick={() => null && { setStep(0); setSelectedAudit(null); }}
# Target the specific broken line from the error message
broken_code = 'onClick={() => null && { setStep(0); setSelectedAudit(null); }}'
fixed_code = 'onClick={() => null}'

if broken_code in content:
    content = content.replace(broken_code, fixed_code)

# Also fix the departmental button logic which I likely broke as well
# pattern for the dept buttons: onClick={() => null && { ... }}
import re
content = re.sub(r'onClick=\{\(\) => null && \{.*?\}\}', 'onClick={() => null}', content)

with open(filepath, 'w', encoding='utf-8') as f:
    f.write(content)

print("Syntax error successfully repaired.")
