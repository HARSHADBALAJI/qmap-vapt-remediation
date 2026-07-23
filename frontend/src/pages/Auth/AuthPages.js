import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import styled, { keyframes } from 'styled-components';
import { Eye, EyeOff } from 'lucide-react';
import { useAudit } from '../../context/AuditContext';
import API from '../../api/axios';
import { getRoleByEmail } from '../../data/roleMapping';
import ltLogo from '../../assets/lt_logo.png';
import { useDynamicMasterData } from '../../hooks/useDynamicMasterData';

// ─── Animations ───────────────────────────────────────────────────────────────
const fadeIn = keyframes`
  from { opacity: 0; transform: translateY(16px); }
  to   { opacity: 1; transform: translateY(0); }
`;

// ─── Page wrapper ─────────────────────────────────────────────────────────────
const PageWrapper = styled.div`
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #cef0f7 0%, #e8f8fc 30%, #f5fbff 60%, #ffffff 100%);
  font-family: 'Segoe UI', system-ui, sans-serif;
`;

// ─── White card ───────────────────────────────────────────────────────────────
const Card = styled.div`
  background: #ffffff;
  border-radius: 16px;
  box-shadow: 0 4px 32px rgba(0, 0, 0, 0.10);
  padding: 40px 40px 40px;
  width: 100%;
  max-width: 440px;
  display: flex;
  flex-direction: column;
  align-items: center;
  animation: ${fadeIn} 0.4s ease;
`;

const LTLogo = () => (
  <div 
    style={{ 
      width: '100%', 
      height: '65px', 
      backgroundImage: 'url("/lt_logo.png")',
      backgroundSize: 'contain',
      backgroundPosition: 'center',
      backgroundRepeat: 'no-repeat',
      display: 'block'
    }} 
    role="img"
    aria-label="L&T Logo"
  />
);

const LogoWrapper = styled.div`
  margin-bottom: 20px;
`;

const Title = styled.h2`
  color: #1565c0;
  font-size: 1.6rem;
  font-weight: 700;
  margin: 0 0 28px;
  letter-spacing: -0.3px;
`;

const Form = styled.form`
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 14px;
`;

const InputWrapper = styled.div`
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 4px;
`;

const PasswordContainer = styled.div`
  position: relative;
  width: 100%;
`;

const PasswordToggle = styled.button`
  position: absolute;
  right: 12px;
  top: 50%;
  transform: translateY(-50%);
  background: none;
  border: none;
  cursor: pointer;
  color: #5a6a7a;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 4px;

  &:hover {
    color: #1565c0;
  }
`;

const Input = styled.input`
  width: 100%;
  padding: 13px ${({ $hasIcon }) => $hasIcon ? '40px' : '16px'} 13px 16px;
  border: 1.5px solid ${({ $error }) => ($error ? '#d32f2f' : '#d0d8e8')};
  border-radius: 10px;
  background: #f8f9ff;
  font-size: 0.95rem;
  color: #1a2332;
  outline: none;
  box-sizing: border-box;
  transition: border-color 0.2s;

  &::placeholder {
    color: #9eaabf;
  }

  &:focus {
    border-color: ${({ $error }) => ($error ? '#d32f2f' : '#1565c0')};
    background: #ffffff;
  }
`;

const Select = styled.select`
  width: 100%;
  padding: 13px 16px;
  border: 1.5px solid ${({ $error }) => ($error ? '#d32f2f' : '#d0d8e8')};
  border-radius: 10px;
  background: #f8f9ff;
  font-size: 0.95rem;
  color: #1a2332;
  outline: none;
  box-sizing: border-box;
  transition: border-color 0.2s;
  cursor: pointer;

  &:focus {
    border-color: ${({ $error }) => ($error ? '#d32f2f' : '#1565c0')};
    background: #ffffff;
  }
`;

const ErrorText = styled.span`
  color: #d32f2f;
  font-size: 0.78rem;
  padding-left: 4px;
`;

const CaptchaLabel = styled.div`
  font-size: 0.88rem;
  font-weight: 600;
  color: #1565c0;
  margin-bottom: 6px;
  padding: 8px 10px;
  background: #e3f2fd;
  border-radius: 8px;
  text-align: center;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
`;

const RefreshBtn = styled.button`
  background: none;
  border: none;
  cursor: pointer;
  font-size: 1.1rem;
  color: #1565c0;
  padding: 0 4px;
  line-height: 1;
  &:hover { color: #0d47a1; }
`;

