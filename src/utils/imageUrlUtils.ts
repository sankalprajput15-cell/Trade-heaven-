// Lightweight client-side image URL validation, mismatch detection, and local mirror helpers.
// Extracted from visualProductImageService.ts so initial homepage renders never bundle the 115KB studio/search engine.

export const BROKEN_EXTERNAL_URLS = new Set<string>();
export const LOCAL_MIRROR_MAP = new Map<string, string>();

const LOCAL_MIRROR_STORAGE_KEY = 'th_local_uploaded_image_mirrors_v3';
let mirrorCacheHydrated = false;

export const GENERIC_PLACEHOLDER_PATTERNS = [
  'picsum.photos',
  'via.placeholder.com',
  'placeholder.com',
  'dummyimage.com',
  'placekitten.com',
  'images.unsplash.com',
  'unsplash.com',
  'pexels.com',
  'pixabay.com',
  'shutterstock.com',
  'istockphoto.com',
  'gettyimages.com',
  'alamy.com',
  '123rf.com',
  'depositphotos.com',
  'dreamstime.com',
  'vecteezy_',
  'default-icon',
  'diwali-offer-banner',
  'tradeheavenb2bbest.svg',
  '3c3cbe4e5111',
  '7a4884fb28b0',
  'cfabdbbb40fa',
  'e31092549661',
  'market-share',
  'global-market-insights',
  'changing-automotive',
  '3d_render_placeholder',
  'data:image/svg',
  '.svg',
  'spec-card',
  'speccard',
  'spec-sheet',
  'spec_sheet',
  'datasheet',
  'data-sheet',
  'details-card',
  'fallback-card',
  'verified-b2b-export-spec',
  'company-isolated-catalog-asset',
  'unique-verified-asset',
  'auto-tyre-scraps-4a0f5066c723',
  'verified-prod-iqf-molai-broccoli-garlic',
  'auto-bulk-steam-coal-5500-nar-russia-or-eabdf37b2a71',
  'auto-certified-steam-coal-5500-nar-aust-44114af24caa',
  'auto-oem-specification-compressors-910ef77ccbbf'
];

const MISMATCH_STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'export', 'grade', 'quality',
  'wholesale', 'bulk', 'supply', 'direct', 'factory', 'oem', 'odm', 'verified',
  'new', 'high', 'best', 'commercial', 'industrial', 'product', 'products', 'unit', 'units',
  'tons', 'metric', 'pcs', 'pieces', 'kgs', 'kg', 'ton', 'pure', 'natural', 'premium',
  'standard', 'international', 'global', 'certified', 'genuine', 'original', 'custom',
  'rfq', 'wanted', 'urgent', 'requirement', 'tender', 'cif', 'fob', 'port', 'auto', 'catalog',
  'heavy', 'duty', 'turnkey', 'configuration', 'config', 'solution', 'solutions', 'series',
  'edition', 'version', 'capacity', 'spec', 'specs', 'specification', 'specifications',
  'complete', 'professional', 'enterprise', 'advanced', 'modern', 'ultra', 'super', 'pro',
  'max', 'plus', 'type', 'class', 'model', 'system', 'systems', 'equipment', 'machinery', 'machine',
  'trade', 'heaven', 'tradeheaven'
]);

