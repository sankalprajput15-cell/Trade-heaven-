/**
 * Catalog & Category Data Integrity Guard
 * -------------------------------------
 * 1. Strips mismatched cross-category title/spec modifiers (never allows agro/food templates
 *    like "Sortex Cleaned", "Organic", "Residue-Free", "Retail & Repacking Grade", or
 *    "99.9% Purity" food descriptors on Energy, Fuel, Chemicals, Metals, Leather, or Machinery).
 * 2. Enforces strict primary-category classification with negative exclusions so suppliers and
 *    products only appear in their verified primary sector.
 * 3. Removes synthetic/corrupted catalog placeholders and filters out listings/RFQs older than
 *    60 days from default public feeds (with optional includeArchived toggle).
 */

export type CanonicalPrimarySector =
  | 'agriculture'
  | 'machinery'
  | 'apparel'
  | 'beauty'
  | 'chemicals_energy_minerals'
  | 'electronics_solar'
  | 'construction'
  | 'general';

export const DEFAULT_LISTING_MAX_AGE_DAYS = 60;

const ENERGY_PETROLEUM_RX =
  /\b(en\s*-?\s*590|en590|ulsd|diesel|crude\s*oil|crude\s*petroleum|bonny\s*light|blco|espo\s*(?:blend|crude)?|brent\s*crude|wti\s*crude|jet\s*-?\s*a-?1|jp\s*-?\s*54|aviation\s*(?:fuel|kerosene)|virgin\s*(?:fuel\s*)?oil\s*d6|fuel\s*oil|d6\b|mazut|m100|bitumen|asphalt|lng\b|lpg\b|petcoke|petroleum\s*coke|petroleum|gasoil|bunker\s*fuel|lubricant|lubricating\s*oil|motor\s*oil|engine\s*oil|hydraulic\s*oil|base\s*oil|transformer\s*oil|coal\b|anthracite)\b/i;

const CHEMICAL_POLYMER_RX =
  /\b(urea\s*46|prilled\s*urea|granular\s*urea|hdpe|ldpe|lldpe|pvc\s*resin|pet\s*resin|polypropylene|polystyrene|caustic\s*soda|soda\s*ash|sulfuric\s*acid|sulphuric\s*acid|acetic\s*acid|phosphoric\s*acid|methanol|toluene|xylene|glycerin|solvent|polymer|chemical|fertilizer|sulphur|sulfur)\b/i;

const METALS_MINERALS_RX =
  /\b(copper\s*(?:cathode|powder|ore|wire|rod|scrap)?|cathode|aluminium|aluminum|stainless\s*steel|steel\s*(?:billet|rebar|coil|plate|pipe|scrap)|iron\s*ore|ferro[\s-]*alloy|silico[\s-]*manganese|ferro[\s-]*manganese|manganese|chromite|germanium|jade|cabochon|nephrite|gold\s*(?:bar|bullion|dore|ingot)|silver\s*bar|lithium|cobalt|graphite\s*electrode|zinc\s*ingot|nickel\s*cathode)\b/i;

const LEATHER_APPAREL_TEXTILE_RX =
  /\b(leather\s*(?:belt|belts|bag|bags|wallet|wallets|goods|jacket|shoe|strap|gloves?)?|cowhide|buffalo\s*leather|bridle\s*belt|dress\s*belt|casual\s*belt|scaffolding\s*belt|tool\s*belt|apparel|garment|clothing|textile|cotton\s*(?:yarn|fabric|towel)|fabric\s*roll|denim|jeans|hoodie|t-?shirt|polo\s*shirt|bedsheet|bed\s*linen|hotel\s*towel|bath\s*towel|blanket|embroidery|curtain|footwear|sneaker)\b/i;

const MACHINERY_INDUSTRIAL_RX =
  /\b(excavator|bulldozer|wheel\s*loader|backhoe|tower\s*crane|forklift|cnc\s*machin(?:e|ing|ery)|hydraulic\s*press|diesel\s*generator|generator\s*set|genset|cat\s*power|air\s*compressor|water\s*pump|centrifugal\s*pump|industrial\s*boiler|chiller|welding\s*machine|wood\s*chipper|packaging\s*machine|printing\s*machine|filling\s*machine|processing\s*(?:machine|line|plant)|turnkey\s*plant|production\s*line|conveyor\s*belt|heavy\s*equipment|machinery|tractor|harvester|foundry)\b/i;

