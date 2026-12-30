import React, { useState, useEffect, useCallback } from 'react';
import { Copy, Check, ArrowRight, X } from 'lucide-react';
import { ActiveView } from '../../types';
import {
  PlatformOfferAnnouncement,
  PlatformCampaignTheme,
  PlatformOfferDisplaySettings,
  PlatformOfferEligiblePlans
} from '../../types/platformOfferTypes';
import { optimizeImageUrl } from '../../services/productImageManagerService';

interface PlatformAnnouncementBannerProps {
  onNavigate?: (view: ActiveView) => void;
  variant?: 'top-ribbon' | 'hero-banner';
  onSubscriptionPage?: boolean;
  promoApplied?: boolean;
  onTogglePromo?: () => void;
}

export const DEFAULT_OFFER_DISPLAY_SETTINGS: PlatformOfferDisplaySettings = {
  headerBannerEnabled: true,
  popupModalEnabled: true,
  chatEmojiEnabled: true,
  subscriptionBannerEnabled: true
};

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
let cachedDisplaySettings: PlatformOfferDisplaySettings =
  typeof window !== 'undefined' && (window as any).__TH_BOOT__?.platformOfferDisplaySettings
    ? {
        ...DEFAULT_OFFER_DISPLAY_SETTINGS,
        ...(window as any).__TH_BOOT__.platformOfferDisplaySettings
      }
    : { ...DEFAULT_OFFER_DISPLAY_SETTINGS };
let inFlightBundlePromise: Promise<{
  items: PlatformOfferAnnouncement[];
  displaySettings: PlatformOfferDisplaySettings;
}> | null = null;

export function getCachedOfferDisplaySettings(): PlatformOfferDisplaySettings {
  return cachedDisplaySettings;
}

export function formatOfferDateRange(startsAt?: string, expiresAt?: string): string {
  const fmt = (raw?: string) => {
    if (!raw) return '';
    const d = new Date(raw.length === 10 ? `${raw}T12:00:00Z` : raw);
    if (Number.isNaN(d.getTime())) return raw;
    return d.toLocaleDateString('en-US', { day: 'numeric', month: 'short' });
  };
  const s = fmt(startsAt);
  const e = fmt(expiresAt);
  if (s && e) return `${s} – ${e}`;
  if (e) return `Ends ${e}`;
  if (s) return `Starts ${s}`;
  return 'Limited Time Offer';
}

export function computeOfferPlanPrices(
  discountPercent?: number,
  eligiblePlans: PlatformOfferEligiblePlans = 'BIG_PLANS_ONLY'
) {
  const discountPct = Math.max(0, Math.min(95, Number(discountPercent || 0)));
  const factor = discountPct > 0 ? 1 - discountPct / 100 : 1;
  const estBase = 2100;
  const vipBase = 6100;
  const advBase = 6100;
  const basicBase = 1100;
  const includesBasic = eligiblePlans === 'ALL_PAID_PLANS';
  return {
    discountPct,
    eligiblePlans,
    includesBasic,
    estBase,
    estFinal: Math.round(estBase * factor),
    vipBase,
    vipFinal: Math.round(vipBase * factor),
    advBase,
    advFinal: Math.round(advBase * factor),
    basicBase,
    basicFinal: includesBasic ? Math.round(basicBase * factor) : basicBase
  };
}

export function isOfferEligibleBigPlan(
  plan: {
    id?: string;
    slug?: string;
    name?: string;
    annualPriceUsd?: number;
  },
  offer?: { eligiblePlans?: PlatformOfferEligiblePlans } | null
): boolean {
  const haystack = `${plan.id || ''} ${plan.slug || ''} ${plan.name || ''}`.toLowerCase();
  if (haystack.includes('free')) {
    return false;
  }
  if (offer?.eligiblePlans === 'ALL_PAID_PLANS') {
    return (plan.annualPriceUsd ?? 0) > 0 || !haystack.includes('free');
  }
  if (haystack.includes('basic') || haystack.includes('starter')) {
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

export async function fetchSharedOfferBundle(forceRefresh = false): Promise<{
  items: PlatformOfferAnnouncement[];
  displaySettings: PlatformOfferDisplaySettings;
}> {
  if (!forceRefresh && cachedBootOffersLoaded) {
    return { items: cachedPlatformOffers, displaySettings: cachedDisplaySettings };
  }
  if (inFlightBundlePromise) {
    return inFlightBundlePromise;
  }
  inFlightBundlePromise = (async () => {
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
        if (data?.displaySettings && typeof data.displaySettings === 'object') {
          cachedDisplaySettings = {
            ...DEFAULT_OFFER_DISPLAY_SETTINGS,
            ...data.displaySettings
          };
        }
      }
    } catch {
      // ignore transient network errors
    } finally {
      inFlightBundlePromise = null;
    }
    return { items: cachedPlatformOffers, displaySettings: cachedDisplaySettings };
  })();
  return inFlightBundlePromise;
}

