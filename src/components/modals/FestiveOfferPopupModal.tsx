import React, { useState, useEffect, useCallback } from 'react';
import { X, Copy, Check, ArrowRight, ZoomIn } from 'lucide-react';
import { ActiveView, AuthUser } from '../../types';
import { PlatformOfferAnnouncement, PlatformOfferDisplaySettings } from '../../types/platformOfferTypes';
import {
  fetchSharedOfferBundle,
  getCachedOfferDisplaySettings,
  computeOfferPlanPrices,
  formatOfferDateRange,
  DEFAULT_OFFER_DISPLAY_SETTINGS
} from '../marketplace/PlatformAnnouncementBanner';

interface FestiveOfferPopupModalProps {
  currentUser: AuthUser | null;
  activeView: ActiveView;
  isAuthModalOpen: boolean;
  onNavigate: (view: ActiveView) => void;
}

const HIDE_TODAY_KEY = 'th_festive_popup_hide_date_v4';
const HIDE_UNTIL_KEY = 'th_festive_popup_hide_until_v5';
const DISMISSED_IDS_KEY = 'th_festive_popup_dismissed_ids_v1';
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const POSTER_CACHE_VER = 'bigplans2027';

function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function getDismissedOfferIds(): Set<string> {
  try {
    const raw = localStorage.getItem(DISMISSED_IDS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed.map((x) => String(x)) : []);
  } catch {
    return new Set();
  }
}

function isPopupDismissedForSevenDays(): boolean {
  try {
    const rawUntil = Number(localStorage.getItem(HIDE_UNTIL_KEY) || 0);
    if (Number.isFinite(rawUntil) && rawUntil > Date.now()) return true;
    return localStorage.getItem(HIDE_TODAY_KEY) === getTodayIso();
  } catch {
    return false;
  }
}

function persistOfferDismissal(offerId?: string | null) {
  try {
    localStorage.setItem(HIDE_UNTIL_KEY, String(Date.now() + SEVEN_DAYS_MS));
    localStorage.setItem(HIDE_TODAY_KEY, getTodayIso());
    if (offerId) {
      const ids = getDismissedOfferIds();
      ids.add(String(offerId));
      localStorage.setItem(DISMISSED_IDS_KEY, JSON.stringify(Array.from(ids).slice(-25)));
    }
  } catch {}
}

