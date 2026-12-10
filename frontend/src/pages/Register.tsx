/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useAuth } from '../hooks/useAuth';
import {
  warmBackendReadiness,
  formatAuthErrorMessage,
  type BackendReadinessState,
} from '../services/api';
import {
  User,
  Mail,
  Building,
  Lock,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  Check,
} from 'lucide-react';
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

interface RegisterProps {
  onLoginClick: () => void;
  onBackToHome?: () => void;
  direction?: number;
}

interface PasswordStrength {
  score: number;
  label: string;
  barColor: string;
  textColor: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const getPasswordStrength = (pw: string): PasswordStrength => {
  if (!pw) {
    return {
      score: 0,
      label: 'Minimum 6 characters required',
      barColor: '#E2E8F0',
      textColor: '#64748B',
    };
  }
  if (pw.length < 6) {
    return {
      score: 1,
      label: 'Too short (minimum 6 characters)',
      barColor: '#E11D48',
      textColor: '#E11D48',
    };
  }
  let points = 1;
  if (pw.length >= 8) points += 1;
  if (/[A-Z]/.test(pw) && /[0-9]/.test(pw)) points += 1;
  if (/[^A-Za-z0-9]/.test(pw) || pw.length >= 12) points += 1;

  if (points <= 2) {
    return { score: 2, label: 'Fair password', barColor: '#D97706', textColor: '#C87D0A' };
  }
  if (points === 3) {
    return { score: 3, label: 'Good password', barColor: '#2563EB', textColor: '#2563EB' };
  }
  return { score: 4, label: 'Strong password', barColor: '#0D9488', textColor: '#0D9488' };
};

const Register: React.FC<RegisterProps> = ({
  onLoginClick,
  onBackToHome,
  direction = 0,
}) => {
  const { register } = useAuth();
  const shouldReduceMotion = useReducedMotion();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [orgName, setOrgName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<{
    name?: string;
    email?: string;
    orgName?: string;
    password?: string;
    confirmPassword?: string;
  }>({});
  const [readiness, setReadiness] = useState<BackendReadinessState>('checking');
  const [error, setError] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const submitLockRef = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    warmBackendReadiness((state) => {
      if (!controller.signal.aborted) {
        setReadiness(state);
      }
    }, controller.signal);
    return () => controller.abort();
  }, []);

  const strength = useMemo(() => getPasswordStrength(password), [password]);
  const passwordsMismatch =
    confirmPassword.length > 0 && password.length > 0 && confirmPassword !== password;
  const passwordsMatch =
    confirmPassword.length > 0 && confirmPassword === password && password.length >= 6;
  const passwordTooShort = password.length > 0 && password.length < 6;
  const passwordTooLong = password.length > 100;

  const validateForm = () => {
    const nextErrors: {
      name?: string;
      email?: string;
      orgName?: string;
      password?: string;
      confirmPassword?: string;
    } = {};

    const trimmedName = name.trim();
    const trimmedEmail = email.trim().toLowerCase();
    const trimmedOrg = orgName.trim();

    if (trimmedName.length < 2) {
      nextErrors.name = 'Full name must be at least 2 characters.';
    } else if (trimmedName.length > 50) {
      nextErrors.name = 'Full name cannot exceed 50 characters.';
    }

    if (!trimmedEmail || !EMAIL_PATTERN.test(trimmedEmail)) {
      nextErrors.email = 'Please enter a valid email address.';
    }

    if (trimmedOrg.length > 100) {
      nextErrors.orgName = 'Organization name cannot exceed 100 characters.';
    }

    if (password.length < 6) {
      nextErrors.password = 'Password must be at least 6 characters long.';
    } else if (password.length > 100) {
      nextErrors.password = 'Password cannot exceed 100 characters.';
    }

    if (!confirmPassword) {
      nextErrors.confirmPassword = 'Please re-enter your password.';
    } else if (password !== confirmPassword) {
      nextErrors.confirmPassword = 'Password and Confirm Password do not match.';
    }

    setFieldErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading || submitLockRef.current) return;

    setError('');
    setInfoMsg('');

