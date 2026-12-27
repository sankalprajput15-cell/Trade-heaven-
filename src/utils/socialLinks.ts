export interface SocialPlatformPreset {
  key: string;
  label: string;
  placeholder: string;
  domainHint?: string;
}

export interface CustomSocialEntry {
  label: string;
  url: string;
  source?: string;
}

export interface SocialLinksData {
  links: Record<string, string>;
  custom: CustomSocialEntry[];
  featured_posts: string[];
}

export interface SocialMetaData {
  title?: string;
  description?: string;
  og_image?: string;
  logo?: string;
  source_url?: string;
  about_excerpt?: string;
  fetched_at?: string;
}

export interface SocialFeedVideo {
  id?: string;
  title: string;
  url: string;
  published?: string;
  thumbnail?: string;
}

export interface SocialFeedPost {
  url: string;
  platform: string;
  title?: string;
  author_name?: string;
  thumbnail_url?: string;
  html?: string;
  fallback_only?: boolean;
}

export interface SocialFeedCache {
  youtube_channel_id?: string;
  youtube_videos?: SocialFeedVideo[];
  featured_posts?: SocialFeedPost[];
  updated_at?: number;
}

export const SOCIAL_PLATFORM_PRESETS: SocialPlatformPreset[] = [
  { key: 'website', label: 'Official Website', placeholder: 'https://www.yourcompany.com' },
  { key: 'linkedin', label: 'LinkedIn', placeholder: 'https://www.linkedin.com/company/your-company' },
  { key: 'facebook', label: 'Facebook', placeholder: 'https://www.facebook.com/yourpage' },
  { key: 'instagram', label: 'Instagram', placeholder: 'https://www.instagram.com/yourhandle' },
  { key: 'youtube', label: 'YouTube', placeholder: 'https://www.youtube.com/@yourchannel' },
  { key: 'x', label: 'X (Twitter)', placeholder: 'https://x.com/yourhandle' },
  { key: 'tiktok', label: 'TikTok', placeholder: 'https://www.tiktok.com/@yourhandle' },
  { key: 'whatsapp', label: 'WhatsApp Business / Channel', placeholder: 'https://wa.me/1234567890' },
  { key: 'telegram', label: 'Telegram', placeholder: 'https://t.me/yourchannel' },
  { key: 'wechat', label: 'WeChat', placeholder: 'WeChat ID or official link' },
  { key: 'pinterest', label: 'Pinterest', placeholder: 'https://www.pinterest.com/yourhandle' },
  { key: 'threads', label: 'Threads', placeholder: 'https://www.threads.net/@yourhandle' },
  { key: 'bluesky', label: 'Bluesky', placeholder: 'https://bsky.app/profile/yourhandle.bsky.social' },
  { key: 'google_business', label: 'Google Business Profile', placeholder: 'https://maps.google.com/?cid=...' },
];

export function emptySocialLinks(): SocialLinksData {
  return { links: {}, custom: [], featured_posts: [] };
}

export function normalizeSocialUrl(raw: string, allowHandle = false): string {
  const val = String(raw || '').trim();
  if (!val) return '';
  const lower = val.toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('data:') ||
    lower.startsWith('vbscript:') ||
    lower.startsWith('file:') ||
    lower.startsWith('ftp:') ||
    lower.startsWith('blob:')
  ) {
    return '';
  }
  if (/^https?:\/\//i.test(val)) {
    try {
      const parsed = new URL(val);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
      return parsed.toString();
    } catch {
      return '';
    }
  }
  if (/^[a-z0-9][a-z0-9.-]*\.[a-z]{2,}(\/.*)?$/i.test(val)) {
    try {
      return new URL(`https://${val}`).toString();
    } catch {
      return '';
    }
  }
  if (allowHandle && /^[a-z0-9@._+-]{2,80}$/i.test(val)) {
    return val;
  }
  return '';
}

function readLinkString(rawEntry: unknown): string {
  if (typeof rawEntry === 'string') return rawEntry;
  if (rawEntry && typeof rawEntry === 'object') {
    const o = rawEntry as Record<string, unknown>;
    return String(o.url || o.value || '');
  }
  return '';
}

