/**
 * Trade Heaven - Universal Site-Wide CMS & Video Testimonials Client Service
 * Strict URL validation, clean B2B defaults, MySQL PHP API with localStorage fallback.
 */

export type CmsElementType =
  | 'text'
  | 'rich_text'
  | 'link'
  | 'image'
  | 'video'
  | 'button'
  | 'metric'
  | 'json';

export type CmsBlockType =
  | 'heading_text'
  | 'hero_banner'
  | 'cta_banner'
  | 'image_card'
  | 'video_card'
  | 'metrics_row'
  | 'faq_item'
  | 'feature_grid'
  | 'pdf_brochure'
  | 'testimonial_embed'
  | 'custom_notice';

export interface CmsOverrideRecord {
  element_key: string;
  page_key: string;
  element_type: CmsElementType;
  content_value: string;
  href_value: string;
  media_alt: string;
  is_hidden: number;
  updated_at?: string;
}

export interface CmsBlockRecord {
  id: number;
  page_key: string;
  zone_key: string;
  block_type: CmsBlockType;
  payload_json: string;
  sort_order: number;
  is_hidden: number;
  created_at?: string;
  updated_at?: string;
}

export interface CmsCustomPageRecord {
  id: number;
  slug: string;
  title: string;
  meta_title: string;
  meta_description: string;
  is_published: number;
  show_in_nav: number;
  nav_label: string;
  created_at?: string;
  updated_at?: string;
}

export interface CmsRevisionRecord {
  id: number;
  entity_type: 'override' | 'block' | 'page';
  entity_key: string;
  previous_payload_json: string;
  changed_by: string;
  created_at: string;
}

export interface VideoTestimonialRecord {
  id: number;
  title: string;
  client_name: string;
  company_name: string;
  country: string;
  sector: string;
  quote_text: string;
  video_source_type: 'youtube' | 'vimeo' | 'mp4';
  video_url: string;
  thumbnail_url: string;
  duration_label: string;
  featured: number;
  sort_order: number;
  is_published: number;
  created_at?: string;
  updated_at?: string;
}

export interface SiteCmsBundle {
  overrides: Record<string, CmsOverrideRecord>;
  blocks: CmsBlockRecord[];
  pages: CmsCustomPageRecord[];
  source: 'server' | 'fallback';
  fetchedAt: string;
}

export interface PremiumPlanTier {
  id: string;
  name: string;
  badge?: string;
  usdPrice: number;
  inrPrice: number;
  billingCycle: string;
  tagline: string;
  highlight?: boolean;
  features: Record<string, string | boolean>;
  ctaLabel: string;
}

export interface PremiumMetricItem {
  id: string;
  value: string;
  label: string;
  sublabel?: string;
}

export interface PremiumPrincipleItem {
  id: string;
  title: string;
  description: string;
}

export interface PremiumValueCard {
  id: string;
  title: string;
  description: string;
  ctaLabel: string;
  ctaHref: string;
}

export interface PremiumFaqItem {
  id: string;
  question: string;
  answer: string;
}

export interface PremiumBrochureItem {
  id: string;
  title: string;
  description: string;
  fileUrl: string;
  sizeLabel: string;
}

export interface ClientReviewRecord {
  id: string;
  name: string;
  company: string;
  country: string;
  region: 'ALL' | 'IN' | 'US' | 'OTHER';
  text: string;
  dateLabel: string;
  reviewUrl?: string;
  avatarUrl?: string;
  isHidden?: boolean;
}

export const CMS_LOCAL_BUNDLE_KEY = 'th_universal_cms_bundle_v1';
export const CMS_LOCAL_TESTIMONIALS_KEY = 'th_video_testimonials_v1';
export const CMS_LOCAL_REVISIONS_KEY = 'th_universal_cms_revisions_v1';

export function sanitizeCmsUrl(raw: string | undefined | null): string {
  const val = String(raw || '').trim();
  if (!val) return '';
  if (/^\s*(javascript|data|vbscript|file):/i.test(val)) return '';
  if (val.startsWith('//')) return '';
  if (val.startsWith('/')) return val;
  if (/^(https?:|mailto:|tel:)/i.test(val)) return val;
  return '';
}

export function parseVideoEmbedUrl(
  rawUrl: string,
  sourceType: 'youtube' | 'vimeo' | 'mp4' = 'youtube'
): { embedUrl: string; thumbnailUrl: string; isDirectVideo: boolean } {
  const safe = sanitizeCmsUrl(rawUrl);
  if (!safe) return { embedUrl: '', thumbnailUrl: '', isDirectVideo: false };

  if (sourceType === 'mp4' || /\.(mp4|webm)(\?|$)/i.test(safe)) {
    return { embedUrl: safe, thumbnailUrl: '', isDirectVideo: true };
  }

  const ytMatch = safe.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/
  );
  if (ytMatch && ytMatch[1]) {
    const id = ytMatch[1];
    return {
      embedUrl: `https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1`,
      thumbnailUrl: `https://img.youtube.com/vi/${id}/hqdefault.jpg`,
      isDirectVideo: false,
    };
  }

  const vimeoMatch = safe.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vimeoMatch && vimeoMatch[1]) {
    return {
      embedUrl: `https://player.vimeo.com/video/${vimeoMatch[1]}?dnt=1`,
      thumbnailUrl: '',
      isDirectVideo: false,
    };
  }

  return { embedUrl: safe, thumbnailUrl: '', isDirectVideo: false };
}

