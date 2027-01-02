import React from 'react';
import { cleanPortLabel, cleanRegionLabel } from '../../utils/socialLinks';
import { Product, Currency, CompanyProfile } from '../../types';
import { TradeHeavenDataLoader } from '../common/TradeHeavenDataLoader';
import { SafeImage } from '../common/SafeImage';
import { resolveRealisticB2bMoq, isPriceRangePlausibleForSpec, sanitizeCompanyAndLocation } from '../../utils/b2bTradeSanitizer';
import { getCompanyPath } from '../../utils/companySeo';
import { getEntityVerificationBadge } from '../../utils/verificationBadgeUtils';
import {
  Building2,
  MapPin,
  ShieldCheck,
  Clock,
  Package,
  Anchor,
  ArrowUpRight,
  MessageSquare,
  FileText,
  CheckCircle2
} from 'lucide-react';

export const ProductCardSkeleton: React.FC = () => {
  return (
    <div className="bg-white border border-slate-200 rounded-xl sm:rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3.5 shadow-2xs min-w-0 w-full">
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="h-5 w-16 bg-slate-200 rounded-md animate-pulse" />
            <div className="h-5 w-24 bg-slate-100 rounded-md animate-pulse" />
          </div>
          <div className="h-4 w-20 bg-slate-200 rounded animate-pulse" />
        </div>
        <div className="w-full aspect-[4/3] bg-slate-200 rounded-xl animate-pulse" />
        <div className="space-y-1.5">
          <div className="h-5 w-3/4 bg-slate-200 rounded-md animate-pulse" />
          <div className="h-3.5 w-2/3 bg-slate-100 rounded animate-pulse" />
        </div>
        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
          <div className="h-4 w-5/6 bg-slate-200 rounded animate-pulse" />
          <div className="grid grid-cols-2 gap-2 pt-1">
            <div className="h-3.5 bg-slate-200 rounded animate-pulse" />
            <div className="h-3.5 bg-slate-200 rounded animate-pulse" />
            <div className="h-3.5 bg-slate-200 rounded animate-pulse" />
            <div className="h-3.5 bg-slate-200 rounded animate-pulse" />
          </div>
        </div>
        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
          <div className="h-5 w-36 bg-slate-200 rounded animate-pulse" />
          <div className="h-3 w-full bg-slate-100 rounded animate-pulse" />
        </div>
      </div>
      <div className="flex items-center gap-2 pt-1">
        <div className="h-9 flex-1 bg-blue-100 rounded-xl animate-pulse" />
        <div className="h-9 w-28 bg-slate-100 rounded-xl animate-pulse" />
      </div>
    </div>
  );
};

interface ProductCardItemProps {
  product: Product;
  supplier?: CompanyProfile;
  onSelectProduct: (product: Product) => void;
  onOpenStorefront: (supplierId: string) => void;
  onContactSupplier: (product: Product) => void;
  getTierBadge: (tier?: string, entity?: any) => React.ReactNode;
  formatPrice: (usdPrice: number) => string;
}

