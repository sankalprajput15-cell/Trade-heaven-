import type express from 'express';

export interface PublicTenderNotice {
  id: string;
  noticeId: string;
  title: string;
  productName: string;
  category: string;
  country: string;
  projectName?: string;
  noticeType: string;
  buyerCompany: string;
  submissionDeadline?: string;
  postedDate?: string;
  sourceUrl: string;
  sourcePlatform: string;
  sourceId: 'world_bank' | 'eu_ted';
  provenance: 'public_tender_api';
  isVerifiedPublicTender: true;
  isSample: false;
  freshnessIso: string;
}

interface SourceHealthEntry {
  status: 'healthy' | 'degraded' | 'unavailable' | 'unknown';
  lastCheckedIso: string;
  lastLatencyMs: number;
  lastTotalAvailable: number;
  lastError: string;
}

interface CachedTenderResult {
  expiresAt: number;
  payload: any;
}

const TENDER_CACHE = new Map<string, CachedTenderResult>();
const TENDER_CACHE_TTL_MS = 15 * 60 * 1000;
const WB_API_BASE = 'https://search.worldbank.org/api/v2/procnotices';
const TED_API_BASE = 'https://api.ted.europa.eu/v3/notices/search';

const sourceHealthState: {
  worldBank: SourceHealthEntry;
  euTed: SourceHealthEntry;
  ungm: SourceHealthEntry;
} = {
  worldBank: {
    status: 'unknown',
    lastCheckedIso: '',
    lastLatencyMs: 0,
    lastTotalAvailable: 0,
    lastError: ''
  },
  euTed: {
    status: 'unknown',
    lastCheckedIso: '',
    lastLatencyMs: 0,
    lastTotalAvailable: 0,
    lastError: ''
  },
  ungm: {
    status: 'unavailable',
    lastCheckedIso: new Date().toISOString(),
    lastLatencyMs: 0,
    lastTotalAvailable: 0,
    lastError: 'HTTP 404 HTML on /Public/Notice/Search — UNGM provides no open JSON API.'
  }
};

function inferCategoryFromNotice(text: string): string {
  const s = text.toLowerCase();
  if (/\b(solar|photovoltaic|pv|renewable|wind\s*power|battery\s*storage|grid|substation|electricity|transformer|power)\b/.test(s)) return 'Energy & Solar';
  if (/\b(generator|genset|machinery|excavator|pump|tractor|crane|equipment|vehicle|truck|ambulance|bus)\b/.test(s)) return 'Industrial Machinery';
  if (/\b(hospital|health|medical|pharma|clinic|diagnostic|laboratory|vaccine|surgical)\b/.test(s)) return 'Medical & Healthcare';
  if (/\b(road|bridge|highway|building|school|housing|construction|water\s*supply|sewerage|sanitation|irrigation|pipe|cement)\b/.test(s)) return 'Construction & Infrastructure';
  if (/\b(ict|software|computer|server|network|fiber|telecom|electronic|digital|data\s*center)\b/.test(s)) return 'Electronics & ICT';
  if (/\b(rice|basmati|wheat|grain|seed|fertilizer|agriculture|irrigation|livestock|food|dairy|fish)\b/.test(s)) return 'Agriculture & Food';
  if (/\b(chemical|fuel|diesel|petroleum|lubricant|bitumen|asphalt|polymer)\b/.test(s)) return 'Chemicals & Petroleum';
  if (/\b(textile|uniform|garment|fabric|leather|apparel)\b/.test(s)) return 'Textiles & Apparel';
  return 'Public Procurement & Trade';
}

