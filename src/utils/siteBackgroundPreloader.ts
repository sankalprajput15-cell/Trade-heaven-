import { optimizeImageUrl } from '../services/productImageManagerService';

type LoaderFn = () => Promise<unknown>;

const ROUTE_LOADERS: Record<string, LoaderFn> = {
  PRODUCT_DIRECTORY: () => import('../components/marketplace/ProductCatalog'),
  SUPPLIERS_DIRECTORY: () => import('../components/services/SuppliersDirectoryView'),
  BUY_LEADS: () => import('../components/services/BuyLeadsView'),
  RFQ_HUB: () => import('../components/services/BuyLeadsView'),
  BUYERS_DIRECTORY: () => import('../components/services/BuyersDirectoryView'),
  SEO_BLOG: () => import('../components/blog/TradeHeavenBlogPortal'),
  PREMIUM_SERVICES: () => import('../components/services/PremiumServicesView'),
  PREMIUM_MEMBERSHIP: () => import('../components/services/PremiumServicesView'),
  DASHBOARD: () => import('../components/marketplace/BuyerSupplierDashboard'),
  BUYER_DASHBOARD: () => import('../components/marketplace/BuyerSupplierDashboard'),
  SUPPLIER_DASHBOARD: () => import('../components/vendor/VerifiedSupplierDedicatedDashboard'),
  SUPPLIER_MESSAGES: () => import('../components/vendor/SupplierMessagesInbox'),
  COUNTRY_HUB: () => import('../components/marketplace/CountryTradeHubView'),
  ABOUT_US: () => import('../components/marketplace/AboutUs'),
  ABOUT_TRADE_HEAVEN: () => import('../components/services/AboutTradeHeavenView'),
  TRUST_SAFETY: () => import('../components/marketplace/TrustAndSafety'),
  INSIGHTS: () => import('../components/marketplace/InsightsBlog'),
  ONBOARD_WITH_US: () => import('../components/marketplace/OnboardWithUsPage'),
  TRADE_ASSURANCE_CERTIFICATE: () => import('../components/services/TradeAssuranceCertificateView'),
  B2B_TRUST_CERTIFICATE: () => import('../components/services/B2BTrustCertificatePage'),
  TRADE_HEAVEN_MEDIATOR: () => import('../components/marketplace/TradeHeavenMediatorView'),
  INCOTERMS_CALCULATOR: () => import('../components/tools/IncotermsCalculator'),
  RFQ_COMPARISON: () => import('../components/marketplace/RfqComparisonView'),
  NEGOTIATION_ROOM: () => import('../components/marketplace/TradeNegotiationChat'),
  POST_SELL_OFFER: () => import('../components/services/PostSellOfferView'),
  VENDOR_PROFILE: () => import('../components/vendor/VendorProfilePage'),
  BUYER_PROFILE: () => import('../components/buyer/BuyerProfilePage'),
  TOP_UP_WALLET: () => import('../components/marketplace/DedicatedTopUpWalletPage'),
  SUPPLIER_WITHDRAWAL: () => import('../components/marketplace/SupplierBankWithdrawalLandingPage'),
  DIRECT_TRANSFER_GUIDE: () => import('../components/marketplace/DirectSiteTransferGuidePage'),
  LANDING_PAGE: () => import('../components/marketplace/LandingPageView'),
  REFUND_POLICY: () => import('../components/services/RefundPolicyView'),
  PRODUCT_LISTING_POLICY: () => import('../components/services/ProductListingPolicyView'),
  PRIVACY_POLICY: () => import('../components/services/PrivacyPolicyView'),
  TERMS_OF_USE: () => import('../components/services/TermsOfUseView'),
  CUSTOM_PAGE: () => import('../components/cms/CustomPageRenderer'),
  CLIENT_ADMIN: () => import('../components/services/ClientAdminView'),
  ADMIN_DASHBOARD: () => import('../components/admin/AdminDashboard'),
  ADMIN_BUYER_CHAT: () => import('../components/admin/AdminBuyerChatDeskModule'),
  MAIL_DELIVERY_HISTORY: () => import('../components/admin/MailDeliveryHistoryPage'),
  PLAN_PRICING_ADMIN: () => import('../components/admin/PlanPricingAdminModule'),
  BULK_CRM: () => import('../components/admin/BulkEntityCrmModule'),
};

const WAVE_1_CORE: LoaderFn[] = [
  ROUTE_LOADERS.PRODUCT_DIRECTORY,
  ROUTE_LOADERS.SUPPLIERS_DIRECTORY,
  ROUTE_LOADERS.BUY_LEADS,
  ROUTE_LOADERS.BUYERS_DIRECTORY,
  () => import('../components/marketplace/ProductDetailModal'),
  () => import('../components/marketplace/RfqDetailModal'),
  () => import('../components/marketplace/SupplierStorefrontModal'),
  () => import('../components/modals/AuthModal'),
];

