import React, { useState, useEffect, useRef } from 'react';
import { ActiveView } from '../../types';
import { getCatalogCompanies } from '../../data/catalogLoader';
import { CountryFlag } from '../common/CountryFlag';
import { getCompanyPath } from '../../utils/companySeo';
import { getEntityVerificationBadge } from '../../utils/verificationBadgeUtils';
import {
  ArrowRight,
  Award,
  Building2,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Globe,
  MapPin,
  Megaphone,
  Pause,
  Play,
  ShieldCheck,
  Users
} from 'lucide-react';
import bulkTradeBanner from '../../assets/images/b2b_bulk_trade_hero_1795156798871.webp';
import factoryMachineryBanner from '../../assets/images/b2b_factory_machinery_hero_1795156798466.webp';
import globalLogisticsBanner from '../../assets/images/b2b_global_logistics_hero_1795156803921.webp';
import asiaTradeBanner from '../../assets/images/country_hero_asia_pacific_trade_1795254797932.webp';
import europeTradeBanner from '../../assets/images/country_hero_europe_trade_1795254805670.webp';
import menaTradeBanner from '../../assets/images/country_hero_mena_trade_1795254794155.webp';
import americasTradeBanner from '../../assets/images/country_hero_americas_trade_1795254805062.webp';

interface SlidingCompanyAdsProps {
  onOpenStorefront: (companyId: string) => void;
  onOpenCreateRfq: () => void;
  onNavigate: (view: ActiveView) => void;
}

interface CompanyAdSlide {
  id: string;
  companyId: string;
  companyName: string;
  country: string;
  tier: 'VIP' | 'GA' | 'GOLD' | 'SAMPLE' | 'FREE';
  tag: string;
  headline: string;
  subline: string;
  offerHighlight: string;
  assuranceLabel: string;
  bannerImage: string;
  accentClass: string;
}

const BANNER_POOL = [
  factoryMachineryBanner,
  bulkTradeBanner,
  globalLogisticsBanner,
  asiaTradeBanner,
  europeTradeBanner,
  menaTradeBanner
];

const AD_TAGLINES = [
  {
    tag: 'Sponsored Gold Exporter',
    headline: 'Direct Factory Wholesale — Container-Ready OEM Supply',
    subline: 'ISO 9001 audited production lines with SGS pre-shipment quality inspection and fast FOB/CIF dispatch.',
    offerHighlight: 'Up to 18% Bulk Container Discount',
    accentClass: 'from-[#0F294D]/92 via-[#0F294D]/78 to-[#0F294D]/25'
  },
  {
    tag: 'Featured VIP Manufacturer',
    headline: 'Global Export Partner for Bulk Agro, Industrial & Mineral Contracts',
    subline: 'Dedicated export documentation desk with L/C, T/T, and Trade Assurance milestone protection.',
    offerHighlight: '7-Day Express Port Loading',
    accentClass: 'from-[#1E293B]/92 via-[#0F294D]/80 to-[#0F294D]/25'
  },
  {
    tag: 'Featured Trade Assurance Brand',
    headline: 'Custom Private Label & Multi-Port Logistics Fulfillment',
    subline: 'Serving enterprise buyers across 60+ countries with warehouse stock and sample dispatch.',
    offerHighlight: 'Sample Kit Available on Request',
    accentClass: 'from-[#0B1F3A]/92 via-[#1E3A5F]/78 to-[#0F294D]/25'
  },
  {
    tag: 'Premium Supplier Spotlight',
    headline: 'High-Capacity Industrial & Commercial Export Showcase',
    subline: 'Factory-direct pricing with zero middleman markup and fast RFQ response during UK/US business hours.',
    offerHighlight: 'Inspection Available on Request',
    accentClass: 'from-[#0F294D]/92 via-[#172554]/80 to-[#0F294D]/25'
  }
];

