import React, { useState } from 'react';
import api from '../services/api';
import { Mail, ArrowLeft, ArrowRight } from 'lucide-react';
import {
  AuthFeedbackBanner,
  AuthInput,
  AuthShell,
  AuthSubmitButton,
} from '../components/auth/AuthShell';

interface ForgotPasswordProps {
  onBackToLogin: () => void;
}

const ForgotPassword: React.FC<ForgotPasswordProps> = ({ onBackToLogin }) => {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const [fieldError, setFieldError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setFieldError('Please enter a valid email address.');
      return;
    }

    setFieldError('');
    setError('');
    setMessage('');
    setLoading(true);

    try {
      const res = await api.post('/auth/forgot-password', { email: cleanEmail });
      if (res.data.success) {
        setMessage(
          res.data.message || 'If an account with that email exists, a reset link has been sent.'
        );
      }
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { message?: string } } };
      setError(apiErr.response?.data?.message || 'Unable to process reset request right now.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      badgeText="Account Recovery"
      title="Forgot your password?"
      subtitle="Enter the email connected to your account and we'll send reset instructions."
      isLoading={loading}
      footer={
        <button
          type="button"
          onClick={onBackToLogin}
          className="text-[#635BFF] hover:text-[#4F46E5] font-semibold transition-colors inline-flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Sign In</span>
        </button>
      }
    >
      {message && <AuthFeedbackBanner type="success" message={message} />}
      {error && <AuthFeedbackBanner type="error" message={error} />}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <AuthInput
            id="forgot-email"
            name="email"
            label="Email Address"
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (fieldError) setFieldError('');
            }}
            required
            autoComplete="email"
            placeholder="you@example.com"
            hasError={Boolean(fieldError)}
            aria-invalid={Boolean(fieldError)}
            icon={<Mail className="h-4 w-4" />}
          />
          {fieldError && (
            <p role="alert" className="text-[11px] font-semibold text-[#E11D48] dark:text-[#FDA4AF] mt-1">
              {fieldError}
            </p>
          )}
        </div>

        <AuthSubmitButton
          loading={loading}
          loadingText="Sending reset link..."
          idleContent={
            <>
              <span>Send Reset Link</span>
              <ArrowRight className="h-4 w-4" />
            </>
          }
        />
      </form>
    </AuthShell>
  );
};

export default ForgotPassword;
