import React, { useEffect, useRef, useState } from 'react';
import {
  Droplets,
  Flame,
  Wheat,
  Package,
  Fish,
  Coffee,
  Building2,
  FlaskConical,
  Factory,
  Anchor,
  Pencil,
  Layers,
} from 'lucide-react';
import { isStrictAdminSessionActive } from '../../utils/adminImageInspectorEvent';

export interface SmartTradeImageProps {
  src?: string | null;
  title?: string;
  category?: string;
  alt?: string;
  className?: string;
  imgClassName?: string;
  aspectClassName?: string;
  loading?: 'lazy' | 'eager';
  /** Must be explicitly verified Admin JWT session state (also double-checked via isStrictAdminSessionActive) */
  isAuthenticatedAdmin?: boolean;
  onEditPhoto?: () => void;
  /** Optional version token to bust browser image cache after live replacement */
  cacheBustToken?: string | number;
  priority?: boolean;
}

/**
 * Produces a concise, SEO-clean alt attribute (<= 60 chars) without verbose tender suffixes.
 */
export function sanitizeTradeAltText(raw?: string, fallbackTitle?: string, fallbackCategory?: string): string {
  let text = (raw || fallbackTitle || fallbackCategory || 'Global B2B Commodity')
    .replace(/\s*[-|–—]\s*Verified Buyer Sourcing Tender\s*\|\s*Trade Heaven\s*/gi, '')
    .replace(/\s*\|\s*Trade Heaven\s*/gi, '')
    .replace(/\s*[-|–—]\s*Global B2B Trade\s*/gi, '')
    .replace(/\s*[-|–—]\s*Buyers?\s*&\s*Suppliers?\s*/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!text) text = 'Global B2B Commodity';
  if (text.length <= 60) return text;
  const trimmed = text.slice(0, 57);
  const lastSpace = trimmed.lastIndexOf(' ');
  return (lastSpace > 24 ? trimmed.slice(0, lastSpace) : trimmed).replace(/[,:;.-]+$/, '').trim() + '…';
}

function resolveSectorStyle(category?: string, title?: string): {
  label: string;
  gradient: string;
  Icon: React.ComponentType<{ className?: string }>;
} {
  const hay = `${category || ''} ${title || ''}`.toLowerCase();
  if (/jet|aviation|jp54/.test(hay)) {
    return { label: 'Jet Fuel A1', gradient: 'from-slate-900 via-blue-950 to-slate-800', Icon: Flame };
  }
  if (/en590|diesel|fuel|petrol|gasoil|crude|energy/.test(hay)) {
    return { label: 'EN590 Diesel & Energy', gradient: 'from-slate-900 via-slate-800 to-amber-950', Icon: Droplets };
  }
  if (/seafood|prawn|shrimp|fish|salmon|tuna|crab|lobster/.test(hay)) {
    return { label: 'Frozen Seafood', gradient: 'from-slate-900 via-cyan-950 to-slate-800', Icon: Fish };
  }
  if (/coffee|arabica|robusta/.test(hay)) {
    return { label: 'Coffee Beans', gradient: 'from-stone-900 via-amber-950 to-slate-900', Icon: Coffee };
  }
  if (/sugar|icumsa|rice|basmati|grain|wheat|corn|olive|food|agri/.test(hay)) {
    return { label: category?.trim() || 'Agriculture & Food', gradient: 'from-slate-900 via-emerald-950 to-slate-800', Icon: Wheat };
  }
  if (/urea|fertilizer|caustic|chemical|polymer|resin|soda/.test(hay)) {
    return { label: category?.trim() || 'Chemicals & Inputs', gradient: 'from-slate-900 via-indigo-950 to-slate-800', Icon: FlaskConical };
  }
  if (/cement|clinker|construction|building|steel|rebar/.test(hay)) {
    return { label: category?.trim() || 'Construction Materials', gradient: 'from-slate-900 via-slate-800 to-zinc-800', Icon: Building2 };
  }
  if (/copper|metal|mineral|coal|iron|alumin|nickel/.test(hay)) {
    return { label: category?.trim() || 'Metals & Minerals', gradient: 'from-slate-900 via-zinc-900 to-slate-800', Icon: Layers };
  }
  if (/machinery|equipment|industrial|plant/.test(hay)) {
    return { label: category?.trim() || 'Industrial Machinery', gradient: 'from-slate-900 via-slate-800 to-blue-950', Icon: Factory };
  }
  if (/logistics|shipping|freight|cargo|port/.test(hay)) {
    return { label: 'Global Trade Logistics', gradient: 'from-slate-900 via-sky-950 to-slate-800', Icon: Anchor };
  }
  return { label: (category || 'Trade Heaven Verified').slice(0, 28), gradient: 'from-slate-900 via-slate-800 to-blue-950', Icon: Package };
}

