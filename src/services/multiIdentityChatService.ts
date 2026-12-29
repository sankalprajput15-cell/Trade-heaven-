import {
  AdminBuyerIdentity,
  ChatConversation,
  ChatMediaUploadResult,
  ChatMessageSenderRole,
  ChatMediaType,
  MultiChatMessage
} from '../types';

const API_BASE = '/api.php';

export const ALLOWED_CHAT_MEDIA_EXTENSIONS = [
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.mp4',
  '.webm',
  '.mov',
  '.pdf',
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
  '.csv',
  '.txt'
];

export const MAX_CHAT_MEDIA_SIZE_BYTES = 50 * 1024 * 1024; // 50MB

export function formatChatMediaSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function validateChatMediaFile(file: File): { valid: boolean; error?: string; mediaType?: ChatMediaType } {
  if (!file) {
    return { valid: false, error: 'No file selected.' };
  }
  const lowerName = (file.name || '').toLowerCase();
  const extMatch = ALLOWED_CHAT_MEDIA_EXTENSIONS.find(ext => lowerName.endsWith(ext));
  if (!extMatch) {
    return {
      valid: false,
      error: 'Unsupported format. Allowed: Images (.jpg, .png, .webp), Videos (.mp4, .webm, .mov), Documents (.pdf, .doc, .docx, .xls, .xlsx, .csv, .txt).'
    };
  }
  if (file.size > MAX_CHAT_MEDIA_SIZE_BYTES) {
    return {
      valid: false,
      error: `File size (${formatChatMediaSize(file.size)}) exceeds the 50 MB maximum limit.`
    };
  }
  let mediaType: ChatMediaType = 'image';
  if (['.mp4', '.webm', '.mov'].includes(extMatch)) {
    mediaType = 'video';
  } else if (['.pdf', '.doc', '.docx', '.xls', '.xlsx', '.csv', '.txt'].includes(extMatch)) {
    mediaType = 'pdf';
  }
  return { valid: true, mediaType };
}

const CHAT_BROADCAST_CHANNEL = 'tradeheaven_chat_events';

function emitLocalChatBroadcast(type: string, payload: any) {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return;
  try {
    const bc = new BroadcastChannel(CHAT_BROADCAST_CHANNEL);
    bc.postMessage({ type, payload, timestamp: new Date().toISOString() });
    bc.close();
  } catch {}
}

let activeChatAuthToken: string | null = null;

export function setChatServiceAuthToken(token: string | null | undefined) {
  const clean = typeof token === 'string' ? token.trim() : '';
  activeChatAuthToken = clean.length > 0 ? clean : null;
}

function getChatAuthHeaders(explicitToken?: string, extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = { ...(extra || {}) };
  const tok = (typeof explicitToken === 'string' && explicitToken.trim()) || activeChatAuthToken || '';
  if (tok && !headers.Authorization) {
    headers.Authorization = `Bearer ${tok}`;
  }
  return headers;
}

