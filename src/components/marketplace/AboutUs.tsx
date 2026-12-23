import React, { useEffect } from 'react';
import { Building2, Globe2, Target, Award, ArrowRight } from 'lucide-react';

export const AboutUs: React.FC<{ onNavigate?: (view: string) => void }> = ({ onNavigate }) => {
  useEffect(() => {
    document.title = "About Trade Heaven | TradeHeaven Ecom Solution LLP — Global B2B Sourcing";
  }, []);

  return (
    <div className="bg-white min-h-screen">
      {/* Hero */}
      <div className="bg-slate-50 py-20 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h1 className="text-4xl md:text-5xl lg:text-6xl font-extrabold text-slate-900 mb-6 font-display tracking-tight">
            Revolutionizing Global B2B Commerce
          </h1>
          <p className="text-xl text-slate-600 max-w-3xl mx-auto leading-relaxed">
            Trade Heaven is setting a new standard for secure, verified international trade and protecting buyers from global sourcing risks.
          </p>
        </div>
      </div>

      {/* Press Release Content */}
      <div className="py-20">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <article className="prose prose-lg prose-slate max-w-none">
            <h2 className="text-3xl font-bold text-slate-900 mb-8 font-display">Our Operating Philosophy &amp; Trade Execution Model</h2>
            
            <p className="text-slate-600 leading-relaxed mb-6">
              <strong>Trade Heaven (tradeheaven.net)</strong> is a global B2B wholesale marketplace and cross-border trade facilitation platform owned and operated by <strong>TradeHeaven Ecom Solution LLP</strong>. We connect verified international manufacturers, commodity exporters, and industrial factories directly with wholesale importers, retail chains, and corporate procurement departments across the United States, Canada, Europe, the Middle East, and Asia-Pacific.
            </p>

            <p className="text-slate-600 leading-relaxed mb-6">
              For years, traditional B2B directories struggled with stale inquiries older than six months, mislabeled supplier categories, and unverified intermediaries. Trade Heaven addresses these supply-chain bottlenecks through strict primary-category hygiene, 60-day active listing and RFQ freshness controls, and transparent four-stage Know Your Business (KYB) corporate screening prior to onboarding exporters.
            </p>

            <p className="text-slate-600 leading-relaxed mb-10">
              Trade Heaven operates strictly as a B2B trade facilitation, supplier verification, and inspection-coordination platform—not a bank, licensed escrow depository, or custodial fund holder. Every cross-border commercial shipment settles directly bank-to-bank between buyer and supplier via approved banking instruments including SWIFT MT103 / T/T, Irrevocable Documentary Letters of Credit (DLC / MT700), Standby Letters of Credit (SBLC), and Cash Against Documents (CAD / D/P), backed by optional pre-shipment SGS, Intertek, or Bureau Veritas inspections.
            </p>

            <div className="bg-blue-50 border-l-4 border-blue-600 p-8 rounded-r-2xl mb-10">
              <p className="text-xl italic text-slate-800 font-medium m-0">
                "Our mission at TradeHeaven Ecom Solution LLP is to restore verifiable counterparty data, clean category taxonomy, and transparent bank-to-bank commercial execution to cross-border B2B wholesale procurement."
                <br /><span className="text-sm text-slate-500 mt-4 block not-italic">— Executive Statement, TradeHeaven Ecom Solution LLP</span>
              </p>
            </div>

            <h2 className="text-3xl font-bold text-slate-900 mb-8 font-display">Clearing Brand Confusion: Strictly Physical Wholesale Trade</h2>
            <p className="text-slate-600 leading-relaxed mb-6">
              Trade Heaven wishes to clarify for international customs brokers, commercial banks, and corporate compliance officers: <strong>Trade Heaven (tradeheaven.net) is exclusively a B2B marketplace and sourcing directory for physical wholesale goods, raw materials, machinery, agricultural commodities, and manufactured exports.</strong>
            </p>
            <p className="text-slate-600 leading-relaxed mb-10">
              TradeHeaven Ecom Solution LLP maintains zero affiliation with retail foreign-exchange trading, speculative financial brokers, cryptocurrency schemes, or similarly named domains (such as "Trade Heaven FX"). Our infrastructure is dedicated solely to physical cargo supply chains covering Incoterms 2020 logistics, US FDA Prior Notice &amp; ISF 10+2 compliance readiness, Canadian CARM import protocols, and European EORI/CBAM trade standards.
            </p>

            <h2 className="text-3xl font-bold text-slate-900 mb-8 font-display">Corporate Structure &amp; Regulatory Compliance</h2>
            <div className="bg-slate-50 border border-slate-200 rounded-3xl p-6 sm:p-8 mb-10 space-y-4">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-blue-600 text-white rounded-xl">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900">TradeHeaven Ecom Solution LLP</h3>
                  <p className="text-xs text-slate-500">Owning &amp; Operating Legal Entity</p>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 text-xs">
                <div className="p-4 bg-white rounded-2xl border border-slate-200 space-y-1">
                  <div className="font-bold text-slate-900 uppercase text-[10px] text-blue-700">Corporate Incorporation</div>
                  <div className="text-slate-700 font-medium">Registered LLP under Ministry of Corporate Affairs (MCA), Govt. of India</div>
                </div>
                <div className="p-4 bg-white rounded-2xl border border-slate-200 space-y-1">
                  <div className="font-bold text-slate-900 uppercase text-[10px] text-emerald-700">Tax &amp; Trade Compliance</div>
                  <div className="text-slate-700 font-medium">GST Registered Business Entity &amp; Statutory Tax Compliant</div>
                </div>
                <div className="p-4 bg-white rounded-2xl border border-slate-200 space-y-1 sm:col-span-2">
                  <div className="font-bold text-slate-900 uppercase text-[10px] text-slate-500">Registered Office Address</div>
                  <div className="text-slate-700">B-18424, Gauri Ganj, Auraiya Road, In Front Of Anshik Motor, Dibiyapur, Auraiya, Uttar Pradesh - 206244, India.</div>
                </div>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed pt-1">
                Trade Heaven leverages industry-standard 256-bit SSL/TLS encryption and partners with authorized, PCI-DSS compliant payment gateways to process transactions with zero sensitive card storage.
              </p>
            </div>

            <h2 className="text-3xl font-bold text-slate-900 mb-8 font-display">Why Businesses are Choosing Trade Heaven</h2>
            <ul className="space-y-6 mb-12 list-none pl-0">
              <li className="flex items-start gap-4">
                <div className="mt-1 bg-blue-100 text-blue-600 p-1.5 rounded-full"><Award className="w-5 h-5" /></div>
                <div>
                  <h4 className="font-bold text-slate-900 text-xl mb-1">Modern, Uncluttered Interface</h4>
                  <p className="text-slate-600">Moving away from the chaotic designs of older platforms, Trade Heaven offers a clean, user-friendly experience designed to get deals done faster.</p>
                </div>
              </li>
              <li className="flex items-start gap-4">
                <div className="mt-1 bg-blue-100 text-blue-600 p-1.5 rounded-full"><Target className="w-5 h-5" /></div>
                <div>
                  <h4 className="font-bold text-slate-900 text-xl mb-1">Focus on Quality over Quantity</h4>
                  <p className="text-slate-600">Rather than inflating numbers with dead-end inquiries, Trade Heaven focuses on real sourcing requirements (RFQs) and connecting businesses with verified intent to purchase.</p>
                </div>
              </li>
              <li className="flex items-start gap-4">
                <div className="mt-1 bg-blue-100 text-blue-600 p-1.5 rounded-full"><Globe2 className="w-5 h-5" /></div>
                <div>
                  <h4 className="font-bold text-slate-900 text-xl mb-1">Transparent B2B Model</h4>
                  <p className="text-slate-600">No hidden certificate fees. Trade Heaven operates on a clear, straightforward subscription model designed to provide genuine ROI for exporters and manufacturers.</p>
                </div>
              </li>
            </ul>

            <div className="text-center pt-8 border-t border-slate-200">
              <p className="text-lg text-slate-600 mb-6">
                As international trade continues to digitize, platforms that prioritize security and user success will lead the pack. Trade Heaven is actively proving that with the right architecture, cross-border commerce can be both safe and highly profitable for everyone involved.
              </p>
              {onNavigate && (
                <button 
                  onClick={() => onNavigate('PRODUCT_DIRECTORY')}
                  className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-8 py-4 rounded-xl font-bold transition-all shadow-lg shadow-blue-600/30"
                >
                  Explore the Marketplace <ArrowRight className="w-5 h-5" />
                </button>
              )}
            </div>

          </article>
        </div>
      </div>
    </div>
  );
};
