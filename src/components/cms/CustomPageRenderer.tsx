import React, { useState, useMemo } from 'react';
import {
  ArrowRight,
  ArrowUp,
  ArrowDown,
  CheckCircle2,
  ChevronDown,
  Copy,
  Edit3,
  ExternalLink,
  Layers,
  Mail,
  MapPin,
  Package,
  Plus,
  Send,
  ShieldCheck,
  Star,
  Trash2,
  Building2,
  FileText,
  AlertCircle
} from 'lucide-react';
import { ActiveView, Currency, Product, RfqRequirement } from '../../types';
import {
  CustomPageDefinition,
  CustomPageSection,
  CustomPageColumn,
  CustomPageWidget,
  CustomPageWidgetType,
  sanitizeCustomHtmlMarkup
} from '../../types/customPageTypes';
import { getCatalogCompanies } from '../../data/catalogLoader';
import { SafeImage } from '../common/SafeImage';
import { api } from '../../services/apiService';

interface CustomPageRendererProps {
  page: CustomPageDefinition;
  selectedCurrency?: Currency;
  products?: Product[];
  rfqs?: RfqRequirement[];
  onNavigate?: (view: ActiveView | string, options?: any) => void;
  onSelectProduct?: (product: Product) => void;
  onOpenStorefront?: (companyId: string) => void;
  onSelectRfq?: (rfq: RfqRequirement) => void;
  onOpenCreateRfq?: () => void;
  onOpenContactModal?: (prefill?: any) => void;
  onOpenRegisterFree?: () => void;
  // Admin Live Controls (public view)
  isAdmin?: boolean;
  onEditInBuilder?: (pageId: string) => void;
  // Elementor Builder WYSIWYG Canvas Mode
  builderMode?: boolean;
  deviceMode?: 'desktop' | 'tablet' | 'mobile';
  selectedSectionId?: string | null;
  selectedWidgetId?: string | null;
  onSelectSection?: (sectionId: string) => void;
  onSelectWidget?: (sectionId: string, columnId: string, widgetId: string) => void;
  onMoveSection?: (sectionId: string, dir: -1 | 1) => void;
  onDuplicateSection?: (sectionId: string) => void;
  onDeleteSection?: (sectionId: string) => void;
  onMoveWidget?: (sectionId: string, columnId: string, widgetId: string, dir: -1 | 1) => void;
  onDuplicateWidget?: (sectionId: string, columnId: string, widgetId: string) => void;
  onDeleteWidget?: (sectionId: string, columnId: string, widgetId: string) => void;
  onQuickAddWidgetToColumn?: (sectionId: string, columnId: string, widgetType?: CustomPageWidgetType) => void;
  onDropPaletteOrWidget?: (
    targetSectionId: string,
    targetColumnId: string,
    targetIndex: number | null,
    payloadRaw: string
  ) => void;
}

const COL_SPAN_CLASS: Record<number, string> = {
  1: 'md:col-span-1',
  2: 'md:col-span-2',
  3: 'md:col-span-3',
  4: 'md:col-span-4',
  5: 'md:col-span-5',
  6: 'md:col-span-6',
  7: 'md:col-span-7',
  8: 'md:col-span-8',
  9: 'md:col-span-9',
  10: 'md:col-span-10',
  11: 'md:col-span-11',
  12: 'md:col-span-12'
};

const PADDING_Y_CLASS: Record<string, string> = {
  none: 'py-0',
  sm: 'py-5 sm:py-6',
  md: 'py-8 sm:py-12',
  lg: 'py-12 sm:py-16',
  xl: 'py-16 sm:py-24'
};

const WIDGET_PADDING_CLASS: Record<string, string> = {
  none: '',
  sm: 'p-3 sm:p-4',
  md: 'p-5 sm:p-6',
  lg: 'p-6 sm:p-8'
};

const BORDER_RADIUS_CLASS: Record<string, string> = {
  none: 'rounded-none',
  sm: 'rounded-md',
  md: 'rounded-lg',
  xl: 'rounded-2xl',
  '2xl': 'rounded-3xl'
};

const SHADOW_CLASS: Record<string, string> = {
  none: '',
  sm: 'shadow-sm',
  md: 'shadow-md',
  lg: 'shadow-xl'
};

function normalizeExternalUrl(raw?: string): string | null {
  const val = String(raw || '').trim();
  if (!val) return null;
  if (/^(https?:\/\/|mailto:|tel:|\/)/i.test(val)) return val;
  return `https://${val}`;
}

function toSafeEmbedUrl(raw?: string): { kind: 'iframe' | 'video' | 'empty'; src: string } {
  const val = String(raw || '').trim();
  if (!val) return { kind: 'empty', src: '' };
  if (/\.(mp4|webm|ogg)(\?.*)?$/i.test(val)) {
    return { kind: 'video', src: val };
  }
  const ytWatch = val.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{6,})/);
  if (ytWatch?.[1]) {
    return { kind: 'iframe', src: `https://www.youtube.com/embed/${ytWatch[1]}` };
  }
  const vimeo = val.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vimeo?.[1]) {
    return { kind: 'iframe', src: `https://player.vimeo.com/video/${vimeo[1]}` };
  }
  if (/^https?:\/\//i.test(val)) {
    return { kind: 'iframe', src: val };
  }
  return { kind: 'empty', src: '' };
}

function resolveButtonVariantClass(variant?: string, isDarkSection?: boolean): string {
  switch (variant) {
    case 'dark':
      return 'bg-slate-900 hover:bg-slate-800 text-white border border-slate-900';
    case 'emerald':
      return 'bg-emerald-600 hover:bg-emerald-700 text-white border border-emerald-600';
    case 'amber':
      return 'bg-amber-400 hover:bg-amber-300 text-slate-950 border border-amber-400';
    case 'outline':
      return isDarkSection
        ? 'bg-transparent hover:bg-white/10 text-white border border-white/40'
        : 'bg-white hover:bg-slate-50 text-slate-900 border border-slate-300';
    case 'primary':
    default:
      return 'bg-blue-600 hover:bg-blue-700 text-white border border-blue-600';
  }
}

