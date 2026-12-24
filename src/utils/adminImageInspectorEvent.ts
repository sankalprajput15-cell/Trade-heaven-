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

const STRICT_ADMIN_SESSION_KEY = 'th_verified_otp_session_v5_strict_admin';
const ROOT_ADMIN_EMAILS = new Set(['yr943334@gmail.com', 'sankalprajput15@gmail.com']);

export function isStrictAdminSessionActive(): boolean {
  if (typeof window === 'undefined') return false;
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

export function openAdminImageInspector(req: AdminImageInspectorRequest): void {
  if (typeof window === 'undefined') return;
  if (!isStrictAdminSessionActive()) return;
  window.dispatchEvent(
    new CustomEvent<AdminImageInspectorRequest>(OPEN_ADMIN_IMAGE_INSPECTOR_EVENT, {
      detail: req
    })
  );
}
