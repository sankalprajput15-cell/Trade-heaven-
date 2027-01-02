import React, { useEffect, useMemo, useState } from 'react';
import { Product, Currency, RfqRequirement, ActiveView, AuthUser, CompanyProfile } from '../../types';
import { CURRENCY_RATES, CATEGORIES_TREE } from '../../data/coreLightData';
import { getCatalogCompanies, getCatalogRfqs, FULL_CATALOG_LOADED_EVENT } from '../../data/catalogLoader';
import { api, getAllSuppliersWithUsers } from '../../services/apiService';
import { useSiteContent } from '../../context/SiteContentContext';
import {
  DEFAULT_SECTOR_SHOWCASES,
  DEFAULT_SITE_SECTION_LAYOUTS
} from '../../data/defaultSiteContent';
import {
  mergeHomepageDisplayConfig,
  getResponsiveGridColsClass,
  clampGridInt
} from '../../utils/gridLayoutUtils';
import {
  sanitizeProductForB2B,
  sanitizeRfqForB2B,
  resolveRealisticB2bMoq,
  singularizeUnit
} from '../../utils/b2bTradeSanitizer';
import { sortRfqsRealFirst } from '../../utils/rfqSortLite';
import {
  getEntityVerificationBadge,
  isSampleOrGeneratedRfq
} from '../../utils/verificationBadgeUtils';
import {
  fetchLiveExternalRfqFeedCached,
  clearClientLiveExternalRfqCache
} from '../../services/liveExternalRfqFetcher';
import { productImageManagerService } from '../../services/productImageManagerService';
import { pickVerifiedSectorImage, resolveSupplierProductMedia } from '../../utils/supplierProductImage';
import { isGenericOrPlaceholderImageUrl, isMismatchedProductImageUrl } from '../../utils/imageUrlUtils';
import { deterministicOverrideImageFor, deterministicVariantFor } from '../../utils/deterministicImageMap';
import { getFreshRfqDate } from '../../utils/rfqDateUtils';
import {
  belongsToPrimarySector,
  filterFreshListings,
  isSyntheticOrMismatchedCatalogEntry
} from '../../utils/catalogIntegrity';
import { FeaturedProductsCarousel, sortTopRatedProducts } from './FeaturedProductsCarousel';
import { SlidingCompanyAdsSection, GlidingTradeEventsSection } from './GlidingAdsAndEvents';
import { CategoryMegaMenu } from './CategoryMegaMenu';
import { SuppliersByRegionBar } from './SuppliersByRegionBar';
import { CustomerReviews } from './CustomerReviews';
import { CountryFlag } from '../common/CountryFlag';
import { SafeImage } from '../common/SafeImage';
import { SeoCrossLinksSection } from '../common/SeoCrossLinksSection';
import { getCompanyPath } from '../../utils/companySeo';
import inlineRfqPortBg from '../../assets/images/country_hero_americas_trade_1795254805062.webp';
import asiaCityBg from '../../assets/images/country_hero_asia_pacific_trade_1795254797932.webp';
import europeCityBg from '../../assets/images/country_hero_europe_trade_1795254805670.webp';
import menaCityBg from '../../assets/images/country_hero_mena_trade_1795254794155.webp';
import mumbaiCityBg from '../../assets/images/mumbai_city_skyline_1796468787789.webp';
import tokyoCityBg from '../../assets/images/tokyo_city_skyline_1796468788365.webp';

// Sector hub banners: distinct city backgrounds only — never the generic
// category-* image that also appears on category cards.
const SECTOR_CITY_BG_MAP: Record<string, string> = {};
const SECTOR_CITY_BG_FALLBACKS = [
  mumbaiCityBg,
  asiaCityBg,
  europeCityBg,
  tokyoCityBg,
  menaCityBg,
  inlineRfqPortBg
];
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  ChevronDown,
  Clock,
  FileText,
  Globe2,
  HelpCircle,
  Lock,
  Mail,
  MapPin,
  Package,
  Send,
  ShieldCheck,
  TrendingUp,
  UserPlus
} from 'lucide-react';