export const SlidingCompanyAdsSection: React.FC<SlidingCompanyAdsProps> = ({
  onOpenStorefront,
  onOpenCreateRfq,
  onNavigate
}) => {
  const [activeSlide, setActiveSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const touchEndX = useRef<number | null>(null);

  const adSlides: CompanyAdSlide[] = React.useMemo(() => {
    const topCompanies = getCatalogCompanies().slice(0, 6);
    return topCompanies.map((comp, idx) => {
      const tpl = AD_TAGLINES[idx % AD_TAGLINES.length];
      const tierStr = String(comp.tier || 'SAMPLE').toUpperCase();
      const tier: 'VIP' | 'GA' | 'GOLD' | 'SAMPLE' | 'FREE' =
        tierStr === 'SAMPLE' ? 'SAMPLE' : tierStr.includes('VIP') ? 'VIP' : tierStr.includes('PLAT') ? 'GA' : tierStr.includes('GOLD') || tierStr.includes('PREMIUM') ? 'GOLD' : 'FREE';
      return {
        id: `company-ad-${comp.id || idx}`,
        companyId: comp.id,
        companyName: comp.companyName,
        country: comp.country || 'Global',
        tier,
        tag: tpl.tag,
        headline: comp.companyName,
        subline: comp.description || tpl.subline,
        offerHighlight: tpl.offerHighlight,
        assuranceLabel: getEntityVerificationBadge({ ...comp, tier: comp.tier, isVerifiedKYC: (comp as any).isVerifiedKYC }).isSample ? 'Documents on request' : getEntityVerificationBadge({ tier: comp.tier, isVerifiedKYC: (comp as any).isVerifiedKYC }).isKycVerified ? 'KYB Verified · Documents Checked' : 'Featured Listing · Documents on Request',
        bannerImage: (() => {
          const own = String((comp as any).bannerUrl || (comp as any).logoUrl || '');
          if (/^\/(assets|src)\//.test(own) || /^https:\/\/tradeheaven\.net\/assets\//.test(own)) return own;
          const hay = `${comp.companyName} ${comp.description || ''} ${(comp as any).industry || ''} ${comp.country || ''}`.toLowerCase();
          if (/rice|husk|agro|food|vanilla|berry|jam|seafood|crab|shrimp|grain|oil|meat|sugar/.test(hay)) return bulkTradeBanner;
          if (/jet|fuel|diesel|en590|petroleum|energy/.test(hay)) return globalLogisticsBanner;
          if (/machin|industrial|factory|equipment|generator/.test(hay)) return factoryMachineryBanner;
          if (/korea|vietnam|china|india|indonesia|madagascar|asia/.test(hay)) return asiaTradeBanner;
          if (/united states|usa|canada|america/.test(hay)) return americasTradeBanner;
          if (/europe|uk|united kingdom|germany|france|poland/.test(hay)) return europeTradeBanner;
          return BANNER_POOL[idx % BANNER_POOL.length];
        })(),
        accentClass: tpl.accentClass
      };
    });
  }, []);

  const totalSlides = adSlides.length;

  useEffect(() => {
    if (isPaused || totalSlides <= 1) return;
    const timer = window.setInterval(() => {
      setActiveSlide(prev => (prev + 1) % totalSlides);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [isPaused, totalSlides]);

  const handleNext = () => setActiveSlide(prev => (prev + 1) % totalSlides);
  const handlePrev = () => setActiveSlide(prev => (prev - 1 + totalSlides) % totalSlides);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
    touchEndX.current = null;
  };
  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    touchEndX.current = e.touches[0]?.clientX ?? null;
  };
  const handleTouchEnd = () => {
    if (touchStartX.current === null || touchEndX.current === null) return;
    const delta = touchStartX.current - touchEndX.current;
    if (Math.abs(delta) >= 40) {
      if (delta > 0) handleNext();
      else handlePrev();
    }
    touchStartX.current = null;
    touchEndX.current = null;
  };

  if (totalSlides === 0) return null;

  return (
    <section
      id="sliding-company-ads-section"
      aria-label="Featured Company Advertisements"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-4 shadow-2xs"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-slate-200">
        <div className="min-w-0">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#EA580C] inline-flex items-center gap-1.5">
            <Megaphone className="w-3.5 h-3.5 shrink-0" />
            <span>Sponsored Company Showcase · Auto-Sliding Ads</span>
          </div>
          <h2 className="text-base sm:text-lg font-black text-[#0F294D] mt-0.5">
            Featured Company Advertisements
          </h2>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handlePrev}
            aria-label="Previous company advertisement"
            className="p-1.5 sm:p-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleNext}
            aria-label="Next company advertisement"
            className="p-1.5 sm:p-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('PREMIUM_SERVICES')}
            className="px-3 py-1.5 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap"
          >
            Advertise Here
          </button>
        </div>
      </div>

      {/* Smooth Horizontal GPU-Composited Sliding Track */}
      <div
        className="relative rounded-xl overflow-hidden border border-slate-200 bg-[#0F294D]"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        <div
          className="flex transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform"
          style={{ transform: `translate3d(-${activeSlide * 100}%, 0, 0)` }}
        >
          {adSlides.map(slide => (
            <div
              key={slide.id}
              className="relative w-full shrink-0 min-h-[215px] sm:min-h-[235px] overflow-hidden flex items-center"
            >
              <img
                src={slide.bannerImage}
                alt={slide.companyName}
                loading="lazy"
                decoding="async"
                className="absolute inset-0 w-full h-full object-cover object-center select-none [backface-visibility:hidden] [transform:translateZ(0)]"
              />
              <div className={`absolute inset-0 bg-gradient-to-r ${slide.accentClass}`} />

              <div className="relative z-10 w-full p-5 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-2 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-black uppercase tracking-wider">
                      {slide.tier === 'SAMPLE' ? 'SAMPLE — PREVIEW ONLY' : slide.tier === 'FREE' ? 'FREE MEMBER' : `${slide.tier} AD`}
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-200">
                      <CountryFlag country={slide.country} size="xs" />
                      <span>{slide.country}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-300">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>{slide.assuranceLabel}</span>
                    </span>
                  </div>

                  <h3 className="text-lg sm:text-2xl font-black text-white leading-tight">
                    {slide.headline}
                  </h3>

                  <p className="text-xs sm:text-sm text-slate-200 line-clamp-2 leading-relaxed">
                    {slide.subline}
                  </p>

                  <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-300">
                    <Award className="w-3.5 h-3.5 shrink-0" />
                    <span>{slide.offerHighlight}</span>
                  </div>
                </div>

                <div className="flex flex-wrap sm:flex-nowrap md:flex-col items-stretch gap-2 shrink-0">
                  <a
                    href={getCompanyPath({ id: slide.companyId, companyName: slide.companyName })}
                    onClick={(e) => {
                      if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                        e.preventDefault();
                        onOpenStorefront(slide.companyId);
                      }
                    }}
                    className="px-4 py-2.5 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Building2 className="w-3.5 h-3.5 shrink-0" />
                    <span>Visit Company</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                  </a>
                  <button
                    type="button"
                    onClick={onOpenCreateRfq}
                    className="px-4 py-2.5 rounded-lg bg-white hover:bg-slate-100 text-[#0F294D] text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span>Request Bulk Quote</span>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Slide Pagination Indicators */}
        <div className="absolute bottom-3 right-4 z-20 flex items-center gap-1.5 bg-slate-950/55 px-2.5 py-1.5 rounded-lg border border-white/15">
          {adSlides.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              aria-label={`View advertisement ${idx + 1}`}
              onClick={() => setActiveSlide(idx)}
              className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                idx === activeSlide
                  ? 'w-5 bg-[#EA580C]'
                  : 'w-1.5 bg-white/50 hover:bg-white/85'
              }`}
            />
          ))}
        </div>
      </div>
    </section>
  );
};

interface GlidingTradeEventsProps {
  onNavigate: (view: ActiveView) => void;
  onOpenCreateRfq: () => void;
}

interface TradeEventItem {
  id: string;
  name: string;
  dateLabel: string;
  city: string;
  countryCode: string;
  countryName: string;
  sector: string;
  exhibitors: string;
  banner: string;
}

const GLOBAL_TRADE_EVENTS: TradeEventItem[] = [
  {
    id: 'evt-canton',
    name: 'Canton Import & Export Fair',
    dateLabel: 'Apr 15 – May 05',
    city: 'Guangzhou',
    countryCode: 'CN',
    countryName: 'China',
    sector: 'Machinery, Electronics & Textiles',
    exhibitors: '28,000+ Exhibitors',
    banner: asiaTradeBanner
  },
  {
    id: 'evt-gulfood',
    name: 'Gulfood Global Agro & Food Expo',
    dateLabel: 'Feb 17 – Feb 21',
    city: 'Dubai',
    countryCode: 'AE',
    countryName: 'UAE',
    sector: 'Agriculture, Grains & Spices',
    exhibitors: '5,500+ Exhibitors',
    banner: menaTradeBanner
  },
  {
    id: 'evt-hannover',
    name: 'Hannover Messe Industrial Summit',
    dateLabel: 'Mar 31 – Apr 04',
    city: 'Hannover',
    countryCode: 'DE',
    countryName: 'Germany',
    sector: 'Industrial Automation & Energy',
    exhibitors: '4,000+ Exhibitors',
    banner: europeTradeBanner
  },
  {
    id: 'evt-bharattex',
    name: 'Bharat Global Textile & Sourcing Expo',
    dateLabel: 'Feb 14 – Feb 17',
    city: 'New Delhi',
    countryCode: 'IN',
    countryName: 'India',
    sector: 'Apparel, Fabrics & Home Decor',
    exhibitors: '3,500+ Exhibitors',
    banner: bulkTradeBanner
  },
  {
    id: 'evt-americas',
    name: 'North America Industrial Supply Fair',
    dateLabel: 'May 12 – May 15',
    city: 'Chicago',
    countryCode: 'US',
    countryName: 'USA',
    sector: 'Metals, Chemicals & Logistics',
    exhibitors: '2,800+ Exhibitors',
    banner: americasTradeBanner
  },
  {
    id: 'evt-istanbul',
    name: 'Eurasia Packaging & Manufacturing Expo',
    dateLabel: 'Oct 22 – Oct 25',
    city: 'Istanbul',
    countryCode: 'TR',
    countryName: 'Turkey',
    sector: 'Packaging, Polymers & Apparel',
    exhibitors: '1,900+ Exhibitors',
    banner: factoryMachineryBanner
  }
];

export const GlidingTradeEventsSection: React.FC<GlidingTradeEventsProps> = ({
  onNavigate,
  onOpenCreateRfq
}) => {
  const [isGlidePaused, setIsGlidePaused] = useState(false);

  // Dedupe events by id + name — never duplicate cards in the visible DOM strip
  const uniqueEvents = React.useMemo(() => {
    const seen = new Set<string>();
    return GLOBAL_TRADE_EVENTS.filter((evt) => {
      const key = `${evt.id}::${evt.name.toLowerCase().trim()}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, []);

  return (
    <section
      id="gliding-trade-events-section"
      aria-label="Global Trade Events and B2B Exhibitions"
      className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-4 shadow-2xs overflow-hidden"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-slate-200">
        <div className="min-w-0">
          <div className="text-[11px] font-bold uppercase tracking-wider text-blue-700 inline-flex items-center gap-1.5">
            <Globe className="w-3.5 h-3.5 text-[#EA580C] shrink-0" />
            <span>Global Trade Shows · Annual Calendar</span>
          </div>
          <h2 className="text-base sm:text-lg font-black text-[#0F294D] mt-0.5">
            Upcoming International Trade Events &amp; Expos
          </h2>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('ONBOARD_WITH_US')}
            className="px-3 py-1.5 rounded-lg bg-[#0F294D] hover:bg-blue-900 text-white text-[11px] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>Exhibit With Us</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Deduplicated Horizontal Scroll Event Strip */}
      <div className="overflow-x-auto pb-1 -mx-1">
        <div className="flex items-stretch gap-3.5 px-1 min-w-max">
          {uniqueEvents.map((evt) => (
            <article
              key={evt.id}
              onClick={onOpenCreateRfq}
              className="w-[260px] sm:w-[295px] shrink-0 bg-white rounded-xl border border-slate-200 hover:border-[#0F294D] hover:shadow-md transition-all duration-200 overflow-hidden cursor-pointer flex flex-col justify-between group"
            >
              <div>
                <div className="relative h-28 bg-[#0F294D] overflow-hidden">
                  <img
                    src={evt.banner}
                    alt={evt.name}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover select-none [backface-visibility:hidden] [transform:translateZ(0)] group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0B1F3A]/85 via-[#0B1F3A]/25 to-transparent" />
                  <div className="absolute top-2 left-2 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#EA580C] text-white text-[10px] font-bold shadow-2xs">
                    <Calendar className="w-3 h-3 shrink-0" />
                    <span>{evt.dateLabel}</span>
                  </div>
                  <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center gap-1.5 text-white text-[11px] font-bold">
                    <CountryFlag country={evt.countryCode} size="xs" />
                    <MapPin className="w-3 h-3 text-amber-300 shrink-0" />
                    <span className="truncate">
                      {evt.city}, {evt.countryName}
                    </span>
                  </div>
                </div>

                <div className="p-3 space-y-1.5">
                  <h3 className="text-xs sm:text-sm font-black text-[#0F294D] group-hover:text-[#EA580C] transition-colors line-clamp-1">
                    {evt.name}
                  </h3>
                  <p className="text-[11px] text-slate-600 line-clamp-1">{evt.sector}</p>
                </div>
              </div>

              <div className="px-3 py-2 bg-[#F8FAFC] border-t border-slate-100 flex items-center justify-between gap-2 text-[11px]">
                <span className="inline-flex items-center gap-1 text-slate-600 font-semibold truncate">
                  <Users className="w-3 h-3 text-blue-600 shrink-0" />
                  <span className="truncate">{evt.exhibitors}</span>
                </span>
                <span className="font-bold text-[#EA580C] inline-flex items-center gap-0.5 shrink-0">
                  <span>Book Pass</span>
                  <ArrowRight className="w-3 h-3" />
                </span>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
};
