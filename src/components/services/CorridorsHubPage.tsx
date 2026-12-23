import React from 'react';
import {
  Globe2,
  Ship,
  ShieldCheck,
  CheckCircle2,
  HelpCircle,
  ArrowRight,
  FileText,
  Scale,
  Landmark,
} from 'lucide-react';
import { ActiveView } from '../../types';

export const CORRIDORS_FAQS: Array<{ question: string; answer: string }> = [
  {
    question: 'What is US Customs ISF 10+2 and when must a US wholesale importer file it?',
    answer:
      'Importer Security Filing (ISF 10+2) is mandatory under 19 CFR Part 149 for ocean vessel cargo destined for US ports. Ten importer data elements (including manufacturer name, seller, buyer, HTSUS 6-digit codes, and container stuffing location) must be transmitted electronically to CBP at least 24 hours before cargo is laden onto the vessel at the foreign port.',
  },
  {
    question: 'When should US, Canadian, or European importers pick FOB vs. CIF vs. DDP?',
    answer:
      'Experienced container importers with direct freight forwarder contracts usually choose FOB so they control ocean carrier rates and destination demurrage free-time. First-time or single-container trial shipments often opt for CIF (with Institute Cargo Clauses A all-risk insurance specified) or DDP when the exporter has an established US/EU customs broker.',
  },
  {
    question: 'How does Trade Heaven compare to Alibaba, ThomasNet, or Kompass for US sourcing?',
    answer:
      'Alibaba focuses heavily on self-service retail/small-parcel e-commerce, ThomasNet concentrates on domestic North American industrial listings, and Kompass serves as a static company directory. Trade Heaven combines KYB-verified cross-border manufacturers, active RFQs filtered for current demand (<60 days), pre-shipment SGS/Intertek inspection workflows, and direct bank-to-bank settlement coordination (SWIFT MT103 / DLC / SBLC / CAD).',
  },
  {
    question: 'Does Trade Heaven hold funds in escrow or charge flat-percentage custody fees?',
    answer:
      'No. Trade Heaven is a B2B trade facilitation and verification platform—not a bank or custodial fund holder. Buyers and suppliers settle directly through licensed banks via SWIFT MT103 / T/T, Documentary Letters of Credit (DLC / UCP 600), SBLC, or CAD after verified inspection.',
  },
];

