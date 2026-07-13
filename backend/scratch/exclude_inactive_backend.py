import os

filepath = r"c:\Users\Vimala\Desktop\qmap_app\backend\context_audit\views.py"
with open(filepath, 'r', encoding='utf-8') as f:
    content = f.read()

# Update AuditSlotViewSet to exclude is_active=False records by default.
old_qs = "qs = AuditSlot.objects.all().select_related('business_unit')"
new_qs = "qs = AuditSlot.objects.filter(is_active=True).select_related('business_unit')"

if old_qs in content:
    content = content.replace(old_qs, new_qs)

with open(filepath, 'w', encoding='utf-8') as f:
    f.write(content)

print("Backend AuditSlot filtering updated to ignore inactive records.")
