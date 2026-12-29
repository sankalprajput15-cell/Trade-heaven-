import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Building2,
  CheckCircle2,
  Clock,
  Database,
  Download,
  ExternalLink,
  FileCheck,
  Filter,
  Globe,
  History,
  Image as ImageIcon,
  Layers,
  Loader2,
  Mail,
  Phone,
  Play,
  Printer,
  RefreshCw,
  Search,
  ShieldCheck,
  Square,
  Trash2,
  Users,
  XCircle
} from 'lucide-react';

interface CommodityItem {
  name: string;
  category: string;
  existingBuyerCount: number;
  source: string;
}

interface BuyerRecord {
  companyName: string;
  commodity: string;
  wave: number;
  status:
    | 'google_verified_saved'
    | 'google_verified_preview'
    | 'duplicate_skipped'
    | 'directory_rejected'
    | 'unverified_skipped';
  verificationMethod: string;
  website: string;
  email: string;
  phone: string;
  contactName: string;
  country: string;
  city: string;
  imageUrl: string;
  savedUrl: string;
  entityId: string;
  note: string;
}

interface CommoditySummaryRow {
  commodity: string;
  category: string;
  wavesRun: number;
  discovered: number;
  verifiedAndSaved: number;
  duplicatesSkipped: number;
  rejectedDirectory: number;
  unverifiedSkipped: number;
  withWebsite: number;
  withEmail: number;
  withPhone: number;
  withImage: number;
  errors: number;
}

interface FeatureExecutedRow {
  id: string;
  label: string;
  status: 'completed' | 'partial' | 'skipped' | 'warning';
  detail: string;
}

interface CitationItem {
  title: string;
  url: string;
}

interface AutoBuyerRunReport {
  id: string;
  startedAt: string;
  finishedAt: string;
  durationSec: number;
  status: 'completed' | 'stopped_by_user' | 'error';
  market: string;
  waveMode: string;
  wavesCompleted: number;
  autoSaveEnabled: boolean;
  strictWebsiteMatch: boolean;
  commoditiesTotal: number;
  commoditiesScanned: number;
  totals: {
    discovered: number;
    verifiedAndSaved: number;
    duplicatesSkipped: number;
    rejectedDirectory: number;
    unverifiedSkipped: number;
    withWebsite: number;
    withEmail: number;
    withPhone: number;
    withImage: number;
    errorsCount: number;
  };
  featuresExecuted: FeatureExecutedRow[];
  perCommodity: CommoditySummaryRow[];
  records: BuyerRecord[];
  citations: CitationItem[];
  errors: string[];
  savedAt?: string;
}

interface AutoBuyerDiscoveryModuleProps {
  authToken?: string;
  onBuyersSaved?: (savedCount: number) => void;
}

const TARGET_MARKETS = [
  'Global',
  'United States',
  'United Kingdom',
  'European Union',
  'UAE / GCC',
  'India',
  'Singapore',
  'Germany',
  'Saudi Arabia',
  'Japan',
  'Australia',
  'Brazil',
  'Canada',
  'Turkey',
  'South Korea',
  'Netherlands'
];

const WAVE_OPTIONS = [
  { value: '1', label: '1 Wave per commodity' },
  { value: '3', label: '3 Waves per commodity' },
  { value: '5', label: '5 Waves per commodity' },
  { value: '10', label: '10 Waves per commodity' },
  { value: 'unlimited', label: 'Unlimited (Continuous loop until Stop)' }
];

const EMPTY_TOTALS = {
  discovered: 0,
  verifiedAndSaved: 0,
  duplicatesSkipped: 0,
  rejectedDirectory: 0,
  unverifiedSkipped: 0,
  withWebsite: 0,
  withEmail: 0,
  withPhone: 0,
  withImage: 0,
  errorsCount: 0
};

