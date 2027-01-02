export interface LiteCountryMeta {
  id: string;
  code: string;
  name: string;
  flagUrl: string;
  flagEmoji: string;
}

const COMPACT_COUNTRIES =
  'US:United States|GB:United Kingdom|AE:United Arab Emirates|DE:Germany|IN:India|CN:China|SA:Saudi Arabia|CA:Canada|AU:Australia|NL:Netherlands|SG:Singapore|JP:Japan|KR:South Korea|FR:France|IT:Italy|ES:Spain|BR:Brazil|MX:Mexico|ZA:South Africa|TR:Republic of Türkiye|EG:Egypt|NG:Nigeria|KE:Kenya|GH:Ghana|MA:Morocco|DZ:Algeria|TZ:Tanzania|ET:Ethiopia|CI:Ivory Coast|SN:Senegal|AO:Angola|CM:Cameroon|UG:Uganda|ZM:Zambia|ZW:Zimbabwe|MU:Mauritius|TN:Tunisia|LY:Libya|JO:Jordan|LB:Lebanon|IQ:Iraq|KW:Kuwait|QA:Qatar|OM:Oman|BH:Bahrain|IL:Israel|VN:Vietnam|TH:Thailand|ID:Indonesia|MY:Malaysia|PH:Philippines|PK:Pakistan|BD:Bangladesh|LK:Sri Lanka|NP:Nepal|MM:Myanmar|KH:Cambodia|TW:Taiwan|HK:Hong Kong|NZ:New Zealand|KZ:Kazakhstan|UZ:Uzbekistan|AZ:Azerbaijan|GE:Georgia|PL:Poland|SE:Sweden|NO:Norway|DK:Denmark|FI:Finland|BE:Belgium|CH:Switzerland|AT:Austria|PT:Portugal|GR:Greece|IE:Ireland|CZ:Czechia|RO:Romania|HU:Hungary|BG:Bulgaria|UA:Ukraine|HR:Croatia|RS:Serbia|SK:Slovakia|SI:Slovenia|LT:Lithuania|LV:Latvia|EE:Estonia|CY:Cyprus|MT:Malta|LU:Luxembourg|IS:Iceland|AR:Argentina|CL:Chile|CO:Colombia|PE:Peru|EC:Ecuador|UY:Uruguay|PY:Paraguay|BO:Bolivia|VE:Venezuela|PA:Panama|CR:Costa Rica|GT:Guatemala|DO:Dominican Republic|PR:Puerto Rico|JM:Jamaica|TT:Trinidad and Tobago|HN:Honduras|SV:El Salvador|NI:Nicaragua|BS:Bahamas|BB:Barbados|GY:Guyana|SR:Suriname|AF:Afghanistan|AL:Albania|AD:Andorra|AG:Antigua and Barbuda|AM:Armenia|BY:Belarus|BZ:Belize|BJ:Benin|BT:Bhutan|BA:Bosnia and Herzegovina|BW:Botswana|BN:Brunei|BF:Burkina Faso|BI:Burundi|CV:Cabo Verde|CF:Central African Republic|TD:Chad|KM:Comoros|CG:Republic of the Congo|CD:DR Congo|CU:Cuba|DJ:Djibouti|DM:Dominica|GQ:Equatorial Guinea|ER:Eritrea|SZ:Eswatini|FJ:Fiji|GA:Gabon|GM:Gambia|GD:Grenada|GN:Guinea|GW:Guinea-Bissau|HT:Haiti|IR:Iran|KG:Kyrgyzstan|LA:Laos|LS:Lesotho|LR:Liberia|LI:Liechtenstein|MG:Madagascar|MW:Malawi|MV:Maldives|ML:Mali|MR:Mauritania|MD:Moldova|MC:Monaco|MN:Mongolia|ME:Montenegro|MZ:Mozambique|NA:Namibia|NE:Niger|MK:North Macedonia|PG:Papua New Guinea|RW:Rwanda|WS:Samoa|SM:San Marino|ST:Sao Tome and Principe|SC:Seychelles|SL:Sierra Leone|SB:Solomon Islands|SO:Somalia|SS:South Sudan|SD:Sudan|SY:Syria|TJ:Tajikistan|TL:Timor-Leste|TG:Togo|TO:Tonga|TM:Turkmenistan|VU:Vanuatu|YE:Yemen';

const ALIAS_TO_CODE: Record<string, string> = {
  usa: 'US',
  'u.s.a': 'US',
  'u.s.': 'US',
  america: 'US',
  'united states of america': 'US',
  uk: 'GB',
  'u.k.': 'GB',
  britain: 'GB',
  england: 'GB',
  uae: 'AE',
  dubai: 'AE',
  turkey: 'TR',
  turkiye: 'TR',
  'türkiye': 'TR',
  'czech republic': 'CZ',
  korea: 'KR',
  'republic of korea': 'KR',
  russia: 'RU',
  'russian federation': 'RU',
  holland: 'NL',
  'hong kong sar': 'HK',
  'viet nam': 'VN',
  ksa: 'SA',
  saudi: 'SA'
};

