import django, os
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'qmap_backend.settings')
django.setup()
import requests

BASE = 'http://127.0.0.1:8000'
email = 'secvapt_fresh@test.com'
pwd = 'FreshInit@123'

r = requests.post(f'{BASE}/api/login/', json={'email': email, 'password': pwd})
print(f'Login: {r.status_code}')
token = r.json()['token']
headers = {'Authorization': f'Token {token}', 'Content-Type': 'application/json'}

# Test leading space
test_pwds = [
    ' Leading1!',
    'Trailing1! ',
    '   ',
    'Initial@123',
    'FreshInit@123',
    'x' * 300 + 'A1!',
]

for tp in test_pwds:
    r2 = requests.post(f'{BASE}/api/change-password/',
        json={'old_password': pwd, 'new_password': tp, 'confirm_password': tp},
        headers=headers)
    print(f'Trying "{tp[:20]}": {r2.status_code} {r2.json()}')