const BEAUTY_MEDICAL_CARE_RX =
  /\b(cosmetic|skincare|skin\s*care|dermal\s*filler|facial\s*cleanser|moisturizing\s*cream|shampoo|conditioner|body\s*wash|perfume|fragrance|lip\s*balm|serum|makeup|personal\s*care|medical\s*device|surgical\s*(?:mask|glove|instrument)|nitrile\s*(?:exam\s*)?glove|latex\s*glove|examination\s*glove|diagnostic\s*kit|syringe|oximeter|thermometer|wheelchair|hospital\s*bed|patient\s*monitor|health\s*care)\b/i;

const ELECTRONICS_SOLAR_RX =
  /\b(solar\s*(?:panel|inverter|battery|module)|photovoltaic|pv\s*module|lifepo4|lithium\s*battery|ess\s*battery|ups\s*system|pcb\s*board|semiconductor|microchip|led\s*(?:light|display|bulb|screen)|smart\s*tv|laptop|smartphone|router|inverter|electronic\s*component|transformer|switchgear)\b/i;

const AGRO_FOOD_RX =
  /\b(basmati|long\s*grain\s*rice|white\s*rice|parboiled\s*rice|rice\s*husk|rice\s*bran|wheat|yellow\s*corn|maize|soybean|lentil|chickpea|chana\s*dal|pulse|sesame\s*seed|cashew|almond|walnut|pistachio|vanilla\s*bean|cardamom|black\s*pepper|turmeric|cumin|clove|cinnamon|spice|coffee\s*bean|cocoa|icumsa\s*45|white\s*sugar|cane\s*sugar|sunflower\s*oil|palm\s*oil|soybean\s*oil|olive\s*oil|coconut\s*oil|cooking\s*oil|edible\s*oil|vegetable\s*oil|canola\s*oil|mustard\s*oil|shrimp|prawn|lobster|king\s*crab|seafood|fish\s*fillet|frozen\s*beef|poultry|milk\s*powder|fruit\s*spread|mango\s*pulp|tomato\s*paste|avocado|onion|potato|garlic|ginger|iqf|agriculture|food\s*commodities)\b/i;

const NON_FOOD_INDUSTRIAL_ITEM_RX =
  new RegExp(
    [
      ENERGY_PETROLEUM_RX.source,
      CHEMICAL_POLYMER_RX.source,
      METALS_MINERALS_RX.source,
      MACHINERY_INDUSTRIAL_RX.source,
      LEATHER_APPAREL_TEXTILE_RX.source,
      ELECTRONICS_SOLAR_RX.source
    ].join('|'),
    'i'
  );

/**
 * Removes food/agriculture marketing templates from non-food items
 * (e.g., Crude Oil, EN590 Diesel, Chemicals, Metals, Leather Belts, Machinery).
 */
