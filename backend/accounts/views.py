import time, secrets, hmac, logging
from datetime import date, timedelta
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.authtoken.models import Token
from rest_framework.views import APIView
from rest_framework.throttling import ScopedRateThrottle
from django.contrib.auth import authenticate
from django.contrib.auth.models import User
from django.utils import timezone
from django.core.signing import TimestampSigner, SignatureExpired, BadSignature
from django.core.cache import cache
from .models import Delegation, Notification
from django.core.mail import send_mail
from django.contrib.auth.tokens import default_token_generator
from django.utils.http import urlsafe_base64_encode, urlsafe_base64_decode
from django.utils.encoding import force_bytes, force_str
from django.conf import settings
from .serializers import (
    RegisterSerializer, 
    UserSerializer, 
    ChangePasswordSerializer, 
    UpdateProfileSerializer
)
from .permissions import CanViewPersonnel

security_logger = logging.getLogger('accounts.security')


def get_client_ip(request):
    """Extract client IP from X-Forwarded-For header or REMOTE_ADDR."""
    xff = request.META.get('HTTP_X_FORWARDED_FOR')
    if xff:
        return xff.split(',')[0].strip()
    return request.META.get('REMOTE_ADDR', '0.0.0.0')


def get_login_cache():
    """Return the login rate-limit cache (file-backed for cross-process sharing)."""
    from django.core.cache import caches
    return caches['login_rate_limit']


def check_ip_rate_limit(ip, max_attempts=None, window=None):
    """Check per-IP rate limit using file-backed cache. Returns (allowed, retry_after_seconds)."""
    if max_attempts is None:
        max_attempts = getattr(settings, 'LOGIN_IP_MAX_ATTEMPTS', 20)
    if window is None:
        window = getattr(settings, 'LOGIN_IP_WINDOW_SECONDS', 600)

    login_cache = get_login_cache()
    key = f'login_ip_{ip}'
    data = login_cache.get(key)
    now = time.time()

    if data is None:
        login_cache.set(key, {'count': 1, 'window_start': now}, window)
        return True, 0

    count = data['count']
    window_start = data['window_start']

    if now - window_start > window:
        login_cache.set(key, {'count': 1, 'window_start': now}, window)
        return True, 0

    if count >= max_attempts:
        retry_after = int(window - (now - window_start)) + 1
        return False, retry_after

    data['count'] = count + 1
    remaining_ttl = int(window - (now - window_start))
    login_cache.set(key, data, max(remaining_ttl, 1))
    return True, 0


def check_account_lockout(profile):
    """Check if account is locked. Returns (is_locked, retry_after_seconds)."""
    if profile.locked_until and profile.locked_until > timezone.now():
        retry_after = int((profile.locked_until - timezone.now()).total_seconds()) + 1
        return True, retry_after
    return False, 0


def get_lockout_key(identifier):
    """Get cache key for tracking progressive delay state per email."""
    return f'login_delay_{identifier.lower()}'


def generate_captcha(context='login'):
    """Generate a math challenge tied to a specific endpoint context.
    Returns challenge text, signed token, and a cache key for single-use enforcement."""
    a = secrets.randbelow(90) + 10
    b = secrets.randbelow(90) + 10
    answer = str(a + b)
    signer = TimestampSigner()
    token = signer.sign(f'{context}:{answer}')
    token_id = signer.sign(token)
    cache.set(f'captcha_used_{token_id}', False, 300)
    return {"challenge": f"What is {a} + {b}?", "token": token, "token_id": token_id}


def validate_captcha(answer, token, token_id=None, context='login'):
    """Validate a CAPTCHA answer against its signed token (5 min expiry).
    Enforces single-use via cache and ties token to a specific endpoint context."""
    if not answer or not token:
        return False
    signer = TimestampSigner()
    try:
        expected_with_context = signer.unsign(token, max_age=300)
    except (SignatureExpired, BadSignature):
        return False
    if ':' not in expected_with_context:
        return False
    token_context, expected = expected_with_context.split(':', 1)
    if token_context != context:
        return False
    answer_correct = hmac.compare_digest(answer.strip(), expected)
    if not answer_correct:
        return False
    if token_id:
        use_key = f'captcha_used_{token_id}'
        if cache.get(use_key) is None:
            return False
        cache.delete(use_key)
    return True

