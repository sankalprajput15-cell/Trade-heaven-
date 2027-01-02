import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Ban,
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
  Link2,
  Loader2,
  Mail,
  Pause,
  Phone,
  Play,
  Printer,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Square,
  Trash2,
  Users,
  XCircle
} from 'lucide-react';
import { WORLD_COUNTRIES_LIST } from '../../data/worldCountriesAndBuyOrders';

type DiscoveryRole = 'BUYER' | 'SUPPLIER';
type RoleMode = 'BOTH' | 'BUYER' | 'SUPPLIER';

interface CommodityItem {
  name: string;
  category: string;
  existingBuyerCount: number;
  existingSupplierCount: number;
  source: string;
}

interface CountryItem {
  code: string;
  name: string;
  region: string;
  existingBuyerCount: number;
  existingSupplierCount: number;
}

interface DiscoveryRecord {
  companyName: string;
  role: DiscoveryRole;
  commodity: string;
  wave: number;
  status:
    | 'google_verified_saved'
    | 'google_verified_preview'
    | 'public_listing_created'
    | 'showcase_template'
    | 'india_excluded'
    | 'duplicate_skipped'
    | 'directory_rejected'
    | 'unverified_skipped'
    | 'failed';
  verificationMethod: string;
  website: string;
  email: string;
  phone: string;
  contactFormUrl: string;
  contactName: string;
  country: string;
  city: string;
  imageUrl: string;
  savedUrl: string;
  entityId: string;
  verifiedSourceUrl: string;
  verifiedSourceTitle: string;
  note: string;
}

interface CommodityProgressRow {
  commodity: string;
  category: string;
  wavesRun: number;
  buyersSaved: number;
  suppliersSaved: number;
  indiaExcluded: number;
  rejectedDirectory: number;
  duplicatesSkipped: number;
  unverifiedSkipped: number;
  failed: number;
}

interface CountryProgressRow {
  country: string;
  batchesRun: number;
  buyersSaved: number;
  suppliersSaved: number;
  indiaExcluded: number;
  rejectedDirectory: number;
  duplicatesSkipped: number;
  unverifiedSkipped: number;
  failed: number;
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

interface RunTotals {
  discovered: number;
  verifiedAndSaved: number;
  buyersSaved: number;
  suppliersSaved: number;
  indiaExcluded: number;
  duplicatesSkipped: number;
  rejectedDirectory: number;
  unverifiedSkipped: number;
  failed: number;
  withWebsite: number;
  withEmail: number;
  withPhone: number;
  withContactForm: number;
  withImage: number;
  errorsCount: number;
}

interface DiscoveryCheckpoint {
  runId: string;
  startedAt: string;
  updatedAt?: string;
  roleMode: RoleMode;
  targetBuyersPerCountry: number;
  targetSuppliersPerCountry: number;
  minBuyersPerCommodity: number;
  minSuppliersPerCommodity: number;
  selectedCountries: string[];
  selectedCommodities: string[];
  cursorWave: number;
  cursorCommodityIdx: number;
  cursorCountryIdx: number;
  cursorRoleIdx: number;
  stepsDone: number;
  totals: RunTotals;
  perCommodity: CommodityProgressRow[];
  perCountry: CountryProgressRow[];
  excludeNames: string[];
  excludeDomains: string[];
  recentRecords: DiscoveryRecord[];
  citations: CitationItem[];
  errors: string[];
}

interface AutoDiscoveryRunReport {
  id: string;
  startedAt: string;
  finishedAt: string;
  durationSec: number;
  status: 'completed' | 'paused_checkpointed' | 'stopped_by_user' | 'error';
  roleMode: RoleMode;
  targetBuyersPerCountry: number;
  targetSuppliersPerCountry: number;
  minBuyersPerCommodity: number;
  minSuppliersPerCommodity: number;
  excludedRegions: string[];
  wavesCompleted: number;
  autoSaveEnabled: boolean;
  strictWebsiteMatch: boolean;
  commoditiesTotal: number;
  commoditiesScanned: number;
  countriesTotal: number;
  countriesScanned: number;
  totals: RunTotals;
  featuresExecuted: FeatureExecutedRow[];
  perCommodity: CommodityProgressRow[];
  perCountry: CountryProgressRow[];
  records: DiscoveryRecord[];
  citations: CitationItem[];
  errors: string[];
  savedAt?: string;
}

interface AutoBuyerDiscoveryModuleProps {
  authToken?: string;
  onBuyersSaved?: (savedCount: number) => void;
}

const TOP_12_HUBS = [
  'United States',
  'United Kingdom',
  'United Arab Emirates',
  'Germany',
  'Singapore',
  'Netherlands',
  'Saudi Arabia',
  'Canada',
  'Australia',
  'Japan',
  'South Korea',
  'Brazil'
];

const TOP_25_HUBS = [
  ...TOP_12_HUBS,
  'France',
  'Italy',
  'Spain',
  'Mexico',
  'Republic of Türkiye',
  'South Africa',
  'Malaysia',
  'Indonesia',
  'Vietnam',
  'Thailand',
  'Qatar',
  'Switzerland',
  'Poland'
];

const CORE_FALLBACK_COMMODITIES: Array<{ name: string; category: string }> = [
  { name: 'EN590 diesel', category: 'Energy & Petroleum' },
  { name: 'Jet Fuel A1', category: 'Energy & Petroleum' },
  { name: 'Crude Oil', category: 'Energy & Petroleum' },
  { name: 'LNG', category: 'Energy & Petroleum' },
  { name: 'Bitumen', category: 'Energy & Petroleum' },
  { name: 'Steam Coal', category: 'Energy & Petroleum' },
  { name: 'Copper Cathode', category: 'Metals, Minerals & Metallurgy' },
  { name: 'Copper Powder', category: 'Metals, Minerals & Metallurgy' },
  { name: 'Aluminum Ingot', category: 'Metals, Minerals & Metallurgy' },
  { name: 'Steel Rebar', category: 'Metals, Minerals & Metallurgy' },
  { name: 'Stainless Steel Coil', category: 'Metals, Minerals & Metallurgy' },
  { name: 'Iron Ore', category: 'Metals, Minerals & Metallurgy' },
  { name: 'Metal Scrap', category: 'Metals, Minerals & Metallurgy' },
  { name: 'Gold Bullion', category: 'Metals, Minerals & Metallurgy' },
  { name: 'Germanium Ingot', category: 'Metals, Minerals & Metallurgy' },
  { name: 'ICUMSA 45 Sugar', category: 'Food & Agriculture' },
  { name: 'Sunflower Oil', category: 'Food & Agriculture' },
  { name: 'Palm Oil', category: 'Food & Agriculture' },
  { name: 'Soybean Meal', category: 'Food & Agriculture' },
  { name: 'Wheat Flour', category: 'Food & Agriculture' },
  { name: 'Basmati & White Rice', category: 'Food & Agriculture' },
  { name: 'Cashew Nuts', category: 'Food & Agriculture' },
  { name: 'Arabica Coffee Beans', category: 'Food & Agriculture' },
  { name: 'Cocoa Beans', category: 'Food & Agriculture' },
  { name: 'Vanilla Beans', category: 'Food & Agriculture' },
  { name: 'Frozen Broccoli', category: 'Food & Agriculture' },
  { name: 'Fresh Avocados', category: 'Food & Agriculture' },
  { name: 'Seafood', category: 'Food & Agriculture' },
  { name: 'Lobster', category: 'Food & Agriculture' },
  { name: 'Fruit Jam', category: 'Food & Agriculture' },
  { name: 'Urea Fertilizer', category: 'Chemicals & Fertilizers' },
  { name: 'Caustic Soda', category: 'Chemicals & Fertilizers' },
  { name: 'HDPE Resin', category: 'Plastics & Polymers' },
  { name: 'PET Resin', category: 'Plastics & Polymers' },
  { name: 'PVC Resin', category: 'Plastics & Polymers' },
  { name: 'Portland Cement', category: 'Construction & Building' },
  { name: 'Solar Panels', category: 'Renewable Energy' },
  { name: 'Gas Turbines', category: 'Industrial Machinery' },
  { name: 'Excavators', category: 'Industrial Machinery' },
  { name: 'Welding Machines', category: 'Industrial Machinery' },
  { name: 'Conveyor Belts', category: 'Industrial Machinery' },
  { name: 'Truck Tires', category: 'Automotive & Parts' },
  { name: 'Used Clothes Bales', category: 'Textiles & Apparel' },
  { name: 'Leather Belts', category: 'Apparel & Accessories' },
  { name: 'Hotel Supplies', category: 'Hospitality & Retail' },
  { name: 'Bamboo Sticks', category: 'Forestry & Eco Products' },
  { name: 'Rice Husk Briquettes', category: 'Biomass & Energy' }
];

function isIndiaEntry(c: { code?: string; name?: string; country?: string; email?: string; website?: string; phone?: string }): boolean {
  const code = String(c.code || '').toUpperCase();
  if (code === 'IN') return true;
  const hay = `${c.name || ''} ${c.country || ''}`.toLowerCase();
  if (/\bindia\b/.test(hay)) return true;
  const host = String(c.website || '').toLowerCase();
  if (/\.in(\/|$)|\.co\.in(\/|$)/.test(host)) return true;
  const email = String(c.email || '').toLowerCase();
  if (/\.in$|\.co\.in$/.test(email)) return true;
  if (/^\+?91\d{8,}/.test(String(c.phone || '').replace(/[\s\-()]/g, ''))) return true;
  return false;
}

async function fetchJsonSafe(
  url: string,
  opts?: RequestInit,
  timeoutMs = 6000
): Promise<{ ok: boolean; status: number; data: any | null }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...opts, signal: opts?.signal || controller.signal });
    const ctype = (res.headers.get('content-type') || '').toLowerCase();
    if (!ctype.includes('application/json')) {
      return { ok: false, status: res.status, data: null };
    }
    const data = await res.json().catch(() => null);
    return { ok: res.ok && data !== null, status: res.status, data };
  } catch {
    return { ok: false, status: 0, data: null };
  } finally {
    clearTimeout(timer);
  }
}

