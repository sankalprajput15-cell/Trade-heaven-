import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Currency, UserRole, ActiveView, AuthUser, Product, RfqRequirement } from '../../types';
import { useAuth, isStrictVerifiedRootAdmin } from '../../context/AuthContext';
import { useSiteContent } from '../../context/SiteContentContext';
import { productImageManagerService } from '../../services/productImageManagerService';
import { TradeHeavenLogo } from '../common/TradeHeavenLogo';
import { NotificationBell } from './NotificationBell';
import { LanguageRegionSelector } from './LanguageRegionSelector';
import { SafeImage } from '../common/SafeImage';
import { DownloadAppButton } from '../common/DownloadAppButton';
import { resolveUserStorefrontId } from '../../utils/storefrontUtils';
import { preloadRouteByView } from '../../utils/siteBackgroundPreloader';
import {
  fetchSharedOfferBundle,
  getCachedOfferDisplaySettings,
  computeOfferPlanPrices,
  DEFAULT_OFFER_DISPLAY_SETTINGS
} from './PlatformAnnouncementBanner';
import { PlatformOfferAnnouncement, PlatformOfferDisplaySettings } from '../../types/platformOfferTypes';
import {
  Mail,
  LogIn,
  UserPlus,
  LayoutDashboard,
  ShieldCheck,
  LogOut,
  ChevronDown,
  Image as ImageIcon,
  Search,
  Globe,
  X,
  Database,
  Share2,
  PackagePlus,
  Headphones,
  Edit3,
  Building2,
  Users,
  FileText,
  Calculator,
  BookOpen,
  Briefcase,
  MessageSquare,
  Info,
  TrendingUp,
  Package,
  Home,
  Wallet,
  Landmark,
  Activity,
  Upload,
  CheckCircle2,
  RefreshCw,
  Eye,
  Menu,
  Store,
  Layers,
  Tag,
  ArrowRight,
  Copy,
  Check
} from 'lucide-react';

const HeaderWalletBalance = React.lazy(() =>
  import('./HeaderWalletBalance').then((m) => ({ default: m.HeaderWalletBalance }))
);
const HeaderQuickUploadModal = React.lazy(() =>
  import('./HeaderQuickUploadModal').then((m) => ({ default: m.HeaderQuickUploadModal }))
);

type HeaderSearchScope = 'PRODUCTS' | 'SUPPLIERS' | 'BUYERS' | 'RFQS';

const HEADER_SEARCH_SCOPES: {
  value: HeaderSearchScope;
  label: string;
  description: string;
  placeholder: string;
  view: ActiveView;
  triggerIconClass: string;
  badgeClass: string;
  activeRowClass: string;
  activeCheckClass: string;
}[] = [
  {
    value: 'PRODUCTS',
    label: 'Products',
    description: 'Wholesale catalog & factory goods',
    placeholder: 'Search wholesale products & commodities...',
    view: 'PRODUCT_DIRECTORY',
    triggerIconClass: 'text-blue-600',
    badgeClass: 'bg-blue-50 text-blue-600 border-blue-200/70',
    activeRowClass: 'bg-blue-50/80 border-blue-200/90',
    activeCheckClass: 'text-blue-600'
  },
  {
    value: 'SUPPLIERS',
    label: 'Suppliers',
    description: 'Verified global exporters & factories',
    placeholder: 'Search verified suppliers & exporters...',
    view: 'SUPPLIERS_DIRECTORY',
    triggerIconClass: 'text-amber-600',
    badgeClass: 'bg-amber-50 text-amber-600 border-amber-200/70',
    activeRowClass: 'bg-amber-50/80 border-amber-200/90',
    activeCheckClass: 'text-amber-600'
  },
  {
    value: 'BUYERS',
    label: 'Buyers',
    description: 'Active international importers',
    placeholder: 'Search verified global buyers & importers...',
    view: 'BUYERS_DIRECTORY',
    triggerIconClass: 'text-indigo-600',
    badgeClass: 'bg-indigo-50 text-indigo-600 border-indigo-200/70',
    activeRowClass: 'bg-indigo-50/80 border-indigo-200/90',
    activeCheckClass: 'text-indigo-600'
  },
  {
    value: 'RFQS',
    label: 'RFQ',
    description: 'Live buy leads & sourcing tenders',
    placeholder: 'Search active buyer RFQs & buy leads...',
    view: 'BUY_LEADS',
    triggerIconClass: 'text-emerald-600',
    badgeClass: 'bg-emerald-50 text-emerald-600 border-emerald-200/70',
    activeRowClass: 'bg-emerald-50/80 border-emerald-200/90',
    activeCheckClass: 'text-emerald-600'
  }
];

const resolveDefaultScopeForView = (view: ActiveView): HeaderSearchScope => {
  if (view === 'SUPPLIERS_DIRECTORY' || view === 'VENDOR_PROFILE') return 'SUPPLIERS';
  if (view === 'BUYERS_DIRECTORY' || view === 'BUYER_PROFILE') return 'BUYERS';
  if (view === 'BUY_LEADS' || view === 'RFQ_HUB') return 'RFQS';
  return 'PRODUCTS';
};

