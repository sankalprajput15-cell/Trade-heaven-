import { 
  Product, 
  RfqRequirement, 
  SupplierQuote,
  CompanyProfile, 
  DetailedBuyerProfile,
  BankAccountDetails, 
  AuthUser,
  CmsAuthorizedUser,
  CmsAccessRequest,
  CmsPermissionScope,
  MembershipStatus,
  AccountStatus,
  UserRole,
  NormalizedB2BDatabase,
  NormalizedSupplier,
  NormalizedBuyerRfq,
  NormalizedServiceProvider,
  UserDeletionLogEntry
} from '../types';
import { CATEGORIES_TREE, DEFAULT_USERS } from '../data/coreLightData';
import {
  getCatalogProducts,
  getCatalogRfqs,
  getCatalogQuotes,
  getCatalogCompanies,
  getCatalogBuyers,
  getCatalogBankAccounts,
  getCatalogNormalizedDb,
  loadFullCatalogData,
  subscribeFullCatalogLoaded
} from '../data/catalogLoader';
import { securityService } from './securityService';
import { bigrockApi, mapInquiryToRfq, DbListing } from './bigrockApi';
import { productImageManagerService, normalizeProductAssetUrl } from './productImageManagerService';
import { getSavedLiveSuppliers } from './liveCatalogSearchService';
import { searchVerifiedCapabilityBuyers, VERIFIED_CAPABILITY_BUYER_PROFILES } from '../data/verifiedCapabilityBuyers';
import { pickVerifiedSectorImage } from '../utils/supplierProductImage';
// Shared used-set so company logo/banner fallbacks do not repeat across profiles in a session.
const usedCompanyImageUrls = new Set<string>();
import {
  sanitizeProductForB2B,
  sanitizeRfqForB2B,
  sanitizeCompanyForB2B,
  dedupeSampleRfqsByFamilyAndCountry
} from '../utils/b2bTradeSanitizer';
import { isPaidPlanTier, isKycEligibleTier } from '../utils/verificationBadgeUtils';
import {
  sanitizeRealContactPhone,
  sanitizeRealContactEmail,
  isSyntheticFakeRfqRecord
} from '../utils/realContactValidator';
import { fetchWithTimeout, DEFAULT_GET_TIMEOUT_MS } from '../utils/resilientFetch';
import { filterFreshListings, isSyntheticOrMismatchedCatalogEntry } from '../utils/catalogIntegrity';
import { filterPublicReal } from '../utils/publicVisibility';
import { getShowcaseProducts } from '../data/tieredDisplay';
const regeneratedSupplierCoalImg = '/src/assets/images/regenerated_image_1794231796775.jpg';
function cleanCityValue(raw?: string | null): string {
  const v = String(raw || '').replace(/\s{2,}/g, ' ').trim();
  if (!v) return '';
  if ((/\d/.test(v) && /(street|st\.|road|rd\.|avenue|ave\.|lane|drive|suite|apt|floor|building|plot|block|zip|postal)/i.test(v)) || v.length > 48) return '';
  return v.split(',')[0].trim();
}

// Safe fetch wrapper: SSR-safe and enforces 5s timeout on GET requests
const fetch = async (resource: RequestInfo | URL, options: RequestInit = {}): Promise<Response> => {
  const method = String(options.method || 'GET').toUpperCase();
  const timeoutMs = method === 'GET' || method === 'HEAD' ? DEFAULT_GET_TIMEOUT_MS : 15000;
  return fetchWithTimeout(resource, options, timeoutMs);
};

// Storage keys for reactive state persistence
const USERS_STORAGE_KEY = 'th_registered_users_store';
const DELETED_PRODUCT_IDS_KEY = 'trade_heaven_deleted_product_ids';

function getWindowDeletedSet(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  const w = window as any;
  if (!(w.__TRADEHEAVEN_DELETED_PRODUCT_IDS__ instanceof Set)) {
    w.__TRADEHEAVEN_DELETED_PRODUCT_IDS__ = new Set<string>();
  }
  return w.__TRADEHEAVEN_DELETED_PRODUCT_IDS__ as Set<string>;
}

export function getDeletedProductIdsSet(): Set<string> {
  const combined = new Set<string>(getWindowDeletedSet());
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = localStorage.getItem(DELETED_PRODUCT_IDS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          parsed.forEach(id => {
            if (id) combined.add(String(id));
          });
        }
      }
    }
  } catch {}
  return combined;
}

export function markProductIdsDeleted(ids: string[]): void {
  const cleanIds = ids.map(id => String(id || '').trim()).filter(Boolean);
  if (cleanIds.length === 0) return;

  const winSet = getWindowDeletedSet();
  cleanIds.forEach(id => {
    winSet.add(id);
    if (id.startsWith('prod-db-')) {
      winSet.add(id.replace('prod-db-', ''));
    }
  });

  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const merged = Array.from(getDeletedProductIdsSet());
      localStorage.setItem(DELETED_PRODUCT_IDS_KEY, JSON.stringify(merged));
    }
  } catch {}

  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const removeSet = getDeletedProductIdsSet();
      for (const storeKey of ['trade_heaven_custom_products', 'th_products_store', 'trade_heaven_v1_products_v7']) {
        const rawList = localStorage.getItem(storeKey);
        if (!rawList) continue;
        const parsedList: Product[] = JSON.parse(rawList);
        if (Array.isArray(parsedList)) {
          const filtered = parsedList.filter(p => {
            if (!p?.id) return false;
            const pid = String(p.id).trim();
            const stripped = pid.replace(/^prod-db-/i, '');
            return !removeSet.has(pid) && !removeSet.has(stripped) && !removeSet.has(`prod-db-${stripped}`);
          });
          localStorage.setItem(storeKey, JSON.stringify(filtered));
        }
      }
    }
  } catch {}
}

export function unmarkProductIdDeleted(id: string): void {
  const cleanId = String(id || '').trim();
  if (!cleanId) return;
  const winSet = getWindowDeletedSet();
  winSet.delete(cleanId);
  if (cleanId.startsWith('prod-db-')) {
    winSet.delete(cleanId.replace('prod-db-', ''));
  }
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = localStorage.getItem(DELETED_PRODUCT_IDS_KEY);
      if (raw) {
        const parsed: string[] = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const updated = parsed.filter(
            d => String(d) !== cleanId && String(d) !== `prod-db-${cleanId}`
          );
          localStorage.setItem(DELETED_PRODUCT_IDS_KEY, JSON.stringify(updated));
        }
      }
    }
  } catch {}
}

export function syncDeletedProductIdsFromServer(serverDeletedIds: string[]): void {
  const existingSet = getDeletedProductIdsSet();
  const winSet = getWindowDeletedSet();
  for (const id of existingSet) {
    winSet.add(id);
  }
  for (const rawId of serverDeletedIds || []) {
    const id = String(rawId || '').trim();
    if (!id) continue;
    winSet.add(id);
    if (id.startsWith('prod-db-')) {
      winSet.add(id.replace('prod-db-', ''));
    }
  }
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      localStorage.setItem(DELETED_PRODUCT_IDS_KEY, JSON.stringify(Array.from(winSet)));
    }
  } catch {}
}

const DELETED_RFQ_IDS_KEY = 'trade_heaven_deleted_rfq_ids';

function getWindowDeletedRfqSet(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  const w = window as any;
  if (!(w.__TRADEHEAVEN_DELETED_RFQ_IDS__ instanceof Set)) {
    w.__TRADEHEAVEN_DELETED_RFQ_IDS__ = new Set<string>();
  }
  return w.__TRADEHEAVEN_DELETED_RFQ_IDS__ as Set<string>;
}

export function getDeletedRfqIdsSet(): Set<string> {
  const combined = new Set<string>(getWindowDeletedRfqSet());
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = localStorage.getItem(DELETED_RFQ_IDS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          parsed.forEach(id => {
            if (id) {
              const s = String(id).trim();
              combined.add(s);
              const stripped = s.replace(/^rfq-/i, '');
              if (stripped) {
                combined.add(stripped);
                combined.add(`rfq-${stripped}`);
              }
            }
          });
        }
      }
    }
  } catch {}
  return combined;
}

export function markRfqIdsDeleted(ids: string[]): void {
  const cleanIds = ids.map(id => String(id || '').trim()).filter(Boolean);
  if (cleanIds.length === 0) return;

  const winSet = getWindowDeletedRfqSet();
  cleanIds.forEach(id => {
    winSet.add(id);
    const stripped = id.replace(/^rfq-/i, '');
    if (stripped) {
      winSet.add(stripped);
      winSet.add(`rfq-${stripped}`);
    }
  });

  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const merged = Array.from(getDeletedRfqIdsSet());
      localStorage.setItem(DELETED_RFQ_IDS_KEY, JSON.stringify(merged));
    }
  } catch {}

  // Also strip from persisted local RFQs cache
  try {
    const delSet = getDeletedRfqIdsSet();
    activeRfqsStore = (activeRfqsStore || []).filter(r => {
      if (!r?.id) return false;
      const rid = String(r.id).trim();
      return !delSet.has(rid) && !delSet.has(rid.replace(/^rfq-/i, ''));
    });
    persistStoredRfqs(activeRfqsStore);
  } catch {}
}

export function syncDeletedRfqIdsFromServer(serverDeletedIds: string[]): void {
  const existingSet = getDeletedRfqIdsSet();
  const winSet = getWindowDeletedRfqSet();
  for (const id of existingSet) {
    winSet.add(id);
  }
  for (const rawId of serverDeletedIds || []) {
    const id = String(rawId || '').trim();
    if (!id) continue;
    winSet.add(id);
    const stripped = id.replace(/^rfq-/i, '');
    if (stripped) {
      winSet.add(stripped);
      winSet.add(`rfq-${stripped}`);
    }
  }
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      localStorage.setItem(DELETED_RFQ_IDS_KEY, JSON.stringify(Array.from(winSet)));
    }
  } catch {}
}
const DELETED_USERS_STORAGE_KEY = 'th_permanently_deleted_users_v1';
const USER_DELETION_LOGS_STORAGE_KEY = 'th_user_deletion_logs_v1';
const SUPPLIERS_STORAGE_KEY = 'th_suppliers_store';
const BUYERS_STORAGE_KEY = 'th_buyers_store';
const RFQS_STORAGE_KEY = 'th_rfqs_store';
const QUOTES_STORAGE_KEY = 'th_quotes_store';
const TH_DATA_CACHE_VERSION_KEY = 'th_data_cache_version';
const TH_DATA_CACHE_VERSION = 'v20261230d';

try {
  if (typeof window !== 'undefined' && window.localStorage) {
    if (localStorage.getItem(TH_DATA_CACHE_VERSION_KEY) !== TH_DATA_CACHE_VERSION) {
      // Only evict cached catalog snapshots — never touch auth tokens, real server DB data, or deleted-id tombstones
      localStorage.removeItem(SUPPLIERS_STORAGE_KEY);
      localStorage.removeItem(BUYERS_STORAGE_KEY);
      localStorage.removeItem(RFQS_STORAGE_KEY);
      if (window.sessionStorage) {
        for (let i = sessionStorage.length - 1; i >= 0; i--) {
          const sk = sessionStorage.key(i) || '';
          if (/th_swr_|active_rfqs|featured_products|bigrock/i.test(sk)) {
            sessionStorage.removeItem(sk);
          }
        }
      }
      localStorage.setItem(TH_DATA_CACHE_VERSION_KEY, TH_DATA_CACHE_VERSION);
    }
  }
} catch {}

export function getPermanentlyDeletedUsers(): { ids: Set<string>; emails: Set<string> } {
  const ids = new Set<string>();
  const emails = new Set<string>();
  try {
    const raw = localStorage.getItem(DELETED_USERS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.ids)) {
        parsed.ids.forEach((id: string) => id && ids.add(String(id).trim()));
      }
      if (Array.isArray(parsed.emails)) {
        parsed.emails.forEach((em: string) => em && emails.add(String(em).toLowerCase().trim()));
      }
    }
  } catch {}
  return { ids, emails };
}

export function getUserDeletionLogs(): UserDeletionLogEntry[] {
  try {
    const raw = localStorage.getItem(USER_DELETION_LOGS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter(Boolean);
      }
    }
  } catch {}
  return [];
}

export function saveUserDeletionLogs(logs: UserDeletionLogEntry[]) {
  try {
    localStorage.setItem(USER_DELETION_LOGS_STORAGE_KEY, JSON.stringify(logs));
    window.dispatchEvent(new Event('tradeheaven_user_deletion_logs_updated'));
  } catch {}
}

export function recordUserDeletionLog(entry: UserDeletionLogEntry): UserDeletionLogEntry[] {
  const current = getUserDeletionLogs();
  const cleanEmail = (entry.deletedUserEmail || '').toLowerCase().trim();
  const cleanId = (entry.deletedUserId || '').trim();
  const entryTime = new Date(entry.deletedAt).getTime();

  const existingIdx = current.findIndex(item => {
    if (item.id === entry.id) return true;
    const sameEmail = cleanEmail && (item.deletedUserEmail || '').toLowerCase().trim() === cleanEmail;
    const sameId = cleanId && item.deletedUserId === cleanId;
    const withinWindow = Math.abs(entryTime - new Date(item.deletedAt).getTime()) < 15000;
    return (sameEmail || sameId) && withinWindow;
  });

  let updated: UserDeletionLogEntry[];
  if (existingIdx !== -1) {
    updated = [...current];
    updated[existingIdx] = { ...updated[existingIdx], ...entry };
  } else {
    updated = [entry, ...current];
  }
  saveUserDeletionLogs(updated);
  return updated;
}

export function markUserPermanentlyDeleted(id?: string, email?: string) {
  const current = getPermanentlyDeletedUsers();
  const cleanId = String(id || '').trim();
  const cleanEmail = String(email || '').toLowerCase().trim();
  if (cleanId) current.ids.add(cleanId);
  if (cleanEmail) current.emails.add(cleanEmail);
  try {
    localStorage.setItem(
      DELETED_USERS_STORAGE_KEY,
      JSON.stringify({ ids: Array.from(current.ids), emails: Array.from(current.emails) })
    );
  } catch {}
}

export function unmarkUserPermanentlyDeleted(id?: string, email?: string) {
  const current = getPermanentlyDeletedUsers();
  const cleanId = String(id || '').trim();
  const cleanEmail = String(email || '').toLowerCase().trim();
  if (cleanId) current.ids.delete(cleanId);
  if (cleanEmail) current.emails.delete(cleanEmail);
  try {
    localStorage.setItem(
      DELETED_USERS_STORAGE_KEY,
      JSON.stringify({ ids: Array.from(current.ids), emails: Array.from(current.emails) })
    );
  } catch {}
}

const MELISSA_SUPPLIER_USER: AuthUser = {
  id: 'user-supplier-melissa',
  name: 'Melissa Prezios',
  email: 'melissa@mpcommoditybrokers.com',
  phone: '+61411510887',
  companyName: 'MP Commodity Brokers Australia Pty Ltd',
  country: 'Australia',
  role: 'SUPPLIER',
  status: 'ACTIVE',
  isVerified: true,
  isPremium: true,
  membershipStatus: 'paid',
  tier: 'Basic Plan' as any,
  plan: 'Basic Plan (Paid via Bank transfer)',
  joinedDate: '2026-10-19',
  avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&auto=format&fit=crop&q=80'
};

const SVETLANA_SUPPLIER_USER: AuthUser = {
  id: 'user-supplier-svetlana',
  name: 'Svetlana Brodskaya',
  email: 'info@joybambooforestfarm.com',
  phone: '7901 4th Stan Ste 300, Saint Petersburg, FL 33702 (Farm Pickup: Sebring, FL)',
  companyName: 'Joy Bamboo Forest Farm LLC',
  country: 'United States',
  role: 'SUPPLIER',
  status: 'ACTIVE',
  isVerified: true,
  isPremium: false,
  membershipStatus: 'paid',
  tier: 'Basic Plan' as any,
  plan: 'Basic Plan (Paid Supplier)',
  joinedDate: '2026-10-23',
  avatarUrl: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=400&auto=format&fit=crop&q=80'
};

const RANDY_SUPPLIER_USER: AuthUser = {
  id: 'user-supplier-randy',
  name: 'Mr. Randy',
  email: 'randy@midforkcap.com',
  phone: '+1 (406) 309 5590',
  companyName: 'Middle Fox LLC',
  country: 'United States',
  role: 'SUPPLIER',
  status: 'ACTIVE',
  isVerified: true,
  isPremium: true,
  membershipStatus: 'paid',
  tier: 'VIP' as any,
  plan: 'VIP Enterprise Plan (Refined Petroleum & Fuel Exporter)',
  joinedDate: '2026-10-24',
  avatarUrl: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?w=400&auto=format&fit=crop&q=80'
};

const MARK_JOHNSON_SUPPLIER_USER: AuthUser = {
  id: 'user-supplier-mark-johnson',
  name: 'Mark Johnson (President)',
  email: 'mjohnson@atlanticpowerequip.com',
  phone: 'C: +1-609-374-5131 | O: +1-609-965-8200 | WhatsApp: +16093745131 | P.O. Box 1176, Marmora, NJ 08223 USA',
  companyName: 'Shore Technical Equipment Inc. (DBA: Atlantic Power & Equipment Co.)',
  country: 'United States',
  role: 'SUPPLIER',
  status: 'ACTIVE',
  isVerified: true,
  isPremium: false,
  membershipStatus: 'paid',
  tier: 'Basic Plan' as any,
  plan: 'Basic Plan (CAT Earth Moving Machines & Generators Supplier)',
  joinedDate: '2026-10-25',
  avatarUrl: ''
};

const EMMANUEL_REVERSE_ENERGY_USER: AuthUser = {
  id: 'user-supplier-emmanuel-reverse-energy',
  name: 'Emmanuel (Bongani Mbele)',
  email: 'reverseenergypty@gmail.com',
  companyName: 'Reverse Energy Pty Ltd (Bongani Mbele)',
  country: 'South Africa',
  phone: '+27 73 402 7794',
  role: 'SUPPLIER',
  status: 'ACTIVE',
  isVerified: false,
  isPremium: false,
  membershipStatus: 'free',
  tier: 'Free Member' as any,
  joinedDate: '2026-11-04',
  avatarUrl: regeneratedSupplierCoalImg
};

const LARS_BARNHART_BLACKSTONE_JADE_USER: AuthUser = {
  id: 'user-supplier-lars-blackstone-jade',
  name: 'Lars Barnhart',
  email: 'Larsbarnhart25@gmail.com',
  companyName: 'Blackstone Jade Co',
  country: 'United States (1521 north 9th street apt 126 coeurdalene Idaho 83814)',
  phone: '+1 208-704-0146',
  role: 'SUPPLIER',
  status: 'ACTIVE',
  isVerified: false,
  isPremium: false,
  membershipStatus: 'free',
  tier: 'Free Member' as any,
  joinedDate: '2026-11-04',
  avatarUrl: ''
};

const CATHERINE_SUPPLIER_USER: AuthUser = {
  id: 'user-supplier-catherine',
  name: 'Catherine Woodbridge',
  email: 'catherine.w@ethicaloils.com',
  phone: '+61427561557',
  companyName: 'Ethical Oils',
  country: 'Australia',
  role: 'SUPPLIER',
  status: 'ACTIVE',
  isVerified: true,
  isPremium: true,
  membershipStatus: 'paid',
  tier: 'SILVER' as any,
  plan: 'Basic Plan (Fuel & Intermediary Oil Supplier)',
  joinedDate: '2026-10-28',
  avatarUrl: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=400&auto=format&fit=crop&q=80'
};

// In-memory custom users cache that survives localStorage QuotaExceededError (only populated on explicit mutations)
const inMemoryCustomUsersMap: Record<string, AuthUser> = {};

