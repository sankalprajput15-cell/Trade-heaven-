// Trade Heaven — Client Service for Unified PHP 8.2 + MySQL Media Engine
// Routes strictly to api.php?action=media_* with Admin Bearer JWT and Cache-Control: no-store.
// Clean approved photo providers only (Wikimedia Commons + optional Pixabay + Commodity Vault + Direct Upload).

export const TH_MEDIA_COMMODITY_TAGS = [
  'EN590 Diesel',
  'Jet Fuel A1',
  'Urea 46%',
  'ICUMSA 45 Sugar',
  'Frozen Seafood / Prawns',
  'Basmati Rice',
  'Coffee Beans',
  'Olive Oil',
  'Portland Cement',
  'Caustic Soda',
  'Copper / Metals',
  'Coal',
  'General B2B',
] as const;

export type MediaCommodityTag = (typeof TH_MEDIA_COMMODITY_TAGS)[number];

export interface MediaCatalogSnapshot {
  sourceOfTruth: 'mysql';
  productCount: number;
  rfqCount: number;
  totalCount: number;
  categoryCount: number;
  lockedCount: number;
  changedLiveCount: number;
  vaultCount: number;
  quarantinedCount: number;
  orphanedDiskFiles: number;
  totalMediaDiskFiles: number;
  pixabayEnabled: boolean;
  primaryProductTable: string;
  commodityTags: string[];
  timestamp: number;
}

export interface MediaAuditRow {
  entityType: 'product' | 'rfq';
  table: string;
  id: number;
  title: string;
  category: string;
  commodityTag: string;
  imageUrl: string;
  imageLocked: boolean;
  imageAssetId: number | null;
  imageUpdatedAt: string | null;
  health:
    | 'healthy'
    | 'missing_file'
    | 'broken_remote'
    | 'tiny_low_res'
    | 'blank_solid'
    | 'logo_text'
    | 'suspicious_graphic'
    | 'exact_duplicate'
    | 'near_duplicate_dhash'
    | 'quarantined';
  reason: string;
  width: number;
  height: number;
  byteSize: number;
  sha256: string;
  dhash: string;
}

export interface MediaDuplicateCluster {
  clusterId: string;
  matchType: 'exact_duplicate' | 'near_duplicate_dhash';
  count: number;
  thumbnailUrl: string;
  sha256: string;
  dhash: string;
  items: Array<{
    entityType: 'product' | 'rfq';
    table: string;
    id: number;
    title: string;
    category: string;
    commodityTag: string;
    imageUrl: string;
    imageLocked: boolean;
  }>;
}

export interface MediaHealthAuditResponse {
  success: boolean;
  sourceOfTruth: 'mysql';
  totalRows: number;
  counts: {
    healthy: number;
    missing_file: number;
    broken_remote: number;
    tiny_low_res: number;
    blank_solid: number;
    logo_text: number;
    suspicious_graphic: number;
    exact_duplicate: number;
    near_duplicate_dhash: number;
    quarantined: number;
    needsFix: number;
    duplicateRows: number;
    locked: number;
    changedLive: number;
  };
  orphanedDiskFiles: number;
  duplicateClusters: MediaDuplicateCluster[];
  rows: MediaAuditRow[];
  timestamp: number;
}

export interface ExternalStockPhoto {
  id: string;
  provider: 'pixabay' | 'wikimedia';
  title: string;
  thumbUrl: string;
  downloadUrl: string;
  pageUrl: string;
  width: number;
  height: number;
  author: string;
  licenseNote: string;
}

export interface ExternalSearchResponse {
  success: boolean;
  status: 'ok' | 'empty' | 'provider_error';
  message: string;
  results: ExternalStockPhoto[];
  totalFound: number;
  providers: string[];
  pixabayEnabled: boolean;
  effective_query?: string;
  fallback_step?: number;
  suggested_queries?: string[];
  page: number;
  hasMore: boolean;
  cached?: boolean;
  errors?: string[];
}

export interface VaultAsset {
  id: number;
  file_path: string;
  sha256: string;
  dhash: string;
  width: number;
  height: number;
  mime: string;
  byte_size: number;
  commodity_tag: string;
  source: string;
  source_url: string;
  license_note: string;
  status: 'approved' | 'quarantined' | 'rejected';
  is_locked: number;
  usage_count: number;
  created_at: string;
}

const BROADCAST_CHANNEL_NAME = 'th_media_sync';

export interface MediaSyncMessage {
  type: 'media_updated' | 'media_quarantined' | 'media_deduped' | 'vault_changed';
  entityType?: 'product' | 'rfq';
  entityId?: number;
  filePath?: string;
  timestamp: number;
}

