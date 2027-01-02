import { CompanyProfile, DetailedVendorProfile, Product } from '../types';
import { getCatalogProducts } from '../data/catalogLoader';
import {
  productImageManagerService,
  isBlockedAdminUploadedAssetUrl
} from '../services/productImageManagerService';
import { isGenericOrPlaceholderImageUrl } from './imageUrlUtils';
import { VISUALLY_VERIFIED_BUYER_IMAGE_POOLS, isCleanVerifiedBuyerBannerUrl } from './buyerVisualsAndMetrics';
import { deterministicImageFor, deterministicVariantPool, deterministicVariantFor, deterministicCategoryFor, seededPickUnique, uniquePlaceholderImage } from './deterministicImageMap';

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
    ...VISUALLY_VERIFIED_BUYER_IMAGE_POOLS.agro_food.filter((u) => /vanilla/i.test(u)),
    'https://tradeheaven.net/assets/uploads/auto-gourmet-grade-a-madagascar-bourbon-v-99c41d23cf61.jpg'
  ],
  rice: [
    'https://tradeheaven.net/assets/uploads/auto-indian-basmati-rice-1121-extra-long--b9611999a625.webp',
    'https://tradeheaven.net/assets/uploads/trade-heaven-indian-basmati-rice-1121-extra-long-grain-e413688443ca.jpg',
    'https://tradeheaven.net/assets/uploads/trade-heaven-commercial-rice-milling-machine-paddy-plan-205fcf87c665.jpg'
  ],
  seafood: [
    ...VISUALLY_VERIFIED_BUYER_IMAGE_POOLS.agro_food.filter((u) => /shrimp|lobster|crab|seafood|salmon|tuna|prawn/i.test(u)),
    'https://tradeheaven.net/assets/uploads/auto-high-quality-frozen-vannamei-shrimp--c9baf33d336a.jpg',
    'https://tradeheaven.net/assets/uploads/auto-high-quality-frozen-vannamei-shrimp--eb64f3a87a7a.jpg'
  ],
  oil: VISUALLY_VERIFIED_BUYER_IMAGE_POOLS.agro_food.filter((u) => /sunflower/i.test(u)),
  jam_spreads: [
    ...VISUALLY_VERIFIED_BUYER_IMAGE_POOLS.jam_spreads,
    'https://tradeheaven.net/assets/uploads/cat-jam-iso-9001-sgs-inspected-batch-56e0c633c350.jpg'
  ],
  agro: [
    ...VISUALLY_VERIFIED_BUYER_IMAGE_POOLS.agro_food.filter((u) => !/jam|marmalade|fruit[-_ ]?spread/i.test(u)),
    'https://tradeheaven.net/assets/uploads/auto-raw-cashew-nuts-w320-w240-export-ker-f4a3e9d74f16.jpg'
  ],
  machinery: [
    ...VISUALLY_VERIFIED_BUYER_IMAGE_POOLS.machinery_industrial,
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
  ],
  bamboo: [
    '/assets/uploads/trade-heaven-Florida-Farm-Grown-Timber-Bamboo-Pole-1794153670110.webp',
    '/assets/uploads/trade-heaven-bamboo-charcoal-39b7f4a195bf.webp',
    '/assets/uploads/trade-heaven-eco-friendly-fsc-certified-bamboo-wo-25f70d67b5b9.webp',
    '/assets/uploads/cat-bamboo-canes-wire-baskets-flower-sti-e6866a62109e.webp'
  ],
  sugar: VISUALLY_VERIFIED_BUYER_IMAGE_POOLS.agro_food.filter((u) => /icumsa|sugar/i.test(u) && !/snap-peas|sugar-free|jam/i.test(u)),
  coffee: VISUALLY_VERIFIED_BUYER_IMAGE_POOLS.agro_food.filter((u) => /coffee/i.test(u)),
  urea: VISUALLY_VERIFIED_BUYER_IMAGE_POOLS.chemicals_polymers.filter((u) => /urea/i.test(u)),
  caustic: VISUALLY_VERIFIED_BUYER_IMAGE_POOLS.chemicals_polymers.filter((u) => /caustic/i.test(u)),
  cement: VISUALLY_VERIFIED_BUYER_IMAGE_POOLS.construction_building.filter((u) => /cement/i.test(u)),
  jet_a1: VISUALLY_VERIFIED_BUYER_IMAGE_POOLS.aviation_fuel.filter((u) => !/sugar-meat/i.test(u)),
  en590: [...VISUALLY_VERIFIED_BUYER_IMAGE_POOLS.en590_diesel],
  petroleum: [...VISUALLY_VERIFIED_BUYER_IMAGE_POOLS.petroleum_crude],
  copper_cathode: [...VISUALLY_VERIFIED_BUYER_IMAGE_POOLS.copper_metal.filter((u) => /cathode/i.test(u)), 'https://tradeheaven.net/assets/uploads/trade-heaven-electrolytic-copper-cathodes-grade-a-65785f901945.webp'],
  germanium: VISUALLY_VERIFIED_BUYER_IMAGE_POOLS.general_trade.filter((u) => /germanium|geo2/i.test(u)),
  cashew: VISUALLY_VERIFIED_BUYER_IMAGE_POOLS.agro_food.filter((u) => /cashew/i.test(u)),
  gold: VISUALLY_VERIFIED_BUYER_IMAGE_POOLS.copper_metal.filter((u) => /gold|bullion/i.test(u)),
  scrap: VISUALLY_VERIFIED_BUYER_IMAGE_POOLS.copper_metal.filter((u) => /scrap|millberry/i.test(u)),
  tires: VISUALLY_VERIFIED_BUYER_IMAGE_POOLS.automotive_ev.filter((u) => /tires?|tyres?/i.test(u) && !/scrap/i.test(u)),
  welder: VISUALLY_VERIFIED_BUYER_IMAGE_POOLS.machinery_industrial.filter((u) => /weld/i.test(u)),
  excavator: VISUALLY_VERIFIED_BUYER_IMAGE_POOLS.machinery_industrial.filter((u) => /excavat/i.test(u)),
  lithium: VISUALLY_VERIFIED_BUYER_IMAGE_POOLS.solar_renewable.filter((u) => /lithium|battery/i.test(u)),
  espo: VISUALLY_VERIFIED_BUYER_IMAGE_POOLS.petroleum_crude.filter((u) => /espo/i.test(u)),
  audit: [
    ...VISUALLY_VERIFIED_BUYER_IMAGE_POOLS.electronics_tech.slice(0, 2)
  ]
};

