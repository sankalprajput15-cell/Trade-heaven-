import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  Search,
  Upload,
  Link2,
  Trash2,
  ExternalLink,
  Check,
  AlertTriangle,
  CheckCircle2,
  Copy,
  Loader2,
  RefreshCw,
  ImageIcon,
  ArrowRightLeft,
  SlidersHorizontal,
} from 'lucide-react';
import { Product } from '../../types';
import {
  VisualPhotoPickerModal,
  VisualPhotoPickerTarget,
  parseNumericEntity,
} from './VisualPhotoPickerModal';
import {
  ExternalStockPhoto,
  searchExternalStockPhotos,
  saveExternalStockPhoto,
  broadcastMediaSync,
  withCacheBust,
} from '../../services/mediaEngineService';
import {
  applyPickedVisualCandidate,
  replaceSiteImage,
  deleteSiteImageFile,
  fetchVisualPhotoCandidates,
} from '../../services/siteImageControlService';
import { productImageManagerService, PRODUCT_IMAGE_SAVED_EVENT } from '../../services/productImageManagerService';
import {
  ReverseImageCheckLinks,
  InAppReverseImagePickPayload,
} from '../common/ReverseImageCheckLinks';

export interface SiteImageUsageCatalogItem {
  id: string;
  title: string;
  type: 'PRODUCT' | 'CATEGORY' | 'RFQ' | 'HERO_SLIDE' | 'SITE_ASSET';
  category?: string;
  currentUrl: string;
  siteLocationLabel?: string;
  liveHref?: string;
}

export interface ResolvedUsageOwner {
  id: string;
  title: string;
  type: string;
  category?: string;
  siteLocationLabel: string;
  liveHref: string;
  currentUrl: string;
  canJumpEdit: boolean;
}

export interface AdminQuickImageInspectorModalProps {
  product: Product;
  currentImageUrl: string;
  targetType?: 'PRODUCT' | 'CATEGORY' | 'RFQ' | 'HERO_SLIDE' | 'SITE_ASSET';
  fieldPath?: string;
  siteLocationLabel?: string;
  liveHref?: string;
  status?: 'VERIFIED' | 'DUPLICATE' | 'NEEDS_FIX';
  statusDetail?: string;
  duplicatePeers?: Array<{ id: string; title: string; type: string }>;
  allSiteItems?: SiteImageUsageCatalogItem[];
  onSwitchToEditItem?: (targetId: string, fallbackOwner?: ResolvedUsageOwner) => void;
  skippedReason?: string;
  onCheckLiveOnSite?: () => void;
  onImageDeleted?: (productId: string, deletedFile: boolean) => void;
  onClose: () => void;
  onImageUpdated: (
    productId: string,
    newUrl: string,
    activityMs: number,
    meta?: {
      deletedOldUrls?: string[];
      replacedOldUrls?: string[];
      updatedAt?: string;
      action?: 'UPLOAD' | 'AUTO_FIX' | 'URL';
    }
  ) => void;
}

