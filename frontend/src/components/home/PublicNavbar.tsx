import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion, useScroll } from 'framer-motion';
import { ArrowRight, Menu, X } from 'lucide-react';
import { Button } from '../ui';
import { EASE_OUT_EXPO, SPRING_SNAPPY } from '../../lib/motion';
import { ThemeToggle } from '../../context/ThemeContext';

export interface PublicNavbarProps {
  onNavigateSection: (sectionId: string) => void;
  onSignInClick: () => void;
  onGetStartedClick: () => void;
  revealed?: boolean;
}

const NAV_LINKS = [
  { label: 'Product', target: 'product' },
  { label: 'Features', target: 'features' },
  { label: 'How It Works', target: 'how-it-works' },
  { label: 'About', target: 'about' },
] as const;

const OBSERVED_SECTIONS = [
  'hero',
  'product',
  'features',
  'copilot',
  'how-it-works',
  'sentiment-intelligence',
  'about',
];

/**
 * Floating premium public navigation bar with animated BrandPulse heartbeat logo,
 * scroll-triggered elevation morph, theme switcher, and responsive mobile drawer.
 */
export const PublicNavbar: React.FC<PublicNavbarProps> = ({
  onNavigateSection,
  onSignInClick,
  onGetStartedClick,
  revealed = true,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [activeSection, setActiveSection] = useState<string>('');
  const shouldReduceMotion = useReducedMotion();
  const { scrollY, scrollYProgress } = useScroll();

  useEffect(() => {
    const unsubscribe = scrollY.on('change', (latest) => {
      setScrolled(latest > 28);
    });
    return () => unsubscribe();
  }, [scrollY]);

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;

    const elements = OBSERVED_SECTIONS.map((id) => document.getElementById(id)).filter(
      (el): el is HTMLElement => Boolean(el)
    );

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);

        if (visible.length === 0) return;
        const id = visible[0].target.id;
        if (id === 'hero') {
          setActiveSection('');
        } else if (id === 'copilot') {
          setActiveSection('features');
        } else if (id === 'sentiment-intelligence') {
          setActiveSection('how-it-works');
        } else {
          setActiveSection(id);
        }
      },
      {
        rootMargin: '-25% 0px -55% 0px',
        threshold: [0.1, 0.25, 0.5],
      }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  const handleLinkClick = (target: string) => {
    setMobileOpen(false);
    setActiveSection(target === 'hero' ? '' : target);
    onNavigateSection(target);
  };

  return (
    <motion.header
      initial={shouldReduceMotion ? false : { opacity: 0, y: -14 }}
      animate={revealed ? { opacity: 1, y: 0 } : { opacity: 0, y: -14 }}
      transition={{ duration: 0.52, ease: EASE_OUT_EXPO }}
      className={`fixed top-0 inset-x-0 z-40 transition-all duration-300 ${
        scrolled ? 'pt-2.5 sm:pt-3 px-3 sm:px-6' : 'pt-3 sm:pt-4 px-3 sm:px-6'
      }`}
    >
      <div
        className={`mx-auto transition-all duration-300 ${
          scrolled
            ? 'max-w-5xl rounded-2xl bg-[#FFFFFF]/88 dark:bg-[#101626]/86 backdrop-blur-xl border border-[#E2E8F0]/90 dark:border-[#293044]/90 shadow-[0_14px_38px_-14px_rgba(16,19,33,0.16)] dark:shadow-[0_18px_42px_-12px_rgba(0,0,0,0.65)]'
            : 'max-w-7xl rounded-2xl bg-[#FFFFFF]/55 dark:bg-[#101626]/45 backdrop-blur-md border border-[#E2E8F0]/55 dark:border-[#293044]/55'
        }`}
      >
        <div
          className={`px-3.5 sm:px-5 flex items-center justify-between gap-3 transition-all duration-300 ${
            scrolled ? 'h-14' : 'h-16'
          }`}
        >
          {/* Animated BrandPulse AI Logo */}
          <button
            type="button"
            onClick={() => handleLinkClick('hero')}
            className="flex items-center gap-2.5 text-left group cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#635BFF]/50 rounded-xl shrink-0"
          >
            <span className="relative h-9 w-9 rounded-xl bg-gradient-to-br from-[#635BFF] via-[#7C3AED] to-[#8B5CF6] p-[1px] shadow-[0_6px_18px_-4px_rgba(99,91,255,0.45)] group-hover:scale-105 transition-transform duration-200">
              <span className="h-full w-full rounded-[11px] bg-[#101626] dark:bg-[#090D19] flex items-center justify-center">
                <svg viewBox="0 0 28 28" fill="none" className="h-5 w-5" aria-hidden="true">
                  <motion.path
                    d="M3 14.5H7.5L10.5 7.5L14 21L17.5 11L20 14.5H25"
                    stroke="#A5B4FC"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    animate={
                      shouldReduceMotion
                        ? undefined
                        : { opacity: [0.85, 1, 0.85] }
                    }
                    transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
                  />
                </svg>
              </span>
            </span>
            <span className="font-display font-extrabold text-[15px] sm:text-base tracking-tight text-[#101321] dark:text-[#F8FAFC] flex items-center gap-1.5 whitespace-nowrap">
              BrandPulse
              <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-[#EDE9FE] dark:bg-[#818CF8]/18 text-[#635BFF] dark:text-[#A5B4FC] border border-[#DDD6FE] dark:border-[#818CF8]/35 font-bold uppercase tracking-wider">
                AI
              </span>
            </span>
          </button>

          {/* Desktop Navigation Links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-1"
          >
            {NAV_LINKS.map((link) => {
              const isActive = activeSection === link.target;
              return (
                <button
                  key={link.target}
                  type="button"
                  onClick={() => handleLinkClick(link.target)}
                  aria-current={isActive ? 'location' : undefined}
                  className={`relative px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors duration-150 cursor-pointer whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#635BFF]/45 ${
                    isActive
                      ? 'text-[#635BFF] dark:text-[#F8FAFC]'
                      : 'text-[#64748B] dark:text-[#AAB4C8] hover:text-[#101321] dark:hover:text-[#F8FAFC]'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId={shouldReduceMotion ? undefined : 'public-floating-nav-pill'}
                      transition={shouldReduceMotion ? { duration: 0 } : SPRING_SNAPPY}
                      aria-hidden="true"
                      className="absolute inset-0 rounded-xl bg-[#EDE9FE]/85 dark:bg-[#818CF8]/18 border border-[#DDD6FE] dark:border-[#818CF8]/35"
                    />
                  )}
                  <span className="relative z-10">{link.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Desktop Theme + Auth Actions */}
          <div className="hidden md:flex items-center gap-2 shrink-0">
            <ThemeToggle compact />
            <Button
              variant="ghost"
              size="sm"
              onClick={onSignInClick}
              className="text-[#101321] dark:text-[#F8FAFC] hover:bg-[#EDE9FE]/55 dark:hover:bg-[#151C2E] px-3.5 whitespace-nowrap"
            >
              Sign In
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={onGetStartedClick}
              rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
              className="px-4 whitespace-nowrap shadow-[0_6px_18px_-4px_rgba(99,91,255,0.42)]"
            >
              Get Started
            </Button>
          </div>

          {/* Mobile Controls */}
          <div className="md:hidden flex items-center gap-2">
            <ThemeToggle compact />
            <button
              type="button"
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen((prev) => !prev)}
              className="h-9 w-9 inline-flex items-center justify-center rounded-xl bg-[#FFFFFF]/90 dark:bg-[#151C2E] border border-[#E2E8F0] dark:border-[#293044] text-[#101321] dark:text-[#F8FAFC] hover:border-[#635BFF] transition-colors cursor-pointer"
            >
              {mobileOpen ? <X className="h-4.5 w-4.5" /> : <Menu className="h-4.5 w-4.5" />}
            </button>
          </div>
        </div>

        {/* Scroll Progress Hairline */}
        {!shouldReduceMotion && scrolled && (
          <div className="px-4 pb-[1px]">
            <motion.div
              aria-hidden="true"
              style={{ scaleX: scrollYProgress }}
              className="h-[1.5px] w-full origin-left rounded-full bg-gradient-to-r from-[#635BFF] via-[#A78BFA] to-[#0D9488]"
            />
          </div>
        )}

        {/* Mobile Drawer */}
        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
              animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, height: 'auto' }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
              transition={{ duration: 0.24, ease: EASE_OUT_EXPO }}
              className="md:hidden overflow-hidden border-t border-[#E2E8F0] dark:border-[#293044] bg-[#FFFFFF]/96 dark:bg-[#101626]/96 backdrop-blur-xl rounded-b-2xl"
            >
              <div className="px-4 py-4 space-y-1.5">
                {NAV_LINKS.map((link) => {
                  const isActive = activeSection === link.target;
                  return (
                    <button
                      key={link.target}
                      type="button"
                      onClick={() => handleLinkClick(link.target)}
                      className={`w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer flex items-center justify-between ${
                        isActive
                          ? 'bg-[#EDE9FE] dark:bg-[#818CF8]/18 text-[#635BFF] dark:text-[#A5B4FC]'
                          : 'text-[#101321] dark:text-[#F8FAFC] hover:bg-[#F8F9FC] dark:hover:bg-[#151C2E]'
                      }`}
                    >
                      <span>{link.label}</span>
                      {isActive && (
                        <span className="h-1.5 w-1.5 rounded-full bg-[#635BFF] dark:bg-[#818CF8]" />
                      )}
                    </button>
                  );
                })}

                <div className="pt-3 mt-2 border-t border-[#E2E8F0] dark:border-[#293044] grid grid-cols-2 gap-2.5">
                  <Button
                    variant="secondary"
                    size="md"
                    onClick={() => {
                      setMobileOpen(false);
                      onSignInClick();
                    }}
                    className="dark:bg-[#151C2E] dark:text-[#F8FAFC] dark:border-[#293044]"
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
      </div>
    </motion.header>
  );
};
