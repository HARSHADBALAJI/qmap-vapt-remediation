import django, os
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'qmap_backend.settings')
django.setup()
import requests

BASE = 'http://127.0.0.1:8000'
email = 'secvapt_test@test.com'

for pwd in ['Initial@123', 'NewSecure@123', 'HistoryTest6!@#', 'HistoryTest5!@#']:
    r = requests.post(f'{BASE}/api/login/', json={'email': email, 'password': pwd})
    print(f'Login "{pwd}": {r.status_code}')
    if r.status_code == 200:
        token = r.json()['token']
        print(f'  Token: {token[:20]}...')
        
        # Test leading space rejection
        r2 = requests.post(f'{BASE}/api/change-password/',
            json={'old_password': pwd, 'new_password': ' Leading1!', 'confirm_password': ' Leading1!'},
            headers={'Authorization': f'Token {token}', 'Content-Type': 'application/json'})
        print(f'  Leading space: {r2.status_code} {r2.json()}')
        break
    else:
        print(f'  Response: {r.json()}')