const ServerError = styled.div`
  background: ${props => props.$success ? '#e8f5e9' : '#ffebee'};
  color: ${props => props.$success ? '#2e7d32' : '#c62828'};
  padding: 10px;
  border-radius: 8px;
  font-size: 0.85rem;
  width: 100%;
  margin-bottom: 14px;
  text-align: center;
  border: 1px solid ${props => props.$success ? '#c8e6c9' : '#ffcdd2'};
`;

const SubmitButton = styled.button`
  width: 100%;
  padding: 14px;
  background: #1565c0;
  color: #ffffff;
  border: none;
  border-radius: 10px;
  font-size: 1rem;
  font-weight: 600;
  cursor: pointer;
  margin-top: 6px;
  transition: background 0.2s, transform 0.1s;
  display: flex;
  justify-content: center;
  align-items: center;

  &:hover {
    background: #0d47a1;
  }

  &:disabled {
    background: #9eaabf;
    cursor: not-allowed;
  }

  &:active {
    transform: scale(0.99);
  }
`;

const FooterText = styled.p`
  margin: 14px 0 0;
  font-size: 0.88rem;
  color: #5a6a7a;
  text-align: center;
`;

const LinkButton = styled.span`
  color: #1565c0;
  cursor: pointer;
  font-weight: 500;
  text-decoration: none;

  &:hover {
    text-decoration: underline;
  }
`;

