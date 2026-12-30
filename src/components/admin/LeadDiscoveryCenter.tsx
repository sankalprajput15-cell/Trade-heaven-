import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  ClipboardCopy,
  Database,
  Download,
  Edit3,
  ExternalLink,
  FileSpreadsheet,
  Globe,
  Loader2,
  Mail,
  MessageCircle,
  RefreshCw,
  Save,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
  X
} from 'lucide-react';
import { WORLD_COUNTRIES_LIST } from '../../data/worldCountriesAndBuyOrders';

export interface LeadRecord {
  uid: string;
  company_name: string;
  role: 'buyer' | 'supplier';
  country: string;
  city: string;
  category: string;
  products_traded: string;
  email: string;
  whatsapp_number: string; // digits only with country code
  website: string;
  verification_status: 'Pending' | 'Verified';
  source_url: string;
  trade_preferences: string;
  notes: string;
  // Duplicate check metadata
  isDuplicate?: boolean;
  duplicateReason?: string;
  existingId?: number | string | null;
  selected?: boolean;
  saveResult?: 'inserted' | 'updated' | 'skipped_duplicate' | 'error';
  saveMessage?: string;
}

interface BulkImportResult {
  inserted: number;
  skipped_duplicates: number;
  updated: number;
  errors: string[];
  targetLabel: string;
}

interface LeadDiscoveryCenterProps {
  authToken?: string;
  onNotify?: (type: 'success' | 'error' | 'info', message: string) => void;
}

type RoleToggle = 'buyer' | 'supplier' | 'both';
type DuplicateAction = 'skip' | 'merge_missing';

const BATCH_SIZES = [10, 25, 50, 100] as const;

const FALLBACK_COUNTRIES: string[] = WORLD_COUNTRIES_LIST.filter(
  (c) => c.code !== 'IN' && !/\bindia\b/i.test(c.name)
).map((c) => c.name);

async function fetchJsonSafeLead(
  url: string,
  opts?: RequestInit,
  timeoutMs = 6000
): Promise<{ ok: boolean; status: number; data: any | null }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...opts, signal: opts?.signal || controller.signal });
    const ctype = (res.headers.get('content-type') || '').toLowerCase();
    if (!ctype.includes('application/json')) return { ok: false, status: res.status, data: null };
    const data = await res.json().catch(() => null);
    return { ok: res.ok && data !== null, status: res.status, data };
  } catch {
    return { ok: false, status: 0, data: null };
  } finally {
    clearTimeout(timer);
  }
}

function sanitizeWhatsappDigits(raw: unknown): string {
  const digits = String(raw ?? '').replace(/\D+/g, '');
  if (digits.length < 7 || digits.length > 16) return '';
  return digits;
}

function sanitizeSafeHttpUrl(raw: unknown): string {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return '';
  let candidate = trimmed;
  if (!/^https?:\/\//i.test(candidate)) {
    if (candidate.includes(':')) return '';
    candidate = `https://${candidate}`;
  }
  try {
    const u = new URL(candidate);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return '';
    if (!u.hostname.includes('.')) return '';
    return u.href.slice(0, 500);
  } catch {
    return '';
  }
}

function sanitizeEmail(raw: unknown): string {
  const e = String(raw ?? '').trim().toLowerCase();
  if (!e || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e)) return '';
  return e.slice(0, 190);
}

