"""
COMPLETE AUDIT LIFECYCLE TEST - Digital Team
Login -> Create BU -> Create Users -> Audit Plan -> Audit Slot -> Conduct Audit -> Report
"""
import os, sys, json, requests

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'qmap_backend.settings')
BASE = 'http://127.0.0.1:8000/api'
RESULTS = []

def log(label, ok, detail=''):
    RESULTS.append((label, ok, detail))
    sym = 'PASS' if ok else 'FAIL'
    print(f'  [{sym}] {label}')
    if detail:
        print(f'       {detail}')

def api(method, path, token=None, data=None):
    headers = {'Content-Type': 'application/json'}
    if token:
        headers['Authorization'] = f'Token {token}'
    r = getattr(requests, method)(f'{BASE}{path}', json=data, headers=headers, timeout=30)
    return r

print('=' * 70)
print('COMPLETE AUDIT LIFECYCLE TEST - Digital Team')
print('=' * 70)

# ══════════════════════════════════════════════════════════════
# PHASE 1: Super Admin Login
# ══════════════════════════════════════════════════════════════
print('\nPHASE 1: Super Admin Login')
r = api('post', '/login/', data={'email': 'admin@qmap.com', 'password': 'Admin@123'})
log('SA login', r.status_code == 200, f'status={r.status_code}')
sa_token = r.json().get('token', '') if r.status_code == 200 else ''

r = api('get', '/profile/', sa_token)
sa_role = r.json().get('role', '') if r.status_code == 200 else ''
log('SA role = Super Admin', sa_role == 'Super Admin', f'role={sa_role}')

# ══════════════════════════════════════════════════════════════
# PHASE 2: Create Digital Business Unit
# ══════════════════════════════════════════════════════════════
print('\nPHASE 2: Create Digital Team Business Unit')
r = api('post', '/audit/units/', sa_token, data={'name': 'Digital', 'unit_type': 'project'})
if r.status_code == 201:
    digital_unit_id = r.json().get('id')
    log('Create Digital unit', True, f'id={digital_unit_id}')
else:
    r2 = api('get', '/audit/units/', sa_token)
    units = r2.json() if r2.status_code == 200 else []
    digital_unit = next((u for u in units if u.get('name') == 'Digital'), None)
    if digital_unit:
        digital_unit_id = digital_unit['id']
        log('Digital unit exists', True, f'id={digital_unit_id}')
    else:
        log('Create Digital unit', False, f'status={r.status_code} body={r.text[:200]}')
        sys.exit(1)

# ══════════════════════════════════════════════════════════════
# PHASE 3: Create Users for Digital Team
# ══════════════════════════════════════════════════════════════
print('\nPHASE 3: Create Users for Digital Team')

users_to_create = [
    ('Digital IQM', 'digital_iqm@test.com', 'Internal QA Manager'),
    ('Digital Auditor', 'digital_auditor@test.com', 'Auditor'),
    ('Digital Auditee', 'digital_auditee@test.com', 'Auditee'),
]

for full_name, email, role in users_to_create:
    r = api('post', '/superadmin/users/', sa_token, data={
        'full_name': full_name,
        'email': email,
        'role': role,
        'password': 'Test@12345',
        'unit_name': 'Digital'
    })
    if r.status_code == 201:
        log(f'Create {role}', True, f'email={email}')
    elif r.status_code == 400 and 'already exists' in r.text.lower():
        log(f'{role} exists', True, 'skipped')
    else:
        log(f'Create {role}', False, f'status={r.status_code} body={r.text[:200]}')

# ══════════════════════════════════════════════════════════════
# PHASE 4: Login as each user
# ══════════════════════════════════════════════════════════════
print('\nPHASE 4: Login and verify roles')

