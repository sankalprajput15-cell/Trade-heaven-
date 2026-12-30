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
  provenance: 'public_tender_api';
  isVerifiedPublicTender: true;
  isSample: false;
  freshnessIso: string;
}

interface CachedTenderPage {
  expiresAt: number;
  fetchedAtIso: string;
  totalAvailable: number;
  items: PublicTenderNotice[];
}

const TENDER_CACHE = new Map<string, CachedTenderPage>();
const TENDER_CACHE_TTL_MS = 15 * 60 * 1000;
const WB_API_BASE = 'https://search.worldbank.org/api/v2/procnotices';

const sourceHealthState = {
  worldBank: {
    status: 'unknown' as 'healthy' | 'degraded' | 'unknown',
    lastCheckedIso: '',
    lastLatencyMs: 0,
    lastTotalAvailable: 0,
    lastError: ''
  }
};

function inferCategoryFromNotice(text: string): string {
  const s = text.toLowerCase();
  if (/\b(solar|photovoltaic|pv|renewable|wind\s*power|battery\s*storage|grid|substation|electricity|transformer|power)\b/.test(s)) return 'Energy & Solar';
  if (/\b(generator|genset|machinery|excavator|pump|tractor|crane|equipment|vehicle|truck|ambulance|bus)\b/.test(s)) return 'Industrial Machinery';
  if (/\b(hospital|health|medical|pharma|clinic|diagnostic|laboratory|vaccine|surgical)\b/.test(s)) return 'Medical & Healthcare';
  if (/\b(road|bridge|highway|building|school|housing|construction|water\s*supply|sewerage|sanitation|irrigation|pipe|cement)\b/.test(s)) return 'Construction & Infrastructure';
  if (/\b(ict|software|computer|server|network|fiber|telecom|electronic|digital|data\s*center)\b/.test(s)) return 'Electronics & ICT';
  if (/\b(rice|wheat|grain|seed|fertilizer|agriculture|irrigation|livestock|food|dairy|fish)\b/.test(s)) return 'Agriculture & Food';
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
    provenance: 'public_tender_api',
    isVerifiedPublicTender: true,
    isSample: false,
    freshnessIso: fetchedAtIso
  };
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