function getPosterUrl(rawUrl?: string): string | null {
  if (!rawUrl || !rawUrl.trim()) return null;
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
        return bootOffers.filter(
          (item: any) =>
            item &&
            item.isActive &&
            item.status !== 'FINISHED' &&
            item.status !== 'PAUSED' &&
            item.placement !== 'EMAIL_ONLY'
        );
      }
    }
    return [];
  });
  const [displaySettings, setDisplaySettings] = useState<PlatformOfferDisplaySettings>(() =>
    getCachedOfferDisplaySettings() || DEFAULT_OFFER_DISPLAY_SETTINGS
  );
  const [previewOffer, setPreviewOffer] = useState<PlatformOfferAnnouncement | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [isPosterExpanded, setIsPosterExpanded] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [dontShowToday, setDontShowToday] = useState(false);

  const isTargetPage = activeView === 'HOMEPAGE';

  const loadOffers = useCallback(async (forceRefresh = false) => {
    const bundle = await fetchSharedOfferBundle(forceRefresh);
    setDisplaySettings(bundle.displaySettings);
    const active = bundle.items.filter(
      (item) =>
        item &&
        item.isActive &&
        item.status !== 'FINISHED' &&
        item.status !== 'PAUSED' &&
        item.placement !== 'EMAIL_ONLY'
    );
    setOffers(active);
    if (active.length === 0) {
      setIsOpen((prev) => (prev ? prev : false));
    }
  }, []);

  useEffect(() => {
    void loadOffers(false);
    const onUpdated = () => void loadOffers(true);
    const onManualOpen = (ev: Event) => {
      const customEv = ev as CustomEvent<{ campaign?: PlatformOfferAnnouncement }>;
      if (customEv?.detail?.campaign) {
        setPreviewOffer(customEv.detail.campaign);
      } else {
        setPreviewOffer(null);
      }
      void loadOffers(true);
      setManualOpen(true);
      setIsOpen(true);
    };
    window.addEventListener('tradeheaven_platform_offers_updated', onUpdated);
    window.addEventListener('tradeheaven_open_offer_popup', onManualOpen as EventListener);
    return () => {
      window.removeEventListener('tradeheaven_platform_offers_updated', onUpdated);
      window.removeEventListener('tradeheaven_open_offer_popup', onManualOpen as EventListener);
    };
  }, [loadOffers]);

  const activeAutoOffer = offers.find(
    (o) =>
      o &&
      o.isActive &&
      o.status !== 'FINISHED' &&
      o.status !== 'PAUSED' &&
      o.showPopupModal !== false
  );

  // Auto-open on the main Homepage and Subscription pages only when enabled in Admin Controls.
  useEffect(() => {
    if (manualOpen) return;
    const isSearchOrRfqUrl =
      typeof window !== 'undefined' &&
      (/\/rfq|\/search/i.test(window.location.pathname) ||
        /[?&](q|search|keyword)=/i.test(window.location.search));
    if (
      !isTargetPage ||
      isSearchOrRfqUrl ||
      isAuthModalOpen ||
      !displaySettings.popupModalEnabled ||
      !activeAutoOffer
    ) {
      setIsOpen(false);
      setIsPosterExpanded(false);
      return;
    }

    let hiddenOrDismissed = false;
    try {
      const hidden7Days = isPopupDismissedForSevenDays();
      const dismissedIds = getDismissedOfferIds();
      hiddenOrDismissed = hidden7Days || (activeAutoOffer?.id ? dismissedIds.has(String(activeAutoOffer.id)) : false);
    } catch {}
    if (hiddenOrDismissed) return;

    const timer = setTimeout(() => {
      setIsOpen(true);
    }, 18000);
    return () => clearTimeout(timer);
  }, [isTargetPage, isAuthModalOpen, displaySettings.popupModalEnabled, activeAutoOffer, manualOpen]);

  const current = previewOffer || offers[0] || null;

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
    persistOfferDismissal(current?.id || activeAutoOffer?.id);
    setIsPosterExpanded(false);
    setPreviewOffer(null);
    setManualOpen(false);
    setIsOpen(false);
  };

  if (!isOpen || !current) return null;
  if (!manualOpen) {
    if (!isTargetPage || !displaySettings.popupModalEnabled || current.showPopupModal === false) {
      return null;
    }
  }

  const prices = computeOfferPlanPrices(current.discountPercent, current.eligiblePlans || 'BIG_PLANS_ONLY');
  const discountPct = prices.discountPct;
  const badgeLabel = (current.badgeLabel || current.type || 'OFFER').toUpperCase();
  const posterSrc = getPosterUrl(current.bannerImageUrl);
  const dateRangeText = formatOfferDateRange(current.startsAt, current.expiresAt);
  const headlineText =
    discountPct > 0
      ? `Flat ${discountPct}% OFF ${prices.includesBasic ? 'Paid Plans' : 'Big Plans'}`
      : current.title;
  const subtitleText =
    current.emailIntro ||
    current.message.split('\n')[0] ||
    'Unlock limited-time savings automatically on eligible Trade Heaven membership plans below.';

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
    persistOfferDismissal(current.id || activeAutoOffer?.id);
    setIsPosterExpanded(false);
    setPreviewOffer(null);
    setManualOpen(false);
    setIsOpen(false);

    if (current.ctaView === 'CUSTOM_URL' && current.ctaUrl) {
      window.location.href = current.ctaUrl;
      return;
    }
    const targetView = (current.ctaView as ActiveView) || 'PREMIUM_MEMBERSHIP';
    onNavigate(targetView);
    if (targetView === 'PREMIUM_MEMBERSHIP' || targetView === 'PREMIUM_SERVICES') {
      setTimeout(() => {
        const grid = document.getElementById('subscription-plans-grid');
        if (grid) {
          grid.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 180);
    }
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
          className={`relative w-full max-w-[372px] ${
            posterSrc ? 'sm:max-w-[740px]' : 'sm:max-w-[520px]'
          } rounded-2xl sm:rounded-3xl bg-[#071f1b] border border-[#d4af37]/65 shadow-2xl overflow-hidden flex flex-col sm:flex-row`}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="pointer-events-none absolute -top-20 -right-16 h-48 w-48 rounded-full bg-[#d4af37]/15 blur-3xl" />

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close offer pop-up"
            className="absolute top-2.5 right-2.5 z-30 w-8 h-8 rounded-full bg-black/55 hover:bg-black/80 text-white border border-white/25 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          {/* Desktop Left Column: Exact 9:16 Full Poster when bannerImageUrl exists */}
          {posterSrc && (
            <button
              type="button"
              onClick={() => setIsPosterExpanded(true)}
              aria-label="View full offer poster"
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
          )}

          {/* Right Column (Desktop) / Full Sleek Card (Mobile) */}
          <div className="relative z-10 flex-1 p-4 sm:p-6 lg:p-7 flex flex-col justify-between gap-3.5 text-white">
            <div className="space-y-3 sm:space-y-3.5">
              {/* Mobile Compact Hero Row */}
              <div className="flex sm:hidden items-center gap-3 pr-7">
                {posterSrc && (
                  <button
                    type="button"
                    onClick={() => setIsPosterExpanded(true)}
                    aria-label="View full offer poster"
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
                )}

                <div className="min-w-0 flex-1 space-y-2">
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#d4af37] text-[#071f1b] text-[9px] font-black uppercase tracking-wider">
                    {badgeLabel}
                  </span>
                  <h2
                    id="festive-offer-popup-title"
                    className="text-[20px] font-black tracking-tight text-white leading-[1.15]"
                  >
                    {headlineText}
                  </h2>
                  <p className="text-[11px] font-medium text-emerald-200/85 leading-snug">
                    {dateRangeText}
                    {posterSrc ? ' • Tap poster to view full size' : ''}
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
                    {dateRangeText} • {prices.includesBasic ? 'All Paid Plans' : 'Big Plans Only'}
                  </span>
                </div>

                <div>
                  <h2 className="text-2xl sm:text-[26px] font-black tracking-tight text-white leading-tight">
                    {headlineText}
                  </h2>
                  <p className="mt-1.5 text-xs sm:text-[13px] text-emerald-100/85 leading-relaxed line-clamp-3">
                    {subtitleText}
                  </p>
                </div>
              </div>

              {/* Eligible Plan Savings Table */}
              {discountPct > 0 ? (
                <div className="rounded-xl bg-white/[0.06] border border-white/10 px-3.5 py-2.5 sm:p-4 space-y-2 text-[12px] sm:text-[13px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-white">Establishment / Premium</span>
                    <span className="font-mono whitespace-nowrap">
                      <span className="text-white/40 line-through mr-1.5 text-[11px]">${prices.estBase.toLocaleString()}</span>
                      <strong className="text-[#f3d27a]">${prices.estFinal.toLocaleString()}/yr</strong>
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-2">
                    <span className="font-semibold text-white">VIP Business Plan</span>
                    <span className="font-mono whitespace-nowrap">
                      <span className="text-white/40 line-through mr-1.5 text-[11px]">${prices.vipBase.toLocaleString()}</span>
                      <strong className="text-[#f3d27a]">${prices.vipFinal.toLocaleString()}/yr</strong>
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-2">
                    <span className="font-semibold text-white">Advance Buyer Plan</span>
                    <span className="font-mono whitespace-nowrap">
                      <span className="text-white/40 line-through mr-1.5 text-[11px]">${prices.advBase.toLocaleString()}</span>
                      <strong className="text-[#f3d27a]">${prices.advFinal.toLocaleString()}/yr</strong>
                    </span>
                  </div>
                  {prices.includesBasic ? (
                    <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-2">
                      <span className="font-semibold text-white">Basic Business Plan</span>
                      <span className="font-mono whitespace-nowrap">
                        <span className="text-white/40 line-through mr-1.5 text-[11px]">${prices.basicBase.toLocaleString()}</span>
                        <strong className="text-[#f3d27a]">${prices.basicFinal.toLocaleString()}/yr</strong>
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-2 text-[11px] text-white/55">
                      <span>Basic Business ($1,100/yr)</span>
                      <span className="italic">Excluded from offer</span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-xl bg-white/[0.06] border border-white/10 p-3.5 text-xs text-emerald-50 leading-relaxed whitespace-pre-line max-h-40 overflow-y-auto">
                  {current.message}
                </div>
              )}

              {/* Desktop Promo Code Ticket */}
              {current.promoCode && (
                <div className="hidden sm:flex items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-white/[0.08] border border-dashed border-[#d4af37]/75">
                  <div className="min-w-0">
                    <div className="text-[10px] uppercase tracking-widest text-emerald-200/80 font-bold">
                      Promo Code (Auto-Applied at Checkout)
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

            <div className="space-y-2.5 pt-0.5">
              <button
                type="button"
                onClick={handleClaim}
                className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-[#d4af37] to-[#f1d275] hover:from-[#e4c254] hover:to-[#f8e094] text-[#071f1b] text-xs sm:text-sm font-black tracking-wide flex items-center justify-center gap-2 shadow-lg cursor-pointer transition-all active:scale-[0.99]"
              >
                <span>
                  {current.ctaLabel ||
                    (discountPct > 0 ? `Claim ${discountPct}% OFF Plans` : 'Explore Offer')}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>

              {!previewOffer && (
                <label className="flex items-center justify-center gap-2 text-[11px] text-emerald-100/75 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={dontShowToday}
                    onChange={(e) => setDontShowToday(e.target.checked)}
                    className="w-3.5 h-3.5 rounded accent-[#d4af37] cursor-pointer"
                  />
                  <span>Don&apos;t show again today</span>
                </label>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Full-Screen Zoomed Poster Lightbox */}
      {isPosterExpanded && posterSrc && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={current.title}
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
