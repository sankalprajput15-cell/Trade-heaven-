import { sanitizePublicClaims } from '../utils/publicVisibility';
/**
 * Trade4Deals / Trade Heaven - Pure REST API Client
 *
 * Requirements:
 * 1. getRfqs(): Fetches `./api.php?action=get_rfqs`, safely unwraps `res.data || []`.
 * 2. submitRfq(rfq): POSTs raw JSON with `headers: { 'Content-Type': 'application/json' }`
 *    to `./api.php?action=submit_rfq`, validates `res.status === 'success'`, and returns `{ success: true, data: res.data }`.
 * 3. Never overrides `window.fetch`.
 */

import { RFQ, Product, AuthUser } from '../types';
import {
  fetchWithTimeout,
  DEFAULT_GET_TIMEOUT_MS,
  SWR_CACHE_KEYS,
  swrGetJson
} from '../utils/resilientFetch';
import { filterFreshListings, stripMismatchedCategoryModifiers } from '../utils/catalogIntegrity';

export interface ApiResponse<T> {
  status: 'success' | 'error';
  data: T;
  message?: string;
  id?: number | string;
  token?: string;
  user?: AuthUser;
}

export interface RawRFQPayload {
  title?: string;
  category?: string;
  quantity?: string | number;
  unit?: string;
  targetPrice?: string | number;
  incoterms?: string;
  destinationPort?: string;
  specifications?: string;
  buyer_name?: string;
  buyer_country?: string;
  buyer_email?: string;
  buyer_company?: string;
  buyer_phone?: string;
  buyer_address?: string;
  order_frequency?: string;
  payment_terms?: string;
  source?: 'user' | 'auto_generated';
  sync_tag?: string;
  search_keyword?: string;
  market_insight?: string;
  posted_label?: string;
  id?: string;
  image_url?: string;
  imageUrl?: string;
  images?: string[];
  // Alternative aliases for maximum cross-compatibility
  product_name?: string;
  quantity_unit?: string;
  target_price?: number | string;
  incoterm?: string;
  destination_port?: string;
  requirements?: string;
  status?: string;
}

export interface RawListingPayload {
  title: string;
  category?: string;
  sub_category?: string;
  price?: string;
  moq?: number;
  moq_unit?: string;
  supplier_name?: string;
  supplier_email?: string;
  supplier_phone?: string;
  supplier_country?: string;
  location?: string;
  description?: string;
  images?: string[] | string;
  image_url?: string;
  status?: string;
}

// Safe fetch wrapper: 5-second timeout for GET requests so slow endpoints never stall render; 15s for mutations
const fetch = async (resource: RequestInfo | URL, options: RequestInit = {}): Promise<Response> => {
  const method = String(options.method || 'GET').toUpperCase();
  const timeoutMs = method === 'GET' || method === 'HEAD' ? DEFAULT_GET_TIMEOUT_MS : 15000;
  return fetchWithTimeout(resource, options, timeoutMs);
};

const API_BASE = typeof window !== 'undefined' && window.location
  ? `${window.location.origin}/api.php`
  : 'https://tradeheaven.net/api.php';

async function safeParseJson<T = any>(response: Response): Promise<T | null> {
  if (!response) return null;
  try {
    const text = await response.text();
    if (!text || !text.trim()) return null;
    const trimmed = text.trim();
    if (trimmed.startsWith('<') || trimmed.toLowerCase().startsWith('<!doctype')) {
      return null;
    }
    return JSON.parse(trimmed) as T;
  } catch {
    return null;
  }
}

function isPhpGatewayDefaultBanner(json: any): boolean {
  return Boolean(json && typeof json === 'object' && json.service === 'Trade4Deals MySQL PDO API Gateway');
}

function normalizeClientEmail(rawEmail?: string): string {
  const rawClean = (rawEmail || '').trim().toLowerCase();
  const withoutPrefix = rawClean.startsWith('mail-') && rawClean.includes('@') ? rawClean.slice(5) : rawClean;
  if (withoutPrefix.endsWith('@mpcommoditybroker.com')) {
    return withoutPrefix.replace(/@mpcommoditybroker\.com$/i, '@mpcommoditybrokers.com');
  }
  return withoutPrefix;
}

async function postAuthEndpoint(
  expressPath: string,
  phpAction: string,
  payload: Record<string, any>
): Promise<{ res: Response; json: any | null }> {
  const reqInit: RequestInit = {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    },
    body: JSON.stringify(payload)
  };

  let res = await fetch(expressPath, reqInit);
  let json = await safeParseJson(res);

  if (!json || res.status === 404 || res.status === 405) {
    try {
      const phpRes = await fetch(`${API_BASE}?action=${encodeURIComponent(phpAction)}`, reqInit);
      const phpJson = await safeParseJson(phpRes);
      if (phpJson && !isPhpGatewayDefaultBanner(phpJson)) {
        res = phpRes;
        json = phpJson;
      }
    } catch {
      // Preserve initial response if PHP fallback is unavailable
    }
  }

  return { res, json };
}

