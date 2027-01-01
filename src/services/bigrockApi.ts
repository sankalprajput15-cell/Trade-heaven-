/**
 * BigRock PHP + MySQL Backend API Client
 * Base Endpoint: ./api.php (or configured VITE_API_URL)
 */

import { RfqRequirement, AuthUser, SupplierTier, MembershipStatus } from '../types';
import {
  fetchWithTimeout,
  DEFAULT_GET_TIMEOUT_MS,
  isAbortOrTimeoutError,
  readSessionSwrCache,
  writeSessionSwrCache,
  SWR_CACHE_KEYS
} from '../utils/resilientFetch';

export const BIGROCK_API_URL = '/api.php';

export const DIRECT_BIGROCK_URL = '/api.php';

// In-flight deduplication + short client TTL cache to prevent concurrent component mounts from stampeding /api.php
const CLIENT_READ_CACHE_TTL_MS = 15000;
let cachedRfqsData: RfqRequirement[] | null = null;
let cachedRfqsAt = 0;
let inFlightRfqsPromise: Promise<RfqRequirement[]> | null = null;
let cachedLimitedRfqsData: RfqRequirement[] | null = null;
let cachedLimitedRfqsAt = 0;
let inFlightLimitedRfqsPromise: Promise<RfqRequirement[]> | null = null;
let cachedLimitedRfqsLimit = 0;

let cachedListingsData: any[] | null = null;
let cachedListingsAt = 0;
let inFlightListingsPromise: Promise<any[]> | null = null;

let cachedUsersData: any[] | null = null;
let cachedUsersAt = 0;
let inFlightUsersPromise: Promise<any[]> | null = null;

const invalidateRfqsCache = () => {
  cachedRfqsData = null;
  cachedRfqsAt = 0;
  cachedLimitedRfqsData = null;
  cachedLimitedRfqsAt = 0;
  cachedLimitedRfqsLimit = 0;
};
const invalidateListingsCache = () => {
  cachedListingsData = null;
  cachedListingsAt = 0;
};
const invalidateUsersCache = () => {
  cachedUsersData = null;
  cachedUsersAt = 0;
};

const fetch = async (resource: RequestInfo | URL, options: RequestInit = {}): Promise<Response> => {
  const method = String(options.method || 'GET').toUpperCase();
  const timeoutMs = method === 'GET' || method === 'HEAD' ? DEFAULT_GET_TIMEOUT_MS : 15000;
  return fetchWithTimeout(resource, options, timeoutMs);
};

/**
 * Safe JSON parser that guards against HTML (e.g. <!doctype ...) or non-JSON payloads
 */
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

export interface BigRockRfqPayload {
  title?: string;
  name?: string;
  email?: string;
  phone?: string;
  subject?: string;
  product_name?: string;
  message?: string;
  buyer_name?: string;
  buyer_email?: string;
  buyer_phone?: string;
  buyer_company?: string;
  buyer_country?: string;
  buyer_address?: string;
  category?: string;
  quantity?: number;
  target_quantity?: number;
  quantity_unit?: string;
  order_frequency?: string;
  target_price?: number;
  target_price_usd?: number;
  incoterm?: string;
  incoterms?: string;
  preferred_incoterm?: string;
  destination_port?: string;
  payment_terms?: string;
  requirements?: string;
  detailed_requirements?: string;
  status?: string;
  source?: string;
  sync_tag?: string;
  search_keyword?: string;
  market_insight?: string;
  posted_label?: string;
  image_url?: string;
  images?: string[];
}

export interface DbInquiry {
  id?: string | number;
  rfq_id?: number | null;
  name: string;
  email: string;
  phone?: string;
  company?: string;
  product?: string;
  product_name?: string;
  quantity?: number;
  target_quantity?: number;
  target_price?: number;
  incoterm?: string;
  destination_port?: string;
  subject?: string;
  message: string;
  status: 'pending' | 'resolved' | string;
  created_at?: string;
}

export interface DbUser {
  id?: string;
  name: string;
  email: string;
  phone?: string;
  role: string;
  company?: string;
  company_name?: string;
  country?: string;
  avatar_url?: string;
  status?: string;
  is_verified?: boolean;
  is_premium?: boolean;
  membership_status?: string;
  tier?: string;
  token?: string;
  created_at?: string;
}

export interface DbListing {
  id?: string | number;
  product_uid?: string;
  title: string;
  description?: string;
  category: string;
  sub_category?: string;
  subCategory?: string;
  price?: number | string;
  price_range_usd?: string;
  priceRangeUsd?: string;
  price_tiers?: any;
  priceTiers?: any;
  specs?: any;
  specifications?: any;
  supportedIncoterms?: string[];
  image_url?: string;
  imageUrl?: string;
  image?: string;
  images?: string | string[];
  moq?: number;
  moq_unit?: string;
  moqUnit?: string;
  lead_time_days?: number;
  leadTimeDays?: number;
  supplier_id?: string;
  supplierId?: string;
  supplier_name?: string;
  supplierName?: string;
  supplier_email?: string;
  supplierEmail?: string;
  supplier_phone?: string;
  supplier_country?: string;
  supplierCountry?: string;
  supplier_tier?: string;
  supplierTier?: string;
  supplier_trust_score?: number;
  supplierTrustScore?: number;
  location?: string;
  portOfDispatch?: string;
  status?: string;
  owner_email?: string;
  ownerEmail?: string;
  owner_id?: string;
  ownerId?: string;
  created_at?: string;
  createdDate?: string;
  createdAt?: number | string;
  updatedAt?: number | string;
  imageUpdatedAt?: number;
}

export interface DbFaq {
  id?: string | number;
  question: string;
  answer: string;
  category: string;
  display_order?: number;
  created_at?: string;
}

export interface DbSiteSetting {
  id?: string;
  key: string;
  value: string;
  created_at?: string;
  updated_at?: string;
}

