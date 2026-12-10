import React, { useEffect, useState } from 'react';
import api from '../services/api';
import { CheckCircle2, AlertCircle, ArrowLeft } from 'lucide-react';
import { AuthShell } from '../components/auth/AuthShell';
import { Button } from '../components/ui';

interface VerifyEmailProps {
  onBackToLogin: () => void;
}

const VerifyEmail: React.FC<VerifyEmailProps> = ({ onBackToLogin }) => {
  const [status, setStatus] = useState<'verifying' | 'success' | 'error'>('verifying');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const verifyToken = async () => {
      const urlParams = new URLSearchParams(window.location.search);
      const token = urlParams.get('token');

      if (!token) {
        setStatus('error');
        setErrorMsg('Verification token is missing in URL.');
        return;
      }

      try {
        const res = await api.post('/auth/verify-email', { token });
        if (res.data.success) {
          setStatus('success');
        }
      } catch (err: unknown) {
        const apiErr = err as { response?: { data?: { message?: string } } };
        setStatus('error');
        setErrorMsg(
          apiErr.response?.data?.message || 'Verification token is invalid or has expired.'
        );
      }
    };

    verifyToken();
  }, []);

  return (
    <AuthShell
      badgeText="Email Verification"
      title={
        status === 'verifying'
          ? 'Verifying your email'
          : status === 'success'
          ? 'Email verified'
          : 'Verification failed'
      }
      subtitle="Confirming your account verification link"
      isLoading={status === 'verifying'}
    >
      {status === 'verifying' && (
        <div className="space-y-4 py-4 text-center">
          <div className="h-1.5 w-full bg-[#E2E8F0] rounded-full overflow-hidden">
            <div className="h-full bg-gradient-to-r from-[#635BFF] to-[#8B5CF6] w-2/3 rounded-full animate-pulse" />
          </div>
          <p className="text-xs text-[#64748B] font-medium">
            Validating your verification token...
          </p>
        </div>
      )}

      {status === 'success' && (
        <div className="space-y-4 text-center py-2">
          <div className="h-14 w-14 rounded-2xl bg-[#CCFBF1] border border-[#0D9488]/20 flex items-center justify-center mx-auto">
            <CheckCircle2 className="h-7 w-7 text-[#0D9488]" />
          </div>
          <p className="text-xs text-[#64748B] leading-relaxed">
            Your email address has been verified. You can now sign in and access your workspace.
          </p>
          <Button
            type="button"
            variant="primary"
            size="md"
            className="w-full"
            leftIcon={<ArrowLeft className="h-4 w-4" />}
            onClick={onBackToLogin}
          >
            Back to Sign In
          </Button>
        </div>
      )}

      {status === 'error' && (
        <div className="space-y-4 text-center py-2">
          <div className="h-14 w-14 rounded-2xl bg-[#FFE4E6] border border-[#E11D48]/20 flex items-center justify-center mx-auto">
            <AlertCircle className="h-7 w-7 text-[#E11D48]" />
          </div>
          <p className="text-xs text-[#E11D48] font-semibold bg-[#FFE4E6]/60 border border-[#FFE4E6] p-3.5 rounded-xl">
            {errorMsg}
          </p>
          <Button
            type="button"
            variant="secondary"
            size="md"
            className="w-full"
            leftIcon={<ArrowLeft className="h-4 w-4" />}
            onClick={onBackToLogin}
          >
            Back to Sign In
          </Button>
        </div>
      )}
    </AuthShell>
  );
};

export default VerifyEmail;
