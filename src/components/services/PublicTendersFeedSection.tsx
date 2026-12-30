import React, { useEffect, useState, useCallback } from 'react';
import { Globe2, ExternalLink, Calendar, ChevronLeft, ChevronRight, RefreshCw, ShieldCheck, AlertCircle } from 'lucide-react';

interface PublicTenderItem {
  id: string;
  noticeId: string;
  title: string;
  category: string;
  country: string;
  projectName?: string;
  noticeType: string;
  buyerCompany: string;
  submissionDeadline?: string;
  postedDate?: string;
  sourceUrl: string;
  sourcePlatform: string;
  freshnessIso: string;
}

interface Props {
  searchQuery?: string;
  selectedCountry?: string;
}

export const PublicTendersFeedSection: React.FC<Props> = ({
  searchQuery = '',
  selectedCountry = 'ALL'
}) => {
  const [items, setItems] = useState<PublicTenderItem[]>([]);
  const [totalAvailable, setTotalAvailable] = useState(0);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [degraded, setDegraded] = useState(false);
  const [freshnessIso, setFreshnessIso] = useState<string>('');
  const [countryFacets, setCountryFacets] = useState<Record<string, number>>({});
  const limit = 12;

  useEffect(() => {
    setPage(1);
  }, [searchQuery, selectedCountry]);

  const fetchTenders = useCallback(async (targetPage: number) => {
    setLoading(true);
    setDegraded(false);
    try {
      const qs = new URLSearchParams({
        page: String(targetPage),
        limit: String(limit),
        futureOnly: 'true'
      });
      if (searchQuery.trim()) qs.set('q', searchQuery.trim());
      if (selectedCountry && selectedCountry !== 'ALL') qs.set('country', selectedCountry);
      const res = await fetch(`/api/v1/tenders/search?${qs.toString()}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setItems(Array.isArray(data?.items) ? data.items : []);
      setTotalAvailable(Number(data?.totalAvailable) || 0);
      setHasMore(Boolean(data?.hasMore));
      setDegraded(Boolean(data?.degraded));
      setFreshnessIso(String(data?.freshnessIso || ''));
      setCountryFacets(data?.facets?.countryTotals || {});
    } catch {
      setItems([]);
      setTotalAvailable(0);
      setHasMore(false);
      setDegraded(true);
    } finally {
      setLoading(false);
    }
  }, [searchQuery, selectedCountry]);

  useEffect(() => {
    void fetchTenders(page);
  }, [fetchTenders, page]);

  const totalPages = Math.max(1, Math.ceil(totalAvailable / limit));
  const topCountries = Object.entries(countryFacets)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);

  return (
    <section
      className="mt-8 rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden"
      data-testid="public-tenders-section"
    >
      <div className="bg-slate-900 text-white px-5 py-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-400">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Legitimate Open Public Tender Source • World Bank Procurement Notices</span>
          </div>
          <h3 className="text-lg sm:text-xl font-extrabold tracking-tight">
            Global Active Public Tenders ({totalAvailable > 0 ? totalAvailable.toLocaleString() : 'Live Feed'})
          </h3>
          <p className="text-xs text-slate-300">
            Verified future-deadline procurement notices streamed directly from the World Bank open API (separate from Sample / AI Market Demand).
            {freshnessIso ? ` • Synced ${new Date(freshnessIso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void fetchTenders(page)}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-white cursor-pointer disabled:opacity-50 shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Live Tenders</span>
        </button>
      </div>

      {topCountries.length > 0 && (
        <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center gap-2 flex-wrap text-[11px]">
          <span className="font-bold text-slate-500 uppercase tracking-wider">Page Country Counts:</span>
          {topCountries.map(([country, count]) => (
            <span
              key={country}
              className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700 font-semibold"
            >
              {country}: {count}
            </span>
          ))}
        </div>
      )}

      <div className="p-5">
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="h-36 rounded-xl bg-slate-100 animate-pulse border border-slate-200" />
            ))}
          </div>
        ) : degraded ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
            <span>The World Bank public tender API is temporarily unreachable. No fabricated or sample tenders are displayed in this section.</span>
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-600">
            No open future-deadline public tenders matched this filter right now. Try broadening your keyword or selecting All Countries.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {items.map((tender) => (
              <article
                key={tender.id}
                className="rounded-xl border border-slate-200 bg-white hover:border-blue-300 hover:shadow-sm transition-all p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wide">
                    <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                      Public Tender • Verified
                    </span>
                    <span className="text-slate-500 truncate">{tender.category}</span>
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 line-clamp-2 leading-snug">
                    {tender.title}
                  </h4>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600">
                    <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
                      <Globe2 className="w-3.5 h-3.5 text-blue-600" />
                      {tender.country}
                    </span>
                    {tender.submissionDeadline && (
                      <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                        <Calendar className="w-3.5 h-3.5" />
                        Due {tender.submissionDeadline}
                      </span>
                    )}
                  </div>
                  {tender.buyerCompany && (
                    <p className="text-[11px] text-slate-500 truncate">
                      Agency: {tender.buyerCompany}
                    </p>
                  )}
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px]">
                  <span className="text-slate-400 font-mono">{tender.noticeId}</span>
                  <a
                    href={tender.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-bold text-blue-700 hover:text-blue-900"
                  >
                    <span>Official Notice</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </article>
            ))}
          </div>
        )}

        {totalAvailable > limit && (
          <div className="mt-5 pt-4 border-t border-slate-200 flex items-center justify-between gap-3 text-xs">
            <span className="text-slate-600 font-medium">
              Page <strong>{page}</strong> of <strong>{totalPages.toLocaleString()}</strong> ({totalAvailable.toLocaleString()} total live public tenders)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1 || loading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 font-semibold text-slate-700 disabled:opacity-40 cursor-pointer"
                data-testid="public-tenders-prev"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Prev
              </button>
              <button
                type="button"
                disabled={!hasMore || loading}
                onClick={() => setPage((p) => p + 1)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold disabled:opacity-40 cursor-pointer"
                data-testid="public-tenders-next"
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
