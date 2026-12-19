import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  ShieldCheck,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  Search,
  Image as ImageIcon,
  Copy,
  ChevronDown,
  ChevronUp,
  ArrowRight,
  Upload,
  Wand2,
  RotateCcw,
  Link2,
  Eye,
  Check,
  ChevronLeft,
  ChevronRight,
  Crop,
  X,
  Maximize2,
  ExternalLink,
  CheckSquare,
  Square,
  StopCircle,
  Lock,
  Database
} from 'lucide-react';
import {
  runCatalogImageAuditAndCleanup,
  fixSingleCatalogImage,
  verifyAndLockSavedCatalogImages,
  fetchVisualProductImages,
  matchesProductHeadingSearch,
  getTradeHeavenImageUsageInfo,
  CatalogImageAuditSummary,
  CatalogImageAuditLogItem,
  CatalogScannedCleanRecord,
  ServerVerifyLockVaultResult,
  VisualProductImageCandidate
} from '../../services/visualProductImageService';
import { productImageManagerService } from '../../services/productImageManagerService';
import { useSiteContent } from '../../context/SiteContentContext';
import { CATEGORIES_TREE } from '../../data/mockData';
import { Product } from '../../types';
import { SafeImage } from '../common/SafeImage';
import { ImageEditingOverlay } from './ImageEditingOverlay';

interface CatalogImageAuditorWidgetProps {
  products?: Product[];
  onAuditCompleted?: (summary: CatalogImageAuditSummary) => void;
  onViewOnHomepage?: (record: { recordId: string; recordType: 'PRODUCT' | 'RFQ' | 'CATEGORY' | 'OVERRIDE' }) => void;
  hideRefreshAllButton?: boolean;
  refreshTrigger?: number;
}

type AuditorFilterTab = 'ALL_ISSUES' | 'DUPLICATE' | 'MISMATCHED' | 'CATEGORIES' | 'FIXED' | 'ALL_SCANNED';

interface UnifiedAuditRow {
  record_id: string;
  record_type: 'PRODUCT' | 'RFQ' | 'CATEGORY' | 'OVERRIDE';
  title: string;
  category: string;
  issue_type: 'DUPLICATE' | 'PLACEHOLDER_OR_MISSING' | 'MISMATCHED' | 'BROKEN_ASSET' | 'HEALTHY';
  issue_reason: string;
  old_image_url: string;
  new_image_url: string;
  query_used: string;
  status: 'FIXED' | 'FLAGGED' | 'CLEAN';
  source?: string;
  is_fallback_card?: boolean;
  updatedAt?: string;
  locked?: boolean;
  serverSavedVerified?: boolean;
  verifiedAt?: string;
  liveSynced?: boolean;
}

const ITEMS_PER_PAGE = 25;
const EMPTY_PRODUCTS: Product[] = [];

function withDisplayCacheBust(url: string | undefined, versionTag?: string): string {
  const clean = String(url || '').trim();
  if (!clean || clean === '(empty)' || clean === '(pending audit fix)') return '';
  if (clean.startsWith('data:') || clean.startsWith('blob:')) return clean;
  if (clean.startsWith('/assets/uploads/') && versionTag) {
    const base = clean.split('?')[0];
    return `${base}?v=${encodeURIComponent(versionTag)}`;
  }
  return clean;
}