async function postChatAction<T = any>(
  action: string,
  payload: Record<string, any>,
  authToken?: string
): Promise<T> {
  const headers = getChatAuthHeaders(authToken, {
    'Content-Type': 'application/json',
    Accept: 'application/json'
  });
  const res = await fetch(`${API_BASE}?action=${encodeURIComponent(action)}`, {
    method: 'POST',
    cache: 'no-store',
    headers,
    body: JSON.stringify({ action, ...payload })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.success === false || data?.status === 'error') {
    const err: any = new Error(data?.message || `Chat API action "${action}" failed`);
    err.status = res.status;
    err.code = data?.code;
    err.quota = data?.quota || data?.data;
    if (
      (data?.code === 'FREE_MEMBER_ONE_TIME_CHAT_LIMIT' || data?.code === 'FREE_MEMBER_DAILY_MESSAGE_LIMIT') &&
      typeof window !== 'undefined'
    ) {
      try {
        window.dispatchEvent(new CustomEvent('tradeheaven_free_message_quota_updated', { detail: err.quota }));
      } catch {}
    }
    throw err;
  }
  return data as T;
}

const cachedBuyerIdentities: AdminBuyerIdentity[] = [];
const cachedConversationsByKey = new Map<string, ChatConversation[]>();
const cachedMessagesByConvId = new Map<string, MultiChatMessage[]>();

const CHAT_MSG_BACKUP_PREFIX = 'th_chat_msgs_v1_';
const CHAT_CONV_BACKUP_PREFIX = 'th_chat_convs_v1_';
const CHAT_OUTBOX_STORAGE_KEY = 'th_chat_pending_outbox_v1';

interface PendingOutboxMessage {
  clientMessageId: string;
  conversationId: string;
  senderRole: ChatMessageSenderRole;
  messageText?: string;
  mediaType?: ChatMediaType;
  mediaUrl?: string;
  mediaName?: string;
  mediaSize?: number;
  supplierId?: string;
  supplierEmail?: string;
  queuedAt: string;
}

function readPersistentMessagesBackup(conversationId: string): MultiChatMessage[] {
  if (typeof window === 'undefined' || !conversationId) return [];
  try {
    const raw = localStorage.getItem(`${CHAT_MSG_BACKUP_PREFIX}${conversationId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const scoped = parsed.filter(
      (m: any) => m?.id && (!m.conversationId || String(m.conversationId) === conversationId)
    );
    if (scoped.length !== parsed.length) {
      localStorage.setItem(`${CHAT_MSG_BACKUP_PREFIX}${conversationId}`, JSON.stringify(scoped));
    }
    return scoped;
  } catch {
    return [];
  }
}

function writePersistentMessagesBackup(conversationId: string, messages: MultiChatMessage[]) {
  if (typeof window === 'undefined' || !conversationId) return;
  try {
    // Store latest 200 messages strictly scoped to this conversationId
    const scoped = messages.filter(
      m => m?.id && (!m.conversationId || String(m.conversationId) === conversationId)
    );
    const trimmed = scoped.slice(-200);
    localStorage.setItem(`${CHAT_MSG_BACKUP_PREFIX}${conversationId}`, JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota errors
  }
}

function readPersistentConversationsBackup(cacheKey: string): ChatConversation[] {
  if (typeof window === 'undefined' || !cacheKey) return [];
  try {
    const raw = localStorage.getItem(`${CHAT_CONV_BACKUP_PREFIX}${cacheKey.slice(0, 120)}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writePersistentConversationsBackup(cacheKey: string, convs: ChatConversation[]) {
  if (typeof window === 'undefined' || !cacheKey) return;
  try {
    localStorage.setItem(`${CHAT_CONV_BACKUP_PREFIX}${cacheKey.slice(0, 120)}`, JSON.stringify(convs.slice(0, 150)));
  } catch {
    // Ignore storage quota errors
  }
}

export function mergeMessagesChronologically(
  existing: MultiChatMessage[],
  incoming: MultiChatMessage[],
  conversationId?: string
): MultiChatMessage[] {
  let targetConvId = conversationId ? String(conversationId).trim() : '';
  if (!targetConvId && incoming.length > 0) {
    const incomingConvIds = new Set(
      incoming.map(m => String(m?.conversationId || '').trim()).filter(Boolean)
    );
    if (incomingConvIds.size === 1) {
      targetConvId = Array.from(incomingConvIds)[0];
    }
  }

  const belongs = (m: MultiChatMessage) => {
    if (!m?.id) return false;
    if (!targetConvId) return true;
    const mc = String(m.conversationId || '').trim();
    return !mc || mc === targetConvId;
  };

  const byId = new Map<string, MultiChatMessage>();
  for (const m of existing) {
    if (belongs(m)) byId.set(m.id, m);
  }
  for (const m of incoming) {
    if (!belongs(m)) continue;
    const prev = byId.get(m.id);
    byId.set(m.id, prev ? { ...prev, ...m, isRead: Boolean(prev.isRead || m.isRead) } : m);
  }
  return Array.from(byId.values()).sort(
    (a, b) => new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime()
  );
}

function readPendingOutbox(): PendingOutboxMessage[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(CHAT_OUTBOX_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writePendingOutbox(list: PendingOutboxMessage[]) {
  if (typeof window === 'undefined') return;
  try {
    if (list.length === 0) {
      localStorage.removeItem(CHAT_OUTBOX_STORAGE_KEY);
    } else {
      localStorage.setItem(CHAT_OUTBOX_STORAGE_KEY, JSON.stringify(list.slice(-50)));
    }
  } catch {
    // Ignore storage errors
  }
}

function enqueuePendingOutbox(item: PendingOutboxMessage) {
  const list = readPendingOutbox();
  if (!list.some(x => x.clientMessageId === item.clientMessageId)) {
    list.push(item);
    writePendingOutbox(list);
  }
}

function removeFromPendingOutbox(clientMessageId: string) {
  const list = readPendingOutbox();
  const next = list.filter(x => x.clientMessageId !== clientMessageId);
  if (next.length !== list.length) {
    writePendingOutbox(next);
  }
}

let isFlushingOutbox = false;

export async function flushPendingChatOutbox(authToken?: string): Promise<number> {
  if (isFlushingOutbox || typeof window === 'undefined') return 0;
  const pending = readPendingOutbox();
  if (pending.length === 0) return 0;

  isFlushingOutbox = true;
  let flushed = 0;
  try {
    for (const item of pending) {
      try {
        const json = await postChatAction<{ data: MultiChatMessage }>(
          'send_chat_message',
          {
            conversationId: item.conversationId,
            senderRole: item.senderRole,
            messageText: item.messageText,
            mediaType: item.mediaType,
            mediaUrl: item.mediaUrl,
            mediaName: item.mediaName,
            mediaSize: item.mediaSize,
            supplierId: item.supplierId,
            supplierEmail: item.supplierEmail,
            clientMessageId: item.clientMessageId
          },
          authToken
        );
        removeFromPendingOutbox(item.clientMessageId);
        if (json?.data) {
          const prev = cachedMessagesByConvId.get(item.conversationId) || readPersistentMessagesBackup(item.conversationId);
          const merged = mergeMessagesChronologically(prev, [json.data], item.conversationId);
          cachedMessagesByConvId.set(item.conversationId, merged);
          writePersistentMessagesBackup(item.conversationId, merged);
          emitLocalChatBroadcast('chat:new_message', {
            conversationId: item.conversationId,
            message: json.data
          });
        }
        flushed += 1;
      } catch (err: any) {
        // Stop retrying permanent quota/validation errors; keep transient network errors queued
        if (err?.status === 400 || err?.status === 403 || err?.status === 429) {
          removeFromPendingOutbox(item.clientMessageId);
        }
      }
    }
  } finally {
    isFlushingOutbox = false;
  }
  return flushed;
}

async function fetchJsonWithRetry(url: string, init: RequestInit): Promise<any> {
  let lastErr: any;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, init);
      if (res.status >= 500 && attempt < 2) {
        await new Promise(resolve => setTimeout(resolve, 350 * (attempt + 1)));
        continue;
      }
      return await res.json().catch(() => ({}));
    } catch (err) {
      lastErr = err;
      if (attempt < 2) {
        await new Promise(resolve => setTimeout(resolve, 350 * (attempt + 1)));
      }
    }
  }
  throw lastErr;
}

export async function fetchBuyerIdentities(): Promise<AdminBuyerIdentity[]> {
  try {
    const json = await fetchJsonWithRetry(`${API_BASE}?action=get_buyer_identities&_t=${Date.now()}`, {
      cache: 'no-store',
      headers: getChatAuthHeaders(undefined, { Accept: 'application/json', 'Cache-Control': 'no-cache' })
    });
    if (Array.isArray(json?.data)) {
      cachedBuyerIdentities.splice(0, cachedBuyerIdentities.length, ...json.data);
      return json.data;
    }
    return [...cachedBuyerIdentities];
  } catch {
    return [...cachedBuyerIdentities];
  }
}

export async function createBuyerIdentity(
  payload: Omit<AdminBuyerIdentity, 'id' | 'createdAt'>
): Promise<AdminBuyerIdentity> {
  const json = await postChatAction<{ data: AdminBuyerIdentity }>('create_buyer_identity', payload);
  emitLocalChatBroadcast('chat:identity_updated', { identity: json.data });
  return json.data;
}

export async function updateBuyerIdentity(
  payload: Partial<AdminBuyerIdentity> & { id: string }
): Promise<AdminBuyerIdentity> {
  const json = await postChatAction<{ data: AdminBuyerIdentity }>('update_buyer_identity', payload);
  emitLocalChatBroadcast('chat:identity_updated', { identity: json.data });
  return json.data;
}

export async function deleteBuyerIdentity(id: string): Promise<void> {
  await postChatAction('delete_buyer_identity', { id });
  emitLocalChatBroadcast('chat:identity_deleted', { id });
}

export const JEL_JAPAN_IDENTITY_ID = 'persona-jel-japan-enterprise-ltd';
export const JEL_JAPAN_ICPO_PDF_URL =
  '/uploads/chat_media/JEL_Japan_ICPO_CIF_Poland_BW_Attached_Docs-v2.pdf';
export const JEL_JAPAN_ICPO_PDF_NAME = 'JEL_Japan_ICPO_CIF_Poland_BW_Attached_Docs.pdf';
export const JEL_JAPAN_ICPO_PDF_SIZE_BYTES = 8176921; // ~7.8 MB

export function buildAdsAndBannerIcpoMessage(
  supplierName: string,
  identity?: Partial<AdminBuyerIdentity> | null
): string {
  const safeSupplier = String(supplierName || 'Team').trim();
  const buyerName = identity?.buyerName || 'Michael Robinson';
  const buyerTitle = identity?.title || 'President & CEO';
  const company = identity?.companyName || 'JEL Japan Enterprise Ltd';
  const regLine = identity?.companyRegNo ? `Company Reg. No. ${identity.companyRegNo}` : 'Company Reg. No. C2014081201614';
  const vatLine = identity?.vatRegNo ? `VAT Reg. No. ${identity.vatRegNo}` : 'VAT Reg. No. 129222';
  const portLine = identity?.destinationPort || 'Port of Point Lisas, Trinidad & Tobago';
  const isJel =
    identity?.id === JEL_JAPAN_IDENTITY_ID ||
    company.toLowerCase().includes('jel japan');

  if (isJel) {
    return `Hello ${safeSupplier},

We have seen your ads and banner on the Trade Heaven site and are reaching out as a verified buyer on behalf of ${company} (${regLine} | ${vatLine}).

Please find attached our official signed Irrevocable Corporate Purchase Order (ICPO) dated December 19, 2026:
• Commodity: Ultra-Low-Sulphur Diesel EN590-10PPM (Origin: Poland)
• Quantity: 200,000 MT per Month (12 Months with R&E up to 36 Months)
• Delivery Term: CIF ${portLine}
• Target Price (Per SCO): Gross USD $680.00/MT — Net USD $670.00/MT
• Payment Terms: MT103 TT within 5 banking days after vessel arrival at discharge port, SGS inspection, and export documents (first shipment 3-party CPA shared 50/50)
• Attached Corporate Docs: Annex A (Certificate of Incorporation) & Annex B (VAT Registration Certificate)

Please review the attached ICPO PDF and reply directly in this Trade Heaven chat with your confirmation, SCO/SPA terms, and availability.

Best regards,
${buyerName}
${buyerTitle}, ${company}
${identity?.website || 'www.jeljapanenterpriseltd.info'}`;
  }

  return `Hello ${safeSupplier},

We have seen your ads and banner on the Trade Heaven site and are reaching out as a verified buyer on behalf of ${company}.

${identity?.productInterest ? `We are actively sourcing: ${identity.productInterest}.\n\n` : ''}Please find our attached official ICPO / corporate documentation and reply here in Trade Heaven chat with your availability, best CIF/FOB pricing, and standard procedure.

Best regards,
${buyerName}${buyerTitle ? `, ${buyerTitle}` : ''}
${company}`;
}

export async function sendIcpoEmailToSupplier(payload: {
  supplierId?: string;
  supplierName: string;
  supplierCompany?: string;
  supplierEmail: string;
  identityId: string;
  messageText: string;
  icpoPdfUrl?: string;
  icpoPdfName?: string;
  fromAdsCampaign?: boolean;
}): Promise<{
  success: boolean;
  supplierMailAccepted?: boolean;
  adminCopyAccepted?: boolean;
  adminCopiesSent?: number;
  adminCopyRecipients?: string[];
  deliveryMode?: string;
  error?: string;
  message?: string;
}> {
  const res = await fetch('/api/v1/admin/chat-send-icpo-email', {
    method: 'POST',
    headers: getChatAuthHeaders(undefined, { 'Content-Type': 'application/json', Accept: 'application/json' }),
    body: JSON.stringify(payload)
  });
  return res.json().catch(() => ({ success: false, message: 'Invalid server response' }));
}

export async function sendAdCampaignSuccessEmail(payload: {
  supplierId?: string;
  recipientEmail: string;
  recipientName: string;
  companyName: string;
  campaignNote?: string;
}): Promise<{
  success: boolean;
  supplierMailAccepted?: boolean;
  adminCopyAccepted?: boolean;
  adminCopiesSent?: number;
  adminCopyRecipients?: string[];
  deliveryMode?: string;
  trackingId?: string;
  error?: string;
  message?: string;
}> {
  const res = await fetch('/api/v1/admin/send-ad-launched-email', {
    method: 'POST',
    headers: getChatAuthHeaders(undefined, { 'Content-Type': 'application/json', Accept: 'application/json' }),
    body: JSON.stringify(payload)
  });
  return res.json().catch(() => ({ success: false, message: 'Invalid server response' }));
}

export function stripLegacyProtectionTags(value?: string): string {
  return String(value || '')
    .replace(/\s*\[Protected(?:\s+by\s+Trade\s+Heaven)?\]/gi, '')
    .replace(/\s*\[Exact Address Hidden\]/gi, '')
    .trim();
}

function normalizeCleanMaskedPhone(phone?: string): string {
  const cleaned = stripLegacyProtectionTags(phone);
  if (!cleaned) return '+1 (•••) •••-••••';
  if (cleaned.includes('•') || cleaned.includes('*')) {
    const ccMatch = cleaned.match(/^\+?(\d{1,3})/);
    const areaMatch = cleaned.match(/\(\s*(\d{2,4})\s*\)/);
    if (ccMatch && areaMatch) return `+${ccMatch[1]} (${areaMatch[1]}) •••-••••`;
    if (ccMatch) return `+${ccMatch[1]} (•••) •••-••••`;
    return '+1 (•••) •••-••••';
  }
  return cleaned;
}

function normalizeCleanMaskedEmail(email?: string): string {
  const cleaned = stripLegacyProtectionTags(email);
  if (!cleaned) return 'b••••@••••.com';
  return cleaned;
}

export function sanitizeConversationForDisplay(
  conv: ChatConversation,
  viewMode: 'admin' | 'supplier' | 'buyer' = 'supplier'
): ChatConversation {
  if (!conv || !conv.identity) return conv;
  const idn = conv.identity;
  const cleanCountry = stripLegacyProtectionTags(idn.country || 'United States') || 'United States';
  const cleanCity = stripLegacyProtectionTags(idn.city || '');
  const cleanPhone = stripLegacyProtectionTags(idn.phone || '');
  const cleanEmail = stripLegacyProtectionTags(idn.email || '');
  const cleanCompany = stripLegacyProtectionTags(idn.companyName || '');
  const cleanAddress = stripLegacyProtectionTags(idn.address || '');

  return {
    ...conv,
    identity: {
      ...idn,
      country: cleanCountry,
      city: cleanCity,
      phone: viewMode === 'supplier' && !conv.showPhone ? normalizeCleanMaskedPhone(cleanPhone) : cleanPhone,
      email: viewMode === 'supplier' && !conv.showEmail ? normalizeCleanMaskedEmail(cleanEmail) : cleanEmail,
      companyName:
        viewMode === 'supplier' && !conv.showCompany
          ? cleanCompany || `Verified Importer • ${cleanCountry}`
          : cleanCompany,
      address:
        viewMode === 'supplier' && !conv.showCompany
          ? cleanAddress || (cleanCity ? `${cleanCity}, ${cleanCountry}` : cleanCountry)
          : cleanAddress
    }
  };
}

export async function fetchChatConversations(options: {
  viewMode: 'admin' | 'supplier' | 'buyer';
  supplierId?: string;
  supplierEmail?: string;
  buyerId?: string;
  buyerEmail?: string;
  buyerCompany?: string;
}): Promise<ChatConversation[]> {
  const params = new URLSearchParams({
    action: 'get_chat_conversations',
    view_mode: options.viewMode,
    _t: String(Date.now())
  });
  if (options.supplierId) params.set('supplier_id', options.supplierId);
  if (options.supplierEmail) params.set('supplier_email', options.supplierEmail);
  if (options.buyerId) params.set('buyer_id', options.buyerId);
  if (options.buyerEmail) params.set('buyer_email', options.buyerEmail);
  if (options.buyerCompany) params.set('buyer_company', options.buyerCompany);
  const cacheKey = `${options.viewMode}:${options.supplierId || ''}:${options.supplierEmail || ''}:${options.buyerId || ''}:${options.buyerEmail || ''}:${options.buyerCompany || ''}`;

  try {
    const json = await fetchJsonWithRetry(`${API_BASE}?${params.toString()}`, {
      cache: 'no-store',
      headers: getChatAuthHeaders(undefined, { Accept: 'application/json', 'Cache-Control': 'no-cache' })
    });
    if (Array.isArray(json?.data)) {
      const sanitized = json.data.map((c: ChatConversation) => sanitizeConversationForDisplay(c, options.viewMode));
      cachedConversationsByKey.set(cacheKey, sanitized);
      writePersistentConversationsBackup(cacheKey, sanitized);
      return sanitized;
    }
    return cachedConversationsByKey.get(cacheKey) || readPersistentConversationsBackup(cacheKey);
  } catch {
    return cachedConversationsByKey.get(cacheKey) || readPersistentConversationsBackup(cacheKey);
  }
}

export async function createOrGetChatConversation(payload: {
  identityId: string;
  supplierId: string;
  supplierName: string;
  supplierEmail?: string;
  supplierCompany?: string;
  supplierCountry?: string;
  showPhone?: boolean;
  showEmail?: boolean;
  showCompany?: boolean;
  initiatedBy?: 'supplier' | 'admin';
}): Promise<ChatConversation> {
  const json = await postChatAction<{ data: ChatConversation }>('create_chat_conversation', payload);
  emitLocalChatBroadcast('chat:conversation_created', {
    conversationId: json.data?.id,
    supplierId: payload.supplierId,
    identityId: payload.identityId
  });
  return json.data;
}

export interface BuyLeadChatTarget {
  leadId?: string;
  buyerName: string;
  companyName?: string;
  country: string;
  city?: string;
  productInterest: string;
  quantityLabel?: string;
  targetPort?: string;
  category?: string;
  email?: string;
  phone?: string;
  address?: string;
}

function cleanRealContactEmail(raw?: string): string {
  const cleaned = stripLegacyProtectionTags(raw).trim();
  if (!cleaned || !cleaned.includes('@')) return '';
  const lower = cleaned.toLowerCase();
  if (
    lower.includes('help@tradeheaven.net') ||
    lower.includes('support@tradeheaven.net') ||
    lower.includes('not verified') ||
    lower.includes('not provided') ||
    lower.includes('••') ||
    lower.includes('***')
  ) {
    return '';
  }
  return cleaned;
}

function cleanRealContactPhone(raw?: string): string {
  const cleaned = stripLegacyProtectionTags(raw).trim();
  if (!cleaned) return '';
  const lower = cleaned.toLowerCase();
  if (
    lower.includes('not verified') ||
    lower.includes('not provided') ||
    lower.includes('help desk') ||
    lower.includes('••') ||
    lower.includes('***')
  ) {
    return '';
  }
  const digits = cleaned.replace(/\D/g, '');
  if (digits.length < 7) return '';
  return cleaned;
}

export interface AdminBuyerDeskFocusRequest {
  identityId?: string;
  conversationId?: string;
  buyerName?: string;
  companyName?: string;
  productInterest?: string;
  requestedAt: number;
}

const ADMIN_DESK_FOCUS_STORAGE_KEY = 'tradeheaven_admin_buyer_desk_focus_v1';
let pendingAdminDeskFocusMemory: AdminBuyerDeskFocusRequest | null = null;

export function setPendingAdminBuyerDeskFocus(request: Omit<AdminBuyerDeskFocusRequest, 'requestedAt'>): void {
  const full: AdminBuyerDeskFocusRequest = {
    ...request,
    requestedAt: Date.now()
  };
  pendingAdminDeskFocusMemory = full;
  if (typeof window !== 'undefined') {
    try {
      sessionStorage.setItem(ADMIN_DESK_FOCUS_STORAGE_KEY, JSON.stringify(full));
    } catch {}
  }
}

export function consumeAdminBuyerDeskFocus(): AdminBuyerDeskFocusRequest | null {
  let req = pendingAdminDeskFocusMemory;
  pendingAdminDeskFocusMemory = null;
  if (typeof window !== 'undefined') {
    try {
      const raw = sessionStorage.getItem(ADMIN_DESK_FOCUS_STORAGE_KEY);
      if (!req && raw) {
        req = JSON.parse(raw);
      }
      sessionStorage.removeItem(ADMIN_DESK_FOCUS_STORAGE_KEY);
    } catch {}
  }
  if (!req || Date.now() - Number(req.requestedAt || 0) > 120000) {
    return null;
  }
  return req;
}

export interface InboxConversationFocusRequest {
  conversationId: string;
  requestedAt: number;
}

const INBOX_CONV_FOCUS_STORAGE_KEY = 'tradeheaven_inbox_conv_focus_v1';
let pendingInboxFocusMemory: InboxConversationFocusRequest | null = null;

export function setPendingInboxConversationFocus(conversationId: string): void {
  if (!conversationId) return;
  const full: InboxConversationFocusRequest = {
    conversationId,
    requestedAt: Date.now()
  };
  pendingInboxFocusMemory = full;
  if (typeof window !== 'undefined') {
    try {
      sessionStorage.setItem(INBOX_CONV_FOCUS_STORAGE_KEY, JSON.stringify(full));
    } catch {}
  }
}

export function consumeInboxConversationFocus(): InboxConversationFocusRequest | null {
  let req = pendingInboxFocusMemory;
  pendingInboxFocusMemory = null;
  if (typeof window !== 'undefined') {
    try {
      const raw = sessionStorage.getItem(INBOX_CONV_FOCUS_STORAGE_KEY);
      if (!req && raw) {
        req = JSON.parse(raw);
      }
      sessionStorage.removeItem(INBOX_CONV_FOCUS_STORAGE_KEY);
    } catch {}
  }
  if (!req || !req.conversationId || Date.now() - Number(req.requestedAt || 0) > 120000) {
    return null;
  }
  return req;
}

export function matchBuyerIdentityForLead(
  identities: AdminBuyerIdentity[],
  lead: BuyLeadChatTarget
): AdminBuyerIdentity | undefined {
  const cleanBuyerName = stripLegacyProtectionTags(lead.buyerName || '').trim() || 'Procurement Desk';
  const cleanCompany = stripLegacyProtectionTags(lead.companyName || '').trim() || cleanBuyerName;
  const cleanProduct = (lead.productInterest || '').trim() || 'Bulk Sourcing Requirement';
  const cleanEmail = cleanRealContactEmail(lead.email);

  const normEmail = cleanEmail.toLowerCase();
  const normCompany = cleanCompany.toLowerCase();
  const normBuyer = cleanBuyerName.toLowerCase();
  const normProduct = cleanProduct.toLowerCase().slice(0, 50);

  return identities.find(idn => {
    if (normEmail && String(idn.email || '').trim().toLowerCase() === normEmail) {
      const idnProd = String(idn.productInterest || '').trim().toLowerCase();
      const idnComp = String(idn.companyName || '').trim().toLowerCase();
      if (!idnProd || idnProd.includes(normProduct) || idnComp === normCompany) {
        return true;
      }
    }
    const idnComp = String(idn.companyName || '').trim().toLowerCase();
    const idnName = String(idn.buyerName || '').trim().toLowerCase();
    const idnProd = String(idn.productInterest || '').trim().toLowerCase();
    if (normCompany.length >= 3 && idnComp === normCompany && idnName === normBuyer && idnProd.includes(normProduct)) {
      return true;
    }
    return false;
  });
}

export async function ensureBuyerIdentityForLead(lead: BuyLeadChatTarget): Promise<AdminBuyerIdentity> {
  const cleanBuyerName = stripLegacyProtectionTags(lead.buyerName || '').trim() || 'Procurement Desk';
  const cleanCompany = stripLegacyProtectionTags(lead.companyName || '').trim() || cleanBuyerName;
  const cleanCountry = stripLegacyProtectionTags(lead.country || '').trim() || 'Global';
  const cleanCity = stripLegacyProtectionTags(lead.city || '').trim();
  const cleanProduct = (lead.productInterest || '').trim() || 'Bulk Sourcing Requirement';
  const cleanEmail = cleanRealContactEmail(lead.email);
  const cleanPhone = cleanRealContactPhone(lead.phone);
  const cleanAddress = stripLegacyProtectionTags(lead.address || '').trim() || (cleanCity ? `${cleanCity}, ${cleanCountry}` : cleanCountry);
  const productSummary = [
    cleanProduct,
    lead.quantityLabel ? `(${lead.quantityLabel})` : '',
    lead.targetPort ? `• Port: ${lead.targetPort}` : ''
  ]
    .filter(Boolean)
    .join(' ')
    .slice(0, 180);

  const identities = await fetchBuyerIdentities();
  const matched = matchBuyerIdentityForLead(identities, lead);
  if (matched) return matched;

  return createBuyerIdentity({
    buyerName: cleanBuyerName,
    companyName: cleanCompany,
    country: cleanCountry,
    city: cleanCity,
    address: cleanAddress,
    phone: cleanPhone,
    email: cleanEmail,
    productInterest: productSummary,
    verifiedBuyer: true
  });
}

export async function openAdminBuyerDeskForLead(
  lead: BuyLeadChatTarget,
  conversationId?: string
): Promise<AdminBuyerIdentity> {
  const identity = await ensureBuyerIdentityForLead(lead);
  setPendingAdminBuyerDeskFocus({
    identityId: identity.id,
    conversationId,
    buyerName: identity.buyerName,
    companyName: identity.companyName,
    productInterest: identity.productInterest
  });
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('tradeheaven_open_admin_buyer_desk', {
        detail: {
          identityId: identity.id,
          conversationId,
          buyerName: identity.buyerName,
          companyName: identity.companyName
        }
      })
    );
  }
  return identity;
}

export async function openBuyLeadChat(
  lead: BuyLeadChatTarget,
  supplierUser: {
    id: string;
    name?: string;
    email?: string;
    companyName?: string;
    country?: string;
  }
): Promise<ChatConversation> {
  const json = await postChatAction<{ data: ChatConversation }>('open_buy_lead_chat', {
    lead: {
      leadId: lead.leadId || '',
      buyerName: lead.buyerName || 'Verified Buyer',
      companyName: lead.companyName || '',
      country: lead.country || 'United States',
      city: lead.city || '',
      address: lead.address || '',
      productInterest: lead.productInterest || 'Bulk Sourcing Requirement',
      quantityLabel: lead.quantityLabel || '',
      targetPort: lead.targetPort || '',
      phone: lead.phone || '',
      email: lead.email || ''
    },
    supplierId: supplierUser.id || `supp-${(supplierUser.email || 'user').toLowerCase()}`,
    supplierName: supplierUser.name || supplierUser.companyName || 'Verified Supplier',
    supplierEmail: supplierUser.email || '',
    supplierCompany: supplierUser.companyName || supplierUser.name || '',
    supplierCountry: supplierUser.country || 'India'
  });

  emitLocalChatBroadcast('chat:conversation_created', {
    conversationId: json.data?.id,
    supplierId: supplierUser.id,
    identityId: json.data?.identityId
  });

  return sanitizeConversationForDisplay(json.data, 'supplier');
}

export async function toggleChatVisibility(payload: {
  conversationId: string;
  showPhone?: boolean;
  showEmail?: boolean;
  showCompany?: boolean;
}): Promise<{ conversationId: string; showPhone: boolean; showEmail: boolean; showCompany: boolean }> {
  const json = await postChatAction<{
    data: { conversationId: string; showPhone: boolean; showEmail: boolean; showCompany: boolean };
  }>('toggle_chat_visibility', payload);
  emitLocalChatBroadcast('chat:visibility_updated', json.data);
  return json.data;
}

export async function fetchChatMessages(
  conversationId: string,
  readerRole?: ChatMessageSenderRole,
  authToken?: string
): Promise<MultiChatMessage[]> {
  const params = new URLSearchParams({
    action: 'get_chat_messages',
    conversation_id: conversationId,
    _t: String(Date.now())
  });
  if (readerRole) params.set('reader_role', readerRole);
  const headers: Record<string, string> = { Accept: 'application/json', 'Cache-Control': 'no-cache' };
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }
  try {
    const json = await fetchJsonWithRetry(`${API_BASE}?${params.toString()}`, {
      cache: 'no-store',
      headers
    });
    if (Array.isArray(json?.data)) {
      const serverScoped = json.data.filter(
        (m: MultiChatMessage) => m?.id && (!m.conversationId || String(m.conversationId) === conversationId)
      );
      const localBackup = cachedMessagesByConvId.get(conversationId) || readPersistentMessagesBackup(conversationId);
      const merged = mergeMessagesChronologically(localBackup, serverScoped, conversationId);
      cachedMessagesByConvId.set(conversationId, merged);
      writePersistentMessagesBackup(conversationId, merged);
      return merged;
    }
    // Secondary zero-loss recovery endpoint if primary returned non-array
    const recovery = await fetchJsonWithRetry(
      `/api/v1/chat/retrieve?conversation_id=${encodeURIComponent(conversationId)}&_t=${Date.now()}`,
      { cache: 'no-store', headers }
    ).catch(() => null);
    if (Array.isArray(recovery?.data)) {
      const recoveryScoped = recovery.data.filter(
        (m: MultiChatMessage) => m?.id && (!m.conversationId || String(m.conversationId) === conversationId)
      );
      const localBackup = cachedMessagesByConvId.get(conversationId) || readPersistentMessagesBackup(conversationId);
      const merged = mergeMessagesChronologically(localBackup, recoveryScoped, conversationId);
      cachedMessagesByConvId.set(conversationId, merged);
      writePersistentMessagesBackup(conversationId, merged);
      return merged;
    }
    return (cachedMessagesByConvId.get(conversationId) || readPersistentMessagesBackup(conversationId)).filter(
      m => !m.conversationId || String(m.conversationId) === conversationId
    );
  } catch {
    return (cachedMessagesByConvId.get(conversationId) || readPersistentMessagesBackup(conversationId)).filter(
      m => !m.conversationId || String(m.conversationId) === conversationId
    );
  }
}

