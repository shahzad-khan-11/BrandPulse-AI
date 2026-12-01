import React from 'react';
import { Activity } from 'lucide-react';

export type FooterDocTopic = 'about' | 'contact' | 'privacy' | 'terms';

export interface PublicFooterProps {
  onNavigateSection: (sectionId: string) => void;
  onOpenTopic: (topic: FooterDocTopic) => void;
}

/**
 * Clean light public footer with Product, Features, Solutions, About, Contact, Privacy Policy, and Terms links.
 */
export const PublicFooter: React.FC<PublicFooterProps> = ({
  onNavigateSection,
  onOpenTopic,
}) => {
  return (
    <footer className="bg-[#FFFFFF] border-t border-[#E8EAF2] text-[#687087]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-14 space-y-10">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
          {/* Brand Description */}
          <div className="md:col-span-4 space-y-3">
            <button
              type="button"
              onClick={() => onNavigateSection('hero')}
              className="flex items-center gap-2.5 text-left cursor-pointer"
            >
              <span className="h-9 w-9 rounded-xl bg-[#6D4AFF] flex items-center justify-center shadow-[0_3px_10px_rgba(109,74,255,0.28)]">
                <Activity className="h-4.5 w-4.5 text-white" />
              </span>
              <span className="font-display font-extrabold text-base text-[#171A2B]">
                BrandPulse AI
              </span>
            </button>
            <p className="text-xs sm:text-sm text-[#687087] leading-relaxed max-w-sm">
              AI-powered multi-brand intelligence and reputation management platform helping teams
              monitor conversations, understand sentiment, and act faster.
            </p>
          </div>

          {/* Product */}
          <div className="md:col-span-2 space-y-3">
            <h3 className="text-2xs font-bold uppercase tracking-wider text-[#171A2B]">
              Product
            </h3>
            <ul className="space-y-2 text-xs text-[#687087]">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateSection('product')}
                  className="hover:text-[#6D4AFF] transition-colors cursor-pointer"
                >
                  Multi-Source Listening
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateSection('analytics-preview')}
                  className="hover:text-[#6D4AFF] transition-colors cursor-pointer"
                >
                  Analytics Preview
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateSection('how-it-works')}
                  className="hover:text-[#6D4AFF] transition-colors cursor-pointer"
                >
                  How It Works
                </button>
              </li>
            </ul>
          </div>

          {/* Features */}
          <div className="md:col-span-2 space-y-3">
            <h3 className="text-2xs font-bold uppercase tracking-wider text-[#171A2B]">
              Features
            </h3>
            <ul className="space-y-2 text-xs text-[#687087]">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateSection('features')}
                  className="hover:text-[#6D4AFF] transition-colors cursor-pointer"
                >
                  Unified Mentions Inbox
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateSection('insights')}
                  className="hover:text-[#6D4AFF] transition-colors cursor-pointer"
                >
                  AI Sentiment &amp; Emotion
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateSection('features')}
                  className="hover:text-[#6D4AFF] transition-colors cursor-pointer"
                >
                  Competitor Intelligence
                </button>
              </li>
            </ul>
          </div>

          {/* Solutions */}
          <div className="md:col-span-2 space-y-3">
            <h3 className="text-2xs font-bold uppercase tracking-wider text-[#171A2B]">
              Solutions
            </h3>
            <ul className="space-y-2 text-xs text-[#687087]">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateSection('solutions')}
                  className="hover:text-[#6D4AFF] transition-colors cursor-pointer"
                >
                  Monitor
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateSection('solutions')}
                  className="hover:text-[#6D4AFF] transition-colors cursor-pointer"
                >
                  Understand
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateSection('solutions')}
                  className="hover:text-[#6D4AFF] transition-colors cursor-pointer"
                >
                  Act
                </button>
              </li>
            </ul>
          </div>

          {/* Company & Legal */}
          <div className="md:col-span-2 space-y-3">
            <h3 className="text-2xs font-bold uppercase tracking-wider text-[#171A2B]">
              Company
            </h3>
            <ul className="space-y-2 text-xs text-[#687087]">
              <li>
                <button
                  type="button"
                  onClick={() => onOpenTopic('about')}
                  className="hover:text-[#6D4AFF] transition-colors cursor-pointer"
                >
                  About
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenTopic('contact')}
                  className="hover:text-[#6D4AFF] transition-colors cursor-pointer"
                >
                  Contact
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenTopic('privacy')}
                  className="hover:text-[#6D4AFF] transition-colors cursor-pointer"
                >
                  Privacy Policy
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenTopic('terms')}
                  className="hover:text-[#6D4AFF] transition-colors cursor-pointer"
                >
                  Terms
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-6 border-t border-[#E8EAF2] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#687087]">
          <p>&copy; {new Date().getFullYear()} BrandPulse AI. All rights reserved.</p>
          <p className="text-2xs uppercase tracking-wider text-[#8E95AA] font-bold">
            Multi-Brand Intelligence Platform
          </p>
        </div>
      </div>
    </footer>
  );
};
