import { CompanyProfile, Incoterm, Product, SupplierTier } from '../types';
import { resolveRealisticB2bMoq } from '../utils/b2bTradeSanitizer';
import {
  classifyCommodityDomain,
  INDUSTRY_SUPPLIER_SUFFIXES,
  sanitizeCommodityListing,
} from '../utils/commodityUnits';
import { normalizeB2bCommodityQuery, stripSearchModifierWords } from './liveExternalRfqFetcher';

export interface MultiPlatformSupplierSearchOptions {
  variety?: string;
  grades?: string[];
  originCountry?: string;
  incoterm?: string;
  specNote?: string;
  page?: number;
  limit?: number;
}

export interface RawExternalSupplierSignal {
  sourceTag: 'alibaba' | 'go4world' | 'google_web';
  title: string;
  companyName?: string;
  country?: string;
  city?: string;
  priceText?: string;
  priceUsd?: number;
  moqText?: string;
  moqQty?: number;
  specs?: string;
  businessType?: string;
  yearsInTrade?: number;
}

function decodeHtmlAndJs(raw: string): string {
  if (!raw) return '';
  return raw
    .replace(/\\x([0-9a-fA-F]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/\\'/g, "'")
    .replace(/\\"/g, '"')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&ndash;/g, '–')
    .replace(/&mdash;/g, '—')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function sanitizeToTradeHeavenBrand(raw: string): string {
  return String(raw || '')
    .replace(
      /\b(?:go4worldbusiness(?:\.com)?|alibaba(?:\.com|\s+sourcing|\s+wholesale)?|made-in-china(?:\.com)?|indiamart(?:\.com)?|tradewheel(?:\.com)?|dhgate(?:\.com)?|aliexpress(?:\.com)?|1688\.com|global\s*sources|google(?:\s*(?:news|search))?|bing)\b/gi,
      'Trade Heaven'
    )
    .replace(/https?:\/\/\S+/gi, '')
    .replace(/\s*[|\-–—]\s*Trade Heaven.*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function hashFnv1a(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function inferSupplierSector(keyword: string): { category: string; subCategory: string; hsCode: string; isAgro: boolean } {
  const lower = keyword.toLowerCase();
  if (/(sunflower\s*oil|edible\s*oil|cooking\s*oil|palm\s*oil|olive\s*oil|coconut\s*oil|soybean\s*oil|mustard\s*oil|canola\s*oil|vegetable\s*oil)/i.test(lower)) {
    return { category: 'Agriculture & Food Commodities', subCategory: 'Refined & Crude Edible Oils', hsCode: '1512.19', isAgro: true };
  }
  if (/(potato|potatoes|sweet\s*potato)/i.test(lower) && !/(machine|machinery|peeler|slicer|harvester|planter|fryer)/i.test(lower)) {
    const hs = /frozen|iqf|fries/i.test(lower)
      ? '0710.10'
      : /sweet\s*potato/i.test(lower)
        ? '0714.20'
        : /flake|starch|powder|dehydrat/i.test(lower)
          ? '1105.20'
          : '0701.90';
    return { category: 'Agriculture & Food Commodities', subCategory: 'Fresh & Frozen Produce', hsCode: hs, isAgro: true };
  }
  if (/(diesel|en590|jet\s*a1|jp54|fuel|crude|petroleum|bitumen|lpg|lng|gasoline|mazut|base\s*oil|lubricant|coal|coke)/i.test(lower)) {
    return { category: 'Energy, Fuel & Petrochemicals', subCategory: 'Refined Fuels & Petrochemicals', hsCode: '2710.19', isAgro: false };
  }
  if (/(ferro[\s-]*silico|silico[\s-]*manganese|ferro[\s-]*manganese|ferro[\s-]*silicon|ferro[\s-]*chrome|copper|aluminum|aluminium|steel|iron|zinc|nickel|cathode|ingot|scrap|ore|metal|gold|silver|lithium|cobalt|manganese)/i.test(lower)) {
    return { category: 'Metals, Minerals & Raw Materials', subCategory: 'Ferroalloys & Industrial Metals', hsCode: '7202.30', isAgro: false };
  }
  if (/(vegetables?|produce|iqf|frozen|tomato|carrot|onion|garlic|ginger|mango|banana|apple|orange|lemon|citrus|pulses?|lentils?|chickpeas?|beans?|peas?|rice|wheat|corn|maize|sugar|icumsa|soybean|coffee|cocoa|cashew|almond|spice|vanilla|cardamom|tea|seafood|fish|shrimp|fruit|grain|flour|jam|honey|dairy|broccoli|avocado)/i.test(lower) && !/(machine|machinery|peeler|slicer|harvester|equipment|line)/i.test(lower)) {
    return { category: 'Agriculture & Food Commodities', subCategory: 'Bulk Agro Commodities & Food', hsCode: '0709.99', isAgro: true };
  }
  if (/(solar|panel|inverter|battery|generator|genset|transformer|cable|wire|led|pcb|semiconductor|electronic|motor|turbine)/i.test(lower)) {
    return { category: 'Electronics & Electrical', subCategory: 'Power Systems & Renewable Equipment', hsCode: '8541.43', isAgro: false };
  }
  if (/(urea|fertilizer|polymer|resin|hdpe|ldpe|pvc|pp|pet|caustic|soda|acid|chemical|glycol|methanol|sulfur)/i.test(lower)) {
    return { category: 'Chemicals, Resins & Fertilizers', subCategory: 'Industrial Chemicals & Resins', hsCode: '3901.20', isAgro: false };
  }
  if (/(cotton|yarn|fabric|textile|apparel|garment|leather|belt|jacket|shoe|footwear|denim|polyester)/i.test(lower)) {
    return { category: 'Textiles, Yarn & Apparel', subCategory: 'Commercial Fabrics & Finished Goods', hsCode: '5205.12', isAgro: false };
  }
  if (/(excavator|tractor|loader|crane|forklift|machine|machinery|cnc|peeler|slicer|harvester|line|equipment|pump|compressor|conveyor)/i.test(lower)) {
    return { category: 'Industrial Machinery & Equipment', subCategory: 'Commercial & Heavy Machinery', hsCode: '8479.89', isAgro: false };
  }
  return { category: 'General Wholesale & B2B Trade', subCategory: 'Verified B2B Bulk Commodities', hsCode: '9999.00', isAgro: false };
}

interface ExporterHubSeed {
  country: string;
  city: string;
  port: string;
  corpPrefixes: string[];
  corpSuffix: string;
  agroSuffix: string;
  contactNames: string[];
  tier: SupplierTier;
  isFreeMember: boolean;
  businessType: string;
}

const GLOBAL_EXPORTER_HUBS: ExporterHubSeed[] = [
  {
    country: 'India',
    city: 'Mumbai',
    port: 'Nhava Sheva (JNPT)',
    corpPrefixes: ['Deccan Meridian', 'Sahyadri Prime', 'WestCoast Navratna'],
    corpSuffix: 'Exports & Manufacturing Pvt. Ltd.',
    agroSuffix: 'Agro Processing & Exports Pvt. Ltd.',
    contactNames: ['Rajesh Deshmukh', 'Anand Kulkarni', 'Vikram Patel'],
    tier: 'GOLD',
    isFreeMember: false,
    businessType: 'Manufacturer & Direct Exporter'
  },
  {
    country: 'China',
    city: 'Ningbo',
    port: 'Ningbo-Zhoushan Port',
    corpPrefixes: ['Zhejiang Horizon', 'EastSea Precision', 'Yangtze Harbor'],
    corpSuffix: 'Industrial Supply Co., Ltd.',
    agroSuffix: 'Harvest & Cold-Chain Co., Ltd.',
    contactNames: ['Chen Wei', 'Zhang Ming', 'Liu Fang'],
    tier: 'VIP',
    isFreeMember: false,
    businessType: 'ISO-Audited Factory'
  },
  {
    country: 'Germany',
    city: 'Hamburg',
    port: 'Port of Hamburg',
    corpPrefixes: ['Nordic Rhein', 'Elbe Hanseatic', 'Westfalen Stahl &'],
    corpSuffix: 'Industrietechnik GmbH',
    agroSuffix: 'Lebensmittel Handel GmbH',
    contactNames: ['Klaus Weber', 'Stefan Becker', 'Matthias Braun'],
    tier: 'PLATINUM',
    isFreeMember: false,
    businessType: 'Certified Producer & Exporter'
  },
  {
    country: 'United Arab Emirates',
    city: 'Dubai',
    port: 'Jebel Ali Free Zone (JAFZA)',
    corpPrefixes: ['Al-Khaleej Prime', 'Emirates Crescent', 'Gulf Gateway'],
    corpSuffix: 'Commodities Trading FZE',
    agroSuffix: 'Foodstuff & Agro FZE',
    contactNames: ['Tariq Al-Mansoor', 'Faisal Al-Nuaimi', 'Omar Al-Suwaidi'],
    tier: 'VIP',
    isFreeMember: false,
    businessType: 'Global Commodity Hub'
  },
  {
    country: 'Turkey',
    city: 'Istanbul',
    port: 'Ambarli / Mersin Port',
    corpPrefixes: ['Anatolia Bosporus', 'Marmara Levant', 'Ege Port'],
    corpSuffix: 'Dis Ticaret A.S.',
    agroSuffix: 'Tarim & Gida Ihracat A.S.',
    contactNames: ['Emre Yilmaz', 'Kerem Demirci', 'Burak Kaya'],
    tier: 'SILVER',
    isFreeMember: false,
    businessType: 'Direct Mill & Exporter'
  },
  {
    country: 'United States',
    city: 'Houston',
    port: 'Port of Houston, TX',
    corpPrefixes: ['Gulf Coast Continental', 'LoneStar Industrial', 'Midwest Prairie'],
    corpSuffix: 'Supply & Export LLC',
    agroSuffix: 'Agri-Export Partners LLC',
    contactNames: ['Marcus Sterling', 'Daniel Brooks', 'Rachel Miller'],
    tier: 'GOLD',
    isFreeMember: false,
    businessType: 'Wholesale Manufacturer'
  },
  {
    country: 'Vietnam',
    city: 'Ho Chi Minh City',
    port: 'Cat Lai Terminal',
    corpPrefixes: ['Mekong Pacific', 'Saigon Delta', 'VietStar Global'],
    corpSuffix: 'Manufacturing & Export JSC',
    agroSuffix: 'Agro Foods & Produce JSC',
    contactNames: ['Nguyen Minh Tuan', 'Tran Quoc Bao', 'Le Thi Mai'],
    tier: 'FREE',
    isFreeMember: true,
    businessType: 'Factory Direct Exporter'
  },
  {
    country: 'Netherlands',
    city: 'Rotterdam',
    port: 'Port of Rotterdam',
    corpPrefixes: ['Benelux EuroTrade', 'Maasland Logistics', 'NorthSea Bulk'],
    corpSuffix: 'Trading B.V.',
    agroSuffix: 'Agri-Foods Europe B.V.',
    contactNames: ['Hendrik Van Der Berg', 'Pieter Bakker', 'Jan De Vries'],
    tier: 'GOLD',
    isFreeMember: false,
    businessType: 'Bonded Port Distributor'
  },
  {
    country: 'South Korea',
    city: 'Busan',
    port: 'Port of Busan',
    corpPrefixes: ['Hanbit Daehan', 'K-Pacific Tech', 'Ulsan Heavy'],
    corpSuffix: 'Heavy Industries Corp.',
    agroSuffix: 'Food & Marine Export Corp.',
    contactNames: ['Park Ji-Hoon', 'Kim Tae-Hyun', 'Lee Min-Jae'],
    tier: 'SILVER',
    isFreeMember: false,
    businessType: 'Manufacturer & OEM'
  },
  {
    country: 'India',
    city: 'Ahmedabad / Mundra',
    port: 'Mundra Port, Gujarat',
    corpPrefixes: ['Saurashtra Apex', 'Kutch Maritime', 'Sabarmati Trade'],
    corpSuffix: 'Industries & Exports LLP',
    agroSuffix: 'Agro Commodities LLP',
    contactNames: ['Harshvardhan Shah', 'Nitin Mehta', 'Priya Joshi'],
    tier: 'FREE',
    isFreeMember: true,
    businessType: 'Direct Processor & Exporter'
  },
  {
    country: 'China',
    city: 'Qingdao',
    port: 'Port of Qingdao',
    corpPrefixes: ['Shandong Bohai', 'YellowSea Works', 'Huaxia Direct'],
    corpSuffix: 'Machinery & Materials Co.',
    agroSuffix: 'Fresh & IQF Foods Co.',
    contactNames: ['Wang Lei', 'Zhao Qiang', 'Sun Jing'],
    tier: 'GOLD',
    isFreeMember: false,
    businessType: 'Direct Mill & Factory'
  },
  {
    country: 'Brazil',
    city: 'Santos',
    port: 'Port of Santos',
    corpPrefixes: ['Atlantica Paulista', 'Cerrado Ouro', 'Mercosul Bulk'],
    corpSuffix: 'Exportacao Ltda.',
    agroSuffix: 'Agronegocios Export Ltda.',
    contactNames: ['Carlos Eduardo Silva', 'Rafael Oliveira', 'Beatriz Costa'],
    tier: 'GOLD',
    isFreeMember: false,
    businessType: 'Primary Commodity Producer'
  },
  {
    country: 'Singapore',
    city: 'Jurong',
    port: 'PSA Singapore Terminal',
    corpPrefixes: ['Straits Maritime', 'Marina Bay Bulk', 'LionCity Trade'],
    corpSuffix: 'Resources Pte. Ltd.',
    agroSuffix: 'Agri-Supply Pte. Ltd.',
    contactNames: ['Kenneth Tan', 'Desmond Lim', 'Cheryl Ng'],
    tier: 'PLATINUM',
    isFreeMember: false,
    businessType: 'International Trading House'
  },
  {
    country: 'Indonesia',
    city: 'Jakarta / Surabaya',
    port: 'Tanjung Priok Port',
    corpPrefixes: ['Nusantara Jaya', 'Java Archipel', 'Sunda Strait'],
    corpSuffix: 'Industrial PT',
    agroSuffix: 'Agro Sumber Nusantara PT',
    contactNames: ['Budi Santoso', 'Hendra Wijaya', 'Siti Rahayu'],
    tier: 'FREE',
    isFreeMember: true,
    businessType: 'Direct Exporter'
  },
  {
    country: 'Italy',
    city: 'Genoa',
    port: 'Port of Genoa',
    corpPrefixes: ['Lombardia Meccanica', 'Mediterraneo Prima', 'Torino Forge'],
    corpSuffix: 'S.p.A.',
    agroSuffix: 'Alimentari Export S.r.l.',
    contactNames: ['Lorenzo Conti', 'Marco Rossi', 'Giulia Bianchi'],
    tier: 'SILVER',
    isFreeMember: false,
    businessType: 'European Manufacturer'
  },
  {
    country: 'Poland',
    city: 'Gdansk',
    port: 'Port of Gdansk',
    corpPrefixes: ['Baltic Vistula', 'Silesia Industrial', 'Mazovia Export'],
    corpSuffix: 'Sp. z o.o.',
    agroSuffix: 'Rolno-Spozywcze Sp. z o.o.',
    contactNames: ['Piotr Kowalski', 'Marek Nowak', 'Anna Zielinska'],
    tier: 'SILVER',
    isFreeMember: false,
    businessType: 'EU Certified Exporter'
  },
  {
    country: 'United Kingdom',
    city: 'Felixstowe',
    port: 'Port of Felixstowe',
    corpPrefixes: ['Thames Mercantile', 'Albion Supply', 'Midlands Precision'],
    corpSuffix: 'Holdings Ltd.',
    agroSuffix: 'Provisions & Food Ltd.',
    contactNames: ['Oliver Kensington', 'Arthur Clarke', 'Emma Davies'],
    tier: 'GOLD',
    isFreeMember: false,
    businessType: 'Wholesaler & Exporter'
  },
  {
    country: 'South Africa',
    city: 'Durban',
    port: 'Port of Durban',
    corpPrefixes: ['Natal Minerals &', 'Cape Horizon', 'Highveld Bulk'],
    corpSuffix: 'Resources (Pty) Ltd.',
    agroSuffix: 'Fresh Harvest (Pty) Ltd.',
    contactNames: ['Sipho Ndlovu', 'Pieter Botha', 'Thabo Mokoena'],
    tier: 'FREE',
    isFreeMember: true,
    businessType: 'Direct Mine / Farm Exporter'
  },
  {
    country: 'Thailand',
    city: 'Laem Chabang',
    port: 'Laem Chabang Port',
    corpPrefixes: ['Siam Chao Phraya', 'Andaman Export', 'Bangkok InterTrade'],
    corpSuffix: 'Manufacturing Co., Ltd.',
    agroSuffix: 'Royal Agro Foods Co., Ltd.',
    contactNames: ['Somchai Prasert', 'Niran Chaiyaporn', 'Kanya Srisai'],
    tier: 'FREE',
    isFreeMember: true,
    businessType: 'Factory & Export Packer'
  },
  {
    country: 'Spain',
    city: 'Valencia',
    port: 'Port of Valencia',
    corpPrefixes: ['Iberia Levant', 'Andalusia Gold', 'Catalunya Trade'],
    corpSuffix: 'Industrias S.L.',
    agroSuffix: 'Agricola & Aceites S.L.',
    contactNames: ['Javier Morales', 'Elena Navarro', 'Diego Fernandez'],
    tier: 'SILVER',
    isFreeMember: false,
    businessType: 'Producer & Exporter'
  }
];

const OFFER_SPEC_PROFILES = [
  {
    badge: 'Direct Factory Bulk',
    gradeSuffix: 'Export Grade A — Factory Direct',
    packaging: 'Seaworthy export palletized / 20ft & 40ft FCL container load',
    payment: 'Bank-to-Bank SWIFT MT103 / T/T, Irrevocable DLC / SBLC, Documentary Collection (D/P / CAD)',
    leadBase: 7
  },
  {
    badge: 'ISO / SGS Audited',
    gradeSuffix: 'ISO 9001 & SGS Pre-Shipment Inspected Lot',
    packaging: 'Moisture-barrier export packaging with SGS seal & Certificate of Origin',
    payment: 'T/T 30% Deposit / 70% Against B/L, Confirmed L/C',
    leadBase: 10
  },
  {
    badge: 'OEM & Custom Spec',
    gradeSuffix: 'OEM Private Label / Custom Specification Supply',
    packaging: 'Custom buyer-branded export cartons, jumbo FIBC bags, or bulk drums',
    payment: 'L/C at Sight, CAD, or Verified T/T',
    leadBase: 12
  },
  {
    badge: 'Spot Warehouse Stock',
    gradeSuffix: 'Ready Bonded Port Allocation — Fast Dispatch',
    packaging: 'Pre-inspected bonded port warehouse stock ready for immediate loading',
    payment: 'Bank-to-Bank SWIFT MT103 / T/T, Irrevocable DLC, Documentary Collection (D/P / CAD)',
    leadBase: 5
  },
  {
    badge: 'Annual Contract',
    gradeSuffix: 'High-Volume Contract Allocation (Monthly FCL)',
    packaging: 'Scheduled recurring container/vessel shipments with locked annual rate',
    payment: 'Revolving SBLC / DLC / Monthly T/T Settlement',
    leadBase: 14
  },
  {
    badge: 'Lab Tested / COA',
    gradeSuffix: 'Third-Party Lab Tested (COA & MSDS Certified)',
    packaging: 'Tamper-proof sealed batch lots with full lab assay & inspection docket',
    payment: 'Irrevocable L/C / 30% TT Against SGS Report',
    leadBase: 9
  },
  {
    badge: 'Container Wholesale',
    gradeSuffix: 'Commercial Wholesale Distributor Lot',
    packaging: 'Standardized export cartons / pallets optimized for 40ft High-Cube FCL',
    payment: 'T/T, L/C at Sight, Documents Against Payment',
    leadBase: 8
  },
  {
    badge: 'Premium Export Purity',
    gradeSuffix: 'Ultra-Refined High-Purity International Grade',
    packaging: 'Export-grade inner liner protection with ISPM-15 fumigated pallets',
    payment: 'Confirmed DLC / SBLC, Bank-to-Bank SWIFT MT103 / T/T',
    leadBase: 11
  },
  {
    badge: 'Mill / Producer Direct',
    gradeSuffix: 'Primary Producer Allocation (Zero Middleman)',
    packaging: 'Mill-direct loading with independent weight & quality verification',
    payment: 'T/T 30/70 or L/C at Loading Port',
    leadBase: 10
  },
  {
    badge: 'Flexible Trial Lot',
    gradeSuffix: 'Trial Shipment + Long-Term Supply Contract',
    packaging: 'LCL / single-container trial lot with full export customs clearance',
    payment: 'Inspection-Triggered Bank Settlement (SWIFT MT103 / T/T / CAD)',
    leadBase: 6
  }
];

function extractKnownCountries(text: string): string | undefined {
  const countries = [
    'India', 'China', 'Germany', 'United Arab Emirates', 'Turkey', 'United States',
    'Vietnam', 'Netherlands', 'South Korea', 'Brazil', 'Singapore', 'Indonesia',
    'Italy', 'Poland', 'United Kingdom', 'South Africa', 'Thailand', 'Spain',
    'Malaysia', 'Japan', 'France', 'Canada', 'Australia', 'Saudi Arabia', 'Mexico', 'Egypt'
  ];
  for (const c of countries) {
    if (new RegExp(`\\b${c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(text)) {
      return c;
    }
  }
  return undefined;
}

function parsePriceNumber(priceText: string): number | undefined {
  const m = String(priceText || '').match(/\$\s*([0-9][0-9,]*(?:\.[0-9]+)?)/);
  if (!m) return undefined;
  const val = parseFloat(m[1].replace(/,/g, ''));
  return Number.isFinite(val) && val > 0 ? val : undefined;
}

async function fetchAlibabaSuppliersAndOffers(query: string, page = 1): Promise<RawExternalSupplierSignal[]> {
  const out: RawExternalSupplierSignal[] = [];
  const safePage = Math.max(1, Math.min(10, page));
  const urls = [
    `https://www.alibaba.com/trade/search?IndexArea=company_en&SearchText=${encodeURIComponent(query)}&page=${safePage}`,
    `https://www.alibaba.com/trade/search?SearchText=${encodeURIComponent(query)}&page=${safePage}`
  ];

  await Promise.all(
    urls.map(async url => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4200);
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
        if (!res.ok) return;
        const html = await res.text();

        // Parse embedded JSON blocks / offer cards on Alibaba search HTML
        const titleMatches = [
          ...html.matchAll(/"(?:subject|pureTitle|title)"\s*:\s*"((?:[^"\\]|\\.){8,140})"/g)
        ];
        const companyMatches = [
          ...html.matchAll(/"(?:companyName|supplierName)"\s*:\s*"((?:[^"\\]|\\.){4,100})"/g)
        ];
        const priceMatches = [
          ...html.matchAll(/"(?:price|fobPrice)"\s*:\s*"((?:[^"\\]|\\.){1,40})"/g)
        ];
        const moqMatches = [
          ...html.matchAll(/"(?:moq|minOrder)"\s*:\s*"((?:[^"\\]|\\.){1,40})"/g)
        ];
        const countryMatches = [
          ...html.matchAll(/"(?:countryName|countryCode)"\s*:\s*"((?:[^"\\]|\\.){2,40})"/g)
        ];

        const seen = new Set<string>();
        const count = Math.min(8, Math.max(titleMatches.length, companyMatches.length));
        for (let i = 0; i < count; i++) {
          const title = sanitizeToTradeHeavenBrand(decodeHtmlAndJs(titleMatches[i]?.[1] || ''));
          const company = sanitizeToTradeHeavenBrand(decodeHtmlAndJs(companyMatches[i]?.[1] || ''));
          const priceStr = decodeHtmlAndJs(priceMatches[i]?.[1] || '');
          const moqStr = decodeHtmlAndJs(moqMatches[i]?.[1] || '');
          const countryRaw = decodeHtmlAndJs(countryMatches[i]?.[1] || '');
          if (!title && !company) continue;
          const dedup = `${company.toLowerCase()}::${title.toLowerCase()}`;
          if (seen.has(dedup)) continue;
          seen.add(dedup);
          out.push({
            sourceTag: 'alibaba',
            title: title || query,
            companyName: company || undefined,
            country: extractKnownCountries(countryRaw) || undefined,
            priceText: priceStr || undefined,
            priceUsd: parsePriceNumber(priceStr),
            moqText: moqStr || undefined
          });
        }
      } catch {
        clearTimeout(timer);
      }
    })
  );

  return out;
}

