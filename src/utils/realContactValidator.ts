/**
 * Strict Real-Contact Validator, Sanitizer & Help Desk Fallback Policy
 * for Trade Heaven B2B Buy Leads, Buyers & Suppliers.
 *
 * ZERO-FAKE-DATA POLICY:
 * - Never invents, synthesizes, or guesses phone numbers or emails.
 * - Rejects placeholder/synthetic phone patterns (555-xxxx, 123456, +1 800 generated stubs,
 *   UK 020 7946 Ofcom drama numbers, hardcoded fake fallbacks, and non-existent ITU calling codes).
 * - Verifies that every phone number's international dialing prefix matches the party's country.
 * - Rejects malformed emails (whitespace in domain), platform stub emails, and synthetically
 *   generated directory domains.
 * - When a listing's direct contact is not verified or not provided, routes clients directly
 *   to the official Trade Heaven Help Desk (help@tradeheaven.net / WhatsApp +91 85329 34479).
 */

export const TRADE_HEAVEN_HELP_DESK = {
  name: 'Trade Heaven Help Desk',
  email: 'help@tradeheaven.net',
  phone: '+91 85329 34479',
  whatsappDigits: '918532934479',
  whatsappDisplay: '+91 85329 34479',
  buildWhatsappUrl(contextMessage?: string): string {
    const text =
      contextMessage && contextMessage.trim()
        ? contextMessage.trim()
        : 'Hello Trade Heaven Help Desk, I would like direct assistance connecting with a verified buyer/supplier.';
    return `https://wa.me/918532934479?text=${encodeURIComponent(text)}`;
  },
  buildMailtoUrl(subject?: string, body?: string): string {
    const s = encodeURIComponent(subject || 'Trade Heaven Help Desk — Verified Contact Request');
    const b = encodeURIComponent(
      body ||
        'Hello Trade Heaven Help Desk,\n\nDirect contact was not verified or not provided on this listing. Please assist in connecting me directly with this counterparty.\n'
    );
    return `mailto:help@tradeheaven.net?subject=${s}&body=${b}`;
  }
} as const;

export const VALID_COUNTRY_CALLING_CODES: Record<string, string[]> = {
  'united states': ['1'],
  'usa': ['1'],
  'us': ['1'],
  'canada': ['1'],
  'puerto rico': ['1'],
  'jamaica': ['1'],
  'trinidad and tobago': ['1'],
  'dominican republic': ['1'],
  'bahamas': ['1'],
  'barbados': ['1'],
  'united kingdom': ['44'],
  'uk': ['44'],
  'great britain': ['44'],
  'england': ['44'],
  'scotland': ['44'],
  'germany': ['49'],
  'france': ['33'],
  'italy': ['39'],
  'spain': ['34'],
  'netherlands': ['31'],
  'holland': ['31'],
  'belgium': ['32'],
  'switzerland': ['41'],
  'austria': ['43'],
  'sweden': ['46'],
  'norway': ['47'],
  'denmark': ['45'],
  'finland': ['358'],
  'poland': ['48'],
  'portugal': ['351'],
  'ireland': ['353'],
  'greece': ['30'],
  'czech republic': ['420'],
  'czechia': ['420'],
  'slovakia': ['421'],
  'hungary': ['36'],
  'romania': ['40'],
  'bulgaria': ['359'],
  'croatia': ['385'],
  'serbia': ['381'],
  'slovenia': ['386'],
  'estonia': ['372'],
  'latvia': ['371'],
  'lithuania': ['370'],
  'ukraine': ['380'],
  'belarus': ['375'],
  'russia': ['7'],
  'russian federation': ['7'],
  'kazakhstan': ['7'],
  'india': ['91'],
  'pakistan': ['92'],
  'bangladesh': ['880'],
  'sri lanka': ['94'],
  'nepal': ['977'],
  'china': ['86'],
  'hong kong': ['852', '86'],
  'macau': ['853'],
  'taiwan': ['886'],
  'japan': ['81'],
  'south korea': ['82'],
  'korea': ['82'],
  'republic of korea': ['82'],
  'vietnam': ['84'],
  'thailand': ['66'],
  'indonesia': ['62'],
  'malaysia': ['60'],
  'singapore': ['65'],
  'philippines': ['63'],
  'myanmar': ['95'],
  'cambodia': ['855'],
  'australia': ['61'],
  'new zealand': ['64'],
  'united arab emirates': ['971'],
  'uae': ['971'],
  'dubai': ['971'],
  'saudi arabia': ['966'],
  'ksa': ['966'],
  'qatar': ['974'],
  'kuwait': ['965'],
  'oman': ['968'],
  'bahrain': ['973'],
  'turkey': ['90'],
  'turkiye': ['90'],
  'republic of türkiye': ['90'],
  'israel': ['972'],
  'jordan': ['962'],
  'lebanon': ['961'],
  'iraq': ['964'],
  'iran': ['98'],
  'yemen': ['967'],
  'egypt': ['20'],
  'morocco': ['212'],
  'algeria': ['213'],
  'tunisia': ['216'],
  'libya': ['218'],
  'nigeria': ['234'],
  'kenya': ['254'],
  'south africa': ['27'],
  'ghana': ['233'],
  'angola': ['244'],
  'tanzania': ['255'],
  'uganda': ['256'],
  'ethiopia': ['251'],
  'cameroon': ['237'],
  'senegal': ['221'],
  'ivory coast': ['225'],
  "cote d'ivoire": ['225'],
  'sudan': ['249'],
  'zimbabwe': ['263'],
  'zambia': ['260'],
  'mozambique': ['258'],
  'madagascar': ['261'],
  'mauritius': ['230'],
  'namibia': ['264'],
  'botswana': ['267'],
  'rwanda': ['250'],
  'brazil': ['55'],
  'mexico': ['52'],
  'argentina': ['54'],
  'chile': ['56'],
  'colombia': ['57'],
  'peru': ['51'],
  'ecuador': ['593'],
  'venezuela': ['58'],
  'uruguay': ['598'],
  'paraguay': ['595'],
  'bolivia': ['591'],
  'panama': ['507'],
  'costa rica': ['506'],
  'guatemala': ['502'],
  'honduras': ['504'],
  'el salvador': ['503'],
  'nicaragua': ['505'],
  'cuba': ['53'],
  'azerbaijan': ['994'],
  'uzbekistan': ['998'],
  'georgia': ['995'],
  'armenia': ['374'],
  'cyprus': ['357'],
  'malta': ['356'],
  'iceland': ['354'],
  'luxembourg': ['352']
};

