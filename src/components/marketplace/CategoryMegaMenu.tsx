import React from 'react';
import { CATEGORIES_TREE } from '../../data/coreLightData';
import { getCatalogTradeMetrics } from '../../data/catalogLoader';
import { useSiteContent } from '../../context/SiteContentContext';
import { useLanguage } from '../../context/LanguageContext';
import { SafeImage } from '../common/SafeImage';
import { ActiveView } from '../../types';
import { DEFAULT_SITE_SECTION_LAYOUTS } from '../../data/defaultSiteContent';
import { mergeHomepageDisplayConfig, getResponsiveGridColsClass } from '../../utils/gridLayoutUtils';
import { 
  Cpu, 
  Radio, 
  FlaskConical, 
  Scissors, 
  Wheat, 
  Stethoscope, 
  Sun, 
  Box, 
  Car,
  ChevronRight,
  Layers,
  ArrowRight,
  Edit3,
  Package,
  Building2,
  FileText,
  ShieldCheck,
  CheckCircle2,
  ArrowUpDown,
  Armchair,
  Heart,
  Wind,
  Home,
  Trees,
  Laptop,
  Zap,
  Wrench,
  Sprout,
  UtensilsCrossed,
  Beef,
  Fish,
  Wine,
  GlassWater,
  Flower2,
  Printer,
  Cog,
  Anchor,
  Shield,
  Pickaxe,
  Fuel,
  Snowflake,
  CircleDot,
  Hammer,
  Plane,
  Coins,
  Music,
  Dumbbell,
  Gem,
  Gift,
  Briefcase,
  Dog,
  Camera,
  Shirt
} from 'lucide-react';

interface Props {
  selectedCategory: string | null;
  onSelectCategory: (catName: string) => void;
  onNavigateToCategory?: (catName: string, subcategory?: string) => void;
  onNavigateToSuppliers?: (sectorName?: string) => void;
  onNavigateToRfqs?: (categoryName?: string) => void;
  onNavigate?: (view: ActiveView) => void;
  onOpenCreateRfq?: () => void;
}

