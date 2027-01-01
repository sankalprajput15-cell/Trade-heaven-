import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Search,
  ShieldCheck,
  Layers,
  Globe2,
  CheckCircle2,
  TrendingUp,
  ArrowRight,
  Edit3,
  ChevronDown,
  X,
  Package,
  Building2,
  Users,
  FileText,
  Wrench,
  Award,
  ChevronRight,
  LayoutGrid,
  UserPlus,
  LogIn,
  Calculator,
  Cpu,
  Tractor,
  Zap,
  Flame,
  Trees,
  Filter,
  PlusCircle
} from 'lucide-react';
import {
  BUNDLED_FALLBACK_SLIDES,
  HERO_SLIDE_0_MOBILE_WEBP,
  HERO_SLIDE_0_DESKTOP_WEBP,
  getNormalizedHeroSlides,
  resolveHeroSlideImageSrc
} from '../../utils/heroSlidesUtils';
import { DEFAULT_HERO_BANNER_SLIDES } from '../../data/defaultSiteContent';
import { mergeHomepageDisplayConfig } from '../../utils/gridLayoutUtils';
import { CATEGORIES_TREE } from '../../data/coreLightData';
import { Product, Currency, ActiveView, RfqRequirement } from '../../types';
import { useSiteContent } from '../../context/SiteContentContext';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { EditableText } from '../EditableText';
import { optimizeImageUrl } from '../../services/productImageManagerService';

const triggerRegistrationModal = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('tradeheaven_open_register'));
  }
};

const triggerLoginModal = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('tradeheaven_open_login'));
  }
};

const CategoryIcon: React.FC<{ icon?: string; categoryName?: string; className?: string }> = ({
  categoryName = '',
  className = 'w-3.5 h-3.5'
}) => {
  const lower = categoryName.toLowerCase();
  if (lower.includes('fuel') || lower.includes('energy') || lower.includes('oil') || lower.includes('solar')) {
    return <Zap className={className} />;
  }
  if (lower.includes('agri') || lower.includes('food') || lower.includes('rice') || lower.includes('wood')) {
    return <Trees className={className} />;
  }
  if (lower.includes('machin') || lower.includes('industrial') || lower.includes('tool')) {
    return <Wrench className={className} />;
  }
  if (lower.includes('electr') || lower.includes('tech') || lower.includes('led')) {
    return <Cpu className={className} />;
  }
  if (lower.includes('auto') || lower.includes('tractor') || lower.includes('heavy')) {
    return <Tractor className={className} />;
  }
  if (lower.includes('chem') || lower.includes('mineral') || lower.includes('metal')) {
    return <Flame className={className} />;
  }
  return <Layers className={className} />;
};

interface Props {
  onSearch: (query: string, category: string, targetMode?: 'PRODUCTS' | 'RFQS' | 'SUPPLIERS' | 'BUYERS') => void;
  onOpenCreateRfq: () => void;
  onOpenLiveTool: (tool: 'incoterms' | 'rfq_checker' | 'api_sandbox') => void;
  products?: Product[];
  rfqs?: RfqRequirement[];
  selectedCurrency?: Currency;
  onSelectProduct?: (product: Product) => void;
  onOpenStorefront?: (companyId: string) => void;
  onNavigate?: (view: ActiveView) => void;
  onSelectRfq?: (rfq: RfqRequirement) => void;
  onOpenRegisterFree?: () => void;
}

const POPULAR_SEARCH_CHIPS = [
  'Active Buy Leads',
  '1121 Basmati Rice',
  'Leather Belts',
  '550W Solar Panels',
  'CNC Machinery',
  'Aviation Jet Fuel',
  'Cotton Textiles'
];

