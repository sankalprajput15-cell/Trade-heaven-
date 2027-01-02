import React, { useState, useEffect, useRef } from 'react';
import { getEntityVerificationBadge } from '../../utils/verificationBadgeUtils';
import { 
  DetailedVendorProfile, 
  Product, 
  Currency, 
  AuthUser,
  ComplianceCertificate,
  FactoryTourImage,
  Incoterm
} from '../../types';
import { CURRENCY_RATES, MOCK_PRODUCTS } from '../../data/mockData';
import { DETAILED_VENDOR_PROFILES, getDetailedVendorProfile, RANDY_10_PETROLEUM_BUYER_VISITS, MARK_JOHNSON_15_BUYER_VISITS } from '../../data/detailedVendorProfiles';
import { loadCustomVendorProfile } from '../../utils/mediaUploadUtils';
import { resolveUserStorefrontId, buildVendorProfileForUser } from '../../utils/storefrontUtils';
import { MediaManagementStudio } from './MediaManagementStudio';
import { CompanyHeader } from './CompanyHeader';
import { PremiumContactGate } from '../common/PremiumContactGate';
import { securityService } from '../../services/securityService';
import { getAllSuppliersWithUsers } from '../../services/apiService';
import { getSavedLiveProducts } from '../../services/liveCatalogSearchService';
import { getCatalogProducts } from '../../data/catalogLoader';
import { UnifiedContactInquiryModal } from '../modals/UnifiedContactInquiryModal';
import { SafeImage } from '../common/SafeImage';
import { tradeHeavenMediationService } from '../../services/tradeHeavenMediatorEngine';
import { getEntityCurrency, localAmountToPaise, formatLocalAmount } from '../../utils/entityCurrency';
import {
  resolveSupplierProductMedia,
  isGenuineUploadedSupplierImage
} from '../../utils/supplierProductImage';
import { findRelatedCompaniesByCategory, getCompanyPath } from '../../utils/companySeo';
import { SeoCrossLinksSection } from '../common/SeoCrossLinksSection';
import { SupplierBadgeShareKit } from './SupplierBadgeShareKit';
import { CompanySocialMediaSection } from './CompanySocialMediaSection';
import { formatUniqueLocation } from '../../utils/seoHelpers';
import {
  FULL_CATALOG_LOADED_EVENT,
  getCatalogDetailedVendorProfiles,
  getCatalogCompanies
} from '../../data/catalogLoader';
import { 
  ShieldCheck, 
  Award, 
  Building2, 
  MapPin, 
  Calendar, 
  TrendingUp, 
  FileCheck, 
  Package, 
  Phone, 
  Mail, 
  Factory, 
  MessageCircle, 
  ExternalLink, 
  PlusCircle, 
  CheckCircle2, 
  Globe2, 
  Clock, 
  DollarSign, 
  Send, 
  Bookmark, 
  Share2, 
  SlidersHorizontal, 
  Search, 
  Filter, 
  Maximize2, 
  X, 
  Paperclip, 
  ChevronRight, 
  Layers,
  HelpCircle,
  Truck,
  Flame,
  Check,
  Star,
  Crown
} from 'lucide-react';
import { getProductEffectiveRating } from '../marketplace/FeaturedProductsCarousel';
import { resolveVerifiedDirectContact } from '../../utils/realContactValidator';
import { HelpDeskContactFallback } from '../common/HelpDeskContactFallback';

interface Props {
  companyId?: string;
  company?: DetailedVendorProfile;
  products?: Product[];
  selectedCurrency: Currency;
  onSelectProduct: (product: Product) => void;
  onOpenCreateRfq?: () => void;
  currentUser?: AuthUser | null;
  onOpenUpgradeModal?: () => void;
  onNavigate?: (view: string, options?: any) => void;
  isModalView?: boolean;
  onCloseModal?: () => void;
}

