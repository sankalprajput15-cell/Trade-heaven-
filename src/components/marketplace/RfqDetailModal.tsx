import React, { useState, useEffect } from 'react';
import { RfqRequirement, SupplierQuote, Currency, Incoterm, AuthUser } from '../../types';
import { CURRENCY_RATES } from '../../data/mockData';
import { api } from '../../services/apiService';
import { OFFICIAL_WHATSAPP_DATA } from '../common/TradeHeavenSocialBar';
import { PremiumContactGate } from '../common/PremiumContactGate';
import { TradeHeavenDataLoader } from '../common/TradeHeavenDataLoader';
import { getFreshRfqDate } from '../../utils/rfqDateUtils';
import { SafeImage } from '../common/SafeImage';
import { 
  X, 
  FileText, 
  Building2, 
  Globe2, 
  ShieldCheck, 
  Award, 
  Truck, 
  CheckCircle2, 
  ArrowRight, 
  Calendar, 
  DollarSign, 
  Send, 
  PlusCircle, 
  ExternalLink, 
  MessageCircle, 
  Lock, 
  Crown,
  Layers,
  Clock,
  Anchor,
  Box,
  Check,
  Zap,
  UserPlus,
  UserCheck,
  Share2,
  Pencil
} from 'lucide-react';
import {
  isStrictAdminSessionActive,
  openAdminImageInspector
} from '../../utils/adminImageInspectorEvent';
import {
  claimDailyFreeLead,
  fetchSupplierDailyMessageQuota,
  FreeLeadState,
  getFreeLeadStatus,
  getLocalFreeMemberMessageQuota,
  isFreeTierSupplierUser,
  isPaidEntity,
  isPaidMemberUser,
  isRfqClaimedFree,
  recordServerDailyMessageSend,
  SupplierDailyMessageQuota
} from '../../services/freeLeadService';
import { PitchBuyerModal } from './PitchBuyerModal';
import { resolveVerifiedDirectContact } from '../../utils/realContactValidator';
import { isSampleOrGeneratedRfq, isRealProvenanceRfq } from '../../utils/verificationBadgeUtils';
import { HelpDeskContactFallback } from '../common/HelpDeskContactFallback';
import { BuyLeadDirectChatModal } from '../chat/BuyLeadDirectChatModal';
import { openAdminBuyerDeskForLead } from '../../services/multiIdentityChatService';

interface Props {
  rfq: RfqRequirement;
  selectedCurrency: Currency;
  onClose: () => void;
  currentUser?: AuthUser | null;
  onOpenUpgradeModal?: () => void;
  onOpenBuyerProfile?: (buyerId: string) => void;
  onOpenNegotiation?: () => void;
  onAcceptQuote?: (quote: SupplierQuote) => void;
  onOpenRegisterFree?: () => void;
}

