export interface CommoditySpecRow {
  parameter: string;
  value: string;
  method?: string;
}

export interface CommodityFaq {
  question: string;
  answer: string;
}

export interface CommodityHubDef {
  slug: string;
  path: string;
  shortLabel: string;
  title: string;
  h1: string;
  metaDescription: string;
  hsCode: string;
  directSummary: string;
  matchKeywords: string[];
  specs: CommoditySpecRow[];
  fobVsCif: Array<{ aspect: string; fob: string; cif: string }>;
  faqs: CommodityFaq[];
  categoryHint: string;
}

export const COMBINED_EN590_HUB_PATH = '/en590-diesel-10ppm-jet-fuel-a1-icumsa-45-sugar';

export const STANDALONE_COMMODITY_HUBS: CommodityHubDef[] = [
  {
    slug: 'en590-diesel-10ppm',
    path: '/commodities/en590-diesel-10ppm',
    shortLabel: 'EN590 10ppm Diesel',
    title: 'EN590 10ppm Diesel (ULSD) Suppliers — FOB & CIF Specs | Trade Heaven',
    h1: 'EN590 10ppm Diesel (ULSD) — Verified Wholesale Suppliers & Specs',
    metaDescription:
      'Source EN590 10ppm ultra-low sulfur diesel (HS 2710.19) with verified FOB/CIF specs, EN ISO 20884 sulfur limits, SGS inspection protocols, and live buyer RFQs on Trade Heaven.',
    hsCode: '2710.19',
    directSummary:
      'EN590 10ppm Diesel (Ultra-Low Sulfur Diesel, HS Code 2710.19) is the European automotive gasoil benchmark capped at 10 mg/kg sulfur. Institutional buyers procure EN590 on Trade Heaven under FOB (Rotterdam, Houston, Fujairah) or CIF/CFR major discharge port terms using independent SGS or Intertek quality and quantity inspection and bankable documentary instruments.',
    matchKeywords: ['en590', 'en 590', '10ppm', 'ulsd', 'diesel', 'gasoil', 'automotive diesel'],
    categoryHint: 'Energy & Petroleum',
    specs: [
      { parameter: 'HS Code', value: '2710.19', method: 'Harmonized System' },
      { parameter: 'Sulfur Content', value: 'Max 10 ppm (10 mg/kg)', method: 'EN ISO 20884' },
      { parameter: 'Cetane Number', value: 'Min 51.0', method: 'EN ISO 5165' },
      { parameter: 'Density @ 15°C', value: '820 – 845 kg/m³', method: 'EN ISO 3675 / 12185' },
      { parameter: 'Kinematic Viscosity @ 40°C', value: '2.0 – 4.5 mm²/s', method: 'EN ISO 3104' },
      { parameter: 'Flash Point', value: 'Min 55°C', method: 'EN ISO 2719' },
      { parameter: 'Delivery Terms', value: 'FOB / CIF / CFR / TTT / TTO', method: 'Incoterms 2020' },
    ],
    fobVsCif: [
      { aspect: 'Delivery Point', fob: 'Seller loads into buyer tank or vessel at origin port', cif: 'Seller delivers cargo to buyer destination discharge port' },
      { aspect: 'Ocean Freight & Insurance', fob: 'Arranged and paid by buyer', cif: 'Included and insured by seller (ICC Clause A/B)' },
      { aspect: 'Q&Q Inspection', fob: 'SGS / Intertek dip test at load terminal', cif: 'Load port & discharge port verification' },
      { aspect: 'Best For', fob: 'Buyers with leased storage tanks or charter vessels', cif: 'Importers preferring landed cost visibility' },
    ],
    faqs: [
      {
        question: 'What is the maximum sulfur content of EN590 10ppm diesel?',
        answer: 'EN590 10ppm ultra-low sulfur diesel has a maximum sulfur limit of 10 mg/kg (10 ppm) verified under EN ISO 20884.',
      },
      {
        question: 'Which HS code applies to EN590 diesel exports?',
        answer: 'EN590 automotive diesel fuel is typically classified under HS Code 2710.19 for customs and export documentation.',
      },
      {
        question: 'How do buyers safely request EN590 quotes on Trade Heaven?',
        answer: 'Submit your target volume, terminal or discharge port, Incoterms (FOB/CIF), and schedule via the Trade Heaven RFQ form. Buyer contact details remain redacted on public pages.',
      },
    ],
  },
  {
    slug: 'jet-fuel-a1',
    path: '/commodities/jet-fuel-a1',
    shortLabel: 'Jet Fuel A1',
    title: 'Jet Fuel A1 (Aviation Kerosene) Suppliers & Exporters | Trade Heaven',
    h1: 'Jet Fuel A1 (Aviation Kerosene) — Global Wholesale Suppliers & Specs',
    metaDescription:
      'Compare Jet Fuel A1 aviation turbine fuel (HS 2710.19, DEF STAN 91-091 / ASTM D1655) wholesale suppliers, FOB/CIF export specs, SGS protocols, and open buyer RFQs on Trade Heaven.',
    hsCode: '2710.19',
    directSummary:
      'Jet Fuel A1 (Aviation Turbine Kerosene, HS Code 2710.19) is the international standard turbine fuel meeting DEF STAN 91-091 and ASTM D1655 specifications, featuring a maximum freezing point of -47°C and minimum flash point of 38°C. Commercial buyers source Jet Fuel A1 on Trade Heaven via verified FOB tank-to-vessel or CIF airport-port supply contracts backed by independent SGS/Intertek inspection.',
    matchKeywords: ['jet fuel', 'jet a1', 'jet-a1', 'aviation fuel', 'aviation turbine', 'kerosene', 'astm d1655', 'jp54'],
    categoryHint: 'Energy & Petroleum',
    specs: [
      { parameter: 'HS Code', value: '2710.19', method: 'Harmonized System' },
      { parameter: 'Specification Standards', value: 'DEF STAN 91-091 / ASTM D1655', method: 'AFQRJOS Checklist' },
      { parameter: 'Freezing Point', value: 'Max -47°C', method: 'ASTM D2386 / IP 16' },
      { parameter: 'Flash Point', value: 'Min 38°C', method: 'IP 170 / ASTM D56' },
      { parameter: 'Density @ 15°C', value: '775 – 840 kg/m³', method: 'ASTM D4052 / D1298' },
      { parameter: 'Sulfur Content (Total)', value: 'Max 0.30% m/m', method: 'ASTM D4294 / D1266' },
      { parameter: 'Delivery Terms', value: 'FOB (TTT/TTV) / CIF / CFR', method: 'Incoterms 2020' },
    ],
    fobVsCif: [
      { aspect: 'Delivery Point', fob: 'Delivered into buyer storage tank or vessel at origin hub', cif: 'Transported by seller vessel to destination port' },
      { aspect: 'Freight & Marine Insurance', fob: 'Managed by buyer chartering team', cif: 'Included by seller through arrival port' },
      { aspect: 'Quality Documentation', fob: 'SGS/Intertek Q&Q + Refinery CoA at origin', cif: 'Origin CoA plus discharge verification report' },
      { aspect: 'Best For', fob: 'Trading desks holding Rotterdam/Fujairah/Houston tank leases', cif: 'Regional airlines, distributors, and fuel importers' },
    ],
    faqs: [
      {
        question: 'Which standards govern Jet Fuel A1 aviation kerosene?',
        answer: 'International Jet Fuel A1 supplies comply with DEF STAN 91-091 and ASTM D1655 specifications, typically cross-checked against the AFQRJOS Joint Inspection Group checklist.',
      },
      {
        question: 'What are the key flash and freezing point requirements for Jet A1?',
        answer: 'Jet Fuel A1 requires a minimum flash point of 38°C for safe handling and a maximum freezing point of -47°C for high-altitude operations.',
      },
      {
        question: 'Are buyer details publicly exposed when posting a Jet Fuel A1 RFQ?',
        answer: 'No. Trade Heaven automatically redacts buyer emails, phone numbers, WhatsApp handles, and personal names from public RFQ pages and JSON-LD.',
      },
    ],
  },
  {
    slug: 'icumsa-45-sugar',
    path: '/commodities/icumsa-45-sugar',
    shortLabel: 'ICUMSA 45 Sugar',
    title: 'ICUMSA 45 Refined White Sugar Bulk Suppliers & Exporters | Trade Heaven',
    h1: 'ICUMSA 45 Refined White Sugar — Bulk Suppliers, Specs & RFQs',
    metaDescription:
      'Source ICUMSA 45 refined white cane sugar (HS 1701.99, min 99.80% polarization) in 50kg PP bags or bulk vessel loads under FOB/CIF terms with SGS inspection on Trade Heaven.',
    hsCode: '1701.99',
    directSummary:
      'ICUMSA 45 Refined White Cane Sugar (HS Code 1701.99) is food-grade sparkling white crystal sugar defined by at least 99.80% polarization, max 45 RBU color rating, and max 0.04% moisture and ash. Wholesale importers source containerized 50 kg PP bags or bulk breakbulk vessels on Trade Heaven under FOB or CIF terms with SGS or Bureau Veritas pre-shipment inspection.',
    matchKeywords: ['icumsa', 'sugar', 'white sugar', 'refined sugar', 'cane sugar', 'ic45', '45 rbu'],
    categoryHint: 'Agriculture & Food',
    specs: [
      { parameter: 'HS Code', value: '1701.99', method: 'Harmonized System' },
      { parameter: 'Polarization', value: 'Min 99.80° (at 20°C)', method: 'ICUMSA GS 2/3-1' },
      { parameter: 'Color Rating', value: 'Max 45 RBU', method: 'ICUMSA Method 4' },
      { parameter: 'Moisture', value: 'Max 0.04%', method: 'Loss on Drying' },
      { parameter: 'Ash Content', value: 'Max 0.04%', method: 'Conductivity Ash' },
      { parameter: 'Solubility', value: '100% Dry & Free Flowing', method: 'Visual / Lab Test' },
      { parameter: 'Packaging & Terms', value: '50 kg PP Bags (PE Liner) / Bulk · FOB & CIF', method: 'Incoterms 2020' },
    ],
    fobVsCif: [
      { aspect: 'Delivery Point', fob: 'Loaded on vessel at origin port (e.g., Santos)', cif: 'Delivered to buyer named destination port' },
      { aspect: 'Ocean Freight & Insurance', fob: 'Arranged by buyer freight forwarder', cif: 'Covered by seller under marine cargo policy' },
      { aspect: 'Food Safety Docs', fob: 'SGS Weight/Quality & Phytosanitary at load port', cif: 'Origin docs plus full clean B/L for customs clearance' },
      { aspect: 'Best For', fob: 'Large importers holding contracted sea freight rates', cif: 'Food manufacturers and distributors wanting single-invoice landed quotes' },
    ],
    faqs: [
      {
        question: 'What does ICUMSA 45 mean for refined white sugar?',
        answer: 'ICUMSA 45 indicates highly refined white cane sugar with a color rating of 45 RBU or less, minimum 99.80% polarization, and 100% dry, free-flowing solubility.',
      },
      {
        question: 'What is the HS code for ICUMSA 45 refined sugar?',
        answer: 'Refined white cane sugar (ICUMSA 45) is classified under HS Code 1701.99 for international customs tariffs.',
      },
      {
        question: 'How is ICUMSA 45 sugar typically packaged for export?',
        answer: 'Common export packaging is 50 kg polypropylene (PP) woven bags with food-grade polyethylene inner liners, shipped in 20ft containers (25–27 MT) or breakbulk vessels (12,500+ MT).',
      },
    ],
  },
];