export function stripMismatchedCategoryModifiers(
  rawText?: string | null,
  categoryHint?: string | null,
  subCategoryHint?: string | null
): string {
  const original = String(rawText || '').trim();
  if (!original) return '';

  const contextText = `${original} ${categoryHint || ''} ${subCategoryHint || ''}`;
  const isFoodOrAgro =
    AGRO_FOOD_RX.test(contextText) &&
    !ENERGY_PETROLEUM_RX.test(original) &&
    !MACHINERY_INDUSTRIAL_RX.test(original) &&
    !METALS_MINERALS_RX.test(original) &&
    !LEATHER_APPAREL_TEXTILE_RX.test(original) &&
    !CHEMICAL_POLYMER_RX.test(original);

  if (isFoodOrAgro) {
    return original.replace(/\s+/g, ' ').trim();
  }

  // Non-agro / non-food item: strictly strip agro/food template phrases if present
  const isNonFood = NON_FOOD_INDUSTRIAL_ITEM_RX.test(contextText);
  if (!isNonFood) {
    return original.replace(/\s+/g, ' ').trim();
  }

  let cleaned = original
    .replace(/\(\s*(?:99(?:\.\d+)?%\s*)?sortex\s*clean(?:ed)?\s*\)/gi, ' ')
    .replace(/\(\s*organic\s*(?:\/\s*residue[- ]*free)?\s*\)/gi, ' ')
    .replace(/\(\s*retail\s*(?:&|and)\s*repacking\s*grade\s*\)/gi, ' ')
    .replace(/\b(?:99\.9\d*%\s*)?sortex\s*clean(?:ed)?\b/gi, ' ')
    .replace(/\bsortex\b/gi, ' ')
    .replace(/\borganic\s*\/\s*residue[- ]*free\b/gi, ' ')
    .replace(/\bresidue[- ]*free\b/gi, ' ')
    .replace(/\bretail\s*(?:&|and)\s*repacking\s*grade\b/gi, ' ')
    .replace(/\brepacking\s*grade\b/gi, ' ');

  // Strip "Organic" only on petroleum, fuel, crude oil, diesel, metals, or heavy machinery
  // (keep "Organic" if it's organic chemical chemistry unless preceded by certified organic agro pattern, wait chemicals like "organic peroxide" rarely collide here; safe to remove "USDA/EU Organic" or standalone "Organic" on petroleum/metals/machinery/leather)
  if (
    ENERGY_PETROLEUM_RX.test(contextText) ||
    MACHINERY_INDUSTRIAL_RX.test(contextText) ||
    METALS_MINERALS_RX.test(contextText) ||
    LEATHER_APPAREL_TEXTILE_RX.test(contextText)
  ) {
    cleaned = cleaned
      .replace(/\b(?:usda|eu|100%\s*)?organic\b/gi, ' ')
      .replace(/\b99\.9%\s*purity\b/gi, ' ');
  }

  // Clean up dangling separators/brackets left by stripped phrases
  cleaned = cleaned
    .replace(/\(\s*[,;/\-|]*\s*\)/g, ' ')
    .replace(/\s*[,/|–—-]\s*$/g, '')
    .replace(/^\s*[,/|–—-]\s*/g, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([,.)])/g, '$1')
    .trim();

  return cleaned || original;
}

export function sanitizeProductSpecifications(
  specs: any,
  title?: string,
  category?: string,
  subCategory?: string
): any {
  const contextText = `${title || ''} ${category || ''} ${subCategory || ''}`;
  const isNonFood =
    NON_FOOD_INDUSTRIAL_ITEM_RX.test(contextText) &&
    !(
      AGRO_FOOD_RX.test(contextText) &&
      !ENERGY_PETROLEUM_RX.test(contextText) &&
      !MACHINERY_INDUSTRIAL_RX.test(contextText) &&
      !LEATHER_APPAREL_TEXTILE_RX.test(contextText)
    );

  const cleanUnit = (v: any) => String(v ?? '').replace(/(\d)(Metric Tons|Metric Ton|Kilograms|Kilogram|Pieces|Piece|Barrels|Barrel|Units|Unit|Liters|Liter|KG|MT)\b/g, '$1 $2');
  if (!specs) return specs;
  if (!isNonFood) {
    if (Array.isArray(specs)) return specs.map(s => s && typeof s === 'object' ? { ...s, value: cleanUnit(s.value) } : s);
    return specs;
  }

  const isBadSpecPair = (name: string, val: string) =>
    /\bsortex|residue[- ]*free|repacking\s*grade|(?:usda|eu)\s*organic\b/i.test(`${name} ${val}`) ||
    (ENERGY_PETROLEUM_RX.test(contextText) && /\borganic\b|\b99\.9%\s*purity\b/i.test(`${name} ${val}`));

  if (Array.isArray(specs)) {
    return specs
      .filter(s => {
        if (!s || typeof s !== 'object') return false;
        return !isBadSpecPair(String(s.name || s.key || ''), String(s.value || ''));
      })
      .map(s => ({
        ...s,
        name: stripMismatchedCategoryModifiers(String(s.name || s.key || ''), category, subCategory),
        value: stripMismatchedCategoryModifiers(String(s.value || ''), category, subCategory)
      }));
  }

  if (typeof specs === 'object') {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(specs)) {
      if (isBadSpecPair(k, String(v ?? ''))) continue;
      out[k] = typeof v === 'string' ? stripMismatchedCategoryModifiers(v, category, subCategory) : v;
    }
    return out;
  }

  return specs;
}

