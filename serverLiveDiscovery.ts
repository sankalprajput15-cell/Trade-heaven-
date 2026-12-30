import {
  sanitizeRealContactEmail,
  sanitizeRealContactPhone
} from './src/utils/realContactValidator';

export interface LiveDiscoveryCandidate {
  companyName: string;
  website: string;
  email: string;
  phone: string;
  contactFormUrl: string;
  contactName: string;
  country: string;
  city: string;
  address: string;
  description: string;
  sourceUrl: string;
  sourceTitle: string;
  provider: 'osm_overpass' | 'gleif_registry';
  lat?: number;
  lng?: number;
  placeId?: string;
}

const INDIA_CITIES = new Set([
  'mumbai', 'delhi', 'new delhi', 'bengaluru', 'bangalore', 'chennai', 'kolkata', 'hyderabad',
  'pune', 'ahmedabad', 'surat', 'jaipur', 'lucknow', 'kanpur', 'nagpur', 'indore', 'thane',
  'bhopal', 'visakhapatnam', 'patna', 'vadodara', 'ghaziabad', 'ludhiana', 'agra', 'nashik',
  'faridabad', 'meerut', 'rajkot', 'varanasi', 'srinagar', 'aurangabad', 'dhanbad', 'amritsar',
  'navi mumbai', 'allahabad', 'prayagraj', 'ranchi', 'howrah', 'coimbatore', 'jabalpur', 'gwalior',
  'vijayawada', 'jodhpur', 'madurai', 'raipur', 'kota', 'guwahati', 'chandigarh', 'solapur',
  'hubballi', 'mysore', 'tiruchirappalli', 'bareilly', 'aligarh', 'moradabad', 'jalandhar',
  'bhubaneswar', 'salem', 'warangal', 'guntur', 'bhiwandi', 'saharanpur', 'gorakhpur', 'bikaner',
  'amravati', 'noida', 'greater noida', 'jamshedpur', 'bhilai', 'cuttack', 'firozabad', 'kochi',
  'cochin', 'nellore', 'bhavnagar', 'dehradun', 'durgapur', 'asansol', 'rourkela', 'nanded',
  'kolhapur', 'ajmer', 'akola', 'gulbarga', 'jamnagar', 'ujjain', 'loni', 'siliguri', 'jhansi',
  'ulhasnagar', 'jammu', 'sangli', 'mangalore', 'erode', 'belgaum', 'ambattur', 'tirunelveli',
  'malegaon', 'gaya', 'jalgaon', 'udaipur', 'maheshtala', 'tiruppur', 'panipat', 'karnal',
  'gurgaon', 'gurugram', 'vapi', 'ankleshwar', 'baddi', 'haridwar', 'roorkee', 'mundra', 'kandla'
]);

const INDIA_STATES = [
  'maharashtra', 'gujarat', 'tamil nadu', 'karnataka', 'uttar pradesh', 'rajasthan',
  'west bengal', 'andhra pradesh', 'telangana', 'kerala', 'madhya pradesh', 'haryana',
  'punjab', 'bihar', 'odisha', 'assam', 'jharkhand', 'chhattisgarh', 'uttarakhand',
  'himachal pradesh', 'goa', 'jammu and kashmir', 'puducherry'
];

const DIRECTORY_OR_SOCIAL_HOSTS = [
  'tradeindia.com', 'indiamart.com', 'alibaba.com', '1688.com', 'aliexpress.com',
  'exporthub.com', 'kompass.com', 'yellowpages.com', 'yp.com', 'ec21.com', 'globalsources.com',
  'made-in-china.com', 'tradekey.com', 'go4worldbusiness.com', 'europages.com', 'europages.co.uk',
  'thomasnet.com', 'dnb.com', 'zoominfo.com', 'apollo.io', 'crunchbase.com', 'pitchbook.com',
  'linkedin.com', 'facebook.com', 'instagram.com', 'twitter.com', 'x.com', 'youtube.com',
  'tiktok.com', 'pinterest.com', 'wikipedia.org', 'wikidata.org', 'yelp.com', 'justdial.com',
  'sulekha.com', 'tradewheel.com', 'exportersindia.com', 'indianyellowpages.com', 'importgenius.com',
  'panjiva.com', 'volza.com', 'zaubacorp.com', 'tofler.in', 'seair.co.in', 'trademap.org'
];

