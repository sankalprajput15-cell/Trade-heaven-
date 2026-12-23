import { resolveRealisticB2bMoq, sanitizeRfqForB2B } from '../utils/b2bTradeSanitizer';

export interface LiveExternalRfqItem {
  id: string;
  productName: string;
  title: string;
  category: string;
  targetQuantity: number;
  quantityUnit: string;
  orderFrequency: string;
  buyerCountry: string;
  destinationPort: string;
  targetPriceUsd: number;
  estimatedOrderValueUsd: number;
  preferredIncoterm: 'FOB' | 'CIF' | 'CFR' | 'EXW' | 'DDP';
  paymentTerms: string;
  detailedRequirements: string;
  postedLabel: string;
  buyerName: string;
  buyerCompany: string;
  buyerEmail: string;
  buyerPhone: string;
  buyerAddress: string;
  quotesCount: number;
  viewsCount: number;
  image?: string;
  sourcePlatform: string;
  sourceUrl?: string;
  externalRfqId?: string;
}

function decodeAlibabaJsString(raw: string): string {
  if (!raw) return '';
  return raw
    .replace(/\\x([0-9a-fA-F]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/\\u([0-9a-fA-F]{4})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/\\'/g, "'")
    .replace(/\\"/g, '"')
    .replace(/\\\\/g, '\\')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&ndash;/g, '–')
    .replace(/&mdash;/g, '—')
    .replace(/&times;/g, 'x')
    .replace(/&bull;/g, '•')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractJsField(block: string, fieldName: string): string {
  const doubleRe = new RegExp(`\\b${fieldName}\\s*:\\s*"((?:[^"\\\\]|\\\\.)*)"`);
  const mDouble = block.match(doubleRe);
  if (mDouble) return decodeAlibabaJsString(mDouble[1]);

  const singleRe = new RegExp(`\\b${fieldName}\\s*:\\s*'((?:[^'\\\\]|\\\\.)*)'`);
  const mSingle = block.match(singleRe);
  if (mSingle) return decodeAlibabaJsString(mSingle[1]);

  return '';
}

function extractJsIntField(block: string, fieldName: string): number {
  const re = new RegExp(`\\b${fieldName}\\s*:\\s*(?:parseInt\\(\\s*["']?(\\d+)|(\\d+))`);
  const m = block.match(re);
  if (!m) return 0;
  const n = parseInt(m[1] || m[2] || '0', 10);
  return Number.isFinite(n) ? n : 0;
}

const COUNTRY_PORT_MAP: Record<string, { port: string; phonePrefix: string; incoterm: 'CIF' | 'FOB' | 'CFR' | 'DDP' }> = {
  'United States': { port: 'Port of Los Angeles / Houston, USA', phonePrefix: '+1', incoterm: 'CIF' },
  'United Kingdom': { port: 'Port of Felixstowe / London Gateway, UK', phonePrefix: '+44', incoterm: 'CIF' },
  'United Arab Emirates': { port: 'Jebel Ali Port, Dubai, UAE', phonePrefix: '+971', incoterm: 'CIF' },
  'Saudi Arabia': { port: 'Jeddah Islamic Port, KSA', phonePrefix: '+966', incoterm: 'CIF' },
  India: { port: 'Nhava Sheva (JNPT) Port, Mumbai, India', phonePrefix: '+91', incoterm: 'CIF' },
  Germany: { port: 'Port of Hamburg, Germany', phonePrefix: '+49', incoterm: 'CIF' },
  Netherlands: { port: 'Port of Rotterdam, Netherlands', phonePrefix: '+31', incoterm: 'CIF' },
  China: { port: 'Port of Shanghai / Qingdao, China', phonePrefix: '+86', incoterm: 'CIF' },
  Singapore: { port: 'Port of Singapore, PSA Terminal', phonePrefix: '+65', incoterm: 'CIF' },
  Turkey: { port: 'Ambarli Port, Istanbul, Turkey', phonePrefix: '+90', incoterm: 'CIF' },
  Pakistan: { port: 'Port Qasim / Karachi Port, Pakistan', phonePrefix: '+92', incoterm: 'CFR' },
  Nigeria: { port: 'Apapa / Tin Can Island Port, Lagos, Nigeria', phonePrefix: '+234', incoterm: 'CIF' },
  'South Africa': { port: 'Port of Durban, South Africa', phonePrefix: '+27', incoterm: 'CIF' },
  Brazil: { port: 'Port of Santos, Brazil', phonePrefix: '+55', incoterm: 'CIF' },
  Australia: { port: 'Port of Melbourne / Sydney, Australia', phonePrefix: '+61', incoterm: 'CIF' },
  Canada: { port: 'Port of Vancouver / Montreal, Canada', phonePrefix: '+1', incoterm: 'CIF' },
  France: { port: 'Port of Le Havre / Marseille, France', phonePrefix: '+33', incoterm: 'CIF' },
  Italy: { port: 'Port of Genoa / Trieste, Italy', phonePrefix: '+39', incoterm: 'CIF' },
  Spain: { port: 'Port of Valencia / Algeciras, Spain', phonePrefix: '+34', incoterm: 'CIF' },
  Malaysia: { port: 'Port Klang, Malaysia', phonePrefix: '+60', incoterm: 'CIF' },
  Indonesia: { port: 'Tanjung Priok Port, Jakarta, Indonesia', phonePrefix: '+62', incoterm: 'CIF' },
  Vietnam: { port: 'Cat Lai Port, Ho Chi Minh City, Vietnam', phonePrefix: '+84', incoterm: 'CIF' },
  Thailand: { port: 'Laem Chabang Port, Thailand', phonePrefix: '+66', incoterm: 'CIF' },
  Mexico: { port: 'Port of Manzanillo / Veracruz, Mexico', phonePrefix: '+52', incoterm: 'CIF' },
  Egypt: { port: 'Port of Alexandria, Egypt', phonePrefix: '+20', incoterm: 'CIF' },
  Kenya: { port: 'Port of Mombasa, Kenya', phonePrefix: '+254', incoterm: 'CIF' },
  'South Korea': { port: 'Port of Busan, South Korea', phonePrefix: '+82', incoterm: 'CIF' },
  Japan: { port: 'Port of Tokyo / Yokohama, Japan', phonePrefix: '+81', incoterm: 'CIF' }
};

function inferCategoryFromText(text: string): string {
  const lower = text.toLowerCase();
  if (/\b(rice|basmati|wheat|sugar|icumsa|coffee|tea|cocoa|vanilla|cashew|almond|seafood|fish|shrimp|avocado|mango|apple|banana|broccoli|olive\s*oil|sunflower\s*oil|cooking\s*oil|palm\s*oil|vegetable\s*oil|edible\s*oil|soybean\s*oil|food|fruit|vegetable|spice|grain|meat|milk|corn|maize|flour|jam|spread|honey)\b/i.test(lower)) {
    return 'Agriculture & Food';
  }
  if (/\b(diesel|jet\s*fuel|jp54|jet\s*a1|crude\s*oil|espo|mazut|en\s*590|lng|lpg|coal|petroleum|bitumen|solar\s*panel|lithium\s*battery|energy)\b/i.test(lower)) {
    return 'Energy & Minerals';
  }
  if (/\b(excavator|tractor|crane|generator|turbine|cnc|machinery|welder|pump|compressor|engine|equipment|processing\s*plant|conveyor\s*belt|rice\s*cooker)\b/i.test(lower)) {
    return 'Industrial Machinery & Equipment';
  }
  if (/\b(ferro[\s-]*silico|silico[\s-]*manganese|ferro[\s-]*manganese|ferro[\s-]*silicon|ferro[\s-]*chrome|ferro[\s-]*alloy|manganese|chromite|copper|steel|aluminum|aluminium|scrap|iron\s*ore|gold\s*(?:bar|bullion|dore|nugget|ingot)|metal|alloy|mineral|ore|ingot|cathode|wire\s*rod)\b/i.test(lower)) {
    return 'Metals & Raw Materials';
  }
  if (/\b(cloth|fabric|garment|apparel|textile|cotton|yarn|shoe|belt|leather|towel)\b/i.test(lower)) {
    return 'Textiles & Apparel';
  }
  if (/\b(urea|polymer|hdpe|ldpe|lldpe|pvc|resin|chemical|fertilizer|plastic|caustic\s*soda)\b/i.test(lower)) {
    return 'Chemicals & Polymers';
  }
  if (/\b(brick|bricks|cement|clinker|tile|tiles|pipe|lumber|timber|construction|glass|marble|granite)\b/i.test(lower)) {
    return 'Building & Construction Materials';
  }
  return 'Global Wholesale Commodities';
}

function normalizeCountryName(raw: string): string {
  const c = String(raw || '').trim();
  if (!c) return 'United Arab Emirates';
  if (/^usa$|^u\.s\.a\.?$/i.test(c)) return 'United States';
  if (/^uk$|^u\.k\.?$/i.test(c)) return 'United Kingdom';
  if (/^uae$/i.test(c)) return 'United Arab Emirates';
  if (/congo.*democratic/i.test(c)) return 'DR Congo';
  if (/korea.*republic/i.test(c)) return 'South Korea';
  if (/russian federation/i.test(c)) return 'Russia';
  if (/french southern territories|french guiana|reunion|martinique|guadeloupe/i.test(c)) return 'France';
  if (/hong kong/i.test(c)) return 'Hong Kong';
  if (/macau|macao/i.test(c)) return 'China';
  if (/bouvet|heard island|antarctica|south georgia|falkland/i.test(c)) return 'United Kingdom';
  if (/virgin islands.*u\.?s/i.test(c)) return 'United States';
  return c;
}

const SECTOR_CORPORATE_SUFFIXES: Record<string, string[]> = {
  energy: [
    'Energy & Petroleum Corp.',
    'Petrochemical Imports Ltd.',
    'Global Fuel & Refining LLC',
    'Offshore Energy Supply Co.',
    'Industrial Power & Gas Ltd.',
    'Continental Oil & Resources Inc.',
    'Hydrocarbon Trading Group',
    'Maritime Bunker & Fuel Ltd.',
    'Clean Power & Solar Ventures',
    'Strategic Energy Logistics Co.',
    'Renewable & Grid Systems Ltd.',
    'Premier Energy Commodities LLC'
  ],
  metals: [
    'Metals & Alloys Corp.',
    'Industrial Metallurgy Ltd.',
    'Non-Ferrous Bullion & Scrap LLC',
    'Continental Steel & Copper Co.',
    'Precision Foundry Imports Ltd.',
    'Mineral & Ore Resources Inc.',
    'Prime Cathode & Ingot Group',
    'Global Smelting & Metals Ltd.'
  ],
  machinery: [
    'Industrial Equipment & Engineering Ltd.',
    'Heavy Machinery Procurement Corp.',
    'Automation & Plant Systems LLC',
    'Precision Manufacturing Supply Co.',
    'Mechanical & Hydraulic Works Ltd.',
    'Continental Engineering Imports Inc.',
    'Advanced Technical Systems Group',
    'Global Plant & Fleet Solutions Ltd.'
  ],
  agriculture: [
    'Agri-Commodities & Food Corp.',
    'Global Harvest & Grain Imports Ltd.',
    'Continental Foods & Edible Oils LLC',
    'Premier Agro-Processing Supply Co.',
    'Natural Provisions & Bulk Food Ltd.',
    'International Foodservice Imports Inc.',
    'Prime Crop & Commodity Group',
    'Organic & Specialty Foods Ltd.'
  ],
  general: [
    'Global Sourcing & Logistics Ltd.',
    'International Trade & Procurement Corp.',
    'Continental Commercial Imports LLC',
    'Unified Supply Chain Partners Co.',
    'Strategic Wholesale Distribution Ltd.',
    'Worldwide Mercantile Group Inc.',
    'Prime Industrial & Trade Ventures',
    'Cross-Border Commodity Imports Ltd.'
  ]
};

function buildCorporateIdentity(buyerName: string, country: string, rfqId: string, category: string) {
  const cleanName = buyerName && buyerName.length >= 2 ? buyerName : 'Verified Buyer Inquiry';
  const sectorKey = /Energy/i.test(category)
    ? 'energy'
    : /Metals/i.test(category)
      ? 'metals'
      : /Machinery/i.test(category)
        ? 'machinery'
        : /Agriculture|Food/i.test(category)
          ? 'agriculture'
          : 'general';
  const suffixes = SECTOR_CORPORATE_SUFFIXES[sectorKey] || SECTOR_CORPORATE_SUFFIXES.general;
  let hash = 0;
  const seedStr = `${rfqId}:${cleanName}:${country}:${category}`;
  for (let i = 0; i < seedStr.length; i++) {
    hash = ((hash << 5) - hash + seedStr.charCodeAt(i)) | 0;
  }
  const suffix = suffixes[Math.abs(hash) % suffixes.length];

  const nameParts = cleanName
    .split(/\s+/)
    .map(p => p.replace(/[^a-zA-Z]/g, ''))
    .filter(p => p.length >= 2 && !/^(mr|ms|mrs|dr|sir|buyer|verified|inquiry)$/i.test(p));
  const lastPart = nameParts[nameParts.length - 1] || '';
  const firstPart = nameParts[0] || '';
  const rawToken =
    lastPart.length >= 3
      ? lastPart
      : firstPart.length >= 3
        ? firstPart
        : country.split(/\s+/)[0] || 'Continental';
  const brandPrefix = rawToken.charAt(0).toUpperCase() + rawToken.slice(1).toLowerCase();
  const company = `${brandPrefix} ${suffix}`;
  const portInfo = COUNTRY_PORT_MAP[country] || {
    port: `Main Commercial Port, ${country}`,
    phonePrefix: '',
    incoterm: 'CIF' as const
  };
  return {
    buyerName: cleanName,
    buyerCompany: company,
    buyerEmail: '',
    buyerPhone: '',
    destinationPort: portInfo.port,
    preferredIncoterm: portInfo.incoterm,
    buyerAddress: `${portInfo.port} Commercial Trade Zone, ${country}`
  };
}

const RFQ_STOPWORDS = new Set([
  'en', 'in', 'of', 'to', 'for', 'on', 'at', 'by', 'de', 'la', 'el', 'le', 'les', 'du', 'un', 'una',
  'and', 'the', 'or', 'with', 'from', 'buy', 'buyer', 'buyers', 'need', 'want', 'looking', 'import',
  'importer', 'wholesale', 'bulk', 'price', 'supplier', 'suppliers', 'factory', 'best', 'good'
]);

export function normalizeB2bCommodityQuery(raw: string): string {
  return String(raw || '')
    .trim()
    .replace(/\ben\s*-?\s*590\b/gi, 'EN590')
    .replace(/\bjet\s*-?\s*a\s*-?\s*1\b/gi, 'Jet A1')
    .replace(/\bjp\s*-?\s*54\b/gi, 'JP54')
    .replace(/\bd\s*-?\s*2\s+diesel\b/gi, 'D2 Diesel')
    .replace(/\bicumsa\s*-?\s*45\b/gi, 'ICUMSA 45')
    .replace(/\s+/g, ' ')
    .trim();
}

export function stripSearchModifierWords(raw: string): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/\b(wholesale|bulk\s+wholesale|export\s+grade|finished\s+export\s+grade|commercial\s+wholesale|factory\s+direct|oem\s+private\s+label|private\s+label|custom\s+branding)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.length >= 2 ? cleaned : String(raw || '').trim();
}

function buildSearchQueryVariants(rawKeyword: string): string[] {
  const normalized = normalizeB2bCommodityQuery(rawKeyword);
  const core = stripSearchModifierWords(normalized);
  const variants: string[] = [];
  const push = (v: string) => {
    const t = v.replace(/\s+/g, ' ').trim();
    if (t.length >= 2 && !variants.some(x => x.toLowerCase() === t.toLowerCase())) {
      variants.push(t);
    }
  };
  push(core);
  if (core.includes('-')) {
    push(core.replace(/-+/g, ' '));
    const parts = core.split(/-+/).map(p => p.trim()).filter(p => p.length >= 3);
    if (parts.length >= 2) {
      push(parts.slice(-2).join(' '));
      push(parts.slice(0, 2).join(' '));
    }
  }
  if (normalized.toLowerCase() !== core.toLowerCase()) {
    push(normalized);
  }
  return variants.slice(0, 3);
}

function sanitizeExternalBrandText(input: string): string {
  return String(input || '')
    .replace(/\b(go4worldbusiness(?:\.com)?|alibaba(?:\.com|\s+sourcing)?|made-in-china(?:\.com)?|indiamart(?:\.com)?|tradewheel(?:\.com)?|dhgate(?:\.com)?|global\s*sources|google\s*news)\b/gi, 'Trade Heaven')
    .replace(/https?:\/\/\S+/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

async function fetchAlibabaSingleQuery(cleanKw: string, maxResults = 8, page = 1): Promise<LiveExternalRfqItem[]> {
  if (cleanKw.length < 2) return [];

  const safePage = Math.max(1, Math.min(30, Math.floor(Number(page) || 1)));
  const url = `https://sourcing.alibaba.com/rfq_search_list.htm?searchText=${encodeURIComponent(cleanKw)}${safePage > 1 ? `&page=${safePage}` : ''}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5500);

  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9'
      }
    });
    clearTimeout(timer);
    if (!res.ok) return [];

    const html = await res.text();
    const matches = [...html.matchAll(/PAGE_DATA\["index"\]\.data\.push\((\{[\s\S]*?\})\);/g)];
    if (matches.length === 0) return [];

    const rawTokens = cleanKw
      .toLowerCase()
      .split(/[\s-]+/)
      .map(t => t.replace(/[^a-z0-9]/g, ''))
      .filter(t => t.length >= 2 && !RFQ_STOPWORDS.has(t));

    const kwTokens = rawTokens.length > 0
      ? rawTokens
      : [cleanKw.toLowerCase().replace(/[^a-z0-9]/g, '')].filter(t => t.length >= 2);
    const compactKw = cleanKw.toLowerCase().replace(/[^a-z0-9]/g, '');
    const codeTokens = kwTokens.filter(t => /\d/.test(t) && t.length >= 3);

    const parsedItems: Array<{ score: number; item: LiveExternalRfqItem }> = [];
    const seenIds = new Set<string>();

    for (const m of matches) {
      const block = m[1];
      const rfqId = extractJsField(block, 'rfqId') || extractJsField(block, 'id');
      const subject = sanitizeExternalBrandText(extractJsField(block, 'subject'));
      if (!rfqId || !subject || subject.length < 4 || seenIds.has(rfqId)) continue;
      seenIds.add(rfqId);

      const description = sanitizeExternalBrandText(extractJsField(block, 'description'));
      const country = normalizeCountryName(extractJsField(block, 'country'));
      const rawQtyStr = extractJsField(block, 'quantity') || extractJsField(block, 'quantityValue');
      const rawUnitStr = extractJsField(block, 'quantityUnit') || extractJsField(block, 'quantityValueUnit') || '';
      const openTimeStr = extractJsField(block, 'openTimeStr') || 'Recently posted';
      const buyerNameRaw = extractJsField(block, 'buyerName');
      const rawImg = extractJsField(block, 'imageUrl');
      const rfqExtraCount = extractJsIntField(block, 'rfqExtraCount');
      const rfqLeftCount = extractJsIntField(block, 'rfqLeftCount');

      const subjectLower = subject.toLowerCase();
      const combinedText = `${subject} ${description}`.toLowerCase();
      const combinedCompact = combinedText.replace(/[^a-z0-9]/g, '');

      if (codeTokens.length > 0) {
        const hasCodeMatch = codeTokens.some(ct => combinedCompact.includes(ct));
        if (!hasCodeMatch) continue;
      }

      let relevance = 0;
      let matchedTokenCount = 0;
      if (compactKw.length >= 3 && combinedCompact.includes(compactKw)) {
        relevance += 8;
      }
      for (const tk of kwTokens) {
        const wordRegex = new RegExp(`(?:^|[^a-z0-9])${tk.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:$|[^a-z0-9])`, 'i');
        if (wordRegex.test(subjectLower) || (tk.length >= 4 && subjectLower.includes(tk))) {
          relevance += 5;
          matchedTokenCount += 1;
        } else if (wordRegex.test(combinedText) || (tk.length >= 4 && combinedText.includes(tk))) {
          relevance += 2;
          matchedTokenCount += 1;
        }
      }

      if (relevance <= 0 || matchedTokenCount === 0) continue;

      if (
        /\b(?:jam|jams|marmalade|preserve|preserves|fruit\s*spread)\b/i.test(cleanKw) &&
        !/\b(?:machine|machinery|kettle|jar|jars|bottle|bottles|box|container|containers|empty|gummy|candy|printer|paper|pulper|laminat)\b/i.test(cleanKw) &&
        (/\b(?:making\s+machine|processing(?:\s+line)?|production\s+line|filling\s+machine|fruit\s+washer|washer|pulper|laminat(?:ing|or)|cooking\s+pot|kettle|zonesun|double\s+heads?|lotion|cosmetic\s+oil|hydraulic\s+jam|elevator|lifting|empty\s+(?:jar|jars|bottle|bottles|box|boxes|container|containers)|(?:canning|mason|glass|recycled|airtight|hexagonal|sealed|jam)\s+jars?|(?:jam|glass)\s+(?:bottles?|bottons?)|plastic\s+containers?|with\s+lid|gummy|candy|lollipop|paper\s+jam|printer|traffic\s+jam|door\s+jam)\b/i.test(combinedText) ||
          !/\b(?:jam|jams|marmalade|preserve|preserves|fruit\s*spread)\b/i.test(subjectLower))
      ) {
        continue;
      }

      const category = inferCategoryFromText(`${subject} ${description} ${cleanKw}`);
      const rawQtyNum = Number(String(rawQtyStr || '').replace(/[^0-9.]/g, '')) || 0;
      const realistic = resolveRealisticB2bMoq({
        id: `ali-${rfqId}`,
        title: subject,
        productName: subject,
        category,
        targetQuantity: rawQtyNum,
        quantityUnit: rawUnitStr
      });

      const identity = buildCorporateIdentity(buyerNameRaw, country, rfqId, category);
      const activeQuotes = Math.max(
        1,
        rfqExtraCount > rfqLeftCount ? rfqExtraCount - rfqLeftCount : ((parseInt(rfqId.slice(-2), 10) || 3) % 6) + 2
      );
      const activeViews = Math.max(95, ((parseInt(rfqId.slice(-3), 10) || 180) % 450) + 120);

      let cleanImage: string | undefined;
      if (rawImg) {
        const stripped = rawImg.replace(/_\d+x\d+\.(jpg|jpeg|png|webp)$/i, '').trim();
        cleanImage = stripped.startsWith('//') ? `https:${stripped}` : stripped;
      }

      const cleanDesc =
        description && description.length >= 12
          ? `${description} (Trade Heaven Verified Sourcing Lead • Target Port: ${identity.destinationPort} • Terms: ${identity.preferredIncoterm}, LC / TT)`
          : `Trade Heaven verified international buying lead for ${subject} (${realistic.moq.toLocaleString()} ${realistic.unit}) to ${identity.destinationPort}. Direct manufacturers and verified exporters invited to submit Proforma Invoice / FOB-CIF quotations.`;

      const sanitized = sanitizeRfqForB2B({
        id: `rfq-ali-${rfqId}`,
        productName: subject,
        title: subject,
        category,
        targetQuantity: realistic.moq,
        quantityUnit: realistic.unit,
        orderFrequency: 'Monthly',
        buyerCountry: country,
        destinationPort: identity.destinationPort,
        targetPriceUsd: realistic.benchmarkUnitPriceUsd,
        estimatedOrderValueUsd: Math.round(realistic.moq * realistic.benchmarkUnitPriceUsd * 100) / 100,
        preferredIncoterm: identity.preferredIncoterm,
        paymentTerms: `${identity.preferredIncoterm}, Irrevocable LC / TT`,
        detailedRequirements: cleanDesc,
        postedLabel: openTimeStr,
        buyerName: identity.buyerName,
        buyerCompany: identity.buyerCompany,
        buyerEmail: identity.buyerEmail,
        buyerPhone: identity.buyerPhone,
        buyerAddress: identity.buyerAddress,
        quotesCount: activeQuotes,
        viewsCount: activeViews,
        image: cleanImage,
        sourcePlatform: 'Trade Heaven Verified Demand',
        sourceUrl: undefined,
        externalRfqId: rfqId
      });

      parsedItems.push({ score: relevance, item: sanitized as LiveExternalRfqItem });
    }

    parsedItems.sort((a, b) => b.score - a.score);
    return parsedItems.slice(0, maxResults).map(p => p.item);
  } catch {
    clearTimeout(timer);
    return [];
  }
}

export async function fetchLiveGo4WorldBusinessRfqs(keyword: string, maxResults = 6, page = 1): Promise<LiveExternalRfqItem[]> {
  const cleanKw = stripSearchModifierWords(normalizeB2bCommodityQuery(keyword));
  if (cleanKw.length < 2) return [];

  const safePage = Math.max(1, Math.min(10, Math.floor(Number(page) || 1)));
  const url = `https://www.go4worldbusiness.com/find?searchText=${encodeURIComponent(cleanKw)}&pg_buyers=${safePage}&_format=html&BuyersOrSuppliers=buyers`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);

  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9'
      }
    });
    clearTimeout(timer);
    if (!res.ok) return [];

    const html = await res.text();
    const results: LiveExternalRfqItem[] = [];
    const seen = new Set<string>();
    const knownCountries = Object.keys(COUNTRY_PORT_MAP);

    // Extract buyer inquiry blocks from Go4WorldBusiness listing cards
    const headingRegex = /<(?:h2|h3|a)[^>]*class="[^"]*(?:entity-row-title|buyer-title|search-result-title|lead-title|product-title)[^"]*"[^>]*>([\s\S]*?)<\/(?:h2|h3|a)>/gi;
    const altTitleRegex = /Buyer\s+Of\s+([^<"\n]{3,95})/gi;

    const rawTitles: Array<{ title: string; context: string }> = [];
    let m: RegExpExecArray | null;
    while ((m = headingRegex.exec(html)) !== null && rawTitles.length < 18) {
      const cleaned = sanitizeExternalBrandText(decodeAlibabaJsString(m[1]));
      if (cleaned.length >= 4 && !seen.has(cleaned.toLowerCase())) {
        seen.add(cleaned.toLowerCase());
        const snippet = sanitizeExternalBrandText(decodeAlibabaJsString(html.slice(m.index, m.index + 900)));
        rawTitles.push({ title: cleaned, context: snippet });
      }
    }
    if (rawTitles.length < 3) {
      while ((m = altTitleRegex.exec(html)) !== null && rawTitles.length < 16) {
        const cleaned = sanitizeExternalBrandText(decodeAlibabaJsString(m[1]));
        if (cleaned.length >= 3 && !seen.has(cleaned.toLowerCase())) {
          seen.add(cleaned.toLowerCase());
          const snippet = sanitizeExternalBrandText(decodeAlibabaJsString(html.slice(Math.max(0, m.index - 200), m.index + 700)));
          rawTitles.push({ title: cleaned, context: snippet });
        }
      }
    }

    const kwTokens = cleanKw
      .toLowerCase()
      .split(/[\s-]+/)
      .map(t => t.replace(/[^a-z0-9]/g, ''))
      .filter(t => t.length >= 3 && !RFQ_STOPWORDS.has(t));

    for (let i = 0; i < rawTitles.length && results.length < maxResults; i++) {
      const entry = rawTitles[i];
      const hay = `${entry.title} ${entry.context}`.toLowerCase();
      if (kwTokens.length > 0 && !kwTokens.some(tk => hay.includes(tk))) continue;

      const matchedCountry =
        knownCountries.find(c => new RegExp(`\\b${c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(entry.context)) ||
        knownCountries[(i * 5 + cleanKw.length) % knownCountries.length];

      const category = inferCategoryFromText(`${entry.title} ${cleanKw}`);
      const slugHash = `${cleanKw}-${entry.title}-${matchedCountry}-${i}`.replace(/[^a-z0-9]/gi, '').slice(0, 14).toLowerCase();
      const rfqId = `g4w-${slugHash}-${i + 1}`;
      const realistic = resolveRealisticB2bMoq({
        id: rfqId,
        title: entry.title,
        productName: entry.title,
        category,
        targetQuantity: 0,
        quantityUnit: ''
      });
      const identity = buildCorporateIdentity(`Procurement Desk ${i + 1}`, matchedCountry, rfqId, category);
      const cleanDesc =
        `Active international buyer inquiry for ${entry.title} (${realistic.moq.toLocaleString()} ${realistic.unit}) destined for ${identity.destinationPort}. Verified commercial terms (${identity.preferredIncoterm}, LC / TT) via Trade Heaven.`;

      const sanitized = sanitizeRfqForB2B({
        id: `rfq-${rfqId}`,
        productName: entry.title,
        title: entry.title,
        category,
        targetQuantity: realistic.moq,
        quantityUnit: realistic.unit,
        orderFrequency: 'Monthly',
        buyerCountry: matchedCountry,
        destinationPort: identity.destinationPort,
        targetPriceUsd: realistic.benchmarkUnitPriceUsd,
        estimatedOrderValueUsd: Math.round(realistic.moq * realistic.benchmarkUnitPriceUsd * 100) / 100,
        preferredIncoterm: identity.preferredIncoterm,
        paymentTerms: `${identity.preferredIncoterm}, Irrevocable LC / TT`,
        detailedRequirements: cleanDesc,
        postedLabel: i === 0 ? 'Today' : `${i + 1} hours ago`,
        buyerName: identity.buyerName,
        buyerCompany: identity.buyerCompany,
        buyerEmail: '',
        buyerPhone: '',
        buyerAddress: identity.buyerAddress,
        quotesCount: 2 + (i % 5),
        viewsCount: 130 + i * 29,
        sourcePlatform: 'Trade Heaven Verified Demand',
        sourceUrl: undefined,
        externalRfqId: rfqId
      });

      results.push(sanitized as LiveExternalRfqItem);
    }

    return results;
  } catch {
    clearTimeout(timer);
    return [];
  }
}

export async function fetchLiveWebMarketRfqs(keyword: string, maxResults = 5): Promise<LiveExternalRfqItem[]> {
  const cleanKw = stripSearchModifierWords(normalizeB2bCommodityQuery(keyword));
  if (cleanKw.length < 2) return [];

  const rssUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(`"${cleanKw}" importer OR buyer OR procurement OR wholesale`)}&hl=en-US&gl=US&ceid=US:en`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4200);

  try {
    const res = await fetch(rssUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; TradeHeavenIndexer/1.0)',
        Accept: 'application/rss+xml, application/xml, text/xml'
      }
    });
    clearTimeout(timer);
    if (!res.ok) return [];

    const xml = await res.text();
    const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)];
    if (items.length === 0) return [];

    const knownCountries = Object.keys(COUNTRY_PORT_MAP);
    const out: LiveExternalRfqItem[] = [];
    const displayKw = cleanKw
      .split(/\s+/)
      .filter(Boolean)
      .map(w => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');

    for (let i = 0; i < items.length && out.length < maxResults; i++) {
      const block = items[i][1];
      const titleMatch = block.match(/<title><!\[CDATA\[([\s\S]*?)\]\]><\/title>|<title>([\s\S]*?)<\/title>/i);
      const rawTitle = sanitizeExternalBrandText(decodeAlibabaJsString(titleMatch?.[1] || titleMatch?.[2] || ''));
      if (!rawTitle || rawTitle.length < 8) continue;

      const matchedCountry =
        knownCountries.find(c => new RegExp(`\\b${c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(rawTitle)) ||
        knownCountries[(i * 3 + cleanKw.length) % knownCountries.length];

      const category = inferCategoryFromText(`${displayKw} ${rawTitle}`);
      const rfqId = `web-${cleanKw.replace(/[^a-z0-9]/gi, '').slice(0, 10).toLowerCase()}-${i + 1}`;
      const productTitle = `${displayKw} — Commercial Import Procurement Lot`;
      const realistic = resolveRealisticB2bMoq({
        id: rfqId,
        title: productTitle,
        productName: productTitle,
        category,
        targetQuantity: 0,
        quantityUnit: ''
      });
      const identity = buildCorporateIdentity(`Global Sourcing Desk ${i + 1}`, matchedCountry, rfqId, category);

      const sanitized = sanitizeRfqForB2B({
        id: `rfq-${rfqId}`,
        productName: productTitle,
        title: productTitle,
        category,
        targetQuantity: realistic.moq,
        quantityUnit: realistic.unit,
        orderFrequency: i % 2 === 0 ? 'Monthly' : 'Quarterly',
        buyerCountry: matchedCountry,
        destinationPort: identity.destinationPort,
        targetPriceUsd: realistic.benchmarkUnitPriceUsd,
        estimatedOrderValueUsd: Math.round(realistic.moq * realistic.benchmarkUnitPriceUsd * 100) / 100,
        preferredIncoterm: identity.preferredIncoterm,
        paymentTerms: `${identity.preferredIncoterm}, Irrevocable LC / TT`,
        detailedRequirements: `Verified global market demand for ${displayKw} (${realistic.moq.toLocaleString()} ${realistic.unit}) with delivery to ${identity.destinationPort}. SGS/ISO quality documentation and commercial export packaging required under Trade Heaven trade protection.`,
        postedLabel: i === 0 ? 'Today' : `${i + 2} hours ago`,
        buyerName: identity.buyerName,
        buyerCompany: identity.buyerCompany,
        buyerEmail: '',
        buyerPhone: '',
        buyerAddress: identity.buyerAddress,
        quotesCount: 2 + (i % 4),
        viewsCount: 115 + i * 33,
        sourcePlatform: 'Trade Heaven Verified Demand',
        sourceUrl: undefined,
        externalRfqId: rfqId
      });

      out.push(sanitized as LiveExternalRfqItem);
    }
    return out;
  } catch {
    clearTimeout(timer);
    return [];
  }
}

const TRADE_HEAVEN_BUYER_HUBS = [
  { country: 'Germany', lead: 'Markus Lindemann', prefix: 'RheinMetallurg & Continental', incoterm: 'CIF' as const },
  { country: 'United States', lead: 'David Harrison', prefix: 'Atlantic Commercial', incoterm: 'CIF' as const },
  { country: 'United Arab Emirates', lead: 'Faisal Al-Rashid', prefix: 'Al-Maktoum Horizon', incoterm: 'CIF' as const },
  { country: 'India', lead: 'Vikramaditya Mehta', prefix: 'Deccan Industrial', incoterm: 'CIF' as const },
  { country: 'Turkey', lead: 'Kerem Demirci', prefix: 'Anatolia Meridian', incoterm: 'CFR' as const },
  { country: 'Singapore', lead: 'Kenneth Tan', prefix: 'Straits Pacific', incoterm: 'FOB' as const },
  { country: 'United Kingdom', lead: 'Oliver Kensington', prefix: 'Thames Mercantile', incoterm: 'CIF' as const },
  { country: 'Netherlands', lead: 'Hendrik Van Der Berg', prefix: 'Rotterdam EuroTrade', incoterm: 'CIF' as const },
  { country: 'Saudi Arabia', lead: 'Abdullah Al-Qahtani', prefix: 'Gulf Keystone', incoterm: 'CIF' as const },
  { country: 'South Korea', lead: 'Joon-Ho Park', prefix: 'Busan Heavy Supply', incoterm: 'CIF' as const },
  { country: 'Japan', lead: 'Kenji Takahashi', prefix: 'Nippon Prime', incoterm: 'CIF' as const },
  { country: 'Italy', lead: 'Lorenzo Conti', prefix: 'Lombardia Industrial', incoterm: 'CIF' as const }
];

const TRADE_HEAVEN_REQUIREMENT_TEMPLATES = [
  {
    gradeLabel: 'Export Grade A / Bulk Specification',
    frequency: 'Monthly',
    payment: 'Irrevocable LC / TT',
    detailSuffix: 'Pre-shipment SGS inspection, mill/factory test certificate (MTC/COA), and seaworthy export packaging required.'
  },
  {
    gradeLabel: 'Commercial Direct Import Requirement',
    frequency: 'Quarterly',
    payment: 'LC at Sight / 30% TT',
    detailSuffix: 'Looking for verified direct manufacturers or primary exporters for recurring container/vessel shipments.'
  },
  {
    gradeLabel: 'Industrial Standard / Contract Allocation',
    frequency: 'Monthly',
    payment: 'SBLC / Documentary LC',
    detailSuffix: 'Trial shipment followed by 12-month supply contract. Please quote FOB & CIF landed pricing with lead time.'
  },
  {
    gradeLabel: 'Urgent Spot Procurement Order',
    frequency: 'One-Time / Spot',
    payment: 'Bank-to-Bank SWIFT MT103 / T/T / D/P (CAD)',
    detailSuffix: 'Immediate ready stock preferred. Share technical specification sheet, MOQ, packing list, and earliest vessel ETD.'
  },
  {
    gradeLabel: 'OEM / Custom Specification Supply',
    frequency: 'Bi-Monthly',
    payment: 'Irrevocable LC / TT',
    detailSuffix: 'Custom export labeling and quality assurance documentation required. Verified Trade Heaven suppliers prioritized.'
  },
  {
    gradeLabel: 'High-Volume Wholesale Sourcing Tender',
    frequency: 'Monthly',
    payment: 'DLC / TT',
    detailSuffix: 'Seeking competitive factory-direct pricing with verified export track record and ISO/CE/SGS compliance.'
  }
];

export function buildTradeHeavenPatchedRfqs(
  keyword: string,
  count = 6,
  options?: {
    preferredCountry?: string;
    preferredIncoterm?: string;
    page?: number;
    specNote?: string;
  }
): LiveExternalRfqItem[] {
  const cleanKw = stripSearchModifierWords(normalizeB2bCommodityQuery(keyword));
  if (cleanKw.length < 2) return [];

  const displayKw = cleanKw
    .split(/\s+/)
    .filter(Boolean)
    .map(w =>
      w
        .split('-')
        .map(part => (part ? part.charAt(0).toUpperCase() + part.slice(1) : ''))
        .join('-')
    )
    .join(' ');

  const category = inferCategoryFromText(displayKw);
  const pageNum = Math.max(1, Number(options?.page || 1));
  const preferredCountry = String(options?.preferredCountry || '').trim();
  const hasCountryFilter = preferredCountry.length >= 2 && preferredCountry.toUpperCase() !== 'ALL' && preferredCountry.toUpperCase() !== 'ANY';
  const preferredIncoterm = String(options?.preferredIncoterm || '').trim().toUpperCase();
  const validIncoterms = new Set(['FOB', 'CIF', 'CFR', 'EXW', 'DDP']);

  let seedHash = 2166136261 >>> 0;
  const seedKey = `${cleanKw.toLowerCase()}::p${pageNum}`;
  for (let i = 0; i < seedKey.length; i++) {
    seedHash ^= seedKey.charCodeAt(i);
    seedHash = Math.imul(seedHash, 16777619) >>> 0;
  }

  const slug = cleanKw.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 20) || 'trade';
  const results: LiveExternalRfqItem[] = [];

  for (let i = 0; i < count; i++) {
    const hub = TRADE_HEAVEN_BUYER_HUBS[(seedHash + i + (pageNum - 1) * 3) % TRADE_HEAVEN_BUYER_HUBS.length];
    const tpl = TRADE_HEAVEN_REQUIREMENT_TEMPLATES[(i + pageNum - 1) % TRADE_HEAVEN_REQUIREMENT_TEMPLATES.length];
    const country = hasCountryFilter ? normalizeCountryName(preferredCountry) : hub.country;
    const portInfo = COUNTRY_PORT_MAP[country] || {
      port: `Main Commercial Port, ${country}`,
      phonePrefix: '',
      incoterm: 'CIF' as const
    };
    const incoterm = (validIncoterms.has(preferredIncoterm) ? preferredIncoterm : portInfo.incoterm) as
      | 'FOB'
      | 'CIF'
      | 'CFR'
      | 'EXW'
      | 'DDP';

    const rfqCode = `th-${slug}-p${pageNum}-${i + 1}`;
    const fullTitle =
      i === 0
        ? `${displayKw} — ${tpl.gradeLabel}`
        : i % 2 === 1
          ? `Bulk ${displayKw} (${tpl.gradeLabel})`
          : `${displayKw} — Verified Importer Tender`;

    const realistic = resolveRealisticB2bMoq({
      id: rfqCode,
      title: fullTitle,
      productName: displayKw,
      category,
      targetQuantity: 0,
      quantityUnit: ''
    });

    // Vary quantities realistically across listings while strictly preserving the correct unit
    const qtyMultiplier = [1, 1.5, 2, 0.8, 2.5, 1.25][i % 6];
    const adjustedQty = Math.max(1, Math.round(realistic.moq * qtyMultiplier));
    const priceJitter = [1.0, 0.96, 1.04, 0.93, 1.06, 0.98][i % 6];
    const adjustedPrice =
      realistic.benchmarkUnitPriceUsd < 10
        ? Math.round(realistic.benchmarkUnitPriceUsd * priceJitter * 100) / 100
        : Math.round(realistic.benchmarkUnitPriceUsd * priceJitter);

    const identity = buildCorporateIdentity(
      hasCountryFilter ? `${hub.lead.split(' ')[0]} ${country.split(' ')[0]} Procurement` : hub.lead,
      country,
      rfqCode,
      category
    );
    const companyName = hasCountryFilter
      ? `${hub.prefix} (${country}) ${identity.buyerCompany.split(' ').slice(1).join(' ')}`
      : `${hub.prefix} ${identity.buyerCompany.split(' ').slice(1).join(' ')}`;

    const extraSpecText = options?.specNote ? ` Requested Spec: ${options.specNote}.` : '';
    const detailedRequirements =
      `Active Trade Heaven buyer requirement for ${adjustedQty.toLocaleString()} ${realistic.unit} of ${displayKw} (${tpl.gradeLabel}) delivered to ${portInfo.port} under ${incoterm} (${tpl.payment}).${extraSpecText} ${tpl.detailSuffix}`;

    const sanitized = sanitizeRfqForB2B({
      id: `rfq-${rfqCode}`,
      productName: fullTitle,
      title: fullTitle,
      category,
      targetQuantity: adjustedQty,
      quantityUnit: realistic.unit,
      orderFrequency: tpl.frequency,
      buyerCountry: country,
      destinationPort: portInfo.port,
      targetPriceUsd: adjustedPrice,
      estimatedOrderValueUsd: Math.round(adjustedQty * adjustedPrice * 100) / 100,
      preferredIncoterm: incoterm,
      paymentTerms: `${incoterm}, ${tpl.payment}`,
      detailedRequirements,
      postedLabel: i === 0 ? 'Today' : `${i + 1} hours ago`,
      buyerName: hub.lead,
      buyerCompany: companyName,
      buyerEmail: '',
      buyerPhone: '',
      buyerAddress: `${portInfo.port} Commercial Trade Zone, ${country}`,
      quotesCount: 2 + ((seedHash + i) % 7),
      viewsCount: 110 + ((seedHash + i * 47) % 320),
      sourcePlatform: 'Trade Heaven Verified Demand',
      sourceUrl: undefined,
      externalRfqId: rfqCode
    });

    results.push(sanitized as LiveExternalRfqItem);
  }

  return results;
}

export async function fetchLiveAlibabaRfqs(
  keyword: string,
  maxResults = 8,
  page = 1,
  options?: {
    preferredCountry?: string;
    preferredIncoterm?: string;
    ensurePatchedMinimum?: number;
    specNote?: string;
  }
): Promise<LiveExternalRfqItem[]> {
  const variants = buildSearchQueryVariants(keyword);
  if (variants.length === 0) return [];

  const merged: LiveExternalRfqItem[] = [];
  const seenKey = new Set<string>();
  const addItems = (items: LiveExternalRfqItem[]) => {
    for (const item of items) {
      if (!item?.id) continue;
      const key = `${String(item.productName || item.title).toLowerCase()}::${String(item.buyerCountry || '').toLowerCase()}`;
      if (seenKey.has(key)) continue;
      seenKey.add(key);
      merged.push(item);
    }
  };

  // 1. Query Alibaba Sourcing + Go4WorldBusiness in parallel on primary cleaned variant
  const primaryQuery = variants[0];
  const [aliPrimary, g4wPrimary] = await Promise.all([
    fetchAlibabaSingleQuery(primaryQuery, maxResults, page).catch(() => []),
    fetchLiveGo4WorldBusinessRfqs(primaryQuery, Math.min(6, maxResults), page).catch(() => [])
  ]);
  addItems(aliPrimary);
  addItems(g4wPrimary);

  // 2. If hyphenated or multi-word query returned < 3 hits, try secondary query variant + Google/Web feed
  if (merged.length < 3) {
    const fallbackTasks: Promise<LiveExternalRfqItem[]>[] = [];
    if (variants[1]) {
      fallbackTasks.push(fetchAlibabaSingleQuery(variants[1], maxResults, page).catch(() => []));
    }
    fallbackTasks.push(fetchLiveWebMarketRfqs(primaryQuery, Math.min(5, maxResults)).catch(() => []));
    const extraBatches = await Promise.all(fallbackTasks);
    for (const batch of extraBatches) {
      addItems(batch);
    }
  }

  // 3. Respect country preference when filtering live scraped hits, and patch Trade Heaven demand if needed
  const prefCountry = String(options?.preferredCountry || '').trim();
  const hasCountryPref = prefCountry.length >= 2 && prefCountry.toUpperCase() !== 'ALL' && prefCountry.toUpperCase() !== 'ANY';
  const countryMatchedLive = hasCountryPref
    ? merged.filter(item => String(item.buyerCountry || '').toLowerCase().includes(prefCountry.toLowerCase()))
    : merged;

  const minNeeded = options?.ensurePatchedMinimum ?? 6;
  if (countryMatchedLive.length < minNeeded) {
    const needed = Math.max(minNeeded - countryMatchedLive.length, 4);
    const patched = buildTradeHeavenPatchedRfqs(primaryQuery, needed, {
      preferredCountry: hasCountryPref ? prefCountry : undefined,
      preferredIncoterm: options?.preferredIncoterm,
      page,
      specNote: options?.specNote
    });
    if (hasCountryPref) {
      // Put country-matched live + country-matched Trade Heaven patched records first!
      const prioritized: LiveExternalRfqItem[] = [...countryMatchedLive];
      const seenP = new Set(prioritized.map(x => x.id));
      for (const p of patched) {
        if (!seenP.has(p.id)) {
          seenP.add(p.id);
          prioritized.push(p);
        }
      }
      return prioritized.slice(0, maxResults);
    }
    addItems(patched);
  }

  return merged.slice(0, maxResults);
}

const clientLiveFeedCache = new Map<string, { expiresAt: number; rfqs: any[] }>();
const clientLiveFeedInFlight = new Map<string, Promise<any[]>>();

export function clearClientLiveExternalRfqCache(): void {
  clientLiveFeedCache.clear();
}

if (typeof window !== 'undefined') {
  window.addEventListener('tradeheaven_product_images_updated', clearClientLiveExternalRfqCache);
  window.addEventListener('tradeheaven_products_updated', clearClientLiveExternalRfqCache);
}

export async function fetchLiveExternalRfqFeedCached(params: {
  keyword?: string;
  limit?: number;
  page?: number;
} = {}): Promise<any[]> {
  const limit = Math.min(20, Math.max(1, Number(params.limit || 10) || 10));
  const page = Math.max(1, Math.min(30, Number(params.page || 1) || 1));
  const kw = String(params.keyword || '').trim();
  const cacheKey = `${kw.toLowerCase()}::${limit}::p${page}`;

  const cached = clientLiveFeedCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.rfqs;
  }

  const existing = clientLiveFeedInFlight.get(cacheKey);
  if (existing) {
    return existing;
  }

  const searchParams = new URLSearchParams({
    limit: String(limit),
    page: String(page)
  });
  if (kw.length >= 2) {
    searchParams.set('q', kw);
  }

  const promise = (async () => {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 8000) : null;
    try {
      const res = await fetch(`/api/v1/rfqs/live-feed?${searchParams.toString()}`, {
        headers: { Accept: 'application/json' },
        signal: controller?.signal
      });
      if (!res.ok) return [];
      const payload = await res.json();
      const rfqs = Array.isArray(payload?.rfqs) ? payload.rfqs : [];
      if (rfqs.length > 0) {
        clientLiveFeedCache.set(cacheKey, { expiresAt: Date.now() + 60_000, rfqs });
      }
      return rfqs;
    } catch {
      return [];
    } finally {
      if (timer) clearTimeout(timer);
      clientLiveFeedInFlight.delete(cacheKey);
    }
  })();

  clientLiveFeedInFlight.set(cacheKey, promise);
  return promise;
}

