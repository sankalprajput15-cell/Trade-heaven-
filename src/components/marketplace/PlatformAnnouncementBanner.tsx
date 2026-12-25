import React, { useState, useEffect, useCallback } from 'react';
import { Copy, Check, ArrowRight, X } from 'lucide-react';
import { ActiveView } from '../../types';
import { PlatformOfferAnnouncement, PlatformCampaignTheme } from '../../types/platformOfferTypes';
import { optimizeImageUrl } from '../../services/productImageManagerService';

interface PlatformAnnouncementBannerProps {
  onNavigate?: (view: ActiveView) => void;
  variant?: 'top-ribbon' | 'hero-banner';
  onSubscriptionPage?: boolean;
}

const RIBBON_THEMES: Record<
  PlatformCampaignTheme,
  { bg: string; badge: string; cta: string }
> = {
  SLATE_DARK: {
    bg: 'bg-slate-900 text-white border-b border-slate-700',
    badge: 'bg-blue-500 text-white',
    cta: 'bg-white text-slate-900 hover:bg-slate-100'
  },
  INDIGO_ROYAL: {
    bg: 'bg-indigo-950 text-white border-b border-indigo-700',
    badge: 'bg-indigo-400 text-slate-950',
    cta: 'bg-indigo-400 text-slate-950 hover:bg-indigo-300'
  },
  EMERALD_TRUST: {
    bg: 'bg-[#071f1b] text-white border-b border-[#d4af37]/35',
    badge: 'bg-[#d4af37] text-[#071f1b]',
    cta: 'bg-[#d4af37] text-[#071f1b] hover:bg-[#e7c762]'
  },
  AMBER_GOLD: {
    bg: 'bg-slate-900 text-white border-b border-amber-500/40',
    badge: 'bg-amber-400 text-slate-950',
    cta: 'bg-amber-400 text-slate-950 hover:bg-amber-300'
  },
  CRIMSON_ALERT: {
    bg: 'bg-rose-950 text-white border-b border-rose-700',
    badge: 'bg-rose-500 text-white',
    cta: 'bg-white text-rose-950 hover:bg-rose-50'
  }
};

let cachedBootOffersLoaded =
  typeof window !== 'undefined' && Array.isArray((window as any).__TH_BOOT__?.platformOffers);
let cachedPlatformOffers: PlatformOfferAnnouncement[] = cachedBootOffersLoaded
  ? (window as any).__TH_BOOT__.platformOffers
  : [];
let inFlightOffersPromise: Promise<PlatformOfferAnnouncement[]> | null = null;

export function isOfferEligibleBigPlan(plan: {
  id?: string;
  slug?: string;
  name?: string;
  annualPriceUsd?: number;
}): boolean {
  const haystack = `${plan.id || ''} ${plan.slug || ''} ${plan.name || ''}`.toLowerCase();
  if (haystack.includes('basic') || haystack.includes('starter') || haystack.includes('free')) {
    return false;
  }
  return (
    (plan.annualPriceUsd ?? 0) > 1200 ||
    haystack.includes('establishment') ||
    haystack.includes('premium') ||
    haystack.includes('vip') ||
    haystack.includes('advance')
  );
}

export async function fetchSharedActiveCampaigns(forceRefresh = false): Promise<PlatformOfferAnnouncement[]> {
  if (!forceRefresh && cachedBootOffersLoaded) {
    return cachedPlatformOffers;
  }
  if (inFlightOffersPromise) {
    return inFlightOffersPromise;
  }
  inFlightOffersPromise = (async () => {
    try {
      const res = await fetch('/api/v1/platform-offers?activeOnly=1', {
        headers: { Accept: 'application/json' }
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data?.items)) {
          cachedPlatformOffers = data.items;
          cachedBootOffersLoaded = true;
        }
      }
    } catch {
      // ignore transient network errors
    } finally {
      inFlightOffersPromise = null;
    }
    return cachedPlatformOffers;
  })();
  return inFlightOffersPromise;
}

