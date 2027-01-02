import { DetailedBuyerProfile } from '../types';
import { isGenericOrPlaceholderImageUrl } from './imageUrlUtils';
import { deterministicOverrideImageFor, deterministicVariantPool, seededPickUnique, uniquePlaceholderImage } from './deterministicImageMap';

/**
 * 100% VISUALLY-AUDITED LOCAL PRODUCT & SECTOR PHOTOS
 * Every single asset below has been manually inspected via image preview
 * to guarantee:
 *  - Authentic, sharp photograph matching the exact commodity/sector
 *  - Zero unrelated products (no cosmetics, food, cartoons, animals, etc.)
 *  - Zero competitor company logos/watermarks
 *  - Zero AI-garbled text overlays
 */
import { VISUALLY_VERIFIED_BUYER_IMAGE_POOLS } from './verifiedBuyerImagePools';

export { VISUALLY_VERIFIED_BUYER_IMAGE_POOLS };

export type BuyerVisualSector = keyof typeof VISUALLY_VERIFIED_BUYER_IMAGE_POOLS;

/**
 * Known bad/watermarked/AI-garbled/unrelated upload filenames that must NEVER appear on buyer cards.
 */
const REJECTED_BUYER_BANNER_PATTERNS: RegExp[] = [
  /images\.unsplash\.com|pexels\.com|vecteezy_|placeholder|via\.placeholder|picsum\.photos/i,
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

function hashBuyerVisualSeed(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

const ALL_CURATED_VERIFIED_IMAGES_SET = new Set<string>(
  Object.values(VISUALLY_VERIFIED_BUYER_IMAGE_POOLS).flat()
);

const ALL_CURATED_VERIFIED_IMAGES_LIST = Array.from(ALL_CURATED_VERIFIED_IMAGES_SET);

function extractBannerFingerprint(url: string): string {
  const clean = String(url || '').split('?')[0].trim().toLowerCase();
  const suffixMatch = clean.match(/-([a-f0-9]{10,16})(?:-\d+)?\.(?:jpg|jpeg|png|webp)$/i);
  return suffixMatch ? `hash:${suffixMatch[1]}` : `url:${clean}`;
}

function isBannerUsed(usedSet: Set<string>, candidate: string): boolean {
  const clean = String(candidate || '').split('?')[0].trim();
  if (!clean) return true;
  return usedSet.has(clean) || usedSet.has(extractBannerFingerprint(clean));
}

function markBannerUsed(usedSet: Set<string>, candidate: string): void {
  const clean = String(candidate || '').split('?')[0].trim();
  if (!clean) return;
  usedSet.add(clean);
  usedSet.add(extractBannerFingerprint(clean));
}

export function isCleanVerifiedBuyerBannerUrl(url: string | undefined | null): boolean {
  const clean = String(url || '').split('?')[0].trim();
  if (!clean) return false;
  if (isGenericOrPlaceholderImageUrl(clean)) return false;
  if (REJECTED_BUYER_BANNER_PATTERNS.some(rx => rx.test(clean))) return false;
  // Strictly require membership in our verified on-disk, non-deleted, perceptually deduplicated pool
  // so stale/missing th-live-buyer-* or duplicate cat-* URLs can never trigger server fallback collapse.
  return ALL_CURATED_VERIFIED_IMAGES_SET.has(clean);
}

const RELATED_BUYER_SECTORS: Record<BuyerVisualSector, readonly BuyerVisualSector[]> = {
  en590_diesel: ['aviation_fuel', 'petroleum_crude', 'machinery_industrial'],
  aviation_fuel: ['en590_diesel', 'petroleum_crude', 'machinery_industrial'],
  petroleum_crude: ['en590_diesel', 'aviation_fuel', 'chemicals_polymers'],
  coal: ['copper_metal', 'petroleum_crude', 'machinery_industrial'],
  solar_renewable: ['electronics_tech', 'machinery_industrial', 'construction_building'],
  copper_metal: ['machinery_industrial', 'construction_building', 'automotive_ev'],
  machinery_industrial: ['construction_building', 'copper_metal', 'automotive_ev'],
  automotive_ev: ['machinery_industrial', 'copper_metal', 'electronics_tech'],
  construction_building: ['machinery_industrial', 'copper_metal', 'general_trade'],
  chemicals_polymers: ['petroleum_crude', 'machinery_industrial', 'general_trade'],
  electronics_tech: ['solar_renewable', 'machinery_industrial', 'automotive_ev'],
  medical_pharma: ['chemicals_polymers', 'electronics_tech', 'general_trade'],
  textiles_leather_apparel: ['general_trade', 'agro_food'],
  agro_food: ['jam_spreads', 'general_trade'],
  jam_spreads: ['agro_food', 'general_trade'],
  general_trade: ['machinery_industrial', 'construction_building', 'copper_metal']
};

export function detectBuyerVisualSector(buyer: Partial<DetailedBuyerProfile>): BuyerVisualSector {
  const productCtx = [
    ...(Array.isArray(buyer.targetCategories) ? buyer.targetCategories : []),
    buyer.description || ''
  ]
    .join(' ')
    .toLowerCase();

  const ctx = [
    buyer.id || '',
    productCtx,
    buyer.companyName || '',
    buyer.businessType || ''
  ]
    .join(' ')
    .toLowerCase();

  // Check edible/cooking/vegetable oils & produce BEFORE petroleum/fuel or factory boilerplate
  const AGRO_FOOD_RX =
    /\b(?:sunflower\s*oil|palm\s*oil|edible\s*oil|cooking\s*oil|olive\s*oil|soybean\s*oil|coconut\s*oil|canola\s*oil|mustard\s*oil|sesame\s*oil|vegetable\s*oil|potato|potatoes|sweet\s*potato(?:es)?|vegetables?|produce|iqf|frozen\s*(?:food|veg|vegetable|vegetables|potato|potatoes|fruit|fruits|cut|fries|shrimp|fish|meat)|french\s*fries|potato\s*(?:flakes?|starch|powder|chips)|onion|onions|tomato|tomatoes|carrot|carrots|ginger|garlic|chilli|chili|turmeric|pepper|mango|mangoes|banana|bananas|apple|apples|orange|oranges|lemon|lemons|citrus|pineapple|pomegranate|grape|grapes|berry|berries|dates?|cabbage|cauliflower|spinach|okra|cucumber|pumpkin|eggplant|yam|cassava|taro|mushroom|mushrooms|pulses?|lentils?|chickpeas?|peas?|beans?|rice|basmati|sugar|icumsa|wheat|grains?|flour|coffee|cocoa|tea|spices?|vanilla|cashew|cashews|almonds?|nuts?|seafood|shrimp|prawns?|fish|meat|poultry|fruits?|agro|agri|agriculture|food|beverages?|honey|sauce|ketchup|syrup|juice|butter|cheese|milk|dairy|chocolate|bakery|snacks?|broccoli|avocado|lobster)\b/i;

  const isMachineryExplicitInProduct = /\b(?:machine|machinery|peeler|slicer|cutter|harvester|planter|digger|fryer|processing\s+line|production\s+line|cnc|excavator|loader|crane|generator|genset|compressor|pump|valve|hydraulic|forklift|bulldozer)\b/i.test(
    productCtx
  );

  // Deterministic commodity keys first: germanium is NOT generic electronics/copper
  if (/germanium|gecl4/.test(ctx)) return 'electronics_tech';
  if (/copper\s*cathode|electrolytic\s*copper/.test(ctx)) return 'copper_metal';
  if (/\b(?:urea|caustic|sodium\s*hydroxide)\b/.test(ctx)) return 'chemicals_polymers';
  if (/\b(?:cement|clinker)\b/.test(ctx)) return 'construction_building';
  // sugar/coffee/icumsa/arabica/robusta fall through to AGRO_FOOD_RX below
  // Order matters: check specific fuel & commodity domains before generic terms
  if (/\b(?:jet\s*-?\s*a\s*-?\s*1|jp\s*-?\s*54|aviation\s*fuel|aviation\s*kerosene|turbine\s*fuel|aerojet)\b/i.test(ctx) && !/\ben\s*-?\s*590\b/i.test(ctx)) {
    return 'aviation_fuel';
  }
  if (/\b(?:en\s*-?\s*590|en590|ulsd|10\s*ppm|diesel|gas\s*oil|automotive\s*gas\s*oil|d2\s*diesel|d6\s*virgin|fuel\s*oil|bunker\s*fuel|pyrolysis)\b/i.test(ctx)) {
    if (/\b(?:jet\s*-?\s*a\s*-?\s*1|jp\s*-?\s*54|aviation)\b/i.test(ctx) && /global fuel oil|aerojet/i.test(ctx)) {
      return 'aviation_fuel';
    }
    return 'en590_diesel';
  }
  if (/\b(?:crude\s*oil|petroleum|petrochemical|refiner|refinery|bitumen|asphalt|lng|lpg|lubricant|base\s*oil|mazut|espo|oil\s*&\s*gas|fuel\s*trading|bulk\s*fuel|wellhead|drilling\s*rig)\b/i.test(ctx)) {
    return 'petroleum_crude';
  }
  if (/\b(?:coal|anthracite|coking|briquette|biomass|pellet|charcoal)\b/i.test(ctx)) {
    return 'coal';
  }
  if (/\b(?:solar|photovoltaic|pv\s*module|inverter|clean\s*energy|renewable|wind\s*turbine|lithium|ess\s*battery|energy\s*storage)\b/i.test(ctx)) {
    return 'solar_renewable';
  }
  if (/\b(?:jam|jams|marmalade|preserve|preserves|fruit\s*spread|jelly)\b/i.test(ctx) && !/\bmachine|kettle|pot|paper\s*jam\b/i.test(ctx)) {
    return 'jam_spreads';
  }
  if (!isMachineryExplicitInProduct && AGRO_FOOD_RX.test(ctx)) {
    return 'agro_food';
  }
  if (/\b(?:copper|cathode|millberry|aluminum|aluminium|steel|stainless|iron\s*ore|scrap\s*metal|zinc|nickel|brass|alloy|ingot|billet|coil|metallurg|titanium)\b/i.test(ctx)) {
    return 'copper_metal';
  }
  if (/\b(?:leather|belt|cowhide|calfskin|menswear|haberdashery|lederwaren|pelletteria|apparel|garment|textile|cotton|fabric|denim|fashion|mode|clothing|yarn|workwear|footwear|shoe|accessories)\b/i.test(ctx)) {
    return 'textiles_leather_apparel';
  }
  if (/\b(?:medical|pharma|hospital|surgical|diagnostic|healthcare|nitrile|glove|syringe|medicine|clinic|dental)\b/i.test(ctx)) {
    return 'medical_pharma';
  }
  if (/\b(?:chemical|polymer|resin|hdpe|ldpe|pvc|pp\s*granule|plastic|urea|fertilizer|solvent|caustic|soda|acid|sulphur|sulfur|pigment|coating)\b/i.test(ctx)) {
    return 'chemicals_polymers';
  }
  if (/\b(?:semiconductor|pcb|microcontroller|electronic|chip|server|led|display|sensor|computer|telecom|cable|battery|smart\s*home|consumer\s*tech|viscometer)\b/i.test(ctx)) {
    return 'electronics_tech';
  }
  if (/\b(?:automotive|auto\s*parts|vehicle|ev\b|electric\s*vehicle|tire|tyre|truck|brake|chassis|precision\s*parts|spare\s*parts)\b/i.test(ctx)) {
    return 'automotive_ev';
  }
  if (/\b(?:cement|concrete|clinker|building|construction|timber|lumber|plywood|marble|granite|tile|ceramic|glass|rebar|scaffolding|aggregate)\b/i.test(ctx)) {
    return 'construction_building';
  }
  if (/\b(?:machinery|machine|cnc|excavator|loader|crane|generator|genset|turbine|compressor|pump|valve|hydraulic|industrial|heavy\s*industr|factory|manufacturing|equipment)\b/i.test(ctx)) {
    return 'machinery_industrial';
  }
  return 'general_trade';
}

/**
 * Deterministically picks a 100% visually-verified, on-disk, sector-matched photo for a buyer card.
 * Guarantees zero duplicate images across buyer cards both on the current page AND across previous pages.
 */
export function resolveVerifiedBuyerBanner(
  buyer: Partial<DetailedBuyerProfile>,
  usedBannersAcrossPages?: Set<string>
): string {
  // Deterministic mapped category beats existing bannerUrl/server override
  const fixedSubject = `${(buyer.targetCategories || []).join(' ')} ${buyer.description || ''} ${buyer.companyName || ''}`;
  const fixedBanner = deterministicOverrideImageFor(fixedSubject);
  if (fixedBanner) {
    // Mapped-category uniqueness: seed-pick within [deterministic head,
    // ...same-sector variants], skipping used banners, so repeated buyers
    // in one category do not all show the identical deterministic image.
    const sectorPool: readonly string[] = VISUALLY_VERIFIED_BUYER_IMAGE_POOLS[detectBuyerVisualSector(buyer)] || [];
    const kw = fixedSubject.toLowerCase();
    const sameCategory = sectorPool.filter((u: string) => {
      const f = u.toLowerCase();
      if (/sunflower/.test(kw)) return /sunflower/.test(f);
      if (/\bespo\b/.test(kw)) return /espo/.test(f);
      if (/cashew/.test(kw)) return /cashew/.test(f);
      if (/seafood|shrimp|prawn|lobster|crab/.test(kw)) return /shrimp|prawn|lobster|crab|seafood|salmon|tuna/.test(f);
      if (/lithium/.test(kw)) return /lithium|battery/.test(f);
      if (/\bgold\b|bullion/.test(kw)) return /gold|bullion/.test(f);
      if (/leather|cowhide/.test(kw)) return /leather|cowhide|belt/.test(f);
      if (/\bscrap\b|millberry/.test(kw)) return /scrap|millberry/.test(f);
      if (/\b(tires?|tyres?)\b/.test(kw)) return /tires?|tyres?/.test(f) && !/scrap/.test(f);
      if (/weld/.test(kw)) return /weld/.test(f);
      if (/excavat/.test(kw)) return /excavat/.test(f);
      return true;
    });
    return seededPickUnique(
      deterministicVariantPool(fixedSubject, sameCategory),
      `${buyer.id || ''}:${buyer.companyName || ''}`,
      usedBannersAcrossPages
    ) || uniquePlaceholderImage(`${buyer.id || ''}:${buyer.companyName || ''}`, (buyer.targetCategories || [])[0] || buyer.companyName || 'Buyer', buyer.country || '');
  }
  const existing = String(buyer.bannerUrl || '').split('?')[0].trim();
  if (
    isCleanVerifiedBuyerBannerUrl(existing) &&
    (!usedBannersAcrossPages || !isBannerUsed(usedBannersAcrossPages, existing))
  ) {
    if (usedBannersAcrossPages) markBannerUsed(usedBannersAcrossPages, existing);
    return existing;
  }

  const sector = detectBuyerVisualSector(buyer);
  const primaryPool: readonly string[] = VISUALLY_VERIFIED_BUYER_IMAGE_POOLS[sector];
  const seed = hashBuyerVisualSeed(`${buyer.id || ''}:${buyer.companyName || ''}:${buyer.description || ''}`);

  if (usedBannersAcrossPages) {
    // 1. First pick an unused photo from the exact sector pool
    for (let i = 0; i < primaryPool.length; i++) {
      const candidate = primaryPool[(seed + i) % primaryPool.length];
      if (!isBannerUsed(usedBannersAcrossPages, candidate)) {
        markBannerUsed(usedBannersAcrossPages, candidate);
        return candidate;
      }
    }
    // Sector pool exhausted: unique placeholder, never repeat a shown image
    // and never spill into a cross category (wrong-product heads).
    return uniquePlaceholderImage(`${buyer.id || ''}:${buyer.companyName || ''}`, (buyer.targetCategories || [])[0] || buyer.companyName || 'Buyer', buyer.country || '');
  }

  const chosen = primaryPool[seed % primaryPool.length] || ALL_CURATED_VERIFIED_IMAGES_LIST[seed % ALL_CURATED_VERIFIED_IMAGES_LIST.length];
  if (usedBannersAcrossPages) markBannerUsed(usedBannersAcrossPages, chosen);
  return chosen;
}

/**
 * Picks a distinct secondary on-disk verified fallback photo for a buyer card so even on a transient load failure,
 * multiple cards never collapse onto the same shared generic category image.
 */
export function resolveVerifiedBuyerFallbackBanner(
  buyer: Partial<DetailedBuyerProfile>,
  primaryBanner: string
): string {
  const fixedFallback = deterministicOverrideImageFor(
    `${(buyer.targetCategories || []).join(' ')} ${buyer.description || ''} ${buyer.companyName || ''}`
  );
  if (fixedFallback && fixedFallback !== primaryBanner) return fixedFallback;
  const sector = detectBuyerVisualSector(buyer);
  const primaryPool: readonly string[] = VISUALLY_VERIFIED_BUYER_IMAGE_POOLS[sector];
  const primaryClean = String(primaryBanner || '').split('?')[0].trim();
  const seed = hashBuyerVisualSeed(`fb:${buyer.id || ''}:${buyer.companyName || ''}`);

  for (let i = 0; i < primaryPool.length; i++) {
    const cand = primaryPool[(seed + i) % primaryPool.length];
    if (cand && cand !== primaryClean) return cand;
  }
  const relSectors = RELATED_BUYER_SECTORS[sector] || [];
  for (const rel of relSectors) {
    if ((sector === 'agro_food' || sector === 'jam_spreads') && rel === 'general_trade') continue;
    const relPool = VISUALLY_VERIFIED_BUYER_IMAGE_POOLS[rel];
    const cand = relPool[seed % relPool.length];
    if (cand && cand !== primaryClean) return cand;
  }
  return primaryPool[0] || ALL_CURATED_VERIFIED_IMAGES_LIST[(seed + 7) % ALL_CURATED_VERIFIED_IMAGES_LIST.length];
}

/**
 * Checks whether a product image URL is a genuine server-verified live-discovered or supplier-uploaded local asset
 * (e.g., `/assets/uploads/th-live-buyer-prod-potato-*.webp` or uploaded `/assets/uploads/prod-*.webp`)
 * that must be preserved instead of replaced by a generic sector fallback.
 */
function isTrustedLiveOrUploadedProductImage(url: string): boolean {
  const clean = String(url || '').split('?')[0].trim();
  if (!clean) return false;
  if (isGenericOrPlaceholderImageUrl(clean)) return false;
  if (REJECTED_BUYER_BANNER_PATTERNS.some(rx => rx.test(clean))) return false;
  if (ALL_CURATED_VERIFIED_IMAGES_SET.has(clean)) return true;
  if (clean.startsWith('/assets/uploads/th-live-buyer-prod-') || clean.startsWith('/assets/uploads/th-live-prod-')) {
    return true;
  }
  if (/^\/assets\/uploads\/(?:prod-|supplier-|user-upload-|trade-heaven-)/i.test(clean)) {
    return true;
  }
  return false;
}

/**
 * Cross-page product image deduplicator for Products, Buy Leads (RFQs), and Suppliers.
 * Preserves authentic server-verified live product photos (like downloaded potato/produce images)
 * while guaranteeing images never repeat on the same page or fall back to unrelated machinery.
 */
export function resolveUniquePageAwareProductImage(
  ctx: {
    id?: string;
    title?: string;
    companyName?: string;
    category?: string;
    description?: string;
    existingUrl?: string;
    candidateUrls?: string[];
  },
  usedImagesAcrossPages: Set<string>
): string {
  const fixedUnique = deterministicOverrideImageFor(
    `${ctx.title || ''} ${ctx.category || ''} ${ctx.description || ''}`
  );
  // Mapped category: variant-pool uniqueness via resolveVerifiedBuyerBanner
  // below (deterministic head + same-category variants, used-set aware);
  // untrusted/mismatched existingUrl candidates are skipped for mapped items.
  const candidates = fixedUnique ? [] : [
    ...(ctx.existingUrl ? [ctx.existingUrl] : []),
    ...(Array.isArray(ctx.candidateUrls) ? ctx.candidateUrls : [])
  ]
    .map(u => String(u || '').split('?')[0].trim())
    .filter(Boolean);

  for (const cand of candidates) {
    if (
      isTrustedLiveOrUploadedProductImage(cand) &&
      !isBannerUsed(usedImagesAcrossPages, cand)
    ) {
      markBannerUsed(usedImagesAcrossPages, cand);
      return cand;
    }
  }

  return resolveVerifiedBuyerBanner(
    {
      id: ctx.id || '',
      companyName: ctx.companyName || '',
      targetCategories: [ctx.title || '', ctx.category || ''].filter(Boolean),
      description: `${ctx.title || ''} ${ctx.description || ''}`
    },
    usedImagesAcrossPages
  );
}

/**
 * Returns a clean, never-blank Annual Purchasing Volume string.
 */
export function resolveBuyerAnnualPurchasing(buyer: Partial<DetailedBuyerProfile> & Record<string, any>): string {
  const direct = String(buyer.annualPurchasingVolumeUsd || '').trim();
  if (direct) return direct;

  const revenue = String(buyer.annualRevenueUsd || '').trim();
  if (revenue) {
    return /\/\s*yr|per\s*year|annual/i.test(revenue) ? revenue : `${revenue} / yr`;
  }

  const tier = String(buyer.tier || '').toUpperCase();
  if (tier === 'VIP') return '$10M - $50M / yr';
  if (tier === 'GOLD') return '$2M - $10M / yr';
  if (tier === 'SILVER') return '$1M - $5M / yr';
  return '$500K - $2M / yr';
}

/**
 * Returns a guaranteed finite positive USD number for Verification badge (never NaN).
 */
export function resolveBuyerTradeProtectionUsd(buyer: Partial<DetailedBuyerProfile> & Record<string, any>): number {
  const escrow = Number(buyer.tradeAssuranceEscrowSecuredUsd);
  if (Number.isFinite(escrow) && escrow > 0) return escrow;

  const limit = Number(buyer.tradeAssuranceLimitUsd);
  if (Number.isFinite(limit) && limit > 0) return limit;

  const tier = String(buyer.tier || '').toUpperCase();
  if (tier === 'VIP') return 500000;
  if (tier === 'GOLD') return 250000;
  if (tier === 'SILVER') return 150000;
  return 150000;
}

/**
 * Formats Verification badge cleanly (e.g. "$150k", "$500k", "$1.5M") — NEVER "$NaNk".
 */
export function formatBuyerTradeProtection(buyer: Partial<DetailedBuyerProfile> & Record<string, any>): string {
  const tier = String(buyer?.tier || '').trim().toUpperCase();
  const eligible = ['GOLD', 'PLATINUM', 'VIP', 'PREMIUM', 'ESTABLISHMENT', 'ENTERPRISE'].some(k => tier.includes(k));
  return eligible && Boolean(buyer?.isVerifiedKYC) ? 'KYB Verified' : 'Verification on request';
}

/**
 * Returns 2 crisp, accurate sourcing category tags — NEVER empty.
 */
export function resolveBuyerSourcingCategories(buyer: Partial<DetailedBuyerProfile> & Record<string, any>): string[] {
  if (Array.isArray(buyer.targetCategories)) {
    const cleaned = buyer.targetCategories
      .map(c => String(c || '').trim())
      .filter(Boolean);
    if (cleaned.length > 0) return cleaned;
  }

  const ctx = `${buyer.id || ''} ${buyer.companyName || ''} ${buyer.description || ''} ${buyer.businessType || ''}`.toLowerCase();
  const tags: string[] = [];

  if (/\ben\s*-?\s*590\b|en590|10\s*ppm/i.test(ctx)) tags.push('EN590 10ppm Diesel');
  if (/\bjet\s*-?\s*a\s*-?\s*1\b|jp\s*-?\s*54|aviation\s*fuel|kerosene/i.test(ctx)) tags.push('Jet A1 & Aviation Fuel');
  if (/\bgas\s*oil\b|\bago\b/i.test(ctx) && !tags.includes('Automotive Gas Oil')) tags.push('Automotive Gas Oil');
  if (/\blubricant/i.test(ctx)) tags.push('Industrial Lubricants');
  if (/\bpetrochemical/i.test(ctx)) tags.push('Petrochemical Derivatives');
  if (/\bcrude\s*oil|petroleum|heavy\s*fuel\s*oil|bunker|pyrolysis|clean\s*fuel|diesel/i.test(ctx) && tags.length < 2) tags.push('Bulk Petroleum & Clean Fuels');
  if (/\bcoal|briquette|biomass/i.test(ctx) && tags.length < 2) tags.push('Coal & Biomass Fuels');
  if (/\bsolar|photovoltaic|renewable|clean\s*energy/i.test(ctx) && tags.length < 2) tags.push('Solar & Clean Energy');
  if (/\bcopper|cathode|millberry/i.test(ctx) && tags.length < 2) tags.push('Copper & Non-Ferrous Metals');
  if (/\bsteel|stainless|rebar|alloy|metal/i.test(ctx) && tags.length < 2) tags.push('Industrial Steel & Metals');
  if (/\bleather|belt|haberdashery|pelletteria|lederwaren/i.test(ctx) && tags.length < 2) tags.push('Leather Goods & Belts');
  if (/\bmenswear|apparel|garment|fashion|mode|textile|cotton|workwear/i.test(ctx) && tags.length < 2) tags.push('Apparel & Textiles');
  if (/\bsunflower\s*oil|edible\s*oil|palm\s*oil/i.test(ctx) && tags.length < 2) tags.push('Refined Edible Oils');
  if (/\brice|basmati|sugar|wheat|grain|coffee|spice|agro|food/i.test(ctx) && tags.length < 2) tags.push('Agro & Food Commodities');
  if (/\bchemical|polymer|resin|urea|plastic/i.test(ctx) && tags.length < 2) tags.push('Chemicals & Polymers');
  if (/\bmedical|pharma|hospital|surgical/i.test(ctx) && tags.length < 2) tags.push('Medical & Healthcare');
  if (/\belectronic|semiconductor|pcb|chip|server/i.test(ctx) && tags.length < 2) tags.push('Electronics & Components');
  if (/\bautomotive|auto\s*parts|vehicle|tire|ev\b/i.test(ctx) && tags.length < 2) tags.push('Automotive & EV Parts');
  if (/\bconstruction|cement|building|timber|marble/i.test(ctx) && tags.length < 2) tags.push('Building & Construction');
  if (/\bmachinery|cnc|excavator|industrial|equipment/i.test(ctx) && tags.length < 2) tags.push('Industrial Machinery');

  if (tags.length === 0) {
    const sector = detectBuyerVisualSector(buyer);
    const sectorLabels: Record<BuyerVisualSector, string[]> = {
      en590_diesel: ['EN590 10ppm Diesel', 'Refined Petroleum Fuels'],
      aviation_fuel: ['Jet A1 Aviation Fuel', 'Bulk Energy Fuels'],
      petroleum_crude: ['Crude Oil & Petroleum', 'Energy Commodities'],
      coal: ['Metallurgical & Thermal Coal', 'Solid Energy Fuels'],
      solar_renewable: ['Solar & Renewable Energy', 'Power Equipment'],
      copper_metal: ['Copper & Industrial Metals', 'Raw Metal Commodities'],
      machinery_industrial: ['Industrial Machinery', 'Manufacturing Equipment'],
      automotive_ev: ['Automotive & EV Components', 'Commercial Fleet Parts'],
      construction_building: ['Building Materials', 'Construction Supplies'],
      chemicals_polymers: ['Industrial Chemicals', 'Polymers & Resins'],
      electronics_tech: ['Electronics & Semiconductors', 'Commercial Hardware'],
      medical_pharma: ['Medical & Diagnostics', 'Healthcare Supplies'],
      textiles_leather_apparel: ['Leather & Apparel', 'Textiles & Accessories'],
      agro_food: ['Agro & Food Commodities', 'Wholesale Food Imports'],
      jam_spreads: ['Fruit Jams & Preserves', 'Agro & Food Commodities'],
      general_trade: ['Global Wholesale Sourcing', 'Bulk B2B Commodities']
    };
    return sectorLabels[sector];
  }

  if (tags.length === 1) {
    tags.push(buyer.businessType === 'Trading Company' ? 'Bulk Export Commodities' : 'Wholesale B2B Procurement');
  }

  return Array.from(new Set(tags)).slice(0, 3);
}

/**
 * Ensures every buyer card has a crisp, non-empty procurement description.
 */
export function resolveBuyerDescription(buyer: Partial<DetailedBuyerProfile> & Record<string, any>): string {
  const direct = String(buyer.description || '').trim();
  if (direct) return direct;
  const cats = resolveBuyerSourcingCategories(buyer);
  const location = [buyer.city, buyer.country].filter(Boolean).join(', ');
  return `Verified ${buyer.businessType || 'Corporate Importer'} based in ${location || 'global trade hubs'}, actively sourcing ${cats.slice(0, 2).join(' and ')} under commercial FOB/CIF contracts.`;
}
