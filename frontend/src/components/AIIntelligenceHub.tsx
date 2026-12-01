/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useState, useEffect } from 'react';
import api from '../services/api';
import {
  Sparkles,
  ShieldAlert,
  Flame,
  Activity,
  Zap,
  MapPin,
  MessageSquare,
  BarChart3,
} from 'lucide-react';

interface AIIntelligenceHubProps {
  brandId: string;
  focusSection?: 'hub' | 'customer-voice' | 'location' | 'risk' | 'action-plan';
  onNavigateMentions?: (filter?: string) => void;
  onOpenReplyComposer?: (mention: any) => void;
}

const AIIntelligenceHub: React.FC<AIIntelligenceHubProps> = ({
  brandId,
  focusSection,
  onNavigateMentions,
  onOpenReplyComposer,
}) => {
  const [actionPlan, setActionPlan] = useState<any[]>([]);
  const [reputationRisk, setReputationRisk] = useState<any>(null);
  const [viralIssues, setViralIssues] = useState<any[]>([]);
  const [locationIntel, setLocationIntel] = useState<any[]>([]);
  const [priorityQueue, setPriorityQueue] = useState<any[]>([]);
  const [customerVoice, setCustomerVoice] = useState<any>(null);
  const [cityMatrix, setCityMatrix] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Active modal / detail filter view states
  const [selectedCityDetail, setSelectedCityDetail] = useState<any | null>(null);

  useEffect(() => {
    if (!brandId) return;
    fetchIntelligenceData();
  }, [brandId]);

  useEffect(() => {
    if (loading || !focusSection || focusSection === 'hub') return;
    const sectionMap: Record<string, string> = {
      risk: 'hub-risk',
      'action-plan': 'hub-action-plan',
      location: 'hub-location',
      'customer-voice': 'hub-customer-voice',
    };
    const targetId = sectionMap[focusSection];
    if (!targetId) return;
    const timer = window.setTimeout(() => {
      document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 120);
    return () => window.clearTimeout(timer);
  }, [loading, focusSection]);

  const fetchIntelligenceData = async () => {
    setLoading(true);
    try {
      const [
        planRes,
        riskRes,
        viralRes,
        locRes,
        prioRes,
        voiceRes,
        matrixRes,
      ] = await Promise.allSettled([
        api.get(`/analytics/action-plan?brandId=${brandId}`),
        api.get(`/analytics/reputation-risk?brandId=${brandId}`),
        api.get(`/analytics/viral-issues?brandId=${brandId}`),
        api.get(`/analytics/location-intelligence?brandId=${brandId}`),
        api.get(`/analytics/priority-queue?brandId=${brandId}`),
        api.get(`/analytics/customer-voice?brandId=${brandId}`),
        api.get(`/analytics/city-platform-matrix?brandId=${brandId}`),
      ]);

      if (planRes.status === 'fulfilled') setActionPlan(planRes.value.data.data || []);
      if (riskRes.status === 'fulfilled') setReputationRisk(riskRes.value.data.data || null);
      if (viralRes.status === 'fulfilled') setViralIssues(viralRes.value.data.data || []);
      if (locRes.status === 'fulfilled') setLocationIntel(locRes.value.data.data || []);
      if (prioRes.status === 'fulfilled') setPriorityQueue(prioRes.value.data.data || []);
      if (voiceRes.status === 'fulfilled') setCustomerVoice(voiceRes.value.data.data || null);
      if (matrixRes.status === 'fulfilled') setCityMatrix(matrixRes.value.data.data || []);
    } catch (err) {
      console.error('Failed to load AI intelligence data:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="p-8 text-center glass-panel animate-pulse">
        <Sparkles className="h-8 w-8 text-[#6D4AFF] mx-auto animate-spin mb-3" />
        <h4 className="font-bold text-sm text-[#687087]">Synthesizing AI Decision Intelligence...</h4>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-fade-in">
      
      {/* TOP ROW: REPUTATION RISK RADAR & VIRAL ISSUE DETECTOR */}
      <div
        id="hub-risk"
        className={`grid grid-cols-1 lg:grid-cols-2 gap-6 rounded-3xl ${
          focusSection === 'risk' ? 'ring-2 ring-[#6D4AFF]/25 p-1' : ''
        }`}
      >
        
        {/* REPUTATION RISK RADAR */}
        {reputationRisk && (
          <div className="glass-panel p-6 relative overflow-hidden">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-5 w-5 text-[#EF476F]" />
                <h3 className="font-black text-sm uppercase tracking-wider text-[#171A2B]">
                  Reputation Risk Radar
                </h3>
              </div>
              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-widest ${
                reputationRisk.level === 'CRITICAL' ? 'bg-[#FFF0F3] text-[#EF476F] border border-[#EF476F]/25' :
                reputationRisk.level === 'HIGH' ? 'bg-[#FFF8EB] text-[#C87D0A] border border-[#F4A62A]/25' :
                'bg-[#E8F8F0] text-[#16A36A] border border-[#16A36A]/25'
              }`}>
                {reputationRisk.level} RISK
              </span>
            </div>

            <div className="flex items-center gap-6 my-4">
              <div className="text-4xl font-black tracking-tight text-[#171A2B] flex items-baseline gap-1">
                <span>{reputationRisk.riskScore}</span>
                <span className="text-xs text-[#687087] font-bold">/100</span>
              </div>

              <div className="flex-1 space-y-1.5">
                <div className="w-full h-3 rounded-full bg-[#F1F3F9] overflow-hidden flex">
                  <div
                    style={{ width: `${reputationRisk.riskScore}%` }}
                    className={`h-full transition-all duration-500 ${
                      reputationRisk.riskScore > 75 ? 'bg-[#EF476F]' :
                      reputationRisk.riskScore > 50 ? 'bg-[#F4A62A]' : 'bg-[#16A36A]'
                    }`}
                  />
                </div>
                <p className="text-xxs text-[#687087] font-bold truncate">
                  Top Risk Driver: <span className="text-[#171A2B]">{reputationRisk.topDriver}</span>
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-3 border-t border-[#E8EAF2] text-center">
              <div className="p-2 rounded-xl bg-[#F8F9FC] border border-[#E8EAF2]">
                <p className="text-[9px] font-bold uppercase text-[#687087]">Negative Ratio</p>
                <p className="text-xs font-black text-[#EF476F] mt-0.5">{reputationRisk.breakdown?.negativeRatio}</p>
              </div>
              <div className="p-2 rounded-xl bg-[#F8F9FC] border border-[#E8EAF2]">
                <p className="text-[9px] font-bold uppercase text-[#687087]">Critical Ratio</p>
                <p className="text-xs font-black text-[#C87D0A] mt-0.5">{reputationRisk.breakdown?.criticalRatio}</p>
              </div>
              <div className="p-2 rounded-xl bg-[#F8F9FC] border border-[#E8EAF2]">
                <p className="text-[9px] font-bold uppercase text-[#687087]">Spam/Fake</p>
                <p className="text-xs font-black text-[#6D4AFF] mt-0.5">{reputationRisk.breakdown?.fakeRatio}</p>
              </div>
            </div>
          </div>
        )}

        {/* VIRAL ISSUE DETECTOR */}
        <div className="glass-panel p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Flame className="h-5 w-5 text-[#F4A62A]" />
              <h3 className="font-black text-sm uppercase tracking-wider text-[#171A2B]">
                Viral Issue Detector
              </h3>
            </div>
            <span className="text-[10px] font-bold uppercase tracking-widest text-[#687087]">
              Rapid Growth Monitor
            </span>
          </div>

          {viralIssues.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#687087] font-bold">
              No viral negative spikes detected in the active dataset.
            </div>
          ) : (
            <div className="space-y-3">
              {viralIssues.map((v) => (
                <div key={v.id} className="p-3.5 rounded-2xl bg-[#FFF0F3] border border-[#EF476F]/20 flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-black text-[#EF476F]">{v.hashtag}</span>
                      <span className="px-2 py-0.5 rounded text-[9px] font-black bg-white text-[#EF476F] border border-[#EF476F]/20">
                        {v.growth}
                      </span>
                    </div>
                    <p className="text-[10px] text-[#687087] font-semibold mt-1">
                      {v.mentionsCount} Mentions • {v.negativePercent} • Top City: <strong className="text-[#171A2B]">{v.topCity}</strong>
                    </p>
                  </div>

                  <button
                    onClick={() => onNavigateMentions && onNavigateMentions(v.hashtag)}
                    className="px-3 py-1.5 rounded-xl bg-[#EF476F] hover:bg-[#DB375E] text-white font-extrabold text-xxs uppercase tracking-wider transition-all cursor-pointer"
                  >
                    View Issue
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

      </div>

      {/* AI ACTION PLAN */}
      <div
        id="hub-action-plan"
        className={`glass-panel p-6 ${
          focusSection === 'action-plan' ? 'ring-2 ring-[#6D4AFF]/25' : ''
        }`}
      >
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2">
            <Zap className="h-5 w-5 text-[#6D4AFF]" />
            <h3 className="font-black text-sm uppercase tracking-wider text-[#171A2B]">
              AI Action Plan (Data-Driven Recommendations)
            </h3>
          </div>
          <span className="text-xxs font-bold text-[#687087] uppercase tracking-widest">
            {actionPlan.length} Recommended Actions
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {actionPlan.map((act) => (
            <div key={act.id} className="p-4 rounded-2xl bg-[#F8F9FC] border border-[#E8EAF2] flex flex-col justify-between space-y-3">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider ${
                    act.priority === 'CRITICAL' ? 'bg-[#FFF0F3] text-[#EF476F] border border-[#EF476F]/25' :
                    act.priority === 'HIGH' ? 'bg-[#FFF8EB] text-[#C87D0A] border border-[#F4A62A]/25' :
                    'bg-[#F1EDFF] text-[#6D4AFF] border border-[#6D4AFF]/20'
                  }`}>
                    {act.priority}
                  </span>
                  <span className="text-[10px] font-bold text-[#687087]">ID: {act.id}</span>
                </div>

                <h4 className="font-extrabold text-xs text-[#171A2B]">{act.title}</h4>
                <p className="text-xxs text-[#4B5565] mt-1 leading-relaxed">{act.reason}</p>
                
                <div className="mt-2.5 p-2 rounded-xl bg-white border border-[#E8EAF2] text-xxs text-[#171A2B] italic">
                  "{act.evidence}"
                </div>
              </div>

              <div className="pt-2 border-t border-[#E8EAF2] flex items-center justify-between gap-2">
                <span className="text-[9px] font-extrabold text-[#6D4AFF] uppercase tracking-wider">
                  Action: {act.recommendedAction.substring(0, 35)}...
                </span>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => onNavigateMentions && onNavigateMentions(act.title)}
                    className="px-2.5 py-1 rounded-lg bg-[#6D4AFF] hover:bg-[#5835EB] text-white text-xxs font-bold transition-all cursor-pointer"
                  >
                    View Mentions
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* INDIA LOCATION INTELLIGENCE & CITY MATRIX */}
      <div
        id="hub-location"
        className={`grid grid-cols-1 lg:grid-cols-3 gap-6 rounded-3xl ${
          focusSection === 'location' ? 'ring-2 ring-[#6D4AFF]/25 p-1' : ''
        }`}
      >
        
        {/* INDIA LOCATION INTELLIGENCE */}
        <div className="lg:col-span-2 glass-panel p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <MapPin className="h-5 w-5 text-[#6D4AFF]" />
              <h3 className="font-black text-sm uppercase tracking-wider text-[#171A2B]">
                India Location Intelligence (Brand Impact by City)
              </h3>
            </div>
            <span className="text-xxs font-bold text-[#687087] uppercase tracking-widest">
              Click City to Drill Down
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
            {locationIntel.map((loc) => (
              <div
                key={loc.city}
                onClick={() => setSelectedCityDetail(loc)}
                className="p-4 rounded-2xl bg-[#F8F9FC] border border-[#E8EAF2] hover:border-[#6D4AFF]/45 cursor-pointer transition-all hover:bg-white"
              >
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-black text-xs text-[#171A2B]">{loc.city}</h4>
                  <span className="text-[9px] text-[#687087] uppercase font-bold">{loc.state}</span>
                </div>

                <div className="space-y-1.5 text-xxs font-bold">
                  <div className="flex justify-between text-[#16A36A]">
                    <span>Health Index:</span>
                    <span>{loc.healthScore}%</span>
                  </div>
                  <div className="flex justify-between text-[#EF476F]">
                    <span>Reputation Risk:</span>
                    <span>{loc.riskScore}%</span>
                  </div>
                </div>

                <div className="mt-3 pt-2 border-t border-[#E8EAF2] text-[9px] text-[#687087] font-bold flex justify-between">
                  <span>{loc.total} Mentions</span>
                  <span className="text-[#6D4AFF]">Inspect →</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* PLATFORM X CITY MATRIX */}
        <div className="glass-panel p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-[#6D4AFF]" />
              <h3 className="font-black text-sm uppercase tracking-wider text-[#171A2B]">
                City × Platform Matrix
              </h3>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xxs border-collapse">
              <thead>
                <tr className="border-b border-[#E8EAF2] text-[#687087] font-bold uppercase">
                  <th className="py-2 px-1">City</th>
                  <th className="py-2 px-1">Twitter</th>
                  <th className="py-2 px-1">Insta</th>
                  <th className="py-2 px-1">Reviews</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8EAF2] font-mono">
                {cityMatrix.map((row) => (
                  <tr key={row.city} className="hover:bg-[#F8F9FC]">
                    <td className="py-2 px-1 font-sans font-bold text-[#171A2B]">{row.city}</td>
                    <td className={`py-2 px-1 font-black ${row.twitter >= 70 ? 'text-[#16A36A]' : 'text-[#C87D0A]'}`}>{row.twitter}%</td>
                    <td className={`py-2 px-1 font-black ${row.instagram >= 70 ? 'text-[#16A36A]' : 'text-[#C87D0A]'}`}>{row.instagram}%</td>
                    <td className={`py-2 px-1 font-black ${row.google_reviews >= 70 ? 'text-[#16A36A]' : 'text-[#C87D0A]'}`}>{row.google_reviews}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

      </div>

      {/* SMART PRIORITY QUEUE & CUSTOMER VOICE */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* SMART PRIORITY QUEUE */}
        <div className="glass-panel p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Activity className="h-5 w-5 text-[#EF476F]" />
              <h3 className="font-black text-sm uppercase tracking-wider text-[#171A2B]">
                Top Actions Required (Smart Priority Queue)
              </h3>
            </div>
          </div>

          <div className="space-y-3">
            {priorityQueue.map((m, idx) => (
              <div key={m._id} className="p-3.5 rounded-2xl bg-[#F8F9FC] border border-[#E8EAF2] flex items-center justify-between gap-3">
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-black text-[#687087]">#{idx + 1}</span>
                    <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase ${
                      m.priority === 'critical' ? 'bg-[#FFF0F3] text-[#EF476F]' : 'bg-[#FFF8EB] text-[#C87D0A]'
                    }`}>
                      {m.priority || 'high'}
                    </span>
                    <span className="text-xxs font-bold text-[#687087]">@{m.author}</span>
                  </div>
                  <p className="text-xs text-[#171A2B] font-medium truncate">{m.content}</p>
                </div>

                <button
                  onClick={() => onOpenReplyComposer && onOpenReplyComposer(m)}
                  className="px-3 py-1.5 rounded-xl bg-[#6D4AFF] hover:bg-[#5835EB] text-white font-extrabold text-xxs uppercase tracking-wider transition-all shrink-0 cursor-pointer"
                >
                  Reply
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* CUSTOMER VOICE HIGHLIGHTS */}
        {customerVoice && (
          <div
            id="hub-customer-voice"
            className={`glass-panel p-6 ${
              focusSection === 'customer-voice' ? 'ring-2 ring-[#6D4AFF]/25' : ''
            }`}
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <MessageSquare className="h-5 w-5 text-[#6D4AFF]" />
                <h3 className="font-black text-sm uppercase tracking-wider text-[#171A2B]">
                  Customer Voice (Representative Mentions)
                </h3>
              </div>
            </div>

            <div className="space-y-3">
              {customerVoice.mostPositive && (
                <div className="p-3.5 rounded-2xl bg-[#E8F8F0] border border-[#16A36A]/20">
                  <span className="text-[9px] font-black text-[#16A36A] uppercase tracking-widest block mb-1">Most Positive Review</span>
                  <p className="text-xs text-[#171A2B] italic">"{customerVoice.mostPositive.content}"</p>
                  <p className="text-[10px] text-[#687087] font-bold mt-1">— @{customerVoice.mostPositive.author}</p>
                </div>
              )}

              {customerVoice.mostNegative && (
                <div className="p-3.5 rounded-2xl bg-[#FFF0F3] border border-[#EF476F]/20">
                  <span className="text-[9px] font-black text-[#EF476F] uppercase tracking-widest block mb-1">Most Critical Feedback</span>
                  <p className="text-xs text-[#171A2B] italic">"{customerVoice.mostNegative.content}"</p>
                  <p className="text-[10px] text-[#687087] font-bold mt-1">— @{customerVoice.mostNegative.author}</p>
                </div>
              )}
            </div>
          </div>
        )}

      </div>

      {/* CITY DETAIL DRILL DOWN MODAL */}
      {selectedCityDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#171A2B]/35 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-lg bg-white border border-[#E8EAF2] rounded-2xl p-6 space-y-4 shadow-xl">
            <div className="flex justify-between items-center pb-3 border-b border-[#E8EAF2]">
              <h3 className="text-lg font-black text-[#171A2B]">{selectedCityDetail.city} Intelligence Breakdown</h3>
              <button onClick={() => setSelectedCityDetail(null)} className="text-[#687087] hover:text-[#171A2B] font-black text-sm cursor-pointer">✕</button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-[#F8F9FC] border border-[#E8EAF2]">
                <p className="text-[10px] font-bold text-[#687087]">Health Index</p>
                <p className="text-base font-black text-[#16A36A]">{selectedCityDetail.healthScore}%</p>
              </div>
              <div className="p-3 rounded-xl bg-[#F8F9FC] border border-[#E8EAF2]">
                <p className="text-[10px] font-bold text-[#687087]">Reputation Risk</p>
                <p className="text-base font-black text-[#EF476F]">{selectedCityDetail.riskScore}%</p>
              </div>
            </div>

            <div>
              <p className="text-xs font-extrabold text-[#171A2B] mb-2">Trending Regional Hashtags:</p>
              <div className="flex flex-wrap gap-1.5">
                {selectedCityDetail.uniqueHashtags?.map((h: string) => (
                  <span key={h} className="px-2 py-1 rounded bg-[#F1EDFF] text-[#6D4AFF] text-xxs font-mono font-bold border border-[#6D4AFF]/15">
                    {h}
                  </span>
                ))}
              </div>
            </div>

            <button
              onClick={() => setSelectedCityDetail(null)}
              className="w-full py-2.5 rounded-xl bg-[#F8F9FC] border border-[#E8EAF2] text-[#171A2B] text-xs font-extrabold hover:bg-[#F1EDFF] transition-all cursor-pointer"
            >
              Close Breakdown
            </button>
          </div>
        </div>
      )}

    </div>
  );
};

export default AIIntelligenceHub;
