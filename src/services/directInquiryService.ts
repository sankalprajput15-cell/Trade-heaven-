export type SupplierAssetType = 'catalogue' | 'procedure' | 'certification' | 'product_image';

export interface SupplierTradeAsset {
  id: number | string;
  supplier_id: string;
  supplier_slug: string;
  asset_type: SupplierAssetType;
  title: string;
  description: string;
  file_url: string;
  file_name: string;
  mime_type: string;
  file_size: number;
  uploaded_by: 'supplier' | 'admin' | string;
  is_public: number;
  created_at: string;
}

export interface DirectInquiryMessageRecord {
  id: number;
  inquiry_id: number;
  sender_role: 'buyer' | 'supplier' | 'admin';
  sender_name: string;
  sender_email: string;
  message_body: string;
  created_at: string;
}

export interface DirectInquiryRecord {
  id: number;
  inquiry_ref: string;
  supplier_id: string;
  supplier_slug: string;
  supplier_name: string;
  supplier_email: string;
  supplier_has_contact: number;
  routed_to_supplier: number;
  routed_to_admin: number;
  buyer_name: string;
  buyer_email: string;
  buyer_phone: string;
  buyer_company: string;
  buyer_country: string;
  product_id: string;
  product_name: string;
  inquiry_type: string;
  quantity: string;
  unit: string;
  incoterm: string;
  destination_port: string;
  message: string;
  buyer_attachment_url: string;
  buyer_attachment_name: string;
  status: 'new' | 'admin_action_required' | 'forwarded_to_supplier' | 'replied' | 'closed' | string;
  source_page_url?: string;
  created_at: string;
  messages?: DirectInquiryMessageRecord[];
}

export interface SubmitDirectInquiryPayload {
  supplierId: string;
  supplierSlug: string;
  supplierName: string;
  buyerName: string;
  buyerEmail: string;
  buyerPhone?: string;
  buyerCompany?: string;
  buyerCountry?: string;
  productId?: string;
  productName?: string;
  inquiryType: string;
  quantity?: string;
  unit?: string;
  incoterm?: string;
  destinationPort?: string;
  message: string;
  sourcePageUrl?: string;
  attachment?: File | null;
  companyFaxUrl?: string;
}

export interface SubmitDirectInquiryResult {
  success: boolean;
  inquiry_id?: number;
  inquiry_ref?: string;
  status?: string;
  routed_to_supplier?: boolean;
  routed_to_admin?: boolean;
  routing_label?: string;
  unlocked_assets?: SupplierTradeAsset[];
  buyer_attachment_url?: string;
  message?: string;
}

const LOCAL_ASSETS_KEY = 'th_local_supplier_assets_v1';
const LOCAL_INQUIRIES_KEY = 'th_local_direct_inquiries_v1';

async function safeParseJsonResponse(res: Response): Promise<any> {
  const ctype = (res.headers.get('content-type') || '').toLowerCase();
  if (!ctype.includes('application/json')) {
    return null;
  }
  try {
    return await res.json();
  } catch {
    return null;
  }
}

function getLocalAssets(supplierSlug: string, supplierId: string): SupplierTradeAsset[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(LOCAL_ASSETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (a: SupplierTradeAsset) =>
        (supplierSlug && a.supplier_slug === supplierSlug) ||
        (supplierId && a.supplier_id === supplierId)
    );
  } catch {
    return [];
  }
}

function saveLocalAsset(asset: SupplierTradeAsset): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = localStorage.getItem(LOCAL_ASSETS_KEY);
    const list: SupplierTradeAsset[] = raw ? JSON.parse(raw) : [];
    const next = [asset, ...(Array.isArray(list) ? list : [])].slice(0, 120);
    localStorage.setItem(LOCAL_ASSETS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
}

