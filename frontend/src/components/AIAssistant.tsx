import React, { useState, useEffect, useRef } from 'react';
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
  TrendingDown,
  AlertCircle,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../hooks/useAuth';
import Markdown from './Markdown';
import { EASE_OUT_EXPO } from '../lib/motion';

interface Message {
  role: 'user' | 'model';
  text: string;
  isError?: boolean;
  actions?: Array<{ label: string; action: string; filter?: string }>;
}

interface MentionSummary {
  priority?: string;
  sentiment?: string;
}

interface AIAssistantProps {
  brandId: string;
  isOpen: boolean;
  onClose: () => void;
}

/**
 * Floating bottom-right AI Copilot trigger button styled for the light SaaS system.
 */
export const AIAssistantFab: React.FC<{ onOpen: () => void }> = ({ onOpen }) => {
  const shouldReduceMotion = useReducedMotion();

  return (
    <motion.button
      type="button"
      onClick={onOpen}
      whileHover={shouldReduceMotion ? undefined : { scale: 1.04, y: -2 }}
      whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}
      aria-label="Open AI Copilot"
      title="Open BrandPulse AI Copilot"
      className="fixed bottom-6 right-6 z-40 h-12 px-4 py-2.5 rounded-2xl bg-[#6D4AFF] hover:bg-[#5B38F0] text-white shadow-[0_8px_24px_-4px_rgba(109,74,255,0.42)] flex items-center gap-2.5 cursor-pointer select-none transition-colors"
    >
      <span className="h-7 w-7 rounded-xl bg-white/15 flex items-center justify-center">
        <Bot className="h-4 w-4 text-white" />
      </span>
      <span className="text-xs font-bold tracking-tight hidden sm:inline">AI Copilot</span>
      <span className="h-2 w-2 rounded-full bg-[#16A36A] ring-2 ring-white/40 animate-pulse" />
    </motion.button>
  );
};

/**
 * Compact AI Copilot card anchored inside the expanded desktop sidebar.
 */
export const AIAssistantWidget: React.FC<{ onOpen: () => void }> = ({ onOpen }) => {
  return (
    <div className="p-3.5 m-3 rounded-2xl bg-[#F1EDFF]/70 border border-[#DCD2FF] relative overflow-hidden select-none">
      <div className="flex items-center gap-2.5 mb-2">
        <div className="h-8 w-8 rounded-xl bg-[#FFFFFF] flex items-center justify-center border border-[#DCD2FF] text-[#6D4AFF] shadow-xs">
          <Bot className="h-4 w-4" />
        </div>
        <div>
          <h4 className="text-2xs font-bold uppercase tracking-wider text-[#171A2B]">
            AI Copilot
          </h4>
          <p className="text-[10px] font-semibold text-[#6D4AFF] uppercase tracking-wider mt-0.5">
            Brand Intelligence
          </p>
        </div>
      </div>

      <p className="text-2xs text-[#687087] leading-relaxed mb-3">
        Analyze reputation threats, sentiment shifts, or summarize customer reviews.
      </p>

      <button
        type="button"
        onClick={onOpen}
        className="w-full py-2 px-3 rounded-xl bg-[#6D4AFF] hover:bg-[#5B38F0] text-white font-semibold text-xs shadow-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
      >
        <Sparkles className="h-3.5 w-3.5" />
        Ask AI Copilot
      </button>
    </div>
  );
};

/**
 * Resizable right sliding AI Copilot drawer backed by /assistant/chat.
 */