export const DEFAULT_PREMIUM_METRICS: PremiumMetricItem[] = [
  { id: 'buyers', value: '185,000+', label: 'Active Global Buyers', sublabel: 'Across 140+ countries' },
  { id: 'rfqs', value: '42,000+', label: 'Monthly Bulk RFQs', sublabel: 'Verified trade inquiries' },
  { id: 'response', value: '< 4 hrs', label: 'Trade Desk Response', sublabel: 'Dedicated export support' },
  { id: 'corridors', value: '140+', label: 'Import Corridors', sublabel: 'Direct B2B market access' },
];

export const DEFAULT_PREMIUM_FEATURES_ORDER: { key: string; label: string }[] = [
  { key: 'verified_badge', label: 'Verified Supplier Trust Seal' },
  { key: 'seo_storefront', label: 'Dedicated SEO Storefront (/company/slug)' },
  { key: 'catalog_slots', label: 'Indexed Product Listings' },
  { key: 'buy_lead_quotes', label: 'Direct Buy Lead Quotes / Month' },
  { key: 'trade_desk_routing', label: 'Priority Trade Desk Lead Routing' },
  { key: 'pdf_brochures', label: 'Catalogue & Procedures PDF Vault' },
  { key: 'account_manager', label: 'Dedicated Export Account Manager' },
  { key: 'homepage_spotlight', label: 'Homepage & Category Spotlight' },
];

export const DEFAULT_PREMIUM_PLANS: PremiumPlanTier[] = [
  {
    id: 'starter-verified',
    name: 'Verified Starter',
    usdPrice: 299,
    inrPrice: 24999,
    billingCycle: '/ year',
    tagline: 'Establish a credible export presence and receive direct buyer inquiries.',
    features: {
      verified_badge: true,
      seo_storefront: true,
      catalog_slots: '25 Products',
      buy_lead_quotes: '30 / mo',
      trade_desk_routing: 'Standard Desk',
      pdf_brochures: '2 PDFs',
      account_manager: false,
      homepage_spotlight: false,
    },
    ctaLabel: 'Apply for Starter',
  },
  {
    id: 'gold-exporter',
    name: 'Gold Exporter',
    badge: 'Most Popular',
    usdPrice: 799,
    inrPrice: 66999,
    billingCycle: '/ year',
    tagline: 'Built for growing manufacturers and wholesale distributors scaling overseas.',
    highlight: true,
    features: {
      verified_badge: true,
      seo_storefront: true,
      catalog_slots: '150 Products',
      buy_lead_quotes: '120 / mo',
      trade_desk_routing: 'Priority Desk',
      pdf_brochures: '10 PDFs',
      account_manager: true,
      homepage_spotlight: 'Category Top',
    },
    ctaLabel: 'Apply for Gold',
  },
  {
    id: 'platinum-global',
    name: 'Platinum Global',
    usdPrice: 1499,
    inrPrice: 124999,
    billingCycle: '/ year',
    tagline: 'High-volume exporters requiring curated trade leads and maximum visibility.',
    features: {
      verified_badge: true,
      seo_storefront: true,
      catalog_slots: '500 Products',
      buy_lead_quotes: 'Unlimited',
      trade_desk_routing: 'Same-Day Desk',
      pdf_brochures: '25 PDFs',
      account_manager: true,
      homepage_spotlight: 'Homepage + Hub',
    },
    ctaLabel: 'Apply for Platinum',
  },
  {
    id: 'corporate-enterprise',
    name: 'Corporate Desk',
    usdPrice: 2899,
    inrPrice: 239999,
    billingCycle: '/ year',
    tagline: 'Multi-entity commodity houses, refineries, and international trading groups.',
    features: {
      verified_badge: true,
      seo_storefront: true,
      catalog_slots: 'Unlimited',
      buy_lead_quotes: 'Unlimited',
      trade_desk_routing: 'Dedicated Team',
      pdf_brochures: 'Unlimited',
      account_manager: true,
      homepage_spotlight: 'Global Banner',
    },
    ctaLabel: 'Request Corporate Desk',
  },
];

export const DEFAULT_PREMIUM_PRINCIPLES: PremiumPrincipleItem[] = [
  {
    id: 'p1',
    title: 'Direct Buyer Verification',
    description: 'Every inquiry routed through our Trade Desk is screened for commercial intent, quantity scope, and destination port clarity.',
  },
  {
    id: 'p2',
    title: 'Zero Commission Leakage',
    description: 'Negotiate directly with verified buyers under your preferred Incoterms (FOB, CIF, CFR, DDP) with full documentary transparency.',
  },
  {
    id: 'p3',
    title: 'Dedicated SEO Footprint',
    description: 'Each verified company receives an indexable storefront page engineered to capture international B2B procurement searches.',
  },
  {
    id: 'p4',
    title: 'Global Documentary Standards',
    description: 'Present catalogues, compliance procedures, SGS/inspection summaries, and export certificates in one buyer-ready vault.',
  },
];

