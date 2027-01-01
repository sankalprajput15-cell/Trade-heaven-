import { isAdminSamplePreview, filterPublicReal } from '../utils/publicVisibility';
import { CompanyProfile, Incoterm, Product, SupplierTier } from '../types';
import { resolveRealisticB2bMoq } from '../utils/b2bTradeSanitizer';
import {
  classifyCommodityDomain,
  INDUSTRY_SUPPLIER_SUFFIXES,
  sanitizeCommodityListing,
} from '../utils/commodityUnits';
import { getCatalogProducts } from '../data/catalogLoader';
import { productImageManagerService } from './productImageManagerService';
import { isGenericOrPlaceholderImageUrl, isMismatchedProductImageUrl } from '../utils/imageUrlUtils';
import {
  VISUALLY_VERIFIED_BUYER_IMAGE_POOLS,
  detectBuyerVisualSector,
  isCleanVerifiedBuyerBannerUrl
} from '../utils/buyerVisualsAndMetrics';
import bulkTradeHeroImg from '../assets/images/b2b_bulk_trade_hero_1795156798871.webp';
import factoryMachineryHeroImg from '../assets/images/b2b_factory_machinery_hero_1795156798466.webp';
import globalLogisticsHeroImg from '../assets/images/b2b_global_logistics_hero_1795156803921.webp';
import defaultCatalogImg from '../assets/images/regenerated_image_1794231796775.jpg';

const BUNDLED_CATALOG_FALLBACKS = [
  bulkTradeHeroImg,
  factoryMachineryHeroImg,
  globalLogisticsHeroImg,
  defaultCatalogImg
];

const CURATED_DISK_COMMODITY_IMAGES: Array<{ pattern: RegExp; urls: readonly string[] }> = [
  {
    pattern: /\b(?:en\s*-?\s*590|en590|ulsd|diesel|gas\s*oil|automotive\s*diesel|gasoil)\b/i,
    urls: VISUALLY_VERIFIED_BUYER_IMAGE_POOLS.en590_diesel
  },
  {
    pattern: /\b(?:jet\s*-?\s*a\s*-?\s*1|jp\s*-?\s*54|aviation\s*fuel|aviation\s*kerosene|turbine\s*fuel)\b/i,
    urls: VISUALLY_VERIFIED_BUYER_IMAGE_POOLS.aviation_fuel
  },
  {
    pattern: /\b(?:crude\s*oil|petroleum|refinery|bitumen|lng|lpg|lubricant|mazut|espo)\b/i,
    urls: VISUALLY_VERIFIED_BUYER_IMAGE_POOLS.petroleum_crude
  },
  {
    pattern: /\b(?:coal|anthracite|coking|briquette)\b/i,
    urls: VISUALLY_VERIFIED_BUYER_IMAGE_POOLS.coal
  },
  {
    pattern: /\b(?:solar|photovoltaic|pv\s*module|inverter|renewable|lithium|ess\s*battery)\b/i,
    urls: VISUALLY_VERIFIED_BUYER_IMAGE_POOLS.solar_renewable
  },
  {
    pattern: /\b(?:jam|jams|marmalade|preserve|preserves|fruit\s*spread|jelly)\b/i,
    urls: VISUALLY_VERIFIED_BUYER_IMAGE_POOLS.jam_spreads
  },
  {
    pattern: /\b(?:potato|potatoes|sweet\s*potato(?:es)?|vegetables?|produce|iqf|frozen\s*(?:food|veg|vegetable|vegetables|potato|potatoes|fruit|fruits|fries)|french\s*fries|onion|onions|tomato|tomatoes|carrot|carrots|ginger|garlic|mango|banana|apple|citrus|pulses?|lentils?|chickpeas?|beans?|peas?|yam|cassava|mushroom|rice|basmati|sugar|wheat|grains?|coffee|cocoa|spices?|vanilla|cashew|nuts?|agro|agri|food|honey|sauce|juice|fruits?|chocolate|snacks?|butter|cheese|milk|sunflower\s*oil|palm\s*oil|olive\s*oil|edible\s*oil|cooking\s*oil|coconut\s*oil)\b/i,
    urls: VISUALLY_VERIFIED_BUYER_IMAGE_POOLS.agro_food
  },
  {
    pattern: /\b(?:copper|cathode|millberry|steel|stainless|aluminum|aluminium|titanium|alloy|metal|ingot|billet|coil|rebar)\b/i,
    urls: VISUALLY_VERIFIED_BUYER_IMAGE_POOLS.copper_metal
  }
];

const REJECTED_CATALOG_UPLOAD_PATTERNS: RegExp[] = [
  /auto-refinery-en590-diesel-jet-494d2057d1de/i,
  /cat-en590-diesel-10ppm-fuel-3a8ee6673ceb/i,
  /auto-en590-diesel-10ppm-fuel-edc87800bda4/i,
  /auto-automotive-diesel-fuel-en-590-10-ppm-4a281f0a/i,
  /auto-automotive-diesel-fuel-en-590-10pp-d4152d507b/i,
  /auto-automotive-diesel-fuel-590-7dcf9ede6689/i,
  /auto-diesel-fuel-oil-319b5de9c01a/i,
  /auto-diesel-fuel-oil-135e5b2b2966/i,
  /auto-diesel-fuel-oil-tank-38bbfdd6d5c6/i,
  /auto-diesel-fuel-oil-tank-86a013b06229/i,
  /auto-diesel-fuel-oil-a018a0989e94/i,
  /auto-diesel-fuel-oil-15bb6eb7c466/i,
  /auto-diesel-fuel-oil-2e213d6e05db/i,
  /auto-diesel-fuel-oil-4be6c386929c/i,
  /auto-diesel-fuel-oil-5224a70eeda4/i,
  /auto-diesel-fuel-oil-ad6b43dab508/i,
  /auto-diesel-fuel-oil-bca25cdb70fe/i,
  /auto-diesel-fuel-oil-caab83a164c5/i,
  /auto-diesel-fuel-oil-e3220552bca8/i,
  /trade-heaven-automotive-diesel-fuel-en590-10ppm-u-249dc454be31/i,
  /trade-heaven-automotive-diesel-fuel-en590-10ppm-u-6cac7882373c/i,
  /trade-heaven-automotive-diesel-fuel-en590-10ppm-u-eccbdde49c37/i,
  /trade-heaven-espo-crude-oil-ocean-tanker-077c9b5aa27f/i,
  /auto-buyers-en590-export-5ed5912bd0ba/i,
  /auto-buyers-en590-iso-9001-sgs-inspected--07ea79426791/i,
  /trade-heaven-en590-10ppm-diesel-557e6404dde4/i,
  /trade-heaven-en590-10ppm-diesel-fuel-refinery-c982e42853df/i,
  /trade-heaven-en590-10ppm-ultra-low-sulfur-diesel-4-1795601622218/i,
  /trade-heaven-standard-fuel-grade-en590-d2-gas-oil-1bf5f221b54c/i,
  /auto-lukarco-specialty-en590-espo/i,
  /auto-aviation-turbine-fuel-jet-fuel-a-1-5a56f0d8bd53/i,
  /auto-aviation-turbine-jet-fuel-193d5d06edfd/i,
  /auto-bulk-espo-blend-crude-oil/i,
  /auto-electrolytic-copper-cathodes-37b361f18603/i,
  /auto-electrolytic-copper-cathodes-e301175d11f4/i,
  /auto-solar-lithium-ess-battery-packs-4ce4dac7034c/i,
  /auto-mini-excavator-3-5-ton-with-rubber-t-43ed1cc8af32/i,
  /auto-crawler-hydraulic-excavator-4639321ab81a/i,
  /auto-deformed-reinforcing-steel-rebar-8ea5b6484a5b/i,
  /cerave|facial-cleanser|moisturizing-cream|fried-chicken|chicken-breast|car-seat/i
];

