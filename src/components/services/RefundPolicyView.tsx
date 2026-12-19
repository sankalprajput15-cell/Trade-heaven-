import React from 'react';
import { 
  ShieldCheck, 
  FileText, 
  HelpCircle, 
  CheckCircle2, 
  AlertCircle, 
  Scale, 
  Clock, 
  DollarSign,
  ArrowRight,
  Lock,
  Mail,
  MessageCircle,
  ExternalLink
} from 'lucide-react';
import { OFFICIAL_WHATSAPP_DATA } from '../common/TradeHeavenSocialBar';

interface Props {
  onOpenContactModal?: () => void;
}

export const RefundPolicyView: React.FC<Props> = ({ onOpenContactModal }) => {
  return (
    <div id="refund-policy-root" className="max-w-4xl mx-auto space-y-8">
      {/* Top Header */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white rounded-3xl p-6 sm:p-9 lg:p-12 shadow-xl space-y-3">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-bold border border-emerald-500/30">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          <span>Investigation-Based Dispute &amp; Refund Policy</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-black text-white">
          Trade Heaven Return &amp; Refund Policy
        </h1>
        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed font-normal">
          Official policy governing membership services, platform subscriptions, dispute mediation, and investigation-based refund authorizations under Tradeheaven ECOM Solution LLP.
        </p>
      </div>

      {/* Main Legal Content Articles */}
      <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-9 space-y-8 shadow-sm text-slate-800 text-xs sm:text-sm leading-relaxed">
        
        {/* Article 1: Core Policy Statement */}
        <section className="space-y-3">
          <h2 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2">
            <Scale className="w-5 h-5 text-blue-600" />
            1. Investigation-Based Refund Authorization
          </h2>
          <p className="text-slate-600 font-medium">
            Trade Heaven operates under a strict <strong>investigation-based refund policy</strong>. Refunds are not automatic and are only available when formally approved by Trade Heaven following a comprehensive internal review and investigation.
          </p>
          <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl space-y-2 text-amber-950">
            <div className="font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 text-amber-900">
              <AlertCircle className="w-4 h-4 text-amber-700" />
              <span>Mandatory Compliance Review &amp; Service Continuity Clause</span>
            </div>
            <p className="text-xs sm:text-sm leading-relaxed text-amber-900">
              Upon receiving any formal refund request, Trade Heaven’s compliance and operations team initiates an in-depth audit of the account, matchmaking records, technical provisioning, and services rendered. 
            </p>
            <p className="text-xs sm:text-sm leading-relaxed font-semibold text-amber-950">
              If, after thorough investigation, a refund request is rejected by Trade Heaven, <u>no refund will be issued</u>. In such cases, there is an uninterrupted continuation of services for the full contracted duration, as Trade Heaven has already incurred significant operational, technological, and matchmaking costs in provisioning and delivering the services.
            </p>
          </div>
        </section>

        {/* Article 2: Non-Refundable Operational Investments */}
        <section className="space-y-3 pt-4 border-t border-slate-100">
          <h2 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2">
            <Lock className="w-5 h-5 text-indigo-600" />
            2. Recognition of Incurred Service Costs
          </h2>
          <p className="text-slate-600">
            By activating a membership or service package on Trade Heaven, the user acknowledges and agrees that:
          </p>
          <div className="space-y-2.5 text-slate-600">
            <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
              <div>
                <strong className="text-slate-900 font-bold">A. Immediate Resource Allocation:</strong> Trade Heaven immediately expends administrative, engineering, and business matchmaking labor upon account onboarding, business directory indexing, catalog publication, and seller verification.
              </div>
            </div>
            <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
              <div>
                <strong className="text-slate-900 font-bold">B. Rejection Outcome &amp; Service Fulfillment:</strong> Where an investigation finds that Trade Heaven has provided platform access, exposure, tools, or matchmaking capabilities in accordance with the subscribed plan, the claim will be rejected and active services will continue without interruption.
              </div>
            </div>
            <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
              <div>
                <strong className="text-slate-900 font-bold">C. Approved Claims:</strong> In rare cases where an investigation conclusively demonstrates an unrectified technical failure or service non-delivery on the part of Trade Heaven, a refund or credit may be approved at the sole discretion of Trade Heaven management.
              </div>
            </div>
          </div>
        </section>

        {/* Article 3: Strict Non-Availability of Part-Payment / Partial Payment Refunds */}
        <section className="space-y-3 pt-4 border-t border-slate-100">
          <h2 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2">
            <DollarSign className="w-5 h-5 text-rose-600" />
            3. Strict Non-Availability of Part-Payment / Partial Payment Refunds for Services
          </h2>
          <p className="text-slate-600 font-medium">
            Trade Heaven maintains a strict policy regarding partial payments and installment deposits:
          </p>
          <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl space-y-2 text-rose-950">
            <div className="font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 text-rose-900">
              <AlertCircle className="w-4 h-4 text-rose-700" />
              <span>Partial / Part Payments Are 100% Non-Refundable</span>
            </div>
            <p className="text-xs sm:text-sm leading-relaxed text-rose-900">
              Part-payments, partial deposits, or installment payments made toward any service, membership tier, or sponsored advertising campaign (such as partial deposits paid toward Basic or Premium plans) are <strong>strictly non-refundable</strong> under any circumstance. 
            </p>
            <p className="text-xs sm:text-sm leading-relaxed font-semibold text-rose-950">
              Once a partial payment is processed and service provisioning or ad campaign staging begins, refunds for partial payments are <u>not available</u>. Partial payments cannot be reclaimed, reversed, or refunded; any remaining balance must be settled in full to complete service fulfillment and activate full platform features.
            </p>
          </div>
        </section>

        {/* Article 4: Commercial Trade Protection Deposits */}
        <section className="space-y-3 pt-4 border-t border-slate-100">
          <h2 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            4. Commercial Trade Protection Deposit Release Conditions
          </h2>
          <p className="text-slate-600">
            For physical merchandise transactions covered by Trade Protection Certificates, Trade Heaven facilitates Verification-Backed Trade Assurance across direct bank-to-bank instruments (SWIFT MT103 / T/T, DLC / SBLC, or D/P / CAD) triggered by contractual inspection milestones:
          </p>
          <div className="space-y-2 text-slate-600">
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <strong className="text-slate-900 font-bold">A. Verified Shipment Non-Performance:</strong> If the verified supplier fails to dispatch cargo within contractual lead times without mutual extension and verified force-majeure documentation.
              </div>
            </div>
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <strong className="text-slate-900 font-bold">B. Failure of Certified Pre-Shipment Inspection (PSI):</strong> If third-party accredited inspectors (SGS, Bureau Veritas, TÜV) issue non-conforming quality and specification findings prior to dispatch.
              </div>
            </div>
          </div>
        </section>

        {/* Article 5: Trade Assurance Mishap & Stuck Payment Loss Coverage */}
        <section className="space-y-3 pt-4 border-t border-slate-100">
          <h2 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-600" />
            5. Trade Assurance Mishap &amp; Stuck Payment Loss Coverage (Full Assurance of Trade Heaven)
          </h2>
          <p className="text-slate-600 font-medium">
            In the event of any transactional mishap—such as a <strong>payment stuck in transit</strong>, intermediary bank hold, cross-border settlement delay, or unforeseen clearing disruption—where either the <strong>Supplier or the Buyer holds active Trade Assurance</strong>:
          </p>
          <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl space-y-2.5 text-emerald-950">
            <div className="font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 text-emerald-900">
              <ShieldCheck className="w-4 h-4 text-emerald-700" />
              <span>Full Assurance &amp; Loss Recovery Backed by Trade Heaven</span>
            </div>
            <p className="text-xs sm:text-sm leading-relaxed text-emerald-900">
              Any financial losses, stuck settlements, or transactional bottlenecks affecting Trade Assurance-enrolled Suppliers or Buyers are actively mediated, traced, and <strong>tried to be covered in full with the direct assistance of Trade Heaven</strong>.
            </p>
            <p className="text-xs sm:text-sm leading-relaxed font-semibold text-emerald-950">
              Under this protection mandate, <u>Full Assurance is of Trade Heaven</u>: our Trade Assurance Compliance Desk intervenes directly with banking corridors and counterparties to resolve clearing bottlenecks, coordinate claim recovery up to the certified Trade Assurance coverage limit, and ensure neither the protected Supplier nor the protected Buyer suffers unmitigated loss.
            </p>
          </div>
        </section>

        {/* Article 6: Investigation Filing Procedure & 30-Day Window */}
        <section className="space-y-2.5 pt-4 border-t border-slate-100">
          <h2 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2">
            <Clock className="w-5 h-5 text-amber-600" />
            6. 30-Day Strict Eligibility Window &amp; Claim Submission Timeline
          </h2>
          <p className="text-slate-600 font-medium">
            Refunds are <strong>only accessible if requested within strictly 30 calendar days from the initial start date of the plan</strong>. Any refund request, inquiry, or dispute ticket submitted after 30 days from plan activation is permanently ineligible, non-accessible, and rejected under any circumstance.
          </p>
          <p className="text-slate-600">
            To request an investigation within the valid 30-day window, users must submit a formal dispute ticket including account details, billing receipts, and specific grounds for review. Trade Heaven’s compliance desk reviews all documentation within 7 to 14 business days before issuing a final determination.
          </p>
        </section>

        {/* Article 7: Off-Record Communication, Secret Dealing & Instant Termination */}
        <section id="off-record-communication-termination-clause" className="space-y-3 pt-4 border-t border-slate-100">
          <h2 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-rose-600" />
            7. Instant Service Termination &amp; Non-Accountability for Off-Record Secret Communication (Registered or Unregistered)
          </h2>
          <p className="text-slate-600 font-medium">
            All buyer-supplier communications, trade negotiations, and commercial dealings—by anyone, <strong>whether he is registered or unregistered</strong>—must remain strictly on the official record and under the direct supervision of the assigned <strong>Export Manager</strong>.
          </p>
          <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl space-y-2.5 text-rose-950">
            <div className="font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 text-rose-900">
              <Lock className="w-4 h-4 text-rose-700" />
              <span>Mandatory Export Manager Supervision &amp; Zero-Tolerance Anti-Circumvention Clause (Registered or Unregistered Users)</span>
            </div>
            <p className="text-xs sm:text-sm leading-relaxed text-rose-900 font-semibold">
              If any supplier or user—<strong>whether he is registered or unregistered</strong>—tries to communicate outside the record with buyers (whether registered or unregistered), such as on any other social media or external platform which is not known to the Export Manager and not under his eyes (where the Export Manager is not included in the communication), and they deal secretly, <u>services are terminated instantly</u>, as <strong>Trade Heaven will not be accountable for any loss due to the supplier&apos;s greed</strong>.
            </p>
            <p className="text-xs sm:text-sm leading-relaxed text-rose-950">
              Any such off-record or secret dealing by a registered or unregistered party immediately voids all Trade Assurance protections, verification guarantees, and platform entitlements, and renders the party permanently ineligible for any refund, credit, or loss recovery. Furthermore, anyone—whether registered or unregistered—can view this policy, verify compliance, or report off-record secret communication directly to the Trade Heaven Compliance Desk.
            </p>
          </div>
        </section>

        {/* Contact Strip */}
        <div className="p-6 bg-slate-900 text-white rounded-2xl space-y-3">
          <h3 className="font-bold text-sm text-white flex items-center gap-2">
            <Mail className="w-4 h-4 text-blue-400" />
            Submit Formal Investigation Request or Claim
          </h3>
          <p className="text-xs text-slate-300">
            For formal claim submissions or compliance inquiries, reach out directly to Trade Heaven’s legal and operations desk:
          </p>
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <span className="font-mono text-blue-300">help@tradeheaven.net</span>
            <span>•</span>
            <span className="font-mono text-emerald-300">+91 8532934479 (Compliance Desk)</span>
          </div>

          <div className="pt-2 flex flex-wrap gap-2">
            {onOpenContactModal && (
              <button
                onClick={onOpenContactModal}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl transition-colors cursor-pointer"
              >
                Open Compliance Ticket
              </button>
            )}
            <a
              href={OFFICIAL_WHATSAPP_DATA.url}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 bg-[#25D366] hover:bg-[#20bd5a] text-white font-bold text-xs rounded-xl flex items-center gap-1.5 transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>Contact Escalation on WhatsApp</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