const sanitizeSearchKeyword = (value?: string): string =>
  String(value || '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim();

interface Props {
  activeView: ActiveView;
  setActiveView?: (view: ActiveView) => void;
  onNavigate?: (view: ActiveView | string, options?: any) => void;
  selectedCurrency: Currency;
  setSelectedCurrency?: (curr: Currency) => void;
  onCurrencyChange?: (curr: Currency) => void;
  currentUser: AuthUser | null;
  currentUserRole?: UserRole;
  setCurrentUserRole?: (role: UserRole) => void;
  onOpenCreateRfq?: () => void;
  onOpenBackendManager?: () => void;
  onOpenDbModal?: () => void;
  onOpenAuthModal: () => void;
  onOpenRegisterFree?: () => void;
  onOpenOnboardModal?: () => void;
  onOpenContactModal?: () => void;
  onLogout?: () => void;
  unreadMessagesCount?: number;
  products?: Product[];
  rfqs?: RfqRequirement[];
  onSelectProduct?: (product: Product) => void;
  onSelectRfq?: (rfq: RfqRequirement) => void;
  onOpenStorefront?: (companyId: string) => void;
  onNavigateToCategory?: (category: string, subcategory?: string) => void;
  onNavigateToSearch?: (query: string, targetView?: ActiveView) => void;
  onOpenUpgradeModal?: (rfq?: RfqRequirement) => void;
  onRfqsUpdated?: (rfqs: RfqRequirement[]) => void;
}

const CURRENCY_OPTIONS: { code: Currency; symbol: string }[] = [
  { code: 'USD', symbol: '$' },
  { code: 'EUR', symbol: '€' },
  { code: 'GBP', symbol: '£' },
  { code: 'INR', symbol: '₹' },
  { code: 'AED', symbol: 'د.إ' },
  { code: 'CNY', symbol: '¥' },
  { code: 'JPY', symbol: '¥' }
];

export const Header: React.FC<Props> = ({
  activeView,
  setActiveView,
  onNavigate,
  selectedCurrency,
  setSelectedCurrency,
  onCurrencyChange,
  currentUser: propCurrentUser,
  currentUserRole,
  onOpenCreateRfq,
  onOpenDbModal,
  onOpenAuthModal,
  onOpenRegisterFree,
  onOpenOnboardModal,
  onOpenContactModal,
  onLogout,
  products = [],
  rfqs = [],
  onSelectProduct,
  onSelectRfq,
  onOpenStorefront,
  onNavigateToCategory,
  onNavigateToSearch,
  onOpenUpgradeModal,
  onRfqsUpdated
}) => {
  const { user: authUser, setCurrentUser, logout, login } = useAuth();
  const currentUser = propCurrentUser || authUser;
  const resolvedRole = currentUserRole || currentUser?.role || 'BUYER';
  void resolvedRole;
  const { siteContent, isLiveEditMode, setIsLiveEditMode, toggleLiveEditMode, publishChangesToServer, updatePageContent } = useSiteContent();
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  const headerCustomPages = useMemo(
    () =>
      (Array.isArray(siteContent?.customPages) ? siteContent.customPages : [])
        .filter(cp => cp && cp.status === 'PUBLISHED' && cp.showInHeaderNav)
        .slice(0, 3),
    [siteContent?.customPages]
  );

  const activeCustomSlug =
    typeof window !== 'undefined'
      ? (window.location.pathname.match(/^\/p\/([^/]+)/i)?.[1] ||
          new URLSearchParams(window.location.search).get('slug') ||
          '').toLowerCase()
      : '';
  const [searchTerm, setSearchTerm] = useState(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const q = params.get('q') || params.get('search') || params.get('query') || params.get('keyword');
      if (q) return sanitizeSearchKeyword(decodeURIComponent(q));
    }
    return '';
  });
  const [searchScope, setSearchScope] = useState<HeaderSearchScope>(() => resolveDefaultScopeForView(activeView));
  const [scopeMenuOpen, setScopeMenuOpen] = useState(false);
  const searchInputFocusedRef = useRef(false);
  const searchInputElRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (
      activeView === 'PRODUCT_DIRECTORY' ||
      activeView === 'SUPPLIERS_DIRECTORY' ||
      activeView === 'BUYERS_DIRECTORY' ||
      activeView === 'BUY_LEADS' ||
      activeView === 'RFQ_HUB'
    ) {
      setSearchScope(resolveDefaultScopeForView(activeView));
    }
  }, [activeView]);

  useEffect(() => {
    const handleActiveSearchSync = (e: Event) => {
      if (searchInputFocusedRef.current) return;
      const q = (e as CustomEvent<{ query?: string }>)?.detail?.query;
      if (typeof q === 'string') {
        setSearchTerm(sanitizeSearchKeyword(q));
      }
    };
    const handlePopState = () => {
      const params = new URLSearchParams(window.location.search);
      const q = params.get('q') || params.get('search') || params.get('query') || params.get('keyword') || '';
      setSearchTerm(sanitizeSearchKeyword(decodeURIComponent(q)));
    };
    window.addEventListener('tradeheaven_active_search_changed', handleActiveSearchSync);
    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('tradeheaven_active_search_changed', handleActiveSearchSync);
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

  // Top Admin Bar Real-Time Quick Upload & Sync State
  const [showAdminQuickUploadModal, setShowAdminQuickUploadModal] = useState(false);
  const [isSyncingLive, setIsSyncingLive] = useState<boolean>(false);
  const [liveSyncBadgeText, setLiveSyncBadgeText] = useState<string>('');

  // Live Plan Discount Banner state (strictly authoritative from __TH_BOOT__ & Admin Controls)
  const [headerOffer, setHeaderOffer] = useState<PlatformOfferAnnouncement | null>(() => {
    if (typeof window !== 'undefined') {
      const bootOffers = (window as any).__TH_BOOT__?.platformOffers;
      if (Array.isArray(bootOffers)) {
        const found = bootOffers.find(
          (o: any) =>
            o &&
            o.isActive &&
            o.status !== 'FINISHED' &&
            o.status !== 'PAUSED' &&
            o.placement !== 'EMAIL_ONLY' &&
            o.showHeaderBanner !== false
        );
        return found || null;
      }
    }
    return null;
  });
  const [offerDisplaySettings, setOfferDisplaySettings] = useState<PlatformOfferDisplaySettings>(() =>
    getCachedOfferDisplaySettings() || DEFAULT_OFFER_DISPLAY_SETTINGS
  );
  const [headerOfferDismissed, setHeaderOfferDismissed] = useState(() => {
    try {
      if (typeof window !== 'undefined') {
        const bootOffers = (window as any).__TH_BOOT__?.platformOffers;
        const matchedBoot = Array.isArray(bootOffers)
          ? bootOffers.find(
              (o: any) =>
                o &&
                o.isActive &&
                o.status !== 'FINISHED' &&
                o.status !== 'PAUSED' &&
                o.placement !== 'EMAIL_ONLY' &&
                o.showHeaderBanner !== false
            )
          : null;
        const dismissedId = localStorage.getItem('th_header_offer_dismissed_id_v1');
        if (dismissedId && matchedBoot?.id && dismissedId === String(matchedBoot.id)) {
          return true;
        }
      }
    } catch {}
    return false;
  });
  const [headerCodeCopied, setHeaderCodeCopied] = useState(false);

  useEffect(() => {
    let active = true;
    const syncOffer = async (force = false) => {
      try {
        const bundle = await fetchSharedOfferBundle(force);
        if (!active) return;
        setOfferDisplaySettings(bundle.displaySettings);
        const matched = bundle.items.find(
          (o) =>
            o &&
            o.isActive &&
            o.status !== 'FINISHED' &&
            o.status !== 'PAUSED' &&
            o.placement !== 'EMAIL_ONLY' &&
            o.showHeaderBanner !== false
        );
        setHeaderOffer((prev) => {
          const next = matched || null;
          try {
            const dismissedId = localStorage.getItem('th_header_offer_dismissed_id_v1');
            if (next?.id && dismissedId === String(next.id)) {
              setHeaderOfferDismissed(true);
            } else if (next?.id && prev?.id !== next.id) {
              setHeaderOfferDismissed(false);
            }
          } catch {}
          return next;
        });
      } catch {}
    };
    void syncOffer(false);
    const onOffersUpdated = () => void syncOffer(true);
    window.addEventListener('tradeheaven_platform_offers_updated', onOffersUpdated);
    return () => {
      active = false;
      window.removeEventListener('tradeheaven_platform_offers_updated', onOffersUpdated);
    };
  }, []);

  const handleOpenDiscountPlansFromHeader = () => {
    const code = headerOffer?.promoCode || '';
    if (code) {
      try {
        sessionStorage.setItem('th_active_promo_code', code);
        sessionStorage.removeItem('th_promo_opted_out');
        window.dispatchEvent(new CustomEvent('tradeheaven_promo_applied', { detail: { promoCode: code } }));
      } catch {}
    }
    if (headerOffer?.ctaView === 'CUSTOM_URL' && headerOffer?.ctaUrl) {
      window.location.href = headerOffer.ctaUrl;
      return;
    }
    const targetView = (headerOffer?.ctaView as ActiveView) || 'PREMIUM_MEMBERSHIP';
    handleNavClick(targetView);
    if (targetView === 'PREMIUM_MEMBERSHIP' || targetView === 'PREMIUM_SERVICES') {
      setTimeout(() => {
        const grid = document.getElementById('subscription-plans-grid');
        if (grid) grid.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 180);
    }
  };

  const handleCopyHeaderPromo = (e: React.MouseEvent) => {
    e.stopPropagation();
    const code = headerOffer?.promoCode || '';
    if (!code) return;
    try {
      navigator.clipboard?.writeText(code);
      sessionStorage.setItem('th_active_promo_code', code);
      sessionStorage.removeItem('th_promo_opted_out');
      window.dispatchEvent(new CustomEvent('tradeheaven_promo_applied', { detail: { promoCode: code } }));
    } catch {}
    setHeaderCodeCopied(true);
    setTimeout(() => setHeaderCodeCopied(false), 2000);
  };

  const handleTopBarSyncLiveNow = async () => {
    setIsSyncingLive(true);
    setLiveSyncBadgeText('Syncing to Server...');
    try {
      await Promise.all([
        productImageManagerService.forceSyncToServer(),
        publishChangesToServer().catch(() => ({ success: true }))
      ]);
      setLiveSyncBadgeText('Synced Live (Incognito Ready)!');
      setTimeout(() => setLiveSyncBadgeText(''), 4000);
    } finally {
      setIsSyncingLive(false);
    }
  };

  const userMenuRef = useRef<HTMLDivElement>(null);
  const scopeMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
      if (scopeMenuRef.current && !scopeMenuRef.current.contains(e.target as Node)) {
        setScopeMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setScopeMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleNavClick = (view: ActiveView | string, options?: any) => {
    setUserMenuOpen(false);
    if (onNavigate) {
      onNavigate(view, options);
    } else if (setActiveView) {
      setActiveView(view as ActiveView);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCurrencySelect = (curr: Currency) => {
    if (onCurrencyChange) {
      onCurrencyChange(curr);
    } else if (setSelectedCurrency) {
      setSelectedCurrency(curr);
    }
  };

  const activeScopeConfig =
    HEADER_SEARCH_SCOPES.find((s) => s.value === searchScope) || HEADER_SEARCH_SCOPES[0];

  const renderScopeIcon = (scope: HeaderSearchScope, className: string) => {
    if (scope === 'SUPPLIERS') return <Building2 className={className} />;
    if (scope === 'BUYERS') return <Users className={className} />;
    if (scope === 'RFQS') return <FileText className={className} />;
    return <Package className={className} />;
  };

  const handleSearchSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = sanitizeSearchKeyword(searchTerm);
    if (trimmed !== searchTerm) {
      setSearchTerm(trimmed);
    }
    setUserMenuOpen(false);
    setScopeMenuOpen(false);

    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('tradeheaven_search_submitted', {
          detail: { query: trimmed, scope: searchScope }
        })
      );
    }

    const targetView = activeScopeConfig.view;
    if (onNavigateToSearch) {
      onNavigateToSearch(trimmed, targetView);
    } else {
      handleNavClick(targetView, { search: trimmed });
    }
  };

  const isPaidAndRegisteredMember = useMemo(() => {
    if (!currentUser) return false;
    if (currentUser.role === 'ADMIN') return true;
    const isRegisteredRole = currentUser.role === 'BUYER' || currentUser.role === 'SUPPLIER';
    if (!isRegisteredRole) return false;
    
    // Strictly require paid membership status, isPremium flag, or paid tier (GOLD/PLATINUM/SILVER)
    const isPaid = 
      currentUser.membershipStatus === 'paid' || 
      currentUser.isPremium === true ||
      (Boolean(currentUser.tier) && currentUser.tier !== 'FREE');
      
    return isPaid;
  }, [currentUser]);

  const handleLogout = () => {
    setUserMenuOpen(false);
    if (onLogout) {
      onLogout();
    } else {
      logout();
      setCurrentUser(null);
    }
  };

  const isAdmin = isStrictVerifiedRootAdmin(currentUser);

  const handleToggleTopBarRealtimeEdit = () => {
    if (!isAdmin) return;
    toggleLiveEditMode();
  };

  const handleOpenFundsTopUp = () => {
    setUserMenuOpen(false);
    handleNavClick('WALLET_TOPUP');
  };

  // Primary inline top-bar links
  const primaryNavItems: { label: string; view: ActiveView; activeMatch: ActiveView[] }[] = [
    { label: 'Home', view: 'HOMEPAGE', activeMatch: ['HOMEPAGE', 'MARKETPLACE_HOME', 'LANDING_PAGE'] },
    { label: 'Products', view: 'PRODUCT_DIRECTORY', activeMatch: ['PRODUCT_DIRECTORY'] },
    { label: 'Suppliers', view: 'SUPPLIERS_DIRECTORY', activeMatch: ['SUPPLIERS_DIRECTORY', 'VENDOR_PROFILE'] },
    { label: 'Buy Leads', view: 'BUY_LEADS', activeMatch: ['BUY_LEADS', 'RFQ_HUB'] },
    { label: 'Services', view: 'PREMIUM_SERVICES', activeMatch: ['PREMIUM_SERVICES', 'PREMIUM_MEMBERSHIP'] }
  ];

  // Marketplace & directory options inside the Account Toggle menu
  const accountMenuOptions: {
    label: string;
    view: ActiveView;
    icon: React.ComponentType<{ className?: string }>;
    activeMatch: ActiveView[];
    authOnly?: boolean;
    adminOnly?: boolean;
    dashboardTab?: string;
    openAddProduct?: boolean;
  }[] = [
    { label: 'Home', view: 'HOMEPAGE', icon: Home, activeMatch: ['HOMEPAGE', 'MARKETPLACE_HOME', 'LANDING_PAGE'] },
    { label: 'Trust Certificate', view: 'B2B_TRUST_CERTIFICATE', icon: ShieldCheck, activeMatch: ['B2B_TRUST_CERTIFICATE'] },
    { label: 'Trade Assurance Certificate', view: 'TRADE_ASSURANCE_CERTIFICATE', icon: ShieldCheck, activeMatch: ['TRADE_ASSURANCE_CERTIFICATE'] },
    { label: 'All-in-One Dashboard Hub', view: 'DASHBOARD', icon: LayoutDashboard, activeMatch: ['DASHBOARD', 'SUPPLIER_DASHBOARD'], authOnly: true },
    { label: 'My Storefront & Products', view: 'DASHBOARD', icon: Store, activeMatch: ['VENDOR_PROFILE'], authOnly: true, dashboardTab: 'MY_STOREFRONT', openAddProduct: false },
    { label: 'Wallet Funds Top-Up', view: 'WALLET_TOPUP', icon: Wallet, activeMatch: ['WALLET_TOPUP', 'MEDIATOR_ENGINE'], authOnly: true },
    { label: 'Supplier Bank & Withdrawals', view: 'SUPPLIER_WITHDRAWAL', icon: Landmark, activeMatch: ['SUPPLIER_WITHDRAWAL'], authOnly: true },
    { label: 'Direct Transfer & Mediation Guide', view: 'DIRECT_TRANSFER_GUIDE', icon: ShieldCheck, activeMatch: ['DIRECT_TRANSFER_GUIDE'] },
    { label: 'Products Catalog', view: 'PRODUCT_DIRECTORY', icon: Package, activeMatch: ['PRODUCT_DIRECTORY'] },
    { label: 'Admin: Product Media & Image Catalog Manager', view: 'PRODUCT_IMAGE_ADMIN' as ActiveView, icon: ImageIcon, activeMatch: ['PRODUCT_IMAGE_ADMIN' as ActiveView] },
    { label: 'Verified Suppliers', view: 'SUPPLIERS_DIRECTORY', icon: Building2, activeMatch: ['SUPPLIERS_DIRECTORY', 'VENDOR_PROFILE'] },
    { label: 'Verified Buyers', view: 'BUYERS_DIRECTORY', icon: Users, activeMatch: ['BUYERS_DIRECTORY', 'BUYER_PROFILE'] },
    { label: 'Buy Leads', view: 'BUY_LEADS', icon: TrendingUp, activeMatch: ['BUY_LEADS'] },
    { label: 'RFQ Hub & Tenders', view: 'RFQ_HUB', icon: FileText, activeMatch: ['RFQ_HUB'] },
    { label: 'Country Trade Hubs', view: 'COUNTRY_HUB', icon: Globe, activeMatch: ['COUNTRY_HUB'] },
    { label: 'Incoterms Calculator', view: 'INCOTERMS_CALCULATOR', icon: Calculator, activeMatch: ['INCOTERMS_CALCULATOR', 'TRADE_TOOLS'] },
    { label: 'News & Insights', view: 'INSIGHTS', icon: BookOpen, activeMatch: ['INSIGHTS'] },
    { label: 'Trust & Safety', view: 'TRUST_SAFETY', icon: ShieldCheck, activeMatch: ['TRUST_SAFETY'] },
    { label: 'Services & Plans', view: 'PREMIUM_SERVICES', icon: Briefcase, activeMatch: ['PREMIUM_SERVICES', 'PREMIUM_MEMBERSHIP'] },
    { label: 'Success Stories', view: 'SUCCESS_STORIES', icon: ShieldCheck, activeMatch: ['SUCCESS_STORIES'] },
    { label: 'Messages / Buyer Inquiries', view: 'SUPPLIER_MESSAGES', icon: MessageSquare, activeMatch: ['SUPPLIER_MESSAGES'], authOnly: true },
    { label: 'Negotiation Room', view: 'NEGOTIATION_ROOM', icon: MessageSquare, activeMatch: ['NEGOTIATION_ROOM'] },
    { label: 'Post Sell Offer', view: 'POST_SELL_OFFER', icon: PackagePlus, activeMatch: ['POST_SELL_OFFER'] },
    { label: 'About Us', view: 'ABOUT_US', icon: Info, activeMatch: ['ABOUT_US'] },
    { label: 'Work With Us', view: 'ONBOARD_WITH_US', icon: UserPlus, activeMatch: ['ONBOARD_WITH_US'] }
  ];

  const visibleMenuOptions = accountMenuOptions.filter(item => {
    if (item.view === 'PRODUCT_IMAGE_ADMIN' && !isAdmin) return false;
    if (item.adminOnly && !isAdmin) return false;
    if (item.authOnly && !currentUser) return false;
    return true;
  });

  return (
    <header className="sticky top-0 z-40 w-full bg-white border-b border-slate-200/90 shadow-2xs">
      {/* TradeWheel-Style Top Green Registration Strip */}
      {!currentUser && (
        <div className="w-full bg-[#65A30D] text-white px-3 sm:px-6 py-1.5 flex items-center justify-center gap-3 text-xs font-bold">
          <span className="truncate">List your Company in Trade Heaven</span>
          <button
            type="button"
            onClick={() => {
              if (onOpenRegisterFree) onOpenRegisterFree();
              else onOpenAuthModal();
            }}
            className="px-3 py-0.5 rounded bg-white hover:bg-slate-100 text-[#0F294D] text-[11px] font-extrabold shadow-2xs transition-colors cursor-pointer shrink-0"
          >
            Register Now
          </button>
        </div>
      )}

      {/* Persistent Top Admin Real-Time Change & Upload Bar on Every Page (Admin Only) */}
      {isAdmin && (
        <div
          id="top-admin-realtime-edit-bar"
          className="w-full bg-gradient-to-r from-slate-950 via-blue-950 to-slate-950 text-white border-b border-blue-800/60 px-2.5 sm:px-4 lg:px-6 py-1.5"
        >
          <div className="w-full px-2.5 sm:px-4 lg:px-6 xl:px-8 flex flex-wrap items-center justify-between gap-2">
            {/* Left: Admin Bar Identity & Real-Time Live Edit Toggle */}
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-blue-600/30 border border-blue-400/40 text-[10px] font-black uppercase tracking-wider text-blue-200">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Admin Live Bar</span>
              </span>

              <button
                type="button"
                onClick={handleToggleTopBarRealtimeEdit}
                data-testid="top-admin-enable-realtime-change-btn"
                className={`px-3 py-1 rounded-lg text-[11px] font-black flex items-center gap-1.5 transition-all cursor-pointer border shadow-xs ${
                  isLiveEditMode
                    ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 border-emerald-300 ring-2 ring-emerald-400/40'
                    : 'bg-blue-600 hover:bg-blue-500 text-white border-blue-400'
                }`}
                title="Toggle Real-Time Change & Upload Buttons on Every Image and Text Across Every Page"
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    isLiveEditMode ? 'bg-slate-950' : 'bg-emerald-300'
                  }`}
                />
                <Edit3 className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {isLiveEditMode
                    ? 'Real-Time Change & Upload: ENABLED (ON)'
                    : 'Enable Real-Time Change & Upload'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!isAdmin) return;
                  setShowAdminQuickUploadModal(true);
                }}
                data-testid="top-admin-quick-upload-btn"
                className="px-3 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-black flex items-center gap-1.5 transition-all cursor-pointer shadow-xs"
                title="Upload & Replace Any Product or Page Image in Real Time with Before/After Comparison"
              >
                <Upload className="w-3.5 h-3.5 shrink-0" />
                <span>Quick Upload &amp; Change Image (Before / After)</span>
              </button>
            </div>

            {/* Right: Product Image Studio & 1-Click Server/Incognito Sync */}
            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
              {liveSyncBadgeText && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 text-[10px] font-bold">
                  <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
                  <span>{liveSyncBadgeText}</span>
                </span>
              )}

              <button
                type="button"
                onClick={handleTopBarSyncLiveNow}
                disabled={isSyncingLive}
                className="px-2.5 py-1 rounded-lg bg-emerald-600/90 hover:bg-emerald-500 text-white text-[11px] font-bold flex items-center gap-1.5 border border-emerald-400/50 transition-colors cursor-pointer"
                title="Force-sync all uploaded images and changes to server so Incognito mode shows them immediately"
              >
                <RefreshCw className={`w-3 h-3 shrink-0 ${isSyncingLive ? 'animate-spin' : ''}`} />
                <span>{isSyncingLive ? 'Syncing...' : 'Sync & Publish Live (Incognito)'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!isAdmin) return;
                  handleNavClick('PRODUCT_IMAGE_ADMIN');
                }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1.5 border transition-colors cursor-pointer ${
                  activeView === 'PRODUCT_IMAGE_ADMIN'
                    ? 'bg-white text-slate-950 border-white'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-100 border-slate-600'
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>All Product Images Studio</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!isAdmin) return;
                  handleNavClick('CLIENT_ADMIN', { tab: 'CUSTOM_PAGE_BUILDER' });
                }}
                className="px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1.5 border bg-[#EA580C] hover:bg-[#C2410C] text-white border-orange-400/50 transition-colors cursor-pointer whitespace-nowrap"
                title="Create & Design New Pages with Elementor Page Builder"
              >
                <Layers className="w-3.5 h-3.5 shrink-0" />
                <span>Page Builder (Elementor)</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Live Dynamic Discount Banner (header > div:nth-of-type(2) Focus Slot) */}
      {headerOffer &&
        activeView !== 'PREMIUM_SERVICES' &&
        activeView !== 'PREMIUM_MEMBERSHIP' &&
        !headerOfferDismissed &&
        offerDisplaySettings.headerBannerEnabled &&
        headerOffer.showHeaderBanner !== false &&
        headerOffer.status !== 'FINISHED' &&
        headerOffer.status !== 'PAUSED' && (() => {
          const prices = computeOfferPlanPrices(
            headerOffer.discountPercent,
            headerOffer.eligiblePlans || 'BIG_PLANS_ONLY'
          );
          const emoji = headerOffer.chatEmoji || '🎉';
          const shortBadgeText =
            prices.discountPct > 0
              ? `${emoji} ${prices.discountPct}% OFF ${prices.includesBasic ? 'Paid Plans' : 'Big Plans'}`
              : `${emoji} ${headerOffer.badgeLabel || headerOffer.title}`;
          return (
            <div
              id="header-live-plan-discount-banner"
              role="region"
              aria-label={headerOffer.title || 'Live Plan Discount Offer Banner'}
              className="w-full bg-gradient-to-r from-[#041d17] via-[#0b362b] to-[#041d17] text-white border-y border-[#d4af37]/65 px-2.5 sm:px-6 py-2 shadow-sm"
            >
              <div className="max-w-7xl mx-auto flex flex-wrap sm:flex-nowrap items-center justify-between gap-1.5 sm:gap-3 min-w-0">
                <div
                  onClick={handleOpenDiscountPlansFromHeader}
                  className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 flex-1 cursor-pointer"
                >
                  {headerOffer.bannerImageUrl && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        window.dispatchEvent(
                          new CustomEvent('tradeheaven_open_offer_popup', { detail: { campaign: headerOffer } })
                        );
                      }}
                      title="View Offer Poster"
                      className="relative w-8 h-8 sm:w-9 sm:h-9 rounded-md overflow-hidden border border-[#d4af37]/80 bg-[#071f1b] shrink-0 shadow-xs hover:scale-105 transition-transform cursor-pointer"
                    >
                      <img
                        src={headerOffer.bannerImageUrl}
                        alt={headerOffer.title}
                        className="w-full h-full object-cover"
                      />
                    </button>
                  )}

                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/25 border border-emerald-400/50 text-emerald-200 text-[9px] sm:text-[10px] font-black uppercase tracking-wider shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                    <span>{headerOffer.badgeLabel ? headerOffer.badgeLabel.slice(0, 18) : 'LIVE OFFER'}</span>
                  </span>

                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-gradient-to-r from-[#d4af37] to-[#f1d275] text-[#041d17] text-[9px] sm:text-[10px] font-black uppercase tracking-wider shrink-0 shadow-xs">
                    <Tag className="w-2.5 h-2.5 shrink-0" />
                    <span>{shortBadgeText}</span>
                  </span>

                  {prices.discountPct > 0 ? (
                    <>
                      <span className="hidden lg:inline text-xs font-semibold text-emerald-50 truncate">
                        {headerOffer.title}: Establishment <strong className="text-[#f3d27a]">${prices.estFinal.toLocaleString()}/yr</strong> · VIP &amp; Advance Buyer <strong className="text-[#f3d27a]">${prices.vipFinal.toLocaleString()}/yr</strong>
                        <span className="text-emerald-200/75 font-normal">
                          {prices.includesBasic
                            ? ` · Basic $${prices.basicFinal.toLocaleString()}/yr`
                            : ' (Excludes Basic Plan)'}
                        </span>
                      </span>

                      <span className="hidden sm:inline lg:hidden text-[11px] font-semibold text-emerald-50 truncate">
                        Establishment <strong className="text-[#f3d27a]">${prices.estFinal.toLocaleString()}</strong> · VIP <strong className="text-[#f3d27a]">${prices.vipFinal.toLocaleString()}</strong>
                      </span>
                    </>
                  ) : (
                    <span className="hidden sm:inline text-xs font-semibold text-emerald-50 truncate">
                      {headerOffer.message}
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-1.5 w-full sm:w-auto shrink-0">
                  <div className="flex items-center gap-1.5">
                    {headerOffer.promoCode && (
                      <button
                        type="button"
                        onClick={handleCopyHeaderPromo}
                        title="Copy Promo Code"
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 border border-dashed border-[#d4af37]/80 text-[#f3d27a] font-mono text-[10px] font-black cursor-pointer transition-colors"
                      >
                        <span>{headerOffer.promoCode}</span>
                        {headerCodeCopied ? (
                          <Check className="w-2.5 h-2.5 text-emerald-300" />
                        ) : (
                          <Copy className="w-2.5 h-2.5 opacity-85" />
                        )}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        window.dispatchEvent(
                          new CustomEvent('tradeheaven_open_offer_popup', { detail: { campaign: headerOffer } })
                        )
                      }
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 border border-emerald-400/35 text-emerald-100 text-[10px] font-bold cursor-pointer transition-colors"
                    >
                      <ImageIcon className="w-3 h-3 text-[#f3d27a]" />
                      <span>{headerOffer.bannerImageUrl ? 'Poster' : 'Details'}</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={handleOpenDiscountPlansFromHeader}
                      className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1 rounded-md bg-gradient-to-r from-[#d4af37] to-[#f1d275] hover:from-[#e6c353] hover:to-[#f7df94] text-[#041d17] text-[10px] sm:text-[11px] font-black whitespace-nowrap cursor-pointer shadow-xs transition-all"
                    >
                      <span>
                        {headerOffer.ctaLabel ||
                          (prices.discountPct > 0 ? `Claim ${prices.discountPct}% OFF Plans` : 'Explore Offer')}
                      </span>
                      <ArrowRight className="w-3 h-3 shrink-0" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setHeaderOfferDismissed(true);
                        try {
                          if (headerOffer?.id) {
                            localStorage.setItem('th_header_offer_dismissed_id_v1', String(headerOffer.id));
                          }
                        } catch {}
                      }}
                      aria-label="Hide plan discount banner"
                      className="p-1 rounded hover:bg-white/10 text-emerald-100/75 hover:text-white cursor-pointer transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

      <div className="w-full px-2 sm:px-4 lg:px-6 xl:px-8 py-1.5 sm:py-2 flex flex-wrap items-center justify-between gap-1.5 sm:gap-2.5 min-w-0">
        {/* Zone 1: Brand Identity & Primary Navigation */}
        <div className="order-1 flex items-center gap-1.5 sm:gap-2.5 lg:gap-3 shrink-0 min-w-0">
          <button
            type="button"
            onClick={() => handleNavClick('HOMEPAGE')}
            aria-label="Trade Heaven Home"
            className="text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-lg cursor-pointer flex items-center shrink-0 group"
          >
            <TradeHeavenLogo size="md" subtitle={false} />
          </button>

          {/* Primary Inline Navigation Links */}
          <nav aria-label="Main Navigation" className="hidden lg:flex items-center gap-0.5 xl:gap-1.5 h-14 sm:h-16 shrink-0">
            {primaryNavItems.map(item => {
              const isActive = item.activeMatch.includes(activeView);
              return (
                <button
                  key={item.view}
                  type="button"
                  onMouseEnter={() => preloadRouteByView(item.view)}
                  onPointerDown={() => preloadRouteByView(item.view)}
                  onClick={() => handleNavClick(item.view)}
                  className={`relative h-full px-1.5 xl:px-2.5 text-xs font-semibold tracking-tight transition-colors flex items-center cursor-pointer whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'text-blue-600'
                      : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  <span>{item.label}</span>
                  {isActive && (
                    <span className="absolute bottom-0 inset-x-1.5 xl:inset-x-2 h-0.5 bg-blue-600 rounded-full" />
                  )}
                </button>
              );
            })}
            {headerCustomPages.map(cp => {
              const isCustomActive = activeView === 'CUSTOM_PAGE' && activeCustomSlug === cp.slug.toLowerCase();
              return (
                <button
                  key={cp.id}
                  type="button"
                  onClick={() => handleNavClick('CUSTOM_PAGE', { slug: cp.slug })}
                  className={`relative h-full px-1.5 xl:px-2.5 text-xs font-semibold tracking-tight transition-colors flex items-center cursor-pointer whitespace-nowrap shrink-0 ${
                    isCustomActive ? 'text-blue-600' : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  <span>{cp.navLabel || cp.title}</span>
                  {isCustomActive && (
                    <span className="absolute bottom-0 inset-x-1.5 xl:inset-x-2 h-0.5 bg-blue-600 rounded-full" />
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Zone 2: Global Search Bar with Manual Products / Suppliers / Buyers / RFQ Selector & Direct Search Button */}
        <div className="order-3 lg:order-2 relative w-full lg:w-auto lg:flex-1 min-w-0 lg:min-w-[260px] lg:max-w-xl xl:max-w-2xl lg:mx-3 pt-1 lg:pt-0">
          <form
            onSubmit={handleSearchSubmit}
            className="flex items-center w-full min-w-0 h-9 sm:h-10 rounded-xl bg-white border border-slate-300 focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-500/20 shadow-2xs transition-colors"
          >
            {/* Custom Enterprise Search Scope Dropdown: Products | Suppliers | Buyers | RFQ */}
            <div ref={scopeMenuRef} className="relative flex items-center h-full shrink-0">
              <button
                id="header-search-scope-select"
                type="button"
                aria-haspopup="listbox"
                aria-expanded={scopeMenuOpen}
                aria-label={`Search scope: ${activeScopeConfig.label}`}
                onClick={() => setScopeMenuOpen((prev) => !prev)}
                className={`h-full flex items-center gap-1.5 pl-2.5 sm:pl-3 pr-2 sm:pr-2.5 rounded-l-[11px] border-r border-slate-200 text-[11px] sm:text-xs font-bold transition-colors cursor-pointer select-none ${
                  scopeMenuOpen
                    ? 'bg-blue-50/90 text-blue-700'
                    : 'bg-slate-50/90 hover:bg-slate-100 text-slate-800 hover:text-blue-700'
                }`}
              >
                {renderScopeIcon(activeScopeConfig.value, `w-3.5 h-3.5 shrink-0 ${activeScopeConfig.triggerIconClass}`)}
                <span className="whitespace-nowrap">{activeScopeConfig.label}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform duration-150 ${
                    scopeMenuOpen ? 'rotate-180 text-blue-600' : ''
                  }`}
                />
              </button>

              {scopeMenuOpen && (
                <div
                  role="listbox"
                  aria-label="Choose search directory"
                  className="absolute left-0 top-full mt-2 w-64 sm:w-72 rounded-2xl bg-white border border-slate-200/90 shadow-2xl ring-1 ring-slate-900/5 p-2 z-[120]"
                >
                  <div className="px-2.5 pt-1 pb-2 mb-1 border-b border-slate-100 flex items-center justify-between">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                      Search Directory
                    </span>
                    <span className="text-[10px] font-semibold text-blue-600">
                      Select option
                    </span>
                  </div>

                  <div className="space-y-1">
                    {HEADER_SEARCH_SCOPES.map((opt) => {
                      const isSelected = searchScope === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onClick={() => {
                            setSearchScope(opt.value);
                            setScopeMenuOpen(false);
                            searchInputElRef.current?.focus();
                          }}
                          className={`w-full px-2.5 py-2 rounded-xl border text-left flex items-center gap-2.5 transition-all cursor-pointer group ${
                            isSelected
                              ? `${opt.activeRowClass} shadow-2xs`
                              : 'border-transparent hover:bg-slate-50 hover:border-slate-200/70'
                          }`}
                        >
                          <div
                            className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${opt.badgeClass}`}
                          >
                            {renderScopeIcon(opt.value, 'w-4 h-4')}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-bold text-slate-900 leading-tight">
                              {opt.label}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate mt-0.5">
                              {opt.description}
                            </div>
                          </div>
                          {isSelected && (
                            <CheckCircle2 className={`w-4 h-4 shrink-0 ${opt.activeCheckClass}`} />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Search Query Input (No Auto-Suggest — Instant Typing) */}
            <div className="relative flex-1 min-w-0 h-full flex items-center">
              <label htmlFor="header-global-search-input" className="sr-only">
                Search marketplace products, suppliers, and buy leads
              </label>
              <input
                ref={searchInputElRef}
                id="header-global-search-input"
                name="q"
                type="text"
                value={searchTerm}
                onFocus={() => {
                  searchInputFocusedRef.current = true;
                  setScopeMenuOpen(false);
                }}
                onBlur={() => {
                  searchInputFocusedRef.current = false;
                }}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={activeScopeConfig.placeholder}
                aria-label={activeScopeConfig.placeholder}
                className="w-full h-full min-w-0 bg-transparent pl-2.5 sm:pl-3 pr-7 text-[11px] sm:text-xs text-slate-900 placeholder-slate-400 font-medium focus:outline-none"
                autoComplete="off"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  className="absolute right-1.5 p-0.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                  title="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Direct Submit Search Button */}
            <button
              type="submit"
              className="h-full px-3 sm:px-4 rounded-r-[11px] bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-semibold text-[11px] sm:text-xs flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer whitespace-nowrap"
              title={`Search ${activeScopeConfig.label}`}
            >
              <Search className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Search</span>
            </button>
          </form>
        </div>

        {/* Zone 3: Wallet Balance, Primary CTA & Account Menu */}
        <div className="order-2 lg:order-3 flex items-center gap-1 sm:gap-1.5 lg:gap-2 shrink-0 ml-auto">
          <DownloadAppButton variant="header" />
          {/* Authenticated & Paid Registered Buyers/Suppliers Wallet Balance */}
          {isPaidAndRegisteredMember && currentUser && (
            <React.Suspense fallback={null}>
              <HeaderWalletBalance
                currentUser={currentUser}
                isActiveView={activeView === 'WALLET_TOPUP' || activeView === 'SUPPLIER_WITHDRAWAL' || activeView === 'MEDIATOR_ENGINE'}
                onOpenTopUp={handleOpenFundsTopUp}
                onOpenWithdrawalPage={() => handleNavClick('SUPPLIER_WITHDRAWAL')}
                onOpenLedger={() => handleNavClick('DASHBOARD')}
              />
            </React.Suspense>
          )}

          {/* Quick Access: SEO Health, Mail Open Rate & Renewal Insights (Admin Only) */}
          {isAdmin && (
            <div className="hidden lg:flex items-center gap-1 sm:gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => handleNavClick('CLIENT_ADMIN', { tab: 'seo-health' })}
                className={`flex h-8 sm:h-9 px-2 sm:px-2.5 rounded-lg font-bold text-xs items-center gap-1 sm:gap-1.5 transition-colors shrink-0 cursor-pointer whitespace-nowrap border ${
                  activeView === 'CLIENT_ADMIN' && new URLSearchParams(window.location.search).get('tab') === 'seo-health'
                    ? 'bg-blue-600 text-white border-blue-700 shadow-xs'
                    : 'bg-blue-50 hover:bg-blue-100 text-blue-800 border-blue-300'
                }`}
                title="Monitor Global Organic Traffic & Keyword Visibility Map"
              >
                <Activity className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden xl:inline">SEO Health</span>
                <span className="xl:hidden">SEO</span>
              </button>

              <button
                type="button"
                onClick={() => handleNavClick('RENEWAL_INSIGHTS')}
                className={`flex h-8 sm:h-9 px-2 sm:px-2.5 rounded-lg font-bold text-xs items-center gap-1 sm:gap-1.5 transition-colors shrink-0 cursor-pointer whitespace-nowrap border ${
                  activeView === 'RENEWAL_INSIGHTS' || activeView === 'RENEWAL_EMAIL_EDITOR'
                    ? 'bg-emerald-600 text-white border-emerald-700 shadow-xs'
                    : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-300'
                }`}
                title="Check Mail Open Rates, Click-Through Rates & Renewal Conversions"
              >
                <TrendingUp className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden xl:inline">Mail Open Rate</span>
                <span className="xl:hidden">Mail Rate</span>
              </button>

              <button
                type="button"
                onClick={() => handleNavClick('MAIL_DELIVERY_HISTORY')}
                className={`flex h-8 sm:h-9 px-2 sm:px-2.5 rounded-lg font-bold text-xs items-center gap-1 sm:gap-1.5 transition-colors shrink-0 cursor-pointer whitespace-nowrap border ${
                  activeView === 'MAIL_DELIVERY_HISTORY'
                    ? 'bg-blue-600 text-white border-blue-700 shadow-xs'
                    : 'bg-blue-50 hover:bg-blue-100 text-blue-800 border-blue-300'
                }`}
                title="View full Mail Delivery History & Telemetry logs"
              >
                <Mail className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden xl:inline">Mail History</span>
                <span className="xl:hidden">Mail Logs</span>
              </button>
            </div>
          )}

          {currentUser && (
            <NotificationBell onNavigate={handleNavClick} />
          )}

          {/* Account & Navigation Toggle Bar Dropdown */}
          <div className="relative shrink-0 z-50" ref={userMenuRef}>
            {currentUser ? (
              <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setUserMenuOpen(prev => !prev)}
                  className="h-8 sm:h-9 pl-1.5 sm:pl-2 pr-1.5 sm:pr-2.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 flex items-center gap-1.5 transition-colors text-left cursor-pointer shrink-0 shadow-2xs"
                  title="Open Toggle Bar & Account Menu"
                  data-testid="header-account-button"
                >
                  <Menu className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                  <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-full overflow-hidden bg-slate-200 border border-slate-300/80 shrink-0 flex items-center justify-center">
                    <SafeImage
                      src={currentUser.avatarUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&auto=format&fit=crop&q=80'}
                      alt={currentUser.name}
                      type="avatar"
                      disableLiveUpload={true}
                      className="w-full h-full object-cover rounded-full"
                    />
                  </div>
                  <div className="flex flex-col leading-none max-w-[100px] sm:max-w-[130px] shrink-0 text-left">
                    <div className="text-[11px] sm:text-xs font-semibold text-slate-900 truncate">
                      {currentUser.name.split(' ')[0]}
                    </div>
                    <div className="text-[9px] sm:text-[10px] text-slate-500 font-medium mt-0.5 truncate uppercase tracking-wider">
                      {currentUser.role}
                    </div>
                  </div>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-slate-500 shrink-0 transition-transform duration-150 ${
                      userMenuOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {/* Direct Logout Button (Hidden on smaller screens; available inside Account menu) */}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="hidden xl:flex h-8 sm:h-9 px-2 xl:px-2.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-semibold text-xs items-center gap-1.5 transition-colors cursor-pointer shrink-0 whitespace-nowrap shadow-2xs"
                  title="Sign Out / Logout"
                  data-testid="header-logout-button"
                >
                  <LogOut className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                  <span className="hidden 2xl:inline">Logout</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setUserMenuOpen(false);
                    if (onOpenRegisterFree) {
                      onOpenRegisterFree();
                    } else {
                      onOpenAuthModal();
                    }
                  }}
                  className="h-8 sm:h-9 px-2.5 sm:px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white border border-emerald-700 font-semibold text-[11px] sm:text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  title="Register New Corporate Account"
                  data-testid="header-register-button"
                >
                  <UserPlus className="w-3.5 h-3.5 shrink-0" />
                  <span>Register</span>
                </button>

                <button
                  type="button"
                  onClick={() => setUserMenuOpen(prev => !prev)}
                  className="h-8 sm:h-9 px-2 sm:px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold text-[11px] sm:text-xs flex items-center gap-1 sm:gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  title="Open Toggle Bar & Account Menu"
                  data-testid="header-account-button"
                >
                  <Menu className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span className="hidden sm:inline">Menu &amp; Account</span>
                  <span className="sm:hidden">Menu</span>
                  <ChevronDown
                    className={`w-3 h-3 sm:w-3.5 sm:h-3.5 text-slate-400 shrink-0 transition-transform duration-150 ${
                      userMenuOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
              </div>
            )}

            {/* Account & Navigation Toggle Menu Dropdown */}
            {userMenuOpen && (
              <div className="absolute right-0 top-full mt-2 w-[min(92vw,24rem)] max-h-[82vh] overflow-y-auto bg-white rounded-2xl shadow-2xl border border-slate-200 p-3 z-[100] text-slate-800">
                {/* User Identity or Sign In Header */}
                {currentUser ? (
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/70 mb-2.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-bold text-xs text-slate-900 truncate">
                          {currentUser.name}
                        </div>
                        <div className="text-[10px] text-slate-500 font-mono truncate">
                          {currentUser.email}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => {
                              try {
                                sessionStorage.setItem('th_client_admin_active_tab', 'RBAC_USERS');
                                sessionStorage.setItem('th_open_add_user_modal', 'true');
                              } catch {}
                              handleNavClick('CLIENT_ADMIN', { tab: 'DATABASE' });
                              setTimeout(() => {
                                window.dispatchEvent(
                                  new CustomEvent('tradeheaven_admin_switch_tab', {
                                    detail: { tab: 'DATABASE' }
                                  })
                                );
                                window.dispatchEvent(new CustomEvent('tradeheaven_open_user_registration'));
                              }, 60);
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold flex items-center gap-1 shrink-0 cursor-pointer whitespace-nowrap shadow-2xs"
                            title="Register & Add New Users"
                          >
                            <UserPlus className="w-3.5 h-3.5" />
                            <span>User Registration</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            handleNavClick('DASHBOARD', {
                              tab: 'MY_STOREFRONT',
                              subSection: 'PRODUCTS',
                              openAddProduct: true
                            })
                          }
                          className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold flex items-center gap-1 shrink-0 cursor-pointer whitespace-nowrap"
                          title="Add products & manage your public storefront"
                        >
                          <Store className="w-3.5 h-3.5" />
                          <span>My Storefront</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleNavClick('DASHBOARD')}
                          className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold flex items-center gap-1 shrink-0 cursor-pointer whitespace-nowrap"
                        >
                          <LayoutDashboard className="w-3.5 h-3.5" />
                          <span>Dashboard</span>
                        </button>
                      </div>
                    </div>
                    {onOpenStorefront && (
                      <div className="flex items-center justify-between pt-1.5 border-t border-slate-200/80 text-[11px]">
                        <button
                          type="button"
                          onClick={() => {
                            setUserMenuOpen(false);
                            onOpenStorefront(resolveUserStorefrontId(currentUser));
                          }}
                          className="text-blue-600 hover:text-blue-700 font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <Eye className="w-3 h-3" />
                          <span>Preview Public Storefront</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleNavClick('DASHBOARD', {
                              tab: 'MY_STOREFRONT',
                              subSection: 'BRANDING'
                            })
                          }
                          className="text-slate-600 hover:text-slate-900 font-semibold cursor-pointer"
                        >
                          Edit Logo &amp; Info
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/70 mb-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-slate-900">
                          Trade Heaven Account
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          Sign in or register new user
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setUserMenuOpen(false);
                            onOpenAuthModal();
                          }}
                          className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                        >
                          <LogIn className="w-3.5 h-3.5" />
                          <span>Sign In</span>
                        </button>
                        {onOpenRegisterFree && (
                          <button
                            type="button"
                            onClick={() => {
                              setUserMenuOpen(false);
                              onOpenRegisterFree();
                            }}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          >
                            <UserPlus className="w-3.5 h-3.5" />
                            <span>User Registration</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* All Marketplace & Directory Options (Strictly Visible After Login) */}
                {currentUser && (
                  <div className="pt-1 pb-1">
                    <div className="text-[11px] font-semibold text-slate-400 px-2 mb-1.5">
                      Toggle Menu · Marketplace &amp; Directories
                    </div>
                    <div className="grid grid-cols-2 gap-1">
                      {visibleMenuOptions.map(item => {
                        const Icon = item.icon;
                        const isActive = item.activeMatch.includes(activeView);
                        return (
                          <button
                            key={item.label}
                            type="button"
                            onClick={() => {
                              if (item.dashboardTab) {
                                handleNavClick('DASHBOARD', {
                                  tab: item.dashboardTab,
                                  subSection: 'PRODUCTS',
                                  openAddProduct: Boolean(item.openAddProduct)
                                });
                              } else if (item.view === 'MEDIATOR_ENGINE' || item.label.includes('Top-Up')) {
                                handleOpenFundsTopUp();
                              } else if (item.label.includes('Dashboard')) {
                                handleNavClick('DASHBOARD');
                              } else if (item.view === 'ONBOARD_WITH_US' && onOpenOnboardModal) {
                                setUserMenuOpen(false);
                                onOpenOnboardModal();
                              } else {
                                handleNavClick(item.view);
                              }
                            }}
                            className={`px-2.5 py-2 rounded-lg text-left text-xs font-medium flex items-center gap-2 transition-colors cursor-pointer ${
                              isActive
                                ? 'bg-blue-50 text-blue-600 font-semibold'
                                : 'text-slate-700 hover:bg-slate-50 hover:text-slate-950'
                            }`}
                          >
                            <Icon className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-blue-600' : 'text-slate-400'}`} />
                            <span className="truncate">{item.label}</span>
                          </button>
                        );
                      })}

                      <button
                        type="button"
                        onClick={() => {
                          setUserMenuOpen(false);
                          if (onOpenContactModal) {
                            onOpenContactModal();
                          } else {
                            handleNavClick('CONTACT_US');
                          }
                        }}
                        className={`px-2.5 py-2 rounded-lg text-left text-xs font-medium flex items-center gap-2 transition-colors cursor-pointer ${
                          activeView === 'CONTACT_US'
                            ? 'bg-blue-50 text-blue-600 font-semibold'
                            : 'text-slate-700 hover:bg-slate-50 hover:text-slate-950'
                        }`}
                      >
                        <Headphones className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                        <span className="truncate">Contact Desk</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Quick Utilities: Language, Currency & Share Page */}
                <div className="border-t border-slate-100 mt-2 pt-2.5 px-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <LanguageRegionSelector variant="compact" />
                    <select
                      id="header-currency-select"
                      name="currency"
                      aria-label="Select Currency"
                      value={selectedCurrency}
                      onChange={e => handleCurrencySelect(e.target.value as Currency)}
                      className="bg-slate-100 hover:bg-slate-200/70 rounded-md px-2 py-1 text-xs font-semibold text-slate-700 focus:outline-none cursor-pointer tabular-nums"
                    >
                      {CURRENCY_OPTIONS.map(c => (
                        <option key={c.code} value={c.code}>
                          {c.code} ({c.symbol})
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setUserMenuOpen(false);
                      const cleanSearch = sanitizeSearchKeyword(searchTerm);
                      window.dispatchEvent(
                        new CustomEvent('tradeheaven_open_share', {
                          detail: {
                            type: cleanSearch ? 'SEARCH' : 'PAGE',
                            view: activeView,
                            search: cleanSearch || undefined,
                            title: cleanSearch
                              ? `"${cleanSearch}" — ${activeView === 'BUY_LEADS' ? 'Active Wholesale Buy Leads & Buyer RFQs' : 'Wholesale Suppliers, Products & RFQs'} | Trade Heaven`
                              : document.title
                          }
                        })
                      );
                    }}
                    className="px-2.5 py-1 rounded-md border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Share2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    <span>{sanitizeSearchKeyword(searchTerm) ? 'Share Search' : 'Share'}</span>
                  </button>
                </div>

                {/* Admin & Email Analytics Control Options (Strictly Admin Only) */}
                {isAdmin && (
                  <div className="border-t border-slate-100 mt-2 pt-2 px-2">
                    <div className="text-[11px] font-semibold text-slate-400 mb-1">
                      Email Analytics &amp; Admin Controls
                    </div>
                    <div className="grid grid-cols-2 gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          if (!isAdmin) return;
                          try {
                            sessionStorage.setItem('th_client_admin_active_tab', 'RBAC_USERS');
                            sessionStorage.setItem('th_open_add_user_modal', 'true');
                          } catch {}
                          handleNavClick('CLIENT_ADMIN', { tab: 'DATABASE' });
                          setTimeout(() => {
                            window.dispatchEvent(
                              new CustomEvent('tradeheaven_admin_switch_tab', {
                                detail: { tab: 'DATABASE' }
                              })
                            );
                            window.dispatchEvent(new CustomEvent('tradeheaven_open_user_registration'));
                          }, 60);
                        }}
                        className="col-span-2 px-2.5 py-2 text-left text-xs font-bold bg-emerald-600 hover:bg-emerald-700 rounded-lg flex items-center justify-center gap-2 text-white border border-emerald-700 transition-colors cursor-pointer shadow-2xs"
                      >
                        <UserPlus className="w-3.5 h-3.5 text-white shrink-0" />
                        <span className="truncate">User Registration (+ Add New User)</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleNavClick('CLIENT_ADMIN', { tab: 'seo-health' })}
                        className="px-2.5 py-2 text-left text-xs font-bold bg-blue-50 hover:bg-blue-100 rounded-lg flex items-center gap-2 text-blue-800 border border-blue-200 transition-colors cursor-pointer"
                      >
                        <Activity className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                        <span className="truncate">SEO Health &amp; Map</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleNavClick('RENEWAL_INSIGHTS')}
                        className="px-2.5 py-2 text-left text-xs font-bold bg-emerald-50 hover:bg-emerald-100 rounded-lg flex items-center gap-2 text-emerald-800 border border-emerald-200 transition-colors cursor-pointer"
                      >
                        <TrendingUp className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span className="truncate">Mail Open Rate</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleNavClick('RENEWAL_EMAIL_EDITOR')}
                        className="px-2.5 py-2 text-left text-xs font-bold bg-indigo-50 hover:bg-indigo-100 rounded-lg flex items-center gap-2 text-indigo-800 border border-indigo-200 transition-colors cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                        <span className="truncate">Renewal HTML Editor</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleNavClick('PRODUCT_IMAGE_ADMIN')}
                        className="px-2.5 py-2 text-left text-xs font-medium hover:bg-slate-50 rounded-lg flex items-center gap-2 text-slate-700 hover:text-blue-600 transition-colors cursor-pointer"
                      >
                        <ImageIcon className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                        <span className="truncate">Product Images</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleNavClick('CLIENT_ADMIN')}
                        className="px-2.5 py-2 text-left text-xs font-medium hover:bg-slate-50 rounded-lg flex items-center gap-2 text-slate-700 hover:text-indigo-600 transition-colors cursor-pointer"
                      >
                        <ShieldCheck className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                        <span className="truncate">Admin Portal</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleNavClick('CLIENT_ADMIN', { tab: 'CUSTOM_PAGE_BUILDER' })}
                        className="col-span-2 px-2.5 py-2 text-left text-xs font-bold bg-[#0F294D] hover:bg-blue-900 rounded-lg flex items-center gap-2 text-white border border-blue-900 transition-colors cursor-pointer"
                      >
                        <Layers className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <span className="truncate">Custom Page Builder (Elementor Pro)</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleNavClick('CMS_MANAGEMENT')}
                        className="px-2.5 py-2 text-left text-xs font-medium hover:bg-slate-50 rounded-lg flex items-center gap-2 text-slate-700 hover:text-amber-700 transition-colors cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                        <span className="truncate">CMS Editor</span>
                      </button>

                      {onOpenDbModal && (
                        <button
                          type="button"
                          onClick={() => {
                            setUserMenuOpen(false);
                            onOpenDbModal();
                          }}
                          className="px-2.5 py-2 text-left text-xs font-medium hover:bg-slate-50 rounded-lg flex items-center gap-2 text-slate-700 hover:text-slate-950 transition-colors cursor-pointer"
                        >
                          <Database className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                          <span className="truncate">DB &amp; Backups</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {currentUser && (
                  <div className="border-t border-slate-100 mt-2 pt-2 px-2">
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full px-2.5 py-2 text-left text-xs font-semibold hover:bg-rose-50 text-rose-600 rounded-lg flex items-center gap-2 transition-colors cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5 text-rose-500" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile & Tablet Scrollable Quick-Navigation Strip (< xl) */}
      <nav
        aria-label="Mobile Quick Navigation"
        className="xl:hidden border-t border-slate-200/70 bg-slate-50/90 px-2.5 py-1.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar"
      >
        {[
          { label: 'Home', view: 'HOMEPAGE' as ActiveView, activeMatch: ['HOMEPAGE', 'MARKETPLACE_HOME', 'LANDING_PAGE'] as ActiveView[] },
          { label: 'Products', view: 'PRODUCT_DIRECTORY' as ActiveView, activeMatch: ['PRODUCT_DIRECTORY'] as ActiveView[] },
          { label: 'Suppliers', view: 'SUPPLIERS_DIRECTORY' as ActiveView, activeMatch: ['SUPPLIERS_DIRECTORY', 'VENDOR_PROFILE'] as ActiveView[] },
          { label: 'Buy Leads', view: 'BUY_LEADS' as ActiveView, activeMatch: ['BUY_LEADS', 'RFQ_HUB'] as ActiveView[] },
          ...(currentUser
            ? [{ label: 'Dashboard', view: 'DASHBOARD' as ActiveView, activeMatch: ['DASHBOARD'] as ActiveView[] }]
            : []),
          { label: 'Services', view: 'PREMIUM_SERVICES' as ActiveView, activeMatch: ['PREMIUM_SERVICES', 'PREMIUM_MEMBERSHIP'] as ActiveView[] }
        ].map((item) => {
          const isActive = item.activeMatch.includes(activeView);
          return (
            <button
              key={item.view}
              type="button"
              onClick={() => handleNavClick(item.view)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isActive
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
              }`}
            >
              {item.label}
            </button>
          );
        })}
        {headerCustomPages.map(cp => {
          const isCustomActive = activeView === 'CUSTOM_PAGE' && activeCustomSlug === cp.slug.toLowerCase();
          return (
            <button
              key={cp.id}
              type="button"
              onClick={() => handleNavClick('CUSTOM_PAGE', { slug: cp.slug })}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isCustomActive
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
              }`}
            >
              {cp.navLabel || cp.title}
            </button>
          );
        })}
      </nav>

      {/* Top Admin Bar Real-Time Quick Upload & Before/After Modal (Lazy-loaded for Admin only) */}
      {showAdminQuickUploadModal && (
        <React.Suspense fallback={null}>
          <HeaderQuickUploadModal
            products={products}
            onClose={() => setShowAdminQuickUploadModal(false)}
            onNavigate={handleNavClick}
          />
        </React.Suspense>
      )}
    </header>
  );
};

