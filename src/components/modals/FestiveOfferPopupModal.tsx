import React, { useEffect, useState, useRef, useCallback } from 'react';
import { X, Copy, Check, ArrowRight, Volume2, VolumeX } from 'lucide-react';
import { ActiveView } from '../../types';
import { PlatformOfferAnnouncement } from '../../types/platformOfferTypes';
import { fetchSharedActiveCampaigns } from '../marketplace/PlatformAnnouncementBanner';
import { optimizeImageUrl } from '../../services/productImageManagerService';

interface FestiveOfferPopupModalProps {
  currentUser: any;
  activeView: ActiveView;
  isAuthModalOpen: boolean;
  onNavigate: (view: ActiveView) => void;
}

const SESSION_LANDING_KEY = 'th_festive_popup_landing_shown_v1';
const TODAY_HIDE_KEY = 'th_festive_popup_hide_date_v1';

function getTodayStamp(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const FestiveOfferPopupModal: React.FC<FestiveOfferPopupModalProps> = ({
  currentUser,
  activeView,
  isAuthModalOpen,
  onNavigate
}) => {
  const [offers, setOffers] = useState<PlatformOfferAnnouncement[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isMuted, setIsMuted] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [dontShowToday, setDontShowToday] = useState(false);
  const [triggerReason, setTriggerReason] = useState<'LANDING' | 'LOGIN' | 'MANUAL'>('LANDING');

  const prevUserIdRef = useRef<string | null>(
    currentUser?.id || currentUser?.email || null
  );

  const isAdminScreen =
    activeView === 'CLIENT_ADMIN' ||
    activeView === 'PRODUCT_IMAGE_ADMIN' ||
    activeView === 'MEDIA_STUDIO';

  const loadOffers = useCallback(async (force = false) => {
    const list = await fetchSharedActiveCampaigns(force);
    const visual = list.filter((i) => i.isActive && i.placement !== 'EMAIL_ONLY');
    setOffers(visual);
    return visual;
  }, []);

  useEffect(() => {
    void loadOffers(false);
    const onUpdated = () => void loadOffers(true);
    window.addEventListener('tradeheaven_platform_offers_updated', onUpdated);
    return () => window.removeEventListener('tradeheaven_platform_offers_updated', onUpdated);
  }, [loadOffers]);

  // Manual trigger from top banner / sub-page ribbon / "Watch Reel" button
  useEffect(() => {
    const handler = (e: Event) => {
      const ce = e as CustomEvent<{ index?: number }>;
      const idx = typeof ce?.detail?.index === 'number' ? ce.detail.index : 0;
      void loadOffers(false).then((list) => {
        if (list.length === 0) return;
        setActiveIndex(Math.max(0, Math.min(idx, list.length - 1)));
        setTriggerReason('MANUAL');
        setIsMuted(true);
        setIsOpen(true);
      });
    };
    window.addEventListener('tradeheaven_open_festive_popup', handler);
    return () => window.removeEventListener('tradeheaven_open_festive_popup', handler);
  }, [loadOffers]);

  // 1. Auto-trigger once per session when client lands on the public site
  useEffect(() => {
    if (isAdminScreen || isAuthModalOpen || offers.length === 0) return;
    try {
      if (localStorage.getItem(TODAY_HIDE_KEY) === getTodayStamp()) return;
      if (sessionStorage.getItem(SESSION_LANDING_KEY) === '1') return;
    } catch {
      return;
    }

    const timer = window.setTimeout(() => {
      if (isAdminScreen || isAuthModalOpen) return;
      try {
        sessionStorage.setItem(SESSION_LANDING_KEY, '1');
      } catch {}
      setTriggerReason('LANDING');
      setActiveIndex(0);
      setIsOpen(true);
    }, 1200);

    return () => window.clearTimeout(timer);
  }, [offers.length, isAdminScreen, isAuthModalOpen]);

  // 2. Auto-trigger immediately after a non-admin client logs in or registers
  useEffect(() => {
    const nextUserKey = currentUser?.id || currentUser?.email || null;
    const prevKey = prevUserIdRef.current;
    prevUserIdRef.current = nextUserKey;

    if (!prevKey && nextUserKey && currentUser?.role !== 'ADMIN' && !isAdminScreen) {
      void loadOffers(false).then((list) => {
        if (list.length === 0) return;
        try {
          if (localStorage.getItem(TODAY_HIDE_KEY) === getTodayStamp()) return;
        } catch {}
        setTriggerReason('LOGIN');
        setActiveIndex(0);
        setIsOpen(true);
      });
    }
  }, [currentUser, isAdminScreen, loadOffers]);

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!isOpen || offers.length === 0) return null;

  const current = offers[activeIndex] || offers[0];

  const handleClose = () => {
    if (dontShowToday) {
      try {
        localStorage.setItem(TODAY_HIDE_KEY, getTodayStamp());
      } catch {}
    }
    setIsOpen(false);
  };

  const handleCopy = () => {
    if (!current.promoCode) return;
    try {
      navigator.clipboard.writeText(current.promoCode);
      sessionStorage.setItem('th_active_promo_code', current.promoCode);
      sessionStorage.removeItem('th_promo_opted_out');
    } catch {}
    setCopiedId(current.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleClaim = () => {
    if (current.promoCode) {
      try {
        sessionStorage.setItem('th_active_promo_code', current.promoCode);
        sessionStorage.removeItem('th_promo_opted_out');
      } catch {}
    }
    setIsOpen(false);
    if (current.ctaView === 'CUSTOM_URL' && current.ctaUrl) {
      window.location.href = current.ctaUrl;
      return;
    }
    onNavigate((current.ctaView as ActiveView) || 'PREMIUM_MEMBERSHIP');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div
      id="festive-offer-popup-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Trade Heaven Seasonal Offer"
      className="fixed inset-0 z-[1300] bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 animate-in fade-in duration-200"
      onClick={handleClose}
    >
      <div
        className="relative w-full max-w-[740px] max-h-[92dvh] overflow-y-auto rounded-3xl bg-[#071f1b] border border-[#d4af37]/50 shadow-2xl text-white"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={handleClose}
          className="absolute top-3 right-3 z-30 w-9 h-9 rounded-full bg-black/60 hover:bg-black/85 border border-white/20 text-white flex items-center justify-center cursor-pointer transition-colors"
          aria-label="Close offer pop-up"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="grid grid-cols-1 sm:grid-cols-12 items-stretch">
          {/* Left: Clean True 9:16 Video Reel */}
          <div className="sm:col-span-5 bg-black/40 p-3 sm:p-4 flex flex-col items-center justify-center">
            <div className="w-full max-w-[168px] sm:max-w-[250px] aspect-[9/16] rounded-2xl overflow-hidden bg-black border-2 border-[#d4af37]/75 shadow-xl">
              {current.bannerVideoUrl ? (
                <video
                  key={current.bannerVideoUrl}
                  src={current.bannerVideoUrl}
                  poster={current.bannerImageUrl}
                  autoPlay
                  muted={isMuted}
                  loop
                  playsInline
                  preload="metadata"
                  className="w-full h-full object-cover block"
                />
              ) : current.bannerImageUrl ? (
                <img
                  src={optimizeImageUrl(current.bannerImageUrl, { width: 640, quality: 85 })}
                  alt={current.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover block"
                />
              ) : null}
            </div>

            {current.bannerVideoUrl && (
              <button
                type="button"
                onClick={() => setIsMuted((m) => !m)}
                className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 text-[11px] font-semibold text-white/90 cursor-pointer"
              >
                {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                <span>{isMuted ? 'Unmute Sound' : 'Mute'}</span>
              </button>
            )}
          </div>

          {/* Right: Crisp Festive Copy + Switcher + Claim */}
          <div className="sm:col-span-7 p-4 sm:p-7 flex flex-col justify-between gap-3 sm:gap-4">
            <div className="space-y-2 sm:space-y-3 pr-4 sm:pr-8">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-[0.18em] text-[#e7c762]">
                  {triggerReason === 'LOGIN' && currentUser?.name
                    ? `Welcome Back, ${String(currentUser.name).split(' ')[0]}`
                    : current.badgeLabel || 'LIMITED FESTIVE OFFER'}
                </span>
              </div>

              {offers.length > 1 && (
                <div className="inline-flex items-center p-0.5 rounded-xl bg-white/10 border border-white/15">
                  {offers.map((it, idx) => {
                    const label = it.id.includes('new-year')
                      ? 'New Year 2027'
                      : it.id.includes('christmas')
                      ? 'Christmas Sale'
                      : it.badgeLabel;
                    const isSel = idx === activeIndex;
                    return (
                      <button
                        key={it.id}
                        type="button"
                        onClick={() => setActiveIndex(idx)}
                        className={`px-3 py-1 rounded-[10px] text-[11px] font-bold cursor-pointer transition-all ${
                          isSel ? 'bg-[#d4af37] text-[#071f1b]' : 'text-white/75 hover:text-white'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              )}

              <h3 className="text-xl sm:text-3xl font-black tracking-tight text-white leading-tight">
                {current.discountPercent
                  ? `Flat ${current.discountPercent}% OFF Every Plan`
                  : current.title}
              </h3>

              <p className="text-xs sm:text-sm text-emerald-100/85 leading-relaxed line-clamp-3 sm:line-clamp-none">
                {current.message}
              </p>

              {current.expiresAt && (
                <p className="text-[11px] text-[#e7c762]/90 font-semibold">
                  Valid through {current.expiresAt} · Applies to all Buyer &amp; Supplier plans
                </p>
              )}
            </div>

            <div className="space-y-2.5 sm:space-y-3 pt-2 border-t border-white/10">
              <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
                {current.promoCode && (
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-2 px-3 sm:px-3.5 py-2 sm:py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/25 font-mono text-xs font-bold tracking-wider cursor-pointer"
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
                  onClick={handleClaim}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-2 sm:py-2.5 rounded-xl bg-[#d4af37] hover:bg-[#e7c762] text-[#071f1b] text-xs sm:text-sm font-black cursor-pointer shadow-md whitespace-nowrap"
                >
                  <span>{current.ctaLabel || 'Claim 10% OFF'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 text-[11px] text-emerald-200/70">
                <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={dontShowToday}
                    onChange={(e) => setDontShowToday(e.target.checked)}
                    className="w-3.5 h-3.5 accent-[#d4af37] rounded cursor-pointer"
                  />
                  <span>Don&apos;t show again today</span>
                </label>

                <button
                  type="button"
                  onClick={handleClose}
                  className="font-semibold hover:text-white cursor-pointer"
                >
                  Maybe Later
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
