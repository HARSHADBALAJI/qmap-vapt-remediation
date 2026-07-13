"""
End-to-end API test for Internal Audit flow.
Simulates the complete lifecycle via REST API calls.

Flow:
  1. Login as Internal QA Manager
  2. Create audit plan (MAHSR C-6 / Planning / Sep 2026)
  3. Login as Lead Auditor
  4. Propose dates → auto-confirm
  5. Start conducting: Opening Meeting
  6. Fill checklist → Finalize → Send to Reviewer
  7. Login as Internal QA Manager
  8. Review & Approve
  9. Login as Lead Auditor
  10. Closeout Meeting → Close Audit
"""
import requests
import json
import sys

BASE = "http://127.0.0.1:8000/api"

def log(msg):
    print(f"  {msg}")

def login(email, password):
    r = requests.post(f"{BASE}/login/", json={"email": email, "password": password})
    assert r.status_code == 200, f"Login failed: {r.status_code} {r.text}"
    data = r.json()
    log(f"Logged in as {email} (role: {data['user']['role']})")
    return data["token"], data["user"]

def api(url, method="GET", token=None, data=None, expect=200):
    headers = {"Authorization": f"Token {token}"} if token else {}
    if method == "GET":
        r = requests.get(f"{BASE}{url}", headers=headers)
    elif method == "POST":
        r = requests.post(f"{BASE}{url}", headers=headers, json=data or {})
    elif method == "PATCH":
        r = requests.patch(f"{BASE}{url}", headers=headers, json=data or {})
    elif method == "DELETE":
        r = requests.delete(f"{BASE}{url}", headers=headers)
    
    if r.status_code != expect:
        log(f"ERROR [{method} {url}]: got {r.status_code}, expected {expect}")
        log(f"  Response: {r.text[:500]}")
        return None
    return r.json() if r.text else {}

PASS = 0
FAIL = 0

def check(condition, msg):
    global PASS, FAIL
    if condition:
        log(f"  OK: {msg}")
        PASS += 1
    else:
        log(f"  FAIL: {msg}")
        FAIL += 1

print("=" * 60)
print("END-TO-END API TEST: Internal Audit Flow")
print("=" * 60)

# ─── Phase 1: Internal QA Manager creates and assigns plan ──────────────────
print("\n--- PHASE 1: Internal QA Manager ---")

token, user = login("mahsrc6qamanager@gmail.com", "Mahsrc6qamanager@123")
int_qa_token = token

# Get contexts
ctx = api("/audit/profiles/my_contexts/", token=token)
check(ctx and len(ctx) > 0, "Has contexts")
if ctx:
    check(any(c["base_role"] == "internal_qa_manager" for c in ctx), "Has internal_qa_manager context")
    check(any(c["unit_name"] == "MAHSR C-6" for c in ctx), "Context points to MAHSR C-6")

# Get plans (should return only internal audits)
plans = api("/audit/plans/", token=token)
check(plans is not None, "Plans list returned")
if plans:
    for p in plans:
        check(p["audit_type"] == "internal", f"Plan {p['id']} is internal (not HQ)")

# Get slots for Sep 2026
slots = api("/audit/slots/?year=2026&month=September", token=token)
check(slots is not None, "Slots list returned")
if slots:
    check(len(slots) >= 2, f"Has Sep 2026 slots (found {len(slots)})")

# Get the project-level slot
our_slot = None
for s in slots:
    if s["unit_name"] == "MAHSR C-6" and s["month"] == "September" and s["year"] == "2026":
        our_slot = s
        break

check(our_slot is not None, "Found MAHSR C-6 Sep 2026 slot")
if our_slot:
    check(our_slot["status"] == "assigned", f"Slot status is 'assigned' (got '{our_slot['status']}')")
    check("auditoruser1@gmail.com" in our_slot["auditor"], "Lead auditor assigned")
    check("auditoruser2@gmail.com" in our_slot["auditor"], "Support auditor assigned")

# ─── Phase 2: Lead Auditor proposes dates ──────────────────────────────────
print("\n--- PHASE 2: Lead Auditor proposes dates (auto-confirm) ---")

token, user = login("auditoruser1@gmail.com", "Auditor@123")
auditor_token = token