function cleanText(raw: unknown, maxLen = 240): string {
  const s = String(raw ?? '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/\s+/g, ' ')
    .trim();
  return s.length > maxLen ? `${s.slice(0, maxLen - 1).trim()}…` : s;
}

function buildFacets(items: PublicTenderNotice[]) {
  const countryTotals: Record<string, number> = {};
  const categoryTotals: Record<string, number> = {};
  for (const it of items) {
    if (it.country) countryTotals[it.country] = (countryTotals[it.country] || 0) + 1;
    if (it.category) categoryTotals[it.category] = (categoryTotals[it.category] || 0) + 1;
  }
  return { countryTotals, categoryTotals };
}

function normalizeWbNotice(doc: any, fetchedAtIso: string): PublicTenderNotice | null {
  const rawId = String(doc?.id || doc?.notice_id || '').trim();
  if (!rawId) return null;
  const rawDesc = cleanText(doc?.bid_description || doc?.notice_text || doc?.project_name || '', 220);
  if (!rawDesc || rawDesc.length < 8) return null;
  const country = cleanText(doc?.project_ctry_name || doc?.countryshortname || doc?.country || 'International', 80) || 'International';
  const deadlineRaw = doc?.submission_deadline_date ? String(doc.submission_deadline_date).trim() : '';
  const postedRaw = doc?.noticedate ? String(doc.noticedate).trim() : '';
  const noticeType = cleanText(doc?.notice_type || 'Invitation for Bids', 80);
  const projectName = cleanText(doc?.project_name || '', 160);
  const buyerCompany = cleanText(doc?.contact_organization || doc?.borrower || `${country} Public Procurement Unit`, 140);
  const sourceUrl = `https://projects.worldbank.org/en/projects-operations/procurement/notice/${encodeURIComponent(rawId)}`;
  return {
    id: `wb-${rawId}`,
    noticeId: rawId,
    title: rawDesc,
    productName: rawDesc.slice(0, 120),
    category: inferCategoryFromNotice(`${rawDesc} ${projectName}`),
    country,
    projectName: projectName || undefined,
    noticeType,
    buyerCompany,
    submissionDeadline: deadlineRaw ? deadlineRaw.slice(0, 10) : undefined,
    postedDate: postedRaw ? postedRaw.slice(0, 10) : undefined,
    sourceUrl,
    sourcePlatform: 'World Bank Procurement Notices',
    sourceId: 'world_bank',
    provenance: 'public_tender_api',
    isVerifiedPublicTender: true,
    isSample: false,
    freshnessIso: fetchedAtIso
  };
}

function extractTedLocalizedText(field: any): string {
  if (!field) return '';
  if (typeof field === 'string') return cleanText(field, 220);
  if (Array.isArray(field)) {
    const first = field.find(v => typeof v === 'string' && v.trim());
    return first ? cleanText(first, 220) : '';
  }
  if (typeof field === 'object') {
    const preferred = field.eng || field.ENG || field.fra || field.deu || field.spa || Object.values(field)[0];
    if (Array.isArray(preferred)) return cleanText(preferred[0], 220);
    return cleanText(preferred, 220);
  }
  return '';
}

function normalizeTedNotice(doc: any, fetchedAtIso: string): PublicTenderNotice | null {
  const noticeId = String(doc?.ND || doc?.['publication-number'] || '').trim();
  if (!noticeId) return null;
  const title = extractTedLocalizedText(doc?.TI);
  if (!title || title.length < 6) return null;
  const rawCountry = Array.isArray(doc?.CY) ? doc.CY[0] : doc?.CY;
  const country = cleanText(rawCountry || 'EU', 40) || 'EU';
  const rawDt = Array.isArray(doc?.DT) ? doc.DT.find(Boolean) : doc?.DT;
  const deadline = rawDt ? String(rawDt).slice(0, 10) : undefined;
  const posted = doc?.PD ? String(doc.PD).slice(0, 10) : undefined;
  const buyerCompany = extractTedLocalizedText(doc?.['buyer-name']) || `${country} Contracting Authority`;
  const sourceUrl =
    doc?.links?.html?.ENG ||
    `https://ted.europa.eu/en/notice/-/detail/${encodeURIComponent(noticeId)}`;
  return {
    id: `ted-${noticeId}`,
    noticeId,
    title,
    productName: title.slice(0, 120),
    category: inferCategoryFromNotice(title),
    country,
    noticeType: 'EU Public Notice (TED)',
    buyerCompany,
    submissionDeadline: deadline,
    postedDate: posted,
    sourceUrl,
    sourcePlatform: 'EU Tenders Electronic Daily (TED)',
    sourceId: 'eu_ted',
    provenance: 'public_tender_api',
    isVerifiedPublicTender: true,
    isSample: false,
    freshnessIso: fetchedAtIso
  };
}

async function fetchWorldBankNotices(params: {
  q: string;
  country: string;
  page: number;
  limit: number;
  futureOnly: boolean;
}) {
  const startedAt = Date.now();
  const fetchedAtIso = new Date().toISOString();
  const offset = (params.page - 1) * params.limit;
  const queryParts: string[] = [];
  if (params.q) queryParts.push(params.q);
  if (params.country && params.country.toUpperCase() !== 'ALL') queryParts.push(params.country);
  const qterm = queryParts.join(' ').trim();

  const fetchRows = params.futureOnly && offset === 0 ? Math.max(params.limit, 100) : params.limit;
  const url = new URL(WB_API_BASE);
  url.searchParams.set('format', 'json');
  url.searchParams.set('rows', String(fetchRows));
  url.searchParams.set('os', String(offset));
  url.searchParams.set('apilang', 'en');
  url.searchParams.set('notice_type', 'Invitation for Bids');
  url.searchParams.set('srt', 'submission_deadline_date');
  url.searchParams.set('order', 'desc');
  if (qterm) url.searchParams.set('qterm', qterm);

  try {
    const resp = await fetch(url.toString(), {
      headers: { Accept: 'application/json', 'User-Agent': 'TradeHeaven-PublicTenderReader/1.0' },
      signal: AbortSignal.timeout(8000)
    });
    const latency = Date.now() - startedAt;
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const data: any = await resp.json();
    const rawList: any[] = Array.isArray(data?.procnotices) ? data.procnotices : [];
    const historicalTotal = Number(data?.total) || rawList.length;
    const todayIso = fetchedAtIso.slice(0, 10);
    const items: PublicTenderNotice[] = [];
    for (const raw of rawList) {
      const item = normalizeWbNotice(raw, fetchedAtIso);
      if (!item) continue;
      if (params.futureOnly && item.submissionDeadline && item.submissionDeadline < todayIso) continue;
      if (params.country && params.country.toUpperCase() !== 'ALL') {
        const cLow = params.country.toLowerCase();
        if (!item.country.toLowerCase().includes(cLow) && !String(raw?.project_name || '').toLowerCase().includes(cLow)) {
          continue;
        }
      }
      items.push(item);
    }
    const totalAvailable = params.futureOnly
      ? (items.length < fetchRows ? offset + items.length : historicalTotal)
      : historicalTotal;

    sourceHealthState.worldBank = {
      status: 'healthy',
      lastCheckedIso: fetchedAtIso,
      lastLatencyMs: latency,
      lastTotalAvailable: totalAvailable,
      lastError: ''
    };
    return { items, totalAvailable, historicalTotal, degraded: false, fetchedAtIso };
  } catch (err: any) {
    sourceHealthState.worldBank = {
      status: 'degraded',
      lastCheckedIso: fetchedAtIso,
      lastLatencyMs: Date.now() - startedAt,
      lastTotalAvailable: sourceHealthState.worldBank.lastTotalAvailable,
      lastError: String(err?.message || 'Network error')
    };
    return { items: [] as PublicTenderNotice[], totalAvailable: 0, historicalTotal: 0, degraded: true, fetchedAtIso };
  }
}

async function fetchEuTedNotices(params: {
  q: string;
  country: string;
  page: number;
  limit: number;
  futureOnly: boolean;
}) {
  const startedAt = Date.now();
  const fetchedAtIso = new Date().toISOString();
  const thirtyDaysAgo = new Date(Date.now() - 30 * 86400_000).toISOString().slice(0, 10).replace(/-/g, '');
  const clauses: string[] = [`PD>=${thirtyDaysAgo}`];
  const safeQ = params.q.replace(/[^a-zA-Z0-9\s-]/g, ' ').trim();
  if (safeQ) {
    clauses.push(`FT~"${safeQ}"`);
  }
  const queryStr = clauses.join(' AND ');

  try {
    const resp = await fetch(TED_API_BASE, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'User-Agent': 'TradeHeaven-PublicTenderReader/1.0'
      },
      body: JSON.stringify({
        query: queryStr,
        fields: ['ND', 'TI', 'PD', 'DT', 'CY', 'buyer-name', 'links'],
        limit: Math.max(10, Math.min(50, params.limit * 2)),
        page: params.page
      }),
      signal: AbortSignal.timeout(8000)
    });
    const latency = Date.now() - startedAt;
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const data: any = await resp.json();
    const notices: any[] = Array.isArray(data?.notices) ? data.notices : [];
    const totalNoticeCount = Number(data?.totalNoticeCount) || notices.length;
    const todayIso = fetchedAtIso.slice(0, 10);
    const items: PublicTenderNotice[] = [];
    for (const raw of notices) {
      const item = normalizeTedNotice(raw, fetchedAtIso);
      if (!item) continue;
      if (params.futureOnly && item.submissionDeadline && item.submissionDeadline < todayIso) continue;
      if (params.country && params.country.toUpperCase() !== 'ALL') {
        if (!item.country.toLowerCase().includes(params.country.toLowerCase())) continue;
      }
      items.push(item);
    }

    sourceHealthState.euTed = {
      status: 'healthy',
      lastCheckedIso: fetchedAtIso,
      lastLatencyMs: latency,
      lastTotalAvailable: totalNoticeCount,
      lastError: ''
    };
    return {
      items,
      totalAvailable: params.futureOnly ? (items.length > 0 ? totalNoticeCount : 0) : totalNoticeCount,
      historicalTotal: totalNoticeCount,
      degraded: false,
      fetchedAtIso
    };
  } catch (err: any) {
    sourceHealthState.euTed = {
      status: 'degraded',
      lastCheckedIso: fetchedAtIso,
      lastLatencyMs: Date.now() - startedAt,
      lastTotalAvailable: sourceHealthState.euTed.lastTotalAvailable,
      lastError: String(err?.message || 'Network error')
    };
    return { items: [] as PublicTenderNotice[], totalAvailable: 0, historicalTotal: 0, degraded: true, fetchedAtIso };
  }
}

