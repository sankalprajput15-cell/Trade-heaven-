import React from 'react';
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  FileText,
  Pencil,
  Trash2,
} from 'lucide-react';
import { useSiteCms } from '../../context/SiteCmsContext';
import { CmsBlockRecord, parseVideoEmbedUrl, sanitizeCmsUrl } from '../../services/cmsService';

interface CmsTextProps {
  cmsKey: string;
  pageKey?: string;
  defaultValue: string;
  as?: 'span' | 'p' | 'h1' | 'h2' | 'h3' | 'h4' | 'div';
  className?: string;
}

export const CmsText: React.FC<CmsTextProps> = ({
  cmsKey,
  pageKey = 'global',
  defaultValue,
  as = 'span',
  className = '',
}) => {
  const { getText, isElementHidden, canUseLiveEdit, isLiveEditMode, openElementEditor } = useSiteCms();
  const hidden = isElementHidden(cmsKey);
  const text = getText(cmsKey, defaultValue);

  if (hidden && !(canUseLiveEdit && isLiveEditMode)) {
    return null;
  }

  const Tag = as;
  const editActive = canUseLiveEdit && isLiveEditMode;

  return (
    <Tag
      className={`${className} ${
        editActive
          ? `cursor-pointer outline-dashed outline-1 outline-amber-500/80 rounded px-0.5 hover:bg-amber-500/10 transition-colors ${
              hidden ? 'opacity-45 line-through' : ''
            }`
          : ''
      }`}
      title={editActive ? `Click to edit: ${cmsKey}` : undefined}
      onClick={
        editActive
          ? e => {
              e.preventDefault();
              e.stopPropagation();
              openElementEditor({
                elementKey: cmsKey,
                pageKey,
                elementType: 'text',
                defaultValue,
              });
            }
          : undefined
      }
    >
      {text}
    </Tag>
  );
};

interface CmsLinkProps {
  cmsKey: string;
  pageKey?: string;
  defaultLabel: string;
  defaultHref: string;
  className?: string;
  target?: string;
  onClick?: () => void;
  children?: React.ReactNode;
}

export const CmsLink: React.FC<CmsLinkProps> = ({
  cmsKey,
  pageKey = 'global',
  defaultLabel,
  defaultHref,
  className = '',
  target,
  onClick,
  children,
}) => {
  const { getOverride, isElementHidden, canUseLiveEdit, isLiveEditMode, openElementEditor } = useSiteCms();
  const ov = getOverride(cmsKey);
  const hidden = isElementHidden(cmsKey);
  if (hidden && !(canUseLiveEdit && isLiveEditMode)) return null;

  const label = ov?.content_value || defaultLabel;
  const href = sanitizeCmsUrl(ov?.href_value || defaultHref) || '#';
  const editActive = canUseLiveEdit && isLiveEditMode;

  return (
    <a
      href={href}
      target={target}
      rel={target === '_blank' ? 'noopener noreferrer' : undefined}
      className={`${className} ${
        editActive ? 'outline-dashed outline-1 outline-amber-500/80 cursor-pointer' : ''
      } ${hidden ? 'opacity-45 line-through' : ''}`}
      onClick={e => {
        if (editActive) {
          e.preventDefault();
          e.stopPropagation();
          openElementEditor({
            elementKey: cmsKey,
            pageKey,
            elementType: 'link',
            defaultValue: defaultLabel,
            defaultHref,
          });
          return;
        }
        if (onClick) {
          e.preventDefault();
          onClick();
        }
      }}
    >
      {children || label}
    </a>
  );
};

interface CmsMediaProps {
  cmsKey: string;
  pageKey?: string;
  defaultSrc: string;
  defaultAlt: string;
  className?: string;
}

export const CmsMedia: React.FC<CmsMediaProps> = ({
  cmsKey,
  pageKey = 'global',
  defaultSrc,
  defaultAlt,
  className = '',
}) => {
  const { getOverride, isElementHidden, canUseLiveEdit, isLiveEditMode, openElementEditor } = useSiteCms();
  const ov = getOverride(cmsKey);
  const hidden = isElementHidden(cmsKey);
  if (hidden && !(canUseLiveEdit && isLiveEditMode)) return null;

  const src = sanitizeCmsUrl(ov?.content_value || defaultSrc);
  const alt = ov?.media_alt || defaultAlt;
  const editActive = canUseLiveEdit && isLiveEditMode;

  if (!src) return null;

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      className={`${className} ${
        editActive ? 'outline-dashed outline-2 outline-amber-500 cursor-pointer' : ''
      } ${hidden ? 'opacity-40' : ''}`}
      onClick={
        editActive
          ? e => {
              e.preventDefault();
              e.stopPropagation();
              openElementEditor({
                elementKey: cmsKey,
                pageKey,
                elementType: 'image',
                defaultValue: defaultSrc,
                defaultAlt,
              });
            }
          : undefined
      }
    />
  );
};

