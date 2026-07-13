import requests
import json

# Replace with actual token and base URL if different
token = "YOUR_TOKEN" 
base_url = "http://localhost:8000/api"

headers = {
    "Authorization": f"Token {token}",
    "Content-Type": "application/json"
}

def check_audits():
    try:
        res = requests.get(f"{base_url}/audit/slots/", headers=headers)
        audits = res.json()
        print(f"Total audits: {len(audits)}")
        for a in audits:
            print(f"ID: {a['id']}, Unit: {a['unit_name']}, Status: {a['status']}")
            # Check execution_data for sent flags
            ed = a.get('execution_data', {})
            print(f"  SentToAuditee: {ed.get('sentToAuditee')}, SentToAuditeeM5: {ed.get('sentToAuditeeModule5')}")
    except Exception as e:
        print(f"Error: {e}")

if __name__ == "__main__":
    print("This script needs a token to run. Please run manually in the terminal if possible.")