const COMPOUND_PRODUCT_NORMALIZATIONS_CLIENT: Array<[RegExp, string]> = [
  [/\bsun\s+flower(s)?\b/gi, 'sunflower$1'],
  [/\bsoy(?:a)?\s+bean(s)?\b/gi, 'soybean$1'],
  [/\bground\s+nut(s)?\b/gi, 'groundnut$1'],
  [/\bpea\s+nut(s)?\b/gi, 'peanut$1'],
  [/\bcoco\s+nut(s)?\b/gi, 'coconut$1'],
  [/\bpine\s+apple(s)?\b/gi, 'pineapple$1'],
  [/\bwater\s+melon(s)?\b/gi, 'watermelon$1'],
  [/\bsugar\s+cane(s)?\b/gi, 'sugarcane$1'],
  [/\bchick\s+pea(s)?\b/gi, 'chickpea$1'],
  [/\bcotton\s+seed(s)?\b/gi, 'cottonseed$1'],
  [/\bflax\s+seed(s)?\b/gi, 'flaxseed$1'],
  [/\bcarda\s+mom\b/gi, 'cardamom'],
  [/\bcorn\s+starch\b/gi, 'cornstarch'],
  [/\bsea\s+food\b/gi, 'seafood'],
  [/\bgear\s+box(es)?\b/gi, 'gearbox$1'],
  [/\bhand\s+bag(s)?\b/gi, 'handbag$1'],
  [/\bback\s+pack(s)?\b/gi, 'backpack$1'],
  [/\bfoot\s+wear\b/gi, 'footwear'],
  [/\brain\s+coat(s)?\b/gi, 'raincoat$1'],
  [/\bbed\s+sheet(s)?\b/gi, 'bedsheet$1'],
  [/\btooth\s+brush(es)?\b/gi, 'toothbrush$1'],
  [/\btooth\s+paste\b/gi, 'toothpaste'],
  [/\bhead\s+phone(s)?\b/gi, 'headphone$1'],
  [/\bear\s+bud(s)?\b/gi, 'earbud$1'],
  [/\bsmart\s+watch(es)?\b/gi, 'smartwatch$1'],
  [/\bpower\s+bank(s)?\b/gi, 'powerbank$1'],
  [/\bwork\s+wear\b/gi, 'workwear'],
  [/\bsports?\s+wear\b/gi, 'sportswear'],
  [/\btable\s+ware\b/gi, 'tableware'],
  [/\bkitchen\s+ware\b/gi, 'kitchenware'],
  [/\bcook\s+ware\b/gi, 'cookware'],
  [/\bglass\s+ware\b/gi, 'glassware'],
  [/\bhard\s+ware\b/gi, 'hardware'],
  [/\bfire\s+wood\b/gi, 'firewood'],
  [/\bply\s+wood\b/gi, 'plywood'],
  [/\bcard\s+board\b/gi, 'cardboard'],
  [/\bwheel\s+chair(s)?\b/gi, 'wheelchair$1'],
  [/\bfork\s+lift(s)?\b/gi, 'forklift$1'],
  [/\bbull\s+dozer(s)?\b/gi, 'bulldozer$1'],
  [/\bgreen\s+house(s)?\b/gi, 'greenhouse$1'],
  [/\bwind\s+mill(s)?\b/gi, 'windmill$1'],
  [/\bflash\s+light(s)?\b/gi, 'flashlight$1'],
  [/\bkey\s+board(s)?\b/gi, 'keyboard$1'],
  [/\bnote\s+book(s)?\b/gi, 'notebook$1']
];

const BLOCKED_ADMIN_UPLOAD_CLIENT_RE =
  /assets\/aistudio|whatsapp_image|cat-whatsapp|screenshot_|screenshot\.2ip\.io|legal-agreement\/terms|img_2026|image00[1-5]|cat-image00|diwali-offer-banner-mail|gemini_generated_image|cat-gemini|tradeheaven_317b5f4c|agricultural_rice_husk_powder|cat-agricultural-rice|__security_alert__|gmail_-____admin|lars_barnhart|trade_heaven_agreement|tradeheaven-certificate|doc-2026|redirect_notice|thbasicplan|screen-2026|leather_belt_|jocelyn-morales|kristy-an-ahfp3|sidath-vimukthi/i;

export function normalizeCompoundProductTermsClient(input: string): string {
  let out = String(input || '');
  for (const [re, rep] of COMPOUND_PRODUCT_NORMALIZATIONS_CLIENT) {
    out = out.replace(re, rep);
  }
  return out;
}

export function extractTopicTokensClient(text: string): string[] {
  return normalizeCompoundProductTermsClient(String(text || ''))
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length >= 3 && !/^\d+$/.test(w) && !MISMATCH_STOPWORDS.has(w));
}

