import os
import django
import sys

sys.path.append(r'c:\Users\Vimala\Desktop\qmap_app 5\qmap_app\backend')
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'qmap_backend.settings')
django.setup()

from accounts.models import UserProfile

print("--- Registered Auditor Profiles ---")
auditors = UserProfile.objects.filter(role='Auditor')
for p in auditors:
    print(f"Email: {p.user.email}, Name: {p.full_name}, Role: {p.role}")
if not auditors.exists():
    print("NO AUDITORS FOUND WITH ROLE 'Auditor'")

print("\n--- All User Roles ---")
all_p = UserProfile.objects.all()
for p in all_p:
    print(f"Email: {p.user.email}, Role: {p.role}")