class RegisterView(generics.CreateAPIView):
    queryset = User.objects.all()
    permission_classes = (permissions.AllowAny,)
    serializer_class = RegisterSerializer
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'login'

    def post(self, request, *args, **kwargs):
        captcha_answer = request.data.get("captcha_answer", "")
        captcha_token = request.data.get("captcha_token", "")
        captcha_token_id = request.data.get("captcha_token_id", "")
        if not validate_captcha(captcha_answer, captcha_token, captcha_token_id, context='register'):
            return Response(
                {"captcha_required": True, "message": "CAPTCHA verification failed."},
                status=status.HTTP_400_BAD_REQUEST
            )
        serializer = self.get_serializer(data=request.data)
        if serializer.is_valid():
            user = serializer.save()
            token, created = Token.objects.get_or_create(user=user)
            return Response({
                "user": UserSerializer(user, context=self.get_serializer_context()).data,
                "token": token.key
            }, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

class LoginView(generics.GenericAPIView):
    permission_classes = (permissions.AllowAny,)
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'login'
    authentication_classes = []  # No auth required for login

    def post(self, request, *args, **kwargs):
        email = request.data.get("email", "")
        password = request.data.get("password", "")
        role = request.data.get("role")
        client_ip = get_client_ip(request)

        # ── Per-IP rate limit (separate from account lockout) ──
        ip_allowed, ip_retry = check_ip_rate_limit(client_ip)
        if not ip_allowed:
            security_logger.warning(
                'IP rate limit exceeded: ip=%s email=%s', client_ip, email
            )
            return Response(
                {"message": "Too many login attempts. Please try again later."},
                status=status.HTTP_429_TOO_MANY_REQUESTS,
                headers={'Retry-After': str(ip_retry)}
            )

        # ── Look up user and profile ──
        GENERIC_MSG = "Invalid email or password."
        try:
            user_obj = User.objects.get(email=email)
            profile = user_obj.profile
        except (User.DoesNotExist, User.profile.RelatedObjectDoesNotExist):
            time.sleep(0.5)
            security_logger.warning(
                'Failed login (unknown email): ip=%s email=%s', client_ip, email
            )
            return Response(
                {"message": GENERIC_MSG},
                status=status.HTTP_401_UNAUTHORIZED
            )

        # ── Account lockout check ──
        is_locked, lockout_retry = check_account_lockout(profile)
        if is_locked:
            security_logger.warning(
                'Login blocked (account locked): ip=%s email=%s retry_after=%s',
                client_ip, email, lockout_retry
            )
            return Response(
                {"message": GENERIC_MSG},
                status=status.HTTP_429_TOO_MANY_REQUESTS,
                headers={'Retry-After': str(lockout_retry)}
            )

        # ── CAPTCHA check: require after threshold ──
        if profile.failed_login_attempts >= settings.LOGIN_CAPTCHA_THRESHOLD:
            captcha_answer = request.data.get("captcha_answer", "")
            captcha_token = request.data.get("captcha_token", "")
            captcha_token_id = request.data.get("captcha_token_id", "")
            if not validate_captcha(captcha_answer, captcha_token, captcha_token_id, context='login'):
                return Response(
                    {"message": GENERIC_MSG, "captcha_required": True},
                    status=status.HTTP_400_BAD_REQUEST
                )

        # ── Progressive delay ──
        if profile.failed_login_attempts > 0:
            delay = min(
                profile.failed_login_attempts * settings.LOGIN_PROGRESSIVE_DELAY_BASE_SECONDS,
                5.0
            )
            time.sleep(delay)

        # ── Authenticate ──
        user = authenticate(username=user_obj.username, password=password)
        if user:
            # Reset failed attempts on successful login
            was_locked = profile.failed_login_attempts > 0
            profile.failed_login_attempts = 0
            profile.locked_until = None
            profile.last_failed_login = None
            profile.last_activity = timezone.now()
            profile.save(update_fields=['failed_login_attempts', 'locked_until', 'last_failed_login', 'last_activity'])

            # Clear IP rate-limit counter on successful login
            ip_key = f'login_ip_{client_ip}'
            get_login_cache().delete(ip_key)

            if was_locked:
                security_logger.info(
                    'Successful login after failures: ip=%s email=%s',
                    client_ip, email
                )

            user.last_login = timezone.now()
            user.save(update_fields=['last_login'])
            token, _ = Token.objects.get_or_create(user=user)
            return Response({
                "user": UserSerializer(user).data,
                "token": token.key
            })

        # ── Failed login — increment counter and check lockout ──
        profile.failed_login_attempts += 1
        profile.last_failed_login = timezone.now()
        locked_now = False
        if profile.failed_login_attempts >= settings.ACCOUNT_LOCKOUT_ATTEMPTS:
            profile.locked_until = timezone.now() + timedelta(
                minutes=settings.ACCOUNT_LOCKOUT_DURATION_MINUTES
            )
            locked_now = True
        profile.save(update_fields=[
            'failed_login_attempts', 'locked_until', 'last_failed_login'
        ])

        if locked_now:
            lockout_seconds = settings.ACCOUNT_LOCKOUT_DURATION_MINUTES * 60
            security_logger.warning(
                'Account locked after %d failures: ip=%s email=%s lockout_seconds=%d',
                profile.failed_login_attempts, client_ip, email, lockout_seconds
            )
            return Response(
                {"message": GENERIC_MSG},
                status=status.HTTP_429_TOO_MANY_REQUESTS,
                headers={'Retry-After': str(lockout_seconds)}
            )

        resp = {"message": GENERIC_MSG}
        if profile.failed_login_attempts >= settings.LOGIN_CAPTCHA_THRESHOLD:
            resp["captcha_required"] = True
        return Response(resp, status=status.HTTP_401_UNAUTHORIZED)

class CaptchaChallengeView(APIView):
    permission_classes = (permissions.AllowAny,)
    authentication_classes = []
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'captcha_challenge'

    def get(self, request):
        context = request.query_params.get('context', 'login')
        if context not in ('login', 'register', 'password_reset'):
            context = 'login'
        return Response(generate_captcha(context))

class ProfileView(generics.RetrieveUpdateAPIView):
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = UpdateProfileSerializer

    def get_object(self):
        user = self.request.user
        if not hasattr(user, 'profile'):
            from .models import UserProfile
            UserProfile.objects.create(user=user, role='Auditee', full_name=user.email)
        return user
class ChangePasswordView(APIView):
    permission_classes = (permissions.AllowAny,) # AllowAny for "Forgot Password" flow if email provided

    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data)
        if serializer.is_valid():
            email = serializer.validated_data.get('email')
            old_password = serializer.validated_data.get('old_password')
            new_password = serializer.validated_data.get('new_password')

            if email:
                try:
                    user = User.objects.get(email=email)
                except User.DoesNotExist:
                    return Response({"message": "User not found"}, status=status.HTTP_404_NOT_FOUND)
            else:
                if not request.user.is_authenticated:
                    return Response({"message": "Authentication required"}, status=status.HTTP_401_UNAUTHORIZED)
                user = request.user

            if not user.check_password(old_password):
                return Response({"old_password": ["Wrong password."]}, status=status.HTTP_400_BAD_REQUEST)

            if new_password == old_password:
                return Response({"new_password": ["New password must be different from current password."]}, status=status.HTTP_400_BAD_REQUEST)

            if new_password != new_password.strip():
                return Response({"new_password": ["Password must not contain leading or trailing spaces."]}, status=status.HTTP_400_BAD_REQUEST)

            from django.contrib.auth.password_validation import validate_password
            from django.core.exceptions import ValidationError
            try:
                validate_password(new_password, user=user)
            except ValidationError as e:
                return Response({"new_password": e.messages}, status=status.HTTP_400_BAD_REQUEST)

            # Save old password hash to history before changing
            from .models import save_password_history
            save_password_history(user)

            user.set_password(new_password)
            user.save()
            # Invalidate all existing tokens — force re-login
            Token.objects.filter(user=user).delete()
            return Response({"message": "Password updated successfully"}, status=status.HTTP_200_OK)
        
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

