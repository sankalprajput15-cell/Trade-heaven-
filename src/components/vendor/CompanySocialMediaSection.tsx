import React, { useEffect, useState } from 'react';
import { ExternalLink, Globe, MessageSquare, PlayCircle, Share2, Send } from 'lucide-react';
import {
  SOCIAL_PLATFORM_PRESETS,
  SocialFeedCache,
  SocialLinksData,
  SocialMetaData,
  normalizeSocialUrl,
} from '../../utils/socialLinks';

interface QaItem {
  id: number;
  author_name: string;
  author_role?: string;
  question: string;
  answer?: string;
  answered_by?: string;
  answered_at?: string;
  created_at?: string;
}

interface CompanySocialMediaSectionProps {
  companySlug: string;
  companyName: string;
  initialWebsite?: string;
  initialSocialLinks?: SocialLinksData;
  initialSocialMeta?: SocialMetaData;
  initialSocialFeedCache?: SocialFeedCache;
  authToken?: string;
}

export const CompanySocialMediaSection: React.FC<CompanySocialMediaSectionProps> = ({
  companySlug,
  companyName,
  initialWebsite = '',
  initialSocialLinks,
  initialSocialMeta,
  initialSocialFeedCache,
  authToken = '',
}) => {
  const [website, setWebsite] = useState(initialWebsite);
  const [socialLinks, setSocialLinks] = useState<SocialLinksData | undefined>(initialSocialLinks);
  const [socialMeta, setSocialMeta] = useState<SocialMetaData | undefined>(initialSocialMeta);
  const [feedCache, setFeedCache] = useState<SocialFeedCache | undefined>(initialSocialFeedCache);
  const [qaItems, setQaItems] = useState<QaItem[]>([]);
  const [questionText, setQuestionText] = useState('');
  const [qaStatus, setQaStatus] = useState('');
  const [submittingQa, setSubmittingQa] = useState(false);

  useEffect(() => {
    if (!companySlug) return;
    let cancelled = false;
    fetch(`/api.php?action=public_company_social&slug=${encodeURIComponent(companySlug)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (cancelled || !json?.success) return;
        const soc = json.social;
        if (soc) {
          if (soc.website) setWebsite(String(soc.website));
          if (soc.socialLinks) setSocialLinks(soc.socialLinks);
          if (soc.socialMeta) setSocialMeta(soc.socialMeta);
          if (soc.socialFeedCache) setFeedCache(soc.socialFeedCache);
        }
        if (Array.isArray(json.qa)) {
          setQaItems(json.qa);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [companySlug]);

  const submitQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = questionText.trim();
    if (q.length < 8) {
      setQaStatus('Please enter at least 8 characters for your question.');
      return;
    }
    if (!authToken) {
      setQaStatus('Please sign in to post a public buyer question.');
      return;
    }
    setSubmittingQa(true);
    setQaStatus('');
    try {
      const res = await fetch('/api.php?action=company_qa_post', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ slug: companySlug, question: q }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.success) {
        setQaItems((prev) => [
          {
            id: Number(json.id || Date.now()),
            author_name: 'Verified Trade Member',
            question: q,
            created_at: new Date().toISOString(),
          },
          ...prev,
        ]);
        setQuestionText('');
        setQaStatus('Question published.');
      } else {
        setQaStatus(json.message || 'Unable to post question right now.');
      }
    } catch {
      setQaStatus('Network error while posting question.');
    } finally {
      setSubmittingQa(false);
    }
  };

  const linkPills: Array<{ label: string; url: string }> = [];
  const safeWebsite = normalizeSocialUrl(website, false);
  if (safeWebsite && /^https?:\/\//i.test(safeWebsite)) {
    linkPills.push({ label: 'Official Website', url: safeWebsite });
  }
  if (socialLinks?.links) {
    for (const preset of SOCIAL_PLATFORM_PRESETS) {
      const u = normalizeSocialUrl(socialLinks.links[preset.key] || '', false);
      if (u && /^https?:\/\//i.test(u)) {
        linkPills.push({ label: preset.label, url: u });
      }
    }
  }
  if (Array.isArray(socialLinks?.custom)) {
    for (const item of socialLinks.custom) {
      const u = normalizeSocialUrl(item.url || '', false);
      if (u && /^https?:\/\//i.test(u)) {
        linkPills.push({ label: item.label || 'Official Link', url: u });
      }
    }
  }

  const videos = Array.isArray(feedCache?.youtube_videos) ? feedCache.youtube_videos.slice(0, 6) : [];
  const posts = Array.isArray(feedCache?.featured_posts) ? feedCache.featured_posts.slice(0, 6) : [];

  return (
    <div className="space-y-6">
      {linkPills.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Share2 className="w-4 h-4 text-blue-600" />
            <span>Official Web &amp; Social Media Channels</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {linkPills.map((pill, idx) => (
              <a
                key={`${pill.label}-${idx}`}
                href={pill.url}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-300 text-xs font-semibold text-slate-800 transition-colors"
              >
                <Globe className="w-3.5 h-3.5 text-blue-600" />
                <span>{pill.label}</span>
                <ExternalLink className="w-3 h-3 text-slate-400" />
              </a>
            ))}
          </div>
        </section>
      )}

      {socialMeta?.description && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-2">
          <h3 className="text-sm font-bold text-slate-900">From Official Website</h3>
          {socialMeta.title && (
            <p className="text-xs font-semibold text-slate-700">{socialMeta.title}</p>
          )}
          <p className="text-sm text-slate-600 leading-relaxed">{socialMeta.description}</p>
          {socialMeta.source_url && /^https?:\/\//i.test(socialMeta.source_url) && (
            <a
              href={socialMeta.source_url}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline"
            >
              <span>Visit Official Website</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </section>
      )}

      {videos.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <PlayCircle className="w-4 h-4 text-red-600" />
            <span>Latest Videos from {companyName}</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {videos.map((v, idx) => (
              <a
                key={v.id || idx}
                href={v.url}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="group rounded-xl border border-slate-200 overflow-hidden bg-slate-50 hover:border-blue-300 transition-colors"
              >
                {v.thumbnail && (
                  <img
                    src={v.thumbnail}
                    alt={v.title}
                    loading="lazy"
                    className="w-full h-36 object-cover"
                  />
                )}
                <div className="p-3">
                  <div className="text-xs font-semibold text-slate-900 group-hover:text-blue-700 line-clamp-2">
                    {v.title}
                  </div>
                  {v.published && (
                    <div className="text-[11px] text-slate-500 mt-1">{v.published.slice(0, 10)}</div>
                  )}
                </div>
              </a>
            ))}
          </div>
        </section>
      )}

      {posts.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
          <h3 className="text-sm font-bold text-slate-900">Featured Social Updates</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {posts.map((p, idx) => (
              <a
                key={`post-${idx}`}
                href={p.url}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-300 transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-blue-700">
                    {p.platform}
                  </div>
                  <div className="text-xs font-semibold text-slate-900 truncate mt-0.5">
                    {p.title || `View update on ${p.platform}`}
                  </div>
                </div>
                <ExternalLink className="w-4 h-4 text-slate-400 shrink-0" />
              </a>
            ))}
          </div>
        </section>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <MessageSquare className="w-4 h-4 text-blue-600" />
          <span>Public Buyer Q&amp;A</span>
        </div>

        <form onSubmit={submitQuestion} className="space-y-2">
          <textarea
            value={questionText}
            onChange={(e) => setQuestionText(e.target.value)}
            rows={2}
            placeholder={`Ask ${companyName} a public question about MOQ, Incoterms, or lead times...`}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-slate-500">
              {qaStatus || 'No buyer email or phone numbers are ever shown publicly.'}
            </span>
            <button
              type="submit"
              disabled={submittingQa}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{submittingQa ? 'Posting...' : 'Ask Question'}</span>
            </button>
          </div>
        </form>

        {qaItems.length > 0 ? (
          <div className="space-y-3 pt-2 border-t border-slate-100">
            {qaItems.map((item) => (
              <div key={item.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                <p className="text-sm font-semibold text-slate-900">{item.question}</p>
                <div className="text-[11px] text-slate-500">
                  Asked by {item.author_name || 'Verified Trade Member'}
                </div>
                {item.answer && (
                  <div className="mt-2 pt-2 border-t border-slate-200 text-xs text-slate-700 leading-relaxed">
                    <span className="font-bold text-slate-900">{item.answered_by || companyName}: </span>
                    {item.answer}
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-500">
            No public questions posted yet. Verified buyers can ask about specs, samples, or shipping terms.
          </p>
        )}
      </section>
    </div>
  );
};
