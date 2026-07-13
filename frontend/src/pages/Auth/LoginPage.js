export const LoginPage = () => {
  const navigate = useNavigate();
  const [form, setForm] = useState({ username: '', password: '' });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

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
      const response = await API.post('/login/', {
        email: form.username,
        password: form.password,
      });
      
      localStorage.setItem('token', response.data.token);
      const dbRole = response.data.user.role;
      
      localStorage.setItem('userRole', dbRole);
      localStorage.setItem('userEmail', response.data.user.email);
      localStorage.setItem('userName', response.data.user.full_name || response.data.user.username);
      localStorage.setItem('userUnit', response.data.user.unit_name || "");
      
      navigate('/dashboard');
    } catch (err) {
      setServerError(err.response?.data?.message || 'Something went wrong. Please try again.');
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

          <SubmitButton type="submit" disabled={loading}>
            {loading ? 'Signing In...' : 'Sign In'}
          </SubmitButton>
        </Form>

        <FooterText>
          Don't have an account?{' '}
          <LinkButton onClick={() => navigate('/register')}>Sign Up</LinkButton>
        </FooterText>
        <FooterText>
          Forgot password?{' '}
          <LinkButton onClick={() => navigate('/forgot-password')}>Reset here</LinkButton>
        </FooterText>
      </Card>
    </PageWrapper>
  );
};
