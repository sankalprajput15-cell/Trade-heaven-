import React from 'react';
import { ScanSearch, Search } from 'lucide-react';
import {
  resolvePublicTradeHeavenImageUrl,
  getGoogleLensUrl,
  getBingVisualSearchUrl,
} from '../../utils/reverseImageCheck';

interface ReverseImageCheckLinksProps {
  url?: string | null;
  compact?: boolean;
  className?: string;
}

export const ReverseImageCheckLinks: React.FC<ReverseImageCheckLinksProps> = ({
  url,
  compact = false,
  className = '',
}) => {
  const publicUrl = resolvePublicTradeHeavenImageUrl(url);
  if (!publicUrl) return null;

  const lensHref = getGoogleLensUrl(publicUrl);
  const bingHref = getBingVisualSearchUrl(publicUrl);

  const btnCls = compact
    ? 'inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 hover:text-blue-700 text-[10px] font-semibold transition-colors whitespace-nowrap'
    : 'inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 bg-white hover:bg-blue-50 text-slate-700 hover:text-blue-800 hover:border-blue-300 text-[10px] font-semibold transition-colors whitespace-nowrap';

  return (
    <div
      className={`inline-flex items-center gap-1 flex-wrap ${className}`}
      onClick={e => e.stopPropagation()}
    >
      <a
        href={lensHref}
        target="_blank"
        rel="noopener noreferrer"
        title="Verify origin with Google Lens (Desktop)"
        className={btnCls}
      >
        <ScanSearch className="w-3 h-3 shrink-0" />
        <span>Lens Check</span>
      </a>
      <a
        href={bingHref}
        target="_blank"
        rel="noopener noreferrer"
        title="Reverse-image verify with Bing Visual Search (Mobile & Desktop)"
        className={btnCls}
      >
        <Search className="w-3 h-3 shrink-0" />
        <span>Visual Search</span>
      </a>
    </div>
  );
};

export default ReverseImageCheckLinks;
