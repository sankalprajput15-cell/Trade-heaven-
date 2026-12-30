import type express from 'express';
import fs from 'fs';
import path from 'path';
import { GoogleGenAI } from '@google/genai';
import {
  discoverLiveWebCompanies,
  geocodeNominatim,
  isDirectoryOrSocialHost,
  isStrictIndiaRecord
} from './serverLiveDiscovery';

export type BuyerRadarTargetRole = 'BUYERS' | 'SUPPLIERS';
export type BuyerRadarSourceMode = 'MAPS_REF' | 'WEB_TENDER' | 'ADMIN_MANUAL';

export type BuyerRadarLeadStatus =
  | 'NEW'
  | 'APPROVED'
  | 'CONTACTED'
  | 'REPLIED'
  | 'REJECTED'
  | 'PUBLISHED_SEO';

export type BuyerRadarRejectReason =
  | 'Retail Shop'
  | 'Competitor / Broker'
  | 'Wrong Product'
  | 'Closed / Inactive'
  | 'Duplicate';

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
  /** Allowed long-term Google Maps identifier reference only (ToS compliant). */
  placeId?: string;
  googleMapsUri?: string;
  sourceCitations: BuyerRadarCitation[];
  status: BuyerRadarLeadStatus;
  rejectReason?: BuyerRadarRejectReason | string;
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

export interface BuyerRadarStoreData {
  version: number;
  updatedAt: string;
  searches: BuyerRadarSearchSession[];
  leads: BuyerRadarLead[];
  learningRules: {
    suppressions: BuyerRadarSuppressionRule[];
    boosts: BuyerRadarBoostRule[];
  };
}

export interface ClientAudienceRecipient {
  id: string;
  name: string;
  companyName: string;
  email: string;
  country: string;
  role: string;
  tier: string;
  segment: 'PAID' | 'FREE';
}

export interface ChristmasCampaignState {
  status: 'DRAFT' | 'PREVIEW_SENT_TO_ADMIN' | 'SENDING' | 'APPROVED_AND_SENT';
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

export interface BuyerRadarRouteDeps {
  isAdminRequest: (req: express.Request) => boolean;
  loadImportedRfqs: () => any[];
  saveImportedRfqs: (items: any[]) => void;
  sanitizeRfq: (raw: any) => any;
  syncSitemaps: (opts?: { changedIds?: string[]; reason?: string; skipNetworkPing?: boolean }) => Promise<any>;
  canonicalOrigin: string;
  getClientAudience?: () => { paid: ClientAudienceRecipient[]; free: ClientAudienceRecipient[]; all: ClientAudienceRecipient[] };
  sendCustomHtmlEmail?: (payload: {
    recipientEmail: string;
    recipientName: string;
    companyName: string;
    subject: string;
    introMessage: string;
    rawHtmlOverride: string;
    attachments?: Array<{
      filename: string;
      path?: string;
      content?: Buffer | string;
      cid?: string;
      contentType?: string;
      contentDisposition?: 'inline' | 'attachment';
    }>;
    category?: string;
  }) => Promise<{ success: boolean; error?: string; messageId?: string }>;
}

const STORE_DIR = path.join(process.cwd(), 'data');
const ADMIN_STORE_PATH = path.join(STORE_DIR, 'buyer-radar-store.json');
const MEMBER_STORES_DIR = path.join(STORE_DIR, 'member-radar');
const CHRISTMAS_STORE_PATH = path.join(STORE_DIR, 'christmas-campaign-store.json');

const CHRISTMAS_IMAGE_PATH = '/assets/campaigns/tradehaven-newyear-sale-2027.jpeg';
const CHRISTMAS_EMAIL_OPTIMIZED_PATH = path.join(
  process.cwd(),
  'public',
  'assets',
  'campaigns',
  'tradehaven-newyear-sale-2027-email.jpg'
);
const CHRISTMAS_IMAGE_DISK_PATH = path.join(
  process.cwd(),
  'public',
  'assets',
  'campaigns',
  'tradehaven-newyear-sale-2027.jpeg'
);
const CHRISTMAS_POSTER_CID = 'tradeheaven-newyear-poster@tradeheaven.net';
const CHRISTMAS_VIDEO_PATH = '/assets/campaigns/tradehaven-newyear-sale-2027.mp4';

function getChristmasPosterAttachments() {
  const diskPath = fs.existsSync(CHRISTMAS_EMAIL_OPTIMIZED_PATH)
    ? CHRISTMAS_EMAIL_OPTIMIZED_PATH
    : CHRISTMAS_IMAGE_DISK_PATH;
  if (!fs.existsSync(diskPath)) return undefined;
  return [
    {
      filename: 'tradehaven-newyear-sale-2027.jpg',
      path: diskPath,
      cid: CHRISTMAS_POSTER_CID,
      contentType: 'image/jpeg',
      contentDisposition: 'inline' as const
    }
  ];
}

const memoryStores = new Map<string, BuyerRadarStoreData>();

function createEmptyStore(): BuyerRadarStoreData {
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    searches: [],
    leads: [],
    learningRules: {
      suppressions: [],
      boosts: []
    }
  };
}

function sanitizeOwnerKey(raw?: string): string {
  const clean = String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9@._-]+/g, '_');
  if (!clean) return 'admin';
  return clean.slice(0, 96);
}

function getStorePathForOwner(ownerKey: string): string {
  if (ownerKey === 'admin') return ADMIN_STORE_PATH;
  const safeFile = ownerKey.replace(/[^a-z0-9_-]/g, '_');
  return path.join(MEMBER_STORES_DIR, `${safeFile}.json`);
}

function loadStore(ownerKey = 'admin'): BuyerRadarStoreData {
  const key = sanitizeOwnerKey(ownerKey);
  const cached = memoryStores.get(key);
  if (cached) return cached;

  const targetPath = getStorePathForOwner(key);
  try {
    if (fs.existsSync(targetPath)) {
      const parsed = JSON.parse(fs.readFileSync(targetPath, 'utf8'));
      if (parsed && typeof parsed === 'object') {
        const data: BuyerRadarStoreData = {
          version: 1,
          updatedAt: String(parsed.updatedAt || new Date().toISOString()),
          searches: Array.isArray(parsed.searches) ? parsed.searches : [],
          leads: Array.isArray(parsed.leads) ? parsed.leads : [],
          learningRules: {
            suppressions: Array.isArray(parsed.learningRules?.suppressions)
              ? parsed.learningRules.suppressions
              : [],
            boosts: Array.isArray(parsed.learningRules?.boosts)
              ? parsed.learningRules.boosts
              : []
          }
        };
        memoryStores.set(key, data);
        return data;
      }
    }
  } catch (err) {
    console.warn('[BuyerRadar] Failed to read store file, initializing empty store:', err);
  }
  const fresh = createEmptyStore();
  memoryStores.set(key, fresh);
  return fresh;
}

function saveStore(store: BuyerRadarStoreData, ownerKey = 'admin'): void {
  const key = sanitizeOwnerKey(ownerKey);
  store.updatedAt = new Date().toISOString();
  memoryStores.set(key, store);
  const targetPath = getStorePathForOwner(key);
  try {
    const dir = path.dirname(targetPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const tmpPath = `${targetPath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf8');
    fs.renameSync(tmpPath, targetPath);
  } catch (err) {
    console.error('[BuyerRadar] Failed to persist store atomically:', err);
  }
}

function createDefaultChristmasCampaign(): ChristmasCampaignState {
  return {
    status: 'DRAFT',
    subject: '🎉 Trade Heaven New Year 2027: New Buyer & Supplier Radar + 10% OFF Big Plans (Code: NEWYEAR10)',
    headline: 'New Year 2027 Offer: New Trade Heaven Features + 10% OFF Big Plans',
    introText:
      'Ring in 2027 with Trade Heaven! Explore our newest global sourcing upgrades — including Live Global Buyer & Supplier Radar for ALL Paid and Free members — plus an exclusive 10% OFF New Year Offer on our Establishment, VIP Business, and Advance Buyer plans (code NEWYEAR10; Basic Business plan excluded).',
    offerCodeText: '10% OFF BIG PLANS • CODE: NEWYEAR10 • EXCLUDES BASIC PLAN',
    sendHistory: [],
    updatedAt: new Date().toISOString()
  };
}

function loadChristmasCampaign(): ChristmasCampaignState {
  try {
    if (fs.existsSync(CHRISTMAS_STORE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(CHRISTMAS_STORE_PATH, 'utf8'));
      if (parsed && typeof parsed === 'object') {
        return {
          ...createDefaultChristmasCampaign(),
          ...parsed,
          sendHistory: Array.isArray(parsed.sendHistory) ? parsed.sendHistory : []
        };
      }
    }
  } catch {}
  return createDefaultChristmasCampaign();
}

function saveChristmasCampaign(state: ChristmasCampaignState): void {
  state.updatedAt = new Date().toISOString();
  try {
    if (!fs.existsSync(STORE_DIR)) {
      fs.mkdirSync(STORE_DIR, { recursive: true });
    }
    const tmpPath = `${CHRISTMAS_STORE_PATH}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(state, null, 2), 'utf8');
    fs.renameSync(tmpPath, CHRISTMAS_STORE_PATH);
  } catch (err) {
    console.error('[ChristmasCampaign] Failed to persist campaign:', err);
  }
}