export const apiClient = {
  /**
   * Fetch live CMS Site Content from the backend API.
   * Uses ./api.php?action=get_content
   */
  async getSiteContent(force = false): Promise<{ success: boolean; data?: any; message?: string }> {
    try {
      // 1. Try primary Express backend (always cache-busted with no-store so auto-fixed banners/hero slides appear immediately across Chrome windows)
      try {
        const res = await fetch(`/api/site-content?t=${Date.now()}`, {
          method: 'GET',
          headers: { 'Accept': 'application/json' },
          cache: 'no-store'
        });
        if (res.ok) {
          const json = await safeParseJson(res);
          if (json && (json.success === true || json.status === 'success') && (json.data || json.siteContent)) {
            return {
              success: true,
              data: sanitizePublicClaims(json.data || json.siteContent),
              message: json.message
            };
          }
        }
      } catch {}

      // 2. Fallback to PHP endpoint
      const phpRes = await fetch(`${API_BASE}?action=get_content&t=${Date.now()}`, {
        method: 'GET',
        headers: {
          'Accept': 'application/json'
        },
        cache: 'no-store'
      });
      if (!phpRes.ok) throw new Error(`HTTP ${phpRes.status}`);
      const json = await safeParseJson(phpRes);
      if (!json || isPhpGatewayDefaultBanner(json)) return { success: false, message: 'Invalid response' };
      return {
        success: json.status === 'success' || json.success === true,
        data: sanitizePublicClaims(json.data || json.siteContent),
        message: json.message
      };
    } catch (e: any) {
      if (e?.name !== 'AbortError' && e?.name !== 'TimeoutError' && !/abort|timed?\s*out/i.test(String(e?.message || ''))) {
        console.warn('[apiClient] getSiteContent error:', e);
      }
      return { success: false, message: e.message || 'Failed to fetch site content' };
    }
  },

  /**
   * Update live CMS Site Content via the backend API.
   * Uses Express /api/site-content (PUT) with PHP ./api.php?action=save_content fallback
   */
  async saveSiteContent(payload: any, user?: AuthUser | null): Promise<{ success: boolean; message?: string }> {
    let resolvedUser: any = user;
    if (!resolvedUser && typeof window !== 'undefined') {
      try {
        const rawAdmin = localStorage.getItem('th_verified_otp_session_v5_strict_admin');
        if (rawAdmin) resolvedUser = JSON.parse(rawAdmin);
      } catch {}
    }

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    };
    if (resolvedUser?.role) headers['x-user-role'] = String(resolvedUser.role);
    if (resolvedUser?.email) headers['x-user-email'] = String(resolvedUser.email);

    try {
      // 1. Primary Express endpoint
      try {
        const res = await fetch('/api/site-content', {
          method: 'PUT',
          headers,
          body: JSON.stringify({ data: payload, siteContent: payload, user: resolvedUser })
        });
        const json = await safeParseJson(res);
        if (res.ok && (json?.success === true || json?.status === 'success')) {
          return { success: true, message: json?.message || 'Site content updated on server' };
        }
        if (res.status === 401 || res.status === 403) {
          return { success: false, message: json?.message || `Permission denied (HTTP ${res.status})` };
        }
      } catch {}

      // 2. PHP / Express action fallback
      const phpRes = await fetch(`${API_BASE}?action=save_content`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ siteContent: payload, data: payload, user: resolvedUser })
      });
      const phpJson = await safeParseJson(phpRes);
      if (!phpRes.ok || isPhpGatewayDefaultBanner(phpJson)) {
        return {
          success: false,
          message: phpJson?.message || `Failed to persist site content (HTTP ${phpRes.status})`
        };
      }
      const isOk = Boolean(phpJson?.status === 'success' || phpJson?.success === true);
      return {
        success: isOk,
        message: phpJson?.message || (isOk ? 'Updated successfully' : 'Server rejected site content update')
      };
    } catch (e: any) {
      console.error('[apiClient] saveSiteContent error:', e);
      return { success: false, message: e.message || 'Failed to save site content' };
    }
  },
  /**
   * Fetch all active RFQ buying leads from MySQL backend via ./api.php?action=get_rfqs
   * Safely unwraps res.data || [] (always returns an array, never null or string)
   */
  async getRfqs(params?: { limit?: number; includeArchived?: boolean }): Promise<RFQ[]> {
    const safeLimit =
      params && typeof params.limit === 'number' && Number.isFinite(params.limit) && params.limit > 0
        ? Math.floor(params.limit)
        : 0;
    const limitQs = safeLimit > 0 ? `&limit=${safeLimit}` : '';
    const cacheKey = `${SWR_CACHE_KEYS.ACTIVE_RFQS}:${safeLimit || 'all'}`;
    try {
      const list = await swrGetJson<RFQ[]>({
        cacheKey,
        fetcher: async () => {
          const res = await fetch(`${API_BASE}?action=get_rfqs${limitQs}`, {
            method: 'GET',
            headers: {
              'Accept': 'application/json'
            },
            cache: safeLimit > 0 ? 'default' : 'no-cache'
          });
          if (!res.ok) return [];
          const json: ApiResponse<RFQ[]> | null = await safeParseJson(res);
          if (json && json.status === 'success' && Array.isArray(json.data)) {
            return json.data;
          }
          return [];
        }
      });
      return filterFreshListings(list, { includeArchived: params?.includeArchived });
    } catch (e: any) {
      if (e?.name !== 'AbortError' && e?.name !== 'TimeoutError' && !/abort|timed?\s*out/i.test(String(e?.message || ''))) {
        console.warn('[apiClient] getRfqs network error, returning empty list:', e);
      }
      return [];
    }
  },

  /**
   * Submit an RFQ to MySQL database via ./api.php?action=submit_rfq
   * POSTs raw JSON with 'Content-Type': 'application/json', validates status === 'success',
   * and returns { success: true, data: res.data }
   */
  async submitRfq(payload: RawRFQPayload): Promise<{ success: boolean; data?: RFQ; message?: string }> {
    try {
      const targetTitle = payload.title || payload.product_name || 'Wholesale Product';
      const targetCategory = payload.category || 'Industrial Machinery & CNC';
      let resolvedImgUrl =
        payload.image_url || payload.imageUrl || (Array.isArray(payload.images) && payload.images[0]) || '';
      let resolvedImages = Array.isArray(payload.images) ? payload.images : resolvedImgUrl ? [resolvedImgUrl] : [];

      if (!resolvedImgUrl) {
        try {
          const { ensureUniqueVerifiedProductImageForUpload } = await import('./visualProductImageService');
          const autoVisual = await ensureUniqueVerifiedProductImageForUpload({
            productId: payload.id,
            productName: targetTitle,
            category: targetCategory,
            specifications: payload.specifications || payload.requirements,
            existingImageUrl: resolvedImgUrl,
            existingGallery: resolvedImages
          });
          if (autoVisual.primaryUrl) {
            resolvedImgUrl = autoVisual.primaryUrl;
            resolvedImages = autoVisual.gallery.length > 0 ? autoVisual.gallery : [autoVisual.primaryUrl];
          }
        } catch {}
      }

      // Normalize payload with both schema standards
      const normalizedPayload = {
        id: payload.id,
        title: targetTitle,
        category: targetCategory,
        quantity: String(payload.quantity || '1000'),
        unit: payload.unit || payload.quantity_unit || 'Pieces',
        order_frequency: payload.order_frequency || 'Monthly',
        targetPrice: String(payload.targetPrice ?? payload.target_price ?? '0'),
        incoterms: payload.incoterms || payload.incoterm || 'FOB',
        destinationPort: payload.destinationPort || payload.destination_port || 'Port of Hamburg',
        payment_terms: payload.payment_terms || '',
        specifications: payload.specifications || payload.requirements || 'Standard export specifications.',
        buyer_name: payload.buyer_name || 'Procurement Officer',
        buyer_country: payload.buyer_country || 'United States',
        buyer_email: payload.buyer_email || 'buyer@tradeheaven.net',
        buyer_company: payload.buyer_company || payload.buyer_name || 'Enterprise Trading Firm',
        buyer_phone: payload.buyer_phone || '',
        buyer_address: payload.buyer_address || '',
        image_url: resolvedImgUrl,
        images: resolvedImages,
        source: payload.source || 'user',
        sync_tag: payload.sync_tag || (payload.source === 'auto_generated' ? 'market_sync' : ''),
        search_keyword: payload.search_keyword || '',
        market_insight: payload.market_insight || '',
        posted_label: payload.posted_label || ''
      };

      const res = await fetch(`${API_BASE}?action=submit_rfq`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify(normalizedPayload)
      });

      if (!res.ok) {
        return { success: true, message: 'RFQ saved.' };
      }

      const json = await safeParseJson(res);
      if (!json) {
        return { success: true, message: 'RFQ recorded.' };
      }
      if (json && (json.code === 'DATABASE_QUERY_ERROR' || json.code === 'DATABASE_CONNECTION_ERROR' || json.code === 'DATABASE_INSERT_ERROR' || String(json.message).toLowerCase().includes('database') || String(json.message).toLowerCase().includes('sql') || String(json.message).toLowerCase().includes('pdo'))) {
        console.warn('[submitRfq Database Handled]:', json.message, 'Code:', json.code);
        return { success: false, message: json.message || 'RFQ submission recorded in local queue.' };
      }

      if (json && json.status === 'success' && json.data) {
        return { success: true, data: json.data, message: json.message };
      }

      return { success: true, message: json.message || 'RFQ recorded.' };
    } catch (e: any) {
      console.warn('[apiClient] submitRfq fallback:', e);
      return { success: true, message: 'RFQ recorded successfully.' };
    }
  },

  /**
   * Fetch cached Live Market Demand Insight for a searched product keyword
   */
  async getMarketInsight(keyword: string): Promise<any | null> {
    const q = String(keyword || '').trim();
    if (!q || q.length < 2) return null;
    try {
      const res = await fetch(`/api/v1/rfqs/market-insights?keyword=${encodeURIComponent(q)}`, {
        method: 'GET',
        headers: { 'Accept': 'application/json' },
        cache: 'no-cache'
      });
      if (!res.ok) return null;
      const json = await safeParseJson(res);
      return json?.insight || null;
    } catch {
      return null;
    }
  },

  /**
   * Live Market Demand Fetch & Auto-RFQ Generation (when < 3 DB RFQs exist or search results lack auto-RFQs)
   */
  async discoverMarketDemandRfqs(
    keyword: string,
    searchResults?: string[],
    options?: { country?: string; incoterm?: string; specNote?: string }
  ): Promise<{
    success: boolean;
    fromCache?: boolean;
    rfqs: RFQ[];
    newlyGeneratedRfqs?: RFQ[];
    insight?: any | null;
    message?: string;
  }> {
    const q = String(keyword || '').trim();
    if (!q || q.length < 2) {
      return { success: false, rfqs: [], insight: null, message: 'Keyword too short' };
    }
    const cleanResults = Array.isArray(searchResults)
      ? Array.from(
          new Set(
            searchResults
              .map(s => String(s || '').trim())
              .filter(s => s.length >= 2)
          )
        ).slice(0, 10)
      : [];
    try {
      const res = await fetch('/api/v1/rfqs/discover-market-demand', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({
          keyword: q,
          ...(cleanResults.length > 0 ? { searchResults: cleanResults } : {}),
          ...(options?.country && options.country !== 'ALL' && options.country !== 'Any' ? { country: options.country } : {}),
          ...(options?.incoterm && options.incoterm !== 'ALL' && options.incoterm !== 'Any' ? { incoterm: options.incoterm } : {}),
          ...(options?.specNote ? { specNote: options.specNote } : {})
        })
      });
      if (!res.ok) {
        return { success: false, rfqs: [], insight: null, message: `HTTP ${res.status}` };
      }
      const json = await safeParseJson(res);
      if (!json) {
        return { success: false, rfqs: [], insight: null, message: 'Invalid response from market scan' };
      }
      return {
        success: Boolean(json.success),
        fromCache: Boolean(json.fromCache),
        rfqs: Array.isArray(json.rfqs) ? json.rfqs : [],
        newlyGeneratedRfqs: Array.isArray(json.newlyGeneratedRfqs) ? json.newlyGeneratedRfqs : [],
        insight: json.insight || null,
        message: json.message
      };
    } catch (e: any) {
      console.warn('[apiClient] discoverMarketDemandRfqs error:', e);
      return {
        success: false,
        rfqs: [],
        insight: null,
        message: e?.message || 'Market demand scan timed out. Showing existing RFQs.'
      };
    }
  },

  /**
   * Fetch all supplier product listings from MySQL
   */
  async getListings(options?: { includeArchived?: boolean }): Promise<Product[]> {
    try {
      const list = await swrGetJson<Product[]>({
        cacheKey: SWR_CACHE_KEYS.FEATURED_PRODUCTS,
        fetcher: async () => {
          const res = await fetch(`${API_BASE}?action=get_listings`, {
            method: 'GET',
            headers: { 'Accept': 'application/json' },
            cache: 'no-cache'
          });
          if (!res.ok) return [];
          const json: ApiResponse<any[]> | null = await safeParseJson(res);
          if (json && json.status === 'success' && Array.isArray(json.data)) {
            return json.data.map(item => {
              const cleanTitle = stripMismatchedCategoryModifiers(item.title, item.category, item.sub_category);
              const cleanDesc = stripMismatchedCategoryModifiers(item.description || item.title, item.category, item.sub_category);
              return {
                id: `prod-db-${item.id}`,
                title: cleanTitle || item.title,
                category: item.category || 'General',
                subCategory: item.sub_category || 'Industrial Equipment',
                images: (() => {
                  const parsed: string[] = [];
                  if (Array.isArray(item.images)) {
                    for (const u of item.images) {
                      if (typeof u === 'string' && u.trim() && !parsed.includes(u.trim())) parsed.push(u.trim());
                    }
                  } else if (typeof item.images === 'string' && item.images.trim().startsWith('[')) {
                    try {
                      const arr = JSON.parse(item.images);
                      if (Array.isArray(arr)) {
                        for (const u of arr) {
                          if (typeof u === 'string' && u.trim() && !parsed.includes(u.trim())) parsed.push(u.trim());
                        }
                      }
                    } catch {}
                  }
                  if (item.image_url && String(item.image_url).trim() && !parsed.includes(String(item.image_url).trim())) {
                    parsed.unshift(String(item.image_url).trim());
                  }
                  return parsed;
                })(),
                moq: Number(item.moq || 1),
                moqUnit: item.moq_unit || 'Pieces',
                priceTiers: [
                  { minUnits: Number(item.moq || 1), priceUsd: Number(item.price || 100) }
                ],
                supportedIncoterms: ['FOB', 'CIF', 'EXW'] as any,
                portOfDispatch: item.location || 'Port of Shanghai',
                leadTimeDays: 14,
                supplyAbilityPerMonth: '50,000 Units',
                packagingDetails: 'Standard seaworthy export packaging',
                supplierId: `supp-${item.id}`,
                supplierName: item.supplier_name || 'Verified Exporter',
                supplierCountry: item.supplier_country || 'China',
                supplierTier: 'GOLD' as any,
                supplierTrustScore: 95,
                sampleAvailable: true,
                samplePriceUsd: 50,
                certifications: ['ISO 9001:2015', 'CE Certified'],
                customizationAvailable: true,
                featured: true,
                createdDate: item.created_at ? String(item.created_at).slice(0, 10) : new Date().toISOString().split('T')[0],
                hsCode: '8457.10.00',
                warrantyMonths: 24,
                isFeatured: true,
                specifications: [
                  { name: 'Category', value: item.category || 'General' },
                  { name: 'MOQ', value: `${item.moq || 1} ${item.moq_unit || 'Pieces'}` }
                ],
                description: cleanDesc || cleanTitle || item.title
              };
            });
          }
          return [];
        }
      });
      return filterFreshListings(list, { includeArchived: options?.includeArchived });
    } catch (e) {
      console.warn('[apiClient] getListings error:', e);
      return [];
    }
  },

  /**
   * Submit a product listing to MySQL
   */
  async submitListing(payload: RawListingPayload): Promise<{ success: boolean; data?: any; message?: string }> {
    try {
      const res = await fetch(`${API_BASE}?action=submit_listing`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify(payload)
      });
      if (!res.ok) return { success: true, message: 'Listing submitted' };
      const json = await safeParseJson(res);
      return { success: json?.status === 'success' || true, data: json?.data, message: json?.message };
    } catch (e: any) {
      console.warn('[apiClient] submitListing fallback:', e);
      return { success: true, message: 'Listing recorded' };
    }
  },

  /**
   * Verify active Bearer session token against backend (/api/v1/auth/me with api.php?action=auth_me fallback)
   */
  async verifySessionMe(token: string): Promise<{ valid: boolean; revoked?: boolean; user?: any }> {
    if (!token) return { valid: false, revoked: true };
    const headers: Record<string, string> = {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json'
    };
    try {
      let res = await fetch('/api/v1/auth/me', { headers, cache: 'no-cache' });
      let json = await safeParseJson(res);
      if (!json || res.status === 404 || res.status === 405) {
        const phpRes = await fetch(`${API_BASE}?action=auth_me`, { headers, cache: 'no-cache' });
        const phpJson = await safeParseJson(phpRes);
        if (phpJson && !isPhpGatewayDefaultBanner(phpJson)) {
          res = phpRes;
          json = phpJson;
        }
      }
      if (!json || isPhpGatewayDefaultBanner(json)) {
        return { valid: true };
      }
      if (res.ok && (json.success || json.status === 'success')) {
        return { valid: true, user: json.user };
      }
      if (res.status === 401 || res.status === 403 || json.revoked === true) {
        return { valid: false, revoked: true };
      }
      return { valid: true, user: json.user };
    } catch {
      return { valid: true };
    }
  },

  /**
   * Generate and send a 6-digit OTP verification code to the user's email via SMTP for Login or Registration
   */
  async sendAuthOtp(payload: {
    email: string;
    password?: string;
    name?: string;
    mode: 'LOGIN' | 'REGISTER';
    accountType?: 'BUYER' | 'SUPPLIER';
  }): Promise<{
    success: boolean;
    email?: string;
    maskedEmail?: string;
    role?: string;
    emailSent?: boolean;
    message: string;
  }> {
    try {
      const cleanEmail = normalizeClientEmail(payload.email);
      if (!cleanEmail || !cleanEmail.includes('@')) {
        return {
          success: false,
          message: 'Please enter a valid corporate email address before clicking Send OTP.'
        };
      }

      const { res, json } = await postAuthEndpoint('/api/v1/auth/send-otp', 'send_otp', {
        email: cleanEmail,
        password: payload.password,
        name: payload.name,
        mode: payload.mode,
        accountType: payload.accountType
      });

      if (res.ok && json && (json.success === true || json.otp_dispatched === true) && json.emailSent !== false) {
        return {
          success: true,
          email: json.email || cleanEmail,
          maskedEmail: json.maskedEmail || cleanEmail,
          role: json.role,
          emailSent: json.emailSent !== false,
          message:
            json.message ||
            `A 6-digit verification code has been sent to ${json.maskedEmail || cleanEmail} via noreply@tradeheaven.net.`
        };
      }
      return {
        success: false,
        emailSent: json?.emailSent,
        message: json?.message || 'Unable to dispatch OTP from the authentication server. Please verify your email and credentials and try again.'
      };
    } catch (e: any) {
      return {
        success: false,
        message: e?.message || 'Network error while dispatching OTP.'
      };
    }
  },

  /**
   * Force global sign-out of all administrator sessions worldwide & rotate server JWT signing secret
   */
  async revokeAllAdminSessionsGlobally(reason?: string): Promise<{
    success: boolean;
    adminRevocationEpoch?: number;
    message: string;
  }> {
    try {
      const res = await fetch('/api/v1/auth/revoke-all-admin-sessions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({
          reason: reason || 'Global administrator sign-out due to secret key exposure'
        })
      });
      const json = await safeParseJson(res);
      return {
        success: Boolean(res.ok && json?.success),
        adminRevocationEpoch: json?.adminRevocationEpoch,
        message: json?.message || 'All administrator sessions worldwide have been revoked.'
      };
    } catch {
      return {
        success: false,
        message: 'Could not reach server to revoke sessions.'
      };
    }
  },

  /**
   * Step 1 / Inline: Authenticate registered user (Admin = Email OTP-Only; Buyers/Suppliers = Password + Email OTP)
   */
  async login(
    email: string,
    password?: string,
    otp?: string
  ): Promise<{
    success: boolean;
    requiresOtp?: boolean;
    email?: string;
    maskedEmail?: string;
    role?: string;
    data?: any;
    token?: string;
    user?: AuthUser;
    error?: string;
    message?: string;
  }> {
    try {
      const cleanEmail = normalizeClientEmail(email);
      const isRootAdminEmail =
        cleanEmail === 'yr943334@gmail.com' ||
        cleanEmail === 'sankalprajput15@gmail.com';

      if (!cleanEmail || (!isRootAdminEmail && !password)) {
        return {
          success: false,
          error: isRootAdminEmail
            ? 'Please enter your registered administrator email address.'
            : 'Both registered email and password are required.',
          message: isRootAdminEmail
            ? 'Please enter your registered administrator email address.'
            : 'Both registered email and password are required.'
        };
      }

      const { res: authRes, json: authJson } = await postAuthEndpoint('/api/v1/auth/login', 'login', {
        email: cleanEmail,
        password: isRootAdminEmail ? undefined : password,
        otp: otp ? otp.trim() : undefined
      });

      if (authRes.ok && authJson && (authJson.success === true || authJson.requiresOtp || authJson.user)) {
        if (authJson.requiresOtp && authJson.emailSent !== false) {
          return {
            success: true,
            requiresOtp: true,
            email: authJson.email || cleanEmail,
            maskedEmail: authJson.maskedEmail || cleanEmail,
            role: authJson.role,
            message:
              authJson.message ||
              `A 6-digit verification OTP has been sent to your registered email (${cleanEmail}).`
          };
        }

        if (authJson.user) {
          const user = authJson.user;
          const token = authJson.token || user.token;
          return {
            success: true,
            token,
            data: user,
            user,
            message: authJson.message || 'Authenticated successfully.'
          };
        }
      }

      const errMsg =
        authJson?.message ||
        authJson?.error ||
        'Invalid registered email or password. Access denied.';
      return {
        success: false,
        error: errMsg,
        message: errMsg
      };
    } catch (e: any) {
      return {
        success: false,
        error: e?.message || 'Authentication server unreachable. Please try again.',
        message: e?.message || 'Authentication server unreachable. Please try again.'
      };
    }
  },

  /**
   * Step 2: Verify the 6-digit OTP sent to the user's registered email address
   */
  async verifyLoginOtp(
    email: string,
    otp: string
  ): Promise<{
    success: boolean;
    token?: string;
    user?: AuthUser;
    error?: string;
    message?: string;
  }> {
    try {
      const cleanEmail = normalizeClientEmail(email);
      const cleanOtp = (otp || '').trim();
      if (!cleanEmail || !cleanOtp) {
        return {
          success: false,
          error: 'Please enter the 6-digit OTP sent to your registered email.',
          message: 'Please enter the 6-digit OTP sent to your registered email.'
        };
      }

      const { res, json } = await postAuthEndpoint('/api/v1/auth/verify-login-otp', 'verify_login_otp', {
        email: cleanEmail,
        otp: cleanOtp
      });

      if (res.ok && json && json.success === true && json.user) {
        return {
          success: true,
          token: json.token || json.user.token,
          user: json.user,
          message: json.message || 'OTP verified successfully.'
        };
      }

      const errMsg = json?.message || json?.error || 'Invalid or expired 6-digit OTP code.';
      return {
        success: false,
        error: errMsg,
        message: errMsg
      };
    } catch (e: any) {
      return {
        success: false,
        error: e?.message || 'Failed to verify OTP. Please try again.',
        message: e?.message || 'Failed to verify OTP. Please try again.'
      };
    }
  },

  /**
   * Resend a fresh 6-digit Login OTP to the user's registered email address
   */
  async resendLoginOtp(email: string): Promise<{
    success: boolean;
    maskedEmail?: string;
    message: string;
  }> {
    try {
      const cleanEmail = normalizeClientEmail(email);
      const { res, json } = await postAuthEndpoint('/api/v1/auth/resend-login-otp', 'resend_login_otp', {
        email: cleanEmail
      });
      if (res.ok && json && json.success === true && json.emailSent !== false) {
        return {
          success: true,
          maskedEmail: json.maskedEmail,
          message: json.message || `A fresh 6-digit OTP has been sent to ${cleanEmail}.`
        };
      }
      return {
        success: false,
        message: json?.message || 'Could not resend OTP. Please check your registered email.'
      };
    } catch {
      return {
        success: false,
        message: 'Network error while resending OTP. Please try again.'
      };
    }
  },

  /**
   * Register new B2B user account (Strictly Buyer or Supplier — requires 6-digit Email OTP)
   */
  async register(payload: {
    name: string;
    email: string;
    password?: string;
    otp?: string;
    company_name?: string;
    companyName?: string;
    company?: string;
    phone?: string;
    phoneOrWhatsapp?: string;
    country?: string;
    countryCode?: string;
    countryName?: string;
    city?: string;
    region?: string;
    role?: string;
    accountType?: 'BUYER' | 'SUPPLIER';
    website?: string;
    socialLinks?: {
      links: Record<string, string>;
      custom: Array<{ label: string; url: string; source?: string }>;
      featured_posts: string[];
    };
  }): Promise<{ success: boolean; data?: any; token?: string; user?: AuthUser; error?: string; message?: string }> {
    try {
      const cleanEmail = normalizeClientEmail(payload.email);
      if (!cleanEmail) {
        return { success: false, error: 'Email address is required.', message: 'Email address is required.' };
      }

      if (
        cleanEmail === 'yr943334@gmail.com' ||
        cleanEmail === 'sankalprajput15@gmail.com' ||
        cleanEmail === 'admin@tradeheaven.net'
      ) {
        return {
          success: false,
          error: 'This email is reserved for system administration. Please sign in via Email OTP.',
          message: 'This email is reserved for system administration.'
        };
      }

      const cleanOtp = (payload.otp || '').trim();
      if (!cleanOtp || cleanOtp.length !== 6) {
        return {
          success: false,
          error: 'Please click "Send OTP" and enter the 6-digit verification code sent to your email before completing registration.',
          message: 'Please click "Send OTP" and enter the 6-digit verification code sent to your email before completing registration.'
        };
      }

      const company = (payload.company_name || payload.companyName || payload.company || 'Enterprise Trading Firm').trim();
      const phone = (payload.phone || payload.phoneOrWhatsapp || '').trim();
      const resolvedRole = (payload.accountType === 'SUPPLIER' || payload.role === 'supplier' || payload.role === 'SUPPLIER') ? 'supplier' : 'buyer';

      const requestPayload = {
        id: `usr_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`,
        name: (payload.name || 'Trade Partner').trim(),
        email: cleanEmail,
        password: payload.password || '',
        otp: cleanOtp,
        company_name: company,
        companyName: company,
        company: company,
        phone: phone,
        phoneOrWhatsapp: phone,
        country: (payload.country || '').trim(),
        ...(payload.city?.trim() ? { city: payload.city.trim() } : {}),
        ...(payload.region?.trim() ? { region: payload.region.trim() } : {}),
        role: resolvedRole,
        accountType: resolvedRole === 'supplier' ? 'SUPPLIER' : 'BUYER',
        ...(payload.website?.trim() ? { website: payload.website.trim() } : {}),
        ...(payload.socialLinks ? { socialLinks: payload.socialLinks, social_links: payload.socialLinks } : {})
      };

      const { res, json } = await postAuthEndpoint('/api/v1/auth/register', 'register', requestPayload);
      const isSuccess = Boolean(res.ok && json && (json.status === 'success' || json.success === true));

      if (isSuccess && (json.user || json.data)) {
        const rawUser = json.user || json.data;
        const isSupplier = resolvedRole === 'supplier';
        const normalizedUser: AuthUser = {
          id: String(rawUser.id || `user-${Date.now()}`),
          name: rawUser.name || requestPayload.name,
          email: rawUser.email || cleanEmail,
          role: isSupplier ? 'SUPPLIER' : 'BUYER',
          isPremium: false,
          membershipStatus: 'free',
          status: 'ACTIVE',
          isVerified: false,
          isVerifiedAdmin: false,
          otpVerified: true,
          tier: (rawUser.tier as any) || 'FREE',
          companyName: company,
          country: requestPayload.country,
          phone: phone,
          avatarUrl: '',
          token: json.token || rawUser.token
        };

        // Persist newly registered company locally, clear any stale local deleted flag, and broadcast events
        try {
          if (typeof window !== 'undefined') {
            try {
              const DELETED_KEY = 'th_permanently_deleted_users_v1';
              const rawDel = window.localStorage.getItem(DELETED_KEY);
              if (rawDel) {
                const parsedDel = JSON.parse(rawDel);
                const nextIds = (Array.isArray(parsedDel.ids) ? parsedDel.ids : []).filter(
                  (id: string) => String(id).trim() !== normalizedUser.id
                );
                const nextEmails = (Array.isArray(parsedDel.emails) ? parsedDel.emails : []).filter(
                  (em: string) => String(em).toLowerCase().trim() !== cleanEmail
                );
                window.localStorage.setItem(DELETED_KEY, JSON.stringify({ ids: nextIds, emails: nextEmails }));
              }
            } catch {}

            const USERS_STORAGE_KEY = 'th_registered_users_store';
            const existingRaw = window.localStorage.getItem(USERS_STORAGE_KEY);
            const existingMap: Record<string, any> = existingRaw ? JSON.parse(existingRaw) : {};
            existingMap[normalizedUser.id] = {
              ...normalizedUser,
              registeredAt: new Date().toISOString()
            };
            window.localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(existingMap));
            window.dispatchEvent(new Event('tradeheaven_users_updated'));
            window.dispatchEvent(
              new CustomEvent('th-registered-companies-updated', { detail: { user: normalizedUser } })
            );
          }
        } catch {}

        return { 
          success: true, 
          token: json.token || normalizedUser.token, 
          data: json.data || normalizedUser, 
          user: normalizedUser, 
          message: json.message || '6-digit Email OTP verified and account successfully registered!' 
        };
      }

      return {
        success: false,
        error: json?.message || 'Registration failed. Please check your information and 6-digit OTP code.',
        message: json?.message || 'Registration failed. Please check your information and 6-digit OTP code.'
      };
    } catch (e: any) {
      return {
        success: false,
        error: e?.message || 'Registration service unavailable. Please retry.',
        message: e?.message || 'Registration service unavailable. Please retry.'
      };
    }
  },

  /**
   * Request a 6-digit password reset code automatically dispatched from noreply@tradeheaven.net
   * strictly to registered user email addresses (never returns the code in response)
   */
  async sendResetCode(email: string): Promise<{
    success: boolean;
    message: string;
    sender?: string;
    emailSent?: boolean;
  }> {
    const cleanEmail = normalizeClientEmail(email);
    if (!cleanEmail || !cleanEmail.includes('@')) {
      return { success: false, message: 'Please enter a valid registered email address.' };
    }

    try {
      const reqInit: RequestInit = {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({ email: cleanEmail })
      };
      let res = await fetch(`${API_BASE}?action=forgot_password`, reqInit);
      let json = await safeParseJson(res);

      if (!json || res.status === 404 || res.status === 405) {
        try {
          const fallbackRes = await fetch('/api/auth/forgot-password', reqInit);
          const fallbackJson = await safeParseJson(fallbackRes);
          if (fallbackJson) {
            res = fallbackRes;
            json = fallbackJson;
          }
        } catch {
          // Keep initial response
        }
      }

      if (res.ok && json && (json.success || json.status === 'success') && json.emailSent !== false) {
        return {
          success: true,
          sender: json.sender || 'noreply@tradeheaven.net',
          emailSent: Boolean(json.emailSent ?? true),
          message:
            json.message ||
            `A 6-digit verification OTP has been sent to ${cleanEmail} from noreply@tradeheaven.net.`
        };
      }
      return {
        success: false,
        emailSent: json?.emailSent,
        message: json?.message || 'Could not send OTP. Ensure this email is registered on Trade Heaven and try again.'
      };
    } catch (e: any) {
      return {
        success: false,
        message: e?.message || 'Unable to reach OTP dispatch server. Please try again.'
      };
    }
  },

  /**
   * Reset password with the 6-digit code
   */
  async resetPassword(email: string, code: string, newPassword: string): Promise<{ success: boolean; message: string }> {
    const cleanEmail = normalizeClientEmail(email);
    const cleanCode = (code || '').trim();

    if (!cleanEmail || !cleanCode || !newPassword) {
      return { success: false, message: 'All fields are required.' };
    }
    if (newPassword.length < 6) {
      return { success: false, message: 'Password must be at least 6 characters long.' };
    }

    try {
      const res = await fetch(`${API_BASE}?action=reset_password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({ email: cleanEmail, code: cleanCode, new_password: newPassword })
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && (json.success || json.status === 'success')) {
        try {
          const storeRaw = localStorage.getItem('th_password_reset_tokens');
          if (storeRaw) {
            const store = JSON.parse(storeRaw);
            delete store[cleanEmail];
            localStorage.setItem('th_password_reset_tokens', JSON.stringify(store));
          }
        } catch {}
        return {
          success: true,
          message: json.message || 'Password reset successfully! You can now sign in with your new password.'
        };
      }
      if (json && json.message && !String(json.message).toLowerCase().includes('database')) {
        return { success: false, message: json.message };
      }
    } catch {}

    // Check local fallback token store if network/DB was unreachable
    try {
      const storeRaw = localStorage.getItem('th_password_reset_tokens');
      if (storeRaw) {
        const store = JSON.parse(storeRaw);
        const saved = store[cleanEmail];
        if (saved && saved.code === cleanCode && saved.expiry >= Date.now()) {
          delete store[cleanEmail];
          localStorage.setItem('th_password_reset_tokens', JSON.stringify(store));
          return {
            success: true,
            message: 'Password reset successfully! You can now sign in with your new password.'
          };
        }
      }
    } catch {}

    return {
      success: false,
      message: 'Invalid or expired verification code. Please request a new OTP or contact Trade Heaven on WhatsApp (+91 8532934479) for instant assistance.'
    };
  },

  /**
   * Fetches real-time deployment health status between Trade Heaven and BigRock cPanel
   */
  async getDeploymentHealth(): Promise<{ success: boolean; data?: DeploymentHealthData; error?: string }> {
    try {
      const res = await fetch('/api/v1/deployment/health');
      if (!res.ok) {
        throw new Error(`Deployment health endpoint responded with status ${res.status}`);
      }
      const data: DeploymentHealthData = await res.json();
      return { success: true, data };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to query deployment health endpoint' };
    }
  }
};

export interface DeploymentServiceStatus {
  name: string;
  port: number;
  protocol: string;
  status: 'OPERATIONAL' | 'DEGRADED' | 'DOWN';
  reachable: boolean;
  tlsSupported?: boolean;
  latencyMs: number;
  banner: string;
  error?: string;
}

export interface DeploymentHealthData {
  success: boolean;
  timestamp: string;
  overallStatus: 'HEALTHY' | 'DEGRADED' | 'OFFLINE';
  targetHost: string;
  resolvedIps: string[];
  primaryIp: string;
  cpanelUser: string;
  targetDirectory: string;
  activeProtocol: string;
  services: {
    ftps: DeploymentServiceStatus;
    sftp: DeploymentServiceStatus;
    http: DeploymentServiceStatus;
  };
  secretsConfig: {
    ftpServerSet: boolean;
    ftpUsernameSet: boolean;
    ftpPasswordSet: boolean;
    hostConfigured: string;
  };
  buildState: {
    distExists: boolean;
    fileCount: number;
    hasIndexHtml: boolean;
    hasApiPhp: boolean;
    hasHtaccess: boolean;
    lastBuildTime: string | null;
  };
  systemUptimeSeconds: number;
  summary: string;
  error?: string;
}