class LogoutView(APIView):
    permission_classes = (permissions.IsAuthenticated,)

    def post(self, request):
        Token.objects.filter(user=request.user).delete()
        return Response({"message": "Logged out successfully"}, status=status.HTTP_200_OK)

GENERIC_MSG = 'If an account with that email exists, we have sent a password reset link.'


class RequestPasswordResetEmail(APIView):
    permission_classes = (permissions.AllowAny,)
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'reset_email'

    def handle_exception(self, exc):
        from rest_framework.exceptions import Throttled
        if isinstance(exc, Throttled):
            return Response(
                {'message': GENERIC_MSG},
                status=status.HTTP_429_TOO_MANY_REQUESTS,
                headers={'Retry-After': str(int(exc.wait)) if exc.wait else '60'}
            )
        return super().handle_exception(exc)

    def post(self, request):
        email = request.data.get('email', '')

        # Per-email cooldown
        cooldown_key = f'pwdrst_cd_{email}'
        expiry = cache.get(cooldown_key)
        if expiry:
            remaining = expiry - time.time()
            if remaining > 0:
                return Response(
                    {'message': GENERIC_MSG},
                    status=status.HTTP_429_TOO_MANY_REQUESTS,
                    headers={'Retry-After': str(int(remaining))}
                )
            cache.delete(cooldown_key)

        # Per-email request count for CAPTCHA & progressive delay
        count_key = f'pwdrst_cnt_{email}'
        req_count = cache.get(count_key, 0)

        # CAPTCHA after repeated requests
        if req_count >= settings.RESET_EMAIL_CAPTCHA_THRESHOLD:
            captcha_answer = request.data.get("captcha_answer", "")
            captcha_token = request.data.get("captcha_token", "")
            captcha_token_id = request.data.get("captcha_token_id", "")
            if not validate_captcha(captcha_answer, captcha_token, captcha_token_id, context='password_reset'):
                return Response(
                    {'message': GENERIC_MSG},
                    status=status.HTTP_400_BAD_REQUEST
                )

        # Progressive delay
        if req_count > 0:
            delay = min(
                req_count * settings.RESET_EMAIL_PROGRESSIVE_DELAY_BASE,
                5.0
            )
            time.sleep(delay)

        # Send email if account exists
        if User.objects.filter(email=email).exists():
            user = User.objects.get(email=email)
            uidb64 = urlsafe_base64_encode(force_bytes(user.pk))
            token = default_token_generator.make_token(user)
            reset_url = f"{request.scheme}://{request.get_host()}/reset-password-confirm?uid={uidb64}&token={token}"
            send_mail(
                subject="Reset Your Password - QMAP",
                message=f"Hello,\n\nClick the link below to reset your password:\n{reset_url}\n\nIf you did not request this, please ignore this email.",
                from_email=settings.EMAIL_HOST_USER,
                recipient_list=[email],
                fail_silently=False,
            )

        # Set per-email cooldown
        cooldown_seconds = settings.RESET_EMAIL_COOLDOWN_SECONDS
        cache.set(cooldown_key, time.time() + cooldown_seconds, cooldown_seconds)

        # Increment request count (reset after 1 hour of inactivity)
        cache.set(count_key, req_count + 1, 3600)

        return Response({'message': GENERIC_MSG}, status=status.HTTP_200_OK)

