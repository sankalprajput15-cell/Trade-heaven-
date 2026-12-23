import React from 'react';
import {
  ShieldCheck,
  FileCheck2,
  Building2,
  Scale,
  SearchCheck,
  Landmark,
  CheckCircle2,
  HelpCircle,
  ArrowRight,
  Mail,
  MessageCircle,
  FileText,
} from 'lucide-react';
import { ActiveView } from '../../types';

export const VERIFICATION_STANDARDS_FAQS: Array<{ question: string; answer: string }> = [
  {
    question: 'What does Trade Heaven KYB supplier verification check?',
    answer:
      'Every supplier undergoing Trade Heaven KYB verification submits government incorporation certificates, active tax or VAT/GST/EIN registration numbers, export-import license records, authorized signatory identification, and beneficial ownership disclosures matched against official public registries.',
  },
  {
    question: 'How do SGS, Intertek, and Bureau Veritas inspections work on bulk orders?',
    answer:
      'Before loading cargo at the port of origin, accredited third-party inspectors (SGS, Intertek, or Bureau Veritas) verify physical unit counts, net weight, moisture/grade specifications, packaging integrity, and container loading photos directly against the signed Proforma Invoice.',
  },
  {
    question: 'Does Trade Heaven hold buyer funds in an escrow account?',
    answer:
      'No. Trade Heaven is a B2B trade facilitation and verification platform—not a bank or custodial fund holder. All commercial settlements take place directly bank-to-bank between buyer and supplier via SWIFT MT103 / T/T, Documentary Letter of Credit (DLC / UCP 600), Standby Letter of Credit (SBLC), or Cash Against Documents (CAD / D/P).',
  },
  {
    question: 'How can a US, Canadian, or European buyer verify a supplier’s certificate online?',
    answer:
      'Every issued Trade Assurance and B2B Trust Certificate carries a unique serial identifier that importers can verify in the online Certificate Registry or confirm 24/7 with our compliance desk before opening an L/C or wiring an initial deposit.',
  },
];

export const VERIFICATION_STANDARDS_JSONLD: Record<string, any> = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': 'https://tradeheaven.net/#organization',
      name: 'Trade Heaven',
      legalName: 'TradeHeaven Ecom Solution LLP',
      url: 'https://tradeheaven.net/',
    },
    {
      '@type': 'WebPage',
      '@id': 'https://tradeheaven.net/verification-standards#webpage',
      url: 'https://tradeheaven.net/verification-standards',
      name: 'B2B Supplier Verification Standards & KYB Compliance | Trade Heaven',
      description:
        'How Trade Heaven verifies international manufacturers via KYB corporate audits, SGS/Intertek pre-shipment inspection, and direct bank-to-bank SWIFT/DLC settlement standards.',
      isPartOf: { '@id': 'https://tradeheaven.net/#website' },
      publisher: { '@id': 'https://tradeheaven.net/#organization' },
    },
    {
      '@type': 'FAQPage',
      '@id': 'https://tradeheaven.net/verification-standards#faq',
      mainEntity: VERIFICATION_STANDARDS_FAQS.map((item) => ({
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: item.answer,
        },
      })),
    },
  ],
};

const AUDIT_STAGES: Array<{ stage: string; scope: string; verificationSource: string }> = [
  {
    stage: 'Stage 1: Corporate & Legal Entity (KYB)',
    scope: 'Certificate of incorporation, active operational status, MCA / Secretary of State / Companies House filing, and beneficial ownership.',
    verificationSource: 'Official government corporate & tax registries (EIN, GST, IEC, VAT, EORI)',
  },
  {
    stage: 'Stage 2: Export Licensing & Sanctions Screening',
    scope: 'Authorized exporter registration, HS classification alignment, OFAC / EU / UN sanctions & PEP screening of company officers.',
    verificationSource: 'National customs databases & international sanctions lists',
  },
  {
    stage: 'Stage 3: Factory Capability & Quality Systems',
    scope: 'Machinery lines, monthly output capacity, ISO 9001 / HACCP / CE / FDA Food Facility Registration documentation review.',
    verificationSource: 'On-site factory walkthrough, utility records, and accredited lab certificates',
  },
  {
    stage: 'Stage 4: Pre-Shipment Cargo & Document Control',
    scope: 'Independent lot sampling, quantity/weight verification, container seal confirmation, and Bill of Lading compliance check.',
    verificationSource: 'SGS, Intertek, or Bureau Veritas inspection certificates prior to SWIFT/L/C settlement',
  },
];

