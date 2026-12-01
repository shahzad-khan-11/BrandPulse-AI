import React, { useState } from 'react';
import { EnterpriseModal } from '../components/EnterpriseOverlays';
import { Button } from '../components/ui';
import { usePublicStats } from '../hooks/usePublicStats';
import { PublicNavbar } from '../components/home/PublicNavbar';
import { HeroSection } from '../components/home/HeroSection';
import { MultiSourceSection } from '../components/home/MultiSourceSection';
import { AiIntelligenceSection } from '../components/home/AiIntelligenceSection';
import { AnalyticsPreviewSection } from '../components/home/AnalyticsPreviewSection';
import { CompetitorSection } from '../components/home/CompetitorSection';
import { HowItWorksSection } from '../components/home/HowItWorksSection';
import { FeaturesSection } from '../components/home/FeaturesSection';
import { BenefitsSection } from '../components/home/BenefitsSection';
import { FinalCtaSection } from '../components/home/FinalCtaSection';
import { PublicFooter, type FooterDocTopic } from '../components/home/PublicFooter';

export interface HomeProps {
  onSignInClick: () => void;
  onGetStartedClick: () => void;
}

const TOPIC_CONTENT: Record<FooterDocTopic, { title: string; body: string }> = {
  about: {
    title: 'About BrandPulse AI',
    body: 'BrandPulse AI is a multi-brand intelligence and reputation management platform designed to help teams monitor brand conversations, evaluate sentiment and emotion with AI, compare market positioning, and act on emerging risks.',
  },
  contact: {
    title: 'Contact BrandPulse AI',
    body: 'Create a workspace account or sign in to access in-app workspace support, configuration assistance, and your AI Copilot.',
  },
  privacy: {
    title: 'Privacy Policy',
    body: 'BrandPulse AI processes workspace brand data strictly within authorized organization boundaries. Public homepage analytics aggregate only explicitly public datasets with automated PII redaction and never expose private tenant records or credentials.',
  },
  terms: {
    title: 'Terms of Use',
    body: 'Use of BrandPulse AI monitoring pipelines, executive reporting tools, and API integrations is governed by your workspace access terms and applicable platform policies.',
  },
};

/**
 * BrandPulse AI public multi-brand intelligence homepage.
 */
const Home: React.FC<HomeProps> = ({ onSignInClick, onGetStartedClick }) => {
  const [footerTopic, setFooterTopic] = useState<FooterDocTopic | null>(null);
  const { stats, loading, refreshing, error, lastUpdated, refresh } = usePublicStats(30);

  const scrollToSection = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F9FC] text-[#171A2B] font-sans selection:bg-[#F1EDFF] selection:text-[#6D4AFF]">
      <PublicNavbar
        onNavigateSection={scrollToSection}
        onSignInClick={onSignInClick}
        onGetStartedClick={onGetStartedClick}
      />

      <main>
        <HeroSection
          onExploreClick={() => scrollToSection('analytics-preview')}
          onHowItWorksClick={() => scrollToSection('how-it-works')}
          stats={stats}
          loading={loading}
        />
        <MultiSourceSection />
        <AiIntelligenceSection />
        <AnalyticsPreviewSection
          stats={stats}
          loading={loading}
          refreshing={refreshing}
          error={error}
          lastUpdated={lastUpdated}
          onRefresh={() => refresh(true)}
        />
        <CompetitorSection stats={stats} />
        <HowItWorksSection />
        <FeaturesSection />
        <BenefitsSection />
        <FinalCtaSection
          onGetStartedClick={onGetStartedClick}
          onExploreFeaturesClick={() => scrollToSection('features')}
        />
      </main>

      <PublicFooter
        onNavigateSection={scrollToSection}
        onOpenTopic={(topic) => setFooterTopic(topic)}
      />

      {/* Footer Information Modal */}
      <EnterpriseModal
        isOpen={Boolean(footerTopic)}
        onClose={() => setFooterTopic(null)}
        title={footerTopic ? TOPIC_CONTENT[footerTopic].title : ''}
        maxWidthClass="max-w-md"
      >
        {footerTopic && (
          <div className="p-6 space-y-5 bg-[#FFFFFF]">
            <p className="text-sm text-[#687087] leading-relaxed">
              {TOPIC_CONTENT[footerTopic].body}
            </p>
            <div className="flex justify-end">
              <Button variant="primary" size="sm" onClick={() => setFooterTopic(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </EnterpriseModal>
    </div>
  );
};

export default Home;
