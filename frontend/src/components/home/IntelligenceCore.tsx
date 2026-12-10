import React, { useState } from 'react';
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'framer-motion';
import {
  Activity,
  BrainCircuit,
  MessageSquareText,
  Newspaper,
  Radar,
  ShieldAlert,
} from 'lucide-react';
import { EASE_OUT_EXPO } from '../../lib/motion';

interface IntelligenceNode {
  id: string;
  label: string;
  caption: string;
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
  // Coordinates in 800x400 SVG coordinate space
  x: number;
  y: number;
  // Position percentages for interactive DOM nodes on desktop
  leftPct: string;
  topPct: string;
  pathD: string;
}

const NODES: IntelligenceNode[] = [
  {
    id: 'news',
    label: 'News Signals',
    caption: 'Tracks brand coverage via RSS & configured news feeds.',
    icon: Newspaper,
    accent: '#635BFF',
    x: 132,
    y: 78,
    leftPct: '16.5%',
    topPct: '19.5%',
    pathD: 'M 132 78 C 235 84, 290 155, 400 200',
  },
  {
    id: 'voice',
    label: 'Customer Voice',
    caption: 'Consolidates reviews, feedback themes & regional mentions.',
    icon: MessageSquareText,
    accent: '#0D9488',
    x: 96,
    y: 200,
    leftPct: '12%',
    topPct: '50%',
    pathD: 'M 96 200 C 205 200, 290 200, 400 200',
  },
  {
    id: 'sentiment',
    label: 'Sentiment Analysis',
    caption: 'Evaluates polarity, emotion & language shifts with AI.',
    icon: Activity,
    accent: '#8B5CF6',
    x: 142,
    y: 322,
    leftPct: '17.75%',
    topPct: '80.5%',
    pathD: 'M 142 322 C 240 314, 292 245, 400 200',
  },
  {
    id: 'monitoring',
    label: 'Brand Monitoring',
    caption: 'Organizes multi-brand keywords inside isolated workspaces.',
    icon: Radar,
    accent: '#3B82F6',
    x: 668,
    y: 78,
    leftPct: '83.5%',
    topPct: '19.5%',
    pathD: 'M 668 78 C 565 84, 510 155, 400 200',
  },
  {
    id: 'risk',
    label: 'Risk Intelligence',
    caption: 'Flags negative spikes and priority complaints early.',
    icon: ShieldAlert,
    accent: '#E11D48',
    x: 704,
    y: 200,
    leftPct: '88%',
    topPct: '50%',
    pathD: 'M 704 200 C 595 200, 510 200, 400 200',
  },
  {
    id: 'insights',
    label: 'AI Insights',
    caption: 'Surfaces structured explanations and Copilot guidance.',
    icon: BrainCircuit,
    accent: '#A78BFA',
    x: 658,
    y: 322,
    leftPct: '82.25%',
    topPct: '80.5%',
    pathD: 'M 658 322 C 560 314, 508 245, 400 200',
  },
];

export interface IntelligenceCoreProps {
  revealed?: boolean;
}

/**
 * Interactive BrandPulse AI Intelligence Core visualization.
 * Depicts signal pathways flowing toward the central BrandPulse heartbeat core,
 * with desktop pointer-responsive parallax and a lightweight mobile fallback.
 */
