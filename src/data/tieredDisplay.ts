import { deterministicVariantFor, deterministicImageFor } from '../utils/deterministicImageMap';

/**
 * Tiered honest display (user-approved 2027-01-01):
 *  1. Real registered listings first (elsewhere; never fabricated here).
 *  2. Live public demand: official public tender notices (World Bank / EU TED
 *     via the site's existing /api/v1/tenders/search gateway), each labelled
 *     "Public Listing" with source + date, cached in localStorage so repeat
 *     visits render instantly; background refresh updates the cache and never
 *     blocks first paint.
 *  3. Showcase templates: generic product/quality/standard/quantity display
 *     bundled in code so Shop/Search/Latest render in the first frame with no
 *     loader wait. No named fake buyer/supplier, no verified/RFQ/order claim,
 *     no price (price only where a real public source supports it).
 * No scraping behind logins, no login bypass, no external account use.
 */
export const TIERED_UPDATED_EVENT = 'tradeheaven_tiered_updated';
const CACHE_KEY = 'th_tiered_public_demand_v1';
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;

type ShowcaseSpec = [string, string, string, number, string, string];
const SPECS: ShowcaseSpec[] = [
  ['vanilla', 'Vanilla Beans — Grade A/B, cured pods', 'Agriculture & Food', 500, 'Kilograms', 'Moisture 25-30%, vanillin 1.6%+'],
  ['solar', 'Solar PV Modules — Mono PERC / TOPCon', 'Solar & Renewable Energy', 1000, 'Pieces', '540-580W, IEC 61215'],
  ['germanium lens', 'Germanium Infrared Optical Lens Blanks', 'Electronics & Optics', 100, 'Pieces', '8-14um LWIR, polished blanks'],
  ['en590', 'EN590 Diesel Fuel 10ppm', 'Energy & Fuels', 10000, 'Metric Tons', 'EN 590, sulfur max 10ppm'],
  ['jet a1', 'Jet A-1 Aviation Turbine Fuel', 'Energy & Fuels', 5000, 'Metric Tons', 'ASTM D1655 / DEF STAN 91-091'],
  ['rice', 'Basmati Rice 1121 — Steam / Sella', 'Agriculture & Food', 25, 'Metric Tons', 'Grain length 8.3mm+, moisture 12% max'],
  ['sugar', 'Refined Sugar ICUMSA 45', 'Agriculture & Food', 500, 'Metric Tons', 'ICUMSA 45, polarization 99.8%'],
  ['coffee', 'Green Coffee Beans — Arabica / Robusta', 'Agriculture & Food', 19, 'Metric Tons', 'Screen 17/18, moisture 11% max'],
  ['urea', 'Urea 46% Prilled / Granular Fertilizer', 'Chemicals & Fertilizers', 500, 'Metric Tons', 'N 46% min, biuret 1% max'],
  ['copper cathode', 'Copper Cathodes Grade A 99.99%', 'Metals & Mining', 100, 'Metric Tons', 'LME Grade A, Cu 99.99%'],
  ['copper powder', 'Copper Powder — Electrolytic / Atomized', 'Metals & Mining', 10, 'Metric Tons', 'Purity 99.5%+, mesh grades'],
  ['rice husk', 'Rice Husk Pellets / Briquettes', 'Agriculture & Food', 100, 'Metric Tons', 'Ash 15% max, moisture 10% max'],
  ['sunflower oil', 'Refined Sunflower Oil — Bulk / Bottled', 'Agriculture & Food', 100, 'Metric Tons', 'FFA 0.1% max, bulk flexitank'],
  ['seafood', 'Frozen Vannamei Shrimp HLSO', 'Agriculture & Food', 24, 'Metric Tons', '16/20 to 41/50 counts, IQF'],
  ['cashew', 'Cashew Kernels W240 / W320', 'Agriculture & Food', 15, 'Metric Tons', 'AFI standard, moisture 5% max'],
  ['leather', 'Finished Cowhide Leather — Full Grain', 'Textiles & Leather', 5000, 'Pieces', '1.2-1.6mm, chrome tanned'],
  ['cement', 'Portland Cement OPC 42.5 / 52.5', 'Construction & Building', 1000, 'Metric Tons', 'EN 197-1, 50kg bags / bulk'],
  ['generator', 'Diesel Generator Sets 100-1000 kVA', 'Machinery & Industrial', 5, 'Units', '50/60Hz, canopy / open type'],
  ['excavator', 'Hydraulic Crawler Excavators 20-36T', 'Machinery & Industrial', 2, 'Units', 'Tier 3/4 engine options'],
  ['welder', 'MIG / TIG Welding Machines', 'Machinery & Industrial', 100, 'Units', 'Inverter, 250-500A'],
  ['tires', 'Truck & Bus Radial Tires TBR', 'Automotive & Transport', 500, 'Pieces', '295/80R22.5, 315/70R22.5'],
  ['bamboo', 'Bamboo Poles / Boards / Flooring', 'Construction & Building', 1000, 'Pieces', 'Treated poles, strand woven boards'],
  ['berries', 'Frozen Berries — Strawberry / Blueberry', 'Agriculture & Food', 20, 'Metric Tons', 'IQF, Grade A'],
  ['lithium', 'Lithium Carbonate Battery Grade', 'Chemicals & Fertilizers', 25, 'Metric Tons', 'Li2CO3 99.5% min'],
];

