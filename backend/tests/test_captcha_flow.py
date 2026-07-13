import urllib.request, json

url = 'http://127.0.0.1:8000/api/login/'
email = 'admin@qmap.com'

for i in range(4):
    data = json.dumps({'email': email, 'password': 'wrong'}).encode()
    req = urllib.request.Request(url, data=data, headers={'Content-Type': 'application/json'})
    try:
        resp = urllib.request.urlopen(req)
        print(f'Attempt {i+1}: {resp.status}')
    except urllib.error.HTTPError as e:
        body = e.read().decode()
        print(f'Attempt {i+1}: {e.code} {body}')

print()
resp = urllib.request.urlopen('http://127.0.0.1:8000/api/captcha-challenge/')
chal = json.loads(resp.read())
print(f'Challenge: {chal["challenge"]}')
print(f'Token: {chal["token"][:30]}...')
