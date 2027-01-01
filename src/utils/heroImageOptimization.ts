import { ActiveView } from '../types';
import { SiteContent } from '../data/defaultSiteContent';

export interface OptimizedHeroImageData {
  url: string;
  blurDataUrl: string;
  aspectRatio: string; // e.g. '16/9', '1.91/1', '21/9'
  width: number;
  height: number;
  srcSet: string;
  sizes: string;
  alt: string;
  themeColor: string;
}

export type AspectRatioType = '16:9' | '1.91:1' | '21:9' | '4:3';

interface AspectRatioDimensions {
  ratioStr: string;
  cssRatio: string;
  calcHeight: (w: number) => number;
}

const ASPECT_RATIO_MAP: Record<AspectRatioType, AspectRatioDimensions> = {
  '16:9': {
    ratioStr: '16:9',
    cssRatio: '16/9',
    calcHeight: (w: number) => Math.round((w * 9) / 16)
  },
  '1.91:1': {
    ratioStr: '1.91:1',
    cssRatio: '1.91/1',
    calcHeight: (w: number) => Math.round(w / 1.91)
  },
  '21:9': {
    ratioStr: '21:9',
    cssRatio: '21/9',
    calcHeight: (w: number) => Math.round((w * 9) / 21)
  },
  '4:3': {
    ratioStr: '4:3',
    cssRatio: '4/3',
    calcHeight: (w: number) => Math.round((w * 3) / 4)
  }
};

/**
 * Creates an inline SVG shimmer blur placeholder (Data URI)
 * Renders instantly (0ms network time) while image loads
 */
export const createSvgBlurPlaceholder = (width: number, height: number, dominantColor = '#0f172a'): string => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}">
    <defs>
      <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop stop-color="${dominantColor}" offset="0%"/>
        <stop stop-color="#1e293b" offset="50%"/>
        <stop stop-color="${dominantColor}" offset="100%"/>
      </linearGradient>
      <filter id="b" color-interpolation-filters="sRGB">
        <feGaussianBlur stdDeviation="20"/>
        <feColorMatrix type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 18 -7"/>
      </filter>
    </defs>
    <rect width="${width}" height="${height}" fill="url(#g)"/>
    <circle cx="${Math.round(width * 0.3)}" cy="${Math.round(height * 0.4)}" r="${Math.round(height * 0.35)}" fill="#38bdf8" opacity="0.18" filter="url(#b)"/>
    <circle cx="${Math.round(width * 0.75)}" cy="${Math.round(height * 0.6)}" r="${Math.round(height * 0.3)}" fill="#34d399" opacity="0.14" filter="url(#b)"/>
  </svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
};

/**
 * Strips existing query parameters from an Unsplash URL and builds optimized dynamic queries
 */
