import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import JSZip from 'jszip';
import DOMPurify from 'dompurify';
import { parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js';

export const MAX_IMPORT_FILE_BYTES = 15 * 1024 * 1024;
export const MAX_IMPORT_ROWS = 500;

export const TRADE_HEAVEN_SECTORS = [
  'Energy & Petroleum',
  'Solar & Renewable Energy',
  'Agriculture & Food',
  'Metals, Minerals & Metallurgy',
  'Chemicals, Plastics & Polymers',
  'Machinery & Industrial Equipment',
  'Electronics & Electrical',
  'Apparel, Textiles & Leather',
  'Construction & Building Materials',
  'Medical, Health & Beauty',
  'Packaging, Paper & Office',
  'Vehicles & Automotive',
  'Business Services & Logistics',
] as const;

export type TradeHeavenSector = (typeof TRADE_HEAVEN_SECTORS)[number];
export type ImportEntityType = 'supplier' | 'buyer' | 'product' | 'rfq';
export type ContactVisibility = 'admin_only' | 'registered_members' | 'public';

export interface ImportImageCandidate {
  id: string;
  label: string;
  dataUrl: string;
  source: string;
}

export interface GoogleVerifyCitation {
  title: string;
  url: string;
  snippet?: string;
}

export interface ProposedDiffEntry {
  current: string;
  suggested: string;
}

export interface ImportStagingRow {
  localId: string;
  entityType: ImportEntityType;
  companyName: string;
  title: string;
  contactName: string;
  email: string;
  phone: string;
  website: string;
  country: string;
  city: string;
  address: string;
  sector: TradeHeavenSector;
  subCategory: string;
  description: string;
  establishedYear?: string;
  employees?: string;
  products?: string[];
  price: string;
  moq: string;
  unit: string;
  incoterms: string;
  destinationPort: string;
  rawExcerpt: string;
  contactVisibility: ContactVisibility;
  verificationStatus: string;
  warnings: string[];
  complianceFlag: '' | 'review_sanctions';
  duplicateOfType: string;
  duplicateOfId: string;
  googleCheckStatus:
    | 'unchecked'
    | 'google_grounded'
    | 'risk_flagged'
    | 'needs_manual_google'
    | 'cap_reached'
    | 'no_match';
  googleCheckedAt?: string;
  googleCitations?: GoogleVerifyCitation[];
  googleProposedDiff?: Record<string, ProposedDiffEntry>;
  googleRiskNote?: string;
  searchSuggestionsHtml?: string;
  imageCandidates: ImportImageCandidate[];
  selectedImageUrl: string;
  status: 'pending' | 'approved' | 'published' | 'rejected' | 'error';
  publishedEntityId?: string;
  errorMessage?: string;
}

export interface ParsedFileResult {
  kind: 'rows' | 'text' | 'image' | 'sheets';
  fileName: string;
  sourceType: string;
  text: string;
  rows: ImportStagingRow[];
  sheetNames?: string[];
  selectedSheet?: string;
  imageCandidates: ImportImageCandidate[];
  imageDataUrl?: string;
  rawWorkbook?: XLSX.WorkBook;
  warnings: string[];
}

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export const ALLOWED_FIELD_MAP: Record<string, keyof ImportStagingRow> = {
  entitytype: 'entityType',
  type: 'entityType',
  recordtype: 'entityType',
  company: 'companyName',
  companyname: 'companyName',
  supplier: 'companyName',
  suppliername: 'companyName',
  organization: 'companyName',
  firm: 'companyName',
  title: 'title',
  product: 'title',
  productname: 'title',
  listing: 'title',
  rfqtitle: 'title',
  subject: 'title',
  contact: 'contactName',
  contactname: 'contactName',
  person: 'contactName',
  name: 'contactName',
  email: 'email',
  mail: 'email',
  emailaddress: 'email',
  phone: 'phone',
  telephone: 'phone',
  tel: 'phone',
  mobile: 'phone',
  whatsapp: 'phone',
  website: 'website',
  url: 'website',
  site: 'website',
  domain: 'website',
  country: 'country',
  nation: 'country',
  location: 'country',
  city: 'city',
  port: 'destinationPort',
  destinationport: 'destinationPort',
  address: 'address',
  street: 'address',
  sector: 'sector',
  category: 'sector',
  industry: 'sector',
  subcategory: 'subCategory',
  subcat: 'subCategory',
  description: 'description',
  details: 'description',
  notes: 'description',
  specifications: 'description',
  specs: 'description',
  price: 'price',
  targetprice: 'price',
  unitprice: 'price',
  moq: 'moq',
  quantity: 'moq',
  qty: 'moq',
  unit: 'unit',
  incoterms: 'incoterms',
  incoterm: 'incoterms',
};

export function safeAssignField<T extends object, K extends keyof T>(
  target: T,
  rawKey: string,
  value: T[K]
): void {
  const keyStr = String(rawKey);
  if (FORBIDDEN_KEYS.has(keyStr.toLowerCase())) {
    return;
  }
  const descriptor = Object.getOwnPropertyDescriptor(Object.prototype, keyStr);
  if (descriptor !== undefined) {
    return;
  }
  Object.defineProperty(target, keyStr, {
    value,
    enumerable: true,
    writable: true,
    configurable: true,
  });
}

function normalizeHeaderKey(header: string): string {
  return String(header || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

const COUNTRY_NAME_TO_ISO: Record<string, CountryCode> = {
  'united states': 'US',
  usa: 'US',
  us: 'US',
  'united kingdom': 'GB',
  uk: 'GB',
  england: 'GB',
  'great britain': 'GB',
  india: 'IN',
  china: 'CN',
  germany: 'DE',
  france: 'FR',
  italy: 'IT',
  spain: 'ES',
  netherlands: 'NL',
  belgium: 'BE',
  switzerland: 'CH',
  austria: 'AT',
  sweden: 'SE',
  norway: 'NO',
  denmark: 'DK',
  finland: 'FI',
  poland: 'PL',
  turkey: 'TR',
  turkiye: 'TR',
  uae: 'AE',
  'united arab emirates': 'AE',
  'saudi arabia': 'SA',
  qatar: 'QA',
  kuwait: 'KW',
  oman: 'OM',
  bahrain: 'BH',
  egypt: 'EG',
  'south africa': 'ZA',
  nigeria: 'NG',
  kenya: 'KE',
  singapore: 'SG',
  malaysia: 'MY',
  indonesia: 'ID',
  thailand: 'TH',
  vietnam: 'VN',
  philippines: 'PH',
  japan: 'JP',
  'south korea': 'KR',
  korea: 'KR',
  taiwan: 'TW',
  'hong kong': 'HK',
  australia: 'AU',
  'new zealand': 'NZ',
  canada: 'CA',
  mexico: 'MX',
  brazil: 'BR',
  argentina: 'AR',
  chile: 'CL',
  colombia: 'CO',
  pakistan: 'PK',
  bangladesh: 'BD',
  'sri lanka': 'LK',
  greece: 'GR',
  portugal: 'PT',
  ireland: 'IE',
  romania: 'RO',
  ukraine: 'UA',
  russia: 'RU',
};

export function resolveCountryIso(country?: string): CountryCode | undefined {
  const c = (country || '').trim().toLowerCase();
  if (!c) return undefined;
  if (COUNTRY_NAME_TO_ISO[c]) return COUNTRY_NAME_TO_ISO[c];
  for (const [k, v] of Object.entries(COUNTRY_NAME_TO_ISO)) {
    if (c.includes(k)) return v;
  }
  return undefined;
}

const CITY_COUNTRY_CORRECTIONS: Array<{ city: string; badCountries: string[]; fixCountry: string }> = [
  { city: 'houston', badCountries: ['uae', 'united arab emirates'], fixCountry: 'United States' },
  { city: 'yokohama', badCountries: ['south korea', 'korea'], fixCountry: 'Japan' },
  { city: 'jubail', badCountries: ['netherlands', 'holland'], fixCountry: 'Saudi Arabia' },
  { city: 'newcastle', badCountries: ['russia'], fixCountry: 'Australia' },
  { city: 'singapore', badCountries: ['south korea', 'korea', 'malaysia'], fixCountry: 'Singapore' },
];

const SANCTIONS_TERMS = [
  'north korea',
  'dprk',
  'pyongyang',
  'iran',
  'tehran',
  'bandar abbas',
  'syria',
  'damascus',
  'cuba',
  'havana',
  'crimea',
  'donetsk',
  'luhansk',
  'ofac',
  'sdn list',
  'sanctioned entity',
  'belarus',
  'minsk',
  'venezuela pdvsa',
  'rosneft',
  'gazprombank',
];

export function normalizeTradeSector(raw?: string): TradeHeavenSector {
  const text = (raw || '').trim().toLowerCase();
  if (!text) return 'Business Services & Logistics';
  for (const sec of TRADE_HEAVEN_SECTORS) {
    if (sec.toLowerCase() === text) return sec;
  }
  const rules: Array<[TradeHeavenSector, string[]]> = [
    ['Energy & Petroleum', ['diesel', 'en590', 'fuel', 'petroleum', 'oil', 'gas', 'lng', 'lpg', 'jet a1', 'bitumen', 'crude', 'energy', 'lubricant', 'mazut', 'bunker', 'petrochemical']],
    ['Solar & Renewable Energy', ['solar', 'photovoltaic', 'inverter', 'wind', 'renewable', 'battery storage', 'lithium']],
    ['Agriculture & Food', ['wheat', 'rice', 'sugar', 'grain', 'corn', 'soybean', 'coffee', 'cocoa', 'spice', 'sunflower', 'olive oil', 'food', 'fruit', 'vegetable', 'beef', 'poultry', 'dairy', 'agri', 'flour', 'nut', 'tea', 'fertilizer']],
    ['Metals, Minerals & Metallurgy', ['steel', 'iron', 'copper', 'aluminum', 'aluminium', 'gold', 'silver', 'zinc', 'nickel', 'coal', 'mineral', 'ore', 'metal', 'alloy', 'cathode', 'scrap', 'rebar', 'billet']],
    ['Chemicals, Plastics & Polymers', ['chemical', 'plastic', 'polymer', 'resin', 'pvc', 'hdpe', 'ldpe', 'acid', 'solvent', 'caustic', 'methanol', 'ethanol', 'rubber', 'silicone', 'urea']],
    ['Machinery & Industrial Equipment', ['machine', 'machinery', 'pump', 'valve', 'compressor', 'generator', 'turbine', 'bearing', 'conveyor', 'forklift', 'crane', 'cnc', 'boiler', 'industrial', 'hardware', 'tool', 'equipment']],
    ['Electronics & Electrical', ['electronic', 'electrical', 'cable', 'wire', 'transformer', 'switchgear', 'led', 'sensor', 'pcb', 'circuit', 'motor', 'semiconductor', 'telecom']],
    ['Apparel, Textiles & Leather', ['apparel', 'garment', 'textile', 'fabric', 'cotton', 'yarn', 'leather', 'belt', 'shoe', 'footwear', 'clothing', 'shirt', 'denim', 'jacket', 'wool']],
    ['Construction & Building Materials', ['cement', 'clinker', 'concrete', 'brick', 'tile', 'marble', 'granite', 'timber', 'wood', 'plywood', 'glass', 'roofing', 'pipe', 'gypsum', 'construction', 'building', 'paint']],
    ['Medical, Health & Beauty', ['medical', 'pharma', 'surgical', 'glove', 'mask', 'hospital', 'health', 'beauty', 'cosmetic', 'skincare', 'hygiene', 'supplement', 'dental', 'diagnostic']],
    ['Packaging, Paper & Office', ['packaging', 'carton', 'box', 'paper', 'pulp', 'kraft', 'corrugated', 'bottle', 'pallet', 'stretch film', 'label', 'stationery', 'office']],
    ['Vehicles & Automotive', ['auto', 'vehicle', 'truck', 'car', 'tire', 'tyre', 'tractor', 'trailer', 'spare part', 'engine', 'brake', 'motorcycle', 'fleet']],
  ];
  for (const [sector, keywords] of rules) {
    if (keywords.some((kw) => text.includes(kw))) return sector;
  }
  return 'Business Services & Logistics';
}

export function isCopyrightOrYearRange(raw?: string): boolean {
  const s = String(raw || '').trim();
  if (!s) return false;
  if (/^(?:19\d{2}|20\d{2})\s*[-–—\/]\s*(?:19\d{2}|20\d{2})$/.test(s)) return true;
  const digits = s.replace(/\D+/g, '');
  // Reject EC21 corporate HQ number printed in PDF footer
  if (digits === '82260006621' || digits === '260006621') return true;
  // Reject business registry numbers like 120-86-03931
  if (digits === '1208603931') return true;
  return false;
}

export function cleanupPhoneWithWarning(
  rawPhone: string,
  countryHint?: string
): { phone: string; warnings: string[] } {
  const warnings: string[] = [];
  let s = (rawPhone || '').replace(/[\uE000-\uF8FF]/g, '').trim();
  if (!s) return { phone: '', warnings };

  if (isCopyrightOrYearRange(s)) {
    return { phone: '', warnings };
  }

  const hadTrailingDash = /[-–—\s]+$/.test(s);
  s = s.replace(/[-–—\s]+$/, '').trim();
  if (!s || isCopyrightOrYearRange(s)) return { phone: '', warnings };

  if (/^\+0+\d/.test(s)) {
    warnings.push('Malformed phone prefix (e.g. +010-) detected — verify dial code.');
  }

  // Collapse EC21-style doubled numbers including optional leading trunk "0" or country prefix repeat:
  // e.g. "+31685104674-31685104674-" -> "+31685104674"
  // e.g. "+90-5528965796-05528965796" -> "+905528965796"
  // e.g. "+33-0766756694-0766756694" -> "+330766756694"
  const hasPlus = s.startsWith('+');
  let collapsed = false;
  const trunkDupMatch = s.match(/^(\+\d{1,3}[\s\-]?)0?(\d{7,12})[-–—\s/]+0?\2[-–—\s]*$/);
  if (trunkDupMatch) {
    const cc = trunkDupMatch[1].replace(/\D+/g, '');
    s = `+${cc}${trunkDupMatch[2]}`;
    collapsed = true;
    warnings.push('Collapsed duplicated phone digits.');
  } else {
    const sepMatch = s.match(/^\+?(\d{8,15})[-–—\s/]+(\d{8,15})$/);
    if (sepMatch && sepMatch[1] === sepMatch[2]) {
      s = `${hasPlus ? '+' : ''}${sepMatch[1]}`;
      collapsed = true;
      warnings.push('Collapsed duplicated phone digits.');
    } else {
      const rawDigits = s.replace(/\D+/g, '');
      if (rawDigits.length >= 16 && rawDigits.length % 2 === 0) {
        const half = rawDigits.length / 2;
        const left = rawDigits.slice(0, half);
        const right = rawDigits.slice(half);
        if (left === right) {
          s = `${hasPlus ? '+' : ''}${left}`;
          collapsed = true;
          warnings.push('Collapsed duplicated concatenated phone digits.');
        }
      }
    }
  }

  const digits = s.replace(/\D+/g, '');
  if (hadTrailingDash && !collapsed) {
    warnings.push('Phone appeared clipped (trailing dash) — verify full number.');
  }
  if (digits.length > 0 && digits.length < 8) {
    warnings.push('Phone has fewer than 8 digits (likely clipped).');
  }

  const countryIso = resolveCountryIso(countryHint);
  const parsed = parsePhoneNumberFromString(s, countryIso);
  if (parsed && parsed.isPossible()) {
    if (countryIso && parsed.country && parsed.country !== countryIso) {
      warnings.push(`Phone dial code (${parsed.country}) differs from listed country (${countryIso}).`);
    }
    return { phone: parsed.formatInternational(), warnings };
  }

  return { phone: s, warnings };
}

export function createLocalId(prefix = 'imp'): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export const BLOCKED_DIRECTORY_HOST_RE =
  /(?:^|\.)(ec21|alibaba|1688|aliexpress|indiamart|tradeindia|globalsources|made-in-china|dhgate|tradekey|exportersindia|go4worldbusiness|kompass|europages|thomasnet|yellowpages|dnb|zoominfo|panjiva|importgenius|volza|amazon|ebay|linkedin|facebook|twitter|x|instagram|youtube|wikipedia|bloomberg|opencorporates|sedoparking|godaddy|hugedomains|afternic|wixsite|example)\.(?:com|net|org|cn|in|biz|info|co|io)(?:\.[a-z]{2})?$/i;

export const PAGE_MARKER_LINE_RE = /^[-—–=\s]*PAGE\s+\d+(?:\s*(?:OF|\/)\s*\d+)?[-—–=\s]*$/i;

const UI_CHROME_NOISE_RE =
  /^(none|n\/?a|null|undefined|unknown|sign in|join free|trade alert|inquiry basket|my recent history|search options|ec21|ec21 inc\.?|alibaba|indiamart|tradeindia|global sources|made-in-china|premium suppliers|site map|basic services|trade pro|trade ok|verified supplier)$/i;

export function isBlockedDirectoryHostOrUrl(rawUrl?: string): boolean {
  const s = String(rawUrl || '').trim();
  if (!s) return false;
  if (s.startsWith('/company/') || s.startsWith('/product/') || s.startsWith('/buy-leads')) return false;
  const withProto = /^https?:\/\//i.test(s) ? s : `https://${s.replace(/^\/+/, '')}`;
  try {
    const parsed = new URL(withProto);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    if (host === 'tradeheaven.net' || host.endsWith('.tradeheaven.net')) return false;
    return BLOCKED_DIRECTORY_HOST_RE.test(host);
  } catch {
    return /(ec21\.com|alibaba\.com|indiamart\.com|tradeindia\.com|globalsources\.com|made-in-china\.com|tradekey\.com|go4worldbusiness\.com|exportersindia\.com)/i.test(s);
  }
}

export function scrubThirdPartyDirectoryText(rawText?: string): string {
  const text = String(rawText || '').trim();
  if (!text) return '';
  return text
    .replace(/https?:\/\/(?:www\.)?(?:ec21|alibaba|1688|aliexpress|indiamart|tradeindia|globalsources|made-in-china|dhgate|tradekey|exportersindia|go4worldbusiness|kompass|europages|thomasnet|yellowpages|dnb|zoominfo|panjiva|importgenius|volza)\.[a-z0-9.-]+(?:\/[^\s,;)]*)?/gi, '')
    .replace(/\b[-—–=\s]*PAGE\s+\d+(?:\s*(?:OF|\/)\s*\d+)?[-—–=\s]*\b/gi, ' ')
    .replace(/\b(?:listed\s+on|sourced\s+from|source\s*:|via)\s+(?:ec21(?:\.com)?|alibaba(?:\.com)?|indiamart(?:\.com)?|tradeindia(?:\.com)?|global\s*sources|made-in-china(?:\.com)?|tradekey|exportersindia|go4worldbusiness)\b/gi, 'listed on Trade Heaven')
    .replace(/\b(?:ec21\.com|ec21\s+inc\.?|ec21|alibaba\.com|indiamart\.com|tradeindia\.com|globalsources\.com|made-in-china\.com|tradekey\.com|exportersindia\.com|go4worldbusiness\.com)\b/gi, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([,.;•])/g, '$1')
    .replace(/^[,.;•\s-]+|[,;•\s-]+$/g, '')
    .trim();
}

export function isStagingNoiseRow(partial: Partial<ImportStagingRow>): boolean {
  const company = String(partial.companyName || '').trim();
  const title = String(partial.title || '').trim();
  if (PAGE_MARKER_LINE_RE.test(company) || PAGE_MARKER_LINE_RE.test(title)) {
    return true;
  }
  if ((company && UI_CHROME_NOISE_RE.test(company)) && (!title || UI_CHROME_NOISE_RE.test(title))) {
    return true;
  }
  if (!company && title && UI_CHROME_NOISE_RE.test(title)) {
    return true;
  }
  if (!company && !title && !String(partial.email || '').trim() && !String(partial.website || '').trim()) {
    return true;
  }
  return false;
}

export function cleanupStagingRow(partial: Partial<ImportStagingRow>): ImportStagingRow {
  const warnings = (partial.warnings || [])
    .map((w) => scrubThirdPartyDirectoryText(w))
    .filter(Boolean);
  const city = scrubThirdPartyDirectoryText(partial.city || '');
  let country = scrubThirdPartyDirectoryText(partial.country || '');

  const cityLower = city.toLowerCase();
  const ctryLower = country.toLowerCase();
  for (const rule of CITY_COUNTRY_CORRECTIONS) {
    if (cityLower.includes(rule.city) && rule.badCountries.includes(ctryLower)) {
      warnings.push(`Corrected city/country mismatch (${city}, ${country} -> ${rule.fixCountry}).`);
      country = rule.fixCountry;
      break;
    }
  }

  const phoneClean = cleanupPhoneWithWarning(partial.phone || '', country);
  warnings.push(...phoneClean.warnings);

  let website = (partial.website || '').trim();
  if (website && !website.startsWith('/') && !/^https?:\/\//i.test(website)) {
    website = `https://${website.replace(/^\/+/, '')}`;
  }
  if (isBlockedDirectoryHostOrUrl(website)) {
    website = '';
  }

  const entityTypeRaw = (partial.entityType || 'supplier').toLowerCase();
  const entityType: ImportEntityType =
    entityTypeRaw === 'buyer' || entityTypeRaw === 'product' || entityTypeRaw === 'rfq'
      ? entityTypeRaw
      : 'supplier';

  const cleanCitations = Array.isArray(partial.googleCitations)
    ? partial.googleCitations
        .filter((c) => c && c.url && !isBlockedDirectoryHostOrUrl(c.url))
        .map((c) => ({
          ...c,
          title: scrubThirdPartyDirectoryText(c.title || c.url) || 'Official Source',
        }))
    : [];

  const cleanCompanyName = scrubThirdPartyDirectoryText(partial.companyName || '');
  const cleanTitle = scrubThirdPartyDirectoryText(partial.title || '');
  const cleanDescription = scrubThirdPartyDirectoryText(partial.description || '');
  const cleanRawExcerpt = scrubThirdPartyDirectoryText(partial.rawExcerpt || '').slice(0, 500);

  const row: ImportStagingRow = {
    localId: partial.localId || createLocalId(),
    entityType,
    companyName: cleanCompanyName,
    title: cleanTitle,
    contactName: (partial.contactName || '').trim(),
    email: (partial.email || '').trim(),
    phone: phoneClean.phone,
    website,
    country,
    city,
    address: scrubThirdPartyDirectoryText(partial.address || ''),
    sector: normalizeTradeSector(partial.sector || partial.subCategory || cleanDescription || ''),
    subCategory: scrubThirdPartyDirectoryText(partial.subCategory || ''),
    description: cleanDescription,
    establishedYear: String(partial.establishedYear || '').replace(/[^\d]/g, '').slice(0, 4),
    employees: scrubThirdPartyDirectoryText(String(partial.employees || '')).slice(0, 40),
    products: Array.isArray(partial.products)
      ? partial.products.map((p) => scrubThirdPartyDirectoryText(String(p || ''))).filter(Boolean).slice(0, 25)
      : [],
    price: (partial.price || '').trim(),
    moq: (partial.moq || '').trim(),
    unit: (partial.unit || '').trim(),
    incoterms: (partial.incoterms || '').trim(),
    destinationPort: scrubThirdPartyDirectoryText(partial.destinationPort || ''),
    rawExcerpt: cleanRawExcerpt,
    contactVisibility: partial.contactVisibility || 'admin_only',
    verificationStatus: partial.verificationStatus || 'imported_unverified',
    warnings: Array.from(new Set(warnings)),
    complianceFlag: partial.complianceFlag || '',
    duplicateOfType: partial.duplicateOfType || '',
    duplicateOfId: partial.duplicateOfId || '',
    googleCheckStatus: partial.googleCheckStatus || 'unchecked',
    googleCheckedAt: partial.googleCheckedAt,
    googleCitations: cleanCitations,
    googleProposedDiff: partial.googleProposedDiff || {},
    googleRiskNote: scrubThirdPartyDirectoryText(partial.googleRiskNote || ''),
    searchSuggestionsHtml: partial.searchSuggestionsHtml || '',
    imageCandidates: partial.imageCandidates || [],
    selectedImageUrl: partial.selectedImageUrl || '',
    status: partial.status || 'pending',
    publishedEntityId: partial.publishedEntityId,
    errorMessage: partial.errorMessage,
  };

  const haystack = `${row.country} ${row.city} ${row.companyName} ${row.address} ${row.description} ${row.email}`.toLowerCase();
  if (SANCTIONS_TERMS.some((term) => haystack.includes(term))) {
    row.complianceFlag = 'review_sanctions';
    if (!row.warnings.some((w) => w.toLowerCase().includes('sanctions'))) {
      row.warnings.push('Flagged for sanctions/compliance review before publishing.');
    }
  }

  return row;
}

export function markStagingDuplicates(rows: ImportStagingRow[]): ImportStagingRow[] {
  const seenEmails = new Map<string, string>();
  const seenCompanies = new Map<string, string>();
  const seenTitles = new Map<string, string>();

  return rows.map((row) => {
    const warnings = [...row.warnings];
    let dupType = row.duplicateOfType;
    let dupId = row.duplicateOfId;

    const emailKey = row.email.trim().toLowerCase();
    const companyKey = row.companyName.trim().toLowerCase();
    const titleKey = row.title.trim().toLowerCase();

    if (row.entityType === 'product' || row.entityType === 'rfq') {
      if (titleKey && seenTitles.has(titleKey)) {
        dupType = dupType || row.entityType;
        dupId = dupId || seenTitles.get(titleKey) || '';
        warnings.push('Duplicate title detected within this import batch.');
      } else if (titleKey) {
        seenTitles.set(titleKey, row.localId);
      }
    } else {
      if (emailKey && seenEmails.has(emailKey)) {
        dupType = dupType || 'batch_email';
        dupId = dupId || seenEmails.get(emailKey) || '';
        warnings.push('Duplicate email detected within this import batch.');
      } else if (emailKey) {
        seenEmails.set(emailKey, row.localId);
      }
      if (companyKey && seenCompanies.has(companyKey)) {
        dupType = dupType || 'batch_company';
        dupId = dupId || seenCompanies.get(companyKey) || '';
        warnings.push('Duplicate company name detected within this import batch.');
      } else if (companyKey) {
        seenCompanies.set(companyKey, row.localId);
      }
    }

    return {
      ...row,
      duplicateOfType: dupType,
      duplicateOfId: dupId,
      warnings: Array.from(new Set(warnings)),
    };
  });
}

export function matrixToStagingRows(
  matrix: unknown[][],
  imageCandidates: ImportImageCandidate[] = []
): ImportStagingRow[] {
  if (!Array.isArray(matrix) || matrix.length === 0) return [];
  let headerIdx = 0;
  let bestScore = -1;
  for (let i = 0; i < Math.min(5, matrix.length); i++) {
    const row = Array.isArray(matrix[i]) ? matrix[i] : [];
    const score = row.reduce<number>((acc, cell) => {
      const k = normalizeHeaderKey(String(cell ?? ''));
      return acc + (ALLOWED_FIELD_MAP[k] ? 1 : 0);
    }, 0);
    if (score > bestScore) {
      bestScore = score;
      headerIdx = i;
    }
  }

  const headerRow = Array.isArray(matrix[headerIdx]) ? matrix[headerIdx] : [];
  const columnBindings: Array<keyof ImportStagingRow | null> = headerRow.map((h) => {
    const norm = normalizeHeaderKey(String(h ?? ''));
    return Object.prototype.hasOwnProperty.call(ALLOWED_FIELD_MAP, norm)
      ? ALLOWED_FIELD_MAP[norm]
      : null;
  });

  const rows: ImportStagingRow[] = [];
  for (let i = headerIdx + 1; i < matrix.length && rows.length < MAX_IMPORT_ROWS; i++) {
    const rawCells = Array.isArray(matrix[i]) ? matrix[i] : [];
    const draft: Record<string, unknown> = {};
    let hasValue = false;

    for (let c = 0; c < rawCells.length; c++) {
      const field = columnBindings[c];
      const cellVal = String(rawCells[c] ?? '').trim();
      if (!cellVal) continue;
      hasValue = true;
      if (field) {
        safeAssignField(draft, String(field), cellVal);
      }
    }

    if (!hasValue) continue;
    const excerpt = rawCells
      .map((x) => String(x ?? '').trim())
      .filter(Boolean)
      .join(' | ')
      .slice(0, 320);

    draft.rawExcerpt = excerpt;
    const cleaned = cleanupStagingRow(draft as Partial<ImportStagingRow>);
    if (!isStagingNoiseRow(cleaned) && (cleaned.companyName || cleaned.title || cleaned.email || cleaned.website)) {
      if (imageCandidates.length > 0) {
        cleaned.imageCandidates = imageCandidates.slice(0, 6);
      }
      rows.push(cleaned);
    }
  }
  return markStagingDuplicates(rows);
}

async function extractZipImages(zipBytes: ArrayBuffer, prefix: string): Promise<ImportImageCandidate[]> {
  const images: ImportImageCandidate[] = [];
  try {
    const zip = await JSZip.loadAsync(zipBytes);
    const entries = Object.keys(zip.files).filter((path) => {
      const lower = path.toLowerCase();
      return (
        lower.startsWith(prefix) &&
        !zip.files[path].dir &&
        /\.(png|jpe?g|webp)$/i.test(lower)
      );
    });
    for (const entryPath of entries.slice(0, 8)) {
      const file = zip.files[entryPath];
      const b64 = await file.async('base64');
      const ext = entryPath.toLowerCase().endsWith('.png')
        ? 'image/png'
        : entryPath.toLowerCase().endsWith('.webp')
          ? 'image/webp'
          : 'image/jpeg';
      images.push({
        id: createLocalId('img'),
        label: entryPath.split('/').pop() || 'embedded-image',
        dataUrl: `data:${ext};base64,${b64}`,
        source: entryPath,
      });
    }
  } catch {
    // Ignore corrupt zip media
  }
  return images;
}

export function extractSheetRows(
  workbook: XLSX.WorkBook,
  sheetName: string,
  imageCandidates: ImportImageCandidate[] = []
): ImportStagingRow[] {
  const sheet = workbook.Sheets[sheetName];
  if (!sheet) return [];
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: '',
    blankrows: false,
  });
  return matrixToStagingRows(matrix, imageCandidates);
}

