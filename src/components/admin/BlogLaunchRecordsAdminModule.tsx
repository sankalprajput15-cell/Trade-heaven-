import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Database,
  ExternalLink,
  Globe,
  RefreshCw,
  Search,
  Settings2,
} from 'lucide-react';
import { B2BBlogPost, BlogTargetRegion, DEMO_B2B_BLOG_POSTS } from '../../data/b2bBlogDemoData';
import {
  BlogDataSourceMode,
  DEFAULT_BLOG_API_BASE,
  fetchBlogPostsFromPhpApi,
  fetchLocalPublishedBlogPosts,
  getSavedBlogApiBase,
  getSavedBlogDataSourceMode,
  mergeBlogPostLists,
  saveBlogConfig,
  triggerAutoBloggerRun,
} from '../../utils/blogConfigService';

interface BlogLaunchRecordsAdminModuleProps {
  onOpenBlogArticle?: (slug: string) => void;
  onOpenBlogPortal?: () => void;
}

type RegionFilter = 'All' | BlogTargetRegion;
const REGION_FILTERS: RegionFilter[] = ['All', 'USA', 'Canada', 'Europe', 'Global'];

function formatLaunchLocalDateTime(rawDate: string): string {
  try {
    const d = new Date(rawDate);
    if (Number.isNaN(d.getTime())) return rawDate;
    return d.toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    });
  } catch {
    return rawDate;
  }
}

function formatLaunchUtcTimestamp(rawDate: string): string {
  try {
    const d = new Date(rawDate);
    if (Number.isNaN(d.getTime())) return rawDate;
    return d.toISOString().replace('T', ' ').replace(/\.\d+Z$/, ' UTC');
  } catch {
    return rawDate;
  }
}