# Lead Auditor proposes dates for internal audit → auto-confirmed
if our_slot:
    patch_data = {
        "status": "confirmed",
        "prop_start": "2026-09-15",
        "prop_end": "2026-09-17",
        "agenda": [
            {"id": 1, "text": "Opening Meeting"},
            {"id": 2, "text": "Document Review"},
            {"id": 3, "text": "Site Walkthrough"},
        ],
        "audit_type": "internal",
        "departments": ["Planning"],
        "auditor": ["auditoruser1@gmail.com", "auditoruser2@gmail.com"],
        "lead_auditor": "auditoruser1@gmail.com",
        "support_auditors": ["auditoruser2@gmail.com"],
    }
    result = api(f"/audit/slots/{our_slot['id']}/", method="PATCH", token=token, data=patch_data, expect=200)
    check(result is not None, "Slot PATCH succeeded")
    if result:
        check(result["status"] == "confirmed", f"Status auto-confirmed for internal (got '{result['status']}')")
        check(result["prop_start"] == "2026-09-15", "Start date saved")
        check(result["prop_end"] == "2026-09-17", "End date saved")
        our_slot = result

# ─── Phase 3: Conduct Audit — Opening Meeting ────────────────────────────────
print("\n--- PHASE 3: Conduct Audit — Opening Meeting ---")

if our_slot:
    execution_data = {
        "opening": {
            "meetingDate": "2026-09-15",
            "meetingTime": "10:00",
            "location": "Site Conference Room",
            "department": "MAHSR C-6",
            "auditeeName": "Planning HOD, Planning Coordinator",
            "briefDesc": "Internal quality audit for Planning department",
            "attendees": [{"name": "Auditor User 1", "role": "Lead Auditor"}],
            "mainAuditees": [
                {"role": "HOD", "name": "mahsrc6planninghod@gmail.com"},
                {"role": "Dept. Coordinator", "name": "mahsrc6planningcoordinator@gmail.com"}
            ],
            "selectedDepts": ["Planning"],
            "isSubmitted": True
        },
        "checklistRows": [],
        "deptChecklists": {},
        "closeout": {},
        "report": None,
        "reviewerNote": "",
        "auditeeResponses": [],
        "finalDecisions": {},
        "isChecklistSubmitted": False,
    }
    result = api(f"/audit/slots/{our_slot['id']}/", method="PATCH", token=token,
                 data={"execution_data": execution_data, "status": "conducting"},
                 expect=200)
    check(result is not None, "Opening meeting saved")
    if result:
        check(result["status"] == "conducting", f"Status changed to 'conducting' (got '{result['status']}')")

# ─── Phase 4: Fill Checklist ──────────────────────────────────────────────────
print("\n--- PHASE 4: Fill Checklist ---")

if our_slot:
    # Add some findings
    checklist_rows = [
        {
            "id": 1, "clauseNo": "7.1", "clauseTitle": "Resources",
            "currentEvidence": "Resource allocation documented",
            "finding": "Compliance",
            "riskLevel": "Low",
            "targetDate": "",
            "areaOfFinding": "General",
            "ownerDept": "Planning",
            "deptName": "Planning",
        },
        {
            "id": 2, "clauseNo": "8.1", "clauseTitle": "Operational Planning",
            "currentEvidence": "Missing SOP for equipment calibration",
            "finding": "Nonconformity",
            "riskLevel": "Major",
            "targetDate": "2026-10-15",
            "areaOfFinding": "Equipment",
            "ownerDept": "Planning",
            "deptName": "Planning",
        },
        {
            "id": 3, "clauseNo": "9.1", "clauseTitle": "Monitoring & Measurement",
            "currentEvidence": "Monthly reviews conducted but not documented",
            "finding": "Observation",
            "riskLevel": "Minor",
            "targetDate": "2026-10-01",
            "areaOfFinding": "Documentation",
            "ownerDept": "Planning",
            "deptName": "Planning",
        },
    ]
    checklist_ids = [1, 2, 3]
    
    execution_data["checklistRows"] = checklist_rows
    execution_data["checklistIds"] = checklist_ids
    execution_data["isChecklistSubmitted"] = True
    
    result = api(f"/audit/slots/{our_slot['id']}/", method="PATCH", token=token,
                 data={"execution_data": execution_data, "status": "conducting"},
                 expect=200)
    check(result is not None, "Checklist saved with findings")

# ─── Phase 5: Finalize and Send to Reviewer ──────────────────────────────────
print("\n--- PHASE 5: Finalize & Send to Reviewer ---")

