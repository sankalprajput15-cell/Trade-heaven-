import React, { useState } from 'react';
import { Globe, Plus, RefreshCw, Trash2 } from 'lucide-react';
import {
  CustomSocialEntry,
  SOCIAL_PLATFORM_PRESETS,
  SocialLinksData,
  emptySocialLinks,
  normalizeSocialUrl,
} from '../../utils/socialLinks';

interface SocialLinksManagerProps {
  website?: string;
  onWebsiteChange?: (value: string) => void;
  value?: SocialLinksData;
  onChange: (next: SocialLinksData) => void;
  compact?: boolean;
  onRefreshAutoFetch?: () => Promise<void> | void;
  refreshing?: boolean;
  statusMessage?: string;
}

export const SocialLinksManager: React.FC<SocialLinksManagerProps> = ({
  website = '',
  onWebsiteChange,
  value,
  onChange,
  compact = false,
  onRefreshAutoFetch,
  refreshing = false,
  statusMessage = '',
}) => {
  const data = value || emptySocialLinks();
  const [showAllPresets, setShowAllPresets] = useState(!compact);
  const [newPostUrl, setNewPostUrl] = useState('');

  const visiblePresets = showAllPresets
    ? SOCIAL_PLATFORM_PRESETS
    : SOCIAL_PLATFORM_PRESETS.slice(0, 6);

  const updatePreset = (key: string, val: string) => {
    const nextLinks = { ...(data.links || {}) };
    if (val.trim()) nextLinks[key] = val;
    else delete nextLinks[key];
    onChange({ ...data, links: nextLinks });
  };

  const addCustomRow = () => {
    const nextCustom: CustomSocialEntry[] = [
      ...(data.custom || []),
      { label: '', url: '', source: 'manual' },
    ];
    onChange({ ...data, custom: nextCustom });
  };

  const updateCustomRow = (idx: number, patch: Partial<CustomSocialEntry>) => {
    const nextCustom = (data.custom || []).map((row, i) =>
      i === idx ? { ...row, ...patch } : row
    );
    onChange({ ...data, custom: nextCustom });
  };

  const removeCustomRow = (idx: number) => {
    const nextCustom = (data.custom || []).filter((_, i) => i !== idx);
    onChange({ ...data, custom: nextCustom });
  };

  const addFeaturedPost = () => {
    const cleaned = normalizeSocialUrl(newPostUrl, false);
    if (!cleaned || !/^https?:\/\//i.test(cleaned)) return;
    const nextPosts = [...(data.featured_posts || [])];
    if (!nextPosts.includes(cleaned)) nextPosts.push(cleaned);
    onChange({ ...data, featured_posts: nextPosts });
    setNewPostUrl('');
  };

  const removeFeaturedPost = (idx: number) => {
    onChange({
      ...data,
      featured_posts: (data.featured_posts || []).filter((_, i) => i !== idx),
    });
  };

  return (
    <div className="space-y-4">
      {onWebsiteChange && (
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Official Company Website <span className="font-normal text-slate-400">(optional)</span>
          </label>
          <div className="relative">
            <Globe className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={website}
              onChange={(e) => onWebsiteChange(e.target.value)}
              placeholder="https://www.yourcompany.com"
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            Optional — our system can auto-discover public social links from your website or corporate email domain.
          </p>
        </div>
      )}

      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-700">
          Social Media Profiles <span className="font-normal text-slate-400">(all optional)</span>
        </span>
        {onRefreshAutoFetch && (
          <button
            type="button"
            disabled={refreshing}
            onClick={() => void onRefreshAutoFetch()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>{refreshing ? 'Refreshing...' : 'Refresh My Social Links'}</span>
          </button>
        )}
      </div>

      {statusMessage && (
        <div className="px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
          {statusMessage}
        </div>
      )}

      <div className={`grid gap-2.5 ${compact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}>
        {visiblePresets.map((preset) => (
          <div key={preset.key}>
            <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
              {preset.label}
            </label>
            <input
              type="text"
              value={data.links?.[preset.key] || ''}
              onChange={(e) => updatePreset(preset.key, e.target.value)}
              placeholder={preset.placeholder}
              className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        ))}
      </div>

      {compact && !showAllPresets && (
        <button
          type="button"
          onClick={() => setShowAllPresets(true)}
          className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
        >
          Show all 14 social platforms (TikTok, Threads, WeChat, Telegram, etc.)
        </button>
      )}

      <div className="space-y-2 pt-2 border-t border-slate-200">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-700">Other Platforms / Custom Links</span>
          <button
            type="button"
            onClick={addCustomRow}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Another Social Media / Platform</span>
          </button>
        </div>

        {(data.custom || []).map((row, idx) => (
          <div key={`custom-soc-${idx}`} className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
            <input
              type="text"
              value={row.label}
              onChange={(e) => updateCustomRow(idx, { label: e.target.value })}
              placeholder="Platform name (e.g. Crunchbase, Trustpilot, Behance)"
              className="sm:w-48 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs text-slate-900"
            />
            <input
              type="text"
              value={row.url}
              onChange={(e) => updateCustomRow(idx, { url: e.target.value })}
              placeholder="https://..."
              className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs text-slate-900"
            />
            <button
              type="button"
              onClick={() => removeCustomRow(idx)}
              aria-label="Remove custom link"
              className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-red-600 hover:border-red-200 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>

      {!compact && (
        <div className="space-y-2 pt-2 border-t border-slate-200">
          <span className="block text-xs font-semibold text-slate-700">
            Featured Public Posts (Facebook / Instagram / Threads URLs)
          </span>
          <div className="flex gap-2">
            <input
              type="text"
              value={newPostUrl}
              onChange={(e) => setNewPostUrl(e.target.value)}
              placeholder="https://www.instagram.com/p/..."
              className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs text-slate-900"
            />
            <button
              type="button"
              onClick={addFeaturedPost}
              className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
            >
              Add Post
            </button>
          </div>
          {(data.featured_posts || []).length > 0 && (
            <ul className="space-y-1">
              {(data.featured_posts || []).map((url, idx) => (
                <li
                  key={`fp-${idx}`}
                  className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs"
                >
                  <span className="truncate font-mono text-slate-700">{url}</span>
                  <button
                    type="button"
                    onClick={() => removeFeaturedPost(idx)}
                    className="text-slate-400 hover:text-red-600 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
};