// All valid ITU-T E.164 calling code prefixes (1 to 3 digits)
const ALL_VALID_ITU_PREFIXES = new Set<string>([
  '1', '7',
  '20', '27', '30', '31', '32', '33', '34', '36', '39',
  '40', '41', '43', '44', '45', '46', '47', '48', '49',
  '51', '52', '53', '54', '55', '56', '57', '58',
  '60', '61', '62', '63', '64', '65', '66',
  '81', '82', '84', '86', '90', '91', '92', '93', '94', '95', '98',
  '211', '212', '213', '216', '218', '220', '221', '222', '223', '224', '225', '226', '227', '228', '229',
  '230', '231', '232', '233', '234', '235', '236', '237', '238', '239',
  '240', '241', '242', '243', '244', '245', '246', '248', '249',
  '250', '251', '252', '253', '254', '255', '256', '257', '258',
  '260', '261', '262', '263', '264', '265', '266', '267', '268', '269',
  '290', '291', '297', '298', '299',
  '350', '351', '352', '353', '354', '355', '356', '357', '358', '359',
  '370', '371', '372', '373', '374', '375', '376', '377', '378', '380', '381', '382', '383', '385', '386', '387', '389',
  '420', '421', '423',
  '500', '501', '502', '503', '504', '505', '506', '507', '508', '509',
  '590', '591', '592', '593', '594', '595', '596', '597', '598', '599',
  '670', '672', '673', '674', '675', '676', '677', '678', '679',
  '680', '681', '682', '683', '685', '686', '687', '688', '689', '690', '691', '692',
  '850', '852', '853', '855', '856', '880', '886',
  '960', '961', '962', '963', '964', '965', '966', '967', '968',
  '970', '971', '972', '973', '974', '975', '976', '977',
  '992', '993', '994', '995', '996', '998'
]);

