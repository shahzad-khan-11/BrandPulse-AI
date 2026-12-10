import React from 'react';
import { Layers, Lock, MessageSquare, Sparkles } from 'lucide-react';
import { ScrollReveal, StaggerGroup, StaggerItem } from '../ui';

const PILLARS = [
  {
    icon: MessageSquare,
    title: 'Why Brand Monitoring Matters',
    body: 'Public trust shifts quickly across newsrooms, review portals, and customer channels. Teams need early visibility before isolated complaints become widespread reputation challenges.',
    accent: '#635BFF',
  },
  {
    icon: Layers,
    title: 'Solving Scattered Conversations',
    body: 'Feedback lives in disconnected places—press articles, review spreadsheets, local ratings, and webhook streams. BrandPulse AI consolidates available inputs into one structured timeline.',
    accent: '#3B82F6',
  },
  {
    icon: Sparkles,
    title: 'AI-Assisted Clarity, Not Guesswork',
    body: 'Artificial intelligence accelerates polarity scoring, topic clustering, and executive summarization while keeping original source excerpts and verified metrics visible for human review.',
    accent: '#8B5CF6',
  },
  {
    icon: Lock,
    title: 'Built for Decision-Making & Security',
    body: 'Every workspace enforces strict organization-level isolation, JWT authentication, and role-based access control so leadership and CX teams act confidently on their own data.',
    accent: '#0D9488',
  },
];

/**
 * Editorial About BrandPulse AI section grounded strictly in genuine product purpose
 * and architecture—without fabricated testimonials, awards, or fake customer logos.
 */
export const AboutSection: React.FC = () => {
  return (
    <section
      className="py-20 sm:py-28 bg-[#F8F9FC] dark:bg-[#090D19] border-b border-[#E2E8F0] dark:border-[#293044]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <ScrollReveal className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 space-y-3.5">
            <span className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em] text-[#635BFF] dark:text-[#A5B4FC]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#635BFF] dark:bg-[#818CF8]" />
              About BrandPulse AI
            </span>
            <h2 className="font-display font-extrabold text-3xl sm:text-4xl lg:text-[2.625rem] leading-[1.1] tracking-tight text-[#101321] dark:text-[#F8FAFC]">
              Designed to turn brand noise into clarity.
            </h2>
          </div>

          <div className="lg:col-span-7 space-y-4 text-sm sm:text-base text-[#64748B] dark:text-[#AAB4C8] leading-relaxed">
            <p>
              <strong className="text-[#101321] dark:text-[#F8FAFC]">
                BrandPulse AI: An AI-Powered Brand Reputation Monitoring and Sentiment Analysis
                Platform
              </strong>{' '}
              brings brand tracking, sentiment classification, risk triage, and executive reporting
              together inside a focused workspace.
            </p>
            <p>
              Instead of forcing teams to jump between spreadsheets, search alerts, and manual
              summaries, BrandPulse organizes available signals from configured feeds and customer
              feedback into clear insights that support faster, more thoughtful decisions.
            </p>
          </div>
        </ScrollReveal>

        <StaggerGroup className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {PILLARS.map((item) => {
            const Icon = item.icon;
            return (
              <StaggerItem key={item.title} hoverLift>
                <div className="h-full rounded-2xl bg-[#FFFFFF] dark:bg-[#151C2E] border border-[#E2E8F0] dark:border-[#293044] p-6 sm:p-7 space-y-3 transition-colors">
                  <div
                    className="h-10 w-10 rounded-xl flex items-center justify-center"
                    style={{
                      backgroundColor: `${item.accent}1A`,
                      color: item.accent,
                    }}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="font-display text-lg font-bold text-[#101321] dark:text-[#F8FAFC]">
                    {item.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#64748B] dark:text-[#AAB4C8] leading-relaxed">
                    {item.body}
                  </p>
                </div>
              </StaggerItem>
            );
          })}
        </StaggerGroup>
      </div>
    </section>
  );
};
