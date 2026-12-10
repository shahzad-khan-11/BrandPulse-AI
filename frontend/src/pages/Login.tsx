/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useState, useEffect, useRef } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useAuth } from '../hooks/useAuth';
import api, {
  warmBackendReadiness,
  formatAuthErrorMessage,
  type BackendReadinessState,
} from '../services/api';
import { Lock, Mail, KeyRound, ArrowRight, ArrowLeft, ShieldCheck } from 'lucide-react';
import {
  AuthShell,
  AuthFeedbackBanner,
  AuthInput,
  AuthPasswordToggle,
  AuthSubmitButton,
} from '../components/auth/AuthShell';
import {
  EASE_OUT_EXPO,
  authFieldStaggerVariants,
  authFieldItemVariants,
  authStepVariants,
} from '../lib/motion';

interface LoginProps {
  onRegisterClick: () => void;
  onForgotClick: () => void;
  onBackToHome?: () => void;
  direction?: number;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const Login: React.FC<LoginProps> = ({
  onRegisterClick,
  onForgotClick,
  onBackToHome,
  direction = 0,
}) => {
  const { updateUser } = useAuth();
  const shouldReduceMotion = useReducedMotion();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);

  // Inline validation errors
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});

  // Optional OTP step state (only activated when server returns requiresOtp: true in local dev)
  const [step, setStep] = useState<'credentials' | 'otp'>('credentials');
  const [otp, setOtp] = useState('');
  const [otpFocused, setOtpFocused] = useState(false);
  const [countdown, setCountdown] = useState(45);
  const [canResend, setCanResend] = useState(false);

  // Cold-start backend readiness state
  const [readiness, setReadiness] = useState<BackendReadinessState>('checking');

  const [error, setError] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [loginSuccess, setLoginSuccess] = useState(false);
  const submitLockRef = useRef(false);

  // Pre-warm Render backend on auth page visit with bounded exponential backoff retries
  useEffect(() => {
    const controller = new AbortController();
    warmBackendReadiness((state) => {
      if (!controller.signal.aborted) {
        setReadiness(state);
      }
    }, controller.signal);
    return () => controller.abort();
  }, []);

  // Countdown timer effect for local OTP resend
  useEffect(() => {
    let timer: ReturnType<typeof setInterval>;
    if (step === 'otp' && countdown > 0) {
      timer = setInterval(() => {
        setCountdown((prev) => prev - 1);
      }, 1000);
    } else if (countdown === 0) {
      setCanResend(true);
    }
    return () => clearInterval(timer);
  }, [step, countdown]);

  const validateCredentials = () => {
    const nextErrors: { email?: string; password?: string } = {};
    if (!email.trim()) {
      nextErrors.email = 'Email address is required.';
    } else if (!EMAIL_PATTERN.test(email.trim())) {
      nextErrors.email = 'Please enter a valid email address.';
    }
    if (!password) {
      nextErrors.password = 'Password is required.';
    }
    setFieldErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleCredentialsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading || loginSuccess || submitLockRef.current) return;

    setError('');
    setInfoMsg('');

    if (!validateCredentials()) {
      return;
    }

    submitLockRef.current = true;
    setLoading(true);

    try {
      const normalizedEmail = email.trim().toLowerCase();
      const res = await api.post(
        '/auth/login',
        { email: normalizedEmail, password },
        { timeout: 55000 }
      );

      if (res.data.success && res.data.requiresOtp) {
        setStep('otp');
        setInfoMsg(res.data.message || `A 6-digit verification code was sent to ${normalizedEmail}.`);
        setCountdown(45);
        setCanResend(false);
      } else if (res.data.success && res.data.accessToken) {
        localStorage.setItem('token', res.data.accessToken);
        localStorage.setItem('refreshToken', res.data.refreshToken);
        setLoginSuccess(true);
        setTimeout(() => {
          updateUser(res.data.user);
        }, shouldReduceMotion ? 0 : 280);
      } else {
        setError(res.data?.message || 'Unable to sign in. Please try again.');
      }
    } catch (err: any) {
      setError(formatAuthErrorMessage(err, 'Invalid email or password.'));
    } finally {
      submitLockRef.current = false;
      setLoading(false);
    }
  };

  const handleOtpVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading || loginSuccess || submitLockRef.current) return;

    setError('');
    setInfoMsg('');

    if (otp.length !== 6) {
      setError('Please enter the full 6-digit verification code.');
      return;
    }

    submitLockRef.current = true;
    setLoading(true);

    try {
      const normalizedEmail = email.trim().toLowerCase();
      const res = await api.post(
        '/auth/verify-otp',
        { email: normalizedEmail, otp },
        { timeout: 30000 }
      );

      if (res.data.success && res.data.accessToken) {
        localStorage.setItem('token', res.data.accessToken);
        localStorage.setItem('refreshToken', res.data.refreshToken);
        setLoginSuccess(true);
        setTimeout(() => {
          updateUser(res.data.user);
        }, shouldReduceMotion ? 0 : 280);
      }
    } catch (err: any) {
      setError(formatAuthErrorMessage(err, 'Invalid OTP code. Verification failed.'));
    } finally {
      submitLockRef.current = false;
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (!canResend || loading) return;
    setError('');
    setInfoMsg('');
    setLoading(true);

    try {
      const res = await api.post('/auth/resend-otp', { email: email.trim().toLowerCase() });
      if (res.data.success) {
        setInfoMsg(res.data.message || 'A new 6-digit OTP code has been sent.');
        setCountdown(45);
        setCanResend(false);
      } else {
        setError(res.data?.message || 'Failed to resend OTP.');
      }
    } catch (err: any) {
      setError(
        formatAuthErrorMessage(err, 'Unable to send verification code right now. Please try again.')
      );
    } finally {
      setLoading(false);
    }
  };

  const readinessBannerMessage =
    readiness === 'waking'
      ? 'Waking up backend server… Free-tier hosting may take a few seconds on first visit.'
      : readiness === 'db_unavailable'
      ? 'Backend is running, but the database is reconnecting. Please wait a moment.'
      : readiness === 'unreachable'
      ? 'Server is still starting up or temporarily unreachable. You can retry signing in shortly.'
      : '';

  return (
    <AuthShell
      direction={direction}
      isLoading={loading}
      activeMode={step === 'credentials' && !loginSuccess ? 'login' : undefined}
      onModeSwitch={(mode) => {
        if (mode === 'register') onRegisterClick();
      }}
      badgeText={step === 'otp' ? 'Two-Factor Verification' : 'Multi-Brand Intelligence Workspace'}
      title={
        loginSuccess
          ? 'Welcome Back'
          : step === 'credentials'
          ? 'Welcome to BrandPulse AI'
          : 'Verify Login'
      }
      subtitle={
        loginSuccess
          ? 'Authentication verified — preparing your workspace'
          : step === 'credentials'
          ? 'Sign in to monitor brand sentiment, news, and AI insights'
          : 'Enter the 6-digit code sent to your inbox'
      }
      footer={
        <>
          <div>
            New to the platform?{' '}
            <button
              type="button"
              onClick={onRegisterClick}
              disabled={loading}
              className="text-[#635BFF] dark:text-[#A5B4FC] font-semibold hover:text-[#4F46E5] transition-colors duration-200 cursor-pointer disabled:opacity-50"
            >
              Create Account
            </button>
          </div>
          {onBackToHome && (
            <div>
              <button
                type="button"
                onClick={onBackToHome}
                disabled={loading}
                className="text-[#64748B] dark:text-[#AAB4C8] hover:text-[#111827] dark:hover:text-[#F8FAFC] font-semibold transition-colors duration-200 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back to Homepage</span>
              </button>
            </div>
          )}
        </>
      }
    >
      <AnimatePresence mode="wait">
        {readinessBannerMessage && !error && !loginSuccess && (
          <AuthFeedbackBanner
            key={`readiness-${readiness}`}
            type={readiness === 'waking' ? 'info' : 'error'}
            message={readinessBannerMessage}
          />
        )}
      </AnimatePresence>

      <AnimatePresence mode="wait">
        {error && <AuthFeedbackBanner key={`err-${error}`} type="error" message={error} />}
      </AnimatePresence>

      <AnimatePresence mode="wait">
        {infoMsg && !loginSuccess && (
          <AuthFeedbackBanner key={`info-${infoMsg}`} type="info" message={infoMsg} />
        )}
      </AnimatePresence>

      <AnimatePresence mode="wait">
        {loginSuccess ? (
          <motion.div
            key="login-success"
            initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.95, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.3, ease: EASE_OUT_EXPO }}
            className="py-7 text-center space-y-3.5"
          >
            <div className="relative h-16 w-16 mx-auto flex items-center justify-center">
              {!shouldReduceMotion && (
                <motion.span
                  initial={{ scale: 0.7, opacity: 0.5 }}
                  animate={{ scale: 1.55, opacity: 0 }}
                  transition={{ duration: 0.55, ease: EASE_OUT_EXPO }}
                  className="absolute inset-0 rounded-2xl bg-[#0D9488]/20"
                />
              )}
              <motion.div
                initial={shouldReduceMotion ? false : { scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 360, damping: 22 }}
                className="h-14 w-14 rounded-2xl bg-[#CCFBF1] border border-[#0D9488]/25 text-[#0D9488] flex items-center justify-center relative shadow-[0_8px_20px_-6px_rgba(13,148,136,0.25)]"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  className="h-7 w-7 stroke-current"
                  strokeWidth={2.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <motion.path
                    d="M5 13l4 4L19 7"
                    initial={shouldReduceMotion ? false : { pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 0.35, delay: 0.08, ease: EASE_OUT_EXPO }}
                  />
                </svg>
              </motion.div>
            </div>
            <div className="space-y-1">
              <p className="text-sm font-bold text-[#111827]">Login Verified Successfully</p>
              <p className="text-xs text-[#64748B]">Opening your BrandPulse command center...</p>
            </div>
            <div className="max-w-[180px] mx-auto h-1 rounded-full bg-[#EEF0F7] overflow-hidden">
              <motion.div
                initial={shouldReduceMotion ? false : { width: '0%' }}
                animate={{ width: '100%' }}
                transition={{ duration: shouldReduceMotion ? 0 : 0.45, ease: EASE_OUT_EXPO }}
                className="h-full rounded-full bg-gradient-to-r from-[#635BFF] to-[#0D9488]"
              />
            </div>
          </motion.div>
        ) : step === 'credentials' ? (
          <motion.form
            key="credentials-step"
            variants={authFieldStaggerVariants}
            initial={shouldReduceMotion ? false : 'hidden'}
            animate="visible"
            exit={shouldReduceMotion ? undefined : { opacity: 0, y: -8, transition: { duration: 0.18 } }}
            onSubmit={handleCredentialsSubmit}
            noValidate
            className="space-y-4"
          >
            <motion.div variants={authFieldItemVariants}>
              <AuthInput
                id="login-email"
                name="email"
                label="Email Address"
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (fieldErrors.email) {
                    setFieldErrors((prev) => ({ ...prev, email: undefined }));
                  }
                }}
                required
                autoComplete="email"
                placeholder="you@example.com"
                hasError={Boolean(fieldErrors.email)}
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={fieldErrors.email ? 'login-email-error' : undefined}
                icon={<Mail className="h-4 w-4" />}
              />
              <div className="min-h-[16px] mt-1">
                <AnimatePresence mode="wait">
                  {fieldErrors.email && (
                    <motion.p
                      id="login-email-error"
                      key="email-err"
                      initial={shouldReduceMotion ? false : { opacity: 0, y: -3 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={shouldReduceMotion ? undefined : { opacity: 0, y: -3 }}
                      transition={{ duration: 0.18 }}
                      role="alert"
                      className="text-[11px] font-semibold text-[#E11D48] dark:text-[#FDA4AF]"
                    >
                      {fieldErrors.email}
                    </motion.p>
                  )}
                </AnimatePresence>
              </div>
            </motion.div>

            <motion.div variants={authFieldItemVariants}>
              <AuthInput
                id="login-password"
                name="password"
                label="Password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (fieldErrors.password) {
                    setFieldErrors((prev) => ({ ...prev, password: undefined }));
                  }
                }}
                required
                autoComplete="current-password"
                placeholder="Enter your password"
                hasError={Boolean(fieldErrors.password)}
                aria-invalid={Boolean(fieldErrors.password)}
                aria-describedby={fieldErrors.password ? 'login-password-error' : undefined}
                icon={<Lock className="h-4 w-4" />}
                rightLabelSlot={
                  <button
                    type="button"
                    onClick={onForgotClick}
                    className="text-2xs text-[#635BFF] dark:text-[#A5B4FC] font-semibold hover:text-[#4F46E5] transition-colors duration-200 cursor-pointer"
                  >
                    Forgot Password?
                  </button>
                }
                rightSlot={
                  <AuthPasswordToggle
                    visible={showPassword}
                    onToggle={() => setShowPassword((prev) => !prev)}
                    ariaLabel={showPassword ? 'Hide password' : 'Show password'}
                  />
                }
              />
              <div className="min-h-[16px] mt-1">
                <AnimatePresence mode="wait">
                  {fieldErrors.password && (
                    <motion.p
                      id="login-password-error"
                      key="password-err"
                      initial={shouldReduceMotion ? false : { opacity: 0, y: -3 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={shouldReduceMotion ? undefined : { opacity: 0, y: -3 }}
                      transition={{ duration: 0.18 }}
                      role="alert"
                      className="text-[11px] font-semibold text-[#E11D48] dark:text-[#FDA4AF]"
                    >
                      {fieldErrors.password}
                    </motion.p>
                  )}
                </AnimatePresence>
              </div>
            </motion.div>

            <motion.div variants={authFieldItemVariants} className="flex items-center justify-between">
              <label className="flex items-center gap-2 cursor-pointer text-xs text-[#64748B] hover:text-[#111827] transition-colors select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-4 w-4 rounded border-[#E2E8F0] accent-[#635BFF] focus:ring-[#635BFF]/30 cursor-pointer"
                />
                <span className="font-medium">Remember this session</span>
              </label>
            </motion.div>

            <motion.div variants={authFieldItemVariants} className="pt-1.5">
              <AuthSubmitButton
                loading={loading}
                loadingText={
                  readiness === 'waking' ? 'Waking Server & Signing In...' : 'Signing In...'
                }
                idleContent={
                  <>
                    <span>Sign In to BrandPulse</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                }
              />
            </motion.div>
          </motion.form>
        ) : (
          <motion.form
            key="otp-step"
            variants={authStepVariants}
            initial={shouldReduceMotion ? false : 'initial'}
            animate="animate"
            exit={shouldReduceMotion ? undefined : 'exit'}
            onSubmit={handleOtpVerify}
            className="space-y-5"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-center gap-1.5 text-2xs font-bold uppercase tracking-wider text-[#64748B]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#635BFF]" />
                <label htmlFor="login-otp">Enter 6-Digit Verification Code</label>
              </div>

              <div
                className={`relative rounded-xl border transition-all duration-200 bg-[#F9F8FF] ${
                  otpFocused
                    ? 'border-[#635BFF] shadow-[0_0_0_4px_rgba(99,91,255,0.12),0_4px_14px_-4px_rgba(99,91,255,0.18)] bg-[#FFFFFF]'
                    : 'border-[#C7D2FE] hover:border-[#B9A8FF]'
                }`}
              >
                <KeyRound
                  className={`h-4.5 w-4.5 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none transition-colors duration-200 ${
                    otpFocused ? 'text-[#635BFF]' : 'text-[#8B5CF6]'
                  }`}
                />
                <input
                  id="login-otp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={otp}
                  onFocus={() => setOtpFocused(true)}
                  onBlur={() => setOtpFocused(false)}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                  required
                  className="w-full text-center tracking-[12px] text-2xl font-mono py-3 pl-10 pr-4 !bg-transparent !border-0 focus:!border-0 focus:!shadow-none focus:!outline-none text-[#635BFF] font-bold placeholder-[#C4B8FF]"
                  placeholder="000000"
                />
              </div>

              {/* 6-digit visual fill bar */}
              <div className="grid grid-cols-6 gap-1.5 px-2 pt-0.5" aria-hidden="true">
                {[0, 1, 2, 3, 4, 5].map((index) => {
                  const filled = otp.length > index;
                  return (
                    <motion.div
                      key={index}
                      animate={{
                        backgroundColor: filled ? '#635BFF' : '#E2E8F0',
                        scaleY: filled ? 1.15 : 1,
                      }}
                      transition={{ duration: shouldReduceMotion ? 0 : 0.18, ease: EASE_OUT_EXPO }}
                      className="h-1 rounded-full"
                    />
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between text-xs px-0.5">
              <span className="text-[#64748B] text-[11px] font-medium truncate max-w-[200px]">
                Sent to {email}
              </span>
              <motion.button
                type="button"
                whileTap={canResend && !loading && !shouldReduceMotion ? { scale: 0.96 } : undefined}
                onClick={handleResendOtp}
                disabled={!canResend || loading}
                className={`font-semibold transition-colors duration-200 ${
                  canResend
                    ? 'text-[#635BFF] hover:text-[#4F46E5] cursor-pointer'
                    : 'text-[#94A3B8] cursor-not-allowed'
                }`}
              >
                {canResend ? 'Resend OTP' : `Resend in ${countdown}s`}
              </motion.button>
            </div>

            <div className="space-y-2.5 pt-1">
              <AuthSubmitButton
                loading={loading}
                disabled={otp.length !== 6}
                loadingText="Verifying OTP..."
                idleContent={
                  <>
                    <span>Verify OTP</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                }
              />

              <button
                type="button"
                onClick={() => {
                  setError('');
                  setInfoMsg('');
                  setStep('credentials');
                }}
                className="w-full py-2 text-[#64748B] hover:text-[#111827] text-xs font-semibold transition-colors duration-200 inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back to Login</span>
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>
    </AuthShell>
  );
};

export default Login;