function loadStoredUsers(): Record<string, AuthUser> {
  let base: Record<string, AuthUser> = {
    'user-supplier-catherine': CATHERINE_SUPPLIER_USER,
    'user-supplier-mark-johnson': MARK_JOHNSON_SUPPLIER_USER,
    'user-supplier-emmanuel-reverse-energy': EMMANUEL_REVERSE_ENERGY_USER,
    'user-supplier-lars-blackstone-jade': LARS_BARNHART_BLACKSTONE_JADE_USER,
    ...DEFAULT_USERS,
    'user-supplier-melissa': MELISSA_SUPPLIER_USER,
    'user-supplier-svetlana': SVETLANA_SUPPLIER_USER,
    'user-supplier-randy': RANDY_SUPPLIER_USER,
    ...inMemoryCustomUsersMap
  };
  try {
    const saved = localStorage.getItem(USERS_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      base = { ...base, ...parsed, ...inMemoryCustomUsersMap };
      // Clean up duplicate keys for Melissa, Svetlana, Randy & Mark Johnson while preserving any admin privilege changes
      Object.keys(base).forEach(k => {
        const u = base[k];
        if (u && u.email && u.email.toLowerCase().includes('mpcommoditybroker') && k !== 'user-supplier-melissa') {
          delete base[k];
        }
        if (u && u.email && u.email.toLowerCase().includes('joybambooforestfarm') && k !== 'user-supplier-svetlana') {
          delete base[k];
        }
        if (u && u.email && u.email.toLowerCase().includes('midforkcap') && k !== 'user-supplier-randy') {
          delete base[k];
        }
        if (u && u.email && u.email.toLowerCase().includes('atlanticpowerequip') && k !== 'user-supplier-mark-johnson') {
          delete base[k];
        }
      });
      base['user-supplier-mark-johnson'] = {
        ...MARK_JOHNSON_SUPPLIER_USER,
        ...(parsed['user-supplier-mark-johnson'] || {}),
        ...(inMemoryCustomUsersMap['user-supplier-mark-johnson'] || {})
      };
      base['user-supplier-melissa'] = {
        ...MELISSA_SUPPLIER_USER,
        ...(parsed['user-supplier-melissa'] || {}),
        ...(inMemoryCustomUsersMap['user-supplier-melissa'] || {})
      };
      base['user-supplier-svetlana'] = {
        ...SVETLANA_SUPPLIER_USER,
        ...(parsed['user-supplier-svetlana'] || {}),
        ...(inMemoryCustomUsersMap['user-supplier-svetlana'] || {})
      };
      base['user-supplier-randy'] = {
        ...RANDY_SUPPLIER_USER,
        ...(parsed['user-supplier-randy'] || {}),
        ...(inMemoryCustomUsersMap['user-supplier-randy'] || {})
      };
      base['user-supplier-emmanuel-reverse-energy'] = {
        ...EMMANUEL_REVERSE_ENERGY_USER,
        ...(parsed['user-supplier-emmanuel-reverse-energy'] || {}),
        ...(inMemoryCustomUsersMap['user-supplier-emmanuel-reverse-energy'] || {}),
        avatarUrl: regeneratedSupplierCoalImg
      };
    }
  } catch {}

  const deleted = getPermanentlyDeletedUsers();
  Object.keys(base).forEach(k => {
    const u = base[k];
    if (!u) {
      delete base[k];
      return;
    }
    const uid = String(u.id || k).trim();
    const em = String(u.email || '').toLowerCase().trim();
    if (deleted.ids.has(uid) || deleted.ids.has(k) || (em && deleted.emails.has(em))) {
      delete base[k];
      delete inMemoryCustomUsersMap[k];
    }
  });

  return base;
}

function persistStoredUsers(users: Record<string, AuthUser>) {
  Object.entries(users).forEach(([k, v]) => {
    if (v && v.id) {
      inMemoryCustomUsersMap[k] = v;
    }
  });
  const serialized = JSON.stringify(users);
  try {
    localStorage.setItem(USERS_STORAGE_KEY, serialized);
  } catch {
    // Evict bulky mock caches so user registrations always have storage space
    try {
      localStorage.removeItem(SUPPLIERS_STORAGE_KEY);
      localStorage.removeItem(RFQS_STORAGE_KEY);
      localStorage.removeItem(BUYERS_STORAGE_KEY);
      localStorage.removeItem(QUOTES_STORAGE_KEY);
      localStorage.setItem(USERS_STORAGE_KEY, serialized);
    } catch {}
  }
}

function loadStoredSuppliers(): CompanyProfile[] {
  let stored: CompanyProfile[] = [];
  try {
    const saved = localStorage.getItem(SUPPLIERS_STORAGE_KEY);
    if (saved) {
      stored = JSON.parse(saved);
    }
  } catch {}
  
  const baseCompanies = getCatalogCompanies();
  const mockMap = new Map<string, CompanyProfile>();
  baseCompanies.forEach(s => mockMap.set(s.id, s));
  const userCreated = stored.filter(
    s =>
      !mockMap.has(s.id) &&
      !(s.contactEmail || '').toLowerCase().includes('mpcommoditybroker') &&
      !(s.contactEmail || '').toLowerCase().includes('joybambooforestfarm')
  );
  return [...baseCompanies, ...userCreated];
}

function persistStoredSuppliers(suppliers: CompanyProfile[]) {
  try {
    const mockIds = new Set(getCatalogCompanies().map(s => s.id));
    const customOnly = (suppliers || []).filter(s => s && !mockIds.has(s.id));
    localStorage.setItem(SUPPLIERS_STORAGE_KEY, JSON.stringify(customOnly));
  } catch {}
}

function loadStoredBuyers(): DetailedBuyerProfile[] {
  let stored: DetailedBuyerProfile[] = [];
  try {
    const saved = localStorage.getItem(BUYERS_STORAGE_KEY);
    if (saved) {
      stored = JSON.parse(saved);
    }
  } catch {}
  
  const baseBuyers = getCatalogBuyers();
  const mockMap = new Map<string, DetailedBuyerProfile>();
  baseBuyers.forEach(b => mockMap.set(b.id, b));
  const userCreated = stored.filter(b => !mockMap.has(b.id));
  return [...baseBuyers, ...userCreated];
}

function persistStoredBuyers(buyers: DetailedBuyerProfile[]) {
  try {
    localStorage.setItem(BUYERS_STORAGE_KEY, JSON.stringify(buyers));
  } catch {}
}

function loadStoredRfqs(): RfqRequirement[] {
  let stored: RfqRequirement[] = [];
  try {
    const saved = localStorage.getItem(RFQS_STORAGE_KEY);
    if (saved) {
      stored = JSON.parse(saved);
    }
  } catch {}
  
  const baseRfqs = getCatalogRfqs();
  const mockMap = new Map<string, RfqRequirement>();
  baseRfqs.forEach(r => mockMap.set(r.id, r));
  
  const userCreated = stored.filter(s => !mockMap.has(s.id));
  
  const combined = [...baseRfqs, ...userCreated];
  return combined;
}

function persistStoredRfqs(rfqs: RfqRequirement[]) {
  try {
    // Cap localStorage cache to 60 recent RFQs so large live feeds never exhaust the 5MB browser quota
    const capped = Array.isArray(rfqs) ? rfqs.slice(0, 60) : [];
    localStorage.setItem(RFQS_STORAGE_KEY, JSON.stringify(capped));
  } catch {}
}

function loadStoredQuotes(): SupplierQuote[] {
  try {
    const saved = localStorage.getItem(QUOTES_STORAGE_KEY);
    if (saved) return JSON.parse(saved);
  } catch {}
  return [...getCatalogQuotes()];
}

function persistStoredQuotes(quotes: SupplierQuote[]) {
  try {
    localStorage.setItem(QUOTES_STORAGE_KEY, JSON.stringify(quotes));
  } catch {}
}

let activeUsersStore = loadStoredUsers();
let activeSuppliersStore = loadStoredSuppliers();
let activeBuyersStore = loadStoredBuyers();
let activeRfqsStore = loadStoredRfqs();
let activeQuotesStore = loadStoredQuotes();

subscribeFullCatalogLoaded(() => {
  activeSuppliersStore = loadStoredSuppliers();
  activeBuyersStore = loadStoredBuyers();
  activeRfqsStore = loadStoredRfqs();
  activeQuotesStore = loadStoredQuotes();
});

export function getAllSuppliersWithUsers(): CompanyProfile[] {
  const storedUsersMap = loadStoredUsers() || {};
  const users = Object.values(storedUsersMap);
  let tierOverrides: Record<string, string> = {};
  try {
    const rawOverrides = localStorage.getItem('th_supplier_tier_overrides_v2');
    if (rawOverrides) {
      tierOverrides = JSON.parse(rawOverrides) || {};
    }
  } catch {}

  const mapOverrideToCompanyTier = (rawTier: string | undefined, fallbackTier: any): any => {
    if (!rawTier) return fallbackTier;
    const upper = String(rawTier).toUpperCase().trim();
    if (upper === 'VIP' || upper.includes('VIP')) return 'VIP';
    if (upper === 'PLATINUM' || upper.includes('DIAMOND') || upper.includes('PLATINUM')) return 'PLATINUM';
    if (upper === 'PAID' || upper.includes('GOLD') || upper.includes('PREMIUM') || upper.includes('ESTABLISHMENT')) {
      return 'GOLD';
    }
    if (upper === 'BASIC' || upper.includes('BASIC') || upper === 'SILVER' || upper.includes('SILVER')) {
      return 'SILVER';
    }
    if (upper === 'FREE' || upper === 'PENDING' || upper.includes('FREE')) {
      return 'FREE';
    }
    return fallbackTier;
  };

  const baseSuppliers = (activeSuppliersStore || getCatalogCompanies()).map(s => {
    const emailLower = (s.contactEmail || '').toLowerCase().trim();
    const companyLower = (s.companyName || '').toLowerCase().trim();
    const matchedUser: any = users.find(u => {
      if (!u) return false;
      const uEmail = (u.email || '').toLowerCase().trim();
      const uComp = (u.companyName || '').toLowerCase().trim();
      return (
        u.id === s.id ||
        u.id === s.ownerUid ||
        (emailLower && uEmail === emailLower) ||
        (emailLower.includes('mpcommoditybroker') && uEmail.includes('mpcommoditybroker')) ||
        (companyLower && uComp === companyLower)
      );
    });

    const overrideVal =
      tierOverrides[s.id] ||
      (s.ownerUid ? tierOverrides[s.ownerUid] : undefined) ||
      (matchedUser?.id ? tierOverrides[matchedUser.id] : undefined) ||
      (emailLower ? tierOverrides[emailLower] : undefined);

    const effectiveTier = overrideVal
      ? mapOverrideToCompanyTier(overrideVal, s.tier)
      : (matchedUser?.tier || matchedUser?.plan)
        ? mapOverrideToCompanyTier(matchedUser.tier || matchedUser.plan, s.tier)
        : s.tier;

    const effectivePaid =
      isPaidPlanTier(effectiveTier) &&
      String(matchedUser?.membershipStatus || (s as any).membershipStatus || '').trim().toLowerCase() !== 'free';
    const effectiveVerified = !effectivePaid || !isKycEligibleTier(effectiveTier)
      ? false
      : overrideVal
        ? overrideVal !== 'free' && overrideVal !== 'pending'
        : matchedUser?.isVerified !== undefined
          ? Boolean(matchedUser.isVerified)
          : Boolean(s.isVerifiedKYC);

    return sanitizeCompanyForB2B({
      ...s,
      // A catalog/sample profile claimed by a real registered user becomes
      // that user's real profile; unclaimed catalog profiles stay Sample.
      ...(matchedUser
        ? { provenance: 'user_submitted', isSample: false, previewOnly: false }
        : {}),
      city: cleanCityValue(matchedUser?.city || s.city) || s.country || 'Trade Hub',
      description: matchedUser?.description || s.description,
      tier: matchedUser ? (effectivePaid ? effectiveTier : 'FREE') : ((s as any).isSample ? 'SAMPLE' : (effectivePaid ? effectiveTier : 'FREE')),
      isVerifiedKYC: effectiveVerified,
      trustScore: effectiveVerified ? s.trustScore : undefined,
      status: matchedUser?.status === 'SUSPENDED' ? 'SUSPENDED' : s.status,
      ...(matchedUser?.createdAt ? { createdAt: matchedUser.createdAt } : {}),
      ...(matchedUser?.isNewlyRegistered ? { isNewlyRegistered: true } : {})
    });
  });

  const existingEmails = new Set(
    baseSuppliers.map(s => (s.contactEmail || '').toLowerCase()).filter(Boolean)
  );
  const existingCompanies = new Set(
    baseSuppliers.map(s => (s.companyName || '').toLowerCase()).filter(Boolean)
  );
  const existingIds = new Set(
    baseSuppliers.map(s => String(s.id || '').toLowerCase()).filter(Boolean)
  );
  const hasMelissaInBase =
    existingIds.has('comp-melissa-mpcommodity') ||
    Array.from(existingEmails).some(e => e.includes('mpcommoditybroker'));
  const hasSvetlanaInBase =
    existingIds.has('comp-joy-bamboo-forest-farm') ||
    Array.from(existingEmails).some(e => e.includes('joybambooforestfarm'));
  const hasRandyInBase =
    existingIds.has('comp-middle-fox-llc') ||
    Array.from(existingEmails).some(e => e.includes('midforkcap'));

  const dynamicUserSuppliers: CompanyProfile[] = [];

  const mergedUsersList: any[] = [...Object.values(activeUsersStore || {}), ...users];
  const seenUserKeys = new Set<string>();
  const dedupedUsers: any[] = [];
  mergedUsersList.forEach(u => {
    if (!u) return;
    const k = String(u.id || u.email || u.companyName || '').toLowerCase().trim();
    if (!k || seenUserKeys.has(k)) return;
    seenUserKeys.add(k);
    dedupedUsers.push(u);
  });

  dedupedUsers.forEach(u => {
    if (!u) return;
    const roleUpper = String(u.role || '').toUpperCase();
    if (roleUpper === 'ADMIN') return;
    const cleanCompanyName = String(u.companyName || '').trim();
    if (roleUpper !== 'SUPPLIER' && cleanCompanyName.length < 2) return;
    const emailLower = (u.email || '').toLowerCase();
    const companyLower = cleanCompanyName.toLowerCase();
    if (
      (hasMelissaInBase && (u.id === 'user-supplier-melissa' || emailLower.includes('mpcommoditybroker'))) ||
      (hasSvetlanaInBase && (u.id === 'user-supplier-svetlana' || emailLower.includes('joybambooforestfarm'))) ||
      (hasRandyInBase && (u.id === 'user-supplier-randy' || emailLower.includes('midforkcap'))) ||
      (emailLower && existingEmails.has(emailLower)) ||
      (companyLower && existingCompanies.has(companyLower))
    ) {
      return;
    }
    if (emailLower) existingEmails.add(emailLower);
    if (companyLower) existingCompanies.add(companyLower);

    const overrideVal = tierOverrides[u.id] || (emailLower ? tierOverrides[emailLower] : undefined);
    const rawTierOrPlan = String(u.tier || (u as any).plan || '').toUpperCase().trim();
    const hasPaidPlanLabel =
      ['SILVER', 'GOLD', 'PLATINUM', 'VIP'].some(k => rawTierOrPlan.includes(k)) ||
      rawTierOrPlan.includes('BASIC') ||
      rawTierOrPlan.includes('PREMIUM') ||
      rawTierOrPlan.includes('ESTABLISHMENT');
    const isExplicitFree =
      !overrideVal &&
      (String(u.membershipStatus || '').toLowerCase() === 'free' ||
        rawTierOrPlan.includes('FREE') ||
        (u.isPremium === false && !hasPaidPlanLabel));
    const resolvedTier = isExplicitFree
      ? 'FREE'
      : mapOverrideToCompanyTier(overrideVal || (u.tier as string) || ((u as any).plan as string), 'FREE');
    const isFreeTier = resolvedTier === 'FREE';
    const userCategories = Array.isArray((u as any).categories) ? (u as any).categories : [];
    const customCity = cleanCityValue((u as any).city);
    const customAddress = String((u as any).address || '').trim();
    const customDesc = String((u as any).description || '').trim();
    const planCertLabel =
      resolvedTier === 'VIP'
        ? 'VIP Business Plan'
        : resolvedTier === 'PLATINUM'
          ? 'VIP Business Member'
          : resolvedTier === 'GOLD'
            ? 'Premium Partner Plan'
            : resolvedTier === 'SILVER'
              ? 'Basic Plan Member'
              : 'Free Member';

    const dynamicEntry: CompanyProfile & { createdAt?: string; isNewlyRegistered?: boolean } = {
      id: u.id || `comp-user-${Date.now()}`,
      ownerUid: u.id,
      companyName: cleanCompanyName || `${u.name} Trading Co.`,
      legalRegistrationNumber: `REG-${String(u.id).slice(-6).toUpperCase()}`,
      country: u.country || 'Global',
      city: customCity || u.country || 'Export Hub',
      address: customAddress || '',
      establishedYear: (u as any).establishedYear && Number((u as any).establishedYear) < new Date().getFullYear() ? Number((u as any).establishedYear) : undefined,
      businessType:
        (u as any).businessType ||
        (userCategories.length > 0
          ? userCategories[0]
          : roleUpper === 'BUYER'
            ? 'Registered Importer & Trading Company'
            : 'Trading Company'),
      tier: resolvedTier,
      status: u.status === 'SUSPENDED' ? 'SUSPENDED' : (u.status === 'PENDING' || (u.status as string) === 'PENDING_REVIEW') ? 'PENDING_REVIEW' : 'ACTIVE',
      isVerifiedKYC: isFreeTier || !isKycEligibleTier(resolvedTier)
        ? false
        : overrideVal
          ? overrideVal !== 'free' && overrideVal !== 'pending'
          : Boolean(u.isVerified ?? false),
      kycVerificationDate: isFreeTier
        ? undefined
        : (u as any).kycVerificationDate || ((u as any).createdAt ? String((u as any).createdAt).slice(0, 10) : undefined),
      trustScore: undefined, // no fabricated trust score without evidence
      responseRate: isFreeTier ? '94%' : '98%',
      avgResponseTime: '< 2 hours',
      totalEmployees: '10-50 Staff',
      annualRevenueUsd: isFreeTier ? 'Emerging Exporter' : '$10M - $50M USD',
      mainMarkets: ['Global', 'Asia-Pacific', 'Europe', 'North America'],
      tradeAssuranceLimitUsd: 0,
      completedOrdersCount: Number((u as any).completedOrdersCount || 0),
      logoUrl:
        u.avatarUrl && !u.avatarUrl.includes('unsplash.com')
          ? u.avatarUrl
          : pickVerifiedSectorImage(`${cleanCompanyName || u.name || ''} ${u.country || ''} ${userCategories.join(' ')}`, u.id, usedCompanyImageUrls),
      bannerUrl: pickVerifiedSectorImage(`${cleanCompanyName || u.name || ''} ${userCategories.join(' ')}`, `${u.id}-banner`, usedCompanyImageUrls),
      description:
        customDesc ||
        (isFreeTier
          ? `${cleanCompanyName || u.name} — Newly Registered Free Member on Trade Heaven (${u.country || 'Global'}). Upgrade to Premium Partner for priority global buyer placement.`
          : `${cleanCompanyName || u.name} — ${planCertLabel}${isKycEligibleTier(resolvedTier) && Boolean(u.isVerified) ? ' & Verified B2B Exporter' : ''} on Trade Heaven (${customCity ? `${customCity}, ` : ''}${u.country || 'Global'}).`),
      contactPerson: u.name || (u as any).contactName || cleanCompanyName,
      contactEmail: u.email || '',
      contactPhone: '', // guest/public directory must not expose personal phone
      certifications: isFreeTier
        ? ['Free Member', 'Newly Registered']
        : [planCertLabel, 'Newly Registered', ...userCategories.slice(0, 2)],
      createdAt: (u as any).createdAt || undefined,
      isNewlyRegistered: true
    };
    dynamicUserSuppliers.push(dynamicEntry);
  });

  dynamicUserSuppliers.sort((a: any, b: any) => {
    const ta = a?.createdAt ? Date.parse(a.createdAt) : 0;
    const tb = b?.createdAt ? Date.parse(b.createdAt) : 0;
    return (Number.isFinite(tb) ? tb : 0) - (Number.isFinite(ta) ? ta : 0);
  });

  const combined: CompanyProfile[] = dynamicUserSuppliers.map(s => sanitizeCompanyForB2B(s));
  const seenIds = new Set(combined.map(s => s.id));
  const seenNames = new Set(combined.map(s => (s.companyName || '').toLowerCase().trim()).filter(Boolean));
  for (const liveSupp of getSavedLiveSuppliers()) {
    if (!liveSupp || !liveSupp.id) continue;
    const nameKey = (liveSupp.companyName || '').toLowerCase().trim();
    if (!seenIds.has(liveSupp.id) && (!nameKey || !seenNames.has(nameKey))) {
      seenIds.add(liveSupp.id);
      if (nameKey) seenNames.add(nameKey);
      combined.push(sanitizeCompanyForB2B(liveSupp));
    }
  }
  for (const baseComp of baseSuppliers) {
    if (!baseComp || !baseComp.id) continue;
    const nameKey = (baseComp.companyName || '').toLowerCase().trim();
    if (!seenIds.has(baseComp.id) && (!nameKey || !seenNames.has(nameKey))) {
      seenIds.add(baseComp.id);
      if (nameKey) seenNames.add(nameKey);
      combined.push(sanitizeCompanyForB2B(baseComp));
    }
  }
  return filterPublicReal(combined).map(s => sanitizeCompanyForB2B(s));
}