export const IntelligenceCore: React.FC<IntelligenceCoreProps> = ({ revealed = true }) => {
  const shouldReduceMotion = useReducedMotion();
  const [selectedNodeId, setSelectedNodeId] = useState<string>('sentiment');

  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const smoothX = useSpring(pointerX, { stiffness: 120, damping: 22 });
  const smoothY = useSpring(pointerY, { stiffness: 120, damping: 22 });
  const tiltRotateY = useTransform(smoothX, [-1, 1], [-4, 4]);
  const tiltRotateX = useTransform(smoothY, [-1, 1], [3, -3]);

  const activeNode = NODES.find((n) => n.id === selectedNodeId) ?? NODES[2];

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (shouldReduceMotion) return;
    if (window.matchMedia && !window.matchMedia('(pointer: fine)').matches) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    pointerX.set(nx);
    pointerY.set(ny);
  };

  const handleMouseLeave = () => {
    pointerX.set(0);
    pointerY.set(0);
  };

  return (
    <motion.div
      initial={shouldReduceMotion ? false : { opacity: 0, y: 24, scale: 0.97 }}
      animate={revealed ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0, y: 24, scale: 0.97 }}
      transition={{ duration: 0.72, delay: 0.18, ease: EASE_OUT_EXPO }}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className="relative w-full max-w-5xl mx-auto"
    >
      {/* Ambient aura behind the core */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-4 sm:-inset-8 rounded-[2.5rem] opacity-75 dark:opacity-90 blur-2xl"
        style={{
          background:
            'radial-gradient(ellipse at 50% 50%, rgba(99, 91, 255, 0.18) 0%, rgba(167, 139, 250, 0.1) 42%, transparent 72%)',
        }}
      />

      {/* Desktop / Tablet Spatial Intelligence Core */}
      <motion.div
        style={
          shouldReduceMotion
            ? undefined
            : {
                perspective: 1200,
                rotateX: tiltRotateX,
                rotateY: tiltRotateY,
              }
        }
        className="relative rounded-3xl border border-[#E2E8F0] dark:border-[#293044] bg-[#FFFFFF]/95 dark:bg-[#101626]/95 shadow-[0_18px_45px_-20px_rgba(16,19,33,0.14)] dark:shadow-[0_22px_50px_-18px_rgba(0,0,0,0.55)] overflow-hidden"
      >
        {/* Top Architectural Status Strip */}
        <div className="px-4 sm:px-6 py-3 border-b border-[#E2E8F0]/80 dark:border-[#293044] flex flex-wrap items-center justify-between gap-2 bg-[#F8F9FC]/70 dark:bg-[#151C2E]/75">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-[#635BFF] dark:bg-[#818CF8]" />
            <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#101321] dark:text-[#F8FAFC]">
              BrandPulse Intelligence Core
            </span>
          </div>
          <span className="text-[11px] font-medium text-[#64748B] dark:text-[#AAB4C8]">
            Conceptual signal flow • Click a node to inspect capability
          </span>
        </div>

        {/* Desktop Interactive SVG Constellation (md and up) */}
        <div className="hidden md:block relative h-[380px] lg:h-[410px] w-full select-none">
          {/* Subtle Architectural Grid Backdrop */}
          <div
            aria-hidden="true"
            className="absolute inset-0 opacity-45 dark:opacity-35"
            style={{
              backgroundImage:
                'radial-gradient(circle at center, rgba(99, 91, 255, 0.14) 1px, transparent 1px)',
              backgroundSize: '28px 28px',
            }}
          />

          {/* SVG Flowing Signal Pathways & Concentric Pulse Rings */}
          <svg
            viewBox="0 0 800 400"
            fill="none"
            className="absolute inset-0 h-full w-full"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="coreWaveGradL" x1="80" y1="200" x2="400" y2="200" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#635BFF" stopOpacity="0.25" />
                <stop offset="100%" stopColor="#A78BFA" stopOpacity="0.9" />
              </linearGradient>
              <linearGradient id="coreWaveGradR" x1="720" y1="200" x2="400" y2="200" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#818CF8" stopOpacity="0.25" />
                <stop offset="100%" stopColor="#635BFF" stopOpacity="0.9" />
              </linearGradient>
            </defs>

            {/* Concentric Orbit & Pulse Rings */}
            <circle
              cx="400"
              cy="200"
              r="78"
              stroke="currentColor"
              className="text-[#635BFF]/20 dark:text-[#818CF8]/25"
              strokeWidth="1"
              strokeDasharray="4 5"
            />
            <circle
              cx="400"
              cy="200"
              r="128"
              stroke="currentColor"
              className="text-[#8B5CF6]/15 dark:text-[#A78BFA]/20"
              strokeWidth="1"
            />
            <circle
              cx="400"
              cy="200"
              r="176"
              stroke="currentColor"
              className="text-[#635BFF]/10 dark:text-[#818CF8]/14"
              strokeWidth="1"
              strokeDasharray="2 7"
            />

            {!shouldReduceMotion && (
              <>
                <motion.circle
                  cx="400"
                  cy="200"
                  r="58"
                  stroke="#818CF8"
                  strokeWidth="1.4"
                  initial={{ scale: 0.9, opacity: 0.6 }}
                  animate={{ scale: 2.35, opacity: 0 }}
                  transition={{ duration: 3.2, repeat: Infinity, ease: 'easeOut' }}
                  style={{ transformOrigin: '400px 200px' }}
                />
                <motion.circle
                  cx="400"
                  cy="200"
                  r="58"
                  stroke="#A78BFA"
                  strokeWidth="1.2"
                  initial={{ scale: 0.9, opacity: 0.5 }}
                  animate={{ scale: 2.35, opacity: 0 }}
                  transition={{ duration: 3.2, delay: 1.6, repeat: Infinity, ease: 'easeOut' }}
                  style={{ transformOrigin: '400px 200px' }}
                />
              </>
            )}

            {/* Flowing Data Wave Curves toward Central Core */}
            {NODES.map((node, index) => {
              const isSelected = node.id === activeNode.id;
              const isLeft = node.x < 400;
              return (
                <g key={node.id}>
                  <path
                    d={node.pathD}
                    stroke={isSelected ? node.accent : isLeft ? 'url(#coreWaveGradL)' : 'url(#coreWaveGradR)'}
                    strokeOpacity={isSelected ? 0.85 : 0.32}
                    strokeWidth={isSelected ? 2.25 : 1.4}
                    strokeLinecap="round"
                  />
                  {!shouldReduceMotion && (
                    <motion.path
                      d={node.pathD}
                      stroke={node.accent}
                      strokeWidth={isSelected ? 2.6 : 1.8}
                      strokeLinecap="round"
                      strokeDasharray="10 120"
                      initial={{ strokeDashoffset: 130 }}
                      animate={{ strokeDashoffset: 0 }}
                      transition={{
                        duration: isSelected ? 1.8 : 2.6,
                        delay: index * 0.25,
                        repeat: Infinity,
                        ease: 'linear',
                      }}
                    />
                  )}
                </g>
              );
            })}
          </svg>

          {/* Central Heartbeat Intelligence Hub */}
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-20 flex flex-col items-center">
            <motion.div
              animate={shouldReduceMotion ? undefined : { scale: [1, 1.04, 1] }}
              transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
              className="relative h-24 w-24 rounded-3xl bg-gradient-to-br from-[#635BFF] via-[#7C3AED] to-[#A78BFA] p-[1.5px] shadow-[0_18px_45px_-8px_rgba(99,91,255,0.58)]"
            >
              <div className="h-full w-full rounded-[22.5px] bg-[#101626] dark:bg-[#090D19] flex flex-col items-center justify-center gap-1">
                <svg viewBox="0 0 36 36" fill="none" className="h-9 w-9" aria-hidden="true">
                  <motion.path
                    d="M4 18.5H10L13.5 9.5L18 27L22 14L25 18.5H32"
                    stroke="#C4B5FD"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    initial={shouldReduceMotion ? false : { pathLength: 0.2, opacity: 0.7 }}
                    animate={{ pathLength: 1, opacity: 1 }}
                    transition={{ duration: 1.2, ease: EASE_OUT_EXPO }}
                  />
                </svg>
                <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#A5B4FC]">
                  AI Core
                </span>
              </div>
            </motion.div>
          </div>

          {/* Connected Interactive Intelligence Nodes */}
          {NODES.map((node) => {
            const Icon = node.icon;
            const isSelected = node.id === activeNode.id;
            return (
              <button
                key={node.id}
                type="button"
                onClick={() => setSelectedNodeId(node.id)}
                onMouseEnter={() => setSelectedNodeId(node.id)}
                style={{ left: node.leftPct, top: node.topPct }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 z-20 flex items-center gap-2.5 px-3.5 py-2 rounded-xl border text-left transition-all duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#635BFF] ${
                  isSelected
                    ? 'bg-[#FFFFFF] dark:bg-[#151C2E] border-[#635BFF] dark:border-[#818CF8] shadow-[0_12px_28px_-10px_rgba(99,91,255,0.4)] scale-[1.03]'
                    : 'bg-[#FFFFFF]/92 dark:bg-[#151C2E]/92 border-[#E2E8F0] dark:border-[#293044] hover:border-[#C4B5FD] dark:hover:border-[#818CF8]/60 shadow-sm'
                }`}
              >
                <span
                  className="h-7 w-7 rounded-lg flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: `${node.accent}1A`,
                    color: node.accent,
                  }}
                >
                  <Icon className="h-3.5 w-3.5" />
                </span>
                <span className="text-xs font-bold text-[#101321] dark:text-[#F8FAFC] whitespace-nowrap">
                  {node.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Lightweight Mobile / Low-Height Responsive Fallback */}
        <div className="md:hidden p-4 space-y-4">
          <div className="flex items-center justify-center py-3">
            <div className="relative h-20 w-20 rounded-2xl bg-gradient-to-br from-[#635BFF] to-[#A78BFA] p-[1.5px] shadow-[0_12px_32px_-8px_rgba(99,91,255,0.5)]">
              <div className="h-full w-full rounded-[14.5px] bg-[#101626] flex flex-col items-center justify-center gap-0.5">
                <Activity className="h-7 w-7 text-[#C4B5FD]" />
                <span className="text-[9px] font-bold uppercase tracking-[0.18em] text-[#A5B4FC]">
                  AI Core
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {NODES.map((node) => {
              const Icon = node.icon;
              const isSelected = node.id === activeNode.id;
              return (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => setSelectedNodeId(node.id)}
                  className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#EDE9FE]/70 dark:bg-[#818CF8]/18 border-[#635BFF] dark:border-[#818CF8]'
                      : 'bg-[#F8F9FC] dark:bg-[#151C2E] border-[#E2E8F0] dark:border-[#293044]'
                  }`}
                >
                  <span
                    className="h-6 w-6 rounded-lg flex items-center justify-center shrink-0"
                    style={{ backgroundColor: `${node.accent}1A`, color: node.accent }}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  <span className="text-[11px] font-bold text-[#101321] dark:text-[#F8FAFC] leading-tight">
                    {node.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Node Architectural Caption Bar */}
        <div className="px-4 sm:px-6 py-3 border-t border-[#E2E8F0]/80 dark:border-[#293044] bg-[#F8F9FC]/75 dark:bg-[#151C2E]/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2.5">
            <span
              className="h-2 w-2 rounded-full shrink-0"
              style={{ backgroundColor: activeNode.accent }}
            />
            <span className="font-bold text-[#101321] dark:text-[#F8FAFC]">
              {activeNode.label}:
            </span>
            <span className="text-[#64748B] dark:text-[#AAB4C8]">{activeNode.caption}</span>
          </div>
          <span className="text-[11px] font-semibold text-[#635BFF] dark:text-[#818CF8] shrink-0">
            Unified Workspace Architecture
          </span>
        </div>
      </motion.div>
    </motion.div>
  );
};