export function findCommodityHubByPath(pathname: string): CommodityHubDef | null {
  const clean = pathname.toLowerCase().replace(/\/+$/, '');
  return STANDALONE_COMMODITY_HUBS.find((h) => h.path === clean) || null;
}

export function isCombinedEn590HubPath(pathname: string): boolean {
  return pathname.toLowerCase().replace(/\/+$/, '') === COMBINED_EN590_HUB_PATH;
}

/**
 * Deduplicates adjacent or repeated location parts (e.g., "United States, United States" -> "United States")
 * and strips parenthetical street addresses so public storefronts stay clean and privacy-safe.
 */
export function formatUniqueLocation(city?: string | null, country?: string | null): string {
  const cleanPart = (raw?: string | null): string =>
    String(raw || '')
      .replace(/\s*\([^)]*\)\s*/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

  const rawParts = [...cleanPart(city).split(','), ...cleanPart(country).split(',')]
    .map((p) => p.trim())
    .filter(Boolean);

  const unique: string[] = [];
  const seen = new Set<string>();
  for (const part of rawParts) {
    const key = part.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(part);
  }
  return unique.length > 0 ? unique.join(', ') : 'Global';
}

/**
 * Maintains EXACTLY 1 <script type="application/ld+json" id="th-jsonld-breadcrumb">
 * element in <head>, eliminating duplicate BreadcrumbList warnings in Google Search Console.
 */