export const CORRIDORS_FAQ_JSONLD: Record<string, any> = {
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
      '@id': 'https://tradeheaven.net/corridors#webpage',
      url: 'https://tradeheaven.net/corridors',
      name: 'US, Canada & Europe Trade Corridors, Incoterms & ISF 10+2 Guides | Trade Heaven',
      description:
        'Cross-border B2B trade corridors guide covering FOB vs CIF vs DDP Incoterms, US CBP ISF 10+2 rules, platform comparison vs Alibaba/ThomasNet/Kompass, and bank-to-bank settlement.',
      isPartOf: { '@id': 'https://tradeheaven.net/#website' },
      publisher: { '@id': 'https://tradeheaven.net/#organization' },
    },
    {
      '@type': 'FAQPage',
      '@id': 'https://tradeheaven.net/corridors#faq',
      mainEntity: CORRIDORS_FAQS.map((item) => ({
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

const INCOTERMS_COMPARISON = [
  {
    term: 'FOB (Free On Board)',
    riskPoint: 'On board vessel at origin port',
    oceanFreight: 'Buyer nominates carrier & pays ocean freight',
    customsClearance: 'Seller clears export; buyer clears US/CA/EU import',
    bestFor: 'FCL wholesale buyers seeking freight rate control and 14–21 free demurrage days',
  },
  {
    term: 'CIF (Cost, Insurance & Freight)',
    riskPoint: 'On board vessel at origin port',
    oceanFreight: 'Seller books carrier & pays main ocean freight + min. Clause C insurance',
    customsClearance: 'Seller clears export; buyer handles US ISF 10+2 / CARM / EU ICS2 & import duty',
    bestFor: 'Single-shipment bulk buyers preferring all-in port-of-destination freight quotes',
  },
  {
    term: 'DDP (Delivered Duty Paid)',
    riskPoint: 'At buyer’s named US / EU warehouse',
    oceanFreight: 'Seller manages door-to-door carriage, customs bond & import tariffs',
    customsClearance: 'Seller acts as or appoints licensed Importer of Record (check CBP compliance)',
    bestFor: 'Turnkey domestic distribution where seller holds established foreign importer registration',
  },
];

const PLATFORM_COMPARISON = [
  {
    dimension: 'Primary Scope',
    tradeHeaven: 'Cross-border B2B wholesale & commodity corridors (US, CA, EU, MENA, APAC)',
    alibaba: 'High-volume global e-commerce & small-to-bulk trader directory',
    thomasNet: 'Primarily North American domestic industrial manufacturing',
    kompass: 'Static international B2B business directory',
  },
  {
    dimension: 'Supplier & Listing Hygiene',
    tradeHeaven: '4-stage KYB check + 60-day active RFQ & catalog freshness enforcement',
    alibaba: 'Mixed manufacturer & trading company tiers; self-managed listings',
    thomasNet: 'US/Canada company registration validation',
    kompass: 'Directory profile lookup with limited transaction workflow',
  },
  {
    dimension: 'Inspection & Settlement Model',
    tradeHeaven: 'Direct Bank-to-Bank (SWIFT MT103 / DLC / SBLC / CAD) + SGS/Intertek inspection support',
    alibaba: 'Online Trade Assurance marketplace checkout for eligible SKUs',
    thomasNet: 'Direct offline buyer-supplier contracting',
    kompass: 'Lead contact lookup only',
  },
  {
    dimension: 'US / EU Trade Readiness',
    tradeHeaven: 'Built-in Incoterms calculator, US wholesale category playbooks, FDA/CARM/CBAM/ISF guides',
    alibaba: 'General logistics add-ons for parcel/LCL',
    thomasNet: 'Domestic US focus; minimal import customs guidance',
    kompass: 'No import compliance tooling',
  },
];

interface CorridorsHubPageProps {
  onNavigate: (view: ActiveView | string, params?: Record<string, any>) => void;
  onOpenCreateRfq: () => void;
}

export const CorridorsHubPage: React.FC<CorridorsHubPageProps> = ({
  onNavigate,
  onOpenCreateRfq,
}) => {
  return (
    <main className="w-full min-h-screen bg-slate-50 text-slate-900">
      {/* Header Banner */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-5">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-700 bg-blue-50 border border-blue-200 rounded-md px-3 py-1">
            <Ship className="w-4 h-4 text-blue-600 shrink-0" />
            <span>US, Canada &amp; European Import Corridor Playbook</span>
          </div>

          <h1 className="text-2xl sm:text-4xl font-black text-[#0F294D] tracking-tight leading-tight">
            Global Trade Corridors, Incoterms 2020 Matrix &amp; US Customs ISF 10+2 Guide
          </h1>

          <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-3xl">
            Structured execution guidance for US, Canadian, and European wholesale importers sourcing
            directly from verified overseas factories—covering FOB vs. CIF vs. DDP contracts, ISF 10+2
            deadlines, direct bank-to-bank settlement, and B2B sourcing platform comparisons.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('INCOTERMS_CALCULATOR')}
              className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-lg bg-[#0F294D] hover:bg-blue-900 text-white text-sm font-bold transition-colors cursor-pointer"
            >
              <Scale className="w-4 h-4 shrink-0" />
              <span>Open Incoterms 2020 Calculator</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('US_WHOLESALE_HUB')}
              className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-lg bg-white hover:bg-slate-50 text-[#0F294D] border border-slate-300 text-sm font-bold transition-colors cursor-pointer"
            >
              <Globe2 className="w-4 h-4 text-blue-700 shrink-0" />
              <span>Explore US Wholesale Directories</span>
            </button>
          </div>
        </div>
      </section>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 space-y-10 sm:space-y-12">
        {/* 1. Incoterms 2020 Comparison Table */}
        <section className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xs space-y-5">
          <div className="space-y-2">
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#0F294D] tracking-tight">
              FOB vs. CIF vs. DDP — Cost &amp; Risk Transfer for Container Importers
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Match your purchase order contract terms to your freight forwarding setup and customs
              broker coverage before issuing bank instruments.
            </p>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left border-collapse min-w-[640px]">
              <thead>
                <tr className="bg-[#0F294D] text-white">
                  <th scope="col" className="py-3.5 px-4 text-xs sm:text-sm font-bold uppercase">Incoterm</th>
                  <th scope="col" className="py-3.5 px-4 text-xs sm:text-sm font-bold uppercase">Risk Transfer</th>
                  <th scope="col" className="py-3.5 px-4 text-xs sm:text-sm font-bold uppercase">Ocean Freight &amp; Insurance</th>
                  <th scope="col" className="py-3.5 px-4 text-xs sm:text-sm font-bold uppercase">Recommended Use Case</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {INCOTERMS_COMPARISON.map((row, idx) => (
                  <tr key={row.term} className={idx % 2 === 1 ? 'bg-slate-50/70' : 'bg-white'}>
                    <th scope="row" className="py-4 px-4 text-sm font-bold text-slate-900 align-top">
                      {row.term}
                    </th>
                    <td className="py-4 px-4 text-sm text-slate-700 align-top">{row.riskPoint}</td>
                    <td className="py-4 px-4 text-sm text-slate-700 align-top">
                      <div>{row.oceanFreight}</div>
                      <div className="text-xs text-slate-500 mt-1">{row.customsClearance}</div>
                    </td>
                    <td className="py-4 px-4 text-sm text-slate-700 align-top">{row.bestFor}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 2. US Customs ISF 10+2 & Importer Checklist */}
        <section className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xs space-y-5">
          <div className="space-y-2">
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#0F294D] tracking-tight">
              US Customs ISF 10+2 &amp; Commercial Importer Clearance Checklist
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Ocean shipments arriving at US ports (Los Angeles, Long Beach, Newark, Savannah, Houston)
              must have an accepted ISF 10+2 filing 24 hours prior to foreign port vessel loading to
              avoid CBP liquidated damage penalties ($5,000 per violation).
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[
              'Confirm Supplier / Manufacturer corporate name & street address on Proforma Invoice',
              'Obtain accurate 6-digit to 10-digit HTSUS classification codes per SKU',
              'Collect Container Stuffing Location & Consolidator (Stuffer) corporate details',
              'Transmit Importer of Record EIN / CBP-assigned number & active Customs Surety Bond',
              'Verify Country of Origin per substantial transformation rules (19 CFR 134)',
              'Align Bill of Lading house/master AMS numbers with US customs broker 72h pre-sailing',
            ].map((item) => (
              <div
                key={item}
                className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex items-start gap-2.5 text-sm text-slate-700"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </section>

        {/* 3. Objective B2B Platform Comparison */}
        <section className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xs space-y-5">
          <div className="space-y-2">
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#0F294D] tracking-tight">
              B2B Wholesale Sourcing Platforms: Trade Heaven vs. Alibaba, ThomasNet &amp; Kompass
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Factual overview of architectural focus across major B2B sourcing platforms for US and
              international procurement officers.
            </p>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left border-collapse min-w-[700px]">
              <thead>
                <tr className="bg-[#0F294D] text-white">
                  <th scope="col" className="py-3.5 px-4 text-xs font-bold uppercase">Dimension</th>
                  <th scope="col" className="py-3.5 px-4 text-xs font-bold uppercase">Trade Heaven</th>
                  <th scope="col" className="py-3.5 px-4 text-xs font-bold uppercase">Alibaba</th>
                  <th scope="col" className="py-3.5 px-4 text-xs font-bold uppercase">ThomasNet</th>
                  <th scope="col" className="py-3.5 px-4 text-xs font-bold uppercase">Kompass</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {PLATFORM_COMPARISON.map((row, idx) => (
                  <tr key={row.dimension} className={idx % 2 === 1 ? 'bg-slate-50/70' : 'bg-white'}>
                    <th scope="row" className="py-4 px-4 text-xs sm:text-sm font-bold text-slate-900 align-top">
                      {row.dimension}
                    </th>
                    <td className="py-4 px-4 text-xs sm:text-sm text-[#0F294D] font-semibold align-top">
                      {row.tradeHeaven}
                    </td>
                    <td className="py-4 px-4 text-xs sm:text-sm text-slate-600 align-top">{row.alibaba}</td>
                    <td className="py-4 px-4 text-xs sm:text-sm text-slate-600 align-top">{row.thomasNet}</td>
                    <td className="py-4 px-4 text-xs sm:text-sm text-slate-600 align-top">{row.kompass}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 4. CTA Card */}
        <section className="bg-[#0F294D] text-white rounded-2xl p-6 sm:p-8 shadow-sm border border-blue-900">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-8 space-y-2">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-200">
                <Landmark className="w-4 h-4 shrink-0" />
                <span>Verified Counterparty Matchmaking</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-black tracking-tight">
                Launch Your US, Canadian, or European Sourcing RFQ
              </h2>
              <p className="text-sm text-slate-200 leading-relaxed">
                Receive direct factory quotations with Incoterms breakdown, lead time, and pre-shipment
                SGS inspection options—settled bank-to-bank via SWIFT MT103, DLC, SBLC, or CAD.
              </p>
            </div>
            <div className="lg:col-span-4 flex flex-col gap-3">
              <button
                type="button"
                onClick={onOpenCreateRfq}
                className="w-full h-11 px-5 rounded-lg bg-white hover:bg-slate-100 text-[#0F294D] font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <FileText className="w-4 h-4 shrink-0" />
                <span>Post Buying Requirement</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            </div>
          </div>
        </section>

        {/* 5. Structured Q&A Section */}
        <section
          aria-labelledby="corridors-faq-heading"
          className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xs space-y-6"
        >
          <div className="flex items-center gap-2.5">
            <HelpCircle className="w-6 h-6 text-[#0F294D] shrink-0" />
            <h2
              id="corridors-faq-heading"
              className="text-xl sm:text-2xl font-extrabold text-[#0F294D] tracking-tight"
            >
              Cross-Border Corridor Frequently Asked Questions
            </h2>
          </div>

          <div className="divide-y divide-slate-200">
            {CORRIDORS_FAQS.map((faq) => (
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

export default CorridorsHubPage;