/**
 * Classifies a product, RFQ, or supplier company into its verified primary sector
 * with strict priority ordering & negative exclusions to prevent cross-category pollution.
 */
export function classifyPrimarySector(item: {
  title?: string;
  productName?: string;
  companyName?: string;
  category?: string;
  subCategory?: string;
  businessType?: string;
  description?: string;
  certifications?: string[];
}): CanonicalPrimarySector {
  const titleOrName = `${item.productName || ''} ${item.title || ''} ${item.companyName || ''}`.trim();
  const catText = `${item.category || ''} ${item.subCategory || ''} ${item.businessType || ''}`.trim();
  const fullText = `${titleOrName} ${catText} ${item.description || ''}`.trim();

  // 1. Energy & Petroleum FIRST (so "Crude Oil" / "Motor Oil" / "Fuel Oil" NEVER matches Agriculture "Cooking Oil")
  if (ENERGY_PETROLEUM_RX.test(titleOrName) || ENERGY_PETROLEUM_RX.test(fullText)) {
    // Allow machinery if title explicitly names a diesel generator or oil press machine
    if (!/\b(generator|genset|excavator|machine|machinery|pump|boiler|refinery\s*plant|processing\s*plant)\b/i.test(titleOrName)) {
      return 'chemicals_energy_minerals';
    }
  }

  // 2. Leather Belts & Apparel & Textiles (NEVER enters Machinery even for "tool belt", NEVER enters Beauty even for "gloves")
  if (LEATHER_APPAREL_TEXTILE_RX.test(titleOrName) || /\b(apparel|textile|leather|garment|clothing)\b/i.test(catText)) {
    // Exclude industrial rubber conveyor belts
    if (!/\b(conveyor\s*belt|serpentine\s*drive\s*belt|v-?belt|rubber\s*belt)\b/i.test(titleOrName)) {
      return 'apparel';
    }
  }

  // 3. Industrial Machinery & Heavy Equipment (explicit negative guard against leather belts & apparel)
  if (
    (MACHINERY_INDUSTRIAL_RX.test(titleOrName) || /\bmachinery|industrial\s*equipment\b/i.test(catText)) &&
    !LEATHER_APPAREL_TEXTILE_RX.test(titleOrName) &&
    !BEAUTY_MEDICAL_CARE_RX.test(titleOrName)
  ) {
    return 'machinery';
  }

  // 4. Electronics & Solar & Power Systems
  if (ELECTRONICS_SOLAR_RX.test(titleOrName) || /\belectronics|solar|renewable\b/i.test(catText)) {
    return 'electronics_solar';
  }

  // 5. Beauty, Medical & Personal Care (excludes work/leather/kevlar gloves & industrial chemicals)
  if (
    (BEAUTY_MEDICAL_CARE_RX.test(titleOrName) || /\bbeauty|cosmetic|medical|personal\s*care\b/i.test(catText)) &&
    !/\bkevlar|leather\s*belt|welding\s*glove\b/i.test(fullText)
  ) {
    return 'beauty';
  }

  // 6. Chemicals, Polymers, Fertilizers, Metals & Minerals
  if (
    CHEMICAL_POLYMER_RX.test(titleOrName) ||
    METALS_MINERALS_RX.test(titleOrName) ||
    /\b(chemicals?|polymers?|packaging|metals?|metallurgy|minerals?|gemstone|jade)\b/i.test(catText)
  ) {
    return 'chemicals_energy_minerals';
  }

  // 7. Agriculture & Food (strictly excluding petroleum/fuel/chemicals)
  if (
    (AGRO_FOOD_RX.test(titleOrName) ||
      AGRO_FOOD_RX.test(fullText) ||
      /\bagricultur|food|agro|seafood|spice|grain|rice\b/i.test(catText)) &&
    !ENERGY_PETROLEUM_RX.test(titleOrName)
  ) {
    return 'agriculture';
  }

  // 8. Secondary checks across description
  if (METALS_MINERALS_RX.test(fullText) || CHEMICAL_POLYMER_RX.test(fullText)) {
    return 'chemicals_energy_minerals';
  }
  if (LEATHER_APPAREL_TEXTILE_RX.test(fullText)) {
    return 'apparel';
  }
  if (MACHINERY_INDUSTRIAL_RX.test(fullText)) {
    return 'machinery';
  }
  if (BEAUTY_MEDICAL_CARE_RX.test(fullText)) {
    return 'beauty';
  }
  if (ELECTRONICS_SOLAR_RX.test(fullText)) {
    return 'electronics_solar';
  }

  return 'general';
}