class ResetPasswordConfirm(APIView):
    permission_classes = (permissions.AllowAny,)

    def post(self, request):
        uidb64 = request.data.get('uidb64')
        token = request.data.get('token')
        new_password = request.data.get('new_password')
        confirm_password = request.data.get('confirm_password')

        if not uidb64 or not token:
            return Response({'message': 'Missing reset token or user ID in the link.'}, status=status.HTTP_400_BAD_REQUEST)

        if not new_password or not confirm_password:
            return Response({'message': 'Both password fields are required.'}, status=status.HTTP_400_BAD_REQUEST)

        if new_password != confirm_password:
            return Response({'message': 'Passwords do not match.'}, status=status.HTTP_400_BAD_REQUEST)

        from django.contrib.auth.password_validation import validate_password
        from django.core.exceptions import ValidationError
        try:
            validate_password(new_password)
        except ValidationError as e:
            return Response({'message': ' '.join(e.messages)}, status=status.HTTP_400_BAD_REQUEST)

        try:
            uid = force_str(urlsafe_base64_decode(uidb64))
            user = User.objects.get(pk=uid)
        except (TypeError, ValueError, OverflowError, User.DoesNotExist):
            return Response({'message': 'The reset link is invalid. Please request a new one.'}, status=status.HTTP_400_BAD_REQUEST)

        if not default_token_generator.check_token(user, token):
            return Response({'message': 'This reset link has expired or already been used. Please request a new one.'}, status=status.HTTP_400_BAD_REQUEST)

        user.set_password(new_password)
        user.save()
        from .models import save_password_history
        save_password_history(user)
        # Invalidate all existing tokens
        Token.objects.filter(user=user).delete()

        return Response({'message': 'Password has been reset successfully. You can now log in with your new password.'}, status=status.HTTP_200_OK)

