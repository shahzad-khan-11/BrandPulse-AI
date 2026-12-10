import React, { useState, useEffect, useCallback } from 'react';
import api from '../services/api';
import {
  Sparkles,
  Send,
  Copy,
  Check,
  RotateCcw,
  AlertTriangle,
  ShieldAlert,
  Globe,
  Volume2,
  X,
  History,
  ShieldCheck,
} from 'lucide-react';
import { Badge, Button, Select, Textarea, useToast } from './ui';

interface Suggestion {
  style: string;
  text: string;
}

interface ResponseRecord {
  _id: string;
  mention: string;
  content: string;
  aiGeneratedResponse?: string;
  finalResponse?: string;
  status: 'DRAFT' | 'GENERATED' | 'EDITED' | 'APPROVED' | 'DISPATCHING' | 'SENT' | 'SIMULATED' | 'FAILED';
  mode?: 'LIVE' | 'DEMO';
  isDemo?: boolean;
  sentAt?: string;
  error?: string;
  createdAt: string;
}

interface ReplyComposerProps {
  mentionId: string;
  brandId: string;
  platform: string;
  author: string;
  content: string;
  sentiment: 'positive' | 'neutral' | 'negative';
  emotion?: string;
  priority?: 'critical' | 'high' | 'medium' | 'low';
  classification?: string;
  language?: string;
  locationStr?: string;
  onClose: () => void;
  onResponseUpdated?: () => void;
}