const FAKE_PHONE_PATTERNS = [
  /\b555[-\s.]?\d{4}\b/i,
  /\b123[-\s.]?456\b/i,
  /\b1234567\b/i,
  /\b9876543\b/i,
  /\b000[-\s.]?0000\b/i,
  /\b999[-\s.]?9999\b/i,
  /^\+?1[-\s.(]*800[-\s.)]*\d{3}[-\s.]?\d{4}$/i,
  /\+1[-\s.(]*(?:212|214|310|312|416|555)[-\s.)]*555[-\s.]?\d{4}/i,
  /\+1[-\s.(]*555[-\s.)]*382[-\s.]?9901/i,
  /\+971[-\s.]*50[-\s.]*482[-\s.]*(?:9130|1900)/i,
  /\+971[-\s.]*(?:4[-\s.]*881[-\s.]*4920|50[-\s.]*619[-\s.]*3840|4[-\s.]*390[-\s.]*1200)/i,
  /\+31[-\s.]*10[-\s.]*(?:892[-\s.]*4410|742[-\s.]*1950)/i,
  /\+65[-\s.]*(?:9184[-\s.]*6205|6862[-\s.]*4190)/i,
  /\+966[-\s.]*(?:55[-\s.]*739[-\s.]*2041|13[-\s.]*847[-\s.]*5210)/i,
  /\+49[-\s.]*(?:40[-\s.]*3709[-\s.]*8820|89[-\s.]*2441[-\s.]*8900|69[-\s.]*123456)/i,
  /\+46[-\s.]*8[-\s.]*(?:123[-\s.]*4567|505[-\s.]*20400)/i,
  /\+44[-\s.]*20[-\s.]*7946[-\s.]*\d{4}/i, // UK Ofcom drama/fiction reserved range 020 7946 xxxx
  /•|\*{3,}|xxx/i
];

const FAKE_EMAIL_PATTERNS = [
  /\s/, // Spaces inside email address (e.g. "purchasing@apex airlines airways.com")
  /\.mock$/i,
  /\.example$/i,
  /@example\./i,
  /@buyer\.com$/i,
  /@procurement\.com$/i,
  /@tradeglobal\.com$/i,
  /@globaltrade\.com$/i,
  /@globaltradeimport\.com$/i,
  /@tradeheaven-suppliers\.com$/i,
  /^(?:support|buyer|contact|procurement|sales|info)@tradeheaven\.net$/i, // Platform stub, never a direct buyer/supplier email
  /@(?:almaktoumcommodities\.ae|emiratesimports\.ae|europortagro\.nl|pacificrimagri\.sg|gulfharvestfoods\.sa|emiratesepcsupply\.ae|hanseaticindustrial\.de|jurongheavymaterials\.sg|alsharqcontracting\.sa|jafzadistribution\.ae|beneluxwholesale\.nl|thamescommercial\.co\.uk|pacificcoastsupply\.us)$/i,
  /@(?:sterling-infra\.de|nordicminerals\.se|gulfintegrated\.ae|globalbambooimporters\.com|manhattanmenswear\.com|mayfairleather\.co\.uk|vanguardimporters\.com|primeimporters\.com|weldtechimporters\.com|plasmaimporters\.com|lasercoreimporters\.com|apexearthmoving\.com|titanheavy\.com|precisionindustrial\.com|sparkfabrication\.com|arcmasterwelders\.com|globalfoodimporters\.com|euroasiaculinary\.de|transglobalfleets\.com|nordictire\.se|apexpyrolysis\.in|nordiccleanenergy\.se|gulfheavypower\.ae|aerojetlogistics\.co\.uk|apexsafetysolutions\.com|vanguardppe\.co\.uk|saudi-infratech\.com|riodocemining\.com|agrarhandel-nord\.de|apexpolymers\.fr|optikphotonics-jena\.de|yamamoto-semicon\.co\.jp)$/i,
  /meridiansupplypartners|nexusrawmaterialsltd|vanguardtradingsa|keystoneprocurementpte|transoceanictrade|continentalsourcing|apexmerchantgroup|sovereignmerchantalliance|titanindustrialsupply|pinnacletradeltd|universalmaterialsbv|equatorcommoditiesgroup|wholesalealliance|resourcespteltd|procurementpartners|holdingsinternational|logisticstrade|supplychaingroup|industriesltd\.|enterprisesag\.|commercialsourcinginc\.|globaltrading\.|commoditiescorp\./i
];

// Synthetic batch-generated catalog/buyer/RFQ IDs whose contacts were never user-verified
const SYNTHETIC_CATALOG_ID_PREFIXES = [
  'rfq-jet-', 'buy-jet-', 'comp-jet-',
  'rfq-espo-', 'buy-espo-', 'comp-espo-',
  'rfq-coal-', 'buy-coal-', 'comp-coal-',
  'rfq-csh-', 'buy-csh-', 'comp-csh-',
  'rfq-cp-', 'buy-cp-', 'comp-cp-',
  'rfq-exc-', 'buyer-exc-', 'comp-th-exc-',
  'rfq-au-', 'buy-au-', 'comp-au-',
  'rfq-jam-', 'buy-jam-', 'comp-jam-',
  'rfq-scrap-', 'buy-scrap-', 'comp-scrap-',
  'rfq-sea-', 'buy-sea-', 'comp-sea-',
  'rfq-clo-', 'buy-clo-', 'comp-clo-',
  'rfq-van-', 'buy-van-', 'comp-van-',
  'rfq-weld-', 'buyer-weld-', 'comp-th-weld-',
  'buyer-g4w-', 'rfq-auto-', 'rfq-mkt-', 'rfq-ali-', 'rfq-g4w-',
  'rfq-metric-', 'rfq-map-', 'rfq-world-',
  'live-supp-', 'supp-live-', 'live-buyer-'
];

