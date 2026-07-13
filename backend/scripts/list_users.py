import os
import django
import sys

sys.path.append(r'c:\Users\Vimala\Desktop\qmap_app 5\qmap_app\backend')
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'qmap_backend.settings')
django.setup()

from django.contrib.auth.models import User
from accounts.models import UserProfile

print(f"{'Email/Username':<30} | {'Role':<20} | {'Unit/Dept':<30}")
print("-" * 85)

for user in User.objects.all():
    try:
        profile = user.profile
        role = profile.role
        unit = profile.unit_name
    except:
        role = "N/A"
        unit = "N/A"
    print(f"{str(user.email):<30} | {str(role):<20} | {str(unit):<30}")