function readAdminToken(): string {
  try {
    const strictRaw = localStorage.getItem('th_verified_otp_session_v5_strict_admin') || '';
    if (strictRaw && strictRaw.startsWith('{')) {
      const parsed = JSON.parse(strictRaw);
      const embeddedToken = String(parsed?.token || parsed?.jwt || parsed?.accessToken || '').trim();
      if (embeddedToken) return embeddedToken;
    } else if (strictRaw.trim()) {
      return strictRaw.trim();
    }
    const jwtFallback =
      localStorage.getItem('th_session_jwt_token') ||
      localStorage.getItem('authToken') ||
      localStorage.getItem('token') ||
      '';
    if (!jwtFallback) return '';
    if (jwtFallback.startsWith('{')) {
      const parsed = JSON.parse(jwtFallback);
      return String(parsed?.token || parsed?.jwt || parsed?.accessToken || '').trim();
    }
    return jwtFallback.trim();
  } catch {
    return '';
  }
}

function apiHeaders(isJson = true): HeadersInit {
  const token = readAdminToken();
  const h: Record<string, string> = {};
  if (isJson) h['Content-Type'] = 'application/json';
  if (token) h['Authorization'] = `Bearer ${token}`;
  return h;
}

function buildApiUrl(action: string, params?: Record<string, string | number | boolean | undefined>): string {
  const q = new URLSearchParams();
  q.set('action', action);
  q.set('t', String(Date.now()));
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== '') {
        q.set(k, String(v));
      }
    }
  }
  return `/api.php?${q.toString()}`;
}

async function safeParseJson(res: Response): Promise<Record<string, any> | null> {
  const ct = (res.headers.get('content-type') || '').toLowerCase();
  if (!ct.includes('application/json')) {
    return null;
  }
  try {
    const data = await res.json();
    return data && typeof data === 'object' ? (data as Record<string, any>) : null;
  } catch {
    return null;
  }
}

export function withCacheBust(url: string): string {
  const raw = String(url || '').trim();
  if (!raw || raw.startsWith('data:') || raw.startsWith('blob:')) return raw;
  const clean = raw.replace(/([?&])v=\d+(&?)/, (_, p1: string, p2: string) =>
    p1 === '?' && p2 ? '?' : p2 ? p1 : ''
  );
  const sep = clean.includes('?') ? '&' : '?';
  return `${clean}${sep}v=${Date.now()}`;
}

async function apiGet<T>(action: string, params?: Record<string, string | number | boolean | undefined>): Promise<T> {
  const res = await fetch(buildApiUrl(action, params), {
    method: 'GET',
    headers: apiHeaders(false),
    cache: 'no-store',
  });
  const data = await safeParseJson(res);
  if (!data) {
    throw new Error(`Media API returned non-JSON response (HTTP ${res.status})`);
  }
  if (!res.ok) {
    throw new Error(String(data?.message || data?.error || `Media API HTTP ${res.status}`));
  }
  return data as T;
}

async function apiPost<T>(action: string, body: Record<string, unknown>): Promise<T> {
  const res = await fetch(buildApiUrl(action), {
    method: 'POST',
    headers: apiHeaders(true),
    cache: 'no-store',
    body: JSON.stringify(body),
  });
  const data = await safeParseJson(res);
  if (!data) {
    throw new Error(`Media API returned non-JSON response (HTTP ${res.status})`);
  }
  if (!res.ok) {
    throw new Error(String(data?.message || data?.error || `Media API HTTP ${res.status}`));
  }
  return data as T;
}

export function broadcastMediaSync(msg: Omit<MediaSyncMessage, 'timestamp'>): void {
  const full: MediaSyncMessage = { ...msg, timestamp: Date.now() };
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
      ch.postMessage(full);
      ch.close();
    }
  } catch {
    // Ignore unsupported BroadcastChannel environments
  }
  try {
    window.dispatchEvent(new CustomEvent('th:media-sync', { detail: full }));
  } catch {
    // Ignore SSR/non-browser environments
  }
}

export function subscribeMediaSync(cb: (msg: MediaSyncMessage) => void): () => void {
  let ch: BroadcastChannel | null = null;
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      ch = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
      ch.onmessage = (ev) => {
        if (ev?.data?.type) cb(ev.data as MediaSyncMessage);
      };
    }
  } catch {
    ch = null;
  }
  const onDom = (ev: Event) => {
    const detail = (ev as CustomEvent<MediaSyncMessage>).detail;
    if (detail?.type) cb(detail);
  };
  try {
    window.addEventListener('th:media-sync', onDom);
  } catch {
    // Ignore
  }
  return () => {
    try {
      ch?.close();
    } catch {
      // Ignore
    }
    try {
      window.removeEventListener('th:media-sync', onDom);
    } catch {
      // Ignore
    }
  };
}

