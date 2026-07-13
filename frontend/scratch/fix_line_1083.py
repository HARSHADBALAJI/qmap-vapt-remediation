import os

filepath = r"c:\Users\Vimala\Desktop\qmap_app\frontend\src\pages\ConductingAudit\index.js"
with open(filepath, 'r', encoding='utf-8') as f:
    lines = f.readlines()

new_lines = []
for line in lines:
    # If the line was cut off
    if 'onClick={() => setStep(2)}' in line and not line.strip().endswith('>'):
        new_lines.append(line.replace('onClick={() => setStep(2)}', 'onClick={() => setStep(2)}>← Back</button>\n'))
    else:
        new_lines.append(line)

with open(filepath, 'w', encoding='utf-8') as f:
    f.writelines(new_lines)

print("Syntax error at line 1083 fixed.")
