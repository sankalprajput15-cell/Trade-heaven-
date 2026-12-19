import React from 'react';
import {
  ShieldCheck,
  FileText,
  CheckCircle2,
  Layers,
  Scale,
  Mail,
  MessageCircle,
  SearchCheck,
  ArrowRight,
  HelpCircle,
  Building2,
} from 'lucide-react';
import { ActiveView } from '../../types';

export const TRADE_ASSURANCE_FAQS: Array<{ question: string; answer: string }> = [
  {
    question: 'How much does a Trade Heaven Trade Assurance Certificate cost?',
    answer:
      'Trade Heaven Trade Assurance Certificates use custom modular pricing rather than a single fixed rate. Your quote depends on the type of assurance selected, total order value and requested coverage limit, Incoterms, and optional verification or inspection modules. Every client receives a written, itemized quote before making any payment—contact Trade Heaven for assistance and pricing tailored to your transaction.',
  },
  {
    question: "Why doesn't Trade Heaven charge a single flat fee?",
    answer:
      'International B2B transactions differ significantly in risk, volume, and documentation. Bulk commodities, energy or STS (ship-to-ship) deals, and standard wholesale orders require very different levels of KYB/compliance review, inspection coordination, and underwriting. Modular pricing ensures smaller wholesale deals are not overcharged while complex shipments receive the exact coverage they need.',
  },
  {
    question: 'Are third-party fees like bank wires or SGS inspections hidden in the quote?',
    answer:
      "No. Every quote clearly separates Trade Heaven's platform assurance and verification fee from optional third-party costs such as bank wire or LC charges, FX spreads, SGS/Intertek/Bureau Veritas inspection agency fees, or marine cargo insurance.",
  },
  {
    question: 'How are cargo payments settled under a Trade Heaven Trade Assurance Certificate?',
    answer:
      'Trade Heaven is a B2B trade facilitation and verification platform—not a bank or custodial fund holder. All cargo payments are settled directly between buyer and supplier via approved bank-to-bank instruments (SWIFT MT103 / T/T, Documentary Letter of Credit DLC / SBLC, or Documentary Collection D/P / CAD) after agreed SGS, Intertek, or Bureau Veritas inspection and document verification. You can verify any certificate serial number online or via the Live 24/7 WhatsApp Trade Desk at +91 85329 34479 (https://wa.me/918532934479).',
  },
];