export async function fetchPublicTenders(params: {
  q?: string;
  country?: string;
  category?: string;
  source?: string;
  page?: number;
  limit?: number;
  futureOnly?: boolean;
}) {
  const q = String(params.q || '').trim();
  const country = String(params.country || '').trim();
  const category = String(params.category || '').trim();
  const sourceRaw = String(params.source || 'all').trim().toLowerCase();
  const source: 'all' | 'world_bank' | 'eu_ted' =
    sourceRaw === 'world_bank' || sourceRaw === 'wb'
      ? 'world_bank'
      : sourceRaw === 'eu_ted' || sourceRaw === 'ted'
        ? 'eu_ted'
        : 'all';
  const page = Math.max(1, Math.min(500, Math.floor(Number(params.page) || 1)));
  const limit = Math.max(1, Math.min(100, Math.floor(Number(params.limit) || 12)));
  const futureOnly = params.futureOnly !== false;
  const offset = (page - 1) * limit;

  const cacheKey = `${source}|${q.toLowerCase()}|${country.toLowerCase()}|${category.toLowerCase()}|${page}|${limit}|${futureOnly ? 'fut' : 'all'}`;
  const cached = TENDER_CACHE.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return { ...cached.payload, cached: true };
  }

  const fetchedAtIso = new Date().toISOString();
  const [wbRes, tedRes] = await Promise.all([
    source === 'all' || source === 'world_bank'
      ? fetchWorldBankNotices({ q, country, page, limit, futureOnly })
      : Promise.resolve(null),
    source === 'all' || source === 'eu_ted'
      ? fetchEuTedNotices({ q, country, page, limit, futureOnly })
      : Promise.resolve(null)
  ]);

  const combined: PublicTenderNotice[] = [];
  const seenTitles = new Set<string>();
  const pushUnique = (list: PublicTenderNotice[]) => {
    for (const item of list) {
      if (category && category.toUpperCase() !== 'ALL' && !item.category.toLowerCase().includes(category.toLowerCase())) {
        continue;
      }
      const normTitle = `${item.sourceId}:${item.title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 64)}`;
      if (seenTitles.has(normTitle)) continue;
      seenTitles.add(normTitle);
      combined.push(item);
    }
  };

  if (wbRes) pushUnique(wbRes.items);
  if (tedRes) pushUnique(tedRes.items);

  // Interleave fairly when source === 'all' so both World Bank and EU TED appear on page 1
  let ordered = combined;
  if (source === 'all' && wbRes && tedRes) {
    ordered = [];
    const wbOnly = combined.filter(i => i.sourceId === 'world_bank');
    const tedOnly = combined.filter(i => i.sourceId === 'eu_ted');
    const maxLen = Math.max(wbOnly.length, tedOnly.length);
    for (let i = 0; i < maxLen; i++) {
      if (wbOnly[i]) ordered.push(wbOnly[i]);
      if (tedOnly[i]) ordered.push(tedOnly[i]);
    }
  }

  const pageItems = ordered.slice(0, limit);
  const totalAvailable = (wbRes?.totalAvailable || 0) + (tedRes?.totalAvailable || 0);
  const historicalTotal = (wbRes?.historicalTotal || 0) + (tedRes?.historicalTotal || 0);
  const allDegraded =
    (wbRes ? wbRes.degraded : true) &&
    (tedRes ? tedRes.degraded : true);

  const payload = {
    success: true,
    source:
      source === 'world_bank'
        ? 'World Bank Procurement Notices'
        : source === 'eu_ted'
          ? 'EU Tenders Electronic Daily (TED)'
          : 'World Bank + EU TED Open APIs',
    sourceFilter: source,
    futureOnly,
    degraded: allDegraded,
    cached: false,
    freshnessIso: fetchedAtIso,
    page,
    limit,
    totalAvailable,
    historicalTotal,
    realCount: pageItems.length,
    sampleCount: 0,
    hasMore: offset + limit < totalAvailable && (futureOnly ? ordered.length >= limit || totalAvailable > offset + limit : true),
    nextPage: offset + limit < totalAvailable ? page + 1 : null,
    facets: buildFacets(pageItems),
    sourceStatus: {
      world_bank: sourceHealthState.worldBank.status,
      eu_ted: sourceHealthState.euTed.status,
      ungm: 'unavailable'
    },
    items: pageItems
  };

  if (TENDER_CACHE.size > 300) {
    const oldestKey = TENDER_CACHE.keys().next().value;
    if (oldestKey) TENDER_CACHE.delete(oldestKey);
  }
  TENDER_CACHE.set(cacheKey, {
    expiresAt: Date.now() + TENDER_CACHE_TTL_MS,
    payload
  });
  return payload;
}

