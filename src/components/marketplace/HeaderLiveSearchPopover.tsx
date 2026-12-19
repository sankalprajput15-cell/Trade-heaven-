import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AuthUser, MarketDemandInsight, Product, RfqRequirement } from '../../types';
import {
  checkAndDiscoverRfqsForKeyword,
  matchesRfqKeywordClient,
  mergeRfqLists,
  sanitizeSearchKeyword,
  sortRfqsRealFirst
} from '../../services/rfqMarketDemandService';
import {
  SearchAutoSuggestDropdown,
  useSearchAutoSuggest,
  CategorySuggestion,
  SupplierSuggestion,
  QuickFilterMode
} from '../common/SearchAutoSuggestDropdown';

export interface HeaderLiveSearchPopoverProps {
  searchTerm: string;
  deferredSearchTerm: string;
  products: Product[];
  liveRfqs: RfqRequirement[];
  currentUser: AuthUser | null;
  activeSuggestIndex: number;
  dropdownQuickFilter: QuickFilterMode;
  onQuickFilterChange: (mode: QuickFilterMode) => void;
  onLiveRfqsChange: (rfqs: RfqRequirement[]) => void;
  onRfqsUpdated?: (rfqs: RfqRequirement[]) => void;
  onSuggestionsSnapshot?: (snapshot: {
    categories: CategorySuggestion[];
    suppliers: SupplierSuggestion[];
    products: Product[];
    rfqs: RfqRequirement[];
  }) => void;
  onSelectCategory: (cat: CategorySuggestion) => void;
  onSelectSupplier: (supp: SupplierSuggestion) => void;
  onSelectProduct: (prod: Product) => void;
  onSelectRfq: (rfq: RfqRequirement) => void;
  onViewAllResults: () => void;
  onNavigateToBuyLeads: (q: string) => void;
  onOpenUpgradeModal: (rfq?: RfqRequirement) => void;
}