export const DEFAULT_PREMIUM_VALUE_CARDS: PremiumValueCard[] = [
  {
    id: 'v1',
    title: 'Export Readiness & Storefront Setup',
    description: 'Our onboarding specialists structure your company profile, product specifications, HS codes, and pricing sheets for international buyers.',
    ctaLabel: 'Explore Suppliers',
    ctaHref: '/suppliers',
  },
  {
    id: 'v2',
    title: 'Curated Buy Leads & RFQ Matching',
    description: 'Receive relevant commercial RFQs filtered by product line, destination corridor, and order size so your sales team closes faster.',
    ctaLabel: 'Browse Open RFQs',
    ctaHref: '/buy-leads',
  },
  {
    id: 'v3',
    title: 'Trade Assurance & Compliance Trust',
    description: 'Back your offers with transparent verification badges and structured documentary procedures that give overseas importers confidence.',
    ctaLabel: 'View Standards',
    ctaHref: '/trade-assurance',
  },
];

export const DEFAULT_PREMIUM_FAQS: PremiumFaqItem[] = [
  {
    id: 'f1',
    question: 'How quickly does my Verified Supplier storefront go live?',
    answer: 'Once onboarding details and product sheets are submitted, your dedicated /company/slug storefront and trust badge are typically reviewed and published within 24 to 48 business hours.',
  },
  {
    id: 'f2',
    question: 'Do you charge commission on closed export orders?',
    answer: 'No. Trade Heaven membership tiers operate on a transparent annual subscription. Suppliers negotiate pricing, payment instruments (LC/TT), and delivery terms directly with buyers.',
  },
  {
    id: 'f3',
    question: 'Can I upload PDF product catalogues and export procedures?',
    answer: 'Yes. Verified members can attach product catalogues, SOP/procedure documents, and compliance certificates directly to their storefront vault for buyer download.',
  },
  {
    id: 'f4',
    question: 'How are buyer inquiries routed if my contact email changes?',
    answer: 'Every inquiry submitted through your storefront is stored in the Trade Heaven Direct Trade Desk and copied to Admin fallback routing so zero commercial leads are lost.',
  },
  {
    id: 'f5',
    question: 'Are prices available in both USD and INR?',
    answer: 'Yes. Toggle USD or INR on the comparison table above to view transparent annual billing across all four supplier membership tiers.',
  },
  {
    id: 'f6',
    question: 'Can I upgrade my plan later as my catalog grows?',
    answer: 'You can upgrade from Starter to Gold, Platinum, or Corporate Desk at any time with prorated billing applied toward your remaining annual term.',
  },
];

export const DEFAULT_PREMIUM_BROCHURES: PremiumBrochureItem[] = [
  {
    id: 'b1',
    title: 'Trade Heaven Membership Prospectus',
    description: 'Tier comparison, onboarding checklist, and global buyer reach breakdown.',
    fileUrl: '/trade-assurance',
    sizeLabel: 'Overview Guide',
  },
  {
    id: 'b2',
    title: 'Supplier Verification Standards',
    description: 'Documentary requirements, compliance checks, and trust badge criteria.',
    fileUrl: '/verification-standards',
    sizeLabel: 'Standards Doc',
  },
  {
    id: 'b3',
    title: 'Global Trade Corridors Briefing',
    description: 'Active import demand across North America, Europe, Gulf, Asia, and Africa.',
    fileUrl: '/corridors',
    sizeLabel: 'Market Guide',
  },
];

export const DEFAULT_SOCIAL_SAME_AS: string[] = [
  'https://tradeheaven.net',
];

export const CLIENT_REVIEWS_CMS_KEY = 'home.clientReviews';

