import { CompanyProfile, DetailedVendorProfile, Product } from '../types';
import { getCatalogProducts } from '../data/catalogLoader';
import {
  productImageManagerService,
  isBlockedAdminUploadedAssetUrl
} from '../services/productImageManagerService';
import { isGenericOrPlaceholderImageUrl } from './imageUrlUtils';
import { VISUALLY_VERIFIED_BUYER_IMAGE_POOLS, isCleanVerifiedBuyerBannerUrl } from './buyerVisualsAndMetrics';

const VERIFIED_SECTOR_PRODUCT_IMAGES: Record<string, string[]> = {
  fuel: [
    ...VISUALLY_VERIFIED_BUYER_IMAGE_POOLS.en590_diesel,
    ...VISUALLY_VERIFIED_BUYER_IMAGE_POOLS.aviation_fuel
  ],
  coal: [
    ...VISUALLY_VERIFIED_BUYER_IMAGE_POOLS.coal
  ],
  metal: [
    ...VISUALLY_VERIFIED_BUYER_IMAGE_POOLS.copper_metal,
    'https://tradeheaven.net/assets/uploads/trade-heaven-electrolytic-copper-cathodes-grade-a-65785f901945.webp',
    'https://tradeheaven.net/assets/uploads/auto-me-high-purity-certified-export-lot-56f17db72b19.jpg'
  ],
  jade: [
    'https://tradeheaven.net/assets/uploads/trade-heaven-natural-hand-polished-black-jade-cabochon-030ac4d9198d.webp',
    'https://tradeheaven.net/assets/uploads/trade-heaven-veined-nephrite-jade-boulder-turquoise-mat-ade6f29a4af6.jpg',
    'https://tradeheaven.net/assets/uploads/trade-heaven-wyoming-black-jade-cabochon-nephrite-7135e13c13e6.jpg'
  ],
  vanilla: [
    'https://tradeheaven.net/assets/uploads/auto-gourmet-grade-a-madagascar-bourbon-v-99c41d23cf61.jpg',
    'https://tradeheaven.net/assets/uploads/category-agriculture-agro.jpg'
  ],
  rice: [
    'https://tradeheaven.net/assets/uploads/auto-indian-basmati-rice-1121-extra-long--b9611999a625.webp',
    'https://tradeheaven.net/assets/uploads/trade-heaven-indian-basmati-rice-1121-extra-long-grain-e413688443ca.jpg',
    'https://tradeheaven.net/assets/uploads/trade-heaven-commercial-rice-milling-machine-paddy-plan-205fcf87c665.jpg'
  ],
  seafood: [
    'https://tradeheaven.net/assets/uploads/auto-high-quality-frozen-vannamei-shrimp--c9baf33d336a.jpg',
    'https://tradeheaven.net/assets/uploads/auto-high-quality-frozen-vannamei-shrimp--eb64f3a87a7a.jpg'
  ],
  oil: [
    '/assets/uploads/trade-heaven-refined-sunflower-oil-rfso-biodiesel--1795633069437.webp',
    'https://tradeheaven.net/assets/uploads/category-agriculture-agro.jpg'
  ],
  agro: [
    ...VISUALLY_VERIFIED_BUYER_IMAGE_POOLS.agro_food,
    'https://tradeheaven.net/assets/uploads/auto-raw-cashew-nuts-w320-w240-export-ker-f4a3e9d74f16.jpg',
    'https://tradeheaven.net/assets/uploads/cat-jam-iso-9001-sgs-inspected-batch-56e0c633c350.jpg'
  ],
  machinery: [
    ...VISUALLY_VERIFIED_BUYER_IMAGE_POOLS.machinery_industrial,
    'https://tradeheaven.net/assets/uploads/category-machinery-industrial.jpg',
    'https://tradeheaven.net/assets/uploads/trade-heaven-cat-heavy-earth-moving-excavator-machinery-d1430e397be8.jpg',
    'https://tradeheaven.net/assets/uploads/trade-heaven-commercial-rice-milling-machine-paddy-plan-205fcf87c665.jpg'
  ],
  automotive: [
    ...VISUALLY_VERIFIED_BUYER_IMAGE_POOLS.automotive_ev
  ],
  electronics: [
    ...VISUALLY_VERIFIED_BUYER_IMAGE_POOLS.electronics_tech,
    'https://tradeheaven.net/assets/uploads/auto-custom-flexible-rigid-pcb-manufactur-1c8d5d08f584.jpg'
  ],
  chemicals: [
    ...VISUALLY_VERIFIED_BUYER_IMAGE_POOLS.chemicals_polymers
  ],
  leather: [
    '/assets/uploads/trade-heaven-custom-private-label-full-grain-cowh-a43b7b7269e6.webp',
    ...VISUALLY_VERIFIED_BUYER_IMAGE_POOLS.textiles_leather_apparel
  ],
  textiles: [
    ...VISUALLY_VERIFIED_BUYER_IMAGE_POOLS.textiles_leather_apparel,
    '/assets/uploads/trade-heaven-custom-private-label-full-grain-cowh-a43b7b7269e6.webp'
  ],
  solar: [
    ...VISUALLY_VERIFIED_BUYER_IMAGE_POOLS.solar_renewable
  ],
  medical: [
    ...VISUALLY_VERIFIED_BUYER_IMAGE_POOLS.medical_pharma
  ],
  building: [
    ...VISUALLY_VERIFIED_BUYER_IMAGE_POOLS.construction_building,
    'https://tradeheaven.net/assets/uploads/trade-heaven-infinity-edge-custom-swimming-pool-d-54d4f0f56654.webp'
  ]
};