function escHtml(input?: string): string {
  return String(input || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildChristmasGiftEmailHtml(opts: {
  campaign: ChristmasCampaignState;
  recipientName: string;
  companyName: string;
  segmentLabel?: string;
  canonicalOrigin: string;
  isPreview?: boolean;
  useInlineCid?: boolean;
}): string {
  const origin = opts.canonicalOrigin.replace(/\/+$/, '');
  const posterUrl = opts.useInlineCid
    ? `cid:${CHRISTMAS_POSTER_CID}`
    : `${origin}${CHRISTMAS_IMAGE_PATH}`;
  const videoUrl = `${origin}${CHRISTMAS_VIDEO_PATH}`;
  const portalUrl = `${origin}/?view=SUPPLIER_DASHBOARD`;
  const plansUrl = `${origin}/?view=PREMIUM_MEMBERSHIP`;

  const previewRibbon = opts.isPreview
    ? `<div style="background:#b45309;color:#ffffff;font-family:Arial,Helvetica,sans-serif;font-size:12px;font-weight:700;text-align:center;padding:10px 16px;letter-spacing:0.4px;">ADMIN PREVIEW ONLY — Review all details &amp; embedded poster before approving broadcast to Paid &amp; Free clients.</div>`
    : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <title>${escHtml(opts.campaign.subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#071b18;font-family:Arial,Helvetica,sans-serif;color:#1e293b;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#071b18;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="640" cellspacing="0" cellpadding="0" border="0" style="max-width:640px;width:100%;background-color:#ffffff;border-radius:18px;overflow:hidden;border:2px solid #d4af37;box-shadow:0 16px 40px rgba(0,0,0,0.4);">
          ${previewRibbon}
          <!-- Top Brand Bar -->
          <tr>
            <td style="background:#092420;padding:20px 28px;text-align:center;border-bottom:2px solid #d4af37;">
              <div style="font-size:11px;font-weight:700;letter-spacing:2px;color:#f3d27a;text-transform:uppercase;">TRADE HEAVEN • NEW YEAR 2027 RELEASE</div>
              <div style="font-size:22px;font-weight:800;color:#ffffff;margin-top:6px;line-height:1.3;">${escHtml(opts.campaign.headline)}</div>
              <div style="display:inline-block;margin-top:10px;background:#b91c1c;color:#fef3c7;font-size:11px;font-weight:700;padding:6px 14px;border-radius:999px;border:1px solid #f5d061;letter-spacing:0.5px;">${escHtml(opts.campaign.offerCodeText)}</div>
            </td>
          </tr>

          <!-- Official Trade Heaven New Year 2027 Poster (Embedded Inline via CID) -->
          <tr>
            <td style="background-color:#092420;padding:0;text-align:center;">
              <a href="${plansUrl}" target="_blank" style="text-decoration:none;">
                <img src="${posterUrl}" alt="Trade Heaven New Year Sale 2027 - 10% OFF on Big Plans (Code: NEWYEAR10)" width="640" style="display:block;width:100%;max-width:640px;height:auto;border:0;" />
              </a>
            </td>
          </tr>

          <!-- Greeting, Big-Plan Pricing Table & Feature Explanation -->
          <tr>
            <td style="padding:28px 28px 20px 28px;background-color:#ffffff;">
              <p style="margin:0 0 12px 0;font-size:15px;color:#0f294d;font-weight:700;">
                Dear ${escHtml(opts.recipientName)}${opts.companyName ? ` (${escHtml(opts.companyName)})` : ''},
              </p>
              <p style="margin:0 0 16px 0;font-size:14px;line-height:1.65;color:#334155;">
                ${escHtml(opts.campaign.introText)}
              </p>
              ${opts.segmentLabel ? `<p style="margin:0 0 18px 0;font-size:12px;color:#047857;font-weight:700;background:#ecfdf5;border:1px solid #a7f3d0;padding:8px 12px;border-radius:8px;display:inline-block;">Account Access: ${escHtml(opts.segmentLabel)} — Live Now Inside Your Dashboard</p>` : ''}

              <!-- Big-Plan Pricing Table -->
              <h3 style="margin:6px 0 10px 0;font-size:16px;color:#0f294d;font-weight:800;border-bottom:2px solid #f1f5f9;padding-bottom:8px;">
                New Year 2027 Big-Plan Offer (Code: NEWYEAR10)
              </h3>
              <p style="margin:0 0 12px 0;font-size:12px;color:#475569;line-height:1.5;">
                Valid <strong>26 Dec 2026 – 5 Jan 2027</strong> on eligible Big Plans only. The offer unlocks automatically as soon as you open the Trade Heaven Subscription page.
              </p>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse:collapse;margin-bottom:20px;font-size:13px;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;">
                <thead>
                  <tr style="background:#092420;color:#f3d27a;">
                    <th align="left" style="padding:10px 12px;font-size:12px;font-weight:700;">Plan</th>
                    <th align="right" style="padding:10px 12px;font-size:12px;font-weight:700;">Standard</th>
                    <th align="right" style="padding:10px 12px;font-size:12px;font-weight:700;">New Year Price</th>
                  </tr>
                </thead>
                <tbody>
                  <tr style="background:#ecfdf5;border-bottom:1px solid #e2e8f0;">
                    <td style="padding:10px 12px;font-weight:700;color:#0f294d;">Establishment Plan (Premium Partner)</td>
                    <td align="right" style="padding:10px 12px;color:#64748b;text-decoration:line-through;">$2,100/yr</td>
                    <td align="right" style="padding:10px 12px;font-weight:800;color:#047857;">$1,890/yr (10% OFF)</td>
                  </tr>
                  <tr style="background:#ffffff;border-bottom:1px solid #e2e8f0;">
                    <td style="padding:10px 12px;font-weight:700;color:#0f294d;">VIP Business Plan</td>
                    <td align="right" style="padding:10px 12px;color:#64748b;text-decoration:line-through;">$6,100/yr</td>
                    <td align="right" style="padding:10px 12px;font-weight:800;color:#047857;">$5,490/yr (10% OFF)</td>
                  </tr>
                  <tr style="background:#ecfdf5;border-bottom:1px solid #e2e8f0;">
                    <td style="padding:10px 12px;font-weight:700;color:#0f294d;">Advance Buyer Plan</td>
                    <td align="right" style="padding:10px 12px;color:#64748b;text-decoration:line-through;">$6,100/yr</td>
                    <td align="right" style="padding:10px 12px;font-weight:800;color:#047857;">$5,490/yr (10% OFF)</td>
                  </tr>
                  <tr style="background:#f8fafc;">
                    <td style="padding:9px 12px;color:#64748b;">Basic Business Plan</td>
                    <td align="right" style="padding:9px 12px;color:#64748b;">$1,100/yr</td>
                    <td align="right" style="padding:9px 12px;color:#64748b;font-style:italic;">Not included in offer</td>
                  </tr>
                </tbody>
              </table>

              <h3 style="margin:10px 0 14px 0;font-size:16px;color:#0f294d;font-weight:800;border-bottom:2px solid #f1f5f9;padding-bottom:8px;">
                What Is New Inside Trade Heaven:
              </h3>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-bottom:18px;">
                <tr>
                  <td style="padding:10px 12px;background:#f8fafc;border:1px solid #e2e8f0;border-left:4px solid #0f294d;border-radius:8px;">
                    <strong style="color:#0f294d;font-size:13px;">1. Suppliers Find Live Global Buyers &amp; Buyers Find Verified Suppliers</strong><br />
                    <span style="color:#475569;font-size:12px;line-height:1.5;">Switch instantly between <strong>Find Buyers</strong> (importers, wholesalers, distributors) and <strong>Find Suppliers</strong> (manufacturers, exporters, factories, OEM producers) across USA, UK, EU, UAE/GCC, India, and worldwide.</span>
                  </td>
                </tr>
                <tr><td style="height:8px;"></td></tr>
                <tr>
                  <td style="padding:10px 12px;background:#f8fafc;border:1px solid #e2e8f0;border-left:4px solid #ea580c;border-radius:8px;">
                    <strong style="color:#0f294d;font-size:13px;">2. Continuous Multi-Wave Deep Search (No Page Limits)</strong><br />
                    <span style="color:#475569;font-size:12px;line-height:1.5;">Click <strong>Keep Searching / Scan Next Wave</strong> to continuously discover fresh unique businesses across expanded keyword roles and geographic zones without stopping at the first batch.</span>
                  </td>
                </tr>
                <tr><td style="height:8px;"></td></tr>
                <tr>
                  <td style="padding:10px 12px;background:#f8fafc;border:1px solid #e2e8f0;border-left:4px solid #047857;border-radius:8px;">
                    <strong style="color:#0f294d;font-size:13px;">3. Live Web Buyer Tenders &amp; RFQs</strong><br />
                    <span style="color:#475569;font-size:12px;line-height:1.5;">Pull active procurement requests and trade notices directly from the live web with clickable source links so you can quote first and close faster.</span>
                  </td>
                </tr>
                <tr><td style="height:8px;"></td></tr>
                <tr>
                  <td style="padding:10px 12px;background:#f8fafc;border:1px solid #e2e8f0;border-left:4px solid #4f46e5;border-radius:8px;">
                    <strong style="color:#0f294d;font-size:13px;">4. Auto-Save CRM Pipeline &amp; Self-Learning Filters</strong><br />
                    <span style="color:#475569;font-size:12px;line-height:1.5;">Every search and lead saves automatically in your private workspace. Mark wrong-fit matches once and Trade Heaven learns to hide similar results in future scans.</span>
                  </td>
                </tr>
                <tr><td style="height:8px;"></td></tr>
                <tr>
                  <td style="padding:10px 12px;background:#f8fafc;border:1px solid #e2e8f0;border-left:4px solid #d4af37;border-radius:8px;">
                    <strong style="color:#0f294d;font-size:13px;">5. Google Sheets CRM, Gmail Pitch &amp; Calendar Follow-Ups</strong><br />
                    <span style="color:#475569;font-size:12px;line-height:1.5;">Export approved leads to Google Sheets (duplicate-free), send personalized pitches via Gmail, and schedule Google Calendar follow-up reminders in one click.</span>
                  </td>
                </tr>
              </table>

              <!-- CTAs -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:20px 0 10px 0;">
                <tr>
                  <td align="center" style="padding-bottom:10px;">
                    <a href="${plansUrl}" target="_blank" style="display:inline-block;background:#092420;color:#f3d27a;font-weight:800;font-size:14px;text-decoration:none;padding:13px 28px;border-radius:10px;border:2px solid #d4af37;letter-spacing:0.3px;">Unlock Offer on Subscription Page →</a>
                  </td>
                </tr>
                <tr>
                  <td align="center">
                    <a href="${portalUrl}" target="_blank" style="display:inline-block;background:#ea580c;color:#ffffff;font-weight:700;font-size:12px;text-decoration:none;padding:10px 20px;border-radius:10px;margin-right:6px;">Open Live Buyer &amp; Supplier Radar</a>
                    <a href="${videoUrl}" target="_blank" style="display:inline-block;background:#f1f5f9;color:#0f294d;font-weight:700;font-size:12px;text-decoration:none;padding:10px 18px;border-radius:10px;border:1px solid #cbd5e1;">Watch New Year Video</a>
                  </td>
                </tr>
              </table>

              <p style="margin:20px 0 0 0;font-size:12px;color:#64748b;line-height:1.6;">
                Wishing you a prosperous New Year 2027 and record global trade growth!<br />
                <strong style="color:#0f294d;">Warm regards, The Trade Heaven Team</strong><br />
                <a href="${origin}" style="color:#0f294d;text-decoration:underline;">www.tradeheaven.net</a> • Official Help Desk: support@tradeheaven.net
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background:#092420;color:#94a3b8;font-size:11px;text-align:center;padding:14px 20px;border-top:1px solid #1e3a34;">
              © 2026–2027 Tradeheaven ECOM Solution LLP • Sent to registered Trade Heaven members.<br />
              Google Maps results remain private inside your CRM workspace and are subject to Google Maps Platform Terms.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function normalizeDomain(rawUrl?: string): string {
  if (!rawUrl) return '';
  const trimmed = String(rawUrl).trim().toLowerCase();
  if (!trimmed) return '';
  try {
    const withProto = trimmed.startsWith('http://') || trimmed.startsWith('https://')
      ? trimmed
      : `https://${trimmed}`;
    const host = new URL(withProto).hostname.replace(/^www\./, '').trim();
    if (!host || host.includes('google.com') || host.includes('maps.app.goo.gl') || host.includes('gleif.org') || host.includes('openstreetmap.org')) return '';
    return host;
  } catch {
    return '';
  }
}

function normalizeToken(text?: string): string {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function normalizeNameCountryKey(companyName?: string, country?: string): string {
  const comp = normalizeToken(companyName)
    .replace(/\b(llc|ltd|inc|corp|co|pvt|gmbh|limited|company|trading|international|global|s\.a\.|bv|b\.v\.)\b/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  const ctry = normalizeToken(country)
    .replace(/^dubai\s+/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  return comp ? `${comp}|${ctry}` : '';
}

export function buildLeadFingerprint(companyName: string, country: string, website?: string, placeId?: string): string {
  if (placeId) return `pid:${placeId.trim().toLowerCase()}`;
  const dom = normalizeDomain(website);
  if (dom) return `dom:${dom}`;
  const nameKey = normalizeNameCountryKey(companyName, country);
  return `name:${nameKey || normalizeToken(companyName)}`;
}

function findDuplicateLead(
  leads: BuyerRadarLead[],
  cand: { companyName?: string; country?: string; website?: string; placeId?: string; fingerprint?: string }
): BuyerRadarLead | undefined {
  const fp = cand.fingerprint || buildLeadFingerprint(cand.companyName || '', cand.country || '', cand.website, cand.placeId);
  const dom = normalizeDomain(cand.website);
  const pid = String(cand.placeId || '').trim().toLowerCase();
  const nameKey = normalizeNameCountryKey(cand.companyName, cand.country);
  return leads.find((l) => {
    if (!l) return false;
    if (fp && l.fingerprint === fp) return true;
    if (pid && l.placeId && l.placeId.trim().toLowerCase() === pid) return true;
    if (dom && l.website && normalizeDomain(l.website) === dom) return true;
    if (nameKey && normalizeNameCountryKey(l.companyName, l.country) === nameKey) return true;
    return false;
  });
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'your', 'into', 'bulk', 'wholesale',
  'buyer', 'buyers', 'importer', 'importers', 'distributor', 'distributors', 'looking',
  'needed', 'required', 'supply', 'supplier', 'suppliers', 'manufacturer', 'exporter',
  'trade', 'heaven', 'tender', 'rfq', 'request', 'quote', 'quotation', 'global', 'international',
  'market', 'ltd', 'llc', 'inc', 'pvt', 'co'
]);

function extractLearningKeywords(text: string): string[] {
  const words = normalizeToken(text)
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !STOP_WORDS.has(w));
  return Array.from(new Set(words)).slice(0, 4);
}

function findMatchingSuppression(
  store: BuyerRadarStoreData,
  candidate: { companyName?: string; title?: string; website?: string; placeId?: string; country?: string; summary?: string }
): BuyerRadarSuppressionRule | null {
  const domain = normalizeDomain(candidate.website);
  const pid = String(candidate.placeId || '').trim().toLowerCase();
  const fp = buildLeadFingerprint(candidate.companyName || candidate.title || '', candidate.country || '', candidate.website, candidate.placeId);
  const haystack = normalizeToken(`${candidate.companyName || ''} ${candidate.title || ''} ${candidate.summary || ''}`);

  for (const rule of store.learningRules.suppressions) {
    const val = rule.value.trim().toLowerCase();
    if (!val) continue;
    if (rule.type === 'PLACE_ID' && pid && pid === val) return rule;
    if (rule.type === 'DOMAIN' && domain && (domain === val || domain.endsWith(`.${val}`))) return rule;
    if (rule.type === 'FINGERPRINT' && fp && fp === val) return rule;
    if (rule.type === 'KEYWORD' && val.length >= 3 && haystack.includes(normalizeToken(val))) return rule;
  }
  return null;
}

function computeStats(store: BuyerRadarStoreData) {
  const byStatus: Record<string, number> = {};
  for (const lead of store.leads) {
    byStatus[lead.status] = (byStatus[lead.status] || 0) + 1;
  }
  return {
    totalSearches: store.searches.length,
    totalLeads: store.leads.length,
    newLeads: byStatus.NEW || 0,
    approvedLeads: byStatus.APPROVED || 0,
    contactedLeads: byStatus.CONTACTED || 0,
    repliedLeads: byStatus.REPLIED || 0,
    rejectedLeads: byStatus.REJECTED || 0,
    publishedSeoLeads: byStatus.PUBLISHED_SEO || 0,
    suppressionRulesCount: store.learningRules.suppressions.length,
    boostRulesCount: store.learningRules.boosts.length,
    totalSuppressedHits: store.learningRules.suppressions.reduce((acc, r) => acc + (r.hits || 0), 0)
  };
}

function safeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function safeSlug(text: string): string {
  return String(text || 'buyer-requirement')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64) || 'buyer-requirement';
}

function extractCitationsFromInteraction(interaction: any): BuyerRadarCitation[] {
  const seen = new Set<string>();
  const citations: BuyerRadarCitation[] = [];
  for (const step of interaction?.steps ?? []) {
    if (step?.type === 'model_output') {
      for (const block of step?.content ?? []) {
        if (block?.type === 'text') {
          for (const ann of block?.annotations ?? []) {
            if (ann?.type === 'url_citation' && ann?.url) {
              const url = String(ann.url).trim();
              if (!seen.has(url)) {
                seen.add(url);
                citations.push({
                  url,
                  title: ann.title ? String(ann.title).trim() : undefined
                });
              }
            }
          }
        }
      }
    }
  }
  return citations;
}

function parseTenderJsonArray(text: string): any[] {
  if (!text) return [];
  const trimmed = text.trim();
  const candidates: string[] = [];

  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fencedMatch && fencedMatch[1]) candidates.push(fencedMatch[1].trim());

  const firstBracket = trimmed.indexOf('[');
  const lastBracket = trimmed.lastIndexOf(']');
  if (firstBracket !== -1 && lastBracket > firstBracket) candidates.push(trimmed.slice(firstBracket, lastBracket + 1));

  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) candidates.push(trimmed.slice(firstBrace, lastBrace + 1));

  for (const raw of candidates) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
      if (parsed && Array.isArray(parsed.tenders)) return parsed.tenders;
      if (parsed && Array.isArray(parsed.leads)) return parsed.leads;
      if (parsed && Array.isArray(parsed.items)) return parsed.items;
    } catch {}
  }
  return [];
}

function addSuppressionRuleUnique(
  store: BuyerRadarStoreData,
  input: Omit<BuyerRadarSuppressionRule, 'id' | 'hits' | 'createdAt'>
): BuyerRadarSuppressionRule | null {
  const cleanVal = String(input.value || '').trim().toLowerCase();
  if (!cleanVal || cleanVal.length < 2) return null;
  const existing = store.learningRules.suppressions.find(
    (r) => r.type === input.type && r.value.toLowerCase() === cleanVal
  );
  if (existing) {
    existing.hits = (existing.hits || 0) + 1;
    if (!existing.reasonTag && input.reasonTag) existing.reasonTag = input.reasonTag;
    return existing;
  }
  const rule: BuyerRadarSuppressionRule = {
    id: safeId('sup'),
    type: input.type,
    value: cleanVal,
    label: String(input.label || cleanVal).trim(),
    reasonTag: String(input.reasonTag || 'Manual Rule').trim(),
    sourceLeadId: input.sourceLeadId,
    hits: 1,
    createdAt: new Date().toISOString()
  };
  store.learningRules.suppressions.unshift(rule);
  return rule;
}

function addOrBoostKeyword(
  store: BuyerRadarStoreData,
  keyword: string,
  market?: string,
  deltaWeight = 1
): void {
  const cleanKw = normalizeToken(keyword);
  if (!cleanKw || cleanKw.length < 3) return;
  const existing = store.learningRules.boosts.find((b) => b.keyword === cleanKw);
  if (existing) {
    existing.weight = Math.min(20, (existing.weight || 1) + deltaWeight);
    existing.hits = (existing.hits || 0) + 1;
    if (market && !existing.market) existing.market = market;
    return;
  }
  store.learningRules.boosts.unshift({
    id: safeId('bst'),
    keyword: cleanKw,
    market: market ? String(market).trim() : undefined,
    weight: Math.max(1, deltaWeight),
    hits: 1,
    createdAt: new Date().toISOString()
  });
}

function ensureAdmin(deps: BuyerRadarRouteDeps, req: express.Request, res: express.Response): boolean {
  if (!deps.isAdminRequest(req)) {
    res.status(403).json({
      success: false,
      message: 'Admin privileges are required for this action.'
    });
    return false;
  }
  return true;
}

function resolveMemberOwnerKey(deps: BuyerRadarRouteDeps, req: express.Request, res: express.Response): string | null {
  if (deps.isAdminRequest(req)) return 'admin';
  const email = String(req.headers['x-user-email'] || '').trim().toLowerCase();
  if (!email || !email.includes('@')) {
    res.status(401).json({
      success: false,
      message: 'Please sign in to your Trade Heaven account to access Live Buyer & Supplier Radar.'
    });
    return null;
  }
  return `member_${sanitizeOwnerKey(email)}`;
}

function getMapsServerApiKey(): string {
  return String(process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY || '').trim();
}

function mountRadarHandlers(
  app: express.Application,
  prefix: string,
  deps: BuyerRadarRouteDeps,
  getOwner: (req: express.Request, res: express.Response) => string | null
) {
  // 1. GET state
  app.get(`${prefix}/state`, (req, res) => {
    const owner = getOwner(req, res);
    if (!owner) return;
    const store = loadStore(owner);
    const dedupedLeads: BuyerRadarLead[] = [];
    for (const lead of store.leads) {
      if (!lead) continue;
      if (findDuplicateLead(dedupedLeads, lead)) continue;
      dedupedLeads.push(lead);
    }
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.json({
      success: true,
      ownerScope: owner === 'admin' ? 'ADMIN' : 'MEMBER',
      updatedAt: store.updatedAt,
      searches: store.searches,
      leads: dedupedLeads,
      learningRules: store.learningRules,
      stats: computeStats({ ...store, leads: dedupedLeads })
    });
  });

  // 2. POST server-side Geocoding REST proxy (Google Maps + OpenStreetMap Nominatim fallback)
  app.post(`${prefix}/geocode`, async (req, res) => {
    const owner = getOwner(req, res);
    if (!owner) return;
    const address = String(req.body?.address || '').trim();
    const region = String(req.body?.region || '').trim();
    if (!address) {
      return res.status(400).json({ success: false, message: 'Address or city is required for geocoding.' });
    }
    const apiKey = getMapsServerApiKey();
    if (apiKey) {
      try {
        const url = new URL('https://maps.googleapis.com/maps/api/geocode/json');
        url.searchParams.set('address', address);
        url.searchParams.set('language', 'en');
        if (region && region.length === 2) url.searchParams.set('region', region.toLowerCase());
        url.searchParams.set('key', apiKey);

        const response = await fetch(url.toString(), { method: 'GET', signal: AbortSignal.timeout(6000) });
        if (response.ok) {
          const data: any = await response.json().catch(() => null);
          if (Array.isArray(data?.results) && data.results.length > 0) {
            const top = data.results[0];
            return res.json({
              success: true,
              source: 'google_maps',
              location: top.geometry?.location || null,
              formattedAddress: top.formatted_address || address,
              placeId: top.place_id || undefined,
              viewport: top.geometry?.viewport || null
            });
          }
        }
      } catch {
        // Fall back to OpenStreetMap Nominatim below
      }
    }

    const nom = await geocodeNominatim(address);
    if (nom) {
      return res.json({
        success: true,
        source: 'openstreetmap_nominatim',
        location: nom.location,
        formattedAddress: nom.formattedAddress,
        placeId: undefined,
        viewport: null
      });
    }
    return res.status(404).json({
      success: false,
      message: `No geographic coordinates found for "${address}".`
    });
  });

  // 2b. POST live map discovery (OpenStreetMap Overpass + GLEIF non-India fallback for OSM Radar / no-Maps hosts)
  app.post(`${prefix}/map-discover`, async (req, res) => {
    const owner = getOwner(req, res);
    if (!owner) return;
    const productQuery = String(req.body?.productQuery || '').trim();
    const market = String(req.body?.market || 'Dubai, United Arab Emirates').trim();
    const targetRole: BuyerRadarTargetRole =
      String(req.body?.targetRole || 'BUYERS').toUpperCase() === 'SUPPLIERS' ? 'SUPPLIERS' : 'BUYERS';
    const radiusKm = Number(req.body?.radiusKm) || 50;
    const waveNumber = Math.max(1, Number(req.body?.waveNumber) || 1);
    const lat = Number(req.body?.lat);
    const lng = Number(req.body?.lng);

    if (!productQuery) {
      return res.status(400).json({ success: false, message: 'Enter a product or commodity keyword.' });
    }

    const store = loadStore(owner);
    const discovery = await discoverLiveWebCompanies({
      commodity: productQuery,
      market,
      role: targetRole === 'SUPPLIERS' ? 'SUPPLIER' : 'BUYER',
      wave: waveNumber,
      lat: Number.isFinite(lat) ? lat : undefined,
      lng: Number.isFinite(lng) ? lng : undefined,
      radiusKm,
      limit: 20
    });

    const places: any[] = [];
    const seenBatchKeys = new Set<string>();
    let suppressedCount = 0;
    const hub = discovery.center || { lat: 25.2048, lng: 55.2708 };

    discovery.candidates.forEach((cand, idx) => {
      const indiaCheck = isStrictIndiaRecord({
        companyName: cand.companyName,
        country: cand.country,
        city: cand.city,
        address: cand.address,
        website: cand.website,
        email: cand.email,
        phone: cand.phone,
        sourceUrl: cand.sourceUrl
      });
      if (indiaCheck.excluded) return;
      if (cand.website && isDirectoryOrSocialHost(cand.website)) return;

      const suppressed = findMatchingSuppression(store, {
        companyName: cand.companyName,
        website: cand.website || cand.sourceUrl,
        placeId: cand.placeId,
        country: cand.country,
        summary: cand.description
      });
      if (suppressed) {
        suppressed.hits = (suppressed.hits || 0) + 1;
        suppressedCount += 1;
        return;
      }

      const dom = normalizeDomain(cand.website || cand.sourceUrl);
      const nameKey = normalizeNameCountryKey(cand.companyName, cand.country);
      const pid = cand.placeId ? String(cand.placeId).trim().toLowerCase() : '';
      if ((pid && seenBatchKeys.has(`pid:${pid}`)) || (dom && seenBatchKeys.has(`dom:${dom}`)) || (nameKey && seenBatchKeys.has(`name:${nameKey}`))) {
        return;
      }
      if (pid) seenBatchKeys.add(`pid:${pid}`);
      if (dom) seenBatchKeys.add(`dom:${dom}`);
      if (nameKey) seenBatchKeys.add(`name:${nameKey}`);

      const angle = (idx / Math.max(1, discovery.candidates.length)) * Math.PI * 2;
      const dist = 0.04 + (idx % 4) * 0.025;
      const pLat = Number.isFinite(cand.lat) ? Number(cand.lat) : hub.lat + Math.sin(angle) * dist;
      const pLng = Number.isFinite(cand.lng) ? Number(cand.lng) : hub.lng + Math.cos(angle) * dist;

      places.push({
        placeId: cand.placeId || `${cand.provider}:${idx}:${Date.now().toString(36)}`,
        displayName: cand.companyName,
        formattedAddress: cand.address || [cand.city, cand.country].filter(Boolean).join(', '),
        location: { lat: pLat, lng: pLng },
        websiteURI: cand.website || cand.sourceUrl || undefined,
        googleMapsURI: cand.sourceUrl || undefined,
        primaryTypeDisplayName:
          cand.provider === 'gleif_registry'
            ? `GLEIF Verified ${targetRole === 'SUPPLIERS' ? 'Supplier' : 'Buyer'} Entity`
            : `OSM Commercial ${targetRole === 'SUPPLIERS' ? 'Supplier' : 'Buyer'}`,
        country: cand.country,
        waveNumber
      });
    });

    return res.json({
      success: true,
      provider: discovery.provider,
      center: hub,
      suppressedCount,
      places
    });
  });

  // 3. POST live web search (supports BUYERS tenders AND SUPPLIERS factories/exporters + multi-wave + live registry fallback)
  app.post(`${prefix}/search-tenders`, async (req, res) => {
    const owner = getOwner(req, res);
    if (!owner) return;
    const productQuery = String(req.body?.productQuery || '').trim();
    const market = String(req.body?.market || 'Global').trim();
    const targetRole: BuyerRadarTargetRole =
      String(req.body?.targetRole || 'BUYERS').toUpperCase() === 'SUPPLIERS' ? 'SUPPLIERS' : 'BUYERS';
    const businessType = String(
      req.body?.businessType || (targetRole === 'SUPPLIERS' ? 'Manufacturer / Exporter / Factory' : 'Importer / Wholesaler / Procurement')
    ).trim();
    const waveNumber = Math.max(1, Number(req.body?.waveNumber) || 1);

    if (!productQuery) {
      return res.status(400).json({ success: false, message: 'Enter a product or commodity keyword.' });
    }
    const geminiKey = String(process.env.GEMINI_API_KEY || '').trim();
    const store = loadStore(owner);
    const appliedBoosts = store.learningRules.boosts
      .sort((a, b) => (b.weight || 1) - (a.weight || 1))
      .slice(0, 6)
      .map((b) => b.keyword);
    const appliedExclusions = store.learningRules.suppressions
      .filter((r) => r.type === 'KEYWORD' || r.type === 'DOMAIN')
      .slice(0, 10)
      .map((r) => r.value);

    const existingNames = store.leads
      .filter((l) => l.productQuery.toLowerCase() === productQuery.toLowerCase())
      .slice(0, 18)
      .map((l) => l.companyName);

    const refinedQuery = `${productQuery} ${businessType} in ${market} (wave ${waveNumber})`;
    let rawCandidates: any[] = [];
    let groundedCitations: BuyerRadarCitation[] = [];
    let summaryLine = '';
    let fallbackUsed = false;
    let fallbackNote = '';

    if (geminiKey) {
      const targetGoal =
        targetRole === 'SUPPLIERS'
          ? `REAL, active non-Indian manufacturers, verified exporters, bulk factories, wholesale suppliers, and OEM producers for "${productQuery}" in "${market}" (profile: ${businessType}).`
          : `REAL, currently active non-Indian buyer tenders, RFQs, government or corporate procurement notices, trade fair buyer alerts, or verified importer buying requests for "${productQuery}" in "${market}" (profile: ${businessType}).`;

      const prompt = [
        `You are Trade Heaven Live Radar, a B2B global sourcing research engine.`,
        `Search the live web (Wave ${waveNumber} — return NEW unique results) for ${targetGoal}`,
        `STRICTLY NO INDIA: Exclude all Indian companies, .in/.co.in domains, and +91 phone numbers. Exclude third-party B2B directories (TradeIndia, IndiaMART, Alibaba, Kompass, Yellow Pages).`,
        existingNames.length > 0 ? `Skip companies already discovered: ${existingNames.join(', ')}.` : '',
        appliedBoosts.length > 0 ? `Prioritize matches with: ${appliedBoosts.join(', ')}.` : '',
        appliedExclusions.length > 0 ? `Strictly exclude suppressed terms/domains: ${appliedExclusions.join(', ')}.` : '',
        `Never invent fake companies, fake emails, fake phone numbers, or placeholder tenders. Return ONLY real organizations found in search results with their real source URL.`,
        `Return ONLY a JSON array (inside a \`\`\`json code block) of up to 12 objects with these fields:`,
        `companyName, title, country, city, category, summary (1-2 factual sentences), quantityHint, deadline, website, sourceUrl, sourceTitle.`,
        `After the JSON block, write a 1-sentence factual market summary.`
      ].filter(Boolean).join('\n');

      try {
        const ai = new GoogleGenAI({
          apiKey: geminiKey,
          httpOptions: { headers: { 'User-Agent': 'aistudio-build' } }
        });
        let gTimer: ReturnType<typeof setTimeout> | undefined;
        const interaction = await Promise.race([
          ai.interactions.create({
            model: 'gemini-helium',
            input: prompt,
            tools: [{ type: 'google_search' }],
            store: false
          }),
          new Promise<never>((_, rej) => {
            gTimer = setTimeout(() => rej(new Error('Gemini Google Search timed out')), 18000);
          })
        ]).finally(() => {
          if (gTimer) clearTimeout(gTimer);
        });

        const outputText = String((interaction as any)?.output_text || '').trim();
        groundedCitations = extractCitationsFromInteraction(interaction);
        const parsedItems = parseTenderJsonArray(outputText);
        rawCandidates = parsedItems.length > 0
          ? parsedItems
          : groundedCitations.slice(0, 10).map((c) => ({
              companyName: c.title ? c.title.split(/[|\-–—]/)[0].trim().slice(0, 80) : (targetRole === 'SUPPLIERS' ? 'Verified Supplier Notice' : 'Public Tender Notice'),
              title: c.title || `${productQuery} ${targetRole === 'SUPPLIERS' ? 'supplier' : 'sourcing tender'}`,
              country: market,
              city: '',
              category: productQuery,
              summary: `Grounded web result discovered for ${productQuery} (${market}). Open the source link to review full details.`,
              sourceUrl: c.url,
              sourceTitle: c.title || c.url
            }));
        summaryLine = outputText
          .replace(/```(?:json)?[\s\S]*?```/gi, '')
          .trim()
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(-2)
          .join(' ');
      } catch (gErr: any) {
        fallbackUsed = true;
        fallbackNote = String(gErr?.message || 'Gemini search unavailable');
      }
    } else {
      fallbackUsed = true;
      fallbackNote = 'GEMINI_API_KEY unset on host — used live global registries';
    }

    if (rawCandidates.length === 0) {
      const reg = await discoverLiveWebCompanies({
        commodity: productQuery,
        market,
        role: targetRole === 'SUPPLIERS' ? 'SUPPLIER' : 'BUYER',
        wave: waveNumber,
        limit: 12
      });
      rawCandidates = reg.candidates.map((c) => ({
        companyName: c.companyName,
        title: `${c.companyName} — ${productQuery} (${targetRole === 'SUPPLIERS' ? 'Verified Exporter/Producer' : 'Verified Importer/Buyer'})`,
        country: c.country,
        city: c.city,
        category: productQuery,
        summary: c.description,
        website: c.website,
        sourceUrl: c.sourceUrl,
        sourceTitle: c.sourceTitle
      }));
      groundedCitations = reg.candidates
        .filter((c) => c.sourceUrl)
        .map((c) => ({ url: c.sourceUrl, title: c.sourceTitle }));
      fallbackUsed = true;
      if (!summaryLine) {
        summaryLine = `Live non-Indian registry scan (${reg.provider}) discovered ${rawCandidates.length} verified ${targetRole === 'SUPPLIERS' ? 'supplier' : 'buyer'} organizations matching "${productQuery}" in ${market}.`;
      }
    }

    const sessionId = safeId('srch');
    const nowIso = new Date().toISOString();
    let filteredSuppressedCount = 0;
    let savedNewLeadsCount = 0;
    const returnedLeads: BuyerRadarLead[] = [];
    const existingFingerprints = new Set(store.leads.map((l) => l.fingerprint));

    for (const raw of rawCandidates) {
      const companyName = String(raw?.companyName || raw?.buyer || raw?.organization || 'Verified Partner').trim();
      const title = String(raw?.title || `${productQuery} — ${targetRole === 'SUPPLIERS' ? 'Supplier Listing' : 'Active Requirement'}`).trim();
      const country = String(raw?.country || market || 'International').trim();
      const website = String(raw?.website || '').trim();
      const sourceUrl = String(raw?.sourceUrl || raw?.url || '').trim();
      const sourceTitle = String(raw?.sourceTitle || title).trim();
      const summary = String(raw?.summary || '').trim();

      const indiaCheck = isStrictIndiaRecord({
        companyName,
        country,
        city: raw?.city,
        website,
        description: summary,
        sourceUrl
      });
      if (indiaCheck.excluded) {
        filteredSuppressedCount += 1;
        continue;
      }

      if ((website && isDirectoryOrSocialHost(website)) || (sourceUrl && isDirectoryOrSocialHost(sourceUrl))) {
        filteredSuppressedCount += 1;
        continue;
      }

      const suppressed = findMatchingSuppression(store, {
        companyName,
        title,
        website: website || sourceUrl,
        country,
        summary
      });

      if (suppressed) {
        suppressed.hits = (suppressed.hits || 0) + 1;
        filteredSuppressedCount += 1;
        continue;
      }

      const itemCitations: BuyerRadarCitation[] = [];
      if (sourceUrl && /^https?:\/\//i.test(sourceUrl)) itemCitations.push({ url: sourceUrl, title: sourceTitle });
      for (const gc of groundedCitations) {
        if (itemCitations.length >= 3) break;
        if (!itemCitations.some((ic) => ic.url === gc.url) && sourceUrl && normalizeDomain(sourceUrl) === normalizeDomain(gc.url)) {
          itemCitations.push(gc);
        }
      }
      if (itemCitations.length === 0 && groundedCitations.length > 0) itemCitations.push(groundedCitations[0]);

      const fingerprint = buildLeadFingerprint(companyName, country, website || sourceUrl);
      const duplicate = existingFingerprints.has(fingerprint)
        ? store.leads.find((l) => l.fingerprint === fingerprint)
        : findDuplicateLead(store.leads, { companyName, country, website: website || sourceUrl, fingerprint });
      if (duplicate) {
        if (!returnedLeads.some((rl) => rl.id === duplicate.id)) {
          returnedLeads.push(duplicate);
        }
        continue;
      }

      const kwHits = appliedBoosts.filter((kw) =>
        normalizeToken(`${title} ${summary} ${companyName}`).includes(kw)
      ).length;

      const lead: BuyerRadarLead = {
        id: safeId('lead'),
        targetRole,
        sourceMode: 'WEB_TENDER',
        companyName,
        title,
        productQuery,
        market,
        country,
        city: raw?.city ? String(raw.city).trim() : undefined,
        category: raw?.category ? String(raw.category).trim() : productQuery,
        summary: summary || undefined,
        website: website && /^https?:\/\//i.test(website) ? website : undefined,
        quantityHint: raw?.quantityHint ? String(raw.quantityHint).trim() : undefined,
        deadline: raw?.deadline ? String(raw.deadline).trim() : undefined,
        sourceCitations: itemCitations,
        status: 'NEW',
        fingerprint,
        searchSessionId: sessionId,
        score: Math.min(100, 68 + kwHits * 8 + (itemCitations.length > 0 ? 10 : 0)),
        createdAt: nowIso,
        updatedAt: nowIso
      };

      store.leads.unshift(lead);
      existingFingerprints.add(fingerprint);
      returnedLeads.push(lead);
      savedNewLeadsCount += 1;
    }

    const session: BuyerRadarSearchSession = {
      id: sessionId,
      targetRole,
      mode: 'WEB_TENDER',
      productQuery,
      market,
      refinedQuery,
      businessType,
      waveNumber,
      rawResultCount: rawCandidates.length,
      filteredSuppressedCount,
      savedNewLeadsCount,
      appliedBoosts,
      appliedExclusions,
      citations: groundedCitations.slice(0, 10),
      summaryMarkdown: summaryLine || undefined,
      createdAt: nowIso
    };

    store.searches.unshift(session);
    saveStore(store, owner);

    return res.json({
      success: true,
      fallbackUsed,
      fallbackNote: fallbackUsed ? fallbackNote : undefined,
      session,
      leads: returnedLeads,
      citations: groundedCitations,
      stats: computeStats(store),
      learningRules: store.learningRules
    });
  });

  // 4. POST auto-save Map search wave (unlimited accumulation!)
  app.post(`${prefix}/save-search`, (req, res) => {
    const owner = getOwner(req, res);
    if (!owner) return;
    const productQuery = String(req.body?.productQuery || '').trim();
    const market = String(req.body?.market || 'Global').trim();
    const radiusKm = Number(req.body?.radiusKm) || undefined;
    const targetRole: BuyerRadarTargetRole =
      String(req.body?.targetRole || 'BUYERS').toUpperCase() === 'SUPPLIERS' ? 'SUPPLIERS' : 'BUYERS';
    const businessType = String(
      req.body?.businessType || (targetRole === 'SUPPLIERS' ? 'Manufacturer / Exporter' : 'Importer / Wholesaler')
    ).trim();
    const waveNumber = Math.max(1, Number(req.body?.waveNumber) || 1);
    const rawPlaces = Array.isArray(req.body?.places) ? req.body.places : [];

    if (!productQuery) {
      return res.status(400).json({ success: false, message: 'productQuery is required.' });
    }

    const store = loadStore(owner);
    const sessionId = safeId('srch');
    const nowIso = new Date().toISOString();

    const appliedBoosts = store.learningRules.boosts.slice(0, 6).map((b) => b.keyword);
    const appliedExclusions = store.learningRules.suppressions
      .filter((r) => r.type === 'KEYWORD' || r.type === 'DOMAIN' || r.type === 'PLACE_ID')
      .slice(0, 10)
      .map((r) => r.value);

    const existingFingerprints = new Set(store.leads.map((l) => l.fingerprint));
    let filteredSuppressedCount = 0;
    let savedNewLeadsCount = 0;
    const savedLeads: BuyerRadarLead[] = [];

    for (const p of rawPlaces) {
      const placeId = String(p?.placeId || '').trim();
      const companyName = String(p?.displayName || p?.companyName || '').trim();
      if (!companyName && !placeId) continue;

      const country = String(p?.country || market || 'International').trim();
      const website = String(p?.websiteURI || p?.website || '').trim();
      const googleMapsUri = String(p?.googleMapsURI || p?.googleMapsUri || '').trim();

      const suppressed = findMatchingSuppression(store, { companyName, website, placeId, country });
      if (suppressed) {
        suppressed.hits = (suppressed.hits || 0) + 1;
        filteredSuppressedCount += 1;
        continue;
      }

      const fingerprint = buildLeadFingerprint(companyName, country, website, placeId);
      const duplicate = existingFingerprints.has(fingerprint)
        ? store.leads.find((l) => l.fingerprint === fingerprint)
        : findDuplicateLead(store.leads, { companyName, country, website, placeId, fingerprint });
      if (duplicate) {
        if (!savedLeads.some((sl) => sl.id === duplicate.id)) {
          savedLeads.push(duplicate);
        }
        continue;
      }

      // Google Maps ToS Compliance: persist allowed placeId reference + workflow fields only
      const lead: BuyerRadarLead = {
        id: safeId('lead'),
        targetRole,
        sourceMode: 'MAPS_REF',
        companyName: companyName || 'Google Maps Business Reference',
        title: `${companyName} — ${productQuery} (${targetRole === 'SUPPLIERS' ? 'Supplier' : 'Buyer'} • ${market})`,
        productQuery,
        market,
        country,
        category: businessType,
        website: website && /^https?:\/\//i.test(website) ? website : undefined,
        placeId: placeId || undefined,
        googleMapsUri: googleMapsUri && /^https?:\/\//i.test(googleMapsUri) ? googleMapsUri : undefined,
        sourceCitations: googleMapsUri ? [{ url: googleMapsUri, title: 'Google Maps' }] : [],
        status: p?.autoApprove ? 'APPROVED' : 'NEW',
        fingerprint,
        searchSessionId: sessionId,
        notes: p?.notes ? String(p.notes).trim() : undefined,
        score: 75,
        createdAt: nowIso,
        updatedAt: nowIso
      };

      store.leads.unshift(lead);
      existingFingerprints.add(fingerprint);
      savedLeads.push(lead);
      savedNewLeadsCount += 1;
    }

    const session: BuyerRadarSearchSession = {
      id: sessionId,
      targetRole,
      mode: 'MAPS',
      productQuery,
      market,
      refinedQuery: `${productQuery} ${businessType} in ${market} (Wave ${waveNumber})`,
      radiusKm,
      businessType,
      waveNumber,
      rawResultCount: rawPlaces.length,
      filteredSuppressedCount,
      savedNewLeadsCount,
      appliedBoosts,
      appliedExclusions,
      createdAt: nowIso
    };

    store.searches.unshift(session);
    saveStore(store, owner);

    res.json({
      success: true,
      session,
      savedLeads,
      stats: computeStats(store),
      learningRules: store.learningRules
    });
  });

  // 5. POST lead decision
  app.post(`${prefix}/leads/:id/decision`, (req, res) => {
    const owner = getOwner(req, res);
    if (!owner) return;
    const leadId = String(req.params.id || '').trim();
    const action = String(req.body?.action || '').trim().toUpperCase();
    const store = loadStore(owner);
    const idx = store.leads.findIndex((l) => l.id === leadId);

    if (idx === -1 && action === 'REJECT' && req.body?.transientPlace) {
      const tp = req.body.transientPlace;
      const reasonTag = String(req.body?.reasonTag || 'Wrong Product').trim();
      const addedRules: BuyerRadarSuppressionRule[] = [];
      if (tp.placeId) {
        const r = addSuppressionRuleUnique(store, {
          type: 'PLACE_ID',
          value: String(tp.placeId),
          label: String(tp.displayName || tp.companyName || tp.placeId),
          reasonTag
        });
        if (r) addedRules.push(r);
      }
      const dom = normalizeDomain(tp.websiteURI || tp.website);
      if (dom) {
        const r = addSuppressionRuleUnique(store, {
          type: 'DOMAIN',
          value: dom,
          label: dom,
          reasonTag
        });
        if (r) addedRules.push(r);
      }
      const kw = String(req.body?.negativeKeyword || '').trim();
      if (kw) {
        const r = addSuppressionRuleUnique(store, {
          type: 'KEYWORD',
          value: kw,
          label: kw,
          reasonTag
        });
        if (r) addedRules.push(r);
      }
      saveStore(store, owner);
      return res.json({
        success: true,
        addedRules,
        learningRules: store.learningRules,
        stats: computeStats(store)
      });
    }

    if (idx === -1) {
      return res.status(404).json({ success: false, message: 'Lead not found.' });
    }

    const lead = store.leads[idx];
    const nowIso = new Date().toISOString();
    const addedRules: BuyerRadarSuppressionRule[] = [];

    switch (action) {
      case 'APPROVE': {
        lead.status = 'APPROVED';
        lead.rejectReason = undefined;
        lead.updatedAt = nowIso;
        extractLearningKeywords(`${lead.productQuery} ${lead.category || ''}`)
          .slice(0, 2)
          .forEach((kw) => addOrBoostKeyword(store, kw, lead.market, 1));
        break;
      }
      case 'REJECT': {
        const reasonTag = String(req.body?.reasonTag || 'Wrong Product').trim();
        lead.status = 'REJECTED';
        lead.rejectReason = reasonTag;
        lead.updatedAt = nowIso;

        if (lead.placeId) {
          const r = addSuppressionRuleUnique(store, {
            type: 'PLACE_ID',
            value: lead.placeId,
            label: `${lead.companyName} (Place ID)`,
            reasonTag,
            sourceLeadId: lead.id
          });
          if (r) addedRules.push(r);
        }
        const dom = normalizeDomain(lead.website || lead.sourceCitations?.[0]?.url);
        if (dom) {
          const r = addSuppressionRuleUnique(store, {
            type: 'DOMAIN',
            value: dom,
            label: dom,
            reasonTag,
            sourceLeadId: lead.id
          });
          if (r) addedRules.push(r);
        }
        const fpRule = addSuppressionRuleUnique(store, {
          type: 'FINGERPRINT',
          value: lead.fingerprint,
          label: `${lead.companyName} (${lead.country})`,
          reasonTag,
          sourceLeadId: lead.id
        });
        if (fpRule) addedRules.push(fpRule);

        const negKw = String(req.body?.negativeKeyword || '').trim();
        if (negKw) {
          const kwRule = addSuppressionRuleUnique(store, {
            type: 'KEYWORD',
            value: negKw,
            label: negKw,
            reasonTag,
            sourceLeadId: lead.id
          });
          if (kwRule) addedRules.push(kwRule);
        }
        break;
      }
      case 'CONTACTED': {
        lead.status = 'CONTACTED';
        lead.emailSentAt = nowIso;
        if (req.body?.emailSubject) lead.lastEmailSubject = String(req.body.emailSubject).trim();
        if (req.body?.contactEmail) lead.contactEmail = String(req.body.contactEmail).trim();
        lead.updatedAt = nowIso;
        break;
      }
      case 'REPLIED': {
        lead.status = 'REPLIED';
        lead.updatedAt = nowIso;
        extractLearningKeywords(`${lead.productQuery} ${lead.category || ''} ${lead.title}`)
          .slice(0, 3)
          .forEach((kw) => addOrBoostKeyword(store, kw, lead.market, 2));
        break;
      }
      case 'NOTE': {
        lead.notes = String(req.body?.notes || '').trim();
        if (req.body?.contactEmail !== undefined) lead.contactEmail = String(req.body.contactEmail || '').trim() || undefined;
        if (req.body?.contactPhone !== undefined) lead.contactPhone = String(req.body.contactPhone || '').trim() || undefined;
        lead.updatedAt = nowIso;
        break;
      }
      case 'WORKSPACE_META': {
        if (req.body?.sheetSyncedAt) lead.sheetSyncedAt = String(req.body.sheetSyncedAt);
        if (req.body?.sheetUrl) lead.sheetUrl = String(req.body.sheetUrl);
        if (req.body?.calendarEventId) lead.calendarEventId = String(req.body.calendarEventId);
        if (req.body?.calendarEventLink) lead.calendarEventLink = String(req.body.calendarEventLink);
        lead.updatedAt = nowIso;
        break;
      }
      case 'DELETE': {
        store.leads.splice(idx, 1);
        saveStore(store, owner);
        return res.json({
          success: true,
          deletedId: leadId,
          stats: computeStats(store),
          learningRules: store.learningRules
        });
      }
      default:
        return res.status(400).json({ success: false, message: `Unsupported action: ${action}` });
    }

    saveStore(store, owner);
    return res.json({
      success: true,
      lead,
      addedRules,
      stats: computeStats(store),
      learningRules: store.learningRules
    });
  });

  // 6. POST add learning rule
  app.post(`${prefix}/learning-rules`, (req, res) => {
    const owner = getOwner(req, res);
    if (!owner) return;
    const kind = String(req.body?.kind || 'SUPPRESSION').trim().toUpperCase();
    const store = loadStore(owner);

    if (kind === 'BOOST') {
      const keyword = String(req.body?.keyword || req.body?.value || '').trim();
      const market = String(req.body?.market || '').trim() || undefined;
      if (!keyword || keyword.length < 3) {
        return res.status(400).json({ success: false, message: 'Keyword must be at least 3 characters.' });
      }
      addOrBoostKeyword(store, keyword, market, 2);
      saveStore(store, owner);
      return res.json({ success: true, learningRules: store.learningRules, stats: computeStats(store) });
    }

    const typeRaw = String(req.body?.type || 'KEYWORD').trim().toUpperCase();
    const validTypes = ['DOMAIN', 'PLACE_ID', 'FINGERPRINT', 'KEYWORD'] as const;
    const type = (validTypes.includes(typeRaw as any) ? typeRaw : 'KEYWORD') as BuyerRadarSuppressionRule['type'];
    const rawVal = String(req.body?.value || '').trim();
    const reasonTag = String(req.body?.reasonTag || 'Manual Admin Rule').trim();
    if (!rawVal) {
      return res.status(400).json({ success: false, message: 'Rule value is required.' });
    }
    const normalizedVal = type === 'DOMAIN' ? (normalizeDomain(rawVal) || rawVal.toLowerCase()) : rawVal;
    const rule = addSuppressionRuleUnique(store, { type, value: normalizedVal, label: normalizedVal, reasonTag });
    saveStore(store, owner);
    return res.json({ success: true, rule, learningRules: store.learningRules, stats: computeStats(store) });
  });

  // 7. DELETE undo/remove learning rule
  app.delete(`${prefix}/learning-rules/:id`, (req, res) => {
    const owner = getOwner(req, res);
    if (!owner) return;
    const id = String(req.params.id || '').trim();
    const store = loadStore(owner);
    store.learningRules.suppressions = store.learningRules.suppressions.filter((r) => r.id !== id);
    store.learningRules.boosts = store.learningRules.boosts.filter((b) => b.id !== id);
    saveStore(store, owner);
    return res.json({ success: true, learningRules: store.learningRules, stats: computeStats(store) });
  });
}

export function registerBuyerRadarRoutes(app: express.Application, deps: BuyerRadarRouteDeps): void {
  // Admin Master Radar routes
  mountRadarHandlers(app, '/api/v1/admin/buyer-radar', deps, (req, res) =>
    ensureAdmin(deps, req, res) ? 'admin' : null
  );

  // Member (Suppliers & Buyers) private Radar routes
  mountRadarHandlers(app, '/api/v1/radar', deps, (req, res) =>
    resolveMemberOwnerKey(deps, req, res)
  );

  // Admin-Only: Publish verified web tender to Trade Heaven Public Buy Leads & Sitemap
  // STRICT Google Maps ToS boundary: refuses raw MAPS_REF listings!
  app.post('/api/v1/admin/buyer-radar/leads/:id/publish-seo', async (req, res) => {
    if (!ensureAdmin(deps, req, res)) return;
    const id = String(req.params.id || '').trim();
    const store = loadStore('admin');
    const lead = store.leads.find((l) => l.id === id);
    if (!lead) return res.status(404).json({ success: false, message: 'Lead not found.' });

    if (lead.sourceMode === 'MAPS_REF') {
      return res.status(400).json({
        success: false,
        tosBlocked: true,
        message:
          'Raw Google Maps business listings cannot be published to public SEO pages or sitemaps under Google Maps Platform Terms of Service. Keep Maps leads inside the private CRM, or publish verified web tenders and Trade Heaven–authored sourcing requirements instead.'
      });
    }

    try {
      const customTitle = String(req.body?.title || lead.title || `${lead.productQuery} Procurement Requirement`).trim();
      const customSummary = String(req.body?.summary || lead.summary || `Verified public sourcing requirement for ${lead.productQuery} in ${lead.country}.`).trim();
      const primarySource = lead.sourceCitations?.[0]?.url || lead.website || '';
      const today = new Date().toISOString().split('T')[0];
      const expiry = new Date(Date.now() + 60 * 86400000).toISOString().split('T')[0];
      const rfqId = lead.publishedRfqId || `rfq-br-${safeSlug(lead.productQuery)}-${Date.now().toString(36)}`;

      const existing = deps.loadImportedRfqs();
      const normalized = deps.sanitizeRfq({
        id: rfqId,
        title: customTitle,
        productName: lead.productQuery || customTitle,
        category: lead.category || 'Global Wholesale Commodities',
        targetQuantity: 100,
        quantityUnit: lead.quantityHint || 'Units / Negotiable',
        targetPriceUsd: 0,
        preferredIncoterm: 'CIF',
        destinationPort: lead.city ? `${lead.city}, ${lead.country}` : lead.country,
        paymentTerms: 'LC / TT',
        detailedRequirements: primarySource ? `${customSummary}\n\nSource reference: ${primarySource}` : customSummary,
        detailedDescription: primarySource ? `${customSummary}\n\nSource reference: ${primarySource}` : customSummary,
        buyerCompany: lead.companyName || 'Verified Sourcing Buyer',
        buyerCountry: lead.country || 'International',
        buyerEmail: lead.contactEmail || '',
        buyerPhone: lead.contactPhone || '',
        buyerVerified: true,
        postedDate: today,
        postedLabel: 'Trade Heaven Buyer Radar',
        expiryDate: expiry,
        status: 'OPEN',
        urgency: 'STANDARD',
        quotesCount: 0,
        viewsCount: 1,
        source: 'buyer_radar_verified_tender',
        sourcePlatform: primarySource
          ? `Trade Heaven Verified Tender (${normalizeDomain(primarySource) || 'Public Notice'})`
          : 'Trade Heaven Verified Tender'
      });

      const merged = [normalized, ...existing.filter((item: any) => item?.id !== rfqId)];
      deps.saveImportedRfqs(merged);

      void deps.syncSitemaps({
        changedIds: [rfqId],
        reason: 'buyer_radar_tender_publish',
        skipNetworkPing: true
      });

      const canonicalUrl = `${deps.canonicalOrigin.replace(/\/+$/, '')}/rfq/${encodeURIComponent(rfqId)}`;
      lead.status = 'PUBLISHED_SEO';
      lead.publishedRfqId = rfqId;
      lead.publishedUrl = canonicalUrl;
      lead.updatedAt = new Date().toISOString();
      saveStore(store, 'admin');

      return res.json({
        success: true,
        lead,
        rfqId,
        publishedUrl: canonicalUrl,
        stats: computeStats(store),
        message: 'Published to Trade Heaven Public Buy Leads and queued sitemap refresh.'
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        message: err?.message || 'Failed to publish verified tender.'
      });
    }
  });

  // =========================================================================
  // ADMIN-ONLY CHRISTMAS GIFT EMAIL CAMPAIGN (PREVIEW -> APPROVE -> BROADCAST)
  // =========================================================================
  app.get('/api/v1/admin/buyer-radar/christmas-campaign', (req, res) => {
    if (!ensureAdmin(deps, req, res)) return;
    const campaign = loadChristmasCampaign();
    const audience = deps.getClientAudience
      ? deps.getClientAudience()
      : { paid: [], free: [], all: [] };
    const previewHtml = buildChristmasGiftEmailHtml({
      campaign,
      recipientName: 'Valued Trade Partner',
      companyName: 'Your Company',
      segmentLabel: 'All Paid & Free Clients',
      canonicalOrigin: deps.canonicalOrigin,
      isPreview: true
    });
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.json({
      success: true,
      campaign,
      posterUrl: CHRISTMAS_IMAGE_PATH,
      videoUrl: CHRISTMAS_VIDEO_PATH,
      previewHtml,
      audienceCounts: {
        paid: audience.paid.length,
        free: audience.free.length,
        all: audience.all.length
      },
      samplePaid: audience.paid.slice(0, 8),
      sampleFree: audience.free.slice(0, 8)
    });
  });

  app.post('/api/v1/admin/buyer-radar/christmas-campaign/preview', async (req, res) => {
    if (!ensureAdmin(deps, req, res)) return;
    if (!deps.sendCustomHtmlEmail) {
      return res.status(503).json({ success: false, message: 'Email dispatch service is not configured.' });
    }
    const adminEmail = String(req.body?.adminEmail || req.headers['x-user-email'] || 'sankalprajput15@gmail.com').trim();
    if (!adminEmail || !adminEmail.includes('@')) {
      return res.status(400).json({ success: false, message: 'Valid admin preview email address is required.' });
    }

    const campaign = loadChristmasCampaign();
    if (req.body?.subject) campaign.subject = String(req.body.subject).trim();
    if (req.body?.headline) campaign.headline = String(req.body.headline).trim();
    if (req.body?.introText) campaign.introText = String(req.body.introText).trim();
    if (req.body?.offerCodeText) campaign.offerCodeText = String(req.body.offerCodeText).trim();

    const posterAttachments = getChristmasPosterAttachments();
    const html = buildChristmasGiftEmailHtml({
      campaign,
      recipientName: 'Admin Reviewer',
      companyName: 'Trade Heaven Executive Desk',
      segmentLabel: 'Admin Preview (No Clients Emailed Yet)',
      canonicalOrigin: deps.canonicalOrigin,
      isPreview: true,
      useInlineCid: Boolean(posterAttachments)
    });
    const browserPreviewHtml = buildChristmasGiftEmailHtml({
      campaign,
      recipientName: 'Admin Reviewer',
      companyName: 'Trade Heaven Executive Desk',
      segmentLabel: 'Admin Preview (No Clients Emailed Yet)',
      canonicalOrigin: deps.canonicalOrigin,
      isPreview: true,
      useInlineCid: false
    });

    try {
      const receipt = await deps.sendCustomHtmlEmail({
        recipientEmail: adminEmail,
        recipientName: 'Trade Heaven Admin',
        companyName: 'Trade Heaven Global',
        subject: `[ADMIN PREVIEW — APPROVAL REQUIRED] ${campaign.subject}`,
        introMessage: campaign.introText,
        rawHtmlOverride: html,
        attachments: posterAttachments,
        category: 'ADMIN_CAMPAIGN_PREVIEW'
      });

      const nowIso = new Date().toISOString();
      if (receipt.success) {
        campaign.status = 'PREVIEW_SENT_TO_ADMIN';
        campaign.previewSentAt = nowIso;
        campaign.previewSentTo = adminEmail;
      }
      campaign.sendHistory.unshift({
        sentAt: nowIso,
        kind: 'ADMIN_PREVIEW',
        audience: adminEmail,
        totalAttempted: 1,
        successCount: receipt.success ? 1 : 0,
        failureCount: receipt.success ? 0 : 1,
        sampleRecipients: [adminEmail],
        sentBy: String(req.headers['x-user-email'] || 'admin')
      });
      saveChristmasCampaign(campaign);

      return res.json({
        success: receipt.success,
        campaign,
        previewHtml: browserPreviewHtml,
        message: receipt.success
          ? `Admin preview sent to ${adminEmail} with embedded Christmas poster. Review it in your inbox, then approve client broadcast when ready.`
          : receipt.error || 'Preview email could not be delivered via SMTP.'
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, message: err?.message || 'Failed to send admin preview email.' });
    }
  });

  app.post('/api/v1/admin/buyer-radar/christmas-campaign/approve-and-send', async (req, res) => {
    if (!ensureAdmin(deps, req, res)) return;
    if (!deps.sendCustomHtmlEmail || !deps.getClientAudience) {
      return res.status(503).json({ success: false, message: 'Email broadcast service is not configured.' });
    }
    const adminConfirmed = req.body?.adminConfirmed === true;
    const audienceScopeRaw = String(req.body?.audience || 'ALL').trim().toUpperCase();
    const audienceScope = (audienceScopeRaw === 'PAID' || audienceScopeRaw === 'FREE' ? audienceScopeRaw : 'ALL') as
      | 'ALL'
      | 'PAID'
      | 'FREE';

    if (!adminConfirmed) {
      return res.status(400).json({
        success: false,
        message: 'Explicit admin approval confirmation is required before emailing clients.'
      });
    }

    const campaign = loadChristmasCampaign();
    if (!campaign.previewSentAt) {
      return res.status(400).json({
        success: false,
        message: 'Send the preview email to Admin first and review it before approving broadcast to clients.'
      });
    }

    if (req.body?.subject) campaign.subject = String(req.body.subject).trim();
    if (req.body?.headline) campaign.headline = String(req.body.headline).trim();
    if (req.body?.introText) campaign.introText = String(req.body.introText).trim();
    if (req.body?.offerCodeText) campaign.offerCodeText = String(req.body.offerCodeText).trim();

    const pools = deps.getClientAudience();
    const recipients =
      audienceScope === 'PAID' ? pools.paid : audienceScope === 'FREE' ? pools.free : pools.all;

    if (recipients.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No valid client email addresses found in the selected audience.'
      });
    }

    const posterAttachments = getChristmasPosterAttachments();
    const approvedBy = String(req.headers['x-user-email'] || 'admin');
    const nowIso = new Date().toISOString();
    const useAsyncDispatch = req.body?.asyncDispatch === true || recipients.length > 5;

    const runDispatch = async () => {
      let successCount = 0;
      let failureCount = 0;
      const sampleRecipients: string[] = [];

      for (let i = 0; i < recipients.length; i += 1) {
        const r = recipients[i];
        if (sampleRecipients.length < 10) sampleRecipients.push(r.email);
        const html = buildChristmasGiftEmailHtml({
          campaign,
          recipientName: r.name || 'Trade Partner',
          companyName: r.companyName || '',
          segmentLabel: r.segment === 'PAID' ? 'Paid Member — Priority Access' : 'Free Member — New Year Access',
          canonicalOrigin: deps.canonicalOrigin,
          isPreview: false,
          useInlineCid: Boolean(posterAttachments)
        });
        try {
          const result = await deps.sendCustomHtmlEmail!({
            recipientEmail: r.email,
            recipientName: r.name,
            companyName: r.companyName,
            subject: campaign.subject,
            introMessage: campaign.introText,
            rawHtmlOverride: html,
            attachments: posterAttachments,
            category: 'NEW_YEAR_2027_CAMPAIGN'
          });
          if (result.success) successCount += 1;
          else failureCount += 1;
        } catch {
          failureCount += 1;
        }
        if ((i + 1) % 10 === 0 || i === recipients.length - 1) {
          campaign.sentCount = successCount;
          campaign.failedCount = failureCount;
          saveChristmasCampaign(campaign);
        }
      }

      const completedIso = new Date().toISOString();
      campaign.status = 'APPROVED_AND_SENT';
      campaign.approvedAt = completedIso;
      campaign.approvedBy = approvedBy;
      campaign.lastAudience = audienceScope;
      campaign.sentCount = successCount;
      campaign.failedCount = failureCount;
      campaign.sendHistory.unshift({
        sentAt: completedIso,
        kind: 'CLIENT_BROADCAST',
        audience: `${audienceScope} (${recipients.length} recipients)`,
        totalAttempted: recipients.length,
        successCount,
        failureCount,
        sampleRecipients,
        sentBy: approvedBy
      });
      saveChristmasCampaign(campaign);
      return { successCount, failureCount, sampleRecipients };
    };

    if (useAsyncDispatch) {
      campaign.status = 'SENDING';
      campaign.approvedAt = nowIso;
      campaign.approvedBy = approvedBy;
      campaign.lastAudience = audienceScope;
      campaign.sentCount = 0;
      campaign.failedCount = 0;
      saveChristmasCampaign(campaign);

      void runDispatch();

      return res.status(202).json({
        success: true,
        queuedAsync: true,
        inlineCidAttached: Boolean(posterAttachments),
        campaign,
        totalAttempted: recipients.length,
        audienceBreakdown: {
          paid: pools.paid.length,
          free: pools.free.length,
          all: pools.all.length
        },
        message: `New Year 2027 email broadcast started in the background for ${recipients.length} clients with inline embedded poster.`
      });
    }

    const { successCount, failureCount } = await runDispatch();
    return res.json({
      success: true,
      inlineCidAttached: Boolean(posterAttachments),
      campaign,
      totalAttempted: recipients.length,
      successCount,
      failureCount,
      message: `New Year 2027 email broadcast completed: ${successCount} queued/sent, ${failureCount} failed.`
    });
  });
}
