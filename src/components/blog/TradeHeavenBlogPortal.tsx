import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  Globe,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  Tag,
  TrendingUp,
  Upload,
} from 'lucide-react';
import {
  B2BBlogPost,
  BlogIndexingStatus,
  BlogTargetCountryCode,
  BlogTargetRegion,
  DEMO_B2B_BLOG_POSTS,
} from '../../data/b2bBlogDemoData';
import {
  BLOG_CONFIG_UPDATED_EVENT,
  BlogDataSourceMode,
  fetchBlogPostsFromPhpApi,
  fetchLocalPublishedBlogPosts,
  getSavedBlogApiBase,
  getSavedBlogDataSourceMode,
  mergeBlogPostLists,
} from '../../utils/blogConfigService';

interface TradeHeavenBlogPortalProps {
  initialSlug?: string | null;
  onSlugChange?: (slug: string | null) => void;
  onOpenBuyOrders?: () => void;
  isAdmin?: boolean;
}

type RegionFilter = 'All' | BlogTargetRegion;

const REGION_TABS: RegionFilter[] = ['All', 'USA', 'Canada', 'Europe', 'Global'];
const SITE_ORIGIN = 'https://tradeheaven.net';

const RANK_COUNTRIES: Array<{ code: BlogTargetCountryCode; label: string; short: string }> = [
  { code: 'us', label: 'USA (gl=us)', short: 'USA' },
  { code: 'ca', label: 'Canada (gl=ca)', short: 'Canada' },
  { code: 'gb', label: 'UK / Europe (gl=gb)', short: 'UK/EU' },
];

interface LiveSeoTrackerSettings {
  lookerStudioEmbedUrl: string;
  gscPropertyUrl: string;
  defaultTargetCountry: BlogTargetCountryCode;
  lastGscCsvImportAt: string | null;
  lastGscCsvFilename: string;
  lastGscMatchedRows: number;
}

interface LiveSeoTrackerSummary {
  totalBlogs: number;
  indexedBlogs: number;
  pendingBlogs: number;
  notIndexedBlogs: number;
  totalImpressions: number;
  totalClicks: number;
  avgCtr: number;
  avgPosition: number;
}

function isSafeLookerStudioUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return (
      parsed.protocol === 'https:' &&
      (parsed.hostname === 'lookerstudio.google.com' || parsed.hostname === 'datastudio.google.com')
    );
  } catch {
    return false;
  }
}

function formatPublishedDate(rawDate: string): string {
  try {
    const d = new Date(rawDate);
    if (Number.isNaN(d.getTime())) return rawDate.slice(0, 10);
    return d.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return rawDate;
  }
}

function sanitizeHref(rawHref: string | null): string | null {
  if (!rawHref) return null;
  const trimmed = rawHref.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

function buildFallbackJsonLd(post: B2BBlogPost): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Article',
        headline: post.title,
        description: post.meta_description,
        keywords: post.primary_keyword,
        datePublished: post.published_at,
        mainEntityOfPage: {
          '@type': 'WebPage',
          '@id': `https://tradeheaven.net/blog/${post.slug}`,
        },
        author: {
          '@type': 'Organization',
          name: 'Trade Heaven',
          url: 'https://tradeheaven.net',
        },
        publisher: {
          '@type': 'Organization',
          name: 'Trade Heaven',
          url: 'https://tradeheaven.net',
        },
      },
      ...(post.faq_json.length > 0
        ? [
            {
              '@type': 'FAQPage',
              mainEntity: post.faq_json.map((faq) => ({
                '@type': 'Question',
                name: faq.question,
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: faq.answer,
                },
              })),
            },
          ]
        : []),
    ],
  };
}