export const TRADE_ASSURANCE_FAQ_JSONLD: Record<string, any> = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': 'https://tradeheaven.net/#organization',
      name: 'Trade Heaven',
      alternateName: ['TradeHeaven', 'Trade Heaven B2B', 'tradeheaven.net'],
      url: 'https://tradeheaven.net',
      logo: 'https://tradeheaven.net/logo.png',
      contactPoint: [
        {
          '@type': 'ContactPoint',
          telephone: '+91-85329-34479',
          contactType: 'customer service',
          areaServed: 'Global',
        },
      ],
    },
    {
      '@type': 'WebPage',
      '@id': 'https://tradeheaven.net/trade-assurance#webpage',
      url: 'https://tradeheaven.net/trade-assurance',
      name: 'Trade Heaven Trade Assurance Certificate — Program, Verification & Custom Pricing',
      description:
        'Modular, transaction-specific Trade Assurance Certificates for international B2B buyers and suppliers with transparent custom quotes, itemized fees, and online verification.',
      isPartOf: {
        '@id': 'https://tradeheaven.net/#website',
      },
      publisher: {
        '@id': 'https://tradeheaven.net/#organization',
      },
    },
    {
      '@type': 'FAQPage',
      '@id': 'https://tradeheaven.net/trade-assurance#faq',
      mainEntity: TRADE_ASSURANCE_FAQS.map((item) => ({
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

const PRICING_FACTORS: Array<{ factor: string; details: string }> = [
  {
    factor: 'Type of Assurance',
    details:
      'Supplier/KYB Verification Certificate, Standard Order Protection, or Bulk Commodity / Energy / STS Coverage',
  },
  {
    factor: 'Order Value & Coverage Limit',
    details: 'Total shipment value and requested coverage cap',
  },
  {
    factor: 'Verification & Compliance',
    details:
      'Company/KYB audit, export license & POP document checks, and sanctions/vessel screening',
  },
  {
    factor: 'Inspection & Logistics',
    details:
      'Pre-shipment or dip-test inspection coordination (SGS, Intertek, Bureau Veritas)',
  },
  {
    factor: 'Settlement & Incoterms',
    details:
      'Payment method (Bank-to-Bank SWIFT MT103 / T/T, Documentary Letter of Credit (DLC / SBLC), and Documentary Collection (D/P / CAD)) and delivery terms (EXW, FOB, CIF, VTT/STS)',
  },
];

const COVERAGE_RULES: Array<{
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    title: 'Written Itemized Breakdown',
    description:
      "Every client receives a written, line-by-line quote before payment, separating Trade Heaven's assurance/verification fee from optional third-party costs (inspection agency fees, bank wire/LC charges, FX spreads, or marine cargo insurance).",
    icon: FileText,
  },
  {
    title: 'No Mandatory Bundling',
    description:
      'Clients only pay for the specific assurance modules required for their transaction.',
    icon: Layers,
  },
  {
    title: 'Coverage & Claim Process',
    description:
      'Coverage caps, claim triggers (such as non-shipment or verified SGS/Intertek quality/quantity deviation), Incoterms responsibilities, payout backing, and dispute timelines are specified in writing on each issued certificate.',
    icon: Scale,
  },
];

interface TradeAssuranceProgramPageProps {
  onNavigate: (view: ActiveView | string, params?: Record<string, any>) => void;
}

export const TradeAssuranceProgramPage: React.FC<TradeAssuranceProgramPageProps> = ({
  onNavigate,
}) => {
  return (
    <main className="w-full min-h-screen bg-slate-50 text-slate-900">
      {/* 1. Page Header & Overview */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-5">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-700 bg-blue-50 border border-blue-200 rounded-md px-3 py-1">
            <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0" />
            <span>Buyer &amp; Supplier Protection Program</span>
          </div>

          <h1 className="text-2xl sm:text-4xl font-black text-[#0F294D] tracking-tight leading-tight">
            Trade Heaven Trade Assurance Certificate — Program, Verification &amp; Custom Pricing
          </h1>

          <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-3xl">
            Trade Heaven is a B2B trade facilitation and verification platform—not a bank or custodial
            fund holder—providing modular, transaction-specific Trade Assurance Certificates for
            international B2B buyers and suppliers. All cargo payments settle directly between buyer
            and supplier via approved bank-to-bank instruments (SWIFT MT103 / T/T, DLC, SBLC, or
            CAD) after agreed inspection and document verification, with all program terms publicly
            accessible here without login.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('CONTACT_US')}
              className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-lg bg-[#0F294D] hover:bg-blue-900 text-white text-sm font-bold transition-colors cursor-pointer"
            >
              <Mail className="w-4 h-4 shrink-0" />
              <span>Request Custom Quote</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onNavigate('TRADE_ASSURANCE_CERTIFICATE');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-lg bg-white hover:bg-slate-50 text-[#0F294D] border border-slate-300 text-sm font-bold transition-colors cursor-pointer"
            >
              <SearchCheck className="w-4 h-4 text-blue-700 shrink-0" />
              <span>Verify a Certificate</span>
            </button>
          </div>
        </div>
      </section>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 space-y-10 sm:space-y-12">
        {/* 2. Custom Pricing & Modular Fee Framework (Table) */}
        <section
          aria-labelledby="pricing-framework-heading"
          className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xs space-y-5"
        >
          <div className="space-y-2">
            <h2
              id="pricing-framework-heading"
              className="text-xl sm:text-2xl font-extrabold text-[#0F294D] tracking-tight"
            >
              How Trade Assurance Pricing Works
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Because cross-border B2B deals vary widely in risk, volume, and documentation, Trade
              Assurance fees are custom-quoted on a modular basis rather than charged as a single
              flat rate. Review the five factors used to prepare your transaction-specific quote:
            </p>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left border-collapse min-w-[560px]">
              <thead>
                <tr className="bg-[#0F294D] text-white">
                  <th
                    scope="col"
                    className="py-3.5 px-4 sm:px-5 text-xs sm:text-sm font-bold uppercase tracking-wider w-1/3"
                  >
                    Pricing Factor
                  </th>
                  <th
                    scope="col"
                    className="py-3.5 px-4 sm:px-5 text-xs sm:text-sm font-bold uppercase tracking-wider"
                  >
                    What Determines Your Quote
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {PRICING_FACTORS.map((row, idx) => (
                  <tr
                    key={row.factor}
                    className={idx % 2 === 1 ? 'bg-slate-50/70' : 'bg-white'}
                  >
                    <th
                      scope="row"
                      className="py-4 px-4 sm:px-5 text-sm font-bold text-slate-900 align-top"
                    >
                      {row.factor}
                    </th>
                    <td className="py-4 px-4 sm:px-5 text-sm text-slate-700 leading-relaxed align-top">
                      {row.details}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 3. Transparent Quotes, Coverage & Payout Terms */}
        <section
          aria-labelledby="coverage-rules-heading"
          className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xs space-y-6"
        >
          <div className="space-y-2">
            <h2
              id="coverage-rules-heading"
              className="text-xl sm:text-2xl font-extrabold text-[#0F294D] tracking-tight"
            >
              Itemized Quotes &amp; Coverage Rules
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Every certificate is issued under clear, written terms agreed upon before funds are
              committed.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
            {COVERAGE_RULES.map((rule) => {
              const Icon = rule.icon;
              return (
                <article
                  key={rule.title}
                  className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-2.5 flex flex-col"
                >
                  <div className="w-10 h-10 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5 text-[#0F294D]" />
                  </div>
                  <h3 className="text-base font-bold text-slate-900">{rule.title}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{rule.description}</p>
                </article>
              );
            })}
          </div>

          <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-4 sm:p-5 flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
            <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
              <strong className="text-[#0F294D]">Written Agreement First:</strong> No fees are
              charged until you review and approve your itemized quote covering Trade Heaven
              modules, optional inspection or banking items, and applicable certificate terms.
            </p>
          </div>
        </section>

        {/* 4. Contact Trade Heaven for Assistance & Pricing (CTA Card) */}
        <section
          aria-labelledby="contact-cta-heading"
          className="bg-[#0F294D] text-white rounded-2xl p-6 sm:p-8 shadow-sm border border-blue-900"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-7 space-y-2.5">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-200">
                <Building2 className="w-4 h-4 shrink-0" />
                <span>Senior Trade Desk</span>
              </div>
              <h2
                id="contact-cta-heading"
                className="text-xl sm:text-2xl font-black tracking-tight text-white"
              >
                Contact Trade Heaven for Assistance &amp; Pricing
              </h2>
              <p className="text-sm text-slate-200 leading-relaxed">
                Share your product, order value, and Incoterms with our senior trade managers to
                receive a tailored, written, line-by-line Trade Assurance quote.
              </p>
            </div>

            <div className="lg:col-span-5 flex flex-col gap-3">
              <button
                type="button"
                onClick={() => onNavigate('CONTACT_US')}
                className="w-full h-11 px-5 rounded-lg bg-white hover:bg-slate-100 text-[#0F294D] font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Mail className="w-4 h-4 shrink-0" />
                <span>Open Contact Form</span>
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

        {/* 5. Visible FAQ Section (always rendered in DOM for users & crawlers) */}
        <section
          aria-labelledby="faq-heading"
          className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xs space-y-6"
        >
          <div className="flex items-center gap-2.5">
            <HelpCircle className="w-6 h-6 text-[#0F294D] shrink-0" />
            <h2
              id="faq-heading"
              className="text-xl sm:text-2xl font-extrabold text-[#0F294D] tracking-tight"
            >
              Frequently Asked Questions
            </h2>
          </div>

          <div className="divide-y divide-slate-200">
            {TRADE_ASSURANCE_FAQS.map((faq, idx) => (
              <article key={faq.question} className="py-5 first:pt-1 last:pb-1 space-y-2">
                <h3 className="text-base font-bold text-slate-900">{faq.question}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{faq.answer}</p>
                {idx === 3 && (
                  <div className="pt-2 flex flex-wrap items-center gap-4 text-xs sm:text-sm font-semibold">
                    <button
                      type="button"
                      onClick={() => {
                        onNavigate('TRADE_ASSURANCE_CERTIFICATE');
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="text-blue-700 hover:text-blue-900 underline underline-offset-2 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <SearchCheck className="w-4 h-4 shrink-0" />
                      <span>Open Trade Assurance Certificate Lookup</span>
                    </button>
                    <a
                      href="https://wa.me/918532934479"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-emerald-700 hover:text-emerald-900 underline underline-offset-2 inline-flex items-center gap-1"
                    >
                      <MessageCircle className="w-4 h-4 shrink-0" />
                      <span>Live 24/7 WhatsApp: +91 85329 34479</span>
                    </a>
                  </div>
                )}
              </article>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
};

export default TradeAssuranceProgramPage;