const WAVE_2_SECONDARY: LoaderFn[] = [
  ROUTE_LOADERS.SEO_BLOG,
  ROUTE_LOADERS.PREMIUM_SERVICES,
  ROUTE_LOADERS.DASHBOARD,
  ROUTE_LOADERS.SUPPLIER_DASHBOARD,
  ROUTE_LOADERS.SUPPLIER_MESSAGES,
  ROUTE_LOADERS.COUNTRY_HUB,
  ROUTE_LOADERS.ABOUT_US,
  ROUTE_LOADERS.TRUST_SAFETY,
  ROUTE_LOADERS.INSIGHTS,
  ROUTE_LOADERS.ONBOARD_WITH_US,
  ROUTE_LOADERS.TRADE_ASSURANCE_CERTIFICATE,
  () => import('../components/marketplace/RfqCreationModal'),
  () => import('../components/modals/UnifiedContactInquiryModal'),
  () => import('../components/marketplace/ContactBuyerModal'),
  () => import('../components/chat/BuyLeadDirectChatModal'),
  () => import('../components/modals/PaymentCheckoutModal'),
  () => import('../components/modals/MembershipUpgradeModal'),
  () => import('../components/modals/CustomShareModal'),
];

const WAVE_3_EXTENDED: LoaderFn[] = [
  ROUTE_LOADERS.INCOTERMS_CALCULATOR,
  ROUTE_LOADERS.RFQ_COMPARISON,
  ROUTE_LOADERS.NEGOTIATION_ROOM,
  ROUTE_LOADERS.POST_SELL_OFFER,
  ROUTE_LOADERS.VENDOR_PROFILE,
  ROUTE_LOADERS.BUYER_PROFILE,
  ROUTE_LOADERS.TOP_UP_WALLET,
  ROUTE_LOADERS.SUPPLIER_WITHDRAWAL,
  ROUTE_LOADERS.DIRECT_TRANSFER_GUIDE,
  ROUTE_LOADERS.ABOUT_TRADE_HEAVEN,
  ROUTE_LOADERS.LANDING_PAGE,
  ROUTE_LOADERS.B2B_TRUST_CERTIFICATE,
  ROUTE_LOADERS.TRADE_HEAVEN_MEDIATOR,
  ROUTE_LOADERS.REFUND_POLICY,
  ROUTE_LOADERS.PRODUCT_LISTING_POLICY,
  ROUTE_LOADERS.PRIVACY_POLICY,
  ROUTE_LOADERS.TERMS_OF_USE,
  ROUTE_LOADERS.CUSTOM_PAGE,
];

const WAVE_4_ADMIN: LoaderFn[] = [
  ROUTE_LOADERS.ADMIN_DASHBOARD,
  ROUTE_LOADERS.CLIENT_ADMIN,
  ROUTE_LOADERS.ADMIN_BUYER_CHAT,
  ROUTE_LOADERS.PLAN_PRICING_ADMIN,
  ROUTE_LOADERS.BULK_CRM,
  ROUTE_LOADERS.MAIL_DELIVERY_HISTORY,
];

const startedLoaders = new WeakSet<LoaderFn>();
const queuedImages: string[] = [];
const preloadedImageUrls = new Set<string>();
let activeImageWorkers = 0;
let sitePreloadStarted = false;
let adminPreloadStarted = false;

function isConstrainedConnection(): boolean {
  if (typeof navigator === 'undefined') return false;
  const conn = (navigator as any).connection;
  if (!conn) return false;
  if (conn.saveData === true) return true;
  const type = String(conn.effectiveType || '').toLowerCase();
  return type === 'slow-2g' || type === '2g' || type === '3g';
}

function scheduleIdle(cb: () => void, timeoutMs = 2500): void {
  if (typeof window === 'undefined') return;
  if (typeof (window as any).requestIdleCallback === 'function') {
    (window as any).requestIdleCallback(cb, { timeout: timeoutMs });
  } else {
    window.setTimeout(cb, 320);
  }
}

function waitWhenVisible(cb: () => void): void {
  if (typeof document === 'undefined' || document.visibilityState === 'visible') {
    cb();
    return;
  }
  const onVis = () => {
    if (document.visibilityState === 'visible') {
      document.removeEventListener('visibilitychange', onVis);
      cb();
    }
  };
  document.addEventListener('visibilitychange', onVis);
}

function runLoaderOnce(loader?: LoaderFn): Promise<void> {
  if (!loader || startedLoaders.has(loader)) return Promise.resolve();
  startedLoaders.add(loader);
  return loader()
    .then(() => undefined)
    .catch(() => {
      // Allow retry if a transient network glitch interrupted background preload
      startedLoaders.delete(loader);
    });
}

