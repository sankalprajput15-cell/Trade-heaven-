import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Check,
  Copy,
  ExternalLink,
  FileSpreadsheet,
  Globe,
  Link2,
  Plus,
  RefreshCw,
  Save,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  B2BBlogPost,
  BlogIndexingStatus,
  BlogTargetCountryCode,
  BlogTargetRegion,
  deriveDefaultLongTailKeywords,
} from '../../data/b2bBlogDemoData';
import { getAdminBlogAuthHeaders } from '../../utils/blogConfigService';

interface SeoTrackerSettings {
  lookerStudioEmbedUrl: string;
  gscPropertyUrl: string;
  defaultTargetCountry: BlogTargetCountryCode;
  lastGscCsvImportAt: string | null;
  lastGscCsvFilename: string;
  lastGscMatchedRows: number;
  updatedAt?: string;
}

interface SeoTrackerSummary {
  totalBlogs: number;
  indexedBlogs: number;
  pendingBlogs: number;
  notIndexedBlogs: number;
  totalImpressions: number;
  totalClicks: number;
  avgCtr: number;
  avgPosition: number;
}

interface SeoRankingTrackerAdminModuleProps {
  onOpenBlogArticle?: (slug: string) => void;
  onOpenBlogPortal?: () => void;
}

const SITE_ORIGIN = 'https://tradeheaven.net';

const COUNTRY_OPTIONS: Array<{ code: BlogTargetCountryCode; label: string; shortLabel: string }> = [
  { code: 'us', label: 'USA (gl=us)', shortLabel: 'USA' },
  { code: 'ca', label: 'Canada (gl=ca)', shortLabel: 'Canada' },
  { code: 'gb', label: 'UK / Europe (gl=gb)', shortLabel: 'UK / EU' },
];

const INDEXING_STATUS_OPTIONS: BlogIndexingStatus[] = ['Pending', 'Indexed', 'Not Indexed'];

function formatShortDate(rawDate?: string | null): string {
  if (!rawDate) return '—';
  const d = new Date(rawDate);
  if (Number.isNaN(d.getTime())) return String(rawDate).slice(0, 10);
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: '2-digit' });
}

function formatDateTime(rawDate?: string | null): string {
  if (!rawDate) return 'Never synced';
  const d = new Date(rawDate);
  if (Number.isNaN(d.getTime())) return String(rawDate);
  return d.toLocaleString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function isSafeLookerUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return (
      parsed.protocol === 'https:' &&
      (parsed.hostname === 'lookerstudio.google.com' || parsed.hostname === 'datastudio.google.com')
    );
  } catch {
    return false;
  }
}