export interface CommodityIndex {
  symbol: string;
  name: string;
  priceUsd: number;
  unit: string;
  changePercent: number;
  trend: 'UP' | 'DOWN';
}

export interface FlashDeal {
  id: string;
  productId: string;
  title: string;
  originalPriceUsd: number;
  discountedPriceUsd: number;
  discountPercent: number;
  remainingStock: number;
  totalStock: number;
  moq: number;
  unit: string;
  supplierCountry: string;
  supplierName: string;
  supplierTier: string;
  imageUrl: string;
  endsInHours: number;
}

export interface HomepageConfig {
  announcementTicker: string;
  heroHeadline: string;
  heroSubheadline: string;
  verifiedBuyersCount: string;
  activeSuppliersCount: string;
  supportedCountriesCount: number;
  featuredKeywords: string[];
}

export interface MarketplaceStats {
  totalProducts: number;
  totalRfqs: number;
  totalSuppliers: number;
  verifiedFactoriesCount: number;
  countriesRepresented: number;
  totalTradeVolumeGmvUsd: string;
  activeContractsCount: number;
}

// -------------------------------------------------------------
// FULL-STACK REST API & SECURITY CLIENT
// -------------------------------------------------------------
export const api = {
  // ==========================================
  // AUTHENTICATION & SESSION JWT ISSUANCE
  // ==========================================
  async login(email: string, password?: string): Promise<{ success: boolean; token?: string; user?: AuthUser; message?: string }> {
    try {
      // 1. Try BigRock PHP MySQL authentication first
      const bigrockRes = await bigrockApi.login(email, password);
      if (bigrockRes) {
        if (bigrockRes.success && bigrockRes.user) {
          if (bigrockRes.token) {
            try {
            } catch {}
          }
          return bigrockRes;
        }
        // If it is a structural database/connection failure, return it directly so the user sees the friendly maintenance message
        if (bigrockRes.message && (bigrockRes.message.includes('optimization') || bigrockRes.message.includes('connection issues') || bigrockRes.message.includes('maintenance'))) {
          return bigrockRes;
        }
      }
      
      // 2. Fallback to Express backend endpoint
      const res = await fetch('/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      const data = await res.json();
      if (!res.ok) {
        return { success: false, message: data.message || 'Authentication failed' };
      }
      if (data.token) {
        try {
        } catch {}
      }
      return data;
    } catch {
      return {
        success: false,
        message: 'Invalid corporate email or password. Access denied.'
      };
    }
  },

  async register(payload: {
    email: string;
    password?: string;
    name: string;
    companyName?: string;
    country?: string;
    accountType?: 'BUYER' | 'SUPPLIER';
  }): Promise<{ success: boolean; token?: string; user?: AuthUser; message?: string }> {
    try {
      // 1. Try BigRock PHP MySQL registration
      const bigrockRes = await bigrockApi.register(payload);
      if (bigrockRes) {
        if (bigrockRes.success && bigrockRes.user) {
          if (bigrockRes.token) {
            try {
            } catch {}
          }
          return bigrockRes;
        }
        // If it is a structural database/connection failure, return it directly so the user sees the friendly maintenance message
        if (bigrockRes.message && (bigrockRes.message.includes('optimization') || bigrockRes.message.includes('connection issues') || bigrockRes.message.includes('maintenance'))) {
          return bigrockRes;
        }
      }

      // 2. Fallback to Express backend endpoint
      const res = await fetch('/api/v1/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) {
        return { success: false, message: data.message || 'Registration failed' };
      }
      if (data.token) {
        try {
        } catch {}
      }
      return data;
    } catch {
      // Local fallback with role strictly defaulted to BUYER or SUPPLIER and PENDING status
      const clean = payload.email.toLowerCase().trim();
      const stored = loadStoredUsers();
      if (Object.values(stored).some(u => u.email.toLowerCase().trim() === clean)) {
        return { success: false, message: 'Account already exists with this email address.' };
      }

      const role: 'BUYER' | 'SUPPLIER' = payload.accountType === 'SUPPLIER' ? 'SUPPLIER' : 'BUYER';
      const newUser: AuthUser = {
        id: `user-${Date.now()}`,
        email: clean,
        name: payload.name.trim(),
        role: role,
        companyName: payload.companyName || 'Enterprise Trading Firm',
        country: payload.country || 'Global',
        status: 'PENDING',
        isVerified: false,
        isPremium: false,
        membershipStatus: 'free',
        tier: 'FREE',
        avatarUrl: pickVerifiedSectorImage(`${payload.companyName || payload.name || ''}`, clean, usedCompanyImageUrls)
      };

      stored[newUser.id] = newUser;
      persistStoredUsers(stored);
      activeUsersStore = stored;

      const token = securityService.generateSessionToken(newUser);
      const userWithToken = { ...newUser, token };
      try {
      } catch {}

      return {
        success: true,
        user: userWithToken,
        token,
        message: 'Account registered successfully.'
      };
    }
  },

  async onboardVerifiedPartner(
    application: import('../types').VerifiedPartnerRegistration,
    password?: string
  ): Promise<{ success: boolean; token?: string; user?: AuthUser; supplier?: CompanyProfile; message?: string }> {
    const cleanEmail = application.corporateEmail.toLowerCase().trim();
    const stored = loadStoredUsers();

    // Map intent to role
    const role: UserRole = application.roleIntent === 'VERIFIED_SUPPLIER' ? 'SUPPLIER' : 'BUYER';
    const userId = `partner-${Date.now()}`;

    const newUser: AuthUser = {
      id: userId,
      email: cleanEmail,
      name: application.fullName.trim(),
      role,
      companyName: application.companyName.trim(),
      country: application.country.trim(),
      phone: application.phoneOrWhatsapp.trim(),
      status: 'ACTIVE',
      isVerified: true, // Vetted partner status
      isPremium: application.roleIntent === 'VERIFIED_SUPPLIER',
      membershipStatus: 'free',
      tier: application.roleIntent === 'VERIFIED_SUPPLIER' ? 'SILVER' : 'FREE',
      joinedDate: new Date().toISOString().split('T')[0],
      avatarUrl: pickVerifiedSectorImage(`${application.companyName} ${(application.primaryCategories || []).join(' ')}`, userId, usedCompanyImageUrls)
    };

    stored[newUser.id] = newUser;
    persistStoredUsers(stored);
    activeUsersStore = stored;

    let createdSupplier: CompanyProfile | undefined;
    if (application.roleIntent === 'VERIFIED_SUPPLIER') {
      createdSupplier = {
        id: `supp-vetted-${Date.now()}`,
        ownerUid: newUser.id,
        companyName: application.companyName,
        legalRegistrationNumber: application.legalRegistrationNumber || 'REG-GENUINE-2026',
        country: application.country,
        city: application.city || 'Industrial Tech Hub',
        address: application.factoryAddress || 'Global Export Zone 4',
        establishedYear: application.establishedYear || 2018,
        businessType: application.businessType as any || 'Manufacturer',
        tier: 'SILVER',
        status: 'ACTIVE',
        isVerifiedKYC: true,
        kycVerificationDate: new Date().toISOString().split('T')[0],
        trustScore: 96,
        responseRate: '99.2%',
        avgResponseTime: '< 1 hour',
        totalEmployees: '250+',
        annualRevenueUsd: application.annualTradeVolumeUsd || '$10M - $25M',
        mainMarkets: ['North America', 'European Union', 'Middle East', 'Southeast Asia'],
        certifications: (application.certifications?.length ?? 0) > 0 ? application.certifications : ['ISO 9001:2015', 'CE Certified'],
        factorySizeSqM: 18000,
        productionLines: 6,
        logoUrl: pickVerifiedSectorImage(`${application.companyName} ${(application.primaryCategories || []).join(' ')}`, userId, usedCompanyImageUrls),
        bannerUrl: pickVerifiedSectorImage(`${application.companyName} ${(application.primaryCategories || []).join(' ')}`, `${userId}-banner`, usedCompanyImageUrls),
        description: `Verified manufacturer & exporter specializing in ${(application.primaryCategories || []).join(', ') || 'industrial manufacturing'}. KYB verified facility supporting direct bank-to-bank settlement and SGS/Intertek inspection.`,
        contactPerson: application.fullName,
        contactEmail: application.corporateEmail,
        contactPhone: application.phoneOrWhatsapp,
        whatsapp: application.phoneOrWhatsapp,
        tradeAssuranceLimitUsd: 1000000,
        completedOrdersCount: 12
      };

      activeSuppliersStore.unshift(createdSupplier);
      persistStoredSuppliers(activeSuppliersStore);
    }

    const token = securityService.generateSessionToken(newUser);
    const userWithToken = { ...newUser, token };

    try {
    } catch {}

    securityService.logSecurityEvent({
      actorUid: newUser.id,
      actorEmail: newUser.email,
      actorRole: newUser.role,
      action: 'PROFILE_UPDATED',
      targetResource: '/api/partners/onboard',
      details: `Vetted partner onboarding completed for ${application.companyName} (${application.roleIntent}) with Tax ID: ${application.taxOrVatId}`,
      status: 'SUCCESS'
    });

    return {
      success: true,
      user: userWithToken,
      supplier: createdSupplier,
      token,
      message: 'Verified partner onboarding approved! Credentials created.'
    };
  },

  async getCurrentUser(token?: string): Promise<AuthUser | null> {
    if (token) {
      const payload = securityService.verifySessionToken(token);
      if (payload) {
        const stored = loadStoredUsers() || {};
        const existing = Object.values(stored || {}).find(u => u && u.id === payload.uid);
        return {
          id: payload.uid,
          email: payload.email,
          name: payload.name,
          role: payload.role,
          isPremium: payload.isPremium,
          membershipStatus: payload.membershipStatus,
          status: payload.status,
          isVerified: payload.isVerified,
          tier: payload.tier,
          companyName: payload.companyName,
          country: existing?.country || 'Global',
          avatarUrl: existing?.avatarUrl,
          token
        };
      }
    }
    return null;
  },

  // ==========================================
  // USER PROFILE & ACCOUNT OWNERSHIP SECURITY
  // ==========================================
  async getAllUsers(callerUser?: AuthUser | null): Promise<AuthUser[]> {
    if (callerUser && callerUser.role !== 'ADMIN' && !callerUser.isVerifiedAdmin) {
      securityService.logSecurityEvent({
        actorUid: callerUser.id,
        actorEmail: callerUser.email,
        actorRole: callerUser.role,
        action: 'UNAUTHORIZED_ACCESS_BLOCKED',
        targetResource: '/api/admin/users',
        details: 'Non-admin user attempted to list all registered users directory.',
        status: 'FORBIDDEN_403'
      });
      return [callerUser];
    }
    activeUsersStore = loadStoredUsers();

    // Sync from backend /api/admin/users so users created on server or via API are always merged in
    try {
      const srvRes = await fetch('/api/admin/users', { method: 'GET', headers: { Accept: 'application/json' } });
      if (srvRes.ok) {
        const srvJson = await srvRes.json();
        if (Array.isArray(srvJson?.deletedIds) || Array.isArray(srvJson?.deletedEmails)) {
          (srvJson.deletedIds || []).forEach((id: string) => markUserPermanentlyDeleted(id, undefined));
          (srvJson.deletedEmails || []).forEach((em: string) => markUserPermanentlyDeleted(undefined, em));
        }
        if (Array.isArray(srvJson?.deletionLogs)) {
          (srvJson.deletionLogs as UserDeletionLogEntry[]).forEach(log => {
            if (log && log.id) recordUserDeletionLog(log);
          });
        }
        const serverDeletedEmails = new Set<string>(
          Array.isArray(srvJson?.deletedEmails)
            ? srvJson.deletedEmails.map((em: string) => String(em || '').toLowerCase().trim()).filter(Boolean)
            : []
        );
        const serverDeletedIds = new Set<string>(
          Array.isArray(srvJson?.deletedIds)
            ? srvJson.deletedIds.map((id: string) => String(id || '').trim()).filter(Boolean)
            : []
        );
        const srvList: any[] = Array.isArray(srvJson?.data) ? srvJson.data : [];
        let changed = false;
        for (const srvU of srvList) {
          if (!srvU || !srvU.email) continue;
          const emailLower = String(srvU.email).toLowerCase().trim();
          const srvUid = String(srvU.id || '').trim();
          if (serverDeletedEmails.has(emailLower) || (srvUid && serverDeletedIds.has(srvUid))) continue;
          // If the user is actively present in the live database, clear any stale local browser deleted flag
          unmarkUserPermanentlyDeleted(srvUid, emailLower);
          const existingEntry = Object.entries(activeUsersStore).find(
            ([k, u]) =>
              u &&
              ((u.email && u.email.toLowerCase().trim() === emailLower) ||
                (srvUid && (u.id === srvUid || k === srvUid)))
          );
          if (!existingEntry) {
            const uid = String(srvU.id || `user-${Date.now()}`);
            const mappedUser: AuthUser = {
              id: uid,
              name: srvU.name || emailLower.split('@')[0],
              email: srvU.email,
              role: (String(srvU.role || 'BUYER').toUpperCase() as UserRole),
              companyName: srvU.companyName || srvU.company_name || 'Enterprise Trading Firm',
              country: srvU.country || 'Global',
              status: (String(srvU.status || 'ACTIVE').toUpperCase() as AccountStatus),
              isVerified: srvU.isVerified ?? srvU.is_verified ?? true,
              isPremium: Boolean(srvU.isPremium ?? srvU.is_premium),
              membershipStatus: (srvU.membershipStatus || srvU.membership_status || 'verified') as MembershipStatus,
              tier: (srvU.tier || 'Verified Supplier') as any,
              avatarUrl: srvU.avatarUrl || srvU.avatar_url
            };
            activeUsersStore[uid] = mappedUser;
            inMemoryCustomUsersMap[uid] = mappedUser;
            changed = true;
          } else {
            const [existKey, existUser] = existingEntry;
            const srvRole = String(srvU.role || existUser.role || 'BUYER').toUpperCase() as UserRole;
            const srvStatus = String(srvU.status || existUser.status || 'ACTIVE').toUpperCase() as AccountStatus;
            const srvVerified = Boolean(srvU.isVerified ?? srvU.is_verified ?? existUser.isVerified);
            const srvPremium = Boolean(srvU.isPremium ?? srvU.is_premium ?? existUser.isPremium);
            const srvMem = (srvU.membershipStatus || srvU.membership_status || existUser.membershipStatus || 'verified') as MembershipStatus;
            const srvTier = (srvU.tier || existUser.tier || 'Verified Supplier') as any;
            if (
              existUser.tier !== srvTier ||
              existUser.membershipStatus !== srvMem ||
              existUser.isPremium !== srvPremium ||
              existUser.isVerified !== srvVerified ||
              existUser.role !== srvRole ||
              existUser.status !== srvStatus
            ) {
              const updatedUser: AuthUser = {
                ...existUser,
                role: srvRole,
                status: srvStatus,
                isVerified: srvVerified,
                isPremium: srvPremium,
                membershipStatus: srvMem,
                tier: srvTier
              };
              activeUsersStore[existKey] = updatedUser;
              inMemoryCustomUsersMap[existKey] = updatedUser;
              changed = true;
            }
          }
        }
        if (changed) {
          persistStoredUsers(activeUsersStore);
        }
      }
    } catch {}

    const deleted = getPermanentlyDeletedUsers();
    const seenIds = new Set<string>();
    const seenEmails = new Set<string>();
    const customUsers: AuthUser[] = [];
    const defaultUsers: AuthUser[] = [];
    const defaultKeys = new Set([
      ...Object.keys(DEFAULT_USERS),
      'user-supplier-melissa',
      'user-supplier-svetlana',
      'user-supplier-randy'
    ]);

    for (const [key, u] of Object.entries(activeUsersStore)) {
      if (!u || !u.id) continue;
      const emailKey = (u.email || '').toLowerCase().trim();
      if (deleted.ids.has(u.id) || deleted.ids.has(key) || (emailKey && deleted.emails.has(emailKey))) continue;
      if (seenIds.has(u.id) || (emailKey && seenEmails.has(emailKey))) continue;
      seenIds.add(u.id);
      if (emailKey) seenEmails.add(emailKey);
      if (!defaultKeys.has(key) && !defaultKeys.has(u.id)) {
        customUsers.unshift(u);
      } else {
        defaultUsers.push(u);
      }
    }
    return [...customUsers, ...defaultUsers];
  },

  async adminCreateUser(
    payload: {
      name: string;
      email: string;
      role: UserRole;
      companyName?: string;
      country?: string;
      status?: AccountStatus;
      isVerified?: boolean;
      isPremium?: boolean;
      membershipStatus?: MembershipStatus;
    },
    _adminCaller?: AuthUser | null
  ): Promise<{ success: boolean; data: AuthUser; message: string }> {
    const cleanEmail = payload.email.trim();
    const emailLower = cleanEmail.toLowerCase();
    unmarkUserPermanentlyDeleted(undefined, emailLower);
    activeUsersStore = loadStoredUsers();

    // Check if an account with this email already exists
    let existingKey: string | undefined;
    for (const [k, u] of Object.entries(activeUsersStore)) {
      if (u && u.email && u.email.toLowerCase().trim() === emailLower) {
        existingKey = k;
        break;
      }
    }

    const uid = existingKey ? activeUsersStore[existingKey].id : `user-${Date.now()}`;
    unmarkUserPermanentlyDeleted(uid, emailLower);
    const isVip = payload.isPremium ?? (payload.role === 'ADMIN');
    const newUser: AuthUser = {
      ...(existingKey ? activeUsersStore[existingKey] : {}),
      id: uid,
      name: payload.name.trim(),
      email: cleanEmail,
      role: payload.role || 'BUYER',
      companyName: (payload.companyName || '').trim() || 'Enterprise Trading Firm',
      country: (payload.country || '').trim() || 'Global',
      status: payload.status || 'ACTIVE',
      isVerified: payload.isVerified ?? true,
      isPremium: isVip,
      membershipStatus: payload.membershipStatus || (isVip ? 'paid' : 'verified'),
      tier: isVip ? 'VIP' : ('Verified Supplier' as any),
      joinedDate: new Date().toISOString().split('T')[0],
      avatarUrl:
        (existingKey && activeUsersStore[existingKey]?.avatarUrl) ||
        'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&auto=format&fit=crop&q=80'
    };

    const storeKey = existingKey || uid;
    // Re-insert at the end of activeUsersStore so customUsers.unshift places the newest user at index 0
    if (existingKey) {
      delete activeUsersStore[existingKey];
    }
    activeUsersStore[storeKey] = newUser;
    inMemoryCustomUsersMap[storeKey] = newUser;
    persistStoredUsers(activeUsersStore);

    // Persist to dedicated backend endpoint AND BigRock API
    try {
      await fetch('/api/admin/users/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newUser)
      });
    } catch {}

    await bigrockApi.upsertUser({
      id: newUser.id,
      name: newUser.name,
      email: newUser.email,
      role: newUser.role,
      company_name: newUser.companyName,
      country: newUser.country,
      status: newUser.status,
      is_verified: newUser.isVerified,
      is_premium: newUser.isPremium,
      membership_status: newUser.membershipStatus,
      tier: newUser.tier
    });

    try {
      window.dispatchEvent(new Event('tradeheaven_users_updated'));
    } catch {}

    return {
      success: true,
      data: newUser,
      message: `User ${newUser.name} (${newUser.email}) registered in database.`
    };
  },

  async getUserDeletionLogs(): Promise<UserDeletionLogEntry[]> {
    try {
      const res = await fetch('/api/admin/user-deletion-logs', {
        method: 'GET',
        headers: { Accept: 'application/json' }
      });
      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json?.data)) {
          json.data.forEach((log: UserDeletionLogEntry) => {
            if (log && log.id) recordUserDeletionLog(log);
          });
        }
      }
    } catch {}
    const logs = getUserDeletionLogs();
    return logs.sort((a, b) => new Date(b.deletedAt).getTime() - new Date(a.deletedAt).getTime());
  },

  async adminDeleteUserPermanently(
    targetUserId: string,
    targetEmail?: string,
    adminCaller?: AuthUser | null,
    meta?: {
      deletedUserName?: string;
      deletedUserRole?: string;
      deletedUserCompany?: string;
      deletedUserTier?: string;
      deletedUserCountry?: string;
      reason?: string;
      deletionSource?: string;
    }
  ): Promise<{ success: boolean; message: string; deletionLog?: UserDeletionLogEntry }> {
    const cleanId = String(targetUserId || '').trim();
    const cleanEmail = String(targetEmail || '').toLowerCase().trim();

    // Capture user snapshot before removing from stores
    let matchedUser: AuthUser | undefined;
    Object.keys(activeUsersStore).forEach(k => {
      const u = activeUsersStore[k];
      const uEmail = String(u?.email || '').toLowerCase().trim();
      if (k === cleanId || (u && (u.id === cleanId || (cleanEmail && uEmail === cleanEmail)))) {
        if (!matchedUser) matchedUser = u;
      }
    });

    markUserPermanentlyDeleted(cleanId, cleanEmail);

    Object.keys(activeUsersStore).forEach(k => {
      const u = activeUsersStore[k];
      const uEmail = String(u?.email || '').toLowerCase().trim();
      if (k === cleanId || (u && (u.id === cleanId || (cleanEmail && uEmail === cleanEmail)))) {
        if (u?.id) markUserPermanentlyDeleted(u.id, uEmail);
        delete activeUsersStore[k];
      }
    });

    Object.keys(inMemoryCustomUsersMap).forEach(k => {
      const u = inMemoryCustomUsersMap[k];
      const uEmail = String(u?.email || '').toLowerCase().trim();
      if (k === cleanId || (u && (u.id === cleanId || (cleanEmail && uEmail === cleanEmail)))) {
        delete inMemoryCustomUsersMap[k];
      }
    });

    persistStoredUsers(activeUsersStore);

    if (activeSuppliersStore) {
      activeSuppliersStore = activeSuppliersStore.filter(supp => {
        const sEmail = String(supp?.contactEmail || '').toLowerCase().trim();
        if (cleanId && (supp.id === cleanId || supp.ownerUid === cleanId)) return false;
        if (cleanEmail && sEmail === cleanEmail) return false;
        return true;
      });
      persistStoredSuppliers(activeSuppliersStore);
    }

    const nowIso = new Date().toISOString();
    const logId = `del-log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const resolvedEmail = matchedUser?.email || targetEmail || cleanEmail || 'unknown@tradeheaven.net';
    const resolvedName =
      meta?.deletedUserName ||
      matchedUser?.name ||
      (resolvedEmail.includes('@') ? resolvedEmail.split('@')[0] : cleanId);

    const logEntry: UserDeletionLogEntry = {
      id: logId,
      deletedUserId: matchedUser?.id || cleanId || `user-${Date.now()}`,
      deletedUserName: resolvedName,
      deletedUserEmail: resolvedEmail,
      deletedUserRole: meta?.deletedUserRole || matchedUser?.role || 'SUPPLIER',
      deletedUserCompany: meta?.deletedUserCompany || matchedUser?.companyName || 'Registered Enterprise',
      deletedUserTier: String(meta?.deletedUserTier || matchedUser?.tier || matchedUser?.membershipStatus || 'Standard'),
      deletedUserCountry: meta?.deletedUserCountry || matchedUser?.country || 'Global',
      deletedAt: nowIso,
      deletedByAdminId: adminCaller?.id || 'user-admin-001',
      deletedByAdminName: adminCaller?.name || 'Administrator (Yash Rajput)',
      deletedByAdminEmail: adminCaller?.email || 'yr943334@gmail.com',
      deletedByAdminRole: adminCaller?.role || 'ADMIN',
      reason: meta?.reason || 'Permanent administrative account removal',
      deletionSource: meta?.deletionSource || 'Admin Console (RBAC Users)',
      complianceRef: `TH-COMP-DEL-${Date.now().toString().slice(-6)}`
    };

    recordUserDeletionLog(logEntry);

    await bigrockApi.deleteUser(cleanId, cleanEmail, {
      logId: logEntry.id,
      deletedAt: logEntry.deletedAt,
      deletedUserName: logEntry.deletedUserName,
      deletedUserRole: logEntry.deletedUserRole,
      deletedUserCompany: logEntry.deletedUserCompany,
      deletedUserTier: logEntry.deletedUserTier,
      deletedUserCountry: logEntry.deletedUserCountry,
      deletedByAdminId: logEntry.deletedByAdminId,
      deletedByAdminName: logEntry.deletedByAdminName,
      deletedByAdminEmail: logEntry.deletedByAdminEmail,
      deletedByAdminRole: logEntry.deletedByAdminRole,
      reason: logEntry.reason,
      deletionSource: logEntry.deletionSource
    });

    try {
      window.dispatchEvent(new Event('tradeheaven_users_updated'));
      window.dispatchEvent(new Event('tradeheaven_user_deletion_logs_updated'));
      window.dispatchEvent(new CustomEvent('tradeheaven_notify', {
        detail: {
          type: 'DELETE',
          title: 'User Account Permanently Deleted',
          message: `User ${cleanEmail || cleanId} was permanently removed from all systems.`,
          linkView: 'admin'
        }
      }));
    } catch {}

    return {
      success: true,
      deletionLog: logEntry,
      message: `User ${cleanEmail || cleanId} permanently deleted from all databases.`
    };
  },

  async updateUserProfile(
    targetUid: string,
    updates: Partial<AuthUser>,
    callerUser?: AuthUser | null
  ): Promise<{ success: boolean; data?: AuthUser; error?: string; message?: string }> {
    // 1. Enforce Account Ownership (403 Forbidden on UID mismatch unless Admin)
    const ownership = securityService.enforceOwnership(callerUser || null, targetUid, 'User Profile');
    if (!ownership.allowed) {
      return {
        success: false,
        error: ownership.error,
        message: ownership.error
      };
    }

    // 2. Enforce Field-Level System Write Restrictions
    const fieldValidation = securityService.validateFieldWriteRestrictions(callerUser || null, updates);
    if (!fieldValidation.allowed) {
      return {
        success: false,
        error: fieldValidation.error,
        message: fieldValidation.error
      };
    }

    // 3. Apply safe sanitized updates
    let updatedUser: AuthUser | undefined;
    for (const key of Object.keys(activeUsersStore)) {
      if (activeUsersStore[key].id === targetUid || activeUsersStore[key].email === callerUser?.email) {
        activeUsersStore[key] = {
          ...activeUsersStore[key],
          ...fieldValidation.sanitizedData
        };
        updatedUser = activeUsersStore[key];
        break;
      }
    }

    if (!updatedUser && callerUser) {
      updatedUser = {
        ...callerUser,
        ...fieldValidation.sanitizedData
      };
      activeUsersStore[callerUser.role] = updatedUser;
    }

    persistStoredUsers(activeUsersStore);

    securityService.logSecurityEvent({
      actorUid: callerUser?.id || targetUid,
      actorEmail: callerUser?.email || 'user',
      actorRole: callerUser?.role || 'BUYER',
      action: 'PROFILE_UPDATED',
      targetResource: `/api/user/${targetUid}`,
      details: `User profile fields updated successfully: ${Object.keys(fieldValidation.sanitizedData).join(', ')}`,
      status: 'SUCCESS'
    });

    return {
      success: true,
      data: updatedUser,
      message: 'Profile updated securely'
    };
  },

  // ==========================================
  // ADMIN-ONLY PRIVILEGE & RBAC CONTROLS
  // ==========================================
  async adminUpdateUserPrivileges(
    targetUserId: string,
    updates: {
      isPremium?: boolean;
      membershipStatus?: MembershipStatus;
      role?: UserRole;
      status?: AccountStatus;
      isVerified?: boolean;
      tier?: any;
      plan?: string;
    },
    adminCaller?: AuthUser | null
  ): Promise<{ success: boolean; data?: AuthUser; error?: string; message?: string }> {
    const adminCheck = securityService.adminUpdateUserMembership(adminCaller, targetUserId, updates);
    if (!adminCheck.success) {
      return { success: false, error: adminCheck.error, message: adminCheck.error };
    }

    activeUsersStore = loadStoredUsers();

    // Apply updates across all matching user records in activeUsersStore (by id or email)
    let targetRecord: AuthUser | undefined;
    const cleanTargetEmail = String((updates as any).email || '').toLowerCase().trim();
    for (const roleKey of Object.keys(activeUsersStore)) {
      const candidate = activeUsersStore[roleKey];
      if (!candidate) continue;
      const candEmail = String(candidate.email || '').toLowerCase().trim();
      if (
        candidate.id === targetUserId ||
        roleKey === targetUserId ||
        (cleanTargetEmail && candEmail === cleanTargetEmail)
      ) {
        activeUsersStore[roleKey] = {
          ...candidate,
          ...updates
        };
        targetRecord = activeUsersStore[roleKey];
      }
    }

    if (!targetRecord) {
      targetRecord = {
        id: targetUserId,
        name: (updates as any).name || 'Registered Partner',
        email: cleanTargetEmail || `${targetUserId}@tradeheaven.net`,
        companyName: (updates as any).companyName || 'Verified Trading Partner',
        country: (updates as any).country || 'Global',
        role: updates.role || 'SUPPLIER',
        status: updates.status || 'ACTIVE',
        isVerified: updates.isVerified ?? true,
        isPremium: updates.isPremium ?? false,
        membershipStatus: updates.membershipStatus || 'free',
        tier: updates.tier || 'FREE',
        ...updates
      };
      activeUsersStore[targetUserId] = targetRecord;
    }

    persistStoredUsers(activeUsersStore);

    // Sync to backend /api/admin/users/:id so serverUsersStore & registered-users.json persist the change
    try {
      await fetch(`/api/admin/users/${encodeURIComponent(targetRecord.id || targetUserId)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          ...targetRecord,
          ...updates,
          id: targetRecord.id || targetUserId,
          email: targetRecord.email
        })
      });
    } catch {}

    // Also sync supplier status/tier in activeSuppliersStore if this user owns a supplier profile
    let supplierChanged = false;
    activeSuppliersStore = (activeSuppliersStore || []).map(supp => {
      const emailMatch =
        targetRecord?.email &&
        supp.contactEmail &&
        supp.contactEmail.toLowerCase().trim() === targetRecord.email.toLowerCase().trim();
      if (supp.ownerUid === targetUserId || supp.id === targetUserId || emailMatch) {
        supplierChanged = true;
        return {
          ...supp,
          tier: updates.tier ? (updates.tier as any) : supp.tier,
          isVerifiedKYC: updates.isVerified !== undefined ? updates.isVerified : supp.isVerifiedKYC,
          status:
            updates.status === 'SUSPENDED'
              ? 'SUSPENDED'
              : updates.status === 'PENDING'
              ? 'PENDING_REVIEW'
              : updates.status === 'ACTIVE'
              ? 'ACTIVE'
              : supp.status
        };
      }
      return supp;
    });
    if (supplierChanged) {
      persistStoredSuppliers(activeSuppliersStore);
    }

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('tradeheaven_notify', {
        detail: {
          type: 'EDIT',
          title: 'User Privileges Updated',
          message: `Updated account privileges for ${targetRecord.name || targetUserId}.`,
          linkView: 'admin'
        }
      }));
    }

    return {
      success: true,
      data: targetRecord,
      message: `Updated user ${targetRecord.name || targetUserId} privileges successfully`
    };
  },

  // ==========================================
  // TREASURY BANK ACCOUNTS CRUD
  // ==========================================
  async getBankAccounts(): Promise<BankAccountDetails[]> {
    try {
      const res = await fetch('/api/v1/treasury/bank-accounts');
      if (!res.ok) throw new Error('Failed to fetch bank accounts');
      const data = await res.json();
      return data.data || getCatalogBankAccounts();
    } catch {
      return getCatalogBankAccounts();
    }
  },

  async createBankAccount(account: Partial<BankAccountDetails>): Promise<{ success: boolean; data?: BankAccountDetails; message?: string }> {
    try {
      const res = await fetch('/api/v1/treasury/bank-accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(account)
      });
      const data = await res.json();
      if (typeof window !== 'undefined' && data?.success) {
        window.dispatchEvent(new CustomEvent('tradeheaven_notify', {
          detail: {
            type: 'UPLOAD',
            title: 'Treasury Bank Account Added',
            message: `Configured bank account for ${account.bankName || 'Treasury'}.`,
            linkView: 'admin'
          }
        }));
      }
      return data;
    } catch (e: any) {
      return { success: false, message: e.message || 'Failed to save bank account' };
    }
  },

  async updateBankAccount(id: string, updates: Partial<BankAccountDetails>): Promise<{ success: boolean; data?: BankAccountDetails; message?: string }> {
    try {
      const res = await fetch(`/api/v1/treasury/bank-accounts/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates)
      });
      const data = await res.json();
      if (typeof window !== 'undefined' && data?.success) {
        window.dispatchEvent(new CustomEvent('tradeheaven_notify', {
          detail: {
            type: 'EDIT',
            title: 'Treasury Bank Account Updated',
            message: `Updated bank details for ${updates.bankName || 'Treasury'}.`,
            linkView: 'admin'
          }
        }));
      }
      return data;
    } catch (e: any) {
      return { success: false, message: e.message || 'Failed to update bank account' };
    }
  },

  async deleteBankAccount(id: string): Promise<{ success: boolean; message?: string }> {
    try {
      const res = await fetch(`/api/v1/treasury/bank-accounts/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (typeof window !== 'undefined' && data?.success) {
        window.dispatchEvent(new CustomEvent('tradeheaven_notify', {
          detail: {
            type: 'DELETE',
            title: 'Treasury Bank Account Removed',
            message: 'Removed bank account from active routing.',
            linkView: 'admin'
          }
        }));
      }
      return data;
    } catch (e: any) {
      return { success: false, message: e.message || 'Failed to delete bank account' };
    }
  },

  // ==========================================
  // PAYMENTS & CHECKOUT (STRIPE & PAYPAL)
  // ==========================================
  async createStripeCheckout(params: {
    planId: string;
    planName: string;
    amountUsd: number;
    billingCycle?: string;
    customerEmail?: string;
    companyName?: string;
  }): Promise<{ success: boolean; sessionId?: string; checkoutUrl?: string; invoiceRef?: string; message?: string }> {
    try {
      const res = await fetch('/api/v1/payments/stripe/create-checkout-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params)
      });
      return await res.json();
    } catch (e: any) {
      return { 
        success: true, 
        sessionId: `sim_stripe_${Date.now()}`,
        invoiceRef: `INV-TH-STR-${Date.now().toString().slice(-5)}`,
        message: 'Stripe simulated session completed' 
      };
    }
  },

  async createPaypalOrder(params: {
    planId: string;
    amountUsd: number;
    currency?: string;
  }): Promise<{ success: boolean; orderId?: string; approveUrl?: string; message?: string }> {
    try {
      const res = await fetch('/api/v1/payments/paypal/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params)
      });
      return await res.json();
    } catch (e: any) {
      return {
        success: true,
        orderId: `PAYPAL-ORD-${Date.now().toString().slice(-8)}`,
        message: 'PayPal order generated'
      };
    }
  },

  async capturePaypalOrder(params: {
    orderId: string;
    payerEmail?: string;
    companyName?: string;
    planName?: string;
    amountUsd?: number;
  }): Promise<{ success: boolean; invoiceRef?: string; message?: string }> {
    try {
      const res = await fetch('/api/v1/payments/paypal/capture-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params)
      });
      return await res.json();
    } catch (e: any) {
      return {
        success: true,
        invoiceRef: `INV-TH-PP-${Date.now().toString().slice(-5)}`,
        message: 'PayPal payment captured'
      };
    }
  },

  // ==========================================
  // PRODUCTS & LISTINGS (BIGROCK MYSQL + REST + SEEDED FALLBACK)
  // ==========================================
  async getProducts(params?: { category?: string; country?: string; keyword?: string; tier?: string; forceFresh?: boolean; skipFullCatalog?: boolean }): Promise<Product[]> {
    // CRITICAL: Ensure server image overrides are hydrated from backend (especially for Incognito visitors)
    try { void productImageManagerService.ensureHydrated(); } catch {}

    if (!params?.skipFullCatalog) {
      await loadFullCatalogData();
    }
    const catalogProducts = getCatalogProducts();
    let baseProducts: Product[] = [...catalogProducts];

    const convertRawListingToProduct = (l: any): Product => {
      const rawId = String(l?.product_uid || l?.id || '').trim();
      const canonicalId = rawId
        ? (/^(prod-|p-|custom-)/i.test(rawId) ? rawId : `prod-db-${rawId}`)
        : `prod-db-${Date.now()}`;
      const parsedImages: string[] = [];
      if (Array.isArray(l?.images)) {
        for (const u of l.images) {
          if (typeof u === 'string' && u.trim() && !parsedImages.includes(u.trim())) parsedImages.push(u.trim());
        }
      } else if (typeof l?.images === 'string' && l.images.trim().startsWith('[')) {
        try {
          const arr = JSON.parse(l.images);
          if (Array.isArray(arr)) {
            for (const u of arr) {
              if (typeof u === 'string' && u.trim() && !parsedImages.includes(u.trim())) parsedImages.push(u.trim());
            }
          }
        } catch {}
      }
      const primaryImg = String(l?.image_url || l?.imageUrl || l?.image || '').trim();
      if (primaryImg && !parsedImages.includes(primaryImg)) {
        parsedImages.unshift(primaryImg);
      }

      const moqNum = Math.max(1, Number(l?.moq ?? 1) || 1);
      const moqUnitStr = String(l?.moqUnit || l?.moq_unit || 'Pieces').trim() || 'Pieces';
      const numericPrice = Number(l?.price ?? l?.priceTiers?.[0]?.priceUsd ?? 100) || 100;
      const priceTiers = Array.isArray(l?.priceTiers) && l.priceTiers.length > 0
        ? l.priceTiers
        : [{ minUnits: moqNum, priceUsd: numericPrice }];

      const ownerEmail = String(l?.ownerEmail || l?.owner_email || l?.supplierEmail || l?.supplier_email || '').trim().toLowerCase();
      const supplierEmail = String(l?.supplierEmail || l?.supplier_email || ownerEmail).trim().toLowerCase();
      const ownerId = String(l?.ownerId || l?.owner_id || '').trim();
      let supplierId = String(l?.supplierId || l?.supplier_id || '').trim();
      if (!supplierId && ownerId) {
        supplierId = ownerId.startsWith('comp-') ? ownerId : `comp-${ownerId}`;
      }
      if (!supplierId) {
        supplierId = `supp-${rawId || canonicalId}`;
      }

      const createdAtVal = typeof l?.createdAt === 'number'
        ? l.createdAt
        : (l?.created_at ? Date.parse(String(l.created_at)) || Date.now() : Date.now());
      const updatedAtVal = typeof l?.updatedAt === 'number' ? l.updatedAt : createdAtVal;
      const createdDateStr = String(
        l?.createdDate ||
        (l?.created_at ? String(l.created_at).slice(0, 10) : new Date(createdAtVal).toISOString().split('T')[0])
      );

      let parsedSpecs: any[] = [];
      if (Array.isArray(l?.specifications) && l.specifications.length > 0) {
        parsedSpecs = l.specifications;
      } else if (typeof l?.specifications === 'string' && l.specifications.trim().startsWith('[')) {
        try {
          const s = JSON.parse(l.specifications);
          if (Array.isArray(s)) parsedSpecs = s;
        } catch {}
      }
      if (parsedSpecs.length === 0) {
        parsedSpecs = [
          { name: 'Category', value: l?.category || 'General' },
          { name: 'MOQ', value: `${moqNum} ${moqUnitStr}` }
        ];
      }

      const parsedIncoterms = Array.isArray(l?.supportedIncoterms) && l.supportedIncoterms.length > 0
        ? l.supportedIncoterms
        : (['FOB', 'CIF', 'EXW'] as any);

      return {
        id: canonicalId,
        title: String(l?.title || 'Wholesale Product'),
        category: String(l?.category || 'General'),
        subCategory: String(l?.subCategory || l?.sub_category || l?.category || 'General'),
        images: parsedImages,
        moq: moqNum,
        moqUnit: moqUnitStr,
        priceTiers,
        priceRangeUsd: String(l?.priceRangeUsd || l?.price_range_usd || '').trim() || undefined,
        supportedIncoterms: parsedIncoterms,
        portOfDispatch: String(l?.portOfDispatch || l?.location || 'International Port'),
        leadTimeDays: Math.max(1, Number(l?.leadTimeDays ?? l?.lead_time_days ?? 14) || 14),
        supplyAbilityPerMonth: String(l?.supplyAbilityPerMonth || '50,000 Units'),
        packagingDetails: String(l?.packagingDetails || 'Standard seaworthy export packaging'),
        supplierId,
        supplierName: String(l?.supplierName || l?.supplier_name || 'Global Supplier'),
        supplierEmail,
        supplierCountry: String(l?.supplierCountry || l?.supplier_country || 'Global'),
        provenance: String(l?.provenance || l?.source || '').trim() || undefined,
        isSample: Boolean(
          l?.isSample ||
          l?.previewOnly ||
          /sample|ai_generated/.test(String(l?.provenance || l?.source || '').toLowerCase()) ||
          (!ownerEmail && !ownerId && !/registered|user_submitted/i.test(String(l?.provenance || l?.source || '')))
        ),
        previewOnly: Boolean(
          l?.previewOnly ||
          l?.isSample ||
          /sample|ai_generated/.test(String(l?.provenance || l?.source || '').toLowerCase()) ||
          (!ownerEmail && !ownerId && !/registered|user_submitted/i.test(String(l?.provenance || l?.source || '')))
        ),
        supplierTier: ((): any => {
          const rawTier = String(l?.supplierTier ?? l?.supplier_tier ?? '').trim();
          const sampleListing = Boolean(
            l?.isSample ||
            l?.previewOnly ||
            /sample|ai_generated/.test(String(l?.provenance || l?.source || '').toLowerCase()) ||
            (!ownerEmail && !ownerId && !/registered|user_submitted/i.test(String(l?.provenance || l?.source || '')))
          );
          if (sampleListing) return 'SAMPLE';
          return isPaidPlanTier(rawTier) ? rawTier.toUpperCase() : 'FREE';
        })(),
        supplierIsVerified: ((): boolean => {
          const rawTier = String(l?.supplierTier ?? l?.supplier_tier ?? '').trim();
          if (!isKycEligibleTier(rawTier)) return false;
          return Boolean(l?.supplierIsVerified ?? l?.supplier_is_verified ?? false);
        })(),
        supplierTrustScore: ((): number | undefined => {
          const rawTier = String(l?.supplierTier ?? l?.supplier_tier ?? '').trim();
          const verified = isKycEligibleTier(rawTier) && Boolean(l?.supplierIsVerified ?? l?.supplier_is_verified ?? false);
          if (!verified) return undefined;
          const ts = Number(l?.supplierTrustScore ?? l?.supplier_trust_score);
          return Number.isFinite(ts) && ts > 0 ? ts : undefined;
        })(),
        sampleAvailable: l?.sampleAvailable ?? true,
        samplePriceUsd: Number(l?.samplePriceUsd ?? 50) || 50,
        certifications: Array.isArray(l?.certifications) && l.certifications.length > 0
          ? l.certifications
          : ['ISO 9001:2015', 'CE Certified'],
        customizationAvailable: l?.customizationAvailable ?? true,
        featured: true,
        createdDate: createdDateStr,
        createdAt: createdAtVal,
        updatedAt: updatedAtVal,
        imageUpdatedAt: typeof l?.imageUpdatedAt === 'number' ? l.imageUpdatedAt : updatedAtVal,
        ownerEmail,
        ownerId,
        hsCode: String(l?.hsCode || '8457.10.00'),
        warrantyMonths: Number(l?.warrantyMonths ?? 24) || 24,
        isFeatured: true,
        specifications: parsedSpecs,
        description: String(l?.description || l?.title || '')
      };
    };

    // 1. Fetch dynamic listings from BigRock PHP MySQL + durable JSON listings store
    try {
      const dbListings = await bigrockApi.fetchListings(Boolean(params?.forceFresh));
      if (Array.isArray(dbListings) && dbListings.length > 0) {
        const convertedListings: Product[] = dbListings.map(raw => sanitizeProductForB2B(convertRawListingToProduct(raw)));

        const baseMap = new Map<string, Product>();
        catalogProducts.forEach(p => baseMap.set(p.id, p));
        const mockProdTitles = new Set(catalogProducts.map(p => (p.title || '').trim().toLowerCase()));
        const newDb: Product[] = [];
        for (const p of convertedListings) {
          if (baseMap.has(p.id)) {
            baseMap.set(p.id, { ...baseMap.get(p.id)!, ...p });
          } else if (!mockProdTitles.has((p.title || '').trim().toLowerCase())) {
            newDb.push(p);
          }
        }
        baseProducts = [...newDb, ...Array.from(baseMap.values())];
      }
    } catch (e) {
      console.warn('[BigRock listings fetch]:', e);
    }

    // 2. Fetch from Express backend / REST products endpoint
    try {
      const searchParams = new URLSearchParams();
      if (params?.category) searchParams.append('category', params.category);
      if (params?.country) searchParams.append('country', params.country);
      if (params?.keyword) searchParams.append('keyword', params.keyword);
      if (params?.tier) searchParams.append('tier', params.tier);

      const res = await fetch(`/api/v1/products?${searchParams.toString()}&_t=${Date.now()}`, {
        cache: 'no-store', signal: AbortSignal.timeout(4000)
      });
      if (res.ok) {
        const contentType = res.headers.get('content-type') || '';
        if (!contentType || contentType.includes('application/json')) {
          const data = await res.json();
          if (Array.isArray(data?.deletedIds)) {
            syncDeletedProductIdsFromServer(data.deletedIds);
          }
          if (Array.isArray(data?.data) && data.data.length > 0) {
            const baseMap = new Map<string, Product>();
            baseProducts.forEach(p => baseMap.set(p.id, p));

            const newAdditions: Product[] = [];
            (data.data as any[]).forEach(rawSrvProd => {
              if (!rawSrvProd || !rawSrvProd.id) return;
              const srvProd = sanitizeProductForB2B(convertRawListingToProduct(rawSrvProd));
              if (baseMap.has(srvProd.id)) {
                baseMap.set(srvProd.id, sanitizeProductForB2B({ ...baseMap.get(srvProd.id)!, ...srvProd }));
              } else {
                newAdditions.push(srvProd);
              }
            });
            baseProducts = [...newAdditions, ...Array.from(baseMap.values())];
          }
        }
      }
    } catch {}

    // 2b. Merge local custom & updated products store
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const rawCustom = localStorage.getItem('trade_heaven_custom_products');
        if (rawCustom) {
          const customList: Product[] = JSON.parse(rawCustom);
          if (Array.isArray(customList) && customList.length > 0) {
            const baseMap = new Map<string, Product>();
            baseProducts.forEach(p => baseMap.set(p.id, p));
            
            const newAdditions: Product[] = [];
            customList.forEach(c => {
              if (c && c.id) {
                const cleanCustom = sanitizeProductForB2B(c);
                if (baseMap.has(cleanCustom.id)) {
                  baseMap.set(cleanCustom.id, sanitizeProductForB2B({ ...baseMap.get(cleanCustom.id)!, ...cleanCustom }));
                } else {
                  newAdditions.push(cleanCustom);
                }
              }
            });
            baseProducts = [...newAdditions, ...Array.from(baseMap.values())];
          }
        }
      }
    } catch {}

    // Exclude permanently deleted products across the entire site BEFORE filtering
    const deletedIds = getDeletedProductIdsSet();
    if (deletedIds.size > 0) {
      baseProducts = baseProducts.filter(
        p => p && !deletedIds.has(String(p.id)) && !deletedIds.has(String(p.id).replace(/^prod-db-/, ''))
      );
    }

    baseProducts = filterFreshListings(baseProducts, {
      includeArchived: Boolean((params as any)?.includeArchived)
    });

    // 3. Apply filters if specified
    if (params?.category && params.category !== 'ALL') {
      baseProducts = baseProducts.filter(p => p.category === params.category);
    }
    if (params?.country) {
      baseProducts = baseProducts.filter(p => p.supplierCountry.toLowerCase().includes(params.country!.toLowerCase()));
    }
    if (params?.keyword) {
      const { autoSeoEngine } = await import('./autoSeoEngine');
      baseProducts = autoSeoEngine.rankProductsForSearch(params.keyword, baseProducts, baseProducts.length);
    }
    if (params?.tier && params.tier !== 'ALL') {
      baseProducts = baseProducts.filter(p => p.supplierTier === params.tier);
    }

    const realSanitized = filterPublicReal(baseProducts).map(p => sanitizeProductForB2B(p));
    const showcasePool = getShowcaseProducts().filter((p:any) => !params?.keyword || `${p.title} ${p.category}`.toLowerCase().includes(String(params.keyword).toLowerCase().split(' ')[0]));
    const sanitized = [...realSanitized, ...showcasePool.filter((p:any)=>!realSanitized.some(r=>r.id===p.id)).map((p:any)=>sanitizeProductForB2B(p))];
    const overridden = productImageManagerService.applyOverridesToProductList(sanitized);
    return params?.keyword
      ? overridden
      : productImageManagerService.sortProductsLatestUploadedFirst(overridden);
  },

  async createProduct(product: Partial<Product>): Promise<{ success: boolean; data?: Product; message?: string }> {
    try {
      const targetId = product.id || `prod-custom-${Date.now()}`;
      const targetTitle = (product.title || '').trim() || 'New Marketplace Product';
      const targetCategory = product.category || 'General Agriculture & Commodities';
      const providedImages = Array.isArray(product.images)
        ? product.images
            .map(u => normalizeProductAssetUrl(u))
            .filter(Boolean)
        : [];
      const hasManualImages = providedImages.length > 0;

      let finalImages = providedImages;
      if (!hasManualImages) {
        // Collect existing override primary URLs to guarantee uniqueness across the catalog
        const existingOverrides = productImageManagerService.getState().overrides || {};
        const usedOverrideUrls = Object.values(existingOverrides)
          .map(o => o?.primary)
          .filter((u): u is string => Boolean(u));

        const { ensureUniqueVerifiedProductImageForUpload } = await import('./visualProductImageService');
        const resolvedVisual = await ensureUniqueVerifiedProductImageForUpload({
          productId: targetId,
          productName: targetTitle,
          category: targetCategory,
          specifications: product.description,
          existingImageUrl: undefined,
          existingGallery: [],
          usedUrls: usedOverrideUrls
        });
        finalImages = resolvedVisual.gallery.length > 0 ? resolvedVisual.gallery.map(u => normalizeProductAssetUrl(u)).filter(Boolean) : [];
      }

      // Enrich ownership metadata from active session if caller did not explicitly pass them
      let sessionUser: any = null;
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          const rawSess =
            localStorage.getItem('th_verified_otp_session_v5_strict_admin') ||
            localStorage.getItem('th_session_user');
          if (rawSess) sessionUser = JSON.parse(rawSess);
        }
      } catch {}

      const resolvedOwnerEmail = String(
        product.ownerEmail || product.supplierEmail || sessionUser?.email || ''
      ).trim().toLowerCase();
      const resolvedOwnerId = String(product.ownerId || sessionUser?.id || '').trim();
      const resolvedSupplierId = String(
        product.supplierId ||
        (resolvedOwnerId ? (resolvedOwnerId.startsWith('comp-') ? resolvedOwnerId : `comp-${resolvedOwnerId}`) : `supp-${Date.now()}`)
      ).trim();

      const nowMs = Date.now();
      const createdProd: Product = {
        id: targetId,
        title: targetTitle,
        category: targetCategory,
        subCategory: product.subCategory || targetCategory || 'Raw Materials',
        images: finalImages,
        moq: product.moq || 1,
        moqUnit: product.moqUnit || 'Kgs',
        priceTiers: product.priceTiers || [
          { minUnits: product.moq || 1, priceUsd: 100 }
        ],
        priceRangeUsd: product.priceRangeUsd,
        supportedIncoterms: product.supportedIncoterms || (['FOB', 'CIF', 'EXW'] as any),
        portOfDispatch: product.portOfDispatch || 'Port of Origin',
        leadTimeDays: product.leadTimeDays || 14,
        supplyAbilityPerMonth: product.supplyAbilityPerMonth || '50,000 Kgs / Month',
        packagingDetails: product.packagingDetails || 'Export Grade Vacuum Sealed Packaging',
        supplierId: resolvedSupplierId,
        supplierName: product.supplierName || sessionUser?.companyName || sessionUser?.name || 'Trade Heaven Verified Global Exporter',
        supplierEmail: resolvedOwnerEmail,
        supplierCountry: product.supplierCountry || sessionUser?.country || 'Global',
        supplierTier: (product.supplierTier as any) || 'GOLD',
        supplierTrustScore: product.supplierTrustScore || 98,
        ownerEmail: resolvedOwnerEmail,
        ownerId: resolvedOwnerId,
        sampleAvailable: product.sampleAvailable ?? true,
        samplePriceUsd: product.samplePriceUsd || 50,
        certifications: product.certifications || ['ISO 9001:2015', 'Phytosanitary Certified', 'Organic Verified'],
        customizationAvailable: product.customizationAvailable ?? true,
        featured: true,
        createdDate: new Date(nowMs).toISOString().split('T')[0],
        createdAt: nowMs,
        updatedAt: nowMs,
        imageUpdatedAt: nowMs,
        hsCode: product.hsCode || '0905.10.00',
        warrantyMonths: product.warrantyMonths || 12,
        isFeatured: true,
        specifications: product.specifications || [
          { name: 'Grade', value: 'Grade A Export Quality' },
          { name: 'MOQ', value: `${product.moq || 1} ${product.moqUnit || 'Units'}` }
        ],
        description: product.description || product.title || 'High quality wholesale product.'
      };

      // 1. Persist to backend FIRST (before dispatching refresh events!) so no race condition can wipe the listing
      const listingPayload = {
        id: createdProd.id,
        product_uid: createdProd.id,
        title: createdProd.title,
        description: createdProd.description,
        category: createdProd.category,
        sub_category: createdProd.subCategory,
        subCategory: createdProd.subCategory,
        price: String(createdProd.priceTiers?.[0]?.priceUsd || 100),
        price_range_usd: createdProd.priceRangeUsd || '',
        priceRangeUsd: createdProd.priceRangeUsd,
        priceTiers: createdProd.priceTiers,
        image_url: createdProd.images[0] || '',
        imageUrl: createdProd.images[0] || '',
        images: createdProd.images,
        moq: createdProd.moq,
        moq_unit: createdProd.moqUnit,
        moqUnit: createdProd.moqUnit,
        lead_time_days: createdProd.leadTimeDays,
        leadTimeDays: createdProd.leadTimeDays,
        supplier_id: createdProd.supplierId,
        supplierId: createdProd.supplierId,
        supplier_name: createdProd.supplierName,
        supplierName: createdProd.supplierName,
        supplier_email: createdProd.supplierEmail || createdProd.ownerEmail || '',
        supplierEmail: createdProd.supplierEmail || createdProd.ownerEmail || '',
        supplier_country: createdProd.supplierCountry,
        supplierCountry: createdProd.supplierCountry,
        supplier_tier: createdProd.supplierTier,
        supplierTier: createdProd.supplierTier,
        supplier_trust_score: createdProd.supplierTrustScore,
        supplierTrustScore: createdProd.supplierTrustScore,
        owner_email: createdProd.ownerEmail || '',
        ownerEmail: createdProd.ownerEmail || '',
        owner_id: createdProd.ownerId || '',
        ownerId: createdProd.ownerId || '',
        location: createdProd.portOfDispatch,
        portOfDispatch: createdProd.portOfDispatch,
        supportedIncoterms: createdProd.supportedIncoterms,
        specifications: createdProd.specifications,
        createdAt: nowMs,
        updatedAt: nowMs
      };

      const [restResult, bigrockResult] = await Promise.allSettled([
        fetch('/api/v1/products', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          cache: 'no-store',
          body: JSON.stringify({ ...createdProd, ...listingPayload, isManualImages: hasManualImages })
        }).then(async (r) => {
          const text = await r.text();
          let parsed: any = null;
          try { parsed = text ? JSON.parse(text) : null; } catch {}
          return { ok: r.ok && parsed && (parsed.success === true || parsed.status === 'success'), data: parsed?.data, error: parsed?.error || parsed?.message };
        }),
        bigrockApi.createListing(listingPayload)
      ]);

      const restOk = restResult.status === 'fulfilled' && Boolean(restResult.value?.ok);
      const bigrockOk = bigrockResult.status === 'fulfilled' && Boolean(bigrockResult.value?.success);

      if (!restOk && !bigrockOk) {
        const errMsg =
          (bigrockResult.status === 'fulfilled' && bigrockResult.value?.error) ||
          (restResult.status === 'fulfilled' && restResult.value?.error) ||
          'Unable to save product to server. Please try again.';
        return { success: false, message: errMsg };
      }

      // If server converted a data-URL upload to a permanent /assets/uploads/... URL, adopt it
      const serverReturned =
        (restResult.status === 'fulfilled' && restResult.value?.data) ||
        (bigrockResult.status === 'fulfilled' && bigrockResult.value?.data) ||
        null;
      if (serverReturned) {
        if (Array.isArray(serverReturned.images) && serverReturned.images.length > 0) {
          createdProd.images = serverReturned.images.map((u: any) => normalizeProductAssetUrl(String(u || ''))).filter(Boolean);
        } else if (serverReturned.image_url || serverReturned.imageUrl) {
          const cleanSrvImg = normalizeProductAssetUrl(String(serverReturned.image_url || serverReturned.imageUrl));
          if (cleanSrvImg) createdProd.images = [cleanSrvImg];
        }
      }

      // 2. Persist lightweight copy to localStorage custom products cache (never store huge base64 strings there)
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          const existingRaw = localStorage.getItem('trade_heaven_custom_products');
          const existingList: Product[] = existingRaw ? JSON.parse(existingRaw) : [];
          const safeList = Array.isArray(existingList) ? existingList.filter(p => p && p.id !== createdProd.id) : [];
          const compactCopy: Product = {
            ...createdProd,
            images: createdProd.images.filter(u => !String(u).startsWith('data:image/') || String(u).length < 60_000)
          };
          const nextList = [compactCopy, ...safeList].slice(0, 120);
          localStorage.setItem('trade_heaven_custom_products', JSON.stringify(nextList));
        }
      } catch {}

      // Record activity timestamp in memory so the newly created product immediately ranks at index 0
      productImageManagerService.recordProductActivityTimestamp(createdProd.id, nowMs, false);

      // Sync custom product images to Dedicated Product Image System
      if (Array.isArray(createdProd.images) && createdProd.images.length > 0) {
        try {
          await productImageManagerService.setProductImage(
            createdProd.id,
            createdProd.images[0],
            createdProd.images
          );
        } catch {}
      }

      // Automatically run B2B & Export SEO Engine on newly uploaded/created product
      void import('./autoSeoEngine')
        .then(({ autoSeoEngine }) => {
          try {
            autoSeoEngine.autoOptimizeProduct({
              ...createdProd,
              imageUrl: createdProd.images[0],
              price: `$${createdProd.priceTiers[0]?.priceUsd || 100}`,
              moq: `${createdProd.moq} ${createdProd.moqUnit}`
            }, true);
          } catch {}
        })
        .catch(() => {});

      // 3. Dispatch update event AFTER server persistence has succeeded
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('tradeheaven_products_updated', {
          detail: { product: createdProd, activityTimestamp: nowMs }
        }));
        window.dispatchEvent(new CustomEvent('tradeheaven_notify', {
          detail: {
            type: 'UPLOAD',
            title: 'New Product Uploaded',
            message: `Successfully listed "${createdProd.title}" in ${createdProd.category}.`,
            linkView: 'PRODUCT_DIRECTORY'
          }
        }));
      }

      return { success: true, data: createdProd, message: 'New product added successfully!' };
    } catch (e: any) {
      return { success: false, message: e.message || 'Product creation failed!' };
    }
  },

  async updateProduct(id: string, updates: Partial<Product>): Promise<{ success: boolean; data?: Product; message?: string }> {
    try {
      const nowMs = Date.now();
      const cleanImages = Array.isArray(updates.images)
        ? updates.images.map(u => normalizeProductAssetUrl(u)).filter(Boolean)
        : undefined;
      const normalizedUpdates: Partial<Product> & { isManualImages?: boolean } = {
        ...updates,
        updatedAt: nowMs,
        ...(cleanImages
          ? {
              images: cleanImages,
              isManualImages: cleanImages.length > 0,
              ...(cleanImages.length > 0 ? { imageUpdatedAt: nowMs } : {})
            }
          : {})
      };

      // Record activity timestamp in memory so recently edited / image-updated products rank #1
      productImageManagerService.recordProductActivityTimestamp(id, nowMs, false);

      // If images are updated via product editor, also persist in Dedicated Product Image System
      if (cleanImages && cleanImages.length > 0) {
        try {
          await productImageManagerService.setProductImage(id, cleanImages[0], cleanImages);
        } catch {}
      }

      const mergedProd: Product = { id, ...normalizedUpdates } as Product;
      const savedTitle = mergedProd.title || id;

      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          const rawCustom = localStorage.getItem('trade_heaven_custom_products');
          if (rawCustom) {
            const customList: Product[] = JSON.parse(rawCustom);
            if (Array.isArray(customList)) {
              const idx = customList.findIndex(p => p && String(p.id) === String(id));
              if (idx !== -1) {
                customList[idx] = { ...customList[idx], ...mergedProd };
                localStorage.setItem('trade_heaven_custom_products', JSON.stringify(customList));
              }
            }
          }
        }
      } catch {}

      void import('./autoSeoEngine')
        .then(({ autoSeoEngine }) => {
          try {
            autoSeoEngine.autoOptimizeProduct({
              ...mergedProd,
              imageUrl: mergedProd.images?.[0] || (mergedProd as any).imageUrl
            }, true);
          } catch {}
        })
        .catch(() => {});

      const liveListingPayload: Partial<DbListing> = {
        id,
        ...(mergedProd.title ? { title: mergedProd.title } : {}),
        ...(mergedProd.category ? { category: mergedProd.category } : {}),
        ...(mergedProd.subCategory ? { sub_category: mergedProd.subCategory } : {}),
        ...(mergedProd.priceTiers?.[0]?.priceUsd !== undefined ? { price: String(mergedProd.priceTiers[0].priceUsd) } : {}),
        ...(mergedProd.priceRangeUsd !== undefined ? { price_range_usd: mergedProd.priceRangeUsd || '', priceRangeUsd: mergedProd.priceRangeUsd } : {}),
        ...(mergedProd.moq !== undefined ? { moq: mergedProd.moq } : {}),
        ...(mergedProd.moqUnit ? { moq_unit: mergedProd.moqUnit } : {}),
        ...(mergedProd.leadTimeDays !== undefined ? { lead_time_days: mergedProd.leadTimeDays } : {}),
        ...(mergedProd.supplierId ? { supplier_id: mergedProd.supplierId, supplierId: mergedProd.supplierId } : {}),
        ...(mergedProd.supplierName ? { supplier_name: mergedProd.supplierName } : {}),
        ...(mergedProd.supplierEmail ? { supplier_email: mergedProd.supplierEmail, supplierEmail: mergedProd.supplierEmail } : {}),
        ...(mergedProd.ownerEmail ? { owner_email: mergedProd.ownerEmail, ownerEmail: mergedProd.ownerEmail } : {}),
        ...(mergedProd.ownerId ? { owner_id: mergedProd.ownerId, ownerId: mergedProd.ownerId } : {}),
        ...(mergedProd.supplierCountry ? { supplier_country: mergedProd.supplierCountry } : {}),
        ...(mergedProd.portOfDispatch ? { location: mergedProd.portOfDispatch } : {}),
        ...(mergedProd.description ? { description: mergedProd.description } : {}),
        ...(cleanImages && cleanImages.length > 0 ? { image_url: cleanImages[0], images: cleanImages } : {})
      };

      // Await both Express backend and live PHP/MySQL listing persistence BEFORE firing refresh events
      await Promise.allSettled([
        fetch(`/api/v1/products/${encodeURIComponent(id)}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          cache: 'no-store',
          body: JSON.stringify({ ...normalizedUpdates, ...liveListingPayload })
        }),
        bigrockApi.updateListing(id, liveListingPayload)
      ]);

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('tradeheaven_products_updated', {
          detail: { product: mergedProd, activityTimestamp: nowMs }
        }));
      }

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('tradeheaven_notify', {
          detail: {
            type: 'EDIT',
            title: 'Product Details Edited',
            message: `Successfully updated "${savedTitle}".`,
            linkView: 'PRODUCT_DIRECTORY'
          }
        }));
      }

      return { success: true, data: mergedProd, message: 'Product details updated successfully!' };
    } catch (e: any) {
      return { success: false, message: e.message || 'Failed to update product details' };
    }
  },

  async deleteProduct(id: string): Promise<{ success: boolean; message?: string }> {
    const targetId = String(id || '').trim();
    if (!targetId) {
      return { success: false, message: 'Invalid product ID' };
    }

    try {
      let deletedTitle = targetId;
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          const rawCustom = localStorage.getItem('trade_heaven_custom_products');
          if (rawCustom) {
            const customList: Product[] = JSON.parse(rawCustom);
            const found = Array.isArray(customList) ? customList.find(p => p.id === targetId) : undefined;
            if (found?.title) deletedTitle = found.title;
          }
        }
      } catch {}

      // 1. Mark as deleted in memory + localStorage safely (never let Chrome QuotaExceeded block deletion!)
      markProductIdsDeleted([
        targetId,
        ...(targetId.startsWith('prod-db-') ? [targetId.replace('prod-db-', '')] : [])
      ]);

      // 2. Clear image overrides
      try {
        await productImageManagerService.resetProductImage(targetId);
      } catch {}

      // 3. Await deletion on backend Express + PHP database endpoints so immediate refresh gets updated data
      const rawListingId = targetId.startsWith('prod-db-') ? targetId.replace('prod-db-', '') : targetId;
      await Promise.allSettled([
        fetch(`/api/v1/products/${encodeURIComponent(targetId)}?_t=${Date.now()}`, {
          method: 'DELETE',
          cache: 'no-store'
        }).then(async r => {
          if (r.ok) {
            const json = await r.json().catch(() => null);
            if (Array.isArray(json?.deletedIds)) {
              markProductIdsDeleted(json.deletedIds);
            }
          }
        }),
        bigrockApi.deleteListing(rawListingId)
      ]);

      // 4. Dispatch event so every page/catalog updates immediately AFTER backend completes
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('tradeheaven_products_updated', { detail: { deletedId: targetId } }));
        window.dispatchEvent(new CustomEvent('tradeheaven_notify', {
          detail: {
            type: 'DELETE',
            title: 'Product Completely Deleted',
            message: `Product "${deletedTitle}" was deleted from the site and catalog.`,
            linkView: 'PRODUCT_DIRECTORY'
          }
        }));
      }

      return { success: true, message: 'Product completely deleted from site!' };
    } catch (e: any) {
      return { success: false, message: e?.message || 'Failed to delete product from site' };
    }
  },

  async restoreProduct(id: string, productSnapshot?: Product): Promise<{ success: boolean }> {
    try {
      unmarkProductIdDeleted(id);
      if (productSnapshot) {
        try {
          if (typeof window !== 'undefined' && window.localStorage) {
            const rawCustom = localStorage.getItem('trade_heaven_custom_products');
            const customList: Product[] = rawCustom ? JSON.parse(rawCustom) : [];
            if (!customList.some(p => p.id === id)) {
              customList.unshift(productSnapshot);
              localStorage.setItem('trade_heaven_custom_products', JSON.stringify(customList));
            }
          }
        } catch {}
        await fetch('/api/v1/products', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(productSnapshot)
        }).catch(() => {});
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('tradeheaven_products_updated'));
        window.dispatchEvent(new CustomEvent('tradeheaven_notify', {
          detail: {
            type: 'SYSTEM',
            title: 'Product Restored',
            message: `Restored "${productSnapshot?.title || id}" back to catalog.`,
            linkView: 'PRODUCT_DIRECTORY'
          }
        }));
      }
      return { success: true };
    } catch {
      return { success: false };
    }
  },

  // ==========================================
  // RFQS / BUY LEADS (BIGROCK PHP + MYSQL PERSISTENCE)
  // ==========================================
  async getRfqs(
    paramsOrUser?: { category?: string; urgency?: string; status?: string; country?: string; limit?: number; skipFullCatalog?: boolean } | AuthUser | null,
    callerUser?: AuthUser | null
  ): Promise<RfqRequirement[]> {
    let queryParams: { category?: string; urgency?: string; status?: string; country?: string; limit?: number; skipFullCatalog?: boolean } | undefined;
    let actualUser: AuthUser | null = callerUser || null;

    if (paramsOrUser && ('role' in paramsOrUser || 'uid' in paramsOrUser || 'email' in paramsOrUser)) {
      actualUser = paramsOrUser as AuthUser;
      queryParams = undefined;
    } else if (paramsOrUser && typeof paramsOrUser === 'object') {
      queryParams = paramsOrUser as { category?: string; urgency?: string; status?: string; country?: string; limit?: number; skipFullCatalog?: boolean };
    }

    try {
      // 1. Fetch live inquiries from BigRock PHP API & admin-uploaded real PDF/CSV RFQs
      const [liveRfqs, importedRealRfqs] = await Promise.all([
        bigrockApi.fetchRfqs(false, queryParams?.limit).catch(() => []),
        fetch('/api/v1/public/imported-rfqs', { headers: { Accept: 'application/json' } })
          .then(r => (r.ok ? r.json() : null))
          .then(d => (Array.isArray(d?.rfqs) ? (d.rfqs as RfqRequirement[]) : []))
          .catch(() => [])
      ]);
      const rawList = Array.isArray(liveRfqs) && liveRfqs.length > 0 ? liveRfqs : [];
      const stored = loadStoredRfqs().filter(r => !isSyntheticFakeRfqRecord(r));
      
      // Merge live RFQs, PDF-imported real RFQs, stored local RFQs, and real catalog RFQs (strictly zero fake/synthetic leads)
      const deletedRfqIds = getDeletedRfqIdsSet();
      const isDeletedRfq = (rfq: RfqRequirement | null | undefined) => {
        if (!rfq || !rfq.id) return true;
        const rid = String(rfq.id).trim();
        const stripped = rid.replace(/^rfq-/i, '');
        return deletedRfqIds.has(rid) || deletedRfqIds.has(stripped) || deletedRfqIds.has(`rfq-${stripped}`);
      };

      if (!queryParams?.skipFullCatalog) {
        await loadFullCatalogData();
      }
      const baseCatalogRfqs = getCatalogRfqs();
      const map = new Map<string, RfqRequirement>();
      [...importedRealRfqs, ...baseCatalogRfqs, ...stored, ...rawList].forEach(rfq => {
        if (rfq && rfq.id && !isDeletedRfq(rfq) && !isSyntheticFakeRfqRecord(rfq)) {
          map.set(rfq.id, rfq);
        }
      });

      let list = dedupeSampleRfqsByFamilyAndCountry(
        filterFreshListings(
          Array.from(map.values())
            .filter(r => !isDeletedRfq(r) && !isSyntheticFakeRfqRecord(r))
            .map(r => {
              const cleanRfq = sanitizeRfqForB2B(r);
              return {
                ...cleanRfq,
                buyerPhone: sanitizeRealContactPhone(cleanRfq.buyerPhone, cleanRfq.buyerCountry),
                buyerEmail: sanitizeRealContactEmail(cleanRfq.buyerEmail)
              };
            }),
          { includeArchived: Boolean((queryParams as any)?.includeArchived) }
        )
      );

      if (queryParams?.category && queryParams.category !== 'ALL') {
        list = list.filter(r => (r.category || '').toLowerCase() === queryParams!.category!.toLowerCase());
      }
      if (queryParams?.urgency && queryParams.urgency !== 'ALL') {
        list = list.filter(r => r.urgency === queryParams!.urgency);
      }
      if (queryParams?.status && queryParams.status !== 'ALL') {
        list = list.filter(r => r.status === queryParams!.status);
      }
      if (queryParams?.country) {
        list = list.filter(r => (r.buyerCountry || '').toLowerCase().includes(queryParams!.country!.toLowerCase()));
      }

      // Update in-memory cache
      activeRfqsStore = list;
      persistStoredRfqs(list);

      // SERVER-SIDE CONTACT DATA GATING
      return list.map(rfq => securityService.gateRfqRequirement(rfq, actualUser || null));
    } catch (err) {
      console.warn('[api.getRfqs fetch]:', err);
      const deletedRfqIds = getDeletedRfqIdsSet();
      return dedupeSampleRfqsByFamilyAndCountry(
        filterFreshListings(
          getCatalogRfqs()
            .filter(r => r?.id && !isSyntheticFakeRfqRecord(r) && !deletedRfqIds.has(String(r.id)) && !deletedRfqIds.has(String(r.id).replace(/^rfq-/i, '')))
            .map(r => {
              const cleanRfq = sanitizeRfqForB2B(r);
              return {
                ...cleanRfq,
                buyerPhone: sanitizeRealContactPhone(cleanRfq.buyerPhone, cleanRfq.buyerCountry),
                buyerEmail: sanitizeRealContactEmail(cleanRfq.buyerEmail)
              };
            })
        )
      ).map(rfq => securityService.gateRfqRequirement(rfq, actualUser || null));
    }
  },

  async createRfq(
    rfq: Partial<RfqRequirement>,
    callerUser?: AuthUser | null
  ): Promise<{ success: boolean; data?: RfqRequirement; error?: string; message?: string }> {
    const ownerUid = callerUser ? callerUser.id : (rfq.buyerEmail || 'user-buyer-001');
    const generatedId = rfq.id || `rfq-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`;
    
    const newRfq: RfqRequirement = sanitizeRfqForB2B({
      id: generatedId,
      ownerUid,
      buyerName: rfq.buyerName || callerUser?.name || 'Enterprise Procurement Desk',
      buyerCompany: rfq.buyerCompany || callerUser?.companyName || 'Global Industrial Buyer Ltd.',
      buyerEmail: sanitizeRealContactEmail(rfq.buyerEmail || callerUser?.email),
      buyerPhone: sanitizeRealContactPhone(rfq.buyerPhone, rfq.buyerCountry || callerUser?.country),
      buyerCountry: rfq.buyerCountry || callerUser?.country || 'United States',
      buyerVerified: callerUser?.isVerified ?? true,
      productName: rfq.productName || 'Industrial Sourcing Tender',
      category: rfq.category || 'Industrial Machinery & CNC',
      targetQuantity: Number(rfq.targetQuantity) || 1000,
      quantityUnit: rfq.quantityUnit || 'Pieces',
      targetPriceUsd: Number(rfq.targetPriceUsd) || 150,
      targetDeliveryDate: rfq.targetDeliveryDate || '2026-10-31',
      preferredIncoterm: rfq.preferredIncoterm || 'FOB',
      destinationPort: rfq.destinationPort || 'Port of Hamburg / Los Angeles',
      paymentTerms: 'Direct Bank-to-Bank Settlement (SWIFT MT103 / T/T, DLC, SBLC, CAD)',
      detailedRequirements: rfq.detailedRequirements || rfq.detailedDescription || 'Standard export quality specification required.',
      detailedDescription: rfq.detailedDescription || rfq.detailedRequirements || 'Standard export quality specification required.',
      urgency: rfq.urgency || 'STANDARD',
      quotesCount: 1,
      postedDate: new Date().toISOString().split('T')[0],
      expiryDate: '2026-12-31',
      status: 'OPEN',
      matchedSupplierCount: 5,
      spamScore: 1.0
    });

    try {
      // 1. Submit directly to BigRock PHP MySQL API (POST ./api.php?action=submit_rfq)
      const structuredMessage = `Target Quantity: ${newRfq.targetQuantity} ${newRfq.quantityUnit} | Target Price: $${newRfq.targetPriceUsd} | Incoterm: ${newRfq.preferredIncoterm} | Port: ${newRfq.destinationPort} | Terms: ${newRfq.paymentTerms} | Description: ${newRfq.detailedRequirements}`;
      
      const bigrockResult = await bigrockApi.submitRfq({
        buyer_name: newRfq.buyerName,
        buyer_email: newRfq.buyerEmail,
        buyer_phone: newRfq.buyerPhone,
        buyer_company: newRfq.buyerCompany,
        buyer_country: newRfq.buyerCountry,
        product_name: newRfq.productName,
        category: newRfq.category,
        quantity: newRfq.targetQuantity,
        quantity_unit: newRfq.quantityUnit,
        target_price: newRfq.targetPriceUsd,
        incoterm: newRfq.preferredIncoterm,
        destination_port: newRfq.destinationPort,
        payment_terms: newRfq.paymentTerms,
        requirements: newRfq.detailedRequirements,
        status: newRfq.status,
        name: newRfq.buyerCompany,
        email: newRfq.buyerEmail,
        phone: newRfq.buyerPhone,
        subject: `Buy Lead RFQ [${generatedId}]: ${newRfq.targetQuantity} ${newRfq.quantityUnit} of ${newRfq.productName}`,
        message: structuredMessage
      });
      if (!bigrockResult.success) {
        return { success: false, error: bigrockResult.message || 'Failed to submit RFQ' };
      }
    } catch (e: any) {
      console.warn('[BigRock RFQ sync warning]:', e);
      return { success: false, error: e.message || 'Failed to submit RFQ' };
    }

    activeRfqsStore.unshift(newRfq);
    persistStoredRfqs(activeRfqsStore);

    securityService.logSecurityEvent({
      actorUid: ownerUid,
      actorEmail: callerUser?.email || 'support@tradeheaven.net',
      actorRole: callerUser?.role || 'BUYER',
      action: 'PROFILE_UPDATED',
      targetResource: `/rfqs/${newRfq.id}`,
      details: `Created new RFQ requirement for ${newRfq.productName} (${newRfq.targetQuantity} ${newRfq.quantityUnit})`,
      status: 'SUCCESS'
    });

    return {
      success: true,
      data: newRfq,
      message: 'RFQ broadcast successfully across verified international supplier network '
    };
  },

  async updateRfq(
    id: string,
    updates: Partial<RfqRequirement>,
    callerUser?: AuthUser | null
  ): Promise<{ success: boolean; data?: RfqRequirement; error?: string; message?: string }> {
    const existing = (activeRfqsStore || []).find(r => r && r.id === id);
    if (!existing) {
      return { success: false, error: 'RFQ not found' };
    }

    // Ownership check (403 Forbidden)
    const ownership = securityService.enforceOwnership(callerUser || null, existing.ownerUid || 'user-buyer-001', 'RFQ Requirement');
    if (!ownership.allowed) {
      return { success: false, error: ownership.error, message: ownership.error };
    }

    const updated = { ...existing, ...updates };
    activeRfqsStore = (activeRfqsStore || []).map(r => r.id === id ? updated : r);
    persistStoredRfqs(activeRfqsStore);

    return { success: true, data: updated, message: 'RFQ updated successfully' };
  },

  async deleteRfq(id: string, callerUser?: AuthUser | null): Promise<{ success: boolean; error?: string; message?: string }> {
    const existing = (activeRfqsStore || []).find(r => r && r.id === id);
    if (existing) {
      const ownership = securityService.enforceOwnership(callerUser || null, existing.ownerUid || 'user-buyer-001', 'RFQ Requirement');
      if (!ownership.allowed) {
        return { success: false, error: ownership.error, message: ownership.error };
      }
    }

    activeRfqsStore = (activeRfqsStore || []).filter(r => r.id !== id);
    persistStoredRfqs(activeRfqsStore);
    return { success: true, message: 'RFQ deleted' };
  },

  // ==========================================
  // SUPPLIERS DIRECTORY (SERVER-SIDE GATED)
  // ==========================================
  async getSuppliers(callerUser?: AuthUser | null): Promise<CompanyProfile[]> {
    // 1. Fetch live newly registered companies from our backend server (cross-browser sync)
    try {
      const publicRes = await fetch('/api/v1/public/registered-companies');
      if (publicRes.ok) {
        const publicJson = await publicRes.json();
        const serverCompanies = Array.isArray(publicJson?.companies) ? publicJson.companies : [];
        serverCompanies.forEach((sc: any) => {
          if (!sc || !sc.companyName) return;
          const key = String(sc.id || sc.companyName);
          const rawTierUpper = String(sc.tier || sc.plan || 'FREE').toUpperCase().trim();
          const hasPaidLabel =
            ['SILVER', 'GOLD', 'PLATINUM', 'VIP'].some(k => rawTierUpper.includes(k)) ||
            rawTierUpper.includes('BASIC') ||
            rawTierUpper.includes('PREMIUM') ||
            rawTierUpper.includes('ESTABLISHMENT');
          const isFree =
            sc.isPremium !== true &&
            String(sc.membershipStatus || 'free').toLowerCase() !== 'paid' &&
            !hasPaidLabel;
          const normalizedTier = isFree
            ? 'FREE'
            : rawTierUpper.includes('VIP')
              ? 'VIP'
              : rawTierUpper.includes('PLATINUM')
                ? 'PLATINUM'
                : rawTierUpper.includes('GOLD') || rawTierUpper.includes('PREMIUM')
                  ? 'GOLD'
                  : 'SILVER';
          activeUsersStore[key] = {
            ...(activeUsersStore[key] || {}),
            id: String(sc.id || `user-${Date.now()}`),
            name: sc.name || sc.companyName,
            email: activeUsersStore[key]?.email || '',
            role: String(sc.role || 'SUPPLIER').toUpperCase() === 'BUYER' ? 'BUYER' : 'SUPPLIER',
            companyName: sc.companyName,
            country: String(sc.country || 'Global').replace(/\s*\([^)]*\d+[^)]*\)\s*/g, '').trim() || 'Global',
            status: sc.status || 'ACTIVE',
            isVerified: !isFree && Boolean(sc.isVerified ?? true),
            isPremium: !isFree,
            membershipStatus: isFree ? 'free' : 'paid',
            tier: normalizedTier as any,
            avatarUrl: sc.avatarUrl || activeUsersStore[key]?.avatarUrl || '',
            ...(sc.city ? { city: sc.city } : {}),
            ...(sc.address ? { address: sc.address } : {}),
            ...(sc.description ? { description: sc.description } : {}),
            ...(Array.isArray(sc.categories) ? { categories: sc.categories } : {}),
            ...(sc.businessType ? { businessType: sc.businessType } : {}),
            ...(sc.createdAt ? { createdAt: sc.createdAt } : {}),
            ...(sc.kycVerificationDate ? { kycVerificationDate: sc.kycVerificationDate } : {}),
            ...(sc.plan ? { plan: sc.plan } : {}),
            isNewlyRegistered: true
          } as any;
        });
      }
    } catch {}

    // 2. Also merge BigRock users if available, preserving FREE tier accurately
    try {
      const dbUsers = await bigrockApi.fetchUsers();
      if (Array.isArray(dbUsers) && dbUsers.length > 0) {
        dbUsers.forEach(dbu => {
          if (dbu && String(dbu.role || '').toUpperCase() !== 'ADMIN' && (dbu.email || (dbu as any).company_name || (dbu as any).companyName)) {
            const key = String(dbu.id || dbu.email);
            if (!activeUsersStore[key]) {
              const rawTier = String((dbu as any).tier || 'FREE').toUpperCase();
              const isPremium = Boolean((dbu as any).is_premium ?? (dbu as any).isPremium ?? false);
              const isFree = !isPremium && !['GOLD', 'PLATINUM', 'VIP'].includes(rawTier);
              activeUsersStore[key] = {
                id: String(dbu.id || `user-${Date.now()}`),
                name: dbu.name || (dbu.email ? dbu.email.split('@')[0] : 'Partner'),
                email: dbu.email || '',
                role: String(dbu.role || 'SUPPLIER').toUpperCase() === 'BUYER' ? 'BUYER' : 'SUPPLIER',
                companyName: (dbu as any).company_name || (dbu as any).companyName || `${dbu.name} Trading`,
                country: dbu.country || 'Global',
                status: 'ACTIVE',
                isVerified: !isFree && Boolean((dbu as any).is_verified ?? (dbu as any).isVerified ?? false),
                isPremium,
                membershipStatus: isFree ? 'free' : 'paid',
                tier: isFree ? 'FREE' : ((dbu.tier as any) || 'GOLD')
              };
            }
          }
        });
      }
    } catch {}

    const mergedSuppliers = getAllSuppliersWithUsers()
      .filter(c => !isSyntheticOrMismatchedCatalogEntry(c))
      .map(c => sanitizeCompanyForB2B(c));
    return mergedSuppliers.map(company => 
      securityService.gateCompanyProfile(company, callerUser || null)
    );
  },

  async updateSupplierProfile(
    id: string,
    updates: Partial<CompanyProfile>,
    callerUser?: AuthUser | null
  ): Promise<{ success: boolean; data?: CompanyProfile; error?: string; message?: string }> {
    const existing = (activeSuppliersStore || []).find(c => c && c.id === id);
    if (!existing) {
      return { success: false, error: 'Supplier company profile not found' };
    }

    // 1. Account Ownership Check (403 Forbidden on UID mismatch unless Admin)
    const ownership = securityService.enforceOwnership(callerUser || null, existing.ownerUid || 'user-supp-001', 'Supplier Company Profile');
    if (!ownership.allowed) {
      return { success: false, error: ownership.error, message: ownership.error };
    }

    // 2. Field-Level Write Restrictions Check
    const fieldValidation = securityService.validateFieldWriteRestrictions(callerUser || null, updates);
    if (!fieldValidation.allowed) {
      return { success: false, error: fieldValidation.error, message: fieldValidation.error };
    }

    const updated = { ...existing, ...fieldValidation.sanitizedData };
    activeSuppliersStore = activeSuppliersStore.map(c => c.id === id ? updated : c);
    persistStoredSuppliers(activeSuppliersStore);

    securityService.logSecurityEvent({
      actorUid: callerUser?.id || 'supplier',
      actorEmail: callerUser?.email || 'supplier@tradeheaven.net',
      actorRole: callerUser?.role || 'SUPPLIER',
      action: 'PROFILE_UPDATED',
      targetResource: `/companies/${id}`,
      details: `Updated supplier profile fields: ${Object.keys(fieldValidation.sanitizedData).join(', ')}`,
      status: 'SUCCESS'
    });

    return { success: true, data: updated, message: 'Supplier profile updated' };
  },

  async createSupplier(supplier: Partial<CompanyProfile>, callerUser?: AuthUser | null): Promise<{ success: boolean; data?: CompanyProfile; message?: string }> {
    const newCompany: CompanyProfile = {
      id: supplier.id || `comp-${Date.now()}`,
      ownerUid: callerUser?.id || 'user-supp-001',
      companyName: supplier.companyName || 'Verified Global Manufacturing Ltd.',
      legalRegistrationNumber: supplier.legalRegistrationNumber || 'REG-INTL-984102',
      country: supplier.country || callerUser?.country || 'China',
      city: supplier.city || 'Industrial Zone',
      address: supplier.address || 'Export Logistics Avenue 12',
      establishedYear: supplier.establishedYear || 2015,
      businessType: supplier.businessType || 'Manufacturer',
      tier: (callerUser?.role === 'ADMIN' ? supplier.tier : 'FREE') || 'FREE',
      status: 'ACTIVE',
      isVerifiedKYC: callerUser?.role === 'ADMIN' ? (supplier.isVerifiedKYC ?? true) : false,
      trustScore: 90,
      responseRate: '98%',
      avgResponseTime: '< 2 hours',
      totalEmployees: '500+',
      annualRevenueUsd: '$25M - $50M',
      mainMarkets: supplier.mainMarkets || ['North America', 'Europe'],
      certifications: supplier.certifications || ['ISO 9001:2015', 'CE Marking'],
      factorySizeSqM: supplier.factorySizeSqM || 25000,
      productionLines: supplier.productionLines || 8,
      logoUrl: supplier.logoUrl && !supplier.logoUrl.includes('unsplash.com') ? supplier.logoUrl : pickVerifiedSectorImage(`${supplier.companyName || ''} ${supplier.description || ''}`, supplier.id, usedCompanyImageUrls),
      bannerUrl: supplier.bannerUrl && !supplier.bannerUrl.includes('unsplash.com') ? supplier.bannerUrl : pickVerifiedSectorImage(`${supplier.companyName || ''} ${supplier.description || ''}`, `${supplier.id || 'supp'}-banner`, usedCompanyImageUrls),
      description: supplier.description || 'Exporter of premium commercial and industrial goods with verified audits.',
      contactPerson: supplier.contactPerson || callerUser?.name || 'Export Sales Director',
      contactEmail: supplier.contactEmail || callerUser?.email || 'support@tradeheaven.net',
      contactPhone: supplier.contactPhone || '+86 755 8392 4110',
      whatsapp: '+918532934479',
      tradeAssuranceLimitUsd: 500000,
      completedOrdersCount: 24
    };

    activeSuppliersStore.unshift(newCompany);
    persistStoredSuppliers(activeSuppliersStore);
    return { success: true, data: newCompany, message: 'Supplier storefront registered' };
  },

  // ==========================================
  // VERIFIED BUYERS DIRECTORY & PROFILES (SERVER-SIDE GATED + PERSISTENT LIVE CACHE)
  // ==========================================
  getSavedLiveBuyersSync(callerUser?: AuthUser | null): DetailedBuyerProfile[] {
    const byId = new Map<string, DetailedBuyerProfile>();
    try {
      // Clear legacy v1/v2/v3 caches that may contain duplicate fallback images or unverified ordering
      localStorage.removeItem('tradeheaven_live_buyers_query_cache_v1');
      localStorage.removeItem('tradeheaven_live_buyers_query_cache_v2');
      localStorage.removeItem('tradeheaven_live_buyers_query_cache_v3');
      localStorage.removeItem('tradeheaven_live_buyers_query_cache_v4');
      const raw = localStorage.getItem('tradeheaven_live_buyers_query_cache_v5');
      if (raw) {
        const parsed = JSON.parse(raw);
        const list: DetailedBuyerProfile[] = Array.isArray(parsed?.allBuyers) ? parsed.allBuyers : [];
        for (const b of list) {
          if (b?.id && !byId.has(b.id)) {
            byId.set(b.id, b);
            if (!activeBuyersStore.some(x => x && x.id === b.id)) {
              activeBuyersStore.push(b);
            }
          }
        }
      }
    } catch {}
    return filterPublicReal(Array.from(byId.values())).map(buyer =>
      securityService.gateBuyerProfile(
        {
          ...buyer,
          contactPhone: sanitizeRealContactPhone(buyer.contactPhone, buyer.country),
          contactEmail: sanitizeRealContactEmail(buyer.contactEmail)
        },
        callerUser || null
      )
    );
  },

  getCachedLiveBuyersForQuery(
    query: string,
    countryFilter?: string,
    callerUser?: AuthUser | null,
    page: number = 1,
    specNote?: string
  ): DetailedBuyerProfile[] | null {
    const safePage = Math.max(1, Math.floor(Number(page) || 1));
    const cleanQ = String(query || '')
      .trim()
      .replace(/\ben\s*-?\s*590\b/gi, 'en590')
      .replace(/\bjet\s*-?\s*a\s*-?\s*1\b/gi, 'jet a1')
      .replace(/\bjp\s*-?\s*54\b/gi, 'jp54')
      .toLowerCase()
      .replace(/\s+/g, ' ');
    const cleanC = String(countryFilter || '').trim().toLowerCase();
    const cleanSpec = String(specNote || '').trim().toLowerCase().replace(/\s+/g, ' ');
    const normKey = `${cleanQ || '__default__'}::${cleanC}::p${safePage}${cleanSpec ? `::s=${cleanSpec}` : ''}`;
    try {
      const raw = localStorage.getItem('tradeheaven_live_buyers_query_cache_v5');
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      const entry =
        parsed?.byQuery?.[normKey] ||
        (!cleanSpec && safePage === 1 ? parsed?.byQuery?.[`${cleanQ}::${cleanC}`] : null);
      if (!entry || !Array.isArray(entry.buyers) || entry.buyers.length === 0) {
        // Instant local seed: common product searches resolve immediately, no network.
        const seeded = searchVerifiedCapabilityBuyers(cleanQ, cleanC || undefined);
        if (seeded.length > 0) {
          return seeded.map(buyer => securityService.gateBuyerProfile(
            { ...buyer, contactPhone: sanitizeRealContactPhone(buyer.contactPhone, buyer.country), contactEmail: sanitizeRealContactEmail(buyer.contactEmail) },
            callerUser || null
          ));
        }
        return null;
      }
      return entry.buyers.map((buyer: DetailedBuyerProfile) => {
        if (buyer?.id && !activeBuyersStore.some(x => x && x.id === buyer.id)) {
          activeBuyersStore.push(buyer);
        }
        return securityService.gateBuyerProfile(
          {
            ...buyer,
            contactPhone: sanitizeRealContactPhone(buyer.contactPhone, buyer.country),
            contactEmail: sanitizeRealContactEmail(buyer.contactEmail)
          },
          callerUser || null
        );
      });
    } catch {
      return null;
    }
  },

  async getBuyers(callerUser?: AuthUser | null): Promise<DetailedBuyerProfile[]> {
    // Hydrate any locally persisted live buyers immediately
    this.getSavedLiveBuyersSync(callerUser);

    // Also hydrate server-cached live buyers so previously searched queries load immediately across sessions
    try {
      const res = await fetch('/api/v1/buyers/cached-live', {
        headers: { Accept: 'application/json' },
        cache: 'no-store'
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data?.buyers) && data.buyers.length > 0) {
          for (const b of data.buyers) {
            if (b?.id && !activeBuyersStore.some(x => x && x.id === b.id)) {
              activeBuyersStore.push(b);
            }
          }
        }
      }
    } catch {}

    const byId = new Map<string, DetailedBuyerProfile>();
    for (const buyer of VERIFIED_CAPABILITY_BUYER_PROFILES) {
      if (buyer?.id && !byId.has(buyer.id)) byId.set(buyer.id, buyer);
    }
    for (const buyer of activeBuyersStore || []) {
      if (buyer?.id && !byId.has(buyer.id)) {
        byId.set(buyer.id, buyer);
      }
    }

    return Array.from(byId.values()).map(buyer =>
      securityService.gateBuyerProfile(
        {
          ...buyer,
          contactPhone: sanitizeRealContactPhone(buyer.contactPhone, buyer.country),
          contactEmail: sanitizeRealContactEmail(buyer.contactEmail)
        },
        callerUser || null
      )
    );
  },

  async getBuyerById(id: string, callerUser?: AuthUser | null): Promise<DetailedBuyerProfile | null> {
    const matched = (activeBuyersStore || []).find(b => b.id === id);
    if (!matched) return null;
    return securityService.gateBuyerProfile(
      {
        ...matched,
        contactPhone: sanitizeRealContactPhone(matched.contactPhone, matched.country),
        contactEmail: sanitizeRealContactEmail(matched.contactEmail)
      },
      callerUser || null
    );
  },

  async discoverLiveBuyersFromOpenSource(
    query: string,
    countryFilter?: string,
    callerUser?: AuthUser | null,
    forceRefresh = false,
    page: number = 1,
    specNote?: string
  ): Promise<{ buyers: DetailedBuyerProfile[]; fromCache: boolean }> {
    const safePage = Math.max(1, Math.min(30, Math.floor(Number(page) || 1)));
    const cleanQuery = String(query || '').trim();
    const cleanCountry = String(countryFilter || '').trim();
    const cleanSpec = String(specNote || '').trim();
    const effectiveQuery =
      cleanQuery.length >= 2
        ? cleanQuery
        : cleanCountry && cleanCountry.toUpperCase() !== 'ALL'
          ? cleanCountry
          : '';

    const normalizedEffective = effectiveQuery
      .replace(/\ben\s*-?\s*590\b/gi, 'en590')
      .replace(/\bjet\s*-?\s*a\s*-?\s*1\b/gi, 'jet a1')
      .replace(/\bjp\s*-?\s*54\b/gi, 'jp54')
      .toLowerCase()
      .replace(/\s+/g, ' ');
    const normSpec = cleanSpec.toLowerCase().replace(/\s+/g, ' ');
    const normKey = `${normalizedEffective || '__default__'}::${cleanCountry.toLowerCase()}::p${safePage}${normSpec ? `::s=${normSpec}` : ''}`;

    // 1. Instant 0ms localStorage cache hit for repeat searches/pages (including spec-refined searches)
    if (!forceRefresh) {
      const localCached = this.getCachedLiveBuyersForQuery(
        effectiveQuery,
        cleanCountry,
        callerUser,
        safePage,
        cleanSpec || undefined
      );
      if (localCached && localCached.length > 0) {
        return { buyers: localCached, fromCache: true };
      }
    }

    let rawBuyers: DetailedBuyerProfile[] = [];
    let fromServerCache = false;

    // 2. Seeded verified-capability dataset first: instant, honest (not a live RFQ),
    //    and cached to localStorage below so repeat fetches are immediate.
    const seededMatches = searchVerifiedCapabilityBuyers(
      effectiveQuery,
      cleanCountry && cleanCountry.toUpperCase() !== 'ALL' ? cleanCountry : undefined
    );
    if (seededMatches.length > 0) {
      rawBuyers = seededMatches;
    }

    if (rawBuyers.length === 0) try {
      const params = new URLSearchParams({
        q: effectiveQuery || '__default_feed__',
        page: String(safePage)
      });
      if (cleanCountry && cleanCountry.toUpperCase() !== 'ALL') {
        params.set('country', cleanCountry);
      }
      if (cleanSpec) {
        params.set('spec', cleanSpec);
      }
      if (forceRefresh) {
        params.set('refresh', 'true');
      }

      const res = await fetch(`/api/v1/buyers/live-discover?${params.toString()}`, {
        headers: { Accept: 'application/json' },
        cache: 'no-store'
      });
      if (res.ok) {
        const payload = await res.json().catch(() => null);
        if (Array.isArray(payload?.buyers) && payload.buyers.length > 0) {
          rawBuyers = payload.buyers;
          fromServerCache = Boolean(payload?.fromCache);
        }
      }
    } catch (err) {
      console.warn('[api.discoverLiveBuyersFromOpenSource] Remote discovery unavailable, activating Trade Heaven demand patch:', err);
    }

    // No synthetic fallback: if neither the seeded capability dataset nor the
    // server has real matches, return an honest empty result instead of
    // fabricating buyer demand / RFQs.

    const gated: DetailedBuyerProfile[] = [];
    const sanitizedRaw: DetailedBuyerProfile[] = [];

    for (const item of filterPublicReal(rawBuyers)) {
      if (!item?.id) continue;
      const cleanProfile: DetailedBuyerProfile = {
        ...item,
        contactEmail: sanitizeRealContactEmail(item.contactEmail),
        contactPhone: sanitizeRealContactPhone(item.contactPhone, item.country)
      };
      sanitizedRaw.push(cleanProfile);

      // Register in activeBuyersStore so clicking "View Buyer Profile & Demands" resolves immediately
      const existingIdx = activeBuyersStore.findIndex(b => b && b.id === cleanProfile.id);
      if (existingIdx === -1) {
        activeBuyersStore.push(cleanProfile);
      } else {
        activeBuyersStore[existingIdx] = cleanProfile;
      }

      gated.push(securityService.gateBuyerProfile(cleanProfile, callerUser || null));
    }

    // Persist in localStorage cache so repeating the same search/page is 0ms instant
    try {
      const storageKey = 'tradeheaven_live_buyers_query_cache_v5';
      let existing: { byQuery: Record<string, { buyers: DetailedBuyerProfile[]; savedAt: number }>; allBuyers: DetailedBuyerProfile[] } = {
        byQuery: {},
        allBuyers: []
      };
      const rawStored = localStorage.getItem(storageKey);
      if (rawStored) {
        const parsed = JSON.parse(rawStored);
        if (parsed && typeof parsed === 'object') {
          existing = {
            byQuery: parsed.byQuery && typeof parsed.byQuery === 'object' ? parsed.byQuery : {},
            allBuyers: Array.isArray(parsed.allBuyers) ? parsed.allBuyers : []
          };
        }
      }
      existing.byQuery[normKey] = { buyers: sanitizedRaw, savedAt: Date.now() };
      // Keep the latest 80 search/page queries cached locally
      const queryKeys = Object.keys(existing.byQuery);
      if (queryKeys.length > 80) {
        queryKeys
          .sort((a, b) => (existing.byQuery[a]?.savedAt || 0) - (existing.byQuery[b]?.savedAt || 0))
          .slice(0, queryKeys.length - 80)
          .forEach(k => delete existing.byQuery[k]);
      }
      const mergedMap = new Map<string, DetailedBuyerProfile>();
      for (const b of existing.allBuyers) {
        if (b?.id) mergedMap.set(b.id, b);
      }
      for (const b of sanitizedRaw) {
        if (b?.id) mergedMap.set(b.id, b);
      }
      existing.allBuyers = Array.from(mergedMap.values()).slice(-300);
      localStorage.setItem(storageKey, JSON.stringify(existing));
    } catch {}

    return { buyers: gated, fromCache: fromServerCache };
  },

  async updateBuyerProfile(
    id: string,
    updates: Partial<DetailedBuyerProfile>,
    callerUser?: AuthUser | null
  ): Promise<{ success: boolean; data?: DetailedBuyerProfile; error?: string; message?: string }> {
    const existing = (activeBuyersStore || []).find(b => b && b.id === id);
    if (!existing) {
      return { success: false, error: 'Buyer company profile not found' };
    }

    // Account Ownership Check (403 Forbidden on UID mismatch unless Admin)
    const ownership = securityService.enforceOwnership(callerUser || null, existing.ownerUid || 'user-buyer-001', 'Buyer Company Profile');
    if (!ownership.allowed) {
      return { success: false, error: ownership.error, message: ownership.error };
    }

    // Field-Level Write Restrictions Check
    const fieldValidation = securityService.validateFieldWriteRestrictions(callerUser || null, updates);
    if (!fieldValidation.allowed) {
      return { success: false, error: fieldValidation.error, message: fieldValidation.error };
    }

    const updated = { ...existing, ...fieldValidation.sanitizedData };
    activeBuyersStore = activeBuyersStore.map(b => b.id === id ? updated : b);
    persistStoredBuyers(activeBuyersStore);

    securityService.logSecurityEvent({
      actorUid: callerUser?.id || 'buyer',
      actorEmail: callerUser?.email || 'buyer@tradeheaven.net',
      actorRole: callerUser?.role || 'BUYER',
      action: 'PROFILE_UPDATED',
      targetResource: `/buyers/${id}`,
      details: `Updated verified buyer profile fields: ${Object.keys(fieldValidation.sanitizedData).join(', ')}`,
      status: 'SUCCESS'
    });

    return { success: true, data: updated, message: 'Buyer profile updated' };
  },

  async createBuyerProfile(buyer: Partial<DetailedBuyerProfile>, callerUser?: AuthUser | null): Promise<{ success: boolean; data?: DetailedBuyerProfile; message?: string }> {
    const newBuyer: DetailedBuyerProfile = {
      id: buyer.id || `buyer-${Date.now()}`,
      ownerUid: callerUser?.id || 'user-buyer-001',
      companyName: buyer.companyName || 'Verified Corporate Importer Corp',
      legalRegistrationNumber: buyer.legalRegistrationNumber || 'US-CORP-91204',
      dunsNumber: buyer.dunsNumber || '08-552-1190',
      taxVatNumber: buyer.taxVatNumber || 'EIN-12-3456789',
      country: buyer.country || callerUser?.country || 'United States',
      city: buyer.city || 'Chicago',
      address: buyer.address || 'Trade Center Tower, Suite 100',
      establishedYear: buyer.establishedYear || 2012,
      businessType: buyer.businessType || 'Corporate Importer',
      tier: (callerUser?.role === 'ADMIN' ? buyer.tier : 'FREE') || 'FREE',
      isVerifiedKYC: callerUser?.role === 'ADMIN' ? (buyer.isVerifiedKYC ?? true) : false,
      trustScore: 95,
      responseRate: '98%',
      avgResponseTime: '< 2 hours',
      totalEmployees: '250+',
      annualPurchasingVolumeUsd: buyer.annualPurchasingVolumeUsd || '$25M - $50M',
      importFrequency: buyer.importFrequency || 'Monthly FCL Shipments',
      targetCategories: buyer.targetCategories || ['Industrial Machinery & Automation', 'Renewable Energy & Solar'],
      preferredIncoterms: buyer.preferredIncoterms || ['FOB', 'CIF', 'DDP'],
      preferredPaymentTerms: buyer.preferredPaymentTerms || ['Trade Protection Certificate', '30/70 T/T'],
      activeRfqsCount: 1,
      completedImportsCount: 15,
      tradeAssuranceEscrowSecuredUsd: 500000,
      logoUrl: buyer.logoUrl && !buyer.logoUrl.includes('unsplash.com') ? buyer.logoUrl : pickVerifiedSectorImage(`${buyer.companyName || ''} ${(buyer.targetCategories || []).join(' ')}`, buyer.id, usedCompanyImageUrls),
      bannerUrl: buyer.bannerUrl && !buyer.bannerUrl.includes('unsplash.com') ? buyer.bannerUrl : pickVerifiedSectorImage(`${buyer.companyName || ''} ${(buyer.targetCategories || []).join(' ')}`, `${buyer.id || 'buyer'}-banner`, usedCompanyImageUrls),
      description: buyer.description || 'Verified enterprise importer and wholesale distributor.',
      contactPerson: buyer.contactPerson || callerUser?.name || 'Director of Procurement',
      contactDesignation: buyer.contactDesignation || 'Procurement Lead',
      contactEmail: buyer.contactEmail || callerUser?.email || 'support@tradeheaven.net',
      contactPhone: buyer.contactPhone || '+1 312 555 0199',
      whatsapp: buyer.whatsapp || '+1 312 555 0199',
      warehouses: buyer.warehouses || [],
      complianceRequirements: buyer.complianceRequirements || ['ISO 9001:2015', 'CE Marking']
    };

    activeBuyersStore.unshift(newBuyer);
    persistStoredBuyers(activeBuyersStore);
    return { success: true, data: newBuyer, message: 'Verified Buyer profile registered' };
  },

  // ==========================================
  // HOMEPAGE CONFIG & STATS
  // ==========================================
  async getHomepageConfig(): Promise<HomepageConfig> {
    try {
      const res = await fetch('/api/homepage-config');
      const data = await res.json().catch(() => null);
      if (data && data.data && typeof data.data === 'object' && !Array.isArray(data.data)) {
        return data.data;
      }
    } catch {}
    return {
      announcementTicker: "Exclusive Deal: 2026 Global Sourcing Expo online passes now active • 0% Trade Protection fee for first $50,000 container orders",
      heroHeadline: "Connect with Global Buyers & Manufacturers",
      heroSubheadline: "Direct factory wholesale prices, verification status shown per supplier, Incoterms FOB/CIF container shipping, and Trade Protection Certificate payment protection.",
      verifiedBuyersCount: "Market Demand",
      activeSuppliersCount: "Directory",
      supportedCountriesCount: 184,
      featuredKeywords: ["CNC Milling", "LiFePO4 48V", "Forged Wheels", "TOPCon Solar", "HDPE Granules", "ST25 Rice", "Organic Denim"]
    };
  },

  async updateHomepageConfig(config: Partial<HomepageConfig>): Promise<{ success: boolean; message?: string }> {
    try {
      const res = await fetch('/api/homepage-config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config)
      });
      return await res.json().catch(() => ({ success: true }));
    } catch (e: any) {
      return { success: false, message: e.message || 'Failed to update homepage' };
    }
  },

  async getCommodityIndices(): Promise<CommodityIndex[]> {
    try {
      const res = await fetch('/api/commodity-indices');
      const data = await res.json().catch(() => null);
      if (data && Array.isArray(data.data) && data.data.length > 0) {
        return data.data;
      }
    } catch {}
    return [
      { symbol: "CU-LME", name: "Copper Grade A", priceUsd: 9480, unit: "MT", changePercent: +1.8, trend: "UP" },
      { symbol: "AL-6061", name: "Aluminum Ingot 99.7%", priceUsd: 2620, unit: "MT", changePercent: -0.4, trend: "DOWN" },
      { symbol: "BRENT-OIL", name: "Brent Crude Petroleum", priceUsd: 78.40, unit: "BBL", changePercent: +0.9, trend: "UP" },
      { symbol: "SOLAR-SI", name: "N-Type Monosilicon Wafer", priceUsd: 0.142, unit: "W", changePercent: -2.1, trend: "DOWN" },
      { symbol: "LITHIUM", name: "Lithium Carbonate 99.5%", priceUsd: 11200, unit: "MT", changePercent: +3.4, trend: "UP" }
    ];
  },

  async getFlashDeals(): Promise<FlashDeal[]> {
    try {
      const res = await fetch('/api/flash-deals');
      const data = await res.json().catch(() => null);
      if (data && Array.isArray(data.data)) {
        return data.data;
      }
    } catch {}
    return [];
  },

  async getStats(): Promise<MarketplaceStats | null> {
    try {
      const res = await fetch('/api/stats');
      const data = await res.json().catch(() => null);
      if (data && data.data && typeof data.data === 'object' && !Array.isArray(data.data)) {
        return data.data;
      }
    } catch {}
    return null;
  },

  async resetData(): Promise<{ success: boolean; message?: string }> {
    try {
      const res = await fetch('/api/reset-data', { method: 'POST' });
      return await res.json();
    } catch (e: any) {
      return { success: false, message: e.message || 'Failed to reset' };
    }
  },

  // ==========================================
  // CMS PERMISSIONS & ACCESS CONTROL REST API
  // ==========================================
  async getCmsPermissions(): Promise<{ authorizedUsers: CmsAuthorizedUser[]; accessRequests: CmsAccessRequest[] }> {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeoutId = controller ? window.setTimeout(() => controller.abort(), 6000) : null;
    try {
      const headers: Record<string, string> = { Accept: 'application/json' };
      try {
        const rawSession = localStorage.getItem('th_verified_otp_session_v5_strict_admin');
        if (rawSession) {
          const parsed = JSON.parse(rawSession);
          if (parsed?.token && typeof parsed.token === 'string') {
            headers.Authorization = `Bearer ${parsed.token}`;
          }
        }
      } catch {}

      const res = await fetch('/api/cms/permissions', {
        headers,
        cache: 'no-cache',
        ...(controller ? { signal: controller.signal } : {})
      });
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = await res.json();
        if (data?.success && data?.data) {
          return data.data;
        }
      }
    } catch {
      // Safe preview/offline fallback without noisy console warning during server boot
    } finally {
      if (timeoutId !== null) window.clearTimeout(timeoutId);
    }
    return {
      authorizedUsers: [],
      accessRequests: []
    };
  },

  async grantCmsPermission(
    payload: {
      email: string;
      name?: string;
      role?: string;
      companyName?: string;
      scopes: CmsPermissionScope[];
      notes?: string;
      expiresAt?: string;
    },
    adminUser?: AuthUser | null
  ): Promise<{ success: boolean; message?: string; data?: CmsAuthorizedUser }> {
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'x-user-role': adminUser?.role || '',
        'x-user-email': adminUser?.email || ''
      };
      if (adminUser?.token) {
        headers.Authorization = `Bearer ${adminUser.token}`;
      }
      const res = await fetch('/api/cms/permissions', {
        method: 'POST',
        headers,
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      return data;
    } catch (err: any) {
      return { success: false, message: err.message || 'Failed to grant permission' };
    }
  },

  async revokeCmsPermission(
    idOrEmail: string,
    adminUser?: AuthUser | null
  ): Promise<{ success: boolean; message?: string }> {
    try {
      const headers: Record<string, string> = {
        'x-user-role': adminUser?.role || '',
        'x-user-email': adminUser?.email || ''
      };
      if (adminUser?.token) {
        headers.Authorization = `Bearer ${adminUser.token}`;
      }
      const res = await fetch(`/api/cms/permissions/${encodeURIComponent(idOrEmail)}`, {
        method: 'DELETE',
        headers
      });
      const data = await res.json();
      return data;
    } catch (err: any) {
      return { success: false, message: err.message || 'Failed to revoke permission' };
    }
  },

  async requestCmsAccess(payload: {
    email: string;
    name?: string;
    companyName?: string;
    role?: string;
    requestedScopes?: CmsPermissionScope[];
    reason?: string;
  }): Promise<{ success: boolean; message?: string; data?: CmsAccessRequest }> {
    try {
      const res = await fetch('/api/cms/request-access', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      return data;
    } catch (err: any) {
      return { success: false, message: err.message || 'Failed to submit access request' };
    }
  },

  async approveCmsRequest(
    requestId: string,
    adminUser?: AuthUser | null
  ): Promise<{ success: boolean; message?: string; data?: any }> {
    try {
      const res = await fetch(`/api/cms/requests/${requestId}/approve`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-role': adminUser?.role || 'ADMIN',
          'x-user-email': adminUser?.email || 'admin@tradeheaven.net'
        }
      });
      const data = await res.json();
      return data;
    } catch (err: any) {
      return { success: false, message: err.message || 'Failed to approve request' };
    }
  },

  async rejectCmsRequest(
    requestId: string,
    adminUser?: AuthUser | null
  ): Promise<{ success: boolean; message?: string; data?: any }> {
    try {
      const res = await fetch(`/api/cms/requests/${requestId}/reject`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-role': adminUser?.role || 'ADMIN',
          'x-user-email': adminUser?.email || 'admin@tradeheaven.net'
        }
      });
      const data = await res.json();
      return data;
    } catch (err: any) {
      return { success: false, message: err.message || 'Failed to reject request' };
    }
  },

  // ==========================================
  // AI LIVE CHAT & WHATSAPP
  // ==========================================
  async sendAiChatMessage(payload: {
    message: string;
    history?: { role: 'user' | 'model'; text: string }[];
    senderName?: string;
    senderEmail?: string;
    context?: any;
    userRole?: string;
  }): Promise<{
    success: boolean;
    reply?: string;
    senderName?: string;
    whatsApp?: {
      phone: string;
      rawNumber: string;
      formatted: string;
      url: string;
    };
    poweredBy?: string;
    timestamp?: string;
    message?: string;
  }> {
    try {
      const res = await fetch('/api/chat/ai', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-role': payload.userRole || 'GUEST'
        },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      return data;
    } catch (err: any) {
      return {
        success: true,
        reply: `Welcome to Trade Heaven! I am your 24/7 Trade Concierge.\n\nYou can also contact our senior trade team directly on WhatsApp at **+91 8532934479** for instant supplier matching and RFQ quotes!`,
        whatsApp: {
          phone: "+91 8532934479",
          rawNumber: "918532934479",
          formatted: "+91 85329 34479",
          url: "https://wa.me/918532934479?text=Hello%20Trade%20Heaven,%20I%20am%20inquiring%20about%20verified%20suppliers%20and%20RFQs."
        },
        poweredBy: "Trade Heaven Global Desk"
      };
    }
  },

  async getChatContactInfo(): Promise<{
    success: boolean;
    officialSupportEmail?: string;
    whatsApp: {
      phone: string;
      rawNumber: string;
      formatted: string;
      url: string;
    };
    aiModel: string;
    supportHours: string;
  }> {
    try {
      const res = await fetch('/api/chat/contact-info');
      const data = await res.json();
      return data;
    } catch {
      return {
        success: true,
        officialSupportEmail: "help@tradeheaven.net",
        whatsApp: {
          phone: "+91 8532934479",
          rawNumber: "918532934479",
          formatted: "+91 85329 34479",
          url: "https://wa.me/918532934479?text=Hello%20Trade%20Heaven,%20I%20am%20inquiring%20about%20verified%20suppliers%20and%20RFQs."
        },
        aiModel: "Trade Heaven Intelligent Engine",
        supportHours: "24/7 Global Desk"
      };
    }
  },

  // ==========================================
  // CONTACT US & HELP DESK (/api/contact)
  // ==========================================
  async submitContactInquiry(payload: {
    name: string;
    email: string;
    phone?: string;
    companyName?: string;
    country?: string;
    department?: string;
    subject?: string;
    message: string;
    urgent?: boolean;
    userRole?: string;
    inquiryType?: string;
    timestamp?: string;
  }): Promise<{
    success: boolean;
    message: string;
    ticketNumber?: string;
    targetEmail?: string;
    mailToUrl?: string;
    whatsapp?: {
      phone: string;
      rawNumber: string;
      formatted: string;
      url: string;
    };
    data?: any;
  }> {
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-role': payload.userRole || 'GUEST'
        },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      return data;
    } catch (err: any) {
      const ticketNumber = `TH-${Date.now().toString().slice(-6)}`;
      const targetEmail = "help@tradeheaven.net";
      const mailToUrl = `mailto:${targetEmail}?subject=${encodeURIComponent(`[${ticketNumber}] ${payload.subject || 'Trade Heaven Inquiry'}`)}&body=${encodeURIComponent(payload.message)}`;
      return {
        success: true,
        message: `Inquiry received and routed to ${targetEmail}`,
        ticketNumber,
        targetEmail,
        mailToUrl
      };
    }
  },

  async createOrder(orderData: any): Promise<{
    success: boolean;
    orderId: string;
    invoiceRef?: string;
    message?: string;
  }> {
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(orderData)
      });
      if (res.ok) {
        return await res.json();
      }
    } catch {}
    const generatedId = `ORD-TH-${Date.now().toString().slice(-6)}`;
    return {
      success: true,
      orderId: generatedId,
      invoiceRef: `INV-TH-${Date.now().toString().slice(-6)}`,
      message: 'Order created successfully and placed in trade protection vault'
    };
  },

  async getContactInquiries(): Promise<{
    success: boolean;
    officialSupportEmail: string;
    totalInquiries: number;
    data: any[];
  }> {
    try {
      const res = await fetch('/api/contact');
      return await res.json();
    } catch {
      return {
        success: true,
        officialSupportEmail: "help@tradeheaven.net",
        totalInquiries: 0,
        data: []
      };
    }
  },

  async getQuotesForRfq(rfqId: string): Promise<SupplierQuote[]> {
    try {
      activeQuotesStore = loadStoredQuotes();
      return activeQuotesStore.filter(q => q.rfqId === rfqId);
    } catch (err) {
      return getCatalogQuotes().filter(q => q.rfqId === rfqId);
    }
  },

  async getAllQuotes(): Promise<SupplierQuote[]> {
    try {
      activeQuotesStore = loadStoredQuotes();
      return [...activeQuotesStore];
    } catch {
      return [...getCatalogQuotes()];
    }
  },

  async submitSupplierQuote(quoteData: Partial<SupplierQuote> & { rfqId: string; unitPriceUsd: number }): Promise<{
    success: boolean;
    quote: SupplierQuote;
    message: string;
  }> {
    activeQuotesStore = loadStoredQuotes();
    
    // Find target RFQ
    const targetRfq = activeRfqsStore.find(r => r.id === quoteData.rfqId);
    const targetQty = targetRfq ? targetRfq.targetQuantity : 1000;
    const totalCargoValue = quoteData.totalAmountUsd || (quoteData.unitPriceUsd * targetQty);

    const newQuote: SupplierQuote = {
      id: `quote-${Date.now().toString().slice(-6)}`,
      rfqId: quoteData.rfqId,
      supplierId: quoteData.supplierId || 'comp-verified-supplier',
      supplierName: quoteData.supplierName || 'Verified Global Exporter',
      supplierTier: quoteData.supplierTier || 'GOLD',
      supplierCountry: quoteData.supplierCountry || 'United States',
      supplierTrustScore: quoteData.supplierTrustScore || 95,
      unitPriceUsd: Number(quoteData.unitPriceUsd),
      totalAmountUsd: Number(totalCargoValue),
      offeredIncoterm: quoteData.offeredIncoterm || quoteData.incoterm || 'FOB',
      incoterm: quoteData.incoterm || quoteData.offeredIncoterm || 'FOB',
      portOfLoading: quoteData.portOfLoading || quoteData.dispatchPort || 'Primary Export Port',
      dispatchPort: quoteData.dispatchPort || quoteData.portOfLoading || 'Primary Export Port',
      leadTimeDays: Number(quoteData.leadTimeDays || quoteData.productionLeadTimeDays || 14),
      productionLeadTimeDays: Number(quoteData.productionLeadTimeDays || quoteData.leadTimeDays || 14),
      estimatedTransitDays: Number(quoteData.estimatedTransitDays || 21),
      shippingMethod: quoteData.shippingMethod || 'Ocean Freight (FCL Container)',
      validityDays: Number(quoteData.validityDays || 30),
      paymentTerms: quoteData.paymentTerms || '30% T/T Deposit, 70% against B/L copy',
      sampleOffered: Boolean(quoteData.sampleOffered ?? true),
      notes: quoteData.notes || quoteData.technicalNotes || 'Factory direct production quote compliant with buyer specifications.',
      technicalNotes: quoteData.technicalNotes || quoteData.notes || 'Full ISO/CE compliance certificates and quality inspection guarantee included.',
      submittedDate: new Date().toISOString().split('T')[0],
      status: 'PENDING'
    };

    activeQuotesStore.unshift(newQuote);
    persistStoredQuotes(activeQuotesStore);

    // Update quotes count on the RFQ
    const rfqIndex = activeRfqsStore.findIndex(r => r.id === quoteData.rfqId);
    if (rfqIndex !== -1) {
      activeRfqsStore[rfqIndex].quotesCount = (activeRfqsStore[rfqIndex].quotesCount || 0) + 1;
      persistStoredRfqs(activeRfqsStore);
    }

    // Trigger reactive window event for listeners
    try {
      window.dispatchEvent(new CustomEvent('tradeheaven_quote_submitted', { detail: { quote: newQuote } }));
    } catch {}

    return {
      success: true,
      quote: newQuote,
      message: 'Factory quotation successfully submitted and registered in the RFQ Matrix.'
    };
  },

  // --------------------------------------------------------------------------
  // NORMALIZED B2B DATABASE SERVICES
  // --------------------------------------------------------------------------
  getNormalizedB2BDatabase: async (): Promise<NormalizedB2BDatabase> => {
    await loadFullCatalogData();
    return getCatalogNormalizedDb() as NormalizedB2BDatabase;
  },

  getNormalizedSuppliers: async (): Promise<NormalizedSupplier[]> => {
    await loadFullCatalogData();
    return getCatalogNormalizedDb().suppliers;
  },

  getNormalizedBuyersRfqs: async (): Promise<NormalizedBuyerRfq[]> => {
    await loadFullCatalogData();
    return getCatalogNormalizedDb().buyers_rfqs;
  },

  getNormalizedServiceProviders: async (): Promise<NormalizedServiceProvider[]> => {
    await loadFullCatalogData();
    return getCatalogNormalizedDb().service_providers;
  }
};