def _get_authorized_user_ids(user, role):
    """Return set of user IDs the requesting user is authorized to see, based on
    business-unit assignments (UserContextProfile / ProjectAssignment) and
    AuditSlot relationships."""
    from .models import UserProfile
    from context_audit.models import UserContextProfile, ProjectAssignment, AuditSlot

    if role in ('Super Admin', 'HQ QA Manager'):
        return None  # None means unrestricted

    unit_ids = set()

    # 1. Units from context profiles
    unit_ids.update(
        UserContextProfile.objects.filter(
            user=user, unit__isnull=False
        ).values_list('unit_id', flat=True)
    )

    # 2. Units from project assignments
    unit_ids.update(
        ProjectAssignment.objects.filter(
            user=user, unit__isnull=False
        ).values_list('unit_id', flat=True)
    )

    # 3. Units from AuditSlot assignments (auditor names stored as strings)
    user_email = user.email.lower()
    user_full_name = (user.profile.full_name or '').strip().lower()
    slot_unit_ids = set()
    for slot in AuditSlot.objects.filter(is_active=True).exclude(business_unit__isnull=True):
        auditor_names = [a.strip().lower() for a in (slot.auditor or []) if isinstance(a, str)]
        if user_email in auditor_names or user_full_name in auditor_names:
            slot_unit_ids.add(slot.business_unit_id)
    unit_ids.update(slot_unit_ids)

    if not unit_ids:
        return set()  # empty = no access

    # Collect all user IDs present in those units via either table
    ucp_ids = UserContextProfile.objects.filter(
        unit_id__in=unit_ids
    ).values_list('user_id', flat=True)
    pa_ids = ProjectAssignment.objects.filter(
        unit_id__in=unit_ids
    ).values_list('user_id', flat=True)
    return set(list(ucp_ids) + list(pa_ids))


class AuditorListView(APIView):
    permission_classes = (permissions.IsAuthenticated, CanViewPersonnel)

    def get(self, request):
        from .models import UserProfile
        role = request.user.profile.role
        auditor_profiles = UserProfile.objects.select_related('user').filter(role__in=['Auditor', 'Internal QA Manager'])

        authorized_ids = _get_authorized_user_ids(request.user, role)
        if authorized_ids is not None:
            auditor_profiles = auditor_profiles.filter(user_id__in=list(authorized_ids))

        data = [{
            'email': p.user.email,
            'full_name': p.full_name or p.user.email
        } for p in auditor_profiles]
        return Response(data)