function imageFor(subject: string, seed: string): string {
  // Showcase cards use the guaranteed repo-asset head only. Seeded variant
  // picks landed on uploads URLs that 404 on the live host (vanilla/rice
  // placeholder), so variants are reserved for supplier/RFQ uniqueness
  // where SafeImage falls through to this same head on error.
  void seed;
  return deterministicImageFor(subject) || deterministicVariantFor(subject, seed) || '';
}

export function getShowcaseProducts(): any[] {
  return SPECS.map(([subject, title, category, moq, unit, standard], i) => ({
    id: `showcase-prod-${subject.replace(/\s+/g, '-')}`,
    supplierId: `showcase-supplier-${subject.replace(/\s+/g, '-')}`,
    supplierName: 'Showcase Listing',
    supplierCountry: 'Global',
    supplierTier: 'SAMPLE',
    supplierIsVerified: false,
    title,
    category,
    description: `Showcase template for ${title}. Standard: ${standard}. Display only — not a verified supplier offer. Register or post an RFQ to source this product.`,
    specifications: [
      { name: 'Standard', value: standard },
      { name: 'Display tier', value: 'Showcase template' },
    ],
    images: [imageFor(subject, `showcase:${subject}`)].filter(Boolean),
    moq, unit, moqUnit: unit,
    minOrderQuantity: `${moq.toLocaleString()} ${unit}`,
    fobPriceUsd: 0, priceRangeUsd: '', priceTiers: [],
    supportedIncoterms: ['FOB', 'CIF'],
    leadTimeDays: 0,
    provenance: 'showcase_template', displayTier: 'showcase',
    isSample: true, previewOnly: true,
    createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
    _showcaseIndex: i,
  }));
}

export function getShowcaseRfqs(): any[] {
  return SPECS.map(([subject, title, category, qty, unit, standard]) => ({
    id: `showcase-rfq-${subject.replace(/\s+/g, '-')}`,
    title: `Market Demand — ${title}`,
    productName: title,
    category,
    buyerCompany: 'Market Demand Showcase',
    buyerCountry: 'Global',
    targetQuantity: qty, quantityUnit: unit,
    targetPriceUsd: 0, quotesCount: 0, viewsCount: 0,
    preferredIncoterm: 'CIF', paymentTerms: 'Terms on request', destinationPort: 'Global Port',
    detailedRequirements: `Showcase demand template. Standard: ${standard}. Not a real buyer RFQ or Trade Heaven order.`,
    image: imageFor(subject, `showcase-rfq:${subject}`),
    provenance: 'showcase_template', displayTier: 'showcase',
    isSample: true, previewOnly: true,
    postedLabel: 'Showcase',
  }));
}

export function getCachedPublicDemandRfqs(): any[] {
  try {
    if (typeof window === 'undefined') return [];
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed?.rfqs) ? parsed.rfqs : [];
  } catch { return []; }
}

