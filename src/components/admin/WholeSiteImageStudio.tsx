import React, { useState, useEffect, useMemo, useRef, useCallback, useDeferredValue } from 'react';
import {
  Upload,
  Wand2,
  Search,
  RefreshCw,
  Check,
  X,
  Link2,
  Trash2,
  FolderUp,
  Square,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  MapPin,
  Clock,
  Eye,
  Crop,
  LayoutGrid,
  List,
  RotateCcw,
  Globe,
  Eraser,
  Minimize2,
  Copy,
  Image as ImageIcon
} from 'lucide-react';
import { copyTextToClipboard } from '../../utils/customLinks';
import { toCanonicalTradeHeavenAssetUrl } from '../../utils/tradeHeavenUrl';
import {
  FOCUS_IMAGE_STUDIO_ITEM_EVENT,
  ImageStudioFocusTarget,
  readImageStudioFocusTarget,
  clearImageStudioFocusTarget
} from '../../utils/adminImageInspectorEvent';
import { ActiveView, Product, RfqRequirement } from '../../types';
import { AdminQuickImageInspectorModal } from './AdminQuickImageInspectorModal';
import { ImageEditingOverlay } from './ImageEditingOverlay';
import { VisualPhotoPickerModal } from './VisualPhotoPickerModal';
import { useSiteContent } from '../../context/SiteContentContext';
import { CATEGORIES_TREE, MOCK_PRODUCTS, MOCK_RFQS } from '../../data/mockData';
import {
  api,
  getDeletedProductIdsSet,
  getDeletedRfqIdsSet,
  markProductIdsDeleted,
  markRfqIdsDeleted,
  syncDeletedProductIdsFromServer,
  syncDeletedRfqIdsFromServer
} from '../../services/apiService';
import {
  productImageManagerService,
  normalizeProductAssetUrl,
  optimizeImageUrl
} from '../../services/productImageManagerService';
import {
  isGenericOrPlaceholderImageUrl,
  isSyntheticSpecCardOrPlaceholder,
  extractProductHeadingSearchQueries,
  precomputeHeadingSearchTarget,
  matchesPrecomputedHeadingSearch,
  PrecomputedHeadingSearchTarget
} from '../../services/visualProductImageService';
import {
  replaceSiteImage,
  autoFixSiteImages,
  deleteSiteImageFile,
  deleteSiteListingsPermanently,
  compressAndOptimizeSiteImages,
  CompressOptimizeScope,
  CompressOptimizeResult,
  ImageAutoPatchSourceMode
} from '../../services/siteImageControlService';
import {
  backgroundAutoFixService,
  BackgroundAutoFixItem,
  BackgroundAutoFixSnapshot
} from '../../services/backgroundAutoFixService';
import { getSavedLiveProducts } from '../../services/liveCatalogSearchService';
import { exactSkuMatches } from '../../utils/exactSkuSearch';

export type SiteImageTargetType = 'PRODUCT' | 'CATEGORY' | 'RFQ' | 'HERO_SLIDE' | 'SITE_ASSET';

interface UnifiedSiteImageItem {
  id: string;
  type: SiteImageTargetType;
  title: string;
  category: string;
  specifications?: string;
  fieldPath?: string;
  baseUrl: string;
  currentUrl: string;
  status: 'VERIFIED' | 'DUPLICATE' | 'NEEDS_FIX';
  statusDetail: string;
  updatedAt?: string;
  changedAtMs: number;
  isChangedLive: boolean;
  isManualUpload?: boolean;
  sessionAction?: 'UPLOAD' | 'AUTO_FIX' | 'URL';
  siteLocationLabel: string;
  liveRouteView: ActiveView;
  liveHref: string;
  isOnHomepage?: boolean;
}

interface BulkUploadQueueItem {
  queueId: string;
  file: File;
  previewUrl: string;
  targetId: string;
  matchNote: string;
  state: 'ready' | 'uploading' | 'done' | 'error';
  message?: string;
}

type ScopeFilter =
  | 'ALL'
  | 'VERIFIED'
  | 'CHANGED'
  | 'NEEDS_FIX'
  | 'DUPLICATE'
  | 'PRODUCT'
  | 'CATEGORY'
  | 'RFQ'
  | 'BANNERS';

interface WholeSiteImageStudioProps {
  onViewLiveItem?: (item: { recordId: string; recordType: string }) => void;
}

const DEFAULT_ITEMS_PER_PAGE = 24;

function formatRelativeChangeTime(ms: number): string {
  if (!ms || !Number.isFinite(ms)) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 45) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  try {
    return new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  } catch {
    return '';
  }
}

function cleanBaseUrl(url?: string | null): string {
  if (!url || typeof url !== 'string') return '';
  return normalizeProductAssetUrl(url).split('?')[0].trim();
}

function getNestedString(obj: any, dotPath: string): string {
  if (!obj || typeof obj !== 'object') return '';
  const parts = dotPath.split('.');
  let cur: any = obj;
  for (const part of parts) {
    if (!cur || typeof cur !== 'object') return '';
    cur = cur[part];
  }
  return typeof cur === 'string' ? cur : '';
}

function matchFileToSiteItem(
  fileName: string,
  items: UnifiedSiteImageItem[]
): { targetId: string; matchNote: string } {
  const base = fileName.replace(/\.[^/.]+$/, '').trim().toLowerCase();
  const normalized = base.replace(/[\s_]+/g, '-');
  const compact = base.replace(/[^a-z0-9]/g, '');

  for (const it of items) {
    const lid = it.id.toLowerCase();
    if (lid === normalized || lid === base || lid.replace(/[^a-z0-9]/g, '') === compact) {
      return { targetId: it.id, matchNote: 'Exact ID match' };
    }
  }

  const tokens = normalized
    .split(/[^a-z0-9]+/)
    .filter(t => t.length >= 3 && !['img', 'image', 'photo', 'pic', 'product', 'new', 'final', 'copy', 'webp', 'jpg', 'png'].includes(t));

  if (tokens.length > 0) {
    let best: UnifiedSiteImageItem | null = null;
    let bestScore = 0;
    for (const it of items) {
      const hay = `${it.id} ${it.title} ${it.category}`.toLowerCase();
      let score = 0;
      for (const tok of tokens) {
        if (hay.includes(tok)) score += tok.length;
      }
      if (score > bestScore) {
        bestScore = score;
        best = it;
      }
    }
    if (best && bestScore >= 4) {
      return { targetId: best.id, matchNote: 'Title match' };
    }
  }

  return { targetId: '', matchNote: 'Select target manually' };
}

