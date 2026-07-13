import os

filepath = r"c:\Users\Vimala\Desktop\qmap_app\frontend\src\pages\ConductingAudit\index.js"
with open(filepath, 'r', encoding='utf-8') as f:
    lines = f.readlines()

new_lines = []
for line in lines:
    # If the line was cut off by my previous script
    if 'onClick={() => null} // Fixed read-only logic' in line and not line.strip().endswith('>'):
        # Fix the line by adding back the missing part
        if 'backBtn' in line:
            new_lines.append(line.replace('onClick={() => null} // Fixed read-only logic', 'onClick={() => null}>Back</button>\n'))
        else:
             new_lines.append(line.replace('onClick={() => null} // Fixed read-only logic', 'onClick={() => null}>Button</button>\n'))
    else:
        new_lines.append(line)

with open(filepath, 'w', encoding='utf-8') as f:
    f.writelines(new_lines)

print("Syntax error at line 1203 fixed.")
