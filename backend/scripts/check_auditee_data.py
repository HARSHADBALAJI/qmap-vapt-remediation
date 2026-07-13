"""
Check auditee-related data in the system.
"""
import django, os
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'qmap_backend.settings')
django.setup()

from django.contrib.auth.models import User
from accounts.models import UserProfile
from context_audit.models import AuditSlot

print("=== USERS WITH ROLE AUDITEE ===")
for p in UserProfile.objects.filter(role__iexact='auditee'):
    print(f"  {p.user.email} -> {p.full_name} ({p.unit_name})")

print()
print("=== ALL USER ROLES ===")
for p in UserProfile.objects.all():
    print(f"  {p.user.email} -> role={p.role}, unit={p.unit_name}")

print()
print("=== SLOTS WITH AUDITEE-RELEVANT STATUS ===")
for s in AuditSlot.objects.filter(status__in=['waiting_for_auditee','responded_by_auditee','auditee_reply','not_sent','closed']):
    ed = s.execution_data or {}
    print(f"  Slot {s.id}: {s.unit_name} / {s.month} {s.year} / status={s.status}")
    print(f"    sentToAuditeeModule5={ed.get('sentToAuditeeModule5', False)}")
    print(f"    sentToAuditee={ed.get('sentToAuditee', False)}")
    print(f"    auditor={s.auditor}")

print()
print("=== ALL SLOTS ===")
for s in AuditSlot.objects.all().order_by('id'):
    print(f"  Slot {s.id}: {s.unit_name} / {s.month} {s.year} / status={s.status} / type={s.audit_type}")