export interface ServerChatNotification {
  id: string;
  messageId: string;
  conversationId: string;
  identityId?: string;
  targetRole: 'BUYER' | 'SUPPLIER' | 'ADMIN';
  targetUserId?: string;
  targetEmail?: string;
  targetCompany?: string;
  senderRole: ChatMessageSenderRole;
  senderName: string;
  buyerName: string;
  buyerCompany: string;
  supplierName: string;
  supplierCompany: string;
  productInterest: string;
  title: string;
  message: string;
  preview: string;
  linkView: 'SUPPLIER_MESSAGES' | 'CLIENT_ADMIN';
  isRead: boolean;
  readAt?: string;
  createdAt: string;
  timestamp: number;
}

export async function fetchPersistentChatNotifications(params: {
  role: string;
  userId?: string;
  email?: string;
  companyName?: string;
  authToken?: string;
  limit?: number;
  throwOnError?: boolean;
}): Promise<ServerChatNotification[]> {
  const qs = new URLSearchParams({
    role: String(params.role || '').toUpperCase(),
    _t: String(Date.now())
  });
  if (params.userId) qs.set('user_id', params.userId);
  if (params.email) qs.set('email', params.email);
  if (params.companyName) qs.set('company', params.companyName);
  if (params.limit) qs.set('limit', String(params.limit));

  const headers: Record<string, string> = { Accept: 'application/json', 'Cache-Control': 'no-cache' };
  if (params.authToken) {
    headers.Authorization = `Bearer ${params.authToken}`;
  }
  try {
    const res = await fetch(`/api/v1/chat/notifications?${qs.toString()}`, {
      cache: 'no-store',
      headers
    });
    if (!res.ok) {
      if (params.throwOnError) {
        throw new Error(`HTTP ${res.status}`);
      }
      return [];
    }
    const json = await res.json().catch(() => ({}));
    return Array.isArray(json?.data) ? json.data : [];
  } catch (err) {
    if (params.throwOnError) {
      throw err;
    }
    return [];
  }
}