function codeToEmoji(code: string): string {
  if (!code || code.length !== 2 || code === 'UN') return '🌐';
  return String.fromCodePoint(
    0x1f1e6 + (code.charCodeAt(0) - 65),
    0x1f1e6 + (code.charCodeAt(1) - 65)
  );
}

function slugifyName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

let cachedList: LiteCountryMeta[] | null = null;
let byCodeMap: Map<string, LiteCountryMeta> | null = null;
let byKeyMap: Map<string, LiteCountryMeta> | null = null;

function ensureMaps() {
  if (cachedList) return;
  cachedList = [];
  byCodeMap = new Map();
  byKeyMap = new Map();
  for (const pair of COMPACT_COUNTRIES.split('|')) {
    const idx = pair.indexOf(':');
    if (idx <= 0) continue;
    const code = pair.slice(0, idx);
    const name = pair.slice(idx + 1);
    const slug = slugifyName(name);
    const meta: LiteCountryMeta = {
      id: code.toLowerCase(),
      code,
      name,
      flagUrl: `https://flagcdn.com/w40/${code.toLowerCase()}.png`,
      flagEmoji: codeToEmoji(code)
    };
    cachedList.push(meta);
    byCodeMap.set(code.toLowerCase(), meta);
    byKeyMap.set(code.toLowerCase(), meta);
    byKeyMap.set(name.toLowerCase(), meta);
    byKeyMap.set(slug, meta);
  }
}

export function getLiteCountriesList(): LiteCountryMeta[] {
  ensureMaps();
  return cachedList!;
}

export function toCountryUrlSlugLite(
  countryOrId: { name?: string; id?: string; code?: string } | string | null | undefined
): string {
  if (!countryOrId) return 'global';
  if (typeof countryOrId === 'string') {
    const resolved = resolveWorldCountryMetaLite(countryOrId);
    return slugifyName(resolved.name || countryOrId);
  }
  return slugifyName(countryOrId.name || countryOrId.id || countryOrId.code || 'global');
}

export function findCountryByUrlSegmentLite(segment: string | null | undefined): LiteCountryMeta | null {
  if (!segment) return null;
  ensureMaps();
  const clean = decodeURIComponent(String(segment)).trim().toLowerCase();
  if (!clean) return null;
  const direct = byKeyMap!.get(clean) || byKeyMap!.get(slugifyName(clean));
  if (direct) return direct;
  const aliasCode = ALIAS_TO_CODE[clean];
  if (aliasCode) return byCodeMap!.get(aliasCode.toLowerCase()) || null;
  return null;
}

export function resolveWorldCountryMetaLite(input?: string | null): LiteCountryMeta {
  ensureMaps();
  const raw = (input || '').trim();
  if (!raw || raw.toLowerCase() === 'global') {
    return {
      id: 'global',
      code: 'UN',
      name: 'Global',
      flagUrl: '',
      flagEmoji: '🌐'
    };
  }
  const exact = findCountryByUrlSegmentLite(raw);
  if (exact) return exact;
  // Try last comma-separated token (e.g. "Mumbai, India" -> "India")
  if (raw.includes(',')) {
    const parts = raw.split(',').map(p => p.trim()).filter(Boolean);
    for (let i = parts.length - 1; i >= 0; i--) {
      const match = findCountryByUrlSegmentLite(parts[i]);
      if (match) return match;
    }
    for (let i = 0; i < parts.length; i++) {
      const match = findCountryByUrlSegmentLite(parts[i]);
      if (match) return match;
    }
  }
  // Try hyphen/slash/parenthetical country prefixes (e.g. "United States - TX", "USA-TX", "United Kingdom (UK)")
  const strippedParen = raw.replace(/\s*\([^)]*\)\s*/g, ' ').trim();
  if (strippedParen && strippedParen !== raw) {
    const parenMatch = findCountryByUrlSegmentLite(strippedParen);
    if (parenMatch) return parenMatch;
  }
  const delimParts = raw
    .split(/\s*[-–—/|]\s*/)
    .map(p => p.replace(/\s*\([^)]*\)\s*/g, ' ').trim())
    .filter(Boolean);
  for (const part of delimParts) {
    const match = findCountryByUrlSegmentLite(part);
    if (match) return match;
  }
  return {
    id: slugifyName(raw) || 'global',
    code: 'UN',
    name: raw,
    flagUrl: '',
    flagEmoji: '🌐'
  };
}

export function getCountryFlagInfoLite(country?: string | null): LiteCountryMeta {
  return resolveWorldCountryMetaLite(country);
}
