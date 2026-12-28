import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  X,
  Search,
  Check,
  Loader2,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  ImageIcon,
  AlertCircle,
  Upload,
  Link2,
  ShieldBan,
  FolderOpen,
  Sparkles,
  Lock,
} from 'lucide-react';
import {
  UnifiedSiteImageTargetType,
  applyPickedVisualCandidate,
  replaceSiteImage,
} from '../../services/siteImageControlService';
import { productImageManagerService, PRODUCT_IMAGE_SAVED_EVENT } from '../../services/productImageManagerService';
import {
  TH_MEDIA_COMMODITY_TAGS,
  ExternalStockPhoto,
  VaultAsset,
  searchExternalStockPhotos,
  fetchVaultAssets,
  uploadVaultFile,
  uploadDirectImage,
  importImageFromUrl,
  assignMediaAsset,
  saveExternalStockPhoto,
  autoAssignVaultPhotos,
  quarantineMediaAsset,
  withCacheBust,
  broadcastMediaSync,
} from '../../services/mediaEngineService';
import {
  ReverseImageCheckLinks,
  InAppReverseImagePickPayload,
} from '../common/ReverseImageCheckLinks';

export interface VisualPhotoPickerTarget {
  id: string;
  type: UnifiedSiteImageTargetType;
  title: string;
  category: string;
  currentUrl?: string;
  fieldPath?: string;
  siteLocationLabel?: string;
  imageLocked?: boolean;
  table?: string;
}

interface VisualPhotoPickerModalProps {
  target: VisualPhotoPickerTarget;
  onClose: () => void;
  onApplied: (result: {
    id: string;
    newUrl: string;
    deletedOldUrls: string[];
    updatedAt: string;
  }) => void;
}

type PickerTab = 'stock' | 'vault' | 'upload';

/**
 * Only returns a numeric MySQL ID for genuine DB-backed product/RFQ IDs
 * (e.g. "123", "prod-db-123", "rfq-db-45", "rfq-45").
 * Slug IDs such as "prod-middle-fox-jeta1" MUST return 0 so they never collide
 * with MySQL row #1 and instead save via site-images / override stores.
 */
export function parseNumericEntity(id: string): number {
  const clean = String(id || '').trim();
  const m = clean.match(/^(?:prod-db-|rfq-db-|rfq-|product-|listing-)?(\d+)$/i);
  return m ? parseInt(m[1], 10) : 0;
}

function guessCommodityTag(category?: string, title?: string): string {
  const hay = `${category || ''} ${title || ''}`.toLowerCase();
  if (/en\s?590|diesel|gasoil|ulsd|fuel oil/.test(hay)) return 'EN590 Diesel';
  if (/jet\s?a1|jet\s?a-1|jet\s?fuel|aviation|jp54|kerosene/.test(hay)) return 'Jet Fuel A1';
  if (/urea|fertilizer|dap|npk/.test(hay)) return 'Urea 46%';
  if (/icumsa|sugar/.test(hay)) return 'ICUMSA 45 Sugar';
  if (/seafood|prawn|shrimp|fish|salmon|tuna|lobster|crab/.test(hay)) return 'Frozen Seafood / Prawns';
  if (/basmati|rice/.test(hay)) return 'Basmati Rice';
  if (/coffee|arabica|robusta/.test(hay)) return 'Coffee Beans';
  if (/olive\s?oil|evoo/.test(hay)) return 'Olive Oil';
  if (/cement|clinker|portland/.test(hay)) return 'Portland Cement';
  if (/caustic|naoh|soda ash|chemical|polymer/.test(hay)) return 'Caustic Soda';
  if (/copper|metal|steel|alumin|scrap|zinc|nickel/.test(hay)) return 'Copper / Metals';
  if (/coal|anthracite|petcoke/.test(hay)) return 'Coal';
  return 'General B2B';
}

function notifyGlobalImageUpdate(params: {
  id: string;
  type: UnifiedSiteImageTargetType;
  newUrl: string;
  currentUrl?: string;
  deletedOldUrls?: string[];
  updatedAt?: string;
  sourceUrl?: string;
  updatedBy?: string;
}): string {
  const cleanUrl = String(params.newUrl || '').trim();
  const baseStoreUrl = cleanUrl.startsWith('/assets/uploads/') || cleanUrl.startsWith('/uploads/')
    ? cleanUrl.split('?')[0]
    : cleanUrl;
  const nowIso = params.updatedAt || new Date().toISOString();
  const deletedOldUrls = Array.isArray(params.deletedOldUrls) ? params.deletedOldUrls : [];

  try {
    productImageManagerService.applyServerOverrideSnapshot([
      {
        id: params.id,
        url: baseStoreUrl,
        previousUrl: params.currentUrl,
        updatedAt: nowIso,
        updatedBy: params.updatedBy || 'admin-visual-picker',
        locked: true,
        serverVerified: true,
        deletedOldUrls,
        replacedOldUrls: params.currentUrl ? [params.currentUrl] : undefined,
        sourceUrl: params.sourceUrl,
      },
    ]);
  } catch {
    // non-fatal
  }

  const bustedUrl = withCacheBust(baseStoreUrl);
  const entityType: 'product' | 'rfq' = params.type === 'RFQ' ? 'rfq' : 'product';
  const entityId = parseNumericEntity(params.id);
  broadcastMediaSync({
    type: 'media_updated',
    entityType,
    entityId: entityId > 0 ? entityId : undefined,
    filePath: bustedUrl,
  });

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('tradeheaven_product_images_updated', {
        detail: { id: params.id, url: bustedUrl },
      })
    );
    window.dispatchEvent(new Event('tradeheaven_products_updated'));
    window.dispatchEvent(new Event(PRODUCT_IMAGE_SAVED_EVENT));
    window.dispatchEvent(new Event('tradeheaven:image-saved-to-storage'));
  }

  return bustedUrl;
}