export function stripHtmlToCleanText(html: string): string {
  const sanitized = DOMPurify.sanitize(html, {
    WHOLE_DOCUMENT: true,
    FORBID_TAGS: ['script', 'style', 'noscript', 'iframe', 'svg', 'object', 'embed'],
  });
  const doc = new DOMParser().parseFromString(sanitized, 'text/html');
  doc.querySelectorAll('nav, footer, header, aside, script, style, .pagination, .copyright, .cookie-banner').forEach((el) => {
    el.remove();
  });
  return (doc.body?.innerText || doc.body?.textContent || '')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

function parseVcfText(text: string): ImportStagingRow[] {
  const cards = text.split(/BEGIN:VCARD/i).slice(1);
  const rows: ImportStagingRow[] = [];
  for (const card of cards.slice(0, MAX_IMPORT_ROWS)) {
    const get = (re: RegExp) => (card.match(re)?.[1] || '').trim();
    const row = cleanupStagingRow({
      entityType: 'supplier',
      contactName: get(/^FN:(.+)$/im),
      companyName: get(/^ORG:([^;\r\n]+)/im),
      email: get(/^EMAIL[^:]*:(.+)$/im),
      phone: get(/^TEL[^:]*:(.+)$/im),
      website: get(/^URL[^:]*:(.+)$/im),
      address: get(/^ADR[^:]*:(.+)$/im).replace(/;+/g, ', ').replace(/^,\s*/, ''),
      rawExcerpt: card.slice(0, 260),
    });
    if (row.companyName || row.contactName || row.email) {
      rows.push(row);
    }
  }
  return markStagingDuplicates(rows);
}

function decodePdfLiteralString(raw: string): string {
  let out = '';
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch === '\\' && i + 1 < raw.length) {
      const next = raw[++i];
      if (next === 'n') out += '\n';
      else if (next === 'r') out += '\r';
      else if (next === 't') out += '\t';
      else if (next === 'b') out += '\b';
      else if (next === 'f') out += '\f';
      else if (next >= '0' && next <= '7') {
        let oct = next;
        while (oct.length < 3 && i + 1 < raw.length && raw[i + 1] >= '0' && raw[i + 1] <= '7') {
          oct += raw[++i];
        }
        out += String.fromCharCode(parseInt(oct, 8));
      } else {
        out += next;
      }
    } else {
      out += ch;
    }
  }
  return out;
}