export const CatalogImageAuditorWidget: React.FC<CatalogImageAuditorWidgetProps> = ({
  products = EMPTY_PRODUCTS,
  onAuditCompleted,
  onViewOnHomepage,
  hideRefreshAllButton = false,
  refreshTrigger
}) => {
  const [summary, setSummary] = useState<CatalogImageAuditSummary | null>(null);
  const [auditRows, setAuditRows] = useState<UnifiedAuditRow[]>([]);
  const [cleanRecords, setCleanRecords] = useState<CatalogScannedCleanRecord[]>([]);
  const [cleanLoaded, setCleanLoaded] = useState<boolean>(false);
  const [isLoadingCatalog, setIsLoadingCatalog] = useState<boolean>(false);

  const [isScanningPreview, setIsScanningPreview] = useState<boolean>(false);
  const [isRunningFix, setIsRunningFix] = useState<boolean>(false);
  const [fixingRecordIds, setFixingRecordIds] = useState<Record<string, boolean>>({});
  const [uploadingRecordIds, setUploadingRecordIds] = useState<Record<string, boolean>>({});

  const [alertMessage, setAlertMessage] = useState<{
    type: 'success' | 'info' | 'error';
    title: string;
    detail: string;
    actionRow?: UnifiedAuditRow;
  } | null>(null);

  const [showWorkbench, setShowWorkbench] = useState<boolean>(true);
  const [activeFilter, setActiveFilter] = useState<AuditorFilterTab>('ALL_ISSUES');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [currentPage, setCurrentPage] = useState<number>(1);

  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(null);
  const [stagedPreviewUrl, setStagedPreviewUrl] = useState<string>('');
  const [customUrlInput, setCustomUrlInput] = useState<string>('');

  const [candidatesByRecord, setCandidatesByRecord] = useState<Record<string, VisualProductImageCandidate[]>>({});
  const [loadingCandidatesFor, setLoadingCandidatesFor] = useState<string | null>(null);
  const [candidateError, setCandidateError] = useState<string | null>(null);
  const [candidateSearchQuery, setCandidateSearchQuery] = useState<string>('');
  const [isInspectorModalOpen, setIsInspectorModalOpen] = useState<boolean>(false);
  const [inspectorHighlightPulse, setInspectorHighlightPulse] = useState<boolean>(false);
  const [croppingRowTarget, setCroppingRowTarget] = useState<{ row: UnifiedAuditRow; imageSrc: string } | null>(null);
  const [copiedRecordLinkId, setCopiedRecordLinkId] = useState<string | null>(null);
  const [isEmbeddingSeo, setIsEmbeddingSeo] = useState<boolean>(false);
  const [selectedBulkIds, setSelectedBulkIds] = useState<Record<string, boolean>>({});
  const [isBulkRefetching, setIsBulkRefetching] = useState<boolean>(false);
  const [bulkRefetchProgress, setBulkRefetchProgress] = useState<{
    total: number;
    completed: number;
    succeeded: number;
    failed: number;
    currentTitle: string;
  } | null>(null);
  const bulkRefetchAbortRef = useRef<boolean>(false);
  const [isVerifyingVault, setIsVerifyingVault] = useState<boolean>(false);
  const [vaultStatus, setVaultStatus] = useState<ServerVerifyLockVaultResult | null>(null);

  const handleEmbedTradeHeavenSeoImages = useCallback(async () => {
    setIsEmbeddingSeo(true);
    setAlertMessage(null);
    try {
      const resp = await fetch('/api/v1/admin/seo-embed-tradeheaven-images', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ limit: 3000 })
      });
      const data = await resp.json().catch(() => null);
      if (!resp.ok || !data?.success) {
        throw new Error(data?.message || `HTTP ${resp.status}`);
      }
      setAlertMessage({
        type: 'success',
        title: `Trade Heaven SEO Embedded Directly Inside ${Number(data.newlyEmbedded + data.alreadyEmbedded).toLocaleString()} Image Files`,
        detail: `${Number(data.newlyEmbedded).toLocaleString()} newly stamped with Google-readable Trade Heaven EXIF metadata (Artist, Copyright, Description & Software), ${Number(data.alreadyEmbedded).toLocaleString()} already stamped, and indexed in /image-sitemap.xml.`
      });
    } catch (err: any) {
      setAlertMessage({
        type: 'error',
        title: 'Trade Heaven SEO Image Embedding Failed',
        detail: err?.message || 'Unable to reach image SEO metadata service.'
      });
    } finally {
      setIsEmbeddingSeo(false);
    }
  }, []);

  const buildLiveRecordUrl = useCallback((row: UnifiedAuditRow): string => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    if (row.record_type === 'RFQ') {
      return `${origin}/?rfq=${encodeURIComponent(row.record_id)}`;
    }
    if (row.record_type === 'CATEGORY') {
      return `${origin}/?view=PRODUCT_DIRECTORY&category=${encodeURIComponent(row.title)}`;
    }
    return `${origin}/?product=${encodeURIComponent(row.record_id)}`;
  }, []);

  const handleCopyLiveRecordLink = useCallback(
    async (row: UnifiedAuditRow) => {
      const targetUrl = buildLiveRecordUrl(row);
      try {
        if (navigator?.clipboard?.writeText) {
          await navigator.clipboard.writeText(targetUrl);
        }
      } catch {
        // ignore clipboard permission issues
      }
      setCopiedRecordLinkId(row.record_id);
      window.setTimeout(() => {
        setCopiedRecordLinkId(prev => (prev === row.record_id ? null : prev));
      }, 2200);
    },
    [buildLiveRecordUrl]
  );

  const { siteContent } = useSiteContent();

  const homepageCategories = useMemo(() => {
    const hpCats = siteContent?.homepage?.categoriesList;
    if (Array.isArray(hpCats) && hpCats.length > 0) {
      return hpCats.map(c => ({
        id: String(c.id),
        name: String(c.name || c.id),
        image: String(c.image || '')
      }));
    }
    return (CATEGORIES_TREE || []).map(c => ({
      id: String(c.id),
      name: String(c.name || c.id),
      image: String((c as any).image || '')
    }));
  }, [siteContent?.homepage?.categoriesList]);

  const homepageCategoriesRef = useRef(homepageCategories);
  homepageCategoriesRef.current = homepageCategories;

  const productsRef = useRef<Product[]>(products);
  productsRef.current = products;

  const didInitialScanRef = useRef<boolean>(false);
  const rowFileInputRef = useRef<HTMLInputElement | null>(null);
  const uploadTargetRowRef = useRef<UnifiedAuditRow | null>(null);
  const inspectorPaneRef = useRef<HTMLDivElement | null>(null);
  const lastLocalMutationAtRef = useRef<number>(0);
  const activeFilterRef = useRef<AuditorFilterTab>(activeFilter);
  activeFilterRef.current = activeFilter;
  const filteredRowsRef = useRef<UnifiedAuditRow[]>([]);
  const isInspectorModalOpenRef = useRef<boolean>(isInspectorModalOpen);
  isInspectorModalOpenRef.current = isInspectorModalOpen;
  const isBusyMutatingRef = useRef<boolean>(false);
  isBusyMutatingRef.current =
    isRunningFix ||
    isBulkRefetching ||
    Object.values(fixingRecordIds).some(Boolean) ||
    Object.values(uploadingRecordIds).some(Boolean);

  const buildCompactCatalogPayload = useCallback(() => {
    const prodItems = (productsRef.current || []).map(p => ({
      id: String(p.id),
      type: 'PRODUCT' as const,
      title: String(p.title || ''),
      category: String(p.category || 'General'),
      image_url: String(p.images?.[0] || '')
    }));
    const catItems = (homepageCategoriesRef.current || []).map(c => ({
      id: c.id,
      type: 'CATEGORY' as const,
      title: c.name,
      category: c.name,
      image_url: c.image
    }));
    return [...catItems, ...prodItems];
  }, []);

  const mapLogToUnifiedRows = useCallback((logs: CatalogImageAuditLogItem[]): UnifiedAuditRow[] => {
    return (logs || []).map(item => ({
      record_id: item.record_id,
      record_type: item.record_type,
      title: item.title,
      category: item.category,
      issue_type: item.issue_type,
      issue_reason: item.issue_reason,
      old_image_url: item.old_image_url,
      new_image_url: item.new_image_url,
      query_used: item.query_used,
      status: item.status
    }));
  }, []);

  const syncMarketplaceImageListeners = useCallback(async (bypassCooldown = false) => {
    try {
      await productImageManagerService.syncFromServer(true, true, {
        bypassCooldown,
        emitEvenIfUnchanged: bypassCooldown
      });
    } catch {
      // ignore sync errors
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('tradeheaven_product_images_updated'));
      window.dispatchEvent(new Event('tradeheaven_products_updated'));
    }
  }, []);

  const fetchPreviewStats = useCallback(
    async (opts?: { includeCatalog?: boolean; clearSessionTouched?: boolean; bypassCooldown?: boolean }) => {
      const includeCat = Boolean(opts?.includeCatalog);
      if (includeCat) setIsLoadingCatalog(true);
      setIsScanningPreview(true);
      try {
        if (opts?.clearSessionTouched) {
          await syncMarketplaceImageListeners(Boolean(opts?.bypassCooldown));
        }
        const res = await runCatalogImageAuditAndCleanup({
          dryRun: true,
          includeCatalog: includeCat,
          catalogItems: buildCompactCatalogPayload()
        });

        const incomingRows = mapLogToUnifiedRows(res.audit_log || []);
        setSummary(prev => {
          if (
            prev &&
            !prev.dry_run &&
            prev.records_fixed > 0 &&
            res.duplicates_detected === 0 &&
            (res.mismatched_detected || 0) === 0
          ) {
            return {
              ...res,
              records_fixed: prev.records_fixed
            };
          }
          return res;
        });

        setAuditRows(prevRows => {
          if (opts?.clearSessionTouched) {
            return incomingRows;
          }
          const sessionFixedMap = new Map<string, UnifiedAuditRow>();
          for (const r of prevRows) {
            if (r.status === 'FIXED') {
              sessionFixedMap.set(r.record_id, r);
            }
          }
          const merged: UnifiedAuditRow[] = [];
          const seenIds = new Set<string>();
          for (const row of incomingRows) {
            seenIds.add(row.record_id);
            const fixedPrev = sessionFixedMap.get(row.record_id);
            if (fixedPrev && row.status === 'FLAGGED') {
              merged.push(row);
            } else {
              merged.push(fixedPrev || row);
            }
          }
          for (const [fid, fixedRow] of sessionFixedMap.entries()) {
            if (!seenIds.has(fid)) {
              merged.unshift(fixedRow);
            }
          }
          return merged;
        });

        if (includeCat && Array.isArray(res.catalog_records)) {
          setCleanRecords(res.catalog_records);
          setCleanLoaded(true);
        }

        if (incomingRows.length > 0) {
          setShowWorkbench(true);
          setSelectedRecordId(curr => curr || incomingRows[0].record_id);
        }
      } catch {
        // Ignore background preview errors
      } finally {
        setIsScanningPreview(false);
        setIsLoadingCatalog(false);
      }
    },
    [buildCompactCatalogPayload, mapLogToUnifiedRows, syncMarketplaceImageListeners]
  );

  const lastScannedProductCountRef = useRef<number>(-1);

  useEffect(() => {
    if (!didInitialScanRef.current) {
      didInitialScanRef.current = true;
      lastScannedProductCountRef.current = products.length;
      void (async () => {
        try {
          await productImageManagerService.syncFromServer(true, true, { bypassCooldown: true });
        } catch {
          // ignore sync errors
        }
        await fetchPreviewStats({ includeCatalog: true });
      })();
      return;
    }

    // If initial scan ran before the product catalog finished hydrating, re-scan once products arrive
    if (products.length > 0 && lastScannedProductCountRef.current === 0) {
      lastScannedProductCountRef.current = products.length;
      void fetchPreviewStats({ includeCatalog: true });
    }
  }, [fetchPreviewStats, products.length]);

  // Cross-window Chrome synchronization: when another window saves an image edit or this window regains focus, refresh audit queues from server
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let refreshTimer: number | null = null;
    const scheduleCrossWindowRefresh = () => {
      if (isBusyMutatingRef.current) return;
      if (Date.now() - lastLocalMutationAtRef.current < 2500) return;
      if (refreshTimer) window.clearTimeout(refreshTimer);
      refreshTimer = window.setTimeout(() => {
        if (isBusyMutatingRef.current) return;
        void fetchPreviewStats({ includeCatalog: true, clearSessionTouched: true });
      }, 350);
    };

    const handleStorage = (ev: StorageEvent) => {
      if (ev.key === 'tradeheaven_product_images_sync_ping') {
        scheduleCrossWindowRefresh();
      }
    };
    const handleFocus = () => {
      if (Date.now() - lastLocalMutationAtRef.current > 4000) {
        scheduleCrossWindowRefresh();
      }
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastLocalMutationAtRef.current > 4000) {
        scheduleCrossWindowRefresh();
      }
    };

    const handleManualRefreshAll = () => {
      if (isBusyMutatingRef.current) return;
      void fetchPreviewStats({ includeCatalog: true, clearSessionTouched: true, bypassCooldown: true });
    };

    window.addEventListener('storage', handleStorage);
    window.addEventListener('focus', handleFocus);
    window.addEventListener('tradeheaven_catalog_refresh_all', handleManualRefreshAll);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      if (refreshTimer) window.clearTimeout(refreshTimer);
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('tradeheaven_catalog_refresh_all', handleManualRefreshAll);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [fetchPreviewStats]);

  useEffect(() => {
    if (typeof refreshTrigger === 'number' && refreshTrigger > 0) {
      void fetchPreviewStats({ includeCatalog: true, clearSessionTouched: true, bypassCooldown: true });
    }
  }, [refreshTrigger, fetchPreviewStats]);

  const combinedSourceRows = useMemo<UnifiedAuditRow[]>(() => {
    const mapById = new Map<string, UnifiedAuditRow>();
    for (const row of auditRows) {
      mapById.set(row.record_id, row);
    }

    if (activeFilter === 'ALL_SCANNED' || activeFilter === 'FIXED' || activeFilter === 'CATEGORIES') {
      for (const clean of cleanRecords) {
        if (activeFilter === 'FIXED' && clean.status !== 'FIXED') continue;
        if (activeFilter === 'CATEGORIES' && clean.record_type !== 'CATEGORY') continue;
        if (!mapById.has(clean.record_id)) {
          mapById.set(clean.record_id, {
            record_id: clean.record_id,
            record_type: clean.record_type,
            title: clean.title,
            category: clean.category,
            issue_type: 'HEALTHY',
            issue_reason:
              clean.status === 'FIXED'
                ? clean.record_type === 'CATEGORY'
                  ? 'Recently updated sector image — live in Procurement Sectors'
                  : 'Recently updated image — live at #1 on Homepage'
                : clean.record_type === 'CATEGORY'
                  ? 'Homepage Top International Procurement Sector card'
                  : 'Verified unique asset in catalog',
            old_image_url: clean.previous_image_url || clean.current_image_url || '(empty)',
            new_image_url: clean.current_image_url || '',
            query_used: clean.title,
            status: clean.status === 'FIXED' ? 'FIXED' : 'CLEAN',
            updatedAt: clean.updated_at,
            locked: Boolean(clean.locked || clean.server_verified || clean.status === 'FIXED'),
            serverSavedVerified: Boolean(clean.server_verified || clean.locked || clean.status === 'FIXED')
          });
        }
      }

      if (activeFilter === 'CATEGORIES' || activeFilter === 'ALL_SCANNED') {
        const liveOverrides = productImageManagerService.getState().overrides || {};
        for (const cat of homepageCategories) {
          if (!mapById.has(cat.id)) {
            const ov = liveOverrides[cat.id];
            const resolvedUrl =
              ov?.primary ||
              productImageManagerService.resolveImageSrc({
                src: cat.image,
                productId: cat.id,
                productTitle: cat.name,
                category: cat.name
              }) ||
              cat.image;
            mapById.set(cat.id, {
              record_id: cat.id,
              record_type: 'CATEGORY',
              title: cat.name,
              category: cat.name,
              issue_type: 'HEALTHY',
              issue_reason: 'Homepage Top International Procurement Sector card',
              old_image_url: ov?.previousPrimary || cat.image || '(empty)',
              new_image_url: resolvedUrl || '',
              query_used: cat.name,
              status: ov?.updatedBy === 'admin-manual' || ov?.locked ? 'FIXED' : 'CLEAN',
              updatedAt: ov?.updatedAt,
              locked: Boolean(ov?.locked || ov?.serverVerified),
              serverSavedVerified: Boolean(ov?.serverVerified || ov?.locked)
            });
          }
        }
      }
    }

    return Array.from(mapById.values());
  }, [activeFilter, auditRows, cleanRecords, homepageCategories]);

  const filteredRows = useMemo(() => {
    const q = searchTerm.trim();
    const list = combinedSourceRows.filter(row => {
      if (activeFilter === 'DUPLICATE') {
        if (row.issue_type !== 'DUPLICATE' || row.status !== 'FLAGGED') {
          return false;
        }
      } else if (activeFilter === 'MISMATCHED') {
        const isMismatchType =
          row.issue_type === 'MISMATCHED' ||
          row.issue_type === 'PLACEHOLDER_OR_MISSING' ||
          row.issue_type === 'BROKEN_ASSET';
        if (!isMismatchType || row.status !== 'FLAGGED') {
          return false;
        }
      } else if (activeFilter === 'CATEGORIES') {
        if (row.record_type !== 'CATEGORY') return false;
      } else if (activeFilter === 'FIXED') {
        if (row.status !== 'FIXED') return false;
      } else if (activeFilter === 'ALL_ISSUES') {
        if (row.status !== 'FLAGGED') return false;
      }

      if (!q) return true;
      return matchesProductHeadingSearch(q, [
        row.title,
        row.record_id,
        row.category,
        row.issue_reason,
        row.issue_type
      ]);
    });

    if (activeFilter === 'FIXED') {
      const parseRowTs = (val?: string) => {
        if (!val) return 0;
        if (/^\d{10,16}$/.test(val)) return Number(val);
        const parsed = Date.parse(val);
        return Number.isFinite(parsed) ? parsed : 0;
      };
      return [...list].sort((a, b) => parseRowTs(b.updatedAt) - parseRowTs(a.updatedAt));
    }

    return list;
  }, [combinedSourceRows, activeFilter, searchTerm]);

  filteredRowsRef.current = filteredRows;

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedRows = useMemo(() => {
    const startIdx = (safePage - 1) * ITEMS_PER_PAGE;
    return filteredRows.slice(startIdx, startIdx + ITEMS_PER_PAGE);
  }, [filteredRows, safePage]);

  const selectedRecord = useMemo(() => {
    const isFlaggedQueue =
      activeFilter === 'ALL_ISSUES' || activeFilter === 'DUPLICATE' || activeFilter === 'MISMATCHED';
    if (!selectedRecordId) return paginatedRows[0] || filteredRows[0] || null;
    if (isFlaggedQueue) {
      return (
        filteredRows.find(r => r.record_id === selectedRecordId) ||
        paginatedRows[0] ||
        filteredRows[0] ||
        null
      );
    }
    return (
      filteredRows.find(r => r.record_id === selectedRecordId) ||
      combinedSourceRows.find(r => r.record_id === selectedRecordId) ||
      paginatedRows[0] ||
      filteredRows[0] ||
      null
    );
  }, [selectedRecordId, activeFilter, combinedSourceRows, paginatedRows, filteredRows]);

  const handleLoadVisualCandidates = useCallback(
    async (row: UnifiedAuditRow, forceRefresh = false, customQuery?: string) => {
      const rid = row.record_id;
      const effectiveQuery = String(customQuery ?? '').trim() || row.title;
      setLoadingCandidatesFor(rid);
      setCandidateError(null);
      try {
        const res = await fetchVisualProductImages({
          productName: effectiveQuery,
          productId: rid,
          category: row.category,
          count: 20,
          forceRefresh: forceRefresh || Boolean(customQuery && customQuery.trim()),
          shuffleOnly: !forceRefresh && !customQuery && Boolean(candidatesByRecord[rid]?.length)
        });
        const list =
          Array.isArray(res.images) && res.images.length > 0
            ? res.images
            : Array.isArray(res.pool)
            ? res.pool.slice(0, 20)
            : [];
        if (list.length === 0) {
          setCandidateError(
            res.message || 'No visual alternatives returned; try refining the search keywords, upload a photo, or paste an image URL below.'
          );
          setCandidatesByRecord(prev => ({ ...prev, [rid]: [] }));
        } else {
          setCandidatesByRecord(prev => ({ ...prev, [rid]: list }));
        }
      } catch (err: any) {
        setCandidateError(err?.message || 'Failed to fetch visual product candidates.');
      } finally {
        setLoadingCandidatesFor(null);
      }
    },
    [candidatesByRecord]
  );

  const handleSelectRow = (row: UnifiedAuditRow, opts?: { openModal?: boolean; scrollToInspector?: boolean }) => {
    setShowWorkbench(true);
    setSelectedRecordId(row.record_id);
    setCandidateError(null);
    setCandidateSearchQuery(String(row.title || '').trim());
    const currentResolved =
      row.new_image_url && row.new_image_url !== '(pending audit fix)' ? row.new_image_url : '';
    setStagedPreviewUrl(currentResolved);
    setCustomUrlInput(currentResolved || (row.old_image_url !== '(empty)' ? row.old_image_url : ''));

    if (!candidatesByRecord[row.record_id]?.length && loadingCandidatesFor !== row.record_id) {
      void handleLoadVisualCandidates(row);
    }

    setInspectorHighlightPulse(true);
    window.setTimeout(() => setInspectorHighlightPulse(false), 1200);

    if (opts?.openModal) {
      setIsInspectorModalOpen(true);
    }
    if (opts?.scrollToInspector && inspectorPaneRef.current) {
      inspectorPaneRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  };

  const handleInspectRow = (row: UnifiedAuditRow) => {
    handleSelectRow(row, { openModal: true, scrollToInspector: true });
  };

  useEffect(() => {
    if (!selectedRecord) return;
    const currentResolved =
      selectedRecord.new_image_url && selectedRecord.new_image_url !== '(pending audit fix)'
        ? selectedRecord.new_image_url
        : '';
    setCandidateSearchQuery(String(selectedRecord.title || '').trim());
    setStagedPreviewUrl(currentResolved);
    setCustomUrlInput(
      currentResolved ||
        (selectedRecord.old_image_url && selectedRecord.old_image_url !== '(empty)'
          ? selectedRecord.old_image_url
          : '')
    );
    if (
      isInspectorModalOpenRef.current &&
      !candidatesByRecord[selectedRecord.record_id]?.length &&
      loadingCandidatesFor !== selectedRecord.record_id
    ) {
      void handleLoadVisualCandidates(selectedRecord);
    }
  }, [selectedRecord?.record_id]);

  const handleFilterCardClick = (tab: AuditorFilterTab) => {
    setActiveFilter(tab);
    setCurrentPage(1);
    setShowWorkbench(true);
    if ((tab === 'ALL_SCANNED' || tab === 'FIXED' || tab === 'CATEGORIES') && !cleanLoaded) {
      void fetchPreviewStats({ includeCatalog: true });
    }
  };

  const applySingleRecordMutationResult = useCallback(
    (
      targetRow: UnifiedAuditRow,
      res: {
        old_image_url: string;
        new_image_url: string;
        source?: string;
        is_fallback_card?: boolean;
        status: 'FIXED' | 'FLAGGED';
        updatedAt?: string;
        serverSavedVerified?: boolean;
        diskVerified?: boolean;
        locked?: boolean;
        verifiedAt?: string;
        liveSynced?: boolean;
      },
      opts?: { preserveSelection?: boolean }
    ) => {
      const wasFlagged = targetRow.status === 'FLAGGED';
      const nowFixed = res.status === 'FIXED';
      const ts = res.updatedAt || new Date().toISOString();
      const isVerified = nowFixed && Boolean(res.serverSavedVerified ?? res.diskVerified ?? true);
      const isLocked = nowFixed && Boolean(res.locked ?? isVerified);
      lastLocalMutationAtRef.current = Date.now();

      // Determine next unfixed record BEFORE removing targetRow from flagged queue
      const curFilter = activeFilterRef.current;
      const isFlaggedQueue =
        curFilter === 'ALL_ISSUES' || curFilter === 'DUPLICATE' || curFilter === 'MISMATCHED';
      let nextFlaggedRow: UnifiedAuditRow | null = null;
      if (nowFixed && isFlaggedQueue) {
        const curList = filteredRowsRef.current;
        const curIdx = curList.findIndex(r => r.record_id === targetRow.record_id);
        const remaining = curList.filter(r => r.record_id !== targetRow.record_id && r.status === 'FLAGGED');
        if (remaining.length > 0) {
          if (curIdx >= 0) {
            nextFlaggedRow =
              curList.slice(curIdx + 1).find(r => r.record_id !== targetRow.record_id && r.status === 'FLAGGED') ||
              remaining[0];
          } else {
            nextFlaggedRow = remaining[0];
          }
        }
      }

      setAuditRows(prev => {
        const exists = prev.some(r => r.record_id === targetRow.record_id);
        const updatedEntry: UnifiedAuditRow = {
          ...targetRow,
          issue_type: nowFixed ? 'HEALTHY' : targetRow.issue_type,
          issue_reason: nowFixed
            ? targetRow.record_type === 'CATEGORY'
              ? 'Saved & locked on server — old image permanently blocked'
              : 'Saved & locked on server (disk verified) — old image blocked'
            : targetRow.issue_reason,
          old_image_url: res.old_image_url || targetRow.old_image_url,
          new_image_url: nowFixed ? res.new_image_url : '(pending audit fix)',
          status: nowFixed ? 'FIXED' : 'FLAGGED',
          source: res.source,
          is_fallback_card: Boolean(res.is_fallback_card),
          updatedAt: ts,
          locked: isLocked,
          serverSavedVerified: isVerified,
          verifiedAt: res.verifiedAt || ts,
          liveSynced: res.liveSynced
        };
        if (!exists) return [updatedEntry, ...prev];
        return prev.map(r => (r.record_id === targetRow.record_id ? updatedEntry : r));
      });

      setCleanRecords(prev => {
        const idx = prev.findIndex(c => c.record_id === targetRow.record_id);
        const nextRec: CatalogScannedCleanRecord = {
          record_id: targetRow.record_id,
          record_type: targetRow.record_type,
          title: targetRow.title,
          category: targetRow.category,
          previous_image_url: res.old_image_url || targetRow.old_image_url,
          current_image_url: res.new_image_url,
          updated_at: ts,
          status: nowFixed ? 'FIXED' : 'FLAGGED',
          locked: isLocked,
          server_verified: isVerified
        };
        if (idx === -1) {
          return nowFixed ? [nextRec, ...prev] : prev;
        }
        return prev.map((c, i) => (i === idx ? { ...c, ...nextRec } : c));
      });

      setSummary(prev => {
        if (!prev) return prev;
        let dups = prev.duplicates_detected || 0;
        let mis = prev.mismatched_detected || 0;
        let fixed = prev.records_fixed || 0;

        if (wasFlagged && nowFixed) {
          if (targetRow.issue_type === 'DUPLICATE') dups = Math.max(0, dups - 1);
          else if (targetRow.issue_type !== 'HEALTHY') mis = Math.max(0, mis - 1);
          fixed += 1;
        } else if (!wasFlagged && !nowFixed) {
          if (targetRow.issue_type === 'DUPLICATE') dups += 1;
          else if (targetRow.issue_type !== 'HEALTHY') mis += 1;
          fixed = Math.max(0, fixed - 1);
        }

        return {
          ...prev,
          duplicates_detected: dups,
          mismatched_detected: mis,
          records_fixed: fixed
        };
      });

      if (!opts?.preserveSelection) {
        if (nowFixed && isFlaggedQueue) {
          if (nextFlaggedRow) {
            setSelectedRecordId(nextFlaggedRow.record_id);
            setCandidateSearchQuery(String(nextFlaggedRow.title || '').trim());
            setStagedPreviewUrl('');
            setCustomUrlInput(
              nextFlaggedRow.old_image_url && nextFlaggedRow.old_image_url !== '(empty)'
                ? nextFlaggedRow.old_image_url
                : ''
            );
          } else {
            setSelectedRecordId(null);
            setStagedPreviewUrl('');
            setCustomUrlInput('');
            if (isInspectorModalOpenRef.current) {
              setIsInspectorModalOpen(false);
            }
          }
        } else {
          setSelectedRecordId(targetRow.record_id);
          if (nowFixed) {
            setStagedPreviewUrl(res.new_image_url);
            setCustomUrlInput(res.new_image_url);
          } else {
            setStagedPreviewUrl('');
            setCustomUrlInput(res.old_image_url !== '(empty)' ? res.old_image_url : '');
          }
        }
      }
    },
    []
  );

  const handleFixSingleRecord = async (
    row: UnifiedAuditRow,
    options?: { customImageUrl?: string; revert?: boolean }
  ) => {
    const rid = row.record_id;
    if (fixingRecordIds[rid] || uploadingRecordIds[rid]) return;
    setFixingRecordIds(prev => ({ ...prev, [rid]: true }));
    setSelectedRecordId(rid);
    setAlertMessage(null);

    try {
      const result = await fixSingleCatalogImage({
        recordId: rid,
        recordType: row.record_type,
        title: row.title,
        category: row.category,
        customImageUrl: options?.customImageUrl,
        previousImageUrl: row.old_image_url && row.old_image_url !== '(empty)' ? row.old_image_url : undefined,
        revert: options?.revert
      });

      applySingleRecordMutationResult(row, result);
      const activityMs = result.imageUpdatedAt || Date.now();
      if (!options?.revert) {
        productImageManagerService.recordProductActivityTimestamp(rid, activityMs, false);
      }
      productImageManagerService.applyServerOverrideSnapshot([
        {
          id: rid,
          url: result.new_image_url,
          updatedAt: result.updatedAt || new Date(activityMs).toISOString(),
          updatedBy: options?.revert
            ? 'auto-site-upload'
            : options?.customImageUrl
              ? 'admin-manual'
              : 'catalog-image-auditor',
          revert: Boolean(options?.revert),
          locked: !options?.revert && Boolean(result.locked ?? result.serverSavedVerified ?? true),
          serverVerified: !options?.revert && Boolean(result.serverSavedVerified ?? result.diskVerified ?? true),
          verifiedAt: result.verifiedAt || result.updatedAt || new Date(activityMs).toISOString(),
          replacedOldUrls: result.replacedOldUrls,
          deletedOldUrls: result.deletedOldUrls
        }
      ]);
      await syncMarketplaceImageListeners(true);

      if (!options?.customImageUrl && !options?.revert && !candidatesByRecord[rid]?.length) {
        void handleLoadVisualCandidates(row);
      }

      if (options?.revert) {
        setAlertMessage({
          type: 'info',
          title: `Reverted Image for "${row.title}" (${rid})`,
          detail: `Restored original URL (${result.new_image_url}).`,
          actionRow: { ...row, status: 'FLAGGED' }
        });
      } else if (result.is_fallback_card) {
        setAlertMessage({
          type: 'info',
          title: `Saved & Locked Fallback Spec Card for "${row.title}" (${rid})`,
          detail:
            'Disk-verified and locked on server so the old image cannot return. Use "Upload Photo Manually" if you want to upload your own product photo.',
          actionRow: { ...row, new_image_url: result.new_image_url, status: 'FIXED', is_fallback_card: true, locked: true, serverSavedVerified: true }
        });
      } else {
        setAlertMessage({
          type: 'success',
          title: `Saved & Permanently Locked on Server: "${row.title}" (${rid})`,
          detail: `Disk-verified write confirmed (${result.new_image_url})${result.liveSynced ? ' & synced to live server' : ''}. Old image URL is permanently blocked from returning.`,
          actionRow: { ...row, new_image_url: result.new_image_url, status: 'FIXED', locked: true, serverSavedVerified: Boolean(result.serverSavedVerified ?? true) }
        });
      }
    } catch (err: any) {
      setAlertMessage({
        type: 'error',
        title: `Server Save / Auto-Fetch Failed for "${row.title}"`,
        detail: `${err?.message || 'Unable to fetch and verify image save on server.'} Click "Upload Photo Manually" to assign a photo directly from your device.`,
        actionRow: row
      });
    } finally {
      setFixingRecordIds(prev => ({ ...prev, [rid]: false }));
    }
  };

  const handleVerifyAndLockServerVault = useCallback(async () => {
    if (isVerifyingVault || isRunningFix || isBulkRefetching) return;
    setIsVerifyingVault(true);
    setAlertMessage(null);
    lastLocalMutationAtRef.current = Date.now();
    try {
      const res = await verifyAndLockSavedCatalogImages();
      setVaultStatus(res);
      await syncMarketplaceImageListeners(true);
      await fetchPreviewStats({
        includeCatalog: true,
        clearSessionTouched: true,
        bypassCooldown: true
      });
      setAlertMessage({
        type: res.serverSavedVerified ? 'success' : 'error',
        title: res.serverSavedVerified
          ? `Server Vault Verified & Locked: ${res.verifiedCount.toLocaleString()} Saved Images Confirmed on Disk`
          : `Server Vault Verification Warning (${res.verifiedCount}/${res.lockedCount} Verified)`,
        detail: res.serverSavedVerified
          ? `Read-back confirmed across ${(res.diskFiles || ['product-image-overrides.json', 'productImageSystemState.json']).join(' & ')}. ${res.blockedOldUrlsCount.toLocaleString()} old image URLs are permanently blacklisted from returning${res.liveSynced ? ' and synced to live server' : ''}.`
          : `Some overrides could not be verified on disk (${res.missingOnDiskCount} missing files). Retry or re-upload missing images.`
      });
    } catch (err: any) {
      setAlertMessage({
        type: 'error',
        title: 'Server Vault Verification Failed',
        detail: err?.message || 'Unable to reach server verification endpoint.'
      });
    } finally {
      setIsVerifyingVault(false);
    }
  }, [fetchPreviewStats, isBulkRefetching, isRunningFix, isVerifyingVault, syncMarketplaceImageListeners]);

  const selectedBulkIdList = useMemo(
    () => Object.keys(selectedBulkIds).filter(id => Boolean(selectedBulkIds[id])),
    [selectedBulkIds]
  );
  const selectedBulkCount = selectedBulkIdList.length;

  const allVisiblePageSelected = useMemo(
    () => paginatedRows.length > 0 && paginatedRows.every(r => Boolean(selectedBulkIds[r.record_id])),
    [paginatedRows, selectedBulkIds]
  );

  const someVisiblePageSelected = useMemo(
    () => paginatedRows.some(r => Boolean(selectedBulkIds[r.record_id])),
    [paginatedRows, selectedBulkIds]
  );

  const toggleBulkSelectRow = useCallback((recordId: string) => {
    setSelectedBulkIds(prev => {
      const next = { ...prev };
      if (next[recordId]) {
        delete next[recordId];
      } else {
        next[recordId] = true;
      }
      return next;
    });
  }, []);

  const handleToggleSelectCurrentPage = useCallback(() => {
    setSelectedBulkIds(prev => {
      const next = { ...prev };
      if (paginatedRows.length > 0 && paginatedRows.every(r => Boolean(next[r.record_id]))) {
        for (const r of paginatedRows) {
          delete next[r.record_id];
        }
      } else {
        for (const r of paginatedRows) {
          next[r.record_id] = true;
        }
      }
      return next;
    });
  }, [paginatedRows]);

  const handleSelectAllFiltered = useCallback(() => {
    setSelectedBulkIds(prev => {
      const next = { ...prev };
      for (const r of filteredRows) {
        next[r.record_id] = true;
      }
      return next;
    });
  }, [filteredRows]);

  const handleClearBulkSelection = useCallback(() => {
    setSelectedBulkIds({});
  }, []);

  const handleStopBulkRefetch = useCallback(() => {
    bulkRefetchAbortRef.current = true;
  }, []);

  const handleBulkRefetchSelected = async () => {
    if (isBulkRefetching || isRunningFix || selectedBulkCount === 0) return;

    // Resolve all selected row objects across visible & cached records
    const rowLookup = new Map<string, UnifiedAuditRow>();
    for (const r of combinedSourceRows) rowLookup.set(r.record_id, r);
    for (const r of auditRows) {
      if (!rowLookup.has(r.record_id)) rowLookup.set(r.record_id, r);
    }
    for (const c of cleanRecords) {
      if (!rowLookup.has(c.record_id)) {
        rowLookup.set(c.record_id, {
          record_id: c.record_id,
          record_type: c.record_type,
          title: c.title,
          category: c.category,
          issue_type: 'HEALTHY',
          issue_reason: 'Selected for batch re-fetch',
          old_image_url: c.previous_image_url || c.current_image_url || '(empty)',
          new_image_url: c.current_image_url || '',
          query_used: c.title,
          status: c.status === 'FIXED' ? 'FIXED' : 'CLEAN',
          updatedAt: c.updated_at
        });
      }
    }
    for (const cat of homepageCategories) {
      if (!rowLookup.has(cat.id)) {
        rowLookup.set(cat.id, {
          record_id: cat.id,
          record_type: 'CATEGORY',
          title: cat.name,
          category: cat.name,
          issue_type: 'HEALTHY',
          issue_reason: 'Homepage Top International Procurement Sector card',
          old_image_url: cat.image || '(empty)',
          new_image_url: cat.image || '',
          query_used: cat.name,
          status: 'CLEAN'
        });
      }
    }

    const targets = selectedBulkIdList
      .map(id => rowLookup.get(id))
      .filter((r): r is UnifiedAuditRow => Boolean(r));

    if (targets.length === 0) {
      setSelectedBulkIds({});
      return;
    }

    bulkRefetchAbortRef.current = false;
    setIsBulkRefetching(true);
    setAlertMessage(null);
    lastLocalMutationAtRef.current = Date.now();
    setBulkRefetchProgress({
      total: targets.length,
      completed: 0,
      succeeded: 0,
      failed: 0,
      currentTitle: targets[0].title
    });

    let completedCount = 0;
    let succeededCount = 0;
    let failedCount = 0;
    let lastSucceededRow: UnifiedAuditRow | undefined;
    const succeededRecordIds: string[] = [];
    let cursor = 0;

    const processSingleTarget = async (row: UnifiedAuditRow) => {
      const rid = row.record_id;
      setFixingRecordIds(prev => ({ ...prev, [rid]: true }));
      setBulkRefetchProgress(prev =>
        prev
          ? { ...prev, currentTitle: row.title }
          : {
              total: targets.length,
              completed: completedCount,
              succeeded: succeededCount,
              failed: failedCount,
              currentTitle: row.title
            }
      );

      try {
        const currentUrlForExclusion =
          row.new_image_url && row.new_image_url !== '(pending audit fix)'
            ? row.new_image_url
            : row.old_image_url && row.old_image_url !== '(empty)'
              ? row.old_image_url
              : undefined;

        const result = await fixSingleCatalogImage({
          recordId: rid,
          recordType: row.record_type,
          title: row.title,
          category: row.category,
          previousImageUrl: currentUrlForExclusion
        });

        // Guarantee strict server disk verification before treating item as saved & locked
        if (result.serverSavedVerified === false) {
          throw new Error(`Server did not verify disk write for ${rid}`);
        }

        // Immediately reflect and persist in real time per image
        lastLocalMutationAtRef.current = Date.now();
        applySingleRecordMutationResult(row, result, { preserveSelection: true });
        const activityMs = result.imageUpdatedAt || Date.now();
        productImageManagerService.recordProductActivityTimestamp(rid, activityMs, false);
        productImageManagerService.applyServerOverrideSnapshot([
          {
            id: rid,
            url: result.new_image_url,
            updatedAt: result.updatedAt || new Date(activityMs).toISOString(),
            updatedBy: 'catalog-image-auditor',
            locked: true,
            serverVerified: true,
            verifiedAt: result.verifiedAt || result.updatedAt || new Date(activityMs).toISOString(),
            replacedOldUrls: result.replacedOldUrls,
            deletedOldUrls: result.deletedOldUrls
          }
        ]);

        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('tradeheaven_product_images_updated'));
          window.dispatchEvent(new Event('tradeheaven_products_updated'));
        }

        succeededCount += 1;
        succeededRecordIds.push(rid);
        lastSucceededRow = {
          ...row,
          old_image_url: result.old_image_url || row.old_image_url,
          new_image_url: result.new_image_url,
          status: 'FIXED',
          locked: true,
          serverSavedVerified: true,
          updatedAt: result.updatedAt || new Date(activityMs).toISOString()
        };

        // Deselect successfully disk-verified & locked item in real time
        setSelectedBulkIds(prev => {
          const next = { ...prev };
          delete next[rid];
          return next;
        });
      } catch {
        failedCount += 1;
      } finally {
        completedCount += 1;
        setFixingRecordIds(prev => ({ ...prev, [rid]: false }));
        setBulkRefetchProgress({
          total: targets.length,
          completed: completedCount,
          succeeded: succeededCount,
          failed: failedCount,
          currentTitle: row.title
        });
      }
    };

    try {
      // Run strictly sequentially (1 worker) so similar-title products NEVER race for the same image URL!
      while (!bulkRefetchAbortRef.current && cursor < targets.length) {
        const idx = cursor++;
        await processSingleTarget(targets[idx]);
      }

      // Final server vault disk read-back confirmation across newly saved items
      let vaultRes: ServerVerifyLockVaultResult | null = null;
      if (succeededCount > 0) {
        try {
          vaultRes = await verifyAndLockSavedCatalogImages(succeededRecordIds);
          setVaultStatus(vaultRes);
        } catch {
          // Per-item disk verification already succeeded
        }
      }

      await syncMarketplaceImageListeners(true);

      const wasStopped = bulkRefetchAbortRef.current && completedCount < targets.length;
      if (succeededCount > 0) {
        setAlertMessage({
          type: failedCount > 0 || wasStopped ? 'info' : 'success',
          title: wasStopped
            ? `Batch Re-Fetch Stopped: ${succeededCount} Disk-Verified & Locked on Server (${completedCount}/${targets.length})`
            : `Batch Re-Fetch Complete: ${succeededCount} Image${succeededCount === 1 ? '' : 's'} Saved, Verified & Locked on Server`,
          detail:
            failedCount > 0
              ? `${succeededCount} image${succeededCount === 1 ? '' : 's'} passed disk read-back verification and are permanently locked on server (old images blocked)${vaultRes?.liveSynced ? ' & synced live' : ''}. ${failedCount} item${failedCount === 1 ? '' : 's'} stayed checked — retry or upload manually.`
              : `All ${succeededCount} selected image${succeededCount === 1 ? '' : 's'} passed server disk read-back verification and are permanently locked${vaultRes?.liveSynced ? ' & synced to live server' : ''}. Old images can never return.`,
          actionRow: lastSucceededRow
        });
      } else {
        setAlertMessage({
          type: 'error',
          title: `Batch Re-Fetch Could Not Save Selected Images (${failedCount} Failed)`,
          detail:
            'No matching unique photos could be fetched and verified on disk for the selected items. They remain checked so you can upload photos manually or inspect them individually.'
        });
      }
    } finally {
      setIsBulkRefetching(false);
      bulkRefetchAbortRef.current = false;
      window.setTimeout(() => {
        setBulkRefetchProgress(null);
      }, 1500);
    }
  };

  const triggerDirectRowUpload = (row: UnifiedAuditRow) => {
    uploadTargetRowRef.current = row;
    setSelectedRecordId(row.record_id);
    if (rowFileInputRef.current) {
      rowFileInputRef.current.value = '';
      rowFileInputRef.current.click();
    }
  };

  const handleUploadReplacementFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const targetRow = uploadTargetRowRef.current || selectedRecord;
    if (!file || !targetRow) return;

    const rid = targetRow.record_id;
    const preservedOldUrl =
      targetRow.old_image_url && targetRow.old_image_url !== '(empty)'
        ? targetRow.old_image_url
        : undefined;

    setUploadingRecordIds(prev => ({ ...prev, [rid]: true }));
    setSelectedRecordId(rid);
    setAlertMessage(null);

    try {
      const uploaded = await productImageManagerService.uploadAndAssignImageFile(file, {
        productId: rid,
        productName: targetRow.title,
        category: targetRow.category,
        targetFormat: 'webp',
        autoWebpLossless: true,
        oldUrlToReplace: undefined
      });

      if (!uploaded?.url || uploaded.url.startsWith('data:')) {
        throw new Error('Uploaded file was not saved to the server media library. Please try again.');
      }

      const cleanUploadedUrl = uploaded.url.split('?')[0];

      const result = await fixSingleCatalogImage({
        recordId: rid,
        recordType: targetRow.record_type,
        title: targetRow.title,
        category: targetRow.category,
        customImageUrl: cleanUploadedUrl,
        previousImageUrl: preservedOldUrl
      });

      applySingleRecordMutationResult(targetRow, {
        ...result,
        old_image_url: preservedOldUrl || result.old_image_url,
        is_fallback_card: false
      });
      const activityMs = result.imageUpdatedAt || Date.now();
      productImageManagerService.recordProductActivityTimestamp(rid, activityMs, false);
      productImageManagerService.applyServerOverrideSnapshot([
        {
          id: rid,
          url: result.new_image_url,
          updatedAt: result.updatedAt || new Date(activityMs).toISOString(),
          updatedBy: 'admin-manual',
          locked: true,
          serverVerified: true,
          verifiedAt: result.verifiedAt || result.updatedAt || new Date(activityMs).toISOString(),
          replacedOldUrls: result.replacedOldUrls,
          deletedOldUrls: result.deletedOldUrls
        }
      ]);
      await syncMarketplaceImageListeners(true);

      setAlertMessage({
        type: 'success',
        title: `Manual Photo Uploaded for "${targetRow.title}" (${rid})`,
        detail:
          targetRow.record_type === 'CATEGORY'
            ? `Saved custom WebP image (${cleanUploadedUrl}) — live in Homepage Top International Procurement Sectors.`
            : `Saved custom WebP image (${cleanUploadedUrl}) and promoted to #1 in Homepage Recently Updated.`,
        actionRow: { ...targetRow, new_image_url: result.new_image_url, status: 'FIXED', updatedAt: String(activityMs) }
      });
    } catch (err: any) {
      setAlertMessage({
        type: 'error',
        title: `Manual Upload Failed for "${targetRow.title}"`,
        detail: err?.message || 'Unable to upload replacement image file.',
        actionRow: targetRow
      });
    } finally {
      setUploadingRecordIds(prev => ({ ...prev, [rid]: false }));
      if (rowFileInputRef.current) rowFileInputRef.current.value = '';
    }
  };

  const handleSaveCroppedRowImage = async (targetRow: UnifiedAuditRow, editedDataUrl: string) => {
    const rid = targetRow.record_id;
    const preservedOldUrl =
      targetRow.old_image_url && targetRow.old_image_url !== '(empty)'
        ? targetRow.old_image_url
        : undefined;

    setCroppingRowTarget(null);
    setUploadingRecordIds(prev => ({ ...prev, [rid]: true }));
    setSelectedRecordId(rid);
    setAlertMessage(null);

    try {
      const croppedFile = productImageManagerService.dataUrlToFile(
        editedDataUrl,
        `${rid}-cropped-${Date.now()}.png`
      );
      const uploaded = await productImageManagerService.uploadAndAssignImageFile(croppedFile, {
        productId: rid,
        productName: targetRow.title,
        category: targetRow.category,
        targetFormat: 'webp',
        autoWebpLossless: true,
        oldUrlToReplace: undefined
      });

      if (!uploaded?.url || uploaded.url.startsWith('data:')) {
        throw new Error('Cropped image could not be saved to the server media library.');
      }

      const cleanUploadedUrl = uploaded.url.split('?')[0];
      const result = await fixSingleCatalogImage({
        recordId: rid,
        recordType: targetRow.record_type,
        title: targetRow.title,
        category: targetRow.category,
        customImageUrl: cleanUploadedUrl,
        previousImageUrl: preservedOldUrl
      });

      applySingleRecordMutationResult(targetRow, {
        ...result,
        old_image_url: preservedOldUrl || result.old_image_url,
        is_fallback_card: false
      });
      const activityMs = result.imageUpdatedAt || Date.now();
      productImageManagerService.recordProductActivityTimestamp(rid, activityMs, false);
      productImageManagerService.applyServerOverrideSnapshot([
        {
          id: rid,
          url: result.new_image_url,
          updatedAt: result.updatedAt || new Date(activityMs).toISOString(),
          updatedBy: 'admin-manual',
          locked: true,
          serverVerified: true,
          verifiedAt: result.verifiedAt || result.updatedAt || new Date(activityMs).toISOString(),
          replacedOldUrls: result.replacedOldUrls,
          deletedOldUrls: result.deletedOldUrls
        }
      ]);
      await syncMarketplaceImageListeners(true);

      setAlertMessage({
        type: 'success',
        title: `Cropped & Saved Photo for "${targetRow.title}" (${rid})`,
        detail:
          targetRow.record_type === 'CATEGORY'
            ? `Saved framed WebP image (${cleanUploadedUrl}) — live in Homepage Top International Procurement Sectors.`
            : `Saved framed WebP image (${cleanUploadedUrl}) and promoted to #1 in Homepage Recently Updated.`,
        actionRow: { ...targetRow, new_image_url: result.new_image_url, status: 'FIXED', updatedAt: String(activityMs) }
      });
    } catch (err: any) {
      setAlertMessage({
        type: 'error',
        title: `Crop Save Failed for "${targetRow.title}"`,
        detail: err?.message || 'Unable to save cropped product photo.',
        actionRow: targetRow
      });
    } finally {
      setUploadingRecordIds(prev => ({ ...prev, [rid]: false }));
    }
  };

  const handleRunAuditAndClean = async () => {
    if (isRunningFix) return;
    setIsRunningFix(true);
    setAlertMessage(null);
    lastLocalMutationAtRef.current = Date.now();

    try {
      const result = await runCatalogImageAuditAndCleanup({
        dryRun: false,
        includeCatalog: true,
        catalogItems: buildCompactCatalogPayload()
      });

      lastLocalMutationAtRef.current = Date.now();
      setSummary(result);
      const rawNextRows = mapLogToUnifiedRows(result.audit_log || []);
      const normalizedNextRows: UnifiedAuditRow[] = rawNextRows.map(r =>
        r.status === 'FIXED'
          ? {
              ...r,
              issue_type: 'HEALTHY',
              issue_reason:
                r.record_type === 'CATEGORY'
                  ? 'Auto-fixed — live in Homepage Procurement Sectors'
                  : 'Auto-fixed — unique verified asset saved to catalog',
              updatedAt: result.timestamp || new Date().toISOString()
            }
          : r
      );

      const newlyFixedRows = normalizedNextRows.filter(r => r.status === 'FIXED');
      const remainingFlaggedRows = normalizedNextRows.filter(r => r.status === 'FLAGGED');

      setAuditRows(normalizedNextRows);
      setSearchTerm('');
      setShowWorkbench(true);
      setCurrentPage(1);

      const incomingCleanRecords = Array.isArray(result.catalog_records) ? result.catalog_records : [];
      const mergedCleanById = new Map<string, CatalogScannedCleanRecord>();
      for (const rec of incomingCleanRecords) {
        if (rec?.record_id) mergedCleanById.set(rec.record_id, rec);
      }
      for (const fixedRow of newlyFixedRows) {
        mergedCleanById.set(fixedRow.record_id, {
          record_id: fixedRow.record_id,
          record_type: fixedRow.record_type,
          title: fixedRow.title,
          category: fixedRow.category,
          current_image_url: fixedRow.new_image_url,
          previous_image_url: fixedRow.old_image_url !== '(empty)' ? fixedRow.old_image_url : fixedRow.new_image_url,
          updated_at: fixedRow.updatedAt || result.timestamp || new Date().toISOString(),
          status: 'FIXED'
        });
      }
      const finalCleanList = Array.from(mergedCleanById.values());
      if (finalCleanList.length > 0) {
        setCleanRecords(finalCleanList);
        setCleanLoaded(true);
      }

      if (newlyFixedRows.length > 0) {
        const fixedSnapshotEntries = newlyFixedRows
          .filter(r => r.new_image_url && r.new_image_url !== '(pending audit fix)')
          .map(r => ({
            id: r.record_id,
            url: r.new_image_url,
            updatedAt: result.timestamp || new Date().toISOString(),
            updatedBy: 'catalog-image-auditor',
            locked: true,
            serverVerified: true,
            verifiedAt: result.timestamp || new Date().toISOString(),
            replacedOldUrls: r.old_image_url && r.old_image_url !== '(empty)' ? [r.old_image_url] : undefined
          }));
        if (fixedSnapshotEntries.length > 0) {
          productImageManagerService.applyServerOverrideSnapshot(fixedSnapshotEntries);
        }
        setActiveFilter('FIXED');
        setSelectedRecordId(newlyFixedRows[0].record_id);
      } else if (remainingFlaggedRows.length > 0) {
        setActiveFilter('ALL_ISSUES');
        setSelectedRecordId(remainingFlaggedRows[0].record_id);
      } else {
        const firstCatalogFixed = finalCleanList.find(c => c.status === 'FIXED');
        if (firstCatalogFixed) {
          setActiveFilter('FIXED');
          setSelectedRecordId(firstCatalogFixed.record_id);
        } else {
          setActiveFilter('ALL_SCANNED');
          if (finalCleanList[0]) {
            setSelectedRecordId(finalCleanList[0].record_id);
          }
        }
      }

      try {
        const lockRes = await verifyAndLockSavedCatalogImages();
        setVaultStatus(lockRes);
      } catch {
        // Non-blocking vault confirmation; primary audit already persisted on server disk
      }

      await syncMarketplaceImageListeners(true);
      await fetchPreviewStats({
        includeCatalog: true,
        clearSessionTouched: true,
        bypassCooldown: true
      });

      const dupFixed = Number(
        result.duplicates_fixed ?? rawNextRows.filter(r => r.status === 'FIXED' && r.issue_type === 'DUPLICATE').length
      );
      const misFixed = Number(
        result.mismatched_fixed ?? rawNextRows.filter(r => r.status === 'FIXED' && r.issue_type !== 'DUPLICATE').length
      );
      const newlyFixedTotal = Number(result.newly_fixed_count ?? newlyFixedRows.length);
      const remainingTotal = remainingFlaggedRows.length;

      if (newlyFixedTotal > 0) {
        setAlertMessage({
          type: 'success',
          title: `Auto-Fix Complete: Fixed ${newlyFixedTotal.toLocaleString()} Flagged Image${newlyFixedTotal === 1 ? '' : 's'} (${dupFixed} Duplicate${dupFixed === 1 ? '' : 's'}, ${misFixed} Mismatched/Broken)`,
          detail:
            remainingTotal > 0
              ? `Scanned ${result.total_scanned.toLocaleString()} catalog records. ${remainingTotal} item(s) still require a manual upload or URL selection.`
              : `Scanned ${result.total_scanned.toLocaleString()} catalog records. All flagged items now have unique verified assets — inspect Before vs. After below or upload custom photos anytime.`,
          actionRow: newlyFixedRows[0]
        });
      } else if (remainingTotal > 0) {
        setAlertMessage({
          type: 'info',
          title: `${remainingTotal.toLocaleString()} Flagged Record${remainingTotal === 1 ? '' : 's'} Ready for Manual Fix`,
          detail: `Scanned ${result.total_scanned.toLocaleString()} catalog records. Use Fix Now, Upload, or Inspect on any row below to assign an exact product photo.`,
          actionRow: remainingFlaggedRows[0]
        });
      } else {
        setAlertMessage({
          type: 'info',
          title: `Catalog Verified Clean: 0 Duplicates & 0 Mismatched Photos Across ${result.total_scanned.toLocaleString()} Records`,
          detail: `All ${result.total_scanned.toLocaleString()} products, sectors, and RFQs have unique verified photos (${Number(result.records_fixed || 0).toLocaleString()} saved fixes shown in Fixed Changes).`
        });
      }

      if (onAuditCompleted) {
        onAuditCompleted(result);
      }
    } catch (err: any) {
      setAlertMessage({
        type: 'error',
        title: 'Catalog Image Audit Failed',
        detail: err?.message || 'Unable to complete catalog image audit. You can still fix or upload individual rows manually below.'
      });
    } finally {
      setIsRunningFix(false);
    }
  };

  const totalScanned = summary?.total_scanned ?? 0;
  const duplicatesDetected = summary?.duplicates_detected ?? 0;
  const mismatchedDetected = summary?.mismatched_detected ?? 0;
  const recordsFixed = summary?.records_fixed ?? 0;

  const duplicateRowCount = useMemo(
    () => auditRows.filter(r => r.issue_type === 'DUPLICATE' && r.status === 'FLAGGED').length,
    [auditRows]
  );
  const mismatchedRowCount = useMemo(
    () =>
      auditRows.filter(
        r =>
          r.status === 'FLAGGED' &&
          (r.issue_type === 'MISMATCHED' ||
            r.issue_type === 'PLACEHOLDER_OR_MISSING' ||
            r.issue_type === 'BROKEN_ASSET')
      ).length,
    [auditRows]
  );
  const fixedRowCount = useMemo(() => {
    const ids = new Set<string>();
    for (const r of auditRows) {
      if (r.status === 'FIXED') ids.add(r.record_id);
    }
    for (const c of cleanRecords) {
      if (c.status === 'FIXED') ids.add(c.record_id);
    }
    return ids.size;
  }, [auditRows, cleanRecords]);

  const selectedCandidates = selectedRecord ? candidatesByRecord[selectedRecord.record_id] || [] : [];
  const selectedIsFixing = selectedRecord ? Boolean(fixingRecordIds[selectedRecord.record_id]) : false;
  const selectedIsUploading = selectedRecord ? Boolean(uploadingRecordIds[selectedRecord.record_id]) : false;

  const effectivePreviewAfterUrl = useMemo(() => {
    if (!selectedRecord) return '';
    if (stagedPreviewUrl && stagedPreviewUrl !== '(pending audit fix)') {
      return stagedPreviewUrl;
    }
    if (selectedRecord.new_image_url && selectedRecord.new_image_url !== '(pending audit fix)') {
      return selectedRecord.new_image_url;
    }
    return '';
  }, [selectedRecord, stagedPreviewUrl]);

  const hasUnsavedStagedChange = useMemo(() => {
    if (!selectedRecord || !stagedPreviewUrl) return false;
    const saved =
      selectedRecord.new_image_url && selectedRecord.new_image_url !== '(pending audit fix)'
        ? selectedRecord.new_image_url
        : selectedRecord.old_image_url;
    return stagedPreviewUrl !== saved;
  }, [selectedRecord, stagedPreviewUrl]);

  return (
    <section
      aria-label="Catalog Image Quality & Duplicate Auditor"
      data-testid="catalog-image-auditor-widget"
      className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-xs space-y-5"
    >
      {/* Hidden shared file input for direct manual row or studio uploads */}
      <input
        ref={rowFileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={e => void handleUploadReplacementFile(e)}
      />

      {/* HEADER & ACTION BAR */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-200 text-blue-600 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </span>
            <h3 className="text-base sm:text-lg font-black text-slate-900 tracking-tight">
              Catalog Image Quality &amp; Duplicate Auditor
            </h3>
            <span className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold">
              Direct Fix, Upload &amp; Live Diff
            </span>
          </div>
          <p className="text-xs text-slate-600 max-w-3xl">
            Click <strong>Fix Now</strong> to auto-fetch a unique photo, click <strong>Upload</strong> on any row to manually upload your own image, or click any row to inspect Before vs. After changes live.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {!hideRefreshAllButton && (
            <button
              type="button"
              disabled={isScanningPreview || isRunningFix || isBulkRefetching}
              onClick={async () => {
                setAlertMessage(null);
                await fetchPreviewStats({
                  includeCatalog: true,
                  clearSessionTouched: true,
                  bypassCooldown: true
                });
                const total = summary?.total_scanned || cleanRecords.length || 0;
                setAlertMessage({
                  type: 'success',
                  title: 'Refreshed All Images from Server in Real Time',
                  detail: `Synced latest server overrides and updated local image state across ${total.toLocaleString()} catalog records.`
                });
              }}
              data-testid="auditor-refresh-all-btn"
              className="px-3.5 py-2.5 rounded-xl border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-xs font-black flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
              title="Re-fetch all current images and sync local state from server in real time"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isScanningPreview ? 'animate-spin text-indigo-600' : 'text-indigo-600'}`} />
              <span>{isScanningPreview ? 'Refreshing...' : 'Refresh All'}</span>
            </button>
          )}

          <button
            type="button"
            disabled={isScanningPreview || isRunningFix}
            onClick={() =>
              void fetchPreviewStats({
                includeCatalog: true,
                clearSessionTouched: true,
                bypassCooldown: true
              })
            }
            className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            title="Re-scan catalog in preview mode"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isScanningPreview ? 'animate-spin text-blue-600' : ''}`} />
            <span>{isScanningPreview ? 'Scanning...' : 'Re-Scan Stats'}</span>
          </button>

          <button
            type="button"
            disabled={isEmbeddingSeo || isRunningFix}
            onClick={() => void handleEmbedTradeHeavenSeoImages()}
            data-testid="embed-tradeheaven-seo-btn"
            className="px-3.5 py-2.5 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            title="Embed Trade Heaven brand EXIF metadata directly inside every local image file for Google Images SEO"
          >
            <ShieldCheck className={`w-3.5 h-3.5 ${isEmbeddingSeo ? 'animate-pulse text-emerald-600' : 'text-emerald-600'}`} />
            <span>{isEmbeddingSeo ? 'Embedding Trade Heaven SEO...' : 'Embed Trade Heaven SEO in Files'}</span>
          </button>

          <button
            type="button"
            disabled={isRunningFix || isBulkRefetching || selectedBulkCount === 0}
            onClick={() => void handleBulkRefetchSelected()}
            data-testid="bulk-refetch-selected-btn"
            className={`px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-black flex items-center gap-2 shadow-sm transition-all cursor-pointer disabled:opacity-50 ${
              selectedBulkCount > 0
                ? 'bg-indigo-600 hover:bg-indigo-700 text-white'
                : 'border border-indigo-200 bg-indigo-50 text-indigo-700'
            }`}
            title={
              selectedBulkCount > 0
                ? `Re-fetch ${selectedBulkCount} selected image${selectedBulkCount === 1 ? '' : 's'} and save each to server in real time`
                : 'Select one or more rows below to batch re-fetch & save to server'
            }
          >
            {isBulkRefetching && bulkRefetchProgress ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>
                  Re-Fetching {bulkRefetchProgress.completed}/{bulkRefetchProgress.total} (Saving Live)...
                </span>
              </>
            ) : (
              <>
                <Wand2 className="w-4 h-4" />
                <span>Re-Fetch Selected ({selectedBulkCount})</span>
              </>
            )}
          </button>

          {isBulkRefetching && (
            <button
              type="button"
              onClick={handleStopBulkRefetch}
              data-testid="stop-bulk-refetch-btn"
              className="px-3 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
              title="Stop remaining items (already re-fetched images remain saved on server)"
            >
              <StopCircle className="w-4 h-4" />
              <span>Stop</span>
            </button>
          )}

          <button
            type="button"
            disabled={isRunningFix || isBulkRefetching}
            onClick={() => void handleRunAuditAndClean()}
            data-testid="run-image-audit-btn"
            className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-black flex items-center gap-2 shadow-sm transition-all cursor-pointer disabled:opacity-60"
          >
            {isRunningFix ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Auditing &amp; Fixing All Issues...</span>
              </>
            ) : (
              <>
                <span>Auto-Fix All Flagged Images</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* CLICKABLE KPI FILTER CARDS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <button
          type="button"
          onClick={() => handleFilterCardClick('ALL_SCANNED')}
          aria-pressed={activeFilter === 'ALL_SCANNED'}
          data-testid="kpi-filter-all-scanned"
          className={`p-4 rounded-xl border text-left space-y-1 transition-all cursor-pointer ${
            activeFilter === 'ALL_SCANNED'
              ? 'bg-slate-100 border-slate-900 ring-2 ring-slate-900/15'
              : 'bg-slate-50 border-slate-200/80 hover:border-slate-400 hover:bg-slate-100/70'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-bold text-slate-600">
            <span>Total Scanned</span>
            <Search className="w-4 h-4 text-slate-500" />
          </div>
          <div className="text-2xl font-black text-slate-900 tabular-nums font-mono">
            {totalScanned.toLocaleString()}
          </div>
          <div className="text-[11px] font-semibold text-blue-700 flex items-center justify-between">
            <span>Products, Sectors &amp; RFQs</span>
            <span>Browse →</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleFilterCardClick('DUPLICATE')}
          aria-pressed={activeFilter === 'DUPLICATE'}
          data-testid="kpi-filter-duplicates"
          className={`p-4 rounded-xl border text-left space-y-1 transition-all cursor-pointer ${
            activeFilter === 'DUPLICATE'
              ? 'bg-amber-100/80 border-amber-600 ring-2 ring-amber-500/25'
              : 'bg-amber-50/60 border-amber-200/80 hover:border-amber-400 hover:bg-amber-100/60'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-bold text-amber-800">
            <span>Duplicates Detected</span>
            <Copy className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-black text-amber-900 tabular-nums font-mono">
            {duplicatesDetected.toLocaleString()}
          </div>
          <div className="text-[11px] font-semibold text-amber-800 flex items-center justify-between">
            <span>Shared image_url records</span>
            <span>Inspect &amp; Fix →</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleFilterCardClick('MISMATCHED')}
          aria-pressed={activeFilter === 'MISMATCHED'}
          data-testid="kpi-filter-mismatched"
          className={`p-4 rounded-xl border text-left space-y-1 transition-all cursor-pointer ${
            activeFilter === 'MISMATCHED'
              ? 'bg-rose-100/80 border-rose-600 ring-2 ring-rose-500/25'
              : 'bg-rose-50/60 border-rose-200/80 hover:border-rose-400 hover:bg-rose-100/60'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-bold text-rose-800">
            <span>Mismatched / Placeholders</span>
            <AlertTriangle className="w-4 h-4 text-rose-600" />
          </div>
          <div className="text-2xl font-black text-rose-900 tabular-nums font-mono">
            {mismatchedDetected.toLocaleString()}
          </div>
          <div className="text-[11px] font-semibold text-rose-800 flex items-center justify-between">
            <span>Broken, stock, or off-topic</span>
            <span>Inspect &amp; Fix →</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleFilterCardClick('FIXED')}
          aria-pressed={activeFilter === 'FIXED'}
          data-testid="kpi-filter-fixed"
          className={`p-4 rounded-xl border text-left space-y-1 transition-all cursor-pointer ${
            activeFilter === 'FIXED'
              ? 'bg-emerald-100/80 border-emerald-600 ring-2 ring-emerald-500/25'
              : 'bg-emerald-50/70 border-emerald-200/80 hover:border-emerald-400 hover:bg-emerald-100/60'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-bold text-emerald-800">
            <span>Records Fixed</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-black text-emerald-900 tabular-nums font-mono">
            {recordsFixed.toLocaleString()}
          </div>
          <div className="text-[11px] font-semibold text-emerald-800 flex items-center justify-between">
            <span>Unique verified photos bound</span>
            <span>View Changes →</span>
          </div>
        </button>
      </div>

      {/* DEDICATED SERVER SAVE VAULT & PERMANENT LOCK GUARANTEE BAR */}
      <div
        data-testid="server-save-vault-guarantee"
        className="rounded-xl border border-emerald-200 bg-emerald-50/75 px-4 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3"
      >
        <div className="flex items-start gap-2.5 min-w-0">
          <span className="w-7 h-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0 mt-0.5">
            <Lock className="w-3.5 h-3.5" />
          </span>
          <div className="space-y-0.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-black text-emerald-950">
                Server Save &amp; Permanent Lock Guarantee
              </span>
              <span className="px-2 py-0.5 rounded bg-emerald-100 border border-emerald-300 text-emerald-900 text-[10px] font-black">
                {vaultStatus
                  ? `${vaultStatus.verifiedCount.toLocaleString()} Disk-Verified & Locked`
                  : `${Number(summary?.locked_count ?? recordsFixed).toLocaleString()} Locked on Server`}
              </span>
              {vaultStatus && (
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                    vaultStatus.liveSynced
                      ? 'bg-blue-100 text-blue-800 border border-blue-200'
                      : 'bg-slate-100 text-slate-700 border border-slate-200'
                  }`}
                >
                  {vaultStatus.liveSynced ? 'Live Server Synced' : 'Local Server Disk Verified'}
                </span>
              )}
            </div>
            <p className="text-[11px] text-emerald-900/90 leading-snug">
              Every fetched or uploaded photo is verified by synchronous disk read-back, permanently locked against re-flagging, and its old URL is blacklisted so the previous image can never come back across reloads or other Chrome windows.
              {vaultStatus?.verifiedAt && (
                <span className="ml-1 font-mono text-[10px] text-emerald-800">
                  (Verified {new Date(vaultStatus.verifiedAt).toLocaleTimeString()} • {vaultStatus.blockedOldUrlsCount.toLocaleString()} old URLs blocked)
                </span>
              )}
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={isVerifyingVault || isRunningFix || isBulkRefetching}
          onClick={() => void handleVerifyAndLockServerVault()}
          data-testid="verify-lock-server-btn"
          className="px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black flex items-center justify-center gap-1.5 shadow-xs transition-colors cursor-pointer disabled:opacity-50 shrink-0"
          title="Read back every saved override from server disk, permanently lock them, block all replaced old URLs, and sync to live server"
        >
          {isVerifyingVault ? (
            <>
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              <span>Verifying Disk &amp; Locking...</span>
            </>
          ) : (
            <>
              <Database className="w-3.5 h-3.5" />
              <span>Verify &amp; Lock All Saved on Server</span>
            </>
          )}
        </button>
      </div>

      {/* RESULT ALERT BANNER */}
      {alertMessage && (
        <div
          role="status"
          data-testid="catalog-audit-alert"
          className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            alertMessage.type === 'success'
              ? 'bg-emerald-950 text-emerald-50 border-emerald-700'
              : alertMessage.type === 'info'
              ? 'bg-slate-900 text-white border-slate-700'
              : 'bg-rose-950 text-rose-50 border-rose-700'
          }`}
        >
          <div className="flex items-start gap-3 flex-1 min-w-0">
            <CheckCircle2
              className={`w-5 h-5 shrink-0 mt-0.5 ${
                alertMessage.type === 'success'
                  ? 'text-emerald-400'
                  : alertMessage.type === 'info'
                  ? 'text-blue-400'
                  : 'text-rose-400'
              }`}
            />
            <div className="space-y-0.5 flex-1 min-w-0">
              <div className="text-xs sm:text-sm font-black">{alertMessage.title}</div>
              <div className="text-xs text-slate-300 leading-relaxed">{alertMessage.detail}</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {alertMessage.actionRow && alertMessage.actionRow.status === 'FIXED' && onViewOnHomepage && (
              <button
                type="button"
                onClick={() =>
                  onViewOnHomepage({
                    recordId: alertMessage.actionRow!.record_id,
                    recordType: alertMessage.actionRow!.record_type
                  })
                }
                className="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 hover:bg-emerald-400 text-xs font-black flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>
                  {alertMessage.actionRow.record_type === 'CATEGORY'
                    ? 'View in Procurement Sectors'
                    : alertMessage.actionRow.record_type === 'RFQ'
                      ? 'View in Homepage Buy Leads'
                      : 'View on Homepage (#1)'}
                </span>
              </button>
            )}
            {alertMessage.actionRow && (
              <button
                type="button"
                onClick={() => triggerDirectRowUpload(alertMessage.actionRow!)}
                className="px-3 py-1.5 rounded-lg bg-white text-slate-900 hover:bg-slate-100 text-xs font-black flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 text-blue-600" />
                <span>Upload Photo Manually</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* DIRECT INSPECTION & INLINE CORRECTION WORKBENCH */}
      <div className="border border-slate-200 rounded-xl overflow-hidden bg-slate-50/50">
        {/* Workbench Toggle & Filter Bar */}
        <div className="px-4 py-3 bg-slate-100/80 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleFilterCardClick('ALL_ISSUES')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                activeFilter === 'ALL_ISSUES'
                  ? 'bg-slate-900 text-white'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              All Flagged ({duplicateRowCount + mismatchedRowCount})
            </button>
            <button
              type="button"
              onClick={() => handleFilterCardClick('DUPLICATE')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                activeFilter === 'DUPLICATE'
                  ? 'bg-amber-600 text-white'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-amber-50'
              }`}
            >
              Duplicates ({duplicateRowCount})
            </button>
            <button
              type="button"
              onClick={() => handleFilterCardClick('MISMATCHED')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                activeFilter === 'MISMATCHED'
                  ? 'bg-rose-600 text-white'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-rose-50'
              }`}
            >
              Mismatched / Broken ({mismatchedRowCount})
            </button>
            <button
              type="button"
              onClick={() => handleFilterCardClick('CATEGORIES')}
              data-testid="filter-tab-categories"
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                activeFilter === 'CATEGORIES'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-indigo-50'
              }`}
            >
              Procurement Sectors ({homepageCategories.length})
            </button>
            <button
              type="button"
              onClick={() => handleFilterCardClick('FIXED')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                activeFilter === 'FIXED'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-emerald-50'
              }`}
            >
              Fixed Changes ({fixedRowCount})
            </button>
            <button
              type="button"
              onClick={() => handleFilterCardClick('ALL_SCANNED')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                activeFilter === 'ALL_SCANNED'
                  ? 'bg-blue-600 text-white'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-blue-50'
              }`}
            >
              Full Catalog ({totalScanned})
            </button>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={e => {
                  setSearchTerm(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Search ID, title, or issue..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-medium text-slate-800 focus:outline-hidden focus:border-blue-500"
              />
            </div>

            <button
              type="button"
              onClick={() => setShowWorkbench(prev => !prev)}
              className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-xs font-bold text-slate-700 flex items-center gap-1 cursor-pointer shrink-0"
            >
              <span>{showWorkbench ? 'Hide Panel' : 'Open Panel'}</span>
              {showWorkbench ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {showWorkbench && (
          <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 bg-white">
            {/* LEFT PANE: CLICKABLE RECORDS QUEUE */}
            <div className="lg:col-span-7 flex flex-col">
              <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-slate-600">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={paginatedRows.length === 0 || isBulkRefetching}
                    onClick={handleToggleSelectCurrentPage}
                    data-testid="select-page-rows-btn"
                    className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-[11px] font-bold cursor-pointer disabled:opacity-40"
                    title="Select or deselect all rows on this page"
                  >
                    {allVisiblePageSelected ? (
                      <CheckSquare className="w-3.5 h-3.5 text-indigo-600" />
                    ) : (
                      <Square className={`w-3.5 h-3.5 ${someVisiblePageSelected ? 'text-indigo-500' : 'text-slate-400'}`} />
                    )}
                    <span>{allVisiblePageSelected ? 'Unselect Page' : `Select Page (${paginatedRows.length})`}</span>
                  </button>

                  {filteredRows.length > paginatedRows.length && (
                    <button
                      type="button"
                      disabled={isBulkRefetching}
                      onClick={handleSelectAllFiltered}
                      data-testid="select-all-filtered-btn"
                      className="px-2 py-1 rounded-md border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-[11px] font-bold cursor-pointer disabled:opacity-40"
                    >
                      Select All ({filteredRows.length})
                    </button>
                  )}

                  {selectedBulkCount > 0 && (
                    <>
                      <button
                        type="button"
                        disabled={isBulkRefetching || isRunningFix}
                        onClick={() => void handleBulkRefetchSelected()}
                        className="px-2.5 py-1 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-black inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <Wand2 className={`w-3 h-3 ${isBulkRefetching ? 'animate-spin' : ''}`} />
                        <span>
                          {isBulkRefetching && bulkRefetchProgress
                            ? `Saving ${bulkRefetchProgress.completed}/${bulkRefetchProgress.total}...`
                            : `Re-Fetch & Save (${selectedBulkCount})`}
                        </span>
                      </button>
                      <button
                        type="button"
                        disabled={isBulkRefetching}
                        onClick={handleClearBulkSelection}
                        className="px-2 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 text-[11px] font-bold cursor-pointer disabled:opacity-40"
                      >
                        Clear
                      </button>
                    </>
                  )}

                  <span className="text-slate-500">
                    {isLoadingCatalog
                      ? 'Loading full catalog...'
                      : `${paginatedRows.length > 0 ? (safePage - 1) * ITEMS_PER_PAGE + 1 : 0}–${Math.min(
                          safePage * ITEMS_PER_PAGE,
                          filteredRows.length
                        )} of ${filteredRows.length}`}
                  </span>
                </div>
                {totalPages > 1 && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                      className="p-1 rounded border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                      aria-label="Previous page"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <span className="px-1.5 font-mono">
                      {safePage}/{totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                      className="p-1 rounded border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                      aria-label="Next page"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {bulkRefetchProgress && (
                <div
                  data-testid="bulk-refetch-progress-bar"
                  className="px-4 py-2.5 bg-indigo-950 text-indigo-50 border-b border-indigo-800 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                    <span className="truncate">
                      Re-fetching &amp; auto-saving to server in real time: {bulkRefetchProgress.completed}/
                      {bulkRefetchProgress.total} ({bulkRefetchProgress.succeeded} saved
                      {bulkRefetchProgress.failed > 0 ? `, ${bulkRefetchProgress.failed} failed` : ''}) —{' '}
                      <span className="text-indigo-200">{bulkRefetchProgress.currentTitle}</span>
                    </span>
                    {isBulkRefetching && (
                      <button
                        type="button"
                        onClick={handleStopBulkRefetch}
                        className="px-2 py-0.5 rounded bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-black shrink-0 cursor-pointer"
                      >
                        Stop
                      </button>
                    )}
                  </div>
                  <progress
                    value={bulkRefetchProgress.completed}
                    max={Math.max(1, bulkRefetchProgress.total)}
                    aria-label="Batch image re-fetch progress"
                    className="w-full h-1.5 rounded-full overflow-hidden block bg-indigo-900 [&::-webkit-progress-bar]:bg-indigo-900 [&::-webkit-progress-value]:bg-emerald-400 [&::-webkit-progress-value]:transition-all [&::-moz-progress-bar]:bg-emerald-400"
                  />
                </div>
              )}

              <div className="max-h-[540px] overflow-y-auto divide-y divide-slate-100">
                {paginatedRows.length === 0 ? (
                  <div className="p-8 text-center space-y-2">
                    <ImageIcon className="w-8 h-8 text-slate-300 mx-auto" />
                    <div className="text-xs font-bold text-slate-700">
                      {activeFilter === 'FIXED'
                        ? 'No records fixed yet in this view'
                        : 'No matching catalog records in this filter'}
                    </div>
                    <p className="text-[11px] text-slate-500">
                      Select another KPI card above or click Full Catalog to inspect and upload custom images directly.
                    </p>
                  </div>
                ) : (
                  paginatedRows.map(row => {
                    const isSelected = selectedRecord?.record_id === row.record_id;
                    const isBulkChecked = Boolean(selectedBulkIds[row.record_id]);
                    const isRowFixing = Boolean(fixingRecordIds[row.record_id]);
                    const isRowUploading = Boolean(uploadingRecordIds[row.record_id]);
                    const hasNewImg = Boolean(row.new_image_url && row.new_image_url !== '(pending audit fix)');
                    const displayNewUrl = withDisplayCacheBust(row.new_image_url, row.updatedAt);
                    const displayThumbUrl = hasNewImg
                      ? displayNewUrl
                      : row.old_image_url !== '(empty)'
                      ? row.old_image_url
                      : '';

                    return (
                      <div
                        key={row.record_id}
                        role="button"
                        tabIndex={0}
                        onClick={() => handleSelectRow(row)}
                        onKeyDown={e => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleSelectRow(row);
                          }
                        }}
                        data-testid={`audit-row-${row.record_id}`}
                        className={`p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-blue-50/90 border-l-4 border-l-blue-600'
                            : isBulkChecked
                            ? 'bg-indigo-50/60 border-l-4 border-l-indigo-500'
                            : 'bg-white hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <label
                            onClick={e => e.stopPropagation()}
                            className="flex items-center justify-center shrink-0 p-1 -ml-1 rounded hover:bg-indigo-100/70 cursor-pointer"
                            title="Select this image for batch re-fetch"
                          >
                            <input
                              type="checkbox"
                              checked={isBulkChecked}
                              disabled={isBulkRefetching}
                              onChange={() => toggleBulkSelectRow(row.record_id)}
                              data-testid={`bulk-select-checkbox-${row.record_id}`}
                              aria-label={`Select ${row.title} for batch re-fetch`}
                              className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer accent-indigo-600"
                            />
                          </label>
                          {row.status === 'FIXED' && hasNewImg ? (
                            <div className="flex items-center gap-1 shrink-0">
                              <div className="w-10 h-10 rounded-lg border border-slate-200 overflow-hidden bg-slate-100 opacity-70">
                                {row.old_image_url && row.old_image_url !== '(empty)' ? (
                                  <SafeImage src={row.old_image_url} alt="Before" isThumbnail={true} disableLiveUpload={true} className="w-full h-full object-cover" />
                                ) : (
                                  <div className="w-full h-full flex items-center justify-center text-[9px] font-bold text-slate-400">
                                    None
                                  </div>
                                )}
                              </div>
                              <ArrowRight className="w-3 h-3 text-emerald-600 shrink-0" />
                              <div className="w-10 h-10 rounded-lg border-2 border-emerald-500 overflow-hidden bg-slate-100">
                                <SafeImage src={displayNewUrl} alt={row.title} isThumbnail={true} disableLiveUpload={true} className="w-full h-full object-cover" />
                              </div>
                            </div>
                          ) : (
                            <div className="w-11 h-11 rounded-lg border border-slate-200 overflow-hidden bg-slate-100 shrink-0">
                              {displayThumbUrl ? (
                                <SafeImage src={displayThumbUrl} alt={row.title} isThumbnail={true} disableLiveUpload={true} className="w-full h-full object-cover" />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-[9px] font-bold text-slate-400">
                                  Empty
                                </div>
                              )}
                            </div>
                          )}

                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[10px] font-bold">
                                {row.record_type} • {row.record_id}
                              </span>
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                  row.issue_type === 'DUPLICATE'
                                    ? 'bg-amber-100 text-amber-800'
                                    : row.issue_type === 'HEALTHY'
                                    ? 'bg-slate-100 text-slate-600'
                                    : 'bg-rose-100 text-rose-800'
                                }`}
                              >
                                {row.issue_type}
                              </span>
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                  row.status === 'FIXED'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : row.status === 'CLEAN'
                                    ? 'bg-blue-100 text-blue-800'
                                    : 'bg-amber-50 text-amber-900 border border-amber-200'
                                }`}
                              >
                                {row.status}
                              </span>
                              {row.status === 'FIXED' && (
                                <span
                                  data-testid={`locked-badge-${row.record_id}`}
                                  className="px-1.5 py-0.5 rounded bg-emerald-700 text-white text-[10px] font-bold inline-flex items-center gap-1"
                                  title="Disk-verified and permanently locked on server — old image URL is blocked from returning"
                                >
                                  <Lock className="w-2.5 h-2.5" />
                                  <span>Saved &amp; Locked</span>
                                </span>
                              )}
                              {row.status === 'FIXED' && (
                                <span className="px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 text-[10px] font-bold">
                                  {row.record_type === 'CATEGORY'
                                    ? 'Homepage: Procurement Sectors'
                                    : row.record_type === 'RFQ'
                                      ? 'Homepage: Buy Leads #1'
                                      : 'Homepage: Recently Updated #1'}
                                </span>
                              )}
                              {row.is_fallback_card && (
                                <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-bold">
                                  Fallback Card
                                </span>
                              )}
                            </div>
                            <div className="font-bold text-slate-900 truncate">{row.title}</div>
                            <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                              <span className="truncate">{row.issue_reason}</span>
                              {row.status === 'FIXED' && onViewOnHomepage && (
                                <button
                                  type="button"
                                  onClick={e => {
                                    e.stopPropagation();
                                    onViewOnHomepage({
                                      recordId: row.record_id,
                                      recordType: row.record_type
                                    });
                                  }}
                                  className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 hover:text-emerald-900 underline cursor-pointer shrink-0"
                                >
                                  <span>
                                    {row.record_type === 'CATEGORY'
                                      ? 'See in Procurement Sectors →'
                                      : row.record_type === 'RFQ'
                                        ? 'See in Homepage Buy Leads →'
                                        : 'See on Homepage (#1) →'}
                                  </span>
                                </button>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={isRowFixing || isRowUploading}
                            onClick={e => {
                              e.stopPropagation();
                              void handleFixSingleRecord(row);
                            }}
                            data-testid={`fix-row-btn-${row.record_id}`}
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50 ${
                              row.status === 'FLAGGED'
                                ? 'bg-blue-600 hover:bg-blue-700 text-white'
                                : 'bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200'
                            }`}
                            title={
                              row.status === 'FLAGGED'
                                ? 'Auto-assign unique verified photo and view change'
                                : 'Re-fetch a different verified product photo'
                            }
                          >
                            {isRowFixing ? (
                              <RefreshCw className="w-3 h-3 animate-spin" />
                            ) : (
                              <Wand2 className="w-3 h-3" />
                            )}
                            <span>{isRowFixing ? 'Fixing...' : row.status === 'FLAGGED' ? 'Fix Now' : 'Re-Fetch'}</span>
                          </button>

                          <button
                            type="button"
                            disabled={isRowUploading || isRowFixing}
                            onClick={e => {
                              e.stopPropagation();
                              triggerDirectRowUpload(row);
                            }}
                            data-testid={`upload-row-btn-${row.record_id}`}
                            className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
                            title="Manually upload your own product photo for this item"
                          >
                            {isRowUploading ? (
                              <RefreshCw className="w-3 h-3 animate-spin text-blue-600" />
                            ) : (
                              <Upload className="w-3 h-3 text-blue-600" />
                            )}
                            <span>{isRowUploading ? 'Uploading...' : 'Upload'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={e => {
                              e.stopPropagation();
                              handleInspectRow(row);
                            }}
                            data-testid={`inspect-row-btn-${row.record_id}`}
                            title="Open Live Before/After Image Inspector & Fix Studio"
                            className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                              isSelected
                                ? 'bg-slate-900 hover:bg-slate-800 text-white border-slate-900'
                                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            <Eye className="w-3 h-3" />
                            <span>{isSelected ? 'Viewing' : 'Inspect'}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* RIGHT PANE: LIVE BEFORE / AFTER VIEWER & DIRECT CORRECTION STUDIO */}
            <div
              ref={inspectorPaneRef}
              className={`lg:col-span-5 p-4 sm:p-5 bg-slate-50/70 space-y-4 transition-all ${
                inspectorHighlightPulse ? 'ring-2 ring-blue-500 bg-blue-50/40' : ''
              }`}
            >
              {selectedRecord ? (
                <>
                  {/* Selected Header */}
                  <div className="space-y-1 pb-3 border-b border-slate-200">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="px-2 py-0.5 rounded bg-slate-900 text-white font-mono text-[10px] font-bold">
                        {selectedRecord.record_type} • {selectedRecord.record_id}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-black uppercase inline-flex items-center gap-1 ${
                          selectedRecord.status === 'FIXED'
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                            : selectedRecord.status === 'CLEAN'
                            ? 'bg-blue-100 text-blue-800 border border-blue-300'
                            : 'bg-rose-100 text-rose-800 border border-rose-300'
                        }`}
                      >
                        {selectedRecord.status === 'FIXED' && !hasUnsavedStagedChange && (
                          <Lock className="w-2.5 h-2.5 text-emerald-700" />
                        )}
                        <span>
                          {hasUnsavedStagedChange
                            ? 'Previewing Change'
                            : selectedRecord.status === 'FIXED'
                            ? 'Server Verified & Locked'
                            : selectedRecord.status}
                        </span>
                      </span>
                    </div>
                    <h4 className="text-sm font-black text-slate-900 leading-snug">{selectedRecord.title}</h4>
                    <div className="text-[11px] text-slate-600">
                      <span className="font-semibold text-slate-800">{selectedRecord.category}</span> — {selectedRecord.issue_reason}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 pt-1.5">
                      {onViewOnHomepage && (
                        <button
                          type="button"
                          onClick={() =>
                            onViewOnHomepage({
                              recordId: selectedRecord.record_id,
                              recordType: selectedRecord.record_type
                            })
                          }
                          className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span>
                            {selectedRecord.record_type === 'CATEGORY'
                              ? 'View Live in Sectors'
                              : selectedRecord.record_type === 'RFQ'
                                ? 'View Live in Buy Leads'
                                : 'View Live on Homepage'}
                          </span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleCopyLiveRecordLink(selectedRecord)}
                        className="px-2.5 py-1 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        {copiedRecordLinkId === selectedRecord.record_id ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-600" />
                            <span className="text-emerald-700">Live Link Copied</span>
                          </>
                        ) : (
                          <>
                            <Link2 className="w-3 h-3 text-slate-500" />
                            <span>Copy Live Link</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* LIVE BEFORE VS AFTER COMPARISON BOX */}
                  <div className="grid grid-cols-2 gap-3" data-testid="live-diff-comparison">
                    <div className="bg-white border border-slate-200 rounded-xl p-2.5 space-y-1.5">
                      <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                        Before (Original)
                      </div>
                      <div className="aspect-[4/3] rounded-lg border border-slate-200 bg-slate-100 overflow-hidden flex items-center justify-center">
                        {selectedRecord.old_image_url && selectedRecord.old_image_url !== '(empty)' ? (
                          <SafeImage
                            src={selectedRecord.old_image_url}
                            alt={`Original ${selectedRecord.title}`}
                            disableLiveUpload={true}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="text-[11px] font-bold text-slate-400">No Image / Empty</span>
                        )}
                      </div>
                      <div className="text-[10px] font-mono text-slate-500 truncate" title={selectedRecord.old_image_url}>
                        {selectedRecord.old_image_url || '(empty)'}
                      </div>
                    </div>

                    <div
                      className={`rounded-xl p-2.5 space-y-1.5 border ${
                        effectivePreviewAfterUrl
                          ? hasUnsavedStagedChange
                            ? 'bg-blue-50/70 border-blue-400'
                            : 'bg-emerald-50/70 border-emerald-400'
                          : 'bg-white border-dashed border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider">
                        <span className={effectivePreviewAfterUrl ? 'text-emerald-800' : 'text-slate-500'}>
                          {hasUnsavedStagedChange ? 'After (Live Preview)' : 'After (Updated)'}
                        </span>
                        {effectivePreviewAfterUrl && (
                          <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        )}
                      </div>
                      <div className="aspect-[4/3] rounded-lg border border-slate-200 bg-slate-100 overflow-hidden flex items-center justify-center">
                        {effectivePreviewAfterUrl ? (
                          <SafeImage
                            src={withDisplayCacheBust(effectivePreviewAfterUrl, selectedRecord.updatedAt)}
                            alt={`New ${selectedRecord.title}`}
                            disableLiveUpload={true}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="text-[11px] font-semibold text-slate-400 text-center px-2">
                            Click Auto-Fix, Upload Photo, or pick an option below
                          </span>
                        )}
                      </div>
                      <div
                        className="text-[10px] font-mono text-slate-600 truncate"
                        title={effectivePreviewAfterUrl || '(pending)'}
                      >
                        {effectivePreviewAfterUrl || '(pending selection)'}
                      </div>
                    </div>
                  </div>

                  {/* PRIMARY DIRECT ACTION BUTTONS */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={selectedIsFixing || selectedIsUploading}
                      onClick={() => void handleFixSingleRecord(selectedRecord)}
                      data-testid="studio-autofix-btn"
                      className="flex-1 min-w-[150px] px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black flex items-center justify-center gap-1.5 shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {selectedIsFixing ? (
                        <>
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          <span>Fixing Record...</span>
                        </>
                      ) : (
                        <>
                          <Wand2 className="w-3.5 h-3.5" />
                          <span>Auto-Fix Unique Photo</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={selectedIsUploading || selectedIsFixing}
                      onClick={() => triggerDirectRowUpload(selectedRecord)}
                      data-testid="studio-upload-btn"
                      className="px-3 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {selectedIsUploading ? (
                        <RefreshCw className="w-3.5 h-3.5 animate-spin text-blue-600" />
                      ) : (
                        <Upload className="w-3.5 h-3.5 text-blue-600" />
                      )}
                      <span>{selectedIsUploading ? 'Uploading...' : 'Manual Upload'}</span>
                    </button>

                    {(effectivePreviewAfterUrl ||
                      (selectedRecord.old_image_url && selectedRecord.old_image_url !== '(empty)')) && (
                      <button
                        type="button"
                        disabled={selectedIsUploading || selectedIsFixing}
                        onClick={() =>
                          setCroppingRowTarget({
                            row: selectedRecord,
                            imageSrc:
                              effectivePreviewAfterUrl ||
                              (selectedRecord.old_image_url !== '(empty)' ? selectedRecord.old_image_url : '')
                          })
                        }
                        className="px-3 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                        title="Crop, rotate, or adjust framing for this product image"
                      >
                        <Crop className="w-3.5 h-3.5 text-indigo-600" />
                        <span>Crop Photo</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setIsInspectorModalOpen(true)}
                      className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                      title="Open enlarged Before vs After Inspector Studio"
                    >
                      <Maximize2 className="w-3.5 h-3.5" />
                      <span>Full Inspector</span>
                    </button>

                    {selectedRecord.status === 'FIXED' &&
                      selectedRecord.old_image_url &&
                      selectedRecord.old_image_url !== '(empty)' && (
                        <button
                          type="button"
                          disabled={selectedIsFixing || selectedIsUploading}
                          onClick={() =>
                            void handleFixSingleRecord(selectedRecord, {
                              customImageUrl: selectedRecord.old_image_url,
                              revert: true
                            })
                          }
                          className="px-3 py-2 rounded-xl bg-white border border-rose-200 hover:bg-rose-50 text-rose-700 text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
                          title="Restore previous image URL"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Revert</span>
                        </button>
                      )}
                  </div>

                  {/* SAVE STAGED SELECTION BANNER */}
                  {hasUnsavedStagedChange && stagedPreviewUrl && (
                    <div className="p-2.5 rounded-xl bg-blue-950 text-white flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold">
                        Preview loaded — apply this photo to {selectedRecord.record_id}?
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setStagedPreviewUrl(
                              selectedRecord.new_image_url && selectedRecord.new_image_url !== '(pending audit fix)'
                                ? selectedRecord.new_image_url
                                : ''
                            )
                          }
                          className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-bold cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={selectedIsFixing}
                          onClick={() =>
                            void handleFixSingleRecord(selectedRecord, {
                              customImageUrl: stagedPreviewUrl
                            })
                          }
                          className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-slate-950 text-[11px] font-black cursor-pointer disabled:opacity-50"
                        >
                          {selectedIsFixing ? 'Saving...' : 'Apply Change'}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* VISUAL ALTERNATIVES PICKER (CLICK TO PREVIEW LIVE) */}
                  <div className="bg-white border border-slate-200 rounded-xl p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black text-slate-800">
                        Verified Product Alternatives
                      </span>
                      <button
                        type="button"
                        disabled={loadingCandidatesFor === selectedRecord.record_id}
                        onClick={() => void handleLoadVisualCandidates(selectedRecord, selectedCandidates.length > 0)}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <RefreshCw
                          className={`w-3 h-3 ${loadingCandidatesFor === selectedRecord.record_id ? 'animate-spin text-blue-600' : ''}`}
                        />
                        <span>
                          {loadingCandidatesFor === selectedRecord.record_id
                            ? 'Searching...'
                            : selectedCandidates.length > 0
                            ? 'Shuffle New Options'
                            : 'Find Photos'}
                        </span>
                      </button>
                    </div>

                    {candidateError && (
                      <div className="text-[11px] text-amber-700 font-medium">{candidateError}</div>
                    )}

                    {selectedCandidates.length > 0 ? (
                      <div className="space-y-2.5">
                        <div className="grid grid-cols-4 gap-2">
                          {selectedCandidates.slice(0, 8).map((cand, i) => {
                            const isChosen = stagedPreviewUrl === cand.url;
                            const usage = getTradeHeavenImageUsageInfo(cand.url, selectedRecord.record_id);
                            return (
                              <button
                                key={`${cand.url}-${i}`}
                                type="button"
                                onClick={() => {
                                  setStagedPreviewUrl(cand.url);
                                  setCustomUrlInput(cand.url);
                                }}
                                onDoubleClick={() =>
                                  void handleFixSingleRecord(selectedRecord, {
                                    customImageUrl: cand.url
                                  })
                                }
                                className={`relative aspect-square rounded-lg overflow-hidden border-2 transition-all cursor-pointer bg-slate-100 ${
                                  isChosen
                                    ? 'border-blue-600 ring-2 ring-blue-500/30'
                                    : usage.inUse
                                      ? 'border-amber-400'
                                      : 'border-slate-200 hover:border-blue-400'
                                }`}
                                title={
                                  usage.inUse
                                    ? `Already in use on Trade Heaven (${usage.tag}) — click to preview`
                                    : 'Unique photo (not in use on Trade Heaven) — click to preview, double-click to save'
                                }
                              >
                                <SafeImage
                                  src={cand.thumbnailUrl || cand.url}
                                  alt={cand.title || selectedRecord.title}
                                  isThumbnail={true}
                                  disableLiveUpload={true}
                                  className="w-full h-full object-cover"
                                />
                                <span
                                  className={`absolute bottom-1 left-1 px-1 py-0.5 rounded text-[8px] font-black uppercase tracking-tight shadow-xs ${
                                    usage.inUse
                                      ? 'bg-amber-500 text-slate-950'
                                      : 'bg-emerald-600/95 text-white'
                                  }`}
                                >
                                  {usage.inUse ? 'IN USE · TH' : 'UNIQUE'}
                                </span>
                                {isChosen && (
                                  <span className="absolute top-1 right-1 w-4 h-4 rounded bg-blue-600 text-white flex items-center justify-center">
                                    <Check className="w-3 h-3" />
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                        {hasUnsavedStagedChange && stagedPreviewUrl && (
                          <button
                            type="button"
                            disabled={selectedIsFixing}
                            onClick={() =>
                              void handleFixSingleRecord(selectedRecord, {
                                customImageUrl: stagedPreviewUrl
                              })
                            }
                            className="w-full py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center justify-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>{selectedIsFixing ? 'Saving Photo...' : 'Apply & Save Selected Photo'}</span>
                          </button>
                        )}
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-500">
                        Click <strong>Find Photos</strong> to browse verified alternatives, or click <strong>Manual Upload</strong> above to upload from your device.
                      </p>
                    )}
                  </div>

                  {/* CUSTOM IMAGE URL DIRECT APPLY */}
                  <div className="bg-white border border-slate-200 rounded-xl p-3 space-y-2">
                    <label
                      htmlFor="direct-custom-image-url"
                      className="text-[11px] font-bold text-slate-700 flex items-center gap-1.5"
                    >
                      <Link2 className="w-3.5 h-3.5 text-slate-500" />
                      <span>Direct Image URL (Updates Live Preview)</span>
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        id="direct-custom-image-url"
                        type="text"
                        value={customUrlInput}
                        onChange={e => {
                          const val = e.target.value;
                          setCustomUrlInput(val);
                          if (val.trim()) {
                            setStagedPreviewUrl(val.trim());
                          }
                        }}
                        placeholder="https://... or /assets/uploads/..."
                        className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-300 text-xs font-mono text-slate-800 focus:outline-hidden focus:border-blue-500"
                      />
                      <button
                        type="button"
                        disabled={selectedIsFixing || !customUrlInput.trim()}
                        onClick={() =>
                          void handleFixSingleRecord(selectedRecord, {
                            customImageUrl: customUrlInput.trim()
                          })
                        }
                        className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer disabled:opacity-40 shrink-0"
                      >
                        Save URL
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center space-y-2 p-6">
                  <Eye className="w-8 h-8 text-slate-300" />
                  <div className="text-xs font-bold text-slate-700">Select Any Item on the Left</div>
                  <p className="text-[11px] text-slate-500 max-w-xs">
                    Click any flagged or catalog item to inspect its original image, auto-fix it, or manually upload your own replacement photo.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* LIVE BEFORE / AFTER IMAGE INSPECTOR & PHOTO FIX STUDIO MODAL (Triggered by Inspect / Viewing button) */}
      {isInspectorModalOpen && selectedRecord && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Inspect ${selectedRecord.title}`}
          data-testid="catalog-image-inspector-modal"
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setIsInspectorModalOpen(false)}
        >
          <div
            className="bg-white border border-slate-200 rounded-2xl shadow-2xl w-full max-w-4xl overflow-hidden my-auto"
            onClick={e => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-5 py-4 bg-slate-900 text-white flex items-start justify-between gap-4">
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-blue-600 text-white font-mono text-[11px] font-bold">
                    {selectedRecord.record_type} • {selectedRecord.record_id}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                      selectedRecord.issue_type === 'DUPLICATE'
                        ? 'bg-amber-400 text-slate-950'
                        : selectedRecord.issue_type === 'HEALTHY'
                        ? 'bg-emerald-400 text-slate-950'
                        : 'bg-rose-500 text-white'
                    }`}
                  >
                    {selectedRecord.issue_type}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                      selectedRecord.status === 'FIXED'
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-white/15 text-white'
                    }`}
                  >
                    {hasUnsavedStagedChange
                      ? 'PREVIEWING CHANGE'
                      : selectedRecord.status === 'FIXED'
                      ? 'APPLIED & SAVED'
                      : selectedRecord.status}
                  </span>
                </div>
                <h3 className="text-base sm:text-lg font-black text-white truncate">
                  {selectedRecord.title}
                </h3>
                <p className="text-xs text-slate-300">
                  <span className="font-semibold text-white">{selectedRecord.category}</span> — {selectedRecord.issue_reason}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setIsInspectorModalOpen(false)}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer shrink-0"
                aria-label="Close Inspector"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 sm:p-6 space-y-5 max-h-[80vh] overflow-y-auto">
              {/* Side-by-Side Before & After Comparison */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs font-extrabold uppercase tracking-wider text-slate-600">
                    <span>Before (Original Image)</span>
                    <span className="text-[10px] font-mono text-slate-500">Original Record</span>
                  </div>
                  <div className="aspect-[4/3] rounded-lg border border-slate-200 bg-white overflow-hidden flex items-center justify-center">
                    {selectedRecord.old_image_url && selectedRecord.old_image_url !== '(empty)' ? (
                      <SafeImage
                        src={selectedRecord.old_image_url}
                        alt={`Before ${selectedRecord.title}`}
                        disableLiveUpload={true}
                        className="w-full h-full object-contain bg-slate-100"
                      />
                    ) : (
                      <span className="text-xs font-bold text-slate-400">No Original Image</span>
                    )}
                  </div>
                  <div className="text-[11px] font-mono text-slate-600 truncate" title={selectedRecord.old_image_url}>
                    {selectedRecord.old_image_url || '(empty)'}
                  </div>
                </div>

                <div
                  className={`rounded-xl p-3 space-y-2 border-2 ${
                    effectivePreviewAfterUrl
                      ? hasUnsavedStagedChange
                        ? 'bg-blue-50/60 border-blue-500'
                        : 'bg-emerald-50/60 border-emerald-500'
                      : 'bg-slate-50 border-dashed border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-extrabold uppercase tracking-wider">
                    <span className={effectivePreviewAfterUrl ? 'text-emerald-900' : 'text-slate-600'}>
                      {hasUnsavedStagedChange ? 'After (Staged Preview)' : 'After (Updated / Active)'}
                    </span>
                    {effectivePreviewAfterUrl && (
                      <span className="px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-bold">
                        {hasUnsavedStagedChange ? 'Click Apply to Save' : 'Live'}
                      </span>
                    )}
                  </div>
                  <div className="aspect-[4/3] rounded-lg border border-slate-200 bg-white overflow-hidden flex items-center justify-center">
                    {effectivePreviewAfterUrl ? (
                      <SafeImage
                        src={withDisplayCacheBust(effectivePreviewAfterUrl, selectedRecord.updatedAt)}
                        alt={`After ${selectedRecord.title}`}
                        disableLiveUpload={true}
                        className="w-full h-full object-contain bg-slate-100"
                      />
                    ) : (
                      <span className="text-xs font-semibold text-slate-500 text-center px-4">
                        Click Auto-Fix Unique Photo, Manual Upload, or choose one of the verified alternatives below.
                      </span>
                    )}
                  </div>
                  <div
                    className="text-[11px] font-mono text-slate-700 truncate"
                    title={effectivePreviewAfterUrl || '(pending selection)'}
                  >
                    {effectivePreviewAfterUrl || '(pending selection)'}
                  </div>
                </div>
              </div>

              {/* Action Toolbar inside Inspector Modal */}
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={selectedIsFixing || selectedIsUploading}
                  onClick={() => void handleFixSingleRecord(selectedRecord)}
                  className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50"
                >
                  {selectedIsFixing ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Auto-Fixing Photo...</span>
                    </>
                  ) : (
                    <>
                      <Wand2 className="w-4 h-4" />
                      <span>Auto-Fix Unique Photo</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={selectedIsUploading || selectedIsFixing}
                  onClick={() => triggerDirectRowUpload(selectedRecord)}
                  className="px-4 py-2.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-slate-900 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {selectedIsUploading ? (
                    <RefreshCw className="w-4 h-4 animate-spin text-blue-600" />
                  ) : (
                    <Upload className="w-4 h-4 text-blue-600" />
                  )}
                  <span>{selectedIsUploading ? 'Uploading...' : 'Manual Upload from Device'}</span>
                </button>

                {(effectivePreviewAfterUrl ||
                  (selectedRecord.old_image_url && selectedRecord.old_image_url !== '(empty)')) && (
                  <button
                    type="button"
                    disabled={selectedIsUploading || selectedIsFixing}
                    onClick={() =>
                      setCroppingRowTarget({
                        row: selectedRecord,
                        imageSrc:
                          effectivePreviewAfterUrl ||
                          (selectedRecord.old_image_url !== '(empty)' ? selectedRecord.old_image_url : '')
                      })
                    }
                    className="px-4 py-2.5 rounded-xl bg-white border border-indigo-300 hover:bg-indigo-50 text-indigo-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Crop className="w-4 h-4 text-indigo-600" />
                    <span>Crop &amp; Frame Image</span>
                  </button>
                )}

                {hasUnsavedStagedChange && stagedPreviewUrl && (
                  <button
                    type="button"
                    disabled={selectedIsFixing}
                    onClick={() =>
                      void handleFixSingleRecord(selectedRecord, {
                        customImageUrl: stagedPreviewUrl
                      })
                    }
                    className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50"
                  >
                    <Check className="w-4 h-4" />
                    <span>{selectedIsFixing ? 'Saving...' : 'Apply Previewed Photo'}</span>
                  </button>
                )}

                {selectedRecord.status === 'FIXED' &&
                  selectedRecord.old_image_url &&
                  selectedRecord.old_image_url !== '(empty)' && (
                    <button
                      type="button"
                      disabled={selectedIsFixing || selectedIsUploading}
                      onClick={() =>
                        void handleFixSingleRecord(selectedRecord, {
                          customImageUrl: selectedRecord.old_image_url,
                          revert: true
                        })
                      }
                      className="px-3.5 py-2.5 rounded-xl bg-white border border-rose-200 hover:bg-rose-50 text-rose-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>Revert to Original</span>
                    </button>
                  )}
              </div>

              {/* Verified Alternatives Grid inside Modal */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-black text-slate-900">
                      Verified Product Photo Alternatives
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Click any candidate below to preview it in the After box, then click Apply Previewed Photo.
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={loadingCandidatesFor === selectedRecord.record_id}
                    onClick={() => void handleLoadVisualCandidates(selectedRecord, true, candidateSearchQuery)}
                    className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${
                        loadingCandidatesFor === selectedRecord.record_id ? 'animate-spin text-blue-600' : ''
                      }`}
                    />
                    <span>
                      {loadingCandidatesFor === selectedRecord.record_id
                        ? 'Searching Photos...'
                        : 'Shuffle New Alternatives'}
                    </span>
                  </button>
                </div>

                {/* Inline Custom Product Photo Search Bar */}
                <form
                  className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
                  onSubmit={e => {
                    e.preventDefault();
                    void handleLoadVisualCandidates(selectedRecord, true, candidateSearchQuery);
                  }}
                >
                  <div className="relative flex-1 min-w-0">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={candidateSearchQuery}
                      onChange={e => setCandidateSearchQuery(e.target.value)}
                      placeholder="Search exact product photo keywords (e.g. Sunflower Seeds)..."
                      className="w-full pl-8 pr-3 py-2 rounded-lg bg-white border border-slate-300 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-hidden focus:border-blue-500"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loadingCandidatesFor === selectedRecord.record_id || !candidateSearchQuery.trim()}
                    className="px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    <Search className="w-3.5 h-3.5" />
                    <span>Search Photos</span>
                  </button>
                </form>

                {candidateError && (
                  <div className="text-xs text-amber-700 font-medium">{candidateError}</div>
                )}

                {selectedCandidates.length > 0 ? (
                  <div className="space-y-3">
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                      {selectedCandidates.slice(0, 12).map((cand, i) => {
                        const isChosen = stagedPreviewUrl === cand.url;
                        const usage = getTradeHeavenImageUsageInfo(cand.url, selectedRecord.record_id);
                        return (
                          <button
                            key={`modal-cand-${cand.url}-${i}`}
                            type="button"
                            onClick={() => {
                              setStagedPreviewUrl(cand.url);
                              setCustomUrlInput(cand.url);
                            }}
                            onDoubleClick={() =>
                              void handleFixSingleRecord(selectedRecord, {
                                customImageUrl: cand.url
                              })
                            }
                            className={`relative aspect-square rounded-lg overflow-hidden border-2 transition-all cursor-pointer bg-white ${
                              isChosen
                                ? 'border-blue-600 ring-2 ring-blue-500/30'
                                : usage.inUse
                                  ? 'border-amber-400'
                                  : 'border-slate-200 hover:border-blue-400'
                            }`}
                            title={
                              usage.inUse
                                ? `Already in use on Trade Heaven (${usage.tag}) — click to preview`
                                : 'Unique photo (not in use on Trade Heaven) — click to preview, double-click to save'
                            }
                          >
                            <SafeImage
                              src={cand.thumbnailUrl || cand.url}
                              alt={cand.title || selectedRecord.title}
                              isThumbnail={true}
                              disableLiveUpload={true}
                              className="w-full h-full object-cover"
                            />
                            <span
                              className={`absolute bottom-1 left-1 px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-tight shadow-xs ${
                                usage.inUse
                                  ? 'bg-amber-500 text-slate-950'
                                  : 'bg-emerald-600/95 text-white'
                              }`}
                            >
                              {usage.inUse ? 'IN USE · TH' : 'UNIQUE'}
                            </span>
                            {isChosen && (
                              <span className="absolute top-1 right-1 w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center shadow-xs">
                                <Check className="w-3 h-3" />
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                    {hasUnsavedStagedChange && stagedPreviewUrl && (
                      <div className="flex items-center justify-end pt-1">
                        <button
                          type="button"
                          disabled={selectedIsFixing}
                          onClick={() =>
                            void handleFixSingleRecord(selectedRecord, {
                              customImageUrl: stagedPreviewUrl
                            })
                          }
                          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50"
                        >
                          <Check className="w-4 h-4" />
                          <span>{selectedIsFixing ? 'Saving Photo...' : 'Apply & Save Selected Photo'}</span>
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-xs text-slate-500 py-2">
                    {loadingCandidatesFor === selectedRecord.record_id
                      ? 'Loading verified product photo candidates...'
                      : 'Click "Shuffle New Alternatives" to fetch photo options, or use "Manual Upload from Device".'}
                  </div>
                )}
              </div>

              {/* Direct Image URL Input inside Modal */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2">
                <label
                  htmlFor="modal-direct-custom-image-url"
                  className="text-xs font-bold text-slate-800 flex items-center gap-1.5"
                >
                  <Link2 className="w-3.5 h-3.5 text-slate-500" />
                  <span>Paste or Edit Direct Image URL</span>
                </label>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <input
                    id="modal-direct-custom-image-url"
                    type="text"
                    value={customUrlInput}
                    onChange={e => {
                      const val = e.target.value;
                      setCustomUrlInput(val);
                      if (val.trim()) {
                        setStagedPreviewUrl(val.trim());
                      }
                    }}
                    placeholder="https://... or /assets/uploads/..."
                    className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs font-mono text-slate-800 focus:outline-hidden focus:border-blue-500"
                  />
                  <button
                    type="button"
                    disabled={selectedIsFixing || !customUrlInput.trim()}
                    onClick={() =>
                      void handleFixSingleRecord(selectedRecord, {
                        customImageUrl: customUrlInput.trim()
                      })
                    }
                    className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer disabled:opacity-40 shrink-0"
                  >
                    Save &amp; Apply URL
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CLIENT-SIDE IMAGE CROPPING & FRAMING STUDIO OVERLAY */}
      {croppingRowTarget && (
        <ImageEditingOverlay
          imageSrc={croppingRowTarget.imageSrc}
          imageName={croppingRowTarget.row.title}
          onClose={() => setCroppingRowTarget(null)}
          onSave={editedDataUrl => {
            void handleSaveCroppedRowImage(croppingRowTarget.row, editedDataUrl);
          }}
        />
      )}
    </section>
  );
};