function runLoaderWave(loaders: LoaderFn[], delayBetweenMs: number, onComplete?: () => void): void {
  let idx = 0;
  const step = () => {
    if (idx >= loaders.length) {
      onComplete?.();
      return;
    }
    waitWhenVisible(() => {
      if (isConstrainedConnection()) {
        onComplete?.();
        return;
      }
      const batch = loaders.slice(idx, idx + 2);
      idx += batch.length;
      void Promise.allSettled(batch.map(fn => runLoaderOnce(fn))).finally(() => {
        window.setTimeout(() => scheduleIdle(step, 3000), delayBetweenMs);
      });
    });
  };
  scheduleIdle(step, 2000);
}

function pumpImageQueue(): void {
  if (typeof window === 'undefined' || isConstrainedConnection()) return;
  if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
  const MAX_CONCURRENCY = 2;

  while (activeImageWorkers < MAX_CONCURRENCY && queuedImages.length > 0) {
    const nextUrl = queuedImages.shift();
    if (!nextUrl || preloadedImageUrls.has(nextUrl)) continue;
    preloadedImageUrls.add(nextUrl);
    activeImageWorkers++;

    const img = new Image();
    img.decoding = 'async';
    try {
      (img as any).fetchPriority = 'low';
    } catch {}
    const done = () => {
      activeImageWorkers = Math.max(0, activeImageWorkers - 1);
      window.setTimeout(() => scheduleIdle(pumpImageQueue, 2500), 120);
    };
    img.onload = done;
    img.onerror = done;
    img.src = nextUrl;
  }
}

export function enqueueBackgroundImagePreload(rawUrls: Array<string | undefined | null>, maxItems = 12): void {
  if (typeof window === 'undefined' || isConstrainedConnection()) return;
  let added = 0;
  for (const raw of rawUrls) {
    if (added >= maxItems) break;
    if (!raw || typeof raw !== 'string') continue;
    const trimmed = raw.trim();
    if (!trimmed || trimmed.startsWith('data:') || trimmed.startsWith('blob:')) continue;
    if (/\.svg(\?|$)/i.test(trimmed)) continue;
    const optUrl = optimizeImageUrl(trimmed, { width: 240, isThumbnail: true });
    if (!optUrl || preloadedImageUrls.has(optUrl) || queuedImages.includes(optUrl)) continue;
    queuedImages.push(optUrl);
    added++;
  }
  if (added > 0) {
    scheduleIdle(pumpImageQueue, 2500);
  }
}

export function preloadRouteByView(view?: string | null): void {
  if (!view) return;
  const key = String(view).toUpperCase();
  const loader = ROUTE_LOADERS[key];
  if (loader) {
    void runLoaderOnce(loader);
  }
}

function isPreviewOrLocalHost(): boolean {
  if (typeof window === 'undefined') return false;
  const host = String(window.location.hostname || '').toLowerCase();
  return (
    import.meta.env.DEV ||
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host.includes('ais-dev-') ||
    host.includes('ais-pre-') ||
    host.endsWith('.run.app')
  );
}

export function startAdminBackgroundPreload(): void {
  if (typeof window === 'undefined' || adminPreloadStarted || isConstrainedConnection() || isPreviewOrLocalHost()) return;
  adminPreloadStarted = true;
  runLoaderWave(WAVE_4_ADMIN, 450);
}

export function startWholeSiteBackgroundPreload(options?: {
  isAdmin?: boolean;
  getSeedImageUrls?: () => Array<string | undefined | null>;
}): void {
  if (typeof window === 'undefined' || sitePreloadStarted) return;
  // Never flood Vite, localhost, or AI Studio preview gateways with dozens of dynamic chunk/image requests
  if (isPreviewOrLocalHost()) return;
  sitePreloadStarted = true;

  const begin = () => {
    if (isConstrainedConnection()) return;
    // Let initial LCP paint, hero & image overrides settle before warming background chunks
    window.setTimeout(() => {
      scheduleIdle(() => {
        // Warm only the 4 highest-traffic public routes. Preloading every
        // secondary/extended/admin chunk (~40 loaders) saturated shared
        // hosting and mobile data; those routes still lazy-load on click
        // and preload on hover via preloadRouteByView.
        runLoaderWave(WAVE_1_CORE.slice(0, 4), 600, () => {
          if (options?.getSeedImageUrls) {
            enqueueBackgroundImagePreload(options.getSeedImageUrls(), 4);
          }
          if (options?.isAdmin) {
            startAdminBackgroundPreload();
          }
        });
      }, 3000);
    }, 4500);
  };

  if (document.readyState === 'complete') {
    begin();
  } else {
    window.addEventListener('load', begin, { once: true });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && queuedImages.length > 0) {
      scheduleIdle(pumpImageQueue, 2000);
    }
  });
}