const EMPTY_TOTALS: RunTotals = {
  discovered: 0,
  verifiedAndSaved: 0,
  buyersSaved: 0,
  suppliersSaved: 0,
  indiaExcluded: 0,
  duplicatesSkipped: 0,
  rejectedDirectory: 0,
  unverifiedSkipped: 0,
  failed: 0,
  withWebsite: 0,
  withEmail: 0,
  withPhone: 0,
  withContactForm: 0,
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

function statusBadgeMeta(status: DiscoveryRecord['status']): { label: string; cls: string } {
  switch (status) {
    case 'public_listing_created':
      return { label: 'Public Listing', cls: 'bg-blue-50 text-blue-700 border border-blue-200' };
    case 'showcase_template':
      return { label: 'Showcase', cls: 'bg-amber-50 text-amber-700 border border-amber-200' };
    case 'google_verified_saved':
      return { label: 'Verified & Saved', cls: 'bg-emerald-50 text-emerald-700 border border-emerald-200' };
    case 'google_verified_preview':
      return { label: 'Verified (Preview)', cls: 'bg-blue-50 text-blue-700 border border-blue-200' };
    case 'india_excluded':
      return { label: 'India Excluded', cls: 'bg-purple-50 text-purple-700 border border-purple-200' };
    case 'duplicate_skipped':
      return { label: 'Duplicate Skipped', cls: 'bg-slate-100 text-slate-600 border border-slate-200' };
    case 'directory_rejected':
      return { label: 'Directory Blocked', cls: 'bg-rose-50 text-rose-700 border border-rose-200' };
    case 'failed':
      return { label: 'Failed', cls: 'bg-red-100 text-red-800 border border-red-300' };
    default:
      return { label: 'Unverified Skipped', cls: 'bg-amber-50 text-amber-700 border border-amber-200' };
  }
}

function buildFeaturesList(params: {
  roleMode: RoleMode;
  commoditiesScanned: number;
  countriesScanned: number;
  wavesCompleted: number;
  totals: RunTotals;
  citationsCount: number;
  autoSaveEnabled: boolean;
  strictWebsiteMatch: boolean;
  providerSeen: Set<string>;
  checkpointSaved: boolean;
  reportPersisted: boolean;
}): FeatureExecutedRow[] {
  const {
    roleMode,
    commoditiesScanned,
    countriesScanned,
    wavesCompleted,
    totals,
    citationsCount,
    autoSaveEnabled,
    strictWebsiteMatch,
    providerSeen,
    checkpointSaved,
    reportPersisted
  } = params;
  const usedGoogle = providerSeen.has('gemini_google_grounding') || totals.discovered > 0;
  return [
    {
      id: 'dual_role_discovery',
      label: 'Dual-Role Discovery (Buyers & Suppliers)',
      status: totals.buyersSaved + totals.suppliersSaved > 0 ? 'completed' : 'partial',
      detail: `Mode: ${roleMode} — Saved ${totals.buyersSaved} Buyer(s) to /buyers and ${totals.suppliersSaved} Supplier(s) to /suppliers.`
    },
    {
      id: 'no_india_guard',
      label: 'Strict NO-India Exclusion Guard',
      status: 'completed',
      detail: `Excluded India from all target lists and filtered ${totals.indiaExcluded} India-linked record(s) (country, HQ/city, .in domain/email, +91 phone).`
    },
    {
      id: 'commodity_country_targets',
      label: 'Commodity & Country Target Coverage',
      status: commoditiesScanned > 0 && countriesScanned > 0 ? 'completed' : 'skipped',
      detail: `Processed ${commoditiesScanned} commodit${commoditiesScanned === 1 ? 'y' : 'ies'} across ${countriesScanned} non-Indian countr${countriesScanned === 1 ? 'y' : 'ies'} (${wavesCompleted} wave(s)).`
    },
    {
      id: 'google_grounding',
      label: 'Live Google Search Grounding',
      status: usedGoogle ? 'completed' : totals.errorsCount > 0 ? 'warning' : 'skipped',
      detail: usedGoogle
        ? `Discovered ${totals.discovered} candidate(s) with ${citationsCount} verified official source citation(s).`
        : 'Live Google Search Grounding did not return results — check API key or quota.'
    },
    {
      id: 'website_probe',
      label: 'Official Website Live Verification & Contact Form Probe',
      status: totals.withWebsite > 0 ? 'completed' : 'partial',
      detail: `Confirmed ${totals.withWebsite} official site(s), ${totals.withEmail} email(s), ${totals.withPhone} phone(s), and ${totals.withContactForm} contact form URL(s) (strict match: ${strictWebsiteMatch ? 'ON' : 'OFF'}).`
    },
    {
      id: 'directory_guard',
      label: 'Third-Party Directory & Social Block Guard',
      status: 'completed',
      detail: `Blocked ${totals.rejectedDirectory} directory/aggregator/social URL(s) (TradeIndia, IndiaMART, Alibaba, ExportHub, Kompass, Yellow Pages, EC21, etc.).`
    },
    {
      id: 'dedupe_guard',
      label: 'Strict Domain, Name & Country Deduplication',
      status: 'completed',
      detail: `Skipped ${totals.duplicatesSkipped} duplicate record(s) already present in the database or earlier batches.`
    },
    {
      id: 'clean_profiles',
      label: 'Clean Human-Readable Profile Save & Cache Sync',
      status: !autoSaveEnabled ? 'skipped' : totals.verifiedAndSaved > 0 ? 'completed' : 'partial',
      detail: autoSaveEnabled
        ? `Published ${totals.verifiedAndSaved} clean structured profile(s) with direct /company/{slug} pages and refreshed portal caches.`
        : 'Preview-only mode — auto-save disabled.'
    },
    {
      id: 'checkpoint_resume',
      label: 'Batch Checkpointing (Pause / Resume)',
      status: checkpointSaved ? 'completed' : 'partial',
      detail: checkpointSaved
        ? 'Progress checkpoint saved to server disk after each batch for safe pause/resume.'
        : 'Checkpoint not yet persisted.'
    },
    {
      id: 'report_archive',
      label: 'Full Run Report Persistence',
      status: reportPersisted ? 'completed' : 'warning',
      detail: reportPersisted
        ? 'Saved full completion report to Run History for CSV/PDF export.'
        : 'Report generated in session (could not persist to server history).'
    }
  ];
}

export const AutoBuyerDiscoveryModule: React.FC<AutoBuyerDiscoveryModuleProps> = ({
  authToken,
  onBuyersSaved
}) => {
  const [commodities, setCommodities] = useState<CommodityItem[]>([]);
  const [countries, setCountries] = useState<CountryItem[]>([]);
  const [totalExistingBuyers, setTotalExistingBuyers] = useState(0);
  const [totalExistingSuppliers, setTotalExistingSuppliers] = useState(0);
  const [geminiConfigured, setGeminiConfigured] = useState<boolean | null>(null);
  const [backendAvailable, setBackendAvailable] = useState(true);
  const [loadingIndex, setLoadingIndex] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Configuration
  const [roleMode, setRoleMode] = useState<RoleMode>('BOTH');
  const [targetBuyersPerCountry, setTargetBuyersPerCountry] = useState(25);
  const [targetSuppliersPerCountry, setTargetSuppliersPerCountry] = useState(25);
  const [minBuyersPerCommodity, setMinBuyersPerCommodity] = useState(5);
  const [minSuppliersPerCommodity, setMinSuppliersPerCommodity] = useState(5);
  const [selectedCommodities, setSelectedCommodities] = useState<Set<string>>(new Set());
  const [selectedCountries, setSelectedCountries] = useState<Set<string>>(new Set(TOP_12_HUBS));
  const [commoditySearch, setCommoditySearch] = useState('');
  const [countrySearch, setCountrySearch] = useState('');
  const [autoSaveEnabled, setAutoSaveEnabled] = useState(true);
  const [strictWebsiteMatch, setStrictWebsiteMatch] = useState(false);

  // Checkpoint state
  const [savedCheckpoint, setSavedCheckpoint] = useState<DiscoveryCheckpoint | null>(null);
  const [pendingResetCheckpoint, setPendingResetCheckpoint] = useState(false);

  // Run state
  const [isRunning, setIsRunning] = useState(false);
  const [currentStatusLabel, setCurrentStatusLabel] = useState('');
  const [currentWave, setCurrentWave] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [stepsDone, setStepsDone] = useState(0);
  const [liveTotals, setLiveTotals] = useState<RunTotals>({ ...EMPTY_TOTALS });
  const [liveMessage, setLiveMessage] = useState('');

  // Report & history
  const [activeReport, setActiveReport] = useState<AutoDiscoveryRunReport | null>(null);
  const [savedReports, setSavedReports] = useState<AutoDiscoveryRunReport[]>([]);
  const [loadingReports, setLoadingReports] = useState(false);
  const [pendingDeleteReportId, setPendingDeleteReportId] = useState<string | null>(null);
  const [recordStatusFilter, setRecordStatusFilter] = useState<'all' | DiscoveryRecord['status']>('all');
  const [recordRoleFilter, setRecordRoleFilter] = useState<'ALL' | DiscoveryRole>('ALL');
  const [recordSearch, setRecordSearch] = useState('');

  const cancelRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const authHeaders = useMemo(() => {
    const h: Record<string, string> = { 'Content-Type': 'application/json' };
    if (authToken) h.Authorization = `Bearer ${authToken}`;
    return h;
  }, [authToken]);

  const loadStaticFallbackIndex = useCallback(async () => {
    const [catRes, runsRes, snapRes] = await Promise.all([
      fetchJsonSafe('/assets/uploads/custom-catalog-store.json', { cache: 'no-store' }),
      fetchJsonSafe('/data/autoBuyerRuns.json', { cache: 'no-store' }),
      fetchJsonSafe('/data/fullCatalogSnapshot.json', { cache: 'no-store' })
    ]);

    let companies: any[] = [];
    if (catRes.ok && Array.isArray(catRes.data?.companies)) {
      companies = catRes.data.companies.filter(
        (c: any) =>
          !isIndiaEntry({
            name: c?.companyName || c?.name,
            country: c?.country,
            website: c?.website,
            email: c?.contactEmail || c?.email,
            phone: c?.contactPhone || c?.phone
          })
      );
    } else if (runsRes.ok && Array.isArray(runsRes.data?.reports)) {
      const seen = new Set<string>();
      for (const rep of runsRes.data.reports) {
        const recs = Array.isArray(rep?.records) ? rep.records : [];
        for (const r of recs) {
          if (r?.status !== 'google_verified_saved') continue;
          if (isIndiaEntry({ name: r.companyName, country: r.country, website: r.website, email: r.email, phone: r.phone })) continue;
          const k = `${String(r.role || '').toUpperCase()}|${String(r.companyName || '').toLowerCase()}|${String(r.country || '').toLowerCase()}`;
          if (seen.has(k)) continue;
          seen.add(k);
          companies.push({
            role: r.role,
            country: r.country,
            primaryCategory: r.commodity,
            products: r.commodity ? [r.commodity] : []
          });
        }
      }
    }

    const buyers = companies.filter((c: any) => String(c?.role || '').toUpperCase() === 'BUYER');
    const suppliers = companies.filter((c: any) => String(c?.role || '').toUpperCase() !== 'BUYER');

    const countByCountry = (arr: any[], countryName: string) =>
      arr.filter((c: any) => String(c?.country || '').toLowerCase() === countryName.toLowerCase()).length;

    const ctryList: CountryItem[] = WORLD_COUNTRIES_LIST.filter(
      (c) => c.code !== 'IN' && !/\bindia\b/i.test(c.name)
    ).map((c) => ({
      code: c.code,
      name: c.name,
      region: c.region,
      existingBuyerCount: countByCountry(buyers, c.name),
      existingSupplierCount: countByCountry(suppliers, c.name)
    }));

    const seenComm = new Map<string, CommodityItem>();
    const addComm = (rawName: string, rawCat: string, source: string) => {
      const name = String(rawName || '').trim().slice(0, 64);
      if (!name || name.length < 3 || /\b(india|indian|bharat)\b/i.test(name)) return;
      const key = name.toLowerCase();
      if (seenComm.has(key)) return;
      const countMatch = (arr: any[]) =>
        arr.filter((b: any) => {
          const hay = `${b?.primaryCategory || ''} ${(Array.isArray(b?.categories) ? b.categories.join(' ') : '')} ${(Array.isArray(b?.products) ? b.products.join(' ') : '')} ${b?.description || ''}`.toLowerCase();
          return hay.includes(key);
        }).length;
      seenComm.set(key, {
        name,
        category: rawCat || 'Global Wholesale Commodities',
        existingBuyerCount: countMatch(buyers),
        existingSupplierCount: countMatch(suppliers),
        source
      });
    };

    for (const item of CORE_FALLBACK_COMMODITIES) {
      addComm(item.name, item.category, 'core_fallback');
    }
    if (catRes.ok && Array.isArray(catRes.data?.products)) {
      for (const p of catRes.data.products) {
        const label = String(p?.title || p?.name || '').split(/[-–—|,(]/)[0].trim();
        addComm(label, String(p?.category || ''), 'catalog_store');
      }
    }
    if (snapRes.ok && Array.isArray(snapRes.data)) {
      for (const s of snapRes.data.slice(0, 250)) {
        const label = String(s?.title || '').split(/[-–—|,(]/)[0].trim();
        if (label) addComm(label, String(s?.category || ''), 'catalog_snapshot');
      }
    }
    const commList = Array.from(seenComm.values());

    setCommodities(commList);
    setCountries(ctryList);
    setTotalExistingBuyers(buyers.length);
    setTotalExistingSuppliers(suppliers.length);
    setSelectedCommodities((prev) => (prev.size > 0 ? prev : new Set(commList.map((c) => c.name))));
    setSelectedCountries((prev) => {
      if (prev.size > 0) return prev;
      const validTop = TOP_12_HUBS.filter((name) => ctryList.some((c) => c.name === name));
      return new Set(validTop.length > 0 ? validTop : ctryList.slice(0, 12).map((c) => c.name));
    });
  }, []);

  const loadIndex = useCallback(async () => {
    setLoadingIndex(true);
    setLoadError('');
    try {
      const apiRes = await fetchJsonSafe('/api/v1/admin/auto-buyers/commodities', {
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : undefined,
        cache: 'no-store'
      });
      if (!apiRes.ok || !apiRes.data) {
        setBackendAvailable(false);
        await loadStaticFallbackIndex();
        setLoadError(
          'Live discovery backend (/api/v1) is not active on this host — showing all non-Indian countries, portal commodities, and saved verified records from static data. Run the Node server to launch new Google Search Grounding discovery waves.'
        );
        return;
      }
      const data = apiRes.data;
      setBackendAvailable(true);
      const commList: CommodityItem[] = Array.isArray(data?.commodities) ? data.commodities : [];
      const ctryList: CountryItem[] = (Array.isArray(data?.countries) ? data.countries : []).filter(
        (c: CountryItem) => c.code !== 'IN' && !/\bindia\b/i.test(c.name)
      );
      setCommodities(commList);
      setCountries(ctryList);
      setTotalExistingBuyers(Number(data?.totalExistingBuyers || 0));
      setTotalExistingSuppliers(Number(data?.totalExistingSuppliers || 0));
      setGeminiConfigured(typeof data?.geminiConfigured === 'boolean' ? data.geminiConfigured : null);
      setSelectedCommodities((prev) => (prev.size > 0 ? prev : new Set(commList.map((c) => c.name))));
      setSelectedCountries((prev) => {
        if (prev.size > 0) return prev;
        const validTop = TOP_12_HUBS.filter((name) => ctryList.some((c) => c.name === name));
        return new Set(validTop.length > 0 ? validTop : ctryList.slice(0, 12).map((c) => c.name));
      });
    } catch {
      setBackendAvailable(false);
      await loadStaticFallbackIndex();
      setLoadError('Could not reach live discovery backend — loaded saved portal data directly.');
    } finally {
      setLoadingIndex(false);
    }
  }, [authToken, loadStaticFallbackIndex]);

  const loadCheckpoint = useCallback(async () => {
    const apiRes = await fetchJsonSafe('/api/v1/admin/auto-buyers/checkpoint', {
      headers: authToken ? { Authorization: `Bearer ${authToken}` } : undefined,
      cache: 'no-store'
    });
    if (apiRes.ok && apiRes.data) {
      setSavedCheckpoint(apiRes.data?.checkpoint || null);
    }
  }, [authToken]);

  const loadSavedReports = useCallback(async () => {
    setLoadingReports(true);
    try {
      const apiRes = await fetchJsonSafe('/api/v1/admin/auto-buyers/reports', {
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : undefined,
        cache: 'no-store'
      });
      if (apiRes.ok && Array.isArray(apiRes.data?.reports)) {
        setSavedReports(apiRes.data.reports);
        return;
      }
      const staticRes = await fetchJsonSafe('/data/autoBuyerRuns.json', { cache: 'no-store' });
      if (staticRes.ok && Array.isArray(staticRes.data?.reports)) {
        setSavedReports(staticRes.data.reports);
      }
    } finally {
      setLoadingReports(false);
    }
  }, [authToken]);

  useEffect(() => {
    void loadIndex();
    void loadCheckpoint();
    void loadSavedReports();
    return () => {
      cancelRef.current = true;
      abortRef.current?.abort();
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [loadIndex, loadCheckpoint, loadSavedReports]);

  const filteredCommodities = useMemo(() => {
    const q = commoditySearch.trim().toLowerCase();
    if (!q) return commodities;
    return commodities.filter(
      (c) => c.name.toLowerCase().includes(q) || c.category.toLowerCase().includes(q)
    );
  }, [commodities, commoditySearch]);

  const filteredCountries = useMemo(() => {
    const q = countrySearch.trim().toLowerCase();
    if (!q) return countries;
    return countries.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.region.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q)
    );
  }, [countries, countrySearch]);

  const saveCheckpointToServer = async (cp: DiscoveryCheckpoint): Promise<boolean> => {
    try {
      const res = await fetch('/api/v1/admin/auto-buyers/checkpoint', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ checkpoint: cp })
      });
      if (res.ok) {
        setSavedCheckpoint({ ...cp, updatedAt: new Date().toISOString() });
        return true;
      }
      return false;
    } catch {
      return false;
    }
  };

  const clearCheckpoint = async () => {
    try {
      await fetch('/api/v1/admin/auto-buyers/checkpoint', {
        method: 'DELETE',
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : undefined
      });
      setSavedCheckpoint(null);
    } finally {
      setPendingResetCheckpoint(false);
    }
  };

  const persistReport = async (report: AutoDiscoveryRunReport): Promise<boolean> => {
    try {
      const res = await fetch('/api/v1/admin/auto-buyers/reports', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ report })
      });
      if (!res.ok) return false;
      const data = await res.json();
      const saved: AutoDiscoveryRunReport = data?.report || report;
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

  const handleStop = () => {
    cancelRef.current = true;
    abortRef.current?.abort();
    setLiveMessage('Pausing cleanly — saving checkpoint and building full completion report...');
  };

  const runDiscoveryLoop = async (resumeCp: DiscoveryCheckpoint | null) => {
    const activeRoleMode: RoleMode = resumeCp ? resumeCp.roleMode : roleMode;
    const rolesToRun: DiscoveryRole[] =
      activeRoleMode === 'BOTH' ? ['BUYER', 'SUPPLIER'] : [activeRoleMode];

    const runCommodities = resumeCp
      ? resumeCp.selectedCommodities
          .map((name) => commodities.find((c) => c.name === name) || { name, category: 'Global Wholesale Commodities', existingBuyerCount: 0, existingSupplierCount: 0, source: 'checkpoint' })
      : commodities.filter((c) => selectedCommodities.has(c.name));

    const runCountries = (resumeCp ? resumeCp.selectedCountries : Array.from(selectedCountries)).filter(
      (name) => !/\bindia\b/i.test(name)
    );

    if (isRunning || runCommodities.length === 0 || runCountries.length === 0) return;

    const bPerCountryTarget = resumeCp ? resumeCp.targetBuyersPerCountry : targetBuyersPerCountry;
    const sPerCountryTarget = resumeCp ? resumeCp.targetSuppliersPerCountry : targetSuppliersPerCountry;
    const bPerCommodityMin = resumeCp ? resumeCp.minBuyersPerCommodity : minBuyersPerCommodity;
    const sPerCommodityMin = resumeCp ? resumeCp.minSuppliersPerCommodity : minSuppliersPerCommodity;

    cancelRef.current = false;
    setIsRunning(true);
    const runId = resumeCp?.runId || `ab2b_${Date.now()}`;
    const startedAtIso = resumeCp?.startedAt || new Date().toISOString();
    const sessionStartMs = Date.now();
    setElapsedSec(0);
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - sessionStartMs) / 1000));
    }, 1000);

    const excludeNameSet = new Set<string>(resumeCp?.excludeNames || []);
    const excludeDomainSet = new Set<string>(resumeCp?.excludeDomains || []);
    const allRecords: DiscoveryRecord[] = resumeCp?.recentRecords ? [...resumeCp.recentRecords] : [];
    const allCitationsMap = new Map<string, CitationItem>(
      (resumeCp?.citations || []).map((c) => [c.url, c])
    );
    const allErrors: string[] = resumeCp?.errors ? [...resumeCp.errors] : [];
    const providerSeen = new Set<string>();
    const totals: RunTotals = resumeCp?.totals ? { ...resumeCp.totals } : { ...EMPTY_TOTALS };
    setLiveTotals({ ...totals });

    const perCommodityMap = new Map<string, CommodityProgressRow>();
    for (const c of runCommodities) {
      const existing = resumeCp?.perCommodity?.find((r) => r.commodity === c.name);
      perCommodityMap.set(
        c.name,
        existing
          ? { ...existing }
          : {
              commodity: c.name,
              category: c.category,
              wavesRun: 0,
              buyersSaved: 0,
              suppliersSaved: 0,
              indiaExcluded: 0,
              rejectedDirectory: 0,
              duplicatesSkipped: 0,
              unverifiedSkipped: 0,
              failed: 0
            }
      );
    }

    const perCountryMap = new Map<string, CountryProgressRow>();
    for (const name of runCountries) {
      const existing = resumeCp?.perCountry?.find((r) => r.country === name);
      perCountryMap.set(
        name,
        existing
          ? { ...existing }
          : {
              country: name,
              batchesRun: 0,
              buyersSaved: 0,
              suppliersSaved: 0,
              indiaExcluded: 0,
              rejectedDirectory: 0,
              duplicatesSkipped: 0,
              unverifiedSkipped: 0,
              failed: 0
            }
      );
    }

    let wave = resumeCp?.cursorWave || 1;
    let startCommIdx = resumeCp?.cursorCommodityIdx || 0;
    let startCtryIdx = resumeCp?.cursorCountryIdx || 0;
    let startRoleIdx = resumeCp?.cursorRoleIdx || 0;
    let localStepsDone = resumeCp?.stepsDone || 0;
    setStepsDone(localStepsDone);
    let stoppedByUser = false;
    let fatalAbort = false;
    let lastCheckpointOk = false;
    let consecutiveRateLimits = 0;

    const buildCp = (w: number, ci: number, cti: number, ri: number): DiscoveryCheckpoint => ({
      runId,
      startedAt: startedAtIso,
      roleMode: activeRoleMode,
      targetBuyersPerCountry: bPerCountryTarget,
      targetSuppliersPerCountry: sPerCountryTarget,
      minBuyersPerCommodity: bPerCommodityMin,
      minSuppliersPerCommodity: sPerCommodityMin,
      selectedCountries: runCountries,
      selectedCommodities: runCommodities.map((c) => c.name),
      cursorWave: w,
      cursorCommodityIdx: ci,
      cursorCountryIdx: cti,
      cursorRoleIdx: ri,
      stepsDone: localStepsDone,
      totals: { ...totals },
      perCommodity: Array.from(perCommodityMap.values()),
      perCountry: Array.from(perCountryMap.values()),
      excludeNames: Array.from(excludeNameSet).slice(-1500),
      excludeDomains: Array.from(excludeDomainSet).slice(-1500),
      recentRecords: allRecords.slice(0, 600),
      citations: Array.from(allCitationsMap.values()).slice(0, 120),
      errors: allErrors.slice(-100)
    });

    const isCommoditySatisfied = (name: string): boolean => {
      const row = perCommodityMap.get(name);
      if (!row) return false;
      const bOk = activeRoleMode === 'SUPPLIER' || row.buyersSaved >= bPerCommodityMin;
      const sOk = activeRoleMode === 'BUYER' || row.suppliersSaved >= sPerCommodityMin;
      return bOk && sOk;
    };

    const isCountryRoleSatisfied = (country: string, r: DiscoveryRole): boolean => {
      const row = perCountryMap.get(country);
      if (!row) return false;
      return r === 'BUYER' ? row.buyersSaved >= bPerCountryTarget : row.suppliersSaved >= sPerCountryTarget;
    };

    try {
      while (!cancelRef.current) {
        let progressedAnyInWave = false;
        setCurrentWave(wave);

        for (let ci = startCommIdx; ci < runCommodities.length && !cancelRef.current; ci++) {
          const comm = runCommodities[ci];
          if (isCommoditySatisfied(comm.name)) continue;

          for (let cti = startCtryIdx; cti < runCountries.length && !cancelRef.current; cti++) {
            const ctryName = runCountries[cti];

            for (let ri = startRoleIdx; ri < rolesToRun.length && !cancelRef.current; ri++) {
              const role = rolesToRun[ri];
              if (isCountryRoleSatisfied(ctryName, role)) continue;
              if (
                (role === 'BUYER' && (perCommodityMap.get(comm.name)?.buyersSaved || 0) >= bPerCommodityMin && (perCountryMap.get(ctryName)?.buyersSaved || 0) >= bPerCountryTarget) ||
                (role === 'SUPPLIER' && (perCommodityMap.get(comm.name)?.suppliersSaved || 0) >= sPerCommodityMin && (perCountryMap.get(ctryName)?.suppliersSaved || 0) >= sPerCountryTarget)
              ) {
                continue;
              }

              progressedAnyInWave = true;
              setCurrentStatusLabel(
                `Wave #${wave} • ${role === 'BUYER' ? 'Buyers' : 'Suppliers'} • ${comm.name} • ${ctryName}`
              );
              setLiveMessage(
                `Fetching public listings (NO India) for ${role.toLowerCase()} demand: "${comm.name}" in ${ctryName}...`
              );

              const controller = new AbortController();
              abortRef.current = controller;
              const reqTimeout = setTimeout(() => controller.abort(), 45000);

              const cRow = perCommodityMap.get(comm.name)!;
              const ctRow = perCountryMap.get(ctryName)!;
              cRow.wavesRun += 1;
              ctRow.batchesRun += 1;

              try {
                const res = await fetch('/api/v1/admin/auto-buyers/discover-and-verify', {
                  method: 'POST',
                  headers: authHeaders,
                  signal: controller.signal,
                  body: JSON.stringify({
                    role,
                    commodity: comm.name,
                    category: comm.category,
                    country: ctryName,
                    wave,
                    saveVerified: autoSaveEnabled,
                    requireWebsiteMatch: strictWebsiteMatch,
                    excludeNames: Array.from(excludeNameSet).slice(-40),
                    excludeDomains: Array.from(excludeDomainSet).slice(-120)
                  })
                });
                clearTimeout(reqTimeout);

                if (res.status === 404) {
                  setBackendAvailable(false);
                  allErrors.push('Auto B2B Discovery endpoint returned 404.');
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
                      fatalAbort = true;
                    }
                  }
                  totals.errorsCount += data.errors.length;
                }

                const st = data?.stats || {};
                const disc = Number(st.discovered || 0);
                const saved = Number(st.verifiedAndSaved || 0) + Number(st.buyersSaved || 0) + Number(st.suppliersSaved || 0);
                const bSaved = Number(st.buyersSaved || 0);
                const sSaved = Number(st.suppliersSaved || 0);
                const inExcl = Number(st.indiaExcluded || 0);
                const dup = Number(st.duplicatesSkipped || 0);
                const rej = Number(st.rejectedDirectory || 0);
                const unv = Number(st.unverifiedSkipped || 0);
                const fail = Number(st.failed || 0);

                totals.discovered += disc;
                totals.verifiedAndSaved += saved;
                totals.buyersSaved += bSaved;
                totals.suppliersSaved += sSaved;
                totals.indiaExcluded += inExcl;
                totals.duplicatesSkipped += dup;
                totals.rejectedDirectory += rej;
                totals.unverifiedSkipped += unv;
                totals.failed += fail;
                totals.withWebsite += Number(st.withWebsite || 0);
                totals.withEmail += Number(st.withEmail || 0);
                totals.withPhone += Number(st.withPhone || 0);
                totals.withContactForm += Number(st.withContactForm || 0);
                totals.withImage += Number(st.withImage || 0);

                cRow.buyersSaved += bSaved;
                cRow.suppliersSaved += sSaved;
                cRow.indiaExcluded += inExcl;
                cRow.rejectedDirectory += rej;
                cRow.duplicatesSkipped += dup;
                cRow.unverifiedSkipped += unv;
                cRow.failed += fail;

                ctRow.buyersSaved += bSaved;
                ctRow.suppliersSaved += sSaved;
                ctRow.indiaExcluded += inExcl;
                ctRow.rejectedDirectory += rej;
                ctRow.duplicatesSkipped += dup;
                ctRow.unverifiedSkipped += unv;
                ctRow.failed += fail;

                if (Array.isArray(data?.records)) {
                  for (const rec of data.records as DiscoveryRecord[]) {
                    allRecords.unshift(rec);
                    if (rec.companyName) excludeNameSet.add(rec.companyName.toLowerCase());
                    if (rec.website) {
                      try {
                        const h = new URL(rec.website).hostname.toLowerCase().replace(/^www\./, '');
                        if (h) excludeDomainSet.add(h);
                      } catch {}
                    }
                  }
                }
                if (Array.isArray(data?.citations)) {
                  for (const cit of data.citations as CitationItem[]) {
                    if (cit?.url && !allCitationsMap.has(cit.url)) allCitationsMap.set(cit.url, cit);
                  }
                }

                if (saved > 0) {
                  setTotalExistingBuyers((prev) => prev + bSaved);
                  setTotalExistingSuppliers((prev) => prev + sSaved);
                  onBuyersSaved?.(saved);
                }
                setLiveTotals({ ...totals });

                // Adaptive pause & auto-pause safeguard if Gemini API quota/rate limit is exhausted
                if (data?.rateLimited && !cancelRef.current) {
                  consecutiveRateLimits += 1;
                  if (consecutiveRateLimits >= 3) {
                    allErrors.push(
                      'Paused automatically after 3 consecutive discovery API quota/rate-limit responses (HTTP 429 RESOURCE_EXHAUSTED). Check your server discovery API plan/quota, then click Resume from Checkpoint.'
                    );
                    stoppedByUser = true;
                    cancelRef.current = true;
                  } else {
                    setLiveMessage(`Rate limit detected (${consecutiveRateLimits}/3) — backing off 6 seconds...`);
                    await new Promise((r) => setTimeout(r, 6000));
                  }
                } else {
                  consecutiveRateLimits = 0;
                }
              } catch (err: any) {
                clearTimeout(reqTimeout);
                if (cancelRef.current) {
                  stoppedByUser = true;
                  break;
                }
                const msg =
                  err?.name === 'AbortError'
                    ? `Batch timed out for ${role} "${comm.name}" in ${ctryName} (wave #${wave}).`
                    : `Batch error for ${role} "${comm.name}" in ${ctryName}: ${err?.message || 'network error'}`;
                allErrors.push(msg);
                totals.failed += 1;
                totals.errorsCount += 1;
                cRow.failed += 1;
                ctRow.failed += 1;
                setLiveTotals({ ...totals });
              } finally {
                abortRef.current = null;
                localStepsDone += 1;
                setStepsDone(localStepsDone);
              }

              // Persist checkpoint after EVERY batch so pause/resume never loses counts
              const nextRi = ri + 1 < rolesToRun.length ? ri + 1 : 0;
              const nextCti = nextRi === 0 ? (cti + 1 < runCountries.length ? cti + 1 : 0) : cti;
              const nextCi = nextRi === 0 && nextCti === 0 ? (ci + 1 < runCommodities.length ? ci + 1 : 0) : ci;
              const nextWave = nextRi === 0 && nextCti === 0 && nextCi === 0 ? wave + 1 : wave;
              lastCheckpointOk = await saveCheckpointToServer(buildCp(nextWave, nextCi, nextCti, nextRi));

              if (fatalAbort) break;
            }
            startRoleIdx = 0;
            if (fatalAbort || cancelRef.current) break;
          }
          startCtryIdx = 0;
          if (fatalAbort || cancelRef.current) break;
        }
        startCommIdx = 0;

        if (fatalAbort || cancelRef.current) {
          if (cancelRef.current) stoppedByUser = true;
          break;
        }
        if (!progressedAnyInWave) break; // All commodity & country targets reached!
        wave += 1;
      }
    } finally {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      const durationSec = Math.max(1, Math.round((Date.now() - sessionStartMs) / 1000));
      setElapsedSec(durationSec);
      const scannedComms = Array.from(perCommodityMap.values()).filter((r) => r.wavesRun > 0).length;
      const scannedCtrys = Array.from(perCountryMap.values()).filter((r) => r.batchesRun > 0).length;

      const reportBase: AutoDiscoveryRunReport = {
        id: `${runId}_${Date.now().toString(36).slice(-4)}`,
        startedAt: startedAtIso,
        finishedAt: new Date().toISOString(),
        durationSec,
        status: fatalAbort ? 'error' : stoppedByUser ? 'paused_checkpointed' : 'completed',
        roleMode: activeRoleMode,
        targetBuyersPerCountry: bPerCountryTarget,
        targetSuppliersPerCountry: sPerCountryTarget,
        minBuyersPerCommodity: bPerCommodityMin,
        minSuppliersPerCommodity: sPerCommodityMin,
        excludedRegions: ['India (.in / .co.in / +91 / Indian HQ)'],
        wavesCompleted: wave,
        autoSaveEnabled,
        strictWebsiteMatch,
        commoditiesTotal: runCommodities.length,
        commoditiesScanned: scannedComms,
        countriesTotal: runCountries.length,
        countriesScanned: scannedCtrys,
        totals: { ...totals },
        featuresExecuted: [],
        perCommodity: Array.from(perCommodityMap.values()).filter((r) => r.wavesRun > 0),
        perCountry: Array.from(perCountryMap.values()).filter((r) => r.batchesRun > 0),
        records: allRecords.slice(0, 600),
        citations: Array.from(allCitationsMap.values()).slice(0, 120),
        errors: allErrors
      };

      const persisted = await persistReport({
        ...reportBase,
        featuresExecuted: buildFeaturesList({
          roleMode: activeRoleMode,
          commoditiesScanned: scannedComms,
          countriesScanned: scannedCtrys,
          wavesCompleted: wave,
          totals,
          citationsCount: allCitationsMap.size,
          autoSaveEnabled,
          strictWebsiteMatch,
          providerSeen,
          checkpointSaved: lastCheckpointOk,
          reportPersisted: true
        })
      });

      setActiveReport({
        ...reportBase,
        featuresExecuted: buildFeaturesList({
          roleMode: activeRoleMode,
          commoditiesScanned: scannedComms,
          countriesScanned: scannedCtrys,
          wavesCompleted: wave,
          totals,
          citationsCount: allCitationsMap.size,
          autoSaveEnabled,
          strictWebsiteMatch,
          providerSeen,
          checkpointSaved: lastCheckpointOk,
          reportPersisted: persisted
        })
      });

      setIsRunning(false);
      setRecordStatusFilter('all');
      setRecordRoleFilter('ALL');
      setRecordSearch('');
      setLiveMessage(
        stoppedByUser
          ? `Paused & checkpointed — saved ${totals.buyersSaved} Buyer(s) & ${totals.suppliersSaved} Supplier(s) (${totals.indiaExcluded} India records excluded). Full report ready below.`
          : fatalAbort
            ? 'Run halted due to a server configuration error. Review details below.'
            : `Targets complete — saved ${totals.buyersSaved} Buyer(s) & ${totals.suppliersSaved} Supplier(s) (${totals.indiaExcluded} India excluded). Full report ready below.`
      );
      void loadIndex();
    }
  };

  const filteredReportRecords = useMemo(() => {
    if (!activeReport) return [];
    const q = recordSearch.trim().toLowerCase();
    return activeReport.records.filter((r) => {
      if (recordRoleFilter !== 'ALL' && r.role !== recordRoleFilter) return false;
      if (recordStatusFilter !== 'all' && r.status !== recordStatusFilter) return false;
      if (!q) return true;
      return (
        r.companyName.toLowerCase().includes(q) ||
        r.commodity.toLowerCase().includes(q) ||
        r.country.toLowerCase().includes(q) ||
        r.website.toLowerCase().includes(q) ||
        r.email.toLowerCase().includes(q)
      );
    });
  }, [activeReport, recordRoleFilter, recordStatusFilter, recordSearch]);

  const handleDownloadCsv = (report: AutoDiscoveryRunReport) => {
    const headers = [
      'Company Name',
      'Role',
      'Country',
      'City',
      'Commodity',
      'Wave',
      'Status',
      'Official Website',
      'Email',
      'Phone',
      'Contact Form URL',
      'Verified Source Citation URL',
      'Portal Profile URL',
      'Note'
    ];
    const rows = report.records.map((r) => [
      r.companyName,
      r.role,
      r.country,
      r.city,
      r.commodity,
      r.wave,
      r.status,
      r.website,
      r.email,
      r.phone,
      r.contactFormUrl,
      r.verifiedSourceUrl,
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
    a.download = `trade-heaven-b2b-discovery-${report.id}.csv`;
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
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white">
              <Globe className="h-6 w-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-bold text-slate-900">
                  Auto B2B Discovery & Google Verification Engine
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full border border-purple-200 bg-purple-50 px-2.5 py-0.5 text-xs font-bold text-purple-800">
                  <Ban className="h-3.5 w-3.5" />
                  STRICT NO-INDIA FILTER
                </span>
              </div>
              <p className="mt-1 text-sm text-slate-600">
                Auto Buyer Maker: if a buyer/RFQ is not registered on Trade Heaven, it fetches freely available public B2B/tender details (World Bank / EU TED, Google-discoverable public sources) and creates a tiered <strong>Public Listing / Market Demand</strong> card with source + date, cached. Showcase template only where no live listing exists. Never fake verified, contact or order.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href="/buyers"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Users className="h-4 w-4 text-blue-600" />
              /buyers
              <ExternalLink className="h-3 w-3 text-slate-400" />
            </a>
            <a
              href="/suppliers"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Building2 className="h-4 w-4 text-emerald-600" />
              /suppliers
              <ExternalLink className="h-3 w-3 text-slate-400" />
            </a>
            <button
              type="button"
              disabled={isRunning || loadingIndex}
              onClick={() => {
                void loadIndex();
                void loadCheckpoint();
                void loadSavedReports();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${loadingIndex ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        {/* Summary Counters */}
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-5">
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5">
            <div className="text-[11px] font-medium text-slate-500">Listed Commodities</div>
            <div className="mt-0.5 text-2xl font-bold text-slate-900">{loadingIndex ? '—' : commodities.length}</div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5">
            <div className="text-[11px] font-medium text-slate-500">Non-Indian Countries</div>
            <div className="mt-0.5 text-2xl font-bold text-blue-700">{loadingIndex ? '—' : countries.length}</div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5">
            <div className="text-[11px] font-medium text-slate-500">Live Buyers (Non-IN)</div>
            <div className="mt-0.5 text-2xl font-bold text-emerald-700">{totalExistingBuyers}</div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5">
            <div className="text-[11px] font-medium text-slate-500">Live Suppliers (Non-IN)</div>
            <div className="mt-0.5 text-2xl font-bold text-emerald-700">{totalExistingSuppliers}</div>
          </div>
          <div className="rounded-lg border border-purple-200 bg-purple-50 px-3.5 py-2.5">
            <div className="text-[11px] font-medium text-purple-700">Excluded Region</div>
            <div className="mt-0.5 text-lg font-bold text-purple-900">India (.in / +91)</div>
          </div>
        </div>

        {/* Notices */}
        {loadError && (
          <div className="mt-4 flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div>{loadError}</div>
          </div>
        )}
        {geminiConfigured === false && backendAvailable && (
          <div className="mt-4 flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div><strong>Live Discovery API key is missing on the server.</strong> Add it in your server environment to enable live external search grounding.</div>
          </div>
        )}
      </div>

      {/* Saved Checkpoint Banner */}
      {savedCheckpoint && !isRunning && (
        <div className="flex flex-col gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div className="text-xs text-blue-950">
            <div className="flex items-center gap-2 font-bold">
              <Pause className="h-4 w-4 text-blue-700" />
              Saved Batch Checkpoint Ready to Resume
            </div>
            <p className="mt-1 text-blue-800">
              Wave #{savedCheckpoint.cursorWave} • {savedCheckpoint.stepsDone} batches completed • Saved{' '}
              <strong>{savedCheckpoint.totals?.buyersSaved ?? 0}</strong> Buyer(s) &{' '}
              <strong>{savedCheckpoint.totals?.suppliersSaved ?? 0}</strong> Supplier(s) •{' '}
              <strong>{savedCheckpoint.totals?.indiaExcluded ?? 0}</strong> India excluded •{' '}
              <strong>{savedCheckpoint.totals?.duplicatesSkipped ?? 0}</strong> duplicates skipped.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void runDiscoveryLoop(savedCheckpoint)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
            >
              <Play className="h-3.5 w-3.5" />
              Resume from Checkpoint
            </button>
            {pendingResetCheckpoint ? (
              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => void clearCheckpoint()}
                  className="rounded-lg bg-rose-600 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-700"
                >
                  Confirm Reset
                </button>
                <button
                  type="button"
                  onClick={() => setPendingResetCheckpoint(false)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setPendingResetCheckpoint(true)}
                className="inline-flex items-center gap-1 rounded-lg border border-blue-300 bg-white px-3 py-2 text-xs font-semibold text-blue-800 hover:bg-blue-100"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Checkpoint
              </button>
            )}
          </div>
        </div>
      )}

      {/* Configuration Panel */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Roles, Targets & Start/Stop */}
          <div className="space-y-4 lg:col-span-4">
            <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-slate-700">
              <Layers className="h-4 w-4 text-blue-600" />
              Targets & Controls
            </h3>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">Role Types</label>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: 'BOTH', label: 'Both' },
                  { id: 'BUYER', label: 'Buyers' },
                  { id: 'SUPPLIER', label: 'Suppliers' }
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={isRunning}
                    onClick={() => setRoleMode(opt.id as RoleMode)}
                    className={`rounded-lg border px-2 py-2 text-xs font-semibold transition ${
                      roleMode === opt.id
                        ? 'border-blue-600 bg-blue-50 text-blue-700'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                  Buyers / Country Target
                </label>
                <input
                  type="number"
                  min={1}
                  max={5000}
                  disabled={isRunning}
                  value={targetBuyersPerCountry}
                  onChange={(e) => setTargetBuyersPerCountry(Math.max(1, Number(e.target.value) || 1000))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                  Suppliers / Country Target
                </label>
                <input
                  type="number"
                  min={1}
                  max={5000}
                  disabled={isRunning}
                  value={targetSuppliersPerCountry}
                  onChange={(e) => setTargetSuppliersPerCountry(Math.max(1, Number(e.target.value) || 1000))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                  Min Buyers / Commodity
                </label>
                <input
                  type="number"
                  min={1}
                  max={5000}
                  disabled={isRunning}
                  value={minBuyersPerCommodity}
                  onChange={(e) => setMinBuyersPerCommodity(Math.max(1, Number(e.target.value) || 100))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                  Min Suppliers / Commodity
                </label>
                <input
                  type="number"
                  min={1}
                  max={5000}
                  disabled={isRunning}
                  value={minSuppliersPerCommodity}
                  onChange={(e) => setMinSuppliersPerCommodity(Math.max(1, Number(e.target.value) || 100))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900"
                />
              </div>
            </div>

            <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
              <label className="flex cursor-pointer items-start gap-2">
                <input
                  type="checkbox"
                  checked={autoSaveEnabled}
                  disabled={isRunning}
                  onChange={(e) => setAutoSaveEnabled(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600"
                />
                <span>
                  <strong className="text-slate-900">Auto-save live to /buyers & /suppliers</strong>
                  <span className="block text-slate-500">Creates clean /company/&#123;slug&#125; profiles tagged by country and commodity.</span>
                </span>
              </label>
              <label className="flex cursor-pointer items-start gap-2">
                <input
                  type="checkbox"
                  checked={strictWebsiteMatch}
                  disabled={isRunning}
                  onChange={(e) => setStrictWebsiteMatch(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600"
                />
                <span>
                  <strong className="text-slate-900">Strict live website match required</strong>
                  <span className="block text-slate-500">Requires the official site to respond live and match the company name.</span>
                </span>
              </label>
            </div>

            {!isRunning ? (
              <button
                type="button"
                onClick={() => void runDiscoveryLoop(null)}
                disabled={!backendAvailable || loadingIndex || selectedCommodities.size === 0 || selectedCountries.size === 0}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-3 text-sm font-bold text-white shadow-sm hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Play className="h-4 w-4" />
                Start Continuous Batch Run (NO India)
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStop}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-rose-600 px-4 py-3 text-sm font-bold text-white shadow-sm hover:bg-rose-700"
              >
                <Square className="h-4 w-4" />
                Stop, Save Checkpoint & Report
              </button>
            )}
          </div>

          {/* Middle: Non-Indian Target Countries */}
          <div className="flex flex-col space-y-2.5 lg:col-span-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 text-sm font-bold uppercase tracking-wide text-slate-700">
                <Globe className="h-4 w-4 text-blue-600" />
                Countries ({selectedCountries.size}/{countries.length})
              </h3>
              <div className="flex flex-wrap gap-1">
                <button
                  type="button"
                  disabled={isRunning}
                  onClick={() => setSelectedCountries(new Set(TOP_12_HUBS.filter((n) => countries.some((c) => c.name === n))))}
                  className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Top 12
                </button>
                <button
                  type="button"
                  disabled={isRunning}
                  onClick={() => setSelectedCountries(new Set(TOP_25_HUBS.filter((n) => countries.some((c) => c.name === n))))}
                  className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Top 25
                </button>
                <button
                  type="button"
                  disabled={isRunning}
                  onClick={() => setSelectedCountries(new Set(countries.map((c) => c.name)))}
                  className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                >
                  All ({countries.length})
                </button>
                <button
                  type="button"
                  disabled={isRunning}
                  onClick={() => setSelectedCountries(new Set())}
                  className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Clear
                </button>
              </div>
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={countrySearch}
                onChange={(e) => setCountrySearch(e.target.value)}
                placeholder="Search non-Indian countries..."
                className="w-full rounded-lg border border-slate-300 py-1.5 pl-8 pr-2.5 text-xs focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div className="h-64 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-1.5 space-y-1">
              {filteredCountries.map((c) => {
                const checked = selectedCountries.has(c.name);
                return (
                  <label
                    key={c.code}
                    className={`flex cursor-pointer items-center justify-between gap-2 rounded border px-2 py-1.5 text-xs ${
                      checked ? 'border-blue-200 bg-white text-slate-900' : 'border-transparent text-slate-500'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <input
                        type="checkbox"
                        disabled={isRunning}
                        checked={checked}
                        onChange={() => {
                          setSelectedCountries((prev) => {
                            const next = new Set(prev);
                            if (next.has(c.name)) next.delete(c.name);
                            else next.add(c.name);
                            return next;
                          });
                        }}
                        className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600"
                      />
                      <span className="truncate font-medium">{c.name}</span>
                    </div>
                    <span className="shrink-0 text-[10px] text-slate-500">
                      B:{c.existingBuyerCount} · S:{c.existingSupplierCount}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Right: Listed Portal Commodities */}
          <div className="flex flex-col space-y-2.5 lg:col-span-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 text-sm font-bold uppercase tracking-wide text-slate-700">
                <Database className="h-4 w-4 text-blue-600" />
                Commodities ({selectedCommodities.size}/{commodities.length})
              </h3>
              <div className="flex gap-1">
                <button
                  type="button"
                  disabled={isRunning}
                  onClick={() => setSelectedCommodities(new Set(commodities.map((c) => c.name)))}
                  className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                >
                  All
                </button>
                <button
                  type="button"
                  disabled={isRunning}
                  onClick={() => setSelectedCommodities(new Set())}
                  className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Clear
                </button>
              </div>
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={commoditySearch}
                onChange={(e) => setCommoditySearch(e.target.value)}
                placeholder="Search portal commodities..."
                className="w-full rounded-lg border border-slate-300 py-1.5 pl-8 pr-2.5 text-xs focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div className="h-64 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-1.5 space-y-1">
              {filteredCommodities.map((c) => {
                const checked = selectedCommodities.has(c.name);
                return (
                  <label
                    key={c.name}
                    className={`flex cursor-pointer items-center justify-between gap-2 rounded border px-2 py-1.5 text-xs ${
                      checked ? 'border-blue-200 bg-white text-slate-900' : 'border-transparent text-slate-500'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <input
                        type="checkbox"
                        disabled={isRunning}
                        checked={checked}
                        onChange={() => {
                          setSelectedCommodities((prev) => {
                            const next = new Set(prev);
                            if (next.has(c.name)) next.delete(c.name);
                            else next.add(c.name);
                            return next;
                          });
                        }}
                        className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600"
                      />
                      <div className="min-w-0">
                        <div className="truncate font-medium">{c.name}</div>
                        <div className="truncate text-[10px] text-slate-400">{c.category}</div>
                      </div>
                    </div>
                    <span className="shrink-0 text-[10px] text-slate-500">
                      B:{c.existingBuyerCount} · S:{c.existingSupplierCount}
                    </span>
                  </label>
                );
              })}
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
                  {isRunning ? currentStatusLabel || `Wave #${currentWave}` : 'Batch Status'}
                </div>
                <div className="text-xs text-slate-700">{liveMessage}</div>
              </div>
            </div>
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
              <span className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2.5 py-1">
                <Clock className="h-3.5 w-3.5 text-slate-500" />
                {formatDuration(elapsedSec)}
              </span>
              <span className="inline-flex items-center gap-1 rounded border border-blue-200 bg-white px-2.5 py-1 text-blue-700">
                <Activity className="h-3.5 w-3.5" />
                {stepsDone} batches
              </span>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-7">
            {[
              { label: 'Buyers Saved', val: liveTotals.buyersSaved, cls: 'text-emerald-700' },
              { label: 'Suppliers Saved', val: liveTotals.suppliersSaved, cls: 'text-emerald-700' },
              { label: 'India Excluded', val: liveTotals.indiaExcluded, cls: 'text-purple-700' },
              { label: 'Dir. Blocked', val: liveTotals.rejectedDirectory, cls: 'text-rose-700' },
              { label: 'Duplicates', val: liveTotals.duplicatesSkipped, cls: 'text-slate-700' },
              { label: 'Unverified', val: liveTotals.unverifiedSkipped, cls: 'text-amber-700' },
              { label: 'Failed/Errors', val: liveTotals.failed + liveTotals.errorsCount, cls: 'text-red-700' }
            ].map((k) => (
              <div key={k.label} className="rounded-lg bg-white/95 px-2.5 py-2 text-center">
                <div className="text-[10px] font-medium text-slate-500">{k.label}</div>
                <div className={`text-lg font-bold ${k.cls}`}>{k.val}</div>
              </div>
            ))}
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
                  Full B2B Discovery & Google Verification Report
                </h3>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    activeReport.status === 'completed'
                      ? 'bg-emerald-100 text-emerald-800'
                      : activeReport.status === 'paused_checkpointed' || activeReport.status === 'stopped_by_user'
                        ? 'bg-blue-100 text-blue-800'
                        : 'bg-rose-100 text-rose-800'
                  }`}
                >
                  {activeReport.status === 'completed'
                    ? 'Targets Completed'
                    : activeReport.status === 'paused_checkpointed'
                      ? 'Paused & Checkpointed'
                      : activeReport.status === 'stopped_by_user'
                        ? 'Stopped'
                        : 'Halted with Errors'}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-600">
                Report <span className="font-mono">{activeReport.id}</span> • Mode: <strong>{activeReport.roleMode}</strong> • Duration: <strong>{formatDuration(activeReport.durationSec)}</strong> • Waves: <strong>{activeReport.wavesCompleted}</strong> • Excluded: <strong>India</strong>
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 print:hidden">
              <a
                href="/buyers"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <Users className="h-3.5 w-3.5" />
                /buyers
              </a>
              <a
                href="/suppliers"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <Building2 className="h-3.5 w-3.5" />
                /suppliers
              </a>
              <button
                type="button"
                onClick={() => handleDownloadCsv(activeReport)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" />
                CSV
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Printer className="h-3.5 w-3.5" />
                PDF
              </button>
            </div>
          </div>

          {/* KPI Grid */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
            {[
              { label: 'Buyers Saved', value: activeReport.totals.buyersSaved, cls: 'text-emerald-700' },
              { label: 'Suppliers Saved', value: activeReport.totals.suppliersSaved, cls: 'text-emerald-700' },
              { label: 'India Excluded', value: activeReport.totals.indiaExcluded, cls: 'text-purple-700' },
              { label: 'Directories Blocked', value: activeReport.totals.rejectedDirectory, cls: 'text-rose-700' },
              { label: 'Duplicates Skipped', value: activeReport.totals.duplicatesSkipped, cls: 'text-slate-700' },
              { label: 'Failed / Errors', value: activeReport.totals.failed + activeReport.totals.errorsCount, cls: 'text-red-700' },
              { label: 'Discovered Total', value: activeReport.totals.discovered, cls: 'text-blue-700' },
              { label: 'Unverified Skipped', value: activeReport.totals.unverifiedSkipped, cls: 'text-amber-700' },
              { label: 'Official Websites', value: activeReport.totals.withWebsite, cls: 'text-slate-900' },
              { label: 'Public Emails', value: activeReport.totals.withEmail, cls: 'text-slate-900' },
              { label: 'Public Phones', value: activeReport.totals.withPhone, cls: 'text-slate-900' },
              { label: 'Contact Forms', value: activeReport.totals.withContactForm, cls: 'text-slate-900' }
            ].map((k) => (
              <div key={k.label} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
                <div className="text-[11px] font-medium text-slate-500">{k.label}</div>
                <div className={`mt-0.5 text-xl font-bold ${k.cls}`}>{k.value}</div>
              </div>
            ))}
          </div>

          {/* Features Checklist */}
          <div>
            <h4 className="mb-2.5 flex items-center gap-2 text-sm font-bold text-slate-900">
              <ShieldCheck className="h-4 w-4 text-blue-600" />
              Features Executed & Quality Rules Enforced
            </h4>
            <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
              {activeReport.featuresExecuted.map((f) => (
                <div key={f.id} className="flex items-start gap-2.5 rounded-lg border border-slate-200 px-3.5 py-2.5 text-xs">
                  {f.status === 'completed' ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  ) : f.status === 'warning' ? (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  ) : f.status === 'partial' ? (
                    <Activity className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                  ) : (
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                  )}
                  <div>
                    <div className="font-semibold text-slate-900">{f.label}</div>
                    <div className="text-slate-600">{f.detail}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Errors */}
          {activeReport.errors.length > 0 && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 p-4">
              <h4 className="mb-2 flex items-center gap-2 text-sm font-bold text-rose-800">
                <AlertTriangle className="h-4 w-4" />
                Error Log ({activeReport.errors.length})
              </h4>
              <ul className="list-disc space-y-1 pl-5 text-xs text-rose-800">
                {activeReport.errors.slice(0, 50).map((err, i) => (
                  <li key={`${i}-${err.slice(0, 24)}`}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Progress vs Targets: Per Country */}
          {activeReport.perCountry.length > 0 && (
            <div>
              <h4 className="mb-2 text-sm font-bold text-slate-900">
                Progress vs. Targets by Country (Non-India)
              </h4>
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="min-w-full divide-y divide-slate-200 text-xs">
                  <thead className="bg-slate-50 text-left font-semibold text-slate-600">
                    <tr>
                      <th className="px-3 py-2">Country</th>
                      <th className="px-3 py-2 text-right">Buyers / Target</th>
                      <th className="px-3 py-2 text-right">Suppliers / Target</th>
                      <th className="px-3 py-2 text-right">India Excl.</th>
                      <th className="px-3 py-2 text-right">Dir. Blocked</th>
                      <th className="px-3 py-2 text-right">Duplicates</th>
                      <th className="px-3 py-2 text-right">Failed</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {activeReport.perCountry.map((r) => (
                      <tr key={r.country} className="hover:bg-slate-50">
                        <td className="px-3 py-2 font-semibold text-slate-900">{r.country}</td>
                        <td className="px-3 py-2 text-right font-semibold text-blue-700">
                          {r.buyersSaved} / {activeReport.targetBuyersPerCountry}
                        </td>
                        <td className="px-3 py-2 text-right font-semibold text-emerald-700">
                          {r.suppliersSaved} / {activeReport.targetSuppliersPerCountry}
                        </td>
                        <td className="px-3 py-2 text-right text-purple-700">{r.indiaExcluded}</td>
                        <td className="px-3 py-2 text-right text-rose-700">{r.rejectedDirectory}</td>
                        <td className="px-3 py-2 text-right text-slate-600">{r.duplicatesSkipped}</td>
                        <td className="px-3 py-2 text-right text-red-700">{r.failed}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Progress vs Targets: Per Commodity */}
          {activeReport.perCommodity.length > 0 && (
            <div>
              <h4 className="mb-2 text-sm font-bold text-slate-900">
                Progress vs. Minimums by Commodity
              </h4>
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="min-w-full divide-y divide-slate-200 text-xs">
                  <thead className="bg-slate-50 text-left font-semibold text-slate-600">
                    <tr>
                      <th className="px-3 py-2">Commodity</th>
                      <th className="px-3 py-2">Category</th>
                      <th className="px-3 py-2 text-right">Buyers / Min</th>
                      <th className="px-3 py-2 text-right">Suppliers / Min</th>
                      <th className="px-3 py-2 text-right">India Excl.</th>
                      <th className="px-3 py-2 text-right">Dir. Blocked</th>
                      <th className="px-3 py-2 text-right">Duplicates</th>
                      <th className="px-3 py-2 text-right">Failed</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {activeReport.perCommodity.map((r) => (
                      <tr key={r.commodity} className="hover:bg-slate-50">
                        <td className="px-3 py-2 font-semibold text-slate-900">{r.commodity}</td>
                        <td className="px-3 py-2 text-slate-600">{r.category}</td>
                        <td className="px-3 py-2 text-right font-semibold text-blue-700">
                          {r.buyersSaved} / {activeReport.minBuyersPerCommodity}
                        </td>
                        <td className="px-3 py-2 text-right font-semibold text-emerald-700">
                          {r.suppliersSaved} / {activeReport.minSuppliersPerCommodity}
                        </td>
                        <td className="px-3 py-2 text-right text-purple-700">{r.indiaExcluded}</td>
                        <td className="px-3 py-2 text-right text-rose-700">{r.rejectedDirectory}</td>
                        <td className="px-3 py-2 text-right text-slate-600">{r.duplicatesSkipped}</td>
                        <td className="px-3 py-2 text-right text-red-700">{r.failed}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Records Table */}
          <div>
            <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <h4 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Building2 className="h-4 w-4 text-blue-600" />
                Processed Records ({filteredReportRecords.length} of {activeReport.records.length})
              </h4>
              <div className="flex flex-wrap items-center gap-2 print:hidden">
                <select
                  value={recordRoleFilter}
                  onChange={(e) => setRecordRoleFilter(e.target.value as any)}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  <option value="ALL">All Roles</option>
                  <option value="BUYER">Buyers Only</option>
                  <option value="SUPPLIER">Suppliers Only</option>
                </select>
                <div className="relative">
                  <Filter className="pointer-events-none absolute left-2 top-2 h-3.5 w-3.5 text-slate-400" />
                  <select
                    value={recordStatusFilter}
                    onChange={(e) => setRecordStatusFilter(e.target.value as any)}
                    className="rounded-lg border border-slate-300 bg-white py-1.5 pl-7 pr-2.5 text-xs"
                  >
                    <option value="all">All Statuses</option>
                    <option value="public_listing_created">Public Listing</option><option value="showcase_template">Showcase</option><option value="google_verified_saved">Verified & Saved</option>
                    <option value="india_excluded">India Excluded</option>
                    <option value="directory_rejected">Directory Blocked</option>
                    <option value="duplicate_skipped">Duplicate Skipped</option>
                    <option value="unverified_skipped">Unverified Skipped</option>
                    <option value="failed">Failed</option>
                  </select>
                </div>
                <input
                  type="text"
                  value={recordSearch}
                  onChange={(e) => setRecordSearch(e.target.value)}
                  placeholder="Search company, country..."
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                />
              </div>
            </div>
            {filteredReportRecords.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 py-8 text-center text-xs text-slate-500">
                No records match this filter.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="min-w-full divide-y divide-slate-200 text-xs">
                  <thead className="bg-slate-50 text-left font-semibold text-slate-600">
                    <tr>
                      <th className="px-3 py-2">Company</th>
                      <th className="px-3 py-2">Role / Commodity</th>
                      <th className="px-3 py-2">Status & Reason</th>
                      <th className="px-3 py-2">Official Contacts</th>
                      <th className="px-3 py-2">Profile & Citation</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {filteredReportRecords.slice(0, 250).map((rec, idx) => {
                      const badge = statusBadgeMeta(rec.status);
                      return (
                        <tr key={`${rec.companyName}-${rec.role}-${idx}`} className="hover:bg-slate-50">
                          <td className="px-3 py-2.5">
                            <div className="flex items-center gap-2">
                              {rec.imageUrl ? (
                                <img
                                  src={rec.imageUrl}
                                  alt={rec.companyName}
                                  className="h-8 w-8 shrink-0 rounded border border-slate-200 object-cover"
                                  loading="lazy"
                                />
                              ) : (
                                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-slate-200 bg-slate-100 text-slate-400">
                                  <ImageIcon className="h-3.5 w-3.5" />
                                </div>
                              )}
                              <div>
                                <div className="font-semibold text-slate-900">{rec.companyName}</div>
                                <div className="text-[11px] text-slate-500">
                                  {[rec.city, rec.country].filter(Boolean).join(', ')}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-2.5">
                            <span
                              className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                rec.role === 'SUPPLIER'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-blue-100 text-blue-800'
                              }`}
                            >
                              {rec.role}
                            </span>
                            <div className="mt-1 font-medium text-slate-800">{rec.commodity}</div>
                          </td>
                          <td className="px-3 py-2.5">
                            <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${badge.cls}`}>
                              {badge.label}
                            </span>
                            <div className="mt-1 max-w-xs text-[10px] text-slate-500">{rec.note}</div>
                          </td>
                          <td className="px-3 py-2.5 space-y-1">
                            {rec.website && (
                              <a
                                href={rec.website}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-blue-700 hover:underline"
                              >
                                <Globe className="h-3 w-3" />
                                {rec.website.replace(/^https?:\/\//i, '').slice(0, 32)}
                              </a>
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
                            {rec.contactFormUrl && (
                              <a
                                href={rec.contactFormUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-emerald-700 hover:underline"
                              >
                                <Link2 className="h-3 w-3" />
                                Contact Form
                              </a>
                            )}
                          </td>
                          <td className="px-3 py-2.5 space-y-1">
                            {rec.savedUrl && (
                              <a
                                href={rec.savedUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700 hover:bg-emerald-100"
                              >
                                Open Profile
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                            {rec.verifiedSourceUrl && (
                              <div>
                                <a
                                  href={rec.verifiedSourceUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-[10px] text-slate-600 hover:text-blue-700 hover:underline"
                                >
                                  Citation: {(rec.verifiedSourceTitle || 'Source').slice(0, 26)}
                                  <ExternalLink className="h-2.5 w-2.5" />
                                </a>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Run History */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm print:hidden">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-slate-700">
            <History className="h-4 w-4 text-blue-600" />
            Run History ({savedReports.length})
          </h3>
          {loadingReports && <Loader2 className="h-4 w-4 animate-spin text-slate-400" />}
        </div>
        {savedReports.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 py-8 text-center text-xs text-slate-500">
            No saved reports yet. Start a discovery run above.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-slate-50 text-left font-semibold text-slate-600">
                <tr>
                  <th className="px-3 py-2">Date</th>
                  <th className="px-3 py-2">Mode</th>
                  <th className="px-3 py-2 text-right">Buyers</th>
                  <th className="px-3 py-2 text-right">Suppliers</th>
                  <th className="px-3 py-2 text-right">India Excl.</th>
                  <th className="px-3 py-2 text-right">Duration</th>
                  <th className="px-3 py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {savedReports.map((rep) => (
                  <tr key={rep.id} className="hover:bg-slate-50">
                    <td className="px-3 py-2 text-slate-700">
                      {new Date(rep.finishedAt || rep.startedAt).toLocaleString()}
                    </td>
                    <td className="px-3 py-2 font-medium text-slate-900">{rep.roleMode || 'BUYER'}</td>
                    <td className="px-3 py-2 text-right font-bold text-blue-700">
                      {rep.totals?.buyersSaved ?? rep.totals?.verifiedAndSaved ?? 0}
                    </td>
                    <td className="px-3 py-2 text-right font-bold text-emerald-700">
                      {rep.totals?.suppliersSaved ?? 0}
                    </td>
                    <td className="px-3 py-2 text-right text-purple-700">
                      {rep.totals?.indiaExcluded ?? 0}
                    </td>
                    <td className="px-3 py-2 text-right text-slate-600">
                      {formatDuration(rep.durationSec || 0)}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveReport({
                              ...rep,
                              perCountry: rep.perCountry || [],
                              perCommodity: rep.perCommodity || [],
                              records: rep.records || [],
                              citations: rep.citations || [],
                              errors: rep.errors || [],
                              featuresExecuted: rep.featuresExecuted || []
                            });
                            setRecordStatusFilter('all');
                            setRecordRoleFilter('ALL');
                          }}
                          className="rounded border border-blue-200 bg-blue-50 px-2.5 py-1 font-semibold text-blue-700 hover:bg-blue-100"
                        >
                          Inspect
                        </button>
                        {pendingDeleteReportId === rep.id ? (
                          <>
                            <button
                              type="button"
                              onClick={() => void handleDeleteReport(rep.id)}
                              className="rounded bg-rose-600 px-2 py-1 font-semibold text-white"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingDeleteReportId(null)}
                              className="rounded border border-slate-300 bg-white px-2 py-1 text-slate-600"
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setPendingDeleteReportId(rep.id)}
                            className="rounded border border-slate-200 p-1 text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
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
