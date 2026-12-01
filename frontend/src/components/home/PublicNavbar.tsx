import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion, useScroll } from 'framer-motion';
import { Activity, Menu, X } from 'lucide-react';
import { Button } from '../ui';
import { EASE_OUT_EXPO } from '../../lib/motion';

export interface PublicNavbarProps {
  onNavigateSection: (sectionId: string) => void;
  onSignInClick: () => void;
  onGetStartedClick: () => void;
}

const NAV_LINKS = [
  { label: 'Product', target: 'product' },
  { label: 'Features', target: 'features' },
  { label: 'Analytics', target: 'analytics-preview' },
  { label: 'How It Works', target: 'how-it-works' },
  { label: 'Solutions', target: 'solutions' },
];

/**
 * Clean light sticky public navigation bar with scroll progress indicator and responsive mobile drawer.
 */
export const PublicNavbar: React.FC<PublicNavbarProps> = ({
  onNavigateSection,
  onSignInClick,
  onGetStartedClick,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const shouldReduceMotion = useReducedMotion();
  const { scrollYProgress } = useScroll();

  useEffect(() => {
    return scrollYProgress.on('change', (latest) => {
      setScrolled(latest > 0.015);
    });
  }, [scrollYProgress]);

  const handleLinkClick = (target: string) => {
    setMobileOpen(false);
    onNavigateSection(target);
  };

  return (
    <header
      className={`sticky top-0 z-40 w-full transition-all duration-200 backdrop-blur-md ${
        scrolled
          ? 'bg-[#FFFFFF]/95 border-b border-[#E8EAF2] shadow-[0_6px_20px_-8px_rgba(23,26,43,0.08)]'
          : 'bg-[#FFFFFF]/88 border-b border-[#E8EAF2]'
      }`}
    >
      {!shouldReduceMotion && (
        <motion.div
          aria-hidden="true"
          style={{ scaleX: scrollYProgress }}
          className="h-[2px] w-full origin-left bg-gradient-to-r from-[#6D4AFF] to-[#8B5CF6]"
        />
      )}

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Brand Logo */}
        <button
          type="button"
          onClick={() => handleLinkClick('hero')}
          className="flex items-center gap-2.5 text-left group cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#6D4AFF] rounded-xl shrink-0"
        >
          <span className="h-9 w-9 rounded-xl bg-[#6D4AFF] flex items-center justify-center shadow-[0_3px_10px_rgba(109,74,255,0.28)] group-hover:scale-105 transition-transform duration-200">
            <Activity className="h-4.5 w-4.5 text-white" />
          </span>
          <span className="font-display font-extrabold text-base tracking-tight text-[#171A2B] flex items-center gap-1.5 whitespace-nowrap">
            BrandPulse
            <span className="text-2xs px-1.5 py-0.5 rounded-md bg-[#F1EDFF] text-[#6D4AFF] border border-[#DCD2FF] font-bold uppercase tracking-wider">
              AI
            </span>
          </span>
        </button>

        {/* Desktop Nav Links */}
        <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-1 xl:gap-2">
          {NAV_LINKS.map((link) => (
            <button
              key={link.target}
              type="button"
              onClick={() => handleLinkClick(link.target)}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold text-[#687087] hover:text-[#171A2B] hover:bg-[#F8F9FC] transition-colors duration-150 cursor-pointer whitespace-nowrap"
            >
              {link.label}
            </button>
          ))}
        </nav>

        {/* Desktop Actions */}
        <div className="hidden lg:flex items-center gap-2.5 shrink-0">
          <Button
            variant="ghost"
            size="sm"
            onClick={onSignInClick}
            className="text-[#171A2B] hover:bg-[#F1F3F9] px-4 whitespace-nowrap"
          >
            Sign In
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={onGetStartedClick}
            className="px-4 whitespace-nowrap"
          >
            Get Started
          </Button>
        </div>

        {/* Mobile & Tablet Menu Trigger */}
        <button
          type="button"
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen((prev) => !prev)}
          className="lg:hidden p-2 rounded-xl bg-[#F8F9FC] border border-[#E8EAF2] text-[#171A2B] hover:bg-[#F1EDFF] hover:text-[#6D4AFF] transition-colors cursor-pointer"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile & Tablet Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={shouldReduceMotion ? undefined : { opacity: 0, height: 0 }}
            animate={shouldReduceMotion ? undefined : { opacity: 1, height: 'auto' }}
            exit={shouldReduceMotion ? undefined : { opacity: 0, height: 0 }}
            transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
            className="lg:hidden overflow-hidden bg-[#FFFFFF] border-b border-[#E8EAF2]"
          >
            <div className="px-4 py-4 space-y-1">
              {NAV_LINKS.map((link) => (
                <button
                  key={link.target}
                  type="button"
                  onClick={() => handleLinkClick(link.target)}
                  className="w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-semibold text-[#171A2B] hover:text-[#6D4AFF] hover:bg-[#F1EDFF]/60 transition-colors cursor-pointer"
                >
                  {link.label}
                </button>
              ))}
              <div className="pt-3 mt-2 border-t border-[#E8EAF2] grid grid-cols-2 gap-2.5">
                <Button
                  variant="secondary"
                  size="md"
                  onClick={() => {
                    setMobileOpen(false);
                    onSignInClick();
                  }}
                >
                  Sign In
                </Button>
                <Button
                  variant="primary"
                  size="md"
                  onClick={() => {
                    setMobileOpen(false);
                    onGetStartedClick();
                  }}
                >
                  Get Started
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};
