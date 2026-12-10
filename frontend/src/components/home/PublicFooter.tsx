import React from 'react';
import { Activity } from 'lucide-react';

export type FooterDocTopic = 'about' | 'contact' | 'privacy' | 'terms';

export interface PublicFooterProps {
  onNavigateSection: (sectionId: string) => void;
  onOpenTopic: (topic: FooterDocTopic) => void;
  onSignInClick: () => void;
  onGetStartedClick: () => void;
}

/**
 * Multi-column theme-aware public footer with verified section anchors,
 * auth triggers, and informational modals (no dead links).
 */
export const PublicFooter: React.FC<PublicFooterProps> = ({
  onNavigateSection,
  onOpenTopic,
  onSignInClick,
  onGetStartedClick,
}) => {
  return (
    <footer className="bg-[#FFFFFF] dark:bg-[#090D19] text-[#64748B] dark:text-[#AAB4C8]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-10">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-10">
          {/* Brand Summary */}
          <div className="md:col-span-5 space-y-3.5">
            <button
              type="button"
              onClick={() => onNavigateSection('hero')}
              className="flex items-center gap-2.5 text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#635BFF]/40 rounded-xl"
            >
              <span className="h-9 w-9 rounded-xl bg-gradient-to-br from-[#635BFF] to-[#8B5CF6] flex items-center justify-center shadow-[0_4px_14px_rgba(99,91,255,0.3)]">
                <Activity className="h-4.5 w-4.5 text-white" />
              </span>
              <span className="font-display font-extrabold text-base text-[#101321] dark:text-[#F8FAFC] flex items-center gap-1.5">
                BrandPulse
                <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-[#EDE9FE] dark:bg-[#818CF8]/18 text-[#635BFF] dark:text-[#A5B4FC] border border-[#DDD6FE] dark:border-[#818CF8]/35 font-bold uppercase tracking-wider">
                  AI
                </span>
              </span>
            </button>
            <p className="text-xs sm:text-sm text-[#64748B] dark:text-[#AAB4C8] leading-relaxed max-w-sm">
              An AI-powered brand reputation monitoring and sentiment analysis platform designed to
              turn scattered conversations into clear, actionable intelligence.
            </p>
          </div>

          {/* Product */}
          <div className="md:col-span-2 space-y-3">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#101321] dark:text-[#F8FAFC] font-display">
              Product
            </h3>
            <ul className="space-y-2 text-xs">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateSection('product')}
                  className="hover:text-[#635BFF] dark:hover:text-[#818CF8] transition-colors cursor-pointer"
                >
                  Workspace Preview
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateSection('features')}
                  className="hover:text-[#635BFF] dark:hover:text-[#818CF8] transition-colors cursor-pointer"
                >
                  Features
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateSection('copilot')}
                  className="hover:text-[#635BFF] dark:hover:text-[#818CF8] transition-colors cursor-pointer"
                >
                  AI Copilot
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateSection('sentiment-intelligence')}
                  className="hover:text-[#635BFF] dark:hover:text-[#818CF8] transition-colors cursor-pointer"
                >
                  Sentiment AI
                </button>
              </li>
            </ul>
          </div>

          {/* Platform */}
          <div className="md:col-span-2 space-y-3">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#101321] dark:text-[#F8FAFC] font-display">
              Platform
            </h3>
            <ul className="space-y-2 text-xs">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateSection('how-it-works')}
                  className="hover:text-[#635BFF] dark:hover:text-[#818CF8] transition-colors cursor-pointer"
                >
                  How It Works
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateSection('about')}
                  className="hover:text-[#635BFF] dark:hover:text-[#818CF8] transition-colors cursor-pointer"
                >
                  About
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onSignInClick}
                  className="hover:text-[#635BFF] dark:hover:text-[#818CF8] transition-colors cursor-pointer"
                >
                  Sign In
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onGetStartedClick}
                  className="hover:text-[#635BFF] dark:hover:text-[#818CF8] transition-colors cursor-pointer"
                >
                  Get Started
                </button>
              </li>
            </ul>
          </div>

          {/* Governance & Info */}
          <div className="md:col-span-3 space-y-3">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#101321] dark:text-[#F8FAFC] font-display">
              Information
            </h3>
            <ul className="space-y-2 text-xs">
              <li>
                <button
                  type="button"
                  onClick={() => onOpenTopic('about')}
                  className="hover:text-[#635BFF] dark:hover:text-[#818CF8] transition-colors cursor-pointer"
                >
                  Platform Overview
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenTopic('contact')}
                  className="hover:text-[#635BFF] dark:hover:text-[#818CF8] transition-colors cursor-pointer"
                >
                  Contact &amp; Support
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenTopic('privacy')}
                  className="hover:text-[#635BFF] dark:hover:text-[#818CF8] transition-colors cursor-pointer"
                >
                  Privacy Policy
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenTopic('terms')}
                  className="hover:text-[#635BFF] dark:hover:text-[#818CF8] transition-colors cursor-pointer"
                >
                  Terms of Use
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-6 border-t border-[#E2E8F0] dark:border-[#293044] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <p>&copy; {new Date().getFullYear()} BrandPulse AI. All rights reserved.</p>
          <p className="text-[11px] uppercase tracking-wider text-[#64748B] dark:text-[#AAB4C8] font-bold">
            AI Brand Reputation Monitoring &amp; Sentiment Intelligence
          </p>
        </div>
      </div>
    </footer>
  );
};
