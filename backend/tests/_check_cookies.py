"""Check current cookie attributes on all endpoints."""
import requests, re

BASE = 'http://127.0.0.1:8000'

# 1. Check API login (Token auth)
print('=' * 60)
print('1. API Login (/api/login/)')
r = requests.post(BASE + '/api/login/', json={
    'email': 'admin@qmap.com', 'password': 'Test@123'
})
print('  Status:', r.status_code)
print('  Set-Cookie:', r.headers.get('Set-Cookie', '(none)'))
print('  Content-Type:', r.headers.get('Content-Type'))
print()

# 2. Check admin login page (GET)
print('=' * 60)
print('2. Admin Login Page (GET /admin/login/)')
r = requests.get(BASE + '/admin/login/?next=/admin/')
print('  Status:', r.status_code)
for k, v in r.headers.items():
    if k.lower() == 'set-cookie':
        print('  Set-Cookie:', v)
print()

# 3. Check admin login (POST)
print('=' * 60)
print('3. Admin Login (POST /admin/login/)')
s = requests.Session()
r = s.get(BASE + '/admin/login/?next=/admin/')
match = re.search(r'name="csrfmiddlewaretoken" value="([^"]+)"', r.text)
if match:
    csrf = match.group(1)
    r2 = s.post(BASE + '/admin/login/?next=/admin/', data={
        'username': 'admin@qmap.com',
        'password': 'Test@123',
        'csrfmiddlewaretoken': csrf,
        'next': '/admin/'
    }, allow_redirects=False)
    print('  Status:', r2.status_code)
    for k, v in r2.headers.items():
        if k.lower() == 'set-cookie':
            print('  Set-Cookie:', v)
    # Also check cookies in session
    print('  Cookies in session:')
    for c in s.cookies:
        attrs = []
        if c.has_nonstandard_attr('HttpOnly'): attrs.append('HttpOnly')
        if c.has_nonstandard_attr('Secure'): attrs.append('Secure')
        if c.has_nonstandard_attr('SameSite'): attrs.append('SameSite=' + c.get_nonstandard_attr('SameSite'))
        print(f'    {c.name}: {", ".join(attrs)}')
print()

# 4. Check Swagger (if available)
print('=' * 60)
print('4. Swagger UI (/api/docs/)')
r = requests.get(BASE + '/api/docs/')
if r.status_code == 200:
    for k, v in r.headers.items():
        if k.lower() == 'set-cookie':
            print('  Set-Cookie:', v)
else:
    print('  Status:', r.status_code, '(no swagger)')
