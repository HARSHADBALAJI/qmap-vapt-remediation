import os
import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'qmap_backend.settings')
django.setup()

from django.contrib.auth.models import User
from context_audit.models import AuditPlan, AuditSlot, AuditFinding, AuditReportMeta, BusinessUnit, UserContextProfile

print("Starting TOTAL WIPE of the database...")

# 1. Delete all Audit related data
print("Deleting Findings...")
AuditFinding.objects.all().delete()
print("Deleting Report Meta...")
AuditReportMeta.objects.all().delete()
print("Deleting Slots...")
AuditSlot.objects.all().delete()
print("Deleting Plans...")
AuditPlan.objects.all().delete()

# 2. Delete all User related data
print("Deleting User Context Profiles...")
UserContextProfile.objects.all().delete()
print("Deleting Business Units...")
BusinessUnit.objects.all().delete()

# 3. Delete ALL User accounts
print("Deleting ALL User accounts (including admins)...")
User.objects.all().delete()

print("\nSUCCESS: The database is now 100% empty.")
print("You can now begin your fresh workflow recording.")