export const HeaderLiveSearchPopover: React.FC<HeaderLiveSearchPopoverProps> = ({
  searchTerm,
  deferredSearchTerm,
  products,
  liveRfqs,
  currentUser,
  activeSuggestIndex,
  dropdownQuickFilter,
  onQuickFilterChange,
  onLiveRfqsChange,
  onRfqsUpdated,
  onSuggestionsSnapshot,
  onSelectCategory,
  onSelectSupplier,
  onSelectProduct,
  onSelectRfq,
  onViewAllResults,
  onNavigateToBuyLeads,
  onOpenUpgradeModal
}) => {
  const [isScanningRfqs, setIsScanningRfqs] = useState(false);
  const [headerMarketInsight, setHeaderMarketInsight] = useState<MarketDemandInsight | null>(null);
  const lastDiscoveredHeaderSignatureRef = useRef<string>('');
  const liveRfqsRef = useRef<RfqRequirement[]>(liveRfqs);
  liveRfqsRef.current = liveRfqs;
  const onRfqsUpdatedRef = useRef(onRfqsUpdated);
  onRfqsUpdatedRef.current = onRfqsUpdated;
  const onLiveRfqsChangeRef = useRef(onLiveRfqsChange);
  onLiveRfqsChangeRef.current = onLiveRfqsChange;

  const autoSuggestions = useSearchAutoSuggest(deferredSearchTerm, products, 5, 5, 5, liveRfqs, 15);

  useEffect(() => {
    onSuggestionsSnapshot?.({
      categories: autoSuggestions.categories,
      suppliers: autoSuggestions.suppliers,
      products: autoSuggestions.products,
      rfqs: autoSuggestions.rfqs
    });
  }, [autoSuggestions, onSuggestionsSnapshot]);

  const headerSearchResultTerms = useMemo(() => {
    const terms: string[] = [];
    const seen = new Set<string>();
    const pushTerm = (val?: string) => {
      const clean = String(val || '').trim();
      const key = clean.toLowerCase();
      if (clean.length >= 2 && !seen.has(key)) {
        seen.add(key);
        terms.push(clean);
      }
    };
    autoSuggestions.products.forEach(p => pushTerm(p.title));
    autoSuggestions.categories.forEach(c => pushTerm(c.name));
    (autoSuggestions.articles || []).forEach(a => pushTerm(a.title));
    return terms.slice(0, 8);
  }, [autoSuggestions.products, autoSuggestions.categories, autoSuggestions.articles]);

  const headerSearchResultSignature = headerSearchResultTerms.join('|').toLowerCase();
  const headerSearchResultTermsRef = useRef<string[]>(headerSearchResultTerms);
  headerSearchResultTermsRef.current = headerSearchResultTerms;

  useEffect(() => {
    const trimmed = sanitizeSearchKeyword(searchTerm);
    if (trimmed.length < 2) {
      setIsScanningRfqs(false);
      setHeaderMarketInsight(null);
      return;
    }

    const currentPool = liveRfqsRef.current;
    const currentResultTerms = headerSearchResultTermsRef.current;
    const normalizedKey = trimmed.toLowerCase();
    const signature = `${normalizedKey}::${headerSearchResultSignature}`;
    const localMatching = currentPool.filter(r => matchesRfqKeywordClient(r, trimmed));
    const hasUncoveredResults = currentResultTerms.some(
      term => !currentPool.some(r => matchesRfqKeywordClient(r, term))
    );

    if (localMatching.length >= 3 && !hasUncoveredResults) {
      setIsScanningRfqs(false);
      return;
    }

    if (lastDiscoveredHeaderSignatureRef.current === signature) {
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setIsScanningRfqs(true);
      try {
        const result = await checkAndDiscoverRfqsForKeyword({
          keyword: trimmed,
          searchResults: headerSearchResultTermsRef.current,
          currentRfqs: liveRfqsRef.current,
          currentUser: currentUser || undefined
        });
        if (cancelled) return;
        lastDiscoveredHeaderSignatureRef.current = signature;
        if (result.rfqs.length > 0) {
          const merged = sortRfqsRealFirst(mergeRfqLists(result.rfqs, liveRfqsRef.current));
          onLiveRfqsChangeRef.current(merged);
        }
        if (result.insight) {
          setHeaderMarketInsight(result.insight);
        }
      } catch {
        // Handled gracefully
      } finally {
        if (!cancelled) {
          setIsScanningRfqs(false);
        }
      }
    }, 520);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [searchTerm, headerSearchResultSignature, currentUser]);

  const popoverWrapRef = useRef<HTMLDivElement>(null);
  const [popoverGeom, setPopoverGeom] = useState<{ left: number; width: number } | null>(null);

  useEffect(() => {
    const updateGeom = () => {
      const el = popoverWrapRef.current?.parentElement;
      if (!el || typeof window === 'undefined') return;
      const rect = el.getBoundingClientRect();
      const vw = window.innerWidth;
      const desiredW = Math.min(640, vw - 24);
      let viewportLeft = rect.left;
      if (viewportLeft + desiredW > vw - 12) {
        viewportLeft = vw - 12 - desiredW;
      }
      if (viewportLeft < 12) {
        viewportLeft = 12;
      }
      const nextLeft = Math.round(viewportLeft - rect.left);
      const nextWidth = Math.round(desiredW);
      setPopoverGeom(prev => {
        if (prev && prev.left === nextLeft && prev.width === nextWidth) {
          return prev;
        }
        return { left: nextLeft, width: nextWidth };
      });
    };

    updateGeom();
    window.addEventListener('resize', updateGeom);
    return () => window.removeEventListener('resize', updateGeom);
  }, []);

  return (
    <div
      ref={popoverWrapRef}
      style={
        popoverGeom
          ? {
              left: `${popoverGeom.left}px`,
              width: `${popoverGeom.width}px`
            }
          : undefined
      }
      className="absolute top-full mt-2 z-50 max-w-[calc(100vw-24px)]"
    >
      <SearchAutoSuggestDropdown
        query={searchTerm}
        suggestions={autoSuggestions}
        activeIndex={activeSuggestIndex}
        quickFilter={dropdownQuickFilter}
        onQuickFilterChange={onQuickFilterChange}
        onSelectCategory={onSelectCategory}
        onSelectSupplier={onSelectSupplier}
        onSelectProduct={onSelectProduct}
        onSelectRfq={onSelectRfq}
        onViewAllResults={onViewAllResults}
        onNavigateToBuyLeads={onNavigateToBuyLeads}
        onOpenUpgradeModal={onOpenUpgradeModal}
        isScanningRfqs={isScanningRfqs}
        marketInsight={headerMarketInsight}
        className="w-full shadow-2xl max-h-[80vh] overflow-hidden"
      />
    </div>
  );
};