export const VisualPhotoPickerModal: React.FC<VisualPhotoPickerModalProps> = ({
  target,
  onClose,
  onApplied,
}) => {
  const initialTag = guessCommodityTag(target.category, target.title);
  const [activeTab, setActiveTab] = useState<PickerTab>('stock');
  const [forceUnlock, setForceUnlock] = useState<boolean>(Boolean(target.imageLocked));

  // Tab 1: External Stock Search
  const [queryInput, setQueryInput] = useState<string>(target.title || target.category || '');
  const [activeQuery, setActiveQuery] = useState<string>(target.title || target.category || '');
  const [page, setPage] = useState<number>(1);
  const [stockResults, setStockResults] = useState<ExternalStockPhoto[]>([]);
  const [providers, setProviders] = useState<string[]>([]);
  const [pixabayEnabled, setPixabayEnabled] = useState<boolean>(false);
  const [hasMore, setHasMore] = useState<boolean>(false);
  const [stockLoading, setStockLoading] = useState<boolean>(true);
  const [stockStatusMsg, setStockStatusMsg] = useState<string | null>(null);
  const [effectiveQuery, setEffectiveQuery] = useState<string>('');
  const [fallbackStep, setFallbackStep] = useState<number>(0);
  const [suggestedQueries, setSuggestedQueries] = useState<string[]>([]);
  const [hiddenUrls, setHiddenUrls] = useState<Record<string, boolean>>({});

  // Tab 2: Commodity Media Vault
  const [vaultTag, setVaultTag] = useState<string>(initialTag);
  const [vaultAssets, setVaultAssets] = useState<VaultAsset[]>([]);
  const [vaultTagCounts, setVaultTagCounts] = useState<Record<string, number>>({});
  const [vaultLoading, setVaultLoading] = useState<boolean>(false);
  const [vaultUploading, setVaultUploading] = useState<boolean>(false);

  // Tab 3: Direct Upload / URL
  const [uploadTag, setUploadTag] = useState<string>(initialTag);
  const [pastedUrl, setPastedUrl] = useState<string>('');
  const [dragActive, setDragActive] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const vaultFileInputRef = useRef<HTMLInputElement | null>(null);

  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ kind: 'error' | 'ok'; text: string } | null>(null);

  const entityType: 'product' | 'rfq' = target.type === 'RFQ' ? 'rfq' : 'product';
  const entityId = parseNumericEntity(target.id);
  const canUseMysqlMediaEngine =
    entityId > 0 && (target.type === 'PRODUCT' || target.type === 'RFQ');

  const runStockSearch = useCallback(
    async (opts: { query?: string; page: number; bypassCache?: boolean }) => {
      const q = (opts.query ?? activeQuery ?? target.title).trim();
      if (!q) return;
      setStockLoading(true);
      setStockStatusMsg(null);
      setHiddenUrls({});
      try {
        const res = await searchExternalStockPhotos({
          query: q,
          category: target.category,
          page: opts.page,
          perPage: 16,
          bypassCache: opts.bypassCache,
          excludeAssigned: true,
        });
        setStockResults(res.results || []);
        setProviders(res.providers || []);
        setPixabayEnabled(Boolean(res.pixabayEnabled));
        setEffectiveQuery(res.effective_query || q);
        setFallbackStep(Number(res.fallback_step || 0));
        setSuggestedQueries(Array.isArray(res.suggested_queries) ? res.suggested_queries : []);
        setHasMore(Boolean(res.hasMore));
        setPage(res.page || opts.page);
        setActiveQuery(q);
        if (res.status === 'provider_error' || res.status === 'empty') {
          setStockStatusMsg(
            res.message ||
              `No matching high-resolution photographs found for "${q}". Click a suggested chip below, Commodity Media Vault, or Direct Upload.`
          );
        }
      } catch (err: any) {
        setStockResults([]);
        setHasMore(false);
        setStockStatusMsg(
          err?.message || 'External photo search failed. Switch to Commodity Media Vault or Direct Upload.'
        );
      } finally {
        setStockLoading(false);
      }
    },
    [activeQuery, target.title, target.category]
  );

  const loadVault = useCallback(async (tag: string) => {
    setVaultLoading(true);
    try {
      const res = await fetchVaultAssets({ commodityTag: tag === 'ALL' ? '' : tag, status: 'approved' });
      setVaultAssets(res.assets || []);
      setVaultTagCounts(res.tagCounts || {});
    } catch (err: any) {
      setNotice({ kind: 'error', text: err?.message || 'Failed to load Commodity Media Vault.' });
    } finally {
      setVaultLoading(false);
    }
  }, []);

  useEffect(() => {
    const initialQuery = (target.title || target.category || '').trim();
    const nextTag = guessCommodityTag(target.category, target.title);
    setQueryInput(initialQuery);
    setActiveQuery(initialQuery);
    setPage(1);
    setForceUnlock(Boolean(target.imageLocked));
    setVaultTag(nextTag);
    setUploadTag(nextTag);
    setNotice(null);
    void runStockSearch({ query: initialQuery, page: 1 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target.id]);

  useEffect(() => {
    if (activeTab === 'vault') {
      void loadVault(vaultTag);
    }
  }, [activeTab, vaultTag, loadVault]);

  const finishApplied = (
    newUrl: string,
    extra?: { deletedOldUrls?: string[]; updatedAt?: string; sourceUrl?: string }
  ) => {
    const updatedAt = extra?.updatedAt || new Date().toISOString();
    const deletedOldUrls = extra?.deletedOldUrls || [];
    const busted = notifyGlobalImageUpdate({
      id: target.id,
      type: target.type,
      newUrl,
      currentUrl: target.currentUrl,
      deletedOldUrls,
      updatedAt,
      sourceUrl: extra?.sourceUrl,
      updatedBy: 'admin-visual-picker',
    });
    onApplied({
      id: target.id,
      newUrl: busted,
      deletedOldUrls,
      updatedAt,
    });
    onClose();
  };

  const handleApplyExternal = async (photo: ExternalStockPhoto) => {
    if (busyKey) return;
    setBusyKey(photo.id);
    setNotice(null);
    try {
      // 1. For genuine numeric MySQL product/RFQ IDs, try the unified PHP media-engine first
      if (canUseMysqlMediaEngine) {
        try {
          const saved = await saveExternalStockPhoto({
            photo,
            commodityTag: initialTag,
            entityType,
            entityId,
            table: target.table,
            forceUnlock,
          });
          finishApplied(saved.filePath, {
            deletedOldUrls: target.currentUrl ? [target.currentUrl] : [],
            sourceUrl: photo.downloadUrl,
          });
          return;
        } catch (mysqlErr: any) {
          const msg = String(mysqlErr?.message || '');
          if (/locked|quarantin/i.test(msg)) {
            throw mysqlErr;
          }
          // Fall through cleanly to universal Node/PHP site-images pipeline
        }
      }

      // 2. Universal save pipeline: works on AI Studio Preview (Node serverApp.ts),
      //    slug IDs like "prod-middle-fox-jeta1", categories, hero slides, site assets,
      //    and BigRock api.php?action=site_images_replace.
      const candidateUrls = Array.from(
        new Set([photo.downloadUrl, photo.thumbUrl].filter(u => Boolean(u && /^https?:\/\//i.test(u))))
      );
      let lastErr: unknown = null;
      for (const candidateUrl of candidateUrls) {
        try {
          const applied = await applyPickedVisualCandidate({
            id: target.id,
            type: target.type,
            title: target.title,
            category: target.category,
            candidateUrl,
            currentUrl: target.currentUrl,
            fieldPath: target.fieldPath,
          });
          if (applied?.success && applied.newUrl) {
            finishApplied(applied.newUrl, {
              deletedOldUrls: applied.deletedOldUrls,
              updatedAt: applied.updatedAt,
              sourceUrl: candidateUrl,
            });
            return;
          }
        } catch (applyErr) {
          lastErr = applyErr;
        }
      }

      // 3. On live tradeheaven.net, NEVER silently fake-save to localStorage-only when PHP/MySQL fails
      const isLiveTradeHeavenHost =
        typeof window !== 'undefined' && /(?:^|\.)tradeheaven\.net$/i.test(window.location.hostname || '');
      if (isLiveTradeHeavenHost && lastErr) {
        const errDetail = lastErr instanceof Error ? lastErr.message : String(lastErr);
        throw new Error(`Server save failed — changes NOT published to visitors (${errDetail})`);
      }

      // Preview / fallback path
      const fallbackUrl = photo.thumbUrl || photo.downloadUrl;
      const replaced = await replaceSiteImage({
        targetId: target.id,
        targetType: target.type,
        fieldPath: target.fieldPath,
        title: target.title,
        category: target.category,
        oldImageUrl: target.currentUrl,
        imageUrl: fallbackUrl,
      });
      if (replaced?.success && replaced.newUrl) {
        finishApplied(replaced.newUrl, {
          deletedOldUrls: replaced.deletedOldUrls,
          updatedAt: replaced.updatedAt,
          sourceUrl: fallbackUrl,
        });
        return;
      }
      throw lastErr instanceof Error
        ? new Error(`Server save failed — changes NOT published to visitors (${lastErr.message})`)
        : new Error('Server save failed — changes NOT published to visitors');
    } catch (err: any) {
      setNotice({
        kind: 'error',
        text: err?.message || 'Server save failed — changes NOT published to visitors',
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleApplyVaultAsset = async (asset: VaultAsset) => {
    if (busyKey) return;
    setBusyKey(`vault_${asset.id}`);
    setNotice(null);
    try {
      if (canUseMysqlMediaEngine) {
        try {
          const res = await assignMediaAsset({
            entityType,
            entityId,
            table: target.table,
            assetId: asset.id,
            commodityTag: asset.commodity_tag,
            forceUnlock,
            lock: true,
          });
          finishApplied(res.filePath, { deletedOldUrls: target.currentUrl ? [target.currentUrl] : [] });
          return;
        } catch (mysqlErr: any) {
          const msg = String(mysqlErr?.message || '');
          if (/locked|quarantin/i.test(msg)) throw mysqlErr;
        }
      }
      const replaced = await replaceSiteImage({
        targetId: target.id,
        targetType: target.type,
        fieldPath: target.fieldPath,
        title: target.title,
        category: target.category,
        oldImageUrl: target.currentUrl,
        imageUrl: asset.file_path,
      });
      finishApplied(replaced.newUrl || asset.file_path, {
        deletedOldUrls: replaced.deletedOldUrls,
        updatedAt: replaced.updatedAt,
      });
    } catch (err: any) {
      setNotice({ kind: 'error', text: err?.message || 'Could not assign Vault photo.' });
    } finally {
      setBusyKey(null);
    }
  };

  const handleQuarantine = async (params: { assetId?: number; url?: string; sha256?: string; dhash?: string; key: string }) => {
    if (busyKey) return;
    setBusyKey(params.key);
    setNotice(null);
    try {
      const res = await quarantineMediaAsset({
        assetId: params.assetId,
        url: params.url,
        sha256: params.sha256,
        dhash: params.dhash,
        reason: 'Quarantined from Photo Picker',
      });
      if (params.url) {
        setHiddenUrls(prev => ({ ...prev, [params.url as string]: true }));
      }
      if (params.assetId) {
        setVaultAssets(prev => prev.filter(a => a.id !== params.assetId));
      }
      setNotice({
        kind: 'ok',
        text: `Asset quarantined & permanently blocked (${res.replacedWithVault} card(s) replaced from Vault, ${res.clearedToFallback} switched to branded fallback).`,
      });
    } catch (err: any) {
      setNotice({ kind: 'error', text: err?.message || 'Failed to quarantine asset.' });
    } finally {
      setBusyKey(null);
    }
  };

  const handleVaultMultiUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setVaultUploading(true);
    setNotice(null);
    let okCount = 0;
    let errMsg = '';
    for (const file of Array.from(files)) {
      try {
        await uploadVaultFile(file, vaultTag === 'ALL' ? initialTag : vaultTag);
        okCount++;
      } catch (err: any) {
        errMsg = err?.message || 'Upload error';
      }
    }
    setVaultUploading(false);
    await loadVault(vaultTag);
    setNotice({
      kind: okCount > 0 ? 'ok' : 'error',
      text: okCount > 0 ? `Uploaded ${okCount} approved photo(s) into Commodity Media Vault.${errMsg ? ' Some failed: ' + errMsg : ''}` : errMsg || 'No files uploaded.',
    });
  };

  const handleAutoAssignVault = async () => {
    if (busyKey) return;
    setBusyKey('auto_vault');
    setNotice(null);
    try {
      const res = await autoAssignVaultPhotos(vaultTag === 'ALL' ? '' : vaultTag);
      setNotice({ kind: 'ok', text: res.message });
    } catch (err: any) {
      setNotice({ kind: 'error', text: err?.message || 'Auto-assign failed.' });
    } finally {
      setBusyKey(null);
    }
  };

  const handleDirectFile = async (file: File | null) => {
    if (!file) return;
    setBusyKey('direct_upload');
    setNotice(null);
    try {
      if (canUseMysqlMediaEngine) {
        try {
          const res = await uploadDirectImage({
            file,
            commodityTag: uploadTag,
            entityType,
            entityId,
            table: target.table,
            forceUnlock,
          });
          finishApplied(res.assigned?.filePath || res.asset.filePath, {
            deletedOldUrls: target.currentUrl ? [target.currentUrl] : [],
          });
          return;
        } catch (mysqlErr: any) {
          const msg = String(mysqlErr?.message || '');
          if (/locked|quarantin/i.test(msg)) throw mysqlErr;
          // Fall through to universal Node/PHP site-images upload
        }
      }

      const replaced = await replaceSiteImage({
        targetId: target.id,
        targetType: target.type,
        fieldPath: target.fieldPath,
        title: target.title,
        category: target.category,
        oldImageUrl: target.currentUrl,
        file,
      });
      finishApplied(replaced.newUrl, {
        deletedOldUrls: replaced.deletedOldUrls,
        updatedAt: replaced.updatedAt,
      });
    } catch (err: any) {
      setNotice({ kind: 'error', text: err?.message || 'Upload failed. Only JPEG, PNG, or WebP images are accepted.' });
    } finally {
      setBusyKey(null);
    }
  };

  const handleImportUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    const url = pastedUrl.trim();
    if (!url) return;
    setBusyKey('url_import');
    setNotice(null);
    try {
      if (canUseMysqlMediaEngine) {
        try {
          const res = await importImageFromUrl({
            url,
            commodityTag: uploadTag,
            source: 'upload',
            licenseNote: 'Admin Direct URL Import',
            entityType,
            entityId,
            table: target.table,
            forceUnlock,
            lock: true,
          });
          finishApplied(res.assigned?.filePath || res.asset.filePath, {
            deletedOldUrls: target.currentUrl ? [target.currentUrl] : [],
            sourceUrl: url,
          });
          return;
        } catch (mysqlErr: any) {
          const msg = String(mysqlErr?.message || '');
          if (/locked|quarantin/i.test(msg)) throw mysqlErr;
          // Fall through to universal Node/PHP URL replacement
        }
      }

      const replaced = await replaceSiteImage({
        targetId: target.id,
        targetType: target.type,
        fieldPath: target.fieldPath,
        title: target.title,
        category: target.category,
        oldImageUrl: target.currentUrl,
        imageUrl: url,
      });
      finishApplied(replaced.newUrl, {
        deletedOldUrls: replaced.deletedOldUrls,
        updatedAt: replaced.updatedAt,
        sourceUrl: url,
      });
    } catch (err: any) {
      setNotice({ kind: 'error', text: err?.message || 'Could not import image from that URL.' });
    } finally {
      setBusyKey(null);
    }
  };

  const visibleStock = stockResults.filter(s => !hiddenUrls[s.downloadUrl]);

  return (
    <div
      className="fixed inset-0 z-[100] bg-slate-950/75 flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Visual Photo Picker"
      onClick={e => {
        if (e.target === e.currentTarget && !busyKey) onClose();
      }}
    >
      <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-5 py-3 border-b border-slate-200 bg-slate-50 flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-100 text-blue-900 border border-blue-200 text-[11px] font-bold">
                <ImageIcon className="w-3 h-3" />
                Media Studio Picker
              </span>
              <span className="text-[11px] font-mono text-slate-500">{target.id}</span>
              {target.imageLocked && (
                <label className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 bg-amber-100 border border-amber-200 px-2 py-0.5 rounded cursor-pointer">
                  <input
                    type="checkbox"
                    checked={forceUnlock}
                    onChange={e => setForceUnlock(e.target.checked)}
                    className="rounded border-amber-400"
                  />
                  <Lock className="w-3 h-3" />
                  Unlock &amp; Replace
                </label>
              )}
            </div>
            <h3 className="text-sm sm:text-base font-bold text-slate-900 mt-1 line-clamp-1">{target.title}</h3>
            {target.currentUrl && (
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <span className="text-[10px] text-slate-500">Current photo:</span>
                <ReverseImageCheckLinks
                  url={target.currentUrl}
                  title={target.title}
                  category={target.category}
                  entityId={target.id}
                  onPickImage={async (picked: InAppReverseImagePickPayload) => {
                    await handleApplyExternal({
                      id: `lookup_${Date.now()}`,
                      provider: picked.source === 'wikimedia' ? 'wikimedia' : 'pixabay',
                      title: picked.title,
                      thumbUrl: picked.thumbUrl || picked.url,
                      downloadUrl: picked.url,
                      pageUrl: picked.url,
                      width: picked.width || 800,
                      height: picked.height || 600,
                      author: picked.source,
                      licenseNote: picked.licenseNote || picked.source,
                    });
                  }}
                  compact
                />
              </div>
            )}
          </div>
          <button
            type="button"
            disabled={Boolean(busyKey)}
            onClick={onClose}
            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 cursor-pointer disabled:opacity-40"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Strict 3-Tab Switcher */}
        <div className="px-4 sm:px-5 bg-white border-b border-slate-200 flex items-center gap-2 overflow-x-auto whitespace-nowrap pb-1">
          {[
            { id: 'stock' as PickerTab, label: 'Live Stock Search', sub: pixabayEnabled ? 'Pixabay + Wikimedia' : 'Wikimedia Commons', Icon: Search },
            { id: 'vault' as PickerTab, label: 'Commodity Media Vault', sub: 'Approved Local Pool', Icon: FolderOpen },
            { id: 'upload' as PickerTab, label: 'Direct Upload / URL', sub: 'WebP Content-Addressed', Icon: Upload },
          ].map(t => {
            const Icon = t.Icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setActiveTab(t.id);
                  setNotice(null);
                }}
                className={`shrink-0 px-3.5 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                  active
                    ? 'border-blue-700 text-blue-800 bg-blue-50/40'
                    : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{t.label}</span>
                <span className="hidden sm:inline text-[10px] font-normal text-slate-400">({t.sub})</span>
              </button>
            );
          })}
        </div>

        {/* Status / Notice Banner */}
        {notice && (
          <div
            className={`px-4 sm:px-5 py-2 text-xs flex items-center gap-2 border-b ${
              notice.kind === 'error'
                ? 'bg-red-50 border-red-200 text-red-900'
                : 'bg-emerald-50 border-emerald-200 text-emerald-900'
            }`}
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span className="flex-1">{notice.text}</span>
            <button type="button" onClick={() => setNotice(null)} className="text-[11px] font-bold opacity-70 hover:opacity-100">
              Dismiss
            </button>
          </div>
        )}

        {/* TAB 1: LIVE STOCK SEARCH (External Only — Zero Local Mixing) */}
        {activeTab === 'stock' && (
          <>
            <form
              onSubmit={e => {
                e.preventDefault();
                setPage(1);
                void runStockSearch({ query: queryInput.trim(), page: 1, bypassCache: false });
              }}
              className="px-4 sm:px-5 py-3 border-b border-slate-200 bg-white flex flex-col sm:flex-row gap-2"
            >
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={queryInput}
                  onChange={e => setQueryInput(e.target.value)}
                  placeholder="Search external photographs (e.g. diesel fuel tanker, jet fuel aircraft, basmati rice)..."
                  className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:bg-white focus:border-blue-600"
                />
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="submit"
                  disabled={stockLoading || Boolean(busyKey)}
                  className="px-3.5 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Search className="w-3.5 h-3.5" />
                  Search
                </button>
                <button
                  type="button"
                  disabled={stockLoading || Boolean(busyKey)}
                  onClick={() => {
                    setPage(1);
                    void runStockSearch({ query: activeQuery, page: 1, bypassCache: true });
                  }}
                  className="px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  title="Bypass 24h cache and load fresh external photos"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${stockLoading ? 'animate-spin' : ''}`} />
                  Re-Fetch Fresh
                </button>
              </div>
            </form>

            {(suggestedQueries.length > 0 || (fallbackStep > 0 && effectiveQuery)) && (
              <div className="px-4 sm:px-5 py-2 border-b border-slate-200 bg-slate-50/80 flex flex-wrap items-center gap-1.5">
                {fallbackStep > 0 && effectiveQuery && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 border border-blue-200 text-blue-800 text-[10px] font-semibold mr-1">
                    Showing results for: <strong className="font-bold">&ldquo;{effectiveQuery}&rdquo;</strong>
                  </span>
                )}
                {suggestedQueries.length > 0 && (
                  <>
                    <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">Try:</span>
                    {suggestedQueries.map(chip => {
                      const isCurrent = chip.toLowerCase() === activeQuery.trim().toLowerCase();
                      return (
                        <button
                          key={chip}
                          type="button"
                          disabled={stockLoading || Boolean(busyKey)}
                          onClick={() => {
                            setPage(1);
                            setQueryInput(chip);
                            void runStockSearch({ query: chip, page: 1, bypassCache: false });
                          }}
                          className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border cursor-pointer transition-colors disabled:opacity-50 ${
                            isCurrent
                              ? 'bg-blue-700 border-blue-700 text-white'
                              : 'bg-white border-slate-300 text-slate-700 hover:bg-blue-50 hover:border-blue-400 hover:text-blue-800'
                          }`}
                        >
                          {chip}
                        </button>
                      );
                    })}
                  </>
                )}
              </div>
            )}

            {stockStatusMsg && (
              <div className="px-4 sm:px-5 py-2.5 bg-amber-50 border-b border-amber-200 text-amber-900 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{stockStatusMsg}</span>
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-4 sm:p-5 bg-slate-50">
              {stockLoading ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <div key={i} className="bg-white border border-slate-200 rounded-lg overflow-hidden animate-pulse">
                      <div className="aspect-[4/3] bg-slate-200" />
                      <div className="p-2.5 space-y-1.5">
                        <div className="h-3 bg-slate-200 rounded w-3/4" />
                        <div className="h-7 bg-slate-100 rounded" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : visibleStock.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl py-12 px-6 text-center space-y-3">
                  <ImageIcon className="w-8 h-8 text-slate-300 mx-auto" />
                  <p className="text-sm font-semibold text-slate-700">No external stock photos returned</p>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    Local server images are never mixed into external search results. Refine your search, pick from Commodity Media Vault, or upload directly.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                  {visibleStock.map(photo => (
                    <div key={photo.id} className="bg-white border border-slate-200 hover:border-blue-500 rounded-lg overflow-hidden flex flex-col">
                      <button
                        type="button"
                        disabled={Boolean(busyKey)}
                        onClick={() => void handleApplyExternal(photo)}
                        title="Click directly to save & use this photo"
                        className="relative aspect-[4/3] bg-slate-100 overflow-hidden cursor-pointer group text-left disabled:opacity-60"
                      >
                        <img
                          src={photo.thumbUrl}
                          alt={photo.title.slice(0, 60)}
                          referrerPolicy="no-referrer"
                          loading="lazy"
                          onError={() => setHiddenUrls(prev => ({ ...prev, [photo.downloadUrl]: true }))}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                        />
                        <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-slate-900/80 text-white text-[10px] font-semibold capitalize">
                          {photo.provider}
                        </span>
                        <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-white/90 text-slate-800 text-[10px] font-mono">
                          {photo.width}×{photo.height}
                        </span>
                        {busyKey === photo.id ? (
                          <span className="absolute inset-0 bg-slate-900/65 text-white text-xs font-bold flex items-center justify-center gap-1.5">
                            <Loader2 className="w-4 h-4 animate-spin" />
                            Saving...
                          </span>
                        ) : (
                          <span className="absolute inset-x-0 bottom-0 bg-blue-700/90 text-white text-[10px] font-semibold py-1 text-center opacity-0 group-hover:opacity-100 transition-opacity">
                            Click to Save Photo
                          </span>
                        )}
                      </button>
                      <div className="p-2.5 flex flex-col gap-1.5 flex-1 justify-between">
                        <div>
                          <div className="text-[11px] font-medium text-slate-800 line-clamp-1" title={photo.title}>{photo.title}</div>
                          <div className="text-[10px] text-slate-500 line-clamp-1" title={photo.licenseNote}>{photo.licenseNote}</div>
                        </div>
                        <ReverseImageCheckLinks
                          url={photo.downloadUrl}
                          title={target.title}
                          category={target.category}
                          entityId={target.id}
                          onPickImage={async (picked: InAppReverseImagePickPayload) => {
                            await handleApplyExternal({
                              id: `lookup_${Date.now()}`,
                              provider: picked.source === 'wikimedia' ? 'wikimedia' : 'pixabay',
                              title: picked.title,
                              thumbUrl: picked.thumbUrl || picked.url,
                              downloadUrl: picked.url,
                              pageUrl: picked.url,
                              width: picked.width || 800,
                              height: picked.height || 600,
                              author: picked.source,
                              licenseNote: picked.licenseNote || picked.source,
                            });
                          }}
                          compact
                        />
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            disabled={Boolean(busyKey)}
                            onClick={() => void handleApplyExternal(photo)}
                            className="flex-1 py-1.5 px-2 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                          >
                            {busyKey === photo.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                            {busyKey === photo.id ? 'Saving photo...' : 'Save WebP'}
                          </button>
                          <button
                            type="button"
                            disabled={Boolean(busyKey)}
                            onClick={() => void handleQuarantine({ url: photo.downloadUrl, key: `q_${photo.id}` })}
                            title="Quarantine / Block Asset permanently"
                            className="p-1.5 rounded-md border border-red-200 text-red-700 hover:bg-red-50 cursor-pointer disabled:opacity-50"
                          >
                            <ShieldBan className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="px-4 sm:px-5 py-2.5 border-t border-slate-200 bg-white flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
              <span>
                Click any photo or <strong>Save WebP</strong> · Sources: <strong className="text-slate-900">{providers.length ? providers.join(' + ') : pixabayEnabled ? 'Pixabay + Wikimedia Commons' : 'Wikimedia Commons'}</strong>
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={page <= 1 || stockLoading || Boolean(busyKey)}
                  onClick={() => void runStockSearch({ query: activeQuery, page: Math.max(1, page - 1) })}
                  className="px-2.5 py-1 rounded-md border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" /> Prev
                </button>
                <span className="px-2 font-mono">Page {page}</span>
                <button
                  type="button"
                  disabled={!hasMore || stockLoading || Boolean(busyKey)}
                  onClick={() => void runStockSearch({ query: activeQuery, page: page + 1 })}
                  className="px-2.5 py-1 rounded-md border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
                >
                  Next <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </>
        )}

        {/* TAB 2: COMMODITY MEDIA VAULT */}
        {activeTab === 'vault' && (
          <div className="flex-1 flex flex-col overflow-hidden">
            <div className="px-4 sm:px-5 py-3 border-b border-slate-200 bg-white space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs text-slate-600">
                  Approved local pool organized by commodity tag. Uploaded images are EXIF-stripped and stored as WebP.
                </div>
                <div className="flex items-center gap-2">
                  <input
                    ref={vaultFileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    className="hidden"
                    onChange={e => void handleVaultMultiUpload(e.target.files)}
                  />
                  <button
                    type="button"
                    disabled={vaultUploading || Boolean(busyKey)}
                    onClick={() => vaultFileInputRef.current?.click()}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {vaultUploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                    Multi-Upload to Vault
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(busyKey)}
                    onClick={() => void handleAutoAssignVault()}
                    className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {busyKey === 'auto_vault' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                    Auto-Assign Distinct Vault Photos
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {['ALL', ...TH_MEDIA_COMMODITY_TAGS].map(tag => {
                  const count = tag === 'ALL'
                    ? Object.values(vaultTagCounts).reduce((a, b) => a + b, 0)
                    : vaultTagCounts[tag] || 0;
                  const active = vaultTag === tag;
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => setVaultTag(tag)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border cursor-pointer ${
                        active
                          ? 'bg-blue-700 border-blue-700 text-white'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {tag === 'ALL' ? 'All Tags' : tag} <span className="opacity-75">({count})</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-5 bg-slate-50">
              {vaultLoading ? (
                <div className="py-12 text-center text-xs text-slate-500">
                  <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2" /> Loading approved Vault photos...
                </div>
              ) : vaultAssets.length === 0 ? (
                <div className="bg-white border-2 border-dashed border-slate-300 rounded-xl py-12 px-6 text-center space-y-2">
                  <FolderOpen className="w-8 h-8 text-slate-300 mx-auto" />
                  <p className="text-sm font-semibold text-slate-700">No approved photos in this tag yet</p>
                  <p className="text-xs text-slate-500">Click &ldquo;Multi-Upload to Vault&rdquo; to seed verified JPEG/PNG/WebP photos.</p>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                  {vaultAssets.map(asset => (
                    <div key={asset.id} className="bg-white border border-slate-200 hover:border-blue-500 rounded-lg overflow-hidden flex flex-col">
                      <button
                        type="button"
                        disabled={Boolean(busyKey)}
                        onClick={() => void handleApplyVaultAsset(asset)}
                        className="relative aspect-[4/3] bg-slate-100 overflow-hidden cursor-pointer group"
                      >
                        <img src={asset.file_path} alt={asset.commodity_tag} loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                        <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-slate-900/80 text-white text-[10px] font-semibold">
                          Used {asset.usage_count}×
                        </span>
                        <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-white/90 text-slate-800 text-[10px] font-mono">
                          {asset.width}×{asset.height}
                        </span>
                      </button>
                      <div className="p-2.5 flex flex-col gap-1.5">
                        <div className="text-[11px] font-medium text-slate-800 truncate">{asset.commodity_tag}</div>
                        <ReverseImageCheckLinks
                          url={asset.file_path}
                          title={target.title}
                          category={target.category}
                          entityId={target.id}
                          onPickImage={async (picked: InAppReverseImagePickPayload) => {
                            await handleApplyExternal({
                              id: `lookup_${Date.now()}`,
                              provider: picked.source === 'wikimedia' ? 'wikimedia' : 'pixabay',
                              title: picked.title,
                              thumbUrl: picked.thumbUrl || picked.url,
                              downloadUrl: picked.url,
                              pageUrl: picked.url,
                              width: picked.width || 800,
                              height: picked.height || 600,
                              author: picked.source,
                              licenseNote: picked.licenseNote || picked.source,
                            });
                          }}
                          compact
                        />
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            disabled={Boolean(busyKey)}
                            onClick={() => void handleApplyVaultAsset(asset)}
                            className="flex-1 py-1.5 px-2 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                          >
                            {busyKey === `vault_${asset.id}` ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                            {busyKey === `vault_${asset.id}` ? 'Saving photo...' : 'Assign'}
                          </button>
                          <button
                            type="button"
                            disabled={Boolean(busyKey)}
                            onClick={() => void handleQuarantine({ assetId: asset.id, url: asset.file_path, sha256: asset.sha256, dhash: asset.dhash, key: `qv_${asset.id}` })}
                            title="Quarantine & Replace from Vault"
                            className="p-1.5 rounded-md border border-red-200 text-red-700 hover:bg-red-50 cursor-pointer disabled:opacity-50"
                          >
                            <ShieldBan className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: DIRECT UPLOAD / PASTE IMAGE URL */}
        {activeTab === 'upload' && (
          <div className="flex-1 overflow-y-auto p-5 bg-slate-50 space-y-5">
            <div className="max-w-xl mx-auto space-y-5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Commodity Tag (for Vault &amp; De-Duplication)</label>
                <select
                  value={uploadTag}
                  onChange={e => setUploadTag(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900"
                >
                  {TH_MEDIA_COMMODITY_TAGS.map(t => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>

              <div
                onDragOver={e => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={e => {
                  e.preventDefault();
                  setDragActive(false);
                  void handleDirectFile(e.dataTransfer.files?.[0] || null);
                }}
                className={`bg-white border-2 border-dashed rounded-xl p-8 text-center transition-colors ${
                  dragActive ? 'border-blue-600 bg-blue-50' : 'border-slate-300'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={e => void handleDirectFile(e.target.files?.[0] || null)}
                />
                <Upload className="w-8 h-8 text-blue-700 mx-auto mb-2" />
                <p className="text-sm font-bold text-slate-900">Drop JPEG, PNG, or WebP photograph here</p>
                <p className="text-xs text-slate-500 mt-1">
                  Automatically converted to fast WebP and locked against auto-overwrite.
                </p>
                <button
                  type="button"
                  disabled={Boolean(busyKey)}
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-4 px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {busyKey === 'direct_upload' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                  {busyKey === 'direct_upload' ? 'Saving photo...' : 'Choose File & Lock'}
                </button>
              </div>

              <form onSubmit={handleImportUrl} className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                  <Link2 className="w-4 h-4 text-blue-700" />
                  Or Import From Public HTTPS Image URL
                </div>
                <input
                  type="url"
                  required
                  value={pastedUrl}
                  onChange={e => setPastedUrl(e.target.value)}
                  placeholder="https://example.com/commodity-photo.jpg"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:border-blue-600 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={Boolean(busyKey) || !pastedUrl.trim()}
                  className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {busyKey === 'url_import' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                  {busyKey === 'url_import' ? 'Saving photo...' : 'Download, Convert to WebP & Save'}
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