if our_slot:
    # Build report from findings
    nc_findings = [r for r in checklist_rows if r["finding"] not in ("Compliance", "N/A")]
    report = {
        "opening": execution_data["opening"],
        "checklistRows": nc_findings,
        "deptChecklists": {"Planning": {"rows": checklist_rows, "selectedIds": checklist_ids}},
        "generatedAt": "2026-09-15T12:00:00",
    }
    auditee_responses = [
        {**r, "actionTaken": "", "evidenceFile": None, "ncClosure": ""}
        for r in nc_findings
    ]
    
    execution_data["report"] = report
    execution_data["auditeeResponses"] = auditee_responses
    execution_data["isChecklistSubmitted"] = True
    
    result = api(f"/audit/slots/{our_slot['id']}/", method="PATCH", token=token,
                 data={"execution_data": execution_data, "status": "under_review"},
                 expect=200)
    check(result is not None, "Finalized and sent to reviewer")
    if result:
        check(result["status"] == "under_review", f"Status changed to 'under_review' (got '{result['status']}')")

# ─── Phase 6: Internal QA Manager reviews ─────────────────────────────────────
print("\n--- PHASE 6: Internal QA Manager reviews ---")

token = int_qa_token

if our_slot:
    # Fetch the slot
    slot_data = api(f"/audit/slots/{our_slot['id']}/", token=token, expect=200)
    check(slot_data is not None, "Fetched slot for review")
    if slot_data:
        check(slot_data["status"] == "under_review", f"Slot is 'under_review' for reviewer")
        
        # Load execution data
        ed = slot_data.get("execution_data", {})
        check("checklistRows" in ed, "Checklist data present in execution_data")
        check("report" in ed, "Report data present in execution_data")
        
        # Approve the audit
        reviewer_note = "All findings properly documented. Approved."
        ed["reviewerNote"] = reviewer_note
        result = api(f"/audit/slots/{our_slot['id']}/", method="PATCH", token=token,
                     data={"execution_data": ed, "status": "auditor_review"},
                     expect=200)
        check(result is not None, "Reviewer approved audit")
        if result:
            check(result["status"] == "auditor_review", f"Status changed to 'auditor_review' (got '{result['status']}')")
            check(result["execution_data"].get("reviewerNote") == reviewer_note, "Reviewer note saved")

# ─── Phase 7: Lead Auditor closes audit ───────────────────────────────────────
print("\n--- PHASE 7: Lead Auditor closes audit ---")

token, user = login("auditoruser1@gmail.com", "Auditor@123")

if our_slot:
    # Fetch updated slot
    slot_data = api(f"/audit/slots/{our_slot['id']}/", token=token, expect=200)
    check(slot_data is not None, "Fetched slot for closure")
    
    if slot_data:
        ed = slot_data.get("execution_data", {})
        
        # Add closeout meeting
        ed["closeout"] = {
            "meetingDate": "2026-09-17",
            "meetingTime": "15:00",
            "attendees": [{"name": "Auditor User 1", "role": "Lead Auditor"}],
            "mainAuditees": [
                {"role": "HOD", "name": "Planning HOD"},
                {"role": "Dept. Coordinator", "name": "Planning Coordinator"}
            ],
            "summary": "Audit completed successfully. 1 NC, 1 Observation identified.",
            "attachments": [],
        }
        ed["isCloseoutSubmitted"] = True
        
        # Finalize and close
        result = api(f"/audit/slots/{our_slot['id']}/", method="PATCH", token=token,
                     data={"execution_data": ed, "status": "closed"},
                     expect=200)
        check(result is not None, "Audit closed by Lead Auditor")
        if result:
            check(result["status"] == "closed", f"Status changed to 'closed' (got '{result['status']}')")

# ─── Phase 8: Report Generation ───────────────────────────────────────────────
print("\n--- PHASE 8: Report Metadata ---")

if our_slot:
    # Create report metadata
    meta_data = {
        "document_number": "QMAP/MAHSR-C6/2026/001",
        "job_code": "MAHSR-C6-INT-001",
        "project_head": "Project Director",
        "project_status": "Operational",
        "date_of_report": "2026-09-17",
        "auditor_designation": "Lead Auditor",
        "auditor_details": [{"email": "auditoruser1@gmail.com", "name": "Lead Auditor"}],
        "execution_summary_text": "Internal audit conducted for Planning department.",
        "is_preview_saved": True,
    }
    result = api(f"/audit/slots/{our_slot['id']}/report_meta/", method="POST", token=int_qa_token,
                 data=meta_data, expect=200)
    check(result is not None, "Report metadata saved")
    if result:
        check(result.get("is_preview_saved") == True, "Preview saved flag set")

print("\n" + "=" * 60)
print(f"RESULTS: {PASS} passed, {FAIL} failed")
print("=" * 60)

if FAIL > 0:
    sys.exit(1)