function sanitizeCustomCss(rawCss?: string): string {
  return String(rawCss || '')
    .replace(/<\/?style[^>]*>/gi, '')
    .replace(/expression\s*\(/gi, '')
    .replace(/javascript\s*:/gi, '');
}

const LeadCaptureWidgetView: React.FC<{
  widget: CustomPageWidget;
  isDarkSection: boolean;
  builderMode?: boolean;
}> = ({ widget, isDarkSection, builderMode }) => {
  const p = widget.props || {};
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [quantity, setQuantity] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (builderMode) return;
    if (!name.trim() || !email.trim() || !message.trim()) {
      setErrorMsg('Please enter your name, business email, and inquiry details.');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await api.submitContactInquiry({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        subject: p.defaultSubject || 'Custom Page Inquiry',
        message: `${quantity ? `Target Volume: ${quantity}\n\n` : ''}${message.trim()}`,
        inquiryType: 'BUYER',
        timestamp: new Date().toISOString()
      });
      setSubmitted(true);
      setName('');
      setEmail('');
      setPhone('');
      setQuantity('');
      setMessage('');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to submit inquiry right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className={`rounded-2xl border p-6 sm:p-8 ${
        isDarkSection
          ? 'bg-slate-900/90 border-slate-700 text-white'
          : 'bg-white border-slate-200 text-slate-900 shadow-sm'
      }`}
    >
      <h3 className="text-xl font-bold tracking-tight">
        {p.heading || 'Send Your Inquiry Directly to Trade Heaven Desk'}
      </h3>
      {p.subheading && (
        <p className={`text-sm mt-1.5 leading-relaxed ${isDarkSection ? 'text-slate-300' : 'text-slate-600'}`}>
          {p.subheading}
        </p>
      )}

      {submitted ? (
        <div className="mt-6 p-5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold text-sm">Inquiry Sent to Trade Heaven Desk</div>
            <p className="text-xs text-emerald-800 mt-1">
              Our sourcing desk received your specifications and will respond via corporate email shortly.
            </p>
            <button
              type="button"
              onClick={() => setSubmitted(false)}
              className="mt-3 text-xs font-bold text-emerald-700 underline cursor-pointer"
            >
              Submit another inquiry
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="Your Name / Company *"
              className={`w-full px-3.5 py-2.5 rounded-lg border text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30 ${
                isDarkSection
                  ? 'bg-slate-800 border-slate-700 text-white placeholder-slate-400'
                  : 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400'
              }`}
              required={!builderMode}
            />
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="Business Email *"
              className={`w-full px-3.5 py-2.5 rounded-lg border text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30 ${
                isDarkSection
                  ? 'bg-slate-800 border-slate-700 text-white placeholder-slate-400'
                  : 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400'
              }`}
              required={!builderMode}
            />
          </div>
          {(p.showPhoneField !== false || p.showQuantityField !== false) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {p.showPhoneField !== false && (
                <input
                  type="text"
                  value={phone}
                  onChange={e => setPhone(e.target.value)}
                  placeholder="Phone / WhatsApp (Optional)"
                  className={`w-full px-3.5 py-2.5 rounded-lg border text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30 ${
                    isDarkSection
                      ? 'bg-slate-800 border-slate-700 text-white placeholder-slate-400'
                      : 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400'
                  }`}
                />
              )}
              {p.showQuantityField !== false && (
                <input
                  type="text"
                  value={quantity}
                  onChange={e => setQuantity(e.target.value)}
                  placeholder="Target Quantity & Incoterm (e.g. 500 MT CIF)"
                  className={`w-full px-3.5 py-2.5 rounded-lg border text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30 ${
                    isDarkSection
                      ? 'bg-slate-800 border-slate-700 text-white placeholder-slate-400'
                      : 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400'
                  }`}
                />
              )}
            </div>
          )}
          <textarea
            rows={3}
            value={message}
            onChange={e => setMessage(e.target.value)}
            placeholder="Describe product grade, certifications, destination port, or partnership request *"
            className={`w-full px-3.5 py-2.5 rounded-lg border text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30 ${
              isDarkSection
                ? 'bg-slate-800 border-slate-700 text-white placeholder-slate-400'
                : 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400'
            }`}
            required={!builderMode}
          />
          <button
            type="submit"
            disabled={submitting}
            className="w-full sm:w-auto px-6 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
          >
            <Send className="w-4 h-4 shrink-0" />
            <span>{submitting ? 'Sending...' : p.submitLabel || 'Submit Trade Inquiry'}</span>
          </button>
        </form>
      )}
    </div>
  );
};

