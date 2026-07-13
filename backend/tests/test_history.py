import django, os
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'qmap_backend.settings')
django.setup()
import requests

BASE = 'http://127.0.0.1:8000'
email = 'hist_test@test.com'
pwd = 'Pass123!@'

from django.contrib.auth.models import User
from accounts.models import PasswordHistory

def show_state(msg):
    u = User.objects.get(email=email)
    h = list(PasswordHistory.objects.filter(user=u).order_by('-created_at'))
    print(f'{msg}: current_hash={u.password[:20]}... hist_count={len(h)}')

r = requests.post(f'{BASE}/api/login/', json={'email': email, 'password': pwd})
token = r.json()['token']
headers = {'Authorization': f'Token {token}', 'Content-Type': 'application/json'}
show_state('Initial')

# Change password 6 times
for i in range(1, 7):
    np = f'Hist{i}!@#'
    r = requests.post(f'{BASE}/api/change-password/',
        json={'old_password': pwd, 'new_password': np, 'confirm_password': np},
        headers=headers)
    if r.status_code == 200:
        r2 = requests.post(f'{BASE}/api/login/', json={'email': email, 'password': np})
        if r2.status_code == 200:
            token = r2.json()['token']
            headers = {'Authorization': f'Token {token}', 'Content-Type': 'application/json'}
            pwd = np
    show_state(f'After change {i}')
    print(f'  Status: {r.status_code}')

# Test reuse
print('\n=== REUSE TESTS ===')
for p, desc, exp in [('Hist1!@#', '6 ago', 400), ('Hist2!@#', '5 ago', 400), ('Hist3!@#', '4 ago', 400)]:
    r = requests.post(f'{BASE}/api/change-password/',
        json={'old_password': pwd, 'new_password': p, 'confirm_password': p},
        headers=headers)
    status_desc = 'ACCEPTED' if r.status_code == 200 else 'REJECTED'
    result = 'PASS' if r.status_code == exp else 'FAIL'
    print(f'  Try "{p}" ({desc}): {r.status_code} {status_desc} expected {exp} => {result}')