const SETTLEMENT_METHODS: Array<{
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    title: 'Documentary Letter of Credit (DLC / MT700)',
    description:
      'Governed by ICC UCP 600 rules. Funds settle bank-to-bank only when the exporter presents compliant shipping bills of lading and third-party SGS/Intertek inspection certificates.',
    icon: Landmark,
  },
  {
    title: 'Direct Bank-to-Bank SWIFT MT103 / T/T',
    description:
      'Structured milestone wires directly between buyer and verified supplier corporate bank accounts, verified against beneficiary legal registration before dispatch.',
    icon: FileCheck2,
  },
  {
    title: 'Documentary Collection (CAD / D/P) & SBLC',
    description:
      'Bank-mediated release of title documents against payment or Standby Letter of Credit credit enhancement for recurring container supply contracts.',
    icon: Scale,
  },
];

interface VerificationStandardsPageProps {
  onNavigate: (view: ActiveView | string, params?: Record<string, any>) => void;
}

export const VerificationStandardsPage: React.FC<VerificationStandardsPageProps> = ({
  onNavigate,
}) => {
  return (
    <main className="w-full min-h-screen bg-slate-50 text-slate-900">
      {/* 1. Page Header & Overview */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-5">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-700 bg-blue-50 border border-blue-200 rounded-md px-3 py-1">
            <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0" />
            <span>Global Counterparty Due Diligence Framework</span>
          </div>

          <h1 className="text-2xl sm:text-4xl font-black text-[#0F294D] tracking-tight leading-tight">
            Trade Heaven Supplier Verification Standards, KYB Audits &amp; Bank Settlement Protocol
          </h1>

          <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-3xl">
            Operated by TradeHeaven Ecom Solution LLP, Trade Heaven is a B2B trade facilitation and
            verification platform—not a bank or custodial fund holder. Every verified exporter and
            institutional importer on our network is screened through a four-stage KYB legal audit,
            factory capability verification, and optional SGS, Intertek, or Bureau Veritas cargo
            inspection supporting direct bank-to-bank settlement (SWIFT MT103 / T/T, DLC, SBLC, and CAD).
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                onNavigate('TRADE_ASSURANCE_CERTIFICATE');
                if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-lg bg-[#0F294D] hover:bg-blue-900 text-white text-sm font-bold transition-colors cursor-pointer"
            >
              <SearchCheck className="w-4 h-4 shrink-0" />
              <span>Verify a Certificate Serial</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onNavigate('SUPPLIERS_DIRECTORY');
                if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-lg bg-white hover:bg-slate-50 text-[#0F294D] border border-slate-300 text-sm font-bold transition-colors cursor-pointer"
            >
              <Building2 className="w-4 h-4 text-blue-700 shrink-0" />
              <span>Browse Verified Suppliers</span>
            </button>
          </div>
        </div>
      </section>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 space-y-10 sm:space-y-12">
        {/* 2. Four-Stage Verification Matrix */}
        <section
          aria-labelledby="verification-stages-heading"
          className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xs space-y-5"
        >
          <div className="space-y-2">
            <h2
              id="verification-stages-heading"
              className="text-xl sm:text-2xl font-extrabold text-[#0F294D] tracking-tight"
            >
              Four-Stage KYB &amp; Pre-Shipment Inspection Protocol
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Before a manufacturer receives verified status or participates in institutional RFQs for
              US, Canadian, or European trade corridors, our compliance desk reviews all four tiers below:
            </p>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left border-collapse min-w-[580px]">
              <thead>
                <tr className="bg-[#0F294D] text-white">
                  <th scope="col" className="py-3.5 px-4 sm:px-5 text-xs sm:text-sm font-bold uppercase tracking-wider w-1/3">
                    Verification Stage
                  </th>
                  <th scope="col" className="py-3.5 px-4 sm:px-5 text-xs sm:text-sm font-bold uppercase tracking-wider">
                    Documents &amp; Operational Checks
                  </th>
                  <th scope="col" className="py-3.5 px-4 sm:px-5 text-xs sm:text-sm font-bold uppercase tracking-wider w-1/3">
                    Primary Evidence Source
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {AUDIT_STAGES.map((row, idx) => (
                  <tr key={row.stage} className={idx % 2 === 1 ? 'bg-slate-50/70' : 'bg-white'}>
                    <th scope="row" className="py-4 px-4 sm:px-5 text-sm font-bold text-slate-900 align-top">
                      {row.stage}
                    </th>
                    <td className="py-4 px-4 sm:px-5 text-sm text-slate-700 leading-relaxed align-top">
                      {row.scope}
                    </td>
                    <td className="py-4 px-4 sm:px-5 text-sm text-slate-600 leading-relaxed align-top">
                      {row.verificationSource}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 3. Bank-to-Bank Settlement Standards */}
        <section
          aria-labelledby="settlement-standards-heading"
          className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xs space-y-6"
        >
          <div className="space-y-2">
            <h2
              id="settlement-standards-heading"
              className="text-xl sm:text-2xl font-extrabold text-[#0F294D] tracking-tight"
            >
              Supported Direct Bank-to-Bank Trade Settlement Instruments
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Every cross-border order settles through regulated commercial banking channels rather than
              informal wallets or unverified intermediary accounts.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
            {SETTLEMENT_METHODS.map((method) => {
              const Icon = method.icon;
              return (
                <article
                  key={method.title}
                  className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-2.5 flex flex-col"
                >
                  <div className="w-10 h-10 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5 text-[#0F294D]" />
                  </div>
                  <h3 className="text-base font-bold text-slate-900">{method.title}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{method.description}</p>
                </article>
              );
            })}
          </div>

          <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-4 sm:p-5 flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
            <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
              <strong className="text-[#0F294D]">Zero Custodial Fund Holding:</strong> Trade Heaven
              verifies corporate identities, facilitates RFQs, and coordinates third-party cargo
              inspections while keeping 100% of commercial invoice funds within licensed buyer and
              supplier banking institutions.
            </p>
          </div>
        </section>

        {/* 4. CTA Card */}
        <section
          aria-labelledby="verification-cta-heading"
          className="bg-[#0F294D] text-white rounded-2xl p-6 sm:p-8 shadow-sm border border-blue-900"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-7 space-y-2.5">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-200">
                <FileText className="w-4 h-4 shrink-0" />
                <span>Compliance &amp; Inspection Desk</span>
              </div>
              <h2
                id="verification-cta-heading"
                className="text-xl sm:text-2xl font-black tracking-tight text-white"
              >
                Request Supplier Due Diligence or Pre-Shipment SGS Audit
              </h2>
              <p className="text-sm text-slate-200 leading-relaxed">
                Need a 7-day B2B Trust Certificate check on an overseas exporter before issuing a
                SWIFT wire or Documentary Letter of Credit? Reach our compliance desk directly.
              </p>
            </div>
            <div className="lg:col-span-5 flex flex-col gap-3">
              <button
                type="button"
                onClick={() => onNavigate('B2B_TRUST_CERTIFICATE')}
                className="w-full h-11 px-5 rounded-lg bg-white hover:bg-slate-100 text-[#0F294D] font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>Apply / Check B2B Trust Certificate</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
              <a
                href="https://wa.me/918532934479"
                target="_blank"
                rel="noopener noreferrer"
                className="w-full h-11 px-5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>WhatsApp Trade Desk: +91 85329 34479</span>
              </a>
            </div>
          </div>
        </section>

        {/* 5. Visible FAQ Section */}
        <section
          aria-labelledby="verification-faq-heading"
          className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xs space-y-6"
        >
          <div className="flex items-center gap-2.5">
            <HelpCircle className="w-6 h-6 text-[#0F294D] shrink-0" />
            <h2
              id="verification-faq-heading"
              className="text-xl sm:text-2xl font-extrabold text-[#0F294D] tracking-tight"
            >
              Verification &amp; Compliance Frequently Asked Questions
            </h2>
          </div>

          <div className="divide-y divide-slate-200">
            {VERIFICATION_STANDARDS_FAQS.map((faq) => (
              <article key={faq.question} className="py-5 first:pt-1 last:pb-1 space-y-2">
                <h3 className="text-base font-bold text-slate-900">{faq.question}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{faq.answer}</p>
              </article>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
};

export default VerificationStandardsPage;