tokens = {}
for name, email, expected_role in [
    ('IQM', 'digital_iqm@test.com', 'Internal QA Manager'),
    ('Auditor', 'digital_auditor@test.com', 'Auditor'),
    ('Auditee', 'digital_auditee@test.com', 'Auditee'),
]:
    r = api('post', '/login/', data={'email': email, 'password': 'Test@12345'})
    tok = r.json().get('token', '') if r.status_code == 200 else ''
    tokens[name] = tok
    log(f'{name} login', r.status_code == 200, f'status={r.status_code}')

    r2 = api('get', '/profile/', tok)
    actual = r2.json().get('role', '') if r2.status_code == 200 else ''
    log(f'{name} role = {expected_role}', actual == expected_role, f'role={actual}')

iqm_token = tokens['IQM']
aud_token = tokens['Auditor']
atee_token = tokens['Auditee']

# ══════════════════════════════════════════════════════════════
# PHASE 5: IQM creates Audit Plan
# ══════════════════════════════════════════════════════════════
print('\nPHASE 5: Internal QA Manager creates Audit Plan')

r = api('post', '/audit/plans/', iqm_token, data={
    'audit_type': 'internal',
    'projects': ['Digital'],
    'departments': ['QA'],
    'audit_months': ['Jul 2026', 'Aug 2026'],
    'business_units': [digital_unit_id],
})
if r.status_code == 201:
    plan_id = r.json().get('id')
    log('Create Audit Plan', True, f'id={plan_id}')
elif r.status_code == 400:
    r2 = api('get', '/audit/plans/', iqm_token)
    plans = r2.json() if r2.status_code == 200 else []
    existing = next((p for p in plans if 'Digital' in str(p.get('projects', []))), None)
    if existing:
        plan_id = existing['id']
        log('Audit Plan exists', True, f'id={plan_id}')
    else:
        log('Create Audit Plan', False, f'status={r.status_code} body={r.text[:300]}')
        plan_id = None
else:
    log('Create Audit Plan', False, f'status={r.status_code} body={r.text[:300]}')
    plan_id = None

# ══════════════════════════════════════════════════════════════
# PHASE 6: IQM creates Audit Slot and assigns Auditor
# ══════════════════════════════════════════════════════════════
print('\nPHASE 6: Create Audit Slot and Assign Auditor')

# Use a unique month to avoid conflicts with previously created slots
test_month = 'Aug'
test_year = '2026'

r = api('post', '/audit/slots/', iqm_token, data={
    'unit_name': 'Digital',
    'month': test_month,
    'year': test_year,
    'audit_type': 'internal',
    'auditor': ['digital_auditor@test.com'],
    'status': 'assigned',
    'prop_start': '2026-08-15',
    'prop_end': '2026-08-17',
    'history': [{'action': 'Assigned by IQM', 'by': 'digital_iqm@test.com', 'date': '2026-07-16'}]
})
if r.status_code == 201:
    slot_id = r.json().get('id')
    log('Create Audit Slot', True, f'id={slot_id}')
else:
    r2 = requests.get(f'{BASE}/audit/slots/?unit_name=Digital', headers={'Authorization': f'Token {iqm_token}'}, timeout=30)
    slots = r2.json() if r2.status_code == 200 else []
    existing = next((s for s in slots if s.get('month') == test_month and s.get('year') == test_year and s.get('status') not in ('closed', 'deleted')), None)
    if existing:
        slot_id = existing['id']
        log('Audit Slot exists (fresh)', True, f'id={slot_id}')
    else:
        log('Create Audit Slot', False, f'status={r.status_code} body={r.text[:300]}')
        slot_id = None