function safeParseBlockPayload(raw: string): Record<string, any> {
  try {
    const parsed = JSON.parse(raw || '{}');
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

interface CmsDynamicZoneProps {
  pageKey: string;
  zoneKey?: string;
  className?: string;
}

export const CmsDynamicZone: React.FC<CmsDynamicZoneProps> = ({
  pageKey,
  zoneKey = 'main',
  className = '',
}) => {
  const {
    getZoneBlocks,
    canUseLiveEdit,
    isLiveEditMode,
    saveBlock,
    removeBlock,
    reorderZoneBlocks,
  } = useSiteCms();

  const items = getZoneBlocks(pageKey, zoneKey);
  const editActive = canUseLiveEdit && isLiveEditMode;

  if (items.length === 0) {
    return null;
  }

  const moveBlock = async (index: number, delta: -1 | 1) => {
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= items.length) return;
    const ids = items.map(b => b.id);
    const [moved] = ids.splice(index, 1);
    ids.splice(targetIdx, 0, moved);
    await reorderZoneBlocks(ids);
  };

  const renderBlockContent = (block: CmsBlockRecord) => {
    const p = safeParseBlockPayload(block.payload_json);
    const title = String(p.title || '');
    const body = String(p.body || p.description || '');
    const ctaLabel = String(p.ctaLabel || '');
    const ctaHref = sanitizeCmsUrl(p.ctaHref || '');
    const mediaUrl = sanitizeCmsUrl(p.mediaUrl || p.imageUrl || p.fileUrl || '');

    switch (block.block_type) {
      case 'hero_banner':
      case 'cta_banner':
        return (
          <div className="rounded-xl bg-slate-900 text-white p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5">
            <div className="space-y-2 max-w-2xl">
              {title && <h3 className="text-xl sm:text-2xl font-bold tracking-tight">{title}</h3>}
              {body && <p className="text-sm sm:text-base text-slate-200 leading-relaxed">{body}</p>}
            </div>
            {ctaLabel && ctaHref && (
              <a
                href={ctaHref}
                className="inline-flex items-center justify-center rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm px-5 py-2.5 shrink-0 transition-colors"
              >
                {ctaLabel}
              </a>
            )}
          </div>
        );

      case 'image_card':
        return (
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden grid sm:grid-cols-2">
            {mediaUrl && (
              <img src={mediaUrl} alt={title || 'Trade Heaven'} className="w-full h-56 sm:h-full object-cover" loading="lazy" />
            )}
            <div className="p-6 flex flex-col justify-center gap-3">
              {title && <h3 className="text-lg font-bold text-slate-900">{title}</h3>}
              {body && <p className="text-sm text-slate-600 leading-relaxed">{body}</p>}
              {ctaLabel && ctaHref && (
                <a href={ctaHref} className="text-sm font-semibold text-amber-700 hover:text-amber-800">
                  {ctaLabel}
                </a>
              )}
            </div>
          </div>
        );

      case 'video_card':
      case 'testimonial_embed': {
        const parsed = parseVideoEmbedUrl(mediaUrl, p.sourceType || 'youtube');
        return (
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            {parsed.embedUrl && (
              <div className="aspect-video bg-slate-950">
                {parsed.isDirectVideo ? (
                  <video src={parsed.embedUrl} controls className="w-full h-full object-cover" />
                ) : (
                  <iframe
                    src={parsed.embedUrl}
                    title={title || 'Video Showcase'}
                    className="w-full h-full border-0"
                    allow="accelerometer; autoplay; encrypted-media; picture-in-picture"
                    allowFullScreen
                    loading="lazy"
                  />
                )}
              </div>
            )}
            {(title || body) && (
              <div className="p-5 space-y-1.5">
                {title && <h3 className="text-base font-bold text-slate-900">{title}</h3>}
                {body && <p className="text-sm text-slate-600">{body}</p>}
              </div>
            )}
          </div>
        );
      }

      case 'metrics_row': {
        const metrics: Array<{ label?: string; value?: string }> = Array.isArray(p.items) ? p.items : [];
        return (
          <div className="rounded-xl border border-slate-200 bg-white p-6 grid grid-cols-2 lg:grid-cols-4 gap-6">
            {metrics.map((m, idx) => (
              <div key={idx} className="text-center">
                <div className="text-2xl font-bold text-slate-900">{String(m.value || '')}</div>
                <div className="text-xs font-medium text-slate-500 mt-1">{String(m.label || '')}</div>
              </div>
            ))}
          </div>
        );
      }

      case 'faq_item':
        return (
          <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-2">
            {title && <h4 className="text-sm font-bold text-slate-900">{title}</h4>}
            {body && <p className="text-sm text-slate-600 leading-relaxed">{body}</p>}
          </div>
        );

      case 'feature_grid': {
        const cards: Array<{ title?: string; description?: string }> = Array.isArray(p.items) ? p.items : [];
        return (
          <div className="space-y-4">
            {title && <h3 className="text-xl font-bold text-slate-900">{title}</h3>}
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {cards.map((c, idx) => (
                <div key={idx} className="rounded-xl border border-slate-200 bg-white p-5 space-y-2">
                  <div className="text-sm font-bold text-slate-900">{String(c.title || '')}</div>
                  <p className="text-sm text-slate-600">{String(c.description || '')}</p>
                </div>
              ))}
            </div>
          </div>
        );
      }

      case 'pdf_brochure':
        return (
          <div className="rounded-xl border border-slate-200 bg-white p-5 flex items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <FileText className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-bold text-slate-900">{title || 'Brochure Document'}</div>
                {body && <p className="text-xs text-slate-600 mt-0.5">{body}</p>}
              </div>
            </div>
            {mediaUrl && (
              <a
                href={mediaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold px-4 py-2 shrink-0"
              >
                {ctaLabel || 'Open PDF'}
              </a>
            )}
          </div>
        );

      case 'custom_notice':
        return (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
            {title && <strong className="font-semibold mr-2">{title}</strong>}
            <span>{body}</span>
          </div>
        );

      case 'heading_text':
      default:
        return (
          <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-2">
            {title && <h3 className="text-xl font-bold text-slate-900">{title}</h3>}
            {body && <p className="text-sm sm:text-base text-slate-600 leading-relaxed whitespace-pre-line">{body}</p>}
          </div>
        );
    }
  };

  return (
    <div className={`space-y-4 ${className}`} data-cms-zone={`${pageKey}:${zoneKey}`}>
      {items.map((block, idx) => (
        <div
          key={block.id}
          className={`relative ${Number(block.is_hidden) === 1 ? 'opacity-50' : ''} ${
            editActive ? 'rounded-xl ring-1 ring-dashed ring-amber-500 p-1' : ''
          }`}
        >
          {editActive && (
            <div className="flex items-center justify-end gap-1.5 mb-2 px-2 py-1 bg-slate-900 text-white rounded-lg text-xs">
              <span className="mr-auto font-medium text-amber-300">
                Block #{block.id} • {block.block_type}
              </span>
              <button
                type="button"
                onClick={() => void moveBlock(idx, -1)}
                disabled={idx === 0}
                className="p-1 hover:bg-slate-700 rounded disabled:opacity-30 cursor-pointer"
                title="Move up"
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => void moveBlock(idx, 1)}
                disabled={idx === items.length - 1}
                className="p-1 hover:bg-slate-700 rounded disabled:opacity-30 cursor-pointer"
                title="Move down"
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  void saveBlock({
                    ...block,
                    is_hidden: Number(block.is_hidden) === 1 ? 0 : 1,
                  })
                }
                className="p-1 hover:bg-slate-700 rounded cursor-pointer"
                title={Number(block.is_hidden) === 1 ? 'Show block' : 'Hide block'}
              >
                {Number(block.is_hidden) === 1 ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={() =>
                  window.dispatchEvent(new CustomEvent('th_open_universal_cms_admin', { detail: { tab: 'PAGES' } }))
                }
                className="p-1 hover:bg-slate-700 rounded cursor-pointer"
                title="Edit in CMS Manager"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => void removeBlock(block.id)}
                className="p-1 hover:bg-red-600 rounded cursor-pointer"
                title="Delete block"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
          {renderBlockContent(block)}
        </div>
      ))}
    </div>
  );
};