export async function markPersistentChatNotificationsRead(params: {
  ids?: string[];
  conversationId?: string;
  markAll?: boolean;
  role: string;
  userId?: string;
  email?: string;
  companyName?: string;
  authToken?: string;
}): Promise<void> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json'
  };
  if (params.authToken) {
    headers.Authorization = `Bearer ${params.authToken}`;
  }
  try {
    await fetch('/api/v1/chat/notifications/read', {
      method: 'POST',
      cache: 'no-store',
      headers,
      body: JSON.stringify({
        ids: params.ids,
        conversationId: params.conversationId,
        markAll: params.markAll,
        role: params.role,
        userId: params.userId,
        email: params.email,
        companyName: params.companyName
      })
    });
  } catch {
    // Non-blocking sync
  }
}

export async function markChatMessagesRead(
  conversationId: string,
  readerRole: ChatMessageSenderRole,
  authToken?: string
): Promise<{
  conversationId: string;
  readerRole: ChatMessageSenderRole;
  readSenderRole: ChatMessageSenderRole;
  updatedCount: number;
  readAt: string;
  skippedUnauthenticated?: boolean;
}> {
  const json = await postChatAction<{
    data: {
      conversationId: string;
      readerRole: ChatMessageSenderRole;
      readSenderRole: ChatMessageSenderRole;
      updatedCount: number;
      readAt: string;
      skippedUnauthenticated?: boolean;
    };
  }>('mark_chat_read', { conversationId, readerRole }, authToken);
  if (json.data?.updatedCount > 0 && !json.data?.skippedUnauthenticated) {
    emitLocalChatBroadcast('chat:messages_read', json.data);
  }
  return json.data;
}