export function tokenStemOverlap(a: string, b: string): boolean {
  if (a === b) return true;
  if (a.length >= 4 && b.length >= 4 && (a.includes(b) || b.includes(a))) return true;
  const sa = a.endsWith('s') && a.length > 4 ? a.slice(0, -1) : a;
  const sb = b.endsWith('s') && b.length > 4 ? b.slice(0, -1) : b;
  return sa.length >= 3 && sb.length >= 3 && (sa === sb || (sa.length >= 4 && sb.length >= 4 && (sa.includes(sb) || sb.includes(sa))));
}

export function normalizeFullProductHeadingClient(rawName: string): string {
  let s = String(rawName || '').trim();
  if (!s) return '';
  s = s.replace(/^[^\wA-Za-z0-9]+/, '').trim();
  s = s.replace(
    /^(?:golden\s+lead|vip\s+exclusive|urgent\s+requirement|urgent\s+tender|buying\s+lead|buy\s+lead|sourcing\s+request|spot\s+tender|annual\s+contract|rfq|wanted)\b[\s:\-–—•]*/gi,
    ''
  );
  s = s.replace(/^[^\wA-Za-z0-9]+/, '').trim();
  s = normalizeCompoundProductTermsClient(s);
  s = s.replace(/[—–]+/g, ' ').replace(/\s+/g, ' ').trim();
  return s || String(rawName || '').trim();
}

