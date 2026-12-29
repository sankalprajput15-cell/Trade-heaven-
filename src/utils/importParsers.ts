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

export function cleanupPhoneWithWarning(
  rawPhone: string,
  countryHint?: string
): { phone: string; warnings: string[] } {
  const warnings: string[] = [];
  let s = (rawPhone || '').trim();
  if (!s) return { phone: '', warnings };

  const hadTrailingDash = /[-–—\s]+$/.test(s);
  s = s.replace(/[-–—\s]+$/, '').trim();

  if (/^\+0+\d/.test(s)) {
    warnings.push('Malformed phone prefix (e.g. +010-) detected — verify dial code.');
  }

  const rawDigits = s.replace(/\D+/g, '');
  const hasPlus = s.startsWith('+');
  if (rawDigits.length >= 16 && rawDigits.length % 2 === 0) {
    const half = rawDigits.length / 2;
    const left = rawDigits.slice(0, half);
    const right = rawDigits.slice(half);
    if (left === right) {
      s = `${hasPlus ? '+' : ''}${left}`;
      warnings.push('Collapsed duplicated concatenated phone digits.');
    }
  } else {
    const sepMatch = s.match(/^\+?(\d{8,15})[-–—\s/]+(\d{8,15})$/);
    if (sepMatch && sepMatch[1] === sepMatch[2]) {
      s = `${hasPlus ? '+' : ''}${sepMatch[1]}`;
      warnings.push('Collapsed duplicated concatenated phone digits.');
    }
  }

  const digits = s.replace(/\D+/g, '');
  if (hadTrailingDash) {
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

export function cleanupStagingRow(partial: Partial<ImportStagingRow>): ImportStagingRow {
  const warnings = [...(partial.warnings || [])];
  const city = (partial.city || '').trim();
  let country = (partial.country || '').trim();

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
  if (website && !/^https?:\/\//i.test(website)) {
    website = `https://${website.replace(/^\/+/, '')}`;
  }

  const entityTypeRaw = (partial.entityType || 'supplier').toLowerCase();
  const entityType: ImportEntityType =
    entityTypeRaw === 'buyer' || entityTypeRaw === 'product' || entityTypeRaw === 'rfq'
      ? entityTypeRaw
      : 'supplier';

  const row: ImportStagingRow = {
    localId: partial.localId || createLocalId(),
    entityType,
    companyName: (partial.companyName || '').trim(),
    title: (partial.title || '').trim(),
    contactName: (partial.contactName || '').trim(),
    email: (partial.email || '').trim(),
    phone: phoneClean.phone,
    website,
    country,
    city,
    address: (partial.address || '').trim(),
    sector: normalizeTradeSector(partial.sector || partial.subCategory || partial.description || ''),
    subCategory: (partial.subCategory || '').trim(),
    description: (partial.description || '').trim(),
    price: (partial.price || '').trim(),
    moq: (partial.moq || '').trim(),
    unit: (partial.unit || '').trim(),
    incoterms: (partial.incoterms || '').trim(),
    destinationPort: (partial.destinationPort || '').trim(),
    rawExcerpt: (partial.rawExcerpt || '').trim().slice(0, 500),
    contactVisibility: partial.contactVisibility || 'admin_only',
    verificationStatus: partial.verificationStatus || 'imported_unverified',
    warnings: Array.from(new Set(warnings)),
    complianceFlag: partial.complianceFlag || '',
    duplicateOfType: partial.duplicateOfType || '',
    duplicateOfId: partial.duplicateOfId || '',
    googleCheckStatus: partial.googleCheckStatus || 'unchecked',
    googleCheckedAt: partial.googleCheckedAt,
    googleCitations: partial.googleCitations || [],
    googleProposedDiff: partial.googleProposedDiff || {},
    googleRiskNote: partial.googleRiskNote || '',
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
    if (cleaned.companyName || cleaned.title || cleaned.email || cleaned.website) {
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

async function fetchWorkerAsJsBlobUrl(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, { credentials: 'same-origin' });
    if (!res.ok) return null;
    const code = await res.text();
    if (!code || code.trim().startsWith('<')) return null;
    const blob = new Blob([code], { type: 'text/javascript' });
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}

async function parsePdfFile(file: File): Promise<ParsedFileResult> {
  const buf = await file.arrayBuffer();
  const warnings: string[] = [];
  let blobUrlToRevoke: string | null = null;

  const tryPdfJs = async (): Promise<ParsedFileResult | null> => {
    const pdfjs = await import('pdfjs-dist');
    const version = pdfjs.version || '5.4.149';

    // Candidate worker sources wrapped in a text/javascript Blob URL so Chrome never
    // fails when Apache serves .mjs with an incorrect MIME type or stale asset hash.
    const candidateWorkerUrls: string[] = [];
    try {
      const localWorkerUrl = new URL(
        'pdfjs-dist/build/pdf.worker.min.mjs',
        import.meta.url
      ).toString();
      candidateWorkerUrls.push(localWorkerUrl);
    } catch {
      // ignore
    }
    candidateWorkerUrls.push(
      `https://cdn.jsdelivr.net/npm/pdfjs-dist@${version}/build/pdf.worker.min.mjs`,
      `https://unpkg.com/pdfjs-dist@${version}/build/pdf.worker.min.mjs`
    );

    let lastErr: unknown = null;
    for (const candidateUrl of candidateWorkerUrls) {
      if (blobUrlToRevoke) {
        try { URL.revokeObjectURL(blobUrlToRevoke); } catch {}
        blobUrlToRevoke = null;
      }
      const isRemote = /^https?:\/\//i.test(candidateUrl) && !candidateUrl.startsWith(window.location.origin);
      const blobUrl = isRemote
        ? await fetch(candidateUrl)
            .then(async (r) => {
              if (!r.ok) return null;
              const code = await r.text();
              if (!code || code.trim().startsWith('<')) return null;
              return URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
            })
            .catch(() => null)
        : await fetchWorkerAsJsBlobUrl(candidateUrl);

      const workerAttempts = [blobUrl, !isRemote ? candidateUrl : null].filter(Boolean) as string[];
      if (blobUrl) blobUrlToRevoke = blobUrl;

      for (const workerSrc of workerAttempts) {
        try {
          if (pdfjs.GlobalWorkerOptions) {
            pdfjs.GlobalWorkerOptions.workerSrc = workerSrc;
          }
          const loadingTask = pdfjs.getDocument({
            data: new Uint8Array(buf.slice(0)),
            isEvalSupported: false,
            useSystemFonts: true,
          });
          const pdf = await loadingTask.promise;
          const maxPages = Math.min(pdf.numPages, 25);
          const pageTexts: string[] = [];
          const images: ImportImageCandidate[] = [];

          for (let p = 1; p <= maxPages; p++) {
            const page = await pdf.getPage(p);
            const tc = await page.getTextContent();
            const text = tc.items
              .map((it) => ('str' in it ? it.str : ''))
              .join(' ')
              .replace(/\s{2,}/g, ' ')
              .trim();
            pageTexts.push(`--- PAGE ${p} ---\n${text}`);

            if (text.length < 80 && images.length < 4 && typeof document !== 'undefined') {
              try {
                const viewport = page.getViewport({ scale: 1.5 });
                const canvas = document.createElement('canvas');
                canvas.width = Math.min(1400, Math.round(viewport.width));
                canvas.height = Math.min(1800, Math.round(viewport.height));
                const ctx = canvas.getContext('2d');
                if (ctx) {
                  await page.render({ canvasContext: ctx, viewport, canvas } as Parameters<typeof page.render>[0]).promise;
                  if (canvas.width >= 120 && canvas.height >= 120) {
                    images.push({
                      id: createLocalId('pdfpg'),
                      label: `Page ${p} render`,
                      dataUrl: canvas.toDataURL('image/png'),
                      source: `${file.name}#page=${p}`,
                    });
                  }
                }
              } catch {
                // Ignore canvas render errors
              }
            }
          }

          return {
            kind: 'text',
            fileName: file.name,
            sourceType: 'pdf',
            text: pageTexts.join('\n\n'),
            rows: [],
            imageCandidates: images,
            imageDataUrl: images[0]?.dataUrl,
            warnings:
              pdf.numPages > maxPages
                ? [`Processed first ${maxPages} of ${pdf.numPages} PDF pages.`]
                : [],
          };
        } catch (err) {
          lastErr = err;
          if (pdfjs.GlobalWorkerOptions) {
            pdfjs.GlobalWorkerOptions.workerSrc = '';
          }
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
    if (pdfJsResult && (pdfJsResult.text.trim().length > 0 || pdfJsResult.imageCandidates.length > 0)) {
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
  const nativeText = await extractPdfTextNative(buf);
  const alphaWords = nativeText.match(/[A-Za-z]{3,}/g) || [];
  if (nativeText.length > 20 && alphaWords.length >= 3) {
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

export async function parseUploadedFile(file: File): Promise<ParsedFileResult> {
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
    return parsePdfFile(file);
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
