import {createRoot} from 'react-dom/client';
import { HelmetProvider } from 'react-helmet-async';
import App from './App.tsx';
import './index.css';
import './services/autoCacheOptimizer';

// Global Defense-in-Depth against unexpected HTML/empty responses (e.g. Apache 404/500/502/SPA redirects)
// Prevents "Unexpected token '<', '<!doctype '... is not valid JSON" from ever throwing in Chrome
if (typeof window !== 'undefined' && typeof Response !== 'undefined' && Response.prototype && Response.prototype.json) {
  Response.prototype.json = async function patchedJson<T = any>(): Promise<T> {
    try {
      const text = await this.text();
      if (!text || !text.trim()) {
        return {} as T;
      }
      const trimmed = text.trim();
      if (trimmed.startsWith('<') || trimmed.toLowerCase().startsWith('<!doctype')) {
        return {
          status: 'fallback',
          success: false,
          data: [],
          message: 'Received HTML response instead of JSON'
        } as unknown as T;
      }
      return JSON.parse(trimmed) as T;
    } catch {
      return {} as T;
    }
  };
}

// Safely clear mock data and any cached/default auth sessions from local/session storage on boot
if (typeof window !== 'undefined') {
  try {
    localStorage.removeItem('th_suppliers_store');
    localStorage.removeItem('th_buyers_store');
    localStorage.removeItem('th_rfqs_store');
    localStorage.removeItem('th_quotes_store');
    localStorage.removeItem('th_registered_users_store');
    localStorage.removeItem('th_companies');
    // Preserve user's customized product images and cached product edits across reloads
    localStorage.removeItem('th_session_user');
    localStorage.removeItem('tradeheaven_user');
    localStorage.removeItem('tradeheaven_auth_user');
    const verifiedSessionRaw = localStorage.getItem('th_verified_otp_session_v5_strict_admin');
    let hasValidSessionToken = false;
    if (verifiedSessionRaw) {
      try {
        const parsedSession = JSON.parse(verifiedSessionRaw);
        if (parsedSession && parsedSession.otpVerified === true && typeof parsedSession.token === 'string' && parsedSession.token.length >= 8) {
          hasValidSessionToken = true;
          localStorage.setItem('th_session_jwt_token', parsedSession.token);
        }
      } catch {}
    }
    if (!hasValidSessionToken) {
      localStorage.removeItem('th_session_jwt_token');
    }
    localStorage.removeItem('th_admin_origin_user');
    sessionStorage.removeItem('th_admin_origin_user');
    sessionStorage.removeItem('th_session_user');
  } catch {
    // Ignore storage restrictions in sandboxed third-party iframes
  }
}

// Handle stale chunk mismatches with a 1-time sessionStorage-guarded reload (zero infinite reload loops)
if (typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', (event) => {
    event.preventDefault();
    try {
      if (!sessionStorage.getItem('th_preload_reload_once')) {
        sessionStorage.setItem('th_preload_reload_once', String(Date.now()));
        window.location.reload();
        return;
      }
    } catch {
      // Ignore storage access restriction
    }
    console.warn('[Vite Preload] Chunk preload mismatch intercepted safely.');
  });

  // Google Maps Platform demo key quota defense (dispatches non-intrusive banner event)
  const triggerGmpQuotaBanner = () => {
    try {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    } catch {}
  };
  (window as any).gm_authFailure = triggerGmpQuotaBanner;
  const origConsoleError = console.error.bind(console);
  console.error = (...args: any[]) => {
    try {
      const joined = args.map((a) => String(a?.message || a || '')).join(' ');
      if (/OverQuotaMapError|QuotaExceededError|OVER_QUERY_LIMIT|RESOURCE_EXHAUSTED/i.test(joined)) {
        triggerGmpQuotaBanner();
      }
    } catch {}
    origConsoleError(...args);
  };
}

const rootEl = document.getElementById('root');
if (rootEl) {
  try {
    const root = createRoot(rootEl);
    root.render(
      <HelmetProvider>
        <App />
      </HelmetProvider>,
    );
  } catch (err) {
    console.error('[Boot Error] Failed to mount Trade Heaven:', err);
    rootEl.innerHTML =
      '<style>' +
      '@keyframes thBootGlow{0%,100%{transform:scale(.98);box-shadow:0 0 22px 4px rgba(37,99,235,.28),0 0 48px 12px rgba(56,189,248,.18)}50%{transform:scale(1.04);box-shadow:0 0 36px 10px rgba(37,99,235,.52),0 0 72px 24px rgba(56,189,248,.32)}}' +
      '@keyframes thBootHalo{0%,100%{opacity:.55;transform:scale(.95)}50%{opacity:.95;transform:scale(1.18)}}' +
      '</style>' +
      '<div style="position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;background:#f8fafc;">' +
      '<div style="position:relative;display:flex;align-items:center;justify-content:center;">' +
      '<div style="position:absolute;inset:-16px;border-radius:24px;background:rgba(59,130,246,.25);filter:blur(20px);animation:thBootHalo 2s ease-in-out infinite;"></div>' +
      '<div style="position:relative;width:80px;height:80px;background:#fff;border:2px solid #0f172a;border-radius:16px;display:flex;align-items:center;justify-content:center;padding:8px;box-sizing:border-box;animation:thBootGlow 2s ease-in-out infinite;">' +
      '<svg viewBox="0 0 512 512" width="64" height="64" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      '<rect width="512" height="512" fill="#FFFFFF"/>' +
      '<g fill="#000000"><path d="M 66 136 H 246 V 186 H 181 V 376 H 131 V 186 H 66 Z"/><path d="M 266 136 H 316 V 231 H 396 V 136 H 446 V 376 H 396 V 281 H 316 V 376 H 266 Z"/></g>' +
      '</svg></div></div></div>';
    try {
      const now = Date.now();
      const last = Number(sessionStorage.getItem('th_boot_redirect_ts') || 0);
      if (now - last > 8000 || window.location.pathname !== '/') {
        sessionStorage.setItem('th_boot_redirect_ts', String(now));
        window.setTimeout(() => window.location.replace('/'), 250);
      }
    } catch {
      window.setTimeout(() => window.location.replace('/'), 250);
    }
  }
}

// Register hardened public-only Service Worker in production builds (zero admin/API caching)
if (
  typeof window !== 'undefined' &&
  import.meta.env.PROD &&
  'serviceWorker' in navigator &&
  window.location.protocol === 'https:'
) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => undefined);
  });
}
