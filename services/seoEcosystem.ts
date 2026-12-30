import fs from 'node:fs';
import path from 'node:path';
import type { Request } from 'express';

export const CANONICAL_ORIGIN = 'https://tradeheaven.net';
export const DEFAULT_INDEXNOW_KEY = '7f4b9c2e8a1d6f3b0e5a9c4d7b2f8e1a';
export const MAX_SITEMAP_URLS = 45000;
const PUBLIC_DATA_DIR = path.resolve(process.cwd(), 'public', 'data');
const BACKUP_ROOT_DIR = path.join(PUBLIC_DATA_DIR, 'backups');
const MAX_AUTO_BACKUPS = 5;
const SLUG_REGISTRY_FILE = path.join(PUBLIC_DATA_DIR, 'seo-slug-registry.json');
const REDIRECT_REGISTRY_FILE = path.join(PUBLIC_DATA_DIR, 'redirect-registry.json');
const SEO_EVENTS_LOG_FILE = path.join(PUBLIC_DATA_DIR, 'seo-events-log.json');
const INDEXNOW_DEBOUNCE_MS = 3500;
const SELF_HEAL_INTERVAL_MS = 60 * 60 * 1000; // Hourly

export type SeoEntityType = 'SUPPLIER' | 'PRODUCT' | 'CATEGORY' | 'RFQ' | 'BLOG' | 'PAGE';
export type SeoEventType = 'ENTITY_PUBLISHED' | 'ENTITY_UPDATED' | 'ENTITY_EXPIRED' | 'ENTITY_DELETED';

export interface SeoEventPayload {
  type?: SeoEventType;
  event?: SeoEventType;
  entityType: SeoEntityType;
  id?: string;
  entityId?: string;
  oldSlug?: string;
  newSlug?: string;
  oldPath?: string;
  newPath?: string;
  reason?: string;
  actor?: string;
  timestamp?: string;
}

export interface SeoQualityResult {
  indexable: boolean;
  reasons: string[];
  robotsContent: 'index, follow' | 'noindex, follow';
}

export interface SeoSupplierInput {
  id: string;
  slug?: string;
  name: string;
  country?: string;
  countryCode?: string;
  city?: string;
  category?: string;
  businessType?: string;
  description?: string;
  logo?: string;
  banner?: string;
  verified?: boolean;
  goldSupplier?: boolean;
  status?: string;
  role?: string;
  updatedAt?: string;
  productCount?: number;
  productCategories?: string[];
}

export interface SeoProductInput {
  id: string;
  slug?: string;
  name: string;
  category?: string;
  subcategory?: string;
  description?: string;
  price?: string | number;
  moq?: string | number;
  unit?: string;
  image?: string;
  images?: string[];
  supplierId?: string;
  supplierName?: string;
  supplierSlug?: string;
  originCountry?: string;
  status?: string;
  published?: boolean;
  updatedAt?: string;
  createdAt?: string;
}

export interface SeoCategoryInput {
  id: string;
  slug?: string;
  name: string;
  description?: string;
  image?: string;
  parentSlug?: string;
  updatedAt?: string;
}

export interface SeoRfqInput {
  id: string;
  slug?: string;
  title: string;
  category?: string;
  description?: string;
  country?: string;
  countryCode?: string;
  quantity?: string | number;
  unit?: string;
  targetPrice?: string;
  image?: string;
  status?: string;
  expiresAt?: string;
  createdAt?: string;
  updatedAt?: string;
  // Buyer fields intentionally omitted/redacted in public SSR/JSON-LD/API
  buyerName?: string;
  buyerEmail?: string;
  buyerPhone?: string;
  buyerCompany?: string;
}

export interface SeoBlogInput {
  id?: string;
  slug: string;
  title: string;
  description?: string;
  image?: string;
  published?: boolean;
  updatedAt?: string;
}

export interface SeoAdapterData {
  suppliers: SeoSupplierInput[];
  products: SeoProductInput[];
  categories: SeoCategoryInput[];
  rfqs: SeoRfqInput[];
  blogs?: SeoBlogInput[];
  uptimeSeconds?: number;
}

export interface SeoEcosystemAdapter {
  getData: () => SeoAdapterData;
}

export interface IndexedSupplier extends SeoSupplierInput {
  slug: string;
  canonicalPath: string;
  countrySlug: string;
  publicDescription: string;
  hasAutoDescription: boolean;
  linkedProductCount: number;
  quality: SeoQualityResult;
  lastmod: string;
}

export interface IndexedProduct extends SeoProductInput {
  slug: string;
  canonicalPath: string;
  categorySlug: string;
  quality: SeoQualityResult;
  lastmod: string;
}

export interface IndexedCategory extends SeoCategoryInput {
  slug: string;
  canonicalPath: string;
  productCount: number;
  supplierCount: number;
  rfqCount: number;
  quality: SeoQualityResult;
  lastmod: string;
}

export interface IndexedRfq extends SeoRfqInput {
  slug: string;
  canonicalPath: string;
  categorySlug: string;
  countrySlug: string;
  publicTitle: string;
  publicDescription: string;
  expired: boolean;
  quality: SeoQualityResult;
  lastmod: string;
}

export interface IndexedHub {
  path: string;
  title: string;
  h1: string;
  description: string;
  hubType: 'SUPPLIERS_TOPIC_COUNTRY' | 'RFQ_CATEGORY' | 'RFQ_CATEGORY_COUNTRY' | 'RFQ_INDEX';
  topic?: string;
  topicSlug?: string;
  country?: string;
  countrySlug?: string;
  itemCount: number;
  lastmod: string;
  quality: SeoQualityResult;
  itemPaths: string[];
}

export interface SeoSnapshot {
  builtAt: string;
  suppliers: IndexedSupplier[];
  products: IndexedProduct[];
  categories: IndexedCategory[];
  rfqs: IndexedRfq[];
  blogs: Array<SeoBlogInput & { canonicalPath: string; lastmod: string; quality: SeoQualityResult }>;
  supplierHubs: IndexedHub[];
  rfqCategoryHubs: IndexedHub[];
  rfqCountryHubs: IndexedHub[];
  supplierBySlug: Map<string, IndexedSupplier>;
  supplierById: Map<string, IndexedSupplier>;
  productBySlug: Map<string, IndexedProduct>;
  productById: Map<string, IndexedProduct>;
  categoryBySlug: Map<string, IndexedCategory>;
  rfqBySlug: Map<string, IndexedRfq>;
  rfqById: Map<string, IndexedRfq>;
  supplierHubByPath: Map<string, IndexedHub>;
  rfqCategoryHubByPath: Map<string, IndexedHub>;
  rfqCountryHubByPath: Map<string, IndexedHub>;
}

export interface SsrRouteRenderResult {
  matched: boolean;
  status: number;
  redirectTo?: string;
  canonicalUrl: string;
  canonicalPath: string;
  title: string;
  description: string;
  robotsContent: string;
  ogType?: string;
  ogImage?: string;
  keywords?: string;
  jsonLd?: Record<string, unknown> | Array<Record<string, unknown>>;
  bodyHtml: string;
  xRobotsTag?: string;
}

export interface CrossLinkItem {
  label: string;
  href: string;
  meta?: string;
}

export interface CrossLinksPayload {
  context: string;
  relatedCategories: CrossLinkItem[];
  supplierHubs: CrossLinkItem[];
  relatedProducts: CrossLinkItem[];
  relatedSuppliers: CrossLinkItem[];
  relatedRfqs: CrossLinkItem[];
}

interface RedirectEntry {
  fromPath: string;
  toPath: string;
  entityType: SeoEntityType;
  entityId?: string;
  updatedAt: string;
}

interface SlugRegistryState {
  suppliers: Record<string, string>; // id -> slug
  products: Record<string, string>;
  categories: Record<string, string>;
  rfqs: Record<string, string>;
  updatedAt: string;
}

interface RecordedSeoEvent {
  type: SeoEventType;
  entityType: SeoEntityType;
  entityId: string;
  oldPath?: string;
  newPath?: string;
  reason?: string;
  actor?: string;
  timestamp: string;
}

// ============================================================================
// File Write Locking & Atomic Persistence (strictly confined to workspace)
// ============================================================================

const fileLockChains = new Map<string, Promise<unknown>>();

export async function withFileWriteLock<T>(filePath: string, fn: () => Promise<T> | T): Promise<T> {
  const key = path.resolve(filePath);
  const previous = fileLockChains.get(key) || Promise.resolve();
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  fileLockChains.set(key, previous.then(() => gate).catch(() => gate));
  await previous.catch(() => undefined);
  try {
    return await fn();
  } finally {
    release();
    if (fileLockChains.get(key) === gate) {
      fileLockChains.delete(key);
    }
  }
}