export const TradeHeavenBlogPortal: React.FC<TradeHeavenBlogPortalProps> = ({
  initialSlug = null,
  onSlugChange,
  onOpenBuyOrders,
  isAdmin = false,
}) => {
  // All useState hooks declared first at the top of the component
  const [dataSourceMode, setDataSourceMode] = useState<BlogDataSourceMode>(() =>
    getSavedBlogDataSourceMode()
  );
  const [apiBaseUrl, setApiBaseUrl] = useState<string>(() => getSavedBlogApiBase());
  const [livePosts, setLivePosts] = useState<B2BBlogPost[]>([]);
  const [isLoadingLive, setIsLoadingLive] = useState<boolean>(false);
  const [activeRegion, setActiveRegion] = useState<RegionFilter>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedSlug, setSelectedSlug] = useState<string | null>(initialSlug || null);
  const [openFaqIndices, setOpenFaqIndices] = useState<number[]>([0]);

  // Live Google Ranking & Visibility State (synced with /api/v1/admin/seo-tracker/state)
  const [rankCountry, setRankCountry] = useState<BlogTargetCountryCode>('us');
  const [seoSettings, setSeoSettings] = useState<LiveSeoTrackerSettings>({
    lookerStudioEmbedUrl: '',
    gscPropertyUrl: 'sc-domain:tradeheaven.net',
    defaultTargetCountry: 'us',
    lastGscCsvImportAt: null,
    lastGscCsvFilename: '',
    lastGscMatchedRows: 0,
  });
  const [seoSummary, setSeoSummary] = useState<LiveSeoTrackerSummary | null>(null);
  const [trackerBlogsBySlug, setTrackerBlogsBySlug] = useState<Record<string, B2BBlogPost>>({});
  const [isLoadingRankings, setIsLoadingRankings] = useState<boolean>(false);
  const [isImportingCsv, setIsImportingCsv] = useState<boolean>(false);
  const [showLookerPanel, setShowLookerPanel] = useState<boolean>(false);
  const [lookerUrlDraft, setLookerUrlDraft] = useState<string>('');
  const [isSavingLooker, setIsSavingLooker] = useState<boolean>(false);
  const [rankNotice, setRankNotice] = useState<string | null>(null);
  const [rankError, setRankError] = useState<string | null>(null);
  const gscCsvInputRef = useRef<HTMLInputElement | null>(null);

  const loadLiveRankingState = useCallback(async () => {
    if (!isAdmin) {
      setSeoSummary(null);
      setTrackerBlogsBySlug({});
      setShowLookerPanel(false);
      return;
    }
    setIsLoadingRankings(true);
    try {
      const res = await fetch('/api/v1/admin/seo-tracker/state', {
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
      if (!res.ok) return;
      const data = await res.json();
      if (!data?.success) return;
      if (data.settings) {
        setSeoSettings(data.settings);
        setLookerUrlDraft(data.settings.lookerStudioEmbedUrl || '');
        const c = data.settings.defaultTargetCountry;
        if (c === 'us' || c === 'ca' || c === 'gb') setRankCountry(c);
        if (isSafeLookerStudioUrl(data.settings.lookerStudioEmbedUrl || '')) {
          setShowLookerPanel(true);
        }
      }
      if (data.summary) setSeoSummary(data.summary);
      if (Array.isArray(data.blogs)) {
        const bySlug: Record<string, B2BBlogPost> = {};
        for (const item of data.blogs) {
          if (item?.slug) bySlug[String(item.slug).toLowerCase()] = item;
        }
        setTrackerBlogsBySlug(bySlug);
      }
    } catch {
      // Non-blocking fallback
    } finally {
      setIsLoadingRankings(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    void loadLiveRankingState();
  }, [loadLiveRankingState]);

  const handleImportGscCsvHere = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !isAdmin) return;
    e.target.value = '';
    setIsImportingCsv(true);
    setRankError(null);
    setRankNotice(null);
    try {
      const csvText = await file.text();
      const res = await fetch('/api/v1/admin/seo-tracker/import-gsc-csv', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ csvText, fileName: file.name }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || 'Failed to import Google Search Console CSV.');
      }
      if (data.settings) setSeoSettings(data.settings);
      if (data.summary) setSeoSummary(data.summary);
      if (Array.isArray(data.blogs)) {
        const bySlug: Record<string, B2BBlogPost> = {};
        for (const item of data.blogs) {
          if (item?.slug) bySlug[String(item.slug).toLowerCase()] = item;
        }
        setTrackerBlogsBySlug(bySlug);
      }
      setRankNotice(
        `Synced "${file.name}": matched ${data.matchedRows ?? 0} blog post(s) with real Google Search Console rankings and metrics.`
      );
    } catch (err: any) {
      setRankError(err?.message || 'Could not import GSC CSV file.');
    } finally {
      setIsImportingCsv(false);
    }
  };

  const handleSaveLookerEmbedHere = async (overrideUrl?: string) => {
    if (!isAdmin) return;
    const targetUrl = overrideUrl !== undefined ? overrideUrl : lookerUrlDraft.trim();
    if (targetUrl && !isSafeLookerStudioUrl(targetUrl)) {
      setRankError('Paste a valid https://lookerstudio.google.com/embed/... URL from Looker Studio.');
      return;
    }
    setIsSavingLooker(true);
    setRankError(null);
    setRankNotice(null);
    try {
      const res = await fetch('/api/v1/admin/seo-tracker/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          lookerStudioEmbedUrl: targetUrl,
          defaultTargetCountry: rankCountry,
          gscPropertyUrl: seoSettings.gscPropertyUrl || 'sc-domain:tradeheaven.net',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || 'Failed to save Looker Studio URL.');
      }
      setSeoSettings(data.settings);
      setLookerUrlDraft(data.settings.lookerStudioEmbedUrl || '');
      setRankNotice(
        targetUrl
          ? 'Live Looker Studio ranking dashboard connected.'
          : 'Looker Studio dashboard disconnected.'
      );
    } catch (err: any) {
      setRankError(err?.message || 'Could not save Looker Studio URL.');
    } finally {
      setIsSavingLooker(false);
    }
  };

  // Sync external initialSlug prop changes
  useEffect(() => {
    setSelectedSlug(initialSlug || null);
  }, [initialSlug]);

  // Sync automatically if Admin updates the Blog API configuration
  useEffect(() => {
    const handleConfigUpdate = () => {
      setDataSourceMode(getSavedBlogDataSourceMode());
      setApiBaseUrl(getSavedBlogApiBase());
    };
    window.addEventListener(BLOG_CONFIG_UPDATED_EVENT, handleConfigUpdate);
    return () => window.removeEventListener(BLOG_CONFIG_UPDATED_EVENT, handleConfigUpdate);
  }, []);

  // Derived active dataset (merges live/published JSON guides + real synced GSC ranking metrics)
  const allPosts = useMemo(() => {
    const source =
      livePosts.length > 0 ? mergeBlogPostLists(livePosts, DEMO_B2B_BLOG_POSTS) : DEMO_B2B_BLOG_POSTS;
    return source
      .filter((p) => p.status === 'published')
      .map((p) => {
        const tracked = trackerBlogsBySlug[p.slug.toLowerCase()];
        if (!tracked) return p;
        return {
          ...p,
          seo_title: tracked.seo_title || p.seo_title,
          target_country: tracked.target_country || p.target_country,
          long_tail_keywords: tracked.long_tail_keywords || p.long_tail_keywords,
          indexing_status: tracked.indexing_status || p.indexing_status,
          gsc_impressions: tracked.gsc_impressions ?? p.gsc_impressions,
          gsc_clicks: tracked.gsc_clicks ?? p.gsc_clicks,
          gsc_ctr: tracked.gsc_ctr ?? p.gsc_ctr,
          gsc_avg_position: tracked.gsc_avg_position ?? p.gsc_avg_position,
          gsc_last_synced_at: tracked.gsc_last_synced_at ?? p.gsc_last_synced_at,
        };
      });
  }, [livePosts, trackerBlogsBySlug]);

  // Active single post when viewing /blog/:slug
  const activeArticle = useMemo(() => {
    if (!selectedSlug) return null;
    return allPosts.find((post) => post.slug === selectedSlug) || null;
  }, [allPosts, selectedSlug]);

  // Filtered listing grid
  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allPosts.filter((post) => {
      const matchesRegion = activeRegion === 'All' || post.target_region === activeRegion;
      if (!matchesRegion) return false;
      if (!q) return true;
      return (
        post.title.toLowerCase().includes(q) ||
        post.meta_description.toLowerCase().includes(q) ||
        post.primary_keyword.toLowerCase().includes(q) ||
        post.target_region.toLowerCase().includes(q)
      );
    });
  }, [allPosts, activeRegion, searchQuery]);

  // Region count breakdown
  const regionCounts = useMemo(() => {
    const counts: Record<RegionFilter, number> = {
      All: allPosts.length,
      USA: 0,
      Canada: 0,
      Europe: 0,
      Global: 0,
    };
    allPosts.forEach((p) => {
      counts[p.target_region] = (counts[p.target_region] || 0) + 1;
    });
    return counts;
  }, [allPosts]);

  // Fetch published posts (from PHP/API endpoint or local /data/publishedBlogs.json)
  useEffect(() => {
    let cancelled = false;
    setIsLoadingLive(true);
    const loader =
      dataSourceMode === 'LIVE_PHP'
        ? fetchBlogPostsFromPhpApi(apiBaseUrl)
        : fetchLocalPublishedBlogPosts();
    loader
      .then((posts) => {
        if (!cancelled) setLivePosts(posts);
      })
      .catch(() => {
        // Silent fallback to built-in published guides for public visitors
      })
      .finally(() => {
        if (!cancelled) setIsLoadingLive(false);
      });
    return () => {
      cancelled = true;
    };
  }, [dataSourceMode, apiBaseUrl]);

  // Reset first FAQ item open whenever article changes
  useEffect(() => {
    setOpenFaqIndices([0]);
  }, [selectedSlug]);

  // Dynamically inject full On-Page HTML SEO (<title>, meta description, canonical, OpenGraph, Twitter, Article + FAQPage JSON-LD)
  useEffect(() => {
    const scriptId = 'tradeheaven-blog-article-jsonld';
    const upsertMeta = (attrName: 'name' | 'property', attrVal: string, content: string) => {
      let el = document.querySelector(`meta[${attrName}="${attrVal}"]`) as HTMLMetaElement | null;
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attrName, attrVal);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    const upsertCanonical = (href: string) => {
      let link = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
      if (!link) {
        link = document.createElement('link');
        link.setAttribute('rel', 'canonical');
        document.head.appendChild(link);
      }
      link.setAttribute('href', href);
    };

    const existingScript = document.getElementById(scriptId);

    if (!activeArticle) {
      const indexTitle = 'Trade Heaven B2B Trade Intelligence Blog | USA, Canada & EU';
      const indexDesc =
        'Verified B2B import compliance, customs clearance, and wholesale sourcing guides for USA, Canada, and European corporate buyers.';
      document.title = indexTitle;
      upsertMeta('name', 'description', indexDesc);
      upsertCanonical('https://tradeheaven.net/blog');
      upsertMeta('property', 'og:type', 'website');
      upsertMeta('property', 'og:title', indexTitle);
      upsertMeta('property', 'og:description', indexDesc);
      upsertMeta('property', 'og:url', 'https://tradeheaven.net/blog');
      upsertMeta('property', 'og:site_name', 'Trade Heaven');
      upsertMeta('property', 'og:image', 'https://tradeheaven.net/logo.png');
      upsertMeta('name', 'twitter:card', 'summary_large_image');
      upsertMeta('name', 'twitter:title', indexTitle);
      upsertMeta('name', 'twitter:description', indexDesc);
      if (existingScript) {
        existingScript.remove();
      }
      return;
    }

    const canonicalUrl = `https://tradeheaven.net/blog/${activeArticle.slug}`;
    const seoTitle = (activeArticle.seo_title || activeArticle.title).trim().slice(0, 60);
    const metaDescription = (activeArticle.meta_description || '').trim().slice(0, 155);
    const combinedKeywords = [
      activeArticle.primary_keyword,
      ...(Array.isArray(activeArticle.long_tail_keywords) ? activeArticle.long_tail_keywords : []),
    ]
      .filter(Boolean)
      .join(', ');

    document.title = seoTitle;
    upsertMeta('name', 'description', metaDescription);
    if (combinedKeywords) {
      upsertMeta('name', 'keywords', combinedKeywords);
    }
    upsertCanonical(canonicalUrl);

    // OpenGraph & Article tags
    upsertMeta('property', 'og:type', 'article');
    upsertMeta('property', 'og:title', seoTitle);
    upsertMeta('property', 'og:description', metaDescription);
    upsertMeta('property', 'og:url', canonicalUrl);
    upsertMeta('property', 'og:site_name', 'Trade Heaven');
    upsertMeta('property', 'og:image', 'https://tradeheaven.net/logo.png');
    upsertMeta('property', 'article:published_time', activeArticle.published_at);
    upsertMeta('property', 'article:section', `${activeArticle.target_region} B2B Trade Intelligence`);

    // Twitter / X Card tags
    upsertMeta('name', 'twitter:card', 'summary_large_image');
    upsertMeta('name', 'twitter:title', seoTitle);
    upsertMeta('name', 'twitter:description', metaDescription);
    upsertMeta('name', 'twitter:image', 'https://tradeheaven.net/logo.png');

    let safeJsonLdObject: unknown = null;
    if (activeArticle.schema_json_ld) {
      try {
        safeJsonLdObject = JSON.parse(activeArticle.schema_json_ld);
      } catch {
        safeJsonLdObject = null;
      }
    }
    if (!safeJsonLdObject || typeof safeJsonLdObject !== 'object') {
      safeJsonLdObject = buildFallbackJsonLd(activeArticle);
    }

    let scriptEl = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (!scriptEl) {
      scriptEl = document.createElement('script');
      scriptEl.id = scriptId;
      scriptEl.type = 'application/ld+json';
      document.head.appendChild(scriptEl);
    }
    scriptEl.textContent = JSON.stringify(safeJsonLdObject).replace(/</g, '\\u003c');

    return () => {
      const cleanupEl = document.getElementById(scriptId);
      if (cleanupEl) cleanupEl.remove();
    };
  }, [activeArticle]);

  const handleOpenArticle = (slug: string) => {
    setSelectedSlug(slug);
    onSlugChange?.(slug);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBackToListing = () => {
    setSelectedSlug(null);
    onSlugChange?.(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleFaq = (idx: number) => {
    setOpenFaqIndices((prev) =>
      prev.includes(idx) ? prev.filter((item) => item !== idx) : [...prev, idx]
    );
  };

  const handleOpenOrdersClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (onOpenBuyOrders) {
      e.preventDefault();
      onOpenBuyOrders();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Safe DOMParser-based React element renderer (with clean SSR text fallback when window is undefined)
  const renderedArticleContent = useMemo(() => {
    if (!activeArticle?.content_html) return null;
    if (typeof window === 'undefined') {
      const blocks = activeArticle.content_html
        .replace(/<\/(h2|h3|h4|p|li|tr)>/gi, '\n')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\n+/g, '\n')
        .split('\n')
        .map((line) => line.replace(/\s+/g, ' ').trim())
        .filter(Boolean);
      return (
        <div className="space-y-4">
          {blocks.map((block, idx) => (
            <p key={`ssr-b-${idx}`} className="text-slate-700 leading-relaxed text-[15px] sm:text-base">
              {block}
            </p>
          ))}
        </div>
      );
    }

    const parser = new DOMParser();
    const doc = parser.parseFromString(`<div>${activeArticle.content_html}</div>`, 'text/html');
    const container = doc.body.firstElementChild;
    if (!container) return null;

    const TABLE_STRUCTURAL_TAGS = new Set([
      'table',
      'thead',
      'tbody',
      'tfoot',
      'tr',
      'colgroup',
    ]);
    const WHITESPACE_STRIP_TAGS = new Set(['ul', 'ol', 'dl']);

    const renderNode = (
      node: ChildNode,
      key: string,
      parentTag = 'div'
    ): React.ReactNode => {
      if (node.nodeType === Node.TEXT_NODE) {
        if (TABLE_STRUCTURAL_TAGS.has(parentTag)) {
          return null;
        }
        const text = node.textContent || '';
        if (WHITESPACE_STRIP_TAGS.has(parentTag) && text.trim() === '') {
          return null;
        }
        return text;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) {
        return null;
      }

      const el = node as HTMLElement;
      const tag = el.tagName.toLowerCase();
      const children = Array.from(el.childNodes)
        .map((child, idx) => renderNode(child, `${key}-${idx}`, tag))
        .filter((child): child is Exclude<React.ReactNode, null> => child !== null);

      switch (tag) {
        case 'h2':
          return (
            <h2
              key={key}
              className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight mt-9 mb-3 pt-2 border-t border-slate-100 first:mt-0 first:pt-0 first:border-t-0"
            >
              {children}
            </h2>
          );
        case 'h3':
          return (
            <h3 key={key} className="text-lg sm:text-xl font-bold text-slate-900 mt-7 mb-2.5">
              {children}
            </h3>
          );
        case 'h4':
          return (
            <h4 key={key} className="text-base font-bold text-slate-800 mt-5 mb-2">
              {children}
            </h4>
          );
        case 'p':
          return (
            <p key={key} className="text-slate-700 leading-relaxed text-[15px] sm:text-base mb-4">
              {children}
            </p>
          );
        case 'strong':
        case 'b':
          return (
            <strong key={key} className="font-semibold text-slate-900">
              {children}
            </strong>
          );
        case 'em':
        case 'i':
          return (
            <em key={key} className="italic text-slate-700">
              {children}
            </em>
          );
        case 'blockquote':
          return (
            <blockquote
              key={key}
              className="border-l-4 border-[#1D4ED8] bg-[#F8FAFC] px-4 py-3 my-5 text-slate-700 text-sm sm:text-base"
            >
              {children}
            </blockquote>
          );
        case 'ul':
          return (
            <ul
              key={key}
              className="list-disc pl-6 space-y-2.5 mb-5 text-slate-700 text-[15px] sm:text-base marker:text-[#2563EB]"
            >
              {children}
            </ul>
          );
        case 'ol':
          return (
            <ol
              key={key}
              className="list-decimal pl-6 space-y-2.5 mb-5 text-slate-700 text-[15px] sm:text-base marker:font-semibold marker:text-[#1D4ED8]"
            >
              {children}
            </ol>
          );
        case 'li':
          return (
            <li key={key} className="leading-relaxed">
              {children}
            </li>
          );
        case 'table':
          return (
            <div
              key={key}
              className="my-6 w-full overflow-x-auto border border-slate-200 rounded-lg bg-white"
            >
              <table className="w-full min-w-[540px] border-collapse text-left text-sm">
                {children}
              </table>
            </div>
          );
        case 'caption':
          return (
            <caption key={key} className="px-4 py-2 text-left text-xs font-semibold text-slate-500">
              {children}
            </caption>
          );
        case 'thead':
          return (
            <thead key={key} className="bg-[#F8FAFC] border-b border-slate-200 text-slate-900">
              {children}
            </thead>
          );
        case 'tbody':
          return (
            <tbody key={key} className="divide-y divide-slate-200 bg-white">
              {children}
            </tbody>
          );
        case 'tfoot':
          return (
            <tfoot key={key} className="bg-[#F8FAFC] border-t border-slate-200 text-slate-700">
              {children}
            </tfoot>
          );
        case 'tr':
          return (
            <tr key={key} className="hover:bg-slate-50/80 transition-colors">
              {children}
            </tr>
          );
        case 'th':
          return (
            <th
              key={key}
              className="px-4 py-3 font-semibold text-xs uppercase tracking-wider text-slate-700"
            >
              {children}
            </th>
          );
        case 'td':
          return (
            <td key={key} className="px-4 py-3 text-slate-700 align-top">
              {children}
            </td>
          );
        case 'a': {
          const safeHref = sanitizeHref(el.getAttribute('href'));
          if (!safeHref) return <React.Fragment key={key}>{children}</React.Fragment>;
          const isOpenOrdersLink =
            safeHref.includes('/open-orders') || safeHref.includes('/open-buy-orders');
          return (
            <a
              key={key}
              href={safeHref}
              onClick={isOpenOrdersLink ? handleOpenOrdersClick : undefined}
              target={isOpenOrdersLink || safeHref.startsWith('/') ? undefined : '_blank'}
              rel={isOpenOrdersLink || safeHref.startsWith('/') ? undefined : 'noopener noreferrer'}
              className="font-semibold text-[#1D4ED8] hover:text-[#2563EB] underline underline-offset-4 decoration-[#2563EB]/50 hover:decoration-[#1D4ED8]"
            >
              {children}
            </a>
          );
        }
        case 'br':
          return <br key={key} />;
        default:
          return <React.Fragment key={key}>{children}</React.Fragment>;
      }
    };

    return Array.from(container.childNodes).map((child, idx) => renderNode(child, `node-${idx}`));
  }, [activeArticle]);

  return (
    <div id="tradeheaven-seo-blog-portal" className="min-h-screen bg-white text-slate-900">
      {/* Top Enterprise Context Strip (Public View — Admin API controls hidden) */}
      <div className="bg-[#F8FAFC] border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs font-semibold text-slate-700">
            <Globe className="w-4 h-4 text-[#1D4ED8] shrink-0" />
            <span>Trade Heaven Global Trade Intelligence</span>
            <span className="text-slate-300">|</span>
            <span className="text-slate-500 font-normal">
              USA • Canada • Europe Import Guides
            </span>
          </div>
        </div>
      </div>

      {/* SINGLE ARTICLE READER VIEW (/blog/:slug) */}
      {selectedSlug ? (
        <article className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleBackToListing}
              className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#1D4ED8] hover:text-[#2563EB] cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to All Trade Guides
            </button>

            <a
              href="https://tradeheaven.net/buy-leads"
              onClick={handleOpenOrdersClick}
              className="text-xs font-semibold text-[#1D4ED8] hover:underline"
            >
              Browse Buy Leads →
            </a>
          </div>

          {!activeArticle ? (
            <div className="bg-[#F8FAFC] border border-slate-200 rounded-lg p-8 text-center">
              <h1 className="text-xl font-bold text-slate-900 mb-2">
                {isLoadingLive ? 'Loading B2B Trade Guide...' : 'Guide Not Found'}
              </h1>
              <p className="text-sm text-slate-600 mb-5">
                {isLoadingLive
                  ? 'Fetching verified sourcing guide content from Trade Heaven.'
                  : `No published guide matched slug "${selectedSlug}".`}
              </p>
              <button
                type="button"
                onClick={handleBackToListing}
                className="px-4 py-2 rounded-md bg-[#1D4ED8] hover:bg-[#2563EB] text-white text-xs font-semibold cursor-pointer"
              >
                Return to Trade Intelligence Index
              </button>
            </div>
          ) : (
            <>
              {/* Article Header */}
              <header className="border-b border-slate-200 pb-6 mb-8">
                <div className="flex flex-wrap items-center gap-3 mb-4 text-xs">
                  <span className="px-2.5 py-1 rounded bg-blue-50 border border-blue-200 text-[#1D4ED8] font-bold uppercase tracking-wider">
                    {activeArticle.target_region}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-slate-500 font-medium">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    Published {formatPublishedDate(activeArticle.published_at)}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-slate-600 font-medium">
                    <Tag className="w-3.5 h-3.5 text-[#2563EB]" />
                    {activeArticle.primary_keyword}
                  </span>
                </div>

                <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight leading-tight mb-4">
                  {activeArticle.title}
                </h1>

                <p className="text-base sm:text-lg text-slate-600 leading-relaxed">
                  {activeArticle.meta_description}
                </p>
              </header>

              {/* Semantic Article Content */}
              <div className="bg-white">{renderedArticleContent}</div>

              {/* Interactive FAQ Accordion */}
              {activeArticle.faq_json && activeArticle.faq_json.length > 0 && (
                <section
                  aria-label="Frequently Asked Questions"
                  className="mt-12 pt-8 border-t border-slate-200"
                >
                  <div className="mb-5">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8]">
                      Importer Compliance &amp; Procurement FAQ
                    </span>
                    <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mt-1">
                      Frequently Asked Questions
                    </h2>
                  </div>

                  <div className="space-y-3">
                    {activeArticle.faq_json.map((faq, idx) => {
                      const isOpen = openFaqIndices.includes(idx);
                      return (
                        <div
                          key={`${activeArticle.slug}-faq-${idx}`}
                          className="border border-slate-200 rounded-lg bg-[#F8FAFC] overflow-hidden"
                        >
                          <button
                            type="button"
                            onClick={() => handleToggleFaq(idx)}
                            aria-expanded={isOpen}
                            className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 hover:bg-slate-100/70 transition-colors cursor-pointer"
                          >
                            <span className="font-semibold text-sm sm:text-base text-slate-900">
                              {faq.question}
                            </span>
                            <ChevronDown
                              className={`w-4 h-4 text-[#1D4ED8] shrink-0 transition-transform ${
                                isOpen ? 'rotate-180' : ''
                              }`}
                            />
                          </button>
                          {isOpen && (
                            <div className="px-5 pb-4 pt-1 text-sm text-slate-700 leading-relaxed border-t border-slate-200/80 bg-white">
                              {faq.answer}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Bottom CTA Banner */}
              <section className="mt-12 bg-[#F8FAFC] border border-blue-200 rounded-lg p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="space-y-2 max-w-xl">
                  <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#1D4ED8]">
                    <ShieldCheck className="w-4 h-4" />
                    Verified Wholesale Demand Network
                  </div>
                  <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
                    Browse Verified Live Buy Orders on Trade Heaven
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Connect with audited international buyers and exporters across the USA, Canada,
                    and Europe with transparent tonnage, destination ports, and Incoterms 2020.
                  </p>
                </div>

                <a
                  href="https://tradeheaven.net/buy-leads"
                  onClick={handleOpenOrdersClick}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-md bg-[#1D4ED8] hover:bg-[#2563EB] text-white text-sm font-bold transition-colors shrink-0"
                >
                  Browse Verified Buy Leads on Trade Heaven
                  <ArrowRight className="w-4 h-4" />
                </a>
              </section>
            </>
          )}
        </article>
      ) : (
        /* PUBLIC BLOG LISTING PAGE (/blog) */
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
          {/* Hero Header */}
          <header className="border-b border-slate-200 pb-8 mb-8">
            <div className="max-w-4xl">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#1D4ED8] mb-3">
                <BookOpen className="w-4 h-4" />
                B2B Import &amp; Sourcing Intelligence
              </div>
              <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight leading-tight mb-3">
                Trade Heaven Global Trade Intelligence — Verified B2B Sourcing Guides for USA,
                Canada &amp; Europe
              </h1>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                Actionable customs compliance, tariff engineering, Incoterms 2020 cost modeling, and
                supplier vetting playbooks engineered for wholesale importers and procurement
                directors.
              </p>
            </div>
          </header>

          {/* Live Google Ranking & Indexing Strip (Admin-Only SEO Reports) */}
          {isAdmin && (
          <section
            aria-label="Live Google Ranking and Indexing"
            className="mb-8 border border-slate-200 rounded-lg bg-white overflow-hidden"
          >
            <div className="px-4 sm:px-5 py-3.5 bg-[#F8FAFC] border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <TrendingUp className="w-4 h-4 text-[#1D4ED8] shrink-0" />
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Live Google Ranking &amp; Indexing ({SITE_ORIGIN.replace('https://', '')}/blog)
                  </h2>
                  <p className="text-xs text-slate-600">
                    Real Google Search Console metrics, live Looker Studio dashboard, and
                    depersonalized country rank checks.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label className="sr-only" htmlFor="blog-portal-rank-country">
                  Target ranking country
                </label>
                <select
                  id="blog-portal-rank-country"
                  value={rankCountry}
                  onChange={(e) => setRankCountry(e.target.value as BlogTargetCountryCode)}
                  className="px-2.5 py-1.5 text-xs font-semibold bg-white border border-slate-300 rounded-md text-slate-800 focus:outline-none focus:border-[#1D4ED8]"
                >
                  {RANK_COUNTRIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.label}
                    </option>
                  ))}
                </select>

                <input
                  ref={gscCsvInputRef}
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleImportGscCsvHere}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => gscCsvInputRef.current?.click()}
                  disabled={isImportingCsv}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md transition-colors cursor-pointer disabled:opacity-60"
                >
                  <Upload className="w-3.5 h-3.5" />
                  {isImportingCsv ? 'Syncing CSV...' : 'Import GSC CSV'}
                </button>

                <button
                  type="button"
                  onClick={() => setShowLookerPanel((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <BarChart3 className="w-3.5 h-3.5 text-[#1D4ED8]" />
                  {showLookerPanel ? 'Hide Live Dashboard' : 'Live Looker Dashboard'}
                </button>

                <a
                  href={`https://www.google.com/search?q=${encodeURIComponent(
                    `site:${SITE_ORIGIN}/blog`
                  )}&gl=${encodeURIComponent(rankCountry)}&hl=en&pws=0`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-md hover:border-[#1D4ED8] hover:text-[#1D4ED8] transition-colors"
                >
                  Check All Indexed
                  <ExternalLink className="w-3 h-3" />
                </a>

                <button
                  type="button"
                  onClick={() => void loadLiveRankingState()}
                  disabled={isLoadingRankings}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-600 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer disabled:opacity-50"
                  title="Refresh live ranking data"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoadingRankings ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>

            {(rankNotice || rankError) && (
              <div
                className={`px-4 py-2.5 text-xs border-b border-slate-200 flex items-center justify-between gap-3 ${
                  rankError
                    ? 'bg-red-50 text-red-800'
                    : 'bg-emerald-50 text-emerald-900'
                }`}
              >
                <span>{rankError || rankNotice}</span>
                <button
                  type="button"
                  onClick={() => {
                    setRankError(null);
                    setRankNotice(null);
                  }}
                  className="font-semibold hover:underline cursor-pointer shrink-0"
                >
                  Dismiss
                </button>
              </div>
            )}

            {/* 4-Column Real Ranking KPI Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 bg-white">
              <div className="px-4 py-3.5">
                <div className="text-[11px] font-medium text-slate-500">Indexed Blogs</div>
                <div className="text-lg font-bold text-slate-900 tabular-nums mt-0.5">
                  {seoSummary?.indexedBlogs ?? 0}{' '}
                  <span className="text-xs font-medium text-slate-400">
                    / {seoSummary?.totalBlogs ?? allPosts.length}
                  </span>
                </div>
                <div className="text-[11px] text-slate-500 tabular-nums">
                  {seoSummary?.pendingBlogs ?? allPosts.length} Pending ·{' '}
                  {seoSummary?.notIndexedBlogs ?? 0} Not Indexed
                </div>
              </div>

              <div className="px-4 py-3.5">
                <div className="text-[11px] font-medium text-slate-500">Total Impressions</div>
                <div className="text-lg font-bold text-slate-900 tabular-nums mt-0.5">
                  {(seoSummary?.totalImpressions ?? 0).toLocaleString()}
                </div>
                <div className="text-[11px] text-slate-500">
                  {seoSettings.lastGscCsvImportAt
                    ? `Synced ${formatPublishedDate(seoSettings.lastGscCsvImportAt)}`
                    : 'Import GSC CSV to sync'}
                </div>
              </div>

              <div className="px-4 py-3.5">
                <div className="text-[11px] font-medium text-slate-500">Total Organic Clicks</div>
                <div className="text-lg font-bold text-slate-900 tabular-nums mt-0.5">
                  {(seoSummary?.totalClicks ?? 0).toLocaleString()}
                </div>
                <div className="text-[11px] text-slate-500 tabular-nums">
                  Avg CTR: {(seoSummary?.avgCtr ?? 0).toFixed(2)}%
                </div>
              </div>

              <div className="px-4 py-3.5">
                <div className="text-[11px] font-medium text-slate-500">Average Google Rank</div>
                <div className="text-lg font-bold text-slate-900 tabular-nums mt-0.5">
                  {seoSummary && seoSummary.avgPosition > 0
                    ? `#${seoSummary.avgPosition.toFixed(1)}`
                    : '—'}
                </div>
                <a
                  href={`https://search.google.com/search-console/performance/search-analytics?resource_id=${encodeURIComponent(
                    seoSettings.gscPropertyUrl || 'sc-domain:tradeheaven.net'
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1D4ED8] hover:underline"
                >
                  Open Search Console
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>

            {/* Inline Live Looker Studio Dashboard Panel */}
            {showLookerPanel && (
              <div className="border-t border-slate-200 bg-[#F8FAFC] p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                  <input
                    type="url"
                    value={lookerUrlDraft}
                    onChange={(e) => setLookerUrlDraft(e.target.value)}
                    placeholder="Paste Google Looker Studio Embed URL (https://lookerstudio.google.com/embed/reporting/...)"
                    aria-label="Google Looker Studio Embed URL"
                    className="flex-1 px-3 py-2 text-xs bg-white border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#1D4ED8]"
                  />
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleSaveLookerEmbedHere()}
                      disabled={isSavingLooker}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md cursor-pointer disabled:opacity-60"
                    >
                      <Save className="w-3.5 h-3.5" />
                      {isSavingLooker ? 'Saving...' : 'Save Embed URL'}
                    </button>
                    {seoSettings.lookerStudioEmbedUrl && (
                      <button
                        type="button"
                        onClick={() => void handleSaveLookerEmbedHere('')}
                        disabled={isSavingLooker}
                        className="px-3 py-2 text-xs font-semibold text-slate-600 bg-white border border-slate-300 rounded-md hover:text-red-700 cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>

                {isSafeLookerStudioUrl(seoSettings.lookerStudioEmbedUrl || '') ? (
                  <div className="rounded-md overflow-hidden border border-slate-200 bg-white">
                    <iframe
                      title="Live Google Search Console Looker Studio Rankings"
                      src={seoSettings.lookerStudioEmbedUrl}
                      className="w-full h-[540px] border-0"
                      allowFullScreen
                      sandbox="allow-storage-access-by-user-activation allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
                      referrerPolicy="no-referrer-when-downgrade"
                    />
                  </div>
                ) : (
                  <p className="text-xs text-slate-600">
                    Connect your Google Search Console property in{' '}
                    <a
                      href="https://lookerstudio.google.com/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-[#1D4ED8] hover:underline"
                    >
                      Looker Studio
                    </a>
                    , click <strong>File &rarr; Embed report &rarr; Embed URL</strong>, and paste it
                    above to display live Google rankings and queries right here.
                  </p>
                )}
              </div>
            )}
          </section>
          )}

          {/* Filter Bar: Region Tabs + Keyword Search */}
          <div className="bg-[#F8FAFC] border border-slate-200 rounded-lg p-4 mb-8 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div
              role="tablist"
              aria-label="Filter trade guides by region"
              className="flex flex-wrap items-center gap-1.5"
            >
              {REGION_TABS.map((region) => {
                const isActive = activeRegion === region;
                return (
                  <button
                    key={region}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveRegion(region)}
                    className={`px-3.5 py-2 rounded-md text-xs sm:text-sm font-semibold border transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-[#2563EB] hover:text-[#1D4ED8]'
                    }`}
                  >
                    {region}{' '}
                    <span
                      className={`ml-1 text-[11px] ${
                        isActive ? 'text-blue-100' : 'text-slate-400'
                      }`}
                    >
                      ({regionCounts[region] ?? 0})
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="relative w-full lg:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search FDA, CARM, CBAM, HTS, FOB..."
                aria-label="Search sourcing guides by keyword"
                className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#2563EB]"
              />
            </div>
          </div>

          {/* Responsive Card Grid */}
          {isLoadingLive ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="bg-[#F8FAFC] border border-slate-200 rounded-lg p-6 h-64 animate-pulse"
                />
              ))}
            </div>
          ) : filteredPosts.length === 0 ? (
            <div className="bg-[#F8FAFC] border border-slate-200 rounded-lg p-10 text-center">
              <h2 className="text-lg font-bold text-slate-900 mb-2">
                No Matching Sourcing Guides Found
              </h2>
              <p className="text-sm text-slate-600 mb-5">
                Clear the keyword filter or switch back to All regions to inspect all published B2B
                guides.
              </p>
              <button
                type="button"
                onClick={() => {
                  setActiveRegion('All');
                  setSearchQuery('');
                }}
                className="px-4 py-2 rounded-md bg-[#1D4ED8] hover:bg-[#2563EB] text-white text-xs font-semibold cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredPosts.map((post) => {
                const liveBlogUrl = `${SITE_ORIGIN}/blog/${post.slug}`;
                const indexingStatus: BlogIndexingStatus = post.indexing_status || 'Pending';
                const impressions = Number(post.gsc_impressions) || 0;
                const clicks = Number(post.gsc_clicks) || 0;
                const avgPos = Number(post.gsc_avg_position) || 0;
                const hasSyncedMetrics = impressions > 0 || clicks > 0 || avgPos > 0;
                const checkIndexHref = `https://www.google.com/search?q=${encodeURIComponent(
                  `site:${liveBlogUrl}`
                )}`;
                const checkLiveRankHref = `https://www.google.com/search?q=${encodeURIComponent(
                  post.primary_keyword
                )}&gl=${encodeURIComponent(rankCountry)}&hl=en&pws=0`;
                const gscInspectHref = `https://search.google.com/search-console/inspect?resource_id=${encodeURIComponent(
                  seoSettings.gscPropertyUrl || 'sc-domain:tradeheaven.net'
                )}`;
                const statusBadgeCls =
                  indexingStatus === 'Indexed'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : indexingStatus === 'Not Indexed'
                      ? 'bg-red-50 text-red-800 border-red-200'
                      : 'bg-amber-50 text-amber-800 border-amber-200';

                return (
                  <article
                    key={post.slug}
                    className="bg-[#F8FAFC] border border-slate-200 rounded-lg p-6 flex flex-col justify-between hover:border-[#2563EB] transition-colors"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <div className="flex items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded bg-white border border-blue-200 text-[#1D4ED8] text-[11px] font-bold uppercase tracking-wider">
                            {post.target_region}
                          </span>
                          {isAdmin && (
                            <span
                              className={`px-2 py-0.5 rounded border text-[11px] font-semibold ${statusBadgeCls}`}
                            >
                              {indexingStatus}
                            </span>
                          )}
                        </div>
                        <span className="text-xs text-slate-500 font-medium">
                          {formatPublishedDate(post.published_at)}
                        </span>
                      </div>

                      <h2 className="text-lg font-bold text-slate-900 leading-snug mb-2.5">
                        <a
                          href={`/blog/${post.slug}`}
                          onClick={(e) => {
                            e.preventDefault();
                            handleOpenArticle(post.slug);
                          }}
                          className="hover:text-[#1D4ED8] transition-colors"
                        >
                          {post.title}
                        </a>
                      </h2>

                      <p className="text-sm text-slate-600 leading-relaxed mb-4">
                        {post.meta_description}
                      </p>
                    </div>

                    <div className="space-y-3">
                      {/* Real Live Ranking & Visibility Row (Admin Only) */}
                      {isAdmin && (
                      <div className="bg-white border border-slate-200 rounded-md p-3 space-y-2">
                        <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
                          <span className="font-semibold text-slate-700">
                            {hasSyncedMetrics && avgPos > 0
                              ? `Google Rank #${avgPos.toFixed(1)}`
                              : 'Rank: Live Check'}
                          </span>
                          <span className="text-slate-500">
                            {hasSyncedMetrics
                              ? `${impressions.toLocaleString()} impr · ${clicks.toLocaleString()} clicks`
                              : 'Not synced in CSV yet'}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <a
                            href={checkLiveRankHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded transition-colors"
                            title={`Check live Google rank for "${post.primary_keyword}" (${rankCountry.toUpperCase()}, pws=0)`}
                          >
                            Check Live Rank ({rankCountry.toUpperCase()})
                            <ExternalLink className="w-3 h-3" />
                          </a>
                          <a
                            href={checkIndexHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-slate-700 bg-slate-50 border border-slate-300 rounded hover:border-[#1D4ED8] hover:text-[#1D4ED8] transition-colors"
                            title={`Check Google index: site:${liveBlogUrl}`}
                          >
                            Index
                            <ExternalLink className="w-3 h-3" />
                          </a>
                          <a
                            href={gscInspectHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-slate-700 bg-slate-50 border border-slate-300 rounded hover:border-[#1D4ED8] hover:text-[#1D4ED8] transition-colors"
                            title="Inspect URL in Google Search Console"
                          >
                            GSC
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      </div>
                      )}

                      <div className="pt-3 border-t border-slate-200 flex items-center justify-between gap-3">
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded px-2 py-1 truncate max-w-[62%]">
                          <Tag className="w-3 h-3 text-[#2563EB] shrink-0" />
                          <span className="truncate">{post.primary_keyword}</span>
                        </span>

                        <button
                          type="button"
                          onClick={() => handleOpenArticle(post.slug)}
                          className="text-xs sm:text-sm font-bold text-[#1D4ED8] hover:text-[#2563EB] whitespace-nowrap cursor-pointer"
                        >
                          Read Guide →
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Bottom Wholesale Orders Callout */}
          <section className="mt-12 bg-white border border-slate-200 rounded-lg p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-1.5 max-w-2xl">
              <div className="inline-flex items-center gap-2 text-xs font-bold text-[#1D4ED8] uppercase tracking-wider">
                <CheckCircle2 className="w-4 h-4" />
                Live Supplier &amp; Buyer Matching
              </div>
              <h2 className="text-xl font-bold text-slate-900">
                Ready to quote active wholesale demand across North America &amp; Europe?
              </h2>
              <p className="text-sm text-slate-600">
                Inspect verified live buy orders with destination ports, Incoterms, and metric
                tonnage requirements updated daily on Trade Heaven.
              </p>
            </div>
            <a
              href="https://tradeheaven.net/buy-leads"
              onClick={handleOpenOrdersClick}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-md bg-[#1D4ED8] hover:bg-[#2563EB] text-white text-sm font-bold transition-colors shrink-0"
            >
              Browse Verified Buy Leads on Trade Heaven
              <ArrowRight className="w-4 h-4" />
            </a>
          </section>
        </div>
      )}
    </div>
  );
};

export default TradeHeavenBlogPortal;