export async function fetchSharedActiveCampaigns(forceRefresh = false): Promise<PlatformOfferAnnouncement[]> {
  const bundle = await fetchSharedOfferBundle(forceRefresh);
  return bundle.items;
}

export const PlatformAnnouncementBanner: React.FC<PlatformAnnouncementBannerProps> = ({
  onNavigate,
  variant = 'hero-banner',
  onSubscriptionPage = false,
  promoApplied = false,
  onTogglePromo
}) => {
  const [items, setItems] = useState<PlatformOfferAnnouncement[]>(() => cachedPlatformOffers);
  const [displaySettings, setDisplaySettings] = useState<PlatformOfferDisplaySettings>(() => cachedDisplaySettings);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [dismissedIds, setDismissedIds] = useState<string[]>(() => {
    try {
      const localRaw = localStorage.getItem('th_dismissed_offers');
      const sessionRaw = sessionStorage.getItem('th_dismissed_offers');
      const localParsed = localRaw ? JSON.parse(localRaw) : [];
      const sessionParsed = sessionRaw ? JSON.parse(sessionRaw) : [];
      const merged = [
        ...(Array.isArray(localParsed) ? localParsed : []),
        ...(Array.isArray(sessionParsed) ? sessionParsed : [])
      ].map((x) => String(x));
      return Array.from(new Set(merged));
    } catch {
      return [];
    }
  });

  const loadOffers = useCallback(async (forceRefresh = false) => {
    const bundle = await fetchSharedOfferBundle(forceRefresh);
    setItems(bundle.items);
    setDisplaySettings(bundle.displaySettings);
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
    if (offer.ctaView === 'CUSTOM_URL' && offer.ctaUrl) {
      window.location.href = offer.ctaUrl;
      return;
    }
    if (onSubscriptionPage && (!offer.ctaView || offer.ctaView === 'PREMIUM_MEMBERSHIP')) {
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
    const next = Array.from(new Set([...dismissedIds, id]));
    setDismissedIds(next);
    try {
      localStorage.setItem('th_dismissed_offers', JSON.stringify(next));
      sessionStorage.setItem('th_dismissed_offers', JSON.stringify(next));
    } catch {}
  };

  if (variant === 'top-ribbon' && !displaySettings.headerBannerEnabled) return null;
  if (variant === 'hero-banner' && !displaySettings.subscriptionBannerEnabled) return null;

  const matchingItems = items.filter((item) => {
    if (!item.isActive || item.status === 'FINISHED' || item.status === 'PAUSED') return false;
    if (dismissedIds.includes(item.id)) return false;
    if (item.placement === 'EMAIL_ONLY') return false;
    if (variant === 'top-ribbon') {
      return (
        item.showHeaderBanner !== false &&
        (item.placement === 'TOP_RIBBON' || item.placement === 'BOTH')
      );
    }
    return (
      item.showSubscriptionBanner !== false &&
      (item.placement === 'HERO_BANNER' || item.placement === 'BOTH')
    );
  });

  if (matchingItems.length === 0) return null;

  const current = matchingItems[0];
  const prices = computeOfferPlanPrices(current.discountPercent, current.eligiblePlans || 'BIG_PLANS_ONLY');
  const hasPromo = Boolean(current.promoCode && prices.discountPct > 0);
  const badgeText = (current.badgeLabel || current.type || 'OFFER').toUpperCase();
  const dateRangeText = formatOfferDateRange(current.startsAt, current.expiresAt);
  const scopeLabel = prices.includesBasic ? 'All Paid Plans' : 'Big Plans Only (Basic Plan Excluded)';
  const displayHeadline =
    prices.discountPct > 0
      ? `Flat ${prices.discountPct}% OFF ${prices.includesBasic ? 'Paid Plans' : 'Big Plans'}`
      : current.title;
  const displaySub =
    prices.discountPct > 0
      ? prices.includesBasic
        ? `Basic ($${prices.basicFinal.toLocaleString()}/yr), Establishment ($${prices.estFinal.toLocaleString()}/yr), VIP ($${prices.vipFinal.toLocaleString()}/yr) & Advance Buyer ($${prices.advFinal.toLocaleString()}/yr)`
        : `Establishment ($${prices.estFinal.toLocaleString()}/yr), VIP Business ($${prices.vipFinal.toLocaleString()}/yr) & Advance Buyer ($${prices.advFinal.toLocaleString()}/yr) • Excludes Basic Plan`
      : current.message.split('\n')[0] || current.title;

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
              <span>{current.ctaLabel || (prices.discountPct > 0 ? `Claim ${prices.discountPct}% OFF` : 'Explore Offer')}</span>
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

  return (
    <section
      id="platform-offers-banner-section"
      aria-label={current.title}
      className="relative w-full overflow-hidden rounded-2xl bg-[#071f1b] border border-[#d4af37]/45 shadow-lg"
    >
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
                {dateRangeText} • {scopeLabel}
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
          {current.promoCode && (onSubscriptionPage && onTogglePromo ? (
            <button
              type="button"
              onClick={onTogglePromo}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                promoApplied
                  ? 'bg-emerald-600 text-white border border-emerald-400/50'
                  : 'bg-[#d4af37] text-[#071f1b] hover:bg-[#e7c762] border border-[#d4af37]'
              }`}
            >
              <span className="font-mono font-black tracking-wider">{current.promoCode}</span>
              <span>
                {promoApplied
                  ? `Applied (-${prices.discountPct}%)`
                  : `Apply Promo Code`}
              </span>
            </button>
          ) : (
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
          ))}

          <button
            type="button"
            onClick={() => handleClaim(current)}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#d4af37] to-[#f1d275] hover:from-[#e4c254] hover:to-[#f8e094] text-[#071f1b] text-xs font-black tracking-wide shadow-md transition-all cursor-pointer whitespace-nowrap"
          >
            <span>{current.ctaLabel || (prices.discountPct > 0 ? `Claim ${prices.discountPct}% OFF` : 'Explore Offer')}</span>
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
                  {prices.includesBasic ? 'All Paid Plans' : 'Big Plans Only'}
                </span>
              </div>
              <h2 className="text-[15px] font-black text-white leading-tight">
                {displayHeadline}
              </h2>
              <p className="text-[11px] text-emerald-100/80 leading-snug">
                {prices.includesBasic
                  ? 'Basic, Establishment, VIP & Advance Buyer plans'
                  : 'Establishment, VIP & Advance Buyer • Excludes Basic Plan'}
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
            onSubscriptionPage && onTogglePromo ? (
              <button
                type="button"
                onClick={onTogglePromo}
                className={`inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                  promoApplied
                    ? 'bg-emerald-600 text-white border border-emerald-400/50'
                    : 'bg-[#d4af37] text-[#071f1b] hover:bg-[#e7c762] border border-[#d4af37]'
                }`}
              >
                <span className="font-mono font-black">{current.promoCode}</span>
                <span>{promoApplied ? `Applied (-${prices.discountPct}%)` : 'Apply'}</span>
              </button>
            ) : (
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
            )
          ) : (
            <span />
          )}

          <button
            type="button"
            onClick={() => handleClaim(current)}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#d4af37] to-[#f1d275] text-[#071f1b] text-xs font-black shadow-sm cursor-pointer whitespace-nowrap"
          >
            <span>{current.ctaLabel || (prices.discountPct > 0 ? `Claim ${prices.discountPct}% OFF` : 'Explore Offer')}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </section>
  );
};