export async function fetchMediaCatalogSnapshot(): Promise<MediaCatalogSnapshot> {
  const res = await apiGet<MediaCatalogSnapshot>('media_catalog_snapshot');
  if (typeof res?.productCount !== 'number' || typeof res?.rfqCount !== 'number') {
    throw new Error('Live MySQL media snapshot returned an unexpected response. Please sign in as Admin again.');
  }
  return res;
}

export async function fetchMediaHealthAudit(checkRemote = false): Promise<MediaHealthAuditResponse> {
  const res = await apiGet<MediaHealthAuditResponse>('media_health_audit', { checkRemote: checkRemote ? 1 : 0 });
  if (!res?.counts || !Array.isArray(res?.rows)) {
    throw new Error('Live MySQL media audit returned an unexpected response. Please sign in as Admin again.');
  }
  return res;
}

export function scanMediaDuplicates(): Promise<{
  success: boolean;
  clusterCount: number;
  duplicateRowCount: number;
  exactClusters: number;
  nearDuplicateClusters: number;
  clusters: MediaDuplicateCluster[];
  threshold: number;
}> {
  return apiGet('media_scan_duplicates');
}

export async function deduplicateCluster(
  items: MediaDuplicateCluster['items'],
  forceUnlock = false
): Promise<{
  ok: boolean;
  replaced: number;
  skippedLocked: number;
  noVaultLeft: number;
  message: string;
}> {
  const res = await apiPost<{
    ok: boolean;
    replaced: number;
    skippedLocked: number;
    noVaultLeft: number;
    message: string;
  }>('media_deduplicate_cluster', { items, forceUnlock });
  broadcastMediaSync({ type: 'media_deduped' });
  return res;
}

const QUERY_STOP_WORDS = new Set([
  'bulk', 'wholesale', 'commercial', 'lot', 'factory', 'direct', 'grade', 'cross', 'linked',
  'crosslinked', 'supply', 'supplier', 'suppliers', 'export', 'exporter', 'exporters',
  'import', 'importer', 'importers', 'high', 'quality', 'pure', 'premium', 'best', 'cheap',
  'price', 'buy', 'sell', 'sale', 'for', 'with', 'and', 'the', 'from', 'into', 'per', 'new',
  'verified', 'certified', 'original', 'origin', 'genuine', 'european', 'uae', 'reversible',
  'natural', 'fresh', 'hot', 'top', 'global', 'trade', 'international', 'b2b', 'rfq',
  'tender', 'order', 'orders', 'contract', 'annual', 'spot', 'monthly', 'tons', 'metric',
  'container', 'containers', 'shipment', 'shipping', 'delivery', 'ready', 'stock',
  'available', 'manufacturer', 'manufacturers', 'producer', 'distributors', 'industrial',
  'standard', 'heavy', 'duty', 'multi', 'purpose', 'long', 'term', 'ultra', 'low', 'sulfur',
  'sulphur', 'max', 'min', 'refined', 'raw', 'packed', 'packing', 'packaging', 'bags', 'bag',
  'buyer', 'buyers', 'needed', 'wanted', 'looking', 'seeking', 'require', 'required',
  'requirement', 'urgency', 'urgent', 'fast', 'quick', 'safe', 'food', 'cosmetic', 'pharma',
  'pharmaceutical', 'medical', 'specification', 'specs', 'sheet',
]);

function cleanCoreTokensTs(raw: string): string[] {
  let text = String(raw || '').toLowerCase().trim();
  text = text.replace(/\([^)]*\)/g, ' ');
  text = text.replace(/[&/\\|+,;:—–\-_]/g, ' ');
  text = text.replace(/\b\d+(\.\d+)?\s*(ppm|pct|percent|mt|tons?|kg|g|ml|l|mm|cm|m|ft|inch|gal|bbl|usd|eur|fob|cif|cfr|moq|gsm|kw|mw|hz|v|a)\b/gi, ' ');
  text = text.replace(/\b(en\d{2,4}|jp\d{2}|icumsa\s*\d*|iso\s*\d*|astm\s*[a-z0-9]*|grade\s*[a-z0-9]*|type\s*[a-z0-9]*|class\s*[a-z0-9]*)\b/gi, ' ');
  text = text.replace(/\d+%?/g, ' ');
  text = text.replace(/[^a-z\s]/g, ' ');
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of text.split(/\s+/)) {
    if (part.length < 3 || QUERY_STOP_WORDS.has(part) || seen.has(part)) continue;
    seen.add(part);
    out.push(part);
  }
  return out;
}

export function cleanCoreQueryTs(raw: string): string {
  const tokens = cleanCoreTokensTs(raw);
  if (tokens.length > 0) return tokens.slice(0, 3).join(' ');
  const fb = String(raw || '').replace(/[^a-zA-Z\s]/g, ' ').replace(/\s+/g, ' ').trim();
  return fb.split(' ').slice(0, 3).join(' ');
}