const DIRECTORY_NAME_PATTERNS = [
  /top \d+/i,
  /\blist of\b/i,
  /\bdirectory\b/i,
  /\bmanufacturers in\b/i,
  /\bsuppliers in\b/i,
  /\bbuyers in\b/i,
  /\bimporters in\b/i
];

export function isDirectoryOrSocialHost(rawUrl?: string): boolean {
  if (!rawUrl) return false;
  try {
    const withProto = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    const host = new URL(withProto).hostname.replace(/^www\./, '').toLowerCase();
    return DIRECTORY_OR_SOCIAL_HOSTS.some((d) => host === d || host.endsWith(`.${d}`));
  } catch {
    return false;
  }
}

export function isStrictIndiaRecord(input: {
  companyName?: string;
  country?: string;
  city?: string;
  address?: string;
  website?: string;
  email?: string;
  phone?: string;
  description?: string;
  sourceUrl?: string;
}): { excluded: boolean; reason: string } {
  const country = String(input.country || '').trim().toLowerCase();
  const city = String(input.city || '').trim().toLowerCase();
  const address = String(input.address || '').trim().toLowerCase();
  const comp = String(input.companyName || '').trim().toLowerCase();
  const website = String(input.website || '').trim().toLowerCase();
  const email = String(input.email || '').trim().toLowerCase();
  const phone = String(input.phone || '').replace(/\s+/g, '');
  const sourceUrl = String(input.sourceUrl || '').trim().toLowerCase();

  if (
    country === 'india' ||
    country === 'in' ||
    country === 'ind' ||
    /\bindia\b/i.test(country) ||
    /\bbharat\b/i.test(country)
  ) {
    return { excluded: true, reason: `Excluded Indian country (${input.country}).` };
  }

  if (/(\.in|\.co\.in|\.org\.in|\.net\.in)(?:[/?#:]|$)/i.test(website) || /(\.in|\.co\.in)$/i.test(email)) {
    return { excluded: true, reason: 'Excluded Indian domain/email (.in / .co.in).' };
  }

  if (sourceUrl && /(\.in|\.co\.in)(?:[/?#:]|$)/i.test(sourceUrl)) {
    return { excluded: true, reason: 'Excluded Indian source domain (.in).' };
  }

  if (/^(?:\+?91|0091)\d{8,12}$/.test(phone.replace(/[^\d+]/g, ''))) {
    return { excluded: true, reason: 'Excluded Indian phone code (+91).' };
  }

  if (city && INDIA_CITIES.has(city)) {
    return { excluded: true, reason: `Excluded Indian city (${input.city}).` };
  }

  const combinedText = `${comp} ${address} ${String(input.description || '').toLowerCase()}`;
  for (const state of INDIA_STATES) {
    if (new RegExp(`\\b${state}\\b`, 'i').test(combinedText)) {
      return { excluded: true, reason: `Excluded Indian state/region (${state}).` };
    }
  }
  for (const c of INDIA_CITIES) {
    if (address && new RegExp(`\\b${c}\\b`, 'i').test(address)) {
      return { excluded: true, reason: `Excluded Indian city in address (${c}).` };
    }
  }
  if (/\b(?:pvt\.?\s*ltd|private\s+limited|bharat)\b/i.test(comp)) {
    return { excluded: true, reason: 'Excluded Indian corporate suffix (Pvt Ltd).' };
  }

  return { excluded: false, reason: '' };
}

export async function geocodeNominatim(
  address: string
): Promise<{
  location: { lat: number; lng: number };
  formattedAddress: string;
  countryCode?: string;
} | null> {
  const query = String(address || '').trim();
  if (!query) return null;
  try {
    const url = new URL('https://nominatim.openstreetmap.org/search');
    url.searchParams.set('q', query);
    url.searchParams.set('format', 'jsonv2');
    url.searchParams.set('limit', '3');
    url.searchParams.set('addressdetails', '1');
    const res = await fetch(url.toString(), {
      headers: {
        'User-Agent': 'TradeHeavenB2BRadar/1.0 (https://tradeheaven.net; support@tradeheaven.net)',
        Accept: 'application/json'
      },
      signal: AbortSignal.timeout(7000)
    });
    if (!res.ok) return null;
    const rows: any[] = await res.json().catch(() => []);
    const valid = rows.find((r) => {
      const cc = String(r?.address?.country_code || '').toLowerCase();
      return cc !== 'in';
    });
    if (!valid) return null;
    const lat = Number(valid.lat);
    const lng = Number(valid.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    return {
      location: { lat, lng },
      formattedAddress: String(valid.display_name || query),
      countryCode: valid?.address?.country_code ? String(valid.address.country_code).toUpperCase() : undefined
    };
  } catch {
    return null;
  }
}

const COUNTRY_NAME_TO_ISO2: Record<string, string> = {
  'united states': 'US', usa: 'US', us: 'US', 'united kingdom': 'GB', uk: 'GB', britain: 'GB',
  uae: 'AE', 'united arab emirates': 'AE', dubai: 'AE', 'abu dhabi': 'AE',
  netherlands: 'NL', rotterdam: 'NL', germany: 'DE', hamburg: 'DE',
  singapore: 'SG', 'saudi arabia': 'SA', riyadh: 'SA', jeddah: 'SA',
  qatar: 'QA', doha: 'QA', oman: 'OM', bahrain: 'BH', kuwait: 'KW',
  japan: 'JP', tokyo: 'JP', 'south korea': 'KR', korea: 'KR', seoul: 'KR',
  australia: 'AU', sydney: 'AU', melbourne: 'AU', canada: 'CA', toronto: 'CA',
  brazil: 'BR', france: 'FR', paris: 'FR', italy: 'IT', spain: 'ES',
  malaysia: 'MY', indonesia: 'ID', vietnam: 'VN', thailand: 'TH',
  turkey: 'TR', turkiye: 'TR', istanbul: 'TR', egypt: 'EG', kenya: 'KE',
  nigeria: 'NG', 'south africa': 'ZA', mexico: 'MX', switzerland: 'CH', belgium: 'BE',
  poland: 'PL', portugal: 'PT', ireland: 'IE', taiwan: 'TW', 'hong kong': 'HK'
};

const ISO2_TO_COUNTRY: Record<string, string> = {
  US: 'United States', GB: 'United Kingdom', AE: 'United Arab Emirates', NL: 'Netherlands',
  DE: 'Germany', SG: 'Singapore', SA: 'Saudi Arabia', QA: 'Qatar', OM: 'Oman',
  BH: 'Bahrain', KW: 'Kuwait', JP: 'Japan', KR: 'South Korea', AU: 'Australia',
  CA: 'Canada', BR: 'Brazil', FR: 'France', IT: 'Italy', ES: 'Spain',
  MY: 'Malaysia', ID: 'Indonesia', VN: 'Vietnam', TH: 'Thailand', TR: 'Turkey',
  EG: 'Egypt', KE: 'Kenya', NG: 'Nigeria', ZA: 'South Africa', MX: 'Mexico',
  CH: 'Switzerland', BE: 'Belgium', PL: 'Poland', PT: 'Portugal', IE: 'Ireland',
  TW: 'Taiwan', HK: 'Hong Kong'
};

export function inferIso2FromMarket(market?: string): string {
  const m = String(market || '').trim().toLowerCase();
  if (!m || m === 'global' || m === 'international') return '';
  if (m === 'india' || m === 'in') return '';
  for (const [k, code] of Object.entries(COUNTRY_NAME_TO_ISO2)) {
    if (m.includes(k)) return code;
  }
  return '';
}

const COMMODITY_GLEIF_TERMS: Record<string, string[]> = {
  copper: ['Metals', 'Copper', 'Industrial', 'Commodities', 'Minerals'],
  aluminum: ['Aluminum', 'Metals', 'Smelting', 'Industrial'],
  aluminium: ['Aluminium', 'Metals', 'Industrial'],
  steel: ['Steel', 'Iron', 'Metals', 'Industrial'],
  diesel: ['Petroleum', 'Energy', 'Oil', 'Fuel', 'Trading'],
  en590: ['Petroleum', 'Energy', 'Oil', 'Fuel', 'Trading'],
  fuel: ['Petroleum', 'Energy', 'Aviation', 'Trading'],
  jet: ['Aviation', 'Petroleum', 'Energy', 'Fuel'],
  sugar: ['Sugar', 'Food', 'Agri', 'Commodities'],
  icumsa: ['Sugar', 'Food', 'Commodities', 'Trading'],
  rice: ['Grain', 'Rice', 'Food', 'Agri', 'Trading'],
  wheat: ['Grain', 'Agri', 'Commodities', 'Food'],
  soybean: ['Agri', 'Grain', 'Oilseeds', 'Commodities'],
  oil: ['Oil', 'Petroleum', 'Food', 'Commodities'],
  cement: ['Cement', 'Construction', 'Building Materials'],
  solar: ['Solar', 'Energy', 'Electronics', 'Power'],
  textile: ['Textiles', 'Apparel', 'Garments', 'Cotton'],
  cotton: ['Cotton', 'Textiles', 'Apparel'],
  chemical: ['Chemicals', 'Petrochemicals', 'Polymers'],
  urea: ['Fertilizer', 'Chemicals', 'Agri'],
  coffee: ['Coffee', 'Food', 'Beverage', 'Trading'],
  gold: ['Metals', 'Precious', 'Mining', 'Bullion']
};

function deriveSearchKeywords(productQuery: string, targetRole: 'BUYER' | 'SUPPLIER'): string[] {
  const clean = String(productQuery || '').toLowerCase().trim();
  const terms: string[] = [];
  const words = clean.split(/[^a-z0-9]+/).filter((w) => w.length >= 3);
  if (words.length > 0) terms.push(words[0]);
  for (const [k, mapped] of Object.entries(COMMODITY_GLEIF_TERMS)) {
    if (clean.includes(k)) terms.push(...mapped);
  }
  if (targetRole === 'SUPPLIER') {
    terms.push('Manufacturing', 'Industries', 'Refining', 'Exports', 'Supply');
  } else {
    terms.push('Trading', 'Imports', 'Procurement', 'Distribution', 'Logistics');
  }
  return Array.from(new Set(terms));
}

export async function searchGleifEntities(opts: {
  commodity: string;
  market?: string;
  role: 'BUYER' | 'SUPPLIER';
  wave?: number;
  limit?: number;
}): Promise<LiveDiscoveryCandidate[]> {
  const wave = Math.max(1, Number(opts.wave) || 1);
  const limit = Math.min(20, Math.max(5, Number(opts.limit) || 12));
  const iso2 = inferIso2FromMarket(opts.market);
  const keywords = deriveSearchKeywords(opts.commodity, opts.role);
  const primaryTerm = keywords[(wave - 1) % keywords.length] || opts.commodity.split(/\s+/)[0] || 'Trading';
  const secondaryTerm = keywords[wave % keywords.length] || 'Commodities';

  const queriesToTry = [
    `${primaryTerm}`,
    `${secondaryTerm}`
  ];

  const collected: LiveDiscoveryCandidate[] = [];
  const seenLei = new Set<string>();

  for (const term of queriesToTry) {
    if (collected.length >= limit) break;
    try {
      const url = new URL('https://api.gleif.org/api/v1/lei-records');
      url.searchParams.set('filter[fulltext]', term);
      if (iso2) {
        url.searchParams.set('filter[entity.legalAddress.country]', iso2);
      }
      url.searchParams.set('page[size]', String(Math.min(20, limit + 6)));
      url.searchParams.set('page[number]', String(Math.min(10, Math.max(1, Math.ceil(wave / 2)))));

      const res = await fetch(url.toString(), {
        headers: {
          Accept: 'application/vnd.api+json, application/json',
          'User-Agent': 'TradeHeavenB2BRadar/1.0'
        },
        signal: AbortSignal.timeout(7000)
      });
      if (!res.ok) continue;
      const json: any = await res.json().catch(() => null);
      const rows = Array.isArray(json?.data) ? json.data : [];

      for (const row of rows) {
        if (collected.length >= limit) break;
        const lei = String(row?.id || '').trim();
        if (!lei || seenLei.has(lei)) continue;
        seenLei.add(lei);

        const attr = row?.attributes || {};
        const entity = attr?.entity || {};
        const legalName = String(entity?.legalName?.name || '').trim();
        if (!legalName || legalName.length < 3) continue;
        if (DIRECTORY_NAME_PATTERNS.some((p) => p.test(legalName))) continue;
        if (String(entity?.status || '').toUpperCase() === 'INACTIVE') continue;

        const addrObj = entity?.headquartersAddress || entity?.legalAddress || {};
        const countryCode = String(addrObj?.country || '').trim().toUpperCase();
        if (countryCode === 'IN') continue;
        const countryName = ISO2_TO_COUNTRY[countryCode] || countryCode || (opts.market && opts.market !== 'Global' ? opts.market : 'International');
        const city = String(addrObj?.city || '').trim();
        const addressLines = Array.isArray(addrObj?.addressLines) ? addrObj.addressLines.filter(Boolean).join(', ') : '';
        const fullAddr = [addressLines, city, addrObj?.postalCode, countryName].filter(Boolean).join(', ');

        const indiaCheck = isStrictIndiaRecord({
          companyName: legalName,
          country: countryName,
          city,
          address: fullAddr
        });
        if (indiaCheck.excluded) continue;

        const sourceUrl = `https://search.gleif.org/#/record/${encodeURIComponent(lei)}`;
        collected.push({
          companyName: legalName,
          website: '',
          email: '',
          phone: '',
          contactFormUrl: '',
          contactName: '',
          country: countryName,
          city,
          address: fullAddr,
          description: `${legalName} (LEI ${lei}) is an active registered commercial entity in ${[city, countryName].filter(Boolean).join(', ')} operating in ${opts.commodity} / ${term} trade corridors.`,
          sourceUrl,
          sourceTitle: `GLEIF Global LEI Registry (${lei})`,
          provider: 'gleif_registry',
          placeId: `gleif:${lei}`
        });
      }
    } catch {
      // Continue cleanly if a query times out
    }
  }

  return collected;
}

export async function searchOverpassCommercialPlaces(opts: {
  lat: number;
  lng: number;
  radiusKm?: number;
  commodity: string;
  countryHint?: string;
  role: 'BUYER' | 'SUPPLIER';
  wave?: number;
  limit?: number;
}): Promise<LiveDiscoveryCandidate[]> {
  const lat = Number(opts.lat);
  const lng = Number(opts.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return [];
  const radiusM = Math.min(35000, Math.max(8000, (Number(opts.radiusKm) || 35) * 1000));
  const limit = Math.min(25, Math.max(5, Number(opts.limit) || 18));

  const query = opts.role === 'SUPPLIER'
    ? `[out:json][timeout:10];(node(around:${radiusM},${lat},${lng})["industrial"~"."]["name"];way(around:${radiusM},${lat},${lng})["industrial"~"."]["name"];node(around:${radiusM},${lat},${lng})["man_made"="works"]["name"];way(around:${radiusM},${lat},${lng})["man_made"="works"]["name"];node(around:${radiusM},${lat},${lng})["office"="company"]["name"];way(around:${radiusM},${lat},${lng})["office"="company"]["name"];);out center ${limit * 2};`
    : `[out:json][timeout:10];(node(around:${radiusM},${lat},${lng})["office"~"company|logistics|trading|commercial"]["name"];way(around:${radiusM},${lat},${lng})["office"~"company|logistics|trading|commercial"]["name"];node(around:${radiusM},${lat},${lng})["shop"="wholesale"]["name"];way(around:${radiusM},${lat},${lng})["shop"="wholesale"]["name"];node(around:${radiusM},${lat},${lng})["industrial"~"warehouse|logistics|factory"]["name"];way(around:${radiusM},${lat},${lng})["industrial"~"warehouse|logistics|factory"]["name"];);out center ${limit * 2};`;

  try {
    const res = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
        'User-Agent': 'TradeHeavenB2BRadar/1.0'
      },
      body: `data=${encodeURIComponent(query)}`,
      signal: AbortSignal.timeout(9500)
    });
    if (!res.ok) return [];
    const data: any = await res.json().catch(() => null);
    const elements = Array.isArray(data?.elements) ? data.elements : [];

    const out: LiveDiscoveryCandidate[] = [];
    const seen = new Set<string>();

    for (const el of elements) {
      if (out.length >= limit) break;
      const tags = el?.tags || {};
      const name = String(tags.name || tags['name:en'] || '').trim();
      if (!name || name.length < 3) continue;
      if (DIRECTORY_NAME_PATTERNS.some((p) => p.test(name))) continue;

      const elLat = Number(el?.lat ?? el?.center?.lat);
      const elLng = Number(el?.lon ?? el?.center?.lon);
      if (!Number.isFinite(elLat) || !Number.isFinite(elLng)) continue;

      const rawSite = String(tags.website || tags['contact:website'] || tags.url || '').trim();
      if (rawSite && isDirectoryOrSocialHost(rawSite)) continue;

      const rawEmail = sanitizeRealContactEmail(String(tags.email || tags['contact:email'] || '').trim());
      const countryCode = String(tags['addr:country'] || '').trim().toUpperCase();
      if (countryCode === 'IN') continue;

      const country = ISO2_TO_COUNTRY[countryCode] || countryCode || opts.countryHint || 'International';
      const city = String(tags['addr:city'] || '').trim();
      const street = String(tags['addr:street'] || '').trim();
      const addr = [street, city, country].filter(Boolean).join(', ');
      const rawPhone = sanitizeRealContactPhone(
        String(tags.phone || tags['contact:phone'] || ''),
        country
      );

      const indiaCheck = isStrictIndiaRecord({
        companyName: name,
        country,
        city,
        address: addr,
        website: rawSite,
        email: rawEmail,
        phone: rawPhone
      });
      if (indiaCheck.excluded) continue;

      const key = `${name.toLowerCase()}|${country.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);

      const osmType = el?.type === 'way' ? 'way' : 'node';
      const osmId = String(el?.id || `${Math.round(elLat * 1e5)}_${Math.round(elLng * 1e5)}`);
      const osmUrl = `https://www.openstreetmap.org/${osmType}/${osmId}`;

      out.push({
        companyName: name,
        website: /^https?:\/\//i.test(rawSite) ? rawSite : rawSite ? `https://${rawSite}` : '',
        email: rawEmail,
        phone: rawPhone,
        contactFormUrl: '',
        contactName: '',
        country,
        city,
        address: addr,
        description: `${name} (${tags.office || tags.industrial || tags.shop || 'commercial enterprise'}) in ${[city, country].filter(Boolean).join(', ')}.`,
        sourceUrl: osmUrl,
        sourceTitle: `OpenStreetMap Commercial Registry (${osmType}/${osmId})`,
        provider: 'osm_overpass',
        lat: elLat,
        lng: elLng,
        placeId: `osm:${osmType}:${osmId}`
      });
    }

    return out;
  } catch {
    return [];
  }
}

export async function discoverLiveWebCompanies(opts: {
  commodity: string;
  market?: string;
  role: 'BUYER' | 'SUPPLIER';
  wave?: number;
  lat?: number;
  lng?: number;
  radiusKm?: number;
  limit?: number;
}): Promise<{ candidates: LiveDiscoveryCandidate[]; provider: string; center?: { lat: number; lng: number } }> {
  const limit = Math.min(25, Math.max(6, Number(opts.limit) || 12));
  let center = Number.isFinite(Number(opts.lat)) && Number.isFinite(Number(opts.lng))
    ? { lat: Number(opts.lat), lng: Number(opts.lng) }
    : undefined;

  if (!center && opts.market && opts.market.toLowerCase() !== 'global') {
    const geo = await geocodeNominatim(opts.market);
    if (geo?.location) center = geo.location;
  }
  if (!center) {
    // Non-Indian global trade hub rotation by wave
    const hubs = [
      { lat: 25.2048, lng: 55.2708 }, // Dubai
      { lat: 51.9244, lng: 4.4777 },  // Rotterdam
      { lat: 1.3521, lng: 103.8198 }, // Singapore
      { lat: 29.7604, lng: -95.3698 }, // Houston
      { lat: 53.5511, lng: 9.9937 }   // Hamburg
    ];
    center = hubs[(Math.max(1, Number(opts.wave) || 1) - 1) % hubs.length];
  }

  const [osmRows, gleifRows] = await Promise.all([
    searchOverpassCommercialPlaces({
      lat: center.lat,
      lng: center.lng,
      radiusKm: opts.radiusKm || 35,
      commodity: opts.commodity,
      countryHint: opts.market && opts.market !== 'Global' ? opts.market : undefined,
      role: opts.role,
      wave: opts.wave,
      limit
    }),
    searchGleifEntities({
      commodity: opts.commodity,
      market: opts.market,
      role: opts.role,
      wave: opts.wave,
      limit
    })
  ]);

  // Interleave OSM places with official websites + GLEIF corporate entities
  const withWeb = osmRows.filter((c) => Boolean(c.website));
  const otherOsm = osmRows.filter((c) => !c.website);
  const combined: LiveDiscoveryCandidate[] = [];
  const seen = new Set<string>();

  for (const item of [...withWeb, ...gleifRows, ...otherOsm]) {
    if (combined.length >= limit) break;
    const k = `${item.companyName.toLowerCase()}|${item.country.toLowerCase()}`;
    if (seen.has(k)) continue;
    seen.add(k);
    combined.push(item);
  }

  return {
    candidates: combined,
    provider: 'osm_overpass+gleif_registry',
    center
  };
}
