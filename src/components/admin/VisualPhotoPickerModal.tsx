import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  X,
  Search,
  Check,
  Loader2,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  ImageIcon,
  AlertCircle
} from 'lucide-react';
import {
  VisualPhotoCandidate,
  UnifiedSiteImageTargetType,
  fetchVisualPhotoCandidates,
  applyPickedVisualCandidate
} from '../../services/siteImageControlService';

export interface VisualPhotoPickerTarget {
  id: string;
  type: UnifiedSiteImageTargetType;
  title: string;
  category: string;
  currentUrl?: string;
  fieldPath?: string;
  siteLocationLabel?: string;
}

interface VisualPhotoPickerModalProps {
  target: VisualPhotoPickerTarget;
  onClose: () => void;
  onApplied: (result: {
    id: string;
    newUrl: string;
    deletedOldUrls: string[];
    updatedAt: string;
  }) => void;
}

export const VisualPhotoPickerModal: React.FC<VisualPhotoPickerModalProps> = ({
  target,
  onClose,
  onApplied
}) => {
  const [queryInput, setQueryInput] = useState<string>('');
  const [activeQuery, setActiveQuery] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const [candidates, setCandidates] = useState<VisualPhotoCandidate[]>([]);
  const [hiddenUrls, setHiddenUrls] = useState<Record<string, boolean>>({});
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [applyingUrl, setApplyingUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const queryInputRef = useRef<string>('');
  queryInputRef.current = queryInput;

  const loadCandidates = useCallback(
    async (opts: { customQuery?: string; page: number; updateInput?: boolean }) => {
      setIsLoading(true);
      setErrorMsg(null);
      setHiddenUrls({});
      try {
        const res = await fetchVisualPhotoCandidates({
          title: target.title,
          category: target.category,
          customQuery: opts.customQuery,
          page: opts.page,
          limit: 18
        });
        setCandidates(res.candidates);
        setPage(res.page);
        setActiveQuery(res.queryUsed);
        if (opts.updateInput || !queryInputRef.current) {
          setQueryInput(res.queryUsed);
        }
        if (res.candidates.length === 0) {
          setErrorMsg('No clean watermark-free photos found for this query. Try simplifying or editing the search terms above.');
        }
      } catch (err: any) {
        setCandidates([]);
        setErrorMsg(err?.message || 'Unable to load candidate photos right now.');
      } finally {
        setIsLoading(false);
      }
    },
    [target.title, target.category]
  );

  useEffect(() => {
    void loadCandidates({ page: 1, updateInput: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target.id]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = queryInput.trim();
    void loadCandidates({ customQuery: cleaned || undefined, page: 1 });
  };

  const handleApply = async (cand: VisualPhotoCandidate) => {
    if (applyingUrl) return;
    setApplyingUrl(cand.url);
    setErrorMsg(null);
    try {
      const res = await applyPickedVisualCandidate({
        id: target.id,
        type: target.type,
        title: target.title,
        category: target.category,
        candidateUrl: cand.url,
        currentUrl: target.currentUrl,
        fieldPath: target.fieldPath
      });
      onApplied({
        id: target.id,
        newUrl: res.newUrl,
        deletedOldUrls: res.deletedOldUrls,
        updatedAt: res.updatedAt
      });
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not download or convert that photo. Please try another photo.');
    } finally {
      setApplyingUrl(null);
    }
  };

  const visibleCandidates = candidates.filter(c => !hiddenUrls[c.url]);

  return (
    <div
      className="fixed inset-0 z-[100] bg-slate-950/75 flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Visual Photo Picker"
      onClick={e => {
        if (e.target === e.currentTarget && !applyingUrl) onClose();
      }}
    >
      <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-200 text-[11px] font-bold">
                <ImageIcon className="w-3 h-3" />
                Visual Clean Photo Picker
              </span>
              <span className="text-[11px] font-mono text-slate-500 truncate">{target.id}</span>
            </div>
            <h3 className="text-sm sm:text-base font-bold text-slate-900 mt-1 line-clamp-1" title={target.title}>
              {target.title}
            </h3>
            <p className="text-[11px] text-slate-600 mt-0.5">
              Screenshots, purple spec cards, and stock watermarks are blocked automatically. Click any photo to convert to fast WebP and save live.
            </p>
          </div>
          <button
            type="button"
            disabled={Boolean(applyingUrl)}
            onClick={onClose}
            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 cursor-pointer disabled:opacity-40"
            aria-label="Close Visual Photo Picker"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Editable Smart Search Bar */}
        <form
          onSubmit={handleSearchSubmit}
          className="px-4 sm:px-5 py-3 border-b border-slate-200 bg-white flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={queryInput}
              onChange={e => setQueryInput(e.target.value)}
              placeholder="Refine photo search (e.g. Caterpillar hydraulic excavator, Cummins diesel generator)..."
              className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:bg-white focus:border-emerald-600"
            />
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="submit"
              disabled={isLoading || Boolean(applyingUrl)}
              className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Search Photos</span>
            </button>
            <button
              type="button"
              disabled={isLoading || Boolean(applyingUrl)}
              onClick={() => void loadCandidates({ customQuery: activeQuery || undefined, page: page + 1 })}
              className="px-3 py-2 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
              title="Load next page of clean photos"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              <span>More</span>
            </button>
          </div>
        </form>

        {/* Error / Status Strip */}
        {errorMsg && (
          <div className="px-4 sm:px-5 py-2.5 bg-amber-50 border-b border-amber-200 text-amber-900 text-xs flex items-center justify-between gap-2">
            <div className="flex items-start gap-2 min-w-0">
              <AlertCircle className="w-4 h-4 shrink-0 text-amber-700 mt-0.5" />
              <span className="leading-snug">{errorMsg}</span>
            </div>
            <button
              type="button"
              disabled={isLoading || Boolean(applyingUrl)}
              onClick={() => void loadCandidates({ customQuery: queryInput.trim() || activeQuery || undefined, page })}
              className="shrink-0 px-2.5 py-1 rounded-md bg-amber-100 hover:bg-amber-200 border border-amber-300 text-amber-900 text-[11px] font-semibold cursor-pointer disabled:opacity-50"
            >
              Retry
            </button>
          </div>
        )}

        {/* Candidate Grid */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 bg-slate-50">
          {isLoading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {Array.from({ length: 12 }).map((_, i) => (
                <div
                  key={i}
                  className="bg-white border border-slate-200 rounded-lg overflow-hidden animate-pulse"
                >
                  <div className="aspect-[4/3] bg-slate-200" />
                  <div className="p-2.5 space-y-1.5">
                    <div className="h-3 bg-slate-200 rounded w-3/4" />
                    <div className="h-7 bg-slate-100 rounded" />
                  </div>
                </div>
              ))}
            </div>
          ) : visibleCandidates.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl py-12 px-6 text-center space-y-3">
              <ImageIcon className="w-8 h-8 text-slate-300 mx-auto" />
              <div className="text-sm font-semibold text-slate-700">No clean photos matched this query</div>
              <div className="text-xs text-slate-500">
                Edit the search keywords above (e.g. brand + machine/product name) and click Search Photos.
              </div>
              <button
                type="button"
                disabled={isLoading || Boolean(applyingUrl)}
                onClick={() => void loadCandidates({ customQuery: queryInput.trim() || activeQuery || undefined, page: 1 })}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Retry Search</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {visibleCandidates.map((cand, idx) => {
                const isApplyingThis = applyingUrl === cand.url;
                return (
                  <div
                    key={`${cand.url}-${idx}`}
                    className="bg-white border border-slate-200 hover:border-emerald-500 rounded-lg overflow-hidden flex flex-col transition-all shadow-2xs hover:shadow-md group"
                  >
                    <div className="relative aspect-[4/3] bg-slate-100 overflow-hidden">
                      <img
                        src={cand.thumbUrl || cand.url}
                        alt={cand.title || target.title}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        decoding="async"
                        onError={() => {
                          setHiddenUrls(prev => ({ ...prev, [cand.url]: true }));
                        }}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                      />
                      <div className="absolute top-1.5 left-1.5 flex items-center gap-1">
                        <span className="px-1.5 py-0.5 rounded bg-slate-900/75 text-white text-[10px] font-semibold">
                          {cand.source === 'openverse' ? 'Openverse' : 'Clean Photo'}
                        </span>
                        {cand.width && cand.height ? (
                          <span className="px-1.5 py-0.5 rounded bg-white/90 text-slate-800 text-[10px] font-mono">
                            {cand.width}×{cand.height}
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <div className="p-2.5 flex flex-col justify-between gap-2 flex-1">
                      <div
                        className="text-[11px] font-medium text-slate-700 line-clamp-2 leading-snug"
                        title={cand.title || cand.url}
                      >
                        {cand.title || target.title}
                      </div>
                      <button
                        type="button"
                        disabled={Boolean(applyingUrl)}
                        onClick={() => void handleApply(cand)}
                        className="w-full py-1.5 px-2.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
                      >
                        {isApplyingThis ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>Saving WebP...</span>
                          </>
                        ) : (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>Use This Photo</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer Pagination */}
        <div className="px-4 sm:px-5 py-2.5 border-t border-slate-200 bg-white flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <div className="truncate max-w-md">
            Query: <span className="font-semibold text-slate-900">{activeQuery || target.title}</span> ·{' '}
            <span className="tabular-nums">{visibleCandidates.length} clean photos</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={page <= 1 || isLoading || Boolean(applyingUrl)}
              onClick={() => void loadCandidates({ customQuery: activeQuery || undefined, page: Math.max(1, page - 1) })}
              className="px-2.5 py-1 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Prev</span>
            </button>
            <span className="px-2 font-mono tabular-nums">Page {page}</span>
            <button
              type="button"
              disabled={isLoading || Boolean(applyingUrl)}
              onClick={() => void loadCandidates({ customQuery: activeQuery || undefined, page: page + 1 })}
              className="px-2.5 py-1 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
            >
              <span>Next</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
