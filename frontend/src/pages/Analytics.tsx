/* eslint-disable react-hooks/exhaustive-deps */
import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { 
  Sparkles, 
  RefreshCw, 
  TrendingUp, 
  MapPin, 
  AlertTriangle, 
  ListTodo, 
  CheckCircle,
  Building,
  Target
} from 'lucide-react';
import AIIntelligenceHub from '../components/AIIntelligenceHub';

interface Brand {
  _id: string;
  name: string;
}

interface Recommendation {
  _id?: string;
  title: string;
  description: string;
  priority: 'high' | 'medium' | 'low';
  reason: string;
  suggestedAction: string;
}

interface AIInsightData {
  _id: string;
  brand: string;
  brandHealthScore: number;
  brandHealthSummary: string;
  customerSatisfactionTrend: string;
  positiveVsNegativeTrend: string;
  emergingIssues: string[];
  mostDiscussedTopics: string[];
  mostAffectedLocations: string[];
  topComplaintCategories: string[];
  reputationRiskSummary: string;
  recommendations: Recommendation[];
  generatedAt: string;
}

interface AnalyticsProps {
  focusSection?: 'hub' | 'customer-voice' | 'location' | 'risk' | 'action-plan';
  sectionTitle?: string;
}

const Analytics: React.FC<AnalyticsProps> = ({ focusSection, sectionTitle }) => {
  const [brands, setBrands] = useState<Brand[]>([]);
  const [selectedBrandId, setSelectedBrandId] = useState<string>('');
  const [insights, setInsights] = useState<AIInsightData | null>(null);
  const [loading, setLoading] = useState(true);
  const [regenerating, setRegenerating] = useState(false);
  const [toast, setToast] = useState<{ success: boolean; message: string } | null>(null);

  const showToast = (success: boolean, message: string) => {
    setToast({ success, message });
    setTimeout(() => setToast(null), 4000);
  };

  // Load brands on mount
  useEffect(() => {
    const fetchBrands = async () => {
      try {
        const res = await api.get('/brands');
        if (res.data.success && res.data.data.length > 0) {
          setBrands(res.data.data);
          const savedBrandId = localStorage.getItem('active-brand-id');
          const isValidSaved = savedBrandId && res.data.data.some((b: any) => b._id === savedBrandId);
          setSelectedBrandId(isValidSaved ? savedBrandId : res.data.data[0]._id);
        } else {
          setLoading(false);
        }
      } catch (err) {
        console.error('Failed to load brands:', err);
        setLoading(false);
      }
    };
    fetchBrands();
  }, []);

  // Fetch insights for the selected brand
  const fetchInsights = async (forceRefresh = false) => {
    if (!selectedBrandId) return;
    if (forceRefresh) {
      setRegenerating(true);
    } else {
      setLoading(true);
    }

    try {
      const res = await api.get(`/insights/brand/${selectedBrandId}${forceRefresh ? '?refresh=true' : ''}`);
      if (res.data.success) {
        setInsights(res.data.data);
        if (forceRefresh) {
          showToast(true, 'AI Insights regenerated and cached successfully!');
        }
      }
    } catch (err) {
      console.error('Failed to fetch AI insights:', err);
      showToast(false, 'Failed to retrieve AI insights metrics.');
    } finally {
      setLoading(false);
      setRegenerating(false);
    }
  };

  useEffect(() => {
    fetchInsights(false);
  }, [selectedBrandId]);

  if (brands.length === 0 && !loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center glass-panel p-8">
        <div className="h-14 w-14 rounded-2xl bg-[#F1EDFF] border border-[#6D4AFF]/15 flex items-center justify-center mb-4">
          <Building className="h-7 w-7 text-[#6D4AFF]" />
        </div>
        <h3 className="text-xl font-black text-[#171A2B]">No Brands Configured</h3>
        <p className="text-[#687087] max-w-sm mt-2 text-xs leading-relaxed">
          Create a brand query template first before initiating AI Insights.
        </p>
      </div>
    );
  }

  // Helper to determine health color classes
  const getHealthColorClass = (score: number) => {
    if (score >= 80) return 'text-[#16A36A] border-[#16A36A]/25 bg-[#E8F8F0]';
    if (score >= 50) return 'text-[#C87D0A] border-[#F4A62A]/30 bg-[#FFF8EB]';
    return 'text-[#EF476F] border-[#EF476F]/25 bg-[#FFF0F3]';
  };

  const getPriorityBadge = (p: 'high' | 'medium' | 'low') => {
    const base = "px-2.5 py-0.5 rounded-full text-xxs font-extrabold uppercase tracking-wider border shrink-0";
    switch (p) {
      case 'high':
        return <span className={`${base} bg-[#FFF0F3] text-[#EF476F] border-[#EF476F]/20`}>High</span>;
      case 'medium':
        return <span className={`${base} bg-[#FFF8EB] text-[#C87D0A] border-[#F4A62A]/25`}>Medium</span>;
      case 'low':
      default:
        return <span className={`${base} bg-[#E8F8F0] text-[#16A36A] border-[#16A36A]/20`}>Low</span>;
    }
  };

  return (
    <div className="space-y-6 animate-fade-in text-[#171A2B] font-sans">
      
      {/* Toast notifications */}
      {toast && (
        <div className={`fixed bottom-6 right-6 z-[99999] flex items-center gap-3 px-5 py-3.5 rounded-2xl shadow-lg border transition-all ${
          toast.success 
            ? 'bg-[#E8F8F0] border-[#16A36A]/30 text-[#16A36A]' 
            : 'bg-[#FFF0F3] border-[#EF476F]/30 text-[#EF476F]'
        }`}>
          <CheckCircle className="h-5 w-5" />
          <span className="text-xs font-semibold">{toast.message}</span>
        </div>
      )}

      {sectionTitle && (
        <div className="glass-panel p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h1 className="text-xl font-extrabold text-[#171A2B] tracking-tight">
              {sectionTitle}
            </h1>
            <p className="text-xs text-[#687087] mt-0.5">
              Deep AI diagnostics, reputation risk monitoring, and regional signal breakdowns.
            </p>
          </div>
        </div>
      )}

      {/* Brand Selection & Refresh header */}
      <div className="glass-panel p-6 flex flex-col sm:flex-row justify-between items-center gap-4">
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

        <button
          onClick={() => fetchInsights(true)}
          disabled={loading || regenerating}
          className="px-4 py-2.5 rounded-xl bg-[#6D4AFF] hover:bg-[#5835EB] text-white font-bold text-xs disabled:opacity-40 transition-all flex items-center gap-2 cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${regenerating ? 'animate-spin' : ''}`} />
          {regenerating ? 'Regenerating...' : 'Regenerate AI Insights'}
        </button>
      </div>

      {loading ? (
        <div className="h-64 flex items-center justify-center">
          <div className="animate-spin h-8 w-8 border-4 border-[#6D4AFF] border-t-transparent rounded-full" />
        </div>
      ) : insights ? (
        <div className="space-y-6">

          {/* AI Decision Support & Intelligence Hub */}
          <AIIntelligenceHub brandId={selectedBrandId} focusSection={focusSection} />
          
          {/* Brand Health KPI Block */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            
            {/* Health Score Gauge */}
            <div className="glass-panel p-6 flex flex-col items-center justify-center text-center relative overflow-hidden">
              <span className="text-[10px] font-bold text-[#687087] uppercase tracking-widest mb-3">Overall Brand Health</span>
              <div className={`h-28 w-28 rounded-full border-4 flex flex-col items-center justify-center ${getHealthColorClass(insights.brandHealthScore)}`}>
                <span className="text-3xl font-black">{insights.brandHealthScore}</span>
                <span className="text-[9px] font-bold uppercase tracking-wide">Score</span>
              </div>
              <p className="text-[10px] text-[#687087] mt-4 leading-relaxed font-semibold">
                {insights.brandHealthSummary}
              </p>
            </div>

            {/* Satisfaction and Sentiment Trends */}
            <div className="glass-panel p-6 space-y-4 md:col-span-2">
              <h3 className="font-bold text-sm text-[#171A2B] flex items-center gap-2 pb-2 border-b border-[#E8EAF2]">
                <TrendingUp className="h-4.5 w-4.5 text-[#6D4AFF]" />
                Sentiment &amp; Satisfaction Analysis
              </h3>
              
              <div className="space-y-3 text-xs leading-relaxed">
                <div>
                  <span className="text-[10px] font-extrabold text-[#6D4AFF] uppercase tracking-wider block">Customer Satisfaction Trend</span>
                  <p className="text-[#171A2B] mt-1 font-semibold">{insights.customerSatisfactionTrend}</p>
                </div>
                
                <div className="pt-2 border-t border-[#E8EAF2]">
                  <span className="text-[10px] font-extrabold text-[#6D4AFF] uppercase tracking-wider block">Positive vs Negative Volume</span>
                  <p className="text-[#171A2B] mt-1 font-semibold">{insights.positiveVsNegativeTrend}</p>
                </div>
              </div>
            </div>

          </div>

          {/* AI Metrics Details: Vectors, Locations, and Risks */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            
            {/* Emerging Issues */}
            <div className="glass-panel p-6">
              <span className="text-[10px] font-bold text-[#687087] uppercase tracking-widest block mb-3">Emerging Issues</span>
              {insights.emergingIssues.length === 0 ? (
                <p className="text-xs text-[#687087] italic">No significant emerging issues.</p>
              ) : (
                <ul className="space-y-3">
                  {insights.emergingIssues.map((issueStr, idx) => {
                    let issue = { title: issueStr, mentionCount: 1, priority: 'medium', summary: 'An emerging regional issue.' };
                    try {
                      if (issueStr.startsWith('{')) {
                        issue = JSON.parse(issueStr);
                      }
                    } catch (e) {
                      console.error('Failed to parse emerging issue object', e);
                    }
                    return (
                      <li key={idx} className="flex flex-col gap-1.5 text-[#171A2B] bg-[#F8F9FC] p-3 rounded-lg border border-[#E8EAF2]">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <AlertTriangle className="h-3.5 w-3.5 text-[#F4A62A] shrink-0" />
                            <span className="font-bold text-[#171A2B] truncate text-xxs uppercase tracking-wider">{issue.title}</span>
                          </div>
                          <span className={`text-[8px] font-black uppercase px-1.5 py-0.5 rounded border shrink-0 ${
                            issue.priority === 'high' 
                              ? 'bg-[#FFF0F3] text-[#EF476F] border-[#EF476F]/20' 
                              : issue.priority === 'medium'
                              ? 'bg-[#FFF8EB] text-[#C87D0A] border-[#F4A62A]/25'
                              : 'bg-[#E8F8F0] text-[#16A36A] border-[#16A36A]/20'
                          }`}>
                            {issue.priority}
                          </span>
                        </div>
                        <div className="text-[9px] text-[#687087] font-bold uppercase tracking-wider">
                          Mentions: <strong className="text-[#6D4AFF]">{issue.mentionCount}</strong>
                        </div>
                        <p className="text-[10px] text-[#687087] leading-relaxed font-semibold italic">{issue.summary}</p>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {/* Discussed Topics */}
            <div className="glass-panel p-6">
              <span className="text-[10px] font-bold text-[#687087] uppercase tracking-widest block mb-3">Top Discussed Keywords</span>
              <div className="flex flex-wrap gap-2">
                {insights.mostDiscussedTopics.length === 0 ? (
                  <p className="text-xs text-[#687087] italic">No discussed keywords registered.</p>
                ) : (
                  insights.mostDiscussedTopics.map((topic, idx) => (
                    <span key={idx} className="text-xxs font-extrabold uppercase tracking-wide px-2.5 py-1 rounded-lg bg-[#F1EDFF] text-[#6D4AFF] border border-[#6D4AFF]/15">
                      {topic}
                    </span>
                  ))
                )}
              </div>
            </div>

            {/* Affected Locations */}
            <div className="glass-panel p-6">
              <span className="text-[10px] font-bold text-[#687087] uppercase tracking-widest block mb-3">Affected Locations</span>
              {insights.mostAffectedLocations.length === 0 ? (
                <p className="text-xs text-[#687087] italic">No specific location hot-spots.</p>
              ) : (
                <ul className="space-y-2 text-xs font-semibold">
                  {insights.mostAffectedLocations.map((loc, idx) => (
                    <li key={idx} className="flex items-center gap-2 text-[#171A2B]">
                      <MapPin className="h-3.5 w-3.5 text-[#EF476F] shrink-0" />
                      <span>{loc}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Complaint Categories & Risk summary */}
            <div className="glass-panel p-6 space-y-4">
              <div>
                <span className="text-[10px] font-bold text-[#687087] uppercase tracking-widest block mb-2">Complaint Types</span>
                <div className="flex flex-wrap gap-1">
                  {insights.topComplaintCategories.length === 0 ? (
                    <span className="text-xs text-[#687087] italic">None listed.</span>
                  ) : (
                    insights.topComplaintCategories.map((c, idx) => (
                      <span key={idx} className="bg-[#F8F9FC] border border-[#E8EAF2] px-2 py-0.5 rounded text-[10px] text-[#171A2B]">
                        {c}
                      </span>
                    ))
                  )}
                </div>
              </div>
              <div className="pt-2 border-t border-[#E8EAF2]">
                <span className="text-[10px] font-bold text-[#687087] uppercase tracking-widest block mb-1">Reputation Risk</span>
                <p className="text-[11px] text-[#687087] italic leading-relaxed">{insights.reputationRiskSummary}</p>
              </div>
            </div>

          </div>

          {/* Actionable recommendations and steps */}
          <div className="space-y-4 pt-4">
            <h3 className="font-extrabold text-sm text-[#171A2B] uppercase tracking-wider flex items-center gap-2">
              <ListTodo className="h-4.5 w-4.5 text-[#6D4AFF]" />
              Smart Recommendations
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {insights.recommendations.map((rec, idx) => (
                <div 
                  key={idx}
                  style={{ animationDelay: `${idx * 75}ms` }}
                  className="glass-panel p-6 relative overflow-hidden flex flex-col justify-between hover-lift transition-all duration-300 animate-scale-up hover:border-[#6D4AFF]/35"
                >
                  <div className="space-y-3">
                    <div className="flex justify-between items-start gap-4">
                      <h4 className="font-extrabold text-sm text-[#171A2B] leading-tight">{rec.title}</h4>
                      {getPriorityBadge(rec.priority)}
                    </div>
                    
                    <p className="text-xs text-[#4B5565] leading-relaxed font-semibold">
                      {rec.description}
                    </p>
                    
                    <div className="p-3 rounded-lg bg-[#F8F9FC] border border-[#E8EAF2] text-xxs space-y-1.5 leading-relaxed font-semibold">
                      <p className="text-[#687087]">
                        <strong className="text-[#171A2B] block uppercase tracking-wide text-[9px] mb-1">Observation Reason</strong>
                        {rec.reason}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-[#E8EAF2] flex items-center gap-2 text-xxs text-[#6D4AFF] font-bold">
                    <Target className="h-3.5 w-3.5 text-[#6D4AFF] shrink-0" />
                    <span><strong>Suggested Action:</strong> {rec.suggestedAction}</span>
                  </div>

                </div>
              ))}
            </div>
          </div>

        </div>
      ) : (
        <div className="text-center py-20 glass-panel">
          <Sparkles className="h-12 w-12 text-[#6D4AFF]/60 mx-auto mb-4" />
          <p className="text-xs text-[#687087] font-bold">No AI insights generated yet.</p>
        </div>
      )}

    </div>
  );
};

export default Analytics;
export { Analytics };
