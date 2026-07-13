import os

filepath = r"c:\Users\Vimala\Desktop\qmap_app\frontend\src\pages\ConductingAudit\index.js"
with open(filepath, 'r', encoding='utf-8') as f:
    lines = f.readlines()

new_lines = []
skip_until = None

for i, line in enumerate(lines):
    if "onClick={() => null && {" in line:
        # Replace the start of the block and find the end
        new_lines.append(line.replace("onClick={() => null && {", "onClick={() => null} // Fixed read-only logic\n"))
        # We need to skip the rest of the original object/function body until we find the closing }}
        skip_until = "}}"
        continue
    
    if skip_until and skip_until in line:
        skip_until = None
        continue
    
    if not skip_until:
        new_lines.append(line)

with open(filepath, 'w', encoding='utf-8') as f:
    f.writelines(new_lines)

print("Comprehensive syntax repair completed.")
