import React from 'react';
import { cn } from '../../lib/utils';
import { ScrollReveal, StaggerGroup, StaggerItem } from './MotionPrimitives';

export interface FeatureSectionProps extends React.HTMLAttributes<HTMLElement> {
  eyebrow?: string;
  title?: string;
  subtitle?: string;
  tone?: 'lavender' | 'dark';
  headerAlign?: 'left' | 'center';
}

/**
 * Light lavender (#F1EDFF) or crisp white (#FFFFFF) feature section container
 * tailored to the unified BrandPulse AI light SaaS palette.
 */
export const FeatureSection: React.FC<FeatureSectionProps> = ({
  eyebrow,
  title,
  subtitle,
  tone = 'lavender',
  headerAlign = 'left',
  className,
  children,
  ...props
}) => {
  const isLavender = tone === 'lavender';

  return (
    <section
      className={cn(
        'rounded-3xl p-6 sm:p-8 lg:p-10 relative overflow-hidden border transition-colors',
        isLavender
          ? 'bg-[#F1EDFF] text-[#171A2B] border-[#DCD2FF]'
          : 'bg-[#FFFFFF] text-[#171A2B] border-[#E8EAF2] shadow-card-light',
        className
      )}
      {...props}
    >
      {(eyebrow || title || subtitle) && (
        <ScrollReveal
          className={cn(
            'mb-7 space-y-2',
            headerAlign === 'center' && 'text-center max-w-2xl mx-auto'
          )}
        >
          {eyebrow && (
            <span className="inline-flex items-center px-3 py-1 rounded-full text-2xs font-bold uppercase tracking-wider bg-[#FFFFFF] text-[#6D4AFF] border border-[#DCD2FF]">
              {eyebrow}
            </span>
          )}
          {title && (
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#171A2B] font-display">
              {title}
            </h2>
          )}
          {subtitle && (
            <p className="text-sm leading-relaxed text-[#687087]">{subtitle}</p>
          )}
        </ScrollReveal>
      )}

      <StaggerGroup>{children}</StaggerGroup>
    </section>
  );
};

export interface FeatureCardProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  badge?: React.ReactNode;
  footer?: React.ReactNode;
  tone?: 'white' | 'dark';
  className?: string;
}

/**
 * Crisp white (#FFFFFF) feature card with subtle border and clean light hover lift.
 */
export const FeatureCard: React.FC<FeatureCardProps> = ({
  icon,
  title,
  description,
  badge,
  footer,
  className,
}) => {
  return (
    <StaggerItem hoverLift>
      <div
        className={cn(
          'h-full rounded-2xl p-6 border bg-[#FFFFFF] text-[#171A2B] border-[#E8EAF2] shadow-card-light hover:border-[#D5CCF8] hover:shadow-[0_12px_28px_-8px_rgba(23,26,43,0.08)] transition-all duration-200 flex flex-col justify-between gap-4',
          className
        )}
      >
        <div className="space-y-3">
          <div className="flex items-start justify-between gap-3">
            {icon && (
              <div className="h-11 w-11 rounded-xl flex items-center justify-center shrink-0 bg-[#F1EDFF] text-[#6D4AFF] border border-[#DCD2FF]">
                {icon}
              </div>
            )}
            {badge}
          </div>

          <h3 className="text-base font-bold tracking-tight text-[#171A2B] font-display">
            {title}
          </h3>
          <p className="text-xs leading-relaxed text-[#687087]">{description}</p>
        </div>

        {footer && (
          <div className="pt-3 border-t border-[#E8EAF2]">{footer}</div>
        )}
      </div>
    </StaggerItem>
  );
};