export const AIAssistantPanel: React.FC<AIAssistantProps> = ({ brandId, isOpen, onClose }) => {
  const { user } = useAuth();
  const shouldReduceMotion = useReducedMotion();

  const getGreeting = () => {
    const hr = new Date().getHours();
    if (hr >= 5 && hr < 12) return 'Morning';
    if (hr >= 12 && hr < 17) return 'Afternoon';
    if (hr >= 17 && hr < 22) return 'Evening';
    return 'Night';
  };

  const getGreetingMessage = () => {
    const firstName = user?.name ? user.name.split(' ')[0] : 'Partner';
    return `Good ${getGreeting()}, ${firstName}\n\nI'm connected to your selected brand workspace.\n\nI can help you with:\n\n• Brand reputation health\n\n• Latest news & mentions\n\n• Risk & crisis analysis\n\n• Executive report summaries\n\n• Market trends & recommendations\n\nAsk anything about your brand.`;
  };

  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [contextLoading, setContextLoading] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [width, setWidth] = useState(440);
  const [isResizing, setIsResizing] = useState(false);

  const [hasReports, setHasReports] = useState(false);
  const [hasHighRisk, setHasHighRisk] = useState(false);
  const [hasNegativeSentiment, setHasNegativeSentiment] = useState(false);
  const [hasNewMentions, setHasNewMentions] = useState(false);

  useEffect(() => {
    if (user) {
      setErrorBanner(null);
      setMessages([{ role: 'model', text: getGreetingMessage() }]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [brandId, user]);

  useEffect(() => {
    if (!brandId || !isOpen) return;

    const fetchContextStats = async () => {
      setContextLoading(true);
      try {
        const mentionsRes = await api.get(`/mentions/brand/${brandId}?limit=30`);
        if (mentionsRes.data.success) {
          const list: MentionSummary[] = mentionsRes.data.data || [];
          setHasNewMentions(list.length > 0);
          setHasHighRisk(list.some((m) => m.priority === 'critical' || m.priority === 'high'));
          setHasNegativeSentiment(
            list.filter((m) => m.sentiment === 'negative').length >
              list.filter((m) => m.sentiment === 'positive').length
          );
        }

        const reportsRes = await api.get(`/executive-reports/brand/${brandId}`);
        if (reportsRes.data.success) {
          setHasReports((reportsRes.data.data || []).length > 0);
        }
      } catch (err) {
        console.error('Failed to load stats for assistant suggestions:', err);
      } finally {
        setContextLoading(false);
      }
    };

    fetchContextStats();
  }, [brandId, isOpen]);

  const sendMessage = async (promptText: string) => {
    if (loading || !promptText.trim()) return;

    const cleanPrompt = promptText.trim();
    setErrorBanner(null);
    setMessages((prev) => [...prev, { role: 'user', text: cleanPrompt }]);
    setLoading(true);

    try {
      const conversationHistory = messages
        .filter((m) => !m.isError)
        .map((m) => ({
          role: m.role,
          text: m.text,
        }));

      const res = await api.post('/assistant/chat', {
        brandId,
        message: cleanPrompt,
        history: conversationHistory,
      });

      if (res.data && res.data.success) {
        window.dispatchEvent(new CustomEvent('refetch-notifications'));
        setMessages((prev) => [
          ...prev,
          {
            role: 'model',
            text: res.data.response,
            actions: res.data.actions || [],
          },
        ]);
      } else {
        throw new Error('AI Assistant returned an unsuccessful response.');
      }
    } catch (err: unknown) {
      console.error('Failed to send message to AI Assistant:', err);
      const axiosLike = err as { response?: { data?: { message?: string } }; message?: string };
      const errMsg =
        axiosLike.response?.data?.message ||
        axiosLike.message ||
        'Unable to connect to the AI Assistant service.';
      setErrorBanner(errMsg);
      setMessages((prev) => [
        ...prev,
        {
          role: 'model',
          isError: true,
          text: `Unable to complete that request: **${errMsg}**. Please verify that a brand is selected and the backend AI service is configured.`,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || loading) return;
    const text = input.trim();
    setInput('');
    await sendMessage(text);
  };

  const getSuggestions = () => [
    {
      id: 'brand_health',
      icon: <BarChart3 className="h-3.5 w-3.5 text-[#4785F5] shrink-0" />,
      title: 'Analyze Brand Health',
      desc: 'Review overall brand performance and sentiment.',
      prompt: 'Analyze overall brand health.',
    },
    {
      id: 'trending',
      icon: <Sparkles className="h-3.5 w-3.5 text-[#6D4AFF] shrink-0" />,
      title: 'Trending Topics',
      desc: 'Find emerging discussions affecting the brand.',
      prompt: 'Identify emerging issues.',
    },
    {
      id: 'risks',
      icon: (
        <AlertTriangle
          className={`h-3.5 w-3.5 shrink-0 ${
            hasHighRisk ? 'text-[#EF476F] animate-pulse' : 'text-[#687087]'
          }`}
        />
      ),
      title: hasHighRisk ? 'Analyze Crisis' : 'Reputation Risks',
      desc: hasHighRisk ? 'Review critical threats in mentions.' : 'Identify potential reputation threats.',
      prompt: hasHighRisk
        ? 'What are the biggest reputation risks and critical issues right now?'
        : 'What are the biggest reputation risks?',
    },
    {
      id: 'sentiment',
      icon: hasNegativeSentiment ? (
        <TrendingDown className="h-3.5 w-3.5 text-[#F4A62A] shrink-0" />
      ) : (
        <Smile className="h-3.5 w-3.5 text-[#16A36A] shrink-0" />
      ),
      title: hasNegativeSentiment ? 'Negative Sentiment' : 'Sentiment Summary',
      desc: hasNegativeSentiment
        ? 'Detail why negative reviews increased.'
        : 'Generate a complete sentiment overview.',
      prompt: hasNegativeSentiment
        ? 'Show negative sentiment trends and summarize customer complaints.'
        : 'Show positive sentiment highlights and overall sentiment summary.',
    },
    {
      id: 'regional',
      icon: <Globe className="h-3.5 w-3.5 text-[#4785F5] shrink-0" />,
      title: 'Regional Insights',
      desc: 'Analyze mentions by city and language.',
      prompt: 'Show regional performance and compare brand sentiment across cities.',
    },
    {
      id: 'latest',
      icon: <Megaphone className="h-3.5 w-3.5 text-[#6D4AFF] shrink-0" />,
      title: hasNewMentions ? 'New Mentions' : 'Latest Mentions',
      desc: hasNewMentions ? 'Review newly parsed comments.' : 'Summarize the latest monitored mentions.',
      prompt: hasNewMentions
        ? "Summarize today's latest mentions and list active feedback."
        : "Summarize today's latest mentions.",
    },
    {
      id: 'recommendations',
      icon: <Lightbulb className="h-3.5 w-3.5 text-[#F4A62A] shrink-0" />,
      title: 'AI Action Plan',
      desc: 'Suggest actions to improve brand reputation.',
      prompt: 'Recommend actions to improve brand reputation and management focus.',
    },
    {
      id: 'report',
      icon: <FileText className="h-3.5 w-3.5 text-[#4785F5] shrink-0" />,
      title: hasReports ? 'Summarize Report' : 'Executive Report',
      desc: hasReports ? 'Synthesize generated PDF summary.' : 'Create an executive-level summary.',
      prompt: hasReports
        ? 'Summarize the generated executive report and list main takeaways.'
        : 'Generate an executive report and strategic action plan.',
    },
  ];

  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: shouldReduceMotion ? 'auto' : 'smooth' });
  }, [messages, loading, shouldReduceMotion]);

  const startResizing = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsResizing(true);
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizing) return;
      const newWidth = window.innerWidth - e.clientX;
      if (newWidth > 340 && newWidth < 760) {
        setWidth(newWidth);
      }
    };

    const handleMouseUp = () => setIsResizing(false);

    if (isResizing) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isResizing]);

  const showSuggestions = messages.filter((m) => m.role === 'user').length === 0;

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[9998] bg-[#171A2B]/35 backdrop-blur-xs cursor-pointer"
            onClick={onClose}
          />

          <motion.div
            initial={shouldReduceMotion ? undefined : { x: '100%' }}
            animate={shouldReduceMotion ? undefined : { x: 0 }}
            exit={shouldReduceMotion ? undefined : { x: '100%' }}
            transition={{ duration: 0.25, ease: EASE_OUT_EXPO }}
            className="fixed top-0 right-0 h-full z-[9999] bg-[#FFFFFF] border-l border-[#E8EAF2] shadow-2xl flex flex-col select-none"
            style={{ width: `${width}px`, maxWidth: '100vw' }}
          >
            {/* Resizing handle */}
            <div
              onMouseDown={startResizing}
              className="hidden sm:flex absolute left-0 top-0 w-1.5 h-full cursor-ew-resize hover:bg-[#6D4AFF]/15 transition-colors z-50 items-center justify-center group"
            >
              <div className="w-[1px] h-14 bg-[#E8EAF2] group-hover:bg-[#6D4AFF] group-hover:h-24 transition-all" />
            </div>

            {/* Header */}
            <div className="px-5 h-16 border-b border-[#E8EAF2] bg-[#FFFFFF] flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-xl bg-[#F1EDFF] flex items-center justify-center border border-[#DCD2FF] text-[#6D4AFF]">
                  <Bot className="h-4.5 w-4.5" />
                </div>
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#171A2B]">
                    BrandPulse Copilot
                  </h3>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        contextLoading ? 'bg-[#F4A62A] animate-ping' : 'bg-[#16A36A] animate-pulse'
                      }`}
                    />
                    <span className="text-[10px] font-semibold uppercase text-[#687087] tracking-wider">
                      {contextLoading ? 'Syncing Brand Context...' : 'Workspace Context Active'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setErrorBanner(null);
                    setMessages([{ role: 'model', text: getGreetingMessage() }]);
                  }}
                  className="px-2.5 py-1.5 rounded-xl border border-[#E8EAF2] hover:border-[#DCD2FF] bg-[#F8F9FC] hover:bg-[#F1EDFF] text-2xs font-bold uppercase text-[#171A2B] hover:text-[#6D4AFF] transition-colors cursor-pointer flex items-center gap-1"
                  title="Start a new conversation"
                >
                  <Plus className="h-3 w-3" />
                  New Chat
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close AI Copilot"
                  className="p-1.5 rounded-xl hover:bg-[#F1F3F9] text-[#687087] hover:text-[#171A2B] transition-colors cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {errorBanner && (
              <div className="px-4 py-2.5 bg-[#FFF0F3] border-b border-[#FCCCD8] flex items-center gap-2 text-2xs text-[#EF476F] font-semibold">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{errorBanner}</span>
              </div>
            )}

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4 min-h-0 select-text bg-[#F8F9FC]">
              {messages.map((msg, index) => {
                const isModel = msg.role === 'model';
                return (
                  <div
                    key={index}
                    className={`flex items-start gap-3 ${isModel ? '' : 'flex-row-reverse'}`}
                  >
                    <div
                      className={`h-7 w-7 rounded-xl flex items-center justify-center shrink-0 border text-[10px] font-bold ${
                        isModel
                          ? 'bg-[#F1EDFF] border-[#DCD2FF] text-[#6D4AFF]'
                          : 'bg-[#6D4AFF] border-[#6D4AFF] text-white'
                      }`}
                    >
                      {isModel ? <Bot className="h-4 w-4" /> : 'YOU'}
                    </div>

                    <div
                      className={`p-3.5 rounded-2xl max-w-[82%] border shadow-xs ${
                        msg.isError
                          ? 'bg-[#FFF0F3] border-[#FCCCD8] text-[#171A2B]'
                          : isModel
                          ? 'bg-[#FFFFFF] border-[#E8EAF2] text-[#171A2B]'
                          : 'bg-[#6D4AFF] border-[#6D4AFF] text-white [&_*]:text-white'
                      }`}
                    >
                      <Markdown content={msg.text} />
                    </div>
                  </div>
                );
              })}

              {loading && (
                <div className="flex items-start gap-3">
                  <div className="h-7 w-7 rounded-xl bg-[#F1EDFF] border border-[#DCD2FF] text-[#6D4AFF] flex items-center justify-center shrink-0">
                    <Bot className="h-4 w-4" />
                  </div>
                  <div className="p-3 bg-[#FFFFFF] border border-[#E8EAF2] text-[#687087] rounded-2xl flex items-center gap-2">
                    <span
                      className="h-1.5 w-1.5 rounded-full bg-[#6D4AFF] animate-bounce"
                      style={{ animationDelay: '0ms' }}
                    />
                    <span
                      className="h-1.5 w-1.5 rounded-full bg-[#6D4AFF] animate-bounce"
                      style={{ animationDelay: '150ms' }}
                    />
                    <span
                      className="h-1.5 w-1.5 rounded-full bg-[#6D4AFF] animate-bounce"
                      style={{ animationDelay: '300ms' }}
                    />
                    <span className="text-2xs font-bold text-[#687087] uppercase tracking-wider ml-1">
                      Analyzing workspace data...
                    </span>
                  </div>
                </div>
              )}

              <div ref={chatEndRef} />
            </div>

            {/* Suggested Prompts */}
            <AnimatePresence>
              {showSuggestions && !loading && (
                <motion.div
                  initial={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0, transition: { duration: 0.25 } }}
                  className="border-t border-[#E8EAF2] py-3 select-none shrink-0 overflow-hidden bg-[#FFFFFF]"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 px-4 max-h-44 overflow-y-auto">
                    {getSuggestions().map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => sendMessage(s.prompt)}
                        className="p-2.5 bg-[#F8F9FC] hover:bg-[#F1EDFF]/70 border border-[#E8EAF2] hover:border-[#DCD2FF] rounded-xl text-left transition-colors cursor-pointer flex items-start gap-2"
                      >
                        <span className="mt-0.5">{s.icon}</span>
                        <div className="min-w-0">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#171A2B] block truncate">
                            {s.title}
                          </span>
                          <span className="text-[10px] text-[#687087] line-clamp-1 mt-0.5 block">
                            {s.desc}
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Input Form */}
            <form
              onSubmit={handleSend}
              className="p-4 border-t border-[#E8EAF2] bg-[#FFFFFF] flex items-center gap-2.5 shrink-0"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                disabled={loading}
                placeholder="Ask Copilot about threats, mentions, or reports..."
                className="flex-1 bg-[#F8F9FC] border border-[#E8EAF2] rounded-xl px-4 py-2.5 text-xs text-[#171A2B] placeholder-[#8E95AA] outline-none focus:border-[#6D4AFF]"
              />
              <button
                type="submit"
                disabled={!input.trim() || loading}
                aria-label="Send message"
                className="h-10 w-10 bg-[#6D4AFF] hover:bg-[#5B38F0] disabled:opacity-35 rounded-xl flex items-center justify-center text-white transition-colors cursor-pointer shrink-0"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};
