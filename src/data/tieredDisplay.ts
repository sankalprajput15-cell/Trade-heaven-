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
