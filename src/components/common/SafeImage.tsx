import React, { useState, useEffect, useRef, useMemo, useId } from 'react';
import { createPortal } from 'react-dom';
import { User, Building2, Package, Upload, X, CheckCircle2, Pencil } from 'lucide-react';
import { getAutoAltText } from '../../utils/imageSeo';
import {
  isIncognitoCheckMode,
  isStrictAdminSessionActive,
  openAdminImageInspector
} from '../../utils/adminImageInspectorEvent';
import { sanitizeTradeAltText } from './SmartTradeImage';
import {
  productImageManagerService,
  PRODUCT_IMAGE_SAVED_EVENT,
  normalizeProductAssetUrl,
  optimizeImageUrl,
  buildResponsiveImageSrcSet
} from '../../services/productImageManagerService';
import {
  isGenericOrPlaceholderImageUrl,
  isSyntheticSpecCardOrPlaceholder,
  isMismatchedProductImageUrl,
  markBrokenExternalImageUrl,
  isBrokenExternalImageUrl,
  normalizeVisualQueryKey,
  resolveLocalMirroredImageUrl
} from '../../utils/imageUrlUtils';
import { deterministicOverrideImageFor, deterministicVariantFor, isDeterministicVariantUrl, deterministicCategoryFor, deterministicVariantPoolForCategory, claimPageImageCandidates, releasePageImageClaims, isPageImageClaimedByOther, claimPageImage } from '../../utils/deterministicImageMap';
import bundledHeroLogistics from '../../assets/images/b2b_global_logistics_hero_1795156803921.webp';
import bundledFactoryMachinery from '../../assets/images/b2b_factory_machinery_hero_1795156798466.webp';
import bundledBulkAgri from '../../assets/images/b2b_bulk_trade_hero_1795156798871.webp';
import bundledCoalMineral from '../../assets/images/regenerated_image_1794231796775.jpg';

interface SafeImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  src: string | undefined;
  alt?: string;
  fallbackSrc?: string;
  className?: string;
  imgClassName?: string;
  category?: string;
  productId?: string;
  productTitle?: string;
  supplierName?: string;
  origin?: string;
  imageIndex?: number;
  totalImages?: number;
  isThumbnail?: boolean;
  priority?: boolean;
  targetWidth?: number;
  type?: 'product' | 'logo' | 'avatar' | 'category' | 'rfq';
  disableLiveUpload?: boolean;
  enableAdminImageEdit?: boolean;
  onAdminOpenTarget?: () => void;
  siteLocationLabel?: string;
  onExhaustedFallback?: () => void;
}

export const optimizeUnsplashUrl = (
  url: string,
  options: { width?: number; quality?: number; isThumbnail?: boolean } = {}
) => {
  return optimizeImageUrl(url, options);
};

// Module-level shared status caches (prevents duplicate fade flashes & broken URL retries)
const LOADED_IMAGE_URLS = new Set<string>();
const FAILED_IMAGE_URLS = new Set<string>();

function checkIsAdminLiveEditActive(): boolean {
  if (typeof window === 'undefined') return false;
  if (isIncognitoCheckMode()) return false;
  try {
    const liveMode = localStorage.getItem('th_live_edit_mode') === 'true';
    if (!liveMode) return false;
    const rawUser = localStorage.getItem('th_verified_otp_session_v5_strict_admin');
    if (!rawUser) return false;
    const parsed = JSON.parse(rawUser);
    if (!parsed || typeof parsed !== 'object') return false;
    const email = String(parsed.email || '').trim().toLowerCase();
    const isRootAdminEmail =
      email === 'yr943334@gmail.com' ||
      email === 'sankalprajput15@gmail.com';
    return Boolean(
      isRootAdminEmail &&
        parsed.role === 'ADMIN' &&
        parsed.isVerifiedAdmin === true &&
        parsed.otpVerified === true &&
        typeof parsed.token === 'string' &&
        parsed.token.trim().length >= 8
    );
  } catch {
    return false;
  }
}

// Shared singleton listener hub so 50+ cards only register ONE set of window listeners
const overrideSubscribers = new Set<() => void>();
const liveModeSubscribers = new Set<(active: boolean) => void>();
const adminAuthSubscribers = new Set<(active: boolean) => void>();
let cachedLiveMode = typeof window !== 'undefined' ? checkIsAdminLiveEditActive() : false;
let cachedStrictAdmin = typeof window !== 'undefined' ? isStrictAdminSessionActive() : false;
let hubInitialized = false;
let pendingOverrideFlush = false;

function scheduleOverrideSubscriberFlush() {
  if (pendingOverrideFlush) return;
  pendingOverrideFlush = true;
  queueMicrotask(() => {
    pendingOverrideFlush = false;
    overrideSubscribers.forEach(cb => cb());
  });
}

function initSafeImageGlobalHub() {
  if (hubInitialized || typeof window === 'undefined') return;
  hubInitialized = true;

  if (!productImageManagerService.isHydrated()) {
    productImageManagerService.ensureHydrated().then(() => {
      FAILED_IMAGE_URLS.clear();
      scheduleOverrideSubscriberFlush();
    }).catch(() => {});
  }

  const notifyOverrides = () => {
    FAILED_IMAGE_URLS.clear();
    scheduleOverrideSubscriberFlush();
  };
  const notifyLiveMode = () => {
    cachedLiveMode = checkIsAdminLiveEditActive();
    liveModeSubscribers.forEach(cb => cb(cachedLiveMode));
  };

  const notifyAuthChanged = () => {
    cachedStrictAdmin = isStrictAdminSessionActive();
    adminAuthSubscribers.forEach(cb => cb(cachedStrictAdmin));
    notifyLiveMode();
    notifyOverrides();
  };

  window.addEventListener(PRODUCT_IMAGE_SAVED_EVENT, notifyOverrides);
  window.addEventListener('tradeheaven_product_images_updated', notifyOverrides);
  window.addEventListener('tradeheaven_products_updated', notifyOverrides);
  window.addEventListener('tradeheaven:image-saved-to-storage', notifyOverrides);
  window.addEventListener('storage', notifyAuthChanged);
  window.addEventListener('tradeheaven_live_edit_mode_changed', notifyLiveMode);
  window.addEventListener('tradeheaven_auth_changed', notifyAuthChanged);

  // Automatic 60-second background sweep disabled to prevent continuous re-renders and network writes
}