# ══════════════════════════════════════════════════════════════
# PHASE 7: Auditee confirms the slot
# ══════════════════════════════════════════════════════════════
if slot_id:
    print('\nPHASE 7: Auditee Confirms Audit Slot')
    r = api('patch', f'/audit/slots/{slot_id}/auditee_confirm/', atee_token, data={'status': 'confirmed'})
    log('Auditee confirm slot', r.status_code in [200, 202], f'status={r.status_code} body={r.text[:200]}')

    # ══════════════════════════════════════════════════════════
    # PHASE 8: Auditor conducts audit
    # ══════════════════════════════════════════════════════════
    print('\nPHASE 8: Auditor Conducts Audit')

    # Transition to conducting
    r = api('patch', f'/audit/slots/{slot_id}/', aud_token, data={'status': 'opening_meeting'})
    log('Opening meeting', r.status_code in [200, 202], f'status={r.status_code}')

    r = api('patch', f'/audit/slots/{slot_id}/', aud_token, data={'status': 'conducting'})
    log('Start conducting', r.status_code in [200, 202], f'status={r.status_code}')

    # Save execution data (checklist)
    execution_data = {
        'checklist': [
            {'item': 'Document control procedures', 'status': 'conform', 'evidence': 'Document control system is well maintained', 'remarks': 'All documents properly versioned'},
            {'item': 'Internal audit schedule', 'status': 'conform', 'evidence': 'Audit schedule exists and is followed', 'remarks': 'Quarterly audits conducted on time'},
            {'item': 'Management review process', 'status': 'minor_nc', 'evidence': 'Management reviews exist but lack action tracking', 'remarks': 'Action items from MR not always tracked to closure'},
            {'item': 'Corrective action process', 'status': 'conform', 'evidence': 'CAPA system is operational', 'remarks': 'Root cause analysis performed'},
            {'item': 'Competence and training', 'status': 'conform', 'evidence': 'Training matrix is maintained', 'remarks': 'Skills matrix updated quarterly'},
        ],
        'findings': [
            {
                'description': 'Management review action items lack systematic tracking to closure',
                'category': 'minor_nonconformity',
                'department': 'Digital',
                'iso_clause': '9.3',
                'evidence': 'Review of last 3 management review minutes shows 4 action items without closure evidence'
            }
        ],
        'overallScore': 80,
        'auditStatus': 'conform'
    }
    r = api('patch', f'/audit/slots/{slot_id}/', aud_token, data={'execution_data': execution_data})
    log('Save execution data', r.status_code in [200, 202], f'status={r.status_code}')

    # Closing meeting
    r = api('patch', f'/audit/slots/{slot_id}/', aud_token, data={'status': 'closing_meeting'})
    log('Closing meeting', r.status_code in [200, 202], f'status={r.status_code}')

    # Complete the audit
    r = api('patch', f'/audit/slots/{slot_id}/', aud_token, data={'status': 'closed'})
    log('Close audit', r.status_code in [200, 202], f'status={r.status_code}')

    # ══════════════════════════════════════════════════════════
    # PHASE 9: Verify audit data saved correctly
    # ══════════════════════════════════════════════════════════
    print('\nPHASE 9: Verify Audit Data')
    r = api('get', f'/audit/slots/{slot_id}/', aud_token)
    if r.status_code == 200:
        slot = r.json()
        log('Slot status', slot.get('status') == 'closed', f'status={slot.get("status")}')
        ed = slot.get('execution_data') or {}
        checklist = ed.get('checklist', [])
        log('Checklist items', len(checklist) == 5, f'items={len(checklist)}')
        findings = ed.get('findings', [])
        log('Findings saved', len(findings) == 1, f'findings={len(findings)}')
        score = ed.get('overallScore')
        log('Overall score', score == 80, f'score={score}')
    else:
        log('Get slot detail', False, f'status={r.status_code}')

    # ══════════════════════════════════════════════════════════
    # PHASE 10: Generate Report (Report Meta)
    # ══════════════════════════════════════════════════════════
    print('\nPHASE 10: Generate Audit Report')

    # Step 1: Auditor saves report data (no reviewer-only fields)
    r = api('post', f'/audit/slots/{slot_id}/report_meta/', aud_token, data={
        'auditor_details': {
            'lead_auditor': 'Digital Auditor',
            'support_auditors': [],
        },
        'scope': 'ISO 9001 compliance for Digital team processes',
        'objective': 'Verify conformance of Digital team QMS processes',
        'conclusion': 'Digital team is largely conformant. One minor nonconformity identified.',
        'is_preview_saved': True,
    })
    log('Auditor saves report data', r.status_code in [200, 201], f'status={r.status_code}')

    # Get report meta
    r = api('get', f'/audit/slots/{slot_id}/report_meta/', aud_token)
    if r.status_code == 200:
        report = r.json()
        log('Report retrievable', True, f'id={report.get("id")}')
        log('Report has auditor_details', bool(report.get('auditor_details')), '')
    else:
        log('Get report meta', False, f'status={r.status_code}')

    # Step 2: SA (global reviewer) sends report for review
    r = api('post', f'/audit/slots/{slot_id}/report_meta/', sa_token, data={
        'is_sent_to_reviewer': True,
        'reviewer_decision': 'Pending',
    })
    log('SA sends report for review', r.status_code in [200, 201], f'status={r.status_code}')

    # Step 3: SA reviews and accepts the report
    r = api('post', f'/audit/slots/{slot_id}/report_meta/', sa_token, data={
        'reviewer_decision': 'Accepted',
        'reviewer_comments': 'Report reviewed and accepted. Good audit conduct.',
    })
    log('SA accepts report', r.status_code in [200, 201], f'status={r.status_code}')

    # Final verification
    r = api('get', f'/audit/slots/{slot_id}/report_meta/', aud_token)
    if r.status_code == 200:
        report = r.json()
        log('Final report decision', report.get('reviewer_decision') == 'Accepted', f'decision={report.get("reviewer_decision")}')
    else:
        log('Final report check', False, f'status={r.status_code}')

