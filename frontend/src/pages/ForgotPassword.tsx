/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useState } from 'react';
import api from '../services/api';
import { Activity, Sparkles, Mail, ArrowLeft } from 'lucide-react';

interface ForgotPasswordProps {
  onBackToLogin: () => void;
}

const ForgotPassword: React.FC<ForgotPasswordProps> = ({ onBackToLogin }) => {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setLoading(true);

    try {
      const res = await api.post('/auth/forgot-password', { email });
      if (res.data.success) {
        setMessage(
          res.data.message || 'If an account exists for this email, a password reset link has been sent.'
        );
      } else {
        setError(res.data?.message || 'Unable to process password reset request.');
      }
    } catch (err: any) {
      setError(
        err.response?.data?.message ||
          'Password reset is currently unavailable. Please contact your workspace administrator.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F9FC] text-[#171A2B] flex items-center justify-center p-4 relative overflow-hidden font-sans">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 h-[380px] w-[640px] rounded-full bg-[#F1EDFF] blur-[80px]"
      />

      <div className="w-full max-w-md bg-[#FFFFFF] border border-[#E8EAF2] rounded-3xl p-8 shadow-card-light relative overflow-hidden animate-scale-up">
        <div className="text-center mb-7">
          <div className="h-12 w-12 rounded-2xl bg-[#6D4AFF] flex items-center justify-center mx-auto shadow-[0_6px_16px_-4px_rgba(109,74,255,0.32)]">
            <Activity className="h-6 w-6 text-white" />
          </div>
          <h2 className="text-2xl font-extrabold tracking-tight mt-4 text-[#171A2B] font-display">
            Reset Password
          </h2>
          <p className="text-2xs uppercase tracking-wider text-[#687087] mt-1.5 font-semibold flex items-center gap-1.5 justify-center">
            <Sparkles className="h-3.5 w-3.5 text-[#6D4AFF]" />
            Verification Link Dispatcher
          </p>
        </div>

        {message && (
          <div className="mb-5 p-3.5 rounded-xl bg-[#E8F8F0] border border-[#BBEBD3] text-[#16A36A] text-xs font-semibold flex items-start gap-2">
            <span className="h-2 w-2 rounded-full bg-[#16A36A] mt-1.5 shrink-0" />
            <span>{message}</span>
          </div>
        )}

        {error && (
          <div className="mb-5 p-3.5 rounded-xl bg-[#FFF0F3] border border-[#FCCCD8] text-[#EF476F] text-xs font-semibold animate-shake flex items-start gap-2">
            <span className="h-2 w-2 rounded-full bg-[#EF476F] mt-1.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-1.5">
            <label className="block text-2xs font-bold uppercase tracking-wider text-[#687087]">
              Email Address
            </label>
            <div className="relative group">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#FFFFFF] border border-[#E8EAF2] text-sm text-[#171A2B] outline-none placeholder-[#8E95AA] transition-all focus:border-[#6D4AFF] focus:ring-2 focus:ring-[#6D4AFF]/20"
                placeholder="name@company.com"
              />
              <Mail className="h-4 w-4 text-[#687087] absolute left-3.5 top-3.5 group-focus-within:text-[#6D4AFF] transition-colors" />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full h-11 rounded-xl bg-[#6D4AFF] hover:bg-[#5B38F0] text-white font-semibold text-sm shadow-[0_2px_6px_rgba(109,74,255,0.22)] transition-all disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
          >
            {loading ? (
              <>
                <div className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full" />
                <span>Sending link...</span>
              </>
            ) : (
              <span>Send Reset Link</span>
            )}
          </button>
        </form>

        <p className="text-center text-xs mt-7 pt-5 border-t border-[#E8EAF2]">
          <button
            type="button"
            onClick={onBackToLogin}
            className="text-[#6D4AFF] font-semibold hover:text-[#5B38F0] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Login
          </button>
        </p>
      </div>
    </div>
  );
};

export default ForgotPassword;
