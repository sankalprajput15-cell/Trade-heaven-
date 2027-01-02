import React, { useState, useEffect } from 'react';
import { CompanyProfile, Currency, AuthUser } from '../../types';
import { CURRENCY_RATES, MOCK_COMPANIES, MOCK_PRODUCTS } from '../../data/mockData';
import { ALL_COUNTRY_ITEMS } from '../../data/countriesData';
import { api, getAllSuppliersWithUsers } from '../../services/apiService';
import {
  getOrCreateInstantSearchBundle,
  discoverAndSaveLiveCatalog,
  getSavedLiveProducts,
  isLiveCatalogSearchPending
} from '../../services/liveCatalogSearchService';
import { securityService } from '../../services/securityService';
import { SafeImage } from '../common/SafeImage';
import { OFFICIAL_WHATSAPP_DATA } from '../common/TradeHeavenSocialBar';
import { TradeHeavenDataLoader } from '../common/TradeHeavenDataLoader';
import { PaginationControls } from '../common/PaginationControls';
import { SearchRegistrationGate, triggerRegistrationModal } from '../common/SearchAutoSuggestDropdown';
import { isPaidMemberUser } from '../../services/freeLeadService';
import { useSiteContent } from '../../context/SiteContentContext';
import { DEFAULT_SITE_SECTION_LAYOUTS } from '../../data/defaultSiteContent';
import { mergeHomepageDisplayConfig, getResponsiveGridColsClass } from '../../utils/gridLayoutUtils';
import { resolveSupplierProductMedia } from '../../utils/supplierProductImage';
import { resolveVerifiedDirectContact } from '../../utils/realContactValidator';
import { resolveUniquePageAwareProductImage } from '../../utils/buyerVisualsAndMetrics';
import { deterministicCategoryFor, deterministicVariantFor, isDeterministicVariantUrl } from '../../utils/deterministicImageMap';
import { isSyntheticOrMismatchedCatalogEntry } from '../../utils/catalogIntegrity';
import { getCompanyMonogram, normalizeCompanyNameKey } from '../../utils/commodityUnits';
import { getCompanyPath } from '../../utils/companySeo';
import { getEntityVerificationBadge, isEffectivelyVerifiedEntity, isSampleEntity } from '../../utils/verificationBadgeUtils';
import { useAuth } from '../../context/AuthContext';
import regeneratedSupplierCoalImg from '../../assets/images/regenerated_image_1794231796775.jpg';
import { 
  Search, 
  ShieldCheck, 
  Award, 
  ArrowRight,
  MessageCircle,
  Lock,
  Share2,
  Bookmark
} from 'lucide-react';

interface Props {
  selectedCurrency: Currency;
  onOpenStorefront: (companyId: string) => void;
  currentUser?: AuthUser | null;
  onOpenUpgradeModal?: () => void;
  initialSearch?: string;
}

const SAVED_SUPPLIERS_KEY = 'tradeheaven_saved_suppliers_v1';

const COUNTRY_FLAG_FALLBACKS: Record<string, string> = {
  'united states': '🇺🇸',
  'usa': '🇺🇸',
  'u.s.a.': '🇺🇸',
  'united kingdom': '🇬🇧',
  'uk': '🇬🇧',
  'united arab emirates': '🇦🇪',
  'uae': '🇦🇪',
  'nigeria': '🇳🇬',
  'turkey': '🇹🇷',
  'republic of türkiye': '🇹🇷',
  'türkiye': '🇹🇷',
  'south korea': '🇰🇷',
  'korea': '🇰🇷',
  'russia': '🇷🇺',
  'kazakhstan': '🇰🇿',
  'qatar': '🇶🇦',
  'oman': '🇴🇲',
  'kuwait': '🇰🇼',
  'spain': '🇪🇸',
  'belgium': '🇧🇪',
  'switzerland': '🇨🇭',
  'mexico': '🇲🇽',
  'chile': '🇨🇱',
  'peru': '🇵🇪',
  'colombia': '🇨🇴',
  'argentina': '🇦🇷',
  'kenya': '🇰🇪',
  'ghana': '🇬🇭',
  'tanzania': '🇹🇿',
  'morocco': '🇲🇦'
};

const getCountryFlag = (countryName?: string): string => {
  if (!countryName) return '🌐';
  const normalized = countryName.trim().toLowerCase();
  if (COUNTRY_FLAG_FALLBACKS[normalized]) {
    return COUNTRY_FLAG_FALLBACKS[normalized];
  }
  const found = ALL_COUNTRY_ITEMS.find(
    c =>
      c.name.toLowerCase() === normalized ||
      c.id.toLowerCase() === normalized ||
      normalized.includes(c.name.toLowerCase())
  );
  return found ? found.flag : '🌐';
};