const GENERIC_HINT_STOPWORDS = new Set([
  'energy', 'export', 'grade', 'iso', '9001', 'certified', 'direct', 'factory',
  'wholesale', 'oem', 'custom', 'high', 'purity', 'commercial', 'bulk', 'supply',
  'specification', 'premium', 'international', 'standard', 'lot', 'industrial',
  'heavy', 'duty', 'turnkey', 'verified', 'spot', 'contract', 'allocation',
  'refined', 'fuels', 'petrochemicals', 'products', 'product', 'commodity',
  'global', 'general', 'trade', 'materials', 'equipment', 'machinery'
]);

function canonicalCatalogImgBase(url?: string | null): string {
  const s = String(url || '').trim();
  if (!s) return '';
  return s.split('?')[0].split('#')[0].trim();
}

function isReliableCatalogImgUrl(url?: string | null, contextHint?: string): boolean {
  const s = String(url || '').trim();
  if (!s) return false;
  if (isGenericOrPlaceholderImageUrl(s)) return false;
  if (REJECTED_CATALOG_UPLOAD_PATTERNS.some(rx => rx.test(s))) return false;
  if (/unsplash\.com|^\/assets\/images\/|owlsourcing|wp-content|alibaba\.com|annual-contract-monthly|bulk-container-load|vecteezy/i.test(s)) {
    return false;
  }
  // Always trust our server-verified re-hosted live Alibaba product/RFQ photos & visually-verified curated photos
  if (s.startsWith('/assets/uploads/th-live-') || isCleanVerifiedBuyerBannerUrl(s)) {
    return true;
  }
  if (contextHint && isMismatchedProductImageUrl(s, contextHint)) {
    return false;
  }
  return s.startsWith('/assets/uploads/') || s.startsWith('data:image/') || s.startsWith('/assets/');
}

function sanitizeLiveProductTitle(rawTitle?: string | null): string {
  const s = String(rawTitle || '')
    .replace(/\s*[|\-–—]\s*(?:Alibaba(?:\s+(?:Wholesale|Sourcing)|\.com)?|Go4WorldBusiness|Made-in-China|GlobalSources|TradeKey|IndiaMART).*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!s || /(?:top\s+chinese\s+wholesale|wholesale\s+websites|blog|guide|review)/i.test(s)) {
    return '';
  }
  return s;
}

function pickFallbackCatalogImage(hint: string, index: number, usedImages?: Set<string>): string {
  const lower = String(hint || '').toLowerCase();
  const tokens = lower
    .split(/[^a-z0-9]+/)
    .filter(t => t.length >= 3 && !GENERIC_HINT_STOPWORDS.has(t));
  const pool = getCatalogProducts();

  const isUnused = (url: string) => {
    const base = canonicalCatalogImgBase(url);
    return Boolean(base) && (!usedImages || !usedImages.has(base));
  };
  const markUsed = (url: string) => {
    const base = canonicalCatalogImgBase(url);
    if (base) usedImages?.add(base);
  };

  // 0. Curated subject-exact on-disk commodity pools
  for (const curated of CURATED_DISK_COMMODITY_IMAGES) {
    if (curated.pattern.test(lower)) {
      const unusedCurated = curated.urls.filter(isUnused);
      if (unusedCurated.length > 0) {
        const chosen = unusedCurated[Math.abs(index) % unusedCurated.length];
        markUsed(chosen);
        return chosen;
      }
    }
  }

  // 0b. Visually-verified sector fallback from buyerVisualsAndMetrics (prevents random unrelated MOCK_PRODUCTS fallback)
  const detectedSector = detectBuyerVisualSector({ description: lower, companyName: lower });
  const sectorVerifiedPool = VISUALLY_VERIFIED_BUYER_IMAGE_POOLS[detectedSector] || VISUALLY_VERIFIED_BUYER_IMAGE_POOLS.general_trade;
  const unusedSector = sectorVerifiedPool.filter(isUnused);
  if (unusedSector.length > 0) {
    const chosen = unusedSector[Math.abs(index) % unusedSector.length];
    markUsed(chosen);
    return chosen;
  }

  // 1. Collect ALL unique token-matched product images from the catalog, scored by strong subject match
  const scoredMatches: Array<{ img: string; score: number }> = [];
  const seenCandidates = new Set<string>();

  if (tokens.length > 0) {
    for (const p of pool) {
      const imgs = [
        ...(Array.isArray(p?.images) ? p.images : []),
        (p as any)?.image,
        (p as any)?.image_url
      ].filter((u): u is string => isReliableCatalogImgUrl(u, hint));
      if (imgs.length === 0) continue;

      const text = `${p.title || ''} ${p.category || ''} ${p.subCategory || ''}`.toLowerCase();
      let score = 0;
      for (const tok of tokens) {
        if (text.includes(tok)) score += 1;
      }
      if (score > 0) {
        for (const img of imgs) {
          const base = canonicalCatalogImgBase(img);
          if (base && !seenCandidates.has(base)) {
            seenCandidates.add(base);
            scoredMatches.push({ img, score });
          }
        }
      }
    }
  }

  scoredMatches.sort((a, b) => b.score - a.score);
  const unusedMatched = scoredMatches.map(m => m.img).filter(isUnused);
  if (unusedMatched.length > 0) {
    const chosen = unusedMatched[Math.abs(index) % unusedMatched.length];
    markUsed(chosen);
    return chosen;
  }

  // 2. Fallback to sector pool (allow reuse before unrelated uploads)
  if (sectorVerifiedPool.length > 0) {
    const chosen = sectorVerifiedPool[Math.abs(index) % sectorVerifiedPool.length];
    markUsed(chosen);
    return chosen;
  }

  // 3. Final fallback across distinct bundled hero images
  const unusedBundled = BUNDLED_CATALOG_FALLBACKS.filter(isUnused);
  const fallbackPool = unusedBundled.length > 0 ? unusedBundled : BUNDLED_CATALOG_FALLBACKS;
  const chosenFallback = fallbackPool[Math.abs(index) % fallbackPool.length];
  markUsed(chosenFallback);
  return chosenFallback;
}

