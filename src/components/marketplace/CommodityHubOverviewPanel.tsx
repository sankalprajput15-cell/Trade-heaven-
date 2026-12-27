import React from 'react';
import { ArrowRight, FileText, ShieldCheck } from 'lucide-react';
import {
  COMBINED_EN590_HUB_PATH,
  CommodityHubDef,
  STANDALONE_COMMODITY_HUBS,
} from '../../utils/seoHelpers';

interface CommodityHubOverviewPanelProps {
  hub?: CommodityHubDef | null;
  isCombinedHub?: boolean;
}

export const CommodityHubOverviewPanel: React.FC<CommodityHubOverviewPanelProps> = ({
  hub,
  isCombinedHub = false,
}) => {
  if (!hub && !isCombinedHub) return null;

  if (isCombinedHub) {
    return (
      <section className="rounded-2xl border border-slate-200 bg-slate-50/80 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs sm:text-sm text-slate-700 leading-relaxed max-w-3xl">
            Compare verified bulk wholesale suppliers, export specifications, HS codes, and active buyer RFQs for <strong>EN590 10ppm Diesel</strong> (HS 2710.19), <strong>Jet Fuel A1 Aviation Kerosene</strong> (HS 2710.19), and <strong>ICUMSA 45 Refined White Sugar</strong> (HS 1701.99) under FOB, CIF, and CFR Incoterms 2020 with independent SGS or Intertek inspection.
          </p>
          <a
            href="/?view=POST_BUY_REQUIREMENT"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shrink-0 whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Request Bulk Quote (RFQ)</span>
          </a>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {STANDALONE_COMMODITY_HUBS.map((item) => (
            <a
              key={item.slug}
              href={item.path}
              className="group rounded-xl border border-slate-200 bg-white hover:border-blue-400 p-4 flex flex-col justify-between gap-2 transition-colors"
            >
              <div>
                <div className="text-[11px] font-mono font-semibold text-blue-700">HS {item.hsCode}</div>
                <div className="text-sm font-bold text-slate-900 mt-0.5 group-hover:text-blue-700">{item.shortLabel}</div>
                <p className="text-xs text-slate-600 mt-1 line-clamp-2">{item.metaDescription}</p>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700">
                Open dedicated specs <ArrowRight className="w-3 h-3" />
              </span>
            </a>
          ))}
        </div>
      </section>
    );
  }

  if (!hub) return null;

  const siblings = STANDALONE_COMMODITY_HUBS.filter((h) => h.slug !== hub.slug);

  return (
    <section className="rounded-2xl border border-slate-200 bg-slate-50/80 p-5 sm:p-6 space-y-5">
      {/* Direct Buyer Summary (first 300 words for AI-search & featured snippets) */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
        <div className="space-y-2 max-w-3xl">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-blue-700">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Direct Buyer Summary · HS {hub.hsCode}</span>
          </div>
          <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
            {hub.directSummary}
          </p>
        </div>
        <a
          href="/?view=POST_BUY_REQUIREMENT"
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shrink-0 whitespace-nowrap"
        >
          <FileText className="w-3.5 h-3.5" />
          <span>Request Bulk Quote (RFQ)</span>
        </a>
      </div>

      {/* Spec Sheet & FOB vs CIF Side-by-Side */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="px-4 py-2.5 bg-slate-100 border-b border-slate-200 text-xs font-bold text-slate-900">
            Standard Export Specifications ({hub.shortLabel})
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <tr>
                  <th className="px-3.5 py-2">Parameter</th>
                  <th className="px-3.5 py-2">Specification</th>
                  <th className="px-3.5 py-2">Standard</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {hub.specs.map((row) => (
                  <tr key={row.parameter}>
                    <td className="px-3.5 py-2 font-medium text-slate-900">{row.parameter}</td>
                    <td className="px-3.5 py-2 font-mono">{row.value}</td>
                    <td className="px-3.5 py-2 text-slate-500">{row.method || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="px-4 py-2.5 bg-slate-100 border-b border-slate-200 text-xs font-bold text-slate-900">
            FOB vs. CIF Buyer Comparison (Incoterms 2020)
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <tr>
                  <th className="px-3.5 py-2">Term</th>
                  <th className="px-3.5 py-2">FOB</th>
                  <th className="px-3.5 py-2">CIF</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {hub.fobVsCif.map((row) => (
                  <tr key={row.aspect}>
                    <td className="px-3.5 py-2 font-medium text-slate-900">{row.aspect}</td>
                    <td className="px-3.5 py-2">{row.fob}</td>
                    <td className="px-3.5 py-2">{row.cif}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Sibling Cross-Links */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-2 border-t border-slate-200 text-xs">
        <span className="font-semibold text-slate-500">Related Hubs:</span>
        {siblings.map((s) => (
          <a key={s.slug} href={s.path} className="font-semibold text-blue-700 hover:underline">
            {s.shortLabel}
          </a>
        ))}
        <a href={COMBINED_EN590_HUB_PATH} className="font-semibold text-blue-700 hover:underline">
          Combined EN590 / Jet A1 / Sugar Hub
        </a>
        <a href="/rfq" className="font-semibold text-blue-700 hover:underline">
          Live Buyer RFQs
        </a>
        <a href="/suppliers" className="font-semibold text-blue-700 hover:underline">
          Verified Suppliers Directory
        </a>
      </div>
    </section>
  );
};