export const DEFAULT_CLIENT_REVIEWS: ClientReviewRecord[] = [
  {
    id: 'rev-preeti-01',
    name: 'M. Preeti Rapheal',
    company: 'Global Export Member',
    country: 'India',
    region: 'IN',
    text: 'M. Preeti is the Relationship Manager for our account. We had a detailed onboarding session covering our full export catalog and buyer lead routing.',
    dateLabel: 'Oct 2026',
    reviewUrl: 'https://share.google/qxbpaPySH7JnLryA5',
    avatarUrl: 'https://images.unsplash.com/photo-1578575437130-527eed3abbec?auto=format&fit=crop&w=160&q=75',
  },
  {
    id: 'rev-aravind-02',
    name: 'Aravind AK',
    company: 'Verified Supplier Partner',
    country: 'India',
    region: 'IN',
    text: 'We upgraded our company profile to the Premium Partner Plan on Trade Heaven. The RFQ matching system delivers genuine wholesale buyer leads consistently.',
    dateLabel: 'Oct 2026',
    reviewUrl: 'https://share.google/qxbpaPySH7JnLryA5',
    avatarUrl: '/assets/uploads/trade-heaven-bulk-espo-blend-crude-oil-tanker-car-72b2926c6210.webp',
  },
  {
    id: 'rev-rifqi-03',
    name: 'Rifqi Ihza Mahendra',
    company: 'Cross-Border Commodity Buyer',
    country: 'Indonesia',
    region: 'OTHER',
    text: 'Very reliable platform for direct cross-border trade. Verified exporter credentials and structured trade workflows make international bulk deals straightforward.',
    dateLabel: 'Sep 2026',
    reviewUrl: 'https://share.google/qxbpaPySH7JnLryA5',
    avatarUrl: 'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=160&q=75',
  },
  {
    id: 'rev-william-04',
    name: 'William FamazeHK',
    company: 'European Agro Importer',
    country: 'Hong Kong',
    region: 'OTHER',
    text: 'Excellent B2B platform with prompt professional support. Connected with verified European agricultural buyers within our first two weeks on Trade Heaven.',
    dateLabel: 'Sep 2026',
    reviewUrl: 'https://share.google/qxbpaPySH7JnLryA5',
    avatarUrl: 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=160&q=75',
  },
  {
    id: 'rev-kamaljeet-05',
    name: 'Kamaljeet Singh',
    company: 'Logistics & Export Client',
    country: 'India',
    region: 'IN',
    text: 'Dedicated logistics and account guidance from the Trade Heaven team helps resolve export documentation questions promptly.',
    dateLabel: 'Aug 2026',
    reviewUrl: 'https://share.google/qxbpaPySH7JnLryA5',
    avatarUrl: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=160&q=75',
  },
  {
    id: 'rev-sarah-06',
    name: 'Sarah Jenkins',
    company: 'North American Wholesale Imports',
    country: 'United States',
    region: 'US',
    text: 'Strong sourcing network. We procured two 40ft containers of textiles directly from certified Indian manufacturers at factory-direct pricing.',
    dateLabel: 'Aug 2026',
    reviewUrl: 'https://share.google/qxbpaPySH7JnLryA5',
    avatarUrl: 'https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?auto=format&fit=crop&w=160&q=75',
  },
  {
    id: 'rev-david-07',
    name: 'David Chen',
    company: 'Pacific Supply Chain Group',
    country: 'United States',
    region: 'US',
    text: 'Trade Heaven simplified our international supply chain. The verified seller directory and fast RFQ turnaround save our procurement team days of vetting.',
    dateLabel: 'Jul 2026',
    reviewUrl: 'https://share.google/qxbpaPySH7JnLryA5',
    avatarUrl: 'https://images.unsplash.com/photo-1616401784845-180882ba9ba8?auto=format&fit=crop&w=160&q=75',
  },
  {
    id: 'rev-tariq-08',
    name: 'Tariq Al-Mansoor',
    company: 'Gulf Commodity Imports LLC',
    country: 'UAE',
    region: 'OTHER',
    text: 'As a GCC importer, authenticity is essential. Verification-Backed Trade Assurance gives us clarity on product grades, lab certificates, and dispatch timelines.',
    dateLabel: 'Jul 2026',
    reviewUrl: 'https://share.google/qxbpaPySH7JnLryA5',
    avatarUrl: 'https://images.unsplash.com/photo-1578575437130-527eed3abbec?auto=format&fit=crop&w=160&q=75',
  },
  {
    id: 'rev-priya-09',
    name: 'Priya Sharma',
    company: 'Indo-Export Manufacturing',
    country: 'India',
    region: 'IN',
    text: 'Within 48 hours of posting our sourcing requirements on Trade Heaven, we received direct quotes from three audited manufacturers.',
    dateLabel: 'Jun 2026',
    reviewUrl: 'https://share.google/qxbpaPySH7JnLryA5',
    avatarUrl: 'https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?auto=format&fit=crop&w=160&q=75',
  },
  {
    id: 'rev-thomas-10',
    name: 'Thomas Wilson',
    company: 'Midwest Industrial Procurement',
    country: 'United States',
    region: 'US',
    text: 'Robust B2B marketplace. We sourced industrial machinery components through Trade Heaven with clear inspection and freight milestones.',
    dateLabel: 'Jun 2026',
    reviewUrl: 'https://share.google/qxbpaPySH7JnLryA5',
    avatarUrl: 'https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?auto=format&fit=crop&w=160&q=75',
  },
];

export const DEFAULT_VIDEO_TESTIMONIALS: VideoTestimonialRecord[] = [
  {
    id: 1,
    title: 'Scaling Basmati & Spice Exports to 14 Countries',
    client_name: 'Rajesh Mehta',
    company_name: 'Mehta Agro Exports Pvt. Ltd.',
    country: 'India',
    sector: 'Agriculture & Food',
    quote_text: 'Within 90 days of launching our verified storefront, we received container-level RFQs from distributors in Dubai, Rotterdam, and Houston.',
    video_source_type: 'youtube',
    video_url: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
    thumbnail_url: 'https://img.youtube.com/vi/aqz-KE-bpKQ/hqdefault.jpg',
    duration_label: '02:45',
    featured: 1,
    sort_order: 0,
    is_published: 1,
  },
  {
    id: 2,
    title: 'Closing Bulk Industrial Valve Contracts in Europe',
    client_name: 'Stefan Lindholm',
    company_name: 'NordFlow Engineering AB',
    country: 'Sweden',
    sector: 'Industrial Machinery',
    quote_text: 'Having our ISO procedures and technical catalogues directly on our company page cut buyer due-diligence turnaround in half.',
    video_source_type: 'youtube',
    video_url: 'https://www.youtube.com/watch?v=YE7VzlLtp-4',
    thumbnail_url: 'https://img.youtube.com/vi/YE7VzlLtp-4/hqdefault.jpg',
    duration_label: '03:18',
    featured: 0,
    sort_order: 1,
    is_published: 1,
  },
  {
    id: 3,
    title: 'Sourcing Verified Home Textiles for US Retail',
    client_name: 'Elena Carter',
    company_name: 'HarborLine Sourcing LLC',
    country: 'United States',
    sector: 'Textiles & Apparel',
    quote_text: 'The Direct Trade Desk kept our RFQ conversations organized with mill compliance records attached before we booked container space.',
    video_source_type: 'youtube',
    video_url: 'https://www.youtube.com/watch?v=eRsGyueVLvQ',
    thumbnail_url: 'https://img.youtube.com/vi/eRsGyueVLvQ/hqdefault.jpg',
    duration_label: '02:12',
    featured: 0,
    sort_order: 2,
    is_published: 1,
  },
  {
    id: 4,
    title: 'Expanding Bulk Chemical Distribution Across GCC',
    client_name: 'Tariq Al-Mansoor',
    company_name: 'Crescent PetroChem Trading',
    country: 'UAE',
    sector: 'Energy & Chemicals',
    quote_text: 'Gold Exporter visibility put our verified specifications directly in front of serious regional procurement managers.',
    video_source_type: 'youtube',
    video_url: 'https://www.youtube.com/watch?v=R6MlUcmOul8',
    thumbnail_url: 'https://img.youtube.com/vi/R6MlUcmOul8/hqdefault.jpg',
    duration_label: '03:04',
    featured: 0,
    sort_order: 3,
    is_published: 1,
  },
];