const FaqAccordionWidgetView: React.FC<{
  widget: CustomPageWidget;
  isDarkSection: boolean;
}> = ({ widget, isDarkSection }) => {
  const p = widget.props || {};
  const items: Array<{ q: string; a: string }> = Array.isArray(p.items) ? p.items : [];
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <div className="space-y-3">
      {p.heading && (
        <h3 className={`text-xl font-bold tracking-tight ${isDarkSection ? 'text-white' : 'text-slate-900'}`}>
          {p.heading}
        </h3>
      )}
      <div className={`divide-y rounded-2xl border ${isDarkSection ? 'divide-slate-800 border-slate-700 bg-slate-900/50' : 'divide-slate-200 border-slate-200 bg-white'}`}>
        {items.map((item, idx) => {
          const isOpen = openIdx === idx;
          return (
            <div key={idx} className="px-5 py-4">
              <button
                type="button"
                onClick={() => setOpenIdx(isOpen ? null : idx)}
                className="w-full flex items-center justify-between gap-4 text-left cursor-pointer"
              >
                <span className={`font-semibold text-sm sm:text-base ${isDarkSection ? 'text-white' : 'text-slate-900'}`}>
                  {item.q}
                </span>
                <ChevronDown
                  className={`w-4 h-4 shrink-0 transition-transform ${
                    isOpen ? 'rotate-180' : ''
                  } ${isDarkSection ? 'text-slate-400' : 'text-slate-500'}`}
                />
              </button>
              {isOpen && (
                <p className={`mt-2.5 text-sm leading-relaxed ${isDarkSection ? 'text-slate-300' : 'text-slate-600'}`}>
                  {item.a}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const CustomPageRenderer: React.FC<CustomPageRendererProps> = ({
  page,
  products = [],
  rfqs = [],
  onNavigate,
  onSelectProduct,
  onOpenStorefront,
  onSelectRfq,
  onOpenCreateRfq,
  onOpenContactModal,
  onOpenRegisterFree,
  isAdmin = false,
  onEditInBuilder,
  builderMode = false,
  deviceMode = 'desktop',
  selectedSectionId,
  selectedWidgetId,
  onSelectSection,
  onSelectWidget,
  onMoveSection,
  onDuplicateSection,
  onDeleteSection,
  onMoveWidget,
  onDuplicateWidget,
  onDeleteWidget,
  onQuickAddWidgetToColumn,
  onDropPaletteOrWidget
}) => {
  const [dragHoverTarget, setDragHoverTarget] = useState<string | null>(null);
  const allCompanies = useMemo(() => getCatalogCompanies(), []);

  const triggerAction = (actionType?: string, target?: string) => {
    if (builderMode) return;
    const type = String(actionType || 'SITE_VIEW').toUpperCase();
    if (type === 'OPEN_RFQ_MODAL') {
      if (onOpenCreateRfq) onOpenCreateRfq();
      else onNavigate?.('POST_BUY_REQUIREMENT');
      return;
    }
    if (type === 'OPEN_CONTACT_MODAL') {
      if (onOpenContactModal) onOpenContactModal({ targetTitle: page.title });
      else onNavigate?.('CONTACT_US');
      return;
    }
    if (type === 'OPEN_REGISTER') {
      if (onOpenRegisterFree) onOpenRegisterFree();
      else onNavigate?.('ONBOARD_WITH_US');
      return;
    }
    if (type === 'CUSTOM_PAGE' && target) {
      onNavigate?.('CUSTOM_PAGE', { slug: target });
      return;
    }
    if (type === 'EXTERNAL_URL') {
      const safe = normalizeExternalUrl(target);
      if (safe) {
        if (safe.startsWith('/')) {
          window.location.href = safe;
        } else {
          window.open(safe, '_blank', 'noopener,noreferrer');
        }
      }
      return;
    }
    if (target) {
      onNavigate?.(target);
    }
  };

  const renderWidget = (
    widget: CustomPageWidget,
    section: CustomPageSection,
    isDarkSection: boolean
  ) => {
    const p = widget.props || {};
    const st = widget.style || {};
    const alignClass =
      st.textAlign === 'center' ? 'text-center' : st.textAlign === 'right' ? 'text-right' : 'text-left';

    const wrapperStyle: React.CSSProperties = {
      ...(st.marginTop ? { marginTop: `${st.marginTop}px` } : {}),
      ...(st.marginBottom ? { marginBottom: `${st.marginBottom}px` } : {}),
      ...(st.backgroundColor ? { backgroundColor: st.backgroundColor } : {}),
      ...(st.textColor ? { color: st.textColor } : {})
    };

    const wrapperClass = [
      alignClass,
      WIDGET_PADDING_CLASS[st.padding || 'none'] || '',
      BORDER_RADIUS_CLASS[st.borderRadius || 'xl'] || '',
      st.borderWidth === '1'
        ? isDarkSection
          ? 'border border-slate-700'
          : 'border border-slate-200'
        : '',
      SHADOW_CLASS[st.shadow || 'none'] || '',
      st.customClass || ''
    ]
      .filter(Boolean)
      .join(' ');

    let inner: React.ReactNode = null;

    switch (widget.type) {
      case 'hero_banner': {
        const minHeight = Math.max(220, Math.min(680, Number(p.minHeightPx || 360)));
        const overlayOpacity = Math.max(0, Math.min(95, Number(p.overlayOpacity ?? 75)));
        const heroAlign = p.align === 'center' ? 'text-center items-center' : 'text-left items-start';
        inner = (
          <div
            className="relative overflow-hidden rounded-2xl bg-slate-900 text-white flex flex-col justify-center px-6 sm:px-12 py-12"
            style={{ minHeight: `${minHeight}px` }}
          >
            {p.backgroundImageUrl && (
              <SafeImage
                src={p.backgroundImageUrl}
                alt={p.headline || 'Hero Banner'}
                className="absolute inset-0 w-full h-full object-cover"
              />
            )}
            <div
              className="absolute inset-0 bg-gradient-to-r from-slate-950 via-slate-900 to-blue-950"
              style={{ opacity: p.backgroundImageUrl ? overlayOpacity / 100 : 1 }}
            />
            <div className={`relative z-10 max-w-3xl flex flex-col gap-4 ${heroAlign} ${p.align === 'center' ? 'mx-auto' : ''}`}>
              {p.eyebrow && (
                <div className="text-xs font-semibold tracking-wide text-blue-300">
                  {p.eyebrow}
                </div>
              )}
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight leading-tight text-white [text-wrap:balance]">
                {p.headline || 'Page Headline'}
              </h1>
              {p.subheadline && (
                <p className="text-sm sm:text-base text-slate-200 leading-relaxed max-w-2xl">
                  {p.subheadline}
                </p>
              )}
              {(p.primaryCtaLabel || p.secondaryCtaLabel) && (
                <div className={`flex flex-wrap items-center gap-3 pt-2 ${p.align === 'center' ? 'justify-center' : ''}`}>
                  {p.primaryCtaLabel && (
                    <button
                      type="button"
                      onClick={() => triggerAction(p.primaryCtaAction, p.primaryCtaTarget)}
                      className="px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <span>{p.primaryCtaLabel}</span>
                      <ArrowRight className="w-4 h-4 shrink-0" />
                    </button>
                  )}
                  {p.secondaryCtaLabel && (
                    <button
                      type="button"
                      onClick={() => triggerAction(p.secondaryCtaAction, p.secondaryCtaTarget)}
                      className="px-5 py-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/25 text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <span>{p.secondaryCtaLabel}</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        );
        break;
      }

      case 'heading': {
        const tag = String(p.tag || 'h2').toLowerCase();
        const headingClass =
          tag === 'h1'
            ? 'text-3xl sm:text-4xl font-bold tracking-tight'
            : tag === 'h3'
              ? 'text-xl sm:text-2xl font-bold tracking-tight'
              : tag === 'h4'
                ? 'text-lg font-semibold tracking-tight'
                : 'text-2xl sm:text-3xl font-bold tracking-tight';
        const colorCls = st.textColor ? '' : isDarkSection ? 'text-white' : 'text-slate-900';
        const subCls = isDarkSection ? 'text-slate-300' : 'text-slate-500';
        inner = (
          <div className="space-y-1.5">
            {p.kicker && <div className={`text-xs font-semibold ${subCls}`}>{p.kicker}</div>}
            {tag === 'h1' && <h1 className={`${headingClass} ${colorCls} [text-wrap:balance]`}>{p.text || 'Heading'}</h1>}
            {tag === 'h3' && <h3 className={`${headingClass} ${colorCls} [text-wrap:balance]`}>{p.text || 'Heading'}</h3>}
            {tag === 'h4' && <h4 className={`${headingClass} ${colorCls} [text-wrap:balance]`}>{p.text || 'Heading'}</h4>}
            {tag !== 'h1' && tag !== 'h3' && tag !== 'h4' && (
              <h2 className={`${headingClass} ${colorCls} [text-wrap:balance]`}>{p.text || 'Heading'}</h2>
            )}
            {p.showDivider && (
              <div className={`h-px w-16 mt-3 ${st.textAlign === 'center' ? 'mx-auto' : ''} ${isDarkSection ? 'bg-slate-700' : 'bg-slate-300'}`} />
            )}
          </div>
        );
        break;
      }

      case 'rich_text': {
        const paragraphs = String(p.body || '').split(/\n+/).filter(Boolean);
        const bullets: string[] = Array.isArray(p.bullets) ? p.bullets.filter(Boolean) : [];
        inner = (
          <div
            className={`space-y-3 ${
              p.cardSurface
                ? isDarkSection
                  ? 'p-6 rounded-2xl bg-slate-900/70 border border-slate-700'
                  : 'p-6 rounded-2xl bg-slate-50 border border-slate-200'
                : ''
            }`}
          >
            {paragraphs.map((para, i) => (
              <p
                key={i}
                className={`text-sm sm:text-base leading-relaxed ${
                  st.textColor ? '' : isDarkSection ? 'text-slate-200' : 'text-slate-700'
                }`}
              >
                {para}
              </p>
            ))}
            {bullets.length > 0 && (
              <ul className="space-y-2 pt-1">
                {bullets.map((b, i) => (
                  <li
                    key={i}
                    className={`flex items-start gap-2.5 text-sm ${
                      st.textColor ? '' : isDarkSection ? 'text-slate-200' : 'text-slate-700'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
        break;
      }

      case 'image_media': {
        const ratio =
          p.aspectRatio === '4:3'
            ? 'aspect-[4/3]'
            : p.aspectRatio === '1:1'
              ? 'aspect-square'
              : p.aspectRatio === 'auto'
                ? 'h-auto'
                : 'aspect-video';
        const imgNode = (
          <figure className="space-y-2">
            <div className={`overflow-hidden rounded-xl border ${isDarkSection ? 'border-slate-700 bg-slate-800' : 'border-slate-200 bg-slate-100'}`}>
              <SafeImage
                src={p.imageUrl || '/og-image.png'}
                alt={p.alt || 'Custom Page Media'}
                className={`w-full ${ratio} object-cover block`}
              />
            </div>
            {p.caption && (
              <figcaption className={`text-xs ${isDarkSection ? 'text-slate-400' : 'text-slate-500'}`}>
                {p.caption}
              </figcaption>
            )}
          </figure>
        );
        inner =
          p.linkType && p.linkType !== 'NONE' && p.linkTarget && !builderMode ? (
            <div
              onClick={() => triggerAction(p.linkType, p.linkTarget)}
              className="cursor-pointer group"
            >
              {imgNode}
            </div>
          ) : (
            imgNode
          );
        break;
      }

      case 'cta_button_row': {
        const justify =
          st.textAlign === 'center' ? 'justify-center' : st.textAlign === 'right' ? 'justify-end' : 'justify-start';
        inner = (
          <div className={`flex flex-wrap items-center gap-3 ${justify}`}>
            {p.primaryLabel && (
              <button
                type="button"
                onClick={() => triggerAction(p.primaryAction, p.primaryTarget)}
                className={`px-5 py-2.5 rounded-lg font-semibold text-sm inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${resolveButtonVariantClass(
                  p.primaryVariant,
                  isDarkSection
                )}`}
              >
                <span>{p.primaryLabel}</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            )}
            {p.secondaryLabel && (
              <button
                type="button"
                onClick={() => triggerAction(p.secondaryAction, p.secondaryTarget)}
                className={`px-5 py-2.5 rounded-lg font-semibold text-sm inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${resolveButtonVariantClass(
                  p.secondaryVariant || 'outline',
                  isDarkSection
                )}`}
              >
                <span>{p.secondaryLabel}</span>
              </button>
            )}
          </div>
        );
        break;
      }

      case 'feature_cards': {
        const cols = Number(p.columns || 3);
        const gridCls =
          cols === 4
            ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
            : cols === 2
              ? 'grid-cols-1 sm:grid-cols-2'
              : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';
        const items: Array<{ title: string; description: string; tag?: string }> = Array.isArray(p.items) ? p.items : [];
        inner = (
          <div className={`grid ${gridCls} gap-5`}>
            {items.map((item, idx) => (
              <div
                key={idx}
                className={`p-5 rounded-xl border ${
                  isDarkSection
                    ? 'bg-slate-900/70 border-slate-700 text-white'
                    : 'bg-white border-slate-200 text-slate-900'
                }`}
              >
                {item.tag && (
                  <div className={`text-xs font-medium mb-1.5 ${isDarkSection ? 'text-blue-300' : 'text-blue-600'}`}>
                    {item.tag}
                  </div>
                )}
                <h4 className="text-base font-bold leading-snug">{item.title}</h4>
                <p className={`text-sm mt-2 leading-relaxed ${isDarkSection ? 'text-slate-300' : 'text-slate-600'}`}>
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        );
        break;
      }

      case 'stats_counter': {
        const cols = Number(p.columns || 4);
        const gridCls =
          cols === 2
            ? 'grid-cols-1 sm:grid-cols-2'
            : cols === 3
              ? 'grid-cols-1 sm:grid-cols-3'
              : 'grid-cols-2 lg:grid-cols-4';
        const items: Array<{ value: string; label: string; sublabel?: string }> = Array.isArray(p.items) ? p.items : [];
        inner = (
          <div className={`grid ${gridCls} gap-4 sm:gap-6`}>
            {items.map((stat, idx) => (
              <div
                key={idx}
                className={`p-5 rounded-xl border ${
                  isDarkSection
                    ? 'bg-slate-900/70 border-slate-700 text-white'
                    : 'bg-white border-slate-200 text-slate-900'
                }`}
              >
                <div className="text-2xl sm:text-3xl font-bold tabular-nums tracking-tight">
                  {stat.value}
                </div>
                <div className={`text-sm font-semibold mt-1 ${isDarkSection ? 'text-slate-200' : 'text-slate-800'}`}>
                  {stat.label}
                </div>
                {stat.sublabel && (
                  <div className={`text-xs mt-0.5 ${isDarkSection ? 'text-slate-400' : 'text-slate-500'}`}>
                    {stat.sublabel}
                  </div>
                )}
              </div>
            ))}
          </div>
        );
        break;
      }

      case 'split_media_content': {
        const imageRight = p.imagePosition === 'right';
        const bullets: string[] = Array.isArray(p.bullets) ? p.bullets.filter(Boolean) : [];
        inner = (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-stretch">
            <div className={`lg:col-span-6 ${imageRight ? 'lg:order-2' : 'lg:order-1'}`}>
              <div className={`h-full min-h-[240px] rounded-2xl overflow-hidden border ${isDarkSection ? 'border-slate-700 bg-slate-800' : 'border-slate-200 bg-slate-100'}`}>
                <SafeImage
                  src={p.imageUrl || '/og-image.png'}
                  alt={p.heading || 'Feature Visual'}
                  className="w-full h-full object-cover block"
                />
              </div>
            </div>
            <div className={`lg:col-span-6 flex flex-col justify-center space-y-4 ${imageRight ? 'lg:order-1' : 'lg:order-2'}`}>
              {p.eyebrow && (
                <div className={`text-xs font-semibold ${isDarkSection ? 'text-blue-300' : 'text-blue-600'}`}>
                  {p.eyebrow}
                </div>
              )}
              <h3 className={`text-2xl sm:text-3xl font-bold tracking-tight [text-wrap:balance] ${isDarkSection ? 'text-white' : 'text-slate-900'}`}>
                {p.heading}
              </h3>
              {p.body && (
                <p className={`text-sm sm:text-base leading-relaxed ${isDarkSection ? 'text-slate-300' : 'text-slate-600'}`}>
                  {p.body}
                </p>
              )}
              {bullets.length > 0 && (
                <ul className="space-y-2">
                  {bullets.map((b, i) => (
                    <li key={i} className={`flex items-start gap-2.5 text-sm ${isDarkSection ? 'text-slate-200' : 'text-slate-700'}`}>
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              )}
              {p.ctaLabel && (
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => triggerAction(p.ctaAction, p.ctaTarget)}
                    className="px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span>{p.ctaLabel}</span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </button>
                </div>
              )}
            </div>
          </div>
        );
        break;
      }

      case 'pricing_tiers': {
        const tiers: any[] = Array.isArray(p.tiers) ? p.tiers : [];
        inner = (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {tiers.map((tier, idx) => {
              const highlighted = Boolean(tier.highlighted);
              return (
                <div
                  key={idx}
                  className={`rounded-2xl border p-6 flex flex-col justify-between ${
                    highlighted
                      ? 'bg-slate-900 text-white border-blue-500 shadow-lg'
                      : isDarkSection
                        ? 'bg-slate-900/70 border-slate-700 text-white'
                        : 'bg-white border-slate-200 text-slate-900'
                  }`}
                >
                  <div className="space-y-4">
                    <div>
                      {tier.audience && (
                        <div className={`text-xs font-medium ${highlighted ? 'text-blue-300' : isDarkSection ? 'text-slate-400' : 'text-slate-500'}`}>
                          {tier.audience}
                        </div>
                      )}
                      <h4 className="text-lg font-bold mt-0.5">{tier.name}</h4>
                    </div>
                    <div className="flex items-baseline gap-1.5 tabular-nums">
                      <span className="text-3xl font-bold">{tier.price}</span>
                      {tier.cadence && (
                        <span className={`text-xs ${highlighted ? 'text-slate-300' : isDarkSection ? 'text-slate-400' : 'text-slate-500'}`}>
                          {tier.cadence}
                        </span>
                      )}
                    </div>
                    <ul className="space-y-2 pt-2 border-t border-slate-200/20">
                      {(Array.isArray(tier.features) ? tier.features : []).map((f: string, fi: number) => (
                        <li key={fi} className="flex items-start gap-2 text-sm">
                          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <button
                    type="button"
                    onClick={() => triggerAction(tier.ctaAction, tier.ctaTarget)}
                    className={`mt-6 w-full py-2.5 px-4 rounded-lg text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      highlighted
                        ? 'bg-blue-600 hover:bg-blue-500 text-white'
                        : 'bg-slate-900 hover:bg-slate-800 text-white'
                    }`}
                  >
                    {tier.ctaLabel || 'Get Started'}
                  </button>
                </div>
              );
            })}
          </div>
        );
        break;
      }

      case 'faq_accordion':
        inner = <FaqAccordionWidgetView widget={widget} isDarkSection={isDarkSection} />;
        break;

      case 'testimonials': {
        const cols = Number(p.columns || 2);
        const items: any[] = Array.isArray(p.items) ? p.items : [];
        inner = (
          <div className={`grid grid-cols-1 ${cols === 3 ? 'md:grid-cols-3' : 'md:grid-cols-2'} gap-5`}>
            {items.map((item, idx) => (
              <div
                key={idx}
                className={`p-6 rounded-2xl border space-y-4 ${
                  isDarkSection ? 'bg-slate-900/70 border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-900'
                }`}
              >
                <div className="flex items-center gap-1 text-amber-400">
                  {Array.from({ length: Math.min(5, Math.max(1, Number(item.rating || 5))) }).map((_, si) => (
                    <Star key={si} className="w-4 h-4 fill-current" />
                  ))}
                </div>
                <p className={`text-sm leading-relaxed ${isDarkSection ? 'text-slate-200' : 'text-slate-700'}`}>
                  "{item.quote}"
                </p>
                <div className="pt-2 border-t border-slate-200/20">
                  <div className="text-sm font-bold">{item.name}</div>
                  <div className={`text-xs ${isDarkSection ? 'text-slate-400' : 'text-slate-500'}`}>
                    {item.role} · {item.company}{item.country ? ` · ${item.country}` : ''}
                  </div>
                </div>
              </div>
            ))}
          </div>
        );
        break;
      }

      case 'rfq_lead_form':
        inner = <LeadCaptureWidgetView widget={widget} isDarkSection={isDarkSection} builderMode={builderMode} />;
        break;

      case 'live_marketplace_grid': {
        const source = String(p.source || 'PRODUCTS').toUpperCase();
        const kw = String(p.filterKeyword || '').trim().toLowerCase();
        const maxItems = Math.max(1, Math.min(12, Number(p.maxItems || 6)));
        const cols = Number(p.columns || 3);
        const gridCls =
          cols === 4
            ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
            : cols === 2
              ? 'grid-cols-1 sm:grid-cols-2'
              : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';

        if (source === 'SUPPLIERS') {
          const matchedSuppliers = allCompanies
            .filter(c => {
              if (!kw) return true;
              const hay = `${c.companyName} ${c.country} ${c.businessType || ''} ${(c.mainMarkets || []).join(' ')}`.toLowerCase();
              return hay.includes(kw);
            })
            .slice(0, maxItems);

          inner = (
            <div className="space-y-4">
              {p.heading && (
                <div className="flex items-center justify-between gap-4">
                  <h3 className={`text-xl font-bold ${isDarkSection ? 'text-white' : 'text-slate-900'}`}>{p.heading}</h3>
                  {!builderMode && (
                    <button
                      type="button"
                      onClick={() => onNavigate?.('SUPPLIERS_DIRECTORY', { search: p.filterKeyword || '' })}
                      className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer whitespace-nowrap"
                    >
                      View all suppliers
                    </button>
                  )}
                </div>
              )}
              <div className={`grid ${gridCls} gap-4`}>
                {matchedSuppliers.map(sup => (
                  <div
                    key={sup.id}
                    onClick={() => !builderMode && onOpenStorefront?.(sup.id)}
                    className={`p-4 rounded-xl border transition-colors ${!builderMode ? 'cursor-pointer hover:border-blue-400' : ''} ${
                      isDarkSection ? 'bg-slate-900/70 border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-900'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-lg bg-slate-100 border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center">
                        {sup.logoUrl ? (
                          <SafeImage src={sup.logoUrl} alt={sup.companyName} className="w-full h-full object-cover" />
                        ) : (
                          <Building2 className="w-5 h-5 text-slate-400" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-bold truncate">{sup.companyName}</div>
                        <div className={`text-xs truncate ${isDarkSection ? 'text-slate-400' : 'text-slate-500'}`}>
                          {sup.country} · {sup.tier || 'VERIFIED'}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        } else if (source === 'RFQS') {
          const matchedRfqs = rfqs
            .filter(r => {
              if (!kw) return true;
              const hay = `${r.productName} ${r.category} ${r.buyerCountry} ${r.detailedDescription || r.detailedRequirements || ''}`.toLowerCase();
              return hay.includes(kw);
            })
            .slice(0, maxItems);

          inner = (
            <div className="space-y-4">
              {p.heading && (
                <div className="flex items-center justify-between gap-4">
                  <h3 className={`text-xl font-bold ${isDarkSection ? 'text-white' : 'text-slate-900'}`}>{p.heading}</h3>
                  {!builderMode && (
                    <button
                      type="button"
                      onClick={() => onNavigate?.('BUY_LEADS', { search: p.filterKeyword || '' })}
                      className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer whitespace-nowrap"
                    >
                      View all buy leads
                    </button>
                  )}
                </div>
              )}
              <div className={`grid ${gridCls} gap-4`}>
                {matchedRfqs.map(rfq => (
                  <div
                    key={rfq.id}
                    onClick={() => !builderMode && onSelectRfq?.(rfq)}
                    className={`p-4 rounded-xl border space-y-2 transition-colors ${!builderMode ? 'cursor-pointer hover:border-blue-400' : ''} ${
                      isDarkSection ? 'bg-slate-900/70 border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-900'
                    }`}
                  >
                    <div className="text-sm font-bold line-clamp-1">{rfq.productName}</div>
                    <div className={`text-xs ${isDarkSection ? 'text-slate-300' : 'text-slate-600'}`}>
                      {rfq.buyerCountry} · {rfq.targetQuantity} {rfq.quantityUnit || 'Units'} · {rfq.preferredIncoterm || 'FOB'}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        } else {
          const matchedProducts = products
            .filter(prod => {
              if (!kw) return true;
              const hay = `${prod.title} ${prod.category} ${prod.supplierName} ${prod.supplierCountry}`.toLowerCase();
              return hay.includes(kw);
            })
            .slice(0, maxItems);

          inner = (
            <div className="space-y-4">
              {p.heading && (
                <div className="flex items-center justify-between gap-4">
                  <h3 className={`text-xl font-bold ${isDarkSection ? 'text-white' : 'text-slate-900'}`}>{p.heading}</h3>
                  {!builderMode && (
                    <button
                      type="button"
                      onClick={() => onNavigate?.('PRODUCT_DIRECTORY', { search: p.filterKeyword || '' })}
                      className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer whitespace-nowrap"
                    >
                      Browse all products
                    </button>
                  )}
                </div>
              )}
              <div className={`grid ${gridCls} gap-4`}>
                {matchedProducts.map(prod => {
                  const unitPrice = prod.fobPriceUsd || prod.priceTiers?.[0]?.priceUsd || 0;
                  return (
                    <div
                      key={prod.id}
                      onClick={() => !builderMode && onSelectProduct?.(prod)}
                      className={`rounded-xl border overflow-hidden transition-colors ${!builderMode ? 'cursor-pointer hover:border-blue-400' : ''} ${
                        isDarkSection ? 'bg-slate-900/70 border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-900'
                      }`}
                    >
                      <div className="aspect-[4/3] bg-slate-100 overflow-hidden">
                        <SafeImage
                          src={prod.images?.[0] || '/og-image.png'}
                          alt={prod.title}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="p-3.5 space-y-1">
                        <div className="text-sm font-bold line-clamp-1">{prod.title}</div>
                        <div className={`text-xs tabular-nums ${isDarkSection ? 'text-slate-300' : 'text-slate-600'}`}>
                          {unitPrice > 0 ? `$${unitPrice.toLocaleString()} FOB` : 'Request Quote'} · MOQ {prod.moq || 1} {prod.moqUnit || 'units'}
                        </div>
                        <div className={`text-xs truncate ${isDarkSection ? 'text-slate-400' : 'text-slate-500'}`}>
                          {prod.supplierName} · {prod.supplierCountry}
                        </div>
                      </div>
                    </div>
                  );
                })}
                {matchedProducts.length === 0 && (
                  <div className="col-span-full p-6 rounded-xl border border-dashed border-slate-300 text-center text-xs text-slate-500">
                    No matching catalog products for "{p.filterKeyword}". Clear keyword filter to display latest products.
                  </div>
                )}
              </div>
            </div>
          );
        }
        break;
      }

      case 'video_embed': {
        const parsed = toSafeEmbedUrl(p.videoUrl);
        inner = (
          <div className="space-y-2">
            {p.title && (
              <h4 className={`text-base font-bold ${isDarkSection ? 'text-white' : 'text-slate-900'}`}>{p.title}</h4>
            )}
            {parsed.kind === 'video' ? (
              <video controls className="w-full aspect-video rounded-xl bg-black border border-slate-200">
                <source src={parsed.src} />
              </video>
            ) : parsed.kind === 'iframe' ? (
              <div className="aspect-video w-full rounded-xl overflow-hidden border border-slate-200 bg-slate-950">
                <iframe
                  src={parsed.src}
                  title={p.title || 'Embedded Video'}
                  className="w-full h-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            ) : (
              <div className="aspect-video w-full rounded-xl border border-dashed border-slate-300 bg-slate-50 flex flex-col items-center justify-center p-6 text-center text-xs text-slate-500">
                <span className="font-semibold text-slate-700">Video Player Ready</span>
                <span className="mt-1">Paste any YouTube, Vimeo, or MP4 URL in the inspector panel.</span>
              </div>
            )}
            {p.caption && <p className={`text-xs ${isDarkSection ? 'text-slate-400' : 'text-slate-500'}`}>{p.caption}</p>}
          </div>
        );
        break;
      }

      case 'spacer_divider': {
        const h = Math.max(8, Math.min(200, Number(p.heightPx ?? 32)));
        inner = (
          <div className="flex items-center w-full" style={{ height: `${h}px` }}>
            {p.showLine !== false && (
              <div
                className="w-full h-px"
                style={{ backgroundColor: p.lineColor || (isDarkSection ? '#334155' : '#e2e8f0') }}
              />
            )}
          </div>
        );
        break;
      }

      case 'custom_html': {
        const safeHtml = sanitizeCustomHtmlMarkup(p.html || '');
        inner = (
          <div
            className="w-full overflow-x-auto"
            dangerouslySetInnerHTML={{ __html: safeHtml }}
          />
        );
        break;
      }
    }

    return (
      <div className={wrapperClass} style={wrapperStyle}>
        {inner}
      </div>
    );
  };

  const getSectionSurfaceStyle = (sec: CustomPageSection): { className: string; isDark: boolean; inline: React.CSSProperties } => {
    const inline: React.CSSProperties = {};
    let cls = 'bg-white text-slate-900';
    let isDark = false;

    if (sec.backgroundType === 'slate') {
      cls = 'bg-slate-50 text-slate-900';
    } else if (sec.backgroundType === 'navy') {
      cls = 'bg-slate-900 text-white';
      isDark = true;
    } else if (sec.backgroundType === 'gradient_blue') {
      cls = 'bg-gradient-to-br from-slate-950 via-blue-950 to-slate-900 text-white';
      isDark = true;
    } else if (sec.backgroundType === 'amber_soft') {
      cls = 'bg-amber-50 text-slate-900';
    } else if (sec.backgroundType === 'custom_color' && sec.backgroundColor) {
      inline.backgroundColor = sec.backgroundColor;
      cls = sec.textColorMode === 'light' ? 'text-white' : 'text-slate-900';
      isDark = sec.textColorMode === 'light';
    } else if (sec.backgroundType === 'image' && sec.backgroundImageUrl) {
      inline.backgroundImage = `linear-gradient(rgba(15, 23, 42, 0.72), rgba(15, 23, 42, 0.72)), url(${sec.backgroundImageUrl})`;
      inline.backgroundSize = 'cover';
      inline.backgroundPosition = 'center';
      cls = 'text-white';
      isDark = true;
    }

    if (sec.textColorMode === 'light') {
      isDark = true;
      cls += ' text-white';
    } else if (sec.textColorMode === 'dark') {
      isDark = false;
      cls += ' text-slate-900';
    }

    const borderCls =
      sec.borderStyle === 'hairline'
        ? isDark
          ? 'border-y border-slate-800'
          : 'border-y border-slate-200'
        : sec.borderStyle === 'rounded_card'
          ? isDark
            ? 'border border-slate-800 rounded-2xl mx-2 sm:mx-4'
            : 'border border-slate-200 rounded-2xl shadow-sm mx-2 sm:mx-4'
          : '';

    return { className: `${cls} ${borderCls}`, isDark, inline };
  };

  const scopedCss = sanitizeCustomCss(page.customCss);

  return (
    <div className="th-custom-page-root w-full min-w-0 space-y-0">
      {scopedCss && <style>{scopedCss}</style>}

      {/* Public Admin Quick Bar when viewing a custom page outside builder */}
      {!builderMode && isAdmin && (
        <div className="mb-4 px-4 py-2.5 rounded-xl bg-slate-900 text-white border border-slate-700 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs">
            <Layers className="w-4 h-4 text-blue-400 shrink-0" />
            <span className="font-semibold">Custom Page: {page.title}</span>
            <span className="text-slate-400">·</span>
            <span className={page.status === 'PUBLISHED' ? 'text-emerald-400 font-semibold' : 'text-amber-300 font-semibold'}>
              {page.status}
            </span>
            <span className="text-slate-400 font-mono hidden sm:inline">/p/{page.slug}</span>
          </div>
          <div className="flex items-center gap-2">
            {onEditInBuilder && (
              <button
                type="button"
                onClick={() => onEditInBuilder(page.id)}
                className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Edit with Page Builder</span>
              </button>
            )}
          </div>
        </div>
      )}

      {page.sections.map((section, secIdx) => {
        if (!builderMode) {
          if (section.hideOnMobile && typeof window !== 'undefined' && window.innerWidth < 768) return null;
          if (section.hideOnDesktop && typeof window !== 'undefined' && window.innerWidth >= 768) return null;
        }
        const surface = getSectionSurfaceStyle(section);
        const isSectionSelected = builderMode && selectedSectionId === section.id;
        const padCls = PADDING_Y_CLASS[section.paddingY || 'md'] || PADDING_Y_CLASS.md;
        const hiddenBadge =
          builderMode && (section.hideOnMobile || section.hideOnDesktop)
            ? `${section.hideOnMobile ? 'Hidden Mobile' : ''}${section.hideOnMobile && section.hideOnDesktop ? ' · ' : ''}${section.hideOnDesktop ? 'Hidden Desktop' : ''}`
            : null;

        return (
          <section
            key={section.id}
            onClick={e => {
              if (!builderMode) return;
              e.stopPropagation();
              onSelectSection?.(section.id);
            }}
            style={surface.inline}
            className={`relative transition-all ${surface.className} ${padCls} ${
              section.hideOnMobile ? 'hidden md:block' : ''
            } ${section.hideOnDesktop ? 'md:hidden' : ''} ${
              builderMode
                ? isSectionSelected
                  ? 'ring-2 ring-blue-600 ring-inset'
                  : 'hover:ring-1 hover:ring-blue-400/70 ring-inset'
                : ''
            }`}
          >
            {/* Elementor Section Floating Toolbar in Builder Mode */}
            {builderMode && (
              <div
                className={`flex items-center justify-between gap-2 px-3 py-1 text-[11px] font-semibold border-b ${
                  isSectionSelected
                    ? 'bg-blue-600 text-white border-blue-700'
                    : 'bg-slate-800/90 text-slate-100 border-slate-700'
                }`}
              >
                <div className="flex items-center gap-2 truncate">
                  <span>{section.label || `Section ${secIdx + 1}`}</span>
                  <span className="opacity-75">· {section.columns.length} col</span>
                  {hiddenBadge && <span className="text-amber-300">· {hiddenBadge}</span>}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={e => {
                      e.stopPropagation();
                      onMoveSection?.(section.id, -1);
                    }}
                    disabled={secIdx === 0}
                    className="p-1 rounded hover:bg-white/20 disabled:opacity-40 cursor-pointer"
                    title="Move Section Up"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={e => {
                      e.stopPropagation();
                      onMoveSection?.(section.id, 1);
                    }}
                    disabled={secIdx === page.sections.length - 1}
                    className="p-1 rounded hover:bg-white/20 disabled:opacity-40 cursor-pointer"
                    title="Move Section Down"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={e => {
                      e.stopPropagation();
                      onDuplicateSection?.(section.id);
                    }}
                    className="p-1 rounded hover:bg-white/20 cursor-pointer"
                    title="Duplicate Section"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={e => {
                      e.stopPropagation();
                      onDeleteSection?.(section.id);
                    }}
                    className="p-1 rounded hover:bg-red-500/80 cursor-pointer"
                    title="Delete Section"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            <div
              className={`${
                section.containerWidth === 'full' ? 'w-full px-3 sm:px-6' : 'max-w-7xl mx-auto px-4 sm:px-6 lg:px-8'
              }`}
            >
              <div
                className={`grid grid-cols-1 ${
                  deviceMode === 'mobile' ? '' : 'md:grid-cols-12'
                } gap-5 sm:gap-6 items-start`}
              >
                {section.columns.map((col: CustomPageColumn, colIdx: number) => {
                  const spanCls = deviceMode === 'mobile' ? '' : COL_SPAN_CLASS[col.span] || 'md:col-span-12';
                  const dropKey = `${section.id}:${col.id}`;
                  const isDragHover = builderMode && dragHoverTarget === dropKey;

                  return (
                    <div
                      key={col.id}
                      onDragOver={e => {
                        if (!builderMode) return;
                        e.preventDefault();
                        e.stopPropagation();
                        setDragHoverTarget(dropKey);
                      }}
                      onDragLeave={e => {
                        if (!builderMode) return;
                        e.stopPropagation();
                        setDragHoverTarget(prev => (prev === dropKey ? null : prev));
                      }}
                      onDrop={e => {
                        if (!builderMode) return;
                        e.preventDefault();
                        e.stopPropagation();
                        setDragHoverTarget(null);
                        const raw = e.dataTransfer.getData('text/plain');
                        if (raw) {
                          onDropPaletteOrWidget?.(section.id, col.id, null, raw);
                        }
                      }}
                      className={`${spanCls} min-w-0 space-y-4 ${
                        builderMode
                          ? `min-h-[84px] p-2 rounded-xl border border-dashed transition-colors ${
                              isDragHover
                                ? 'border-blue-500 bg-blue-50/40'
                                : surface.isDark
                                  ? 'border-slate-700/80'
                                  : 'border-slate-300/80'
                            }`
                          : ''
                      }`}
                    >
                      {col.widgets.map((widget, wIdx) => {
                        const isWidgetSelected = builderMode && selectedWidgetId === widget.id;
                        return (
                          <div
                            key={widget.id}
                            draggable={builderMode}
                            onDragStart={e => {
                              if (!builderMode) return;
                              e.stopPropagation();
                              e.dataTransfer.setData(
                                'text/plain',
                                JSON.stringify({
                                  kind: 'EXISTING_WIDGET',
                                  sectionId: section.id,
                                  columnId: col.id,
                                  widgetId: widget.id
                                })
                              );
                            }}
                            onClick={e => {
                              if (!builderMode) return;
                              e.stopPropagation();
                              onSelectWidget?.(section.id, col.id, widget.id);
                            }}
                            className={`relative group/widget ${
                              builderMode
                                ? `rounded-xl transition-all cursor-pointer ${
                                    isWidgetSelected
                                      ? 'ring-2 ring-amber-500 ring-offset-2'
                                      : 'hover:ring-2 hover:ring-blue-400/70'
                                  }`
                                : ''
                            }`}
                          >
                            {builderMode && (
                              <div
                                className={`flex items-center justify-between gap-2 px-2.5 py-1 rounded-t-lg text-[11px] font-semibold ${
                                  isWidgetSelected
                                    ? 'bg-amber-500 text-slate-950'
                                    : 'bg-slate-900/85 text-white opacity-90 group-hover/widget:opacity-100'
                                }`}
                              >
                                <span className="truncate">{widget.type.replace(/_/g, ' ')}</span>
                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={e => {
                                      e.stopPropagation();
                                      onMoveWidget?.(section.id, col.id, widget.id, -1);
                                    }}
                                    disabled={wIdx === 0}
                                    className="p-0.5 rounded hover:bg-white/20 disabled:opacity-35 cursor-pointer"
                                    title="Move Up"
                                  >
                                    <ArrowUp className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={e => {
                                      e.stopPropagation();
                                      onMoveWidget?.(section.id, col.id, widget.id, 1);
                                    }}
                                    disabled={wIdx === col.widgets.length - 1}
                                    className="p-0.5 rounded hover:bg-white/20 disabled:opacity-35 cursor-pointer"
                                    title="Move Down"
                                  >
                                    <ArrowDown className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={e => {
                                      e.stopPropagation();
                                      onDuplicateWidget?.(section.id, col.id, widget.id);
                                    }}
                                    className="p-0.5 rounded hover:bg-white/20 cursor-pointer"
                                    title="Duplicate Widget"
                                  >
                                    <Copy className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={e => {
                                      e.stopPropagation();
                                      onDeleteWidget?.(section.id, col.id, widget.id);
                                    }}
                                    className="p-0.5 rounded hover:bg-red-500 cursor-pointer"
                                    title="Delete Widget"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>
                            )}

                            {renderWidget(widget, section, surface.isDark)}
                          </div>
                        );
                      })}

                      {builderMode && (
                        <button
                          type="button"
                          onClick={e => {
                            e.stopPropagation();
                            onQuickAddWidgetToColumn?.(section.id, col.id);
                          }}
                          className={`w-full py-2.5 px-3 rounded-lg border border-dashed text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                            surface.isDark
                              ? 'border-slate-600 text-slate-300 hover:bg-slate-800'
                              : 'border-slate-300 text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>
                            {col.widgets.length === 0
                              ? `Drop widget or click to add (Col ${colIdx + 1})`
                              : 'Add Widget Below'}
                          </span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        );
      })}
    </div>
  );
};