function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (hrs > 0) return `${hrs}h ${String(mins).padStart(2, '0')}m ${String(rem).padStart(2, '0')}s`;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function escapeCsvCell(val: unknown): string {
  const s = String(val ?? '');
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function statusBadgeMeta(status: BuyerRecord['status']): { label: string; cls: string } {
  switch (status) {
    case 'google_verified_saved':
      return {
        label: 'Verified & Saved',
        cls: 'bg-emerald-50 text-emerald-700 border border-emerald-200'
      };
    case 'google_verified_preview':
      return {
        label: 'Verified (Preview)',
        cls: 'bg-blue-50 text-blue-700 border border-blue-200'
      };
    case 'duplicate_skipped':
      return {
        label: 'Duplicate Skipped',
        cls: 'bg-slate-100 text-slate-600 border border-slate-200'
      };
    case 'directory_rejected':
      return {
        label: 'Directory Blocked',
        cls: 'bg-rose-50 text-rose-700 border border-rose-200'
      };
    default:
      return {
        label: 'Unverified Skipped',
        cls: 'bg-amber-50 text-amber-700 border border-amber-200'
      };
  }
}

function buildFeaturesList(params: {
  commoditiesScanned: number;
  wavesCompleted: number;
  waveMode: string;
  totals: typeof EMPTY_TOTALS;
  citationsCount: number;
  autoSaveEnabled: boolean;
  strictWebsiteMatch: boolean;
  providerSeen: Set<string>;
  reportPersisted: boolean;
}): FeatureExecutedRow[] {
  const {
    commoditiesScanned,
    wavesCompleted,
    waveMode,
    totals,
    citationsCount,
    autoSaveEnabled,
    strictWebsiteMatch,
    providerSeen,
    reportPersisted
  } = params;
  const usedGoogle = providerSeen.has('gemini_google_grounding');
  return [
    {
      id: 'commodity_scan',
      label: 'Portal Commodity Index Scan',
      status: commoditiesScanned > 0 ? 'completed' : 'skipped',
      detail: `Scanned ${commoditiesScanned} listed portal commodit${commoditiesScanned === 1 ? 'y' : 'ies'}.`
    },
    {
      id: 'wave_engine',
      label: 'Unlimited Wave Rotation Engine',
      status: wavesCompleted > 0 ? 'completed' : 'skipped',
      detail: `Executed ${wavesCompleted} wave${wavesCompleted === 1 ? '' : 's'} (${waveMode === 'unlimited' ? 'Continuous Unlimited mode' : `${waveMode}-wave mode`}) with rotating buyer procurement focus angles.`
    },
    {
      id: 'google_grounding',
      label: 'Google Search Grounding Discovery',
      status: usedGoogle ? 'completed' : totals.errorsCount > 0 ? 'warning' : 'skipped',
      detail: usedGoogle
        ? `Discovered ${totals.discovered} candidate buyer(s) with ${citationsCount} verified official citation(s).`
        : 'Live Google Search Grounding did not return results — check GEMINI_API_KEY and quota.'
    },
    {
      id: 'website_probe',
      label: 'Official Corporate Website Live Probe',
      status: totals.withWebsite > 0 ? 'completed' : 'partial',
      detail: `Confirmed ${totals.withWebsite} official corporate website(s) (strict website match: ${strictWebsiteMatch ? 'ON' : 'OFF'}).`
    },
    {
      id: 'directory_guard',
      label: 'Third-Party Directory Block Guard',
      status: 'completed',
      detail: `Blocked ${totals.rejectedDirectory} third-party directory/marketplace URL(s) (zero EC21/Alibaba/etc. links published).`
    },
    {
      id: 'contact_extract',
      label: 'Verbatim Email & Phone Extraction',
      status: totals.withEmail + totals.withPhone > 0 ? 'completed' : 'partial',
      detail: `Extracted ${totals.withEmail} real email(s) and ${totals.withPhone} real phone number(s) verbatim from verified sources.`
    },
    {
      id: 'image_binding',
      label: 'Official Logo & Trade Image Binding',
      status: totals.withImage > 0 ? 'completed' : 'partial',
      detail: `Bound ${totals.withImage} verified official og:image or sector-matched trade image(s).`
    },
    {
      id: 'duplicate_guard',
      label: 'Portal Duplicate Prevention Guard',
      status: 'completed',
      detail: `Skipped ${totals.duplicatesSkipped} company record(s) already listed on the portal or processed in an earlier wave.`
    },
    {
      id: 'auto_save',
      label: 'Auto-Save Verified Buyers to /buyers',
      status: !autoSaveEnabled ? 'skipped' : totals.verifiedAndSaved > 0 ? 'completed' : 'partial',
      detail: autoSaveEnabled
        ? `Published ${totals.verifiedAndSaved} verified buyer profile(s) live under /buyers and /company/{slug}.`
        : 'Preview-only mode — auto-save toggle was turned off.'
    },
    {
      id: 'cache_refresh',
      label: 'Portal Cache Refresh & Directory Sync',
      status: autoSaveEnabled && totals.verifiedAndSaved > 0 ? 'completed' : 'skipped',
      detail:
        autoSaveEnabled && totals.verifiedAndSaved > 0
          ? 'Invalidated public bootstrap cache and rebuilt catalog index so new buyers appear immediately.'
          : 'No new catalog writes required cache invalidation.'
    },
    {
      id: 'report_archive',
      label: 'Full Run Report Persistence',
      status: reportPersisted ? 'completed' : 'warning',
      detail: reportPersisted
        ? 'Saved full completion report to server history for future review and CSV/PDF export.'
        : 'Report generated in session (could not persist to server history).'
    }
  ];
}

export const AutoBuyerDiscoveryModule: React.FC<AutoBuyerDiscoveryModuleProps> = ({
  authToken,
  onBuyersSaved
}) => {
  const [commodities, setCommodities] = useState<CommodityItem[]>([]);
  const [totalExistingBuyers, setTotalExistingBuyers] = useState(0);
  const [geminiConfigured, setGeminiConfigured] = useState<boolean | null>(null);
  const [backendAvailable, setBackendAvailable] = useState(true);
  const [loadingCommodities, setLoadingCommodities] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Scope & controls
  const [scopeMode, setScopeMode] = useState<'all' | 'selected'>('all');
  const [selectedNames, setSelectedNames] = useState<Set<string>>(new Set());
  const [commoditySearch, setCommoditySearch] = useState('');
  const [market, setMarket] = useState('Global');
  const [waveMode, setWaveMode] = useState('unlimited');
  const [autoSaveEnabled, setAutoSaveEnabled] = useState(true);
  const [strictWebsiteMatch, setStrictWebsiteMatch] = useState(false);

  // Run state
  const [isRunning, setIsRunning] = useState(false);
  const [currentCommodityLabel, setCurrentCommodityLabel] = useState('');
  const [currentCategoryLabel, setCurrentCategoryLabel] = useState('');
  const [currentWave, setCurrentWave] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [progressStep, setProgressStep] = useState(0);
  const [progressTotal, setProgressTotal] = useState(0);
  const [liveTotals, setLiveTotals] = useState(EMPTY_TOTALS);
  const [liveMessage, setLiveMessage] = useState('');

  // Active report & saved history
  const [activeReport, setActiveReport] = useState<AutoBuyerRunReport | null>(null);
  const [savedReports, setSavedReports] = useState<AutoBuyerRunReport[]>([]);
  const [loadingReports, setLoadingReports] = useState(false);
  const [pendingDeleteReportId, setPendingDeleteReportId] = useState<string | null>(null);
  const [reportFilter, setReportFilter] = useState<'all' | BuyerRecord['status']>('all');
  const [recordSearch, setRecordSearch] = useState('');

  const cancelRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const authHeaders = useMemo(() => {
    const h: Record<string, string> = { 'Content-Type': 'application/json' };
    if (authToken) h.Authorization = `Bearer ${authToken}`;
    return h;
  }, [authToken]);

  const loadCommodities = useCallback(async () => {
    setLoadingCommodities(true);
    setLoadError('');
    try {
      const res = await fetch('/api/v1/admin/auto-buyers/commodities', {
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : undefined,
        cache: 'no-store'
      });
      if (res.status === 404) {
        setBackendAvailable(false);
        setLoadError(
          'The Auto Buyer Discovery Node/Express endpoint is not active on this host. Start the Node server backend to run unlimited Google Search Grounding discovery, or use PDF & Sheet Smart Importer.'
        );
        return;
      }
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = await res.json();
      setBackendAvailable(true);
      const list: CommodityItem[] = Array.isArray(data?.commodities) ? data.commodities : [];
      setCommodities(list);
      setTotalExistingBuyers(Number(data?.totalExistingBuyers || 0));
      setGeminiConfigured(typeof data?.geminiConfigured === 'boolean' ? data.geminiConfigured : null);
      setSelectedNames((prev) => (prev.size > 0 ? prev : new Set(list.map((c) => c.name))));
    } catch (err: any) {
      setLoadError(err?.message || 'Failed to load listed portal commodities.');
    } finally {
      setLoadingCommodities(false);
    }
  }, [authToken]);

  const loadSavedReports = useCallback(async () => {
    setLoadingReports(true);
    try {
      const res = await fetch('/api/v1/admin/auto-buyers/reports', {
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : undefined,
        cache: 'no-store'
      });
      if (!res.ok) return;
      const data = await res.json();
      const list: AutoBuyerRunReport[] = Array.isArray(data?.reports) ? data.reports : [];
      setSavedReports(list);
    } catch {
      // Non-fatal
    } finally {
      setLoadingReports(false);
    }
  }, [authToken]);

  useEffect(() => {
    void loadCommodities();
    void loadSavedReports();
    return () => {
      cancelRef.current = true;
      abortRef.current?.abort();
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [loadCommodities, loadSavedReports]);

  const filteredCommodities = useMemo(() => {
    const q = commoditySearch.trim().toLowerCase();
    if (!q) return commodities;
    return commodities.filter(
      (c) => c.name.toLowerCase().includes(q) || c.category.toLowerCase().includes(q)
    );
  }, [commodities, commoditySearch]);

  const targetCommodities = useMemo(() => {
    if (scopeMode === 'all') return commodities;
    return commodities.filter((c) => selectedNames.has(c.name));
  }, [commodities, scopeMode, selectedNames]);

  const toggleCommodity = (name: string) => {
    setSelectedNames((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  };

  const handleStop = () => {
    cancelRef.current = true;
    abortRef.current?.abort();
    setLiveMessage('Stopping after current request and compiling full completion report...');
  };

  const persistReport = async (report: AutoBuyerRunReport): Promise<boolean> => {
    try {
      const res = await fetch('/api/v1/admin/auto-buyers/reports', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ report })
      });
      if (!res.ok) return false;
      const data = await res.json();
      const saved: AutoBuyerRunReport = data?.report || report;
      setSavedReports((prev) => [saved, ...prev.filter((r) => r.id !== saved.id)]);
      return true;
    } catch {
      return false;
    }
  };

  const handleDeleteReport = async (id: string) => {
    try {
      await fetch(`/api/v1/admin/auto-buyers/reports/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : undefined
      });
      setSavedReports((prev) => prev.filter((r) => r.id !== id));
      if (activeReport?.id === id) setActiveReport(null);
    } finally {
      setPendingDeleteReportId(null);
    }
  };

  const handleStart = async () => {
    if (isRunning || targetCommodities.length === 0) return;
    cancelRef.current = false;
    setIsRunning(true);
    setLiveTotals({ ...EMPTY_TOTALS });
    setElapsedSec(0);
    setProgressStep(0);
    const isUnlimited = waveMode === 'unlimited';
    const maxWaves = isUnlimited ? Infinity : Math.max(1, Number(waveMode) || 1);
    setProgressTotal(isUnlimited ? 0 : maxWaves * targetCommodities.length);
    setCurrentWave(1);
    setLiveMessage('Initializing unlimited buyer discovery & Google verification pipeline...');

    const startedAtMs = Date.now();
    const startedAtIso = new Date(startedAtMs).toISOString();
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - startedAtMs) / 1000));
    }, 1000);

    const excludeSet = new Set<string>();
    const allRecords: BuyerRecord[] = [];
    const allCitationsMap = new Map<string, CitationItem>();
    const allErrors: string[] = [];
    const providerSeen = new Set<string>();
    const perCommodityMap = new Map<string, CommoditySummaryRow>();
    const totals = { ...EMPTY_TOTALS };
    let stepsDone = 0;
    let maxWaveReached = 0;
    let stoppedByUser = false;
    let fatalAbort = false;

    for (const c of targetCommodities) {
      perCommodityMap.set(c.name, {
        commodity: c.name,
        category: c.category,
        wavesRun: 0,
        discovered: 0,
        verifiedAndSaved: 0,
        duplicatesSkipped: 0,
        rejectedDirectory: 0,
        unverifiedSkipped: 0,
        withWebsite: 0,
        withEmail: 0,
        withPhone: 0,
        withImage: 0,
        errors: 0
      });
    }

    try {
      let wave = 1;
      while (wave <= maxWaves && !cancelRef.current) {
        maxWaveReached = wave;
        let consecutiveApiKeyMissing = 0;

        for (let i = 0; i < targetCommodities.length; i++) {
          if (cancelRef.current) {
            stoppedByUser = true;
            break;
          }
          const item = targetCommodities[i];
          setCurrentWave(wave);
          setCurrentCommodityLabel(item.name);
          setCurrentCategoryLabel(item.category);
          setLiveMessage(
            `Wave #${wave} (${i + 1}/${targetCommodities.length}): Searching Google & verifying official buyer websites for "${item.name}"...`
          );

          const controller = new AbortController();
          abortRef.current = controller;
          const reqTimeout = setTimeout(() => controller.abort(), 38000);

          const cRow = perCommodityMap.get(item.name)!;
          cRow.wavesRun += 1;

          try {
            const res = await fetch('/api/v1/admin/auto-buyers/discover-and-verify', {
              method: 'POST',
              headers: authHeaders,
              signal: controller.signal,
              body: JSON.stringify({
                commodity: item.name,
                category: item.category,
                market,
                wave,
                saveVerified: autoSaveEnabled,
                requireWebsiteMatch: strictWebsiteMatch,
                excludeNames: Array.from(excludeSet)
              })
            });
            clearTimeout(reqTimeout);

            if (res.status === 404) {
              setBackendAvailable(false);
              allErrors.push('Auto buyer backend route returned 404. Node/Express server is required.');
              fatalAbort = true;
              break;
            }

            const data = await res.json().catch(() => ({}));
            if (data?.provider) providerSeen.add(String(data.provider));

            if (Array.isArray(data?.errors) && data.errors.length > 0) {
              for (const errMsg of data.errors) {
                const text = String(errMsg);
                if (!allErrors.includes(text)) allErrors.push(text);
                if (/GEMINI_API_KEY is not configured/i.test(text)) {
                  consecutiveApiKeyMissing += 1;
                }
              }
              cRow.errors += data.errors.length;
              totals.errorsCount += data.errors.length;
            }

            const st = data?.stats || {};
            const disc = Number(st.discovered || 0);
            const saved = Number(st.verifiedAndSaved || 0);
            const dup = Number(st.duplicatesSkipped || 0);
            const rej = Number(st.rejectedDirectory || 0);
            const unv = Number(st.unverifiedSkipped || 0);
            const wSite = Number(st.withWebsite || 0);
            const wMail = Number(st.withEmail || 0);
            const wPhone = Number(st.withPhone || 0);
            const wImg = Number(st.withImage || 0);

            totals.discovered += disc;
            totals.verifiedAndSaved += saved;
            totals.duplicatesSkipped += dup;
            totals.rejectedDirectory += rej;
            totals.unverifiedSkipped += unv;
            totals.withWebsite += wSite;
            totals.withEmail += wMail;
            totals.withPhone += wPhone;
            totals.withImage += wImg;

            cRow.discovered += disc;
            cRow.verifiedAndSaved += saved;
            cRow.duplicatesSkipped += dup;
            cRow.rejectedDirectory += rej;
            cRow.unverifiedSkipped += unv;
            cRow.withWebsite += wSite;
            cRow.withEmail += wMail;
            cRow.withPhone += wPhone;
            cRow.withImage += wImg;

            if (Array.isArray(data?.records)) {
              for (const rec of data.records as BuyerRecord[]) {
                allRecords.push(rec);
                if (rec?.companyName) excludeSet.add(rec.companyName.toLowerCase());
              }
            }
            if (Array.isArray(data?.citations)) {
              for (const cit of data.citations as CitationItem[]) {
                if (cit?.url && !allCitationsMap.has(cit.url)) {
                  allCitationsMap.set(cit.url, cit);
                }
              }
            }

            if (saved > 0) {
              setTotalExistingBuyers((prev) => prev + saved);
              onBuyersSaved?.(saved);
            }

            setLiveTotals({ ...totals });

            // Avoid infinite spinning when no GEMINI_API_KEY is configured on server
            if (consecutiveApiKeyMissing >= 1) {
              allErrors.push(
                'Stopped automatically because GEMINI_API_KEY is missing on the server. Add GEMINI_API_KEY in server environment to enable live Google Search Grounding.'
              );
              fatalAbort = true;
              break;
            }
          } catch (err: any) {
            clearTimeout(reqTimeout);
            if (cancelRef.current) {
              stoppedByUser = true;
              break;
            }
            const msg =
              err?.name === 'AbortError'
                ? `Timed out while checking "${item.name}" wave #${wave}.`
                : `Request error for "${item.name}" wave #${wave}: ${err?.message || 'network error'}`;
            allErrors.push(msg);
            cRow.errors += 1;
            totals.errorsCount += 1;
            setLiveTotals({ ...totals });
          } finally {
            abortRef.current = null;
            stepsDone += 1;
            setProgressStep(stepsDone);
          }
        }

        if (fatalAbort || cancelRef.current) {
          if (cancelRef.current) stoppedByUser = true;
          break;
        }
        wave += 1;
      }
    } finally {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      const finishedAtMs = Date.now();
      const durationSec = Math.max(1, Math.round((finishedAtMs - startedAtMs) / 1000));
      setElapsedSec(durationSec);
      const scannedCount = Array.from(perCommodityMap.values()).filter((r) => r.wavesRun > 0).length;

      const reportId = `abrun_${finishedAtMs}`;
      const baseReport: AutoBuyerRunReport = {
        id: reportId,
        startedAt: startedAtIso,
        finishedAt: new Date(finishedAtMs).toISOString(),
        durationSec,
        status: fatalAbort ? 'error' : stoppedByUser ? 'stopped_by_user' : 'completed',
        market,
        waveMode,
        wavesCompleted: maxWaveReached,
        autoSaveEnabled,
        strictWebsiteMatch,
        commoditiesTotal: targetCommodities.length,
        commoditiesScanned: scannedCount,
        totals,
        featuresExecuted: buildFeaturesList({
          commoditiesScanned: scannedCount,
          wavesCompleted: maxWaveReached,
          waveMode,
          totals,
          citationsCount: allCitationsMap.size,
          autoSaveEnabled,
          strictWebsiteMatch,
          providerSeen,
          reportPersisted: true
        }),
        perCommodity: Array.from(perCommodityMap.values()).filter((r) => r.wavesRun > 0),
        records: allRecords,
        citations: Array.from(allCitationsMap.values()),
        errors: allErrors
      };

      const persisted = await persistReport(baseReport);
      const finalReport: AutoBuyerRunReport = {
        ...baseReport,
        featuresExecuted: buildFeaturesList({
          commoditiesScanned: scannedCount,
          wavesCompleted: maxWaveReached,
          waveMode,
          totals,
          citationsCount: allCitationsMap.size,
          autoSaveEnabled,
          strictWebsiteMatch,
          providerSeen,
          reportPersisted: persisted
        })
      };

      setActiveReport(finalReport);
      setReportFilter('all');
      setRecordSearch('');
      setIsRunning(false);
      setLiveMessage(
        stoppedByUser
          ? `Stopped cleanly — saved ${totals.verifiedAndSaved} verified buyer(s). Full report ready below.`
          : fatalAbort
            ? 'Run halted due to configuration error. Review details in the report below.'
            : `Completed — discovered ${totals.discovered}, verified & saved ${totals.verifiedAndSaved} buyer(s). Full report ready below.`
      );
      void loadCommodities();
    }
  };

  const filteredReportRecords = useMemo(() => {
    if (!activeReport) return [];
    const q = recordSearch.trim().toLowerCase();
    return activeReport.records.filter((rec) => {
      if (reportFilter !== 'all' && rec.status !== reportFilter) return false;
      if (!q) return true;
      return (
        rec.companyName.toLowerCase().includes(q) ||
        rec.commodity.toLowerCase().includes(q) ||
        rec.website.toLowerCase().includes(q) ||
        rec.email.toLowerCase().includes(q) ||
        rec.country.toLowerCase().includes(q)
      );
    });
  }, [activeReport, reportFilter, recordSearch]);

  const handleDownloadCsv = (report: AutoBuyerRunReport) => {
    const headers = [
      'Company Name',
      'Commodity',
      'Wave',
      'Status',
      'Verification Method',
      'Country',
      'City',
      'Official Website',
      'Email',
      'Phone',
      'Contact Name',
      'Image URL',
      'Portal URL',
      'Note'
    ];
    const rows = report.records.map((r) => [
      r.companyName,
      r.commodity,
      r.wave,
      r.status,
      r.verificationMethod,
      r.country,
      r.city,
      r.website,
      r.email,
      r.phone,
      r.contactName,
      r.imageUrl,
      r.savedUrl ? `https://tradeheaven.net${r.savedUrl}` : '',
      r.note
    ]);
    const csv = [
      headers.map(escapeCsvCell).join(','),
      ...rows.map((row) => row.map(escapeCsvCell).join(','))
    ].join('\r\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `trade-heaven-auto-buyers-report-${report.id}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6" data-testid="auto-buyer-discovery-module">
      {/* Header Banner */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-600 text-white">
                <Globe className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  Auto Buyer Discovery, Google Verification & Portal Save Engine
                </h2>
                <p className="text-sm text-slate-600">
                  Automatically discovers real B2B buyers across every commodity listed on Trade Heaven, verifies them via Google Search Grounding and live official websites, blocks third-party directories, and saves verified buyers live to <span className="font-semibold text-slate-800">/buyers</span> with a full completion report.
                </p>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href="/buyers"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Users className="h-4 w-4 text-blue-600" />
              Open Live /buyers
              <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
            </a>
            <button
              type="button"
              onClick={() => {
                void loadCommodities();
                void loadSavedReports();
              }}
              disabled={isRunning || loadingCommodities}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${loadingCommodities ? 'animate-spin' : ''}`} />
              Refresh Portal Index
            </button>
          </div>
        </div>

        {/* Top Stats Row */}
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
            <div className="text-xs font-medium text-slate-500">Listed Commodities</div>
            <div className="mt-1 text-2xl font-bold text-slate-900">
              {loadingCommodities ? '—' : commodities.length}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
            <div className="text-xs font-medium text-slate-500">Selected Scope</div>
            <div className="mt-1 text-2xl font-bold text-blue-700">{targetCommodities.length}</div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
            <div className="text-xs font-medium text-slate-500">Buyers Currently Live</div>
            <div className="mt-1 text-2xl font-bold text-emerald-700">{totalExistingBuyers}</div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
            <div className="text-xs font-medium text-slate-500">Saved Run Reports</div>
            <div className="mt-1 text-2xl font-bold text-slate-900">{savedReports.length}</div>
          </div>
        </div>

        {/* Honest Capability Notices */}
        {loadError && (
          <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div>{loadError}</div>
          </div>
        )}
        {geminiConfigured === false && backendAvailable && (
          <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div>
              <strong>GEMINI_API_KEY is not configured on the server.</strong> Add it to your server environment so live Google Search Grounding can discover and verify real buyers. Zero fabricated or directory records will be generated without it.
            </div>
          </div>
        )}
      </div>

      {/* Run Configuration Panel */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Controls */}
          <div className="space-y-4 lg:col-span-5">
            <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-slate-700">
              <Layers className="h-4 w-4 text-blue-600" />
              Automation Settings
            </h3>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Commodity Scope
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={isRunning}
                  onClick={() => setScopeMode('all')}
                  className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                    scopeMode === 'all'
                      ? 'border-blue-600 bg-blue-50 text-blue-700'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  All Commodities ({commodities.length})
                </button>
                <button
                  type="button"
                  disabled={isRunning}
                  onClick={() => setScopeMode('selected')}
                  className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                    scopeMode === 'selected'
                      ? 'border-blue-600 bg-blue-50 text-blue-700'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  Custom Selection ({selectedNames.size})
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Target Buyer Market
                </label>
                <select
                  value={market}
                  disabled={isRunning}
                  onChange={(e) => setMarket(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
                >
                  {TARGET_MARKETS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Discovery Limit (Waves)
                </label>
                <select
                  value={waveMode}
                  disabled={isRunning}
                  onChange={(e) => setWaveMode(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
                >
                  {WAVE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3.5">
              <label className="flex cursor-pointer items-start gap-2.5">
                <input
                  type="checkbox"
                  checked={autoSaveEnabled}
                  disabled={isRunning}
                  onChange={(e) => setAutoSaveEnabled(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span className="text-xs text-slate-700">
                  <strong className="text-slate-900">Auto-save verified buyers to /buyers</strong>
                  <span className="block text-slate-500">
                    Immediately publishes verified buyer companies with unique /company/&#123;slug&#125; pages.
                  </span>
                </span>
              </label>

              <label className="flex cursor-pointer items-start gap-2.5">
                <input
                  type="checkbox"
                  checked={strictWebsiteMatch}
                  disabled={isRunning}
                  onChange={(e) => setStrictWebsiteMatch(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span className="text-xs text-slate-700">
                  <strong className="text-slate-900">Strict live website match required</strong>
                  <span className="block text-slate-500">
                    Only saves buyers whose official website responds live and matches the company name.
                  </span>
                </span>
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              {!isRunning ? (
                <button
                  type="button"
                  onClick={() => void handleStart()}
                  disabled={!backendAvailable || loadingCommodities || targetCommodities.length === 0}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Play className="h-4 w-4" />
                  Start Auto Fetch, Google Verify & Save
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleStop}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-rose-600 px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-rose-700"
                >
                  <Square className="h-4 w-4" />
                  Stop & Generate Full Report
                </button>
              )}
            </div>
          </div>

          {/* Commodity Checklist */}
          <div className="flex flex-col space-y-3 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-slate-700">
                <Database className="h-4 w-4 text-blue-600" />
                Portal Commodities ({filteredCommodities.length})
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isRunning}
                  onClick={() => {
                    setScopeMode('selected');
                    setSelectedNames(new Set(commodities.map((c) => c.name)));
                  }}
                  className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Select All
                </button>
                <button
                  type="button"
                  disabled={isRunning}
                  onClick={() => {
                    setScopeMode('selected');
                    setSelectedNames(new Set());
                  }}
                  className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Clear
                </button>
              </div>
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={commoditySearch}
                onChange={(e) => setCommoditySearch(e.target.value)}
                placeholder="Filter listed commodities or sectors..."
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="max-h-72 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-2">
              {loadingCommodities ? (
                <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Loading listed commodities from Trade Heaven...
                </div>
              ) : filteredCommodities.length === 0 ? (
                <div className="py-10 text-center text-sm text-slate-500">
                  No commodities match your filter.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {filteredCommodities.map((c) => {
                    const checked = scopeMode === 'all' || selectedNames.has(c.name);
                    return (
                      <label
                        key={c.name}
                        className={`flex cursor-pointer items-center justify-between gap-2 rounded-md border px-2.5 py-2 text-xs transition ${
                          checked
                            ? 'border-blue-200 bg-white text-slate-900'
                            : 'border-transparent bg-slate-100/70 text-slate-500'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <input
                            type="checkbox"
                            disabled={isRunning}
                            checked={checked}
                            onChange={() => {
                              if (scopeMode === 'all') {
                                const next = new Set(commodities.map((x) => x.name));
                                next.delete(c.name);
                                setSelectedNames(next);
                                setScopeMode('selected');
                              } else {
                                toggleCommodity(c.name);
                              }
                            }}
                            className="h-3.5 w-3.5 shrink-0 rounded border-slate-300 text-blue-600"
                          />
                          <div className="min-w-0">
                            <div className="truncate font-semibold">{c.name}</div>
                            <div className="truncate text-[10px] text-slate-500">{c.category}</div>
                          </div>
                        </div>
                        <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                          {c.existingBuyerCount} live
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Live Execution Strip */}
      {(isRunning || liveMessage) && (
        <div
          className={`rounded-xl border p-5 shadow-sm ${
            isRunning ? 'border-blue-200 bg-blue-50' : 'border-emerald-200 bg-emerald-50'
          }`}
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5">
              {isRunning ? (
                <Loader2 className="mt-0.5 h-5 w-5 shrink-0 animate-spin text-blue-600" />
              ) : (
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
              )}
              <div>
                <div className="text-sm font-bold text-slate-900">
                  {isRunning
                    ? `Wave #${currentWave} — ${currentCommodityLabel || 'Preparing'} (${currentCategoryLabel || 'Global'})`
                    : 'Run Status'}
                </div>
                <div className="text-xs text-slate-700">{liveMessage}</div>
              </div>
            </div>
            <div className="flex items-center gap-3 text-xs font-semibold text-slate-700">
              <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1">
                <Clock className="h-3.5 w-3.5 text-slate-500" />
                {formatDuration(elapsedSec)}
              </span>
              {waveMode === 'unlimited' ? (
                <span className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-white px-2.5 py-1 text-blue-700">
                  <Activity className="h-3.5 w-3.5" />
                  Unlimited ({progressStep} checks)
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1">
                  {progressStep} / {progressTotal}
                </span>
              )}
            </div>
          </div>

          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/80">
            {waveMode === 'unlimited' && isRunning ? (
              <div className="h-full w-1/3 animate-pulse rounded-full bg-blue-600" />
            ) : (
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  isRunning ? 'bg-blue-600' : 'bg-emerald-600'
                }`}
                style={{
                  width: `${
                    progressTotal > 0 ? Math.min(100, Math.round((progressStep / progressTotal) * 100)) : 100
                  }%`
                }}
              />
            )}
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-6">
            <div className="rounded-lg bg-white/90 px-3 py-2 text-center">
              <div className="text-[11px] font-medium text-slate-500">Discovered</div>
              <div className="text-lg font-bold text-slate-900">{liveTotals.discovered}</div>
            </div>
            <div className="rounded-lg bg-white/90 px-3 py-2 text-center">
              <div className="text-[11px] font-medium text-emerald-700">Verified & Saved</div>
              <div className="text-lg font-bold text-emerald-700">{liveTotals.verifiedAndSaved}</div>
            </div>
            <div className="rounded-lg bg-white/90 px-3 py-2 text-center">
              <div className="text-[11px] font-medium text-slate-500">Duplicates</div>
              <div className="text-lg font-bold text-slate-700">{liveTotals.duplicatesSkipped}</div>
            </div>
            <div className="rounded-lg bg-white/90 px-3 py-2 text-center">
              <div className="text-[11px] font-medium text-rose-700">Directories Blocked</div>
              <div className="text-lg font-bold text-rose-700">{liveTotals.rejectedDirectory}</div>
            </div>
            <div className="rounded-lg bg-white/90 px-3 py-2 text-center">
              <div className="text-[11px] font-medium text-amber-700">Unverified</div>
              <div className="text-lg font-bold text-amber-700">{liveTotals.unverifiedSkipped}</div>
            </div>
            <div className="rounded-lg bg-white/90 px-3 py-2 text-center">
              <div className="text-[11px] font-medium text-slate-500">Errors</div>
              <div className="text-lg font-bold text-slate-900">{liveTotals.errorsCount}</div>
            </div>
          </div>
        </div>
      )}

      {/* Full Completion Report */}
      {activeReport && (
        <div
          className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
          data-testid="auto-buyer-completion-report"
        >
          <div className="flex flex-col gap-4 border-b border-slate-200 pb-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <FileCheck className="h-5 w-5 text-emerald-600" />
                <h3 className="text-lg font-bold text-slate-900">
                  Full Auto Buyer Discovery & Google Verification Report
                </h3>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    activeReport.status === 'completed'
                      ? 'bg-emerald-100 text-emerald-800'
                      : activeReport.status === 'stopped_by_user'
                        ? 'bg-blue-100 text-blue-800'
                        : 'bg-rose-100 text-rose-800'
                  }`}
                >
                  {activeReport.status === 'completed'
                    ? 'Completed'
                    : activeReport.status === 'stopped_by_user'
                      ? 'Stopped cleanly'
                      : 'Halted with errors'}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-600">
                Report ID: <span className="font-mono">{activeReport.id}</span> • Market: <strong>{activeReport.market}</strong> • Duration: <strong>{formatDuration(activeReport.durationSec)}</strong> • Waves Run: <strong>{activeReport.wavesCompleted}</strong> ({activeReport.waveMode === 'unlimited' ? 'Unlimited mode' : `${activeReport.waveMode}-wave cap`})
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 print:hidden">
              <a
                href="/buyers"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <Users className="h-4 w-4" />
                View Saved Buyers (/buyers)
              </a>
              <button
                type="button"
                onClick={() => handleDownloadCsv(activeReport)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-4 w-4" />
                Export CSV Report
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Printer className="h-4 w-4" />
                Print / Save PDF
              </button>
            </div>
          </div>

          {/* KPI Grid */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {[
              { label: 'Commodities Scanned', value: activeReport.commoditiesScanned, tone: 'text-slate-900' },
              { label: 'Buyers Discovered', value: activeReport.totals.discovered, tone: 'text-blue-700' },
              { label: 'Verified & Saved', value: activeReport.totals.verifiedAndSaved, tone: 'text-emerald-700' },
              { label: 'Duplicates Skipped', value: activeReport.totals.duplicatesSkipped, tone: 'text-slate-700' },
              { label: 'Directories Blocked', value: activeReport.totals.rejectedDirectory, tone: 'text-rose-700' },
              { label: 'Unverified Skipped', value: activeReport.totals.unverifiedSkipped, tone: 'text-amber-700' },
              { label: 'Official Websites', value: activeReport.totals.withWebsite, tone: 'text-slate-900' },
              { label: 'Real Emails Found', value: activeReport.totals.withEmail, tone: 'text-slate-900' },
              { label: 'Real Phones Found', value: activeReport.totals.withPhone, tone: 'text-slate-900' },
              { label: 'Verified Images', value: activeReport.totals.withImage, tone: 'text-slate-900' }
            ].map((kpi) => (
              <div key={kpi.label} className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-3">
                <div className="text-[11px] font-medium text-slate-500">{kpi.label}</div>
                <div className={`mt-1 text-xl font-bold ${kpi.tone}`}>{kpi.value}</div>
              </div>
            ))}
          </div>

          {/* Features Executed Checklist */}
          <div>
            <h4 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
              <ShieldCheck className="h-4 w-4 text-blue-600" />
              Features Executed & Actions Completed
            </h4>
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
              {activeReport.featuresExecuted.map((feat) => (
                <div
                  key={feat.id}
                  className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5"
                >
                  {feat.status === 'completed' ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  ) : feat.status === 'warning' ? (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  ) : feat.status === 'partial' ? (
                    <Activity className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                  ) : (
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                  )}
                  <div className="min-w-0 text-xs">
                    <div className="font-semibold text-slate-900">{feat.label}</div>
                    <div className="text-slate-600">{feat.detail}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Errors / Blockers */}
          {activeReport.errors.length > 0 && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 p-4">
              <h4 className="mb-2 flex items-center gap-2 text-sm font-bold text-rose-800">
                <AlertTriangle className="h-4 w-4" />
                Errors & Blockers ({activeReport.errors.length})
              </h4>
              <ul className="list-disc space-y-1 pl-5 text-xs text-rose-800">
                {activeReport.errors.slice(0, 40).map((err, i) => (
                  <li key={`${i}-${err.slice(0, 20)}`}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Per-Commodity Breakdown */}
          {activeReport.perCommodity.length > 0 && (
            <div>
              <h4 className="mb-2.5 text-sm font-bold text-slate-900">
                Per-Commodity Breakdown ({activeReport.perCommodity.length})
              </h4>
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="min-w-full divide-y divide-slate-200 text-xs">
                  <thead className="bg-slate-50 text-left font-semibold text-slate-600">
                    <tr>
                      <th className="px-3 py-2.5">Commodity</th>
                      <th className="px-3 py-2.5">Sector</th>
                      <th className="px-3 py-2.5 text-right">Waves</th>
                      <th className="px-3 py-2.5 text-right">Found</th>
                      <th className="px-3 py-2.5 text-right">Saved</th>
                      <th className="px-3 py-2.5 text-right">Duplicates</th>
                      <th className="px-3 py-2.5 text-right">Dir. Blocked</th>
                      <th className="px-3 py-2.5 text-right">Unverified</th>
                      <th className="px-3 py-2.5 text-right">Errors</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {activeReport.perCommodity.map((row) => (
                      <tr key={row.commodity} className="hover:bg-slate-50">
                        <td className="px-3 py-2 font-semibold text-slate-900">{row.commodity}</td>
                        <td className="px-3 py-2 text-slate-600">{row.category}</td>
                        <td className="px-3 py-2 text-right text-slate-700">{row.wavesRun}</td>
                        <td className="px-3 py-2 text-right text-blue-700 font-semibold">{row.discovered}</td>
                        <td className="px-3 py-2 text-right text-emerald-700 font-bold">{row.verifiedAndSaved}</td>
                        <td className="px-3 py-2 text-right text-slate-600">{row.duplicatesSkipped}</td>
                        <td className="px-3 py-2 text-right text-rose-700">{row.rejectedDirectory}</td>
                        <td className="px-3 py-2 text-right text-amber-700">{row.unverifiedSkipped}</td>
                        <td className="px-3 py-2 text-right text-slate-600">{row.errors}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Processed Buyer Records */}
          <div>
            <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <h4 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Building2 className="h-4 w-4 text-blue-600" />
                Processed Buyer Records ({filteredReportRecords.length} of {activeReport.records.length})
              </h4>
              <div className="flex flex-wrap items-center gap-2 print:hidden">
                <div className="relative">
                  <Filter className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                  <select
                    value={reportFilter}
                    onChange={(e) => setReportFilter(e.target.value as any)}
                    className="rounded-lg border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
                  >
                    <option value="all">All Statuses</option>
                    <option value="google_verified_saved">Verified & Saved</option>
                    <option value="google_verified_preview">Verified (Preview)</option>
                    <option value="duplicate_skipped">Duplicates Skipped</option>
                    <option value="directory_rejected">Directories Blocked</option>
                    <option value="unverified_skipped">Unverified Skipped</option>
                  </select>
                </div>
                <input
                  type="text"
                  value={recordSearch}
                  onChange={(e) => setRecordSearch(e.target.value)}
                  placeholder="Search company or commodity..."
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            {filteredReportRecords.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 py-8 text-center text-xs text-slate-500">
                No buyer records match this filter.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="min-w-full divide-y divide-slate-200 text-xs">
                  <thead className="bg-slate-50 text-left font-semibold text-slate-600">
                    <tr>
                      <th className="px-3 py-2.5">Company</th>
                      <th className="px-3 py-2.5">Commodity / Wave</th>
                      <th className="px-3 py-2.5">Status</th>
                      <th className="px-3 py-2.5">Official Website & Contacts</th>
                      <th className="px-3 py-2.5">Portal Link</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {filteredReportRecords.slice(0, 250).map((rec, idx) => {
                      const badge = statusBadgeMeta(rec.status);
                      return (
                        <tr key={`${rec.companyName}-${rec.wave}-${idx}`} className="hover:bg-slate-50">
                          <td className="px-3 py-2.5">
                            <div className="flex items-center gap-2.5">
                              {rec.imageUrl ? (
                                <img
                                  src={rec.imageUrl}
                                  alt={rec.companyName}
                                  className="h-9 w-9 shrink-0 rounded border border-slate-200 object-cover"
                                  loading="lazy"
                                />
                              ) : (
                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded border border-slate-200 bg-slate-100 text-slate-400">
                                  <ImageIcon className="h-4 w-4" />
                                </div>
                              )}
                              <div>
                                <div className="font-semibold text-slate-900">{rec.companyName}</div>
                                <div className="text-[11px] text-slate-500">
                                  {[rec.city, rec.country].filter(Boolean).join(', ') || 'International'}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="font-medium text-slate-800">{rec.commodity}</div>
                            <div className="text-[11px] text-slate-500">Wave #{rec.wave}</div>
                          </td>
                          <td className="px-3 py-2.5">
                            <span className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${badge.cls}`}>
                              {badge.label}
                            </span>
                            <div className="mt-1 text-[10px] text-slate-500">{rec.note}</div>
                          </td>
                          <td className="px-3 py-2.5 space-y-1">
                            {rec.website ? (
                              <a
                                href={rec.website}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 font-medium text-blue-700 hover:underline"
                              >
                                <Globe className="h-3 w-3" />
                                {rec.website.replace(/^https?:\/\//i, '').slice(0, 36)}
                              </a>
                            ) : (
                              <span className="text-slate-400">No verified site</span>
                            )}
                            {rec.email && (
                              <div className="flex items-center gap-1 text-slate-700">
                                <Mail className="h-3 w-3 text-slate-400" />
                                {rec.email}
                              </div>
                            )}
                            {rec.phone && (
                              <div className="flex items-center gap-1 text-slate-700">
                                <Phone className="h-3 w-3 text-slate-400" />
                                {rec.phone}
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-2.5">
                            {rec.savedUrl ? (
                              <a
                                href={rec.savedUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-700 hover:bg-emerald-100"
                              >
                                Open Profile
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {filteredReportRecords.length > 250 && (
                  <div className="bg-slate-50 px-3 py-2 text-center text-xs text-slate-500">
                    Showing first 250 of {filteredReportRecords.length} records. Export CSV to inspect all rows.
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Google Search Citations */}
          {activeReport.citations.length > 0 && (
            <div>
              <h4 className="mb-2 text-sm font-bold text-slate-900">
                Verified Google Search Source Citations ({activeReport.citations.length})
              </h4>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {activeReport.citations.slice(0, 18).map((c) => (
                  <a
                    key={c.url}
                    href={c.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-blue-700 hover:bg-blue-50"
                  >
                    <span className="truncate font-medium">{c.title}</span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Saved Run History */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm print:hidden">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-slate-700">
            <History className="h-4 w-4 text-blue-600" />
            Saved Run Reports History ({savedReports.length})
          </h3>
          {loadingReports && <Loader2 className="h-4 w-4 animate-spin text-slate-400" />}
        </div>

        {savedReports.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 py-8 text-center text-xs text-slate-500">
            No completed run reports yet. Start your first auto buyer discovery run above.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-slate-50 text-left font-semibold text-slate-600">
                <tr>
                  <th className="px-3 py-2.5">Date</th>
                  <th className="px-3 py-2.5">Market / Mode</th>
                  <th className="px-3 py-2.5 text-right">Commodities</th>
                  <th className="px-3 py-2.5 text-right">Waves</th>
                  <th className="px-3 py-2.5 text-right">Saved</th>
                  <th className="px-3 py-2.5 text-right">Duration</th>
                  <th className="px-3 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {savedReports.map((rep) => (
                  <tr key={rep.id} className="hover:bg-slate-50">
                    <td className="px-3 py-2.5 text-slate-700">
                      {new Date(rep.finishedAt || rep.startedAt).toLocaleString()}
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="font-semibold text-slate-900">{rep.market}</span>
                      <span className="ml-1.5 text-slate-500">
                        ({rep.waveMode === 'unlimited' ? 'Unlimited' : `${rep.waveMode}w`})
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right text-slate-700">{rep.commoditiesScanned}</td>
                    <td className="px-3 py-2.5 text-right text-slate-700">{rep.wavesCompleted}</td>
                    <td className="px-3 py-2.5 text-right font-bold text-emerald-700">
                      {rep.totals?.verifiedAndSaved ?? 0}
                    </td>
                    <td className="px-3 py-2.5 text-right text-slate-600">
                      {formatDuration(rep.durationSec || 0)}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveReport(rep);
                            setReportFilter('all');
                            setRecordSearch('');
                          }}
                          className="rounded border border-blue-200 bg-blue-50 px-2.5 py-1 font-semibold text-blue-700 hover:bg-blue-100"
                        >
                          Inspect
                        </button>
                        {pendingDeleteReportId === rep.id ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => void handleDeleteReport(rep.id)}
                              className="rounded bg-rose-600 px-2 py-1 font-semibold text-white hover:bg-rose-700"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingDeleteReportId(null)}
                              className="rounded border border-slate-300 bg-white px-2 py-1 text-slate-600 hover:bg-slate-50"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setPendingDeleteReportId(rep.id)}
                            className="rounded border border-slate-200 p-1 text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                            title="Delete report"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