const ProductCardItem: React.FC<ProductCardItemProps> = ({
  product,
  supplier,
  onSelectProduct,
  onOpenStorefront,
  onContactSupplier,
  getTierBadge,
  formatPrice
}) => {
  const realisticSpec = resolveRealisticB2bMoq(product);
  const productUnit = realisticSpec.unit;
  const productUnitSingular = realisticSpec.unitSingular;
  const productMoq = realisticSpec.moq;

  const bench = Math.max(0.04, Number(realisticSpec.benchmarkUnitPriceUsd || 0));
  const rawFob = Number(product.fobPriceUsd || 0);
  const safeFob =
    rawFob > 0 && rawFob >= bench * 0.28 && rawFob <= bench * 3.8
      ? rawFob
      : bench;
  const validRange = isPriceRangePlausibleForSpec(product.priceRangeUsd, realisticSpec)
    ? product.priceRangeUsd
    : null;
  const validTiers = (product.priceTiers || []).filter(
    t => {
      const p = Number(t?.priceUsd || 0);
      return p > 0 && p >= bench * 0.28 && p <= bench * 3.8;
    }
  );
  const isTiered = ['showcase_template','public_listing'].includes(String((product as any).provenance||'')) || ['showcase','public_listing'].includes(String((product as any).displayTier||'')) || String(product.id||'').startsWith('showcase-') || (product as any).previewOnly === true;
  const displayPrice = isTiered ? 'Price on request' : validRange
    ? validRange
    : validTiers.length > 1
      ? `${formatPrice(Number(validTiers[validTiers.length - 1].priceUsd))} - ${formatPrice(Number(validTiers[0].priceUsd))} / ${productUnitSingular}`
      : `${formatPrice(safeFob)} / ${productUnitSingular}`;

  const rawCompanyName =
    supplier?.companyName || product.supplierName || 'Global Supplier';
  const rawCountry = supplier?.country || product.supplierCountry || 'Global';
  const rawCity = supplier?.city || '';
  const sanitizedLoc = sanitizeCompanyAndLocation(rawCompanyName, rawCity, rawCountry);
  const normLoc = cleanRegionLabel(rawCity ? sanitizedLoc.city : '', sanitizedLoc.country);
  const companyName = sanitizedLoc.companyName;
  const country = normLoc.country;
  const city = normLoc.city;
  const locationLabel = normLoc.locationLabel;
  const portLabel =
    cleanPortLabel(product.portOfDispatch) ||
    (country && country !== 'Global' ? `${country} Export Port` : 'Global Port');
  const businessType = supplier?.businessType || 'Manufacturer & Exporter';
  const establishedYear = supplier?.establishedYear;
  const completedOrders = supplier?.completedOrdersCount;
  const responseRate = supplier?.responseRate || '96%';
  const avgResponseTime = supplier?.avgResponseTime || '< 3h';
  const effectiveTier = supplier?.tier || product.supplierTier;
  const badge = getEntityVerificationBadge({
    ...product,
    ...(supplier || {}),
    tier: effectiveTier,
    isVerifiedKYC: supplier?.isVerifiedKYC,
    supplierIsVerified: product.supplierIsVerified,
    trustScore: supplier?.trustScore ?? product.supplierTrustScore,
    membershipStatus: (supplier as any)?.membershipStatus
  });
  const isVerifiedKyc = badge.isKycVerified;
  const trustScore = badge.trustScore;
  const tradeAssuranceUsd = isVerifiedKyc ? supplier?.tradeAssuranceLimitUsd : undefined;

  const keySpecs = Array.isArray(product.specifications)
    ? product.specifications
        .filter(
          s =>
            s &&
            s.name &&
            s.value &&
            !/membership|source/i.test(s.name)
        )
        .slice(0, 4)
    : [];

  const certifications = (
    product.certifications?.length
      ? product.certifications
      : supplier?.certifications || []
  )
    .filter(c => c && !/free member/i.test(c))
    .slice(0, 3);

  const incoterms = (
    product.supportedIncoterms && product.supportedIncoterms.length > 0
      ? product.supportedIncoterms
      : ['FOB', 'CIF', 'CFR']
  ).slice(0, 5);

  const openProductModal = () => {
    const url = new URL(window.location.href);
    url.searchParams.set('product', product.id);
    window.history.pushState({}, '', url);
    onSelectProduct(product);
  };

  return (
    <article
      onClick={openProductModal}
      className="h-full bg-white border border-slate-200 rounded-xl sm:rounded-2xl p-4 sm:p-5 hover:border-blue-400 hover:shadow-md transition-all flex flex-col justify-between gap-3.5 shadow-2xs min-w-0 w-full cursor-pointer group"
    >
      <div className="flex-1 flex flex-col gap-3 min-w-0">
        {/* Top Row: Supplier Tier, KYC Status, Business Type & Trust Score */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100 min-h-[28px]">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            {getTierBadge(badge.isSample ? 'SAMPLE' : badge.isFree ? 'FREE' : effectiveTier, product)}
            {badge.isKycVerified && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                <ShieldCheck className="w-3 h-3 text-emerald-600 shrink-0" />
                <span>KYC Verified</span>
              </span>
            )}
            <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
              {businessType}
            </span>
          </div>
          <div className="flex items-center gap-2 text-[11px] font-mono shrink-0">
            {trustScore !== null && (
              <>
                <span className="font-bold text-slate-800">Trust {trustScore}/100</span>
                <span className="text-slate-300">·</span>
              </>
            )}
            {!badge.isSample && supplier?.responseRate ? (
              <span className="text-slate-600 font-semibold">{responseRate} Reply</span>
            ) : null}
          </div>
        </div>

        {/* Fixed-Aspect Lazy Product Image with Category Badge & Reliable Fallback */}
        <div className="relative w-full aspect-[4/3] rounded-xl overflow-hidden bg-slate-100 border border-slate-200/80 shrink-0">
          <SafeImage
            src={product.images?.[0] || (product as any).image || (product as any).imageUrl}
            alt={product.title}
            productId={product.id}
            productTitle={product.title}
            supplierName={companyName}
            category={product.category}
            type="product"
            loading="lazy"
            className="w-full h-full"
            imgClassName="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
          {product.category && (
            <span className="absolute top-2 right-2 px-2 py-0.5 rounded-md bg-slate-950/75 text-white text-[10px] font-bold backdrop-blur-xs pointer-events-none max-w-[72%] truncate">
              {product.category}
            </span>
          )}
        </div>

        {/* Supplier Identity, Location & Track Record */}
        <div className="space-y-1.5 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <a
              href={getCompanyPath({ id: product.supplierId, companyName })}
              onClick={e => {
                e.stopPropagation();
                if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                  e.preventDefault();
                  onOpenStorefront(product.supplierId);
                }
              }}
              className="text-left inline-flex items-center gap-1.5 text-sm sm:text-base font-extrabold text-slate-900 hover:text-blue-700 transition-colors cursor-pointer min-w-0"
            >
              <Building2 className="w-4 h-4 text-blue-600 shrink-0" />
              <span className="truncate">{companyName}</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            </a>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600">
            <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
              <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span>{locationLabel}</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <Anchor className="w-3 h-3 text-slate-400 shrink-0" />
              <span className="truncate max-w-[200px]">Port: {portLabel}</span>
            </span>
            {!badge.isSample && establishedYear && (
              <span className="text-slate-500">Est. {establishedYear}</span>
            )}
            {!badge.isSample && typeof completedOrders === 'number' && completedOrders > 0 && (
              <span className="text-slate-600 font-medium">
                {completedOrders}+ Export Orders
              </span>
            )}
            {!badge.isSample && supplier?.avgResponseTime && (
              <span className="inline-flex items-center gap-1 text-slate-500">
                <Clock className="w-3 h-3 shrink-0" />
                <span>{avgResponseTime}</span>
              </span>
            )}
          </div>
        </div>

        {/* Offered Product Title, HS Code & Structured Trade Specifications */}
        <div className="flex-1 flex flex-col bg-slate-50/90 border border-slate-200/90 rounded-xl p-3 sm:p-3.5 space-y-2.5 min-w-0">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h4 className="font-bold text-xs sm:text-sm text-blue-950 group-hover:text-blue-700 transition-colors leading-snug line-clamp-2 flex-1 min-w-0">
              {product.title}
            </h4>
            {product.hsCode && (
              <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700 shrink-0">
                HS {product.hsCode}
              </span>
            )}
          </div>

          {product.description && (
            <p className="text-[11px] text-slate-600 leading-relaxed line-clamp-2">
              {product.description}
            </p>
          )}

          {keySpecs.length > 0 && (
            <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-slate-200/70 text-[11px]">
              {keySpecs.map((spec, idx) => {
                const isOddLast = keySpecs.length % 2 === 1 && idx === keySpecs.length - 1;
                return (
                  <div
                    key={`${spec.name}-${idx}`}
                    className={`flex items-baseline justify-between gap-2 min-w-0 bg-white border border-slate-200/80 rounded-lg px-2.5 py-1.5 ${
                      isOddLast ? 'col-span-2' : ''
                    }`}
                  >
                    <span className="text-slate-500 shrink-0">{spec.name}</span>
                    <span className="font-semibold text-slate-900 truncate text-right">{spec.value}</span>
                  </div>
                );
              })}
            </div>
          )}

          {(product.supplyAbilityPerMonth || product.packagingDetails || certifications.length > 0) && (
            <div className="pt-2 border-t border-slate-200/70 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
              {product.supplyAbilityPerMonth && (
                <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                  <Package className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                  <span>Capacity: <strong className="text-slate-900">{product.supplyAbilityPerMonth}</strong></span>
                </span>
              )}
              {certifications.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {certifications.map(cert => (
                    <span
                      key={cert}
                      className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-700 bg-white px-1.5 py-0.5 rounded border border-slate-200"
                    >
                      <CheckCircle2 className="w-2.5 h-2.5 text-emerald-600 shrink-0" />
                      <span>{cert}</span>
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Pricing Tiers, MOQ + Realistic Unit, Lead Time & Incoterms */}
        <div className="mt-auto bg-emerald-50/40 border border-emerald-200/70 rounded-xl p-3 sm:p-3.5 space-y-2 min-w-0">
          <div className="grid grid-cols-2 gap-3 items-start">
            <div className="min-w-0">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                FOB Volume Pricing
              </div>
              <div className="text-sm sm:text-base font-black text-emerald-800 font-mono truncate">
                {displayPrice}
              </div>
            </div>
            <div className="text-right min-w-0">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Minimum Order (MOQ)
              </div>
              <div className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
                {productMoq.toLocaleString()} {productUnit}
              </div>
            </div>
          </div>

          {validTiers.length > 1 && (
            <div className="flex flex-wrap items-center gap-2 pt-1.5 border-t border-emerald-200/60 text-[10px] font-mono text-slate-700">
              {validTiers.slice(0, 3).map((tier, idx) => (
                <span
                  key={idx}
                  className="bg-white/90 px-2 py-0.5 rounded border border-emerald-200/70"
                >
                  {tier.minUnits.toLocaleString()}+ {productUnit}:{' '}
                  <strong className="text-emerald-800">{formatPrice(tier.priceUsd)}</strong>
                </span>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-emerald-200/60 text-[11px] text-slate-600">
            <span>
              Terms: <strong className="font-mono text-slate-800">{incoterms.join(' · ')}</strong>
            </span>
            <div className="flex items-center gap-3 shrink-0">
              {tradeAssuranceUsd && tradeAssuranceUsd > 0 && (
                <span className="text-blue-800 font-semibold">
                  Assurance Limit ${(tradeAssuranceUsd / 1000).toFixed(0)}k
                </span>
              )}
              <span>
                Lead: <strong className="text-slate-900">{product.leadTimeDays && product.leadTimeDays > 0 ? product.leadTimeDays : 14}d</strong>
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div
        className="grid grid-cols-2 sm:flex sm:items-center gap-2 pt-0.5"
        onClick={e => e.stopPropagation()}
      >
        {badge.isSample ? (
          <span className="col-span-2 sm:col-span-1 sm:flex-1 h-9 inline-flex items-center justify-center px-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 font-bold text-xs whitespace-nowrap">
            {(product as any).provenance === 'public_listing' ? 'Public Listing' : (product as any).provenance === 'showcase_template' ? 'Showcase' : 'Market Demand'}
          </span>
        ) : (
        <button
          type="button"
          onClick={() => {
            window.dispatchEvent(
              new CustomEvent('th_open_quick_inquiry_drawer', {
                detail: {
                  companyId: product.supplierId,
                  companyName,
                  country: product.supplierCountry,
                  primaryCategory: product.category,
                  product,
                  actionType: 'Quote Request',
                },
              })
            );
          }}
          className="col-span-2 sm:col-span-1 sm:flex-1 h-9 inline-flex items-center justify-center gap-1.5 px-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 border border-blue-700 text-white font-bold text-xs shadow-2xs transition-colors cursor-pointer whitespace-nowrap"
        >
          <MessageSquare className="w-3.5 h-3.5 shrink-0" />
          <span>Inquire Supplier</span>
        </button>
        )}
        {!isTiered && (<a
          href={getCompanyPath({ id: product.supplierId, companyName })}
          onClick={e => {
            if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
              e.preventDefault();
              onOpenStorefront(product.supplierId);
            }
          }}
          className="h-9 inline-flex items-center justify-center gap-1.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 font-bold text-xs transition-colors cursor-pointer whitespace-nowrap"
        >
          <Building2 className="w-3.5 h-3.5 shrink-0" />
          <span>Storefront</span>
        </a>)}
        <button
          type="button"
          onClick={openProductModal}
          className="h-9 inline-flex items-center justify-center gap-1.5 px-3 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap"
        >
          <FileText className="w-3.5 h-3.5 shrink-0" />
          <span>Full Specs</span>
        </button>
      </div>
    </article>
  );
};

export const ProductListSkeleton: React.FC = () => {
  return (
    <div className="bg-white border border-slate-200 rounded-xl sm:rounded-2xl p-4 flex flex-col gap-3 shadow-2xs min-w-0 w-full">
      <div className="flex items-center justify-between gap-2">
        <div className="h-5 w-48 bg-slate-200 rounded animate-pulse" />
        <div className="h-4 w-24 bg-slate-200 rounded animate-pulse" />
      </div>
      <div className="h-4 w-3/4 bg-slate-200 rounded animate-pulse" />
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div className="h-8 bg-slate-100 rounded-lg animate-pulse" />
        <div className="h-8 bg-slate-100 rounded-lg animate-pulse" />
        <div className="h-8 bg-slate-100 rounded-lg animate-pulse" />
        <div className="h-8 bg-slate-100 rounded-lg animate-pulse" />
      </div>
    </div>
  );
};

interface Props {
  products: Product[];
  suppliersById?: Record<string, CompanyProfile>;
  selectedCurrency: Currency;
  onSelectProduct: (product: Product) => void;
  onOpenStorefront: (supplierId: string) => void;
  onContactSupplier: (product: Product) => void;
  formatPrice: (usdPrice: number) => string;
  getTierBadge: (tier: any, entity?: any) => React.ReactNode;
  isLoading?: boolean;
  skeletonCount?: number;
  desktopColumns?: number;
}

export const ProductCatalogGrid: React.FC<Props> = ({
  products,
  suppliersById = {},
  onSelectProduct,
  onOpenStorefront,
  onContactSupplier,
  formatPrice,
  getTierBadge,
  isLoading = false,
  desktopColumns = 2
}) => {
  if (isLoading) {
    return (
      <div id="product-grid-loading-skeletons" className="w-full">
        <TradeHeavenDataLoader
          message="Verifying Trade Heaven global suppliers..."
          subMessage="Matching manufacturers, export specifications, and wholesale pricing tiers..."
        />
      </div>
    );
  }

  const gridColsClass =
    desktopColumns === 1
      ? 'grid-cols-1'
      : 'grid-cols-1 lg:grid-cols-2';

  return (
    <div className={`grid ${gridColsClass} gap-4 sm:gap-5 min-w-0 w-full`}>
      {products.map(product => (
        <ProductCardItem
          key={product.id}
          product={product}
          supplier={suppliersById[product.supplierId]}
          onSelectProduct={onSelectProduct}
          onOpenStorefront={onOpenStorefront}
          onContactSupplier={onContactSupplier}
          getTierBadge={getTierBadge}
          formatPrice={formatPrice}
        />
      ))}
    </div>
  );
};