export const buildOptimizedUnsplashUrl = (
  baseUrl: string,
  width: number,
  height: number,
  quality = 80,
  blur?: number
): string => {
  if (!baseUrl) return baseUrl;
  const normalized = baseUrl.trim().replace(/^\/assets\/aistudio\//, '/assets/uploads/');

  if (normalized.startsWith('/assets/uploads/') || normalized.startsWith('/assets/tradeheaven/')) {
    const cleanLocal = normalized.split('?')[0];
    return `${cleanLocal}?w=${width}`;
  }

  if (!normalized.includes('unsplash.com')) {
    return normalized;
  }

  const cleanUrl = normalized.split('?')[0];
  const params = new URLSearchParams();
  params.set('auto', 'format');
  params.set('fit', 'crop');
  params.set('w', String(width));
  params.set('h', String(height));
  params.set('q', String(quality));

  if (blur !== undefined && blur > 0) {
    params.set('blur', String(blur));
  }

  return `${cleanUrl}?${params.toString()}`;
};

/**
 * Generate responsive srcset for modern viewport breakpoints
 */
export const generateSrcSet = (rawUrl: string, aspectConfig: AspectRatioDimensions): string => {
  if (!rawUrl) return '';
  const normalized = rawUrl.trim().replace(/^\/assets\/aistudio\//, '/assets/uploads/');

  if (normalized.startsWith('/assets/uploads/') || normalized.startsWith('/assets/tradeheaven/')) {
    const cleanLocal = normalized.split('?')[0];
    return `${cleanLocal}?w=720 720w, ${cleanLocal}?w=1280 1280w`;
  }

  if (!normalized.includes('unsplash.com')) {
    return '';
  }

  const widths = [720, 960, 1280, 1600];
  return widths
    .map(w => {
      const h = aspectConfig.calcHeight(w);
      const optUrl = buildOptimizedUnsplashUrl(normalized, w, h, 80);
      return `${optUrl} ${w}w`;
    })
    .join(', ');
};

// Curated view-specific dynamic base templates with semantic theme colors
interface ViewHeroConfig {
  baseImage: string;
  alt: string;
  themeColor: string;
}

const VIEW_HERO_CATALOG: Record<string, ViewHeroConfig> = {
  HOMEPAGE: {
    baseImage: 'https://tradeheaven.net/assets/deterministic/petroleum-20270101.svg',
    alt: 'Crude oil tanker at a petroleum storage terminal',
    themeColor: '#0f172a'
  },
  LANDING_PAGE: {
    baseImage: 'https://tradeheaven.net/assets/deterministic/cashew-20270101.svg',
    alt: 'Wholesale cashew nuts export packaging',
    themeColor: '#0f172a'
  },
  PRODUCT_DIRECTORY: {
    baseImage: 'https://tradeheaven.net/assets/deterministic/welder-20270101.svg',
    alt: 'Industrial welding machine in a factory workshop',
    themeColor: '#1e293b'
  },
  RFQ_HUB: {
    baseImage: 'https://tradeheaven.net/assets/deterministic/espo-20270101.svg',
    alt: 'ESPO crude oil tank farm and export tanker',
    themeColor: '#091e3a'
  },
  SUPPLIERS_DIRECTORY: {
    baseImage: 'https://tradeheaven.net/assets/deterministic/excavator-20270101.svg',
    alt: 'Hydraulic crawler excavator at a worksite',
    themeColor: '#111827'
  },
  BUYERS_DIRECTORY: {
    baseImage: 'https://tradeheaven.net/assets/deterministic/seafood-20270101.svg',
    alt: 'Frozen shrimp seafood wholesale lot',
    themeColor: '#0f172a'
  },
  BUY_LEADS: {
    baseImage: 'https://tradeheaven.net/assets/deterministic/cement-20270101.svg',
    alt: 'Bulk cement bags in a warehouse',
    themeColor: '#1e1b4b'
  },
  TRUST_SAFETY: {
    baseImage: 'https://tradeheaven.net/assets/deterministic/gold-20270101.svg',
    alt: 'Gold bullion bars in a secure tray',
    themeColor: '#064e3b'
  },
  INSIGHTS: {
    baseImage: 'https://tradeheaven.net/assets/deterministic/coffee-20270101.svg',
    alt: 'Green coffee beans wholesale lot',
    themeColor: '#0f172a'
  },
  PREMIUM_MEMBERSHIP: {
    baseImage: 'https://tradeheaven.net/assets/deterministic/lithium-20270101.svg',
    alt: 'Lithium carbonate powder bulk bag',
    themeColor: '#1e293b'
  },
  INCOTERMS_CALCULATOR: {
    baseImage: 'https://tradeheaven.net/assets/deterministic/jet-a1-20270101.svg',
    alt: 'Aircraft refuelling with Jet A1 aviation fuel',
    themeColor: '#0f172a'
  },
  ABOUT_US: {
    baseImage: 'https://tradeheaven.net/assets/deterministic/sunflower-oil-20270101.svg',
    alt: 'Refined sunflower oil bottles wholesale',
    themeColor: '#0f172a'
  },
  PRODUCT_LISTING_POLICY: {
    baseImage: 'https://tradeheaven.net/assets/deterministic/scrap-20270101.svg',
    alt: 'Copper wire scrap wholesale lot',
    themeColor: '#0f172a'
  },
  PRIVACY_POLICY: {
    baseImage: 'https://tradeheaven.net/assets/deterministic/leather-20270101.svg',
    alt: 'Genuine leather belt product photo',
    themeColor: '#0f172a'
  },
  TERMS_OF_USE: {
    baseImage: 'https://tradeheaven.net/assets/deterministic/caustic-20270101.svg',
    alt: 'Caustic soda flakes wholesale lot',
    themeColor: '#0f172a'
  },
  VENDOR_PROFILE: {
    baseImage: 'https://tradeheaven.net/assets/deterministic/tires-20270101.svg',
    alt: 'Radial truck tires wholesale stack',
    themeColor: '#0f172a'
  },
  DEFAULT: {
    baseImage: 'https://tradeheaven.net/assets/deterministic/sugar-20270101.svg',
    alt: 'Refined white sugar wholesale lot',
    themeColor: '#0f172a'
  }
};

/**
 * Resolves a dynamic, optimized hero image data structure for any ActiveView
 * Uses dynamic siteContent when available, generates optimized aspect ratio queries,
 * and creates high-performance blur-up placeholders.
 */
export const getDynamicHeroImageForView = (
  view: ActiveView | string,
  siteContent?: SiteContent,
  aspectRatioType: AspectRatioType = '1.91:1',
  targetWidth = 1200,
  quality = 80
): OptimizedHeroImageData => {
  const aspectConfig = ASPECT_RATIO_MAP[aspectRatioType] || ASPECT_RATIO_MAP['1.91:1'];
  const targetHeight = aspectConfig.calcHeight(targetWidth);

  // Check if siteContent has a custom configured hero image for homepage
  let rawBaseUrl = '';
  if ((view === 'HOMEPAGE' || view === 'LANDING_PAGE') && siteContent?.homepage?.heroBgImage?.trim()) {
    rawBaseUrl = siteContent.homepage.heroBgImage.trim();
    if (
      rawBaseUrl === 'vecteezy_cargo-tanker-ship-marine-vessel-docking-and-oversea-berth_8017034.jpg' ||
      rawBaseUrl.includes('vecteezy_cargo-tanker-ship-marine-vessel-docking-and-oversea-berth_8017034') ||
      rawBaseUrl.includes('espo-blend-crude-oil-tanker-car') ||
      /\/category-[a-z-]+\.jpg/.test(rawBaseUrl)
    ) {
      rawBaseUrl = 'https://tradeheaven.net/assets/deterministic/petroleum-20270101.svg';
    }
  }

  const catalogEntry = VIEW_HERO_CATALOG[view] || VIEW_HERO_CATALOG.DEFAULT;
  if (!rawBaseUrl) {
    rawBaseUrl = catalogEntry.baseImage;
  }

  // 1. Generate full-resolution optimized URL with dynamic query parameters
  const fullOptimizedUrl = buildOptimizedUnsplashUrl(rawBaseUrl, targetWidth, targetHeight, quality);

  // 2. Generate lightweight blur-up placeholder URL (tiny 40px width, heavy blur)
  const microBlurUrl = buildOptimizedUnsplashUrl(rawBaseUrl, 40, aspectConfig.calcHeight(40), 20, 20);

  // 3. Generate instant SVG shimmer data URI as fallback blur-up layer
  const instantSvgPlaceholder = createSvgBlurPlaceholder(targetWidth, targetHeight, catalogEntry.themeColor);

  // 4. Generate responsive srcSet for high-DPI and multi-device displays
  const srcSet = generateSrcSet(rawBaseUrl, aspectConfig);

  return {
    url: fullOptimizedUrl,
    blurDataUrl: microBlurUrl || instantSvgPlaceholder,
    aspectRatio: aspectConfig.cssRatio,
    width: targetWidth,
    height: targetHeight,
    srcSet,
    sizes: '(max-width: 768px) 100vw, (max-width: 1280px) 1200px, 1600px',
    alt: catalogEntry.alt,
    themeColor: catalogEntry.themeColor
  };
};
