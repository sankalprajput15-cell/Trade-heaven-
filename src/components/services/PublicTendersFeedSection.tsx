import React, { useEffect, useState, useCallback } from 'react';
import { Globe2, ExternalLink, Calendar, ChevronLeft, ChevronRight, RefreshCw, ShieldCheck, AlertCircle, Lock } from 'lucide-react';
import { isRelevantTenderForQuery } from '../../data/tieredDisplay';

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
  sourceId?: 'world_bank' | 'eu_ted';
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
  const [sourceFilter, setSourceFilter] = useState<'all' | 'world_bank' | 'eu_ted'>('all');
  const [futureOnly, setFutureOnly] = useState(true);
  const [sourceStatus, setSourceStatus] = useState<Record<string, string>>({});
  const [sourceErrors, setSourceErrors] = useState<Record<string, string>>({});
  const [errorDetail, setErrorDetail] = useState<string>('');
  const [expiredFilteredCount, setExpiredFilteredCount] = useState<number>(0);
  const limit = 12;

  useEffect(() => {
    setPage(1);
  }, [searchQuery, selectedCountry, sourceFilter, futureOnly]);

  const fetchTenders = useCallback(async (targetPage: number) => {
    setLoading(true);
    setDegraded(false);
    setErrorDetail('');
    try {
      const buildQs = (source: string, lim: number) => {
        const qs = new URLSearchParams({ page: String(targetPage), limit: String(lim), source, futureOnly: futureOnly ? 'true' : 'false' });
        if (searchQuery.trim()) qs.set('q', searchQuery.trim());
        if (selectedCountry && selectedCountry !== 'ALL') qs.set('country', selectedCountry);
        return qs;
      };
      const fetchOne = async (source: string, lim: number) => {
        const r = await fetch(`/api/v1/tenders/search?${buildQs(source, lim).toString()}`);
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      };
      let data: any;
      if (sourceFilter === 'all') {
        // Interleave sources so page 1 is not World-Bank-only when EU TED is healthy.
        const half = Math.ceil(limit / 2);
        const [wb, eu] = await Promise.allSettled([fetchOne('world_bank', half), fetchOne('eu_ted', limit - half)]);
        const wbData = wb.status === 'fulfilled' ? wb.value : null;
        const euData = eu.status === 'fulfilled' ? eu.value : null;
        if (!wbData && !euData) throw new Error('tender APIs unreachable');
        const wbItems = Array.isArray(wbData?.items) ? wbData.items : [];
        const euItems = Array.isArray(euData?.items) ? euData.items : [];
        const mixed: any[] = [];
        for (let i = 0; i < Math.max(wbItems.length, euItems.length); i++) {
          if (wbItems[i]) mixed.push(wbItems[i]);
          if (euItems[i]) mixed.push(euItems[i]);
        }
        data = {
          ...(wbData || euData),
          items: mixed.slice(0, limit),
          totalAvailable: (Number(wbData?.totalAvailable) || 0) + (Number(euData?.totalAvailable) || 0),
          hasMore: Boolean(wbData?.hasMore || euData?.hasMore),
          degraded: Boolean(wbData?.degraded || euData?.degraded),
          sourceStatus: { ...(wbData?.sourceStatus || {}), ...(euData?.sourceStatus || {}), world_bank: wbData ? (wbData.sourceStatus?.world_bank || 'healthy') : 'unavailable', eu_ted: euItems.length ? 'healthy' : (euData ? (euData.sourceStatus?.eu_ted && !/skip/i.test(String(euData.sourceStatus.eu_ted)) ? euData.sourceStatus.eu_ted : 'unavailable') : 'unavailable'), ungm: 'unavailable' },
          sourceErrors: { ...(wbData?.sourceErrors || {}), ...(euData?.sourceErrors || {}) },
          facets: wbData?.facets || euData?.facets,
          freshnessIso: wbData?.freshnessIso || euData?.freshnessIso,
          expiredFilteredCount: (Number(wbData?.expiredFilteredCount) || 0) + (Number(euData?.expiredFilteredCount) || 0)
        };
      } else {
        data = await fetchOne(sourceFilter, limit);
      }
      if (!data || !Array.isArray(data.items) || !data.sourceStatus) {
        setItems([]);
        setTotalAvailable(0);
        setHasMore(false);
        setDegraded(true);
        setSourceStatus({ world_bank: 'unavailable', eu_ted: 'unavailable', ungm: 'unavailable' });
        setSourceErrors({});
        setErrorDetail('API endpoint did not return a valid tender feed payload (live gateway route mismatch or outdated server deploy).');
        return;
      }
      // Relevance gate + honest cap: when searching, only notices naming the
      // product are shown/counted. The gateway's unfiltered fallback totals
      // (e.g. Steel 18,425 incl. cleaning services) are never displayed.
      const deduped = Array.from(new Map<string, any>(data.items.map((it: any) => [String(it.id || it.noticeId || it.sourceUrl), it])).values()) as any[];
      const relevant = searchQuery.trim()
        ? deduped.filter((it: any) => isRelevantTenderForQuery(it, searchQuery))
        : deduped;
      setItems(relevant as any[]);
      setTotalAvailable(searchQuery.trim() ? relevant.length : (Number(data.totalAvailable) || 0));
      setHasMore(searchQuery.trim() ? false : Boolean(data.hasMore));
      setDegraded(Boolean(data.degraded));
      setFreshnessIso(String(data.freshnessIso || ''));
      // Facets must describe the shown/filtered set: when searching, count
      // countries from relevant notices only (gateway facets are unfiltered
      // and contradicted a 0-open result with Azerbaijan/Jordan counts).
      if (searchQuery.trim()) {
        const facets: Record<string, number> = {};
        relevant.forEach((it: any) => {
          const c = String(it.country || '').trim();
          if (c) facets[c] = (facets[c] || 0) + 1;
        });
        setCountryFacets(facets);
      } else {
        setCountryFacets(data.facets?.countryTotals || {});
      }
      setSourceStatus(data.sourceStatus);
      setSourceErrors(data.sourceErrors && typeof data.sourceErrors === 'object' ? data.sourceErrors : {});
      setExpiredFilteredCount(Number(data.expiredFilteredCount) || 0);
    } catch (err: any) {
      setItems([]);
      setTotalAvailable(0);
      setHasMore(false);
      setDegraded(true);
      setSourceStatus({ world_bank: 'error', eu_ted: 'error', ungm: 'unavailable' });
      setErrorDetail(err?.message ? `Request failed: ${err.message}` : 'Unable to reach public tender API.');
    } finally {
      setLoading(false);
    }
  }, [searchQuery, selectedCountry, sourceFilter, futureOnly]);

  useEffect(() => {
    void fetchTenders(page);
  }, [fetchTenders, page]);

  const totalPages = Math.max(1, Math.ceil(totalAvailable / limit));
  const safePage = Math.min(page, totalPages);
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
            <span>Open Public Tender APIs • World Bank &amp; EU TED v3</span>
          </div>
          <h3 className="text-lg sm:text-xl font-extrabold tracking-tight">
            Global Active Public Tenders ({totalAvailable > 0 ? totalAvailable.toLocaleString() : '0'})
          </h3>
          <p className="text-xs text-slate-300">
            Live public procurement notices from official APIs.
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

      {/* Source Tabs, Deadline Toggle & Honest Source Health */}
      <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 text-[11px]">
        <div className="flex items-center gap-1.5 flex-wrap">
          {([
            ['all', 'All Open APIs'],
            ['world_bank', 'World Bank'],
            ['eu_ted', 'EU TED']
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setSourceFilter(key)}
              className={`px-2.5 py-1 rounded-lg font-bold border transition-colors cursor-pointer ${
                sourceFilter === key
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setFutureOnly(prev => !prev)}
            className={`px-2.5 py-1 rounded-lg font-bold border transition-colors cursor-pointer ${
              futureOnly
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-amber-50 text-amber-800 border-amber-200'
            }`}
          >
            {futureOnly ? 'Future Deadlines Only' : 'Including Recent / Closed'}
          </button>
        </div>
        <div className="flex items-center gap-2 flex-wrap text-[10px] font-semibold">
          <span
            className="px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700"
            title={sourceErrors.world_bank || undefined}
          >
            World Bank: {loading ? 'checking...' : (sourceStatus.world_bank || 'unavailable')}
          </span>
          <span
            className="px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700"
            title={sourceErrors.eu_ted || undefined}
          >
            EU TED: {loading ? 'checking...' : (sourceStatus.eu_ted || 'unavailable')}
          </span>
          <span
            className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-500"
            title="UNGM /Public/Notice/Search returns HTTP 404 HTML — no open JSON API available."
          >
            UNGM: not connected — no public JSON API, no UNGM notices shown
          </span>
        </div>
      </div>

      {topCountries.length > 0 && (
        <div className="px-5 py-2 bg-white border-b border-slate-100 flex items-center gap-2 flex-wrap text-[11px]">
          <span className="font-bold text-slate-500 uppercase tracking-wider">Page Country Counts:</span>
          {topCountries.map(([country, count]) => (
            <span
              key={country}
              className="px-2 py-0.5 rounded-md bg-slate-50 border border-slate-200 text-slate-700 font-semibold"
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
            <span>
              {errorDetail || 'The open public tender APIs are temporarily unreachable.'} No fabricated or sample tenders are displayed here.
            </span>
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center space-y-3">
            <p className="text-sm text-slate-700 font-medium">
              {futureOnly
                ? `No open future-deadline public tenders matched this filter right now${expiredFilteredCount > 0 ? ` (${expiredFilteredCount} closed notices hidden by deadline filter).` : '.'}`
                : 'No public tender notices matched this filter right now.'}
            </p>
            {futureOnly && (
              <button
                type="button"
                onClick={() => setFutureOnly(false)}
                className="px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
              >
                Include Recent / Closed Notices
              </button>
            )}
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
                    <span className={`px-2 py-0.5 rounded border ${
                      tender.sourceId === 'eu_ted'
                        ? 'bg-blue-50 text-blue-800 border-blue-200'
                        : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    }`}>
                      {tender.sourceId === 'eu_ted' ? 'EU TED • Public' : 'World Bank • Public'}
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
              Page <strong>{safePage}</strong> of <strong>{totalPages.toLocaleString()}</strong> ({totalAvailable.toLocaleString()} matching public tender notices)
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

        {/* Guest-visible Buyer Radar sign-in gate (no fabricated stats) */}
        <div className="mt-5 pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-600">
          <div className="inline-flex items-center gap-2">
            <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span>
              <strong>Buyer Radar (Live Map &amp; Company Registry Lookup)</strong> requires an authenticated admin/member session. Public tender feeds above remain open to all visitors.
            </span>
          </div>
        </div>
      </div>
    </section>
  );
};
