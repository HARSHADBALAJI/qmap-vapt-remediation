import os

filepath = r"c:\Users\Vimala\Desktop\qmap_app\frontend\src\pages\Auth\AuthPages.js"
with open(filepath, 'r', encoding='utf-8') as f:
    lines = f.readlines()

new_lines = []
skip_until = -1

for i, line in enumerate(lines):
    if i <= skip_until:
        continue
        
    # Look for the role selection block
    if '<Select' in line and 'name="role"' in line:
        # Search backwards for the opening <InputWrapper>
        j = len(new_lines) - 1
        while j >= 0:
            if '<InputWrapper>' in new_lines[j]:
                new_lines = new_lines[:j]
                break
            j -= 1
            
        # Search forwards for the closing </InputWrapper>
        k = i
        while k < len(lines):
            if '</InputWrapper>' in lines[k]:
                skip_until = k
                break
            k += 1
        continue
            
    new_lines.append(line)

with open(filepath, 'w', encoding='utf-8') as f:
    f.writelines(new_lines)

print("UI Role Selector removed.")
