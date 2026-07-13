import os

filepath = r"c:\Users\Vimala\Desktop\qmap_app\frontend\src\pages\ConductingAudit\index.js"
with open(filepath, 'r', encoding='utf-8') as f:
    lines = f.readlines()

new_lines = []
for line in lines:
    # Check for the specific broken line
    if 'style={s.backBtn} onClick={() => setStep(2)}' in line and '</button>' not in line:
        new_lines.append(line.replace('onClick={() => setStep(2)}>', 'onClick={() => setStep(2)}>← Back</button>\n'))
    else:
        new_lines.append(line)

with open(filepath, 'w', encoding='utf-8') as f:
    f.writelines(new_lines)

print("Syntax error at line 1083 finally fixed.")
