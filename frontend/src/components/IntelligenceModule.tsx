/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { 
  Building, 
  MapPin, 
  TrendingUp, 
  AlertTriangle, 
  Sparkles, 
  Hash, 
  CheckCircle, 
  ShieldAlert, 
  MessageSquare, 
  Send, 
  Copy, 
  RotateCcw, 
  X,
  FileText,
  AlertCircle
} from 'lucide-react';

interface Brand {
  _id: string;
  name: string;
}

interface Mention {
  _id: string;
  source: string;
  content: string;
  author: string;
  publishedAt: string;
  sentiment: 'positive' | 'neutral' | 'negative';
  priority?: 'critical' | 'high' | 'medium' | 'low';
  priorityReason?: string;
  aiClassification?: 'GENUINE' | 'POTENTIALLY_FAKE' | 'SPAM';
  aiConfidence?: number;
  aiReason?: string;
  userClassification?: 'GENUINE' | 'POTENTIALLY_FAKE' | 'SPAM' | 'UNSET';
  userClassificationReason?: string;
  location?: {
    city?: string;
    state?: string;
    country?: string;
  };
  brand?: {
    name: string;
  };
  hashtags?: string[];
}

interface ResponseRecord {
  _id: string;
  mention: any;
  content: string;
  status: 'DRAFT' | 'APPROVED' | 'SENT' | 'FAILED';
  createdAt: string;
  error?: string;
}

