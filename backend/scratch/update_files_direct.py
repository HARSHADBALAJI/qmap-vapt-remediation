import os

# 1. Update models.py to include 'departments' field in AuditSlot
filepath = r"c:\Users\Vimala\Desktop\qmap_app\backend\context_audit\models.py"
with open(filepath, 'r', encoding='utf-8') as f:
    lines = f.readlines()

new_lines = []
exists = False
for line in lines:
    if 'departments = models.JSONField' in line:
        exists = True
    new_lines.append(line)
    if 'agenda = models.JSONField(default=list, blank=True)' in line and not exists:
        new_lines.append('    departments = models.JSONField(default=list, blank=True)\n')

if not exists:
    with open(filepath, 'w', encoding='utf-8') as f:
        f.writelines(new_lines)

# 2. Update serializers.py to stop excluding agenda/history in ListSerializer
s_path = r"c:\Users\Vimala\Desktop\qmap_app\backend\context_audit\serializers.py"
with open(s_path, 'r', encoding='utf-8') as f:
    s_content = f.read()

s_content = s_content.replace(
    "exclude = ('execution_data', 'history', 'agenda')",
    "exclude = ('execution_data',)" # Keep execution_data heavy, but allow others
)

with open(s_path, 'w', encoding='utf-8') as f:
    f.write(s_content)

print("Backend Models and Serializers file edits completed successfully.")
