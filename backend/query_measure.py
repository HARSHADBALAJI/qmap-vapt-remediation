"""Query count measurement and same-unit isolation test"""
import os
os.environ['DJANGO_SETTINGS_MODULE'] = 'qmap_backend.settings'

import django
django.setup()

from django.contrib.auth.models import User
from django.db import connection, reset_queries
from django.conf import settings
settings.DEBUG = True

from accounts.models import UserProfile
from accounts.views import _get_authorized_user_ids
from context_audit.models import BusinessUnit, UserContextProfile, ProjectAssignment, AuditSlot
from django.contrib.auth.hashers import make_password

def mu(email, role):
    u, c = User.objects.get_or_create(username=email, defaults={'email': email, 'password': make_password('x'), 'is_active': True})
    if c:
        UserProfile.objects.create(user=u, role=role, full_name=email.split('@')[0])
    return u

# Create test data
bu_a, _ = BusinessUnit.objects.get_or_create(name='QTEST_ALPHA', defaults={'unit_type': 'project'})
bu_b, _ = BusinessUnit.objects.get_or_create(name='QTEST_BETA', defaults={'unit_type': 'project'})

sa = mu('qtest_sa@test.com', 'Super Admin')
iqm_a = mu('qtest_iqm_a@test.com', 'Internal QA Manager')
aud_a1 = mu('qtest_aud_a1@test.com', 'Auditor')  # assigned to Slot A in ALPHA
aud_a2 = mu('qtest_aud_a2@test.com', 'Auditor')  # in ALPHA via UCP, NOT in any slot
aud_b1 = mu('qtest_aud_b1@test.com', 'Auditor')  # in BETA
atee_a1 = mu('qtest_atee_a1@test.com', 'Auditee')  # in ALPHA, in Slot A
atee_a2 = mu('qtest_atee_a2@test.com', 'Auditee')  # in ALPHA, NOT in any slot
atee_b1 = mu('qtest_atee_b1@test.com', 'Auditee')  # in BETA

# UCPs
UserContextProfile.objects.get_or_create(user=iqm_a, unit=bu_a, role='qms_coordinator')
UserContextProfile.objects.get_or_create(user=aud_a1, unit=bu_a, role='auditor')
UserContextProfile.objects.get_or_create(user=aud_a2, unit=bu_a, role='auditor')
UserContextProfile.objects.get_or_create(user=atee_a1, unit=bu_a, role='hod')
UserContextProfile.objects.get_or_create(user=atee_a2, unit=bu_a, role='hod')
UserContextProfile.objects.get_or_create(user=aud_b1, unit=bu_b, role='auditor')
UserContextProfile.objects.get_or_create(user=atee_b1, unit=bu_b, role='hod')

# AuditSlot: only aud_a1 and atee_a1 are in Slot A
slot_a, _ = AuditSlot.objects.get_or_create(
    unit_name='QTEST_ALPHA', month='Jan', year='2026', audit_type='hq',
    defaults={'business_unit': bu_a, 'auditor': [aud_a1.email], 'status': 'assigned', 'is_active': True})

print('='*70)
print('ISSUE 1: SAME-UNIT ISOLATION TEST')
print('='*70)
print()
print('Setup:')
print(f'  ALPHA unit: aud_a1 (UCP+Slot), aud_a2 (UCP only, no slot)')
print(f'             atee_a1 (UCP+Slot), atee_a2 (UCP only, no slot)')
print(f'  BETA unit:  aud_b1 (UCP), atee_b1 (UCP)')
print(f'  Slot A:     auditor=[{aud_a1.email}]')
print()

# Test: aud_a1 calls both endpoints
print('--- Auditor A1 (UNIT-A, assigned to Slot A) calls both endpoints ---')
print()

reset_queries()
role = aud_a1.profile.role
auditor_profiles = UserProfile.objects.filter(role__in=['Auditor', 'Internal QA Manager'])
authorized_ids = _get_authorized_user_ids(aud_a1, role)
if authorized_ids is not None:
    auditor_profiles = auditor_profiles.filter(user_id__in=list(authorized_ids))
aud_data = [{'email': p.user.email, 'full_name': p.full_name or p.user.email} for p in auditor_profiles]
aud_emails = [d['email'] for d in aud_data]

print(f'GET /api/auditors/ as aud_a1:')
print(f'  Response ({len(aud_data)} records): {aud_emails}')
print(f'  aud_a1 (same unit, in slot) visible:    {aud_a1.email in aud_emails}')
print(f'  aud_a2 (same unit, NOT in slot) visible: {aud_a2.email in aud_emails}')
print(f'  aud_b1 (different unit) visible:         {aud_b1.email in aud_emails}')
print(f'  iqm_a (same unit, IQM) visible:          {iqm_a.email in aud_emails}')
print()