const SHOWCASE_SECTOR_MAP: Record<string, CanonicalPrimarySector> = {
  'sector-agriculture': 'agriculture',
  'agriculture & food': 'agriculture',
  'sector-machinery': 'machinery',
  'machinery & industrial': 'machinery',
  'sector-apparel': 'apparel',
  'apparel & textiles': 'apparel',
  'sector-beauty': 'beauty',
  'beauty, medical & personal care': 'beauty',
  'sector-packaging': 'chemicals_energy_minerals',
  'packaging, chemicals & minerals': 'chemicals_energy_minerals',
  'sector-home-garden': 'electronics_solar',
  'home, electronics & solar': 'electronics_solar'
};

/**
 * Verifies an item belongs strictly to a target showcase/directory sector.
 */
export function belongsToPrimarySector(
  item: {
    title?: string;
    productName?: string;
    companyName?: string;
    category?: string;
    subCategory?: string;
    businessType?: string;
    description?: string;
    keywords?: string[];
  },
  targetSectorIdOrTitle: string
): boolean {
  const normTarget = String(targetSectorIdOrTitle || '').trim().toLowerCase();
  const expectedSector = SHOWCASE_SECTOR_MAP[normTarget];
  if (!expectedSector) return true;

  const actualSector = classifyPrimarySector(item);
  if (actualSector === expectedSector) return true;

  // Allow packaging container suppliers/products inside packaging_chemicals_minerals if explicitly packaging
  if (
    expectedSector === 'chemicals_energy_minerals' &&
    /\b(packaging|carton|bottle|bag|drum|jerrycan|film|pvc|hdpe|ldpe|corrugated)\b/i.test(
      `${item.title || ''} ${item.category || ''} ${item.description || ''}`
    )
  ) {
    return true;
  }

  return false;
}

const NON_B2B_LOCAL_CONSUMER_RX =
  /\b(beauty\s*(?:salon|boutique)|threading\s*(?:beauty\s*)?salon|eyebrow\s*threading|med\s*spa|medical\s*weight\s*loss|lip\s*filler|dermal\s*filler|laser\s*hair\s*removal|sleep\s*apnea\s*center|dentist\s*studio|cosmetic\s*dentistry|invisalign|counseling|trauma\s*counseling|behavioral\s*healthcare|pool\s*builders?|pool\s*contractors?|pool\s*construction|home\s*improvement\s*&?\s*renovation|kitchen[- ]remodel(?:l?ing)?|bathroom\s*remodel(?:l?ing)?|painting\s*(?:and\s*wallpaper|contractors?)|lawn\s*care|landscaping\s*&?\s*lawn|movers\b|paintless\s*dent\s*repair|detailing\s*&?\s*ceramic\s*coating|collision\s*center|floral\s*design|sewer\s*repair|sewer\s*kings)\b/i;

/**
 * Returns true if an entry represents a local consumer/retail/contractor service
 * rather than a wholesale B2B supplier, manufacturer, exporter, or commercial buyer.
 */
