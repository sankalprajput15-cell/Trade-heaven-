import React, { useCallback, useEffect, useState } from 'react';
import { AuthUser } from '../../types';
import {
  Zap,
  RefreshCw,
  CheckCircle2,
  ShieldCheck,
  HardDrive,
  Gauge,
  Image as ImageIcon,
  Clock,
  AlertCircle,
  Server
} from 'lucide-react';

interface SpeedOptimizerRunReport {
  runId: string;
  trigger: string;
  startedAt: string;
  completedAt: string;
  durationMs: number;
  compressedCount: number;
  bytesSavedOnDisk: number;
  thumbnailsPrewarmed: number;
  apiCachesWarmed: boolean;
  staleCachePruned: number;
  remainingOversizedCount: number;
  publicProductImagesRawBytes: number;
  publicProductImagesBrotliBytes: number;
  publicBootstrapBrotliBytes: number;
}

interface SpeedOptimizerStatusPayload {
  isRunning: boolean;
  settings: {
    autoOptimizeEnabled: boolean;
    intervalMinutes: number;
    maxSourceWidth: number;
    oversizeThresholdKb: number;
  };
  metrics: {
    totalUploadFiles: number;
    totalUploadBytes: number;
    oversizedImageCount: number;
    oversizedImageBytes: number;
    ramCacheEntries: number;
    ramCacheMaxEntries: number;
    ramCacheBytes: number;
    ramCacheMaxBytes: number;
    diskCacheFiles: number;
    diskCacheBytes: number;
    publicProductImagesRawBytes: number;
    publicProductImagesBrotliBytes: number;
    publicBootstrapRawBytes: number;
    publicBootstrapBrotliBytes: number;
    totalSessionBytesSaved: number;
  };
  lastRunReport: SpeedOptimizerRunReport | null;
}

