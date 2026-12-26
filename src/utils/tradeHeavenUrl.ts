/**
 * Canonical Trade Heaven URL & SEO Attribution Helpers
 * Guarantees every copied image URL, shareable deep-link, OpenGraph tag,
 * and introduction snippet uses canonical https://tradeheaven.net (non-www)
 * rather than bare relative /assets/uploads/... paths or preview hosts.
 */

export const CANONICAL_TRADEHEAVEN_ORIGIN = 'https://tradeheaven.net';

const PREVIEW_OR_LOCAL_HOST_RE =
  /(?:\.run\.app|aistudio\.google\.com|localhost|127\.0\.0\.1|0\.0\.0\.0)/i;

/**
 * Normalizes any page link, query route, or path to canonical https://tradeheaven.net/...
 */
export function toCanonicalTradeHeavenUrl(rawUrl?: string | null): string {
  const input = String(rawUrl || '').trim();
  if (!input) return `${CANONICAL_TRADEHEAVEN_ORIGIN}/`;

  if (/^https?:\/\//i.test(input)) {
    try {
      const parsed = new URL(input);
      if (
        /^(?:www\.)?tradeheaven\.net$/i.test(parsed.hostname) ||
        PREVIEW_OR_LOCAL_HOST_RE.test(parsed.hostname)
      ) {
        return `${CANONICAL_TRADEHEAVEN_ORIGIN}${parsed.pathname}${parsed.search}${parsed.hash}`;
      }
      return parsed.toString();
    } catch {
      return `${CANONICAL_TRADEHEAVEN_ORIGIN}/`;
    }
  }

  const normalizedPath = input.startsWith('/') ? input : `/${input}`;
  return `${CANONICAL_TRADEHEAVEN_ORIGIN}${normalizedPath}`;
}

/**
 * Normalizes any asset/image path or URL (e.g. /assets/uploads/foo.webp)
 * into a full canonical https://tradeheaven.net/... URL for sharing, copying, and SEO meta tags.
 */
export function toCanonicalTradeHeavenAssetUrl(rawAssetUrl?: string | null): string {
  const input = String(rawAssetUrl || '').trim();
  if (!input) return '';
  if (/^data:/i.test(input) || /^blob:/i.test(input)) return input;

  if (/^https?:\/\//i.test(input)) {
    try {
      const parsed = new URL(input);
      if (
        /^(?:www\.)?tradeheaven\.net$/i.test(parsed.hostname) ||
        PREVIEW_OR_LOCAL_HOST_RE.test(parsed.hostname)
      ) {
        return `${CANONICAL_TRADEHEAVEN_ORIGIN}${parsed.pathname}${parsed.search}`;
      }
      return parsed.toString();
    } catch {
      return input;
    }
  }

  const cleanRel = input.split('#')[0];
  const normalizedPath = cleanRel.startsWith('/') ? cleanRel : `/${cleanRel}`;
  return `${CANONICAL_TRADEHEAVEN_ORIGIN}${normalizedPath}`;
}

/**
 * Builds the canonical Trade Heaven entity landing URL.
 */
export function buildTradeHeavenEntityUrl(params: {
  type?: 'PRODUCT' | 'RFQ' | 'CATEGORY' | 'SUPPLIER' | 'HERO_SLIDE' | 'SITE_ASSET' | 'PAGE' | string;
  id?: string;
  slug?: string;
  companyName?: string;
  category?: string;
  view?: string;
}): string {
  const entityType = String(params.type || '').toUpperCase();
  const entityId = String(params.id || '').trim();

  if (entityType === 'RFQ' || entityId.toLowerCase().startsWith('rfq-')) {
    return entityId
      ? `${CANONICAL_TRADEHEAVEN_ORIGIN}/?view=BUY_LEADS&rfq=${encodeURIComponent(entityId)}`
      : `${CANONICAL_TRADEHEAVEN_ORIGIN}/rfqs`;
  }

  if (entityType === 'CATEGORY' || entityId.toLowerCase().startsWith('cat-')) {
    const catName = String(params.category || entityId || '').trim();
    return catName
      ? `${CANONICAL_TRADEHEAVEN_ORIGIN}/?view=PRODUCT_DIRECTORY&category=${encodeURIComponent(catName)}`
      : `${CANONICAL_TRADEHEAVEN_ORIGIN}/shop`;
  }

  if (entityType === 'SUPPLIER') {
    const rawSlugSource = String(params.slug || params.companyName || entityId || '')
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/&/g, ' and ')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/-{2,}/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 120)
      .replace(/-+$/g, '');
    return rawSlugSource
      ? `${CANONICAL_TRADEHEAVEN_ORIGIN}/company/${rawSlugSource}`
      : `${CANONICAL_TRADEHEAVEN_ORIGIN}/suppliers`;
  }

  if (entityType === 'PRODUCT' && entityId) {
    return `${CANONICAL_TRADEHEAVEN_ORIGIN}/?product=${encodeURIComponent(entityId)}`;
  }

  if (params.view && params.view !== 'HOMEPAGE') {
    return `${CANONICAL_TRADEHEAVEN_ORIGIN}/?view=${encodeURIComponent(params.view)}`;
  }

  return `${CANONICAL_TRADEHEAVEN_ORIGIN}/`;
}

/**
 * Generates a crisp, SEO-rich Trade Heaven link introduction snippet for sharing & indexing.
 */
export function buildTradeHeavenSeoIntro(params: {
  title: string;
  url: string;
  summary?: string;
  category?: string;
  typeLabel?: string;
}): string {
  const cleanTitle = String(params.title || 'Trade Heaven Global B2B Listing').trim();
  const canonicalUrl = toCanonicalTradeHeavenUrl(params.url);
  const cleanCat = String(params.category || 'Global Wholesale Sourcing').trim();
  const cleanSummary = String(params.summary || '').trim();
  const kind = String(params.typeLabel || 'Verified B2B Offer').trim();

  const introBody = cleanSummary
    ? cleanSummary
    : `${kind} in ${cleanCat} with KYB-verified suppliers, SGS inspection options, and bank-to-bank settlement on Trade Heaven (tradeheaven.net).`;

  return `${cleanTitle} | Trade Heaven (${kind})\n${introBody}\nOfficial Trade Heaven Link: ${canonicalUrl}`;
}