const ALL_VERIFIED_FALLBACK_IMAGES = Array.from(
  new Set(Object.values(VERIFIED_SECTOR_PRODUCT_IMAGES).flat())
);

function hashSeed(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

/**
 * Returns true ONLY if the given URL is a genuine uploaded raster photograph
 * (never an SVG hologram/monogram, stock placeholder, or blocked asset).
 */
export function isGenuineUploadedSupplierImage(url?: string | null): boolean {
  const raw = String(url || '').trim();
  if (!raw) return false;
  const lower = raw.toLowerCase();
  if (lower.startsWith('data:image/svg') || lower.endsWith('.svg')) return false;
  if (isBlockedAdminUploadedAssetUrl(raw)) return false;
  if (isGenericOrPlaceholderImageUrl(raw)) return false;
  if (
    lower.includes('leather_belt_') ||
    lower.includes('verified-belt-') ||
    lower.includes('vecteezy_') ||
    lower.includes('default-avatar') ||
    lower.includes('placeholder') ||
    /auto-refinery-en590-diesel-jet-494d2057d1de|cat-en590-diesel-10ppm-fuel-3a8ee6673ceb|auto-en590-diesel-10ppm-fuel-edc87800bda4|auto-automotive-diesel-fuel-en-590-10-ppm-4a281f0a|auto-automotive-diesel-fuel-en-590-10pp-d4152d507b|auto-automotive-diesel-fuel-590-7dcf9ede6689|auto-diesel-fuel-oil-319b5de9c01a|auto-diesel-fuel-oil-135e5b2b2966|auto-lukarco-specialty-en590-espo|cerave|fried-chicken|car-seat/i.test(lower)
  ) {
    return false;
  }
  if (raw.startsWith('/assets/uploads/th-live-') || isCleanVerifiedBuyerBannerUrl(raw)) {
    return true;
  }
  return (
    raw.startsWith('/assets/uploads/') ||
    raw.startsWith('/src/assets/images/') ||
    raw.startsWith('data:image/png') ||
    raw.startsWith('data:image/jpeg') ||
    raw.startsWith('data:image/webp') ||
    raw.startsWith('blob:') ||
    (/^https?:\/\//i.test(raw) && !lower.includes('unsplash.com') && !lower.includes('pexels.com'))
  );
}

function resolveProductPrimaryPhoto(prod: Product): string {
  const resolved = productImageManagerService.resolveImageSrc({
    src: prod.images?.[0],
    productId: prod.id,
    productTitle: prod.title,
    category: prod.category,
    imageIndex: 0
  });
  const candidate = (resolved || prod.images?.[0] || '').trim();
  const lowerCandidate = candidate.toLowerCase();
  if (lowerCandidate.includes('verified-belt-') || lowerCandidate.includes('leather_belt_')) {
    return pickVerifiedSectorImage('leather belt cowhide calfskin', prod.id || prod.title || 'leather');
  }
  if (
    candidate &&
    isGenuineUploadedSupplierImage(candidate) &&
    !isBlockedAdminUploadedAssetUrl(candidate) &&
    !isGenericOrPlaceholderImageUrl(candidate)
  ) {
    return candidate;
  }
  return pickVerifiedSectorImage(`${prod.title || ''} ${prod.category || ''}`, prod.id || prod.title || 'prod');
}

export function pickVerifiedSectorImage(
  subjectText: string,
  seed = '',
  usedImageUrls?: Set<string>
): string {
  const s = String(subjectText || '').toLowerCase();
  let pool: string[] = [];
  if (/diesel|en590|jet\s*a1|avgas|petrol|crude|espo|bitumen|fuel|lng|lpg|gasoline|bunker|refiner|petroleum/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.fuel;
  } else if (/\bcoal\b|anthracite|coking|thermal\s*coal/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.coal;
  } else if (/vanilla|spice|cinnamon|cardamom|clove|pepper|saffron/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.vanilla;
  } else if (/rice|basmati|paddy|flour|grain|wheat/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.rice;
  } else if (/shrimp|seafood|fish|lobster|crab|tuna|salmon|prawn|marine\s*food/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.seafood;
  } else if (/sunflower|cooking\s*oil|edible\s*oil|biodiesel|palm\s*oil|olive\s*oil/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.oil;
  } else if (/jade|nephrite|gem|cabochon|gold|bullion|dore|mineral/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.jade;
  } else if (/copper|alumin|steel|metal|iron|wire|scrap|cathode|ingot|zinc|nickel|brass|alloy|rebar|coil/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.metal;
  } else if (/solar|battery|lithium|photovoltaic|inverter|wind|renewable|clean\s*energy/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.solar;
  } else if (/auto|vehicle|car|truck|tire|tyre|wheel|motorsport|ev\b|brake|engine/.test(s) && !/clearing|sewer|pool|construct/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.automotive;
  } else if (/pcb|electronic|semiconductor|chip|led|sensor|server|laptop|cable|circuit|computer|tech/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.electronics;
  } else if (/medical|surgical|pharma|hospital|glove|nitrile|mask|syringe|diagnostic|health/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.medical;
  } else if (/leather|cowhide|calfskin|saddlery|belt|wallet|hide/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.leather;
  } else if (/textile|garment|apparel|denim|cotton|silk|fabric|shirt|shoe|embroid|cloth|yarn/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.textiles;
  } else if (/chemical|polymer|resin|hdpe|ldpe|pvc|plastic|urea|fertilizer|solvent|acid|sulphur|sulfur/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.chemicals;
  } else if (/brick|cement|concrete|building|construct|pipe|tile|pool|glass|timber|wood|plywood|marble|granite/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.building;
  } else if (/cashew|nut|coffee|cocoa|sugar|fruit|veg|broccoli|avocado|garlic|jam|food|agro|agri|bamboo|corn|maize|soy|tea|honey|meat|beef|chicken|farm/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.agro;
  } else if (/machin|excavat|cnc|mill|weld|crane|pump|valve|motor|generator|genset|turbine|compressor|conveyor|tractor|power\s*equip|industrial|manufactur/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.machinery;
  } else {
    pool = ALL_VERIFIED_FALLBACK_IMAGES;
  }

  const h = hashSeed(seed || subjectText || 'trade-heaven');
  if (usedImageUrls) {
    const normalizeTrack = (u: string) => String(u || '').split('?')[0];
    // First search within the sector pool for an unused image
    for (let i = 0; i < pool.length; i++) {
      const candidate = pool[(h + i) % pool.length];
      const base = normalizeTrack(candidate);
      if (!usedImageUrls.has(candidate) && !usedImageUrls.has(base)) {
        usedImageUrls.add(candidate);
        usedImageUrls.add(base);
        return candidate;
      }
    }
    // If all images in the specific sector pool are used on the page, pick a fresh image from the broader verified fallback pool
    for (let i = 0; i < ALL_VERIFIED_FALLBACK_IMAGES.length; i++) {
      const candidate = ALL_VERIFIED_FALLBACK_IMAGES[(h + i) % ALL_VERIFIED_FALLBACK_IMAGES.length];
      const base = normalizeTrack(candidate);
      if (!usedImageUrls.has(candidate) && !usedImageUrls.has(base)) {
        usedImageUrls.add(candidate);
        usedImageUrls.add(base);
        return candidate;
      }
    }
  }
  return pool[h % pool.length];
}

export type SupplierLike = Omit<Partial<CompanyProfile & DetailedVendorProfile>, 'tier'> & {
  id?: string;
  companyName?: string;
  businessType?: string;
  description?: string;
  tagline?: string;
  logoUrl?: string;
  bannerUrl?: string;
  contactEmail?: string;
  tier?: string;
};

/**
 * Returns products belonging directly to this supplier, or sector-matched supply products
 * so every supplier has authentic product-of-supply images and never an empty catalog or hologram.
 */
export function getSupplierSupplyProducts(
  supplier: SupplierLike,
  catalogProducts: Product[] = getCatalogProducts()
): { directProducts: Product[]; matchedProducts: Product[] } {
  const pool = catalogProducts && catalogProducts.length > 0 ? catalogProducts : getCatalogProducts();
  const sid = String(supplier.id || '').trim().toLowerCase();
  const sname = String(supplier.companyName || '').trim().toLowerCase();
  const shortName = sname.replace(/\b(ltd|limited|llc|inc|corp|co|pty|pvt|gmbh|b\.?v\.?|s\.?a\.?|plc|llp|too)\b\.?/gi, '').trim();

  const directProducts = pool.filter(p => {
    if (!p) return false;
    const pid = String(p.supplierId || '').trim().toLowerCase();
    if (sid && pid && pid === sid) return true;
    const pname = String(p.supplierName || '').trim().toLowerCase();
    if (sname && pname && (pname === sname || (shortName.length >= 4 && pname.includes(shortName)))) {
      return true;
    }
    return false;
  });

  if (directProducts.length > 0) {
    return { directProducts, matchedProducts: directProducts };
  }

  // Sector keyword matching across catalog so suppliers without direct product rows show authentic products of supply
  const rawDesc = String(supplier.description || '').replace(
    /\b(?:basic|silver|gold|platinum|vip)\s+plan\s+member\b[^.]*\.?/gi,
    ' '
  ).replace(
    /\bverified\s+b2b\s+exporter\s+on\s+trade\s+heaven\b[^.]*\.?/gi,
    ' '
  );
  const haystack = `${supplier.companyName || ''} ${supplier.businessType || ''} ${supplier.tagline || ''} ${rawDesc}`.toLowerCase();
  const isElectricPowerCompany = /\b(switchgear|transformer|electric\s*power|substation|electrical|solar|photovoltaic|cable)\b/i.test(haystack) &&
    !/diesel\s*generat|genset/i.test(haystack);
  const isOilFuelCompany = /\b(oil\s*(?:llc|ltd|corp|co|inc)|petroleum|crude|en\s*590|diesel|bunker|fuel|gasoline)\b/i.test(haystack);
  const tokens = Array.from(
    new Set(
      haystack
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter(
          w =>
            w.length >= 4 &&
            ![
              'company', 'trading', 'limited', 'export', 'exporter', 'exporters', 'importer', 'importers',
              'supplier', 'suppliers', 'verified', 'global', 'international', 'products', 'product',
              'wholesale', 'direct', 'manufacturer', 'factory', 'industrial', 'solutions', 'group',
              'enterprises', 'services', 'private', 'corp', 'holdings', 'trade', 'heaven', 'tradeheaven',
              'worldwide', 'agency', 'exports', 'industry', 'business', 'newly', 'registered', 'basic',
              'plan', 'member', 'members', 'silver', 'gold', 'platinum', 'partner', 'audited', 'power',
              'supply', 'supplies', 'equipment', 'general', 'sialkot', 'punjab', 'pakistan', 'china',
              'states', 'united', 'india', 'germany', 'turkey'
            ].includes(w)
        )
    )
  );

  const scored: Array<{ prod: Product; score: number }> = [];
  for (const prod of pool) {
    const prodHay = `${prod.title || ''} ${prod.category || ''} ${prod.description || ''}`.toLowerCase();
    let score = 0;
    for (const tk of tokens) {
      if (prodHay.includes(tk)) score += tk.length >= 6 ? 3 : 2;
    }
    if (isElectricPowerCompany && /(solar|cable|switchgear|electrical|inverter|circuit|electronic)/i.test(prodHay)) {
      score += 4;
    }
    if (isElectricPowerCompany && /(diesel\s*generat|genset|cat\s*3516|earth\s*moving|excavator)/i.test(prodHay)) {
      score = Math.max(0, score - 5);
    }
    if (isOilFuelCompany && /(en590|diesel|crude|espo|jet\s*a1|petroleum|fuel)/i.test(prodHay)) {
      score += 4;
    }
    if (score > 0) scored.push({ prod, score });
  }

  scored.sort((a, b) => b.score - a.score);
  if (scored.length > 0) {
    const topBucket = scored.slice(0, Math.min(36, scored.length));
    const offset = hashSeed(`${sid}::${sname}::supp`) % Math.max(1, topBucket.length);
    const rotated = [
      ...topBucket.slice(offset),
      ...topBucket.slice(0, offset)
    ].map(s => s.prod);
    return { directProducts: [], matchedProducts: rotated.slice(0, 8) };
  }

  // Deterministic slice from catalog as final fallback
  const h = hashSeed(`${sid}::${sname}::supplier`);
  const start = h % Math.max(1, pool.length - 6);
  return { directProducts: [], matchedProducts: pool.slice(start, start + 6) };
}

export interface ResolvedSupplierMedia {
  /** Primary product-of-supply photo for supplier cards & image holders */
  productOfSupplyImage: string;
  /** Product title matching productOfSupplyImage */
  productOfSupplyTitle: string;
  /** Category matching productOfSupplyImage */
  productOfSupplyCategory: string;
  /** Product ID matching productOfSupplyImage (if directly owned) */
  productOfSupplyId?: string;
  /** Banner image for opened storefront (uploaded banner if genuine, else product-of-supply photo) */
  storefrontBannerImage: string;
  /** Logo/avatar image for opened storefront (uploaded logo if genuine, else product-of-supply photo) */
  storefrontLogoImage: string;
  /** Real product-of-supply gallery images so opened storefront never has an empty image section */
  galleryImages: Array<{ url: string; title: string; category: string; productId?: string }>;
  /** Direct or matched supply products */
  directProducts: Product[];
  matchedProducts: Product[];
}

export function resolveSupplierProductMedia(
  supplier: SupplierLike,
  catalogProducts: Product[] = getCatalogProducts(),
  usedImageUrls?: Set<string>
): ResolvedSupplierMedia {
  const { directProducts, matchedProducts } = getSupplierSupplyProducts(supplier, catalogProducts);

  // Special-case Reverse Energy coal supplier
  const sid = String(supplier.id || '').toLowerCase();
  const sname = String(supplier.companyName || '').toLowerCase();
  const isReverseEnergy =
    sid === 'user-supplier-emmanuel-reverse-energy' ||
    sid === 'comp-reverse-energy-sa' ||
    sname.includes('reverse energy');

  const galleryMap = new Map<string, { url: string; title: string; category: string; productId?: string }>();

  if (isReverseEnergy) {
    const coalImg = VISUALLY_VERIFIED_BUYER_IMAGE_POOLS.coal[0];
    galleryMap.set(coalImg, {
      url: coalImg,
      title: 'South African Export Thermal & Coking Coal',
      category: 'Energy, Minerals & Metals',
      productId: 'prod-reverse-energy-sa-coal'
    });
    if (usedImageUrls) usedImageUrls.add(coalImg);
  }

  // First pass: prefer matched products whose resolved photo is NOT yet in usedImageUrls
  for (const prod of matchedProducts) {
    const url = resolveProductPrimaryPhoto(prod);
    const urlBase = url ? url.split('?')[0] : '';
    if (url && !galleryMap.has(url) && (!usedImageUrls || (!usedImageUrls.has(url) && !usedImageUrls.has(urlBase)))) {
      galleryMap.set(url, {
        url,
        title: prod.title,
        category: prod.category,
        productId: directProducts.length > 0 ? prod.id : undefined
      });
      if (usedImageUrls && galleryMap.size === 1) {
        usedImageUrls.add(url);
        usedImageUrls.add(urlBase);
      }
    }
    if (galleryMap.size >= 6) break;
  }

  // If all matched products shared an already-used photo on the page, pick a fresh sector-matched image first
  if (galleryMap.size === 0) {
    const freshSectorUrl = pickVerifiedSectorImage(
      `${supplier.companyName || ''} ${supplier.businessType || ''} ${supplier.description || ''} ${matchedProducts[0]?.title || ''}`,
      `${supplier.id || ''}-${supplier.companyName || ''}`,
      usedImageUrls
    );
    const refProd = matchedProducts[0];
    galleryMap.set(freshSectorUrl, {
      url: freshSectorUrl,
      title: refProd?.title || `${supplier.companyName || 'Verified Exporter'} Export Supply`,
      category: refProd?.category || supplier.businessType || 'B2B Export Supply',
      productId: undefined
    });
  }

  // Fill additional gallery slots from remaining matched products
  for (const prod of matchedProducts) {
    if (galleryMap.size >= 6) break;
    const url = resolveProductPrimaryPhoto(prod);
    if (url && !galleryMap.has(url)) {
      galleryMap.set(url, {
        url,
        title: prod.title,
        category: prod.category,
        productId: prod.id
      });
    }
  }

  const galleryImages = Array.from(galleryMap.values());
  const primary = galleryImages[0];

  const hasUploadedBanner = isGenuineUploadedSupplierImage(supplier.bannerUrl);
  const hasUploadedLogo = isGenuineUploadedSupplierImage(supplier.logoUrl);

  return {
    productOfSupplyImage: primary.url,
    productOfSupplyTitle: primary.title,
    productOfSupplyCategory: primary.category,
    productOfSupplyId: primary.productId,
    storefrontBannerImage: hasUploadedBanner ? String(supplier.bannerUrl).trim() : (galleryImages[1]?.url || primary.url),
    storefrontLogoImage: hasUploadedLogo ? String(supplier.logoUrl).trim() : primary.url,
    galleryImages,
    directProducts,
    matchedProducts
  };
}