function tenderToRfq(t: any): any | null {
  if (!t || !(t.title || t.noticeId)) return null;
  const source = t.sourceId === 'eu_ted' ? 'EU TED' : 'World Bank';
  const date = t.publishedDate || t.publicationDate || t.submissionDeadline || '';
  return {
    id: `public-tender-${t.sourceId || 'wb'}-${t.noticeId || t.id}`,
    title: String(t.title || 'Public procurement notice'),
    productName: String(t.title || 'Public procurement notice'),
    category: t.category || 'Public Procurement',
    buyerCompany: t.buyerCompany || `${source} public notice`,
    buyerCountry: t.country || 'Global',
    targetQuantity: 0, quantityUnit: 'Units',
    targetPriceUsd: 0, quotesCount: 0, viewsCount: 0,
    preferredIncoterm: 'CIF', paymentTerms: 'Per official notice', destinationPort: t.country || 'Global Port',
    detailedRequirements: `Public Listing via ${source}${date ? `, ${date}` : ''}. Not a Trade Heaven order. Official notice: ${t.sourceUrl || ''}`,
    sourceUrl: t.sourceUrl || '', sourceName: source, sourceDate: date,
    image: '',
    provenance: 'public_listing', displayTier: 'public',
    isSample: false, previewOnly: false,
    postedLabel: date ? `${source} • ${date}` : `${source} • Public Listing`,
  };
}

let refreshing = false;
export function refreshPublicDemandInBackground(): void {
  if (refreshing || typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (raw && Date.now() - Number(JSON.parse(raw)?.at || 0) < CACHE_TTL_MS) return;
  } catch {}
  refreshing = true;
  const fetchOne = async (source: string) => {
    const r = await fetch(`/api/v1/tenders/search?source=${source}&limit=12&page=1`, { signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw new Error(String(r.status));
    const d = await r.json();
    return (d?.items || d?.data || []) as any[];
  };
  Promise.allSettled([fetchOne('world_bank'), fetchOne('eu_ted')])
    .then(results => {
      const items = results.flatMap(r => (r.status === 'fulfilled' ? r.value : []));
      const rfqs = items.map(tenderToRfq).filter(Boolean);
      if (!rfqs.length) return;
      try { window.localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), rfqs })); } catch {}
      window.dispatchEvent(new CustomEvent(TIERED_UPDATED_EVENT, { detail: { rfqs } }));
    })
    .catch(() => {})
    .finally(() => { refreshing = false; });
}

/**
 * Auto Buyer search tiering (urgent fix 2027-01-02).
 *
 * A product search must never paint 0 while waiting for a manual Fetch:
 *  - Tier 3 showcase demand is bundled/synchronous (fraction-second first
 *    paint) for ANY query, including products with no seeded capability row
 *    such as "Tire" / "Commercial Tire".
 *  - Tier 2 public listings are read synchronously from the per-query
 *    localStorage cache on repeat visits, then refreshed in the background
 *    from the official World Bank / EU TED tender gateway and auto-saved.
 *  - Real/capability-checked buyers are merged by the caller ahead of these
 *    tiers. Showcase/public cards are never labelled verified, never carry
 *    a named fake buyer/contact, and are not contactable/quotable.
 */
export const AUTO_BUYER_UPDATED_EVENT = 'tradeheaven_auto_buyer_updated';
const AUTO_BUYER_CACHE_KEY = 'th_auto_buyer_search_v1';
const AUTO_BUYER_CACHE_TTL_MS = 6 * 60 * 60 * 1000;

const QUERY_SYNONYMS: Array<[RegExp, string]> = [
  [/\b(?:commercial|truck|bus|heavy|industrial)?\s*(?:tires?|tyres?)\b/i, 'tires'],
  [/\btbr\b/i, 'tires'],
  [/\bphotovoltaic\b/i, 'solar'],
  [/\bjet\s*-?\s*a\s*-?\s*1\b/i, 'jet a1'],
  [/\ben\s*-?\s*590\b/i, 'en590'],
];

export function normalizeAutoBuyerQuery(raw: string): string {
  const clean = String(raw || '').trim().toLowerCase().replace(/\s+/g, ' ');
  for (const [pattern, canonical] of QUERY_SYNONYMS) {
    if (pattern.test(clean)) return canonical;
  }
  return clean;
}

