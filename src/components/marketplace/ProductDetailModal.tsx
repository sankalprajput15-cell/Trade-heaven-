import React, { useState, useEffect, useRef } from 'react';
import { Product, Currency, Incoterm } from '../../types';
import { CURRENCY_RATES } from '../../data/mockData';
import { SafeImage } from '../common/SafeImage';
import { OFFICIAL_WHATSAPP_DATA } from '../common/TradeHeavenSocialBar';
import { bigrockApi } from '../../services/bigrockApi';
import { useAuth } from '../../context/AuthContext';
import { QuickProductImageModal } from '../admin/DedicatedProductImageSystem';
import { resolveRealisticB2bMoq } from '../../utils/b2bTradeSanitizer';
import { SeoCrossLinksSection } from '../common/SeoCrossLinksSection';
import { getCompanyPath, generateCompanySlug } from '../../utils/companySeo';
import { isSampleEntity } from '../../utils/verificationBadgeUtils';
import { SupplierDirectDeskWidget } from './SupplierDirectDeskWidget';
import { 
  X, 
  ShieldCheck, 
  Award, 
  Building, 
  Truck, 
  FileText, 
  Send, 
  Layers, 
  Box, 
  Globe2, 
  CheckCircle2, 
  Calculator,
  Download,
  AlertCircle,
  MessageCircle,
  ExternalLink,
  Lock,
  Share2,
  Image as ImageIcon
} from 'lucide-react';

interface Props {
  product: Product;
  selectedCurrency: Currency;
  onClose: () => void;
  onOpenStorefront: (supplierId: string) => void;
  onStartNegotiation: (product: Product, quantity: number, targetPriceUsd: number, incoterm: Incoterm) => void;
}

