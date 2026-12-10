import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  Bot,
  Send,
  X,
  Plus,
  Sparkles,
  BarChart3,
  AlertTriangle,
  Smile,
  Globe,
  Megaphone,
  Lightbulb,
  FileText,
  AlertCircle,
  Maximize2,
  Minimize2,
  Minus,
  ChevronUp,
  History,
  Trash2,
  Edit3,
  Check,
  Copy,
  RotateCcw,
  Square,
  ThumbsUp,
  ThumbsDown,
  ExternalLink,
  ArrowRight,
  CheckCircle2,
  ShieldCheck,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import api from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { useCopilotContext } from '../context/CopilotContext';
import Markdown from './Markdown';
import { EASE_OUT_EXPO } from '../lib/motion';

interface MetricCardItem {
  label: string;
  value: string;
  tone?: string;
}

interface StructuredCard {
  type: 'metrics' | 'table' | 'chart' | 'list' | 'alert';
  title?: string;
  data: unknown;
}

interface CitationItem {
  title: string;
  source?: string;
  publishedAt?: string;
  url: string;
  kind?: string;
}

interface NavigationSuggestion {
  tabId: string;
  label: string;
  reason?: string;
}

interface ActionProposal {
  proposalId: string;
  actionType: string;
  title: string;
  description?: string;
  details?: Record<string, unknown>;
  status?: 'pending' | 'confirmed' | 'executed' | 'cancelled';
  executionMessage?: string;
}

interface Message {
  _id?: string;
  role: 'user' | 'model';
  text: string;
  isError?: boolean;
  toolsUsed?: string[];
  structuredCards?: StructuredCard[];
  citations?: CitationItem[];
  navigationSuggestions?: NavigationSuggestion[];
  actionProposal?: ActionProposal | null;
  feedback?: 'up' | 'down' | null;
}

interface ThreadSummary {
  _id: string;
  title: string;
  brandId?: string;
  messageCount: number;
  lastMessagePreview?: string;
  lastActivityAt: string;
}

interface AIAssistantProps {
  brandId: string;
  activeTab?: string;
  onNavigateTab?: (tabId: string) => void;
  isOpen: boolean;
  onClose: () => void;
  onOpen?: () => void;
  initialPrompt?: string | null;
  onConsumeInitialPrompt?: () => void;
}

const getSuggestedPromptsForPage = (activePage: string) => {
  switch (activePage) {
    case 'reviews-ratings':
      return [
        { id: 'rev-1', icon: <Smile className="h-3.5 w-3.5 text-[#0D9488] shrink-0" />, title: 'Current Rating', prompt: 'What is our current Google rating and imported review breakdown?' },
        { id: 'rev-2', icon: <AlertTriangle className="h-3.5 w-3.5 text-[#E11D48] shrink-0" />, title: 'Top Complaints', prompt: 'What are customers complaining about most right now?' },
        { id: 'rev-3', icon: <Lightbulb className="h-3.5 w-3.5 text-[#635BFF] shrink-0" />, title: 'Why No Reviews?', prompt: 'Why are individual Google review texts unavailable and how do I import CSV feedback?' },
      ];
    case 'news-media':
      return [
        { id: 'news-1', icon: <Globe className="h-3.5 w-3.5 text-[#3B82F6] shrink-0" />, title: 'Reputation News', prompt: 'Which latest news articles are affecting our reputation and risk?' },
        { id: 'news-2', icon: <Sparkles className="h-3.5 w-3.5 text-[#635BFF] shrink-0" />, title: 'Explain Context', prompt: 'Summarize the selected article or latest headline with source attribution.' },
        { id: 'news-3', icon: <Lightbulb className="h-3.5 w-3.5 text-[#D97706] shrink-0" />, title: 'How to Fetch News', prompt: 'How do I fetch latest news or troubleshoot NewsAPI limits?' },
      ];
    case 'competitors':
      return [
        { id: 'cmp-1', icon: <BarChart3 className="h-3.5 w-3.5 text-[#635BFF] shrink-0" />, title: 'Compare Brands', prompt: 'Compare our brand performance with tracked competitors over the last 30 days.' },
        { id: 'cmp-2', icon: <Lightbulb className="h-3.5 w-3.5 text-[#0D9488] shrink-0" />, title: 'Add Competitor', prompt: 'How do I monitor a new competitor brand?' },
      ];
    case 'profile-settings':
    case 'profile-view':
    case 'profile-edit':
      return [
        { id: 'set-1', icon: <Lightbulb className="h-3.5 w-3.5 text-[#635BFF] shrink-0" />, title: 'Profile Photo', prompt: 'How can I change my profile picture and update bio?' },
        { id: 'set-2', icon: <AlertCircle className="h-3.5 w-3.5 text-[#3B82F6] shrink-0" />, title: 'System Status', prompt: 'Check which integrations and data sources are currently connected.' },
      ];
    case 'analytics':
    case 'action-center':
    case 'priority-queue':
      return [
        { id: 'act-1', icon: <AlertTriangle className="h-3.5 w-3.5 text-[#E11D48] shrink-0" />, title: 'High-Priority Issues', prompt: 'Are there any high-priority issues or active risk alerts right now?' },
        { id: 'act-2', icon: <BarChart3 className="h-3.5 w-3.5 text-[#635BFF] shrink-0" />, title: 'Negative Drivers', prompt: 'Why are negative mentions happening and what should I improve first?' },
        { id: 'act-3', icon: <Plus className="h-3.5 w-3.5 text-[#0D9488] shrink-0" />, title: 'Propose Task', prompt: 'Propose an action task to investigate the top negative complaint.' },
      ];
    default:
      return [
        { id: 'ov-1', icon: <BarChart3 className="h-3.5 w-3.5 text-[#635BFF] shrink-0" />, title: 'Brand Performance', prompt: 'How is my brand performing right now? Show verified metrics.' },
        { id: 'ov-2', icon: <AlertTriangle className="h-3.5 w-3.5 text-[#E11D48] shrink-0" />, title: 'Risks & Complaints', prompt: 'What are the top customer complaints and priority risks?' },
        { id: 'ov-3', icon: <FileText className="h-3.5 w-3.5 text-[#3B82F6] shrink-0" />, title: 'How Reports Work', prompt: 'How do I generate an executive PDF or CSV report?' },
        { id: 'ov-4', icon: <Megaphone className="h-3.5 w-3.5 text-[#0D9488] shrink-0" />, title: 'Integrations Help', prompt: 'Which monitoring sources are connected right now?' },
      ];
  }
};

