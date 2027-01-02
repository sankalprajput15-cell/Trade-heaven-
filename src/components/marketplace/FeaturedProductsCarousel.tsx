import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { Product } from '../../types';
import { useLanguage } from '../../context/LanguageContext';
import { SafeImage } from '../common/SafeImage';
import { CountryFlag } from '../common/CountryFlag';
import { getResponsiveGridColsClass, clampGridInt } from '../../utils/gridLayoutUtils';
import { optimizeImageUrl } from '../../services/productImageManagerService';
import { resolveRealisticB2bMoq, isPriceRangePlausibleForSpec } from '../../utils/b2bTradeSanitizer';
import { getEntityVerificationBadge } from '../../utils/verificationBadgeUtils';

const PREFETCHED_DETAIL_URLS = new Set<string>();
import {
  Mail,
  Package,
  ArrowRight,
  ShieldCheck,
  Wand2,
  Eye,
  Upload,
  CheckCircle2,
  AlertTriangle,
  X,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';

export interface FeaturedProductsCarouselProps {
  products: Product[];
  selectedCategory: string | null;
  onClearCategory?: () => void;
  onSelectProduct: (product: Product) => void;
  onContactSupplier: (product: Product) => void;
  onViewAllProducts: () => void;
  formatPrice: (usd: number) => string;
  isLoading?: boolean;
  layoutMode?: 'GRID' | 'CAROUSEL';
  desktopColumns?: number;
  rows?: number;
  autoSlide?: boolean;
  autoSlideIntervalMs?: number;
  customHeading?: string;
  customEyebrow?: string;
  customSubheading?: string;
  surfaceClassName?: string;
  // Admin inline image tools (preserved from homepage)
  isAdminUser?: boolean;
  fixingProductIds?: Record<string, boolean>;
  uploadingProductIds?: Record<string, boolean>;
  isAdminInspecting?: boolean;
  adminImageNotice?: { type: 'success' | 'error'; text: string } | null;
  onDismissAdminNotice?: () => void;
  onAdminFix?: (e: React.MouseEvent, prod: Product, currentUrl: string) => void;
  onAdminInspect?: (e: React.MouseEvent, prod: Product, currentUrl: string) => void;
  onAdminUploadClick?: (e: React.MouseEvent, prod: Product, currentUrl: string) => void;
  quickUploadInputRef?: React.RefObject<HTMLInputElement | null>;
  onQuickCardFileChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

const TIER_RANK_WEIGHT: Record<string, number> = {
  VIP: 4,
  PLATINUM: 3,
  GOLD: 2,
  SILVER: 1,
  FREE: 0
};

/**
 * Returns a verified 1.0–5.0 review rating ONLY when the product has real verified reviews.
 * Returns 0 when unreviewed so unreviewed B2B products never invent fake star scores.
 */
export function getProductEffectiveRating(product: Product): number {
  const verifiedList = Array.isArray((product as any).verifiedReviews)
    ? (product as any).verifiedReviews.filter(Boolean)
    : [];
  const hasVerified =
    Boolean((product as any).hasVerifiedReviews) || verifiedList.length > 0;
  if (
    hasVerified &&
    typeof product.rating === 'number' &&
    Number.isFinite(product.rating) &&
    product.rating > 0
  ) {
    return Math.round(Math.min(5, Math.max(1, product.rating)) * 10) / 10;
  }
  return 0;
}

/**
 * Ranks a list of Product records by verified buyer rating (if any), featured status,
 * supplier audit tier, and trust score.
 */
export function sortTopRatedProducts(list: Product[]): Product[] {
  return [...list].sort((a, b) => {
    const ratingDiff = getProductEffectiveRating(b) - getProductEffectiveRating(a);
    if (Math.abs(ratingDiff) > 0.001) return ratingDiff;

    const featuredA = a.featured || a.isFeatured ? 1 : 0;
    const featuredB = b.featured || b.isFeatured ? 1 : 0;
    if (featuredB !== featuredA) return featuredB - featuredA;

    const tierDiff =
      (TIER_RANK_WEIGHT[String(b.supplierTier || '').toUpperCase()] ?? 0) -
      (TIER_RANK_WEIGHT[String(a.supplierTier || '').toUpperCase()] ?? 0);
    if (tierDiff !== 0) return tierDiff;

    const trustDiff = (Number(b.supplierTrustScore) || 0) - (Number(a.supplierTrustScore) || 0);
    if (trustDiff !== 0) return trustDiff;

    return 0;
  });
}

function getVisibleCountForWidth(width: number, desktopColumns: number): number {
  const safeDesktop = clampGridInt(desktopColumns, 1, 6, 4);
  if (width >= 1024) return safeDesktop;
  if (width >= 768) return Math.min(3, safeDesktop);
  return Math.min(2, safeDesktop);
}

const MOBILE_TWO_COL_GRID_MAP: Record<number, string> = {
  1: 'grid-cols-2',
  2: 'grid-cols-2',
  3: 'grid-cols-2 md:grid-cols-3',
  4: 'grid-cols-2 md:grid-cols-3 lg:grid-cols-4',
  5: 'grid-cols-2 md:grid-cols-3 lg:grid-cols-5',
  6: 'grid-cols-2 md:grid-cols-3 lg:grid-cols-6'
};

export const FeaturedProductsCarousel: React.FC<FeaturedProductsCarouselProps> = ({
  products,
  selectedCategory,
  onClearCategory,
  onSelectProduct,
  onContactSupplier,
  onViewAllProducts,
  formatPrice,
  isLoading = false,
  layoutMode = 'CAROUSEL',
  desktopColumns = 4,
  rows = 1,
  autoSlide = true,
  autoSlideIntervalMs = 4500,
  customHeading,
  customEyebrow,
  customSubheading,
  surfaceClassName,
  isAdminUser = false,
  fixingProductIds = {},
  uploadingProductIds = {},
  isAdminInspecting = false,
  adminImageNotice = null,
  onDismissAdminNotice,
  onAdminFix,
  onAdminInspect,
  onAdminUploadClick,
  quickUploadInputRef,
  onQuickCardFileChange
}) => {
  const { t, tText } = useLanguage();
  const safeDesktopColumns = clampGridInt(desktopColumns, 1, 6, 4);
  const safeRows = clampGridInt(rows, 1, 10, 1);
  const [userViewOverride, setUserViewOverride] = useState<'CAROUSEL' | 'GRID' | null>(null);
  const effectiveLayoutMode: 'GRID' | 'CAROUSEL' =
    userViewOverride || (layoutMode === 'GRID' ? 'GRID' : 'CAROUSEL');

  // Reset transient toggle whenever CMS layout props update so live config always applies
  useEffect(() => {
    setUserViewOverride(null);
  }, [layoutMode, safeDesktopColumns, safeRows]);

  const [visibleCount, setVisibleCount] = useState<number>(() =>
    typeof window !== 'undefined'
      ? getVisibleCountForWidth(window.innerWidth, safeDesktopColumns)
      : safeDesktopColumns
  );
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [isHovered, setIsHovered] = useState<boolean>(false);
  const [isFocusWithin, setIsFocusWithin] = useState<boolean>(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(false);

  const touchStartXRef = useRef<number | null>(null);
  const touchEndXRef = useRef<number | null>(null);

  // Track responsive card count in carousel mode
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleResize = () => {
      setVisibleCount(getVisibleCountForWidth(window.innerWidth, safeDesktopColumns));
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [safeDesktopColumns]);

  // Respect OS reduced-motion preference
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setPrefersReducedMotion(mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);

  const totalProducts = products.length;
  const isMultiRowCarousel = effectiveLayoutMode === 'CAROUSEL' && safeRows > 1;
  const carouselPages = useMemo(() => {
    if (!isMultiRowCarousel) return [] as Product[][];
    const pageSize = Math.max(1, visibleCount * safeRows);
    const pages: Product[][] = [];
    for (let i = 0; i < products.length; i += pageSize) {
      pages.push(products.slice(i, i + pageSize));
    }
    return pages.length > 0 ? pages : [[]];
  }, [isMultiRowCarousel, products, visibleCount, safeRows]);

  const maxIndex = isMultiRowCarousel
    ? Math.max(0, carouselPages.length - 1)
    : Math.max(0, totalProducts - visibleCount);
  const safeIndex = Math.min(currentIndex, maxIndex);
  const canSlide = effectiveLayoutMode === 'CAROUSEL' && maxIndex > 0;

  const isAnyAdminCardBusy = useMemo(() => {
    if (isAdminInspecting) return true;
    return (
      Object.values(fixingProductIds).some(Boolean) ||
      Object.values(uploadingProductIds).some(Boolean)
    );
  }, [fixingProductIds, uploadingProductIds, isAdminInspecting]);

  const isAutoPlaying =
    effectiveLayoutMode === 'CAROUSEL' &&
    autoSlide &&
    canSlide &&
    !isLoading &&
    !isHovered &&
    !isFocusWithin &&
    !isAnyAdminCardBusy &&
    !prefersReducedMotion;

  // Reset slide index when category, product list, or grid dimensions change
  useEffect(() => {
    setCurrentIndex(0);
  }, [selectedCategory, totalProducts, effectiveLayoutMode, safeRows, safeDesktopColumns]);

  // Clamp slide index on resize
  useEffect(() => {
    setCurrentIndex(prev => Math.min(prev, maxIndex));
  }, [maxIndex]);

  const handleNext = useCallback(() => {
    if (!canSlide) return;
    setCurrentIndex(prev => (prev >= maxIndex ? 0 : prev + 1));
  }, [canSlide, maxIndex]);

  const handlePrev = useCallback(() => {
    if (!canSlide) return;
    setCurrentIndex(prev => (prev <= 0 ? maxIndex : prev - 1));
  }, [canSlide, maxIndex]);

  // Auto-sliding interval
  useEffect(() => {
    if (!isAutoPlaying) return;
    const timer = window.setInterval(() => {
      setCurrentIndex(prev => (prev >= maxIndex ? 0 : prev + 1));
    }, autoSlideIntervalMs);
    return () => window.clearInterval(timer);
  }, [isAutoPlaying, maxIndex, autoSlideIntervalMs]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (effectiveLayoutMode !== 'CAROUSEL') return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      handleNext();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      handlePrev();
    }
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
    touchEndXRef.current = null;
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    touchEndXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = () => {
    if (touchStartXRef.current === null || touchEndXRef.current === null) return;
    const delta = touchStartXRef.current - touchEndXRef.current;
    if (Math.abs(delta) >= 40) {
      if (delta > 0) handleNext();
      else handlePrev();
    }
    touchStartXRef.current = null;
    touchEndXRef.current = null;
  };

  const renderProductCard = (prod: Product, isAboveFold = false, isHighPriority = false) => {
    const realisticSpec = resolveRealisticB2bMoq(prod);
    const tiers = Array.isArray(prod.priceTiers) ? prod.priceTiers.filter(t => Number(t?.priceUsd || 0) > 0) : [];
    const firstTier = tiers[0];
    const lastTier = tiers[tiers.length - 1];
    const isTiered = ['showcase_template','public_listing'].includes(String((prod as any).provenance||''));
    const fallbackPrice = isTiered ? 0 : Number(prod.fobPriceUsd || 0) > 0 ? Number(prod.fobPriceUsd) : realisticSpec.benchmarkUnitPriceUsd;
    const minPrice = Number(lastTier?.priceUsd ?? fallbackPrice) || fallbackPrice;
    const maxPrice = Number(firstTier?.priceUsd ?? fallbackPrice) || fallbackPrice;
    const safeMoq = realisticSpec.moq;
    const imgUrl = prod.images && prod.images[0] ? prod.images[0] : '';
    const unitLabel = realisticSpec.unit;
    const badge = getEntityVerificationBadge({
      ...prod,
      tier: prod.supplierTier,
      supplierIsVerified: prod.supplierIsVerified,
      trustScore: prod.supplierTrustScore
    });
    const isVerifiedExporter = badge.isKycVerified;
    const isCardFixing = Boolean(fixingProductIds[prod.id]);
    const isCardUploading = Boolean(uploadingProductIds[prod.id]);

    const prefetchDetailPhoto = () => {
      if (!imgUrl || imgUrl.startsWith('data:') || typeof window === 'undefined') return;
      const optDetail = optimizeImageUrl(imgUrl, { width: 800 });
      if (PREFETCHED_DETAIL_URLS.has(optDetail)) return;
      PREFETCHED_DETAIL_URLS.add(optDetail);
      const img = new Image();
      img.decoding = 'async';
      img.src = optDetail;
    };

    return (
      <article
        id={`featured-product-card-${prod.id}`}
        onMouseEnter={prefetchDetailPhoto}
        onClick={() => onSelectProduct(prod)}
        className="h-full bg-white rounded-xl border border-slate-200 hover:border-[#0F294D] hover:shadow-md transition-all duration-200 cursor-pointer flex flex-col justify-between overflow-hidden group"
      >
        <div>
          {/* Product Photo (Eagerly decoded in carousel so sliding never glitters) */}
          <div className="relative aspect-4/3 bg-slate-50 border-b border-slate-100 overflow-hidden">
            <SafeImage
              src={imgUrl}
              alt={prod.title}
              productId={prod.id}
              productTitle={prod.title}
              category={prod.category}
              type="product"
              isThumbnail={true}
              enableAdminImageEdit={true}
              siteLocationLabel="Featured Wholesale Products"
              onAdminOpenTarget={() => onSelectProduct(prod)}
              priority={isHighPriority}
              loading={isAboveFold ? 'eager' : 'lazy'}
              decoding="async"
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            />

            {isAdminUser && onAdminFix && onAdminInspect && onAdminUploadClick && (
              <div
                onClick={e => e.stopPropagation()}
                data-testid={`admin-card-image-actions-${prod.id}`}
                className="absolute inset-x-1 bottom-1 z-20 flex items-center justify-center gap-1 rounded-lg bg-slate-950/85 backdrop-blur-xs p-1 shadow-lg border border-white/15"
              >
                <button
                  type="button"
                  disabled={isCardFixing || isCardUploading}
                  onClick={e => onAdminFix(e, prod, imgUrl)}
                  title="Auto-fix product image"
                  className="flex-1 px-1.5 py-1 rounded-md bg-blue-600 hover:bg-blue-500 text-white text-[9px] sm:text-[10px] font-bold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Wand2 className={`w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0 ${isCardFixing ? 'animate-spin' : ''}`} />
                  <span>{isCardFixing ? 'Fix...' : 'Fix'}</span>
                </button>

                <button
                  type="button"
                  disabled={isCardFixing || isCardUploading}
                  onClick={e => onAdminInspect(e, prod, imgUrl)}
                  title="Inspect image, compare candidates, or crop"
                  className="flex-1 px-1.5 py-1 rounded-md bg-slate-700 hover:bg-slate-600 text-white text-[9px] sm:text-[10px] font-bold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Eye className="w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0" />
                  <span className="hidden sm:inline">Inspect</span>
                </button>

                <button
                  type="button"
                  disabled={isCardFixing || isCardUploading}
                  onClick={e => onAdminUploadClick(e, prod, imgUrl)}
                  title="Upload replacement image directly"
                  className="flex-1 px-1.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-[9px] sm:text-[10px] font-bold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Upload className={`w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0 ${isCardUploading ? 'animate-bounce' : ''}`} />
                  <span className="hidden sm:inline">{isCardUploading ? 'Save' : 'Upload'}</span>
                </button>
              </div>
            )}
          </div>

          {/* Product Body (Optimized for Crisp 2-Column Mobile Density) */}
          <div className="p-2.5 sm:p-3.5 space-y-1.5 sm:space-y-2">
            {/* Unboxed Metadata: Category */}
            <div className="flex items-center justify-between gap-1 text-[10px] sm:text-[11px]">
              <span className="font-semibold text-blue-700 truncate">
                {tText(prod.category)}
              </span>
            </div>

            <h3 className="text-xs sm:text-sm font-bold text-slate-900 group-hover:text-[#0F294D] transition-colors line-clamp-2 leading-snug min-h-[2rem] sm:min-h-[2.5rem]">
              {prod.title}
            </h3>

            <div className="pt-0.5 sm:pt-1">
              <div className="text-xs sm:text-base font-black text-[#0F294D] tabular-nums truncate">
                {isTiered ? 'Price on request' : minPrice > 0 && maxPrice > minPrice
                  ? `${formatPrice(minPrice)} – ${formatPrice(maxPrice)}`
                  : maxPrice > 0
                  ? formatPrice(maxPrice)
                  : isPriceRangePlausibleForSpec(prod.priceRangeUsd, realisticSpec)
                  ? prod.priceRangeUsd!
                  : formatPrice(realisticSpec.benchmarkUnitPriceUsd)}
                <span className="text-[10px] sm:text-[11px] font-medium text-slate-500"> / {realisticSpec.unitSingular}</span>
              </div>

              <div className="flex items-center gap-1 text-[10px] sm:text-[11px] text-slate-500 mt-0.5 tabular-nums truncate">
                <span className="truncate">
                  MOQ:{' '}
                  <strong className="text-slate-800">
                    {safeMoq.toLocaleString()} {safeMoq === 1 ? realisticSpec.unitSingular : unitLabel}
                  </strong>
                </span>
                {typeof prod.leadTimeDays === 'number' && prod.leadTimeDays > 0 && (
                  <>
                    <span className="hidden sm:inline text-slate-300" aria-hidden="true">·</span>
                    <span className="hidden sm:inline">{prod.leadTimeDays}d lead</span>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Supplier Footer */}
        <div className="px-2.5 sm:px-3.5 py-2 sm:py-2.5 bg-[#F8FAFC] border-t border-slate-100 flex items-center justify-between gap-1.5">
          <div className="inline-flex items-center gap-1 min-w-0 text-[10px] sm:text-[11px] text-slate-600 font-semibold">
            <CountryFlag country={prod.supplierCountry} size="xs" />
            <span className="truncate">{prod.supplierName || prod.supplierCountry}</span>
            {isVerifiedExporter && (
              <ShieldCheck
                className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-emerald-600 shrink-0 hidden sm:inline"
                aria-label="Verified Supplier"
              />
            )}
          </div>

          {badge.isSample ? (
            <span className="px-2 sm:px-2.5 py-1 rounded-md bg-amber-50 border border-amber-200 text-amber-900 text-[10px] sm:text-[11px] font-bold whitespace-nowrap shrink-0">
              {(prod as any).provenance === 'showcase_template' ? 'Showcase' : (prod as any).provenance === 'public_listing' ? 'Public Listing' : 'Market Demand'}
            </span>
          ) : (
          <button
            type="button"
            onClick={e => {
              e.stopPropagation();
              onContactSupplier(prod);
            }}
            className="px-2 sm:px-2.5 py-1 rounded-md bg-white hover:bg-[#EA580C] text-[#0F294D] hover:text-white border border-slate-300 hover:border-[#EA580C] text-[10px] sm:text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1"
          >
            <Mail className="w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0" />
            <span>Inquire</span>
          </button>
          )}
        </div>
      </article>
    );
  };

  const gridColsClass = MOBILE_TWO_COL_GRID_MAP[safeDesktopColumns] || MOBILE_TWO_COL_GRID_MAP[4];

  return (
    <section
      id="featured-products-section"
      aria-roledescription={effectiveLayoutMode === 'CAROUSEL' ? 'carousel' : undefined}
      aria-label="Latest & Featured Top-Rated Products"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocus={() => setIsFocusWithin(true)}
      onBlur={e => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setIsFocusWithin(false);
        }
      }}
      onKeyDown={handleKeyDown}
      className={
        surfaceClassName ||
        'bg-white border border-slate-200 rounded-2xl p-4 sm:p-7 space-y-4 sm:space-y-5 shadow-2xs'
      }
    >
      {/* Header Row */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 sm:gap-4 pb-3.5 sm:pb-4 border-b border-slate-200">
        <div className="min-w-0">
          <div className="text-[11px] font-bold uppercase tracking-wider text-blue-700">
            {customEyebrow || 'Latest Products · Factory Direct Wholesale'}
          </div>
          <h2 className="text-lg sm:text-xl font-black text-[#0F294D] mt-0.5 text-balance flex items-center gap-2">
            <span>
              {selectedCategory
                ? `${tText(selectedCategory)} — ${customHeading || 'Latest Products'}`
                : customHeading || 'Latest Products'}
            </span>
            <button
              type="button"
              onClick={onViewAllProducts}
              className="text-xs sm:text-sm font-bold text-[#EA580C] hover:underline cursor-pointer"
            >
              (Show All)
            </button>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {customSubheading ||
              'Showcase of export listings with provenance and verification status shown per supplier.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => setUserViewOverride('CAROUSEL')}
              className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                effectiveLayoutMode === 'CAROUSEL'
                  ? 'bg-[#0F294D] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Smooth Slide
            </button>
            <button
              type="button"
              onClick={() => setUserViewOverride('GRID')}
              className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                effectiveLayoutMode === 'GRID'
                  ? 'bg-[#0F294D] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Grid View
            </button>
          </div>

          {effectiveLayoutMode === 'CAROUSEL' && canSlide && (
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Previous featured products"
                className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleNext}
                aria-label="Next featured products"
                className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {selectedCategory && onClearCategory && (
            <button
              type="button"
              onClick={onClearCategory}
              className="px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Show All Sectors ×
            </button>
          )}

          <button
            type="button"
            onClick={onViewAllProducts}
            className="px-3.5 sm:px-4 py-2 rounded-lg bg-[#0F294D] hover:bg-blue-900 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Package className="w-3.5 h-3.5 shrink-0" />
            <span>{t('viewAllProducts')}</span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" />
          </button>
        </div>
      </div>

      {/* Hidden Admin Quick-Upload Input */}
      {isAdminUser && quickUploadInputRef && onQuickCardFileChange && (
        <input
          ref={quickUploadInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={e => onQuickCardFileChange(e)}
        />
      )}

      {/* Admin Status Banner */}
      {isAdminUser && adminImageNotice && (
        <div
          role="status"
          className={`px-3.5 py-2.5 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 ${
            adminImageNotice.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {adminImageNotice.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span className="truncate">{adminImageNotice.text}</span>
          </div>
          {onDismissAdminNotice && (
            <button
              type="button"
              onClick={onDismissAdminNotice}
              className="p-1 rounded hover:bg-black/5 cursor-pointer shrink-0"
              aria-label="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Viewport: 2-Col Mobile Grid or Smooth 2-Col Mobile Horizontal Carousel */}
      {isLoading ? (
        <div className={`grid ${gridColsClass} gap-2.5 sm:gap-4`}>
          {Array.from({ length: Math.min(8, safeDesktopColumns * safeRows) }).map((_, idx) => (
            <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50 h-64 sm:h-80" />
          ))}
        </div>
      ) : totalProducts === 0 ? (
        <div className="p-8 rounded-xl bg-slate-50 border border-dashed border-slate-300 text-center space-y-2">
          <div className="text-sm font-bold text-slate-800">No featured products match this sector yet</div>
          <p className="text-xs text-slate-500">
            Reset the active category filter or browse the complete wholesale catalog.
          </p>
        </div>
      ) : effectiveLayoutMode === 'GRID' ? (
        <div className={`grid ${gridColsClass} gap-2.5 sm:gap-4`}>
          {products.slice(0, Math.max(1, safeDesktopColumns * safeRows)).map((prod, idx) => (
            <div key={prod.id} className="min-w-0">
              {renderProductCard(prod, idx < 6, idx < 2)}
            </div>
          ))}
        </div>
      ) : isMultiRowCarousel ? (
        <div className="space-y-4">
          <div
            className="overflow-hidden py-1"
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
          >
            <div
              className={`flex ${
                prefersReducedMotion
                  ? ''
                  : 'transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform'
              }`}
              style={{
                transform: `translate3d(-${safeIndex * 100}%, 0, 0)`
              }}
            >
              {carouselPages.map((pageProducts, pageIdx) => (
                <div
                  key={`fp-slide-page-${pageIdx}`}
                  className={`w-full shrink-0 grid ${gridColsClass} gap-2.5 sm:gap-4`}
                >
                  {pageProducts.map((prod, idx) => (
                    <div key={prod.id} className="min-w-0">
                      {renderProductCard(prod, pageIdx === 0 && idx < 6, pageIdx === 0 && idx < 2)}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>

          {/* Smooth Slide Pagination Dots */}
          {canSlide && (
            <div className="flex items-center justify-center gap-1.5 pt-1">
              {Array.from({ length: maxIndex + 1 }).map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  aria-label={`Slide ${idx + 1}`}
                  onClick={() => setCurrentIndex(idx)}
                  className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                    idx === safeIndex
                      ? 'w-5 bg-[#EA580C]'
                      : 'w-1.5 bg-slate-300 hover:bg-slate-400'
                  }`}
                />
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div
            className="overflow-hidden py-1"
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
          >
            <div
              className={`flex -mx-1.5 sm:-mx-2 ${
                prefersReducedMotion
                  ? ''
                  : 'transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform'
              }`}
              style={{
                transform: `translate3d(-${(safeIndex * 100) / visibleCount}%, 0, 0)`
              }}
            >
              {products.map((prod, idx) => (
                <div
                  key={prod.id}
                  className="px-1.5 sm:px-2 shrink-0"
                  style={{ width: `${100 / visibleCount}%` }}
                >
                  {renderProductCard(prod, idx < 6, idx < 2)}
                </div>
              ))}
            </div>
          </div>

          {/* Smooth Slide Pagination Dots */}
          {canSlide && (
            <div className="flex items-center justify-center gap-1.5 pt-1">
              {Array.from({ length: maxIndex + 1 }).map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  aria-label={`Slide ${idx + 1}`}
                  onClick={() => setCurrentIndex(idx)}
                  className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                    idx === safeIndex
                      ? 'w-5 bg-[#EA580C]'
                      : 'w-1.5 bg-slate-300 hover:bg-slate-400'
                  }`}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
