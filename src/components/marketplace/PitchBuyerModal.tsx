import React, { useEffect, useState } from 'react';
import { RfqRequirement, AuthUser, Currency } from '../../types';
import { CURRENCY_RATES } from '../../data/mockData';
import { OFFICIAL_WHATSAPP_DATA } from '../common/TradeHeavenSocialBar';
import { 
  X, 
  Send, 
  MessageSquare, 
  Mail, 
  Phone, 
  Building2, 
  ShieldAlert, 
  CheckCircle2, 
  Zap, 
  ArrowRight,
  Crown,
  Lock,
  UserPlus
} from 'lucide-react';
import {
  fetchSupplierDailyMessageQuota,
  getLocalFreeMemberMessageQuota,
  isFreeTierSupplierUser,
  isPaidEntity,
  isPaidMemberUser,
  recordServerDailyMessageSend,
  SupplierDailyMessageQuota
} from '../../services/freeLeadService';
import { resolveVerifiedDirectContact } from '../../utils/realContactValidator';
import { HelpDeskContactFallback } from '../common/HelpDeskContactFallback';

interface Props {
  rfq: RfqRequirement;
  currentUser?: AuthUser | null;
  selectedCurrency?: Currency;
  onClose: () => void;
  onOpenUpgradeModal?: () => void;
}