export function normalizeVisualQueryKey(productName: string, category?: string): string {
  const fullHeading = normalizeFullProductHeadingClient(productName);
  const n = String(fullHeading || productName || '')
    .toLowerCase()
    .replace(/[^\w\s/-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const c = String(category || '')
    .toLowerCase()
    .replace(/[^\w\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return c ? `${n}::${c}` : n;
}

export function hydrateLocalMirrorMap(): void {
  if (typeof window === 'undefined' || mirrorCacheHydrated) return;
  mirrorCacheHydrated = true;
  try {
    const raw = window.localStorage.getItem(LOCAL_MIRROR_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return;
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof k === 'string' && typeof v === 'string' && v.startsWith('/assets/uploads/')) {
        LOCAL_MIRROR_MAP.set(k, v);
      }
    }
  } catch {
    // ignore storage errors
  }
}

export function persistLocalMirrorMap(): void {
  if (typeof window === 'undefined') return;
  try {
    const out: Record<string, string> = {};
    const entries = Array.from(LOCAL_MIRROR_MAP.entries()).slice(-500);
    for (const [k, v] of entries) {
      out[k] = v;
    }
    window.localStorage.setItem(LOCAL_MIRROR_STORAGE_KEY, JSON.stringify(out));
  } catch {
    // ignore quota errors
  }
}

export function resolveLocalMirroredImageUrl(url?: string): string {
  const clean = String(url || '').trim();
  if (!clean) return '';
  if (clean.startsWith('/') || clean.startsWith('data:') || clean.startsWith('blob:')) {
    return clean;
  }
  hydrateLocalMirrorMap();
  const mirrored = LOCAL_MIRROR_MAP.get(clean);
  if (mirrored && !BROKEN_EXTERNAL_URLS.has(mirrored) && !BROKEN_EXTERNAL_URLS.has(mirrored.split('?')[0])) {
    return mirrored;
  }
  return clean;
}

export function isGenericOrPlaceholderImageUrl(url?: string): boolean {
  const clean = String(url || '').trim().toLowerCase();
  if (!clean) return true;
  // Repo-embedded deterministic product photos (base64 WebP in SVG) are real
  // photos, not synthetic spec cards — never treat them as placeholders.
  if (/\/assets\/deterministic\/[a-z0-9-]+\.svg(?:\?|$)/.test(clean)) return false;
  if (clean.startsWith('data:image/svg') || clean.endsWith('.svg')) return true;
  if (BLOCKED_ADMIN_UPLOAD_CLIENT_RE.test(clean)) return true;
  return GENERIC_PLACEHOLDER_PATTERNS.some(p => clean.includes(p));
}

export function isSyntheticSpecCardOrPlaceholder(item: any): boolean {
  if (!item) return true;
  if (typeof item === 'string') {
    return isGenericOrPlaceholderImageUrl(item);
  }
  if (
    item.is_fallback_card === true ||
    item.isFallbackCard === true ||
    item.source === 'gemini_grounded_unique_webp' ||
    item.source === 'synthetic_spec_card' ||
    item.provider === 'gemini_grounded_unique_webp'
  ) {
    return true;
  }
  const url = String(item.url || item.new_image_url || item.image_url || '').trim();
  if (isGenericOrPlaceholderImageUrl(url)) return true;
  const title = String(item.title || item.label || '').toLowerCase();
  if (
    title.includes('verified b2b export spec') ||
    title.includes('company-isolated catalog asset') ||
    title.includes('unique verified asset') ||
    title.includes('trade heaven global catalog')
  ) {
    return true;
  }
  return false;
}

export function isManuallyUploadedImageUrl(url?: string): boolean {
  const clean = String(url || '').trim();
  if (!clean) return false;
  if (isGenericOrPlaceholderImageUrl(clean)) return false;
  if (
    clean.startsWith('data:image/') ||
    clean.startsWith('blob:') ||
    clean.startsWith('/assets/uploads/') ||
    clean.startsWith('/uploads/') ||
    clean.startsWith('/src/assets/')
  ) {
    return true;
  }
  return /^https?:\/\//i.test(clean);
}

export function markBrokenExternalImageUrl(url: string): void {
  const clean = String(url || '').trim();
  if (!clean) return;
  BROKEN_EXTERNAL_URLS.add(clean);
  const base = clean.split('?')[0];
  if (base) BROKEN_EXTERNAL_URLS.add(base);
  let evicted = false;
  for (const [k, v] of LOCAL_MIRROR_MAP.entries()) {
    if (v === clean || v.split('?')[0] === base) {
      LOCAL_MIRROR_MAP.delete(k);
      evicted = true;
    }
  }
  if (evicted) {
    persistLocalMirrorMap();
  }
}

export function isBrokenExternalImageUrl(url?: string): boolean {
  const clean = String(url || '').trim();
  return clean ? BROKEN_EXTERNAL_URLS.has(clean) : true;
}

export function isMismatchedProductImageUrl(
  imageUrl?: string,
  productTitle?: string,
  category?: string
): boolean {
  const lowerUrl = String(imageUrl || '').trim().toLowerCase().split('?')[0];
  if (!lowerUrl) return false;
  const target = `${productTitle || ''} ${category || ''}`.toLowerCase();
  if (!target.trim()) return false;

  if (lowerUrl.includes('agricultural_rice_husk_powder') && !/(rice|husk|agri|biomass|briquette|pellet|ash|powder)/i.test(target)) return true;
  if (lowerUrl.includes('leather_belt') && !/(leather|belt|apparel|fashion|strap|wallet|accessory|hide)/i.test(target)) return true;
  if ((lowerUrl.includes('saree') || lowerUrl.includes('shree')) && !/(saree|sari|textile|apparel|garment|silk|fabric|cloth)/i.test(target)) return true;
  if ((lowerUrl.includes('image002_50ab7837') || lowerUrl.includes('image003_6c1f0619')) && !/(generator|genset|cummins|cat power|diesel power|power generation)/i.test(target)) return true;
  if (lowerUrl.includes('image004_fa37a57a') && !/(tank|storage tank|fuel tank|gallon)/i.test(target)) return true;
  if (lowerUrl.includes('image005_20fe3db0') && !/(excavator|construction equipment|heavy equipment|cat\b|cummins|machinery|loader|bulldozer)/i.test(target)) return true;
  if (/(pool|swim|spa|gunite|earthwork|resort)/i.test(target) && /(glove|nitrile|kevlar|helmet|boot|belt|leather|steel|diesel|coal|vanilla|shrimp|sunflower)/i.test(lowerUrl)) return true;
  if (/(glove|nitrile|kevlar|cut[-_]?level)/i.test(lowerUrl) && !/(glove|ppe|safety|nitrile|kevlar|latex|medical|surgical|examination|hand)/i.test(target)) return true;
  if (/(swimming[-_]?pool|gunite[-_]?pool|spa[-_]?pool|baja[-_]?shelf)/i.test(lowerUrl) && !/(pool|swim|spa|resort|gunite|water|earthwork)/i.test(target)) return true;
  if (lowerUrl.includes('stainless-steel-heavy-coils') && !/(steel|coil|sheet|metal|alloy|iron|galvanized|rebar|plate)/i.test(target)) return true;
  if (lowerUrl.includes('mineral-coal') && !/(coal|anthracite|coking|steam coal|carbon|fuel|energy|mineral|mining|metallurgy)/i.test(target)) return true;
  if (lowerUrl.includes('lithium-battery') && !/(lithium|lifepo4|battery|batteries|energy storage|solar|power|electric|inverter|ess)/i.test(target)) return true;
  if (lowerUrl.includes('en590-diesel') && !/(diesel|en590|en 590|ulsd|fuel|oil|petroleum|energy|tank|gas oil)/i.test(target)) return true;
  if (lowerUrl.includes('gold-bullion') && !/(gold|bullion|bar|ingot|dore|precious metal|jewelry)/i.test(target)) return true;
  if (lowerUrl.includes('sidath-vimukthi') && !/(vanilla|pod|bean|spice|extract|orchid)/i.test(target)) return true;
  if (lowerUrl.includes('whatsapp_image_') && !/(jade|cabochon|turquoise|gemstone|nephrite|matrix|mineral|stone|jewel|crystal|blackstone|yunnan)/i.test(target)) return true;
  if (/(diesel[-_]?generat|genset)/i.test(lowerUrl) && !/(diesel|generator|genset|cummins|caterpillar|power\s*gen)/i.test(target)) return true;
  if (/(solar[-_]?panel|photovoltaic|renewable[-_]?energy[-_]?solar|category-renewable-solar)/i.test(lowerUrl) && (!/(solar|photovoltaic|pv|monocrystalline|polycrystalline|renewable|inverter|battery)/i.test(target) || /(diesel|en590|en\s*590|fuel|petroleum|crude|bitumen|coal)/i.test(target))) return true;
  if (
    lowerUrl.includes('category-automotive-ev') &&
    (!/(auto|vehicle|car\b|truck|ev\b|electric\s*vehicle|tire|tyre|brake|motor|engine|chassis)/i.test(target) ||
      /(clearing|sewer|pool|swim|spa|trench|shoring|leather|belt|food|agri|textile)/i.test(target))
  ) {
    return true;
  }
  if (
    lowerUrl.includes('category-electronics-semiconductors') &&
    (!/(electronic|semiconductor|pcb|chip|circuit|sensor|led|computer|module|controller)/i.test(target) ||
      /(wood\s*chipper|forestry|mulcher|excavator|trench|pool|leather|food|agri)/i.test(target))
  ) {
    return true;
  }
  if (/(caustic[-_]?soda|soda[-_]?ash|sodium[-_]?hydroxide)/i.test(target) && /(diesel|en590|crude|fuel|petrol|tanker|drum)/i.test(lowerUrl)) {
    return true;
  }
  if (/(lithium|lifepo4|battery|batteries|energy\s*storage|\bess\b)/i.test(target) && /(diesel|en590|crude|fuel[-_]?tank|oil[-_]?tanker|storage[-_]?tank)/i.test(lowerUrl)) {
    return true;
  }
  if (/(coffee|arabica|robusta)/i.test(target) && !/vanilla/i.test(target) && /(vanilla|sidath-vimukthi)/i.test(lowerUrl)) {
    return true;
  }
  if (/(\brice\b|basmati|paddy|jasmine\s*rice|sella|grain|wheat)/i.test(target) && !/\bbamboo\b/i.test(target) && /(bamboo|forest|timber|wood|cane|charcoal|diesel|en590|jet[-_]?a1|crude|seafood|crab|shrimp|lobster|copper)/i.test(lowerUrl)) {
    return true;
  }
  if (/(corn|maize)/i.test(target) && !/(fish|tuna|shrimp|seafood|prawn)/i.test(target) && /(yellowfin|tuna|fish|shrimp|lobster|crab|seafood|salmon)/i.test(lowerUrl)) {
    return true;
  }

  if (/\b(?:jam|marmalade|fruit\s*spread)\b/i.test(target) && !/(jam|marmalade|spread|jelly|preserve)/i.test(lowerUrl)) return true;
  if (/(?:germanium[^.]*\b(?:lens|lenses|aspheric|optical|optics)\b|\b(?:lens|lenses|aspheric)\b[^.]*germanium)/i.test(target) && /(dioxide|geo2|microscop|inverter|massage|ceramic|jade|gold|silver|plastic|cnc|copper|cathode|scrap|unsplash)/i.test(lowerUrl)) return true;
  if (/(germanium|gecl4)/i.test(target) && /(jade|gold|silver|plastic|film|microcontroller|cnc|copper|cathode|scrap|unsplash|container-port|port-photo)/i.test(lowerUrl)) return true;
  if (/(icumsa|\bsugar\b)/i.test(target) && !/(jam)/i.test(target) && /(vanilla|coffee|cnc|tray|bagasse|library|trailer|water-treatment)/i.test(lowerUrl)) return true;
  if (/\burea\b/i.test(target) && /(cnc|pvdf|en590|diesel|caustic|hdpe|pvc)/i.test(lowerUrl)) return true;
  if (/cement/i.test(target) && /(showroom|floorplan|floor-plan|swimming|pool|timber|excavator)/i.test(lowerUrl)) return true;
  if (/copper\s*cathode/i.test(target) && /(cable|wire|scrap|tyre|truck|silver)/i.test(lowerUrl)) return true;
  if (/jet\s*a-?1/i.test(target) && /(engine-cutaway|diesel|en590|sugar-meat)/i.test(lowerUrl)) return true;
  if (/pvdf/i.test(lowerUrl) && !/pvdf/i.test(target)) return true;
  if (/(floorplan|floor-plan)/i.test(lowerUrl) && !/(floorplan|floor plan|architect|blueprint)/i.test(target)) return true;
  const fileName = lowerUrl.split('/').pop() || '';
  const autoMatch =
    fileName.match(/^(?:trade-heaven|auto|verified|cat|th-live-buyer|category)-([a-z0-9-]+)-[a-f0-9]{6,16}\.(?:webp|jpe?g|png)$/i) ||
    fileName.match(/^(?:verified-belt)-\d+\.(?:webp|jpe?g|png)$/i);
  if (autoMatch) {
    const rawSlug = autoMatch[1] || 'leather-belt';
    const slugTokens = extractTopicTokensClient(rawSlug.replace(/-/g, ' '));
    const targetTokens = extractTopicTokensClient(target);
    if (slugTokens.length >= 1 && targetTokens.length >= 1) {
      const hasOverlap = slugTokens.some(st => targetTokens.some(tt => tokenStemOverlap(st, tt)));
      if (!hasOverlap) {
        return true;
      }
    }
  }

  return false;
}


let sharedAttachedCatalogUrlsProvider: ((excludeProductId?: string) => string[]) | null = null;

export function registerAttachedCatalogUrlsProvider(
  provider: (excludeProductId?: string) => string[]
): void {
  sharedAttachedCatalogUrlsProvider = provider;
}

export function getAttachedCatalogUrlsProvider(): ((excludeProductId?: string) => string[]) | null {
  return sharedAttachedCatalogUrlsProvider;
}