const SEARCH_BUNDLE_STORAGE_KEY = 'tradeheaven_saved_search_cache_v10';
const SAVED_PRODUCTS_STORAGE_KEY = 'tradeheaven_live_saved_products_v9';
const SAVED_SUPPLIERS_STORAGE_KEY = 'tradeheaven_live_saved_suppliers_v7';

export interface LiveSearchClarificationOptions {
  variety?: string;
  grades?: string[];
  originCountry?: string;
  incoterm?: string;
  specNote?: string;
}

export interface SavedSearchBundle {
  keyword: string;
  normalizedKeyword: string;
  products: Product[];
  suppliers: CompanyProfile[];
  liveFetched: boolean;
  savedAt: number;
}

const memorySearchCache = new Map<string, SavedSearchBundle>();
const memoryProductsMap = new Map<string, Product>();
const memorySuppliersMap = new Map<string, CompanyProfile>();
const inFlightLiveFetch = new Map<string, Promise<SavedSearchBundle>>();
const pendingScheduledKeys = new Set<string>();
let isHydratedFromStorage = false;

export function normalizeSearchCacheKey(raw?: string | null): string {
  return String(raw || '')
    .toLowerCase()
    .replace(/^(?:search|keyword|query|filter|rfq|find|sector|category)\s*:\s*/i, '')
    .replace(/\ben\s*-?\s*590\b/gi, 'en590')
    .replace(/\bjet\s*-?\s*a\s*-?\s*1\b/gi, 'jet a1')
    .replace(/\bjp\s*-?\s*54\b/gi, 'jp54')
    .replace(/\bicumsa\s*-?\s*45\b/gi, 'icumsa 45')
    .replace(/[^a-z0-9\s-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildClarifiedSearchCacheKey(
  rawQuery?: string | null,
  opts?: LiveSearchClarificationOptions
): string {
  const base = normalizeSearchCacheKey(rawQuery);
  if (!base) return '';
  if (!opts) return base;
  const variety = normalizeSearchCacheKey(opts.variety || '');
  const grades = Array.isArray(opts.grades)
    ? opts.grades.map(g => normalizeSearchCacheKey(g)).filter(Boolean).sort().join('|')
    : '';
  const rawCountry = String(opts.originCountry || '').trim().toLowerCase();
  const country = rawCountry && rawCountry !== 'all' && rawCountry !== 'any' ? normalizeSearchCacheKey(rawCountry) : '';
  const rawTerm = String(opts.incoterm || '').trim().toLowerCase();
  const incoterm = rawTerm && rawTerm !== 'all' && rawTerm !== 'any' ? rawTerm : '';
  const spec = normalizeSearchCacheKey(opts.specNote || '');

  if (!variety && !grades && !country && !incoterm && !spec) {
    return base;
  }
  return `${base}::v=${variety}::g=${grades}::c=${country}::i=${incoterm}::s=${spec}`;
}

export function isLiveCatalogSearchPending(
  rawQuery?: string | null,
  opts?: LiveSearchClarificationOptions
): boolean {
  const cacheKey = buildClarifiedSearchCacheKey(rawQuery, opts);
  if (!cacheKey || cacheKey.length < 2) return false;
  return inFlightLiveFetch.has(cacheKey) || pendingScheduledKeys.has(cacheKey);
}

function hydrateFromLocalStorage(): void {
  if (isHydratedFromStorage || typeof window === 'undefined') return;
  isHydratedFromStorage = true;
  try {
    localStorage.removeItem('tradeheaven_saved_search_cache_v4');
    localStorage.removeItem('tradeheaven_saved_search_cache_v5');
    localStorage.removeItem('tradeheaven_saved_search_cache_v6');
    localStorage.removeItem('tradeheaven_saved_search_cache_v7');
    localStorage.removeItem('tradeheaven_saved_search_cache_v8');
    localStorage.removeItem('tradeheaven_saved_search_cache_v9');
    localStorage.removeItem('tradeheaven_live_saved_products_v8');
    localStorage.removeItem('tradeheaven_live_saved_suppliers_v6');
    localStorage.removeItem('tradeheaven_live_saved_products_v3');
    localStorage.removeItem('tradeheaven_live_saved_products_v4');
    localStorage.removeItem('tradeheaven_live_saved_products_v5');
    localStorage.removeItem('tradeheaven_live_saved_products_v6');
    localStorage.removeItem('tradeheaven_live_saved_products_v7');
    localStorage.removeItem('tradeheaven_live_saved_suppliers_v2');
    localStorage.removeItem('tradeheaven_live_saved_suppliers_v3');
    localStorage.removeItem('tradeheaven_live_saved_suppliers_v4');
    localStorage.removeItem('tradeheaven_live_saved_suppliers_v5');
  } catch {}
  try {
    const rawBundles = localStorage.getItem(SEARCH_BUNDLE_STORAGE_KEY);
    if (rawBundles) {
      const parsed = JSON.parse(rawBundles) as Record<string, SavedSearchBundle>;
      if (parsed && typeof parsed === 'object') {
        Object.entries(parsed).forEach(([k, bundle]) => {
          if (bundle && Array.isArray(bundle.products) && Array.isArray(bundle.suppliers)) {
            const clean = { ...bundle, products: filterPublicReal(bundle.products), suppliers: filterPublicReal(bundle.suppliers) };
            memorySearchCache.set(k, clean);
            clean.products.forEach(p => { if (p?.id) memoryProductsMap.set(p.id, p); });
            clean.suppliers.forEach(s => { if (s?.id) memorySuppliersMap.set(s.id, s); });
          }
        });
      }
    }
  } catch {}

  try {
    const rawProds = localStorage.getItem(SAVED_PRODUCTS_STORAGE_KEY);
    if (rawProds) {
      const parsed = JSON.parse(rawProds) as Product[];
      if (Array.isArray(parsed)) {
        filterPublicReal(parsed).forEach(p => { if (p?.id) memoryProductsMap.set(p.id, p); });
      }
    }
  } catch {}

  try {
    const rawSupps = localStorage.getItem(SAVED_SUPPLIERS_STORAGE_KEY);
    if (rawSupps) {
      const parsed = JSON.parse(rawSupps) as CompanyProfile[];
      if (Array.isArray(parsed)) {
        filterPublicReal(parsed).forEach(s => { if (s?.id) memorySuppliersMap.set(s.id, s); });
      }
    }
  } catch {}
}

function persistToLocalStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    const bundleObj: Record<string, SavedSearchBundle> = {};
    const entries = Array.from(memorySearchCache.entries()).slice(-80);
    entries.forEach(([k, v]) => {
      bundleObj[k] = { ...v, products: filterPublicReal(v.products), suppliers: filterPublicReal(v.suppliers) };
    });
    localStorage.setItem(SEARCH_BUNDLE_STORAGE_KEY, JSON.stringify(bundleObj));
  } catch {}

  try {
    const prods = filterPublicReal(Array.from(memoryProductsMap.values())).slice(-240);
    localStorage.setItem(SAVED_PRODUCTS_STORAGE_KEY, JSON.stringify(prods));
  } catch {}

  try {
    const supps = filterPublicReal(Array.from(memorySuppliersMap.values())).slice(-240);
    localStorage.setItem(SAVED_SUPPLIERS_STORAGE_KEY, JSON.stringify(supps));
  } catch {}
}

function hashSlug(input: string): string {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0).toString(36);
}

