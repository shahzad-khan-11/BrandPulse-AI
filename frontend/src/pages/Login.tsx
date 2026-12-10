/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useState, useRef } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useAuth } from '../hooks/useAuth';
import api from '../services/api';
import { Lock, Mail, ArrowRight, ArrowLeft } from 'lucide-react';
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

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [loginSuccess, setLoginSuccess] = useState(false);
  const submitLockRef = useRef(false);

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

    if (!validateCredentials()) {
      return;
    }

    submitLockRef.current = true;
    setLoading(true);

    try {
      const normalizedEmail = email.trim().toLowerCase();
      const res = await api.post('/auth/login', { email: normalizedEmail, password });

      if (res.data.success && res.data.accessToken) {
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
      setError(
        err.response?.data?.message ||
          (!err.response
            ? 'Unable to reach the server. If the backend is waking up, please wait a few seconds and try again.'
            : 'Invalid email or password.')
      );
    } finally {
      submitLockRef.current = false;
      setLoading(false);
    }
  };

  return (
    <AuthShell
      direction={direction}
      isLoading={loading}
      activeMode={!loginSuccess ? 'login' : undefined}
      onModeSwitch={(mode) => {
        if (mode === 'register') onRegisterClick();
      }}
      badgeText="Multi-Brand Intelligence Workspace"
      title={loginSuccess ? 'Welcome Back' : 'Welcome to BrandPulse AI'}
      subtitle={
        loginSuccess
          ? 'Authentication verified — preparing your workspace'
          : 'Sign in to monitor brand sentiment, news, and AI insights'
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
        {error && <AuthFeedbackBanner key={`err-${error}`} type="error" message={error} />}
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
        ) : (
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
                loadingText="Signing In..."
                idleContent={
                  <>
                    <span>Sign In to BrandPulse</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                }
              />
            </motion.div>
          </motion.form>
        )}
      </AnimatePresence>
    </AuthShell>
  );
};

export default Login;
