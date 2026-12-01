/* eslint-disable react-hooks/exhaustive-deps */
import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { Search, Sparkles, Building, SlidersHorizontal, MapPin, Globe, Calendar, MessageSquare, Reply } from 'lucide-react';
import ReplyComposer from '../components/ReplyComposer';

interface Brand {
  _id: string;
  name: string;
}

interface Mention {
  _id: string;
  brand?: { _id: string; name: string } | string;
  source: string;
  content: string;
  translatedContent?: string;
  author: string;
  sentiment: 'positive' | 'neutral' | 'negative';
  sentimentScore: number;
  publishedAt: string;
  language?: string;
  priority?: 'critical' | 'high' | 'medium' | 'low';
  priorityReason?: string;
  aiClassification?: 'GENUINE' | 'POTENTIALLY_FAKE' | 'SPAM';
  aiConfidence?: number;
  aiReason?: string;
  userClassification?: string;
  threatAnalysis?: {
    detectedThreats: string[];
    explanation: string;
  };
  location?: {
    city: string;
    state: string;
    country: string;
    latitude: number;
    longitude: number;
    sourcePlatform: string;
  };
  aiAnalysis?: {
    keyThemes: string[];
    emotionalTone: string;
    suggestedAction: string;
    explanation: string;
    suggestedReplies?: {
      hindiReply?: string;
      englishReply?: string;
      friendlyReply?: string;
      professionalReply?: string;
    };
  };
  replyStats?: {
    total: number;
    dispatched: number;
    statusSummary?: string;
  };
}

interface MentionsProps {
  initialSource?: string;
  sectionTitle?: string;
}