function getAdminAuthToken(): string {
  try {
    const rawStrict = localStorage.getItem('th_verified_otp_session_v5_strict_admin');
    if (rawStrict) {
      const parsed = JSON.parse(rawStrict);
      if (parsed && typeof parsed.token === 'string' && parsed.token.trim().length >= 8) {
        return parsed.token.trim();
      }
    }
    return (
      localStorage.getItem('th_auth_token') ||
      localStorage.getItem('token') ||
      sessionStorage.getItem('th_auth_token') ||
      ''
    );
  } catch {
    return '';
  }
}

async function fetchJsonSafe(
  url: string,
  options: RequestInit = {}
): Promise<{ ok: boolean; status: number; data: any }> {
  try {
    const res = await fetch(url, {
      cache: 'no-store',
      ...options,
    });
    const ct = res.headers.get('content-type') || '';
    if (!ct.toLowerCase().includes('application/json')) {
      return { ok: false, status: res.status, data: null };
    }
    const data = await res.json();
    return { ok: res.ok && data?.success !== false, status: res.status, data };
  } catch {
    return { ok: false, status: 0, data: null };
  }
}

function readLocalBundle(): SiteCmsBundle {
  try {
    const raw = localStorage.getItem(CMS_LOCAL_BUNDLE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        overrides: parsed && typeof parsed.overrides === 'object' && parsed.overrides ? parsed.overrides : {},
        blocks: Array.isArray(parsed?.blocks) ? parsed.blocks : [],
        pages: Array.isArray(parsed?.pages) ? parsed.pages : [],
        source: 'fallback',
        fetchedAt: parsed?.fetchedAt || new Date().toISOString(),
      };
    }
  } catch {
    // ignore
  }
  return {
    overrides: {},
    blocks: [],
    pages: [],
    source: 'fallback',
    fetchedAt: new Date().toISOString(),
  };
}

function writeLocalBundle(bundle: SiteCmsBundle): void {
  try {
    localStorage.setItem(CMS_LOCAL_BUNDLE_KEY, JSON.stringify(bundle));
  } catch {
    // ignore quota errors
  }
}

function pushLocalRevision(entityType: 'override' | 'block' | 'page', entityKey: string, prev: unknown): void {
  try {
    const raw = localStorage.getItem(CMS_LOCAL_REVISIONS_KEY);
    const list: CmsRevisionRecord[] = raw ? JSON.parse(raw) : [];
    const nextId = list.reduce((m, r) => Math.max(m, Number(r.id) || 0), 0) + 1;
    list.unshift({
      id: nextId,
      entity_type: entityType,
      entity_key: entityKey,
      previous_payload_json: JSON.stringify(prev || {}),
      changed_by: 'local-admin',
      created_at: new Date().toISOString(),
    });
    localStorage.setItem(CMS_LOCAL_REVISIONS_KEY, JSON.stringify(list.slice(0, 30)));
  } catch {
    // ignore
  }
}

export async function fetchSiteCmsBundle(isGuest = true): Promise<SiteCmsBundle> {
  const res = await fetchJsonSafe(`/cms-engine.php?action=get_site_cms_bundle&_t=${Date.now()}`, {
    method: 'GET',
    credentials: isGuest ? 'omit' : 'same-origin',
  });
  if (res.ok && res.data) {
    const bundle: SiteCmsBundle = {
      overrides: res.data.overrides && typeof res.data.overrides === 'object' ? res.data.overrides : {},
      blocks: Array.isArray(res.data.blocks) ? res.data.blocks : [],
      pages: Array.isArray(res.data.pages) ? res.data.pages : [],
      source: 'server',
      fetchedAt: res.data.fetched_at || new Date().toISOString(),
    };
    writeLocalBundle(bundle);
    return bundle;
  }
  return readLocalBundle();
}

function adminHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const token = getAdminAuthToken();
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...extra,
  };
}

export async function saveCmsOverride(
  payload: Omit<CmsOverrideRecord, 'updated_at'>
): Promise<{ success: boolean; override: CmsOverrideRecord; source: 'server' | 'fallback'; message?: string }> {
  const clean: CmsOverrideRecord = {
    ...payload,
    href_value: sanitizeCmsUrl(payload.href_value),
    is_hidden: payload.is_hidden ? 1 : 0,
    updated_at: new Date().toISOString(),
  };
  const res = await fetchJsonSafe('/cms-engine.php?action=save_override', {
    method: 'POST',
    headers: adminHeaders(),
    body: JSON.stringify(clean),
  });
  if (res.ok && res.data?.override) {
    const b = readLocalBundle();
    b.overrides[clean.element_key] = res.data.override;
    writeLocalBundle(b);
    return { success: true, override: res.data.override, source: 'server' };
  }
  const local = readLocalBundle();
  if (local.overrides[clean.element_key]) {
    pushLocalRevision('override', clean.element_key, local.overrides[clean.element_key]);
  }
  local.overrides[clean.element_key] = clean;
  writeLocalBundle(local);
  return { success: true, override: clean, source: 'fallback', message: 'Saved locally (PHP CMS offline)' };
}

