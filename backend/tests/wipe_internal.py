import os
import django
import sys

# Ensure path is correct for environment
sys.path.append(r"c:\Users\Vimala\Desktop\qmap_app\backend")
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "qmap_backend.settings")
django.setup()

from context_audit.models import AuditSlot, AuditPlan, AuditFinding, AuditReportMeta

def wipe_internal_data():
    print("--- STARTING WIPE FOR INTERNAL AUDIT DATA ---")
    
    # 1. Delete Internal Audit Plans
    plans = AuditPlan.objects.filter(audit_type='internal')
    plans_count = plans.count()
    plans.delete()
    print(f"Deleted {plans_count} Internal Audit Plans.")
    
    # 2. Delete Internal Audit Slots (and related findings/meta via cascade)
    # Note: Findings and ReportMeta are linked to slots via cascade in models.py
    slots = AuditSlot.objects.filter(audit_type='internal')
    slots_count = slots.count()
    
    # Check related counts before deletion
    findings_count = AuditFinding.objects.filter(audit_slot__audit_type='internal').count()
    meta_count = AuditReportMeta.objects.filter(audit_slot__audit_type='internal').count()
    
    slots.delete()
    print(f"Deleted {slots_count} Internal Audit Slots.")
    print(f"Deleted {findings_count} associated findings.")
    print(f"Deleted {meta_count} associated report metadata records.")
    
    print("--- INTERNAL DATA WIPE COMPLETE ---")

if __name__ == "__main__":
    wipe_internal_data()
