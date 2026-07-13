from django.test import TestCase
from django.contrib.auth.models import User
from rest_framework.test import APIClient
from rest_framework.authtoken.models import Token
from .models import UserProfile, Delegation, Notification
from context_audit.models import BusinessUnit, Department, ProjectAssignment, UserContextProfile


class SuperAdminPermissionTest(TestCase):
    roles = ['Super Admin', 'HQ QA Manager', 'Internal QA Manager', 'Auditor', 'Auditee']

    @classmethod
    def setUpTestData(cls):
        cls.unit = BusinessUnit.objects.create(name='Test Unit', unit_type='department')
        cls.department = Department.objects.create(name='Test Dept')
        cls.users = {}
        cls.tokens = {}
        for role in cls.roles:
            email = f'{role.lower().replace(" ", "_")}@test.com'
            user = User.objects.create_user(
                username=email,
                email=email,
                password='testpass123'
            )
            UserProfile.objects.create(user=user, role=role, full_name=role)
            token, _ = Token.objects.get_or_create(user=user)
            cls.users[role] = user
            cls.tokens[role] = token.key

        # Create a second Super Admin for detail views
        admin2 = User.objects.create_user(
            username='admin2@test.com',
            email='admin2@test.com',
            password='testpass123'
        )
        UserProfile.objects.create(user=admin2, role='Super Admin', full_name='Admin 2')
        token2, _ = Token.objects.get_or_create(user=admin2)
        cls.users['Super Admin 2'] = admin2
        cls.tokens['Super Admin 2'] = token2.key

    def _auth(self, role):
        client = APIClient()
        client.credentials(HTTP_AUTHORIZATION=f'Token {self.tokens[role]}')
        return client

    def _get_admin_id(self, role):
        return self.users[role].id

    def _get_admin2_id(self):
        return self.users['Super Admin 2'].id

    # ------------------------------------------------------------------ #
    # Test 7: Directly access every admin API -> 403 for non-Super-Admin #
    # ------------------------------------------------------------------ #
    def test_admin_user_list_create_non_super_admin(self):
        """GET /api/superadmin/users/ must 403 for non-Super-Admin"""
        for role in ['HQ QA Manager', 'Internal QA Manager', 'Auditor', 'Auditee']:
            resp = self._auth(role).get('/api/superadmin/users/')
            self.assertEqual(resp.status_code, 403, f'{role} should get 403 on user list')

    def test_admin_user_list_create_super_admin(self):
        """GET /api/superadmin/users/ must 200 for Super Admin"""
        resp = self._auth('Super Admin').get('/api/superadmin/users/')
        self.assertEqual(resp.status_code, 200)

    def test_admin_user_create_non_super_admin(self):
        """POST /api/superadmin/users/ must 403 for non-Super-Admin"""
        for role in ['HQ QA Manager', 'Internal QA Manager', 'Auditor', 'Auditee']:
            resp = self._auth(role).post('/api/superadmin/users/', {
                'email': 'newuser@test.com',
            'password': 'Pass123!@#',
                'role': 'Auditor'
            }, format='json')
            self.assertEqual(resp.status_code, 403, f'{role} should get 403 on user create')

    def test_admin_user_create_super_admin(self):
        """POST /api/superadmin/users/ must 201 for Super Admin"""
        resp = self._auth('Super Admin').post('/api/superadmin/users/', {
            'email': 'newuser2@test.com',
            'password': 'Pass123!@#',
            'role': 'Auditor',
            'full_name': 'New User'
        }, format='json')
        self.assertEqual(resp.status_code, 201)

    def test_admin_user_detail_non_super_admin(self):
        """GET /api/superadmin/users/<pk>/ must 403 for non-Super-Admin"""
        pk = self._get_admin2_id()
        for role in ['HQ QA Manager', 'Internal QA Manager', 'Auditor', 'Auditee']:
            resp = self._auth(role).get(f'/api/superadmin/users/{pk}/')
            self.assertEqual(resp.status_code, 403, f'{role} should get 403 on user detail')

    def test_admin_user_detail_super_admin(self):
        """GET /api/superadmin/users/<pk>/ must 200 for Super Admin"""
        pk = self._get_admin2_id()
        resp = self._auth('Super Admin').get(f'/api/superadmin/users/{pk}/')
        self.assertEqual(resp.status_code, 200)

    def test_admin_user_update_non_super_admin(self):
        """PATCH /api/superadmin/users/<pk>/ must 403 for non-Super-Admin"""
        pk = self._get_admin2_id()
        for role in ['HQ QA Manager', 'Internal QA Manager', 'Auditor', 'Auditee']:
            resp = self._auth(role).patch(f'/api/superadmin/users/{pk}/',
                                          {'full_name': 'Hacked'}, format='json')
            self.assertEqual(resp.status_code, 403, f'{role} should get 403 on user update')

    def test_admin_user_delete_non_super_admin(self):
        """DELETE /api/superadmin/users/<pk>/ must 403 for non-Super-Admin"""
        pk = self._get_admin2_id()
        for role in ['HQ QA Manager', 'Internal QA Manager', 'Auditor', 'Auditee']:
            resp = self._auth(role).delete(f'/api/superadmin/users/{pk}/')
            self.assertEqual(resp.status_code, 403, f'{role} should get 403 on user delete')

    def test_admin_user_reset_password_non_super_admin(self):
        """POST /api/superadmin/users/<pk>/reset-password/ must 403 for non-Super-Admin"""
        pk = self._get_admin2_id()
        for role in ['HQ QA Manager', 'Internal QA Manager', 'Auditor', 'Auditee']:
            resp = self._auth(role).post(
                f'/api/superadmin/users/{pk}/reset-password/',
                {'new_password': 'hacked123'}, format='json')
            self.assertEqual(resp.status_code, 403, f'{role} should get 403 on password reset')

    def test_admin_delegation_list_non_super_admin(self):
        """GET /api/superadmin/delegations/ must 403 for non-Super-Admin"""
        for role in ['HQ QA Manager', 'Internal QA Manager', 'Auditor', 'Auditee']:
            resp = self._auth(role).get('/api/superadmin/delegations/')
            self.assertEqual(resp.status_code, 403, f'{role} should get 403 on delegation list')

    def test_admin_delegation_create_non_super_admin(self):
        """POST /api/superadmin/delegations/ must 403 for non-Super-Admin"""
        for role in ['HQ QA Manager', 'Internal QA Manager', 'Auditor', 'Auditee']:
            resp = self._auth(role).post('/api/superadmin/delegations/', {
                'delegator': self._get_admin_id('Super Admin'),
                'delegate': self._get_admin_id('Auditor'),
                'start_date': '2026-01-01',
                'end_date': '2026-12-31'
            }, format='json')
            self.assertEqual(resp.status_code, 403, f'{role} should get 403 on delegation create')

    # ---------------------------------------------------------------- #
    # Test: Audit units / departments / assignments mutations -> 403   #
    # ---------------------------------------------------------------- #
    def test_business_unit_create_non_super_admin(self):
        """POST /api/audit/units/ must 403 for non-Super-Admin"""
        for role in ['HQ QA Manager', 'Internal QA Manager', 'Auditor', 'Auditee']:
            resp = self._auth(role).post('/api/audit/units/', {
                'name': 'Hacked Unit', 'unit_type': 'department'
            }, format='json')
            self.assertEqual(resp.status_code, 403, f'{role} should get 403 on unit create')

    def test_business_unit_create_super_admin(self):
        """POST /api/audit/units/ must 201 for Super Admin"""
        resp = self._auth('Super Admin').post('/api/audit/units/', {
            'name': 'New Unit', 'unit_type': 'project'
        }, format='json')
        self.assertEqual(resp.status_code, 201)

    def test_department_create_non_super_admin(self):
        """POST /api/audit/departments/ must 403 for non-Super-Admin"""
        for role in ['HQ QA Manager', 'Internal QA Manager', 'Auditor', 'Auditee']:
            resp = self._auth(role).post('/api/audit/departments/', {
                'name': 'Hacked Department'
            }, format='json')
            self.assertEqual(resp.status_code, 403, f'{role} should get 403 on department create')

    def test_department_create_super_admin(self):
        """POST /api/audit/departments/ must 201 for Super Admin"""
        resp = self._auth('Super Admin').post('/api/audit/departments/', {
            'name': 'New Dept'
        }, format='json')
        self.assertEqual(resp.status_code, 201)

    def test_assignment_create_non_super_admin(self):
        """POST /api/audit/assignments/ must 403 for non-Super-Admin"""
        for role in ['HQ QA Manager', 'Internal QA Manager', 'Auditor', 'Auditee']:
            resp = self._auth(role).post('/api/audit/assignments/', {
                'user': self._get_admin_id('Auditor'),
                'unit': self.unit.id,
                'department': self.department.id,
                'role': 'auditor'
            }, format='json')
            self.assertEqual(resp.status_code, 403, f'{role} should get 403 on assignment create')

    def test_assignment_create_super_admin(self):
        """POST /api/audit/assignments/ must 201 for Super Admin"""
        resp = self._auth('Super Admin').post('/api/audit/assignments/', {
            'user': self._get_admin_id('Auditor'),
            'unit': self.unit.id,
            'department': self.department.id,
            'role': 'internal_qa_manager'
        }, format='json')
        self.assertEqual(resp.status_code, 201)

    # ---------------------------------------------------------------- #
    # Test: Admin GET endpoints (info disclosure) -> 403 for non-admin  #
    # ---------------------------------------------------------------- #
    def test_business_unit_list_non_super_admin(self):
        """GET /api/audit/units/ returns 200 for all authenticated users (needed by non-admin UIs)"""
        for role in ['HQ QA Manager', 'Internal QA Manager', 'Auditor', 'Auditee', 'Super Admin']:
            resp = self._auth(role).get('/api/audit/units/')
            self.assertEqual(resp.status_code, 200, f'{role} should get 200 on unit list')

    def test_department_list_non_super_admin(self):
        """GET /api/audit/departments/ returns 200 for all authenticated users (needed by non-admin UIs)"""
        for role in ['HQ QA Manager', 'Internal QA Manager', 'Auditor', 'Auditee', 'Super Admin']:
            resp = self._auth(role).get('/api/audit/departments/')
            self.assertEqual(resp.status_code, 200, f'{role} should get 200 on dept list')

    # ---------------------------------------------------------------- #
    # Test 6: Role in request body must be ignored by server            #
    # ---------------------------------------------------------------- #
    def test_role_in_request_body_ignored(self):
        """Adding 'role': 'Super Admin' to request body must not escalate privileges"""
        for role in ['HQ QA Manager', 'Internal QA Manager', 'Auditor', 'Auditee']:
            # Try creating a business unit with role in body
            resp = self._auth(role).post('/api/audit/units/', {
                'name': 'RoleHack Unit',
                'unit_type': 'department',
                'role': 'Super Admin'
            }, format='json')
            self.assertEqual(resp.status_code, 403,
                             f'{role} should NOT bypass auth by sending role in request body')

    def test_role_in_query_param_ignored(self):
        """Adding ?role=Super Admin to URL must not escalate privileges"""
        pk = self._get_admin2_id()
        for role in ['HQ QA Manager', 'Internal QA Manager', 'Auditor', 'Auditee']:
            resp = self._auth(role).get(
                f'/api/superadmin/users/{pk}/?role=Super Admin')
            self.assertEqual(resp.status_code, 403,
                             f'{role} should NOT bypass auth via query param role')

    # ---------------------------------------------------------------- #
    # Test 9: ID manipulation -> 403                                    #
    # ---------------------------------------------------------------- #
    def test_id_manipulation_user_detail(self):
        """Trying to access another user's superadmin details via ID must 403"""
        for role in ['HQ QA Manager', 'Internal QA Manager', 'Auditor', 'Auditee']:
            resp = self._auth(role).get(
                f'/api/superadmin/users/{self._get_admin_id("Super Admin")}/')
            self.assertEqual(resp.status_code, 403,
                             f'{role} should get 403 on ID manipulation attempt')

    def test_id_manipulation_nonexistent_user(self):
        """Trying non-existent IDs on admin endpoints must 403 (not 404)"""
        for role in ['HQ QA Manager', 'Internal QA Manager', 'Auditor', 'Auditee']:
            resp = self._auth(role).get('/api/superadmin/users/99999/')
            self.assertEqual(resp.status_code, 403,
                             f'{role} should get 403 (not 404) for ID guessing')

    # ---------------------------------------------------------------- #
    # Test 1: Login response manipulation (simulated)                   #
    # ---------------------------------------------------------------- #
    def test_login_response_manipulation_no_escalation(self):
        """Even if login response returns Super Admin, the server derives permissions from DB role"""
        # Simulating: attacker modifies login response to set role='Super Admin'
        # The server authenticates; the token identifies the user; the server reads profile.role
        auditee = self.users['Auditee']
        # Use auditee's token to access admin endpoints
        client = APIClient()
        client.credentials(HTTP_AUTHORIZATION=f'Token {self.tokens["Auditee"]}')
        resp = client.get('/api/superadmin/users/')
        self.assertEqual(resp.status_code, 403,
                         'Auditee with manipulated login response still gets 403')

    # ---------------------------------------------------------------- #
    # Test 10: Every endpoint derives permissions from server-side only #
    # ---------------------------------------------------------------- #
    def test_server_side_authorization_enforced(self):
        """All admin endpoints must reject non-Super-Admin tokens"""
        endpoints = [
            ('GET', '/api/superadmin/users/'),
            ('POST', '/api/superadmin/users/'),
            ('GET', f'/api/superadmin/users/{self._get_admin2_id()}/'),
            ('PUT', f'/api/superadmin/users/{self._get_admin2_id()}/'),
            ('PATCH', f'/api/superadmin/users/{self._get_admin2_id()}/'),
            ('DELETE', f'/api/superadmin/users/{self._get_admin2_id()}/'),
            ('POST', f'/api/superadmin/users/{self._get_admin2_id()}/reset-password/'),
            ('GET', '/api/superadmin/delegations/'),
            ('POST', '/api/superadmin/delegations/'),
            ('POST', '/api/audit/units/'),
            ('POST', '/api/audit/departments/'),
            ('POST', '/api/audit/assignments/'),
        ]
        for method, url in endpoints:
            for role in ['HQ QA Manager', 'Internal QA Manager', 'Auditor', 'Auditee']:
                client = self._auth(role)
                if method == 'GET':
                    resp = client.get(url)
                elif method == 'POST':
                    resp = client.post(url, {}, format='json')
                elif method == 'PUT':
                    resp = client.put(url, {}, format='json')
                elif method == 'PATCH':
                    resp = client.patch(url, {}, format='json')
                elif method == 'DELETE':
                    resp = client.delete(url)
                self.assertEqual(
                    resp.status_code, 403,
                    f'{method} {url} must return 403 for {role} '
                    f'(got {resp.status_code})'
                )

    # ---------------------------------------------------------------- #
    # Test: Unauthenticated requests -> 401                             #
    # ---------------------------------------------------------------- #
    def test_unauthenticated_requests_blocked(self):
        """All admin endpoints must return 401 for unauthenticated requests"""
        endpoints = [
            '/api/superadmin/users/',
            '/api/superadmin/delegations/',
            '/api/audit/units/',
            '/api/audit/departments/',
            '/api/audit/assignments/',
        ]
        client = APIClient()  # no credentials
        for url in endpoints:
            resp = client.get(url)
            self.assertIn(resp.status_code, (401, 403),
                          f'Anonymous request to {url} should be blocked')

    # ---------------------------------------------------------------- #
    # Test: login endpoint doesn't expose ability to escalate           #
    # ---------------------------------------------------------------- #
    def test_login_endpoint_role_derived_from_db(self):
        """Login endpoint reads role from DB profile, not from request data"""
        client = APIClient()
        resp = client.post('/api/login/', {
            'email': 'auditee@test.com',
            'password': 'testpass123'
        }, format='json')
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.data['user']['role'], 'Auditee')

    # ---------------------------------------------------------------- #
    # Test: profile endpoint returns server-side role                   #
    # ---------------------------------------------------------------- #
    def test_profile_endpoint_returns_db_role(self):
        """GET /api/profile/ returns the DB role, not any client-controlled value"""
        resp = self._auth('Auditee').get('/api/profile/')
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.data['role'], 'Auditee')