function decodePdfHexString(hexRaw: string): string {
  const clean = hexRaw.replace(/[^0-9a-fA-F]/g, '');
  if (!clean) return '';
  const padded = clean.length % 2 === 1 ? clean + '0' : clean;
  const bytes: number[] = [];
  for (let i = 0; i < padded.length; i += 2) {
    bytes.push(parseInt(padded.slice(i, i + 2), 16));
  }
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    let u = '';
    for (let i = 2; i + 1 < bytes.length; i += 2) {
      u += String.fromCharCode((bytes[i] << 8) | bytes[i + 1]);
    }
    return u;
  }
  return bytes.map((b) => (b >= 32 && b < 127 ? String.fromCharCode(b) : b === 10 || b === 13 || b === 9 ? ' ' : '')).join('');
}

function extractTextFromPdfContentStream(decoded: string): string {
  const pieces: string[] = [];
  const btBlocks = decoded.match(/BT[\s\S]*?ET/g) || [decoded];
  for (const block of btBlocks) {
    const tokenRe = /\((?:\\.|[^\\()])*\)|<[0-9a-fA-F\s]+>/g;
    let m: RegExpExecArray | null;
    const lineParts: string[] = [];
    while ((m = tokenRe.exec(block)) !== null) {
      const tok = m[0];
      const str = tok.startsWith('(')
        ? decodePdfLiteralString(tok.slice(1, -1))
        : decodePdfHexString(tok.slice(1, -1));
      const clean = str.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, ' ').trim();
      if (clean) lineParts.push(clean);
    }
    if (lineParts.length > 0) pieces.push(lineParts.join(' '));
  }
  return pieces.join('\n').replace(/[ \t]{2,}/g, ' ').trim();
}

