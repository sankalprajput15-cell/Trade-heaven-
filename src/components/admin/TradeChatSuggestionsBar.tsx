import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Compass, FileCheck2, Landmark, MessageSquareText, Ship, Tag } from 'lucide-react';

type SuggestionCategory = 'smart' | 'intro' | 'pricing' | 'docs' | 'inspection' | 'payment' | 'closing';

interface TradeTemplate {
  id: string;
  category: Exclude<SuggestionCategory, 'smart'>;
  label: string;
  keywords: string[];
  build: (ctx: SuggestionContext) => string;
}

export interface SuggestionContext {
  supplierName: string;
  supplierCompany: string;
  buyerName: string;
  buyerCompany: string;
  buyerTitle?: string;
  destinationPort?: string;
  productInterest?: string;
  lastMessageText?: string;
  lastSenderRole?: string;
}

const TRADE_TEMPLATES: TradeTemplate[] = [
  // Intro & Ads
  {
    id: 'ads-intro',
    category: 'intro',
    label: 'Ads & Banner Intro',
    keywords: ['ad', 'ads', 'banner', 'sponsored', 'campaign', 'hello', 'hi'],
    build: (c) =>
      `Hello ${c.supplierName}, we have seen your ads and banner on the Trade Heaven site and are reaching out as a verified buyer on behalf of ${c.buyerCompany}. We are actively sourcing ${c.productInterest || 'commodity supply'} for ${c.destinationPort || 'our target discharge port'}. Please confirm your current availability and share your standard procedure.`
  },
  {
    id: 'ads-follow-up',
    category: 'intro',
    label: 'Ads Lead Follow-Up',
    keywords: ['ad', 'banner', 'reply', 'availability', 'check'],
    build: (c) =>
      `Dear ${c.supplierName}, following up on our inquiry sent after seeing ${c.supplierCompany}'s banner campaign on Trade Heaven. As a verified buyer, we are ready to review your allocation and move forward promptly. Please share your latest Soft Corporate Offer (SCO) and confirmation.`
  },
  {
    id: 'buyer-credibility',
    category: 'intro',
    label: 'Confirm Verified Status',
    keywords: ['verify', 'verified', 'kyb', 'kyc', 'cis', 'registration', 'vat', 'company'],
    build: (c) =>
      `Thank you for your response, ${c.supplierName}. ${c.buyerCompany} is a verified buyer on Trade Heaven with our Certificate of Incorporation and VAT registration on file (attached with our ICPO). Please share your corporate registration details so our compliance team can complete mutual onboarding.`
  },

  // SCO / Pricing / Incoterms
  {
    id: 'request-sco',
    category: 'pricing',
    label: 'Request Official SCO',
    keywords: ['sco', 'fco', 'offer', 'quote', 'price', 'pricing', 'cost', 'rate'],
    build: (c) =>
      `Please issue your official Soft Corporate Offer (SCO) / Full Corporate Offer (FCO) addressed to ${c.buyerCompany}, stating exact specification, monthly quantity, loading port, Incoterms (CIF ${c.destinationPort || 'destination port'} / FOB), gross & net pricing per MT, and validity window.`
  },
  {
    id: 'cif-fob-comparison',
    category: 'pricing',
    label: 'Compare CIF vs FOB',
    keywords: ['cif', 'fob', 'exw', 'sts', 'incoterm', 'freight', 'shipping', 'delivery'],
    build: (c) =>
      `Could you please quote both FOB (load port) and CIF ${c.destinationPort || 'discharge port'} under Incoterms 2020? Knowing freight and marine insurance separately helps our chartering desk confirm the best delivery basis before finalizing the SPA.`
  },
  {
    id: 'trial-and-contract',
    category: 'pricing',
    label: 'Trial + 12M R&E Terms',
    keywords: ['trial', 'spot', 'monthly', 'volume', 'quantity', 'contract', 'r&e', 'duration'],
    build: (c) =>
      `We are looking to begin with a mutually agreed trial shipment followed by a 12-month contract with Rolls & Extensions (R&E) upon successful first delivery and independent verification. Please confirm your minimum trial quantity and monthly supply capacity.`
  },
  {
    id: 'price-validity',
    category: 'pricing',
    label: 'Confirm Net Price & Discount',
    keywords: ['price', 'net', 'gross', 'discount', 'platts', 'usd', 'mt', 'commission'],
    build: (c) =>
      `Thank you for sharing your indicative pricing. Please confirm whether the quoted USD/MT figure is net to buyer or includes intermediary commissions (IMFPA/NCNDA), and confirm the exact price validity date so ${c.buyerName} can sign off internally.`
  },

  // POP & Verification / Compliance
  {
    id: 'request-pop',
    category: 'docs',
    label: 'Request POP & Spec Sheet',
    keywords: ['pop', 'proof', 'product', 'spec', 'specification', 'analysis', 'origin', 'refinery', 'allocation'],
    build: (c) =>
      `Before executing the SPA and opening bank instruments, please share verifiable Proof of Product (POP) details as per standard procedure: recent independent quality report (spec sheet), Certificate of Origin, refinery/allocation commitment letter, and export license.`
  },
  {
    id: 'ncnda-imfpa',
    category: 'docs',
    label: 'NCNDA / IMFPA Alignment',
    keywords: ['ncnda', 'imfpa', 'mandate', 'broker', 'commission', 'agent', 'fee', 'protection'],
    build: (c) =>
      `To ensure full transparency for all authorized parties, please confirm if any intermediaries or mandates are involved so an ICC-standard NCNDA/IMFPA can be executed alongside the SPA with clearly itemized fee responsibilities.`
  },
  {
    id: 'icpo-received-confirm',
    category: 'docs',
    label: 'Ask for ICPO Acceptance',
    keywords: ['icpo', 'received', 'review', 'pdf', 'annex', 'doc', 'document'],
    build: (c) =>
      `Please confirm receipt of our signed ICPO PDF (with Annex A Incorporation Certificate and Annex B VAT Registration) sent in this chat. Once your desk accepts the ICPO terms, please share your draft SPA and transaction schedule.`
  },

  // Inspection & Logistics
  {
    id: 'sgs-inspection',
    category: 'inspection',
    label: 'Independent Inspection Check',
    keywords: ['sgs', 'intertek', 'bv', 'bureau', 'inspection', 'dip', 'test', 'q&q', 'quality', 'quantity'],
    build: (c) =>
      `Our transaction procedure requires independent Q&Q inspection by an independent inspection firm prior to settlement (with dip-test / discharge-port verification as specified in the SPA). Please confirm your preferred inspection agency and cost-sharing arrangement.`
  },
  {
    id: 'vessel-laycan',
    category: 'inspection',
    label: 'Vessel, Laycan & Q88',
    keywords: ['vessel', 'ship', 'laycan', 'eta', 'q88', 'bl', 'bill of lading', 'port', 'charter', 'tanker', 'cpa'],
    build: (c) =>
      `Please confirm the loading port, estimated laycan window, and readiness to share shipping documents (Bill of Lading, Q88 / vessel particulars, Packing List, and Certificate of Origin) for ${c.destinationPort || 'our discharge port'}. For first-shipment CPA arrangements, please confirm your proposed draft.`
  },
  {
    id: 'trade-assurance-cert',
    category: 'inspection',
    label: 'Verification & Bank-to-Bank Settlement Check',
    keywords: ['assurance', 'guarantee', 'protection', 'safe', 'trust', 'risk', 'sanction', 'compliance'],
    build: (c) =>
      `To protect both parties under international trade standards, we can coordinate a transaction-specific Trade Heaven Verification & Bank-to-Bank Settlement & KYC/compliance verification certificate covering document checks, sanctions/vessel screening, and independent inspection milestones. All cargo settlement remains direct bank-to-bank.`
  },

  // Payment & Bank Settlement (direct bank-to-bank language)
  {
    id: 'mt103-terms',
    category: 'payment',
    label: 'SWIFT MT103 / T/T Terms',
    keywords: ['mt103', 'tt', 't/t', 'wire', 'swift', 'bank', 'payment', 'days', 'settlement'],
    build: (c) =>
      `Regarding settlement, our standard bank-to-bank term is SWIFT MT103 / T/T within 5 banking days after vessel arrival at ${c.destinationPort || 'discharge port'}, independent independent inspection, and presentation of compliant export documents. Please confirm your receiving bank procedure.`
  },
  {
    id: 'dlc-sblc-terms',
    category: 'payment',
    label: 'DLC / SBLC / CAD Options',
    keywords: ['dlc', 'sblc', 'lc', 'letter of credit', 'cad', 'd/p', 'instrument', 'bank', 'payment'],
    build: (c) =>
      `All cargo payments are settled directly between buyer and supplier via approved bank-to-bank instruments — SWIFT MT103 / T/T, irrevocable Documentary Letter of Credit (DLC / SBLC), or Documentary Collection (D/P / CAD) — triggered strictly against agreed inspection and shipping documents. Please share your acceptable bank terms.`
  },
  {
    id: 'no-advance-policy',
    category: 'payment',
    label: 'Request Safe Milestones',
    keywords: ['advance', 'upfront', 'deposit', 'prepay', 'prepayment', 'wire', 'risk'],
    build: (c) =>
      `As a compliance-driven international buyer, ${c.buyerCompany} does not release unsecured upfront cargo funds prior to verifiable documents and inspection milestones. Please propose a bank-to-bank DLC/SBLC or inspection-triggered SWIFT MT103 milestone schedule.`
  },

  // Closing & SPA
  {
    id: 'request-draft-spa',
    category: 'closing',
    label: 'Request Draft SPA',
    keywords: ['spa', 'contract', 'agreement', 'draft', 'sign', 'proceed', 'accept', 'deal', 'close'],
    build: (c) =>
      `Thank you, ${c.supplierName}. The commercial parameters look aligned in principle. Please upload your draft Sales & Purchase Agreement (SPA) here in PDF/Word format so ${c.buyerName} (${c.buyerTitle || 'Authorized Signatory'}) and our legal desk can review, finalize, and countersign.`
  },
  {
    id: 'schedule-next-steps',
    category: 'closing',
    label: 'Confirm Next-Step Timeline',
    keywords: ['call', 'meeting', 'zoom', 'whatsapp', 'schedule', 'next', 'timeline', 'step', 'when'],
    build: (c) =>
      `Let us keep all official documentation, offers, and revisions logged inside this Trade Heaven thread for compliance records. Please share your expected timeline to issue the SCO/SPA and the best time window for a brief alignment call if required.`
  },
  {
    id: 'polite-bump',
    category: 'closing',
    label: 'Polite Reply Reminder',
    keywords: ['follow', 'reminder', 'pending', 'waiting', 'update'],
    build: (c) =>
      `Hello ${c.supplierName}, checking in politely for an update on our inquiry and attached ICPO. ${c.buyerCompany} is finalizing supplier allocations for this cycle and would appreciate your confirmation as soon as convenient.`
  }
];

