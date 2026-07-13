import requests

BASE_URL = "http://localhost:5000/api"

# Login to get a token
login_data = {"email": "abithadmi@gmail.com", "password": "Password@123", "role": "Auditor"}
# Wait, let's use the QA Manager login to test listed auditors
# QA Manager email?
# settings.py: 'QA Manager': ['adminqmanager001@gmail.com', 'adminqmanager002@gmail.com'],

res_login = requests.post(f"{BASE_URL}/login/", json={"email": "adminqmanager001@gmail.com", "password": "Password@123", "role": "QA Manager"})
if res_login.status_code == 200:
    token = res_login.json()['token']
    print(f"Logged in. Token: {token[:10]}...")
    
    res_auditors = requests.get(f"{BASE_URL}/auditors/", headers={"Authorization": f"Token {token}"})
    print(f"Auditors response code: {res_auditors.status_code}")
    print(f"Auditors data: {res_auditors.json()}")
else:
    print(f"Login failed: {res_login.status_code}")
    print(res_login.text)
