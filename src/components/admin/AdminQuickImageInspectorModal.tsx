import React, { useState, useEffect, useCallback, useRef, useMemo, useDeferredValue } from 'react';
import {
  X,
  Wand2,
  Upload,
  Crop,
  RotateCcw,
  Search,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Check,
  Image as ImageIcon,
  ExternalLink,
  Link2,
  MapPin,
  Trash2,
  FolderOpen,
  Pencil,
  Copy,
  Globe
} from 'lucide-react';
import { copyTextToClipboard } from '../../utils/customLinks';
import {
  toCanonicalTradeHeavenAssetUrl,
  buildTradeHeavenEntityUrl,
  buildTradeHeavenSeoIntro
} from '../../utils/tradeHeavenUrl';
import { Product } from '../../types';
import {
  fetchVisualProductImages,
  extractProductHeadingSearchQueries,
  isSyntheticSpecCardOrPlaceholder,
  validateRealImageUrlLoads,
  markBrokenExternalImageUrl,
  buildInstantLocalSearchCandidates,
  getTradeHeavenImageUsageInfo,
  recordExternalImageUsedOnTradeHeaven,
  VisualProductImageCandidate,
  TradeHeavenImageUsageInfo
} from '../../services/visualProductImageService';
import { productImageManagerService } from '../../services/productImageManagerService';
import { MOCK_PRODUCTS } from '../../data/mockData';
import {
  replaceSiteImage,
  autoFixSiteImages,
  deleteSiteImageFile,
  ImageAutoPatchSourceMode
} from '../../services/siteImageControlService';
import { SafeImage } from '../common/SafeImage';
import { ImageEditingOverlay } from './ImageEditingOverlay';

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

function humanizeUploadFilename(rawUrl: string): string {
  const clean = String(rawUrl || '').trim().split('?')[0].split('#')[0];
  const base = clean.split('/').pop() || '';
  if (!base) return '';
  const stripped = base
    .replace(/\.[^.]+$/, '')
    .replace(/^(?:cat|auto|trade-heaven|rfq|prod|hero|site)-/i, '')
    .replace(/-[0-9a-f]{10,12}(?:-\d+)?$/i, '')
    .replace(/-\d{10,14}$/, '')
    .replace(/[-_]+/g, ' ')
    .trim();
  if (!stripped || stripped.length < 3) return '';
  return stripped.replace(/\b[a-z]/g, ch => ch.toUpperCase());
}

