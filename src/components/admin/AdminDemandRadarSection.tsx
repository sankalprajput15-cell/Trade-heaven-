import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Radar,
  RefreshCw,
  Rocket,
  Search,
  Sparkles,
  AlertCircle,
} from 'lucide-react';
import { useNotifications } from '../../context/NotificationContext';

interface SearchTermRow {
  normalizedQuery: string;
  displayQuery: string;
  searchScope: string;
  searchCount: number;
  zeroResultCount: number;
  lastResultCount: number;
  matchingEntitiesCount?: number;
  promotedSlug?: string | null;
  lastSearchedAt?: string;
}

interface PromotedHubRow {
  slug: string;
  title: string;
  h1: string;
  topicKeyword: string;
  category?: string;
  status: string;
  matchingCount?: number;
  canonicalPath?: string;
  updatedAt?: string;
}

interface DemandRadarPayload {
  topSearched: SearchTermRow[];
  zeroResultGaps: SearchTermRow[];
  readyToPromote: SearchTermRow[];
  promotedHubs: PromotedHubRow[];
  autoPromoteEnabled: boolean;
}

interface AdminDemandRadarSectionProps {
  getAdminBearerToken: () => string;
}

export const AdminDemandRadarSection: React.FC<AdminDemandRadarSectionProps> = ({
  getAdminBearerToken,
}) => {
  const { addNotification } = useNotifications();
  const [data, setData] = useState<DemandRadarPayload | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [promotingQuery, setPromotingQuery] = useState<string | null>(null);
  const [isSavingToggle, setIsSavingToggle] = useState(false);

  const loadRadar = useCallback(async () => {
    const token = getAdminBearerToken();
    if (!token) return;
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api.php?action=demand_radar', {
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
        cache: 'no-store',
      });
      if (res.status === 401) {
        setErrorMsg('Admin JWT verification required (HTTP 401). Sign in again to access Demand Radar.');
        setData(null);
        return;
      }
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || `Failed to load Demand Radar (HTTP ${res.status})`);
      }
      setData({
        topSearched: Array.isArray(json.topSearched) ? json.topSearched : [],
        zeroResultGaps: Array.isArray(json.zeroResultGaps) ? json.zeroResultGaps : [],
        readyToPromote: Array.isArray(json.readyToPromote) ? json.readyToPromote : [],
        promotedHubs: Array.isArray(json.promotedHubs) ? json.promotedHubs : [],
        autoPromoteEnabled: Boolean(json.autoPromoteEnabled),
      });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to load Demand Radar right now.');
    } finally {
      setIsLoading(false);
    }
  }, [getAdminBearerToken]);

  useEffect(() => {
    void loadRadar();
  }, [loadRadar]);

  const handlePromote = async (row: SearchTermRow) => {
    const token = getAdminBearerToken();
    if (!token) return;
    setPromotingQuery(row.normalizedQuery);
    setErrorMsg(null);
    try {
      const slug = row.normalizedQuery
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
      const res = await fetch('/api.php?action=promote_hub', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          slug,
          topicKeyword: row.displayQuery,
          title: `${row.displayQuery} Wholesale Suppliers & RFQs | Trade Heaven`,
          h1: `${row.displayQuery} — Wholesale Suppliers, Specs & Buyer RFQs`,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || `Unable to promote hub (HTTP ${res.status})`);
      }
      addNotification({
        title: 'Dedicated Hub Published',
        message: `/hub/${json.hub?.slug || slug} is now live (${json.hub?.status || 'active'}) and queued for sitemap & IndexNow.`,
        type: 'SUCCESS',
      });
      await loadRadar();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to publish hub.');
    } finally {
      setPromotingQuery(null);
    }
  };

  const handleToggleAutoPromote = async (nextVal: boolean) => {
    const token = getAdminBearerToken();
    if (!token) return;
    setIsSavingToggle(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api.php?action=toggle_auto_promote_hubs', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ autoPromoteEnabled: nextVal }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || `Toggle failed (HTTP ${res.status})`);
      }
      setData((prev) => (prev ? { ...prev, autoPromoteEnabled: Boolean(json.autoPromoteEnabled) } : prev));
      addNotification({
        title: 'Auto-Promote Setting Saved',
        message: nextVal
          ? 'Safe auto-promote enabled (requires >= 5 searches AND >= 3 matching approved listings).'
          : 'Auto-promote paused. Hubs publish on manual click only.',
        type: 'SYSTEM',
      });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to update auto-promote setting.');
    } finally {
      setIsSavingToggle(false);
    }
  };

  return (
    <div className="rounded-lg border border-blue-200 bg-white overflow-hidden">
      <div className="px-4 py-3 bg-blue-50/70 border-b border-blue-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h4 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
            <Radar className="w-4 h-4 text-blue-700" />
            <span>Search Demand Radar &amp; Hub Promoter</span>
          </h4>
          <p className="text-[11px] text-slate-600 mt-0.5">
            Live bot-filtered search logs, zero-result sourcing gaps, and one-click promotion to full-SSR hubs in <code className="font-mono">sitemap.php</code>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <label className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-md bg-white border border-slate-300 text-[11px] font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              disabled={isSavingToggle || !data}
              checked={Boolean(data?.autoPromoteEnabled)}
              onChange={(e) => void handleToggleAutoPromote(e.target.checked)}
              className="rounded border-slate-300 text-blue-700"
            />
            <span>Safe Auto-Promote (5+ searches &amp; 3+ listings)</span>
          </label>
          <button
            type="button"
            disabled={isLoading}
            onClick={() => void loadRadar()}
            className="px-3 py-1.5 rounded-md bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="px-4 py-2.5 bg-red-50 border-b border-red-200 text-xs text-red-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {!data ? (
        <div className="p-4 text-xs text-slate-500">
          {isLoading ? 'Loading Demand Radar...' : 'Sign in as an authorized administrator to inspect live search demand logs.'}
        </div>
      ) : (
        <div className="p-4 space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* 1. Top Searched Terms */}
            <div className="rounded-lg border border-slate-200 bg-slate-50/40 overflow-hidden">
              <div className="px-3 py-2 bg-slate-100/80 border-b border-slate-200 text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Search className="w-3.5 h-3.5 text-blue-600" />
                <span>Top Searched Terms ({data.topSearched.length})</span>
              </div>
              {data.topSearched.length === 0 ? (
                <p className="p-3 text-xs text-slate-500">No verified human searches recorded yet.</p>
              ) : (
                <ul className="divide-y divide-slate-100 text-xs max-h-60 overflow-y-auto">
                  {data.topSearched.map((r) => (
                    <li key={r.normalizedQuery} className="px-3 py-2 flex items-center justify-between gap-2 bg-white">
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900 truncate">{r.displayQuery}</div>
                        <div className="text-[10px] text-slate-500 font-mono">
                          {r.searchScope} · last {r.lastResultCount} results
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-800 font-mono font-bold tabular-nums shrink-0">
                        {r.searchCount}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* 2. Top Zero-Result Gaps */}
            <div className="rounded-lg border border-amber-200 bg-amber-50/20 overflow-hidden">
              <div className="px-3 py-2 bg-amber-50 border-b border-amber-200 text-xs font-bold text-amber-950">
                Top Zero-Result Gaps ({data.zeroResultGaps.length})
              </div>
              {data.zeroResultGaps.length === 0 ? (
                <p className="p-3 text-xs text-slate-500">No zero-result gaps logged yet.</p>
              ) : (
                <ul className="divide-y divide-amber-100 text-xs max-h-60 overflow-y-auto">
                  {data.zeroResultGaps.map((r) => (
                    <li key={r.normalizedQuery} className="px-3 py-2 flex items-center justify-between gap-2 bg-white">
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900 truncate">{r.displayQuery}</div>
                        <div className="text-[10px] text-amber-700">Onboard suppliers or products</div>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-mono font-bold tabular-nums shrink-0">
                        {r.zeroResultCount}× empty
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* 3. Ready-to-Promote Hubs */}
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/20 overflow-hidden">
              <div className="px-3 py-2 bg-emerald-50 border-b border-emerald-200 text-xs font-bold text-emerald-950 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-emerald-700" />
                <span>Ready-to-Promote Hubs ({data.readyToPromote.length})</span>
              </div>
              {data.readyToPromote.length === 0 ? (
                <p className="p-3 text-xs text-slate-500">No new keywords with 2+ matching listings yet.</p>
              ) : (
                <ul className="divide-y divide-emerald-100 text-xs max-h-60 overflow-y-auto">
                  {data.readyToPromote.map((r) => (
                    <li key={r.normalizedQuery} className="px-3 py-2.5 flex items-center justify-between gap-2 bg-white">
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900 truncate">{r.displayQuery}</div>
                        <div className="text-[10px] text-emerald-700 font-mono">
                          {r.matchingEntitiesCount ?? r.lastResultCount} matches · {r.searchCount} searches
                        </div>
                      </div>
                      {r.promotedSlug ? (
                        <a
                          href={`/hub/${r.promotedSlug}`}
                          target="_blank"
                          rel="noopener"
                          className="text-[11px] font-semibold text-emerald-700 inline-flex items-center gap-1 shrink-0 hover:underline"
                        >
                          <CheckCircle2 className="w-3 h-3" /> Live
                        </a>
                      ) : (
                        <button
                          type="button"
                          disabled={promotingQuery === r.normalizedQuery}
                          onClick={() => void handlePromote(r)}
                          className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-[11px] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 shrink-0"
                        >
                          <Rocket className="w-3 h-3" />
                          <span>{promotingQuery === r.normalizedQuery ? 'Publishing…' : 'Publish Dedicated Hub'}</span>
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Active Promoted Hubs */}
          {data.promotedHubs.length > 0 && (
            <div className="rounded-lg border border-slate-200 overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <tr>
                    <th className="px-3 py-2">Hub Path</th>
                    <th className="px-3 py-2">Keyword</th>
                    <th className="px-3 py-2 text-center">Matches</th>
                    <th className="px-3 py-2 text-center">Indexing Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.promotedHubs.map((h) => (
                    <tr key={h.slug}>
                      <td className="px-3 py-2 font-mono">
                        <a
                          href={h.canonicalPath || `/hub/${h.slug}`}
                          target="_blank"
                          rel="noopener"
                          className="text-blue-700 hover:underline inline-flex items-center gap-1"
                        >
                          {h.canonicalPath || `/hub/${h.slug}`}
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </td>
                      <td className="px-3 py-2 font-medium text-slate-900">{h.topicKeyword}</td>
                      <td className="px-3 py-2 text-center font-mono tabular-nums">{h.matchingCount ?? 0}</td>
                      <td className="px-3 py-2 text-center">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded font-mono text-[10px] font-bold ${
                            h.status === 'active'
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              : 'bg-amber-50 text-amber-800 border border-amber-200'
                          }`}
                        >
                          {h.status === 'active' ? 'index, follow' : 'noindex, follow (<2)'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