function normKey(raw: string): string {
  return String(raw || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function safeCsvCell(raw: unknown): string {
  let s = String(raw ?? '');
  // Neutralize spreadsheet formula prefixes
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function buildTailoredEmail(lead: LeadRecord): { subject: string; body: string; mailtoUrl: string } {
  const focus = lead.products_traded || lead.category || 'global B2B commodities';
  const prefs = lead.trade_preferences ? ` (${lead.trade_preferences})` : '';
  const isSupplier = lead.role === 'supplier';

  const subject = isSupplier
    ? `Verified Supplier Partnership Inquiry – ${focus} | Trade Heaven (${lead.country})`
    : `Bulk Sourcing & Supply Opportunities – ${focus} | Trade Heaven (${lead.country})`;

  const bodyLines = isSupplier
    ? [
        `Hello ${lead.company_name} Export Team,`,
        '',
        `We are reaching out from Trade Heaven (https://tradeheaven.net) regarding verified international buyer inquiries for ${focus} in ${lead.country} and global markets.`,
        lead.trade_preferences ? `Noted trade preferences: ${lead.trade_preferences}.` : '',
        '',
        `Would your team be open to receiving qualified RFQ inquiries matching your export terms${prefs}? You can reply directly to this email with your current product specs and preferred Incoterms.`,
        '',
        'Best regards,',
        'Trade Heaven Global Trade Desk',
        'https://tradeheaven.net'
      ]
    : [
        `Hello ${lead.company_name} Procurement Team,`,
        '',
        `We are reaching out from Trade Heaven (https://tradeheaven.net) to share verified direct supplier options for ${focus} available for shipment to ${lead.country}.`,
        lead.trade_preferences ? `Noted sourcing preferences: ${lead.trade_preferences}.` : '',
        '',
        `Please reply with your current required quantity, grade specifications, and target Incoterms so we can introduce matching direct manufacturers/exporters.`,
        '',
        'Best regards,',
        'Trade Heaven Global Trade Desk',
        'https://tradeheaven.net'
      ];

  const body = bodyLines.filter((l, i) => !(l === '' && bodyLines[i - 1] === '')).join('\n');
  const mailtoUrl = `mailto:${encodeURIComponent(lead.email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  return { subject, body, mailtoUrl };
}

function buildWhatsappOutreach(lead: LeadRecord): { text: string; url: string } {
  const focus = lead.products_traded || lead.category || 'bulk commodities';
  const prefs = lead.trade_preferences ? ` (${lead.trade_preferences})` : '';
  const text =
    lead.role === 'supplier'
      ? `Hello ${lead.company_name}, this is Trade Heaven (tradeheaven.net). We have active global buyer inquiries for ${focus}${prefs}. Are you accepting new export orders? Please share your best FOB/CIF terms.`
      : `Hello ${lead.company_name}, this is Trade Heaven (tradeheaven.net). We connect ${lead.country} buyers directly with verified ${focus} suppliers${prefs}. Are you currently sourcing? Reply with your target specs & MOQ.`;
  const digits = sanitizeWhatsappDigits(lead.whatsapp_number);
  return {
    text,
    url: digits ? `https://wa.me/${digits}?text=${encodeURIComponent(text)}` : ''
  };
}

function mapSpreadsheetRow(row: Record<string, unknown>, idx: number, defaultCategory: string): LeadRecord | null {
  const get = (...keys: string[]): string => {
    const entries = Object.entries(row);
    for (const k of keys) {
      const target = k.toLowerCase().replace(/[^a-z0-9]/g, '');
      const found = entries.find(([ek]) => ek.toLowerCase().replace(/[^a-z0-9]/g, '') === target);
      if (found && found[1] !== null && found[1] !== undefined && String(found[1]).trim() !== '') {
        return String(found[1]).trim();
      }
    }
    return '';
  };

  const companyName = get('company_name', 'company', 'name', 'organization', 'business_name');
  if (!companyName || companyName.length < 2) return null;

  const roleStr = get('role', 'type', 'lead_type', 'entity_type').toLowerCase();
  const role: 'buyer' | 'supplier' = roleStr.includes('suppl') || roleStr.includes('export') || roleStr.includes('manuf')
    ? 'supplier'
    : 'buyer';

  const verifRaw = get('verification_status', 'verified', 'status').toLowerCase();
  const verificationStatus: 'Pending' | 'Verified' =
    verifRaw === 'verified' || verifRaw === 'true' || verifRaw === 'yes' ? 'Verified' : 'Pending';

  return {
    uid: `lead_csv_${Date.now()}_${idx}`,
    company_name: companyName.slice(0, 190),
    role,
    country: get('country', 'nation', 'market').slice(0, 100),
    city: get('city', 'region', 'state', 'location').slice(0, 120),
    category: (get('category', 'sector', 'industry') || defaultCategory).slice(0, 150),
    products_traded: get('products_traded', 'products', 'commodity', 'commodities', 'items').slice(0, 2000),
    email: sanitizeEmail(get('email', 'contact_email', 'business_email', 'mail')),
    whatsapp_number: sanitizeWhatsappDigits(get('whatsapp_number', 'whatsapp', 'phone', 'contact_phone', 'mobile', 'tel')),
    website: sanitizeSafeHttpUrl(get('website', 'official_website', 'url', 'domain', 'site')),
    verification_status: verificationStatus,
    source_url: sanitizeSafeHttpUrl(get('source_url', 'source', 'citation_url', 'verified_source_url')),
    trade_preferences: get('trade_preferences', 'preferences', 'incoterms', 'moq', 'terms').slice(0, 2000),
    notes: get('notes', 'note', 'remarks', 'description', 'overview').slice(0, 2000),
    selected: true
  };
}

function runLocalDuplicateCheck(rows: LeadRecord[], existingPortal: LeadRecord[]): LeadRecord[] {
  const dbEmails = new Set<string>();
  const dbWa = new Set<string>();
  const dbNC = new Set<string>();

  for (const ex of existingPortal) {
    if (ex.email) dbEmails.add(`${ex.role}|${ex.email}`);
    if (ex.whatsapp_number) dbWa.add(`${ex.role}|${ex.whatsapp_number}`);
    if (ex.company_name && ex.country) dbNC.add(`${ex.role}|${normKey(ex.company_name)}|${normKey(ex.country)}`);
  }

  const batchEmails = new Set<string>();
  const batchWa = new Set<string>();
  const batchNC = new Set<string>();

  return rows.map((row) => {
    const eKey = row.email ? `${row.role}|${row.email}` : '';
    const wKey = row.whatsapp_number ? `${row.role}|${row.whatsapp_number}` : '';
    const ncKey = row.company_name && row.country ? `${row.role}|${normKey(row.company_name)}|${normKey(row.country)}` : '';

    let isDuplicate = false;
    let duplicateReason = '';

    if (eKey && dbEmails.has(eKey)) {
      isDuplicate = true;
      duplicateReason = 'email (existing DB)';
    } else if (wKey && dbWa.has(wKey)) {
      isDuplicate = true;
      duplicateReason = 'whatsapp_number (existing DB)';
    } else if (ncKey && dbNC.has(ncKey)) {
      isDuplicate = true;
      duplicateReason = 'company_name+country (existing DB)';
    } else if (eKey && batchEmails.has(eKey)) {
      isDuplicate = true;
      duplicateReason = 'email (in batch)';
    } else if (wKey && batchWa.has(wKey)) {
      isDuplicate = true;
      duplicateReason = 'whatsapp_number (in batch)';
    } else if (ncKey && batchNC.has(ncKey)) {
      isDuplicate = true;
      duplicateReason = 'company_name+country (in batch)';
    }

    if (eKey) batchEmails.add(eKey);
    if (wKey) batchWa.add(wKey);
    if (ncKey) batchNC.add(ncKey);

    return {
      ...row,
      isDuplicate,
      duplicateReason
    };
  });
}

export const LeadDiscoveryCenter: React.FC<LeadDiscoveryCenterProps> = ({ authToken, onNotify }) => {
  const [countries, setCountries] = useState<string[]>(FALLBACK_COUNTRIES);
  const [commoditySuggestions, setCommoditySuggestions] = useState<string[]>([
    'EN590 diesel',
    'copper cathode',
    'ICUMSA 45 sugar',
    'aluminum ingot',
    'sunflower oil',
    'urea fertilizer',
    'solar panel',
    'stainless steel coil',
    'portland cement',
    'wheat flour',
    'arabica coffee beans',
    'HDPE resin'
  ]);
  const [existingPortalLeads, setExistingPortalLeads] = useState<LeadRecord[]>([]);

  // Safe batch controls (Test Mode default = 10)
  const [selectedCountry, setSelectedCountry] = useState('United Arab Emirates');
  const [categoryInput, setCategoryInput] = useState('EN590 diesel');
  const [roleToggle, setRoleToggle] = useState<RoleToggle>('both');
  const [batchSize, setBatchSize] = useState<(typeof BATCH_SIZES)[number]>(10);
  const [defaultPreferences, setDefaultPreferences] = useState('CIF / FOB, verified corporate trade terms');
  const [duplicateAction, setDuplicateAction] = useState<DuplicateAction>('skip');

  // Preview table state
  const [leads, setLeads] = useState<LeadRecord[]>([]);
  const [searchFilter, setSearchFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'NEW' | 'DUPLICATE' | 'VERIFIED' | 'PENDING'>('ALL');
  const [roleFilter, setRoleFilter] = useState<'ALL' | 'buyer' | 'supplier'>('ALL');
  const [editingLead, setEditingLead] = useState<LeadRecord | null>(null);

  // Operational states
  const [isDiscovering, setIsDiscovering] = useState(false);
  const [isCheckingDupes, setIsCheckingDupes] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [statusBanner, setStatusBanner] = useState<{ type: 'info' | 'success' | 'warning' | 'error'; text: string } | null>(null);
  const [lastImportResult, setLastImportResult] = useState<BulkImportResult | null>(null);
  const [phpBackendMode, setPhpBackendMode] = useState<'unknown' | 'php_mysql' | 'preview_node'>('unknown');

  // Outreach modal state (max 20 emails per batch)
  const [emailModalOpen, setEmailModalOpen] = useState(false);
  const [emailMode, setEmailMode] = useState<'queue' | 'send'>('queue');
  const [emailConfirmed, setEmailConfirmed] = useState(false);
  const [isSendingEmails, setIsSendingEmails] = useState(false);
  const [emailBatchSummary, setEmailBatchSummary] = useState<string>('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const notify = useCallback(
    (type: 'success' | 'error' | 'info', message: string) => {
      onNotify?.(type, message);
      setStatusBanner({ type: type === 'error' ? 'error' : type === 'success' ? 'success' : 'info', text: message });
    },
    [onNotify]
  );

  const authHeaders = useMemo(() => {
    const h: Record<string, string> = { 'Content-Type': 'application/json' };
    if (authToken) {
      h.Authorization = `Bearer ${authToken}`;
      h['X-Admin-Key'] = authToken;
    }
    return h;
  }, [authToken]);

  // Load portal metadata + existing saved companies for preview deduplication
  const loadPortalContext = useCallback(async () => {
    const metaRes = await fetchJsonSafeLead('/api/v1/admin/auto-buyers/commodities', {
      headers: authHeaders,
      cache: 'no-store'
    });
    if (metaRes.ok && metaRes.data) {
      if (Array.isArray(metaRes.data?.countries) && metaRes.data.countries.length > 0) {
        setCountries(
          metaRes.data.countries
            .map((c: any) => String(c.name || ''))
            .filter((n: string) => Boolean(n) && !/\bindia\b/i.test(n))
        );
      }
      if (Array.isArray(metaRes.data?.commodities) && metaRes.data.commodities.length > 0) {
        setCommoditySuggestions(metaRes.data.commodities.map((c: any) => String(c.name || '')).filter(Boolean));
      }
    }

    let mapped: LeadRecord[] = [];
    const catRes = await fetchJsonSafeLead('/assets/uploads/custom-catalog-store.json', { cache: 'no-store' });
    if (catRes.ok && Array.isArray(catRes.data?.companies)) {
      mapped = catRes.data.companies
        .filter((c: any) => c && (c.companyName || c.name))
        .map((c: any, idx: number) => ({
          uid: String(c.id || `portal_${idx}`),
          company_name: String(c.companyName || c.name || '').trim(),
          role: String(c.role || 'BUYER').toUpperCase() === 'SUPPLIER' ? 'supplier' : 'buyer',
          country: String(c.country || '').trim(),
          city: String(c.city || '').trim(),
          category: String(c.primaryCategory || '').trim(),
          products_traded: Array.isArray(c.products) ? c.products.join(', ') : String(c.products || ''),
          email: sanitizeEmail(c.contactEmail || c.email),
          whatsapp_number: sanitizeWhatsappDigits(c.whatsapp || c.contactPhone || c.phone),
          website: sanitizeSafeHttpUrl(c.website),
          verification_status: c.isVerifiedKYC ? 'Verified' : 'Pending',
          source_url: sanitizeSafeHttpUrl(c.verifiedSourceUrl || c.website),
          trade_preferences: Array.isArray(c.certifications) ? c.certifications.join(', ') : '',
          notes: String(c.description || '').slice(0, 400),
          selected: true
        }));
    }

    // Secondary fallback: extract verified saved records from autoBuyerRuns.json on static/cPanel hosts
    if (mapped.length === 0) {
      const runsRes = await fetchJsonSafeLead('/data/autoBuyerRuns.json', { cache: 'no-store' });
      if (runsRes.ok && Array.isArray(runsRes.data?.reports)) {
        const seen = new Set<string>();
        runsRes.data.reports.forEach((rep: any) => {
          const recs = Array.isArray(rep?.records) ? rep.records : [];
          recs.forEach((r: any, idx: number) => {
            if (r?.status !== 'google_verified_saved' || !r?.companyName) return;
            const key = `${String(r.role || '').toLowerCase()}|${normKey(r.companyName)}|${normKey(r.country || '')}`;
            if (seen.has(key)) return;
            seen.add(key);
            mapped.push({
              uid: String(r.entityId || `run_${idx}`),
              company_name: String(r.companyName || '').trim(),
              role: String(r.role || 'BUYER').toUpperCase() === 'SUPPLIER' ? 'supplier' : 'buyer',
              country: String(r.country || '').trim(),
              city: String(r.city || '').trim(),
              category: String(r.commodity || '').trim(),
              products_traded: String(r.commodity || '').trim(),
              email: sanitizeEmail(r.email),
              whatsapp_number: sanitizeWhatsappDigits(r.phone),
              website: sanitizeSafeHttpUrl(r.website),
              verification_status: 'Verified',
              source_url: sanitizeSafeHttpUrl(r.verifiedSourceUrl || r.website),
              trade_preferences: '',
              notes: String(r.note || '').slice(0, 400),
              selected: true
            });
          });
        });
      }
    }

    setExistingPortalLeads(mapped);
  }, [authHeaders]);

  useEffect(() => {
    void loadPortalContext();
  }, [loadPortalContext]);

  // Run strict duplicate check (PHP MySQL first; falls back to existing portal store in preview)
  const checkDuplicates = useCallback(
    async (rows: LeadRecord[]) => {
      if (rows.length === 0) return rows;
      setIsCheckingDupes(true);
      try {
        const res = await fetch('/api/bulk_import_leads.php', {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({
            mode: 'check_only',
            leads: rows.map(({ uid, isDuplicate, duplicateReason, existingId, selected, saveResult, saveMessage, ...payload }) => payload)
          })
        });
        const ctype = (res.headers.get('content-type') || '').toLowerCase();
        if (res.ok && ctype.includes('application/json')) {
          const data = await res.json();
          setPhpBackendMode('php_mysql');
          const resArr = Array.isArray(data?.results) ? data.results : [];
          return rows.map((row, idx) => {
            const match = resArr.find((r: any) => r.index === idx);
            return {
              ...row,
              isDuplicate: Boolean(match?.is_duplicate),
              duplicateReason: String(match?.duplicate_reason || ''),
              existingId: match?.existing_id ?? null
            };
          });
        }
        setPhpBackendMode('preview_node');
      } catch {
        setPhpBackendMode('preview_node');
      } finally {
        setIsCheckingDupes(false);
      }
      return runLocalDuplicateCheck(rows, existingPortalLeads);
    },
    [authHeaders, existingPortalLeads]
  );

  // Safe test batch discovery
  const handleRunSafeDiscovery = async () => {
    const commodity = categoryInput.trim();
    if (!commodity) {
      notify('error', 'Enter a category or commodity before starting discovery.');
      return;
    }
    setIsDiscovering(true);
    setStatusBanner({
      type: 'info',
      text: `Running safe test batch (${batchSize} target max) for ${roleToggle.toUpperCase()} — "${commodity}" in ${selectedCountry}...`
    });
    const roles: Array<'BUYER' | 'SUPPLIER'> =
      roleToggle === 'both' ? ['BUYER', 'SUPPLIER'] : [roleToggle === 'supplier' ? 'SUPPLIER' : 'BUYER'];
    const collected: LeadRecord[] = [];
    let quotaHit = false;

    try {
      for (const r of roles) {
        if (collected.length >= batchSize) break;
        const res = await fetch('/api/v1/admin/auto-buyers/discover-and-verify', {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({
            role: r,
            commodity,
            country: selectedCountry,
            wave: 1,
            saveVerified: false, // Keep in preview table so admin checks duplicates before saving!
            requireWebsiteMatch: false,
            excludeNames: leads.map((l) => l.company_name.toLowerCase()),
            excludeDomains: leads
              .map((l) => {
                try {
                  return new URL(l.website).hostname.replace(/^www\./, '');
                } catch {
                  return '';
                }
              })
              .filter(Boolean)
          })
        });
        const data = await res.json().catch(() => ({}));
        if (data?.rateLimited) {
          quotaHit = true;
          break;
        }
        const recs = Array.isArray(data?.records) ? data.records : [];
        for (const rec of recs) {
          if (collected.length >= batchSize) break;
          if (rec.status === 'india_excluded' || rec.status === 'directory_rejected') continue;
          collected.push({
            uid: `disc_${Date.now()}_${collected.length}_${Math.random().toString(36).slice(2, 6)}`,
            company_name: String(rec.companyName || '').trim(),
            role: r === 'SUPPLIER' ? 'supplier' : 'buyer',
            country: String(rec.country || selectedCountry).trim(),
            city: String(rec.city || '').trim(),
            category: commodity,
            products_traded: commodity,
            email: sanitizeEmail(rec.email),
            whatsapp_number: sanitizeWhatsappDigits(rec.phone),
            website: sanitizeSafeHttpUrl(rec.website),
            verification_status:
              rec.status === 'google_verified_preview' || rec.status === 'google_verified_saved'
                ? 'Verified'
                : 'Pending',
            source_url: sanitizeSafeHttpUrl(rec.verifiedSourceUrl || rec.website),
            trade_preferences: defaultPreferences.trim(),
            notes: String(rec.note || '').slice(0, 500),
            selected: true
          });
        }
      }

      if (quotaHit) {
        setStatusBanner({
          type: 'warning',
          text: 'Live Google Search Grounding hit your Gemini API quota (HTTP 429). Use the CSV/Excel Bulk Uploader or "Load Existing Portal Leads" below to test deduplication, MySQL export, and one-click Email/WhatsApp outreach immediately.'
        });
        return;
      }

      if (collected.length === 0) {
        setStatusBanner({
          type: 'warning',
          text: 'No new verified candidates returned for this batch. Try a broader commodity keyword or upload a CSV/Excel list.'
        });
        return;
      }

      const checked = await checkDuplicates([...collected, ...leads]);
      setLeads(checked);
      notify('success', `Discovered ${collected.length} candidate lead(s). Duplicates are highlighted in yellow for review before saving.`);
    } catch (err: any) {
      notify('error', `Discovery batch failed: ${err?.message || 'network error'}`);
    } finally {
      setIsDiscovering(false);
    }
  };

  // CSV / Excel bulk upload into the exact same verification & dedupe pipeline
  const handleFileUpload = async (file: File | null) => {
    if (!file) return;
    const lower = file.name.toLowerCase();
    try {
      let rawRows: Record<string, unknown>[] = [];
      if (lower.endsWith('.csv') || lower.endsWith('.tsv')) {
        const text = await file.text();
        const parsed = Papa.parse<Record<string, unknown>>(text, {
          header: true,
          skipEmptyLines: true
        });
        rawRows = Array.isArray(parsed.data) ? parsed.data : [];
      } else if (/\.(xlsx|xls|ods)$/i.test(lower)) {
        const buf = await file.arrayBuffer();
        const wb = XLSX.read(buf, { type: 'array' });
        const firstSheet = wb.SheetNames[0];
        if (firstSheet) {
          rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[firstSheet], {
            defval: ''
          });
        }
      } else {
        notify('error', 'Unsupported file format. Upload .csv, .xlsx, .xls, or .ods.');
        return;
      }

      const mapped = rawRows
        .map((r, i) => mapSpreadsheetRow(r, i, categoryInput.trim() || 'Global Trade'))
        .filter((x): x is LeadRecord => x !== null)
        .slice(0, 250);

      if (mapped.length === 0) {
        notify('error', 'No valid company rows found. Make sure your file has a company_name (or Company) column.');
        return;
      }

      const checked = await checkDuplicates([...mapped, ...leads]);
      setLeads(checked);
      notify('success', `Imported ${mapped.length} row(s) from "${file.name}" and ran strict duplicate checks.`);
    } catch (err: any) {
      notify('error', `Could not parse spreadsheet: ${err?.message || 'invalid file'}`);
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // Load real verified records already on Trade Heaven portal for instant testing/outreach
  const handleLoadExistingPortal = async () => {
    if (existingPortalLeads.length === 0) {
      notify(
        'info',
        'No saved portal companies found on this host yet. Upload public/assets/uploads/custom-catalog-store.json (or public/data/autoBuyerRuns.json) to cPanel, or use the CSV/Excel uploader below.'
      );
      return;
    }
    const subset = existingPortalLeads.slice(0, batchSize).map((item) => ({
      ...item,
      uid: `existing_${item.uid}_${Math.random().toString(36).slice(2, 5)}`,
      trade_preferences: item.trade_preferences || defaultPreferences.trim(),
      selected: true
    }));
    const checked = await checkDuplicates(subset);
    setLeads(checked);
    notify(
      'info',
      `Loaded ${subset.length} verified Trade Heaven company record(s) into the preview table. Notice existing duplicates are flagged in yellow.`
    );
  };

  // Download starter CSV template matching exact MySQL schema
  const handleDownloadTemplate = () => {
    const headers = [
      'company_name',
      'role',
      'country',
      'city',
      'category',
      'products_traded',
      'email',
      'whatsapp_number',
      'website',
      'verification_status',
      'source_url',
      'trade_preferences',
      'notes'
    ];
    const sample = [
      [
        'Atlas Fuel Oil',
        'supplier',
        'United Arab Emirates',
        'Dubai',
        'Energy & Petroleum',
        'EN590 diesel, Jet A1',
        'info@atlasfueloil.com',
        '971553886652',
        'https://www.atlasfueloil.com',
        'Verified',
        'https://www.atlasfueloil.com',
        'FOB Fujairah / CIF, MOQ 5000 MT',
        'Direct verified petroleum supplier'
      ],
      [
        'Sample Bulk Buyer LLC',
        'buyer',
        'Germany',
        'Hamburg',
        'Metals, Minerals & Metallurgy',
        'Copper cathode 99.99%',
        'procurement@example-company.de',
        '49401234567',
        'https://www.example-company.de',
        'Pending',
        'https://www.example-company.de',
        'CIF Hamburg, MOQ 100 MT, LC at sight',
        'Replace with real buyer row before importing'
      ]
    ];
    const csv = [
      headers.map(safeCsvCell).join(','),
      ...sample.map((r) => r.map(safeCsvCell).join(','))
    ].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'trade-heaven-leads-template.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Bulk save approved rows to MySQL via api/bulk_import_leads.php (single transaction)
  const handleBulkSave = async () => {
    const approved = leads.filter((l) => l.selected && l.company_name.trim() && l.country.trim());
    if (approved.length === 0) {
      notify('error', 'Select at least one valid row to save.');
      return;
    }

    setIsSaving(true);
    setLastImportResult(null);
    try {
      const payload = approved.map(
        ({ uid, isDuplicate, duplicateReason, existingId, selected, saveResult, saveMessage, ...rest }) => rest
      );
      const res = await fetch('/api/bulk_import_leads.php', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          mode: 'commit',
          duplicate_action: duplicateAction,
          leads: payload
        })
      });

      const ctype = (res.headers.get('content-type') || '').toLowerCase();
      if (res.ok && ctype.includes('application/json')) {
        const data = await res.json();
        setPhpBackendMode('php_mysql');
        const resultSummary: BulkImportResult = {
          inserted: Number(data?.inserted || 0),
          skipped_duplicates: Number(data?.skipped_duplicates || 0),
          updated: Number(data?.updated || 0),
          errors: Array.isArray(data?.errors) ? data.errors : [],
          targetLabel: 'MySQL (buyers & suppliers tables)'
        };
        setLastImportResult(resultSummary);
        const resArr = Array.isArray(data?.results) ? data.results : [];
        const approvedUids = approved.map((a) => a.uid);
        setLeads((prev) =>
          prev.map((row) => {
            const idx = approvedUids.indexOf(row.uid);
            if (idx === -1) return row;
            const itemRes = resArr.find((r: any) => r.index === idx);
            if (!itemRes) return row;
            return {
              ...row,
              saveResult: itemRes.status,
              saveMessage: itemRes.message
            };
          })
        );
        notify(
          'success',
          `MySQL transaction complete — Inserted: ${resultSummary.inserted}, Updated: ${resultSummary.updated}, Skipped duplicates: ${resultSummary.skipped_duplicates}.`
        );
        return;
      }

      if (res.status === 404 || !ctype.includes('application/json')) {
        setPhpBackendMode('preview_node');
        setStatusBanner({
          type: 'warning',
          text: 'PHP endpoint /api/bulk_import_leads.php is not active on this host. Upload backend/api/bulk_import_leads.php and backend/migrations/2026_lead_discovery_center.sql to your BigRock cPanel server to save directly into MySQL. Use "Export Clean CSV" below anytime.'
        });
        return;
      }

      const errData = await res.json().catch(() => ({}));
      notify('error', errData?.error || `Save failed (HTTP ${res.status}).`);
    } catch (err: any) {
      notify('error', `Bulk save failed: ${err?.message || 'network error'}`);
    } finally {
      setIsSaving(false);
    }
  };

  // Copy WhatsApp outreach list CSV (Name, Role, Country, WhatsApp Number, Pre-filled Link)
  const buildWhatsappCsv = (targetRows: LeadRecord[]): string => {
    const headers = ['Name', 'Role', 'Country', 'WhatsApp Number', 'Pre-filled Link'];
    const rows = targetRows
      .filter((r) => Boolean(sanitizeWhatsappDigits(r.whatsapp_number)))
      .map((r) => {
        const wa = buildWhatsappOutreach(r);
        return [r.company_name, r.role, r.country, r.whatsapp_number, wa.url];
      });
    return [headers.map(safeCsvCell).join(','), ...rows.map((r) => r.map(safeCsvCell).join(','))].join('\r\n');
  };

  const handleCopyWhatsappCsv = async () => {
    const source = leads.some((l) => l.selected) ? leads.filter((l) => l.selected) : leads;
    const withWa = source.filter((r) => Boolean(sanitizeWhatsappDigits(r.whatsapp_number)));
    if (withWa.length === 0) {
      notify('info', 'No selected records have a valid WhatsApp/phone number with country code.');
      return;
    }
    const csv = buildWhatsappCsv(withWa);
    try {
      await navigator.clipboard.writeText(csv);
      notify('success', `Copied WhatsApp CSV list (${withWa.length} contacts with pre-filled wa.me links) to clipboard.`);
    } catch {
      // Fallback download if clipboard blocked in iframe
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'trade-heaven-whatsapp-outreach.csv';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      notify('info', `Clipboard unavailable — downloaded WhatsApp CSV (${withWa.length} contacts).`);
    }
  };

  const handleExportCleanCsv = () => {
    const rowsToExport = leads.filter((l) => (duplicateAction === 'skip' ? !l.isDuplicate : true));
    if (rowsToExport.length === 0) {
      notify('info', 'No leads available to export.');
      return;
    }
    const headers = [
      'company_name',
      'role',
      'country',
      'city',
      'category',
      'products_traded',
      'email',
      'whatsapp_number',
      'website',
      'verification_status',
      'source_url',
      'trade_preferences',
      'notes'
    ];
    const csv = [
      headers.map(safeCsvCell).join(','),
      ...rowsToExport.map((r) => headers.map((h) => safeCsvCell((r as any)[h])).join(','))
    ].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `trade-heaven-verified-leads-${Date.now()}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const selectedEmailLeads = useMemo(
    () => leads.filter((l) => l.selected && Boolean(l.email)).slice(0, 20),
    [leads]
  );

  const handleDispatchBulkEmails = async () => {
    if (!emailConfirmed || selectedEmailLeads.length === 0) return;
    setIsSendingEmails(true);
    setEmailBatchSummary('');
    try {
      const messages = selectedEmailLeads.map((lead) => {
        const draft = buildTailoredEmail(lead);
        return {
          to_email: lead.email,
          company_name: lead.company_name,
          role: lead.role,
          country: lead.country,
          subject: draft.subject,
          body: draft.body
        };
      });

      const res = await fetch('/api/send_outreach_email.php', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          mode: emailMode,
          confirmed: true,
          messages
        })
      });
      if (res.status === 404) {
        setEmailBatchSummary(
          'PHP endpoint /api/send_outreach_email.php is not active in Node preview. Use the individual "Open mailto" buttons below for instant zero-spam-risk outreach, or upload api/send_outreach_email.php to your BigRock cPanel server.'
        );
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setEmailBatchSummary(data?.error || `Dispatch failed (HTTP ${res.status}).`);
        return;
      }
      setEmailBatchSummary(
        `Batch ${data.batch_id} complete (${data.mode}) — Sent: ${data.sent || 0}, Queued: ${data.queued || 0}, Skipped (24h dedupe): ${data.skipped || 0}, Failed: ${data.failed || 0}.`
      );
      setEmailConfirmed(false);
    } catch (err: any) {
      setEmailBatchSummary(`Request error: ${err?.message || 'network failure'}`);
    } finally {
      setIsSendingEmails(false);
    }
  };

  const filteredLeads = useMemo(() => {
    const q = searchFilter.trim().toLowerCase();
    return leads.filter((l) => {
      if (roleFilter !== 'ALL' && l.role !== roleFilter) return false;
      if (statusFilter === 'NEW' && l.isDuplicate) return false;
      if (statusFilter === 'DUPLICATE' && !l.isDuplicate) return false;
      if (statusFilter === 'VERIFIED' && l.verification_status !== 'Verified') return false;
      if (statusFilter === 'PENDING' && l.verification_status !== 'Pending') return false;
      if (!q) return true;
      return (
        l.company_name.toLowerCase().includes(q) ||
        l.country.toLowerCase().includes(q) ||
        l.category.toLowerCase().includes(q) ||
        l.email.toLowerCase().includes(q) ||
        l.whatsapp_number.includes(q)
      );
    });
  }, [leads, roleFilter, statusFilter, searchFilter]);

  const counts = useMemo(() => {
    const dupes = leads.filter((l) => l.isDuplicate).length;
    const selected = leads.filter((l) => l.selected).length;
    const withEmail = leads.filter((l) => Boolean(l.email)).length;
    const withWa = leads.filter((l) => Boolean(sanitizeWhatsappDigits(l.whatsapp_number))).length;
    return { total: leads.length, dupes, clean: leads.length - dupes, selected, withEmail, withWa };
  }, [leads]);

  const allFilteredSelected = filteredLeads.length > 0 && filteredLeads.every((l) => l.selected);

  return (
    <div className="space-y-6 scroll-mt-4" data-testid="lead-discovery-center">
      {/* Header */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-bold text-slate-900">
                  Global Verified Lead Discovery, Bulk Importer & Outreach Center
                </h2>
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                  Test Mode Safe (Default: 10)
                </span>
                {phpBackendMode === 'php_mysql' && (
                  <span className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
                    MySQL PHP Connected
                  </span>
                )}
              </div>
              <p className="mt-1 text-sm text-slate-600">
                Safe batch lead discovery, CSV/Excel bulk import, strict email/WhatsApp/company+country duplicate checks, transactional BigRock MySQL saving, and one-click tailored Email & WhatsApp outreach.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-4 w-4 text-slate-500" />
              CSV Template
            </button>
            <button
              type="button"
              onClick={() => void handleLoadExistingPortal()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100"
            >
              <Database className="h-4 w-4" />
              Load Portal Leads ({existingPortalLeads.length})
            </button>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-6">
          {[
            { label: 'Loaded Rows', value: counts.total, cls: 'text-slate-900' },
            { label: 'New (Clean)', value: counts.clean, cls: 'text-emerald-700' },
            { label: 'Duplicates Flagged', value: counts.dupes, cls: 'text-amber-700' },
            { label: 'Selected Rows', value: counts.selected, cls: 'text-blue-700' },
            { label: 'With Email', value: counts.withEmail, cls: 'text-slate-900' },
            { label: 'With WhatsApp', value: counts.withWa, cls: 'text-emerald-700' }
          ].map((kpi) => (
            <div key={kpi.label} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
              <div className="text-[11px] font-medium text-slate-500">{kpi.label}</div>
              <div className={`mt-0.5 text-xl font-bold ${kpi.cls}`}>{kpi.value}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Status Banner */}
      {statusBanner && (
        <div
          className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
            statusBanner.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : statusBanner.type === 'warning'
                ? 'border-amber-300 bg-amber-50 text-amber-900'
                : statusBanner.type === 'error'
                  ? 'border-rose-200 bg-rose-50 text-rose-900'
                  : 'border-blue-200 bg-blue-50 text-blue-900'
          }`}
        >
          <div className="flex items-start gap-2">
            {statusBanner.type === 'success' ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            )}
            <span>{statusBanner.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusBanner(null)}
            className="text-current opacity-60 hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Dual Intake Panel: Safe Batch Discovery + CSV/Excel Bulk Uploader */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Safe Batch Discovery */}
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-slate-700">
              <Globe className="h-4 w-4 text-blue-600" />
              1. Safe Batch Discovery (Test Mode First)
            </h3>
            <span className="text-[11px] font-medium text-slate-500">
              Capped to protect API quotas & PHP timeouts
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="min-w-0">
              <label className="mb-1 block text-xs font-semibold text-slate-700">Country</label>
              <select
                value={selectedCountry}
                onChange={(e) => setSelectedCountry(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
              >
                {countries.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="min-w-0">
              <label className="mb-1 block text-xs font-semibold text-slate-700">Category / Commodity</label>
              <input
                type="text"
                list="th-lead-commodity-list"
                value={categoryInput}
                onChange={(e) => setCategoryInput(e.target.value)}
                placeholder="e.g. EN590 diesel"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
              />
              <datalist id="th-lead-commodity-list">
                {commoditySuggestions.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </div>
            <div className="min-w-0">
              <label className="mb-1 block text-xs font-semibold text-slate-700">Role Toggle</label>
              <div className="grid grid-cols-3 gap-1.5">
                {(['buyer', 'supplier', 'both'] as RoleToggle[]).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRoleToggle(r)}
                    className={`rounded-lg border px-2 py-2 text-xs font-semibold capitalize whitespace-nowrap ${
                      roleToggle === r
                        ? 'border-blue-600 bg-blue-50 text-blue-700'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>
            <div className="min-w-0">
              <label className="mb-1 block text-xs font-semibold text-slate-700">Batch Size</label>
              <select
                value={batchSize}
                onChange={(e) => setBatchSize(Number(e.target.value) as (typeof BATCH_SIZES)[number])}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
              >
                <option value={10}>10 (Safe Test Batch)</option>
                <option value={25}>25 per run</option>
                <option value={50}>50 per run</option>
                <option value={100}>100 per run (Max)</option>
              </select>
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Default Trade Preferences (applied to discovered/imported outreach)
              </label>
              <input
                type="text"
                value={defaultPreferences}
                onChange={(e) => setDefaultPreferences(e.target.value)}
                placeholder="e.g. CIF / FOB, MOQ 100 MT, LC at sight"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
              />
            </div>
            <button
              type="button"
              disabled={isDiscovering}
              onClick={() => void handleRunSafeDiscovery()}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {isDiscovering ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
              Run Batch Discovery ({batchSize})
            </button>
          </div>
        </div>

        {/* CSV / Excel Bulk Uploader */}
        <div className="flex flex-col justify-between space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-4">
          <div className="space-y-2">
            <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-slate-700">
              <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
              2. CSV / Excel Bulk Uploader
            </h3>
            <p className="text-xs text-slate-600">
              Upload external lists (`.csv`, `.xlsx`, `.xls`, `.ods`) directly into the exact same duplicate-checking & outreach pipeline.
            </p>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.tsv,.xlsx,.xls,.ods"
            className="hidden"
            onChange={(e) => void handleFileUpload(e.target.files?.[0] || null)}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center transition hover:border-blue-500 hover:bg-blue-50"
          >
            <Upload className="h-6 w-6 text-blue-600" />
            <span className="text-xs font-bold text-slate-800">Click to Upload CSV / Excel Sheet</span>
            <span className="text-[11px] text-slate-500">Auto-maps email, whatsapp, country, preferences</span>
          </button>
        </div>
      </div>

      {/* Bulk Save Transaction Result Card */}
      {lastImportResult && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-bold text-emerald-900">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              Bulk Save Complete — {lastImportResult.targetLabel}
            </div>
            <div className="flex flex-wrap gap-3 text-xs font-semibold">
              <span className="text-emerald-800">Inserted: {lastImportResult.inserted}</span>
              <span className="text-blue-800">Updated: {lastImportResult.updated}</span>
              <span className="text-amber-800">Skipped Duplicates: {lastImportResult.skipped_duplicates}</span>
              <span className="text-rose-800">Errors: {lastImportResult.errors.length}</span>
            </div>
          </div>
          {lastImportResult.errors.length > 0 && (
            <ul className="mt-2 list-disc pl-5 text-xs text-rose-800">
              {lastImportResult.errors.slice(0, 10).map((e, i) => (
                <li key={i}>{e}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Preview Table, Duplicate Control & One-Click Outreach Toolbar */}
      <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-bold uppercase tracking-wide text-slate-700">
              3. Review, Deduplicate & Outreach ({filteredLeads.length})
            </h3>
            <button
              type="button"
              disabled={isCheckingDupes || leads.length === 0}
              onClick={async () => {
                const rechecked = await checkDuplicates(leads);
                setLeads(rechecked);
                notify('info', 'Re-ran duplicate detection across all preview rows.');
              }}
              className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw className={`h-3 w-3 ${isCheckingDupes ? 'animate-spin' : ''}`} />
              Re-Check Duplicates
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={duplicateAction}
              onChange={(e) => setDuplicateAction(e.target.value as DuplicateAction)}
              className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-900"
            >
              <option value="skip">On Duplicate: Skip Duplicates</option>
              <option value="merge_missing">On Duplicate: Merge/Update Missing Fields</option>
            </select>

            <button
              type="button"
              disabled={leads.length === 0 || isSaving}
              onClick={() => void handleBulkSave()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {isSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              Bulk Save to MySQL ({counts.selected})
            </button>

            <button
              type="button"
              disabled={selectedEmailLeads.length === 0}
              onClick={() => {
                setEmailBatchSummary('');
                setEmailConfirmed(false);
                setEmailModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              <Mail className="h-3.5 w-3.5" />
              One-Click Email ({selectedEmailLeads.length}/20)
            </button>

            <button
              type="button"
              disabled={counts.withWa === 0}
              onClick={() => void handleCopyWhatsappCsv()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50"
            >
              <ClipboardCopy className="h-3.5 w-3.5" />
              Copy WhatsApp List (CSV)
            </button>

            <button
              type="button"
              disabled={leads.length === 0}
              onClick={handleExportCleanCsv}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
            placeholder="Search company, country, email, WhatsApp..."
            className="min-w-[220px] flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
          />
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as any)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
          >
            <option value="ALL">All Roles</option>
            <option value="buyer">Buyers Only</option>
            <option value="supplier">Suppliers Only</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
          >
            <option value="ALL">All Statuses</option>
            <option value="NEW">New / Non-Duplicate</option>
            <option value="DUPLICATE">Duplicates Flagged</option>
            <option value="VERIFIED">Verified</option>
            <option value="PENDING">Pending</option>
          </select>
          {leads.length > 0 && (
            <button
              type="button"
              onClick={() => setLeads([])}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-600 hover:bg-rose-50 hover:text-rose-700"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear Table
            </button>
          )}
        </div>

        {/* Table */}
        {filteredLeads.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 py-14 text-center">
            <Users className="mx-auto h-8 w-8 text-slate-400" />
            <p className="mt-2 text-sm font-semibold text-slate-700">No leads loaded yet</p>
            <p className="mt-1 text-xs text-slate-500">
              Run a safe test batch (10), upload a CSV/Excel file, or click <strong>Load Portal Leads</strong> above.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-slate-50 text-left font-semibold text-slate-600">
                <tr>
                  <th className="px-3 py-2.5">
                    <input
                      type="checkbox"
                      checked={allFilteredSelected}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        const visibleSet = new Set(filteredLeads.map((r) => r.uid));
                        setLeads((prev) =>
                          prev.map((row) => (visibleSet.has(row.uid) ? { ...row, selected: checked } : row))
                        );
                      }}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600"
                    />
                  </th>
                  <th className="px-3 py-2.5">Company & Location</th>
                  <th className="px-3 py-2.5">Role / Category</th>
                  <th className="px-3 py-2.5">Status & Duplicate Flag</th>
                  <th className="px-3 py-2.5">Email & WhatsApp</th>
                  <th className="px-3 py-2.5">Preferences</th>
                  <th className="px-3 py-2.5 text-right">One-Click Outreach</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {filteredLeads.map((lead) => {
                  const emailDraft = lead.email ? buildTailoredEmail(lead) : null;
                  const waDraft = lead.whatsapp_number ? buildWhatsappOutreach(lead) : null;
                  return (
                    <tr
                      key={lead.uid}
                      className={lead.isDuplicate ? 'bg-amber-50/40 hover:bg-amber-50/70' : 'hover:bg-slate-50'}
                    >
                      <td className="px-3 py-2.5 align-top">
                        <input
                          type="checkbox"
                          checked={Boolean(lead.selected)}
                          onChange={(e) =>
                            setLeads((prev) =>
                              prev.map((r) => (r.uid === lead.uid ? { ...r, selected: e.target.checked } : r))
                            )
                          }
                          className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600"
                        />
                      </td>
                      <td className="px-3 py-2.5 align-top">
                        <div className="font-semibold text-slate-900">{lead.company_name}</div>
                        <div className="text-[11px] text-slate-500">
                          {[lead.city, lead.country].filter(Boolean).join(', ') || 'No location'}
                        </div>
                        {lead.website && (
                          <a
                            href={lead.website}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-0.5 inline-flex items-center gap-1 text-[10px] text-blue-700 hover:underline"
                          >
                            {lead.website.replace(/^https?:\/\//i, '').slice(0, 30)}
                            <ExternalLink className="h-2.5 w-2.5" />
                          </a>
                        )}
                      </td>
                      <td className="px-3 py-2.5 align-top">
                        <span
                          className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                            lead.role === 'supplier'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-blue-100 text-blue-800'
                          }`}
                        >
                          {lead.role}
                        </span>
                        <div className="mt-1 font-medium text-slate-800">{lead.category || '—'}</div>
                        <div className="max-w-[180px] truncate text-[10px] text-slate-500">
                          {lead.products_traded}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 align-top space-y-1">
                        <button
                          type="button"
                          onClick={() =>
                            setLeads((prev) =>
                              prev.map((r) =>
                                r.uid === lead.uid
                                  ? {
                                      ...r,
                                      verification_status:
                                        r.verification_status === 'Verified' ? 'Pending' : 'Verified'
                                    }
                                  : r
                              )
                            )
                          }
                          className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            lead.verification_status === 'Verified'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {lead.verification_status}
                        </button>
                        {lead.isDuplicate && (
                          <div className="inline-flex items-center gap-1 rounded border border-amber-300 bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                            <AlertTriangle className="h-2.5 w-2.5" />
                            Duplicate: {lead.duplicateReason}
                          </div>
                        )}
                        {lead.saveResult && (
                          <div className="text-[10px] font-semibold text-emerald-700">
                            {lead.saveResult}: {lead.saveMessage}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2.5 align-top space-y-1">
                        <div className="text-[11px] text-slate-800">{lead.email || <span className="text-slate-400">No email</span>}</div>
                        <div className="text-[11px] text-slate-600">
                          {lead.whatsapp_number ? `+${lead.whatsapp_number}` : <span className="text-slate-400">No WhatsApp</span>}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 align-top">
                        <div className="max-w-[170px] truncate text-[11px] text-slate-600" title={lead.trade_preferences}>
                          {lead.trade_preferences || '—'}
                        </div>
                        {lead.source_url && (
                          <a
                            href={lead.source_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-0.5 inline-flex items-center gap-1 text-[10px] text-slate-500 hover:text-blue-700"
                          >
                            Source <ExternalLink className="h-2.5 w-2.5" />
                          </a>
                        )}
                      </td>
                      <td className="px-3 py-2.5 align-top">
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          {emailDraft ? (
                            <a
                              href={emailDraft.mailtoUrl}
                              className="inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-2 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-100"
                              title="Open tailored email in mail client"
                            >
                              <Mail className="h-3 w-3" />
                              Email
                            </a>
                          ) : (
                            <span className="rounded border border-slate-200 px-2 py-1 text-[10px] text-slate-400">No Email</span>
                          )}

                          {waDraft ? (
                            <a
                              href={waDraft.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100"
                              title="Open WhatsApp with pre-filled message"
                            >
                              <MessageCircle className="h-3 w-3" />
                              WhatsApp
                            </a>
                          ) : (
                            <span className="rounded border border-slate-200 px-2 py-1 text-[10px] text-slate-400">No WA</span>
                          )}

                          <button
                            type="button"
                            onClick={() => setEditingLead({ ...lead })}
                            className="rounded border border-slate-200 p-1 text-slate-600 hover:bg-slate-100"
                            title="Edit lead details"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Edit Lead Modal */}
      {editingLead && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-3">
              <h4 className="text-base font-bold text-slate-900">Edit Lead Record</h4>
              <button type="button" onClick={() => setEditingLead(null)} className="text-slate-400 hover:text-slate-700">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Company Name</label>
                <input
                  value={editingLead.company_name}
                  onChange={(e) => setEditingLead({ ...editingLead, company_name: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Role</label>
                <select
                  value={editingLead.role}
                  onChange={(e) => setEditingLead({ ...editingLead, role: e.target.value as 'buyer' | 'supplier' })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5"
                >
                  <option value="buyer">buyer</option>
                  <option value="supplier">supplier</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Country</label>
                <input
                  value={editingLead.country}
                  onChange={(e) => setEditingLead({ ...editingLead, country: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">City</label>
                <input
                  value={editingLead.city}
                  onChange={(e) => setEditingLead({ ...editingLead, city: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Category</label>
                <input
                  value={editingLead.category}
                  onChange={(e) => setEditingLead({ ...editingLead, category: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Products Traded</label>
                <input
                  value={editingLead.products_traded}
                  onChange={(e) => setEditingLead({ ...editingLead, products_traded: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Email</label>
                <input
                  value={editingLead.email}
                  onChange={(e) => setEditingLead({ ...editingLead, email: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">WhatsApp Number (digits + country code)</label>
                <input
                  value={editingLead.whatsapp_number}
                  onChange={(e) => setEditingLead({ ...editingLead, whatsapp_number: e.target.value.replace(/\D+/g, '') })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Website URL</label>
                <input
                  value={editingLead.website}
                  onChange={(e) => setEditingLead({ ...editingLead, website: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Verification Status</label>
                <select
                  value={editingLead.verification_status}
                  onChange={(e) =>
                    setEditingLead({ ...editingLead, verification_status: e.target.value as 'Pending' | 'Verified' })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5"
                >
                  <option value="Pending">Pending</option>
                  <option value="Verified">Verified</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block font-semibold text-slate-700">Source URL</label>
                <input
                  value={editingLead.source_url}
                  onChange={(e) => setEditingLead({ ...editingLead, source_url: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block font-semibold text-slate-700">Trade Preferences (Incoterms, MOQ, commodities)</label>
                <input
                  value={editingLead.trade_preferences}
                  onChange={(e) => setEditingLead({ ...editingLead, trade_preferences: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block font-semibold text-slate-700">Notes</label>
                <textarea
                  rows={3}
                  value={editingLead.notes}
                  onChange={(e) => setEditingLead({ ...editingLead, notes: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingLead(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const cleaned: LeadRecord = {
                    ...editingLead,
                    email: sanitizeEmail(editingLead.email),
                    whatsapp_number: sanitizeWhatsappDigits(editingLead.whatsapp_number),
                    website: sanitizeSafeHttpUrl(editingLead.website),
                    source_url: sanitizeSafeHttpUrl(editingLead.source_url)
                  };
                  const nextList = leads.map((r) => (r.uid === cleaned.uid ? cleaned : r));
                  const rechecked = await checkDuplicates(nextList);
                  setLeads(rechecked);
                  setEditingLead(null);
                }}
                className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
              >
                Save & Re-Check Duplicates
              </button>
            </div>
          </div>
        </div>
      )}

      {/* One-Click Email Outreach Modal (Max 20/batch + Confirmation) */}
      {emailModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2">
                <Mail className="h-5 w-5 text-blue-600" />
                <h4 className="text-base font-bold text-slate-900">
                  One-Click Tailored Email Outreach ({selectedEmailLeads.length} / 20 Max per Batch)
                </h4>
              </div>
              <button type="button" onClick={() => setEmailModalOpen(false)} className="text-slate-400 hover:text-slate-700">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setEmailMode('queue')}
                className={`rounded-lg border p-3 text-left text-xs ${
                  emailMode === 'queue' ? 'border-blue-600 bg-blue-50' : 'border-slate-200'
                }`}
              >
                <div className="font-bold text-slate-900">Queue Safely (Roundcube / Cron)</div>
                <div className="text-slate-600">Logs into MySQL `lead_outreach_log` with hourly limit protection.</div>
              </button>
              <button
                type="button"
                onClick={() => setEmailMode('send')}
                className={`rounded-lg border p-3 text-left text-xs ${
                  emailMode === 'send' ? 'border-blue-600 bg-blue-50' : 'border-slate-200'
                }`}
              >
                <div className="font-bold text-slate-900">Send via PHP mail() / SMTP</div>
                <div className="text-slate-600">Hard capped at 20 emails/batch & 60/hour to protect domain reputation.</div>
              </button>
            </div>

            <div className="mb-4 max-h-60 space-y-2 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-3">
              {selectedEmailLeads.map((l) => {
                const draft = buildTailoredEmail(l);
                return (
                  <div key={l.uid} className="flex flex-col gap-2 rounded-lg border border-slate-200 bg-white p-3 text-xs sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900">
                        {l.company_name} <span className="text-slate-500">({l.email})</span>
                      </div>
                      <div className="truncate text-[11px] text-slate-600">{draft.subject}</div>
                    </div>
                    <a
                      href={draft.mailtoUrl}
                      className="inline-flex shrink-0 items-center gap-1 rounded border border-blue-200 bg-blue-50 px-2.5 py-1 font-semibold text-blue-700 hover:bg-blue-100"
                    >
                      Open mailto:
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                );
              })}
            </div>

            <label className="mb-4 flex cursor-pointer items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <input
                type="checkbox"
                checked={emailConfirmed}
                onChange={(e) => setEmailConfirmed(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-amber-400 text-blue-600"
              />
              <span>
                I confirm these <strong>{selectedEmailLeads.length}</strong> recipients are verified business contacts and authorize sending/queuing within the 20/batch domain safety cap.
              </span>
            </label>

            {emailBatchSummary && (
              <div className="mb-4 rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs text-blue-900">
                {emailBatchSummary}
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setEmailModalOpen(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Close
              </button>
              <button
                type="button"
                disabled={!emailConfirmed || isSendingEmails}
                onClick={() => void handleDispatchBulkEmails()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {isSendingEmails ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                {emailMode === 'queue' ? 'Queue Batch Safely' : 'Send Batch Now (Max 20)'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
