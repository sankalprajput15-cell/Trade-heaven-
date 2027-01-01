import type { AuthUser } from '../types';

export type BuyerRadarTargetRole = 'BUYERS' | 'SUPPLIERS';
export type BuyerRadarScope = 'ADMIN' | 'MEMBER';
export type BuyerRadarSourceMode = 'MAPS_REF' | 'WEB_TENDER' | 'ADMIN_MANUAL';
export type BuyerRadarLeadStatus =
  | 'NEW'
  | 'APPROVED'
  | 'CONTACTED'
  | 'REPLIED'
  | 'REJECTED'
  | 'PUBLISHED_SEO';

export interface BuyerRadarCitation {
  url: string;
  title?: string;
}

export interface BuyerRadarLead {
  id: string;
  targetRole?: BuyerRadarTargetRole;
  sourceMode: BuyerRadarSourceMode;
  companyName: string;
  title: string;
  productQuery: string;
  market: string;
  country: string;
  city?: string;
  category?: string;
  summary?: string;
  website?: string;
  contactEmail?: string;
  contactPhone?: string;
  quantityHint?: string;
  deadline?: string;
  placeId?: string;
  googleMapsUri?: string;
  sourceCitations: BuyerRadarCitation[];
  status: BuyerRadarLeadStatus;
  rejectReason?: string;
  notes?: string;
  fingerprint: string;
  searchSessionId?: string;
  score?: number;
  emailSentAt?: string;
  lastEmailSubject?: string;
  calendarEventId?: string;
  calendarEventLink?: string;
  sheetSyncedAt?: string;
  sheetUrl?: string;
  publishedRfqId?: string;
  publishedUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface BuyerRadarSearchSession {
  id: string;
  targetRole?: BuyerRadarTargetRole;
  mode: 'MAPS' | 'WEB_TENDER';
  productQuery: string;
  market: string;
  refinedQuery: string;
  radiusKm?: number;
  businessType?: string;
  waveNumber?: number;
  rawResultCount: number;
  filteredSuppressedCount: number;
  savedNewLeadsCount: number;
  appliedBoosts: string[];
  appliedExclusions: string[];
  citations?: BuyerRadarCitation[];
  summaryMarkdown?: string;
  createdAt: string;
}

export interface BuyerRadarSuppressionRule {
  id: string;
  type: 'DOMAIN' | 'PLACE_ID' | 'FINGERPRINT' | 'KEYWORD';
  value: string;
  label: string;
  reasonTag: string;
  sourceLeadId?: string;
  hits: number;
  createdAt: string;
}

export interface BuyerRadarBoostRule {
  id: string;
  keyword: string;
  market?: string;
  weight: number;
  hits: number;
  createdAt: string;
}

export interface BuyerRadarLearningRules {
  suppressions: BuyerRadarSuppressionRule[];
  boosts: BuyerRadarBoostRule[];
}

export interface BuyerRadarStats {
  totalSearches: number;
  totalLeads: number;
  newLeads: number;
  approvedLeads: number;
  contactedLeads: number;
  repliedLeads: number;
  rejectedLeads: number;
  publishedSeoLeads: number;
  suppressionRulesCount: number;
  boostRulesCount: number;
  totalSuppressedHits: number;
}

export interface BuyerRadarStateResponse {
  success: boolean;
  ownerScope?: 'ADMIN' | 'MEMBER';
  updatedAt: string;
  searches: BuyerRadarSearchSession[];
  leads: BuyerRadarLead[];
  learningRules: BuyerRadarLearningRules;
  stats: BuyerRadarStats;
}

export interface ChristmasCampaignState {
  status: 'DRAFT' | 'PREVIEW_SENT_TO_ADMIN' | 'APPROVED_AND_SENT';
  subject: string;
  headline: string;
  introText: string;
  offerCodeText: string;
  previewSentAt?: string;
  previewSentTo?: string;
  approvedAt?: string;
  approvedBy?: string;
  lastAudience?: 'ALL' | 'PAID' | 'FREE';
  sentCount?: number;
  failedCount?: number;
  sendHistory: Array<{
    sentAt: string;
    kind: 'ADMIN_PREVIEW' | 'CLIENT_BROADCAST';
    audience: string;
    totalAttempted: number;
    successCount: number;
    failureCount: number;
    sampleRecipients: string[];
    sentBy?: string;
  }>;
  updatedAt: string;
}

export interface ChristmasCampaignResponse {
  success: boolean;
  campaign: ChristmasCampaignState;
  posterUrl: string;
  videoUrl: string;
  previewHtml: string;
  audienceCounts: { paid: number; free: number; all: number };
  samplePaid: Array<{ name: string; companyName: string; email: string; tier: string }>;
  sampleFree: Array<{ name: string; companyName: string; email: string; tier: string }>;
}

export const REJECT_REASON_TAGS = [
  'Retail Shop',
  'Competitor / Broker',
  'Wrong Product',
  'Closed / Inactive',
  'Duplicate'
] as const;

function basePrefix(scope: BuyerRadarScope = 'ADMIN'): string {
  return scope === 'MEMBER' ? '/api/v1/radar' : '/api/v1/admin/buyer-radar';
}

function buildHeaders(currentUser?: AuthUser | null, scope: BuyerRadarScope = 'ADMIN'): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json'
  };
  let email = currentUser?.email || '';
  let role = currentUser?.role || '';
  let token = (currentUser as any)?.token || '';
  if (typeof window !== 'undefined' && (!email || !token)) {
    try {
      const stored = localStorage.getItem('th_verified_otp_session_v5_strict_admin');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (!email) email = parsed?.email || '';
        if (!role) role = parsed?.role || (scope === 'ADMIN' ? 'ADMIN' : '');
        if (!token) token = parsed?.token || '';
      }
      if (!token) {
        token = localStorage.getItem('th_auth_token') || '';
      }
    } catch {}
  }
  if (email) headers['x-user-email'] = String(email);
  if (role || scope === 'ADMIN') headers['x-user-role'] = String(role || 'ADMIN');
  if (token && String(token).trim().length >= 8) {
    headers['Authorization'] = `Bearer ${String(token).trim()}`;
  }
  return headers;
}

