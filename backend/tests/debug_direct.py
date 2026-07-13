import django, os
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'qmap_backend.settings')
django.setup()
import requests
from django.test import RequestFactory
from django.contrib.auth.models import User
from accounts.views import ChangePasswordView
from accounts.serializers import ChangePasswordSerializer
from rest_framework.test import APIRequestFactory
from rest_framework import status

email = 'secvapt_fresh@test.com'
pwd = 'FreshInit@123'

# Login and get token
r = requests.post('http://127.0.0.1:8000/api/login/', json={'email': email, 'password': pwd})
print(f'Login: {r.status_code}')
token = r.json()['token']
headers = {'HTTP_AUTHORIZATION': f'Token {token}'}

# Test 1: Direct serializer validation
serializer = ChangePasswordSerializer(data={
    'old_password': 'FreshInit@123',
    'new_password': ' Leading1!',
    'confirm_password': ' Leading1!'
})
valid = serializer.is_valid()
print(f'Serializer valid: {valid}')
print(f'Serializer errors: {serializer.errors}')
if valid:
    print(f'Validated data: {serializer.validated_data}')
    print(f'new_password: "{serializer.validated_data["new_password"]}"')
    print(f'confirm_password: "{serializer.validated_data["confirm_password"]}"')

# Test 2: Strip check directly
np = ' Leading1!'
print(f'\nDirect strip check: np="{np}", stripped="{np.strip()}", reject={np != np.strip()}')