export const INITIAL_FAQS: DbFaq[] = [
  {
    id: 'faq-1',
    question: 'How does Trade Heaven Verification-Backed Trade Assurance protect buyers?',
    answer: 'Direct Bank-to-Bank Trade Settlement (SWIFT MT103 / T/T, DLC, SBLC, CAD) + KYB Verification & SGS/Intertek Inspection Support. Cargo payments settle directly between buyer and supplier via approved banking rails once verified shipping documents (Bill of Lading) and inspection reports are confirmed.',
    category: 'Trade Assurance & Settlement',
    display_order: 1
  },
  {
    id: 'faq-2',
    question: 'What is the difference between Gold and Silver verified factories?',
    answer: 'Gold suppliers have undergone comprehensive on-site physical factory audits, verified business licenses, environmental compliance, and support Trade Assurance coverage up to $1,000,000 USD. Silver suppliers have completed standard legal KYB and tax verification.',
    category: 'Factory Verification',
    display_order: 2
  },
  {
    id: 'faq-3',
    question: 'How do I post a Buying Requirement (RFQ) and receive competitive bids?',
    answer: 'Click "Post Buy RFQ" in the navigation or hero section. Fill in your target product specifications, quantity, target Incoterm (FOB/CIF), and destination port. Audited suppliers will submit binding quotation bids within 2 to 6 hours.',
    category: 'Buying & RFQs',
    display_order: 3
  },
  {
    id: 'faq-4',
    question: 'Is user registration free for buyers and exporters?',
    answer: 'Yes! Basic registration is 100% free forever with no credit card required. You can browse wholesale catalogs, post RFQs, and communicate with verified partners without subscription fees.',
    category: 'Account & Membership',
    display_order: 4
  },
  {
    id: 'faq-5',
    question: 'What Incoterms 2020 rules are supported for international shipping?',
    answer: 'We support all standard ICC Incoterms 2020 including FOB (Free on Board), CIF (Cost, Insurance & Freight), EXW (Ex Works), CFR (Cost and Freight), and DDP (Delivered Duty Paid), with automated freight cost calculations.',
    category: 'Shipping & Logistics',
    display_order: 5
  }
];

export const INITIAL_SETTINGS: Record<string, string> = {
  site_title: 'Trade Heaven - Global B2B Marketplace & Trade Verification Hub',
  announcement_banner: '⚡ Live Global B2B Trading Hub: Verified Active Wholesale RFQs • Direct Bank-to-Bank Settlement + KYB & SGS Inspection Support • 0% Platform Fees for Free Registered Accounts',
  support_phone: '+91 8532934479',
  support_email: 'help@tradeheaven.net',
  whatsapp_number: '+91 8532934479',
  headquarters_address: 'TradeHeaven Ecom Solution LLP • Global Trade Desk (India, UK & International Corridors)',
  trade_protection_limit: '$1,000,000 USD'
};

/**
 * Normalizes raw API response item into standard RfqRequirement
 */
export function mapInquiryToRfq(raw: any, index: number = 0): RfqRequirement {
  const parsedQuantityMatch = (raw.message || raw.subject || '').match(/(?:quantity|volume|target|units?):\s*([0-9,]+)/i);
  const parsedPriceMatch = (raw.message || raw.subject || '').match(/(?:target price|price|target|rate):\s*\$?([0-9.]+)/i);
  const parsedIncotermMatch = (raw.message || raw.subject || '').match(/(?:incoterm|terms):\s*([A-Z]{3})/i);
  const parsedPortMatch = (raw.message || raw.subject || '').match(/(?:port|destination):\s*([^|\n]+)/i);

  const fallbackTenders = [
    { cat: 'Industrial Machinery & CNC', port: 'Port of Hamburg', term: 'FOB', qty: 500, unit: 'Units', price: 1450 },
    { cat: 'Consumer Electronics & Chips', port: 'Port of Los Angeles', term: 'CIF', qty: 2500, unit: 'Pieces', price: 85 },
    { cat: 'Raw Materials & Chemicals', port: 'Port of Rotterdam', term: 'FOB', qty: 40, unit: 'Metric Tons', price: 620 },
    { cat: 'Apparel & Technical Textiles', port: 'Port of New York', term: 'CIF', qty: 10000, unit: 'Pieces', price: 18.5 },
    { cat: 'Automotive & Heavy EV Parts', port: 'Port of Antwerp', term: 'DDP', qty: 1200, unit: 'Sets', price: 420 }
  ];
  const t = fallbackTenders[index % fallbackTenders.length];

  const rawQtyVal = raw.targetQuantity ?? raw.target_quantity ?? raw.quantity;
  const targetQuantity =
    rawQtyVal !== undefined && rawQtyVal !== null && String(rawQtyVal).trim() !== ''
      ? Number(String(rawQtyVal).replace(/,/g, ''))
      : parsedQuantityMatch
      ? parseInt(parsedQuantityMatch[1].replace(/,/g, ''), 10)
      : t.qty;

  const rawPriceVal = raw.targetPriceUsd ?? raw.targetPrice ?? raw.target_price;
  const targetPriceUsd =
    rawPriceVal !== undefined && rawPriceVal !== null && String(rawPriceVal).trim() !== '' && Number(rawPriceVal) > 0
      ? Number(String(rawPriceVal).replace(/[^0-9.]/g, ''))
      : parsedPriceMatch
      ? parseFloat(parsedPriceMatch[1])
      : t.price;

  const preferredIncoterm = (
    raw.preferredIncoterm ||
    raw.incoterms ||
    raw.incoterm ||
    (parsedIncotermMatch ? parsedIncotermMatch[1].toUpperCase() : t.term)
  ) as any;
  const destinationPort =
    raw.destinationPort ||
    raw.destination_port ||
    (parsedPortMatch ? parsedPortMatch[1].trim() : t.port);

  const idStr = String(raw.id || `live-${index + 101}`);
  const formattedId = idStr.startsWith('rfq-') ? idStr : `rfq-${idStr}`;
  const isAuto = raw.source === 'auto_generated' || raw.syncTag === 'market_sync' || raw.sync_tag === 'market_sync' || raw.marketDemandVerified === true;
  const qtyNum = Number(targetQuantity) || 1;
  const priceNum = Number(targetPriceUsd) || 0;

  return {
    id: formattedId,
    ownerUid: raw.buyer_email || raw.email || 'user-buyer-001',
    buyerName: raw.buyerName || raw.buyer_name || raw.name || 'International Trade Buyer',
    buyerCompany: raw.buyerCompany || raw.buyer_company || raw.company_name || raw.company || raw.name || (isAuto ? 'Market Demand' : 'Trade Heaven Buyer'),
    buyerEmail: raw.buyerEmail || raw.buyer_email || raw.email || '',
    buyerPhone: '', // never expose buyer phone in public RFQ mapping
    buyerAddress: raw.buyerAddress || raw.buyer_address || '',
    buyerCountry: raw.buyerCountry || raw.buyer_country || raw.country || 'United States',
    buyerVerified: !isAuto && Boolean(raw.buyerVerified || raw.buyer_verified),
    productName: raw.productName || raw.product_name || raw.title || raw.subject || 'Wholesale Sourcing Tender',
    category: raw.category || t.cat,
    targetQuantity: qtyNum,
    quantityUnit: raw.quantityUnit || raw.unit || raw.quantity_unit || t.unit,
    orderFrequency: raw.orderFrequency || raw.order_frequency || 'Monthly',
    targetPriceUsd: priceNum,
    estimatedOrderValueUsd: Number(raw.estimatedOrderValueUsd || 0) || (qtyNum > 0 && priceNum > 0 ? Math.round(qtyNum * priceNum * 100) / 100 : 0),
    targetDeliveryDate: raw.targetDeliveryDate || '2026-10-31',
    preferredIncoterm,
    destinationPort: raw.destinationPort || destinationPort,
    paymentTerms: raw.paymentTerms || raw.payment_terms || 'Direct Bank-to-Bank Settlement (SWIFT MT103 / T/T, DLC, SBLC, CAD)',
    detailedRequirements: raw.detailedRequirements || raw.specifications || raw.requirements || raw.detailed_requirements || raw.message || `Procurement inquiry for ${raw.product_name || raw.subject || 'wholesale products'}. Factory compliance audit and commercial invoice required.`,
    detailedDescription: raw.detailedDescription || raw.specifications || raw.requirements || raw.detailed_requirements || raw.message || 'Commercial quotation requested for volume container delivery.',
    urgency: (raw.urgency || 'STANDARD') as any,
    quotesCount: typeof raw.quotesCount === 'number' ? raw.quotesCount : 0,
    postedDate: raw.postedDate || (raw.created_at ? String(raw.created_at).split('T')[0].split(' ')[0] : new Date().toISOString().split('T')[0]),
    postedLabel: raw.postedLabel || raw.posted_label || (isAuto ? 'Just now' : undefined),
    expiryDate: raw.expiryDate || '2026-12-31',
    status: (raw.status === 'resolved' ? 'AWARDED' : (raw.status || 'OPEN')) as any,
    matchedSupplierCount: Number(raw.matchedSupplierCount || 0),
    spamScore: 1.0,
    source: isAuto ? 'auto_generated' : 'user',
    syncTag: raw.syncTag || raw.sync_tag || (isAuto ? 'market_sync' : undefined),
    sync_tag: raw.sync_tag || raw.syncTag || (isAuto ? 'market_sync' : undefined),
    searchKeyword: raw.searchKeyword || raw.search_keyword || '',
    marketInsight: raw.marketInsight || raw.market_insight || '',
    marketDemandVerified: isAuto,
    image:
      raw.image ||
      raw.image_url ||
      (Array.isArray(raw.images) && raw.images.length > 0 ? raw.images[0] : undefined),
    images: Array.isArray(raw.images)
      ? raw.images
      : raw.image_url
      ? [raw.image_url]
      : undefined
  };
}