export const PitchBuyerModal: React.FC<Props> = ({
  rfq,
  currentUser,
  selectedCurrency = 'USD',
  onClose,
  onOpenUpgradeModal
}) => {
  const [pitchMessage, setPitchMessage] = useState(
    `Dear ${rfq.buyerName || rfq.buyerCompany || 'Procurement Team'},\n\nWe noticed your inquiry for "${rfq.productName}" (Target volume: ${rfq.targetQuantity} ${rfq.quantityUnit}). Our manufacturing facility is ready to supply this requirement with competitive pricing, ISO-certified quality inspection, and reliable delivery to ${rfq.destinationPort || 'your port'}.\n\nPlease let us know your required delivery timeline and packaging preferences.`
  );
  const [unitPrice, setUnitPrice] = useState<string>(rfq.targetPriceUsd ? String(rfq.targetPriceUsd * 0.95) : '100');
  const [supplierCompany, setSupplierCompany] = useState<string>(currentUser?.companyName || 'Verified Exporter Co.');
  const [supplierContact, setSupplierContact] = useState<string>(currentUser?.email || 'sales@exporter.com');
  const [isSent, setIsSent] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [quotaError, setQuotaError] = useState<string | null>(null);
  const [dailyQuota, setDailyQuota] = useState<SupplierDailyMessageQuota>(() =>
    getLocalFreeMemberMessageQuota(currentUser)
  );

  const isPaidLead = isPaidEntity(rfq);
  const isCallerPaid = isPaidMemberUser(currentUser);
  const isFreeMember = isFreeTierSupplierUser(currentUser);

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

  const isDailyMessageRestricted = Boolean(isFreeMember && dailyQuota?.isRestricted);

  const curr = (CURRENCY_RATES || []).find(c => c && c.code === selectedCurrency) || CURRENCY_RATES?.[0] || { code: 'USD', symbol: '$', rateToUSD: 1 };

  const handleSendPitch = async (e: React.FormEvent) => {
    e.preventDefault();
    setQuotaError(null);
    if (isDailyMessageRestricted) {
      setQuotaError('Daily limit reached: Free members can only send 1 message to buyers daily.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (isFreeMember) {
        const res = await recordServerDailyMessageSend({
          supplierId: currentUser?.id,
          supplierEmail: currentUser?.email,
          targetId: rfq.id,
          targetType: 'pitch',
          authToken: currentUser?.token,
          user: currentUser
        });
        setDailyQuota(res.quota);
        if (!res.allowed) {
          setQuotaError(res.message || 'Daily limit reached: Free members can only send 1 message to buyers daily.');
          return;
        }
      }

      setIsSent(true);
      // Trigger notification or toast if available
      window.dispatchEvent(new CustomEvent('tradeheaven_notification', {
        detail: {
          title: 'Direct Pitch Delivered',
          message: `Your factory proposal for "${rfq.productName}" was sent to ${rfq.buyerCompany}.`,
          type: 'SUCCESS'
        }
      }));
    } finally {
      setIsSubmitting(false);
    }
  };

  const whatsappText = encodeURIComponent(
    `Hello ${rfq.buyerCompany}, we are pitching directly for your Trade Heaven Buy Lead: "${rfq.productName}" (${rfq.targetQuantity} ${rfq.quantityUnit}). Offered price: $${unitPrice}/unit. ${pitchMessage.slice(0, 180)}...`
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-200">
      <div 
        className="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto border border-slate-200 shadow-2xl flex flex-col"
        role="dialog"
        aria-modal="true"
      >
        {/* Header */}
        <div className="p-5 sm:p-6 border-b border-slate-200 flex items-start justify-between bg-amber-50/50">
          <div className="space-y-1 pr-4">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-200 text-amber-950 text-[10px] font-black uppercase tracking-wider border border-amber-300">
              <Zap className="w-3 h-3 text-amber-700" />
              <span>Free Daily Lead Pitch</span>
            </div>
            <h2 className="text-lg sm:text-xl font-black text-slate-900 leading-snug">
              Pitch Directly to {rfq.buyerCompany}
            </h2>
            <p className="text-xs text-slate-600 font-medium">
              Spark an immediate direct conversation for "{rfq.productName}"
            </p>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 sm:p-6 space-y-5">
          {!currentUser ? (
            <div className="p-6 rounded-3xl bg-slate-900 border border-slate-800 text-center space-y-4 shadow-xl">
              <div className="w-12 h-12 rounded-2xl bg-blue-500/15 border border-blue-400/25 text-blue-300 flex items-center justify-center mx-auto">
                <UserPlus className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <div className="text-[10px] font-black uppercase tracking-wider text-blue-300">
                  Direct Buyer Trade Desk
                </div>
                <h3 className="text-base sm:text-lg font-black text-white">
                  Sign In to Send Your Direct Quotation
                </h3>
                <p className="text-xs text-slate-300 max-w-md mx-auto leading-relaxed">
                  Create a free business account or sign in to send direct quotations, attach spec sheets, and connect with verified buyers.
                </p>
              </div>
              <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    window.dispatchEvent(new CustomEvent('tradeheaven_open_auth', { detail: { mode: 'REGISTER' } }));
                  }}
                  className="px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs inline-flex items-center gap-2 shadow-sm transition-all cursor-pointer active:scale-95"
                >
                  <UserPlus className="w-4 h-4 text-slate-950" />
                  <span>Register / Log In Free to Pitch</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs cursor-pointer transition-colors"
                >
                  Close
                </button>
              </div>
            </div>
          ) : isPaidLead && !isCallerPaid ? (
            <div className="p-6 rounded-3xl bg-slate-900 border border-slate-800 text-center space-y-4 shadow-xl">
              <div className="w-12 h-12 rounded-2xl bg-amber-400/10 border border-amber-400/20 text-amber-400 flex items-center justify-center mx-auto">
                <Crown className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <div className="text-[10px] font-black uppercase tracking-wider text-amber-400">
                  Verified Trade Partner Desk
                </div>
                <h3 className="text-base sm:text-lg font-black text-white">
                  Direct Priority Sourcing Channel
                </h3>
                <p className="text-xs text-slate-300 max-w-md mx-auto leading-relaxed">
                  <strong>{rfq.buyerCompany}</strong> is a verified priority trade partner. Upgrade your supplier plan to connect directly and submit priority quotations.
                </p>
              </div>
              <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenUpgradeModal?.();
                  }}
                  className="px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs inline-flex items-center gap-2 shadow-sm transition-all cursor-pointer active:scale-95"
                >
                  <Crown className="w-4 h-4 fill-slate-950" />
                  <span>Upgrade to Paid Plan to Pitch Buyer</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs cursor-pointer transition-colors"
                >
                  Close
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Go4WorldBusiness Community Warning */}
              <div className="p-3.5 rounded-2xl bg-amber-50/80 border border-amber-200/80 text-amber-950 text-xs flex items-start gap-2.5">
                <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div className="space-y-1 leading-relaxed">
                  <span className="font-bold block">
                    (Note: Free leads are unvetted community inquiries—deals &amp; buyer legitimacy are not guaranteed).
                  </span>
                  <p className="text-[11px] text-amber-900/90 font-normal">
                    Always conduct due diligence and request Documentary Letters of Credit (DLC / SBLC) or Verification-Backed Trade Assurance before dispatching containerized cargo.
                  </p>
                </div>
              </div>

              {/* Unmasked Buyer Contact Info — Strictly Validated or Routed to Help Desk */}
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
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                    <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-500 block">
                      Direct Contact Details ({verifiedContact.isFullyVerified ? 'Verified' : 'Help Desk Assisted'})
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      <div className="flex items-center gap-2">
                        <Building2 className="w-4 h-4 text-blue-600 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-[10px] text-slate-400">Buyer Company</div>
                          <div className="font-bold text-slate-800 truncate">{rfq.buyerCompany}</div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <Mail className="w-4 h-4 text-emerald-600 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-[10px] text-slate-400">Buyer Direct Email</div>
                          <div className="font-mono font-bold text-slate-800 truncate">
                            {verifiedContact.hasVerifiedEmail ? verifiedContact.email : 'Not verified — Use Help Desk'}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <Phone className="w-4 h-4 text-indigo-600 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-[10px] text-slate-400">Telephone / WhatsApp</div>
                          <div className="font-mono font-bold text-slate-800 truncate">
                            {verifiedContact.hasVerifiedPhone ? verifiedContact.phone : 'Not verified — Use Help Desk'}
                          </div>
                        </div>
                      </div>
                    </div>

                    {verifiedContact.needsHelpDesk && (
                      <HelpDeskContactFallback
                        variant="compact"
                        entityType="rfq"
                        listingTitle={rfq.productName}
                        listingId={rfq.id}
                        partialContactAvailable={verifiedContact.hasAnyVerifiedContact}
                      />
                    )}
                  </div>
                );
              })()}

              {isSent ? (
                <div className="p-6 rounded-2xl bg-emerald-50 border border-emerald-200 text-center space-y-3">
                  <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <h3 className="text-base font-black text-emerald-900">Direct Pitch Dispatched!</h3>
                  <p className="text-xs text-emerald-800 max-w-md mx-auto leading-relaxed">
                    Your direct factory proposal was routed to the procurement department of <strong>{rfq.buyerCompany}</strong>. You can also follow up via direct WhatsApp or email.
                  </p>

                  <div className="pt-3 flex flex-wrap justify-center gap-3">
                    <a
                      href={`${OFFICIAL_WHATSAPP_DATA.url}&text=${whatsappText}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 transition-colors shadow-xs"
                    >
                      <MessageSquare className="w-4 h-4" />
                      <span>Follow Up on WhatsApp</span>
                    </a>

                    <button
                      type="button"
                      onClick={onClose}
                      className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 font-bold text-xs cursor-pointer"
                    >
                      Done
                    </button>
                  </div>
                </div>
              ) : isDailyMessageRestricted ? (
                <div className="p-5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-950 space-y-3">
                  <div className="flex items-start gap-2.5">
                    <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <h4 className="text-sm font-black text-rose-950">
                        Daily Buyer Message Limit Reached ({dailyQuota.sentToday}/{dailyQuota.dailyLimit || 1} used today)
                      </h4>
                      <p className="text-xs text-rose-800 leading-relaxed">
                        Free Tier members can only send <strong>1 message to buyers daily</strong>.
                        {dailyQuota.resetInFormatted ? ` Your quota resets in ${dailyQuota.resetInFormatted}.` : ''} Please upgrade or clear your Basic Plan balance to continue pitching buyers.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                    {onOpenUpgradeModal && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenUpgradeModal();
                        }}
                        className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-xs inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Crown className="w-3.5 h-3.5" />
                        <span>Upgrade Plan</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={onClose}
                      className="px-4 py-2 rounded-xl border border-rose-300 bg-white text-rose-800 hover:bg-rose-100 font-bold text-xs cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSendPitch} className="space-y-4">
                  {quotaError && (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-800">
                      {quotaError}
                    </div>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Your Factory / Trading Name
                      </label>
                      <input
                        type="text"
                        required
                        value={supplierCompany}
                        onChange={(e) => setSupplierCompany(e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Your Quoted Price ({curr.symbol} / {rfq.quantityUnit})
                      </label>
                      <input
                        type="number"
                        step="any"
                        required
                        value={unitPrice}
                        onChange={(e) => setUnitPrice(e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 outline-none font-mono"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Your Direct Proposal &amp; Terms
                    </label>
                    <textarea
                      rows={4}
                      required
                      value={pitchMessage}
                      onChange={(e) => setPitchMessage(e.target.value)}
                      className="w-full p-3 text-xs rounded-xl border border-slate-200 focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 outline-none leading-relaxed"
                    />
                  </div>

                  <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
                    <a
                      href={`${OFFICIAL_WHATSAPP_DATA.url}&text=${whatsappText}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <MessageSquare className="w-4 h-4 text-emerald-600" />
                      <span>Direct WhatsApp Pitch</span>
                    </a>

                    <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                      <button
                        type="button"
                        onClick={onClose}
                        className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 font-bold text-xs cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-all shadow-sm cursor-pointer disabled:opacity-50"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>{isSubmitting ? 'Sending...' : 'Send Free Direct Pitch'}</span>
                      </button>
                    </div>
                  </div>
                </form>
              )}
            </>
          )}

          {/* Upgrade Prompt Footer */}
          <div className="p-4 rounded-2xl bg-slate-900 text-white flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-400">
                <Crown className="w-3.5 h-3.5" />
                <span>🛡️ Want Serious, Ready-to-Buy Importers?</span>
              </div>
              <p className="text-[11px] text-slate-300 font-normal">
                Skip the risk and access buyer RFQs when real demand is available, with sample demand clearly labelled.
              </p>
            </div>

            {onOpenUpgradeModal && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenUpgradeModal();
                }}
                className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs shrink-0 flex items-center gap-1 transition-all cursor-pointer shadow-xs"
              >
                <span>Upgrade to Basic or Establishment Plan</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