export async function fetchWorldBankPublicTenders(params: {
  q?: string;
  country?: string;
  category?: string;
  page?: number;
  limit?: number;
  futureOnly?: boolean;
}) {
  const q = String(params.q || '').trim();
  const country = String(params.country || '').trim();
  const category = String(params.category || '').trim();
  const page = Math.max(1, Math.min(500, Math.floor(Number(params.page) || 1)));
  const limit = Math.max(1, Math.min(100, Math.floor(Number(params.limit) || 24)));
  const futureOnly = params.futureOnly !== false;
  const offset = (page - 1) * limit;

  const cacheKey = `${q.toLowerCase()}|${country.toLowerCase()}|${page}|${limit}|${futureOnly ? 'fut' : 'all'}`;
  const now = Date.now();
  const cached = TENDER_CACHE.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    const filtered = category && category.toUpperCase() !== 'ALL'
      ? cached.items.filter(it => it.category.toLowerCase().includes(category.toLowerCase()))
      : cached.items;
    return {
      success: true,
      source: 'World Bank Procurement Notices',
      cached: true,
      freshnessIso: cached.fetchedAtIso,
      page,
      limit,
      totalAvailable: cached.totalAvailable,
      realCount: filtered.length,
      sampleCount: 0,
      hasMore: offset + limit < cached.totalAvailable,
      nextPage: offset + limit < cached.totalAvailable ? page + 1 : null,
      facets: buildFacets(filtered),
      items: filtered
    };
  }

  const queryParts: string[] = [];
  if (q) queryParts.push(q);
  if (country && country.toUpperCase() !== 'ALL') queryParts.push(country);
  const qterm = queryParts.join(' ').trim();

  const fetchRows = futureOnly && offset === 0 ? Math.max(limit, 100) : limit;
  const url = new URL(WB_API_BASE);
  url.searchParams.set('format', 'json');
  url.searchParams.set('rows', String(fetchRows));
  url.searchParams.set('os', String(offset));
  url.searchParams.set('apilang', 'en');
  url.searchParams.set('notice_type', 'Invitation for Bids');
  url.searchParams.set('srt', 'submission_deadline_date');
  url.searchParams.set('order', 'desc');
  if (qterm) url.searchParams.set('qterm', qterm);

  const startedAt = Date.now();
  const fetchedAtIso = new Date().toISOString();

  try {
    const resp = await fetch(url.toString(), {
      headers: { Accept: 'application/json', 'User-Agent': 'TradeHeaven-PublicTenderReader/1.0' },
      signal: AbortSignal.timeout(8000)
    });
    const latency = Date.now() - startedAt;
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status}`);
    }
    const data: any = await resp.json();
    const rawList: any[] = Array.isArray(data?.procnotices) ? data.procnotices : [];
    const historicalTotal = Number(data?.total) || rawList.length;

    const todayIso = fetchedAtIso.slice(0, 10);
    const seenIds = new Set<string>();
    const seenTitles = new Set<string>();
    const normalized: PublicTenderNotice[] = [];

    for (const raw of rawList) {
      const item = normalizeWbNotice(raw, fetchedAtIso);
      if (!item) continue;
      if (futureOnly && item.submissionDeadline && item.submissionDeadline < todayIso) {
        continue;
      }
      if (country && country.toUpperCase() !== 'ALL') {
        if (!item.country.toLowerCase().includes(country.toLowerCase())) {
          if (!String(raw?.project_name || '').toLowerCase().includes(country.toLowerCase())) continue;
        }
      }
      const normTitle = item.title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 64);
      if (seenIds.has(item.id) || (normTitle && seenTitles.has(normTitle))) continue;
      seenIds.add(item.id);
      if (normTitle) seenTitles.add(normTitle);
      normalized.push(item);
    }

    const totalAvailable = futureOnly
      ? (normalized.length < fetchRows ? offset + normalized.length : historicalTotal)
      : historicalTotal;

    const pageItems = normalized.slice(0, limit);

    sourceHealthState.worldBank = {
      status: 'healthy',
      lastCheckedIso: fetchedAtIso,
      lastLatencyMs: latency,
      lastTotalAvailable: totalAvailable,
      lastError: ''
    };

    if (TENDER_CACHE.size > 300) {
      const oldestKey = TENDER_CACHE.keys().next().value;
      if (oldestKey) TENDER_CACHE.delete(oldestKey);
    }
    TENDER_CACHE.set(cacheKey, {
      expiresAt: Date.now() + TENDER_CACHE_TTL_MS,
      fetchedAtIso,
      totalAvailable,
      items: pageItems
    });

    const filtered = category && category.toUpperCase() !== 'ALL'
      ? pageItems.filter(it => it.category.toLowerCase().includes(category.toLowerCase()))
      : pageItems;

    return {
      success: true,
      source: 'World Bank Procurement Notices',
      cached: false,
      freshnessIso: fetchedAtIso,
      page,
      limit,
      totalAvailable,
      historicalTotal,
      realCount: filtered.length,
      sampleCount: 0,
      hasMore: offset + limit < totalAvailable && (futureOnly ? normalized.length > limit : true),
      nextPage: offset + limit < totalAvailable && (futureOnly ? normalized.length > limit : true) ? page + 1 : null,
      facets: buildFacets(filtered),
      items: filtered
    };
  } catch (err: any) {
    sourceHealthState.worldBank = {
      status: 'degraded',
      lastCheckedIso: fetchedAtIso,
      lastLatencyMs: Date.now() - startedAt,
      lastTotalAvailable: sourceHealthState.worldBank.lastTotalAvailable,
      lastError: String(err?.message || 'Network error')
    };
    return {
      success: true,
      source: 'World Bank Procurement Notices',
      degraded: true,
      message: 'Public tender source temporarily unreachable. Showing no fabricated results.',
      freshnessIso: fetchedAtIso,
      page,
      limit,
      totalAvailable: 0,
      realCount: 0,
      sampleCount: 0,
      hasMore: false,
      nextPage: null,
      facets: { countryTotals: {}, categoryTotals: {} },
      items: []
    };
  }
}

export function mountPublicTenderRoutes(
  app: express.Application,
  getPlatformRfqs: () => any[]
) {
  // Real-time public international tenders (World Bank Procurement Notices API)
  app.get('/api/v1/tenders/search', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const result = await fetchWorldBankPublicTenders({
      q: String(req.query.q || req.query.keyword || '').trim(),
      country: String(req.query.country || '').trim(),
      category: String(req.query.category || '').trim(),
      page: Number(req.query.page || 1),
      limit: Number(req.query.limit || 24),
      futureOnly: String(req.query.futureOnly ?? 'true').toLowerCase() !== 'false'
    });
    return res.json(result);
  });

  // Scalable paginated platform RFQ search (separates real vs sample counts, zero 40/51 caps!)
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

  // Admin & transparent source health check (never mixes sample counts into real totals)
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