else:
    print('\nPHASE 7-10: SKIPPED (no slot_id)')

# ══════════════════════════════════════════════════════════════
# PHASE 11: Permission Scoping
# ══════════════════════════════════════════════════════════════
print('\nPHASE 11: Verify Permission Scoping')

r = api('get', '/superadmin/users/', aud_token)
log('Auditor blocked /superadmin/users/', r.status_code == 403, f'status={r.status_code}')

r = api('get', '/superadmin/delegations/', aud_token)
log('Auditor blocked /superadmin/delegations/', r.status_code == 403, f'status={r.status_code}')

r = api('get', '/auditees/', atee_token)
log('Auditee blocked /auditees/', r.status_code == 403, f'status={r.status_code}')

r = api('get', '/auditors/', atee_token)
log('Auditee blocked /auditors/', r.status_code == 403, f'status={r.status_code}')

r = api('get', '/audit/plans/', iqm_token)
log('IQM can list plans', r.status_code == 200, f'status={r.status_code}')

r = api('get', '/audit/slots/', aud_token)
log('Auditor can list slots', r.status_code == 200, f'status={r.status_code}')

r = api('get', '/audit/slots/', atee_token)
log('Auditee can list slots', r.status_code == 200, f'status={r.status_code}')

# ══════════════════════════════════════════════════════════════
# PHASE 12: Logout all users
# ══════════════════════════════════════════════════════════════
print('\nPHASE 12: Logout All Users')
for name, token in [('SA', sa_token), ('IQM', iqm_token), ('Auditor', aud_token), ('Auditee', atee_token)]:
    r = api('post', '/logout/', token)
    log(f'{name} logout', r.status_code == 200, f'status={r.status_code}')

for name, token in [('SA', sa_token), ('IQM', iqm_token), ('Auditor', aud_token), ('Auditee', atee_token)]:
    r = api('get', '/profile/', token)
    log(f'{name} token revoked', r.status_code == 401, f'status={r.status_code}')

# ══════════════════════════════════════════════════════════════
# SUMMARY
# ══════════════════════════════════════════════════════════════
print('\n' + '=' * 70)
passed = sum(1 for _, ok, _ in RESULTS if ok)
failed = sum(1 for _, ok, _ in RESULTS if not ok)
print(f'RESULTS: {passed}/{passed + failed} PASS | {failed} FAIL')
print('=' * 70)

if failed > 0:
    print('\nFAILED TESTS:')
    for label, ok, detail in RESULTS:
        if not ok:
            print(f'  FAIL: {label} -- {detail}')

sys.exit(0 if failed == 0 else 1)