export interface VerifiedEmailAlertRecord {
  messageId: string;
  conversationId: string;
  supplierEmail: string;
  supplierMailAccepted: boolean;
  adminCopyRecipients: string[];
  adminCopyAccepted: boolean;
  deliveryMode: 'LIVE_SMTP' | 'PHP_MAIL_RELAY' | 'UNCONFIGURED';
  sentAt: string;
  error?: string;
}

export interface ChatThreadInsight {
  conversationId: string;
  supplierId: string;
  supplierEmail: string;
  hasVerifiedLogin: boolean;
  isCurrentlyOnline: boolean;
  lastLoginAt: string | null;
  lastActiveAt: string | null;
  loginCount: number;
  verifiedMessageIds: string[];
  lastVerifiedReadAt: string | null;
  lastVerifiedReadByEmail: string | null;
  verifiedEmailsByLogin: string[];
  verifiedConvReadIds: string[];
  smtpConfigured?: boolean;
  adminAlertRecipients?: string[];
  emailAlertReceiptsByMsgId?: Record<string, VerifiedEmailAlertRecord>;
}

export async function reverifyChatEmailAlert(payload: {
  conversationId: string;
  messageId: string;
  messageText?: string;
  supplierEmail?: string;
  supplierName?: string;
  supplierCompany?: string;
  buyerName?: string;
  buyerCountry?: string;
}): Promise<{ success: boolean; data?: VerifiedEmailAlertRecord; message?: string }> {
  const res = await fetch('/api/v1/admin/chat-reverify-email-alert', {
    method: 'POST',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(payload)
  });
  const json = await res.json().catch(() => ({}));
  return {
    success: Boolean(res.ok && json?.success),
    data: json?.data,
    message: json?.message
  };
}

