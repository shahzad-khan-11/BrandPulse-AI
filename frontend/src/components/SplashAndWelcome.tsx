import React, { useEffect, useState } from 'react';
import { Activity, Sparkles } from 'lucide-react';
import { getInitials } from '../utils/avatar';

interface SplashProps {
  onFinish?: () => void;
}

export const SplashScreen: React.FC<SplashProps> = ({ onFinish }) => {
  const [progress, setProgress] = useState(0);
  const [messageIndex, setMessageIndex] = useState(0);

  const messages = [
    'Initializing AI Intelligence...',
    'Connecting to Automation Engine...',
    'Loading Brand Analytics...',
    'Preparing Dashboard...',
  ];

  useEffect(() => {
    const duration = 2500;
    const intervalTime = 16;
    const increment = 100 / (duration / intervalTime);

    const timer = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          clearInterval(timer);
          setTimeout(() => {
            if (onFinish) onFinish();
          }, 400);
          return 100;
        }
        return prev + increment;
      });
    }, intervalTime);

    return () => clearInterval(timer);
  }, [onFinish]);

  useEffect(() => {
    if (progress < 25) {
      setMessageIndex(0);
    } else if (progress < 50) {
      setMessageIndex(1);
    } else if (progress < 75) {
      setMessageIndex(2);
    } else {
      setMessageIndex(3);
    }
  }, [progress]);

  return (
    <div className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-[#F8F9FC] text-[#171A2B] select-none overflow-hidden font-sans">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 left-1/2 -translate-x-1/2 h-[420px] w-[680px] rounded-full bg-[#F1EDFF] blur-[90px]"
      />

      <div className="relative flex flex-col items-center max-w-sm px-6 text-center animate-scale-up">
        <div className="relative h-20 w-20 rounded-2xl bg-[#6D4AFF] flex items-center justify-center shadow-[0_12px_28px_-6px_rgba(109,74,255,0.38)] mb-7">
          <Activity className="h-10 w-10 text-white" />
        </div>

        <h1 className="text-3xl font-extrabold tracking-tight mb-2 text-[#171A2B] font-display">
          BrandPulse AI
        </h1>

        <p className="text-2xs uppercase tracking-[0.2em] text-[#6D4AFF] font-bold mb-10 flex items-center gap-2 justify-center">
          <Sparkles className="h-3.5 w-3.5" />
          Multi-Brand Intelligence Platform
        </p>

        <div className="w-64 h-1.5 bg-[#E8EAF2] rounded-full overflow-hidden mb-4">
          <div
            className="h-full bg-gradient-to-r from-[#6D4AFF] to-[#8B5CF6] transition-all duration-75 ease-out rounded-full"
            style={{ width: `${progress}%` }}
          />
        </div>

        <div className="h-6 flex items-center justify-center">
          <span className="text-2xs font-semibold tracking-wider text-[#687087] uppercase">
            {messages[messageIndex]} {Math.min(100, Math.round(progress))}%
          </span>
        </div>
      </div>
    </div>
  );
};

interface WelcomeProps {
  userName: string;
  userRole?: string;
  profileImage?: string | null;
}

export const WelcomeScreen: React.FC<WelcomeProps> = ({ userName, userRole, profileImage }) => {
  return (
    <div className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-[#F8F9FC] text-[#171A2B] select-none overflow-hidden font-sans">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 left-1/2 -translate-x-1/2 h-[420px] w-[680px] rounded-full bg-[#F1EDFF] blur-[90px]"
      />

      <div className="relative flex flex-col items-center max-w-sm px-6 text-center animate-scale-up">
        <div className="relative mb-6 h-24 w-24 mx-auto">
          <div className="relative h-24 w-24 rounded-full overflow-hidden border-2 border-[#DCD2FF] shadow-md bg-white">
            {profileImage ? (
              <img
                src={profileImage}
                alt={userName}
                className="w-full h-full object-cover object-center rounded-full"
              />
            ) : (
              <div className="w-full h-full bg-[#6D4AFF] flex items-center justify-center font-bold text-3xl text-white">
                {getInitials(userName)}
              </div>
            )}
          </div>
          <span className="absolute bottom-1 right-1 h-4.5 w-4.5 rounded-full bg-[#16A36A] border-2 border-[#FFFFFF]" />
        </div>

        <div className="space-y-1.5 mb-7">
          <p className="text-2xs uppercase tracking-[0.2em] text-[#687087] font-bold">
            Session Authorized
          </p>
          <h2 className="text-2xl font-bold tracking-tight text-[#171A2B] font-display">
            Welcome Back,
          </h2>
          <h3 className="text-2xl font-extrabold text-[#6D4AFF] font-display">
            {userName}
          </h3>
          <p className="text-2xs uppercase tracking-wider text-[#687087] font-semibold pt-1">
            {userRole || 'Brand Intelligence Specialist'}
          </p>
        </div>

        <div className="bg-[#FFFFFF] px-6 py-4 border border-[#E8EAF2] rounded-2xl w-72 shadow-card-light">
          <div className="flex flex-col items-center gap-2">
            <div className="flex items-center gap-1.5 justify-center">
              <span className="h-2 w-2 bg-[#16A36A] rounded-full animate-pulse" />
              <span className="text-2xs uppercase tracking-wider text-[#16A36A] font-bold">
                Intelligence Systems Online
              </span>
            </div>

            <div className="flex items-center gap-2 text-xs text-[#687087] font-medium">
              <div className="animate-spin h-3.5 w-3.5 border-2 border-[#6D4AFF] border-t-transparent rounded-full" />
              <span>Loading your workspace...</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
