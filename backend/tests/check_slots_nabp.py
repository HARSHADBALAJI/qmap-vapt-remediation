import os
import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'qmap_backend.settings')
django.setup()

from context_audit.models import AuditSlot

print("Listing all AuditSlots for unit_name LIKE 'NABP%':")
slots = AuditSlot.objects.filter(unit_name__startswith='NABP')
for s in slots:
    print(f"ID: {s.id} | Unit: '{s.unit_name}' | Month: '{s.month}' | Year: '{s.year}' | Type: '{s.audit_type}'")
