"""Missing HttpOnly Cookie Attribute — end-to-end verification."""
import requests, re, sys

BASE = 'http://127.0.0.1:8000'
PASS = 0
FAIL = 0
results = []

def test(name, cond, detail=''):
    global PASS, FAIL
    if cond: PASS += 1; s = 'PASS'
    else: FAIL += 1; s = 'FAIL'
    print('  [%s] %s' % (s, name))
    if detail: print('       %s' % detail)
    results.append((name, s, detail))

# Django setup for DB
sys.path.insert(0, '.')
import os; os.environ['DJANGO_SETTINGS_MODULE'] = 'qmap_backend.settings'
import django; django.setup()
from django.conf import settings

print('=' * 60)
print('HTTPONLY COOKIE -- END-TO-END VERIFICATION')
print('=' * 60)

# Verify settings
test('settings: SESSION_COOKIE_HTTPONLY is True',
     settings.SESSION_COOKIE_HTTPONLY == True,
     'Got: %s' % settings.SESSION_COOKIE_HTTPONLY)
test('settings: CSRF_COOKIE_HTTPONLY is True',
     settings.CSRF_COOKIE_HTTPONLY == True,
     'Got: %s' % settings.CSRF_COOKIE_HTTPONLY)
test('settings: SESSION_COOKIE_SAMESITE is Lax',
     settings.SESSION_COOKIE_SAMESITE == 'Lax',
     'Got: %s' % settings.SESSION_COOKIE_SAMESITE)
test('settings: CSRF_COOKIE_SAMESITE is Lax',
     settings.CSRF_COOKIE_SAMESITE == 'Lax',
     'Got: %s' % settings.CSRF_COOKIE_SAMESITE)

# TEST 1: Admin login page — csrftoken cookie
print('\n--- TEST 1: Admin login page cookies ---')
r = requests.get(BASE + '/admin/login/?next=/admin/')
cookies = {}
httponly_flags = {}
for k, v in r.headers.items():
    if k.lower() == 'set-cookie':
        cookie_name = v.split('=')[0]
        cookies[cookie_name] = v
        httponly_flags[cookie_name] = 'httponly' in v.lower()

test('Admin login returns 200', r.status_code == 200, 'HTTP %d' % r.status_code)
for name, val in cookies.items():
    test('Cookie %s has HttpOnly' % name,
         httponly_flags.get(name, False),
         'HttpOnly=%s' % httponly_flags.get(name, False))

# TEST 2: No sessionid cookie on admin page (already HttpOnly by default)
print('\n--- TEST 2: sessionid cookie check ---')
if 'sessionid' in cookies:
    test('sessionid has HttpOnly', httponly_flags.get('sessionid', False))
else:
    test('sessionid not set on GET (expected - not logged in)', True, '')

# TEST 3: API endpoints don't set cookies
print('\n--- TEST 3: API endpoints ---')
r = requests.post(BASE + '/api/login/', json={
    'email': 'admin@qmap.com', 'password': 'Test@123'
})
test('API login no Set-Cookie', r.headers.get('Set-Cookie') is None,
     'Set-Cookie: %s' % (r.headers.get('Set-Cookie') or '(none)'))

# TEST 4: Authenticated API calls
print('\n--- TEST 4: Authenticated API ---')
token = r.json()['token']
headers = {'Authorization': 'Token ' + token}
r = requests.get(BASE + '/api/profile/', headers=headers)
test('Profile no Set-Cookie', r.headers.get('Set-Cookie') is None,
     'Set-Cookie: %s' % (r.headers.get('Set-Cookie') or '(none)'))

# TEST 5: JavaScript document.cookie simulation
print('\n--- TEST 5: HttpOnly prevents JS access ---')
# We can't run actual JS, but we verify the cookie has HttpOnly set
for name, val in cookies.items():
    test('Cookie %s: HttpOnly present in Set-Cookie' % name,
         'httponly' in val.lower(),
         val[:100])

# TEST 6: Login -> browse -> logout -> login again (no regression)
print('\n--- TEST 6: Auth regression ---')
r = requests.post(BASE + '/api/logout/', headers=headers)
test('Logout HTTP 200', r.status_code == 200, 'HTTP %d' % r.status_code)

r = requests.post(BASE + '/api/login/', json={
    'email': 'admin@qmap.com', 'password': 'Test@123'
})
test('Re-login HTTP 200', r.status_code == 200, 'HTTP %d' % r.status_code)
new_token = r.json()['token']
r = requests.get(BASE + '/api/profile/', headers={'Authorization': 'Token ' + new_token})
test('Profile after re-login -> 200', r.status_code == 200, 'HTTP %d' % r.status_code)

# TEST 7: Verify SameSite attribute
print('\n--- TEST 7: SameSite attribute ---')
r = requests.get(BASE + '/admin/login/?next=/admin/')
for k, v in r.headers.items():
    if k.lower() == 'set-cookie':
        has_samesite = 'samesite=' in v.lower()
        has_lax = 'samesite=lax' in v.lower()
        cookie_name = v.split('=')[0]
        test('Cookie %s has SameSite' % cookie_name, has_samesite, v[:80])
        test('Cookie %s SameSite=Lax' % cookie_name, has_lax, v[:80])

# TEST 8: No Secure in dev (expected)
print('\n--- TEST 8: Secure attribute (development) ---')
r = requests.get(BASE + '/admin/login/?next=/admin/')
for k, v in r.headers.items():
    if k.lower() == 'set-cookie':
        has_secure = 'secure' in v.lower() and 'expires=mon' not in v.lower()
        cookie_name = v.split('=')[0]
        # In dev, Secure should NOT be set (HTTP)
        if has_secure:
            test('Cookie %s Secure present (unexpected in dev)' % cookie_name, False, '')
        else:
            test('Cookie %s no Secure (expected in dev HTTP)' % cookie_name, True, '')

# TEST 9: All cookies documented
print('\n--- TEST 9: Cookie inventory ---')
all_cookies = {}
r = requests.get(BASE + '/admin/login/?next=/admin/')
for k, v in r.headers.items():
    if k.lower() == 'set-cookie':
        name = v.split('=')[0]
        all_cookies[name] = {
            'raw': v,
            'httponly': 'httponly' in v.lower(),
            'samesite': 'samesite=lax' in v.lower(),
            'secure': 'secure' in v.lower() and 'expires=mon' not in v.lower()
        }

if all_cookies:
    for name, attrs in all_cookies.items():
        test('Cookie: %s  HttpOnly=%s  SameSite=%s  Secure=%s' % (
            name, attrs['httponly'], attrs['samesite'], attrs['secure']),
            attrs['httponly'] == True and attrs['samesite'] == True,
            '')
else:
    test('No cookies issued (logged in session may persist)', False, '')

print('\n' + '=' * 60)
print('RESULTS: %d PASS, %d FAIL' % (PASS, FAIL))
print('=' * 60)
for name, s, detail in results:
    print('  [%s] %s' % (s, name))
if FAIL == 0:
    print('\nCONCLUSION: PASS - Missing HttpOnly Cookie Attribute completely mitigated.')
else:
    print('\nCONCLUSION: FAIL - Some issues remain.')
    sys.exit(1)