    if (!validateForm()) {
      setError('Please review the highlighted fields before continuing.');
      return;
    }

    submitLockRef.current = true;
    setLoading(true);
    try {
      setInfoMsg('Creating your BrandPulse AI workspace...');
      await register(
        name.trim(),
        email.trim().toLowerCase(),
        password,
        orgName.trim() || undefined
      );
    } catch (err: any) {
      setInfoMsg('');
      setError(
        formatAuthErrorMessage(err, 'Registration failed. Please verify your details and try again.')
      );
    } finally {
      submitLockRef.current = false;
      setLoading(false);
    }
  };

  const readinessBannerMessage =
    readiness === 'waking'
      ? 'Waking up backend server… Free-tier hosting may take a few seconds on first visit.'
      : readiness === 'db_unavailable'
      ? 'Backend is running, but the database is reconnecting. Please wait a moment.'
      : readiness === 'unreachable'
      ? 'Server is still starting up or temporarily unreachable. You can retry shortly.'
      : '';

  return (
    <AuthShell
      direction={direction}
      isLoading={loading}
      activeMode="register"
      onModeSwitch={(mode) => {
        if (mode === 'login' && !loading) onLoginClick();
      }}
      badgeText="BrandPulse AI Workspace"
      title="Create your account"
      subtitle="Start monitoring and understanding your brand with AI."
      footer={
        <>
          <p>
            Already have an account?{' '}
            <button
              type="button"
              onClick={onLoginClick}
              disabled={loading}
              className="text-[#635BFF] dark:text-[#A5B4FC] font-semibold hover:text-[#4F46E5] transition-colors duration-200 cursor-pointer disabled:opacity-50"
            >
              Sign In
            </button>
          </p>
          {onBackToHome && (
            <p>
              <button
                type="button"
                onClick={onBackToHome}
                disabled={loading}
                className="text-[#64748B] dark:text-[#AAB4C8] hover:text-[#111827] dark:hover:text-[#F8FAFC] font-semibold transition-colors duration-200 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back to Homepage</span>
              </button>
            </p>
          )}
        </>
      }
    >
      <AnimatePresence mode="wait">
        {readinessBannerMessage && !error && !infoMsg && (
          <AuthFeedbackBanner
            key={`reg-readiness-${readiness}`}
            type={readiness === 'waking' ? 'info' : 'error'}
            message={readinessBannerMessage}
          />
        )}
      </AnimatePresence>

      <AnimatePresence mode="wait">
        {error && <AuthFeedbackBanner key={`err-${error}`} type="error" message={error} />}
      </AnimatePresence>

      <AnimatePresence mode="wait">
        {infoMsg && <AuthFeedbackBanner key={`info-${infoMsg}`} type="info" message={infoMsg} />}
      </AnimatePresence>

      <motion.form
        variants={authFieldStaggerVariants}
        initial={shouldReduceMotion ? false : 'hidden'}
        animate="visible"
        onSubmit={handleSubmit}
        noValidate
        className="space-y-3"
      >
        <motion.div variants={authFieldItemVariants}>
          <AuthInput
            id="signup-name"
            name="name"
            label="Full Name"
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (fieldErrors.name) setFieldErrors((prev) => ({ ...prev, name: undefined }));
            }}
            required
            minLength={2}
            maxLength={50}
            autoComplete="name"
            placeholder="Enter your full name"
            hasError={Boolean(fieldErrors.name)}
            aria-invalid={Boolean(fieldErrors.name)}
            aria-describedby={fieldErrors.name ? 'signup-name-error' : undefined}
            icon={<User className="h-4 w-4" />}
          />
          <div className="min-h-[16px] mt-1">
            <AnimatePresence mode="wait">
              {fieldErrors.name && (
                <motion.p
                  id="signup-name-error"
                  key="name-err"
                  initial={shouldReduceMotion ? false : { opacity: 0, y: -3 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={shouldReduceMotion ? undefined : { opacity: 0, y: -3 }}
                  transition={{ duration: 0.18 }}
                  role="alert"
                  className="text-[11px] font-semibold text-[#E11D48] dark:text-[#FDA4AF]"
                >
                  {fieldErrors.name}
                </motion.p>
              )}
            </AnimatePresence>
          </div>
        </motion.div>

        <motion.div variants={authFieldItemVariants}>
          <AuthInput
            id="signup-email"
            name="email"
            label="Email Address"
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: undefined }));
            }}
            required
            autoComplete="email"
            placeholder="you@example.com"
            hasError={Boolean(fieldErrors.email)}
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={fieldErrors.email ? 'signup-email-error' : undefined}
            icon={<Mail className="h-4 w-4" />}
          />
          <div className="min-h-[16px] mt-1">
            <AnimatePresence mode="wait">
              {fieldErrors.email && (
                <motion.p
                  id="signup-email-error"
                  key="signup-email-err"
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
            id="signup-org"
            name="organization"
            label="Organization / Company Name"
            type="text"
            value={orgName}
            onChange={(e) => {
              setOrgName(e.target.value);
              if (fieldErrors.orgName) setFieldErrors((prev) => ({ ...prev, orgName: undefined }));
            }}
            maxLength={100}
            autoComplete="organization"
            placeholder="Enter your company name"
            hasError={Boolean(fieldErrors.orgName)}
            aria-invalid={Boolean(fieldErrors.orgName)}
            aria-describedby={fieldErrors.orgName ? 'signup-org-error' : 'signup-org-helper'}
            icon={<Building className="h-4 w-4" />}
            rightLabelSlot={
              <span className="inline-flex items-center rounded-full bg-[#EDE9FE] dark:bg-[#818CF8]/18 border border-[#DDD6FE] dark:border-[#818CF8]/35 px-2 py-0.5 text-[10px] font-semibold text-[#635BFF] dark:text-[#A5B4FC]">
                Optional
              </span>
            }
          />
          <div className="min-h-[16px] mt-1">
            <AnimatePresence mode="wait">
              {fieldErrors.orgName ? (
                <motion.p
                  id="signup-org-error"
                  key="org-err"
                  initial={shouldReduceMotion ? false : { opacity: 0, y: -3 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={shouldReduceMotion ? undefined : { opacity: 0, y: -3 }}
                  transition={{ duration: 0.18 }}
                  role="alert"
                  className="text-[11px] font-semibold text-[#E11D48] dark:text-[#FDA4AF]"
                >
                  {fieldErrors.orgName}
                </motion.p>
              ) : (
                <motion.p
                  key="org-helper"
                  id="signup-org-helper"
                  initial={shouldReduceMotion ? false : { opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={shouldReduceMotion ? undefined : { opacity: 0 }}
                  transition={{ duration: 0.16 }}
                  className="text-[11px] text-[#64748B] dark:text-[#AAB4C8]"
                >
                  Leave blank if you&apos;re creating a personal account.
                </motion.p>
              )}
            </AnimatePresence>
          </div>
        </motion.div>

        <motion.div variants={authFieldItemVariants}>
          <AuthInput
            id="signup-password"
            name="password"
            label="Password"
            type={showPassword ? 'text' : 'password'}
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: undefined }));
            }}
            required
            minLength={6}
            maxLength={100}
            autoComplete="new-password"
            placeholder="Create a strong password"
            hasError={passwordTooShort || passwordTooLong || Boolean(fieldErrors.password)}
            aria-invalid={passwordTooShort || passwordTooLong || Boolean(fieldErrors.password)}
            aria-describedby="signup-password-strength"
            icon={<Lock className="h-4 w-4" />}
            rightSlot={
              <AuthPasswordToggle
                visible={showPassword}
                onToggle={() => setShowPassword((prev) => !prev)}
                ariaLabel={showPassword ? 'Hide password' : 'Show password'}
              />
            }
          />

          <div className="min-h-[16px] mt-1">
            {fieldErrors.password && (
              <p role="alert" className="text-[11px] font-semibold text-[#E11D48] dark:text-[#FDA4AF]">
                {fieldErrors.password}
              </p>
            )}
          </div>

          {/* Password Strength Meter */}
          <div id="signup-password-strength" className="pt-1 space-y-1.5" aria-live="polite">
            <div className="grid grid-cols-4 gap-1.5 h-1.5">
              {[1, 2, 3, 4].map((segment) => {
                const active = strength.score >= segment;
                return (
                  <div
                    key={segment}
                    className="rounded-full bg-[#EEF0F7] dark:bg-[#1E2740] overflow-hidden"
                  >
                    <motion.div
                      initial={false}
                      animate={{
                        scaleX: active ? 1 : 0,
                        backgroundColor: active ? strength.barColor : '#EEF0F7',
                      }}
                      transition={{ duration: shouldReduceMotion ? 0 : 0.24, ease: EASE_OUT_EXPO }}
                      className="h-full w-full origin-left rounded-full"
                    />
                  </div>
                );
              })}
            </div>
            <div className="flex items-center justify-between min-h-[18px]">
              <span className="text-[11px] font-semibold" style={{ color: strength.textColor }}>
                {strength.label}
              </span>

              <span
                className={`inline-flex items-center gap-1 text-[10px] font-semibold transition-colors duration-200 ${
                  password.length >= 6 ? 'text-[#0D9488]' : 'text-[#94A3B8]'
                }`}
              >
                <Check className="h-3 w-3" />
                <span>6+ chars</span>
              </span>
            </div>
          </div>
        </motion.div>

        <motion.div variants={authFieldItemVariants}>
          <AuthInput
            id="signup-confirm-password"
            name="confirmPassword"
            label="Confirm Password"
            type={showConfirmPassword ? 'text' : 'password'}
            value={confirmPassword}
            onChange={(e) => {
              setConfirmPassword(e.target.value);
              if (fieldErrors.confirmPassword) {
                setFieldErrors((prev) => ({ ...prev, confirmPassword: undefined }));
              }
            }}
            required
            minLength={6}
            maxLength={100}
            autoComplete="new-password"
            placeholder="Re-enter your password"
            hasError={passwordsMismatch || Boolean(fieldErrors.confirmPassword)}
            aria-invalid={passwordsMismatch || Boolean(fieldErrors.confirmPassword)}
            aria-describedby="signup-confirm-status"
            icon={<ShieldCheck className="h-4 w-4" />}
            rightSlot={
              <AuthPasswordToggle
                visible={showConfirmPassword}
                onToggle={() => setShowConfirmPassword((prev) => !prev)}
                ariaLabel={
                  showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'
                }
              />
            }
          />

          <div id="signup-confirm-status" className="min-h-[18px] mt-1">
            <AnimatePresence mode="wait">
              {passwordsMismatch || fieldErrors.confirmPassword ? (
                <motion.p
                  key="mismatch"
                  initial={shouldReduceMotion ? false : { opacity: 0, y: -3 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={shouldReduceMotion ? undefined : { opacity: 0, y: -3 }}
                  transition={{ duration: 0.18 }}
                  role="alert"
                  className="text-[11px] font-semibold text-[#E11D48] dark:text-[#FDA4AF]"
                >
                  {fieldErrors.confirmPassword || 'Passwords do not match'}
                </motion.p>
              ) : passwordsMatch ? (
                <motion.p
                  key="match"
                  initial={shouldReduceMotion ? false : { opacity: 0, y: -3 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={shouldReduceMotion ? undefined : { opacity: 0, y: -3 }}
                  transition={{ duration: 0.18 }}
                  className="text-[11px] font-semibold text-[#0D9488] inline-flex items-center gap-1"
                >
                  <Check className="h-3 w-3" />
                  <span>Passwords match</span>
                </motion.p>
              ) : null}
            </AnimatePresence>
          </div>
        </motion.div>

        <motion.div variants={authFieldItemVariants} className="pt-1">
          <AuthSubmitButton
            loading={loading}
            loadingText="Creating Account..."
            idleContent={
              <>
                <span>Create Account</span>
                <ArrowRight className="h-4 w-4" />
              </>
            }
          />
        </motion.div>
      </motion.form>
    </AuthShell>
  );
};

export default Register;
