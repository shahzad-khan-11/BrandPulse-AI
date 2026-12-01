/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useAuth } from '../hooks/useAuth';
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
    return { score: 0, label: 'Minimum 6 characters required', barColor: '#E8EAF2', textColor: '#687087' };
  }
  if (pw.length < 6) {
    return { score: 1, label: 'Too short (min 6 characters)', barColor: '#EF476F', textColor: '#EF476F' };
  }
  let points = 1;
  if (pw.length >= 8) points += 1;
  if (/[A-Z]/.test(pw) && /[0-9]/.test(pw)) points += 1;
  if (/[^A-Za-z0-9]/.test(pw) || pw.length >= 12) points += 1;

  if (points <= 2) {
    return { score: 2, label: 'Fair password', barColor: '#F4A62A', textColor: '#C87D0A' };
  }
  if (points === 3) {
    return { score: 3, label: 'Good password', barColor: '#4785F5', textColor: '#4785F5' };
  }
  return { score: 4, label: 'Strong password', barColor: '#16A36A', textColor: '#16A36A' };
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
  const [error, setError] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const strength = useMemo(() => getPasswordStrength(password), [password]);
  const passwordsMismatch =
    confirmPassword.length > 0 && password.length > 0 && confirmPassword !== password;
  const passwordsMatch =
    confirmPassword.length > 0 && confirmPassword === password && password.length >= 6;
  const passwordTooShort = password.length > 0 && password.length < 6;

  const validateForm = () => {
    const nextErrors: {
      name?: string;
      email?: string;
      orgName?: string;
      password?: string;
      confirmPassword?: string;
    } = {};

    if (name.trim().length < 2) {
      nextErrors.name = 'Full name must be at least 2 characters.';
    }
    if (!email.trim() || !EMAIL_PATTERN.test(email.trim())) {
      nextErrors.email = 'Please enter a valid email address.';
    }
    if (orgName.trim().length > 100) {
      nextErrors.orgName = 'Organization name cannot exceed 100 characters.';
    }
    if (password.length < 6) {
      nextErrors.password = 'Password must be at least 6 characters long.';
    }
    if (password !== confirmPassword) {
      nextErrors.confirmPassword = 'Password and Confirm Password do not match.';
    }

    setFieldErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMsg('');

    if (!validateForm()) {
      if (password.length < 6) {
        setError('Password must be at least 6 characters long.');
      } else if (password !== confirmPassword) {
        setError('Password and Confirm Password do not match.');
      }
      return;
    }

    setLoading(true);
    try {
      setInfoMsg('Creating your BrandPulse AI workspace...');
      await register(name, email, password, orgName.trim() || undefined);
    } catch (err: any) {
      setInfoMsg('');
      setError(
        err.response?.data?.message ||
          (!err.response
            ? 'Unable to reach the server. Please try again.'
            : 'Registration failed. Check password requirements.')
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      direction={direction}
      isLoading={loading}
      activeMode="register"
      onModeSwitch={(mode) => {
        if (mode === 'login') onLoginClick();
      }}
      badgeText="Set Up Your BrandPulse Workspace"
      title="Create Account"
      subtitle="Launch real-time multi-brand intelligence in seconds"
      footer={
        <>
          <p>
            Already have an account?{' '}
            <button
              type="button"
              onClick={onLoginClick}
              className="text-[#6D4AFF] font-semibold hover:text-[#5B38F0] transition-colors duration-200 cursor-pointer"
            >
              Sign In
            </button>
          </p>
          {onBackToHome && (
            <p>
              <button
                type="button"
                onClick={onBackToHome}
                className="text-[#687087] hover:text-[#171A2B] font-semibold transition-colors duration-200 inline-flex items-center gap-1 cursor-pointer"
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
        className="space-y-3.5"
      >
        <motion.div variants={authFieldItemVariants}>
          <AuthInput
            id="signup-name"
            label="Full Name"
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (fieldErrors.name) setFieldErrors((prev) => ({ ...prev, name: undefined }));
            }}
            required
            minLength={2}
            autoComplete="name"
            placeholder="Alex Morgan"
            hasError={Boolean(fieldErrors.name)}
            aria-invalid={Boolean(fieldErrors.name)}
            icon={<User className="h-4 w-4" />}
          />
          <div className="min-h-[16px] mt-1">
            <AnimatePresence mode="wait">
              {fieldErrors.name && (
                <motion.p
                  key="name-err"
                  initial={shouldReduceMotion ? false : { opacity: 0, y: -3 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={shouldReduceMotion ? undefined : { opacity: 0, y: -3 }}
                  transition={{ duration: 0.18 }}
                  role="alert"
                  className="text-[11px] font-semibold text-[#EF476F]"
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
            label="Email Address"
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: undefined }));
            }}
            required
            autoComplete="email"
            placeholder="name@company.com"
            hasError={Boolean(fieldErrors.email)}
            aria-invalid={Boolean(fieldErrors.email)}
            icon={<Mail className="h-4 w-4" />}
          />
          <div className="min-h-[16px] mt-1">
            <AnimatePresence mode="wait">
              {fieldErrors.email && (
                <motion.p
                  key="signup-email-err"
                  initial={shouldReduceMotion ? false : { opacity: 0, y: -3 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={shouldReduceMotion ? undefined : { opacity: 0, y: -3 }}
                  transition={{ duration: 0.18 }}
                  role="alert"
                  className="text-[11px] font-semibold text-[#EF476F]"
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
            label="Organization / Company Name (Optional)"
            type="text"
            value={orgName}
            onChange={(e) => {
              setOrgName(e.target.value);
              if (fieldErrors.orgName) setFieldErrors((prev) => ({ ...prev, orgName: undefined }));
            }}
            maxLength={100}
            autoComplete="organization"
            placeholder="Enter your organization or company name"
            hasError={Boolean(fieldErrors.orgName)}
            aria-invalid={Boolean(fieldErrors.orgName)}
            aria-describedby="signup-org-helper"
            icon={<Building className="h-4 w-4" />}
            rightLabelSlot={
              <span className="inline-flex items-center rounded-full bg-[#F4F1FF] border border-[#E4DCFF] px-2 py-0.5 text-[10px] font-semibold text-[#6D4AFF]">
                Optional
              </span>
            }
          />
          <div className="min-h-[16px] mt-1">
            <AnimatePresence mode="wait">
              {fieldErrors.orgName ? (
                <motion.p
                  key="org-err"
                  initial={shouldReduceMotion ? false : { opacity: 0, y: -3 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={shouldReduceMotion ? undefined : { opacity: 0, y: -3 }}
                  transition={{ duration: 0.18 }}
                  role="alert"
                  className="text-[11px] font-semibold text-[#EF476F]"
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
                  className="text-[11px] text-[#687087]"
                >
                  Skip this if you&apos;re creating a personal account.
                </motion.p>
              )}
            </AnimatePresence>
          </div>
        </motion.div>

        <motion.div variants={authFieldItemVariants}>
          <AuthInput
            id="signup-password"
            label="Password"
            type={showPassword ? 'text' : 'password'}
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: undefined }));
            }}
            required
            minLength={6}
            autoComplete="new-password"
            placeholder="••••••••"
            hasError={passwordTooShort || Boolean(fieldErrors.password)}
            aria-invalid={passwordTooShort || Boolean(fieldErrors.password)}
            icon={<Lock className="h-4 w-4" />}
            rightSlot={
              <AuthPasswordToggle
                visible={showPassword}
                onToggle={() => setShowPassword((prev) => !prev)}
                ariaLabel={showPassword ? 'Hide password' : 'Show password'}
              />
            }
          />

          {/* Animated Password Strength Meter (fixed height so layout never jumps) */}
          <div className="pt-2 space-y-1.5">
            <div className="grid grid-cols-4 gap-1.5 h-1.5">
              {[1, 2, 3, 4].map((segment) => {
                const active = strength.score >= segment;
                return (
                  <div
                    key={segment}
                    className="rounded-full bg-[#EEF0F7] overflow-hidden"
                  >
                    <motion.div
                      initial={false}
                      animate={{
                        scaleX: active ? 1 : 0,
                        backgroundColor: active ? strength.barColor : '#EEF0F7',
                      }}
                      transition={{ duration: shouldReduceMotion ? 0 : 0.28, ease: EASE_OUT_EXPO }}
                      className="h-full w-full origin-left rounded-full"
                    />
                  </div>
                );
              })}
            </div>
            <div className="flex items-center justify-between min-h-[18px]">
              <AnimatePresence mode="wait">
                <motion.span
                  key={strength.label}
                  initial={shouldReduceMotion ? false : { opacity: 0, y: -2 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={shouldReduceMotion ? undefined : { opacity: 0, y: 2 }}
                  transition={{ duration: 0.18 }}
                  className="text-[11px] font-semibold"
                  style={{ color: strength.textColor }}
                >
                  {strength.label}
                </motion.span>
              </AnimatePresence>

              <span
                className={`inline-flex items-center gap-1 text-[10px] font-semibold transition-colors duration-200 ${
                  password.length >= 6 ? 'text-[#16A36A]' : 'text-[#8E95AA]'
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
            autoComplete="new-password"
            placeholder="••••••••"
            hasError={passwordsMismatch || Boolean(fieldErrors.confirmPassword)}
            aria-invalid={passwordsMismatch || Boolean(fieldErrors.confirmPassword)}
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

          {/* Reserved fixed-height validation message slot to avoid layout jump */}
          <div className="min-h-[18px] mt-1">
            <AnimatePresence mode="wait">
              {passwordsMismatch || fieldErrors.confirmPassword ? (
                <motion.p
                  key="mismatch"
                  initial={shouldReduceMotion ? false : { opacity: 0, y: -3 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={shouldReduceMotion ? undefined : { opacity: 0, y: -3 }}
                  transition={{ duration: 0.18 }}
                  role="alert"
                  className="text-[11px] font-semibold text-[#EF476F]"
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
                  className="text-[11px] font-semibold text-[#16A36A] inline-flex items-center gap-1"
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
                <span>Get Started Free</span>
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
