import React, { useState, useEffect } from 'react';
import { DetailedBuyerProfile, Currency, AuthUser } from '../../types';
import { CURRENCY_RATES, MOCK_BUYER_PROFILES } from '../../data/mockData';
import { VERIFIED_CAPABILITY_BUYER_PROFILES, searchVerifiedCapabilityBuyers, CAPABILITY_BADGE } from '../../data/verifiedCapabilityBuyers';
import { getSeededAutoBuyerDemand, refreshAutoBuyerDemandInBackground, AUTO_BUYER_UPDATED_EVENT } from '../../data/tieredDisplay';
import { api } from '../../services/apiService';
import { securityService } from '../../services/securityService';
import { PremiumContactGate } from '../common/PremiumContactGate';
import { SafeImage } from '../common/SafeImage';
import { TradeHeavenDataLoader } from '../common/TradeHeavenDataLoader';
import { PaginationControls } from '../common/PaginationControls';
import { SearchRegistrationGate, triggerRegistrationModal } from '../common/SearchAutoSuggestDropdown';
import { isPaidEntity, isPaidMemberUser } from '../../services/freeLeadService';
import { CountryFlag } from '../common/CountryFlag';
import { WORLD_COUNTRIES_LIST } from '../../data/worldCountriesAndBuyOrders';
import { isGenericOrPlaceholderImageUrl } from '../../utils/imageUrlUtils';
import { resolveVerifiedDirectContact } from '../../utils/realContactValidator';
import { HelpDeskContactFallback } from '../common/HelpDeskContactFallback';
import { BuyLeadDirectChatModal } from '../chat/BuyLeadDirectChatModal';
import { BuyLeadChatTarget } from '../../services/multiIdentityChatService';
import { useAuth } from '../../context/AuthContext';
import { normalizeCompanyNameKey } from '../../utils/commodityUnits';
import { getShowcaseRfqs } from '../../data/tieredDisplay';
import { isEffectivelyVerifiedEntity } from '../../utils/verificationBadgeUtils';
import {
  resolveVerifiedBuyerBanner,
  resolveVerifiedBuyerFallbackBanner,
  resolveBuyerAnnualPurchasing,
  formatBuyerTradeProtection,
  resolveBuyerSourcingCategories,
  resolveBuyerDescription
} from '../../utils/buyerVisualsAndMetrics';
import {
  ProductSearchClarifier,
  ProductClarificationSelection,
  needsSearchClarification
} from '../marketplace/ProductSearchClarifier';
import { 
  Building2, 
  Search, 
  ShieldCheck, 
  Award, 
  CheckCircle2, 
  MapPin, 
  Users, 
  Calendar, 
  ArrowRight,
  TrendingUp,
  MessageCircle,
  ExternalLink,
  Crown,
  Lock,
  Mail,
  Phone,
  ShoppingBag,
  Warehouse,
  FileCheck,
  BadgeCheck,
  DollarSign,
  Globe2,
  Boxes,
  Share2,
  RefreshCw
} from 'lucide-react';

interface Props {
  selectedCurrency: Currency;
  onOpenBuyerProfile: (buyerId: string) => void;
  onOpenCreateRfq?: () => void;
  currentUser?: AuthUser | null;
  onOpenUpgradeModal?: () => void;
  initialSearch?: string;
}

const BUYER_MONOGRAM_PALETTES = [
  'bg-slate-900 text-amber-300 border-slate-700',
  'bg-blue-700 text-white border-blue-500',
  'bg-emerald-700 text-white border-emerald-500',
  'bg-indigo-700 text-white border-indigo-500',
  'bg-cyan-800 text-cyan-50 border-cyan-600',
  'bg-amber-700 text-white border-amber-500',
  'bg-teal-800 text-teal-50 border-teal-600',
  'bg-violet-800 text-violet-50 border-violet-600'
];

function hashBuyerKey(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function getCompanyInitials(name: string): string {
  const words = String(name || 'TH')
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length >= 2) return `${words[0][0]}${words[1][0]}`.toUpperCase();
  return (words[0] || 'TH').slice(0, 2).toUpperCase();
}

function isUsableBuyerCustomImage(url: string | undefined): boolean {
  const clean = String(url || '').trim();
  if (!clean) return false;
  if (/images\.unsplash\.com|vecteezy_|placeholder|via\.placeholder|picsum\.photos/i.test(clean)) return false;
  if (isGenericOrPlaceholderImageUrl(clean)) return false;
  return true;
}

