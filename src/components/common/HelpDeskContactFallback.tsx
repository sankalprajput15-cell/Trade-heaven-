import React from 'react';
import { Headphones, Mail, MessageCircle, ShieldAlert } from 'lucide-react';
import { TRADE_HEAVEN_HELP_DESK } from '../../utils/realContactValidator';

export interface HelpDeskContactFallbackProps {
  /** Type of listing the client is trying to reach */
  entityType?: 'buyer' | 'supplier' | 'rfq';
  /** Title or company name for pre-filled Help Desk message */
  listingTitle?: string;
  /** Reference ID (RFQ ID, Buyer ID, or Supplier ID) */
  listingId?: string;
  /** Compact variant for cards; detailed variant for modals & profile pages */
  variant?: 'compact' | 'detailed';
  /** Optional note explaining whether partial or no direct contact is available */
  partialContactAvailable?: boolean;
  className?: string;
}

/**
 * Corporate light-themed Trade Heaven Help Desk prompt displayed whenever a buyer,
 * RFQ, or supplier's direct email or phone is unverified or not provided.
 */
export const HelpDeskContactFallback: React.FC<HelpDeskContactFallbackProps> = ({
  entityType = 'buyer',
  listingTitle,
  listingId,
  variant = 'detailed',
  partialContactAvailable = false,
  className = ''
}) => {
  const targetLabel =
    entityType === 'supplier' ? 'supplier' : entityType === 'rfq' ? 'buyer for this RFQ' : 'buyer';

  const refSuffix = listingId ? ` (Ref: ${listingId})` : '';
  const titlePart = listingTitle ? `"${listingTitle}"${refSuffix}` : `this ${targetLabel}${refSuffix}`;

  const whatsappUrl = TRADE_HEAVEN_HELP_DESK.buildWhatsappUrl(
    `Hello Trade Heaven Help Desk, I would like verified contact assistance to connect with the ${targetLabel} for ${titlePart}.`
  );

  const mailtoUrl = TRADE_HEAVEN_HELP_DESK.buildMailtoUrl(
    `Help Desk Contact Verification Request — ${listingTitle || `Trade Heaven ${entityType.toUpperCase()}`}${refSuffix}`,
    `Hello Trade Heaven Help Desk,\n\nDirect contact details are not verified or not provided for ${titlePart}.\n\nPlease help connect me directly with the verified ${targetLabel}.\n\nThank you.`
  );

  if (variant === 'compact') {
    return (
      <div
        className={`rounded-xl border border-amber-200/90 bg-amber-50/75 p-2.5 text-[11px] text-slate-800 space-y-2 ${className}`}
      >
        <div className="flex items-start gap-2">
          <Headphones className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
          <p className="leading-snug text-slate-700">
            <span className="font-bold text-slate-900">
              {partialContactAvailable
                ? 'Incomplete direct contact.'
                : 'Direct contact not verified or not provided.'}
            </span>{' '}
            Connect directly with the{' '}
            <span className="font-bold text-blue-700">Trade Heaven Help Desk</span> for verified buyer introduction.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10px] transition-colors shadow-2xs"
          >
            <MessageCircle className="w-3 h-3" />
            <span>WhatsApp Help Desk</span>
          </a>
          <a
            href={mailtoUrl}
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-blue-50 text-blue-700 border border-blue-200 font-bold text-[10px] transition-colors"
          >
            <Mail className="w-3 h-3" />
            <span>{TRADE_HEAVEN_HELP_DESK.email}</span>
          </a>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`rounded-2xl border border-amber-200 bg-amber-50/80 p-4 space-y-3 text-xs text-slate-800 ${className}`}
    >
      <div className="flex items-start gap-2.5">
        <div className="w-8 h-8 rounded-xl bg-amber-100 border border-amber-200 flex items-center justify-center shrink-0">
          <ShieldAlert className="w-4 h-4 text-amber-700" />
        </div>
        <div className="space-y-1 min-w-0">
          <div className="font-bold text-slate-900">
            {partialContactAvailable
              ? 'Some direct contact details are not verified or not provided'
              : 'Direct contact details are not verified or not provided'}
          </div>
          <p className="text-[11px] text-slate-600 leading-relaxed">
            To protect you from unverified or invalid numbers and emails, we do not display unverified contact records.
            Please connect directly with the <strong className="text-slate-900">Trade Heaven Help Desk</strong> and our
            trade officers will verify and introduce you to this {targetLabel}.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 pt-0.5">
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition-colors shadow-xs"
        >
          <MessageCircle className="w-3.5 h-3.5" />
          <span>WhatsApp Help Desk ({TRADE_HEAVEN_HELP_DESK.whatsappDisplay})</span>
        </a>
        <a
          href={mailtoUrl}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-blue-50 text-blue-700 border border-blue-200 font-bold text-xs transition-colors"
        >
          <Mail className="w-3.5 h-3.5" />
          <span>Email {TRADE_HEAVEN_HELP_DESK.email}</span>
        </a>
      </div>
    </div>
  );
};
