import React, { useEffect, useState } from 'react';
import { TRENDING_KEYWORDS, ALL_COUNTRY_ITEMS } from '../../data/trendingRegionsLite';
import { CountryFlag } from '../common/CountryFlag';
import { Globe, MessageCircle, ShieldCheck, ChevronDown, ChevronUp, Search } from 'lucide-react';
import { OFFICIAL_WHATSAPP_DATA } from '../common/TradeHeavenSocialBar';

interface SuppliersByRegionBarProps {
  onSelectCountry: (countryId: string) => void;
  onContactClick?: () => void;
  onKeywordClick?: (keyword: string) => void;
  className?: string;
}

export const SuppliersByRegionBar: React.FC<SuppliersByRegionBarProps> = ({
  onSelectCountry,
  onContactClick,
  onKeywordClick,
  className = ''
}) => {
  const [showAllWorldCountries, setShowAllWorldCountries] = useState(false);
  const [countryFilter, setCountryFilter] = useState('');
  const [worldCountriesList, setWorldCountriesList] = useState<Array<{ id: string; name: string; code: string }> | null>(null);

  useEffect(() => {
    if ((!showAllWorldCountries && !countryFilter.trim()) || worldCountriesList) return;
    let cancelled = false;
    import('../../data/worldCountriesAndBuyOrders')
      .then((mod) => {
        if (!cancelled && Array.isArray(mod?.WORLD_COUNTRIES_LIST)) {
          setWorldCountriesList(mod.WORLD_COUNTRIES_LIST);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [showAllWorldCountries, countryFilter, worldCountriesList]);

  const activeWorldPool = worldCountriesList || ALL_COUNTRY_ITEMS;
  const baseList = showAllWorldCountries ? activeWorldPool : ALL_COUNTRY_ITEMS;
  const displayedCountries = countryFilter.trim()
    ? activeWorldPool.filter(
        c =>
          c.name.toLowerCase().includes(countryFilter.toLowerCase()) ||
          c.code.toLowerCase().includes(countryFilter.toLowerCase())
      )
    : baseList;

  return (
    <div className={`bg-[#1E2530] text-white border border-slate-800 rounded-2xl p-6 sm:p-9 shadow-sm space-y-7 ${className}`}>
      
      {/* 1. TRENDING ON TRADE HEAVEN KEYWORDS SECTION */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm sm:text-base font-bold text-white tracking-tight flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#EA580C]"></span>
            <span>Trending on Trade Heaven</span>
          </h3>
          <span className="text-[11px] text-slate-400 font-mono hidden sm:inline">
            Global High-Volume B2B Searches
          </span>
        </div>
        
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-x-4 gap-y-2 pt-1">
          {TRENDING_KEYWORDS.map((keyword, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => onKeywordClick ? onKeywordClick(keyword) : null}
              className="text-left text-xs text-slate-300 hover:text-amber-400 transition-colors duration-150 cursor-pointer truncate py-0.5"
            >
              {keyword}
            </button>
          ))}
        </div>
      </div>

      <div className="h-px w-full bg-slate-700/80 my-3" />

      {/* 2. SUPPLIERS BY REGION MULTI-COLUMN COUNTRY FLAG GRID */}
      <div className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-white tracking-tight flex items-center gap-2">
              <Globe className="w-4 h-4 text-amber-400" />
              <span>Suppliers By Region</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Select any country flag to explore B2B buyers, suppliers, top exports, and top imports.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={countryFilter}
                onChange={e => setCountryFilter(e.target.value)}
                placeholder="Search countries..."
                className="pl-8 pr-3 py-1.5 rounded-lg bg-slate-800/90 border border-slate-700 text-xs font-medium text-white placeholder:text-slate-400 focus:outline-none focus:border-amber-400 w-44"
              />
            </div>
            <button
              type="button"
              onClick={() => setShowAllWorldCountries(prev => !prev)}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-400 text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors"
            >
              <span>
                {showAllWorldCountries
                  ? 'Show Top Regions'
                  : 'More Regions'}
              </span>
              {showAllWorldCountries ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* 3-COLUMN (MOBILE) / 6-COLUMN (DESKTOP) GRID FOR COUNTRIES WITH REAL FLAGS */}
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-x-3 gap-y-2.5 pt-1 max-h-[420px] overflow-y-auto pr-1">
          {displayedCountries.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => onSelectCountry(c.id)}
              className="group flex items-center gap-2 py-1.5 px-2 rounded-lg hover:bg-slate-800/80 text-left transition-colors duration-150 cursor-pointer"
            >
              <CountryFlag country={c.code} size="sm" flagClassName="shrink-0" />
              <span className="text-xs font-medium text-slate-200 group-hover:text-amber-400 transition-colors truncate">
                {c.name}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="h-px w-full bg-slate-700/80 my-3" />

      {/* 3. LEGAL NOTICE & GOOGLE PARTNER BAR */}
      <div className="flex flex-col lg:flex-row items-center justify-between gap-6 pt-1 text-xs text-slate-400">
        <div className="max-w-2xl text-center lg:text-left space-y-1">
          <p className="text-[11px] text-slate-400 leading-relaxed">
            Kindly be advised that all content, including photographs, merchandise, pricing, promotions, and corporate data, submitted by users is exclusively their responsibility. TradeHeaven.net shall not be held accountable for any such submissions. We strictly forbid the utilization of any form of watermark or intellectual property mark on images posted on our platform.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center lg:justify-end gap-4 shrink-0">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 font-bold text-xs">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>Global B2B Trade Directory</span>
          </div>

          <a
            href={OFFICIAL_WHATSAPP_DATA.url}
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-2 rounded-lg bg-[#25D366] hover:bg-[#20bd5a] text-white font-bold text-xs flex items-center gap-2 shadow-sm transition-all cursor-pointer"
          >
            <MessageCircle className="w-4 h-4" />
            <span>Chat With Live Trade Desk</span>
          </a>
        </div>
      </div>

    </div>
  );
};