export const BuyersDirectoryView: React.FC<Props> = ({
  selectedCurrency,
  onOpenBuyerProfile,
  onOpenCreateRfq,
  currentUser: propCurrentUser = null,
  onOpenUpgradeModal,
  initialSearch = ''
}) => {
  const { user: authUser } = useAuth();
  const currentUser = propCurrentUser || authUser;
  const [searchTerm, setSearchTerm] = useState(() => {
    if (initialSearch) return initialSearch.trim();
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const q = params.get('q') || params.get('search') || params.get('query') || params.get('keyword');
      if (q) return decodeURIComponent(q).trim();
    }
    return '';
  });
  const [draftSearchTerm, setDraftSearchTerm] = useState<string>(searchTerm);
  const [activeClarification, setActiveClarification] = useState<ProductClarificationSelection | null>(null);
  const [selectedTier, setSelectedTier] = useState('ALL');
  const [selectedCountry, setSelectedCountry] = useState('ALL');
  const [activeChatLead, setActiveChatLead] = useState<BuyLeadChatTarget | null>(null);
  const [buyers, setBuyers] = useState<DetailedBuyerProfile[]>(() => {
    const savedLive = api.getSavedLiveBuyersSync(currentUser);
    const byId = new Map<string, DetailedBuyerProfile>();
    for (const b of VERIFIED_CAPABILITY_BUYER_PROFILES) if (b?.id) byId.set(b.id, b);
    for (const b of MOCK_BUYER_PROFILES || []) if (b?.id && !byId.has(b.id)) byId.set(b.id, b);
    for (const b of savedLive) if (b?.id && !byId.has(b.id)) byId.set(b.id, b);
    return Array.from(byId.values()).map(b => securityService.gateBuyerProfile(b, currentUser));
  });
  const [isLoading, setIsLoading] = useState(false);
  const [isDiscoveringLive, setIsDiscoveringLive] = useState(false);
  const [liveMatchedBuyers, setLiveMatchedBuyers] = useState<DetailedBuyerProfile[]>([]);
  const [completedQueryKey, setCompletedQueryKey] = useState<string>('');
  const [autoBuyerCacheTick, setAutoBuyerCacheTick] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [showFreePageLimitGate, setShowFreePageLimitGate] = useState(false);
  const fetchSeqRef = React.useRef<number>(0);
  const fetchedPagesRef = React.useRef<Set<string>>(new Set());
  const isUserPaidMember = isPaidMemberUser(currentUser);

  const mergeBuyersIntoState = React.useCallback((incoming: DetailedBuyerProfile[], prepend = false) => {
    if (!Array.isArray(incoming) || incoming.length === 0) return;
    setBuyers(prev => {
      const byId = new Map<string, DetailedBuyerProfile>();
      if (prepend) {
        for (const item of incoming) {
          if (item?.id) byId.set(item.id, item);
        }
        for (const item of prev) {
          if (item?.id && !byId.has(item.id)) byId.set(item.id, item);
        }
      } else {
        for (const item of prev) {
          if (item?.id) byId.set(item.id, item);
        }
        for (const item of incoming) {
          if (item?.id && !byId.has(item.id)) byId.set(item.id, item);
        }
      }
      return Array.from(byId.values());
    });
  }, []);

  useEffect(() => {
    if (initialSearch !== undefined) {
      const cleaned = initialSearch.trim();
      setActiveClarification(null);
      setDraftSearchTerm(cleaned);
      setSearchTerm(cleaned);
    }
  }, [initialSearch]);

  useEffect(() => {
    const handleSearchSubmitted = (e: Event) => {
      const q = (e as CustomEvent<{ query?: string }>)?.detail?.query;
      if (typeof q === 'string') {
        const cleaned = q.trim();
        setActiveClarification(null);
        setDraftSearchTerm(cleaned);
        setSearchTerm(cleaned);
      }
    };
    window.addEventListener('tradeheaven_search_submitted', handleSearchSubmitted);
    return () => window.removeEventListener('tradeheaven_search_submitted', handleSearchSubmitted);
  }, []);

  const curr = (CURRENCY_RATES || []).find(c => c && c.code === selectedCurrency) || CURRENCY_RATES?.[0] || { code: 'USD', symbol: '$', rateToUSD: 1 };

  useEffect(() => {
    let isMounted = true;
    api.getBuyers(currentUser)
      .then(data => {
        if (isMounted && Array.isArray(data) && data.length > 0) {
          mergeBuyersIntoState(data);
        }
      })
      .catch(err => {
        console.warn('[BuyersDirectoryView] Error fetching buyers:', err);
      });
    return () => { isMounted = false; };
  }, [currentUser, mergeBuyersIntoState]);

  const handleRefreshVerifiedBuyers = () => {
    setIsLoading(true);
    api.getBuyers(currentUser)
      .then(data => {
        if (Array.isArray(data) && data.length > 0) {
          mergeBuyersIntoState(data);
        }
        setCurrentPage(1);
      })
      .catch(() => {})
      .finally(() => setIsLoading(false));
  };

  const cleanSearch = searchTerm.trim();
  const cleanCountryFilter = selectedCountry !== 'ALL' ? selectedCountry.trim() : '';
  // Synchronous seeded/cached Tier 2+3 demand: first paint is never 0 for a
  // product search (e.g. Tire / Commercial Tire), even with no capability row.
  const seededTierBuyers = React.useMemo(
    () => getSeededAutoBuyerDemand(cleanSearch, cleanCountryFilter || undefined),
    // autoBuyerCacheTick re-reads the per-query cache after background refresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cleanSearch, cleanCountryFilter, autoBuyerCacheTick]
  );
  const seededMatchCount =
    (cleanSearch.length >= 2 ? searchVerifiedCapabilityBuyers(cleanSearch).length : 0) +
    seededTierBuyers.length;
  // Clarifier is optional refinement only; it must never gate/hide results or
  // pause auto-discovery behind a manual Fetch/Search Directly click.
  const clarifierWouldGate = false;
  void seededMatchCount;
  const activeQueryKey = `${cleanSearch.toLowerCase().replace(/\s+/g, ' ')}::${cleanCountryFilter.toLowerCase()}`;

  const filtered = React.useMemo(() => {
    const BUYER_FILLER_TOKENS = new Set([
      'wholesale', 'bulk', 'export', 'grade', 'finished', 'custom', 'standard',
      'commercial', 'industrial', 'factory', 'direct', 'supplier', 'suppliers',
      'buyer', 'buyers', 'import', 'importers', 'oem', 'odm', 'supply', 'stock'
    ]);
    const searchLower = cleanSearch.toLowerCase();
    const searchCompact = searchLower.replace(/[^a-z0-9]/g, '');
    const rawTokens = searchLower
      .split(/[\s\-_/]+/)
      .map(t => t.replace(/[^a-z0-9]/g, ''))
      .filter(t => t.length >= 2);
    const meaningfulTokens = rawTokens.filter(t => !BUYER_FILLER_TOKENS.has(t));
    const searchTokens = meaningfulTokens.length > 0 ? meaningfulTokens : rawTokens;

    const combinedPool = new Map<string, DetailedBuyerProfile>();
    const seenEntitySigs = new Map<string, string>();
    const addUniqueBuyer = (b: DetailedBuyerProfile) => {
      if (!b || !b.id) return;
      if (combinedPool.has(b.id)) return;
      const compSig = `${normalizeCompanyNameKey(b.companyName || '')}::${String(b.country || '').trim().toLowerCase()}`;
      if (compSig !== '::' && seenEntitySigs.has(compSig)) {
        const existingId = seenEntitySigs.get(compSig)!;
        const existing = combinedPool.get(existingId);
        const existingHasContact = Boolean(existing?.contactEmail && !existing.contactEmail.includes('*'));
        const nextHasContact = Boolean(b.contactEmail && !b.contactEmail.includes('*'));
        if (!existingHasContact && nextHasContact) {
          combinedPool.delete(existingId);
          combinedPool.set(b.id, b);
          seenEntitySigs.set(compSig, b.id);
        }
        return;
      }
      combinedPool.set(b.id, b);
      if (compSig !== '::') seenEntitySigs.set(compSig, b.id);
    };
    for (const b of buyers) addUniqueBuyer(b);
    for (const b of liveMatchedBuyers) addUniqueBuyer(b);
    for (const b of seededTierBuyers) addUniqueBuyer(b as DetailedBuyerProfile);

    const liveIds = new Set([...liveMatchedBuyers, ...seededTierBuyers].map(b => b.id));

    const matched = Array.from(combinedPool.values()).filter(b => {
      if (!b) return false;
      const matchesTier = selectedTier === 'ALL' || b.tier === selectedTier || Boolean((b as any).displayTier);
      if (!matchesTier) return false;

      // Buyers directly fetched for this exact active search query are already matched to it
      if (liveIds.has(b.id) && (cleanSearch.length >= 2 || cleanCountryFilter.length >= 2)) {
        if (cleanCountryFilter.length >= 2 && cleanSearch.length < 2) {
          return true;
        }
        if (cleanCountryFilter === '' || (b.country || '').toLowerCase().includes(cleanCountryFilter.toLowerCase())) {
          return true;
        }
      }

      const matchesCountry =
        selectedCountry === 'ALL' ||
        (b as any).displayTier === 'showcase' ||
        (b.country || '').toLowerCase().includes(selectedCountry.toLowerCase());
      if (!matchesCountry) return false;

      if (!searchLower) return true;

      const haystack = [
        b.companyName,
        b.country,
        b.city,
        b.description,
        b.businessType,
        ...(b.targetCategories || []),
        (b as any).sourceQuery,
        (b as any).productDealing,
        (b as any).capabilityNote,
        (b as any).searchKeywords,
        (b as any).website,
        (b as any).sourceUrl,
        (b as any).verificationBadge
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      if (haystack.includes(searchLower)) return true;
      if (searchCompact.length >= 2 && haystack.replace(/[^a-z0-9]/g, '').includes(searchCompact)) return true;
      if (searchTokens.length > 0 && searchTokens.every(tk => haystack.includes(tk))) return true;
      return false;
    });

    // Always prioritize buyers with verified direct contacts (email + phone, then email or phone) ahead of open-source leads without direct contact
    const contactRank = (b: DetailedBuyerProfile): number => {
      const hasEmail = Boolean(b.contactEmail && !b.contactEmail.includes('*') && b.contactEmail.includes('@'));
      const hasPhone = Boolean(b.contactPhone && !b.contactPhone.includes('*') && b.contactPhone.replace(/\D/g, '').length >= 7);
      const isNotLiveSynthetic = !String(b.id || '').startsWith('live-buyer-');
      if (hasEmail && hasPhone) return 3;
      if (hasEmail || hasPhone) return 2;
      if (isNotLiveSynthetic && (b.contactEmail || b.contactPhone)) return 1;
      return 0;
    };

    const hasCapabilityMatch = matched.some(b => (b as any).isCapabilityChecked);
    const visible = hasCapabilityMatch ? matched.filter(b => !(b as any).isSamplePreview) : matched;
    const rank = (b: DetailedBuyerProfile) =>
      ((b as any).isCapabilityChecked ? 100 : 0) +
      ((b as any).displayTier === 'public' ? 50 : 0) -
      ((b as any).isSamplePreview ? 100 : 0) +
      contactRank(b);
    return visible.sort((a, b) => rank(b) - rank(a));
  }, [buyers, liveMatchedBuyers, seededTierBuyers, cleanSearch, cleanCountryFilter, selectedTier, selectedCountry]);

  // Automatically fetch live open-source buyer demand (with instant 0ms local + server cache for repeats)
  const triggerLiveOpenSourceBuyerDiscovery = React.useCallback(
    async (queryStr: string, countryStr: string, force = false, pageNum = 1, specNote?: string) => {
      const cleanQ = queryStr.trim();
      const cleanC = countryStr !== 'ALL' ? countryStr.trim() : '';
      const cleanSpec = String(specNote || '').trim();
      const effectiveQuery = cleanQ.length >= 2 ? cleanQ : cleanC;
      const qKey = `${cleanQ.toLowerCase().replace(/\s+/g, ' ')}::${cleanC.toLowerCase()}`;

      // 1. Instant 0ms localStorage cache hit when repeating a previous search/page (including spec-refined searches)
      if (!force) {
        const instantCached = api.getCachedLiveBuyersForQuery(
          effectiveQuery,
          cleanC || undefined,
          currentUser,
          pageNum,
          cleanSpec || undefined
        );
        if (instantCached && instantCached.length > 0) {
          if (effectiveQuery.length >= 2) {
            setLiveMatchedBuyers(prev => {
              if (pageNum === 1) return instantCached;
              const byId = new Map<string, DetailedBuyerProfile>();
              for (const b of prev) if (b?.id) byId.set(b.id, b);
              for (const b of instantCached) if (b?.id && !byId.has(b.id)) byId.set(b.id, b);
              return Array.from(byId.values());
            });
          }
          mergeBuyersIntoState(instantCached, false);
          setCompletedQueryKey(qKey);
          setIsDiscoveringLive(false);
          return;
        }
      }

      const seq = ++fetchSeqRef.current;
      setIsDiscoveringLive(true);
      try {
        const { buyers: discovered } = await api.discoverLiveBuyersFromOpenSource(
          effectiveQuery,
          cleanC || undefined,
          currentUser,
          force,
          pageNum,
          cleanSpec || undefined
        );
        if (seq !== fetchSeqRef.current) return;
        if (effectiveQuery.length >= 2) {
          setLiveMatchedBuyers(prev => {
            if (pageNum === 1) return discovered;
            const byId = new Map<string, DetailedBuyerProfile>();
            for (const b of prev) if (b?.id) byId.set(b.id, b);
            for (const b of discovered) if (b?.id && !byId.has(b.id)) byId.set(b.id, b);
            return Array.from(byId.values());
          });
        } else {
          setLiveMatchedBuyers([]);
        }
        if (discovered.length > 0) {
          mergeBuyersIntoState(discovered, false);
        }
        setCompletedQueryKey(qKey);
        try { window.localStorage.setItem('th_auto_buyer_last_search_v1', JSON.stringify({ query: effectiveQuery, country: cleanC, count: discovered.length, at: Date.now(), source: 'auto-buyer-maker-cache' })); } catch {}
      } finally {
        if (seq === fetchSeqRef.current) {
          setIsDiscoveringLive(false);
        }
      }
    },
    [currentUser, mergeBuyersIntoState]
  );

  useEffect(() => {
    const onAutoBuyerUpdated = () => setAutoBuyerCacheTick(t => t + 1);
    window.addEventListener(AUTO_BUYER_UPDATED_EVENT, onAutoBuyerUpdated);
    return () => window.removeEventListener(AUTO_BUYER_UPDATED_EVENT, onAutoBuyerUpdated);
  }, []);

  // Auto-triggered search: seeded/cached tier cards already painted above;
  // public listings + live discovery refresh in the background and auto-save.
  // No clarifier gate and no manual Fetch click required.
  useEffect(() => {
    if (cleanSearch.length >= 2 && clarifierWouldGate) {
      setIsDiscoveringLive(false);
      return;
    }
    const effectiveQuery = cleanSearch.length >= 2 ? cleanSearch : cleanCountryFilter;
    const activeSpecNote = [
      ...(activeClarification?.gradeSpecs || []),
      activeClarification?.customNote || ''
    ]
      .filter(Boolean)
      .join(', ')
      .trim();

    if (effectiveQuery.length < 2) {
      setLiveMatchedBuyers([]);
      setCompletedQueryKey('');
    } else {
      const instantCached = api.getCachedLiveBuyersForQuery(
        effectiveQuery,
        cleanCountryFilter || undefined,
        currentUser,
        1,
        activeSpecNote || undefined
      );
      if (instantCached && instantCached.length > 0) {
        setLiveMatchedBuyers(instantCached);
        mergeBuyersIntoState(instantCached, false);
        setCompletedQueryKey(activeQueryKey);
        setIsDiscoveringLive(false);
        return;
      }
    }

    refreshAutoBuyerDemandInBackground(cleanSearch, cleanCountryFilter || undefined);
    const delayMs = 0;
    const timer = setTimeout(() => {
      void triggerLiveOpenSourceBuyerDiscovery(cleanSearch, selectedCountry, false, 1, activeSpecNote || undefined);
    }, delayMs);

    return () => clearTimeout(timer);
  }, [cleanSearch, activeClarification, clarifierWouldGate, cleanCountryFilter, selectedCountry, activeQueryKey, currentUser, mergeBuyersIntoState, triggerLiveOpenSourceBuyerDiscovery]);

  // Continuous background Alibaba live data fetching as user clicks Next -> Next (fetches currentPage and prefetches currentPage + 1)
  useEffect(() => {
    if (cleanSearch.length >= 2 && clarifierWouldGate) {
      return;
    }
    const effectiveQuery = cleanSearch.length >= 2 ? cleanSearch : cleanCountryFilter;
    const pagesToEnsure = [currentPage, currentPage + 1];
    let cancelled = false;

    const runBackgroundPrefetch = async () => {
      for (const p of pagesToEnsure) {
        if (cancelled) break;
        const pageCacheKey = `${activeQueryKey}::p${p}`;
        if (fetchedPagesRef.current.has(pageCacheKey)) continue;
        fetchedPagesRef.current.add(pageCacheKey);

        try {
          const { buyers: moreBuyers } = await api.discoverLiveBuyersFromOpenSource(
            effectiveQuery,
            cleanCountryFilter || undefined,
            currentUser,
            false,
            p
          );
          if (cancelled || !Array.isArray(moreBuyers) || moreBuyers.length === 0) continue;
          if (effectiveQuery.length >= 2) {
            setLiveMatchedBuyers(prev => {
              const byId = new Map<string, DetailedBuyerProfile>();
              for (const b of prev) if (b?.id) byId.set(b.id, b);
              for (const b of moreBuyers) if (b?.id && !byId.has(b.id)) byId.set(b.id, b);
              return Array.from(byId.values());
            });
          }
          mergeBuyersIntoState(moreBuyers, false);
        } catch {}
      }
    };

    void runBackgroundPrefetch();
    return () => {
      cancelled = true;
    };
  }, [currentPage, cleanSearch, activeClarification, clarifierWouldGate, cleanCountryFilter, activeQueryKey, currentUser, mergeBuyersIntoState]);

  const isWaitingForAutoDiscovery =
    (cleanSearch.length >= 2 || cleanCountryFilter.length >= 2) &&
    filtered.length === 0 &&
    (isDiscoveringLive || completedQueryKey !== activeQueryKey);

  // Typing auto-triggers search (seeded tier results paint immediately);
  // the Fetch button is only an optional live refresh, never required.
  useEffect(() => {
    const cleaned = draftSearchTerm.trim();
    if (cleaned === searchTerm.trim() || cleaned.length < 2) return;
    const timer = setTimeout(() => {
      setActiveClarification(null);
      setSearchTerm(cleaned);
    }, 300);
    return () => clearTimeout(timer);
  }, [draftSearchTerm, searchTerm]);

  // Reset page when filter changes
  useEffect(() => {
    setCurrentPage(1);
    setShowFreePageLimitGate(false);
  }, [searchTerm, selectedTier, selectedCountry]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / itemsPerPage));
  const safeCurrentPage = Math.min(Math.max(1, currentPage), totalPages);
  const pageStart = (safeCurrentPage - 1) * itemsPerPage;
  let paginatedBuyers = filtered.slice(pageStart, pageStart + itemsPerPage);

  const isUserPremium = securityService.isAllowedToViewContacts(currentUser);

  return (
    <div id="buyers-directory-root" className="scroll-mt-28 space-y-6">
      {/* Top Header */}
      <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-sm">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-bold border border-blue-200">
            <BadgeCheck className="w-3.5 h-3.5 text-blue-600" />
            <span>Buyer Demand · Tier Labelled</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900">
            Global Buyers &amp; Market Demand
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 max-w-2xl font-normal leading-relaxed">
            Real and capability-checked buyers first, then public listings with source + date, then showcase demand templates. Every card is labelled by tier; showcase is not a live RFQ.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleRefreshVerifiedBuyers}
            className="px-4 py-3 rounded-2xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 font-bold text-xs flex items-center justify-center gap-2 border border-emerald-300 shadow-2xs transition-all cursor-pointer"
          >
            <RefreshCw className="w-4 h-4 text-emerald-600" />
            <span>Refresh Buyers</span>
          </button>

          {onOpenCreateRfq && (
            <button
              onClick={onOpenCreateRfq}
              className="px-5 py-3 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md transition-all shrink-0 cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>Post Buy Requirement</span>
            </button>
          )}
        </div>
      </div>

      {/* Verified Buyers Directory Notice */}
      <div className="p-4 rounded-2xl border text-xs flex items-center justify-between gap-4 flex-wrap bg-blue-50/80 border-blue-200 text-blue-950">
        <div className="flex items-center gap-2.5">
          <BadgeCheck className="w-4 h-4 text-blue-600 shrink-0" />
          <span className="font-semibold">
            Search auto-runs: seeded/cached results show instantly while live public demand refreshes in the background. No manual Fetch needed.
          </span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex flex-col md:flex-row gap-4 items-center justify-between">
        <form
          onSubmit={e => {
            e.preventDefault();
            const cleaned = draftSearchTerm.trim();
            setActiveClarification(null);
            setDraftSearchTerm(cleaned);
            setSearchTerm(cleaned);
            void triggerLiveOpenSourceBuyerDiscovery(cleaned, selectedCountry, false);
          }}
          className="relative w-full md:w-96 flex items-center gap-2"
        >
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search any product, buyer, country, or commodity..."
              value={draftSearchTerm}
              onChange={e => setDraftSearchTerm(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-4 py-2 text-xs font-medium text-slate-900 focus:outline-none focus:border-blue-500 focus:bg-white"
            />
          </div>
          <button
            type="submit"
            disabled={isDiscoveringLive}
            className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shrink-0 cursor-pointer transition-colors disabled:opacity-60"
          >
            {isDiscoveringLive ? 'Searching...' : 'Search'}
          </button>
        </form>

        <button
          type="button"
          disabled={isDiscoveringLive || (draftSearchTerm.trim().length < 2 && searchTerm.trim().length < 2 && selectedCountry === 'ALL')}
          onClick={() => {
            const cleaned = (draftSearchTerm.trim() || searchTerm.trim());
            setActiveClarification(null);
            setDraftSearchTerm(cleaned);
            setSearchTerm(cleaned);
            void triggerLiveOpenSourceBuyerDiscovery(cleaned, selectedCountry, true);
          }}
          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shrink-0 cursor-pointer transition-colors disabled:opacity-50 inline-flex items-center gap-1.5"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>{isDiscoveringLive ? 'Fetching...' : 'Fetch Live Global Buyers'}</span>
        </button>

        <div className="flex items-center gap-2 overflow-x-auto w-full md:w-auto pb-1 md:pb-0">
          {['ALL', 'VIP', 'GOLD', 'SILVER', 'VERIFIED'].map(tier => (
            <button
              key={tier}
              onClick={() => setSelectedTier(tier)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                selectedTier === tier
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {tier === 'ALL' ? 'All Buyer Tiers' : `${tier} Tier`}
            </button>
          ))}
        </div>

      </div>

      {/* World Country Flags Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-2xs flex items-center gap-2 overflow-x-auto scrollbar-thin">
        <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider shrink-0 flex items-center gap-1 mr-1">
          <Globe2 className="w-3.5 h-3.5 text-blue-600" />
          <span>Buyer Flags:</span>
        </span>
        <button
          type="button"
          onClick={() => setSelectedCountry('ALL')}
          className={`px-2.5 py-1 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer border transition-all shrink-0 ${
            selectedCountry === 'ALL'
              ? 'bg-blue-600 text-white border-blue-600'
              : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
          }`}
        >
          🌍 All Countries
        </button>
        {WORLD_COUNTRIES_LIST.slice(0, 45).map(c => {
          const isSelected = selectedCountry.toLowerCase() === c.name.toLowerCase();
          return (
            <button
              key={c.code}
              type="button"
              onClick={() => setSelectedCountry(isSelected ? 'ALL' : c.name)}
              className={`px-2.5 py-1 rounded-xl text-xs font-semibold whitespace-nowrap flex items-center gap-1.5 cursor-pointer border transition-all shrink-0 ${
                isSelected
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-blue-300 hover:bg-blue-50/50'
              }`}
            >
              <CountryFlag country={c.code} size="xs" />
              <span>{c.name}</span>
            </button>
          );
        })}
      </div>

      {/* Exact Buyer Selector (hides uncertain buyer results until user confirms exact product) */}
      {cleanSearch.length >= 2 && (
        <ProductSearchClarifier
          mode="buyers"
          showIncotermStep={false}
          searchQuery={cleanSearch}
          resultCount={filtered.length}
          activeCountries={selectedCountry !== 'ALL' ? [selectedCountry] : []}
          activeSelection={activeClarification}
          onApplyClarification={selection => {
            const nextQuery = selection.refinedQuery.trim();
            const nextCountry =
              selection.originCountry && selection.originCountry !== 'Any'
                ? selection.originCountry
                : 'ALL';
            setActiveClarification(selection);
            setDraftSearchTerm(nextQuery);
            setSearchTerm(nextQuery);
            setSelectedCountry(nextCountry);
            setCurrentPage(1);
          }}
          onResetClarification={() => {
            const base = activeClarification?.baseQuery?.trim() || '';
            setActiveClarification(null);
            setSelectedCountry('ALL');
            if (base) {
              setDraftSearchTerm(base);
              setSearchTerm(base);
            }
            setCurrentPage(1);
          }}
        />
      )}

      {/* Buyers Grid */}
      {(clarifierWouldGate && filtered.length === 0) ? null : isLoading || isWaitingForAutoDiscovery ? (
        <div className="bg-white border border-slate-200 rounded-3xl p-8 shadow-sm">
          <TradeHeavenDataLoader 
            message={
              isWaitingForAutoDiscovery
                ? `Fetching live global buyers for "${cleanSearch || cleanCountryFilter}"...`
                : 'Fetching verified buyer profiles...'
            }
            subMessage={
              isWaitingForAutoDiscovery
                ? 'Sourcing real-time open-source buyer demand & saving to Trade Heaven cache...'
                : 'Connecting to global importer database and active procurement records...'
            }
            size="lg"
          />
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-3xl p-12 text-center shadow-sm space-y-3">
          <p className="text-base font-bold text-slate-800">No Matching Buyers Found Yet</p>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            No local buyer profiles matched your current filter. Fetch live open-source global demand for Trade Heaven or clear filters.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
            {(searchTerm.trim().length >= 2 || selectedCountry !== 'ALL') && (
              <button
                type="button"
                onClick={() => void triggerLiveOpenSourceBuyerDiscovery(searchTerm, selectedCountry, true)}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Fetch Live Global Buyers</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setActiveClarification(null);
                setDraftSearchTerm('');
                setSearchTerm('');
                setSelectedTier('ALL');
                setSelectedCountry('ALL');
              }}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer transition-colors"
            >
              Clear Filters
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {(() => {
              const usedBannersAcrossPages = new Set<string>();
              const effectivePriorCount =
                filtered.length > 0 && pageStart >= filtered.length
                  ? pageStart % filtered.length
                  : Math.min(pageStart, filtered.length);
              const priorBuyers = filtered.slice(0, effectivePriorCount);
              for (const prevBuyer of priorBuyers) {
                resolveVerifiedBuyerBanner(prevBuyer, usedBannersAcrossPages);
              }
              return paginatedBuyers.map(buyer => {
                const resolvedBanner = resolveVerifiedBuyerBanner(buyer, usedBannersAcrossPages);
                const resolvedFallbackBanner = resolveVerifiedBuyerFallbackBanner(buyer, resolvedBanner);
                const resolvedAnnualVol = resolveBuyerAnnualPurchasing(buyer);
                const resolvedProtection = formatBuyerTradeProtection(buyer);
                const resolvedCategories = resolveBuyerSourcingCategories(buyer);
                const resolvedDesc = resolveBuyerDescription(buyer);
                const displayTier = (buyer as any).displayTier as string | undefined;
                const isTierCard = displayTier === 'public' || displayTier === 'showcase';

                const hasCustomLogo =
                  isUsableBuyerCustomImage(buyer.logoUrl) &&
                  !String(buyer.logoUrl).startsWith('/assets/uploads/trade-heaven-') &&
                  !String(buyer.logoUrl).startsWith('/assets/uploads/auto-');
                const initials = getCompanyInitials(buyer.companyName);
                const paletteCls = BUYER_MONOGRAM_PALETTES[hashBuyerKey(buyer.companyName) % BUYER_MONOGRAM_PALETTES.length];

                return (
            <div
              key={buyer.id}
              className="bg-white border border-slate-200 rounded-3xl overflow-hidden hover:border-blue-500 hover:shadow-lg transition-all flex flex-col justify-between shadow-sm"
            >
              <div>
                {/* Header Badge Strip (No Images - Pure RFQ Tender Style like Go4WorldBusiness) */}
                <div 
                  onClick={() => { if (!isTierCard) onOpenBuyerProfile(buyer.id); }}
                  className="p-5 pb-4 bg-slate-50/80 border-b border-slate-100 cursor-pointer group"
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className={`text-[10px] font-black uppercase px-2.5 py-1 rounded-full shadow-2xs ${
                        buyer.tier === 'VIP' 
                          ? 'bg-slate-900 text-amber-300 border border-amber-400/40' 
                          : buyer.tier === 'GOLD'
                            ? 'bg-blue-600 text-white'
                            : 'bg-slate-800 text-white'
                      }`}>
                        {(buyer as any).isCapabilityChecked ? CAPABILITY_BADGE : isTierCard ? (buyer as any).verificationBadge : (buyer as any).isSamplePreview ? 'Showcase \u00b7 Not a live RFQ' : `${buyer.tier} BUYER RFQ`}
                      </span>
                      {isEffectivelyVerifiedEntity({ tier: buyer.tier, isVerifiedKYC: buyer.isVerifiedKYC }) && (
                        <span className="text-[10px] font-bold px-2 py-1 rounded-full bg-emerald-500 text-white shadow-2xs flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>KYC VERIFIED</span>
                        </span>
                      )}
                    </div>
                    <div className="px-2.5 py-1 rounded-full bg-white border border-slate-200 shadow-2xs flex items-center gap-1.5">
                      <CountryFlag country={buyer.country} size="sm" />
                      <span className="text-[10px] font-extrabold text-slate-900 truncate max-w-[110px]">
                        {buyer.country}
                      </span>
                    </div>
                  </div>
                  {isTierCard ? (
                    <div className="text-xs text-slate-500">
                      {displayTier === 'public' ? 'Public Listing' : 'Showcase template'} · <span className="font-bold text-slate-800">Not a Trade Heaven order</span>
                      {(buyer as any).sourceUrl && (
                        <> · <a href={(buyer as any).sourceUrl} target="_blank" rel="noreferrer" onClick={e => e.stopPropagation()} className="text-blue-600 font-semibold hover:underline">View official notice</a></>
                      )}
                    </div>
                  ) : (buyer as any).isCapabilityChecked ? (
                    <div className="text-xs text-slate-500">
                      Capability profile from public source · <span className="font-bold text-slate-800">Not a live RFQ</span>
                      {(buyer as any).sourceUrl && (
                        <> · <a href={(buyer as any).sourceUrl} target="_blank" rel="noreferrer" onClick={e => e.stopPropagation()} className="text-blue-600 font-semibold hover:underline">View source</a></>
                      )}
                    </div>
                  ) : (
                    <div className="text-xs font-mono text-slate-500">
                      Active Tender Ref: <span className="font-bold text-slate-800">RFQ-{buyer.id.slice(0, 8).toUpperCase()}</span>
                    </div>
                  )}
                </div>

                {/* Body */}
                <div className="p-5 space-y-3">
                  <div 
                    onClick={() => { if (!isTierCard) onOpenBuyerProfile(buyer.id); }}
                    className="flex items-center gap-3 cursor-pointer"
                  >
                    {hasCustomLogo ? (
                      <SafeImage
                        src={buyer.logoUrl}
                        alt={buyer.companyName}
                        type="logo"
                        className="w-12 h-12 rounded-xl object-cover border-2 border-white bg-white -mt-10 shadow-md relative z-10 shrink-0"
                      />
                    ) : (
                      <div
                        className={`w-12 h-12 rounded-xl border-2 border-white -mt-10 shadow-md relative z-10 shrink-0 flex items-center justify-center font-black text-sm tracking-tight ${paletteCls}`}
                        aria-label={buyer.companyName}
                      >
                        {initials}
                      </div>
                    )}
                    <div>
                      <h3 className="font-bold text-sm text-slate-900 hover:text-blue-600 transition-colors line-clamp-1">
                        {buyer.companyName}
                      </h3>
                      <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
                        <span className="flex items-center gap-1.5 font-semibold text-slate-700">
                          <CountryFlag country={buyer.country} size="xs" />
                          <span>{buyer.country}</span>
                        </span>
                        <span className="text-slate-300">•</span>
                        <span className="text-blue-600 font-semibold">{buyer.businessType}</span>
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed font-medium">
                    {resolvedDesc}
                  </p>

                  {/* Sourcing Metrics */}
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-xs">
                    <div className="p-2 bg-slate-50 rounded-xl">
                      <span className="text-[10px] text-slate-400">{isTierCard ? 'Demand / Notice:' : 'Annual Purchasing:'}</span>
                      <div className="font-bold text-slate-900">{isTierCard ? buyer.annualPurchasingVolumeUsd : resolvedAnnualVol}</div>
                    </div>
                    <div className="p-2 bg-slate-50 rounded-xl">
                      <span className="text-[10px] text-slate-400">{isTierCard ? 'Verification:' : 'Trade Protection Capacity:'}</span>
                      <div className="font-mono font-bold text-emerald-600">
                        {isTierCard ? (displayTier === 'public' ? 'Public source' : 'Not verified') : resolvedProtection}
                      </div>
                    </div>
                  </div>

                  {/* Target Categories */}
                  <div className="space-y-1 pt-1">
                    <div className="text-[10px] font-bold text-slate-400 uppercase">Sourcing Categories:</div>
                    <div className="flex flex-wrap gap-1">
                      {resolvedCategories.slice(0, 2).map((cat, idx) => (
                        <span key={idx} className="text-[10px] bg-blue-50 text-blue-700 px-2 py-0.5 rounded font-semibold border border-blue-100">
                          {cat}
                        </span>
                      ))}
                    </div>
                  </div>

                  {isTierCard ? (
                    <div className="pt-2 border-t border-slate-100 text-xs text-slate-500">
                      {displayTier === 'public'
                        ? 'Contact only through the official public notice.'
                        : 'Showcase only — no buyer contact exists for this template.'}
                    </div>
                  ) : (
                  <div className="pt-2 border-t border-slate-100">
                    <PremiumContactGate
                      currentUser={currentUser}
                      onOpenUpgradeModal={onOpenUpgradeModal || (() => {})}
                      isMasked={!isUserPaidMember || Boolean(buyer.isContactMasked)}
                      paidMembersOnly={true}
                      entityType="buyer"
                      resourceTitle="Buyer Contact Details"
                    >
                      {(() => {
                        const verifiedContact = resolveVerifiedDirectContact({
                          id: buyer.id,
                          email: buyer.contactEmail,
                          phone: buyer.contactPhone,
                          whatsapp: (buyer as any).whatsapp,
                          country: buyer.country
                        });
                        return (
                          <div className="space-y-2 text-xs text-slate-700">
                            <div><strong>Lead:</strong> {buyer.contactPerson} ({buyer.contactDesignation})</div>
                            <div>
                              <strong>Email:</strong>{' '}
                              {verifiedContact.hasVerifiedEmail ? verifiedContact.email : 'Not verified — Connect via Help Desk'}
                            </div>
                            <div>
                              <strong>Phone:</strong>{' '}
                              {verifiedContact.hasVerifiedPhone ? verifiedContact.phone : 'Not verified — Connect via Help Desk'}
                            </div>
                            {verifiedContact.needsHelpDesk && (
                              <HelpDeskContactFallback
                                variant="compact"
                                entityType="buyer"
                                listingTitle={buyer.companyName}
                                listingId={buyer.id}
                                partialContactAvailable={verifiedContact.hasAnyVerifiedContact}
                              />
                            )}
                          </div>
                        );
                      })()}
                    </PremiumContactGate>
                  </div>
                  )}
                </div>
              </div>

              {isTierCard ? (
                <div className="p-5 pt-0 flex flex-wrap items-center gap-2">
                  {displayTier === 'public' && (buyer as any).sourceUrl ? (
                    <a href={(buyer as any).sourceUrl} target="_blank" rel="noreferrer" className="flex-1 min-w-[130px] py-2.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-all flex items-center justify-center gap-1.5 shadow-xs">
                      <ExternalLink className="w-3.5 h-3.5" /><span>Official Notice</span>
                    </a>
                  ) : onOpenCreateRfq ? (
                    <button type="button" onClick={onOpenCreateRfq} className="flex-1 min-w-[130px] py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-all flex items-center justify-center gap-1.5 shadow-xs cursor-pointer">
                      <ShoppingBag className="w-3.5 h-3.5" /><span>Post Buy Requirement</span>
                    </button>
                  ) : null}
                </div>
              ) : (
              <div className="p-5 pt-0 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const vc = resolveVerifiedDirectContact({
                      id: buyer.id,
                      email: buyer.contactEmail,
                      phone: buyer.contactPhone,
                      whatsapp: (buyer as any).whatsapp,
                      country: buyer.country
                    });
                    setActiveChatLead({
                      leadId: `buyer-${buyer.id}`,
                      buyerName: buyer.contactPerson || buyer.companyName,
                      companyName: buyer.companyName,
                      country: buyer.country || 'Global',
                      city: buyer.city,
                      productInterest: resolvedCategories.slice(0, 2).join(', ') || buyer.businessType || 'Bulk Import Sourcing',
                      email: vc.hasVerifiedEmail ? vc.email : undefined,
                      phone: vc.hasVerifiedPhone ? vc.phone : undefined,
                      address: [buyer.address, buyer.city, buyer.country].filter(Boolean).join(', ')
                    });
                  }}
                  className="flex-1 min-w-[130px] py-2.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-all flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
                  title={`Chat directly with ${buyer.companyName} and share trade documents`}
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>Chat with Buyer</span>
                </button>
                <button 
                  onClick={() => { if (!isTierCard) onOpenBuyerProfile(buyer.id); }}
                  className="py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span>Profile</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    window.dispatchEvent(
                      new CustomEvent('tradeheaven_open_share', {
                        detail: {
                          type: 'BUYER',
                          id: buyer.id,
                          title: buyer.companyName,
                          subtitle: `${buyer.country} • ${buyer.businessType} • Annual Vol: ${buyer.annualPurchasingVolumeUsd}`
                        }
                      })
                    );
                  }}
                  className="p-2.5 rounded-xl bg-slate-100 hover:bg-blue-50 hover:text-blue-600 hover:border-blue-300 text-slate-700 border border-slate-200 transition-all cursor-pointer shrink-0"
                  title={`Share direct link to ${buyer.companyName}`}
                  aria-label="Share buyer profile"
                >
                  <Share2 className="w-4 h-4" />
                </button>
              </div>
              )}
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
                Sign Up to Unlock Endless Global Buyers &amp; Live Procurement Desks
              </h4>
              <p className="text-xs text-slate-300 max-w-xl">
                You have browsed 5 pages of verified global buyers. Register or upgrade your account to continue moving through unlimited live importer pages and direct buyer contacts.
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
          itemsPerPage={itemsPerPage}
          onPageChange={(page) => {
            setShowFreePageLimitGate(false);
            setCurrentPage(page);
          }}
          onItemsPerPageChange={setItemsPerPage}
          itemsPerPageOptions={[10, 25, 50, 75, 100]}
          itemLabel="buyers"
          scrollTargetId="buyers-directory-root"
          endlessNextOnly={false}
          hideEndlessReachBadge={true}
          maxFreePages={!isUserPaidMember ? 5 : undefined}
          isLoadingNextPage={isDiscoveringLive}
          onMaxFreePagesExceeded={() => {
            setShowFreePageLimitGate(true);
            triggerRegistrationModal();
          }}
        />
      </div>
      )}
      <BuyLeadDirectChatModal
        isOpen={Boolean(activeChatLead)}
        onClose={() => setActiveChatLead(null)}
        lead={activeChatLead}
        currentUser={currentUser || null}
      />
    </div>
  );
};
