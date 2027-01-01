import React, { useState, useEffect, useMemo } from 'react';
import {
  Building2,
  ShieldCheck,
  MapPin,
  Clock,
  FileText,
  Download,
  Lock,
  CheckCircle2,
  MessageSquare,
  Globe,
  Package,
  Award,
  Ship,
  Factory,
  ExternalLink,
  Layers,
  Copy,
  Check,
  Link2,
} from 'lucide-react';
import { ActiveView, AuthUser, Currency, Product } from '../../types';
import {
  getCatalogCompanies,
  getCatalogProducts,
  loadFullCatalogData,
  FULL_CATALOG_LOADED_EVENT,
} from '../../data/catalogLoader';
import { resolveSupplierId } from '../../utils/customLinkService';
import {
  generateCompanySlug,
  getCompanyPath,
  resolveCompanyPrimaryCategory,
  findRelatedCompaniesByCategory,
} from '../../utils/companySeo';
import { sanitizeCommodityListing, getCompanyMonogram } from '../../utils/commodityUnits';
import { getEntityVerificationBadge, isSampleEntity } from '../../utils/verificationBadgeUtils';
import {
  doesProductBelongToStorefront,
  resolveCompanyForStorefront,
} from '../../utils/storefrontUtils';
import { api, getAllSuppliersWithUsers } from '../../services/apiService';
import { getSavedLiveProducts, getSavedLiveSuppliers } from '../../services/liveCatalogSearchService';
import { resolveSupplierProductMedia } from '../../utils/supplierProductImage';
import {
  SupplierTradeAsset,
  fetchSupplierAssets,
  isValidTradeEmail,
} from '../../services/directInquiryService';
import { SafeImage } from '../common/SafeImage';
import { CountryFlag } from '../common/CountryFlag';
import { SupplierDirectDeskWidget } from './SupplierDirectDeskWidget';

export interface SupplierStorefrontPageProps {
  companyId: string;
  products: Product[];
  selectedCurrency: Currency;
  onSelectProduct: (product: Product) => void;
  onOpenCreateRfq: () => void;
  currentUser: AuthUser | null;
  onOpenUpgradeModal: () => void;
  onNavigate: (view: ActiveView) => void;
  onOpenStorefront?: (companyId: string) => void;
}

const LEAD_STORAGE_KEY = 'th_buyer_gate_profile_v1';