function ensureParentDir(filePath: string): void {
  const dir = path.dirname(path.resolve(filePath));
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function assertSafeWorkspacePath(filePath: string): string {
  const workspaceRoot = path.resolve(process.cwd());
  const resolved = path.resolve(filePath);
  if (!resolved.startsWith(workspaceRoot + path.sep) && resolved !== workspaceRoot) {
    throw new Error(`Refusing to write outside workspace root: ${resolved}`);
  }
  return resolved;
}

export function atomicWriteFileLockedSync(filePath: string, content: string): void {
  const resolved = assertSafeWorkspacePath(filePath);
  ensureParentDir(resolved);
  const tmpFile = `${resolved}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}.tmp`;
  fs.writeFileSync(tmpFile, content, 'utf8');
  try {
    fs.renameSync(tmpFile, resolved);
  } catch (err) {
    try {
      if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
    } catch {
      // ignore cleanup errors
    }
    throw err;
  }
}

export function atomicWriteJsonLockedSync(filePath: string, data: unknown): void {
  atomicWriteFileLockedSync(filePath, JSON.stringify(data, null, 2));
}

function readJsonSafe<T>(filePath: string, fallback: T): T {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    const raw = fs.readFileSync(filePath, 'utf8');
    if (!raw.trim()) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

// ============================================================================
// Tag-Invalidated LRU Cache
// ============================================================================

interface CacheEntry<T> {
  value: T;
  tags: Set<string>;
  expiresAt: number;
}

export class TagInvalidatedLruCache<T = unknown> {
  private readonly maxEntries: number;
  private readonly defaultTtlMs: number;
  private readonly map = new Map<string, CacheEntry<T>>();
  private hits = 0;
  private misses = 0;

  constructor(maxEntries = 600, defaultTtlMs = 5 * 60 * 1000) {
    this.maxEntries = maxEntries;
    this.defaultTtlMs = defaultTtlMs;
  }

  get(key: string): T | undefined {
    const entry = this.map.get(key);
    if (!entry) {
      this.misses += 1;
      return undefined;
    }
    if (Date.now() > entry.expiresAt) {
      this.map.delete(key);
      this.misses += 1;
      return undefined;
    }
    // Refresh LRU order
    this.map.delete(key);
    this.map.set(key, entry);
    this.hits += 1;
    return entry.value;
  }

  set(key: string, value: T, tags: string[] = [], ttlMs?: number): void {
    if (this.map.has(key)) this.map.delete(key);
    if (this.map.size >= this.maxEntries) {
      const oldestKey = this.map.keys().next().value;
      if (oldestKey !== undefined) this.map.delete(oldestKey);
    }
    this.map.set(key, {
      value,
      tags: new Set(tags),
      expiresAt: Date.now() + (ttlMs ?? this.defaultTtlMs),
    });
  }

  invalidateByTag(tag: string): number {
    let removed = 0;
    for (const [k, entry] of this.map.entries()) {
      if (entry.tags.has(tag)) {
        this.map.delete(k);
        removed += 1;
      }
    }
    return removed;
  }

  invalidateByTags(tags: string[]): number {
    let removed = 0;
    const tagSet = new Set(tags);
    for (const [k, entry] of this.map.entries()) {
      for (const t of entry.tags) {
        if (tagSet.has(t)) {
          this.map.delete(k);
          removed += 1;
          break;
        }
      }
    }
    return removed;
  }

  clear(): void {
    this.map.clear();
  }

  stats(): { size: number; maxEntries: number; hits: number; misses: number } {
    return { size: this.map.size, maxEntries: this.maxEntries, hits: this.hits, misses: this.misses };
  }
}

// ============================================================================
// Pure Formatting, Escaping & Zero-PII Redaction Utilities
// ============================================================================

export function slugifySeoSegment(input: string, fallback = 'item'): string {
  const raw = String(input || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-')
    .slice(0, 96)
    .replace(/-+$/g, '');
  return raw || fallback;
}

export function escapeHtmlAndXml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeJsonLdString(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function toSafeHttpUrl(raw: unknown): string {
  const str = String(raw || '').trim();
  if (!str) return '';
  if (str.startsWith('/') && !str.startsWith('//')) return `${CANONICAL_ORIGIN}${str}`;
  try {
    const parsed = new URL(str);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.toString();
    return '';
  } catch {
    return '';
  }
}

function toSafeRelativePath(raw: string): string | null {
  const trimmed = String(raw || '').trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return null;
  if (/[\r\n]/.test(trimmed)) return null;
  if (/^\/?javascript:/i.test(trimmed)) return null;
  return trimmed;
}

function toIsoLastmod(input?: string | number | null): string {
  if (!input) return new Date().toISOString();
  const parsed = new Date(input);
  if (Number.isNaN(parsed.getTime())) return new Date().toISOString();
  return parsed.toISOString();
}

function titleCaseFromSlug(slug: string): string {
  return slug
    .split('-')
    .filter(Boolean)
    .map((part) => (part.length <= 3 && ['usa', 'uae', 'uk', 'eu', 'rfq', 'b2b', 'api'].includes(part) ? part.toUpperCase() : part[0].toUpperCase() + part.slice(1)))
    .join(' ');
}

const COUNTRY_NAME_TO_SLUG: Record<string, string> = {
  us: 'usa',
  usa: 'usa',
  'united states': 'usa',
  'united states of america': 'usa',
  uk: 'united-kingdom',
  gb: 'united-kingdom',
  'united kingdom': 'united-kingdom',
  uae: 'united-arab-emirates',
  ae: 'united-arab-emirates',
  'united arab emirates': 'united-arab-emirates',
  in: 'india',
  india: 'india',
  cn: 'china',
  china: 'china',
  de: 'germany',
  germany: 'germany',
  pk: 'pakistan',
  pakistan: 'pakistan',
  tr: 'turkey',
  turkey: 'turkey',
  turkiye: 'turkey',
  vn: 'vietnam',
  vietnam: 'vietnam',
  id: 'indonesia',
  indonesia: 'indonesia',
  ca: 'canada',
  canada: 'canada',
  au: 'australia',
  australia: 'australia',
  sa: 'saudi-arabia',
  'saudi arabia': 'saudi-arabia',
  eg: 'egypt',
  egypt: 'egypt',
  ng: 'nigeria',
  nigeria: 'nigeria',
  br: 'brazil',
  brazil: 'brazil',
  mx: 'mexico',
  mexico: 'mexico',
  sg: 'singapore',
  singapore: 'singapore',
  my: 'malaysia',
  malaysia: 'malaysia',
  th: 'thailand',
  thailand: 'thailand',
  bd: 'bangladesh',
  bangladesh: 'bangladesh',
  es: 'spain',
  spain: 'spain',
  it: 'italy',
  italy: 'italy',
  fr: 'france',
  france: 'france',
  nl: 'netherlands',
  netherlands: 'netherlands',
  jp: 'japan',
  japan: 'japan',
  kr: 'south-korea',
  'south korea': 'south-korea',
};

function normalizeCountryInfo(country?: string, countryCode?: string): { label: string; slug: string } {
  // Strip any parenthetical street address or extra notes (e.g., "United States (1521 north 9th street...)")
  const raw = String(country || '')
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .replace(/\s*,.*$/, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
  const code = String(countryCode || '').trim().toLowerCase();
  const lower = raw.toLowerCase();
  if (lower && COUNTRY_NAME_TO_SLUG[lower]) {
    const slug = COUNTRY_NAME_TO_SLUG[lower];
    return { label: titleCaseFromSlug(slug), slug };
  }
  if (code && COUNTRY_NAME_TO_SLUG[code]) {
    const slug = COUNTRY_NAME_TO_SLUG[code];
    return { label: titleCaseFromSlug(slug), slug };
  }
  if (raw) {
    const slug = slugifySeoSegment(raw, 'global');
    return { label: raw, slug };
  }
  return { label: 'Global', slug: 'global' };
}

function normalizeSupplierMatchKey(raw?: string): string {
  return String(raw || '')
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const EXCLUDED_INTERNAL_SUPPLIER_IDS = new Set([
  'user-admin-root',
  'user-admin-sankalp',
]);

function isExcludedInternalSupplier(s: SeoSupplierInput): boolean {
  const role = String(s.role || '').toUpperCase();
  if (role === 'BUYER' || role === 'ADMIN' || role === 'SUPER_ADMIN') return true;
  if (EXCLUDED_INTERNAL_SUPPLIER_IDS.has(String(s.id || '').trim())) return true;
  return false;
}

export function redactPublicPiiText(raw: unknown, extraNames: string[] = []): string {
  let text = String(raw ?? '').trim();
  if (!text) return '';

  // Emails
  text = text.replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[redacted email]');
  // WhatsApp / WeChat / Telegram / Skype / Viber handles
  text = text.replace(
    /\b(?:whatsapp|wa|wechat|weixin|telegram|tg|skype|viber|signal)\s*(?:no\.?|number|id|:|#|-)?\s*[:=@]?\s*(?:\+?\d[\d\s().-]{6,}\d|@?[a-zA-Z0-9._-]{3,})/gi,
    '[contact redacted]'
  );
  // International/local phone numbers (7+ digits with separators)
  text = text.replace(/(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,4}\)?[\s.-]?)\d{3,4}[\s.-]?\d{3,4}(?:[\s.-]?\d{1,4})?\b/g, (match) => {
    const digits = match.replace(/\D/g, '');
    if (digits.length >= 7 && digits.length <= 15) return '[redacted phone]';
    return match;
  });
  // Social @handles
  text = text.replace(/(^|\s)@[a-zA-Z0-9._-]{3,}/g, '$1[redacted handle]');
  // "contact me / call me / my name is X"
  text = text.replace(
    /\b(?:contact|call|email|reach|text|message|ask for|attn:?)\s+(?:me|us|mr\.?|ms\.?|mrs\.?)?\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/g,
    '[buyer contact verified internally]'
  );
  // Explicit buyer personal names
  for (const nameRaw of extraNames) {
    const name = String(nameRaw || '').trim();
    if (name.length < 3) continue;
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    text = text.replace(new RegExp(escaped, 'gi'), 'Verified Buyer');
  }
  return text.replace(/\s{2,}/g, ' ').trim();
}

function getImageUrlForProduct(p: SeoProductInput): string {
  const first = p.image || (Array.isArray(p.images) ? p.images[0] : '') || '';
  return toSafeHttpUrl(first);
}

// ============================================================================
// Quality Gates (Publicly Exported)
// ============================================================================

export function evaluateSupplierQuality(s: SeoSupplierInput, effectiveDescription?: string): SeoQualityResult {
  const reasons: string[] = [];
  const role = String(s.role || '').toUpperCase();
  if (role === 'BUYER') reasons.push('buyer-only account');
  if (role === 'ADMIN' || role === 'SUPER_ADMIN' || EXCLUDED_INTERNAL_SUPPLIER_IDS.has(String(s.id || '').trim())) {
    reasons.push('internal admin account');
  }

  const status = String(s.status || 'ACTIVE').toUpperCase();
  if (['DRAFT', 'PENDING', 'REJECTED', 'SUSPENDED', 'DELETED', 'ARCHIVED', 'BANNED', 'INACTIVE'].includes(status)) {
    reasons.push(`status=${status.toLowerCase()}`);
  }

  const name = String(s.name || '').trim();
  if (name.length < 3 || (/^test\b/i.test(name) && name.length < 6)) reasons.push('missing/short company name');

  const desc = String(effectiveDescription !== undefined ? effectiveDescription : s.description || '').trim();
  if (desc.length < 15) reasons.push('description under 15 chars');

  const indexable = reasons.length === 0;
  return { indexable, reasons, robotsContent: indexable ? 'index, follow' : 'noindex, follow' };
}

export function evaluateProductQuality(p: SeoProductInput): SeoQualityResult {
  const reasons: string[] = [];
  const status = String(p.status || 'ACTIVE').toUpperCase();
  if (['DRAFT', 'PENDING', 'REJECTED', 'DELETED', 'ARCHIVED', 'EXPIRED', 'INACTIVE', 'UNPUBLISHED'].includes(status)) {
    reasons.push(`status=${status.toLowerCase()}`);
  }
  if (p.published === false) reasons.push('published=false');

  const name = String(p.name || '').trim();
  if (name.length < 4) reasons.push('missing/short product title');

  const desc = String(p.description || '').trim();
  if (desc.length < 15) reasons.push('description under 15 chars');

  const indexable = reasons.length === 0;
  return { indexable, reasons, robotsContent: indexable ? 'index, follow' : 'noindex, follow' };
}

export function evaluateRfqQuality(r: SeoRfqInput): SeoQualityResult {
  const reasons: string[] = [];
  const status = String(r.status || 'ACTIVE').toUpperCase();
  if (['EXPIRED', 'CLOSED', 'DRAFT', 'PENDING', 'REJECTED', 'DELETED', 'ARCHIVED', 'FULFILLED'].includes(status)) {
    reasons.push(`status=${status.toLowerCase()}`);
  }
  if (r.expiresAt) {
    const expMs = new Date(r.expiresAt).getTime();
    if (!Number.isNaN(expMs) && expMs <= Date.now()) {
      reasons.push('expired');
    }
  }
  const title = String(r.title || '').trim();
  if (title.length < 6) reasons.push('missing/short rfq title');

  const desc = String(r.description || '').trim();
  if (desc.length < 15) reasons.push('description under 15 chars');

  const indexable = reasons.length === 0;
  return { indexable, reasons, robotsContent: indexable ? 'index, follow' : 'noindex, follow' };
}

function isRfqExpired(r: SeoRfqInput): boolean {
  const status = String(r.status || '').toUpperCase();
  if (['EXPIRED', 'CLOSED', 'FULFILLED', 'ARCHIVED'].includes(status)) return true;
  if (r.expiresAt) {
    const expMs = new Date(r.expiresAt).getTime();
    if (!Number.isNaN(expMs) && expMs <= Date.now()) return true;
  }
  return false;
}

// ============================================================================
// Centralized SEO Ecosystem Class
// ============================================================================

class SeoEcosystemEngine {
  private adapter: SeoEcosystemAdapter | null = null;
  private slugRegistry: SlugRegistryState;
  private redirectRegistry: Record<string, RedirectEntry>;
  private recentEvents: RecordedSeoEvent[] = [];
  private snapshotCache: SeoSnapshot | null = null;
  private readonly pageCache = new TagInvalidatedLruCache<SsrRouteRenderResult>(800, 5 * 60 * 1000);
  private readonly sitemapCache = new TagInvalidatedLruCache<string>(120, 5 * 60 * 1000);
  private readonly indexNowQueue = new Set<string>();
  private indexNowTimer: ReturnType<typeof setTimeout> | null = null;
  private selfHealTimer: ReturnType<typeof setInterval> | null = null;
  private lastSelfHealAt: string | null = null;
  private lastIndexNowPingAt: string | null = null;
  private lastIndexNowStatus: string = 'idle';

  constructor() {
    this.slugRegistry = readJsonSafe<SlugRegistryState>(SLUG_REGISTRY_FILE, {
      suppliers: {},
      products: {},
      categories: {},
      rfqs: {},
      updatedAt: new Date().toISOString(),
    });
    this.redirectRegistry = readJsonSafe<Record<string, RedirectEntry>>(REDIRECT_REGISTRY_FILE, {});
    this.recentEvents = readJsonSafe<RecordedSeoEvent[]>(SEO_EVENTS_LOG_FILE, []);
  }

  attachDataAdapter(adapter: SeoEcosystemAdapter): void {
    this.adapter = adapter;
    this.snapshotCache = null;
    this.pageCache.clear();
    this.sitemapCache.clear();
  }

  startScheduler(): void {
    if (this.selfHealTimer) return;
    // Initial non-blocking self-heal warm-up (debounced so restarts settle first)
    setTimeout(() => {
      try {
        this.runSelfHealingAudit('startup');
      } catch (err) {
        console.warn('[SEO Ecosystem] Startup audit warning:', err instanceof Error ? err.message : err);
      }
    }, 2500);
    this.selfHealTimer = setInterval(() => {
      try {
        this.runSelfHealingAudit('hourly');
      } catch (err) {
        console.warn('[SEO Ecosystem] Hourly audit warning:', err instanceof Error ? err.message : err);
      }
    }, SELF_HEAL_INTERVAL_MS);
    if (typeof (this.selfHealTimer as { unref?: () => void }).unref === 'function') {
      (this.selfHealTimer as { unref: () => void }).unref();
    }
  }

  getIndexNowKey(): string {
    const envKey = String(process.env.INDEXNOW_KEY || '').trim();
    return /^[a-zA-Z0-9-]{8,128}$/.test(envKey) ? envKey : DEFAULT_INDEXNOW_KEY;
  }

  private ensureAutoBackupSnapshot(force: boolean = false): { created: boolean; dirName: string | null; count: number } {
    try {
      const filesToSnapshot = [
        path.resolve(process.cwd(), 'public', 'assets', 'uploads', 'registered-users.json'),
        path.resolve(process.cwd(), 'public', 'assets', 'uploads', 'rfq-market-store.json'),
        path.resolve(process.cwd(), 'public', 'assets', 'uploads', 'custom-catalog-store.json'),
        path.join(PUBLIC_DATA_DIR, 'serverListingsStore.json'),
        SLUG_REGISTRY_FILE,
        REDIRECT_REGISTRY_FILE,
      ];
      fs.mkdirSync(BACKUP_ROOT_DIR, { recursive: true });
      // Cooldown guard: avoid writing a brand-new backup snapshot on every quick server restart
      if (!force) {
        const BACKUP_COOLDOWN_MS = 10 * 60 * 1000;
        const existingSnaps = fs
          .readdirSync(BACKUP_ROOT_DIR, { withFileTypes: true })
          .filter((d) => d.isDirectory() && d.name.startsWith('snap-'))
          .map((d) => d.name)
          .sort()
          .reverse();
        if (existingSnaps.length > 0) {
          const newestPath = path.join(BACKUP_ROOT_DIR, existingSnaps[0]);
          const newestMtime = fs.statSync(newestPath).mtimeMs;
          if (Date.now() - newestMtime < BACKUP_COOLDOWN_MS) {
            return { created: false, dirName: existingSnaps[0], count: Math.min(existingSnaps.length, MAX_AUTO_BACKUPS) };
          }
        }
      }
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      const targetDir = path.join(BACKUP_ROOT_DIR, `snap-${stamp}`);
      let copied = 0;
      for (const src of filesToSnapshot) {
        if (!fs.existsSync(src)) continue;
        if (copied === 0) fs.mkdirSync(targetDir, { recursive: true });
        const dest = path.join(targetDir, path.basename(src));
        const content = fs.readFileSync(src, 'utf8');
        atomicWriteFileLockedSync(dest, content);
        copied += 1;
      }
      // Rotate: keep only latest MAX_AUTO_BACKUPS timestamped directories
      const allSnaps = fs
        .readdirSync(BACKUP_ROOT_DIR, { withFileTypes: true })
        .filter((d) => d.isDirectory() && d.name.startsWith('snap-'))
        .map((d) => d.name)
        .sort()
        .reverse();
      for (const oldName of allSnaps.slice(MAX_AUTO_BACKUPS)) {
        const oldFull = path.resolve(BACKUP_ROOT_DIR, oldName);
        if (oldFull.startsWith(BACKUP_ROOT_DIR + path.sep)) {
          fs.rmSync(oldFull, { recursive: true, force: true });
        }
      }
      return { created: copied > 0, dirName: copied > 0 ? path.basename(targetDir) : null, count: Math.min(allSnaps.length, MAX_AUTO_BACKUPS) };
    } catch (err) {
      console.warn('[SEO Ecosystem] Auto-backup warning:', err instanceof Error ? err.message : err);
      return { created: false, dirName: null, count: this.listBackupCount().count };
    }
  }

  private listBackupCount(): { count: number; latestAt: string | null } {
    try {
      if (!fs.existsSync(BACKUP_ROOT_DIR)) return { count: 0, latestAt: null };
      const allSnaps = fs
        .readdirSync(BACKUP_ROOT_DIR, { withFileTypes: true })
        .filter((d) => d.isDirectory() && d.name.startsWith('snap-'))
        .map((d) => d.name)
        .sort()
        .reverse();
      const latest = allSnaps[0] ? allSnaps[0].replace(/^snap-/, '') : null;
      return { count: allSnaps.length, latestAt: latest };
    } catch {
      return { count: 0, latestAt: null };
    }
  }

  normalizeRoutePath(rawPath: string): string {
    const withoutQuery = String(rawPath || '/').split('?')[0].split('#')[0] || '/';
    let decoded = withoutQuery;
    try {
      decoded = decodeURIComponent(withoutQuery);
    } catch {
      decoded = withoutQuery;
    }
    let normalized = decoded.replace(/\/{2,}/g, '/');
    if (!normalized.startsWith('/')) normalized = `/${normalized}`;
    if (normalized.length > 1 && normalized.endsWith('/')) {
      normalized = normalized.slice(0, -1);
    }
    return normalized;
  }

  private persistSlugRegistry(): void {
    this.slugRegistry.updatedAt = new Date().toISOString();
    try {
      atomicWriteJsonLockedSync(SLUG_REGISTRY_FILE, this.slugRegistry);
    } catch (err) {
      console.warn('[SEO Ecosystem] Could not persist slug registry:', err instanceof Error ? err.message : err);
    }
  }

  private persistRedirectRegistry(): void {
    try {
      atomicWriteJsonLockedSync(REDIRECT_REGISTRY_FILE, this.redirectRegistry);
    } catch (err) {
      console.warn('[SEO Ecosystem] Could not persist redirect registry:', err instanceof Error ? err.message : err);
    }
  }

  private persistRecentEvents(): void {
    try {
      atomicWriteJsonLockedSync(SEO_EVENTS_LOG_FILE, this.recentEvents.slice(0, 120));
    } catch (err) {
      console.warn('[SEO Ecosystem] Could not persist events log:', err instanceof Error ? err.message : err);
    }
  }

  private recordRedirectSingleHop(fromPathRaw: string, toPathRaw: string, entityType: SeoEntityType, entityId?: string): void {
    const fromPath = this.normalizeRoutePath(fromPathRaw);
    const toPath = this.normalizeRoutePath(toPathRaw);
    if (!fromPath || !toPath || fromPath === toPath) return;
    if (!toSafeRelativePath(toPath)) return;

    // Resolve target to avoid chains (A -> B -> C becomes A -> C, B -> C)
    let finalTarget = toPath;
    const seen = new Set<string>([fromPath]);
    while (this.redirectRegistry[finalTarget] && !seen.has(this.redirectRegistry[finalTarget].toPath)) {
      seen.add(finalTarget);
      finalTarget = this.redirectRegistry[finalTarget].toPath;
    }
    if (finalTarget === fromPath) return;

    const now = new Date().toISOString();
    // Collapse any existing redirects pointing to fromPath
    for (const [k, entry] of Object.entries(this.redirectRegistry)) {
      if (this.normalizeRoutePath(entry.toPath) === fromPath && k !== finalTarget) {
        this.redirectRegistry[k] = { ...entry, toPath: finalTarget, updatedAt: now };
      }
    }
    // Remove reverse loop if target previously redirected back here
    if (this.redirectRegistry[finalTarget]?.toPath === fromPath) {
      delete this.redirectRegistry[finalTarget];
    }

    this.redirectRegistry[fromPath] = { fromPath, toPath: finalTarget, entityType, entityId, updatedAt: now };
    this.persistRedirectRegistry();
  }

  resolveRedirectTarget(rawPath: string): string | null {
    const normalized = this.normalizeRoutePath(rawPath);
    const direct = this.redirectRegistry[normalized] || this.redirectRegistry[normalized.toLowerCase()];
    if (!direct) return null;

    // Guarantee single-hop even if disk file was hand-edited
    let target = this.normalizeRoutePath(direct.toPath);
    const seen = new Set<string>([normalized]);
    while (this.redirectRegistry[target] && !seen.has(this.redirectRegistry[target].toPath)) {
      seen.add(target);
      target = this.normalizeRoutePath(this.redirectRegistry[target].toPath);
    }
    if (!toSafeRelativePath(target) || target === normalized) return null;
    return target;
  }

  private allocateCollisionSafeSlug(
    bucket: keyof Omit<SlugRegistryState, 'updatedAt'>,
    entityId: string,
    preferredRaw: string,
    usedSlugs: Set<string>,
    entityType: SeoEntityType,
    pathPrefix: string
  ): { slug: string; changed: boolean } {
    const base = slugifySeoSegment(preferredRaw, slugifySeoSegment(entityId, 'item'));
    const previousSlug = this.slugRegistry[bucket][entityId];
    let candidate = base;
    if (usedSlugs.has(candidate)) {
      const idTail = slugifySeoSegment(entityId.slice(-6), 'id');
      candidate = `${base}-${idTail}`;
      let suffix = 2;
      while (usedSlugs.has(candidate)) {
        candidate = `${base}-${idTail}-${suffix}`;
        suffix += 1;
      }
    }
    usedSlugs.add(candidate);
    let changed = false;
    if (previousSlug && previousSlug !== candidate) {
      this.recordRedirectSingleHop(`${pathPrefix}/${previousSlug}`, `${pathPrefix}/${candidate}`, entityType, entityId);
      changed = true;
    }
    if (this.slugRegistry[bucket][entityId] !== candidate) {
      this.slugRegistry[bucket][entityId] = candidate;
      changed = true;
    }
    return { slug: candidate, changed };
  }

  getSnapshot(forceRebuild = false): SeoSnapshot {
    if (!forceRebuild && this.snapshotCache) return this.snapshotCache;

    const raw = this.adapter
      ? this.adapter.getData()
      : { suppliers: [], products: [], categories: [], rfqs: [], blogs: [] };

    let registryDirty = false;
    const usedSupplierSlugs = new Set<string>();
    const usedProductSlugs = new Set<string>();
    const usedCategorySlugs = new Set<string>();
    const usedRfqSlugs = new Set<string>();

    const suppliers: IndexedSupplier[] = [];
    const supplierBySlug = new Map<string, IndexedSupplier>();
    const supplierById = new Map<string, IndexedSupplier>();

    const rawProducts = (raw.products || []).filter((p) => p && p.id);

    for (const s of raw.suppliers || []) {
      if (!s || !s.id) continue;
      if (isExcludedInternalSupplier(s)) continue;
      const alloc = this.allocateCollisionSafeSlug(
        'suppliers',
        s.id,
        s.slug || s.name || s.id,
        usedSupplierSlugs,
        'SUPPLIER',
        '/company'
      );
      if (alloc.changed) registryDirty = true;
      const country = normalizeCountryInfo(s.country, s.countryCode);

      // Find real products linked to this supplier via ID, slug, or normalized company name
      const supMatchKey = normalizeSupplierMatchKey(s.name);
      const linkedRawProducts = rawProducts.filter((p) => {
        if (p.supplierId && String(p.supplierId) === String(s.id)) return true;
        if (p.supplierSlug && String(p.supplierSlug).toLowerCase() === alloc.slug.toLowerCase()) return true;
        const pSupKey = normalizeSupplierMatchKey(p.supplierName);
        if (pSupKey && supMatchKey && (pSupKey === supMatchKey || supMatchKey.startsWith(pSupKey) || pSupKey.startsWith(supMatchKey))) {
          return true;
        }
        return false;
      });

      const derivedCats = Array.from(
        new Set(
          [
            ...(s.category ? [s.category] : []),
            ...(Array.isArray(s.productCategories) ? s.productCategories : []),
            ...linkedRawProducts.map((p) => String(p.category || '').trim()).filter(Boolean),
          ].filter(Boolean)
        )
      );

      const manualDesc = String(s.description || '').trim();
      let publicDescription = manualDesc;
      let hasAutoDescription = false;

      // Deterministic factual catalog overview ONLY when manual description is blank
      if (publicDescription.length < 15 && s.name && String(s.name).trim().length >= 3) {
        const typeLabel = s.businessType ? String(s.businessType).trim() : 'B2B supplier';
        const locLabel = country.label && country.label !== 'Global' ? `based in ${country.label}` : 'serving global wholesale buyers';
        const parts: string[] = [`${String(s.name).trim()} is a ${typeLabel} ${locLabel} listed on Trade Heaven.`];
        if (derivedCats.length > 0) {
          parts.push(`Listed catalog categories include ${derivedCats.slice(0, 4).join(', ')}.`);
        }
        if (linkedRawProducts.length > 0) {
          const prodHighlights = linkedRawProducts.slice(0, 3).map((p) => {
            const moqTxt = p.moq ? ` (MOQ: ${p.moq}${p.unit ? ` ${p.unit}` : ''})` : '';
            return `${String(p.name).trim()}${moqTxt}`;
          });
          parts.push(`Active wholesale listings include: ${prodHighlights.join('; ')}.`);
        } else {
          parts.push('Buyers can submit wholesale inquiries and request verified quotes through the Trade Heaven RFQ platform.');
        }
        publicDescription = parts.join(' ');
        hasAutoDescription = true;
      }

      const indexed: IndexedSupplier = {
        ...s,
        slug: alloc.slug,
        canonicalPath: `/company/${alloc.slug}`,
        country: country.label,
        countrySlug: country.slug,
        category: s.category || derivedCats[0],
        productCategories: derivedCats.length > 0 ? derivedCats : undefined,
        publicDescription,
        hasAutoDescription,
        linkedProductCount: linkedRawProducts.length,
        quality: evaluateSupplierQuality({ ...s, country: country.label }, publicDescription),
        lastmod: toIsoLastmod(s.updatedAt),
      };
      suppliers.push(indexed);
      supplierBySlug.set(indexed.slug, indexed);
      supplierById.set(indexed.id, indexed);
    }

    const products: IndexedProduct[] = [];
    const productBySlug = new Map<string, IndexedProduct>();
    const productById = new Map<string, IndexedProduct>();

    for (const p of rawProducts) {
      if (!p || !p.id) continue;
      const alloc = this.allocateCollisionSafeSlug(
        'products',
        p.id,
        p.slug || p.name || p.id,
        usedProductSlugs,
        'PRODUCT',
        '/product'
      );
      if (alloc.changed) registryDirty = true;
      const pSupKey = normalizeSupplierMatchKey(p.supplierName);
      const linkedSupplier =
        (p.supplierId ? supplierById.get(p.supplierId) : undefined) ||
        (pSupKey
          ? suppliers.find((s) => {
              const sk = normalizeSupplierMatchKey(s.name);
              return sk && (sk === pSupKey || sk.startsWith(pSupKey) || pSupKey.startsWith(sk));
            })
          : undefined);
      const catName = String(p.category || 'General Trade').trim() || 'General Trade';
      const catSlug = slugifySeoSegment(catName, 'general-trade');
      const originInfo = normalizeCountryInfo(p.originCountry || linkedSupplier?.country);
      const indexed: IndexedProduct = {
        ...p,
        slug: alloc.slug,
        canonicalPath: `/product/${alloc.slug}`,
        category: catName,
        categorySlug: catSlug,
        supplierId: p.supplierId || linkedSupplier?.id,
        supplierName: p.supplierName || linkedSupplier?.name,
        supplierSlug: p.supplierSlug || linkedSupplier?.slug,
        originCountry: originInfo.label !== 'Global' ? originInfo.label : undefined,
        quality: evaluateProductQuality(p),
        lastmod: toIsoLastmod(p.updatedAt || p.createdAt),
      };
      products.push(indexed);
      productBySlug.set(indexed.slug, indexed);
      productById.set(indexed.id, indexed);
    }

    // Build RFQs with strict zero-PII public fields
    const rfqs: IndexedRfq[] = [];
    const rfqBySlug = new Map<string, IndexedRfq>();
    const rfqById = new Map<string, IndexedRfq>();

    for (const r of raw.rfqs || []) {
      if (!r || !r.id) continue;
      const alloc = this.allocateCollisionSafeSlug(
        'rfqs',
        r.id,
        r.slug || r.title || r.id,
        usedRfqSlugs,
        'RFQ',
        '/rfq'
      );
      if (alloc.changed) registryDirty = true;
      const extraNames = [r.buyerName || '', r.buyerCompany || ''].filter(Boolean);
      const publicTitle = redactPublicPiiText(r.title, extraNames) || 'Verified B2B Trade Requirement';
      const publicDescription = redactPublicPiiText(r.description, extraNames);
      const country = normalizeCountryInfo(r.country, r.countryCode);
      const catName = String(r.category || 'General Sourcing').trim() || 'General Sourcing';
      const catSlug = slugifySeoSegment(catName, 'general-sourcing');
      const expired = isRfqExpired(r);
      const indexed: IndexedRfq = {
        ...r,
        // Scrub direct PII on the indexed public projection
        buyerName: undefined,
        buyerEmail: undefined,
        buyerPhone: undefined,
        buyerCompany: undefined,
        slug: alloc.slug,
        canonicalPath: `/rfq/${alloc.slug}`,
        category: catName,
        categorySlug: catSlug,
        country: country.label,
        countrySlug: country.slug,
        publicTitle,
        publicDescription,
        expired,
        quality: evaluateRfqQuality(r),
        lastmod: toIsoLastmod(r.updatedAt || r.createdAt),
      };
      rfqs.push(indexed);
      rfqBySlug.set(indexed.slug, indexed);
      rfqById.set(indexed.id, indexed);
    }

    // Categories (seed + discovered from products/rfqs/suppliers)
    const categorySeedMap = new Map<string, SeoCategoryInput>();
    for (const c of raw.categories || []) {
      if (!c || !c.name) continue;
      const slug = slugifySeoSegment(c.slug || c.name, 'category');
      categorySeedMap.set(slug, { ...c, id: c.id || slug, slug });
    }
    for (const p of products) {
      if (!categorySeedMap.has(p.categorySlug)) {
        categorySeedMap.set(p.categorySlug, {
          id: p.categorySlug,
          slug: p.categorySlug,
          name: p.category || titleCaseFromSlug(p.categorySlug),
          updatedAt: p.lastmod,
        });
      }
    }
    for (const r of rfqs) {
      if (!categorySeedMap.has(r.categorySlug)) {
        categorySeedMap.set(r.categorySlug, {
          id: r.categorySlug,
          slug: r.categorySlug,
          name: r.category || titleCaseFromSlug(r.categorySlug),
          updatedAt: r.lastmod,
        });
      }
    }

    const categories: IndexedCategory[] = [];
    const categoryBySlug = new Map<string, IndexedCategory>();
    for (const c of categorySeedMap.values()) {
      const alloc = this.allocateCollisionSafeSlug(
        'categories',
        c.id,
        c.slug || c.name,
        usedCategorySlugs,
        'CATEGORY',
        '/category'
      );
      if (alloc.changed) registryDirty = true;
      const prodCount = products.filter((p) => p.quality.indexable && p.categorySlug === alloc.slug).length;
      const supCount = suppliers.filter(
        (s) =>
          s.quality.indexable &&
          (slugifySeoSegment(s.category || '', '') === alloc.slug ||
            (s.productCategories || []).some((pc) => slugifySeoSegment(pc, '') === alloc.slug))
      ).length;
      const rfqCount = rfqs.filter((r) => r.quality.indexable && r.categorySlug === alloc.slug).length;
      const hasContent = prodCount + supCount + rfqCount > 0 || String(c.description || '').trim().length >= 15;
      const quality: SeoQualityResult = hasContent
        ? { indexable: true, reasons: [], robotsContent: 'index, follow' }
        : { indexable: false, reasons: ['empty category'], robotsContent: 'noindex, follow' };
      const indexed: IndexedCategory = {
        ...c,
        slug: alloc.slug,
        canonicalPath: `/category/${alloc.slug}`,
        productCount: prodCount,
        supplierCount: supCount,
        rfqCount,
        quality,
        lastmod: toIsoLastmod(c.updatedAt),
      };
      categories.push(indexed);
      categoryBySlug.set(indexed.slug, indexed);
    }

    // Blogs
    const blogs = (raw.blogs || [])
      .filter((b) => b && b.slug && b.title)
      .map((b) => {
        const cleanSlug = slugifySeoSegment(b.slug, 'article');
        const indexable = b.published !== false && b.title.trim().length >= 5;
        return {
          ...b,
          slug: cleanSlug,
          canonicalPath: `/blog/${cleanSlug}`,
          lastmod: toIsoLastmod(b.updatedAt),
          quality: {
            indexable,
            reasons: indexable ? [] : ['unpublished blog'],
            robotsContent: (indexable ? 'index, follow' : 'noindex, follow') as 'index, follow' | 'noindex, follow',
          },
        };
      });

    // Programmatic Hubs: /suppliers/[topic]/[country], /rfq/[category], /rfq/[category]/[country]
    const supplierHubAccum = new Map<string, { topic: string; topicSlug: string; country: string; countrySlug: string; paths: Set<string>; lastmod: string }>();
    const addSupplierHubHit = (topicLabel: string, countryLabel: string, countrySlug: string, itemPath: string, lastmod: string) => {
      const topicClean = String(topicLabel || '').trim();
      if (!topicClean || topicClean.length < 3 || !countrySlug || countrySlug === 'global') return;
      const topicSlug = slugifySeoSegment(topicClean, '');
      if (!topicSlug) return;
      const key = `${topicSlug}::${countrySlug}`;
      const existing = supplierHubAccum.get(key);
      if (existing) {
        existing.paths.add(itemPath);
        if (lastmod > existing.lastmod) existing.lastmod = lastmod;
      } else {
        supplierHubAccum.set(key, {
          topic: topicClean,
          topicSlug,
          country: countryLabel || titleCaseFromSlug(countrySlug),
          countrySlug,
          paths: new Set([itemPath]),
          lastmod,
        });
      }
    };

    for (const s of suppliers) {
      if (!s.quality.indexable) continue;
      if (s.category) addSupplierHubHit(s.category, s.country || 'Global', s.countrySlug, s.canonicalPath, s.lastmod);
      for (const pc of s.productCategories || []) {
        addSupplierHubHit(pc, s.country || 'Global', s.countrySlug, s.canonicalPath, s.lastmod);
      }
      if (!s.category && (!s.productCategories || s.productCategories.length === 0) && s.countrySlug && s.countrySlug !== 'global') {
        addSupplierHubHit('Wholesale Trade', s.country || 'Global', s.countrySlug, s.canonicalPath, s.lastmod);
      }
    }
    for (const p of products) {
      if (!p.quality.indexable) continue;
      const country = normalizeCountryInfo(p.originCountry);
      if (p.category) addSupplierHubHit(p.category, country.label, country.slug, p.canonicalPath, p.lastmod);
      if (p.name) {
        // Key commodity token hub (e.g., "mango", "aviation-fuel")
        const nameLower = p.name.toLowerCase();
        if (/\bmango(es)?\b/.test(nameLower)) addSupplierHubHit('Mango', country.label, country.slug, p.canonicalPath, p.lastmod);
        if (/\baviation|jet\s*a-?1\b/.test(nameLower)) addSupplierHubHit('Aviation Fuel', country.label, country.slug, p.canonicalPath, p.lastmod);
      }
    }

    const supplierHubs: IndexedHub[] = [];
    const supplierHubByPath = new Map<string, IndexedHub>();
    for (const h of supplierHubAccum.values()) {
      const hubPath = `/suppliers/${h.topicSlug}/${h.countrySlug}`;
      const itemPaths = Array.from(h.paths);
      const hub: IndexedHub = {
        path: hubPath,
        title: `Verified ${h.topic} Suppliers in ${h.country} | Trade Heaven`,
        h1: `Verified ${h.topic} Suppliers in ${h.country}`,
        description: `Browse ${itemPaths.length} verified ${h.topic} suppliers, exporters, and wholesale listings in ${h.country} on Trade Heaven.`,
        hubType: 'SUPPLIERS_TOPIC_COUNTRY',
        topic: h.topic,
        topicSlug: h.topicSlug,
        country: h.country,
        countrySlug: h.countrySlug,
        itemCount: itemPaths.length,
        lastmod: h.lastmod,
        quality: {
          indexable: itemPaths.length > 0,
          reasons: itemPaths.length > 0 ? [] : ['empty hub'],
          robotsContent: itemPaths.length > 0 ? 'index, follow' : 'noindex, follow',
        },
        itemPaths,
      };
      supplierHubs.push(hub);
      supplierHubByPath.set(hubPath, hub);
    }

    const rfqCatAccum = new Map<string, { cat: string; catSlug: string; paths: Set<string>; lastmod: string }>();
    const rfqCountryAccum = new Map<string, { cat: string; catSlug: string; country: string; countrySlug: string; paths: Set<string>; lastmod: string }>();
    for (const r of rfqs) {
      if (!r.quality.indexable) continue;
      const existingCat = rfqCatAccum.get(r.categorySlug);
      if (existingCat) {
        existingCat.paths.add(r.canonicalPath);
        if (r.lastmod > existingCat.lastmod) existingCat.lastmod = r.lastmod;
      } else {
        rfqCatAccum.set(r.categorySlug, {
          cat: r.category || titleCaseFromSlug(r.categorySlug),
          catSlug: r.categorySlug,
          paths: new Set([r.canonicalPath]),
          lastmod: r.lastmod,
        });
      }
      if (r.countrySlug && r.countrySlug !== 'global') {
        const key = `${r.categorySlug}::${r.countrySlug}`;
        const existingCountry = rfqCountryAccum.get(key);
        if (existingCountry) {
          existingCountry.paths.add(r.canonicalPath);
          if (r.lastmod > existingCountry.lastmod) existingCountry.lastmod = r.lastmod;
        } else {
          rfqCountryAccum.set(key, {
            cat: r.category || titleCaseFromSlug(r.categorySlug),
            catSlug: r.categorySlug,
            country: r.country || titleCaseFromSlug(r.countrySlug),
            countrySlug: r.countrySlug,
            paths: new Set([r.canonicalPath]),
            lastmod: r.lastmod,
          });
        }
      }
    }

    const rfqCategoryHubs: IndexedHub[] = [];
    const rfqCategoryHubByPath = new Map<string, IndexedHub>();
    for (const h of rfqCatAccum.values()) {
      const hubPath = `/rfq/${h.catSlug}`;
      const itemPaths = Array.from(h.paths);
      const hub: IndexedHub = {
        path: hubPath,
        title: `${h.cat} Buyer RFQs & Bulk Leads | Trade Heaven`,
        h1: `${h.cat} Buyer RFQs`,
        description: `Explore ${itemPaths.length} active verified buyer RFQs and sourcing requirements for ${h.cat} on Trade Heaven.`,
        hubType: 'RFQ_CATEGORY',
        topic: h.cat,
        topicSlug: h.catSlug,
        itemCount: itemPaths.length,
        lastmod: h.lastmod,
        quality: { indexable: true, reasons: [], robotsContent: 'index, follow' },
        itemPaths,
      };
      rfqCategoryHubs.push(hub);
      rfqCategoryHubByPath.set(hubPath, hub);
    }

    const rfqCountryHubs: IndexedHub[] = [];
    const rfqCountryHubByPath = new Map<string, IndexedHub>();
    for (const h of rfqCountryAccum.values()) {
      const hubPath = `/rfq/${h.catSlug}/${h.countrySlug}`;
      const itemPaths = Array.from(h.paths);
      const hub: IndexedHub = {
        path: hubPath,
        title: `${h.cat} Buyer RFQs in ${h.country} | Trade Heaven`,
        h1: `${h.cat} Buyer RFQs in ${h.country}`,
        description: `Quote ${itemPaths.length} verified ${h.cat} buyer sourcing requests from ${h.country} on Trade Heaven.`,
        hubType: 'RFQ_CATEGORY_COUNTRY',
        topic: h.cat,
        topicSlug: h.catSlug,
        country: h.country,
        countrySlug: h.countrySlug,
        itemCount: itemPaths.length,
        lastmod: h.lastmod,
        quality: { indexable: true, reasons: [], robotsContent: 'index, follow' },
        itemPaths,
      };
      rfqCountryHubs.push(hub);
      rfqCountryHubByPath.set(hubPath, hub);
    }

    if (registryDirty) {
      this.persistSlugRegistry();
    }

    const snapshot: SeoSnapshot = {
      builtAt: new Date().toISOString(),
      suppliers,
      products,
      categories,
      rfqs,
      blogs,
      supplierHubs,
      rfqCategoryHubs,
      rfqCountryHubs,
      supplierBySlug,
      supplierById,
      productBySlug,
      productById,
      categoryBySlug,
      rfqBySlug,
      rfqById,
      supplierHubByPath,
      rfqCategoryHubByPath,
      rfqCountryHubByPath,
    };
    this.snapshotCache = snapshot;
    return snapshot;
  }

  // ==========================================================================
  // Event-Driven Lifecycle Hook
  // ==========================================================================

  emitSeoEvent(payload: SeoEventPayload): void {
    const eventType = payload.type || payload.event || 'ENTITY_UPDATED';
    const entityId = String(payload.entityId || payload.id || 'unknown');
    const entityType = payload.entityType;
    const now = payload.timestamp || new Date().toISOString();

    const oldPath = payload.oldPath || (payload.oldSlug ? this.prefixForEntity(entityType, payload.oldSlug) : undefined);
    const newPath = payload.newPath || (payload.newSlug ? this.prefixForEntity(entityType, payload.newSlug) : undefined);

    if (oldPath && newPath && oldPath !== newPath) {
      this.recordRedirectSingleHop(oldPath, newPath, entityType, entityId);
    }

    // Tag-based invalidation
    const tags = new Set<string>(['sitemaps', 'hubs', `type:${entityType}`, `entity:${entityType}:${entityId}`]);
    if (oldPath) tags.add(`path:${this.normalizeRoutePath(oldPath)}`);
    if (newPath) tags.add(`path:${this.normalizeRoutePath(newPath)}`);
    this.pageCache.invalidateByTags(Array.from(tags));
    this.sitemapCache.clear();
    this.snapshotCache = null;

    // Record audit event
    this.recentEvents.unshift({
      type: eventType,
      entityType,
      entityId,
      oldPath,
      newPath,
      reason: payload.reason,
      actor: payload.actor,
      timestamp: now,
    });
    if (this.recentEvents.length > 120) this.recentEvents = this.recentEvents.slice(0, 120);
    this.persistRecentEvents();

    // Queue debounced IndexNow ping (never Google's deprecated /ping)
    if (newPath && eventType !== 'ENTITY_DELETED') {
      this.queueIndexNowUrl(`${CANONICAL_ORIGIN}${this.normalizeRoutePath(newPath)}`);
    }
    if (oldPath) {
      this.queueIndexNowUrl(`${CANONICAL_ORIGIN}${this.normalizeRoutePath(oldPath)}`);
    }
    this.queueIndexNowUrl(`${CANONICAL_ORIGIN}/sitemap.xml`);
  }

  private prefixForEntity(entityType: SeoEntityType, slug: string): string {
    const clean = slugifySeoSegment(slug, 'item');
    switch (entityType) {
      case 'SUPPLIER':
        return `/company/${clean}`;
      case 'PRODUCT':
        return `/product/${clean}`;
      case 'CATEGORY':
        return `/category/${clean}`;
      case 'RFQ':
        return `/rfq/${clean}`;
      case 'BLOG':
        return `/blog/${clean}`;
      default:
        return `/${clean}`;
    }
  }

  private queueIndexNowUrl(url: string): void {
    this.indexNowQueue.add(url);
    if (this.indexNowTimer) clearTimeout(this.indexNowTimer);
    this.indexNowTimer = setTimeout(() => {
      void this.flushIndexNowQueue();
    }, INDEXNOW_DEBOUNCE_MS);
    if (typeof (this.indexNowTimer as { unref?: () => void }).unref === 'function') {
      (this.indexNowTimer as { unref: () => void }).unref();
    }
  }

  private async flushIndexNowQueue(): Promise<void> {
    if (this.indexNowQueue.size === 0) return;
    const urls = Array.from(this.indexNowQueue).slice(0, 10000);
    this.indexNowQueue.clear();
    const key = this.getIndexNowKey();
    const payload = JSON.stringify({
      host: 'tradeheaven.net',
      key,
      keyLocation: `${CANONICAL_ORIGIN}/${key}.txt`,
      urlList: urls,
    });
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const response = await fetch('https://api.indexnow.org/indexnow', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json; charset=utf-8' },
          body: payload,
          signal: AbortSignal.timeout(6000),
        });
        this.lastIndexNowPingAt = new Date().toISOString();
        this.lastIndexNowStatus = `HTTP ${response.status} (${urls.length} URL${urls.length === 1 ? '' : 's'})`;
        if (response.status >= 200 && response.status < 300) return;
        if (response.status === 202) return;
        if (response.status < 500 || attempt === 2) return;
      } catch (err) {
        this.lastIndexNowPingAt = new Date().toISOString();
        const msg = err instanceof Error ? err.message : 'network error';
        this.lastIndexNowStatus = `error: ${msg}`;
        if (attempt === 2) {
          console.warn('[SEO Ecosystem] IndexNow push warning:', msg);
          return;
        }
      }
      await new Promise((r) => setTimeout(r, 800));
    }
  }

  // ==========================================================================
  // Dynamic On-The-Fly Paginated XML Sitemaps (45,000 URL split)
  // ==========================================================================

  private buildUrlsetXml(entries: Array<{ loc: string; lastmod: string; changefreq?: string; priority?: string; imageUrl?: string; imageTitle?: string }>): string {
    const hasImages = entries.some((e) => Boolean(e.imageUrl));
    const ns = hasImages
      ? 'xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"'
      : 'xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"';
    const body = entries
      .map((e) => {
        const imgTag =
          e.imageUrl
            ? `\n    <image:image><image:loc>${escapeHtmlAndXml(e.imageUrl)}</image:loc>${
                e.imageTitle ? `<image:title>${escapeHtmlAndXml(e.imageTitle)}</image:title>` : ''
              }</image:image>`
            : '';
        return `  <url>\n    <loc>${escapeHtmlAndXml(e.loc)}</loc>\n    <lastmod>${escapeHtmlAndXml(toIsoLastmod(e.lastmod))}</lastmod>${
          e.changefreq ? `\n    <changefreq>${escapeHtmlAndXml(e.changefreq)}</changefreq>` : ''
        }${e.priority ? `\n    <priority>${escapeHtmlAndXml(e.priority)}</priority>` : ''}${imgTag}\n  </url>`;
      })
      .join('\n');
    return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset ${ns}>\n${body}\n</urlset>\n`;
  }

  private buildSitemapIndexXml(items: Array<{ loc: string; lastmod: string }>): string {
    const body = items
      .map(
        (item) =>
          `  <sitemap>\n    <loc>${escapeHtmlAndXml(item.loc)}</loc>\n    <lastmod>${escapeHtmlAndXml(toIsoLastmod(item.lastmod))}</lastmod>\n  </sitemap>`
      )
      .join('\n');
    return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</sitemapindex>\n`;
  }

  private paginatedEntries<T>(items: T[], page: number): T[] {
    const start = (page - 1) * MAX_SITEMAP_URLS;
    return items.slice(start, start + MAX_SITEMAP_URLS);
  }

  private pageCount(total: number): number {
    return Math.max(1, Math.ceil(total / MAX_SITEMAP_URLS));
  }

  getSitemapXml(rawPath: string): string | null {
    const cleanPath = this.normalizeRoutePath(rawPath).toLowerCase();
    const cached = this.sitemapCache.get(cleanPath);
    if (cached) return cached;

    const xml = this.renderSitemapXml(cleanPath);
    if (xml) this.sitemapCache.set(cleanPath, xml, ['sitemaps']);
    return xml;
  }

  renderSitemapXml(rawPath: string): string | null {
    const cleanPath = this.normalizeRoutePath(rawPath).toLowerCase();
    const snap = this.getSnapshot();
    const nowIso = snap.builtAt;

    const indexableCategories = snap.categories.filter((c) => c.quality.indexable);
    const indexableCompanies = snap.suppliers.filter((s) => s.quality.indexable);
    const indexableProducts = snap.products.filter((p) => p.quality.indexable);
    const indexableRfqs = snap.rfqs.filter((r) => r.quality.indexable);
    const indexableSupplierHubs = snap.supplierHubs.filter((h) => h.quality.indexable);
    const indexableRfqHubs = [...snap.rfqCategoryHubs, ...snap.rfqCountryHubs].filter((h) => h.quality.indexable);

    if (cleanPath === '/sitemap.xml') {
      const children: Array<{ loc: string; lastmod: string }> = [
        { loc: `${CANONICAL_ORIGIN}/sitemap-core.xml`, lastmod: nowIso },
        { loc: `${CANONICAL_ORIGIN}/image-sitemap.xml`, lastmod: nowIso },
      ];
      const pushPaged = (baseName: string, total: number) => {
        const pages = this.pageCount(total);
        if (pages === 1) {
          children.push({ loc: `${CANONICAL_ORIGIN}/${baseName}.xml`, lastmod: nowIso });
        } else {
          for (let i = 1; i <= pages; i += 1) {
            children.push({ loc: `${CANONICAL_ORIGIN}/${baseName}-${i}.xml`, lastmod: nowIso });
          }
        }
      };
      pushPaged('sitemap-categories', indexableCategories.length);
      pushPaged('sitemap-companies', indexableCompanies.length);
      pushPaged('sitemap-products', indexableProducts.length);
      pushPaged('sitemap-suppliers-by-country', indexableSupplierHubs.length);
      pushPaged('sitemap-rfqs', indexableRfqs.length + indexableRfqHubs.length);
      return this.buildSitemapIndexXml(children);
    }

    if (cleanPath === '/sitemap-core.xml') {
      const coreUrls = [
        { loc: `${CANONICAL_ORIGIN}/`, lastmod: nowIso, changefreq: 'daily', priority: '1.0' },
        { loc: `${CANONICAL_ORIGIN}/shop`, lastmod: nowIso, changefreq: 'daily', priority: '0.9' },
        { loc: `${CANONICAL_ORIGIN}/en590-diesel-10ppm-jet-fuel-a1-icumsa-45-sugar`, lastmod: nowIso, changefreq: 'daily', priority: '0.9' },
        { loc: `${CANONICAL_ORIGIN}/rfq`, lastmod: nowIso, changefreq: 'hourly', priority: '0.9' },
        { loc: `${CANONICAL_ORIGIN}/rfqs`, lastmod: nowIso, changefreq: 'hourly', priority: '0.8' },
        { loc: `${CANONICAL_ORIGIN}/blog`, lastmod: nowIso, changefreq: 'daily', priority: '0.8' },
        { loc: `${CANONICAL_ORIGIN}/about`, lastmod: nowIso, changefreq: 'monthly', priority: '0.6' },
        { loc: `${CANONICAL_ORIGIN}/contact`, lastmod: nowIso, changefreq: 'monthly', priority: '0.6' },
        ...snap.blogs
          .filter((b) => b.quality.indexable)
          .map((b) => ({ loc: `${CANONICAL_ORIGIN}${b.canonicalPath}`, lastmod: b.lastmod, changefreq: 'weekly', priority: '0.7' })),
      ];
      return this.buildUrlsetXml(coreUrls);
    }

    if (cleanPath === '/image-sitemap.xml') {
      const imageEntries = indexableProducts
        .map((p) => ({ p, img: getImageUrlForProduct(p) }))
        .filter((x) => Boolean(x.img))
        .slice(0, MAX_SITEMAP_URLS)
        .map(({ p, img }) => ({
          loc: `${CANONICAL_ORIGIN}${p.canonicalPath}`,
          lastmod: p.lastmod,
          imageUrl: img,
          imageTitle: p.name,
        }));
      return this.buildUrlsetXml(imageEntries);
    }

    const matchPaged = (baseName: string): number | null => {
      if (cleanPath === `/${baseName}.xml`) return 1;
      const m = cleanPath.match(new RegExp(`^/${baseName}-(\\d+)\\.xml$`));
      if (!m) return null;
      const n = Number.parseInt(m[1], 10);
      return Number.isFinite(n) && n >= 1 ? n : null;
    };

    const catPage = matchPaged('sitemap-categories');
    if (catPage) {
      const slice = this.paginatedEntries(indexableCategories, catPage);
      return this.buildUrlsetXml(
        slice.map((c) => ({
          loc: `${CANONICAL_ORIGIN}${c.canonicalPath}`,
          lastmod: c.lastmod,
          changefreq: 'daily',
          priority: '0.8',
        }))
      );
    }

    const compPage = matchPaged('sitemap-companies');
    if (compPage) {
      const slice = this.paginatedEntries(indexableCompanies, compPage);
      return this.buildUrlsetXml(
        slice.map((s) => ({
          loc: `${CANONICAL_ORIGIN}${s.canonicalPath}`,
          lastmod: s.lastmod,
          changefreq: 'weekly',
          priority: '0.8',
        }))
      );
    }

    const prodPage = matchPaged('sitemap-products');
    if (prodPage) {
      const slice = this.paginatedEntries(indexableProducts, prodPage);
      return this.buildUrlsetXml(
        slice.map((p) => ({
          loc: `${CANONICAL_ORIGIN}${p.canonicalPath}`,
          lastmod: p.lastmod,
          changefreq: 'daily',
          priority: '0.8',
          imageUrl: getImageUrlForProduct(p) || undefined,
          imageTitle: p.name,
        }))
      );
    }

    const hubPage = matchPaged('sitemap-suppliers-by-country');
    if (hubPage) {
      const slice = this.paginatedEntries(indexableSupplierHubs, hubPage);
      return this.buildUrlsetXml(
        slice.map((h) => ({
          loc: `${CANONICAL_ORIGIN}${h.path}`,
          lastmod: h.lastmod,
          changefreq: 'daily',
          priority: '0.8',
        }))
      );
    }

    const rfqPage = matchPaged('sitemap-rfqs');
    if (rfqPage) {
      const combined = [
        ...indexableRfqHubs.map((h) => ({
          loc: `${CANONICAL_ORIGIN}${h.path}`,
          lastmod: h.lastmod,
          changefreq: 'hourly',
          priority: '0.8',
        })),
        ...indexableRfqs.map((r) => ({
          loc: `${CANONICAL_ORIGIN}${r.canonicalPath}`,
          lastmod: r.lastmod,
          changefreq: 'daily',
          priority: '0.7',
        })),
      ];
      return this.buildUrlsetXml(this.paginatedEntries(combined, rfqPage));
    }

    return null;
  }

  // ==========================================================================
  // Internal Cross-Linking Graph
  // ==========================================================================

  getInternalLinks(opts: { context?: string; slug?: string; category?: string; country?: string } = {}): CrossLinksPayload {
    const snap = this.getSnapshot();
    const catSlug = opts.category ? slugifySeoSegment(opts.category, '') : '';
    const countrySlug = opts.country ? normalizeCountryInfo(opts.country).slug : '';

    const relatedCategories = snap.categories
      .filter((c) => c.quality.indexable)
      .slice(0, 8)
      .map((c) => ({ label: c.name, href: c.canonicalPath, meta: `${c.productCount} products` }));

    let supplierHubs = snap.supplierHubs.filter((h) => h.quality.indexable);
    if (catSlug) {
      const matching = supplierHubs.filter((h) => h.topicSlug === catSlug || (countrySlug && h.countrySlug === countrySlug));
      if (matching.length > 0) supplierHubs = matching;
    }

    let relatedProducts = snap.products.filter((p) => p.quality.indexable);
    if (catSlug) {
      const matching = relatedProducts.filter((p) => p.categorySlug === catSlug);
      if (matching.length > 0) relatedProducts = matching;
    }

    let relatedSuppliers = snap.suppliers.filter((s) => s.quality.indexable);
    if (countrySlug) {
      const matching = relatedSuppliers.filter((s) => s.countrySlug === countrySlug);
      if (matching.length > 0) relatedSuppliers = matching;
    }

    let relatedRfqs = snap.rfqs.filter((r) => r.quality.indexable);
    if (catSlug) {
      const matching = relatedRfqs.filter((r) => r.categorySlug === catSlug);
      if (matching.length > 0) relatedRfqs = matching;
    }

    return {
      context: opts.context || 'global',
      relatedCategories,
      supplierHubs: supplierHubs.slice(0, 8).map((h) => ({ label: `${h.topic} in ${h.country}`, href: h.path, meta: `${h.itemCount} listings` })),
      relatedProducts: relatedProducts.slice(0, 8).map((p) => ({ label: p.name, href: p.canonicalPath, meta: p.category })),
      relatedSuppliers: relatedSuppliers.slice(0, 8).map((s) => ({ label: s.name, href: s.canonicalPath, meta: s.country })),
      relatedRfqs: relatedRfqs.slice(0, 8).map((r) => ({ label: r.publicTitle, href: r.canonicalPath, meta: r.country })),
    };
  }

  // ==========================================================================
  // Dynamic Runtime SSR Route Resolution
  // ==========================================================================

  private renderLinksListHtml(heading: string, items: Array<{ label: string; href: string; meta?: string }>): string {
    if (!items.length) return '';
    const lis = items
      .map(
        (i) =>
          `<li><a href="${escapeHtmlAndXml(i.href)}">${escapeHtmlAndXml(i.label)}</a>${
            i.meta ? ` <span>(${escapeHtmlAndXml(i.meta)})</span>` : ''
          }</li>`
      )
      .join('');
    return `<section><h2>${escapeHtmlAndXml(heading)}</h2><ul>${lis}</ul></section>`;
  }

  private renderRfqProcessContextHtml(topic: string, contextCountry?: string): string {
    const safeTopic = escapeHtmlAndXml(topic || 'Global B2B Trade');
    const safeRegion = escapeHtmlAndXml(contextCountry && contextCountry !== 'Global' ? `in ${contextCountry}` : 'worldwide');
    return `<section>
      <h2>How Sourcing ${safeTopic} Works on Trade Heaven</h2>
      <p>Trade Heaven connects verified wholesale buyers, procurement teams, exporters, and commodity suppliers ${safeRegion}. Each listing in the ${safeTopic} directory links directly to structured product specifications, origin countries, minimum order quantities, and active buyer requests for quotation so commercial teams can evaluate counterparties and compare terms efficiently before initiating formal negotiations.</p>
      <p>Whether sourcing container loads, industrial machinery, bulk raw materials, or agricultural commodities, procurement managers can compare delivery Incoterms, inspect origin listings, and maintain structured inquiry records inside one centralized B2B marketplace designed for international trade.</p>
      <h3>Frequently Asked Questions</h3>
      <dl>
        <dt>How do buyers request a formal quotation for ${safeTopic}?</dt>
        <dd>Submit a structured buying request via the <a href="/rfq">Trade Heaven RFQ Marketplace</a> specifying product grade, quantity, destination port, and preferred Incoterms (FOB, CIF, or DDP). Direct buyer contact details remain protected inside the platform until supplier verification is complete.</dd>
        <dt>Can international suppliers respond to active buyer RFQs?</dt>
        <dd>Yes. Registered wholesale suppliers and exporters can browse active requests across categories, review required specifications and delivery regions, and submit competitive commercial offers directly through Trade Heaven.</dd>
        <dt>Where can buyers explore additional wholesale categories?</dt>
        <dd>Visit the <a href="/shop">Wholesale Product Catalog</a>, browse the <a href="/en590-diesel-10ppm-jet-fuel-a1-icumsa-45-sugar">EN590, Jet Fuel A1 &amp; ICUMSA 45 Commodity Hub</a>, or review sourcing guides on the <a href="/blog">Trade Heaven Trade Blog</a>.</dd>
      </dl>
    </section>`;
  }

  resolveSsrRoute(req: Request | string): SsrRouteRenderResult | null {
    const rawPath = typeof req === 'string' ? req : req.path || req.originalUrl || '/';
    const normalized = this.normalizeRoutePath(rawPath);

    // Redirect check first (single-hop 301)
    const redirectTo = this.resolveRedirectTarget(normalized);
    if (redirectTo) {
      return {
        matched: true,
        status: 301,
        redirectTo,
        canonicalUrl: `${CANONICAL_ORIGIN}${redirectTo}`,
        canonicalPath: redirectTo,
        title: 'Redirecting | Trade Heaven',
        description: 'Redirecting to canonical Trade Heaven page.',
        robotsContent: 'noindex, follow',
        bodyHtml: '',
      };
    }

    const cached = this.pageCache.get(normalized);
    if (cached) return cached;

    const snap = this.getSnapshot();
    const parts = normalized.split('/').filter(Boolean);
    if (parts.length === 0) return null;

    let result: SsrRouteRenderResult | null = null;
    const tags: string[] = [`path:${normalized}`];

    // /product/:slug
    if (parts[0] === 'product' && parts.length === 2) {
      const ref = parts[1];
      const p = snap.productBySlug.get(ref) || snap.productById.get(ref);
      if (!p) {
        result = this.buildNotFoundResult(normalized, 'Product Not Found | Trade Heaven');
      } else if (ref !== p.slug) {
        this.recordRedirectSingleHop(normalized, p.canonicalPath, 'PRODUCT', p.id);
        return {
          matched: true,
          status: 301,
          redirectTo: p.canonicalPath,
          canonicalUrl: `${CANONICAL_ORIGIN}${p.canonicalPath}`,
          canonicalPath: p.canonicalPath,
          title: p.name,
          description: p.description || p.name,
          robotsContent: p.quality.robotsContent,
          bodyHtml: '',
        };
      } else {
        tags.push('type:PRODUCT', `entity:PRODUCT:${p.id}`);
        const links = this.getInternalLinks({ context: 'product', slug: p.slug, category: p.category, country: p.originCountry });
        const img = getImageUrlForProduct(p);
        const safeDesc = (p.description || `${p.name} wholesale listing on Trade Heaven.`).slice(0, 160);
        const jsonLd: Record<string, unknown> = {
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: p.name,
          description: p.description || safeDesc,
          category: p.category,
          url: `${CANONICAL_ORIGIN}${p.canonicalPath}`,
          ...(img ? { image: [img] } : {}),
          ...(p.supplierName
            ? {
                brand: { '@type': 'Organization', name: p.supplierName },
                offers: {
                  '@type': 'Offer',
                  url: `${CANONICAL_ORIGIN}${p.canonicalPath}`,
                  availability: p.quality.indexable ? 'https://schema.org/InStock' : 'https://schema.org/Discontinued',
                  seller: {
                    '@type': 'Organization',
                    name: p.supplierName,
                    ...(p.supplierSlug ? { url: `${CANONICAL_ORIGIN}/company/${p.supplierSlug}` } : {}),
                  },
                },
              }
            : {}),
        };
        const bodyHtml = `<main><article>
          <nav aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/category/${escapeHtmlAndXml(p.categorySlug)}">${escapeHtmlAndXml(p.category)}</a> / <span>${escapeHtmlAndXml(p.name)}</span></nav>
          <h1>${escapeHtmlAndXml(p.name)}</h1>
          ${img ? `<img src="${escapeHtmlAndXml(img)}" alt="${escapeHtmlAndXml(p.name)}" />` : ''}
          <p>${escapeHtmlAndXml(p.description || safeDesc)}</p>
          <dl>
            <dt>Category</dt><dd><a href="/category/${escapeHtmlAndXml(p.categorySlug)}">${escapeHtmlAndXml(p.category)}</a></dd>
            ${p.supplierName ? `<dt>Supplier</dt><dd>${p.supplierSlug ? `<a href="/company/${escapeHtmlAndXml(p.supplierSlug)}">${escapeHtmlAndXml(p.supplierName)}</a>` : escapeHtmlAndXml(p.supplierName)}</dd>` : ''}
            ${p.originCountry ? `<dt>Origin</dt><dd>${escapeHtmlAndXml(p.originCountry)}</dd>` : ''}
            ${p.moq ? `<dt>MOQ</dt><dd>${escapeHtmlAndXml(p.moq)} ${escapeHtmlAndXml(p.unit || '')}</dd>` : ''}
            ${p.price ? `<dt>Price</dt><dd>${escapeHtmlAndXml(p.price)}</dd>` : ''}
          </dl>
          ${this.renderRfqProcessContextHtml(p.category || p.name, p.originCountry)}
          ${this.renderLinksListHtml('Related Products', links.relatedProducts)}
          ${this.renderLinksListHtml('Regional Supplier Hubs', links.supplierHubs)}
          ${this.renderLinksListHtml('Active Buyer RFQs', links.relatedRfqs)}
        </article></main>`;
        result = {
          matched: true,
          status: 200,
          canonicalUrl: `${CANONICAL_ORIGIN}${p.canonicalPath}`,
          canonicalPath: p.canonicalPath,
          title: `${p.name} | Wholesale Supplier | Trade Heaven`,
          description: safeDesc,
          robotsContent: p.quality.robotsContent,
          ogType: 'product',
          ogImage: img || undefined,
          jsonLd,
          bodyHtml,
          xRobotsTag: p.quality.indexable ? undefined : 'noindex, follow',
        };
      }
    }

    // /company/:slug
    else if (parts[0] === 'company' && parts.length === 2) {
      const ref = parts[1];
      const s = snap.supplierBySlug.get(ref) || snap.supplierById.get(ref);
      if (!s) {
        result = this.buildNotFoundResult(normalized, 'Supplier Not Found | Trade Heaven');
      } else if (ref !== s.slug) {
        this.recordRedirectSingleHop(normalized, s.canonicalPath, 'SUPPLIER', s.id);
        return {
          matched: true,
          status: 301,
          redirectTo: s.canonicalPath,
          canonicalUrl: `${CANONICAL_ORIGIN}${s.canonicalPath}`,
          canonicalPath: s.canonicalPath,
          title: s.name,
          description: s.description || s.name,
          robotsContent: s.quality.robotsContent,
          bodyHtml: '',
        };
      } else {
        tags.push('type:SUPPLIER', `entity:SUPPLIER:${s.id}`);
        const companyProducts = snap.products.filter((p) => p.supplierId === s.id || p.supplierSlug === s.slug).slice(0, 16);
        const links = this.getInternalLinks({ context: 'company', slug: s.slug, category: s.category, country: s.country });
        const companyOverview = s.publicDescription || s.description || `${s.name} is a B2B supplier in ${s.country} listed on Trade Heaven.`;
        const safeDesc = companyOverview.slice(0, 160);
        const logoUrl = toSafeHttpUrl(s.logo);
        const jsonLd: Record<string, unknown> = {
          '@context': 'https://schema.org',
          '@type': 'Organization',
          name: s.name,
          description: companyOverview,
          url: `${CANONICAL_ORIGIN}${s.canonicalPath}`,
          ...(logoUrl ? { logo: logoUrl } : {}),
          address: { '@type': 'PostalAddress', addressCountry: s.country || 'Global', ...(s.city ? { addressLocality: s.city } : {}) },
        };
        const bodyHtml = `<main><article>
          <nav aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/shop">Suppliers</a> / <span>${escapeHtmlAndXml(s.name)}</span></nav>
          <h1>${escapeHtmlAndXml(s.name)}</h1>
          <p>${escapeHtmlAndXml(companyOverview)}</p>
          <dl>
            <dt>Country</dt><dd>${escapeHtmlAndXml(s.country || 'Global')}</dd>
            ${s.category ? `<dt>Primary Sector</dt><dd>${escapeHtmlAndXml(s.category)}</dd>` : ''}
            ${s.businessType ? `<dt>Business Type</dt><dd>${escapeHtmlAndXml(s.businessType)}</dd>` : ''}
            <dt>Active Listed Products</dt><dd>${companyProducts.length}</dd>
          </dl>
          ${this.renderLinksListHtml(`Products from ${s.name}`, companyProducts.map((p) => ({ label: p.name, href: p.canonicalPath, meta: p.category })))}
          ${this.renderRfqProcessContextHtml(s.category || 'B2B Wholesale', s.country)}
          ${this.renderLinksListHtml('Regional Supplier Hubs', links.supplierHubs)}
          ${this.renderLinksListHtml('Related Categories', links.relatedCategories)}
        </article></main>`;
        result = {
          matched: true,
          status: 200,
          canonicalUrl: `${CANONICAL_ORIGIN}${s.canonicalPath}`,
          canonicalPath: s.canonicalPath,
          title: `${s.name} — Supplier in ${s.country} | Trade Heaven`,
          description: safeDesc,
          robotsContent: s.quality.robotsContent,
          ogType: 'profile',
          ogImage: logoUrl || undefined,
          jsonLd,
          bodyHtml,
          xRobotsTag: s.quality.indexable ? undefined : 'noindex, follow',
        };
      }
    }

    // /category/:slug
    else if (parts[0] === 'category' && parts.length === 2) {
      const ref = parts[1];
      const c = snap.categoryBySlug.get(ref);
      if (!c) {
        result = this.buildNotFoundResult(normalized, 'Category Not Found | Trade Heaven');
      } else {
        tags.push('type:CATEGORY', `entity:CATEGORY:${c.id}`, 'hubs');
        const catProducts = snap.products.filter((p) => p.quality.indexable && p.categorySlug === c.slug).slice(0, 24);
        const catRfqs = snap.rfqs.filter((r) => r.quality.indexable && r.categorySlug === c.slug).slice(0, 12);
        const catHubs = snap.supplierHubs.filter((h) => h.quality.indexable && h.topicSlug === c.slug).slice(0, 12);
        const safeDesc = (c.description || `Browse verified ${c.name} suppliers, wholesale products, and buyer RFQs on Trade Heaven.`).slice(0, 160);
        const jsonLd = {
          '@context': 'https://schema.org',
          '@type': 'CollectionPage',
          name: `${c.name} Suppliers & Wholesale Products`,
          description: safeDesc,
          url: `${CANONICAL_ORIGIN}${c.canonicalPath}`,
        };
        const bodyHtml = `<main>
          <nav aria-label="Breadcrumb"><a href="/">Home</a> / <span>${escapeHtmlAndXml(c.name)}</span></nav>
          <h1>${escapeHtmlAndXml(c.name)} Suppliers &amp; Wholesale Products</h1>
          <p>${escapeHtmlAndXml(safeDesc)}</p>
          ${this.renderLinksListHtml(`${c.name} Products`, catProducts.map((p) => ({ label: p.name, href: p.canonicalPath, meta: p.originCountry })))}
          ${this.renderLinksListHtml(`${c.name} Suppliers by Country`, catHubs.map((h) => ({ label: h.h1, href: h.path, meta: `${h.itemCount} listings` })))}
          ${this.renderLinksListHtml(`Active ${c.name} RFQs`, catRfqs.map((r) => ({ label: r.publicTitle, href: r.canonicalPath, meta: r.country })))}
          ${this.renderRfqProcessContextHtml(c.name)}
        </main>`;
        result = {
          matched: true,
          status: 200,
          canonicalUrl: `${CANONICAL_ORIGIN}${c.canonicalPath}`,
          canonicalPath: c.canonicalPath,
          title: `${c.name} — Suppliers, Wholesale Products & RFQs | Trade Heaven`,
          description: safeDesc,
          robotsContent: c.quality.robotsContent,
          jsonLd,
          bodyHtml,
          xRobotsTag: c.quality.indexable ? undefined : 'noindex, follow',
        };
      }
    }

    // /suppliers/:topic/:country
    else if (parts[0] === 'suppliers' && parts.length === 3) {
      const hub = snap.supplierHubByPath.get(normalized);
      if (!hub) {
        result = this.buildNotFoundResult(normalized, 'Supplier Hub Not Found | Trade Heaven');
      } else {
        tags.push('hubs', 'type:SUPPLIER', 'type:PRODUCT');
        const matchedItems = hub.itemPaths
          .map((itemPath) => {
            const sup = snap.suppliers.find((s) => s.canonicalPath === itemPath);
            if (sup) return { label: sup.name, href: sup.canonicalPath, meta: `${sup.country} Supplier` };
            const prod = snap.products.find((p) => p.canonicalPath === itemPath);
            if (prod) return { label: prod.name, href: prod.canonicalPath, meta: prod.originCountry || 'Product' };
            return null;
          })
          .filter(Boolean) as Array<{ label: string; href: string; meta?: string }>;
        const links = this.getInternalLinks({ context: 'supplier-hub', category: hub.topic, country: hub.country });
        const jsonLd = {
          '@context': 'https://schema.org',
          '@type': 'ItemList',
          name: hub.h1,
          description: hub.description,
          url: `${CANONICAL_ORIGIN}${hub.path}`,
          numberOfItems: matchedItems.length,
          itemListElement: matchedItems.slice(0, 20).map((it, idx) => ({
            '@type': 'ListItem',
            position: idx + 1,
            name: it.label,
            url: `${CANONICAL_ORIGIN}${it.href}`,
          })),
        };
        const bodyHtml = `<main>
          <nav aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/shop">Suppliers</a> / <span>${escapeHtmlAndXml(hub.h1)}</span></nav>
          <h1>${escapeHtmlAndXml(hub.h1)}</h1>
          <p>${escapeHtmlAndXml(hub.description)}</p>
          ${this.renderLinksListHtml(`Verified ${hub.topic} Listings in ${hub.country}`, matchedItems)}
          ${this.renderRfqProcessContextHtml(hub.topic, hub.country)}
          ${this.renderLinksListHtml('Related Supplier Hubs', links.supplierHubs)}
          ${this.renderLinksListHtml('Related Buyer RFQs', links.relatedRfqs)}
        </main>`;
        result = {
          matched: true,
          status: 200,
          canonicalUrl: `${CANONICAL_ORIGIN}${hub.path}`,
          canonicalPath: hub.path,
          title: hub.title,
          description: hub.description,
          robotsContent: hub.quality.robotsContent,
          jsonLd,
          bodyHtml,
          xRobotsTag: hub.quality.indexable ? undefined : 'noindex, follow',
        };
      }
    }

    // /rfq & /rfqs index
    else if ((parts[0] === 'rfq' || parts[0] === 'rfqs') && parts.length === 1) {
      tags.push('type:RFQ', 'hubs');
      const activeRfqs = snap.rfqs.filter((r) => r.quality.indexable).slice(0, 30);
      const catHubs = snap.rfqCategoryHubs.slice(0, 16);
      const canonicalPath = parts[0] === 'rfqs' ? '/rfqs' : '/rfq';
      const jsonLd = {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: 'Global B2B Buyer RFQs & Buying Leads | Trade Heaven',
        url: `${CANONICAL_ORIGIN}${canonicalPath}`,
      };
      const bodyHtml = `<main>
        <nav aria-label="Breadcrumb"><a href="/">Home</a> / <span>Buyer RFQs</span></nav>
        <h1>Global B2B Buyer RFQs &amp; Buying Leads</h1>
        <p>Verified wholesale buyer sourcing requirements updated live on Trade Heaven.</p>
        ${this.renderLinksListHtml('RFQ Categories', catHubs.map((h) => ({ label: h.h1, href: h.path, meta: `${h.itemCount} active` })))}
        ${this.renderLinksListHtml('Latest Active Buyer RFQs', activeRfqs.map((r) => ({ label: r.publicTitle, href: r.canonicalPath, meta: r.country })))}
      </main>`;
      result = {
        matched: true,
        status: 200,
        canonicalUrl: `${CANONICAL_ORIGIN}${canonicalPath}`,
        canonicalPath,
        title: 'Global B2B Buyer RFQs & Buying Leads | Trade Heaven',
        description: 'Browse verified global buyer RFQs and sourcing leads across commodities, food, energy, and manufacturing on Trade Heaven.',
        robotsContent: 'index, follow',
        jsonLd,
        bodyHtml,
      };
    }

    // /rfq/:categoryOrSlug
    else if (parts[0] === 'rfq' && parts.length === 2) {
      const ref = parts[1];
      const hub = snap.rfqCategoryHubByPath.get(normalized);
      const rfq = snap.rfqBySlug.get(ref) || snap.rfqById.get(ref);
      if (hub && !rfq) {
        tags.push('hubs', 'type:RFQ');
        const list = snap.rfqs.filter((r) => r.quality.indexable && r.categorySlug === hub.topicSlug).slice(0, 24);
        const countryHubs = snap.rfqCountryHubs.filter((h) => h.topicSlug === hub.topicSlug).slice(0, 12);
        const bodyHtml = `<main>
          <nav aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/rfq">RFQs</a> / <span>${escapeHtmlAndXml(hub.h1)}</span></nav>
          <h1>${escapeHtmlAndXml(hub.h1)}</h1>
          <p>${escapeHtmlAndXml(hub.description)}</p>
          ${this.renderLinksListHtml('By Country', countryHubs.map((h) => ({ label: h.h1, href: h.path, meta: `${h.itemCount} active` })))}
          ${this.renderLinksListHtml('Active Buying Requests', list.map((r) => ({ label: r.publicTitle, href: r.canonicalPath, meta: r.country })))}
        </main>`;
        result = {
          matched: true,
          status: 200,
          canonicalUrl: `${CANONICAL_ORIGIN}${hub.path}`,
          canonicalPath: hub.path,
          title: hub.title,
          description: hub.description,
          robotsContent: hub.quality.robotsContent,
          bodyHtml,
        };
      } else if (rfq) {
        if (ref !== rfq.slug) {
          this.recordRedirectSingleHop(normalized, rfq.canonicalPath, 'RFQ', rfq.id);
          return {
            matched: true,
            status: 301,
            redirectTo: rfq.canonicalPath,
            canonicalUrl: `${CANONICAL_ORIGIN}${rfq.canonicalPath}`,
            canonicalPath: rfq.canonicalPath,
            title: rfq.publicTitle,
            description: rfq.publicDescription,
            robotsContent: rfq.quality.robotsContent,
            bodyHtml: '',
          };
        }
        tags.push('type:RFQ', `entity:RFQ:${rfq.id}`);
        const links = this.getInternalLinks({ context: 'rfq', slug: rfq.slug, category: rfq.category, country: rfq.country });
        const safeDesc = (rfq.publicDescription || `Verified ${rfq.category} buyer sourcing request from ${rfq.country} on Trade Heaven.`).slice(0, 160);
        // Zero-PII Demand JSON-LD
        const jsonLd: Record<string, unknown> = {
          '@context': 'https://schema.org',
          '@type': 'Demand',
          name: rfq.publicTitle,
          description: safeDesc,
          url: `${CANONICAL_ORIGIN}${rfq.canonicalPath}`,
          areaServed: { '@type': 'Country', name: rfq.country || 'Global' },
          ...(rfq.quantity ? { eligibleQuantity: { '@type': 'QuantitativeValue', value: String(rfq.quantity), unitText: rfq.unit || '' } } : {}),
          ...(rfq.expiresAt ? { validThrough: toIsoLastmod(rfq.expiresAt) } : {}),
        };
        const bodyHtml = `<main><article>
          <nav aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/rfq">RFQs</a> / <a href="/rfq/${escapeHtmlAndXml(rfq.categorySlug)}">${escapeHtmlAndXml(rfq.category)}</a> / <span>${escapeHtmlAndXml(rfq.publicTitle)}</span></nav>
          <h1>${escapeHtmlAndXml(rfq.publicTitle)}</h1>
          ${rfq.expired ? '<p><strong>Status:</strong> This buying request has expired.</p>' : '<p><strong>Status:</strong> Open for verified supplier quotations (direct buyer contact details are protected behind platform verification).</p>'}
          <p>${escapeHtmlAndXml(rfq.publicDescription || safeDesc)}</p>
          <dl>
            <dt>Category</dt><dd><a href="/rfq/${escapeHtmlAndXml(rfq.categorySlug)}">${escapeHtmlAndXml(rfq.category)}</a></dd>
            <dt>Destination Country</dt><dd>${escapeHtmlAndXml(rfq.country || 'Global')}</dd>
            ${rfq.quantity ? `<dt>Quantity</dt><dd>${escapeHtmlAndXml(rfq.quantity)} ${escapeHtmlAndXml(rfq.unit || '')}</dd>` : ''}
            ${rfq.targetPrice ? `<dt>Target Price</dt><dd>${escapeHtmlAndXml(redactPublicPiiText(rfq.targetPrice))}</dd>` : ''}
          </dl>
          ${this.renderRfqProcessContextHtml(rfq.category, rfq.country)}
          ${this.renderLinksListHtml('Related Supplier Hubs', links.supplierHubs)}
          ${this.renderLinksListHtml('More Active Buyer RFQs', links.relatedRfqs)}
        </article></main>`;
        result = {
          matched: true,
          status: 200,
          canonicalUrl: `${CANONICAL_ORIGIN}${rfq.canonicalPath}`,
          canonicalPath: rfq.canonicalPath,
          title: `${rfq.publicTitle} | Buyer RFQ | Trade Heaven`,
          description: safeDesc,
          robotsContent: rfq.quality.robotsContent,
          jsonLd,
          bodyHtml,
          xRobotsTag: rfq.quality.indexable ? undefined : 'noindex, follow',
        };
      } else {
        result = this.buildNotFoundResult(normalized, 'RFQ Not Found | Trade Heaven');
      }
    }

    // /rfq/:category/:country
    else if (parts[0] === 'rfq' && parts.length === 3) {
      const hub = snap.rfqCountryHubByPath.get(normalized);
      if (!hub) {
        result = this.buildNotFoundResult(normalized, 'RFQ Hub Not Found | Trade Heaven');
      } else {
        tags.push('hubs', 'type:RFQ');
        const list = snap.rfqs
          .filter((r) => r.quality.indexable && r.categorySlug === hub.topicSlug && r.countrySlug === hub.countrySlug)
          .slice(0, 24);
        const bodyHtml = `<main>
          <nav aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/rfq">RFQs</a> / <a href="/rfq/${escapeHtmlAndXml(hub.topicSlug || '')}">${escapeHtmlAndXml(hub.topic || '')}</a> / <span>${escapeHtmlAndXml(hub.country || '')}</span></nav>
          <h1>${escapeHtmlAndXml(hub.h1)}</h1>
          <p>${escapeHtmlAndXml(hub.description)}</p>
          ${this.renderLinksListHtml(`Active ${hub.topic} RFQs in ${hub.country}`, list.map((r) => ({ label: r.publicTitle, href: r.canonicalPath, meta: r.quantity ? `${r.quantity} ${r.unit || ''}` : r.country })))}
        </main>`;
        result = {
          matched: true,
          status: 200,
          canonicalUrl: `${CANONICAL_ORIGIN}${hub.path}`,
          canonicalPath: hub.path,
          title: hub.title,
          description: hub.description,
          robotsContent: hub.quality.robotsContent,
          bodyHtml,
        };
      }
    }

    // Dedicated SSR B2B Commodity Hub: /en590-diesel-10ppm-jet-fuel-a1-icumsa-45-sugar
    else if (normalized.toLowerCase() === '/en590-diesel-10ppm-jet-fuel-a1-icumsa-45-sugar') {
      tags.push('hubs', 'type:PRODUCT', 'type:RFQ', 'type:SUPPLIER');
      const kw = /en590|jet\s*a-?1|aviation|diesel|fuel|icumsa|sugar|coal|energy|oil|petroleum/i;
      const matchingProducts = snap.products
        .filter((p) => p.quality.indexable && kw.test(`${p.name} ${p.category || ''} ${p.description || ''}`))
        .slice(0, 16);
      const matchingRfqs = snap.rfqs
        .filter((r) => r.quality.indexable && kw.test(`${r.publicTitle} ${r.category || ''} ${r.publicDescription || ''}`))
        .slice(0, 16);
      const matchingSuppliers = snap.suppliers
        .filter((s) => s.quality.indexable && kw.test(`${s.name} ${s.category || ''} ${(s.productCategories || []).join(' ')} ${s.publicDescription}`))
        .slice(0, 12);
      const relatedLinks = this.getInternalLinks({ context: 'commodity-hub', category: 'Energy & Minerals' });
      const hubPath = '/en590-diesel-10ppm-jet-fuel-a1-icumsa-45-sugar';
      const hubUrl = `${CANONICAL_ORIGIN}${hubPath}`;
      const listItems = [
        ...matchingProducts.map((p) => ({ name: p.name, url: `${CANONICAL_ORIGIN}${p.canonicalPath}` })),
        ...matchingRfqs.map((r) => ({ name: r.publicTitle, url: `${CANONICAL_ORIGIN}${r.canonicalPath}` })),
      ];
      const jsonLd = {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'CollectionPage',
            name: 'EN590 10ppm Diesel, Jet Fuel A1 & ICUMSA 45 Sugar — Wholesale Suppliers & RFQs',
            description: 'Browse Energy & Agriculture commodity trade specifications, active wholesale listings, and verified buyer RFQs for EN590 10ppm diesel, Jet Fuel A1, and ICUMSA 45 sugar on Trade Heaven.',
            url: hubUrl,
          },
          {
            '@type': 'ItemList',
            name: 'EN590 Diesel, Jet Fuel A1 & ICUMSA 45 Active Listings and RFQs',
            numberOfItems: listItems.length,
            itemListElement: listItems.slice(0, 20).map((it, idx) => ({
              '@type': 'ListItem',
              position: idx + 1,
              name: it.name,
              url: it.url,
            })),
          },
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Home', item: `${CANONICAL_ORIGIN}/` },
              { '@type': 'ListItem', position: 2, name: 'EN590 Diesel, Jet Fuel A1 & ICUMSA 45 Sugar', item: hubUrl },
            ],
          },
        ],
      };
      const bodyHtml = `<main>
        <nav aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/shop">Marketplace</a> / <span>EN590 10ppm Diesel, Jet Fuel A1 &amp; ICUMSA 45 Sugar</span></nav>
        <h1>EN590 10ppm Diesel, Jet Fuel A1 &amp; ICUMSA 45 Sugar — Wholesale Suppliers &amp; Buyer RFQs</h1>
        <p>Dedicated Trade Heaven B2B sourcing hub connecting bulk energy, aviation fuel, and agricultural commodity buyers with global wholesale suppliers and active buyer requests for quotation.</p>
        <p><a href="/rfq"><strong>Request Quote / Post RFQ</strong></a> | <a href="/shop">Browse Full Product Catalog</a> | <a href="/rfq/energy-and-minerals">View Energy &amp; Minerals RFQs</a></p>
        <section>
          <h2>Standard Commodity Trade Specifications (Reference Parameters)</h2>
          <table>
            <thead><tr><th>Commodity</th><th>Sector</th><th>Standard Industry Grade / Reference</th><th>Common Trade Terms</th></tr></thead>
            <tbody>
              <tr><td>EN590 Diesel 10ppm</td><td>Refined Energy</td><td>EN 590 European Ultra-Low Sulfur Diesel, max 10 ppm sulfur</td><td>FOB / CIF (Rotterdam, Fujairah, Houston)</td></tr>
              <tr><td>Jet Fuel A1</td><td>Aviation Fuel</td><td>Aviation Turbine Fuel, ASTM D1655 / DEF STAN 91-091 reference</td><td>FOB / CIF / Dip &amp; Pay</td></tr>
              <tr><td>ICUMSA 45 Sugar</td><td>Agricultural Commodities</td><td>Refined White Cane Sugar, ICUMSA 45 RBU polarization reference</td><td>FOB / CIF bulk vessel or 50kg bags</td></tr>
            </tbody>
          </table>
          <p><em>Note: Actual product availability, pricing, testing documentation (e.g., SGS/CIQ), and contract terms are provided directly by suppliers during verified RFQ negotiations.</em></p>
        </section>
        ${this.renderLinksListHtml('Matching Energy & Commodity Listings on Trade Heaven', matchingProducts.map((p) => ({ label: p.name, href: p.canonicalPath, meta: p.originCountry || p.category })))}
        ${this.renderLinksListHtml('Active Related Buyer RFQs', matchingRfqs.map((r) => ({ label: r.publicTitle, href: r.canonicalPath, meta: r.country })))}
        ${this.renderLinksListHtml('Related Trade Heaven Suppliers', matchingSuppliers.map((s) => ({ label: s.name, href: s.canonicalPath, meta: s.country })))}
        ${this.renderRfqProcessContextHtml('EN590 Diesel, Jet Fuel A1 & ICUMSA 45 Sugar')}
        ${this.renderLinksListHtml('Browse Related Categories', relatedLinks.relatedCategories)}
      </main>`;
      result = {
        matched: true,
        status: 200,
        canonicalUrl: hubUrl,
        canonicalPath: hubPath,
        title: 'EN590 10ppm Diesel, Jet Fuel A1 & ICUMSA 45 Sugar | Trade Heaven',
        description: 'Dedicated B2B commodity hub for EN590 10ppm diesel, Jet Fuel A1, and ICUMSA 45 sugar wholesale listings, active buyer RFQs, and sourcing quotes on Trade Heaven.',
        robotsContent: 'index, follow',
        jsonLd,
        bodyHtml,
      };
    }

    // /about, /about-us, /contact static core SSR routes with self-referencing canonicals
    else if (parts.length === 1 && (parts[0] === 'about' || parts[0] === 'contact')) {
      const isAbout = parts[0] === 'about';
      const canonicalPath = isAbout ? '/about' : '/contact';
      const canonicalUrl = `${CANONICAL_ORIGIN}${canonicalPath}`;
      const title = isAbout ? 'About Trade Heaven | Global B2B Wholesale Marketplace' : 'Contact Trade Heaven | Buyer & Supplier Support';
      const description = isAbout
        ? 'Learn how Trade Heaven connects wholesale buyers, verified suppliers, and exporters globally through structured RFQs and product directories.'
        : 'Contact Trade Heaven for buyer sourcing support, supplier onboarding, RFQ verification, and platform assistance.';
      const links = this.getInternalLinks({ context: canonicalPath });
      const jsonLd = {
        '@context': 'https://schema.org',
        '@type': isAbout ? 'AboutPage' : 'ContactPage',
        name: title,
        description,
        url: canonicalUrl,
      };
      const bodyHtml = `<main>
        <nav aria-label="Breadcrumb"><a href="/">Home</a> / <span>${isAbout ? 'About' : 'Contact'}</span></nav>
        <h1>${isAbout ? 'About Trade Heaven' : 'Contact Trade Heaven'}</h1>
        <p>${escapeHtmlAndXml(description)}</p>
        ${this.renderRfqProcessContextHtml('Global B2B Wholesale Trade')}
        ${this.renderLinksListHtml('Explore Categories', links.relatedCategories)}
        ${this.renderLinksListHtml('Recent Active Buyer RFQs', links.relatedRfqs)}
      </main>`;
      result = {
        matched: true,
        status: 200,
        canonicalUrl,
        canonicalPath,
        title,
        description,
        robotsContent: 'index, follow',
        jsonLd,
        bodyHtml,
      };
    }

    // /blog and /blog/:slug SSR routes with exact self-referencing canonicals
    else if (parts[0] === 'blog' && parts.length === 1) {
      const activeBlogs = snap.blogs.filter((b) => b.quality.indexable);
      const canonicalUrl = `${CANONICAL_ORIGIN}/blog`;
      const bodyHtml = `<main>
        <nav aria-label="Breadcrumb"><a href="/">Home</a> / <span>Trade Blog</span></nav>
        <h1>Trade Heaven B2B Sourcing &amp; Logistics Guides</h1>
        <p>Port clearance insights, import regulations, and wholesale procurement guides published by Trade Heaven.</p>
        ${this.renderLinksListHtml('Published Articles', activeBlogs.map((b) => ({ label: b.title, href: b.canonicalPath })))}
        ${this.renderRfqProcessContextHtml('International Trade & Logistics')}
      </main>`;
      result = {
        matched: true,
        status: 200,
        canonicalUrl,
        canonicalPath: '/blog',
        title: 'B2B Trade, Port Clearance & Sourcing Blog | Trade Heaven',
        description: 'Practical guides on international shipping, customs clearance, wholesale procurement, and global commodity trade.',
        robotsContent: 'index, follow',
        jsonLd: { '@context': 'https://schema.org', '@type': 'Blog', name: 'Trade Heaven Blog', url: canonicalUrl },
        bodyHtml,
      };
    } else if (parts[0] === 'blog' && parts.length === 2) {
      const bSlug = parts[1].toLowerCase();
      const post = snap.blogs.find((b) => b.slug.toLowerCase() === bSlug);
      if (!post) {
        result = this.buildNotFoundResult(normalized, 'Article Not Found | Trade Heaven');
      } else {
        const canonicalUrl = `${CANONICAL_ORIGIN}${post.canonicalPath}`;
        const links = this.getInternalLinks({ context: 'blog' });
        const desc = (post.description || `${post.title} — B2B trade and logistics guide on Trade Heaven.`).slice(0, 160);
        const bodyHtml = `<main><article>
          <nav aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/blog">Blog</a> / <span>${escapeHtmlAndXml(post.title)}</span></nav>
          <h1>${escapeHtmlAndXml(post.title)}</h1>
          <p>${escapeHtmlAndXml(post.description || desc)}</p>
          ${this.renderRfqProcessContextHtml(post.title)}
          ${this.renderLinksListHtml('Browse Categories', links.relatedCategories)}
          ${this.renderLinksListHtml('Active Buyer RFQs', links.relatedRfqs)}
        </article></main>`;
        result = {
          matched: true,
          status: 200,
          canonicalUrl,
          canonicalPath: post.canonicalPath,
          title: `${post.title} | Trade Heaven Blog`,
          description: desc,
          robotsContent: post.quality.robotsContent,
          ogType: 'article',
          jsonLd: { '@context': 'https://schema.org', '@type': 'Article', headline: post.title, description: desc, url: canonicalUrl },
          bodyHtml,
        };
      }
    }

    if (result) {
      this.pageCache.set(normalized, result, tags);
    }
    return result;
  }

  private buildNotFoundResult(normalizedPath: string, title: string): SsrRouteRenderResult {
    const snap = this.getSnapshot();
    const catLinks = snap.categories
      .filter((c) => c.quality.indexable)
      .slice(0, 8)
      .map((c) => ({ label: c.name, href: c.canonicalPath }));
    return {
      matched: true,
      status: 404,
      canonicalUrl: `${CANONICAL_ORIGIN}${normalizedPath}`,
      canonicalPath: normalizedPath,
      title,
      description: 'The requested Trade Heaven listing or page could not be found.',
      robotsContent: 'noindex, follow',
      xRobotsTag: 'noindex, follow',
      bodyHtml: `<main><h1>Page Not Found (404)</h1><p>The requested Trade Heaven listing or directory page could not be found or has been moved.</p><p><a href="/">Return to Trade Heaven Home</a> | <a href="/shop">Browse Marketplace</a> | <a href="/rfq">Browse Buyer RFQs</a> | <a href="/en590-diesel-10ppm-jet-fuel-a1-icumsa-45-sugar">EN590, Jet A1 &amp; ICUMSA 45 Hub</a></p>${this.renderLinksListHtml('Browse Trade Categories', catLinks)}</main>`,
    };
  }

  buildPublicNotFoundResult(rawPath: string): SsrRouteRenderResult {
    const normalized = this.normalizeRoutePath(rawPath);
    return this.buildNotFoundResult(normalized, 'Page Not Found (404) | Trade Heaven');
  }

  // ==========================================================================
  // Safe Root HTML Injection (handles <!--ssr-outlet--> and nested pre-rendered divs)
  // ==========================================================================

  injectSemanticBodyIntoRootHtml(html: string, bodyHtml: string): string {
    if (!bodyHtml) return html;
    const marker = '<div id="root">';
    const startIdx = html.indexOf(marker);
    if (startIdx === -1) return html;

    const innerStart = startIdx + marker.length;
    // Fast path for empty or <!--ssr-outlet--> root container
    const outletMatch = html.slice(innerStart, innerStart + 40).match(/^\s*(?:<!--ssr-outlet-->)?\s*<\/div>/i);
    if (outletMatch) {
      return `${html.slice(0, innerStart)}${bodyHtml}${html.slice(innerStart + outletMatch[0].length - '</div>'.length)}`;
    }

    // Balanced div scanner for pre-rendered dist/index.html
    let depth = 1;
    let cursor = innerStart;
    const len = html.length;
    while (cursor < len && depth > 0) {
      const nextOpen = html.indexOf('<div', cursor);
      const nextClose = html.indexOf('</div>', cursor);
      if (nextClose === -1) break;
      if (nextOpen !== -1 && nextOpen < nextClose) {
        // Confirm tag boundary (<div followed by space, >, or /)
        const ch = html[nextOpen + 4];
        if (ch === '>' || ch === ' ' || ch === '\n' || ch === '\t' || ch === '\r' || ch === '/') {
          // Ignore self-closing <div ... />
          const tagEnd = html.indexOf('>', nextOpen);
          if (tagEnd !== -1 && html[tagEnd - 1] !== '/') {
            depth += 1;
          }
          cursor = (tagEnd !== -1 ? tagEnd : nextOpen + 4) + 1;
        } else {
          cursor = nextOpen + 4;
        }
      } else {
        depth -= 1;
        if (depth === 0) {
          return `${html.slice(0, innerStart)}${bodyHtml}${html.slice(nextClose)}`;
        }
        cursor = nextClose + 6;
      }
    }
    return html;
  }

  injectSeoHeadTags(html: string, ssr: SsrRouteRenderResult): string {
    let out = html;
    // Strip prior static/dynamic markers to avoid duplicates
    out = out.replace(/<meta[^>]*data-th-seo-ecosystem="true"[^>]*>/gi, '');
    out = out.replace(/<link[^>]*data-th-seo-ecosystem="true"[^>]*>/gi, '');
    out = out.replace(/<script[^>]*data-th-seo-ecosystem="true"[^>]*>[\s\S]*?<\/script>/gi, '');

    // Replace existing <title>, canonical, meta description, and robots cleanly
    const safeTitle = escapeHtmlAndXml(ssr.title);
    const safeDesc = escapeHtmlAndXml(ssr.description);
    const safeCanonical = escapeHtmlAndXml(ssr.canonicalUrl);
    const safeRobots = escapeHtmlAndXml(ssr.robotsContent);

    if (/<title[^>]*>[\s\S]*?<\/title>/i.test(out)) {
      out = out.replace(/<title[^>]*>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`);
    }
    out = out.replace(/<link[^>]*rel=["']canonical["'][^>]*>/gi, '');
    out = out.replace(/<meta[^>]*name=["']description["'][^>]*>/gi, '');
    out = out.replace(/<meta[^>]*name=["']robots["'][^>]*>/gi, '');
    out = out.replace(/<meta[^>]*property=["']og:title["'][^>]*>/gi, '');
    out = out.replace(/<meta[^>]*property=["']og:description["'][^>]*>/gi, '');
    out = out.replace(/<meta[^>]*property=["']og:url["'][^>]*>/gi, '');

    const extraTags = [
      `<meta data-th-seo-ecosystem="true" name="description" content="${safeDesc}" />`,
      `<meta data-th-seo-ecosystem="true" name="robots" content="${safeRobots}" />`,
      `<link data-th-seo-ecosystem="true" rel="canonical" href="${safeCanonical}" />`,
      `<meta data-th-seo-ecosystem="true" property="og:title" content="${safeTitle}" />`,
      `<meta data-th-seo-ecosystem="true" property="og:description" content="${safeDesc}" />`,
      `<meta data-th-seo-ecosystem="true" property="og:url" content="${safeCanonical}" />`,
      ...(ssr.ogType ? [`<meta data-th-seo-ecosystem="true" property="og:type" content="${escapeHtmlAndXml(ssr.ogType)}" />`] : []),
      ...(ssr.ogImage ? [`<meta data-th-seo-ecosystem="true" property="og:image" content="${escapeHtmlAndXml(ssr.ogImage)}" />`] : []),
      ...(ssr.jsonLd
        ? [
            `<script data-th-seo-ecosystem="true" type="application/ld+json">${safeJsonLdString(ssr.jsonLd)}</script>`,
          ]
        : []),
    ].join('\n');

    out = out.replace(/<\/head>/i, `${extraTags}\n</head>`);
    out = this.injectSemanticBodyIntoRootHtml(out, ssr.bodyHtml);
    return out;
  }

  // ==========================================================================
  // Self-Healing Audit, Full Sync & Admin Health Dashboard
  // ==========================================================================

  runSelfHealingAudit(trigger: 'startup' | 'hourly' | 'manual' = 'manual'): { repairedRedirects: number; warmedSitemaps: number; backupCreated: boolean; snapshotAt: string } {
    // Guard non-manual audits so startup/scheduler never execute redundantly within 60 seconds
    if (trigger !== 'manual' && this.lastSelfHealAt) {
      const elapsedMs = Date.now() - new Date(this.lastSelfHealAt).getTime();
      if (Number.isFinite(elapsedMs) && elapsedMs >= 0 && elapsedMs < 60 * 1000) {
        return {
          repairedRedirects: 0,
          warmedSitemaps: 0,
          backupCreated: false,
          snapshotAt: this.lastSelfHealAt,
        };
      }
    }

    let repairedRedirects = 0;
    const now = new Date().toISOString();

    // Auto-backup live runtime stores on startup (cooldown-guarded) & manual sync (forced), keeping latest 5 snapshots
    let backupCreated = false;
    if (trigger === 'startup' || trigger === 'manual') {
      const bk = this.ensureAutoBackupSnapshot(trigger === 'manual');
      backupCreated = bk.created;
    }

    // Flatten redirect chains and drop self-loops
    for (const [fromRaw, entry] of Object.entries(this.redirectRegistry)) {
      const from = this.normalizeRoutePath(fromRaw);
      let to = this.normalizeRoutePath(entry.toPath);
      const seen = new Set<string>([from]);
      while (this.redirectRegistry[to] && !seen.has(this.redirectRegistry[to].toPath)) {
        seen.add(to);
        to = this.normalizeRoutePath(this.redirectRegistry[to].toPath);
      }
      if (to === from || !toSafeRelativePath(to)) {
        delete this.redirectRegistry[fromRaw];
        repairedRedirects += 1;
      } else if (to !== entry.toPath) {
        this.redirectRegistry[fromRaw] = { ...entry, toPath: to, updatedAt: now };
        repairedRedirects += 1;
      }
    }
    if (repairedRedirects > 0) this.persistRedirectRegistry();

    this.sitemapCache.clear();
    const snap = this.getSnapshot(true);

    // Warm sitemap index & all child sitemaps so first crawler hit is instant
    const sitemapPaths = [
      '/sitemap.xml',
      '/sitemap-core.xml',
      '/sitemap-categories.xml',
      '/sitemap-companies.xml',
      '/sitemap-products.xml',
      '/sitemap-suppliers-by-country.xml',
      '/sitemap-rfqs.xml',
      '/image-sitemap.xml',
    ];
    let warmedSitemaps = 0;
    for (const smPath of sitemapPaths) {
      if (this.getSitemapXml(smPath)) warmedSitemaps += 1;
    }

    this.lastSelfHealAt = now;
    if (trigger === 'manual') {
      this.recentEvents.unshift({
        type: 'ENTITY_UPDATED',
        entityType: 'PAGE',
        entityId: 'seo-sync-now',
        reason: `manual full sync (${snap.products.length} products, ${snap.suppliers.length} suppliers, ${snap.rfqs.length} rfqs, ${warmedSitemaps} sitemaps warmed)`,
        timestamp: now,
      });
      this.recentEvents = this.recentEvents.slice(0, 120);
      this.persistRecentEvents();
    }
    return { repairedRedirects, warmedSitemaps, backupCreated, snapshotAt: snap.builtAt };
  }

  async runFullSyncNow(): Promise<{ repairedRedirects: number; warmedSitemaps: number; backupCreated: boolean; pingedIndexNow: boolean; health: ReturnType<SeoEcosystemEngine['getAdminHealthReport']> }> {
    const audit = this.runSelfHealingAudit('manual');
    this.queueIndexNowUrl(`${CANONICAL_ORIGIN}/sitemap.xml`);
    await this.flushIndexNowQueue();
    return {
      repairedRedirects: audit.repairedRedirects,
      warmedSitemaps: audit.warmedSitemaps,
      backupCreated: audit.backupCreated,
      pingedIndexNow: true,
      health: this.getAdminHealthReport(),
    };
  }

  getAdminHealthReport() {
    const snap = this.getSnapshot();
    const indexableSuppliers = snap.suppliers.filter((s) => s.quality.indexable);
    const indexableProducts = snap.products.filter((p) => p.quality.indexable);
    const indexableCategories = snap.categories.filter((c) => c.quality.indexable);
    const indexableRfqs = snap.rfqs.filter((r) => r.quality.indexable);
    const expiredRfqs = snap.rfqs.filter((r) => r.expired);
    const key = this.getIndexNowKey();
    const backupInfo = this.listBackupCount();

    const lowQualityNoindexItems: Array<{
      entityType: string;
      id: string;
      title: string;
      path: string;
      reasons: string[];
      description?: string;
      category?: string;
      country?: string;
      status?: string;
    }> = [];
    for (const s of snap.suppliers) {
      if (!s.quality.indexable) {
        lowQualityNoindexItems.push({
          entityType: 'SUPPLIER',
          id: s.id,
          title: s.name,
          path: s.canonicalPath,
          reasons: s.quality.reasons,
          description: s.description || '',
          category: s.category || '',
          country: s.country || '',
          status: s.status || 'ACTIVE',
        });
      }
    }
    for (const p of snap.products) {
      if (!p.quality.indexable) {
        lowQualityNoindexItems.push({
          entityType: 'PRODUCT',
          id: p.id,
          title: p.name,
          path: p.canonicalPath,
          reasons: p.quality.reasons,
          description: p.description || '',
          category: p.category || '',
          country: p.originCountry || '',
          status: p.status || 'ACTIVE',
        });
      }
    }
    for (const r of snap.rfqs) {
      if (!r.quality.indexable) {
        lowQualityNoindexItems.push({
          entityType: 'RFQ',
          id: r.id,
          title: r.publicTitle,
          path: r.canonicalPath,
          reasons: r.quality.reasons,
          description: r.publicDescription || '',
          category: r.category || '',
          country: r.country || '',
          status: r.status || 'OPEN',
        });
      }
    }

    return {
      generatedAt: new Date().toISOString(),
      canonicalOrigin: CANONICAL_ORIGIN,
      indexedCounts: {
        suppliers: indexableSuppliers.length,
        products: indexableProducts.length,
        categories: indexableCategories.length,
        rfqs: indexableRfqs.length,
        supplierHubs: snap.supplierHubs.filter((h) => h.quality.indexable).length,
        rfqHubs: snap.rfqCategoryHubs.length + snap.rfqCountryHubs.length,
      },
      redirectsCount: Object.keys(this.redirectRegistry).length,
      lowQualityNoindexCount: lowQualityNoindexItems.length,
      expiredRfqsCount: expiredRfqs.length,
      backups: {
        count: backupInfo.count,
        latestAt: backupInfo.latestAt,
        maxRetained: MAX_AUTO_BACKUPS,
      },
      indexNowQueue: {
        pending: this.indexNowQueue.size,
        configured: true,
        key,
        keyLocation: `${CANONICAL_ORIGIN}/${key}.txt`,
        lastPingAt: this.lastIndexNowPingAt,
        lastStatus: this.lastIndexNowStatus,
      },
      lastSelfHealAt: this.lastSelfHealAt,
      cache: {
        pages: this.pageCache.stats(),
        sitemaps: this.sitemapCache.stats(),
      },
      sitemaps: [
        '/sitemap.xml',
        '/sitemap-core.xml',
        '/sitemap-categories.xml',
        '/sitemap-companies.xml',
        '/sitemap-products.xml',
        '/sitemap-suppliers-by-country.xml',
        '/sitemap-rfqs.xml',
        '/image-sitemap.xml',
      ],
      lowQualityNoindexItems: lowQualityNoindexItems.slice(0, 100),
      expiredRfqs: expiredRfqs.slice(0, 50).map((r) => ({ id: r.id, title: r.publicTitle, path: r.canonicalPath, expiresAt: r.expiresAt, status: r.status })),
      recentEvents: this.recentEvents.slice(0, 30),
    };
  }
}

export const seoEcosystem = new SeoEcosystemEngine();
