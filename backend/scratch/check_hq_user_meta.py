import os
import sys
import django

# Add the backend directory to sys.path
sys.path.append(r"c:\Users\Vimala\Desktop\qmap_app\backend")

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'qmap_backend.settings')
django.setup()

from django.contrib.auth import get_user_model
User = get_user_model()

emails = ["mahi005shankar@gmail.com", "maheshwari9710867586@gmail.com", "maheshwaridmi1@gmail.com", "maheshwari6625@gmail.com"]
print(f"{'Email':<35} | {'Unit Name':<20} | {'Role'}")
print("-" * 75)

for email in emails:
    try:
        user = User.objects.get(email=email)
        print(f"{user.email:<35} | {str(user.unit_name):<20} | {user.role}")
    except User.DoesNotExist:
        print(f"{email:<35} | {'NOT FOUND':<20} | -")