export const SafeImage: React.FC<SafeImageProps> = ({
  src,
  alt,
  fallbackSrc,
  className = '',
  imgClassName = '',
  category,
  productId,
  productTitle,
  supplierName,
  origin,
  imageIndex,
  totalImages,
  isThumbnail,
  priority = false,
  targetWidth,
  type = 'product',
  disableLiveUpload = false,
  enableAdminImageEdit,
  onAdminOpenTarget,
  siteLocationLabel,
  onExhaustedFallback,
  loading: callerLoading,
  decoding: callerDecoding,
  fetchPriority: callerFetchPriority,
  onLoad: callerOnLoad,
  onError: callerOnError,
  style: callerStyle,
  ...props
}) => {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [attemptIndex, setAttemptIndex] = useState<number>(0);
  const [hasError, setHasError] = useState<boolean>(false);
  const hasErrorRef = useRef<boolean>(false);
  hasErrorRef.current = hasError;
  const [isLiveUploadActive, setIsLiveUploadActive] = useState<boolean>(() => {
    initSafeImageGlobalHub();
    return cachedLiveMode;
  });
  const [isVerifiedAdminActive, setIsVerifiedAdminActive] = useState<boolean>(() => {
    initSafeImageGlobalHub();
    return cachedStrictAdmin;
  });
  const [showLiveUploadModal, setShowLiveUploadModal] = useState<boolean>(false);
  const [isUploadingFile, setIsUploadingFile] = useState<boolean>(false);
  const [beforeImageUrl, setBeforeImageUrl] = useState<string>('');
  const [afterImageUrl, setAfterImageUrl] = useState<string>('');
  const [customUrlInput, setCustomUrlInput] = useState<string>('');
  const [uploadStatusMsg, setUploadStatusMsg] = useState<string>('');
  const [visualPool, setVisualPool] = useState<string[]>([]);
  const visualFetchedKeyRef = useRef<string>('');

  const resolvedAlt = useMemo(() => {
    return getAutoAltText({
      alt,
      title: productTitle || (typeof props.title === 'string' ? props.title : undefined),
      category,
      supplierName,
      type,
      index: imageIndex,
      total: totalImages,
      isThumbnail
    });
  }, [alt, productTitle, props.title, category, supplierName, type, imageIndex, totalImages, isThumbnail]);

  const isLogoOrAvatar = useMemo(() => {
    if (type === 'logo' || type === 'avatar') return true;
    if (type === 'product' || type === 'rfq' || type === 'category' || type === 'supplier' || supplierName) return false;
    if (productId || productTitle) return false;
    const lowerSrc = (src || '').toLowerCase();
    const lowerAlt = (resolvedAlt || alt || '').toLowerCase();
    return (
      (lowerSrc.includes('logo') || lowerAlt.includes('logo') || lowerSrc.includes('avatar') || lowerAlt.includes('avatar')) &&
      !supplierName &&
      type !== 'supplier'
    );
  }, [src, alt, resolvedAlt, type, productId, productTitle, supplierName]);

  const [overrideVersion, setOverrideVersion] = useState(0);
  const prevEffectiveSrcRef = useRef<string | undefined>(
    productImageManagerService.resolveImageSrc({
      src,
      productId,
      productTitle: isLogoOrAvatar ? undefined : productTitle,
      category: isLogoOrAvatar ? undefined : category,
      imageIndex
    })
  );

  useEffect(() => {
    initSafeImageGlobalHub();

    const checkRefresh = () => {
      const nextEffective = productImageManagerService.resolveImageSrc({
        src,
        productId,
        productTitle: isLogoOrAvatar ? undefined : productTitle,
        category: isLogoOrAvatar ? undefined : category,
        imageIndex
      });
      if (nextEffective !== prevEffectiveSrcRef.current) {
        prevEffectiveSrcRef.current = nextEffective;
        setAttemptIndex(0);
        setHasError(false);
        setOverrideVersion(v => v + 1);
      } else if (hasErrorRef.current) {
        setAttemptIndex(0);
        setHasError(false);
        setOverrideVersion(v => v + 1);
      }
    };

    const handleLive = (active: boolean) => setIsLiveUploadActive(active);
    const handleAdminAuth = (active: boolean) => setIsVerifiedAdminActive(active);

    overrideSubscribers.add(checkRefresh);
    liveModeSubscribers.add(handleLive);
    adminAuthSubscribers.add(handleAdminAuth);
    // Catch any override hydration that completed between initial render and effect mount
    checkRefresh();
    return () => {
      overrideSubscribers.delete(checkRefresh);
      liveModeSubscribers.delete(handleLive);
      adminAuthSubscribers.delete(handleAdminAuth);
    };
  }, [src, productId, productTitle, category, imageIndex, isLogoOrAvatar]);

  const optimalWidth = useMemo(() => {
    if (targetWidth && targetWidth > 0) return targetWidth;
    if (type === 'avatar' || type === 'logo') return 160;
    if (isThumbnail || type === 'category') return 240;
    if (priority) return 960;
    return 480;
  }, [targetWidth, isThumbnail, type, priority]);

  const effectiveSrc = useMemo(
    () =>
      productImageManagerService.resolveImageSrc({
        src,
        productId,
        productTitle: isLogoOrAvatar ? undefined : productTitle,
        category: isLogoOrAvatar ? undefined : category,
        imageIndex
      }),
    [src, productId, productTitle, category, imageIndex, isLogoOrAvatar, overrideVersion]
  );

  const hasManualOverride = useMemo(
    () => productImageManagerService.isManualOverride(productId, isLogoOrAvatar ? undefined : productTitle),
    [productId, productTitle, isLogoOrAvatar, overrideVersion]
  );

  const rawCandidates = useMemo(() => {
    // VARIANT LOOKUP: mapped category => seeded same-category variant per
    // product/supplier (unique cards, no head collapse). A src already in
    // the category variant pool (allocated upstream against the homepage
    // used-set) is kept; stale overrides outside the pool never resurface.
    if (!isLogoOrAvatar) {
      const subject = `${productTitle || ''} ${category || ''}`;
      const fixed = deterministicOverrideImageFor(subject);
      if (fixed) {
        const allocated = src && isDeterministicVariantUrl(subject, src) ? src : null;
        const variant = allocated || deterministicVariantFor(subject, `${productId || ''}:${productTitle || ''}:${supplierName || ''}`) || fixed;
        const cat = deterministicCategoryFor(subject);
        const pool = cat ? deterministicVariantPoolForCategory(cat) : [];
        // Fall through the whole same-category pool before placeholder:
        // a single broken variant must never blank the card when the
        // category pool has loadable matched images.
        return [optimizeImageUrl(variant, { width: optimalWidth, isThumbnail }), variant, fixed, ...pool, bundledBulkAgri, bundledHeroLogistics].filter((v, i, a) => v && !FAILED_IMAGE_URLS.has(v) && a.indexOf(v) === i);
      }
    }
    const list: string[] = [];
    const lowerSupplier = (supplierName || '').toLowerCase();
    const pid = (productId || '').trim();

    const pushCandidateWithRawFallback = (rawCandidate: string, optCandidate: string) => {
      if (optCandidate && !list.includes(optCandidate)) {
        list.push(optCandidate);
      }
      if (rawCandidate && !rawCandidate.startsWith('data:')) {
        const cleanRaw = rawCandidate.startsWith('/') ? (rawCandidate.split('?')[0] || rawCandidate) : rawCandidate;
        if (cleanRaw && cleanRaw !== optCandidate && !list.includes(cleanRaw)) {
          list.push(cleanRaw);
        }
        if (rawCandidate !== cleanRaw && rawCandidate !== optCandidate && !list.includes(rawCandidate)) {
          list.push(rawCandidate);
        }
        const isOwnUploadHost = /^https?:\/\/(?:www\.)?tradeheaven\.net\/assets\/uploads\//i.test(cleanRaw);
        if (/^https?:\/\//i.test(cleanRaw) && !isOwnUploadHost && !cleanRaw.includes('/api/v1/products/proxy-image')) {
          const proxiedUrl = `/api/v1/products/proxy-image?url=${encodeURIComponent(cleanRaw)}`;
          if (!list.includes(proxiedUrl)) {
            list.push(proxiedUrl);
          }
        }
      }
    };

    const isBlockedAdminUploadUrl = (url: string): boolean => {
      const u = String(url || '').toLowerCase();
      return (
        u.includes('/assets/aistudio/') ||
        u.includes('whatsapp_image') ||
        u.includes('cat-whatsapp') ||
        u.includes('screenshot_') ||
        u.includes('img_2026') ||
        /image00[1-5]/i.test(u) ||
        u.includes('cat-image00') ||
        u.includes('diwali-offer-banner-mail') ||
        u.includes('gemini_generated_image') ||
        u.includes('cat-gemini') ||
        u.includes('tradeheaven_317b5f4c') ||
        u.includes('agricultural_rice_husk_powder') ||
        u.includes('cat-agricultural-rice') ||
        u.includes('leather_belt_') ||
        u.includes('sidath-vimukthi') ||
        u.includes('jocelyn-morales') ||
        u.includes('kristy-an-ahfp3') ||
        u.includes('security_alert') ||
        u.includes('gmail_-') ||
        u.includes('lars_barnhart') ||
        u.includes('trade_heaven_agreement') ||
        u.includes('doc-2026') ||
        u.includes('en590-10ppm-jp54-refined-petroleum-p--1795610446999') ||
        u.includes('auto-jet-fuel-vs-oil-prices-02e400533d01') ||
        u.includes('auto-bulk-espo-blend-crude-oil-china-orig-6dff2a20dd5a') ||
        u.includes('auto-diesel-fuel-oil-tank-86a013b06229') ||
        u.includes('auto-diesel-fuel-oil-tank-38bbfdd6d5c6') ||
        u.includes('auto-diesel-fuel-oil-a018a0989e94') ||
        u.includes('auto-diesel-fuel-oil-15bb6eb7c466') ||
        u.includes('auto-diesel-fuel-oil-2e213d6e05db') ||
        u.includes('auto-diesel-fuel-oil-319b5de9c01a') ||
        u.includes('auto-diesel-fuel-oil-4be6c386929c') ||
        u.includes('auto-diesel-fuel-oil-5224a70eeda4') ||
        u.includes('auto-diesel-fuel-oil-ad6b43dab508') ||
        u.includes('auto-diesel-fuel-oil-bca25cdb70fe') ||
        u.includes('auto-diesel-fuel-oil-caab83a164c5') ||
        u.includes('auto-diesel-fuel-oil-e3220552bca8') ||
        u.includes('auto-diesel-fuel-oil-135e5b2b2966') ||
        u.includes('trade-heaven-automotive-diesel-fuel-en590-10ppm-u-249dc454be31') ||
        u.includes('trade-heaven-automotive-diesel-fuel-en590-10ppm-u-6cac7882373c') ||
        u.includes('trade-heaven-automotive-diesel-fuel-en590-10ppm-u-eccbdde49c37') ||
        u.includes('trade-heaven-espo-crude-oil-ocean-tanker-077c9b5aa27f') ||
        u.includes('auto-buyers-en590-export-5ed5912bd0ba') ||
        u.includes('auto-buyers-en590-iso-9001-sgs-inspected--07ea79426791') ||
        u.includes('trade-heaven-en590-10ppm-diesel-557e6404dde4') ||
        u.includes('trade-heaven-en590-10ppm-diesel-fuel-refinery-c982e42853df') ||
        u.includes('trade-heaven-en590-10ppm-ultra-low-sulfur-diesel-4-1795601622218') ||
        u.includes('trade-heaven-standard-fuel-grade-en590-d2-gas-oil-1bf5f221b54c')
      );
    };

    const isCrossCompanyAsset = (url: string): boolean => {
      if (isBlockedAdminUploadUrl(url)) return true;
      const u = url.toLowerCase();
      // Trust server-verified local uploads (excluding blocked admin-uploaded files above)
      if (u.startsWith('/assets/uploads/') || u.startsWith('https://tradeheaven.net/assets/uploads/') || u.startsWith('http://tradeheaven.net/assets/uploads/')) return false;
      return isMismatchedProductImageUrl(url, productTitle || alt, category);
    };

    const manualMirrored =
      hasManualOverride &&
      effectiveSrc &&
      typeof effectiveSrc === 'string' &&
      effectiveSrc.trim() &&
      !isBlockedAdminUploadUrl(effectiveSrc)
        ? resolveLocalMirroredImageUrl(effectiveSrc.trim())
        : '';
    const optManualEff =
      manualMirrored && !isBlockedAdminUploadUrl(manualMirrored) && !isGenericOrPlaceholderImageUrl(manualMirrored) && !isSyntheticSpecCardOrPlaceholder(manualMirrored)
        ? manualMirrored.startsWith('data:image/')
          ? manualMirrored
          : optimizeImageUrl(manualMirrored, { width: optimalWidth, isThumbnail })
        : '';

    if (optManualEff) {
      pushCandidateWithRawFallback(manualMirrored, optManualEff);
    }

    if (
      !optManualEff &&
      effectiveSrc &&
      typeof effectiveSrc === 'string' &&
      effectiveSrc.trim() &&
      !isGenericOrPlaceholderImageUrl(effectiveSrc.trim()) &&
      !isSyntheticSpecCardOrPlaceholder(effectiveSrc.trim()) &&
      !isCrossCompanyAsset(effectiveSrc.trim()) &&
      !productImageManagerService.isUrlReplacedOrDeleted(effectiveSrc.trim(), productId, isLogoOrAvatar ? undefined : productTitle)
    ) {
      const mirroredEff = resolveLocalMirroredImageUrl(effectiveSrc.trim());
      const optEff = mirroredEff.startsWith('data:image/')
        ? mirroredEff
        : optimizeImageUrl(mirroredEff, { width: optimalWidth, isThumbnail });
      pushCandidateWithRawFallback(mirroredEff, optEff);
    }

    // If the override entry has a non-alicdn external sourceUrl, push it as fallback (skip alicdn.com which returns HTTP 429)
    const ovRecord = pid ? (productImageManagerService.getState().overrides?.[pid] as any) : undefined;
    const ovSourceUrl = typeof ovRecord?.sourceUrl === 'string' ? ovRecord.sourceUrl.trim() : '';
    const isRateLimitedAlicdn = /(?:^|\.)alicdn\.com\//i.test(ovSourceUrl);
    if (ovSourceUrl && /^https?:\/\//i.test(ovSourceUrl) && !isRateLimitedAlicdn && !list.includes(ovSourceUrl)) {
      list.push(ovSourceUrl);
      const proxiedSource = `/api/v1/products/proxy-image?url=${encodeURIComponent(ovSourceUrl)}`;
      if (!list.includes(proxiedSource)) {
        list.push(proxiedSource);
      }
    }
    const ovMasterUrl = typeof ovRecord?.masterUrl === 'string' ? ovRecord.masterUrl.trim() : '';
    if (ovMasterUrl && ovMasterUrl.startsWith('/assets/uploads/') && !isBlockedAdminUploadUrl(ovMasterUrl) && !list.includes(ovMasterUrl)) {
      list.push(ovMasterUrl);
    }

    const hasLocalUploadEffective =
      Boolean(effectiveSrc) &&
      typeof effectiveSrc === 'string' &&
      (effectiveSrc.trim().startsWith('/assets/uploads/') ||
        /^https?:\/\/(?:www\.)?tradeheaven\.net\/assets\/uploads\//i.test(effectiveSrc.trim())) &&
      !isGenericOrPlaceholderImageUrl(effectiveSrc.trim()) &&
      !isSyntheticSpecCardOrPlaceholder(effectiveSrc.trim());

    if (
      !optManualEff &&
      !hasLocalUploadEffective &&
      src &&
      typeof src === 'string' &&
      src.trim() &&
      src.trim() !== (effectiveSrc || '').trim() &&
      !isGenericOrPlaceholderImageUrl(src.trim()) &&
      !isSyntheticSpecCardOrPlaceholder(src.trim()) &&
      !isCrossCompanyAsset(src.trim()) &&
      !productImageManagerService.isUrlReplacedOrDeleted(src.trim(), productId, isLogoOrAvatar ? undefined : productTitle)
    ) {
      const mirroredRawSrc = resolveLocalMirroredImageUrl(src.trim());
      const optRawSrc = mirroredRawSrc.startsWith('data:image/')
        ? mirroredRawSrc
        : optimizeImageUrl(mirroredRawSrc, { width: optimalWidth, isThumbnail });
      pushCandidateWithRawFallback(mirroredRawSrc, optRawSrc);
    }

    if (!optManualEff && !hasLocalUploadEffective) {
      if (pid.startsWith('prod-leather-belt-')) {
        const leatherBeltPrimary = '/assets/uploads/trade-heaven-custom-private-label-full-grain-cowh-a43b7b7269e6.webp';
        if (!list.includes(leatherBeltPrimary)) list.push(leatherBeltPrimary);
      } else if (pid.startsWith('prod-exc-')) {
        const heavyMachinery = '/assets/uploads/trade-heaven-heavy-duty-hydraulic-crawler-excavat-28186b7115be.webp';
        if (!list.includes(heavyMachinery)) list.push(heavyMachinery);
      }
    }

    if (
      !optManualEff &&
      fallbackSrc &&
      typeof fallbackSrc === 'string' &&
      fallbackSrc.trim() &&
      !isGenericOrPlaceholderImageUrl(fallbackSrc.trim()) &&
      !isCrossCompanyAsset(fallbackSrc.trim())
    ) {
      const mirroredFb = resolveLocalMirroredImageUrl(fallbackSrc.trim());
      const optFb = mirroredFb.startsWith('data:image/')
        ? mirroredFb
        : optimizeImageUrl(mirroredFb, { width: optimalWidth, isThumbnail });
      pushCandidateWithRawFallback(mirroredFb, optFb);
    }

    if (!isLogoOrAvatar && !optManualEff && visualPool.length > 0) {
      const seedStr = String(productId || imageIndex || productTitle || '');
      let offset = 0;
      if (seedStr && visualPool.length > 1) {
        let hash = 0;
        for (let i = 0; i < seedStr.length; i++) {
          hash = (hash * 31 + seedStr.charCodeAt(i)) >>> 0;
        }
        offset = hash % visualPool.length;
      }
      for (let i = 0; i < visualPool.length; i++) {
        const rawVUrl = visualPool[(i + offset) % visualPool.length];
        if (!rawVUrl || isGenericOrPlaceholderImageUrl(rawVUrl) || isCrossCompanyAsset(rawVUrl)) continue;
        const mirroredVUrl = resolveLocalMirroredImageUrl(rawVUrl);
        const optVUrl = mirroredVUrl.startsWith('/assets/uploads/')
          ? optimizeImageUrl(mirroredVUrl, { width: optimalWidth, isThumbnail })
          : mirroredVUrl;
        pushCandidateWithRawFallback(mirroredVUrl, optVUrl);
      }
    }

    // Always append a guaranteed-on-disk subject-matched local photo as final fallback so images never fail across fresh Chrome windows
    if (!isLogoOrAvatar && (type === 'product' || type === 'rfq' || type === 'category' || Boolean(productId || productTitle))) {
      const subjectText = `${productId || ''} ${productTitle || ''} ${category || ''} ${alt || ''}`.toLowerCase();
      const AGRO_PRODUCE_RX =
        /\b(potato|potatoes|sweet\s*potato|vegetables?|produce|iqf|frozen\s*(?:food|veg|vegetable|vegetables|potato|potatoes|fruit|fruits|fries)|french\s*fries|onion|onions|tomato|tomatoes|carrot|carrots|ginger|garlic|mango|banana|apple|orange|lemon|citrus|pulses?|lentils?|chickpeas?|beans?|peas?|yam|cassava|mushroom|cashew|wheat|soybean|coffee|sugar|agro|agricult|food|corn|maize|nuts?|fruits?|seeds?|tea|cocoa|bamboo|jam|broccoli|avocado)\b/;
      const EXPLICIT_MACHINERY_RX =
        /\b(machin|cnc|weld|excavator|pump|valve|motor|compressor|tractor|crane|generator|genset|turbine|peeler|slicer|harvester|production\s*line|processing\s*line)\b/;
      const pickPoolItem = (pool: string[]): string => {
        if (pool.length === 1) return pool[0];
        const key = String(productId || imageIndex || productTitle || alt || '');
        let h = 2166136261 >>> 0;
        for (let i = 0; i < key.length; i++) {
          h ^= key.charCodeAt(i);
          h = Math.imul(h, 16777619) >>> 0;
        }
        return pool[h % pool.length];
      };
      let verifiedRealFallback: string = bundledHeroLogistics;
      if (/(?:germanium[^.]*\b(?:lens|lenses|aspheric|optical|optics|window|dome)\b|\b(?:lens|lenses|aspheric|infrared\s+optical|precision\s+optics)\b[^.]*germanium)/.test(subjectText)) {
        verifiedRealFallback = '/assets/uploads/trade-heaven-infrared-optical-germanium-lens-blan-b29b5ea2a3c5.webp';
      } else if (/germanium|gecl4/.test(subjectText)) {
        verifiedRealFallback = '/assets/uploads/auto-ultra-pure-germanium-dioxide-geo2-1795631518741.jpg';
      } else if (/\b(?:jam|marmalade|fruit\s*spread)\b/.test(subjectText)) {
        verifiedRealFallback = pickPoolItem(['/assets/uploads/cat-jam-iso-9001-sgs-inspected-batch-56e0c633c350.jpg']);
      } else if (/rice\s*husk|briquet/.test(subjectText)) {
        verifiedRealFallback = '/assets/uploads/auto-rice-husk-briquettes-at-best-price-i-7adc22a5f71f.jpg';
      } else if (/crab|lobster/.test(subjectText)) {
        verifiedRealFallback = '/assets/uploads/auto-seafood-fresh-and-frozen-lobster-fro-e9d3f58876a0.jpg';
      } else if (/icumsa|\bsugar\b/.test(subjectText)) {
        verifiedRealFallback = '/assets/uploads/trade-heaven-icumsa-45-refined-white-cane-sugar-d-e0e68da017f5.webp';
      } else if (/coffee|arabica|robusta/.test(subjectText)) {
        verifiedRealFallback = '/assets/uploads/trade-heaven-arabica-robusta-green-coffee-beans-e--1795631518741.webp';
      } else if (/\burea\b/.test(subjectText)) {
        verifiedRealFallback = '/assets/uploads/trade-heaven-urea-46-prilled-granular-agricultura-010e7093a7b3.webp';
      } else if (/caustic|sodium\s*hydroxide/.test(subjectText)) {
        verifiedRealFallback = '/assets/uploads/trade-heaven-caustic-soda-pearls-flakes-99-sodium-039bcbdd25a9.webp';
      } else if (/cement|clinker/.test(subjectText)) {
        verifiedRealFallback = '/assets/uploads/trade-heaven-portland-cement-opc-42-5n-42-5r-bulk-c0f00c041ee1.webp';
      } else if (/copper\s*cathode|electrolytic\s*copper/.test(subjectText)) {
        verifiedRealFallback = '/assets/uploads/cat-electrolytic-copper-cathodes-592fd29670c1.webp';
      } else if (/jet\s*a-?1|aviation\s*(?:turbine\s*)?fuel/.test(subjectText)) {
        verifiedRealFallback = '/assets/uploads/cat-aviation-turbine-fuel-jet-a-1-astm-d-2a21a5bd19d4.webp';
      } else if (/vanilla|pod|bean|extract|spice/.test(subjectText)) {
        verifiedRealFallback = pickPoolItem([
          '/assets/uploads/auto-gourmet-grade-a-madagascar-bourbon-v-740e336d72f4.jpg',
          '/assets/uploads/auto-gourmet-grade-a-madagascar-bourbon-v-91a4a8e3bfe3.jpg'
        ]);
      } else if (/kettle|teapot|coffee\s*maker/.test(subjectText)) {
        verifiedRealFallback = '/assets/uploads/trade-heaven-hotel-guest-electric-water-kettle-30c6e33b021e.webp';
      } else if (/sunflower|cooking\s*oil|edible\s*oil|olive\s*oil|palm\s*oil|coconut\s*oil|biodiesel/.test(subjectText)) {
        verifiedRealFallback = pickPoolItem([
          '/assets/uploads/auto-crude-refined-sunflower-oil-continuo-9f2112e320ba.jpg',
          '/assets/uploads/trade-heaven-refined-sunflower-oil-rfso-biodiesel-186c16234175.webp'
        ]);
      } else if (/shrimp|seafood|fish|lobster|crab|salmon|prawn/.test(subjectText)) {
        verifiedRealFallback = '/assets/uploads/auto-high-quality-frozen-vannamei-shrimp--c9baf33d336a.jpg';
      } else if (/rice|basmati|grain|flour/.test(subjectText)) {
        verifiedRealFallback = pickPoolItem([
          '/assets/uploads/auto-1121-xxl-steam-basmati-rice-293606c7efac.webp',
          '/assets/uploads/auto-1121-xxl-steam-basmati-rice-36df390ed963.webp',
          '/assets/uploads/auto-indian-basmati-rice-1121-extra-long--0a6f22b49b02.webp',
          '/assets/uploads/auto-vietnamese-jasmine-rice-st25-white-r-0f67d23a3c70.jpg'
        ]);
      } else if (AGRO_PRODUCE_RX.test(subjectText) && !EXPLICIT_MACHINERY_RX.test(subjectText)) {
        verifiedRealFallback = bundledBulkAgri;
      } else if (/patio\s*door|french.*door|hurricane.*door|door|window|brick|rebar|cement|concrete|construction|building|tile|marble|granite|glass|pipe|paper|wood|timber|chipper/.test(subjectText)) {
        verifiedRealFallback = pickPoolItem([
          '/assets/uploads/cat-building-construction-materials-d7691c70468c-1795702231440.webp',
          '/assets/uploads/trade-heaven-crushed-stone-aggregate-washed-gravel-53324d024f35.webp',
          bundledHeroLogistics
        ]);
      } else if (/pool|swim|spa|gunite|earthwork/.test(subjectText)) {
        verifiedRealFallback = pickPoolItem([
          '/assets/uploads/trade-heaven-custom-luxury-swimming-pool-waterfalls-9d2430f5495f.webp',
          '/assets/uploads/trade-heaven-geometric-luxury-swimming-pool-spa-400d128e97aa.webp'
        ]);
      } else if (/\bcoal\b|anthracite|coking/.test(subjectText)) {
        verifiedRealFallback = pickPoolItem([
          '/assets/uploads/auto-coal-edible-oils-commodities-c6f89aee2b97-1795436178651.webp',
          bundledCoalMineral
        ]);
      } else if (/jade|nephrite|cabochon|\bgold\b|bullion|dore|nugget|prod-au-|rfq-au-/.test(subjectText)) {
        verifiedRealFallback = '/assets/uploads/trade-heaven-natural-hand-polished-black-jade-cabochon-030ac4d9198d.webp';
      } else if (/diesel|fuel|en590|en\s*590|jet\s*a1|petrol|crude|espo|lng|lpg|gasoline|bitumen|petroleum/.test(subjectText)) {
        verifiedRealFallback = pickPoolItem([
          '/assets/uploads/cat-high-purity-en590-diesel-sourced-f-5bfc8ea6df2d.webp',
          '/assets/uploads/cat-gsp-energy-bulk-en590-gas-oil-and--8371f5ca0faa.webp',
          '/assets/uploads/trade-heaven-en590-10ppm-jp54-refined-petroleum-p-d27feb94e9b4.webp',
          '/assets/uploads/trade-heaven-refinery-direct-bulk-en590-diesel-je-3d8636f06b1f.webp',
          '/assets/uploads/auto-en590-10ppm-diesel-fuel-bulk-exporte-04e46d9549df.jpg',
          '/assets/uploads/auto-large-stationary-fuel-storage-tanks--dcf305e5a5af.jpg',
          '/assets/uploads/auto-en590-10ppm-diesel-fuel-bulk-exporte-7d4be968b6c6.jpg',
          '/assets/uploads/trade-heaven-en590-10ppm-ultra-low-sulfur-diesel-2-1795601598461.webp',
          '/assets/uploads/auto-altona-oil-refinery-2-9a5e8d9f9e05.jpg'
        ]);
      } else if (/(?:solar|battery|lithium|\bess\b|renewable\s*energy|clean\s*energy|inverter|photovoltaic|solar\s*panel|monocryst|\bpv\b)/.test(subjectText)) {
        verifiedRealFallback = pickPoolItem([
          '/assets/uploads/auto-renewable-energy-solar-104de63a5ca6-1795371605066.webp',
          '/assets/uploads/trade-heaven-lithium-iron-phosphate-lifepo4-batte-849f49dc0b88.webp'
        ]);
      } else if (
        /\b(automotive|vehicle|sedan|suv|motorsport|tire|tyre|brake)\b/.test(subjectText) &&
        !/\b(pool|excavation|sewer|clearing|vegetable|slicing|aggregate|gravel|lounger|conveyor|scraper)\b/.test(subjectText)
      ) {
        verifiedRealFallback = '/assets/uploads/category-automotive-ev.jpg';
      } else if (/textile|apparel|fabric|garment|cotton|silk|yarn|saree|leather|clothing|shirt|jacket|denim|embroid/.test(subjectText)) {
        verifiedRealFallback = pickPoolItem([
          '/assets/uploads/auto-after-textiles-garments-fabrics-fb8fc8da50d5.jpg',
          '/assets/uploads/trade-heaven-custom-private-label-full-grain-cowh-a43b7b7269e6.webp'
        ]);
      } else if (/semiconductor|microchip|silicon|pcb|circuit|electronic|chip|led|cable|sensor|server/.test(subjectText)) {
        verifiedRealFallback = '/assets/uploads/auto-custom-flexible-rigid-pcb-manufactur-1c8d5d08f584.jpg';
      } else if (/chemical|polymer|hdpe|ldpe|resin|petrochemical|solvent|acid|urea|fertilizer|plastic|pvc/.test(subjectText)) {
        verifiedRealFallback = pickPoolItem([
          '/assets/uploads/category-chemicals-polymers.jpg',
          '/assets/uploads/trade-heaven-urea-46-prilled-granular-agricultura-2d1c2b80f34e.webp',
        ]);
      } else if (/glove|medical|surgical|pharma|hospital|mask|syringe|diagnostic|mri|health/.test(subjectText)) {
        verifiedRealFallback = '/assets/uploads/auto-medical-diagnostic-supplies-091372446a61.jpg';
      } else if (/steel|metal|alumin|copper|iron|alloy|coil|wire|scrap|ingot|cathode|zinc|nickel/.test(subjectText)) {
        verifiedRealFallback = pickPoolItem([
          '/assets/uploads/auto-copper-wire-scrap-d9db2a79d9d1.jpg',
          '/assets/uploads/trade-heaven-certified-copper-wire-scrap-millberr-0b794fe068fa.webp',
        ]);
      } else if (EXPLICIT_MACHINERY_RX.test(subjectText) || /\b(industrial|equipment)\b/.test(subjectText)) {
        verifiedRealFallback = pickPoolItem([
          '/assets/uploads/category-machinery-industrial.jpg',
          '/assets/uploads/auto-machinery-industrial-equipment-0730d685a807.webp',
          '/assets/uploads/trade-heaven-heavy-duty-hydraulic-crawler-excavat-28186b7115be.webp'
        ]);
      }
      if (verifiedRealFallback && !list.includes(verifiedRealFallback)) {
        list.push(verifiedRealFallback);
      }

      // Append Vite-bundled guaranteed fallback so even if remote /assets/uploads/ is absent, cards NEVER drop to empty <Package /> icons
      let bundledFallback: string = bundledHeroLogistics;
      if (AGRO_PRODUCE_RX.test(subjectText) || /rice|basmati|grain|wheat|cashew|soy|agro|food|sugar|spice|vanilla|jam|tea|cocoa|bamboo|edible\s*oil|cooking\s*oil|sunflower/.test(subjectText)) {
        bundledFallback = bundledBulkAgri;
      } else if (/\bcoal\b|anthracite|coking|mineral|jade|metal|steel|copper/.test(subjectText)) {
        bundledFallback = bundledCoalMineral;
      } else if (EXPLICIT_MACHINERY_RX.test(subjectText)) {
        bundledFallback = bundledFactoryMachinery;
      }
      if (bundledFallback && !list.includes(bundledFallback)) {
        list.push(bundledFallback);
      }
    }

    // Never return synthetic SVG flash cards or details/spec cards — only real loadable product photos
    return list.filter(
      u => u && !FAILED_IMAGE_URLS.has(u) && !isGenericOrPlaceholderImageUrl(u) && !isSyntheticSpecCardOrPlaceholder(u)
    );
  }, [src, effectiveSrc, fallbackSrc, isLogoOrAvatar, hasManualOverride, visualPool, optimalWidth, isThumbnail, productId, imageIndex, productTitle, category, alt, supplierName, type]);

  // Unique-image system: claim this card's candidates in the page registry.
  // An image already claimed by another mounted card is removed here; the
  // card falls to its next same-category variant, else a unique
  // flag/category placeholder — never a repeat. Logos/avatars exempt.
  const imageClaimOwner = useId();
  const candidates = useMemo(
    () => isLogoOrAvatar
      ? rawCandidates
      : claimPageImageCandidates(
          imageClaimOwner,
          rawCandidates,
          `${productId || ''}:${productTitle || alt || ''}:${supplierName || ''}:${imageIndex || 0}`,
          category || productTitle || alt || 'Trade Heaven',
          origin || ''
        ),
    [rawCandidates, isLogoOrAvatar, imageClaimOwner, productId, productTitle, alt, supplierName, imageIndex, category, origin]
  );
  useEffect(() => () => releasePageImageClaims(imageClaimOwner), [imageClaimOwner]);
  // Before showing a fallback, re-check the registry: another card may have
  // claimed it as its primary since mount. Skip claimed fallbacks so the
  // displayed image stays unique; claim the fallback we do show.
  const nextUniqueAttemptIndex = (from: number): number => {
    if (isLogoOrAvatar) return from + 1;
    for (let i = from + 1; i < candidates.length; i++) {
      if (!isPageImageClaimedByOther(imageClaimOwner, candidates[i])) {
        claimPageImage(imageClaimOwner, candidates[i]);
        return i;
      }
    }
    return candidates.length - 1;
  };

  // Only run background remote image discovery when Admin Live Edit is active and no candidate exists
  useEffect(() => {
    if (!isLiveUploadActive || isLogoOrAvatar) return;
    if (candidates.length > 0 && !hasError) return;
    const headingText = String(productTitle || alt || '').trim();
    if (headingText.length < 3) return;
    const fetchKey = `${productId || ''}::${normalizeVisualQueryKey(headingText, category)}`;
    if (visualFetchedKeyRef.current === fetchKey) return;
    visualFetchedKeyRef.current = fetchKey;

    let cancelled = false;
    void import('../../services/visualProductImageService')
      .then(async ({ fetchVisualProductImages, autoUploadDisplayedProductImage }) => {
        if (cancelled) return;
        const res = await fetchVisualProductImages({
          productName: headingText,
          productId,
          category,
          count: 15
        });
        if (cancelled) return;
        const pool = Array.isArray(res?.pool) && res.pool.length > 0 ? res.pool : res?.images || [];
        const realUrls = pool
          .map(item => String(item?.url || '').trim())
          .filter(u => u && !isGenericOrPlaceholderImageUrl(u) && !isBrokenExternalImageUrl(u));
        if (realUrls.length === 0) return;
        setVisualPool(realUrls);
        setAttemptIndex(0);
        setHasError(false);

        const topUrl = realUrls[0];
        if (topUrl && /^https?:\/\//i.test(topUrl) && (productId || headingText.length >= 3)) {
          const localUrl = await autoUploadDisplayedProductImage({
            imageUrl: topUrl,
            productId,
            productName: headingText,
            category
          });
          if (!cancelled && localUrl && !isGenericOrPlaceholderImageUrl(localUrl)) {
            productImageManagerService.registerAutoSavedImage({
              productId,
              productTitle: productId ? undefined : headingText,
              url: localUrl,
              originalUrl: topUrl
            });
          }
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [isLiveUploadActive, isLogoOrAvatar, candidates.length, hasError, productId, productTitle, alt, category]);

  const primaryCandidate = candidates[0] || '';
  const lastCandidateRef = useRef<string>(primaryCandidate);
  const effectiveAttemptIndex = lastCandidateRef.current !== primaryCandidate ? 0 : attemptIndex;
  const currentCandidate = candidates[effectiveAttemptIndex] || '';

  const currentCandidateBase = currentCandidate ? currentCandidate.split('?')[0] : '';

  const [isLoaded, setIsLoaded] = useState<boolean>(() =>
    Boolean(
      currentCandidate &&
        (LOADED_IMAGE_URLS.has(currentCandidate) ||
          (currentCandidateBase && LOADED_IMAGE_URLS.has(currentCandidateBase)) ||
          currentCandidate.startsWith('data:') ||
          currentCandidate.startsWith('blob:'))
    )
  );

  useEffect(() => {
    if (lastCandidateRef.current !== primaryCandidate) {
      lastCandidateRef.current = primaryCandidate;
      setAttemptIndex(0);
      setHasError(false);
    }
  }, [primaryCandidate]);

  useEffect(() => {
    if (!currentCandidate) {
      setIsLoaded(false);
      return;
    }
    if (
      LOADED_IMAGE_URLS.has(currentCandidate) ||
      (currentCandidateBase && LOADED_IMAGE_URLS.has(currentCandidateBase)) ||
      currentCandidate.startsWith('data:') ||
      currentCandidate.startsWith('blob:')
    ) {
      setIsLoaded(true);
      return;
    }
    const imgEl = imgRef.current;
    if (imgEl && imgEl.complete) {
      if (imgEl.naturalWidth > 0) {
        LOADED_IMAGE_URLS.add(currentCandidate);
        if (currentCandidateBase) LOADED_IMAGE_URLS.add(currentCandidateBase);
        setIsLoaded(true);
      } else {
        FAILED_IMAGE_URLS.add(currentCandidate);
        const isLocalUpload = currentCandidate.startsWith('/assets/uploads/') || currentCandidate.includes('/assets/uploads/');
        if (!isLocalUpload) {
          markBrokenExternalImageUrl(currentCandidate);
        }
        if (effectiveAttemptIndex < candidates.length - 1) {
          setAttemptIndex(nextUniqueAttemptIndex(effectiveAttemptIndex));
        } else {
          setHasError(true);
          onExhaustedFallback?.();
        }
      }
    } else if (!currentCandidate.startsWith('/assets/uploads/')) {
      setIsLoaded((prev) => prev);
    }

    // Fast stall guard: ONLY applies to external third-party URLs (never own /assets/uploads/ photos)
    if (
      /^https?:\/\//i.test(currentCandidate) &&
      !/\/assets\/uploads\//i.test(currentCandidate) &&
      effectiveAttemptIndex < candidates.length - 1
    ) {
      const stallTimer = setTimeout(() => {
        const el = imgRef.current;
        if (el && (!el.complete || el.naturalWidth === 0)) {
          FAILED_IMAGE_URLS.add(currentCandidate);
          setAttemptIndex((prev) => (prev === effectiveAttemptIndex ? nextUniqueAttemptIndex(effectiveAttemptIndex) : prev));
        }
      }, 6500);
      return () => clearTimeout(stallTimer);
    }
  }, [currentCandidate, currentCandidateBase, effectiveAttemptIndex, candidates.length]);

  const handleError = (e: React.SyntheticEvent<HTMLImageElement, Event>) => {
    const imgEl = e.currentTarget;
    if (currentCandidate) {
      FAILED_IMAGE_URLS.add(currentCandidate);
      const isLocalUpload = currentCandidate.startsWith('/assets/uploads/') || currentCandidate.includes('/assets/uploads/');
      if (!isLocalUpload) {
        markBrokenExternalImageUrl(currentCandidate);
      }
    }
    if (effectiveAttemptIndex < candidates.length - 1) {
      setAttemptIndex(nextUniqueAttemptIndex(effectiveAttemptIndex));
    } else {
      if (imgEl && imgEl.dataset.fallbackApplied !== '1') {
        imgEl.dataset.fallbackApplied = '1';
      }
      setHasError(true);
      onExhaustedFallback?.();
    }
    callerOnError?.(e);
  };

  const handleLoad = (e: React.SyntheticEvent<HTMLImageElement, Event>) => {
    if (currentCandidate) {
      LOADED_IMAGE_URLS.add(currentCandidate);
      if (currentCandidateBase) LOADED_IMAGE_URLS.add(currentCandidateBase);
      // Auto-upload & bind displayed product/category/RFQ image ONLY when no override exists yet and primary candidate loaded
      if (
        !isLogoOrAvatar &&
        !hasManualOverride &&
        effectiveAttemptIndex === 0 &&
        (type === 'product' || type === 'rfq' || type === 'category' || Boolean(productId || productTitle))
      ) {
        const resolvedTitle = (productTitle || alt || '').trim();
        const stateOverrides = productImageManagerService.getState()?.overrides || {};
        const pidOv = productId ? (stateOverrides[productId.trim()] || stateOverrides[productId.trim().toLowerCase()]) : undefined;
        const titleOv = resolvedTitle ? (stateOverrides[resolvedTitle] || stateOverrides[resolvedTitle.toLowerCase()]) : undefined;
        if (pidOv?.primary || titleOv?.primary) {
          setHasError(false);
          setIsLoaded(true);
          callerOnLoad?.(e);
          return;
        }

        const cleanCandidate =
          currentCandidate.startsWith('/assets/uploads/') || currentCandidate.startsWith('/src/assets/')
            ? currentCandidate.split('?')[0]
            : currentCandidate;
        const existingPidOverride = productId ? productImageManagerService.getProductImage(productId) : undefined;
        const existingTitleOverride = resolvedTitle ? productImageManagerService.getProductImage(resolvedTitle) : undefined;
        const isAlreadyOwnUploadUrl = (u?: string) =>
          Boolean(
            u &&
              (u.startsWith('/assets/uploads/') ||
                /^https?:\/\/(?:www\.)?tradeheaven\.net\/assets\/uploads\//i.test(u))
          );
        const hasSavedLocalPid = isAlreadyOwnUploadUrl(existingPidOverride);
        const hasSavedLocalTitle = isAlreadyOwnUploadUrl(existingTitleOverride);
        const needsPersistence =
          /^https?:\/\//i.test(cleanCandidate) &&
          !isAlreadyOwnUploadUrl(cleanCandidate) &&
          ((Boolean(productId) && !hasSavedLocalPid) ||
            (!productId && resolvedTitle.length >= 3 && !hasSavedLocalTitle));

        const cleanBasePath = cleanCandidate.split('?')[0];
        const isGenericFallbackAsset =
          /^\/assets\/uploads\/auto-(?:building-construction-materials|agriculture-agro-commodities|electronics-semiconductors|chemicals-allied-products|automotive-electric-vehicles|renewable-energy-solar)-[a-f0-9]+\.webp$/i.test(cleanBasePath);
        if (
          needsPersistence &&
          !isGenericFallbackAsset &&
          !cleanCandidate.startsWith('data:') &&
          !cleanCandidate.startsWith('blob:') &&
          !isGenericOrPlaceholderImageUrl(cleanCandidate) &&
          !isMismatchedProductImageUrl(cleanCandidate, resolvedTitle, category)
        ) {
          const scheduleBackgroundPersist = () => {
            void import('../../services/visualProductImageService')
              .then(({ autoUploadDisplayedProductImage }) =>
                autoUploadDisplayedProductImage({
                  imageUrl: cleanCandidate,
                  productId,
                  productName: resolvedTitle,
                  category
                })
              )
              .then(localUrl => {
                if (
                  localUrl &&
                  !isMismatchedProductImageUrl(localUrl, resolvedTitle, category) &&
                  (productId || resolvedTitle.length >= 3)
                ) {
                  productImageManagerService.registerAutoSavedImage({
                    productId,
                    productTitle: productId ? undefined : (resolvedTitle || undefined),
                    url: localUrl,
                    originalUrl: /^https?:\/\//i.test(cleanCandidate) ? cleanCandidate : undefined
                  });
                }
              })
              .catch(() => {});
          };
          // Defer background mirroring until browser idle so visible images & LCP never compete for network sockets
          if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
            (window as any).requestIdleCallback(scheduleBackgroundPersist, { timeout: 4000 });
          } else {
            setTimeout(scheduleBackgroundPersist, 2000);
          }
        }
      }
    }
    if (e.currentTarget.naturalWidth === 0) {
      setHasError(true);
      onExhaustedFallback?.();
      return;
    }
    setHasError(false);
    setIsLoaded(true);
    callerOnLoad?.(e);
  };

  const handleOpenLiveUploader = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    const overrideEntry = productId ? productImageManagerService.getState().overrides[productId] : undefined;
    setBeforeImageUrl(overrideEntry?.previousPrimary || currentCandidate || src || '');
    setAfterImageUrl(currentCandidate || src || '');
    setCustomUrlInput(currentCandidate || src || '');
    setUploadStatusMsg('');
    setShowLiveUploadModal(true);
  };

  const handleLiveFileSelected = async (file: File) => {
    setIsUploadingFile(true);
    setUploadStatusMsg('Uploading & syncing to server (Incognito ready)...');
    try {
      const oldImgBefore = normalizeProductAssetUrl(currentCandidate || src || '');
      setBeforeImageUrl(oldImgBefore);
      const cleanOldTarget = normalizeProductAssetUrl(src || currentCandidate || '');
      const res = await productImageManagerService.uploadAndAssignImageFile(file, {
        targetFormat: 'webp',
        autoWebpLossless: false,
        quality: 0.82,
        productId: productId || undefined,
        oldUrlToReplace: !productId && cleanOldTarget ? cleanOldTarget : undefined
      });
      if (!productId && cleanOldTarget) {
        await productImageManagerService.replaceImageUrlEverywhere(cleanOldTarget, res.url);
      }
      setHasError(false);
      setAttemptIndex(0);
      FAILED_IMAGE_URLS.clear();
      setAfterImageUrl(res.url);
      setCustomUrlInput(res.url);
      setOverrideVersion(v => v + 1);
      setUploadStatusMsg('Uploaded, old image deleted from server & synced live for all visitors!');
    } catch (err: any) {
      setUploadStatusMsg(err?.message || 'Upload failed');
    } finally {
      setIsUploadingFile(false);
    }
  };

  const handleApplyDirectUrl = async (targetUrl: string) => {
    const clean = normalizeProductAssetUrl(targetUrl);
    if (!clean) return;
    setIsUploadingFile(true);
    setUploadStatusMsg('Applying image & syncing to server...');
    try {
      const oldImgBefore = normalizeProductAssetUrl(currentCandidate || src || '');
      if (oldImgBefore && oldImgBefore !== clean) {
        setBeforeImageUrl(oldImgBefore);
      }
      const cleanOldTarget = normalizeProductAssetUrl(src || currentCandidate || '');
      if (productId) {
        await productImageManagerService.setProductImage(productId, clean);
      } else if (cleanOldTarget) {
        await productImageManagerService.replaceImageUrlEverywhere(cleanOldTarget, clean);
      }
      setHasError(false);
      setAttemptIndex(0);
      setAfterImageUrl(clean);
      setCustomUrlInput(clean);
      setOverrideVersion(v => v + 1);
      setUploadStatusMsg('Image updated & synced live for Incognito!');
    } finally {
      setIsUploadingFile(false);
    }
  };

  const hasInspectableTarget = Boolean(productId || (src && !src.startsWith('data:')));
  const showAdminQuickEdit =
    isVerifiedAdminActive &&
    isStrictAdminSessionActive() &&
    !disableLiveUpload &&
    !isLogoOrAvatar &&
    hasInspectableTarget &&
    (enableAdminImageEdit === true || !isThumbnail);
  const showLiveButton = isLiveUploadActive && !disableLiveUpload && !isThumbnail && !isLogoOrAvatar && !showAdminQuickEdit;

  const handleOpenFullAdminInspector = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const resolvedType: 'PRODUCT' | 'CATEGORY' | 'RFQ' | 'HERO_SLIDE' | 'SITE_ASSET' =
      type === 'rfq'
        ? 'RFQ'
        : type === 'category'
          ? 'CATEGORY'
          : type === 'product'
            ? 'PRODUCT'
            : 'SITE_ASSET';
    const rawTargetUrl = String(src || currentCandidate || '').trim();
    openAdminImageInspector({
      id: String(productId || rawTargetUrl || `site-img-${Math.random().toString(36).slice(2, 8)}`),
      title: String(productTitle || alt || resolvedAlt || productId || 'Site Image'),
      category,
      currentUrl: rawTargetUrl,
      type: resolvedType,
      siteLocationLabel: siteLocationLabel || (resolvedType === 'RFQ' ? 'Buyer RFQ Showcase' : 'Marketplace Catalog'),
      onOpenTarget: onAdminOpenTarget
    });
  };

  const effectiveLoading = callerLoading || (priority ? 'eager' : 'lazy');
  const effectiveDecoding = callerDecoding || (priority ? 'sync' : 'async');
  const effectiveFetchPriority = callerFetchPriority || (priority ? 'high' : undefined);
  const responsiveSrcSet = useMemo(() => {
    if (!currentCandidate || effectiveAttemptIndex > 0 || currentCandidate.startsWith('data:') || currentCandidate.startsWith('blob:')) {
      return undefined;
    }
    return buildResponsiveImageSrcSet(currentCandidate, optimalWidth, Boolean(isThumbnail));
  }, [currentCandidate, effectiveAttemptIndex, optimalWidth, isThumbnail]);
  const responsiveSizes = responsiveSrcSet
    ? (props.sizes || (isThumbnail ? '(max-width: 640px) 45vw, 240px' : priority ? '(max-width: 1024px) 100vw, 800px' : '(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 320px'))
    : props.sizes;

  return (
    <div
      className={`relative overflow-hidden flex items-center justify-center ${isLoaded ? 'bg-transparent' : 'bg-slate-50'} ${className}`}
    >
      {hasError || !currentCandidate ? (
        isLogoOrAvatar && !supplierName ? (
          <div className="w-full h-full min-w-full min-h-full flex items-center justify-center bg-slate-200 text-slate-500 rounded-full select-none">
            <User className="w-1/2 h-1/2" />
          </div>
        ) : (
          <div
            role="img"
            aria-label={sanitizeTradeAltText(alt || resolvedAlt, productTitle, category)}
            className="w-full h-full min-h-[72px] flex flex-col items-center justify-center px-3 text-center bg-gradient-to-br from-slate-900 via-slate-800 to-blue-950 text-white select-none"
          >
            <div className="w-9 h-9 rounded-lg bg-white/10 border border-white/15 flex items-center justify-center mb-1.5">
              {type === 'category' || supplierName ? (
                <Building2 className="w-4 h-4 text-blue-200" />
              ) : (
                <Package className="w-4 h-4 text-blue-200" />
              )}
            </div>
            <span className="text-[10px] font-semibold tracking-wide text-white/95 line-clamp-1 max-w-[92%]">
              {(category || supplierName || 'Trade Heaven').slice(0, 28)}
            </span>
          </div>
        )
      ) : (
        <img
          ref={imgRef}
          src={currentCandidate}
          srcSet={responsiveSrcSet}
          sizes={responsiveSizes}
          alt={sanitizeTradeAltText(resolvedAlt || alt, productTitle, category)}
          {...(/^https?:\/\//i.test(currentCandidate) ? { referrerPolicy: 'no-referrer' as const } : {})}
          loading={effectiveLoading}
          decoding={effectiveDecoding}
          {...(effectiveFetchPriority ? { fetchPriority: effectiveFetchPriority } : {})}
          onLoad={handleLoad}
          onError={handleError}
          onClick={showAdminQuickEdit ? handleOpenFullAdminInspector : props.onClick}
          style={callerStyle}
          title={showAdminQuickEdit ? 'Admin: Click to edit / replace this photo directly' : props.title}
          className={`w-full h-full object-cover select-none ${showAdminQuickEdit ? 'cursor-pointer' : ''} ${imgClassName}`}
          {...props}
        />
      )}

      {/* Admin-only Direct Click-to-Fix Photo Button (completely absent for non-admin visitors) */}
      {showAdminQuickEdit && (
        <button
          type="button"
          data-admin-edit-photo="true"
          onClick={handleOpenFullAdminInspector}
          className="absolute top-1.5 left-1.5 z-30 px-2 py-1 rounded-md bg-slate-950/85 hover:bg-blue-700 text-white text-[10px] font-bold shadow-md border border-white/25 flex items-center gap-1 cursor-pointer transition-colors"
          title="Admin: Edit, upload, or auto-fix this image live"
        >
          <Pencil className="w-2.5 h-2.5 shrink-0" />
          <span>Edit Photo</span>
        </button>
      )}

      {/* Real-Time Live Edit & Upload Overlay Button (Admin Live Edit Only) */}
      {showLiveButton && (
        <button
          type="button"
          onClick={handleOpenLiveUploader}
          className="absolute bottom-2 left-2 z-30 px-2.5 py-1 rounded-lg bg-emerald-600/95 hover:bg-emerald-500 text-white text-[10px] font-black shadow-lg border border-emerald-300/60 flex items-center gap-1 cursor-pointer transition-all"
          title="Live Real-Time Upload & Change Image (Updates Everywhere + Incognito)"
        >
          <Upload className="w-3 h-3 shrink-0" />
          <span>Upload / Change</span>
        </button>
      )}

      {/* Built-in Real-Time Upload & Before/After Modal */}
      {showLiveUploadModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[99999] bg-slate-950/80 flex items-center justify-center p-4 overflow-y-auto"
            onClick={(e) => {
              e.stopPropagation();
              if (e.target === e.currentTarget) setShowLiveUploadModal(false);
            }}
          >
            <div
              className="bg-white border border-slate-200 rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl text-slate-900"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="bg-slate-900 text-white px-5 py-4 flex items-center justify-between border-b border-slate-800">
                <div className="min-w-0 pr-3">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                    <span>Real-Time Image Upload &amp; Before / After Comparison</span>
                  </div>
                  <h3 className="text-sm sm:text-base font-black truncate mt-0.5">
                    {productTitle || alt || (productId ? `Product ${productId}` : 'Page Image / Asset')}
                  </h3>
                  <p className="text-[11px] text-slate-400 font-mono truncate">
                    {productId ? `Product ID: ${productId}` : `Target URL: ${(src || currentCandidate || '').slice(0, 60)}`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowLiveUploadModal(false)}
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-5 space-y-5 max-h-[82vh] overflow-y-auto">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-slate-200 text-slate-700">
                        BEFORE (Previous Image)
                      </span>
                    </div>
                    <div className="h-40 rounded-xl overflow-hidden bg-white border border-slate-200 flex items-center justify-center">
                      {beforeImageUrl ? (
                        <img
                          src={beforeImageUrl}
                          alt="Before upload"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="text-xs text-slate-400">No previous image</span>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-300">
                        AFTER (Live Active Image)
                      </span>
                      {afterImageUrl && afterImageUrl !== beforeImageUrl && (
                        <span className="text-[10px] font-bold text-emerald-600 flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Updated Live</span>
                        </span>
                      )}
                    </div>
                    <div className="h-40 rounded-xl overflow-hidden bg-white border-2 border-emerald-500 flex items-center justify-center">
                      {afterImageUrl ? (
                        <img
                          src={afterImageUrl}
                          alt="After upload"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="text-xs text-slate-400">Upload an image below</span>
                      )}
                    </div>
                  </div>
                </div>

                <label className="border-2 border-dashed border-emerald-400 hover:border-emerald-600 bg-emerald-50/50 hover:bg-emerald-50 rounded-xl p-5 flex flex-col items-center justify-center text-center cursor-pointer transition-all">
                  <Upload className="w-7 h-7 text-emerald-600 mb-1.5" />
                  <span className="text-xs sm:text-sm font-black text-slate-900">
                    {isUploadingFile ? 'Uploading & Syncing to Server...' : 'Click to Upload New Image from Computer (Real-Time)'}
                  </span>
                  <span className="text-[11px] text-slate-600 mt-0.5">
                    Immediately updates this image on the page, saves Before/After history, and syncs for Incognito mode
                  </span>
                  <input
                    type="file"
                    accept="image/*,.jpg,.jpeg,.png,.webp,.avif,.gif,.svg"
                    className="hidden"
                    disabled={isUploadingFile}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleLiveFileSelected(file);
                      e.target.value = '';
                    }}
                  />
                </label>

                {uploadStatusMsg && (
                  <div className="px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{uploadStatusMsg}</span>
                  </div>
                )}

                <div className="space-y-2">
                  <label className="text-[11px] font-bold text-slate-600 uppercase block">
                    Or Paste Image URL / Asset Path &amp; Apply Immediately
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={customUrlInput}
                      onChange={(e) => setCustomUrlInput(e.target.value)}
                      placeholder="/assets/uploads/... or https://..."
                      className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-mono text-slate-800 focus:outline-none focus:border-blue-600"
                    />
                    <button
                      type="button"
                      disabled={isUploadingFile}
                      onClick={() => handleApplyDirectUrl(customUrlInput)}
                      className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer shrink-0"
                    >
                      Apply URL
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[11px] font-bold text-slate-600 uppercase block">
                    Or Click Any Uploaded Image from Server Media Library
                  </label>
                  <div className="grid grid-cols-5 sm:grid-cols-6 gap-2 max-h-36 overflow-y-auto p-2 bg-slate-50 rounded-xl border border-slate-200">
                    {productImageManagerService.getState().mediaLibrary.slice(0, 18).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleApplyDirectUrl(item.url)}
                        className={`relative aspect-square rounded-lg overflow-hidden border-2 cursor-pointer transition-all ${
                          afterImageUrl === item.url ? 'border-emerald-600 ring-2 ring-emerald-400/40' : 'border-slate-200 hover:border-blue-500'
                        }`}
                        title={item.name}
                      >
                        <img src={optimizeImageUrl(item.url, { width: 160, isThumbnail: true })} alt={item.name} loading="lazy" className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="bg-slate-50 px-5 py-3 border-t border-slate-200 flex items-center justify-between">
                <span className="text-[11px] text-slate-500 font-medium">
                  Changes are saved to server disk &amp; visible in Incognito immediately.
                </span>
                <button
                  type="button"
                  onClick={() => setShowLiveUploadModal(false)}
                  className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

