import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { Lock, ArrowLeft, ArrowRight } from 'lucide-react';
import {
  AuthFeedbackBanner,
  AuthInput,
  AuthPasswordToggle,
  AuthShell,
  AuthSubmitButton,
} from '../components/auth/AuthShell';

interface ResetPasswordProps {
  onBackToLogin: () => void;
}

const ResetPassword: React.FC<ResetPasswordProps> = ({ onBackToLogin }) => {
  const [token, setToken] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const tokenParam = urlParams.get('token');
    if (tokenParam) {
      setToken(tokenParam);
    } else {
      setError('Invalid reset token link. Please request a fresh password reset email.');
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading || !token) return;
    if (password.length < 6 || password.length > 100) {
      setError('Password must be between 6 and 100 characters.');
      return;
    }
    setError('');
    setMessage('');
    setLoading(true);

    try {
      const res = await api.post('/auth/reset-password', { token, password });
      if (res.data.success) {
        setMessage('Your password has been updated. You can now sign in with your new credentials.');
      }
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { message?: string } } };
      setError(apiErr.response?.data?.message || 'Failed to reset password. The link may have expired.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      badgeText="Account Security"
      title="Set a new password"
      subtitle="Choose a strong password for your BrandPulse AI account."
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

      <form onSubmit={handleSubmit} className="space-y-4">
        <AuthInput
          id="reset-password"
          label="New Password"
          type={showPassword ? 'text' : 'password'}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          minLength={6}
          autoComplete="new-password"
          placeholder="Enter a new password"
          icon={<Lock className="h-4 w-4" />}
          rightSlot={
            <AuthPasswordToggle
              visible={showPassword}
              onToggle={() => setShowPassword((prev) => !prev)}
              ariaLabel={showPassword ? 'Hide password' : 'Show password'}
            />
          }
        />

        <AuthSubmitButton
          loading={loading}
          disabled={!token}
          loadingText="Updating password..."
          idleContent={
            <>
              <span>Update Password</span>
              <ArrowRight className="h-4 w-4" />
            </>
          }
        />
      </form>
    </AuthShell>
  );
};

export default ResetPassword;