export const ProductDetailModal: React.FC<Props> = ({
  product,
  selectedCurrency,
  onClose,
  onOpenStorefront,
  onStartNegotiation
}) => {
  const { isAdmin } = useAuth();
  const isSampleProduct = isSampleEntity(product as any);
  const [isImageModalOpen, setIsImageModalOpen] = useState(false);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [selectedIncoterm, setSelectedIncoterm] = useState<Incoterm>(product?.supportedIncoterms?.[0] || 'FOB');
  const realisticSpec = resolveRealisticB2bMoq(product || {});
  const effectiveMoqUnit = realisticSpec.unit;
  const effectiveMoqUnitSingular = realisticSpec.unitSingular;
  const effectiveMoq = realisticSpec.moq;

  const [orderQuantity, setOrderQuantity] = useState<number>(effectiveMoq);
  const [customInquiryNote, setCustomInquiryNote] = useState('');
  const [inquirySent, setInquirySent] = useState(false);
  const modalScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (modalScrollRef.current) {
      modalScrollRef.current.scrollTop = 0;
    }
    setOrderQuantity(effectiveMoq);
    setActiveImageIdx(0);
  }, [product?.id]);

  useEffect(() => {
    setActiveImageIdx(0);
  }, [product?.images?.[0]]);

  const curr = (CURRENCY_RATES || []).find(c => c.code === selectedCurrency) || CURRENCY_RATES?.[0] || { code: 'USD', symbol: '$', rateToUSD: 1 };

  // Determine active price tier
  const matchedTier = (product?.priceTiers || []).find(tier => {
    if (tier.maxUnits) {
      return orderQuantity >= tier.minUnits && orderQuantity <= tier.maxUnits;
    }
    return orderQuantity >= tier.minUnits;
  }) || product?.priceTiers?.[0] || { minUnits: effectiveMoq, maxUnits: effectiveMoq * 5, priceUsd: (product?.fobPriceUsd && product.fobPriceUsd > 0 ? product.fobPriceUsd : realisticSpec.benchmarkUnitPriceUsd) };

  const formatPrice = (usd: number) => {
    const converted = usd * curr.rateToUSD;
    return `${curr.symbol}${converted.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const handleInquirySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setInquirySent(true);

    try {
      await bigrockApi.submitRfq({
        buyer_name: 'Procurement Buyer',
        buyer_email: 'buyer@tradeheaven.net',
        buyer_phone: '',
        buyer_company: 'Procurement Buyer Enterprise',
        buyer_country: 'United States',
        product_name: product.title,
        category: product.category,
        quantity: orderQuantity,
        quantity_unit: effectiveMoqUnit,
        target_price: matchedTier.priceUsd,
        incoterm: selectedIncoterm,
        destination_port: product.portOfDispatch || 'Port of Hamburg',
        payment_terms: 'Direct Bank-to-Bank Settlement (SWIFT MT103 / T/T, DLC, SBLC, CAD)',
        requirements: `Product ID: ${product.id} | Supplier: ${product.supplierName} (${product.supplierCountry}) | Incoterm: ${selectedIncoterm} | Target Unit Rate: $${matchedTier.priceUsd} | Buyer Note: ${customInquiryNote || 'Seeking FOB/CIF commercial quotation and lead times.'}`,
        name: 'Procurement Buyer',
        email: 'buyer@tradeheaven.net',
        phone: '',
        subject: `Direct Product Inquiry: ${orderQuantity} ${effectiveMoqUnit} of ${product.title}`,
        message: `Product ID: ${product.id} | Supplier: ${product.supplierName} (${product.supplierCountry}) | Incoterm: ${selectedIncoterm} | Target Unit Rate: $${matchedTier.priceUsd} | Buyer Note: ${customInquiryNote || 'Seeking FOB/CIF commercial quotation and lead times.'}`
      });
      window.dispatchEvent(new CustomEvent('tradeheaven_rfq_created'));
    } catch {
      // safe fallback
    }

    setTimeout(() => {
      onStartNegotiation(product, orderQuantity, matchedTier.priceUsd, selectedIncoterm);
    }, 1200);
  };

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 md:p-6 bg-slate-950/70 backdrop-blur-xs overflow-hidden"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white border border-slate-200 rounded-2xl sm:rounded-3xl w-full max-w-5xl max-h-[calc(100dvh-1.5rem)] sm:max-h-[calc(100dvh-3rem)] flex flex-col overflow-hidden shadow-2xl relative text-slate-900 animate-in fade-in zoom-in-95 duration-150">
        {/* Modal Action Buttons */}
        <div className="absolute top-4 right-4 z-30 flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              window.dispatchEvent(
                new CustomEvent('tradeheaven_open_share', {
                  detail: {
                    type: 'PRODUCT',
                    id: product.id,
                    title: product.title,
                    subtitle: `${product.supplierName} (${product.supplierCountry}) • MOQ: ${effectiveMoq} ${effectiveMoqUnit}`
                  }
                })
              );
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md transition-all cursor-pointer hover:scale-105"
            title="Share Direct Link to this Product"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Share Product</span>
          </button>

          <button
            onClick={onClose}
            className="p-2 rounded-full bg-slate-900/70 hover:bg-slate-900 text-white/90 hover:text-white transition-colors cursor-pointer shadow-md"
            title="Close Modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div ref={modalScrollRef} className="p-4 sm:p-6 lg:p-8 space-y-6 flex-1 overflow-y-auto">
          {/* Top Section: Media + Pricing & Inquiry Form */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Gallery Left — Executive Company-Isolated Showcase Style */}
            <div className="lg:col-span-5 space-y-3">
              <div className="h-72 sm:h-80 w-full rounded-2xl overflow-hidden bg-slate-950 border-2 border-slate-800 shadow-xl relative group">
                <SafeImage
                  src={product?.images?.[activeImageIdx] || product?.images?.[0] || undefined}
                  alt={product?.title || 'B2B Wholesale Product'}
                  productTitle={product?.title}
                  supplierName={product?.supplierName}
                  category={product?.category}
                  productId={product?.id}
                  imageIndex={activeImageIdx}
                  totalImages={product?.images?.length}
                  className="w-full h-full"
                  imgClassName="object-contain bg-slate-950"
                />
                {/* Top-Left Company Ownership & Isolation Badge */}
                <div className="absolute top-3 left-3 right-3 z-10 flex items-center justify-between gap-2 pointer-events-none">
                  <div className="px-3 py-1 rounded-lg bg-slate-900/90 backdrop-blur-md border border-amber-400/40 text-white shadow-md flex items-center gap-1.5 min-w-0">
                    <ShieldCheck className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span className="text-[11px] font-black tracking-wide truncate text-amber-300">
                      {product?.supplierName || (isSampleProduct ? 'Sample Supplier — Preview only' : 'Direct Manufacturer')}
                    </span>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-950/90 border border-emerald-500/40 text-emerald-300 text-[10px] font-black uppercase tracking-wider shrink-0">
                    {product?.supplierCountry || 'Global Origin'}
                  </span>
                </div>
                {isAdmin && (<button
                  type="button"
                  onClick={() => setIsImageModalOpen(true)}
                  className="absolute bottom-3 right-3 z-20 px-3 py-1.5 rounded-xl bg-blue-600/95 hover:bg-blue-700 text-white text-xs font-bold shadow-lg flex items-center gap-1.5 cursor-pointer backdrop-blur-xs transition-all hover:scale-105"
                  title="Admin: View & Upload/Change All Product Images directly"
                >
                  <ImageIcon className="w-3.5 h-3.5 text-blue-200" />
                  <span>Admin: Upload / Change Product Images</span>
                </button>)}
              </div>
              {isAdmin && isImageModalOpen && (
                <QuickProductImageModal
                  product={product}
                  onClose={() => setIsImageModalOpen(false)}
                />
              )}

              {/* Thumbnails (only shown if multiple distinct company-verified images exist) */}
              {Array.from(new Set(product?.images || [])).length > 1 && (
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {Array.from(new Set(product?.images || [])).map((img, idx) => (
                    <button
                      key={idx}
                      onClick={() => setActiveImageIdx(idx)}
                      className={`w-14 h-14 rounded-xl overflow-hidden border-2 transition-all shrink-0 cursor-pointer ${
                        activeImageIdx === idx ? 'border-amber-500 scale-105 shadow-sm' : 'border-slate-200 opacity-70 hover:opacity-100'
                      }`}
                    >
                      <SafeImage 
                        src={img} 
                        alt={`${product?.title || 'Product'} thumbnail view ${idx + 1}`} 
                        productTitle={product?.title}
                        supplierName={product?.supplierName}
                        category={product?.category} 
                        productId={product?.id}
                        imageIndex={idx}
                        totalImages={product?.images?.length}
                        isThumbnail={true}
                        className="w-full h-full" 
                      />
                    </button>
                  ))}
                </div>
              )}

              {/* Verified Supplier Trust Card */}
              <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-bold text-slate-600">{isSampleProduct ? 'Sample Supplier — Preview only' : 'Supplier'}</div>
                  <span className="text-[10px] px-2 py-0.5 rounded font-black bg-amber-100 text-amber-900 border border-amber-300">
                    {isSampleProduct ? 'SAMPLE — PREVIEW ONLY' : `${product.supplierTier} TIER`}
                  </span>
                </div>

                <a
                  href={getCompanyPath({ id: product.supplierId, companyName: product.supplierName })}
                  onClick={(e) => {
                    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                      e.preventDefault();
                      onOpenStorefront(product.supplierId);
                    }
                  }}
                  className="font-bold text-sm text-slate-900 hover:text-blue-600 cursor-pointer flex items-center gap-1.5 transition-colors"
                >
                  <Building className="w-4 h-4 text-slate-500" />
                  <span>{product.supplierName}</span>
                </a>

                <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-slate-200">
                  <div>
                    <span className="text-slate-500 text-[11px] font-medium">Trust Score:</span>
                    <div className="font-black text-emerald-600 font-mono">{isSampleProduct ? '—' : `${product.supplierTrustScore ?? '—'} / 100`}</div>
                  </div>
                  <div>
                    <span className="text-slate-500 text-[11px] font-medium">Dispatch Port:</span>
                    <div className="font-bold text-slate-800 truncate">{product.portOfDispatch}</div>
                  </div>
                </div>

                <a
                  href={getCompanyPath({ id: product.supplierId, companyName: product.supplierName })}
                  onClick={(e) => {
                    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                      e.preventDefault();
                      onOpenStorefront(product.supplierId);
                    }
                  }}
                  className="w-full py-2.5 rounded-xl bg-white hover:bg-slate-100 text-blue-600 border border-slate-200 text-xs font-bold flex items-center justify-center gap-1 transition-colors shadow-xs cursor-pointer"
                >
                  <span>{isSampleProduct ? 'View Sample Storefront Preview' : 'Visit Storefront'}</span>
                </a>
              </div>
            </div>

            {/* Product Details & Volume Pricing Right */}
            <div className="lg:col-span-7 space-y-5">
              <div>
                <div className="text-xs text-blue-600 font-bold uppercase tracking-wider mb-1">
                  {product.category} • {product.subCategory}
                </div>
                <h1 className="text-lg sm:text-xl font-black text-slate-900 leading-snug">
                  {product.title}
                </h1>
              </div>

              {/* Volume FOB Pricing Matrix Table */}
              <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-2">
                <div className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <span>Tiered Volume Pricing Matrix</span>
                  </div>
                  <span className="text-[10px] text-slate-500 font-mono font-bold">Currency: {curr.code}</span>
                </div>
                {product.priceRangeUsd && product.priceRangeUsd.toLowerCase().includes('platts') ? (
                  <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-300 text-center space-y-1">
                    <div className="text-sm sm:text-base font-black text-emerald-800 font-mono">
                      Pricing as per Platts (There is no set price)
                    </div>
                    <div className="text-xs text-emerald-700 font-semibold">
                      Payment Terms: SBLC Only • Location: Sydney, Australia
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-2 pt-1">
                    {(product?.priceTiers || []).map((tier, idx) => {
                      const isSelected = orderQuantity >= tier.minUnits && (!tier.maxUnits || orderQuantity <= tier.maxUnits);
                      return (
                        <div
                          key={idx}
                          className={`p-2.5 rounded-xl border text-center transition-all ${
                            isSelected
                              ? 'bg-emerald-50 border-emerald-500 shadow-sm ring-2 ring-emerald-500/20'
                              : 'bg-white border-slate-200'
                          }`}
                        >
                          <div className="text-[10px] text-slate-500 font-medium">
                            {tier.minUnits} {tier.maxUnits ? `- ${tier.maxUnits}` : '+'} {effectiveMoqUnit}
                          </div>
                          <div className="text-sm sm:text-base font-black text-emerald-700 font-mono mt-0.5">
                            {formatPrice(tier.priceUsd)}
                          </div>
                          <div className="text-[10px] text-slate-400">per {effectiveMoqUnitSingular}</div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Order Configurator & Instant RFQ Generator */}
              <form onSubmit={handleInquirySubmit} className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Quantity Input */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Order Quantity (Min: {effectiveMoq} {effectiveMoqUnit})
                    </label>
                    <input
                      id="pdp-quantity-input"
                      type="number"
                      min={effectiveMoq}
                      step="1"
                      value={orderQuantity}
                      onChange={e => setOrderQuantity(Math.max(effectiveMoq, parseInt(e.target.value) || effectiveMoq))}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 font-mono font-bold focus:border-blue-500 focus:outline-none shadow-xs"
                    />
                  </div>
                  {/* Incoterm Selector */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Preferred Incoterm</label>
                    <select
                      id="pdp-incoterm-select"
                      value={selectedIncoterm}
                      onChange={e => setSelectedIncoterm(e.target.value as Incoterm)}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 font-semibold focus:border-blue-500 focus:outline-none cursor-pointer shadow-xs"
                    >
                      {(product.supportedIncoterms || ['FOB', 'CIF', 'EXW', 'DDP']).map(term => (
                        <option key={term} value={term}>{term} (Shipping &amp; Port Delivery)</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Subtotal Calculation */}
                <div className="p-3.5 bg-white rounded-xl border border-slate-200 flex items-center justify-between shadow-xs">
                  <div>
                    <div className="text-[10px] text-slate-500 font-medium">Estimated Cargo Value ({orderQuantity} {effectiveMoqUnit})</div>
                    <div className="text-lg font-black text-slate-900 font-mono">
                      {product.priceRangeUsd && product.priceRangeUsd.toLowerCase().includes('platts')
                        ? 'As per Platts (SBLC Only)'
                        : formatPrice((matchedTier?.priceUsd || product.fobPriceUsd || (product.priceTiers && product.priceTiers[0]?.priceUsd) || 350) * orderQuantity)}
                    </div>
                  </div>
                  <div className="text-right text-[11px] text-emerald-700 font-bold">
                    <ShieldCheck className="w-4 h-4 inline mr-1 text-emerald-600" />
                    Trade Protection Certificate Included
                  </div>
                </div>

                {/* Custom Note */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Custom Inquiry / Packaging Specification</label>
                  <textarea
                    id="pdp-inquiry-notes"
                    rows={2}
                    placeholder="Specify destination port, packaging requirements, OEM logo printing, or custom dimensions..."
                    value={customInquiryNote}
                    onChange={e => setCustomInquiryNote(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-xl p-2.5 text-xs text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:outline-none shadow-xs"
                  />
                </div>

                {/* Action Buttons: Negotiation & WhatsApp Direct */}
                <div className="space-y-2">
                  {isSampleProduct ? (
                    <div className="w-full py-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 font-bold text-xs text-center">
                      Sample — Preview only. No quote, inquiry, or WhatsApp action is available for this listing.
                    </div>
                  ) : (
                    <>
                  <button
                    type="submit"
                    disabled={inquirySent}
                    className={`w-full py-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-sm cursor-pointer ${
                      inquirySent
                        ? 'bg-emerald-600 text-white'
                        : 'bg-blue-600 hover:bg-blue-700 text-white'
                    }`}
                  >
                    {inquirySent ? (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Opening Live Negotiation Room...</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-emerald-200" />
                        <span>Submit Confirmation</span>
                      </>
                    )}
                  </button>

                  {/* Submit Confirmation Notice */}
                  <div className="p-3 bg-emerald-50/90 border border-emerald-200 rounded-xl flex items-center justify-between text-xs text-emerald-900 shadow-2xs">
                    <div className="flex items-center gap-2 font-bold">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>Submit Confirmation: Sourcing inquiry will be logged &amp; live trade negotiation room initialized.</span>
                    </div>
                    <span className="text-[10px] font-mono font-bold text-emerald-800 bg-emerald-100/90 border border-emerald-300 px-2 py-0.5 rounded shrink-0">
                      Confirmed
                    </span>
                  </div>
                    </>
                  )}
                </div>
              </form>
            </div>
          </div>

          {/* Technical Specifications Table & Packaging */}
          <div className="space-y-3.5 pt-5 border-t border-slate-200">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <FileText className="w-4 h-4 text-blue-600" />
              Technical Parameter Specifications
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {Array.isArray(product?.specifications)
                ? product.specifications.map((spec, idx) => (
                    <div key={idx} className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex justify-between text-xs">
                      <span className="text-slate-500 font-medium">{spec.name}</span>
                      <span className="text-slate-900 font-bold text-right">{spec.value}</span>
                    </div>
                  ))
                : product?.specifications && typeof product.specifications === 'object'
                ? Object.entries(product.specifications).map(([key, val], idx) => (
                    <div key={idx} className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex justify-between text-xs">
                      <span className="text-slate-500 font-medium">{key}</span>
                      <span className="text-slate-900 font-bold text-right">{String(val)}</span>
                    </div>
                  ))
                : null}
            </div>

            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-1.5">
              <div className="font-bold text-slate-800 flex items-center gap-2">
                <Box className="w-4 h-4 text-amber-600" /> Packaging &amp; Sea-Freight Logistics
              </div>
              <p className="text-slate-600 leading-relaxed text-[11px] font-medium">{product.packagingDetails}</p>
              <div className="text-slate-600 text-[11px] font-medium">
                Monthly Supply Capability: <strong className="text-slate-900">{product.supplyAbilityPerMonth}</strong>
              </div>
            </div>
            <SeoCrossLinksSection
              context="product"
              slug={(product as any).slug || product.id}
              category={product.category}
              country={product.supplierCountry}
              className="rounded-xl border"
            />
          </div>
        </div>
      </div>

      {!isSampleProduct && (
      <SupplierDirectDeskWidget
        mode="standing"
        company={{
          id: product.supplierId,
          slug: generateCompanySlug(product.supplierName || product.supplierId),
          companyName: product.supplierName,
          country: product.supplierCountry,
          primaryCategory: product.category,
          contactEmail: product.supplierEmail,
        }}
        supplierProducts={[product]}
        preselectedProduct={product}
        onNavigateCompanyPage={(cid) => onOpenStorefront(cid)}
      />
      )}
    </div>
  );
};
