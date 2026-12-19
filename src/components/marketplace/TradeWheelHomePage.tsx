import React from 'react';
import { Product, Currency, RfqRequirement, ActiveView, AuthUser } from '../../types';
import { getCatalogRfqs } from '../../data/catalogLoader';
import { HeroSection } from './HeroSection';
import { TradeWheelHomePageBelowFold } from './TradeWheelHomePageBelowFold';
import { useSiteContent } from '../../context/SiteContentContext';

interface Props {
  products: Product[];
  rfqs?: RfqRequirement[];
  selectedCurrency: Currency;
  onSelectProduct: (product: Product) => void;
  onOpenStorefront: (companyId: string) => void;
  onContactSupplier: (product: Product) => void;
  onOpenCreateRfq: () => void;
  onNavigate: (view: ActiveView) => void;
  onOpenLiveTool: (tool: 'incoterms' | 'rfq_checker' | 'api_sandbox') => void;
  onSelectRfq?: (rfq: RfqRequirement) => void;
  onNavigateToCategory?: (catName: string, subcategory?: string) => void;
  onNavigateToSuppliers?: (sectorName?: string) => void;
  onNavigateToBuyers?: (query?: string) => void;
  onNavigateToRfqs?: (categoryName?: string) => void;
  isLoadingProducts?: boolean;
  currentUser?: AuthUser | null;
  onOpenRegisterFree?: () => void;
  onSelectCountry?: (countryId: string) => void;
}

export const TradeWheelHomePage: React.FC<Props> = (props) => {
  const {
    products,
    rfqs = [],
    selectedCurrency,
    onSelectProduct,
    onOpenStorefront,
    onOpenCreateRfq,
    onNavigate,
    onOpenLiveTool,
    onSelectRfq,
    onNavigateToCategory,
    onNavigateToSuppliers,
    onNavigateToBuyers,
    onNavigateToRfqs,
    onOpenRegisterFree
  } = props;

  const { siteContent } = useSiteContent();
  const displayCfg = siteContent?.homepageDisplayConfig;
  const heroVisible = displayCfg?.sectionVisibility?.hero !== false;
  const heroOrderIndex = React.useMemo(() => {
    const order = displayCfg?.sectionOrder;
    if (!Array.isArray(order)) return 0;
    const idx = order.indexOf('hero');
    return idx >= 0 ? idx : 0;
  }, [displayCfg?.sectionOrder]);

  const rawRfqsSource = React.useMemo(
    () => (rfqs && rfqs.length > 0 ? rfqs : getCatalogRfqs()),
    [rfqs]
  );

  const handleHeroSearch = React.useCallback(
    (query: string, category: string, targetMode?: 'PRODUCTS' | 'RFQS' | 'SUPPLIERS' | 'BUYERS') => {
      if (targetMode === 'SUPPLIERS' && onNavigateToSuppliers) {
        onNavigateToSuppliers(query);
      } else if (targetMode === 'BUYERS' && onNavigateToBuyers) {
        onNavigateToBuyers(query);
      } else if (targetMode === 'RFQS' && onNavigateToRfqs) {
        onNavigateToRfqs(query);
      } else if (onNavigateToCategory) {
        onNavigateToCategory(category || 'ALL', query);
      }
    },
    [onNavigateToCategory, onNavigateToRfqs, onNavigateToSuppliers, onNavigateToBuyers]
  );

  return (
    <div id="tradewheel-homepage-root" className="flex flex-col gap-6 sm:gap-8 pb-20 md:pb-4">
      {/* 1. TRADEWHEEL-STYLE 3-COLUMN PORTAL HERO & OMNIBAR */}
      {heroVisible && (
        <div style={{ order: heroOrderIndex }}>
          <HeroSection
            onSearch={handleHeroSearch}
            onOpenCreateRfq={onOpenCreateRfq}
            onOpenLiveTool={onOpenLiveTool}
            products={products}
            rfqs={rawRfqsSource}
            selectedCurrency={selectedCurrency}
            onSelectProduct={onSelectProduct}
            onOpenStorefront={onOpenStorefront}
            onNavigate={onNavigate}
            onSelectRfq={onSelectRfq}
            onOpenRegisterFree={onOpenRegisterFree}
          />
        </div>
      )}

      {/* 2. Full Marketplace Sections Rendered Immediately Together */}
      <TradeWheelHomePageBelowFold {...props} />
    </div>
  );
};
