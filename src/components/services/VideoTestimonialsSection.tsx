import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Globe,
  Pause,
  Play,
  Plus,
  Search,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useSiteCms } from '../../context/SiteCmsContext';
import {
  DEFAULT_SOCIAL_SAME_AS,
  VideoTestimonialRecord,
  parseVideoEmbedUrl,
} from '../../services/cmsService';
import { CmsText } from '../cms/LiveEditablePrimitives';

interface VideoTestimonialsSectionProps {
  compact?: boolean;
  includeOrganizationSchema?: boolean;
  onBrowseAllClick?: () => void;
}

export const VideoTestimonialsSection: React.FC<VideoTestimonialsSectionProps> = ({
  compact = false,
  includeOrganizationSchema = true,
  onBrowseAllClick,
}) => {
  const { testimonials, getJson, canUseLiveEdit, isLiveEditMode } = useSiteCms();
  const [sectorFilter, setSectorFilter] = useState<string>('ALL');
  const [countryFilter, setCountryFilter] = useState<string>('ALL');
  const [selectedId, setSelectedId] = useState<number>(0);
  const [showBrowseModal, setShowBrowseModal] = useState<boolean>(false);
  const [modalSearch, setModalSearch] = useState<string>('');
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const published = useMemo(() => {
    // Dedupe duplicate testimonial rows (same id or same video URL, incl.
    // youtube watch/youtu.be variants) so one video never appears twice in
    // the homepage player + playlist.
    const seen = new Set<string>();
    return testimonials.filter(t => {
      if (!(Number(t.is_published) === 1 || (canUseLiveEdit && isLiveEditMode))) return false;
      const raw = String(t.video_url || '').trim().toLowerCase();
      const yt = raw.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-z0-9_-]{6,})/);
      const key = yt ? `yt:${yt[1]}` : raw ? `url:${raw.replace(/\/+$/, '')}` : `id:${t.id}`;
      if (seen.has(key) || seen.has(`id:${t.id}`)) return false;
      seen.add(key); seen.add(`id:${t.id}`);
      return true;
    });
  }, [testimonials, canUseLiveEdit, isLiveEditMode]);

  const sectors = useMemo(() => {
    const s = new Set<string>();
    published.forEach(t => { if (t.sector) s.add(t.sector); });
    return ['ALL', ...Array.from(s)];
  }, [published]);

  const countries = useMemo(() => {
    const c = new Set<string>();
    published.forEach(t => { if (t.country) c.add(t.country); });
    return ['ALL', ...Array.from(c)];
  }, [published]);

  const filtered = useMemo(
    () =>
      published.filter(t => {
        if (sectorFilter !== 'ALL' && t.sector !== sectorFilter) return false;
        if (countryFilter !== 'ALL' && t.country !== countryFilter) return false;
        return true;
      }),
    [published, sectorFilter, countryFilter]
  );

  const activeIndex = useMemo(() => {
    if (!filtered.length) return -1;
    const idx = filtered.findIndex(t => t.id === selectedId);
    return idx >= 0 ? idx : 0;
  }, [filtered, selectedId]);

  const activeVideo: VideoTestimonialRecord | null =
    activeIndex >= 0 ? filtered[activeIndex] : null;

  const parsedEmbed = useMemo(
    () =>
      activeVideo
        ? parseVideoEmbedUrl(activeVideo.video_url, activeVideo.video_source_type)
        : { embedUrl: '', thumbnailUrl: '', isDirectVideo: false },
    [activeVideo]
  );

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.muted = isMuted;
    }
  }, [isMuted, activeVideo]);

  // Inject VideoObject + Organization JSON-LD cleanly into document.head without dangerouslySetInnerHTML
  useEffect(() => {
    if (!published.length) return;
    const scriptId = compact ? 'th-video-schema-compact' : 'th-video-schema-full';
    let scriptEl = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (!scriptEl) {
      scriptEl = document.createElement('script');
      scriptEl.id = scriptId;
      scriptEl.type = 'application/ld+json';
      document.head.appendChild(scriptEl);
    }
    const graph: Record<string, unknown>[] = published.slice(0, 10).map(v => {
      const p = parseVideoEmbedUrl(v.video_url, v.video_source_type);
      return {
        '@type': 'VideoObject',
        name: v.title,
        description: v.quote_text || `${v.client_name} (${v.company_name}) sharing B2B trade experience on Trade Heaven.`,
        thumbnailUrl: v.thumbnail_url || p.thumbnailUrl || 'https://tradeheaven.net/og-image.png',
        embedUrl: p.embedUrl || v.video_url,
        contentUrl: v.video_url,
        uploadDate: (v.created_at || '2026-01-15').slice(0, 10),
      };
    });
    if (includeOrganizationSchema) {
      const sameAs = getJson<string[]>('org.sameAs', DEFAULT_SOCIAL_SAME_AS).filter(Boolean);
      graph.push({
        '@type': 'Organization',
        name: 'Trade Heaven',
        url: 'https://tradeheaven.net',
        logo: 'https://tradeheaven.net/logo.png',
        sameAs,
      });
    }
    scriptEl.textContent = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph });
    return () => {
      const el = document.getElementById(scriptId);
      if (el) el.remove();
    };
  }, [published, compact, includeOrganizationSchema, getJson]);

  const handlePrev = () => {
    if (!filtered.length) return;
    const nextIdx = (activeIndex - 1 + filtered.length) % filtered.length;
    setSelectedId(filtered[nextIdx].id);
    setIsPlaying(false);
  };

  const handleNext = () => {
    if (!filtered.length) return;
    const nextIdx = (activeIndex + 1) % filtered.length;
    setSelectedId(filtered[nextIdx].id);
    setIsPlaying(false);
  };

  const togglePlayMp4 = () => {
    if (!videoRef.current) return;
    if (videoRef.current.paused) {
      void videoRef.current.play();
      setIsPlaying(true);
    } else {
      videoRef.current.pause();
      setIsPlaying(false);
    }
  };

  const modalItems = useMemo(() => {
    const q = modalSearch.trim().toLowerCase();
    if (!q) return published;
    return published.filter(v =>
      `${v.title} ${v.client_name} ${v.company_name} ${v.country} ${v.sector}`
        .toLowerCase()
        .includes(q)
    );
  }, [published, modalSearch]);

  if (!published.length) return null;

  return (
    <section
      className={`${compact ? 'py-12' : 'py-16'} bg-white`}
      aria-labelledby="video-stories-heading"
    >
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <span className="inline-block text-xs font-bold uppercase tracking-widest text-amber-700">
              Verified Client Voices
            </span>
            <CmsText
              cmsKey={compact ? 'home.videos.heading' : 'videos.heading'}
              pageKey={compact ? 'home' : 'success-stories'}
              defaultValue="Real Exporters & Buyers Scaling Globally"
              as="h2"
              className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight"
            />
            <CmsText
              cmsKey={compact ? 'home.videos.sub' : 'videos.sub'}
              pageKey={compact ? 'home' : 'success-stories'}
              defaultValue="Watch how suppliers, manufacturers, and procurement teams close container-level contracts through Trade Heaven."
              as="p"
              className="text-sm sm:text-base text-slate-600"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canUseLiveEdit && isLiveEditMode && (
              <button
                type="button"
                onClick={() =>
                  window.dispatchEvent(new CustomEvent('th_open_universal_cms_admin', { detail: { tab: 'VIDEOS' } }))
                }
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Manage Videos
              </button>
            )}
            <button
              type="button"
              onClick={() => (onBrowseAllClick ? onBrowseAllClick() : setShowBrowseModal(true))}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-semibold cursor-pointer"
            >
              Browse All Stories ({published.length})
            </button>
          </div>
        </div>

        {!compact && (
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={sectorFilter}
              onChange={e => setSectorFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
              aria-label="Filter by sector"
            >
              {sectors.map(s => (
                <option key={s} value={s}>{s === 'ALL' ? 'All Sectors' : s}</option>
              ))}
            </select>
            <select
              value={countryFilter}
              onChange={e => setCountryFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
              aria-label="Filter by country"
            >
              {countries.map(c => (
                <option key={c} value={c}>{c === 'ALL' ? 'All Countries' : c}</option>
              ))}
            </select>
          </div>
        )}

        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Split 16:9 Theater */}
          <div className="lg:col-span-8 rounded-2xl overflow-hidden border border-slate-200 bg-slate-950 text-white shadow-sm">
            {activeVideo && parsedEmbed.embedUrl ? (
              <div className="relative aspect-video bg-slate-950">
                {parsedEmbed.isDirectVideo ? (
                  <video
                    ref={videoRef}
                    src={parsedEmbed.embedUrl}
                    poster={activeVideo.thumbnail_url || undefined}
                    muted={isMuted}
                    controls
                    className="w-full h-full object-cover"
                    onPlay={() => setIsPlaying(true)}
                    onPause={() => setIsPlaying(false)}
                  />
                ) : (
                  <iframe
                    key={parsedEmbed.embedUrl}
                    src={parsedEmbed.embedUrl}
                    title={activeVideo.title}
                    className="w-full h-full border-0"
                    allow="accelerometer; autoplay; encrypted-media; picture-in-picture"
                    allowFullScreen
                    loading="lazy"
                  />
                )}
              </div>
            ) : (
              <div className="aspect-video flex items-center justify-center text-slate-400 text-sm">
                Select a video story to play
              </div>
            )}

            {activeVideo && (
              <div className="p-5 sm:p-6 bg-slate-900 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="space-y-2 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-amber-300">
                    <span>{activeVideo.sector || 'Global Trade'}</span>
                    {activeVideo.country && (
                      <span className="inline-flex items-center gap-1 text-slate-300">
                        <Globe className="w-3 h-3" />
                        {activeVideo.country}
                      </span>
                    )}
                    {activeVideo.duration_label && (
                      <span className="text-slate-400">{activeVideo.duration_label}</span>
                    )}
                  </div>
                  <h3 className="text-lg sm:text-xl font-bold leading-snug">{activeVideo.title}</h3>
                  {activeVideo.quote_text && (
                    <p className="text-sm text-slate-300 leading-relaxed">
                      "{activeVideo.quote_text}"
                    </p>
                  )}
                  <div className="text-xs text-slate-400 font-medium pt-1">
                    {activeVideo.client_name}
                    {activeVideo.company_name ? ` — ${activeVideo.company_name}` : ''}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {parsedEmbed.isDirectVideo && (
                    <>
                      <button
                        type="button"
                        onClick={togglePlayMp4}
                        className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 cursor-pointer"
                        aria-label={isPlaying ? 'Pause video' : 'Play video'}
                      >
                        {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsMuted(m => !m)}
                        className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 cursor-pointer"
                        aria-label={isMuted ? 'Unmute video' : 'Mute video'}
                      >
                        {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={handlePrev}
                    className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 cursor-pointer"
                    aria-label="Previous story"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleNext}
                    className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 cursor-pointer"
                    aria-label="Next story"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Playlist Queue */}
          <div className="lg:col-span-4 flex lg:flex-col gap-3 overflow-x-auto lg:overflow-x-visible lg:max-h-[500px] lg:overflow-y-auto pb-2 lg:pb-0">
            {filtered.map((item, idx) => {
              const isSelected = idx === activeIndex;
              const p = parseVideoEmbedUrl(item.video_url, item.video_source_type);
              const thumb = item.thumbnail_url || p.thumbnailUrl;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(item.id);
                    setIsPlaying(false);
                  }}
                  className={`w-72 lg:w-full shrink-0 text-left rounded-xl border p-3 flex gap-3 items-center transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-amber-500 bg-amber-50/70'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="relative w-24 h-16 rounded-lg overflow-hidden bg-slate-900 shrink-0">
                    {thumb ? (
                      <img src={thumb} alt={item.title} className="w-full h-full object-cover" loading="lazy" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-white">
                        <Play className="w-5 h-5" />
                      </div>
                    )}
                    <div className="absolute inset-0 bg-slate-950/30 flex items-center justify-center">
                      <Play className="w-4 h-4 text-white fill-white" />
                    </div>
                  </div>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="text-xs font-bold text-slate-900 line-clamp-2 leading-snug">
                      {item.title}
                    </div>
                    <div className="text-[11px] text-slate-600 truncate">{item.client_name}</div>
                    <div className="text-[10px] font-medium text-slate-500 truncate">
                      {item.country} {item.duration_label ? `• ${item.duration_label}` : ''}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {showBrowseModal && (
        <div className="fixed inset-0 z-[70] bg-slate-950/70 flex items-center justify-center p-4">
          <div className="w-full max-w-4xl max-h-[85vh] rounded-2xl bg-white overflow-hidden flex flex-col shadow-2xl">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between gap-4">
              <h3 className="text-base font-bold">All Client Video Stories ({modalItems.length})</h3>
              <button
                type="button"
                onClick={() => setShowBrowseModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 border-b border-slate-200">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={modalSearch}
                  onChange={e => setModalSearch(e.target.value)}
                  placeholder="Search by company, country, or sector..."
                  className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="p-5 overflow-y-auto grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {modalItems.map(v => {
                const p = parseVideoEmbedUrl(v.video_url, v.video_source_type);
                const thumb = v.thumbnail_url || p.thumbnailUrl;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(v.id);
                      setShowBrowseModal(false);
                    }}
                    className="text-left rounded-xl border border-slate-200 hover:border-amber-500 overflow-hidden bg-white transition-colors cursor-pointer"
                  >
                    <div className="aspect-video bg-slate-900 relative">
                      {thumb && (
                        <img src={thumb} alt={v.title} className="w-full h-full object-cover" loading="lazy" />
                      )}
                      <div className="absolute inset-0 bg-slate-950/25 flex items-center justify-center">
                        <Play className="w-8 h-8 text-white fill-white" />
                      </div>
                    </div>
                    <div className="p-3 space-y-1">
                      <div className="text-xs font-bold text-slate-900 line-clamp-2">{v.title}</div>
                      <div className="text-[11px] text-slate-600">{v.company_name}</div>
                      <div className="text-[10px] text-slate-500">{v.country} • {v.sector}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

export default VideoTestimonialsSection;