export const SeoRankingTrackerAdminModule: React.FC<SeoRankingTrackerAdminModuleProps> = ({
  onOpenBlogArticle,
  onOpenBlogPortal,
}) => {
  const [settings, setSettings] = useState<SeoTrackerSettings>({
    lookerStudioEmbedUrl: '',
    gscPropertyUrl: 'sc-domain:tradeheaven.net',
    defaultTargetCountry: 'us',
    lastGscCsvImportAt: null,
    lastGscCsvFilename: '',
    lastGscMatchedRows: 0,
  });
  const [summary, setSummary] = useState<SeoTrackerSummary>({
    totalBlogs: 0,
    indexedBlogs: 0,
    pendingBlogs: 0,
    notIndexedBlogs: 0,
    totalImpressions: 0,
    totalClicks: 0,
    avgCtr: 0,
    avgPosition: 0,
  });
  const [blogs, setBlogs] = useState<B2BBlogPost[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  // Section A: Looker Studio Embed Settings
  const [embedUrlInput, setEmbedUrlInput] = useState<string>('');
  const [isSavingSettings, setIsSavingSettings] = useState<boolean>(false);
  const [isExpandedDashboard, setIsExpandedDashboard] = useState<boolean>(false);

  // Section B: GSC CSV Import
  const csvFileInputRef = useRef<HTMLInputElement | null>(null);
  const [isImportingCsv, setIsImportingCsv] = useState<boolean>(false);

  // Section C: Table filters, country selector, copy feedback & row updates
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | BlogIndexingStatus>('ALL');
  const [globalCountry, setGlobalCountry] = useState<BlogTargetCountryCode>('us');
  const [rowCountries, setRowCountries] = useState<Record<string, BlogTargetCountryCode>>({});
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [updatingSlug, setUpdatingSlug] = useState<string | null>(null);

  // Quick SEO Blog Generator Drawer
  const [showGeneratorForm, setShowGeneratorForm] = useState<boolean>(false);
  const [genKeyword, setGenKeyword] = useState<string>('');
  const [genRegion, setGenRegion] = useState<BlogTargetRegion>('USA');
  const [isGeneratingBlog, setIsGeneratingBlog] = useState<boolean>(false);

  const loadTrackerState = async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/v1/admin/seo-tracker/state', {
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || 'Failed to load SEO tracker data.');
      }
      if (data.settings) {
        setSettings(data.settings);
        setEmbedUrlInput(data.settings.lookerStudioEmbedUrl || '');
        const c = data.settings.defaultTargetCountry;
        if (c === 'us' || c === 'ca' || c === 'gb') {
          setGlobalCountry(c);
        }
      }
      if (data.summary) setSummary(data.summary);
      if (Array.isArray(data.blogs)) setBlogs(data.blogs);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to fetch SEO & Ranking Tracker state.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadTrackerState();
  }, []);

  const handleSaveLookerSettings = async (overrideUrl?: string) => {
    const targetUrl = overrideUrl !== undefined ? overrideUrl : embedUrlInput.trim();
    if (targetUrl && !isSafeLookerUrl(targetUrl)) {
      setErrorMsg(
        'Please paste a valid https://lookerstudio.google.com/embed/... URL from Looker Studio.'
      );
      return;
    }

    setIsSavingSettings(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const res = await fetch('/api/v1/admin/seo-tracker/settings', {
        method: 'POST',
        headers: getAdminBlogAuthHeaders(),
        body: JSON.stringify({
          lookerStudioEmbedUrl: targetUrl,
          defaultTargetCountry: globalCountry,
          gscPropertyUrl: settings.gscPropertyUrl || 'sc-domain:tradeheaven.net',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || 'Could not save Looker Studio URL.');
      }
      setSettings(data.settings);
      setEmbedUrlInput(data.settings.lookerStudioEmbedUrl || '');
      setNoticeMsg(
        targetUrl
          ? 'Looker Studio Embed URL saved. Live Google visibility dashboard is now active.'
          : 'Looker Studio Embed URL cleared.'
      );
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to save settings.');
    } finally {
      setIsSavingSettings(false);
    }
  };

  const handleImportGscCsvFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    setIsImportingCsv(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const csvText = await file.text();
      const res = await fetch('/api/v1/admin/seo-tracker/import-gsc-csv', {
        method: 'POST',
        headers: getAdminBlogAuthHeaders(),
        body: JSON.stringify({ csvText, fileName: file.name }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || 'Failed to import Google Search Console CSV.');
      }
      if (data.settings) setSettings(data.settings);
      if (data.summary) setSummary(data.summary);
      if (Array.isArray(data.blogs)) setBlogs(data.blogs);

      setNoticeMsg(
        `Imported "${file.name}": scanned ${data.processedRows ?? 0} page rows and updated ${
          data.matchedRows ?? 0
        } blog posts. Blogs with Impressions > 0 were automatically marked Indexed.`
      );
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not process the uploaded GSC CSV file.');
    } finally {
      setIsImportingCsv(false);
    }
  };

  const handleUpdateIndexingStatus = async (slug: string, nextStatus: BlogIndexingStatus) => {
    setUpdatingSlug(slug);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/v1/admin/seo-tracker/blogs/${encodeURIComponent(slug)}`, {
        method: 'PATCH',
        headers: getAdminBlogAuthHeaders(),
        body: JSON.stringify({ indexing_status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || 'Failed to update indexing status.');
      }
      if (data.summary) setSummary(data.summary);
      if (Array.isArray(data.blogs)) setBlogs(data.blogs);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not update indexing status.');
    } finally {
      setUpdatingSlug(null);
    }
  };

  const handleRowCountryChange = async (slug: string, nextCountry: BlogTargetCountryCode) => {
    setRowCountries((prev) => ({ ...prev, [slug]: nextCountry }));
    try {
      await fetch(`/api/v1/admin/seo-tracker/blogs/${encodeURIComponent(slug)}`, {
        method: 'PATCH',
        headers: getAdminBlogAuthHeaders(),
        body: JSON.stringify({ target_country: nextCountry }),
      });
    } catch {
      // Non-blocking preference sync
    }
  };

  const handleCopyKeywords = async (post: B2BBlogPost) => {
    const longTails =
      Array.isArray(post.long_tail_keywords) && post.long_tail_keywords.length > 0
        ? post.long_tail_keywords
        : deriveDefaultLongTailKeywords(post.primary_keyword, post.target_region);
    const copyPayload = [
      `Primary Keyword: ${post.primary_keyword}`,
      ...longTails.slice(0, 4).map((kw, idx) => `Long-Tail ${idx + 1}: ${kw}`),
    ].join('\n');

    try {
      await navigator.clipboard.writeText(copyPayload);
      setCopiedSlug(post.slug);
      setTimeout(() => {
        setCopiedSlug((prev) => (prev === post.slug ? null : prev));
      }, 2000);
    } catch {
      setErrorMsg('Clipboard access was blocked by the browser.');
    }
  };

  const handleGenerateSeoBlog = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setIsGeneratingBlog(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const res = await fetch('/api/v1/admin/seo-tracker/generate-blog', {
        method: 'POST',
        headers: getAdminBlogAuthHeaders(),
        body: JSON.stringify({
          primaryKeyword: genKeyword.trim() || undefined,
          targetRegion: genRegion,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || 'Failed to generate SEO blog post.');
      }
      if (data.settings) setSettings(data.settings);
      if (data.summary) setSummary(data.summary);
      if (Array.isArray(data.blogs)) setBlogs(data.blogs);
      setGenKeyword('');
      setShowGeneratorForm(false);
      setNoticeMsg(
        data.latest
          ? `Published SEO guide "${data.latest.seo_title || data.latest.title}" (/blog/${
              data.latest.slug
            }) and updated sitemap.xml.`
          : 'New SEO blog published and sitemap.xml updated.'
      );
    } catch (err: any) {
      setErrorMsg(err?.message || 'Blog generation failed.');
    } finally {
      setIsGeneratingBlog(false);
    }
  };

  const filteredBlogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return blogs.filter((post) => {
      const status: BlogIndexingStatus = post.indexing_status || 'Pending';
      if (statusFilter !== 'ALL' && status !== statusFilter) return false;
      if (!q) return true;
      const longTailJoined = (post.long_tail_keywords || []).join(' ').toLowerCase();
      return (
        post.title.toLowerCase().includes(q) ||
        post.slug.toLowerCase().includes(q) ||
        post.primary_keyword.toLowerCase().includes(q) ||
        longTailJoined.includes(q) ||
        post.target_region.toLowerCase().includes(q)
      );
    });
  }, [blogs, searchQuery, statusFilter]);

  const savedEmbedValid = isSafeLookerUrl(settings.lookerStudioEmbedUrl || '');
  const gscInspectBase = `https://search.google.com/search-console/inspect?resource_id=${encodeURIComponent(
    settings.gscPropertyUrl || 'sc-domain:tradeheaven.net'
  )}`;

  return (
    <div id="seo-ranking-tracker-root" className="space-y-6 bg-white text-slate-900">
      {/* Header Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            SEO &amp; Ranking Tracker
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Monitor Google indexing, Looker Studio search visibility, Search Console CSV metrics,
            and international rankings for tradeheaven.net without API keys.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <a
            href="/sitemap.xml"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Link2 className="w-3.5 h-3.5 text-slate-500" />
            View sitemap.xml
          </a>
          {onOpenBlogPortal && (
            <button
              type="button"
              onClick={onOpenBlogPortal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5 text-slate-500" />
              Open Blog Portal
            </button>
          )}
          <button
            type="button"
            onClick={() => void loadTrackerState()}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => setShowGeneratorForm((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Generate SEO Blog
          </button>
        </div>
      </div>

      {/* Inline SEO-Optimized Blog Generator Panel */}
      {showGeneratorForm && (
        <form
          onSubmit={handleGenerateSeoBlog}
          className="bg-slate-50 border border-slate-200 rounded-lg p-5 space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Publish New SEO-Optimized Blog Post &amp; Auto-Update Sitemap
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                Enforces SEO Title under 60 chars, Meta Description under 155 chars, clean keyword
                slug, 1 Primary + 4 Long-Tail keywords, Article JSON-LD, and instant sitemap.xml
                update.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-6">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Primary Focus Keyword (leave blank to auto-pick next unpublished B2B topic)
              </label>
              <input
                type="text"
                value={genKeyword}
                onChange={(e) => setGenKeyword(e.target.value)}
                placeholder="e.g. wholesale stainless steel coils importer USA"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>
            <div className="md:col-span-3">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Target Buyer Market
              </label>
              <select
                value={genRegion}
                onChange={(e) => setGenRegion(e.target.value as BlogTargetRegion)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
              >
                <option value="USA">USA (gl=us)</option>
                <option value="Canada">Canada (gl=ca)</option>
                <option value="Europe">UK / Europe (gl=gb)</option>
                <option value="Global">Global (USA &amp; Europe)</option>
              </select>
            </div>
            <div className="md:col-span-3 flex items-center gap-2">
              <button
                type="submit"
                disabled={isGeneratingBlog}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                {isGeneratingBlog ? 'Publishing...' : 'Generate & Publish'}
              </button>
              <button
                type="button"
                onClick={() => setShowGeneratorForm(false)}
                className="px-3 py-2 text-xs font-semibold text-slate-600 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Feedback Banners */}
      {errorMsg && (
        <div
          role="alert"
          className="px-4 py-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-md flex items-center justify-between gap-3"
        >
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-xs font-semibold text-red-700 hover:underline shrink-0 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {noticeMsg && (
        <div
          role="status"
          className="px-4 py-3 text-sm text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-md flex items-center justify-between gap-3"
        >
          <span>{noticeMsg}</span>
          <button
            type="button"
            onClick={() => setNoticeMsg(null)}
            className="text-xs font-semibold text-emerald-800 hover:underline shrink-0 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SECTION A — LIVE GOOGLE VISIBILITY DASHBOARD (LOOKER STUDIO EMBED)   */}
      {/* ===================================================================== */}
      <section className="border border-slate-200 rounded-lg bg-white overflow-hidden">
        <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Section A — Live Google Visibility Dashboard (Looker Studio Embed)
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Connect your Google Search Console data via Looker Studio to view live Impressions,
              Clicks, Exact Queries, and Average U.S. Rank directly inside this panel—no Google
              Cloud Console or Service Account JSON keys required.
            </p>
          </div>
          {savedEmbedValid && (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setIsExpandedDashboard((prev) => !prev)}
                className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap cursor-pointer"
              >
                {isExpandedDashboard ? 'Standard Height' : 'Expand Dashboard'}
              </button>
              <a
                href={settings.lookerStudioEmbedUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#1D4ED8] bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
              >
                Open Fullscreen
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          )}
        </div>

        {/* Looker Studio Embed URL Settings Bar */}
        <div className="p-5 border-b border-slate-200 bg-white">
          <div className="flex flex-col md:flex-row md:items-end gap-3">
            <div className="flex-1">
              <label
                htmlFor="looker-studio-embed-input"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Google Looker Studio Embed URL
              </label>
              <input
                id="looker-studio-embed-input"
                type="url"
                value={embedUrlInput}
                onChange={(e) => setEmbedUrlInput(e.target.value)}
                placeholder="https://lookerstudio.google.com/embed/reporting/xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx/page/xxxx"
                className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void handleSaveLookerSettings()}
                disabled={isSavingSettings}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                <Save className="w-3.5 h-3.5" />
                {isSavingSettings ? 'Saving...' : 'Save Embed URL'}
              </button>
              {settings.lookerStudioEmbedUrl && (
                <button
                  type="button"
                  onClick={() => void handleSaveLookerSettings('')}
                  disabled={isSavingSettings}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-600 bg-white border border-slate-300 rounded-md hover:text-red-700 hover:border-red-300 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Clear
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Live Looker Studio Iframe or Clean Corporate Empty State */}
        {savedEmbedValid ? (
          <div className="w-full bg-slate-50">
            <iframe
              title="Trade Heaven Live Google Search Console Looker Studio Dashboard"
              src={settings.lookerStudioEmbedUrl}
              className={`w-full border-0 transition-all ${
                isExpandedDashboard ? 'h-[860px]' : 'h-[600px]'
              }`}
              allowFullScreen
              sandbox="allow-storage-access-by-user-activation allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>
        ) : (
          <div className="p-8 bg-slate-50/70">
            <div className="max-w-3xl mx-auto text-center space-y-4">
              <div className="inline-flex items-center justify-center w-11 h-11 rounded-lg bg-white border border-slate-200 text-[#1D4ED8]">
                <BarChart3 className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-base font-semibold text-slate-900">
                  No Looker Studio Dashboard Connected Yet
                </h4>
                <p className="text-sm text-slate-600 mt-1">
                  Paste your Google Looker Studio Embed URL above to display live Google Search
                  Console Impressions, Clicks, Exact Queries, and Average U.S. Rank here.
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 text-left text-xs text-slate-600">
                <div className="bg-white border border-slate-200 rounded-md p-3.5">
                  <div className="font-semibold text-slate-900 mb-1">1. Open Looker Studio</div>
                  Connect the built-in Search Console connector to your{' '}
                  <span className="font-mono text-slate-800">tradeheaven.net</span> property.
                </div>
                <div className="bg-white border border-slate-200 rounded-md p-3.5">
                  <div className="font-semibold text-slate-900 mb-1">2. Enable Embedding</div>
                  Click <strong>File &rarr; Embed report</strong>, check{' '}
                  <strong>Enable embedding</strong>, and select <strong>Embed URL</strong>.
                </div>
                <div className="bg-white border border-slate-200 rounded-md p-3.5">
                  <div className="font-semibold text-slate-900 mb-1">3. Paste &amp; Save Above</div>
                  Paste the <span className="font-mono text-slate-800">lookerstudio.google.com</span>{' '}
                  URL above and click Save to view live charts.
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* ===================================================================== */}
      {/* SECTION B — ONE-CLICK SEARCH CONSOLE CSV IMPORT & SUMMARY BAR         */}
      {/* ===================================================================== */}
      <section className="border border-slate-200 rounded-lg bg-white overflow-hidden">
        <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Section B — One-Click Search Console CSV Import
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Upload a standard Google Search Console <strong>Pages</strong> CSV export to
              automatically match URLs to your blog posts and refresh Clicks, Impressions, CTR,
              Average Position, and Indexed status.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <input
              ref={csvFileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleImportGscCsvFile}
              className="hidden"
            />
            <a
              href={`https://search.google.com/search-console/performance/search-analytics?resource_id=${encodeURIComponent(
                settings.gscPropertyUrl || 'sc-domain:tradeheaven.net'
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <ExternalLink className="w-3.5 h-3.5 text-slate-500" />
              Export Pages CSV in GSC
            </a>
            <button
              type="button"
              onClick={() => csvFileInputRef.current?.click()}
              disabled={isImportingCsv}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <Upload className="w-3.5 h-3.5" />
              {isImportingCsv ? 'Importing CSV...' : 'Import GSC CSV'}
            </button>
          </div>
        </div>

        {/* 4-Column Corporate Summary Bar (Tabular Numerals, Hairline Dividers) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 bg-white">
          <div className="p-5">
            <div className="text-xs font-medium text-slate-500">Total Blog Impressions</div>
            <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
              {summary.totalImpressions.toLocaleString()}
            </div>
            <div className="text-xs text-slate-500 mt-1">
              From synced GSC Pages CSV
            </div>
          </div>

          <div className="p-5">
            <div className="text-xs font-medium text-slate-500">Total Blog Clicks</div>
            <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
              {summary.totalClicks.toLocaleString()}
            </div>
            <div className="text-xs text-slate-500 mt-1 tabular-nums">
              Avg CTR: {summary.avgCtr.toFixed(2)}%
            </div>
          </div>

          <div className="p-5">
            <div className="text-xs font-medium text-slate-500">Indexed Blogs</div>
            <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
              {summary.indexedBlogs}{' '}
              <span className="text-sm font-medium text-slate-400">/ {summary.totalBlogs}</span>
            </div>
            <div className="text-xs text-slate-500 mt-1 tabular-nums">
              {summary.pendingBlogs} Pending · {summary.notIndexedBlogs} Not Indexed
            </div>
          </div>

          <div className="p-5">
            <div className="text-xs font-medium text-slate-500">Avg Google Position</div>
            <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
              {summary.avgPosition > 0 ? `#${summary.avgPosition.toFixed(1)}` : '—'}
            </div>
            <div className="text-xs text-slate-500 mt-1 truncate">
              {settings.lastGscCsvImportAt
                ? `Synced ${formatDateTime(settings.lastGscCsvImportAt)}`
                : 'Awaiting first GSC CSV import'}
            </div>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* SECTION C — PUBLISHED BLOGS SEO & KEYWORD TRACKING TABLE              */}
      {/* ===================================================================== */}
      <section className="border border-slate-200 rounded-lg bg-white overflow-hidden">
        <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Section C — Published Blogs SEO &amp; Keyword Tracking Table
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                Inspect indexing status, copy focused primary &amp; long-tail keywords, and run
                depersonalized live rank checks for USA, Canada, or UK/Europe.
              </p>
            </div>

            {/* Global Target Country Selector */}
            <div className="flex items-center gap-2 shrink-0">
              <label
                htmlFor="global-rank-country-select"
                className="text-xs font-semibold text-slate-700 whitespace-nowrap"
              >
                Default Rank Country:
              </label>
              <select
                id="global-rank-country-select"
                value={globalCountry}
                onChange={(e) => {
                  const next = e.target.value as BlogTargetCountryCode;
                  setGlobalCountry(next);
                  setRowCountries({});
                }}
                className="px-3 py-1.5 text-xs font-semibold bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:border-[#1D4ED8]"
              >
                {COUNTRY_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Search & Indexing Status Filter Bar */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-md w-fit">
              {(['ALL', 'Indexed', 'Pending', 'Not Indexed'] as const).map((tab) => {
                const isActive = statusFilter === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setStatusFilter(tab)}
                    className={`px-3 py-1 text-xs font-semibold rounded transition-colors whitespace-nowrap cursor-pointer ${
                      isActive
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                    }`}
                  >
                    {tab === 'ALL' ? `All (${blogs.length})` : tab}
                  </button>
                );
              })}
            </div>

            <div className="relative w-full md:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search title, slug, primary or long-tail keyword..."
                className="w-full pl-9 pr-3 py-1.5 text-sm bg-white border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>
          </div>
        </div>

        {/* Data Table */}
        <div className="overflow-x-auto">
          {isLoading ? (
            <div className="p-8 space-y-3">
              {[1, 2, 3, 4].map((row) => (
                <div key={row} className="h-14 bg-slate-100 rounded animate-pulse" />
              ))}
            </div>
          ) : filteredBlogs.length === 0 ? (
            <div className="p-10 text-center">
              <FileSpreadsheet className="w-8 h-8 text-slate-400 mx-auto mb-2" />
              <h4 className="text-sm font-semibold text-slate-900">No matching blog posts found</h4>
              <p className="text-xs text-slate-600 mt-1">
                Adjust your filter criteria or generate a new SEO-optimized blog post above.
              </p>
            </div>
          ) : (
            <table className="w-full min-w-[1160px] border-collapse text-left">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="px-4 py-3 w-[25%]">Blog Title, Live URL &amp; Date</th>
                  <th className="px-4 py-3 w-[25%]">Primary &amp; 4 Long-Tail Keywords</th>
                  <th className="px-4 py-3 w-[12%]">Indexing Status</th>
                  <th className="px-4 py-3 w-[16%] text-right">
                    Impr. / Clicks / CTR / Avg Rank
                  </th>
                  <th className="px-4 py-3 w-[22%]">Target Country &amp; Quick Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filteredBlogs.map((post) => {
                  const liveUrl = `${SITE_ORIGIN}/blog/${post.slug}`;
                  const seoTitle = post.seo_title || post.title;
                  const longTails =
                    Array.isArray(post.long_tail_keywords) && post.long_tail_keywords.length > 0
                      ? post.long_tail_keywords
                      : deriveDefaultLongTailKeywords(post.primary_keyword, post.target_region);
                  const indexingStatus: BlogIndexingStatus = post.indexing_status || 'Pending';
                  const rowCountry: BlogTargetCountryCode =
                    rowCountries[post.slug] || post.target_country || globalCountry;
                  const checkIndexUrl = `https://www.google.com/search?q=${encodeURIComponent(
                    `site:${liveUrl}`
                  )}`;
                  const checkLiveRankUrl = `https://www.google.com/search?q=${encodeURIComponent(
                    post.primary_keyword
                  )}&gl=${encodeURIComponent(rowCountry)}&hl=en&pws=0`;
                  const impressions = Number(post.gsc_impressions) || 0;
                  const clicks = Number(post.gsc_clicks) || 0;
                  const ctr = Number(post.gsc_ctr) || 0;
                  const avgPos = Number(post.gsc_avg_position) || 0;

                  const statusSelectStyle =
                    indexingStatus === 'Indexed'
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                      : indexingStatus === 'Not Indexed'
                        ? 'bg-red-50 text-red-800 border-red-300'
                        : 'bg-amber-50 text-amber-800 border-amber-300';

                  return (
                    <tr
                      key={post.slug}
                      className="hover:bg-slate-50/80 transition-colors align-top"
                    >
                      {/* Column 1: Blog Title, Live URL, Publish Date */}
                      <td className="px-4 py-3.5">
                        <div className="space-y-1">
                          {onOpenBlogArticle ? (
                            <button
                              type="button"
                              onClick={() => onOpenBlogArticle(post.slug)}
                              className="text-left font-semibold text-slate-900 hover:text-[#1D4ED8] leading-snug cursor-pointer"
                            >
                              {seoTitle}
                            </button>
                          ) : (
                            <a
                              href={liveUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-semibold text-slate-900 hover:text-[#1D4ED8] leading-snug block"
                            >
                              {seoTitle}
                            </a>
                          )}

                          <a
                            href={liveUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block text-xs font-mono text-[#1D4ED8] hover:underline truncate max-w-[300px]"
                            title={liveUrl}
                          >
                            {liveUrl}
                          </a>

                          <div className="text-xs text-slate-500 flex flex-wrap items-center gap-1.5 tabular-nums">
                            <span>Published {formatShortDate(post.published_at)}</span>
                            <span aria-hidden="true">·</span>
                            <span>{post.target_region}</span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={
                                seoTitle.length <= 60 ? 'text-emerald-700' : 'text-amber-700'
                              }
                            >
                              Title {seoTitle.length}/60
                            </span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={
                                post.meta_description.length <= 155
                                  ? 'text-emerald-700'
                                  : 'text-amber-700'
                              }
                            >
                              Meta {post.meta_description.length}/155
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Column 2: Primary Focus Keyword + 4 Long-Tail Keywords + Copy Button */}
                      <td className="px-4 py-3.5">
                        <div className="space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="text-[11px] font-medium text-slate-500">
                                Primary Focus Keyword
                              </div>
                              <div className="text-xs font-semibold text-slate-900">
                                {post.primary_keyword}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => void handleCopyKeywords(post)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
                              title="Copy Primary Keyword + 4 Long-Tail Buyer Keywords"
                            >
                              {copiedSlug === post.slug ? (
                                <>
                                  <Check className="w-3 h-3 text-emerald-600" />
                                  Copied
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3 text-slate-500" />
                                  Copy
                                </>
                              )}
                            </button>
                          </div>

                          <ol className="text-[11px] text-slate-600 space-y-0.5 list-decimal pl-4">
                            {longTails.slice(0, 4).map((kw, idx) => (
                              <li key={`${post.slug}-lt-${idx}`} className="leading-snug">
                                {kw}
                              </li>
                            ))}
                          </ol>
                        </div>
                      </td>

                      {/* Column 3: Editable Indexing Status Badge */}
                      <td className="px-4 py-3.5">
                        <select
                          aria-label={`Indexing status for ${seoTitle}`}
                          value={indexingStatus}
                          disabled={updatingSlug === post.slug}
                          onChange={(e) =>
                            void handleUpdateIndexingStatus(
                              post.slug,
                              e.target.value as BlogIndexingStatus
                            )
                          }
                          className={`w-full px-2.5 py-1.5 text-xs font-semibold border rounded-md cursor-pointer focus:outline-none ${statusSelectStyle}`}
                        >
                          {INDEXING_STATUS_OPTIONS.map((opt) => (
                            <option key={opt} value={opt} className="bg-white text-slate-900">
                              {opt}
                            </option>
                          ))}
                        </select>
                        {post.gsc_last_synced_at && (
                          <div className="text-[11px] text-slate-400 mt-1.5 tabular-nums">
                            CSV: {formatShortDate(post.gsc_last_synced_at)}
                          </div>
                        )}
                      </td>

                      {/* Column 4: Visibility Metrics (Impressions, Clicks, CTR, Avg Google Rank) */}
                      <td className="px-4 py-3.5 text-right tabular-nums">
                        <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                          <div className="text-slate-500 text-left">Impressions</div>
                          <div className="font-semibold text-slate-900">
                            {impressions.toLocaleString()}
                          </div>

                          <div className="text-slate-500 text-left">Clicks</div>
                          <div className="font-semibold text-slate-900">
                            {clicks.toLocaleString()}
                          </div>

                          <div className="text-slate-500 text-left">CTR</div>
                          <div className="font-medium text-slate-700">{ctr.toFixed(2)}%</div>

                          <div className="text-slate-500 text-left">Avg Rank</div>
                          <div
                            className={`font-semibold ${
                              avgPos > 0 && avgPos <= 10
                                ? 'text-emerald-700'
                                : avgPos > 0 && avgPos <= 20
                                  ? 'text-amber-700'
                                  : 'text-slate-700'
                            }`}
                          >
                            {avgPos > 0 ? `#${avgPos.toFixed(1)}` : '—'}
                          </div>
                        </div>
                      </td>

                      {/* Column 5: Target Country Selector + 3 Quick Action Buttons */}
                      <td className="px-4 py-3.5">
                        <div className="space-y-2">
                          <select
                            aria-label={`Target country for ${seoTitle}`}
                            value={rowCountry}
                            onChange={(e) =>
                              void handleRowCountryChange(
                                post.slug,
                                e.target.value as BlogTargetCountryCode
                              )
                            }
                            className="w-full px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-md text-slate-800 focus:outline-none focus:border-[#1D4ED8]"
                          >
                            {COUNTRY_OPTIONS.map((opt) => (
                              <option key={opt.code} value={opt.code}>
                                {opt.label}
                              </option>
                            ))}
                          </select>

                          <div className="flex flex-wrap gap-1.5">
                            <a
                              href={checkIndexUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 bg-white border border-slate-300 rounded hover:border-[#1D4ED8] hover:text-[#1D4ED8] transition-colors whitespace-nowrap"
                              title={`Check Google index: site:${liveUrl}`}
                            >
                              Check Index
                              <ExternalLink className="w-3 h-3" />
                            </a>

                            <a
                              href={checkLiveRankUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded transition-colors whitespace-nowrap"
                              title={`Depersonalized Google search (gl=${rowCountry}&hl=en&pws=0)`}
                            >
                              Check Live Rank
                              <ExternalLink className="w-3 h-3" />
                            </a>

                            <a
                              href={gscInspectBase}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 bg-slate-50 border border-slate-300 rounded hover:bg-slate-100 transition-colors whitespace-nowrap"
                              title="Open Google Search Console for tradeheaven.net to inspect URL & request indexing"
                            >
                              Inspect in GSC
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
};

export default SeoRankingTrackerAdminModule;