function normalizeSlugForMatch(text: string): string {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

interface AdminQuickImageInspectorModalProps {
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

export const AdminQuickImageInspectorModal: React.FC<AdminQuickImageInspectorModalProps> = ({
  product: initialProduct,
  currentImageUrl: initialCurrentImageUrl,
  targetType: initialTargetType = 'PRODUCT',
  fieldPath: initialFieldPath,
  siteLocationLabel: initialSiteLocationLabel,
  liveHref: initialLiveHref,
  status,
  statusDetail,
  duplicatePeers,
  allSiteItems,
  onSwitchToEditItem,
  skippedReason,
  onCheckLiveOnSite,
  onImageDeleted,
  onClose,
  onImageUpdated
}) => {
  const [internalTargetOverride, setInternalTargetOverride] = useState<ResolvedUsageOwner | null>(null);
  const product = useMemo<Product>(() => {
    if (!internalTargetOverride) return initialProduct;
    return {
      ...initialProduct,
      id: internalTargetOverride.id,
      title: internalTargetOverride.title,
      category: internalTargetOverride.category || initialProduct.category,
      images: internalTargetOverride.currentUrl ? [internalTargetOverride.currentUrl] : []
    };
  }, [initialProduct, internalTargetOverride]);
  const currentImageUrl = internalTargetOverride ? internalTargetOverride.currentUrl : initialCurrentImageUrl;
  const targetType = (internalTargetOverride?.type as any) || initialTargetType;
  const fieldPath = internalTargetOverride ? undefined : initialFieldPath;
  const siteLocationLabel = internalTargetOverride ? internalTargetOverride.siteLocationLabel : initialSiteLocationLabel;
  const liveHref = internalTargetOverride ? internalTargetOverride.liveHref : initialLiveHref;

  const [originalUrl] = useState<string>(currentImageUrl);
  const [liveUrl, setLiveUrl] = useState<string>(currentImageUrl);
  const [liveImgBroken, setLiveImgBroken] = useState<boolean>(false);
  const [liveVersion, setLiveVersion] = useState<number>(() => Date.now());
  const [previousUrl, setPreviousUrl] = useState<string>(currentImageUrl);
  const [oldFileDeletedPermanently, setOldFileDeletedPermanently] = useState<boolean>(false);
  const [manualUrlInput, setManualUrlInput] = useState<string>('');
  const [showUrlBar, setShowUrlBar] = useState<boolean>(false);
  const [confirmDelete, setConfirmDelete] = useState<boolean>(false);
  const [pickerTab, setPickerTab] = useState<'CANDIDATES' | 'ALIBABA' | 'MEDIA_LIBRARY'>('CANDIDATES');
  const [libraryFilter, setLibraryFilter] = useState<string>('');
  const [libraryVisibleCount, setLibraryVisibleCount] = useState<number>(40);
  const [searchQuery, setSearchQuery] = useState<string>(String(product.title || '').trim());
  const headingSearchQueries = React.useMemo(
    () => extractProductHeadingSearchQueries(product.title || '', product.category),
    [product.title, product.category]
  );
  const [candidates, setCandidates] = useState<VisualProductImageCandidate[]>([]);
  const [alibabaCandidates, setAlibabaCandidates] = useState<VisualProductImageCandidate[]>([]);
  const [isLoadingCandidates, setIsLoadingCandidates] = useState<boolean>(false);
  const [isLoadingAlibaba, setIsLoadingAlibaba] = useState<boolean>(false);
  const [isLoadingMoreAll, setIsLoadingMoreAll] = useState<boolean>(false);
  const [isLoadingMoreAlibaba, setIsLoadingMoreAlibaba] = useState<boolean>(false);
  const [hasMoreAll, setHasMoreAll] = useState<boolean>(true);
  const [hasMoreAlibaba, setHasMoreAlibaba] = useState<boolean>(true);
  const [isApplying, setIsApplying] = useState<boolean>(false);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [isCropping, setIsCropping] = useState<boolean>(false);
  const [hideAlreadyInUse, setHideAlreadyInUse] = useState<boolean>(false);
  const [autoFixSourceMode, setAutoFixSourceMode] = useState<ImageAutoPatchSourceMode>('alibaba_first');
  const [applyToSameTitleAndBan, setApplyToSameTitleAndBan] = useState<boolean>(targetType === 'RFQ');
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [copiedField, setCopiedField] = useState<'PREV' | 'LIVE' | 'PAGE' | 'INTRO' | null>(null);

  const canonicalPrevImageUrl = toCanonicalTradeHeavenAssetUrl(originalUrl);
  const canonicalLiveImageUrl = toCanonicalTradeHeavenAssetUrl(liveUrl);
  const resolvedCanonicalPageUrl = buildTradeHeavenEntityUrl({
    type: targetType,
    id: product.id,
    category: product.category
  });
  const resolvedSeoIntro = buildTradeHeavenSeoIntro({
    title: product.title,
    url: resolvedCanonicalPageUrl,
    category: product.category,
    typeLabel: targetType === 'RFQ' ? 'Active Buyer RFQ' : 'Wholesale Catalog Listing'
  });

  const handleCopyCanonicalText = useCallback(
    async (field: 'PREV' | 'LIVE' | 'PAGE' | 'INTRO', text: string) => {
      if (!text) return;
      const ok = await copyTextToClipboard(text);
      if (ok) {
        setCopiedField(field);
        window.setTimeout(() => {
          setCopiedField(prev => (prev === field ? null : prev));
        }, 2200);
      }
    },
    []
  );
  const autoUploadedWhenOutRef = useRef<boolean>(false);
  const shownCandidateUrlsRef = useRef<Set<string>>(new Set());
  const shownAlibabaUrlsRef = useRef<Set<string>>(new Set());
  const searchAttemptRef = useRef<number>(0);
  const alibabaPageRef = useRef<number>(0);
  const activeQueryRef = useRef<string>(String(product.title || '').trim());
  const activeSearchSeqRef = useRef<number>(0);
  const activeAlibabaSeqRef = useRef<number>(0);
  const modalScrollBodyRef = useRef<HTMLDivElement | null>(null);
  const endlessSentinelRef = useRef<HTMLDivElement | null>(null);

  const [usagePreviewTarget, setUsagePreviewTarget] = useState<{
    candidateUrl: string;
    previewThumb: string;
    usage: TradeHeavenImageUsageInfo;
    owners: ResolvedUsageOwner[];
  } | null>(null);

  useEffect(() => {
    shownCandidateUrlsRef.current.clear();
    shownAlibabaUrlsRef.current.clear();
    searchAttemptRef.current = 0;
    alibabaPageRef.current = 0;
    activeQueryRef.current = String(product.title || '').trim();
    autoUploadedWhenOutRef.current = false;
    activeSearchSeqRef.current++;
    activeAlibabaSeqRef.current++;
    setHasMoreAll(true);
    setHasMoreAlibaba(true);
    setLibraryVisibleCount(40);
    setLiveUrl(currentImageUrl);
    setPreviousUrl(currentImageUrl);
    setSearchQuery(String(product.title || '').trim());
    setUsagePreviewTarget(null);
    setStatusMessage(null);
  }, [product.id, product.title, currentImageUrl]);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const { mediaLibraryItems, localSearchPool } = React.useMemo(() => {
    const st = productImageManagerService.getState();
    const seen = new Set<string>();
    const libList: Array<{ id: string; url: string; name: string }> = [];
    const poolList: Array<{ url: string; label: string }> = [];

    for (const m of st.mediaLibrary || []) {
      const cleanU = String(m?.url || '').trim().split('?')[0];
      if (!cleanU || seen.has(cleanU) || isSyntheticSpecCardOrPlaceholder(m)) continue;
      seen.add(cleanU);
      const label = String(m.name || cleanU.split('/').pop() || '');
      libList.push({ id: m.id || cleanU, url: cleanU, name: label });
      poolList.push({ url: cleanU, label });
    }

    for (const [ovId, ov] of Object.entries(st.overrides || {})) {
      const cleanU = String(ov?.primary || '').trim().split('?')[0];
      if (!cleanU || !cleanU.startsWith('/assets/uploads/') || seen.has(cleanU)) continue;
      if (isSyntheticSpecCardOrPlaceholder(cleanU)) continue;
      seen.add(cleanU);
      const fileBase = cleanU.split('/').pop() || cleanU;
      const readable = fileBase
        .replace(/\.[^.]+$/, '')
        .replace(/^(?:cat|auto|trade-heaven)-/i, '')
        .replace(/-[0-9a-f]{10,12}$/i, '')
        .replace(/[-_]+/g, ' ')
        .trim();
      const label = readable || ovId;
      poolList.push({ url: cleanU, label: `${label} ${ovId}` });
      if (libList.length < 400) {
        libList.push({ id: ovId, url: cleanU, name: label });
      }
    }

    return { mediaLibraryItems: libList, localSearchPool: poolList };
  }, [liveVersion, product.id]);

  const { siteItemById, siteItemByUrl, siteItemByLowerTitle, siteItemsWithSlugs } = React.useMemo(() => {
    const byId = new Map<string, SiteImageUsageCatalogItem>();
    const byUrl = new Map<string, SiteImageUsageCatalogItem>();
    const byLowerTitle = new Map<string, SiteImageUsageCatalogItem>();
    const withSlugs: Array<{ slug: string; item: SiteImageUsageCatalogItem }> = [];

    const registerItem = (item: SiteImageUsageCatalogItem) => {
      if (!item?.id) return;
      const id = String(item.id).trim();
      byId.set(id, item);
      const stripped = id.replace(/^prod-db-/i, '');
      if (stripped && !byId.has(stripped)) byId.set(stripped, item);
      if (!byId.has(`prod-db-${stripped}`)) byId.set(`prod-db-${stripped}`, item);
      const cleanU = String(item.currentUrl || '').trim().split('?')[0].split('#')[0];
      if (cleanU && !byUrl.has(cleanU)) byUrl.set(cleanU, item);
      const lowTitle = String(item.title || '').trim().toLowerCase();
      if (lowTitle && !byLowerTitle.has(lowTitle)) byLowerTitle.set(lowTitle, item);
      const slug = normalizeSlugForMatch(item.title || '');
      if (slug.length >= 6) withSlugs.push({ slug, item });
    };

    for (const p of MOCK_PRODUCTS || []) {
      if (!p?.id) continue;
      const id = String(p.id);
      registerItem({
        id,
        title: String(p.title || id),
        type: 'PRODUCT',
        category: p.category,
        currentUrl: String(p.images?.[0] || ''),
        siteLocationLabel: p.category ? `Product Listing → ${p.category}` : 'Product Catalog',
        liveHref: `/?view=PRODUCT_DETAIL&id=${encodeURIComponent(id)}`
      });
    }
    for (const item of allSiteItems || []) {
      registerItem(item);
    }
    return {
      siteItemById: byId,
      siteItemByUrl: byUrl,
      siteItemByLowerTitle: byLowerTitle,
      siteItemsWithSlugs: withSlugs
    };
  }, [allSiteItems]);

  const resolveCatalogItemForOverride = useCallback(
    (rawOwnerId: string, rawUrl?: string): SiteImageUsageCatalogItem | undefined => {
      const id = String(rawOwnerId || '').trim();
      if (!id) return undefined;
      const direct =
        siteItemById.get(id) ||
        siteItemByLowerTitle.get(id.toLowerCase());
      if (direct) return direct;
      const cleanU = String(rawUrl || '').trim().split('?')[0].split('#')[0];
      if (cleanU && siteItemByUrl.has(cleanU)) {
        return siteItemByUrl.get(cleanU);
      }
      if (cleanU) {
        const humanFromUrl = humanizeUploadFilename(cleanU);
        const urlSlug = normalizeSlugForMatch(humanFromUrl);
        if (urlSlug.length >= 12) {
          const hit = siteItemsWithSlugs.find(
            entry => entry.slug.startsWith(urlSlug) || urlSlug.startsWith(entry.slug.slice(0, 24))
          );
          if (hit) return hit.item;
        }
      }
      return undefined;
    },
    [siteItemById, siteItemByLowerTitle, siteItemByUrl, siteItemsWithSlugs]
  );

  // Build active Trade Heaven image usage map across all site items, overrides & catalog products (excluding current product.id)
  const tradeHeavenUsageMap = React.useMemo(() => {
    const map = new Map<string, Array<{ id: string; title: string }>>();
    const st = productImageManagerService.getState();

    const registerUrl = (rawUrl: string | undefined, ownerId: string, ownerTitle?: string) => {
      const clean = String(rawUrl || '').trim().split('?')[0].split('#')[0];
      if (!clean || ownerId === product.id) return;
      const matchedCatalog = resolveCatalogItemForOverride(ownerId, clean);
      const effectiveId = matchedCatalog?.id || ownerId;
      if (effectiveId === product.id) return;
      const resolvedTitle =
        matchedCatalog?.title ||
        (ownerTitle && ownerTitle !== ownerId ? ownerTitle : '') ||
        humanizeUploadFilename(clean) ||
        ownerId;
      const list = map.get(clean) || [];
      if (!list.some(x => x.id === effectiveId)) {
        list.push({ id: effectiveId, title: resolvedTitle });
        map.set(clean, list);
      }
    };

    for (const item of allSiteItems || []) {
      if (!item?.id || item.id === product.id) continue;
      registerUrl(item.currentUrl, item.id, item.title);
    }
    for (const [ovId, ov] of Object.entries(st.overrides || {})) {
      if (!ov || ovId === product.id) continue;
      const matched = resolveCatalogItemForOverride(ovId, ov.primary);
      const label = matched?.title || humanizeUploadFilename(ov.primary || '') || ovId;
      registerUrl(ov.primary, matched?.id || ovId, label);
      if ((ov as any).masterUrl) {
        registerUrl((ov as any).masterUrl, matched?.id || ovId, label);
      }
      if (Array.isArray(ov.gallery)) {
        for (const g of ov.gallery) registerUrl(g, matched?.id || ovId, label);
      }
      if ((ov as any).sourceUrl) {
        registerUrl((ov as any).sourceUrl, matched?.id || ovId, label);
      }
      if (Array.isArray((ov as any).replacedOldUrls)) {
        for (const oldU of (ov as any).replacedOldUrls) {
          registerUrl(oldU, matched?.id || ovId, label);
        }
      }
    }
    for (const p of MOCK_PRODUCTS || []) {
      if (!p?.id || p.id === product.id) continue;
      const ov = st.overrides?.[p.id];
      const activeUrl = ov?.primary || p.images?.[0];
      registerUrl(activeUrl, p.id, p.title);
    }
    return map;
  }, [liveVersion, product.id, allSiteItems, resolveCatalogItemForOverride]);

  const checkCandidateUsage = useCallback(
    (candidateUrl: string) => {
      return getTradeHeavenImageUsageInfo(candidateUrl, product.id, tradeHeavenUsageMap);
    },
    [product.id, tradeHeavenUsageMap]
  );

  const handleInspectAndCorrectOwner = useCallback(
    (owner: ResolvedUsageOwner) => {
      setUsagePreviewTarget(null);
      if (onSwitchToEditItem) {
        onSwitchToEditItem(owner.id, owner);
      } else {
        setInternalTargetOverride(owner);
      }
    },
    [onSwitchToEditItem]
  );

  const openUsageInspector = useCallback(
    (candidateUrl: string, previewThumb: string, usage: TradeHeavenImageUsageInfo) => {
      const st = productImageManagerService.getState();
      const cleanCand = String(candidateUrl || '').trim().split('?')[0].split('#')[0];
      const cleanLocal = String(usage.matchedLocalUrl || '').trim().split('?')[0].split('#')[0];

      const rawOwnerIds = usage.ownerIds.filter(id => id && id !== 'catalog-active' && id !== product.id);
      const ownerIdSet = new Set<string>(rawOwnerIds);

      // Secondary recovery scan if only generic 'catalog-active' was returned
      if (ownerIdSet.size === 0) {
        const needleUrls = new Set<string>([cleanCand, cleanLocal].filter(Boolean));
        const extractHash = (u: string) => {
          const m = u.match(/[-_]([0-9a-f]{10,12})\.(?:webp|jpe?g|png|avif)$/i);
          return m ? m[1].toLowerCase() : '';
        };
        const needleHashes = new Set<string>(Array.from(needleUrls).map(extractHash).filter(Boolean));
        for (const [ovId, ov] of Object.entries(st.overrides || {})) {
          if (!ov || ovId === product.id) continue;
          const urlsToCheck = [
            ov.primary,
            (ov as any).masterUrl,
            ...(Array.isArray(ov.gallery) ? ov.gallery : []),
            (ov as any).sourceUrl,
            ...(Array.isArray((ov as any).replacedOldUrls) ? (ov as any).replacedOldUrls : [])
          ]
            .map(u => String(u || '').trim().split('?')[0].split('#')[0])
            .filter(Boolean);
          const matched = urlsToCheck.some(
            u => needleUrls.has(u) || (needleHashes.size > 0 && needleHashes.has(extractHash(u)))
          );
          if (matched) ownerIdSet.add(ovId);
        }
        for (const item of allSiteItems || []) {
          if (!item?.id || item.id === product.id) continue;
          const cleanItemUrl = String(item.currentUrl || '').trim().split('?')[0].split('#')[0];
          if (
            needleUrls.has(cleanItemUrl) ||
            (needleHashes.size > 0 && needleHashes.has(extractHash(cleanItemUrl)))
          ) {
            ownerIdSet.add(item.id);
          }
        }
      }

      const seenResolvedIds = new Set<string>();
      const owners: ResolvedUsageOwner[] = [];

      for (const rawOwnerId of Array.from(ownerIdSet)) {
        const ov = st.overrides?.[rawOwnerId];
        const matchedItem = resolveCatalogItemForOverride(
          rawOwnerId,
          ov?.primary || cleanLocal || candidateUrl
        );
        const effectiveId = matchedItem?.id || rawOwnerId;
        if (effectiveId === product.id || seenResolvedIds.has(effectiveId)) continue;
        seenResolvedIds.add(effectiveId);

        const idx = usage.ownerIds.indexOf(rawOwnerId);
        const rawUsageTitle = idx >= 0 && usage.ownerTitles[idx] ? usage.ownerTitles[idx] : '';
        const resolvedUrl = String(
          matchedItem?.currentUrl || ov?.primary || cleanLocal || candidateUrl
        ).trim();
        const readableTitle =
          matchedItem?.title ||
          (rawUsageTitle && rawUsageTitle !== rawOwnerId && rawUsageTitle !== 'Trade Heaven Active Catalog'
            ? rawUsageTitle
            : '') ||
          humanizeUploadFilename(resolvedUrl) ||
          rawOwnerId;

        const inferredType =
          matchedItem?.type ||
          (effectiveId.startsWith('rfq-')
            ? 'RFQ'
            : effectiveId.startsWith('cat-')
              ? 'CATEGORY'
              : effectiveId.startsWith('hero-')
                ? 'HERO_SLIDE'
                : effectiveId.startsWith('site-')
                  ? 'SITE_ASSET'
                  : 'PRODUCT');
        const defaultHref =
          inferredType === 'RFQ'
            ? `/?view=BUY_LEADS&rfq=${encodeURIComponent(effectiveId)}`
            : inferredType === 'CATEGORY' || inferredType === 'HERO_SLIDE' || inferredType === 'SITE_ASSET'
              ? '/?view=HOMEPAGE'
              : `/?view=PRODUCT_DIRECTORY&product=${encodeURIComponent(effectiveId)}`;

        owners.push({
          id: effectiveId,
          title: readableTitle,
          type: inferredType,
          category: matchedItem?.category || 'Trade Heaven Catalog',
          siteLocationLabel:
            matchedItem?.siteLocationLabel ||
            (inferredType === 'RFQ'
              ? 'Buy Leads / Recent RFQs'
              : inferredType === 'CATEGORY'
                ? 'Homepage Category Card'
                : inferredType === 'HERO_SLIDE'
                  ? 'Homepage Hero Slider'
                  : 'Trade Heaven Product Catalog'),
          liveHref: matchedItem?.liveHref || defaultHref,
          currentUrl: resolvedUrl,
          canJumpEdit: true
        });
      }

      if (owners.length === 0) {
        const targetUrl = String(cleanLocal || candidateUrl).trim();
        const matchedBySlug = resolveCatalogItemForOverride('catalog-active', targetUrl);
        const fallbackId = matchedBySlug?.id || `media-${(targetUrl.split('/').pop() || 'photo').replace(/[^a-z0-9-_]/gi, '').slice(0, 36)}`;
        const fallbackTitle =
          matchedBySlug?.title ||
          humanizeUploadFilename(targetUrl) ||
          'Trade Heaven Catalog Image';
        owners.push({
          id: fallbackId,
          title: fallbackTitle,
          type: matchedBySlug?.type || 'PRODUCT',
          category: matchedBySlug?.category || 'Trade Heaven Catalog',
          siteLocationLabel: matchedBySlug?.siteLocationLabel || 'Trade Heaven Active Media & Catalog',
          liveHref: matchedBySlug?.liveHref || `/?view=PRODUCT_DIRECTORY&product=${encodeURIComponent(fallbackId)}`,
          currentUrl: matchedBySlug?.currentUrl || targetUrl,
          canJumpEdit: true
        });
      }

      setUsagePreviewTarget({
        candidateUrl,
        previewThumb,
        usage,
        owners
      });
    },
    [allSiteItems, product.id, resolveCatalogItemForOverride]
  );

  const deferredLibraryFilter = useDeferredValue(libraryFilter);

  const filteredLibraryItems = useMemo(() => {
    const q = deferredLibraryFilter.trim().toLowerCase();
    const base = q
      ? mediaLibraryItems.filter(m =>
          `${m.name || ''} ${m.url || ''}`.toLowerCase().includes(q)
        )
      : mediaLibraryItems;
    if (!hideAlreadyInUse) return base;
    return base.filter(m => !checkCandidateUsage(m.url).inUse);
  }, [mediaLibraryItems, deferredLibraryFilter, hideAlreadyInUse, checkCandidateUsage]);

  const sortedAlibabaEntries = useMemo<Array<{ cand: VisualProductImageCandidate; usage: TradeHeavenImageUsageInfo }>>(() => {
    const mapped = alibabaCandidates.map(cand => ({
      cand,
      usage: checkCandidateUsage(cand.url)
    }));
    const filtered = hideAlreadyInUse ? mapped.filter(x => !x.usage.inUse) : mapped;
    filtered.sort((a, b) => Number(a.usage.inUse) - Number(b.usage.inUse));
    return filtered;
  }, [alibabaCandidates, hideAlreadyInUse, checkCandidateUsage]);

  const sortedCandidateEntries = useMemo<Array<{ cand: VisualProductImageCandidate; usage: TradeHeavenImageUsageInfo }>>(() => {
    const mapped = candidates.map(cand => ({
      cand,
      usage: checkCandidateUsage(cand.url)
    }));
    const filtered = hideAlreadyInUse ? mapped.filter(x => !x.usage.inUse) : mapped;
    filtered.sort((a, b) => Number(a.usage.inUse) - Number(b.usage.inUse));
    return filtered;
  }, [candidates, hideAlreadyInUse, checkCandidateUsage]);

  const syncAfterUpdate = useCallback(
    async (
      newUrl: string,
      prevUrl: string,
      updatedAt?: string,
      imageUpdatedAt?: number,
      replacedOldUrls?: string[],
      deletedOldUrls?: string[],
      action?: 'UPLOAD' | 'AUTO_FIX' | 'URL'
    ) => {
      const activityMs = imageUpdatedAt || Date.now();
      if (Array.isArray(deletedOldUrls) && deletedOldUrls.length > 0) {
        setOldFileDeletedPermanently(true);
      }
      setPreviousUrl(prevUrl);
      setLiveUrl(newUrl);
      setLiveImgBroken(false);
      setLiveVersion(Date.now());
      productImageManagerService.recordProductActivityTimestamp(product.id, activityMs, false);
      productImageManagerService.applyServerOverrideSnapshot([
        {
          id: product.id,
          url: newUrl,
          updatedAt: updatedAt || new Date(activityMs).toISOString(),
          updatedBy: 'admin-manual',
          locked: true,
          serverVerified: true,
          replacedOldUrls,
          deletedOldUrls
        }
      ]);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('tradeheaven_product_images_updated'));
      }
      onImageUpdated(product.id, newUrl, activityMs, {
        deletedOldUrls,
        replacedOldUrls,
        updatedAt,
        action
      });
    },
    [product.id, onImageUpdated]
  );

  const isAlibabaCandidate = useCallback((cand: VisualProductImageCandidate): boolean => {
    const dom = String(cand?.sourceDomain || '').toLowerCase();
    const u = String(cand?.url || '').toLowerCase();
    const sp = String(cand?.sourcePageUrl || '').toLowerCase();
    return (
      dom.includes('alibaba') ||
      u.includes('alicdn.com') ||
      u.includes('alibaba.com') ||
      u.includes('/trade-heaven-') ||
      sp.includes('alibaba.com') ||
      sp.includes('alicdn.com') ||
      sp.includes('aliexpress.com')
    );
  }, []);

  const loadAlibabaCandidates = useCallback(
    async (
      queryText: string,
      options?: { append?: boolean; forceRefresh?: boolean; freshPage?: boolean }
    ) => {
      const q = String(queryText || activeQueryRef.current || product.title || '').trim();
      if (!q) return;
      const append = Boolean(options?.append);
      const freshPage = Boolean(options?.freshPage);
      const seq = append ? activeAlibabaSeqRef.current : ++activeAlibabaSeqRef.current;
      const cleanCurrentLive = String(liveUrl || '').split('?')[0].trim();

      const excludeList =
        append || freshPage ? Array.from(shownAlibabaUrlsRef.current).slice(-250) : [];
      if (cleanCurrentLive) excludeList.push(cleanCurrentLive);

      const instantLocalAli =
        append || freshPage
          ? []
          : buildInstantLocalSearchCandidates({
              queryText: q,
              category: product.category,
              localPool: localSearchPool,
              excludeUrls: excludeList,
              limit: 36
            })
              .filter(c => isAlibabaCandidate(c))
              .map(c => ({ ...c, sourceDomain: 'alibaba.com' }));

      if (!append) {
        if (!freshPage) {
          shownAlibabaUrlsRef.current.clear();
          alibabaPageRef.current = 0;
        }
        setHasMoreAlibaba(true);
        if (instantLocalAli.length > 0 && !freshPage) {
          setAlibabaCandidates(instantLocalAli);
        }
        setIsLoadingAlibaba(true);
      } else {
        setIsLoadingMoreAlibaba(true);
      }

      try {
        const nextPage = append || freshPage ? ++alibabaPageRef.current : 0;
        const specsText =
          product.description && product.description !== siteLocationLabel
            ? product.description
            : undefined;

        const res = await fetchVisualProductImages({
          productName: q,
          productId: product.id,
          category: product.category,
          specifications: specsText,
          count: 48,
          forceRefresh: Boolean(options?.forceRefresh || append),
          excludeUrls: excludeList,
          searchPage: nextPage,
          sourceFilter: 'alibaba'
        });

        if (seq !== activeAlibabaSeqRef.current) return;

        const rawList = Array.isArray(res?.pool) && res.pool.length > 0 ? res.pool : res?.images || [];
        const freshAli: VisualProductImageCandidate[] = [];
        for (const cand of rawList) {
          const uBase = String(cand?.url || '').split('?')[0].split('#')[0].trim();
          if (!uBase || uBase === cleanCurrentLive || isSyntheticSpecCardOrPlaceholder(cand)) continue;
          if (!isAlibabaCandidate(cand)) continue;
          if (shownAlibabaUrlsRef.current.has(uBase)) continue;
          shownAlibabaUrlsRef.current.add(uBase);
          freshAli.push({ ...cand, sourceDomain: 'alibaba.com' });
        }

        if (!append) {
          for (const loc of instantLocalAli) {
            const uBase = String(loc?.url || '').split('?')[0].split('#')[0].trim();
            if (!uBase || uBase === cleanCurrentLive || shownAlibabaUrlsRef.current.has(uBase)) continue;
            shownAlibabaUrlsRef.current.add(uBase);
            freshAli.push(loc);
          }
          setAlibabaCandidates(freshAli);
          setHasMoreAlibaba(true);
        } else {
          if (freshAli.length > 0) {
            setAlibabaCandidates(prev => [...prev, ...freshAli]);
          } else if (nextPage >= 10) {
            setHasMoreAlibaba(false);
          }
        }
      } catch {
        if (!append && seq === activeAlibabaSeqRef.current) {
          setAlibabaCandidates(instantLocalAli);
        }
      } finally {
        if (seq === activeAlibabaSeqRef.current) {
          setIsLoadingAlibaba(false);
          setIsLoadingMoreAlibaba(false);
        }
      }
    },
    [
      product.id,
      product.title,
      product.category,
      product.description,
      siteLocationLabel,
      liveUrl,
      localSearchPool,
      isAlibabaCandidate
    ]
  );

  const loadCandidates = useCallback(
    async (queryText: string, forceRefresh = false, append = false, freshPage = false) => {
      const q = String(queryText || activeQueryRef.current || product.title || '').trim();
      if (!q) return;
      const seq = append ? activeSearchSeqRef.current : ++activeSearchSeqRef.current;
      activeQueryRef.current = q;
      setSearchQuery(q);

      const cleanCurrentLive = String(liveUrl || '').split('?')[0].trim();

      if (!append) {
        if (!freshPage) {
          shownCandidateUrlsRef.current.clear();
          searchAttemptRef.current = 0;
        }
        setHasMoreAll(true);
        // Kick off dedicated Alibaba fetch in parallel so the Alibaba section populates immediately alongside All Photos!
        void loadAlibabaCandidates(q, { append: false, forceRefresh: forceRefresh || freshPage, freshPage });
      }

      const excludeList =
        append || freshPage
          ? Array.from(shownCandidateUrlsRef.current).slice(-250)
          : [];
      if (cleanCurrentLive) excludeList.push(cleanCurrentLive);

      // PHASE 1 (< 10ms): Instant in-memory search across 3,700+ local verified server images (initial page only; skipped on freshPage re-fetch)
      const instantLocal =
        append || freshPage
          ? []
          : buildInstantLocalSearchCandidates({
              queryText: q,
              category: product.category,
              localPool: localSearchPool,
              excludeUrls: excludeList,
              limit: 24
            });

      if (!append) {
        if (instantLocal.length > 0 && !freshPage) {
          setCandidates(instantLocal);
        }
        setIsLoadingCandidates(true);
      } else {
        setIsLoadingMoreAll(true);
      }

      try {
        const pageForAttempt = append || freshPage ? ++searchAttemptRef.current : 0;
        const specsText =
          product.description && product.description !== siteLocationLabel
            ? product.description
            : undefined;

        // PHASE 2: Fast parallel live Alibaba + Commercial Web + Wikimedia search
        const res = await fetchVisualProductImages({
          productName: q,
          productId: product.id,
          category: product.category,
          specifications: specsText,
          count: 48,
          forceRefresh: forceRefresh || append,
          excludeUrls: excludeList,
          searchPage: pageForAttempt,
          sourceFilter: 'all'
        });

        if (seq !== activeSearchSeqRef.current) return;

        const rawList = Array.isArray(res?.pool) && res.pool.length > 0 ? res.pool : res?.images || [];
        const newlyFoundAlibaba: VisualProductImageCandidate[] = [];
        const freshBatch: VisualProductImageCandidate[] = [];

        const pushUniqueCand = (cand: VisualProductImageCandidate) => {
          const uBase = String(cand?.url || '').split('?')[0].split('#')[0].trim();
          if (!uBase || shownCandidateUrlsRef.current.has(uBase) || uBase === cleanCurrentLive) return;
          if (isSyntheticSpecCardOrPlaceholder(cand)) return;
          shownCandidateUrlsRef.current.add(uBase);
          freshBatch.push(cand);
          if (isAlibabaCandidate(cand) && !shownAlibabaUrlsRef.current.has(uBase)) {
            shownAlibabaUrlsRef.current.add(uBase);
            newlyFoundAlibaba.push({ ...cand, sourceDomain: 'alibaba.com' });
          }
        };

        if (!append) {
          for (const c of instantLocal.slice(0, 8)) pushUniqueCand(c);
          for (const c of rawList) pushUniqueCand(c);
          for (const c of instantLocal.slice(8)) pushUniqueCand(c);
          if (freshBatch.length > 0) {
            setCandidates(freshBatch);
          }
        } else {
          for (const c of rawList) pushUniqueCand(c);
          if (freshBatch.length > 0) {
            setCandidates(prev => [...prev, ...freshBatch]);
          } else if (pageForAttempt >= 12) {
            setHasMoreAll(false);
          }
        }

        if (newlyFoundAlibaba.length > 0) {
          setAlibabaCandidates(prev => {
            const seenExisting = new Set(prev.map(x => String(x.url || '').split('?')[0]));
            const add = newlyFoundAlibaba.filter(x => !seenExisting.has(String(x.url || '').split('?')[0]));
            return add.length > 0 ? [...prev, ...add] : prev;
          });
        }
      } catch {
        if (!append && seq === activeSearchSeqRef.current && instantLocal.length === 0) {
          setCandidates([]);
        }
      } finally {
        if (seq === activeSearchSeqRef.current) {
          setIsLoadingCandidates(false);
          setIsLoadingMoreAll(false);
        }
      }
    },
    [
      product.id,
      product.title,
      product.category,
      product.description,
      siteLocationLabel,
      liveUrl,
      localSearchPool,
      loadAlibabaCandidates,
      isAlibabaCandidate
    ]
  );

  useEffect(() => {
    void loadCandidates(product.title, false, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product.id, product.title]);

  // Endless scroll observer: automatically loads the next page of photos as the user scrolls toward the bottom
  useEffect(() => {
    const sentinel = endlessSentinelRef.current;
    const scrollRoot = modalScrollBodyRef.current;
    if (!sentinel) return;

    const observer = new IntersectionObserver(
      entries => {
        const hit = entries.some(e => e.isIntersecting);
        if (!hit) return;

        if (pickerTab === 'ALIBABA') {
          if (!isLoadingAlibaba && !isLoadingMoreAlibaba && hasMoreAlibaba && alibabaCandidates.length > 0) {
            void loadAlibabaCandidates(activeQueryRef.current, { append: true, forceRefresh: true });
          }
        } else if (pickerTab === 'CANDIDATES') {
          if (!isLoadingCandidates && !isLoadingMoreAll && hasMoreAll && candidates.length > 0) {
            void loadCandidates(activeQueryRef.current, true, true);
          }
        } else if (pickerTab === 'MEDIA_LIBRARY') {
          if (libraryVisibleCount < filteredLibraryItems.length) {
            setLibraryVisibleCount(prev => Math.min(filteredLibraryItems.length, prev + 40));
          }
        }
      },
      {
        root: scrollRoot,
        rootMargin: '280px 0px'
      }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [
    pickerTab,
    isLoadingAlibaba,
    isLoadingMoreAlibaba,
    hasMoreAlibaba,
    alibabaCandidates.length,
    isLoadingCandidates,
    isLoadingMoreAll,
    hasMoreAll,
    candidates.length,
    libraryVisibleCount,
    filteredLibraryItems.length,
    loadAlibabaCandidates,
    loadCandidates
  ]);

  const replaceViaWholeSiteEndpoint = async (source: { file?: File; imageUrl?: string }) => {
    const result = await replaceSiteImage({
      targetId: product.id,
      targetType,
      fieldPath,
      title: product.title,
      category: product.category,
      oldImageUrl: liveUrl,
      file: source.file,
      imageUrl: source.imageUrl,
      applyToSameTitle: applyToSameTitleAndBan,
      banOldUrl: applyToSameTitleAndBan
    });
    if (result?.success && result?.newUrl) {
      const snapshotUpdates: Array<{
        id: string;
        url: string;
        updatedAt: string;
        updatedBy: string;
        locked: boolean;
        serverVerified: boolean;
      }> = [];
      if (result.updatedTitleRuleKey) {
        snapshotUpdates.push({
          id: result.updatedTitleRuleKey,
          url: result.newUrl,
          updatedAt: result.updatedAt,
          updatedBy: 'admin-manual',
          locked: true,
          serverVerified: true
        });
      }
      if (Array.isArray(result.updatedMatchingIds)) {
        for (const mid of result.updatedMatchingIds) {
          snapshotUpdates.push({
            id: mid,
            url: result.newUrl,
            updatedAt: result.updatedAt,
            updatedBy: 'admin-manual',
            locked: true,
            serverVerified: true
          });
        }
      }
      if (snapshotUpdates.length > 0) {
        productImageManagerService.applyServerOverrideSnapshot(snapshotUpdates);
      }
      if (Array.isArray(result.bannedOldUrls) && result.bannedOldUrls.length > 0) {
        productImageManagerService.pruneDeletedUrlsFromMemory(result.bannedOldUrls);
      }
    }
    return result;
  };

  const handleAutoFix = async (overrideMode?: ImageAutoPatchSourceMode, customSearchQuery?: string) => {
    const activeMode = overrideMode || autoFixSourceMode;
    const effectiveTitleForFix = String(customSearchQuery || searchQuery || product.title || '').trim() || product.title;
    setIsApplying(true);
    setStatusMessage(null);
    try {
      const cleanLive = String(liveUrl || '').split('?')[0];
      const specsText =
        product.description && product.description !== siteLocationLabel
          ? product.description
          : undefined;
      // 1. Try server autoFixSiteImages first (honors Alibaba First / Alibaba Only / Google Only)
      try {
        const json = await autoFixSiteImages(
          [
            {
              id: product.id,
              type: targetType,
              title: effectiveTitleForFix,
              category: product.category,
              specifications: specsText,
              currentUrl: liveUrl,
              fieldPath
            }
          ],
          { sourceMode: activeMode, forceRepatch: true }
        );
        const rowRes = Array.isArray(json?.results) ? json.results[0] : null;
        if (
          rowRes?.success &&
          rowRes?.newUrl &&
          rowRes.newUrl.split('?')[0] !== cleanLive &&
          !isSyntheticSpecCardOrPlaceholder(rowRes) &&
          !isSyntheticSpecCardOrPlaceholder(rowRes.newUrl) &&
          (await validateRealImageUrlLoads(rowRes.newUrl))
        ) {
          const deletedOldUrls: string[] = Array.isArray(rowRes.deletedOldUrls) ? rowRes.deletedOldUrls : [];
          await syncAfterUpdate(
            rowRes.newUrl,
            liveUrl,
            rowRes.updatedAt,
            rowRes.imageUpdatedAt,
            liveUrl ? [liveUrl] : undefined,
            deletedOldUrls,
            'AUTO_FIX'
          );
          const srcLabel =
            rowRes.imageSource === 'pick_photo'
              ? 'Pick Photo Auto'
              : rowRes.imageSource === 'alibaba'
                ? 'Alibaba'
                : rowRes.imageSource === 'google'
                  ? 'Google / Web'
                  : 'Verified Catalog';
          setStatusMessage({
            type: 'success',
            text: `Auto-fixed fresh from ${srcLabel} (${rowRes.newUrl})${
              deletedOldUrls.length > 0 ? ` — ${deletedOldUrls.length} old file permanently deleted from server.` : '.'
            }`
          });
          return;
        }
      } catch {
        // Proceed to sequential heading advancement fallback
      }

      // 2. Sequential Heading Advancement obeying source priority:
      // alibaba_first -> Alibaba FIRST, then Google; alibaba_only -> Alibaba ONLY; google_only -> Google ONLY
      const baseQueries =
        headingSearchQueries.length > 0 ? headingSearchQueries : [String(product.title || '').trim()];
      const orderedQueries = Array.from(
        new Set([effectiveTitleForFix, ...baseQueries].map(x => String(x || '').trim()).filter(Boolean))
      );
      const filterSequence: Array<'alibaba' | 'google'> =
        activeMode === 'alibaba_only'
          ? ['alibaba']
          : activeMode === 'google_only' || activeMode === 'pick_photo_auto'
            ? ['google']
            : ['alibaba', 'google'];

      for (const sourceFilter of filterSequence) {
        for (const queryChip of orderedQueries) {
          if (!queryChip) continue;
          setSearchQuery(queryChip);
          const searchRes = await fetchVisualProductImages({
            productName: queryChip,
            productId: product.id,
            category: product.category,
            specifications: specsText,
            count: 48,
            forceRefresh: true,
            excludeUrls: Array.from(shownCandidateUrlsRef.current).slice(-200),
            searchPage: ++searchAttemptRef.current,
            sourceFilter
          });
          const rawPool =
            Array.isArray(searchRes?.pool) && searchRes.pool.length > 0
              ? searchRes.pool
              : searchRes?.images || [];
          const validPool = rawPool.filter(
            c =>
              c?.url &&
              !isSyntheticSpecCardOrPlaceholder(c) &&
              c.url.split('?')[0] !== cleanLive
          );
          if (validPool.length > 0) {
            if (sourceFilter === 'alibaba') setAlibabaCandidates(validPool);
            else setCandidates(validPool);
          }

          for (const cand of validPool) {
            if (checkCandidateUsage(cand.url).inUse) continue;
            const loadsOk = await validateRealImageUrlLoads(cand.url);
            if (!loadsOk) continue;

            const replaced = await replaceViaWholeSiteEndpoint({ imageUrl: cand.url });
            if (
              replaced?.newUrl &&
              !isSyntheticSpecCardOrPlaceholder(replaced.newUrl) &&
              (await validateRealImageUrlLoads(replaced.newUrl))
            ) {
              const deletedOldUrls: string[] = Array.isArray(replaced.deletedOldUrls)
                ? replaced.deletedOldUrls
                : [];
              await syncAfterUpdate(
                replaced.newUrl,
                liveUrl,
                replaced.updatedAt,
                replaced.imageUpdatedAt,
                replaced.replacedOldUrls,
                deletedOldUrls,
                'AUTO_FIX'
              );
              setStatusMessage({
                type: 'success',
                text: `Auto-fixed from ${sourceFilter === 'alibaba' ? 'Alibaba' : 'Google / Web'} via "${queryChip}" (${replaced.newUrl})${
                  deletedOldUrls.length > 0
                    ? ` — ${deletedOldUrls.length} old file permanently deleted from server.`
                    : '.'
                }`
              });
              return;
            }
          }
        }
      }

      throw new Error(
        activeMode === 'alibaba_only'
          ? 'No Alibaba photo matched this item — switch source to Google Only or Alibaba First → Google to patch from Google.'
          : 'Could not auto-fetch a real loadable product photo across any heading queries.'
      );
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: err?.message || 'Could not auto-fetch a replacement photo. Try picking a candidate or uploading manually.'
      });
    } finally {
      setIsApplying(false);
    }
  };

  const handlePickCandidate = async (candidateUrl: string) => {
    setIsApplying(true);
    setStatusMessage(null);
    try {
      if (isSyntheticSpecCardOrPlaceholder(candidateUrl)) {
        throw new Error('Synthetic spec-card or placeholder images are blocked. Please select a real product photo.');
      }
      const json = await replaceViaWholeSiteEndpoint({ imageUrl: candidateUrl });
      if (/^https?:\/\//i.test(candidateUrl) && json?.newUrl) {
        recordExternalImageUsedOnTradeHeaven(candidateUrl, json.newUrl);
      }
      const deletedOldUrls: string[] = Array.isArray(json.deletedOldUrls) ? json.deletedOldUrls : [];
      await syncAfterUpdate(
        json.newUrl,
        liveUrl,
        json.updatedAt,
        json.imageUpdatedAt,
        json.replacedOldUrls,
        deletedOldUrls,
        'URL'
      );
      const titleNote = json.updatedTitleRuleKey
        ? ` — locked permanently for ALL "${product.title}" items${
            Array.isArray(json.bannedOldUrls) && json.bannedOldUrls.length > 0
              ? ` and banned ${json.bannedOldUrls.length} old URL(s) everywhere.`
              : '.'
          }`
        : deletedOldUrls.length > 0
          ? ` — ${deletedOldUrls.length} old file permanently deleted from server.`
          : ' and updated live.';
      setStatusMessage({
        type: 'success',
        text: `Saved photo (${json.newUrl})${titleNote}`
      });
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: err?.message || 'Failed to apply selected candidate image.'
      });
    } finally {
      setIsApplying(false);
    }
  };

  const handleFileUpload = async (file: File) => {
    setIsUploading(true);
    setStatusMessage(null);
    try {
      const json = await replaceViaWholeSiteEndpoint({ file });
      const deletedOldUrls: string[] = Array.isArray(json.deletedOldUrls) ? json.deletedOldUrls : [];
      await syncAfterUpdate(
        json.newUrl,
        liveUrl,
        json.updatedAt,
        json.imageUpdatedAt,
        json.replacedOldUrls,
        deletedOldUrls,
        'UPLOAD'
      );
      const titleNote = json.updatedTitleRuleKey
        ? ` — locked permanently for ALL "${product.title}" items${
            Array.isArray(json.bannedOldUrls) && json.bannedOldUrls.length > 0
              ? ` and banned ${json.bannedOldUrls.length} old URL(s) everywhere.`
              : '.'
          }`
        : deletedOldUrls.length > 0
          ? ` — ${deletedOldUrls.length} old image permanently deleted from server.`
          : ' and updated live.';
      setStatusMessage({
        type: 'success',
        text: `Uploaded & saved (${json.newUrl})${titleNote}`
      });
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: err?.message || 'Manual upload failed.'
      });
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleApplyManualUrl = async () => {
    const clean = manualUrlInput.trim();
    if (!clean) return;
    setShowUrlBar(false);
    await handlePickCandidate(clean);
  };

  const handleSaveCropped = async (editedDataUrl: string) => {
    setIsCropping(false);
    setIsUploading(true);
    setStatusMessage(null);
    try {
      const croppedFile = productImageManagerService.dataUrlToFile(
        editedDataUrl,
        `${product.id}-cropped-${Date.now()}.png`
      );
      await handleFileUpload(croppedFile);
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: err?.message || 'Failed to save cropped image.'
      });
      setIsUploading(false);
    }
  };

  const handlePermanentDelete = async () => {
    setConfirmDelete(false);
    setIsApplying(true);
    setStatusMessage(null);
    try {
      const { deletedFile } = await deleteSiteImageFile({
        url: liveUrl,
        targetId: product.id,
        targetType,
        fieldPath
      });
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('tradeheaven_product_images_updated'));
        window.dispatchEvent(new Event('tradeheaven_products_updated'));
      }
      setOldFileDeletedPermanently(deletedFile);
      setLiveUrl('');
      setLiveVersion(Date.now());
      if (onImageDeleted) onImageDeleted(product.id, deletedFile);
      setStatusMessage({
        type: 'success',
        text: deletedFile
          ? 'Image permanently deleted from server storage and override cleared.'
          : 'Image override cleared.'
      });
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: err?.message || 'Failed to delete image.'
      });
    } finally {
      setIsApplying(false);
    }
  };

  const handleRevert = async () => {
    if (!previousUrl || previousUrl === liveUrl) return;
    setIsApplying(true);
    setStatusMessage(null);
    try {
      const json = await replaceViaWholeSiteEndpoint({ imageUrl: previousUrl });
      const deletedOldUrls: string[] = Array.isArray(json.deletedOldUrls) ? json.deletedOldUrls : [];
      await syncAfterUpdate(
        json.newUrl,
        originalUrl,
        json.updatedAt,
        json.imageUpdatedAt,
        json.replacedOldUrls,
        deletedOldUrls,
        'URL'
      );
      setStatusMessage({
        type: 'success',
        text: 'Reverted to previous image.'
      });
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: err?.message || 'Failed to revert image.'
      });
    } finally {
      setIsApplying(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[120] bg-slate-950/75 flex items-center justify-center p-3 sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Inspect and edit image for ${product.title}`}
    >
      <div
        className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={e => {
            const f = e.target.files?.[0];
            if (f) void handleFileUpload(f);
          }}
        />

        {/* Header */}
        <div className="px-5 py-4 bg-slate-900 text-white flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] font-bold text-blue-300 uppercase tracking-wider">
              <ImageIcon className="w-3.5 h-3.5 shrink-0" />
              <span>Admin Image Inspector</span>
              <span className="text-slate-400">·</span>
              <span className="font-mono text-slate-300 truncate">{product.id}</span>
            </div>
            <h3 className="text-sm sm:text-base font-black text-white mt-0.5 line-clamp-1">
              {product.title}
            </h3>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300 mt-0.5">
              <span>{product.category}</span>
              {siteLocationLabel && (
                <>
                  <span className="text-slate-500">·</span>
                  <span className="inline-flex items-center gap-1 text-emerald-300">
                    <MapPin className="w-3 h-3 shrink-0" />
                    <span>{siteLocationLabel}</span>
                  </span>
                </>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors cursor-pointer shrink-0"
            aria-label="Close inspector"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div ref={modalScrollBodyRef} className="p-5 overflow-y-auto space-y-5">
          {(status === 'DUPLICATE' || status === 'NEEDS_FIX' || skippedReason) && (
            <div
              className={`px-3.5 py-2.5 rounded-xl border text-xs space-y-1.5 ${
                status === 'DUPLICATE'
                  ? 'bg-amber-50 border-amber-200 text-amber-900'
                  : 'bg-rose-50 border-rose-200 text-rose-900'
              }`}
            >
              <div className="font-bold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>
                  {skippedReason
                    ? `Skipped / Needs Replacement: ${skippedReason}`
                    : status === 'DUPLICATE'
                      ? `Duplicate Image Detected (${statusDetail || 'Shared across multiple records'})`
                      : `Image Needs Fix (${statusDetail || 'Missing or unverified image'})`}
                </span>
              </div>
              {Array.isArray(duplicatePeers) && duplicatePeers.length > 0 && (
                <div className="text-[11px] text-amber-900 flex flex-wrap items-center gap-1.5">
                  <span className="font-semibold">Also attached to:</span>
                  {duplicatePeers.slice(0, 6).map(p =>
                    onSwitchToEditItem ? (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => onSwitchToEditItem(p.id)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-100 hover:bg-amber-200 border border-amber-300 text-amber-950 font-semibold cursor-pointer transition-colors"
                        title={`Open ${p.title} (${p.id}) in Image Editor`}
                      >
                        <span>{p.title}</span>
                        <span className="opacity-70 font-mono text-[10px]">({p.id})</span>
                        <Pencil className="w-2.5 h-2.5 shrink-0" />
                      </button>
                    ) : (
                      <span
                        key={p.id}
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-100/80 border border-amber-200 text-amber-900 font-medium"
                      >
                        {p.title} ({p.id})
                      </span>
                    )
                  )}
                  {duplicatePeers.length > 6 && (
                    <span className="text-amber-800 font-semibold">+{duplicatePeers.length - 6} more</span>
                  )}
                </div>
              )}
              <div className="text-[11px] opacity-90">
                Click any of the ~20 fetched Google/Web photos below or click <strong>Manual Upload</strong> to permanently replace this image on the site and delete the old file.
              </div>
            </div>
          )}

          {statusMessage && (
            <div
              className={`px-3.5 py-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
                statusMessage.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              {statusMessage.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              )}
              <span className="break-all">{statusMessage.text}</span>
            </div>
          )}

          {/* Before vs Live Preview + Direct Actions */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  {oldFileDeletedPermanently ? 'Replaced Image (Deleted From Server)' : 'Previous Image'}
                </div>
              </div>
              <div className="aspect-4/3 rounded-lg bg-white border border-slate-200 overflow-hidden flex items-center justify-center">
                {oldFileDeletedPermanently ? (
                  <div className="p-4 text-center text-xs text-slate-500">
                    Old image file permanently removed from server disk.
                  </div>
                ) : (
                  <SafeImage
                    src={originalUrl}
                    alt={product.title}
                    productId={product.id}
                    productTitle={product.title}
                    category={product.category}
                    disableLiveUpload={true}
                    className="w-full h-full object-contain bg-slate-100"
                  />
                )}
              </div>
              <div className="flex items-center justify-between gap-2">
                <div
                  className="text-[11px] font-mono text-slate-600 truncate select-all"
                  title={canonicalPrevImageUrl || '(empty)'}
                >
                  {canonicalPrevImageUrl || '(empty)'}
                </div>
                {canonicalPrevImageUrl && (
                  <button
                    type="button"
                    onClick={() => void handleCopyCanonicalText('PREV', canonicalPrevImageUrl)}
                    className="px-2 py-0.5 rounded border border-slate-300 bg-white hover:bg-slate-100 text-[10px] font-bold text-slate-700 inline-flex items-center gap-1 shrink-0 cursor-pointer"
                    title="Copy canonical Trade Heaven URL"
                  >
                    {copiedField === 'PREV' ? <Check className="w-2.5 h-2.5 text-emerald-600" /> : <Copy className="w-2.5 h-2.5" />}
                    <span>{copiedField === 'PREV' ? 'Copied' : 'Copy'}</span>
                  </button>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-blue-700">
                  Live Active Image (tradeheaven.net)
                </span>
                {liveUrl !== originalUrl && (
                  <span
                    title="Immediately saved to server database, product overrides, and live site — no extra save button needed"
                    className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-600 text-white"
                  >
                    Saved Live (DB &amp; Site)
                  </span>
                )}
              </div>
              <div className="aspect-4/3 rounded-lg bg-white border border-blue-200 overflow-hidden flex items-center justify-center">
                {liveUrl && !liveImgBroken ? (
                  <img
                    src={
                      liveUrl.startsWith('/assets/uploads/')
                        ? `${liveUrl.split('?')[0]}?v=${liveVersion}`
                        : liveUrl
                    }
                    alt={product.title}
                    onLoad={() => setLiveImgBroken(false)}
                    onError={() => {
                      setLiveImgBroken(true);
                    }}
                    className="w-full h-full object-contain bg-slate-100"
                  />
                ) : (
                  <div className="p-4 text-center text-xs text-slate-500">
                    {isApplying || isLoadingCandidates
                      ? 'Searching headings & auto-uploading real matching photo...'
                      : 'No active image assigned. Upload, pick from library, or click Auto-Fix.'}
                  </div>
                )}
              </div>
              <div className="flex items-center justify-between gap-2">
                <div
                  className="text-[11px] font-mono text-slate-700 truncate select-all"
                  title={canonicalLiveImageUrl || '(empty)'}
                >
                  {canonicalLiveImageUrl || '(empty)'}
                </div>
                {canonicalLiveImageUrl && (
                  <button
                    type="button"
                    onClick={() => void handleCopyCanonicalText('LIVE', canonicalLiveImageUrl)}
                    className="px-2 py-0.5 rounded border border-blue-300 bg-white hover:bg-blue-100 text-[10px] font-bold text-blue-800 inline-flex items-center gap-1 shrink-0 cursor-pointer"
                    title="Copy full canonical Trade Heaven Image URL"
                  >
                    {copiedField === 'LIVE' ? <Check className="w-2.5 h-2.5 text-emerald-600" /> : <Copy className="w-2.5 h-2.5" />}
                    <span>{copiedField === 'LIVE' ? 'Copied' : 'Copy Image URL'}</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Trade Heaven Canonical Link & SEO Attribution Strip */}
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="min-w-0 space-y-0.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>Trade Heaven Canonical Link &amp; SEO Attribution</span>
              </div>
              <div
                className="text-[11px] font-mono text-slate-700 truncate select-all"
                title={resolvedCanonicalPageUrl}
              >
                {resolvedCanonicalPageUrl}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => void handleCopyCanonicalText('PAGE', resolvedCanonicalPageUrl)}
                className="px-2.5 py-1.5 rounded-lg border border-emerald-300 bg-white hover:bg-emerald-100 text-emerald-900 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                {copiedField === 'PAGE' ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                <span>{copiedField === 'PAGE' ? 'Page Link Copied!' : 'Copy Page Link'}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleCopyCanonicalText('INTRO', resolvedSeoIntro)}
                className="px-2.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                {copiedField === 'INTRO' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                <span>{copiedField === 'INTRO' ? 'SEO Intro Copied!' : 'Copy SEO Intro'}</span>
              </button>
            </div>
          </div>

          {/* Direct All-In-One Action Toolbar */}
          <div className="space-y-2.5 pt-1">
            <label className="flex items-start gap-2.5 px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-950 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={applyToSameTitleAndBan}
                onChange={e => setApplyToSameTitleAndBan(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-emerald-400 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
              />
              <span className="leading-snug">
                <strong className="font-bold">Apply permanently to ALL items with this same title and ban old image URL everywhere</strong>
                <span className="block text-[11px] text-emerald-800/90">
                  Fixes every duplicate card for &ldquo;{product.title}&rdquo; in one click and blocks the old image from returning.
                </span>
              </span>
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isUploading || isApplying}
                onClick={() => fileInputRef.current?.click()}
                className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Upload className={`w-3.5 h-3.5 ${isUploading ? 'animate-bounce' : ''}`} />
                <span>{isUploading ? 'Uploading...' : 'Manual Upload'}</span>
              </button>

              <div className="inline-flex items-center rounded-lg border border-orange-200 bg-orange-50/70 p-0.5">
                <select
                  value={autoFixSourceMode}
                  disabled={isApplying || isUploading}
                  onChange={e => setAutoFixSourceMode(e.target.value as ImageAutoPatchSourceMode)}
                  aria-label="Auto-Fix source priority"
                  className="bg-transparent text-xs font-bold text-orange-900 px-2 py-1.5 focus:outline-none cursor-pointer"
                >
                  <option value="pick_photo_auto">Pick Photo Auto (Best Match)</option>
                  <option value="alibaba_first">Catalog First → Web</option>
                  <option value="alibaba_only">Partner Catalog Only</option>
                  <option value="google_only">Web Search Only</option>
                </select>
                <button
                  type="button"
                  disabled={isApplying || isUploading}
                  onClick={() => void handleAutoFix()}
                  className={`px-3 py-1.5 rounded-md text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                    autoFixSourceMode === 'pick_photo_auto'
                      ? 'bg-teal-600 hover:bg-teal-700'
                      : autoFixSourceMode === 'google_only'
                        ? 'bg-blue-600 hover:bg-blue-700'
                        : 'bg-orange-600 hover:bg-orange-700'
                  }`}
                >
                  <Wand2 className={`w-3.5 h-3.5 ${isApplying ? 'animate-spin' : ''}`} />
                  <span>{isApplying ? 'Patching...' : 'Auto-Fix Now'}</span>
                </button>
              </div>

              <button
                type="button"
                disabled={!liveUrl || isUploading || isApplying}
                onClick={() => setIsCropping(true)}
                className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Crop className="w-3.5 h-3.5" />
                <span>Crop / Edit Filters</span>
              </button>

              <button
                type="button"
                disabled={isApplying || isUploading}
                onClick={() => {
                  setManualUrlInput(liveUrl || '');
                  setShowUrlBar(prev => !prev);
                }}
                className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Link2 className="w-3.5 h-3.5" />
                <span>Paste URL</span>
              </button>

              {onCheckLiveOnSite && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onCheckLiveOnSite();
                  }}
                  className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-[#0F294D] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  <span>Check on Site</span>
                </button>
              )}

              {(resolvedCanonicalPageUrl || liveHref) && (
                <a
                  href={resolvedCanonicalPageUrl || liveHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open New Tab</span>
                </a>
              )}

              <button
                type="button"
                disabled={!liveUrl || isApplying || isUploading}
                onClick={() => {
                  setShowUrlBar(false);
                  setConfirmDelete(prev => !prev);
                }}
                className="px-3.5 py-2 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-40"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Permanently</span>
              </button>

              {liveUrl !== originalUrl && !oldFileDeletedPermanently && (
                <button
                  type="button"
                  disabled={isApplying || isUploading}
                  onClick={() => void handleRevert()}
                  className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Revert</span>
                </button>
              )}
            </div>

            {showUrlBar && (
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                <input
                  type="text"
                  value={manualUrlInput}
                  onChange={e => setManualUrlInput(e.target.value)}
                  placeholder="Paste https://... or /assets/uploads/... URL"
                  className="flex-1 px-3 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#0F294D]"
                />
                <button
                  type="button"
                  disabled={isApplying || !manualUrlInput.trim()}
                  onClick={() => void handleApplyManualUrl()}
                  className="px-3.5 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer whitespace-nowrap disabled:opacity-50"
                >
                  Save &amp; Delete Old File
                </button>
              </div>
            )}

            {confirmDelete && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs">
                <span className="text-rose-900 font-medium">
                  Permanently delete <span className="font-mono font-semibold">{liveUrl}</span> from server storage?
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={isApplying}
                    onClick={() => void handlePermanentDelete()}
                    className="px-3 py-1.5 rounded-md bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer whitespace-nowrap disabled:opacity-50"
                  >
                    Confirm Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="px-2.5 py-1.5 rounded-md bg-white border border-slate-300 text-slate-700 font-medium cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Visual Search Candidate Picker, Dedicated Alibaba Section & Server Media Library Picker */}
          <div className="space-y-3 pt-3 border-t border-slate-200">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200 self-start">
                <button
                  type="button"
                  onClick={() => setPickerTab('CANDIDATES')}
                  className={`px-3 py-1 rounded-md text-xs font-bold cursor-pointer transition-colors ${
                    pickerTab === 'CANDIDATES'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  All Photos ({candidates.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPickerTab('ALIBABA');
                    if (alibabaCandidates.length === 0 && !isLoadingAlibaba) {
                      void loadAlibabaCandidates(searchQuery || product.title, { append: false, forceRefresh: true });
                    }
                  }}
                  className={`px-3 py-1 rounded-md text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    pickerTab === 'ALIBABA'
                      ? 'bg-orange-500 text-white shadow-xs'
                      : 'text-orange-700 hover:bg-orange-50'
                  }`}
                >
                  <span>Partner Catalog ({alibabaCandidates.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPickerTab('MEDIA_LIBRARY')}
                  className={`px-3 py-1 rounded-md text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    pickerTab === 'MEDIA_LIBRARY'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                  <span>Server Library ({mediaLibraryItems.length})</span>
                </button>
              </div>

              {pickerTab !== 'MEDIA_LIBRARY' ? (
                <form
                  className="flex flex-wrap items-center gap-1.5 w-full lg:w-auto flex-1 lg:max-w-2xl"
                  onSubmit={e => {
                    e.preventDefault();
                    if (pickerTab === 'ALIBABA') {
                      activeQueryRef.current = searchQuery.trim();
                      void loadAlibabaCandidates(searchQuery, { append: false, forceRefresh: true });
                    } else {
                      void loadCandidates(searchQuery, true, false, false);
                    }
                  }}
                >
                  <div className="relative flex-1 min-w-[180px]">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={e => setSearchQuery(e.target.value)}
                      placeholder={
                        pickerTab === 'ALIBABA'
                          ? 'Search partner catalog product photos (endless scroll)...'
                          : 'Search catalog & web photos (endless scroll)...'
                      }
                      className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 text-xs focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={pickerTab === 'ALIBABA' ? isLoadingAlibaba : isLoadingCandidates}
                    className={`px-2.5 py-1.5 rounded-lg text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0 disabled:opacity-50 ${
                      pickerTab === 'ALIBABA'
                        ? 'bg-orange-600 hover:bg-orange-700'
                        : 'bg-slate-900 hover:bg-slate-800'
                    }`}
                  >
                    <Search className="w-3.5 h-3.5" />
                    <span>{pickerTab === 'ALIBABA' ? 'Search Catalog' : 'Search'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={pickerTab === 'ALIBABA' ? isLoadingAlibaba : isLoadingCandidates}
                    onClick={() => {
                      const q = (searchQuery || product.title || '').trim();
                      activeQueryRef.current = q;
                      if (pickerTab === 'ALIBABA') {
                        void loadAlibabaCandidates(q, {
                          append: false,
                          forceRefresh: true,
                          freshPage: true
                        });
                      } else {
                        void loadCandidates(q, true, false, true);
                      }
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0 disabled:opacity-50"
                    title="Re-Fetch Fresh new photos from the next live page (skips already shown & local cached photos)"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${
                        (pickerTab === 'ALIBABA' ? isLoadingAlibaba : isLoadingCandidates) ? 'animate-spin' : ''
                      }`}
                    />
                    <span>Re-Fetch Fresh</span>
                  </button>
                  <button
                    type="button"
                    disabled={isApplying || isUploading}
                    onClick={() => void handleAutoFix(undefined, searchQuery)}
                    className="px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0 disabled:opacity-50"
                    title="Auto-Fix & apply a fresh unique photo directly using this search bar query"
                  >
                    <Wand2 className={`w-3.5 h-3.5 ${isApplying ? 'animate-spin' : ''}`} />
                    <span>Auto-Fix Fresh</span>
                  </button>
                </form>
              ) : (
                <div className="relative w-full lg:w-64">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={libraryFilter}
                    onChange={e => {
                      setLibraryFilter(e.target.value);
                      setLibraryVisibleCount(40);
                    }}
                    placeholder="Filter server uploads..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 text-xs focus:outline-none focus:border-blue-500"
                  />
                </div>
              )}
            </div>

            {/* Anti-Repeat Tag Filter Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-[11px]">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold border border-emerald-300">
                  <Check className="w-3 h-3" />
                  <span>UNIQUE · NOT IN USE</span>
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-bold border border-amber-300">
                  <AlertTriangle className="w-3 h-3 text-amber-700" />
                  <span>ALREADY IN USE · TRADE HEAVEN</span>
                </span>
                <span className="text-slate-600">
                  Fetched internet &amp; server images are tagged if already used on Trade Heaven so duplicates are never repeated.
                </span>
              </div>
              <button
                type="button"
                onClick={() => setHideAlreadyInUse(prev => !prev)}
                className={`px-2.5 py-1 rounded-md font-bold cursor-pointer border transition-colors ${
                  hideAlreadyInUse
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                }`}
              >
                {hideAlreadyInUse ? 'Showing Unique Only (In-Use Hidden)' : 'Hide Already In-Use Images'}
              </button>
            </div>

            {pickerTab !== 'MEDIA_LIBRARY' && headingSearchQueries.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold text-slate-500 mr-1">Heading queries:</span>
                {headingSearchQueries.map((hq, idx) => {
                  const isActive = searchQuery.trim().toLowerCase() === hq.toLowerCase();
                  return (
                    <button
                      key={`${hq}-${idx}`}
                      type="button"
                      disabled={pickerTab === 'ALIBABA' ? isLoadingAlibaba : isLoadingCandidates}
                      onClick={() => {
                        setSearchQuery(hq);
                        activeQueryRef.current = hq;
                        if (pickerTab === 'ALIBABA') {
                          void loadAlibabaCandidates(hq, { append: false, forceRefresh: true });
                        } else {
                          void loadCandidates(hq, true, false);
                        }
                      }}
                      className={`px-2 py-0.5 rounded-md border text-[11px] font-medium transition-colors cursor-pointer max-w-full truncate ${
                        isActive
                          ? pickerTab === 'ALIBABA'
                            ? 'bg-orange-600 text-white border-orange-600'
                            : 'bg-[#0F294D] text-white border-[#0F294D]'
                          : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                      }`}
                      title={`Search photos for: ${hq}`}
                    >
                      {idx === 0 ? `Full Heading: ${hq.length > 52 ? `${hq.slice(0, 52)}...` : hq}` : hq}
                    </button>
                  );
                })}
              </div>
            )}

            {pickerTab === 'ALIBABA' ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-orange-50 border border-orange-200 text-xs text-orange-900">
                  <span className="font-semibold">
                    Partner Wholesale Product Images ({alibabaCandidates.length} loaded — scroll down for endless more)
                  </span>
                  <button
                    type="button"
                    disabled={isLoadingAlibaba || isLoadingMoreAlibaba}
                    onClick={() => void loadAlibabaCandidates(searchQuery || product.title, { append: true, forceRefresh: true })}
                    className="px-2.5 py-1 rounded-md bg-orange-600 hover:bg-orange-700 text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
                  >
                    {isLoadingMoreAlibaba ? 'Loading More...' : '+ Load More Photos'}
                  </button>
                </div>

                {isLoadingAlibaba && alibabaCandidates.length === 0 ? (
                  <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3">
                    {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => (
                      <div key={i} className="aspect-4/3 rounded-lg bg-orange-50 animate-pulse border border-orange-200" />
                    ))}
                  </div>
                ) : alibabaCandidates.length === 0 ? (
                  <div className="text-xs text-slate-600 bg-orange-50/50 border border-orange-200 rounded-xl p-4 text-center space-y-2">
                    <div>No partner catalog photos matched "{searchQuery}". Try shorter product keywords (e.g. 2–3 core words) above.</div>
                    <button
                      type="button"
                      onClick={() => void loadAlibabaCandidates(headingSearchQueries[headingSearchQueries.length - 1] || searchQuery, { append: false, forceRefresh: true })}
                      className="px-3 py-1.5 rounded-md bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold cursor-pointer"
                    >
                      Retry with Short Keywords
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3">
                    {sortedAlibabaEntries.map(({ cand, usage }, idx) => {
                      const isCurrent = cand.url.split('?')[0] === liveUrl.split('?')[0];
                      const initialThumb = cand.thumbnailUrl || cand.url;
                      return (
                        <div
                          key={`ali-${cand.url}-${idx}`}
                          role="button"
                          tabIndex={0}
                          aria-disabled={isApplying || isUploading}
                          onClick={() => {
                            if (!isApplying && !isUploading) void handlePickCandidate(cand.url);
                          }}
                          onKeyDown={e => {
                            if ((e.key === 'Enter' || e.key === ' ') && !isApplying && !isUploading) {
                              e.preventDefault();
                              void handlePickCandidate(cand.url);
                            }
                          }}
                          title={
                            usage.inUse
                              ? `Already in use on Trade Heaven by: ${usage.ownerTitles.slice(0, 3).join(', ')} — click the yellow tag to view & edit`
                              : 'Unique photo — not yet in use on Trade Heaven'
                          }
                          className={`group relative rounded-lg overflow-hidden border text-left transition-all cursor-pointer ${
                            isCurrent
                              ? 'border-emerald-600 ring-2 ring-emerald-500/30'
                              : usage.inUse
                                ? 'border-amber-400 opacity-90 hover:opacity-100'
                                : 'border-orange-200 hover:border-orange-500 hover:shadow-md'
                          } ${isApplying || isUploading ? 'opacity-60 pointer-events-none' : ''}`}
                        >
                          <div className="aspect-4/3 bg-slate-100 overflow-hidden relative">
                            <img
                              src={initialThumb}
                              alt={cand.title || product.title}
                              referrerPolicy="no-referrer"
                              loading={idx < 8 ? 'eager' : 'lazy'}
                              decoding="async"
                              onError={e => {
                                const imgEl = e.currentTarget;
                                const step = imgEl.getAttribute('data-fallback-step') || '0';
                                if (step === '0' && cand.url && cand.url !== initialThumb) {
                                  imgEl.setAttribute('data-fallback-step', '1');
                                  imgEl.src = cand.url;
                                } else if ((step === '0' || step === '1') && /^https?:\/\//i.test(cand.url)) {
                                  imgEl.setAttribute('data-fallback-step', '2');
                                  imgEl.src = `/api/v1/products/proxy-image?url=${encodeURIComponent(cand.url)}`;
                                } else if (step === '2' && /^https?:\/\//i.test(cand.url)) {
                                  imgEl.setAttribute('data-fallback-step', '3');
                                  imgEl.src = `/api.php?action=proxy_image&url=${encodeURIComponent(cand.url)}`;
                                } else {
                                  markBrokenExternalImageUrl(cand.url);
                                  setAlibabaCandidates(prev => prev.filter(item => item.url !== cand.url));
                                }
                              }}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                            />
                            {usage.inUse ? (
                              <button
                                type="button"
                                onClick={e => {
                                  e.stopPropagation();
                                  e.preventDefault();
                                  openUsageInspector(cand.url, initialThumb, usage);
                                }}
                                title="Click to see where on Trade Heaven this image is used and jump straight to edit it"
                                className="absolute top-1.5 left-1.5 z-20 inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-tight shadow-sm bg-amber-500 hover:bg-amber-400 active:scale-95 text-slate-950 ring-1 ring-amber-900/25 cursor-pointer transition-all"
                              >
                                <span>IN USE ({usage.count}) · VIEW / EDIT</span>
                                <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                              </button>
                            ) : (
                              <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-tight shadow-xs bg-emerald-600/95 text-white">
                                UNIQUE · NEW
                              </span>
                            )}
                          </div>
                          <div className="px-2 py-1 bg-white text-[10px] font-semibold text-slate-700 truncate flex items-center justify-between gap-1">
                            <span className="truncate flex items-center gap-1">
                              <span>#{idx + 1}</span>
                              <span className="text-orange-600 font-bold">Catalog</span>
                            </span>
                            {isCurrent && <Check className="w-3 h-3 text-emerald-600 shrink-0" />}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Endless Scroll Sentinel & Load More Footer */}
                <div ref={endlessSentinelRef} className="pt-2 flex items-center justify-center">
                  {isLoadingMoreAlibaba ? (
                    <div className="text-xs font-semibold text-orange-700 inline-flex items-center gap-2 py-2">
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Fetching more catalog product photos...</span>
                    </div>
                  ) : hasMoreAlibaba && alibabaCandidates.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => void loadAlibabaCandidates(activeQueryRef.current, { append: true, forceRefresh: true })}
                      className="px-4 py-1.5 rounded-lg border border-orange-300 bg-orange-50 hover:bg-orange-100 text-orange-800 text-xs font-bold cursor-pointer"
                    >
                      Load More Catalog Images
                    </button>
                  ) : null}
                </div>
              </div>
            ) : pickerTab === 'CANDIDATES' ? (
              <div className="space-y-4">
                {/* Separate Highlighted Catalog Images Strip right inside All Photos view */}
                <div className="rounded-xl border border-orange-200 bg-orange-50/40 p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-bold text-orange-900 flex items-center gap-2">
                      <span>Partner Catalog Images</span>
                      <span className="text-[11px] font-semibold text-orange-700">
                        ({isLoadingAlibaba && alibabaCandidates.length === 0 ? 'fetching...' : `${alibabaCandidates.length} found`})
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPickerTab('ALIBABA')}
                      className="text-[11px] font-bold text-orange-700 hover:text-orange-900 underline cursor-pointer"
                    >
                      Open Endless Catalog Section ({alibabaCandidates.length}+) →
                    </button>
                  </div>

                  {isLoadingAlibaba && alibabaCandidates.length === 0 ? (
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                      {[0, 1, 2, 3, 4].map(i => (
                        <div key={i} className="aspect-4/3 rounded-lg bg-orange-100/70 animate-pulse border border-orange-200" />
                      ))}
                    </div>
                  ) : alibabaCandidates.length === 0 ? (
                    <div className="text-[11px] text-orange-800/80">
                      No direct Alibaba photos for this exact phrase yet — click <strong>Open Endless Alibaba Section</strong> or try shorter keywords.
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                      {sortedAlibabaEntries.slice(0, 10).map(({ cand, usage }, idx) => {
                        const isCurrent = cand.url.split('?')[0] === liveUrl.split('?')[0];
                        const initialThumb = cand.thumbnailUrl || cand.url;
                        return (
                          <div
                            key={`ali-strip-${cand.url}-${idx}`}
                            role="button"
                            tabIndex={0}
                            aria-disabled={isApplying || isUploading}
                            onClick={() => {
                              if (!isApplying && !isUploading) void handlePickCandidate(cand.url);
                            }}
                            onKeyDown={e => {
                              if ((e.key === 'Enter' || e.key === ' ') && !isApplying && !isUploading) {
                                e.preventDefault();
                                void handlePickCandidate(cand.url);
                              }
                            }}
                            title={
                              usage.inUse
                                ? `Already in use on Trade Heaven by: ${usage.ownerTitles.slice(0, 3).join(', ')} — click the yellow tag to view & edit`
                                : 'Unique photo — not yet in use on Trade Heaven'
                            }
                            className={`group relative rounded-lg overflow-hidden border text-left transition-all cursor-pointer bg-white ${
                              isCurrent
                                ? 'border-emerald-600 ring-2 ring-emerald-500/30'
                                : usage.inUse
                                  ? 'border-amber-400 opacity-90 hover:opacity-100'
                                  : 'border-orange-200 hover:border-orange-500 hover:shadow-md'
                            } ${isApplying || isUploading ? 'opacity-60 pointer-events-none' : ''}`}
                          >
                            <div className="aspect-4/3 bg-slate-100 overflow-hidden relative">
                              <img
                                src={initialThumb}
                                alt={cand.title || product.title}
                                referrerPolicy="no-referrer"
                                loading="eager"
                                decoding="async"
                                onError={e => {
                                  const imgEl = e.currentTarget;
                                  const step = imgEl.getAttribute('data-fallback-step') || '0';
                                  if (step === '0' && cand.url && cand.url !== initialThumb) {
                                    imgEl.setAttribute('data-fallback-step', '1');
                                    imgEl.src = cand.url;
                                  } else if ((step === '0' || step === '1') && /^https?:\/\//i.test(cand.url)) {
                                    imgEl.setAttribute('data-fallback-step', '2');
                                    imgEl.src = `/api/v1/products/proxy-image?url=${encodeURIComponent(cand.url)}`;
                                  } else if (step === '2' && /^https?:\/\//i.test(cand.url)) {
                                    imgEl.setAttribute('data-fallback-step', '3');
                                    imgEl.src = `/api.php?action=proxy_image&url=${encodeURIComponent(cand.url)}`;
                                  } else {
                                    markBrokenExternalImageUrl(cand.url);
                                    setAlibabaCandidates(prev => prev.filter(item => item.url !== cand.url));
                                  }
                                }}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                              />
                              {usage.inUse ? (
                                <button
                                  type="button"
                                  onClick={e => {
                                    e.stopPropagation();
                                    e.preventDefault();
                                    openUsageInspector(cand.url, initialThumb, usage);
                                  }}
                                  title="Click to see where on Trade Heaven this image is used and jump straight to edit it"
                                  className="absolute top-1.5 left-1.5 z-20 inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-tight shadow-sm bg-amber-500 hover:bg-amber-400 active:scale-95 text-slate-950 ring-1 ring-amber-900/25 cursor-pointer transition-all"
                                >
                                  <span>IN USE ({usage.count}) · VIEW / EDIT</span>
                                  <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                                </button>
                              ) : (
                                <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-tight shadow-xs bg-emerald-600/95 text-white">
                                  UNIQUE · NEW
                                </span>
                              )}
                            </div>
                            <div className="px-2 py-1 bg-white text-[10px] font-semibold text-slate-700 truncate flex items-center justify-between gap-1">
                              <span className="text-orange-600 font-bold truncate">Alibaba #{idx + 1}</span>
                              {isCurrent && <Check className="w-3 h-3 text-emerald-600 shrink-0" />}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* All Web & Catalog Photos (Endless Scroll) */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                    <span>Web &amp; Catalog Photos ({candidates.length} loaded — scroll down for endless more)</span>
                    <button
                      type="button"
                      disabled={isLoadingCandidates || isLoadingMoreAll}
                      onClick={() => void loadCandidates(activeQueryRef.current, true, true)}
                      className="text-[11px] font-bold text-blue-700 hover:underline cursor-pointer disabled:opacity-50"
                    >
                      {isLoadingMoreAll ? 'Loading More...' : '+ Load More Photos'}
                    </button>
                  </div>

                  {isLoadingCandidates && candidates.length === 0 ? (
                    <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3">
                      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => (
                        <div key={i} className="aspect-4/3 rounded-lg bg-slate-100 animate-pulse border border-slate-200" />
                      ))}
                    </div>
                  ) : candidates.length === 0 ? (
                    <div className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-xl p-4 text-center">
                      No matching candidates found for this query. Try editing the search words above or click <strong>Manual Upload</strong>.
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3">
                      {sortedCandidateEntries.map(({ cand, usage }, idx) => {
                        const isCurrent =
                          cand.url.split('?')[0] === liveUrl.split('?')[0];
                        const initialThumb = cand.thumbnailUrl || cand.url;
                        return (
                          <div
                            key={`${cand.url}-${idx}`}
                            role="button"
                            tabIndex={0}
                            aria-disabled={isApplying || isUploading}
                            onClick={() => {
                              if (!isApplying && !isUploading) void handlePickCandidate(cand.url);
                            }}
                            onKeyDown={e => {
                              if ((e.key === 'Enter' || e.key === ' ') && !isApplying && !isUploading) {
                                e.preventDefault();
                                void handlePickCandidate(cand.url);
                              }
                            }}
                            title={
                              usage.inUse
                                ? `Already in use on Trade Heaven by: ${usage.ownerTitles.slice(0, 3).join(', ')} — click the yellow tag to view & edit`
                                : 'Unique photo — not yet in use on Trade Heaven'
                            }
                            className={`group relative rounded-lg overflow-hidden border text-left transition-all cursor-pointer ${
                              isCurrent
                                ? 'border-emerald-600 ring-2 ring-emerald-500/30'
                                : usage.inUse
                                  ? 'border-amber-400 opacity-90 hover:opacity-100'
                                  : 'border-slate-200 hover:border-blue-600 hover:shadow-md'
                            } ${isApplying || isUploading ? 'opacity-60 pointer-events-none' : ''}`}
                          >
                            <div className="aspect-4/3 bg-slate-100 overflow-hidden relative">
                              <img
                                src={initialThumb}
                                alt={cand.title || product.title}
                                referrerPolicy="no-referrer"
                                loading={idx < 8 ? 'eager' : 'lazy'}
                                decoding="async"
                                onError={e => {
                                  const imgEl = e.currentTarget;
                                  const step = imgEl.getAttribute('data-fallback-step') || '0';
                                  if (step === '0' && cand.url && cand.url !== initialThumb) {
                                    imgEl.setAttribute('data-fallback-step', '1');
                                    imgEl.src = cand.url;
                                  } else if ((step === '0' || step === '1') && /^https?:\/\//i.test(cand.url)) {
                                    imgEl.setAttribute('data-fallback-step', '2');
                                    imgEl.src = `/api/v1/products/proxy-image?url=${encodeURIComponent(cand.url)}`;
                                  } else if (step === '2' && /^https?:\/\//i.test(cand.url)) {
                                    imgEl.setAttribute('data-fallback-step', '3');
                                    imgEl.src = `/api.php?action=proxy_image&url=${encodeURIComponent(cand.url)}`;
                                  } else {
                                    markBrokenExternalImageUrl(cand.url);
                                    setCandidates(prev => prev.filter(item => item.url !== cand.url));
                                  }
                                }}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                              />
                              {usage.inUse ? (
                                <button
                                  type="button"
                                  onClick={e => {
                                    e.stopPropagation();
                                    e.preventDefault();
                                    openUsageInspector(cand.url, initialThumb, usage);
                                  }}
                                  title="Click to see where on Trade Heaven this image is used and jump straight to edit it"
                                  className="absolute top-1.5 left-1.5 z-20 inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-tight shadow-sm bg-amber-500 hover:bg-amber-400 active:scale-95 text-slate-950 ring-1 ring-amber-900/25 cursor-pointer transition-all"
                                >
                                  <span>IN USE ({usage.count}) · VIEW / EDIT</span>
                                  <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                                </button>
                              ) : (
                                <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-tight shadow-xs bg-emerald-600/95 text-white">
                                  UNIQUE · NEW
                                </span>
                              )}
                            </div>
                            <div className="px-2 py-1 bg-white text-[10px] font-semibold text-slate-700 truncate flex items-center justify-between gap-1">
                              <span className="truncate flex items-center gap-1">
                                <span>#{idx + 1}</span>
                                {isAlibabaCandidate(cand) ? (
                                  <span className="text-orange-600 font-bold">Alibaba</span>
                                ) : (
                                  <span>· {cand.sourceDomain || 'Google/Web'}</span>
                                )}
                              </span>
                              {isCurrent && <Check className="w-3 h-3 text-emerald-600 shrink-0" />}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Endless Scroll Sentinel & Load More Footer */}
                  <div ref={endlessSentinelRef} className="pt-2 flex items-center justify-center">
                    {isLoadingMoreAll ? (
                      <div className="text-xs font-semibold text-slate-600 inline-flex items-center gap-2 py-2">
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Loading more photos...</span>
                      </div>
                    ) : hasMoreAll && candidates.length > 0 ? (
                      <button
                        type="button"
                        onClick={() => void loadCandidates(activeQueryRef.current, true, true)}
                        className="px-4 py-1.5 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-bold cursor-pointer"
                      >
                        Load More Photos
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>
            ) : filteredLibraryItems.length === 0 ? (
              <div className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-xl p-4 text-center">
                No uploaded files in the server media library match your filter.
              </div>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
                  {filteredLibraryItems.slice(0, libraryVisibleCount).map(item => {
                    const cleanU = item.url.split('?')[0];
                    const isCurrent = cleanU === liveUrl.split('?')[0];
                    const usage = checkCandidateUsage(cleanU);
                    return (
                      <div
                        key={item.id || item.url}
                        role="button"
                        tabIndex={0}
                        aria-disabled={isApplying || isUploading}
                        onClick={() => {
                          if (!isApplying && !isUploading) void handlePickCandidate(cleanU);
                        }}
                        onKeyDown={e => {
                          if ((e.key === 'Enter' || e.key === ' ') && !isApplying && !isUploading) {
                            e.preventDefault();
                            void handlePickCandidate(cleanU);
                          }
                        }}
                        title={
                          usage.inUse
                            ? `Already in use on Trade Heaven by: ${usage.ownerTitles.slice(0, 3).join(', ')} — click the yellow tag to view & edit`
                            : 'Unique server upload — not in use by other records'
                        }
                        className={`group relative rounded-lg overflow-hidden border text-left transition-all cursor-pointer ${
                          isCurrent
                            ? 'border-emerald-600 ring-2 ring-emerald-500/30'
                            : usage.inUse
                              ? 'border-amber-400 opacity-90 hover:opacity-100'
                              : 'border-slate-200 hover:border-blue-600 hover:shadow-md'
                        } ${isApplying || isUploading ? 'opacity-60 pointer-events-none' : ''}`}
                      >
                        <div className="aspect-4/3 bg-slate-100 overflow-hidden relative">
                          <img
                            src={cleanU}
                            alt={item.name || 'Uploaded image'}
                            loading="lazy"
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                          />
                          {usage.inUse ? (
                            <button
                              type="button"
                              onClick={e => {
                                e.stopPropagation();
                                e.preventDefault();
                                openUsageInspector(cleanU, cleanU, usage);
                              }}
                              title="Click to see where on Trade Heaven this image is used and jump straight to edit it"
                              className="absolute top-1.5 left-1.5 z-20 inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-tight shadow-sm bg-amber-500 hover:bg-amber-400 active:scale-95 text-slate-950 ring-1 ring-amber-900/25 cursor-pointer transition-all"
                            >
                              <span>IN USE ({usage.count}) · VIEW / EDIT</span>
                              <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                            </button>
                          ) : (
                            <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-tight shadow-xs bg-emerald-600/95 text-white">
                              UNIQUE · SERVER
                            </span>
                          )}
                        </div>
                        <div className="px-2 py-1 bg-white text-[10px] font-semibold text-slate-700 truncate flex items-center justify-between gap-1">
                          <span className="truncate">{item.name || cleanU.split('/').pop()}</span>
                          {isCurrent && <Check className="w-3 h-3 text-emerald-600 shrink-0" />}
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div ref={endlessSentinelRef} className="pt-1 flex items-center justify-center">
                  {libraryVisibleCount < filteredLibraryItems.length && (
                    <button
                      type="button"
                      onClick={() => setLibraryVisibleCount(prev => Math.min(filteredLibraryItems.length, prev + 40))}
                      className="px-4 py-1.5 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-bold cursor-pointer"
                    >
                      Load More Server Uploads ({libraryVisibleCount} / {filteredLibraryItems.length})
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {usagePreviewTarget && (
        <div
          className="fixed inset-0 z-[10050] bg-slate-950/75 flex items-center justify-center p-3 sm:p-4"
          onClick={e => {
            e.stopPropagation();
            setUsagePreviewTarget(null);
          }}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl border border-amber-300 w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden"
            onClick={e => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 bg-amber-50 border-b border-amber-200 flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                  <h4 className="text-sm font-black text-slate-900 truncate">
                    Already Used on Trade Heaven ({usagePreviewTarget.owners.length || usagePreviewTarget.usage.count})
                  </h4>
                </div>
                <p className="text-[11px] text-amber-900/90 mt-0.5">
                  Inspect where this photo appears on Trade Heaven, open the image, or jump straight to edit that listing&apos;s image.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setUsagePreviewTarget(null)}
                className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-amber-100 cursor-pointer shrink-0"
                aria-label="Close usage details"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              <div className="flex flex-col sm:flex-row gap-4 items-start bg-slate-50 border border-slate-200 rounded-xl p-3">
                <a
                  href={usagePreviewTarget.usage.matchedLocalUrl || usagePreviewTarget.candidateUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full sm:w-36 aspect-4/3 rounded-lg overflow-hidden border border-slate-200 bg-white shrink-0 block group"
                  title="Open full-size image in a new tab"
                >
                  <img
                    src={usagePreviewTarget.previewThumb}
                    alt="Used Trade Heaven photo"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                  />
                </a>
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="text-xs font-bold text-slate-900">Matched Photo File</div>
                  <div className="text-[11px] font-mono text-slate-600 break-all bg-white border border-slate-200 rounded-md px-2.5 py-1.5">
                    {usagePreviewTarget.usage.matchedLocalUrl || usagePreviewTarget.candidateUrl}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    {usagePreviewTarget.owners[0] && (
                      <button
                        type="button"
                        onClick={() => handleInspectAndCorrectOwner(usagePreviewTarget.owners[0])}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F294D] hover:bg-blue-950 text-white text-xs font-bold shadow-xs cursor-pointer transition-colors"
                        title="Open this listing in the Image Inspector so you can replace or correct its photo if it is wrong"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Inspect &amp; Correct This Image</span>
                      </button>
                    )}
                    <a
                      href={usagePreviewTarget.usage.matchedLocalUrl || usagePreviewTarget.candidateUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 text-xs font-bold transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Open Full Image</span>
                    </a>
                    {usagePreviewTarget.usage.matchedLocalUrl &&
                      usagePreviewTarget.usage.matchedLocalUrl !== usagePreviewTarget.candidateUrl && (
                        <a
                          href={usagePreviewTarget.candidateUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-slate-600 text-[11px] font-semibold transition-colors"
                        >
                          <Link2 className="w-3 h-3" />
                          <span>Open Source URL</span>
                        </a>
                      )}
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-black uppercase tracking-wide text-slate-600">
                  Where on Trade Heaven this image is used
                </div>
                <div className="space-y-2.5">
                  {usagePreviewTarget.owners.map(owner => (
                    <div
                      key={owner.id}
                      className="rounded-xl border border-slate-200 bg-white p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-slate-300 transition-colors"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-[10px] font-black uppercase text-slate-700">
                            {owner.type}
                          </span>
                          <span className="text-[11px] font-mono text-slate-500">{owner.id}</span>
                        </div>
                        <div className="text-sm font-bold text-slate-900 leading-snug">
                          {owner.title}
                        </div>
                        <div className="text-[11px] text-slate-600 flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-amber-600 shrink-0" />
                          <span>{owner.siteLocationLabel}</span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleInspectAndCorrectOwner(owner)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F294D] hover:bg-blue-950 text-white text-xs font-bold shadow-xs cursor-pointer transition-colors"
                          title={`Inspect and replace the image for "${owner.title}"`}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Inspect &amp; Correct Image</span>
                        </button>
                        <a
                          href={owner.liveHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-colors"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Open Live Page</span>
                        </a>
                        <a
                          href={owner.currentUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-xs font-semibold transition-colors"
                        >
                          <ImageIcon className="w-3.5 h-3.5" />
                          <span>Image</span>
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <button
                type="button"
                disabled={isApplying || isUploading}
                onClick={() => {
                  const chosen = usagePreviewTarget.candidateUrl;
                  setUsagePreviewTarget(null);
                  void handlePickCandidate(chosen);
                }}
                className="px-3.5 py-1.5 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-950 text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                Use This Photo for &ldquo;{product.title.length > 28 ? `${product.title.slice(0, 28)}...` : product.title}&rdquo; Anyway
              </button>
              <button
                type="button"
                onClick={() => setUsagePreviewTarget(null)}
                className="px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold cursor-pointer"
              >
                Back to Search Results
              </button>
            </div>
          </div>
        </div>
      )}

      {isCropping && liveUrl && (
        <ImageEditingOverlay
          imageSrc={liveUrl}
          imageName={product.title}
          onSave={editedDataUrl => void handleSaveCropped(editedDataUrl)}
          onClose={() => setIsCropping(false)}
        />
      )}
    </div>
  );
};
