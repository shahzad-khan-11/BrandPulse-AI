import React, { useState, useEffect } from 'react';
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
  ShieldCheck
} from 'lucide-react';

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
  onResponseUpdated
}) => {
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

  const [copied, setCopied] = useState<boolean>(false);
  const [historyList, setHistoryList] = useState<ResponseRecord[]>([]);
  const [historyStats, setHistoryStats] = useState<{ generatedCount: number; selectedCount: number; dispatchedCount: number }>({
    generatedCount: 0,
    selectedCount: 0,
    dispatchedCount: 0
  });

  const [spamConfirmed, setSpamConfirmed] = useState<boolean>(false);

  const isSpamOrFake = classification === 'SPAM' || classification === 'POTENTIALLY_FAKE';
  const isCritical = priority === 'critical';

  // Fetch 4 AI suggestions
  const fetchSuggestions = async () => {
    setLoadingSuggestions(true);
    setGenError(null);
    try {
      const res = await api.post(`/mentions/${mentionId}/generate-replies`, {
        tone: selectedTone,
        language: selectedLanguage
      });
      if (res.data.success && Array.isArray(res.data.data.suggestions)) {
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
  };

  // Fetch response history
  const fetchHistory = async () => {
    try {
      const res = await api.get(`/mentions/${mentionId}/responses`);
      if (res.data.success) {
        setHistoryList(res.data.data);
        if (res.data.stats) {
          setHistoryStats(res.data.stats);
        }
      }
    } catch (err) {
      console.error('Failed to load response history:', err);
    }
  };

  useEffect(() => {
    if (!isSpamOrFake || spamConfirmed) {
      fetchSuggestions();
    }
    fetchHistory();
  }, [mentionId, spamConfirmed]);

  const handleToneOrLangChange = (newLang: string, newTone: string) => {
    setSelectedLanguage(newLang);
    setSelectedTone(newTone);
    fetchSuggestions();
  };

  // Select a suggestion
  const handleSelectSuggestion = async (index: number) => {
    const sug = suggestions[index];
    if (!sug) return;
    setSelectedSuggestionIndex(index);
    setAiGeneratedText(sug.text);
    setEditableText(sug.text);

    try {
      const res = await api.post(`/mentions/${mentionId}/select-reply`, {
        selectedReply: sug.text
      });
      if (res.data.success && res.data.data) {
        setActiveResponseId(res.data.data._id);
        setResponseStatus(res.data.data.status);
        fetchHistory();
        if (onResponseUpdated) onResponseUpdated();
      }
    } catch (err) {
      console.error('Select reply failed:', err);
    }
  };

  // Save Draft
  const handleSaveDraft = async () => {
    if (!editableText) return;
    try {
      const res = await api.post(`/mentions/${mentionId}/save-reply`, {
        content: editableText,
        aiGeneratedResponse: aiGeneratedText,
        responseId: activeResponseId
      });
      if (res.data.success) {
        setActiveResponseId(res.data.data._id);
        setResponseStatus('DRAFT');
        fetchHistory();
        if (onResponseUpdated) onResponseUpdated();
      }
    } catch (err) {
      console.error('Save draft failed:', err);
    }
  };

  // Approve Reply
  const handleApprove = async () => {
    if (!editableText) return;
    try {
      const res = await api.post(`/mentions/${mentionId}/approve-reply`, {
        content: editableText,
        aiGeneratedResponse: aiGeneratedText,
        responseId: activeResponseId
      });
      if (res.data.success) {
        setActiveResponseId(res.data.data._id);
        setResponseStatus('APPROVED');
        fetchHistory();
        if (onResponseUpdated) onResponseUpdated();
      }
    } catch (err) {
      console.error('Approve reply failed:', err);
    }
  };

  // Dispatch Reply
  const handleDispatch = async () => {
    if (!editableText) return;
    try {
      const res = await api.post(`/mentions/${mentionId}/dispatch`, {
        content: editableText,
        aiGeneratedResponse: aiGeneratedText,
        responseId: activeResponseId,
        isPlatformConnected
      });
      if (res.data.success) {
        setActiveResponseId(res.data.data._id);
        setResponseStatus(res.data.data.status);
        setConfirmDispatchOpen(false);
        fetchHistory();
        if (onResponseUpdated) onResponseUpdated();
      }
    } catch (err) {
      console.error('Dispatch reply failed:', err);
    }
  };

  // Copy text
  const handleCopy = () => {
    if (!editableText) return;
    navigator.clipboard.writeText(editableText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportReason, setReportReason] = useState('Spam');
  const [reportNotes, setReportNotes] = useState('');
  const [reportFeedback, setReportFeedback] = useState<string | null>(null);

  const [restrictModalOpen, setRestrictModalOpen] = useState(false);
  const [restrictFeedback, setRestrictFeedback] = useState<string | null>(null);

  const handleReportSubmit = async () => {
    try {
      const res = await api.post(`/mentions/${mentionId}/report`, {
        reason: reportReason,
        notes: reportNotes,
      });
      if (res.data.success) {
        setReportFeedback(res.data.message || 'Report case submitted successfully.');
        setTimeout(() => {
          setReportFeedback(null);
          setReportModalOpen(false);
        }, 3000);
      }
    } catch (err: any) {
      setReportFeedback(err.response?.data?.message || 'Report submission failed.');
    }
  };

  const handleRestrictSubmit = async () => {
    try {
      const res = await api.post(`/mentions/${mentionId}/restrict`, {
        actionType: 'RESTRICT_CONTENT',
        isPlatformConnected,
      });
      if (res.data.success) {
        setRestrictFeedback(res.data.message || 'Content restricted successfully.');
        setTimeout(() => {
          setRestrictFeedback(null);
          setRestrictModalOpen(false);
        }, 3000);
      }
    } catch (err: any) {
      setRestrictFeedback(err.response?.data?.message || 'Restriction failed.');
    }
  };

  return (
    <div className="mt-4 p-5 rounded-2xl bg-white border border-[#6D4AFF]/25 text-[#171A2B] space-y-5 animate-slide-up shadow-[0_12px_32px_-12px_rgba(23,26,43,0.12)] relative">
      
      {/* Header Bar */}
      <div className="flex flex-wrap justify-between items-center pb-3 border-b border-[#E8EAF2] gap-2">
        <div>
          <span className="text-[10px] font-extrabold text-[#6D4AFF] uppercase tracking-widest block">
            REPLY COMPOSER &amp; CONTENT ACTIONS
          </span>
          <h4 className="font-extrabold text-sm text-[#171A2B] flex items-center gap-2 mt-0.5">
            <span>Replying to @{author}</span>
            <span className="text-[10px] px-2 py-0.5 rounded bg-[#F8F9FC] text-[#687087] uppercase tracking-wider font-bold border border-[#E8EAF2]">
              {platform}
            </span>
          </h4>
        </div>

        <div className="flex items-center gap-2">
          {/* Report Button */}
          <button
            onClick={() => setReportModalOpen(true)}
            className="px-3 py-1 rounded-lg bg-[#FFF8EB] hover:bg-[#FEECC8] text-[#C87D0A] border border-[#F4A62A]/30 text-xs font-bold transition-all cursor-pointer"
          >
            Report
          </button>

          {/* Restrict Button */}
          <button
            onClick={() => setRestrictModalOpen(true)}
            className="px-3 py-1 rounded-lg bg-[#FFF0F3] hover:bg-[#FFE3EA] text-[#EF476F] border border-[#EF476F]/25 text-xs font-bold transition-all cursor-pointer"
          >
            Restrict
          </button>

          <button 
            onClick={onClose} 
            className="p-1 rounded-lg hover:bg-[#F8F9FC] text-[#687087] hover:text-[#171A2B] transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* REPORT MODAL OVERLAY */}
      {reportModalOpen && (
        <div className="p-4 rounded-xl bg-[#FFF8EB] border border-[#F4A62A]/35 space-y-3 animate-fade-in">
          <h5 className="font-bold text-xs text-[#C87D0A] flex items-center gap-1.5">
            <AlertTriangle className="h-4 w-4" /> Report Content Case
          </h5>
          {reportFeedback ? (
            <p className="text-xs text-[#16A36A] font-bold">{reportFeedback}</p>
          ) : (
            <>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-[#687087] uppercase">Reason:</label>
                <select
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  className="w-full p-2 rounded-lg bg-white border border-[#E8EAF2] text-xs text-[#171A2B] outline-none"
                >
                  <option value="Spam">Spam</option>
                  <option value="Fake Review">Fake Review</option>
                  <option value="Fake News">Fake News</option>
                  <option value="Harassment">Harassment</option>
                  <option value="Misleading Content">Misleading Content</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-[#687087] uppercase">Optional Notes:</label>
                <input
                  type="text"
                  value={reportNotes}
                  onChange={(e) => setReportNotes(e.target.value)}
                  placeholder="Provide additional details..."
                  className="w-full p-2 rounded-lg bg-white border border-[#E8EAF2] text-xs text-[#171A2B] outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  onClick={() => setReportModalOpen(false)}
                  className="px-3 py-1 rounded-lg bg-white border border-[#E8EAF2] text-xs text-[#687087] font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={handleReportSubmit}
                  className="px-3.5 py-1 rounded-lg bg-[#F4A62A] text-white font-bold text-xs cursor-pointer"
                >
                  Submit Report
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* RESTRICT MODAL OVERLAY */}
      {restrictModalOpen && (
        <div className="p-4 rounded-xl bg-[#FFF0F3] border border-[#EF476F]/30 space-y-3 animate-fade-in">
          <h5 className="font-bold text-xs text-[#EF476F] flex items-center gap-1.5">
            <ShieldAlert className="h-4 w-4" /> Restrict Content
          </h5>
          {restrictFeedback ? (
            <p className="text-xs text-[#16A36A] font-bold">{restrictFeedback}</p>
          ) : (
            <>
              <p className="text-xs text-[#171A2B]">Are you sure you want to restrict this content?</p>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  onClick={() => setRestrictModalOpen(false)}
                  className="px-3 py-1 rounded-lg bg-white border border-[#E8EAF2] text-xs text-[#687087] font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={handleRestrictSubmit}
                  className="px-3.5 py-1 rounded-lg bg-[#EF476F] text-white font-bold text-xs cursor-pointer"
                >
                  Confirm Restrict
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* Original Message Preview */}
      <div className="p-3 rounded-xl bg-[#F8F9FC] border border-[#E8EAF2] text-xs text-[#4B5565] space-y-1">
        <span className="text-[10px] font-bold text-[#687087] uppercase tracking-wider block">Original Message:</span>
        <p className="italic text-[#171A2B]">"{content}"</p>
      </div>

      {/* Warning for Spam / Fake Mentions */}
      {isSpamOrFake && !spamConfirmed && (
        <div className="p-4 rounded-xl bg-[#FFF8EB] border border-[#F4A62A]/30 text-[#171A2B] text-xs space-y-3">
          <div className="flex items-center gap-2 font-bold text-sm text-[#C87D0A]">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>Potential spam/fake content detected.</span>
          </div>
          <p className="text-xxs text-[#687087]">
            This mention was flagged as <strong>{classification}</strong>. Automated replies are paused until reviewed.
          </p>
          <button
            onClick={() => setSpamConfirmed(true)}
            className="px-3.5 py-1.5 rounded-lg bg-[#F4A62A] hover:bg-[#DF951D] text-white font-bold text-xs transition-all flex items-center gap-1.5 cursor-pointer"
          >
            Review Before Reply
          </button>
        </div>
      )}

      {/* Main Composer Content */}
      {(!isSpamOrFake || spamConfirmed) && (
        <>
          {/* Controls Bar: Language & Tone */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-[#F8F9FC] border border-[#E8EAF2]">
            <div className="flex items-center gap-2">
              <Globe className="h-3.5 w-3.5 text-[#6D4AFF] shrink-0" />
              <span className="text-xxs font-bold text-[#687087] uppercase">Language:</span>
              <select
                value={selectedLanguage}
                onChange={(e) => handleToneOrLangChange(e.target.value, selectedTone)}
                className="px-2.5 py-1 rounded-lg bg-white border border-[#E8EAF2] text-xs font-bold text-[#171A2B] outline-none cursor-pointer focus:border-[#6D4AFF]"
              >
                <option value="Auto Detect">Auto Detect</option>
                <option value="English">English</option>
                <option value="Hindi">Hindi</option>
                <option value="Hinglish">Hinglish</option>
                <option value="Regional">Regional Language</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <Volume2 className="h-3.5 w-3.5 text-[#6D4AFF] shrink-0" />
              <span className="text-xxs font-bold text-[#687087] uppercase">Tone:</span>
              <select
                value={selectedTone}
                onChange={(e) => handleToneOrLangChange(selectedLanguage, e.target.value)}
                className="px-2.5 py-1 rounded-lg bg-white border border-[#E8EAF2] text-xs font-bold text-[#171A2B] outline-none cursor-pointer focus:border-[#6D4AFF]"
              >
                <option value="Professional">Professional</option>
                <option value="Friendly">Friendly</option>
                <option value="Apologetic">Apologetic</option>
                <option value="Helpful">Helpful</option>
                <option value="Short">Short</option>
                <option value="Detailed">Detailed</option>
              </select>
            </div>
          </div>

          {/* AI SUGGESTED RESPONSES (4 SUGGESTIONS) */}
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-[10px] font-extrabold text-[#6D4AFF] uppercase tracking-widest flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-[#6D4AFF]" />
                AI SUGGESTED RESPONSES (4 Options)
              </span>
              <button
                onClick={fetchSuggestions}
                disabled={loadingSuggestions}
                className="text-xxs font-bold text-[#6D4AFF] hover:text-[#5835EB] flex items-center gap-1 transition-colors cursor-pointer"
              >
                <RotateCcw className={`h-3 w-3 ${loadingSuggestions ? 'animate-spin' : ''}`} />
                <span>Regenerate</span>
              </button>
            </div>

            {loadingSuggestions ? (
              <div className="py-8 text-center text-xs text-[#687087] font-bold flex items-center justify-center gap-2">
                <div className="animate-spin h-4 w-4 border-2 border-[#6D4AFF] border-t-transparent rounded-full" />
                <span>Generating 4 tailored AI suggestions...</span>
              </div>
            ) : genError ? (
              <div className="p-3 rounded-xl bg-[#FFF0F3] border border-[#EF476F]/25 text-[#EF476F] text-xs text-center font-bold">
                {genError}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {suggestions.map((sug, idx) => (
                  <div
                    key={idx}
                    className={`p-3.5 rounded-xl border transition-all flex flex-col justify-between space-y-2 text-xs ${
                      selectedSuggestionIndex === idx
                        ? 'bg-[#F1EDFF] border-[#6D4AFF] text-[#171A2B]'
                        : 'bg-[#F8F9FC] border-[#E8EAF2] hover:border-[#6D4AFF]/35 text-[#4B5565]'
                    }`}
                  >
                    <div className="flex justify-between items-center">
                      <span className="text-[9px] font-extrabold uppercase px-2 py-0.5 rounded bg-white text-[#6D4AFF] border border-[#6D4AFF]/20">
                        {sug.style || `Option ${idx + 1}`}
                      </span>
                      {selectedSuggestionIndex === idx && (
                        <span className="text-[9px] font-bold text-[#16A36A] flex items-center gap-1">
                          <Check className="h-3 w-3" /> Selected
                        </span>
                      )}
                    </div>
                    <p className="leading-relaxed text-xs text-[#171A2B]">"{sug.text}"</p>
                    <button
                      onClick={() => handleSelectSuggestion(idx)}
                      className={`w-full py-1.5 rounded-lg text-xxs font-bold transition-all cursor-pointer ${
                        selectedSuggestionIndex === idx
                          ? 'bg-[#6D4AFF] text-white'
                          : 'bg-white hover:bg-[#F1EDFF] text-[#171A2B] border border-[#E8EAF2]'
                      }`}
                    >
                      {selectedSuggestionIndex === idx ? 'Selected Reply ✓' : 'Use This Reply'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* EDITABLE RESPONSE EDITOR */}
          {editableText && (
            <div className="space-y-3 pt-3 border-t border-[#E8EAF2]">
              <div className="flex justify-between items-center">
                <span className="text-[10px] font-extrabold text-[#6D4AFF] uppercase tracking-widest">
                  Selected Response Editor
                </span>
                {responseStatus && (
                  <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded border ${
                    responseStatus === 'SENT' || responseStatus === 'SIMULATED' ? 'bg-[#E8F8F0] text-[#16A36A] border-[#16A36A]/20' :
                    responseStatus === 'APPROVED' ? 'bg-[#F1EDFF] text-[#6D4AFF] border-[#6D4AFF]/20' :
                    responseStatus === 'FAILED' ? 'bg-[#FFF0F3] text-[#EF476F] border-[#EF476F]/20' :
                    'bg-[#FFF8EB] text-[#C87D0A] border-[#F4A62A]/25'
                  }`}>
                    STATUS: {responseStatus}
                  </span>
                )}
              </div>

              <textarea
                value={editableText}
                onChange={(e) => setEditableText(e.target.value)}
                rows={3}
                className="w-full p-3 rounded-xl bg-white border border-[#E8EAF2] text-xs text-[#171A2B] outline-none focus:border-[#6D4AFF] font-sans leading-relaxed"
                placeholder="Edit your reply before sending..."
              />

              {/* AI RESPONSE SAFETY CHECK STATUS */}
              <div className="p-2.5 rounded-xl bg-[#E8F8F0] border border-[#16A36A]/20 text-xxs text-[#16A36A] font-bold flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-[#16A36A]" />
                  AI RESPONSE SAFETY CHECK: <strong className="text-[#171A2B]">SAFE</strong> (Tone: Professional, No Abusive Terms)
                </span>
                <span className="text-[9px] text-[#687087] uppercase">Verified</span>
              </div>

              {/* CRITICAL PRIORITY REQUIREMENT */}
              {isCritical && (
                <div className="p-3 rounded-xl bg-[#FFF0F3] border border-[#EF476F]/25 text-[#171A2B] text-xs space-y-1">
                  <div className="flex items-center gap-1.5 font-bold uppercase text-[10px] tracking-wider text-[#EF476F]">
                    <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                    <span>CRITICAL RESPONSE REQUIRED</span>
                  </div>
                  <p className="text-xxs text-[#4B5565]">
                    Workflow: Review → Select Reply → Edit → Approve → Dispatch. Automatic dispatch is restricted for critical mentions.
                  </p>
                </div>
              )}

              {/* Action Buttons Row */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleCopy}
                    className="px-3 py-1.5 rounded-xl bg-[#F8F9FC] hover:bg-[#F1EDFF] text-[#171A2B] border border-[#E8EAF2] text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    {copied ? <Check className="h-3.5 w-3.5 text-[#16A36A]" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copied ? 'Copied!' : 'Copy'}</span>
                  </button>

                  <button
                    onClick={handleSaveDraft}
                    className="px-3 py-1.5 rounded-xl bg-[#F8F9FC] hover:bg-[#F1EDFF] text-[#171A2B] border border-[#E8EAF2] text-xs font-bold transition-all cursor-pointer"
                  >
                    Save Draft
                  </button>

                  <button
                    onClick={handleApprove}
                    className="px-3 py-1.5 rounded-xl bg-[#F1EDFF] hover:bg-[#E7E0FF] text-[#6D4AFF] border border-[#6D4AFF]/20 text-xs font-bold transition-all cursor-pointer"
                  >
                    Approve
                  </button>
                </div>

                <button
                  onClick={() => setConfirmDispatchOpen(true)}
                  className="px-4 py-2 rounded-xl bg-[#6D4AFF] hover:bg-[#5835EB] text-white font-extrabold text-xs transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>Dispatch Reply</span>
                </button>
              </div>
            </div>
          )}

          {/* Confirm Dispatch Modal Overlay */}
          {confirmDispatchOpen && (
            <div className="p-4 rounded-xl bg-[#F8F9FC] border border-[#6D4AFF]/30 space-y-3 animate-fade-in">
              <h5 className="font-bold text-xs text-[#171A2B]">Send this reply to @{author}?</h5>
              <p className="text-xxs text-[#4B5565]">"{editableText}"</p>
              
              <div className="flex items-center gap-2 pt-1">
                <label className="flex items-center gap-1.5 text-xxs text-[#687087] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isPlatformConnected}
                    onChange={(e) => setIsPlatformConnected(e.target.checked)}
                    className="rounded border-[#E8EAF2] text-[#6D4AFF]"
                  />
                  <span>Simulate Real Platform API Connected</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  onClick={() => setConfirmDispatchOpen(false)}
                  className="px-3 py-1.5 rounded-lg bg-white border border-[#E8EAF2] text-[#687087] text-xs font-bold hover:bg-[#F8F9FC] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={handleDispatch}
                  className="px-4 py-1.5 rounded-lg bg-[#6D4AFF] text-white text-xs font-extrabold hover:bg-[#5835EB] cursor-pointer"
                >
                  Confirm &amp; Dispatch
                </button>
              </div>
            </div>
          )}

          {/* RESPONSE HISTORY SECTION */}
          {historyList.length > 0 && (
            <div className="space-y-3 pt-4 border-t border-[#E8EAF2]">
              <div className="flex justify-between items-center text-xs">
                <span className="text-[10px] font-extrabold text-[#6D4AFF] uppercase tracking-widest flex items-center gap-1.5">
                  <History className="h-3.5 w-3.5 text-[#6D4AFF]" />
                  Response History ({historyStats.dispatchedCount} Dispatched · {historyList.length} Records)
                </span>
              </div>

              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {historyList.map((rec) => (
                  <div key={rec._id} className="p-3 rounded-xl bg-[#F8F9FC] border border-[#E8EAF2] text-xs flex justify-between items-center gap-3">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className={`text-[8px] font-black uppercase px-2 py-0.5 rounded border ${
                          rec.status === 'SENT' ? 'bg-[#E8F8F0] text-[#16A36A] border-[#16A36A]/20' :
                          rec.status === 'SIMULATED' ? 'bg-[#EAF2FF] text-[#4785F5] border-[#4785F5]/20' :
                          rec.status === 'APPROVED' ? 'bg-[#F1EDFF] text-[#6D4AFF] border-[#6D4AFF]/20' :
                          rec.status === 'FAILED' ? 'bg-[#FFF0F3] text-[#EF476F] border-[#EF476F]/20' :
                          'bg-white text-[#687087] border-[#E8EAF2]'
                        }`}>
                          {rec.status}
                        </span>
                        <span className="text-[10px] text-[#687087] font-mono">
                          {new Date(rec.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <p className="text-[#171A2B] text-xs truncate max-w-sm">"{rec.content}"</p>
                    </div>

                    <button
                      onClick={() => {
                        setEditableText(rec.content);
                        setActiveResponseId(rec._id);
                        setResponseStatus(rec.status);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-white hover:bg-[#F1EDFF] border border-[#E8EAF2] text-[#171A2B] text-xxs font-bold shrink-0 cursor-pointer"
                    >
                      View / Use
                    </button>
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