async function inflatePdfStreamBytes(bytes: Uint8Array): Promise<string | null> {
  if (typeof DecompressionStream === 'undefined') return null;
  for (const format of ['deflate', 'deflate-raw'] as const) {
    try {
      const ds = new DecompressionStream(format);
      const writer = ds.writable.getWriter();
      const copy = new Uint8Array(bytes.byteLength);
      copy.set(bytes);
      await writer.write(copy);
      await writer.close();
      const res = await new Response(ds.readable).arrayBuffer();
      const out = new TextDecoder('latin1').decode(res);
      if (out.length > 0) return out;
    } catch {
      // Try next deflate format
    }
  }
  return null;
}

/**
 * Pure in-browser fallback PDF text extractor using Chrome's native DecompressionStream.
 * Requires zero external workers, zero .mjs modules, and zero network requests.
 */
async function extractPdfTextNative(buf: ArrayBuffer): Promise<string> {
  const bytes = new Uint8Array(buf);
  const latin = new TextDecoder('latin1').decode(bytes);
  const chunks: string[] = [];
  let pos = 0;
  let scanned = 0;
  while (pos < latin.length && scanned < 400) {
    const startIdx = latin.indexOf('stream', pos);
    if (startIdx === -1) break;
    // Skip dict token matches like "endstream"
    if (startIdx >= 3 && latin.slice(startIdx - 3, startIdx) === 'end') {
      pos = startIdx + 6;
      continue;
    }
    let dataStart = startIdx + 6;
    if (latin[dataStart] === '\r' && latin[dataStart + 1] === '\n') dataStart += 2;
    else if (latin[dataStart] === '\n' || latin[dataStart] === '\r') dataStart += 1;
    else {
      pos = startIdx + 6;
      continue;
    }
    const endIdx = latin.indexOf('endstream', dataStart);
    if (endIdx === -1) break;
    let dataEnd = endIdx;
    while (dataEnd > dataStart && (latin[dataEnd - 1] === '\n' || latin[dataEnd - 1] === '\r')) {
      dataEnd--;
    }
    const dictSlice = latin.slice(Math.max(0, startIdx - 320), startIdx);
    const isImageStream = /\/Subtype\s*\/Image\b/i.test(dictSlice);
    const isFlate = /\/FlateDecode\b/i.test(dictSlice);
    if (!isImageStream && dataEnd > dataStart && dataEnd - dataStart < 2_500_000) {
      scanned++;
      let decodedStream: string | null = null;
      if (isFlate) {
        decodedStream = await inflatePdfStreamBytes(bytes.subarray(dataStart, dataEnd));
      } else {
        decodedStream = latin.slice(dataStart, dataEnd);
      }
      if (decodedStream && (decodedStream.includes('Tj') || decodedStream.includes('TJ') || decodedStream.includes('BT'))) {
        const extracted = extractTextFromPdfContentStream(decodedStream);
        if (extracted.length > 2) chunks.push(extracted);
      }
    }
    pos = endIdx + 9;
  }
  return chunks.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

export interface PdfTextToken {
  x: number;
  y: number;
  w: number;
  h: number;
  str: string;
}

export interface PdfCardImageBox {
  x: number;
  y: number;
  w: number;
  h: number;
  dataUrl: string;
  isLogoSlot: boolean;
  label?: string;
}

export interface PdfLayoutPage {
  pageNumber: number;
  width: number;
  height: number;
  tokens: PdfTextToken[];
  images: PdfCardImageBox[];
}

const PDF_UI_SKIP_LINE_RE =
  /^(?:Sign In|Join Free|Browse by|Categories|Companies\s+.*All Categories|Post Buying Leads|Global Buyer|Directory|Related Searches|Petrol Companies|Home\s*>|Products\s+Buying Leads|Supplier Country|Search Options|Select Business Type|Show Premium Suppliers|Subscription|Trade Alert|Notify me of|My Recent History|Inquiry Basket|More Exposures|Looking for\b|Get Listed|Recommended|Content|You may also be interested|Share this page|About Us|Buying on|Selling on|Company Overview|Agent Program|Browse Categories|Manage Products|Basic Services|Trade PRO|Stay Connected|Facebook|Twitter|Instagram|Blog|Advertise with us|Products by Keyword|Search Buying Leads|Search Buyer Data|Trade OK|Credit Reports|TradeVerify|Mobile|Browse\s*:|Manufacturer Directory|Premium Suppliers|Site Map|About EC21|Contact Us|Terms & Conditions|Report Item|Online Trading Risks|Product Listing Policy|Copyright|CEO:\s*HyunMok|Go to Page|\d+\s+Company Images?|\d+\s+Matching Products?|Contact Now|\d+\s*\/\s*\d+)$/i;

const PDF_END_OF_RESULTS_RE =
  /\b(?:Page\s+\d+\s+of\s+\d+|Can['’]t find what you are looking for|Share this page\s*:|You may also be interested in\s*:|Copyright\s*\(c\)|CEO:\s*HyunMok)\b/i;

const PDF_PRINT_HEADER_RE =
  /^(?:\d{1,2}\/\d{1,2}\/\d{4},?\s+\d{1,2}:\d{2}|https?:\/\/[^\s]*\.(?:html?|php)|.*\b(?:Suppliers,\s+.*Manufacturers and Exporters|EC21\s+Inc\.?)\b)/i;

const PDF_ROLE_OF_RE =
  /^(Supplier|Manufacturer|Exporter|Buyer|Importer|Wholesaler|Distributor|Trader|Service Provider)\s+of\s+(.+)$/i;

function stripPua(s: string): string {
  return String(s || '')
    .replace(/[\uE000-\uF8FF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanCardHeading(raw: string): string {
  return scrubThirdPartyDirectoryText(stripPua(raw))
    .replace(/\b\d+\s+(?:Company Images?|Matching Products?)\b/gi, '')
    .replace(/\bContact Now\b/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function isCardNoiseHeading(raw: string): boolean {
  const s = cleanCardHeading(raw);
  if (!s || s.length < 2) return true;
  if (PAGE_MARKER_LINE_RE.test(s)) return true;
  if (PDF_UI_SKIP_LINE_RE.test(s)) return true;
  if (PDF_PRINT_HEADER_RE.test(s)) return true;
  if (PDF_END_OF_RESULTS_RE.test(s)) return true;
  if (/^Established\s+in\b/i.test(s)) return true;
  if (/^Employees\s+Total\s*:/i.test(s)) return true;
  if (/^Contact\s+Name\s*:/i.test(s)) return true;
  if (PDF_ROLE_OF_RE.test(s)) return true;
  if (/^(?:China|United States|Turkey|Russia|India|Germany|United Kingdom|Pakistan|Indonesia|Qatar|Tunisia|Kazakhstan|Ukraine|Poland|Morocco)\s*\(\d+\)/i.test(s)) return true;
  if (/^[0-9+\-()\s.,/]+$/.test(s)) return true;
  if (/^https?:\/\//i.test(s)) return true;
  return false;
}

function groupTokensIntoLines(tokens: PdfTextToken[], yTolerance = 4): Array<{ y: number; minX: number; maxX: number; text: string; tokens: PdfTextToken[] }> {
  const sorted = [...tokens].sort((a, b) => b.y - a.y || a.x - b.x);
  const groups: Array<{ ySum: number; count: number; tokens: PdfTextToken[] }> = [];
  for (const tok of sorted) {
    const last = groups[groups.length - 1];
    if (last && Math.abs(tok.y - last.ySum / last.count) <= yTolerance) {
      last.tokens.push(tok);
      last.ySum += tok.y;
      last.count += 1;
    } else {
      groups.push({ ySum: tok.y, count: 1, tokens: [tok] });
    }
  }
  return groups.map((g) => {
    const lineTokens = g.tokens.sort((a, b) => a.x - b.x);
    const joinedParts: string[] = [];
    for (let i = 0; i < lineTokens.length; i++) {
      const curr = lineTokens[i];
      const prev = lineTokens[i - 1];
      if (!prev) {
        joinedParts.push(curr.str);
      } else {
        const gap = curr.x - (prev.x + prev.w);
        if (gap > 0.8 && !/^[,.;:)]/.test(curr.str) && !/[(]$/.test(prev.str)) {
          joinedParts.push(' ' + curr.str);
        } else {
          joinedParts.push(curr.str);
        }
      }
    }
    const text = stripPua(joinedParts.join('')).replace(/\s+([,;:.])/g, '$1').trim();
    return {
      y: Math.round(g.ySum / g.count),
      minX: Math.min(...lineTokens.map((t) => t.x)),
      maxX: Math.max(...lineTokens.map((t) => t.x + t.w)),
      text,
      tokens: lineTokens,
    };
  });
}

interface ParsedCardDraft {
  pageNumber: number;
  topY: number;
  bottomY: number;
  companyName: string;
  roleWord: string;
  productsRaw: string;
  establishedYear: string;
  employees: string;
  descriptionParts: string[];
  country: string;
  city: string;
  contactName: string;
  phone: string;
  email: string;
  website: string;
  images: PdfCardImageBox[];
}

function parseLocationSplit(rawLoc: string): { country: string; city: string } {
  const clean = stripPua(rawLoc)
    .replace(/\bContact Now\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return { country: '', city: '' };
  const idx = clean.indexOf(' - ');
  if (idx !== -1) {
    return {
      country: clean.slice(0, idx).trim(),
      city: clean.slice(idx + 3).trim(),
    };
  }
  const dashMatch = clean.match(/^([A-Za-z ]{3,})\s*-\s*(.+)$/);
  if (dashMatch) {
    return { country: dashMatch[1].trim(), city: dashMatch[2].trim() };
  }
  return { country: clean, city: '' };
}

function parseFooterCluster(
  footerTokens: PdfTextToken[],
  pageWidth: number
): { country: string; city: string; contactName: string; phone: string; email: string } {
  // Determine X breakpoints dynamically from "Contact Name:" and phone glyph / "+" tokens
  const contactLabelTok = footerTokens.find((t) => /Contact\s*Name\s*:/i.test(t.str));
  const contactStartX = contactLabelTok ? contactLabelTok.x - 10 : pageWidth * 0.2;
  const phoneStartTok = footerTokens.find((t) =>
    t.x > contactStartX + 40 && (/\+\d/.test(t.str) || t.str === '\uf2a0' || t.str === '\uf095')
  );
  const contactNowTok = footerTokens.find((t) => /Contact\s*Now/i.test(t.str));
  const phoneStartX = phoneStartTok ? phoneStartTok.x - 14 : pageWidth * 0.5;
  const phoneEndX = contactNowTok ? contactNowTok.x - 14 : pageWidth * 0.62;

  const locToks: PdfTextToken[] = [];
  const contactToks: PdfTextToken[] = [];
  const phoneToks: PdfTextToken[] = [];

  for (const t of footerTokens) {
    const cleanStr = stripPua(t.str);
    if (!cleanStr || /^Contact\s*Now$/i.test(cleanStr)) continue;
    if (t.x < contactStartX) {
      locToks.push({ ...t, str: cleanStr });
    } else if (t.x < phoneStartX) {
      contactToks.push({ ...t, str: cleanStr });
    } else if (t.x < phoneEndX) {
      phoneToks.push({ ...t, str: cleanStr });
    }
  }

  const joinCol = (arr: PdfTextToken[]) =>
    arr
      .sort((a, b) => Math.abs(b.y - a.y) > 4 ? b.y - a.y : a.x - b.x)
      .map((t) => t.str)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();

  const locRaw = joinCol(locToks);
  const { country, city } = parseLocationSplit(locRaw);

  const contactRaw = joinCol(contactToks)
    .replace(/^Contact\s*Name\s*:\s*/i, '')
    .replace(/\|+/g, ' ')
    .trim();

  // Join phone tokens directly without inserting stray spaces inside wrapped digits
  const phoneJoined = phoneToks
    .sort((a, b) => Math.abs(b.y - a.y) > 4 ? b.y - a.y : a.x - b.x)
    .map((t) => t.str.trim())
    .join('')
    .replace(/\s+/g, '');

  let phone = '';
  const phoneMatch = phoneJoined.match(/\+\d[\d\-()]{6,32}/) || phoneJoined.match(/\d[\d\-()]{7,32}/);
  if (phoneMatch && !isCopyrightOrYearRange(phoneMatch[0])) {
    phone = phoneMatch[0];
  }

  const allText = footerTokens.map((t) => t.str).join(' ');
  const emailMatch = allText.match(/[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}/);
  const email = emailMatch ? emailMatch[0] : '';

  return { country, city, contactName: contactRaw, phone, email };
}

/**
 * Deterministic layout-aware B2B directory parser (handles EC21 print-to-PDF and
 * similar card directories faithfully — preserving Company Name, Role, Products,
 * Established Year, Employees Total, Description, Country/City, Contact Person,
 * cleaned Phone, cross-page wrapped contact bars, and real per-card PDF images).
 */
export function parseStructuredDirectoryPages(pages: PdfLayoutPage[]): ImportStagingRow[] {
  const cards: ParsedCardDraft[] = [];
  let reachedEnd = false;

  for (const page of pages) {
    if (reachedEnd) break;
    // Detect Page 1 sidebar width (left "Supplier Country" / "Search Options", right "Looking for")
    const hasLeftSidebar = page.tokens.some(
      (t) => t.x < 110 && /^(?:Supplier Country|Search Options|My Recent History)$/i.test(stripPua(t.str))
    );
    const leftCutoff = hasLeftSidebar ? 140 : 20;
    const rightAdCutoff = page.width * 0.85; // keep full card bar incl. Page 1 phone at x=559..615; exclude right ad column at x>=730

    const contentTokens = page.tokens.filter((t) => {
      if (t.x < leftCutoff || t.x > rightAdCutoff) return false;
      if (t.y < 26 || t.y > page.height - 26) {
        // Keep top/bottom print headers only to filter them out cleanly
        const s = stripPua(t.str);
        if (PDF_PRINT_HEADER_RE.test(s) || /^Inquiry Basket/i.test(s) || /^\d+\/\d+$/.test(s)) {
          return false;
        }
      }
      const s = stripPua(t.str);
      if (!s) return false;
      if (/^Inquiry Basket/i.test(s)) return false;
      if (PDF_PRINT_HEADER_RE.test(s)) return false;
      if (/^\d{1,2}\/\d{1,2}\/\d{4},?\s+\d{1,2}:\d{2}$/.test(s)) return false;
      if (/^\d+\s*\/\s*\d+$/.test(s)) return false;
      return true;
    });

    const lines = groupTokensIntoLines(contentTokens, 4);
    const footerLineIdxSet = new Set<number>();

    // Helper: collect wrapped footer tokens around a "Contact Name:" line
    const consumeFooterAround = (lineIdx: number) => {
      const centerLine = lines[lineIdx];
      const yMin = centerLine.y - 12;
      const yMax = centerLine.y + 12;
      const cluster: PdfTextToken[] = [];
      for (let j = 0; j < lines.length; j++) {
        const l = lines[j];
        if (l.y >= yMin && l.y <= yMax) {
          // Ensure we don't accidentally swallow a card title or description line
          if (j !== lineIdx && (PDF_ROLE_OF_RE.test(l.text) || /^Established\s+in\b/i.test(l.text))) continue;
          if (j !== lineIdx && l.text.length > 42 && !/[+\d]{6,}/.test(l.text)) continue;
          cluster.push(...l.tokens);
          footerLineIdxSet.add(j);
        }
      }
      return {
        parsed: parseFooterCluster(cluster, page.width),
        bottomY: Math.min(...cluster.map((t) => t.y)),
      };
    };

    // Pass 1: find all card anchors ("Supplier/Manufacturer/... of ...") and footer bars ("Contact Name:")
    const cardAnchors: number[] = [];
    for (let i = 0; i < lines.length; i++) {
      const txt = lines[i].text;
      if (PDF_END_OF_RESULTS_RE.test(txt)) {
        reachedEnd = true;
        lines.length = i; // truncate everything below end-of-results marker
        break;
      }
      if (/Contact\s*Name\s*:/i.test(txt)) {
        footerLineIdxSet.add(i);
      }
      if (PDF_ROLE_OF_RE.test(txt) && !footerLineIdxSet.has(i)) {
        cardAnchors.push(i);
      }
    }

    // Handle cross-page wrapped contact bar at top of page (before first card anchor on page > 1)
    const firstAnchorIdx = cardAnchors.length > 0 ? cardAnchors[0] : lines.length;
    for (let i = 0; i < firstAnchorIdx; i++) {
      if (/Contact\s*Name\s*:/i.test(lines[i].text) && cards.length > 0) {
        const prevCard = cards[cards.length - 1];
        const { parsed } = consumeFooterAround(i);
        if (!prevCard.contactName && parsed.contactName) prevCard.contactName = parsed.contactName;
        if (!prevCard.country && parsed.country) prevCard.country = parsed.country;
        if (!prevCard.city && parsed.city) prevCard.city = parsed.city;
        if (!prevCard.phone && parsed.phone) prevCard.phone = parsed.phone;
        if (!prevCard.email && parsed.email) prevCard.email = parsed.email;
      }
    }

    // Build cards for this page
    const pageCards: ParsedCardDraft[] = [];
    for (let a = 0; a < cardAnchors.length; a++) {
      const roleIdx = cardAnchors[a];
      const nextRoleIdx = a + 1 < cardAnchors.length ? cardAnchors[a + 1] : lines.length;
      const roleLine = lines[roleIdx];
      const roleMatch = roleLine.text.match(PDF_ROLE_OF_RE);
      if (!roleMatch) continue;

      // Look back up to 3 lines for the company name (skipping "1 Company Images" / "2 Matching Products" / footer)
      let companyName = '';
      let topY = roleLine.y + 18;
      for (let back = 1; back <= 4 && roleIdx - back >= 0; back++) {
        const candIdx = roleIdx - back;
        if (footerLineIdxSet.has(candIdx)) break;
        const candLine = lines[candIdx];
        const cleanedCand = cleanCardHeading(candLine.text);
        if (/^\d+\s+(?:Company Images?|Matching Products?)$/i.test(stripPua(candLine.text))) {
          topY = Math.max(topY, candLine.y + 14);
          continue;
        }
        if (isCardNoiseHeading(cleanedCand)) continue;
        // Skip wrapped fragments of a previous card's footer (like "AKKOZIEV" or "05528965796")
        if (candLine.y < roleLine.y + 6) continue;
        companyName = cleanedCand;
        topY = Math.max(topY, candLine.y + 16);
        break;
      }

      if (!companyName) continue;

      const roleWord = roleMatch[1];
      let productsRaw = roleMatch[2].trim();
      let establishedYear = '';
      let employees = '';
      const descriptionParts: string[] = [];
      let country = '';
      let city = '';
      let contactName = '';
      let phone = '';
      let email = '';
      let website = '';
      let bottomY = Math.max(20, roleLine.y - 100);
      let sawEstablished = false;

      // Scan forward until next card heading (or footer bar)
      for (let j = roleIdx + 1; j < nextRoleIdx; j++) {
        const l = lines[j];
        const txt = l.text;
        if (!txt) continue;
        if (PDF_END_OF_RESULTS_RE.test(txt)) {
          reachedEnd = true;
          break;
        }
        if (/^\d+\s+(?:Company Images?|Matching Products?)$/i.test(txt)) continue;

        if (/Contact\s*Name\s*:/i.test(txt)) {
          const { parsed, bottomY: fBot } = consumeFooterAround(j);
          country = country || parsed.country;
          city = city || parsed.city;
          contactName = contactName || parsed.contactName;
          phone = phone || parsed.phone;
          email = email || parsed.email;
          bottomY = Math.min(bottomY, fBot - 8);
          break;
        }
        if (footerLineIdxSet.has(j)) continue;

        // If this is the very last 1-2 lines before the NEXT card anchor, it's the next card's title!
        if (a + 1 < cardAnchors.length && j >= nextRoleIdx - 2) {
          const isNextHeading = !isCardNoiseHeading(cleanCardHeading(txt)) && l.y - lines[nextRoleIdx].y <= 46;
          if (isNextHeading && !/^Established\s+in\b/i.test(txt)) {
            bottomY = Math.max(20, l.y + 12);
            break;
          }
        }

        const estMatch = txt.match(/Established\s+in\s+(\d{4})/i);
        const empMatch = txt.match(/Employees\s+Total\s*:\s*([A-Za-z0-9\s\-+]+)/i);
        if (estMatch || empMatch) {
          sawEstablished = true;
          if (estMatch) establishedYear = estMatch[1];
          if (empMatch) employees = empMatch[1].trim();
          continue;
        }

        if (!sawEstablished) {
          // Wrapped continuation line of "Supplier of ..."
          productsRaw += ' ' + txt;
          continue;
        }

        // Capture any printed non-blocked email or website URL inside the description
        if (!email) {
          const em = txt.match(/[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}/);
          if (em) email = em[0];
        }
        if (!website) {
          const urlMatches = txt.match(/https?:\/\/[^\s,;)"]+/gi) || [];
          for (const u of urlMatches) {
            const trimmedU = u.replace(/[.,;]+$/, '');
            if (!isBlockedDirectoryHostOrUrl(trimmedU)) {
              website = trimmedU;
              break;
            }
          }
        }

        const scrubbedLine = scrubThirdPartyDirectoryText(txt);
        if (scrubbedLine && !PDF_UI_SKIP_LINE_RE.test(scrubbedLine)) {
          descriptionParts.push(scrubbedLine);
        }
      }

      const cardDraft: ParsedCardDraft = {
        pageNumber: page.pageNumber,
        topY,
        bottomY: Math.min(topY - 24, bottomY),
        companyName,
        roleWord,
        productsRaw: scrubThirdPartyDirectoryText(productsRaw),
        establishedYear,
        employees,
        descriptionParts,
        country,
        city,
        contactName,
        phone,
        email,
        website,
        images: [],
      };
      pageCards.push(cardDraft);
      cards.push(cardDraft);
    }

    // Assign each extracted PDF image on this page to the matching card by vertical center Y
    const validImages = (page.images || []).filter(
      (img) => img.dataUrl && img.x < rightAdCutoff && img.x >= (hasLeftSidebar ? 140 : 20)
    );
    for (const img of validImages) {
      const cy = img.y + img.h / 2;
      let matched: ParsedCardDraft | null = null;
      let bestDist = Infinity;
      for (const c of pageCards) {
        if (cy <= c.topY + 18 && cy >= c.bottomY - 12) {
          const mid = (c.topY + c.bottomY) / 2;
          const dist = Math.abs(cy - mid);
          if (dist < bestDist) {
            bestDist = dist;
            matched = c;
          }
        }
      }
      if (!matched) {
        // Fallback: closest card whose topY is above the image
        for (const c of pageCards) {
          if (cy <= c.topY + 24) {
            const dist = Math.abs(cy - (c.topY - 36));
            if (dist < bestDist && dist < 130) {
              bestDist = dist;
              matched = c;
            }
          }
        }
      }
      if (matched) {
        matched.images.push(img);
      }
    }
  }

  // Convert parsed cards to clean ImportStagingRow objects
  const rows: ImportStagingRow[] = [];
  for (const c of cards) {
    const isBuyer = /\b(?:buyer|importer)\b/i.test(c.roleWord);
    const entityType: ImportEntityType = isBuyer ? 'buyer' : 'supplier';
    const productList = c.productsRaw
      .split(/\s*[,;]\s*|\s+-\s*/)
      .map((p) => p.replace(/^and\s+/i, '').trim())
      .filter((p) => p.length >= 2 && p.length <= 80);

    const descText = scrubThirdPartyDirectoryText(c.descriptionParts.join(' '));
    const fullTitle = c.productsRaw ? c.productsRaw.slice(0, 180) : '';

    // Order images: real company/product photos (right column) first, then company logo
    const sortedImgs = [...c.images].sort((a, b) => Number(a.isLogoSlot) - Number(b.isLogoSlot));
    const imageCandidates: ImportImageCandidate[] = sortedImgs.slice(0, 6).map((img, idx) => ({
      id: createLocalId(`pdfimg${c.pageNumber}`),
      label: img.label || (img.isLogoSlot ? `${c.companyName} logo` : `${c.companyName} photo ${idx + 1}`),
      dataUrl: img.dataUrl,
      source: `pdf#page=${c.pageNumber}`,
    }));

    const cleanedPhone = cleanupPhoneWithWarning(c.phone, c.country);
    const warnings: string[] = [...cleanedPhone.warnings];
    if (!c.email) {
      warnings.push('No email printed in PDF — use Google Auto-Fill to fetch.');
    }

    const row = cleanupStagingRow({
      entityType,
      companyName: c.companyName,
      title: fullTitle,
      contactName: c.contactName,
      email: c.email,
      phone: cleanedPhone.phone,
      website: c.website,
      country: c.country,
      city: c.city,
      sector: normalizeTradeSector(`${c.companyName} ${c.productsRaw} ${descText}`),
      description: descText || `${c.roleWord} of ${c.productsRaw}`.slice(0, 420),
      establishedYear: c.establishedYear,
      employees: c.employees,
      products: productList,
      rawExcerpt: `${c.companyName} | ${c.roleWord} of ${c.productsRaw} | Est. ${c.establishedYear} | Emp: ${c.employees} | ${c.country}${c.city ? ' - ' + c.city : ''} | Contact: ${c.contactName} | ${cleanedPhone.phone}`.slice(0, 460),
      warnings,
      imageCandidates,
      selectedImageUrl: imageCandidates[0]?.dataUrl || '',
      status: 'pending',
    });

    if (!isStagingNoiseRow(row)) {
      rows.push(row);
    }
  }

  return markStagingDuplicates(rows);
}

/**
 * Fallback line-based directory parser (for native stream fallback without coordinates).
 */
export function parseStructuredDirectoryText(rawText: string): ImportStagingRow[] {
  const rawLines = rawText
    .split(/\r?\n/)
    .map((l) => stripPua(l))
    .filter(Boolean);
  const cards: Array<{
    companyName: string;
    roleWord: string;
    productsRaw: string;
    establishedYear: string;
    employees: string;
    descriptionParts: string[];
    country: string;
    city: string;
    contactName: string;
    phone: string;
  }> = [];

  for (let i = 0; i < rawLines.length; i++) {
    const line = rawLines[i];
    if (PDF_END_OF_RESULTS_RE.test(line)) break;
    const roleMatch = line.match(PDF_ROLE_OF_RE);
    if (!roleMatch) continue;
    let companyName = '';
    for (let back = 1; back <= 3 && i - back >= 0; back++) {
      const cand = cleanCardHeading(rawLines[i - back]);
      if (!isCardNoiseHeading(cand)) {
        companyName = cand;
        break;
      }
    }
    if (!companyName) continue;
    const draft = {
      companyName,
      roleWord: roleMatch[1],
      productsRaw: roleMatch[2].trim(),
      establishedYear: '',
      employees: '',
      descriptionParts: [] as string[],
      country: '',
      city: '',
      contactName: '',
      phone: '',
    };
    let sawEst = false;
    for (let j = i + 1; j < rawLines.length; j++) {
      const l = rawLines[j];
      if (PDF_END_OF_RESULTS_RE.test(l) || PDF_ROLE_OF_RE.test(l)) break;
      const estM = l.match(/Established\s+in\s+(\d{4})/i);
      const empM = l.match(/Employees\s+Total\s*:\s*([A-Za-z0-9\s\-+]+)/i);
      if (estM || empM) {
        sawEst = true;
        if (estM) draft.establishedYear = estM[1];
        if (empM) draft.employees = empM[1].trim();
        continue;
      }
      if (/Contact\s*Name\s*:/i.test(l)) {
        const cm = l.match(/Contact\s*Name\s*:\s*([^|+]+)/i);
        if (cm) draft.contactName = cm[1].trim();
        const pm = l.match(/\+\d[\d\-() ]{6,30}/);
        if (pm && !isCopyrightOrYearRange(pm[0])) draft.phone = pm[0].replace(/\s+/g, '');
        const locPart = l.split(/Contact\s*Name\s*:/i)[0].replace(/\|/g, '').trim();
        const loc = parseLocationSplit(locPart);
        draft.country = loc.country;
        draft.city = loc.city;
        break;
      }
      if (sawEst && !PDF_UI_SKIP_LINE_RE.test(l) && !isCardNoiseHeading(l)) {
        draft.descriptionParts.push(scrubThirdPartyDirectoryText(l));
      } else if (!sawEst) {
        draft.productsRaw += ' ' + l;
      }
    }
    cards.push(draft);
  }

  return markStagingDuplicates(
    cards.map((c) => {
      const isBuyer = /\b(?:buyer|importer)\b/i.test(c.roleWord);
      const cleanedPhone = cleanupPhoneWithWarning(c.phone, c.country);
      return cleanupStagingRow({
        entityType: isBuyer ? 'buyer' : 'supplier',
        companyName: c.companyName,
        title: c.productsRaw.slice(0, 180),
        contactName: c.contactName,
        phone: cleanedPhone.phone,
        country: c.country,
        city: c.city,
        establishedYear: c.establishedYear,
        employees: c.employees,
        products: c.productsRaw.split(/\s*[,;]\s*/).filter((p) => p.length >= 2),
        description: c.descriptionParts.join(' '),
        warnings: cleanedPhone.warnings,
        status: 'pending',
      });
    })
  );
}

function mulPdfMatrix(m1: number[], m2: number[]): number[] {
  return [
    m1[0] * m2[0] + m1[2] * m2[1],
    m1[1] * m2[0] + m1[3] * m2[1],
    m1[0] * m2[2] + m1[2] * m2[3],
    m1[1] * m2[2] + m1[3] * m2[3],
    m1[0] * m2[4] + m1[2] * m2[5] + m1[4],
    m1[1] * m2[4] + m1[3] * m2[5] + m1[5],
  ];
}

function isCanvasMostlyBlank(ctx: CanvasRenderingContext2D, w: number, h: number): boolean {
  try {
    const img = ctx.getImageData(0, 0, w, h).data;
    let nonWhite = 0;
    const step = Math.max(4, Math.floor(img.length / 4000) * 4);
    let total = 0;
    for (let i = 0; i < img.length; i += step) {
      total++;
      const r = img[i];
      const g = img[i + 1];
      const b = img[i + 2];
      if (r < 245 || g < 245 || b < 245) nonWhite++;
    }
    return total > 0 && nonWhite / total < 0.008;
  } catch {
    return false;
  }
}

async function extractEmbeddedCardImagesFromPage(
  page: any,
  opsEnum: any,
  vpScale1: { width: number; height: number },
  hasLeftSidebar: boolean
): Promise<PdfCardImageBox[]> {
  if (typeof document === 'undefined' || !opsEnum) return [];
  const results: PdfCardImageBox[] = [];
  let boxes: Array<{ x: number; y: number; w: number; h: number }> = [];

  try {
    const opList = await page.getOperatorList();
    let ctm = [1, 0, 0, 1, 0, 0];
    const stack: number[][] = [];
    for (let i = 0; i < opList.fnArray.length; i++) {
      const fn = opList.fnArray[i];
      const args = opList.argsArray[i];
      if (fn === opsEnum.save) {
        stack.push([...ctm]);
      } else if (fn === opsEnum.restore) {
        ctm = stack.pop() || [1, 0, 0, 1, 0, 0];
      } else if (fn === opsEnum.transform && Array.isArray(args) && args.length === 6) {
        ctm = mulPdfMatrix(ctm, args);
      } else if (
        fn === opsEnum.paintImageXObject ||
        fn === opsEnum.paintInlineImageXObject
      ) {
        const w = Math.abs(ctm[0]);
        const h = Math.abs(ctm[3]);
        const x = ctm[0] < 0 ? ctm[4] + ctm[0] : ctm[4];
        const y = ctm[3] < 0 ? ctm[5] + ctm[3] : ctm[5];
        // Filter out tiny icons, full-page box shadows, top banners, and right-sidebar ads
        const leftLimit = hasLeftSidebar ? 140 : 20;
        const rightLimit = vpScale1.width * 0.85;
        if (
          w >= 24 &&
          h >= 20 &&
          w <= 240 &&
          h <= 180 &&
          x >= leftLimit &&
          x + w <= rightLimit + 20 &&
          y >= 24 &&
          y + h <= vpScale1.height - 22
        ) {
          boxes.push({ x, y, w, h });
        }
      }
    }
  } catch {
    return [];
  }

  if (boxes.length === 0) return [];

  // Deduplicate overlapping boxes
  boxes = boxes.filter(
    (b, idx) =>
      !boxes.some(
        (o, j) =>
          j < idx &&
          Math.abs(o.x - b.x) < 6 &&
          Math.abs(o.y - b.y) < 6 &&
          Math.abs(o.w - b.w) < 6 &&
          Math.abs(o.h - b.h) < 6
      )
  );

  try {
    const renderScale = 1.5;
    const viewport = page.getViewport({ scale: renderScale });
    const fullCanvas = document.createElement('canvas');
    fullCanvas.width = Math.round(viewport.width);
    fullCanvas.height = Math.round(viewport.height);
    const fullCtx = fullCanvas.getContext('2d');
    if (!fullCtx) return [];

    fullCtx.fillStyle = '#ffffff';
    fullCtx.fillRect(0, 0, fullCanvas.width, fullCanvas.height);

    await page.render({ canvasContext: fullCtx, viewport, canvas: fullCanvas } as Parameters<typeof page.render>[0]).promise;

    for (const box of boxes) {
      const rect = viewport.convertToViewportRectangle([box.x, box.y, box.x + box.w, box.y + box.h]);
      const rx = Math.max(0, Math.floor(Math.min(rect[0], rect[2])));
      const ry = Math.max(0, Math.floor(Math.min(rect[1], rect[3])));
      const rw = Math.min(fullCanvas.width - rx, Math.ceil(Math.abs(rect[2] - rect[0])));
      const rh = Math.min(fullCanvas.height - ry, Math.ceil(Math.abs(rect[3] - rect[1])));
      if (rw < 30 || rh < 24) continue;

      // Upscale small thumbnails modestly so they stay crisp inside UI cards
      const maxDim = 360;
      const scaleOut = Math.min(2.5, Math.min(maxDim / rw, maxDim / rh));
      const outW = Math.max(48, Math.round(rw * Math.max(1, scaleOut)));
      const outH = Math.max(48, Math.round(rh * Math.max(1, scaleOut)));

      const cropCanvas = document.createElement('canvas');
      cropCanvas.width = outW;
      cropCanvas.height = outH;
      const cropCtx = cropCanvas.getContext('2d');
      if (!cropCtx) continue;
      cropCtx.fillStyle = '#ffffff';
      cropCtx.fillRect(0, 0, outW, outH);
      cropCtx.imageSmoothingEnabled = true;
      cropCtx.imageSmoothingQuality = 'high';
      cropCtx.drawImage(fullCanvas, rx, ry, rw, rh, 0, 0, outW, outH);

      if (isCanvasMostlyBlank(cropCtx, outW, outH)) continue;

      const dataUrl = cropCanvas.toDataURL('image/jpeg', 0.85);
      // Left-column thumbnails in EC21 cards are company logos (x < 220 on page 1, x < 120 on pages 2+)
      const isLogoSlot = box.x < (hasLeftSidebar ? 225 : 120);
      results.push({
        x: box.x,
        y: box.y,
        w: box.w,
        h: box.h,
        dataUrl,
        isLogoSlot,
      });
    }
  } catch {
    return [];
  }

  return results;
}

async function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`Timed out during ${label} (${ms}ms)`)), ms);
      }),
    ]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

async function fetchWorkerAsJsBlobUrl(url: string, timeoutMs = 4500): Promise<string | null> {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : undefined;
  try {
    const res = await fetch(url, {
      credentials: 'same-origin',
      signal: controller?.signal,
    });
    if (!res.ok) return null;
    const code = await res.text();
    if (!code || code.trim().startsWith('<')) return null;
    const blob = new Blob([code], { type: 'text/javascript' });
    return URL.createObjectURL(blob);
  } catch {
    return null;
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

async function parsePdfFile(
  file: File,
  onProgress?: (msg: string) => void
): Promise<ParsedFileResult> {
  onProgress?.(`Reading ${file.name}...`);
  const buf = await file.arrayBuffer();
  const warnings: string[] = [];
  let blobUrlToRevoke: string | null = null;

  const processPdfDocument = async (
    pdfjs: typeof import('pdfjs-dist'),
    workerSrcValue: string
  ): Promise<ParsedFileResult | null> => {
    if (pdfjs.GlobalWorkerOptions && workerSrcValue) {
      pdfjs.GlobalWorkerOptions.workerSrc = workerSrcValue;
    }
    const loadingTask = pdfjs.getDocument({
      data: new Uint8Array(buf.slice(0)),
      isEvalSupported: false,
      useSystemFonts: true,
    } as Parameters<typeof pdfjs.getDocument>[0]);

    let pdf: any;
    try {
      pdf = await withTimeout(loadingTask.promise, 10000, 'PDF initialization');
    } catch (err) {
      try {
        void loadingTask.destroy?.();
      } catch {
        // ignore cleanup errors
      }
      throw err;
    }

    const maxPages = Math.min(pdf.numPages, 25);
    const layoutPages: PdfLayoutPage[] = [];
    const pageTexts: string[] = [];
    const allImages: ImportImageCandidate[] = [];
    let reachedEndMarker = false;

    for (let p = 1; p <= maxPages; p++) {
      onProgress?.(`Extracting PDF page ${p}/${maxPages} (${file.name})...`);
      const page = await withTimeout<any>(pdf.getPage(p), 6000, `page ${p} load`);
      const vpScale1 = page.getViewport({ scale: 1 });
      const tc = await withTimeout<any>(page.getTextContent(), 6000, `page ${p} text`);
      const tokens: PdfTextToken[] = [];
      for (const it of tc.items) {
        if (!('str' in it) || !it.str || !it.str.trim()) continue;
        const x = Array.isArray(it.transform) ? Number(it.transform[4] || 0) : 0;
        const y = Array.isArray(it.transform) ? Number(it.transform[5] || 0) : 0;
        tokens.push({
          x,
          y,
          w: Number(it.width || 0),
          h: Number(it.height || 0),
          str: it.str,
        });
      }

      const hasLeftSidebar = tokens.some(
        (t) => t.x < 110 && /^(?:Supplier Country|Search Options|My Recent History)$/i.test(stripPua(t.str))
      );

      const grouped = groupTokensIntoLines(tokens, 4);
      const pageTextClean = grouped
        .map((l) => l.text)
        .filter((t) => t && !PDF_PRINT_HEADER_RE.test(t) && !/^Inquiry Basket/i.test(t) && !PAGE_MARKER_LINE_RE.test(t))
        .join('\n')
        .trim();
      if (pageTextClean) pageTexts.push(pageTextClean);

      const isFooterOnlyPage =
        /Copyright\s*\(c\)|CEO:\s*HyunMok/i.test(pageTextClean) &&
        !PDF_ROLE_OF_RE.test(pageTextClean) &&
        !/Contact\s*Name\s*:/i.test(pageTextClean);

      let extractedCardImages: PdfCardImageBox[] = [];
      if (!reachedEndMarker && !isFooterOnlyPage && tokens.length > 5) {
        try {
          extractedCardImages = await withTimeout(
            extractEmbeddedCardImagesFromPage(
              page,
              pdfjs.OPS,
              { width: vpScale1.width, height: vpScale1.height },
              hasLeftSidebar
            ),
            10000,
            `page ${p} images`
          );
          for (const ci of extractedCardImages) {
            if (allImages.length < 48) {
              allImages.push({
                id: createLocalId(`pdfimg${p}`),
                label: ci.isLogoSlot ? `Page ${p} logo` : `Page ${p} photo`,
                dataUrl: ci.dataUrl,
                source: `${file.name}#page=${p}`,
              });
            }
          }
        } catch {
          // Keep extracted text even if a page image fails or times out
          extractedCardImages = [];
        }
      }

      // Scanned PDF page fallback
      if (pageTextClean.length < 80 && allImages.length < 4 && typeof document !== 'undefined') {
        try {
          const viewport = page.getViewport({ scale: 1.5 });
          const canvas = document.createElement('canvas');
          canvas.width = Math.min(1400, Math.round(viewport.width));
          canvas.height = Math.min(1800, Math.round(viewport.height));
          const ctx = canvas.getContext('2d');
          if (ctx) {
            await withTimeout(
              page.render({ canvasContext: ctx, viewport, canvas } as Parameters<typeof page.render>[0]).promise,
              4000,
              `page ${p} render`
            );
            if (canvas.width >= 120 && canvas.height >= 120) {
              allImages.push({
                id: createLocalId('pdfpg'),
                label: `Page ${p} render`,
                dataUrl: canvas.toDataURL('image/jpeg', 0.82),
                source: `${file.name}#page=${p}`,
              });
            }
          }
        } catch {
          // Ignore canvas render errors
        }
      }

      try {
        page.cleanup?.();
      } catch {
        // ignore cleanup error
      }

      layoutPages.push({
        pageNumber: p,
        width: vpScale1.width,
        height: vpScale1.height,
        tokens,
        images: extractedCardImages,
      });

      if (PDF_END_OF_RESULTS_RE.test(pageTextClean)) {
        reachedEndMarker = true;
      }
    }

    onProgress?.(`Structuring extracted records from ${file.name}...`);
    const structuredRows = parseStructuredDirectoryPages(layoutPages);
    if (structuredRows.length > 0) {
      return {
        kind: 'rows',
        fileName: file.name,
        sourceType: 'pdf_directory',
        text: pageTexts.join('\n\n'),
        rows: structuredRows,
        imageCandidates: allImages,
        imageDataUrl: allImages[0]?.dataUrl,
        warnings:
          pdf.numPages > maxPages
            ? [`Processed first ${maxPages} of ${pdf.numPages} PDF pages.`]
            : [],
      };
    }

    return {
      kind: 'text',
      fileName: file.name,
      sourceType: 'pdf',
      text: pageTexts.join('\n\n'),
      rows: [],
      imageCandidates: allImages,
      imageDataUrl: allImages[0]?.dataUrl,
      warnings:
        pdf.numPages > maxPages
          ? [`Processed first ${maxPages} of ${pdf.numPages} PDF pages.`]
          : [],
    };
  };

  const tryPdfJs = async (): Promise<ParsedFileResult | null> => {
    onProgress?.('Loading PDF engine...');
    const pdfjs = await withTimeout(import('pdfjs-dist'), 8000, 'PDF.js engine load');
    const version = pdfjs.version || '6.5.438';

    // 1) Primary zero-worker same-origin mode: load worker module directly into globalThis.pdfjsWorker
    //    so PDF.js uses #mainThreadWorkerMessageHandler without spawning external Workers, CDN fetches, or Blob URLs.
    try {
      const g = globalThis as Record<string, unknown>;
      if (!(g.pdfjsWorker as { WorkerMessageHandler?: unknown } | undefined)?.WorkerMessageHandler) {
        const workerMod = await withTimeout(
          import('pdfjs-dist/build/pdf.worker.min.mjs'),
          8000,
          'bundled PDF worker'
        );
        if (workerMod?.WorkerMessageHandler) {
          g.pdfjsWorker = workerMod;
        }
      }
      if ((g.pdfjsWorker as { WorkerMessageHandler?: unknown } | undefined)?.WorkerMessageHandler) {
        const inBundleRes = await processPdfDocument(pdfjs, 'bundled-main-thread');
        if (inBundleRes) return inBundleRes;
      }
    } catch {
      // Fall through to CDN Blob Worker fallback if in-bundle import fails
    }

    const candidateWorkerUrls: string[] = [
      `https://cdn.jsdelivr.net/npm/pdfjs-dist@${version}/build/pdf.worker.min.mjs`,
      `https://unpkg.com/pdfjs-dist@${version}/build/pdf.worker.min.mjs`,
    ];

    let lastErr: unknown = null;
    for (const candidateUrl of candidateWorkerUrls) {
      if (blobUrlToRevoke) {
        try { URL.revokeObjectURL(blobUrlToRevoke); } catch {}
        blobUrlToRevoke = null;
      }
      const blobUrl = await fetchWorkerAsJsBlobUrl(candidateUrl, 4500);
      if (!blobUrl) continue;
      blobUrlToRevoke = blobUrl;

      try {
        const res = await processPdfDocument(pdfjs, blobUrl);
        if (res) return res;
      } catch (err) {
        lastErr = err;
        if (pdfjs.GlobalWorkerOptions) {
          pdfjs.GlobalWorkerOptions.workerSrc = '';
        }
      }
    }
    if (lastErr) {
      warnings.push('Used built-in PDF stream extractor fallback.');
    }
    return null;
  };

  try {
    const pdfJsResult = await tryPdfJs();
    if (pdfJsResult && (pdfJsResult.rows.length > 0 || pdfJsResult.text.trim().length > 0 || pdfJsResult.imageCandidates.length > 0)) {
      return pdfJsResult;
    }
  } catch {
    warnings.push('Used built-in PDF stream extractor fallback.');
  } finally {
    if (blobUrlToRevoke) {
      try { URL.revokeObjectURL(blobUrlToRevoke); } catch {}
    }
  }

  // Final zero-worker pure-browser fallback using native Chrome DecompressionStream
  onProgress?.('Running built-in browser PDF stream extractor...');
  const nativeText = await withTimeout(extractPdfTextNative(buf), 8000, 'native PDF stream extraction');
  const alphaWords = nativeText.match(/[A-Za-z]{3,}/g) || [];
  if (nativeText.length > 20 && alphaWords.length >= 3) {
    const fallbackRows = parseStructuredDirectoryText(nativeText);
    if (fallbackRows.length > 0) {
      return {
        kind: 'rows',
        fileName: file.name,
        sourceType: 'pdf_directory',
        text: nativeText,
        rows: fallbackRows,
        imageCandidates: [],
        warnings,
      };
    }
    return {
      kind: 'text',
      fileName: file.name,
      sourceType: 'pdf',
      text: nativeText,
      rows: [],
      imageCandidates: [],
      warnings,
    };
  }

  throw new Error(
    'Could not read text from this PDF in Chrome. Please hard-refresh (Ctrl+Shift+R) and try again, or upload screenshots (PNG/JPG) / CSV / XLSX.'
  );
}

export async function runOfflineOcrFallback(dataUrl: string): Promise<string> {
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('eng');
  try {
    const result = await worker.recognize(dataUrl);
    return (result.data?.text || '').trim();
  } finally {
    await worker.terminate();
  }
}

export async function parseUploadedFile(
  file: File,
  onProgress?: (msg: string) => void
): Promise<ParsedFileResult> {
  if (file.size > MAX_IMPORT_FILE_BYTES) {
    throw new Error('File exceeds the 15 MB Smart Importer limit.');
  }
  const lower = file.name.toLowerCase();

  if (/\.(xlsx|xls|xlsb|ods)$/i.test(lower)) {
    const buf = await file.arrayBuffer();
    const workbook = XLSX.read(buf, { type: 'array' });
    const images = lower.endsWith('.xlsx') ? await extractZipImages(buf, 'xl/media/') : [];
    const sheetNames = workbook.SheetNames || [];
    const firstSheet = sheetNames[0] || '';
    const rows = firstSheet ? extractSheetRows(workbook, firstSheet, images) : [];
    return {
      kind: 'sheets',
      fileName: file.name,
      sourceType: 'excel',
      text: '',
      rows,
      sheetNames,
      selectedSheet: firstSheet,
      rawWorkbook: workbook,
      imageCandidates: images,
      warnings: rows.length >= MAX_IMPORT_ROWS ? [`Capped at ${MAX_IMPORT_ROWS} rows.`] : [],
    };
  }

  if (/\.(csv|tsv)$/i.test(lower)) {
    const text = await file.text();
    const parsed = await new Promise<Papa.ParseResult<string[]>>((resolve, reject) => {
      if (typeof Worker !== 'undefined') {
        Papa.parse<string[]>(text, {
          worker: true,
          skipEmptyLines: true,
          complete: resolve,
          error: reject,
        });
      } else {
        Papa.parse<string[]>(text, {
          skipEmptyLines: true,
          complete: resolve,
          error: reject,
        });
      }
    });
    const rows = matrixToStagingRows(parsed.data || []);
    return {
      kind: 'rows',
      fileName: file.name,
      sourceType: 'csv',
      text,
      rows,
      imageCandidates: [],
      warnings: [],
    };
  }

  if (lower.endsWith('.pdf')) {
    return parsePdfFile(file, onProgress);
  }

  if (lower.endsWith('.docx')) {
    const buf = await file.arrayBuffer();
    const mammothMod = await import('mammoth/mammoth.browser');
    const mammoth = (mammothMod.default || mammothMod) as {
      convertToHtml: (
        input: { arrayBuffer: ArrayBuffer },
        opts?: Record<string, unknown>
      ) => Promise<{ value: string }>;
    };
    const res = await mammoth.convertToHtml({ arrayBuffer: buf }, { externalFileAccess: false });
    const cleanText = stripHtmlToCleanText(res.value || '');
    const images = await extractZipImages(buf, 'word/media/');
    return {
      kind: 'text',
      fileName: file.name,
      sourceType: 'docx',
      text: cleanText,
      rows: [],
      imageCandidates: images,
      warnings: [],
    };
  }

  if (/\.(png|jpe?g|webp)$/i.test(lower)) {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Failed to read image file.'));
      reader.readAsDataURL(file);
    });
    const imgCand: ImportImageCandidate = {
      id: createLocalId('img'),
      label: file.name,
      dataUrl,
      source: file.name,
    };
    return {
      kind: 'image',
      fileName: file.name,
      sourceType: 'image',
      text: '',
      rows: [],
      imageCandidates: [imgCand],
      imageDataUrl: dataUrl,
      warnings: [],
    };
  }

  const rawText = await file.text();

  if (/\.(html?|xhtml)$/i.test(lower)) {
    return {
      kind: 'text',
      fileName: file.name,
      sourceType: 'html',
      text: stripHtmlToCleanText(rawText),
      rows: [],
      imageCandidates: [],
      warnings: [],
    };
  }

  if (lower.endsWith('.vcf')) {
    return {
      kind: 'rows',
      fileName: file.name,
      sourceType: 'vcf',
      text: rawText,
      rows: parseVcfText(rawText),
      imageCandidates: [],
      warnings: [],
    };
  }

  if (lower.endsWith('.json')) {
    try {
      const parsed = JSON.parse(rawText);
      const list = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.records)
          ? parsed.records
          : [parsed];
      const rows: ImportStagingRow[] = list
        .slice(0, MAX_IMPORT_ROWS)
        .filter((item: unknown): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
        .map((item: Record<string, unknown>) => {
          const draft: Record<string, unknown> = {};
          for (const [k, v] of Object.entries(item)) {
            const norm = normalizeHeaderKey(k);
            const mapped = ALLOWED_FIELD_MAP[norm];
            if (mapped && v !== null && v !== undefined) {
              safeAssignField(draft, String(mapped), String(v));
            }
          }
          draft.rawExcerpt = JSON.stringify(item).slice(0, 260);
          return cleanupStagingRow(draft as Partial<ImportStagingRow>);
        });
      return {
        kind: rows.length > 0 ? 'rows' : 'text',
        fileName: file.name,
        sourceType: 'json',
        text: rawText,
        rows: markStagingDuplicates(rows),
        imageCandidates: [],
        warnings: [],
      };
    } catch {
      return {
        kind: 'text',
        fileName: file.name,
        sourceType: 'json',
        text: rawText,
        rows: [],
        imageCandidates: [],
        warnings: ['Invalid JSON syntax — fell back to AI text extraction.'],
      };
    }
  }

  return {
    kind: 'text',
    fileName: file.name,
    sourceType: lower.split('.').pop() || 'text',
    text: rawText.slice(0, 200000),
    rows: [],
    imageCandidates: [],
    warnings: [],
  };
}

export function downloadStarterTemplate(format: 'xlsx' | 'csv'): void {
  const headers = [
    'EntityType',
    'CompanyName',
    'Title',
    'ContactName',
    'Email',
    'Phone',
    'Website',
    'Country',
    'City',
    'Sector',
    'Description',
    'Price',
    'MOQ',
    'Unit',
    'Incoterms',
    'DestinationPort',
  ];
  const sampleRows = [
    [
      'supplier',
      'Example Energy Trading Ltd',
      '',
      'Operations Desk',
      'desk@example-energy.com',
      '+44 20 7946 0958',
      'https://example-energy.com',
      'United Kingdom',
      'London',
      'Energy & Petroleum',
      'Bulk distributor of ultra-low sulfur diesel and marine fuels.',
      '',
      '',
      '',
      'FOB',
      'Rotterdam',
    ],
    [
      'rfq',
      'Pacific Foods Importers',
      'Bulk Refined Sunflower Oil',
      'Procurement Team',
      'buyer@pacificfoods.example',
      '+65 6123 4567',
      'https://pacificfoods.example',
      'Singapore',
      'Singapore',
      'Agriculture & Food',
      'Seeking food-grade refined sunflower oil in flexitanks.',
      '',
      '100',
      'MT',
      'CIF',
      'Singapore',
    ],
  ];

  if (format === 'csv') {
    const csv = Papa.unparse([headers, ...sampleRows]);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'trade-heaven-smart-import-template.csv';
    a.click();
    URL.revokeObjectURL(url);
    return;
  }

  const ws = XLSX.utils.aoa_to_sheet([headers, ...sampleRows]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'SmartImport');
  XLSX.writeFile(wb, 'trade-heaven-smart-import-template.xlsx');
}

export function exportStagingRowsCsv(rows: ImportStagingRow[]): void {
  const data = rows.map((r) => ({
    EntityType: r.entityType,
    CompanyName: r.companyName,
    Title: r.title,
    ContactName: r.contactName,
    Email: r.email,
    Phone: r.phone,
    Website: r.website,
    Country: r.country,
    City: r.city,
    Sector: r.sector,
    ContactVisibility: r.contactVisibility,
    VerificationStatus: r.verificationStatus,
    GoogleStatus: r.googleCheckStatus,
    ComplianceFlag: r.complianceFlag,
    Warnings: r.warnings.join('; '),
    Status: r.status,
  }));
  const csv = Papa.unparse(data);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `trade-heaven-staging-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
