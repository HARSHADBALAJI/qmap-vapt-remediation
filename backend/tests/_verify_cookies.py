"""Verify HttpOnly cookie fix on all endpoints."""
import requests, re

BASE = 'http://127.0.0.1:8000'

def check_cookies(name, url, method='GET', data=None):
    r = requests.get(BASE + url) if method == 'GET' else requests.post(BASE + url, json=data)
    print(f'[{name}] {method} {url} -> {r.status_code}')
    found = False
    for k, v in r.headers.items():
        if k.lower() == 'set-cookie':
            found = True
            has_httponly = 'httponly' in v.lower()
            has_samesite = 'samesite' in v.lower()
            print(f'  Set-Cookie: {v[:120]}...' if len(v) > 120 else f'  Set-Cookie: {v}')
            print(f'    HttpOnly: {has_httponly}  SameSite: {has_samesite}')
    if not found:
        print('  (no cookies)')
    print()
    return r

# 1. Admin login page
r = check_cookies('Admin login page', '/admin/login/?next=/admin/')

# 2. Any page that triggers CSRF middleware  
r = check_cookies('Admin login POST (with session)', '/admin/login/?next=/admin/')

# 3. API login
r = check_cookies('API login', '/api/login/', method='POST', data={
    'email': 'admin@qmap.com', 'password': 'Test@123'
})

# 4. API auditors list
r = check_cookies('Auditors list', '/api/auditors/')

print('=== Cookie check complete ===')