const IntelligenceModule: React.FC = () => {
  const [brands, setBrands] = useState<Brand[]>([]);
  const [selectedBrandId, setSelectedBrandId] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'comparison' | 'topics' | 'hashtags' | 'priority' | 'spam' | 'replies'>('comparison');

  // Toast Notification
  const [toast, setToast] = useState<{ success: boolean; message: string } | null>(null);

  const showToast = (success: boolean, message: string) => {
    setToast({ success, message });
    setTimeout(() => setToast(null), 4000);
  };

  // Location Comparison State
  const [compType, setCompType] = useState<'city' | 'state'>('city');
  const [locA, setLocA] = useState('Delhi');
  const [locB, setLocB] = useState('Patna');
  const [compData, setCompData] = useState<any>(null);
  const [compLoading, setCompLoading] = useState(false);
  const [compError, setCompError] = useState<string | null>(null);

  // Trending Hashtags State
  const [hashtags, setHashtags] = useState<any[]>([]);
  const [hashtagsLoading, setHashtagsLoading] = useState(false);

  // Trending Topics State
  const [topics, setTopics] = useState<any[]>([]);
  const [topicsLoading, setTopicsLoading] = useState(false);
  const [selectedTopicMentions, setSelectedTopicMentions] = useState<Mention[] | null>(null);
  const [selectedTopicName, setSelectedTopicName] = useState<string | null>(null);

  // Priority Mentions State
  const [priorityMentions, setPriorityMentions] = useState<Mention[]>([]);
  const [priorityFilter, setPriorityFilter] = useState<string>('');
  const [priorityLoading, setPriorityLoading] = useState(false);

  // Spam / Fake Mentions State
  const [spamMentions, setSpamMentions] = useState<Mention[]>([]);
  const [spamFilter, setSpamFilter] = useState<string>('');
  const [spamLoading, setSpamLoading] = useState(false);

  // Reply Generator & Response Management State
  const [selectedMentionForReply, setSelectedMentionForReply] = useState<Mention | null>(null);
  const [replyLanguage, setReplyLanguage] = useState<string>('English');
  const [replyTone, setReplyTone] = useState<string>('professional');
  const [generatedReplyText, setGeneratedReplyText] = useState<string>('');
  const [generatingReply, setGeneratingReply] = useState(false);
  const [confirmSendOpen, setConfirmSendOpen] = useState(false);
  const [responsesList, setResponsesList] = useState<ResponseRecord[]>([]);

  // Load brands on mount
  useEffect(() => {
    const fetchBrands = async () => {
      try {
        const res = await api.get('/brands');
        if (res.data.success && res.data.data.length > 0) {
          setBrands(res.data.data);
          setSelectedBrandId(res.data.data[0]._id);
        }
      } catch (err) {
        console.error('Failed to load brands:', err);
      }
    };
    fetchBrands();
  }, []);

  // Fetch Location Comparison
  const fetchComparison = async () => {
    if (!selectedBrandId || !locA || !locB) return;
    setCompLoading(true);
    setCompError(null);
    try {
      const res = await api.get(`/analytics/location-comparison?brandId=${selectedBrandId}&type=${compType}&locA=${encodeURIComponent(locA)}&locB=${encodeURIComponent(locB)}`);
      if (res.data.success) {
        setCompData(res.data.data);
      }
    } catch (err: any) {
      console.error('Comparison fetch failed:', err);
      setCompError('Unable to load insights. Please try again.');
    } finally {
      setCompLoading(false);
    }
  };

  // Fetch Hashtags
  const fetchHashtags = async () => {
    if (!selectedBrandId) return;
    setHashtagsLoading(true);
    try {
      const res = await api.get(`/analytics/trending-hashtags?brandId=${selectedBrandId}`);
      if (res.data.success) {
        setHashtags(res.data.data);
      }
    } catch (err) {
      console.error('Hashtags fetch failed:', err);
    } finally {
      setHashtagsLoading(false);
    }
  };

  // Fetch Topics
  const fetchTopics = async () => {
    if (!selectedBrandId) return;
    setTopicsLoading(true);
    try {
      const res = await api.get(`/analytics/trending-topics?brandId=${selectedBrandId}`);
      if (res.data.success) {
        setTopics(res.data.data);
      }
    } catch (err) {
      console.error('Topics fetch failed:', err);
    } finally {
      setTopicsLoading(false);
    }
  };

  // Fetch Topic Related Mentions
  const handleTopicClick = async (topicName: string) => {
    if (!selectedBrandId) return;
    setSelectedTopicName(topicName);
    try {
      const res = await api.get(`/mentions/brand/${selectedBrandId}?limit=10`);
      if (res.data.success) {
        const filtered = (res.data.data || []).filter((m: any) => 
          (m.summary && m.summary.toLowerCase().includes(topicName.toLowerCase())) ||
          (m.content && m.content.toLowerCase().includes(topicName.toLowerCase())) ||
          (m.aiAnalysis?.keyThemes && m.aiAnalysis.keyThemes.some((kt: string) => kt.toLowerCase().includes(topicName.toLowerCase())))
        );
        setSelectedTopicMentions(filtered.length > 0 ? filtered : (res.data.data || []).slice(0, 3));
      }
    } catch (err) {
      console.error('Topic mention fetch failed:', err);
    }
  };

  // Fetch Priority Mentions
  const fetchPriorityMentions = async () => {
    if (!selectedBrandId) return;
    setPriorityLoading(true);
    try {
      let query = `/mentions/priority?brandId=${selectedBrandId}`;
      if (priorityFilter) query += `&priority=${priorityFilter}`;
      const res = await api.get(query);
      if (res.data.success) {
        setPriorityMentions(res.data.data);
      }
    } catch (err) {
      console.error('Priority mentions fetch failed:', err);
    } finally {
      setPriorityLoading(false);
    }
  };

  // Fetch Spam / Fake Mentions
  const fetchSpamMentions = async () => {
    if (!selectedBrandId) return;
    setSpamLoading(true);
    try {
      let query = `/mentions/spam-fake?brandId=${selectedBrandId}`;
      if (spamFilter) query += `&classification=${spamFilter}`;
      const res = await api.get(query);
      if (res.data.success) {
        setSpamMentions(res.data.data);
      }
    } catch (err) {
      console.error('Spam mentions fetch failed:', err);
    } finally {
      setSpamLoading(false);
    }
  };

  // Fetch Responses List
  const fetchResponses = async () => {
    if (!selectedBrandId) return;
    try {
      const res = await api.get(`/responses?brandId=${selectedBrandId}`);
      if (res.data.success) {
        setResponsesList(res.data.data);
      }
    } catch (err) {
      console.error('Responses fetch failed:', err);
    }
  };

  // Tab switch effect
  useEffect(() => {
    if (!selectedBrandId) return;
    if (activeTab === 'comparison') fetchComparison();
    if (activeTab === 'hashtags') fetchHashtags();
    if (activeTab === 'topics') fetchTopics();
    if (activeTab === 'priority') fetchPriorityMentions();
    if (activeTab === 'spam') fetchSpamMentions();
    if (activeTab === 'replies') fetchResponses();
  }, [selectedBrandId, activeTab, priorityFilter, spamFilter]);

  // Handle Manual Classification Update
  const handleUpdateClassification = async (mentionId: string, userClassification: string) => {
    try {
      const res = await api.post(`/mentions/${mentionId}/classification`, {
        userClassification,
        userClassificationReason: `Manually reviewed and marked as ${userClassification} by brand administrator.`
      });
      if (res.data.success) {
        showToast(true, `Classification updated to ${userClassification}!`);
        fetchSpamMentions();
        fetchPriorityMentions();
      }
    } catch (err) {
      console.error('Classification update failed:', err);
      showToast(false, 'Failed to update classification.');
    }
  };

  // Handle Generate Reply
  const handleGenerateReply = async (mention: Mention, selectedLang = replyLanguage, selectedT = replyTone) => {
    setSelectedMentionForReply(mention);
    setGeneratingReply(true);
    try {
      const res = await api.post(`/mentions/${mention._id}/generate-reply`, { 
        tone: selectedT,
        language: selectedLang 
      });
      if (res.data.success) {
        setGeneratedReplyText(res.data.data.reply);
      }
    } catch (err) {
      console.error('Generate reply failed:', err);
      showToast(false, 'Failed to generate AI reply.');
    } finally {
      setGeneratingReply(false);
    }
  };

  // Handle Save / Dispatch Reply
  const handleSendReply = async (status: 'DRAFT' | 'APPROVED' | 'SENT') => {
    if (!selectedMentionForReply || !generatedReplyText) return;
    try {
      const res = await api.post(`/mentions/${selectedMentionForReply._id}/send-reply`, {
        content: generatedReplyText,
        status,
      });
      if (res.data.success) {
        if (status === 'SENT' && res.data.data.status === 'FAILED') {
          showToast(false, 'Platform integration is not configured. The reply has been saved as a draft and can be copied.');
        } else {
          showToast(true, res.data.message);
        }
        setConfirmSendOpen(false);
        setSelectedMentionForReply(null);
        setGeneratedReplyText('');
        fetchResponses();
      }
    } catch (err: any) {
      console.error('Send reply failed:', err);
      showToast(false, err.response?.data?.message || 'Failed to dispatch reply.');
    }
  };

  // Handle Copy text
  const handleCopyText = (text: string) => {
    navigator.clipboard.writeText(text);
    showToast(true, 'Reply text copied to clipboard!');
  };

  // Handle Retry Response
  const handleRetryResponse = async (responseId: string) => {
    try {
      const res = await api.post(`/responses/${responseId}/retry`);
      showToast(false, res.data.message);
      fetchResponses();
    } catch (err: any) {
      showToast(false, err.response?.data?.message || 'Platform integration not configured.');
    }
  };

  // Render Bar Visualization for Comparison
  const renderComparisonBar = (valA: number, valB: number, label: string) => {
    const total = valA + valB;
    const pctA = total > 0 ? Math.round((valA / total) * 100) : 50;
    const pctB = total > 0 ? 100 - pctA : 50;

    return (
      <div className="space-y-1">
        <div className="flex justify-between text-xxs font-bold text-[#171A2B]">
          <span>{locA}: {valA} ({pctA}%)</span>
          <span className="uppercase text-[#687087]">{label}</span>
          <span>{locB}: {valB} ({pctB}%)</span>
        </div>
        <div className="h-2.5 w-full bg-[#F1F3F9] rounded-full overflow-hidden flex border border-[#E8EAF2]">
          <div style={{ width: `${pctA}%` }} className="bg-[#6D4AFF] h-full transition-all duration-500" title={`${locA}: ${valA}`} />
          <div style={{ width: `${pctB}%` }} className="bg-[#4785F5] h-full transition-all duration-500" title={`${locB}: ${valB}`} />
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6 text-[#171A2B] font-sans">
      
      {/* Toast Notification */}
      {toast && (
        <div className={`fixed bottom-6 right-6 z-[99999] flex items-center gap-3 px-5 py-3.5 rounded-2xl shadow-lg border transition-all ${
          toast.success 
            ? 'bg-[#E8F8F0] border-[#16A36A]/30 text-[#16A36A]' 
            : 'bg-[#FFF8EB] border-[#F4A62A]/30 text-[#C87D0A]'
        }`}>
          <CheckCircle className="h-5 w-5" />
          <span className="text-xs font-semibold">{toast.message}</span>
        </div>
      )}

      {/* Header Bar */}
      <div className="glass-panel p-6 flex flex-col md:flex-row justify-between items-center gap-4">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-xl bg-[#F1EDFF] border border-[#6D4AFF]/15 flex items-center justify-center">
            <Sparkles className="h-4.5 w-4.5 text-[#6D4AFF]" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-[#171A2B]">Brand Intelligence Suite</h2>
            <p className="text-xxs text-[#687087] font-semibold">City/State Comparisons · Priority Ratings · Spam Detection · AI Reply Dispatch</p>
          </div>
        </div>

        {/* Brand Selector */}
        <div className="flex items-center gap-2">
          <Building className="h-4 w-4 text-[#6D4AFF]" />
          <select
            value={selectedBrandId}
            onChange={(e) => setSelectedBrandId(e.target.value)}
            className="px-3 py-2 rounded-xl bg-white border border-[#E8EAF2] text-xs font-bold text-[#171A2B] outline-none cursor-pointer focus:border-[#6D4AFF]"
          >
            {brands.map((b) => (
              <option key={b._id} value={b._id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="flex items-center gap-2 border-b border-[#E8EAF2] pb-3 overflow-x-auto">
        <button
          onClick={() => setActiveTab('comparison')}
          className={`px-4 py-2 rounded-xl text-xs font-extrabold transition-all flex items-center gap-2 cursor-pointer ${
            activeTab === 'comparison' ? 'bg-[#6D4AFF] text-white shadow-sm' : 'text-[#687087] hover:text-[#171A2B] bg-white border border-[#E8EAF2]'
          }`}
        >
          <MapPin className="h-3.5 w-3.5" />
          Location Comparison
        </button>
        <button
          onClick={() => setActiveTab('topics')}
          className={`px-4 py-2 rounded-xl text-xs font-extrabold transition-all flex items-center gap-2 cursor-pointer ${
            activeTab === 'topics' ? 'bg-[#6D4AFF] text-white shadow-sm' : 'text-[#687087] hover:text-[#171A2B] bg-white border border-[#E8EAF2]'
          }`}
        >
          <TrendingUp className="h-3.5 w-3.5" />
          Trending Topics
        </button>
        <button
          onClick={() => setActiveTab('hashtags')}
          className={`px-4 py-2 rounded-xl text-xs font-extrabold transition-all flex items-center gap-2 cursor-pointer ${
            activeTab === 'hashtags' ? 'bg-[#6D4AFF] text-white shadow-sm' : 'text-[#687087] hover:text-[#171A2B] bg-white border border-[#E8EAF2]'
          }`}
        >
          <Hash className="h-3.5 w-3.5" />
          Hashtag Trends
        </button>
        <button
          onClick={() => setActiveTab('priority')}
          className={`px-4 py-2 rounded-xl text-xs font-extrabold transition-all flex items-center gap-2 cursor-pointer ${
            activeTab === 'priority' ? 'bg-[#6D4AFF] text-white shadow-sm' : 'text-[#687087] hover:text-[#171A2B] bg-white border border-[#E8EAF2]'
          }`}
        >
          <ShieldAlert className="h-3.5 w-3.5" />
          Priority System
        </button>
        <button
          onClick={() => setActiveTab('spam')}
          className={`px-4 py-2 rounded-xl text-xs font-extrabold transition-all flex items-center gap-2 cursor-pointer ${
            activeTab === 'spam' ? 'bg-[#6D4AFF] text-white shadow-sm' : 'text-[#687087] hover:text-[#171A2B] bg-white border border-[#E8EAF2]'
          }`}
        >
          <AlertTriangle className="h-3.5 w-3.5" />
          Spam / Fake Detection
        </button>
        <button
          onClick={() => setActiveTab('replies')}
          className={`px-4 py-2 rounded-xl text-xs font-extrabold transition-all flex items-center gap-2 cursor-pointer ${
            activeTab === 'replies' ? 'bg-[#6D4AFF] text-white shadow-sm' : 'text-[#687087] hover:text-[#171A2B] bg-white border border-[#E8EAF2]'
          }`}
        >
          <MessageSquare className="h-3.5 w-3.5" />
          Reply Management
        </button>
      </div>

      {/* 1. LOCATION COMPARISON TAB */}
      {activeTab === 'comparison' && (
        <div className="space-y-6">
          <div className="glass-panel p-6 space-y-4">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-2 bg-[#F8F9FC] p-1 rounded-xl border border-[#E8EAF2]">
                <button
                  onClick={() => { setCompType('city'); setLocA('Delhi'); setLocB('Patna'); }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${compType === 'city' ? 'bg-[#6D4AFF] text-white' : 'text-[#687087]'}`}
                >
                  City vs City
                </button>
                <button
                  onClick={() => { setCompType('state'); setLocA('Bihar'); setLocB('Maharashtra'); }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${compType === 'state' ? 'bg-[#6D4AFF] text-white' : 'text-[#687087]'}`}
                >
                  State vs State
                </button>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={locA}
                  onChange={(e) => setLocA(e.target.value)}
                  placeholder={compType === 'city' ? 'City A (e.g. Delhi)' : 'State A (e.g. Bihar)'}
                  className="px-3 py-2 rounded-xl bg-white border border-[#E8EAF2] text-xs font-bold text-[#171A2B] outline-none w-36 focus:border-[#6D4AFF]"
                />
                <span className="text-xs font-black text-[#6D4AFF]">VS</span>
                <input
                  type="text"
                  value={locB}
                  onChange={(e) => setLocB(e.target.value)}
                  placeholder={compType === 'city' ? 'City B (e.g. Patna)' : 'State B (e.g. Maharashtra)'}
                  className="px-3 py-2 rounded-xl bg-white border border-[#E8EAF2] text-xs font-bold text-[#171A2B] outline-none w-36 focus:border-[#6D4AFF]"
                />
              </div>

              <button
                onClick={fetchComparison}
                disabled={compLoading}
                className="px-4 py-2 rounded-xl bg-[#6D4AFF] hover:bg-[#5835EB] text-white font-bold text-xs transition-all cursor-pointer"
              >
                {compLoading ? 'Comparing...' : 'Run Comparison'}
              </button>
            </div>
          </div>

          {compLoading ? (
            <div className="py-12 text-center text-xs text-[#687087] font-bold">Loading comparison data...</div>
          ) : compError ? (
            <div className="glass-panel p-6 border-[#EF476F]/25 text-center text-xs text-[#EF476F] font-bold flex flex-col items-center gap-2">
              <AlertCircle className="h-6 w-6 text-[#EF476F]" />
              <span>{compError}</span>
            </div>
          ) : compData?.locA && compData?.locB && (compData.locA.totalMentions > 0 || compData.locB.totalMentions > 0) ? (
            <div className="space-y-6">
              
              {compData.summary && (
                <div className="glass-panel p-4 bg-[#F1EDFF] border-[#6D4AFF]/20 rounded-xl flex items-center gap-3">
                  <Sparkles className="h-5 w-5 text-[#6D4AFF] shrink-0" />
                  <p className="text-xs text-[#171A2B] font-semibold">{compData.summary}</p>
                </div>
              )}

              <div className="glass-panel p-6 space-y-4">
                <h4 className="text-xs font-extrabold text-[#171A2B] uppercase tracking-wider flex items-center justify-between">
                  <span>Visual Comparison Graph</span>
                  <div className="flex items-center gap-4 text-xxs font-bold">
                    <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-[#6D4AFF]" /> {locA}</span>
                    <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-[#4785F5]" /> {locB}</span>
                  </div>
                </h4>

                <div className="space-y-3 pt-2">
                  {renderComparisonBar(compData.locA.totalMentions, compData.locB.totalMentions, 'Total Volume')}
                  {renderComparisonBar(compData.locA.positiveMentions, compData.locB.positiveMentions, 'Positive Volume')}
                  {renderComparisonBar(compData.locA.negativeMentions, compData.locB.negativeMentions, 'Negative Volume')}
                  {renderComparisonBar(compData.locA.spamFakeCount, compData.locB.spamFakeCount, 'Spam / Fake Volume')}
                </div>
              </div>

              {/* Detailed Location Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                
                {/* Location A Card */}
                <div className="glass-panel p-6 border-l-4 border-l-[#6D4AFF] space-y-4">
                  <div className="flex justify-between items-center pb-2 border-b border-[#E8EAF2]">
                    <h3 className="text-base font-black text-[#171A2B] flex items-center gap-2">
                      <MapPin className="h-4.5 w-4.5 text-[#6D4AFF]" />
                      {compData.locA.location}
                    </h3>
                    <span className="text-xxs font-black uppercase px-2 py-0.5 rounded bg-[#F1EDFF] text-[#6D4AFF] border border-[#6D4AFF]/15">
                      Total: {compData.locA.totalMentions}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="bg-[#E8F8F0] p-2.5 rounded-lg border border-[#16A36A]/20">
                      <span className="text-[10px] text-[#687087] font-bold uppercase block">Positive</span>
                      <strong className="text-[#16A36A] text-sm">{compData.locA.positiveMentions}</strong>
                    </div>
                    <div className="bg-[#F8F9FC] p-2.5 rounded-lg border border-[#E8EAF2]">
                      <span className="text-[10px] text-[#687087] font-bold uppercase block">Neutral</span>
                      <strong className="text-[#171A2B] text-sm">{compData.locA.neutralMentions}</strong>
                    </div>
                    <div className="bg-[#FFF0F3] p-2.5 rounded-lg border border-[#EF476F]/20">
                      <span className="text-[10px] text-[#687087] font-bold uppercase block">Negative</span>
                      <strong className="text-[#EF476F] text-sm">{compData.locA.negativeMentions}</strong>
                    </div>
                  </div>

                  <div className="space-y-2 text-xs text-[#4B5565] bg-[#F8F9FC] p-3 rounded-lg border border-[#E8EAF2]">
                    <p><strong className="text-[#171A2B]">Avg Sentiment Score:</strong> <span className={compData.locA.sentimentScore >= 0 ? 'text-[#16A36A] font-bold' : 'text-[#EF476F] font-bold'}>{compData.locA.sentimentScore ?? 'N/A'}</span></p>
                    <p><strong className="text-[#171A2B]">Critical Priority:</strong> {compData.locA.criticalCount ?? 'N/A'}</p>
                    <p><strong className="text-[#171A2B]">High Priority:</strong> {compData.locA.highCount ?? 'N/A'}</p>
                    <p><strong className="text-[#171A2B]">Medium Priority:</strong> {compData.locA.mediumCount ?? 'N/A'}</p>
                    <p><strong className="text-[#171A2B]">Low Priority:</strong> {compData.locA.lowCount ?? 'N/A'}</p>
                    <p><strong className="text-[#171A2B]">Spam Mentions:</strong> {compData.locA.spamCount ?? 'N/A'}</p>
                    <p><strong className="text-[#171A2B]">Potentially Fake:</strong> {compData.locA.potentiallyFakeCount ?? 'N/A'}</p>
                  </div>
                </div>

                {/* Location B Card */}
                <div className="glass-panel p-6 border-l-4 border-l-[#4785F5] space-y-4">
                  <div className="flex justify-between items-center pb-2 border-b border-[#E8EAF2]">
                    <h3 className="text-base font-black text-[#171A2B] flex items-center gap-2">
                      <MapPin className="h-4.5 w-4.5 text-[#4785F5]" />
                      {compData.locB.location}
                    </h3>
                    <span className="text-xxs font-black uppercase px-2 py-0.5 rounded bg-[#EAF2FF] text-[#4785F5] border border-[#4785F5]/20">
                      Total: {compData.locB.totalMentions}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="bg-[#E8F8F0] p-2.5 rounded-lg border border-[#16A36A]/20">
                      <span className="text-[10px] text-[#687087] font-bold uppercase block">Positive</span>
                      <strong className="text-[#16A36A] text-sm">{compData.locB.positiveMentions}</strong>
                    </div>
                    <div className="bg-[#F8F9FC] p-2.5 rounded-lg border border-[#E8EAF2]">
                      <span className="text-[10px] text-[#687087] font-bold uppercase block">Neutral</span>
                      <strong className="text-[#171A2B] text-sm">{compData.locB.neutralMentions}</strong>
                    </div>
                    <div className="bg-[#FFF0F3] p-2.5 rounded-lg border border-[#EF476F]/20">
                      <span className="text-[10px] text-[#687087] font-bold uppercase block">Negative</span>
                      <strong className="text-[#EF476F] text-sm">{compData.locB.negativeMentions}</strong>
                    </div>
                  </div>

                  <div className="space-y-2 text-xs text-[#4B5565] bg-[#F8F9FC] p-3 rounded-lg border border-[#E8EAF2]">
                    <p><strong className="text-[#171A2B]">Avg Sentiment Score:</strong> <span className={compData.locB.sentimentScore >= 0 ? 'text-[#16A36A] font-bold' : 'text-[#EF476F] font-bold'}>{compData.locB.sentimentScore ?? 'N/A'}</span></p>
                    <p><strong className="text-[#171A2B]">Critical Priority:</strong> {compData.locB.criticalCount ?? 'N/A'}</p>
                    <p><strong className="text-[#171A2B]">High Priority:</strong> {compData.locB.highCount ?? 'N/A'}</p>
                    <p><strong className="text-[#171A2B]">Medium Priority:</strong> {compData.locB.mediumCount ?? 'N/A'}</p>
                    <p><strong className="text-[#171A2B]">Low Priority:</strong> {compData.locB.lowCount ?? 'N/A'}</p>
                    <p><strong className="text-[#171A2B]">Spam Mentions:</strong> {compData.locB.spamCount ?? 'N/A'}</p>
                    <p><strong className="text-[#171A2B]">Potentially Fake:</strong> {compData.locB.potentiallyFakeCount ?? 'N/A'}</p>
                  </div>
                </div>

              </div>
            </div>
          ) : (
            <div className="text-center py-12 glass-panel text-[#687087] text-xs font-bold">
              No comparison data available for the selected locations.
            </div>
          )}
        </div>
      )}

      {/* 4. TRENDING HASHTAGS TAB */}
      {activeTab === 'hashtags' && (
        <div className="glass-panel p-6 space-y-4">
          <h3 className="text-sm font-extrabold text-[#171A2B] flex items-center gap-2">
            <Hash className="h-4.5 w-4.5 text-[#6D4AFF]" />
            Trending Hashtags (Extracted Content Signals)
          </h3>

          {hashtagsLoading ? (
            <div className="py-8 text-center text-xs text-[#687087] font-bold">Loading hashtag insights...</div>
          ) : hashtags.length === 0 ? (
            <p className="text-xs text-[#687087] italic text-center py-8">No data available yet.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {hashtags.map((item, idx) => (
                <div key={idx} className="glass-panel p-4 bg-[#F8F9FC] space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-black text-[#6D4AFF]">{item.hashtag}</span>
                    <span className="text-xxs font-extrabold uppercase px-2 py-0.5 rounded bg-[#E8F8F0] text-[#16A36A] border border-[#16A36A]/20">
                      {item.trendDirection}
                    </span>
                  </div>
                  <div className="space-y-1 text-xs text-[#4B5565]">
                    <p><strong className="text-[#171A2B]">Mention Count:</strong> {item.count ?? 'N/A'}</p>
                    <p><strong className="text-[#171A2B]">Top Location:</strong> {item.topLocation ?? 'N/A'}</p>
                    <p><strong className="text-[#171A2B]">Sentiment:</strong> {item.sentiment ?? 'N/A'}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 5. TRENDING TOPICS TAB */}
      {activeTab === 'topics' && (
        <div className="space-y-6">
          <div className="glass-panel p-6 space-y-4">
            <h3 className="text-sm font-extrabold text-[#171A2B] flex items-center gap-2">
              <TrendingUp className="h-4.5 w-4.5 text-[#6D4AFF]" />
              Trending Topics (Gemini Semantic Analysis + Aggregation)
            </h3>

            {topicsLoading ? (
              <div className="py-8 text-center text-xs text-[#687087] font-bold">Loading topic insights...</div>
            ) : topics.length === 0 ? (
              <p className="text-xs text-[#687087] italic text-center py-8">No data available yet.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {topics.map((t, idx) => (
                  <div 
                    key={idx} 
                    onClick={() => handleTopicClick(t.topic)}
                    className="glass-panel p-4 bg-[#F8F9FC] space-y-3 cursor-pointer hover:border-[#6D4AFF]/40 transition-all"
                  >
                    <div className="flex justify-between items-start gap-2">
                      <h4 className="text-xs font-bold text-[#171A2B]">{t.topic}</h4>
                      <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded border ${
                        t.priority === 'critical' ? 'bg-[#FFF0F3] text-[#EF476F] border-[#EF476F]/25' : 'bg-white text-[#687087] border-[#E8EAF2]'
                      }`}>
                        {t.priority} Priority
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-[10px] text-[#687087] text-center">
                      <div className="bg-white p-2 rounded border border-[#E8EAF2]">
                        <span className="block text-[8px] font-bold uppercase">Mentions</span>
                        <strong className="text-[#6D4AFF] text-xs">{t.count ?? 'N/A'}</strong>
                      </div>
                      <div className="bg-white p-2 rounded border border-[#E8EAF2]">
                        <span className="block text-[8px] font-bold uppercase">Sentiment</span>
                        <strong className="uppercase text-[#171A2B] text-xs">{t.sentiment ?? 'N/A'}</strong>
                      </div>
                      <div className="bg-white p-2 rounded border border-[#E8EAF2]">
                        <span className="block text-[8px] font-bold uppercase">Location</span>
                        <strong className="text-[#171A2B] text-xs truncate block">{t.location ?? 'N/A'}</strong>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {selectedTopicName && selectedTopicMentions && (
            <div className="glass-panel p-6 border-[#6D4AFF]/30 space-y-4">
              <div className="flex justify-between items-center pb-2 border-b border-[#E8EAF2]">
                <h4 className="text-xs font-extrabold text-[#171A2B]">
                  Related Mentions for Topic: <span className="text-[#6D4AFF] font-bold">"{selectedTopicName}"</span>
                </h4>
                <button onClick={() => setSelectedTopicName(null)} className="text-[#687087] hover:text-[#171A2B] cursor-pointer">
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-3">
                {selectedTopicMentions.map((m) => (
                  <div key={m._id} className="p-3 rounded-lg bg-[#F8F9FC] border border-[#E8EAF2] text-xs space-y-1">
                    <div className="flex justify-between text-xxs text-[#687087]">
                      <span>{m.author} ({m.source})</span>
                      <span>{new Date(m.publishedAt).toLocaleDateString()}</span>
                    </div>
                    <p className="text-[#171A2B] font-medium">{m.content}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 6. PRIORITY SYSTEM TAB */}
      {activeTab === 'priority' && (
        <div className="space-y-6">
          <div className="glass-panel p-4 flex items-center gap-3">
            <span className="text-xs font-bold text-[#171A2B]">Filter Priority:</span>
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="px-3 py-1.5 rounded-lg bg-white border border-[#E8EAF2] text-xs font-bold text-[#171A2B] outline-none"
            >
              <option value="">All Priorities (Sorted Critical ↓ Low)</option>
              <option value="critical">Critical Only</option>
              <option value="high">High Only</option>
              <option value="medium">Medium Only</option>
              <option value="low">Low Only</option>
            </select>
          </div>

          <div className="space-y-4">
            {priorityLoading ? (
              <div className="py-8 text-center text-xs text-[#687087] font-bold">Loading priority mentions...</div>
            ) : priorityMentions.length === 0 ? (
              <p className="text-xs text-[#687087] italic text-center py-8">No data available yet.</p>
            ) : (
              priorityMentions.map((m) => (
                <div key={m._id} className={`glass-panel p-5 border space-y-3 ${
                  m.priority === 'critical' ? 'border-l-4 border-l-[#EF476F]' :
                  m.priority === 'high' ? 'border-l-4 border-l-[#F4A62A]' :
                  ''
                }`}>
                  <div className="flex justify-between items-center">
                    <div className="flex items-center gap-2">
                      <span className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded border ${
                        m.priority === 'critical' 
                          ? 'bg-[#FFF0F3] text-[#EF476F] border-[#EF476F]/20' 
                          : m.priority === 'high'
                          ? 'bg-[#FFF8EB] text-[#C87D0A] border-[#F4A62A]/25'
                          : 'bg-[#E8F8F0] text-[#16A36A] border-[#16A36A]/20'
                      }`}>
                        {m.priority} Priority
                      </span>
                      <span className="text-xxs font-bold text-[#687087]">
                        Brand: {m.brand?.name || 'Main Brand'}
                      </span>
                    </div>
                    <span className="text-xxs text-[#687087]">{new Date(m.publishedAt).toLocaleString()}</span>
                  </div>

                  <p className="text-xs text-[#171A2B] font-bold leading-relaxed">{m.content}</p>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xxs text-[#4B5565] bg-[#F8F9FC] p-3 rounded-lg border border-[#E8EAF2]">
                    <p><strong className="text-[#171A2B]">Platform:</strong> {m.source || 'N/A'}</p>
                    <p><strong className="text-[#171A2B]">Author:</strong> {m.author || 'N/A'}</p>
                    <p><strong className="text-[#171A2B]">City:</strong> {m.location?.city || 'N/A'}</p>
                    <p><strong className="text-[#171A2B]">State:</strong> {m.location?.state || 'N/A'}</p>
                    <p><strong className="text-[#171A2B]">Sentiment:</strong> <span className="uppercase">{m.sentiment || 'N/A'}</span></p>
                    <p><strong className="text-[#171A2B]">AI Classification:</strong> {m.aiClassification || 'GENUINE'}</p>
                    <p><strong className="text-[#171A2B]">Confidence:</strong> {m.aiConfidence ? `${(m.aiConfidence * 100).toFixed(0)}%` : 'N/A'}</p>
                  </div>

                  {m.priorityReason && (
                    <div className="p-2.5 rounded bg-[#F8F9FC] text-xxs text-[#687087] border border-[#E8EAF2] italic">
                      <strong className="text-[#171A2B]">Priority Reason:</strong> {m.priorityReason}
                    </div>
                  )}

                  <div className="flex justify-end">
                    <button
                      onClick={() => handleGenerateReply(m)}
                      className="px-3.5 py-1.5 rounded-xl bg-[#6D4AFF] hover:bg-[#5835EB] text-white font-bold text-xs transition-all flex items-center gap-1.5 cursor-pointer"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Generate AI Reply
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* 7. SPAM / FAKE DETAILS TAB */}
      {activeTab === 'spam' && (
        <div className="space-y-6">
          <div className="glass-panel p-4 flex items-center gap-3">
            <span className="text-xs font-bold text-[#171A2B]">Filter Classification:</span>
            <select
              value={spamFilter}
              onChange={(e) => setSpamFilter(e.target.value)}
              className="px-3 py-1.5 rounded-lg bg-white border border-[#E8EAF2] text-xs font-bold text-[#171A2B] outline-none"
            >
              <option value="">All Spam &amp; Potentially Fake</option>
              <option value="SPAM">Spam Only</option>
              <option value="POTENTIALLY_FAKE">Potentially Fake Only</option>
              <option value="GENUINE">Genuine Only</option>
            </select>
          </div>

          <div className="space-y-4">
            {spamLoading ? (
              <div className="py-8 text-center text-xs text-[#687087] font-bold">Loading spam / fake mentions...</div>
            ) : spamMentions.length === 0 ? (
              <p className="text-xs text-[#687087] italic text-center py-8">No data available yet.</p>
            ) : (
              spamMentions.map((m) => (
                <div key={m._id} className="glass-panel p-5 space-y-3">
                  <div className="flex justify-between items-center">
                    <div className="flex items-center gap-2">
                      <span className="text-xxs font-black uppercase px-2 py-0.5 rounded bg-[#FFF0F3] text-[#EF476F] border border-[#EF476F]/20">
                        AI: {m.aiClassification || 'GENUINE'} ({( (m.aiConfidence || 0.9) * 100 ).toFixed(0)}%)
                      </span>
                      {m.userClassification && m.userClassification !== 'UNSET' && (
                        <span className="text-xxs font-black uppercase px-2 py-0.5 rounded bg-[#F1EDFF] text-[#6D4AFF] border border-[#6D4AFF]/20">
                          Manual Override: {m.userClassification}
                        </span>
                      )}
                    </div>
                    <span className="text-xxs text-[#687087]">{new Date(m.publishedAt).toLocaleString()}</span>
                  </div>

                  <p className="text-xs text-[#171A2B] font-bold leading-relaxed">{m.content}</p>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xxs text-[#4B5565] bg-[#F8F9FC] p-3 rounded-lg border border-[#E8EAF2]">
                    <p><strong className="text-[#171A2B]">Platform:</strong> {m.source || 'N/A'}</p>
                    <p><strong className="text-[#171A2B]">Author:</strong> {m.author || 'N/A'}</p>
                    <p><strong className="text-[#171A2B]">Location:</strong> {m.location?.city ? `${m.location.city}, ${m.location.state}` : 'N/A'}</p>
                    <p><strong className="text-[#171A2B]">Priority:</strong> <span className="uppercase">{m.priority || 'N/A'}</span></p>
                  </div>

                  <p className="text-xxs text-[#687087] italic bg-[#F8F9FC] p-2.5 rounded border border-[#E8EAF2]">
                    <strong className="text-[#171A2B]">AI Reason:</strong> {m.aiReason || 'Analyzed by BrandPulse AI'}
                  </p>

                  <div className="pt-2 border-t border-[#E8EAF2] flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xxs text-[#687087] font-bold uppercase">Manual Override Actions:</span>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleUpdateClassification(m._id, 'GENUINE')}
                        className="px-3 py-1 rounded bg-[#E8F8F0] hover:bg-[#D5F3E4] text-[#16A36A] border border-[#16A36A]/25 text-xxs font-bold transition-all cursor-pointer"
                      >
                        Mark Genuine
                      </button>
                      <button
                        onClick={() => handleUpdateClassification(m._id, 'POTENTIALLY_FAKE')}
                        className="px-3 py-1 rounded bg-[#FFF8EB] hover:bg-[#FEECC8] text-[#C87D0A] border border-[#F4A62A]/25 text-xxs font-bold transition-all cursor-pointer"
                      >
                        Mark Fake
                      </button>
                      <button
                        onClick={() => handleUpdateClassification(m._id, 'SPAM')}
                        className="px-3 py-1 rounded bg-[#FFF0F3] hover:bg-[#FFE3EA] text-[#EF476F] border border-[#EF476F]/25 text-xxs font-bold transition-all cursor-pointer"
                      >
                        Mark Spam
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* 8. REPLY GENERATOR & DISPATCH TAB */}
      {activeTab === 'replies' && (
        <div className="space-y-6">
          
          {selectedMentionForReply && (
            <div className="glass-panel p-6 border-[#6D4AFF]/25 space-y-4">
              <div className="flex justify-between items-center pb-2 border-b border-[#E8EAF2]">
                <h3 className="text-sm font-extrabold text-[#171A2B] flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#6D4AFF]" />
                  AI Response Panel &amp; Reply Editor
                </h3>
                <button onClick={() => setSelectedMentionForReply(null)} className="text-[#687087] hover:text-[#171A2B] cursor-pointer">
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="p-3 rounded bg-[#F8F9FC] text-xs text-[#171A2B] border border-[#E8EAF2]">
                <strong>Original Mention:</strong> "{selectedMentionForReply.content}"
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-[#171A2B]">Language:</span>
                  <select
                    value={replyLanguage}
                    onChange={(e) => {
                      setReplyLanguage(e.target.value);
                      handleGenerateReply(selectedMentionForReply, e.target.value, replyTone);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-white border border-[#E8EAF2] text-xs font-bold text-[#171A2B] outline-none"
                  >
                    <option value="English">English</option>
                    <option value="Hindi">Hindi</option>
                    <option value="Hinglish">Hinglish</option>
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-[#171A2B]">Tone:</span>
                  <select
                    value={replyTone}
                    onChange={(e) => {
                      setReplyTone(e.target.value);
                      handleGenerateReply(selectedMentionForReply, replyLanguage, e.target.value);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-white border border-[#E8EAF2] text-xs font-bold text-[#171A2B] outline-none"
                  >
                    <option value="professional">Professional</option>
                    <option value="friendly">Friendly / Casual</option>
                    <option value="apologetic">Apologetic</option>
                    <option value="short">Short</option>
                    <option value="detailed">Detailed</option>
                  </select>
                </div>

                <button
                  onClick={() => handleGenerateReply(selectedMentionForReply, replyLanguage, replyTone)}
                  disabled={generatingReply}
                  className="px-3 py-1.5 rounded-lg bg-[#6D4AFF] hover:bg-[#5835EB] text-white font-bold text-xs cursor-pointer"
                >
                  {generatingReply ? 'Generating...' : 'Regenerate'}
                </button>
              </div>

              <div className="space-y-1">
                <label className="text-xxs font-bold text-[#687087] uppercase">Editable AI Suggested Reply:</label>
                <textarea
                  value={generatedReplyText}
                  onChange={(e) => setGeneratedReplyText(e.target.value)}
                  rows={4}
                  className="w-full p-3 rounded-xl bg-white border border-[#E8EAF2] text-xs text-[#171A2B] outline-none focus:border-[#6D4AFF]"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  onClick={() => handleCopyText(generatedReplyText)}
                  className="px-3.5 py-1.5 rounded-xl bg-[#F8F9FC] hover:bg-[#F1EDFF] border border-[#E8EAF2] text-[#171A2B] font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Copy className="h-3.5 w-3.5" />
                  Copy Reply
                </button>
                <button
                  onClick={() => handleSendReply('DRAFT')}
                  className="px-3.5 py-1.5 rounded-xl bg-[#F8F9FC] hover:bg-[#F1EDFF] border border-[#E8EAF2] text-[#171A2B] font-bold text-xs cursor-pointer"
                >
                  Save Draft
                </button>
                <button
                  onClick={() => setConfirmSendOpen(true)}
                  className="px-4 py-1.5 rounded-xl bg-[#6D4AFF] hover:bg-[#5835EB] text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Send className="h-3.5 w-3.5" />
                  SEND / DISPATCH
                </button>
              </div>
            </div>
          )}

          {confirmSendOpen && (
            <div className="glass-panel p-6 border-[#EF476F]/30 space-y-4">
              <h4 className="text-sm font-bold text-[#171A2B]">Confirm Reply Dispatch</h4>
              <p className="text-xs text-[#4B5565]">Are you sure you want to send this reply to the user&apos;s platform?</p>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  onClick={() => setConfirmSendOpen(false)}
                  className="px-3.5 py-1.5 rounded-xl bg-white border border-[#E8EAF2] text-[#687087] text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={() => handleSendReply('SENT')}
                  className="px-4 py-1.5 rounded-xl bg-[#6D4AFF] text-white text-xs font-bold cursor-pointer"
                >
                  Confirm Send
                </button>
              </div>
            </div>
          )}

          <div className="glass-panel p-6 space-y-4">
            <h3 className="text-sm font-extrabold text-[#171A2B] flex items-center gap-2">
              <FileText className="h-4.5 w-4.5 text-[#6D4AFF]" />
              Response Records (DRAFT, APPROVED, SENT, FAILED)
            </h3>

            {responsesList.length === 0 ? (
              <p className="text-xs text-[#687087] italic text-center py-8">No data available yet.</p>
            ) : (
              <div className="space-y-3">
                {responsesList.map((resItem) => (
                  <div key={resItem._id} className="glass-panel p-4 bg-[#F8F9FC] space-y-2">
                    <div className="flex justify-between items-center text-xs">
                      <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded border ${
                        resItem.status === 'SENT' ? 'bg-[#E8F8F0] text-[#16A36A] border-[#16A36A]/20' :
                        resItem.status === 'FAILED' ? 'bg-[#FFF0F3] text-[#EF476F] border-[#EF476F]/20' :
                        'bg-[#FFF8EB] text-[#C87D0A] border-[#F4A62A]/25'
                      }`}>
                        Status: {resItem.status}
                      </span>
                      <span className="text-xxs text-[#687087]">{new Date(resItem.createdAt).toLocaleString()}</span>
                    </div>

                    <p className="text-xs text-[#171A2B] font-medium">{resItem.content}</p>

                    {resItem.error && (
                      <p className="text-xxs text-[#EF476F] italic bg-[#FFF0F3] p-2 rounded border border-[#EF476F]/20">
                        {resItem.error}
                      </p>
                    )}

                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        onClick={() => handleCopyText(resItem.content)}
                        className="px-2.5 py-1 rounded bg-white hover:bg-[#F1EDFF] border border-[#E8EAF2] text-[#171A2B] text-xxs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Copy className="h-3 w-3" />
                        Copy
                      </button>
                      {resItem.status === 'FAILED' && (
                        <button
                          onClick={() => handleRetryResponse(resItem._id)}
                          className="px-2.5 py-1 rounded bg-[#F1EDFF] hover:bg-[#E7E0FF] text-[#6D4AFF] text-xxs font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <RotateCcw className="h-3 w-3" />
                          Retry Send
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>
      )}

    </div>
  );
};

export default IntelligenceModule;