export function normalizeSocialLinksData(input: unknown): SocialLinksData {
  const out = emptySocialLinks();
  if (!input || typeof input !== 'object') return out;
  const obj = input as Record<string, any>;
  const linksRaw = obj.links && typeof obj.links === 'object' ? obj.links : {};
  for (const preset of SOCIAL_PLATFORM_PRESETS) {
    const rawStr = readLinkString(linksRaw[preset.key] ?? obj[preset.key]);
    if (rawStr.trim()) {
      const allowHandle = preset.key === 'wechat' || preset.key === 'telegram' || preset.key === 'whatsapp';
      const cleaned = normalizeSocialUrl(rawStr, allowHandle);
      if (cleaned) out.links[preset.key] = cleaned;
    }
  }
  if (Array.isArray(obj.custom)) {
    for (const item of obj.custom.slice(0, 20)) {
      if (!item || typeof item !== 'object') continue;
      const label = String((item as any).label || (item as any).platform || 'Official Link').trim().slice(0, 60);
      const url = normalizeSocialUrl(String((item as any).url || ''), false);
      if (url && /^https?:\/\//i.test(url)) {
        out.custom.push({ label, url, source: String((item as any).source || 'manual') });
      }
    }
  }
  if (Array.isArray(obj.featured_posts)) {
    for (const post of obj.featured_posts.slice(0, 12)) {
      const url = normalizeSocialUrl(typeof post === 'string' ? post : String((post as any)?.url || ''), false);
      if (url && /^https?:\/\//i.test(url)) {
        out.featured_posts.push(url);
      }
    }
  }
  return out;
}

