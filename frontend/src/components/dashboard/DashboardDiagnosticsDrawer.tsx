import React from 'react';
import {
  CheckCircle,
  CheckSquare,
  Clock,
  ExternalLink,
  Filter,
  Globe,
  MapPin,
  Meh,
  Search,
  ShieldCheck,
  Smile,
  Sparkles,
  Square,
  Trash2,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { Drawer } from '../ui';
import { SentimentAreaChart, type TimelineData } from '../AnalyticsCharts';

export type DiagnosticDrawerType =
  | 'positive_mentions'
  | 'neutral_audits'
  | 'risk_alerts'
  | 'brand_health'
  | 'reputation_score'
  | 'trending_topics'
  | 'ai_recommendations'
  | 'confidence_score';

export interface DrawerState {
  isOpen: boolean;
  type: DiagnosticDrawerType;
  data?: unknown;
}

interface NewsArticleItem {
  title?: string;
  description?: string;
  source?: string;
  publishedAt?: string;
  sentiment?: string;
  url?: string;
}

interface NewsAnalysisData {
  createdAt?: string;
  confidenceScore?: number;
  reputationScore?: number;
  overallSentiment?: string;
  executiveSummary?: string;
  positiveHighlights?: string[];
  negativeHighlights?: string[];
  trendingTopics?: string[];
  businessRisks?: string[];
  actionableRecommendations?: string[];
}

interface DashboardDiagnosticsDrawerProps {
  drawerState: DrawerState;
  setDrawerState: React.Dispatch<React.SetStateAction<DrawerState>>;
  activeBrandName: string;
  healthScore: string;
  opportunitiesCount: number;
  neutralCount: number;
  risksCount: number;
  averageSentimentScore: number;
  timeline: TimelineData[];
  newsArticles: NewsArticleItem[];
  newsAnalysis: NewsAnalysisData | null;
  recentMentions: Array<{
    _id: string;
    source: string;
    content: string;
    translatedContent?: string;
    author: string;
    sentiment: 'positive' | 'neutral' | 'negative';
    publishedAt: string;
    language?: string;
    priority?: string;
    location?: { city?: string };
    aiAnalysis?: { suggestedAction?: string };
  }>;
  drawerSearchQuery: string;
  setDrawerSearchQuery: (val: string) => void;
  drawerDateFilter: 'all' | 'today' | '3days' | '7days';
  setDrawerDateFilter: (val: 'all' | 'today' | '3days' | '7days') => void;
  drawerSourceFilter: string;
  setDrawerSourceFilter: (val: string) => void;
  drawerLangFilter: string;
  setDrawerLangFilter: (val: string) => void;
  drawerRegionFilter: string;
  setDrawerRegionFilter: (val: string) => void;
  allSources: string[];
  allLanguages: string[];
  allRegions: string[];
  dismissedRisks: string[];
  setDismissedRisks: (val: string[]) => void;
  resolvedRisks: string[];
  setResolvedRisks: (val: string[]) => void;
  followUpTasks: Record<string, string[]>;
  setFollowUpTasks: (val: Record<string, string[]>) => void;
  newTaskInput: string;
  setNewTaskInput: (val: string) => void;
  checkedItems: Record<string, boolean>;
  setCheckedItems: (val: Record<string, boolean>) => void;
  showToast: (msg: string) => void;
}

const DRAWER_TITLES: Record<DiagnosticDrawerType, string> = {
  positive_mentions: 'Positive Sentiment Feed',
  neutral_audits: 'Neutral Audits Engine',
  risk_alerts: 'Risk & Crisis Intelligence Center',
  brand_health: 'Brand Health Index Diagnostics',
  reputation_score: 'Brand Reputation Score History',
  confidence_score: 'AI Engine Audit',
  trending_topics: 'Topic Intelligence Analyzer',
  ai_recommendations: 'AI Actionable Recommendations',
};

const formatOffsetTime = (base: Date, minutesAgo: number) => {
  const d = new Date(base.getTime() - minutesAgo * 60 * 1000);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

/**
 * Diagnostic slide-over drawer preserving all 8 deep-dive intelligence views with clean tokens.
 */
export const DashboardDiagnosticsDrawer: React.FC<DashboardDiagnosticsDrawerProps> = ({
  drawerState,
  setDrawerState,
  activeBrandName,
  healthScore,
  opportunitiesCount,
  neutralCount,
  risksCount,
  averageSentimentScore,
  timeline,
  newsArticles,
  newsAnalysis,
  recentMentions,
  drawerSearchQuery,
  setDrawerSearchQuery,
  drawerDateFilter,
  setDrawerDateFilter,
  drawerSourceFilter,
  setDrawerSourceFilter,
  drawerLangFilter,
  setDrawerLangFilter,
  drawerRegionFilter,
  setDrawerRegionFilter,
  allSources,
  allLanguages,
  allRegions,
  dismissedRisks,
  setDismissedRisks,
  resolvedRisks,
  setResolvedRisks,
  followUpTasks,
  setFollowUpTasks,
  newTaskInput,
  setNewTaskInput,
  checkedItems,
  setCheckedItems,
  showToast,
}) => {
  const applyDrawerDateFilter = (date?: string) => {
    if (drawerDateFilter === 'all' || !date) return true;
    const d = new Date(date);
    const diffDays = (Date.now() - d.getTime()) / (1000 * 60 * 60 * 24);
    if (drawerDateFilter === 'today') return diffDays < 1;
    if (drawerDateFilter === '3days') return diffDays < 3;
    if (drawerDateFilter === '7days') return diffDays < 7;
    return true;
  };

  const getFilteredNews = (sentiment: string) =>
    newsArticles.filter((art) => {
      if ((art.sentiment || 'neutral') !== sentiment) return false;
      if (drawerSourceFilter !== 'all' && art.source !== drawerSourceFilter) return false;
      if (!applyDrawerDateFilter(art.publishedAt)) return false;
      if (drawerSearchQuery) {
        const q = drawerSearchQuery.toLowerCase();
        if (!art.title?.toLowerCase().includes(q) && !art.description?.toLowerCase().includes(q)) {
          return false;
        }
      }
      return true;
    });

  const getFilteredMentions = (sentiment: string) =>
    recentMentions.filter((m) => {
      if (m.sentiment !== sentiment) return false;
      if (drawerSourceFilter !== 'all' && m.source !== drawerSourceFilter) return false;
      if (drawerLangFilter !== 'all' && m.language !== drawerLangFilter) return false;
      if (drawerRegionFilter !== 'all' && m.location?.city !== drawerRegionFilter) return false;
      if (!applyDrawerDateFilter(m.publishedAt)) return false;
      if (drawerSearchQuery) {
        const q = drawerSearchQuery.toLowerCase();
        if (!m.content?.toLowerCase().includes(q) && !m.author?.toLowerCase().includes(q)) {
          return false;
        }
      }
      return true;
    });

  const totalSampleCount = opportunitiesCount + neutralCount + risksCount;

  return (
    <Drawer
      open={drawerState.isOpen}
      onClose={() => setDrawerState((prev) => ({ ...prev, isOpen: false }))}
      title={DRAWER_TITLES[drawerState.type] || ''}
      icon={<Sparkles className="h-5 w-5 text-[#635BFF]" />}
      size="xl"
    >
      {['positive_mentions', 'neutral_audits', 'risk_alerts', 'trending_topics'].includes(
        drawerState.type
      ) && (
        <div className="p-4 border-b border-[#E2E8F0] bg-[#F7F8FC] space-y-3">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-[#64748B]" />
            <input
              type="text"
              placeholder="Search inside this panel..."
              value={drawerSearchQuery}
              onChange={(e) => setDrawerSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] text-xs text-[#111827] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#635BFF]"
            />
          </div>

          <div className="flex flex-wrap gap-2 text-[10px] font-bold text-[#64748B] uppercase tracking-wide">
            <div className="flex items-center gap-1.5 bg-[#FFFFFF] px-2.5 py-1.5 rounded-lg border border-[#E2E8F0]">
              <Filter className="h-3 w-3 text-[#64748B]" />
              <select
                value={drawerDateFilter}
                onChange={(e) =>
                  setDrawerDateFilter(e.target.value as 'all' | 'today' | '3days' | '7days')
                }
                className="bg-transparent border-0 text-[#111827] outline-none focus:ring-0 cursor-pointer"
              >
                <option value="all">All Dates</option>
                <option value="today">Today</option>
                <option value="3days">Past 3 Days</option>
                <option value="7days">Past 7 Days</option>
              </select>
            </div>

            <div className="flex items-center gap-1.5 bg-[#FFFFFF] px-2.5 py-1.5 rounded-lg border border-[#E2E8F0]">
              <select
                value={drawerSourceFilter}
                onChange={(e) => setDrawerSourceFilter(e.target.value)}
                className="bg-transparent border-0 text-[#111827] outline-none focus:ring-0 cursor-pointer max-w-[110px]"
              >
                <option value="all">All Sources</option>
                {allSources.map((src) => (
                  <option key={src} value={src}>
                    {src}
                  </option>
                ))}
              </select>
            </div>

            {allLanguages.length > 0 && (
              <div className="flex items-center gap-1.5 bg-[#FFFFFF] px-2.5 py-1.5 rounded-lg border border-[#E2E8F0]">
                <Globe className="h-3 w-3 text-[#64748B]" />
                <select
                  value={drawerLangFilter}
                  onChange={(e) => setDrawerLangFilter(e.target.value)}
                  className="bg-transparent border-0 text-[#111827] outline-none focus:ring-0 cursor-pointer max-w-[110px]"
                >
                  <option value="all">All Languages</option>
                  {allLanguages.map((lang) => (
                    <option key={lang} value={lang}>
                      {lang}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {allRegions.length > 0 && (
              <div className="flex items-center gap-1.5 bg-[#FFFFFF] px-2.5 py-1.5 rounded-lg border border-[#E2E8F0]">
                <MapPin className="h-3 w-3 text-[#64748B]" />
                <select
                  value={drawerRegionFilter}
                  onChange={(e) => setDrawerRegionFilter(e.target.value)}
                  className="bg-transparent border-0 text-[#111827] outline-none focus:ring-0 cursor-pointer max-w-[110px]"
                >
                  <option value="all">All Regions</option>
                  {allRegions.map((reg) => (
                    <option key={reg} value={reg}>
                      {reg}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {/* Positive Mentions */}
        {drawerState.type === 'positive_mentions' &&
          (() => {
            const articles = getFilteredNews('positive');
            const mentions = getFilteredMentions('positive');
            if (articles.length === 0 && mentions.length === 0) {
              return (
                <div className="flex flex-col items-center justify-center py-16 text-center space-y-3 bg-[#F7F8FC] rounded-2xl border border-[#E2E8F0] p-6">
                  <Smile className="h-9 w-9 text-[#64748B]" />
                  <p className="text-xs text-[#111827] font-bold">
                    No positive coverage matches your current filter.
                  </p>
                </div>
              );
            }

            return (
              <div className="space-y-6">
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl bg-[#F7F8FC] border border-[#E2E8F0] text-center">
                    <span className="text-[10px] text-[#64748B] font-bold uppercase tracking-wider block">
                      Positive Articles
                    </span>
                    <span className="text-2xl font-extrabold text-[#0F766E] mt-1 block tabular-nums">
                      {articles.length}
                    </span>
                  </div>
                  <div className="p-4 rounded-xl bg-[#F7F8FC] border border-[#E2E8F0] text-center">
                    <span className="text-[10px] text-[#64748B] font-bold uppercase tracking-wider block">
                      Positive Mentions
                    </span>
                    <span className="text-2xl font-extrabold text-[#0F766E] mt-1 block tabular-nums">
                      {mentions.length}
                    </span>
                  </div>
                </div>

                {articles.map((art, idx) => (
                  <div
                    key={`pos-art-${idx}`}
                    className="bg-[#FFFFFF] p-4 rounded-xl border border-[#E2E8F0] space-y-3"
                  >
                    <div className="flex justify-between items-center text-[10px] text-[#64748B] font-bold border-b border-[#EDF2F7] pb-2">
                      <span className="bg-[#F7F8FC] border border-[#E2E8F0] px-2 py-0.5 rounded text-[#111827]">
                        {art.source}
                      </span>
                      <span>
                        {art.publishedAt ? new Date(art.publishedAt).toLocaleDateString() : 'Recent'}
                      </span>
                    </div>
                    <h4 className="text-xs font-bold text-[#111827]">{art.title}</h4>
                    <p className="text-[11px] text-[#475569] leading-relaxed">{art.description}</p>
                    {art.url && (
                      <div className="flex justify-end">
                        <a
                          href={art.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 rounded-lg bg-[#EDE9FE] hover:bg-[#DDD6FE] text-[#4F46E5] text-[10px] font-bold inline-flex items-center gap-1"
                        >
                          Original Article <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    )}
                  </div>
                ))}

                {mentions.map((m) => (
                  <div
                    key={m._id}
                    className="bg-[#FFFFFF] p-4 rounded-xl border border-[#E2E8F0] space-y-2.5"
                  >
                    <div className="flex justify-between items-center text-[10px] text-[#64748B] font-bold border-b border-[#EDF2F7] pb-2">
                      <span className="bg-[#EDE9FE] px-2 py-0.5 rounded text-[#4F46E5] uppercase">
                        {m.source}
                      </span>
                      <span>{new Date(m.publishedAt).toLocaleDateString()}</span>
                    </div>
                    <p className="text-xs font-bold text-[#111827]">@{m.author}</p>
                    <p className="text-xs text-[#475569] italic">&ldquo;{m.content}&rdquo;</p>
                    {m.aiAnalysis?.suggestedAction && (
                      <div className="bg-[#CCFBF1]/60 p-3 rounded-lg border border-[#99F6E4] text-2xs text-[#0F766E]">
                        <strong>Suggested Action:</strong> {m.aiAnalysis.suggestedAction}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            );
          })()}

        {/* Neutral Audits */}
        {drawerState.type === 'neutral_audits' &&
          (() => {
            const articles = getFilteredNews('neutral');
            const mentions = getFilteredMentions('neutral');
            if (articles.length === 0 && mentions.length === 0) {
              return (
                <div className="flex flex-col items-center justify-center py-16 text-center space-y-3 bg-[#F7F8FC] rounded-2xl border border-[#E2E8F0] p-6">
                  <Meh className="h-9 w-9 text-[#64748B]" />
                  <p className="text-xs text-[#111827] font-bold">
                    No neutral mentions match your current filter.
                  </p>
                </div>
              );
            }

            return (
              <div className="space-y-4">
                <div className="bg-[#EDE9FE]/70 p-4 rounded-xl border border-[#DDD6FE] text-xs space-y-1">
                  <h4 className="font-bold text-[#4F46E5] uppercase text-[10px]">
                    Neutral Coverage Baseline
                  </h4>
                  <p className="text-[#475569]">
                    Neutral coverage represents informational reporting and standard brand references
                    without strong positive or negative polarity.
                  </p>
                </div>

                {articles.map((art, idx) => (
                  <div
                    key={`neut-art-${idx}`}
                    className="bg-[#FFFFFF] p-4 rounded-xl border border-[#E2E8F0] space-y-2"
                  >
                    <div className="flex justify-between text-[10px] text-[#64748B] font-bold">
                      <span>{art.source}</span>
                      <span>
                        {art.publishedAt ? new Date(art.publishedAt).toLocaleDateString() : 'Recent'}
                      </span>
                    </div>
                    <h4 className="text-xs font-bold text-[#111827]">{art.title}</h4>
                    <p className="text-xs text-[#475569]">{art.description}</p>
                  </div>
                ))}

                {mentions.map((m) => (
                  <div
                    key={m._id}
                    className="bg-[#FFFFFF] p-4 rounded-xl border border-[#E2E8F0] space-y-2"
                  >
                    <div className="flex justify-between text-[10px] text-[#64748B] font-bold">
                      <span>{m.source}</span>
                      <span>{new Date(m.publishedAt).toLocaleDateString()}</span>
                    </div>
                    <p className="text-xs font-bold text-[#111827]">@{m.author}</p>
                    <p className="text-xs text-[#475569]">{m.content}</p>
                  </div>
                ))}
              </div>
            );
          })()}

        {/* Risk Alerts */}
        {drawerState.type === 'risk_alerts' &&
          (() => {
            interface RiskEntry {
              id: string;
              title: string;
              originalHeadline: string;
              source: string;
              time: Date;
              explanation: string;
              severity: string;
              region: string;
              articleUrl: string;
              actionImmediate: string;
            }

            const risksList: RiskEntry[] = [];

            if (newsAnalysis?.businessRisks) {
              newsAnalysis.businessRisks.forEach((riskText: string, idx: number) => {
                if (dismissedRisks.includes(riskText)) return;
                risksList.push({
                  id: `risk-analysis-${idx}`,
                  title: riskText,
                  originalHeadline:
                    newsArticles.find((art) => art.sentiment === 'negative')?.title ||
                    'Flagged brand risk signal',
                  source: 'AI Risk Engine',
                  time: newsAnalysis.createdAt ? new Date(newsAnalysis.createdAt) : new Date(),
                  explanation:
                    'Flagged from recent monitored brand news and negative sentiment markers.',
                  severity: idx === 0 ? 'critical' : idx === 1 ? 'high' : 'medium',
                  region: 'Workspace',
                  articleUrl: newsArticles.find((art) => art.sentiment === 'negative')?.url || '',
                  actionImmediate:
                    newsAnalysis.actionableRecommendations?.[0] ||
                    'Review flagged mentions and assign follow-up.',
                });
              });
            }

            newsArticles
              .filter((art) => art.sentiment === 'negative')
              .forEach((art, idx) => {
                if (!art.title || dismissedRisks.includes(art.title)) return;
                risksList.push({
                  id: `risk-news-${idx}`,
                  title: `Negative press: ${art.title}`,
                  originalHeadline: art.title,
                  source: art.source || 'News',
                  time: art.publishedAt ? new Date(art.publishedAt) : new Date(),
                  explanation: art.description || 'Negative press article detected in brand feed.',
                  severity: 'high',
                  region: 'News Feed',
                  articleUrl: art.url || '',
                  actionImmediate:
                    'Audit article claims and prepare a concise stakeholder response.',
                });
              });

            recentMentions
              .filter((m) => m.sentiment === 'negative')
              .forEach((m, idx) => {
                if (dismissedRisks.includes(m._id) || dismissedRisks.includes(m.content)) return;
                risksList.push({
                  id: `risk-mention-${idx}`,
                  title: m.content.substring(0, 64),
                  originalHeadline: m.content,
                  source: m.source,
                  time: new Date(m.publishedAt),
                  explanation: `Negative mention posted by @${m.author}.`,
                  severity: m.priority || 'medium',
                  region: m.location?.city || 'Unspecified',
                  articleUrl: '',
                  actionImmediate:
                    m.aiAnalysis?.suggestedAction ||
                    `Reach out to @${m.author} to resolve the reported issue.`,
                });
              });

            const filteredRisks = risksList.filter((risk) => {
              if (!drawerSearchQuery) return true;
              const q = drawerSearchQuery.toLowerCase();
              return (
                risk.title.toLowerCase().includes(q) ||
                risk.explanation.toLowerCase().includes(q) ||
                risk.source.toLowerCase().includes(q)
              );
            });

            if (filteredRisks.length === 0) {
              return (
                <div className="flex flex-col items-center justify-center py-16 text-center space-y-3 bg-[#F7F8FC] rounded-2xl border border-[#E2E8F0] p-6">
                  <ShieldCheck className="h-10 w-10 text-[#0D9488]" />
                  <p className="text-xs text-[#111827] font-bold">
                    No active risk alerts matching your filter.
                  </p>
                </div>
              );
            }

            const activeRiskId =
              typeof drawerState.data === 'string'
                ? drawerState.data
                : filteredRisks[0].id;
            const activeRisk =
              filteredRisks.find(
                (r) => r.id === activeRiskId || r.title === activeRiskId
              ) || filteredRisks[0];
            const isResolved = resolvedRisks.includes(activeRisk.title);

            return (
              <div className="space-y-5">
                <div className="flex gap-2.5 overflow-x-auto pb-2">
                  {filteredRisks.map((risk) => {
                    const isSel = risk.id === activeRisk.id;
                    const isRes = resolvedRisks.includes(risk.title);
                    return (
                      <button
                        type="button"
                        key={risk.id}
                        onClick={() => setDrawerState((prev) => ({ ...prev, data: risk.id }))}
                        className={`px-3 py-2.5 rounded-xl border shrink-0 text-left text-2xs font-bold cursor-pointer transition-all flex flex-col gap-1 ${
                          isSel
                            ? 'bg-[#FFE4E6] border-[#E11D48] text-[#BE123C]'
                            : 'bg-[#FFFFFF] border-[#E2E8F0] text-[#64748B] hover:border-[#C4B5FD]'
                        }`}
                      >
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              isRes ? 'bg-[#0D9488]' : 'bg-[#E11D48]'
                            }`}
                          />
                          <span className="capitalize">{risk.severity}</span>
                        </div>
                        <span className="truncate w-36 block font-medium text-[#111827]">
                          {risk.title}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="bg-[#F7F8FC] p-5 rounded-2xl border border-[#E2E8F0] space-y-4">
                  <div className="flex justify-between items-start gap-2 border-b border-[#E2E8F0] pb-3">
                    <div>
                      <span className="text-[10px] text-[#64748B] font-bold uppercase tracking-wider block">
                        Risk Signal
                      </span>
                      <h4 className="text-sm font-bold text-[#111827] mt-0.5">
                        {activeRisk.title}
                      </h4>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-[#FFE4E6] text-[#BE123C] border border-[#FECDD3] shrink-0">
                      {activeRisk.severity}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2.5 text-[10px] font-bold uppercase">
                    <div className="bg-[#FFFFFF] p-2.5 rounded-lg border border-[#E2E8F0]">
                      <span className="text-[#64748B] block">Brand</span>
                      <span className="text-[#635BFF] mt-0.5 block truncate">{activeBrandName}</span>
                    </div>
                    <div className="bg-[#FFFFFF] p-2.5 rounded-lg border border-[#E2E8F0]">
                      <span className="text-[#64748B] block">Source</span>
                      <span className="text-[#111827] mt-0.5 block truncate">{activeRisk.source}</span>
                    </div>
                    <div className="bg-[#FFFFFF] p-2.5 rounded-lg border border-[#E2E8F0]">
                      <span className="text-[#64748B] block">Region</span>
                      <span className="text-[#111827] mt-0.5 block truncate">{activeRisk.region}</span>
                    </div>
                  </div>

                  <p className="bg-[#FFFFFF] p-3 rounded-xl border border-[#E2E8F0] text-xs text-[#111827]">
                    &ldquo;{activeRisk.originalHeadline}&rdquo;
                  </p>

                  <div className="bg-[#EDE9FE]/75 p-3.5 rounded-xl border border-[#DDD6FE] text-xs text-[#111827]">
                    <strong className="text-[#4F46E5] block text-[10px] uppercase tracking-wider mb-1">
                      Recommended Action
                    </strong>
                    {activeRisk.actionImmediate}
                  </div>

                  <div className="flex flex-wrap gap-2 pt-2 border-t border-[#E2E8F0]">
                    {activeRisk.articleUrl && (
                      <a
                        href={activeRisk.articleUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-2 rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] text-[#111827] font-bold text-[10px] uppercase inline-flex items-center gap-1"
                      >
                        Read Source <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setDismissedRisks([...dismissedRisks, activeRisk.title]);
                        showToast('Alert dismissed.');
                      }}
                      className="px-3 py-2 rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] text-[#64748B] hover:text-[#111827] font-bold text-[10px] uppercase inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Dismiss
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!isResolved) {
                          setResolvedRisks([...resolvedRisks, activeRisk.title]);
                          showToast('Alert marked as resolved.');
                        } else {
                          setResolvedRisks(resolvedRisks.filter((r) => r !== activeRisk.title));
                          showToast('Resolution reverted.');
                        }
                      }}
                      className={`px-3 py-2 rounded-xl border font-bold text-[10px] uppercase cursor-pointer ${
                        isResolved
                          ? 'bg-[#CCFBF1] border-[#0D9488] text-[#0F766E]'
                          : 'bg-[#0D9488] border-[#0D9488] text-white'
                      }`}
                    >
                      {isResolved ? 'Resolved' : 'Mark Resolved'}
                    </button>
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!newTaskInput.trim()) return;
                      const tasks = followUpTasks[activeRisk.id] || [];
                      setFollowUpTasks({
                        ...followUpTasks,
                        [activeRisk.id]: [...tasks, newTaskInput.trim()],
                      });
                      setNewTaskInput('');
                      showToast('Follow-up task added.');
                    }}
                    className="flex gap-2 pt-2 border-t border-[#E2E8F0]"
                  >
                    <input
                      type="text"
                      placeholder="Add follow-up task..."
                      value={newTaskInput}
                      onChange={(e) => setNewTaskInput(e.target.value)}
                      className="flex-1 px-3 py-2 rounded-lg bg-[#FFFFFF] border border-[#E2E8F0] text-xs text-[#111827]"
                    />
                    <button
                      type="submit"
                      className="px-3.5 py-2 bg-[#635BFF] hover:bg-[#5249F5] text-white font-bold text-[10px] uppercase rounded-lg cursor-pointer"
                    >
                      Add Task
                    </button>
                  </form>

                  {followUpTasks[activeRisk.id]?.length > 0 && (
                    <ul className="bg-[#FFFFFF] p-3 rounded-xl border border-[#E2E8F0] space-y-1.5 text-xs">
                      {followUpTasks[activeRisk.id].map((task, tidx) => (
                        <li key={tidx} className="flex items-center gap-2 text-[#111827]">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#635BFF]" />
                          <span>{task}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            );
          })()}

        {/* Brand Health Diagnostics (Real Workspace Values Only) */}
        {drawerState.type === 'brand_health' && (
          <div className="space-y-5">
            <div className="bg-[#EDE9FE]/70 p-5 rounded-2xl border border-[#DDD6FE] space-y-3 text-xs text-[#111827]">
              <h4 className="font-bold text-[#4F46E5] uppercase tracking-wide">
                Brand Health Calculation
              </h4>
              <p className="text-[#475569] leading-relaxed">
                Computed directly from the brand&apos;s average sentiment score across monitored
                mentions ({totalSampleCount} records).
              </p>
              <div className="bg-[#FFFFFF] p-3.5 rounded-xl border border-[#E2E8F0] font-mono text-[11px] text-[#4F46E5]">
                Avg Sentiment: {averageSentimentScore.toFixed(2)} → Brand Health: {healthScore}%
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 text-center text-[10px] font-bold uppercase tracking-wider">
              <div className="bg-[#CCFBF1]/60 p-3 rounded-xl border border-[#99F6E4]">
                <span className="text-[#0F766E]">Positive</span>
                <span className="text-[#0F766E] text-lg font-extrabold block mt-1 tabular-nums">
                  {totalSampleCount > 0
                    ? `${Math.round((opportunitiesCount / totalSampleCount) * 100)}%`
                    : '0%'}
                </span>
              </div>
              <div className="bg-[#FEF3C7]/60 p-3 rounded-xl border border-[#FDE68A]">
                <span className="text-[#B45309]">Neutral</span>
                <span className="text-[#B45309] text-lg font-extrabold block mt-1 tabular-nums">
                  {totalSampleCount > 0
                    ? `${Math.round((neutralCount / totalSampleCount) * 100)}%`
                    : '0%'}
                </span>
              </div>
              <div className="bg-[#FFE4E6]/60 p-3 rounded-xl border border-[#FECDD3]">
                <span className="text-[#BE123C]">Negative</span>
                <span className="text-[#BE123C] text-lg font-extrabold block mt-1 tabular-nums">
                  {totalSampleCount > 0
                    ? `${Math.round((risksCount / totalSampleCount) * 100)}%`
                    : '0%'}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Reputation Score History */}
        {drawerState.type === 'reputation_score' && (
          <div className="space-y-5">
            <div className="flex justify-between items-center bg-[#F7F8FC] p-4 rounded-xl border border-[#E2E8F0]">
              <div>
                <span className="text-[10px] text-[#64748B] block uppercase font-bold">
                  News Reputation Score
                </span>
                <span className="text-3xl font-extrabold text-[#111827] tabular-nums">
                  {typeof newsAnalysis?.reputationScore === 'number'
                    ? `${newsAnalysis.reputationScore} / 100`
                    : 'Not evaluated'}
                </span>
              </div>
            </div>

            {timeline.length > 0 && (
              <div className="p-4 bg-[#FFFFFF] rounded-xl border border-[#E2E8F0]">
                <h5 className="font-bold text-xs text-[#64748B] uppercase mb-3">
                  Recorded Sentiment Trajectory
                </h5>
                <SentimentAreaChart data={timeline} />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-xl bg-[#CCFBF1]/50 border border-[#99F6E4] space-y-2">
                <h5 className="font-bold text-[#0F766E] uppercase flex items-center gap-1">
                  <TrendingUp className="h-3.5 w-3.5" /> Positive Highlights
                </h5>
                <ul className="list-disc list-inside text-[#111827] space-y-1">
                  {newsAnalysis?.positiveHighlights?.map((item, i) => (
                    <li key={i}>{item}</li>
                  )) || <li>No notable positive highlights recorded yet.</li>}
                </ul>
              </div>

              <div className="p-4 rounded-xl bg-[#FFE4E6]/50 border border-[#FECDD3] space-y-2">
                <h5 className="font-bold text-[#BE123C] uppercase flex items-center gap-1">
                  <TrendingDown className="h-3.5 w-3.5" /> Negative Highlights
                </h5>
                <ul className="list-disc list-inside text-[#111827] space-y-1">
                  {newsAnalysis?.negativeHighlights?.map((item, i) => (
                    <li key={i}>{item}</li>
                  )) || <li>No notable negative highlights recorded yet.</li>}
                </ul>
              </div>
            </div>
          </div>
        )}

        {/* Confidence Audit */}
        {drawerState.type === 'confidence_score' && (
          <div className="space-y-4">
            <div className="bg-[#EDE9FE]/70 p-5 rounded-2xl border border-[#DDD6FE] space-y-2 text-xs">
              <h4 className="font-bold text-[#4F46E5] uppercase">AI News Analysis Confidence</h4>
              <p className="text-[#475569]">
                Confidence reflects the latest AI evaluation across {newsArticles.length} fetched
                articles.
              </p>
              <p className="text-2xl font-extrabold text-[#635BFF] tabular-nums">
                {typeof newsAnalysis?.confidenceScore === 'number'
                  ? `${Math.round(newsAnalysis.confidenceScore * 100)}%`
                  : 'Pending analysis'}
              </p>
            </div>
          </div>
        )}

        {/* Trending Topics */}
        {drawerState.type === 'trending_topics' &&
          (() => {
            const activeTopic =
              typeof drawerState.data === 'string'
                ? drawerState.data
                : newsAnalysis?.trendingTopics?.[0] || '';
            const matchingArticles = activeTopic
              ? newsArticles.filter(
                  (art) =>
                    art.title?.toLowerCase().includes(activeTopic.toLowerCase()) ||
                    art.description?.toLowerCase().includes(activeTopic.toLowerCase())
                )
              : [];

            return (
              <div className="space-y-4">
                <div className="bg-[#EDE9FE]/70 p-4 rounded-xl border border-[#DDD6FE]">
                  <span className="text-[10px] text-[#64748B] font-bold uppercase block">
                    Topic Focus
                  </span>
                  <h4 className="text-sm font-bold text-[#4F46E5] mt-0.5">
                    {activeTopic ? `#${activeTopic}` : 'No topics extracted yet'}
                  </h4>
                </div>

                {matchingArticles.length === 0 ? (
                  <p className="text-xs text-[#64748B]">
                    No direct news articles match this topic in the current cache.
                  </p>
                ) : (
                  matchingArticles.map((art, idx) => (
                    <div
                      key={idx}
                      className="bg-[#FFFFFF] p-4 rounded-xl border border-[#E2E8F0] space-y-1.5"
                    >
                      <h5 className="text-xs font-bold text-[#111827]">{art.title}</h5>
                      <p className="text-xs text-[#64748B]">{art.description}</p>
                    </div>
                  ))
                )}
              </div>
            );
          })()}

        {/* AI Recommendations */}
        {drawerState.type === 'ai_recommendations' && (
          <div className="space-y-4">
            {(newsAnalysis?.actionableRecommendations || []).length === 0 ? (
              <p className="text-xs text-[#64748B]">
                Run AI News Analysis to generate prioritized action recommendations.
              </p>
            ) : (
              (newsAnalysis?.actionableRecommendations || []).map((rec, idx) => {
                const recId = `rec-card-${idx}`;
                const isChecked = checkedItems[recId] || false;
                return (
                  <div
                    key={idx}
                    className="bg-[#FFFFFF] p-4 rounded-2xl border border-[#E2E8F0] space-y-2"
                  >
                    <label className="flex items-start gap-2.5 cursor-pointer text-xs font-semibold">
                      <button
                        type="button"
                        onClick={() => setCheckedItems({ ...checkedItems, [recId]: !isChecked })}
                        className="mt-0.5 shrink-0 cursor-pointer"
                      >
                        {isChecked ? (
                          <CheckSquare className="h-4 w-4 text-[#635BFF]" />
                        ) : (
                          <Square className="h-4 w-4 text-[#64748B]" />
                        )}
                      </button>
                      <span
                        className={isChecked ? 'line-through text-[#64748B]' : 'text-[#111827]'}
                      >
                        {rec}
                      </span>
                    </label>
                  </div>
                );
              })
            )}
          </div>
        )}

        {newsAnalysis && (
          <div className="border-t border-[#E2E8F0] pt-5">
            <h5 className="font-bold text-xs text-[#4F46E5] uppercase flex items-center gap-1.5 mb-3">
              <Clock className="h-4 w-4" />
              Analysis Audit Timestamp
            </h5>
            <p className="text-xs text-[#64748B] flex items-center gap-2">
              <CheckCircle className="h-3.5 w-3.5 text-[#0D9488]" />
              Last evaluated at{' '}
              {formatOffsetTime(
                newsAnalysis.createdAt ? new Date(newsAnalysis.createdAt) : new Date(),
                0
              )}
            </p>
          </div>
        )}
      </div>
    </Drawer>
  );
};