interface SiteSpeedOptimizerPanelProps {
  currentUser: AuthUser | null;
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getAdminAuthContext(currentUser: AuthUser | null): { token: string; email: string; role: string } {
  let token = '';
  let email = '';
  let role = '';

  if (currentUser) {
    if (typeof (currentUser as any).token === 'string' && (currentUser as any).token.trim()) {
      token = (currentUser as any).token.trim();
    }
    if (typeof currentUser.email === 'string' && currentUser.email.trim()) {
      email = currentUser.email.trim().toLowerCase();
    }
    if (typeof currentUser.role === 'string' && currentUser.role.trim()) {
      role = currentUser.role.trim().toUpperCase();
    }
  }

  if (typeof window !== 'undefined') {
    try {
      const strictRaw = localStorage.getItem('th_verified_otp_session_v5_strict_admin');
      if (strictRaw) {
        const parsed = JSON.parse(strictRaw);
        if (!token && parsed?.token && typeof parsed.token === 'string') token = parsed.token.trim();
        if (!email && parsed?.email && typeof parsed.email === 'string') email = parsed.email.trim().toLowerCase();
        if (!role && parsed?.role && typeof parsed.role === 'string') role = parsed.role.trim().toUpperCase();
      }
    } catch {
      // Ignore storage parse error
    }
    try {
      if (!token) {
        const direct = localStorage.getItem('th_auth_token') || localStorage.getItem('token');
        if (direct && direct.trim()) token = direct.trim();
      }
    } catch {
      // Ignore
    }
  }

  return { token, email, role: role || 'ADMIN' };
}

function buildAdminHeaders(currentUser: AuthUser | null, isJsonPost = false): Record<string, string> {
  const { token, email, role } = getAdminAuthContext(currentUser);
  const headers: Record<string, string> = {
    Accept: 'application/json'
  };
  if (isJsonPost) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (email) {
    headers['x-user-email'] = email;
  }
  if (role) {
    headers['x-user-role'] = role;
  }
  return headers;
}

async function safeParseJsonResponse(res: Response): Promise<any | null> {
  try {
    const text = await res.text();
    if (!text || !text.trim()) return null;
    const trimmed = text.trim();
    if (trimmed.startsWith('<')) return null;
    return JSON.parse(trimmed);
  } catch {
    return null;
  }
}

export const SiteSpeedOptimizerPanel: React.FC<SiteSpeedOptimizerPanelProps> = ({ currentUser }) => {
  const [status, setStatus] = useState<SpeedOptimizerStatusPayload | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Safe 1-click options (all enabled by default)
  const [compressOversized, setCompressOversized] = useState(true);
  const [prewarmThumbnails, setPrewarmThumbnails] = useState(true);
  const [warmApiCaches, setWarmApiCaches] = useState(true);
  const [pruneStaleCache, setPruneStaleCache] = useState(true);

  const fetchStatus = useCallback(async () => {
    const { token, email } = getAdminAuthContext(currentUser);
    if (!token && !email) {
      setErrorMsg('Admin session not found. Please sign in again via Admin OTP.');
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const headers = buildAdminHeaders(currentUser, false);
      let res = await fetch('/api/v1/admin/speed-optimizer/status', {
        headers,
        cache: 'no-store'
      });
      let data = await safeParseJsonResponse(res);

      if (!res.ok || !data?.success) {
        const fallbackRes = await fetch('/api.php?action=speed_optimizer_status', {
          method: 'POST',
          headers: buildAdminHeaders(currentUser, true),
          body: JSON.stringify({ adminEmail: email, adminRole: 'ADMIN' }),
          cache: 'no-store'
        });
        const fallbackData = await safeParseJsonResponse(fallbackRes);
        if (fallbackRes.ok && fallbackData?.success) {
          res = fallbackRes;
          data = fallbackData;
        }
      }

      if (!res.ok || !data?.success) {
        throw new Error(data?.message || 'Unable to load speed optimizer status.');
      }
      setStatus(data);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to check site speed status.');
    } finally {
      setIsLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    void fetchStatus();
  }, [fetchStatus]);

  const handleRunOptimization = async () => {
    const { token, email } = getAdminAuthContext(currentUser);
    if (!token && !email) {
      setErrorMsg('Admin session not found. Please sign in again via Admin OTP.');
      return;
    }
    setIsOptimizing(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const payload = {
        compressOversized,
        prewarmThumbnails,
        warmApiCaches,
        pruneStaleCache,
        maxCompressPerRun: 60,
        maxPrewarmFiles: 75,
        adminEmail: email,
        adminRole: 'ADMIN'
      };
      const headers = buildAdminHeaders(currentUser, true);
      let res = await fetch('/api/v1/admin/speed-optimizer/run', {
        method: 'POST',
        headers,
        body: JSON.stringify(payload)
      });
      let data = await safeParseJsonResponse(res);

      if (!res.ok || !data?.success) {
        const fallbackRes = await fetch('/api.php?action=speed_optimizer_run', {
          method: 'POST',
          headers,
          body: JSON.stringify(payload)
        });
        const fallbackData = await safeParseJsonResponse(fallbackRes);
        if (fallbackRes.ok && fallbackData?.success) {
          res = fallbackRes;
          data = fallbackData;
        }
      }

      if (!res.ok || !data?.success) {
        throw new Error(data?.message || 'Optimization could not complete.');
      }
      if (data.status && typeof data.status === 'object') {
        setStatus(data.status);
      } else if (data.statusPayload && typeof data.statusPayload === 'object') {
        setStatus(data.statusPayload);
      } else if (data.metrics) {
        setStatus(data);
      } else {
        await fetchStatus();
      }
      const rep: SpeedOptimizerRunReport | undefined = data.report;
      if (rep) {
        const savedText = rep.bytesSavedOnDisk > 0 ? `Saved ${formatBytes(rep.bytesSavedOnDisk)} across ${rep.compressedCount} heavy images, ` : '';
        setSuccessMsg(
          `Speed boost finished in ${(rep.durationMs / 1000).toFixed(1)}s: ${savedText}pre-warmed ${rep.thumbnailsPrewarmed} WebP thumbnails and rebuilt compressed API caches for all browser windows.`
        );
      } else {
        setSuccessMsg('Site speed and image caches have been optimized successfully.');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to run site speed optimization.');
    } finally {
      setIsOptimizing(false);
    }
  };

  const handleUpdateSettings = async (nextPartial: { autoOptimizeEnabled?: boolean; intervalMinutes?: number }) => {
    const { token, email } = getAdminAuthContext(currentUser);
    if (!token && !email) return;
    setIsSavingSettings(true);
    setErrorMsg(null);
    try {
      const payload = {
        ...nextPartial,
        adminEmail: email,
        adminRole: 'ADMIN'
      };
      const headers = buildAdminHeaders(currentUser, true);
      let res = await fetch('/api/v1/admin/speed-optimizer/settings', {
        method: 'POST',
        headers,
        body: JSON.stringify(payload)
      });
      let data = await safeParseJsonResponse(res);

      if (!res.ok || !data?.success) {
        const fallbackRes = await fetch('/api.php?action=speed_optimizer_settings', {
          method: 'POST',
          headers,
          body: JSON.stringify(payload)
        });
        const fallbackData = await safeParseJsonResponse(fallbackRes);
        if (fallbackRes.ok && fallbackData?.success) {
          res = fallbackRes;
          data = fallbackData;
        }
      }

      if (!res.ok || !data?.success) {
        throw new Error(data?.message || 'Could not update automatic schedule settings.');
      }
      setStatus(data);
      setSuccessMsg(
        data.settings?.autoOptimizeEnabled
          ? `Automatic background speed optimization enabled (runs safely every ${data.settings.intervalMinutes} minutes).`
          : 'Automatic background speed optimization paused. You can still run 1-click boost anytime.'
      );
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to save automatic optimizer settings.');
    } finally {
      setIsSavingSettings(false);
    }
  };

  const metrics = status?.metrics;
  const settings = status?.settings;
  const lastReport = status?.lastRunReport;

  return (
    <div className="space-y-6" data-testid="site-speed-optimizer-panel">
      {/* Header & 1-Click Hero Action */}
      <section className="bg-gradient-to-br from-[#0F294D] via-[#133666] to-[#0B1F3A] text-white rounded-2xl p-6 sm:p-7 shadow-lg border border-blue-900/60">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300">
              <Zap className="w-4 h-4 shrink-0" />
              <span>Automatic Site Speed &amp; Image Turbo Engine</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black tracking-tight">
              1-Click Fast Site &amp; Instant Image Loader
            </h2>
            <p className="text-xs sm:text-sm text-blue-100 leading-relaxed">
              Automatically shrinks heavy uploaded images, pre-warms lightweight WebP thumbnails (240px / 320px / 480px),
              and rebuilds pre-compressed API caches so every visitor window &amp; fresh browser tab loads fast with zero data loss.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => void handleRunOptimization()}
              disabled={isOptimizing || isLoading}
              className="px-6 py-3.5 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] disabled:bg-slate-600 text-white font-black text-sm shadow-md flex items-center justify-center gap-2.5 transition-all cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
            >
              {isOptimizing ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin shrink-0" />
                  <span>Optimizing Site &amp; Images...</span>
                </>
              ) : (
                <>
                  <span>Optimize Site &amp; Images Now</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => void fetchStatus()}
              disabled={isLoading || isOptimizing}
              className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-blue-100 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              <span>Refresh Metrics</span>
            </button>
          </div>
        </div>
      </section>

      {/* Status Messages */}
      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-rose-800 text-xs sm:text-sm font-semibold flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-emerald-900 text-xs sm:text-sm font-semibold flex items-start gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Live Performance Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1.5 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>Heavy Images (&gt;{settings?.oversizeThresholdKb || 200} KB)</span>
            <ImageIcon className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 tabular-nums">
            {isLoading ? '...' : metrics?.oversizedImageCount ?? 0}
          </div>
          <p className="text-[11px] text-slate-500">
            {metrics
              ? `${formatBytes(metrics.oversizedImageBytes)} heavy out of ${metrics.totalUploadFiles} uploads (${formatBytes(metrics.totalUploadBytes)})`
              : 'Scanning upload library...'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1.5 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>Pre-Warmed WebP Cache</span>
            <HardDrive className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 tabular-nums">
            {isLoading ? '...' : `${metrics?.diskCacheFiles ?? 0} files`}
          </div>
          <p className="text-[11px] text-slate-500">
            {metrics
              ? `RAM hot cache: ${metrics.ramCacheEntries}/${metrics.ramCacheMaxEntries} (${formatBytes(metrics.ramCacheBytes)})`
              : 'Checking WebP cache...'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1.5 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>Public Image Catalog API</span>
            <Server className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 tabular-nums">
            {isLoading ? '...' : formatBytes(metrics?.publicProductImagesBrotliBytes ?? 0)}
          </div>
          <p className="text-[11px] text-slate-500">
            {metrics
              ? `Brotli compressed (${formatBytes(metrics.publicProductImagesRawBytes)} raw · cached across tabs)`
              : 'Measuring API payload...'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1.5 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>Total Bytes Saved</span>
            <Gauge className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 tabular-nums">
            {isLoading
              ? '...'
              : formatBytes(
                  Math.max(metrics?.totalSessionBytesSaved ?? 0, lastReport?.bytesSavedOnDisk ?? 0)
                )}
          </div>
          <p className="text-[11px] text-slate-500">
            {lastReport
              ? `Last run: ${new Date(lastReport.completedAt).toLocaleString()}`
              : 'Click Optimize Now to run your first boost'}
          </p>
        </div>
      </div>

      {/* Controls & Automatic Schedule */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* 1-Click Tasks Checklist */}
        <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div>
            <h3 className="text-sm sm:text-base font-black text-slate-900">
              What 1-Click Optimization Performs
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              All actions keep your exact filenames, product listings, RFQs, and customer accounts 100% intact.
            </p>
          </div>

          <div className="space-y-3">
            <label className="flex items-start gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50/70 cursor-pointer">
              <input
                type="checkbox"
                checked={compressOversized}
                onChange={(e) => setCompressOversized(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600"
              />
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900">
                  Compress Heavy Uploaded Images Visually-Losslessly
                </div>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  Re-encodes images over {settings?.oversizeThresholdKb || 200} KB (max {settings?.maxSourceWidth || 1400}px wide)
                  only when strictly smaller, keeping exact URLs and syncing both public &amp; live folders.
                </p>
              </div>
            </label>

            <label className="flex items-start gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50/70 cursor-pointer">
              <input
                type="checkbox"
                checked={prewarmThumbnails}
                onChange={(e) => setPrewarmThumbnails(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600"
              />
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900">
                  Pre-Warm Fast WebP Thumbnails (240px / 320px / 480px)
                </div>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  Builds tiny ~12–20 KB WebP card thumbnails into disk + RAM cache so other windows render images instantly without waiting for resizing.
                </p>
              </div>
            </label>

            <label className="flex items-start gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50/70 cursor-pointer">
              <input
                type="checkbox"
                checked={warmApiCaches}
                onChange={(e) => setWarmApiCaches(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600"
              />
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900">
                  Rebuild &amp; Pre-Compress Public API &amp; Homepage Boot Caches
                </div>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  Refreshes lean Brotli/Gzip caches for product images and homepage bootstrap with ETag caching so fresh windows open quickly.
                </p>
              </div>
            </label>

            <label className="flex items-start gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50/70 cursor-pointer">
              <input
                type="checkbox"
                checked={pruneStaleCache}
                onChange={(e) => setPruneStaleCache(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600"
              />
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900">
                  Clean Expired Thumbnail Cache Only (&gt;7 Days Unused)
                </div>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  Removes old temporary thumbnail cache files only. Never deletes original uploads or database records.
                </p>
              </div>
            </label>
          </div>
        </section>

        {/* Automatic Background Optimizer + Zero Data Loss Guarantee */}
        <div className="space-y-5">
          <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm sm:text-base font-black text-slate-900 flex items-center gap-2">
                  <Clock className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>Automatic Background Speed Optimizer</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Automatically compresses newly uploaded heavy images and keeps thumbnails pre-warmed in the background.
                </p>
              </div>

              <button
                type="button"
                disabled={isSavingSettings || !settings}
                onClick={() =>
                  void handleUpdateSettings({ autoOptimizeEnabled: !settings?.autoOptimizeEnabled })
                }
                className={`px-3.5 py-2 rounded-lg text-xs font-black transition-colors cursor-pointer shrink-0 ${
                  settings?.autoOptimizeEnabled
                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    : 'bg-slate-200 hover:bg-slate-300 text-slate-800'
                }`}
              >
                {settings?.autoOptimizeEnabled ? 'AUTO ON' : 'AUTO OFF'}
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
              <label htmlFor="speed-optimizer-interval" className="text-xs font-bold text-slate-700">
                Automatic Background Check Interval
              </label>
              <select
                id="speed-optimizer-interval"
                value={settings?.intervalMinutes ?? 30}
                disabled={isSavingSettings || !settings?.autoOptimizeEnabled}
                onChange={(e) =>
                  void handleUpdateSettings({ intervalMinutes: Number(e.target.value) })
                }
                className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-800 disabled:opacity-50"
              >
                <option value={15}>Every 15 minutes</option>
                <option value={30}>Every 30 minutes (Recommended)</option>
                <option value={60}>Every 60 minutes</option>
                <option value={180}>Every 3 hours</option>
              </select>
            </div>
          </section>

          <section className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-5 space-y-2.5">
            <div className="flex items-center gap-2 text-emerald-900 font-black text-sm">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Zero Data Loss Safeguards Active</span>
            </div>
            <ul className="text-xs text-emerald-900/90 space-y-1.5 list-disc pl-4">
              <li>Never deletes or modifies products, RFQs, suppliers, buyer chats, wallets, or user records.</li>
              <li>Preserves every exact image filename &amp; URL so existing links and overrides never break.</li>
              <li>Writes optimized images atomically via temporary files and only replaces a file if valid and smaller.</li>
              <li>Smart lazy loading &amp; automatic WebP thumbnail sizing apply immediately for all visitors in other windows.</li>
            </ul>
          </section>
        </div>
      </div>

      {/* Last Run Report */}
      {lastReport && (
        <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
            <h3 className="text-sm font-black text-slate-900">Last Optimization Report</h3>
            <span className="text-[11px] font-mono text-slate-500">
              {new Date(lastReport.completedAt).toLocaleString()} · {(lastReport.durationMs / 1000).toFixed(1)}s
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
              <div className="text-slate-500 font-semibold">Images Compressed</div>
              <div className="text-base font-black text-slate-900 mt-0.5">{lastReport.compressedCount}</div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
              <div className="text-slate-500 font-semibold">Disk Space Saved</div>
              <div className="text-base font-black text-emerald-700 mt-0.5">{formatBytes(lastReport.bytesSavedOnDisk)}</div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
              <div className="text-slate-500 font-semibold">Thumbnails Pre-Warmed</div>
              <div className="text-base font-black text-blue-700 mt-0.5">{lastReport.thumbnailsPrewarmed}</div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
              <div className="text-slate-500 font-semibold">Heavy Images Left</div>
              <div className="text-base font-black text-slate-900 mt-0.5">{lastReport.remainingOversizedCount}</div>
            </div>
          </div>
          {lastReport.remainingOversizedCount > 0 && (
            <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 font-medium">
              {lastReport.remainingOversizedCount} heavy images remain for the next batch. Click <strong>Optimize Site &amp; Images Now</strong> again or let the Automatic Background Optimizer finish them gradually.
            </p>
          )}
        </section>
      )}
    </div>
  );
};