export const WholeSiteImageStudio: React.FC<WholeSiteImageStudioProps> = ({ onViewLiveItem }) => {
  const { siteContent, refreshFromServer } = useSiteContent();

  const [products, setProducts] = useState<Product[]>(MOCK_PRODUCTS);
  const [rfqs, setRfqs] = useState<RfqRequirement[]>(MOCK_RFQS);
  const [isLoadingInventory, setIsLoadingInventory] = useState<boolean>(true);
  const [stateVersion, setStateVersion] = useState<number>(0);

  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>('ALL');
  const [focusTarget, setFocusTarget] = useState<ImageStudioFocusTarget | null>(() =>
    readImageStudioFocusTarget()
  );
  const [focusedResolvedId, setFocusedResolvedId] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>(() => {
    const initial = readImageStudioFocusTarget();
    if (!initial) return '';
    const looksLikeUrl = initial.id.startsWith('/') || /^https?:\/\//i.test(initial.id);
    return looksLikeUrl ? (initial.title || initial.id) : initial.id;
  });
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [itemsPerPage, setItemsPerPage] = useState<number>(DEFAULT_ITEMS_PER_PAGE);
  const [layoutMode, setLayoutMode] = useState<'GRID' | 'ROWS'>('GRID');
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const lastScrolledFocusKeyRef = useRef<string>('');
  const focusAppliedSearchRef = useRef<string>(
    (() => {
      const initial = readImageStudioFocusTarget();
      if (!initial) return '';
      const looksLikeUrl = initial.id.startsWith('/') || /^https?:\/\//i.test(initial.id);
      return looksLikeUrl ? (initial.title || initial.id) : initial.id;
    })()
  );

  const [busyRowIds, setBusyRowIds] = useState<Record<string, string>>({});
  const [urlEditor, setUrlEditor] = useState<{ itemId: string; value: string } | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [bulkDeleteConfirm, setBulkDeleteConfirm] = useState<boolean>(false);
  const [isBulkDeleting, setIsBulkDeleting] = useState<boolean>(false);
  const [inspectingItem, setInspectingItem] = useState<UnifiedSiteImageItem | null>(null);
  const [visualPickingItem, setVisualPickingItem] = useState<UnifiedSiteImageItem | null>(null);
  const [previewingLiveItem, setPreviewingLiveItem] = useState<UnifiedSiteImageItem | null>(null);
  const [croppingItem, setCroppingItem] = useState<UnifiedSiteImageItem | null>(null);
  const [autoPatchSourceMode, setAutoPatchSourceMode] = useState<ImageAutoPatchSourceMode>('verified_clean_photo');
  const [showRepatchPanel, setShowRepatchPanel] = useState<boolean>(false);
  const [repatchScope, setRepatchScope] = useState<'ALL' | 'FILTERED'>('ALL');
  const [isSyncingGoogle, setIsSyncingGoogle] = useState<boolean>(false);
  const [isClearingCache, setIsClearingCache] = useState<boolean>(false);
  const [showCompressPanel, setShowCompressPanel] = useState<boolean>(false);
  const [isCompressingWebp, setIsCompressingWebp] = useState<boolean>(false);
  const [compressScope, setCompressScope] = useState<CompressOptimizeScope>('HIGH_RES_AND_NON_WEBP');
  const [compressMaxDim, setCompressMaxDim] = useState<number>(1000);
  const [compressQuality, setCompressQuality] = useState<number>(80);
  const [compressThresholdKB, setCompressThresholdKB] = useState<number>(90);
  const [compressReport, setCompressReport] = useState<CompressOptimizeResult | null>(null);
  const [bannerNotice, setBannerNotice] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
    changedItem?: UnifiedSiteImageItem;
    showChangedTabShortcut?: boolean;
  } | null>(null);
  const [bgSnapshot, setBgSnapshot] = useState<BackgroundAutoFixSnapshot>(() =>
    backgroundAutoFixService.getSnapshot()
  );
  // Keyed by item.id -> exact URL that failed to load, so any new URL immediately clears the broken state
  const [brokenThumbUrls, setBrokenThumbUrls] = useState<Record<string, string>>({});
  const prevBgActiveRef = useRef<boolean>(bgSnapshot.active);

  const sessionChanges = bgSnapshot.sessionChanges;
  const totalDeletedFilesSession = bgSnapshot.totalDeletedFilesSession;
  const bgQueuedSet = useMemo(() => new Set<string>(bgSnapshot.queuedIds), [bgSnapshot.queuedIds]);

  // Local batch upload progress (file -> multiple rows) + Background Auto-Fix progress
  const [localUploadProgress, setLocalUploadProgress] = useState<{
    active: boolean;
    total: number;
    completed: number;
    fixed: number;
    failed: number;
    deletedOld: number;
    currentLabel: string;
  } | null>(null);
  const abortBatchRef = useRef<boolean>(false);

  const batchProgress = bgSnapshot.active
    ? {
        active: true,
        isBackgroundAutoFix: true,
        stopping: bgSnapshot.stopping,
        sourceMode: bgSnapshot.sourceMode,
        forceRepatch: bgSnapshot.forceRepatch,
        total: bgSnapshot.total,
        completed: bgSnapshot.completed,
        fixed: bgSnapshot.fixed,
        failed: bgSnapshot.failed,
        deletedOld: bgSnapshot.deletedOld,
        alibabaFixed: bgSnapshot.alibabaFixed,
        googleFixed: bgSnapshot.googleFixed,
        pickPhotoFixed: bgSnapshot.pickPhotoFixed,
        currentLabel: bgSnapshot.currentLabel
      }
    : localUploadProgress
      ? {
          ...localUploadProgress,
          isBackgroundAutoFix: false,
          stopping: false,
          sourceMode: 'wikimedia_first' as ImageAutoPatchSourceMode,
          forceRepatch: false,
          alibabaFixed: 0,
          googleFixed: 0,
          pickPhotoFixed: 0
        }
      : null;

  // Bulk Upload drawer state
  const [showBulkUploader, setShowBulkUploader] = useState<boolean>(false);
  const [bulkQueue, setBulkQueue] = useState<BulkUploadQueueItem[]>([]);
  const [bulkTargetFilter, setBulkTargetFilter] = useState<string>('');
  const deferredBulkTargetFilter = useDeferredValue(bulkTargetFilter);
  const [isBulkUploading, setIsBulkUploading] = useState<boolean>(false);

  const [dragOverRowId, setDragOverRowId] = useState<string | null>(null);
  const [virtualAliasesMap, setVirtualAliasesMap] = useState<Record<string, string>>({});
  const [serverIntegrityAudit, setServerIntegrityAudit] = useState<{
    duplicateIds: Set<string>;
    duplicateReasonById: Record<string, string>;
    duplicatePeersById: Record<string, Array<{ id: string; title: string; type: SiteImageTargetType }>>;
    missingNoSourceIds: Set<string>;
    badGraphicIds: Set<string>;
    badGraphicReasonById: Record<string, string>;
  }>({
    duplicateIds: new Set(),
    duplicateReasonById: {},
    duplicatePeersById: {},
    missingNoSourceIds: new Set(),
    badGraphicIds: new Set(),
    badGraphicReasonById: {}
  });

  // Single-row & Selected-rows hidden file pickers
  const rowFileInputRef = useRef<HTMLInputElement | null>(null);
  const rowUploadTargetRef = useRef<UnifiedSiteImageItem | null>(null);
  const selectedRowsUploadInputRef = useRef<HTMLInputElement | null>(null);
  const bulkFileInputRef = useRef<HTMLInputElement | null>(null);

  const refreshFromServerRef = useRef(refreshFromServer);
  refreshFromServerRef.current = refreshFromServer;
  const loadInventoryInFlightRef = useRef<Promise<void> | null>(null);

  const loadAllInventory = useCallback(async (forceSync = false) => {
    if (loadInventoryInFlightRef.current) {
      return loadInventoryInFlightRef.current;
    }
    const run = (async () => {
      setIsLoadingInventory(true);
      try {
        if (forceSync) {
          await Promise.allSettled([
            productImageManagerService.syncFromServer(true, false, {
              bypassCooldown: true,
              emitEvenIfUnchanged: true
            }),
            refreshFromServerRef.current()
          ]);
        } else {
        await productImageManagerService.syncFromServer(true, false, {
          bypassCooldown: true,
          emitEvenIfUnchanged: true
        }).catch(() => {});
      }
      // Clear stale broken-thumbnail marks after authoritative server overrides sync in
      setBrokenThumbUrls({});

      const fetchDeletedIds = async () => {
        try {
          const r = await fetch(`/api/v1/admin/site-items/deleted-ids?_t=${Date.now()}`, { cache: 'no-store' });
          if (r.ok) {
            const j = await r.json().catch(() => null);
            if (j?.success) return j;
          }
        } catch {}
        try {
          const r2 = await fetch(`/api.php?action=site_items_deleted_ids&_t=${Date.now()}`, { cache: 'no-store' });
          if (r2.ok) {
            const j2 = await r2.json().catch(() => null);
            if (j2?.success) return j2;
          }
        } catch {}
        return null;
      };

      const [prodRes, rfqRes, snapRes, delRes] = await Promise.allSettled([
        api.getProducts(),
        api.getRfqs(),
        fetch(`/data/fullCatalogSnapshot.json?_t=${Date.now()}`, { cache: 'no-store' })
          .then(r => (r.ok ? r.json() : null))
          .catch(() => null),
        fetchDeletedIds()
      ]);

      // Fetch alias map & server integrity audit non-blockingly so slow disk audits never delay card display
      void fetch(`/data/virtual-image-aliases.json?_t=${Date.now()}`, { cache: 'no-store' })
        .then(r => (r.ok ? r.json() : null))
        .catch(() =>
          fetch(`/assets/uploads/virtual-image-aliases.json?_t=${Date.now()}`, { cache: 'no-store' })
            .then(r => (r.ok ? r.json() : null))
            .catch(() => null)
        )
        .then(aliasVal => {
          if (aliasVal && typeof aliasVal === 'object') {
            setVirtualAliasesMap(aliasVal as Record<string, string>);
          }
        });

      void fetch(`/api/v1/admin/site-images/audit-integrity?_t=${Date.now()}`, { cache: 'no-store' })
        .then(r => (r.ok ? r.json() : null))
        .catch(() => null)
        .then(integrityVal => {
          if (integrityVal?.success) {
            setServerIntegrityAudit({
              duplicateIds: new Set<string>(Array.isArray(integrityVal.duplicateIds) ? integrityVal.duplicateIds : []),
              duplicateReasonById:
                integrityVal.duplicateReasonById && typeof integrityVal.duplicateReasonById === 'object'
                  ? integrityVal.duplicateReasonById
                  : {},
              duplicatePeersById:
                integrityVal.duplicatePeersById && typeof integrityVal.duplicatePeersById === 'object'
                  ? integrityVal.duplicatePeersById
                  : {},
              missingNoSourceIds: new Set<string>(Array.isArray(integrityVal.missingNoSourceIds) ? integrityVal.missingNoSourceIds : []),
              badGraphicIds: new Set<string>(
                Array.isArray(integrityVal.badGraphicOrScreenshotIds)
                  ? integrityVal.badGraphicOrScreenshotIds
                  : []
              ),
              badGraphicReasonById:
                integrityVal.badGraphicReasonById && typeof integrityVal.badGraphicReasonById === 'object'
                  ? integrityVal.badGraphicReasonById
                  : {}
            });
          }
        });

      if (delRes.status === 'fulfilled' && delRes.value?.success) {
        if (Array.isArray(delRes.value.deletedProductIds)) {
          syncDeletedProductIdsFromServer(delRes.value.deletedProductIds);
        }
        if (Array.isArray(delRes.value.deletedRfqIds)) {
          syncDeletedRfqIdsFromServer(delRes.value.deletedRfqIds);
        }
      }

      const deletedProdSet = getDeletedProductIdsSet();
      const deletedRfqSet = getDeletedRfqIdsSet();
      const isProdDeleted = (rawId: string) => {
        const s = String(rawId || '').trim();
        const stripped = s.replace(/^prod-db-/i, '');
        return deletedProdSet.has(s) || deletedProdSet.has(stripped) || deletedProdSet.has(`prod-db-${stripped}`);
      };
      const isRfqDeleted = (rawId: string) => {
        const s = String(rawId || '').trim();
        const stripped = s.replace(/^rfq-/i, '');
        return deletedRfqSet.has(s) || deletedRfqSet.has(stripped) || deletedRfqSet.has(`rfq-${stripped}`);
      };

      const snapItems: any[] =
        snapRes.status === 'fulfilled' && snapRes.value
          ? Array.isArray(snapRes.value)
            ? snapRes.value
            : Array.isArray(snapRes.value.items)
              ? snapRes.value.items
              : Array.isArray(snapRes.value.records)
                ? snapRes.value.records
                : []
          : [];

      const mergedProdMap = new Map<string, Product>();
      if (prodRes.status === 'fulfilled' && Array.isArray(prodRes.value)) {
        for (const p of prodRes.value) {
          const pid = String(p?.id || '').trim();
          if (pid && !isProdDeleted(pid)) mergedProdMap.set(pid, p);
        }
      }
      for (const p of MOCK_PRODUCTS) {
        const pid = String(p?.id || '').trim();
        if (pid && !isProdDeleted(pid) && !mergedProdMap.has(pid)) {
          mergedProdMap.set(pid, p);
        }
      }
      for (const s of snapItems) {
        if (!s?.id || s.type === 'RFQ' || s.type === 'CATEGORY') continue;
        const sid = String(s.id).trim();
        if (!sid || isProdDeleted(sid) || mergedProdMap.has(sid)) continue;
        const imgUrl = String(s.image_url || s.image || s.images?.[0] || '').trim();
        mergedProdMap.set(sid, {
          id: sid,
          title: String(s.title || sid),
          category: String(s.category || 'General Trade'),
          subCategory: String(s.subCategory || ''),
          images: imgUrl ? [imgUrl] : [],
          description: String(s.description || s.title || '')
        } as Product);
      }
      for (const lp of getSavedLiveProducts()) {
        const lpid = String(lp?.id || '').trim();
        if (lpid && !isProdDeleted(lpid) && !mergedProdMap.has(lpid)) {
          mergedProdMap.set(lpid, lp);
        }
      }
      setProducts(Array.from(mergedProdMap.values()));

      const mergedRfqMap = new Map<string, RfqRequirement>();
      if (rfqRes.status === 'fulfilled' && Array.isArray(rfqRes.value)) {
        for (const r of rfqRes.value) {
          const rid = String(r?.id || '').trim();
          if (rid && !isRfqDeleted(rid)) mergedRfqMap.set(rid, r);
        }
      }
      for (const r of MOCK_RFQS) {
        const rid = String(r?.id || '').trim();
        if (rid && !isRfqDeleted(rid) && !mergedRfqMap.has(rid)) {
          mergedRfqMap.set(rid, r);
        }
      }
      for (const s of snapItems) {
        if (!s?.id || s.type !== 'RFQ') continue;
        const sid = String(s.id).trim();
        if (!sid || isRfqDeleted(sid) || mergedRfqMap.has(sid)) continue;
        const imgUrl = String(s.image_url || s.image || s.images?.[0] || '').trim();
        mergedRfqMap.set(sid, {
          id: sid,
          productName: String(s.title || s.productName || sid),
          category: String(s.category || 'Buy Lead'),
          specifications: String(s.specifications || s.description || s.details || '').trim(),
          description: String(s.description || s.specifications || '').trim(),
          image: imgUrl,
          images: imgUrl ? [imgUrl] : []
        } as unknown as RfqRequirement);
      }
      setRfqs(Array.from(mergedRfqMap.values()));
      setBrokenThumbUrls({});
      setStateVersion(v => v + 1);
      } finally {
        setIsLoadingInventory(false);
        loadInventoryInFlightRef.current = null;
      }
    })();
    loadInventoryInFlightRef.current = run;
    return run;
  }, []);

  useEffect(() => {
    void loadAllInventory(true);
    void backgroundAutoFixService.pollServerJobOnce();
    const unsubBg = backgroundAutoFixService.subscribe(snap => {
      const wasActive = prevBgActiveRef.current;
      prevBgActiveRef.current = snap.active;
      setBgSnapshot(snap);
      setStateVersion(v => v + 1);
      if (wasActive && !snap.active) {
        // Force fresh authoritative server sync whenever a background batch finishes or stops
        void loadAllInventory(true);
      }
      if (!snap.active && snap.lastCompletedNotice) {
        const n = snap.lastCompletedNotice;
        if (Date.now() - n.at < 15 * 60 * 1000) {
          setBannerNotice(prev => {
            if (prev?.text === n.text) return prev;
            return {
              type: n.type,
              text: n.text,
              showChangedTabShortcut: n.fixed > 0
            };
          });
        }
      }
    });
    let imageEventTimer: number | null = null;
    const onImageEvent = () => {
      if (imageEventTimer !== null) return;
      imageEventTimer = window.setTimeout(() => {
        imageEventTimer = null;
        setStateVersion(v => v + 1);
      }, 250);
    };
    window.addEventListener('tradeheaven_product_images_updated', onImageEvent);
    window.addEventListener('tradeheaven_product_image_saved', onImageEvent);
    const onFocusStudioItem = (e: Event) => {
      const custom = e as CustomEvent<ImageStudioFocusTarget>;
      const incoming = custom?.detail?.id
        ? { ...custom.detail, ts: custom.detail.ts || Date.now() }
        : readImageStudioFocusTarget();
      if (!incoming) return;
      const looksLikeUrl = incoming.id.startsWith('/') || /^https?:\/\//i.test(incoming.id);
      const nextSearch = looksLikeUrl ? (incoming.title || incoming.id) : incoming.id;
      lastScrolledFocusKeyRef.current = '';
      focusAppliedSearchRef.current = nextSearch;
      setFocusTarget(incoming);
      setFocusedResolvedId('');
      setScopeFilter('ALL');
      setCurrentPage(1);
      setInspectingItem(null);
      setVisualPickingItem(null);
      setCroppingItem(null);
      setUrlEditor(null);
      setSearchQuery(nextSearch);
    };
    window.addEventListener(FOCUS_IMAGE_STUDIO_ITEM_EVENT, onFocusStudioItem);
    return () => {
      if (imageEventTimer !== null) window.clearTimeout(imageEventTimer);
      unsubBg();
      window.removeEventListener('tradeheaven_product_images_updated', onImageEvent);
      window.removeEventListener('tradeheaven_product_image_saved', onImageEvent);
      window.removeEventListener(FOCUS_IMAGE_STUDIO_ITEM_EVENT, onFocusStudioItem);
    };
  }, [loadAllInventory]);

  // Build unified inventory across the ENTIRE website with exact live site locations
  const allItems = useMemo<UnifiedSiteImageItem[]>(() => {
    const imgState = productImageManagerService.getState();
    const overrides = imgState.overrides || {};
    const clearedImageIdsSet = new Set<string>(
      Array.isArray(imgState.clearedImageIds) ? imgState.clearedImageIds : []
    );
    const rawList: Array<Omit<UnifiedSiteImageItem, 'status' | 'statusDetail'>> = [];
    const seenIds = new Set<string>();

    const parseUpdatedMs = (ov: any, id: string): number => {
      const ses = sessionChanges[id]?.changedAt || 0;
      const imgTs = Number(ov?.imageUpdatedAt || 0);
      const isoTs = ov?.updatedAt ? Date.parse(String(ov.updatedAt)) || 0 : 0;
      return Math.max(ses, imgTs, isoTs);
    };

    const pinnedProductSet = new Set<string>(
      Array.isArray(siteContent?.homepageDisplayConfig?.pinnedProductIds)
        ? siteContent.homepageDisplayConfig.pinnedProductIds
        : []
    );
    const hiddenProductSet = new Set<string>(
      Array.isArray(siteContent?.homepageDisplayConfig?.hiddenProductIds)
        ? siteContent.homepageDisplayConfig.hiddenProductIds
        : []
    );
    const homepageProductCount = Math.max(
      12,
      Number(siteContent?.homepageDisplayConfig?.sectionLayouts?.featuredProducts?.itemCount || 12)
    );
    const topHomepageProductIds = new Set<string>(pinnedProductSet);
    for (const p of products) {
      if (topHomepageProductIds.size >= homepageProductCount) break;
      if (p?.id && !hiddenProductSet.has(p.id)) {
        topHomepageProductIds.add(p.id);
      }
    }

    const pushRaw = (entry: Omit<UnifiedSiteImageItem, 'status' | 'statusDetail'>) => {
      if (!entry.id || seenIds.has(entry.id)) return;
      seenIds.add(entry.id);
      rawList.push(entry);
    };

    // 1. Hero Slides & Core Site Banners / Brand Assets
    const heroSlides = Array.isArray(siteContent?.homepage?.heroSlides)
      ? siteContent.homepage.heroSlides
      : [];
    heroSlides.forEach((slide, idx) => {
      const id = String(slide?.id || `hero-slide-${idx + 1}`).trim();
      const ov = overrides[id];
      const base = cleanBaseUrl(slide?.image);
      const current = cleanBaseUrl(ov?.primary || (clearedImageIdsSet.has(id) ? '' : slide?.image));
      const changedAtMs = parseUpdatedMs(ov, id);
      pushRaw({
        id,
        type: 'HERO_SLIDE',
        title: slide?.title || `Hero Slide #${idx + 1}`,
        category: 'Homepage Hero Carousel',
        baseUrl: base,
        currentUrl: current,
        updatedAt: ov?.updatedAt,
        changedAtMs,
        isChangedLive: Boolean(sessionChanges[id] || (ov?.primary && changedAtMs > 0)),
        sessionAction: sessionChanges[id]?.action,
        siteLocationLabel: `Homepage → Hero Banner Carousel (Slide #${idx + 1})`,
        liveRouteView: 'HOMEPAGE',
        liveHref: '/?view=HOMEPAGE',
        isOnHomepage: true
      });
    });

    const coreSiteAssetSlots: Array<{
      id: string;
      title: string;
      category: string;
      fieldPath: string;
      locationLabel: string;
      routeView: ActiveView;
      liveHref: string;
    }> = [
      { id: 'site-hero-bg', title: 'Homepage Main Hero Background', category: 'Homepage Banner', fieldPath: 'homepage.heroBgImage', locationLabel: 'Homepage → Top Hero Banner Background', routeView: 'HOMEPAGE', liveHref: '/?view=HOMEPAGE' },
      { id: 'site-onboarding-banner', title: 'Homepage Partner Onboarding Banner', category: 'Homepage Banner', fieldPath: 'homepage.onboardingBannerImage', locationLabel: 'Homepage → Partner Onboarding Section', routeView: 'HOMEPAGE', liveHref: '/?view=HOMEPAGE' },
      { id: 'site-brand-logo', title: 'Header & Footer Brand Logo', category: 'Global Brand', fieldPath: 'brand.logoUrl', locationLabel: 'Global Header & Footer (All Pages)', routeView: 'HOMEPAGE', liveHref: '/?view=HOMEPAGE' },
      { id: 'site-products-banner', title: 'Products Directory Header Banner', category: 'Directory Banner', fieldPath: 'productsDirectory.bannerImage', locationLabel: 'Products Catalog Page → Top Banner', routeView: 'PRODUCT_DIRECTORY', liveHref: '/?view=PRODUCT_DIRECTORY' },
      { id: 'site-buyleads-banner', title: 'Buy Leads & RFQs Header Banner', category: 'Directory Banner', fieldPath: 'buyLeads.bannerImage', locationLabel: 'Buy Leads & RFQs Page → Top Banner', routeView: 'BUY_LEADS', liveHref: '/?view=BUY_LEADS' },
      { id: 'site-suppliers-banner', title: 'Verified Suppliers Header Banner', category: 'Directory Banner', fieldPath: 'suppliersDirectory.bannerImage', locationLabel: 'Verified Suppliers Page → Top Banner', routeView: 'SUPPLIERS_DIRECTORY', liveHref: '/?view=SUPPLIERS_DIRECTORY' },
      { id: 'site-post-rfq-banner', title: 'Post Buying Request Banner', category: 'Page Banner', fieldPath: 'postBuyingRequest.bannerImage', locationLabel: 'Post Buy Requirement Page → Header Banner', routeView: 'POST_BUY_REQUIREMENT', liveHref: '/?view=POST_BUY_REQUIREMENT' },
      { id: 'site-post-offer-banner', title: 'Post Sell Offer Banner', category: 'Page Banner', fieldPath: 'postSellOffer.bannerImage', locationLabel: 'Post Sell Offer Page → Header Banner', routeView: 'POST_SELL_OFFER', liveHref: '/?view=POST_SELL_OFFER' },
      { id: 'site-membership-banner', title: 'Premium Membership Banner', category: 'Page Banner', fieldPath: 'membership.bannerImage', locationLabel: 'Premium Membership Page → Header Banner', routeView: 'PREMIUM_MEMBERSHIP', liveHref: '/?view=PREMIUM_MEMBERSHIP' },
      { id: 'site-escrow-banner', title: 'Trade Assurance & Settlement Banner', category: 'Page Banner', fieldPath: 'escrow.bannerImage', locationLabel: 'Trade Assurance & Mediator Page → Header Banner', routeView: 'MEDIATOR_ENGINE', liveHref: '/?view=MEDIATOR_ENGINE' }
    ];

    for (const slot of coreSiteAssetSlots) {
      const fieldUrl = getNestedString(siteContent, slot.fieldPath);
      const ov = overrides[slot.id];
      const fieldIsStalePlaceholder = Boolean(
        fieldUrl && (isGenericOrPlaceholderImageUrl(fieldUrl) || (slot.id !== 'site-brand-logo' && /tradeheaven_317b5f4c/i.test(fieldUrl)))
      );
      const current = cleanBaseUrl(
        ov?.primary || (clearedImageIdsSet.has(slot.id) ? '' : (fieldIsStalePlaceholder ? '' : fieldUrl) || fieldUrl)
      );
      const changedAtMs = parseUpdatedMs(ov, slot.id);
      pushRaw({
        id: slot.id,
        type: 'SITE_ASSET',
        title: slot.title,
        category: slot.category,
        fieldPath: slot.fieldPath,
        baseUrl: cleanBaseUrl(fieldUrl),
        currentUrl: current,
        updatedAt: ov?.updatedAt,
        changedAtMs,
        isChangedLive: Boolean(sessionChanges[slot.id] || (ov?.primary && changedAtMs > 0)),
        sessionAction: sessionChanges[slot.id]?.action,
        siteLocationLabel: slot.locationLabel,
        liveRouteView: slot.routeView,
        liveHref: slot.liveHref,
        isOnHomepage: slot.routeView === 'HOMEPAGE'
      });
    }

    // 2. Homepage Categories / Procurement Sectors
    const siteCats = Array.isArray(siteContent?.homepage?.categoriesList)
      ? siteContent.homepage.categoriesList
      : [];
    const catList = siteCats.length > 0
      ? siteCats
      : (CATEGORIES_TREE || []).map(c => ({ id: c.id, name: c.name, image: c.image || '' }));

    for (const cat of catList) {
      const id = String(cat?.id || '').trim();
      if (!id) continue;
      const ov = overrides[id];
      const current = cleanBaseUrl(ov?.primary || (clearedImageIdsSet.has(id) ? '' : cat?.image));
      const changedAtMs = parseUpdatedMs(ov, id);
      pushRaw({
        id,
        type: 'CATEGORY',
        title: cat.name || id,
        category: 'Procurement Sector',
        baseUrl: cleanBaseUrl(cat.image),
        currentUrl: current,
        updatedAt: ov?.updatedAt,
        changedAtMs,
        isChangedLive: Boolean(sessionChanges[id] || (ov?.primary && changedAtMs > 0)),
        sessionAction: sessionChanges[id]?.action,
        siteLocationLabel: 'Homepage → Procurement Sectors & Category Menu',
        liveRouteView: 'HOMEPAGE',
        liveHref: '/?view=HOMEPAGE',
        isOnHomepage: true
      });
    }

    // 3. All Products
    for (const prod of products) {
      const id = String(prod?.id || '').trim();
      if (!id) continue;
      const ov = overrides[id];
      const base = cleanBaseUrl(prod.images?.[0] || (prod as any).image);
      const current = cleanBaseUrl(ov?.primary || (clearedImageIdsSet.has(id) ? '' : base));
      const changedAtMs = parseUpdatedMs(ov, id);
      const onHomepage = topHomepageProductIds.has(id);
      pushRaw({
        id,
        type: 'PRODUCT',
        title: prod.title || id,
        category: prod.category || 'General Trade',
        specifications: String(prod.description || (prod as any).specifications || '').trim() || undefined,
        baseUrl: base,
        currentUrl: current,
        updatedAt: ov?.updatedAt,
        changedAtMs,
        isChangedLive: Boolean(sessionChanges[id] || (ov?.primary && changedAtMs > 0)),
        sessionAction: sessionChanges[id]?.action,
        siteLocationLabel: onHomepage
          ? 'Homepage → Featured Products · Products Catalog'
          : `Products Catalog → ${prod.category || 'All Products'} · Product Detail`,
        liveRouteView: onHomepage ? 'HOMEPAGE' : 'PRODUCT_DIRECTORY',
        liveHref: `/?view=PRODUCT_DIRECTORY&product=${encodeURIComponent(id)}`,
        isOnHomepage: onHomepage
      });
    }

    // 4. All Buy Leads / RFQs
    for (const rfq of rfqs) {
      const id = String(rfq?.id || '').trim();
      if (!id) continue;
      const ov = overrides[id];
      const base = cleanBaseUrl((rfq as any).image || (rfq as any).images?.[0]);
      const current = cleanBaseUrl(ov?.primary || (clearedImageIdsSet.has(id) ? '' : base));
      const changedAtMs = parseUpdatedMs(ov, id);
      const rfqSpecs = [
        (rfq as any).specifications,
        rfq.detailedRequirements,
        rfq.detailedDescription,
        (rfq as any).description
      ]
        .map(v => String(v || '').trim())
        .filter(Boolean)
        .join(' | ');
      pushRaw({
        id,
        type: 'RFQ',
        title: rfq.productName || (rfq as any).title || id,
        category: rfq.category || 'Buy Lead',
        specifications: rfqSpecs || undefined,
        baseUrl: base,
        currentUrl: current,
        updatedAt: ov?.updatedAt,
        changedAtMs,
        isChangedLive: Boolean(sessionChanges[id] || (ov?.primary && changedAtMs > 0)),
        sessionAction: sessionChanges[id]?.action,
        siteLocationLabel: 'Buy Leads Directory & Homepage Recent RFQs',
        liveRouteView: 'BUY_LEADS',
        liveHref: `/?view=BUY_LEADS&rfq=${encodeURIComponent(id)}`,
        isOnHomepage: false
      });
    }

    // 5. Ensure any dynamic/contextual clicked card from the storefront (e.g. rfq-mkt-* or contextual cards) is editable 1-to-1 immediately
    if (focusTarget?.id) {
      const fId = String(focusTarget.id).trim();
      const fLower = fId.toLowerCase();
      const fStripped = fId.replace(/^prod-db-/i, '').toLowerCase();
      const looksLikeUrl = fId.startsWith('/') || /^https?:\/\//i.test(fId);
      const alreadyInList =
        looksLikeUrl ||
        rawList.some(
          r =>
            r.id === fId ||
            r.id.toLowerCase() === fLower ||
            (fStripped && r.id.replace(/^prod-db-/i, '').toLowerCase() === fStripped)
        );
      if (!alreadyInList) {
        const ov = overrides[fId];
        const fType: SiteImageTargetType =
          focusTarget.type === 'CATEGORY' ||
          focusTarget.type === 'RFQ' ||
          focusTarget.type === 'HERO_SLIDE' ||
          focusTarget.type === 'SITE_ASSET'
            ? focusTarget.type
            : 'PRODUCT';
        const base = cleanBaseUrl(focusTarget.currentUrl);
        const current = cleanBaseUrl(ov?.primary || (clearedImageIdsSet.has(fId) ? '' : base));
        const changedAtMs = parseUpdatedMs(ov, fId);
        pushRaw({
          id: fId,
          type: fType,
          title: focusTarget.title || fId,
          category: focusTarget.category || (fType === 'RFQ' ? 'Buy Lead' : 'General Trade'),
          baseUrl: base,
          currentUrl: current,
          updatedAt: ov?.updatedAt,
          changedAtMs,
          isChangedLive: Boolean(sessionChanges[fId] || (ov?.primary && changedAtMs > 0)),
          sessionAction: sessionChanges[fId]?.action,
          fieldPath: focusTarget.fieldPath,
          siteLocationLabel:
            focusTarget.siteLocationLabel ||
            (fType === 'RFQ' ? 'Buyer RFQ Showcase' : 'Marketplace Catalog'),
          liveRouteView: fType === 'RFQ' ? 'BUY_LEADS' : fType === 'PRODUCT' ? 'PRODUCT_DIRECTORY' : 'HOMEPAGE',
          liveHref:
            focusTarget.liveHref ||
            (fType === 'RFQ'
              ? `/?view=BUY_LEADS&rfq=${encodeURIComponent(fId)}`
              : fType === 'PRODUCT'
                ? `/?view=PRODUCT_DIRECTORY&product=${encodeURIComponent(fId)}`
                : '/'),
          isOnHomepage: true
        });
      }
    }

    // Resolve canonical master filename (via ov.masterUrl or virtualAliasesMap) for EVERY local upload — never bypassed by sourceUrl!
    const resolveCanonicalMasterUrl = (itemId: string, rawUrl: string): string => {
      const cleanU = String(rawUrl || '').split('?')[0].split('#')[0].trim();
      if (!cleanU || !cleanU.startsWith('/assets/uploads/')) return cleanU;
      const ov = overrides[itemId] as any;
      if (typeof ov?.masterUrl === 'string' && ov.masterUrl.trim().startsWith('/assets/uploads/')) {
        return ov.masterUrl.trim().split('?')[0];
      }
      let cur = cleanU.slice('/assets/uploads/'.length);
      let hops = 0;
      while (virtualAliasesMap[cur] && hops < 8) {
        cur = String(virtualAliasesMap[cur]).split('/').pop() || cur;
        hops++;
      }
      return `/assets/uploads/${cur}`;
    };

    // Track ALL 5 independent duplicate dimensions simultaneously so sourceUrl NEVER masks byte-identical or visually identical images!
    const urlUsageCount = new Map<string, number>();
    const masterUsageCount = new Map<string, number>();
    const sourceUrlUsageCount = new Map<string, number>();
    const contentHashUsageCount = new Map<string, number>();
    const pixelHashUsageCount = new Map<string, number>();
    for (const item of rawList) {
      if (item.type === 'SITE_ASSET' || item.type === 'HERO_SLIDE') continue;
      if (item.currentUrl && !isGenericOrPlaceholderImageUrl(item.currentUrl)) {
        const cleanU = item.currentUrl.split('?')[0].trim();
        urlUsageCount.set(cleanU, (urlUsageCount.get(cleanU) || 0) + 1);
        const masterU = resolveCanonicalMasterUrl(item.id, cleanU);
        if (masterU) {
          masterUsageCount.set(masterU, (masterUsageCount.get(masterU) || 0) + 1);
        }
        const ov = overrides[item.id] as any;
        const srcU = typeof ov?.sourceUrl === 'string' ? ov.sourceUrl.trim().split('#')[0] : '';
        if (srcU && /^https?:\/\//i.test(srcU)) {
          sourceUrlUsageCount.set(srcU, (sourceUrlUsageCount.get(srcU) || 0) + 1);
        }
        const cHash = String(
          ov?.imageContentHash ||
          productImageManagerService.getCachedContentHash(item.id) ||
          productImageManagerService.getCachedContentHash(cleanU) ||
          ''
        ).trim();
        if (cHash && cHash.length >= 12) {
          contentHashUsageCount.set(cHash, (contentHashUsageCount.get(cHash) || 0) + 1);
        }
        const pxHash = String(ov?.pixelHash || '').trim();
        if (pxHash && pxHash.length >= 12) {
          pixelHashUsageCount.set(pxHash, (pixelHashUsageCount.get(pxHash) || 0) + 1);
        }
      }
    }

    const isClientCrossCategoryMismatch = (url: string, title: string, category: string): boolean => {
      if (!url) return false;
      const ul = url.toLowerCase();
      const tj = `${title || ''} ${category || ''}`.toLowerCase();
      if (
        ul.includes('en590-10ppm-jp54-refined-petroleum-p--1795610446999') ||
        ul.includes('auto-jet-fuel-vs-oil-prices-02e400533d01') ||
        ul.includes('auto-bulk-espo-blend-crude-oil-china-orig-6dff2a20dd5a')
      ) {
        return true;
      }
      if (/auto-automotive-electric-vehicles/i.test(ul) && !/(automotive|electric\s*vehicle|car|ev\b|auto)/i.test(tj)) return true;
      if (ul.includes('abc-dry-chemical') && !/(fire|extinguisher|abc|safety)/i.test(tj)) return true;
      if (ul.includes('oem-specification-accounting') && !/(accounting|financial|banking|software)/i.test(tj)) return true;
      if (ul.includes('industrial-ball-bearings-frozen-shri') && !/(bearing|shrimp)/i.test(tj)) return true;
      if (/(monocrystalli|solar[-_]?panel|photovoltaic|category-renewable-solar|renewable[-_]?energy[-_]?solar)/i.test(ul) && (/\b(?:diesel|en\s*590|en590|ulsd|fuel|petroleum|crude|bitumen|coal)\b/i.test(tj) || !/(solar|photovoltaic|\bpv\b|monocrystalline|panel|renewable|germanium|wafer|infrared|inverter|battery)/i.test(tj))) return true;
      if ((ul.includes('black-jade') || ul.includes('raw-stone')) && (!/(jade|cabochon|nephrite|gem|gemstone|crystal)/i.test(tj) || /(quartz|slab|tile|building|construction|cement)/i.test(tj))) return true;
      if ((ul.includes('5-axis-cnc') || ul.includes('cnc-milling')) && !/(cnc|milling|lathe|machining|tooling)/i.test(tj)) return true;
      if ((ul.includes('medical-ipl') || ul.includes('photorejuvenation')) && !/(ipl|photorejuvenation|laser\s*machine|aesthetic\s*machine|hair\s*removal)/i.test(tj)) return true;
      if (/(leather[_-]belt|cowhide|cowh-|verified-belt)/i.test(ul) && (!/(leather|cowhide|hide|footwear|shoe|handbag|wallet|saddle|belt)/i.test(tj) || /(conveyor|abaya|agriculture|wheat|rice|scrap)/i.test(tj))) return true;
      if (/(used-shoes|clothing-bales|winter-coat|vintage-denim|summer-clothing)/i.test(ul) && !/(cloth|apparel|garment|shoe|footwear|denim|coat|fashion|textile|fabric|bale|secondhand|used\s*cloth)/i.test(tj)) return true;
      if (/(tyre-scraps|rubber-offcut)/i.test(ul) && !/(scrap|tyre|tire|rubber|waste|recycl|polymer|plastic|crumb)/i.test(tj)) return true;
      if (/(deformed-reinforcing-steel-rebar|deformed-steel-rebar|steel-rebar)/i.test(ul) && !/(rebar|steel|iron|metal|billet|coil|bar|rod|building|construction|cement|hardware|elevator|escalator|scaffold)/i.test(tj)) return true;
      if (/(paper-shredder|paper-trimmers|a4-copy-paper)/i.test(ul) && !/(paper|stationery|office|print|book|packaging|carton|box|notebook|pulp|shredder|envelope)/i.test(tj)) return true;
      if (/(copper-wire|copper-cathode|copper-powder)/i.test(ul) && !/(copper|wire|cable|metal|scrap|cathode|ingot|mining|mineral|alloy|brass|aluminum)/i.test(tj)) return true;
      if (/(pet-coke|pet-flakes|pet-resin|hdpe-lldpe)/i.test(ul) && /(pet\s*cloth|dog|cat|puppy|kitten|pet\s*bed|pet\s*toy|pet\s*food)/i.test(tj)) return true;
      if (/(ash-wood|wood-briquettes|biochar|timber|lumber|bamboo-toothpicks)/i.test(ul) && /(baby|infant|toddler|booties|shoes|footwear|glass|ceramic|apparel|clothing|pet)/i.test(tj)) return true;
      if (/(steel-rails|r50-r65)/i.test(ul) && !/(rail|steel|iron|track|railway|metal|metallurgy|construction)/i.test(tj)) return true;
      if (/(soybean-oil)/i.test(ul) && /(petroleum|crude\s*oil|diesel|fuel|lubricant|bitumen)/i.test(tj)) return true;
      if (/(avocado|strawberry|apricot|mango|banana|chicken|egg|coffee|tea|turmeric|cardamom|jasmine-rice|basmati|cashew|sunflower|soybean|corn-maize|sugar-free|fruit-jam|vanilla|broccoli|asparagus)/i.test(ul) && !/(food|fruit|jam|spread|meat|poultry|chicken|egg|rice|grain|spice|tea|coffee|oil|agri|agriculture|nut|cashew|corn|maize|soy|sugar|vegetable|produce|seed|bean)/i.test(tj)) return true;
      return false;
    };

    return rawList.map(item => {
      const u = item.currentUrl;
      const cleanU = String(u || '').split('?')[0].trim();
      const ov = overrides[item.id] as any;
      const isManualUpload = Boolean(ov && u && ov.updatedBy === 'admin-manual');
      const isManualOrLocked = Boolean(
        ov &&
        u &&
        (ov.locked === true || ov.serverVerified === true || ov.updatedBy === 'admin-manual')
      );

      const isThumbMarkedBroken = Boolean(u && brokenThumbUrls[item.id] === u);
      const isMissingOnServerNoSource =
        item.type !== 'SITE_ASSET' &&
        item.type !== 'HERO_SLIDE' &&
        !sessionChanges[item.id] &&
        serverIntegrityAudit.missingNoSourceIds.has(item.id);
      const isBadGraphicOrScreenshot =
        item.type !== 'SITE_ASSET' &&
        item.type !== 'HERO_SLIDE' &&
        !sessionChanges[item.id] &&
        serverIntegrityAudit.badGraphicIds.has(item.id);
      const isOptionalEmptySiteAsset = item.type === 'SITE_ASSET' && !u;
      const isMismatched =
        item.type !== 'SITE_ASSET' &&
        item.type !== 'HERO_SLIDE' &&
        isClientCrossCategoryMismatch(cleanU, item.title, item.category);
      if (
        !isOptionalEmptySiteAsset &&
        (!u ||
          isThumbMarkedBroken ||
          isMissingOnServerNoSource ||
          isBadGraphicOrScreenshot ||
          isMismatched ||
          isGenericOrPlaceholderImageUrl(u) ||
          isSyntheticSpecCardOrPlaceholder(u) ||
          /^https?:\/\//i.test(u))
      ) {
        return {
          ...item,
          isManualUpload,
          status: 'NEEDS_FIX' as const,
          statusDetail: !u
            ? 'Missing image'
            : isThumbMarkedBroken || isMissingOnServerNoSource
              ? 'Broken / missing file on server'
              : isBadGraphicOrScreenshot
                ? serverIntegrityAudit.badGraphicReasonById[item.id] || 'Synthetic spec card or UI screenshot'
                : isMismatched
                  ? 'Cross-category subject mismatch'
                  : isGenericOrPlaceholderImageUrl(u) || isSyntheticSpecCardOrPlaceholder(u)
                    ? 'Placeholder / synthetic card image'
                    : 'External URL (not stored on server)'
        };
      }

      const masterU = resolveCanonicalMasterUrl(item.id, cleanU);
      const ovSrc = typeof ov?.sourceUrl === 'string' ? ov.sourceUrl.trim().split('#')[0] : '';
      const cHash = String(
        ov?.imageContentHash ||
        productImageManagerService.getCachedContentHash(item.id) ||
        productImageManagerService.getCachedContentHash(cleanU) ||
        ''
      ).trim();
      const pxHash = String(ov?.pixelHash || '').trim();
      const dupCount = Math.max(
        urlUsageCount.get(cleanU) || 0,
        masterU ? (masterUsageCount.get(masterU) || 0) : 0,
        ovSrc ? (sourceUrlUsageCount.get(ovSrc) || 0) : 0,
        cHash && cHash.length >= 12 ? (contentHashUsageCount.get(cHash) || 0) : 0,
        pxHash && pxHash.length >= 12 ? (pixelHashUsageCount.get(pxHash) || 0) : 0
      );
      const serverFlaggedDup =
        item.type !== 'SITE_ASSET' &&
        item.type !== 'HERO_SLIDE' &&
        !sessionChanges[item.id] &&
        serverIntegrityAudit.duplicateIds.has(item.id);
      if (
        item.type !== 'SITE_ASSET' &&
        item.type !== 'HERO_SLIDE' &&
        (dupCount > 1 || serverFlaggedDup)
      ) {
        return {
          ...item,
          isManualUpload,
          status: 'DUPLICATE' as const,
          statusDetail:
            dupCount > 1
              ? `Shared across ${dupCount} records`
              : serverIntegrityAudit.duplicateReasonById[item.id] || 'Duplicate image detected on server'
        };
      }

      return {
        ...item,
        isManualUpload,
        status: 'VERIFIED' as const,
        statusDetail: item.sessionAction
          ? `Changed live (${item.sessionAction === 'AUTO_FIX' ? 'Auto-Fix' : item.sessionAction === 'URL' ? 'URL' : 'Upload'})`
          : isManualOrLocked
            ? 'Saved & locked on server'
            : 'Verified local image'
      };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [products, rfqs, siteContent, stateVersion, sessionChanges, brokenThumbUrls, virtualAliasesMap, serverIntegrityAudit, focusTarget]);

  const duplicatePeersByUrl = useMemo(() => {
    const overrides = productImageManagerService.getState().overrides || {};
    const byKey = new Map<string, Array<{ id: string; title: string; type: SiteImageTargetType; url: string }>>();
    const addKey = (k: string, member: { id: string; title: string; type: SiteImageTargetType; url: string }) => {
      if (!k) return;
      const list = byKey.get(k) || [];
      list.push(member);
      byKey.set(k, list);
    };
    for (const it of allItems) {
      if (it.type === 'SITE_ASSET' || it.type === 'HERO_SLIDE' || !it.currentUrl) continue;
      const ov = overrides[it.id] as any;
      const srcU = typeof ov?.sourceUrl === 'string' ? ov.sourceUrl.trim().split('#')[0] : '';
      const cleanU = it.currentUrl.split('?')[0].trim();
      const hash = String(
        ov?.imageContentHash ||
        productImageManagerService.getCachedContentHash(it.id) ||
        productImageManagerService.getCachedContentHash(cleanU) ||
        ''
      ).trim();
      const pxHash = String(ov?.pixelHash || '').trim();
      let masterU = cleanU;
      if (cleanU.startsWith('/assets/uploads/')) {
        if (typeof ov?.masterUrl === 'string' && ov.masterUrl.trim().startsWith('/assets/uploads/')) {
          masterU = ov.masterUrl.trim().split('?')[0];
        } else {
          let cur = cleanU.slice('/assets/uploads/'.length);
          let hops = 0;
          while (virtualAliasesMap[cur] && hops < 8) {
            cur = String(virtualAliasesMap[cur]).split('/').pop() || cur;
            hops++;
          }
          masterU = `/assets/uploads/${cur}`;
        }
      }
      const member = { id: it.id, title: it.title, type: it.type, url: it.currentUrl };
      addKey(`url:${cleanU}`, member);
      if (masterU !== cleanU) addKey(`master:${masterU}`, member);
      if (srcU && /^https?:\/\//i.test(srcU)) addKey(`src:${srcU}`, member);
      if (hash && hash.length >= 12) addKey(`hash:${hash.slice(0, 64)}`, member);
      if (pxHash && pxHash.length >= 12) addKey(`px:${pxHash}`, member);
    }
    const map = new Map<string, Array<{ id: string; title: string; type: SiteImageTargetType }>>();
    for (const group of byKey.values()) {
      if (group.length <= 1) continue;
      const peers = group.map(({ id, title, type }) => ({ id, title, type }));
      for (const member of group) {
        const prev = map.get(member.url);
        if (!prev || peers.length > prev.length) {
          map.set(member.url, peers);
        }
      }
    }
    return map;
  }, [allItems, virtualAliasesMap]);

  const stats = useMemo(() => {
    let verified = 0;
    let duplicates = 0;
    let needsFix = 0;
    let changedCount = 0;
    let productsCount = 0;
    let categoriesCount = 0;
    let rfqsCount = 0;
    let bannersCount = 0;

    for (const it of allItems) {
      if (it.status === 'VERIFIED') verified++;
      else if (it.status === 'DUPLICATE') duplicates++;
      else needsFix++;

      if (it.isChangedLive) changedCount++;

      if (it.type === 'PRODUCT') productsCount++;
      else if (it.type === 'CATEGORY') categoriesCount++;
      else if (it.type === 'RFQ') rfqsCount++;
      else bannersCount++;
    }
    return {
      total: allItems.length,
      verified,
      duplicates,
      needsFix,
      changedCount,
      flaggedTotal: duplicates + needsFix,
      productsCount,
      categoriesCount,
      rfqsCount,
      bannersCount
    };
  }, [allItems]);

  const searchIndexById = useMemo(() => {
    const map = new Map<string, PrecomputedHeadingSearchTarget>();
    for (const it of allItems) {
      map.set(
        it.id,
        precomputeHeadingSearchTarget([
          it.title,
          it.id,
          it.category,
          it.siteLocationLabel,
          it.currentUrl
        ])
      );
    }
    return map;
  }, [allItems]);

  const filteredItems = useMemo(() => {
    const q = deferredSearchQuery.trim();
    const scopeMatched = allItems.filter(it => {
      if (scopeFilter === 'VERIFIED' && it.status !== 'VERIFIED') return false;
      if (scopeFilter === 'CHANGED' && !it.isChangedLive) return false;
      if (scopeFilter === 'NEEDS_FIX' && it.status === 'VERIFIED') return false;
      if (scopeFilter === 'DUPLICATE' && it.status !== 'DUPLICATE') return false;
      if (scopeFilter === 'PRODUCT' && it.type !== 'PRODUCT') return false;
      if (scopeFilter === 'CATEGORY' && it.type !== 'CATEGORY') return false;
      if (scopeFilter === 'RFQ' && it.type !== 'RFQ') return false;
      if (scopeFilter === 'BANNERS' && it.type !== 'HERO_SLIDE' && it.type !== 'SITE_ASSET') return false;
      return true;
    });

    if (focusedResolvedId && q.toLowerCase() === focusedResolvedId.toLowerCase()) {
      const exactFocusOnly = scopeMatched.filter(it => it.id === focusedResolvedId);
      if (exactFocusOnly.length > 0) {
        return exactFocusOnly;
      }
    }

    // SKU-like query: exact ID matches only, no fuzzy heading search.
    const exactOnly = exactSkuMatches(scopeMatched, q, it => [it.id]);
    if (exactOnly) return exactOnly;

    let matched = scopeMatched;
    if (q) {
      const headingCandidates = [q, ...extractProductHeadingSearchQueries(q).slice(0, 4)];
      const seenQ = new Set<string>();
      for (const candidateQ of headingCandidates) {
        const cleanQ = String(candidateQ || '').trim();
        if (!cleanQ) continue;
        const lowerQ = cleanQ.toLowerCase();
        if (seenQ.has(lowerQ)) continue;
        seenQ.add(lowerQ);

        const hits = scopeMatched.filter(it => {
          const idx = searchIndexById.get(it.id);
          return idx ? matchesPrecomputedHeadingSearch(cleanQ, idx) : false;
        });
        if (hits.length > 0) {
          matched = hits;
          break;
        }
        matched = [];
      }
    }

    if (q && matched.length > 1) {
      const lowerQ = q.toLowerCase();
      matched = [...matched].sort((a, b) => {
        const aExact = a.id.toLowerCase() === lowerQ || a.id === focusedResolvedId ? 0 : 1;
        const bExact = b.id.toLowerCase() === lowerQ || b.id === focusedResolvedId ? 0 : 1;
        return aExact - bExact;
      });
    }

    if (scopeFilter === 'CHANGED') {
      return [...matched].sort((a, b) => (b.changedAtMs || 0) - (a.changedAtMs || 0));
    }
    return matched;
  }, [allItems, searchIndexById, scopeFilter, deferredSearchQuery, focusedResolvedId]);

  useEffect(() => {
    if (!focusTarget) {
      if (focusedResolvedId) setFocusedResolvedId('');
      return;
    }

    const rawId = String(focusTarget.id || '').trim();
    const lowerId = rawId.toLowerCase();
    const strippedId = rawId.replace(/^prod-db-/i, '').toLowerCase();
    const targetCleanUrl = cleanBaseUrl(focusTarget.currentUrl);
    const targetTitleLower = String(focusTarget.title || '').trim().toLowerCase();

    const matched =
      allItems.find(it => it.id === rawId) ||
      allItems.find(it => it.id.toLowerCase() === lowerId) ||
      (strippedId
        ? allItems.find(it => it.id.replace(/^prod-db-/i, '').toLowerCase() === strippedId)
        : undefined) ||
      (targetCleanUrl
        ? allItems.find(
            it =>
              (!focusTarget.type || it.type === focusTarget.type) &&
              (cleanBaseUrl(it.currentUrl) === targetCleanUrl || cleanBaseUrl(it.baseUrl) === targetCleanUrl)
          ) ||
          allItems.find(
            it => cleanBaseUrl(it.currentUrl) === targetCleanUrl || cleanBaseUrl(it.baseUrl) === targetCleanUrl
          )
        : undefined) ||
      (targetTitleLower
        ? allItems.find(
            it =>
              (!focusTarget.type || it.type === focusTarget.type) &&
              it.title.trim().toLowerCase() === targetTitleLower
          ) || allItems.find(it => it.title.trim().toLowerCase() === targetTitleLower)
        : undefined);

    if (matched) {
      if (focusedResolvedId !== matched.id) {
        setFocusedResolvedId(matched.id);
      }
      if (searchQuery !== matched.id && searchQuery === focusAppliedSearchRef.current) {
        focusAppliedSearchRef.current = matched.id;
        setSearchQuery(matched.id);
      }
    } else if (!isLoadingInventory && targetTitleLower && searchQuery === focusAppliedSearchRef.current) {
      const looksLikeUrl = rawId.startsWith('/') || /^https?:\/\//i.test(rawId);
      if (looksLikeUrl && focusTarget.title && searchQuery !== focusTarget.title) {
        focusAppliedSearchRef.current = focusTarget.title;
        setSearchQuery(focusTarget.title);
      }
    }
  }, [focusTarget, allItems, isLoadingInventory, focusedResolvedId, searchQuery]);

  useEffect(() => {
    if (!focusTarget) return;
    const scrollKey = `${focusTarget.ts}:${focusedResolvedId || 'pending'}`;
    if (lastScrolledFocusKeyRef.current === scrollKey) return;

    const timer = window.setTimeout(() => {
      const cardEl = document.getElementById('studio-focused-target-card');
      const bannerEl = document.querySelector('[data-testid="studio-focused-target-banner"]');
      const targetEl =
        bannerEl ||
        cardEl ||
        document.querySelector('[data-testid="whole-site-image-studio"]');
      if (targetEl) {
        if (cardEl) {
          lastScrolledFocusKeyRef.current = scrollKey;
        }
        targetEl.scrollIntoView({ behavior: 'smooth', block: bannerEl ? 'start' : 'center' });
      }
    }, 100);
    return () => window.clearTimeout(timer);
  }, [focusTarget, focusedResolvedId, filteredItems.length]);

  const handleClearFocusTarget = useCallback(() => {
    clearImageStudioFocusTarget();
    focusAppliedSearchRef.current = '';
    lastScrolledFocusKeyRef.current = '';
    setFocusTarget(null);
    setFocusedResolvedId('');
    setSearchQuery('');
  }, []);

  // Direct live-site jump handler for every item type (Products, Categories, RFQs, Hero Slides, Site Banners)
  const handleCheckLiveOnSite = useCallback(
    (item: UnifiedSiteImageItem) => {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('tradeheaven_open_live_image_location', {
            detail: {
              recordId: item.id,
              recordType: item.type,
              routeView: item.liveRouteView,
              fieldPath: item.fieldPath,
              preferHomepageCard: Boolean(item.isOnHomepage)
            }
          })
        );
        return;
      }
      if (onViewLiveItem) {
        onViewLiveItem({ recordId: item.id, recordType: item.type });
      }
    },
    [onViewLiveItem]
  );

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / itemsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const pageItems = useMemo(() => {
    const start = (safePage - 1) * itemsPerPage;
    return filteredItems.slice(start, start + itemsPerPage);
  }, [filteredItems, safePage, itemsPerPage]);

  useEffect(() => {
    setCurrentPage(1);
  }, [scopeFilter, deferredSearchQuery, itemsPerPage]);

  const pageItemsHashSignature = useMemo(
    () =>
      pageItems
        .filter(it => it.currentUrl && it.type !== 'SITE_ASSET' && it.type !== 'HERO_SLIDE')
        .map(it => `${it.id}:${cleanBaseUrl(it.currentUrl)}`)
        .join('|'),
    [pageItems]
  );

  // Incrementally compute browser-native SubtleCrypto SHA-256 hashes for visible items
  // after a short idle debounce so rapid searching/pagination never stalls Chrome's main thread
  useEffect(() => {
    if (!pageItemsHashSignature) return;
    let cancelled = false;
    const recordsToHash = pageItems
      .filter(it => it.currentUrl && it.type !== 'SITE_ASSET' && it.type !== 'HERO_SLIDE')
      .map(it => ({ id: it.id, title: it.title, url: it.currentUrl, type: it.type }));
    if (recordsToHash.length === 0) return;
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      void productImageManagerService
        .scanAndCompareContentHashes(recordsToHash, { concurrency: 3 })
        .then((summary) => {
          if (!cancelled && (summary.newlyHashedCount || 0) > 0) {
            setStateVersion(v => v + 1);
          }
        })
        .catch(() => {});
    }, 650);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageItemsHashSignature]);

  const handleClearImageCache = useCallback(async () => {
    if (isClearingCache) return;
    setIsClearingCache(true);
    setBannerNotice(null);
    try {
      await productImageManagerService.clearCache();
      setBrokenThumbUrls({});
      await loadAllInventory(true);
      setBannerNotice({
        type: 'success',
        text: 'Cleared browser image cache and local overrides, then re-synced fresh image overrides from server.'
      });
    } catch (err: any) {
      setBannerNotice({
        type: 'error',
        text: err?.message || 'Could not clear browser image cache cleanly.'
      });
    } finally {
      setIsClearingCache(false);
    }
  }, [isClearingCache, loadAllInventory]);

  const selectedIdList = useMemo(
    () => Object.keys(selectedIds).filter(id => selectedIds[id]),
    [selectedIds]
  );

  const handleCompressAndOptimizeWebp = useCallback(async () => {
    if (isCompressingWebp) return;
    if (compressScope === 'SELECTED' && selectedIdList.length === 0) {
      setBannerNotice({
        type: 'info',
        text: 'Select one or more items below first, or switch scope to "High-Res & Non-WebP" / "All Images".'
      });
      return;
    }
    setIsCompressingWebp(true);
    setBannerNotice(null);
    try {
      const result = await compressAndOptimizeSiteImages({
        scope: compressScope,
        targetIds: compressScope === 'SELECTED' ? selectedIdList : undefined,
        maxDimension: compressMaxDim,
        quality: compressQuality,
        thresholdKB: compressThresholdKB,
        limit: 600
      });
      setCompressReport(result);
      setStateVersion(v => v + 1);
      const savedMB = (result.savedBytes / (1024 * 1024)).toFixed(2);
      const beforeMB = (result.totalBeforeBytes / (1024 * 1024)).toFixed(2);
      const afterMB = (result.totalAfterBytes / (1024 * 1024)).toFixed(2);
      setBannerNotice({
        type: 'success',
        text:
          result.optimizedCount > 0
            ? `Compressed & optimized ${result.optimizedCount.toLocaleString()} image(s) to web-standard WebP (${result.convertedToWebpCount} converted to .webp, ${result.resizedHighResCount} high-res resized${result.externalMirroredCount > 0 ? `, ${result.externalMirroredCount} external URLs mirrored` : ''}). Reduced ${beforeMB} MB → ${afterMB} MB (saved ${savedMB} MB / ${result.savedPercent}%).`
            : `Scanned ${result.totalScanned.toLocaleString()} image(s) — all matching files are already web-optimized WebP within ${compressMaxDim}px and ${compressThresholdKB}KB.`
      });
    } catch (err: any) {
      setBannerNotice({
        type: 'error',
        text: err?.message || 'Bulk WebP compression and optimization failed.'
      });
    } finally {
      setIsCompressingWebp(false);
    }
  }, [isCompressingWebp, compressScope, selectedIdList, compressMaxDim, compressQuality, compressThresholdKB]);

  const bulkTargetOptions = useMemo(() => {
    const q = deferredBulkTargetFilter.trim();
    const exactOnly = exactSkuMatches(allItems, q, it => [it.id]);
    const list = exactOnly ?? (q
      ? allItems.filter(it => {
          const idx = searchIndexById.get(it.id);
          return idx ? matchesPrecomputedHeadingSearch(q, idx) : false;
        })
      : allItems);
    return list.slice(0, 400);
  }, [allItems, searchIndexById, deferredBulkTargetFilter]);

  // Shared helper to broadcast update cleanly across all mounted components & SiteContentContext
  const applyLocalSync = useCallback(
    async (
      entries: Array<{
        id: string;
        type: SiteImageTargetType;
        newUrl: string;
        deletedOldUrls?: string[];
        replacedOldUrls?: string[];
        updatedAt?: string;
        action?: 'UPLOAD' | 'AUTO_FIX' | 'URL';
      }>
    ) => {
      if (entries.length === 0) return;
      let deletedCount = 0;
      let needsSiteContentRefresh = false;
      const nowMs = Date.now();
      const snapshotPayload = entries.map(e => {
        if (Array.isArray(e.deletedOldUrls)) deletedCount += e.deletedOldUrls.length;
        if (e.type === 'CATEGORY' || e.type === 'HERO_SLIDE' || e.type === 'SITE_ASSET') {
          needsSiteContentRefresh = true;
        }
        return {
          id: e.id,
          url: e.newUrl,
          updatedAt: e.updatedAt || new Date(nowMs).toISOString(),
          updatedBy: 'admin-manual',
          locked: true,
          serverVerified: true,
          replacedOldUrls: e.replacedOldUrls,
          deletedOldUrls: e.deletedOldUrls
        };
      });

      backgroundAutoFixService.recordManualSessionChange(
        entries.map(e => ({
          id: e.id,
          deletedOldCount: Array.isArray(e.deletedOldUrls) ? e.deletedOldUrls.length : 0,
          action: e.action || 'UPLOAD'
        }))
      );
      setBrokenThumbUrls(prev => {
        const next = { ...prev };
        for (const e of entries) {
          delete next[e.id];
        }
        return next;
      });

      productImageManagerService.applyServerOverrideSnapshot(snapshotPayload);
      if (needsSiteContentRefresh) {
        await refreshFromServer().catch(() => {});
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('tradeheaven_product_images_updated'));
      }
      setStateVersion(v => v + 1);
    },
    [refreshFromServer]
  );

  // Upload & permanently replace a single item's image
  const executeReplaceImage = useCallback(
    async (
      item: UnifiedSiteImageItem,
      source: { file?: File; imageUrl?: string }
    ): Promise<{ success: boolean; newUrl?: string; deletedCount: number; message?: string }> => {
      setBusyRowIds(prev => ({ ...prev, [item.id]: source.file ? 'Uploading...' : 'Saving URL...' }));
      try {
        const result = await replaceSiteImage({
          targetId: item.id,
          targetType: item.type,
          fieldPath: item.fieldPath,
          title: item.title,
          category: item.category,
          oldImageUrl: item.currentUrl || item.baseUrl,
          file: source.file,
          imageUrl: source.imageUrl
        });

        const deletedOldUrls: string[] = Array.isArray(result.deletedOldUrls) ? result.deletedOldUrls : [];
        await applyLocalSync([
          {
            id: item.id,
            type: item.type,
            newUrl: result.newUrl,
            deletedOldUrls,
            replacedOldUrls: result.replacedOldUrls,
            updatedAt: result.updatedAt,
            action: source.file ? 'UPLOAD' : 'URL'
          }
        ]);

        return {
          success: true,
          newUrl: result.newUrl,
          deletedCount: deletedOldUrls.length
        };
      } catch (err: any) {
        return {
          success: false,
          deletedCount: 0,
          message: err?.message || 'Image replacement failed.'
        };
      } finally {
        setBusyRowIds(prev => {
          const next = { ...prev };
          delete next[item.id];
          return next;
        });
      }
    },
    [applyLocalSync]
  );

  const handleRowFilePicked = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const target = rowUploadTargetRef.current;
    e.target.value = '';
    if (!file || !target) return;

    setBannerNotice(null);
    const out = await executeReplaceImage(target, { file });
    if (out.success) {
      setBannerNotice({
        type: 'success',
        text: `Replaced image for "${target.title}" — Located at ${target.siteLocationLabel}${
          out.deletedCount > 0
            ? ` (${out.deletedCount} old file permanently deleted from server).`
            : ' (saved live for all visitors).'
        }`,
        changedItem: target,
        showChangedTabShortcut: true
      });
    } else {
      setBannerNotice({
        type: 'error',
        text: `Upload failed for "${target.title}": ${out.message}`
      });
    }
  };

  const handleSaveInlineUrl = async (item: UnifiedSiteImageItem) => {
    if (!urlEditor || urlEditor.itemId !== item.id) return;
    const raw = urlEditor.value.trim();
    if (!raw) return;
    setUrlEditor(null);
    setBannerNotice(null);
    const out = await executeReplaceImage(item, { imageUrl: raw });
    if (out.success) {
      setBannerNotice({
        type: 'success',
        text: `Updated "${item.title}" — Located at ${item.siteLocationLabel}${
          out.deletedCount > 0 ? ` (${out.deletedCount} old file(s) permanently deleted from server).` : '.'
        }`,
        changedItem: item,
        showChangedTabShortcut: true
      });
    } else {
      setBannerNotice({
        type: 'error',
        text: `Could not apply URL for "${item.title}": ${out.message}`
      });
    }
  };

  // Permanent delete of uploaded server file + override removal from the row
  const handlePermanentDeleteItemImage = async (item: UnifiedSiteImageItem) => {
    setDeleteConfirmId(null);
    setBusyRowIds(prev => ({ ...prev, [item.id]: 'Deleting...' }));
    setBannerNotice(null);
    try {
      const { deletedFile: deletedFileOk } = await deleteSiteImageFile({
        url: item.currentUrl,
        targetId: item.id,
        targetType: item.type,
        fieldPath: item.fieldPath
      });
      if (deletedFileOk) {
        backgroundAutoFixService.recordManualSessionChange([
          { id: item.id, deletedOldCount: 1, action: 'UPLOAD' }
        ]);
      }
      await refreshFromServer().catch(() => {});
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('tradeheaven_product_images_updated'));
      }
      setStateVersion(v => v + 1);
      setBannerNotice({
        type: 'success',
        text: deletedFileOk
          ? `Permanently deleted "${item.title}" image file from server (${item.currentUrl}) and cleared override.`
          : `Cleared image override for "${item.title}".`,
        changedItem: item
      });
    } catch (err: any) {
      setBannerNotice({
        type: 'error',
        text: `Could not delete image for "${item.title}": ${err?.message || 'Delete failed.'}`
      });
    } finally {
      setBusyRowIds(prev => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
    }
  };

  // Permanently delete entire listed thing(s) (Product / Buy Lead / Hero Slide / Category) + their image file(s) from the whole website & storage
  const handlePermanentDeleteEntireListing = async (targets: UnifiedSiteImageItem[]) => {
    if (targets.length === 0) return;
    setDeleteConfirmId(null);
    setBulkDeleteConfirm(false);
    setBannerNotice(null);
    const isBulk = targets.length > 1;
    if (isBulk) setIsBulkDeleting(true);
    setBusyRowIds(prev => {
      const next = { ...prev };
      for (const t of targets) next[t.id] = 'Deleting...';
      return next;
    });

    try {
      const res = await deleteSiteListingsPermanently(
        targets.map(t => ({
          id: t.id,
          type: t.type,
          currentUrl: t.currentUrl || t.baseUrl,
          fieldPath: t.fieldPath
        }))
      );

      if (res.deletedProductIds.length > 0) {
        syncDeletedProductIdsFromServer(res.deletedProductIds);
      }
      if (res.deletedRfqIds.length > 0) {
        syncDeletedRfqIdsFromServer(res.deletedRfqIds);
      }

      const deletedProdIds = targets.filter(t => t.type === 'PRODUCT').map(t => t.id);
      const deletedRfqIds = targets.filter(t => t.type === 'RFQ').map(t => t.id);
      const hasSiteContentChanges = targets.some(
        t => t.type === 'HERO_SLIDE' || t.type === 'CATEGORY' || t.type === 'SITE_ASSET'
      );

      if (deletedProdIds.length > 0) {
        markProductIdsDeleted(deletedProdIds);
        const delSet = new Set(deletedProdIds);
        setProducts(prev => prev.filter(p => !delSet.has(String(p.id))));
      }
      if (deletedRfqIds.length > 0) {
        markRfqIdsDeleted(deletedRfqIds);
        const delSet = new Set(deletedRfqIds);
        setRfqs(prev => prev.filter(r => !delSet.has(String(r.id))));
      }

      const targetIdSet = new Set(targets.map(t => t.id));
      setSelectedIds(prev => {
        const next = { ...prev };
        for (const id of targetIdSet) delete next[id];
        return next;
      });

      if (hasSiteContentChanges) {
        await refreshFromServer().catch(() => {});
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('tradeheaven_product_images_updated'));
        window.dispatchEvent(new Event('tradeheaven_products_updated'));
        window.dispatchEvent(new Event('tradeheaven_rfqs_updated'));
      }
      setStateVersion(v => v + 1);

      setBannerNotice({
        type: 'success',
        text:
          targets.length === 1
            ? `Permanently deleted "${targets[0].title}" from the entire website${
                res.deletedFiles.length > 0 ? ` and removed ${res.deletedFiles.length} image file from server storage.` : '.'
              }`
            : `Permanently deleted ${res.deletedCount} selected listing(s) from the website and removed ${res.deletedFiles.length} image file(s) from server storage.`
      });
    } catch (err: any) {
      setBannerNotice({
        type: 'error',
        text: `Permanent delete failed: ${err?.message || 'Unable to delete listing(s).'}`
      });
    } finally {
      setIsBulkDeleting(false);
      setBusyRowIds(prev => {
        const next = { ...prev };
        for (const t of targets) delete next[t.id];
        return next;
      });
    }
  };

  // Save edited/cropped canvas data directly via replace endpoint (auto-deletes old file)
  const handleSaveCroppedRowImage = async (item: UnifiedSiteImageItem, editedDataUrl: string) => {
    setCroppingItem(null);
    setBannerNotice(null);
    const croppedFile = productImageManagerService.dataUrlToFile(
      editedDataUrl,
      `${item.id}-edited-${Date.now()}.png`
    );
    const out = await executeReplaceImage(item, { file: croppedFile });
    if (out.success) {
      setBannerNotice({
        type: 'success',
        text: `Edited & saved image for "${item.title}" — Located at ${item.siteLocationLabel}${
          out.deletedCount > 0 ? ` (${out.deletedCount} old file permanently deleted from server).` : '.'
        }`,
        changedItem: item,
        showChangedTabShortcut: true
      });
    } else {
      setBannerNotice({
        type: 'error',
        text: `Could not save edited image for "${item.title}": ${out.message}`
      });
    }
  };

  // Single-row Auto-Fix (Verified Clean Photo default, or Alibaba / Google when selected)
  const handleAutoFixSingle = async (
    item: UnifiedSiteImageItem,
    overrideSourceMode?: ImageAutoPatchSourceMode
  ) => {
    const requestedMode = overrideSourceMode || autoPatchSourceMode;
    const activeMode: ImageAutoPatchSourceMode =
      requestedMode === 'pick_photo_auto'
        ? 'pick_photo_auto'
        : requestedMode === 'vault_only'
          ? 'vault_only'
          : requestedMode === 'wikimedia_first'
            ? 'wikimedia_first'
            : 'verified_clean_photo';
    setBusyRowIds(prev => ({
      ...prev,
      [item.id]:
        activeMode === 'pick_photo_auto'
          ? 'Pick Auto...'
          : activeMode === 'vault_only'
            ? 'Vault...'
            : activeMode === 'verified_clean_photo'
              ? 'Clean Photo...'
              : 'Wikimedia...'
    }));
    setBannerNotice(null);
    try {
      const json = await autoFixSiteImages(
        [
          {
            id: item.id,
            type: item.type,
            title: item.title,
            category: item.category,
            specifications: item.specifications,
            currentUrl: item.currentUrl,
            fieldPath: item.fieldPath
          }
        ],
        { sourceMode: activeMode, forceRepatch: true }
      );
      const rowRes = Array.isArray(json?.results) ? json.results[0] : null;
      if (!rowRes?.success || !rowRes?.newUrl) {
        throw new Error(rowRes?.error || 'Auto-fix could not resolve a unique replacement photo.');
      }

      const deletedOld: string[] = Array.isArray(rowRes.deletedOldUrls) ? rowRes.deletedOldUrls : [];
      await applyLocalSync([
        {
          id: item.id,
          type: item.type,
          newUrl: rowRes.newUrl,
          deletedOldUrls: deletedOld,
          replacedOldUrls: item.currentUrl ? [item.currentUrl] : undefined,
          updatedAt: rowRes.updatedAt,
          action: 'AUTO_FIX'
        }
      ]);

      const srcLabel =
        rowRes.imageSource === 'pick_photo'
          ? 'Pick Photo Auto'
          : rowRes.imageSource === 'pixabay'
            ? 'Pixabay'
            : rowRes.imageSource === 'wikimedia'
              ? 'Wikimedia Commons'
              : rowRes.imageSource === 'vault'
                ? 'Commodity Media Vault'
                : 'Verified Catalog';

      setBannerNotice({
        type: 'success',
        text: `Patched "${item.title}" from ${srcLabel} — Located at ${item.siteLocationLabel}${
          deletedOld.length > 0 ? ` (${deletedOld.length} old file(s) permanently deleted from server).` : '.'
        }`,
        changedItem: item,
        showChangedTabShortcut: true
      });
    } catch (err: any) {
      const errReason = err?.message || 'Unable to update photo right now.';
      setBannerNotice({
        type: 'error',
        text: `Could not update "${item.title}": ${errReason} Click Photos to pick or upload manually.`,
        changedItem: item
      });
    } finally {
      setBusyRowIds(prev => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
    }
  };

  // Persistent Background Batch Auto-Fix / Re-Patch (keeps running across Admin tab switches, page navigation, and reloads)
  const runBatchAutoFix = async (
    targets: UnifiedSiteImageItem[],
    opts?: { sourceMode?: ImageAutoPatchSourceMode; forceRepatch?: boolean }
  ) => {
    if (targets.length === 0 || localUploadProgress?.active) return;
    const requestedSourceMode = opts?.sourceMode ?? autoPatchSourceMode;
    const effectiveSourceMode: ImageAutoPatchSourceMode =
      requestedSourceMode === 'pick_photo_auto'
        ? 'pick_photo_auto'
        : requestedSourceMode === 'vault_only'
          ? 'vault_only'
          : requestedSourceMode === 'wikimedia_first'
            ? 'wikimedia_first'
            : 'verified_clean_photo';
    const effectiveForceRepatch = opts?.forceRepatch ?? true;
    setBannerNotice(null);
    setShowRepatchPanel(false);
    backgroundAutoFixService.dismissNotice();
    const queueItems: BackgroundAutoFixItem[] = targets.map(c => ({
      id: c.id,
      type: c.type,
      title: c.title,
      category: c.category,
      specifications: c.specifications,
      currentUrl: c.currentUrl,
      fieldPath: c.fieldPath
    }));
    setSelectedIds({});
    await backgroundAutoFixService.enqueue(queueItems, {
      sourceMode: effectiveSourceMode,
      forceRepatch: effectiveForceRepatch
    });
  };

  // Multi-file Bulk Uploader handlers
  const handleBulkFilesAdded = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const nextEntries: BulkUploadQueueItem[] = [];
    for (let i = 0; i < fileList.length; i++) {
      const file = fileList[i];
      if (!file.type.startsWith('image/')) continue;
      const matched = matchFileToSiteItem(file.name, allItems);
      nextEntries.push({
        queueId: `q-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
        file,
        previewUrl: URL.createObjectURL(file),
        targetId: matched.targetId,
        matchNote: matched.matchNote,
        state: 'ready'
      });
    }
    if (nextEntries.length > 0) {
      setBulkQueue(prev => [...prev, ...nextEntries]);
      setShowBulkUploader(true);
    }
  };

  const handleRunBulkUploadQueue = async () => {
    const readyItems = bulkQueue.filter(q => q.targetId && q.state !== 'done');
    if (readyItems.length === 0 || isBulkUploading) return;
    setIsBulkUploading(true);
    let succeeded = 0;
    let deletedTotal = 0;

    const itemById = new Map(allItems.map(it => [it.id, it]));

    for (const qItem of readyItems) {
      const target = itemById.get(qItem.targetId);
      if (!target) continue;
      setBulkQueue(prev =>
        prev.map(x => (x.queueId === qItem.queueId ? { ...x, state: 'uploading', message: 'Uploading & deleting old file...' } : x))
      );

      const res = await executeReplaceImage(target, { file: qItem.file });
      if (res.success) {
        succeeded++;
        deletedTotal += res.deletedCount;
        setBulkQueue(prev =>
          prev.map(x =>
            x.queueId === qItem.queueId
              ? {
                  ...x,
                  state: 'done',
                  message: res.deletedCount > 0 ? 'Replaced & old file deleted' : 'Saved live'
                }
              : x
          )
        );
      } else {
        setBulkQueue(prev =>
          prev.map(x =>
            x.queueId === qItem.queueId ? { ...x, state: 'error', message: res.message || 'Failed' } : x
          )
        );
      }
    }

    setIsBulkUploading(false);
    setBannerNotice({
      type: succeeded > 0 ? 'success' : 'error',
      text: `Bulk upload completed: ${succeeded} of ${readyItems.length} images replaced (${deletedTotal} old files permanently deleted from server).`,
      showChangedTabShortcut: succeeded > 0
    });
  };

  // Apply one chosen file across all checked rows (deletes every replaced old server file)
  const handleApplyFileToSelectedRows = async (file: File) => {
    const idSet = new Set(selectedIdList);
    const targets = allItems.filter(it => idSet.has(it.id));
    if (targets.length === 0 || batchProgress?.active) return;

    abortBatchRef.current = false;
    setBannerNotice(null);
    let completed = 0;
    let fixed = 0;
    let failed = 0;
    let deletedOld = 0;

    setLocalUploadProgress({
      active: true,
      total: targets.length,
      completed: 0,
      fixed: 0,
      failed: 0,
      deletedOld: 0,
      currentLabel: targets[0].title
    });

    for (const target of targets) {
      if (abortBatchRef.current) break;
      setLocalUploadProgress({
        active: true,
        total: targets.length,
        completed,
        fixed,
        failed,
        deletedOld,
        currentLabel: target.title
      });
      const out = await executeReplaceImage(target, { file });
      completed++;
      if (out.success) {
        fixed++;
        deletedOld += out.deletedCount;
      } else {
        failed++;
      }
    }

    setLocalUploadProgress(null);
    setSelectedIds({});
    setBannerNotice({
      type: fixed > 0 ? 'success' : 'error',
      text: `Applied "${file.name}" to ${fixed} of ${targets.length} selected items (${deletedOld} old server files permanently deleted).`,
      showChangedTabShortcut: fixed > 0
    });
  };

  const toggleSelectRow = (id: string) => {
    setSelectedIds(prev => {
      const next = { ...prev };
      if (next[id]) delete next[id];
      else next[id] = true;
      return next;
    });
  };

  const filteredPatchableItems = useMemo(
    () => filteredItems.filter(it => it.id !== 'site-brand-logo'),
    [filteredItems]
  );

  const activeFilterLabel = useMemo(() => {
    if (searchQuery.trim()) return 'Filtered';
    switch (scopeFilter) {
      case 'DUPLICATE':
        return 'Duplicates';
      case 'NEEDS_FIX':
        return 'Needs Fix';
      case 'VERIFIED':
        return 'Verified';
      case 'CHANGED':
        return 'Changed Live';
      case 'PRODUCT':
        return 'Products';
      case 'CATEGORY':
        return 'Categories';
      case 'RFQ':
        return 'Buy Leads';
      case 'BANNERS':
        return 'Banners & Assets';
      default:
        return 'All Items';
    }
  }, [scopeFilter, searchQuery]);

  const allOnPageSelected = pageItems.length > 0 && pageItems.every(it => Boolean(selectedIds[it.id]));
  const allFilteredSelected =
    filteredPatchableItems.length > 0 &&
    filteredPatchableItems.every(it => Boolean(selectedIds[it.id]));

  const toggleSelectPage = () => {
    setSelectedIds(prev => {
      const next = { ...prev };
      if (allOnPageSelected) {
        for (const it of pageItems) delete next[it.id];
      } else {
        for (const it of pageItems) next[it.id] = true;
      }
      return next;
    });
  };

  const toggleSelectAllFiltered = () => {
    setSelectedIds(prev => {
      const next = { ...prev };
      if (allFilteredSelected) {
        for (const it of filteredPatchableItems) delete next[it.id];
      } else {
        for (const it of filteredPatchableItems) next[it.id] = true;
      }
      return next;
    });
  };

  const selectedPatchTargets = useMemo(() => {
    if (selectedIdList.length === 0) return [];
    const idSet = new Set(selectedIdList);
    return allItems.filter(it => idSet.has(it.id) && it.id !== 'site-brand-logo');
  }, [allItems, selectedIdList]);

  const selectedBreakdown = useMemo(() => {
    let duplicates = 0;
    let needsFix = 0;
    let verified = 0;
    for (const it of selectedPatchTargets) {
      if (it.status === 'DUPLICATE') duplicates++;
      else if (it.status === 'NEEDS_FIX') needsFix++;
      else verified++;
    }
    return { duplicates, needsFix, verified };
  }, [selectedPatchTargets]);

  const unusedOrFlaggedList = useMemo(
    () =>
      allItems.filter(
        it =>
          (it.status === 'NEEDS_FIX' || it.status === 'DUPLICATE') &&
          it.id !== 'site-brand-logo' &&
          it.type !== 'SITE_ASSET' &&
          it.type !== 'HERO_SLIDE'
      ),
    [allItems]
  );

  const handleSelectUnusedOrFlagged = () => {
    setSelectedIds(prev => {
      const next = { ...prev };
      const allSelected = unusedOrFlaggedList.length > 0 && unusedOrFlaggedList.every(it => next[it.id]);
      if (allSelected) {
        for (const it of unusedOrFlaggedList) delete next[it.id];
      } else {
        for (const it of unusedOrFlaggedList) next[it.id] = true;
      }
      return next;
    });
  };

  const flaggedItems = useMemo(
    () =>
      allItems
        .filter(it => it.status !== 'VERIFIED' && it.id !== 'site-brand-logo')
        .sort((a, b) => {
          const rank = (t: SiteImageTargetType) =>
            t === 'PRODUCT' ? 0 : t === 'CATEGORY' ? 1 : t === 'RFQ' ? 2 : 3;
          return rank(a.type) - rank(b.type);
        }),
    [allItems]
  );

  // Candidates for the Re-Patch All Images tool (zero-skip across all non-logo items)
  const repatchCandidates = useMemo(() => {
    const baseList = repatchScope === 'FILTERED' ? filteredItems : allItems;
    return baseList
      .filter(it => it.id !== 'site-brand-logo')
      .sort((a, b) => {
        const rank = (t: SiteImageTargetType) =>
          t === 'PRODUCT' ? 0 : t === 'CATEGORY' ? 1 : t === 'RFQ' ? 2 : 3;
        return rank(a.type) - rank(b.type);
      });
  }, [allItems, filteredItems, repatchScope]);

  const sourceModeShortLabel = (mode: ImageAutoPatchSourceMode): string => {
    if (mode === 'pick_photo_auto') return 'Pick Photo Auto';
    if (mode === 'verified_clean_photo') return 'Verified Clean Photo';
    if (mode === 'vault_only') return 'Commodity Vault';
    return 'Wikimedia / Stock First';
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden" data-testid="whole-site-image-studio">
      {/* Hidden File Pickers */}
      <input
        ref={rowFileInputRef}
        type="file"
        accept="image/*"
        onChange={handleRowFilePicked}
        className="hidden"
      />
      <input
        ref={bulkFileInputRef}
        type="file"
        accept="image/*"
        multiple
        onChange={e => {
          handleBulkFilesAdded(e.target.files);
          e.target.value = '';
        }}
        className="hidden"
      />
      <input
        ref={selectedRowsUploadInputRef}
        type="file"
        accept="image/*"
        onChange={e => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) void handleApplyFileToSelectedRows(f);
        }}
        className="hidden"
      />

      {/* UNIFIED ALL-IN-ONE COMMAND DECK (Zero-Glide Control Header for PC & Mobile) */}
      <div className="sticky top-0 z-20 bg-white border-b border-slate-200 shadow-2xs">
        {/* Top Row: Title + Source Priority Selector + Primary Actions */}
        <div className="px-3.5 sm:px-5 py-3 border-b border-slate-200/80 flex flex-col xl:flex-row xl:items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <h3 className="text-sm sm:text-base font-bold text-slate-900 tracking-tight">
              Whole-Site Image Control Studio
            </h3>
            <span className="text-[11px] text-slate-500 font-mono tabular-nums">
              {stats.total.toLocaleString()} total · {stats.verified.toLocaleString()} verified · {totalDeletedFilesSession.toLocaleString()} old files deleted
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {/* Auto-Fetch Source Priority Selector (Verified Clean Photo default — blocks screenshots & watermarks) */}
            <div
              className="inline-flex items-center rounded-md border border-emerald-200 bg-emerald-50/70 p-0.5"
              title="Choose photo matching strategy: Verified Clean Photo uses smart B2B disambiguation and blocks screenshots, spec cards, and watermarks"
            >
              {(
                [
                  { id: 'pick_photo_auto', label: 'Pick Photo Auto' },
                  { id: 'verified_clean_photo', label: 'Verified Clean Photo' },
                  { id: 'wikimedia_first', label: 'Wikimedia Stock' },
                  { id: 'vault_only', label: 'Commodity Vault' }
                ] as Array<{ id: ImageAutoPatchSourceMode; label: string }>
              ).map(opt => (
                <button
                  key={opt.id}
                  type="button"
                  disabled={Boolean(batchProgress?.active)}
                  onClick={() => setAutoPatchSourceMode(opt.id)}
                  className={`px-2 py-1 rounded text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 ${
                    autoPatchSourceMode === opt.id
                      ? opt.id === 'pick_photo_auto'
                        ? 'bg-teal-600 text-white shadow-2xs'
                        : opt.id === 'verified_clean_photo'
                          ? 'bg-emerald-600 text-white shadow-2xs'
                          : opt.id === 'vault_only'
                            ? 'bg-slate-800 text-white shadow-2xs'
                            : 'bg-blue-700 text-white shadow-2xs'
                      : 'text-slate-700 hover:bg-white/80'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={flaggedItems.length === 0 || Boolean(batchProgress?.active)}
              onClick={() => void runBatchAutoFix(flaggedItems, { sourceMode: autoPatchSourceMode, forceRepatch: false })}
              className="px-3 py-1.5 rounded-md bg-[#0F294D] hover:bg-blue-900 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>
                {flaggedItems.length > 0
                  ? `Auto-Fix Flagged (${flaggedItems.length})`
                  : 'All Verified'}
              </span>
            </button>

            <button
              type="button"
              disabled={Boolean(batchProgress?.active)}
              onClick={() => setShowRepatchPanel(prev => !prev)}
              className={`px-3 py-1.5 rounded-md border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 ${
                showRepatchPanel
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-orange-50 hover:bg-orange-100 text-orange-800 border-orange-300'
              }`}
              title="Open Re-Patch All options (choose Scope and primary photo source)"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{showRepatchPanel ? 'Hide Re-Patch Options' : 'Re-Patch All'}</span>
            </button>

            <button
              type="button"
              disabled={repatchCandidates.length === 0 || Boolean(batchProgress?.active)}
              onClick={() => {
                setAutoPatchSourceMode('pick_photo_auto');
                void runBatchAutoFix(repatchCandidates, {
                  sourceMode: 'pick_photo_auto',
                  forceRepatch: true
                });
              }}
              className="px-3 py-1.5 rounded-md bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
              title={`Auto-correct all ${repatchCandidates.length.toLocaleString()} site images using the exact Pick Photo engine (top clean watermark-free match, unique per listing)`}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>Pick Photo Auto All ({repatchCandidates.length})</span>
            </button>

            <button
              type="button"
              disabled={repatchCandidates.length === 0 || Boolean(batchProgress?.active)}
              onClick={() => {
                setAutoPatchSourceMode('wikimedia_first');
                void runBatchAutoFix(repatchCandidates, {
                  sourceMode: 'wikimedia_first',
                  forceRepatch: true
                });
              }}
              className="px-3 py-1.5 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
              title={`Re-patch all ${repatchCandidates.length.toLocaleString()} site images from Wikimedia Commons & approved Commodity Vault photos`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Re-Patch Stock ({repatchCandidates.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setShowBulkUploader(prev => !prev)}
              className={`px-2.5 py-1.5 rounded-md border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                showBulkUploader
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white hover:bg-slate-50 text-slate-800 border-slate-300'
              }`}
            >
              <FolderUp className="w-3.5 h-3.5" />
              <span>{showBulkUploader ? 'Hide Bulk Upload' : 'Bulk Upload'}</span>
            </button>

            <button
              type="button"
              disabled={isSyncingGoogle || Boolean(batchProgress?.active)}
              onClick={async () => {
                setIsSyncingGoogle(true);
                try {
                  const res = await fetch('/api/v1/admin/google-instant-sync', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ reason: 'studio_manual_google_sync' })
                  });
                  const data = await res.json().catch(() => ({}));
                  if (data?.success && data?.status) {
                    setBannerNotice({
                      type: 'success',
                      text: `Google Instant Sync complete: ${Number(data.status.imageSitemapEntries || 0).toLocaleString()} images published to image-sitemap.xml & sitemap.xml (IndexNow: ${data.status.indexNowStatus}, Google WebSub: ${data.status.googleWebSubStatus}).`
                    });
                  } else {
                    setBannerNotice({ type: 'error', text: 'Google Instant Sync returned an unexpected response.' });
                  }
                } catch (err: any) {
                  setBannerNotice({ type: 'error', text: err?.message || 'Google Instant Sync request failed.' });
                } finally {
                  setIsSyncingGoogle(false);
                }
              }}
              className="px-2.5 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
              title="Regenerate image-sitemap.xml & sitemap.xml and immediately notify Google WebSub & IndexNow"
            >
              <Globe className={`w-3.5 h-3.5 ${isSyncingGoogle ? 'animate-spin' : ''}`} />
              <span>{isSyncingGoogle ? 'Syncing Google...' : 'Sync to Google Now'}</span>
            </button>

            <button
              type="button"
              disabled={isLoadingInventory || isClearingCache || Boolean(batchProgress?.active)}
              onClick={() => void loadAllInventory(true)}
              className="px-2.5 py-1.5 rounded-md bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoadingInventory ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              data-testid="clear-image-cache-btn"
              disabled={isClearingCache || Boolean(batchProgress?.active)}
              onClick={() => void handleClearImageCache()}
              className="px-2.5 py-1.5 rounded-md bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
              title="Discard cached browser image overrides (localStorage, IndexedDB, Cache Storage) and force fresh reload from server"
            >
              <Eraser className={`w-3.5 h-3.5 ${isClearingCache ? 'animate-pulse' : ''}`} />
              <span>{isClearingCache ? 'Clearing Cache...' : 'Clear Image Cache'}</span>
            </button>

            <button
              type="button"
              data-testid="compress-optimize-webp-btn"
              disabled={isCompressingWebp || Boolean(batchProgress?.active)}
              onClick={() => setShowCompressPanel(prev => !prev)}
              className={`px-2.5 py-1.5 rounded-md border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 ${
                showCompressPanel
                  ? 'bg-indigo-700 text-white border-indigo-700'
                  : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border-indigo-300'
              }`}
              title="Bulk-reduce high-resolution and non-WebP product images into standard web-optimized WebP format"
            >
              <Minimize2 className={`w-3.5 h-3.5 ${isCompressingWebp ? 'animate-spin' : ''}`} />
              <span>{isCompressingWebp ? 'Optimizing WebP...' : 'Compress & Optimize'}</span>
            </button>

            {/* View Layout Switcher (Multi-Column Card Grid vs Full-Width Compact Rows) */}
            <div className="inline-flex items-center rounded-md border border-slate-300 bg-slate-100 p-0.5">
              <button
                type="button"
                onClick={() => setLayoutMode('GRID')}
                className={`px-2 py-1 rounded text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                  layoutMode === 'GRID'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                title="Multi-column card grid (1 col on mobile, 2–3 cols on PC)"
              >
                <LayoutGrid className="w-3 h-3" />
                <span>Cards</span>
              </button>
              <button
                type="button"
                onClick={() => setLayoutMode('ROWS')}
                className={`px-2 py-1 rounded text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                  layoutMode === 'ROWS'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                title="Compact single-column rows with inline actions"
              >
                <List className="w-3 h-3" />
                <span>Rows</span>
              </button>
            </div>
          </div>
        </div>

        {/* Inline Re-Patch All Images Control Panel (Wikimedia / Commodity Vault / Clean Photo) */}
        {showRepatchPanel && (
          <div className="px-3.5 sm:px-5 py-3 border-b border-blue-200 bg-blue-50/70 space-y-2.5 text-xs">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
              <div className="space-y-0.5">
                <div className="font-bold text-slate-900 flex flex-wrap items-center gap-2">
                  <span>Re-Patch All Site Images</span>
                  <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-white border border-blue-200 text-blue-800">
                    {repatchCandidates.length.toLocaleString()} item(s) queued
                  </span>
                </div>
                <p className="text-[11px] text-slate-600">
                  Freshly re-fetch &amp; replace unlocked queued images using Wikimedia Commons, optional Pixabay, and approved Commodity Vault photos.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={repatchCandidates.length === 0 || Boolean(batchProgress?.active)}
                  onClick={() =>
                    void runBatchAutoFix(repatchCandidates, {
                      sourceMode: autoPatchSourceMode,
                      forceRepatch: true
                    })
                  }
                  className={`px-3.5 py-1.5 rounded-md text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50 ${
                    autoPatchSourceMode === 'vault_only'
                      ? 'bg-slate-800 hover:bg-slate-900'
                      : 'bg-blue-700 hover:bg-blue-800'
                  }`}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>
                    Start Re-Patch ({repatchCandidates.length.toLocaleString()}) · {sourceModeShortLabel(autoPatchSourceMode)}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowRepatchPanel(false)}
                  className="px-2.5 py-1.5 rounded-md bg-white border border-slate-300 text-slate-700 hover:text-slate-900 font-medium cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1 border-t border-orange-200/70">
              {/* Scope selector */}
              <div className="flex items-center gap-1.5">
                <span className="font-semibold text-slate-700">Scope:</span>
                <div className="inline-flex rounded-md border border-slate-300 bg-white p-0.5">
                  <button
                    type="button"
                    onClick={() => setRepatchScope('ALL')}
                    className={`px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer ${
                      repatchScope === 'ALL' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    All Site Images ({allItems.filter(it => it.id !== 'site-brand-logo').length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setRepatchScope('FILTERED')}
                    className={`px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer ${
                      repatchScope === 'FILTERED' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Current Tab / Filter ({filteredItems.filter(it => it.id !== 'site-brand-logo').length})
                  </button>
                </div>
              </div>

              {/* Source strategy selector */}
              <div className="flex items-center gap-1.5">
                <span className="font-semibold text-slate-700">Source:</span>
                <div className="inline-flex flex-wrap rounded-md border border-emerald-300 bg-white p-0.5">
                  <button
                    type="button"
                    onClick={() => setAutoPatchSourceMode('pick_photo_auto')}
                    className={`px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer ${
                      autoPatchSourceMode === 'pick_photo_auto' ? 'bg-teal-600 text-white' : 'text-slate-700 hover:bg-teal-50'
                    }`}
                  >
                    Pick Photo Auto
                  </button>
                  <button
                    type="button"
                    onClick={() => setAutoPatchSourceMode('verified_clean_photo')}
                    className={`px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer ${
                      autoPatchSourceMode === 'verified_clean_photo' ? 'bg-emerald-600 text-white' : 'text-slate-700 hover:bg-emerald-50'
                    }`}
                  >
                    Verified Clean Photo (Recommended)
                  </button>
                  <button
                    type="button"
                    onClick={() => setAutoPatchSourceMode('wikimedia_first')}
                    className={`px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer ${
                      autoPatchSourceMode === 'wikimedia_first' ? 'bg-blue-700 text-white' : 'text-slate-700 hover:bg-blue-50'
                    }`}
                  >
                    Wikimedia Stock
                  </button>
                  <button
                    type="button"
                    onClick={() => setAutoPatchSourceMode('vault_only')}
                    className={`px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer ${
                      autoPatchSourceMode === 'vault_only' ? 'bg-slate-800 text-white' : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    Commodity Vault
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Inline Bulk Compress & Optimize to Web-Standard WebP Panel */}
        {showCompressPanel && (
          <div className="px-3.5 sm:px-5 py-3 border-b border-indigo-200 bg-indigo-50/70 space-y-2.5 text-xs">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
              <div className="space-y-0.5">
                <div className="font-bold text-slate-900 flex flex-wrap items-center gap-2">
                  <span>Compress &amp; Optimize Product Images to WebP</span>
                  <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-white border border-indigo-200 text-indigo-800">
                    Max {compressMaxDim}px · Q{compressQuality} · &gt;{compressThresholdKB}KB
                  </span>
                </div>
                <p className="text-[11px] text-slate-600">
                  Bulk-reduces high-resolution and JPG/PNG/AVIF product images into standard web-optimized WebP files, mirrors external links locally, and updates all live catalog references automatically.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  data-testid="run-compress-optimize-webp-btn"
                  disabled={isCompressingWebp || Boolean(batchProgress?.active)}
                  onClick={() => void handleCompressAndOptimizeWebp()}
                  className="px-3.5 py-1.5 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
                >
                  <Minimize2 className={`w-3.5 h-3.5 ${isCompressingWebp ? 'animate-spin' : ''}`} />
                  <span>
                    {isCompressingWebp
                      ? 'Compressing & Converting to WebP...'
                      : 'Compress & Optimize to WebP Now'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowCompressPanel(false)}
                  className="px-2.5 py-1.5 rounded-md bg-white border border-slate-300 text-slate-700 hover:text-slate-900 font-medium cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1.5 border-t border-indigo-200/70">
              <div className="flex items-center gap-1.5">
                <span className="font-semibold text-slate-700">Scope:</span>
                <div className="inline-flex flex-wrap rounded-md border border-indigo-300 bg-white p-0.5">
                  <button
                    type="button"
                    onClick={() => setCompressScope('HIGH_RES_AND_NON_WEBP')}
                    className={`px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer ${
                      compressScope === 'HIGH_RES_AND_NON_WEBP'
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-700 hover:bg-indigo-50'
                    }`}
                  >
                    High-Res &amp; Non-WebP
                  </button>
                  <button
                    type="button"
                    onClick={() => setCompressScope('ALL')}
                    className={`px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer ${
                      compressScope === 'ALL'
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-700 hover:bg-indigo-50'
                    }`}
                  >
                    All Product &amp; Site Images
                  </button>
                  <button
                    type="button"
                    onClick={() => setCompressScope('SELECTED')}
                    className={`px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer ${
                      compressScope === 'SELECTED'
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-700 hover:bg-indigo-50'
                    }`}
                  >
                    Selected ({selectedIdList.length})
                  </button>
                </div>
              </div>

              <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                <span>Max Resolution:</span>
                <select
                  value={compressMaxDim}
                  onChange={e => setCompressMaxDim(Number(e.target.value))}
                  className="bg-white border border-slate-300 rounded px-2 py-1 text-[11px] font-semibold text-slate-800"
                >
                  <option value={800}>800 × 800 px (Fastest)</option>
                  <option value={1000}>1000 × 1000 px (Web Standard)</option>
                  <option value={1200}>1200 × 1200 px (HD Detail)</option>
                </select>
              </label>

              <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                <span>WebP Quality:</span>
                <select
                  value={compressQuality}
                  onChange={e => setCompressQuality(Number(e.target.value))}
                  className="bg-white border border-slate-300 rounded px-2 py-1 text-[11px] font-semibold text-slate-800"
                >
                  <option value={72}>72% (Max Compression)</option>
                  <option value={80}>80% (Standard WebP)</option>
                  <option value={85}>85% (High Detail)</option>
                </select>
              </label>

              <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                <span>Optimize Files Over:</span>
                <select
                  value={compressThresholdKB}
                  onChange={e => setCompressThresholdKB(Number(e.target.value))}
                  className="bg-white border border-slate-300 rounded px-2 py-1 text-[11px] font-semibold text-slate-800"
                >
                  <option value={50}>50 KB</option>
                  <option value={90}>90 KB (Recommended)</option>
                  <option value={150}>150 KB</option>
                </select>
              </label>
            </div>

            {compressReport && (
              <div className="rounded-lg bg-white border border-indigo-200 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <div className="flex flex-wrap items-center gap-3 text-slate-700">
                  <span className="font-bold text-indigo-800">
                    Scanned: {compressReport.totalScanned.toLocaleString()}
                  </span>
                  <span className="font-bold text-emerald-700">
                    Optimized: {compressReport.optimizedCount.toLocaleString()}
                  </span>
                  <span>Converted to .webp: {compressReport.convertedToWebpCount}</span>
                  <span>Resized High-Res: {compressReport.resizedHighResCount}</span>
                  {compressReport.externalMirroredCount > 0 && (
                    <span>External Mirrored: {compressReport.externalMirroredCount}</span>
                  )}
                </div>
                <div className="font-mono font-bold text-emerald-700">
                  {(compressReport.totalBeforeBytes / (1024 * 1024)).toFixed(2)} MB →{' '}
                  {(compressReport.totalAfterBytes / (1024 * 1024)).toFixed(2)} MB (Saved{' '}
                  {(compressReport.savedBytes / (1024 * 1024)).toFixed(2)} MB / {compressReport.savedPercent}%)
                </div>
              </div>
            )}
          </div>
        )}

        {/* Second Row: All Status & Category Filters in One Wrapping Bar */}
        <div className="px-3.5 sm:px-5 py-2 border-b border-slate-200/80 bg-slate-50/80 flex flex-wrap items-center gap-1">
          {(
            [
              { id: 'ALL', label: `All (${stats.total})` },
              { id: 'VERIFIED', label: `Verified (${stats.verified})` },
              { id: 'CHANGED', label: `Changed Live (${stats.changedCount})` },
              { id: 'NEEDS_FIX', label: `Needs Fix (${stats.flaggedTotal})` },
              { id: 'DUPLICATE', label: `Duplicates (${stats.duplicates})` },
              { id: 'PRODUCT', label: `Products (${stats.productsCount})` },
              { id: 'CATEGORY', label: `Categories (${stats.categoriesCount})` },
              { id: 'RFQ', label: `Buy Leads (${stats.rfqsCount})` },
              { id: 'BANNERS', label: `Banners & Assets (${stats.bannersCount})` }
            ] as Array<{ id: ScopeFilter; label: string }>
          ).map(tab => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setScopeFilter(tab.id)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                scopeFilter === tab.id
                  ? tab.id === 'CHANGED' || tab.id === 'VERIFIED'
                    ? 'bg-emerald-700 text-white font-semibold shadow-2xs'
                    : tab.id === 'DUPLICATE'
                      ? 'bg-amber-600 text-white font-semibold shadow-2xs'
                      : tab.id === 'NEEDS_FIX'
                        ? 'bg-red-600 text-white font-semibold shadow-2xs'
                        : 'bg-[#0F294D] text-white font-semibold shadow-2xs'
                  : tab.id === 'CHANGED' && Object.keys(sessionChanges).length > 0
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 font-semibold'
                    : tab.id === 'DUPLICATE' && stats.duplicates > 0
                      ? 'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 font-semibold'
                      : 'bg-white text-slate-600 border border-slate-200/80 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Contextual Quick-Patch Bar for Active Filter Tab (Duplicates, Needs Fix, Skipped, Categories, Products, Search, etc.) */}
        {(scopeFilter !== 'ALL' || searchQuery.trim().length > 0) && filteredPatchableItems.length > 0 && (
          <div className="px-3.5 sm:px-5 py-2 border-b border-orange-200/80 bg-orange-50/50 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2 text-slate-800">
              <span className="font-bold text-slate-900">
                {activeFilterLabel} ({filteredPatchableItems.length.toLocaleString()})
              </span>
              <span className="text-[11px] text-slate-600">
                Quick-patch this group from Wikimedia Stock or approved Commodity Vault photos, or select specific items below.
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={toggleSelectAllFiltered}
                className="px-2.5 py-1 rounded-md bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                {allFilteredSelected ? (
                  <CheckSquare className="w-3 h-3 text-[#0F294D]" />
                ) : (
                  <Square className="w-3 h-3 text-slate-400" />
                )}
                <span>
                  {allFilteredSelected
                    ? `Deselect ${activeFilterLabel}`
                    : `Select All ${activeFilterLabel} (${filteredPatchableItems.length})`}
                </span>
              </button>
              <button
                type="button"
                disabled={Boolean(localUploadProgress?.active)}
                onClick={() => {
                  setAutoPatchSourceMode('pick_photo_auto');
                  void runBatchAutoFix(filteredPatchableItems, {
                    sourceMode: 'pick_photo_auto',
                    forceRepatch: true
                  });
                }}
                className="px-2.5 py-1 rounded-md bg-teal-600 hover:bg-teal-700 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap disabled:opacity-50"
                title={`Auto-correct all ${filteredPatchableItems.length} ${activeFilterLabel} items using the exact Pick Photo engine`}
              >
                <ImageIcon className="w-3 h-3" />
                <span>Pick Photo Auto ({filteredPatchableItems.length})</span>
              </button>
              <button
                type="button"
                disabled={Boolean(localUploadProgress?.active)}
                onClick={() => {
                  setAutoPatchSourceMode('verified_clean_photo');
                  void runBatchAutoFix(filteredPatchableItems, {
                    sourceMode: 'verified_clean_photo',
                    forceRepatch: true
                  });
                }}
                className="px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap disabled:opacity-50"
                title={`Patch all ${filteredPatchableItems.length} ${activeFilterLabel} items using Verified Clean Photo (blocks screenshots, purple cards & watermarks)`}
              >
                <CheckCircle2 className="w-3 h-3" />
                <span>Clean Photo Fix ({filteredPatchableItems.length})</span>
              </button>
              <button
                type="button"
                disabled={Boolean(localUploadProgress?.active)}
                onClick={() => {
                  setAutoPatchSourceMode('wikimedia_first');
                  void runBatchAutoFix(filteredPatchableItems, {
                    sourceMode: 'wikimedia_first',
                    forceRepatch: true
                  });
                }}
                className="px-2.5 py-1 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap disabled:opacity-50"
                title={`Patch all ${filteredPatchableItems.length} ${activeFilterLabel} items from Wikimedia Commons & approved stock`}
              >
                <RotateCcw className="w-3 h-3" />
                <span>Patch {activeFilterLabel} Stock ({filteredPatchableItems.length})</span>
              </button>
              <button
                type="button"
                disabled={Boolean(localUploadProgress?.active)}
                onClick={() => {
                  setAutoPatchSourceMode('vault_only');
                  void runBatchAutoFix(filteredPatchableItems, {
                    sourceMode: 'vault_only',
                    forceRepatch: true
                  });
                }}
                className="px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-900 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap disabled:opacity-50"
                title={`Patch all ${filteredPatchableItems.length} ${activeFilterLabel} items from approved Commodity Media Vault`}
              >
                <Globe className="w-3 h-3" />
                <span>Web Search ({filteredPatchableItems.length})</span>
              </button>
            </div>
          </div>
        )}

        {/* Third Row: Search + Select Page / Select Filtered + Top Pagination in One Place */}
        <div className="px-3.5 sm:px-5 py-2.5 flex flex-col md:flex-row md:items-center justify-between gap-2 bg-white">
          <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
            <button
              type="button"
              onClick={toggleSelectPage}
              className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              aria-label="Select all on page"
            >
              {allOnPageSelected ? (
                <CheckSquare className="w-3.5 h-3.5 text-[#0F294D]" />
              ) : (
                <Square className="w-3.5 h-3.5 text-slate-400" />
              )}
              <span>Page ({pageItems.length})</span>
            </button>

            {filteredPatchableItems.length > pageItems.length && (
              <button
                type="button"
                onClick={toggleSelectAllFiltered}
                className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                title={`Select all ${filteredPatchableItems.length} items across all pages in ${activeFilterLabel}`}
              >
                {allFilteredSelected ? (
                  <CheckSquare className="w-3.5 h-3.5 text-[#0F294D]" />
                ) : (
                  <Square className="w-3.5 h-3.5 text-slate-400" />
                )}
                <span>All {activeFilterLabel} ({filteredPatchableItems.length})</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleSelectUnusedOrFlagged}
              className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              title="Select all flagged, broken, or duplicate items not in clean verified state"
            >
              <Trash2 className="w-3.5 h-3.5 text-amber-600" />
              <span>Select Unused ({unusedOrFlaggedList.length})</span>
            </button>

            <button
              type="button"
              disabled={isBulkDeleting || Boolean(batchProgress?.active) || unusedOrFlaggedList.length === 0}
              onClick={() => {
                const next: Record<string, boolean> = {};
                for (const it of unusedOrFlaggedList) next[it.id] = true;
                setSelectedIds(next);
                setBulkDeleteConfirm(true);
              }}
              className="px-2.5 py-1.5 rounded-md bg-red-700 hover:bg-red-800 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
              title="Select and permanently delete all unused, flagged, or duplicate data from the site in bulk completely"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete Unused ({unusedOrFlaggedList.length})</span>
            </button>

            <div className="flex items-center gap-1.5 flex-1 min-w-[240px] max-w-2xl">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Search title, ID, category, location, or file..."
                  className="w-full pl-8 pr-7 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F294D]/20 focus:border-[#0F294D]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      if (focusTarget) {
                        handleClearFocusTarget();
                      } else {
                        setSearchQuery('');
                      }
                    }}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                    aria-label="Clear search"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <button
                type="button"
                disabled={
                  Boolean(batchProgress?.active && !batchProgress?.isBackgroundAutoFix) ||
                  filteredItems.filter(it => it.id !== 'site-brand-logo').length === 0
                }
                onClick={() =>
                  void runBatchAutoFix(
                    filteredItems.filter(it => it.id !== 'site-brand-logo'),
                    {
                      forceRepatch: true,
                      sourceMode: autoPatchSourceMode
                    }
                  )
                }
                className="px-2.5 py-1.5 rounded-md bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
                title="Re-Fetch Fresh unique photos from the internet for the searched/filtered items (bypasses old cached images)"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>
                  Re-Fetch Fresh ({filteredItems.filter(it => it.id !== 'site-brand-logo').length})
                </span>
              </button>
            </div>
          </div>

          {/* Inline Top Pagination & Density Selector (No need to scroll to bottom to change page) */}
          <div className="flex flex-wrap items-center justify-between md:justify-end gap-1.5 text-xs text-slate-600 shrink-0">
            <span className="tabular-nums text-[11px] text-slate-500">
              {filteredItems.length === 0 ? 0 : (safePage - 1) * itemsPerPage + 1}–
              {Math.min(safePage * itemsPerPage, filteredItems.length)} of {filteredItems.length.toLocaleString()}
            </span>
            <select
              value={itemsPerPage}
              onChange={e => setItemsPerPage(Number(e.target.value) || DEFAULT_ITEMS_PER_PAGE)}
              aria-label="Items per page"
              className="px-1.5 py-1 text-xs bg-white border border-slate-300 rounded-md text-slate-700 font-medium focus:outline-none focus:border-[#0F294D]"
            >
              <option value={12}>12 / page</option>
              <option value={24}>24 / page</option>
              <option value={48}>48 / page</option>
              <option value={96}>96 / page</option>
            </select>
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                className="px-2 py-1 rounded-md bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 disabled:opacity-40 cursor-pointer inline-flex items-center"
                title="Previous page"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="px-1.5 font-mono tabular-nums text-[11px] text-slate-700">
                {safePage}/{totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                className="px-2 py-1 rounded-md bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 disabled:opacity-40 cursor-pointer inline-flex items-center"
                title="Next page"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Dedicated Selected Images Patch Bar (Wikimedia Stock, Commodity Vault, Upload & Delete) */}
        {selectedIdList.length > 0 && (
          <div className="px-3.5 sm:px-5 py-2.5 border-t border-blue-200 bg-blue-50/75 flex flex-col lg:flex-row lg:items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2 text-slate-900">
              <span className="font-bold text-[#0F294D]">
                {selectedIdList.length.toLocaleString()} Selected
              </span>
              {(selectedBreakdown.duplicates > 0 || selectedBreakdown.needsFix > 0 || selectedBreakdown.verified > 0) && (
                <span className="text-[11px] text-slate-600 font-mono tabular-nums">
                  {[
                    selectedBreakdown.duplicates > 0 ? `${selectedBreakdown.duplicates} duplicate` : '',
                    selectedBreakdown.needsFix > 0 ? `${selectedBreakdown.needsFix} needs fix` : '',
                    selectedBreakdown.verified > 0 ? `${selectedBreakdown.verified} verified` : ''
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={selectedPatchTargets.length === 0 || Boolean(localUploadProgress?.active)}
                onClick={() => {
                  setAutoPatchSourceMode('pick_photo_auto');
                  void runBatchAutoFix(selectedPatchTargets, {
                    sourceMode: 'pick_photo_auto',
                    forceRepatch: true
                  });
                }}
                className="px-2.5 py-1.5 rounded-md bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
                title="Auto-correct all selected images using the exact Pick Photo engine"
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>
                  {bgSnapshot.active
                    ? `Queue Pick Photo (${selectedPatchTargets.length})`
                    : `Pick Photo Auto (${selectedPatchTargets.length})`}
                </span>
              </button>
              <button
                type="button"
                disabled={selectedPatchTargets.length === 0 || Boolean(localUploadProgress?.active)}
                onClick={() => {
                  setAutoPatchSourceMode('verified_clean_photo');
                  void runBatchAutoFix(selectedPatchTargets, {
                    sourceMode: 'verified_clean_photo',
                    forceRepatch: true
                  });
                }}
                className="px-2.5 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
                title="Patch all selected images with Verified Clean Photo (blocks screenshots, spec cards & watermarks)"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>
                  {bgSnapshot.active
                    ? `Queue Clean Photo (${selectedPatchTargets.length})`
                    : `Clean Photo Fix (${selectedPatchTargets.length})`}
                </span>
              </button>
              <button
                type="button"
                disabled={selectedPatchTargets.length === 0 || Boolean(localUploadProgress?.active)}
                onClick={() => {
                  setAutoPatchSourceMode('wikimedia_first');
                  void runBatchAutoFix(selectedPatchTargets, {
                    sourceMode: 'wikimedia_first',
                    forceRepatch: true
                  });
                }}
                className="px-2.5 py-1.5 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
                title="Patch all selected images from Wikimedia Commons & approved stock"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>
                  {bgSnapshot.active
                    ? `Queue Stock (${selectedPatchTargets.length})`
                    : `Stock (${selectedPatchTargets.length})`}
                </span>
              </button>
              <button
                type="button"
                disabled={selectedPatchTargets.length === 0 || Boolean(localUploadProgress?.active)}
                onClick={() => {
                  setAutoPatchSourceMode('vault_only');
                  void runBatchAutoFix(selectedPatchTargets, {
                    sourceMode: 'vault_only',
                    forceRepatch: true
                  });
                }}
                className="px-2.5 py-1.5 rounded-md bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
                title="Patch all selected images from approved Commodity Media Vault"
              >
                <Globe className="w-3.5 h-3.5" />
                <span>
                  {bgSnapshot.active
                    ? `Queue Web (${selectedPatchTargets.length})`
                    : `Web Search (${selectedPatchTargets.length})`}
                </span>
              </button>
              <button
                type="button"
                disabled={Boolean(batchProgress?.active)}
                onClick={() => selectedRowsUploadInputRef.current?.click()}
                className="px-2.5 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
                title="Upload one image and apply it to every checked item"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Upload ({selectedIdList.length})</span>
              </button>
              <button
                type="button"
                disabled={isBulkDeleting || Boolean(localUploadProgress?.active)}
                onClick={() => setBulkDeleteConfirm(prev => !prev)}
                className="px-2.5 py-1.5 rounded-md bg-red-600 hover:bg-red-700 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
                title="Permanently delete selected listings & images from the entire website"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete ({selectedIdList.length})</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedIds({});
                  setBulkDeleteConfirm(false);
                }}
                className="px-2 py-1.5 rounded-md bg-white border border-slate-300 text-slate-600 hover:text-slate-900 text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
              >
                Clear
              </button>
            </div>
          </div>
        )}

        {/* Inline Bulk Permanent Delete Confirmation Bar */}
        {bulkDeleteConfirm && selectedIdList.length > 0 && (
          <div className="px-3.5 sm:px-5 py-2.5 border-t border-red-200 bg-red-50 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <div className="text-red-900 font-semibold">
              Permanently delete {selectedIdList.length} selected listing(s) and their image files from the entire website? This cannot be undone.
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                disabled={isBulkDeleting}
                onClick={() => {
                  const idSet = new Set(selectedIdList);
                  const targets = allItems.filter(it => idSet.has(it.id));
                  void handlePermanentDeleteEntireListing(targets);
                }}
                className="px-3 py-1.5 rounded-md bg-red-600 hover:bg-red-700 text-white font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isBulkDeleting ? 'Deleting...' : `Confirm Permanent Delete (${selectedIdList.length})`}</span>
              </button>
              <button
                type="button"
                disabled={isBulkDeleting}
                onClick={() => setBulkDeleteConfirm(false)}
                className="px-2.5 py-1.5 rounded-md bg-white border border-slate-300 text-slate-700 hover:text-slate-900 font-medium cursor-pointer whitespace-nowrap"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Status Notice Banner with Direct Live Check & Changed-Items Jump */}
      {bannerNotice && (
        <div
          className={`px-4 sm:px-5 py-2.5 border-b text-xs font-medium flex flex-wrap items-center justify-between gap-2.5 ${
            bannerNotice.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : bannerNotice.type === 'error'
                ? 'bg-red-50 border-red-200 text-red-900'
                : 'bg-blue-50 border-blue-200 text-blue-900'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0 flex-1">
            {bannerNotice.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 text-red-700" />
            )}
            <span className="break-words">{bannerNotice.text}</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {bannerNotice.changedItem && (
              <>
                <button
                  type="button"
                  onClick={() => handleCheckLiveOnSite(bannerNotice.changedItem!)}
                  className="px-2.5 py-1 rounded-md bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <MapPin className="w-3 h-3" />
                  <span>Check Live on Site</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewingLiveItem(bannerNotice.changedItem!)}
                  className="px-2.5 py-1 rounded-md bg-white hover:bg-emerald-100 text-emerald-900 border border-emerald-300 text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>Preview In App</span>
                </button>
              </>
            )}
            {bannerNotice.showChangedTabShortcut && scopeFilter !== 'CHANGED' && (
              <button
                type="button"
                onClick={() => setScopeFilter('CHANGED')}
                className="px-2.5 py-1 rounded-md bg-white hover:bg-emerald-100 text-emerald-900 border border-emerald-300 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <Clock className="w-3 h-3" />
                <span>View Changed Live ({stats.changedCount})</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setBannerNotice(null);
                backgroundAutoFixService.dismissNotice();
              }}
              className="p-1 rounded hover:bg-black/5 cursor-pointer shrink-0"
              aria-label="Dismiss notice"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Active Batch Auto-Fix / Re-Patch Progress Strip */}
      {batchProgress?.active && (
        <div className="px-4 sm:px-5 py-3 border-b border-blue-200 bg-blue-50/70 space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="font-semibold text-slate-900 flex flex-wrap items-center gap-1.5">
              <span>
                {batchProgress.isBackgroundAutoFix
                  ? `${batchProgress.forceRepatch ? 'Re-Patching' : 'Auto-Fixing'} (${batchProgress.completed} / ${batchProgress.total})`
                  : `Uploading images (${batchProgress.completed} / ${batchProgress.total})`}
              </span>
              {batchProgress.isBackgroundAutoFix && (
                <span className="px-1.5 py-0.5 rounded bg-orange-100 text-orange-800 border border-orange-200 text-[10px] font-bold">
                  {sourceModeShortLabel(batchProgress.sourceMode)}
                </span>
              )}
              <span className="text-slate-600 font-normal">
                {batchProgress.fixed} patched
                {batchProgress.isBackgroundAutoFix &&
                (batchProgress.pickPhotoFixed > 0 || batchProgress.alibabaFixed > 0 || batchProgress.googleFixed > 0)
                  ? ` (${[
                      batchProgress.pickPhotoFixed > 0 ? `Pick Photo: ${batchProgress.pickPhotoFixed}` : '',
                      batchProgress.alibabaFixed > 0 ? `Stock: ${batchProgress.alibabaFixed}` : '',
                      batchProgress.googleFixed > 0 ? `Wikimedia: ${batchProgress.googleFixed}` : ''
                    ]
                      .filter(Boolean)
                      .join(' · ')})`
                  : ''}
                {` · ${batchProgress.deletedOld} old files deleted`}
                {batchProgress.isBackgroundAutoFix ? ' · Keeps running if you switch pages' : ''}
              </span>
            </div>
            <button
              type="button"
              disabled={batchProgress.stopping}
              onClick={() => {
                if (batchProgress.isBackgroundAutoFix) {
                  void backgroundAutoFixService.stop();
                } else {
                  abortBatchRef.current = true;
                }
              }}
              className="px-3 py-1 rounded-md bg-white border border-red-300 text-red-700 hover:bg-red-50 text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-50"
            >
              {batchProgress.stopping ? 'Stopping...' : 'Stop Batch'}
            </button>
          </div>
          <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#0F294D] transition-all duration-200"
              style={{
                width: `${Math.min(100, Math.round((batchProgress.completed / Math.max(1, batchProgress.total)) * 100))}%`
              }}
            />
          </div>
          <div className="text-xs text-slate-600 truncate">
            Processing: {batchProgress.currentLabel}
          </div>
        </div>
      )}

      {/* Multi-File Bulk Uploader Panel */}
      {showBulkUploader && (
        <div className="px-4 sm:px-5 py-4 border-b border-slate-200 bg-slate-50 space-y-3">
          <div
            onDragOver={e => e.preventDefault()}
            onDrop={e => {
              e.preventDefault();
              handleBulkFilesAdded(e.dataTransfer.files);
            }}
            onClick={() => bulkFileInputRef.current?.click()}
            className="border-2 border-dashed border-slate-300 hover:border-[#0F294D] bg-white rounded-lg p-5 text-center cursor-pointer transition-colors"
          >
            <Upload className="w-5 h-5 text-slate-500 mx-auto mb-1.5" />
            <div className="text-xs sm:text-sm font-semibold text-slate-900">
              Drop multiple images here or click to select files
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              Filenames matching a Product ID or title auto-assign automatically. Replaced old images are permanently deleted from server storage.
            </div>
          </div>

          {bulkQueue.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-semibold text-slate-700 tabular-nums">
                  {bulkQueue.length} file(s) staged · {bulkQueue.filter(q => Boolean(q.targetId)).length} assigned
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={bulkTargetFilter}
                    onChange={e => setBulkTargetFilter(e.target.value)}
                    placeholder="Filter dropdown targets by ID or name..."
                    className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md w-56 focus:outline-none focus:border-[#0F294D]"
                  />
                  <button
                    type="button"
                    disabled={isBulkUploading}
                    onClick={() => {
                      bulkQueue.forEach(q => URL.revokeObjectURL(q.previewUrl));
                      setBulkQueue([]);
                    }}
                    className="px-3 py-1.5 rounded-md bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-50"
                  >
                    Clear Queue
                  </button>
                  <button
                    type="button"
                    disabled={isBulkUploading || bulkQueue.filter(q => q.targetId && q.state !== 'done').length === 0}
                    onClick={() => void handleRunBulkUploadQueue()}
                    className="px-3.5 py-1.5 rounded-md bg-[#0F294D] hover:bg-blue-900 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>
                      {isBulkUploading
                        ? 'Uploading & Replacing...'
                        : `Upload & Replace Assigned (${bulkQueue.filter(q => q.targetId && q.state !== 'done').length})`}
                    </span>
                  </button>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200 max-h-72 overflow-y-auto">
                {bulkQueue.map(qItem => {
                  const matchedOpt = qItem.targetId ? allItems.find(it => it.id === qItem.targetId) : undefined;
                  const optionsToRender =
                    matchedOpt && !bulkTargetOptions.some(o => o.id === matchedOpt.id)
                      ? [matchedOpt, ...bulkTargetOptions]
                      : bulkTargetOptions;
                  return (
                    <div key={qItem.queueId} className="px-3 py-2 flex flex-col sm:flex-row sm:items-center gap-2.5">
                      <img
                        src={qItem.previewUrl}
                        alt={qItem.file.name}
                        className="w-12 h-10 rounded object-cover border border-slate-200 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-slate-900 truncate">{qItem.file.name}</div>
                        <div className="text-xs text-slate-500">
                          {(qItem.file.size / 1024).toFixed(1)} KB · {qItem.message || qItem.matchNote}
                        </div>
                      </div>
                      <select
                        value={qItem.targetId}
                        disabled={isBulkUploading || qItem.state === 'done'}
                        onChange={e => {
                          const val = e.target.value;
                          setBulkQueue(prev =>
                            prev.map(x =>
                              x.queueId === qItem.queueId ? { ...x, targetId: val, matchNote: 'Manual assignment' } : x
                            )
                          );
                        }}
                        className="w-full sm:w-72 px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#0F294D]"
                      >
                        <option value="">-- Choose Product / Category / Banner --</option>
                        {optionsToRender.map(opt => (
                          <option key={opt.id} value={opt.id}>
                            [{opt.type}] {opt.title.slice(0, 48)} ({opt.id})
                          </option>
                        ))}
                      </select>
                      <div className="flex items-center gap-2 shrink-0">
                        {qItem.state === 'done' && (
                          <span className="text-xs font-semibold text-emerald-700">Replaced</span>
                        )}
                        {qItem.state === 'error' && (
                          <span className="text-xs font-semibold text-red-600">Error</span>
                        )}
                        <button
                          type="button"
                          disabled={isBulkUploading}
                          onClick={() => {
                            URL.revokeObjectURL(qItem.previewUrl);
                            setBulkQueue(prev => prev.filter(x => x.queueId !== qItem.queueId));
                          }}
                          className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                          aria-label="Remove file"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ZERO-GLIDE SELF-CONTAINED ITEM DECK (Every Option Visible In-Place on Mobile & Full-Screen PC) */}
      <div className="p-3 sm:p-4 bg-slate-50/60 space-y-3">
        {focusTarget && (
          <div
            data-testid="studio-focused-target-banner"
            className="px-3.5 py-2.5 rounded-lg border border-orange-300 bg-orange-50/90 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
          >
            <div className="min-w-0 w-full sm:flex-1 space-y-1">
              <div className="font-bold text-slate-900 flex flex-wrap items-center gap-1.5">
                <span className="px-1.5 py-0.5 rounded bg-[#EA580C] text-white text-[10px] font-bold uppercase tracking-wide shrink-0">
                  Editing Selected Image
                </span>
                <span className="truncate max-w-full">{focusTarget.title || focusTarget.id}</span>
                <span className="font-mono text-[11px] font-normal text-slate-500 truncate max-w-full">
                  ({focusedResolvedId || focusTarget.id})
                </span>
              </div>
              <div className="text-[11px] text-slate-700 leading-snug">
                Click any correction option directly below: Upload, Pick Photo, Pick Auto, Clean Fix, Stock, Inspect, Crop, URL, Live, or Delete.
              </div>
            </div>
            <button
              type="button"
              onClick={handleClearFocusTarget}
              className="self-start sm:self-center px-3 py-1.5 rounded-md bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
            >
              <X className="w-3.5 h-3.5" />
              <span>Show All Site Images ({stats.total.toLocaleString()})</span>
            </button>
          </div>
        )}
        {isLoadingInventory && pageItems.length === 0 ? (
          <div
            className={
              layoutMode === 'GRID'
                ? 'grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-3'
                : 'grid grid-cols-1 gap-2.5'
            }
          >
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="bg-white border border-slate-200 rounded-lg p-3 animate-pulse space-y-2.5"
              >
                <div className="flex items-start gap-3">
                  <div className="w-20 h-16 bg-slate-200 rounded-md shrink-0" />
                  <div className="flex-1 space-y-1.5">
                    <div className="h-3.5 w-3/4 bg-slate-200 rounded" />
                    <div className="h-3 w-1/2 bg-slate-100 rounded" />
                    <div className="h-3 w-2/3 bg-slate-100 rounded" />
                  </div>
                </div>
                <div className="h-7 w-full bg-slate-100 rounded" />
              </div>
            ))}
          </div>
        ) : pageItems.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-lg py-10 px-6 text-center text-sm text-slate-500">
            {scopeFilter === 'CHANGED'
              ? 'No live changed images recorded yet. Upload, paste a URL, or Auto-Fix any item and it will appear here in real time.'
              : scopeFilter === 'NEEDS_FIX'
                ? 'Every scanned image across the entire site is verified on server storage.'
                : 'No matching site items found for your search filter.'}
          </div>
        ) : (
          <div
            className={
              layoutMode === 'GRID'
                ? 'grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-3'
                : 'grid grid-cols-1 gap-2.5'
            }
          >
            {pageItems.map((item, idx) => {
              const isSelected = Boolean(selectedIds[item.id]);
              const rowBusyLabel = busyRowIds[item.id];
              const isEditingUrl = urlEditor?.itemId === item.id;
              const isConfirmingDelete = deleteConfirmId === item.id;
              const thumbSrc = (() => {
                if (!item.currentUrl) return '';
                if (!item.currentUrl.startsWith('/assets/uploads/')) return item.currentUrl;
                const optimized = optimizeImageUrl(item.currentUrl, { width: 200, isThumbnail: true });
                if (item.changedAtMs > 0 && !optimized.includes('v=')) {
                  return `${optimized}${optimized.includes('?') ? '&' : '?'}v=${item.changedAtMs}`;
                }
                return optimized;
              })();

              const isBgQueued = bgSnapshot.active && bgQueuedSet.has(item.id);
              const statusText = isBgQueued
                ? item.id === bgSnapshot.currentItemId
                  ? 'Auto-Fixing...'
                  : 'Queued'
                : item.status === 'VERIFIED'
                  ? 'Verified'
                  : item.status === 'DUPLICATE'
                    ? 'Duplicate'
                    : 'Needs Image';

              const statusColorClass = isBgQueued
                ? 'text-blue-700'
                : item.status === 'VERIFIED'
                  ? 'text-emerald-700'
                  : item.status === 'DUPLICATE'
                    ? 'text-amber-700'
                    : 'text-red-700';

              const shortFileName = item.currentUrl
                ? item.currentUrl.split('?')[0].split('/').pop() || item.currentUrl
                : 'No server file';

              const isFocusedTargetCard = Boolean(focusedResolvedId && item.id === focusedResolvedId);

              return (
                <div
                  key={item.id}
                  id={isFocusedTargetCard ? 'studio-focused-target-card' : undefined}
                  onDragOver={e => {
                    e.preventDefault();
                    if (dragOverRowId !== item.id) setDragOverRowId(item.id);
                  }}
                  onDragLeave={e => {
                    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
                    if (dragOverRowId === item.id) setDragOverRowId(null);
                  }}
                  onDrop={e => {
                    e.preventDefault();
                    setDragOverRowId(null);
                    const droppedFile = e.dataTransfer.files?.[0];
                    if (!droppedFile || !droppedFile.type.startsWith('image/')) return;
                    void (async () => {
                      setBannerNotice(null);
                      const out = await executeReplaceImage(item, { file: droppedFile });
                      if (out.success) {
                        setBannerNotice({
                          type: 'success',
                          text: `Dropped & replaced image for "${item.title}" — Located at ${item.siteLocationLabel}${
                            out.deletedCount > 0
                              ? ` (${out.deletedCount} old file permanently deleted from server).`
                              : '.'
                          }`,
                          changedItem: item,
                          showChangedTabShortcut: true
                        });
                      } else {
                        setBannerNotice({
                          type: 'error',
                          text: `Drop upload failed for "${item.title}": ${out.message}`
                        });
                      }
                    })();
                  }}
                  className={`border rounded-lg p-3 transition-colors flex flex-col justify-between ${
                    dragOverRowId === item.id
                      ? 'border-emerald-500 bg-emerald-50/40 ring-2 ring-emerald-500/30'
                      : isFocusedTargetCard
                        ? 'border-[#EA580C] bg-orange-50/35 ring-2 ring-[#EA580C]/40 shadow-sm'
                        : isSelected
                          ? 'border-[#0F294D] bg-blue-50/25 ring-1 ring-[#0F294D]/20'
                          : item.status === 'DUPLICATE'
                            ? 'border-amber-400 bg-amber-50/35 ring-1 ring-amber-400/30'
                            : 'bg-white border-slate-200 hover:border-slate-300'
                  }`}
                >
                  {/* Top Content Area: Checkbox + Thumbnail + Complete Item Details */}
                  <div
                    className={
                      layoutMode === 'ROWS'
                        ? 'flex flex-col lg:flex-row lg:items-center justify-between gap-3'
                        : 'space-y-2.5'
                    }
                  >
                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                      {/* Select Checkbox */}
                      <button
                        type="button"
                        onClick={() => toggleSelectRow(item.id)}
                        className="mt-0.5 text-slate-400 hover:text-slate-900 cursor-pointer shrink-0"
                        aria-label={`Select ${item.title}`}
                      >
                        {isSelected ? (
                          <CheckSquare className="w-4 h-4 text-[#0F294D]" />
                        ) : (
                          <Square className="w-4 h-4" />
                        )}
                      </button>

                      {/* Crisp Thumbnail Preview (Click to open 50-photo Inspector) */}
                      <button
                        type="button"
                        onClick={() => setInspectingItem(item)}
                        title="Click to inspect & choose from verified photos"
                        className="w-20 h-16 sm:w-22 sm:h-18 rounded-md border border-slate-200 hover:border-[#0F294D] bg-slate-100 overflow-hidden flex items-center justify-center shrink-0 cursor-pointer group relative"
                      >
                        {thumbSrc && brokenThumbUrls[item.id] !== item.currentUrl && !isSyntheticSpecCardOrPlaceholder(item.currentUrl) ? (
                          <img
                            src={thumbSrc}
                            alt={item.title}
                            referrerPolicy="no-referrer"
                            loading={idx < 12 ? 'eager' : 'lazy'}
                            decoding="async"
                            onError={e => {
                              const imgEl = e.currentTarget;
                              if (imgEl.dataset.fallbackApplied === '1') return;
                              const fallbackDirect = item.currentUrl.split('?')[0];
                              if (
                                fallbackDirect &&
                                imgEl.dataset.retriedDirect !== '1' &&
                                imgEl.getAttribute('src') !== fallbackDirect
                              ) {
                                imgEl.dataset.retriedDirect = '1';
                                imgEl.src = fallbackDirect;
                                return;
                              }
                              imgEl.dataset.fallbackApplied = '1';
                              setBrokenThumbUrls(prev =>
                                prev[item.id] === item.currentUrl
                                  ? prev
                                  : { ...prev, [item.id]: item.currentUrl }
                              );
                            }}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                          />
                        ) : (
                          <span className="text-[10px] text-slate-400 font-medium text-center px-1 leading-tight">
                            {busyRowIds[item.id] ? 'Fixing...' : 'No Image'}
                          </span>
                        )}
                      </button>

                      {/* Right Info Stack: Status + Full Title + Metadata + Live Location */}
                      <div className="min-w-0 flex-1">
                        {/* Status & Live New-Tab Row */}
                        <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
                          <button
                            type="button"
                            onClick={() => setInspectingItem(item)}
                            className={`font-semibold hover:underline cursor-pointer inline-flex items-center gap-1 ${statusColorClass}`}
                          >
                            {item.status === 'DUPLICATE' ? (
                              <span
                                className="px-1.5 py-0.5 rounded bg-amber-100 border border-amber-300 text-amber-900 font-bold text-[10px]"
                                title="Click to compare duplicate / shared listings side-by-side and switch directly between them"
                              >
                                Duplicate{(() => {
                                  const urlPeers = duplicatePeersByUrl.get(item.currentUrl) || [];
                                  const serverPeers = serverIntegrityAudit.duplicatePeersById[item.id] || [];
                                  const count = Math.max(
                                    urlPeers.length,
                                    serverPeers.length > 0 ? serverPeers.length + 1 : 0
                                  );
                                  return count > 1 ? ` · ${count}x · Compare` : ' · Compare';
                                })()}
                              </span>
                            ) : (
                              <span>{statusText}</span>
                            )}
                            {item.changedAtMs > 0 && (
                              <span className="text-slate-500 font-normal ml-1 tabular-nums">
                                · {formatRelativeChangeTime(item.changedAtMs)}
                              </span>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => setPreviewingLiveItem(item)}
                            className="text-[11px] font-medium text-slate-500 hover:text-slate-900 hover:underline inline-flex items-center gap-0.5 shrink-0 cursor-pointer"
                            title="Preview live page inside the studio"
                          >
                            <span>Preview</span>
                            <ExternalLink className="w-2.5 h-2.5" />
                          </button>
                        </div>

                        {/* Item Title (2-line readable clamp, never truncated to 3 words) */}
                        <button
                          type="button"
                          onClick={() => setInspectingItem(item)}
                          className="text-xs sm:text-sm font-semibold text-slate-900 hover:text-[#0F294D] hover:underline text-left line-clamp-2 leading-snug mt-0.5 cursor-pointer"
                          title={item.title}
                        >
                          {item.title}
                        </button>

                        {/* Unboxed Metadata: TYPE · ID · Category */}
                        <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-1 mt-0.5 leading-tight">
                          <span className="font-semibold text-slate-700">{item.type.replace('_', ' ')}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono text-slate-600 break-all">{item.id}</span>
                          {item.category && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="truncate max-w-[150px]">{item.category}</span>
                            </>
                          )}
                        </div>

                        {/* Live Site Location & Compact Server Filename */}
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1 text-[11px]">
                          <button
                            type="button"
                            onClick={() => handleCheckLiveOnSite(item)}
                            className="inline-flex items-center gap-1 text-[#0F294D] hover:text-[#EA580C] font-medium hover:underline cursor-pointer text-left min-w-0"
                            title={`Jump to live site location: ${item.siteLocationLabel}`}
                          >
                            <MapPin className="w-3 h-3 shrink-0" />
                            <span className="truncate max-w-[230px] sm:max-w-[280px]">{item.siteLocationLabel}</span>
                          </button>
                          <span aria-hidden="true" className="text-slate-300">·</span>
                          <span
                            className="font-mono text-[10px] text-slate-400 truncate max-w-[170px]"
                            title={toCanonicalTradeHeavenAssetUrl(item.currentUrl) || 'No server file assigned'}
                          >
                            {shortFileName}
                          </span>
                          {item.currentUrl && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                const fullAssetUrl = toCanonicalTradeHeavenAssetUrl(item.currentUrl);
                                void copyTextToClipboard(fullAssetUrl).then((ok) => {
                                  if (ok) {
                                    setBannerNotice({
                                      type: 'success',
                                      text: `Copied canonical Trade Heaven image URL: ${fullAssetUrl}`,
                                      changedItem: item
                                    });
                                  }
                                });
                              }}
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-300 text-slate-600 hover:text-blue-700 text-[10px] font-semibold cursor-pointer transition-colors"
                              title={`Copy full Trade Heaven URL: ${toCanonicalTradeHeavenAssetUrl(item.currentUrl)}`}
                            >
                              <Copy className="w-2.5 h-2.5" />
                              <span>Copy URL</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* ALL-IN-ONE ACTION STRIP (Always Visible In-Place on Mobile & PC — Zero Horizontal Gliding) */}
                    <div
                      className={
                        layoutMode === 'ROWS'
                          ? 'pt-2 lg:pt-0 border-t lg:border-t-0 border-slate-100 flex flex-wrap items-center gap-1.5 shrink-0'
                          : 'pt-2 border-t border-slate-100 flex flex-wrap items-center gap-1.5'
                      }
                    >
                      <button
                        type="button"
                        disabled={Boolean(rowBusyLabel) || Boolean(batchProgress?.active)}
                        onClick={() => {
                          rowUploadTargetRef.current = item;
                          rowFileInputRef.current?.click();
                        }}
                        className="px-2.5 py-1.5 rounded-md bg-[#0F294D] hover:bg-blue-900 text-white text-xs font-semibold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                        title="Upload new image from device"
                      >
                        <Upload className="w-3 h-3" />
                        <span>{rowBusyLabel === 'Uploading...' ? 'Uploading...' : 'Upload'}</span>
                      </button>

                      <button
                        type="button"
                        disabled={Boolean(rowBusyLabel) || Boolean(batchProgress?.active)}
                        onClick={() => setVisualPickingItem(item)}
                        className="px-2.5 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                        title="Visually browse clean, watermark-free candidate photos and pick the exact real photo"
                      >
                        <ImageIcon className="w-3 h-3" />
                        <span>Pick Photo</span>
                      </button>

                      <button
                        type="button"
                        disabled={Boolean(rowBusyLabel) || Boolean(batchProgress?.active)}
                        onClick={() => void handleAutoFixSingle(item, 'pick_photo_auto')}
                        className="px-2.5 py-1.5 rounded-md bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 text-xs font-semibold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                        title="1-click auto-pick the top clean watermark-free photo using the Pick Photo engine"
                      >
                        <Wand2 className={`w-3 h-3 ${rowBusyLabel === 'Pick Auto...' ? 'animate-spin' : ''}`} />
                        <span>{rowBusyLabel === 'Pick Auto...' ? 'Picking...' : 'Pick Auto'}</span>
                      </button>

                      <button
                        type="button"
                        disabled={Boolean(rowBusyLabel) || Boolean(batchProgress?.active)}
                        onClick={() => void handleAutoFixSingle(item, 'verified_clean_photo')}
                        className="px-2.5 py-1.5 rounded-md bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-semibold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                        title="1-click Verified Clean Photo fix (smart B2B disambiguation, blocks screenshots & watermarks)"
                      >
                        <CheckCircle2 className={`w-3 h-3 ${rowBusyLabel === 'Clean Photo...' ? 'animate-spin' : ''}`} />
                        <span>{rowBusyLabel === 'Clean Photo...' ? 'Fixing...' : 'Clean Fix'}</span>
                      </button>

                      <button
                        type="button"
                        disabled={Boolean(rowBusyLabel) || Boolean(batchProgress?.active)}
                        onClick={() => void handleAutoFixSingle(item, 'wikimedia_first')}
                        className="px-2.5 py-1.5 rounded-md bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 text-xs font-semibold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                        title="1-click patch this image from Wikimedia Commons & approved stock"
                      >
                        <RotateCcw className={`w-3 h-3 ${rowBusyLabel === 'Wikimedia...' ? 'animate-spin' : ''}`} />
                        <span>{rowBusyLabel === 'Wikimedia...' ? 'Fixing...' : 'Stock'}</span>
                      </button>

                      <button
                        type="button"
                        disabled={Boolean(rowBusyLabel) || Boolean(batchProgress?.active)}
                        onClick={() => setInspectingItem(item)}
                        className="px-2.5 py-1.5 rounded-md bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-xs font-semibold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                        title="Open full image inspector & media library"
                      >
                        <Eye className="w-3 h-3 text-[#0F294D]" />
                        <span>Inspect</span>
                      </button>

                      <button
                        type="button"
                        disabled={!item.currentUrl || Boolean(rowBusyLabel) || Boolean(batchProgress?.active)}
                        onClick={() => setCroppingItem(item)}
                        className="px-2 py-1.5 rounded-md bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-xs font-medium inline-flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-40"
                        title="Crop, rotate, zoom, or adjust image filters"
                      >
                        <Crop className="w-3 h-3" />
                        <span>Crop</span>
                      </button>

                      <button
                        type="button"
                        disabled={Boolean(rowBusyLabel)}
                        onClick={() => {
                          setDeleteConfirmId(null);
                          setUrlEditor(isEditingUrl ? null : { itemId: item.id, value: item.currentUrl || '' });
                        }}
                        className={`px-2 py-1.5 rounded-md border text-xs font-medium inline-flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                          isEditingUrl
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300'
                        }`}
                        title="Paste direct image URL"
                      >
                        <Link2 className="w-3 h-3" />
                        <span>URL</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleCheckLiveOnSite(item)}
                        className="px-2 py-1.5 rounded-md bg-white hover:bg-slate-100 text-slate-700 hover:text-[#0F294D] border border-slate-300 text-xs font-medium inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                        title={`View live on site: ${item.siteLocationLabel}`}
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>Live</span>
                      </button>

                      <button
                        type="button"
                        disabled={Boolean(rowBusyLabel)}
                        onClick={() => {
                          setUrlEditor(null);
                          setDeleteConfirmId(isConfirmingDelete ? null : item.id);
                        }}
                        className={`px-2 py-1.5 rounded-md border text-xs font-semibold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-40 ${
                          isConfirmingDelete
                            ? 'bg-red-600 text-white border-red-600'
                            : 'bg-red-50/70 hover:bg-red-100 text-red-700 border-red-200 hover:border-red-300'
                        }`}
                        title="Permanently delete this listing from website or delete its image"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>{rowBusyLabel === 'Deleting...' ? 'Deleting...' : 'Delete'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Inline URL Editor (Expands cleanly inside the card) */}
                  {isEditingUrl && (
                    <div className="mt-2.5 pt-2.5 border-t border-slate-200 flex flex-col sm:flex-row items-stretch sm:items-center gap-1.5">
                      <input
                        type="text"
                        value={urlEditor.value}
                        onChange={e => setUrlEditor({ itemId: item.id, value: e.target.value })}
                        placeholder="Paste https://... or /assets/uploads/... URL"
                        className="flex-1 px-2.5 py-1.5 text-xs font-mono bg-slate-50 border border-slate-300 rounded-md focus:outline-none focus:bg-white focus:border-[#0F294D]"
                      />
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleSaveInlineUrl(item)}
                          className="flex-1 sm:flex-initial px-3 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Save URL</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setUrlEditor(null)}
                          className="px-2.5 py-1.5 rounded-md bg-white border border-slate-300 text-slate-600 hover:text-slate-900 text-xs font-medium cursor-pointer whitespace-nowrap"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Inline Delete Confirmation: Permanent Delete Entire Listing + Image OR Image Only */}
                  {isConfirmingDelete && (
                    <div className="mt-2.5 pt-2.5 border-t border-red-200 bg-red-50/85 -mx-3 -mb-3 p-3 rounded-b-lg flex flex-col gap-2 text-xs">
                      <div className="text-red-900 font-medium leading-snug">
                        {item.type === 'SITE_ASSET'
                          ? `Permanently delete image (${shortFileName}) and clear this site banner slot?`
                          : `Permanently delete "${item.title}" (${item.type.replace('_', ' ')}) from the entire website & server storage?`}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {item.type !== 'SITE_ASSET' && (
                          <button
                            type="button"
                            onClick={() => void handlePermanentDeleteEntireListing([item])}
                            className="px-3 py-1.5 rounded-md bg-red-600 hover:bg-red-700 text-white font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete Listing & Image</span>
                          </button>
                        )}
                        {item.currentUrl && (
                          <button
                            type="button"
                            onClick={() => void handlePermanentDeleteItemImage(item)}
                            className={`px-3 py-1.5 rounded-md font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                              item.type === 'SITE_ASSET'
                                ? 'bg-red-600 hover:bg-red-700 text-white'
                                : 'bg-white hover:bg-red-100 text-red-700 border border-red-300'
                            }`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>{item.type === 'SITE_ASSET' ? 'Delete Image & Clear Slot' : 'Delete Image Only'}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setDeleteConfirmId(null)}
                          className="px-2.5 py-1.5 rounded-md bg-white border border-slate-300 text-slate-700 hover:text-slate-900 font-medium cursor-pointer whitespace-nowrap"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Bottom Pagination Footer */}
      <div className="px-4 sm:px-5 py-3 border-t border-slate-200 bg-white flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
        <div className="tabular-nums">
          Showing {filteredItems.length === 0 ? 0 : (safePage - 1) * itemsPerPage + 1}–
          {Math.min(safePage * itemsPerPage, filteredItems.length)} of {filteredItems.length.toLocaleString()} items
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => {
              setCurrentPage(Math.max(1, safePage - 1));
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="px-2.5 py-1.5 rounded-md bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 disabled:opacity-40 cursor-pointer inline-flex items-center gap-1 whitespace-nowrap"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Prev</span>
          </button>
          <span className="px-2 font-mono tabular-nums text-slate-700">
            Page {safePage} / {totalPages}
          </span>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => {
              setCurrentPage(Math.min(totalPages, safePage + 1));
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="px-2.5 py-1.5 rounded-md bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 disabled:opacity-40 cursor-pointer inline-flex items-center gap-1 whitespace-nowrap"
          >
            <span>Next</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* All-In-One Inspector Modal (Candidates + Manual Upload + Crop + Auto-Fix + URL + Live Check) */}
      {inspectingItem && (
        <AdminQuickImageInspectorModal
          key={inspectingItem.id}
          product={
            {
              id: inspectingItem.id,
              title: inspectingItem.title,
              category: inspectingItem.category,
              images: inspectingItem.currentUrl ? [inspectingItem.currentUrl] : [],
              description: inspectingItem.specifications || inspectingItem.siteLocationLabel,
              moq: 1,
              price: '0',
              supplierId: 'admin',
              supplierName: 'Trade Heaven',
              supplierCountry: 'Global'
            } as unknown as Product
          }
          currentImageUrl={inspectingItem.currentUrl}
          targetType={inspectingItem.type}
          fieldPath={inspectingItem.fieldPath}
          siteLocationLabel={inspectingItem.siteLocationLabel}
          liveHref={inspectingItem.liveHref}
          status={inspectingItem.status}
          statusDetail={inspectingItem.statusDetail}
          allSiteItems={allItems}
          onSwitchToEditItem={(targetId, fallbackOwner) => {
            const cleanTargetId = String(targetId || '').trim();
            const strippedId = cleanTargetId.replace(/^prod-db-/i, '');
            const cleanUrl = String(fallbackOwner?.currentUrl || '').split('?')[0].split('#')[0].trim();
            const target =
              allItems.find(it => it.id === cleanTargetId) ||
              allItems.find(it => it.id.replace(/^prod-db-/i, '') === strippedId) ||
              allItems.find(it => it.title.toLowerCase() === cleanTargetId.toLowerCase()) ||
              (cleanUrl
                ? allItems.find(it => it.currentUrl.split('?')[0].split('#')[0].trim() === cleanUrl)
                : undefined);
            if (target) {
              setInspectingItem(target);
              return;
            }
            if (fallbackOwner) {
              const synthType: SiteImageTargetType =
                fallbackOwner.type === 'CATEGORY' ||
                fallbackOwner.type === 'RFQ' ||
                fallbackOwner.type === 'HERO_SLIDE' ||
                fallbackOwner.type === 'SITE_ASSET'
                  ? fallbackOwner.type
                  : 'PRODUCT';
              setInspectingItem({
                id: cleanTargetId || `media-${Date.now()}`,
                type: synthType,
                title: fallbackOwner.title || cleanTargetId || 'Trade Heaven Catalog Image',
                category: fallbackOwner.category || 'Trade Heaven Catalog',
                baseUrl: fallbackOwner.currentUrl,
                currentUrl: fallbackOwner.currentUrl,
                status: 'VERIFIED',
                statusDetail: 'Active Trade Heaven image override',
                changedAtMs: Date.now(),
                isChangedLive: false,
                siteLocationLabel: fallbackOwner.siteLocationLabel || 'Trade Heaven Product Catalog',
                liveRouteView: synthType === 'RFQ' ? 'BUY_LEADS' : 'PRODUCT_DIRECTORY',
                liveHref: fallbackOwner.liveHref || `/?view=PRODUCT_DIRECTORY&product=${encodeURIComponent(cleanTargetId)}`
              });
            }
          }}
          duplicatePeers={(() => {
            const urlPeers = inspectingItem.currentUrl
              ? (duplicatePeersByUrl.get(inspectingItem.currentUrl) || []).filter(p => p.id !== inspectingItem.id)
              : [];
            const serverPeers = (serverIntegrityAudit.duplicatePeersById[inspectingItem.id] || []).filter(
              p => p.id !== inspectingItem.id
            );
            const merged = new Map<string, { id: string; title: string; type: string }>();
            for (const p of [...urlPeers, ...serverPeers]) {
              if (!merged.has(p.id)) merged.set(p.id, p);
            }
            return merged.size > 0 ? Array.from(merged.values()) : undefined;
          })()}
          onCheckLiveOnSite={() => handleCheckLiveOnSite(inspectingItem)}
          onImageDeleted={(_id, deletedFile) => {
            if (deletedFile) {
              backgroundAutoFixService.recordManualSessionChange([
                { id: inspectingItem.id, deletedOldCount: 1, action: 'UPLOAD' }
              ]);
            }
            void refreshFromServer().catch(() => {});
            setStateVersion(v => v + 1);
            setBannerNotice({
              type: 'success',
              text: deletedFile
                ? `Permanently deleted "${inspectingItem.title}" image file from server storage.`
                : `Cleared image override for "${inspectingItem.title}".`,
              changedItem: inspectingItem
            });
          }}
          onClose={() => setInspectingItem(null)}
          onImageUpdated={(id, newUrl, _activityMs, meta) => {
            const cleanBaseUrl = newUrl.startsWith('/assets/uploads/') || newUrl.startsWith('/uploads/')
              ? newUrl.split('?')[0]
              : newUrl;
            const deletedCount = Array.isArray(meta?.deletedOldUrls) ? meta.deletedOldUrls.length : 0;
            void applyLocalSync([
              {
                id,
                type: inspectingItem.type,
                newUrl: cleanBaseUrl,
                deletedOldUrls: meta?.deletedOldUrls,
                replacedOldUrls: meta?.replacedOldUrls,
                updatedAt: meta?.updatedAt,
                action: meta?.action || 'UPLOAD'
              }
            ]);
            setBannerNotice({
              type: 'success',
              text: `Updated "${inspectingItem.title}" (${newUrl}) — Located at ${inspectingItem.siteLocationLabel}${
                deletedCount > 0 ? ` (${deletedCount} old file permanently deleted from server).` : '.'
              }`,
              changedItem: { ...inspectingItem, currentUrl: newUrl },
              showChangedTabShortcut: true
            });
          }}
        />
      )}

      {/* Direct Crop / Rotate / Filter Editor Modal */}
      {croppingItem && croppingItem.currentUrl && (
        <ImageEditingOverlay
          imageSrc={croppingItem.currentUrl}
          imageName={croppingItem.title}
          onSave={editedDataUrl => void handleSaveCroppedRowImage(croppingItem, editedDataUrl)}
          onClose={() => setCroppingItem(null)}
        />
      )}

      {/* Visual Clean Photo Picker Modal (Preview 18 disambiguated watermark-free photos & save in 1 click) */}
      {visualPickingItem && (
        <VisualPhotoPickerModal
          target={{
            id: visualPickingItem.id,
            type: visualPickingItem.type,
            title: visualPickingItem.title,
            category: visualPickingItem.category,
            currentUrl: visualPickingItem.currentUrl,
            fieldPath: visualPickingItem.fieldPath,
            siteLocationLabel: visualPickingItem.siteLocationLabel
          }}
          onClose={() => setVisualPickingItem(null)}
          onApplied={({ id, newUrl, deletedOldUrls, updatedAt }) => {
            const targetItem = visualPickingItem;
            const cleanBaseUrl = newUrl.startsWith('/assets/uploads/') || newUrl.startsWith('/uploads/')
              ? newUrl.split('?')[0]
              : newUrl;
            void applyLocalSync([
              {
                id,
                type: targetItem.type,
                newUrl: cleanBaseUrl,
                deletedOldUrls,
                replacedOldUrls: targetItem.currentUrl ? [targetItem.currentUrl] : undefined,
                updatedAt,
                action: 'AUTO_FIX'
              }
            ]);
            setBannerNotice({
              type: 'success',
              text: `Saved chosen clean photo for "${targetItem.title}" — Located at ${targetItem.siteLocationLabel}${
                deletedOldUrls.length > 0 ? ` (${deletedOldUrls.length} old file deleted from server).` : '.'
              }`,
              changedItem: { ...targetItem, currentUrl: newUrl },
              showChangedTabShortcut: true
            });
          }}
        />
      )}

      {/* In-App Live Page Preview Modal (keeps browsing & editing 100% inside AI Studio!) */}
      {previewingLiveItem && (
        <div
          className="fixed inset-0 z-[170] bg-slate-950/80 flex items-center justify-center p-2 sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-label="In-App Live Page Preview"
          onClick={e => {
            if (e.target === e.currentTarget) setPreviewingLiveItem(null);
          }}
        >
          <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-5xl h-[88vh] flex flex-col overflow-hidden">
            <div className="px-4 py-2.5 bg-slate-900 text-white flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-bold truncate">In-App Live Preview · {previewingLiveItem.title}</div>
                <div className="text-[10px] font-mono text-slate-300 truncate">{previewingLiveItem.liveHref}</div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const target = previewingLiveItem;
                    setPreviewingLiveItem(null);
                    setInspectingItem(target);
                  }}
                  className="px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-700 text-xs font-semibold cursor-pointer"
                >
                  Edit Image
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewingLiveItem(null)}
                  className="px-2.5 py-1 rounded bg-slate-700 hover:bg-slate-600 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  Close
                </button>
              </div>
            </div>
            <iframe
              src={previewingLiveItem.liveHref}
              title={`Live preview for ${previewingLiveItem.title}`}
              className="flex-1 w-full bg-white border-0"
            />
          </div>
        </div>
      )}
    </div>
  );
};