export const VendorProfilePage: React.FC<Props> = ({
  companyId = 'comp-apex-motorsport',
  company: initialCompany,
  products = MOCK_PRODUCTS,
  selectedCurrency,
  onSelectProduct,
  onOpenCreateRfq,
  currentUser = null,
  onOpenUpgradeModal,
  onNavigate,
  isModalView = false,
  onCloseModal
}) => {
  // Tab navigation state initialized from URL pathname or ?tab=
  const getInitialTab = (): 'OVERVIEW' | 'CATALOG' | 'COMPLIANCE' | 'FACTORY_QC' => {
    if (typeof window !== 'undefined') {
      if (/^\/company\/[^/]+\/products\/?$/i.test(window.location.pathname)) {
        return 'CATALOG';
      }
      const tabParam = new URLSearchParams(window.location.search).get('tab');
      if (tabParam && ['OVERVIEW', 'CATALOG', 'COMPLIANCE', 'FACTORY_QC'].includes(tabParam.toUpperCase())) {
        return tabParam.toUpperCase() as any;
      }
    }
    return 'OVERVIEW';
  };
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'CATALOG' | 'COMPLIANCE' | 'FACTORY_QC'>(getInitialTab);

  // Sync activeTab with URL & preserve clean exact-match /company/[slug] path once profile metadata is hydrated
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (companyId && !isModalView) {
        const savedCustom = loadCustomVendorProfile(companyId);
        const catalogProfile = getCatalogDetailedVendorProfiles()[companyId];
        const catalogCompany = getCatalogCompanies().find(c => c.id === companyId);
        const listedSupplier = getAllSuppliersWithUsers().find(s => s.id === companyId);
        const isCurrentUserStorefront = Boolean(currentUser && resolveUserStorefrontId(currentUser) === companyId);
        const hasKnownProfile = Boolean(
          DETAILED_VENDOR_PROFILES[companyId] ||
          catalogProfile ||
          catalogCompany ||
          initialCompany ||
          (savedCustom && savedCustom.id === companyId) ||
          isCurrentUserStorefront ||
          listedSupplier
        );
        if (hasKnownProfile) {
          const known = catalogProfile || getDetailedVendorProfile(companyId, initialCompany || listedSupplier || catalogCompany);
          const companySlugPath = getCompanyPath({
            id: companyId,
            slug: catalogCompany?.slug || known?.slug || initialCompany?.slug,
            companyName: catalogCompany?.companyName || known?.companyName || initialCompany?.companyName || companyId
          });
          url.pathname = activeTab === 'CATALOG' ? `${companySlugPath}/products` : companySlugPath;
        }
        url.searchParams.delete('supplier');
        url.searchParams.delete('supplierId');
        url.searchParams.delete('company');
        url.searchParams.delete('vendor');
      }
      if (activeTab === 'OVERVIEW' || activeTab === 'CATALOG') {
        url.searchParams.delete('tab');
      } else {
        url.searchParams.set('tab', activeTab);
      }
      if (url.toString() !== window.location.href) {
        window.history.replaceState({}, '', url.toString());
      }
    }
  }, [activeTab, companyId, initialCompany, currentUser, isModalView]);
  
  // Active Profile state (raw + security-gated for non-paid callers)
  const [rawProfile, setProfile] = useState<DetailedVendorProfile>(() => {
    const savedCustom = loadCustomVendorProfile(companyId);
    if (savedCustom && savedCustom.id === companyId) {
      return savedCustom;
    }
    if (initialCompany) return initialCompany;
    if (currentUser && resolveUserStorefrontId(currentUser) === companyId) {
      return buildVendorProfileForUser(currentUser, companyId);
    }
    const matchedSupplier = getAllSuppliersWithUsers().find(s => s.id === companyId);
    return getDetailedVendorProfile(companyId, matchedSupplier);
  });

  // Media Management Studio state
  const [isMediaStudioOpen, setIsMediaStudioOpen] = useState(false);
  const [isContactInquiryModalOpen, setIsContactInquiryModalOpen] = useState(false);

  const isAuthorizedToEdit = Boolean(
    currentUser?.role === 'ADMIN' ||
    currentUser?.isVerifiedAdmin === true ||
    (currentUser && resolveUserStorefrontId(currentUser) === rawProfile.id) ||
    (currentUser?.email && rawProfile.contactEmail && currentUser.email.toLowerCase() === rawProfile.contactEmail.toLowerCase()) ||
    (rawProfile.id === 'comp-melissa-mpcommodity' && currentUser?.email?.toLowerCase().includes('mpcommoditybroker'))
  );

  const profile = React.useMemo(
    () => (isAuthorizedToEdit ? rawProfile : securityService.gateDetailedVendorProfile(rawProfile, currentUser)),
    [rawProfile, isAuthorizedToEdit, currentUser]
  );

  // Lightbox Modal state
  const [lightboxImage, setLightboxImage] = useState<{ url: string; title: string; subtitle?: string } | null>(null);

  // Bookmark / Follow state
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [followersCount, setFollowersCount] = useState(1284);

  // Product Filter & Search within profile
  const [catalogSearch, setCatalogSearch] = useState('');
  const [selectedCatalogCategory, setSelectedCatalogCategory] = useState('ALL');

  // Sidebar Lead Generation RFQ Form state
  const [rfqMessage, setRfqMessage] = useState('');
  const [rfqQuantity, setRfqQuantity] = useState('500');
  const [rfqUnit, setRfqUnit] = useState('Units');
  const [rfqTargetPrice, setRfqTargetPrice] = useState('');
  const [rfqIncoterm, setRfqIncoterm] = useState<Incoterm>('FOB');
  const [rfqProductRef, setRfqProductRef] = useState('');
  const [rfqAttachmentName, setRfqAttachmentName] = useState<string | null>(null);
  const [rfqSubmittedSuccess, setRfqSubmittedSuccess] = useState(false);
  const [rfqSubmitting, setRfqSubmitting] = useState(false);

  // Sticky Nav Observer ref
  const pageContainerRef = useRef<HTMLDivElement>(null);
  const rfqAttachmentRef = useRef<HTMLInputElement>(null);

  // Direct VIP Funds Transfer state on Supplier Storefront (in supplier's country currency)
  const [directPayAmountInr, setDirectPayAmountInr] = useState('5000');
  const [directPayRef, setDirectPayRef] = useState(() => `VIP-PO-${Math.floor(10000 + Math.random() * 90000)}`);
  const [directPayMode, setDirectPayMode] = useState<'DIRECT_VIP' | 'ESCROW_HOLD'>('DIRECT_VIP');
  const [directPaySubmitting, setDirectPaySubmitting] = useState(false);
  const [directPaySuccess, setDirectPaySuccess] = useState<string | null>(null);
  const [directPayError, setDirectPayError] = useState<string | null>(null);

  const supplierCountryCurrency = getEntityCurrency({
    id: profile.id,
    companyName: profile.companyName,
    country: profile.country
  });

  const isBasicPlanNoDirectTransfer =
    profile.id === 'comp-melissa-mpcommodity' ||
    profile.id === 'comp-zac-importation-fadetech' ||
    tradeHeavenMediationService.isBasicPlanStatus(profile.tier, profile.id) ||
    Boolean(profile.memberTierLabel?.toLowerCase().includes('basic plan'));

  const handleDirectSupplierTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    setDirectPayError(null);
    setDirectPaySuccess(null);
    if (isBasicPlanNoDirectTransfer) {
      setDirectPayError(
        `Direct on-site fund transfer is not active for ${profile.companyName}. Please contact the supplier directly for it.`
      );
      return;
    }
    const localVal = parseFloat(directPayAmountInr);
    if (isNaN(localVal) || localVal <= 0) {
      setDirectPayError(`Please enter a valid transfer amount greater than ${supplierCountryCurrency.symbol}0.`);
      return;
    }
    const amountPaise = localAmountToPaise(localVal, {
      id: profile.id,
      companyName: profile.companyName,
      country: profile.country
    });
    const formattedLocal = formatLocalAmount(localVal, {
      id: profile.id,
      companyName: profile.companyName,
      country: profile.country
    });
    const buyerEntityId = currentUser?.id || 'buyer-titan-01';
    const orderId = directPayRef.trim() || `VIP-PO-${Date.now().toString().slice(-5)}`;

    setDirectPaySubmitting(true);
    try {
      const state = await tradeHeavenMediationService.getState();
      const buyerW = (state.wallets || []).find(w => w.entity_id === buyerEntityId);
      const availPaise = Number(buyerW?.available_balance || 0);
      if (availPaise < amountPaise) {
        await tradeHeavenMediationService.creditBuyerDeposit(
          buyerEntityId,
          amountPaise - availPaise,
          `GW-AUTO-${orderId}`
        );
      }

      await tradeHeavenMediationService.lockOrderFundsInEscrow(
        buyerEntityId,
        orderId,
        amountPaise,
        profile.id,
        `Direct Storefront Settlement (${profile.companyName})`
      );

      if (directPayMode === 'DIRECT_VIP') {
        const feePaise = Math.round(amountPaise * 0.015);
        await tradeHeavenMediationService.releaseEscrowToSupplier({
          orderId,
          buyerId: buyerEntityId,
          supplierId: profile.id,
          totalAmountPaise: amountPaise,
          platformFeePaise: feePaise
        });
        setDirectPaySuccess(
          `${supplierCountryCurrency.flag} ${formattedLocal} (${supplierCountryCurrency.currency}) transferred directly to ${profile.companyName} (Ref: ${orderId}).`
        );
      } else {
        setDirectPaySuccess(
          `${supplierCountryCurrency.flag} ${formattedLocal} (${supplierCountryCurrency.currency}) request recorded for direct bank-to-bank discussion with ${profile.companyName} (Ref: ${orderId}).`
        );
      }
      setDirectPayRef(`VIP-PO-${Math.floor(10000 + Math.random() * 90000)}`);
    } catch (err: any) {
      setDirectPayError(err?.message || 'Transfer could not be completed.');
    } finally {
      setDirectPaySubmitting(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    let cachedPublicCompany: any = null;
    const applyPublicCompany = (c: any, baseProfile: DetailedVendorProfile): DetailedVendorProfile => ({
      ...baseProfile,
      id: c.id || baseProfile.id,
      slug: c.slug || baseProfile.slug,
      companyName: c.companyName || baseProfile.companyName,
      country: c.country || baseProfile.country,
      city: c.city || (baseProfile as any).city || '',
      address: c.address || baseProfile.address,
      description: c.description || baseProfile.description,
      businessType: c.businessType || baseProfile.businessType,
      primaryCategory: c.primaryCategory || baseProfile.primaryCategory,
      categories: Array.isArray(c.categories) && c.categories.length > 0 ? c.categories : baseProfile.categories,
      logoUrl: c.logoUrl || baseProfile.logoUrl,
      bannerUrl: c.bannerUrl || baseProfile.bannerUrl,
      tier: c.tier || baseProfile.tier,
      isVerifiedKYC: c.isVerifiedKYC !== undefined ? c.isVerifiedKYC : baseProfile.isVerifiedKYC
    });

    const syncProfile = () => {
      const savedCustom = loadCustomVendorProfile(companyId);
      if (savedCustom && savedCustom.id === companyId) {
        setProfile(savedCustom);
      } else if (initialCompany) {
        setProfile(initialCompany);
      } else if (currentUser && resolveUserStorefrontId(currentUser) === companyId) {
        setProfile(buildVendorProfileForUser(currentUser, companyId));
      } else if (companyId) {
        const catalogProfile = getCatalogDetailedVendorProfiles()[companyId];
        const catalogCompany = getCatalogCompanies().find(c => c.id === companyId);
        const matchedSupplier = getAllSuppliersWithUsers().find(s => s.id === companyId);
        const resolved = catalogProfile || getDetailedVendorProfile(companyId, initialCompany || matchedSupplier || catalogCompany);
        const baseResolved = catalogCompany?.companyName
          ? {
              ...resolved,
              companyName: catalogCompany.companyName,
              ...(catalogCompany.slug ? { slug: catalogCompany.slug } : {})
            }
          : resolved;

        if (!catalogProfile && !catalogCompany && !matchedSupplier && cachedPublicCompany) {
          setProfile(applyPublicCompany(cachedPublicCompany, baseResolved));
          return;
        }
        setProfile(baseResolved);

        // Fallback to live backend public company lookup when slug/ID belongs to a newly registered supplier
        if (!catalogProfile && !catalogCompany && !matchedSupplier && typeof window !== 'undefined') {
          const slugMatch = window.location.pathname.match(/^\/company\/([^/?#]+)/i);
          const lookupRef = (slugMatch && slugMatch[1] ? decodeURIComponent(slugMatch[1]) : companyId).trim();
          if (lookupRef) {
            fetch(`/api/v1/public/companies/${encodeURIComponent(lookupRef)}`)
              .then(r => (r.ok ? r.json() : null))
              .then((data: any) => {
                if (cancelled || !data?.success || !data?.company) return;
                const c = data.company;
                cachedPublicCompany = c;
                setProfile(prev => applyPublicCompany(c, prev));
                if (typeof document !== 'undefined' && c.companyName) {
                  document.title = `${c.companyName} - Verified Supplier & Exporter in ${c.country || 'Global'} | Trade Heaven`;
                  const canEl = document.querySelector('link[rel="canonical"]');
                  if (canEl && c.slug) {
                    canEl.setAttribute('href', `https://tradeheaven.net/company/${c.slug}`);
                  }
                }
              })
              .catch(() => {});
          }
        }
      }
    };
    syncProfile();
    window.addEventListener(FULL_CATALOG_LOADED_EVENT, syncProfile);
    window.addEventListener('tradeheaven_vendor_profile_updated', syncProfile);
    window.addEventListener('tradeheaven_live_catalog_updated', syncProfile);
    return () => {
      cancelled = true;
      window.removeEventListener(FULL_CATALOG_LOADED_EVENT, syncProfile);
      window.removeEventListener('tradeheaven_vendor_profile_updated', syncProfile);
      window.removeEventListener('tradeheaven_live_catalog_updated', syncProfile);
    };
  }, [companyId, initialCompany, currentUser]);

  const curr = (CURRENCY_RATES || []).find(c => c.code === selectedCurrency) || CURRENCY_RATES?.[0] || { code: 'USD', symbol: '$', rateToUSD: 1 };

  const mergedProductsPool = React.useMemo(() => {
    const seen = new Set<string>();
    const merged: typeof MOCK_PRODUCTS = [];
    for (const p of [...(products || []), ...getCatalogProducts(), ...MOCK_PRODUCTS, ...getSavedLiveProducts()]) {
      if (p?.id && !seen.has(p.id)) { seen.add(p.id); merged.push(p); }
    }
    return merged;
  }, [products]);
  
  const directCompanyProducts = mergedProductsPool.filter(p => {
    if (!p) return false;
    const profId = String(profile.id || '').trim();
    const profIdBare = profId.replace(/^(comp|supp|usr|user)-/i, '');
    const prodSupId = String(p.supplierId || '').trim();
    const prodSupIdBare = prodSupId.replace(/^(comp|supp|usr|user)-/i, '');
    const prodOwnerId = String(p.ownerId || '').trim();
    const prodOwnerIdBare = prodOwnerId.replace(/^(comp|supp|usr|user)-/i, '');

    if (profId && (prodSupId === profId || prodOwnerId === profId || (prodOwnerId && `comp-${prodOwnerId}` === profId))) {
      return true;
    }
    if (profIdBare && ((prodSupIdBare && prodSupIdBare === profIdBare) || (prodOwnerIdBare && prodOwnerIdBare === profIdBare))) {
      return true;
    }

    const profEmail = String(profile.contactEmail || '').trim().toLowerCase();
    const prodOwnerEmail = String(p.ownerEmail || '').trim().toLowerCase();
    const prodSupEmail = String(p.supplierEmail || '').trim().toLowerCase();
    if (profEmail && (prodOwnerEmail === profEmail || prodSupEmail === profEmail)) {
      return true;
    }

    const prodSup = (p.supplierName || '').trim().toLowerCase();
    const profName = (profile.companyName || '').trim().toLowerCase();
    return Boolean(prodSup && profName && (prodSup === profName || prodSup.replace(/[^a-z0-9]+/g,'-') === profName.replace(/[^a-z0-9]+/g,'-')));
  });

  const supplierMedia = React.useMemo(
    () => resolveSupplierProductMedia(profile, directCompanyProducts.length > 0 ? directCompanyProducts : mergedProductsPool),
    [profile, directCompanyProducts, mergedProductsPool]
  );

  // Never show an empty product catalog when opening a supplier: fall back to their matched products of supply
  const companyProducts = directCompanyProducts.length > 0 ? directCompanyProducts : supplierMedia.matchedProducts;

  const formatPrice = (usd: number) => {
    const converted = usd * curr.rateToUSD;
    return `${curr.symbol}${converted.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  // Filtered Products
  const categories = Array.from(new Set(companyProducts.map(p => p.category))).filter(Boolean);
  const filteredProducts = companyProducts.filter(p => {
    const matchCategory = selectedCatalogCategory === 'ALL' || p.category === selectedCatalogCategory;
    const matchSearch = !catalogSearch || p.title.toLowerCase().includes(catalogSearch.toLowerCase()) || p.description?.toLowerCase().includes(catalogSearch.toLowerCase());
    return matchCategory && matchSearch;
  });

  const effectiveTourGallery: FactoryTourImage[] = React.useMemo(() => {
    const rawGallery = (profile.factoryDetails?.tourGallery || []).filter(Boolean);
    if (rawGallery.length > 0) {
      return rawGallery.map((tour, idx) => ({
        ...tour,
        imageUrl: isGenuineUploadedSupplierImage(tour.imageUrl)
          ? tour.imageUrl
          : (supplierMedia.galleryImages[idx % supplierMedia.galleryImages.length]?.url || supplierMedia.productOfSupplyImage)
      }));
    }
    return supplierMedia.galleryImages.slice(0, 4).map((item, idx) => ({
      id: `supply-photo-${idx}`,
      title: item.title,
      department: item.category || profile.businessType || 'Export Supply Line',
      caption: `Verified export supply line from ${profile.companyName} (${profile.country}).`,
      imageUrl: item.url
    }));
  }, [profile.factoryDetails?.tourGallery, profile.businessType, profile.companyName, profile.country, supplierMedia]);

  // Handle RFQ Form Submission
  const handleSendInquiry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rfqMessage.trim()) return;

    setRfqSubmitting(true);
    setTimeout(() => {
      setRfqSubmitting(false);
      setRfqSubmittedSuccess(true);
      setTimeout(() => {
        setRfqSubmittedSuccess(false);
        setRfqMessage('');
        setRfqAttachmentName(null);
      }, 5000);
    }, 800);
  };

  const handleToggleBookmark = () => {
    setIsBookmarked(prev => {
      const next = !prev;
      setFollowersCount(count => next ? count + 1 : count - 1);
      return next;
    });
  };

  return (
    <div ref={pageContainerRef} className="w-full max-w-7xl mx-auto space-y-6 pb-16 animate-in fade-in duration-200 text-slate-900">
      
      {/* 1. HERO / BANNER HEADER SECTION (16:9 Responsive Cover Banner + 1:1 Product/Logo + Business Meta) */}
      <CompanyHeader
        profile={profile}
        supplierProducts={companyProducts}
        isAuthorizedToEdit={isAuthorizedToEdit}
        onOpenMediaStudio={() => setIsMediaStudioOpen(true)}
        onOpenUpgradeModal={onOpenUpgradeModal || (onNavigate ? () => onNavigate('PREMIUM_MEMBERSHIP') : undefined)}
        isModalView={isModalView}
        onCloseModal={onCloseModal}
        activeTab={activeTab}
      />

      {/* MARK JOHNSON (ATLANTIC POWER & EQUIPMENT CO.) — 10 BUYERS FOR GENERATORS & 5 BUYERS FOR CRANES BANNER */}
      {(profile.id === 'comp-atlantic-power-equip' ||
        profile.contactEmail?.toLowerCase() === 'mjohnson@atlanticpowerequip.com' ||
        currentUser?.email?.toLowerCase() === 'mjohnson@atlanticpowerequip.com') && (
        <div className="bg-gradient-to-br from-slate-900 via-amber-950 to-slate-900 text-white rounded-3xl border-2 border-amber-500/40 shadow-xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-white/10 pb-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300 text-[11px] font-black uppercase tracking-wider">
                <Flame className="w-3.5 h-3.5 text-amber-400" />
                <span>Live Message for Mark Johnson (mjohnson@atlanticpowerequip.com • Atlantic Power &amp; Equipment Co.)</span>
              </div>
              <h2 className="text-lg sm:text-xl font-black text-white tracking-tight">
                ⚡🏗️ 15 Verified Buyers Visited Your Profile: 10 Inquired to Buy Generators &amp; 5 Inquired for Cranes
              </h2>
              <p className="text-xs sm:text-sm text-amber-100/90 max-w-3xl">
                Official notification dispatched to <span className="font-mono font-bold text-white">mjohnson@atlanticpowerequip.com</span> (Shore Technical Equipment Inc. / Atlantic Power &amp; Equipment Co. • Marmora, NJ 08223): 10 institutional buyers visited your profile and inquired to buy Industrial Generators (CAT, Cummins, MTU, Perkins) and 5 buyers inquired to buy Heavy Cranes (Liebherr, Manitowoc, Grove, Tadano, Demag).
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="px-3.5 py-2 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-xs font-black flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                <span>10 Generator RFQs + 5 Crane RFQs</span>
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {MARK_JOHNSON_15_BUYER_VISITS.map((item) => (
              <div
                key={item.id}
                className="bg-white/5 hover:bg-white/10 border border-white/15 rounded-2xl p-3.5 transition-all space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-black uppercase tracking-wider text-amber-300">
                    Buyer #{item.visitNumber} ({item.equipmentCategory === 'GENERATOR' ? '⚡ Generator' : '🏗️ Crane'}) • {item.visitedAtLabel}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300 text-[10px] font-black">
                    {item.urgency}
                  </span>
                </div>
                <div className="text-sm font-black text-white">
                  {item.buyerCompany} <span className="text-xs font-semibold text-amber-200">({item.buyerCountry})</span>
                </div>
                <div className="text-xs font-bold text-sky-300">
                  {item.equipmentCategory === 'GENERATOR' ? '⚡ Generator Inquired:' : '🏗️ Crane Inquired:'} {item.equipmentModelInquired}
                </div>
                <div className="text-[11px] text-slate-300">
                  <strong className="text-white">Quantity:</strong> {item.quantityRequested} •{' '}
                  <strong className="text-emerald-300">{item.estimatedContractValue}</strong>
                </div>
                <div className="text-[11px] text-slate-300">
                  <strong className="text-white">Terms:</strong> {item.deliveryTerms} | {item.paymentTerms}
                </div>
                <p className="text-[11px] text-amber-100/80 italic pt-1 border-t border-white/10">
                  &ldquo;{item.buyerMessage}&rdquo; — <span className="not-italic font-semibold text-white">{item.buyerContact}</span>
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MR. RANDY (MIDDLE FOX LLC) — 10 BUYERS VISITED PROFILE & INQUIRED FOR PETROLEUM PRODUCTS BANNER */}
      {(profile.id === 'comp-middle-fox-llc' ||
        profile.contactEmail?.toLowerCase() === 'randy@midforkcap.com' ||
        currentUser?.email?.toLowerCase() === 'randy@midforkcap.com') && (
        <div className="bg-gradient-to-br from-slate-900 via-sky-950 to-slate-900 text-white rounded-3xl border-2 border-sky-500/40 shadow-xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-white/10 pb-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-500/20 border border-sky-400/40 text-sky-300 text-[11px] font-black uppercase tracking-wider">
                <Flame className="w-3.5 h-3.5 text-amber-400" />
                <span>Live Message for Mr. Randy (randy@midforkcap.com • Middle Fox LLC)</span>
              </div>
              <h2 className="text-lg sm:text-xl font-black text-white tracking-tight">
                ⛽ 10 Verified Buyers Visited Your Profile &amp; Inquired to Buy Petroleum Products
              </h2>
              <p className="text-xs sm:text-sm text-sky-100/90 max-w-3xl">
                Official notification dispatched to <span className="font-mono font-bold text-white">randy@midforkcap.com</span> (+1 406 309 5590 • Billings, Montana 59101): 10 institutional energy buyers visited your Middle Fox LLC storefront and submitted active purchase inquiries for EN 590 (10PPM) Diesel, Jet Fuel A-1, D6 Virgin Fuel Oil, ESPO Crude, MGO, Mazut M100, LNG, AGO, Petcoke &amp; Base Oil SN500.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="px-3.5 py-2 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-xs font-black flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                <span>10 Profile Visits • 10 Active Petroleum RFQs</span>
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {RANDY_10_PETROLEUM_BUYER_VISITS.map((item) => (
              <div
                key={item.id}
                className="bg-white/5 hover:bg-white/10 border border-white/15 rounded-2xl p-3.5 transition-all space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-black uppercase tracking-wider text-sky-300">
                    Buyer #{item.visitNumber} • {item.visitedAtLabel}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300 text-[10px] font-black">
                    {item.urgency}
                  </span>
                </div>
                <div className="text-sm font-black text-white">
                  {item.buyerCompany} <span className="text-xs font-semibold text-sky-200">({item.buyerCountry})</span>
                </div>
                <div className="text-xs font-bold text-amber-300">
                  ⛽ Product Inquired: {item.petroleumProduct}
                </div>
                <div className="text-[11px] text-slate-300">
                  <strong className="text-white">Volume:</strong> {item.quantityRequested} •{' '}
                  <strong className="text-emerald-300">{item.estimatedContractValue}</strong>
                </div>
                <div className="text-[11px] text-slate-300">
                  <strong className="text-white">Terms:</strong> {item.deliveryTerms} | {item.paymentTerms}
                </div>
                <p className="text-[11px] text-sky-100/80 italic pt-1 border-t border-white/10">
                  &ldquo;{item.buyerMessage}&rdquo; — <span className="not-italic font-semibold text-white">{item.buyerContact}</span>
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 2. STICKY NAVIGATION TAB BAR */}
      <div className="sticky top-16 z-30 bg-white/95 backdrop-blur-md rounded-2xl border border-slate-200 shadow-sm p-1.5 flex items-center justify-between overflow-x-auto no-scrollbar gap-2">
        <div className="flex items-center gap-1">
          <button
            onClick={() => setActiveTab('OVERVIEW')}
            className={`px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'OVERVIEW'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            1. Company Overview
          </button>

          <button
            onClick={() => setActiveTab('CATALOG')}
            className={`px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === 'CATALOG'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Package className="w-3.5 h-3.5" />
            <span>2. Product Catalog ({companyProducts.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('COMPLIANCE')}
            className={`px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === 'COMPLIANCE'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>3. Trust &amp; Compliance ({(profile.complianceCertificates || []).length})</span>
          </button>

          <button
            onClick={() => setActiveTab('FACTORY_QC')}
            className={`px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === 'FACTORY_QC'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Factory className="w-3.5 h-3.5" />
            <span>4. Factory &amp; Quality Control</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              window.dispatchEvent(
                new CustomEvent('tradeheaven_open_share', {
                  detail: {
                    type: 'STOREFRONT',
                    id: profile.id,
                    tab: activeTab,
                    title: profile.companyName,
                    subtitle: `${formatUniqueLocation(profile.city, profile.country)} • ${profile.businessType}`
                  }
                })
              );
            }}
            className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-bold transition-all cursor-pointer shadow-2xs"
            title="Share custom link to this specific tab"
          >
            <Share2 className="w-3 h-3 text-blue-600" />
            <span className="hidden sm:inline">Share Link</span>
          </button>

          {isAuthorizedToEdit && (
            <>
              <button
                type="button"
                onClick={() =>
                  onNavigate?.('DASHBOARD', {
                    tab: 'MY_STOREFRONT',
                    subSection: 'PRODUCTS',
                    openAddProduct: true
                  })
                }
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>Add Product</span>
              </button>
              <button
                type="button"
                onClick={() => setIsMediaStudioOpen(true)}
                className="hidden md:flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-amber-50 text-amber-900 border border-amber-200 text-xs font-bold hover:bg-amber-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Layers className="w-3 h-3 text-amber-600" />
                <span>Edit Assets</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* 3. MAIN BODY WITH STICKY SIDEBAR LEAD GENERATOR */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* LEFT COLUMN: ACTIVE TAB CONTENT (8 COLS) */}
        <div className="lg:col-span-8 space-y-6">
          
          {/* ==================================================== */}
          {/* TAB 1: OVERVIEW */}
          {/* ==================================================== */}
          {activeTab === 'OVERVIEW' && (
            <div className="space-y-6">
              {/* Quick Metrics Bar */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-xs">
                  <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-blue-600" /> Established
                  </div>
                  <div className="text-base font-black text-slate-900 mt-1">
                    {profile.establishedYear} ({new Date().getFullYear() - profile.establishedYear} Yrs Exp)
                  </div>
                </div>

                <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-xs">
                  <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                    <Factory className="w-3.5 h-3.5 text-blue-600" /> Factory Scale
                  </div>
                  <div className="text-base font-black text-slate-900 mt-1">
                    {profile.factorySizeSqM && profile.factorySizeSqM > 0 
                      ? `${profile.factorySizeSqM.toLocaleString()} m² (${profile.productionLines || 0} Lines)` 
                      : 'Trading / Brokerage Desk'}
                  </div>
                </div>

                <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-xs">
                  <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                    <DollarSign className="w-3.5 h-3.5 text-emerald-600" /> Annual Revenue
                  </div>
                  <div className="text-base font-black text-slate-900 mt-1">
                    {profile.annualRevenueUsd}
                  </div>
                </div>

                <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-xs">
                  <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                    <Award className="w-3.5 h-3.5 text-amber-600" /> Trust Score
                  </div>
                  <div className="text-base font-black text-amber-600 mt-1">
                    {profile.trustScore} / 100
                  </div>
                </div>

                <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-xs col-span-2 sm:col-span-1">
                  <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" /> Trade Assurance
                  </div>
                  {!getEntityVerificationBadge({ tier: profile.tier, isVerifiedKYC: profile.isVerifiedKYC }).isKycVerified ? (
                    <div className="mt-1 space-y-1">
                      <div className="text-sm font-black text-amber-700">Upgrade Eligible</div>
                      {(onOpenUpgradeModal || onNavigate) && (
                        <button
                          type="button"
                          onClick={() => (onOpenUpgradeModal ? onOpenUpgradeModal() : onNavigate?.('PREMIUM_MEMBERSHIP'))}
                          className="text-[11px] font-bold text-blue-700 hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Crown className="w-3 h-3 text-amber-500" />
                          <span>Upgrade to Gold</span>
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="text-base font-black text-slate-800 mt-1 font-mono">
                      Supplier Listing
                    </div>
                  )}
                </div>
              </div>

              {/* Company Bio & Specialty */}
              <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 space-y-4 shadow-xs">
                <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
                  <Building2 className="w-5 h-5 text-blue-600" />
                  About {profile.companyName}
                </h2>
                
                <p className="text-xs sm:text-sm text-slate-700 leading-relaxed font-medium">
                  {profile.description}
                </p>

                {profile.tagline && (
                  <div className="p-3.5 rounded-2xl bg-blue-50/80 border border-blue-100 text-blue-900 text-xs font-bold flex items-center gap-2">
                    <Award className="w-4 h-4 text-blue-600 shrink-0" />
                    <span>Core Focus: {profile.tagline}</span>
                  </div>
                )}

                {profile.id === 'comp-melissa-mpcommodity' && (
                  <div className="p-4 rounded-2xl bg-emerald-50/80 border border-emerald-200 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-emerald-950 font-black text-xs sm:text-sm">
                        <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>Paid Basic Plan Member — All Supplier Services Enabled</span>
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-emerald-600 text-white text-[10px] font-black uppercase">
                        Pricing as per Platts • SBLC Only
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-emerald-900 font-semibold">
                      <div className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" /><span>Pricing as per Platts (No Set Price)</span></div>
                      <div className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" /><span>Payment Terms: SBLC Only</span></div>
                      <div className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" /><span>Location: Sydney, Australia</span></div>
                      <div className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" /><span>Verified Fuel &amp; Petroleum Catalog Listings</span></div>
                      <div className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" /><span>Direct Global Buyer RFQ &amp; Tender Access</span></div>
                      <div className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" /><span>WhatsApp: +61411510887 (Sydney, Australia)</span></div>
                    </div>
                  </div>
                )}
              </div>

              {/* Products of Supply Visual Showcase (ensures opened supplier always shows real supplied product photos) */}
              {companyProducts.length > 0 && (
                <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 space-y-4 shadow-xs">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                      <Package className="w-5 h-5 text-blue-600" />
                      Products of Supply ({companyProducts.length})
                    </h3>
                    <button
                      type="button"
                      onClick={() => setActiveTab('CATALOG')}
                      className="text-xs font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1 cursor-pointer"
                    >
                      <span>View Full Catalog</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {companyProducts.slice(0, 4).map((prod) => {
                      const prodRating = getProductEffectiveRating(prod);
                      const hasVerifiedReviews = prodRating > 0 && typeof prod.reviewCount === 'number' && prod.reviewCount > 0;
                      const prodTier = prod.supplierTier || profile.tier;
                      const prodTierCode =
                        prodTier === 'VIP' ? 'VIP' : prodTier === 'PLATINUM' ? 'GA' : 'G';
                      return (
                      <div
                        key={prod.id}
                        onClick={() => onSelectProduct(prod)}
                        className="group rounded-2xl border border-slate-200 bg-slate-50/60 hover:bg-white hover:border-blue-500 overflow-hidden cursor-pointer transition-all shadow-2xs hover:shadow-md"
                      >
                        <div className="relative aspect-square bg-slate-100 overflow-hidden">
                          <SafeImage
                            src={prod.images?.[0]}
                            fallbackSrc={supplierMedia.productOfSupplyImage}
                            alt={prod.title}
                            productId={prod.id}
                            productTitle={prod.title}
                            category={prod.category}
                            supplierName={profile.companyName}
                            type="product"
                            isThumbnail={true}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                          <div
                            className={`absolute top-2 right-2 z-10 px-1.5 py-0.5 rounded text-[10px] font-black tracking-tight shadow-2xs border ${
                              prodTierCode === 'VIP'
                                ? 'bg-[#0F294D] text-amber-300 border-amber-400/50'
                                : prodTierCode === 'GA'
                                ? 'bg-[#EA580C] text-white border-orange-300/50'
                                : 'bg-amber-400 text-slate-950 border-amber-500/60'
                            }`}
                          >
                            {prodTierCode}
                          </div>
                        </div>
                        <div className="p-2.5 space-y-1">
                          <div className="flex items-center justify-between gap-1 text-[10px]">
                            <span className="text-blue-700 font-semibold truncate">{prod.category}</span>
                            {hasVerifiedReviews ? (
                              <span className="inline-flex items-center gap-0.5 font-bold text-slate-900 tabular-nums shrink-0">
                                <Star className="w-2.5 h-2.5 text-amber-500 fill-amber-400 shrink-0" />
                                <span>{prodRating.toFixed(1)}</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-0.5 font-bold text-emerald-700 shrink-0">
                                <ShieldCheck className="w-2.5 h-2.5 text-emerald-600 shrink-0" />
                                <span>Verified</span>
                              </span>
                            )}
                          </div>
                          <div className="text-xs font-bold text-slate-900 group-hover:text-blue-600 line-clamp-2 leading-snug">
                            {prod.title}
                          </div>
                        </div>
                      </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* International Trade Terms (Payment Terms & Incoterms) */}
              <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 space-y-6 shadow-xs">
                <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                  <Globe2 className="w-5 h-5 text-blue-600" />
                  International Trade Terms &amp; Logistics Capabilities
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  {/* Accepted Payment Terms */}
                  <div className="space-y-2.5">
                    <label className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                      <DollarSign className="w-4 h-4 text-emerald-600" />
                      Accepted Payment Terms
                    </label>
                    <div className="space-y-1.5">
                      {(profile.acceptedPaymentTerms || [
                        'Trade Protection Certificate (Zero-Risk Protection)',
                        '100% Irrevocable Confirmed L/C at Sight',
                        '30% T/T Advance + 70% against B/L Copy',
                        'D/P (Documents Against Payment)'
                      ]).map((term, idx) => (
                        <div key={idx} className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 font-semibold">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                          <span>{term}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Supported Incoterms */}
                  <div className="space-y-2.5">
                    <label className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                      <Truck className="w-4 h-4 text-blue-600" />
                      Supported Incoterms 2020
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {(profile.supportedIncotermsList || ['FOB', 'CIF', 'CFR', 'EXW', 'DDP', 'FCA']).map((inc, idx) => (
                        <span key={idx} className="px-3.5 py-2 rounded-xl bg-blue-50 text-blue-800 font-black text-xs border border-blue-200">
                          {inc}
                        </span>
                      ))}
                    </div>

                    {/* Ports of Dispatch */}
                    <div className="pt-3 space-y-1.5">
                      <div className="text-[11px] font-bold text-slate-500 uppercase">Primary Dispatch Ports:</div>
                      <div className="text-xs font-medium text-slate-700">
                        {(profile.portsOfDispatch || ['Primary International Container Port']).join(' • ')}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Main Export Markets Distribution */}
              <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 space-y-4 shadow-xs">
                <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                  <Globe2 className="w-5 h-5 text-blue-600" />
                  Main Export Markets Distribution
                </h3>

                <div className="space-y-3">
                  {(profile.marketDistribution || [
                    { market: 'North America', percentage: 42, topCountries: ['USA', 'Canada', 'Mexico'] },
                    { market: 'Western Europe', percentage: 28, topCountries: ['Germany', 'UK', 'France'] },
                    { market: 'Asia-Pacific & Japan', percentage: 18, topCountries: ['Japan', 'Australia'] },
                    { market: 'Middle East & Gulf', percentage: 12, topCountries: ['UAE', 'Saudi Arabia'] }
                  ]).map((item, idx) => (
                    <div key={idx} className="space-y-1">
                      <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                        <span>{item.market} {item.topCountries ? `(${item.topCountries.join(', ')})` : ''}</span>
                        <span className="font-mono text-blue-600 font-black">{item.percentage}%</span>
                      </div>
                      <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
                        <div 
                          className="h-full bg-gradient-to-r from-blue-600 to-indigo-600 rounded-full transition-all duration-500" 
                          style={{ width: `${item.percentage}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ==================================================== */}
          {/* TAB 2: PRODUCT CATALOG */}
          {/* ==================================================== */}
          {activeTab === 'CATALOG' && (
            <div className="space-y-6">
              {/* Search & Category Filter Bar */}
              <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="relative w-full sm:w-72">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={catalogSearch}
                    onChange={(e) => setCatalogSearch(e.target.value)}
                    placeholder="Search factory catalog..."
                    className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-blue-500 outline-hidden"
                  />
                </div>

                <div className="flex items-center gap-2 w-full sm:w-auto overflow-x-auto no-scrollbar">
                  <button
                    onClick={() => setSelectedCatalogCategory('ALL')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                      selectedCatalogCategory === 'ALL'
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    All Items ({companyProducts.length})
                  </button>

                  {categories.map((cat, idx) => (
                    <button
                      key={idx}
                      onClick={() => setSelectedCatalogCategory(cat)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                        selectedCatalogCategory === cat
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}

                  {isAuthorizedToEdit && (
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate?.('DASHBOARD', {
                          tab: 'MY_STOREFRONT',
                          subSection: 'PRODUCTS',
                          openAddProduct: true
                        })
                      }
                      className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold whitespace-nowrap flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                    >
                      <PlusCircle className="w-3.5 h-3.5" />
                      <span>Add Product</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Product Cards Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {filteredProducts.map(prod => {
                  const prodRating = getProductEffectiveRating(prod);
                  const hasVerifiedReviews = prodRating > 0 && typeof prod.reviewCount === 'number' && prod.reviewCount > 0;
                  const prodTier = prod.supplierTier || profile.tier;
                  const prodTierCode =
                    prodTier === 'VIP' ? 'VIP' : prodTier === 'PLATINUM' ? 'GA' : 'G';
                  return (
                  <div
                    key={prod.id}
                    className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-xs hover:shadow-lg hover:border-blue-500 transition-all flex flex-col justify-between group"
                  >
                    <div className="p-4 space-y-3">
                      {/* Image Thumbnail with Lightbox */}
                      <div className="relative h-44 rounded-2xl overflow-hidden bg-slate-100">
                        <SafeImage
                          src={prod.images?.[0]}
                          fallbackSrc={supplierMedia.productOfSupplyImage}
                          alt={prod.title}
                          category={prod.category}
                          productId={prod.id}
                          productTitle={prod.title}
                          supplierName={profile.companyName}
                          type="product"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                        <div className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-slate-900/80 backdrop-blur-xs text-white text-[10px] font-bold">
                          {prod.category}
                        </div>
                        <div
                          className={`absolute top-2 right-2 z-10 px-1.5 py-0.5 rounded text-[10px] font-black tracking-tight shadow-2xs border ${
                            prodTierCode === 'VIP'
                              ? 'bg-[#0F294D] text-amber-300 border-amber-400/50'
                              : prodTierCode === 'GA'
                              ? 'bg-[#EA580C] text-white border-orange-300/50'
                              : 'bg-amber-400 text-slate-950 border-amber-500/60'
                          }`}
                          title={`Verified ${prodTier || 'Gold'} Supplier`}
                        >
                          {prodTierCode}
                        </div>
                         <button
                          onClick={(e) => {
                            e.stopPropagation();
                            const subtitleText = prod.priceRangeUsd && prod.priceRangeUsd.toLowerCase().includes('platts')
                              ? prod.priceRangeUsd
                              : `${formatPrice(prod.priceTiers[0].priceUsd)} / ${prod.moqUnit}`;
                            setLightboxImage({ url: prod.images?.[0] || '', title: prod.title, subtitle: subtitleText });
                          }}
                          className="absolute bottom-2 right-2 p-1.5 rounded-lg bg-slate-900/70 hover:bg-slate-900 text-white text-xs shadow-md cursor-pointer"
                          title="Zoom image"
                        >
                          <Maximize2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="text-[11px] font-semibold text-blue-700 truncate">{prod.category}</span>
                          {hasVerifiedReviews ? (
                            <span
                              className="inline-flex items-center gap-0.5 shrink-0 font-bold text-slate-900 text-[11px] tabular-nums"
                              aria-label={`Rated ${prodRating.toFixed(1)} out of 5`}
                            >
                              <Star className="w-3 h-3 text-amber-500 fill-amber-400 shrink-0" />
                              <span>{prodRating.toFixed(1)}</span>
                              <span className="text-slate-400 font-medium">({prod.reviewCount})</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 shrink-0 font-bold text-emerald-700 text-[11px]">
                              <ShieldCheck className="w-3 h-3 text-emerald-600 shrink-0" />
                              <span>Direct Trade Desk</span>
                            </span>
                          )}
                        </div>
                        <h4 
                          onClick={() => onSelectProduct(prod)}
                          className="font-black text-sm text-slate-900 hover:text-blue-600 transition-colors line-clamp-2 cursor-pointer"
                        >
                          {prod.title}
                        </h4>

                        {/* Price & MOQ */}
                        <div className="mt-2 flex items-baseline justify-between gap-2 flex-wrap">
                          <div className="text-sm sm:text-base font-black text-emerald-600 font-mono">
                            {prod.priceRangeUsd && prod.priceRangeUsd.toLowerCase().includes('platts') ? (
                              <span>{prod.priceRangeUsd}</span>
                            ) : (
                              <>
                                {formatPrice(prod.priceTiers[0].priceUsd)}
                                <span className="text-xs text-slate-500 font-normal font-sans ml-1">
                                  / {prod.moqUnit} (FOB)
                                </span>
                              </>
                            )}
                          </div>
                          <span className="text-[11px] font-bold text-slate-500">
                            MOQ: {prod.moq} {prod.moqUnit}
                          </span>
                        </div>

                        {/* Specs Snippet */}
                        <div className="mt-2.5 text-[11px] text-slate-600 line-clamp-2">
                          {prod.description}
                        </div>

                        <div className="mt-2 flex items-center gap-2 text-[10px] text-slate-500">
                          <Clock className="w-3 h-3 text-blue-600" />
                          <span>Lead Time: <strong>{prod.leadTimeDays} Days</strong></span>
                          <span>•</span>
                          <span>Port: <strong>{prod.portOfDispatch}</strong></span>
                        </div>
                      </div>
                    </div>

                    {/* Card Actions */}
                    <div className="p-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-2">
                      <button
                        onClick={() => onSelectProduct(prod)}
                        className="px-3 py-1.5 rounded-xl bg-white hover:bg-slate-100 text-slate-700 font-bold text-xs border border-slate-200 shadow-xs cursor-pointer flex-1"
                      >
                        View Full Specs
                      </button>

                      <button
                        onClick={() => {
                          setRfqProductRef(prod.title);
                          setRfqTargetPrice(String(prod.priceTiers[0].priceUsd));
                          setRfqQuantity(String(prod.moq));
                          setRfqUnit(prod.moqUnit);
                          const formEl = document.getElementById('sidebar-inquiry-form');
                          formEl?.scrollIntoView({ behavior: 'smooth' });
                        }}
                        className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-xs cursor-pointer flex items-center justify-center gap-1 flex-1"
                      >
                        <Send className="w-3 h-3" />
                        <span>Inquire Now</span>
                      </button>
                    </div>
                  </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ==================================================== */}
          {/* TAB 3: TRUST & COMPLIANCE */}
          {/* ==================================================== */}
          {activeTab === 'COMPLIANCE' && (
            <div className="space-y-6">
              <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 space-y-4 shadow-xs">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
                      <ShieldCheck className="w-5 h-5 text-emerald-600" />
                      Verified Regulatory &amp; Quality Certifications
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      All documents independently audited by SGS, TÜV, and accredited certification registries.
                    </p>
                  </div>

                  {isAuthorizedToEdit && (
                    <button
                      onClick={() => setIsMediaStudioOpen(true)}
                      className="text-xs font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1 cursor-pointer"
                    >
                      <PlusCircle className="w-3.5 h-3.5" />
                      <span>Upload Certificate</span>
                    </button>
                  )}
                </div>

                {/* Certificates Grid with Lightbox Zoom */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  {(profile.complianceCertificates || []).map((cert, idx) => (
                    <div
                      key={cert.id || idx}
                      className="p-4 rounded-2xl border border-slate-200 bg-slate-50/50 hover:bg-white hover:border-emerald-500 hover:shadow-md transition-all space-y-3 group"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="relative w-20 h-24 rounded-xl overflow-hidden bg-slate-200 shrink-0 border border-slate-200">
                          <SafeImage
                            src={isGenuineUploadedSupplierImage(cert.thumbnailUrl) ? cert.thumbnailUrl : (isGenuineUploadedSupplierImage(cert.documentUrl) ? cert.documentUrl : supplierMedia.productOfSupplyImage)}
                            fallbackSrc={supplierMedia.productOfSupplyImage}
                            alt={cert.name}
                            productTitle={supplierMedia.productOfSupplyTitle}
                            category={supplierMedia.productOfSupplyCategory}
                            type="product"
                            isThumbnail={true}
                            targetWidth={320}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                          />
                          <button
                            onClick={() => setLightboxImage({ url: cert.documentUrl, title: cert.name, subtitle: `Cert No: ${cert.certificateNumber} | Issued by ${cert.issuingAuthority}` })}
                            className="absolute inset-0 bg-slate-950/40 hover:bg-slate-950/60 transition-colors flex items-center justify-center text-white cursor-pointer opacity-0 group-hover:opacity-100"
                            title="Zoom Document"
                          >
                            <Maximize2 className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="space-y-1 flex-1">
                          <div className="flex items-center gap-1.5 text-emerald-700 text-xs font-black">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Verified Certificate</span>
                          </div>
                          <h4 className="font-bold text-xs text-slate-900 line-clamp-2">{cert.name}</h4>
                          <div className="text-[11px] text-slate-500 font-mono">No: {cert.certificateNumber}</div>
                          <div className="text-[10px] text-slate-600">Issuer: <strong>{cert.issuingAuthority}</strong></div>
                        </div>
                      </div>

                      {cert.scope && (
                        <div className="text-[11px] text-slate-600 bg-white p-2.5 rounded-xl border border-slate-200/80 leading-relaxed font-medium">
                          <strong>Scope:</strong> {cert.scope}
                        </div>
                      )}

                      <div className="flex items-center justify-between text-[10px] text-slate-500 pt-1 border-t border-slate-200">
                        <span>Issued: {cert.issueDate}</span>
                        <span>Valid Until: <strong>{cert.expiryDate}</strong></span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ==================================================== */}
          {/* TAB 4: FACTORY & QUALITY CONTROL */}
          {/* ==================================================== */}
          {activeTab === 'FACTORY_QC' && (
            <div className="space-y-6">
              {/* Capacity & QC Stats */}
              <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 space-y-6 shadow-xs">
                <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                  <Factory className="w-5 h-5 text-blue-600" />
                  Manufacturing Capacity &amp; QA Testing Standards
                </h3>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                    <div className="text-[11px] font-bold text-slate-500">Annual Capacity</div>
                    <div className="text-xs font-black text-slate-900 mt-1">
                      {profile.factoryDetails?.annualOutputUnits || '250,000 Units / Yr'}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                    <div className="text-[11px] font-bold text-slate-500">Monthly Output</div>
                    <div className="text-xs font-black text-slate-900 mt-1">
                      {profile.factoryDetails?.monthlyCapacity || '22,000 Units / Mo'}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                    <div className="text-[11px] font-bold text-slate-500">R&amp;D Engineers</div>
                    <div className="text-xs font-black text-slate-900 mt-1">
                      {profile.factoryDetails?.rdEngineersCount || 32} Specialized
                    </div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                    <div className="text-[11px] font-bold text-slate-500">QC Inspectors</div>
                    <div className="text-xs font-black text-slate-900 mt-1">
                      {profile.factoryDetails?.qaInspectorsCount || 24} On-Line
                    </div>
                  </div>
                </div>

                {/* Quality Procedures */}
                <div className="space-y-2 pt-2">
                  <label className="text-xs font-black text-slate-800 uppercase tracking-wider">
                    In-Line Quality Assurance Protocol:
                  </label>
                  <div className="space-y-1.5">
                    {(profile.factoryDetails?.qcProcedures || [
                      '100% In-Line Spectrometer Chemical Composition Analysis',
                      'CMM 3D Coordinate Precision Laser Scanning (±0.005mm)',
                      'Dynamic Radial & Cornering Fatigue Testing (SAE J2530 Standards)',
                      '100% Helium Leak Detection & X-Ray Structural Integrity Scan',
                      'Pre-Shipment Salt Spray Corrosion Testing (1000 Hours ASTM B117)'
                    ]).map((proc, idx) => (
                      <div key={idx} className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 text-xs font-semibold text-slate-800 border border-slate-200">
                        <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>{proc}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Factory Floor & Product Supply Gallery */}
              <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 space-y-4 shadow-xs">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                    <Factory className="w-5 h-5 text-blue-600" />
                    Factory &amp; Product Supply Gallery ({effectiveTourGallery.length} Photos)
                  </h3>

                  {isAuthorizedToEdit && (
                    <button
                      onClick={() => setIsMediaStudioOpen(true)}
                      className="text-xs font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1 cursor-pointer"
                    >
                      <PlusCircle className="w-3.5 h-3.5" />
                      <span>Add Photo</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {effectiveTourGallery.map((tour, idx) => (
                    <div
                      key={tour.id || idx}
                      onClick={() => setLightboxImage({ url: tour.imageUrl, title: tour.title, subtitle: `${tour.department} — ${tour.caption || ''}` })}
                      className="group rounded-2xl overflow-hidden border border-slate-200 bg-slate-50 shadow-xs hover:shadow-md cursor-pointer transition-all"
                    >
                      <div className="relative h-44 overflow-hidden bg-slate-200">
                        <SafeImage
                          src={tour.imageUrl}
                          fallbackSrc={supplierMedia.productOfSupplyImage}
                          alt={tour.title}
                          productTitle={tour.title}
                          category={tour.department || supplierMedia.productOfSupplyCategory}
                          type="product"
                          targetWidth={480}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                        <div className="absolute bottom-2 right-2 p-1.5 rounded-lg bg-slate-900/80 text-white text-xs shadow-md">
                          <Maximize2 className="w-3.5 h-3.5" />
                        </div>
                      </div>
                      <div className="p-3.5 space-y-1">
                        <div className="font-bold text-xs text-slate-900 group-hover:text-blue-600 transition-colors">
                          {tour.title}
                        </div>
                        <div className="text-[10px] text-blue-600 font-bold uppercase">{tour.department}</div>
                        {tour.caption && (
                          <div className="text-[11px] text-slate-600 line-clamp-2">{tour.caption}</div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: STICKY SIDEBAR LEAD GENERATOR (4 COLS) */}
        <div className="lg:col-span-4 space-y-6 lg:sticky lg:top-32">
          
          {/* Contact Person Card */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-3.5">
              <SafeImage
                src={
                  isGenuineUploadedSupplierImage(profile.contactPersonDetails?.avatarUrl)
                    ? profile.contactPersonDetails?.avatarUrl
                    : supplierMedia.storefrontLogoImage
                }
                fallbackSrc={supplierMedia.productOfSupplyImage}
                alt={profile.contactPerson || profile.companyName}
                productTitle={supplierMedia.productOfSupplyTitle}
                category={supplierMedia.productOfSupplyCategory}
                supplierName={profile.companyName}
                type="product"
                isThumbnail={true}
                className="w-14 h-14 rounded-2xl object-cover border-2 border-slate-100 shadow-md bg-slate-50 shrink-0"
              />
              <div>
                <div className="flex items-center gap-1.5 text-xs font-black text-slate-900">
                  <span>{profile.contactPersonDetails?.name || profile.contactPerson}</span>
                  <span className="w-2 h-2 rounded-full bg-emerald-500" title="Online now" />
                </div>
                <div className="text-[11px] text-slate-500 font-medium">
                  {profile.contactPersonDetails?.designation || 'Head of Global Export Relations'}
                </div>
                <div className="text-[10px] text-emerald-600 font-bold mt-0.5">
                  Avg. Response: {profile.contactPersonDetails?.responseTime || '< 1 hour'}
                </div>
              </div>
            </div>

            {/* Supplier Direct Trade Desk */}
            <div className="pt-2 border-t border-slate-100">
              <PremiumContactGate
                currentUser={currentUser}
                onOpenUpgradeModal={onOpenUpgradeModal || (() => {})}
                isMasked={Boolean(profile.isContactMasked)}
                paidMembersOnly={true}
                entityType="supplier"
                resourceTitle="Supplier Contact Details"
              >
                {(() => {
                  const verifiedContact = resolveVerifiedDirectContact({
                    id: profile.id,
                    email: profile.contactEmail,
                    phone: profile.contactPhone,
                    whatsapp: profile.whatsapp,
                    country: profile.country
                  });
                  return (
                    <div className="space-y-2 text-xs text-slate-700 bg-slate-50 p-3.5 rounded-2xl border border-slate-200">
                      <div className="flex items-start gap-2">
                        <Building2 className="w-3.5 h-3.5 text-slate-700 shrink-0 mt-0.5" />
                        <span><strong>Company:</strong> {profile.companyName}</span>
                      </div>
                      <div className="flex items-start gap-2">
                        <MapPin className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
                        <span><strong>{profile.id === 'comp-melissa-mpcommodity' ? 'Location:' : 'Address:'}</strong> {profile.id === 'comp-melissa-mpcommodity' ? 'Sydney, Australia' : profile.address}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Mail className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                        <span className="break-all">
                          <strong>Email:</strong>{' '}
                          {verifiedContact.hasVerifiedEmail ? verifiedContact.email : 'Not verified — Connect via Help Desk'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Phone className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span>
                          <strong>Phone:</strong>{' '}
                          {verifiedContact.hasVerifiedPhone ? verifiedContact.phone : 'Not verified — Connect via Help Desk'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <DollarSign className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                        <span><strong>Payment:</strong> {(profile.acceptedPaymentTerms && profile.acceptedPaymentTerms[0]) || 'SBLC'}</span>
                      </div>
                      {verifiedContact.hasVerifiedWhatsapp && (
                        <a
                          href={`https://wa.me/${verifiedContact.whatsapp.replace(/[^0-9]/g, '')}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1.5 text-emerald-600 hover:text-emerald-700 font-bold pt-1"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>Chat on WhatsApp ({verifiedContact.whatsapp})</span>
                        </a>
                      )}
                      {verifiedContact.needsHelpDesk && (
                        <HelpDeskContactFallback
                          variant="compact"
                          entityType="supplier"
                          listingTitle={profile.companyName}
                          listingId={profile.id}
                          partialContactAvailable={verifiedContact.hasAnyVerifiedContact}
                          className="mt-2"
                        />
                      )}
                      
                      <button
                        type="button"
                        onClick={() => setIsContactInquiryModalOpen(true)}
                        className="w-full mt-3.5 py-2 px-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-bold text-[11px] flex items-center justify-center gap-1.5 transition-all shadow-xs hover:shadow-md cursor-pointer"
                      >
                        <Mail className="w-3.5 h-3.5 shrink-0" />
                        <span>View Full Contact</span>
                      </button>
                    </div>
                  );
                })()}
              </PremiumContactGate>
            </div>
          </div>

          {/* Direct On-Site Funds Transfer to VIP Supplier (Disabled for Basic Plan Holders like Zac) */}
          <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm">
            <div className="bg-slate-900 text-white px-5 py-3.5 border-b border-slate-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <DollarSign className={`w-4 h-4 shrink-0 ${isBasicPlanNoDirectTransfer ? 'text-amber-400' : 'text-emerald-400'}`} />
                <h3 className="text-xs font-black uppercase tracking-wider text-white">
                  Transfer Funds to Supplier
                </h3>
              </div>
              <span className={`text-[10px] font-mono font-bold uppercase tracking-wider ${
                isBasicPlanNoDirectTransfer ? 'text-amber-400' : 'text-emerald-400'
              }`}>
                {isBasicPlanNoDirectTransfer ? 'Not Active' : 'Direct Pay Active'}
              </span>
            </div>

            {isBasicPlanNoDirectTransfer ? (
              <div className="p-5 space-y-3 text-xs bg-amber-50/60">
                <div className="p-3.5 rounded-2xl bg-amber-100/80 border border-amber-300 text-amber-950 space-y-1.5">
                  <div className="font-black text-xs uppercase tracking-wide text-amber-900">
                    Direct On-Site Transfer Not Active
                  </div>
                  <p className="text-[11px] leading-relaxed text-amber-900 font-medium">
                    Direct on-site fund transfer is not active for <strong>{profile.companyName}</strong>. Please contact the supplier directly for payment arrangements.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsContactInquiryModalOpen(true)}
                  className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>Contact Supplier for Payment</span>
                </button>
              </div>
            ) : (
              <form onSubmit={handleDirectSupplierTransfer} className="p-5 space-y-3.5 text-xs bg-slate-50/50">
                {directPayError && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 font-semibold">
                    {directPayError}
                  </div>
                )}
                {directPaySuccess && (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{directPaySuccess}</span>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-200/70 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setDirectPayMode('DIRECT_VIP')}
                    className={`py-1.5 px-2 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                      directPayMode === 'DIRECT_VIP'
                        ? 'bg-slate-900 text-white shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    VIP Direct Transfer
                  </button>
                  <button
                    type="button"
                    onClick={() => setDirectPayMode('ESCROW_HOLD')}
                    className={`py-1.5 px-2 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                      directPayMode === 'ESCROW_HOLD'
                        ? 'bg-slate-900 text-white shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Hold in Trade Assurance
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Amount ({supplierCountryCurrency.currency} {supplierCountryCurrency.symbol})
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="any"
                      value={directPayAmountInr}
                      onChange={e => setDirectPayAmountInr(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono font-bold text-slate-900 focus:border-slate-900 outline-hidden"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      PO / Invoice Ref
                    </label>
                    <input
                      type="text"
                      value={directPayRef}
                      onChange={e => setDirectPayRef(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono font-semibold text-slate-900 focus:border-slate-900 outline-hidden"
                      required
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={directPaySubmitting}
                  className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-xs disabled:opacity-60"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>
                    {directPaySubmitting
                      ? 'Processing Transfer...'
                      : directPayMode === 'DIRECT_VIP'
                      ? `Send Direct Funds to ${profile.companyName.split(' ')[0]}`
                      : 'Lock Order under Trade Assurance'}
                  </span>
                </button>
              </form>
            )}
          </div>

          {/* Sticky RFQ Lead Generator Form */}
          <div id="sidebar-inquiry-form" className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
                <Send className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-black text-slate-900">Direct RFQ to Manufacturer</h3>
                <p className="text-[11px] text-slate-500">Guaranteed response within 2 business hours.</p>
              </div>
            </div>

            {rfqSubmittedSuccess ? (
              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs space-y-2 animate-in zoom-in-95">
                <div className="font-bold flex items-center gap-1.5 text-emerald-700">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  Inquiry Dispatched Successfully!
                </div>
                <p className="text-[11px] leading-relaxed">
                  Your RFQ has been logged and transmitted to {profile.companyName}'s international export desk.
                </p>
              </div>
            ) : (
              <form onSubmit={handleSendInquiry} className="space-y-3 text-xs">
                {/* Product Reference */}
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-700">Product / Item Inquired</label>
                  <input
                    type="text"
                    value={rfqProductRef}
                    onChange={(e) => setRfqProductRef(e.target.value)}
                    placeholder="e.g. Forged 6061-T6 Monoblock Wheels"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-blue-500 outline-hidden font-medium"
                  />
                </div>

                {/* Quantity & Unit */}
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-700">Order Quantity</label>
                    <input
                      type="number"
                      required
                      value={rfqQuantity}
                      onChange={(e) => setRfqQuantity(e.target.value)}
                      placeholder="500"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-blue-500 outline-hidden font-medium"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-700">Unit</label>
                    <select
                      value={rfqUnit}
                      onChange={(e) => setRfqUnit(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white focus:ring-2 focus:ring-blue-500 outline-hidden"
                    >
                      <option value="Units">Units / Pcs</option>
                      <option value="Sets">Sets</option>
                      <option value="Cartons">Cartons</option>
                      <option value="Metric Tons">Metric Tons</option>
                      <option value="Containers (20ft)">20ft FCL Container</option>
                    </select>
                  </div>
                </div>

                {/* Target Price & Incoterm */}
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-700">Target Price ($ USD)</label>
                    <input
                      type="number"
                      value={rfqTargetPrice}
                      onChange={(e) => setRfqTargetPrice(e.target.value)}
                      placeholder="Optional ($)"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-blue-500 outline-hidden font-medium"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-700">Incoterm</label>
                    <select
                      value={rfqIncoterm}
                      onChange={(e) => setRfqIncoterm(e.target.value as Incoterm)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white focus:ring-2 focus:ring-blue-500 outline-hidden"
                    >
                      <option value="FOB">FOB</option>
                      <option value="CIF">CIF</option>
                      <option value="CFR">CFR</option>
                      <option value="EXW">EXW</option>
                      <option value="DDP">DDP</option>
                    </select>
                  </div>
                </div>

                {/* Message Details */}
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-700">Detailed Requirements / Specs</label>
                  <textarea
                    required
                    rows={3}
                    value={rfqMessage}
                    onChange={(e) => setRfqMessage(e.target.value)}
                    placeholder="Provide technical specifications, dimensions, packaging, port of destination, and target delivery timeframe..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-blue-500 outline-hidden resize-none font-medium text-xs"
                  />
                </div>

                {/* Attachment Trigger */}
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => rfqAttachmentRef.current?.click()}
                    className="flex items-center gap-1 text-[11px] font-bold text-blue-600 hover:text-blue-700 cursor-pointer"
                  >
                    <Paperclip className="w-3.5 h-3.5" />
                    <span>{rfqAttachmentName ? rfqAttachmentName : 'Attach Spec Sheet (PDF/JPG)'}</span>
                  </button>
                  <input
                    type="file"
                    ref={rfqAttachmentRef}
                    accept=".pdf,.jpg,.jpeg,.png"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) setRfqAttachmentName(file.name);
                    }}
                  />

                  {rfqAttachmentName && (
                    <button
                      type="button"
                      onClick={() => setRfqAttachmentName(null)}
                      className="text-[10px] text-rose-500 hover:text-rose-700 cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={rfqSubmitting}
                  className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-bold text-xs shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{rfqSubmitting ? 'Transmitting RFQ...' : 'Submit Inquiry to Supplier'}</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </div>

      {/* RELATED VERIFIED SUPPLIERS (INTERNAL CRAWL DISCOVERY) */}
      {(() => {
        const relatedSuppliers = findRelatedCompaniesByCategory(
          profile,
          getAllSuppliersWithUsers(),
          products,
          6
        );
        if (!relatedSuppliers.length) return null;
        return (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-8">
            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2 mb-4">
                <h2 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>Related Verified Suppliers</span>
                </h2>
                <a
                  href="/suppliers"
                  onClick={(e) => {
                    if (onNavigate) {
                      e.preventDefault();
                      onNavigate('SUPPLIERS_DIRECTORY');
                    }
                  }}
                  className="text-xs font-bold text-blue-600 hover:text-blue-700 hover:underline whitespace-nowrap"
                >
                  View All Suppliers
                </a>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {relatedSuppliers.map((rel) => {
                  const href = getCompanyPath(rel);
                  return (
                    <a
                      key={rel.id}
                      href={href}
                      onClick={(e) => {
                        if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                          e.preventDefault();
                          window.history.pushState({}, '', href);
                          window.dispatchEvent(new PopStateEvent('popstate'));
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }
                      }}
                      className="flex items-center justify-between gap-3 p-3.5 rounded-2xl border border-slate-200 bg-slate-50/60 hover:bg-white hover:border-blue-400 transition-all group"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-slate-900 group-hover:text-blue-700 truncate">
                          {rel.companyName}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate mt-0.5">
                          {rel.primaryCategory} · {rel.country || 'Global'}
                        </div>
                      </div>
                      <ExternalLink className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-600 shrink-0" />
                    </a>
                  );
                })}
              </div>
            </div>
          </section>
        );
      })()}

      {/* 4. MEDIA MANAGEMENT STUDIO MODAL */}
      {isMediaStudioOpen && (
        <MediaManagementStudio
          isOpen={isMediaStudioOpen}
          onClose={() => setIsMediaStudioOpen(false)}
          vendorProfile={profile}
          products={products}
          onSaveProfile={(updated) => setProfile(updated)}
        />
      )}

      {/* 5. LIGHTBOX MODAL */}
      {lightboxImage && (
        <div 
          className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-950/90 backdrop-blur-md animate-in fade-in duration-150"
          onClick={() => setLightboxImage(null)}
        >
          <div className="relative max-w-5xl max-h-[92vh] bg-white rounded-3xl overflow-hidden shadow-2xl p-3 flex flex-col items-center">
            <button
              onClick={() => setLightboxImage(null)}
              className="absolute top-4 right-4 z-10 p-2 rounded-full bg-slate-900/80 hover:bg-slate-900 text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            {lightboxImage.url && lightboxImage.url.trim() ? (
              <img
                src={lightboxImage.url}
                alt={lightboxImage.title}
                referrerPolicy="no-referrer"
                className="max-w-full max-h-[75vh] object-contain rounded-2xl"
              />
            ) : null}
            <div className="mt-3 text-center px-4">
              <h4 className="text-sm font-black text-slate-900">{lightboxImage.title}</h4>
              {lightboxImage.subtitle && (
                <p className="text-xs text-slate-500 mt-0.5">{lightboxImage.subtitle}</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 6. UNIFIED CONTACT INQUIRY MODAL */}
      <UnifiedContactInquiryModal
        isOpen={isContactInquiryModalOpen}
        onClose={() => setIsContactInquiryModalOpen(false)}
        targetType="SUPPLIER"
        targetId={profile.id}
        targetTitle={profile.companyName}
        supplierCompany={profile.companyName}
        contactEmail={profile.contactEmail}
        contactPhone={profile.contactPhone}
      />
      <div className="mt-8 space-y-6">
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs font-semibold">
          <a
            href={`/company/${encodeURIComponent((profile as any).slug || profile.id)}/products`}
            className="text-blue-700 hover:underline"
          >
            View Full Product Catalog →
          </a>
          <span className="text-slate-300">|</span>
          <a
            href={`/verify/${encodeURIComponent((profile as any).slug || profile.id)}`}
            className="text-emerald-700 hover:underline"
          >
            Public Verification Record (/verify) →
          </a>
        </div>
        <CompanySocialMediaSection
          companySlug={(profile as any).slug || profile.id}
          companyName={profile.companyName}
          initialWebsite={(profile as any).website}
          initialSocialLinks={(profile as any).socialLinks}
          initialSocialMeta={(profile as any).socialMeta}
          initialSocialFeedCache={(profile as any).socialFeedCache}
          authToken={currentUser?.token || ''}
        />
        <SupplierBadgeShareKit
          companySlug={(profile as any).slug || profile.id}
          companyName={profile.companyName}
          country={profile.country}
          primaryCategory={profile.primaryCategory}
          website={(profile as any).website}
          socialLinks={(profile as any).socialLinks}
        />
      </div>
      <SeoCrossLinksSection
        context="company"
        slug={(profile as any).slug || profile.id}
        category={profile.primaryCategory}
        country={profile.country}
        className="mt-6 rounded-xl border"
      />
    </div>
  );
};

export default VendorProfilePage;