export function syncBreadcrumbJsonLd(items: Array<{ name: string; url: string }> | null): void {
  if (typeof document === 'undefined') return;
  const SCRIPT_ID = 'th-jsonld-breadcrumb';
  const existing = document.getElementById(SCRIPT_ID) as HTMLScriptElement | null;
  if (!items || items.length === 0) {
    if (existing) {
      try {
        existing.remove();
      } catch {}
    }
    return;
  }
  const payload = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: item.url,
    })),
  };
  const scriptEl = existing || document.createElement('script');
  scriptEl.id = SCRIPT_ID;
  scriptEl.type = 'application/ld+json';
  scriptEl.text = JSON.stringify(payload);
  if (!existing) {
    document.head.appendChild(scriptEl);
  }
}

/**
 * Removes any standalone BreadcrumbList nodes from a JSON-LD object/graph so the
 * page's single #th-jsonld-breadcrumb script remains the sole BreadcrumbList.
 */
export function stripBreadcrumbFromJsonLd(input: any): any {
  if (!input || typeof input !== 'object') return input;
  if (Array.isArray(input['@graph'])) {
    const filtered = input['@graph'].filter((node: any) => node && node['@type'] !== 'BreadcrumbList');
    return { ...input, '@graph': filtered };
  }
  if (input['@type'] === 'BreadcrumbList') return null;
  return input;
}

/**
 * Policy-safe "Verified on Trade Heaven" embeddable badge HTML snippet.
 * Uses clean branded anchor text only + rel="noopener" for Google Link Spam compliance.
 */
export function buildVerifiedBadgeHtml(companySlug: string, companyName: string): string {
  const safeSlug = encodeURIComponent(String(companySlug || '').trim().toLowerCase());
  const safeName = String(companyName || 'Supplier')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
  const url = `https://tradeheaven.net/company/${safeSlug}`;
  return `<a href="${url}" rel="noopener" target="_blank" title="${safeName} — Verified Supplier on Trade Heaven" style="display:inline-flex;align-items:center;gap:8px;padding:8px 14px;border:1px solid #1d4ed8;border-radius:8px;background:#ffffff;color:#0f172a;font-family:system-ui,-apple-system,sans-serif;font-size:13px;font-weight:700;text-decoration:none;"><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:#10b981;"></span>Verified Supplier on Trade Heaven</a>`;
}