export async function toggleCmsElementVisibility(
  elementKey: string,
  pageKey: string,
  isHidden: boolean
): Promise<{ success: boolean; source: 'server' | 'fallback' }> {
  const res = await fetchJsonSafe('/cms-engine.php?action=toggle_element_visibility', {
    method: 'POST',
    headers: adminHeaders(),
    body: JSON.stringify({ element_key: elementKey, page_key: pageKey, is_hidden: isHidden ? 1 : 0 }),
  });
  const local = readLocalBundle();
  const prev = local.overrides[elementKey] || {
    element_key: elementKey,
    page_key: pageKey,
    element_type: 'text' as CmsElementType,
    content_value: '',
    href_value: '',
    media_alt: '',
    is_hidden: 0,
  };
  pushLocalRevision('override', elementKey, prev);
  local.overrides[elementKey] = { ...prev, is_hidden: isHidden ? 1 : 0, updated_at: new Date().toISOString() };
  writeLocalBundle(local);
  return { success: true, source: res.ok ? 'server' : 'fallback' };
}

export async function deleteCmsOverride(
  elementKey: string
): Promise<{ success: boolean; source: 'server' | 'fallback' }> {
  const res = await fetchJsonSafe('/cms-engine.php?action=delete_override', {
    method: 'POST',
    headers: adminHeaders(),
    body: JSON.stringify({ element_key: elementKey }),
  });
  const local = readLocalBundle();
  if (local.overrides[elementKey]) {
    pushLocalRevision('override', elementKey, local.overrides[elementKey]);
    delete local.overrides[elementKey];
    writeLocalBundle(local);
  }
  return { success: true, source: res.ok ? 'server' : 'fallback' };
}

