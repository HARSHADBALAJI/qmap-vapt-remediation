import os
import django
import sys

sys.path.append(r'c:\Users\Vimala\Desktop\qmap_app 5\qmap_app\backend')
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'qmap_backend.settings')
django.setup()

from accounts.models import UserProfile

print("--- Detailed Profile Check ---")
all_p = UserProfile.objects.all()
for p in all_p:
    print(f"Email: [{p.user.email}], Role: [{p.role}], Name: [{p.full_name}], RoleLength: {len(p.role)}")