export const RfqDetailModal: React.FC<Props> = ({
  rfq,
  selectedCurrency,
  onClose,
  currentUser = null,
  onOpenUpgradeModal,
  onOpenBuyerProfile,
  onOpenNegotiation,
  onAcceptQuote,
  onOpenRegisterFree
}) => {
  const [activeTab, setActiveTab] = useState<'DETAILS' | 'QUOTES' | 'SUBMIT_QUOTE'>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const t = (params.get('rfqTab') || '').toUpperCase();
      if (t === 'DETAILS' || t === 'QUOTES' || t === 'SUBMIT_QUOTE') {
        return t as 'DETAILS' | 'QUOTES' | 'SUBMIT_QUOTE';
      }
    }
    return 'DETAILS';
  });
  const [quotes, setQuotes] = useState<SupplierQuote[]>([]);
  const [isLoadingQuotes, setIsLoadingQuotes] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [quoteQuotaError, setQuoteQuotaError] = useState<string | null>(null);
  const [showPitchModal, setShowPitchModal] = useState(false);
  const [isDirectChatOpen, setIsDirectChatOpen] = useState(false);
  const [freeLeadStatus, setFreeLeadStatus] = useState<FreeLeadState>(getFreeLeadStatus());
  const [dailyQuota, setDailyQuota] = useState<SupplierDailyMessageQuota>(() =>
    getLocalFreeMemberMessageQuota(currentUser)
  );
  const isSampleRfq = isSampleOrGeneratedRfq(rfq as any) || !isRealProvenanceRfq(rfq as any);
  const isPaidLead = !isSampleRfq && isPaidEntity(rfq);
  const isAdminUser = Boolean(
    currentUser && (String(currentUser.role || '').toUpperCase() === 'ADMIN' || currentUser.isVerifiedAdmin === true)
  );
  const isCallerPaid = isPaidMemberUser(currentUser);
  const isFreeMember = isFreeTierSupplierUser(currentUser);
  const isDailyMessageRestricted = Boolean(isFreeMember && dailyQuota?.isRestricted);
  const isClaimed = Boolean(currentUser) && isRfqClaimedFree(rfq.id);

  const handleOpenAsAdminBuyer = async () => {
    const vc = resolveVerifiedDirectContact({
      id: rfq.id,
      email: rfq.buyerEmail,
      phone: rfq.buyerPhone,
      whatsapp: (rfq as any).buyerWhatsapp,
      country: rfq.buyerCountry
    });
    await openAdminBuyerDeskForLead({
      leadId: rfq.id,
      buyerName: rfq.buyerName || rfq.buyerCompany || 'Procurement Desk',
      companyName: rfq.buyerCompany || rfq.buyerName || 'Verified Importer',
      country: rfq.buyerCountry || 'Global',
      productInterest: rfq.productName,
      quantityLabel: rfq.targetQuantity ? `${rfq.targetQuantity.toLocaleString()} ${rfq.quantityUnit || 'Units'}` : undefined,
      targetPort: rfq.destinationPort,
      category: rfq.category,
      email: vc.hasVerifiedEmail ? vc.email : undefined,
      phone: vc.hasVerifiedPhone ? vc.phone : undefined,
      address: rfq.buyerAddress || undefined
    });
    onClose();
  };

  // Sync activeTab to URL rfqTab parameter
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (activeTab && activeTab !== 'DETAILS') {
        url.searchParams.set('rfqTab', activeTab);
      } else {
        url.searchParams.delete('rfqTab');
      }
      if (url.toString() !== window.location.href) {
        window.history.replaceState({}, '', url.toString());
      }
    }
  }, [activeTab]);

  // Clean up rfqTab param when modal closes
  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined') {
        const url = new URL(window.location.href);
        if (url.searchParams.has('rfqTab')) {
          url.searchParams.delete('rfqTab');
          window.history.replaceState({}, '', url.toString());
        }
      }
    };
  }, []);

  useEffect(() => {
    const handleFreeLeadUpdated = () => {
      setFreeLeadStatus(getFreeLeadStatus());
    };
    window.addEventListener('tradeheaven_free_lead_updated', handleFreeLeadUpdated);
    return () => {
      window.removeEventListener('tradeheaven_free_lead_updated', handleFreeLeadUpdated);
    };
  }, []);

  useEffect(() => {
    if (!isFreeMember) return;
    let active = true;
    const syncQuota = () => {
      void fetchSupplierDailyMessageQuota({
        supplierId: currentUser?.id,
        supplierEmail: currentUser?.email,
        authToken: currentUser?.token,
        user: currentUser
      }).then(q => {
        if (active) setDailyQuota(q);
      });
    };
    syncQuota();
    window.addEventListener('tradeheaven_free_message_quota_updated', syncQuota);
    return () => {
      active = false;
      window.removeEventListener('tradeheaven_free_message_quota_updated', syncQuota);
    };
  }, [isFreeMember, currentUser]);

  // Quote form state
  const [quoteForm, setQuoteForm] = useState({
    supplierName: currentUser?.companyName || 'Verified Global Exporter',
    supplierTier: (currentUser?.isPremium ? 'GOLD' : 'SILVER') as 'GOLD' | 'SILVER' | 'VIP',
    supplierCountry: currentUser?.country || 'United States',
    unitPriceUsd: rfq?.targetPriceUsd ? rfq.targetPriceUsd * 0.95 : 100,
    offeredIncoterm: (rfq?.preferredIncoterm || 'FOB') as Incoterm,
    dispatchPort: rfq?.destinationPort ? `Export Port to ${rfq.destinationPort}` : 'Shenzhen Yantian / Ningbo',
    productionLeadTimeDays: 14,
    estimatedTransitDays: 20,
    shippingMethod: 'Ocean Freight (FCL Container)',
    paymentTerms: '30% T/T Deposit, 70% against B/L copy',
    sampleOffered: true,
    technicalNotes: 'Direct factory quote strictly following buyer specifications. ISO9001 and SGS inspection included.'
  });

  const curr = (CURRENCY_RATES || []).find(c => c && c.code === selectedCurrency) || CURRENCY_RATES?.[0] || { code: 'USD', symbol: '$', rateToUSD: 1 };

  const formatPrice = (usd: number) => {
    const converted = usd * curr.rateToUSD;
    return `${curr.symbol}${converted.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const loadQuotes = async () => {
    setIsLoadingQuotes(true);
    try {
      const data = await api.getQuotesForRfq(rfq.id);
      setQuotes(data || []);
    } catch (err) {
      console.error('Failed to load quotes for rfq:', err);
    } finally {
      setIsLoadingQuotes(false);
    }
  };

  useEffect(() => {
    if (rfq?.id) {
      loadQuotes();
    }
  }, [rfq?.id]);

  const safeTargetQty = Math.max(1, Number(rfq.targetQuantity || 20));
  const safeTargetPrice = Number(rfq.targetPriceUsd || 0) > 0 ? Number(rfq.targetPriceUsd) : 120;
  const totalCargoBudget = safeTargetPrice * safeTargetQty;
  const quoteTotalValue = (quoteForm.unitPriceUsd || safeTargetPrice) * safeTargetQty;

  const handleQuoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setQuoteQuotaError(null);
    if (isDailyMessageRestricted) {
      setQuoteQuotaError('Daily limit reached: Free tier members can only send 1 message/quote to buyers per day.');
      return;
    }

    setIsSubmitting(true);

    try {
      if (isFreeMember) {
        const quotaRes = await recordServerDailyMessageSend({
          supplierId: currentUser?.id,
          supplierEmail: currentUser?.email,
          targetId: rfq.id,
          targetType: 'quote',
          authToken: currentUser?.token,
          user: currentUser
        });
        setDailyQuota(quotaRes.quota);
        if (!quotaRes.allowed) {
          setQuoteQuotaError(
            quotaRes.message || 'Daily limit reached: Free tier members can only send 1 message/quote to buyers per day.'
          );
          return;
        }
      }

      const res = await api.submitSupplierQuote({
        rfqId: rfq.id,
        supplierId: currentUser?.id || 'comp-verified-supplier',
        supplierName: quoteForm.supplierName,
        supplierTier: quoteForm.supplierTier,
        supplierCountry: quoteForm.supplierCountry,
        unitPriceUsd: Number(quoteForm.unitPriceUsd),
        totalAmountUsd: Number(quoteTotalValue),
        offeredIncoterm: quoteForm.offeredIncoterm,
        incoterm: quoteForm.offeredIncoterm,
        portOfLoading: quoteForm.dispatchPort,
        dispatchPort: quoteForm.dispatchPort,
        leadTimeDays: Number(quoteForm.productionLeadTimeDays),
        productionLeadTimeDays: Number(quoteForm.productionLeadTimeDays),
        estimatedTransitDays: Number(quoteForm.estimatedTransitDays),
        shippingMethod: quoteForm.shippingMethod,
        paymentTerms: quoteForm.paymentTerms,
        sampleOffered: quoteForm.sampleOffered,
        notes: quoteForm.technicalNotes,
        technicalNotes: quoteForm.technicalNotes
      });

      if (res.success) {
        setSubmitSuccess(true);
        await loadQuotes();
        setTimeout(() => {
          setSubmitSuccess(false);
          setActiveTab('QUOTES');
        }, 1500);
      }
    } catch (err) {
      console.error('Failed to submit quote:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 md:p-6 animate-in fade-in duration-200">
      <div 
        id="rfq-detail-modal-container"
        className="bg-white rounded-3xl max-w-4xl w-full max-h-[92vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden relative"
      >
        {/* Modal Header */}
        <div className="bg-slate-900 text-white p-5 sm:p-6 flex items-start justify-between gap-4 shrink-0">
          <div className="flex items-start gap-4 min-w-0">
            <div className="space-y-1.5 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-blue-500/20 text-blue-300 border border-blue-400/30">
                  {rfq.id}
                </span>
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
                  {rfq.category}
                </span>
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Active Sourcing Tender
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-white line-clamp-1">
                {rfq.productName}
              </h2>
              <p className="text-xs text-slate-300 flex items-center gap-2 font-medium">
                <span>Target Buyer: <strong>{rfq.buyerCompany}</strong> ({rfq.buyerCountry})</span>
                <span>•</span>
                <span>Posted: {getFreshRfqDate(rfq)}</span>
              </p>
              {isSampleRfq && (
                <p className="mt-2 inline-flex px-2 py-1 rounded-md bg-amber-50 border border-amber-300 text-amber-900 text-[11px] font-bold">
                  Sample — Preview only · Not a real buyer
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                window.dispatchEvent(
                  new CustomEvent('tradeheaven_open_share', {
                    detail: {
                      type: 'RFQ',
                      id: rfq.id,
                      rfqTab: activeTab,
                      title: rfq.productName,
                      subtitle: `Buyer: ${rfq.buyerCompany} (${rfq.buyerCountry}) • Target: $${rfq.targetPriceUsd}/unit`
                    }
                  })
                );
              }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md transition-all cursor-pointer"
              title="Share Direct Link to this RFQ Tender"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Share RFQ</span>
            </button>

            {isAdminUser && isStrictAdminSessionActive() && (
              <button
                type="button"
                data-admin-edit-photo="true"
                onClick={() => {
                  openAdminImageInspector({
                    id: rfq.id,
                    title: rfq.productName || rfq.title || rfq.id,
                    category: rfq.category,
                    currentUrl: String((rfq as any).image || (rfq as any).images?.[0] || (rfq as any).image_url || ''),
                    type: 'RFQ',
                    siteLocationLabel: 'RFQ Detail Modal'
                  });
                }}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs shadow-md transition-all cursor-pointer"
                title="Admin: Edit or auto-fix this RFQ photo live"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Edit Photo</span>
              </button>
            )}

            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700 transition-colors cursor-pointer"
              aria-label="Close modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex border-b border-slate-200 bg-slate-50 px-6 gap-2 shrink-0 overflow-x-auto">
          <button
            onClick={() => setActiveTab('DETAILS')}
            className={`py-3 px-4 text-xs font-bold border-b-2 transition-all whitespace-nowrap cursor-pointer flex items-center gap-2 ${
              activeTab === 'DETAILS'
                ? 'border-blue-600 text-blue-600 bg-white shadow-xs'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>Tender Specifications</span>
          </button>

          <button
            onClick={() => setActiveTab('QUOTES')}
            className={`py-3 px-4 text-xs font-bold border-b-2 transition-all whitespace-nowrap cursor-pointer flex items-center gap-2 ${
              activeTab === 'QUOTES'
                ? 'border-blue-600 text-blue-600 bg-white shadow-xs'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>Received Factory Quotes ({quotes.length})</span>
          </button>

          {!isSampleRfq && (
          <button
            onClick={() => setActiveTab('SUBMIT_QUOTE')}
            className={`py-3 px-4 text-xs font-bold border-b-2 transition-all whitespace-nowrap cursor-pointer flex items-center gap-2 ${
              activeTab === 'SUBMIT_QUOTE'
                ? 'border-emerald-600 text-emerald-700 bg-white shadow-xs'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <PlusCircle className="w-4 h-4 text-emerald-600" />
            <span className="text-emerald-700">Submit Factory Quotation</span>
          </button>
          )}
        </div>

        {/* Modal Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {activeTab === 'DETAILS' && (
            <div className="space-y-6">
              {/* Financial & Shipping Highlights Card */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200">
                  <span className="text-[10px] uppercase font-bold tracking-wider text-slate-500">Target Volume</span>
                  <div className="text-base font-mono font-black text-slate-900 mt-1">
                    {rfq.targetQuantity.toLocaleString()} {rfq.quantityUnit}
                  </div>
                </div>

                <div className="p-4 bg-blue-50/70 rounded-2xl border border-blue-200">
                  <span className="text-[10px] uppercase font-bold tracking-wider text-blue-700">Target Unit Price</span>
                  <div className="text-base font-mono font-black text-blue-900 mt-1">
                    {formatPrice(rfq.targetPriceUsd)} <span className="text-xs font-normal text-blue-700">/ {rfq.quantityUnit}</span>
                  </div>
                </div>

                <div className="p-4 bg-emerald-50/70 rounded-2xl border border-emerald-200">
                  <span className="text-[10px] uppercase font-bold tracking-wider text-emerald-700">Est. Total Cargo Value</span>
                  <div className="text-base font-mono font-black text-emerald-900 mt-1">
                    {formatPrice(totalCargoBudget)}
                  </div>
                </div>

                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200">
                  <span className="text-[10px] uppercase font-bold tracking-wider text-slate-500">Shipping Incoterm</span>
                  <div className="text-base font-mono font-black text-slate-900 mt-1">
                    {rfq.preferredIncoterm}
                  </div>
                </div>
              </div>

              {/* Specifications Card */}
              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-2">
                  <FileText className="w-4 h-4 text-blue-600" />
                  <span>Procurement Specifications &amp; Requirements</span>
                </h3>
                <p className="text-xs sm:text-sm text-slate-700 leading-relaxed font-medium">
                  {rfq.detailedRequirements || rfq.detailedDescription || 'Buyer is seeking verified manufacturers capable of producing high-volume cargo meeting international ISO and CE standards.'}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-slate-100 text-xs">
                  <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                    <span className="text-slate-500">Destination Port:</span>
                    <strong className="text-slate-900 font-bold">{rfq.destinationPort || 'Major International Container Port'}</strong>
                  </div>
                  <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                    <span className="text-slate-500">Target Delivery Date:</span>
                    <strong className="text-emerald-700 font-mono font-bold">{rfq.targetDeliveryDate || '30 - 45 Days'}</strong>
                  </div>
                  <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                    <span className="text-slate-500">Payment Term Preference:</span>
                    <strong className="text-slate-900 font-semibold">{rfq.paymentTerms || '30% T/T Deposit, 70% against B/L or trade protection'}</strong>
                  </div>
                  <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                    <span className="text-slate-500">Tender Status:</span>
                    <strong className="text-emerald-700 font-mono font-bold flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                      <span>Active • Verified Fresh</span>
                    </strong>
                  </div>
                </div>
              </div>

              {/* Buyer Enterprise Identity Card */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-slate-700" />
                    <span className="text-xs font-bold text-slate-900 uppercase tracking-wider">Buyer Enterprise Dossier</span>
                  </div>

                  {onOpenBuyerProfile && (
                    <button
                      onClick={() => {
                        onClose();
                        onOpenBuyerProfile(rfq.buyerId || 'buyer-001');
                      }}
                      className="text-xs font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1 cursor-pointer"
                    >
                      <span>View Buyer Full Profile &amp; Warehouses</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <div>
                    <div className="font-bold text-sm text-slate-900">{rfq.buyerCompany}</div>
                    <div className="text-xs text-slate-500 mt-0.5">{rfq.buyerCountry} • Verified Corporate Importer</div>
                    <div className="inline-flex items-center gap-1.5 mt-2 px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 text-[11px] font-bold border border-emerald-300">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>D&amp;B Verified Enterprise Buyer</span>
                    </div>
                  </div>

                  {/* Gated Contacts / Unmasked Free Lead Contacts */}
                  <div>
                    {!currentUser ? (
                      <div className="p-4 rounded-2xl bg-slate-900 border border-slate-700 text-white space-y-3 shadow-md text-xs">
                        <div className="flex items-center justify-between text-[10px] font-black text-amber-400 pb-1.5 border-b border-slate-800">
                          <span className="flex items-center gap-1.5">
                            <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
                            <span>Direct Buyer Contact Desk</span>
                          </span>
                          <span className="font-mono text-[9px] bg-amber-400/20 text-amber-300 px-2 py-0.5 rounded font-black border border-amber-400/30">
                            Free Account
                          </span>
                        </div>
                        <p className="text-xs text-slate-300 font-medium leading-relaxed">
                          Sign in or create a free business account to connect directly with this buyer and send your quotation.
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenRegisterFree?.();
                          }}
                          className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 shadow-sm cursor-pointer active:scale-95 transition-all"
                        >
                          <UserPlus className="w-3.5 h-3.5 text-slate-950" />
                          <span>Register / Log In Free to Connect</span>
                        </button>
                      </div>
                    ) : isPaidLead && !isCallerPaid ? (
                      <div className="p-4 rounded-2xl bg-gradient-to-br from-slate-900 to-slate-950 border border-slate-700 space-y-3 shadow-md text-xs">
                        <div className="flex items-center justify-between text-[10px] font-black text-amber-400 pb-1.5 border-b border-slate-800">
                          <span className="flex items-center gap-1.5">
                            <Crown className="w-3.5 h-3.5 text-amber-400" />
                            <span>Verified Priority Buyer Desk</span>
                          </span>
                          <span className="font-mono text-[9px] bg-amber-400/20 text-amber-300 px-2 py-0.5 rounded font-black border border-amber-400/30">
                            Priority Access
                          </span>
                        </div>
                        <p className="text-xs text-slate-300 leading-relaxed font-medium">
                          Connect directly with this verified enterprise buyer via Trade Heaven priority membership channels.
                        </p>
                        <button
                          type="button"
                          onClick={() => onOpenUpgradeModal?.()}
                          className="w-full py-2.5 px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 shadow-sm cursor-pointer active:scale-95 transition-all"
                        >
                          <Crown className="w-3.5 h-3.5 fill-slate-950" />
                          <span>Connect with Priority Buyer</span>
                        </button>
                      </div>
                    ) : isClaimed ? (() => {
                      const verifiedContact = resolveVerifiedDirectContact({
                        id: rfq.id,
                        email: rfq.buyerEmail,
                        phone: rfq.buyerPhone,
                        country: rfq.buyerCountry,
                        source: (rfq as any).source,
                        syncTag: (rfq as any).syncTag,
                        sync_tag: (rfq as any).sync_tag
                      });
                      return (
                        <div className="space-y-2 text-xs text-slate-800 bg-amber-50/90 p-3.5 rounded-xl border border-amber-300 shadow-2xs">
                          <div className="flex items-center justify-between text-[10px] font-black text-amber-950 pb-1 border-b border-amber-200">
                            <span className="flex items-center gap-1">
                              <Zap className="w-3 h-3 text-amber-700 fill-amber-700" />
                              <span>Unlocked with 1 Daily Free Buy Order Credit</span>
                            </span>
                            <span className="font-mono text-[9px] bg-amber-200 text-amber-900 px-1.5 py-0.5 rounded font-bold">
                              {verifiedContact.isFullyVerified ? 'Verified' : 'Help Desk Assisted'}
                            </span>
                          </div>
                          <div><strong>Contact Officer:</strong> {rfq.buyerName || 'Verified Buyer Representative'}</div>
                          <div className="flex items-center flex-wrap gap-1">
                            <strong>Email:</strong>{' '}
                            {verifiedContact.hasVerifiedEmail ? (
                              <a href={`mailto:${verifiedContact.email}`} className="text-blue-600 hover:underline font-mono font-bold">
                                {verifiedContact.email}
                              </a>
                            ) : (
                              <span className="text-amber-900 font-semibold">Not verified or not provided — Connect with Help Desk below</span>
                            )}
                          </div>
                          <div>
                            <strong>Phone:</strong>{' '}
                            {verifiedContact.hasVerifiedPhone ? (
                              <span className="font-mono font-bold">{verifiedContact.phone}</span>
                            ) : (
                              <span className="text-amber-900 font-semibold">Not verified or not provided — Connect with Help Desk below</span>
                            )}
                          </div>
                          {verifiedContact.needsHelpDesk && (
                            <div className="space-y-2 pt-1">
                              <button
                                type="button"
                                onClick={() => setIsDirectChatOpen(true)}
                                className="w-full py-2 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                                <span>Chat Directly with Buyer &amp; Share Docs</span>
                              </button>
                              <HelpDeskContactFallback
                                variant="compact"
                                entityType="rfq"
                                listingTitle={rfq.productName}
                                listingId={rfq.id}
                                partialContactAvailable={verifiedContact.hasAnyVerifiedContact}
                              />
                            </div>
                          )}
                        </div>
                      );
                    })() : (
                      <>
                        {freeLeadStatus.canClaim && (
                          <div className="mb-3 p-3.5 rounded-2xl bg-amber-50 border border-amber-300 text-slate-800 space-y-2 shadow-2xs">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-1.5 text-xs font-black text-amber-950">
                                <Zap className="w-3.5 h-3.5 text-amber-700 fill-amber-700" />
                                <span>1 Free Buy Order Available</span>
                              </div>
                              <span className="text-[10px] font-bold bg-amber-200 text-amber-950 px-2 py-0.5 rounded-full">
                                Daily Credit
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-600 font-medium leading-relaxed">
                              Logged in members can claim this community buy order and unmask direct buyer contact channels at zero cost.
                            </p>
                            <button
                              type="button"
                              onClick={() => {
                                const updated = claimDailyFreeLead(rfq.id, rfq, currentUser);
                                setFreeLeadStatus(updated);
                              }}
                              className="w-full py-2 px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black flex items-center justify-center gap-1.5 shadow-xs cursor-pointer active:scale-95 animate-scale-pulse"
                            >
                              <Zap className="w-3.5 h-3.5 text-slate-950 fill-slate-950" />
                              <span>Claim Free Buy Order &amp; Unmask</span>
                            </button>
                          </div>
                        )}
                        <PremiumContactGate
                          currentUser={currentUser}
                          onOpenUpgradeModal={onOpenUpgradeModal || (() => {})}
                          isMasked={!isCallerPaid && !isClaimed}
                          paidMembersOnly={!isClaimed}
                          entityType="buyer"
                          resourceTitle={isPaidLead ? "Buyer Contact Details" : "Buyer Direct Procurement Desk"}
                        >
                          {(() => {
                            const verifiedContact = resolveVerifiedDirectContact({
                              id: rfq.id,
                              email: rfq.buyerEmail,
                              phone: rfq.buyerPhone,
                              country: rfq.buyerCountry,
                              source: (rfq as any).source,
                              syncTag: (rfq as any).syncTag,
                              sync_tag: (rfq as any).sync_tag
                            });
                            return (
                              <div className="space-y-2 text-xs text-slate-700 bg-white p-3 rounded-xl border border-slate-200">
                                <div><strong>Contact Officer:</strong> {rfq.buyerName || 'Contact Representative'}</div>
                                <div className="flex items-center flex-wrap gap-1">
                                  <strong>Email:</strong>{' '}
                                  {verifiedContact.hasVerifiedEmail ? (
                                    <a href={`mailto:${verifiedContact.email}`} className="text-blue-600 hover:underline font-mono font-semibold">
                                      {verifiedContact.email}
                                    </a>
                                  ) : (
                                    <span className="text-amber-800 font-semibold">Not verified or not provided</span>
                                  )}
                                </div>
                                <div>
                                  <strong>Phone:</strong>{' '}
                                  {verifiedContact.hasVerifiedPhone ? (
                                    <span className="font-mono font-semibold">{verifiedContact.phone}</span>
                                  ) : (
                                    <span className="text-amber-800 font-semibold">Not verified or not provided</span>
                                  )}
                                </div>
                                {verifiedContact.needsHelpDesk && (
                                  <div className="space-y-2 pt-1">
                                    <button
                                      type="button"
                                      onClick={() => setIsDirectChatOpen(true)}
                                      className="w-full py-2 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
                                    >
                                      <MessageCircle className="w-3.5 h-3.5" />
                                      <span>Chat Directly with Buyer &amp; Share Docs</span>
                                    </button>
                                    {isAdminUser && (
                                      <button
                                        type="button"
                                        onClick={() => void handleOpenAsAdminBuyer()}
                                        className="w-full py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
                                      >
                                        <UserCheck className="w-3.5 h-3.5" />
                                        <span>Act as Buyer &amp; Reply to Supplier Inquiries</span>
                                      </button>
                                    )}
                                    <HelpDeskContactFallback
                                      variant="compact"
                                      entityType="rfq"
                                      listingTitle={rfq.productName}
                                      listingId={rfq.id}
                                      partialContactAvailable={verifiedContact.hasAnyVerifiedContact}
                                    />
                                  </div>
                                )}
                                {!verifiedContact.needsHelpDesk && isAdminUser && (
                                  <button
                                    type="button"
                                    onClick={() => void handleOpenAsAdminBuyer()}
                                    className="w-full mt-1 py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
                                  >
                                    <UserCheck className="w-3.5 h-3.5" />
                                    <span>Act as Buyer &amp; Reply to Supplier Inquiries</span>
                                  </button>
                                )}
                              </div>
                            );
                          })()}
                        </PremiumContactGate>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'QUOTES' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Layers className="w-4 h-4 text-blue-600" />
                  <span>Submitted Factory Quotes ({quotes.length})</span>
                </h3>

                <button
                  onClick={() => setActiveTab('SUBMIT_QUOTE')}
                  className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>Submit Your Factory Bid</span>
                </button>
              </div>

              {isLoadingQuotes ? (
                <TradeHeavenDataLoader />
              ) : quotes.length === 0 ? (
                <div className="bg-slate-50 border border-dashed border-slate-300 rounded-2xl p-8 text-center space-y-3">
                  <div className="w-12 h-12 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
                    <FileText className="w-6 h-6" />
                  </div>
                  <h4 className="font-bold text-sm text-slate-800">No factory quotes submitted yet</h4>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    Be the first verified factory to submit a formal price bid for this tender requirement.
                  </p>
                  <button
                    onClick={() => setActiveTab('SUBMIT_QUOTE')}
                    className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs inline-flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <PlusCircle className="w-4 h-4" />
                    <span>Submit Competitive Factory Quote</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {quotes.map(quote => (
                    <div
                      key={quote.id}
                      className="bg-white border border-slate-200 rounded-2xl p-5 hover:border-blue-400 hover:shadow-md transition-all space-y-4 shadow-sm flex flex-col justify-between"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2 pb-2 border-b border-slate-100">
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300">
                                {quote.supplierTier}
                              </span>
                              <span className="text-[10px] text-slate-500 font-mono">{quote.supplierCountry}</span>
                            </div>
                            <div className="font-bold text-sm text-slate-900 mt-1 truncate">
                              {quote.supplierName}
                            </div>
                          </div>

                          <div className="text-right">
                            <div className="text-[10px] text-slate-500">Trust Score</div>
                            <div className="font-black text-emerald-600 text-sm font-mono">
                              {quote.supplierTrustScore || 95} / 100
                            </div>
                          </div>
                        </div>

                        {/* Price Card */}
                        <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                          <div className="flex justify-between items-baseline">
                            <span className="text-xs text-slate-500">Unit Price:</span>
                            <span className="text-base font-mono font-black text-emerald-700">
                              {formatPrice(quote.unitPriceUsd)} <span className="text-xs font-normal text-slate-500">({quote.incoterm || quote.offeredIncoterm})</span>
                            </span>
                          </div>
                          <div className="flex justify-between text-xs pt-1 border-t border-slate-200">
                            <span className="text-slate-500">Total Cargo Value:</span>
                            <span className="font-mono font-bold text-slate-900">
                              {formatPrice(quote.totalAmountUsd || quote.unitPriceUsd * rfq.targetQuantity)}
                            </span>
                          </div>
                        </div>

                        <div className="space-y-1 text-xs text-slate-600">
                          <div className="flex justify-between">
                            <span>Port of Loading:</span>
                            <strong className="text-slate-900">{quote.dispatchPort || quote.portOfLoading}</strong>
                          </div>
                          <div className="flex justify-between">
                            <span>Production Lead Time:</span>
                            <strong className="text-slate-900">{quote.productionLeadTimeDays || quote.leadTimeDays} Days</strong>
                          </div>
                          <div className="flex justify-between">
                            <span>Payment Terms:</span>
                            <strong className="text-slate-900 truncate max-w-[160px]">{quote.paymentTerms}</strong>
                          </div>
                        </div>

                        <div className="p-2 bg-blue-50/60 rounded-lg text-[11px] text-slate-600 italic">
                          "{quote.notes || quote.technicalNotes}"
                        </div>
                      </div>

                      <div className="pt-2">
                        {onAcceptQuote && (
                          <button
                            onClick={() => {
                              onClose();
                              onAcceptQuote(quote);
                            }}
                            className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors shadow-sm cursor-pointer"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            <span>Accept Bid &amp; Open Negotiation</span>
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'SUBMIT_QUOTE' && (
            <form onSubmit={handleQuoteSubmit} className="space-y-4">
              {isFreeMember && (
                <div
                  className={`rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs border ${
                    isDailyMessageRestricted
                      ? 'bg-rose-50 border-rose-200 text-rose-950'
                      : 'bg-amber-50 border-amber-200 text-amber-950'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <ShieldCheck className={`w-4 h-4 shrink-0 mt-0.5 ${isDailyMessageRestricted ? 'text-rose-600' : 'text-amber-700'}`} />
                    <div>
                      <strong>
                        {isDailyMessageRestricted
                          ? `Daily Buyer Message Quota (${dailyQuota.sentToday}/${dailyQuota.dailyLimit || 1} used today):`
                          : `Daily Quote Allowance (${dailyQuota.remainingToday ?? 1}/${dailyQuota.dailyLimit || 1} remaining today):`}
                      </strong>{' '}
                      {isDailyMessageRestricted
                        ? `Your daily free quote allowance resets${
                            dailyQuota.resetInFormatted ? ` in ${dailyQuota.resetInFormatted}` : ' soon'
                          }. Upgrade for unlimited buyer quotes.`
                        : 'Submit your best FOB/CIF factory quotation directly to this buyer.'}
                    </div>
                  </div>
                  {onOpenUpgradeModal && (
                    <button
                      type="button"
                      onClick={onOpenUpgradeModal}
                      className={`px-3.5 py-2 rounded-xl font-black text-[11px] shrink-0 cursor-pointer ${
                        isDailyMessageRestricted
                          ? 'bg-rose-600 hover:bg-rose-700 text-white'
                          : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                      }`}
                    >
                      Upgrade Plan
                    </button>
                  )}
                </div>
              )}

              {quoteQuotaError && (
                <div className="bg-rose-600 text-white p-4 rounded-2xl text-xs font-bold flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>{quoteQuotaError}</span>
                </div>
              )}

              <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-4 flex items-center gap-3 text-xs text-emerald-950">
                <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
                <div>
                  <strong>Official Tender Bid Submission:</strong> Your factory quotation will be evaluated by {rfq.buyerCompany}. Provide your most competitive FOB/CIF rates.
                </div>
              </div>

              {submitSuccess && (
                <div className="bg-emerald-600 text-white p-4 rounded-2xl text-xs font-bold flex items-center gap-2">
                  <Check className="w-4 h-4" />
                  <span>Factory quotation successfully submitted! Redirecting to quotes matrix...</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">Supplier / Factory Name *</label>
                  <input
                    type="text"
                    required
                    value={quoteForm.supplierName}
                    onChange={e => setQuoteForm({ ...quoteForm, supplierName: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-slate-200 text-xs font-semibold focus:outline-none focus:border-blue-500 bg-white"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">Export Country *</label>
                  <input
                    type="text"
                    required
                    value={quoteForm.supplierCountry}
                    onChange={e => setQuoteForm({ ...quoteForm, supplierCountry: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-slate-200 text-xs font-semibold focus:outline-none focus:border-blue-500 bg-white"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">Quoted Unit Price (USD) *</label>
                  <div className="relative">
                    <DollarSign className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      value={quoteForm.unitPriceUsd}
                      onChange={e => setQuoteForm({ ...quoteForm, unitPriceUsd: parseFloat(e.target.value) || 0 })}
                      className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold font-mono focus:outline-none focus:border-blue-500 bg-white"
                    />
                  </div>
                  <span className="text-[10px] text-slate-500">
                    Buyer Target: ${rfq.targetPriceUsd}/unit • Est. Total: {formatPrice(quoteTotalValue)}
                  </span>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">Offered Incoterm *</label>
                  <select
                    value={quoteForm.offeredIncoterm}
                    onChange={e => setQuoteForm({ ...quoteForm, offeredIncoterm: e.target.value as Incoterm })}
                    className="w-full p-2.5 rounded-xl border border-slate-200 text-xs font-semibold focus:outline-none focus:border-blue-500 bg-white"
                  >
                    <option value="FOB">FOB - Free on Board</option>
                    <option value="CIF">CIF - Cost, Insurance, Freight</option>
                    <option value="DDP">DDP - Delivered Duty Paid</option>
                    <option value="CFR">CFR - Cost and Freight</option>
                    <option value="EXW">EXW - Ex Works</option>
                    <option value="FCA">FCA - Free Carrier</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">Port of Loading / Dispatch Port *</label>
                  <input
                    type="text"
                    required
                    value={quoteForm.dispatchPort}
                    onChange={e => setQuoteForm({ ...quoteForm, dispatchPort: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-slate-200 text-xs font-semibold focus:outline-none focus:border-blue-500 bg-white"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">Production Lead Time (Days) *</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={quoteForm.productionLeadTimeDays}
                    onChange={e => setQuoteForm({ ...quoteForm, productionLeadTimeDays: parseInt(e.target.value) || 14 })}
                    className="w-full p-2.5 rounded-xl border border-slate-200 text-xs font-semibold font-mono focus:outline-none focus:border-blue-500 bg-white"
                  />
                </div>

                <div className="space-y-1 sm:col-span-2">
                  <label className="text-xs font-bold text-slate-700">Payment Terms Offered *</label>
                  <input
                    type="text"
                    required
                    value={quoteForm.paymentTerms}
                    onChange={e => setQuoteForm({ ...quoteForm, paymentTerms: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-slate-200 text-xs font-semibold focus:outline-none focus:border-blue-500 bg-white"
                  />
                </div>

                <div className="space-y-1 sm:col-span-2">
                  <label className="text-xs font-bold text-slate-700">Technical Notes &amp; Quality Assurances</label>
                  <textarea
                    rows={3}
                    value={quoteForm.technicalNotes}
                    onChange={e => setQuoteForm({ ...quoteForm, technicalNotes: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-slate-200 text-xs font-medium focus:outline-none focus:border-blue-500 bg-white"
                    placeholder="Certifications, SGS inspection, sample availability, packaging specs..."
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setActiveTab('DETAILS')}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 font-bold text-xs hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || isDailyMessageRestricted}
                  className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-2 shadow-sm transition-all cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-4 h-4" />
                  <span>
                    {isDailyMessageRestricted
                      ? 'Daily Buyer Limit Reached (1/1)'
                      : isSubmitting
                      ? 'Submitting Bid...'
                      : 'Submit Official Factory Quote'}
                  </span>
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Modal Footer Controls */}
        <div className="p-4 sm:p-5 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>{isSampleRfq ? 'Sample RFQ — preview only, not a real buyer. No quote, chat or contact.' : 'Verify terms directly before any payment.'}</span>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap w-full sm:w-auto justify-end">
            {!isSampleRfq && (<>
            <a
              href={`${OFFICIAL_WHATSAPP_DATA.url}&text=${encodeURIComponent(`Hello TradeHeaven, I am reviewing RFQ: "${rfq.productName}" for ${rfq.buyerCompany}.`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3.5 py-2 rounded-xl bg-[#25D366] hover:bg-[#20bd5a] text-white font-bold text-xs flex items-center gap-1.5 transition-colors shadow-2xs"
            >
              <MessageCircle className="w-4 h-4" />
              <span>WhatsApp</span>
            </a>

            <button
              type="button"
              onClick={() => setIsDirectChatOpen(true)}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center gap-1.5 transition-colors shadow-sm cursor-pointer"
              title="Open direct portal chat with this buyer and attach PDF, Word, Excel, photos or videos"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Chat with Buyer &amp; Share Docs</span>
            </button>

            {onOpenNegotiation && (
              <button
                onClick={() => {
                  onClose();
                  onOpenNegotiation();
                }}
                className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center gap-1.5 transition-colors shadow-sm cursor-pointer"
              >
                <MessageCircle className="w-4 h-4 text-blue-400" />
                <span>Negotiation Room</span>
              </button>
            )}
            </>)}

            {/* 1 Free Buy Order Direct Pitch / Claim Action */}
            {isPaidLead && !isCallerPaid ? (
              <button
                type="button"
                onClick={onOpenUpgradeModal}
                className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-amber-400 font-black text-xs flex items-center gap-1.5 transition-all shadow-xs cursor-pointer"
                title="Connect with this verified priority buyer"
              >
                <Crown className="w-4 h-4 text-amber-400" />
                <span>Connect with Priority Buyer</span>
              </button>
            ) : isClaimed ? (
              <button
                type="button"
                onClick={() => setShowPitchModal(true)}
                className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs flex items-center gap-1.5 transition-all shadow-xs cursor-pointer active:scale-95"
              >
                <Zap className="w-4 h-4 fill-slate-950" />
                <span>⚡ Pitch Buyer Directly</span>
              </button>
            ) : !currentUser ? (
              <button
                type="button"
                onClick={() => {
                  if (onOpenRegisterFree) onOpenRegisterFree();
                  else window.dispatchEvent(new CustomEvent('tradeheaven_open_register'));
                }}
                className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs flex items-center gap-1.5 transition-all shadow-xs cursor-pointer active:scale-95 animate-scale-pulse"
              >
                <UserPlus className="w-4 h-4 text-slate-950" />
                <span>⚡ Register Free to Claim Order</span>
              </button>
            ) : freeLeadStatus.canClaim ? (
              <button
                type="button"
                onClick={() => {
                  claimDailyFreeLead(rfq.id, rfq, currentUser);
                  setShowPitchModal(true);
                }}
                className="px-4 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 border border-amber-300 text-amber-950 font-black text-xs flex items-center gap-1.5 transition-all shadow-xs cursor-pointer active:scale-95"
              >
                <Zap className="w-4 h-4 text-amber-700 fill-amber-700" />
                <span>⚡ Claim 1 Free Community Order to Pitch</span>
              </button>
            ) : null}

            {activeTab !== 'SUBMIT_QUOTE' && (
              <button
                onClick={() => setActiveTab('SUBMIT_QUOTE')}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 transition-colors shadow-sm cursor-pointer"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Submit Factory Quote</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Direct Pitch Buyer Modal for Daily Free Lead */}
      {showPitchModal && (
        <PitchBuyerModal
          rfq={rfq}
          currentUser={currentUser}
          selectedCurrency={selectedCurrency}
          onClose={() => setShowPitchModal(false)}
          onOpenUpgradeModal={onOpenUpgradeModal}
        />
      )}
      {/* Direct Buy Lead Chat & Document Sharing Modal */}
      <BuyLeadDirectChatModal
        isOpen={isDirectChatOpen}
        onClose={() => setIsDirectChatOpen(false)}
        lead={(() => {
          const vc = resolveVerifiedDirectContact({
            id: rfq.id,
            email: rfq.buyerEmail,
            phone: rfq.buyerPhone,
            whatsapp: (rfq as any).buyerWhatsapp,
            country: rfq.buyerCountry
          });
          return {
            leadId: rfq.id,
            buyerName: rfq.buyerName || rfq.buyerCompany || 'Procurement Desk',
            companyName: rfq.buyerCompany || rfq.buyerName || 'Verified Importer',
            country: rfq.buyerCountry || 'Global',
            productInterest: rfq.productName,
            quantityLabel: rfq.targetQuantity
              ? `${rfq.targetQuantity.toLocaleString()} ${rfq.quantityUnit || 'Units'}`
              : undefined,
            targetPort: rfq.destinationPort,
            category: rfq.category,
            email: vc.hasVerifiedEmail ? vc.email : undefined,
            phone: vc.hasVerifiedPhone ? vc.phone : undefined,
            address: rfq.buyerAddress || undefined
          };
        })()}
        currentUser={currentUser || null}
      />
    </div>
  );
};
