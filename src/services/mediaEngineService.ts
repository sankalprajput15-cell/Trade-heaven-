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
    const raw =
      localStorage.getItem('th_verified_otp_session_v5_strict_admin') ||
      localStorage.getItem('authToken') ||
      localStorage.getItem('token') ||
      '';
    if (!raw) return '';
    if (raw.startsWith('{')) {
      const parsed = JSON.parse(raw);
      return String(parsed?.token || parsed?.jwt || parsed?.accessToken || '');
    }
    return raw;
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

async function apiGet<T>(action: string, params?: Record<string, string | number | boolean | undefined>): Promise<T> {
  const res = await fetch(buildApiUrl(action, params), {
    method: 'GET',
    headers: apiHeaders(false),
    cache: 'no-store',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.message || data?.error || `Media API HTTP ${res.status}`);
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
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.message || data?.error || `Media API HTTP ${res.status}`);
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

export function fetchMediaCatalogSnapshot(): Promise<MediaCatalogSnapshot> {
  return apiGet<MediaCatalogSnapshot>('media_catalog_snapshot');
}

export function fetchMediaHealthAudit(checkRemote = false): Promise<MediaHealthAuditResponse> {
  return apiGet<MediaHealthAuditResponse>('media_health_audit', { checkRemote: checkRemote ? 1 : 0 });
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

export function searchExternalStockPhotos(params: {
  query: string;
  category?: string;
  page?: number;
  perPage?: number;
  provider?: 'auto' | 'pixabay' | 'wikimedia';
  bypassCache?: boolean;
  excludeAssigned?: boolean;
}): Promise<ExternalSearchResponse> {
  return apiPost<ExternalSearchResponse>('media_stock_search', {
    query: params.query,
    category: params.category || '',
    page: params.page || 1,
    perPage: params.perPage || 16,
    provider: params.provider || 'auto',
    bypass_cache: Boolean(params.bypassCache),
    excludeAssigned: params.excludeAssigned !== false,
  });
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
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.message || data?.error || `Upload failed (HTTP ${res.status})`);
  }
  broadcastMediaSync({ type: 'vault_changed' });
  return data;
}

export async function uploadDirectImage(params: {
  file: File;
  commodityTag: string;
  entityType?: 'product' | 'rfq';
  entityId?: number;
  table?: string;
  forceUnlock?: boolean;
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
  const res = await fetch(buildApiUrl('media_upload_direct'), {
    method: 'POST',
    headers: apiHeaders(false),
    cache: 'no-store',
    body: form,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.message || data?.error || `Upload failed (HTTP ${res.status})`);
  }
  broadcastMediaSync({
    type: 'media_updated',
    entityType: params.entityType,
    entityId: params.entityId,
    filePath: data?.asset?.filePath,
  });
  return data;
}

export async function importImageFromUrl(params: {
  url: string;
  commodityTag: string;
  source?: 'pixabay' | 'wikimedia' | 'vault' | 'upload';
  licenseNote?: string;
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
  broadcastMediaSync({
    type: 'media_updated',
    entityType: params.entityType,
    entityId: params.entityId,
    filePath: res?.asset?.filePath,
  });
  return res;
}

export async function assignMediaAsset(params: {
  entityType: 'product' | 'rfq';
  entityId: number;
  table?: string;
  assetId?: number;
  sourceUrl?: string;
  source?: 'pixabay' | 'wikimedia' | 'vault' | 'upload';
  licenseNote?: string;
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
  broadcastMediaSync({
    type: 'media_updated',
    entityType: params.entityType,
    entityId: params.entityId,
    filePath: res.filePath,
  });
  return res;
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
