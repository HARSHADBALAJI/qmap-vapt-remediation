import django, os
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'qmap_backend.settings')
django.setup()
import requests

BASE = 'http://127.0.0.1:8000'
email = 'hist_test@test.com'
pwd = 'Hist6!@#'

from django.contrib.auth.models import User
from accounts.models import PasswordHistory

def db_state():
    u = User.objects.get(email=email)
    return u.password, PasswordHistory.objects.filter(user=u).count()

r = requests.post(f'{BASE}/api/login/', json={'email': email, 'password': pwd})
if r.status_code != 200:
    print(f'FAIL: Login {r.status_code}'); exit(1)
token = r.json()['token']
headers = {'Authorization': f'Token {token}', 'Content-Type': 'application/json'}

initial_hash, initial_hist = db_state()
print(f'Initial state: hash={initial_hash[:20]}... history={initial_hist}')

tests = [
    ('Weak password "1"', {'old_password': pwd, 'new_password': '1', 'confirm_password': '1'}, 400),
    ('Missing confirm', {'old_password': pwd, 'new_password': 'NewTest123!'}, 400),
    ('Integer password', {'old_password': pwd, 'new_password': 1, 'confirm_password': 1}, 400),
    ('Boolean password', {'old_password': pwd, 'new_password': True, 'confirm_password': True}, 400),
    ('Null password', {'old_password': pwd, 'new_password': None, 'confirm_password': None}, 400),
    ('Array password', {'old_password': pwd, 'new_password': [1,2], 'confirm_password': [1,2]}, 400),
    ('Object password', {'old_password': pwd, 'new_password': {'a':1}, 'confirm_password': {'a':1}}, 400),
    ('Spaces only', {'old_password': pwd, 'new_password': '   ', 'confirm_password': '   '}, 400),
    ('Empty strings', {'old_password': pwd, 'new_password': '', 'confirm_password': ''}, 400),
    ('No auth (no email)', {'old_password': pwd, 'new_password': 'NewTest123!', 'confirm_password': 'NewTest123!'}, 401),
]

all_pass = True
for i, (name, body, expected) in enumerate(tests, 1):
    h_before, hist_before = db_state()
    
    if 'no auth' in name.lower():
        r = requests.post(f'{BASE}/api/change-password/', json=body)
    else:
        r = requests.post(f'{BASE}/api/change-password/', json=body, headers=headers)
    
    h_after, hist_after = db_state()
    db_ok = (h_after == h_before) and (hist_after == hist_before)
    
    result = 'PASS' if r.status_code == expected and db_ok else 'FAIL'
    if result == 'FAIL':
        all_pass = False
    s = str(r.status_code)
    print(f'{i:2d}. {name:<30s} Status={s:<3} (expected {expected}) DB_unchanged={db_ok} -> {result}')

# Final verification
h_final, hist_final = db_state()
final_ok = (h_final == initial_hash) and (hist_final == initial_hist)
print(f'\nFinal DB integrity: hash={h_final==initial_hash} history={hist_final==initial_hist} -> {"PASS" if final_ok else "FAIL"}')
print(f'All tests: {"PASS" if all_pass else "FAIL"}')
