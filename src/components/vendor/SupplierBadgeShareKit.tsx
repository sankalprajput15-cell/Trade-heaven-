import React, { useState } from 'react';
import { Award, Check, Code2, Copy, ExternalLink, MessageCircle, Share2, Video } from 'lucide-react';
import { buildDistributionCaptions, SocialLinksData } from '../../utils/socialLinks';

interface SupplierBadgeShareKitProps {
  companySlug: string;
  companyName: string;
  country?: string;
  primaryCategory?: string;
  website?: string;
  socialLinks?: SocialLinksData;
  compact?: boolean;
}

export const SupplierBadgeShareKit: React.FC<SupplierBadgeShareKitProps> = ({
  companySlug,
  companyName,
  country,
  primaryCategory,
  website,
  socialLinks,
  compact = false,
}) => {
  const [copiedKey, setCopiedKey] = useState<string>('');
  const [showEmbedCode, setShowEmbedCode] = useState(false);
  const [showScripts, setShowScripts] = useState(false);

  const dist = buildDistributionCaptions({
    companyName,
    companySlug,
    country,
    primaryCategory,
    website,
    socialLinks,
  });

  const cleanSlug = encodeURIComponent(String(companySlug || '').trim().toLowerCase());
  const escName = companyName.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const badgeHtml = `<a href="${dist.verifyUrl}" target="_blank" rel="noopener" style="display:inline-flex;align-items:center;gap:8px;padding:8px 14px;border:1px solid #1d4ed8;border-radius:8px;background:#ffffff;color:#0f172a;font-family:Arial,sans-serif;font-size:13px;font-weight:700;text-decoration:none;"><span style="width:10px;height:10px;border-radius:9999px;background:#10b981;display:inline-block;"></span>Verified Supplier on Trade Heaven — ${escName}</a>`;

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(dist.whatsappText)}`;
  const linkedInUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(dist.storefrontUrl)}`;
  const facebookUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(dist.storefrontUrl)}`;
  const xUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(dist.xPost)}`;

  const copyText = async (key: string, text: string) => {
    const done = () => {
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? '' : prev)), 2000);
    };
    try {
      await navigator.clipboard.writeText(text);
      done();
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        done();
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
              Share, Distribute &amp; Verify Your Storefront
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              One-click sharing to LinkedIn, Facebook, X &amp; WhatsApp, ready-to-post captions, 20-sec video script, and an official verification badge linking to <code className="font-mono">/verify/{companySlug}</code>.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <a
            href={`/verify/${cleanSlug}`}
            target="_blank"
            rel="noopener"
            className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
          >
            <span>Verify Record</span>
            <ExternalLink className="w-3 h-3" />
          </a>
          <a
            href={`/company/${cleanSlug}`}
            target="_blank"
            rel="noopener"
            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline"
          >
            <span>Public Page</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>

      {/* Storefront link + social share actions */}
      <div className="flex flex-col gap-2.5">
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2">
          <div className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono text-xs text-slate-700 truncate">
            {dist.storefrontUrl}
          </div>
          <button
            type="button"
            onClick={() => void copyText('link', dist.storefrontUrl)}
            className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors shrink-0"
          >
            {copiedKey === 'link' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedKey === 'link' ? 'Link Copied' : 'Copy Storefront Link'}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={linkedInUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-2 rounded-xl bg-[#0A66C2] hover:bg-[#0958a7] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Share on LinkedIn</span>
          </a>
          <a
            href={facebookUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-2 rounded-xl bg-[#1877F2] hover:bg-[#1465d1] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Share on Facebook</span>
          </a>
          <a
            href={xUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Share on X</span>
          </a>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-2 rounded-xl bg-[#25D366] hover:bg-[#1ebe5a] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>WhatsApp</span>
          </a>
          <button
            type="button"
            onClick={() => setShowScripts((v) => !v)}
            className="px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Video className="w-3.5 h-3.5 text-red-600" />
            <span>{showScripts ? 'Hide Captions & Script' : 'Copy Captions & 20s Video Script'}</span>
          </button>
        </div>
      </div>

      {showScripts && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 rounded-xl bg-slate-50 border border-slate-200 p-3.5">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase text-slate-600">LinkedIn / Facebook Post</span>
              <button
                type="button"
                onClick={() => void copyText('li', dist.linkedinPost)}
                className="text-[11px] font-semibold text-blue-700 hover:underline cursor-pointer"
              >
                {copiedKey === 'li' ? 'Copied!' : 'Copy Post'}
              </button>
            </div>
            <pre className="p-2.5 rounded-lg bg-white border border-slate-200 text-[11px] text-slate-700 whitespace-pre-wrap font-sans leading-relaxed">
              {dist.linkedinPost}
            </pre>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase text-slate-600">20s YouTube Shorts / Reels Script</span>
              <button
                type="button"
                onClick={() => void copyText('shorts', dist.shortsScript)}
                className="text-[11px] font-semibold text-blue-700 hover:underline cursor-pointer"
              >
                {copiedKey === 'shorts' ? 'Copied!' : 'Copy Script'}
              </button>
            </div>
            <pre className="p-2.5 rounded-lg bg-white border border-slate-200 text-[11px] text-slate-700 whitespace-pre-wrap font-sans leading-relaxed">
              {dist.shortsScript}
            </pre>
          </div>
        </div>
      )}

      {/* Policy-safe embeddable badge linking to /verify/[slug] */}
      <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Official Verification Badge Preview
            </div>
            <a
              href={dist.verifyUrl}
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
              onClick={() => void copyText('badge', badgeHtml)}
              className="px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {copiedKey === 'badge' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedKey === 'badge' ? 'Badge HTML Copied' : 'Copy Embeddable Badge'}</span>
            </button>
          </div>
        </div>

        {showEmbedCode && (
          <pre className="p-3 rounded-lg bg-slate-900 text-slate-100 text-[11px] font-mono overflow-x-auto whitespace-pre-wrap break-all">
            {badgeHtml}
          </pre>
        )}

        <p className="text-[11px] text-slate-500 leading-relaxed">
          Placement tip: Add this badge to your company&apos;s <strong>About</strong>, <strong>Partners</strong>, or <strong>Certifications</strong> page so buyers can verify your live record at <code className="font-mono">/verify/{companySlug}</code>. Uses branded anchor text with <code className="font-mono">rel=&quot;noopener&quot;</code> — avoid sitewide footers.
        </p>
      </div>
    </section>
  );
};