const validateEmail = (email) => {
  return String(email)
    .toLowerCase()
    .match(
      /^(([^<>()[\]\\.,;:\s@"]+(\.[^<>()[\]\\.,;:\s@"]+)*)|(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/
    );
};

const validatePassword = (password) => {
  const hasUpperCase = /[A-Z]/.test(password);
  const hasLowerCase = /[a-z]/.test(password);
  const hasDigit = /\d/.test(password);
  const hasSpecial = /[!@#$%^&*(),.?":{}|<>~`_\-+=\[\]\\;\'\/]/.test(password);
  return password.length >= 8 && hasUpperCase && hasLowerCase && hasDigit && hasSpecial;
};

export const LoginPage = () => {
  const navigate = useNavigate();
  const { refreshContexts, switchRole } = useAudit();
  const [form, setForm] = useState({ username: '', password: '', captcha_answer: '' });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [captchaRequired, setCaptchaRequired] = useState(false);
  const [captchaChallenge, setCaptchaChallenge] = useState('');
  const [captchaToken, setCaptchaToken] = useState('');
  const [captchaTokenId, setCaptchaTokenId] = useState('');

  const fetchCaptcha = async () => {
    try {
      const res = await API.get('/captcha-challenge/?context=login');
      setCaptchaChallenge(res.data.challenge);
      setCaptchaToken(res.data.token);
      setCaptchaTokenId(res.data.token_id);
      setCaptchaRequired(true);
    } catch {
      setCaptchaChallenge('Security check unavailable. Please try again.');
    }
  };

  const validate = () => {
    const newErrors = {};
    if (!form.username.trim()) {
      newErrors.username = 'Email is required.';
    } else if (!validateEmail(form.username)) {
      newErrors.username = 'Please enter a valid email address.';
    }
    
    if (!form.password) {
      newErrors.password = 'Password is required.';
    }

    if (captchaRequired && !form.captcha_answer.trim()) {
      newErrors.captcha_answer = 'CAPTCHA answer is required.';
    }

    return newErrors;
  };

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    if (errors[e.target.name]) {
      setErrors({ ...errors, [e.target.name]: '' });
    }
    setServerError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }
    
    setLoading(true);
    setServerError('');
    try {
      const payload = {
        email: form.username,
        password: form.password,
      };
      if (captchaRequired) {
        payload.captcha_answer = form.captcha_answer;
        payload.captcha_token = captchaToken;
        payload.captcha_token_id = captchaTokenId;
      }
      const response = await API.post('/login/', payload);
      const token = response.data.token;

      // Do NOT trust login response data — verify token server-side
      localStorage.setItem('token', token);
      let serverUser;
      try {
        const profileRes = await API.get('/profile/', {
          headers: { Authorization: `Token ${token}` }
        });
        serverUser = profileRes.data;
      } catch (_) {
        localStorage.removeItem('token');
        setServerError('Authentication failed. Please try again.');
        return;
      }

      setCaptchaRequired(false);
      setCaptchaChallenge('');
      setCaptchaToken('');
      setCaptchaTokenId('');
      setForm({ ...form, captcha_answer: '' });

      const dbRole = serverUser.role;
      const userEmail = serverUser.email;
      const refinedRole = getRoleByEmail(userEmail, dbRole);

      localStorage.setItem('isInternalQAManagerAccount', refinedRole.toLowerCase().includes('internal qa manager') ? 'true' : 'false');
      localStorage.setItem('userEmail', userEmail);
      localStorage.setItem('userName', serverUser.full_name || userEmail);
      localStorage.setItem('userUnit', serverUser.unit_name || "");
      if (serverUser.unit_name) {
        localStorage.setItem('backendUserUnit', serverUser.unit_name);
      }

      await refreshContexts();
      switchRole(dbRole);

      navigate('/dashboard');
    } catch (err) {
      const data = err.response?.data || {};
      setServerError(data.message || 'Something went wrong. Please try again.');
      if (data.captcha_required) {
        await fetchCaptcha();
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <PageWrapper>
      <Card>
        <LogoWrapper>
          <LTLogo />
        </LogoWrapper>
        <Title>Sign In</Title>
        {serverError && <ServerError>{serverError}</ServerError>}
        <Form onSubmit={handleSubmit} noValidate>
          <InputWrapper>
            <Input
              type="email"
              name="username"
              placeholder="Email Address"
              value={form.username}
              onChange={handleChange}
              $error={!!errors.username}
              autoComplete="username"
              disabled={loading}
            />
            {errors.username && <ErrorText>{errors.username}</ErrorText>}
          </InputWrapper>

          <InputWrapper>
            <PasswordContainer>
              <Input
                type={showPassword ? "text" : "password"}
                name="password"
                placeholder="Password"
                value={form.password}
                onChange={handleChange}
                $error={!!errors.password}
                $hasIcon={true}
                autoComplete="current-password"
                disabled={loading}
              />
              <PasswordToggle type="button" onClick={() => setShowPassword(!showPassword)}>
                {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
              </PasswordToggle>
            </PasswordContainer>
            {errors.password && <ErrorText>{errors.password}</ErrorText>}
          </InputWrapper>

          {captchaRequired && (
            <InputWrapper>
              <CaptchaLabel>
                {captchaChallenge}
                <RefreshBtn type="button" onClick={fetchCaptcha} title="Get new challenge">&#x21bb;</RefreshBtn>
              </CaptchaLabel>
              <Input
                type="text"
                name="captcha_answer"
                placeholder="Your answer"
                value={form.captcha_answer}
                onChange={handleChange}
                $error={!!errors.captcha_answer}
                disabled={loading}
                autoComplete="off"
              />
              {errors.captcha_answer && <ErrorText>{errors.captcha_answer}</ErrorText>}
            </InputWrapper>
          )}

          <SubmitButton type="submit" disabled={loading}>
            {loading ? 'Signing In...' : 'Sign In'}
          </SubmitButton>
        </Form>

        <FooterText>
          Forgot password?{' '}
          <LinkButton onClick={() => navigate('/forgot-password')}>Reset here</LinkButton>
        </FooterText>
      </Card>
    </PageWrapper>
  );
};

export const RegisterPage = () => {
  const navigate = useNavigate();
  const [form, setForm] = useState({ full_name: '', username: '', password: '' });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const validate = () => {
    const newErrors = {};
    if (!form.full_name.trim()) {
      newErrors.full_name = 'Full Name is required.';
    }
    if (!form.username.trim()) {
      newErrors.username = 'Email is required.';
    } else if (!validateEmail(form.username)) {
      newErrors.username = 'Please enter a valid email address.';
    }

    if (!form.password) {
      newErrors.password = 'Password is required.';
    } else if (!validatePassword(form.password)) {
      newErrors.password = 'Password must include at least one capital letter, one small letter, one number, and one special character (min 8 chars).';
    }


    
    return newErrors;
  };

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    if (errors[e.target.name]) {
      setErrors({ ...errors, [e.target.name]: '' });
    }
    setServerError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }
    
    setLoading(true);
    setServerError('');
    try {
      await API.post('/register/', {
        full_name: form.full_name,
        email: form.username,
        password: form.password
      });
      navigate('/login');
    } catch (err) {
      const data = err.response?.data;
      if (data) {
        const firstField = Object.keys(data)[0];
        const msg = Array.isArray(data[firstField]) ? data[firstField][0] : data.message || 'Registration failed.';
        setServerError(msg);
      } else {
        setServerError('Registration failed. Please check your connection.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <PageWrapper>
      <Card>
        <LogoWrapper>
          <LTLogo />
        </LogoWrapper>
        <Title>Activate Account</Title>
        {serverError && <ServerError>{serverError}</ServerError>}
        <Form onSubmit={handleSubmit} noValidate>
          <InputWrapper>
            <Input
              type="text"
              name="full_name"
              placeholder="Full Name"
              value={form.full_name}
              onChange={handleChange}
              $error={!!errors.full_name}
              disabled={loading}
            />
            {errors.full_name && <ErrorText>{errors.full_name}</ErrorText>}
          </InputWrapper>

          <InputWrapper>
            <Input
              type="email"
              name="username"
              placeholder="Email Address"
              value={form.username}
              onChange={handleChange}
              $error={!!errors.username}
              autoComplete="username"
              disabled={loading}
            />
            {errors.username && <ErrorText>{errors.username}</ErrorText>}
          </InputWrapper>

          <InputWrapper>
            <PasswordContainer>
              <Input
                type={showPassword ? "text" : "password"}
                name="password"
                placeholder="Password"
                value={form.password}
                onChange={handleChange}
                $error={!!errors.password}
                $hasIcon={true}
                autoComplete="new-password"
                disabled={loading}
              />
              <PasswordToggle type="button" onClick={() => setShowPassword(!showPassword)}>
                {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
              </PasswordToggle>
            </PasswordContainer>
            {errors.password && <ErrorText>{errors.password}</ErrorText>}
          </InputWrapper>



          <SubmitButton type="submit" disabled={loading}>
            {loading ? 'Activating...' : 'Activate Account'}
          </SubmitButton>
        </Form>

        <FooterText>
          Already have an account?{' '}
          <LinkButton onClick={() => navigate('/login')}>Sign In</LinkButton>
        </FooterText>
      </Card>
    </PageWrapper>
  );
};

export const ForgotPasswordPage = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [serverError, setServerError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [captchaRequired, setCaptchaRequired] = useState(false);
  const [captchaChallenge, setCaptchaChallenge] = useState('');
  const [captchaToken, setCaptchaToken] = useState('');
  const [captchaTokenId, setCaptchaTokenId] = useState('');
  const [captchaAnswer, setCaptchaAnswer] = useState('');
  const [captchaAnswerError, setCaptchaAnswerError] = useState('');

  const fetchCaptcha = async () => {
    try {
      const res = await API.get('/captcha-challenge/?context=password_reset');
      setCaptchaChallenge(res.data.challenge);
      setCaptchaToken(res.data.token);
      setCaptchaTokenId(res.data.token_id);
      setCaptchaRequired(true);
    } catch {
      setCaptchaChallenge('Security check unavailable. Please try again.');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim() || !validateEmail(email)) {
      setError('Please enter a valid email.');
      return;
    }
    if (captchaRequired && !captchaAnswer.trim()) {
      setCaptchaAnswerError('CAPTCHA answer is required.');
      return;
    }

    setLoading(true);
    setServerError('');
    setError('');
    setCaptchaAnswerError('');
    try {
      const payload = { email };
      if (captchaRequired) {
        payload.captcha_answer = captchaAnswer;
        payload.captcha_token = captchaToken;
        payload.captcha_token_id = captchaTokenId;
      }
      await API.post('/request-reset-email/', payload);
      setSuccessMsg('Check your email for the reset link!');
    } catch (err) {
      const apiMsg = err.response?.data?.message;
      const status = err.response?.status;
      if (status === 400 && !apiMsg) {
        fetchCaptcha();
      } else if (apiMsg) {
        setServerError(apiMsg);
      } else if (status === 500) {
        setServerError('The server could not send the email. Please contact your administrator.');
      } else {
        setServerError('Failed to send reset email. Check your network and try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <PageWrapper>
      <Card>
        <LogoWrapper>
          <LTLogo />
        </LogoWrapper>
        <Title>Reset Password</Title>
        {serverError && <ServerError>{serverError}</ServerError>}
        {successMsg && <ServerError $success>{successMsg}</ServerError>}
        
        {!successMsg ? (
          <Form onSubmit={handleSubmit}>
            <InputWrapper>
              <Input
                type="email"
                name="email"
                placeholder="Enter registered email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                $error={!!error}
                disabled={loading}
              />
              {error && <ErrorText>{error}</ErrorText>}
            </InputWrapper>
            {captchaRequired && (
              <InputWrapper>
                <CaptchaLabel>
                  {captchaChallenge}
                  <RefreshBtn type="button" onClick={fetchCaptcha} title="Get new challenge">&#x21bb;</RefreshBtn>
                </CaptchaLabel>
                <Input
                  type="text"
                  placeholder="Your answer"
                  value={captchaAnswer}
                  onChange={(e) => { setCaptchaAnswer(e.target.value); setCaptchaAnswerError(''); }}
                  $error={!!captchaAnswerError}
                  disabled={loading}
                  autoComplete="off"
                />
                {captchaAnswerError && <ErrorText>{captchaAnswerError}</ErrorText>}
              </InputWrapper>
            )}
            <SubmitButton type="submit" disabled={loading}>
              {loading ? 'Sending...' : 'Send Reset Link'}
            </SubmitButton>
            <FooterText>
              <LinkButton onClick={() => navigate('/login')}>Back to Log In</LinkButton>
            </FooterText>
          </Form>
        ) : (
          <FooterText>
            <LinkButton onClick={() => navigate('/login')}>Back to Log In</LinkButton>
          </FooterText>
        )}
      </Card>
    </PageWrapper>
  );
};

// ─── RESET PASSWORD CONFIRM PAGE ──────────────────────────────────────────────
export const ResetPasswordConfirmPage = () => {
  const navigate = useNavigate();

  const [uid, setUid] = useState(null);
  const [token, setToken] = useState(null);
  const [paramsReady, setParamsReady] = useState(false);
  const [form, setForm] = useState({ new_password: '', confirm_password: '' });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // Read uid/token from URL once on mount, then immediately remove them
  // from the browser address bar so they are not persisted in history,
  // bookmarks, server logs via Referer, or analytic tools.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const u = params.get('uid');
    const t = params.get('token');
    setUid(u);
    setToken(t);
    window.history.replaceState({}, document.title, window.location.pathname);
    setParamsReady(true);
  }, []);

  if (!paramsReady) return null;

  if (!uid || !token) {
    return (
      <PageWrapper>
        <Card>
          <Title>Invalid Reset Link</Title>
          <ServerError>This password reset link is missing required information or is broken.</ServerError>
          <SubmitButton onClick={() => navigate('/forgot-password')}>Request New Reset Link</SubmitButton>
        </Card>
      </PageWrapper>
    );
  }

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    if (errors[e.target.name]) setErrors({ ...errors, [e.target.name]: '' });
    setServerError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const newErrors = {};
    if (!form.new_password) {
      newErrors.new_password = 'New password is required.';
    } else if (!validatePassword(form.new_password)) {
      newErrors.new_password = 'Password must be strong (min 8 chars, A-Z, a-z, 0-9, special char).';
    }
    if (form.new_password !== form.confirm_password) {
      newErrors.confirm_password = 'Passwords do not match.';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setLoading(true);
    setServerError('');
    try {
      await API.post('/reset-password-confirm/', {
        uidb64: uid,
        token: token,
        new_password: form.new_password,
        confirm_password: form.confirm_password
      });
      setSuccessMsg('Password reset successfully!');
      setTimeout(() => navigate('/login'), 2000);
    } catch (err) {
      setServerError(err.response?.data?.message || 'Something went wrong. Please request a new reset link from the login page.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <PageWrapper>
      <Card>
        <LogoWrapper><LTLogo /></LogoWrapper>
        <Title>Set New Password</Title>
        {serverError && <ServerError>{serverError}</ServerError>}
        {successMsg && <ServerError $success>{successMsg}</ServerError>}
        
        <Form onSubmit={handleSubmit}>
          <InputWrapper>
            <PasswordContainer>
              <Input
                type={showPassword ? "text" : "password"}
                name="new_password"
                placeholder="New Password"
                value={form.new_password}
                onChange={handleChange}
                $error={!!errors.new_password}
                $hasIcon={true}
                disabled={loading}
              />
              <PasswordToggle type="button" onClick={() => setShowPassword(!showPassword)}>
                {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
              </PasswordToggle>
            </PasswordContainer>
            {errors.new_password && <ErrorText>{errors.new_password}</ErrorText>}
          </InputWrapper>
          <InputWrapper>
            <PasswordContainer>
              <Input
                type={showPassword ? "text" : "password"}
                name="confirm_password"
                placeholder="Confirm Password"
                value={form.confirm_password}
                onChange={handleChange}
                $error={!!errors.confirm_password}
                $hasIcon={true}
                disabled={loading}
              />
              <PasswordToggle type="button" onClick={() => setShowPassword(!showPassword)}>
                {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
              </PasswordToggle>
            </PasswordContainer>
            {errors.confirm_password && <ErrorText>{errors.confirm_password}</ErrorText>}
          </InputWrapper>
          <SubmitButton type="submit" disabled={loading}>
            {loading ? 'Processing...' : 'Set Password'}
          </SubmitButton>
        </Form>
      </Card>
    </PageWrapper>
  );
};
