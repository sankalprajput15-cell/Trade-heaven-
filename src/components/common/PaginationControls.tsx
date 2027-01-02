import React, { useState, useMemo } from 'react';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, ArrowRight } from 'lucide-react';

export interface PaginationControlsProps {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  itemsPerPage: number;
  onPageChange: (page: number) => void;
  onItemsPerPageChange?: (itemsPerPage: number) => void;
  itemsPerPageOptions?: number[];
  itemLabel?: string;
  scrollTargetId?: string;
  className?: string;
  continuousNext?: boolean;
  onLoadNextPage?: (targetPage: number) => void;
  endlessNextOnly?: boolean;
  maxFreePages?: number;
  onMaxFreePagesExceeded?: () => void;
  isLoadingNextPage?: boolean;
  hideEndlessReachBadge?: boolean;
}

export const PaginationControls: React.FC<PaginationControlsProps> = ({
  currentPage,
  totalPages,
  totalItems,
  itemsPerPage,
  onPageChange,
  onItemsPerPageChange,
  itemsPerPageOptions = [25, 50, 75, 100],
  itemLabel = 'results',
  scrollTargetId,
  className = '',
  continuousNext = false,
  onLoadNextPage,
  endlessNextOnly = false,
  maxFreePages,
  onMaxFreePagesExceeded,
  isLoadingNextPage = false,
  hideEndlessReachBadge = false
}) => {
  const [jumpPageInput, setJumpPageInput] = useState('');

  const isContinuous = continuousNext || endlessNextOnly;
  const safeTotalPages = Math.max(1, totalPages || 1);
  const safeCurrentPage = Math.max(
    1,
    Math.min(isContinuous ? Math.max(safeTotalPages, currentPage) : safeTotalPages, currentPage || 1)
  );

  // Build adaptive page-size options so "Per page" ALWAYS has useful smaller choices on smaller result sets
  const effectiveItemsPerPageOptions = useMemo(() => {
    // Respect caller options exactly (Auto Buyer passes 12 first); never
    // substitute 10/25/50 based on a small current pool, because the pool
    // grows in the background / on Next.
    const baseSet = new Set<number>([12]);
    for (const opt of itemsPerPageOptions) if (opt > 0) baseSet.add(opt);
    if (itemsPerPage > 0) baseSet.add(itemsPerPage);
    return Array.from(baseSet).sort((a, b) => a - b);
  }, [itemsPerPage, itemsPerPageOptions]);

  if (totalItems <= 0) return null;

  const scrollToContainer = () => {
    if (typeof window === 'undefined') return;
    window.requestAnimationFrame(() => {
      if (scrollTargetId) {
        const el = document.getElementById(scrollTargetId);
        if (el) {
          const headerOffset = 108;
          const y = el.getBoundingClientRect().top + window.scrollY - headerOffset;
          window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
          return;
        }
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  };

  const handlePageSelect = (pageNum: number) => {
    if (maxFreePages && pageNum > maxFreePages) {
      if (onMaxFreePagesExceeded) {
        onMaxFreePagesExceeded();
      }
      return;
    }

    const targetPage = isContinuous
      ? Math.max(1, pageNum)
      : Math.max(1, Math.min(safeTotalPages, pageNum));

    if (isContinuous && onLoadNextPage && targetPage >= safeTotalPages - 1) {
      onLoadNextPage(targetPage);
    }

    if (targetPage === safeCurrentPage && targetPage <= safeTotalPages && !isContinuous) return;
    onPageChange(targetPage);
    scrollToContainer();
  };

  const handlePageSizeSelect = (size: number) => {
    if (!onItemsPerPageChange) return;
    onItemsPerPageChange(size);
    onPageChange(1);
    scrollToContainer();
  };

  const handleJumpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseInt(jumpPageInput, 10);
    if (!isNaN(parsed) && parsed >= 1) {
      const clamped = isContinuous ? parsed : Math.min(safeTotalPages, parsed);
      handlePageSelect(clamped);
      setJumpPageInput('');
    }
  };

  const startItem = (safeCurrentPage - 1) * itemsPerPage + 1;
  const endItem = Math.min(safeCurrentPage * itemsPerPage, totalItems);
  const canMoveBetweenPages = isContinuous || safeTotalPages > 1;

  // Generate compact page range with ellipsis
  const getPageNumbers = () => {
    if (safeTotalPages <= 7) {
      return Array.from({ length: safeTotalPages }, (_, i) => i + 1);
    }

    const pages: (number | string)[] = [];
    const leftSiblingIndex = Math.max(safeCurrentPage - 1, 1);
    const rightSiblingIndex = Math.min(safeCurrentPage + 1, safeTotalPages);

    const shouldShowLeftDots = leftSiblingIndex > 2;
    const shouldShowRightDots = rightSiblingIndex < safeTotalPages - 1;

    if (!shouldShowLeftDots && shouldShowRightDots) {
      const leftItemCount = 5;
      for (let i = 1; i <= leftItemCount; i++) {
        pages.push(i);
      }
      pages.push('DOTS_RIGHT');
      pages.push(safeTotalPages);
    } else if (shouldShowLeftDots && !shouldShowRightDots) {
      const rightItemCount = 5;
      pages.push(1);
      pages.push('DOTS_LEFT');
      for (let i = safeTotalPages - rightItemCount + 1; i <= safeTotalPages; i++) {
        pages.push(i);
      }
    } else if (shouldShowLeftDots && shouldShowRightDots) {
      pages.push(1);
      pages.push('DOTS_LEFT');
      for (let i = leftSiblingIndex; i <= rightSiblingIndex; i++) {
        pages.push(i);
      }
      pages.push('DOTS_RIGHT');
      pages.push(safeTotalPages);
    }

    return pages;
  };

  const pageNumbers = getPageNumbers();

  if (endlessNextOnly) {
    return (
      <div className={`pt-6 pb-2 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-4 select-none ${className}`}>
        <div className="flex items-center gap-3 text-xs text-slate-600 flex-wrap justify-center">
          <div>Showing <span className="font-bold text-slate-900 font-mono">{startItem}</span> to <span className="font-bold text-slate-900 font-mono">{endItem}</span> of <span className="font-black text-slate-900 font-mono">{totalItems.toLocaleString()}+</span> {itemLabel} · Page {safeCurrentPage}</div>
          {onItemsPerPageChange && (
            <div className="flex items-center gap-1.5"><span className="text-slate-500">Per page:</span>
              {effectiveItemsPerPageOptions.map(size => (
                <button key={size} type="button" onClick={() => handlePageSizeSelect(size)} className={`px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer ${itemsPerPage === size ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>{size}</button>
              ))}
            </div>
          )}
        </div>
        <div className="flex items-center justify-center gap-2">
          {safeCurrentPage > 1 && (
            <button
              type="button"
              onClick={() => handlePageSelect(safeCurrentPage - 1)}
              className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors shadow-2xs"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Prev</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => handlePageSelect(safeCurrentPage + 1)}
            className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all shadow-sm"
          >
            <span>{isLoadingNextPage ? 'Loading Next...' : 'Next'}</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`pt-6 pb-2 border-t border-slate-200 flex flex-col lg:flex-row items-center justify-between gap-4 select-none ${className}`}>
      {/* Results summary counter & Per-Page selector */}
      <div className="flex items-center gap-3 text-xs text-slate-600 flex-wrap justify-center lg:justify-start">
        <div>
          Showing <span className="font-bold text-slate-900 font-mono">{startItem}</span> to{' '}
          <span className="font-bold text-slate-900 font-mono">{endItem}</span> of{' '}
          <span className="font-black text-slate-900 font-mono">{totalItems.toLocaleString()}{continuousNext ? '+' : ''}</span> {itemLabel}
        </div>

        {onItemsPerPageChange && effectiveItemsPerPageOptions.length > 1 && (
          <div className="flex items-center gap-1.5 pl-3 border-l border-slate-200 flex-wrap justify-center">
            <span className="text-slate-500">Per page:</span>
            <div className="flex items-center gap-1 flex-wrap">
              {effectiveItemsPerPageOptions.map(size => (
                <button
                  key={size}
                  type="button"
                  onClick={() => handlePageSizeSelect(size)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-all cursor-pointer ${
                    itemsPerPage === size
                      ? 'bg-slate-900 text-white shadow-2xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {size}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Pagination controls & Buttons */}
      {canMoveBetweenPages ? (
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          {/* First Page */}
          {safeTotalPages > 5 && (
            <button
              type="button"
              disabled={safeCurrentPage <= 1}
              onClick={() => handlePageSelect(1)}
              title="First Page"
              aria-label="Go to first page"
              className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-35 disabled:cursor-not-allowed text-slate-600 cursor-pointer transition-colors shadow-2xs"
            >
              <ChevronsLeft className="w-4 h-4" />
            </button>
          )}

          {/* Previous Button */}
          <button
            type="button"
            disabled={safeCurrentPage <= 1}
            onClick={() => handlePageSelect(safeCurrentPage - 1)}
            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-35 disabled:cursor-not-allowed text-slate-700 text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors shadow-2xs"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Prev</span>
          </button>

          {/* Numbered Page Buttons */}
          <div className="flex items-center gap-1 flex-wrap justify-center">
            {pageNumbers.map((item, idx) => {
              if (item === 'DOTS_LEFT') {
                return (
                  <button
                    key={`dots-left-${idx}`}
                    type="button"
                    onClick={() => handlePageSelect(Math.max(1, safeCurrentPage - 5))}
                    title="Jump back 5 pages"
                    className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:text-blue-600 hover:bg-slate-100 text-xs font-bold cursor-pointer transition-colors"
                  >
                    ...
                  </button>
                );
              }
              if (item === 'DOTS_RIGHT') {
                return (
                  <button
                    key={`dots-right-${idx}`}
                    type="button"
                    onClick={() => handlePageSelect(continuousNext ? safeCurrentPage + 5 : Math.min(safeTotalPages, safeCurrentPage + 5))}
                    title="Jump forward 5 pages"
                    className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:text-blue-600 hover:bg-slate-100 text-xs font-bold cursor-pointer transition-colors"
                  >
                    ...
                  </button>
                );
              }

              const pageNum = item as number;
              const isActive = pageNum === safeCurrentPage;

              return (
                <button
                  key={`page-${pageNum}`}
                  type="button"
                  onClick={() => handlePageSelect(pageNum)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`w-8 h-8 min-w-[32px] flex items-center justify-center rounded-lg text-xs font-black transition-all cursor-pointer ${
                    isActive
                      ? 'bg-blue-600 text-white shadow-xs ring-2 ring-blue-600/30'
                      : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100 hover:border-slate-300'
                  }`}
                >
                  {pageNum}
                </button>
              );
            })}
          </div>

          {/* Next Button */}
          <button
            type="button"
            disabled={!continuousNext && safeCurrentPage >= safeTotalPages}
            onClick={() => handlePageSelect(safeCurrentPage + 1)}
            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-35 disabled:cursor-not-allowed text-slate-700 text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors shadow-2xs"
          >
            <span>Next</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>

          {/* Last Page / Advance +3 Pages */}
          {safeTotalPages > 5 && (
            <button
              type="button"
              disabled={!continuousNext && safeCurrentPage >= safeTotalPages}
              onClick={() => handlePageSelect(continuousNext && safeCurrentPage >= safeTotalPages ? safeTotalPages + 2 : safeTotalPages)}
              title={continuousNext ? 'Load More Pages Ahead' : 'Last Page'}
              aria-label={continuousNext ? 'Go to further pages' : 'Go to last page'}
              className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-35 disabled:cursor-not-allowed text-slate-600 cursor-pointer transition-colors shadow-2xs"
            >
              <ChevronsRight className="w-4 h-4" />
            </button>
          )}

          {/* Direct Page Jump */}
          {(safeTotalPages > 3 || continuousNext) && (
            <form onSubmit={handleJumpSubmit} className="flex items-center gap-1 pl-2 border-l border-slate-200 ml-1">
              <span className="text-[11px] text-slate-400 hidden sm:inline">Go to:</span>
              <input
                type="number"
                min={1}
                max={continuousNext ? undefined : safeTotalPages}
                value={jumpPageInput}
                onChange={(e) => setJumpPageInput(e.target.value)}
                placeholder={`${safeCurrentPage}`}
                className="w-12 h-8 px-1.5 py-1 text-xs text-center font-bold border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white"
              />
              <button
                type="submit"
                disabled={!jumpPageInput}
                className="h-8 px-2 rounded-lg bg-slate-100 hover:bg-blue-600 hover:text-white text-slate-700 text-[11px] font-bold transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer flex items-center gap-0.5"
              >
                <span>Go</span>
                <ArrowRight className="w-2.5 h-2.5" />
              </button>
            </form>
          )}
        </div>
      ) : (
        <div className="flex items-center gap-2 text-xs text-slate-500 font-medium bg-slate-50 border border-slate-200/80 px-3 py-1.5 rounded-xl">
          <span className="font-bold text-slate-700">Page 1 of 1</span>
          <span aria-hidden="true">·</span>
          <span>All {totalItems.toLocaleString()} {itemLabel} shown</span>
        </div>
      )}
    </div>
  );
};