const ReplyComposer: React.FC<ReplyComposerProps> = ({
  mentionId,
  platform,
  author,
  content,
  priority = 'low',
  classification = 'GENUINE',
  language: initialLanguage = 'Auto Detect',
  onClose,
  onResponseUpdated,
}) => {
  const { success: toastSuccess, error: toastError, info: toastInfo } = useToast();

  const [selectedLanguage, setSelectedLanguage] = useState<string>(initialLanguage || 'Auto Detect');
  const [selectedTone, setSelectedTone] = useState<string>('Professional');

  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState<boolean>(false);
  const [genError, setGenError] = useState<string | null>(null);

  const [selectedSuggestionIndex, setSelectedSuggestionIndex] = useState<number | null>(null);
  const [aiGeneratedText, setAiGeneratedText] = useState<string>('');
  const [editableText, setEditableText] = useState<string>('');
  const [activeResponseId, setActiveResponseId] = useState<string | null>(null);
  const [responseStatus, setResponseStatus] = useState<string | null>(null);

  const [confirmDispatchOpen, setConfirmDispatchOpen] = useState<boolean>(false);
  const [isPlatformConnected, setIsPlatformConnected] = useState<boolean>(false);
  const [actionBusy, setActionBusy] = useState<boolean>(false);

  const [copied, setCopied] = useState<boolean>(false);
  const [historyList, setHistoryList] = useState<ResponseRecord[]>([]);
  const [historyStats, setHistoryStats] = useState<{
    generatedCount: number;
    selectedCount: number;
    dispatchedCount: number;
  }>({
    generatedCount: 0,
    selectedCount: 0,
    dispatchedCount: 0,
  });

  const [spamConfirmed, setSpamConfirmed] = useState<boolean>(false);

  const isSpamOrFake = classification === 'SPAM' || classification === 'POTENTIALLY_FAKE';
  const isCritical = priority === 'critical';

  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportReason, setReportReason] = useState('Spam');
  const [reportNotes, setReportNotes] = useState('');
  const [reportFeedback, setReportFeedback] = useState<string | null>(null);

  const [restrictModalOpen, setRestrictModalOpen] = useState(false);
  const [restrictFeedback, setRestrictFeedback] = useState<string | null>(null);

  const fetchSuggestions = useCallback(
    async (langOverride?: string, toneOverride?: string) => {
      setLoadingSuggestions(true);
      setGenError(null);
      try {
        const res = await api.post(`/mentions/${mentionId}/generate-replies`, {
          tone: toneOverride || selectedTone,
          language: langOverride || selectedLanguage,
        });
        if (res.data.success && Array.isArray(res.data.data?.suggestions)) {
          setSuggestions(res.data.data.suggestions);
        } else {
          setGenError('Unable to generate suggestions right now.');
        }
      } catch (err) {
        console.error('Failed to generate replies:', err);
        setGenError('Unable to generate suggestions right now.');
      } finally {
        setLoadingSuggestions(false);
      }
    },
    [mentionId, selectedLanguage, selectedTone]
  );

  const fetchHistory = useCallback(async () => {
    try {
      const res = await api.get(`/mentions/${mentionId}/responses`);
      if (res.data.success) {
        setHistoryList(res.data.data || []);
        if (res.data.stats) {
          setHistoryStats(res.data.stats);
        }
      }
    } catch (err) {
      console.error('Failed to load response history:', err);
    }
  }, [mentionId]);

  useEffect(() => {
    if (!isSpamOrFake || spamConfirmed) {
      fetchSuggestions();
    }
    fetchHistory();
  }, [mentionId, isSpamOrFake, spamConfirmed, fetchSuggestions, fetchHistory]);

  const handleToneOrLangChange = (newLang: string, newTone: string) => {
    setSelectedLanguage(newLang);
    setSelectedTone(newTone);
    fetchSuggestions(newLang, newTone);
  };

  const handleSelectSuggestion = async (index: number) => {
    const sug = suggestions[index];
    if (!sug) return;
    setSelectedSuggestionIndex(index);
    setAiGeneratedText(sug.text);
    setEditableText(sug.text);

    try {
      const res = await api.post(`/mentions/${mentionId}/select-reply`, {
        selectedReply: sug.text,
      });
      if (res.data.success && res.data.data) {
        setActiveResponseId(res.data.data._id);
        setResponseStatus(res.data.data.status);
        fetchHistory();
        onResponseUpdated?.();
      }
    } catch (err) {
      console.error('Select reply failed:', err);
    }
  };

  const handleSaveDraft = async () => {
    if (!editableText) return;
    setActionBusy(true);
    try {
      const res = await api.post(`/mentions/${mentionId}/save-reply`, {
        content: editableText,
        aiGeneratedResponse: aiGeneratedText,
        responseId: activeResponseId,
      });
      if (res.data.success) {
        setActiveResponseId(res.data.data._id);
        setResponseStatus('DRAFT');
        toastSuccess('Draft saved', 'Your reply draft is stored in response history.');
        fetchHistory();
        onResponseUpdated?.();
      }
    } catch (err) {
      console.error('Save draft failed:', err);
      toastError('Save failed', 'Could not save draft right now.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleApprove = async () => {
    if (!editableText) return;
    setActionBusy(true);
    try {
      const res = await api.post(`/mentions/${mentionId}/approve-reply`, {
        content: editableText,
        aiGeneratedResponse: aiGeneratedText,
        responseId: activeResponseId,
      });
      if (res.data.success) {
        setActiveResponseId(res.data.data._id);
        setResponseStatus('APPROVED');
        toastSuccess('Reply approved', 'Ready to dispatch when connected.');
        fetchHistory();
        onResponseUpdated?.();
      }
    } catch (err) {
      console.error('Approve reply failed:', err);
      toastError('Approval failed', 'Could not approve reply.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleDispatch = async () => {
    if (!editableText) return;
    setActionBusy(true);
    try {
      const res = await api.post(`/mentions/${mentionId}/dispatch`, {
        content: editableText,
        aiGeneratedResponse: aiGeneratedText,
        responseId: activeResponseId,
        isPlatformConnected,
      });
      if (res.data.success) {
        setActiveResponseId(res.data.data._id);
        setResponseStatus(res.data.data.status);
        setConfirmDispatchOpen(false);
        toastInfo(
          res.data.data.status === 'SENT' ? 'Reply dispatched' : 'Reply simulated & logged',
          res.data.data.status === 'SENT'
            ? `Sent to @${author} on ${platform}.`
            : 'Saved in response history (live platform posting not connected).'
        );
        fetchHistory();
        onResponseUpdated?.();
      }
    } catch (err) {
      console.error('Dispatch reply failed:', err);
      toastError('Dispatch failed', 'Could not dispatch reply.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleCopy = () => {
    if (!editableText) return;
    navigator.clipboard.writeText(editableText);
    setCopied(true);
    toastSuccess('Copied to clipboard');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleReportSubmit = async () => {
    try {
      const res = await api.post(`/mentions/${mentionId}/report`, {
        reason: reportReason,
        notes: reportNotes,
      });
      if (res.data.success) {
        setReportFeedback(res.data.message || 'Report case submitted.');
        setTimeout(() => {
          setReportFeedback(null);
          setReportModalOpen(false);
        }, 2200);
      }
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { message?: string } } };
      setReportFeedback(apiErr.response?.data?.message || 'Report submission failed.');
    }
  };

  const handleRestrictSubmit = async () => {
    try {
      const res = await api.post(`/mentions/${mentionId}/restrict`, {
        actionType: 'RESTRICT_CONTENT',
        isPlatformConnected,
      });
      if (res.data.success) {
        setRestrictFeedback(res.data.message || 'Content restricted.');
        setTimeout(() => {
          setRestrictFeedback(null);
          setRestrictModalOpen(false);
        }, 2200);
      }
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { message?: string } } };
      setRestrictFeedback(apiErr.response?.data?.message || 'Restriction failed.');
    }
  };

  return (
    <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 sm:p-5 text-[#111827] space-y-4 shadow-sm">
      {/* Header Bar */}
      <div className="flex flex-wrap justify-between items-center pb-3 border-b border-[#E2E8F0] gap-2">
        <div>
          <span className="text-[11px] font-bold text-[#635BFF] uppercase tracking-wider block">
            AI Reply Composer
          </span>
          <h4 className="font-display font-bold text-sm text-[#111827] flex items-center gap-2 mt-0.5">
            <span>Replying to @{author}</span>
            <Badge variant="muted" size="sm">
              {platform}
            </Badge>
          </h4>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="secondary"
            size="xs"
            onClick={() => setReportModalOpen((prev) => !prev)}
          >
            Report
          </Button>
          <Button
            type="button"
            variant="danger"
            size="xs"
            onClick={() => setRestrictModalOpen((prev) => !prev)}
          >
            Restrict
          </Button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close reply composer"
            className="h-8 w-8 rounded-lg flex items-center justify-center text-[#64748B] hover:text-[#111827] hover:bg-[#F7F8FC] transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Report Panel */}
      {reportModalOpen && (
        <div className="p-4 rounded-xl bg-[#FFFBEB] border border-[#D97706]/25 space-y-3">
          <h5 className="font-bold text-xs text-[#D97706] flex items-center gap-1.5">
            <AlertTriangle className="h-4 w-4" /> Report Content Case
          </h5>
          {reportFeedback ? (
            <p className="text-xs text-[#0D9488] font-semibold">{reportFeedback}</p>
          ) : (
            <>
              <Select
                label="Reason"
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
              >
                <option value="Spam">Spam</option>
                <option value="Fake Review">Fake Review</option>
                <option value="Fake News">Fake News</option>
                <option value="Harassment">Harassment</option>
                <option value="Misleading Content">Misleading Content</option>
                <option value="Other">Other</option>
              </Select>
              <input
                type="text"
                value={reportNotes}
                onChange={(e) => setReportNotes(e.target.value)}
                placeholder="Optional moderation notes..."
                className="w-full h-9 px-3 rounded-xl bg-white border border-[#E2E8F0] text-xs text-[#111827] outline-none focus:border-[#635BFF]"
              />
              <div className="flex justify-end gap-2">
                <Button type="button" variant="secondary" size="xs" onClick={() => setReportModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="button" variant="primary" size="xs" onClick={handleReportSubmit}>
                  Submit Report
                </Button>
              </div>
            </>
          )}
        </div>
      )}

      {/* Restrict Panel */}
      {restrictModalOpen && (
        <div className="p-4 rounded-xl bg-[#FFE4E6]/50 border border-[#E11D48]/25 space-y-3">
          <h5 className="font-bold text-xs text-[#E11D48] flex items-center gap-1.5">
            <ShieldAlert className="h-4 w-4" /> Restrict Content
          </h5>
          {restrictFeedback ? (
            <p className="text-xs text-[#0D9488] font-semibold">{restrictFeedback}</p>
          ) : (
            <>
              <p className="text-xs text-[#111827]">
                Mark this mention as restricted in moderation history?
              </p>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="secondary" size="xs" onClick={() => setRestrictModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="button" variant="danger" size="xs" onClick={handleRestrictSubmit}>
                  Confirm Restrict
                </Button>
              </div>
            </>
          )}
        </div>
      )}

      {/* Original Message Preview */}
      <div className="p-3 rounded-xl bg-[#F7F8FC] border border-[#E2E8F0] text-xs text-[#64748B] space-y-1">
        <span className="text-[11px] font-semibold text-[#64748B] uppercase tracking-wider block">
          Original Conversation
        </span>
        <p className="text-[#111827] leading-relaxed">&ldquo;{content}&rdquo;</p>
      </div>

      {/* Warning for Spam / Fake Mentions */}
      {isSpamOrFake && !spamConfirmed && (
        <div className="p-4 rounded-xl bg-[#FFFBEB] border border-[#D97706]/25 text-[#111827] text-xs space-y-2.5">
          <div className="flex items-center gap-2 font-bold text-sm text-[#D97706]">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>Potential spam or unverified content detected</span>
          </div>
          <p className="text-xs text-[#64748B]">
            This mention was classified as <strong>{classification}</strong>. Confirm below if you still want to draft a response.
          </p>
          <Button type="button" variant="secondary" size="xs" onClick={() => setSpamConfirmed(true)}>
            Review &amp; Draft Anyway
          </Button>
        </div>
      )}

      {(!isSpamOrFake || spamConfirmed) && (
        <>
          {/* Language & Tone Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-[#F7F8FC] border border-[#E2E8F0]">
            <label className="flex items-center gap-2 text-xs font-semibold text-[#111827]">
              <Globe className="h-3.5 w-3.5 text-[#635BFF] shrink-0" />
              <span className="text-[#64748B] shrink-0">Language</span>
              <select
                value={selectedLanguage}
                onChange={(e) => handleToneOrLangChange(e.target.value, selectedTone)}
                className="flex-1 h-8 px-2.5 rounded-lg bg-white border border-[#E2E8F0] text-xs font-semibold text-[#111827] outline-none cursor-pointer focus:border-[#635BFF]"
              >
                <option value="Auto Detect">Auto Detect</option>
                <option value="English">English</option>
                <option value="Hindi">Hindi</option>
                <option value="Hinglish">Hinglish</option>
                <option value="Regional">Regional Language</option>
              </select>
            </label>

            <label className="flex items-center gap-2 text-xs font-semibold text-[#111827]">
              <Volume2 className="h-3.5 w-3.5 text-[#635BFF] shrink-0" />
              <span className="text-[#64748B] shrink-0">Tone</span>
              <select
                value={selectedTone}
                onChange={(e) => handleToneOrLangChange(selectedLanguage, e.target.value)}
                className="flex-1 h-8 px-2.5 rounded-lg bg-white border border-[#E2E8F0] text-xs font-semibold text-[#111827] outline-none cursor-pointer focus:border-[#635BFF]"
              >
                <option value="Professional">Professional</option>
                <option value="Friendly">Friendly</option>
                <option value="Apologetic">Apologetic</option>
                <option value="Helpful">Helpful</option>
                <option value="Short">Short</option>
                <option value="Detailed">Detailed</option>
              </select>
            </label>
          </div>

          {/* AI Suggested Responses */}
          <div className="space-y-2.5">
            <div className="flex justify-between items-center">
              <span className="text-xs font-bold text-[#635BFF] flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5" />
                AI Suggested Responses
              </span>
              <button
                type="button"
                onClick={() => fetchSuggestions()}
                disabled={loadingSuggestions}
                className="text-xs font-semibold text-[#635BFF] hover:text-[#4F46E5] flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <RotateCcw className={`h-3 w-3 ${loadingSuggestions ? 'animate-spin' : ''}`} />
                <span>Regenerate</span>
              </button>
            </div>

            {loadingSuggestions ? (
              <div className="py-6 text-center text-xs text-[#64748B] font-medium flex items-center justify-center gap-2">
                <div className="animate-spin h-4 w-4 border-2 border-[#635BFF] border-t-transparent rounded-full" />
                <span>Generating reply options...</span>
              </div>
            ) : genError ? (
              <div className="p-3 rounded-xl bg-[#FFE4E6]/60 border border-[#FFE4E6] text-[#E11D48] text-xs text-center font-semibold">
                {genError}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {suggestions.map((sug, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleSelectSuggestion(idx)}
                    className={`text-left p-3.5 rounded-xl border transition-all flex flex-col justify-between gap-2 text-xs cursor-pointer ${
                      selectedSuggestionIndex === idx
                        ? 'bg-[#EDE9FE]/55 border-[#635BFF] text-[#111827] shadow-xs'
                        : 'bg-[#F7F8FC] border-[#E2E8F0] hover:border-[#C7D2FE] text-[#111827]'
                    }`}
                  >
                    <div className="flex justify-between items-center w-full">
                      <Badge variant={selectedSuggestionIndex === idx ? 'purple' : 'muted'} size="sm">
                        {sug.style || `Option ${idx + 1}`}
                      </Badge>
                      {selectedSuggestionIndex === idx && (
                        <span className="text-[11px] font-semibold text-[#0D9488] flex items-center gap-1">
                          <Check className="h-3 w-3" /> Selected
                        </span>
                      )}
                    </div>
                    <p className="leading-relaxed text-xs text-[#111827]">&ldquo;{sug.text}&rdquo;</p>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Editable Draft Box */}
          <div className="space-y-3 pt-2 border-t border-[#E2E8F0]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-[#111827]">Draft Response</span>
                {responseStatus && (
                  <Badge
                    variant={
                      responseStatus === 'SENT' || responseStatus === 'APPROVED'
                        ? 'positive'
                        : responseStatus === 'FAILED'
                        ? 'negative'
                        : 'purple'
                    }
                    size="sm"
                  >
                    {responseStatus}
                  </Badge>
                )}
              </div>
              {isCritical && (
                <Badge variant="negative" size="sm">
                  High Priority Mention
                </Badge>
              )}
            </div>

            <Textarea
              rows={3}
              value={editableText}
              onChange={(e) => setEditableText(e.target.value)}
              placeholder="Choose an AI suggestion above or write your custom response..."
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="xs"
                  leftIcon={copied ? <Check className="h-3.5 w-3.5 text-[#0D9488]" /> : <Copy className="h-3.5 w-3.5" />}
                  onClick={handleCopy}
                  disabled={!editableText}
                >
                  {copied ? 'Copied' : 'Copy'}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="xs"
                  onClick={handleSaveDraft}
                  disabled={!editableText || actionBusy}
                >
                  Save Draft
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="xs"
                  leftIcon={<ShieldCheck className="h-3.5 w-3.5 text-[#0D9488]" />}
                  onClick={handleApprove}
                  disabled={!editableText || actionBusy}
                >
                  Approve
                </Button>
              </div>

              <Button
                type="button"
                variant="primary"
                size="sm"
                leftIcon={<Send className="h-3.5 w-3.5" />}
                onClick={() => setConfirmDispatchOpen(true)}
                disabled={!editableText || actionBusy}
              >
                Dispatch Reply
              </Button>
            </div>
          </div>

          {/* Confirm Dispatch Inline Card */}
          {confirmDispatchOpen && (
            <div className="p-4 rounded-xl bg-[#F7F8FC] border border-[#635BFF]/30 space-y-3">
              <h5 className="font-bold text-xs text-[#111827]">Confirm reply log / dispatch to @{author}?</h5>
              <p className="text-xs text-[#64748B]">&ldquo;{editableText}&rdquo;</p>
              <label className="flex items-center gap-2 text-xs text-[#64748B] cursor-pointer">
                <input
                  type="checkbox"
                  checked={isPlatformConnected}
                  onChange={(e) => setIsPlatformConnected(e.target.checked)}
                  className="rounded border-[#E2E8F0] text-[#635BFF] focus:ring-[#635BFF]"
                />
                <span>Simulate live platform delivery (workspace sandbox mode)</span>
              </label>
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="xs"
                  onClick={() => setConfirmDispatchOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="xs"
                  loading={actionBusy}
                  onClick={handleDispatch}
                >
                  Confirm &amp; Save
                </Button>
              </div>
            </div>
          )}

          {/* Response History */}
          {historyList.length > 0 && (
            <div className="space-y-2.5 pt-3 border-t border-[#E2E8F0]">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[#635BFF] flex items-center gap-1.5">
                  <History className="h-3.5 w-3.5" />
                  Response History ({historyStats.dispatchedCount} dispatched · {historyList.length} total)
                </span>
              </div>
              <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                {historyList.map((rec) => (
                  <div
                    key={rec._id}
                    className="p-3 rounded-xl bg-[#F7F8FC] border border-[#E2E8F0] text-xs flex justify-between items-center gap-3"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2">
                        <Badge
                          variant={
                            rec.status === 'SENT'
                              ? 'positive'
                              : rec.status === 'FAILED'
                              ? 'negative'
                              : rec.status === 'APPROVED' || rec.status === 'SIMULATED'
                              ? 'purple'
                              : 'muted'
                          }
                          size="sm"
                        >
                          {rec.status}
                        </Badge>
                        <span className="text-[11px] text-[#64748B] font-mono">
                          {new Date(rec.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <p className="text-[#111827] text-xs truncate">&ldquo;{rec.content}&rdquo;</p>
                    </div>
                    <Button
                      type="button"
                      variant="secondary"
                      size="xs"
                      onClick={() => {
                        setEditableText(rec.content);
                        setActiveResponseId(rec._id);
                        setResponseStatus(rec.status);
                      }}
                    >
                      Load
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default ReplyComposer;