export const BlogLaunchRecordsAdminModule: React.FC<BlogLaunchRecordsAdminModuleProps> = ({
  onOpenBlogArticle,
  onOpenBlogPortal,
}) => {
  const [dataSourceMode, setDataSourceMode] = useState<BlogDataSourceMode>(() =>
    getSavedBlogDataSourceMode()
  );
  const [apiBaseUrl, setApiBaseUrl] = useState<string>(() => getSavedBlogApiBase());
  const [showApiConfig, setShowApiConfig] = useState<boolean>(false);
  const [livePosts, setLivePosts] = useState<B2BBlogPost[]>([]);
  const [isLoadingLive, setIsLoadingLive] = useState<boolean>(false);
  const [isRunningBlogger, setIsRunningBlogger] = useState<boolean>(false);
  const [bloggerStatusMsg, setBloggerStatusMsg] = useState<string | null>(null);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [regionFilter, setRegionFilter] = useState<RegionFilter>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const syncLiveRecords = async (overrideBase?: string) => {
    const targetBase = (overrideBase || apiBaseUrl || DEFAULT_BLOG_API_BASE).trim();
    setIsLoadingLive(true);
    setLiveError(null);
    try {
      const posts =
        dataSourceMode === 'LIVE_PHP'
          ? await fetchBlogPostsFromPhpApi(targetBase)
          : await fetchLocalPublishedBlogPosts();
      setLivePosts(posts);
      setLastSyncedAt(new Date().toISOString());
    } catch (err: any) {
      setLiveError(
        err?.message ||
          'Unable to reach live PHP API endpoint. Verify get_blogs.php deployment and CORS headers.'
      );
    } finally {
      setIsLoadingLive(false);
    }
  };

  useEffect(() => {
    void syncLiveRecords(apiBaseUrl);
  }, [dataSourceMode]);

  const handleRunAutoBloggerNow = async () => {
    setIsRunningBlogger(true);
    setBloggerStatusMsg(null);
    setLiveError(null);
    try {
      const res = await triggerAutoBloggerRun();
      if (Array.isArray(res.blogs) && res.blogs.length > 0) {
        setLivePosts(res.blogs);
      } else {
        await syncLiveRecords(apiBaseUrl);
      }
      setLastSyncedAt(new Date().toISOString());
      setBloggerStatusMsg(
        res.latest
          ? `Published new B2B guide: "${res.latest.title}" (/blog/${res.latest.slug})`
          : 'Auto-blogger completed cleanly.'
      );
    } catch (err: any) {
      setLiveError(err?.message || 'Failed to run auto_blogger.py');
    } finally {
      setIsRunningBlogger(false);
    }
  };

  const handleSwitchMode = (nextMode: BlogDataSourceMode) => {
    setDataSourceMode(nextMode);
    saveBlogConfig(nextMode, apiBaseUrl);
    if (nextMode === 'LIVE_PHP') {
      void syncLiveRecords(apiBaseUrl);
    } else {
      setLiveError(null);
    }
  };

  const handleSaveApiConfig = () => {
    saveBlogConfig('LIVE_PHP', apiBaseUrl);
    setDataSourceMode('LIVE_PHP');
    void syncLiveRecords(apiBaseUrl);
  };

  const activeRecords = useMemo(() => {
    const raw =
      livePosts.length > 0 ? mergeBlogPostLists(livePosts, DEMO_B2B_BLOG_POSTS) : DEMO_B2B_BLOG_POSTS;
    return [...raw].sort((a, b) => {
      const ta = new Date(a.published_at).getTime() || 0;
      const tb = new Date(b.published_at).getTime() || 0;
      return tb - ta;
    });
  }, [livePosts]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeRecords.filter((rec) => {
      if (regionFilter !== 'All' && rec.target_region !== regionFilter) return false;
      if (!q) return true;
      return (
        rec.title.toLowerCase().includes(q) ||
        rec.slug.toLowerCase().includes(q) ||
        rec.primary_keyword.toLowerCase().includes(q) ||
        rec.target_region.toLowerCase().includes(q)
      );
    });
  }, [activeRecords, regionFilter, searchQuery]);

  const latestRecord = activeRecords[0] || null;
  const regionBreakdown = useMemo(() => {
    const counts: Record<BlogTargetRegion, number> = {
      USA: 0,
      Canada: 0,
      Europe: 0,
      Global: 0,
    };
    activeRecords.forEach((r) => {
      counts[r.target_region] = (counts[r.target_region] || 0) + 1;
    });
    return counts;
  }, [activeRecords]);

  return (
    <div className="space-y-6">
      {/* Header & Admin-only Source Controls */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#1D4ED8] mb-1">
              <BookOpen className="w-4 h-4" />
              Admin Blog Publishing Audit Log
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
              Launched B2B Blog Records &amp; Release Timestamps
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              Admin-only view of all launched Trade Heaven SEO guides, exact publication timestamps,
              target regions, and live PHP API feed settings.
            </p>
          </div>

          {/* Admin-only Demo / Live PHP API / API Config Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleRunAutoBloggerNow}
              disabled={isRunningBlogger}
              className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRunningBlogger ? 'animate-spin' : ''}`} />
              {isRunningBlogger ? 'Publishing Guide...' : 'Publish Next Auto-Blogger Guide'}
            </button>

            <div className="inline-flex border border-slate-200 rounded-lg bg-white overflow-hidden">
              <button
                type="button"
                onClick={() => handleSwitchMode('DEMO')}
                className={`px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  dataSourceMode === 'DEMO'
                    ? 'bg-[#1D4ED8] text-white'
                    : 'bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                Published JSON Feed
              </button>
              <button
                type="button"
                onClick={() => handleSwitchMode('LIVE_PHP')}
                className={`px-3 py-2 text-xs font-semibold border-l border-slate-200 transition-colors cursor-pointer flex items-center gap-1.5 ${
                  dataSourceMode === 'LIVE_PHP'
                    ? 'bg-[#1D4ED8] text-white'
                    : 'bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Database className="w-3.5 h-3.5" />
                Live PHP API
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowApiConfig((prev) => !prev)}
              className="px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center gap-1.5 cursor-pointer"
            >
              <Settings2 className="w-3.5 h-3.5 text-slate-500" />
              API Config
            </button>

            {onOpenBlogPortal && (
              <button
                type="button"
                onClick={onOpenBlogPortal}
                className="px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                View Public /blog
              </button>
            )}
          </div>
        </div>

        {bloggerStatusMsg && (
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3.5 text-xs text-emerald-900 font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{bloggerStatusMsg}</span>
          </div>
        )}

        {showApiConfig && (
          <div className="bg-[#F8FAFC] border border-slate-200 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center gap-2.5">
            <label
              htmlFor="admin-blog-api-base-url"
              className="text-xs font-bold text-slate-700 shrink-0"
            >
              PHP API Base URL:
            </label>
            <input
              id="admin-blog-api-base-url"
              type="text"
              value={apiBaseUrl}
              onChange={(e) => setApiBaseUrl(e.target.value)}
              placeholder="/api or https://tradeheaven.net/api"
              className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-[#2563EB]"
            />
            <button
              type="button"
              onClick={handleSaveApiConfig}
              className="px-3.5 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoadingLive ? 'animate-spin' : ''}`} />
              Save &amp; Fetch get_blogs.php
            </button>
          </div>
        )}

        {dataSourceMode === 'LIVE_PHP' && liveError && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-900">
            <div>
              <strong>Live PHP API Sync Notice:</strong> {liveError}
            </div>
            <button
              type="button"
              onClick={() => handleSwitchMode('DEMO')}
              className="px-3 py-1.5 rounded-lg bg-[#1D4ED8] hover:bg-[#2563EB] text-white font-semibold shrink-0 cursor-pointer"
            >
              Switch to Published JSON Feed
            </button>
          </div>
        )}
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Total Launched Guides
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">{activeRecords.length}</div>
          <div className="text-xs text-slate-500 mt-1">
            Source: {dataSourceMode === 'LIVE_PHP' ? 'Live MySQL (get_blogs.php)' : 'Live Published JSON Feed'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Latest Launch Timestamp
          </div>
          <div className="text-sm font-bold text-slate-900 mt-1.5">
            {latestRecord ? formatLaunchLocalDateTime(latestRecord.published_at) : 'No launches yet'}
          </div>
          <div className="text-[11px] font-mono text-slate-500 mt-1">
            {latestRecord ? formatLaunchUtcTimestamp(latestRecord.published_at) : '—'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Regional Distribution
          </div>
          <div className="text-xs font-semibold text-slate-800 mt-2 flex flex-wrap gap-2">
            <span>USA: {regionBreakdown.USA}</span>
            <span>•</span>
            <span>Canada: {regionBreakdown.Canada}</span>
            <span>•</span>
            <span>Europe: {regionBreakdown.Europe}</span>
            <span>•</span>
            <span>Global: {regionBreakdown.Global}</span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Live Sync Check
          </div>
          <div className="text-sm font-bold text-slate-900 mt-1.5">
            {lastSyncedAt ? formatLaunchLocalDateTime(lastSyncedAt) : 'Manual / On-Demand'}
          </div>
          <button
            type="button"
            onClick={() => void syncLiveRecords(apiBaseUrl)}
            className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
          >
            <RefreshCw className={`w-3 h-3 ${isLoadingLive ? 'animate-spin' : ''}`} />
            Refresh Live Feed
          </button>
        </div>
      </div>

      {/* Filter Bar & Launch Log Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
        <div className="p-4 border-b border-slate-200 bg-[#F8FAFC] flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {REGION_FILTERS.map((region) => (
              <button
                key={region}
                type="button"
                onClick={() => setRegionFilter(region)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  regionFilter === region
                    ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-[#2563EB]'
                }`}
              >
                {region}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter by title, slug, keyword..."
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-[#2563EB]"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left border-collapse text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[11px] tracking-wider">
              <tr>
                <th className="px-4 py-3 font-bold">ID &amp; Status</th>
                <th className="px-4 py-3 font-bold">Launched Guide &amp; Keyword</th>
                <th className="px-4 py-3 font-bold">Region</th>
                <th className="px-4 py-3 font-bold">Launched Date &amp; Time</th>
                <th className="px-4 py-3 font-bold">Public Slug</th>
                <th className="px-4 py-3 font-bold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {isLoadingLive ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    Loading launched blog records from PHP API...
                  </td>
                </tr>
              ) : filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    No launched blog records match your current filter.
                  </td>
                </tr>
              ) : (
                filteredRecords.map((rec) => (
                  <tr key={rec.slug} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-4 py-3.5 align-top whitespace-nowrap">
                      <div className="font-mono font-bold text-slate-800">#{rec.id}</div>
                      <span
                        className={`mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          rec.status === 'published'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-amber-50 text-amber-700 border border-amber-200'
                        }`}
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        {rec.status}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 align-top max-w-xs">
                      <div className="font-bold text-slate-900 leading-snug">{rec.title}</div>
                      <div className="text-[11px] text-slate-500 mt-1">
                        Keyword: <span className="font-medium text-slate-700">{rec.primary_keyword}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 align-top whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 border border-blue-200 text-[#1D4ED8] font-bold text-[11px]">
                        <Globe className="w-3 h-3" />
                        {rec.target_region}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 align-top whitespace-nowrap">
                      <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0" />
                        <span>{formatLaunchLocalDateTime(rec.published_at)}</span>
                      </div>
                      <div className="text-[11px] font-mono text-slate-500 mt-1 flex items-center gap-1.5">
                        <Clock className="w-3 h-3 text-slate-400 shrink-0" />
                        <span>{formatLaunchUtcTimestamp(rec.published_at)}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 align-top max-w-[220px]">
                      <div className="font-mono text-[11px] text-slate-600 break-all">
                        /blog/{rec.slug}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 align-top text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onOpenBlogArticle?.(rec.slug)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#1D4ED8] hover:bg-[#2563EB] text-white font-semibold text-xs transition-colors cursor-pointer"
                      >
                        <span>Open Guide</span>
                        <ExternalLink className="w-3 h-3" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default BlogLaunchRecordsAdminModule;