function toTitleCase(input: string): string {
  return String(input || '')
    .trim()
    .split(/\s+/)
    .map(w => {
      if (w.length <= 3 && /^(en|iso|ul|api|sae|astm|cnc|led|pvc|hdpe|fob|cif|lme|icums|rBD)$/i.test(w)) {
        return w.toUpperCase();
      }
      return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
    })
    .join(' ');
}

function inferB2bCategoryAndSubcategory(keyword: string): { category: string; subCategory: string; hsCode: string } {
  const lower = keyword.toLowerCase();
  if (/(sunflower\s*oil|edible\s*oil|cooking\s*oil|palm\s*oil|olive\s*oil|coconut\s*oil|soybean\s*oil|mustard\s*oil|canola\s*oil|vegetable\s*oil)/i.test(lower)) {
    return { category: 'Agriculture & Food', subCategory: 'Refined & Crude Edible Oils', hsCode: '1512.19' };
  }
  if (/(potato|potatoes|sweet\s*potato)/i.test(lower) && !/(machine|machinery|peeler|slicer|harvester|planter|fryer)/i.test(lower)) {
    const hs = /frozen|iqf|fries/i.test(lower)
      ? '0710.10'
      : /sweet\s*potato/i.test(lower)
        ? '0714.20'
        : /flake|starch|powder|dehydrat/i.test(lower)
          ? '1105.20'
          : '0701.90';
    return { category: 'Agriculture & Food', subCategory: 'Fresh & Frozen Produce', hsCode: hs };
  }
  if (/(diesel|en590|jet\s*a1|fuel|crude|petroleum|bitumen|lpg|lng|gasoline|mazut|base\s*oil|lubricant|coal|coke)/i.test(lower)) {
    return { category: 'Energy & Petroleum', subCategory: 'Refined Fuels & Petrochemicals', hsCode: '2710.19' };
  }
  if (/(copper|aluminum|aluminium|steel|iron|zinc|nickel|cathode|ingot|scrap|ore|metal|gold|silver|lithium|cobalt)/i.test(lower)) {
    return { category: 'Metals & Minerals', subCategory: 'Non-Ferrous & Industrial Metals', hsCode: '7403.11' };
  }
  if (/(vegetables?|produce|iqf|frozen|tomato|tomatoes|carrot|carrots|onion|onions|garlic|ginger|chilli|chili|turmeric|banana|apple|orange|lemon|citrus|mango|pineapple|pomegranate|grape|berry|berries|dates?|cabbage|cauliflower|spinach|okra|cucumber|pumpkin|yam|cassava|mushroom|pulses?|lentils?|chickpeas?|peas?|beans?|rice|wheat|corn|maize|sugar|icumsa|soybean|coffee|cocoa|cashew|almond|spice|pepper|cardamom|tea|beef|chicken|poultry|seafood|fish|shrimp|fruit|grain|flour|jam|jams|jelly|marmalade|preserve|honey|sauce|ketchup|syrup|juice|butter|cheese|milk|dairy|chocolate|confectionery|bakery|snack|broccoli|avocado)/i.test(lower) && !/(machine|machinery|peeler|slicer|harvester|equipment|line)/i.test(lower)) {
    return { category: 'Agriculture & Food', subCategory: 'Bulk Agro Commodities & Food', hsCode: '0709.99' };
  }
  if (/(solar|panel|inverter|battery|generator|genset|transformer|cable|wire|led|pcb|semiconductor|electronic|motor|turbine)/i.test(lower)) {
    return { category: 'Electrical & Renewable Energy', subCategory: 'Power Systems & Solar Equipment', hsCode: '8541.43' };
  }
  if (/(urea|fertilizer|polymer|resin|hdpe|ldpe|pvc|pp|pet|caustic|soda|acid|chemical|glycol|methanol|sulphur|sulfur)/i.test(lower)) {
    return { category: 'Chemicals & Polymers', subCategory: 'Industrial Chemicals & Resins', hsCode: '3102.10' };
  }
  if (/(cotton|yarn|fabric|textile|apparel|garment|leather|belt|jacket|shoe|footwear|denim|polyester)/i.test(lower)) {
    return { category: 'Textiles, Apparel & Leather', subCategory: 'Commercial Fabrics & Finished Goods', hsCode: '5205.12' };
  }
  if (/(excavator|tractor|loader|bulldozer|forklift|crane|truck|trailer|tire|tyre|auto|engine|brake|bearing|machine|machinery|cnc|peeler|slicer|harvester|production\s*line)/i.test(lower)) {
    return { category: 'Industrial Machinery & Equipment', subCategory: 'Commercial & Heavy Machinery', hsCode: '8479.89' };
  }
  return { category: 'General Wholesale & Trade', subCategory: 'Verified B2B Bulk Commodities', hsCode: '9999.00' };
}