function cleanBase(url?: string): string {
  return String(url || '').split('?')[0].split('#')[0].trim().toLowerCase();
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

/**
 * Full restored Admin Quick Image Inspector Modal:
 * - Side-by-side Dual / Duplicate Images viewer with direct 1-click peer switching
 * - Direct Upload, Paste URL, Apply to Same Title, Ban Old URL, Delete Image, Check Live
 * - Direct-click Live Photo Search grid with dual-backend saving (MySQL media-engine + Node/PHP site-images)
 * - Optional switch to full 3-tab Media Studio Picker (Commodity Vault, Stock, Upload)
 */
export const AdminQuickImageInspectorModal: React.FC<AdminQuickImageInspectorModalProps> = ({
  product,
  currentImageUrl,
  targetType = 'PRODUCT',
  fieldPath,
  siteLocationLabel,
  liveHref,
  status,
  statusDetail,
  duplicatePeers,
  allSiteItems,
  onSwitchToEditItem,
  skippedReason,
  onCheckLiveOnSite,
  onImageDeleted,
  onClose,
  onImageUpdated,
}) => {
  const [showFullStudioPicker, setShowFullStudioPicker] = useState(false);
  const [previousUrl, setPreviousUrl] = useState(currentImageUrl || product.images?.[0] || '');
  const [previewUrl, setPreviewUrl] = useState(currentImageUrl || product.images?.[0] || '');
  const [savedLive, setSavedLive] = useState(false);
  const [queryInput, setQueryInput] = useState(product.title || product.category || '');
  const [activeQuery, setActiveQuery] = useState(product.title || product.category || '');
  const [candidates, setCandidates] = useState<ExternalStockPhoto[]>([]);
  const [suggestedChips, setSuggestedChips] = useState<string[]>([]);
  const [effectiveQuery, setEffectiveQuery] = useState('');
  const [fallbackStep, setFallbackStep] = useState(0);
  const [loadingCandidates, setLoadingCandidates] = useState(false);
  const [hiddenUrls, setHiddenUrls] = useState<Record<string, boolean>>({});

  const [urlInput, setUrlInput] = useState('');
  const [applyToSameTitle, setApplyToSameTitle] = useState(false);
  const [banOldUrl, setBanOldUrl] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ kind: 'error' | 'ok'; text: string } | null>(null);
  const [searchSource, setSearchSource] = useState<'all' | 'visual' | 'wikimedia'>('all');
  const [showInAppLivePreview, setShowInAppLivePreview] = useState(false);
  const [guestSyncStatus, setGuestSyncStatus] = useState<{
    state: 'idle' | 'checking' | 'synced' | 'mismatch' | 'error';
    serverUrl?: string;
    source?: string;
  }>({ state: 'idle' });
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const entityId = parseNumericEntity(product.id);
  const entityType: 'product' | 'rfq' = targetType === 'RFQ' ? 'rfq' : 'product';
  const canUseMysqlMediaEngine =
    entityId > 0 && (targetType === 'PRODUCT' || targetType === 'RFQ');
  const commodityTag = guessCommodityTag(product.category, product.title);

  const buildLiveVerifyUrl = useCallback(
    (incognito = true, bustTs?: number) => {
      if (typeof window === 'undefined') return '/';
      const origin = window.location.origin;
      let url: URL;
      if (liveHref && liveHref.startsWith('/')) {
        url = new URL(liveHref, origin);
      } else if (targetType === 'RFQ') {
        url = new URL(`${origin}/?view=BUY_LEADS&rfq=${encodeURIComponent(product.id)}`);
      } else if (targetType === 'CATEGORY') {
        url = new URL(
          `${origin}/?view=PRODUCT_DIRECTORY&category=${encodeURIComponent(product.title || product.category || product.id)}`
        );
      } else if (targetType === 'HERO_SLIDE' || targetType === 'SITE_ASSET') {
        url = new URL(`${origin}/`);
      } else {
        url = new URL(`${origin}/?product=${encodeURIComponent(product.id)}`);
      }
      if (incognito) {
        url.searchParams.set('incognito_check', '1');
      }
      url.searchParams.set('_t', String(bustTs || Date.now()));
      return url.toString();
    },
    [liveHref, targetType, product.id, product.title, product.category]
  );

  const verifyGuestServerSync = useCallback(
    async (expectedUrl: string) => {
      const expectedBase = cleanBase(expectedUrl);
      if (!expectedBase) {
        setGuestSyncStatus({ state: 'idle' });
        return;
      }
      setGuestSyncStatus({ state: 'checking' });
      const ts = Date.now();
      const endpoints = [
        `/api/v1/public/product-images?_t=${ts}`,
        `/api.php?action=get_product_images&_t=${ts}`,
      ];
      for (const ep of endpoints) {
        try {
          const res = await fetch(ep, { cache: 'no-store', credentials: 'omit' });
          if (!res.ok) continue;
          const json = await res.json();
          const ovMap = json?.data?.overrides;
          if (!ovMap || typeof ovMap !== 'object') continue;
          const entry = ovMap[product.id] || ovMap[product.id.toLowerCase()];
          const srvUrl = typeof entry?.primary === 'string' ? entry.primary.trim() : '';
          if (srvUrl && cleanBase(srvUrl) === expectedBase) {
            setGuestSyncStatus({ state: 'synced', serverUrl: srvUrl, source: ep.includes('api.php') ? 'php' : 'api' });
            return;
          }
          if (srvUrl) {
            setGuestSyncStatus({ state: 'mismatch', serverUrl: srvUrl, source: ep.includes('api.php') ? 'php' : 'api' });
            return;
          }
        } catch {
          // try next endpoint
        }
      }
      setGuestSyncStatus({ state: 'error' });
    },
    [product.id]
  );

  useEffect(() => {
    const initialImg = currentImageUrl || product.images?.[0] || '';
    setPreviousUrl(initialImg);
    setPreviewUrl(initialImg);
    setSavedLive(false);
    const initialQ = (product.title || product.category || '').trim();
    setQueryInput(initialQ);
    setActiveQuery(initialQ);
    setConfirmDelete(false);
    setNotice(null);
    if (initialImg) {
      void verifyGuestServerSync(initialImg);
    } else {
      setGuestSyncStatus({ state: 'idle' });
    }
  }, [product.id, product.title, product.category, currentImageUrl, product.images, verifyGuestServerSync]);

  // Resolve full duplicate / shared peer list with thumbnails & locations
  const resolvedPeers = useMemo<ResolvedUsageOwner[]>(() => {
    const out = new Map<string, ResolvedUsageOwner>();
    const currentClean = cleanBase(previewUrl);
    const catalogById = new Map<string, SiteImageUsageCatalogItem>();

    if (Array.isArray(allSiteItems)) {
      for (const it of allSiteItems) {
        catalogById.set(it.id, it);
        if (
          it.id !== product.id &&
          currentClean &&
          it.currentUrl &&
          cleanBase(it.currentUrl) === currentClean
        ) {
          out.set(it.id, {
            id: it.id,
            title: it.title,
            type: it.type,
            category: it.category,
            siteLocationLabel: it.siteLocationLabel || it.type,
            liveHref: it.liveHref || '',
            currentUrl: it.currentUrl,
            canJumpEdit: true,
          });
        }
      }
    }

    if (Array.isArray(duplicatePeers)) {
      for (const p of duplicatePeers) {
        if (!p?.id || p.id === product.id || out.has(p.id)) continue;
        const matched = catalogById.get(p.id);
        out.set(p.id, {
          id: p.id,
          title: matched?.title || p.title || p.id,
          type: matched?.type || p.type || 'PRODUCT',
          category: matched?.category,
          siteLocationLabel: matched?.siteLocationLabel || p.type || 'Catalog',
          liveHref: matched?.liveHref || '',
          currentUrl: matched?.currentUrl || previewUrl,
          canJumpEdit: true,
        });
      }
    }

    return Array.from(out.values());
  }, [allSiteItems, duplicatePeers, previewUrl, product.id]);

  const runSearch = useCallback(
    async (
      qRaw: string,
      bypassCache = false,
      sourceOverride?: 'all' | 'visual' | 'wikimedia'
    ) => {
      const q = qRaw.trim();
      if (!q) return;
      const src = sourceOverride || searchSource;
      setLoadingCandidates(true);
      setHiddenUrls({});
      try {
        const merged: ExternalStockPhoto[] = [];
        const seen = new Set<string>();
        const pushUnique = (item: ExternalStockPhoto) => {
          const k = (item.downloadUrl || item.thumbUrl || '').trim();
          if (!k || seen.has(k)) return;
          seen.add(k);
          merged.push(item);
        };

        const wantVisual = src === 'all' || src === 'visual';
        const wantWiki = src === 'all' || src === 'wikimedia';

        const [visualSettled, wikiSettled] = await Promise.allSettled([
          wantVisual
            ? fetchVisualPhotoCandidates({
                title: q,
                category: product.category,
                customQuery: q,
                page: 1,
                limit: src === 'visual' ? 18 : 12,
              })
            : Promise.resolve(null),
          wantWiki
            ? searchExternalStockPhotos({
                query: q,
                category: product.category,
                page: 1,
                perPage: src === 'wikimedia' ? 18 : 10,
                bypassCache,
                excludeAssigned: true,
              })
            : Promise.resolve(null),
        ]);

        if (visualSettled.status === 'fulfilled' && visualSettled.value?.candidates) {
          visualSettled.value.candidates.forEach((c, idx) => {
            const raw = c as typeof c & { thumbnailUrl?: string; sourceDomain?: string };
            const url = String(raw.url || raw.thumbUrl || raw.thumbnailUrl || '').trim();
            const thumb = String(raw.thumbUrl || raw.thumbnailUrl || raw.url || '').trim();
            if (!url || !/^https?:\/\//i.test(url)) return;
            pushUnique({
              id: `vis_${idx}_${url.slice(-24)}`,
              provider: raw.source === 'wikimedia' ? 'wikimedia' : 'pixabay',
              title: String(raw.title || q),
              thumbUrl: thumb || url,
              downloadUrl: url,
              pageUrl: url,
              width: Number(raw.width || 800),
              height: Number(raw.height || 600),
              author: String(raw.sourceDomain || raw.source || 'web'),
              licenseNote: String(raw.licenseNote || raw.sourceDomain || raw.source || 'Visual Search'),
            });
          });
        }

        if (wikiSettled.status === 'fulfilled' && wikiSettled.value) {
          const w = wikiSettled.value;
          setSuggestedChips(Array.isArray(w.suggested_queries) ? w.suggested_queries : []);
          setEffectiveQuery(w.effective_query || q);
          setFallbackStep(Number(w.fallback_step || 0));
          (w.results || []).forEach(pushUnique);
        }

        setCandidates(merged);
        setActiveQuery(q);
      } catch (err: any) {
        setCandidates([]);
        setNotice({ kind: 'error', text: err?.message || 'Could not load photo suggestions.' });
      } finally {
        setLoadingCandidates(false);
      }
    },
    [product.category, searchSource]
  );

  useEffect(() => {
    void runSearch(product.title || product.category || '', false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product.id]);

  const commitUpdate = (
    rawNewUrl: string,
    action: 'UPLOAD' | 'AUTO_FIX' | 'URL',
    extra?: { deletedOldUrls?: string[]; updatedAt?: string; sourceUrl?: string }
  ) => {
    const cleanNewUrl = String(rawNewUrl || '').trim();
    const storeUrl =
      cleanNewUrl.startsWith('/assets/uploads/') || cleanNewUrl.startsWith('/uploads/')
        ? cleanNewUrl.split('?')[0]
        : cleanNewUrl;
    const nowIso = extra?.updatedAt || new Date().toISOString();
    const deletedOldUrls = extra?.deletedOldUrls || [];

    try {
      productImageManagerService.applyServerOverrideSnapshot([
        {
          id: product.id,
          url: storeUrl,
          previousUrl: previewUrl,
          updatedAt: nowIso,
          updatedBy: 'admin-quick-inspector',
          locked: true,
          serverVerified: true,
          deletedOldUrls,
          replacedOldUrls: previewUrl ? [previewUrl] : undefined,
          sourceUrl: extra?.sourceUrl,
        },
      ]);
    } catch {
      // non-fatal
    }

    const oldSnap = previewUrl || previousUrl;
    if (oldSnap && cleanBase(oldSnap) !== cleanBase(storeUrl)) {
      setPreviousUrl(oldSnap);
    }
    const busted = withCacheBust(storeUrl);
    setPreviewUrl(busted);
    setSavedLive(true);
    broadcastMediaSync({
      type: 'media_updated',
      entityType,
      entityId: entityId > 0 ? entityId : undefined,
      filePath: busted,
    });
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('tradeheaven_product_images_updated', {
          detail: { id: product.id, url: busted },
        })
      );
      window.dispatchEvent(new Event('tradeheaven_products_updated'));
      window.dispatchEvent(new Event(PRODUCT_IMAGE_SAVED_EVENT));
      window.dispatchEvent(new Event('tradeheaven:image-saved-to-storage'));
    }

    onImageUpdated(product.id, busted, Date.now(), {
      deletedOldUrls,
      replacedOldUrls: previewUrl ? [previewUrl] : [],
      updatedAt: nowIso,
      action,
    });
    void verifyGuestServerSync(storeUrl);
  };

  const handleApplyCandidate = async (photo: ExternalStockPhoto) => {
    if (busyKey) return;
    setBusyKey(photo.id);
    setNotice(null);
    try {
      // 1. Numeric MySQL DB ID -> try unified PHP media engine first (unless duplicate/ban toggles are checked)
      if (canUseMysqlMediaEngine && !applyToSameTitle && !banOldUrl) {
        try {
          const saved = await saveExternalStockPhoto({
            photo,
            commodityTag,
            entityType,
            entityId,
            forceUnlock: true,
          });
          commitUpdate(saved.filePath, 'AUTO_FIX', {
            deletedOldUrls: previewUrl ? [previewUrl] : [],
            sourceUrl: photo.downloadUrl,
          });
          setNotice({ kind: 'ok', text: `Saved new photo for "${product.title}"!` });
          return;
        } catch (mysqlErr: any) {
          if (/quarantin/i.test(String(mysqlErr?.message || ''))) throw mysqlErr;
        }
      }

      // 2. Universal Node/PHP pipeline (supports slug IDs like prod-middle-fox-jeta1 + AI Studio Preview!)
      if (!applyToSameTitle && !banOldUrl) {
        const urls = Array.from(
          new Set([photo.downloadUrl, photo.thumbUrl].filter(u => Boolean(u && /^https?:\/\//i.test(u))))
        );
        for (const candidateUrl of urls) {
          try {
            const applied = await applyPickedVisualCandidate({
              id: product.id,
              type: targetType,
              title: product.title || product.id,
              category: product.category || 'General',
              candidateUrl,
              currentUrl: previewUrl,
              fieldPath,
            });
            if (applied?.success && applied.newUrl) {
              commitUpdate(applied.newUrl, 'AUTO_FIX', {
                deletedOldUrls: applied.deletedOldUrls,
                updatedAt: applied.updatedAt,
                sourceUrl: candidateUrl,
              });
              setNotice({ kind: 'ok', text: `Saved new photo for "${product.title}"!` });
              return;
            }
          } catch {
            // try next candidate url or fallback
          }
        }
      }

      // 3. Final resilient path via replaceSiteImage (honors applyToSameTitle & banOldUrl)
      const replaced = await replaceSiteImage({
        targetId: product.id,
        targetType,
        fieldPath,
        title: product.title || product.id,
        category: product.category || 'General',
        oldImageUrl: previewUrl,
        imageUrl: photo.thumbUrl || photo.downloadUrl,
        applyToSameTitle,
        banOldUrl,
      });
      if (!replaced?.success || !replaced.newUrl) {
        throw new Error('Server save failed — changes NOT published to visitors');
      }
      commitUpdate(replaced.newUrl, 'AUTO_FIX', {
        deletedOldUrls: replaced.deletedOldUrls,
        updatedAt: replaced.updatedAt,
        sourceUrl: photo.downloadUrl,
      });
      setNotice({ kind: 'ok', text: `Saved new photo for "${product.title}"!` });
    } catch (err: any) {
      const msg = String(err?.message || '');
      const isLiveHost =
        typeof window !== 'undefined' && /(?:^|\.)tradeheaven\.net$/i.test(window.location.hostname || '');
      setNotice({
        kind: 'error',
        text: isLiveHost && !/NOT published/i.test(msg)
          ? `Server save failed — changes NOT published to visitors${msg ? ` (${msg})` : ''}`
          : msg || 'Server save failed — changes NOT published to visitors',
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handlePickFromLookup = async (picked: InAppReverseImagePickPayload) => {
    await handleApplyCandidate({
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
  };

  const handleUploadFile = async (file: File | null) => {
    if (!file || busyKey) return;
    setBusyKey('upload');
    setNotice(null);
    try {
      const replaced = await replaceSiteImage({
        targetId: product.id,
        targetType,
        fieldPath,
        title: product.title || product.id,
        category: product.category || 'General',
        oldImageUrl: previewUrl,
        file,
        applyToSameTitle,
        banOldUrl,
      });
      commitUpdate(replaced.newUrl, 'UPLOAD', {
        deletedOldUrls: replaced.deletedOldUrls,
        updatedAt: replaced.updatedAt,
      });
      setNotice({ kind: 'ok', text: `Uploaded & saved new photo for "${product.title}"!` });
    } catch (err: any) {
      setNotice({ kind: 'error', text: err?.message || 'Upload failed. Please pick a valid JPEG/PNG/WebP.' });
    } finally {
      setBusyKey(null);
    }
  };

  const handleSaveUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = urlInput.trim();
    if (!raw || busyKey) return;
    setBusyKey('url');
    setNotice(null);
    try {
      const replaced = await replaceSiteImage({
        targetId: product.id,
        targetType,
        fieldPath,
        title: product.title || product.id,
        category: product.category || 'General',
        oldImageUrl: previewUrl,
        imageUrl: raw,
        applyToSameTitle,
        banOldUrl,
      });
      commitUpdate(replaced.newUrl, 'URL', {
        deletedOldUrls: replaced.deletedOldUrls,
        updatedAt: replaced.updatedAt,
        sourceUrl: raw,
      });
      setUrlInput('');
      setNotice({ kind: 'ok', text: `Saved URL image for "${product.title}"!` });
    } catch (err: any) {
      setNotice({ kind: 'error', text: err?.message || 'Failed to save that image URL.' });
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeleteCurrent = async () => {
    if (busyKey) return;
    setBusyKey('delete');
    setNotice(null);
    try {
      const res = await deleteSiteImageFile({
        url: previewUrl,
        targetId: product.id,
        targetType,
        fieldPath,
      });
      setPreviewUrl('');
      setConfirmDelete(false);
      onImageDeleted?.(product.id, res.deletedFile);
      setNotice({
        kind: 'ok',
        text: res.deletedFile
          ? 'Image file deleted from server and override cleared.'
          : 'Image override cleared.',
      });
    } catch (err: any) {
      setNotice({ kind: 'error', text: err?.message || 'Could not delete image.' });
    } finally {
      setBusyKey(null);
    }
  };

  if (showFullStudioPicker) {
    const pickerTarget: VisualPhotoPickerTarget = {
      id: product.id,
      type: targetType,
      title: product.title || product.id,
      category: product.category || 'General',
      currentUrl: previewUrl,
      fieldPath,
      siteLocationLabel,
    };
    return (
      <VisualPhotoPickerModal
        target={pickerTarget}
        onClose={() => setShowFullStudioPicker(false)}
        onApplied={result => {
          commitUpdate(result.newUrl, 'AUTO_FIX', {
            deletedOldUrls: result.deletedOldUrls,
            updatedAt: result.updatedAt,
          });
          setShowFullStudioPicker(false);
        }}
      />
    );
  }

  const visibleCandidates = candidates.filter(c => !hiddenUrls[c.downloadUrl]);
  const effectiveStatus = resolvedPeers.length > 0 ? 'DUPLICATE' : status || 'VERIFIED';

  return (
    <div
      className="fixed inset-0 z-[100] bg-slate-950/75 flex items-center justify-center p-2.5 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Image Inspector & Duplicate Manager"
      onClick={e => {
        if (e.target === e.currentTarget && !busyKey) onClose();
      }}
    >
      <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-5xl max-h-[94vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-900 text-white flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-600/90 text-[10px] font-bold uppercase tracking-wide">
                <ImageIcon className="w-3 h-3" />
                {targetType.replace('_', ' ')}
              </span>
              <span className="font-mono text-[11px] text-slate-300 break-all">{product.id}</span>
              {effectiveStatus === 'DUPLICATE' ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-bold">
                  <AlertTriangle className="w-3 h-3" />
                  Duplicate · {resolvedPeers.length + 1}x shared
                </span>
              ) : effectiveStatus === 'NEEDS_FIX' ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-500 text-white text-[10px] font-bold">
                  <AlertTriangle className="w-3 h-3" />
                  Needs Image
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500 text-white text-[10px] font-bold">
                  <CheckCircle2 className="w-3 h-3" />
                  Verified
                </span>
              )}
            </div>
            <h3 className="text-sm sm:text-base font-bold mt-1 line-clamp-1">{product.title}</h3>
            {(siteLocationLabel || statusDetail || skippedReason) && (
              <p className="text-[11px] text-slate-300 mt-0.5 line-clamp-1">
                {siteLocationLabel || ''}{statusDetail ? ` · ${statusDetail}` : ''}{skippedReason ? ` · ${skippedReason}` : ''}
              </p>
            )}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowFullStudioPicker(true)}
              className="px-2.5 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-600 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
              title="Open full 3-tab Media Studio Picker (Live Stock, Vault, Upload)"
            >
              <SlidersHorizontal className="w-3 h-3" />
              <span className="hidden sm:inline">Full Media Studio</span>
            </button>
            <button
              type="button"
              disabled={Boolean(busyKey)}
              onClick={onClose}
              className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer disabled:opacity-40"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Notice */}
        {notice && (
          <div
            className={`px-4 py-2 text-xs flex items-center gap-2 border-b ${
              notice.kind === 'error'
                ? 'bg-red-50 border-red-200 text-red-900'
                : 'bg-emerald-50 border-emerald-200 text-emerald-900'
            }`}
          >
            {notice.kind === 'error' ? (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            )}
            <span className="flex-1">{notice.text}</span>
            <button type="button" onClick={() => setNotice(null)} className="text-[11px] font-bold opacity-75 hover:opacity-100 cursor-pointer">
              Dismiss
            </button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 space-y-4 bg-slate-50">
          {/* RESTORED: DUAL / DUPLICATE IMAGES PANEL (Shown immediately at top so mobile users see duplicates without scrolling!) */}
          {resolvedPeers.length > 0 && (
            <div className="bg-amber-50 border border-amber-300 rounded-xl p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-amber-950">
                  <ArrowRightLeft className="w-4 h-4 text-amber-700" />
                  <span>Duplicate / Shared Image Detected Across {resolvedPeers.length + 1} Listings</span>
                </div>
                <span className="text-[11px] text-amber-800">Click any listing below to switch &amp; fix inside the studio</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {/* Current item highlighted */}
                <div className="flex items-center gap-2.5 p-2 rounded-lg bg-white border-2 border-blue-600">
                  <img
                    src={previewUrl}
                    alt={product.title}
                    className="w-11 h-11 rounded object-cover border border-slate-200 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-[10px] font-bold text-blue-700 uppercase">Editing Now</div>
                    <div className="text-xs font-semibold text-slate-900 line-clamp-1">{product.title}</div>
                    <div className="text-[10px] font-mono text-slate-500 truncate">{product.id}</div>
                  </div>
                </div>

                {/* Every duplicate peer — clickable! */}
                {resolvedPeers.map(peer => (
                  <button
                    key={peer.id}
                    type="button"
                    onClick={() => onSwitchToEditItem?.(peer.id, peer)}
                    className="flex items-center gap-2.5 p-2 rounded-lg bg-white border border-amber-300 hover:border-amber-600 hover:bg-amber-100/50 text-left cursor-pointer transition-colors"
                  >
                    <img
                      src={peer.currentUrl || previewUrl}
                      alt={peer.title}
                      className="w-11 h-11 rounded object-cover border border-slate-200 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-[10px] font-bold text-amber-800 uppercase">{peer.type} · Click to Fix</div>
                      <div className="text-xs font-semibold text-slate-900 line-clamp-1">{peer.title}</div>
                      <div className="text-[10px] font-mono text-slate-500 truncate">{peer.id}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Top Split: Dual Previous vs Live Active Image Comparison + Direct Controls */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 bg-white border border-slate-200 rounded-xl p-3.5">
            <div className="md:col-span-5 space-y-2.5">
              {/* Dual Comparison Cards: PREVIOUS IMAGE & LIVE ACTIVE IMAGE */}
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-1.5 flex flex-col gap-1">
                  <div className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
                    Previous Image
                  </div>
                  <div className="aspect-[4/3] rounded border border-slate-200 bg-white overflow-hidden flex items-center justify-center">
                    {previousUrl ? (
                      <img
                        src={previousUrl}
                        alt={`Previous ${product.title}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-[10px] text-slate-400">None</span>
                    )}
                  </div>
                  <div className="text-[9px] font-mono text-slate-400 truncate" title={previousUrl}>
                    {previousUrl || '—'}
                  </div>
                </div>

                <div
                  className={`rounded-lg border p-1.5 flex flex-col gap-1 ${
                    savedLive ? 'border-emerald-400 bg-emerald-50/40' : 'border-blue-300 bg-blue-50/30'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[9px] font-bold uppercase tracking-wider text-blue-700">
                      Live Active
                    </span>
                    {savedLive && (
                      <span className="px-1 py-0.5 rounded bg-emerald-600 text-white text-[8px] font-bold leading-none whitespace-nowrap">
                        Saved Live
                      </span>
                    )}
                  </div>
                  <div className="aspect-[4/3] rounded border border-slate-200 bg-white overflow-hidden flex items-center justify-center">
                    {previewUrl ? (
                      <img
                        src={previewUrl}
                        alt={product.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-[10px] text-slate-400">No Image</span>
                    )}
                  </div>
                  <div className="text-[9px] font-mono text-slate-500 truncate" title={previewUrl}>
                    {previewUrl || '—'}
                  </div>
                </div>
              </div>

              {previewUrl && (
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5">
                    <code className="flex-1 text-[10px] text-slate-500 truncate bg-slate-50 border border-slate-200 rounded px-2 py-1">
                      {previewUrl}
                    </code>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(previewUrl);
                        setNotice({ kind: 'ok', text: 'Copied current image URL.' });
                      }}
                      className="p-1.5 rounded border border-slate-200 hover:bg-slate-100 text-slate-600 cursor-pointer"
                      title="Copy URL"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Incognito Test, Copy Live Link & Guest Server Sync Check */}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <a
                      href={buildLiveVerifyUrl(true)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
                      title="Open this item in clean guest/incognito simulation mode with cache busting"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Test Live (Incognito Mode)
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        const shareUrl = buildLiveVerifyUrl(true);
                        void navigator.clipboard?.writeText(shareUrl);
                        setNotice({ kind: 'ok', text: 'Copied live shareable Incognito verification link to clipboard!' });
                      }}
                      className="px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      title="Copy direct shareable link for anyone to verify"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      Copy Live Link
                    </button>
                  </div>

                  {/* Live unauthenticated Incognito/Guest Server Verification Status */}
                  <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px]">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {guestSyncStatus.state === 'checking' && (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600 shrink-0" />
                          <span className="text-slate-600 truncate">Checking public Incognito server feed...</span>
                        </>
                      )}
                      {guestSyncStatus.state === 'synced' && (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span className="text-emerald-700 font-semibold truncate">
                            Guest / Incognito Server Verified (live across all browsers)
                          </span>
                        </>
                      )}
                      {guestSyncStatus.state === 'mismatch' && (
                        <>
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          <span className="text-amber-800 font-semibold truncate">
                            Public feed shows different image — click Sync Now
                          </span>
                        </>
                      )}
                      {guestSyncStatus.state === 'error' && (
                        <>
                          <AlertTriangle className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                          <span className="text-slate-600 truncate">Not yet published in public guest overrides</span>
                        </>
                      )}
                    </div>
                    {(guestSyncStatus.state === 'mismatch' || guestSyncStatus.state === 'error') && previewUrl && (
                      <button
                        type="button"
                        disabled={Boolean(busyKey)}
                        onClick={async () => {
                          setBusyKey('sync');
                          try {
                            const rep = await replaceSiteImage({
                              targetId: product.id,
                              targetType,
                              fieldPath,
                              title: product.title || product.id,
                              category: product.category || 'General',
                              oldImageUrl: previewUrl,
                              imageUrl: previewUrl.split('?')[0],
                              applyToSameTitle: false,
                              banOldUrl: false,
                            });
                            if (rep?.success && rep.newUrl) {
                              commitUpdate(rep.newUrl, 'URL', { updatedAt: rep.updatedAt });
                              setNotice({ kind: 'ok', text: 'Force-synced image to public guest server!' });
                            }
                          } catch (err: any) {
                            setNotice({ kind: 'error', text: err?.message || 'Failed to sync image to server.' });
                          } finally {
                            setBusyKey(null);
                          }
                        }}
                        className="px-2 py-0.5 rounded bg-blue-700 hover:bg-blue-800 text-white text-[10px] font-bold shrink-0 cursor-pointer disabled:opacity-50"
                      >
                        {busyKey === 'sync' ? 'Syncing...' : 'Sync Now'}
                      </button>
                    )}
                  </div>

                  <ReverseImageCheckLinks
                    url={previewUrl}
                    title={product.title}
                    category={product.category}
                    entityId={product.id}
                    onPickImage={handlePickFromLookup}
                    compact
                  />
                </div>
              )}
            </div>

            <div className="md:col-span-7 flex flex-col justify-between gap-3">
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={e => {
                      const f = e.target.files?.[0] || null;
                      e.target.value = '';
                      void handleUploadFile(f);
                    }}
                  />
                  <button
                    type="button"
                    disabled={Boolean(busyKey)}
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3.5 py-2 rounded-lg bg-[#0F294D] hover:bg-blue-900 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {busyKey === 'upload' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                    {busyKey === 'upload' ? 'Uploading...' : 'Upload From Device'}
                  </button>

                  {onCheckLiveOnSite && (
                    <button
                      type="button"
                      onClick={onCheckLiveOnSite}
                      className="px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Check Live on Site
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setShowInAppLivePreview(true)}
                    className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <ExternalLink className="w-3 h-3" />
                    Preview Incognito
                  </button>

                  {!confirmDelete ? (
                    <button
                      type="button"
                      disabled={Boolean(busyKey) || !previewUrl}
                      onClick={() => setConfirmDelete(true)}
                      className="px-3 py-2 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete Image
                    </button>
                  ) : (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={Boolean(busyKey)}
                        onClick={() => void handleDeleteCurrent()}
                        className="px-3 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        {busyKey === 'delete' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                        Confirm Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(false)}
                        className="px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>

                {/* Paste direct URL */}
                <form onSubmit={handleSaveUrl} className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <Link2 className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={urlInput}
                      onChange={e => setUrlInput(e.target.value)}
                      placeholder="Paste direct https:// image URL to replace immediately..."
                      className="w-full pl-8 pr-3 py-2 text-xs font-mono bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:bg-white focus:border-blue-600"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={Boolean(busyKey) || !urlInput.trim()}
                    className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    {busyKey === 'url' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                    {busyKey === 'url' ? 'Saving...' : 'Save URL'}
                  </button>
                </form>

                {/* Old-school toggles */}
                <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-700">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={applyToSameTitle}
                      onChange={e => setApplyToSameTitle(e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    <span>Apply to matching title duplicates</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={banOldUrl}
                      onChange={e => setBanOldUrl(e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    <span>Ban old bad URL from auto-reuse</span>
                  </label>
                </div>
              </div>
            </div>
          </div>

          {/* Direct-Click Live Candidate Photo Grid */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-3.5 pt-2.5 flex items-center gap-1.5 overflow-x-auto whitespace-nowrap">
              {([
                { id: 'all', label: 'All In-App Matches' },
                { id: 'visual', label: 'Visual Web Search' },
                { id: 'wikimedia', label: 'Open-License Stock' },
              ] as const).map(tab => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setSearchSource(tab.id);
                    void runSearch(queryInput || activeQuery, false, tab.id);
                  }}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold shrink-0 cursor-pointer ${
                    searchSource === tab.id
                      ? 'bg-blue-700 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <form
              onSubmit={e => {
                e.preventDefault();
                void runSearch(queryInput, false);
              }}
              className="px-3.5 py-2.5 border-b border-slate-200 flex flex-col sm:flex-row gap-2"
            >
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={queryInput}
                  onChange={e => setQueryInput(e.target.value)}
                  placeholder="Search real photos & click any tile to save immediately..."
                  className="w-full pl-9 pr-3 py-1.5 text-xs sm:text-sm bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:bg-white focus:border-blue-600"
                />
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="submit"
                  disabled={loadingCandidates || Boolean(busyKey)}
                  className="px-3 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <Search className="w-3.5 h-3.5" />
                  Search
                </button>
                <button
                  type="button"
                  disabled={loadingCandidates || Boolean(busyKey)}
                  onClick={() => void runSearch(activeQuery, true)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingCandidates ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
              </div>
            </form>

            {(suggestedChips.length > 0 || (fallbackStep > 0 && effectiveQuery)) && (
              <div className="px-3.5 py-2 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center gap-1.5">
                {fallbackStep > 0 && effectiveQuery && (
                  <span className="px-2 py-0.5 rounded bg-blue-50 border border-blue-200 text-blue-800 text-[10px] font-semibold">
                    Showing: <strong>&ldquo;{effectiveQuery}&rdquo;</strong>
                  </span>
                )}
                <span className="text-[10px] font-semibold text-slate-500 uppercase">Try:</span>
                {suggestedChips.map(chip => (
                  <button
                    key={chip}
                    type="button"
                    disabled={loadingCandidates || Boolean(busyKey)}
                    onClick={() => {
                      setQueryInput(chip);
                      void runSearch(chip, false);
                    }}
                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border cursor-pointer ${
                      chip.toLowerCase() === activeQuery.trim().toLowerCase()
                        ? 'bg-blue-700 border-blue-700 text-white'
                        : 'bg-white border-slate-300 text-slate-700 hover:bg-blue-50 hover:border-blue-400'
                    }`}
                  >
                    {chip}
                  </button>
                ))}
              </div>
            )}

            <div className="p-3.5">
              {loadingCandidates ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <div key={i} className="aspect-[4/3] rounded-lg bg-slate-200 animate-pulse" />
                  ))}
                </div>
              ) : visibleCandidates.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500">
                  No candidate photos found for &ldquo;{activeQuery}&rdquo;. Try a shorter chip above, Upload From Device, or Paste URL.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
                  {visibleCandidates.map(photo => (
                    <button
                      key={photo.id}
                      type="button"
                      disabled={Boolean(busyKey)}
                      onClick={() => void handleApplyCandidate(photo)}
                      className="bg-white border border-slate-200 hover:border-blue-600 hover:ring-2 hover:ring-blue-500/30 rounded-lg overflow-hidden text-left flex flex-col cursor-pointer group disabled:opacity-60"
                    >
                      <div className="relative aspect-[4/3] bg-slate-100 overflow-hidden w-full">
                        <img
                          src={photo.thumbUrl}
                          alt={photo.title.slice(0, 60)}
                          referrerPolicy="no-referrer"
                          loading="lazy"
                          onError={() => setHiddenUrls(prev => ({ ...prev, [photo.downloadUrl]: true }))}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                        />
                        <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-slate-900/75 text-white text-[9px] font-semibold truncate max-w-[65%]">
                          {photo.licenseNote || photo.provider}
                        </span>
                        <span className="absolute top-1 right-1 px-1.5 py-0.5 rounded bg-white/90 text-slate-800 text-[9px] font-mono">
                          {photo.width}×{photo.height}
                        </span>
                        {busyKey === photo.id ? (
                          <span className="absolute inset-0 bg-slate-900/70 text-white text-xs font-bold flex items-center justify-center gap-1.5">
                            <Loader2 className="w-4 h-4 animate-spin" />
                            Saving...
                          </span>
                        ) : (
                          <span className="absolute inset-x-0 bottom-0 bg-blue-700/90 text-white text-[10px] font-bold py-1 text-center opacity-0 group-hover:opacity-100 transition-opacity">
                            Click to Save &amp; Replace
                          </span>
                        )}
                      </div>
                      <div className="px-2 py-1.5">
                        <div className="text-[11px] font-medium text-slate-800 line-clamp-1">{photo.title}</div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* In-App Live Guest/Incognito Preview Overlay */}
        {showInAppLivePreview && (
          <div className="fixed inset-0 z-[170] bg-slate-950/80 flex items-center justify-center p-2 sm:p-5">
            <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-5xl h-[88vh] flex flex-col overflow-hidden">
              <div className="px-4 py-2.5 bg-slate-900 text-white flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate">Incognito / Guest Live Preview · {product.title}</div>
                  <div className="text-[10px] font-mono text-slate-300 truncate">{buildLiveVerifyUrl(true)}</div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowInAppLivePreview(false)}
                  className="px-2.5 py-1 rounded bg-slate-700 hover:bg-slate-600 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  Back to Editor
                </button>
              </div>
              <iframe
                src={buildLiveVerifyUrl(true)}
                title={`Incognito live preview for ${product.title}`}
                className="flex-1 w-full bg-white border-0"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminQuickImageInspectorModal;