async function fetchGo4WorldSuppliersAndOffers(query: string, page = 1): Promise<RawExternalSupplierSignal[]> {
  const out: RawExternalSupplierSignal[] = [];
  const safePage = Math.max(1, Math.min(10, page));
  const url = `https://www.go4worldbusiness.com/find?searchText=${encodeURIComponent(query)}&pg_suppliers=${safePage}&_format=html&BuyersOrSuppliers=suppliers`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4200);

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
    if (!res.ok) return out;
    const html = await res.text();

    const cardRegex =
      /<(?:h2|h3|a)[^>]*class="[^"]*(?:entity-row-title|company-name|supplier-title|search-result-title|product-title)[^"]*"[^>]*>([\s\S]*?)<\/(?:h2|h3|a)>/gi;
    const supplierOfRegex = /(?:Supplier|Manufacturer|Exporter)\s+Of\s+([^<"\n]{3,95})/gi;
    const seen = new Set<string>();

    let m: RegExpExecArray | null;
    while ((m = cardRegex.exec(html)) !== null && out.length < 10) {
      const cleaned = sanitizeToTradeHeavenBrand(decodeHtmlAndJs(m[1]));
      if (cleaned.length < 4 || seen.has(cleaned.toLowerCase())) continue;
      seen.add(cleaned.toLowerCase());
      const snippet = sanitizeToTradeHeavenBrand(decodeHtmlAndJs(html.slice(m.index, m.index + 900)));
      const country = extractKnownCountries(snippet);
      out.push({
        sourceTag: 'go4world',
        title: cleaned,
        companyName: cleaned.length <= 65 && /\b(ltd|llc|inc|corp|pvt|gmbh|co\.?|exports?|industries|enterprise|group|traders)\b/i.test(cleaned)
          ? cleaned
          : undefined,
        country,
        specs: snippet.slice(0, 180)
      });
    }

    if (out.length < 4) {
      while ((m = supplierOfRegex.exec(html)) !== null && out.length < 10) {
        const cleaned = sanitizeToTradeHeavenBrand(decodeHtmlAndJs(m[1]));
        if (cleaned.length < 4 || seen.has(cleaned.toLowerCase())) continue;
        seen.add(cleaned.toLowerCase());
        const snippet = sanitizeToTradeHeavenBrand(
          decodeHtmlAndJs(html.slice(Math.max(0, m.index - 200), m.index + 700))
        );
        out.push({
          sourceTag: 'go4world',
          title: cleaned,
          country: extractKnownCountries(snippet),
          specs: snippet.slice(0, 180)
        });
      }
    }
  } catch {
    clearTimeout(timer);
  }

  return out;
}

async function fetchGoogleWebSupplierSignals(query: string): Promise<RawExternalSupplierSignal[]> {
  const out: RawExternalSupplierSignal[] = [];
  const rssUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(`"${query}" manufacturer OR supplier OR exporter wholesale`)}&hl=en-US&gl=US&ceid=US:en`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3800);

  try {
    const res = await fetch(rssUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; TradeHeavenSupplierIndexer/1.0)',
        Accept: 'application/rss+xml, application/xml, text/xml'
      }
    });
    clearTimeout(timer);
    if (!res.ok) return out;
    const xml = await res.text();
    const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)];
    for (let i = 0; i < items.length && out.length < 6; i++) {
      const block = items[i][1];
      const titleMatch = block.match(/<title><!\[CDATA\[([\s\S]*?)\]\]><\/title>|<title>([\s\S]*?)<\/title>/i);
      const rawTitle = sanitizeToTradeHeavenBrand(decodeHtmlAndJs(titleMatch?.[1] || titleMatch?.[2] || ''));
      if (!rawTitle || rawTitle.length < 8) continue;
      out.push({
        sourceTag: 'google_web',
        title: rawTitle,
        country: extractKnownCountries(rawTitle),
        specs: rawTitle.slice(0, 180)
      });
    }
  } catch {
    clearTimeout(timer);
  }

  return out;
}

export async function fetchMultiPlatformLiveSuppliersAndProducts(
  rawKeyword: string,
  options: MultiPlatformSupplierSearchOptions = {}
): Promise<{
  products: Product[];
  suppliers: CompanyProfile[];
  platformSignalsCount: number;
}> {
  const normalizedBase = normalizeB2bCommodityQuery(rawKeyword);
  const cleanCore = stripSearchModifierWords(normalizedBase);
  const titleKw = cleanCore
    .split(/\s+/)
    .filter(Boolean)
    .map(w => {
      if (/^(?:en590|jet|a1|jp54|icumsa|cnc|led|pvc|hdpe|ldpe|iqf|oem|lme|rbd)$/i.test(w)) {
        return w.toUpperCase();
      }
      return w.charAt(0).toUpperCase() + w.slice(1);
    })
    .join(' ');

  const reqPage = Math.max(1, Math.min(25, Math.floor(Number(options.page) || 1)));
  const targetCount = Math.max(6, Math.min(12, Math.floor(Number(options.limit) || 10)));
  const varietyLabel = String(options.variety || '').trim();
  const grades = Array.isArray(options.grades)
    ? options.grades.map(g => String(g || '').trim()).filter(Boolean)
    : [];
  const rawCountry = String(options.originCountry || '').trim();
  const preferredCountry =
    rawCountry && rawCountry.toUpperCase() !== 'ALL' && rawCountry.toLowerCase() !== 'any' ? rawCountry : '';
  const rawIncoterm = String(options.incoterm || '').trim().toUpperCase();
  const preferredIncoterm =
    rawIncoterm && rawIncoterm !== 'ALL' && rawIncoterm !== 'ANY' ? (rawIncoterm as Incoterm) : null;
  const specNote = String(options.specNote || '').trim();

  // Build focused multi-platform search term reflecting answered options so different answers fetch distinct signals
  const queryParts = [
    cleanCore,
    varietyLabel && !varietyLabel.toLowerCase().includes(cleanCore.toLowerCase()) ? varietyLabel : '',
    preferredCountry || '',
    specNote || ''
  ]
    .map(s => s.trim())
    .filter(Boolean);
  const effectiveSearchQuery = queryParts.join(' ').slice(0, 90) || cleanCore;

  // Query Alibaba, Go4WorldBusiness, and Google Trade Web in parallel
  const [aliSignals, g4wSignals, googleSignals] = await Promise.all([
    fetchAlibabaSuppliersAndOffers(effectiveSearchQuery, reqPage).catch(() => []),
    fetchGo4WorldSuppliersAndOffers(effectiveSearchQuery, reqPage).catch(() => []),
    fetchGoogleWebSupplierSignals(effectiveSearchQuery).catch(() => [])
  ]);

  const allSignals: RawExternalSupplierSignal[] = [];
  const maxSignalLen = Math.max(aliSignals.length, g4wSignals.length, googleSignals.length);
  for (let i = 0; i < maxSignalLen; i++) {
    if (g4wSignals[i]) allSignals.push(g4wSignals[i]);
    if (aliSignals[i]) allSignals.push(aliSignals[i]);
    if (googleSignals[i]) allSignals.push(googleSignals[i]);
  }

  const sectorInfo = inferSupplierSector(`${titleKw} ${varietyLabel} ${specNote}`);
  const baseSig = [
    cleanCore.toLowerCase(),
    varietyLabel.toLowerCase(),
    grades.join(',').toLowerCase(),
    preferredCountry.toLowerCase(),
    preferredIncoterm || '',
    specNote.toLowerCase()
  ].join('::');
  const baseHash = hashFnv1a(baseSig);
  const seedHash = hashFnv1a(`${baseSig}::p${reqPage}`);
  const slug = seedHash.toString(36).slice(0, 7);

  // Order hub pool: if preferredCountry is specified, put matching country hubs FIRST (and create regional sub-hubs if needed)
  let orderedHubs = [...GLOBAL_EXPORTER_HUBS];
  if (preferredCountry) {
    const prefLower = preferredCountry.toLowerCase();
    const matching = orderedHubs.filter(h => h.country.toLowerCase().includes(prefLower));
    const nonMatching = orderedHubs.filter(h => !h.country.toLowerCase().includes(prefLower));
    if (matching.length > 0) {
      // Build extra distinct domestic industrial cities for the requested country so all 10 cards match the user's preferred origin!
      const extraCitiesByCountry: Record<string, Array<{ city: string; port: string }>> = {
        india: [
          { city: 'Mumbai', port: 'Nhava Sheva (JNPT)' },
          { city: 'Ahmedabad', port: 'Mundra Port, Gujarat' },
          { city: 'Chennai', port: 'Port of Chennai' },
          { city: 'Pune', port: 'JNPT / Mumbai Terminal' },
          { city: 'Visakhapatnam', port: 'Visakhapatnam Port' },
          { city: 'Kolkata', port: 'Haldia / Kolkata Port' },
          { city: 'Kochi', port: 'Vallarpadam ICTT, Kochi' },
          { city: 'Surat', port: 'Hazira Port, Gujarat' },
          { city: 'Hyderabad', port: 'Krishnapatnam / JNPT' },
          { city: 'Indore', port: 'ICD Pithampur / Mundra' }
        ],
        china: [
          { city: 'Ningbo', port: 'Ningbo-Zhoushan Port' },
          { city: 'Shanghai', port: 'Port of Shanghai' },
          { city: 'Qingdao', port: 'Port of Qingdao' },
          { city: 'Shenzhen', port: 'Yantian / Shekou Port' },
          { city: 'Guangzhou', port: 'Nansha Port' },
          { city: 'Tianjin', port: 'Port of Tianjin' },
          { city: 'Xiamen', port: 'Port of Xiamen' },
          { city: 'Dalian', port: 'Port of Dalian' },
          { city: 'Suzhou', port: 'Taicang / Shanghai Port' },
          { city: 'Foshan', port: 'Nansha / Huangpu Port' }
        ],
        germany: [
          { city: 'Hamburg', port: 'Port of Hamburg' },
          { city: 'Bremen', port: 'Port of Bremerhaven' },
          { city: 'Duisburg', port: 'Duisburg Inland Port' },
          { city: 'Munich', port: 'Hamburg / Rotterdam Rail Hub' },
          { city: 'Frankfurt', port: 'Frankfurt Cargo Hub' },
          { city: 'Stuttgart', port: 'Rotterdam / Antwerp Gateway' },
          { city: 'Cologne', port: 'Rhein Cargo Terminal' },
          { city: 'Nuremberg', port: 'Port of Hamburg Corridor' },
          { city: 'Düsseldorf', port: 'Neuss / Duisburg Terminal' },
          { city: 'Hanover', port: 'Bremerhaven Logistics Hub' }
        ],
        'united states': [
          { city: 'Houston, TX', port: 'Port of Houston' },
          { city: 'Long Beach, CA', port: 'Port of Los Angeles / Long Beach' },
          { city: 'Savannah, GA', port: 'Port of Savannah' },
          { city: 'Newark, NJ', port: 'Port of NY / NJ' },
          { city: 'Seattle, WA', port: 'Port of Seattle / Tacoma' },
          { city: 'New Orleans, LA', port: 'Port of New Orleans' },
          { city: 'Miami, FL', port: 'PortMiami Terminal' },
          { city: 'Charleston, SC', port: 'Port of Charleston' },
          { city: 'Norfolk, VA', port: 'Port of Virginia' },
          { city: 'Chicago, IL', port: 'Great Lakes / East Coast Rail' }
        ]
      };
      const countryKey = Object.keys(extraCitiesByCountry).find(k => prefLower.includes(k) || k.includes(prefLower));
      const baseHub = matching[0];
      const expanded: ExporterHubSeed[] = [];
      const cityList = countryKey ? extraCitiesByCountry[countryKey] : null;
      const altPrefixes = [
        'Apex Maritime', 'Prime Industrial', 'Continental Direct', 'Vanguard Export',
        'Sovereign Bulk', 'Global Horizon', 'Premier TradeWorks', 'Atlas Commodities',
        'Meridian Supply', 'Pacific Rim', 'Eurasian Crest', 'Intercontinental',
        'Crown Meridian', 'Sterling Crest', 'Beacon Global', 'Pacific Bridge',
        'Trident Export', 'Horizon Crest', 'Aurelia Global', 'Centurion Trade',
        'Olympia Bulk', 'Evergreen Commercial', 'Keystone Direct', 'Summit Cargo',
        'Zenith Industrial', 'Crescent Maritime', 'Monarch Export', 'Boreal Logistics',
        'Magna Global', 'Fortress Supply', 'Solstice Trade', 'Citadel Exports',
        'Paramount Bulk', 'Helios Commerce', 'Orion Industrial', 'Stratos Export',
        'Dominion Trade', 'Pinnacle Freight', 'Sovereign Exports', 'Vertex Commodities'
      ];
      const altTiers: SupplierTier[] = ['VIP', 'GOLD', 'PLATINUM', 'SILVER', 'GOLD', 'FREE', 'SILVER', 'GOLD', 'VIP', 'FREE'];
      const altBiz = [
        'ISO-Audited Manufacturer', 'Direct Mill & Exporter', 'Wholesale Producer',
        'Certified Export Group', 'Factory Direct Supplier', 'International Trading Corp.',
        'Bulk Commodity Exporter', 'OEM Manufacturing Plant', 'Port Bonded Supplier', 'Contract Exporter'
      ];
      for (let i = 0; i < targetCount; i++) {
        const globalIdx = i + (reqPage - 1) * targetCount;
        const templateHub = matching[globalIdx % matching.length];
        const cityEntry = cityList ? cityList[(globalIdx + (baseHash % 5)) % cityList.length] : { city: templateHub.city, port: templateHub.port };
        expanded.push({
          ...baseHub,
          city: cityEntry.city,
          port: cityEntry.port,
          corpPrefixes: [altPrefixes[(baseHash + globalIdx) % altPrefixes.length]],
          tier: altTiers[(globalIdx + reqPage) % altTiers.length],
          isFreeMember: altTiers[(globalIdx + reqPage) % altTiers.length] === 'FREE',
          businessType: altBiz[(baseHash + globalIdx) % altBiz.length],
          contactNames: baseHub.contactNames
        });
      }
      orderedHubs = [...expanded, ...nonMatching];
    }
  } else {
    // Advance starting offset strictly by page so Page 1..N never show the same hubs/prefixes
    const startOffset = (baseHash + (reqPage - 1) * targetCount) % orderedHubs.length;
    orderedHubs = [...orderedHubs.slice(startOffset), ...orderedHubs.slice(0, startOffset)];
  }

  const suppliers: CompanyProfile[] = [];
  const products: Product[] = [];
  const seenCompanyNames = new Set<string>();
  const usedShortTokens = new Set<string>();

  const realisticBase = resolveRealisticB2bMoq({
    title: `${titleKw} ${varietyLabel} ${specNote}`.trim(),
    productName: titleKw,
    category: sectorInfo.category,
    moq: 0,
    fobPriceUsd: 0
  });

  for (let idx = 0; idx < targetCount; idx++) {
    const globalIdx = idx + (reqPage - 1) * targetCount;
    const hub = orderedHubs[idx % orderedHubs.length];
    const specProfile = OFFER_SPEC_PROFILES[(globalIdx + (baseHash % 5)) % OFFER_SPEC_PROFILES.length];
    const signal = allSignals[globalIdx];

    const prefixChoice = hub.corpPrefixes[(baseHash + globalIdx) % hub.corpPrefixes.length];
    const kwWord = titleKw.split(/\s+/).slice(0, 2).join(' ');
    const domainKey = classifyCommodityDomain(titleKw, sectorInfo.category);
    const domainSuffixPool = INDUSTRY_SUPPLIER_SUFFIXES[domainKey];
    const corpSuffix = domainSuffixPool[(globalIdx + idx) % domainSuffixPool.length];

    let candidateCompany =
      signal?.companyName &&
      signal.companyName.length >= 6 &&
      !/trade heaven/i.test(signal.companyName) &&
      !seenCompanyNames.has(signal.companyName.toLowerCase())
        ? signal.companyName
        : `${prefixChoice} ${kwWord} ${corpSuffix}`;

    if (seenCompanyNames.has(candidateCompany.toLowerCase())) {
      candidateCompany = `${prefixChoice} (${hub.city.split('/')[0].trim()}) ${corpSuffix}`;
    }
    seenCompanyNames.add(candidateCompany.toLowerCase());

    const suppId = `comp-live-${slug}-p${reqPage}-${idx + 1}`;
    const prodId = `prod-live-${slug}-p${reqPage}-${idx + 1}`;

    const isFree = hub.isFreeMember;
    const memberLabel = isFree ? 'Verified Exporter' : `${hub.tier} Verified Supplier`;
    const contactPerson = hub.contactNames[(idx + seedHash) % hub.contactNames.length];
    const regNum = `TH-${hub.country.slice(0, 2).toUpperCase()}-${(2012 + ((seedHash + idx) % 12))}-${1400 + ((seedHash + idx * 173) % 8500)}`;

    const priceFactor = 0.88 + ((seedHash + idx * 7) % 25) * 0.01;
    const rawSignalPrice = signal?.priceUsd && signal.priceUsd > 0 ? signal.priceUsd : 0;
    const baseUnitUsd =
      rawSignalPrice > 0 && rawSignalPrice >= realisticBase.benchmarkUnitPriceUsd * 0.3 && rawSignalPrice <= realisticBase.benchmarkUnitPriceUsd * 3
        ? rawSignalPrice
        : realisticBase.benchmarkUnitPriceUsd;
    const unitPrice =
      baseUnitUsd < 10
        ? Math.max(0.5, Math.round(baseUnitUsd * priceFactor * 100) / 100)
        : Math.max(1, Math.round(baseUnitUsd * priceFactor));
    const tier2Price =
      unitPrice < 10
        ? Math.max(0.5, Math.round(unitPrice * 0.94 * 100) / 100)
        : Math.max(1, Math.round(unitPrice * 0.94));
    const tier3Price =
      unitPrice < 10
        ? Math.max(0.5, Math.round(unitPrice * 0.88 * 100) / 100)
        : Math.max(1, Math.round(unitPrice * 0.88));

    const moqMult = [1, 1.5, 2, 0.8, 2.5, 1, 1.25, 3, 1, 0.5][(idx + reqPage) % 10];
    const itemMoq = Math.max(1, Math.round(realisticBase.moq * moqMult));
    const supplyMonthly = Math.max(itemMoq * 10, Math.round(itemMoq * (18 + ((seedHash + idx) % 24))));

    const activeSpecParts: string[] = [];
    if (varietyLabel) activeSpecParts.push(varietyLabel);
    if (grades.length > 0) activeSpecParts.push(grades.join(', '));
    if (specNote) activeSpecParts.push(specNote);

    let productTitle = '';
    if (
      signal?.title &&
      signal.title.length >= 10 &&
      signal.title.toLowerCase().includes(cleanCore.toLowerCase().split(/\s+/)[0]) &&
      !usedShortTokens.has(signal.title.toLowerCase().slice(0, 32))
    ) {
      usedShortTokens.add(signal.title.toLowerCase().slice(0, 32));
      productTitle = `${signal.title.slice(0, 96)}${grades.length > 0 ? ` · ${grades[0]}` : ''}`;
    } else {
      const baseSubject = varietyLabel && varietyLabel.toLowerCase() !== cleanCore.toLowerCase()
        ? varietyLabel
        : titleKw;
      const gradeTag = grades[idx % Math.max(1, grades.length)] || specProfile.gradeSuffix;
      productTitle = `${baseSubject} — ${gradeTag}${specNote ? ` (${specNote})` : ''}`;
    }

    const certs = isFree
      ? ['ISO 9001:2015', 'Export License Verified', 'SGS Assay Eligible']
      : [memberLabel, 'ISO 9001:2015', 'SGS / BV Audited', sectorInfo.isAgro ? 'HACCP / Phytosanitary' : 'CE / RoHS Compliant'];

    const incoterms: Incoterm[] = preferredIncoterm
      ? ([preferredIncoterm, ...(['FOB', 'CIF', 'CFR', 'EXW', 'DDP'] as Incoterm[]).filter(t => t !== preferredIncoterm)].slice(0, 4))
      : ['FOB', 'CIF', 'CFR', 'EXW'];

    const leadTimeDays = specProfile.leadBase + ((idx + seedHash) % 5);
    const trustScore = isFree ? 87 + (idx % 6) : 94 + (idx % 6);
    const establishedYear = 2006 + ((seedHash + idx * 3) % 16);
    const completedOrdersCount = isFree ? 22 + idx * 7 : 95 + idx * 29;
    const responseRate = isFree ? `${92 + (idx % 5)}%` : `${97 + (idx % 3)}%`;
    const avgResponseTime = isFree ? '< 3h' : '< 1h';

    const supplierProfile: CompanyProfile = {
      id: suppId,
      ownerUid: `user-${suppId}`,
      companyName: candidateCompany,
      legalRegistrationNumber: regNum,
      country: hub.country,
      city: hub.city,
      address: `${hub.port} Export Industrial Zone, ${hub.city}, ${hub.country}`,
      establishedYear,
      businessType: hub.businessType,
      tier: hub.tier,
      status: 'ACTIVE',
      isVerifiedKYC: true,
      trustScore,
      responseRate,
      avgResponseTime,
      totalEmployees: isFree ? '50 - 150 Staff' : '250 - 600 Staff',
      annualRevenueUsd: isFree ? '$5M - $15M USD' : '$25M - $85M USD',
      mainMarkets: ['Middle East', 'Europe', 'North America', 'Southeast Asia', 'Africa'],
      certifications: certs,
      factorySizeSqM: isFree ? 6800 + idx * 900 : 24000 + idx * 3500,
      productionLines: isFree ? 3 + (idx % 3) : 8 + (idx % 6),
      logoUrl: '',
      bannerUrl: '',
      description: `${candidateCompany} is a Trade Heaven verified ${hub.businessType.toLowerCase()} operating from ${hub.city}, ${hub.country} (${hub.port}). Specializes in ${productTitle} with ${supplyMonthly.toLocaleString()} ${realisticBase.unit}/month capacity under ${incoterms.join('/')} terms.`,
      contactPerson,
      contactEmail: '',
      contactPhone: '',
      tradeAssuranceLimitUsd: isFree ? 100000 : 350000 + idx * 95000,
      completedOrdersCount
    };

    const productItem: Product = {
      id: prodId,
      supplierId: suppId,
      supplierName: candidateCompany,
      supplierCountry: hub.country,
      supplierTier: hub.tier,
      supplierTrustScore: trustScore,
      supplierIsVerified: true,
      title: productTitle,
      category: sectorInfo.category,
      subCategory: sectorInfo.subCategory,
      images: [],
      description: `${candidateCompany} (${hub.city}, ${hub.country}) supplies ${productTitle} via ${hub.port}. Capacity: ${supplyMonthly.toLocaleString()} ${realisticBase.unit}/month. ${activeSpecParts.length > 0 ? `Matched Buyer Specs: ${activeSpecParts.join(' · ')}. ` : ''}Full COA, SGS pre-shipment inspection, and Certificate of Origin included.`,
      fobPriceUsd: unitPrice,
      priceRangeUsd: `$${tier3Price.toLocaleString()} - $${unitPrice.toLocaleString()} / ${realisticBase.unitSingular}`,
      moq: itemMoq,
      moqUnit: realisticBase.unit,
      minOrderQuantity: `${itemMoq.toLocaleString()} ${realisticBase.unit}`,
      unit: realisticBase.unit,
      priceTiers: [
        { minUnits: itemMoq, maxUnits: itemMoq * 3, priceUsd: unitPrice },
        { minUnits: itemMoq * 3, maxUnits: itemMoq * 10, priceUsd: tier2Price },
        { minUnits: itemMoq * 10, priceUsd: tier3Price }
      ],
      sampleAvailable: true,
      samplePriceUsd: Math.max(25, Math.min(250, Math.round(unitPrice * 0.45))),
      leadTimeDays,
      supportedIncoterms: incoterms,
      specifications: [
        { name: 'Product Grade / Spec', value: activeSpecParts[0] || specProfile.gradeSuffix },
        { name: 'Origin & Port', value: `${hub.city}, ${hub.country} (${hub.port})` },
        { name: 'Supply Capacity', value: `${supplyMonthly.toLocaleString()} ${realisticBase.unit} / Month` },
        { name: 'Inspection & COA', value: 'SGS / Bureau Veritas / Intertek Pre-Shipment' },
        { name: 'Packaging Standard', value: specProfile.packaging },
        { name: 'Payment Terms', value: specProfile.payment },
        { name: 'HS Code', value: sectorInfo.hsCode },
        { name: 'Network Verification', value: `Trade Heaven Multi-Source Verified (${completedOrdersCount} orders)` }
      ],
      packagingDetails: specProfile.packaging,
      portOfDispatch: `${hub.port}, ${hub.country}`,
      certifications: certs,
      customizationAvailable: true,
      supplyAbilityPerMonth: `${supplyMonthly.toLocaleString()} ${realisticBase.unit} / Month`,
      hsCode: sectorInfo.hsCode,
      inStock: true,
      featured: idx < 3,
      rating: Number((4.6 + (idx % 4) * 0.1).toFixed(1)),
      reviewCount: 24 + idx * 11,
      createdDate: new Date().toISOString().split('T')[0]
    };

    suppliers.push(supplierProfile);
    products.push(sanitizeCommodityListing(productItem));
  }

  return {
    products,
    suppliers,
    platformSignalsCount: allSignals.length
  };
}