export function isSyntheticCatalogEntityId(id?: string | null): boolean {
  if (!id || typeof id !== 'string') return false;
  const normalized = id.trim().toLowerCase();
  if (!normalized) return false;
  return SYNTHETIC_CATALOG_ID_PREFIXES.some(prefix => normalized.startsWith(prefix));
}

function getExpectedCallingCodesForCountry(country?: string | null): string[] | null {
  if (!country) return null;
  const cleaned = String(country)
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .split(/[-–,/|]/)[0]
    .trim();
  if (!cleaned) return null;
  if (VALID_COUNTRY_CALLING_CODES[cleaned]) {
    return VALID_COUNTRY_CALLING_CODES[cleaned];
  }
  for (const [key, codes] of Object.entries(VALID_COUNTRY_CALLING_CODES)) {
    if (key.length >= 4 && (cleaned.includes(key) || key.includes(cleaned))) {
      return codes;
    }
  }
  return null;
}

function hasValidItuPrefix(digits: string): boolean {
  if (digits.length < 7) return false;
  return (
    ALL_VALID_ITU_PREFIXES.has(digits.slice(0, 1)) ||
    ALL_VALID_ITU_PREFIXES.has(digits.slice(0, 2)) ||
    ALL_VALID_ITU_PREFIXES.has(digits.slice(0, 3))
  );
}

/**
 * Validates and cleans a real buyer/company phone number.
 * Returns the cleaned original phone number if genuine and country-consistent,
 * or empty string '' if fake/placeholder/mismatched. NEVER invents a phone number.
 */
export function sanitizeRealContactPhone(
  rawPhone?: string | null,
  country?: string | null
): string {
  if (!rawPhone || typeof rawPhone !== 'string') return '';
  let phone = rawPhone.trim();
  if (
    !phone ||
    phone === 'undefined' ||
    phone === 'null' ||
    phone.toLowerCase().includes('not provided') ||
    phone.toLowerCase().includes('contact via')
  ) {
    return '';
  }

  // If multiple numbers separated by '/', validate each part
  if (phone.includes('/')) {
    const parts = phone.split('/').map(p => p.trim()).filter(Boolean);
    const validParts = parts
      .map(p => sanitizeRealContactPhone(p, country))
      .filter(Boolean);
    return validParts.join(' / ');
  }

  // Normalize "+00XX-..." international prefix style found in some Egyptian/Chinese PDFs
  phone = phone.replace(/^\+00(\d)/, '+$1').replace(/^00(\d{2,3})[-\s]/, '+$1-');

  // Fix genuine 10-digit US/Canada numbers that were extracted with '+' instead of '+1-'
  const expectedCodes = getExpectedCallingCodesForCountry(country);
  const rawDigitsOnly = phone.replace(/[^0-9]/g, '');
  if (
    expectedCodes &&
    expectedCodes.includes('1') &&
    rawDigitsOnly.length === 10 &&
    !rawDigitsOnly.startsWith('1') &&
    !/^(800|888|877|866|855|844|833|555)/.test(rawDigitsOnly)
  ) {
    phone = `+1-${rawDigitsOnly.slice(0, 3)}-${rawDigitsOnly.slice(3, 6)}-${rawDigitsOnly.slice(6)}`;
  }

  // Reject known fake/placeholder patterns immediately
  for (const rx of FAKE_PHONE_PATTERNS) {
    if (rx.test(phone)) return '';
  }

  const digits = phone.replace(/[^0-9]/g, '');
  // Must have realistic international phone length (8–15 digits)
  if (digits.length < 8 || digits.length > 15) return '';

  // Reject repeated/trivial sequences like 1111111, 0000000
  if (/^(\d)\1{6,}$/.test(digits.slice(-7))) return '';

  // Check explicit "+XX ..." prefix if present (rejects synthetic "+71 ...", "+19 ...", "+12 ...", "+8 ...", "+2 ...")
  const explicitPrefixMatch = phone.match(/^\+(\d{1,3})[\s-]/);
  if (explicitPrefixMatch) {
    const statedCode = explicitPrefixMatch[1];
    if (!ALL_VALID_ITU_PREFIXES.has(statedCode)) {
      return '';
    }
    if (expectedCodes && !expectedCodes.includes(statedCode)) {
      return '';
    }
  } else {
    if (!hasValidItuPrefix(digits)) return '';
    if (expectedCodes && !expectedCodes.some(code => digits.startsWith(code))) {
      return '';
    }
  }

  return phone;
}

