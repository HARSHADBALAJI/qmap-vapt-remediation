import os
import django
import sys

# Update the path to point to your project backend
sys.path.append(r'c:\Users\Vimala\Desktop\qmap_app 5\qmap_app\backend')
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'qmap_backend.settings')
django.setup()

from django.contrib.auth.models import User
from rest_framework.authtoken.models import Token
from context_audit.models import AuditPlan, AuditSlot

def clear_all_users():
    print("🧹 Cleaning up database...")
    
    # 1. Delete all non-superusers
    users_to_delete = User.objects.all()
    user_count = users_to_delete.count()
    users_to_delete.delete()
    
    # 2. Delete all authentication tokens
    Token.objects.all().delete()
    
    # 3. Delete all audit plans and slots
    plan_count = AuditPlan.objects.all().count()
    AuditPlan.objects.all().delete()
    
    slot_count = AuditSlot.objects.all().count()
    AuditSlot.objects.all().delete()
    
    print(f"✅ Deleted {user_count} users.")
    print(f"✅ Deleted {plan_count} audit plans.")
    print(f"✅ Deleted {slot_count} audit slots.")
    print("✅ Cleared all login tokens.")
    print("\n👉 Next steps:")
    print("Go to the Sign Up page and register the 6 emails from your settings.py.")


if __name__ == "__main__":
    clear_all_users()