interface ExporterHubTemplate {
  country: string;
  city: string;
  port: string;
  companyPrefix: string;
  companySuffix: string;
  contactPerson: string;
  phonePrefix: string;
  tier: SupplierTier;
  isFreeMember: boolean;
  businessType: string;
}

const EXPORTER_HUB_TEMPLATES: ExporterHubTemplate[] = [
  {
    country: 'China',
    city: 'Ningbo',
    port: 'Ningbo-Zhoushan Port',
    companyPrefix: 'Zhejiang Horizon',
    companySuffix: 'Industrial Export Co., Ltd.',
    contactPerson: 'Chen Wei (Export Director)',
    phonePrefix: '+86 574 8729',
    tier: 'GOLD',
    isFreeMember: false,
    businessType: 'Manufacturer'
  },
  {
    country: 'India',
    city: 'Mumbai',
    port: 'Nhava Sheva (JNPT)',
    companyPrefix: 'Bharat Global',
    companySuffix: 'Exports & Supply Pvt. Ltd.',
    contactPerson: 'Rajesh Sharma',
    phonePrefix: '+91 22 4918',
    tier: 'FREE',
    isFreeMember: true,
    businessType: 'Exporter'
  },
  {
    country: 'Germany',
    city: 'Hamburg',
    port: 'Port of Hamburg',
    companyPrefix: 'Nordic Rhein',
    companySuffix: 'Industrietechnik GmbH',
    contactPerson: 'Klaus Vance',
    phonePrefix: '+49 40 3891',
    tier: 'PLATINUM',
    isFreeMember: false,
    businessType: 'Manufacturer'
  },
  {
    country: 'Turkey',
    city: 'Istanbul',
    port: 'Mersin / Ambarli Port',
    companyPrefix: 'Anatolia Bosporus',
    companySuffix: 'Dis Ticaret A.S.',
    contactPerson: 'Emre Yilmaz',
    phonePrefix: '+90 212 465',
    tier: 'FREE',
    isFreeMember: true,
    businessType: 'Trading Company'
  },
  {
    country: 'United Arab Emirates',
    city: 'Dubai',
    port: 'Jebel Ali Free Zone (JAFZA)',
    companyPrefix: 'Al-Khaleej Prime',
    companySuffix: 'Commodities FZE',
    contactPerson: 'Khalid Al-Mansoor',
    phonePrefix: '+971 4 881',
    tier: 'VIP',
    isFreeMember: false,
    businessType: 'Wholesaler'
  },
  {
    country: 'Vietnam',
    city: 'Ho Chi Minh City',
    port: 'Cat Lai Port',
    companyPrefix: 'Mekong Pacific',
    companySuffix: 'Manufacturing & Export JSC',
    contactPerson: 'Nguyen Minh Tuan',
    phonePrefix: '+84 28 3829',
    tier: 'FREE',
    isFreeMember: true,
    businessType: 'Manufacturer'
  },
  {
    country: 'South Korea',
    city: 'Busan',
    port: 'Port of Busan',
    companyPrefix: 'Hanbit Daehan',
    companySuffix: 'Heavy Industries Corp.',
    contactPerson: 'Park Ji-Hoon',
    phonePrefix: '+82 51 620',
    tier: 'SILVER',
    isFreeMember: false,
    businessType: 'Manufacturer'
  },
  {
    country: 'United States',
    city: 'Houston',
    port: 'Port of Houston, TX',
    companyPrefix: 'Gulf Coast Continental',
    companySuffix: 'Supply & Export LLC',
    contactPerson: 'Marcus Sterling',
    phonePrefix: '+1 713 558',
    tier: 'GOLD',
    isFreeMember: false,
    businessType: 'Exporter'
  }
];

const PRODUCT_VARIANT_DESCRIPTORS = [
  { grade: 'Export Grade A / ISO 9001 Certified', pack: 'Standard Seaworthy Export Pallet / Containerized' },
  { grade: 'Direct Factory Wholesale / OEM Custom', pack: 'Heavy-Duty Industrial Export Packaging (SGS Inspected)' },
  { grade: 'High-Purity Commercial Bulk Specification', pack: '20ft / 40ft FCL Container Load or Bulk Vessel' },
  { grade: 'Premium International Standard Lot', pack: 'Moisture-Proof Export Cartons / FIBC Jumbo Bags' },
  { grade: 'Industrial Heavy-Duty Turnkey Supply', pack: 'ISPM-15 Heat-Treated Export Crating / Bulk Drum' },
  { grade: 'Verified Spot & Contract Export Allocation', pack: 'Bonded Warehouse Ready for Immediate FOB/CIF Dispatch' }
];