export const SupplierStorefrontPage: React.FC<SupplierStorefrontPageProps> = ({
  companyId,
  products,
  onSelectProduct,
  onOpenCreateRfq,
  onNavigate,
  onOpenStorefront,
}) => {
  const [catalogTick, setCatalogTick] = useState(0);
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'CATALOG' | 'DOCUMENTS' | 'INSPECTION'>('OVERVIEW');
  const [assets, setAssets] = useState<SupplierTradeAsset[]>([]);
  const [isUnlocked, setIsUnlocked] = useState<boolean>(false);
  const [deskOpen, setDeskOpen] = useState<boolean>(false);
  const [deskActionType, setDeskActionType] = useState<
    'Quote Request' | 'Product Catalogue PDF' | 'Sourcing Procedures PDF' | 'MOQ & Incoterms'
  >('Quote Request');
  const [deskProduct, setDeskProduct] = useState<Product | null>(null);
  const [linkCopied, setLinkCopied] = useState<boolean>(false);
  const [resolvingRemote, setResolvingRemote] = useState<boolean>(false);

  useEffect(() => {
    void loadFullCatalogData().then(() => setCatalogTick((t) => t + 1)).catch(() => {});
    const onLoaded = () => setCatalogTick((t) => t + 1);
    window.addEventListener(FULL_CATALOG_LOADED_EVENT, onLoaded);
    window.addEventListener('tradeheaven_users_updated', onLoaded);
    window.addEventListener('th-registered-companies-updated', onLoaded);
    window.addEventListener('tradeheaven_live_catalog_updated', onLoaded);
    return () => {
      window.removeEventListener(FULL_CATALOG_LOADED_EVENT, onLoaded);
      window.removeEventListener('tradeheaven_users_updated', onLoaded);
      window.removeEventListener('th-registered-companies-updated', onLoaded);
      window.removeEventListener('tradeheaven_live_catalog_updated', onLoaded);
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const saved = localStorage.getItem(LEAD_STORAGE_KEY);
      if (saved) {
        const p = JSON.parse(saved);
        if (p?.buyerEmail && isValidTradeEmail(p.buyerEmail)) {
          setIsUnlocked(true);
        }
      }
    } catch {
      // ignore
    }
  }, []);

  const resolvedCompany = useMemo(() => {
    const pathnameSlug =
      typeof window !== 'undefined'
        ? (window.location.pathname.match(/^\/company\/([^/]+)/i)?.[1] || '').toLowerCase()
        : '';

    const normalizedId = resolveSupplierId(companyId || pathnameSlug);
    return (
      resolveCompanyForStorefront(normalizedId, products) ||
      resolveCompanyForStorefront(companyId, products) ||
      (pathnameSlug ? resolveCompanyForStorefront(pathnameSlug, products) : null)
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [companyId, products, catalogTick]);

  useEffect(() => {
    if (resolvedCompany || typeof window === 'undefined') return;
    let active = true;
    setResolvingRemote(true);
    api
      .getSuppliers(null)
      .then(() => {
        if (active) setCatalogTick((t) => t + 1);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setResolvingRemote(false);
      });
    return () => {
      active = false;
    };
  }, [companyId, resolvedCompany]);

  const companySlug = useMemo(
    () =>
      resolvedCompany
        ? resolvedCompany.slug || generateCompanySlug(resolvedCompany.companyName || resolvedCompany.id)
        : generateCompanySlug(companyId),
    [resolvedCompany, companyId]
  );

  // Keep browser URL aligned to clean canonical individual /company/{slug}
  useEffect(() => {
    if (!resolvedCompany || typeof window === 'undefined') return;
    const expectedPath = `/company/${encodeURIComponent(companySlug)}`;
    if (
      window.location.pathname.startsWith('/company/') &&
      window.location.pathname !== expectedPath &&
      !window.location.pathname.endsWith('/products')
    ) {
      try {
        window.history.replaceState({}, '', expectedPath);
      } catch {
        // ignore sandboxed history errors
      }
    }
  }, [resolvedCompany, companySlug]);

  const supplierProducts = useMemo(() => {
    if (!resolvedCompany) return [];
    const merged = new Map<string, Product>();
    const companyAsUser = {
      id: resolvedCompany.id,
      email: resolvedCompany.contactEmail,
      companyName: resolvedCompany.companyName,
    } as AuthUser;
    let liveProds: Product[] = [];
    try {
      liveProds = getSavedLiveProducts() || [];
    } catch {
      liveProds = [];
    }
    for (const p of [...products, ...getCatalogProducts(), ...liveProds]) {
      if (
        doesProductBelongToStorefront(p, resolvedCompany.id, companyAsUser) ||
        doesProductBelongToStorefront(p, companyId, companyAsUser) ||
        generateCompanySlug(p.supplierName || '') === generateCompanySlug(resolvedCompany.companyName || '')
      ) {
        if (!merged.has(p.id)) {
          merged.set(p.id, sanitizeCommodityListing(p));
        }
      }
    }
    return Array.from(merged.values());
  }, [resolvedCompany, products, catalogTick]);

  const mediaSummary = useMemo(() => {
    if (!resolvedCompany) return null;
    return resolveSupplierProductMedia(resolvedCompany, supplierProducts);
  }, [resolvedCompany, supplierProducts]);

  useEffect(() => {
    if (!resolvedCompany) return;
    let active = true;
    fetchSupplierAssets(companySlug, resolvedCompany.id).then((list) => {
      if (active) setAssets(list);
    });
    return () => {
      active = false;
    };
  }, [resolvedCompany, companySlug]);

  if (!resolvedCompany) {
    if (resolvingRemote) {
      return (
        <div className="max-w-3xl mx-auto my-12 bg-white rounded-3xl border border-slate-200 p-10 text-center space-y-3 shadow-sm">
          <Building2 className="w-10 h-10 text-blue-600 mx-auto animate-pulse" />
          <div className="text-base font-bold text-slate-900">Loading Verified Supplier Storefront...</div>
        </div>
      );
    }
    return (
      <div className="max-w-3xl mx-auto my-12 bg-white rounded-3xl border border-slate-200 p-10 text-center space-y-4 shadow-sm">
        <Building2 className="w-12 h-12 text-slate-400 mx-auto" />
        <h1 className="text-2xl font-black text-slate-900">Supplier Storefront Not Found</h1>
        <p className="text-sm text-slate-600">
          The requested supplier company page could not be located or has moved to an updated corporate directory URL.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => onNavigate('SUPPLIERS_DIRECTORY')}
            className="px-5 py-2.5 rounded-xl bg-[#0F294D] text-white font-bold text-xs cursor-pointer"
          >
            Browse Suppliers Directory
          </button>
          <button
            type="button"
            onClick={() => onNavigate('PRODUCT_DIRECTORY')}
            className="px-5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-800 font-bold text-xs cursor-pointer"
          >
            Explore Product Catalog
          </button>
        </div>
      </div>
    );
  }

  const primaryCategory = resolveCompanyPrimaryCategory(resolvedCompany, supplierProducts);
  let allCandidateCompanies = getCatalogCompanies();
  try {
    allCandidateCompanies = [
      ...getAllSuppliersWithUsers(),
      ...getSavedLiveSuppliers(),
      ...allCandidateCompanies,
    ];
  } catch {
    // fallback to catalog companies
  }
  const relatedCompanies = findRelatedCompaniesByCategory(
    resolvedCompany,
    allCandidateCompanies,
    [...products, ...getCatalogProducts()],
    4
  );

  const docAssets = assets.filter((a) => a.asset_type !== 'product_image');
  const galleryAssets = assets.filter((a) => a.asset_type === 'product_image');
  const hasSupplierEmail = !resolvedCompany.isContactMasked && isValidTradeEmail(resolvedCompany.contactEmail);
  const monogram = getCompanyMonogram(resolvedCompany.companyName);

  const isSampleCompany = isSampleEntity(resolvedCompany as any);
  const openDeskForAction = (
    action: 'Quote Request' | 'Product Catalogue PDF' | 'Sourcing Procedures PDF' | 'MOQ & Incoterms',
    prod: Product | null = null
  ) => {
    if (isSampleCompany) return;
    setDeskActionType(action);
    setDeskProduct(prod);
    setDeskOpen(true);
  };

  const companyPath = `/company/${encodeURIComponent(companySlug)}`;
  const canonicalStorefrontUrl = `https://tradeheaven.net${companyPath}`;
  const liveStorefrontUrl =
    typeof window !== 'undefined' ? `${window.location.origin}${companyPath}` : canonicalStorefrontUrl;

  const handleCopyDirectUrl = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(liveStorefrontUrl);
      }
      setLinkCopied(true);
      window.setTimeout(() => setLinkCopied(false), 2000);
    } catch {
      // ignore clipboard errors in restricted iframes
    }
  };

  return (
    <div className="max-w-[1380px] mx-auto px-3 sm:px-5 py-2 sm:py-3 space-y-6">
      <section className="rounded-3xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        <div className="bg-[#0F294D] text-white px-6 py-7 sm:px-8 sm:py-8">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="flex items-start gap-4 sm:gap-5">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-amber-500 text-slate-950 font-black text-2xl sm:text-3xl flex items-center justify-center shrink-0 shadow-md border-2 border-white/20">
                {monogram}
              </div>
              <div className="space-y-2 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  {(() => {
                    const badge = getEntityVerificationBadge({
                      ...resolvedCompany,
                      tier: resolvedCompany.tier,
                      isVerifiedKYC: resolvedCompany.isVerifiedKYC,
                      trustScore: resolvedCompany.trustScore,
                      membershipStatus: (resolvedCompany as any).membershipStatus
                    });
                    return (
                      <>
                        {badge.isKycVerified && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-[11px] font-bold">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            KYC Verified {resolvedCompany.businessType || 'Supplier'}
                          </span>
                        )}
                        <span
                          className={`px-2.5 py-0.5 rounded-md border text-[11px] font-extrabold uppercase ${
                            badge.isFree
                              ? 'bg-white/10 border-white/25 text-slate-200'
                              : 'bg-amber-500/20 border-amber-400/40 text-amber-200'
                          }`}
                        >
                          {badge.isSample ? badge.badgeText : badge.tierLabel}
                        </span>
                      </>
                    );
                  })()}
                </div>

                <h1 className="text-xl sm:text-2xl lg:text-3xl font-black text-white tracking-tight">
                  {resolvedCompany.companyName}
                </h1>

                <div className="inline-flex flex-wrap items-center gap-2 px-3 py-1.5 rounded-xl bg-white/10 border border-white/20 text-[11px] max-w-full">
                  <Link2 className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  <a
                    href={companyPath}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono text-blue-100 hover:text-white underline decoration-white/30 truncate max-w-[260px] sm:max-w-[420px]"
                    title={canonicalStorefrontUrl}
                  >
                    {canonicalStorefrontUrl}
                  </a>
                  <button
                    type="button"
                    onClick={handleCopyDirectUrl}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/15 hover:bg-white/25 text-white font-bold cursor-pointer transition-colors"
                  >
                    {linkCopied ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-300" />
                        <span className="text-emerald-200">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                  <a
                    href={companyPath}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/15 hover:bg-white/25 text-white font-bold transition-colors"
                    title="Open dedicated storefront URL in a new tab"
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span>Open</span>
                  </a>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-blue-100">
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    <CountryFlag country={resolvedCompany.country} size="xs" />
                    <span>
                      {[resolvedCompany.city, resolvedCompany.country].filter(Boolean).join(', ')}
                    </span>
                  </span>
                  {!isSampleCompany && resolvedCompany.establishedYear && (
                    <span className="inline-flex items-center gap-1">
                      <Factory className="w-3.5 h-3.5 text-amber-300" />
                      <span>Est. {resolvedCompany.establishedYear}</span>
                    </span>
                  )}
                  {!isSampleCompany && resolvedCompany.responseRate && (
                    <span className="inline-flex items-center gap-1 text-emerald-300 font-bold">
                      <Clock className="w-3.5 h-3.5" />
                      <span>
                        {resolvedCompany.responseRate} Response{resolvedCompany.avgResponseTime ? ` (${resolvedCompany.avgResponseTime})` : ''}
                      </span>
                    </span>
                  )}
                  {(() => {
                    const trustScore = getEntityVerificationBadge({
                      tier: resolvedCompany.tier,
                      isVerifiedKYC: resolvedCompany.isVerifiedKYC,
                      trustScore: resolvedCompany.trustScore,
                      membershipStatus: (resolvedCompany as any).membershipStatus
                    }).trustScore;
                    return trustScore !== null ? (
                      <span className="inline-flex items-center gap-1 font-bold text-white">
                        <Award className="w-3.5 h-3.5 text-amber-400" />
                        <span>Trust Score {trustScore}/100</span>
                      </span>
                    ) : null;
                  })()}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {isSampleCompany ? (
                <span className="px-5 py-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 font-black text-xs">
                  Sample — Preview only
                </span>
              ) : (
                <>
              <button
                type="button"
                onClick={() => openDeskForAction('Quote Request', null)}
                className="px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs inline-flex items-center gap-2 shadow-md transition-colors cursor-pointer"
              >
                <MessageSquare className="w-4 h-4" />
                <span>Send Direct Inquiry</span>
              </button>
              <button
                type="button"
                onClick={() => openDeskForAction('Product Catalogue PDF', null)}
                className="px-4 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/25 font-bold text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4 text-amber-300" />
                <span>Download Catalogue</span>
              </button>
              <button
                type="button"
                onClick={onOpenCreateRfq}
                className="px-4 py-3 rounded-xl bg-white hover:bg-slate-100 text-[#0F294D] font-extrabold text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <FileText className="w-4 h-4" />
                <span>Post Custom RFQ</span>
              </button>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 bg-slate-50">
          <div className="p-4">
            <div className="text-[11px] font-bold text-slate-500 uppercase">Primary Sector</div>
            <div className="text-sm font-extrabold text-slate-900 mt-0.5 truncate">{primaryCategory}</div>
          </div>
          <div className="p-4">
            <div className="text-[11px] font-bold text-slate-500 uppercase">Verification</div>
            <div className="text-sm font-extrabold text-emerald-700 font-mono mt-0.5">
              {isSampleCompany
                ? 'Sample — Preview only'
                : getEntityVerificationBadge({ ...resolvedCompany, tier: resolvedCompany.tier, isVerifiedKYC: resolvedCompany.isVerifiedKYC, membershipStatus: (resolvedCompany as any).membershipStatus }).isKycVerified
                  ? 'KYB Verified · Documents Checked'
                  : 'Verification on request'}
            </div>
          </div>
          <div className="p-4">
            <div className="text-[11px] font-bold text-slate-500 uppercase">Export Volume &amp; Team</div>
            <div className="text-sm font-extrabold text-slate-900 mt-0.5 truncate">
              {isSampleCompany
                ? 'Sample — Preview only'
                : `${resolvedCompany.annualRevenueUsd || 'On request'} · ${resolvedCompany.totalEmployees ? `${String(resolvedCompany.totalEmployees).replace(/\s*Staff\s*$/i, '')} Staff` : 'Team on request'}`}
            </div>
          </div>
          <div className="p-4">
            <div className="text-[11px] font-bold text-slate-500 uppercase">Inquiry Routing</div>
            <div className="text-xs font-extrabold text-[#0F294D] mt-0.5 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                {hasSupplierEmail ? 'Direct Supplier + Admin Copy' : 'Trade Heaven Concierge Priority'}
              </span>
            </div>
          </div>
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        {[
          { id: 'OVERVIEW' as const, label: 'Company Overview & Capabilities' },
          { id: 'CATALOG' as const, label: `Wholesale Product Catalog (${supplierProducts.length})` },
          { id: 'DOCUMENTS' as const, label: `Catalogues & Sourcing Procedures (${docAssets.length || 1})` },
          { id: 'INSPECTION' as const, label: 'Compliance, Incoterms & Inspection' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              activeTab === tab.id
                ? 'bg-[#0F294D] text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-6">
          {(activeTab === 'OVERVIEW' || activeTab === 'INSPECTION') && (
            <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
                <Building2 className="w-5 h-5 text-[#0F294D]" />
                <span>Corporate Export Profile &amp; Trade Desk</span>
              </h2>
              <p className="text-sm text-slate-700 leading-relaxed">
                {resolvedCompany.description}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <div className="text-[11px] font-bold text-slate-500 uppercase">Registered Address</div>
                  <div className="text-xs font-bold text-slate-900 flex items-start gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-blue-600 shrink-0 mt-0.5" />
                    <span>
                      {resolvedCompany.address || `${resolvedCompany.city}, ${resolvedCompany.country}`}
                    </span>
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <div className="text-[11px] font-bold text-slate-500 uppercase">Accepted Incoterms &amp; Logistics</div>
                  <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <Ship className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    <span>
                      {(resolvedCompany.supportedIncotermsList || ['FOB', 'CIF', 'CFR', 'EXW']).join(' · ')}
                    </span>
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <div className="text-[11px] font-bold text-slate-500 uppercase">Certifications &amp; Audit Standards</div>
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {(resolvedCompany.certifications && resolvedCompany.certifications.length > 0
                      ? resolvedCompany.certifications
                      : ['ISO 9001:2015', 'SGS Pre-Shipment Inspection', 'Export Compliant']
                    ).map((cert) => (
                      <span
                        key={cert}
                        className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold"
                      >
                        {cert}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <div className="text-[11px] font-bold text-slate-500 uppercase">Primary Export Corridors</div>
                  <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    <span>
                      {(resolvedCompany.mainMarkets && resolvedCompany.mainMarkets.length > 0
                        ? resolvedCompany.mainMarkets
                        : ['North America', 'European Union', 'Middle East', 'Asia-Pacific']
                      ).join(', ')}
                    </span>
                  </div>
                </div>
              </div>
            </section>
          )}

          {(activeTab === 'OVERVIEW' || activeTab === 'CATALOG') && (
            <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
                  <Package className="w-5 h-5 text-[#0F294D]" />
                  <span>{isSampleCompany ? 'Sample Wholesale Supply Catalog — Preview only' : 'Wholesale Supply Catalog'} ({supplierProducts.length})</span>
                </h2>
                {!isSampleCompany && (
                <button
                  type="button"
                  onClick={() => openDeskForAction('Quote Request', supplierProducts[0] || null)}
                  className="text-xs font-bold text-blue-700 hover:text-blue-900 cursor-pointer"
                >
                  Request Multi-SKU Export Sheet &rarr;
                </button>
                )}
              </div>

              {supplierProducts.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {supplierProducts.map((prod) => {
                    const imgSrc =
                      prod.images?.[0] ||
                      prod.image ||
                      mediaSummary?.productOfSupplyImage ||
                      '';
                    const displayMoq =
                      prod.minOrderQuantity ||
                      `${Number(prod.moq || 100).toLocaleString()} ${prod.moqUnit || prod.unit || 'Units'}`;
                    const displayPrice =
                      prod.priceRangeUsd ||
                      (prod.fobPriceUsd ? `$${Number(prod.fobPriceUsd).toLocaleString()} USD` : 'Platts / Spot Quote');

                    return (
                      <article
                        key={prod.id}
                        className="rounded-2xl border border-slate-200 hover:border-blue-400 bg-white overflow-hidden flex flex-col justify-between transition-all shadow-2xs hover:shadow-md"
                      >
                        <div>
                          <div
                            onClick={() => onSelectProduct(prod)}
                            className="aspect-16/10 bg-slate-100 border-b border-slate-100 overflow-hidden cursor-pointer"
                          >
                            <SafeImage
                              src={imgSrc}
                              alt={prod.title}
                              productId={prod.id}
                              productTitle={prod.title}
                              category={prod.category}
                              type="product"
                              isThumbnail={true}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="p-4 space-y-2">
                            <div className="text-[10px] font-bold uppercase text-blue-700 tracking-wide">
                              {prod.category}
                            </div>
                            <h3
                              onClick={() => onSelectProduct(prod)}
                              className="text-sm font-extrabold text-slate-900 line-clamp-2 cursor-pointer hover:text-blue-700"
                            >
                              {prod.title}
                            </h3>
                            <div className="grid grid-cols-2 gap-2 text-[11px] pt-1">
                              <div>
                                <span className="text-slate-500">FOB / Reference:</span>
                                <div className="font-black text-emerald-700 font-mono truncate">{displayPrice}</div>
                              </div>
                              <div>
                                <span className="text-slate-500">MOQ:</span>
                                <div className="font-bold text-slate-900 truncate">{displayMoq}</div>
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="px-4 pb-4 pt-1 flex items-center gap-2">
                          {isSampleCompany ? (
                            <span className="flex-1 py-2 px-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 font-bold text-xs text-center">
                              Sample — Preview only
                            </span>
                          ) : (
                          <button
                            type="button"
                            onClick={() => openDeskForAction('Quote Request', prod)}
                            className="flex-1 py-2 px-3 rounded-xl bg-[#0F294D] hover:bg-blue-900 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            <span>Direct Quote</span>
                          </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onSelectProduct(prod)}
                            className="py-2 px-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-800 font-bold text-xs cursor-pointer"
                          >
                            Specs
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 text-center space-y-2">
                  <p className="text-xs text-slate-600">
                    Direct contract supply lines available upon inquiry for {resolvedCompany.companyName}.
                  </p>
                  <button
                    type="button"
                    onClick={() => openDeskForAction('Product Catalogue PDF', null)}
                    className="px-4 py-2 rounded-xl bg-[#0F294D] text-white text-xs font-bold cursor-pointer"
                  >
                    Request Complete Export Catalogue
                  </button>
                </div>
              )}
            </section>
          )}

          {(activeTab === 'OVERVIEW' || activeTab === 'DOCUMENTS') && (
            <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
                  <FileText className="w-5 h-5 text-[#0F294D]" />
                  <span>Downloadable Catalogues &amp; Sourcing Procedures</span>
                </h2>
                {isUnlocked ? (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Unlocked for Instant Download
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => openDeskForAction('Sourcing Procedures PDF', null)}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-800 bg-amber-50 border border-amber-200 hover:bg-amber-100 px-3 py-1.5 rounded-lg cursor-pointer"
                  >
                    <Lock className="w-3.5 h-3.5" /> Unlock All PDFs with Business Email
                  </button>
                )}
              </div>

              {docAssets.length > 0 ? (
                <div className="space-y-2.5">
                  {docAssets.map((doc) => (
                    <div
                      key={String(doc.id)}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-slate-900">{doc.title}</div>
                        {doc.description && (
                          <div className="text-[11px] text-slate-600 mt-0.5">{doc.description}</div>
                        )}
                        <div className="text-[10px] text-slate-500 uppercase font-bold mt-1">
                          {doc.asset_type} · {doc.file_name}
                        </div>
                      </div>
                      {isUnlocked ? (
                        <a
                          href={doc.file_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          download={doc.file_name}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0F294D] hover:bg-blue-900 text-white text-xs font-bold shrink-0"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Download PDF</span>
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openDeskForAction('Sourcing Procedures PDF', null)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold shrink-0 cursor-pointer"
                        >
                          <Lock className="w-3.5 h-3.5" />
                          <span>Unlock Download</span>
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-black text-slate-900">
                      Trade Heaven Standard Export &amp; Inspection Procedure Card
                    </div>
                    <span className="text-[10px] font-bold uppercase text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded">
                      Standard SOP
                    </span>
                  </div>
                  <ol className="list-decimal list-inside space-y-1 text-xs text-slate-700">
                    <li>Submit buyer requirement or ICPO/LOI via the Standing Direct Trade Desk.</li>
                    <li>Receive formal FCO / Proforma Offer, CoA, and load-terminal confirmation.</li>
                    <li>Independent SGS / Intertek dip test or factory Q&amp;Q audit at origin port.</li>
                    <li>Payment via L/C at sight, SBLC, or milestone-protected settlement.</li>
                  </ol>
                </div>
              )}

              {galleryAssets.length > 0 && (
                <div className="pt-2 space-y-2">
                  <div className="text-xs font-bold text-slate-700">Verified Inspection &amp; Facility Photos</div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {galleryAssets.map((img) => (
                      <a
                        key={String(img.id)}
                        href={img.file_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="aspect-4/3 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 block"
                      >
                        <img
                          src={img.file_url}
                          alt={img.title || resolvedCompany.companyName}
                          className="w-full h-full object-cover"
                        />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}
        </div>

        <aside className="lg:col-span-4 space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-[#0F294D]">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>Direct Trade Desk Guarantee</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Every inquiry submitted on this dedicated supplier page is logged to an official ticket reference and copied to Trade Heaven&apos;s Trade Compliance Team.
            </p>
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-500">Supplier Route</span>
                <span className="font-bold text-slate-900">
                  {hasSupplierEmail ? 'Direct Verified Inbox' : 'Admin Concierge Assisted'}
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-500">Typical Turnaround</span>
                <span className="font-bold text-emerald-700">{isSampleCompany ? 'Sample — Preview only' : resolvedCompany.avgResponseTime || 'On request'}</span>
              </div>
              <div className="flex items-center justify-between py-1.5">
                <span className="text-slate-500">Inspection Protocol</span>
                <span className="font-bold text-slate-900">SGS / Intertek Eligible</span>
              </div>
            </div>
            {isSampleCompany ? (
              <div className="w-full py-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 font-black text-xs text-center">
                Sample — Preview only
              </div>
            ) : (
            <button
              type="button"
              onClick={() => openDeskForAction('Quote Request', supplierProducts[0] || null)}
              className="w-full py-3 rounded-xl bg-[#0F294D] hover:bg-blue-900 text-white font-black text-xs flex items-center justify-center gap-2 cursor-pointer"
            >
              <MessageSquare className="w-4 h-4" />
              <span>Message Supplier Directly</span>
            </button>
            )}
          </div>

          {relatedCompanies.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <div className="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-2">
                <Layers className="w-4 h-4 text-blue-600" />
                <span>Related Suppliers</span>
              </div>
              <div className="space-y-2.5">
                {relatedCompanies.map((rel) => {
                  const relHref = getCompanyPath(rel);
                  return (
                    <a
                      key={rel.id}
                      href={relHref}
                      onClick={(e) => {
                        if (onOpenStorefront && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                          e.preventDefault();
                          onOpenStorefront(rel.id);
                        }
                      }}
                      className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 hover:border-blue-400 hover:bg-blue-50/40 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-slate-900 truncate">
                          {rel.companyName}
                        </div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-1.5 mt-0.5">
                          <CountryFlag country={rel.country} size="xs" />
                          <span className="truncate">{rel.country}</span>
                        </div>
                      </div>
                      <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    </a>
                  );
                })}
              </div>
            </div>
          )}
        </aside>
      </div>

      {!isSampleCompany && (
      <SupplierDirectDeskWidget
        mode="standing"
        company={{
          id: resolvedCompany.id,
          slug: companySlug,
          companyName: resolvedCompany.companyName,
          country: resolvedCompany.country,
          city: resolvedCompany.city,
          primaryCategory,
          contactEmail: resolvedCompany.contactEmail,
          isContactMasked: resolvedCompany.isContactMasked,
          hasSupplierEmail,
        }}
        supplierProducts={supplierProducts}
        onNavigateCompanyPage={(cid) => onOpenStorefront && onOpenStorefront(cid)}
      />
      )}

      {!isSampleCompany && deskOpen && (
        <SupplierDirectDeskWidget
          mode="drawer"
          initialOpen={true}
          initialActionType={deskActionType}
          preselectedProduct={deskProduct}
          company={{
            id: resolvedCompany.id,
            slug: companySlug,
            companyName: resolvedCompany.companyName,
            country: resolvedCompany.country,
            city: resolvedCompany.city,
            primaryCategory,
            contactEmail: resolvedCompany.contactEmail,
            isContactMasked: resolvedCompany.isContactMasked,
            hasSupplierEmail,
          }}
          supplierProducts={supplierProducts}
          onClose={() => setDeskOpen(false)}
          onNavigateCompanyPage={(cid) => onOpenStorefront && onOpenStorefront(cid)}
        />
      )}
    </div>
  );
};