const GENERIC_CONTAINER_RX = /container|terminal|port-photo|bulk-container|containerized|global[-_ ]?logistics[-_ ]?hero|b2b[-_ ]?global[-_ ]?logistics|logistics[-_ ]?hero|port[-_ ]?logistics/i;
/** Canonical image key: scheme/host/query differences must not defeat the
 *  homepage used-set (https://tradeheaven.net/assets/x?v=7 vs /assets/x
 *  was how one container photo reused across Featured suppliers). */
export function normalizeSupplierImageKey(url?: string | null): string {
  return String(url || '').trim().split('?')[0].toLowerCase()
    .replace(/^https?:\/\/(?:www\.)?tradeheaven\.net/, '');
}
function isUsedImage(url: string, used?: Set<string>): boolean {
  if (!used || !url) return false;
  const k = normalizeSupplierImageKey(url);
  if (used.has(url) || used.has(k)) return true;
  for (const u of used) if (normalizeSupplierImageKey(u) === k) return true;
  return false;
}
function markUsedImage(url: string, used?: Set<string>): void {
  if (!used || !url) return;
  used.add(url); used.add(normalizeSupplierImageKey(url));
}
const ALL_VERIFIED_FALLBACK_IMAGES = Array.from(
  new Set(Object.values(VERIFIED_SECTOR_PRODUCT_IMAGES).flat())
).filter((u) => !GENERIC_CONTAINER_RX.test(u));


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