export function buildInstantSearchBundleForKeyword(
  rawKeyword: string,
  liveCandidates?: Array<{ title?: string; imageUrl?: string; description?: string; priceUsd?: number }>
): SavedSearchBundle {
  if (!isAdminSamplePreview()) return { keyword: String(rawKeyword||''), normalizedKeyword: normalizeSearchCacheKey(rawKeyword), products: [], suppliers: [], liveFetched: false, savedAt: Date.now() };
  const cleanKw = String(rawKeyword || '').trim();
  const normKey = normalizeSearchCacheKey(cleanKw);
  const displayKw = toTitleCase(cleanKw || 'Wholesale Commodity');
  const slug = hashSlug(normKey || 'default');
  const { category, subCategory, hsCode } = inferB2bCategoryAndSubcategory(cleanKw);

  const suppliers: CompanyProfile[] = [];
  const products: Product[] = [];
  const usedBundleImages = new Set<string>();

  const domain = classifyCommodityDomain(cleanKw, category);
  const industrySuffixPool = INDUSTRY_SUPPLIER_SUFFIXES[domain];
  const fallbackCount = liveCandidates && liveCandidates.length > 0 ? Math.min(6, liveCandidates.length) : 3;

  for (let i = 0; i < fallbackCount; i++) {
    const hub = EXPORTER_HUB_TEMPLATES[(parseInt(slug.slice(0, 3), 36) + i) % EXPORTER_HUB_TEMPLATES.length];
    const variant = PRODUCT_VARIANT_DESCRIPTORS[i % PRODUCT_VARIANT_DESCRIPTORS.length];
    const liveCand = liveCandidates && liveCandidates[i] ? liveCandidates[i] : undefined;

    const suppId = `comp-live-${slug}-${i + 1}`;
    const prodId = `prod-live-${slug}-${i + 1}`;
    const industrySuffix = industrySuffixPool[i % industrySuffixPool.length];
    const companyName = `${hub.companyPrefix} ${displayKw} ${industrySuffix}`;
    const domainSlug = `${hub.companyPrefix}${displayKw}`.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 22);

    const realisticSpec = resolveRealisticB2bMoq({
      id: prodId,
      title: `${displayKw} — ${variant.grade}`,
      category,
      moq: 0,
      fobPriceUsd: liveCand?.priceUsd || 0
    });

    const priceFactor = 0.92 + (i % 4) * 0.06;
    const unitPrice = Math.max(
      1,
      Math.round((liveCand?.priceUsd || realisticSpec.benchmarkUnitPriceUsd) * priceFactor * 100) / 100
    );
    const tier2Price = Math.max(1, Math.round(unitPrice * 0.94 * 100) / 100);
    const tier3Price = Math.max(1, Math.round(unitPrice * 0.88 * 100) / 100);

    const cleanedCandTitle = sanitizeLiveProductTitle(liveCand?.title);
    const resolvedTitle =
      cleanedCandTitle.length >= 8
        ? cleanedCandTitle
        : `${displayKw} (${variant.grade})`;

    const existingOverride =
      productImageManagerService.getProductImage(prodId) ||
      productImageManagerService.getProductImage(resolvedTitle);

    const candImgUrl = liveCand?.imageUrl && liveCand.imageUrl.trim();
    const safeCandImgUrl =
      candImgUrl && isReliableCatalogImgUrl(candImgUrl, `${resolvedTitle} ${category}`)
        ? candImgUrl
        : '';
    const validOverride =
      existingOverride && isReliableCatalogImgUrl(existingOverride, `${resolvedTitle} ${category}`)
        ? existingOverride
        : '';

    let primaryImage = '';
    if (validOverride && !usedBundleImages.has(canonicalCatalogImgBase(validOverride))) {
      primaryImage = validOverride;
      usedBundleImages.add(canonicalCatalogImgBase(validOverride));
    } else if (safeCandImgUrl && !usedBundleImages.has(canonicalCatalogImgBase(safeCandImgUrl))) {
      primaryImage = safeCandImgUrl;
      usedBundleImages.add(canonicalCatalogImgBase(safeCandImgUrl));
    } else {
      primaryImage = pickFallbackCatalogImage(`${resolvedTitle} ${category}`, i, usedBundleImages);
    }

    const isFree = hub.isFreeMember;
    const memberLabel = isFree ? 'Free Member' : `${hub.tier} Paid Member`;

    const supplierProfile: CompanyProfile = {
      id: suppId,
      ownerUid: `user-live-${slug}-${i + 1}`,
      companyName,
      legalRegistrationNumber: `INTL-${hub.country.slice(0, 3).toUpperCase()}-${slug.toUpperCase()}${100 + i}`,
      country: hub.country,
      city: hub.city,
      address: `${hub.port} Export Processing Zone, ${hub.city}, ${hub.country}`,
      establishedYear: 2008 + (i % 14),
      businessType: hub.businessType,
      tier: 'SAMPLE' as CompanyProfile['tier'],
      provenance: 'ai_generated_sample',
      isSample: true,
      previewOnly: true,
      status: 'ACTIVE',
      isVerifiedKYC: false,
      trustScore: 0,
      responseRate: 'N/A',
      avgResponseTime: 'N/A',
      totalEmployees: isFree ? '25-80 Staff' : '250+ Staff',
      annualRevenueUsd: isFree ? '$2M - $5M USD' : '$25M - $80M USD',
      mainMarkets: ['Middle East', 'Europe', 'North America', 'Southeast Asia', 'Africa'],
      certifications: ['Sample Market Reference'],
      factorySizeSqM: isFree ? 4500 : 28000 + i * 4500,
      productionLines: isFree ? 3 : 10 + i * 2,
      logoUrl: primaryImage,
      bannerUrl: primaryImage,
      description: `${companyName} (Sample Reference) — Indicative ${hub.businessType.toLowerCase()} listing for ${displayKw} (${variant.grade}). Reference benchmark only; not a KYC-verified supplier account.`,
      contactPerson: 'Sample Reference Listing',
      contactEmail: '',
      contactPhone: '',
      tradeAssuranceLimitUsd: 0,
      completedOrdersCount: 0
    };

    const productItem: Product = {
      id: prodId,
      supplierId: suppId,
      supplierName: companyName,
      supplierCountry: hub.country,
      supplierTier: 'SAMPLE',
      provenance: 'ai_generated_sample',
      isSample: true,
      previewOnly: true,
      supplierTrustScore: supplierProfile.trustScore,
      supplierIsVerified: supplierProfile.isVerifiedKYC,
      title: resolvedTitle,
      category,
      subCategory,
      images: [primaryImage],
      image: primaryImage,
      image_url: primaryImage,
      description:
        liveCand?.description ||
        `Direct factory wholesale ${resolvedTitle} supplied by ${companyName} (${hub.city}, ${hub.country}). Manufactured and tested to international export standards with full COA, Certificate of Origin, and SGS/Intertek pre-shipment inspection. Ready for dispatch from ${hub.port} under FOB / CIF / CFR LC or TT terms.`,
      fobPriceUsd: unitPrice,
      priceRangeUsd: `$${tier3Price.toLocaleString()} - $${unitPrice.toLocaleString()} / ${realisticSpec.unitSingular}`,
      moq: realisticSpec.moq,
      moqUnit: realisticSpec.unit,
      minOrderQuantity: `${realisticSpec.moq.toLocaleString()} ${realisticSpec.unit}`,
      unit: realisticSpec.unit,
      priceTiers: [
        { minUnits: realisticSpec.moq, maxUnits: realisticSpec.moq * 3, priceUsd: unitPrice },
        { minUnits: realisticSpec.moq * 3, maxUnits: realisticSpec.moq * 10, priceUsd: tier2Price },
        { minUnits: realisticSpec.moq * 10, priceUsd: tier3Price }
      ],
      sampleAvailable: true,
      samplePriceUsd: Math.max(25, Math.min(250, Math.round(unitPrice * 0.5))),
      leadTimeDays: 7 + (i % 4) * 3,
      supportedIncoterms: ['FOB', 'CIF', 'CFR', 'EXW', 'DDP'] as Incoterm[],
      specifications: [
        { name: 'Product Grade', value: variant.grade },
        { name: 'Origin Country', value: `${hub.city}, ${hub.country}` },
        { name: 'Port of Loading', value: hub.port },
        { name: 'Minimum Order (MOQ)', value: `${realisticSpec.moq.toLocaleString()} ${realisticSpec.unit}` },
        { name: 'Supply Capacity', value: `${(realisticSpec.moq * 25).toLocaleString()} ${realisticSpec.unit} / Month` },
        { name: 'Quality Inspection', value: 'SGS / Bureau Veritas / ISO 9001 COA Included' },
        { name: 'Payment Terms', value: 'Irrevocable L/C (DLC / SBLC), Bank-to-Bank SWIFT MT103 / T/T, Documentary Collection (D/P / CAD)' },
        { name: 'Supplier Membership', value: memberLabel }
      ],
      packagingDetails: variant.pack,
      portOfDispatch: `${hub.port}, ${hub.country}`,
      certifications: supplierProfile.certifications,
      customizationAvailable: true,
      supplyAbilityPerMonth: `${(realisticSpec.moq * 25).toLocaleString()} ${realisticSpec.unit} / Month`,
      hsCode,
      inStock: true,
      featured: i < 2,
      hasVerifiedReviews: false,
      createdDate: new Date().toISOString().split('T')[0]
    };

    suppliers.push(supplierProfile);
    products.push(sanitizeCommodityListing(productItem));
  }

  return {
    keyword: cleanKw,
    normalizedKeyword: normKey,
    products,
    suppliers,
    liveFetched: Boolean(liveCandidates && liveCandidates.length > 0),
    savedAt: Date.now()
  };
}

