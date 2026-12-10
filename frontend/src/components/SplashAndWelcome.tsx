import React, { useEffect } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Activity, Sparkles } from 'lucide-react';
import { getInitials } from '../utils/avatar';
import { EASE_OUT_EXPO } from '../lib/motion';

interface SplashProps {
  onFinish?: () => void;
}

/**
 * Lightweight session check transition without fabricated loading percentages.
 */
export const SplashScreen: React.FC<SplashProps> = ({ onFinish }) => {
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (onFinish) onFinish();
    }, shouldReduceMotion ? 10 : 450);
    return () => window.clearTimeout(timer);
  }, [onFinish, shouldReduceMotion]);

  return (
    <div className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-[#F7F8FC] text-[#111827] select-none overflow-hidden font-sans">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 left-1/2 -translate-x-1/2 h-[420px] w-[680px] rounded-full bg-[#EDE9FE] blur-[90px]"
      />
      <motion.div
        initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, scale: 0.94 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.3, ease: EASE_OUT_EXPO }}
        className="relative flex flex-col items-center max-w-sm px-6 text-center"
      >
        <div className="relative h-16 w-16 rounded-2xl bg-[#635BFF] flex items-center justify-center shadow-[0_12px_28px_-6px_rgba(99,91,255,0.38)] mb-5">
          <Activity className="h-8 w-8 text-white" />
        </div>
        <h1 className="text-2xl font-extrabold tracking-tight mb-1 text-[#111827] font-display">
          BrandPulse AI
        </h1>
        <p className="text-2xs uppercase tracking-[0.18em] text-[#635BFF] font-bold flex items-center gap-1.5 justify-center">
          <Sparkles className="h-3.5 w-3.5" />
          Verifying Session
        </p>
      </motion.div>
    </div>
  );
};

interface WelcomeProps {
  userName: string;
  userRole?: string;
  profileImage?: string | null;
}

/**
 * Post-authentication ~750ms personalized transition into the authenticated workspace shell.
 */
export const WelcomeScreen: React.FC<WelcomeProps> = ({ userName, userRole, profileImage }) => {
  const shouldReduceMotion = useReducedMotion();

  return (
    <div className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-[#F7F8FC] text-[#111827] select-none overflow-hidden font-sans">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 left-1/2 -translate-x-1/2 h-[420px] w-[680px] rounded-full bg-[#EDE9FE] blur-[90px]"
      />

      <motion.div
        initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 10, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.35, ease: EASE_OUT_EXPO }}
        className="relative flex flex-col items-center max-w-sm px-6 text-center"
      >
        <div className="relative mb-5 h-20 w-20 mx-auto">
          <div className="relative h-20 w-20 rounded-full overflow-hidden border-2 border-[#DDD6FE] shadow-md bg-white">
            {profileImage ? (
              <img
                src={profileImage}
                alt={userName}
                className="w-full h-full object-cover object-center rounded-full"
              />
            ) : (
              <div className="w-full h-full bg-[#635BFF] flex items-center justify-center font-bold text-2xl text-white">
                {getInitials(userName)}
              </div>
            )}
          </div>
          <span className="absolute bottom-1 right-1 h-4 w-4 rounded-full bg-[#0D9488] border-2 border-[#FFFFFF]" />
        </div>

        <div className="space-y-1 mb-5">
          <p className="text-2xs uppercase tracking-[0.2em] text-[#64748B] font-bold">
            Session Verified
          </p>
          <h2 className="text-xl font-bold tracking-tight text-[#111827] font-display">
            Welcome back, <span className="text-[#635BFF]">{userName}</span>
          </h2>
          <p className="text-[11px] uppercase tracking-wider text-[#64748B] font-semibold">
            {userRole || 'Brand Intelligence Workspace'}
          </p>
        </div>

        <div className="bg-[#FFFFFF] px-5 py-3 border border-[#E2E8F0] rounded-2xl shadow-card-light flex items-center gap-2 text-xs text-[#64748B] font-medium">
          <span className="h-2 w-2 bg-[#0D9488] rounded-full animate-pulse" />
          <span>Entering your BrandPulse workspace...</span>
        </div>
      </motion.div>
    </div>
  );
};
