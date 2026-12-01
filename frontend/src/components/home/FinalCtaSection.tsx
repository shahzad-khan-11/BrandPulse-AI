import React from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import { Button, ScrollReveal } from '../ui';

export interface FinalCtaSectionProps {
  onGetStartedClick: () => void;
  onExploreFeaturesClick: () => void;
}

/**
 * Light lavender CTA card band with crisp white accents and dual action buttons.
 */
export const FinalCtaSection: React.FC<FinalCtaSectionProps> = ({
  onGetStartedClick,
  onExploreFeaturesClick,
}) => {
  return (
    <section
      id="about"
      className="relative py-20 sm:py-24 bg-[#FFFFFF] overflow-hidden"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <ScrollReveal>
          <div className="relative rounded-3xl bg-gradient-to-br from-[#F1EDFF] via-[#F7F5FF] to-[#EAF2FF] border border-[#DCD2FF] p-8 sm:p-12 lg:p-14 text-center overflow-hidden">
            <div className="relative z-10 max-w-2xl mx-auto space-y-5">
              <div className="flex justify-center">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFFFFF] border border-[#DCD2FF] text-2xs font-bold uppercase tracking-wider text-[#6D4AFF]">
                  <Sparkles className="h-3.5 w-3.5 text-[#6D4AFF]" />
                  BrandPulse AI
                </span>
              </div>

              <h2 className="font-display font-extrabold text-3xl sm:text-4xl tracking-tight text-[#171A2B]">
                Your Brand Deserves Better Intelligence.
              </h2>

              <p className="text-sm sm:text-base text-[#687087] leading-relaxed">
                Start understanding your brand reputation with a clearer view of every conversation.
              </p>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5 pt-2">
                <Button
                  variant="primary"
                  size="lg"
                  onClick={onGetStartedClick}
                  rightIcon={<ArrowRight className="h-4 w-4" />}
                  className="w-full sm:w-auto px-8"
                >
                  Get Started
                </Button>
                <Button
                  variant="secondary"
                  size="lg"
                  onClick={onExploreFeaturesClick}
                  className="w-full sm:w-auto px-7"
                >
                  Explore Features
                </Button>
              </div>
            </div>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
};