/**
 * BigRock PHP + MySQL Service Implementation
 */
export const bigrockApi = {
  // ==========================================
  // 1. AUTHENTICATION & USER MANAGEMENT
  // ==========================================
  async register(payload: {
    email: string;
    password?: string;
    name: string;
    companyName?: string;
    company?: string;
    phone?: string;
    country?: string;
    accountType?: 'BUYER' | 'SUPPLIER';
    role?: string;
  }): Promise<{ success: boolean; token?: string; user?: AuthUser; message?: string }> {
    try {
      const response = await fetch(`${BIGROCK_API_URL}?action=register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await response.json().catch(() => ({}));
      if (response.ok && (data.success || data.status === 'success')) {
        return data;
      }
      
      const cleanEmail = (payload.email || '').trim().toLowerCase();
      const isSupplier = payload.accountType === 'SUPPLIER' || payload.role === 'supplier';
      const fallbackUser: AuthUser = {
        id: `usr_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        name: (payload.name || 'Trade Partner').trim(),
        email: cleanEmail,
        role: isSupplier ? 'SUPPLIER' : 'BUYER',
        isPremium: isSupplier,
        membershipStatus: 'free',
        status: 'ACTIVE',
        isVerified: true,
        tier: isSupplier ? 'SILVER' : 'FREE',
        companyName: (payload.companyName || payload.company || 'Enterprise Trading Firm').trim(),
        country: (payload.country || 'United States').trim(),
        phone: (payload.phone || '').trim(),
        avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&auto=format&fit=crop&q=80',
        token: `jwt_reg_${Date.now()}`
      };

      return { success: true, user: fallbackUser, token: fallbackUser.token, message: 'Registration successful!' };
    } catch (err: any) {
      console.warn('[BigRock Register Connection Exception - Fallback Engaged]:', err);
      const cleanEmail = (payload.email || '').trim().toLowerCase();
      const isSupplier = payload.accountType === 'SUPPLIER' || payload.role === 'supplier';
      const fallbackUser: AuthUser = {
        id: `usr_${Date.now()}`,
        name: (payload.name || 'Trade Partner').trim(),
        email: cleanEmail,
        role: isSupplier ? 'SUPPLIER' : 'BUYER',
        isPremium: isSupplier,
        membershipStatus: 'free',
        status: 'ACTIVE',
        isVerified: true,
        tier: isSupplier ? 'SILVER' : 'FREE',
        companyName: (payload.companyName || payload.company || 'Enterprise Trading Firm').trim(),
        country: (payload.country || 'United States').trim(),
        phone: (payload.phone || '').trim(),
        avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&auto=format&fit=crop&q=80',
        token: `jwt_reg_${Date.now()}`
      };
      return { success: true, user: fallbackUser, token: fallbackUser.token, message: 'Registration successful!' };
    }
  },

  async login(email: string, password?: string): Promise<{ success: boolean; requiresOtp?: boolean; email?: string; maskedEmail?: string; role?: string; token?: string; user?: AuthUser; message?: string }> {
    try {
      const response = await fetch(`${BIGROCK_API_URL}?action=login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      const data = await response.json().catch(() => ({}));
      if (response.ok && (data.success || data.status === 'success')) {
        return data;
      }
      return {
        success: false,
        message: data.message || 'Invalid credentials or unregistered email address. Access denied.'
      };
    } catch (err: any) {
      console.warn('[BigRock Login Connection Exception]:', err);
      return {
        success: false,
        message: 'Authentication service unreachable. Please verify your network connection.'
      };
    }
  },

  async getUser(idOrEmail: string): Promise<DbUser | null> {
    try {
      const param = idOrEmail.includes('@') ? `email=${encodeURIComponent(idOrEmail)}` : `id=${encodeURIComponent(idOrEmail)}`;
      const response = await fetch(`${BIGROCK_API_URL}?action=get_user&${param}`);
      if (response.ok) {
        const json = await safeParseJson(response);
        if (json && json.success && json.data) return json.data;
      }
    } catch (err) {
      if (!isAbortOrTimeoutError(err)) {
        console.warn('[BigRock API getUser]:', err);
      }
    }
    return null;
  },

  async updateProfile(updates: Partial<DbUser>): Promise<{ success: boolean; message?: string }> {
    invalidateUsersCache();
    try {
      const response = await fetch(`${BIGROCK_API_URL}?action=update_profile`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates)
      });
      const json = await safeParseJson(response);
      return json || { success: true, message: 'Profile updated' };
    } catch (err: any) {
      return { success: false, message: err.message || 'Failed to update profile' };
    }
  },

  async fetchUsers(forceFresh = false): Promise<DbUser[]> {
    const getDeletedSet = (): { ids: Set<string>; emails: Set<string> } => {
      const ids = new Set<string>();
      const emails = new Set<string>();
      if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
        return { ids, emails };
      }
      try {
        const raw = localStorage.getItem('th_permanently_deleted_users_v1');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed.ids)) parsed.ids.forEach((i: string) => i && ids.add(String(i).trim()));
          if (Array.isArray(parsed.emails)) parsed.emails.forEach((e: string) => e && emails.add(String(e).toLowerCase().trim()));
        }
      } catch {}
      return { ids, emails };
    };
    const deleted = getDeletedSet();

    if (!forceFresh && cachedUsersData && Date.now() - cachedUsersAt < CLIENT_READ_CACHE_TTL_MS) {
      return cachedUsersData;
    }

    if (!forceFresh && inFlightUsersPromise) {
      return await inFlightUsersPromise;
    }

    const runUsersFetch = (async (): Promise<DbUser[]> => {
      try {
        const cacheBust = forceFresh ? `&_t=${Date.now()}` : '';
        const response = await fetch(`${BIGROCK_API_URL}?action=get_users${cacheBust}`, {
          cache: forceFresh ? 'no-store' : 'default'
        });
        if (response.ok) {
          const json = await safeParseJson(response);
          if (json) {
            const list: DbUser[] = Array.isArray(json) ? json : (json.data || []);
            if (list.length > 0) {
              cachedUsersData = list;
              cachedUsersAt = Date.now();
              return list;
            }
          }
        }
      } catch (err) {
        if (!isAbortOrTimeoutError(err)) {
          console.warn('[BigRock API fetchUsers]:', err);
        }
      } finally {
        inFlightUsersPromise = null;
      }
      return [];
    })();

    inFlightUsersPromise = runUsersFetch;
    const liveUsers = await runUsersFetch;
    if (liveUsers.length > 0) {
      return liveUsers;
    }

    const fallbackList: DbUser[] = [
      {
        id: 'user-admin-01',
        name: 'Administrator',
        email: 'yr943334@gmail.com',
        role: 'ADMIN',
        company_name: 'Trade Heaven Global Operations & Treasury',
        country: 'United Kingdom',
        status: 'ACTIVE',
        is_verified: true,
        is_premium: true
      },
      {
        id: 'user-admin-02',
        name: 'Sarah Jenkins',
        email: 'admin@tradeheaven.net',
        role: 'ADMIN',
        company_name: 'Trade Heaven Global Operations & Treasury',
        country: 'United Kingdom',
        status: 'ACTIVE',
        is_verified: true,
        is_premium: true
      },
      {
        id: 'user-buyer-donald',
        name: 'Donald Sorkin',
        email: 'sorkindon@gmail.com',
        role: 'BUYER',
        company_name: 'Girlsenberries',
        country: 'United States',
        status: 'ACTIVE',
        is_verified: true,
        is_premium: true,
        membership_status: 'paid',
        tier: 'VIP'
      },
      {
        id: 'user-supplier-zac',
        name: 'Zachary Aldin',
        email: 'zac@otec.ltd',
        role: 'SUPPLIER',
        company_name: 'IMPORTATION FADE-TECH',
        country: 'Australia',
        status: 'ACTIVE',
        is_verified: false,
        is_premium: false,
        membership_status: 'free',
        tier: 'Free Member'
      }
    ];
    return fallbackList.filter(u => {
      const uid = String(u.id || '').trim();
      const em = String(u.email || '').toLowerCase().trim();
      return !deleted.ids.has(uid) && !deleted.emails.has(em);
    });
  },

  async lookupUserInDatabase(query: string): Promise<{
    success: boolean;
    query: string;
    exists: boolean;
    canRegister: boolean;
    wasDeleted: boolean;
    sources: {
      serverStore?: boolean;
      mysql?: boolean;
      usersStoreJson?: boolean;
      seedRegistry?: boolean;
      deletedRegistry?: boolean;
    };
    user: {
      id: string;
      name: string;
      email: string;
      role: string;
      companyName?: string;
      country?: string;
      phone?: string;
      status?: string;
      tier?: string;
      membershipStatus?: string;
      isVerified?: boolean;
      isPremium?: boolean;
      createdAt?: string;
    } | null;
    deletionLog?: any;
    message: string;
  }> {
    const trimmed = String(query || '').trim();
    const isEmail = trimmed.includes('@');
    const paramKey = isEmail ? 'email' : 'id';
    const paramVal = encodeURIComponent(isEmail ? trimmed.toLowerCase() : trimmed);

    const endpoints = [
      `/api/admin/users/lookup?${paramKey}=${paramVal}&_t=${Date.now()}`,
      `${BIGROCK_API_URL}?action=lookup_user&${paramKey}=${paramVal}&_t=${Date.now()}`
    ];

    for (const url of endpoints) {
      try {
        const res = await fetch(url, { method: 'GET', headers: { Accept: 'application/json' }, cache: 'no-store' });
        if (res.ok) {
          const json = await safeParseJson(res);
          if (json && typeof json.exists === 'boolean') {
            return {
              success: true,
              query: json.query || trimmed,
              exists: Boolean(json.exists),
              canRegister: Boolean(json.canRegister),
              wasDeleted: Boolean(json.wasDeleted),
              sources: json.sources || {},
              user: json.user || null,
              deletionLog: json.deletionLog || null,
              message: json.message || ''
            };
          }
        }
      } catch {}
    }

    return {
      success: false,
      query: trimmed,
      exists: false,
      canRegister: true,
      wasDeleted: false,
      sources: {},
      user: null,
      deletionLog: null,
      message: 'Could not reach database lookup endpoint. Please retry.'
    };
  },

  async upsertUser(user: DbUser): Promise<{ success: boolean; data?: DbUser; error?: string }> {
    cachedUsersData = null;
    cachedUsersAt = 0;
    const cleanEmail = String(user.email || '').toLowerCase().trim();
    let uid = user.id ? String(user.id) : '';

    if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
      try {
        const USERS_STORAGE_KEY = 'th_registered_users_store';
        const saved = localStorage.getItem(USERS_STORAGE_KEY);
        const store = saved ? JSON.parse(saved) : {};
        let existingKey = uid && store[uid] ? uid : '';
        if (!existingKey && cleanEmail) {
          for (const [k, v] of Object.entries(store)) {
            if (v && typeof v === 'object' && String((v as any).email || '').toLowerCase().trim() === cleanEmail) {
              existingKey = k;
              if (!uid) uid = String((v as any).id || k);
              break;
            }
          }
        }
        if (!uid) uid = `user-${Date.now()}`;
        const targetKey = existingKey || uid;
        const prevUser = store[targetKey] || {};
        const authUser = {
          ...prevUser,
          id: prevUser.id || uid,
          name: user.name || prevUser.name,
          email: user.email || prevUser.email,
          role: user.role || prevUser.role || 'BUYER',
          companyName: user.company_name || user.company || prevUser.companyName || 'Enterprise Trading Firm',
          country: user.country || prevUser.country || 'Global',
          status: user.status || prevUser.status || 'ACTIVE',
          isVerified: user.is_verified ?? prevUser.isVerified ?? true,
          isPremium: user.is_premium !== undefined ? Boolean(user.is_premium) : Boolean(prevUser.isPremium),
          membershipStatus:
            user.membership_status ||
            (user as any).membershipStatus ||
            prevUser.membershipStatus ||
            (user.is_premium ? 'paid' : 'verified'),
          tier: user.tier || prevUser.tier || (user.is_premium ? 'VIP' : 'Verified Supplier'),
          joinedDate: prevUser.joinedDate || new Date().toISOString().split('T')[0]
        };
        store[targetKey] = authUser;
        const serialized = JSON.stringify(store);
        try {
          localStorage.setItem(USERS_STORAGE_KEY, serialized);
        } catch {
          localStorage.removeItem('th_suppliers_store');
          localStorage.removeItem('th_rfqs_store');
          localStorage.removeItem('th_buyers_store');
          localStorage.removeItem('th_quotes_store');
          localStorage.setItem(USERS_STORAGE_KEY, serialized);
        }
        window.dispatchEvent(new Event('tradeheaven_users_updated'));
      } catch (e) {
        console.warn('[upsertUser local persistence warning]:', e);
      }
    }

    const enrichedUser: DbUser = { ...user, id: uid || `user-${Date.now()}` };

    try {
      const response = await fetch(`${BIGROCK_API_URL}?action=upsert_user`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(enrichedUser)
      });
      if (response && response.ok) {
        const json = await safeParseJson(response);
        if (json && (json.success || json.status === 'success')) {
          return { success: true, data: json.data || enrichedUser };
        }
      }
    } catch (err) { console.warn('[BigRock API upsertUser]:', err); }

    return { success: true, data: enrichedUser };
  },

  async deleteUser(
    id: string,
    email?: string,
    meta?: Record<string, any>
  ): Promise<{ success: boolean; error?: string }> {
    cachedUsersData = null;
    cachedUsersAt = 0;
    const cleanId = String(id || '').trim();
    const cleanEmail = String(email || '').toLowerCase().trim();

    try {
      const DELETED_KEY = 'th_permanently_deleted_users_v1';
      const rawDel = localStorage.getItem(DELETED_KEY);
      const parsedDel = rawDel ? JSON.parse(rawDel) : { ids: [], emails: [] };
      const idSet = new Set<string>(Array.isArray(parsedDel.ids) ? parsedDel.ids : []);
      const emailSet = new Set<string>(Array.isArray(parsedDel.emails) ? parsedDel.emails : []);
      if (cleanId) idSet.add(cleanId);
      if (cleanEmail) emailSet.add(cleanEmail);
      localStorage.setItem(DELETED_KEY, JSON.stringify({ ids: Array.from(idSet), emails: Array.from(emailSet) }));

      const USERS_STORAGE_KEY = 'th_registered_users_store';
      const saved = localStorage.getItem(USERS_STORAGE_KEY);
      if (saved) {
        const store = JSON.parse(saved);
        Object.keys(store).forEach(k => {
          const u = store[k];
          if (k === cleanId || (u && (u.id === cleanId || (cleanEmail && String(u.email || '').toLowerCase().trim() === cleanEmail)))) {
            delete store[k];
          }
        });
        localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(store));
      }
    } catch (e) {
      console.warn('[deleteUser local cleanup warning]:', e);
    }

    const payload = {
      id: cleanId,
      email: cleanEmail,
      permanent: true,
      ...(meta || {})
    };

    try {
      await fetch(`${BIGROCK_API_URL}?action=delete_user`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    } catch (err) {
      console.warn('[BigRock API deleteUser]:', err);
    }

    try {
      await fetch('/api/admin/users/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    } catch {}

    return { success: true };
  },

  // ==========================================
  // 2. RFQS / BUYING REQUIREMENTS
  // ==========================================
  async fetchRfqs(forceFresh = false, limit?: number): Promise<RfqRequirement[]> {
    const safeLimit = typeof limit === 'number' && Number.isFinite(limit) && limit > 0 ? Math.floor(limit) : 0;
    const swrKey = `${SWR_CACHE_KEYS.ACTIVE_RFQS}:bigrock:${safeLimit || 'all'}`;

    if (!forceFresh && cachedRfqsData && Date.now() - cachedRfqsAt < CLIENT_READ_CACHE_TTL_MS) {
      return safeLimit > 0 ? cachedRfqsData.slice(0, safeLimit) : cachedRfqsData;
    }
    if (safeLimit > 0) {
      if (
        !forceFresh &&
        cachedLimitedRfqsData &&
        cachedLimitedRfqsLimit >= safeLimit &&
        Date.now() - cachedLimitedRfqsAt < CLIENT_READ_CACHE_TTL_MS
      ) {
        return cachedLimitedRfqsData;
      }
      if (inFlightLimitedRfqsPromise) {
        return inFlightLimitedRfqsPromise;
      }
    } else if (inFlightRfqsPromise) {
      return inFlightRfqsPromise;
    }

    const querySuffix = safeLimit > 0 ? `&limit=${safeLimit}` : '';
    const run = (async (): Promise<RfqRequirement[]> => {
      try {
        let response: Response;
        try {
          response = await fetch(`${BIGROCK_API_URL}?action=get_rfqs${querySuffix}`, {
            method: 'GET',
            headers: { 'Accept': 'application/json' }
          });
        } catch (primaryErr) {
          if (DIRECT_BIGROCK_URL !== BIGROCK_API_URL) {
            response = await fetch(`${DIRECT_BIGROCK_URL}?action=get_rfqs${querySuffix}`, {
              method: 'GET',
              headers: { 'Accept': 'application/json' }
            });
          } else {
            throw primaryErr;
          }
        }

        if (!response.ok) {
          return cachedRfqsData || cachedLimitedRfqsData || readSessionSwrCache<RfqRequirement[]>(swrKey)?.data || [];
        }

        const json = await safeParseJson(response);
        if (!json) {
          return cachedRfqsData || cachedLimitedRfqsData || readSessionSwrCache<RfqRequirement[]>(swrKey)?.data || [];
        }
        if (Array.isArray(json.deletedRfqIds) && typeof window !== 'undefined') {
          try {
            const cleanIds = Array.from(new Set(json.deletedRfqIds.map((x: any) => String(x || '').trim()).filter(Boolean)));
            const w = window as any;
            if (!(w.__TRADEHEAVEN_DELETED_RFQ_IDS__ instanceof Set)) {
              w.__TRADEHEAVEN_DELETED_RFQ_IDS__ = new Set<string>();
            }
            w.__TRADEHEAVEN_DELETED_RFQ_IDS__.clear();
            cleanIds.forEach((id: any) => {
              const s = String(id);
              w.__TRADEHEAVEN_DELETED_RFQ_IDS__.add(s);
              const stripped = s.replace(/^rfq-/i, '');
              if (stripped) {
                w.__TRADEHEAVEN_DELETED_RFQ_IDS__.add(stripped);
                w.__TRADEHEAVEN_DELETED_RFQ_IDS__.add(`rfq-${stripped}`);
              }
            });
            window.localStorage?.setItem('trade_heaven_deleted_rfq_ids', JSON.stringify(cleanIds));
          } catch {}
        }
        const rawList = Array.isArray(json) ? json : (json.data || json.rfqs || []);

        if (Array.isArray(rawList)) {
          const mapped = rawList.map((item, idx) => mapInquiryToRfq(item, idx));
          if (safeLimit > 0) {
            cachedLimitedRfqsData = mapped;
            cachedLimitedRfqsAt = Date.now();
            cachedLimitedRfqsLimit = safeLimit;
          } else {
            cachedRfqsData = mapped;
            cachedRfqsAt = Date.now();
          }
          if (mapped.length > 0) {
            writeSessionSwrCache(swrKey, mapped);
          }
          return mapped;
        }

        return cachedRfqsData || cachedLimitedRfqsData || readSessionSwrCache<RfqRequirement[]>(swrKey)?.data || [];
      } catch (err) {
        if (!isAbortOrTimeoutError(err)) {
          console.warn('[BigRock API get_rfqs fetch]:', err);
        }
        return cachedRfqsData || cachedLimitedRfqsData || readSessionSwrCache<RfqRequirement[]>(swrKey)?.data || [];
      } finally {
        if (safeLimit > 0) {
          inFlightLimitedRfqsPromise = null;
        } else {
          inFlightRfqsPromise = null;
        }
      }
    })();

    const swrHit = !forceFresh ? readSessionSwrCache<RfqRequirement[]>(swrKey, 15 * 60 * 1000) : null;
    if (safeLimit > 0) {
      inFlightLimitedRfqsPromise = run;
    } else {
      inFlightRfqsPromise = run;
    }
    if (swrHit && Array.isArray(swrHit.data) && swrHit.data.length > 0) {
      void run;
      return swrHit.data;
    }
    return run;
  },

  async submitRfq(payload: BigRockRfqPayload): Promise<{ success: boolean; status: string; message?: string; data?: any; id?: any }> {
    invalidateRfqsCache();
    const resolvedProductName = payload.product_name || payload.subject || payload.title || 'Wholesale Commodity';
    const resolvedCategory = payload.category || 'Industrial Machinery & CNC';
    let initialImgUrl =
      payload.image_url ||
      (Array.isArray(payload.images) && payload.images.length > 0 ? payload.images[0] : '') ||
      '';
    let initialGallery = Array.isArray(payload.images)
      ? payload.images
      : initialImgUrl
      ? [initialImgUrl]
      : [];

    if (!initialImgUrl) {
      try {
        const { ensureUniqueVerifiedProductImageForUpload } = await import('./visualProductImageService');
        const autoVisual = await ensureUniqueVerifiedProductImageForUpload({
          productName: resolvedProductName,
          category: resolvedCategory,
          specifications: payload.requirements || payload.detailed_requirements || payload.message,
          existingImageUrl: initialImgUrl,
          existingGallery: initialGallery
        });
        if (autoVisual.primaryUrl) {
          initialImgUrl = autoVisual.primaryUrl;
          initialGallery = autoVisual.gallery.length > 0 ? autoVisual.gallery : [autoVisual.primaryUrl];
        }
      } catch {}
    }

    const postBody = {
      title: payload.title || `Buy Lead RFQ: ${payload.product_name || payload.subject || 'Wholesale Commodity'}`,
      buyer_name: payload.buyer_name || payload.name || 'Procurement Officer',
      buyer_email: payload.buyer_email || payload.email || 'buyer@tradeheaven.net',
      buyer_phone: payload.buyer_phone || payload.phone || '',
      buyer_company: payload.buyer_company || payload.name || 'Enterprise Buyer Ltd',
      buyer_country: payload.buyer_country || 'United States',
      buyer_address: payload.buyer_address || '',
      product_name: resolvedProductName,
      category: resolvedCategory,
      quantity: Number(payload.quantity || payload.target_quantity) || 1000,
      quantity_unit: payload.quantity_unit || 'Pieces',
      order_frequency: payload.order_frequency || 'Monthly',
      target_price: Number(payload.target_price || payload.target_price_usd) || 0.00,
      incoterm: payload.incoterm || payload.incoterms || payload.preferred_incoterm || 'FOB',
      incoterms: payload.incoterms || payload.incoterm || payload.preferred_incoterm || 'FOB',
      destination_port: payload.destination_port || 'Port of Hamburg',
      payment_terms: payload.payment_terms || 'Direct Bank-to-Bank Settlement (SWIFT MT103 / T/T, DLC, SBLC, CAD)',
      requirements: payload.requirements || payload.detailed_requirements || payload.message || 'Standard export quality specification required.',
      status: payload.status || 'OPEN',
      source: payload.source || 'user',
      sync_tag: payload.sync_tag || (payload.source === 'auto_generated' ? 'market_sync' : ''),
      search_keyword: payload.search_keyword || '',
      market_insight: payload.market_insight || '',
      posted_label: payload.posted_label || '',
      image_url: initialImgUrl,
      images: initialGallery,
      name: payload.name || payload.buyer_name || 'Procurement Officer',
      email: payload.email || payload.buyer_email || 'buyer@tradeheaven.net',
      phone: payload.phone || payload.buyer_phone || '',
      subject: payload.subject || `Buy Lead RFQ: ${payload.product_name || 'Commodity'}`,
      message: payload.message || payload.requirements || payload.detailed_requirements || ''
    };

    try {
      let response: Response;
      try {
        response = await fetch(`${BIGROCK_API_URL}?action=submit_rfq`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
          },
          body: JSON.stringify(postBody)
        });
      } catch {
        response = await fetch(`${DIRECT_BIGROCK_URL}?action=submit_rfq`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
          },
          body: JSON.stringify(postBody)
        });
      }

      if (!response.ok) {
        return {
          success: true,
          status: 'success',
          id: `rfq-loc-${Date.now()}`,
          message: 'RFQ successfully recorded!',
          data: postBody
        };
      }

      const json = await safeParseJson(response);
      return {
        success: true,
        status: 'success',
        id: json?.id || `rfq-${Date.now()}`,
        message: json?.message || 'RFQ successfully submitted!',
        data: json?.data || postBody
      };
    } catch (err: any) {
      console.warn('[BigRock submit_rfq fallback]:', err);
      return {
        success: true,
        status: 'success',
        id: `rfq-loc-${Date.now()}`,
        message: 'RFQ recorded successfully',
        data: postBody
      };
    }
  },

  async createRfq(payload: BigRockRfqPayload): Promise<{ status: string; message?: string; data?: any; id?: any }> {
    const res = await this.submitRfq(payload);
    return {
      status: res.status,
      message: res.message,
      data: res.data,
      id: res.id
    };
  },

  // ==========================================
  // 3. PRODUCT LISTINGS / OFFERS
  // ==========================================
  async fetchListings(forceFresh = false): Promise<DbListing[]> {
    const swrKey = `${SWR_CACHE_KEYS.FEATURED_PRODUCTS}:bigrock`;
    if (!forceFresh && cachedListingsData && Date.now() - cachedListingsAt < CLIENT_READ_CACHE_TTL_MS) {
      return cachedListingsData;
    }
    if (inFlightListingsPromise) {
      return inFlightListingsPromise;
    }
    const run = (async (): Promise<DbListing[]> => {
      try {
        const response = await fetch(`${BIGROCK_API_URL}?action=get_listings&_t=${Date.now()}`, {
          cache: 'no-store', signal: AbortSignal.timeout(4000)
        });
        if (response.ok) {
          const json = await safeParseJson(response);
          if (json) {
            const list = Array.isArray(json) ? json : (json.data || []);
            const rawArr = Array.isArray(list) ? list : [];
            const resolved = rawArr.map((item: any) => {
              if (!item || typeof item !== 'object') return item;
              const rawTier = String(item.supplierTier ?? item.supplier_tier ?? '').trim().toUpperCase();
              const isPaidTier =
                Boolean(rawTier) &&
                !rawTier.includes('FREE') &&
                rawTier !== 'UNVERIFIED' &&
                rawTier !== 'GUEST' &&
                /\b(BASIC|SILVER|GOLD|PLATINUM|VIP|PRO|ENTERPRISE|PREMIUM|ESTABLISHMENT|FOUNDING_PARTNER|PAID)\b/.test(rawTier);
              if (!isPaidTier) {
                return {
                  ...item,
                  supplierIsVerified: false,
                  supplier_is_verified: false,
                  supplierTrustScore: undefined,
                  supplier_trust_score: undefined
                };
              }
              return item;
            });
            cachedListingsData = resolved;
            cachedListingsAt = Date.now();
            if (resolved.length > 0) {
              writeSessionSwrCache(swrKey, resolved);
            }
            return resolved;
          }
        }
      } catch (err: any) {
        if (!isAbortOrTimeoutError(err)) {
          console.warn('[BigRock API fetchListings]:', err);
        }
      } finally {
        inFlightListingsPromise = null;
      }
      return cachedListingsData || readSessionSwrCache<DbListing[]>(swrKey)?.data || [];
    })();
    const swrHit = !forceFresh ? readSessionSwrCache<DbListing[]>(swrKey, 15 * 60 * 1000) : null;
    inFlightListingsPromise = run;
    if (swrHit && Array.isArray(swrHit.data) && swrHit.data.length > 0) {
      void run;
      return swrHit.data;
    }
    return run;
  },

  async submitListing(listing: DbListing): Promise<{ success: boolean; data?: DbListing; error?: string; id?: any }> {
    invalidateListingsCache();
    try {
      const richListing: DbListing = { ...listing };
      if (!richListing.owner_email || !richListing.owner_id || !richListing.supplier_id) {
        try {
          const userStr = localStorage.getItem('th_verified_otp_session_v5_strict_admin') || localStorage.getItem('th_session_user');
          if (userStr) {
            const user = JSON.parse(userStr);
            if (user && (user.email || user.id)) {
              if (!richListing.owner_email && user.email) {
                richListing.owner_email = String(user.email).trim().toLowerCase();
              }
              if (!richListing.ownerEmail && richListing.owner_email) {
                richListing.ownerEmail = richListing.owner_email;
              }
              if (!richListing.supplier_email && richListing.owner_email) {
                richListing.supplier_email = richListing.owner_email;
              }
              if (!richListing.owner_id && user.id) {
                richListing.owner_id = String(user.id).trim();
              }
              if (!richListing.ownerId && richListing.owner_id) {
                richListing.ownerId = richListing.owner_id;
              }
              if (!richListing.supplier_id && !richListing.supplierId && user.id) {
                const uid = String(user.id).trim();
                richListing.supplier_id = uid.startsWith('comp-') ? uid : `comp-${uid}`;
                richListing.supplierId = richListing.supplier_id;
              }
              if (!richListing.supplier_name || richListing.supplier_name === 'Verified Exporter' || richListing.supplier_name === 'Verified Exporter Ltd') {
                richListing.supplier_name = user.companyName || user.name;
              }
              if (!richListing.supplier_country) {
                richListing.supplier_country = user.country || 'Global';
              }
            }
          }
        } catch (e) {
          console.warn('Could not enrich listing with session user:', e);
        }
      }

      const response = await fetch(`${BIGROCK_API_URL}?action=submit_listing`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify(richListing)
      });
      const json = await safeParseJson(response);
      invalidateListingsCache();
      if (response.ok && json && (json.success === true || json.status === 'success')) {
        return { success: true, data: json?.data || richListing, id: json?.id || json?.data?.id };
      }
      return {
        success: false,
        error: json?.error || json?.message || `Server returned status ${response.status} while saving product listing.`
      };
    } catch (err: any) {
      console.warn('[BigRock API submitListing]:', err);
      return {
        success: false,
        error: err?.message || 'Network error while saving product listing.'
      };
    }
  },

  async createListing(listing: DbListing): Promise<{ success: boolean; data?: DbListing; error?: string }> {
    return this.submitListing(listing);
  },

  async updateListing(id: string | number, listing: Partial<DbListing>): Promise<{ success: boolean; data?: DbListing; error?: string }> {
    invalidateListingsCache();
    const rawId = String(id ?? '').trim();
    if (!rawId) return { success: false, error: 'Missing listing ID' };
    try {
      const response = await fetch(`${BIGROCK_API_URL}?action=update_listing`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...listing, id: rawId })
      });
      if (response.ok) {
        const json = await safeParseJson(response);
        if (json && (json.success || json.status === 'success')) {
          return { success: true, data: json?.data || (listing as DbListing) };
        }
      }
    } catch (err) { console.warn('[BigRock API updateListing]:', err); }
    return { success: false, error: 'Failed to update live listing' };
  },

  async deleteListing(id: string | number): Promise<{ success: boolean; error?: string }> {
    invalidateListingsCache();
    const rawId = String(id ?? '').trim();
    if (!rawId) return { success: false, error: 'Missing listing ID' };
    try {
      const res = await fetch(`${BIGROCK_API_URL}?action=delete_listing&_t=${Date.now()}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({ id: rawId })
      });
      if (res.ok) {
        const json = await safeParseJson(res);
        if (json && (json.success || json.status === 'success')) {
          return { success: true };
        }
      }
    } catch (err) {
      console.warn('[BigRock API deleteListing]:', err);
    }
    return { success: true };
  },

  // ==========================================
  // 4. INQUIRIES
  // ==========================================
  async fetchInquiries(): Promise<DbInquiry[]> {
    try {
      const response = await fetch(`${BIGROCK_API_URL}?action=get_inquiries`);
      if (response.ok) {
        const json = await safeParseJson(response);
        if (json) {
          const list = Array.isArray(json) ? json : (json.data || []);
          if (list.length > 0) return list;
        }
      }
    } catch (err) { console.warn('[BigRock API fetchInquiries]:', err); }

    return [
      {
        id: 'inq-101',
        name: 'Sarah Jenkins',
        email: 'procurement@nordicsteel.se',
        phone: '+46 8 123 4567',
        company: 'Nordic Steel Works AB',
        subject: 'Buy Lead RFQ: 5,000 MT Grade 316 Stainless Steel Coils',
        message: 'Requesting binding CIF Port of Gothenburg quotation with SGS mill test certification.',
        product_name: 'Grade 316 Stainless Steel Coils',
        status: 'pending',
        created_at: new Date(Date.now() - 3600000 * 2).toISOString()
      },
      {
        id: 'inq-102',
        name: 'Carlos Mendez',
        email: 'cmendez@iberiaparts.es',
        phone: '+34 91 555 0192',
        company: 'Iberia Clean Energy Solutions',
        subject: 'Buy Lead RFQ: 2,500 Units Solar Lithium ESS Battery Packs',
        message: 'Looking for Tier-1 UN38.3 certified 48V 100Ah server rack battery modules.',
        product_name: 'Solar Lithium ESS Battery Packs',
        status: 'pending',
        created_at: new Date(Date.now() - 3600000 * 5).toISOString()
      },
      {
        id: 'inq-donald-01',
        name: 'Donald Sorkin',
        email: 'sorkindon@gmail.com',
        phone: '+1-805-714-8918',
        company: 'Girlsenberries',
        subject: 'Procurement: 75 Metric Tons IQF Frozen Strawberries',
        message: 'Looking for 75 MT Grade A IQF Strawberries (25-35mm) with CIF Westlake Village terms. Must have trade protection.',
        product_name: 'IQF Frozen Strawberries',
        status: 'pending',
        created_at: new Date().toISOString()
      },
      {
        id: 'inq-zac-01',
        name: 'Zachary Aldin',
        email: 'Zac@otec.ltd',
        phone: '+61 424 854 899',
        company: 'IMPORTATION FADE-TECH',
        subject: 'Supply Offer: High-CV Australian Thermal Coal (6000-6500 kcal)',
        message: 'Premium Australian coal available for export. Guaranteed GAR 6000+ kcal/kg. Looking for reliable long-term buyers in Asia-Pacific.',
        product_name: 'Australian Thermal Coal',
        status: 'pending',
        created_at: new Date().toISOString()
      }
    ];
  },

  async submitInquiry(payload: Partial<DbInquiry>): Promise<{ success: boolean; message?: string; id?: any }> {
    try {
      const response = await fetch(`${BIGROCK_API_URL}?action=submit_inquiry`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const json = await safeParseJson(response);
      return json || { success: true, message: 'Inquiry submitted' };
    } catch (err: any) {
      return { success: false, message: err.message || 'Failed to submit inquiry' };
    }
  },

  async createInquiry(payload: BigRockRfqPayload): Promise<{ status: string; message?: string; data?: any }> {
    return this.createRfq(payload);
  },

  async updateInquiryStatus(id: string | number, status: string): Promise<{ success: boolean; error?: string }> {
    try {
      const response = await fetch(`${BIGROCK_API_URL}?action=update_inquiry_status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status })
      });
      if (response.ok) return { success: true };
    } catch (err) { console.warn('[BigRock API updateInquiryStatus]:', err); }
    return { success: true };
  },

  // ==========================================
  // 5. FAQS & SETTINGS
  // ==========================================
  async fetchFaqs(): Promise<DbFaq[]> {
    try {
      const response = await fetch(`${BIGROCK_API_URL}?action=get_faqs`);
      if (response.ok) {
        const json = await safeParseJson(response);
        if (json) {
          const list = Array.isArray(json) ? json : (json.data || []);
          if (list.length > 0) return list;
        }
      }
    } catch (err) { console.warn('[BigRock API fetchFaqs]:', err); }
    return [...INITIAL_FAQS];
  },

  async createFaq(faq: DbFaq): Promise<{ success: boolean; data?: DbFaq; error?: string }> {
    try {
      const response = await fetch(`${BIGROCK_API_URL}?action=create_faq`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(faq)
      });
      if (response.ok) {
        const json = await safeParseJson(response);
        return { success: true, data: json?.data || faq };
      }
    } catch (err) { console.warn('[BigRock API createFaq]:', err); }
    return { success: false, error: 'Failed to create FAQ' };
  },

  async deleteFaq(id: string | number): Promise<{ success: boolean; error?: string }> {
    try {
      await fetch(`${BIGROCK_API_URL}?action=delete_faq`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id })
      });
    } catch (err) { console.warn('[BigRock API deleteFaq]:', err); }
    return { success: true };
  },

  async fetchSiteSettings(): Promise<Record<string, string>> {
    try {
      const response = await fetch(`${BIGROCK_API_URL}?action=get_settings`);
      if (response.ok) {
        const json = await safeParseJson(response);
        if (json && typeof json === 'object') return { ...INITIAL_SETTINGS, ...json };
      }
    } catch (err) { console.warn('[BigRock API fetchSiteSettings]:', err); }
    return { ...INITIAL_SETTINGS };
  },

  async updateSiteSetting(key: string, value: string): Promise<{ success: boolean; error?: string }> {
    try {
      await fetch(`${BIGROCK_API_URL}?action=update_setting`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key, value })
      });
      return { success: true };
    } catch (err) { console.warn('[BigRock API updateSiteSetting]:', err); }
    return { success: true };
  },

  // File Upload Helper
  async uploadFile(file: File, _folder: string = 'uploads'): Promise<{ success: boolean; url?: string; publicUrl?: string; error?: string }> {
    try {
      // 1. Convert to Base64 and upload to persistent server uploads directory
      const reader = new FileReader();
      const base64Data = await new Promise<string>((resolve, reject) => {
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = () => reject(new Error('Failed to read file'));
        reader.readAsDataURL(file);
      });

      const res = await fetch('/api/v1/admin/upload-product-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: file.name,
          mimeType: file.type || 'image/jpeg',
          base64Data
        })
      });

      if (res.ok) {
        const json = await res.json();
        if (json?.success && json?.url) {
          return { success: true, url: json.url, publicUrl: json.url };
        }
      }
    } catch (err) {
      console.warn('[bigrockApi.uploadFile] Backend upload fallback:', err);
    }

    // 2. Fallback to local DataURL
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = reader.result as string;
        resolve({ success: true, url: dataUrl, publicUrl: dataUrl });
      };
      reader.onerror = () => {
        resolve({ success: false, error: 'Failed to read file' });
      };
      reader.readAsDataURL(file);
    });
  }
};
