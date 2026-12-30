import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ScanSearch,
  Search,
  X,
  Loader2,
  Check,
  Copy,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  BadgeCheck,
} from 'lucide-react';
import { resolvePublicTradeHeavenImageUrl } from '../../utils/reverseImageCheck';
import {
  fetchVisualPhotoCandidates,
  VisualPhotoCandidate,
} from '../../services/siteImageControlService';
import {
  searchExternalStockPhotos,
  ExternalStockPhoto,
} from '../../services/mediaEngineService';

export interface InAppReverseImagePickPayload {
  url: string;
  thumbUrl: string;
  title: string;
  source: string;
  width?: number;
  height?: number;
  licenseNote?: string;
}

interface ReverseImageCheckLinksProps {
  url?: string | null;
  compact?: boolean;
  className?: string;
  /** Optional listing title to pre-fill smarter in-app visual lookup queries */
  title?: string;
  /** Optional category to refine in-app photo search results */
  category?: string;
  /** Optional entity ID label shown inside the in-app studio modal */
  entityId?: string;
  /** When provided, clicking any photo result saves directly inside the app! */
  onPickImage?: (candidate: InAppReverseImagePickPayload) => Promise<void> | void;
}

interface LookupResultItem {
  key: string;
  url: string;
  thumbUrl: string;
  title: string;
  source: string;
  width?: number;
  height?: number;
  licenseNote?: string;
}

type LookupTab = 'visual' | 'stock';