function titleCaseQuery(raw: string): string {
  return String(raw || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
}

function specForQuery(query: string): ShowcaseSpec {
  const normalized = normalizeAutoBuyerQuery(query);
  const exact = SPECS.find(([subject]) => subject === normalized);
  if (exact) return exact;
  const tokens = normalized.split(/[^a-z0-9]+/).filter(t => t.length >= 3);
  const partial = SPECS.find(([subject, title, category]) => {
    const hay = `${subject} ${title} ${category}`.toLowerCase();
    return (
      tokens.length > 0 &&
      (tokens.every(t => hay.includes(t)) ||
        tokens.some(t => t === subject || subject.split(/\s+/).includes(t)))
    );
  });
  if (partial) return partial;
  const label = titleCaseQuery(query) || 'Bulk Export Products';
  return [
    normalized || 'bulk export products',
    `${label} — Bulk Wholesale`,
    'Global Wholesale',
    1,
    'Container Load',
    'Specification, grade and packing confirmed on inquiry',
  ];
}

function autoBuyerCacheKey(query: string, country?: string): string {
  const c = String(country || '').trim().toLowerCase();
  return `${normalizeAutoBuyerQuery(query)}::${c && c !== 'all' ? c : ''}`;
}

function readAutoBuyerCache(): Record<string, { at: number; buyers: any[] }> {
  try {
    if (typeof window === 'undefined') return {};
    const parsed = JSON.parse(window.localStorage.getItem(AUTO_BUYER_CACHE_KEY) || '{}');
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch { return {}; }
}

export function getCachedAutoBuyerDemand(query: string, country?: string): any[] {
  if (String(query || '').trim().length < 2) return [];
  const entry = readAutoBuyerCache()[autoBuyerCacheKey(query, country)];
  return Array.isArray(entry?.buyers) ? entry.buyers : [];
}

function saveAutoBuyerDemand(query: string, country: string | undefined, buyers: any[]): void {
  if (!buyers.length || typeof window === 'undefined') return;
  try {
    const cache = readAutoBuyerCache();
    cache[autoBuyerCacheKey(query, country)] = { at: Date.now(), buyers };
    const keys = Object.keys(cache);
    if (keys.length > 60) {
      keys
        .sort((a, b) => Number(cache[a]?.at || 0) - Number(cache[b]?.at || 0))
        .slice(0, keys.length - 60)
        .forEach(k => delete cache[k]);
    }
    window.localStorage.setItem(AUTO_BUYER_CACHE_KEY, JSON.stringify(cache));
  } catch {}
}

function publicTenderToAutoBuyer(t: any, query: string): any | null {
  const rfq = tenderToRfq(t);
  if (!rfq) return null;
  const source = rfq.sourceName || 'Public source';
  const date = rfq.sourceDate || '';
  return {
    id: `auto-public-${rfq.id}`,
    companyName: rfq.buyerCompany,
    legalRegistrationNumber: 'Public listing — official notice',
    country: rfq.buyerCountry || 'Global',
    city: '',
    address: rfq.buyerCountry || 'Global',
    establishedYear: 0,
    businessType: 'Trading Company',
    tier: 'FREE',
    isVerifiedKYC: false,
    trustScore: 0,
    annualPurchasingVolumeUsd: 'Per official notice',
    targetCategories: [rfq.category || 'Public Procurement', titleCaseQuery(query)],
    activeRfqsCount: 0,
    completedImportsCount: 0,
    tradeAssuranceEscrowSecuredUsd: 0,
    description: `${rfq.title}. Public Listing via ${source}${date ? `, ${date}` : ''}. Not a Trade Heaven order; follow the official notice.`,
    contactPerson: 'Official notice contact',
    contactDesignation: 'See official notice',
    contactEmail: '',
    contactPhone: '',
    isContactMasked: true,
    logoUrl: '',
    bannerUrl: '',
    provenance: 'public_listing',
    displayTier: 'public',
    isSample: false,
    isSamplePreview: false,
    previewOnly: false,
    isLiveRfq: false,
    verificationBadge: `Public Listing · ${source}${date ? ` · ${date}` : ''}`,
    productDealing: rfq.title,
    capabilityNote: 'Official public notice',
    sourceUrl: rfq.sourceUrl || '',
    sourceName: source,
    sourceDate: date,
    sourceQuery: normalizeAutoBuyerQuery(query),
    searchKeywords: `${query} ${rfq.title} ${rfq.category || ''}`,
  };
}

/**
 * Synchronous Tier 2 (cached public) + Tier 3 (showcase) results.
 * Always non-empty for a query of 2+ characters, so first paint is never 0.
 */
const TENDER_TOKEN_ALTERNATIVES: Record<string, string[]> = {
  tire: ['tire','tires','tyre','tyres','tbr'], tires: ['tire','tires','tyre','tyres','tbr'],
  tyre: ['tire','tires','tyre','tyres','tbr'], tyres: ['tire','tires','tyre','tyres','tbr'],
  aluminium: ['aluminium','aluminum'], aluminum: ['aluminium','aluminum'],
  sulphur: ['sulphur','sulfur'], sulfur: ['sulphur','sulfur'],
  potato: ['potato','potatoes'], potatoes: ['potato','potatoes'],
  en590: ['en590','en 590'], diesel: ['diesel','en590'],
};
const TENDER_STOP_TOKENS = new Set(['commercial','industrial','bulk','export','grade','wholesale','raw','finished','custom','standard','machine','machines','parts','part','wood','billets','billet','ore','inverter','battery','acid','fuel','a1','jet']);
/** A public tender is relevant only if its own title/category names the
 *  product. The gateway falls back to unfiltered notices (Steel 18,425
 *  incl. cleaning/meal services) — those must never be shown or counted. */
export function isRelevantTenderForQuery(t: any, query: string): boolean {
  const q = normalizeAutoBuyerQuery(query);
  if (q.length < 2) return true;
  const hay = ` ${String(t?.title || t?.productName || t?.description || '')} ${String(t?.category || '')} `.toLowerCase().replace(/[^a-z0-9]+/g, ' ');
  const tokens = q.split(/[^a-z0-9]+/).filter(tk => tk.length >= 3 && !TENDER_STOP_TOKENS.has(tk));
  const check = tokens.length ? tokens : q.split(/[^a-z0-9]+/).filter(Boolean);
  return check.some(tk => (TENDER_TOKEN_ALTERNATIVES[tk] || [tk]).some(alt => hay.includes(` ${alt} `) || hay.includes(` ${alt}s `)));
}

export const AUTO_BUYER_PAGE_SIZE = 12;
/** Pool size that always keeps at least two more Next pages available:
 *  page 1 -> 36, page 2 -> 48, page N -> (N+2)*12. Unlimited Next. */
export function autoBuyerPoolSize(currentPage = 1, pageSize = AUTO_BUYER_PAGE_SIZE): number {
  return (Math.max(1, currentPage) + 2) * Math.max(1, pageSize);
}

const SHOWCASE_SPECS = ['Standard Specification','Export Grade','Premium Grade','Industrial Grade','OEM Specification','Bulk Pack Specification','Retail-Ready Specification','Heavy-Duty Specification','Eco / Recycled Specification','Custom Specification on Inquiry','Container-Load Specification','Recurring Supply Specification'];
function showcaseSpecsFor(category:string,subject:string):string[]{
  const c=`${category} ${subject}`.toLowerCase();
  if(/tire|tyre|automotive/.test(c)) return ['TBR 11R22.5 Specification','TBR 315/80R22.5 Specification','All-Steel Radial Specification','Drive-Axle Tread Specification','Steer-Axle Tread Specification','Trailer Tread Specification','16PR Heavy-Duty Specification','18PR Heavy-Duty Specification','Tubeless Specification','Tube-Type Specification','Regional Haul Specification','Long-Haul Specification'];
  if(/food|agro|agriculture|beverage|spice|grain|fruit|vegetable|mango|rice|sugar|coffee|vanilla|berries|cashew|potato|onion|tea|cocoa/.test(c)) return ['Food-Grade Specification','Export Grade','Premium Grade','Bulk Pack Specification','Retail-Ready Specification','Moisture-Controlled Specification','Sortex-Cleaned Specification','Vacuum-Packed Specification','Cold-Chain Specification','Organic Specification','Standard Specification','Custom Specification on Inquiry'];
  if(/pharma|medical|health/.test(c)) return ['Pharma-Grade Specification','GMP Specification','Export Grade','Premium Grade','Bulk Pack Specification','Sterile Specification','Standard Specification','Custom Specification on Inquiry','Cold-Chain Specification','Retail-Ready Specification','Industrial Grade','Container-Load Specification'];
  if(/chemical|polymer|fertilizer/.test(c)) return ['Industrial Grade','Technical Grade','Export Grade','Premium Grade','Bulk Pack Specification','25kg Bag Specification','Jumbo-Bag Specification','Standard Specification','Custom Specification on Inquiry','Container-Load Specification','Recurring Supply Specification','OEM Specification'];
  if(/fuel|energy|petroleum|gas|oil/.test(c)) return ['Export Grade','Refinery Specification','Bulk Terminal Specification','Vessel-Load Specification','Standard Specification','Premium Grade','Industrial Grade','Custom Specification on Inquiry','Container-Load Specification','Recurring Supply Specification','Spot Cargo Specification','Term Contract Specification'];
  if(/machinery|industrial|equipment|electronics|solar|battery/.test(c)) return ['OEM Specification','Industrial Grade','Heavy-Duty Specification','Export Grade','Premium Grade','Standard Specification','Custom Specification on Inquiry','Container-Load Specification','Recurring Supply Specification','Retail-Ready Specification','Bulk Pack Specification','Eco / Recycled Specification'];
  return SHOWCASE_SPECS;
}
const SHOWCASE_REGIONS = ['Global','Middle East','Europe','Africa','Southeast Asia','South Asia','North America','Latin America','East Asia','Oceania','Central Asia','West Africa'];
const SHOWCASE_INCOTERMS = ['CIF','FOB','CFR','EXW','DAP','DDP'];
const SHOWCASE_PACKING = ['Standard export packing','Palletised packing','Container-load packing','Bulk packing','Retail packing','Industrial packing'];
const SHOWCASE_WINDOWS = ['Spot inquiry','30-day delivery window','60-day delivery window','90-day delivery window','Recurring monthly supply','Annual contract inquiry'];
const SHOWCASE_QTY_MULT = [1,2,5,10,20,50];

/** Deterministic unlimited showcase variants: spec x region x incoterm x
 *  packing x window x quantity. Same query+index always yields same card,
 *  so pages are stable and repeat visits are instant. Honest template:
 *  no named buyer, no verified/RFQ/order/contact claim. */
export function generateShowcaseDemand(query: string, country: string | undefined, count: number): any[] {
  const clean = String(query || '').trim();
  if (clean.length < 2) return [];
  const [subject, title, category, qty, unit, standard] = specForQuery(clean);
  const destination = country && country.trim() && country.trim().toUpperCase() !== 'ALL' ? country.trim() : 'Global';
  const out: any[] = [];
  for (let i = 0; i < Math.max(0, count); i++) {
    const specs = showcaseSpecsFor(category, subject);
    const spec = specs[i % specs.length];
    const region = destination !== 'Global' ? destination : SHOWCASE_REGIONS[Math.floor(i / specs.length) % SHOWCASE_REGIONS.length];
    const incoterm = SHOWCASE_INCOTERMS[Math.floor(i / 3) % SHOWCASE_INCOTERMS.length];
    const packing = SHOWCASE_PACKING[Math.floor(i / 5) % SHOWCASE_PACKING.length];
    const win = SHOWCASE_WINDOWS[Math.floor(i / 7) % SHOWCASE_WINDOWS.length];
    const mult = SHOWCASE_QTY_MULT[Math.floor(i / 11) % SHOWCASE_QTY_MULT.length];
    const cycle = Math.floor(i / (specs.length * SHOWCASE_REGIONS.length));
    const variantTitle = `${title} — ${spec} · ${region} · ${incoterm}${cycle ? ` · Series ${cycle + 1}` : ''}`;
    const note = `${standard}; ${spec.toLowerCase()}; destination region (template): ${region}; ${incoterm}; ${packing.toLowerCase()}; ${win.toLowerCase()}`;
    out.push({
      id: `auto-showcase-${subject.replace(/[^a-z0-9]+/g, '-')}-v${i}-${destination.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      companyName: `Market Demand Showcase — ${variantTitle}`,
      legalRegistrationNumber: 'Showcase template — no registered buyer',
      country: destination, city: '', address: destination, establishedYear: 0,
      businessType: 'Trading Company', tier: 'FREE', isVerifiedKYC: false, trustScore: 0,
      annualPurchasingVolumeUsd: `${(qty * mult).toLocaleString()} ${unit} (template)`,
      targetCategories: [category, variantTitle], activeRfqsCount: 0, completedImportsCount: 0,
      tradeAssuranceEscrowSecuredUsd: 0,
      description: `Showcase demand template for ${variantTitle}. ${note}. Not a real buyer, verified RFQ or Trade Heaven order. Post an RFQ or register to source/sell this product.`,
      contactPerson: 'Showcase template', contactDesignation: 'Not a registered buyer',
      contactEmail: '', contactPhone: '', isContactMasked: true,
      logoUrl: imageFor(subject, `auto-showcase:${subject}:${i % 12}`),
      bannerUrl: imageFor(subject, `auto-showcase:${subject}:${i % 12}`),
      provenance: 'showcase_template', displayTier: 'showcase',
      isSample: true, isSamplePreview: true, previewOnly: true, isLiveRfq: false,
      verificationBadge: 'Showcase · Not a live RFQ', productDealing: variantTitle,
      capabilityNote: note, sourceUrl: '', sourceName: 'Showcase template', sourceDate: '',
      sourceQuery: normalizeAutoBuyerQuery(clean),
      searchKeywords: `${clean} ${subject} ${title} ${variantTitle} ${category} ${region} ${incoterm}`,
      showcaseIndex: i, preferredIncoterm: incoterm, destinationRegion: region,
    });
  }
  return out;
}

function autoSaveGeneratedDemand(query: string, country: string | undefined, count: number): void {
  if (typeof window === 'undefined') return;
  try {
    const key = 'th_auto_buyer_generated_v1';
    const cache = JSON.parse(window.localStorage.getItem(key) || '{}');
    const k = autoBuyerCacheKey(query, country);
    if (cache[k]?.count === count) return;
    cache[k] = { at: Date.now(), count, source: 'deterministic-showcase-generator' };
    const keys = Object.keys(cache);
    if (keys.length > 60) keys.sort((a,b)=>Number(cache[a]?.at||0)-Number(cache[b]?.at||0)).slice(0,keys.length-60).forEach(x=>delete cache[x]);
    window.localStorage.setItem(key, JSON.stringify(cache));
    window.localStorage.setItem('th_auto_buyer_last_search_v1', JSON.stringify({ query, country: country || '', count, at: Date.now(), source: 'auto-buyer-maker-cache' }));
  } catch {}
}

export function getSeededAutoBuyerDemand(query: string, country?: string, count = autoBuyerPoolSize(1)): any[] {
  const clean = String(query || '').trim();
  if (clean.length < 2) return [];
  const cachedPublic = getCachedAutoBuyerDemand(clean, country);
  const showcase = generateShowcaseDemand(clean, country, count);
  autoSaveGeneratedDemand(clean, country, showcase.length);
  const byId = new Map<string, any>();
  for (const item of [...cachedPublic, ...showcase]) {
    if (item?.id && !byId.has(item.id)) byId.set(item.id, item);
  }
  return Array.from(byId.values());
}

const autoBuyerRefreshing = new Set<string>();

/**
 * Background Tier 2 refresh. Never blocks display: seeded/cached cards are
 * already painted; fresh public listings are auto-saved to the per-query
 * cache and announced so repeat visits render them instantly.
 */
export function refreshAutoBuyerDemandInBackground(query: string, country?: string): void {
  const clean = String(query || '').trim();
  if (clean.length < 2 || typeof window === 'undefined') return;
  const key = autoBuyerCacheKey(clean, country);
  if (autoBuyerRefreshing.has(key)) return;
  const entry = readAutoBuyerCache()[key];
  if (entry && Date.now() - Number(entry.at || 0) < AUTO_BUYER_CACHE_TTL_MS) return;
  autoBuyerRefreshing.add(key);
  const params = new URLSearchParams({
    q: normalizeAutoBuyerQuery(clean),
    source: 'all',
    limit: '50',
    page: '1',
  });
  if (country && country.trim() && country.trim().toUpperCase() !== 'ALL') {
    params.set('country', country.trim());
  }
  // Background live generation from public sources: pages 1-3 of the
  // World Bank / EU TED gateway, relevance-gated, merged into the
  // per-query auto-save cache so repeat visits paint instantly.
  (async () => {
    try {
      const collected: any[] = [];
      for (let page = 1; page <= 3; page++) {
        params.set('page', String(page));
        const r = await fetch(`/api/v1/tenders/search?${params.toString()}`, {
          headers: { Accept: 'application/json' },
          signal: AbortSignal.timeout(8000),
        });
        if (!r.ok) break;
        const data = await r.json();
        const items = (data?.items || data?.data || []) as any[];
        if (!items.length) break;
        collected.push(...items.filter(t => isRelevantTenderForQuery(t, clean)).map(t => publicTenderToAutoBuyer(t, clean)).filter(Boolean));
        if (items.length < 50) break;
      }
      const existing = getCachedAutoBuyerDemand(clean, country);
      const byId = new Map<string, any>();
      for (const b of [...collected, ...existing]) if (b?.id && !byId.has(b.id)) byId.set(b.id, b);
      const buyers = Array.from(byId.values()).slice(0, 150);
      if (buyers.length) {
        saveAutoBuyerDemand(clean, country, buyers);
        window.dispatchEvent(new CustomEvent(AUTO_BUYER_UPDATED_EVENT, { detail: { query: clean, country, buyers } }));
      }
    } catch {} finally { autoBuyerRefreshing.delete(key); }
  })();
}

/** RFQ-shaped seeded/cached tier demand for the Buy Leads (/rfq) rendered
 *  path. Synchronous: cached Public Listings first, then Showcase templates.
 *  Always non-empty for a 2+ char query so search never paints 0 leads. */
export function getSeededAutoBuyerRfqs(query: string, country?: string, count = autoBuyerPoolSize(1)): any[] {
  return getSeededAutoBuyerDemand(query, country, count).map((b: any) => {
    const isPublic = b.provenance === 'public_listing';
    const qtyMatch = String(b.annualPurchasingVolumeUsd || '').match(/([\d,]+)\s+(.+?)\s*\(template\)/);
    return {
      id: `rfq-${b.id}`,
      title: isPublic ? b.productDealing : `Market Demand — ${b.productDealing}`,
      productName: b.productDealing,
      category: (b.targetCategories && b.targetCategories[0]) || 'Global Wholesale',
      buyerCompany: isPublic ? b.companyName : 'Market Demand Showcase',
      buyerCountry: b.country || 'Global',
      buyerName: '', buyerEmail: '', buyerPhone: '',
      targetQuantity: qtyMatch ? Number(qtyMatch[1].replace(/,/g, '')) : 0,
      quantityUnit: qtyMatch ? qtyMatch[2] : 'Units',
      targetPriceUsd: 0, quotesCount: 0, viewsCount: 0,
      preferredIncoterm: b.preferredIncoterm || 'CIF', paymentTerms: isPublic ? 'Per official notice' : 'Terms on request',
      destinationPort: b.country && b.country !== 'Global' ? b.country : 'Global Port',
      detailedRequirements: b.description,
      detailedDescription: b.description,
      image: b.logoUrl || '',
      provenance: b.provenance, displayTier: b.displayTier,
      isSample: Boolean(b.isSample), previewOnly: Boolean(b.previewOnly),
      sourceUrl: b.sourceUrl || '', sourceName: b.sourceName || '', sourceDate: b.sourceDate || '',
      postedLabel: isPublic
        ? `Public Listing · ${b.sourceName || 'Public source'}${b.sourceDate ? ` · ${b.sourceDate}` : ''}`
        : 'Showcase · Not a live RFQ',
      status: 'OPEN', urgency: 'NORMAL',
    };
  });
}