export function extractSameAsUrls(website?: string | null, socialLinks?: SocialLinksData | null): string[] {
  const urls: string[] = [];
  const add = (candidate?: string | null) => {
    if (!candidate) return;
    const cleaned = normalizeSocialUrl(candidate, false);
    if (!cleaned || !/^https:\/\//i.test(cleaned)) return;
    try {
      const host = new URL(cleaned).hostname.toLowerCase();
      if (host.includes('tradeheaven.net') || host === 'wa.me' || host === 'api.whatsapp.com') return;
      if (!urls.includes(cleaned)) urls.push(cleaned);
    } catch {}
  };
  add(website);
  if (socialLinks) {
    Object.values(socialLinks.links || {}).forEach((u) => add(readLinkString(u)));
    for (const preset of SOCIAL_PLATFORM_PRESETS) {
      add(readLinkString((socialLinks as any)[preset.key]));
    }
    (socialLinks.custom || []).forEach((c) => add(c.url));
  }
  return urls;
}

/**
 * Enforces strict <= 60-char <title> guard with clean word-boundary trimming before suffix.
 */
export function fitSeoTitle(rawTitle: string, suffix = ' | Trade Heaven', maxLen = 60): string {
  const cleanSuffix = String(suffix || '');
  const title = String(rawTitle || '')
    .replace(/\s+/g, ' ')
    .replace(/\s*\|\s*Trade\s+Heaven\s*$/i, '')
    .trim();
  if (!title) return `Trade Heaven`.slice(0, maxLen);
  if ((title + cleanSuffix).length <= maxLen) return `${title}${cleanSuffix}`;
  if (title.length <= maxLen && title.toLowerCase().includes('trade heaven')) return title;

  const budget = Math.max(12, maxLen - cleanSuffix.length);
  let cut = title.slice(0, budget);
  const lastSpace = cut.lastIndexOf(' ');
  if (lastSpace > Math.floor(budget * 0.55)) {
    cut = cut.slice(0, lastSpace);
  }
  cut = cut.replace(/[\s\-–—,:;&|/]+$/g, '').trim();
  return cut ? `${cut}${cleanSuffix}` : title.slice(0, maxLen);
}

const US_STATE_NAMES: Record<string, string> = {
  TX: 'Texas',
  NY: 'New York',
  CA: 'California',
  FL: 'Florida',
  IL: 'Illinois',
  GA: 'Georgia',
  NJ: 'New Jersey',
  WA: 'Washington',
  OH: 'Ohio',
  PA: 'Pennsylvania',
  MO: 'Missouri',
};

/**
 * Cleans malformed region labels (e.g. "TX, United States - TX" -> "Texas, United States")
 * and strips fabricated inland ocean port placeholders.
 */
export function cleanRegionLabel(city?: string | null, country?: string | null): {
  city: string;
  country: string;
  locationLabel: string;
} {
  let c = String(city || '').trim();
  let co = String(country || '').trim();

  // Handle "United States - TX" pattern
  const dashState = co.match(/^United States\s*[-–]\s*([A-Z]{2})$/i);
  if (dashState) {
    const abbr = dashState[1].toUpperCase();
    co = 'United States';
    if (!c || c.toUpperCase() === abbr) {
      c = US_STATE_NAMES[abbr] || abbr;
    }
  }

  // Expand bare US state abbreviation when paired with United States
  if (co.toLowerCase() === 'united states' && US_STATE_NAMES[c.toUpperCase()]) {
    c = US_STATE_NAMES[c.toUpperCase()];
  }

  // Strip doubled city/country fragments like "TX, United States - TX"
  c = c.replace(/\s*[-–]\s*[A-Z]{2}$/i, '').trim();

  // Strip fabricated inland ocean port strings
  c = c.replace(/\b(?:Missouri Export Terminal|Abuja FCT Export Terminal)\b/gi, '').trim();
  co = co.replace(/\b(?:Missouri Export Terminal|Abuja FCT Export Terminal)\b/gi, '').trim();

  const locationLabel =
    c && co && !c.toLowerCase().includes(co.toLowerCase())
      ? `${c}, ${co}`
      : co || c || 'Global';

  return { city: c, country: co || 'Global', locationLabel };
}

export function cleanPortLabel(rawPort?: string | null): string {
  const port = String(rawPort || '').trim();
  if (!port) return '';
  if (/\b(?:Missouri Export Terminal|Abuja FCT Export Terminal)\b/i.test(port)) {
    return '';
  }
  return port;
}

export function buildDistributionCaptions(params: {
  companyName: string;
  companySlug: string;
  country?: string;
  primaryCategory?: string;
  website?: string;
  socialLinks?: SocialLinksData | null;
}): {
  storefrontUrl: string;
  verifyUrl: string;
  productsUrl: string;
  ogCardUrl: string;
  linkedinPost: string;
  facebookPost: string;
  xPost: string;
  whatsappText: string;
  shortsScript: string;
} {
  const cleanSlug = encodeURIComponent(String(params.companySlug || '').trim().toLowerCase());
  const storefrontUrl = `https://tradeheaven.net/company/${cleanSlug}`;
  const verifyUrl = `https://tradeheaven.net/verify/${cleanSlug}`;
  const productsUrl = `https://tradeheaven.net/company/${cleanSlug}/products`;
  const ogCardUrl = `https://tradeheaven.net/og-card.php?type=company&slug=${cleanSlug}`;
  const country = cleanRegionLabel('', params.country).country || 'Global';
  const cat = (params.primaryCategory || 'Wholesale Products').replace(/\s+and\s+/gi, ' & ').trim();
  const sameAs = extractSameAsUrls(params.website, params.socialLinks).slice(0, 3);
  const linksBlock = sameAs.length > 0 ? `\nOfficial links:\n${sameAs.join('\n')}` : '';

  const linkedinPost = [
    `Supplier Spotlight: ${params.companyName} (${country})`,
    `Primary Category: ${cat}`,
    `Explore full export capabilities and send a direct RFQ on Trade Heaven:`,
    storefrontUrl,
    `Public KYB & verification record: ${verifyUrl}`,
    linksBlock.trim(),
    `#B2B #GlobalTrade #Wholesale #${cat.replace(/[^a-zA-Z0-9]+/g, '') || 'Exports'} #TradeHeaven`,
  ]
    .filter(Boolean)
    .join('\n\n');

  const facebookPost = [
    `Featured B2B Supplier on Trade Heaven: ${params.companyName} (${country})`,
    `Sourcing ${cat}? View their verified profile and request a direct quote:`,
    storefrontUrl,
    `Verification record: ${verifyUrl}`,
    `#TradeHeaven #B2BSourcing #GlobalSuppliers`,
  ].join('\n\n');

  const xPost = `${params.companyName} (${country}) — ${cat} supplier on @TradeHeavenB2B. Profile: ${storefrontUrl} | Verify: ${verifyUrl} #B2B #GlobalTrade`;

  const whatsappText = `${params.companyName} — Verified Supplier Profile on Trade Heaven:\n${storefrontUrl}\nVerification record: ${verifyUrl}`;

  const shortsScript = [
    `Storefront: ${storefrontUrl} | Verify: ${verifyUrl}`,
    `[0–3s HOOK] Looking for verified ${cat} suppliers in ${country}?`,
    `[3–10s SPOTLIGHT] Meet ${params.companyName} on Trade Heaven — explore their export profile, catalog, and direct RFQ options.`,
    `[10–16s TRUST] Check their live KYB & trade verification record at ${verifyUrl}.`,
    `[16–20s CTA] Tap the link in bio or visit ${storefrontUrl}.`,
    `Channels: YouTube Shorts @tradeheaven-ce1eo | Instagram Reels @tradeheavenb2b`,
  ].join('\n');

  return {
    storefrontUrl,
    verifyUrl,
    productsUrl,
    ogCardUrl,
    linkedinPost,
    facebookPost,
    xPost,
    whatsappText,
    shortsScript,
  };
}
