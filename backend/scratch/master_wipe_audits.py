import os
import sys
import django

# Add the backend directory to sys.path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# Set up Django environment
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'qmap_backend.settings')
django.setup()

from context_audit.models import AuditPlan, AuditSlot, AuditReportMeta

def wipe_all_audits():
    print("Initiating total audit system wipe...")
    
    # 1. Delete Reports
    try:
        report_count = AuditReportMeta.objects.all().count()
        AuditReportMeta.objects.all().delete()
        print(f"Purged {report_count} Audit Reports.")
    except Exception as e:
        print(f"No reports found or error: {e}")
    
    # 2. Delete Slots (Assignments and Executions)
    try:
        slot_count = AuditSlot.objects.all().count()
        AuditSlot.objects.all().delete()
        print(f"Purged {slot_count} Audit Slots/Assignments.")
    except Exception as e:
        print(f"No slots found or error: {e}")
    
    # 3. Delete Master Plans
    try:
        plan_count = AuditPlan.objects.all().count()
        AuditPlan.objects.all().delete()
        print(f"Purged {plan_count} Master Audit Plans.")
    except Exception as e:
        print(f"No plans found or error: {e}")
    
    print("\nSYSTEM WIPE COMPLETE. Global Audit Schedule is now empty.")

if __name__ == "__main__":
    wipe_all_audits()
