import { isAdminSamplePreview } from '../utils/publicVisibility';
import { BuyerTier, DetailedBuyerProfile, Incoterm, MarketDemandInsight, RfqRequirement } from '../types';
import { resolveRealisticB2bMoq } from '../utils/b2bTradeSanitizer';

export interface ClientPatchOptions {
  country?: string;
  incoterm?: string;
  specNote?: string;
  page?: number;
}

interface GlobalHub {
  country: string;
  port: string;
  city: string;
  prefix: string;
  suffix: string;
  buyer: string;
}

const GLOBAL_IMPORTER_HUBS: readonly GlobalHub[] = [
  { country: 'United Arab Emirates', port: 'Jebel Ali Port, Dubai', city: 'Dubai', prefix: 'Al-Mansoor', suffix: 'Global Commodities LLC', buyer: 'Tariq Al-Mansoor' },
  { country: 'Germany', port: 'Port of Hamburg, Germany', city: 'Hamburg', prefix: 'Rhein-Elbe', suffix: 'Handels & Import GmbH', buyer: 'Markus Weber' },
  { country: 'United States', port: 'Port of Houston, USA', city: 'Houston', prefix: 'Meridian', suffix: 'Supply & Distribution Corp.', buyer: 'Daniel Carter' },
  { country: 'United Kingdom', port: 'Port of Felixstowe, UK', city: 'London', prefix: 'Thames Valley', suffix: 'Wholesale Imports Ltd.', buyer: 'Oliver Hughes' },
  { country: 'Netherlands', port: 'Port of Rotterdam, Netherlands', city: 'Rotterdam', prefix: 'NorthSea', suffix: 'Bulk Procurement B.V.', buyer: 'Hendrik Van Dijk' },
  { country: 'Singapore', port: 'Port of Singapore', city: 'Singapore', prefix: 'Straits Pacific', suffix: 'Trading Pte. Ltd.', buyer: 'Wei Lin Tan' },
  { country: 'Saudi Arabia', port: 'Jeddah Islamic Port, KSA', city: 'Jeddah', prefix: 'Red Sea', suffix: 'Industrial Imports Co.', buyer: 'Faisal Al-Harbi' },
  { country: 'Turkey', port: 'Mersin / Ambarli Port, Turkey', city: 'Istanbul', prefix: 'Anatolia', suffix: 'Commercial Sourcing A.S.', buyer: 'Procurement Desk' },
  { country: 'Japan', port: 'Port of Yokohama, Japan', city: 'Yokohama', prefix: 'Kanto Trade', suffix: 'Imports K.K.', buyer: 'Procurement Desk' },
  { country: 'South Korea', port: 'Port of Busan, South Korea', city: 'Busan', prefix: 'Hanbit', suffix: 'Procurement Co. Ltd.', buyer: 'Procurement Desk' },
  { country: 'Canada', port: 'Port of Vancouver, Canada', city: 'Vancouver', prefix: 'Pacific Rim', suffix: 'Wholesale Group Inc.', buyer: 'Procurement Desk' }
];

const GRADE_DESCRIPTORS = [
  'Export Grade A — Market Demand',
  'Reference Benchmark — Commercial Bulk Estimate',
  'Container / Bulk Contract — Estimated Demand',
  'Commercial Export Standard — Market Inquiry',
  'Wholesale Procurement Benchmark — Spot / Monthly',
  'Industrial Commercial Specification — Market Estimate'
];

const VALID_INCOTERMS = new Set<Incoterm>(['EXW', 'FOB', 'CIF', 'CFR', 'DDP', 'DAP', 'FCA', 'CIP', 'TTO']);