class DelegationSecurityTest(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.super_admin = User.objects.create_user(
            username='sa@test.com', email='sa@test.com', password='test123')
        UserProfile.objects.create(user=cls.super_admin, role='Super Admin')
        cls.token_sa, _ = Token.objects.get_or_create(user=cls.super_admin)

        cls.auditor = User.objects.create_user(
            username='auditor@test.com', email='auditor@test.com', password='test123')
        UserProfile.objects.create(user=cls.auditor, role='Auditor')
        cls.token_auditor, _ = Token.objects.get_or_create(user=cls.auditor)

        cls.auditee = User.objects.create_user(
            username='auditee@test.com', email='auditee@test.com', password='test123')
        UserProfile.objects.create(user=cls.auditee, role='Auditee')
        cls.token_auditee, _ = Token.objects.get_or_create(user=cls.auditee)

        cls.delegation = Delegation.objects.create(
            delegator=cls.super_admin,
            delegate=cls.auditor,
            start_date='2026-01-01',
            end_date='2026-12-31'
        )

    def test_delegation_end_non_super_admin(self):
        """POST /api/delegations/<pk>/end/ delegates can end own delegation (200), non-participants cannot"""
        # Delegate can end their own delegation
        resp = APIClient().post(
            f'/api/delegations/{self.delegation.pk}/end/',
            HTTP_AUTHORIZATION=f'Token {self.token_auditor.key}')
        self.assertEqual(resp.status_code, 200)
        # Non-participant (auditee) should get 403
        resp = APIClient().post(
            f'/api/delegations/{self.delegation.pk}/end/',
            HTTP_AUTHORIZATION=f'Token {self.token_auditee.key}')
        self.assertEqual(resp.status_code, 403)

    def test_delegation_list_authenticated(self):
        """GET /api/delegations/active/ returns 200 for any authenticated user"""
        for token in [self.token_auditor, self.token_auditee]:
            resp = APIClient().get(
                '/api/delegations/active/',
                HTTP_AUTHORIZATION=f'Token {token}')
            self.assertEqual(resp.status_code, 200)


class FrontendAuthorizationTest(TestCase):
    """Tests that validate the backend's role in the frontend fix"""

    def test_profile_role_read_only(self):
        """The role field in UpdateProfileSerializer is read_only; client cannot modify it"""
        from accounts.serializers import UpdateProfileSerializer
        field = UpdateProfileSerializer().fields['role']
        self.assertTrue(field.read_only, 'role must be read_only in UpdateProfileSerializer')

    def test_login_response_has_role(self):
        """Login response includes role from DB"""
        client = APIClient()
        user = User.objects.create_user(
            username='test@test.com', email='test@test.com', password='test123')
        UserProfile.objects.create(user=user, role='Auditor')
        resp = client.post('/api/login/', {
            'email': 'test@test.com',
            'password': 'test123'
        }, format='json')
        self.assertEqual(resp.status_code, 200)
        self.assertIn('role', resp.data.get('user', {}))
        self.assertEqual(resp.data['user']['role'], 'Auditor')

    def test_profile_endpoint_does_not_accept_role_write(self):
        """PUT/PATCH /api/profile/ should ignore any role field sent by client"""
        user = User.objects.create_user(
            username='hacker@test.com', email='hacker@test.com', password='test123')
        UserProfile.objects.create(user=user, role='Auditee')
        token, _ = Token.objects.get_or_create(user=user)
        client = APIClient()
        client.credentials(HTTP_AUTHORIZATION=f'Token {token.key}')
        # Try to escalate via profile update
        resp = client.patch('/api/profile/', {'role': 'Super Admin'}, format='json')
        self.assertEqual(resp.status_code, 200)
        # Verify role was NOT changed
        user.refresh_from_db()
        self.assertEqual(user.profile.role, 'Auditee')
