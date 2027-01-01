import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  FileCode,
  Gauge,
  Globe,
  Mail,
  Play,
  RefreshCw,
  Send,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import {
  autoSeoEngine,
  LiveProbedRoute,
  SeoAlertSettings,
} from '../../services/autoSeoEngine';
import { B2BBlogPost } from '../../data/b2bBlogDemoData';
import { useNotifications } from '../../context/NotificationContext';
import { AdminDemandRadarSection } from './AdminDemandRadarSection';

interface LiveHttpTelemetry {
  status200: number;
  status301: number;
  status404: number;
  status500: number;
  totalRequests: number;
  avgLatencyMs: number;
  recentErrors: Array<{
    method: string;
    url: string;
    statusCode: number;
    latencyMs: number;
    timestamp: string;
  }>;
}

interface ServerSeoStatusData {
  sitemapUrlsCount: number;
  uploadedImagesCount: number;
  publishedBlogsCount: number;
  serverUptimeSeconds: number;
  probedRoutes: LiveProbedRoute[];
  httpTelemetry: LiveHttpTelemetry;
}

interface SeoHealthDashboardProps {
  currentUser?: { token?: string } | null;
  onOpenRankingTracker?: () => void;
  onOpenBlogArticle?: (slug: string) => void;
}

function formatUptime(seconds: number): string {
  if (!seconds || seconds <= 0) return 'Just started';
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  if (hrs > 0) return `${hrs}h ${mins}m`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}