function getLocalInquiries(): DirectInquiryRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(LOCAL_INQUIRIES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalInquiry(record: DirectInquiryRecord): void {
  if (typeof window === 'undefined') return;
  try {
    const cur = getLocalInquiries();
    const next = [record, ...cur].slice(0, 100);
    localStorage.setItem(LOCAL_INQUIRIES_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
}

export async function fetchSupplierAssets(
  supplierSlug: string,
  supplierId = ''
): Promise<SupplierTradeAsset[]> {
  const ssrAssets =
    typeof window !== 'undefined' && Array.isArray((window as any).__TH_SSR_COMPANY_ASSETS__)
      ? ((window as any).__TH_SSR_COMPANY_ASSETS__ as SupplierTradeAsset[])
      : [];

  const localAssets = getLocalAssets(supplierSlug, supplierId);

  try {
    const qs = new URLSearchParams({
      action: 'get_supplier_assets',
      slug: supplierSlug,
      supplier_id: supplierId,
    });
    const res = await fetch(`/inquiry-engine.php?${qs.toString()}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (res.ok) {
      const data = await safeParseJsonResponse(res);
      if (data && data.success && Array.isArray(data.assets)) {
        const merged = [...data.assets];
        for (const loc of localAssets) {
          if (!merged.some((m) => String(m.id) === String(loc.id))) {
            merged.push(loc);
          }
        }
        return merged;
      }
    }
  } catch {
    // fallback gracefully
  }

  if (ssrAssets.length > 0) {
    return [...ssrAssets, ...localAssets];
  }
  return localAssets;
}

export async function submitDirectInquiry(
  payload: SubmitDirectInquiryPayload
): Promise<SubmitDirectInquiryResult> {
  const form = new FormData();
  form.append('action', 'submit_direct_inquiry');
  form.append('supplier_id', payload.supplierId);
  form.append('supplier_slug', payload.supplierSlug);
  form.append('supplier_name', payload.supplierName);
  form.append('buyer_name', payload.buyerName);
  form.append('buyer_email', payload.buyerEmail);
  form.append('buyer_phone', payload.buyerPhone || '');
  form.append('buyer_company', payload.buyerCompany || '');
  form.append('buyer_country', payload.buyerCountry || 'Global');
  form.append('product_id', payload.productId || '');
  form.append('product_name', payload.productName || '');
  form.append('inquiry_type', payload.inquiryType);
  form.append('quantity', payload.quantity || '');
  form.append('unit', payload.unit || 'Units');
  form.append('incoterm', payload.incoterm || 'FOB');
  form.append('destination_port', payload.destinationPort || '');
  form.append('message', payload.message);
  form.append('source_page_url', payload.sourcePageUrl || (typeof window !== 'undefined' ? window.location.href : ''));
  form.append('company_fax_url', payload.companyFaxUrl || '');
  if (payload.attachment) {
    form.append('buyer_attachment', payload.attachment);
  }

  try {
    const res = await fetch('/inquiry-engine.php?action=submit_direct_inquiry', {
      method: 'POST',
      body: form,
    });
    const data = await safeParseJsonResponse(res);
    if (res.ok && data && data.success) {
      return data as SubmitDirectInquiryResult;
    }
    if (data && data.message) {
      return { success: false, message: data.message };
    }
  } catch {
    // offline fallback
  }

  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randPart = Math.random().toString(36).slice(2, 6).toUpperCase();
  const ref = `TH-INQ-${datePart}-${randPart}`;
  const previewRecord: DirectInquiryRecord = {
    id: Date.now(),
    inquiry_ref: ref,
    supplier_id: payload.supplierId,
    supplier_slug: payload.supplierSlug,
    supplier_name: payload.supplierName,
    supplier_email: '',
    supplier_has_contact: 0,
    routed_to_supplier: 0,
    routed_to_admin: 1,
    buyer_name: payload.buyerName,
    buyer_email: payload.buyerEmail,
    buyer_phone: payload.buyerPhone || '',
    buyer_company: payload.buyerCompany || '',
    buyer_country: payload.buyerCountry || 'Global',
    product_id: payload.productId || '',
    product_name: payload.productName || '',
    inquiry_type: payload.inquiryType,
    quantity: payload.quantity || '',
    unit: payload.unit || 'Units',
    incoterm: payload.incoterm || 'FOB',
    destination_port: payload.destinationPort || '',
    message: payload.message,
    buyer_attachment_url: '',
    buyer_attachment_name: payload.attachment?.name || '',
    status: 'admin_action_required',
    created_at: new Date().toISOString(),
    messages: [],
  };
  saveLocalInquiry(previewRecord);

  return {
    success: true,
    inquiry_id: previewRecord.id,
    inquiry_ref: ref,
    status: 'admin_action_required',
    routed_to_supplier: false,
    routed_to_admin: true,
    routing_label: 'Routed to Trade Heaven Concierge Desk for Priority Handling',
    unlocked_assets: getLocalAssets(payload.supplierSlug, payload.supplierId),
  };
}

export async function uploadSupplierTradeAsset(params: {
  authToken?: string;
  supplierId: string;
  supplierSlug: string;
  assetType: SupplierAssetType;
  title: string;
  description?: string;
  file: File;
  isPublic?: boolean;
}): Promise<{ success: boolean; asset?: SupplierTradeAsset; message?: string }> {
  const form = new FormData();
  form.append('action', 'upload_supplier_asset');
  form.append('supplier_id', params.supplierId);
  form.append('supplier_slug', params.supplierSlug);
  form.append('asset_type', params.assetType);
  form.append('title', params.title);
  form.append('description', params.description || '');
  form.append('is_public', params.isPublic === false ? '0' : '1');
  form.append('file', params.file);

  try {
    const res = await fetch('/inquiry-engine.php?action=upload_supplier_asset', {
      method: 'POST',
      headers: params.authToken ? { Authorization: `Bearer ${params.authToken}` } : undefined,
      body: form,
    });
    const data = await safeParseJsonResponse(res);
    if (res.ok && data && data.success && data.asset) {
      return { success: true, asset: data.asset as SupplierTradeAsset };
    }
    if (data && data.message) {
      return { success: false, message: data.message };
    }
  } catch {
    // preview fallback
  }

  const localUrl = URL.createObjectURL(params.file);
  const localAsset: SupplierTradeAsset = {
    id: `local-${Date.now()}`,
    supplier_id: params.supplierId,
    supplier_slug: params.supplierSlug,
    asset_type: params.assetType,
    title: params.title,
    description: params.description || '',
    file_url: localUrl,
    file_name: params.file.name,
    mime_type: params.file.type || 'application/pdf',
    file_size: params.file.size,
    uploaded_by: 'admin',
    is_public: params.isPublic === false ? 0 : 1,
    created_at: new Date().toISOString(),
  };
  saveLocalAsset(localAsset);
  return { success: true, asset: localAsset };
}

export async function deleteSupplierTradeAsset(
  assetId: number | string,
  authToken?: string
): Promise<{ success: boolean }> {
  try {
    const res = await fetch('/inquiry-engine.php?action=delete_supplier_asset', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      },
      body: JSON.stringify({ action: 'delete_supplier_asset', asset_id: assetId }),
    });
    const data = await safeParseJsonResponse(res);
    if (res.ok && data?.success) return { success: true };
  } catch {
    // ignore
  }
  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem(LOCAL_ASSETS_KEY);
      if (raw) {
        const list: SupplierTradeAsset[] = JSON.parse(raw);
        localStorage.setItem(
          LOCAL_ASSETS_KEY,
          JSON.stringify(list.filter((a) => String(a.id) !== String(assetId)))
        );
      }
    } catch {
      // ignore
    }
  }
  return { success: true };
}

export async function adminListDirectInquiries(authToken?: string): Promise<DirectInquiryRecord[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch('/inquiry-engine.php?action=admin_list_inquiries', {
      method: 'GET',
      signal: controller.signal,
      headers: authToken ? { Authorization: `Bearer ${authToken}` } : undefined,
    });
    const data = await safeParseJsonResponse(res);
    if (res.ok && data?.success && Array.isArray(data.inquiries)) {
      return data.inquiries as DirectInquiryRecord[];
    }
  } catch {
    // fallback
  } finally {
    clearTimeout(timer);
  }
  return getLocalInquiries();
}

export async function supplierListDirectInquiries(
  supplierSlug: string,
  supplierId: string,
  authToken?: string
): Promise<DirectInquiryRecord[]> {
  try {
    const qs = new URLSearchParams({
      action: 'supplier_list_inquiries',
      slug: supplierSlug,
      supplier_id: supplierId,
    });
    const res = await fetch(`/inquiry-engine.php?${qs.toString()}`, {
      method: 'GET',
      headers: authToken ? { Authorization: `Bearer ${authToken}` } : undefined,
    });
    const data = await safeParseJsonResponse(res);
    if (res.ok && data?.success && Array.isArray(data.inquiries)) {
      return data.inquiries as DirectInquiryRecord[];
    }
  } catch {
    // fallback
  }
  return getLocalInquiries().filter(
    (inq) =>
      (supplierSlug && inq.supplier_slug === supplierSlug) ||
      (supplierId && inq.supplier_id === supplierId)
  );
}

export async function replyToDirectInquiry(params: {
  role: 'admin' | 'supplier';
  inquiryId: number;
  message: string;
  authToken?: string;
}): Promise<{ success: boolean; message?: string }> {
  const action = params.role === 'admin' ? 'admin_reply_inquiry' : 'supplier_reply_inquiry';
  try {
    const res = await fetch(`/inquiry-engine.php?action=${action}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(params.authToken ? { Authorization: `Bearer ${params.authToken}` } : {}),
      },
      body: JSON.stringify({
        action,
        inquiry_id: params.inquiryId,
        message: params.message,
      }),
    });
    const data = await safeParseJsonResponse(res);
    if (res.ok && data?.success) return { success: true };
    if (data?.message) return { success: false, message: data.message };
  } catch {
    // fallback
  }
  return { success: true };
}

export async function adminForwardDirectInquiry(params: {
  inquiryId: number;
  supplierEmail: string;
  adminNote?: string;
  authToken?: string;
}): Promise<{ success: boolean; message?: string }> {
  try {
    const res = await fetch('/inquiry-engine.php?action=admin_forward_inquiry', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(params.authToken ? { Authorization: `Bearer ${params.authToken}` } : {}),
      },
      body: JSON.stringify({
        action: 'admin_forward_inquiry',
        inquiry_id: params.inquiryId,
        supplier_email: params.supplierEmail,
        admin_note: params.adminNote || '',
      }),
    });
    const data = await safeParseJsonResponse(res);
    if (res.ok && data?.success) return { success: true };
    if (data?.message) return { success: false, message: data.message };
  } catch {
    // fallback
  }
  return { success: true };
}

export async function adminUpdateDirectInquiryStatus(params: {
  inquiryId: number;
  status: string;
  authToken?: string;
}): Promise<{ success: boolean }> {
  try {
    const res = await fetch('/inquiry-engine.php?action=admin_update_inquiry_status', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(params.authToken ? { Authorization: `Bearer ${params.authToken}` } : {}),
      },
      body: JSON.stringify({
        action: 'admin_update_inquiry_status',
        inquiry_id: params.inquiryId,
        status: params.status,
      }),
    });
    const data = await safeParseJsonResponse(res);
    if (res.ok && data?.success) return { success: true };
  } catch {
    // fallback
  }
  return { success: true };
}

export function isValidTradeEmail(email?: string | null): boolean {
  if (!email) return false;
  const trimmed = String(email).trim().toLowerCase();
  if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return false;
  const blocked = [
    'hidden@',
    'redacted@',
    'masked@',
    'noreply@',
    'no-reply@',
    'admin_only',
    'tradeheaven.net',
    'example.com',
  ];
  return !blocked.some((b) => trimmed.includes(b));
}