function appendCacheBust(url: string, token?: string | number): string {
  if (!token || !url || url.startsWith('data:')) return url;
  if (url.includes('t=')) return url;
  const sep = url.includes('?') ? '&' : '?';
  return `${url}${sep}t=${encodeURIComponent(String(token))}`;
}

export const SmartTradeImage: React.FC<SmartTradeImageProps> = ({
  src,
  title,
  category,
  alt,
  className = '',
  imgClassName = '',
  aspectClassName = 'aspect-[4/3]',
  loading = 'lazy',
  isAuthenticatedAdmin = false,
  onEditPhoto,
  cacheBustToken,
  priority = false,
}) => {
  const [failed, setFailed] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const resolvedSrc = src && typeof src === 'string' && src.trim() !== ''
    ? appendCacheBust(src.trim(), cacheBustToken)
    : '';
  const safeAlt = sanitizeTradeAltText(alt, title, category);
  const sector = resolveSectorStyle(category, title);
  const SectorIcon = sector.Icon;

  useEffect(() => {
    setFailed(false);
  }, [resolvedSrc]);

  useEffect(() => {
    const el = imgRef.current;
    if (!el || !resolvedSrc) return;
    if (el.complete && el.naturalWidth === 0) {
      setFailed(true);
    }
  }, [resolvedSrc]);

  const showEditPill = Boolean(onEditPhoto) && isAuthenticatedAdmin && isStrictAdminSessionActive();

  return (
    <div className={`relative ${aspectClassName} w-full overflow-hidden bg-slate-100 select-none ${className}`}>
      {!failed && resolvedSrc ? (
        <img
          ref={imgRef}
          src={resolvedSrc}
          alt={safeAlt}
          loading={priority ? 'eager' : loading}
          decoding={priority ? 'sync' : 'async'}
          onError={() => setFailed(true)}
          onLoad={(e) => {
            if (e.currentTarget.naturalWidth === 0) {
              setFailed(true);
            }
          }}
          className={`w-full h-full object-cover object-center transition-transform duration-300 ${imgClassName}`}
        />
      ) : (
        <div
          role="img"
          aria-label={safeAlt}
          className={`w-full h-full bg-gradient-to-br ${sector.gradient} flex flex-col items-center justify-center px-4 text-center`}
        >
          <div className="w-11 h-11 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center mb-2.5">
            <SectorIcon className="w-5 h-5 text-blue-200" />
          </div>
          <span className="text-[11px] font-semibold tracking-wide text-white/95 line-clamp-1 max-w-[90%]">
            {sector.label}
          </span>
          <span className="text-[10px] font-medium text-slate-300/80 mt-0.5 tracking-wider uppercase">
            Trade Heaven
          </span>
        </div>
      )}

      {showEditPill && (
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onEditPhoto?.();
          }}
          className="absolute top-2 right-2 z-20 inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-900/85 hover:bg-blue-700 text-white text-[11px] font-semibold shadow-sm border border-white/15 backdrop-blur-xs transition-colors"
          title="Replace photo (Admin only)"
        >
          <Pencil className="w-3 h-3" />
          Edit Photo
        </button>
      )}
    </div>
  );
};

export default SmartTradeImage;