// --- Homepage company-section integrity (Featured vs Latest) ---
// Featured Global Suppliers ranking (relaxed 2027-01-01, PR #28 gate was
// emptying the strip): 1) paid + KYC-verified, 2) paid Basic/SILVER,
// 3) verified (raw isVerifiedKYC) / other paid. Sample/preview/
// placeholder, suspended/pending and free-unverified stay excluded,
// including CMS-pinned ones. Badges still render per-company truthfully
// (Basic never shows KYC Verified), and Latest still excludes Featured.
const normalizeCompanyNameKey = (name?: string): string =>
  String(name || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

const companyVerificationBadge = (c: CompanyProfile) =>
  getEntityVerificationBadge({
    // Spread first so isSample/previewOnly/provenance reach isSampleEntity;
    // passing only tier/KYC fields would hide sample status.
    ...(c as any),
    tier: c.tier,
    isVerifiedKYC: c.isVerifiedKYC,
    trustScore: c.trustScore,
    membershipStatus: (c as any).membershipStatus
  });

const isFeaturedEligibleCompany = (c: CompanyProfile): boolean => {
  if (!c || !c.id || !normalizeCompanyNameKey(c.companyName)) return false;
  if (c.status === 'SUSPENDED' || c.status === 'PENDING_REVIEW') return false;
  if (isSyntheticOrMismatchedCatalogEntry(c)) return false;
  const badge = companyVerificationBadge(c);
  if (badge.isSample) return false;
  return badge.isPaid || Boolean(c.isVerifiedKYC);
};

// Featured priority: paid-KYC > paid Basic/SILVER > verified/other paid.
const featuredPriorityRank = (c: CompanyProfile): number => {
  const badge = companyVerificationBadge(c);
  if (badge.isPaid && badge.isKycVerified) return 3;
  const tier = String(c.tier || '').toUpperCase().replace(/[\s-]+/g, '_');
  if (badge.isPaid && (tier === 'BASIC' || tier === 'SILVER' || tier.startsWith('BASIC_') || tier.startsWith('SILVER_'))) return 2;
  return 1;
};

const featuredTierRank = (c: CompanyProfile): number => {
  const tier = String(c.tier || '').toUpperCase();
  if (tier === 'VIP' || tier === 'PLATINUM') return 3;
  if (tier === 'GOLD') return 2;
  return 1;
};

export interface TradeWheelHomePageBelowFoldProps {
  products: Product[];
  rfqs?: RfqRequirement[];
  selectedCurrency: Currency;
  onSelectProduct: (product: Product) => void;
  onOpenStorefront: (companyId: string) => void;
  onContactSupplier: (product: Product) => void;
  onOpenCreateRfq: () => void;
  onNavigate: (view: ActiveView) => void;
  onOpenLiveTool: (tool: 'incoterms' | 'rfq_checker' | 'api_sandbox') => void;
  onSelectRfq?: (rfq: RfqRequirement) => void;
  onNavigateToCategory?: (catName: string, subcategory?: string) => void;
  onNavigateToSuppliers?: (sectorName?: string) => void;
  onNavigateToRfqs?: (categoryName?: string) => void;
  isLoadingProducts?: boolean;
  currentUser?: AuthUser | null;
  onOpenRegisterFree?: () => void;
  onSelectCountry?: (countryId: string) => void;
}

export const TradeWheelHomePageBelowFold: React.FC<TradeWheelHomePageBelowFoldProps> = ({
  products,
  rfqs = [],
  selectedCurrency,
  onSelectProduct,
  onOpenStorefront,
  onContactSupplier,
  onOpenCreateRfq,
  onNavigate,
  onSelectRfq,
  onNavigateToCategory,
  onNavigateToSuppliers,
  onNavigateToRfqs,
  isLoadingProducts = false,
  currentUser = null,
  onOpenRegisterFree,
  onSelectCountry
}) => {
  const { siteContent } = useSiteContent();
  const displayCfg = useMemo(
    () => mergeHomepageDisplayConfig(siteContent?.homepageDisplayConfig),
    [siteContent?.homepageDisplayConfig]
  );
  const vis = displayCfg.sectionVisibility;
  const layouts = displayCfg.sectionLayouts || DEFAULT_SITE_SECTION_LAYOUTS;
  const sectionStyles = displayCfg.sectionStyles || {};

  const [liveFeedRfqs, setLiveFeedRfqs] = useState<RfqRequirement[]>([]);
  const [liveSuppliers, setLiveSuppliers] = useState<CompanyProfile[]>(() => {
    try {
      const initial = getAllSuppliersWithUsers();
      return initial.length > 0 ? initial : getCatalogCompanies();
    } catch {
      return getCatalogCompanies();
    }
  });
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [quickRfqProduct, setQuickRfqProduct] = useState('');
  const [quickRfqQty, setQuickRfqQty] = useState('');
  const [quickRfqUnit, setQuickRfqUnit] = useState('Metric Tons');
  const [quickRfqCategory, setQuickRfqCategory] = useState('');

  useEffect(() => {
    let active = true;
    const loadLiveRfqs = (forceRefresh = false) => {
      if (forceRefresh) {
        clearClientLiveExternalRfqCache();
      }
      fetchLiveExternalRfqFeedCached({ limit: 20, page: 1 })
        .then(rfqs => {
          if (!active || !Array.isArray(rfqs) || rfqs.length === 0) return;
          setLiveFeedRfqs(rfqs.map((r: any) => sanitizeRfqForB2B(r)));
        })
        .catch(() => {});
    };
    loadLiveRfqs(false);
    const handleImagesUpdated = () => loadLiveRfqs(true);
    window.addEventListener('tradeheaven_product_images_updated', handleImagesUpdated);
    window.addEventListener('tradeheaven_products_updated', handleImagesUpdated);
    return () => {
      active = false;
      window.removeEventListener('tradeheaven_product_images_updated', handleImagesUpdated);
      window.removeEventListener('tradeheaven_products_updated', handleImagesUpdated);
    };
  }, []);

  const currentUserAuthKey = currentUser ? `${currentUser.id || ''}:${currentUser.email || ''}:${currentUser.role || ''}` : 'anon';
  useEffect(() => {
    let active = true;
    const syncSuppliers = () => {
      api.getSuppliers(currentUser)
        .then(data => {
          if (active && Array.isArray(data) && data.length > 0) {
            setLiveSuppliers(data);
          }
        })
        .catch(() => {});
    };
    const mergeCatalogSuppliersLocally = () => {
      if (!active) return;
      try {
        const merged = getAllSuppliersWithUsers();
        if (merged.length > 0) {
          setLiveSuppliers(merged);
          return;
        }
      } catch {}
      const cat = getCatalogCompanies();
      if (cat.length > 0) {
        setLiveSuppliers(prev => {
          const seen = new Set(prev.map(c => c.id));
          return [...prev, ...cat.filter(c => c && c.id && !seen.has(c.id))];
        });
      }
    };
    syncSuppliers();
    window.addEventListener(FULL_CATALOG_LOADED_EVENT, mergeCatalogSuppliersLocally);
    window.addEventListener('th-registered-companies-updated', syncSuppliers);
    window.addEventListener('tradeheaven_users_updated', syncSuppliers);

    return () => {
      active = false;
      window.removeEventListener(FULL_CATALOG_LOADED_EVENT, mergeCatalogSuppliersLocally);
      window.removeEventListener('th-registered-companies-updated', syncSuppliers);
      window.removeEventListener('tradeheaven_users_updated', syncSuppliers);
    };
  }, [currentUserAuthKey]);

  const curr = useMemo(
    () => (CURRENCY_RATES || []).find(c => c.code === selectedCurrency) || { code: 'USD', symbol: '$', rateToUSD: 1 },
    [selectedCurrency]
  );

  const formatPrice = React.useCallback(
    (usd: number) => {
      const safeVal = Math.max(1, Number(usd || 0) || 1);
      const converted = safeVal * (curr.rateToUSD || 1);
      return `${curr.symbol}${converted.toLocaleString(undefined, {
        minimumFractionDigits: converted < 100 ? 2 : 0,
        maximumFractionDigits: converted < 100 ? 2 : 0
      })}`;
    },
    [curr]
  );

  // Full sanitized product pool (with latest image overrides applied + 60-day freshness filter + baseTitle+supplier+volume dedupe)
  const sanitizedProductsPool = useMemo(() => {
    const hidden = new Set(displayCfg.hiddenProductIds || []);
    const base = productImageManagerService.applyOverridesToProductList(products || []);
    const seenSig = new Set<string>();
    // Fresh first, but never empty Latest Products just because catalog
    // rows aged past the freshness window: fall back to the full pool
    // (hidden/dedupe/sanitize below still apply, no data deleted).
    const fresh = filterFreshListings(base);
    return (fresh.length > 0 ? fresh : base)
      .filter(p => p && p.id && !hidden.has(p.id))
      .map(p => sanitizeProductForB2B(p))
      .filter(p => {
        const baseTitle = String(p.title || '')
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, ' ')
          .trim()
          .slice(0, 48);
        const supplierKey = String(p.supplierId || p.supplierName || '').toLowerCase().trim();
        const volKey = `${p.moq || ''}${String(p.moqUnit || p.unit || '').toLowerCase().trim()}`;
        const sig = `${baseTitle}::${supplierKey}::${volKey}`;
        if (baseTitle && seenSig.has(sig)) return false;
        if (baseTitle) seenSig.add(sig);
        return true;
      });
  }, [products, displayCfg.hiddenProductIds]);

  // Strictly bounded Featured Wholesale Products respecting CMS pinned/mode/grid layout
  const featuredProductsLayout = layouts.featuredProducts || DEFAULT_SITE_SECTION_LAYOUTS.featuredProducts;
  const featuredProductsLimit = useMemo(() => {
    const rawLimit =
      featuredProductsLayout.autoSyncCount && featuredProductsLayout.layoutMode === 'GRID'
        ? featuredProductsLayout.columns * featuredProductsLayout.rows
        : featuredProductsLayout.itemCount;
    return clampGridInt(rawLimit, 4, 24, 12);
  }, [featuredProductsLayout]);

  const featuredProductsList = useMemo(() => {
    const ranked = productImageManagerService.sortProductsLatestUploadedFirst(
      sortTopRatedProducts(sanitizedProductsPool)
    );
    const pinnedIds = displayCfg.pinnedProductIds || [];
    const mode = displayCfg.featuredProductsMode || 'PINNED_FIRST';

    const normalizeBaseTitle = (raw: string): string =>
      raw
        .toLowerCase()
        .replace(/^wanted:\s*/i, '')
        .replace(/\b\d[\d,]*\s*(mt|metric tons?|tons?|barrels?|bbl|kg|liters?|litres?|units?|pieces?|pcs|meters?|drums?|gallons?|containers?|fcl|teu)\b/gi, ' ')
        .replace(/[^a-z0-9]+/g, ' ')
        .trim()
        .slice(0, 48);

    const getCommodityFamily = (text: string): string => {
      const t = text.toLowerCase();
      if (/\b(en\s*-?\s*590|ulsd|automotive\s*diesel|diesel\s*fuel)\b/.test(t) && !/generator|genset|pump|tank|bladder/.test(t)) return 'en590';
      if (/\b(jet\s*-?\s*a-?1|jp\s*-?\s*54|aviation\s*(?:turbine\s*)?(?:jet\s*)?fuel|aviation\s*kerosene)\b/.test(t)) return 'jet-a1';
      if (/\b(icumsa\s*45|icumsa\s*150|refined\s*(?:cane\s*|white\s*)?sugar|brazilian\s*sugar)\b/.test(t)) return 'icumsa';
      if (/\b(basmati|1121\s*steam|golden\s*sella)\b/.test(t)) return 'basmati';
      if (/\bvanilla\b/.test(t)) return 'vanilla';
      if (/\b(espo|blco|bonny\s*light|crude\s*oil|wti\s*crude|brent\s*crude)\b/.test(t)) return 'crude-oil';
      if (/\b(virgin\s*(?:fuel\s*)?oil\s*d6|fuel\s*oil\s*d6)\b/.test(t)) return 'fuel-d6';
      if (/\b(prilled\s*urea|granular\s*urea|urea\s*46|\burea\b)\b/.test(t)) return 'urea';
      if (/\b(frozen\s*(?:prawns?|shrimp)|vannamei|black\s*tiger\s*prawns?|prawns?|shrimp)\b/.test(t)) return 'prawns';
      return '';
    };

    const dedupeByVisualSignature = (list: Product[]): Product[] => {
      const seenSig = new Set<string>();
      const seenTitle = new Set<string>();
      const seenImg = new Set<string>();
      const familyCounts = new Map<string, number>();
      return list.filter(p => {
        const rawTitle = String(p.title || '');
        const normTitle = normalizeBaseTitle(rawTitle);
        const supplierKey = String(p.supplierId || p.supplierName || '').toLowerCase().trim();
        const countryKey = String(p.supplierCountry || (p as any).originCountry || '').toLowerCase().trim();
        const sig = `${normTitle}::${supplierKey}::${countryKey}`;
        const normImg = String(p.images?.[0] || '').split('?')[0].toLowerCase().trim();
        const fam = getCommodityFamily(`${rawTitle} ${p.category || ''}`);
        if (normTitle && (seenSig.has(sig) || seenTitle.has(normTitle))) return false;
        if (normImg && !normImg.includes('placeholder') && seenImg.has(normImg)) return false;
        if (fam) {
          const count = familyCounts.get(fam) || 0;
          if (count >= 1) return false;
          familyCounts.set(fam, count + 1);
        }
        if (normTitle) {
          seenSig.add(sig);
          seenTitle.add(normTitle);
        }
        if (normImg && !normImg.includes('placeholder')) seenImg.add(normImg);
        return true;
      });
    };

    if (mode !== 'AUTO_LATEST' && pinnedIds.length > 0) {
      const byId = new Map(ranked.map(p => [p.id, p]));
      const pinned = pinnedIds.map(id => byId.get(id)).filter(Boolean) as Product[];
      if (mode === 'PINNED_ONLY' && pinned.length > 0) {
        return dedupeByVisualSignature(pinned).slice(0, featuredProductsLimit);
      }
      const pinnedSet = new Set(pinned.map(p => p.id));
      return dedupeByVisualSignature([...pinned, ...ranked.filter(p => !pinnedSet.has(p.id))]).slice(0, featuredProductsLimit);
    }
    return dedupeByVisualSignature(ranked).slice(0, featuredProductsLimit);
  }, [
    sanitizedProductsPool,
    displayCfg.pinnedProductIds,
    displayCfg.featuredProductsMode,
    featuredProductsLimit
  ]);

  // Strictly bounded Latest Buy Offers (RFQs) respecting CMS pinned/mode/grid layout + big orders first
  const recentRfqsLayout = layouts.recentRfqs || DEFAULT_SITE_SECTION_LAYOUTS.recentRfqs;
  const recentRfqsLimit = useMemo(() => {
    const rawLimit =
      recentRfqsLayout.autoSyncCount && recentRfqsLayout.layoutMode === 'GRID'
        ? recentRfqsLayout.columns * recentRfqsLayout.rows
        : recentRfqsLayout.itemCount;
    return clampGridInt(rawLimit, 4, 20, 12);
  }, [recentRfqsLayout]);

  const sanitizedRfqs = useMemo(() => {
    const base = rfqs && rfqs.length > 0 ? rfqs : getCatalogRfqs();
    const hidden = new Set(displayCfg.hiddenRfqIds || []);
    const mergedMap = new Map<string, RfqRequirement>();
    filterFreshListings([...liveFeedRfqs, ...base]).forEach(item => {
      if (item && item.id && !hidden.has(item.id) && !mergedMap.has(item.id)) {
        mergedMap.set(item.id, sanitizeRfqForB2B(item));
      }
    });
    const sorted = sortRfqsRealFirst(Array.from(mergedMap.values()));
    const pinnedIds = displayCfg.pinnedRfqIds || [];
    const mode = displayCfg.featuredRfqsMode || 'PINNED_FIRST';

    const dedupeRfqList = (list: RfqRequirement[]): RfqRequirement[] => {
      const seenTitleVol = new Set<string>();
      const seenBaseTitle = new Set<string>();
      const famCount = new Map<string, number>();
      return list.filter(r => {
        const text = `${r.productName || r.title || ''}`.toLowerCase();
        const norm = text
          .replace(/^wanted:\s*/i, '')
          .replace(/\b\d[\d,]*\s*(mt|metric tons?|tons?|barrels?|bbl|kg|liters?|litres?|units?|pieces?|pcs|meters?|drums?|gallons?|containers?|fcl|teu)\b/gi, ' ')
          .replace(/[^a-z0-9]+/g, ' ')
          .trim()
          .slice(0, 48);
        const supplierKey = String(r.buyerCompany || r.buyerName || '').toLowerCase().trim();
        const countryKey = String(r.buyerCountry || '').toLowerCase().trim();
        const sig = `${norm}::${supplierKey}::${countryKey}`;
        if (norm && (seenTitleVol.has(sig) || seenBaseTitle.has(norm))) return false;
        let fam = '';
        if (/\b(en\s*-?\s*590|ulsd|diesel\s*fuel)\b/.test(text) && !/generator|genset|tank|bladder/.test(text)) fam = 'en590';
        else if (/\b(jet\s*-?\s*a-?1|jp\s*-?\s*54|aviation\s*(?:turbine\s*)?(?:jet\s*)?fuel|aviation\s*kerosene)\b/.test(text)) fam = 'jet-a1';
        else if (/\b(icumsa\s*45|icumsa\s*150|refined\s*(?:cane\s*|white\s*)?sugar)\b/.test(text)) fam = 'icumsa';
        else if (/\b(basmati|1121\s*steam|golden\s*sella)\b/.test(text)) fam = 'basmati';
        else if (/\bvanilla\b/.test(text)) fam = 'vanilla';
        else if (/germanium|gecl4/.test(text)) fam = 'germanium';
        else if (/\b(crude\s*oil|espo|blco)\b/.test(text)) fam = 'crude-oil';
        else if (/\b(prilled\s*urea|granular\s*urea|urea\s*46|\burea\b)\b/.test(text)) fam = 'urea';
        else if (/\b(frozen\s*(?:prawns?|shrimp)|vannamei|black\s*tiger\s*prawns?|prawns?|shrimp)\b/.test(text)) fam = 'prawns';
        if (fam) {
          const c = famCount.get(fam) || 0;
          if (c >= 1) return false;
          famCount.set(fam, c + 1);
        }
        if (norm) {
          seenTitleVol.add(sig);
          seenBaseTitle.add(norm);
        }
        return true;
      });
    };

    let selected: RfqRequirement[];
    if (mode !== 'AUTO_LATEST' && pinnedIds.length > 0) {
      const byId = new Map(sorted.map(r => [r.id, r]));
      const pinned = pinnedIds.map(id => byId.get(id)).filter(Boolean) as RfqRequirement[];
      if (mode === 'PINNED_ONLY' && pinned.length > 0) {
        selected = dedupeRfqList(pinned).slice(0, recentRfqsLimit);
      } else {
        const pinnedSet = new Set(pinned.map(r => r.id));
        selected = dedupeRfqList([...pinned, ...sorted.filter(r => !pinnedSet.has(r.id))]).slice(0, recentRfqsLimit);
      }
    } else {
      selected = dedupeRfqList(sorted).slice(0, recentRfqsLimit);
    }

    // Deterministic mapped category beats any RFQ-id override: consult it
    // first so a stale/mismatched override can never resurface on a
    // homepage RFQ card. Overrides only apply to unmapped RFQs.
    const usedRfqUrls = new Set<string>();
    const normalizeImgKey = (u?: string) => String(u || '').trim().split('?')[0].toLowerCase();
    const rfqSubject = (r: RfqRequirement) => `${r.productName || r.title || ''} ${r.category || ''}`;
    for (const r of selected) {
      if (deterministicOverrideImageFor(rfqSubject(r))) continue;
      const directOv = r?.id ? productImageManagerService.getProductImage(r.id) : undefined;
      const k = normalizeImgKey(directOv);
      if (k) usedRfqUrls.add(k);
    }
    return selected.map(r => {
      const subject = rfqSubject(r);
      const fixed = deterministicOverrideImageFor(subject);
      if (fixed) {
        const variant = deterministicVariantFor(subject, `rfq:${r.id || ''}:${r.productName || r.title || ''}`, usedRfqUrls) || fixed;
        return { ...r, image: variant, image_url: variant, images: [variant] };
      }
      const directOv = r?.id ? productImageManagerService.getProductImage(r.id) : undefined;
      if (directOv) {
        return {
          ...r,
          image: directOv,
          image_url: directOv,
          images: [directOv]
        };
      }
      const rawUrl = String((r as any).image_url || (r as any).image || (r as any).images?.[0] || '').trim();
      const rawKey = normalizeImgKey(rawUrl);
      const needsFreshUnique =
        !rawUrl ||
        isGenericOrPlaceholderImageUrl(rawUrl) ||
        isMismatchedProductImageUrl(rawUrl, r.productName || r.title, r.category) ||
        usedRfqUrls.has(rawKey);
      const chosenUrl = needsFreshUnique
        ? pickVerifiedSectorImage(subject, r.id || r.productName || 'rfq', usedRfqUrls)
        : rawUrl;
      if (chosenUrl) {
        usedRfqUrls.add(chosenUrl);
        usedRfqUrls.add(normalizeImgKey(chosenUrl));
      }
      return {
        ...r,
        image: chosenUrl,
        image_url: chosenUrl,
        images: chosenUrl ? [chosenUrl] : []
      };
    });
  }, [
    rfqs,
    liveFeedRfqs,
    displayCfg.hiddenRfqIds,
    displayCfg.pinnedRfqIds,
    displayCfg.featuredRfqsMode,
    recentRfqsLimit
  ]);

  // Full supplier pool (live server registered + catalog)
  const allVisibleSuppliers = useMemo(() => {
    const hidden = new Set(displayCfg.hiddenSupplierIds || []);
    const pool = liveSuppliers && liveSuppliers.length > 0 ? liveSuppliers : getCatalogCompanies();
    return pool.filter(c => c && c.id && !hidden.has(c.id) && !isSyntheticOrMismatchedCatalogEntry(c));
  }, [liveSuppliers, displayCfg.hiddenSupplierIds]);

  // Audited Global Manufacturers & Suppliers (strictly bounded, unique product-of-supply media)
  const verifiedSuppliersLayout = layouts.verifiedSuppliers || DEFAULT_SITE_SECTION_LAYOUTS.verifiedSuppliers;
  const verifiedSuppliersLimit = useMemo(() => {
    const rawLimit =
      verifiedSuppliersLayout.autoSyncCount && verifiedSuppliersLayout.layoutMode === 'GRID'
        ? verifiedSuppliersLayout.columns * verifiedSuppliersLayout.rows
        : verifiedSuppliersLayout.itemCount;
    return clampGridInt(rawLimit, 3, 12, 8);
  }, [verifiedSuppliersLayout]);

  const verifiedSuppliersWithMedia = useMemo(() => {
    const pinnedIds = displayCfg.pinnedSupplierIds || [];
    // Eligibility gate first: pinned ids do not bypass it, and pool order
    // (newest registrations first, from getAllSuppliersWithUsers) must not
    // decide Featured — that is what duplicated Latest and surfaced
    // free/unverified/sample companies here.
    const eligible = allVisibleSuppliers.filter(isFeaturedEligibleCompany);
    const byId = new Map(eligible.map(c => [c.id, c]));
    const pinned = pinnedIds.map(id => byId.get(id)).filter(Boolean) as CompanyProfile[];
    const pinnedSet = new Set(pinned.map(c => c.id));
    const rankedRest = eligible
      .filter(c => !pinnedSet.has(c.id))
      .sort((a, b) => {
        const prioDiff = featuredPriorityRank(b) - featuredPriorityRank(a);
        if (prioDiff !== 0) return prioDiff;
        const tierDiff = featuredTierRank(b) - featuredTierRank(a);
        if (tierDiff !== 0) return tierDiff;
        return (Number(b.trustScore) || 0) - (Number(a.trustScore) || 0);
      });
    const ordered: CompanyProfile[] = [...pinned, ...rankedRest];
    const seenIds = new Set<string>();
    const seenNames = new Set<string>();
    const seenStems = new Set<string>();
    const dedupedOrdered = ordered.filter(c => {
      const n = normalizeCompanyNameKey(c.companyName);
      // Generic duplicate pattern: same lead word + same city (e.g. two
      // "Solar ... Hamburg" companies) shows once in Featured.
      const stem = `${n.split(' ')[0] || ''}::${String(c.city || '').toLowerCase().trim()}`;
      if (!n || seenIds.has(c.id) || seenNames.has(n) || (stem.split('::')[1] && seenStems.has(stem))) return false;
      seenIds.add(c.id);
      seenNames.add(n);
      seenStems.add(stem);
      return true;
    });
    const sliced = dedupedOrdered.slice(0, verifiedSuppliersLimit);
    const usedThumbs = new Set<string>([...featuredProductsList.map(p => p.images?.[0]), ...sanitizedRfqs.map(r => (r as any).image)].map(u => String(u || '').split('?')[0].toLowerCase().trim().replace(/^https?:\/\/(?:www\.)?tradeheaven\.net/, '')).filter(Boolean));
    return sliced.map(comp => ({
      company: comp,
      media: resolveSupplierProductMedia(comp, sanitizedProductsPool, usedThumbs)
    }));
  }, [allVisibleSuppliers, displayCfg.pinnedSupplierIds, verifiedSuppliersLimit, sanitizedProductsPool, featuredProductsList, sanitizedRfqs]);

  // Latest Registered Companies (prioritize newest added / server-registered companies, bounded to 8)
  const newlyRegisteredLayout =
    layouts.newlyRegisteredCompanies || DEFAULT_SITE_SECTION_LAYOUTS.newlyRegisteredCompanies!;
  const newlyRegisteredLimit = clampGridInt(newlyRegisteredLayout.itemCount, 4, 8, 8);
  const newlyRegisteredCompanies = useMemo(() => {
    const mockIds = new Set(getCatalogCompanies().map(c => c.id));
    // No company may appear in both Featured and Latest (by id or by
    // normalized name, since the same company can exist under two ids).
    // Sample/preview catalog entries are not registrations, so they are
    // excluded here too rather than backfilling Latest; real free
    // registrations remain eligible and keep their Free/Unverified badge.
    const featuredIds = new Set(verifiedSuppliersWithMedia.map(x => x.company.id));
    const featuredNames = new Set(
      verifiedSuppliersWithMedia.map(x => normalizeCompanyNameKey(x.company.companyName)).filter(Boolean)
    );
    const candidates = allVisibleSuppliers.filter(c => {
      if (featuredIds.has(c.id) || featuredNames.has(normalizeCompanyNameKey(c.companyName))) return false;
      if (c.status === 'SUSPENDED' || c.status === 'PENDING_REVIEW') return false;
      return !companyVerificationBadge(c).isSample;
    });
    const scored = [...candidates].sort((a, b) => {
      const aDyn = Number(!mockIds.has(a.id) || Boolean((a as any).isNewlyRegistered));
      const bDyn = Number(!mockIds.has(b.id) || Boolean((b as any).isNewlyRegistered));
      if (aDyn !== bDyn) return bDyn - aDyn;
      const aTsRaw = (a as any).createdAt
        ? Date.parse(String((a as any).createdAt))
        : a.kycVerificationDate
          ? Date.parse(`${a.kycVerificationDate}T00:00:00.000Z`)
          : 0;
      const bTsRaw = (b as any).createdAt
        ? Date.parse(String((b as any).createdAt))
        : b.kycVerificationDate
          ? Date.parse(`${b.kycVerificationDate}T00:00:00.000Z`)
          : 0;
      const aTs = Number.isFinite(aTsRaw) ? aTsRaw : 0;
      const bTs = Number.isFinite(bTsRaw) ? bTsRaw : 0;
      return bTs - aTs;
    });
    const seenIds = new Set<string>();
    const seenNames = new Set<string>();
    const deduped: CompanyProfile[] = [];
    for (const c of scored) {
      const n = normalizeCompanyNameKey(c.companyName);
      if (!n || seenIds.has(c.id) || seenNames.has(n)) continue;
      seenIds.add(c.id);
      seenNames.add(n);
      deduped.push(c);
      if (deduped.length >= newlyRegisteredLimit) break;
    }
    return deduped;
  }, [allVisibleSuppliers, newlyRegisteredLimit, verifiedSuppliersWithMedia]);

  // 6 Industry Sector Showcases (strictly compact: 4 products + up to 5 suppliers per sector)
  const sectorShowcasesData = useMemo(() => {
    // Homepage dedupe: Latest/featured products, Latest RFQs and the
    // verified-supplier strip already show these items/images — sector
    // hubs must not repeat them.
    const usedProductIds = new Set<string>(featuredProductsList.map(p => p.id));
    const usedImageKeys = new Set<string>(
      [...featuredProductsList.map(p => p.images?.[0]), ...sanitizedRfqs.map(r => (r as any).image), ...verifiedSuppliersWithMedia.map(x => x.media.productOfSupplyImage)]
        .map(u => String(u || '').split('?')[0].toLowerCase().trim().replace(/^https?:\/\/(?:www\.)?tradeheaven\.net/, '')).filter(Boolean)
    );
    const usedSupplierIds = new Set<string>(verifiedSuppliersWithMedia.map(x => x.company.id));
    return DEFAULT_SECTOR_SHOWCASES.map(sec => {
      const cfg = displayCfg.sectorShowcasesConfig?.[sec.id] || {};
      const productCap = clampGridInt(cfg.productCount, 2, 6, 4);
      const supplierCap = clampGridInt(cfg.supplierCount, 2, 6, 5);
      const hiddenProds = new Set(cfg.hiddenProductIds || []);
      const hiddenSups = new Set(cfg.hiddenSupplierIds || []);

      const matchingProds = sanitizedProductsPool.filter(p => {
        if (hiddenProds.has(p.id)) return false;
        if (!belongsToPrimarySector(p, sec.id)) return false;
        const hay = `${p.title || ''} ${p.category || ''} ${p.description || ''}`.toLowerCase();
        return sec.keywords.some(kw => hay.includes(kw));
      });

      const byProdId = new Map(sanitizedProductsPool.map(p => [p.id, p]));
      const pinnedProds = (cfg.pinnedProductIds || [])
        .map(id => byProdId.get(id))
        .filter((p): p is Product => Boolean(p && !hiddenProds.has(p.id) && belongsToPrimarySector(p, sec.id)));
      const pinnedProdIds = new Set(pinnedProds.map(p => p.id));

      const freshProds = matchingProds.filter(p => !pinnedProdIds.has(p.id) && !usedProductIds.has(p.id));
      const seenSectorTitle = new Set<string>();
      const chosenProds = [...pinnedProds, ...freshProds]
        .filter((p, idx, arr) => {
          if (arr.findIndex(x => x.id === p.id) !== idx) return false;
          const nt = String(p.title || '')
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, ' ')
            .trim()
            .slice(0, 48);
          if (nt && seenSectorTitle.has(nt)) return false;
          const imgKey = String(p.images?.[0] || '').split('?')[0].toLowerCase().trim().replace(/^https?:\/\/(?:www\.)?tradeheaven\.net/, '');
          if (imgKey && usedImageKeys.has(imgKey)) return false;
          if (nt) seenSectorTitle.add(nt);
          if (imgKey) usedImageKeys.add(imgKey);
          return true;
        })
        .slice(0, productCap);
      chosenProds.forEach(p => usedProductIds.add(p.id));

      const matchingSups = allVisibleSuppliers.filter(c => {
        if (hiddenSups.has(c.id)) return false;
        if (!belongsToPrimarySector(c, sec.id)) return false;
        const hay = `${c.companyName || ''} ${c.businessType || ''} ${c.description || ''}`.toLowerCase();
        return sec.keywords.some(kw => hay.includes(kw));
      });
      const bySupId = new Map(allVisibleSuppliers.map(c => [c.id, c]));
      const pinnedSups = (cfg.pinnedSupplierIds || [])
        .map(id => bySupId.get(id))
        .filter((c): c is CompanyProfile => Boolean(c && !hiddenSups.has(c.id) && belongsToPrimarySector(c, sec.id)));
      const pinnedSupIds = new Set(pinnedSups.map(c => c.id));
      const chosenSups = [...pinnedSups, ...matchingSups.filter(c => !pinnedSupIds.has(c.id) && !usedSupplierIds.has(c.id))]
        .slice(0, supplierCap);
      chosenSups.forEach(c => usedSupplierIds.add(c.id));

      return {
        ...sec,
        products: chosenProds,
        suppliers: chosenSups
      };
    }).filter(sec => sec.products.length >= 2);
  }, [sanitizedProductsPool, allVisibleSuppliers, displayCfg.sectorShowcasesConfig, featuredProductsList, sanitizedRfqs, verifiedSuppliersWithMedia]);

  const faqItems = useMemo(() => {
    const cmsFaqs = siteContent?.premiumPlansPage?.faqs;
    if (Array.isArray(cmsFaqs) && cmsFaqs.length > 0) return cmsFaqs;
    return [
      {
        q: 'How does Trade Heaven verify global buyers and factories?',
        a: 'Every verified supplier undergoes corporate registry validation, export license checks, and optional third-party SGS/TÜV pre-shipment inspections before receiving a verified badge.'
      },
      {
        q: 'How do bulk RFQ inquiries and quotation matching work?',
        a: 'Post your target product specifications, container quantity, and preferred Incoterms (FOB/CIF) once to receive competing direct factory quotations when real suppliers respond.'
      },
      {
        q: 'What payment and trade protection options are supported?',
        a: 'Direct Bank-to-Bank Trade Settlement (SWIFT MT103 / T/T, DLC, SBLC, CAD) + KYB Verification & SGS/Intertek Inspection Support tied to verified Bill of Lading documents.'
      }
    ];
  }, [siteContent?.premiumPlansPage?.faqs]);

  const getOrder = (sectionId: string, fallback: number): number => {
    const list = displayCfg.sectionOrder || [];
    const idx = list.indexOf(sectionId);
    return idx >= 0 ? idx : fallback;
  };

  const handleQuickRfqSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      sessionStorage.setItem(
        'trade_heaven_quick_rfq_prefill',
        JSON.stringify({
          productName: quickRfqProduct.trim(),
          quantity: quickRfqQty.trim(),
          unit: quickRfqUnit,
          category: quickRfqCategory
        })
      );
    } catch {}
    onOpenCreateRfq();
  };

  const rfqGridColsClass = getResponsiveGridColsClass(
    clampGridInt(recentRfqsLayout.columns, 2, 5, 4),
    false,
    true
  );
  const suppliersGridColsClass = getResponsiveGridColsClass(
    clampGridInt(verifiedSuppliersLayout.columns, 2, 4, 4),
    false,
    false
  );
  const newlyRegGridColsClass = getResponsiveGridColsClass(
    clampGridInt(newlyRegisteredLayout.columns, 2, 4, 4),
    false,
    false
  );

  return (
    <div className="flex flex-col gap-6 sm:gap-8">
      {/* 2. Latest Verified Buyer RFQs (Big Orders & Pinned RFQs First, Strictly Bounded) */}
      {vis.recentRfqs !== false && sanitizedRfqs.length > 0 && (
        <section
          id="homepage-recent-rfqs-section"
          style={{ order: getOrder('recentRfqs', 2) }}
          className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-7 shadow-2xs space-y-4 sm:space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-slate-200 pb-3.5 sm:pb-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                <TrendingUp className="w-3.5 h-3.5" />
                <span>{sectionStyles.recentRfqs?.customEyebrow || 'Global Buyer RFQs & Market Leads'}</span>
              </div>
              <h2 className="text-lg sm:text-xl font-black text-[#0F294D] tracking-tight">
                {sectionStyles.recentRfqs?.customHeading || 'Active International Purchase Requirements'}
              </h2>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onOpenCreateRfq}
                className="px-3.5 py-2 rounded-lg bg-[#EA580C] hover:bg-orange-700 text-white font-bold text-xs transition-colors cursor-pointer"
              >
                Post Buying Requirement
              </button>
              <button
                type="button"
                onClick={() => (onNavigateToRfqs ? onNavigateToRfqs('') : onNavigate('BUY_LEADS'))}
                className="px-3.5 py-2 rounded-lg bg-[#0F294D] hover:bg-blue-900 text-white font-bold text-xs inline-flex items-center gap-1 transition-colors cursor-pointer"
              >
                <span>All RFQs</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className={`grid ${rfqGridColsClass} gap-3 sm:gap-4`}>
            {sanitizedRfqs.map((rfq, idx) => {
              const safeQty = Math.max(1, Number(rfq.targetQuantity || 20));
              const safeBids = Math.max(0, Number(rfq.quotesCount || 0));
              const safePrice = ['showcase_template','public_listing'].includes(String((rfq as any).provenance||'')) ? 0 : Number(rfq.targetPriceUsd || 0) > 0 ? Number(rfq.targetPriceUsd) : 0;
              const rawPhoto =
                (rfq as any).image_url || (rfq as any).image || (rfq as any).images?.[0] || '';
              return (
                <article
                  key={rfq.id}
                  onClick={() => (onSelectRfq ? onSelectRfq(rfq) : onNavigate('BUY_LEADS'))}
                  className="bg-white border border-slate-200 hover:border-[#0F294D] rounded-xl overflow-hidden flex flex-col justify-between transition-all hover:shadow-md cursor-pointer group"
                >
                  <div>
                    <div className="relative aspect-4/3 bg-slate-50 border-b border-slate-100 overflow-hidden">
                      <SafeImage
                        src={rawPhoto}
                        alt={rfq.productName || rfq.title || 'Buyer Requirement'}
                        productId={rfq.id}
                        productTitle={rfq.productName || rfq.title}
                        category={rfq.category}
                        type="rfq"
                        isThumbnail={true}
                        enableAdminImageEdit={true}
                        siteLocationLabel="Homepage Recent RFQs"
                        onAdminOpenTarget={() => (onSelectRfq ? onSelectRfq(rfq) : onNavigate('BUY_LEADS'))}
                        loading={idx < 4 ? 'eager' : 'lazy'}
                        decoding="async"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    </div>

                    <div className="p-2.5 sm:p-3.5 space-y-2">
                      <div className="flex items-center justify-between gap-1.5 text-[10px]">
                        <span className="inline-flex items-center gap-1 font-bold text-blue-700 truncate">
                          <Globe2 className="w-3 h-3 shrink-0" />
                          <span className="truncate">{rfq.category || 'Bulk Sourcing'}</span>
                        </span>
                        {isSampleOrGeneratedRfq(rfq) ? (
                          <span className="font-bold text-amber-800 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded shrink-0">
                            {(rfq as any).provenance === 'public_listing' ? 'Public Listing' : (rfq as any).provenance === 'showcase_template' ? 'Showcase' : 'Market Demand'}
                          </span>
                        ) : (
                          <span className="font-bold text-emerald-700 shrink-0 tabular-nums">
                            {safeBids} Quotes
                          </span>
                        )}
                      </div>

                      <h3 className="text-xs sm:text-sm font-bold text-slate-900 group-hover:text-[#0F294D] line-clamp-2 leading-snug min-h-[2.25rem]">
                        {rfq.productName || rfq.title}
                      </h3>

                      <div className="grid grid-cols-2 gap-1.5 pt-0.5 text-[10px] sm:text-[11px]">
                        <div className="bg-slate-50 rounded-lg px-2 py-1.5 border border-slate-100">
                          <span className="block text-[9px] text-slate-500 uppercase">Volume</span>
                          <strong className="font-mono text-slate-900 block truncate">
                            {safeQty.toLocaleString()} {rfq.quantityUnit}
                          </strong>
                        </div>
                        <div
                          className="bg-slate-50 rounded-lg px-2 py-1.5 border border-slate-100"
                          title={`Target: ${formatPrice(safePrice)} / ${singularizeUnit(rfq.quantityUnit)} • Est. Order Value: ${formatPrice(Math.round(safeQty * safePrice))}`}
                        >
                          <span className="block text-[9px] text-slate-500 uppercase">Target Price</span>
                          <strong className="font-mono text-emerald-700 block truncate">
                            {safePrice > 0 ? `${formatPrice(safePrice)}/${singularizeUnit(rfq.quantityUnit)}` : 'Price on request'}
                          </strong>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="px-2.5 sm:px-3.5 py-2 bg-[#F8FAFC] border-t border-slate-100 flex items-center justify-between gap-1.5 text-[10px] sm:text-[11px] text-slate-600">
                    <span className="inline-flex items-center gap-1 min-w-0 truncate font-semibold">
                      <CountryFlag country={rfq.buyerCountry} size="xs" />
                      <span className="truncate">{rfq.buyerCountry}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 font-bold text-[#EA580C] shrink-0">
                      <Clock className="w-3 h-3 text-slate-400 hidden sm:inline" />
                      <span className="hidden sm:inline text-[10px] text-slate-500 font-normal">
                        {rfq.postedLabel || getFreshRfqDate(rfq)}
                      </span>
                      <span>'View details →'</span>
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* 3. Featured Wholesale Products (Strictly Bounded — Never Endless) */}
      {vis.featuredProducts !== false && (
        <div style={{ order: getOrder('featuredProducts', 3) }}>
          <FeaturedProductsCarousel
            products={featuredProductsList}
            selectedCategory={null}
            onSelectProduct={onSelectProduct}
            onContactSupplier={onContactSupplier}
            onViewAllProducts={() =>
              onNavigateToCategory ? onNavigateToCategory('ALL') : onNavigate('PRODUCT_DIRECTORY')
            }
            formatPrice={formatPrice}
            isLoading={isLoadingProducts}
            layoutMode={featuredProductsLayout.layoutMode || 'GRID'}
            desktopColumns={featuredProductsLayout.columns || 6}
            rows={featuredProductsLayout.rows || 4}
            autoSlide={featuredProductsLayout.autoSlide !== false}
            autoSlideIntervalMs={featuredProductsLayout.autoSlideIntervalMs || 4500}
            customEyebrow={sectionStyles.featuredProducts?.customEyebrow}
            customHeading={sectionStyles.featuredProducts?.customHeading}
            customSubheading={sectionStyles.featuredProducts?.customSubheading}
          />
        </div>
      )}

      {/* 4. Auto-Sliding Company Advertisements */}
      {vis.companyAds !== false && (
        <div style={{ order: getOrder('companyAds', 4) }}>
          <SlidingCompanyAdsSection
            onOpenStorefront={onOpenStorefront}
            onOpenCreateRfq={onOpenCreateRfq}
            onNavigate={onNavigate}
          />
        </div>
      )}

      {/* 5. International Trade Events */}
      {vis.tradeEvents !== false && (
        <div style={{ order: getOrder('tradeEvents', 5) }}>
          <GlidingTradeEventsSection onNavigate={onNavigate} onOpenCreateRfq={onOpenCreateRfq} />
        </div>
      )}

      {/* 6. Industry Sector Showcases (6 Compact Commodity Sectors) */}
      {vis.sectorShowcases !== false && sectorShowcasesData.length > 0 && (
        <section
          id="homepage-sector-showcases"
          style={{ order: getOrder('sectorShowcases', 6) }}
          className="space-y-4 sm:space-y-5"
        >
          {sectorShowcasesData.map((sector, sectorIdx) => {
            const sectorCityBg =
              SECTOR_CITY_BG_MAP[sector.id] ||
              SECTOR_CITY_BG_FALLBACKS[sectorIdx % SECTOR_CITY_BG_FALLBACKS.length];
            return (
            <div
              key={sector.id}
              className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs"
            >
              <div className="grid grid-cols-1 lg:grid-cols-12">
                {/* Left Sector Summary & Featured Exporters with Real City Skyline Background */}
                <div className="lg:col-span-3 relative overflow-hidden bg-[#0F294D] text-white p-4 sm:p-5 flex flex-col justify-between gap-4">
                  <img
                    src={sectorCityBg}
                    alt={`${sector.title} Global Trade Hub City`}
                    loading={sectorIdx < 2 ? 'eager' : 'lazy'}
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none"
                  />
                  <div className="absolute inset-0 bg-gradient-to-b from-[#0F294D]/82 via-[#0F294D]/75 to-[#0F294D]/90 pointer-events-none" />
                  <div className="relative z-10 space-y-2">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                      Industry Sector Hub
                    </div>
                    <h3 className="text-base sm:text-lg font-black leading-tight tracking-tight">
                      {sector.title}
                    </h3>
                    <div className="pt-2 space-y-1.5 border-t border-white/20">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-200">
                        Featured Sector Suppliers
                      </div>
                      {sector.suppliers.map(sup => (
                        <button
                          key={sup.id}
                          type="button"
                          onClick={() => onOpenStorefront(sup.id)}
                          className="w-full text-left flex items-center justify-between gap-2 py-1 px-2 rounded-lg bg-slate-950/50 hover:bg-white/20 transition-colors cursor-pointer group"
                        >
                          <span className="inline-flex items-center gap-1.5 min-w-0 text-xs text-white group-hover:text-amber-300">
                            <CountryFlag country={sup.country} size="xs" />
                            <span className="truncate font-medium">{sup.companyName}</span>
                          </span>
                          <ArrowRight className="w-3 h-3 text-slate-300 group-hover:text-amber-300 shrink-0" />
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      onNavigateToCategory
                        ? onNavigateToCategory(sector.title)
                        : onNavigate('PRODUCT_DIRECTORY')
                    }
                    className="relative z-10 w-full py-2 px-3 rounded-lg bg-[#EA580C] hover:bg-orange-600 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-sm"
                  >
                    <span>Explore Sector</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Right Adaptive Product Grid (prevents empty half-row gaps when a sector has 1–3 products) */}
                <div className="lg:col-span-9 p-3.5 sm:p-5">
                  <div className={`grid gap-3 ${sector.products.length <= 2 ? 'grid-cols-1 sm:grid-cols-2' : sector.products.length === 3 ? 'grid-cols-2 md:grid-cols-3' : 'grid-cols-2 sm:grid-cols-2 md:grid-cols-4'}`}>
                    {sector.products.map(prod => {
                      const spec = resolveRealisticB2bMoq(prod);
                      const isTieredProd = ['showcase_template','public_listing'].includes(String((prod as any).provenance||'')) || (prod as any).isSample || (prod as any).previewOnly;
                      const unitPrice = isTieredProd ? 0 :
                        Number(prod.fobPriceUsd || 0) > 0
                          ? Number(prod.fobPriceUsd)
                          : spec.benchmarkUnitPriceUsd;
                      const priceTiers = Array.isArray(prod.priceTiers) ? prod.priceTiers.filter(t => Number(t?.priceUsd || 0) > 0) : [];
                      const minUnitPrice = Number(priceTiers[priceTiers.length - 1]?.priceUsd ?? unitPrice) || unitPrice;
                      const maxUnitPrice = Number(priceTiers[0]?.priceUsd ?? unitPrice) || unitPrice;
                      return (
                        <article
                          key={prod.id}
                          onClick={() => onSelectProduct(prod)}
                          className="rounded-xl border border-slate-200 hover:border-[#0F294D] hover:shadow-md transition-all cursor-pointer flex flex-col justify-between overflow-hidden group bg-white"
                        >
                          <div>
                            <div className="aspect-4/3 bg-slate-50 border-b border-slate-100 overflow-hidden">
                              <SafeImage
                                src={prod.images?.[0] || ''}
                                alt={prod.title}
                                productId={prod.id}
                                productTitle={prod.title}
                                category={prod.category}
                                type="product"
                                isThumbnail={true}
                                enableAdminImageEdit={true}
                                siteLocationLabel="Homepage Sector Showcase"
                                onAdminOpenTarget={() => onSelectProduct(prod)}
                                loading={sectorIdx < 2 ? 'eager' : 'lazy'}
                                decoding="async"
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                              />
                            </div>
                            <div className="p-2.5 space-y-1">
                              <h4 className="text-xs font-bold text-slate-900 group-hover:text-[#0F294D] line-clamp-2 leading-snug min-h-[2rem]">
                                {prod.title}
                              </h4>
                              <div className="text-xs font-black text-[#0F294D] tabular-nums truncate">
                                {unitPrice > 0 ? (minUnitPrice > 0 && maxUnitPrice > minUnitPrice ? `${formatPrice(minUnitPrice)} – ${formatPrice(maxUnitPrice)}` : formatPrice(unitPrice)) : 'Price on request'}
                                <span className="text-[10px] font-medium text-slate-500"> / {spec.unitSingular}</span>
                              </div>
                              <div className="text-[10px] text-slate-500 truncate">
                                MOQ: <strong className="text-slate-700">{spec.moq.toLocaleString()} {spec.moq === 1 ? spec.unitSingular : spec.unit}</strong>
                              </div>
                            </div>
                          </div>
                          <div className="px-2.5 py-1.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-1 text-[10px] text-slate-600">
                            <span className="inline-flex items-center gap-1 min-w-0 truncate">
                              <CountryFlag country={prod.supplierCountry} size="xs" />
                              <span className="truncate">{prod.supplierCountry}</span>
                            </span>
                            {(prod as any).isSample || (prod as any).previewOnly || prod.supplierTier === 'SAMPLE' ? (
                              <span className="text-amber-800 font-bold shrink-0">Market Demand</span>
                            ) : (
                            <button
                              type="button"
                              onClick={e => {
                                e.stopPropagation();
                                onContactSupplier(prod);
                              }}
                              className="text-[#EA580C] font-bold hover:underline shrink-0 cursor-pointer"
                            >
                              Inquire
                            </button>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
            );
          })}
        </section>
      )}

      {/* 7. Inline "Let The Right Supplier Find You" Quick RFQ Form */}
      {vis.inlineRfqForm !== false && (
        <section
          id="homepage-inline-rfq-section"
          style={{ order: getOrder('inlineRfqForm', 7) }}
          className="relative overflow-hidden bg-[#0F294D] text-white rounded-2xl p-5 sm:p-7 shadow-sm border border-blue-900/40"
        >
          <img
            src={inlineRfqPortBg}
            alt="Global Container Shipping & Port Logistics"
            loading="lazy"
            decoding="async"
            className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0F294D]/88 via-[#0F294D]/75 to-[#0F294D]/65 pointer-events-none" />
          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-5 space-y-2.5">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                <span>One Request · Multiple Supplier Quotes</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-black tracking-tight leading-tight">
                Let The Right Supplier Find You
              </h2>
              <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                Tell global manufacturers your exact target product, volume, and delivery terms. Compare direct FOB/CIF proposals without broker markup.
              </p>
              <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-slate-200 font-semibold">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  <span>Direct Supplier Inquiries</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="w-4 h-4 text-amber-300" />
                  <span>Buyer Privacy Protected</span>
                </span>
              </div>
            </div>

            <form
              onSubmit={handleQuickRfqSubmit}
              className="lg:col-span-7 bg-white text-slate-900 rounded-xl p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-12 gap-3 shadow-lg"
            >
              <div className="sm:col-span-6">
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Product Name / Specification
                </label>
                <input
                  type="text"
                  value={quickRfqProduct}
                  onChange={e => setQuickRfqProduct(e.target.value)}
                  placeholder="e.g. Refined ICUMSA 45 Sugar, EN590 Diesel"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs focus:outline-none focus:border-[#0F294D]"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Order Quantity
                </label>
                <input
                  type="number"
                  min={1}
                  value={quickRfqQty}
                  onChange={e => setQuickRfqQty(e.target.value)}
                  placeholder="e.g. 500"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs focus:outline-none focus:border-[#0F294D]"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Unit
                </label>
                <select
                  value={quickRfqUnit}
                  onChange={e => setQuickRfqUnit(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-xs bg-white focus:outline-none focus:border-[#0F294D]"
                >
                  <option value="Metric Tons">Metric Tons</option>
                  <option value="Containers (40HQ)">Containers (40HQ)</option>
                  <option value="Pieces">Pieces</option>
                  <option value="Barrels">Barrels</option>
                  <option value="Kilograms">Kilograms</option>
                </select>
              </div>
              <div className="sm:col-span-7">
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Industry Category
                </label>
                <select
                  value={quickRfqCategory}
                  onChange={e => setQuickRfqCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white focus:outline-none focus:border-[#0F294D]"
                >
                  <option value="">Select Industry Sector (Optional)</option>
                  {(CATEGORIES_TREE || []).slice(0, 20).map(cat => (
                    <option key={cat.id} value={cat.name}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-5 flex items-end">
                <button
                  type="submit"
                  className="w-full py-2 px-4 rounded-lg bg-[#EA580C] hover:bg-orange-700 text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Post Buy Requirement</span>
                </button>
              </div>
            </form>
          </div>
        </section>
      )}

      {/* 8. Verified B2B Industries & Category Mega Showcase */}
      {vis.categoryShowcase !== false && (
        <div style={{ order: getOrder('categoryShowcase', 8) }}>
          <CategoryMegaMenu
            selectedCategory={null}
            onSelectCategory={catName =>
              onNavigateToCategory ? onNavigateToCategory(catName) : onNavigate('PRODUCT_DIRECTORY')
            }
            onNavigateToCategory={onNavigateToCategory}
            onNavigateToSuppliers={onNavigateToSuppliers}
            onNavigateToRfqs={onNavigateToRfqs}
            onNavigate={onNavigate}
            onOpenCreateRfq={onOpenCreateRfq}
          />
        </div>
      )}

      {/* 9. Latest Registered Companies */}
      {vis.newlyRegistered !== false && newlyRegisteredCompanies.length > 0 && (
        <section
          id="homepage-newly-registered-section"
          style={{ order: getOrder('newlyRegistered', 9) }}
          className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-7 shadow-2xs space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-slate-200 pb-3.5">
            <div className="space-y-0.5">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-blue-700">
                <UserPlus className="w-3.5 h-3.5" />
                <span>Fresh Export Members</span>
              </div>
              <h2 className="text-lg sm:text-xl font-black text-[#0F294D] tracking-tight">
                Latest Registered Companies
              </h2>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => (onNavigateToSuppliers ? onNavigateToSuppliers('') : onNavigate('SUPPLIERS_DIRECTORY'))}
                className="px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs inline-flex items-center gap-1 transition-colors cursor-pointer"
              >
                <span>All Companies</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className={`grid ${newlyRegGridColsClass} gap-3`}>
            {newlyRegisteredCompanies.map(comp => (
              <button
                key={comp.id}
                type="button"
                onClick={() => onOpenStorefront(comp.id)}
                className="text-left p-3.5 rounded-xl border border-slate-200 hover:border-[#0F294D] hover:shadow-sm bg-slate-50/50 hover:bg-white transition-all cursor-pointer flex flex-col justify-between gap-2"
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600">
                      <CountryFlag country={comp.country} size="xs" />
                      <span className="truncate">{comp.country}</span>
                    </span>
                    <span className="text-[10px] font-bold text-slate-700">
                      {getEntityVerificationBadge({
                        tier: comp.tier,
                        isVerifiedKYC: comp.isVerifiedKYC,
                        trustScore: comp.trustScore,
                        membershipStatus: (comp as any).membershipStatus
                      }).badgeText}
                    </span>
                  </div>
                  <div className="font-bold text-xs sm:text-sm text-slate-900 line-clamp-1">
                    {comp.companyName}
                  </div>
                  <div className="text-[11px] text-slate-500 line-clamp-1">
                    {comp.businessType || comp.city || 'Global Supplier'}
                  </div>
                </div>
                <div className="text-[11px] font-bold text-[#0F294D] inline-flex items-center gap-1">
                  <span>View Storefront</span>
                  <ArrowRight className="w-3 h-3" />
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* 10. Verified Global Suppliers (Product-of-Supply Thumbnails, Strictly Bounded) */}
      {vis.verifiedSuppliers !== false && verifiedSuppliersWithMedia.length > 0 && (
        <section
          id="homepage-verified-suppliers-section"
          style={{ order: getOrder('verifiedSuppliers', 10) }}
          className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-7 shadow-2xs space-y-4 sm:space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-slate-200 pb-3.5 sm:pb-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-blue-700">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Global Manufacturers &amp; Exporters</span>
              </div>
              <h2 className="text-lg sm:text-xl font-black text-[#0F294D] tracking-tight">
                Featured Global Suppliers
              </h2>
            </div>
            <button
              type="button"
              onClick={() => (onNavigateToSuppliers ? onNavigateToSuppliers('') : onNavigate('SUPPLIERS_DIRECTORY'))}
              className="px-3.5 py-2 rounded-lg bg-[#0F294D] hover:bg-blue-900 text-white font-bold text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer self-start sm:self-auto"
            >
              <span>Browse All Suppliers</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className={`grid ${suppliersGridColsClass} gap-3.5 sm:gap-4`}>
            {verifiedSuppliersWithMedia.map(({ company: comp, media }) => (
              <a
                key={comp.id}
                href={getCompanyPath(comp)}
                onClick={(e) => {
                  if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                    e.preventDefault();
                    onOpenStorefront(comp.id);
                  }
                }}
                className="rounded-xl border border-slate-200 hover:border-[#0F294D] hover:shadow-md bg-white transition-all cursor-pointer flex flex-col justify-between overflow-hidden group"
              >
                <div>
                  <div className="relative aspect-16/10 bg-slate-100 border-b border-slate-100 overflow-hidden">
                    <SafeImage
                      src={media.productOfSupplyImage}
                      alt={media.productOfSupplyTitle || comp.companyName}
                      productId={media.directProducts.length > 0 ? (media.productOfSupplyId || comp.id) : comp.id}
                      productTitle={media.productOfSupplyTitle || comp.companyName}
                      category={media.productOfSupplyCategory || comp.businessType}
                      type="product"
                      isThumbnail={true}
                      enableAdminImageEdit={true}
                      siteLocationLabel="Suppliers Showcase"
                      onAdminOpenTarget={() => onOpenStorefront(comp.id)}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  </div>
                  <div className="p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700 truncate">
                        <CountryFlag country={comp.country} size="xs" />
                        <span className="truncate">{comp.country}</span>
                      </span>
                      {(() => {
                        const badge = getEntityVerificationBadge({
                          tier: comp.tier,
                          isVerifiedKYC: comp.isVerifiedKYC,
                          trustScore: comp.trustScore,
                          membershipStatus: (comp as any).membershipStatus
                        });
                        return (
                          <span
                            className={`text-[10px] font-extrabold px-2 py-0.5 rounded border shrink-0 ${
                              badge.isFree
                                ? 'text-slate-700 bg-slate-100 border-slate-200'
                                : 'text-amber-800 bg-amber-50 border-amber-200'
                            }`}
                          >
                            {badge.tierLabel}
                          </span>
                        );
                      })()}
                    </div>
                    <h3 className="font-bold text-sm text-slate-900 group-hover:text-[#0F294D] line-clamp-1 flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                      <span className="truncate">{comp.companyName}</span>
                    </h3>
                    <p className="text-xs text-slate-600 line-clamp-2 min-h-[2rem]">
                      {comp.description}
                    </p>
                  </div>
                </div>

                <div className="px-3.5 py-2.5 bg-[#F8FAFC] border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-600">
                  {(() => {
                    const badge = getEntityVerificationBadge({
                      tier: comp.tier,
                      isVerifiedKYC: comp.isVerifiedKYC,
                      trustScore: comp.trustScore,
                      membershipStatus: (comp as any).membershipStatus
                    });
                    if (badge.isKycVerified) {
                      return (
                        <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>
                            {badge.trustScore !== null
                              ? `KYC Verified · Trust ${badge.trustScore}%`
                              : 'KYC Verified'}
                          </span>
                        </span>
                      );
                    }
                    return (
                      <span className="inline-flex items-center gap-1 font-semibold text-slate-500">
                        <span>{badge.isSample ? 'Market Demand' : 'Documents on request'}</span>
                      </span>
                    );
                  })()}
                  <span className="inline-flex items-center gap-1 text-slate-500">
                    <MapPin className="w-3 h-3" />
                    <span className="truncate max-w-[110px]">{comp.city || comp.country}</span>
                  </span>
                </div>
              </a>
            ))}
          </div>
        </section>
      )}

      {/* 11. Partner Onboarding Banner (with CMS editable image) */}
      {vis.onboardingBanner !== false && (
        <section
          id="homepage-onboarding-banner"
          style={{ order: getOrder('onboardingBanner', 11) }}
          className="relative overflow-hidden bg-[#0F294D] text-white rounded-2xl p-6 sm:p-8 border border-slate-800"
        >
          {siteContent?.homepage?.onboardingBannerImage && (
            <img
              data-cms-key="homepage.onboardingBannerImage"
              src={siteContent.homepage.onboardingBannerImage}
              alt="Partner Onboarding"
              loading="lazy"
              decoding="async"
              className="absolute inset-0 w-full h-full object-cover opacity-20 pointer-events-none"
            />
          )}
          <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="space-y-1.5 max-w-2xl">
              <h2 className="text-xl sm:text-2xl font-black tracking-tight">
                {siteContent?.homepage?.onboardingBannerTitle || 'Ready to Connect With'}{' '}
                <span className="text-amber-300">
                  {siteContent?.homepage?.onboardingBannerHighlight ||
                    'Global Buyers & Export Suppliers?'}
                </span>
              </h2>
              <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                {siteContent?.homepage?.onboardingBannerDesc ||
                  'List your company catalog, browse active buyer RFQs, and connect directly under transparent FOB/CIF LC & TT terms.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {onOpenRegisterFree && (
                <button
                  type="button"
                  onClick={onOpenRegisterFree}
                  className="px-5 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs cursor-pointer transition-colors"
                >
                  Join Free Today
                </button>
              )}
              <button
                type="button"
                onClick={onOpenCreateRfq}
                className="px-5 py-2.5 rounded-lg bg-[#EA580C] hover:bg-orange-600 text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Submit Buyer RFQ</span>
              </button>
            </div>
          </div>
        </section>
      )}

      {/* 12. Verified Customer Reviews & Dynamic B2B FAQs */}
      {vis.faqSection !== false && (
        <div style={{ order: getOrder('faqSection', 12) }} className="space-y-6">
          <CustomerReviews />

          <section
            id="homepage-faq-section"
            className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-7 shadow-2xs space-y-4"
          >
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 pb-3.5">
              <div>
                <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-blue-700">
                  <HelpCircle className="w-3.5 h-3.5" />
                  <span>Trade Assurance &amp; Sourcing Help</span>
                </div>
                <h2 className="text-lg sm:text-xl font-black text-[#0F294D] tracking-tight mt-0.5">
                  Frequently Asked Questions
                </h2>
              </div>
            </div>

            <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
              {faqItems.map((item, idx) => {
                const isOpen = openFaqIdx === idx;
                return (
                  <div key={idx} className="bg-white">
                    <button
                      type="button"
                      onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                      className="w-full px-4 py-3.5 text-left flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      <span className="text-xs sm:text-sm font-bold text-slate-900">{item.q}</span>
                      <ChevronDown
                        className={`w-4 h-4 text-slate-500 shrink-0 transition-transform ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div className="px-4 pb-4 text-xs sm:text-sm text-slate-600 leading-relaxed bg-slate-50/50">
                        {item.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* 13. Suppliers by Region Bar */}
      {vis.regionBar !== false && (
        <div style={{ order: getOrder('regionBar', 13) }}>
          <SuppliersByRegionBar
            onSelectCountry={countryId => {
              if (onSelectCountry) onSelectCountry(countryId);
              else onNavigate('COUNTRY_HUB');
            }}
            onKeywordClick={kw => {
              if (onNavigateToCategory) onNavigateToCategory('ALL', kw);
              else onNavigate('PRODUCT_DIRECTORY');
            }}
          />
        </div>
      )}
      <div style={{ order: 14 }}>
        <SeoCrossLinksSection context="home" className="rounded-xl border mt-2" />
      </div>
    </div>
  );
};