export const PlatformAnnouncementBanner: React.FC<PlatformAnnouncementBannerProps> = ({
  onNavigate,
  variant = 'hero-banner',
  onSubscriptionPage = false
}) => {
  const [items, setItems] = useState<PlatformOfferAnnouncement[]>(() => cachedPlatformOffers);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [dismissedIds, setDismissedIds] = useState<string[]>(() => {
    try {
      const raw = sessionStorage.getItem('th_dismissed_offers');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const loadOffers = useCallback(async (forceRefresh = false) => {
    const next = await fetchSharedActiveCampaigns(forceRefresh);
    setItems(next);
  }, []);

  useEffect(() => {
    void loadOffers(false);
    const handler = () => void loadOffers(true);
    window.addEventListener('tradeheaven_platform_offers_updated', handler);
    return () => window.removeEventListener('tradeheaven_platform_offers_updated', handler);
  }, [loadOffers]);

  const handleCopyCode = (id: string, code: string) => {
    try {
      navigator.clipboard?.writeText(code);
      sessionStorage.setItem('th_active_promo_code', code);
      sessionStorage.removeItem('th_promo_opted_out');
      window.dispatchEvent(new CustomEvent('tradeheaven_promo_applied', { detail: { promoCode: code } }));
    } catch {}
    setCopiedId(id);
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
  };

  const handleClaim = (offer: PlatformOfferAnnouncement) => {
    if (offer.promoCode) {
      try {
        sessionStorage.setItem('th_active_promo_code', offer.promoCode);
        sessionStorage.removeItem('th_promo_opted_out');
        window.dispatchEvent(new CustomEvent('tradeheaven_promo_applied', { detail: { promoCode: offer.promoCode } }));
      } catch {}
    }
    if (onSubscriptionPage) {
      const target = document.getElementById('subscription-plans-grid');
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
    }
    if (onNavigate) {
      onNavigate((offer.ctaView as ActiveView) || 'PREMIUM_MEMBERSHIP');
    }
  };

  const handleDismiss = (id: string) => {
    const next = [...dismissedIds, id];
    setDismissedIds(next);
    try {
      sessionStorage.setItem('th_dismissed_offers', JSON.stringify(next));
    } catch {}
  };

  const matchingItems = items.filter((item) => {
    if (!item.isActive || dismissedIds.includes(item.id)) return false;
    if (item.placement === 'EMAIL_ONLY') return false;
    if (variant === 'top-ribbon') {
      return item.placement === 'TOP_RIBBON' || item.placement === 'BOTH';
    }
    return item.placement === 'HERO_BANNER' || item.placement === 'BOTH';
  });

  if (matchingItems.length === 0) return null;

  // Always show a single primary active offer without offer-switcher buttons
  const current = matchingItems[0];
  const hasPromo = Boolean(current.promoCode && (current.discountPercent || 0) > 0);
  const badgeText = (current.badgeLabel || current.type || 'OFFER').toUpperCase();
  const isNewYear =
    current.id.toLowerCase().includes('new-year') ||
    current.id.toLowerCase().includes('newyear') ||
    current.title.toLowerCase().includes('new year');
  const displayHeadline = hasPromo
    ? `Flat ${current.discountPercent}% OFF Big Plans`
    : current.title;
  const displaySub = isNewYear
    ? 'Establishment ($1,890/yr), VIP Business ($5,490/yr) & Advance Buyer ($5,490/yr) • Excludes Basic Plan'
    : 'Valid on Establishment, VIP Business & Advance Buyer plans • Excludes Basic Business Plan';

  // =========================================================================
  // 1. TOP RIBBON (NO WATCH BUTTON, NO OFFER SWITCHER TABS)
  // =========================================================================
  if (variant === 'top-ribbon') {
    const theme = RIBBON_THEMES[current.themePreset] || RIBBON_THEMES.EMERALD_TRUST;
    return (
      <div
        id="platform-announcement-top-ribbon"
        className={`w-full relative z-40 transition-colors duration-300 ${theme.bg}`}
      >
        <div className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 py-2 flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
            <span
              className={`shrink-0 px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-black uppercase tracking-wider whitespace-nowrap ${theme.badge}`}
            >
              {badgeText}
            </span>
            <p className="text-[11px] sm:text-xs font-semibold truncate text-white/95">
              <strong className="font-extrabold text-[#f3d27a]">{displayHeadline}</strong>
              {hasPromo && current.promoCode && (
                <span className="hidden md:inline text-white/75"> — Code: {current.promoCode}</span>
              )}
              <span className="hidden lg:inline text-white/65"> ({displaySub})</span>
            </p>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {current.promoCode && (
              <button
                type="button"
                onClick={() => handleCopyCode(current.id, current.promoCode!)}
                className="hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white/10 hover:bg-white/20 border border-[#d4af37]/40 text-[10px] font-mono font-bold text-[#f3d27a] transition-colors cursor-pointer"
                title="Copy promo code"
              >
                <span>{current.promoCode}</span>
                {copiedId === current.id ? (
                  <Check className="w-3 h-3 text-emerald-300" />
                ) : (
                  <Copy className="w-3 h-3 text-[#f3d27a]" />
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => handleClaim(current)}
              className={`inline-flex items-center gap-1 px-2.5 sm:px-3 py-1 rounded-lg text-[10px] sm:text-xs font-black transition-all cursor-pointer whitespace-nowrap shadow-xs ${theme.cta}`}
            >
              <span>{current.ctaLabel || 'Claim 10% OFF'}</span>
              <ArrowRight className="w-3 h-3" />
            </button>

            <button
              type="button"
              onClick={() => handleDismiss(current.id)}
              className="p-1 rounded-md text-white/60 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              aria-label="Dismiss announcement"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 2. SUBSCRIPTION PAGE HERO BANNER (NO WATCH BUTTON, NO OFFER SWITCHER)
  // =========================================================================
  return (
    <section
      id="platform-offers-banner-section"
      aria-label="Trade Heaven Big-Plan New Year Offer"
      className="relative w-full overflow-hidden rounded-2xl bg-[#071f1b] border border-[#d4af37]/45 shadow-lg"
    >
      {/* Subtle Ambient Accent Glows */}
      <div className="pointer-events-none absolute -left-16 top-0 h-32 w-56 rounded-full bg-[#d4af37]/15 blur-3xl" />
      <div className="pointer-events-none absolute -right-12 -bottom-10 h-32 w-56 rounded-full bg-emerald-400/15 blur-3xl" />

      {/* Desktop Layout (lg+) */}
      <div className="relative z-10 hidden lg:flex items-center justify-between gap-6 px-6 py-4">
        <div className="flex items-center gap-4 min-w-0 flex-1">
          {current.bannerImageUrl && (
            <div className="w-12 h-16 rounded-xl overflow-hidden border border-[#d4af37]/50 shrink-0 shadow-md bg-[#041411]">
              <img
                src={optimizeImageUrl(current.bannerImageUrl)}
                alt={current.title}
                loading="eager"
                className="w-full h-full object-cover"
              />
            </div>
          )}

          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#d4af37] text-[#071f1b] text-[10px] font-black uppercase tracking-wider whitespace-nowrap">
                {badgeText}
              </span>
              <span className="text-[11px] font-semibold text-emerald-200/90">
                26 Dec – 5 Jan • Big Plans Only (Basic Plan Excluded)
              </span>
            </div>

            <div className="flex items-baseline gap-2.5 flex-wrap">
              <h2 className="text-xl font-black tracking-tight text-white">
                {displayHeadline}
              </h2>
              <span className="text-xs font-medium text-emerald-100/80">
                {displaySub}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {current.promoCode && (
            <button
              type="button"
              onClick={() => handleCopyCode(current.id, current.promoCode!)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-dashed border-[#d4af37]/70 text-xs font-mono font-bold text-[#f3d27a] transition-colors cursor-pointer"
              title="Click to copy promo code"
            >
              <span className="text-[10px] font-sans uppercase tracking-wider text-emerald-200/75">Code</span>
              <span>{current.promoCode}</span>
              {copiedId === current.id ? (
                <Check className="w-3.5 h-3.5 text-emerald-300" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-[#f3d27a]" />
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => handleClaim(current)}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#d4af37] to-[#f1d275] hover:from-[#e4c254] hover:to-[#f8e094] text-[#071f1b] text-xs font-black tracking-wide shadow-md transition-all cursor-pointer whitespace-nowrap"
          >
            <span>{current.ctaLabel || 'Claim 10% OFF'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => handleDismiss(current.id)}
            className="p-2 rounded-lg text-white/55 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Hide offer banner"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Mobile & Tablet Layout (< lg) */}
      <div className="relative z-10 lg:hidden px-3.5 py-3 space-y-2.5">
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            {current.bannerImageUrl && (
              <div className="w-11 h-14 rounded-lg overflow-hidden border border-[#d4af37]/50 shrink-0 shadow-sm bg-[#041411]">
                <img
                  src={optimizeImageUrl(current.bannerImageUrl)}
                  alt={current.title}
                  loading="eager"
                  className="w-full h-full object-cover"
                />
              </div>
            )}
            <div className="min-w-0 space-y-0.5">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#d4af37] text-[#071f1b] text-[9px] font-black uppercase tracking-wider whitespace-nowrap">
                  {badgeText}
                </span>
                <span className="text-[10px] font-semibold text-emerald-200/85">
                  Big Plans Only
                </span>
              </div>
              <h2 className="text-[15px] font-black text-white leading-tight">
                {displayHeadline}
              </h2>
              <p className="text-[11px] text-emerald-100/80 leading-snug">
                Establishment, VIP &amp; Advance Buyer • Excludes Basic Plan
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleDismiss(current.id)}
            className="p-1.5 rounded-lg text-white/55 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
            aria-label="Hide offer banner"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
          {current.promoCode ? (
            <button
              type="button"
              onClick={() => handleCopyCode(current.id, current.promoCode!)}
              className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-white/[0.08] border border-dashed border-[#d4af37]/70 text-[11px] font-mono font-bold text-[#f3d27a] cursor-pointer whitespace-nowrap"
            >
              <span>{current.promoCode}</span>
              {copiedId === current.id ? (
                <Check className="w-3.5 h-3.5 text-emerald-300" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-[#f3d27a]" />
              )}
            </button>
          ) : (
            <span />
          )}

          <button
            type="button"
            onClick={() => handleClaim(current)}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#d4af37] to-[#f1d275] text-[#071f1b] text-xs font-black shadow-sm cursor-pointer whitespace-nowrap"
          >
            <span>{current.ctaLabel || 'Claim 10% OFF'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </section>
  );
};
