export interface AdminImageInspectorRequest {
  id: string;
  title: string;
  category?: string;
  currentUrl: string;
  type?: 'PRODUCT' | 'CATEGORY' | 'RFQ' | 'HERO_SLIDE' | 'SITE_ASSET';
  fieldPath?: string;
  siteLocationLabel?: string;
  liveHref?: string;
  onOpenTarget?: () => void;
}

export const OPEN_ADMIN_IMAGE_INSPECTOR_EVENT = 'tradeheaven_open_admin_image_inspector';
export const FOCUS_IMAGE_STUDIO_ITEM_EVENT = 'tradeheaven_focus_image_studio_item';
export const IMAGE_STUDIO_FOCUS_STORAGE_KEY = 'th_image_studio_focus_target';

export interface ImageStudioFocusTarget extends AdminImageInspectorRequest {
  ts: number;
}

const STRICT_ADMIN_SESSION_KEY = 'th_verified_otp_session_v5_strict_admin';
const ROOT_ADMIN_EMAILS = new Set(['yr943334@gmail.com', 'sankalprajput15@gmail.com']);

export function isIncognitoCheckMode(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get('incognito_check') === '1' || params.get('incognito_check') === 'true';
  } catch {
    return false;
  }
}

export function isStrictAdminSessionActive(): boolean {
  if (typeof window === 'undefined') return false;
  if (isIncognitoCheckMode()) return false;
  try {
    const rawUser = window.localStorage.getItem(STRICT_ADMIN_SESSION_KEY);
    if (!rawUser) return false;
    const parsed = JSON.parse(rawUser);
    if (!parsed || typeof parsed !== 'object') return false;
    const email = String(parsed.email || '').trim().toLowerCase();
    return Boolean(
      ROOT_ADMIN_EMAILS.has(email) &&
        parsed.role === 'ADMIN' &&
        parsed.isVerifiedAdmin === true &&
        parsed.otpVerified === true &&
        typeof parsed.token === 'string' &&
        parsed.token.trim().length >= 8
    );
  } catch {
    return false;
  }
}

export function saveImageStudioFocusTarget(req: AdminImageInspectorRequest): ImageStudioFocusTarget | null {
  if (typeof window === 'undefined' || !req?.id) return null;
  const payload: ImageStudioFocusTarget = {
    id: String(req.id).trim(),
    title: String(req.title || '').trim(),
    category: req.category ? String(req.category).trim() : undefined,
    currentUrl: String(req.currentUrl || '').trim(),
    type: req.type,
    fieldPath: req.fieldPath,
    siteLocationLabel: req.siteLocationLabel,
    liveHref: req.liveHref,
    ts: Date.now()
  };
  try {
    window.sessionStorage.setItem(IMAGE_STUDIO_FOCUS_STORAGE_KEY, JSON.stringify(payload));
  } catch {}
  return payload;
}

export function readImageStudioFocusTarget(maxAgeMs = 120_000): ImageStudioFocusTarget | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(IMAGE_STUDIO_FOCUS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ImageStudioFocusTarget>;
    if (!parsed || !parsed.id || typeof parsed.ts !== 'number') return null;
    if (Date.now() - parsed.ts > maxAgeMs) {
      window.sessionStorage.removeItem(IMAGE_STUDIO_FOCUS_STORAGE_KEY);
      return null;
    }
    return parsed as ImageStudioFocusTarget;
  } catch {
    return null;
  }
}

export function clearImageStudioFocusTarget(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(IMAGE_STUDIO_FOCUS_STORAGE_KEY);
  } catch {}
}

export function openAdminImageInspector(req: AdminImageInspectorRequest): void {
  if (typeof window === 'undefined') return;
  if (!isStrictAdminSessionActive()) return;
  saveImageStudioFocusTarget(req);
  window.dispatchEvent(
    new CustomEvent<AdminImageInspectorRequest>(OPEN_ADMIN_IMAGE_INSPECTOR_EVENT, {
      detail: req
    })
  );
}
