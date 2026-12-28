// Free, unlimited 1-click reverse-image check URL builders (zero API keys required).
// Only produces URLs for publicly reachable HTTPS image URLs (skips data:, blob:, empty, localhost).

const SITE_ORIGIN = 'https://tradeheaven.net';

export function resolvePublicTradeHeavenImageUrl(rawUrl?: string | null): string | null {
  const clean = String(rawUrl || '').trim();
  if (!clean) return null;
  if (/^(data:|blob:|javascript:|file:)/i.test(clean)) return null;

  let fullUrl = clean;
  if (clean.startsWith('//')) {
    fullUrl = `https:${clean}`;
  } else if (clean.startsWith('/')) {
    fullUrl = `${SITE_ORIGIN}${clean}`;
  } else if (!/^https?:\/\//i.test(clean)) {
    fullUrl = `${SITE_ORIGIN}/${clean.replace(/^\.?\//, '')}`;
  }

  try {
    const parsed = new URL(fullUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    const host = parsed.hostname.toLowerCase();
    if (
      !host ||
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      /^192\.168\./.test(host) ||
      /^10\./.test(host)
    ) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function getGoogleLensUrl(publicUrl: string): string {
  return `https://lens.google.com/uploadbyurl?url=${encodeURIComponent(publicUrl)}`;
}

export function getBingVisualSearchUrl(publicUrl: string): string {
  return `https://www.bing.com/images/search?view=detailv2&iss=sbi&form=SBIVSP&sbisrc=UrlPaste&q=imgurl:${encodeURIComponent(publicUrl)}`;
}
