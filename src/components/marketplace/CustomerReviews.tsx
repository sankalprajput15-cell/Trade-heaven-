import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Trash2, ArrowUp, ArrowDown, Eye, EyeOff, RotateCcw, Save, X, CheckCircle2 } from 'lucide-react';
import { optimizeImageUrl } from '../../services/productImageManagerService';
import { useSiteCms } from '../../context/SiteCmsContext';
import {
  CLIENT_REVIEWS_CMS_KEY,
  ClientReviewRecord,
  DEFAULT_CLIENT_REVIEWS,
  sanitizeCmsUrl,
} from '../../services/cmsService';

const GOOGLE_PROFILE_LINK = 'https://share.google/qxbpaPySH7JnLryA5';

const getAvatarColor = (name: string) => {
  const colors = [
    'bg-red-500',
    'bg-blue-600',
    'bg-emerald-600',
    'bg-amber-500',
    'bg-indigo-600',
    'bg-purple-600',
    'bg-rose-500',
    'bg-teal-600',
    'bg-orange-500',
    'bg-cyan-600',
  ];
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return colors[Math.abs(hash) % colors.length];
};

export const CustomerReviews: React.FC = () => {
  const { getJson, getText, saveOverride, resetOverride, canUseLiveEdit, isLiveEditMode } = useSiteCms();
  const [activeFilter, setActiveFilter] = useState<'ALL' | 'IN' | 'US'>('ALL');
  const [failedAvatarIds, setFailedAvatarIds] = useState<Record<string, boolean>>({});
  const [isManagerOpen, setIsManagerOpen] = useState(false);
  const [editingId, setEditingId] = useState<string>('');
  const [formName, setFormName] = useState('');
  const [formCompany, setFormCompany] = useState('');
  const [formCountry, setFormCountry] = useState('');
  const [formRegion, setFormRegion] = useState<'ALL' | 'IN' | 'US' | 'OTHER'>('OTHER');
  const [formDateLabel, setFormDateLabel] = useState('Oct 2026');
  const [formText, setFormText] = useState('');
  const [formUrl, setFormUrl] = useState(GOOGLE_PROFILE_LINK);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);

  const allReviews = useMemo(() => {
    const raw = getJson<ClientReviewRecord[]>(CLIENT_REVIEWS_CMS_KEY, DEFAULT_CLIENT_REVIEWS);
    return Array.isArray(raw) && raw.length > 0 ? raw : DEFAULT_CLIENT_REVIEWS;
  }, [getJson]);

  const sectionHeading = getText('home.reviews.heading', 'What our customers say');
  const sectionSubheading = getText('home.reviews.subheading', 'Verified Third-Party Reviews');

  const visibleReviews = useMemo(() => {
    return allReviews.filter(r => {
      if (!r || r.isHidden) return false;
      if (activeFilter === 'ALL') return true;
      return r.region === activeFilter;
    });
  }, [allReviews, activeFilter]);

  const persistReviews = async (nextList: ClientReviewRecord[], message: string) => {
    const res = await saveOverride({
      element_key: CLIENT_REVIEWS_CMS_KEY,
      page_key: 'home',
      element_type: 'json',
      content_value: JSON.stringify(nextList),
      href_value: '',
      media_alt: 'Homepage Client Reviews',
      is_hidden: 0,
    });
    setSaveFeedback(res.success ? message : 'Failed to save client reviews.');
    setTimeout(() => setSaveFeedback(null), 3500);
  };

  const resetForm = () => {
    setEditingId('');
    setFormName('');
    setFormCompany('');
    setFormCountry('');
    setFormRegion('OTHER');
    setFormDateLabel('Oct 2026');
    setFormText('');
    setFormUrl(GOOGLE_PROFILE_LINK);
  };

  const handleStartEdit = (rev: ClientReviewRecord) => {
    setEditingId(rev.id);
    setFormName(rev.name);
    setFormCompany(rev.company || '');
    setFormCountry(rev.country || '');
    setFormRegion(rev.region || 'OTHER');
    setFormDateLabel(rev.dateLabel || 'Oct 2026');
    setFormText(rev.text);
    setFormUrl(rev.reviewUrl || GOOGLE_PROFILE_LINK);
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim() || !formText.trim()) return;

    const record: ClientReviewRecord = {
      id: editingId || `rev-${Date.now()}`,
      name: formName.trim(),
      company: formCompany.trim() || 'Verified Trade Member',
      country: formCountry.trim() || 'Global',
      region: formRegion,
      text: formText.trim(),
      dateLabel: formDateLabel.trim() || 'Oct 2026',
      reviewUrl: sanitizeCmsUrl(formUrl) || GOOGLE_PROFILE_LINK,
    };

    const next = editingId
      ? allReviews.map(r => (r.id === editingId ? { ...r, ...record } : r))
      : [record, ...allReviews];

    await persistReviews(next, editingId ? 'Client review updated live.' : 'Added new client review.');
    resetForm();
  };

  const handleMove = async (idx: number, delta: -1 | 1) => {
    const targetIdx = idx + delta;
    if (targetIdx < 0 || targetIdx >= allReviews.length) return;
    const next = [...allReviews];
    [next[idx], next[targetIdx]] = [next[targetIdx], next[idx]];
    await persistReviews(next, 'Reordered client reviews.');
  };

  const handleToggleHidden = async (id: string) => {
    const next = allReviews.map(r => (r.id === id ? { ...r, isHidden: !r.isHidden } : r));
    await persistReviews(next, 'Updated review visibility.');
  };

  const handleDelete = async (id: string) => {
    const next = allReviews.filter(r => r.id !== id);
    await persistReviews(next, 'Deleted client review.');
  };

  return (
    <section id="customer-reviews-section" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      {/* Section Title */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-8">
        <div className="text-center sm:text-left">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">
            {sectionHeading}
          </h2>
        </div>

        {(canUseLiveEdit || isLiveEditMode) && (
          <button
            type="button"
            onClick={() => setIsManagerOpen(v => !v)}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F294D] hover:bg-slate-800 text-white text-xs font-bold shadow-xs cursor-pointer self-center sm:self-auto"
          >
            <Pencil className="w-3.5 h-3.5" />
            <span>{isManagerOpen ? 'Close Review Editor' : 'Manage Client Reviews'}</span>
          </button>
        )}
      </div>

      {/* Inline Admin CRUD Manager (Live CMS Sync) */}
      {(canUseLiveEdit || isLiveEditMode) && isManagerOpen && (
        <div className="mb-6 rounded-2xl border border-blue-200 bg-blue-50/60 p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-black text-[#0F294D]">
                Live Client Reviews Manager ({allReviews.length} Entries)
              </h3>
              <p className="text-xs text-slate-600">
                Changes save permanently to MySQL CMS and sync immediately for all guests and Incognito sessions.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  await resetOverride(CLIENT_REVIEWS_CMS_KEY);
                  setSaveFeedback('Restored default verified client reviews.');
                  setTimeout(() => setSaveFeedback(null), 3500);
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Defaults</span>
              </button>
              <button
                type="button"
                onClick={() => setIsManagerOpen(false)}
                className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-500 hover:text-slate-800 cursor-pointer"
                aria-label="Close review editor"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {saveFeedback && (
            <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-bold text-emerald-800 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{saveFeedback}</span>
            </div>
          )}

          <form onSubmit={handleSaveForm} className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
            <div className="text-xs font-bold text-slate-900">
              {editingId ? 'Edit Client Review' : 'Add Verified Client Review'}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              <input
                type="text"
                required
                value={formName}
                onChange={e => setFormName(e.target.value)}
                placeholder="Client Name *"
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
              />
              <input
                type="text"
                value={formCompany}
                onChange={e => setFormCompany(e.target.value)}
                placeholder="Company Name"
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
              />
              <input
                type="text"
                value={formCountry}
                onChange={e => setFormCountry(e.target.value)}
                placeholder="Country (e.g. India, USA)"
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
              />
              <select
                value={formRegion}
                onChange={e => setFormRegion(e.target.value as 'ALL' | 'IN' | 'US' | 'OTHER')}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs bg-white"
              >
                <option value="OTHER">Global / Other</option>
                <option value="IN">India Filter</option>
                <option value="US">US Filter</option>
              </select>
              <input
                type="text"
                value={formDateLabel}
                onChange={e => setFormDateLabel(e.target.value)}
                placeholder="Month / Year (e.g. Oct 2026)"
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
              />
            </div>
            <textarea
              required
              rows={2}
              value={formText}
              onChange={e => setFormText(e.target.value)}
              placeholder="Verified client quote *"
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <input
                type="url"
                value={formUrl}
                onChange={e => setFormUrl(e.target.value)}
                placeholder="Google Review Link (optional)"
                className="flex-1 min-w-[220px] rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
              />
              <div className="flex items-center gap-2">
                {editingId && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    Cancel Edit
                  </button>
                )}
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#EA580C] hover:bg-orange-600 text-white text-xs font-bold cursor-pointer"
                >
                  {editingId ? <Save className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                  <span>{editingId ? 'Save Changes' : 'Add Review'}</span>
                </button>
              </div>
            </div>
          </form>

          <div className="max-h-64 overflow-y-auto space-y-2 pr-1">
            {allReviews.map((rev, idx) => (
              <div
                key={rev.id}
                className={`rounded-xl border px-3 py-2 flex items-center justify-between gap-3 text-xs ${
                  rev.isHidden ? 'bg-slate-100 border-slate-200 opacity-70' : 'bg-white border-slate-200'
                }`}
              >
                <div className="min-w-0">
                  <div className="font-bold text-slate-900 truncate">
                    {rev.name} — {rev.company} ({rev.country}) • <span className="text-slate-500 font-normal">{rev.dateLabel}</span>
                  </div>
                  <div className="text-slate-600 truncate">{rev.text}</div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleMove(idx, -1)}
                    disabled={idx === 0}
                    className="p-1 rounded hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                    title="Move Up"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleMove(idx, 1)}
                    disabled={idx === allReviews.length - 1}
                    className="p-1 rounded hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                    title="Move Down"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStartEdit(rev)}
                    className="p-1 rounded text-blue-700 hover:bg-blue-50 cursor-pointer"
                    title="Edit"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleToggleHidden(rev.id)}
                    className="p-1 rounded text-slate-600 hover:bg-slate-100 cursor-pointer"
                    title={rev.isHidden ? 'Show' : 'Hide'}
                  >
                    {rev.isHidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(rev.id)}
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
      )}

      {/* Main Container Card */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
        {/* Top Google Filter Tabs */}
        <div className="flex items-center gap-x-2 sm:gap-x-6 px-4 sm:px-6 pt-5 border-b border-gray-200 text-xs sm:text-sm font-semibold overflow-x-auto scrollbar-none scroll-smooth">
          <button
            type="button"
            onClick={() => setActiveFilter('ALL')}
            className={`pb-3 border-b-2 flex items-center gap-1.5 focus:outline-none whitespace-nowrap transition-all duration-150 cursor-pointer ${
              activeFilter === 'ALL'
                ? 'border-gray-900 text-gray-900'
                : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
          >
            All Client Reviews ({allReviews.filter(r => !r.isHidden).length})
          </button>

          <button
            type="button"
            onClick={() => setActiveFilter('IN')}
            className={`pb-3 border-b-2 flex items-center gap-1.5 focus:outline-none transition-all duration-150 whitespace-nowrap cursor-pointer ${
              activeFilter === 'IN'
                ? 'border-gray-900 text-gray-900'
                : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
          >
            <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
            </svg>
            Google India
          </button>

          <button
            type="button"
            onClick={() => setActiveFilter('US')}
            className={`pb-3 border-b-2 flex items-center gap-1.5 focus:outline-none transition-all duration-150 whitespace-nowrap cursor-pointer ${
              activeFilter === 'US'
                ? 'border-gray-900 text-gray-900'
                : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
          >
            <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
            </svg>
            Google US
          </button>
        </div>

        {/* Verified Third-Party Profiles & Write Review CTA */}
        <div className="px-6 py-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-gray-50/50 border-b border-gray-200">
          <div>
            <span className="text-[13px] font-bold text-gray-800 tracking-wide block">{sectionSubheading}</span>
            <div className="flex flex-wrap items-center gap-3 mt-1 text-xs font-medium text-gray-600">
              <a href={GOOGLE_PROFILE_LINK} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline font-semibold">
                Google Profile ↗
              </a>
              <span className="text-gray-300">•</span>
              <a href="https://www.trustpilot.com/review/tradeheaven.net" target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline font-semibold">
                Trustpilot ↗
              </a>
              <span className="text-gray-300">•</span>
              <a href="https://www.linkedin.com/in/trade-heaven-957bb633a/" target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline font-semibold">
                LinkedIn ↗
              </a>
              <span className="text-gray-300">•</span>
              <a href="https://www.crunchbase.com/organization/trade-heaven" target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline font-semibold">
                Crunchbase ↗
              </a>
            </div>
          </div>

          <a
            href={GOOGLE_PROFILE_LINK}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-full shadow-sm transition-all duration-150 whitespace-nowrap"
          >
            Write a Review
          </a>
        </div>

        {/* Static-Dated Client Reviews Grid (Zero rolling synthetic timestamps, zero AggregateRating schema) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 p-4 sm:p-6 bg-gray-50/30 max-h-[800px] overflow-y-auto">
          {visibleReviews.map(review => {
            const initial = (review.name || 'T').trim().charAt(0).toUpperCase();
            const avatarBg = getAvatarColor(review.name || 'Trade Heaven');
            const cardHref = sanitizeCmsUrl(review.reviewUrl) || GOOGLE_PROFILE_LINK;

            return (
              <a
                key={review.id}
                href={cardHref}
                target="_blank"
                rel="noopener noreferrer"
                className="group block bg-white p-5 rounded-xl border border-gray-200 shadow-sm flex flex-col h-full text-left cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:border-gray-300"
              >
                <div className="flex-grow">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-blue-700 mb-2 truncate">
                    {review.company || 'Verified Trade Member'}
                  </div>

                  <p className="text-[13px] text-gray-700 leading-relaxed line-clamp-4 overflow-hidden">
                    {review.text}
                  </p>
                  <span className="text-[12px] text-blue-600 font-medium group-hover:underline mt-1.5 inline-block">
                    View on Google Profile
                  </span>
                </div>

                {/* Reviewer Info Footer */}
                <div className="mt-4 pt-4 border-t border-gray-100 flex items-center gap-3">
                  <div className={`relative w-9 h-9 rounded-full ${avatarBg} text-white flex items-center justify-center text-sm font-bold shrink-0 shadow-inner overflow-hidden`}>
                    <span>{initial}</span>
                    {review.avatarUrl && review.avatarUrl.trim() && !failedAvatarIds[review.id] ? (
                      <img
                        src={optimizeImageUrl(review.avatarUrl.trim(), { width: 160, quality: 75, isThumbnail: true })}
                        alt={review.name}
                        width={36}
                        height={36}
                        loading="lazy"
                        decoding="async"
                        onError={() => {
                          setFailedAvatarIds(prev => (prev[review.id] ? prev : { ...prev, [review.id]: true }));
                        }}
                        className="absolute inset-0 w-9 h-9 rounded-full object-cover"
                      />
                    ) : null}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[13px] font-bold text-gray-900 truncate block">
                        {review.name}
                      </span>
                      <svg className="w-3.5 h-3.5 text-blue-500 shrink-0 fill-current" viewBox="0 0 24 24">
                        <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z" />
                      </svg>
                    </div>
                    <span className="text-[11px] text-gray-500 block truncate mt-0.5">
                      {review.country ? `${review.country} · ` : ''}{review.dateLabel || 'Verified Member'}
                    </span>
                  </div>
                </div>
              </a>
            );
          })}
        </div>
      </div>
    </section>
  );
};