function resolveProductPrimaryPhoto(prod: Product, usedImageUrls?: Set<string>): string {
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
  const prodHay = `${prod.title || ''} ${prod.category || ''}`.toLowerCase();
  const isCrossSectorMismatch =
    (/generator|genset/.test(prodHay) && /diesel-spot-vessel|bitumen|argan|vanilla|crab|shrimp/.test(lowerCandidate)) ||
    (/en590|jet\s*a-?1|espo|blco|crude\s*oil|diesel\s*fuel|fuel\s*oil|ethical\s*oils/.test(prodHay) && /crab|lobster|shrimp|salmon|seafood|argan|vanilla|grain|wheat|rice|bamboo|used-clothing/.test(lowerCandidate)) ||
    (/rice|basmati|paddy|grain|wheat|flour/.test(prodHay) && !/\bbamboo\b/.test(prodHay) && /bamboo|forest|timber|wood|cane|charcoal|diesel|en590|jet[-_]?a1|crude|crab|shrimp|lobster|copper|cathode/.test(lowerCandidate)) ||
    (/bamboo/.test(prodHay) && /vanilla|used-clothing|apple-powder|coffee-tea|aromatherapy|copper|cathode|diesel|crude|rice|basmati/.test(lowerCandidate)) ||
    (/microelectronic|semiconductor|pcb|ic\s*chip|electronics/.test(prodHay) && /jet|en590|diesel|crude|crab|shrimp|vanilla|wheat|rice|bamboo/.test(lowerCandidate)) ||
    (/\b(?:jam|marmalade|fruit\s*spread)\b/.test(prodHay) && !/jam|marmalade|spread|jelly|preserve/.test(lowerCandidate)) ||
    (/germanium[^.]*\b(?:lens|lenses|aspheric|optical|optics)\b|\b(?:lens|lenses|aspheric)\b[^.]*germanium/.test(prodHay) && /dioxide|geo2|microscop|inverter|massage|ceramic|jade|gold|plastic|cnc|copper|cathode|scrap|unsplash/.test(lowerCandidate)) ||
    (/germanium|gecl4/.test(prodHay) && /jade|gold|plastic|film|microcontroller|cnc|copper|cathode|scrap|unsplash/.test(lowerCandidate)) ||
    (/(?:^|[-_/])(?:jesus|christ|church|religion|religious|bible|angel|saint|crucifix|temple|mosque|synagogue|chapel|prayer|worship)(?:[-_/]|$)/.test(lowerCandidate));
  if (
    candidate &&
    !isCrossSectorMismatch &&
    !GENERIC_CONTAINER_RX.test(candidate) &&
    !isUsedImage(candidate, usedImageUrls) &&
    isGenuineUploadedSupplierImage(candidate) &&
    !isBlockedAdminUploadedAssetUrl(candidate) &&
    !isGenericOrPlaceholderImageUrl(candidate)
  ) {
    markUsedImage(candidate, usedImageUrls);
    return candidate;
  }
  return deterministicVariantFor(`${prod.title || ''} ${prod.category || ''}`, `${prod.id || ''}:${prod.supplierId || ''}:${prod.title || ''}`, usedImageUrls) || pickVerifiedSectorImage(`${prod.title || ''} ${prod.category || ''}`, prod.id || prod.title || 'prod', usedImageUrls);
}

