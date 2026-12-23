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
    localStorage.removeItem('th_session_jwt_token');
    localStorage.removeItem('th_admin_origin_user');
    sessionStorage.removeItem('th_admin_origin_user');
    sessionStorage.removeItem('th_session_user');
  } catch {
    // Ignore storage restrictions in sandboxed third-party iframes
  }
}

// Automatically recover from stale chunk mismatches after new production deployments in Chrome
if (typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', (event) => {
    event.preventDefault();
    try {
      const lastReload = Number(sessionStorage.getItem('th_vite_chunk_reload_stamp') || 0);
      if (Date.now() - lastReload > 25000) {
        sessionStorage.setItem('th_vite_chunk_reload_stamp', String(Date.now()));
        window.location.reload();
      }
    } catch {
      // Ignore storage restrictions in sandboxed iframes
    }
  });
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
      '<div style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;background:#f8fafc;color:#0f172a;font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,sans-serif;text-align:center;">' +
      '<div style="max-width:360px;background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:24px;box-shadow:0 4px 16px rgba(15,23,42,0.06);">' +
      '<p style="margin:0 0 8px;font-size:15px;font-weight:700;">Unable to finish loading</p>' +
      '<p style="margin:0 0 16px;font-size:13px;color:#64748b;line-height:1.45;">A startup error occurred. Please reload to open the latest version.</p>' +
      '<button type="button" onclick="window.location.reload()" style="padding:10px 18px;border:0;border-radius:10px;background:#2563eb;color:#fff;font-size:13px;font-weight:600;cursor:pointer;">Reload Page</button>' +
      '</div></div>';
  }
}