export async function fetchChatThreadInsight(params: {
  conversationId: string;
  supplierEmail?: string;
  supplierId?: string;
}): Promise<ChatThreadInsight | null> {
  try {
    const qs = new URLSearchParams({
      conversation_id: params.conversationId,
      _t: String(Date.now())
    });
    if (params.supplierEmail) qs.set('supplier_email', params.supplierEmail);
    if (params.supplierId) qs.set('supplier_id', params.supplierId);
    const res = await fetch(`/api/v1/admin/chat-thread-insight?${qs.toString()}`, {
      cache: 'no-store',
      headers: { Accept: 'application/json', 'Cache-Control': 'no-cache' }
    });
    const json = await res.json().catch(() => ({}));
    return json?.data || null;
  } catch {
    return null;
  }
}

export async function processUnseenChatAlerts(
  minAgeSeconds = 60,
  options?: { manualTrigger?: boolean; conversationId?: string }
): Promise<{
  processedCount: number;
  alertsSent: number;
  supplierAlerts: number;
  adminAlerts: number;
  adminCopiesSent?: number;
  failedCount?: number;
  checkedConversations?: number;
  checkedMessages?: number;
  smtpVerified?: boolean;
  messageIds?: string[];
  details: Array<{
    conversationId: string;
    targetRole: 'supplier' | 'admin' | 'admin_copy';
    recipient: string;
    subject: string;
    messageCount: number;
    supplierMailAccepted?: boolean;
    adminCopyAccepted?: boolean;
    deliveryMode?: string;
    error?: string;
  }>;
}> {
  const json = await postChatAction<{ data: any }>('process_unseen_alerts', {
    minAgeSeconds,
    manualTrigger: Boolean(options?.manualTrigger),
    conversationId: options?.conversationId || ''
  });
  return json.data;
}