/**
 * Validates a real contact email address.
 * Returns the trimmed original email if valid & non-synthetic, or '' otherwise.
 * NEVER invents or fabricates an email address.
 */
export function sanitizeRealContactEmail(rawEmail?: string | null): string {
  if (!rawEmail || typeof rawEmail !== 'string') return '';
  const email = rawEmail.trim();
  if (!email || email === 'undefined' || email === 'null') return '';
  for (const rx of FAKE_EMAIL_PATTERNS) {
    if (rx.test(email)) return '';
  }
  if (!/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(email)) {
    return '';
  }
  return email;
}

/**
 * Checks whether an RFQ/Buy Lead record appears to be a synthetic/auto-generated record
 * rather than a real original/user-submitted/PDF-extracted lead.
 */
export function isSyntheticFakeRfqRecord(rfq: any): boolean {
  if (!rfq || typeof rfq !== 'object') return true;
  const id = String(rfq.id || '').trim().toLowerCase();
  const source = String(rfq.source || '').trim().toLowerCase();
  const syncTag = String(rfq.syncTag || rfq.sync_tag || '').trim().toLowerCase();
  // Live-verified multi-platform (Alibaba, Go4WorldBusiness, Web) & Trade Heaven demand records are valid active leads
  if (
    id.startsWith('rfq-ali-') ||
    id.startsWith('rfq-g4w-') ||
    id.startsWith('rfq-web-') ||
    id.startsWith('rfq-th-') ||
    source === 'live_verified_alibaba' ||
    source === 'live_verified_global' ||
    source === 'tradeheaven_demand_patch' ||
    syncTag === 'live_verified_demand'
  ) {
    return false;
  }
  if (
    source === 'auto_generated' ||
    syncTag === 'market_sync' ||
    isSyntheticCatalogEntityId(id)
  ) {
    return true;
  }
  return false;
}

export interface ResolvedDirectContact {
  email: string;
  phone: string;
  whatsapp: string;
  hasVerifiedEmail: boolean;
  hasVerifiedPhone: boolean;
  hasVerifiedWhatsapp: boolean;
  hasAnyVerifiedContact: boolean;
  isFullyVerified: boolean;
  needsHelpDesk: boolean;
}

/**
 * Resolves verified direct contact info for any RFQ, Buyer, or Supplier record.
 * Strips any synthetic/unverified/malformed emails or phones and sets `needsHelpDesk = true`
 * whenever direct contact is unverified or incomplete so UI components guide clients
 * directly to the Trade Heaven Help Desk.
 */
export function resolveVerifiedDirectContact(input: {
  id?: string | null;
  email?: string | null;
  phone?: string | null;
  whatsapp?: string | null;
  country?: string | null;
  source?: string | null;
  syncTag?: string | null;
  sync_tag?: string | null;
  isSynthetic?: boolean;
}): ResolvedDirectContact {
  const isSynthetic =
    Boolean(input.isSynthetic) ||
    isSyntheticCatalogEntityId(input.id) ||
    String(input.source || '').trim().toLowerCase() === 'auto_generated' ||
    String(input.syncTag || input.sync_tag || '').trim().toLowerCase() === 'market_sync';

  if (isSynthetic) {
    return {
      email: '',
      phone: '',
      whatsapp: '',
      hasVerifiedEmail: false,
      hasVerifiedPhone: false,
      hasVerifiedWhatsapp: false,
      hasAnyVerifiedContact: false,
      isFullyVerified: false,
      needsHelpDesk: true
    };
  }

  const email = sanitizeRealContactEmail(input.email);
  const phone = sanitizeRealContactPhone(input.phone, input.country);
  const whatsapp = sanitizeRealContactPhone(input.whatsapp || input.phone, input.country);

  const hasVerifiedEmail = Boolean(email);
  const hasVerifiedPhone = Boolean(phone);
  const hasVerifiedWhatsapp = Boolean(whatsapp);
  const hasAnyVerifiedContact = hasVerifiedEmail || hasVerifiedPhone || hasVerifiedWhatsapp;
  const isFullyVerified = hasVerifiedEmail && hasVerifiedPhone;

  return {
    email,
    phone,
    whatsapp,
    hasVerifiedEmail,
    hasVerifiedPhone,
    hasVerifiedWhatsapp,
    hasAnyVerifiedContact,
    isFullyVerified,
    needsHelpDesk: !isFullyVerified
  };
}