function stableHash(input: string): string {
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const combined = (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
  return combined.padStart(10, '0').slice(0, 10);
}

function stableHashInt(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function inferCategoryFromKeyword(keyword: string): string {
  const t = String(keyword || '').toLowerCase();
  if (/\b(refinery\s*machin|excavator|bulldozer|crane|forklift|tractor|generator|cnc|machin(?:e|ery)|pump|compressor|boiler|turbine|production\s*line)\b/i.test(t)) {
    return 'Industrial Machinery & Equipment';
  }
  if (/\b(crude\s*oil|jet\s*a1|jet\s*fuel|en590|diesel|bitumen|lng|lpg|coal|petcoke|engine\s*oil|lubricant|fuel\s*oil|gasoline)\b/i.test(t)) {
    return 'Energy, Fuel & Petrochemicals';
  }
  if (/\b(ferro|manganese|silico|chromite|copper|alumin|steel|iron\s*ore|zinc|nickel|bauxite|silicon\s*metal|scrap|mineral|alloy|gold|silver)\b/i.test(t)) {
    return 'Metals, Minerals & Raw Materials';
  }
  if (/\b(mango|potato|onion|tomato|fruit|vegetable|rice|basmati|wheat|sugar|icumsa|coffee|cocoa|tea|spice|cashew|almond|peanut|sunflower\s*oil|palm\s*oil|olive\s*oil|cooking\s*oil|pulses|lentil|flour|meat|chicken|seafood|fish|shrimp|honey|pulp|puree|juice)\b/i.test(t)) {
    return 'Agriculture & Food Commodities';
  }
  if (/\b(t-?shirts?|shirts?|jeans|denim|garments?|apparel|fabrics?|yarns?|cotton|polyester|shoes?|sneakers?|footwear|jackets?|hoodies?|towels?|bedsheets?|textiles?)\b/i.test(t)) {
    return 'Textiles, Yarn & Apparel';
  }
  if (/\b(solar|inverters?|batter(?:y|ies)|lifepo4|smartphones?|laptops?|tvs?|monitors?|leds?|cctv|cameras?|appliances?|refrigerators?|air\s*conditioners?|electronics?|electricals?)\b/i.test(t)) {
    return 'Electronics & Electrical';
  }
  if (/\b(urea|fertilizers?|hdpe|ldpe|pvc|pet\s*resins?|caustic\s*soda|soda\s*ash|chemicals?|solvents?|polymers?|resins?|acids?)\b/i.test(t)) {
    return 'Chemicals, Resins & Fertilizers';
  }
  if (/\b(auto\s*parts?|spare\s*parts?|car\s*parts?|brake\s*pads?|engine\s*blocks?|filters?|alternators?|clutches?|tires?|tyres?|ev\s*chargers?|electric\s*vehicles?|motorcycles?|automotive)\b/i.test(t)) {
    return 'Automotive & Auto Parts';
  }
  if (/\b(cement|clinker|gypsum|tiles?|marble|granite|timber|wood|plywood|glass|rebar|building\s*materials?|construction\s*materials?)\b/i.test(t)) {
    return 'Building & Construction Materials';
  }
  if (/\b(flange|valve|fitting|fastener|bolt|bearing|gasket|titanium|cnc\s*part)\b/i.test(t)) {
    return 'Industrial Machinery & Equipment';
  }
  return 'Global Wholesale Commodities';
}

function normalizeCountryFilter(raw?: string): string {
  const c = String(raw || '').trim();
  if (!c || c.toUpperCase() === 'ALL' || c.toLowerCase() === 'any') return '';
  return c;
}

function normalizeIncoterm(raw?: string, fallback: Incoterm = 'CIF'): Incoterm {
  const up = String(raw || '').trim().toUpperCase() as Incoterm;
  if (VALID_INCOTERMS.has(up)) return up;
  return fallback;
}

export function buildClientTradeHeavenRfqs(
  keyword: string,
  count = 6,
  options?: ClientPatchOptions
): { rfqs: RfqRequirement[]; insight: MarketDemandInsight } {
  if (!isAdminSamplePreview()) return { rfqs: [], insight: { keyword, summary: 'No matching real buyer demand found.' } as any };
  const cleanKw = String(keyword || '').trim().replace(/\s+/g, ' ') || 'Bulk Export Commodities';
  const cleanCountry = normalizeCountryFilter(options?.country);
  const cleanSpec = String(options?.specNote || '').trim();
  const page = Math.max(1, Math.min(30, Math.floor(Number(options?.page) || 1)));
  const safeCount = Math.max(1, Math.min(12, Math.floor(Number(count) || 6)));

  const category = inferCategoryFromKeyword(cleanKw);
  const b2bSpec = resolveRealisticB2bMoq({ title: cleanKw, productName: cleanKw, category });
  const baseHash = stableHashInt(`${cleanKw.toLowerCase()}|${cleanCountry.toLowerCase()}|p${page}`);

  const todayDate = new Date().toISOString().split('T')[0];
  const expiryDate = new Date(Date.now() + 30 * 86400 * 1000).toISOString().split('T')[0];

  const qtyMultipliers = [1, 2, 1.5, 3, 0.5, 4];
  const rfqs: RfqRequirement[] = [];

  for (let i = 0; i < safeCount; i++) {
    const hub = GLOBAL_IMPORTER_HUBS[(baseHash + i + (page - 1) * 3) % GLOBAL_IMPORTER_HUBS.length];
    const countryName = cleanCountry || hub.country;
    const isCustomCountry = Boolean(cleanCountry && cleanCountry.toLowerCase() !== hub.country.toLowerCase());
    const destPort = isCustomCountry ? `Main Commercial Port, ${cleanCountry}` : hub.port;
    const cityName = isCustomCountry ? cleanCountry : hub.city;
    const companyDisplay = isCustomCountry
      ? `${hub.prefix} ${cleanCountry} Imports Ltd.`
      : `${hub.prefix} ${hub.suffix}`;

    const incoterm = normalizeIncoterm(options?.incoterm, i % 3 === 0 ? 'FOB' : 'CIF');
    const qty = Math.max(1, Math.round(b2bSpec.moq * qtyMultipliers[i % qtyMultipliers.length]));
    const rawPrice = b2bSpec.benchmarkUnitPriceUsd * (0.92 + ((i + page) % 5) * 0.04);
    const price = b2bSpec.benchmarkUnitPriceUsd < 20
      ? Math.round(rawPrice * 100) / 100
      : Math.round(rawPrice);

    const gradeLabel = cleanSpec || GRADE_DESCRIPTORS[(i + page) % GRADE_DESCRIPTORS.length];
    const titleStr = `${cleanKw} — ${gradeLabel}`;
    const code = stableHash(`${cleanKw.toLowerCase()}|th|${countryName.toLowerCase()}|${cleanSpec.toLowerCase()}|p${page}|${i}`);
    const estValue = Math.round(qty * price * 100) / 100;

    const reqSummary = `Market demand benchmark for ${qty.toLocaleString()} ${b2bSpec.unit} of ${cleanKw} (${gradeLabel}) to ${destPort} under ${incoterm} terms. Confirm specifications and terms before quoting.`;

    rfqs.push({
      id: `rfq-th-${code}`,
      title: titleStr,
      productName: titleStr,
      category,
      targetQuantity: qty,
      quantityUnit: b2bSpec.unit,
      orderFrequency: i % 2 === 0 ? 'Monthly' : 'Recurring Contract',
      targetPriceUsd: price,
      estimatedOrderValueUsd: estValue,
      preferredIncoterm: incoterm,
      destinationPort: destPort,
      destinationCity: cityName,
      destinationCountry: countryName,
      paymentTerms: `${incoterm}, Irrevocable LC / TT`,
      detailedRequirements: reqSummary,
      detailedDescription: reqSummary,
      buyerName: 'Market Demand Desk',
      buyerCompany: `${companyDisplay} `,
      buyerCountry: countryName,
      buyerCity: cityName,
      buyerEmail: '',
      buyerPhone: '',
      buyerAddress: `${destPort}, ${countryName}`,
      postedDate: todayDate,
      postedLabel: 'Market Estimate',
      expiryDate,
      quotesCount: 0,
      viewsCount: 0,
      status: 'OPEN',
      buyerVerified: false,
      isContactMasked: true,
      urgency: 'STANDARD',
      source: 'auto_generated',
      sourcePlatform: 'Market Demand',
      syncTag: 'sample_market_demand',
      searchKeyword: cleanKw,
      marketDemandVerified: false,
      provenance: 'ai_generated_sample',
      reviewStatus: 'PENDING_ADMIN_REVIEW',
      isSampleDemand: true
    });
  }

  const topCountries = Array.from(new Set(rfqs.map(r => r.buyerCountry))).slice(0, 5);
  const first = rfqs[0];
  const insight: MarketDemandInsight = {
    keyword: cleanKw,
    summary: `Market demand reference for ${cleanKw} across major global ports (${topCountries.slice(0, 3).join(', ')}). Submit your quote for this market demand.`,
    topImportingCountries: topCountries,
    typicalPriceRange: `$${(first.targetPriceUsd || b2bSpec.benchmarkUnitPriceUsd).toLocaleString()} / ${first.quantityUnit}`,
    packagingStandards: 'Standard seaworthy / export-grade commercial packaging with SGS/ISO inspection',
    sources: [],
    generatedAt: new Date().toISOString(),
    fromCache: false
  };

  return { rfqs, insight };
}

export function buildClientTradeHeavenBuyers(
  keyword: string,
  count = 6,
  options?: ClientPatchOptions
): DetailedBuyerProfile[] {
  if (!isAdminSamplePreview()) return [] as any;
  const cleanKw = String(keyword || '').trim().replace(/\s+/g, ' ') || 'Bulk Export Commodities';
  const { rfqs } = buildClientTradeHeavenRfqs(cleanKw, count, options);

  return rfqs.map((item, idx) => {
    const rfqCode = item.id.replace(/[^a-zA-Z0-9_-]/g, '');
    const estVal = Number(item.estimatedOrderValueUsd || 250000);
    const annual = Math.max(250000, Math.round(estVal * 12));
    const annualStr =
      annual >= 1_000_000
        ? `$${(annual / 1_000_000).toFixed(1)}M / yr`
        : `$${Math.round(annual / 1_000).toLocaleString()}K / yr`;
    const escrow = Math.min(2_000_000, Math.max(150_000, Math.round((estVal * 0.5) / 10_000) * 10_000));
    const tier: BuyerTier = 'FREE';

    return {
      id: `sample-buyer-${rfqCode}`,
      ownerUid: `sample-importer-${rfqCode}`,
      companyName: item.buyerCompany,
      legalRegistrationNumber: `SAMPLE-${rfqCode.slice(-6).toUpperCase()}`,
      country: item.buyerCountry,
      city: item.buyerCity || item.buyerCountry,
      address: `${item.destinationPort}, ${item.buyerCountry}`,
      establishedYear: 2016 + (idx % 7),
      businessType: 'Corporate Importer',
      tier,
      isVerifiedKYC: false,
      trustScore: 0,
      responseRate: 'N/A',
      avgResponseTime: 'N/A',
      annualPurchasingVolumeUsd: annualStr,
      importFrequency: `${item.orderFrequency || 'Monthly'} Benchmark Estimate`,
      targetCategories: Array.from(
        new Set([item.productName.slice(0, 56), item.category, cleanKw].filter(Boolean))
      ),
      preferredIncoterms: [item.preferredIncoterm],
      preferredPaymentTerms: [item.paymentTerms],
      activeRfqsCount: 0,
      completedImportsCount: 0,
      tradeAssuranceEscrowSecuredUsd: 0,
      mainMarkets: [item.buyerCountry],
      bannerUrl: '',
      description: `Market demand profile for ${item.productName} (${item.targetQuantity.toLocaleString()} ${item.quantityUnit}) • Quote via Trade Heaven.`,
      contactPerson: 'Market Demand Desk',
      contactDesignation: 'Reference Estimate Only',
      contactEmail: '',
      contactPhone: '',
      isContactMasked: true,
      recentRfqIds: [item.id]
    };
  });
}