export const AIAssistantFab: React.FC<{ onOpen: () => void }> = ({ onOpen }) => {
  const shouldReduceMotion = useReducedMotion();

  return (
    <motion.button
      type="button"
      onClick={onOpen}
      initial={shouldReduceMotion ? { opacity: 0 } : { scale: 0.9, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      whileHover={shouldReduceMotion ? undefined : { scale: 1.06, y: -2 }}
      whileTap={shouldReduceMotion ? undefined : { scale: 0.95 }}
      aria-label="Open AI Copilot"
      title="Ask BrandPulse AI Copilot"
      className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-40 h-11 w-11 rounded-full bg-gradient-to-br from-[#635BFF] to-[#8B5CF6] text-white shadow-[0_10px_26px_-6px_rgba(99,91,255,0.48)] ring-4 ring-[#635BFF]/15 flex items-center justify-center cursor-pointer select-none transition-shadow hover:shadow-[0_14px_30px_-4px_rgba(99,91,255,0.58)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#635BFF]"
    >
      <Sparkles className="h-4.5 w-4.5 text-white relative z-10" />
    </motion.button>
  );
};

export const AIAssistantWidget: React.FC<{ onOpen: () => void }> = () => null;

const StructuredCardsRenderer: React.FC<{ cards: StructuredCard[] }> = ({ cards }) => {
  if (!cards || cards.length === 0) return null;

  return (
    <div className="space-y-2.5 mt-2.5">
      {cards.map((card, idx) => {
        if (card.type === 'metrics' && Array.isArray(card.data)) {
          const items = card.data as MetricCardItem[];
          return (
            <div key={idx} className="grid grid-cols-2 gap-1.5">
              {items.slice(0, 4).map((m, mIdx) => (
                <div
                  key={mIdx}
                  className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] px-2.5 py-2"
                >
                  <span className="text-[10px] text-[#64748B] font-semibold block truncate">
                    {m.label}
                  </span>
                  <span className="text-xs font-bold text-[#111827] font-display tabular-nums">
                    {m.value}
                  </span>
                </div>
              ))}
            </div>
          );
        }

        if (card.type === 'table' && card.data && typeof card.data === 'object') {
          const tbl = card.data as { headers?: string[]; rows?: string[][] };
          if (!Array.isArray(tbl.headers) || !Array.isArray(tbl.rows)) return null;
          return (
            <div key={idx} className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] overflow-hidden">
              {card.title && (
                <div className="px-2.5 py-1.5 bg-[#F8FAFC] border-b border-[#E2E8F0] text-[10px] font-bold text-[#475569]">
                  {card.title}
                </div>
              )}
              <div className="overflow-x-auto">
                <table className="w-full text-[11px]">
                  <thead className="bg-[#F7F8FC]">
                    <tr>
                      {tbl.headers.map((h, hIdx) => (
                        <th key={hIdx} className="px-2 py-1.5 text-left font-bold text-[#64748B]">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {tbl.rows.map((r, rIdx) => (
                      <tr key={rIdx}>
                        {r.map((c, cIdx) => (
                          <td key={cIdx} className="px-2 py-1.5 text-[#111827]">
                            {c}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        }

        if (card.type === 'chart' && card.data && typeof card.data === 'object') {
          const chart = card.data as {
            items?: Array<{ label: string; value: number; color?: string }>;
          };
          if (!Array.isArray(chart.items) || chart.items.length === 0) return null;
          return (
            <div key={idx} className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-2.5">
              {card.title && (
                <p className="text-[10px] font-bold text-[#475569] mb-2">{card.title}</p>
              )}
              <div className="h-28 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chart.items} margin={{ top: 4, right: 6, left: -24, bottom: 0 }}>
                    <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#64748B' }} />
                    <YAxis tick={{ fontSize: 10, fill: '#64748B' }} allowDecimals={false} />
                    <RechartsTooltip />
                    <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                      {chart.items.map((entry, eIdx) => (
                        <Cell key={eIdx} fill={entry.color || '#635BFF'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          );
        }

        return null;
      })}
    </div>
  );
};

export const AIAssistantPanel: React.FC<AIAssistantProps> = ({
  brandId,
  activeTab = 'dashboard',
  onNavigateTab,
  isOpen,
  onClose,
  onOpen,
  initialPrompt = null,
  onConsumeInitialPrompt,
}) => {
  const { user } = useAuth();
  const shouldReduceMotion = useReducedMotion();
  const { dateRange, selectedArticleId, selectedMentionId, selectedIssueId } = useCopilotContext();

  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  // Thread Memory UI
  const [threadId, setThreadId] = useState<string | null>(null);
  const [threads, setThreads] = useState<ThreadSummary[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [editingThreadId, setEditingThreadId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');

  // Progressive text reveal + cancellation
  const [streamingMsgIdx, setStreamingMsgIdx] = useState<number | null>(null);
  const [streamedChars, setStreamedChars] = useState<number>(0);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [confirmingProposalId, setConfirmingProposalId] = useState<string | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const loadThreadsList = useCallback(async () => {
    if (!user) return;
    try {
      const res = await api.get('/assistant/threads');
      if (res.data?.success) {
        setThreads(res.data.data || []);
      }
    } catch {
      // ignore background list failure
    }
  }, [user]);

  useEffect(() => {
    if (isOpen) {
      setIsMinimized(false);
      loadThreadsList();
    }
  }, [isOpen, loadThreadsList]);

  // Progressive character reveal animation for newly generated assistant turns
  useEffect(() => {
    if (streamingMsgIdx === null) return;
    const targetMsg = messages[streamingMsgIdx];
    if (!targetMsg) {
      setStreamingMsgIdx(null);
      return;
    }
    if (shouldReduceMotion || streamedChars >= targetMsg.text.length) {
      setStreamedChars(targetMsg.text.length);
      setStreamingMsgIdx(null);
      return;
    }
    const timer = window.setTimeout(() => {
      setStreamedChars((prev) => Math.min(targetMsg.text.length, prev + 28));
    }, 18);
    return () => window.clearTimeout(timer);
  }, [streamingMsgIdx, streamedChars, messages, shouldReduceMotion]);

  useEffect(() => {
    if (!isMinimized) {
      chatEndRef.current?.scrollIntoView({ behavior: shouldReduceMotion ? 'auto' : 'smooth' });
    }
  }, [messages, loading, streamedChars, isMinimized, shouldReduceMotion]);

  const sendMessage = useCallback(
    async (promptText: string) => {
      const cleanPrompt = promptText.trim();
      if (loading || !cleanPrompt) return;

      setErrorBanner(null);
      setShowHistory(false);
      setMessages((prev) => [...prev, { role: 'user', text: cleanPrompt }]);
      setLoading(true);

      const controller = new AbortController();
      abortControllerRef.current = controller;

      try {
        const res = await api.post(
          '/assistant/chat',
          {
            brandId,
            threadId,
            message: cleanPrompt,
            history: messages.filter((m) => !m.isError).slice(-12).map((m) => ({ role: m.role, text: m.text })),
            context: {
              activePage: activeTab,
              brandId,
              dateRange,
              selectedArticleId,
              selectedMentionId,
              selectedIssueId,
            },
          },
          { signal: controller.signal }
        );

        if (res.data?.success) {
          if (res.data.threadId) {
            setThreadId(res.data.threadId);
          }
          const nextMsg: Message = {
            _id: res.data.messageId,
            role: 'model',
            text: res.data.response || 'Completed.',
            toolsUsed: res.data.toolsUsed || [],
            structuredCards: res.data.structuredCards || [],
            citations: res.data.citations || [],
            navigationSuggestions: res.data.navigationSuggestions || [],
            actionProposal: res.data.actionProposal || null,
            feedback: null,
          };

          setMessages((prev) => {
            const updated = [...prev, nextMsg];
            setStreamingMsgIdx(updated.length - 1);
            setStreamedChars(shouldReduceMotion ? nextMsg.text.length : 0);
            return updated;
          });
          loadThreadsList();
          window.dispatchEvent(new CustomEvent('refetch-notifications'));
        } else {
          throw new Error(res.data?.message || 'Unable to generate reply.');
        }
      } catch (err: unknown) {
        const isCanceled =
          (err as { name?: string; code?: string })?.name === 'CanceledError' ||
          (err as { name?: string; code?: string })?.code === 'ERR_CANCELED';
        if (isCanceled) {
          setMessages((prev) => [
            ...prev,
            { role: 'model', text: '_Response generation stopped._', isError: false },
          ]);
        } else {
          const apiMessage =
            (err as { response?: { data?: { message?: string } }; message?: string })?.response?.data?.message ||
            (err as { message?: string })?.message ||
            'Unable to reach Copilot right now.';
          setErrorBanner(apiMessage);
          setMessages((prev) => [
            ...prev,
            { role: 'model', text: `**Unable to complete request:** ${apiMessage}`, isError: true },
          ]);
        }
      } finally {
        abortControllerRef.current = null;
        setLoading(false);
      }
    },
    [
      loading,
      brandId,
      threadId,
      messages,
      activeTab,
      dateRange,
      selectedArticleId,
      selectedMentionId,
      selectedIssueId,
      shouldReduceMotion,
      loadThreadsList,
    ]
  );

  // Listen to cross-component Ask Copilot trigger events
  useEffect(() => {
    const onAskEvent = (e: Event) => {
      const prompt = (e as CustomEvent<{ prompt?: string }>).detail?.prompt;
      if (!prompt) return;
      if (onOpen) onOpen();
      setIsMinimized(false);
      window.setTimeout(() => {
        sendMessage(prompt);
      }, 150);
    };
    window.addEventListener('brandpulse-ask-copilot', onAskEvent);
    return () => window.removeEventListener('brandpulse-ask-copilot', onAskEvent);
  }, [onOpen, sendMessage]);

  useEffect(() => {
    if (isOpen && initialPrompt) {
      const promptToSend = initialPrompt;
      onConsumeInitialPrompt?.();
      setIsMinimized(false);
      window.setTimeout(() => {
        sendMessage(promptToSend);
      }, 120);
    }
  }, [isOpen, initialPrompt, onConsumeInitialPrompt, sendMessage]);

  const handleStopGenerating = () => {
    abortControllerRef.current?.abort();
    setStreamingMsgIdx(null);
  };

  const handleStartNewChat = () => {
    setErrorBanner(null);
    setThreadId(null);
    setMessages([]);
    setShowHistory(false);
  };

  const handleLoadThread = async (tId: string) => {
    try {
      const res = await api.get(`/assistant/threads/${tId}`);
      if (res.data?.success && res.data.data) {
        const t = res.data.data;
        setThreadId(t._id);
        setMessages(t.messages || []);
        setStreamingMsgIdx(null);
        setShowHistory(false);
      }
    } catch {
      setErrorBanner('Could not load saved conversation.');
    }
  };

  const handleRenameThread = async (tId: string) => {
    if (editingTitle.trim().length < 2) return;
    try {
      await api.patch(`/assistant/threads/${tId}`, { title: editingTitle.trim() });
      setEditingThreadId(null);
      loadThreadsList();
    } catch {
      setErrorBanner('Rename failed.');
    }
  };

  const handleDeleteThread = async (tId: string) => {
    try {
      await api.delete(`/assistant/threads/${tId}`);
      if (threadId === tId) {
        setThreadId(null);
        setMessages([]);
      }
      loadThreadsList();
    } catch {
      setErrorBanner('Delete failed.');
    }
  };

  const handleClearAllThreads = async () => {
    try {
      await api.delete('/assistant/threads');
      setThreadId(null);
      setMessages([]);
      setThreads([]);
    } catch {
      setErrorBanner('Clear history failed.');
    }
  };

  const handleCopyMessage = (text: string, idx: number) => {
    navigator.clipboard?.writeText(text);
    setCopiedIdx(idx);
    window.setTimeout(() => setCopiedIdx(null), 1500);
  };

  const handleRetryLast = () => {
    const lastUser = [...messages].reverse().find((m) => m.role === 'user');
    if (lastUser && !loading) {
      sendMessage(lastUser.text);
    }
  };

  const handleFeedback = async (msgIdx: number, vote: 'up' | 'down') => {
    const msg = messages[msgIdx];
    const nextVote = msg?.feedback === vote ? null : vote;
    setMessages((prev) =>
      prev.map((m, i) => (i === msgIdx ? { ...m, feedback: nextVote } : m))
    );
    if (threadId && msg?._id) {
      await api.post(`/assistant/threads/${threadId}/feedback`, {
        messageId: msg._id,
        feedback: nextVote,
      }).catch(() => {});
    }
  };

  const handleConfirmProposal = async (msgIdx: number, proposal: ActionProposal) => {
    setConfirmingProposalId(proposal.proposalId);
    try {
      const res = await api.post('/assistant/actions/confirm', { threadId, proposal });
      if (res.data?.success) {
        setMessages((prev) =>
          prev.map((m, i) =>
            i === msgIdx && m.actionProposal
              ? {
                  ...m,
                  actionProposal: {
                    ...m.actionProposal,
                    status: 'executed',
                    executionMessage: res.data.message,
                  },
                }
              : m
          )
        );
        if (res.data.navigationTab && onNavigateTab) {
          window.dispatchEvent(new CustomEvent('brands-updated'));
        }
      }
    } catch (err: unknown) {
      const apiMsg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Action execution failed.';
      setErrorBanner(apiMsg);
    } finally {
      setConfirmingProposalId(null);
    }
  };

  const contextPrompts = getSuggestedPromptsForPage(activeTab);

  return (
    <AnimatePresence>
      {isOpen && isMinimized && (
        <motion.div
          key="copilot-minimized"
          initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
          transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
          className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-50 bg-[#FFFFFF] border border-[#E2E8F0] shadow-[0_14px_34px_-8px_rgba(17,24,39,0.16)] rounded-2xl px-3.5 py-2.5 flex items-center gap-3"
        >
          <div className="h-7 w-7 rounded-lg bg-[#635BFF] text-white flex items-center justify-center shrink-0">
            <Bot className="h-3.5 w-3.5" />
          </div>
          <span className="text-xs font-bold text-[#111827] font-display">BrandPulse Copilot</span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setIsMinimized(false)}
              aria-label="Restore AI Copilot"
              className="p-1.5 rounded-lg text-[#64748B] hover:text-[#635BFF] hover:bg-[#EDE9FE] transition-colors cursor-pointer"
            >
              <ChevronUp className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close AI Copilot"
              className="p-1.5 rounded-lg text-[#64748B] hover:text-[#E11D48] hover:bg-[#FFE4E6] transition-colors cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </motion.div>
      )}

      {isOpen && !isMinimized && (
        <motion.div
          key="copilot-panel"
          initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.96 }}
          transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
          className={`fixed bottom-2 right-2 sm:bottom-5 sm:right-5 z-50 bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-[0_24px_60px_-14px_rgba(17,24,39,0.22)] flex flex-col overflow-hidden transition-[width,height] duration-200 ${
            isExpanded
              ? 'w-[min(540px,calc(100vw-1rem))] h-[min(680px,calc(100dvh-4.5rem))]'
              : 'w-[min(410px,calc(100vw-1rem))] h-[min(560px,calc(100dvh-4.5rem))]'
          }`}
          role="dialog"
          aria-label="BrandPulse AI Copilot"
        >
          {/* Header */}
          <div className="px-4 py-3 border-b border-[#E2E8F0] bg-gradient-to-r from-[#FFFFFF] to-[#F7F8FC] flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="h-8 w-8 rounded-xl bg-gradient-to-br from-[#635BFF] to-[#8B5CF6] flex items-center justify-center text-white shadow-xs shrink-0">
                <Bot className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-xs font-bold text-[#111827] font-display truncate">
                  BrandPulse Copilot
                </h3>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#0D9488]" />
                  <span className="text-[10px] font-medium text-[#64748B] truncate">
                    Context: {activeTab.replace(/-/g, ' ')}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setShowHistory((h) => !h)}
                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                  showHistory
                    ? 'bg-[#EDE9FE] text-[#635BFF]'
                    : 'text-[#64748B] hover:text-[#635BFF] hover:bg-[#EDE9FE]'
                }`}
                title="Conversation history"
                aria-label="Toggle conversation history"
              >
                <History className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={handleStartNewChat}
                className="p-1.5 rounded-lg text-[#64748B] hover:text-[#635BFF] hover:bg-[#EDE9FE] transition-colors cursor-pointer"
                title="New conversation"
                aria-label="New conversation"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setIsExpanded((prev) => !prev)}
                className="p-1.5 rounded-lg text-[#64748B] hover:text-[#111827] hover:bg-[#F1F5F9] transition-colors cursor-pointer hidden sm:inline-flex"
                title={isExpanded ? 'Compact size' : 'Expand size'}
                aria-label={isExpanded ? 'Compact panel' : 'Expand panel'}
              >
                {isExpanded ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => setIsMinimized(true)}
                aria-label="Minimize AI Copilot"
                className="p-1.5 rounded-lg text-[#64748B] hover:text-[#111827] hover:bg-[#F1F5F9] transition-colors cursor-pointer"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close AI Copilot"
                className="p-1.5 rounded-lg text-[#64748B] hover:text-[#E11D48] hover:bg-[#FFE4E6] transition-colors cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {errorBanner && (
            <div className="px-3.5 py-2 bg-[#FFE4E6] border-b border-[#FECDD3] flex items-center justify-between gap-2 text-[11px] text-[#BE123C] font-semibold">
              <span className="truncate flex items-center gap-1.5">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                {errorBanner}
              </span>
              <button type="button" onClick={() => setErrorBanner(null)} className="shrink-0">
                <X className="h-3 w-3" />
              </button>
            </div>
          )}

          {/* Conversation History Drawer */}
          {showHistory ? (
            <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5 bg-[#F7F8FC]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#111827]">Saved Conversations</span>
                {threads.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearAllThreads}
                    className="text-[11px] font-semibold text-[#E11D48] hover:underline cursor-pointer"
                  >
                    Clear All
                  </button>
                )}
              </div>

              {threads.length === 0 ? (
                <p className="text-xs text-[#64748B] py-8 text-center">
                  No saved conversations yet. Start chatting below!
                </p>
              ) : (
                threads.map((t) => (
                  <div
                    key={t._id}
                    className={`rounded-xl border p-2.5 bg-[#FFFFFF] transition-colors ${
                      threadId === t._id ? 'border-[#635BFF]' : 'border-[#E2E8F0]'
                    }`}
                  >
                    {editingThreadId === t._id ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={editingTitle}
                          onChange={(e) => setEditingTitle(e.target.value)}
                          className="flex-1 px-2 py-1 text-xs border border-[#635BFF] rounded-md"
                        />
                        <button
                          type="button"
                          onClick={() => handleRenameThread(t._id)}
                          className="p-1 text-[#0D9488]"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => handleLoadThread(t._id)}
                          className="text-left min-w-0 flex-1 cursor-pointer"
                        >
                          <p className="text-xs font-bold text-[#111827] truncate">{t.title}</p>
                          <p className="text-[10px] text-[#64748B] truncate mt-0.5">
                            {t.messageCount} messages · {new Date(t.lastActivityAt).toLocaleDateString()}
                          </p>
                        </button>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingThreadId(t._id);
                              setEditingTitle(t.title);
                            }}
                            className="p-1 text-[#64748B] hover:text-[#635BFF]"
                            title="Rename"
                          >
                            <Edit3 className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteThread(t._id)}
                            className="p-1 text-[#64748B] hover:text-[#E11D48]"
                            title="Delete"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto p-4 space-y-3.5 min-h-0 select-text bg-[#F7F8FC]">
              {/* Welcome State */}
              {messages.length === 0 && !loading && (
                <motion.div
                  initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, ease: EASE_OUT_EXPO }}
                  className="rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] p-4 space-y-3 shadow-xs"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="h-9 w-9 rounded-xl bg-[#EDE9FE] text-[#635BFF] flex items-center justify-center">
                      <Sparkles className="h-4.5 w-4.5" />
                    </div>
                    <div>
                      <h4 className="font-display text-sm font-bold text-[#111827]">
                        How can I help you today?
                      </h4>
                      <p className="text-[11px] text-[#64748B]">
                        Understand your brand, explore insights, or get help with your workspace.
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-1.5 pt-1">
                    {contextPrompts.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => sendMessage(item.prompt)}
                        className="flex items-center gap-2 text-left text-xs px-3 py-2 rounded-xl bg-[#F8FAFC] hover:bg-[#EDE9FE]/70 border border-[#E2E8F0] hover:border-[#C4B5FD] text-[#111827] transition-colors cursor-pointer"
                      >
                        {item.icon}
                        <span className="font-medium truncate">{item.prompt}</span>
                      </button>
                    ))}
                  </div>
                </motion.div>
              )}

              {/* Messages */}
              {messages.map((msg, index) => {
                const isModel = msg.role === 'model';
                const displayContent =
                  isModel && index === streamingMsgIdx ? msg.text.slice(0, streamedChars) : msg.text;
                const isFinished = !isModel || index !== streamingMsgIdx || streamedChars >= msg.text.length;

                return (
                  <motion.div
                    key={index}
                    initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
                    className={`flex items-start gap-2.5 ${isModel ? '' : 'flex-row-reverse'}`}
                  >
                    <div
                      className={`h-6.5 w-6.5 rounded-lg flex items-center justify-center shrink-0 border text-[9px] font-bold ${
                        isModel
                          ? 'bg-[#EDE9FE] border-[#DDD6FE] text-[#635BFF]'
                          : 'bg-[#635BFF] border-[#635BFF] text-white'
                      }`}
                    >
                      {isModel ? <Bot className="h-3.5 w-3.5" /> : 'YOU'}
                    </div>

                    <div className="max-w-[86%] space-y-1.5">
                      <div
                        className={`px-3.5 py-2.5 rounded-2xl border text-xs shadow-xs ${
                          msg.isError
                            ? 'bg-[#FFE4E6]/70 border-[#FECDD3] text-[#111827]'
                            : isModel
                              ? 'bg-[#FFFFFF] border-[#E2E8F0] text-[#111827]'
                              : 'bg-[#635BFF] border-[#635BFF] text-white [&_*]:text-white'
                        }`}
                      >
                        <Markdown content={displayContent} />

                        {isModel && isFinished && msg.structuredCards && msg.structuredCards.length > 0 && (
                          <StructuredCardsRenderer cards={msg.structuredCards} />
                        )}

                        {/* Source Citations */}
                        {isModel && isFinished && msg.citations && msg.citations.length > 0 && (
                          <div className="mt-2.5 pt-2 border-t border-[#F1F5F9] space-y-1">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] block">
                              Verified Sources
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                              {msg.citations.slice(0, 4).map((cit, cIdx) => (
                                <a
                                  key={cIdx}
                                  href={cit.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#F8FAFC] hover:bg-[#EDE9FE] border border-[#E2E8F0] text-[10px] font-semibold text-[#4F46E5] max-w-full"
                                >
                                  <span className="truncate max-w-[200px]">
                                    {cit.source ? `${cit.source}: ` : ''}
                                    {cit.title}
                                  </span>
                                  <ExternalLink className="h-2.5 w-2.5 shrink-0" />
                                </a>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Interactive Navigation Suggestions (non-forced) */}
                        {isModel && isFinished && msg.navigationSuggestions && msg.navigationSuggestions.length > 0 && onNavigateTab && (
                          <div className="mt-2.5 pt-2 border-t border-[#F1F5F9] flex flex-wrap gap-1.5">
                            {msg.navigationSuggestions.map((nav, nIdx) => (
                              <button
                                key={nIdx}
                                type="button"
                                onClick={() => onNavigateTab(nav.tabId)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EDE9FE] hover:bg-[#DDD6FE] text-[#4F46E5] text-[11px] font-bold transition-colors cursor-pointer"
                              >
                                <span>{nav.label}</span>
                                <ArrowRight className="h-3 w-3" />
                              </button>
                            ))}
                          </div>
                        )}

                        {/* Confirmed Action Proposal Card */}
                        {isModel && isFinished && msg.actionProposal && (
                          <div className="mt-2.5 p-2.5 rounded-xl bg-[#F8FAFC] border border-[#C4B5FD] space-y-2">
                            <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#4F46E5]">
                              <ShieldCheck className="h-3.5 w-3.5" />
                              Proposed Action
                            </div>
                            <p className="text-xs font-bold text-[#111827]">{msg.actionProposal.title}</p>
                            {msg.actionProposal.description && (
                              <p className="text-[11px] text-[#64748B]">{msg.actionProposal.description}</p>
                            )}
                            {msg.actionProposal.status === 'executed' ? (
                              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#0D9488]">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                <span>{msg.actionProposal.executionMessage || 'Action completed.'}</span>
                              </div>
                            ) : (
                              <button
                                type="button"
                                disabled={confirmingProposalId === msg.actionProposal.proposalId}
                                onClick={() => handleConfirmProposal(index, msg.actionProposal!)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#635BFF] hover:bg-[#5249F5] text-white text-[11px] font-bold cursor-pointer disabled:opacity-60"
                              >
                                <Check className="h-3 w-3" />
                                {confirmingProposalId === msg.actionProposal.proposalId
                                  ? 'Executing...'
                                  : 'Confirm & Execute'}
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Assistant Turn Controls (Copy, Retry, Helpful/Unhelpful) */}
                      {isModel && isFinished && (
                        <div className="flex items-center gap-2 px-1 text-[#94A3B8]">
                          <button
                            type="button"
                            onClick={() => handleCopyMessage(msg.text, index)}
                            className="inline-flex items-center gap-1 text-[10px] hover:text-[#475569] cursor-pointer"
                            title="Copy response"
                          >
                            {copiedIdx === index ? (
                              <Check className="h-3 w-3 text-[#0D9488]" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={handleRetryLast}
                            className="inline-flex items-center gap-1 text-[10px] hover:text-[#475569] cursor-pointer"
                            title="Retry last prompt"
                          >
                            <RotateCcw className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleFeedback(index, 'up')}
                            className={`p-0.5 cursor-pointer ${
                              msg.feedback === 'up' ? 'text-[#0D9488]' : 'hover:text-[#0D9488]'
                            }`}
                            title="Helpful"
                          >
                            <ThumbsUp className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleFeedback(index, 'down')}
                            className={`p-0.5 cursor-pointer ${
                              msg.feedback === 'down' ? 'text-[#E11D48]' : 'hover:text-[#E11D48]'
                            }`}
                            title="Unhelpful"
                          >
                            <ThumbsDown className="h-3 w-3" />
                          </button>
                        </div>
                      )}
                    </div>
                  </motion.div>
                );
              })}

              {loading && (
                <div className="flex items-start gap-2.5">
                  <div className="h-6.5 w-6.5 rounded-lg bg-[#EDE9FE] border border-[#DDD6FE] text-[#635BFF] flex items-center justify-center shrink-0">
                    <Bot className="h-3.5 w-3.5" />
                  </div>
                  <div className="px-3 py-2 bg-[#FFFFFF] border border-[#E2E8F0] text-[#64748B] rounded-2xl flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#635BFF] animate-pulse" />
                    <span className="text-[11px] font-medium text-[#64748B]">Querying workspace tools...</span>
                    <button
                      type="button"
                      onClick={handleStopGenerating}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FFE4E6] text-[#BE123C] text-[10px] font-bold cursor-pointer"
                    >
                      <Square className="h-2.5 w-2.5" /> Stop
                    </button>
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>
          )}

          {/* Input Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!input.trim() || loading) return;
              const txt = input;
              setInput('');
              sendMessage(txt);
            }}
            className="p-3 border-t border-[#E2E8F0] bg-[#FFFFFF] flex items-center gap-2 shrink-0"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask in English, Hindi, or Hinglish..."
              className="flex-1 px-3.5 py-2 text-xs rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#635BFF]/30"
            />
            {streamingMsgIdx !== null ? (
              <button
                type="button"
                onClick={handleStopGenerating}
                className="h-9 w-9 rounded-xl bg-[#FFE4E6] text-[#E11D48] flex items-center justify-center shrink-0 cursor-pointer"
                title="Stop generating"
              >
                <Square className="h-3.5 w-3.5" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={loading || !input.trim()}
                aria-label="Send message"
                className="h-9 w-9 rounded-xl bg-[#635BFF] hover:bg-[#5249F5] text-white flex items-center justify-center shrink-0 disabled:opacity-50 cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            )}
          </form>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default AIAssistantPanel;
