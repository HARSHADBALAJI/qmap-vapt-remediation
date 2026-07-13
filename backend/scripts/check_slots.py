import os
import django
import sys

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'qmap_backend.settings')
django.setup()

from context_audit.models import AuditSlot

print(f"{'Unit':<15} | {'Month':<10} | {'Status':<20} | {'Auditor':<15}")
print("-" * 65)

for slot in AuditSlot.objects.all():
    print(f"{slot.unit_name:<15} | {slot.month:<10} | {str(slot.status):<20} | {str(slot.auditor):<15}")
