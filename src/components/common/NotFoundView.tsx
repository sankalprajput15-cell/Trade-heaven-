import React from 'react';
import { ArrowLeft, Compass, FileText, Package, ShieldCheck } from 'lucide-react';
import { ActiveView } from '../../types';

interface NotFoundViewProps {
  attemptedView?: string;
  onNavigate: (view: ActiveView | string) => void;
  onOpenContactModal?: () => void;
}

const HELPFUL_CATEGORIES = [
  { label: 'Energy & Fuels', href: '/commodities/en590-diesel-10ppm' },
  { label: 'Jet Fuel A1', href: '/commodities/jet-fuel-a1' },
  { label: 'Agriculture & Food', href: '/category/agriculture-food' },
  { label: 'Industrial Metals', href: '/category/metals-minerals' },
];

/**
 * Dedicated HTTP 404 view that preserves the requested URL in the address bar
 * instead of bouncing visitors back to the homepage.
 */
export const NotFoundView: React.FC<NotFoundViewProps> = ({
  attemptedView,
  onNavigate,
}) => {
  const currentPath =
    typeof window !== 'undefined' ? window.location.pathname : attemptedView || '/unknown';

  return (
    <main className="min-h-[68vh] bg-slate-50 flex items-center justify-center px-4 py-16">
      <div className="max-w-2xl w-full rounded-3xl border border-slate-200 bg-white p-8 sm:p-10 shadow-sm space-y-6">
        <div className="space-y-2">
          <div className="text-xs font-bold uppercase tracking-widest text-blue-700">
            HTTP 404 — Page Not Found
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            We couldn&apos;t find that Trade Heaven page
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            The URL{' '}
            <code className="px-1.5 py-0.5 rounded bg-slate-100 font-mono text-xs text-slate-800 break-all">
              {currentPath}
            </code>{' '}
            does not match an active listing, supplier profile, or sourcing hub.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <a
            href="/shop"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('PRODUCT_DIRECTORY');
            }}
            className="flex items-center gap-2.5 p-3.5 rounded-xl border border-slate-200 hover:border-blue-300 hover:bg-blue-50 text-sm font-semibold text-slate-900 transition-colors"
          >
            <Package className="w-4 h-4 text-blue-600 shrink-0" />
            <span>Browse Products</span>
          </a>
          <a
            href="/suppliers"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('SUPPLIERS_DIRECTORY');
            }}
            className="flex items-center gap-2.5 p-3.5 rounded-xl border border-slate-200 hover:border-blue-300 hover:bg-blue-50 text-sm font-semibold text-slate-900 transition-colors"
          >
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Verified Suppliers</span>
          </a>
          <a
            href="/rfq"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('RFQ_HUB');
            }}
            className="flex items-center gap-2.5 p-3.5 rounded-xl border border-slate-200 hover:border-blue-300 hover:bg-blue-50 text-sm font-semibold text-slate-900 transition-colors"
          >
            <FileText className="w-4 h-4 text-amber-600 shrink-0" />
            <span>Live RFQs</span>
          </a>
        </div>

        <div className="pt-4 border-t border-slate-100 space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
            <Compass className="w-3.5 h-3.5" />
            <span>Popular Wholesale Hubs</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {HELPFUL_CATEGORIES.map((cat) => (
              <a
                key={cat.href}
                href={cat.href}
                className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-800 transition-colors"
              >
                {cat.label}
              </a>
            ))}
          </div>
        </div>

        <div className="pt-2">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('HOMEPAGE');
            }}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 hover:underline"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Return to Trade Heaven Homepage</span>
          </a>
        </div>
      </div>
    </main>
  );
};
