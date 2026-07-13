import os
import sys
import django

# Add backend to sys path
sys.path.append(os.path.join(os.getcwd(), 'backend'))

# Setup Django environment
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'qmap_backend.settings')
django.setup()

from context_audit.models import AuditPlan, AuditSlot

def clear_all_plans():
    try:
        plans_count = AuditPlan.objects.all().count()
        slots_count = AuditSlot.objects.all().count()
        
        print(f"Deleting {plans_count} AuditPlans and {slots_count} AuditSlots...")
        
        AuditPlan.objects.all().delete()
        AuditSlot.objects.all().delete()
        
        print("Successfully cleared all plans and slots.")
    except Exception as e:
        print(f"Error: {e}")

if __name__ == "__main__":
    clear_all_plans()