export async function sendChatMessage(payload: {
  conversationId: string;
  senderRole: ChatMessageSenderRole;
  messageText?: string;
  mediaType?: ChatMediaType;
  mediaUrl?: string;
  mediaName?: string;
  mediaSize?: number;
  supplierId?: string;
  supplierEmail?: string;
  authToken?: string;
  clientMessageId?: string;
}): Promise<MultiChatMessage> {
  const { authToken, ...rawBody } = payload;
  const clientMessageId =
    rawBody.clientMessageId ||
    `cmsg-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  const bodyPayload = { ...rawBody, clientMessageId };

  let lastErr: any;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const json = await postChatAction<{ data: MultiChatMessage }>('send_chat_message', bodyPayload, authToken);
      removeFromPendingOutbox(clientMessageId);

      // Persist immediately in client backup cache so retrieval is instant even before next poll
      if (json?.data) {
        const prev =
          cachedMessagesByConvId.get(payload.conversationId) ||
          readPersistentMessagesBackup(payload.conversationId);
        const merged = mergeMessagesChronologically(prev, [json.data], payload.conversationId);
        cachedMessagesByConvId.set(payload.conversationId, merged);
        writePersistentMessagesBackup(payload.conversationId, merged);
      }

      emitLocalChatBroadcast('chat:new_message', {
        conversationId: payload.conversationId,
        message: json.data
      });
      if (payload.senderRole === 'supplier' && typeof window !== 'undefined') {
        try {
          window.dispatchEvent(new CustomEvent('tradeheaven_free_message_quota_updated'));
        } catch {}
      }
      return json.data;
    } catch (err: any) {
      lastErr = err;
      // Do not retry business-rule / validation errors (e.g. 400, 403, 429 quota)
      if (err?.status && err.status >= 400 && err.status < 500) {
        throw err;
      }
      if (attempt < 2) {
        await new Promise(resolve => setTimeout(resolve, 400 * (attempt + 1)));
      }
    }
  }

  // Queue transient network failure in local outbox so it automatically flushes on reconnect (zero data loss)
  enqueuePendingOutbox({
    clientMessageId,
    conversationId: payload.conversationId,
    senderRole: payload.senderRole,
    messageText: payload.messageText,
    mediaType: payload.mediaType,
    mediaUrl: payload.mediaUrl,
    mediaName: payload.mediaName,
    mediaSize: payload.mediaSize,
    supplierId: payload.supplierId,
    supplierEmail: payload.supplierEmail,
    queuedAt: new Date().toISOString()
  });
  throw lastErr;
}

export function uploadChatMedia(
  file: File,
  onProgress?: (percent: number) => void
): Promise<ChatMediaUploadResult> {
  const validation = validateChatMediaFile(file);
  if (!validation.valid) {
    return Promise.reject(new Error(validation.error || 'Invalid file'));
  }

  return new Promise((resolve, reject) => {
    const formData = new FormData();
    formData.append('file', file);

    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_BASE}?action=upload_chat_media`, true);

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && onProgress) {
        const pct = Math.min(99, Math.round((evt.loaded / evt.total) * 100));
        onProgress(pct);
      }
    };

    xhr.onload = () => {
      try {
        const parsed = JSON.parse(xhr.responseText || '{}');
        if (xhr.status >= 200 && xhr.status < 300 && parsed?.success && parsed?.mediaUrl) {
          onProgress?.(100);
          resolve({
            success: true,
            mediaType: parsed.mediaType || validation.mediaType || 'image',
            mediaUrl: parsed.mediaUrl,
            mediaName: parsed.mediaName || file.name,
            mediaSize: Number(parsed.mediaSize || file.size),
            mimeType: parsed.mimeType
          });
        } else {
          reject(new Error(parsed?.message || `Upload failed (HTTP ${xhr.status})`));
        }
      } catch {
        reject(new Error('Invalid JSON response from media upload endpoint.'));
      }
    };

    xhr.onerror = () => {
      reject(new Error('Network error while uploading media attachment.'));
    };

    xhr.send(formData);
  });
}

export interface ChatSocketEvent {
  type:
    | 'chat:connected'
    | 'chat:new_message'
    | 'chat:visibility_updated'
    | 'chat:conversation_created'
    | 'chat:identity_updated'
    | 'chat:identity_deleted'
    | 'chat:messages_read'
    | 'chat:alerts_processed'
    | string;
  payload?: any;
  timestamp?: string;
}

export interface ChatSubscriptionOptions {
  /** Optional bounded HTTP poll function used when WebSockets are disabled (e.g. PHP shared hosting) */
  pollFn?: () => Promise<unknown>;
  /** Returns true only when the chat drawer/inbox is actively open and user is authenticated */
  isActive?: () => boolean;
  /** Base polling interval in ms (defaults to 15000ms) */
  pollIntervalMs?: number;
  /** Hard-stop polling after N consecutive failures (defaults to 2) */
  maxConsecutiveFailures?: number;
}

const IS_REALTIME_SOCKET_ENABLED =
  typeof import.meta !== 'undefined' &&
  String((import.meta as any).env?.VITE_ENABLE_WEBSOCKET || '').toLowerCase() === 'true';