export const SeoHealthDashboard: React.FC<SeoHealthDashboardProps> = ({
  currentUser,
  onOpenRankingTracker,
  onOpenBlogArticle,
}) => {
  const [serverData, setServerData] = useState<ServerSeoStatusData | null>(null);
  const [publishedBlogs, setPublishedBlogs] = useState<B2BBlogPost[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isProbing, setIsProbing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [autopilotHealth, setAutopilotHealth] = useState<any | null>(null);
  const [isSyncingAutopilot, setIsSyncingAutopilot] = useState(false);
  const [isRunningSelfCheck, setIsRunningSelfCheck] = useState(false);
  const [selfCheckResult, setSelfCheckResult] = useState<{
    passed: number;
    total: number;
    allPassed: boolean;
    checkedAt?: string;
    checks: Array<{ name: string; pass: boolean; detail: string }>;
  } | null>(null);
  const [editingNoindexKey, setEditingNoindexKey] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<{
    entityType: string;
    id: string;
    title: string;
    description: string;
    category: string;
    country: string;
    status: string;
  } | null>(null);
  const [isSavingNoindexFix, setIsSavingNoindexFix] = useState(false);

  const getAdminBearerToken = (): string => {
    if (currentUser?.token) return currentUser.token.trim();
    try {
      const strictRaw = localStorage.getItem('th_verified_otp_session_v5_strict_admin');
      if (strictRaw) {
        const parsed = JSON.parse(strictRaw);
        if (parsed?.token) return String(parsed.token).trim();
      }
      return (
        localStorage.getItem('th_auth_token') ||
        localStorage.getItem('tradeheaven_jwt') ||
        localStorage.getItem('token') ||
        sessionStorage.getItem('th_auth_token') ||
        ''
      ).trim();
    } catch {
      return '';
    }
  };

  const [alertSettings, setAlertSettings] = useState<SeoAlertSettings>(() =>
    autoSeoEngine.getSeoAlertSettings()
  );
  const [tempSettings, setTempSettings] = useState<SeoAlertSettings>(alertSettings);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isSendingTestAlert, setIsSendingTestAlert] = useState(false);
  const [lastAlertReceipt, setLastAlertReceipt] = useState<{
    success: boolean;
    recipientEmail: string;
    messageId?: string;
    sentAt?: string;
    message?: string;
  } | null>(null);

  const { addNotification } = useNotifications();

  const fetchRealServerState = useCallback(async () => {
    setErrorMsg(null);
    try {
      const [statusRes, trackerRes] = await Promise.all([
        fetch('/api/v1/seo/autonomous-status', {
          headers: { Accept: 'application/json' },
          cache: 'no-store',
        }),
        fetch('/api/v1/admin/seo-tracker/state', {
          headers: { Accept: 'application/json' },
          cache: 'no-store',
        }),
      ]);

      if (!statusRes.ok) {
        throw new Error(`Server telemetry returned HTTP ${statusRes.status}`);
      }
      const statusJson = await statusRes.json();
      const d = statusJson?.data || {};
      const http = d.httpTelemetry || {};

      setServerData({
        sitemapUrlsCount: Number(d.sitemapUrlsCount) || 0,
        uploadedImagesCount: Number(d.uploadedImagesCount) || 0,
        publishedBlogsCount: Number(d.publishedBlogsCount) || 0,
        serverUptimeSeconds: Number(d.serverUptimeSeconds) || 0,
        probedRoutes: Array.isArray(d.probedRoutes) ? d.probedRoutes : [],
        httpTelemetry: {
          status200: Number(http.status200) || 0,
          status301: Number(http.status301) || 0,
          status404: Number(http.status404) || 0,
          status500: Number(http.status500) || 0,
          totalRequests: Number(http.totalRequests) || 0,
          avgLatencyMs: Number(http.avgLatencyMs) || 0,
          recentErrors: Array.isArray(http.recentErrors) ? http.recentErrors : [],
        },
      });

      if (trackerRes.ok) {
        const trackerJson = await trackerRes.json();
        if (Array.isArray(trackerJson?.blogs)) {
          setPublishedBlogs(trackerJson.blogs);
        }
      }

      const token = getAdminBearerToken();
      if (token) {
        const apRes = await fetch('/api/v1/admin/seo-health', {
          headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
          cache: 'no-store',
        });
        if (apRes.ok) {
          const apJson = await apRes.json();
          setAutopilotHealth(apJson?.health || apJson?.data || null);
        }
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to load live server SEO diagnostics.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  const handleAutopilotSyncNow = async () => {
    const token = getAdminBearerToken();
    if (!token) {
      setErrorMsg('Admin sign-in token required to trigger SEO Autopilot sync.');
      return;
    }
    setIsSyncingAutopilot(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/v1/admin/seo-sync-now', {
        method: 'POST',
        headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || `SEO sync failed (HTTP ${res.status})`);
      }
      setAutopilotHealth(json.health || json.data?.health || null);
      addNotification({
        title: 'SEO Autopilot Sync Complete',
        message: 'Dynamic sitemaps, redirect chains, and caches have been refreshed.',
        type: 'SUCCESS',
      });
    } catch (err: any) {
      setErrorMsg(err?.message || 'SEO Autopilot sync failed.');
    } finally {
      setIsSyncingAutopilot(false);
    }
  };

  const handleRunSeoSelfCheck = async () => {
    const token = getAdminBearerToken();
    if (!token) {
      setErrorMsg('Admin sign-in token required to run the Live SEO Self-Check.');
      return;
    }
    setIsRunningSelfCheck(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/v1/admin/seo-self-check', {
        method: 'POST',
        headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || `Self-check failed (HTTP ${res.status})`);
      }
      setSelfCheckResult({
        passed: Number(json.passed) || 0,
        total: Number(json.total) || 0,
        allPassed: Boolean(json.allPassed),
        checkedAt: json.checkedAt,
        checks: Array.isArray(json.checks) ? json.checks : [],
      });
      addNotification({
        title: json.allPassed ? 'Live SEO Self-Check Passed' : 'SEO Self-Check Found Issues',
        message: `${json.passed}/${json.total} live checks passed (sitemaps, IndexNow, SSR tags, redirects, PII guard).`,
        type: json.allPassed ? 'SUCCESS' : 'SYSTEM',
      });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Live SEO self-check failed.');
    } finally {
      setIsRunningSelfCheck(false);
    }
  };

  const startEditingNoindexItem = (item: any) => {
    const key = `${item.entityType}:${item.id}`;
    setEditingNoindexKey(key);
    setEditDraft({
      entityType: String(item.entityType || 'PRODUCT'),
      id: String(item.id || ''),
      title: String(item.title || ''),
      description: String(item.description || ''),
      category: String(item.category || ''),
      country: String(item.country || ''),
      status: String(item.status || (item.entityType === 'RFQ' ? 'OPEN' : 'ACTIVE')),
    });
  };

  const handleSaveNoindexRepair = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editDraft) return;
    const token = getAdminBearerToken();
    if (!token) {
      setErrorMsg('Admin sign-in token required to save listing repairs.');
      return;
    }
    setIsSavingNoindexFix(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/v1/admin/seo-repair-listing', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(editDraft),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || `Failed to save listing fix (HTTP ${res.status})`);
      }
      if (json.health) {
        setAutopilotHealth(json.health);
      }
      setEditingNoindexKey(null);
      setEditDraft(null);
      addNotification({
        title: 'Listing SEO Updated',
        message: 'Changes saved atomically and queued for dynamic sitemap & IndexNow refresh.',
        type: 'SUCCESS',
      });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to save listing fix.');
    } finally {
      setIsSavingNoindexFix(false);
    }
  };

  useEffect(() => {
    void fetchRealServerState();
  }, [fetchRealServerState]);

  const handleRunLiveProbe = async (simulateBrokenRoute = false) => {
    setIsProbing(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/v1/seo/live-probe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ simulateBrokenRoute }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || 'Live HTTP route probe failed.');
      }
      await fetchRealServerState();
      const probedCount = Array.isArray(json.probedRoutes) ? json.probedRoutes.length : 0;
      const okCount = Array.isArray(json.probedRoutes)
        ? json.probedRoutes.filter((r: any) => r.statusCode >= 200 && r.statusCode < 300).length
        : 0;
      const notFoundCount = Array.isArray(json.probedRoutes)
        ? json.probedRoutes.filter((r: any) => r.statusCode === 404).length
        : 0;

      addNotification({
        type: 'SYSTEM',
        title: simulateBrokenRoute ? 'Live 404 Diagnostic Probe Completed' : 'Live HTTP Route Probe Completed',
        message: `Probed ${probedCount} live routes (${okCount} HTTP 200 OK, ${notFoundCount} HTTP 404).`,
      });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not complete HTTP route probe.');
    } finally {
      setIsProbing(false);
    }
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      autoSeoEngine.updateSeoAlertSettings(tempSettings);
      setAlertSettings(tempSettings);
      setIsSettingsOpen(false);
      addNotification({
        type: 'SYSTEM',
        title: 'SMTP Alert Thresholds Saved',
        message: `Thresholds (404 >= ${tempSettings.threshold404}, 500 >= ${tempSettings.threshold500}) saved for ${tempSettings.recipientEmail}.`,
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleSendTestAlert = async () => {
    setIsSendingTestAlert(true);
    setLastAlertReceipt(null);
    try {
      const receipt = await autoSeoEngine.sendRealAlertEmail(true, tempSettings);
      setLastAlertReceipt(receipt);
      setAlertSettings(autoSeoEngine.getSeoAlertSettings());
      addNotification({
        type: 'SYSTEM',
        title: receipt.success ? 'Real SMTP Alert Dispatched' : 'SMTP Dispatch Notice',
        message: receipt.message || `Sent test alert to ${tempSettings.recipientEmail}.`,
      });
    } catch (err: any) {
      addNotification({
        type: 'SYSTEM',
        title: 'SMTP Dispatch Error',
        message: err?.message || 'Failed to dispatch test alert email.',
      });
    } finally {
      setIsSendingTestAlert(false);
    }
  };

  const blogAuditSummary = useMemo(() => {
    let passed = 0;
    const rows = publishedBlogs.map((b) => {
      const seoTitle = (b.seo_title || b.title || '').trim();
      const metaDesc = (b.meta_description || '').trim();
      const titleOk = seoTitle.length > 0 && seoTitle.length <= 60;
      const metaOk = metaDesc.length > 0 && metaDesc.length <= 155;
      const keywordsOk =
        Boolean(b.primary_keyword?.trim()) &&
        Array.isArray(b.long_tail_keywords) &&
        b.long_tail_keywords.length >= 4;
      const schemaOk = Boolean(b.schema_json_ld && b.schema_json_ld.includes('Article'));
      const allPass = titleOk && metaOk && keywordsOk && schemaOk;
      if (allPass) passed += 1;
      return {
        post: b,
        seoTitleLen: seoTitle.length,
        metaDescLen: metaDesc.length,
        longTailCount: Array.isArray(b.long_tail_keywords) ? b.long_tail_keywords.length : 0,
        titleOk,
        metaOk,
        keywordsOk,
        schemaOk,
        allPass,
      };
    });
    return { passed, total: rows.length, rows };
  }, [publishedBlogs]);

  const http = serverData?.httpTelemetry || {
    status200: 0,
    status301: 0,
    status404: 0,
    status500: 0,
    totalRequests: 0,
    avgLatencyMs: 0,
    recentErrors: [],
  };
  const probedRoutes = serverData?.probedRoutes || [];

  return (
    <div className="space-y-6 bg-white text-slate-900">
      {/* Header Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
            <Activity className="w-6 h-6 text-[#1D4ED8]" />
            <span>Live Technical SEO &amp; Server Health</span>
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Real Express server HTTP status counters, direct route probing, live{' '}
            <code className="font-mono text-xs text-slate-800">sitemap.xml</code> audit, and real
            on-page blog metadata checks. No synthetic metrics or mock previews.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onOpenRankingTracker && (
            <button
              type="button"
              onClick={onOpenRankingTracker}
              className="px-3.5 py-2 rounded-md bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <TrendingUp className="w-3.5 h-3.5 text-[#1D4ED8]" />
              <span>Open SEO &amp; Ranking Tracker</span>
            </button>
          )}

          <button
            type="button"
            disabled={isProbing}
            onClick={() => void handleRunLiveProbe(false)}
            className="px-4 py-2 rounded-md bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {isProbing ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
            <span>Run Live HTTP Route Probe</span>
          </button>

          <button
            type="button"
            disabled={isProbing}
            onClick={() => void handleRunLiveProbe(true)}
            className="px-3.5 py-2 rounded-md bg-white hover:bg-amber-50 border border-amber-300 text-amber-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            title="Sends a real GET request to a non-existent route to confirm 404 tracking works"
          >
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
            <span>Test 404 Detection</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setTempSettings(alertSettings);
              setIsSettingsOpen((prev) => !prev);
            }}
            className={`px-3.5 py-2 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 border cursor-pointer ${
              isSettingsOpen
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            <Mail className="w-3.5 h-3.5" />
            <span>{isSettingsOpen ? 'Close SMTP Alerts' : 'SMTP Alerts'}</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="px-4 py-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-md">
          {errorMsg}
        </div>
      )}

      {/* SEO Autopilot Panel */}
      <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold text-slate-900">SEO Autopilot Engine</h3>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                <CheckCircle2 className="w-3 h-3" />
                IndexNow Active · {(autopilotHealth?.indexNowQueue?.key || '7f4b9c2e8a1d6f3b0e5a9c4d7b2f8e1a').slice(0, 8)}…
              </span>
            </div>
            <p className="text-xs text-slate-600 mt-0.5">
              Zero-config IndexNow key, dynamic SSR, paginated XML sitemaps, single-hop 301 redirects, and automatic startup backups.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={isRunningSelfCheck}
              onClick={() => void handleRunSeoSelfCheck()}
              className="px-3.5 py-2 rounded-md bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {isRunningSelfCheck ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
              <span>{isRunningSelfCheck ? 'Checking…' : 'Run Live SEO Self-Check'}</span>
            </button>
            <button
              type="button"
              disabled={isSyncingAutopilot}
              onClick={() => void handleAutopilotSyncNow()}
              className="px-3.5 py-2 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncingAutopilot ? 'animate-spin' : ''}`} />
              <span>{isSyncingAutopilot ? 'Syncing…' : 'Sync SEO Now'}</span>
            </button>
          </div>
        </div>

        {autopilotHealth ? (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 text-xs">
              <div className="rounded bg-white border border-slate-200 p-2.5">
                <div className="text-slate-500">Products</div>
                <div className="text-base font-bold text-slate-900 tabular-nums">{autopilotHealth.indexedCounts?.products ?? 0}</div>
              </div>
              <div className="rounded bg-white border border-slate-200 p-2.5">
                <div className="text-slate-500">Suppliers</div>
                <div className="text-base font-bold text-slate-900 tabular-nums">{autopilotHealth.indexedCounts?.suppliers ?? 0}</div>
              </div>
              <div className="rounded bg-white border border-slate-200 p-2.5">
                <div className="text-slate-500">Active RFQs</div>
                <div className="text-base font-bold text-slate-900 tabular-nums">{autopilotHealth.indexedCounts?.rfqs ?? 0}</div>
              </div>
              <div className="rounded bg-white border border-slate-200 p-2.5">
                <div className="text-slate-500">Country Hubs</div>
                <div className="text-base font-bold text-slate-900 tabular-nums">
                  {(autopilotHealth.indexedCounts?.supplierHubs ?? 0) + (autopilotHealth.indexedCounts?.rfqHubs ?? 0)}
                </div>
              </div>
              <div className="rounded bg-white border border-slate-200 p-2.5">
                <div className="text-slate-500">301 Redirects</div>
                <div className="text-base font-bold text-slate-900 tabular-nums">{autopilotHealth.redirectsCount ?? 0}</div>
              </div>
              <div className="rounded bg-white border border-slate-200 p-2.5">
                <div className="text-slate-500">Backups</div>
                <div className="text-base font-bold text-slate-900 tabular-nums">
                  {autopilotHealth.backups?.count ?? 0}/{autopilotHealth.backups?.maxRetained ?? 5}
                </div>
              </div>
              <div className="rounded bg-white border border-slate-200 p-2.5">
                <div className="text-slate-500">Noindex Gate</div>
                <div className="text-base font-bold text-amber-700 tabular-nums">{autopilotHealth.lowQualityNoindexCount ?? 0}</div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded bg-white border border-slate-200 px-3 py-2 text-xs text-slate-600">
              <div className="font-mono break-all">
                Key: <span className="text-slate-900 font-semibold">{autopilotHealth.indexNowQueue?.key || '7f4b9c2e8a1d6f3b0e5a9c4d7b2f8e1a'}</span>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <span>
                  Last push: <strong className="text-slate-800">{autopilotHealth.indexNowQueue?.lastStatus || 'ready'}</strong>
                </span>
                {autopilotHealth.indexNowQueue?.lastPingAt && (
                  <span className="text-slate-500">
                    ({new Date(autopilotHealth.indexNowQueue.lastPingAt).toLocaleString()})
                  </span>
                )}
                <a
                  href={`/${autopilotHealth.indexNowQueue?.key || '7f4b9c2e8a1d6f3b0e5a9c4d7b2f8e1a'}.txt`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#1D4ED8] hover:underline inline-flex items-center gap-1 font-medium"
                >
                  Verify .txt <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>

            {/* Live Self-Check Results */}
            {selfCheckResult && (
              <div className="rounded border border-slate-200 bg-white overflow-hidden">
                <div
                  className={`px-3.5 py-2 border-b border-slate-200 flex items-center justify-between text-xs font-semibold ${
                    selfCheckResult.allPassed ? 'bg-emerald-50 text-emerald-900' : 'bg-amber-50 text-amber-900'
                  }`}
                >
                  <span>
                    Live SEO Self-Check: {selfCheckResult.passed}/{selfCheckResult.total} Passed
                  </span>
                  {selfCheckResult.checkedAt && (
                    <span className="font-mono font-normal opacity-80">
                      {new Date(selfCheckResult.checkedAt).toLocaleTimeString()}
                    </span>
                  )}
                </div>
                <div className="divide-y divide-slate-100 text-xs">
                  {selfCheckResult.checks.map((c, idx) => (
                    <div key={`${c.name}-${idx}`} className="px-3.5 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                      <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
                        {c.pass ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        ) : (
                          <XCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />
                        )}
                        {c.name}
                      </span>
                      <span className="font-mono text-[11px] text-slate-500">{c.detail}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Needs Attention (noindex) List with Inline Editor */}
            {Array.isArray(autopilotHealth.lowQualityNoindexItems) && autopilotHealth.lowQualityNoindexItems.length > 0 && (
              <div className="rounded border border-amber-200 bg-white overflow-hidden">
                <div className="px-3.5 py-2.5 bg-amber-50 border-b border-amber-200 flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-bold text-amber-950">
                      Needs Attention (noindex) — {autopilotHealth.lowQualityNoindexCount} Listing{autopilotHealth.lowQualityNoindexCount === 1 ? '' : 's'}
                    </h4>
                    <p className="text-[11px] text-amber-800">
                      Fill in real missing details directly here. Saved edits immediately re-evaluate quality gates and update sitemaps.
                    </p>
                  </div>
                </div>
                <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
                  {autopilotHealth.lowQualityNoindexItems.map((item: any) => {
                    const rowKey = `${item.entityType}:${item.id}`;
                    const isEditing = editingNoindexKey === rowKey && editDraft;
                    return (
                      <div key={rowKey} className="p-3 text-xs space-y-2">
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                          <div className="space-y-0.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[10px] font-semibold">
                                {item.entityType}
                              </span>
                              <span className="font-semibold text-slate-900">{item.title || item.id}</span>
                              <span className="font-mono text-[11px] text-slate-400">{item.path}</span>
                            </div>
                            <div className="text-[11px] text-amber-800">
                              Missing/flagged: {Array.isArray(item.reasons) ? item.reasons.join(', ') : 'quality gate'}
                            </div>
                          </div>
                          {!isEditing && (
                            <button
                              type="button"
                              onClick={() => startEditingNoindexItem(item)}
                              className="px-2.5 py-1 rounded bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 font-semibold text-[11px] cursor-pointer shrink-0"
                            >
                              Edit Details
                            </button>
                          )}
                        </div>
                        {isEditing && (
                          <form onSubmit={handleSaveNoindexRepair} className="rounded bg-slate-50 border border-slate-200 p-3 space-y-2.5">
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                              <div>
                                <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Title / Name</label>
                                <input
                                  type="text"
                                  value={editDraft.title}
                                  onChange={(e) => setEditDraft({ ...editDraft, title: e.target.value })}
                                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded"
                                  required
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Category</label>
                                <input
                                  type="text"
                                  value={editDraft.category}
                                  onChange={(e) => setEditDraft({ ...editDraft, category: e.target.value })}
                                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Country</label>
                                <input
                                  type="text"
                                  value={editDraft.country}
                                  onChange={(e) => setEditDraft({ ...editDraft, country: e.target.value })}
                                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded"
                                />
                              </div>
                            </div>
                            <div>
                              <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Real Description / Specifications</label>
                              <textarea
                                rows={2}
                                value={editDraft.description}
                                onChange={(e) => setEditDraft({ ...editDraft, description: e.target.value })}
                                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded"
                                placeholder="Enter verified product/supplier/RFQ description..."
                              />
                            </div>
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingNoindexKey(null);
                                  setEditDraft(null);
                                }}
                                className="px-2.5 py-1 rounded text-[11px] font-semibold bg-white border border-slate-300 text-slate-600 cursor-pointer"
                              >
                                Cancel
                              </button>
                              <button
                                type="submit"
                                disabled={isSavingNoindexFix}
                                className="px-3 py-1 rounded text-[11px] font-semibold bg-[#1D4ED8] hover:bg-[#1E40AF] text-white cursor-pointer disabled:opacity-50"
                              >
                                {isSavingNoindexFix ? 'Saving…' : 'Save & Re-Index'}
                              </button>
                            </div>
                          </form>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        ) : (
          <p className="text-xs text-slate-500">
            Autopilot telemetry loads automatically when signed in as an authorized administrator.
          </p>
        )}
      </div>

      {/* Live Search Demand Radar & Hub Promotion */}
      <AdminDemandRadarSection getAdminBearerToken={getAdminBearerToken} />

      {/* Real SMTP Alert Config Panel */}
      {isSettingsOpen && (
        <form
          onSubmit={handleSaveSettings}
          className="bg-slate-50 border border-slate-200 rounded-lg p-5 space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Server-Side SMTP HTTP Error Alerts
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                Dispatches real emails via <code className="font-mono">/api/v1/seo/send-alert</code>{' '}
                when live 404 or 500 counts reach your threshold.
              </p>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={tempSettings.enabled}
                onChange={(e) => setTempSettings({ ...tempSettings, enabled: e.target.checked })}
                className="rounded border-slate-300 text-[#1D4ED8]"
              />
              Auto-Alert Enabled
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Alert Recipient Email
              </label>
              <input
                type="email"
                value={tempSettings.recipientEmail}
                onChange={(e) => setTempSettings({ ...tempSettings, recipientEmail: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
                required={tempSettings.enabled}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                404 Alert Threshold (Current: {http.status404})
              </label>
              <input
                type="number"
                min={1}
                value={tempSettings.threshold404}
                onChange={(e) =>
                  setTempSettings({ ...tempSettings, threshold404: Math.max(1, Number(e.target.value) || 1) })
                }
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                500 Alert Threshold (Current: {http.status500})
              </label>
              <input
                type="number"
                min={1}
                value={tempSettings.threshold500}
                onChange={(e) =>
                  setTempSettings({ ...tempSettings, threshold500: Math.max(1, Number(e.target.value) || 1) })
                }
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-md"
              />
            </div>
          </div>

          {lastAlertReceipt && (
            <div
              className={`p-3 rounded-md border text-xs ${
                lastAlertReceipt.success
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-red-50 border-red-200 text-red-900'
              }`}
            >
              <strong>
                {lastAlertReceipt.success
                  ? `SMTP alert sent to ${lastAlertReceipt.recipientEmail}`
                  : 'SMTP alert failed'}
              </strong>
              {lastAlertReceipt.messageId ? ` · Message ID: ${lastAlertReceipt.messageId}` : ''}
              {lastAlertReceipt.message ? ` · ${lastAlertReceipt.message}` : ''}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              disabled={isSendingTestAlert || !tempSettings.recipientEmail}
              onClick={() => void handleSendTestAlert()}
              className="px-4 py-2 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{isSendingTestAlert ? 'Sending...' : 'Send Real Test Email'}</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsSettingsOpen(false)}
                className="px-3.5 py-2 rounded-md text-xs font-semibold text-slate-600 bg-white border border-slate-300 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="px-4 py-2 rounded-md bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                Save Thresholds
              </button>
            </div>
          </div>
        </form>
      )}

      {/* 4 Real Live Server KPIs (Zero Synthetic Fallbacks) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-slate-200 rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-slate-200 bg-white">
        <div className="p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Live sitemap.xml URLs</span>
            <FileCode className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1.5">
            {isLoading ? '…' : (serverData?.sitemapUrlsCount ?? 0).toLocaleString()}
          </div>
          <a
            href="/sitemap.xml"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] hover:underline"
          >
            Inspect /sitemap.xml
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>

        <div className="p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Published SEO Blogs</span>
            <Globe className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1.5">
            {isLoading ? '…' : blogAuditSummary.total}
          </div>
          <div className="text-xs text-slate-600 mt-1 tabular-nums">
            {blogAuditSummary.passed}/{blogAuditSummary.total} pass all on-page SEO checks
          </div>
        </div>

        <div className="p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Live Server HTTP Requests</span>
            <Activity className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1.5">
            {isLoading ? '…' : http.totalRequests.toLocaleString()}
          </div>
          <div className="text-xs text-slate-600 mt-1 tabular-nums">
            200: {http.status200} · 404: {http.status404} · 500: {http.status500}
          </div>
        </div>

        <div className="p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Measured Avg Latency</span>
            <Gauge className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1.5">
            {isLoading ? '…' : http.totalRequests > 0 ? `${http.avgLatencyMs}ms` : '—'}
          </div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">
            Server uptime: {formatUptime(serverData?.serverUptimeSeconds || 0)}
          </div>
        </div>
      </div>

      {/* Live HTTP Route & Sitemap Verification Table */}
      <section className="border border-slate-200 rounded-lg bg-white overflow-hidden">
        <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Live HTTP Route &amp; Sitemap Probe Results
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Direct HTTP GET responses measured live against this running Express server.
            </p>
          </div>
          <span className="text-xs font-mono font-semibold text-slate-600 tabular-nums">
            {probedRoutes.length} routes checked
          </span>
        </div>

        {probedRoutes.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm font-medium text-slate-800">No route probe has been run since server boot.</p>
            <p className="text-xs text-slate-500 mt-1">
              Click <strong>Run Live HTTP Route Probe</strong> above to verify real HTTP status codes,
              content types, byte sizes, and latency for <code className="font-mono">/robots.txt</code>,{' '}
              <code className="font-mono">/sitemap.xml</code>, and your published blog URLs.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Probed Path</th>
                  <th className="px-4 py-3">HTTP Status</th>
                  <th className="px-4 py-3">Content-Type</th>
                  <th className="px-4 py-3 text-right">Response Size</th>
                  <th className="px-4 py-3 text-right">Latency</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {probedRoutes.map((route, idx) => (
                  <tr key={`${route.url}-${idx}`} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5 font-mono text-xs text-slate-800">{route.url}</td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-mono font-semibold tabular-nums ${
                          route.statusCode >= 200 && route.statusCode < 300
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : route.statusCode === 404
                              ? 'bg-amber-50 text-amber-800 border border-amber-200'
                              : 'bg-red-50 text-red-800 border border-red-200'
                        }`}
                      >
                        {route.statusCode}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs text-slate-600">
                      {String(route.contentType || 'unknown').split(';')[0]}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs text-slate-700 text-right tabular-nums">
                      {Number(route.bytes || 0).toLocaleString()} B
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs font-semibold text-slate-900 text-right tabular-nums">
                      {route.latencyMs}ms
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Real On-Page SEO Audit for Live Published Blogs */}
      <section className="border border-slate-200 rounded-lg bg-white overflow-hidden">
        <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Live On-Page SEO Audit (Published Blogs)
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Validates actual title length (&le; 60 chars), meta description (&le; 155 chars), 1
              primary + 4 long-tail keywords, and Article JSON-LD schema on your published blog posts.
            </p>
          </div>
          <span className="text-xs font-semibold text-slate-600 tabular-nums">
            {blogAuditSummary.passed} of {blogAuditSummary.total} passing all checks
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left border-collapse text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3">Published Blog &amp; URL</th>
                <th className="px-4 py-3 text-center">SEO Title (&le;60)</th>
                <th className="px-4 py-3 text-center">Meta Desc (&le;155)</th>
                <th className="px-4 py-3 text-center">Keywords (1+4)</th>
                <th className="px-4 py-3 text-center">Article JSON-LD</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {blogAuditSummary.rows.map((row) => (
                <tr key={row.post.slug} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    {onOpenBlogArticle ? (
                      <button
                        type="button"
                        onClick={() => onOpenBlogArticle(row.post.slug)}
                        className="font-semibold text-slate-900 hover:text-[#1D4ED8] text-left cursor-pointer"
                      >
                        {row.post.seo_title || row.post.title}
                      </button>
                    ) : (
                      <div className="font-semibold text-slate-900">
                        {row.post.seo_title || row.post.title}
                      </div>
                    )}
                    <div className="font-mono text-xs text-slate-500 mt-0.5">
                      /blog/{row.post.slug}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-center tabular-nums">
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-semibold ${
                        row.titleOk ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {row.titleOk ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                      {row.seoTitleLen}/60
                    </span>
                  </td>
                  <td className="px-4 py-3 text-center tabular-nums">
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-semibold ${
                        row.metaOk ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {row.metaOk ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                      {row.metaDescLen}/155
                    </span>
                  </td>
                  <td className="px-4 py-3 text-center tabular-nums">
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-semibold ${
                        row.keywordsOk ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {row.keywordsOk ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                      1 + {row.longTailCount}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-semibold ${
                        row.schemaOk ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {row.schemaOk ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                      {row.schemaOk ? 'Valid' : 'Missing'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Real Recent 404/500 Server Error Log (Only shown if real errors occurred) */}
      {http.recentErrors.length > 0 && (
        <section className="border border-slate-200 rounded-lg bg-white overflow-hidden">
          <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200">
            <h3 className="text-sm font-semibold text-slate-900">
              Recent Live 404 / 500 Responses Recorded by Express
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <tr>
                  <th className="px-4 py-2.5">Method &amp; URL</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5 text-right">Latency</th>
                  <th className="px-4 py-2.5 text-right">Recorded At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {http.recentErrors.slice(0, 15).map((entry, idx) => (
                  <tr key={`${entry.url}-${entry.timestamp}-${idx}`}>
                    <td className="px-4 py-2 font-mono text-slate-800">
                      {entry.method} {entry.url}
                    </td>
                    <td className="px-4 py-2 font-mono font-semibold text-amber-800">
                      {entry.statusCode}
                    </td>
                    <td className="px-4 py-2 font-mono text-right tabular-nums text-slate-700">
                      {entry.latencyMs}ms
                    </td>
                    <td className="px-4 py-2 font-mono text-right tabular-nums text-slate-500">
                      {new Date(entry.timestamp).toLocaleTimeString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