export const CategoryMegaMenu: React.FC<Props> = ({ 
  selectedCategory, 
  onSelectCategory,
  onNavigateToCategory,
  onNavigateToSuppliers,
  onNavigateToRfqs,
  onNavigate,
  onOpenCreateRfq
}) => {
  const { siteContent, isLiveEditMode, openQuickEdit, currentUser, isUserAuthorized } = useSiteContent();
  const { t, tText } = useLanguage();
  const auth = isUserAuthorized(currentUser);
  const isAdmin = auth.isAuthorized;

  const getCategoryIcon = (iconName: string) => {
    switch (iconName) {
      case 'Cpu': return <Cpu className="w-4 h-4 text-blue-600" />;
      case 'Car': return <Car className="w-4 h-4 text-rose-600" />;
      case 'Radio': return <Radio className="w-4 h-4 text-emerald-600" />;
      case 'FlaskConical': return <FlaskConical className="w-4 h-4 text-amber-600" />;
      case 'Scissors': return <Scissors className="w-4 h-4 text-purple-600" />;
      case 'Wheat': return <Wheat className="w-4 h-4 text-yellow-600" />;
      case 'Stethoscope': return <Stethoscope className="w-4 h-4 text-teal-600" />;
      case 'Sun': return <Sun className="w-4 h-4 text-amber-500" />;
      case 'Box': return <Box className="w-4 h-4 text-indigo-600" />;
      case 'Building2': return <Building2 className="w-4 h-4 text-amber-700" />;
      case 'Layers': return <Layers className="w-4 h-4 text-cyan-600" />;
      case 'ArrowUpDown': return <ArrowUpDown className="w-4 h-4 text-sky-600" />;
      case 'Armchair': return <Armchair className="w-4 h-4 text-rose-700" />;
      case 'Heart': return <Heart className="w-4 h-4 text-rose-600" />;
      case 'Wind': return <Wind className="w-4 h-4 text-blue-500" />;
      case 'Home': return <Home className="w-4 h-4 text-teal-700" />;
      case 'Package': return <Package className="w-4 h-4 text-amber-800" />;
      case 'Trees': return <Trees className="w-4 h-4 text-emerald-700" />;
      case 'Laptop': return <Laptop className="w-4 h-4 text-slate-700" />;
      case 'Zap': return <Zap className="w-4 h-4 text-yellow-500" />;
      case 'Wrench': return <Wrench className="w-4 h-4 text-stone-600" />;
      case 'Sprout': return <Sprout className="w-4 h-4 text-lime-600" />;
      case 'UtensilsCrossed': return <UtensilsCrossed className="w-4 h-4 text-orange-600" />;
      case 'Beef': return <Beef className="w-4 h-4 text-red-600" />;
      case 'Fish': return <Fish className="w-4 h-4 text-cyan-500" />;
      case 'Wine': return <Wine className="w-4 h-4 text-red-700" />;
      case 'GlassWater': return <GlassWater className="w-4 h-4 text-blue-400" />;
      case 'Flower2': return <Flower2 className="w-4 h-4 text-pink-600" />;
      case 'Printer': return <Printer className="w-4 h-4 text-indigo-600" />;
      case 'Cog': return <Cog className="w-4 h-4 text-slate-600" />;
      case 'Anchor': return <Anchor className="w-4 h-4 text-cyan-700" />;
      case 'Shield': return <Shield className="w-4 h-4 text-blue-700" />;
      case 'Pickaxe': return <Pickaxe className="w-4 h-4 text-amber-700" />;
      case 'Fuel': return <Fuel className="w-4 h-4 text-orange-600" />;
      case 'Snowflake': return <Snowflake className="w-4 h-4 text-sky-500" />;
      case 'CircleDot': return <CircleDot className="w-4 h-4 text-rose-600" />;
      case 'Hammer': return <Hammer className="w-4 h-4 text-amber-800" />;
      case 'Plane': return <Plane className="w-4 h-4 text-blue-600" />;
      case 'Coins': return <Coins className="w-4 h-4 text-amber-600" />;
      case 'Music': return <Music className="w-4 h-4 text-indigo-600" />;
      case 'Dumbbell': return <Dumbbell className="w-4 h-4 text-emerald-600" />;
      case 'Gem': return <Gem className="w-4 h-4 text-rose-500" />;
      case 'Gift': return <Gift className="w-4 h-4 text-pink-600" />;
      case 'Briefcase': return <Briefcase className="w-4 h-4 text-amber-800" />;
      case 'Dog': return <Dog className="w-4 h-4 text-orange-600" />;
      case 'Camera': return <Camera className="w-4 h-4 text-cyan-600" />;
      case 'Shirt': return <Shirt className="w-4 h-4 text-violet-600" />;
      default: return <Box className="w-4 h-4 text-blue-600" />;
    }
  };

  const hp = siteContent?.homepage;
  const displayConfig = React.useMemo(
    () => mergeHomepageDisplayConfig(siteContent?.homepageDisplayConfig),
    [siteContent?.homepageDisplayConfig]
  );
  const categoryLayout = displayConfig.sectionLayouts?.categoryShowcase || DEFAULT_SITE_SECTION_LAYOUTS.categoryShowcase;
  const [showAllCategories, setShowAllCategories] = React.useState(false);

  // Single canonical taxonomy: CATEGORIES_TREE (same list/count as the hero
  // sidebar). CMS categoriesList entries are featured overrides for matching
  // tree categories (by id, exact name, or the legacy cat-1..cat-9 aliases),
  // shown first — not a separate 10-category pool that contradicted the hero.
  const allCategoriesPool = React.useMemo(() => {
    const alias: Record<string, string> = {
      'cat-leather-belts': 'cat-leather-belts-goods',
      'cat-1': 'cat-machinery',
      'cat-2': 'cat-automotive',
      'cat-3': 'cat-electronics',
      'cat-4': 'cat-chemicals',
      'cat-5': 'cat-textiles-apparel-footwear',
      'cat-6': 'cat-renewable',
      'cat-7': 'cat-farm-products',
      'cat-8': 'cat-medical',
      'cat-9': 'cat-builders-hardware',
    };
    const cms = hp?.categoriesList || [];
    const overrideByTreeId = new Map<string, (typeof cms)[number]>();
    cms.forEach(c => overrideByTreeId.set(alias[c.id] || c.id, c));
    const tree = (CATEGORIES_TREE || []).map(c => {
      const o = overrideByTreeId.get(c.id) || cms.find(x => x.name === c.name);
      return {
        id: c.id,
        name: o?.name || c.name,
        description: o?.description || (c.subcategories || []).join(', '),
        subcategories: c.subcategories || [],
        iconName: o?.iconName || c.icon,
        image: o?.image || (c as any).image || 'https://tradeheaven.net/assets/deterministic/welder-20270101.svg',
        badge: o?.badge || '',
        // Never surface the tree's unverified supplier/RFQ counts.
        productCount: o?.productCount || 'Browse listings',
        featured: Boolean(o),
      };
    });
    return [...tree.filter(c => c.featured), ...tree.filter(c => !c.featured)];
  }, [hp?.categoriesList]);

  const visibleCategoriesPool = React.useMemo(() => {
    const hiddenSet = new Set(displayConfig.hiddenCategoryIds || []);
    const visible = allCategoriesPool.filter(c => !hiddenSet.has(c.id));
    const pinnedIds = displayConfig.pinnedCategoryIds || [];
    if (pinnedIds.length > 0) {
      const byId = new Map(visible.map(c => [c.id, c]));
      const pinned = pinnedIds.map(id => byId.get(id)).filter(Boolean) as typeof visible;
      const pinnedSet = new Set(pinned.map(c => c.id));
      return [...pinned, ...visible.filter(c => !pinnedSet.has(c.id))];
    }
    return visible;
  }, [allCategoriesPool, displayConfig.hiddenCategoryIds, displayConfig.pinnedCategoryIds]);

  const maxCategoriesCount = Math.max(
    1,
    categoryLayout.autoSyncCount
      ? categoryLayout.columns * categoryLayout.rows
      : categoryLayout.itemCount || 12
  );
  const categoriesToRender = showAllCategories
    ? visibleCategoriesPool
    : visibleCategoriesPool.slice(0, maxCategoriesCount);

  const handleCategoryClick = (catName: string) => {
    if (onNavigateToCategory) {
      onNavigateToCategory(catName);
    } else {
      onSelectCategory(catName);
      if (onNavigate) {
        onNavigate('PRODUCT_DIRECTORY');
      }
    }
  };

  const handleSubcategoryClick = (catName: string, subcategory: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (onNavigateToCategory) {
      onNavigateToCategory(catName, subcategory);
    } else if (onNavigate) {
      onNavigate('PRODUCT_DIRECTORY');
    }
  };

  const handleSuppliersClick = (catName: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (onNavigateToSuppliers) {
      onNavigateToSuppliers(catName);
    } else if (onNavigate) {
      onNavigate('SUPPLIERS_DIRECTORY');
    }
  };

  const handleRfqsClick = (catName: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (onNavigateToRfqs) {
      onNavigateToRfqs(catName);
    } else if (onOpenCreateRfq) {
      onOpenCreateRfq();
    } else if (onNavigate) {
      onNavigate('BUY_LEADS');
    }
  };

  return (
    <div id="category-mega-menu" className="relative bg-white border border-slate-200 rounded-3xl p-5 sm:p-7 shadow-sm group">
      {/* Section Header with Direct Navigation Actions (No overlapping absolute button) */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-200 mb-5">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-800 text-[11px] font-bold border border-blue-200 mb-1.5">
            <Layers className="w-3.5 h-3.5 text-blue-600" />
            <span>{t('categoriesHeading')}</span>
          </div>
          <h2 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2">
            {hp.featuredCategoriesHeading ? tText(hp.featuredCategoriesHeading) : t('categoriesSubheading')}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 max-w-2xl">
            {hp.featuredCategoriesSubheading ? tText(hp.featuredCategoriesSubheading) : 'Browse audited manufacturing suppliers by specialized industry vertical, explore verified catalog items, or source factory quotations.'}
          </p>
        </div>

        {/* Quick Top Links */}
        <div className="flex items-center flex-wrap gap-2 shrink-0">
          {isAdmin && isLiveEditMode && (
            <button
              id="btn-edit-categories"
              type="button"
              onClick={() => openQuickEdit('CATEGORIES')}
              className="px-3.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black flex items-center gap-1.5 shadow-xs transition-all cursor-pointer whitespace-nowrap"
            >
              <Edit3 className="w-3.5 h-3.5 shrink-0" />
              <span>Edit Categories</span>
            </button>
          )}

          {selectedCategory && (
            <button
              id="btn-clear-category-filter"
              type="button"
              onClick={() => onSelectCategory('')}
              className="text-xs text-blue-600 hover:text-blue-800 font-bold transition-colors bg-blue-50 px-3 py-1.5 rounded-xl border border-blue-200 shrink-0 cursor-pointer flex items-center gap-1 whitespace-nowrap"
            >
              <span>{t('allCategories')} ({tText(selectedCategory)})</span>
              <span className="text-blue-400">×</span>
            </button>
          )}

          <button
            id="btn-nav-all-products"
            type="button"
            onClick={() => onNavigate ? onNavigate('PRODUCT_DIRECTORY') : handleCategoryClick('')}
            className="text-xs font-bold text-slate-700 hover:text-blue-600 bg-slate-50 hover:bg-blue-50 px-3 py-1.5 rounded-xl border border-slate-200 hover:border-blue-200 transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs whitespace-nowrap"
          >
            <Package className="w-3.5 h-3.5 text-blue-600 shrink-0" />
            <span>{t('viewAllProducts')}</span>
            <ArrowRight className="w-3 h-3 text-slate-400 shrink-0" />
          </button>

          <button
            id="btn-nav-all-suppliers"
            type="button"
            onClick={() => onNavigate ? onNavigate('SUPPLIERS_DIRECTORY') : onNavigateToSuppliers?.()}
            className="text-xs font-bold text-slate-700 hover:text-emerald-600 bg-slate-50 hover:bg-emerald-50 px-3 py-1.5 rounded-xl border border-slate-200 hover:border-emerald-200 transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs whitespace-nowrap"
          >
            <Building2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>{t('fullSupplierDirectory')}</span>
            <ArrowRight className="w-3 h-3 text-slate-400 shrink-0" />
          </button>
        </div>
      </div>

      {/* Main Categories Grid (CMS Configurable Responsive Columns) */}
      <div className={`grid ${getResponsiveGridColsClass(categoryLayout.columns)} gap-4 sm:gap-5`}>
        {categoriesToRender.map(cat => {
          const isSelected = selectedCategory === cat.name;
          const lowerName = `${cat.id || ''} ${cat.name || ''}`.toLowerCase();
          const verifiedFallbackImage =
            cat.id === 'cat-1' || lowerName.includes('machinery') || lowerName.includes('industrial')
              ? 'https://tradeheaven.net/assets/deterministic/welder-20270101.svg'
              : cat.id === 'cat-2' || lowerName.includes('automotive') || lowerName.includes('vehicle')
              ? 'https://tradeheaven.net/assets/deterministic/tires-20270101.svg'
              : cat.id === 'cat-3' || lowerName.includes('electronic') || lowerName.includes('semiconductor')
              ? 'https://tradeheaven.net/assets/uploads/auto-custom-flexible-rigid-pcb-manufactur-3f7a53a1ddd2.jpg'
              : cat.id === 'cat-4' || lowerName.includes('chemical') || lowerName.includes('polymer')
              ? 'https://tradeheaven.net/assets/deterministic/caustic-20270101.svg'
              : cat.id === 'cat-5' || lowerName.includes('textile') || lowerName.includes('garment') || lowerName.includes('apparel')
              ? 'https://tradeheaven.net/assets/uploads/auto-100-cotton-fabric-textiles-twill-bru-856b4a2e8678.jpg'
              : cat.id === 'cat-6' || lowerName.includes('renewable') || lowerName.includes('solar') || lowerName.includes('energy')
              ? 'https://tradeheaven.net/assets/deterministic/lithium-20270101.svg'
              : cat.id === 'cat-7' || lowerName.includes('agricult') || lowerName.includes('agro') || lowerName.includes('food')
              ? 'https://tradeheaven.net/assets/deterministic/cashew-20270101.svg'
              : cat.id === 'cat-8' || lowerName.includes('medical') || lowerName.includes('health') || lowerName.includes('diagnostic')
              ? 'https://tradeheaven.net/assets/uploads/auto-medical-healthcare-export-8f5556a445b5.jpg'
              : cat.id === 'cat-9' || lowerName.includes('building') || lowerName.includes('construction')
              ? 'https://tradeheaven.net/assets/deterministic/cement-20270101.svg'
              : lowerName.includes('leather') || lowerName.includes('belt')
              ? 'https://tradeheaven.net/assets/deterministic/leather-20270101.svg'
              : 'https://tradeheaven.net/assets/deterministic/welder-20270101.svg';

          const rawImg = String(cat.image || '').trim();
          const isKnownStaleMissing =
            !rawImg ||
            /\/assets\/uploads\/(?:trade-heaven-(?:industrial-machinery|automotive-motorcycle|electronics-semiconductors|chemicals-raw|textiles-garments|renewable-energy|agriculture-agro|medical-aesthetic|building-construction)|auto-(?:high-precision-5-axis|automotive-electric|electronics-semiconductors|chemicals-allied|renewable-energy|agriculture-agro|disposable-nitrile|building-construction|industrial-machinery|apparel-textiles|medical-aesthetic)|cat-automotive-motorcycle)/i.test(rawImg);
          const catImage = isKnownStaleMissing || /\/category-[a-z-]+\.jpg/.test(rawImg) ? verifiedFallbackImage : rawImg;
          
          // Parse subcategories into array
          const rawSubcats = (cat as any).subcategories && Array.isArray((cat as any).subcategories) && (cat as any).subcategories.length > 0
            ? (cat as any).subcategories
            : (cat.description || '').split(',').map((s: string) => s.trim().replace(/[.;]+$/g, '')).filter(Boolean);

          const subcategoriesList: string[] = rawSubcats.slice(0, 4).map((s: string) => String(s || '').trim().replace(/[.;]+$/g, ''));

          return (
            <div
              key={cat.id}
              id={`category-card-${cat.id}`}
              onClick={() => handleCategoryClick(cat.name)}
              className={`relative overflow-hidden rounded-2xl border transition-all duration-200 flex flex-col justify-between p-4 sm:p-5 cursor-pointer group hover:-translate-y-0.5 ${
                isSelected
                  ? 'bg-blue-50/90 border-blue-500 shadow-md ring-2 ring-blue-500/20'
                  : 'bg-white border-slate-200/90 hover:border-[#0F294D] hover:shadow-md'
              }`}
            >
              <div className="space-y-3.5">
                {/* Header Row: Crisp Real Sector Photo + Unobstructed Title & Metadata */}
                <div className="flex items-start gap-3.5">
                  <div className="w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-xl overflow-hidden shrink-0 bg-slate-100 border border-slate-200 relative shadow-2xs">
                    <SafeImage 
                      src={catImage} 
                      fallbackSrc={verifiedFallbackImage}
                      alt={tText(cat.name)} 
                      productTitle={cat.name}
                      category={cat.name}
                      productId={cat.id}
                      type="category"
                      isThumbnail={true}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full"
                      imgClassName="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  </div>

                  {/* Category Info */}
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200/70">
                        <span className="shrink-0">{getCategoryIcon(cat.iconName || 'Box')}</span>
                        <span>{cat.productCount}</span>
                      </span>
                      {cat.badge && (
                        <span className="text-[10px] font-bold text-emerald-800 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200/60 inline-flex items-center gap-0.5">
                          <CheckCircle2 className="w-2.5 h-2.5 text-emerald-600 shrink-0" />
                          <span>{tText(cat.badge)}</span>
                        </span>
                      )}
                    </div>
                    
                    <h3 className="font-black text-sm sm:text-[15px] text-[#0F294D] group-hover:text-[#EA580C] transition-colors leading-snug line-clamp-2">
                      {tText(cat.name)}
                    </h3>
                    
                    <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                      {tText(cat.description)}
                    </p>
                  </div>
                </div>

                {/* Clickable Subcategory Tags / Links */}
                {subcategoriesList.length > 0 && (
                  <div className="pt-3 border-t border-slate-100">
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                      <span>Top Subcategories</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {subcategoriesList.map((sub, idx) => {
                        const m = (getCatalogTradeMetrics() || []).find(
                          item => item.subcategory.toLowerCase() === sub.toLowerCase() || item.main_category.toLowerCase() === cat.name.toLowerCase()
                        );
                        return (
                          <button
                            key={idx}
                            id={`subcat-btn-${cat.id}-${idx}`}
                            type="button"
                            onClick={(e) => handleSubcategoryClick(cat.name, sub, e)}
                            className="px-2.5 py-1 rounded-lg bg-slate-50 hover:bg-blue-50 hover:text-[#0F294D] text-[11px] font-medium text-slate-700 border border-slate-200/80 hover:border-blue-300 transition-colors cursor-pointer inline-flex items-center gap-1 max-w-full"
                            title={m ? `${m.total_verified_suppliers} Suppliers | ${m.total_buying_leads_rfqs} Live RFQs | ${m.growth_trend}` : `Search ${sub} products`}
                          >
                            <span className="truncate">{sub}</span>
                            {m && (
                              <span className="text-[10px] font-mono text-emerald-700 font-bold bg-emerald-50 px-1 rounded shrink-0">
                                {m.total_verified_suppliers}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Action Bar at Bottom of Card — Non-Overlapping Wrapping Flex & Distinct Primary CTA */}
              <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <button
                  id={`cat-products-link-${cat.id}`}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleCategoryClick(cat.name);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#0F294D] group-hover:bg-[#EA580C] text-white text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shadow-2xs"
                >
                  <Package className="w-3.5 h-3.5 shrink-0" />
                  <span>View Products</span>
                  <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform shrink-0" />
                </button>

                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    id={`cat-suppliers-link-${cat.id}`}
                    type="button"
                    onClick={(e) => handleSuppliersClick(cat.name, e)}
                    className="text-[11px] font-semibold text-slate-700 hover:text-emerald-700 bg-slate-50 hover:bg-emerald-50 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:border-emerald-200 transition-colors inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    title={`View manufacturers for ${cat.name}`}
                  >
                    <Building2 className="w-3 h-3 text-emerald-600 shrink-0" />
                    <span>Factories</span>
                  </button>

                  <button
                    id={`cat-rfqs-link-${cat.id}`}
                    type="button"
                    onClick={(e) => handleRfqsClick(cat.name, e)}
                    className="text-[11px] font-semibold text-slate-700 hover:text-amber-700 bg-slate-50 hover:bg-amber-50 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:border-amber-200 transition-colors inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    title={`View live buy leads or post RFQ for ${cat.name}`}
                  >
                    <FileText className="w-3 h-3 text-amber-600 shrink-0" />
                    <span>RFQs</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {visibleCategoriesPool.length > maxCategoriesCount && (
        <div className="mt-4 flex justify-center">
          <button
            type="button"
            onClick={() => setShowAllCategories(prev => !prev)}
            className="px-4 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-bold text-slate-700 transition-colors cursor-pointer"
          >
            {showAllCategories
              ? `Show Top ${maxCategoriesCount} Categories`
              : `Show All ${visibleCategoriesPool.length} Categories`}
          </button>
        </div>
      )}

      {/* Sourcing Bottom Banner with Direct Action Links */}
      <div className="mt-6 p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 text-white flex flex-col sm:flex-row items-center justify-between gap-4 shadow-md">
        <div className="flex items-center gap-3 text-left w-full sm:w-auto">
          <div className="w-10 h-10 rounded-xl bg-blue-500/20 border border-blue-400/30 flex items-center justify-center shrink-0 text-blue-400">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs sm:text-sm font-bold text-white flex items-center gap-2">
              <span>Looking for custom OEM/ODM production across these industrial sectors?</span>
            </div>
            <p className="text-[11px] text-slate-300 mt-0.5">
              Submit your detailed specification once to receive direct factory quotations, MOQ terms, and supplier-confirmed lead times.
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full sm:w-auto shrink-0 sm:justify-end">
          <button
            id="category-menu-post-rfq-btn"
            type="button"
            onClick={() => onOpenCreateRfq ? onOpenCreateRfq() : (onNavigate ? onNavigate('RFQ_HUB') : null)}
            className="w-full sm:w-auto justify-center px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black transition-all shadow-sm flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Post Free Sourcing RFQ</span>
          </button>
          <button
            id="category-menu-view-suppliers-btn"
            type="button"
            onClick={() => onNavigate ? onNavigate('SUPPLIERS_DIRECTORY') : null}
            className="w-full sm:w-auto justify-center px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition-all border border-white/20 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>Verified Factories</span>
          </button>
        </div>
      </div>

    </div>
  );
};