export const SuppliersDirectoryView: React.FC<Props> = ({
  selectedCurrency,
  onOpenStorefront,
  currentUser: propCurrentUser = null,
  onOpenUpgradeModal,
  initialSearch = ''
}) => {
  const { user: authUser } = useAuth();
  const currentUser = propCurrentUser || authUser;
  const { siteContent } = useSiteContent();
  const suppliersDirLayout = React.useMemo(
    () =>
      mergeHomepageDisplayConfig(siteContent?.homepageDisplayConfig).sectionLayouts
        ?.suppliersDirectory || DEFAULT_SITE_SECTION_LAYOUTS.suppliersDirectory,
    [siteContent?.homepageDisplayConfig]
  );
  const [searchTerm, setSearchTerm] = useState(initialSearch || '');
  const [selectedTier, setSelectedTier] = useState('ALL');
  const [companies, setCompanies] = useState<CompanyProfile[]>(() => getAllSuppliersWithUsers() || MOCK_COMPANIES || []);
  const [isLoading, setIsLoading] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [liveCatalogVersion, setLiveCatalogVersion] = useState(0);
  const [isLiveDiscovering, setIsLiveDiscovering] = useState(false);
  const [showFreePageLimitGate, setShowFreePageLimitGate] = useState(false);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [failedThumbIds, setFailedThumbIds] = useState<Record<string, boolean>>({});
  const isUserPaidMember = isPaidMemberUser(currentUser);
  const prefetchedPagesRef = React.useRef<Set<string>>(new Set());

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleLiveUpdated = () => setLiveCatalogVersion(v => v + 1);
    window.addEventListener('tradeheaven_live_catalog_updated', handleLiveUpdated);
    return () => window.removeEventListener('tradeheaven_live_catalog_updated', handleLiveUpdated);
  }, []);

  // Continuous background Alibaba live discovery for currentPage and currentPage + 1
  useEffect(() => {
    const clean = searchTerm.trim();
    const defaultSeeds = [
      'EN590 diesel',
      'solar panel',
      'copper cathode',
      'basmati rice',
      'lithium battery',
      'stainless steel coil',
      'portland cement',
      'urea fertilizer',
      'sunflower oil',
      'cotton fabric'
    ];
    let cancelled = false;

    const runBackgroundSupplierDiscovery = async () => {
      for (const p of [currentPage, currentPage + 1]) {
        if (cancelled) break;
        if (clean.length < 2) continue;
        const effectiveKw = clean;
        const effectivePage = clean.length >= 2 ? p : Math.max(1, Math.floor((p - 1) / defaultSeeds.length) + 1);
        const key = `${effectiveKw.toLowerCase()}::p${effectivePage}`;
        if (prefetchedPagesRef.current.has(key)) continue;
        prefetchedPagesRef.current.add(key);

        if (p === currentPage && clean.length >= 2) {
          setIsLiveDiscovering(true);
        }
        try {
          await discoverAndSaveLiveCatalog(effectiveKw, effectivePage);
          if (!cancelled) {
            setLiveCatalogVersion(v => v + 1);
          }
        } catch {
          // ignore transient background error
        } finally {
          if (!cancelled && p === currentPage) {
            setIsLiveDiscovering(false);
          }
        }
      }
    };

    void runBackgroundSupplierDiscovery();
    return () => {
      cancelled = true;
    };
  }, [searchTerm, currentPage]);

  const supplierItemsPerPageOptions = React.useMemo(() => {
    return [10, 25, 50, 75, 100];
  }, []);
  const [savedSupplierIds, setSavedSupplierIds] = useState<string[]>(() => {
    if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') return [];
    try {
      const raw = localStorage.getItem(SAVED_SUPPLIERS_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    if (initialSearch !== undefined) {
      setSearchTerm(initialSearch);
    }
  }, [initialSearch]);

  const curr = (CURRENCY_RATES || []).find(c => c && c.code === selectedCurrency) || CURRENCY_RATES?.[0] || { code: 'USD', symbol: '$', rateToUSD: 1 };

  useEffect(() => {
    let isMounted = true;
    const syncDirectorySuppliers = () => {
      api.getSuppliers(currentUser)
        .then(data => {
          if (isMounted && Array.isArray(data) && data.length > 0) {
            setCompanies(data);
          }
        })
        .catch(err => {
          console.warn('[SuppliersDirectoryView] Error fetching suppliers:', err);
        });
    };
    syncDirectorySuppliers();
    window.addEventListener('th-registered-companies-updated', syncDirectorySuppliers);
    window.addEventListener('tradeheaven_users_updated', syncDirectorySuppliers);
    return () => {
      isMounted = false;
      window.removeEventListener('th-registered-companies-updated', syncDirectorySuppliers);
      window.removeEventListener('tradeheaven_users_updated', syncDirectorySuppliers);
    };
  }, [currentUser]);

  const handleToggleBookmarkSupplier = (companyId: string) => {
    setSavedSupplierIds(prev => {
      const next = prev.includes(companyId)
        ? prev.filter(id => id !== companyId)
        : [...prev, companyId];
      try {
        localStorage.setItem(SAVED_SUPPLIERS_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  };

  const filtered = React.useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const instantBundle = q.length >= 2 ? getOrCreateInstantSearchBundle(searchTerm) : null;

    const seenIds = new Set<string>();
    const seenEntitySigs = new Set<string>();
    const combinedSuppliers: CompanyProfile[] = [];
    for (const c of [...companies, ...getAllSuppliersWithUsers(), ...(instantBundle?.suppliers || [])]) {
      if (!c || !c.id || seenIds.has(c.id) || isSyntheticOrMismatchedCatalogEntry(c)) continue;
      if (currentUser?.role !== 'ADMIN' && isSampleEntity(c)) continue;
      const compSig = `${normalizeCompanyNameKey(c.companyName || '')}::${String(c.country || '').trim().toLowerCase()}`;
      if (compSig !== '::' && seenEntitySigs.has(compSig)) continue;
      seenIds.add(c.id);
      if (compSig !== '::') seenEntitySigs.add(compSig);
      combinedSuppliers.push(c);
    }

    const baseFiltered = combinedSuppliers.filter(c => {
      let matchesSearch = q === '';
      if (!matchesSearch) {
        const haystack = [
          c.companyName,
          c.country,
          c.city,
          c.address,
          c.businessType,
          c.description,
          c.contactPerson,
          c.contactEmail,
          ...(c.certifications || [])
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        const tokens = q.split(/\s+/).filter(Boolean);
        matchesSearch =
          haystack.includes(q) ||
          tokens.every(tok => {
            if (tok.length <= 3) {
              const escaped = tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
              return new RegExp(`(?:^|\\b)${escaped}(?:s|es)?(?:$|\\b)`).test(haystack);
            }
            return haystack.includes(tok);
          });
      }
      const matchesTier =
        selectedTier === 'ALL' ||
        c.tier === selectedTier ||
        (selectedTier === 'VERIFIED' &&
          isEffectivelyVerifiedEntity({ tier: c.tier, isVerifiedKYC: c.isVerifiedKYC })) ||
        (selectedTier === 'PLATINUM' && (c.tier === 'PLATINUM' || c.tier === 'VIP'));
      return matchesSearch && matchesTier;
    });

    const mockIds = new Set(MOCK_COMPANIES.map(m => m.id));
    const getSupplierRecencyRank = (c: CompanyProfile): number => {
      const isDynamic = !mockIds.has(c.id) || Boolean((c as any).isNewlyRegistered);
      const rawCreated = (c as any).createdAt
        ? Date.parse(String((c as any).createdAt))
        : c.kycVerificationDate
          ? Date.parse(`${c.kycVerificationDate}T00:00:00.000Z`)
          : 0;
      const ts = Number.isFinite(rawCreated) ? rawCreated : 0;
      return (isDynamic ? 10_000_000_000_000 : 0) + ts;
    };

    const getSupplierContactRank = (c: CompanyProfile): number => {
      const vc = resolveVerifiedDirectContact({
        id: c.id,
        email: c.contactEmail,
        phone: c.contactPhone,
        whatsapp: (c as any).whatsapp,
        country: c.country
      });
      if (vc.hasVerifiedPhone && vc.hasVerifiedEmail) return 2;
      if (vc.hasAnyVerifiedContact) return 1;
      return 0;
    };

    const compareSuppliers = (a: CompanyProfile, b: CompanyProfile): number => {
      const recDiff = getSupplierRecencyRank(b) - getSupplierRecencyRank(a);
      if (recDiff !== 0) return recDiff;
      return getSupplierContactRank(b) - getSupplierContactRank(a);
    };

    if (baseFiltered.length === 0 && instantBundle && instantBundle.suppliers.length > 0) {
      return [...instantBundle.suppliers]
        .filter(
          c =>
            selectedTier === 'ALL' ||
            c.tier === selectedTier ||
            (selectedTier === 'VERIFIED' &&
              isEffectivelyVerifiedEntity({ tier: c.tier, isVerifiedKYC: c.isVerifiedKYC })) ||
            (selectedTier === 'PLATINUM' && (c.tier === 'PLATINUM' || c.tier === 'VIP'))
        )
        .sort(compareSuppliers);
    }

    return [...baseFiltered].sort(compareSuppliers);
  }, [companies, searchTerm, selectedTier, liveCatalogVersion]);

  // Reset to page 1 on filter changes
  useEffect(() => {
    setCurrentPage(1);
    setShowFreePageLimitGate(false);
  }, [searchTerm, selectedTier]);

  const effectivePageSize = 10;
  const totalPages = Math.max(1, Math.ceil(filtered.length / effectivePageSize));
  const safeCurrentPage = Math.min(Math.max(1, currentPage), totalPages);
  const pageStart = (safeCurrentPage - 1) * effectivePageSize;
  let paginatedCompanies = filtered.slice(pageStart, pageStart + effectivePageSize);

  const isUserPremium = securityService.isAllowedToViewContacts(currentUser);

  const formatTradeLimit = (verified?: boolean) => (verified ? 'KYB Verified' : 'Verification on request');

  return (
    <div id="suppliers-directory-root" className="scroll-mt-28 space-y-6">
      {/* Top Header */}
      <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-sm">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-bold border border-slate-200">
            <Award className="w-3.5 h-3.5" />
            <span>Global Manufacturers &amp; Export Suppliers Index</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900">
            Global Supplier &amp; Exporter Directory
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 max-w-2xl font-normal leading-relaxed">
            Browse free and paid exporter profiles across global hubs. KYC Verified badges are shown strictly for paid members with completed verification.
          </p>
        </div>
      </div>

      {/* Calm Business Verification Notice */}
      <div className="p-4 rounded-2xl border text-xs flex items-center justify-between gap-4 flex-wrap bg-blue-50/80 border-blue-200 text-blue-950">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0" />
          <span className="font-semibold">
            {isUserPremium
              ? 'Direct Trade Contact Access Active: View available supplier addresses, business emails, and export desks for listed companies.'
              : 'Global Supplier Directory: Free Member listings are labeled Unverified. Paid members with completed KYC review carry Verified status.'}
          </span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex flex-col md:flex-row gap-4 items-center justify-between">
        <div className="relative w-full md:w-80">
          <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search by product, supplier name, company, commodity, or country..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-4 py-2 text-xs font-medium text-slate-900 focus:outline-none focus:border-blue-500 focus:bg-white"
          />
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto w-full md:w-auto pb-1.5 md:pb-0 no-scrollbar">
          {['ALL', 'FREE', 'SILVER', 'GOLD', 'VERIFIED', 'PLATINUM'].map(tier => (
            <button
              key={tier}
              onClick={() => setSelectedTier(tier)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                selectedTier === tier
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {tier === 'ALL'
                ? 'All Members'
                : tier === 'FREE'
                  ? 'Free Member'
                  : tier === 'SILVER'
                    ? 'Basic Plan'
                    : tier === 'GOLD'
                      ? 'Premium Partner'
                      : tier === 'VERIFIED'
                        ? 'Verified'
                        : 'VIP Business'}
            </button>
          ))}
        </div>

        <div className="text-xs text-emerald-700 font-semibold bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-xl shrink-0">
          Live Free &amp; Paid Exporters Index
        </div>
      </div>

      {/* Factories Grid */}
      {isLoading ||
      (filtered.length === 0 &&
        searchTerm.trim().length >= 2 &&
        (isLiveDiscovering || isLiveCatalogSearchPending(searchTerm))) ? (
        <div className="bg-white border border-slate-200 rounded-3xl p-8 shadow-sm">
          <TradeHeavenDataLoader 
            message={
              searchTerm.trim().length >= 2
                ? `Verifying global exporters for "${searchTerm.trim()}"...`
                : 'Fetching audited factory suppliers...'
            }
            subMessage="Checking genuine manufacturer records and verified product photography..."
            size="lg"
          />
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-3xl p-12 text-center shadow-sm">
          <p className="text-base font-bold text-slate-800 mb-1">No Exporters Found</p>
          <p className="text-xs text-slate-500">No factory profiles match your search criteria. Try clearing filters.</p>
        </div>
      ) : (
        <div className="space-y-6">
          <div className={`grid ${getResponsiveGridColsClass(suppliersDirLayout.columns)} gap-5 items-stretch`}>
            {(() => {
              const allKnownProducts = [...getSavedLiveProducts(), ...MOCK_PRODUCTS];
              const usedSupplierImagesAcrossPages = new Set<string>();
              const priorCompanies = filtered.slice(0, pageStart);
              for (const prevComp of priorCompanies) {
                const prevMedia = resolveSupplierProductMedia(prevComp, allKnownProducts);
                const prevDirect = String((prevComp as any).productOfSupplyImage || '').trim();
                resolveUniquePageAwareProductImage(
                  {
                    id: prevComp.id,
                    title: prevMedia.productOfSupplyTitle || prevComp.businessType,
                    companyName: prevComp.companyName,
                    category: prevComp.businessType,
                    description: prevComp.description,
                    existingUrl: prevDirect || prevMedia.productOfSupplyImage
                  },
                  usedSupplierImagesAcrossPages
                );
              }

              const pageClaimedSupplierUrls = new Set<string>();
              return paginatedCompanies.map((company) => {
                const isMelissaCompany = company.id === 'comp-melissa-mpcommodity' || (company.companyName || '').toLowerCase().includes('mp commodity');
                const isReverseEnergy =
                  company.id === 'user-supplier-emmanuel-reverse-energy' ||
                  company.id === 'comp-reverse-energy-sa' ||
                  (company.companyName || '').toLowerCase().includes('reverse energy');
                const countryDisplay = isMelissaCompany ? 'Australia' : (company.country || 'Global');
                const rawCityDisplay = isMelissaCompany ? 'Sydney' : (company.city || countryDisplay); const cityDisplay = (/\d/.test(String(rawCityDisplay)) && /(street|road|avenue|lane|drive|suite|apt|floor|building|plot|block)/i.test(String(rawCityDisplay))) || String(rawCityDisplay).length > 48 ? countryDisplay : String(rawCityDisplay).split(',')[0].trim();
                const flagEmoji = getCountryFlag(countryDisplay);
                const isBookmarked = savedSupplierIds.includes(company.id);
                const categoryLabel = isMelissaCompany
                  ? 'Fuel & Petroleum'
                  : (company.businessType || 'Global Supplier');

                // Always display a unique, cross-page deduplicated Product of Supply image
                const supplierMedia = resolveSupplierProductMedia(company, allKnownProducts);
                const directLiveSupplyImg = String((company as any).productOfSupplyImage || '').trim();
                const baseCandidateSrc = isReverseEnergy
                  ? regeneratedSupplierCoalImg
                  : directLiveSupplyImg && directLiveSupplyImg.startsWith('/assets/uploads/')
                  ? directLiveSupplyImg
                  : supplierMedia.productOfSupplyImage;
                const imageSubject = `${supplierMedia.productOfSupplyTitle || ''} ${(company as any).mainCategories?.join(' ') || ''} ${company.description || ''} ${categoryLabel}`;
                const deterministicSrc = deterministicCategoryFor(imageSubject) && !isDeterministicVariantUrl(imageSubject, baseCandidateSrc)
                  ? deterministicVariantFor(imageSubject, `supplier:${company.id}`, usedSupplierImagesAcrossPages)
                  : '';
                const resolvedSupplierSrc = isReverseEnergy
                  ? regeneratedSupplierCoalImg
                  : deterministicSrc || resolveUniquePageAwareProductImage(
                      {
                        id: company.id,
                        title: supplierMedia.productOfSupplyTitle || categoryLabel,
                        companyName: company.companyName,
                        category: categoryLabel,
                        description: company.description,
                        existingUrl: baseCandidateSrc
                      },
                      usedSupplierImagesAcrossPages
                    );
              const entityBadge = getEntityVerificationBadge({
                ...company,
                tier: company.tier,
                isVerifiedKYC: company.isVerifiedKYC,
                trustScore: company.trustScore,
                membershipStatus: (company as any).membershipStatus
              });
              const isSampleCompany = entityBadge.isSample || isSampleEntity(company);
              const isVerifiedPaidMember = entityBadge.isKycVerified;
              const isFreeMemberCard = entityBadge.isFree;
              const memberBadgeText = entityBadge.badgeText;

                const cleanResolvedBase = String(resolvedSupplierSrc || '').trim().split('?')[0].toLowerCase();
                const showMonogramTile =
                  !cleanResolvedBase ||
                  Boolean(failedThumbIds[company.id]) ||
                  /placeholder|default-avatar|unsplash\.com|picsum\.photos/i.test(cleanResolvedBase) ||
                  pageClaimedSupplierUrls.has(cleanResolvedBase);
                if (!showMonogramTile && cleanResolvedBase) {
                  pageClaimedSupplierUrls.add(cleanResolvedBase);
                }

              return (
                <div
                  key={company.id}
                  className="bg-white border border-slate-200/90 hover:border-slate-300 rounded-2xl p-5 transition-all flex flex-col justify-between h-full shadow-2xs hover:shadow-md group"
                >
                  <div className="space-y-4 flex-1 flex flex-col">
                    {/* Unboxed Editorial Kicker: Category · Est. Year on left, Membership Badge on right */}
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                      <div className="flex items-center gap-1.5 min-w-0 truncate">
                        <span className="font-semibold text-blue-600 truncate">
                          {categoryLabel}
                        </span>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        {!isSampleCompany && company.establishedYear && Number(company.establishedYear) > 1900 && Number(company.establishedYear) < new Date().getFullYear() ? (
                          <span className="text-slate-400 font-mono text-[11px] shrink-0">
                            Est. {company.establishedYear}
                          </span>
                        ) : null}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0 text-[10px]">
                        <span
                          className={`font-bold px-2 py-0.5 rounded-md border ${
                            isFreeMemberCard
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : 'bg-amber-100 text-amber-900 border-amber-300'
                          }`}
                        >
                          {memberBadgeText}
                        </span>
                      </div>
                    </div>

                    {/* Supplier Product-of-Supply Thumbnail or Branded Company Monogram + Country Flag */}
                    <a
                      href={getCompanyPath(company)}
                      onClick={(e) => {
                        if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                          e.preventDefault();
                          onOpenStorefront(company.id);
                        }
                      }}
                      className="flex items-start gap-3.5 cursor-pointer"
                    >
                      {showMonogramTile ? (
                        <div
                          className="w-12 h-12 rounded-xl border border-slate-200/90 shrink-0 bg-gradient-to-br from-slate-900 to-blue-900 text-white flex flex-col items-center justify-center relative shadow-2xs"
                          title={`${company.companyName} · ${countryDisplay}`}
                        >
                          <span className="font-black text-sm tracking-tight leading-none">
                            {getCompanyMonogram(company.companyName)}
                          </span>
                          <span className="text-[10px] leading-none mt-0.5" aria-hidden="true">
                            {flagEmoji}
                          </span>
                        </div>
                      ) : (
                        <SafeImage
                          src={resolvedSupplierSrc}
                          fallbackSrc={deterministicSrc || supplierMedia.productOfSupplyImage}
                          alt={`${company.companyName} — ${supplierMedia.productOfSupplyTitle}`}
                          supplierName={company.companyName}
                          productId={supplierMedia.directProducts.length > 0 ? supplierMedia.productOfSupplyId : company.id}
                          productTitle={supplierMedia.productOfSupplyTitle || `${company.companyName} ${company.description || ''}`}
                          category={isMelissaCompany ? 'CHEMICALS' : (supplierMedia.productOfSupplyCategory || company.businessType)}
                          type="product"
                          isThumbnail
                          onExhaustedFallback={() =>
                            setFailedThumbIds(prev => (prev[company.id] ? prev : { ...prev, [company.id]: true }))
                          }
                          className="w-12 h-12 rounded-xl border border-slate-200/80 shrink-0 bg-slate-100"
                          imgClassName="group-hover:scale-105 transition-transform duration-300"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <h3 className="font-bold text-[15px] text-slate-900 group-hover:text-blue-600 transition-colors line-clamp-1 leading-snug">
                            {company.companyName}
                          </h3>
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 mt-0.5 truncate">
                          <span className="text-sm leading-none" title={countryDisplay}>{flagEmoji}</span>
                          <span className="font-medium text-slate-700 truncate">
                            {cityDisplay !== countryDisplay ? `${cityDisplay}, ${countryDisplay}` : countryDisplay}
                          </span>
                          <span aria-hidden="true" className="text-slate-300">·</span>
                          <span className="text-slate-400 font-mono truncate">
                            Ref: {company.legalRegistrationNumber || company.id}
                          </span>
                        </div>
                      </div>
                    </a>

                    {/* Structured 3-Column Procurement Metric Strip */}
                    <div className="grid grid-cols-3 gap-2 py-3 border-y border-slate-100 text-xs">
                      <div className="min-w-0">
                        <div className="text-[11px] text-slate-400">Capacity</div>
                        <div className="font-mono font-semibold text-slate-900 tabular-nums truncate mt-0.5">
                          {isMelissaCompany
                            ? 'Bulk Tanker'
                            : company.factorySizeSqM && company.factorySizeSqM > 0
                              ? `${company.factorySizeSqM.toLocaleString()} m²`
                              : (company.totalEmployees ? `${String(company.totalEmployees).replace(/\s*Staff\s*$/i, '')} Staff` : 'Export Desk')}
                        </div>
                      </div>
                      <div className="min-w-0 border-l border-slate-100 pl-2.5">
                        <div className="text-[11px] text-slate-400">Verification</div>
                        <div className="font-mono font-semibold text-emerald-700 tabular-nums truncate mt-0.5">
                          {isSampleCompany ? 'Sample — Preview only' : formatTradeLimit(isVerifiedPaidMember)}
                        </div>
                      </div>
                      <div className="min-w-0 border-l border-slate-100 pl-2.5">
                        <div className="text-[11px] text-slate-400">Origin Hub</div>
                        <div className="font-medium text-slate-800 truncate mt-0.5 flex items-center gap-1" title={`${cityDisplay}, ${countryDisplay}`}>
                          <span>{flagEmoji}</span>
                          <span className="truncate">{countryDisplay}</span>
                        </div>
                      </div>
                    </div>

                    {/* Readable Specifications & Capabilities Summary (No Blur Shield) */}
                    <div className="space-y-2 flex-1 flex flex-col justify-between">
                      <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                        {company.description || 'Global trade supplier profile listed on Trade Heaven. Request current product specs, MOQ, and compliance documentation directly from the exporter.'}
                      </p>

                      {(company.certifications && company.certifications.length > 0) && (
                        <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                          {company.certifications.slice(0, 3).map((cert, idx) => (
                            <span
                              key={`${company.id}-${cert}-${idx}`}
                              className="text-[10px] text-slate-500 bg-slate-50 border border-slate-200/70 px-2 py-0.5 rounded-md font-medium"
                            >
                              {cert}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Subtle Supplier Liaison Row — No Heavy Lock Banner */}
                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 font-bold text-xs flex items-center justify-center shrink-0">
                          {(company.companyName || 'S').charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="text-[11px] text-slate-500 flex items-center gap-1.5 truncate">
                            <span>{flagEmoji} {countryDisplay}</span>
                            <span aria-hidden="true">·</span>
                            {isUserPremium ? (() => {
                              const verifiedSupplierContact = resolveVerifiedDirectContact({
                                id: company.id,
                                email: company.contactEmail,
                                phone: company.contactPhone,
                                country: company.country
                              });
                              const displayEmail = isMelissaCompany
                                ? 'melissa@mpcommoditybrokers.com'
                                : verifiedSupplierContact.hasVerifiedEmail
                                ? verifiedSupplierContact.email
                                : 'Connect via Trade Heaven Help Desk';
                              return (
                                <span className={`${verifiedSupplierContact.hasVerifiedEmail || isMelissaCompany ? 'text-emerald-700' : 'text-amber-700'} font-medium truncate`}>
                                  {displayEmail}
                                </span>
                              );
                            })() : (
                              <span className="text-slate-500 truncate">
                                {isSampleCompany
                                  ? 'Sample — Preview only'
                                  : company.responseRate
                                    ? `${company.responseRate} Response${company.avgResponseTime ? ` (${company.avgResponseTime})` : ''}`
                                    : 'Response on request'}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <a
                        href={getCompanyPath(company)}
                        onClick={(e) => {
                          if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                            e.preventDefault();
                            onOpenStorefront(company.id);
                          }
                        }}
                        className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-slate-600 hover:text-slate-900 bg-slate-50 hover:bg-slate-100 border border-slate-200/80 transition-colors cursor-pointer shrink-0"
                        title="Open dedicated company storefront page"
                      >
                        Company Page
                      </a>
                    </div>
                  </div>

                  {/* Streamlined Action Bar: Send Quote, WhatsApp, Share, Bookmark */}
                  <div className="pt-3.5 mt-3.5 border-t border-slate-100 flex items-center gap-2">
                    {isSampleCompany ? (
                      <span className="flex-1 py-2 px-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 font-bold text-xs text-center">
                        Sample — Preview only
                      </span>
                    ) : (
                      <>
                    <button
                      type="button"
                      onClick={() => {
                        window.dispatchEvent(
                          new CustomEvent('th_open_quick_inquiry_drawer', {
                            detail: {
                              companyId: company.id,
                              companyName: company.companyName,
                              country: company.country,
                              city: company.city,
                              primaryCategory: company.primaryCategory,
                              contactEmail: company.contactEmail,
                              actionType: 'Quote Request',
                            },
                          })
                        );
                      }}
                      className="flex-1 py-2 px-3.5 rounded-xl bg-slate-900 hover:bg-blue-600 text-white font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <span>Send Quote</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>

                    <a
                      href={`${OFFICIAL_WHATSAPP_DATA.url}&text=${encodeURIComponent(`Hello TradeHeaven, I would like to connect with ${company.companyName} (${countryDisplay}) regarding bulk export supply and pricing.`)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="py-2 px-3 rounded-xl border border-slate-200 hover:border-emerald-300 bg-white hover:bg-emerald-50/60 text-slate-700 hover:text-emerald-800 font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors shrink-0"
                      title="Inquire via WhatsApp Trade Desk"
                    >
                      <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
                      <span>WhatsApp</span>
                    </a>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        window.dispatchEvent(
                          new CustomEvent('tradeheaven_open_share', {
                            detail: {
                              type: 'SUPPLIER',
                              id: company.id,
                              title: company.companyName,
                              subtitle: `${flagEmoji} ${countryDisplay} • ${company.tier} Exporter`
                            }
                          })
                        );
                      }}
                      className="p-2 rounded-xl bg-white hover:bg-slate-50 text-slate-500 hover:text-slate-900 border border-slate-200 transition-colors cursor-pointer shrink-0"
                      title={`Share direct link to ${company.companyName}`}
                      aria-label="Share supplier storefront"
                    >
                      <Share2 className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleToggleBookmarkSupplier(company.id);
                      }}
                      className={`p-2 rounded-xl border transition-all cursor-pointer shrink-0 flex items-center justify-center ${
                        isBookmarked
                          ? 'bg-amber-50 border-amber-300 text-amber-600 hover:bg-amber-100'
                          : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-900'
                      }`}
                      title={isBookmarked ? 'Bookmarked Supplier' : 'Bookmark Supplier'}
                      aria-label={isBookmarked ? 'Remove bookmarked supplier' : 'Bookmark supplier'}
                    >
                      <Bookmark className={`w-4 h-4 ${isBookmarked ? 'fill-amber-500 text-amber-600' : ''}`} />
                    </button>
                  </div>
                </div>
              );
            });
            })()}
          </div>

          {/* 5-Page Free User Sign Up Gate Notice */}
          {showFreePageLimitGate && !isUserPaidMember && (
            <div className="mt-6 bg-gradient-to-r from-blue-950 via-slate-900 to-indigo-950 text-white rounded-2xl p-5 sm:p-6 border border-blue-500/30 shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-400/40 text-amber-300 text-[11px] font-black uppercase tracking-wider">
                  <span>Free Preview Limit Reached (5 Pages)</span>
                </div>
                <h4 className="text-base sm:text-lg font-black text-white">
                  Sign Up to Unlock Endless Verified Exporters &amp; Direct Factory Desks
                </h4>
                <p className="text-xs text-slate-300 max-w-xl">
                  You have browsed 5 pages of audited global manufacturers. Register or upgrade your account to continue moving through unlimited exporter pages and unlock direct factory contacts.
                </p>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    triggerRegistrationModal();
                    onOpenUpgradeModal?.();
                  }}
                  className="px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs uppercase tracking-wider shadow-md transition-all cursor-pointer"
                >
                  Sign Up / Unlock Unlimited
                </button>
              </div>
            </div>
          )}

          {/* Pagination Bar */}
          <PaginationControls
            currentPage={safeCurrentPage}
            totalPages={totalPages}
            totalItems={filtered.length}
            itemsPerPage={effectivePageSize}
            onPageChange={(page) => {
              setShowFreePageLimitGate(false);
              setCurrentPage(page);
            }}
            onItemsPerPageChange={setItemsPerPage}
            itemsPerPageOptions={supplierItemsPerPageOptions}
            itemLabel="suppliers"
            scrollTargetId="suppliers-directory-root"
            endlessNextOnly={false}
            maxFreePages={!isUserPaidMember ? 5 : undefined}
            isLoadingNextPage={isLiveDiscovering}
            onMaxFreePagesExceeded={() => {
              setShowFreePageLimitGate(true);
              triggerRegistrationModal();
            }}
          />
        </div>
      )}
    </div>
  );
};