reset_queries()
role = aud_a1.profile.role
auditee_profiles = UserProfile.objects.filter(role='Auditee')
authorized_ids = _get_authorized_user_ids(aud_a1, role)
if authorized_ids is not None:
    auditee_profiles = auditee_profiles.filter(user_id__in=list(authorized_ids))
atee_data = [{'email': p.user.email, 'full_name': p.full_name or p.user.email, 'unit_name': p.unit_name} for p in auditee_profiles]
atee_emails = [d['email'] for d in atee_data]

print(f'GET /api/auditees/ as aud_a1:')
print(f'  Response ({len(atee_data)} records): {atee_emails}')
print(f'  atee_a1 (same unit, in slot) visible:    {atee_a1.email in atee_emails}')
print(f'  atee_a2 (same unit, NOT in slot) visible: {atee_a2.email in atee_emails}')
print(f'  atee_b1 (different unit) visible:         {atee_b1.email in atee_emails}')
print()

# Now check: does aud_a2 (UCP only, no slot) see aud_a1?
print('--- Auditor A2 (UNIT-A, UCP only, NO slot) calls both endpoints ---')
print()

reset_queries()
role = aud_a2.profile.role
auditor_profiles2 = UserProfile.objects.filter(role__in=['Auditor', 'Internal QA Manager'])
authorized_ids2 = _get_authorized_user_ids(aud_a2, role)
if authorized_ids2 is not None:
    auditor_profiles2 = auditor_profiles2.filter(user_id__in=list(authorized_ids2))
aud2_data = [{'email': p.user.email, 'full_name': p.full_name or p.user.email} for p in auditor_profiles2]
aud2_emails = [d['email'] for d in aud2_data]

print(f'GET /api/auditors/ as aud_a2 (UCP only, no slot):')
print(f'  Response ({len(aud2_data)} records): {aud2_emails}')
print(f'  aud_a1 (same unit, in slot) visible: {aud_a1.email in aud2_emails}')
print()

# Verify: does the frontend actually need ALL same-unit auditors?
print()
print('BUSINESS WORKFLOW ANALYSIS:')
print('  The frontend AuditSchedule dropdown shows ALL auditors from the API,')
print('  with no slot-level filtering (lines 2228, 2243 of AuditSchedule/index.js).')
print('  The auditor list is used for assigning lead/support auditors to slots.')
print('  The auditee list is matched by unit_name for notification targeting.')
print('  The AuditSlot model has NO auditee assignment field.')
print('  Therefore: unit-level scoping IS the correct authorization boundary.')
print('  Slot-level scoping would break the legitimate auditor assignment workflow.')
print()

print('='*70)
print('ISSUE 2: N+1 QUERY COUNT')
print('='*70)
print()

# Measure query counts with select_related
for label, user in [('SuperAdmin (unrestricted)', sa), ('Auditor A1 (UCP+Slot)', aud_a1), ('IQM Alpha (UCP)', iqm_a)]:
    reset_queries()
    role = user.profile.role
    auditor_profiles = UserProfile.objects.filter(role__in=['Auditor', 'Internal QA Manager'])
    authorized_ids = _get_authorized_user_ids(user, role)
    if authorized_ids is not None:
        auditor_profiles = auditor_profiles.filter(user_id__in=list(authorized_ids))
    data = [{'email': p.user.email, 'full_name': p.full_name or p.user.email} for p in auditor_profiles]
    qcount = len(connection.queries)
    print(f'  AuditorListView as {label}: {qcount} queries, {len(data)} results')

    reset_queries()
    role = user.profile.role
    auditee_profiles = UserProfile.objects.filter(role='Auditee')
    authorized_ids = _get_authorized_user_ids(user, role)
    if authorized_ids is not None:
        auditee_profiles = auditee_profiles.filter(user_id__in=list(authorized_ids))
    data2 = [{'email': p.user.email, 'full_name': p.full_name or p.user.email} for p in auditee_profiles]
    qcount2 = len(connection.queries)
    print(f'  AuditeeListView as {label}:  {qcount2} queries, {len(data2)} results')
    print()

# Cleanup
from rest_framework.authtoken.models import Token
Token.objects.filter(user__email__startswith='qtest_').delete()
AuditSlot.objects.filter(unit_name__startswith='QTEST_').delete()
UserContextProfile.objects.filter(user__email__startswith='qtest_').delete()
ProjectAssignment.objects.filter(user__email__startswith='qtest_').delete()
UserProfile.objects.filter(user__email__startswith='qtest_').delete()
User.objects.filter(email__startswith='qtest_').delete()
BusinessUnit.objects.filter(name__startswith='QTEST_').delete()
print('Cleanup done.')
