/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useEffect, useState } from 'react';
import api from '../services/api';
import { Activity, Sparkles, CheckCircle, AlertCircle } from 'lucide-react';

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
      } catch (err: any) {
        setStatus('error');
        setErrorMsg(err.response?.data?.message || 'Verification token is invalid or has expired.');
      }
    };

    verifyToken();
  }, []);

  return (
    <div className="min-h-screen bg-[#F8F9FC] text-[#171A2B] flex items-center justify-center p-4 relative overflow-hidden font-sans">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 h-[380px] w-[640px] rounded-full bg-[#F1EDFF] blur-[80px]"
      />

      <div className="w-full max-w-md bg-[#FFFFFF] border border-[#E8EAF2] rounded-3xl p-8 shadow-card-light relative overflow-hidden text-center animate-scale-up">
        <div className="text-center mb-7">
          <div className="h-12 w-12 rounded-2xl bg-[#6D4AFF] flex items-center justify-center mx-auto shadow-[0_6px_16px_-4px_rgba(109,74,255,0.32)]">
            <Activity className="h-6 w-6 text-white" />
          </div>
          <h2 className="text-2xl font-extrabold tracking-tight mt-4 text-[#171A2B] font-display">
            Verify Email
          </h2>
          <p className="text-2xs uppercase tracking-wider text-[#687087] mt-1.5 font-semibold flex items-center gap-1.5 justify-center">
            <Sparkles className="h-3.5 w-3.5 text-[#6D4AFF]" />
            Email Verification Hub
          </p>
        </div>

        {status === 'verifying' && (
          <div className="space-y-5 py-4">
            <h3 className="text-sm font-bold text-[#171A2B] uppercase tracking-wider">
              Verifying Email Address...
            </h3>
            <div className="h-1.5 w-full bg-[#EEF0F6] rounded-full overflow-hidden">
              <div className="h-full bg-gradient-to-r from-[#6D4AFF] to-[#8B5CF6] w-1/2 rounded-full animate-pulse" />
            </div>
            <p className="text-xs text-[#687087] font-medium">
              Validating your verification token...
            </p>
          </div>
        )}

        {status === 'success' && (
          <div className="space-y-5 animate-scale-up">
            <div className="h-14 w-14 rounded-full bg-[#E8F8F0] border border-[#BBEBD3] flex items-center justify-center mx-auto">
              <CheckCircle className="h-7 w-7 text-[#16A36A]" />
            </div>
            <h3 className="text-lg font-extrabold text-[#16A36A]">Email Verified!</h3>
            <p className="text-xs text-[#687087] leading-relaxed font-medium">
              Your email address has been verified successfully. You can now access all workspace features.
            </p>
            <button
              type="button"
              onClick={onBackToLogin}
              className="w-full h-11 rounded-xl bg-[#6D4AFF] hover:bg-[#5B38F0] text-white font-semibold text-sm transition-all cursor-pointer"
            >
              Back to Login
            </button>
          </div>
        )}

        {status === 'error' && (
          <div className="space-y-5 animate-scale-up">
            <div className="h-14 w-14 rounded-full bg-[#FFF0F3] border border-[#FCCCD8] flex items-center justify-center mx-auto">
              <AlertCircle className="h-7 w-7 text-[#EF476F]" />
            </div>
            <h3 className="text-lg font-extrabold text-[#EF476F]">Verification Failed</h3>
            <p className="text-xs text-[#EF476F] leading-relaxed font-semibold bg-[#FFF0F3] p-3.5 border border-[#FCCCD8] rounded-xl">
              {errorMsg}
            </p>
            <button
              type="button"
              onClick={onBackToLogin}
              className="w-full h-11 rounded-xl bg-[#FFFFFF] border border-[#E8EAF2] hover:bg-[#F8F9FC] text-[#171A2B] font-semibold text-sm transition-all cursor-pointer"
            >
              Back to Login
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default VerifyEmail;