async function apiJson<T>(
  url: string,
  opts: RequestInit,
  currentUser?: AuthUser | null,
  scope: BuyerRadarScope = 'ADMIN'
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);
  try {
    const res = await fetch(url, {
      ...opts,
      signal: opts.signal || controller.signal,
      headers: {
        ...buildHeaders(currentUser, scope),
        ...(opts.headers || {})
      }
    });
    const ctype = (res.headers.get('content-type') || '').toLowerCase();
    if (!ctype.includes('application/json')) {
      const err = new Error('Buyer Radar live backend API is not active on this host. View saved leads in Auto Buyer & Supplier Engine or Lead Discovery & Outreach Center.');
      (err as any).status = res.status;
      throw err;
    }
    const data = await res.json().catch(() => ({}));
    if (data?.service && data?.success === undefined) {
      const err = new Error('Buyer Radar endpoint fell through to the generic API gateway. Ensure buyer-radar-engine.php and api.php are synced.');
      (err as any).status = 501;
      throw err;
    }
    if (!res.ok || data?.success === false) {
      const err = new Error(data?.message || `Request failed (HTTP ${res.status})`);
      (err as any).status = res.status;
      (err as any).quotaExceeded = Boolean(data?.quotaExceeded || res.status === 429);
      (err as any).tosBlocked = Boolean(data?.tosBlocked);
      throw err;
    }
    return data as T;
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      throw new Error('Buyer Radar backend request timed out on this host.');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export const buyerRadarService = {
  getState(user?: AuthUser | null, scope: BuyerRadarScope = 'ADMIN') {
    return apiJson<BuyerRadarStateResponse>(`${basePrefix(scope)}/state`, { method: 'GET' }, user, scope);
  },

  geocode(address: string, region?: string, user?: AuthUser | null, scope: BuyerRadarScope = 'ADMIN') {
    return apiJson<{
      success: boolean;
      source?: string;
      location: { lat: number; lng: number };
      formattedAddress: string;
      placeId?: string;
      viewport?: any;
    }>(
      `${basePrefix(scope)}/geocode`,
      { method: 'POST', body: JSON.stringify({ address, region }) },
      user,
      scope
    );
  },

  mapDiscover(
    payload: {
      productQuery: string;
      market: string;
      radiusKm?: number;
      targetRole: BuyerRadarTargetRole;
      waveNumber?: number;
      lat?: number;
      lng?: number;
    },
    user?: AuthUser | null,
    scope: BuyerRadarScope = 'ADMIN'
  ) {
    return apiJson<{
      success: boolean;
      provider: string;
      center: { lat: number; lng: number };
      suppressedCount: number;
      places: Array<{
        placeId: string;
        displayName: string;
        formattedAddress?: string;
        location: { lat: number; lng: number };
        websiteURI?: string;
        googleMapsURI?: string;
        primaryTypeDisplayName?: string;
        country: string;
        waveNumber: number;
      }>;
    }>(
      `${basePrefix(scope)}/map-discover`,
      { method: 'POST', body: JSON.stringify(payload) },
      user,
      scope
    );
  },

  searchLiveTenders(
    payload: {
      productQuery: string;
      market: string;
      businessType: string;
      targetRole: BuyerRadarTargetRole;
      waveNumber?: number;
      autoSave?: boolean;
    },
    user?: AuthUser | null,
    scope: BuyerRadarScope = 'ADMIN'
  ) {
    return apiJson<{
      success: boolean;
      session: BuyerRadarSearchSession;
      leads: BuyerRadarLead[];
      citations: BuyerRadarCitation[];
      stats: BuyerRadarStats;
      learningRules: BuyerRadarLearningRules;
    }>(
      `${basePrefix(scope)}/search-tenders`,
      { method: 'POST', body: JSON.stringify(payload) },
      user,
      scope
    );
  },

  saveMapSearch(
    payload: {
      productQuery: string;
      market: string;
      radiusKm?: number;
      businessType?: string;
      targetRole: BuyerRadarTargetRole;
      waveNumber?: number;
      places: Array<{
        placeId?: string;
        displayName?: string;
        country?: string;
        websiteURI?: string;
        googleMapsURI?: string;
        autoApprove?: boolean;
        notes?: string;
      }>;
    },
    user?: AuthUser | null,
    scope: BuyerRadarScope = 'ADMIN'
  ) {
    return apiJson<{
      success: boolean;
      session: BuyerRadarSearchSession;
      savedLeads: BuyerRadarLead[];
      stats: BuyerRadarStats;
      learningRules: BuyerRadarLearningRules;
    }>(
      `${basePrefix(scope)}/save-search`,
      { method: 'POST', body: JSON.stringify(payload) },
      user,
      scope
    );
  },

  decideLead(
    leadId: string,
    payload: Record<string, any>,
    user?: AuthUser | null,
    scope: BuyerRadarScope = 'ADMIN'
  ) {
    return apiJson<{
      success: boolean;
      lead?: BuyerRadarLead;
      deletedId?: string;
      addedRules?: BuyerRadarSuppressionRule[];
      stats: BuyerRadarStats;
      learningRules: BuyerRadarLearningRules;
    }>(
      `${basePrefix(scope)}/leads/${encodeURIComponent(leadId)}/decision`,
      { method: 'POST', body: JSON.stringify(payload) },
      user,
      scope
    );
  },

  addLearningRule(
    payload: { kind: 'SUPPRESSION' | 'BOOST'; type?: string; value: string; reasonTag?: string; market?: string },
    user?: AuthUser | null,
    scope: BuyerRadarScope = 'ADMIN'
  ) {
    return apiJson<{
      success: boolean;
      learningRules: BuyerRadarLearningRules;
      stats: BuyerRadarStats;
    }>(
      `${basePrefix(scope)}/learning-rules`,
      { method: 'POST', body: JSON.stringify(payload) },
      user,
      scope
    );
  },

  deleteLearningRule(ruleId: string, user?: AuthUser | null, scope: BuyerRadarScope = 'ADMIN') {
    return apiJson<{
      success: boolean;
      learningRules: BuyerRadarLearningRules;
      stats: BuyerRadarStats;
    }>(
      `${basePrefix(scope)}/learning-rules/${encodeURIComponent(ruleId)}`,
      { method: 'DELETE' },
      user,
      scope
    );
  },

  publishTenderToSeo(
    leadId: string,
    payload: { title?: string; summary?: string },
    user?: AuthUser | null
  ) {
    return apiJson<{
      success: boolean;
      lead: BuyerRadarLead;
      rfqId: string;
      publishedUrl: string;
      stats: BuyerRadarStats;
      message: string;
    }>(
      `/api/v1/admin/buyer-radar/leads/${encodeURIComponent(leadId)}/publish-seo`,
      { method: 'POST', body: JSON.stringify(payload) },
      user,
      'ADMIN'
    );
  },

  // Admin-only Christmas Gift Email Campaign
  getChristmasCampaign(user?: AuthUser | null) {
    return apiJson<ChristmasCampaignResponse>(
      '/api/v1/admin/buyer-radar/christmas-campaign',
      { method: 'GET' },
      user,
      'ADMIN'
    );
  },

  sendChristmasPreviewToAdmin(
    payload: { adminEmail: string; subject: string; headline: string; introText: string; offerCodeText: string },
    user?: AuthUser | null
  ) {
    return apiJson<{
      success: boolean;
      campaign: ChristmasCampaignState;
      previewHtml: string;
      message: string;
    }>(
      '/api/v1/admin/buyer-radar/christmas-campaign/preview',
      { method: 'POST', body: JSON.stringify(payload) },
      user,
      'ADMIN'
    );
  },

  approveAndSendChristmasCampaign(
    payload: {
      adminConfirmed: boolean;
      audience: 'ALL' | 'PAID' | 'FREE';
      subject: string;
      headline: string;
      introText: string;
      offerCodeText: string;
    },
    user?: AuthUser | null
  ) {
    return apiJson<{
      success: boolean;
      campaign: ChristmasCampaignState;
      totalAttempted: number;
      successCount: number;
      failureCount: number;
      message: string;
    }>(
      '/api/v1/admin/buyer-radar/christmas-campaign/approve-and-send',
      { method: 'POST', body: JSON.stringify(payload) },
      user,
      'ADMIN'
    );
  }
};