export function pickVerifiedSectorImage(
  subjectText: string,
  seed = '',
  usedImageUrls?: Set<string>
): string {
  const s = String(subjectText || '').toLowerCase();
  const fixed = deterministicImageFor(s);
  let pool: string[] = [];
  let isStrictSector = true;
  if (/audit\s*bureau|trade\s*audit|sgs\s*\/\s*tuv|inspection\s*bureau|testing\s*lab|certification\s*body|pre-shipment\s*inspection/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.audit;
  } else if (/\bbamboo\b|timber\s*bamboo|bamboo\s*culm|bamboo\s*pole|bamboo\s*stick/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.bamboo;
  } else if (/\b(?:jam|jams|marmalade|preserve|preserves|fruit\s*spread|fruit\s*jelly)\b/.test(s) && !/\b(?:machine|kettle|paper\s*jam)\b/.test(s)) {
    pool = (() => { const f = (s.match(/strawberry|apricot|raspberry|blueberry|blackberry|cherry|marmalade|orange/) || [])[0]; const m = f ? VERIFIED_SECTOR_PRODUCT_IMAGES.jam_spreads.filter((u) => u.toLowerCase().includes(f)) : []; return m.length ? m : VERIFIED_SECTOR_PRODUCT_IMAGES.jam_spreads.filter((u) => !/collagen|machine|dragon|dried|jelly-candy|your-logo/i.test(u)); })();
  } else if (/germanium|gecl4/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.germanium.length ? VERIFIED_SECTOR_PRODUCT_IMAGES.germanium : (/gecl4|tetrachloride/.test(s) ? VERIFIED_SECTOR_PRODUCT_IMAGES.chemicals.filter((u) => !/urea|caustic|hdpe|pvc/i.test(u)) : VERIFIED_SECTOR_PRODUCT_IMAGES.electronics.filter((u) => !/copper|cathode|truck|tyre|scrap/i.test(u)));
  } else if (/jet\s*a-?1|jp\s*54|aviation\s*(?:turbine\s*)?fuel|aviation\s*kerosene/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.jet_a1;
  } else if (/icumsa|refined\s*(?:white\s*)?sugar|\bsugar\b/.test(s) && !/jam|spread/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.sugar.length ? VERIFIED_SECTOR_PRODUCT_IMAGES.sugar : VERIFIED_SECTOR_PRODUCT_IMAGES.agro;
  } else if (/coffee|arabica|robusta/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.coffee.length ? VERIFIED_SECTOR_PRODUCT_IMAGES.coffee : VERIFIED_SECTOR_PRODUCT_IMAGES.agro;
  } else if (/\burea\b/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.urea.length ? VERIFIED_SECTOR_PRODUCT_IMAGES.urea : VERIFIED_SECTOR_PRODUCT_IMAGES.chemicals;
  } else if (/caustic|naoh|sodium\s*hydroxide/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.caustic.length ? VERIFIED_SECTOR_PRODUCT_IMAGES.caustic : VERIFIED_SECTOR_PRODUCT_IMAGES.chemicals;
  } else if (/cement|clinker/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.cement.length ? VERIFIED_SECTOR_PRODUCT_IMAGES.cement : VERIFIED_SECTOR_PRODUCT_IMAGES.building;
  } else if (/copper\s*cathode|electrolytic\s*copper/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.copper_cathode;
  } else if (/en\s*590|ulsd|diesel/.test(s) && !/generator|genset|tank/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.en590;
  } else if (/petroleum|crude|bitumen|espo|blco|mazut/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.petroleum.length ? VERIFIED_SECTOR_PRODUCT_IMAGES.petroleum : VERIFIED_SECTOR_PRODUCT_IMAGES.fuel;
  } else if (/diesel|en590|jet\s*a-?1|avgas|petrol|crude|espo|bitumen|fuel|lng|lpg|gasoline|bunker|refiner|petroleum|ethical\s*oils/.test(s) && !/generator|genset|bladder|tank/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.fuel;
  } else if (/\bcoal\b|anthracite|coking|thermal\s*coal/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.coal;
  } else if (/vanilla|cinnamon|cardamom|clove|saffron/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.vanilla;
  } else if (/\brice\b|basmati|paddy|flour|grain|wheat/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.rice;
  } else if (/shrimp|seafood|fish|lobster|crab|tuna|salmon|prawn|marine\s*food/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.seafood;
  } else if (/sunflower|cooking\s*oil|edible\s*oil|biodiesel|palm\s*oil|olive\s*oil/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.oil;
  } else if (/\bespo\b/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.espo;
  } else if (/cashew/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.cashew;
  } else if (/lithium/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.lithium;
  } else if (/\bgold\b|bullion/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.gold;
  } else if (/\bscrap\b|millberry/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.scrap;
  } else if (/\b(tires?|tyres?)\b/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.tires;
  } else if (/weld(er|ing)/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.welder;
  } else if (/excavat/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.excavator;
  } else if (/jade|nephrite|cabochon/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.jade;
  } else if (/copper|alumin|steel|metal|iron|wire|scrap|cathode|ingot|zinc|nickel|brass|alloy|rebar|coil|gold|bullion|dore|germanium/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.metal;
  } else if (/solar|battery|lithium|photovoltaic|inverter|wind|renewable|clean\s*energy/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.solar;
  } else if (/\bauto\b|vehicle|\bcars?\b|truck|tire|tyre|wheel|motorsport|ev\b|brake|engine/.test(s) && !/clearing|sewer|pool|construct/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.automotive;
  } else if (/pcb|microelectronic|electronic|semiconductor|chip|led|sensor|server|laptop|cable|circuit|computer|tech/.test(s)) {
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
  } else if (/cashew|\bnuts?\b|coffee|cocoa|sugar|fruit|\bveg\b|broccoli|avocado|garlic|\bfood\b|agro|agri|corn|maize|soy|\btea\b|honey|meat|beef|chicken|\bfarm\b|spice|pepper/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.agro;
  } else if (/machin|excavat|cnc|mill|weld|crane|pump|valve|motor|generator|genset|turbine|compressor|conveyor|tractor|power\s*equip|industrial|manufactur|bladder|tank/.test(s)) {
    pool = VERIFIED_SECTOR_PRODUCT_IMAGES.machinery;
  } else {
    pool = ALL_VERIFIED_FALLBACK_IMAGES;
    isStrictSector = false;
  }

  void isStrictSector;
  // Unique deterministic per product seed WITHIN the correct pool only:
  // mapped categories use [deterministic head, ...same-category variants];
  // never pool[0] for every card, never a cross-category fallback when a
  // deterministic image exists.
  const cleanPool = pool.filter((u) => !GENERIC_CONTAINER_RX.test(u));
  const variants = fixed ? deterministicVariantPool(s, cleanPool) : cleanPool;
  const chosen = seededPickUnique(variants, seed || s, usedImageUrls);
  return chosen || (usedImageUrls ? uniquePlaceholderImage(seed || s, s) : (fixed || seededPickUnique(ALL_VERIFIED_FALLBACK_IMAGES, seed || s)));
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

  const supplierCat = deterministicCategoryFor(haystack);
  const scored: Array<{ prod: Product; score: number }> = [];
  for (const prod of pool) {
    // Category gate: a grain supplier never matches king-crab/seafood
    // products (and vice versa) on generic token overlap.
    const prodCat = deterministicCategoryFor(`${prod.title || ''} ${prod.category || ''}`);
    if (supplierCat && prodCat && supplierCat !== prodCat) continue;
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
    const topBucket = scored.slice(0, Math.min(36, scored.length)).map(s => s.prod);
    let hh = 0; const seedStr = `${supplier.id || ''}:${supplier.companyName || ''}`;
    for (let i = 0; i < seedStr.length; i++) hh = (hh * 31 + seedStr.charCodeAt(i)) >>> 0;
    const rot = topBucket.length ? hh % topBucket.length : 0;
    return { directProducts: [], matchedProducts: [...topBucket.slice(rot), ...topBucket.slice(0, rot)].slice(0, 8) };
  }

  // Deterministic strict-sector fallback (never return unrelated random products like crab for oil or jet for PCB)
  const fallbackPool = (() => {
    if (isOilFuelCompany) return pool.filter(p => /(en590|diesel|crude|espo|jet\s*a-?1|petroleum|fuel)/i.test(`${p.title || ''} ${p.category || ''}`));
    if (/\b(audit|inspection|sgs|tuv)\b/i.test(haystack)) return [];
    if (/\bbamboo\b/i.test(haystack)) return pool.filter(p => /bamboo/i.test(`${p.title || ''} ${p.category || ''}`));
    if (/\b(microelectronic|semiconductor|pcb|electronics?)\b/i.test(haystack)) return pool.filter(p => /(pcb|microelectronic|semiconductor|electronic|sensor|led|circuit)/i.test(`${p.title || ''} ${p.category || ''}`));
    return [];
  })();
  if (fallbackPool.length > 0) {
    return { directProducts: [], matchedProducts: fallbackPool.slice(0, 6) };
  }
  return { directProducts: [], matchedProducts: [] };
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

  const isEthicalOils = sname.includes('ethical oils');
  const isShenzhenApex = sname.includes('shenzhen apex');
  const isSgsAudit = sname.includes('sgs / tuv') || (sname.includes('audit bureau') && sname.includes('trade'));
  const isJoyBamboo = sname.includes('joy bamboo');

  const galleryMap = new Map<string, { url: string; title: string; category: string; productId?: string }>();

  if (isReverseEnergy) {
    const coalImg = deterministicVariantFor('coal', sid || sname, usedImageUrls) || uniquePlaceholderImage(sid || sname, 'Coal');
    galleryMap.set(coalImg, {
      url: coalImg,
      title: 'South African Export Thermal & Coking Coal',
      category: 'Energy, Minerals & Metals',
      productId: 'prod-reverse-energy-sa-coal'
    });
    if (usedImageUrls) usedImageUrls.add(coalImg);
  } else if (isEthicalOils) {
    const fuelImg = deterministicVariantFor('en590 diesel', sid || sname, usedImageUrls) || uniquePlaceholderImage(sid || sname, 'EN590 Diesel');
    galleryMap.set(fuelImg, {
      url: fuelImg,
      title: 'EN590 10ppm Diesel, Jet A-1 & Crude Petroleum Mandates',
      category: 'Energy & Petroleum'
    });
    if (usedImageUrls) usedImageUrls.add(fuelImg);
  } else if (isShenzhenApex) {
    const elecImg = seededPickUnique(VERIFIED_SECTOR_PRODUCT_IMAGES.electronics.filter((u) => !GENERIC_CONTAINER_RX.test(u)), sid || sname, usedImageUrls) || uniquePlaceholderImage(sid || sname, 'Electronics');
    galleryMap.set(elecImg, {
      url: elecImg,
      title: 'Industrial Microelectronics, PCBs & Semiconductor Assemblies',
      category: 'Electronics & Electrical'
    });
    if (usedImageUrls) usedImageUrls.add(elecImg);
  } else if (isSgsAudit) {
    const auditImg = seededPickUnique(VERIFIED_SECTOR_PRODUCT_IMAGES.audit, sid || sname, usedImageUrls) || uniquePlaceholderImage(sid || sname, 'Trade Audit');
    galleryMap.set(auditImg, {
      url: auditImg,
      title: 'Independent Pre-Shipment Inspection & Trade Audit Bureau',
      category: 'Inspection & Compliance Services'
    });
    if (usedImageUrls) usedImageUrls.add(auditImg);
  } else if (isJoyBamboo) {
    const bambooImg = deterministicVariantFor('bamboo', sid || sname, usedImageUrls) || uniquePlaceholderImage(sid || sname, 'Bamboo');
    galleryMap.set(bambooImg, {
      url: bambooImg,
      title: 'Florida Farm-Grown Timber Bamboo Poles & Culms',
      category: 'Agriculture & Forestry',
      productId: 'prod-joy-bamboo-01'
    });
    if (usedImageUrls) usedImageUrls.add(bambooImg);
  }

  // First pass: prefer matched products whose resolved photo is NOT yet in usedImageUrls
  for (const prod of matchedProducts) {
    const url = resolveProductPrimaryPhoto(prod, usedImageUrls);
    if (url && !galleryMap.has(url)) {
      galleryMap.set(url, {
        url,
        title: prod.title,
        category: prod.category,
        productId: directProducts.length > 0 ? prod.id : undefined
      });
      if (galleryMap.size === 1) markUsedImage(url, usedImageUrls);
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

  let galleryImages = Array.from(galleryMap.values());
  if (galleryImages[0] && GENERIC_CONTAINER_RX.test(galleryImages[0].url)) {
    const fresh = pickVerifiedSectorImage(`${supplier.companyName || ''} ${supplier.businessType || ''} ${supplier.description || ''} ${matchedProducts[0]?.title || ''}`, `${supplier.id || ''}-${supplier.companyName || ''}`, usedImageUrls);
    if (fresh && !GENERIC_CONTAINER_RX.test(fresh)) galleryImages = [{ ...galleryImages[0], url: fresh }, ...galleryImages.slice(1)];
  }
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
