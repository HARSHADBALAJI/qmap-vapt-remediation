import urllib.request, json, re

url = 'http://127.0.0.1:8000/api/login/'
email = 'admin@qmap.com'
correct_pw = 'Test@123'

# Fail once to trigger captcha
data = json.dumps({'email': email, 'password': 'wrong'}).encode()
req = urllib.request.Request(url, data=data, headers={'Content-Type': 'application/json'})
try:
    urllib.request.urlopen(req)
except urllib.error.HTTPError as e:
    body = e.read().decode()
    print(f'Fail: {e.code} {body}')

# Get captcha challenge
resp = urllib.request.urlopen('http://127.0.0.1:8000/api/captcha-challenge/')
chal = json.loads(resp.read())
challenge = chal['challenge']
token = chal['token']
match = re.search(r'What is (\d+)\s*\+\s*(\d+)\?', challenge)
answer = str(int(match.group(1)) + int(match.group(2)))
print(f'Challenge: {challenge} -> Answer: {answer}')

# Login with correct password + captcha
data = json.dumps({
    'email': email,
    'password': correct_pw,
    'captcha_answer': answer,
    'captcha_token': token
}).encode()
req = urllib.request.Request(url, data=data, headers={'Content-Type': 'application/json'})
resp = urllib.request.urlopen(req)
body = json.loads(resp.read())
auth_token = body['token']
print(f'Login success! Token: {auth_token[:30]}...')

# Now call protected endpoints
headers = {'Authorization': f'Token {auth_token}'}

# Test profile
req = urllib.request.Request('http://127.0.0.1:8000/api/profile/', headers=headers)
try:
    resp = urllib.request.urlopen(req)
    print(f'Profile: {resp.status} {resp.read()[:100]}')
except urllib.error.HTTPError as e:
    print(f'Profile FAILED: {e.code} {e.read()[:200]}')

# Test delegations
req = urllib.request.Request('http://127.0.0.1:8000/api/delegations/active/', headers=headers)
try:
    resp = urllib.request.urlopen(req)
    print(f'Delegations: {resp.status} {resp.read()[:100]}')
except urllib.error.HTTPError as e:
    print(f'Delegations FAILED: {e.code} {e.read()[:200]}')

# Test dashboard data
req = urllib.request.Request('http://127.0.0.1:8000/api/dashboard/', headers=headers)
try:
    resp = urllib.request.urlopen(req)
    print(f'Dashboard: {resp.status} {resp.read()[:100]}')
except urllib.error.HTTPError as e:
    print(f'Dashboard FAILED: {e.code} {e.read()[:200]}')