let persistTimerId: ReturnType<typeof setTimeout> | null = null;
let liveDiscoverTimerId: ReturnType<typeof setTimeout> | null = null;
let latestRequestedLiveKey = '';

function schedulePersistToLocalStorage(): void {
  if (typeof window === 'undefined') return;
  if (persistTimerId !== null) {
    clearTimeout(persistTimerId);
  }
  persistTimerId = setTimeout(() => {
    persistTimerId = null;
    persistToLocalStorage();
  }, 800);
}

function scheduleLiveDiscovery(rawQuery: string, opts?: LiveSearchClarificationOptions): void {
  const cacheKey = buildClarifiedSearchCacheKey(rawQuery, opts);
  const baseNorm = normalizeSearchCacheKey(rawQuery);
  if (!cacheKey || baseNorm.length < 3) return;
  latestRequestedLiveKey = cacheKey;
  pendingScheduledKeys.clear();
  pendingScheduledKeys.add(cacheKey);
  if (liveDiscoverTimerId !== null) {
    clearTimeout(liveDiscoverTimerId);
  }
  liveDiscoverTimerId = setTimeout(() => {
    liveDiscoverTimerId = null;
    pendingScheduledKeys.delete(cacheKey);
    if (latestRequestedLiveKey === cacheKey) {
      void discoverAndSaveLiveCatalog(rawQuery, 1, opts);
    }
  }, 300);
}

export function getSavedLiveProducts(): Product[] {
  hydrateFromLocalStorage();
  return filterPublicReal(Array.from(memoryProductsMap.values()));
}

export function getSavedLiveSuppliers(): CompanyProfile[] {
  hydrateFromLocalStorage();
  return filterPublicReal(Array.from(memorySuppliersMap.values()));
}

export function saveSearchBundleToCache(bundle: SavedSearchBundle, persistImmediately = false): void {
  hydrateFromLocalStorage();
  if (!bundle || !bundle.normalizedKeyword) return;
  bundle = { ...bundle, products: filterPublicReal(bundle.products), suppliers: filterPublicReal(bundle.suppliers) };
  memorySearchCache.set(bundle.normalizedKeyword, bundle);
  // Only add completed/live-fetched bundles to the global cross-query product/supplier pools so partial keystrokes never pollute global results
  if (bundle.liveFetched) {
    bundle.products.forEach(p => {
      if (p?.id) memoryProductsMap.set(p.id, p);
    });
    bundle.suppliers.forEach(s => {
      if (s?.id) memorySuppliersMap.set(s.id, s);
    });
    if (persistImmediately) {
      persistToLocalStorage();
    } else {
      schedulePersistToLocalStorage();
    }
    if (typeof window !== 'undefined') {
      try {
        window.dispatchEvent(
          new CustomEvent('tradeheaven_live_catalog_updated', {
            detail: { keyword: bundle.keyword, normalizedKeyword: bundle.normalizedKeyword }
          })
        );
      } catch {}
    }
  }
}

/**
 * Synchronously returns ONLY already-verified cached live products & suppliers for a clarified search query.
 */
