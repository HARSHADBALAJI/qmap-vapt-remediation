import os
import django
import sys

sys.path.append(r"c:\Users\Vimala\Desktop\qmap_app\backend")
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "qmap_backend.settings")
django.setup()

from context_audit.models import AuditSlot, AuditPlan

print("--- AUDIT PLANS ---")
for plan in AuditPlan.objects.all():
    print(f"Plan ID: {plan.id}, Type: {plan.audit_type}, HQ: {plan.hq_functions}, Proj: {plan.projects}, Dept: {plan.departments}, Months: {plan.audit_months}")

print("\n--- AUDIT SLOTS ---")
for slot in AuditSlot.objects.all():
    print(f"Slot ID: {slot.id}, Unit Name: '{slot.unit_name}', Month: '{slot.month}', Year: '{slot.year}', Type: '{slot.audit_type}', Status: '{slot.status}'")