export function broadTwoWordQueryTs(raw: string): string {
  const lower = String(raw || '').toLowerCase();
  if (/leather.*belt|belt.*leather|\bleather\b/.test(lower)) return 'leather belt';
  if (/crude\s*oil|\bcrude\b/.test(lower)) return 'crude oil';
  if (/dermal|hyaluronic|filler|botox/.test(lower)) return 'dermal filler';
  if (/en\s?590|diesel|gasoil|ulsd/.test(lower)) return 'diesel fuel';
  if (/jet\s?a1|jet\s?fuel|aviation|jp54/.test(lower)) return 'jet fuel';
  if (/urea|fertiliz|dap|npk/.test(lower)) return 'urea fertilizer';
  if (/icumsa|sugar/.test(lower)) return 'refined sugar';
  if (/prawn|shrimp|seafood/.test(lower)) return 'frozen shrimp';
  if (/basmati|rice/.test(lower)) return 'basmati rice';
  if (/coffee|arabica|robusta/.test(lower)) return 'coffee beans';
  if (/olive\s?oil|evoo/.test(lower)) return 'olive oil';
  if (/cement|clinker|portland/.test(lower)) return 'portland cement';
  if (/caustic|naoh|soda\s*ash/.test(lower)) return 'chemical drums';
  if (/copper|cathode|wire\s*rod/.test(lower)) return 'copper ingots';
  if (/coal|anthracite|petcoke/.test(lower)) return 'bulk coal';
  const tokens = cleanCoreTokensTs(raw);
  if (tokens.length >= 2) return `${tokens[0]} ${tokens[1]}`;
  return tokens[0] || 'cargo ship';
}

export function categoryKeywordQueryTs(raw: string, category = ''): string {
  const hay = `${category} ${raw}`.toLowerCase();
  if (/belt|leather|shoe|handbag|accessories/.test(hay)) return 'leather';
  if (/dermal|syringe|aesthetic|pharma|medical|health|clinic/.test(hay)) return 'medical syringe';
  if (/en\s?590|diesel|jet|fuel|petrol|crude|energy|gasoil|oil\s*gas/.test(hay)) return 'oil refinery';
  if (/urea|fertiliz|agri|farm|crop/.test(hay)) return 'fertilizer granules';
  if (/seafood|prawn|shrimp|fish|salmon|tuna|crab|lobster/.test(hay)) return 'seafood market';
  if (/sugar|rice|grain|wheat|corn|coffee|olive|food|beverage/.test(hay)) return 'grain warehouse';
  if (/chemical|caustic|polymer|resin|soda|acid/.test(hay)) return 'chemical barrels';
  if (/cement|clinker|construction|building|concrete/.test(hay)) return 'cement factory';
  if (/copper|metal|steel|alumin|iron|coal|mineral|mining/.test(hay)) return 'steel coils';
  if (/machinery|equipment|industrial|plant|motor|pump|warehouse|logistics/.test(hay)) return 'industrial warehouse';
  if (/textile|cotton|fabric|apparel|garment/.test(hay)) return 'textile fabric';
  return 'cargo ship';
}