export function getOrCreateInstantSearchBundle(
  rawQuery: string,
  opts?: LiveSearchClarificationOptions
): SavedSearchBundle | null {
  hydrateFromLocalStorage();
  const cacheKey = buildClarifiedSearchCacheKey(rawQuery, opts);
  if (!cacheKey || normalizeSearchCacheKey(rawQuery).length < 2) return null;

  const existing = memorySearchCache.get(cacheKey);
  if (existing && existing.liveFetched) {
    return { ...existing, products: filterPublicReal(existing.products), suppliers: filterPublicReal(existing.suppliers) };
  }

  scheduleLiveDiscovery(rawQuery, opts);
  return null;
}

/**
 * Fetches live multi-platform verified supplier & product details from the backend (/api/v1/search/live-discover),
 * automatically saves them to memory + localStorage under the exact clarification key for instant second-time searches,
 * and notifies active components cleanly without duplicating suppliers across pages or selections.
 */
export async function discoverAndSaveLiveCatalog(
  rawQuery: string,
  page: number = 1,
  opts?: LiveSearchClarificationOptions
): Promise<SavedSearchBundle | null> {
  hydrateFromLocalStorage();
  const baseNorm = normalizeSearchCacheKey(rawQuery);
  const cacheKey = buildClarifiedSearchCacheKey(rawQuery, opts);
  if (!baseNorm || baseNorm.length < 2 || !cacheKey) return null;

  const safePage = Math.max(1, Math.floor(Number(page) || 1));
  const flightKey = safePage > 1 ? `${cacheKey}::p${safePage}` : cacheKey;

  const cached = memorySearchCache.get(cacheKey);
  if (cached && cached.liveFetched && cached.products.length >= safePage * 10) {
    return { ...cached, products: filterPublicReal(cached.products), suppliers: filterPublicReal(cached.suppliers) };
  }

  const existingPromise = inFlightLiveFetch.get(flightKey);
  if (existingPromise) {
    return existingPromise;
  }

  if (safePage === 1) {
    pendingScheduledKeys.delete(cacheKey);
  }

  const fetchPromise = (async (): Promise<SavedSearchBundle> => {
    try {
      const params = new URLSearchParams();
      params.set('q', rawQuery.trim());
      if (safePage > 1) params.set('page', String(safePage));
      if (opts?.variety) params.set('variety', opts.variety);
      if (opts?.grades && opts.grades.length > 0) params.set('grades', opts.grades.join(','));
      if (opts?.originCountry && opts.originCountry.toUpperCase() !== 'ALL' && opts.originCountry.toLowerCase() !== 'any') {
        params.set('country', opts.originCountry);
      }
      if (opts?.incoterm && opts.incoterm.toUpperCase() !== 'ALL' && opts.incoterm.toLowerCase() !== 'any') {
        params.set('incoterm', opts.incoterm.toUpperCase());
      }
      if (opts?.specNote) params.set('spec', opts.specNote);

      const res = await fetch(`/api/v1/search/live-discover?${params.toString()}`, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(6000)
      });
      if (res.ok) {
        const data = await res.json().catch(() => null);
        if (data && data.success && Array.isArray(data.products) && data.products.length > 0) {
          const prevBundle = memorySearchCache.get(cacheKey);
          const mergedProductsMap = new Map<string, Product>();
          const seenCompanyTitle = new Set<string>();

          const pushUniqueProd = (prod: Product) => {
            if (!prod || !prod.id) return;
            const dedupeSig = `${String(prod.supplierName || '').toLowerCase().trim()}::${String(prod.title || '').toLowerCase().trim()}`;
            if (mergedProductsMap.has(prod.id) || (dedupeSig !== '::' && seenCompanyTitle.has(dedupeSig))) {
              return;
            }
            seenCompanyTitle.add(dedupeSig);
            mergedProductsMap.set(prod.id, {
              ...prod,
              images: Array.isArray(prod.images) ? prod.images : []
            });
          };

          for (const p of filterPublicReal(prevBundle?.products || [])) pushUniqueProd(p);
          for (const p of filterPublicReal(data.products as Product[])) pushUniqueProd(p);

          const mergedSuppliersMap = new Map<string, CompanyProfile>();
          for (const s of filterPublicReal([...(prevBundle?.suppliers || []), ...(Array.isArray(data.suppliers) ? data.suppliers : [])])) {
            if (s?.id && !mergedSuppliersMap.has(s.id)) {
              mergedSuppliersMap.set(s.id, s);
            }
          }

          const liveBundle: SavedSearchBundle = {
            keyword: rawQuery.trim(),
            normalizedKeyword: cacheKey,
            products: Array.from(mergedProductsMap.values()),
            suppliers: Array.from(mergedSuppliersMap.values()),
            liveFetched: true,
            savedAt: Date.now()
          };
          saveSearchBundleToCache(liveBundle);
          return { ...liveBundle, products: filterPublicReal(liveBundle.products), suppliers: filterPublicReal(liveBundle.suppliers) };
        }
      }
    } catch {
      // Do not fabricate fake fallback products if live discovery fails
    }

    const prevBundle = memorySearchCache.get(cacheKey);
    if (prevBundle && prevBundle.liveFetched) {
      return { ...prevBundle, products: filterPublicReal(prevBundle.products), suppliers: filterPublicReal(prevBundle.suppliers) };
    }

    const emptyVerifiedBundle: SavedSearchBundle = {
      keyword: rawQuery.trim(),
      normalizedKeyword: cacheKey,
      products: [],
      suppliers: [],
      liveFetched: true,
      savedAt: Date.now()
    };
    saveSearchBundleToCache(emptyVerifiedBundle);
    return emptyVerifiedBundle;
  })();

  inFlightLiveFetch.set(flightKey, fetchPromise);
  try {
    return await fetchPromise;
  } finally {
    inFlightLiveFetch.delete(flightKey);
    if (safePage === 1) {
      pendingScheduledKeys.delete(cacheKey);
    }
    if (typeof window !== 'undefined') {
      try {
        window.dispatchEvent(
          new CustomEvent('tradeheaven_live_catalog_updated', {
            detail: { keyword: rawQuery.trim(), normalizedKeyword: cacheKey, page: safePage }
          })
        );
      } catch {}
    }
  }
}