export async function saveCmsBlock(
  block: Partial<CmsBlockRecord> & { page_key: string; zone_key: string; block_type: CmsBlockType; payload_json: string }
): Promise<{ success: boolean; block: CmsBlockRecord; source: 'server' | 'fallback' }> {
  const res = await fetchJsonSafe('/cms-engine.php?action=save_block', {
    method: 'POST',
    headers: adminHeaders(),
    body: JSON.stringify(block),
  });
  if (res.ok && res.data?.block) {
    const saved: CmsBlockRecord = res.data.block;
    const local = readLocalBundle();
    const idx = local.blocks.findIndex(b => b.id === saved.id);
    if (idx >= 0) local.blocks[idx] = saved;
    else local.blocks.push(saved);
    writeLocalBundle(local);
    return { success: true, block: saved, source: 'server' };
  }
  const local = readLocalBundle();
  let id = Number(block.id || 0);
  if (id > 0) {
    const idx = local.blocks.findIndex(b => b.id === id);
    if (idx >= 0) pushLocalRevision('block', String(id), local.blocks[idx]);
    const saved: CmsBlockRecord = {
      id,
      page_key: block.page_key,
      zone_key: block.zone_key,
      block_type: block.block_type,
      payload_json: block.payload_json,
      sort_order: Number(block.sort_order ?? 0),
      is_hidden: block.is_hidden ? 1 : 0,
      updated_at: new Date().toISOString(),
    };
    if (idx >= 0) local.blocks[idx] = saved;
    else local.blocks.push(saved);
    writeLocalBundle(local);
    return { success: true, block: saved, source: 'fallback' };
  }
  id = local.blocks.reduce((m, b) => Math.max(m, Number(b.id) || 0), 0) + 1;
  const saved: CmsBlockRecord = {
    id,
    page_key: block.page_key,
    zone_key: block.zone_key,
    block_type: block.block_type,
    payload_json: block.payload_json,
    sort_order: Number(block.sort_order ?? local.blocks.length),
    is_hidden: block.is_hidden ? 1 : 0,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
  local.blocks.push(saved);
  writeLocalBundle(local);
  return { success: true, block: saved, source: 'fallback' };
}

export async function deleteCmsBlock(id: number): Promise<{ success: boolean; source: 'server' | 'fallback' }> {
  const res = await fetchJsonSafe('/cms-engine.php?action=delete_block', {
    method: 'POST',
    headers: adminHeaders(),
    body: JSON.stringify({ id }),
  });
  const local = readLocalBundle();
  const target = local.blocks.find(b => b.id === id);
  if (target) pushLocalRevision('block', String(id), target);
  local.blocks = local.blocks.filter(b => b.id !== id);
  writeLocalBundle(local);
  return { success: true, source: res.ok ? 'server' : 'fallback' };
}

export async function reorderCmsBlocks(orderedIds: number[]): Promise<{ success: boolean; source: 'server' | 'fallback' }> {
  const res = await fetchJsonSafe('/cms-engine.php?action=reorder_blocks', {
    method: 'POST',
    headers: adminHeaders(),
    body: JSON.stringify({ ordered_ids: orderedIds }),
  });
  const local = readLocalBundle();
  const rank = new Map<number, number>();
  orderedIds.forEach((bid, idx) => rank.set(bid, idx));
  local.blocks = local.blocks
    .map(b => (rank.has(b.id) ? { ...b, sort_order: rank.get(b.id)! } : b))
    .sort((a, b) => a.sort_order - b.sort_order);
  writeLocalBundle(local);
  return { success: true, source: res.ok ? 'server' : 'fallback' };
}

export async function saveCmsCustomPage(
  page: Partial<CmsCustomPageRecord> & { slug: string; title: string }
): Promise<{ success: boolean; page: CmsCustomPageRecord; source: 'server' | 'fallback'; message?: string }> {
  const cleanSlug = page.slug
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  const res = await fetchJsonSafe('/cms-engine.php?action=save_custom_page', {
    method: 'POST',
    headers: adminHeaders(),
    body: JSON.stringify({ ...page, slug: cleanSlug }),
  });
  if (res.ok && res.data?.page) {
    const saved: CmsCustomPageRecord = res.data.page;
    const local = readLocalBundle();
    const idx = local.pages.findIndex(p => p.id === saved.id || p.slug === saved.slug);
    if (idx >= 0) local.pages[idx] = saved;
    else local.pages.push(saved);
    writeLocalBundle(local);
    return { success: true, page: saved, source: 'server' };
  }
  const local = readLocalBundle();
  const existingIdx = local.pages.findIndex(
    p => (page.id && p.id === page.id) || p.slug.toLowerCase() === cleanSlug
  );
  if (existingIdx >= 0) pushLocalRevision('page', cleanSlug, local.pages[existingIdx]);
  const id =
    existingIdx >= 0
      ? local.pages[existingIdx].id
      : local.pages.reduce((m, p) => Math.max(m, Number(p.id) || 0), 0) + 1;
  const saved: CmsCustomPageRecord = {
    id,
    slug: cleanSlug,
    title: page.title.trim(),
    meta_title: String(page.meta_title || '').trim(),
    meta_description: String(page.meta_description || '').trim(),
    is_published: page.is_published !== undefined ? (page.is_published ? 1 : 0) : 1,
    show_in_nav: page.show_in_nav ? 1 : 0,
    nav_label: String(page.nav_label || '').trim(),
    updated_at: new Date().toISOString(),
  };
  if (existingIdx >= 0) local.pages[existingIdx] = saved;
  else local.pages.push(saved);
  writeLocalBundle(local);
  return { success: true, page: saved, source: 'fallback', message: 'Saved locally (PHP CMS offline)' };
}

export async function deleteCmsCustomPage(id: number): Promise<{ success: boolean; source: 'server' | 'fallback' }> {
  const res = await fetchJsonSafe('/cms-engine.php?action=delete_custom_page', {
    method: 'POST',
    headers: adminHeaders(),
    body: JSON.stringify({ id }),
  });
  const local = readLocalBundle();
  const target = local.pages.find(p => p.id === id);
  if (target) pushLocalRevision('page', target.slug, target);
  local.pages = local.pages.filter(p => p.id !== id);
  writeLocalBundle(local);
  return { success: true, source: res.ok ? 'server' : 'fallback' };
}

export async function listCmsRevisions(): Promise<CmsRevisionRecord[]> {
  const res = await fetchJsonSafe('/cms-engine.php?action=list_revisions', {
    method: 'POST',
    headers: adminHeaders(),
  });
  if (res.ok && Array.isArray(res.data?.revisions)) {
    return res.data.revisions;
  }
  try {
    const raw = localStorage.getItem(CMS_LOCAL_REVISIONS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export async function restoreCmsRevision(
  id: number
): Promise<{ success: boolean; bundle?: SiteCmsBundle; source: 'server' | 'fallback' }> {
  const res = await fetchJsonSafe('/cms-engine.php?action=restore_revision', {
    method: 'POST',
    headers: adminHeaders(),
    body: JSON.stringify({ id }),
  });
  if (res.ok && res.data?.bundle) {
    const b: SiteCmsBundle = {
      overrides: res.data.bundle.overrides || {},
      blocks: Array.isArray(res.data.bundle.blocks) ? res.data.bundle.blocks : [],
      pages: Array.isArray(res.data.bundle.pages) ? res.data.bundle.pages : [],
      source: 'server',
      fetchedAt: new Date().toISOString(),
    };
    writeLocalBundle(b);
    return { success: true, bundle: b, source: 'server' };
  }
  try {
    const raw = localStorage.getItem(CMS_LOCAL_REVISIONS_KEY);
    const list: CmsRevisionRecord[] = raw ? JSON.parse(raw) : [];
    const target = list.find(r => r.id === id);
    if (!target) return { success: false, source: 'fallback' };
    const prev = JSON.parse(target.previous_payload_json || '{}');
    const local = readLocalBundle();
    if (target.entity_type === 'override' && prev.element_key) {
      local.overrides[prev.element_key] = prev;
    } else if (target.entity_type === 'block' && prev.id) {
      const idx = local.blocks.findIndex(b => b.id === prev.id);
      if (idx >= 0) local.blocks[idx] = prev;
      else local.blocks.push(prev);
    } else if (target.entity_type === 'page' && prev.slug) {
      const idx = local.pages.findIndex(p => p.id === prev.id || p.slug === prev.slug);
      if (idx >= 0) local.pages[idx] = prev;
      else local.pages.push(prev);
    }
    writeLocalBundle(local);
    return { success: true, bundle: local, source: 'fallback' };
  } catch {
    return { success: false, source: 'fallback' };
  }
}

export async function uploadCmsAssetFile(
  file: File
): Promise<{ success: boolean; url?: string; message?: string }> {
  const fd = new FormData();
  fd.append('file', file);
  const token = getAdminAuthToken();
  const res = await fetchJsonSafe('/cms-engine.php?action=upload_cms_asset', {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    body: fd,
  });
  if (res.ok && res.data?.url) {
    return { success: true, url: String(res.data.url) };
  }
  return { success: false, message: res.data?.message || 'Upload requires active PHP backend.' };
}

function readLocalTestimonials(): VideoTestimonialRecord[] {
  try {
    const raw = localStorage.getItem(CMS_LOCAL_TESTIMONIALS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore
  }
  return DEFAULT_VIDEO_TESTIMONIALS;
}

function writeLocalTestimonials(rows: VideoTestimonialRecord[]): void {
  try {
    localStorage.setItem(CMS_LOCAL_TESTIMONIALS_KEY, JSON.stringify(rows));
  } catch {
    // ignore
  }
}

export async function fetchVideoTestimonials(
  includeAll = false
): Promise<{ items: VideoTestimonialRecord[]; source: 'server' | 'fallback' }> {
  const q = includeAll ? '&include_all=1' : '';
  const res = await fetchJsonSafe(`/testimonials-engine.php?action=list_testimonials${q}&_t=${Date.now()}`, {
    method: 'GET',
    credentials: includeAll ? 'same-origin' : 'omit',
  });
  const dedupe = (rows: VideoTestimonialRecord[]): VideoTestimonialRecord[] => {
    const seen = new Set<string>();
    return rows.filter(t => {
      const raw = String(t.video_url || '').trim().toLowerCase();
      const yt = raw.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-z0-9_-]{6,})/);
      const key = yt ? `yt:${yt[1]}` : raw ? `url:${raw.replace(/\/+$/, '')}` : `id:${t.id}`;
      if (seen.has(key) || seen.has(`id:${t.id}`)) return false;
      seen.add(key); seen.add(`id:${t.id}`);
      return true;
    });
  };
  if (res.ok && Array.isArray(res.data?.testimonials) && res.data.testimonials.length > 0) {
    const items = dedupe(res.data.testimonials);
    writeLocalTestimonials(items);
    return { items, source: 'server' };
  }
  const local = dedupe(readLocalTestimonials());
  return {
    items: includeAll ? local : local.filter(t => Number(t.is_published) === 1),
    source: 'fallback',
  };
}

export async function saveVideoTestimonial(
  item: Partial<VideoTestimonialRecord> & { title: string; client_name: string; video_url: string }
): Promise<{ success: boolean; testimonial: VideoTestimonialRecord; source: 'server' | 'fallback' }> {
  const res = await fetchJsonSafe('/testimonials-engine.php?action=save_testimonial', {
    method: 'POST',
    headers: adminHeaders(),
    body: JSON.stringify(item),
  });
  if (res.ok && res.data?.testimonial) {
    const saved: VideoTestimonialRecord = res.data.testimonial;
    const rows = readLocalTestimonials();
    const idx = rows.findIndex(r => r.id === saved.id);
    if (idx >= 0) rows[idx] = saved;
    else rows.push(saved);
    writeLocalTestimonials(rows);
    return { success: true, testimonial: saved, source: 'server' };
  }
  const rows = readLocalTestimonials();
  const parsed = parseVideoEmbedUrl(item.video_url, item.video_source_type || 'youtube');
  const id =
    item.id && item.id > 0
      ? item.id
      : rows.reduce((m, r) => Math.max(m, Number(r.id) || 0), 0) + 1;
  const saved: VideoTestimonialRecord = {
    id,
    title: item.title.trim(),
    client_name: item.client_name.trim(),
    company_name: String(item.company_name || '').trim(),
    country: String(item.country || '').trim(),
    sector: String(item.sector || '').trim(),
    quote_text: String(item.quote_text || '').trim(),
    video_source_type: item.video_source_type || 'youtube',
    video_url: sanitizeCmsUrl(item.video_url),
    thumbnail_url: sanitizeCmsUrl(item.thumbnail_url) || parsed.thumbnailUrl,
    duration_label: String(item.duration_label || '').trim(),
    featured: item.featured ? 1 : 0,
    sort_order: Number(item.sort_order ?? rows.length),
    is_published: item.is_published !== undefined ? (item.is_published ? 1 : 0) : 1,
    updated_at: new Date().toISOString(),
  };
  const idx = rows.findIndex(r => r.id === id);
  if (idx >= 0) rows[idx] = saved;
  else rows.push(saved);
  writeLocalTestimonials(rows);
  return { success: true, testimonial: saved, source: 'fallback' };
}

export async function deleteVideoTestimonial(id: number): Promise<{ success: boolean; source: 'server' | 'fallback' }> {
  const res = await fetchJsonSafe('/testimonials-engine.php?action=delete_testimonial', {
    method: 'POST',
    headers: adminHeaders(),
    body: JSON.stringify({ id }),
  });
  const rows = readLocalTestimonials().filter(r => r.id !== id);
  writeLocalTestimonials(rows);
  return { success: true, source: res.ok ? 'server' : 'fallback' };
}
