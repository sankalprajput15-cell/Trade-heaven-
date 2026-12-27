import React from 'react';
import { DetailedVendorProfile, Product } from '../../types';
import { MOCK_PRODUCTS } from '../../data/mockData';
import { SlidersHorizontal, MapPin, Building2, TrendingUp, ShieldCheck, Share2, Crown } from 'lucide-react';
import { SafeImage } from '../common/SafeImage';
import { resolveSupplierProductMedia } from '../../utils/supplierProductImage';
import { formatUniqueLocation } from '../../utils/seoHelpers';

interface Props {
  profile: DetailedVendorProfile;
  supplierProducts?: Product[];
  isAuthorizedToEdit: boolean;
  onOpenMediaStudio: () => void;
  onOpenUpgradeModal?: () => void;
  isModalView?: boolean;
  onCloseModal?: () => void;
  activeTab?: 'OVERVIEW' | 'CATALOG' | 'COMPLIANCE' | 'FACTORY_QC';
}

export const CompanyHeader: React.FC<Props> = ({
  profile,
  supplierProducts,
  isAuthorizedToEdit,
  onOpenMediaStudio,
  onOpenUpgradeModal,
  isModalView,
  onCloseModal,
  activeTab = 'OVERVIEW'
}) => {
  const effectiveTier = (() => {
    const sid = String(profile.id || '').toLowerCase().trim();
    const semail = String(profile.contactEmail || '').toLowerCase().trim();
    const scomp = String(profile.companyName || '').toLowerCase().trim();
    const isMelissa =
      sid === 'comp-melissa-mpcommodity' ||
      sid === 'user-supplier-melissa' ||
      semail.includes('mpcommoditybroker') ||
      scomp.includes('mp commodity brokers');

    try {
      const raw = localStorage.getItem('th_supplier_tier_overrides_v2');
      if (raw) {
        const parsed = JSON.parse(raw);
        const override = parsed[sid] || parsed[semail];
        if (override && override.tier) {
          if (!(isMelissa && String(override.tier).toLowerCase().includes('free'))) {
            return override.tier;
          }
        }
      }
    } catch {}
    if (isMelissa) {
      const baseLabel = profile.memberTierLabel || `${profile.tier} Verified Exporter`;
      return String(baseLabel).toLowerCase().includes('free')
        ? 'Basic Plan Verified Exporter'
        : baseLabel;
    }
    return profile.memberTierLabel || `${profile.tier} Verified Exporter`;
  })();

  const isFreeMember = String(effectiveTier).toLowerCase().includes('free');
  const isBasicPlan = !isFreeMember && String(effectiveTier).toLowerCase().includes('basic plan');

  const handleShareClick = () => {
    window.dispatchEvent(
      new CustomEvent('tradeheaven_open_share', {
        detail: {
          type: 'STOREFRONT',
          id: profile.id,
          tab: activeTab,
          title: profile.companyName,
          subtitle: `${formatUniqueLocation(profile.city, profile.country)} • ${profile.businessType} • ${profile.responseRate} Response Rate`
        }
      })
    );
  };

  // Show genuine uploaded banner/logo when present; otherwise show the supplier's actual product-of-supply photos (never SVG holograms)
  const supplierMedia = resolveSupplierProductMedia(
    profile,
    supplierProducts && supplierProducts.length > 0 ? supplierProducts : MOCK_PRODUCTS
  );

  return (
    <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden relative">
      {/* Panoramic 16:9 Executive Corporate Storefront Banner */}
      <div className="relative h-56 sm:h-72 md:h-80 w-full bg-slate-950">
        <SafeImage
          src={supplierMedia.storefrontBannerImage}
          fallbackSrc={supplierMedia.productOfSupplyImage}
          alt={`${profile.companyName} — ${supplierMedia.productOfSupplyTitle}`}
          supplierName={profile.companyName}
          productTitle={supplierMedia.productOfSupplyTitle}
          category={supplierMedia.productOfSupplyCategory}
          type="product"
          targetWidth={1280}
          priority={true}
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/92 via-slate-950/45 to-slate-950/20" />

        <div className="absolute top-4 right-4 z-10 flex items-center gap-2">
          <button
            type="button"
            onClick={handleShareClick}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-600/90 hover:bg-blue-600 text-white font-bold text-xs backdrop-blur-md border border-blue-400/40 shadow-lg transition-all cursor-pointer hover:scale-105"
            title="Share Direct Link to this Storefront"
          >
            <Share2 className="w-3.5 h-3.5 text-blue-200" />
            <span>Share Storefront</span>
          </button>
          {isAuthorizedToEdit && (
            <button
              onClick={onOpenMediaStudio}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900/80 hover:bg-slate-900 text-white font-bold text-xs backdrop-blur-md border border-white/20 shadow-lg transition-all cursor-pointer hover:scale-105"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">Manage Media Studio</span>
            </button>
          )}
        </div>

        <div className="absolute bottom-5 left-5 right-5 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="flex items-start sm:items-end gap-4">
            <div className="relative shrink-0">
              <SafeImage
                src={supplierMedia.storefrontLogoImage}
                fallbackSrc={supplierMedia.productOfSupplyImage}
                alt={`${profile.companyName} — ${supplierMedia.productOfSupplyTitle}`}
                supplierName={profile.companyName}
                productId={supplierMedia.productOfSupplyId}
                productTitle={supplierMedia.productOfSupplyTitle}
                category={supplierMedia.productOfSupplyCategory}
                type="product"
                isThumbnail={true}
                targetWidth={320}
                priority={true}
                className="w-20 h-20 sm:w-24 sm:h-24 md:w-28 md:h-28 rounded-2xl border-4 border-white bg-slate-900 object-cover shadow-2xl"
              />
              <div className={`absolute -bottom-2 -right-1 px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wider shadow-sm border ${
                isFreeMember
                  ? 'bg-slate-200 text-slate-800 border-slate-300'
                  : isBasicPlan
                  ? 'bg-slate-200 text-slate-800 border-slate-300'
                  : 'bg-amber-400 text-slate-950 border-amber-300'
              }`}>
                {isFreeMember ? 'FREE MEMBER' : isBasicPlan ? 'BASIC PLAN' : `${profile.tier} TIER`}
              </div>
            </div>

            <div className="text-white space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className={`px-2.5 py-0.5 rounded-full text-white text-[10px] font-bold tracking-wide uppercase border shadow-xs ${
                  isFreeMember
                    ? 'bg-slate-700/95 border-slate-500'
                    : isBasicPlan
                    ? 'bg-slate-700/95 border-slate-500'
                    : 'bg-blue-600/90 border-blue-400'
                }`}>
                  {effectiveTier}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/90 text-white text-[10px] font-bold flex items-center gap-1 border border-emerald-400">
                  <ShieldCheck className="w-3 h-3" />
                  KYC Audited ({profile.legalRegistrationNumber})
                </span>
                {!isFreeMember ? (
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-900/90 text-emerald-200 text-[10px] font-black border border-emerald-400/50">
                    Verified ✓
                  </span>
                ) : (
                  onOpenUpgradeModal && (
                    <button
                      type="button"
                      onClick={onOpenUpgradeModal}
                      className="px-2.5 py-0.5 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 text-[10px] font-black inline-flex items-center gap-1 border border-amber-300 shadow-xs transition-colors cursor-pointer"
                    >
                      <Crown className="w-3 h-3" />
                      <span>Upgrade to Verified Gold</span>
                    </button>
                  )
                )}
              </div>
              <h1 className="text-xl sm:text-2xl md:text-3xl font-black text-white tracking-tight drop-shadow-md">
                {profile.companyName}
              </h1>
              <div className="flex items-center gap-3 text-xs text-slate-200 flex-wrap font-medium">
                <div className="flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-rose-400" />
                  <span>{formatUniqueLocation(profile.city, profile.country)}</span>
                </div>
                <span>•</span>
                <div className="flex items-center gap-1">
                  <Building2 className="w-3.5 h-3.5 text-blue-400" />
                  <span>{profile.businessType}</span>
                </div>
                <span>•</span>
                <div className="flex items-center gap-1 text-emerald-300 font-bold">
                  <TrendingUp className="w-3.5 h-3.5" />
                  <span>{profile.responseRate} Response Rate</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