export function generateSuggestedQueriesTs(raw: string, category = ''): string[] {
  const hay = `${category} ${raw}`.toLowerCase();
  let candidates: string[] = [];
  if (/leather|belt/.test(hay)) {
    candidates = ['leather belt', 'leather', 'brown leather', 'apparel'];
  } else if (/crude\s*oil|\bcrude\b/.test(hay)) {
    candidates = ['crude oil', 'oil refinery', 'oil tanker', 'cargo ship'];
  } else if (/en\s?590|diesel|gasoil|ulsd/.test(hay)) {
    candidates = ['diesel fuel', 'oil drum', 'fuel tanker', 'oil refinery'];
  } else if (/jet\s?a1|jet\s?fuel|aviation|jp54/.test(hay)) {
    candidates = ['jet fuel', 'aircraft refueling', 'fuel tanker', 'oil refinery'];
  } else if (/dermal|hyaluronic|filler|syringe|aesthetic/.test(hay)) {
    candidates = ['dermal filler', 'medical syringe', 'skincare clinic', 'glass vial'];
  } else if (/urea|fertiliz|dap|npk/.test(hay)) {
    candidates = ['urea fertilizer', 'white granules', 'grain sack', 'cargo ship'];
  } else if (/icumsa|sugar/.test(hay)) {
    candidates = ['white sugar', 'sugar sacks', 'sugar mill', 'grain warehouse'];
  } else if (/prawn|shrimp|seafood|fish/.test(hay)) {
    candidates = ['frozen shrimp', 'fresh prawns', 'seafood crate', 'fishing port'];
  } else if (/basmati|rice/.test(hay)) {
    candidates = ['basmati rice', 'rice sacks', 'white rice', 'grain silo'];
  } else if (/coffee|arabica|robusta/.test(hay)) {
    candidates = ['coffee beans', 'roasted coffee', 'coffee sack', 'espresso'];
  } else if (/olive\s?oil|evoo/.test(hay)) {
    candidates = ['olive oil', 'glass bottle', 'olives', 'oil mill'];
  } else if (/cement|clinker|portland/.test(hay)) {
    candidates = ['portland cement', 'cement bags', 'concrete plant', 'industrial warehouse'];
  } else if (/copper|metal|steel|alumin/.test(hay)) {
    candidates = ['copper wire', 'steel coils', 'metal ingots', 'scrap metal'];
  } else if (/coal|anthracite|petcoke/.test(hay)) {
    candidates = ['bulk coal', 'coal pile', 'cargo vessel', 'mining'];
  } else {
    const broad = broadTwoWordQueryTs(raw);
    const catKw = categoryKeywordQueryTs(raw, category);
    const tokens = cleanCoreTokensTs(raw);
    if (broad) candidates.push(broad);
    if (tokens[0]) candidates.push(tokens[0]);
    if (tokens[1] && tokens[2]) candidates.push(`${tokens[1]} ${tokens[2]}`);
    candidates.push(catKw, 'industrial warehouse', 'cargo ship');
  }
  const seen = new Set<string>();
  const out: string[] = [];
  for (const c of candidates) {
    const norm = c.trim().toLowerCase().replace(/\s+/g, ' ');
    if (!norm || seen.has(norm)) continue;
    seen.add(norm);
    out.push(norm);
    if (out.length >= 4) break;
  }
  return out;
}