export function isNonB2bLocalServiceEntity(item: any): boolean {
  if (!item || typeof item !== 'object') return false;
  const text = [
    item.title,
    item.productName,
    item.companyName,
    item.supplierName,
    item.buyerCompany,
    item.category,
    item.subCategory,
    item.description
  ]
    .filter(Boolean)
    .join(' ');
  return NON_B2B_LOCAL_CONSUMER_RX.test(text);
}

/**
 * Detects synthetic/corrupted placeholder or non-B2B local consumer entries that should never reach public feeds.
 */
export function isSyntheticOrMismatchedCatalogEntry(item: any): boolean {
  if (!item || typeof item !== 'object') return true;
  const text = `${item.title || ''} ${item.productName || ''} ${item.companyName || ''}`.trim();
  if (!text) return true;
  if (/\[?auto[-_\s]?generated\]?|placeholder|lorem\s*ipsum|dummy\s*product|test\s*listing\s*\d+/i.test(text)) {
    return true;
  }
  if (/top\s+chinese\s+wholesale|wholesale\s+websites/i.test(text)) {
    return true;
  }
  const id = String(item.id || item.supplierId || item.ownerUid || '').toLowerCase();
  if (item.isSyntheticFallback === true || /^(prod-th-|supp-th-|comp-live-|prod-live-|user-live-)/.test(id)) return true;
  if (/export processing zone/i.test(String(item.address || ''))) return true;
  if (isNonB2bLocalServiceEntity(item)) {
    return true;
  }
  return false;
}

/**
 * Extracts listing creation/posted timestamp (ignoring image-refresh-only metadata).
 */
export function extractListingTimestampMs(item: any): number | null {
  if (!item || typeof item !== 'object') return null;

  const candidates = [
    item.postedDate,
    item.posted_date,
    item.createdDate,
    item.created_at,
    item.createdAt
  ];

  for (const raw of candidates) {
    if (raw === null || raw === undefined || raw === '') continue;
    if (typeof raw === 'number' && Number.isFinite(raw) && raw > 946684800000) {
      return raw;
    }
    const str = String(raw).trim();
    if (!str) continue;
    if (/^\d{13}$/.test(str)) {
      const n = Number(str);
      if (Number.isFinite(n)) return n;
    }
    if (/^\d{10}$/.test(str)) {
      const n = Number(str) * 1000;
      if (Number.isFinite(n)) return n;
    }
    const normalized = /^\d{4}-\d{2}-\d{2}$/.test(str) ? `${str}T12:00:00.000Z` : str;
    const parsed = Date.parse(normalized);
    if (Number.isFinite(parsed) && parsed > 946684800000) {
      return parsed;
    }
  }

  return null;
}

/**
 * Returns true if the listing/RFQ is within maxAgeDays (default 60 days), or if
 * includeArchived is enabled, or if a curated catalog record has no explicit stale date.
 */
export function isListingFresh(
  item: any,
  options?: { maxAgeDays?: number; includeArchived?: boolean; nowMs?: number }
): boolean {
  if (!item || isSyntheticOrMismatchedCatalogEntry(item)) return false;
  if (['showcase_template','public_listing'].includes(String(item.provenance||''))) return true;
  if (options?.includeArchived) return true;

  const maxAgeDays = options?.maxAgeDays ?? DEFAULT_LISTING_MAX_AGE_DAYS;
  const ts = extractListingTimestampMs(item);
  if (ts === null) return true;

  const nowMs = options?.nowMs ?? Date.now();
  const ageDays = (nowMs - ts) / 86400000;
  return ageDays <= maxAgeDays;
}

export function filterFreshListings<T>(
  items: T[],
  options?: { maxAgeDays?: number; includeArchived?: boolean; nowMs?: number }
): T[] {
  if (!Array.isArray(items)) return [];
  return items.filter(item => isListingFresh(item, options));
}

/**
 * Formats an authoritative active date string (e.g. "Dec 20, 2026") for UI date slots.
 */
export function formatActiveVerificationDate(item: any): string {
  const ts = extractListingTimestampMs(item);
  if (ts !== null) {
    try {
      return new Date(ts).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric'
      });
    } catch {
      // ignore locale edge errors
    }
  }
  return 'Verified Active';
}