const Mentions: React.FC<MentionsProps> = ({ initialSource = '', sectionTitle }) => {
  const [brands, setBrands] = useState<Brand[]>([]);
  const [selectedBrandId, setSelectedBrandId] = useState<string>('');
  const [mentions, setMentions] = useState<Mention[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [source, setSource] = useState(initialSource);

  useEffect(() => {
    setSource(initialSource);
    setPage(1);
  }, [initialSource]);
  const [sentiment, setSentiment] = useState('');
  const [priority, setPriority] = useState('');
  const [languageFilter, setLanguageFilter] = useState('');
  const [dataMode, setDataMode] = useState<'all' | 'live' | 'demo'>('all');
  const [city, setCity] = useState('');
  const [citiesList, setCitiesList] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  // Modal / Inline active IDs
  const [openAnalysisId, setOpenAnalysisId] = useState<string | null>(null);
  const [openReplyId, setOpenReplyId] = useState<string | null>(null);

  // Load brands and cities on mount
  useEffect(() => {
    const fetchInitialData = async () => {
      try {
        const [brandsRes, citiesRes] = await Promise.all([
          api.get('/brands'),
          api.get('/mentions/cities').catch(() => ({ data: { success: false, data: [] } }))
        ]);

        if (brandsRes.data.success && brandsRes.data.data.length > 0) {
          setBrands(brandsRes.data.data);
          
          // Parse query params first, fallback to localStorage or first brand
          const urlParams = new URLSearchParams(window.location.search);
          const urlBrandId = urlParams.get('brandId');
          const savedBrandId = localStorage.getItem('active-brand-id');
          
          const validBrandId = [urlBrandId, savedBrandId].find(id => id && brandsRes.data.data.some((b: any) => b._id === id));
          setSelectedBrandId(validBrandId || brandsRes.data.data[0]._id);

          // Parse search or hashtag query params
          const searchParam = urlParams.get('search') || urlParams.get('hashtag') || urlParams.get('topic');
          if (searchParam) setSearch(searchParam);
          const sourceParam = urlParams.get('source');
          if (sourceParam) setSource(sourceParam);
          const sentimentParam = urlParams.get('sentiment');
          if (sentimentParam) setSentiment(sentimentParam);
          const cityParam = urlParams.get('city');
          if (cityParam) setCity(cityParam);
        } else {
          setLoading(false);
        }

        if (citiesRes.data.success) {
          setCitiesList(citiesRes.data.data);
        }
      } catch (err) {
        console.error('Failed to load initial data:', err);
      }
    };
    fetchInitialData();
  }, []);

  // Load paginated mentions on filter trigger
  const fetchMentions = async () => {
    if (!selectedBrandId) return;
    setLoading(true);
    try {
      let query = `?page=${page}&limit=6`;
      if (source) query += `&source=${source}`;
      if (sentiment) query += `&sentiment=${sentiment}`;
      if (priority) query += `&priority=${priority}`;
      if (languageFilter) query += `&language=${languageFilter}`;
      if (city) query += `&city=${city}`;
      if (search) query += `&search=${encodeURIComponent(search)}`;
      if (dataMode === 'demo') query += `&isDemo=true`;
      if (dataMode === 'live') query += `&isDemo=false`;

      const res = await api.get(`/mentions/brand/${selectedBrandId}${query}`);
      if (res.data.success) {
        const mentionsData: Mention[] = res.data.data || [];

        // Fetch reply counts for each mention
        const updatedMentions = await Promise.all(
          mentionsData.map(async (m) => {
            try {
              const respRes = await api.get(`/mentions/${m._id}/responses`);
              if (respRes.data.success && respRes.data.stats) {
                const { generatedCount, dispatchedCount } = respRes.data.stats;
                let statusSummary = `Replies: 0`;
                if (dispatchedCount > 0) {
                  statusSummary = `Replies: 4 suggestions · ${dispatchedCount} dispatched`;
                } else if (generatedCount > 0) {
                  statusSummary = `Replies: 4 suggestions`;
                }
                return {
                  ...m,
                  replyStats: {
                    total: generatedCount,
                    dispatched: dispatchedCount,
                    statusSummary
                  }
                };
              }
            } catch (err) {
              // ignore
            }
            return {
              ...m,
              replyStats: { total: 0, dispatched: 0, statusSummary: 'Replies: 0' }
            };
          })
        );

        setMentions(updatedMentions);
        setTotalPages(res.data.pagination?.pages || 1);
      }
    } catch (err) {
      console.error('Failed to load mentions:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setPage(1);
    fetchMentions();
  }, [selectedBrandId, source, sentiment, priority, search, city, dataMode, languageFilter]);

  useEffect(() => {
    fetchMentions();
  }, [page]);

  if (brands.length === 0 && !loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center glass-panel p-8">
        <div className="h-14 w-14 rounded-2xl bg-[#F1EDFF] border border-[#6D4AFF]/15 flex items-center justify-center mb-4">
          <Building className="h-7 w-7 text-[#6D4AFF]" />
        </div>
        <h3 className="text-xl font-black text-[#171A2B]">No Active Brand Found</h3>
        <p className="text-[#687087] max-w-sm mt-2 text-xs leading-relaxed">
          Setup a brand profile in the Brands tab first before scanning feed mentions.
        </p>
      </div>
    );
  }

  // Sentiment Badges Renderer
  const renderSentimentBadge = (sentiment: 'positive' | 'neutral' | 'negative') => {
    const base = "px-2.5 py-0.5 rounded-full text-xxs font-extrabold uppercase tracking-wider border";
    switch (sentiment) {
      case 'positive':
        return <span className={`${base} bg-[#E8F8F0] text-[#16A36A] border-[#16A36A]/20`}>Positive</span>;
      case 'negative':
        return <span className={`${base} bg-[#FFF0F3] text-[#EF476F] border-[#EF476F]/20`}>Negative</span>;
      case 'neutral':
      default:
        return <span className={`${base} bg-[#FFF8EB] text-[#C87D0A] border-[#F4A62A]/25`}>Neutral</span>;
    }
  };

  // Priority Badges Renderer
  const renderPriorityBadge = (priorityVal: 'critical' | 'high' | 'medium' | 'low') => {
    const base = "px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest border shrink-0";
    switch (priorityVal) {
      case 'critical':
        return <span className={`${base} bg-[#FFF0F3] text-[#EF476F] border-[#EF476F]/25`}>Critical</span>;
      case 'high':
        return <span className={`${base} bg-[#FFF8EB] text-[#C87D0A] border-[#F4A62A]/25`}>High</span>;
      case 'medium':
        return <span className={`${base} bg-[#EAF2FF] text-[#4785F5] border-[#4785F5]/20`}>Medium</span>;
      case 'low':
      default:
        return <span className={`${base} bg-[#E8F8F0] text-[#16A36A] border-[#16A36A]/20`}>Low</span>;
    }
  };

  return (
    <div className="space-y-6 animate-fade-in text-[#171A2B] font-sans">
      {sectionTitle && (
        <div className="glass-panel p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h1 className="text-xl font-extrabold text-[#171A2B] tracking-tight">
              {sectionTitle}
            </h1>
            <p className="text-xs text-[#687087] mt-0.5">
              Live monitored conversations filtered for this intelligence channel.
            </p>
          </div>
          {source && (
            <button
              type="button"
              onClick={() => setSource('')}
              className="px-3 py-1.5 rounded-xl border border-[#6D4AFF]/20 bg-[#F1EDFF] text-[#6D4AFF] text-xs font-bold hover:bg-[#E7E0FF] transition-colors cursor-pointer self-start sm:self-auto"
            >
              Show All Sources
            </button>
          )}
        </div>
      )}

      {/* Filters bar */}
      <div className="glass-panel p-6 space-y-4">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div className="flex items-center gap-3">
            <Building className="h-4.5 w-4.5 text-[#6D4AFF]" />
            <select
              value={selectedBrandId}
              onChange={(e) => {
                const newBrandId = e.target.value;
                setSelectedBrandId(newBrandId);
                localStorage.setItem('active-brand-id', newBrandId);
                window.dispatchEvent(new CustomEvent('brand-changed', { detail: newBrandId }));
              }}
              className="px-3 py-2 rounded-xl bg-white border border-[#E8EAF2] text-xs font-bold focus:border-[#6D4AFF] text-[#171A2B] outline-none cursor-pointer"
            >
              {brands.map((b) => (
                <option key={b._id} value={b._id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          {/* Search bar */}
          <div className="relative w-full md:w-80">
            <input
              type="text"
              placeholder="Search mentions content..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 rounded-xl bg-white border border-[#E8EAF2] text-xs focus:border-[#6D4AFF] text-[#171A2B] placeholder-[#687087] outline-none"
            />
            <Search className="h-4 w-4 text-[#687087] absolute left-3 top-2.5" />
          </div>
        </div>

        <div className="flex flex-wrap gap-3 pt-4 border-t border-[#E8EAF2] items-center">
          <div className="flex items-center gap-2 text-xxs font-bold text-[#687087] uppercase tracking-wider">
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#687087]" />
            <span>Refine Search:</span>
          </div>

          <select
            value={source}
            onChange={(e) => setSource(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-white border border-[#E8EAF2] text-xs font-semibold focus:border-[#6D4AFF] text-[#171A2B] outline-none cursor-pointer"
          >
            <option value="">All Sources</option>
            <option value="twitter">Twitter</option>
            <option value="reddit">Reddit</option>
            <option value="news">News</option>
            <option value="web">Web</option>
            <option value="local_news">Local News</option>
            <option value="rss">RSS Feeds</option>
            <option value="regional_news">Regional News</option>
            <option value="regional_blogs">Regional Blogs</option>
            <option value="google_reviews">Google Reviews</option>
            <option value="youtube">YouTube</option>
            <option value="x">X (Twitter)</option>
            <option value="custom">Manual</option>
          </select>

          <select
            value={sentiment}
            onChange={(e) => setSentiment(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-white border border-[#E8EAF2] text-xs font-semibold focus:border-[#6D4AFF] text-[#171A2B] outline-none cursor-pointer"
          >
            <option value="">All Sentiment</option>
            <option value="positive">Positive</option>
            <option value="neutral">Neutral</option>
            <option value="negative">Negative</option>
          </select>

          <select
            value={dataMode}
            onChange={(e) => setDataMode(e.target.value as any)}
            className="px-3 py-1.5 rounded-xl bg-[#F1EDFF] border border-[#6D4AFF]/20 text-xs font-semibold focus:border-[#6D4AFF] text-[#6D4AFF] outline-none cursor-pointer"
          >
            <option value="all">Mode: All Feeds</option>
            <option value="live">Mode: Live Data Only</option>
            <option value="demo">Mode: Demo Dataset</option>
          </select>

          <select
            value={languageFilter}
            onChange={(e) => setLanguageFilter(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-white border border-[#E8EAF2] text-xs font-semibold focus:border-[#6D4AFF] text-[#171A2B] outline-none cursor-pointer"
          >
            <option value="">All Languages</option>
            <option value="English">English</option>
            <option value="Hindi">Hindi</option>
            <option value="Hinglish">Hinglish</option>
          </select>

          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-white border border-[#E8EAF2] text-xs font-semibold focus:border-[#6D4AFF] text-[#171A2B] outline-none cursor-pointer"
          >
            <option value="">All Priority</option>
            <option value="critical">Critical Priority</option>
            <option value="high">High Priority</option>
            <option value="medium">Medium Priority</option>
            <option value="low">Low Priority</option>
          </select>

          <select
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-white border border-[#E8EAF2] text-xs font-semibold focus:border-[#6D4AFF] text-[#171A2B] outline-none cursor-pointer"
          >
            <option value="">All Cities</option>
            {citiesList.map((c: any) => (
              <option key={c.city} value={c.city}>
                {c.city} ({c.state})
              </option>
            ))}
          </select>
          <button
            onClick={async () => {
              if (!selectedBrandId) return;
              try {
                const res = await api.post(`/mentions/brand/${selectedBrandId}/seed-demo`);
                if (res.data.success) {
                  fetchMentions();
                }
              } catch (err) {
                console.error('Seed demo dataset failed:', err);
              }
            }}
            className="px-3 py-1.5 rounded-xl bg-[#F1EDFF] hover:bg-[#E7E0FF] text-[#6D4AFF] border border-[#6D4AFF]/20 text-xs font-bold transition-all flex items-center gap-1 cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Seed Demo Dataset
          </button>
        </div>
      </div>

      {loading ? (
        <div className="h-64 flex items-center justify-center">
          <div className="animate-spin h-8 w-8 border-4 border-[#6D4AFF] border-t-transparent rounded-full" />
        </div>
      ) : mentions.length === 0 ? (
        <div className="text-center py-20 glass-panel p-8">
          <MessageSquare className="h-12 w-12 text-[#6D4AFF]/60 mx-auto mb-4" />
          <p className="text-[#687087] text-sm">No mention feeds matching the specified filter criteria.</p>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {mentions.map((mention, index) => (
              <div 
                key={mention._id}
                style={{ animationDelay: `${index * 75}ms` }}
                className="glass-panel p-6 flex flex-col justify-between hover-lift transition-all duration-300 animate-scale-up group relative overflow-hidden hover:border-[#6D4AFF]/35"
              >
                {/* Visual accent line inside card based on sentiment */}
                <div className={`absolute top-0 left-0 right-0 h-1 ${
                  mention.sentiment === 'positive' ? 'bg-[#16A36A]' :
                  mention.sentiment === 'negative' ? 'bg-[#EF476F]' : 'bg-[#F4A62A]'
                }`} />

                <div>
                  <div className="flex justify-between items-start gap-4 mb-3">
                    <div>
                      <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#687087] bg-[#F8F9FC] px-2 py-0.5 rounded border border-[#E8EAF2]">
                        {mention.source}
                      </span>
                      <h4 className="font-bold text-sm text-[#171A2B] mt-2">By: @{mention.author}</h4>
                    </div>
                    
                    {/* Sentiment & Priority Badges Stack */}
                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      {renderSentimentBadge(mention.sentiment)}
                      {mention.priority && renderPriorityBadge(mention.priority)}
                    </div>
                  </div>

                  {/* Badges row: Language & Location */}
                  <div className="flex flex-wrap gap-2 mb-4">
                    {mention.language && (
                      <span className="inline-flex items-center gap-1 text-[10px] text-[#171A2B] bg-[#F8F9FC] px-2 py-0.5 rounded border border-[#E8EAF2] font-semibold">
                        <Globe className="h-3.5 w-3.5 text-[#6D4AFF]" />
                        {mention.language}
                      </span>
                    )}

                    {mention.location && mention.location.city && (
                      <span className="inline-flex items-center gap-1 text-[10px] text-[#171A2B] bg-[#F8F9FC] px-2 py-0.5 rounded border border-[#E8EAF2] font-semibold" title={`${mention.location.city}, ${mention.location.state}`}>
                        <MapPin className="h-3.5 w-3.5 text-[#EF476F]" />
                        {mention.location.city}, {mention.location.state}
                      </span>
                    )}
                  </div>

                  {/* Original Mention Content */}
                  <p className="text-[#171A2B] text-xs leading-relaxed font-normal bg-[#F8F9FC] p-3 rounded-xl border border-[#E8EAF2]">
                    "{mention.content}"
                  </p>

                  {mention.translatedContent && mention.language !== 'English' && (
                    <div className="mt-3 p-3 rounded-xl bg-[#F1EDFF] border border-[#6D4AFF]/15 text-xs text-[#171A2B]">
                      <span className="font-extrabold text-[10px] text-[#6D4AFF] block mb-1 uppercase tracking-wider">English Translation</span>
                      <p className="italic font-normal">"{mention.translatedContent}"</p>
                    </div>
                  )}

                  {/* MAIN ACTION BUTTONS: [ Reply ] & [ Expand AI ] */}
                  <div className="mt-4 flex items-center justify-between gap-3 pt-3 border-t border-[#E8EAF2]">
                    <button
                      onClick={() => setOpenReplyId(openReplyId === mention._id ? null : mention._id)}
                      className="px-4 py-2 rounded-xl bg-[#6D4AFF] hover:bg-[#5835EB] text-white font-bold text-xs transition-all flex items-center gap-1.5 cursor-pointer"
                    >
                      <Reply className="h-3.5 w-3.5" />
                      <span>Reply</span>
                    </button>

                    <button
                      onClick={() => setOpenAnalysisId(openAnalysisId === mention._id ? null : mention._id)}
                      className="flex items-center gap-1.5 text-xs text-[#6D4AFF] hover:text-[#5835EB] font-bold transition-colors cursor-pointer"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-[#6D4AFF]" />
                      <span>{openAnalysisId === mention._id ? 'Collapse AI' : 'Expand AI'}</span>
                    </button>
                  </div>

                  {/* INLINE EXPANDABLE REPLY COMPOSER PANEL */}
                  {openReplyId === mention._id && (
                    <ReplyComposer
                      mentionId={mention._id}
                      brandId={typeof mention.brand === 'object' ? mention.brand?._id || selectedBrandId : mention.brand || selectedBrandId}
                      platform={mention.source}
                      author={mention.author}
                      content={mention.content}
                      sentiment={mention.sentiment}
                      emotion={mention.aiAnalysis?.emotionalTone}
                      priority={mention.priority}
                      classification={mention.userClassification !== 'UNSET' ? mention.userClassification : mention.aiClassification}
                      language={mention.language}
                      locationStr={mention.location?.city ? `${mention.location.city}, ${mention.location.state}` : ''}
                      onClose={() => setOpenReplyId(null)}
                      onResponseUpdated={() => fetchMentions()}
                    />
                  )}

                  {/* AI Evaluation Box */}
                  {(mention.aiAnalysis || mention.priority) && openAnalysisId === mention._id && (
                    <div className="mt-4 p-5 rounded-2xl bg-[#F8F9FC] border border-[#6D4AFF]/20 text-xs space-y-5 animate-slide-up text-[#171A2B]">
                      
                      {/* SECTION 1: ORIGINAL MENTION */}
                      <div className="space-y-1.5 pb-3 border-b border-[#E8EAF2]">
                        <span className="text-[10px] font-extrabold text-[#6D4AFF] uppercase tracking-widest block">Original Mention Content</span>
                        <p className="text-[#171A2B] font-bold leading-relaxed bg-white p-3 rounded-xl border border-[#E8EAF2]">
                          "{mention.content}"
                        </p>
                      </div>

                      {/* SECTION 2: COMPLETE AI ANALYSIS */}
                      <div className="space-y-3 pb-3 border-b border-[#E8EAF2]">
                        <span className="text-[10px] font-extrabold text-[#6D4AFF] uppercase tracking-widest block">AI Safety &amp; Sentiment Analysis</span>
                        
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[10px]">
                          <div className="bg-white p-2.5 rounded-lg border border-[#E8EAF2]">
                            <span className="text-[#687087] font-bold block uppercase text-[8px]">Sentiment</span>
                            <strong className="uppercase text-[#171A2B]">{mention.sentiment}</strong>
                          </div>
                          <div className="bg-white p-2.5 rounded-lg border border-[#E8EAF2]">
                            <span className="text-[#687087] font-bold block uppercase text-[8px]">Emotion</span>
                            <strong className="capitalize text-[#171A2B]">{mention.aiAnalysis?.emotionalTone || 'Neutral'}</strong>
                          </div>
                          <div className="bg-white p-2.5 rounded-lg border border-[#E8EAF2]">
                            <span className="text-[#687087] font-bold block uppercase text-[8px]">Priority Level</span>
                            <strong className="uppercase text-[#171A2B]">{mention.priority || 'LOW'}</strong>
                          </div>
                          <div className="bg-white p-2.5 rounded-lg border border-[#E8EAF2]">
                            <span className="text-[#687087] font-bold block uppercase text-[8px]">Classification</span>
                            <strong className="uppercase text-[#171A2B]">{mention.aiClassification || 'GENUINE'}</strong>
                          </div>
                        </div>

                        {mention.priorityReason && (
                          <div className="p-2.5 rounded-lg bg-white text-xxs text-[#4B5565] border border-[#E8EAF2]">
                            <strong className="text-[#171A2B]">Priority Reason:</strong> {mention.priorityReason}
                          </div>
                        )}

                        {mention.aiReason && (
                          <div className="p-2.5 rounded-lg bg-white text-xxs text-[#4B5565] border border-[#E8EAF2] italic">
                            <strong className="text-[#171A2B]">Classification Reason:</strong> {mention.aiReason}
                          </div>
                        )}
                      </div>

                      {/* SECTION 3: DIRECT REPLY SHORTCUT */}
                      <div className="space-y-3">
                        <span className="text-[10px] font-extrabold text-[#6D4AFF] uppercase tracking-widest block">AI Reply Studio</span>
                        <p className="text-xxs text-[#687087]">
                          Click the <strong>[ Reply ]</strong> button above to open the full Reply Composer with 4 custom AI suggestions, tone &amp; language selectors, and dispatch control.
                        </p>
                        <button
                          onClick={() => {
                            setOpenReplyId(mention._id);
                            setOpenAnalysisId(null);
                          }}
                          className="px-3.5 py-1.5 rounded-xl bg-[#6D4AFF] hover:bg-[#5835EB] text-white font-bold text-xs transition-all flex items-center gap-1.5 cursor-pointer"
                        >
                          <Reply className="h-3.5 w-3.5" />
                          <span>Open Reply Composer</span>
                        </button>
                      </div>

                    </div>
                  )}
                </div>

                <div className="mt-5 pt-4 border-t border-[#E8EAF2] flex justify-between items-center text-[10px] text-[#687087] font-semibold uppercase tracking-wider">
                  <span className="flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5 text-[#687087]" />
                    Published: {new Date(mention.publishedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                  </span>

                  <span className="text-[#6D4AFF] font-bold">
                    {mention.replyStats?.statusSummary || 'Replies: 0'}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Pagination bar */}
          {totalPages > 1 && (
            <div className="flex justify-center items-center gap-2 pt-4">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className="px-3.5 py-1.5 rounded-xl border border-[#E8EAF2] bg-white hover:bg-[#F8F9FC] text-[#171A2B] disabled:opacity-40 transition-all select-none font-bold text-xs cursor-pointer"
              >
                Previous
              </button>
              <span className="text-xs font-mono font-bold text-[#687087]">
                Page {page} of {totalPages}
              </span>
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="px-3.5 py-1.5 rounded-xl border border-[#E8EAF2] bg-white hover:bg-[#F8F9FC] text-[#171A2B] disabled:opacity-40 transition-all select-none font-bold text-xs cursor-pointer"
              >
                Next
              </button>
            </div>
          )}
        </div>
      )}

    </div>
  );
};

export default Mentions;