export const HeroSection: React.FC<Props> = ({
  onSearch,
  onOpenCreateRfq,
  onOpenLiveTool,
  products = [],
  rfqs = [],
  selectedCurrency = 'USD',
  onSelectProduct,
  onOpenStorefront,
  onNavigate,
  onSelectRfq,
  onOpenRegisterFree
}) => {
  const { siteContent, isLiveEditMode, openQuickEdit, currentUser, isUserAuthorized } = useSiteContent();
  const { currentUser: authUser } = useAuth();
  const { t, tText, languageCode } = useLanguage();
  const auth = isUserAuthorized(currentUser);
  const isAdmin = auth.isAuthorized;
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCat, setSelectedCat] = useState('All Categories');
  const [searchTargetMode, setSearchTargetMode] = useState<'PRODUCTS' | 'SUPPLIERS' | 'BUYERS' | 'RFQS'>('PRODUCTS');
  
  // Category menu dropdown state
  const [isCategoryMenuOpen, setIsCategoryMenuOpen] = useState(false);

  // TradeWheel 3-column portal states (carousel, category flyout, quick RFQ mini-form)
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const [failedHeroSlideSrcs, setFailedHeroSlideSrcs] = useState<Record<string, boolean>>({});
  const [hoveredPortalCatId, setHoveredPortalCatId] = useState<string | null>(null);
  const [quickRfqProduct, setQuickRfqProduct] = useState('');
  const [quickRfqQty, setQuickRfqQty] = useState('500');
  const [quickRfqUnit, setQuickRfqUnit] = useState('Units');

  const displayConfig = useMemo(
    () => mergeHomepageDisplayConfig(siteContent?.homepageDisplayConfig),
    [siteContent?.homepageDisplayConfig]
  );
  const heroColumnsOrder = displayConfig.heroColumnsOrder || ['categories', 'banner', 'quickRfq'];
  const heroColVisibility = displayConfig.heroColumnVisibility || {
    categories: true,
    banner: true,
    quickRfq: true
  };

  const containerRef = useRef<HTMLDivElement>(null);
  const categoryDropdownRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const portalCatLeaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [hasRotatedSlides, setHasRotatedSlides] = useState(false);

  const heroSlides = useMemo(
    () => getNormalizedHeroSlides(siteContent?.homepage?.heroSlides),
    [siteContent?.homepage?.heroSlides]
  );

  useEffect(() => {
    setActiveSlideIndex(prev => (heroSlides.length > 0 ? prev % heroSlides.length : 0));
  }, [heroSlides.length]);

  useEffect(() => {
    if (heroSlides.length <= 1) return;
    const timer = setInterval(() => {
      setHasRotatedSlides(true);
      setActiveSlideIndex(prev => (prev + 1) % heroSlides.length);
    }, 6500);
    return () => clearInterval(timer);
  }, [heroSlides.length]);

  // Close menus when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsCategoryMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const submitSearchForQuery = (queryValue: string, modeOverride?: 'PRODUCTS' | 'SUPPLIERS' | 'BUYERS' | 'RFQS') => {
    setIsCategoryMenuOpen(false);
    const effectiveMode = modeOverride || searchTargetMode;
    const trimmed = queryValue.trim();
    onSearch(trimmed, selectedCat === 'All Categories' ? '' : selectedCat, effectiveMode);
    if (onNavigate) {
      if (effectiveMode === 'RFQS') {
        onNavigate('BUY_LEADS');
      } else if (effectiveMode === 'SUPPLIERS') {
        onNavigate('SUPPLIERS_DIRECTORY');
      } else if (effectiveMode === 'BUYERS') {
        onNavigate('BUYERS_DIRECTORY');
      } else {
        onNavigate('PRODUCT_DIRECTORY');
      }
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitSearchForQuery(searchQuery);
  };

  const handleSelectCategory = (catName: string) => {
    setSelectedCat(catName);
    setIsCategoryMenuOpen(false);
    if (searchQuery.trim()) {
      onSearch(searchQuery, catName === 'All Categories' ? '' : catName, searchTargetMode);
    }
  };

  const handleChipClick = (term: string) => {
    setSearchQuery(term);
    submitSearchForQuery(term, term === 'Active Buy Leads' ? 'RFQS' : searchTargetMode);
  };

  const clearSearch = () => {
    setSearchQuery('');
    if (searchInputRef.current) {
      searchInputRef.current.focus();
    }
  };

  const hp = siteContent.homepage;
  const safeSlideIndex = heroSlides.length > 0 ? activeSlideIndex % heroSlides.length : 0;
  const activeSlide = heroSlides[safeSlideIndex] || DEFAULT_HERO_BANNER_SLIDES[0];

  const isFirstDefaultSlideCopy =
    safeSlideIndex === 0 &&
    activeSlide.title === DEFAULT_HERO_BANNER_SLIDES[0].title &&
    activeSlide.highlight === DEFAULT_HERO_BANNER_SLIDES[0].highlight &&
    activeSlide.subtitle === DEFAULT_HERO_BANNER_SLIDES[0].subtitle;

  const orderedCategories = useMemo(() => {
    const displayCfg = siteContent?.homepageDisplayConfig;
    const hiddenSet = new Set(displayCfg?.hiddenCategoryIds || []);
    const pinnedIds = displayCfg?.pinnedCategoryIds || [];
    const cmsCatsMap = new Map(
      (siteContent?.homepage?.categoriesList || []).map(c => [c.id, c])
    );

    const mergedTree = (CATEGORIES_TREE || [])
      .filter(c => !hiddenSet.has(c.id))
      .map(c => ({ ...c, count: 'Browse listings' }))
      .map(c => {
        const cmsCat = cmsCatsMap.get(c.id);
        return cmsCat
          ? {
              ...c,
              name: cmsCat.name || c.name,
              count: 'Browse listings',
              image: cmsCat.image || (c as any).image
            }
          : c;
      });

    if (pinnedIds.length > 0) {
      const byId = new Map(mergedTree.map(c => [c.id, c]));
      const pinned = pinnedIds.map(id => byId.get(id)).filter(Boolean) as typeof mergedTree;
      const pinnedSet = new Set(pinned.map(c => c.id));
      return [...pinned, ...mergedTree.filter(c => !pinnedSet.has(c.id))];
    }
    return mergedTree;
  }, [siteContent?.homepageDisplayConfig, siteContent?.homepage?.categoriesList]);

  const sidebarCategories = useMemo(() => orderedCategories.slice(0, 10), [orderedCategories]);
  const activeFlyoutCat = useMemo(
    () => sidebarCategories.find(c => c.id === hoveredPortalCatId) || null,
    [sidebarCategories, hoveredPortalCatId]
  );

  const handleQuickRfqMiniSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      sessionStorage.setItem(
        'th_quick_rfq_prefill',
        JSON.stringify({
          productName: quickRfqProduct.trim(),
          targetQuantity: Math.max(1, Number(quickRfqQty) || 500),
          quantityUnit: quickRfqUnit || 'Units'
        })
      );
    } catch {}
    onOpenCreateRfq();
  };

  const handlePortalCategoryHover = (catId: string | null) => {
    if (portalCatLeaveTimerRef.current) {
      clearTimeout(portalCatLeaveTimerRef.current);
      portalCatLeaveTimerRef.current = null;
    }
    setHoveredPortalCatId(catId);
  };

  const handlePortalCategoryLeave = () => {
    if (portalCatLeaveTimerRef.current) {
      clearTimeout(portalCatLeaveTimerRef.current);
    }
    portalCatLeaveTimerRef.current = setTimeout(() => {
      setHoveredPortalCatId(null);
    }, 140);
  };

  const effectiveUser = authUser || currentUser;

  return (
    <section
      id="trade-heaven-hero"
      className="relative bg-white border border-slate-200/90 rounded-2xl shadow-sm p-3 sm:p-4 lg:p-5 flex flex-col gap-4 overflow-visible"
    >
      {/* Live Visual Edit Trigger (Strictly Admin / Creator Only) */}
      {isAdmin && isLiveEditMode && (
        <button
          type="button"
          onClick={() => openQuickEdit('HERO')}
          className="absolute top-3 right-3 z-30 px-3 py-1.5 rounded-lg bg-[#0F294D] text-white text-xs font-bold flex items-center gap-1.5 shadow-md hover:bg-blue-800 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Edit3 className="w-3.5 h-3.5" />
          <span>Edit Hero Content</span>
        </button>
      )}

      {/* TOP B2B PORTAL SEARCH & MODE BAR (TradeWheel Signature Omnibar) */}
      <div className="hidden lg:block relative z-20 bg-slate-50/80 border border-slate-200/90 rounded-xl p-2.5 sm:p-3">
        <div ref={containerRef} className="relative w-full">
          {/* Top Row: Segmented Search Modes + Verified Buyers Shortcut + Trending */}
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <div className="flex flex-wrap items-center gap-2 max-w-full">
              <div
                role="tablist"
                aria-label="Search Target Mode"
                className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-200/70 border border-slate-200/80 overflow-x-auto max-w-full"
              >
                <button
                  role="tab"
                  aria-selected={searchTargetMode === 'PRODUCTS'}
                  type="button"
                  onClick={() => setSearchTargetMode('PRODUCTS')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                    searchTargetMode === 'PRODUCTS'
                      ? 'bg-[#0F294D] text-white shadow-2xs'
                      : 'text-slate-600 hover:text-[#0F294D] hover:bg-white/80'
                  }`}
                >
                  <Package className={`w-3.5 h-3.5 shrink-0 ${searchTargetMode === 'PRODUCTS' ? 'text-amber-400' : 'text-slate-500'}`} />
                  <span>{t('searchProductsTab')}</span>
                </button>

                <button
                  role="tab"
                  aria-selected={searchTargetMode === 'SUPPLIERS'}
                  type="button"
                  onClick={() => setSearchTargetMode('SUPPLIERS')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                    searchTargetMode === 'SUPPLIERS'
                      ? 'bg-[#0F294D] text-white shadow-2xs'
                      : 'text-slate-600 hover:text-[#0F294D] hover:bg-white/80'
                  }`}
                >
                  <Building2 className={`w-3.5 h-3.5 shrink-0 ${searchTargetMode === 'SUPPLIERS' ? 'text-amber-400' : 'text-slate-500'}`} />
                  <span>{t('searchSuppliersTab')}</span>
                </button>

                <button
                  role="tab"
                  aria-selected={searchTargetMode === 'BUYERS'}
                  type="button"
                  onClick={() => setSearchTargetMode('BUYERS')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                    searchTargetMode === 'BUYERS'
                      ? 'bg-[#0F294D] text-white shadow-2xs'
                      : 'text-slate-600 hover:text-[#0F294D] hover:bg-white/80'
                  }`}
                >
                  <Users className={`w-3.5 h-3.5 shrink-0 ${searchTargetMode === 'BUYERS' ? 'text-sky-400' : 'text-slate-500'}`} />
                  <span>Buyers</span>
                </button>

                <button
                  role="tab"
                  aria-selected={searchTargetMode === 'RFQS'}
                  type="button"
                  onClick={() => setSearchTargetMode('RFQS')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                    searchTargetMode === 'RFQS'
                      ? 'bg-[#0F294D] text-white shadow-2xs'
                      : 'text-slate-600 hover:text-[#0F294D] hover:bg-white/80'
                  }`}
                >
                  <FileText className={`w-3.5 h-3.5 shrink-0 ${searchTargetMode === 'RFQS' ? 'text-emerald-400' : 'text-slate-500'}`} />
                  <span>{t('searchRfqsTab')}</span>
                </button>
              </div>
            </div>

            <div className="hidden lg:flex items-center gap-2 text-[11px] text-slate-600 min-w-0">
              <span className="font-semibold uppercase tracking-wider text-[10px] text-slate-400 shrink-0">
                Trending:
              </span>
              <div className="flex items-center gap-1.5 truncate">
                {POPULAR_SEARCH_CHIPS.slice(0, 5).map((chip, idx) => (
                  <React.Fragment key={chip}>
                    {idx > 0 && <span className="text-slate-300" aria-hidden="true">·</span>}
                    <button
                      type="button"
                      onClick={() => handleChipClick(chip)}
                      className="text-slate-600 hover:text-[#EA580C] hover:underline font-medium transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {chip}
                    </button>
                  </React.Fragment>
                ))}
              </div>
            </div>
          </div>

          <form onSubmit={handleSearchSubmit} className="relative z-30">
            <div className="bg-white p-1 rounded-xl border-[1.5px] border-[#0F294D] focus-within:ring-4 focus-within:ring-[#0F294D]/10 flex flex-col sm:flex-row items-stretch gap-1 sm:gap-0 shadow-xs transition-all">
              
              {/* 1. Category Dropdown Trigger (Opens Strictly DOWNWARDS) */}
              <div ref={categoryDropdownRef} className="relative w-full sm:w-52 lg:w-56 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setIsCategoryMenuOpen(!isCategoryMenuOpen);
                  }}
                  className={`w-full h-10 sm:h-11 flex items-center justify-between gap-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    isCategoryMenuOpen 
                      ? 'bg-blue-50/90 text-[#0F294D]' 
                      : 'bg-slate-50/90 hover:bg-slate-100 text-slate-800'
                  }`}
                  aria-haspopup="listbox"
                  aria-expanded={isCategoryMenuOpen}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Filter className="w-3.5 h-3.5 text-[#0F294D] shrink-0" />
                    <span className="truncate">
                      {selectedCat === 'All Categories' ? t('allCategories') : tText(selectedCat)}
                    </span>
                  </div>
                  <ChevronDown className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-200 ${isCategoryMenuOpen ? 'rotate-180 text-[#0F294D]' : ''}`} />
                </button>

                {/* CATEGORIES DOWNWARD MENU */}
                {isCategoryMenuOpen && (
                  <div 
                    id="hero-categories-downward-menu"
                    className="absolute top-full left-0 right-0 sm:right-auto mt-2 z-50 w-full sm:w-80 bg-white text-slate-900 border border-slate-200 rounded-xl shadow-2xl overflow-hidden animate-in fade-in slide-in-from-top-2 duration-150"
                  >
                    <div className="px-3 py-2.5 bg-slate-50 border-b border-slate-100 flex items-center justify-between text-[11px] font-bold text-slate-500">
                      <span className="uppercase tracking-wider">{t('categoriesHeading')}</span>
                      <span className="text-[11px] text-slate-500 font-semibold tabular-nums">
                        {orderedCategories.length} sectors
                      </span>
                    </div>

                    <div className="max-h-72 overflow-y-auto p-1.5 space-y-0.5 text-xs font-medium">
                      {/* Option: All Categories */}
                      <button
                        type="button"
                        onClick={() => handleSelectCategory('All Categories')}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-left transition-colors cursor-pointer ${
                          selectedCat === 'All Categories'
                            ? 'bg-[#0F294D] text-white font-semibold'
                            : 'hover:bg-slate-100 text-slate-800'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <Layers className={`w-4 h-4 ${selectedCat === 'All Categories' ? 'text-amber-400' : 'text-[#0F294D]'}`} />
                          <span>{t('allCategories')}</span>
                        </div>
                        {selectedCat === 'All Categories' && <CheckCircle2 className="w-4 h-4 text-amber-400" />}
                      </button>

                      {/* Category Options */}
                      {orderedCategories.map(cat => {
                        const isSelected = selectedCat === cat.name;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => handleSelectCategory(cat.name)}
                            className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-left transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-[#0F294D] text-white font-semibold'
                                : 'hover:bg-slate-100 text-slate-800'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 truncate pr-2">
                              <CategoryIcon
                                icon={cat.icon}
                                categoryName={cat.name}
                                className={`w-3.5 h-3.5 shrink-0 ${isSelected ? 'text-amber-400' : 'text-slate-500'}`}
                              />
                              <span className="truncate">{tText(cat.name)}</span>
                            </div>
                            <span className={`text-[10px] shrink-0 tabular-nums ${isSelected ? 'text-slate-200' : 'text-slate-400'}`}>
                              {cat.count.split(' ')[0]}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div className="hidden sm:block w-px my-2 mx-1 bg-slate-200 shrink-0" aria-hidden="true" />

              {/* 2. Omnibar Search Input (Direct Submit — No Auto-Suggest) */}
              <div className="relative flex-1 min-w-0 flex items-center">
                <label htmlFor="hero-search-input" className="sr-only">
                  Search wholesale products, suppliers, buyers, or RFQs
                </label>
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  id="hero-search-input"
                  name="q"
                  type="text"
                  value={searchQuery}
                  onFocus={() => setIsCategoryMenuOpen(false)}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder={
                    searchTargetMode === 'RFQS'
                      ? t('searchRfqPlaceholder')
                      : searchTargetMode === 'SUPPLIERS'
                      ? t('searchSupplierPlaceholder')
                      : searchTargetMode === 'BUYERS'
                      ? 'Search buyers, importers, or countries...'
                      : t('searchOmniPlaceholder')
                  }
                  aria-label="Search wholesale products, suppliers, buyers, or RFQs"
                  className="w-full h-10 sm:h-11 bg-transparent pl-9 pr-9 text-xs sm:text-sm text-slate-900 font-medium placeholder:text-slate-400 focus:outline-none"
                  autoComplete="off"
                />

                {searchQuery && (
                  <button
                    type="button"
                    onClick={clearSearch}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                    title="Clear search query"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* 3. Search Submit Button */}
              <button
                type="submit"
                className={`w-full sm:w-auto h-10 sm:h-11 font-bold px-5 sm:px-6 rounded-lg transition-colors shadow-2xs text-xs sm:text-sm shrink-0 cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap ${
                  searchTargetMode === 'RFQS'
                    ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                    : searchTargetMode === 'SUPPLIERS'
                    ? 'bg-[#0F294D] hover:bg-[#163A6B] text-white'
                    : searchTargetMode === 'BUYERS'
                    ? 'bg-blue-700 hover:bg-blue-800 text-white'
                    : 'bg-[#EA580C] hover:bg-[#C2410C] text-white'
                }`}
              >
                <Search className="w-4 h-4 shrink-0" />
                <span>
                  {searchTargetMode === 'RFQS'
                    ? t('searchRfqsTab')
                    : searchTargetMode === 'SUPPLIERS'
                    ? t('searchSuppliersTab')
                    : searchTargetMode === 'BUYERS'
                    ? 'Search Buyers'
                    : t('heroSearchBtn')}
                </span>
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* TRADEWHEEL-STYLE 3-COLUMN PORTAL SHOWCASE GRID (Supports Drag-and-Drop Column Order & Visibility) */}
      {(() => {
        const showCategories = heroColVisibility.categories !== false;
        const showBanner = heroColVisibility.banner !== false;
        const showQuickRfq = heroColVisibility.quickRfq !== false;
        const bannerColSpanClass =
          showCategories && showQuickRfq
            ? 'lg:col-span-6'
            : showCategories || showQuickRfq
            ? 'lg:col-span-9'
            : 'lg:col-span-12';
        const colPositionStyle = (colId: 'categories' | 'banner' | 'quickRfq') => {
          const idx = heroColumnsOrder.indexOf(colId);
          return idx >= 0 ? { order: idx + 1 } : undefined;
        };

        return (
      <div className="contents lg:grid lg:grid-cols-12 lg:gap-4 lg:items-stretch">
        {/* COLUMN 1: LEFT "ALL CATEGORIES" INTERACTIVE SIDEBAR WITH FLYOUT */}
        {showCategories && (
        <div
          style={colPositionStyle('categories')}
          className="hidden lg:flex lg:col-span-3 relative bg-white border border-slate-200/90 rounded-xl flex-col shadow-2xs"
          onMouseLeave={handlePortalCategoryLeave}
        >
          {/* Sidebar Header */}
          <div className="bg-[#0F294D] text-white px-3.5 py-2.5 rounded-t-[11px] flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 text-xs font-bold tracking-wide uppercase min-w-0">
              <LayoutGrid className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="truncate">{t('allCategories')}</span>
            </div>
            <span className="text-[11px] font-medium text-slate-300 tabular-nums whitespace-nowrap shrink-0">
              {orderedCategories.length} sectors
            </span>
          </div>

          {/* Balanced Category Directory List (2-col compact on mobile/tablet, full-height list on desktop) */}
          <ul className="grid grid-cols-2 lg:flex lg:flex-col lg:flex-1 lg:justify-between py-0.5">
            {sidebarCategories.map(cat => {
              const isHovered = hoveredPortalCatId === cat.id;
              const shortCount = (cat.count || '').split(' ')[0];
              return (
                <li
                  key={cat.id}
                  onMouseEnter={() => handlePortalCategoryHover(cat.id)}
                  className="border-b border-slate-100/90 odd:border-r lg:odd:border-r-0 lg:last:border-b-0 lg:flex-1 flex"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSearch('', cat.name, 'PRODUCTS');
                      onNavigate?.('PRODUCT_DIRECTORY');
                    }}
                    className={`w-full px-3 py-2 flex items-center justify-between gap-2 text-left text-xs transition-colors cursor-pointer ${
                      isHovered
                        ? 'bg-[#0F294D]/[0.05] text-[#0F294D] font-semibold'
                        : 'text-slate-700 hover:bg-slate-50/90 font-medium'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 transition-colors ${
                          isHovered
                            ? 'bg-[#EA580C]/10 text-[#EA580C]'
                            : 'bg-slate-100/90 text-slate-500'
                        }`}
                      >
                        <CategoryIcon
                          icon={cat.icon}
                          categoryName={cat.name}
                          className="w-3.5 h-3.5 shrink-0"
                        />
                      </span>
                      <span className="truncate">{tText(cat.name)}</span>
                    </span>
                    <span className="flex items-center gap-1.5 shrink-0">
                      {shortCount && (
                        <span className="hidden xl:inline text-[10px] font-medium text-slate-400 tabular-nums">
                          {shortCount}
                        </span>
                      )}
                      <ChevronRight
                        className={`w-3.5 h-3.5 shrink-0 transition-transform ${
                          isHovered ? 'text-[#EA580C] translate-x-0.5' : 'text-slate-300'
                        }`}
                      />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          {/* Pinned Directory Footer Strip */}
          <button
            type="button"
            onClick={() => {
              const el = document.getElementById('category-mega-menu');
              if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
              else onNavigate?.('PRODUCT_DIRECTORY');
            }}
            className="shrink-0 w-full px-3.5 py-2.5 bg-slate-50/90 hover:bg-slate-100/90 border-t border-slate-200/80 rounded-b-[11px] flex items-center justify-between gap-2 text-xs font-semibold text-[#0F294D] hover:text-[#EA580C] transition-colors cursor-pointer group"
          >
            <span className="truncate">Browse All {orderedCategories.length} Categories</span>
            <ArrowRight className="w-3.5 h-3.5 text-[#EA580C] shrink-0 transition-transform group-hover:translate-x-0.5" />
          </button>

          {/* Desktop Subcategory Mega-Flyout Drawer */}
          {activeFlyoutCat && (
            <div
              onMouseEnter={() => handlePortalCategoryHover(activeFlyoutCat.id)}
              onMouseLeave={handlePortalCategoryLeave}
              className="hidden lg:flex flex-col justify-between absolute top-0 left-full ml-1.5 w-[460px] min-h-full bg-white border border-slate-200 rounded-xl shadow-2xl p-4 z-40"
            >
              <div className="space-y-3.5">
                <div className="pb-3 border-b border-slate-100 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-[#0F294D] text-amber-400 flex items-center justify-center shrink-0">
                      <CategoryIcon
                        icon={activeFlyoutCat.icon}
                        categoryName={activeFlyoutCat.name}
                        className="w-4 h-4"
                      />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-[#0F294D] truncate">
                        {tText(activeFlyoutCat.name)}
                      </h3>
                      <div className="text-[11px] text-slate-500 font-medium tabular-nums truncate">
                        {activeFlyoutCat.count}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onSearch('', activeFlyoutCat.name, 'PRODUCTS');
                      onNavigate?.('PRODUCT_DIRECTORY');
                    }}
                    className="text-[11px] font-bold text-[#EA580C] hover:underline whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1"
                  >
                    <span>Browse All</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>

                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                    Popular Subcategories
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(activeFlyoutCat.subcategories || []).slice(0, 12).map((sub: string) => (
                      <button
                        key={sub}
                        type="button"
                        onClick={() => {
                          onSearch(sub, activeFlyoutCat.name, 'PRODUCTS');
                          onNavigate?.('PRODUCT_DIRECTORY');
                        }}
                        className="px-2.5 py-2 rounded-lg hover:bg-slate-50 border border-transparent hover:border-slate-200/80 text-left text-xs text-slate-700 hover:text-[#0F294D] font-medium flex items-center justify-between gap-1.5 transition-colors cursor-pointer group/sub"
                      >
                        <span className="truncate">{sub}</span>
                        <ChevronRight className="w-3 h-3 text-slate-300 group-hover/sub:text-[#EA580C] shrink-0 transition-colors" />
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="pt-3 mt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px]">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      onSearch(activeFlyoutCat.name, '', 'SUPPLIERS');
                      onNavigate?.('SUPPLIERS_DIRECTORY');
                    }}
                    className="font-bold text-[#0F294D] hover:text-[#EA580C] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Suppliers →
                  </button>
                  <span className="text-slate-200" aria-hidden="true">|</span>
                  <button
                    type="button"
                    onClick={() => {
                      onSearch(activeFlyoutCat.name, '', 'RFQS');
                      onNavigate?.('BUY_LEADS');
                    }}
                    className="font-bold text-emerald-700 hover:underline cursor-pointer whitespace-nowrap"
                  >
                    Active Buy Offers →
                  </button>
                </div>
                <button
                  type="button"
                  onClick={onOpenCreateRfq}
                  className="font-bold text-[#EA580C] hover:underline cursor-pointer whitespace-nowrap shrink-0"
                >
                  Post RFQ
                </button>
              </div>
            </div>
          )}
        </div>
        )}

        {/* COLUMN 2: CENTER TRADEWHEEL-STYLE B2B PROMOTIONAL CAROUSEL & SHORTCUT STRIP */}
        {showBanner && (
        <div
          style={colPositionStyle('banner')}
          className={`order-1 lg:order-none ${bannerColSpanClass} flex flex-col gap-2.5 min-w-0`}
        >
          {/* Smooth Horizontal Sliding Carousel Banner (Zero Flicker / Glitter-Free) */}
          <div className="relative flex-1 min-h-[270px] sm:min-h-[315px] rounded-xl overflow-hidden bg-[#0F294D] border border-slate-200 group shadow-xs">
            {/* GPU-Composited Horizontal Sliding Track */}
            <div
              className="absolute inset-0 flex transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform"
              style={{ transform: `translate3d(-${safeSlideIndex * 100}%, 0, 0)` }}
            >
              {(hasRotatedSlides ? heroSlides : heroSlides.slice(0, 1)).map((slide, idx) => {
                const rawSrc = resolveHeroSlideImageSrc(slide, idx, hp.heroBgImage);
                const bundledFallback = BUNDLED_FALLBACK_SLIDES[idx % BUNDLED_FALLBACK_SLIDES.length];
                const isFailed = Boolean(rawSrc && failedHeroSlideSrcs[rawSrc]);
                const effectiveRawSrc = isFailed || !rawSrc ? bundledFallback : rawSrc;
                const isDefaultBundledHero0 = idx === 0 && effectiveRawSrc === HERO_SLIDE_0_DESKTOP_WEBP;
                const optSrc = isDefaultBundledHero0
                  ? HERO_SLIDE_0_DESKTOP_WEBP
                  : optimizeImageUrl(effectiveRawSrc, { width: 960 });
                const slideSrcSet = isDefaultBundledHero0
                  ? `${HERO_SLIDE_0_MOBILE_WEBP} 640w, ${HERO_SLIDE_0_DESKTOP_WEBP} 960w`
                  : effectiveRawSrc &&
                    !effectiveRawSrc.startsWith('data:') &&
                    !effectiveRawSrc.startsWith('blob:')
                    ? `${optimizeImageUrl(effectiveRawSrc, { width: 480, quality: 72 })} 480w, ${optimizeImageUrl(effectiveRawSrc, { width: 640, quality: 74 })} 640w, ${optimizeImageUrl(effectiveRawSrc, { width: 960, quality: 76 })} 960w`
                    : undefined;
                return (
                  <div
                    key={slide.id || idx}
                    className="relative w-full h-full shrink-0 overflow-hidden"
                  >
                    <img
                      src={optSrc}
                      srcSet={slideSrcSet}
                      sizes="(max-width: 1024px) 100vw, 50vw"
                      width={960}
                      height={540}
                      alt={slide.imageAlt || slide.title}
                      loading={idx === 0 ? 'eager' : 'lazy'}
                      decoding={idx === 0 ? 'sync' : 'async'}
                      fetchPriority={idx === 0 ? 'high' : 'low'}
                      onError={(e) => {
                        const imgEl = e.currentTarget;
                        if (imgEl.dataset.fallbackApplied === '1') return;
                        imgEl.dataset.fallbackApplied = '1';
                        if (rawSrc && rawSrc !== bundledFallback && !failedHeroSlideSrcs[rawSrc]) {
                          setFailedHeroSlideSrcs(prev => ({ ...prev, [rawSrc]: true }));
                        }
                      }}
                      className="w-full h-full object-cover object-center select-none [backface-visibility:hidden] [transform:translateZ(0)]"
                    />
                    <div className="absolute inset-0 bg-gradient-to-r from-[#0B1F3A]/92 via-[#0B1F3A]/72 to-[#0B1F3A]/20" />
                  </div>
                );
              })}
            </div>

            {/* Active Slide Copy & CTA Overlay */}
            <div className="relative z-10 h-full flex flex-col justify-between p-5 sm:p-7 max-w-xl">
              <div className="space-y-2.5 sm:space-y-3">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-amber-400/15 border border-amber-300/30 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                  <Award className="w-3 h-3 text-amber-400 shrink-0" />
                  <span>{isFirstDefaultSlideCopy ? t('heroBadge') : activeSlide.eyebrow}</span>
                </div>

                <h1 className="text-2xl sm:text-3xl xl:text-[32px] font-black tracking-tight text-white leading-[1.15] drop-shadow-xs">
                  {isFirstDefaultSlideCopy ? (
                    <>
                      <EditableText contentKey="homepage.heroHeadline" defaultText={t('heroTitle1')} />{' '}
                      <span className="text-amber-400">
                        <EditableText contentKey="homepage.heroHeadlineGradient" defaultText={t('heroTitleGradient')} />
                      </span>{' '}
                      <EditableText contentKey="homepage.heroHeadlineSuffix" defaultText={t('heroTitle2')} />
                    </>
                  ) : (
                    <>
                      {activeSlide.title}{' '}
                      <span className="text-amber-400">{activeSlide.highlight}</span>{' '}
                      {activeSlide.suffix}
                    </>
                  )}
                </h1>

                <p className="text-xs sm:text-sm text-slate-200 leading-relaxed max-w-lg line-clamp-2">
                  {isFirstDefaultSlideCopy ? (
                    <EditableText contentKey="homepage.heroSubheadline" defaultText={t('heroSubtitle')} />
                  ) : (
                    activeSlide.subtitle
                  )}
                </p>
              </div>
            </div>
          </div>

          {/* TradeWheel-Style 3-Button Dark Action Bar (Find Buyers | Premium Services | Find Suppliers) */}
          <div className="grid grid-cols-3 rounded-xl overflow-hidden border border-slate-800 bg-[#1E293B] shadow-2xs">
            <button
              type="button"
              onClick={() => onNavigate?.('BUY_LEADS')}
              className="py-2.5 px-2 sm:px-3 text-center text-[11px] sm:text-xs font-bold text-white hover:bg-slate-700/80 transition-colors cursor-pointer flex items-center justify-center gap-1.5 border-r border-slate-700/80 truncate"
            >
              <FileText className="w-3.5 h-3.5 text-amber-400 shrink-0 hidden sm:inline" />
              <span className="truncate">Find Buyers</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate?.('PREMIUM_SERVICES')}
              className="py-2.5 px-1.5 sm:px-3 text-center text-[11px] sm:text-xs font-extrabold text-white bg-[#EA580C] hover:bg-[#C2410C] transition-colors cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <Award className="w-3.5 h-3.5 text-amber-200 shrink-0 hidden sm:inline" />
              <span className="sm:hidden">Plans &amp; Offers</span>
              <span className="hidden sm:inline">Premium Services</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate?.('SUPPLIERS_DIRECTORY')}
              className="py-2.5 px-2 sm:px-3 text-center text-[11px] sm:text-xs font-bold text-white hover:bg-slate-700/80 transition-colors cursor-pointer flex items-center justify-center gap-1.5 border-l border-slate-700/80 truncate"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0 hidden sm:inline" />
              <span className="truncate">Find Suppliers</span>
            </button>
          </div>

          {/* Smooth Horizontal Sliding Category Icon Strip (TradeWheel Style) */}
          <div className="bg-white border border-slate-200/90 rounded-xl px-2 py-2.5 shadow-2xs overflow-x-auto no-scrollbar">
            <div className="flex items-center justify-between gap-1 min-w-max sm:min-w-0 sm:grid sm:grid-cols-6">
              {orderedCategories.slice(0, 6).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    onSearch('', cat.name, 'PRODUCTS');
                    onNavigate?.('PRODUCT_DIRECTORY');
                  }}
                  className="px-2.5 py-1.5 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer flex flex-col items-center justify-center gap-1.5 text-center group min-w-[92px] sm:min-w-0"
                >
                  <div className="w-9 h-9 rounded-lg bg-slate-50 group-hover:bg-[#EA580C]/10 border border-slate-200/80 group-hover:border-[#EA580C]/30 flex items-center justify-center text-[#0F294D] group-hover:text-[#EA580C] transition-colors shrink-0">
                    <CategoryIcon
                      icon={cat.icon}
                      categoryName={cat.name}
                      className="w-4 h-4"
                    />
                  </div>
                  <span className="text-[11px] font-semibold text-slate-700 group-hover:text-[#0F294D] line-clamp-1 max-w-[110px]">
                    {tText(cat.name)}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
        )}

        {/* COLUMN 3: RIGHT ACCOUNT & "TELL US WHAT YOU NEED" QUICK RFQ DESK */}
        {showQuickRfq && (
        <div
          style={colPositionStyle('quickRfq')}
          className="order-4 lg:order-none lg:col-span-3 flex flex-col gap-3"
        >
          {/* Account Welcome Card */}
          <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200 space-y-3">
            {effectiveUser ? (
              <>
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-lg bg-[#0F294D] text-white font-black text-sm flex items-center justify-center shrink-0">
                    {(effectiveUser.name || 'TH').slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-black text-slate-900 truncate">
                      {effectiveUser.name}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {effectiveUser.companyName || effectiveUser.role || 'Verified Trade Member'}
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onNavigate?.('DASHBOARD')}
                    className="px-2.5 py-2 rounded-lg bg-[#0F294D] hover:bg-blue-900 text-white text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap text-center"
                  >
                    Dashboard
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate?.('POST_SELL_OFFER')}
                    className="px-2.5 py-2 rounded-lg bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap text-center"
                  >
                    Sell Product
                  </button>
                </div>
              </>
            ) : (
              <>
                <div>
                  <div className="text-xs font-black text-[#0F294D]">
                    Welcome to Trade Heaven
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Access supplier listings, RFQs with provenance labels &amp; wholesale prices.
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (onOpenRegisterFree) onOpenRegisterFree();
                      else triggerRegistrationModal();
                    }}
                    className="px-3 py-2 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <UserPlus className="w-3.5 h-3.5 shrink-0" />
                    <span>Join Free</span>
                  </button>
                  <button
                    type="button"
                    onClick={triggerLoginModal}
                    className="px-3 py-2 rounded-lg bg-white hover:bg-slate-100 text-[#0F294D] border border-slate-300 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <LogIn className="w-3.5 h-3.5 shrink-0" />
                    <span>Sign In</span>
                  </button>
                </div>
              </>
            )}
          </div>

          {/* Quick RFQ Mini-Widget */}
          <form
            onSubmit={handleQuickRfqMiniSubmit}
            className="flex-1 p-4 rounded-xl bg-white border border-slate-200 flex flex-col justify-between gap-3"
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                <div>
                  <div className="text-xs font-black text-[#0F294D]">
                    Tell Us What You Need
                  </div>
                  <div className="text-[10px] text-slate-500">
                    Receive supplier quotes when real suppliers respond
                  </div>
                </div>
                <PlusCircle className="w-4 h-4 text-[#EA580C] shrink-0" />
              </div>

              <div>
                <label
                  htmlFor="quick-rfq-product-input"
                  className="block text-[11px] font-semibold text-slate-600 mb-1"
                >
                  Product / Material Name
                </label>
                <input
                  id="quick-rfq-product-input"
                  name="quickRfqProduct"
                  type="text"
                  value={quickRfqProduct}
                  onChange={e => setQuickRfqProduct(e.target.value)}
                  placeholder="e.g., 1121 Basmati Rice, Steel Coil..."
                  className="w-full px-2.5 py-2 rounded-lg bg-slate-50 border border-slate-200 focus:bg-white focus:border-[#0F294D] text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label
                    htmlFor="quick-rfq-qty-input"
                    className="block text-[11px] font-semibold text-slate-600 mb-1"
                  >
                    Quantity
                  </label>
                  <input
                    id="quick-rfq-qty-input"
                    name="quickRfqQty"
                    type="number"
                    min="1"
                    value={quickRfqQty}
                    onChange={e => setQuickRfqQty(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg bg-slate-50 border border-slate-200 focus:bg-white focus:border-[#0F294D] text-xs text-slate-900 tabular-nums focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="quick-rfq-unit-select"
                    className="block text-[11px] font-semibold text-slate-600 mb-1"
                  >
                    Unit
                  </label>
                  <select
                    id="quick-rfq-unit-select"
                    name="quickRfqUnit"
                    value={quickRfqUnit}
                    onChange={e => setQuickRfqUnit(e.target.value)}
                    className="w-full px-2 py-2 rounded-lg bg-slate-50 border border-slate-200 focus:bg-white focus:border-[#0F294D] text-xs text-slate-900 focus:outline-none cursor-pointer"
                  >
                    <option value="Units">Units</option>
                    <option value="MT">Metric Tons</option>
                    <option value="KG">Kilograms</option>
                    <option value="Containers">Containers</option>
                    <option value="Pieces">Pieces</option>
                    <option value="Liters">Liters</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              <button
                type="submit"
                className="w-full py-2.5 px-3 rounded-lg bg-[#0F294D] hover:bg-blue-900 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Get Free Factory Quotes</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
              </button>

              <div className="pt-2 border-t border-slate-100 space-y-1 text-[11px] text-slate-600">
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span className="truncate">Direct Manufacturer Matchmaking</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span className="truncate">Zero Middleman Commission</span>
                </div>
              </div>
            </div>
          </form>
        </div>
        )}
      </div>
        );
      })()}
    </section>
  );
};
