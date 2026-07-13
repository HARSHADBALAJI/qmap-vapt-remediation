import os
import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'qmap_backend.settings')
django.setup()

from context_audit.models import AuditPlan, AuditSlot, AuditReportMeta

print("Wiping all Audit data...")
AuditReportMeta.objects.all().delete()
AuditSlot.objects.all().delete()
AuditPlan.objects.all().delete()
print("Success: All audit plans, slots, and reports have been deleted.")
