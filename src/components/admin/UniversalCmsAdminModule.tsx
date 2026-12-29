import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  FileText,
  Globe,
  History,
  Layers,
  MessageSquare,
  Pencil,
  PlayCircle,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import { useSiteCms } from '../../context/SiteCmsContext';
import {
  CLIENT_REVIEWS_CMS_KEY,
  ClientReviewRecord,
  CmsBlockType,
  DEFAULT_CLIENT_REVIEWS,
  DEFAULT_PREMIUM_METRICS,
  DEFAULT_PREMIUM_PLANS,
  DEFAULT_SOCIAL_SAME_AS,
  PremiumMetricItem,
  PremiumPlanTier,
  VideoTestimonialRecord,
  sanitizeCmsUrl,
  uploadCmsAssetFile,
} from '../../services/cmsService';

type AdminSubTab = 'PAGES' | 'CLIENT_REVIEWS' | 'VIDEOS' | 'PREMIUM' | 'REVISIONS';

export const UniversalCmsAdminModule: React.FC = () => {
  const {
    overrides,
    blocks,
    pages,
    testimonials,
    revisions,
    source,
    refreshCms,
    savePage,
    removePage,
    saveBlock,
    removeBlock,
    saveTestimonial,
    removeTestimonial,
    saveOverride,
    resetOverride,
    getJson,
    loadRevisions,
    restoreRevisionById,
  } = useSiteCms();

  const [tab, setTab] = useState<AdminSubTab>('PAGES');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Pages state
  const [pageSlug, setPageSlug] = useState('');
  const [pageTitle, setPageTitle] = useState('');
  const [pageMetaTitle, setPageMetaTitle] = useState('');
  const [pageMetaDesc, setPageMetaDesc] = useState('');
  const [pagePublished, setPagePublished] = useState(true);

  // Blocks state
  const [blkPageKey, setBlkPageKey] = useState('home');
  const [blkType, setBlkType] = useState<CmsBlockType>('heading_text');
  const [blkTitle, setBlkTitle] = useState('');
  const [blkBody, setBlkBody] = useState('');
  const [blkCtaLabel, setBlkCtaLabel] = useState('');
  const [blkCtaHref, setBlkCtaHref] = useState('');
  const [blkMediaUrl, setBlkMediaUrl] = useState('');

  // Video testimonial editor state
  const [vidEditingId, setVidEditingId] = useState<number>(0);
  const [vidTitle, setVidTitle] = useState('');
  const [vidClient, setVidClient] = useState('');
  const [vidCompany, setVidCompany] = useState('');
  const [vidCountry, setVidCountry] = useState('');
  const [vidSector, setVidSector] = useState('Agriculture & Food');
  const [vidQuote, setVidQuote] = useState('');
  const [vidSourceType, setVidSourceType] = useState<'youtube' | 'vimeo' | 'mp4'>('youtube');
  const [vidUrl, setVidUrl] = useState('');
  const [vidThumb, setVidThumb] = useState('');
  const [vidDuration, setVidDuration] = useState('02:30');
  const [vidFeatured, setVidFeatured] = useState(false);

  // Premium plans & metrics JSON editors
  const [metricsJson, setMetricsJson] = useState('');
  const [plansJson, setPlansJson] = useState('');
  const [socialJson, setSocialJson] = useState('');

  // Client reviews editor state
  const [revEditingId, setRevEditingId] = useState('');
  const [revName, setRevName] = useState('');
  const [revCompany, setRevCompany] = useState('');
  const [revCountry, setRevCountry] = useState('');
  const [revRegion, setRevRegion] = useState<'ALL' | 'IN' | 'US' | 'OTHER'>('OTHER');
  const [revDateLabel, setRevDateLabel] = useState('Oct 2026');
  const [revQuote, setRevQuote] = useState('');
  const [revUrl, setRevUrl] = useState('https://share.google/qxbpaPySH7JnLryA5');

  const clientReviewsList = getJson<ClientReviewRecord[]>(CLIENT_REVIEWS_CMS_KEY, DEFAULT_CLIENT_REVIEWS);

  useEffect(() => {
    setMetricsJson(JSON.stringify(getJson<PremiumMetricItem[]>('premium.metrics', DEFAULT_PREMIUM_METRICS), null, 2));
    setPlansJson(JSON.stringify(getJson<PremiumPlanTier[]>('premium.plans', DEFAULT_PREMIUM_PLANS), null, 2));
    setSocialJson(JSON.stringify(getJson<string[]>('org.sameAs', DEFAULT_SOCIAL_SAME_AS), null, 2));
  }, [getJson]);

  useEffect(() => {
    if (tab === 'REVISIONS') {
      void loadRevisions();
    }
  }, [tab, loadRevisions]);

  useEffect(() => {
    if (!statusMsg) return;
    const t = setTimeout(() => setStatusMsg(null), 4000);
    return () => clearTimeout(t);
  }, [statusMsg]);

  const handleSavePage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pageSlug.trim() || !pageTitle.trim()) return;
    const res = await savePage({
      slug: pageSlug,
      title: pageTitle,
      meta_title: pageMetaTitle,
      meta_description: pageMetaDesc,
      is_published: pagePublished ? 1 : 0,
    });
    if (res.success && res.page) {
      setStatusMsg(`Saved page /p/${res.page.slug}`);
      setPageSlug('');
      setPageTitle('');
      setPageMetaTitle('');
      setPageMetaDesc('');
    }
  };

  const handleAddBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await saveBlock({
      page_key: blkPageKey.trim() || 'home',
      zone_key: 'main',
      block_type: blkType,
      payload_json: JSON.stringify({
        title: blkTitle.trim(),
        body: blkBody.trim(),
        ctaLabel: blkCtaLabel.trim(),
        ctaHref: sanitizeCmsUrl(blkCtaHref),
        mediaUrl: sanitizeCmsUrl(blkMediaUrl),
      }),
    });
    if (res.success) {
      setStatusMsg(`Added block to ${blkPageKey}`);
      setBlkTitle('');
      setBlkBody('');
      setBlkCtaLabel('');
      setBlkCtaHref('');
      setBlkMediaUrl('');
    }
  };

  const handleSaveVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vidTitle.trim() || !vidClient.trim() || !vidUrl.trim()) return;
    const res = await saveTestimonial({
      id: vidEditingId > 0 ? vidEditingId : undefined,
      title: vidTitle,
      client_name: vidClient,
      company_name: vidCompany,
      country: vidCountry,
      sector: vidSector,
      quote_text: vidQuote,
      video_source_type: vidSourceType,
      video_url: vidUrl,
      thumbnail_url: vidThumb,
      duration_label: vidDuration,
      featured: vidFeatured ? 1 : 0,
      is_published: 1,
    });
    if (res.success) {
      setStatusMsg(vidEditingId > 0 ? 'Updated video story.' : 'Published new video story.');
      setVidEditingId(0);
      setVidTitle('');
      setVidClient('');
      setVidCompany('');
      setVidCountry('');
      setVidQuote('');
      setVidUrl('');
      setVidThumb('');
      setVidFeatured(false);
    }
  };

  const startEditVideo = (v: VideoTestimonialRecord) => {
    setVidEditingId(v.id);
    setVidTitle(v.title);
    setVidClient(v.client_name);
    setVidCompany(v.company_name);
    setVidCountry(v.country);
    setVidSector(v.sector);
    setVidQuote(v.quote_text);
    setVidSourceType(v.video_source_type);
    setVidUrl(v.video_url);
    setVidThumb(v.thumbnail_url);
    setVidDuration(v.duration_label);
    setVidFeatured(Number(v.featured) === 1);
  };

  const handleUploadAsset = async (file: File, onUrl: (u: string) => void) => {
    const res = await uploadCmsAssetFile(file);
    if (res.success && res.url) {
      onUrl(res.url);
      setStatusMsg(`Uploaded asset: ${res.url}`);
    } else {
      setStatusMsg(res.message || 'Upload failed.');
    }
  };

  const handleSaveJsonOverride = async (key: string, pageKey: string, rawJson: string) => {
    try {
      JSON.parse(rawJson);
    } catch {
      setStatusMsg(`Invalid JSON syntax for ${key}.`);
      return;
    }
    const res = await saveOverride({
      element_key: key,
      page_key: pageKey,
      element_type: 'json',
      content_value: rawJson,
      href_value: '',
      media_alt: '',
      is_hidden: 0,
    });
    setStatusMsg(res.success ? `Updated ${key} live.` : `Failed to save ${key}.`);
  };

  const persistClientReviews = async (next: ClientReviewRecord[], msg: string) => {
    const res = await saveOverride({
      element_key: CLIENT_REVIEWS_CMS_KEY,
      page_key: 'home',
      element_type: 'json',
      content_value: JSON.stringify(next),
      href_value: '',
      media_alt: 'Homepage Client Reviews',
      is_hidden: 0,
    });
    setStatusMsg(res.success ? msg : 'Failed to save client reviews.');
  };

  const handleSaveClientReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!revName.trim() || !revQuote.trim()) return;
    const item: ClientReviewRecord = {
      id: revEditingId || `rev-${Date.now()}`,
      name: revName.trim(),
      company: revCompany.trim() || 'Verified Trade Member',
      country: revCountry.trim() || 'Global',
      region: revRegion,
      text: revQuote.trim(),
      dateLabel: revDateLabel.trim() || 'Oct 2026',
      reviewUrl: sanitizeCmsUrl(revUrl) || 'https://share.google/qxbpaPySH7JnLryA5',
    };
    const next = revEditingId
      ? clientReviewsList.map(r => (r.id === revEditingId ? { ...r, ...item } : r))
      : [item, ...clientReviewsList];
    await persistClientReviews(next, revEditingId ? 'Updated client review.' : 'Added client review.');
    setRevEditingId('');
    setRevName('');
    setRevCompany('');
    setRevCountry('');
    setRevRegion('OTHER');
    setRevDateLabel('Oct 2026');
    setRevQuote('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-slate-900 text-white p-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-amber-500 text-slate-950 flex items-center justify-center">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold">Universal Site CMS & Video Stories Hub</h2>
            <p className="text-xs text-slate-300">
              Manage custom pages, live section blocks, Premium Services metrics/plans, video testimonials, and revision history.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-medium px-2.5 py-1 rounded bg-slate-800 text-amber-300">
            Storage: {source === 'server' ? 'MySQL / PHP Live' : 'Local Sync Fallback'}
          </span>
          <button
            type="button"
            onClick={() => void refreshCms()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Sync</span>
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 text-amber-950 px-4 py-2.5 text-sm font-medium">
          {statusMsg}
        </div>
      )}

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {(
          [
            { id: 'PAGES', label: 'Pages & Sections', icon: Globe },
            { id: 'CLIENT_REVIEWS', label: 'Client Reviews', icon: MessageSquare },
            { id: 'VIDEOS', label: 'Video Testimonials', icon: PlayCircle },
            { id: 'PREMIUM', label: 'Premium Plans & Metrics', icon: FileText },
            { id: 'REVISIONS', label: 'Overrides & Revisions', icon: History },
          ] as const
        ).map(item => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                active
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {tab === 'PAGES' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900">Create / Update Custom Page (/p/slug)</h3>
            <form onSubmit={handleSavePage} className="space-y-3">
              <div className="grid sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={pageSlug}
                  onChange={e => setPageSlug(e.target.value)}
                  placeholder="slug (e.g. export-compliance)"
                  required
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  value={pageTitle}
                  onChange={e => setPageTitle(e.target.value)}
                  placeholder="Page Title"
                  required
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <input
                type="text"
                value={pageMetaTitle}
                onChange={e => setPageMetaTitle(e.target.value)}
                placeholder="SEO Meta Title (optional)"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <textarea
                value={pageMetaDesc}
                onChange={e => setPageMetaDesc(e.target.value)}
                placeholder="SEO Meta Description (optional)"
                rows={2}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <div className="flex items-center justify-between">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={pagePublished}
                    onChange={e => setPagePublished(e.target.checked)}
                  />
                  Published (included in sitemap-core.xml)
                </label>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Save Page
                </button>
              </div>
            </form>

            <div className="border-t border-slate-100 pt-3 space-y-2">
              {pages.length === 0 ? (
                <p className="text-xs text-slate-500">No custom CMS pages yet.</p>
              ) : (
                pages.map(p => (
                  <div key={p.id} className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 truncate">{p.title}</div>
                      <a
                        href={`/p/${p.slug}`}
                        className="text-xs text-amber-700 hover:underline"
                      >
                        /p/{p.slug} {Number(p.is_published) === 1 ? '(Published)' : '(Draft)'}
                      </a>
                    </div>
                    <button
                      type="button"
                      onClick={() => void removePage(p.id)}
                      className="p-1.5 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900">Add Section Block to Any Page</h3>
            <form onSubmit={handleAddBlock} className="space-y-3">
              <div className="grid sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={blkPageKey}
                  onChange={e => setBlkPageKey(e.target.value)}
                  placeholder="Page key (home, premium-services, p:slug)"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <select
                  value={blkType}
                  onChange={e => setBlkType(e.target.value as CmsBlockType)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="heading_text">Heading + Text</option>
                  <option value="hero_banner">Hero Banner</option>
                  <option value="cta_banner">CTA Banner</option>
                  <option value="image_card">Image Card</option>
                  <option value="video_card">Video Card</option>
                  <option value="faq_item">FAQ Item</option>
                  <option value="pdf_brochure">PDF Brochure</option>
                  <option value="custom_notice">Notice Banner</option>
                </select>
              </div>
              <input
                type="text"
                value={blkTitle}
                onChange={e => setBlkTitle(e.target.value)}
                placeholder="Heading / Title"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <textarea
                value={blkBody}
                onChange={e => setBlkBody(e.target.value)}
                placeholder="Body copy"
                rows={2}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <div className="grid sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={blkCtaLabel}
                  onChange={e => setBlkCtaLabel(e.target.value)}
                  placeholder="CTA Label"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  value={blkCtaHref}
                  onChange={e => setBlkCtaHref(e.target.value)}
                  placeholder="CTA URL (/path or https://)"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={blkMediaUrl}
                  onChange={e => setBlkMediaUrl(e.target.value)}
                  placeholder="Image / Video / PDF URL"
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 text-xs font-medium cursor-pointer hover:bg-slate-50">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload</span>
                  <input
                    type="file"
                    accept=".webp,.pdf,.mp4,.webm"
                    className="hidden"
                    onChange={e => {
                      const f = e.target.files?.[0];
                      if (f) void handleUploadAsset(f, setBlkMediaUrl);
                    }}
                  />
                </label>
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Section Block
              </button>
            </form>

            <div className="border-t border-slate-100 pt-3 space-y-2 max-h-60 overflow-y-auto">
              {blocks.length === 0 ? (
                <p className="text-xs text-slate-500">No dynamic blocks published yet.</p>
              ) : (
                blocks.map(b => (
                  <div key={b.id} className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs">
                    <div className="min-w-0 truncate">
                      <span className="font-semibold text-slate-900">{b.page_key}</span>
                      <span className="text-slate-500 ml-2">{b.block_type}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void removeBlock(b.id)}
                      className="p-1 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {tab === 'VIDEOS' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <form onSubmit={handleSaveVideo} className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">
              {vidEditingId > 0 ? `Edit Video Story #${vidEditingId}` : 'Add Client Video Testimonial'}
            </h3>
            <input
              type="text"
              value={vidTitle}
              onChange={e => setVidTitle(e.target.value)}
              placeholder="Video Headline"
              required
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="grid sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={vidClient}
                onChange={e => setVidClient(e.target.value)}
                placeholder="Client Name"
                required
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                value={vidCompany}
                onChange={e => setVidCompany(e.target.value)}
                placeholder="Company Name"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={vidCountry}
                onChange={e => setVidCountry(e.target.value)}
                placeholder="Country"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                value={vidSector}
                onChange={e => setVidSector(e.target.value)}
                placeholder="Sector"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                value={vidDuration}
                onChange={e => setVidDuration(e.target.value)}
                placeholder="Duration (02:45)"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid sm:grid-cols-3 gap-3">
              <select
                value={vidSourceType}
                onChange={e => setVidSourceType(e.target.value as 'youtube' | 'vimeo' | 'mp4')}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="youtube">YouTube</option>
                <option value="vimeo">Vimeo</option>
                <option value="mp4">MP4 / WebM</option>
              </select>
              <input
                type="text"
                value={vidUrl}
                onChange={e => setVidUrl(e.target.value)}
                placeholder="YouTube, Vimeo, or MP4 URL"
                required
                className="sm:col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <input
              type="text"
              value={vidThumb}
              onChange={e => setVidThumb(e.target.value)}
              placeholder="Thumbnail URL (auto-filled for YouTube if blank)"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <textarea
              value={vidQuote}
              onChange={e => setVidQuote(e.target.value)}
              placeholder="Client quote summary"
              rows={2}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="flex items-center justify-between">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={vidFeatured}
                  onChange={e => setVidFeatured(e.target.checked)}
                />
                Feature first in video theater
              </label>
              <div className="flex items-center gap-2">
                {vidEditingId > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setVidEditingId(0);
                      setVidTitle('');
                      setVidClient('');
                      setVidUrl('');
                    }}
                    className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                )}
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  {vidEditingId > 0 ? 'Update Story' : 'Publish Story'}
                </button>
              </div>
            </div>
          </form>

          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">Published Video Stories ({testimonials.length})</h3>
            <div className="space-y-2 max-h-[460px] overflow-y-auto">
              {testimonials.map(v => (
                <div key={v.id} className="rounded-lg border border-slate-200 p-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-slate-900 truncate">{v.title}</div>
                    <div className="text-xs text-slate-600 mt-0.5">
                      {v.client_name} • {v.company_name} ({v.country})
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {v.sector} • {v.video_source_type.toUpperCase()} {Number(v.featured) === 1 ? '• Featured' : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEditVideo(v)}
                      className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-xs font-medium cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void removeTestimonial(v.id)}
                      className="p-1.5 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'CLIENT_REVIEWS' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <form onSubmit={handleSaveClientReview} className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                {revEditingId ? 'Edit Client Review' : 'Add Homepage Client Review'}
              </h3>
              <button
                type="button"
                onClick={async () => {
                  await resetOverride(CLIENT_REVIEWS_CMS_KEY);
                  setStatusMsg('Reset client reviews to verified defaults.');
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset Defaults</span>
              </button>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={revName}
                onChange={e => setRevName(e.target.value)}
                placeholder="Client Name *"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                value={revCompany}
                onChange={e => setRevCompany(e.target.value)}
                placeholder="Company Name"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                value={revCountry}
                onChange={e => setRevCountry(e.target.value)}
                placeholder="Country (e.g. India, USA)"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <select
                value={revRegion}
                onChange={e => setRevRegion(e.target.value as 'ALL' | 'IN' | 'US' | 'OTHER')}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="OTHER">Global / Other</option>
                <option value="IN">Google India Tab</option>
                <option value="US">Google US Tab</option>
              </select>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={revDateLabel}
                onChange={e => setRevDateLabel(e.target.value)}
                placeholder="Static Date (e.g. Oct 2026)"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="url"
                value={revUrl}
                onChange={e => setRevUrl(e.target.value)}
                placeholder="Google Review Link (optional)"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <textarea
              required
              rows={3}
              value={revQuote}
              onChange={e => setRevQuote(e.target.value)}
              placeholder="Verified client quote *"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              {revEditingId && (
                <button
                  type="button"
                  onClick={() => {
                    setRevEditingId('');
                    setRevName('');
                    setRevCompany('');
                    setRevCountry('');
                    setRevQuote('');
                  }}
                  className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
              )}
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{revEditingId ? 'Update Review' : 'Save Review'}</span>
              </button>
            </div>
          </form>

          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">Homepage Client Reviews ({clientReviewsList.length})</h3>
            <div className="space-y-2 max-h-[460px] overflow-y-auto">
              {clientReviewsList.map((rev, idx) => (
                <div
                  key={rev.id}
                  className={`rounded-lg border border-slate-200 p-3 flex items-start justify-between gap-3 ${
                    rev.isHidden ? 'opacity-60 bg-slate-50' : ''
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-slate-900 truncate">
                      {rev.name} — {rev.company}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {rev.country} • {rev.dateLabel} • Filter: {rev.region}
                    </div>
                    <div className="text-xs text-slate-700 mt-1 line-clamp-2">{rev.text}</div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => {
                        const next = [...clientReviewsList];
                        [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                        void persistClientReviews(next, 'Moved review up.');
                      }}
                      className="p-1 rounded hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                      title="Move Up"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === clientReviewsList.length - 1}
                      onClick={() => {
                        const next = [...clientReviewsList];
                        [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]];
                        void persistClientReviews(next, 'Moved review down.');
                      }}
                      className="p-1 rounded hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                      title="Move Down"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRevEditingId(rev.id);
                        setRevName(rev.name);
                        setRevCompany(rev.company || '');
                        setRevCountry(rev.country || '');
                        setRevRegion(rev.region || 'OTHER');
                        setRevDateLabel(rev.dateLabel || 'Oct 2026');
                        setRevQuote(rev.text);
                        setRevUrl(rev.reviewUrl || 'https://share.google/qxbpaPySH7JnLryA5');
                      }}
                      className="p-1 rounded text-blue-700 hover:bg-blue-50 cursor-pointer"
                      title="Edit"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const next = clientReviewsList.map(r => (r.id === rev.id ? { ...r, isHidden: !r.isHidden } : r));
                        void persistClientReviews(next, 'Updated review visibility.');
                      }}
                      className="p-1 rounded text-slate-600 hover:bg-slate-100 cursor-pointer"
                      title={rev.isHidden ? 'Show' : 'Hide'}
                    >
                      {rev.isHidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const next = clientReviewsList.filter(r => r.id !== rev.id);
                        void persistClientReviews(next, 'Deleted client review.');
                      }}
                      className="p-1 rounded text-red-600 hover:bg-red-50 cursor-pointer"
                      title="Delete"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'PREMIUM' && (
        <div className="space-y-5">
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Premium Services Metrics Bar (JSON)</h3>
              <button
                type="button"
                onClick={() => void handleSaveJsonOverride('premium.metrics', 'premium-services', metricsJson)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                Save Metrics
              </button>
            </div>
            <textarea
              value={metricsJson}
              onChange={e => setMetricsJson(e.target.value)}
              rows={8}
              className="w-full font-mono text-xs rounded-lg border border-slate-300 p-3"
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Membership Plans Comparison Matrix (USD / INR JSON)</h3>
              <button
                type="button"
                onClick={() => void handleSaveJsonOverride('premium.plans', 'premium-services', plansJson)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                Save Plans
              </button>
            </div>
            <textarea
              value={plansJson}
              onChange={e => setPlansJson(e.target.value)}
              rows={12}
              className="w-full font-mono text-xs rounded-lg border border-slate-300 p-3"
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Organization Schema Social Profiles (sameAs JSON)</h3>
              <button
                type="button"
                onClick={() => void handleSaveJsonOverride('org.sameAs', 'global', socialJson)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                Save Social Links
              </button>
            </div>
            <textarea
              value={socialJson}
              onChange={e => setSocialJson(e.target.value)}
              rows={4}
              className="w-full font-mono text-xs rounded-lg border border-slate-300 p-3"
            />
          </div>
        </div>
      )}

      {tab === 'REVISIONS' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">
              Active Inline Overrides ({Object.keys(overrides).length})
            </h3>
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {Object.values(overrides).map(ov => (
                <div key={ov.element_key} className="rounded-lg bg-slate-50 px-3 py-2 flex items-start justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900 truncate">{ov.element_key}</div>
                    <div className="text-slate-600 truncate mt-0.5">{ov.content_value || '(empty / hidden)'}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void resetOverride(ov.element_key)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-300 hover:bg-white shrink-0 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reset
                  </button>
                </div>
              ))}
              {Object.keys(overrides).length === 0 && (
                <p className="text-xs text-slate-500">No text/media overrides saved yet.</p>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">
              Revision History (Last 30 Snapshots)
            </h3>
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {revisions.map(rev => (
                <div key={rev.id} className="rounded-lg bg-slate-50 px-3 py-2 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900">
                      {rev.entity_type} • {rev.entity_key}
                    </div>
                    <div className="text-slate-500">{rev.created_at}</div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await restoreRevisionById(rev.id);
                      setStatusMsg(res.message);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-900 text-white hover:bg-slate-800 shrink-0 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Restore
                  </button>
                </div>
              ))}
              {revisions.length === 0 && (
                <p className="text-xs text-slate-500">No revisions recorded yet.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default UniversalCmsAdminModule;
