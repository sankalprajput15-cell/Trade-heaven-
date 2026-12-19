import React, { useState } from 'react';
import { CheckCircle2, Mail, Phone, Building2, User, MapPin } from 'lucide-react';
import { AuthUser } from '../../types';
import { SecureContactVerificationModal } from './SecureContactVerificationModal';
import { isPaidMemberUser } from '../../services/freeLeadService';

interface Props {
  currentUser: AuthUser | null;
  onOpenUpgradeModal: () => void;
  children: React.ReactNode;
  isMasked?: boolean;
  resourceTitle?: string;
  className?: string;
  compact?: boolean;
  paidMembersOnly?: boolean;
  entityType?: 'buyer' | 'supplier' | 'desk';
  actionLabel?: string;
  onActionClick?: () => void;
}

export const PremiumContactGate: React.FC<Props> = ({
  currentUser,
  onOpenUpgradeModal,
  children,
  isMasked = true,
  resourceTitle = 'Direct Procurement Desk Contact',
  className = '',
  paidMembersOnly = true,
  entityType,
  actionLabel,
  onActionClick,
}) => {
  const [isVerifiedLocally, setIsVerifiedLocally] = useState<boolean>(false);
  const [showVerificationModal, setShowVerificationModal] = useState<boolean>(false);

  const isPaidMemberOrAdmin = isPaidMemberUser(currentUser);

  const handleVerifiedSuccess = () => {
    setIsVerifiedLocally(true);
  };

  // Only unlock if the viewer is a verified paid member/admin, OR if not restricted to paid members and already verified
  const isUnlocked = isPaidMemberOrAdmin || (!paidMembersOnly && (!isMasked || isVerifiedLocally));

  if (isUnlocked) {
    return (
      <div className={`space-y-2 ${className}`}>
        <div className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-emerald-50 text-emerald-800 text-[11px] font-bold border border-emerald-200">
          <div className="flex items-center gap-1.5 min-w-0">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span className="truncate">
              {isPaidMemberOrAdmin ? 'Paid Member Clearance: Direct Contact Unlocked' : 'Verified Business Clearance: Direct Contact Unlocked'}
            </span>
          </div>
          <span className="font-mono text-[9px] uppercase tracking-wider bg-emerald-200/60 px-1.5 py-0.5 rounded text-emerald-950 font-black shrink-0">
            Active
          </span>
        </div>
        <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
          {children}
        </div>
      </div>
    );
  }

  const normalizedTitle = (resourceTitle || '').toLowerCase();
  const resolvedEntityType: 'buyer' | 'supplier' | 'desk' =
    entityType ||
    (normalizedTitle.includes('supplier') || normalizedTitle.includes('vendor') || normalizedTitle.includes('factory')
      ? 'supplier'
      : normalizedTitle.includes('buyer')
      ? 'buyer'
      : 'desk');

  const resolvedActionLabel =
    actionLabel ||
    (resolvedEntityType === 'supplier'
      ? 'Contact Supplier'
      : resolvedEntityType === 'buyer'
      ? 'Contact Buyer'
      : 'See Direct Contact');

  const namePlaceholder =
    resolvedEntityType === 'supplier'
      ? 'Protected Supplier Name'
      : resolvedEntityType === 'buyer'
      ? 'Protected Buyer Name'
      : 'Protected Contact Name';

  const addressPlaceholder =
    resolvedEntityType === 'supplier'
      ? 'Protected Factory Address'
      : resolvedEntityType === 'buyer'
      ? 'Protected Buyer Address'
      : 'Protected Business Address';

  const handleLockedAction = () => {
    if (onActionClick) {
      onActionClick();
      return;
    }
    if (!paidMembersOnly) {
      setShowVerificationModal(true);
      return;
    }
    onOpenUpgradeModal();
  };

  return (
    <>
      <div
        onClick={handleLockedAction}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleLockedAction();
          }
        }}
        title="Click to unlock direct contact options or sign in"
        className={`relative rounded-2xl border border-slate-200 bg-slate-50/90 p-3.5 overflow-hidden cursor-pointer hover:border-blue-300 hover:bg-blue-50/40 transition-colors ${className}`}
      >
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 flex items-center gap-1 min-w-0">
            <Building2 className="w-3 h-3 text-blue-600 shrink-0" />
            <span className="truncate">{resourceTitle || 'Direct Contact Details'}</span>
          </span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleLockedAction();
            }}
            className="inline-flex items-center gap-1 text-[10px] font-bold text-white bg-blue-600 hover:bg-blue-700 px-2.5 py-1 rounded-full cursor-pointer shadow-2xs transition-colors shrink-0"
            title="View direct contacts or unlock access"
          >
            <Phone className="w-2.5 h-2.5" />
            <span>{resolvedActionLabel}</span>
          </button>
        </div>

        {/* Contact Fields: CSS Blurred for Free/Guest instead of dots */}
        <div
          style={{ filter: 'blur(5px)', userSelect: 'none' }}
          aria-hidden="true"
          className="space-y-1.5 text-xs text-slate-800"
        >
          <div className="flex items-center gap-2 truncate">
            <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="font-bold truncate">{namePlaceholder}</span>
          </div>
          <div className="flex items-center gap-2 truncate">
            <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="font-semibold truncate">Protected Company Name</span>
          </div>
          <div className="flex items-center gap-2 truncate">
            <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="font-mono truncate">Protected — Sign in to view</span>
          </div>
          <div className="flex items-center gap-2 truncate">
            <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="font-mono truncate">Protected — Sign in to view</span>
          </div>
          <div className="flex items-center gap-2 truncate">
            <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="truncate">{addressPlaceholder}</span>
          </div>
        </div>
      </div>

      {/* Interactive Verification Modal Prompt for non-paid-restricted resources */}
      {!paidMembersOnly && (
        <SecureContactVerificationModal
          isOpen={showVerificationModal}
          onClose={() => setShowVerificationModal(false)}
          currentUser={currentUser}
          resourceTitle={resourceTitle}
          onVerified={handleVerifiedSuccess}
        />
      )}
    </>
  );
};