function extractKeywordsFromUrl(rawUrl?: string | null): string {
  const clean = String(rawUrl || '').split('?')[0].split('#')[0];
  if (!clean) return '';
  const seg = clean.split('/').pop() || '';
  return seg
    .replace(/\.(webp|jpg|jpeg|png|gif|avif|svg)$/i, '')
    .replace(/^(prod|rfq|cat|hero|img|asset|site|th|tradeheaven|trade-heaven|thumb|uploads)[-_]+/gi, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\b[a-f0-9]{8,}\b/gi, '')
    .replace(/\b\d{6,}\b/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeVisualCandidate(c: VisualPhotoCandidate, idx: number): LookupResultItem | null {
  const raw = c as VisualPhotoCandidate & { thumbnailUrl?: string; sourceDomain?: string };
  const url = String(raw.url || raw.thumbUrl || raw.thumbnailUrl || '').trim();
  const thumbUrl = String(raw.thumbUrl || raw.thumbnailUrl || raw.url || '').trim();
  if (!url || !/^https?:\/\//i.test(url)) return null;
  return {
    key: `v_${idx}_${url}`,
    url,
    thumbUrl: thumbUrl || url,
    title: String(raw.title || 'Candidate Photo').trim(),
    source: String(raw.sourceDomain || raw.source || 'visual').replace(/^www\./i, ''),
    width: raw.width,
    height: raw.height,
    licenseNote: raw.licenseNote,
  };
}

function normalizeStockCandidate(p: ExternalStockPhoto, idx: number): LookupResultItem | null {
  const url = String(p.downloadUrl || p.thumbUrl || '').trim();
  const thumbUrl = String(p.thumbUrl || p.downloadUrl || '').trim();
  if (!url || !/^https?:\/\//i.test(url)) return null;
  return {
    key: `s_${idx}_${p.id || url}`,
    url,
    thumbUrl: thumbUrl || url,
    title: String(p.title || 'Stock Photo').trim(),
    source: p.provider || 'wikimedia',
    width: p.width,
    height: p.height,
    licenseNote: p.licenseNote,
  };
}

/**
 * In-App Studio Reverse / Visual Image Lookup Buttons.
 * Never opens external Google Lens or Bing tabs outside AI Studio —
 * opens all matching candidates, names, and 1-click Save actions directly inside the app!
 */
export const ReverseImageCheckLinks: React.FC<ReverseImageCheckLinksProps> = ({
  url,
  compact = false,
  className = '',
  title,
  category,
  entityId,
  onPickImage,
}) => {
  const publicUrl = resolvePublicTradeHeavenImageUrl(url);
  const displayUrl = String(url || publicUrl || '').trim();
  const [openTab, setOpenTab] = useState<LookupTab | null>(null);
  const [queryInput, setQueryInput] = useState('');
  const [activeQuery, setActiveQuery] = useState('');
  const [items, setItems] = useState<LookupResultItem[]>([]);
  const [suggestedChips, setSuggestedChips] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [hiddenUrls, setHiddenUrls] = useState<Record<string, boolean>>({});
  const [notice, setNotice] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  const initialQuery = (String(title || '').trim() || extractKeywordsFromUrl(displayUrl) || String(category || '').trim()).trim();

  const runSearch = useCallback(
    async (tab: LookupTab, qRaw: string, bypassCache = false) => {
      const q = qRaw.trim() || initialQuery || 'commercial product';
      setLoading(true);
      setNotice(null);
      setHiddenUrls({});
      setActiveQuery(q);
      try {
        if (tab === 'visual') {
          const [visualRes, stockRes] = await Promise.allSettled([
            fetchVisualPhotoCandidates({
              title: q,
              category: category || '',
              customQuery: q,
              page: 1,
              limit: 18,
            }),
            searchExternalStockPhotos({
              query: q,
              category: category || '',
              page: 1,
              perPage: 10,
              bypassCache,
              excludeAssigned: true,
            }),
          ]);

          const merged: LookupResultItem[] = [];
          const seen = new Set<string>();
          if (visualRes.status === 'fulfilled') {
            (visualRes.value.candidates || []).forEach((c, idx) => {
              const norm = normalizeVisualCandidate(c, idx);
              if (norm && !seen.has(norm.url)) {
                seen.add(norm.url);
                merged.push(norm);
              }
            });
          }
          if (stockRes.status === 'fulfilled') {
            setSuggestedChips(Array.isArray(stockRes.value.suggested_queries) ? stockRes.value.suggested_queries : []);
            (stockRes.value.results || []).forEach((p, idx) => {
              const norm = normalizeStockCandidate(p, idx);
              if (norm && !seen.has(norm.url)) {
                seen.add(norm.url);
                merged.push(norm);
              }
            });
          }
          setItems(merged);
          if (merged.length === 0) {
            setNotice({
              kind: 'error',
              text: `No matching photos found for "${q}". Try shorter keywords above.`,
            });
          }
        } else {
          const stockRes = await searchExternalStockPhotos({
            query: q,
            category: category || '',
            page: 1,
            perPage: 20,
            bypassCache,
            excludeAssigned: true,
          });
          setSuggestedChips(Array.isArray(stockRes.suggested_queries) ? stockRes.suggested_queries : []);
          const normalized = (stockRes.results || [])
            .map((p, idx) => normalizeStockCandidate(p, idx))
            .filter((x): x is LookupResultItem => Boolean(x));
          setItems(normalized);
          if (normalized.length === 0) {
            setNotice({
              kind: 'error',
              text: `No open-license matches for "${q}". Try Visual Search or a shorter keyword chip.`,
            });
          }
        }
      } catch (err: any) {
        setItems([]);
        setNotice({
          kind: 'error',
          text: err?.message || 'In-app visual search failed. Please try another search term.',
        });
      } finally {
        setLoading(false);
      }
    },
    [category, initialQuery]
  );

  useEffect(() => {
    if (!openTab) return;
    setQueryInput(initialQuery);
    void runSearch(openTab, initialQuery, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openTab]);

  if (!displayUrl && !title) return null;

  const btnCls = compact
    ? 'inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-slate-200 bg-white hover:bg-blue-50 text-slate-700 hover:text-blue-700 hover:border-blue-300 text-[10px] font-semibold transition-colors whitespace-nowrap cursor-pointer'
    : 'inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 bg-white hover:bg-blue-50 text-slate-700 hover:text-blue-800 hover:border-blue-300 text-[10px] font-semibold transition-colors whitespace-nowrap cursor-pointer';

  const handleSelectCandidate = async (item: LookupResultItem) => {
    if (busyKey) return;
    if (onPickImage) {
      setBusyKey(item.key);
      setNotice(null);
      try {
        await onPickImage({
          url: item.url,
          thumbUrl: item.thumbUrl,
          title: item.title,
          source: item.source,
          width: item.width,
          height: item.height,
          licenseNote: item.licenseNote,
        });
        setNotice({ kind: 'ok', text: `Saved "${item.title.slice(0, 48)}" inside the studio!` });
        setTimeout(() => setOpenTab(null), 450);
      } catch (err: any) {
        setNotice({ kind: 'error', text: err?.message || 'Could not save that photo.' });
      } finally {
        setBusyKey(null);
      }
    } else {
      try {
        await navigator.clipboard?.writeText(item.url);
      } catch {
        // ignore clipboard denial in sandboxed iframes
      }
      setNotice({
        kind: 'ok',
        text: `Copied image URL (${item.source}) — open Inspect / Pick Photo on this row to save it.`,
      });
    }
  };

  const visibleItems = items.filter(it => !hiddenUrls[it.url]);

  const modal =
    openTab && typeof document !== 'undefined'
      ? createPortal(
          <div
            className="fixed inset-0 z-[160] bg-slate-950/75 flex items-center justify-center p-2 sm:p-5"
            role="dialog"
            aria-modal="true"
            aria-label="In-App Visual Search & Save"
            onClick={e => {
              e.stopPropagation();
              if (e.target === e.currentTarget && !busyKey) setOpenTab(null);
            }}
          >
            <div
              className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden"
              onClick={e => e.stopPropagation()}
            >
              {/* Header */}
              <div className="px-4 py-3 bg-slate-900 text-white flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  {displayUrl && (
                    <img
                      src={displayUrl}
                      alt={title || 'Current image'}
                      className="w-11 h-11 rounded-lg object-cover border border-slate-600 shrink-0 bg-slate-800"
                    />
                  )}
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-600 text-[10px] font-bold uppercase">
                        <BadgeCheck className="w-3 h-3" />
                        In-App Results
                      </span>
                      {entityId && (
                        <span className="text-[10px] font-mono text-slate-300 truncate">{entityId}</span>
                      )}
                    </div>
                    <h4 className="text-xs sm:text-sm font-bold text-white line-clamp-1 mt-0.5">
                      {title || extractKeywordsFromUrl(displayUrl) || 'Visual Image Lookup'}
                    </h4>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={Boolean(busyKey)}
                  onClick={() => setOpenTab(null)}
                  className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer disabled:opacity-40"
                  aria-label="Close visual search"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Tabs */}
              <div className="px-4 py-2 bg-slate-50 border-b border-slate-200 flex items-center gap-2 overflow-x-auto whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => setOpenTab('visual')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer ${
                    openTab === 'visual'
                      ? 'bg-blue-700 text-white'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Search className="w-3.5 h-3.5" />
                  Visual Search (All Sources)
                </button>
                <button
                  type="button"
                  onClick={() => setOpenTab('stock')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer ${
                    openTab === 'stock'
                      ? 'bg-blue-700 text-white'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <ScanSearch className="w-3.5 h-3.5" />
                  Lens Match (Open License)
                </button>
              </div>

              {/* Search bar */}
              <form
                onSubmit={e => {
                  e.preventDefault();
                  void runSearch(openTab, queryInput, false);
                }}
                className="px-4 py-2.5 bg-white border-b border-slate-200 flex flex-col sm:flex-row gap-2"
              >
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={queryInput}
                    onChange={e => setQueryInput(e.target.value)}
                    placeholder="Type product name or keywords — stays inside the studio..."
                    className="w-full pl-9 pr-3 py-1.5 text-xs sm:text-sm bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:bg-white focus:border-blue-600"
                  />
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="submit"
                    disabled={loading || Boolean(busyKey)}
                    className="px-3 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <Search className="w-3.5 h-3.5" />
                    Search
                  </button>
                  <button
                    type="button"
                    disabled={loading || Boolean(busyKey)}
                    onClick={() => void runSearch(openTab, activeQuery || queryInput, true)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                    Refresh
                  </button>
                </div>
              </form>

              {/* Suggested chips */}
              {suggestedChips.length > 0 && (
                <div className="px-4 py-1.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-semibold text-slate-500 uppercase">Try:</span>
                  {suggestedChips.map(chip => (
                    <button
                      key={chip}
                      type="button"
                      disabled={loading || Boolean(busyKey)}
                      onClick={() => {
                        setQueryInput(chip);
                        void runSearch(openTab, chip, false);
                      }}
                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border cursor-pointer ${
                        chip.toLowerCase() === activeQuery.trim().toLowerCase()
                          ? 'bg-blue-700 border-blue-700 text-white'
                          : 'bg-white border-slate-300 text-slate-700 hover:bg-blue-50 hover:border-blue-400'
                      }`}
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              )}

              {/* Notice */}
              {notice && (
                <div
                  className={`px-4 py-2 text-xs flex items-center gap-2 border-b ${
                    notice.kind === 'error'
                      ? 'bg-red-50 border-red-200 text-red-900'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  }`}
                >
                  {notice.kind === 'error' ? (
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  )}
                  <span className="flex-1">{notice.text}</span>
                </div>
              )}

              {/* Results Grid — 100% Inside App */}
              <div className="flex-1 overflow-y-auto p-3.5 bg-slate-50">
                {loading ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
                    {Array.from({ length: 8 }).map((_, i) => (
                      <div key={i} className="aspect-[4/3] rounded-lg bg-slate-200 animate-pulse" />
                    ))}
                  </div>
                ) : visibleItems.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-500">
                    No matching photos loaded for &ldquo;{activeQuery}&rdquo;. Try a shorter search term above.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
                    {visibleItems.map(item => (
                      <div
                        key={item.key}
                        className="bg-white border border-slate-200 hover:border-blue-600 rounded-lg overflow-hidden flex flex-col group shadow-xs"
                      >
                        <button
                          type="button"
                          disabled={Boolean(busyKey)}
                          onClick={() => void handleSelectCandidate(item)}
                          className="relative aspect-[4/3] bg-slate-100 overflow-hidden w-full cursor-pointer disabled:opacity-60"
                        >
                          <img
                            src={item.thumbUrl}
                            alt={item.title.slice(0, 60)}
                            referrerPolicy="no-referrer"
                            loading="lazy"
                            onError={() => setHiddenUrls(prev => ({ ...prev, [item.url]: true }))}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                          />
                          <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-slate-900/75 text-white text-[9px] font-semibold truncate max-w-[70%]">
                            {item.source}
                          </span>
                          {item.width && item.height ? (
                            <span className="absolute top-1 right-1 px-1.5 py-0.5 rounded bg-white/90 text-slate-800 text-[9px] font-mono">
                              {item.width}×{item.height}
                            </span>
                          ) : null}
                          {busyKey === item.key && (
                            <span className="absolute inset-0 bg-slate-900/70 text-white text-xs font-bold flex items-center justify-center gap-1.5">
                              <Loader2 className="w-4 h-4 animate-spin" />
                              Saving...
                            </span>
                          )}
                        </button>
                        <div className="p-2 flex flex-col gap-1.5 flex-1 justify-between">
                          <button
                            type="button"
                            disabled={Boolean(busyKey)}
                            onClick={() => void handleSelectCandidate(item)}
                            className="text-[11px] font-medium text-slate-800 hover:text-blue-700 text-left line-clamp-2 leading-tight cursor-pointer"
                            title={item.title}
                          >
                            {item.title}
                          </button>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={Boolean(busyKey)}
                              onClick={() => void handleSelectCandidate(item)}
                              className="flex-1 py-1 px-2 rounded bg-blue-700 hover:bg-blue-800 text-white text-[10px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                            >
                              {busyKey === item.key ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : onPickImage ? (
                                <Check className="w-3 h-3" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                              {onPickImage ? 'Save Photo' : 'Copy URL'}
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <div
        className={`inline-flex items-center gap-1 flex-wrap ${className}`}
        onClick={e => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => setOpenTab('stock')}
          title="Open matching photos right inside the studio"
          className={btnCls}
        >
          <ScanSearch className="w-3 h-3 shrink-0" />
          <span>Lens Check</span>
        </button>
        <button
          type="button"
          onClick={() => setOpenTab('visual')}
          title="Open visual search results & save directly inside the studio"
          className={btnCls}
        >
          <Search className="w-3 h-3 shrink-0" />
          <span>Visual Search</span>
        </button>
      </div>
      {modal}
    </>
  );
};

export default ReverseImageCheckLinks;
