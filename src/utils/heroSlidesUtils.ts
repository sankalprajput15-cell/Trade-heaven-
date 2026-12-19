import {
  DEFAULT_HERO_BANNER_SLIDES,
  HeroBannerSlideCMS
} from '../data/defaultSiteContent';
import { productImageManagerService } from '../services/productImageManagerService';
import heroLogisticsMobile from '../assets/images/b2b_global_logistics_hero_1795156803921.webp';
import heroLogisticsDesktop from '../assets/images/b2b_global_logistics_hero_1795156803921.webp';
import heroFactoryBanner from '../assets/images/b2b_factory_machinery_hero_1795156798466.webp';
import heroAgriBanner from '../assets/images/b2b_bulk_trade_hero_1795156798871.webp';

export const HERO_SLIDE_0_MOBILE_WEBP = heroLogisticsMobile;
export const HERO_SLIDE_0_DESKTOP_WEBP = heroLogisticsDesktop;

export const BUNDLED_FALLBACK_SLIDES = [
  heroLogisticsDesktop,
  heroFactoryBanner,
  heroAgriBanner
];

const MISSING_HERO_UPLOAD_PATTERNS = [
  'trade-heaven-global-cargo-shipping-port-logistics-f05e0ba6460a.webp',
  'trade-heaven-homepage-main-hero-background-',
  '/assets/uploads/b2b_bulk_trade_hero_',
  '/assets/uploads/b2b_factory_machinery_hero_',
  '/assets/uploads/b2b_global_logistics_hero_'
];

export function resolveHeroSlideImageSrc(
  slide: Partial<HeroBannerSlideCMS> | undefined,
  index: number,
  legacyHeroBgImage?: string
): string {
  const cleanCustom = (url?: string) => {
    const trimmed = (url || '').trim();
    if (!trimmed) return '';
    const lower = trimmed.toLowerCase();
    if (
      lower.includes('unsplash.com') ||
      lower.includes('vecteezy_') ||
      MISSING_HERO_UPLOAD_PATTERNS.some(pat => lower.includes(pat))
    ) {
      return '';
    }
    return trimmed.replace(/^\/assets\/aistudio\//, '/assets/uploads/');
  };

  const slideId = (slide?.id || '').trim();
  const overrideUrl = slideId ? cleanCustom(productImageManagerService.getProductImage(slideId)) : '';
  const slideImg = cleanCustom(slide?.image);
  if (slideImg) return slideImg;
  if (overrideUrl) return overrideUrl;

  if (index === 0) {
    const legacyImg = cleanCustom(legacyHeroBgImage);
    if (legacyImg) return legacyImg;
  }

  return BUNDLED_FALLBACK_SLIDES[index % BUNDLED_FALLBACK_SLIDES.length];
}

export function getNormalizedHeroSlides(
  slides?: HeroBannerSlideCMS[]
): HeroBannerSlideCMS[] {
  if (Array.isArray(slides) && slides.length > 0) {
    return slides.map((s, idx) => {
      const fallback = DEFAULT_HERO_BANNER_SLIDES[idx % DEFAULT_HERO_BANNER_SLIDES.length];
      return {
        id: s.id || `hero-slide-${idx + 1}`,
        eyebrow: s.eyebrow ?? fallback.eyebrow,
        title: s.title ?? fallback.title,
        highlight: s.highlight ?? fallback.highlight,
        suffix: s.suffix ?? fallback.suffix,
        subtitle: s.subtitle ?? fallback.subtitle,
        image: typeof s.image === 'string' ? s.image : '',
        imageAlt: s.imageAlt || fallback.imageAlt,
        primaryCta: s.primaryCta || fallback.primaryCta,
        primaryAction: s.primaryAction || fallback.primaryAction,
        secondaryCta: s.secondaryCta || fallback.secondaryCta,
        searchHint: typeof s.searchHint === 'string' ? s.searchHint : fallback.searchHint
      };
    });
  }
  return DEFAULT_HERO_BANNER_SLIDES.map(s => ({ ...s }));
}
