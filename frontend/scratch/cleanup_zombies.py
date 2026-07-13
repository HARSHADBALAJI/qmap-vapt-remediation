import os

filepath = r"c:\Users\Vimala\Desktop\qmap_app\frontend\src\pages\ConductingAudit\index.js"
with open(filepath, 'r', encoding='utf-8') as f:
    lines = f.readlines()

new_lines = []
skip_next = 0
for i, line in enumerate(lines):
    if skip_next > 0:
        skip_next -= 1
        continue
        
    # Detect the fragmented block
    if '← Back' in line and i + 1 < len(lines) and '</button>' in lines[i+1]:
        # This is a broken fragment with no opening tag. Skip it.
        skip_next = 1
        continue
    
    new_lines.append(line)

with open(filepath, 'w', encoding='utf-8') as f:
    f.writelines(new_lines)

print("Zombie fragment at line 1318 removed.")