export function subscribeMultiIdentityChatEvents(
  onEvent: (evt: ChatSocketEvent) => void,
  options?: ChatSubscriptionOptions
): () => void {
  if (typeof window === 'undefined') return () => {};

  let ws: WebSocket | null = null;
  let sse: EventSource | null = null;
  let bc: BroadcastChannel | null = null;
  let closedByCaller = false;
  let reconnectTimer: number | null = null;
  let sseReconnectTimer: number | null = null;
  let pingTimer: number | null = null;
  let pollTimer: number | null = null;
  let wsFailures = 0;
  let sseFailures = 0;
  let pollFailures = 0;
  let pollStopped = false;
  let pollInFlight = false;

  const maxPollFailures = Math.max(1, options?.maxConsecutiveFailures ?? 2);
  const basePollInterval = Math.max(5000, options?.pollIntervalMs ?? 15000);

  // Deduplicate identical events delivered simultaneously by BroadcastChannel or optional transports
  const recentKeys = new Map<string, number>();
  const dispatch = (evt: ChatSocketEvent) => {
    if (!evt || !evt.type || evt.type === 'pong') return;
    if (evt.type !== 'chat:connected') {
      const fingerprint = `${evt.type}:${evt.payload?.message?.id || evt.payload?.conversationId || evt.payload?.identity?.id || evt.payload?.id || ''}:${evt.timestamp || ''}`;
      const now = Date.now();
      const prevAt = recentKeys.get(fingerprint);
      if (prevAt && now - prevAt < 1500) return;
      recentKeys.set(fingerprint, now);
      if (recentKeys.size > 100) {
        for (const [k, ts] of recentKeys.entries()) {
          if (now - ts > 4000) recentKeys.delete(k);
        }
      }
    }
    onEvent(evt);
  };

  // 1. Cross-tab BroadcastChannel for instant multi-tab Chrome updates (zero network cost)
  if (typeof BroadcastChannel !== 'undefined') {
    try {
      bc = new BroadcastChannel(CHAT_BROADCAST_CHANNEL);
      bc.onmessage = (msgEvt) => {
        const parsed = msgEvt.data;
        if (parsed && parsed.type) {
          dispatch(parsed);
        }
      };
    } catch {}
  }

  // 2. Bounded HTTP polling via api.php (only when caller supplies pollFn for an open chat/inbox view)
  const scheduleNextPoll = () => {
    if (closedByCaller || pollStopped || !options?.pollFn) return;
    if (pollTimer) {
      window.clearTimeout(pollTimer);
      pollTimer = null;
    }
    const backoffFactor = pollFailures > 0 ? Math.pow(2, pollFailures) : 1;
    const delay = Math.min(60000, basePollInterval * backoffFactor);
    pollTimer = window.setTimeout(() => {
      void runPollCycle();
    }, delay);
  };

  const runPollCycle = async () => {
    if (closedByCaller || pollStopped || !options?.pollFn || pollInFlight) return;
    if (document.hidden || document.visibilityState === 'hidden') {
      scheduleNextPoll();
      return;
    }
    if (options.isActive && !options.isActive()) {
      scheduleNextPoll();
      return;
    }
    pollInFlight = true;
    try {
      await options.pollFn();
      pollFailures = 0;
    } catch {
      pollFailures += 1;
      if (pollFailures >= maxPollFailures) {
        pollStopped = true;
        return;
      }
    } finally {
      pollInFlight = false;
      if (!closedByCaller && !pollStopped) {
        scheduleNextPoll();
      }
    }
  };

  const onVisibilityOrFocus = () => {
    if (closedByCaller || pollStopped || !options?.pollFn) return;
    if (!document.hidden && (!options.isActive || options.isActive())) {
      void runPollCycle();
    }
  };

  if (options?.pollFn) {
    scheduleNextPoll();
    window.addEventListener('focus', onVisibilityOrFocus);
    document.addEventListener('visibilitychange', onVisibilityOrFocus);
  }

  // 3. Optional WebSocket & SSE strictly gated behind VITE_ENABLE_WEBSOCKET=true
  // Disabled by default on PHP/Apache shared hosting to prevent infinite wss:// and /stream reconnect loops.
  const connectSse = () => {
    if (!IS_REALTIME_SOCKET_ENABLED || closedByCaller || sseFailures >= 2 || typeof EventSource === 'undefined') return;
    try {
      sse = new EventSource('/api/v1/chat/stream');
      sse.onopen = () => {
        sseFailures = 0;
      };
      sse.onmessage = (msgEvt) => {
        try {
          const parsed = JSON.parse(String(msgEvt.data || '{}'));
          dispatch(parsed);
        } catch {}
      };
      sse.onerror = () => {
        try {
          sse?.close();
        } catch {}
        sse = null;
        sseFailures += 1;
        if (!closedByCaller && sseFailures < 2 && !sseReconnectTimer) {
          sseReconnectTimer = window.setTimeout(() => {
            sseReconnectTimer = null;
            connectSse();
          }, 3000 * sseFailures);
        }
      };
    } catch {}
  };

  const connectWs = () => {
    if (!IS_REALTIME_SOCKET_ENABLED || closedByCaller || wsFailures >= 2) return;
    try {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${protocol}//${window.location.host}/ws/chat`;
      ws = new WebSocket(url);

      ws.onopen = () => {
        wsFailures = 0;
        if (pingTimer) window.clearInterval(pingTimer);
        pingTimer = window.setInterval(() => {
          if (ws && ws.readyState === WebSocket.OPEN && !document.hidden) {
            try {
              ws.send(JSON.stringify({ type: 'ping' }));
            } catch {}
          }
        }, 25000);
      };

      ws.onmessage = (msgEvt) => {
        try {
          const parsed = JSON.parse(String(msgEvt.data || '{}'));
          dispatch(parsed);
        } catch {}
      };

      ws.onclose = () => {
        if (pingTimer) {
          window.clearInterval(pingTimer);
          pingTimer = null;
        }
        wsFailures += 1;
        if (!closedByCaller && wsFailures < 2) {
          const delay = Math.min(15000, 2000 * Math.pow(2, wsFailures));
          reconnectTimer = window.setTimeout(connectWs, delay);
        }
      };

      ws.onerror = () => {
        try {
          ws?.close();
        } catch {}
      };
    } catch {
      wsFailures += 1;
      if (!closedByCaller && wsFailures < 2) {
        reconnectTimer = window.setTimeout(connectWs, 4000);
      }
    }
  };

  if (IS_REALTIME_SOCKET_ENABLED) {
    connectSse();
    connectWs();
  }

  return () => {
    closedByCaller = true;
    if (reconnectTimer) window.clearTimeout(reconnectTimer);
    if (sseReconnectTimer) window.clearTimeout(sseReconnectTimer);
    if (pingTimer) window.clearInterval(pingTimer);
    if (pollTimer) window.clearTimeout(pollTimer);
    if (options?.pollFn) {
      window.removeEventListener('focus', onVisibilityOrFocus);
      document.removeEventListener('visibilitychange', onVisibilityOrFocus);
    }
    try {
      ws?.close();
    } catch {}
    try {
      sse?.close();
    } catch {}
    try {
      bc?.close();
    } catch {}
  };
}

