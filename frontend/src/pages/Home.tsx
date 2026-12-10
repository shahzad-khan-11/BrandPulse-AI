import React, { Suspense, lazy, useState } from 'react';
import { Button, Modal } from '../components/ui';
import { usePublicStats } from '../hooks/usePublicStats';
import { PublicNavbar } from '../components/home/PublicNavbar';
import { HeroSection } from '../components/home/HeroSection';
import { ProductShowcaseSection } from '../components/home/ProductShowcaseSection';
import { PublicFooter, type FooterDocTopic } from '../components/home/PublicFooter';

const FeaturesSection = lazy(() =>
  import('../components/home/FeaturesSection').then((m) => ({ default: m.FeaturesSection }))
);
const CopilotShowcaseSection = lazy(() =>
  import('../components/home/CopilotShowcaseSection').then((m) => ({
    default: m.CopilotShowcaseSection,
  }))
);
const HowItWorksSection = lazy(() =>
  import('../components/home/HowItWorksSection').then((m) => ({
    default: m.HowItWorksSection,
  }))
);
const SentimentIntelligenceSection = lazy(() =>
  import('../components/home/SentimentIntelligenceSection').then((m) => ({
    default: m.SentimentIntelligenceSection,
  }))
);
const AboutSection = lazy(() =>
  import('../components/home/AboutSection').then((m) => ({ default: m.AboutSection }))
);
const FinalCtaSection = lazy(() =>
  import('../components/home/FinalCtaSection').then((m) => ({ default: m.FinalCtaSection }))
);

export interface HomeProps {
  onSignInClick: () => void;
  onGetStartedClick: () => void;
  introRevealed?: boolean;
}

const TOPIC_CONTENT: Record<FooterDocTopic, { title: string; body: string }> = {
  about: {
    title: 'About BrandPulse AI',
    body: 'BrandPulse AI is an AI-powered brand reputation monitoring and sentiment analysis platform built to help teams consolidate available brand conversations, detect emerging risks, and brief leadership clearly.',
  },
  contact: {
    title: 'Contact & Workspace Support',
    body: 'Create an account or sign in to access in-app workspace settings, integration diagnostics, and your organization-scoped AI Copilot.',
  },
  privacy: {
    title: 'Privacy Policy',
    body: 'BrandPulse AI isolates brand data strictly within authorized organization boundaries. Public homepage previews only display explicitly public aggregate datasets when available and never expose private workspace records.',
  },
  terms: {
    title: 'Terms of Use',
    body: 'Use of BrandPulse AI monitoring pipelines, sentiment analytics, executive reporting tools, and external API integrations is governed by your organization workspace access terms and connected provider policies.',
  },
};

const SectionSkeleton: React.FC = () => (
  <div className="py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
    <div className="h-48 rounded-3xl bp-skeleton border border-[#E2E8F0] dark:border-[#293044]" />
  </div>
);

/**
 * Redesigned BrandPulse AI public homepage — cinematic typography,
 * interactive Intelligence Core, dual Light/Dark design system, and lazy-loaded sections.
 */
const Home: React.FC<HomeProps> = ({
  onSignInClick,
  onGetStartedClick,
  introRevealed = true,
}) => {
  const [footerTopic, setFooterTopic] = useState<FooterDocTopic | null>(null);
  const { stats, loading, refreshing, error, lastUpdated, refresh } = usePublicStats(30);

  const scrollToSection = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F9FC] dark:bg-[#090D19] text-[#101321] dark:text-[#F8FAFC] font-body selection:bg-[#EDE9FE] selection:text-[#635BFF] dark:selection:bg-[#818CF8]/30 dark:selection:text-[#F8FAFC]">
      <PublicNavbar
        revealed={introRevealed}
        onNavigateSection={scrollToSection}
        onSignInClick={onSignInClick}
        onGetStartedClick={onGetStartedClick}
      />

      <main>
        <HeroSection
          revealed={introRevealed}
          onStartMonitoringClick={onGetStartedClick}
          onExploreClick={() => scrollToSection('product')}
        />

        <ProductShowcaseSection
          stats={stats}
          loading={loading}
          refreshing={refreshing}
          error={error}
          lastUpdated={lastUpdated}
          onRefresh={() => refresh(true)}
        />

        <div id="features" className="scroll-mt-16">
          <Suspense fallback={<SectionSkeleton />}>
            <FeaturesSection />
          </Suspense>
        </div>

        <div id="copilot" className="scroll-mt-16">
          <Suspense fallback={<SectionSkeleton />}>
            <CopilotShowcaseSection />
          </Suspense>
        </div>

        <div id="how-it-works" className="scroll-mt-16">
          <Suspense fallback={<SectionSkeleton />}>
            <HowItWorksSection />
          </Suspense>
        </div>

        <div id="sentiment-intelligence" className="scroll-mt-16">
          <Suspense fallback={<SectionSkeleton />}>
            <SentimentIntelligenceSection />
          </Suspense>
        </div>

        <div id="about" className="scroll-mt-16">
          <Suspense fallback={<SectionSkeleton />}>
            <AboutSection />
          </Suspense>
        </div>

        <Suspense fallback={<SectionSkeleton />}>
          <FinalCtaSection
            onStartMonitoringClick={onGetStartedClick}
            onSignInClick={onSignInClick}
          />
        </Suspense>
      </main>

      <PublicFooter
        onNavigateSection={scrollToSection}
        onOpenTopic={(topic) => setFooterTopic(topic)}
        onSignInClick={onSignInClick}
        onGetStartedClick={onGetStartedClick}
      />

      <Modal
        open={Boolean(footerTopic)}
        onClose={() => setFooterTopic(null)}
        title={footerTopic ? TOPIC_CONTENT[footerTopic].title : ''}
        size="sm"
        footer={
          <Button variant="primary" size="sm" onClick={() => setFooterTopic(null)}>
            Close
          </Button>
        }
      >
        {footerTopic && (
          <p className="text-sm text-[#64748B] dark:text-[#AAB4C8] leading-relaxed">
            {TOPIC_CONTENT[footerTopic].body}
          </p>
        )}
      </Modal>
    </div>
  );
};

export default Home;