const CATEGORY_META: Array<{ id: SuggestionCategory; label: string; icon: React.ReactNode }> = [
  { id: 'smart', label: 'Suggested', icon: <MessageSquareText className="h-3 w-3" /> },
  { id: 'intro', label: 'Intro & Ads', icon: <Compass className="h-3 w-3" /> },
  { id: 'pricing', label: 'SCO & Price', icon: <Tag className="h-3 w-3" /> },
  { id: 'docs', label: 'POP & Verification', icon: <FileCheck2 className="h-3 w-3" /> },
  { id: 'inspection', label: 'Inspection', icon: <Ship className="h-3 w-3" /> },
  { id: 'payment', label: 'Payment', icon: <Landmark className="h-3 w-3" /> },
  { id: 'closing', label: 'SPA & Close', icon: <MessageSquareText className="h-3 w-3" /> }
];

interface TradeChatSuggestionsBarProps {
  context: SuggestionContext;
  onInsert: (text: string) => void;
}

export const TradeChatSuggestionsBar: React.FC<TradeChatSuggestionsBarProps> = ({ context, onInsert }) => {
  const [expanded, setExpanded] = useState(false);
  const [category, setCategory] = useState<SuggestionCategory>('smart');

  const smartSuggestions = useMemo(() => {
    const raw = `${context.lastMessageText || ''} ${context.productInterest || ''}`.toLowerCase();
    const hasHistory = Boolean((context.lastMessageText || '').trim());

    if (!hasHistory) {
      return TRADE_TEMPLATES.filter(t => ['ads-intro', 'request-sco', 'request-pop', 'mt103-terms'].includes(t.id));
    }

    const scored = TRADE_TEMPLATES.map(tpl => {
      let score = 0;
      for (const kw of tpl.keywords) {
        if (raw.includes(kw)) score += kw.length >= 4 ? 3 : 1;
      }
      if (context.lastSenderRole === 'supplier' && (tpl.category === 'pricing' || tpl.category === 'docs' || tpl.category === 'payment' || tpl.category === 'closing')) {
        score += 0.5;
      }
      return { tpl, score };
    })
      .sort((a, b) => b.score - a.score);

    const matched = scored.filter(s => s.score >= 1).slice(0, 4).map(s => s.tpl);
    if (matched.length >= 3) return matched;

    // Fallback defaults if the last message is generic (e.g., "ok", "thanks")
    const fallbackIds = ['request-sco', 'request-pop', 'sgs-inspection', 'mt103-terms'];
    const result = [...matched];
    for (const fid of fallbackIds) {
      if (result.length >= 4) break;
      const found = TRADE_TEMPLATES.find(t => t.id === fid);
      if (found && !result.some(r => r.id === found.id)) result.push(found);
    }
    return result;
  }, [context.lastMessageText, context.lastSenderRole, context.productInterest]);

  const visibleTemplates = useMemo(() => {
    if (category === 'smart') return smartSuggestions;
    return TRADE_TEMPLATES.filter(t => t.category === category);
  }, [category, smartSuggestions]);

  return (
    <div className="shrink-0 border-t border-blue-100 bg-blue-50/40 px-2.5 sm:px-3 py-1 sm:py-1.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
          <span className="inline-flex shrink-0 items-center gap-1 text-[10.5px] font-extrabold uppercase tracking-wider text-blue-800 mr-1">
            <MessageSquareText className="h-3 w-3 text-blue-600" />
            Trade Replies
          </span>
          {expanded && CATEGORY_META.map(cat => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={`inline-flex min-h-[30px] sm:min-h-0 shrink-0 items-center gap-1 rounded-md px-2.5 py-1 sm:px-2 sm:py-0.5 text-[11px] sm:text-[10.5px] font-bold transition cursor-pointer ${
                category === cat.id
                  ? 'bg-blue-600 text-white shadow-2xs'
                  : 'bg-white text-slate-600 border border-slate-200 hover:border-blue-300 hover:text-blue-700'
              }`}
            >
              {cat.icon}
              <span>{cat.label}</span>
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setExpanded(prev => !prev)}
          className="inline-flex min-h-[30px] sm:min-h-0 shrink-0 items-center gap-1 rounded-md px-2 py-1 sm:px-1.5 sm:py-0.5 text-[11px] sm:text-[10.5px] font-semibold text-blue-700 hover:bg-blue-100/70 cursor-pointer"
        >
          <span>{expanded ? 'Hide' : 'Show'}</span>
          {expanded ? <ChevronDown className="h-3.5 w-3.5 sm:h-3 sm:w-3" /> : <ChevronUp className="h-3.5 w-3.5 sm:h-3 sm:w-3" />}
        </button>
      </div>

      {expanded && (
        <div className="mt-1.5 flex max-h-24 sm:max-h-36 flex-wrap gap-1.5 overflow-y-auto pb-0.5">
          {visibleTemplates.map(tpl => {
            const built = tpl.build(context);
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => onInsert(built)}
                title={built}
                className="inline-flex min-h-[34px] sm:min-h-0 items-center gap-1 rounded-lg border border-blue-200 bg-white px-2.5 py-1.5 sm:py-1 text-xs sm:text-[11px] font-semibold text-slate-800 shadow-2xs hover:border-blue-400 hover:bg-blue-50 hover:text-blue-800 transition cursor-pointer text-left max-w-full"
              >
                <span className="truncate">{tpl.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
