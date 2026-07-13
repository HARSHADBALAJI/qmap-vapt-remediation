import os
import django
import sys

# Add the project directory to sys.path
sys.path.append(r'c:\Users\Vimala\Desktop\qmap_app\backend')
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'qmap_backend.settings')
django.setup()

from django.contrib.auth.models import User
from accounts.models import UserProfile

def test_registration():
    try:
        email = "test_debug@example.com"
        password = "Password@123"
        role = "QA Manager"
        
        print(f"Attempting to create user {email}...")
        user = User.objects.create_user(
            username=email,
            email=email,
            password=password
        )
        print(f"User created with ID: {user.id}")
        
        print(f"Attempting to create profile for role: {role}...")
        UserProfile.objects.create(user=user, role=role)
        print("Profile created successfully!")
        
        # Cleanup
        user.delete()
        print("Test user cleaned up.")
        
    except Exception as e:
        print(f"Error during registration test: {e}")
        import traceback
        traceback.print_exc()

if __name__ == "__main__":
    test_registration()