class AuditeeListView(APIView):
    permission_classes = (permissions.IsAuthenticated, CanViewPersonnel)

    def get(self, request):
        from .models import UserProfile
        role = request.user.profile.role
        auditee_profiles = UserProfile.objects.select_related('user').filter(role='Auditee')

        authorized_ids = _get_authorized_user_ids(request.user, role)
        if authorized_ids is not None:
            auditee_profiles = auditee_profiles.filter(user_id__in=list(authorized_ids))

        data = [{
            'email': p.user.email,
            'full_name': p.full_name or p.user.email,
            'unit_name': p.unit_name
        } for p in auditee_profiles]
        return Response(data)

from .serializers import NotificationSerializer
class NotificationListView(generics.ListAPIView):
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = NotificationSerializer

    def get_queryset(self):
        return self.request.user.notifications.all().order_by('-created_at')

class CreateNotificationView(APIView):
    permission_classes = (permissions.IsAuthenticated,)
    
    def post(self, request):
        email = request.data.get('email')
        message = request.data.get('message')
        try:
            user = User.objects.get(email=email)
            from .models import Notification
            Notification.objects.create(user=user, message=message)
            return Response({'message': 'Notification created'}, status=status.HTTP_201_CREATED)
        except User.DoesNotExist:
            return Response({'message': 'User not found'}, status=status.HTTP_404_NOT_FOUND)

class MarkNotificationReadView(APIView):
    permission_classes = (permissions.IsAuthenticated,)
    
    def post(self, request, pk):
        from .models import Notification
        try:
            notif = Notification.objects.get(pk=pk, user=request.user)
            notif.is_read = True
            notif.save()
            return Response({'message': 'Marked as read'})
        except Notification.DoesNotExist:
            return Response({'message': 'Notification not found'}, status=status.HTTP_404_NOT_FOUND)


class ActiveDelegationsView(APIView):
    permission_classes = (permissions.IsAuthenticated,)

    def get(self, request):
        today = date.today()
        delegations = Delegation.objects.filter(
            delegate=request.user,
            status='active',
            end_date__gte=today
        ).select_related('delegator__profile').order_by('-created_at')
        data = [{
            'id': d.id,
            'delegator_id': d.delegator.id,
            'delegator_name': d.delegator.profile.full_name or d.delegator.email,
            'delegator_role': d.delegator.profile.role,
            'delegator_email': d.delegator.email,
            'delegate_role': request.user.profile.role,
            'start_date': d.start_date.isoformat(),
            'end_date': d.end_date.isoformat(),
            'is_active': d.start_date <= today <= d.end_date,
            'is_upcoming': d.start_date > today,
        } for d in delegations]
        return Response(data)


class EndDelegationView(APIView):
    permission_classes = (permissions.IsAuthenticated,)

    def post(self, request, pk):
        try:
            delegation = Delegation.objects.get(pk=pk)
        except Delegation.DoesNotExist:
            return Response({'message': 'Delegation not found.'}, status=status.HTTP_404_NOT_FOUND)

        if delegation.delegate != request.user:
            return Response({'message': 'You can only end your own delegations.'}, status=status.HTTP_403_FORBIDDEN)

        if delegation.status != 'active':
            return Response({'message': 'Delegation is not active.'}, status=status.HTTP_400_BAD_REQUEST)

        delegation.status = 'expired'
        delegation.save(update_fields=['status'])

        delegator_name = delegation.delegator.profile.full_name or delegation.delegator.email
        Notification.objects.create(
            user=delegation.delegate,
            message=f"You have ended your delegation from {delegator_name} (role: {delegation.delegator.profile.role}). Period: {delegation.start_date} to {delegation.end_date}."
        )

        return Response({'message': 'Delegation ended successfully.'})

