import React, { useState, useEffect, useCallback } from 'react';
import {
  Copy,
  Check,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Play,
  X
} from 'lucide-react';
import { ActiveView } from '../../types';
import { PlatformOfferAnnouncement, PlatformCampaignTheme } from '../../types/platformOfferTypes';
import { optimizeImageUrl } from '../../services/productImageManagerService';

interface PlatformAnnouncementBannerProps {
  onNavigate?: (view: ActiveView) => void;
  variant?: 'top-ribbon' | 'hero-banner';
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
  variant = 'hero-banner'
}) => {
  const [items, setItems] = useState<PlatformOfferAnnouncement[]>(() => cachedPlatformOffers);
  const [activeIndex, setActiveIndex] = useState(0);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(() => {
    try {
      const saved = sessionStorage.getItem('th_dismissed_announcements');
      return saved ? new Set(JSON.parse(saved)) : new Set();
    } catch {
      return new Set();
    }
  });

  const loadActiveCampaigns = useCallback(async (forceRefresh = false) => {
    const nextItems = await fetchSharedActiveCampaigns(forceRefresh);
    setItems(nextItems);
  }, []);

  useEffect(() => {
    if (!cachedBootOffersLoaded) {
      void loadActiveCampaigns(false);
    }
    const handler = () => {
      cachedBootOffersLoaded = false;
      void loadActiveCampaigns(true);
    };
    window.addEventListener('tradeheaven_platform_offers_updated', handler);
    return () => {
      window.removeEventListener('tradeheaven_platform_offers_updated', handler);
    };
  }, [loadActiveCampaigns]);

  const matchingItems = items.filter((item) => {
    if (variant === 'top-ribbon') {
      return (item.placement === 'TOP_RIBBON' || item.placement === 'BOTH') && !dismissedIds.has(item.id);
    }
    return item.placement === 'HERO_BANNER' || item.placement === 'BOTH';
  });

  useEffect(() => {
    if (activeIndex >= matchingItems.length && matchingItems.length > 0) {
      setActiveIndex(0);
    }
  }, [activeIndex, matchingItems.length]);

  if (matchingItems.length === 0) {
    return null;
  }

  const current = matchingItems[activeIndex] || matchingItems[0];
  const ribbonTheme = RIBBON_THEMES[current.themePreset] || RIBBON_THEMES.EMERALD_TRUST;

  const openFestivePopup = (index = activeIndex) => {
    window.dispatchEvent(
      new CustomEvent('tradeheaven_open_festive_popup', { detail: { index } })
    );
  };

  const handleCopyPromo = (item: PlatformOfferAnnouncement, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!item.promoCode) return;
    try {
      navigator.clipboard.writeText(item.promoCode);
      sessionStorage.setItem('th_active_promo_code', item.promoCode);
      sessionStorage.removeItem('th_promo_opted_out');
    } catch {
      // ignore clipboard restriction
    }
    setCopiedId(item.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleActionClick = (item: PlatformOfferAnnouncement) => {
    if (item.promoCode) {
      try {
        sessionStorage.setItem('th_active_promo_code', item.promoCode);
        sessionStorage.removeItem('th_promo_opted_out');
      } catch {
        // ignore
      }
    }
    if (item.ctaView === 'CUSTOM_URL' && item.ctaUrl) {
      window.location.href = item.ctaUrl;
      return;
    }
    if (onNavigate && item.ctaView) {
      onNavigate(item.ctaView as ActiveView);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleDismissRibbon = (id: string) => {
    const next = new Set(dismissedIds);
    next.add(id);
    setDismissedIds(next);
    try {
      sessionStorage.setItem('th_dismissed_announcements', JSON.stringify(Array.from(next)));
    } catch {
      // ignore
    }
  };

  // Sub-page slim top ribbon (used when NOT on homepage)
  if (variant === 'top-ribbon') {
    return (
      <div
        id="platform-announcement-top-ribbon"
        className={`w-full ${ribbonTheme.bg} relative z-40 overflow-hidden`}
      >
        <div className="max-w-[1600px] mx-auto px-3 sm:px-6 py-1.5 sm:py-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-3 text-xs">
          <div className="flex items-center justify-between gap-2 min-w-0 w-full sm:w-auto sm:flex-1">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider shrink-0 whitespace-nowrap ${ribbonTheme.badge}`}
              >
                {current.badgeLabel || current.type}
              </span>
              <span className="min-w-0 truncate font-semibold text-white/95 flex-1">
                {current.title}
              </span>
            </div>

            <div className="flex sm:hidden items-center gap-1 shrink-0">
              {matchingItems.length > 1 && (
                <button
                  type="button"
                  onClick={() => setActiveIndex((prev) => (prev + 1) % matchingItems.length)}
                  className="px-1.5 py-0.5 rounded border border-white/25 text-[10px] font-mono font-bold text-white/90"
                  aria-label="Next offer"
                >
                  {activeIndex + 1}/{matchingItems.length} ›
                </button>
              )}
              <button
                type="button"
                onClick={() => handleDismissRibbon(current.id)}
                className="p-1 text-white/75 hover:text-white cursor-pointer"
                aria-label="Dismiss announcement"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-2 w-full sm:w-auto shrink-0">
            {matchingItems.length > 1 && (
              <div className="hidden sm:flex items-center gap-0.5 border border-white/20 rounded px-1 py-0.5">
                <button
                  type="button"
                  onClick={() => setActiveIndex((prev) => (prev - 1 + matchingItems.length) % matchingItems.length)}
                  className="p-0.5 text-white/75 hover:text-white cursor-pointer"
                  aria-label="Previous offer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <span className="text-[10px] font-mono tabular-nums px-1">
                  {activeIndex + 1}/{matchingItems.length}
                </span>
                <button
                  type="button"
                  onClick={() => setActiveIndex((prev) => (prev + 1) % matchingItems.length)}
                  className="p-0.5 text-white/75 hover:text-white cursor-pointer"
                  aria-label="Next offer"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => openFestivePopup(activeIndex)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 border border-white/20 text-[11px] font-bold text-white cursor-pointer whitespace-nowrap shrink-0"
              >
                <Play className="w-3 h-3 fill-current" />
                <span>Reel</span>
              </button>

              {current.promoCode && (
                <button
                  type="button"
                  onClick={(e) => handleCopyPromo(current, e)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 border border-white/20 font-mono text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  title="Copy Promo Code"
                >
                  <span>{current.promoCode}</span>
                  {copiedId === current.id ? (
                    <Check className="w-3 h-3 text-emerald-300" />
                  ) : (
                    <Copy className="w-3 h-3 text-white/75" />
                  )}
                </button>
              )}

              {current.ctaLabel && (
                <button
                  type="button"
                  onClick={() => handleActionClick(current)}
                  className={`inline-flex items-center gap-1 px-3 py-1 rounded text-[11px] font-extrabold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${ribbonTheme.cta}`}
                >
                  <span>{current.ctaLabel}</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => handleDismissRibbon(current.id)}
              className="hidden sm:inline-flex p-1 text-white/70 hover:text-white cursor-pointer"
              aria-label="Dismiss announcement"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Homepage Top Hero Banner: Sleek, compact horizontal strip above the Hero on BOTH mobile & desktop
  const displayHeadline = current.discountPercent
    ? `Flat ${current.discountPercent}% OFF Every Plan`
    : current.title;

  const shortTag = (it: PlatformOfferAnnouncement) =>
    it.id.includes('new-year')
      ? 'New Year'
      : it.id.includes('christmas')
      ? 'Christmas'
      : it.badgeLabel || it.title.split(' ')[0];

  return (
    <section
      id="platform-offers-banner-section"
      aria-label="Trade Heaven Seasonal Offer"
      className="relative w-full rounded-2xl overflow-hidden bg-[#071f1b] border border-[#d4af37]/40 shadow-md text-white mb-3 sm:mb-4"
    >
      {/* Subtle radial glow */}
      <div
        className="pointer-events-none absolute -top-20 -right-16 w-64 h-64 rounded-full opacity-25 blur-3xl"
        style={{ background: 'radial-gradient(circle, #d4af37 0%, transparent 70%)' }}
      />
      <div
        className="pointer-events-none absolute -bottom-20 -left-16 w-64 h-64 rounded-full opacity-20 blur-3xl"
        style={{ background: 'radial-gradient(circle, #10b981 0%, transparent 70%)' }}
      />

      {/* DESKTOP & TABLET: Ultra-clean single horizontal row (~128px tall) */}
      <div className="hidden lg:flex relative z-10 items-center justify-between gap-6 px-5 py-3">
        {/* Left: Compact dual live 9:16 mini-reels */}
        <div className="flex items-center gap-2.5 shrink-0">
          {matchingItems.slice(0, 2).map((item, idx) => {
            const isSel = idx === activeIndex;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveIndex(idx);
                  openFestivePopup(idx);
                }}
                title={`Watch ${shortTag(item)} Reel`}
                className={`group relative w-[58px] h-[102px] rounded-xl overflow-hidden bg-black border-2 transition-all cursor-pointer shrink-0 ${
                  isSel ? 'border-[#d4af37] shadow-md scale-[1.03]' : 'border-white/20 opacity-80 hover:opacity-100'
                }`}
              >
                {item.bannerVideoUrl ? (
                  <video
                    src={item.bannerVideoUrl}
                    poster={item.bannerImageUrl}
                    autoPlay
                    muted
                    loop
                    playsInline
                    preload="metadata"
                    className="w-full h-full object-cover block"
                  />
                ) : item.bannerImageUrl ? (
                  <img
                    src={optimizeImageUrl(item.bannerImageUrl, { width: 160, quality: 78 })}
                    alt={item.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover block"
                  />
                ) : null}
              </button>
            );
          })}
        </div>

        {/* Center: Switcher + Headline + Brief 1-line subtitle */}
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex items-center gap-3">
            <span className="text-[11px] font-black uppercase tracking-[0.16em] text-[#e7c762] whitespace-nowrap">
              {current.badgeLabel || 'SEASONAL OFFER'}
              {current.expiresAt ? ` · Ends ${current.expiresAt}` : ''}
            </span>

            {matchingItems.length > 1 && (
              <div className="inline-flex items-center p-0.5 rounded-lg bg-white/10 border border-white/15 shrink-0">
                {matchingItems.map((it, idx) => (
                  <button
                    key={it.id}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      idx === activeIndex
                        ? 'bg-[#d4af37] text-[#071f1b]'
                        : 'text-white/75 hover:text-white'
                    }`}
                  >
                    {shortTag(it)}
                  </button>
                ))}
              </div>
            )}
          </div>

          <h2 className="text-2xl font-black tracking-tight text-white leading-tight truncate">
            {displayHeadline}
          </h2>
          <p className="text-xs text-emerald-100/80 truncate max-w-2xl">
            All Buyer &amp; Supplier plans discounted · Includes unlimited Live Global Buyer &amp; Supplier Radar.
          </p>
        </div>

        {/* Right: Code + Watch Reel + Claim CTA */}
        <div className="flex items-center gap-2.5 shrink-0">
          {current.promoCode && (
            <button
              type="button"
              onClick={(e) => handleCopyPromo(current, e)}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/25 font-mono text-xs font-bold tracking-wider cursor-pointer whitespace-nowrap"
              title="Copy Promo Code"
            >
              <span>{current.promoCode}</span>
              {copiedId === current.id ? (
                <Check className="w-3.5 h-3.5 text-emerald-300" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-white/75" />
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => openFestivePopup(activeIndex)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>Watch Reel</span>
          </button>

          <button
            type="button"
            onClick={() => handleActionClick(current)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#d4af37] hover:bg-[#e7c762] text-[#071f1b] text-xs font-black cursor-pointer shadow-md whitespace-nowrap"
          >
            <span>{current.ctaLabel || 'Claim 10% OFF'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* MOBILE & SMALL TABLET: Compact horizontal card (~195px tall) keeping Hero right below */}
      <div className="lg:hidden relative z-10 p-3.5 space-y-2.5">
        <div className="flex items-start gap-3">
          {/* Left: Clean mini 9:16 active reel */}
          <button
            type="button"
            onClick={() => openFestivePopup(activeIndex)}
            aria-label={`Watch ${shortTag(current)} reel`}
            className="w-[62px] h-[110px] rounded-xl overflow-hidden bg-black border-2 border-[#d4af37]/80 shadow-md shrink-0 cursor-pointer"
          >
            {current.bannerVideoUrl ? (
              <video
                key={current.bannerVideoUrl}
                src={current.bannerVideoUrl}
                poster={current.bannerImageUrl}
                autoPlay
                muted
                loop
                playsInline
                preload="metadata"
                className="w-full h-full object-cover block"
              />
            ) : current.bannerImageUrl ? (
              <img
                src={optimizeImageUrl(current.bannerImageUrl, { width: 160, quality: 78 })}
                alt={current.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover block"
              />
            ) : null}
          </button>

          {/* Right: Compact switcher + headline + promo pill */}
          <div className="min-w-0 flex-1 space-y-1.5">
            {matchingItems.length > 1 && (
              <div className="inline-flex items-center p-0.5 rounded-lg bg-white/10 border border-white/15">
                {matchingItems.map((it, idx) => (
                  <button
                    key={it.id}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      idx === activeIndex
                        ? 'bg-[#d4af37] text-[#071f1b]'
                        : 'text-white/75'
                    }`}
                  >
                    {shortTag(it)}
                  </button>
                ))}
              </div>
            )}

            <h2 className="text-[17px] font-black tracking-tight text-white leading-snug">
              {displayHeadline}
            </h2>

            <p className="text-[11px] text-emerald-100/80 leading-snug line-clamp-2">
              All plans discounted + Free Global Buyer &amp; Supplier Radar.
            </p>

            {current.promoCode && (
              <button
                type="button"
                onClick={(e) => handleCopyPromo(current, e)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/10 border border-white/20 font-mono text-[10px] font-bold tracking-wider cursor-pointer"
              >
                <span className="text-emerald-200/80 font-sans font-semibold">Code:</span>
                <span>{current.promoCode}</span>
                {copiedId === current.id ? (
                  <Check className="w-3 h-3 text-emerald-300" />
                ) : (
                  <Copy className="w-3 h-3 text-white/75" />
                )}
              </button>
            )}
          </div>
        </div>

        {/* Clean single bottom action row */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => openFestivePopup(activeIndex)}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-[11px] font-bold cursor-pointer whitespace-nowrap"
          >
            <Play className="w-3 h-3 fill-current" />
            <span>Watch</span>
          </button>

          <button
            type="button"
            onClick={() => handleActionClick(current)}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#d4af37] hover:bg-[#e7c762] text-[#071f1b] text-xs font-black cursor-pointer shadow-sm whitespace-nowrap"
          >
            <span>{current.ctaLabel || 'Claim 10% OFF'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </section>
  );
};
