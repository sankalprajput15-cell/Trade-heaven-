import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Building2,
  Check,
  ChevronDown,
  FileText,
  Globe,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useSiteCms } from '../../context/SiteCmsContext';
import {
  DEFAULT_PREMIUM_BROCHURES,
  DEFAULT_PREMIUM_FAQS,
  DEFAULT_PREMIUM_FEATURES_ORDER,
  DEFAULT_PREMIUM_METRICS,
  DEFAULT_PREMIUM_PLANS,
  DEFAULT_PREMIUM_PRINCIPLES,
  DEFAULT_PREMIUM_VALUE_CARDS,
  PremiumBrochureItem,
  PremiumFaqItem,
  PremiumMetricItem,
  PremiumPlanTier,
  PremiumPrincipleItem,
  PremiumValueCard,
  sanitizeCmsUrl,
} from '../../services/cmsService';
import { CmsDynamicZone, CmsText } from '../cms/LiveEditablePrimitives';
import { VideoTestimonialsSection } from './VideoTestimonialsSection';

interface PremiumServicesPageProps {
  onNavigate?: (view: any, params?: Record<string, any>) => void;
  onOpenPaymentCheckout?: (plan: any) => void;
}

export const PremiumServicesPage: React.FC<PremiumServicesPageProps> = ({
  onNavigate,
  onOpenPaymentCheckout,
}) => {
  const { getJson } = useSiteCms();
  const [currency, setCurrency] = useState<'USD' | 'INR'>('USD');
  const [selectedPlan, setSelectedPlan] = useState<PremiumPlanTier | null>(null);
  const [openFaqId, setOpenFaqId] = useState<string>('f1');

  const metrics = useMemo(
    () => getJson<PremiumMetricItem[]>('premium.metrics', DEFAULT_PREMIUM_METRICS),
    [getJson]
  );
  const plans = useMemo(
    () => getJson<PremiumPlanTier[]>('premium.plans', DEFAULT_PREMIUM_PLANS),
    [getJson]
  );
  const principles = useMemo(
    () => getJson<PremiumPrincipleItem[]>('premium.principles', DEFAULT_PREMIUM_PRINCIPLES),
    [getJson]
  );
  const valueCards = useMemo(
    () => getJson<PremiumValueCard[]>('premium.valueCards', DEFAULT_PREMIUM_VALUE_CARDS),
    [getJson]
  );
  const brochures = useMemo(
    () => getJson<PremiumBrochureItem[]>('premium.brochures', DEFAULT_PREMIUM_BROCHURES),
    [getJson]
  );
  const faqs = useMemo(
    () => getJson<PremiumFaqItem[]>('premium.faqs', DEFAULT_PREMIUM_FAQS),
    [getJson]
  );

  const openInquiryDrawer = (planName?: string) => {
    window.dispatchEvent(
      new CustomEvent('th_open_quick_inquiry_drawer', {
        detail: {
          subject: planName
            ? `Premium Membership Inquiry: ${planName}`
            : 'Register Your Company — Premium Membership',
          inquiryType: 'Membership Inquiry',
          planName: planName || '',
        },
      })
    );
  };

  const formatPrice = (plan: PremiumPlanTier) =>
    currency === 'USD'
      ? `$${Number(plan.usdPrice || 0).toLocaleString('en-US')}`
      : `₹${Number(plan.inrPrice || 0).toLocaleString('en-IN')}`;

  return (
    <div className="bg-slate-50 min-h-screen">
      {/* Executive Hero */}
      <section className="relative bg-slate-950 text-white pt-14 pb-24">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-8 space-y-5">
            <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-amber-400">
              <ShieldCheck className="w-4 h-4" />
              Trade Heaven Verified Exporter Program
            </span>
            <CmsText
              cmsKey="premium.hero.title"
              pageKey="premium-services"
              defaultValue="Scale Your Export Business with Verified Global Buyers"
              as="h1"
              className="text-3xl sm:text-5xl font-bold tracking-tight leading-tight"
            />
            <CmsText
              cmsKey="premium.hero.subtitle"
              pageKey="premium-services"
              defaultValue="Launch a dedicated SEO storefront, unlock curated container-level buy leads, publish compliance PDFs, and reach wholesale procurement teams in over 140 countries."
              as="p"
              className="text-base sm:text-lg text-slate-300 max-w-2xl leading-relaxed"
            />
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => openInquiryDrawer()}
                className="inline-flex items-center gap-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm px-6 py-3 cursor-pointer transition-colors"
              >
                <span>Register Your Company</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <a
                href="#comparison-matrix"
                className="inline-flex items-center gap-2 rounded-lg border border-slate-700 hover:border-slate-500 text-white font-semibold text-sm px-6 py-3 transition-colors"
              >
                Compare Plans
              </a>
            </div>
          </div>

          <div className="lg:col-span-4 rounded-2xl border border-slate-800 bg-slate-900/90 p-6 space-y-4">
            <div className="text-xs font-bold uppercase tracking-wider text-amber-400">
              Included with Verification
            </div>
            <ul className="space-y-2.5 text-sm text-slate-200">
              <li className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>Dedicated SEO company storefront (/company/slug)</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>Direct buyer lead routing with Admin fallback protection</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>PDF catalogues, SOP procedures & inspection vault</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>Zero commission on closed B2B export orders</span>
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* Floating Trust Metrics Bar */}
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 -mt-12 relative z-10">
        <div className="rounded-2xl border border-slate-200 bg-white shadow-lg grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
          {metrics.map(m => (
            <div key={m.id} className="p-5 sm:p-6 text-center">
              <div className="text-2xl sm:text-3xl font-bold text-slate-900">{m.value}</div>
              <div className="text-xs sm:text-sm font-semibold text-slate-700 mt-1">{m.label}</div>
              {m.sublabel && <div className="text-xs text-slate-500 mt-0.5">{m.sublabel}</div>}
            </div>
          ))}
        </div>
      </div>

      {/* Sticky Right-Edge CTA (Desktop) */}
      <button
        type="button"
        onClick={() => openInquiryDrawer()}
        className="hidden xl:flex fixed right-0 top-1/2 -translate-y-1/2 z-40 items-center gap-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs tracking-wider uppercase px-3 py-4 rounded-l-lg shadow-lg cursor-pointer"
        style={{ writingMode: 'vertical-rl' }}
      >
        Register Your Company
      </button>

      {/* Membership Comparison Matrix */}
      <section id="comparison-matrix" className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <CmsText
              cmsKey="premium.plans.heading"
              pageKey="premium-services"
              defaultValue="Membership Plans & Feature Comparison"
              as="h2"
              className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight"
            />
            <p className="text-sm sm:text-base text-slate-600">
              Transparent annual pricing tailored for wholesale suppliers, manufacturers, and enterprise trading houses.
            </p>
          </div>
          <div className="inline-flex rounded-lg border border-slate-300 bg-white p-1 self-start">
            <button
              type="button"
              onClick={() => setCurrency('USD')}
              className={`px-4 py-1.5 rounded-md text-xs font-bold cursor-pointer ${
                currency === 'USD' ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              USD ($)
            </button>
            <button
              type="button"
              onClick={() => setCurrency('INR')}
              className={`px-4 py-1.5 rounded-md text-xs font-bold cursor-pointer ${
                currency === 'INR' ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              INR (₹)
            </button>
          </div>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full min-w-[760px] text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50">
                <th className="sticky left-0 z-10 bg-slate-50 p-4 text-xs font-bold uppercase tracking-wider text-slate-600 w-64">
                  Plan Features
                </th>
                {plans.map(plan => (
                  <th
                    key={plan.id}
                    className={`p-5 align-top ${plan.highlight ? 'bg-amber-50/80 border-x border-amber-200' : ''}`}
                  >
                    <div className="space-y-1.5">
                      {plan.badge && (
                        <span className="inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-amber-500 text-slate-950">
                          {plan.badge}
                        </span>
                      )}
                      <div className="text-base font-bold text-slate-900">{plan.name}</div>
                      <div className="flex items-baseline gap-1">
                        <span className="text-2xl font-bold text-slate-900">{formatPrice(plan)}</span>
                        <span className="text-xs font-medium text-slate-500">{plan.billingCycle}</span>
                      </div>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {DEFAULT_PREMIUM_FEATURES_ORDER.map(feat => (
                <tr key={feat.key} className="hover:bg-slate-50/60">
                  <td className="sticky left-0 z-10 bg-white p-4 font-medium text-slate-700">
                    {feat.label}
                  </td>
                  {plans.map(plan => {
                    const val = plan.features?.[feat.key];
                    return (
                      <td
                        key={`${plan.id}-${feat.key}`}
                        className={`p-4 text-slate-800 ${plan.highlight ? 'bg-amber-50/40 border-x border-amber-100' : ''}`}
                      >
                        {typeof val === 'boolean' ? (
                          val ? (
                            <Check className="w-4 h-4 text-emerald-600" />
                          ) : (
                            <span className="text-slate-400">—</span>
                          )
                        ) : (
                          <span className="font-medium">{String(val || '—')}</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
              <tr>
                <td className="sticky left-0 z-10 bg-slate-50 p-4 font-semibold text-slate-700">
                  Actions
                </td>
                {plans.map(plan => (
                  <td
                    key={`${plan.id}-cta`}
                    className={`p-4 ${plan.highlight ? 'bg-amber-50/60 border-x border-amber-200' : 'bg-slate-50'}`}
                  >
                    <div className="flex flex-col gap-2">
                      <button
                        type="button"
                        onClick={() => openInquiryDrawer(plan.name)}
                        className={`w-full rounded-lg px-3 py-2 text-xs font-bold cursor-pointer transition-colors ${
                          plan.highlight
                            ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                            : 'bg-slate-900 hover:bg-slate-800 text-white'
                        }`}
                      >
                        {plan.ctaLabel || 'Apply Now'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedPlan(plan)}
                        className="w-full rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 px-3 py-1.5 text-xs font-semibold cursor-pointer"
                      >
                        View Details
                      </button>
                    </div>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>

        {/* Brochures Row */}
        <div className="grid sm:grid-cols-3 gap-4 pt-2">
          {brochures.map(b => (
            <a
              key={b.id}
              href={sanitizeCmsUrl(b.fileUrl) || '#'}
              className="rounded-xl border border-slate-200 bg-white hover:border-amber-500 p-5 flex items-start gap-3 transition-colors"
            >
              <FileText className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="text-sm font-bold text-slate-900">{b.title}</div>
                <p className="text-xs text-slate-600">{b.description}</p>
                <span className="inline-block text-[11px] font-semibold text-amber-700 pt-1">
                  {b.sizeLabel} →
                </span>
              </div>
            </a>
          ))}
        </div>
      </section>

      {/* 4 Operating Principles Dark Band */}
      <section className="bg-slate-950 text-white py-16">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="max-w-2xl space-y-2">
            <span className="text-xs font-bold uppercase tracking-widest text-amber-400">
              How Trade Heaven Works
            </span>
            <CmsText
              cmsKey="premium.principles.heading"
              pageKey="premium-services"
              defaultValue="Built Around Verified Commercial Trade"
              as="h2"
              className="text-2xl sm:text-3xl font-bold tracking-tight"
            />
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {principles.map((pr, idx) => (
              <div key={pr.id} className="rounded-xl border border-slate-800 bg-slate-900 p-6 space-y-3">
                <div className="text-xs font-bold text-amber-400">0{idx + 1}</div>
                <h3 className="text-base font-bold">{pr.title}</h3>
                <p className="text-sm text-slate-300 leading-relaxed">{pr.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3 Hover-Elevated Value Cards */}
      <section className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid md:grid-cols-3 gap-6">
          {valueCards.map((card, idx) => {
            const Icon = idx === 0 ? Building2 : idx === 1 ? Globe : ShieldCheck;
            return (
              <div
                key={card.id}
                className="rounded-2xl border border-slate-200 bg-white p-7 space-y-4 transition-all hover:-translate-y-1 hover:shadow-md"
              >
                <div className="w-11 h-11 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-bold text-slate-900">{card.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{card.description}</p>
                <a
                  href={sanitizeCmsUrl(card.ctaHref) || '#'}
                  onClick={e => {
                    if (onNavigate && card.ctaHref === '/suppliers') {
                      e.preventDefault();
                      onNavigate('SUPPLIERS');
                    } else if (onNavigate && card.ctaHref === '/buy-leads') {
                      e.preventDefault();
                      onNavigate('BUY_LEADS');
                    } else if (onNavigate && card.ctaHref === '/trade-assurance') {
                      e.preventDefault();
                      onNavigate('TRADE_ASSURANCE');
                    }
                  }}
                  className="inline-flex items-center gap-1.5 text-sm font-bold text-amber-700 hover:text-amber-800"
                >
                  <span>{card.ctaLabel}</span>
                  <ArrowRight className="w-4 h-4" />
                </a>
              </div>
            );
          })}
        </div>
      </section>

      {/* Embedded Client Video Stories */}
      <VideoTestimonialsSection
        includeOrganizationSchema
        onBrowseAllClick={onNavigate ? () => onNavigate('SUCCESS_STORIES') : undefined}
      />

      {/* Live CMS Dynamic Zone */}
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <CmsDynamicZone pageKey="premium-services" zoneKey="main" />
      </div>

      {/* 2-Column FAQ Accordion */}
      <section className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 pb-20 pt-8 space-y-8">
        <div className="max-w-2xl space-y-2">
          <CmsText
            cmsKey="premium.faq.heading"
            pageKey="premium-services"
            defaultValue="Frequently Asked Questions"
            as="h2"
            className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight"
          />
          <p className="text-sm text-slate-600">
            Answers on onboarding speed, zero-commission orders, catalogues, and membership upgrades.
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          {faqs.map(faq => {
            const isOpen = openFaqId === faq.id;
            return (
              <div
                key={faq.id}
                className="rounded-xl border border-slate-200 bg-white overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaqId(isOpen ? '' : faq.id)}
                  className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left font-semibold text-sm text-slate-900 cursor-pointer hover:bg-slate-50"
                >
                  <span>{faq.question}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-500 shrink-0 transition-transform ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-5 pb-4 text-sm text-slate-600 leading-relaxed border-t border-slate-100 pt-3">
                    {faq.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Plan Details Modal */}
      {selectedPlan && (
        <div className="fixed inset-0 z-[70] bg-slate-950/65 flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold">{selectedPlan.name}</h3>
                <p className="text-xs text-amber-300 mt-0.5">
                  {formatPrice(selectedPlan)} {selectedPlan.billingCycle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPlan(null)}
                className="p-1.5 rounded-lg hover:bg-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <p className="text-sm text-slate-600 leading-relaxed">{selectedPlan.tagline}</p>
              <div className="space-y-2 border-t border-slate-100 pt-4">
                {DEFAULT_PREMIUM_FEATURES_ORDER.map(feat => {
                  const val = selectedPlan.features?.[feat.key];
                  return (
                    <div key={feat.key} className="flex items-center justify-between text-sm">
                      <span className="text-slate-600">{feat.label}</span>
                      <span className="font-semibold text-slate-900">
                        {typeof val === 'boolean' ? (val ? 'Included' : 'Not Included') : String(val || '—')}
                      </span>
                    </div>
                  );
                })}
              </div>
              <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-slate-100">
                {onOpenPaymentCheckout && (
                  <button
                    type="button"
                    onClick={() => {
                      const plan = selectedPlan;
                      setSelectedPlan(null);
                      onOpenPaymentCheckout({
                        id: plan.id,
                        name: plan.name,
                        price: currency === 'USD' ? plan.usdPrice : plan.inrPrice,
                        currency,
                      });
                    }}
                    className="px-4 py-2 rounded-lg border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-bold cursor-pointer"
                  >
                    Proceed to Checkout
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    const name = selectedPlan.name;
                    setSelectedPlan(null);
                    openInquiryDrawer(name);
                  }}
                  className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
                >
                  Apply via Trade Desk
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PremiumServicesPage;
