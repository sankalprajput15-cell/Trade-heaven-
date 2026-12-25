import React, { useState, useEffect, useCallback } from 'react';
import { X, Copy, Check, ArrowRight, ZoomIn } from 'lucide-react';
import { ActiveView, AuthUser } from '../../types';
import { PlatformOfferAnnouncement } from '../../types/platformOfferTypes';
import { fetchSharedActiveCampaigns } from '../marketplace/PlatformAnnouncementBanner';

interface FestiveOfferPopupModalProps {
  currentUser: AuthUser | null;
  activeView: ActiveView;
  isAuthModalOpen: boolean;
  onNavigate: (view: ActiveView) => void;
}

const HIDE_TODAY_KEY = 'th_festive_popup_hide_date_v4';
const POSTER_CACHE_VER = 'bigplans2027';

function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function getPosterUrl(rawUrl?: string): string {
  if (!rawUrl) return '/assets/campaigns/tradehaven-newyear-sale-2027.jpeg?v=' + POSTER_CACHE_VER;
  const sep = rawUrl.includes('?') ? '&' : '?';
  return `${rawUrl}${sep}v=${POSTER_CACHE_VER}`;
}

export const FestiveOfferPopupModal: React.FC<FestiveOfferPopupModalProps> = ({
  activeView,
  isAuthModalOpen,
  onNavigate
}) => {
  const [offers, setOffers] = useState<PlatformOfferAnnouncement[]>(() => {
    if (typeof window !== 'undefined') {
      const bootOffers = (window as any).__TH_BOOT__?.platformOffers;
      if (Array.isArray(bootOffers)) {
        const found = bootOffers.filter((item: any) => item && item.isActive && item.placement !== 'EMAIL_ONLY');
        if (found.length > 0) return found;
      }
    }
    return [
      {
        id: 'new-year-sale-2027',
        type: 'OFFER',
        title: 'New Year Sale 2027 — 10% OFF Big Plans',
        badgeLabel: 'NEW YEAR 2027',
        message: '10% OFF Establishment, VIP Business & Advance Buyer plans with code NEWYEAR10 (Excludes Basic Plan).',
        ctaLabel: 'Claim 10% OFF Plans',
        ctaView: 'PREMIUM_MEMBERSHIP',
        promoCode: 'NEWYEAR10',
        discountPercent: 10,
        bannerImageUrl: '/assets/campaigns/tradehaven-newyear-sale-2027.jpeg',
        placement: 'BOTH',
        themePreset: 'EMERALD_TRUST',
        isActive: true,
        startsAt: '2026-12-25',
        expiresAt: '2027-01-05',
        createdAt: '2026-12-25T11:55:00.000Z',
        updatedAt: '2026-12-25T11:55:00.000Z'
      }
    ];
  });
  const [isOpen, setIsOpen] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [isPosterExpanded, setIsPosterExpanded] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [dontShowToday, setDontShowToday] = useState(false);

  const isTargetPage =
    activeView === 'HOMEPAGE' ||
    activeView === 'PREMIUM_MEMBERSHIP' ||
    activeView === 'PREMIUM_SERVICES';

  const loadOffers = useCallback(async (forceRefresh = false) => {
    const items = await fetchSharedActiveCampaigns(forceRefresh);
    const active = items.filter((item) => item.isActive && item.placement !== 'EMAIL_ONLY');
    if (active.length > 0) setOffers(active);
  }, []);

  useEffect(() => {
    void loadOffers(false);
    const onUpdated = () => void loadOffers(true);
    const onManualOpen = () => {
      void loadOffers(true);
      setManualOpen(true);
      setIsOpen(true);
    };
    window.addEventListener('tradeheaven_platform_offers_updated', onUpdated);
    window.addEventListener('tradeheaven_open_offer_popup', onManualOpen);
    return () => {
      window.removeEventListener('tradeheaven_platform_offers_updated', onUpdated);
      window.removeEventListener('tradeheaven_open_offer_popup', onManualOpen);
    };
  }, [loadOffers]);

  // Auto-open on the main Homepage and Subscription pages; stay hidden on Admin/other views.
  useEffect(() => {
    if (!isTargetPage) {
      if (!manualOpen) {
        setIsOpen(false);
        setIsPosterExpanded(false);
      }
      return;
    }
    if (isAuthModalOpen || offers.length === 0) return;

    let hiddenToday = false;
    try {
      hiddenToday = localStorage.getItem(HIDE_TODAY_KEY) === getTodayIso();
    } catch {}
    if (hiddenToday) return;

    const timer = setTimeout(() => {
      setIsOpen(true);
    }, 300);
    return () => clearTimeout(timer);
  }, [isTargetPage, isAuthModalOpen, offers.length]);

  useEffect(() => {
    if (!isOpen && !isPosterExpanded) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isPosterExpanded) {
          setIsPosterExpanded(false);
        } else {
          handleClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handleClose = () => {
    if (dontShowToday) {
      try {
        localStorage.setItem(HIDE_TODAY_KEY, getTodayIso());
      } catch {}
    }
    setIsPosterExpanded(false);
    setManualOpen(false);
    setIsOpen(false);
  };

  if (!isOpen || (!isTargetPage && !manualOpen) || offers.length === 0) return null;

  const current = offers[0];
  const discountPct = Number(current.discountPercent || 10);
  const badgeLabel = (current.badgeLabel || 'NEW YEAR 2027').toUpperCase();
  const posterSrc = getPosterUrl(current.bannerImageUrl);

  const handleCopyCode = () => {
    if (!current.promoCode) return;
    try {
      navigator.clipboard?.writeText(current.promoCode);
      sessionStorage.setItem('th_active_promo_code', current.promoCode);
      sessionStorage.removeItem('th_promo_opted_out');
      window.dispatchEvent(
        new CustomEvent('tradeheaven_promo_applied', { detail: { promoCode: current.promoCode } })
      );
    } catch {}
    setCopiedCode(current.promoCode);
    setTimeout(() => setCopiedCode(null), 2200);
  };

  const handleClaim = () => {
    if (current.promoCode) {
      try {
        sessionStorage.setItem('th_active_promo_code', current.promoCode);
        sessionStorage.removeItem('th_promo_opted_out');
        window.dispatchEvent(
          new CustomEvent('tradeheaven_promo_applied', { detail: { promoCode: current.promoCode } })
        );
      } catch {}
    }
    if (dontShowToday) {
      try {
        localStorage.setItem(HIDE_TODAY_KEY, getTodayIso());
      } catch {}
    }
    setIsPosterExpanded(false);
    setManualOpen(false);
    setIsOpen(false);
    onNavigate('PREMIUM_MEMBERSHIP');
    setTimeout(() => {
      const grid = document.getElementById('subscription-plans-grid');
      if (grid) {
        grid.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 180);
  };

  return (
    <>
      <div
        id="festive-offer-popup-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="festive-offer-popup-title"
        className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-5 bg-slate-950/80 backdrop-blur-xs animate-in fade-in duration-200"
        onClick={handleClose}
      >
        <div
          className="relative w-full max-w-[372px] sm:max-w-[740px] rounded-2xl sm:rounded-3xl bg-[#071f1b] border border-[#d4af37]/65 shadow-2xl overflow-hidden flex flex-col sm:flex-row"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Ambient Subtle Gold Glow */}
          <div className="pointer-events-none absolute -top-20 -right-16 h-48 w-48 rounded-full bg-[#d4af37]/15 blur-3xl" />

          {/* Close Button */}
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close offer pop-up"
            className="absolute top-2.5 right-2.5 z-30 w-8 h-8 rounded-full bg-black/55 hover:bg-black/80 text-white border border-white/25 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          {/* Desktop Left Column: Exact 9:16 Edge-to-Edge Full Poster (Zero Black Bars, Zero Cropping) */}
          <button
            type="button"
            onClick={() => setIsPosterExpanded(true)}
            aria-label="View full New Year poster"
            className="hidden sm:block relative w-[296px] shrink-0 aspect-[9/16] bg-[#041411] overflow-hidden group cursor-zoom-in"
          >
            <img
              src={posterSrc}
              alt={current.title}
              loading="eager"
              className="w-full h-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.02]"
            />
            <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/60 text-white/90 text-[10px] font-semibold border border-white/20 opacity-0 group-hover:opacity-100 transition-opacity">
              <ZoomIn className="w-3 h-3" />
              <span>Zoom</span>
            </span>
          </button>

          {/* Right Column (Desktop) / Full Sleek Card (Mobile) */}
          <div className="relative z-10 flex-1 p-4 sm:p-6 lg:p-7 flex flex-col justify-between gap-3.5 text-white">
            <div className="space-y-3 sm:space-y-3.5">
              {/* Mobile Compact Hero Row: Exact 9:16 Poster + Key Offer Copy (Zero Sidebars, Zero Cropping) */}
              <div className="flex sm:hidden items-center gap-3 pr-7">
                <button
                  type="button"
                  onClick={() => setIsPosterExpanded(true)}
                  aria-label="View full New Year poster"
                  className="relative w-[108px] aspect-[9/16] shrink-0 rounded-xl overflow-hidden border border-[#d4af37]/65 shadow-lg bg-[#041411] cursor-pointer active:scale-[0.98] transition-transform"
                >
                  <img
                    src={posterSrc}
                    alt={current.title}
                    loading="eager"
                    className="w-full h-full object-cover object-center"
                  />
                  <span className="absolute bottom-1 right-1 w-5 h-5 rounded-full bg-black/65 border border-white/25 flex items-center justify-center text-white">
                    <ZoomIn className="w-2.5 h-2.5" />
                  </span>
                </button>

                <div className="min-w-0 flex-1 space-y-2">
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#d4af37] text-[#071f1b] text-[9px] font-black uppercase tracking-wider">
                    {badgeLabel}
                  </span>
                  <h2
                    id="festive-offer-popup-title"
                    className="text-[20px] font-black tracking-tight text-white leading-[1.15]"
                  >
                    Flat {discountPct}% OFF Big Plans
                  </h2>
                  <p className="text-[11px] font-medium text-emerald-200/85 leading-snug">
                    26 Dec – 5 Jan • Tap poster to view full size
                  </p>
                  {current.promoCode && (
                    <div className="flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/[0.08] border border-dashed border-[#d4af37]/75">
                      <span className="text-[11px] font-mono font-black text-[#f3d27a] tracking-wide truncate">
                        {current.promoCode}
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyCode}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#d4af37]/25 border border-[#d4af37]/45 text-[#f3d27a] text-[10px] font-bold cursor-pointer shrink-0"
                      >
                        {copiedCode === current.promoCode ? (
                          <Check className="w-3 h-3 text-emerald-300" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        <span>{copiedCode === current.promoCode ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Desktop Header Copy */}
              <div className="hidden sm:block space-y-2.5 pr-7">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#d4af37] text-[#071f1b] text-[10px] font-black uppercase tracking-wider">
                    {badgeLabel}
                  </span>
                  <span className="text-xs font-semibold text-emerald-200/85">
                    26 Dec – 5 Jan • Big Plans Only
                  </span>
                </div>

                <div>
                  <h2 className="text-2xl sm:text-[26px] font-black tracking-tight text-white leading-tight">
                    Flat {discountPct}% OFF Big Plans
                  </h2>
                  <p className="mt-1.5 text-xs sm:text-[13px] text-emerald-100/85 leading-relaxed">
                    Unlock New Year 2027 savings automatically on our enterprise membership plans below.
                  </p>
                </div>
              </div>

              {/* Eligible Big-Plan Savings Table (Both Mobile & Desktop) */}
              <div className="rounded-xl bg-white/[0.06] border border-white/10 px-3.5 py-2.5 sm:p-4 space-y-2 text-[12px] sm:text-[13px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-white">Establishment / Premium</span>
                  <span className="font-mono whitespace-nowrap">
                    <span className="text-white/40 line-through mr-1.5 text-[11px]">$2,100</span>
                    <strong className="text-[#f3d27a]">$1,890/yr</strong>
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-2">
                  <span className="font-semibold text-white">VIP Business Plan</span>
                  <span className="font-mono whitespace-nowrap">
                    <span className="text-white/40 line-through mr-1.5 text-[11px]">$6,100</span>
                    <strong className="text-[#f3d27a]">$5,490/yr</strong>
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-2">
                  <span className="font-semibold text-white">Advance Buyer Plan</span>
                  <span className="font-mono whitespace-nowrap">
                    <span className="text-white/40 line-through mr-1.5 text-[11px]">$6,100</span>
                    <strong className="text-[#f3d27a]">$5,490/yr</strong>
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-2 text-[11px] text-white/55">
                  <span>Basic Business ($1,100/yr)</span>
                  <span className="italic">Excluded from offer</span>
                </div>
              </div>

              {/* Desktop Promo Code Ticket */}
              {current.promoCode && (
                <div className="hidden sm:flex items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-white/[0.08] border border-dashed border-[#d4af37]/75">
                  <div className="min-w-0">
                    <div className="text-[10px] uppercase tracking-widest text-emerald-200/80 font-bold">
                      Promo Code (Auto-Applied on Big Plans)
                    </div>
                    <div className="text-base font-mono font-black text-[#f3d27a] tracking-wider">
                      {current.promoCode}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#d4af37]/20 hover:bg-[#d4af37]/30 border border-[#d4af37]/45 text-[#f3d27a] text-xs font-bold cursor-pointer shrink-0 transition-colors"
                  >
                    {copiedCode === current.promoCode ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-300" />
                        <span className="text-emerald-200">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>

            {/* Bottom Actions — Always Completely Visible Without Scrolling */}
            <div className="space-y-2.5 pt-0.5">
              <button
                type="button"
                onClick={handleClaim}
                className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-[#d4af37] to-[#f1d275] hover:from-[#e4c254] hover:to-[#f8e094] text-[#071f1b] text-xs sm:text-sm font-black tracking-wide flex items-center justify-center gap-2 shadow-lg cursor-pointer transition-all active:scale-[0.99]"
              >
                <span>Claim {discountPct}% OFF Big Plans</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <label className="flex items-center justify-center gap-2 text-[11px] text-emerald-100/75 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={dontShowToday}
                  onChange={(e) => setDontShowToday(e.target.checked)}
                  className="w-3.5 h-3.5 rounded accent-[#d4af37] cursor-pointer"
                />
                <span>Don&apos;t show again today</span>
              </label>
            </div>
          </div>
        </div>
      </div>

      {/* Full-Screen Zoomed Poster Lightbox */}
      {isPosterExpanded && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Full New Year 2027 Offer Poster"
          className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-black/90 backdrop-blur-xs animate-in fade-in duration-150"
          onClick={() => setIsPosterExpanded(false)}
        >
          <button
            type="button"
            onClick={() => setIsPosterExpanded(false)}
            aria-label="Close full poster"
            className="absolute top-4 right-4 z-10 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white border border-white/25 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={posterSrc}
            alt={current.title}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[88vh] max-w-[92vw] w-auto h-auto rounded-2xl border border-[#d4af37]/60 shadow-2xl object-contain"
          />
        </div>
      )}
    </>
  );
};