function stripHtmlTags(raw: string): string {
  return String(raw || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

async function fetchWikimediaBrowserQuery(q: string, page: number, perPage: number): Promise<ExternalStockPhoto[]> {
  const offset = Math.max(0, (page - 1) * perPage);
  const url =
    'https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*' +
    '&generator=search&gsrnamespace=6' +
    `&gsrsearch=${encodeURIComponent(`${q} filetype:bitmap`)}` +
    '&gsrlimit=24' +
    `&gsroffset=${offset}` +
    '&prop=imageinfo&iiprop=url|size|mime|extmetadata&iiurlwidth=800';
  const res = await fetch(url, { method: 'GET' });
  const data = await safeParseJson(res);
  if (!res.ok || !data) return [];
  const rawPages = data?.query?.pages;
  if (!rawPages || typeof rawPages !== 'object') return [];
  const pages = Object.values(rawPages) as Array<Record<string, any>>;
  pages.sort((a, b) => Number(a?.index ?? 9999) - Number(b?.index ?? 9999));

  const out: ExternalStockPhoto[] = [];
  for (const pg of pages) {
    const ii = Array.isArray(pg?.imageinfo) ? pg.imageinfo[0] : null;
    if (!ii) continue;
    const mime = String(ii.mime || '').toLowerCase();
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(mime)) continue;
    const w = Number(ii.width || 0);
    const h = Number(ii.height || 0);
    if (w < 400 || h < 260) continue;
    const ar = w / h;
    if (ar < 0.5 || ar > 2.2) continue;
    const title = String(pg.title || '');
    const cleanTitle = title.replace(/^File:/i, '');
    if (/\b(logo|wordmark|coat of arms|flag of|map of|diagram|chart|infographic|icon|signature|stamp|seal|emblem|banner|screenshot|theguardian)\b/i.test(cleanTitle)) {
      continue;
    }
    const dlUrl = String(ii.url || '');
    const thumbUrl = String(ii.thumburl || dlUrl);
    if (!dlUrl || /\.(svg|pdf|gif|tif|tiff)(?:$|\?)/i.test(dlUrl)) continue;
    const extMeta = ii.extmetadata || {};
    const author = stripHtmlTags(extMeta?.Artist?.value || 'Wikimedia Commons').slice(0, 100);
    const license = stripHtmlTags(extMeta?.LicenseShortName?.value || 'CC / Public Domain');
    out.push({
      id: `wm_${pg.pageid || Math.random().toString(36).slice(2, 10)}`,
      provider: 'wikimedia',
      title: cleanTitle.replace(/\.[a-z0-9]+$/i, '').replace(/_/g, ' ').slice(0, 120),
      thumbUrl,
      downloadUrl: dlUrl,
      pageUrl: String(ii.descriptionurl || ''),
      width: w,
      height: h,
      author,
      licenseNote: `${license} — ${author}`.slice(0, 200),
    });
  }
  return out;
}

async function runBrowserWikimediaCascade(params: {
  query: string;
  category?: string;
  page: number;
  perPage: number;
}): Promise<ExternalSearchResponse> {
  const cleanCore = cleanCoreQueryTs(params.query);
  const broad2 = broadTwoWordQueryTs(params.query);
  const catKw = categoryKeywordQueryTs(params.query, params.category || '');
  const suggested = generateSuggestedQueriesTs(params.query, params.category || '');

  const attempts: Array<[number, string]> = [
    [0, params.query],
    [1, cleanCore],
    [2, broad2],
    [3, catKw],
  ];

  const collected: ExternalStockPhoto[] = [];
  const seenUrls = new Set<string>();
  const tried = new Set<string>();
  let effectiveQuery = params.query;
  let fallbackStep = 0;

  for (const [step, candidate] of attempts) {
    const norm = candidate.trim().toLowerCase();
    if (!norm || tried.has(norm)) continue;
    tried.add(norm);
    try {
      const batch = await fetchWikimediaBrowserQuery(candidate.trim(), params.page, params.perPage);
      const before = collected.length;
      for (const item of batch) {
        const key = item.downloadUrl.toLowerCase();
        if (seenUrls.has(key)) continue;
        seenUrls.add(key);
        collected.push(item);
      }
      if (before < 4 && collected.length > before) {
        effectiveQuery = candidate.trim();
        fallbackStep = step;
      }
      if (collected.length >= 4) break;
    } catch {
      // Try next fallback step cleanly
    }
  }

  return {
    success: true,
    status: collected.length > 0 ? 'ok' : 'empty',
    message:
      collected.length > 0
        ? ''
        : `No matching high-resolution photographs found for "${params.query}". Click a suggested chip below, Commodity Media Vault, or Direct Upload.`,
    results: collected.slice(0, params.perPage),
    totalFound: collected.length,
    providers: collected.length > 0 ? ['wikimedia'] : [],
    pixabayEnabled: false,
    effective_query: effectiveQuery,
    fallback_step: fallbackStep,
    suggested_queries: suggested,
    page: params.page,
    hasMore: collected.length >= Math.max(4, Math.floor(params.perPage * 0.6)),
    cached: false,
  };
}

export async function searchExternalStockPhotos(params: {
  query: string;
  category?: string;
  page?: number;
  perPage?: number;
  provider?: 'auto' | 'pixabay' | 'wikimedia';
  bypassCache?: boolean;
  excludeAssigned?: boolean;
}): Promise<ExternalSearchResponse> {
  const query = String(params.query || '').trim();
  const category = String(params.category || '').trim();
  const page = Math.max(1, Number(params.page || 1));
  const perPage = Math.max(6, Math.min(24, Number(params.perPage || 16)));
  const suggestedFallback = generateSuggestedQueriesTs(query, category);

  if (!query) {
    return {
      success: false,
      status: 'empty',
      message: 'Enter a search keyword (e.g. diesel fuel, leather belt, medical syringe).',
      results: [],
      totalFound: 0,
      providers: [],
      pixabayEnabled: false,
      effective_query: '',
      fallback_step: 0,
      suggested_queries: suggestedFallback,
      page: 1,
      hasMore: false,
    };
  }

  try {
    const phpRes = await apiPost<ExternalSearchResponse>('media_stock_search', {
      query,
      category,
      page,
      perPage,
      provider: params.provider || 'auto',
      bypass_cache: Boolean(params.bypassCache),
      excludeAssigned: params.excludeAssigned !== false,
    });
    if (phpRes && Array.isArray(phpRes.results) && phpRes.results.length > 0) {
      return {
        ...phpRes,
        suggested_queries:
          Array.isArray(phpRes.suggested_queries) && phpRes.suggested_queries.length > 0
            ? phpRes.suggested_queries
            : suggestedFallback,
      };
    }
  } catch {
    // AI Studio Preview / non-JSON / blocked PHP outbound -> fall through cleanly to browser Wikimedia
  }

  if (params.provider === 'pixabay') {
    return {
      success: false,
      status: 'empty',
      message: `No matching photographs found for "${query}".`,
      results: [],
      totalFound: 0,
      providers: [],
      pixabayEnabled: false,
      effective_query: query,
      fallback_step: 0,
      suggested_queries: suggestedFallback,
      page,
      hasMore: false,
    };
  }

  return runBrowserWikimediaCascade({ query, category, page, perPage });
}

export function fetchVaultAssets(params?: {
  commodityTag?: string;
  status?: 'approved' | 'quarantined' | 'rejected' | 'all';
}): Promise<{
  success: boolean;
  tags: string[];
  tagCounts: Record<string, number>;
  assets: VaultAsset[];
}> {
  return apiGet('media_vault_list', {
    commodityTag: params?.commodityTag || '',
    status: params?.status || 'approved',
  });
}

export async function uploadVaultFile(file: File, commodityTag: string): Promise<{
  success: boolean;
  asset: { assetId: number; filePath: string; width: number; height: number; sha256: string };
}> {
  const form = new FormData();
  form.append('file', file);
  form.append('commodityTag', commodityTag);
  const res = await fetch(buildApiUrl('media_vault_upload'), {
    method: 'POST',
    headers: apiHeaders(false),
    cache: 'no-store',
    body: form,
  });
  const data = await safeParseJson(res);
  if (!res.ok || !data) {
    throw new Error(String(data?.message || data?.error || `Upload failed (HTTP ${res.status})`));
  }
  broadcastMediaSync({ type: 'vault_changed' });
  return data as {
    success: boolean;
    asset: { assetId: number; filePath: string; width: number; height: number; sha256: string };
  };
}

export async function uploadDirectImage(params: {
  file: File;
  commodityTag: string;
  entityType?: 'product' | 'rfq';
  entityId?: number;
  table?: string;
  forceUnlock?: boolean;
  source?: 'pixabay' | 'wikimedia' | 'vault' | 'upload';
  sourceUrl?: string;
  licenseNote?: string;
  author?: string;
}): Promise<{
  success: boolean;
  asset: { assetId: number; filePath: string; sha256: string; width: number; height: number };
  assigned?: { ok: boolean; filePath: string };
}> {
  const form = new FormData();
  form.append('file', params.file);
  form.append('commodityTag', params.commodityTag);
  if (params.entityType) form.append('entityType', params.entityType);
  if (params.entityId) form.append('entityId', String(params.entityId));
  if (params.table) form.append('table', params.table);
  if (params.forceUnlock) form.append('forceUnlock', '1');
  if (params.source) form.append('source', params.source);
  if (params.sourceUrl) form.append('sourceUrl', params.sourceUrl);
  if (params.licenseNote) form.append('licenseNote', params.licenseNote);
  if (params.author) form.append('author', params.author);
  const res = await fetch(buildApiUrl('media_upload_direct'), {
    method: 'POST',
    headers: apiHeaders(false),
    cache: 'no-store',
    body: form,
  });
  const data = await safeParseJson(res);
  if (!res.ok || !data) {
    throw new Error(String(data?.message || data?.error || `Upload failed (HTTP ${res.status})`));
  }
  const rawPath = String(data?.assigned?.filePath || data?.asset?.filePath || '');
  const bustedPath = withCacheBust(rawPath);
  broadcastMediaSync({
    type: 'media_updated',
    entityType: params.entityType,
    entityId: params.entityId,
    filePath: bustedPath,
  });
  return {
    success: Boolean(data.success),
    asset: {
      ...data.asset,
      filePath: withCacheBust(String(data?.asset?.filePath || '')),
    },
    assigned: data.assigned
      ? {
          ...data.assigned,
          filePath: withCacheBust(String(data.assigned.filePath || '')),
        }
      : undefined,
  };
}

export async function importImageFromUrl(params: {
  url: string;
  commodityTag: string;
  source?: 'pixabay' | 'wikimedia' | 'vault' | 'upload';
  licenseNote?: string;
  author?: string;
  entityType?: 'product' | 'rfq';
  entityId?: number;
  table?: string;
  forceUnlock?: boolean;
  lock?: boolean;
}): Promise<{
  success: boolean;
  asset: { assetId: number; filePath: string; sha256: string; width: number; height: number };
  assigned?: { ok: boolean; filePath: string };
}> {
  const res = await apiPost<{
    success: boolean;
    asset: { assetId: number; filePath: string; sha256: string; width: number; height: number };
    assigned?: { ok: boolean; filePath: string };
  }>('media_import_url', {
    ...params,
    lock: params.lock !== false,
  });
  const bustedAssetPath = withCacheBust(res?.asset?.filePath || '');
  const bustedAssignedPath = res?.assigned?.filePath ? withCacheBust(res.assigned.filePath) : undefined;
  broadcastMediaSync({
    type: 'media_updated',
    entityType: params.entityType,
    entityId: params.entityId,
    filePath: bustedAssignedPath || bustedAssetPath,
  });
  return {
    ...res,
    asset: { ...res.asset, filePath: bustedAssetPath },
    assigned: res.assigned ? { ...res.assigned, filePath: bustedAssignedPath || bustedAssetPath } : undefined,
  };
}

export async function assignMediaAsset(params: {
  entityType: 'product' | 'rfq';
  entityId: number;
  table?: string;
  assetId?: number;
  sourceUrl?: string;
  source?: 'pixabay' | 'wikimedia' | 'vault' | 'upload';
  licenseNote?: string;
  author?: string;
  commodityTag?: string;
  forceUnlock?: boolean;
  lock?: boolean;
}): Promise<{
  ok: boolean;
  filePath: string;
  assetId: number;
  imageLocked: boolean;
}> {
  const action = params.forceUnlock ? 'media_unlock_and_replace' : 'media_assign_image';
  const res = await apiPost<{
    ok: boolean;
    filePath: string;
    assetId: number;
    imageLocked: boolean;
  }>(action, params);
  const busted = withCacheBust(res.filePath);
  broadcastMediaSync({
    type: 'media_updated',
    entityType: params.entityType,
    entityId: params.entityId,
    filePath: busted,
  });
  return { ...res, filePath: busted };
}

export async function saveExternalStockPhoto(params: {
  photo: ExternalStockPhoto;
  commodityTag: string;
  entityType?: 'product' | 'rfq';
  entityId?: number;
  table?: string;
  forceUnlock?: boolean;
}): Promise<{ filePath: string; assetId: number }> {
  const { photo, commodityTag, entityType, entityId = 0, table, forceUnlock = false } = params;
  try {
    if (entityId > 0 && entityType) {
      const res = await assignMediaAsset({
        entityType,
        entityId,
        table,
        sourceUrl: photo.downloadUrl,
        source: photo.provider,
        licenseNote: photo.licenseNote,
        author: photo.author,
        commodityTag,
        forceUnlock,
        lock: true,
      });
      return { filePath: res.filePath, assetId: res.assetId };
    }
    const res = await importImageFromUrl({
      url: photo.downloadUrl,
      commodityTag,
      source: photo.provider,
      licenseNote: photo.licenseNote,
      author: photo.author,
      lock: true,
    });
    return { filePath: res.asset.filePath, assetId: res.asset.assetId };
  } catch (err: any) {
    const msg = String(err?.message || '');
    // Preserve explicit lock or quarantine rejections without silently overriding
    if (/locked|quarantin/i.test(msg)) {
      throw err;
    }
    // Browser-Blob fallback when PHP server fails outbound download from Wikimedia/CDN
    const candidateUrls = Array.from(
      new Set([photo.thumbUrl, photo.downloadUrl].filter((u) => Boolean(u && /^https?:\/\//i.test(u))))
    );
    let lastErr: unknown = err;
    for (const remoteUrl of candidateUrls) {
      try {
        const dlRes = await fetch(remoteUrl, { method: 'GET', referrerPolicy: 'no-referrer' });
        if (!dlRes.ok) {
          throw new Error(`Browser fetch HTTP ${dlRes.status}`);
        }
        const blob = await dlRes.blob();
        const mime = blob.type && /^image\/(jpeg|png|webp)$/i.test(blob.type) ? blob.type : 'image/jpeg';
        const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
        const file = new File([blob], `stock-photo.${ext}`, { type: mime });
        const uploaded = await uploadDirectImage({
          file,
          commodityTag,
          entityType: entityId > 0 ? entityType : undefined,
          entityId: entityId > 0 ? entityId : undefined,
          table,
          forceUnlock,
          source: photo.provider,
          sourceUrl: photo.downloadUrl,
          licenseNote: photo.licenseNote,
          author: photo.author,
        });
        const finalPath = uploaded.assigned?.filePath || uploaded.asset.filePath;
        return { filePath: withCacheBust(finalPath), assetId: uploaded.asset.assetId };
      } catch (blobErr) {
        lastErr = blobErr;
      }
    }
    throw lastErr instanceof Error ? lastErr : new Error('Could not download and save this photograph.');
  }
}

export async function autoAssignVaultPhotos(commodityTag?: string): Promise<{
  ok: boolean;
  assigned: number;
  skippedLocked: number;
  outOfVault: number;
  message: string;
}> {
  const res = await apiPost<{
    ok: boolean;
    assigned: number;
    skippedLocked: number;
    outOfVault: number;
    message: string;
  }>('media_vault_auto_assign', { commodityTag: commodityTag || '' });
  broadcastMediaSync({ type: 'media_deduped' });
  return res;
}

export async function quarantineMediaAsset(params: {
  assetId?: number;
  url?: string;
  sha256?: string;
  dhash?: string;
  reason?: string;
}): Promise<{
  ok: boolean;
  assetId: number;
  replacedWithVault: number;
  clearedToFallback: number;
}> {
  const res = await apiPost<{
    ok: boolean;
    assetId: number;
    replacedWithVault: number;
    clearedToFallback: number;
  }>('media_quarantine_asset', params);
  broadcastMediaSync({ type: 'media_quarantined' });
  return res;
}
