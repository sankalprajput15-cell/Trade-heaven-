import React, { useState } from 'react';
import { Award, Check, Code2, Copy, ExternalLink, MessageCircle, Share2 } from 'lucide-react';
import { buildVerifiedBadgeHtml } from '../../utils/seoHelpers';

interface SupplierBadgeShareKitProps {
  companySlug: string;
  companyName: string;
  compact?: boolean;
}

export const SupplierBadgeShareKit: React.FC<SupplierBadgeShareKitProps> = ({
  companySlug,
  companyName,
  compact = false,
}) => {
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedBadge, setCopiedBadge] = useState(false);
  const [showEmbedCode, setShowEmbedCode] = useState(false);

  const cleanSlug = encodeURIComponent(String(companySlug || '').trim().toLowerCase());
  const storefrontUrl = `https://tradeheaven.net/company/${cleanSlug}`;
  const badgeHtml = buildVerifiedBadgeHtml(companySlug, companyName);
  const shareText = `${companyName} — Verified Supplier on Trade Heaven: ${storefrontUrl}`;
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
  const linkedInUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(storefrontUrl)}`;

  const copyText = async (text: string, onSuccess: () => void) => {
    try {
      await navigator.clipboard.writeText(text);
      onSuccess();
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        onSuccess();
      } finally {
        document.body.removeChild(ta);
      }
    }
  };

  return (
    <section
      aria-label="Share and Verify Your Storefront"
      className={`rounded-2xl border border-slate-200 bg-white ${compact ? 'p-4' : 'p-5 sm:p-6'} shadow-xs space-y-4`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
            <Award className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-bold text-slate-900">
              Share &amp; Verify Your Storefront
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Share your verified Trade Heaven profile or embed our official badge on your website&apos;s About, Partners, or Certifications page.
            </p>
          </div>
        </div>
        <a
          href={`/company/${cleanSlug}`}
          target="_blank"
          rel="noopener"
          className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline shrink-0"
        >
          <span>Open Public Page</span>
          <ExternalLink className="w-3 h-3" />
        </a>
      </div>

      {/* Storefront link + social share actions */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2">
        <div className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono text-xs text-slate-700 truncate">
          {storefrontUrl}
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() =>
              void copyText(storefrontUrl, () => {
                setCopiedLink(true);
                setTimeout(() => setCopiedLink(false), 2000);
              })
            }
            className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedLink ? 'Link Copied' : 'Copy Storefront Link'}</span>
          </button>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-2 rounded-xl bg-[#25D366] hover:bg-[#1ebe5a] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>WhatsApp</span>
          </a>
          <a
            href={linkedInUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-2 rounded-xl bg-[#0A66C2] hover:bg-[#0958a7] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>LinkedIn</span>
          </a>
        </div>
      </div>

      {/* Policy-safe embeddable badge */}
      <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Verified on Trade Heaven Badge Preview
            </div>
            <a
              href={storefrontUrl}
              rel="noopener"
              target="_blank"
              className="inline-flex items-center gap-2 px-3.5 py-2 border border-blue-700 rounded-lg bg-white text-slate-900 text-xs font-bold hover:bg-blue-50 transition-colors"
            >
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" />
              <span>Verified Supplier on Trade Heaven</span>
            </a>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowEmbedCode((v) => !v)}
              className="px-3 py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>{showEmbedCode ? 'Hide HTML' : 'View HTML'}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                void copyText(badgeHtml, () => {
                  setCopiedBadge(true);
                  setTimeout(() => setCopiedBadge(false), 2000);
                })
              }
              className="px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {copiedBadge ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedBadge ? 'Badge HTML Copied' : 'Copy Embeddable Badge'}</span>
            </button>
          </div>
        </div>

        {showEmbedCode && (
          <pre className="p-3 rounded-lg bg-slate-900 text-slate-100 text-[11px] font-mono overflow-x-auto whitespace-pre-wrap break-all">
            {badgeHtml}
          </pre>
        )}

        <p className="text-[11px] text-slate-500 leading-relaxed">
          Placement tip: Add this badge to your company&apos;s <strong>About</strong>, <strong>Partners</strong>, or <strong>Certifications</strong> page so buyers can verify your profile directly. Uses clean branded anchor text (<code className="font-mono">Verified Supplier on Trade Heaven</code>) with <code className="font-mono">rel=&quot;noopener&quot;</code> for search-policy compliance — avoid sitewide footers.
        </p>
      </div>
    </section>
  );
};