export async function fetchWorldBankPublicTenders(params: {
  q?: string;
  country?: string;
  category?: string;
  page?: number;
  limit?: number;
  futureOnly?: boolean;
}) {
  return fetchPublicTenders({ ...params, source: 'world_bank' });
}

export function mountPublicTenderRoutes(
  app: express.Application,
  getPlatformRfqs: () => any[]
) {
  app.get('/api/v1/tenders/search', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const result = await fetchPublicTenders({
      q: String(req.query.q || req.query.keyword || '').trim(),
      country: String(req.query.country || '').trim(),
      category: String(req.query.category || '').trim(),
      source: String(req.query.source || 'all').trim(),
      page: Number(req.query.page || 1),
      limit: Number(req.query.limit || 12),
      futureOnly: String(req.query.futureOnly ?? 'true').toLowerCase() !== 'false'
    });
    return res.json(result);
  });

  app.get('/api/v1/rfqs/search', (req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const q = String(req.query.q || req.query.keyword || '').trim().toLowerCase();
    const country = String(req.query.country || '').trim().toLowerCase();
    const category = String(req.query.category || '').trim().toLowerCase();
    const includeSample = String(req.query.includeSample ?? 'true').toLowerCase() !== 'false';
    const page = Math.max(1, Math.min(1000, parseInt(String(req.query.page || '1'), 10) || 1));
    const limit = Math.max(1, Math.min(200, parseInt(String(req.query.limit || '24'), 10) || 24));
    const sort = String(req.query.sort || 'newest').trim().toLowerCase();

    const all = getPlatformRfqs() || [];
    const seen = new Set<string>();
    let realCount = 0;
    let sampleCount = 0;
    const countryTotals: Record<string, number> = {};
    const categoryTotals: Record<string, number> = {};

    const filtered = all.filter((r: any) => {
      if (!r) return false;
      const isSample =
        r.provenance === 'ai_generated_sample' ||
        r.isSample === true ||
        r.reviewStatus === 'PENDING_ADMIN_REVIEW';
      if (!includeSample && isSample) return false;

      const title = String(r.productName || r.product_name || r.title || r.subject || '').toLowerCase();
      const cat = String(r.category || 'General').trim();
      const ctry = String(r.buyerCountry || r.country || 'International').trim();
      const normKey = `${title.replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 60)}|${ctry.toLowerCase()}`;
      if (normKey !== '|' && seen.has(normKey)) return false;

      if (q && !`${title} ${cat} ${ctry} ${String(r.company_name || r.buyerCompany || '')}`.toLowerCase().includes(q)) {
        return false;
      }
      if (country && country !== 'all' && !ctry.toLowerCase().includes(country)) {
        return false;
      }
      if (category && category !== 'all' && !cat.toLowerCase().includes(category)) {
        return false;
      }
      if (normKey !== '|') seen.add(normKey);

      if (isSample) {
        sampleCount += 1;
      } else {
        realCount += 1;
        countryTotals[ctry] = (countryTotals[ctry] || 0) + 1;
        categoryTotals[cat] = (categoryTotals[cat] || 0) + 1;
      }
      return true;
    });

    if (sort === 'price_desc') {
      filtered.sort((a: any, b: any) => Number(b.targetPriceUsd || b.target_price || 0) - Number(a.targetPriceUsd || a.target_price || 0));
    } else if (sort === 'deadline_asc') {
      filtered.sort((a: any, b: any) => String(a.expiryDate || '9999').localeCompare(String(b.expiryDate || '9999')));
    }

    const total = filtered.length;
    const start = (page - 1) * limit;
    const slice = filtered.slice(start, start + limit);

    return res.json({
      success: true,
      page,
      limit,
      total,
      realCount,
      sampleCount,
      hasMore: start + limit < total,
      nextPage: start + limit < total ? page + 1 : null,
      countryTotals,
      categoryTotals,
      items: slice
    });
  });

  app.get('/api/v1/admin/tenders/source-health', (_req, res) => {
    const all = getPlatformRfqs() || [];
    let realPlatform = 0;
    let sampleRecords = 0;
    for (const r of all) {
      const isSample =
        r?.provenance === 'ai_generated_sample' ||
        r?.isSample === true ||
        r?.reviewStatus === 'PENDING_ADMIN_REVIEW';
      if (isSample) sampleRecords += 1;
      else realPlatform += 1;
    }
    res.json({
      success: true,
      checkedAtIso: new Date().toISOString(),
      sources: [
        {
          id: 'world_bank_procnotices',
          name: 'World Bank Procurement Notices (Open API)',
          type: 'PUBLIC_TENDER_API',
          ...sourceHealthState.worldBank
        },
        {
          id: 'eu_ted_v3',
          name: 'EU Tenders Electronic Daily (TED v3 Open API)',
          type: 'PUBLIC_TENDER_API',
          ...sourceHealthState.euTed
        },
        {
          id: 'ungm',
          name: 'UNGM (United Nations Global Marketplace)',
          type: 'PUBLIC_TENDER_API',
          ...sourceHealthState.ungm
        },
        {
          id: 'trade_heaven_platform',
          name: 'Trade Heaven Platform RFQs',
          type: 'FIRST_PARTY_PLATFORM',
          status: 'healthy',
          realCount: realPlatform
        },
        {
          id: 'sample_ai_demand',
          name: 'Sample / AI-Generated Market Demand (Excluded from Real Totals)',
          type: 'SAMPLE_SEPARATE',
          status: 'isolated',
          sampleCount: sampleRecords
        }
      ]
    });
  });
}
