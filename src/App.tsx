import { NotificationProvider, useNotifications } from "./context/NotificationContext";
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SiteContentProvider, useSiteContent } from './context/SiteContentContext';
import { SiteCmsProvider, useSiteCms } from './context/SiteCmsContext';
import { CmsDynamicZone } from './components/cms/LiveEditablePrimitives';
import { AdminLiveEditBar } from './components/cms/AdminLiveEditBar';
import { LanguageProvider, useLanguage } from './context/LanguageContext';
import { 
  ActiveView, 
  Currency, 
  Product, 
  CompanyProfile, 
  RfqRequirement, 
  NegotiationThread, 
  PaymentCheckoutData,
  AuthUser
} from './types';
import { api, getDeletedProductIdsSet, getDeletedRfqIdsSet, markProductIdsDeleted, syncDeletedProductIdsFromServer } from './services/apiService';
import { apiClient } from './services/apiClient';
import { fetchWithTimeout } from './utils/resilientFetch';
import { isAdminSamplePreview, isSampleLike, isTieredDisplay } from './utils/publicVisibility';
import { productImageManagerService } from './services/productImageManagerService';
import { CATEGORIES_TREE } from './data/coreLightData';
import {
  getCatalogProducts,
  getCatalogRfqs,
  getCatalogCompanies,
  getCatalogBuyers,
  getCatalogDetailedVendorProfiles,
  loadFullCatalogData,
  upsertCatalogCompany,
  FULL_CATALOG_LOADED_EVENT
} from './data/catalogLoader';
import {
  getLiteCountriesList,
  findCountryByUrlSegmentLite as findCountryByUrlSegment,
  resolveWorldCountryMetaLite as resolveWorldCountryMeta,
  toCountryUrlSlugLite as toCountryUrlSlug
} from './utils/countryFlagLite';
import { installGlobalAutoLayoutContainment, runAutoLayoutContainmentPass } from './utils/autoLayoutContainment';
import { resolveUserStorefrontId, resolveCompanyForStorefront } from './utils/storefrontUtils';
import { toCanonicalTradeHeavenAssetUrl } from './utils/tradeHeavenUrl';
import { buildCompanySeoMetadata, getCompanyPath, generateCompanySlug } from './utils/companySeo';
import { fitSeoTitle } from './utils/socialLinks';
import {
  COMBINED_EN590_HUB_PATH,
  findCommodityHubByPath,
  formatUniqueLocation,
  isCombinedEn590HubPath,
} from './utils/seoHelpers';
const VerifyCompanyPage = React.lazy(() => import('./components/vendor/VerifyCompanyPage').then(m => ({ default: m.VerifyCompanyPage })));
import {
  startWholeSiteBackgroundPreload,
  startAdminBackgroundPreload,
  enqueueBackgroundImagePreload
} from './utils/siteBackgroundPreloader';

// Critical Shell & Homepage Components (Loaded together synchronously in one pass)
import { Header } from './components/marketplace/Header';
import { GlobalErrorBoundary } from './components/common/GlobalErrorBoundary';
import { ScrollToTop } from './components/common/ScrollToTop';
import { TradeWheelHomePage } from './components/marketplace/TradeWheelHomePage';
import { TradeHeavenSocialBar } from './components/common/TradeHeavenSocialBar';
import { TradeHeavenFooter } from './components/common/TradeHeavenFooter';
import { SEOManager } from './components/common/SEOManager';
import { BreadcrumbNavigation } from './components/common/BreadcrumbNavigation';
import { FestiveOfferPopupModal } from './components/modals/FestiveOfferPopupModal';
import { MapsQuotaBanner } from './components/common/MapsQuotaBanner';
import { TradeHeavenDataLoader } from './components/common/TradeHeavenDataLoader';
// Non-homepage high-traffic views are lazy-loaded via lazyWithRetry below to keep initial homepage load instant

// Helper for retryable lazy loaded views with automatic cache-busting reload and resilient fallback recovery
function lazyWithRetry<T extends React.ComponentType<any>>(
  componentImport: () => Promise<{ default?: T; [key: string]: any }>,
  namedExport?: string
) {
  return React.lazy(async () => {
    const ChunkRecoveryView: React.FC<any> = () => (
      <div className="bg-white border border-slate-200 rounded-3xl p-8 sm:p-12 text-center max-w-xl mx-auto my-8 shadow-sm">
        <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-4">
          <Loader2 className="w-6 h-6 animate-spin" />
        </div>
        <h3 className="text-lg font-bold text-slate-900 mb-2">Updating Marketplace Section</h3>
        <p className="text-xs sm:text-sm text-slate-500 mb-6 leading-relaxed">
          A fresh version of this section is ready. If it didn't reload automatically, click below to refresh.
        </p>
        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-sm transition-all cursor-pointer"
          >
            Refresh Page
          </button>
          <button
            type="button"
            onClick={() => { window.location.href = '/'; }}
            className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-all cursor-pointer"
          >
            Go to Homepage
          </button>
        </div>
      </div>
    );

    const resolveExport = (module: any): { default: T } => {
      if (module && 'default' in module && module.default) {
        return { default: module.default as T };
      }
      if (namedExport && module && module[namedExport]) {
        return { default: module[namedExport] as T };
      }
      const firstKey = module ? Object.keys(module)[0] : undefined;
      if (firstKey && module[firstKey]) {
        return { default: module[firstKey] as T };
      }
      return { default: ChunkRecoveryView as unknown as T };
    };

    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        if (attempt > 0) {
          await new Promise(res => setTimeout(res, 350 * attempt));
        }
        const module = await componentImport();
        return resolveExport(module);
      } catch (err) {
        if (attempt === 2) {
          console.warn('[lazyWithRetry] Module load failed after retries for:', namedExport || 'module', err);
        }
      }
    }

    // Render graceful recovery view without triggering an automated reload storm
    return { default: ChunkRecoveryView as unknown as T };
  });
}

// Views
const RfqComparisonView = lazyWithRetry(() => import('./components/marketplace/RfqComparisonView'), 'RfqComparisonView');
const TradeNegotiationChat = lazyWithRetry(() => import('./components/marketplace/TradeNegotiationChat'), 'TradeNegotiationChat');
const IncotermsCalculator = lazyWithRetry(() => import('./components/tools/IncotermsCalculator'), 'IncotermsCalculator');
const PostSellOfferView = lazyWithRetry(() => import('./components/services/PostSellOfferView'), 'PostSellOfferView');

const RefundPolicyView = lazyWithRetry(() => import('./components/services/RefundPolicyView'), 'RefundPolicyView');
const ProductListingPolicyView = lazyWithRetry(() => import('./components/services/ProductListingPolicyView'), 'ProductListingPolicyView');
const PrivacyPolicyView = lazyWithRetry(() => import('./components/services/PrivacyPolicyView'), 'PrivacyPolicyView');
const TermsOfUseView = lazyWithRetry(() => import('./components/services/TermsOfUseView'), 'TermsOfUseView');

const AdminDashboard = lazyWithRetry(() => import('./components/admin/AdminDashboard'), 'AdminDashboard');
const AdminBuyerChatDeskModule = lazyWithRetry(() => import('./components/admin/AdminBuyerChatDeskModule'), 'AdminBuyerChatDeskModule');
const MailDeliveryHistoryPage = lazyWithRetry(() => import('./components/admin/MailDeliveryHistoryPage'), 'MailDeliveryHistoryPage');
const ClientAdminView = lazyWithRetry(() => import('./components/services/ClientAdminView'), 'ClientAdminView');
const PlanPricingAdminModule = lazyWithRetry(() => import('./components/admin/PlanPricingAdminModule'), 'PlanPricingAdminModule');
const BulkEntityCrmModule = lazyWithRetry(() => import('./components/admin/BulkEntityCrmModule'), 'BulkEntityCrmModule');
const AdminQuickImageInspectorModal = lazyWithRetry(() => import('./components/admin/AdminQuickImageInspectorModal'), 'AdminQuickImageInspectorModal');
const AboutUs = lazyWithRetry(() => import('./components/marketplace/AboutUs'), 'AboutUs');
const TrustAndSafety = lazyWithRetry(() => import('./components/marketplace/TrustAndSafety'), 'TrustAndSafety');
const InsightsBlog = lazyWithRetry(() => import('./components/marketplace/InsightsBlog'), 'InsightsBlog');
const TradeHeavenMediatorView = lazyWithRetry(() => import('./components/marketplace/TradeHeavenMediatorView'), 'TradeHeavenMediatorView');

const OnboardWithUsPage = lazyWithRetry(() => import('./components/marketplace/OnboardWithUsPage'), 'OnboardWithUsPage');
const AboutTradeHeavenView = lazyWithRetry(() => import('./components/services/AboutTradeHeavenView'), 'AboutTradeHeavenView');
const LandingPageView = lazyWithRetry(() => import('./components/marketplace/LandingPageView'), 'LandingPageView');
const VendorProfilePage = lazyWithRetry(() => import('./components/vendor/VendorProfilePage'), 'VendorProfilePage');
const SupplierStorefrontPage = lazyWithRetry(() => import('./components/marketplace/SupplierStorefrontPage'), 'SupplierStorefrontPage');
const SupplierDirectDeskWidget = lazyWithRetry(() => import('./components/marketplace/SupplierDirectDeskWidget'), 'SupplierDirectDeskWidget');
const DedicatedStorefrontPage = lazyWithRetry(() => import('./components/vendor/DedicatedStorefrontPage'), 'DedicatedStorefrontPage');
const BuyerProfilePage = lazyWithRetry(() => import('./components/buyer/BuyerProfilePage'), 'BuyerProfilePage');
const CountryTradeHubView = lazyWithRetry(() => import('./components/marketplace/CountryTradeHubView'), 'CountryTradeHubView');
const DedicatedTopUpWalletPage = lazyWithRetry(() => import('./components/marketplace/DedicatedTopUpWalletPage'), 'DedicatedTopUpWalletPage');
const SupplierBankWithdrawalLandingPage = lazyWithRetry(() => import('./components/marketplace/SupplierBankWithdrawalLandingPage'), 'SupplierBankWithdrawalLandingPage');
const DirectSiteTransferGuidePage = lazyWithRetry(() => import('./components/marketplace/DirectSiteTransferGuidePage'), 'DirectSiteTransferGuidePage');
const ProductCatalog = lazyWithRetry(() => import('./components/marketplace/ProductCatalog'), 'ProductCatalog');
const SuppliersDirectoryView = lazyWithRetry(() => import('./components/services/SuppliersDirectoryView'), 'SuppliersDirectoryView');
const BuyLeadsView = lazyWithRetry(() => import('./components/services/BuyLeadsView'), 'BuyLeadsView');
const TradeHeavenBlogPortal = lazyWithRetry(() => import('./components/blog/TradeHeavenBlogPortal'), 'TradeHeavenBlogPortal');
const BuyersDirectoryView = lazyWithRetry(() => import('./components/services/BuyersDirectoryView'), 'BuyersDirectoryView');
const PremiumServicesView = lazyWithRetry(() => import('./components/services/PremiumServicesView'), 'PremiumServicesView');
const VideoTestimonialsSection = lazyWithRetry(() => import('./components/services/VideoTestimonialsSection'), 'VideoTestimonialsSection');
const BuyerSupplierDashboard = lazyWithRetry(() => import('./components/marketplace/BuyerSupplierDashboard'), 'BuyerSupplierDashboard');
const VerifiedSupplierDedicatedDashboard = lazyWithRetry(() => import('./components/vendor/VerifiedSupplierDedicatedDashboard'), 'VerifiedSupplierDedicatedDashboard');
const SupplierMessagesInbox = lazyWithRetry(() => import('./components/vendor/SupplierMessagesInbox'), 'SupplierMessagesInbox');
const TradeAssuranceCertificateView = lazyWithRetry(() => import('./components/services/TradeAssuranceCertificateView'), 'TradeAssuranceCertificateView');
const TradeAssuranceProgramPage = lazyWithRetry(() => import('./components/services/TradeAssuranceProgramPage'), 'TradeAssuranceProgramPage');
const B2BTrustCertificatePage = lazyWithRetry(() => import('./components/services/B2BTrustCertificatePage'), 'B2BTrustCertificatePage');
const CustomPageRenderer = lazyWithRetry(() => import('./components/cms/CustomPageRenderer'), 'CustomPageRenderer');
const VerificationStandardsPage = lazyWithRetry(() => import('./components/services/VerificationStandardsPage'), 'VerificationStandardsPage');
const UsWholesaleHubPage = lazyWithRetry(() => import('./components/services/UsWholesaleHubPage'), 'UsWholesaleHubPage');
const CorridorsHubPage = lazyWithRetry(() => import('./components/services/CorridorsHubPage'), 'CorridorsHubPage');

// Core Interactive Modals - Lazy loaded on-demand to keep initial load lightweight
const ProductDetailModal = lazyWithRetry(() => import('./components/marketplace/ProductDetailModal'), 'ProductDetailModal');
const RfqDetailModal = lazyWithRetry(() => import('./components/marketplace/RfqDetailModal'), 'RfqDetailModal');
const SupplierStorefrontModal = lazyWithRetry(() => import('./components/marketplace/SupplierStorefrontModal'), 'SupplierStorefrontModal');
const RfqCreationModal = lazyWithRetry(() => import('./components/marketplace/RfqCreationModal'), 'RfqCreationModal');
const UnifiedContactInquiryModal = lazyWithRetry(() => import('./components/modals/UnifiedContactInquiryModal'), 'UnifiedContactInquiryModal');
const AuthModal = lazyWithRetry(() => import('./components/modals/AuthModal'), 'AuthModal');
const PaymentCheckoutModal = lazyWithRetry(() => import('./components/modals/PaymentCheckoutModal'), 'PaymentCheckoutModal');
const BackendDataManagementModal = lazyWithRetry(() => import('./components/modals/BackendDataManagementModal'), 'BackendDataManagementModal');
const CustomShareModal = lazyWithRetry(() => import('./components/modals/CustomShareModal'), 'CustomShareModal');
const MembershipUpgradeModal = lazyWithRetry(() => import('./components/modals/MembershipUpgradeModal'), 'MembershipUpgradeModal');
const VipWithdrawalRequiredModal = lazyWithRetry(() => import('./components/modals/VipWithdrawalRequiredModal'), 'VipWithdrawalRequiredModal');
const ContactBuyerModal = lazyWithRetry(() => import('./components/marketplace/ContactBuyerModal'), 'ContactBuyerModal');
const BuyLeadDirectChatModal = lazyWithRetry(() => import('./components/chat/BuyLeadDirectChatModal'), 'BuyLeadDirectChatModal');
const NotFoundView = lazyWithRetry(() => import('./components/common/NotFoundView'), 'NotFoundView');
const TradeHeavenLiveChatWidget = lazyWithRetry(() => import('./components/common/TradeHeavenLiveChatWidget'), 'TradeHeavenLiveChatWidget');
const GlobalBackgroundAutoFixIndicator = lazyWithRetry(() => import('./components/common/GlobalBackgroundAutoFixIndicator'), 'GlobalBackgroundAutoFixIndicator');

import { sortRfqsRealFirst } from './utils/rfqSortLite';

function mergeRfqLists(baseList: RfqRequirement[], incomingList: RfqRequirement[]): RfqRequirement[] {
  const map = new Map<string, RfqRequirement>();
  (baseList || []).forEach(r => {
    if (r && r.id) map.set(r.id, r);
  });
  (incomingList || []).forEach(r => {
    if (r && r.id) {
      const existing = map.get(r.id);
      map.set(r.id, {
        ...existing,
        ...r,
        ...(typeof (existing as any)?.pageSequenceOrder === 'number' &&
        typeof (r as any)?.pageSequenceOrder !== 'number'
          ? { pageSequenceOrder: (existing as any).pageSequenceOrder }
          : {})
      });
    }
  });
  return Array.from(map.values());
}

function sanitizeSearchKeyword(raw?: string | null): string {
  let clean = String(raw || '').trim();
  if (!clean) return '';
  for (let i = 0; i < 4; i++) {
    clean = clean
      .replace(/^(?:search|keyword|query|filter|rfq|find|sector|category)\s*:\s*/i, '')
      .replace(/^["'“”‘’`]+|["'“”‘’`]+$/g, '')
      .trim();
  }
  return clean.replace(/\s+/g, ' ');
}
import { 
  CustomLinkTarget, 
  resolveSupplierId, 
  resolveProduct, 
  resolveRfq, 
  resolveBuyerId, 
  VIEW_ALIASES, 
  SupplierTab, 
  RfqModalTab, 
  BuyerModalTab 
} from './utils/customLinkService';

import { bigrockApi } from './services/bigrockApi';
import { AdminRouteGuard } from './components/admin/AdminRouteGuard';
import { GuardedRootView } from './components/admin/GuardedRootView';
import { Loader2, Mail, CheckCircle2, AlertCircle, Send, Tag, X, Home, Package, FileText, Landmark, LayoutDashboard } from 'lucide-react';
import { EditableText } from './components/EditableText';
import { EditableImage } from './components/EditableImage';
import { getDynamicHeroImageForView } from './utils/heroImageOptimization';
import { OptimizedHeroImage } from './components/common/OptimizedHeroImage';
import {
  OPEN_ADMIN_IMAGE_INSPECTOR_EVENT,
  FOCUS_IMAGE_STUDIO_ITEM_EVENT,
  AdminImageInspectorRequest,
  isStrictAdminSessionActive,
  saveImageStudioFocusTarget
} from './utils/adminImageInspectorEvent';

interface ParsedEmailLinkRoute {
  isEmailLink: boolean;
  msTrk: string | null;
  forcedView: ActiveView | null;
  action: string | null;
  payZac: boolean;
  email: string | null;
  company: string | null;
  decisionMaker: string | null;
  address: string | null;
  paymentMethod: string | null;
  planId: string | null;
  amountUsd: number | null;
}

/**
 * Centralized Email Link Parser:
 * Parses incoming 'ms_trk' and custom email query parameters ('view', 'email_view',
 * 'target_view', 'action', 'pay_zac', 'policy', 'case_id', 'ticket', 'email', 'company', etc.)
 * and resolves the exact target ActiveView to force after initialization.
 */
function parseIncomingEmailLinkParams(rawSearch: string, targetPathname?: string): ParsedEmailLinkRoute {
  const params = new URLSearchParams(rawSearch || '');
  const msTrk = (params.get('ms_trk') || params.get('trackingId') || params.get('trk') || '').trim() || null;
  const explicitViewParam = (
    params.get('view') ||
    params.get('email_view') ||
    params.get('target_view') ||
    ''
  ).trim();
  const pageParamRaw = (params.get('page') || '').trim();
  const pageParamLower = pageParamRaw.toLowerCase();
  const isPageParamCustomSlug =
    Boolean(pageParamRaw) &&
    !explicitViewParam &&
    !/^\d+$/.test(pageParamRaw) &&
    !VIEW_ALIASES[pageParamLower] &&
    !['PRICING', 'PLANS', 'MEMBERSHIP', 'REFUND', 'REFUND_POLICY', 'DASHBOARD', 'PORTAL', 'SUPPLIER_PORTAL', 'SUPPLIER_DASHBOARD', 'SEO_BLOG', 'BLOG', 'TRADE-BLOG'].includes(pageParamRaw.toUpperCase());
  const rawView = explicitViewParam || (isPageParamCustomSlug ? 'CUSTOM_PAGE' : pageParamRaw);
  const action = (params.get('action') || '').trim().toLowerCase() || null;
  const payZac = params.get('pay_zac') === '1' || params.get('pay_zac') === 'true';
  const policy = (params.get('policy') || '').trim().toLowerCase();
  const caseId = (params.get('case_id') || params.get('ticket') || params.get('ref') || '').trim();
  const email = (params.get('email') || params.get('clientEmail') || params.get('recipient') || '').trim() || null;
  const company = (params.get('company') || params.get('companyName') || '').trim() || null;
  const decisionMaker = (params.get('decisionMaker') || '').trim() || null;
  const address = (params.get('address') || '').trim() || null;
  const paymentMethod = (params.get('paymentMethod') || '').trim() || null;
  const planId = (params.get('planId') || '').trim() || null;
  const rawAmount = Number(params.get('amount') || params.get('amountUsd'));
  const amountUsd = !Number.isNaN(rawAmount) && rawAmount > 0 ? rawAmount : null;

  const isEmailLink = Boolean(
    msTrk ||
      payZac ||
      action === 'renew-membership' ||
      action === 'pay-balance' ||
      action === 'refund-policy' ||
      action === 'case-closed' ||
      policy ||
      caseId ||
      params.get('utm_source') === 'email' ||
      params.get('from_email') === '1' ||
      (rawView && (msTrk || email || company || caseId))
  );

  let forcedView: ActiveView | null = null;

  // Clean directory paths win over a stale/conflicting view= param
  // (e.g. /rfq?q=Tire&view=PRODUCT_DIRECTORY must stay Buy Leads).
  // Email links use /?view=... so they are unaffected; tracked links
  // (ms_trk) keep their explicit target.
  const cleanTargetPath = (targetPathname || (typeof window !== 'undefined' ? window.location.pathname : ''))
    .replace(/^\/+|\/+$/g, '')
    .toLowerCase();
  const cleanPathView: ActiveView | null =
    cleanTargetPath === 'rfq' || cleanTargetPath === 'rfqs' || cleanTargetPath === 'open-orders' || cleanTargetPath === 'buy-leads'
      ? 'BUY_LEADS'
      : cleanTargetPath === 'shop' || cleanTargetPath === 'products'
        ? 'PRODUCT_DIRECTORY'
        : cleanTargetPath === 'suppliers'
          ? 'SUPPLIERS_DIRECTORY'
          : cleanTargetPath === 'buyers'
            ? 'BUYERS_DIRECTORY'
            : null;
  if (cleanPathView && !msTrk) {
    forcedView = cleanPathView;
  }

  // 1. Explicit view query param resolution (clean path above wins)
  if (!forcedView && rawView) {
    const lower = rawView.toLowerCase();
    const upper = rawView.toUpperCase();
    if (VIEW_ALIASES[lower]) {
      forcedView = VIEW_ALIASES[lower];
    } else if (upper === 'PRICING' || upper === 'PLANS' || upper === 'MEMBERSHIP') {
      forcedView = 'PREMIUM_MEMBERSHIP';
    } else if (upper === 'REFUND' || upper === 'REFUND_POLICY') {
      forcedView = 'REFUND_POLICY';
    } else if (upper === 'DASHBOARD' || upper === 'PORTAL' || upper === 'SUPPLIER_PORTAL' || upper === 'SUPPLIER_DASHBOARD') {
      forcedView = 'DASHBOARD';
    } else if (lower === 'blog' || lower === 'trade-blog' || upper === 'SEO_BLOG') {
      forcedView = 'SEO_BLOG';
    } else {
      forcedView = upper as ActiveView;
    }
  }

  // 2. Custom email action / policy / checkout query param resolution
  if (!forcedView) {
    if (payZac || action === 'renew-membership' || action === 'pay-balance') {
      forcedView = 'PREMIUM_MEMBERSHIP';
    } else if (policy === 'refund' || action === 'refund-policy' || caseId.toUpperCase().includes('ESC-REF')) {
      forcedView = 'REFUND_POLICY';
    } else if (policy === 'terms') {
      forcedView = 'TERMS_OF_USE';
    } else if (policy === 'privacy') {
      forcedView = 'PRIVACY_POLICY';
    } else if (action === 'case-closed' || action === 'portal-dashboard') {
      forcedView = 'DASHBOARD';
    } else if (action === 'post-sell') {
      forcedView = 'POST_SELL_OFFER';
    } else if (params.get('article') || params.get('post')) {
      forcedView = 'INSIGHTS';
    } else if (params.get('buyer') || params.get('buyerId')) {
      forcedView = 'BUYER_PROFILE';
    } else if (params.get('cert') || params.get('certificate')) {
      forcedView = 'TRADE_ASSURANCE_CERTIFICATE';
    } else if (params.get('supplier') || params.get('supplierId') || params.get('vendor')) {
      forcedView = 'VENDOR_PROFILE';
    } else if (
      (params.get('q') ||
        params.get('search') ||
        params.get('query') ||
        params.get('keyword') ||
        params.get('category') ||
        params.get('cat')) &&
      !(
        typeof window !== 'undefined' &&
        /^\/(?:rfq|rfqs|buy-leads|open-orders|buyers|suppliers|shop|products|suppliers\/[^/]+\/[^/]+|rfq\/[^/]+(?:\/[^/]+)?|category\/[^/]+|product\/[^/]+)\/?$/i.test(
          window.location.pathname
        )
      )
    ) {
      forcedView = 'PRODUCT_DIRECTORY';
    }
  }

  // 3. Fallback inference directly from 'ms_trk' token when email clients strip or omit 'view'
  if (!forcedView && msTrk) {
    const trkLower = msTrk.toLowerCase();
    if (trkLower.includes('refund') || trkLower.includes('escalat')) {
      forcedView = 'REFUND_POLICY';
    } else if (
      trkLower.includes('balance') ||
      trkLower.includes('ads-failed') ||
      trkLower.includes('renewal') ||
      trkLower.includes('diwali')
    ) {
      forcedView = 'PREMIUM_MEMBERSHIP';
    } else if (
      trkLower.includes('case-closed') ||
      trkLower.includes('ad-launched') ||
      trkLower.includes('onboarding') ||
      trkLower.includes('ext')
    ) {
      forcedView = 'DASHBOARD';
    } else {
      forcedView = 'DASHBOARD';
    }
  }

  const restrictedAdminViews: ActiveView[] = [
    'CLIENT_ADMIN',
    'PLAN_PRICING_ADMIN',
    'CMS_MANAGEMENT',
    'BULK_ENTITY_CRM',
    'PRODUCT_IMAGE_ADMIN',
    'RENEWAL_INSIGHTS',
    'RENEWAL_EMAIL_EDITOR',
    'MAIL_DELIVERY_HISTORY'
  ];
  if (forcedView && restrictedAdminViews.includes(forcedView)) {
    forcedView = null;
  }

  return {
    isEmailLink,
    msTrk,
    forcedView,
    action,
    payZac,
    email,
    company,
    decisionMaker,
    address,
    paymentMethod,
    planId,
    amountUsd
  };
}

const VALID_US_WHOLESALE_SLUGS = new Set([
  'leather-goods-belts',
  'basmati-rice-spices',
  'industrial-machinery-parts',
  'home-textiles-apparel',
]);

function splitPathAndSearch(rawPathOrUrl?: string): { pathname: string; search: string } {
  if (rawPathOrUrl) {
    try {
      const parsed = new URL(rawPathOrUrl, 'https://tradeheaven.net');
      return { pathname: parsed.pathname || '/', search: parsed.search || '' };
    } catch {
      const qIdx = rawPathOrUrl.indexOf('?');
      if (qIdx >= 0) {
        return { pathname: rawPathOrUrl.slice(0, qIdx) || '/', search: rawPathOrUrl.slice(qIdx) };
      }
      return { pathname: rawPathOrUrl || '/', search: '' };
    }
  }
  if (typeof window !== 'undefined') {
    return {
      pathname: window.location.pathname || '/',
      search: window.location.search || '',
    };
  }
  return { pathname: '/', search: '' };
}

const MainApp: React.FC<{ initialPath?: string }> = ({ initialPath }) => {
  const {
    currentUser,
    setCurrentUser,
    isAuthenticated,
    isAdmin,
    isImpersonating,
    logout,
    stopImpersonation
  } = useAuth();

  const {
    siteContent,
    activeQuickEditSection,
    closeQuickEdit
  } = useSiteContent();

  const { addNotification } = useNotifications();
  const { pages: cmsPages } = useSiteCms();

  const initialLoc = splitPathAndSearch(initialPath);

  // Capture initial URL search string before any startup effects can mutate or strip query params
  const initialEmailSearchRef = useRef<string>(initialLoc.search);
  const initialParsedEmailRoute = parseIncomingEmailLinkParams(initialEmailSearchRef.current);
  const emailLinkForcedViewRef = useRef<ActiveView | null>(initialParsedEmailRoute.forcedView);
  const hasRecordedEmailClickRef = useRef<boolean>(false);
  const [isAppInitialized, setIsAppInitialized] = useState<boolean>(false);

  // Navigation & Currency State - Initialize from URL / Email Link / Country Slug if present
  const getInitialCountryHubId = (): string => {
    const params = new URLSearchParams(initialLoc.search);
    const paramCountry = params.get('country');
    if (paramCountry) {
      const matched = findCountryByUrlSegment(paramCountry);
      if (matched) return matched.id;
    }
    const pathSeg = initialLoc.pathname.replace(/^\/+|\/+$/g, '');
    if (pathSeg && !pathSeg.includes('/')) {
      const matchedPath = findCountryByUrlSegment(pathSeg);
      if (matchedPath) return matchedPath.id;
    }
    return 'uk';
  };

  const getInitialCustomPageSlug = (): string | null => {
    const match = initialLoc.pathname.match(/^\/p\/([^/]+)\/?$/i);
    if (match && match[1]) {
      try {
        return decodeURIComponent(match[1]).trim().toLowerCase();
      } catch {
        return match[1].trim().toLowerCase();
      }
    }
    const params = new URLSearchParams(initialLoc.search);
    const rawSlug = params.get('slug') || params.get('page') || '';
    if (rawSlug && !/^\d+$/.test(rawSlug.trim())) {
      return rawSlug.trim().toLowerCase();
    }
    return null;
  };

  const getInitialWholesaleSlug = (): string | null => {
    const match = initialLoc.pathname.match(/^\/us-wholesale\/([^/]+)\/?$/i);
    if (match && match[1]) {
      const slug = decodeURIComponent(match[1]).trim().toLowerCase();
      return VALID_US_WHOLESALE_SLUGS.has(slug) ? slug : null;
    }
    return null;
  };

  const getInitialView = (): ActiveView => {
    const ssrRoute = (typeof window !== 'undefined' ? (window as any).__TH_SSR_ROUTE__ : null) as {
      status?: number;
      routeType?: string;
    } | null;
    if (ssrRoute && ssrRoute.status === 404 && !/^\/company\/[^/]+/i.test(initialLoc.pathname)) {
      return 'NOT_FOUND';
    }
    if (ssrRoute && ssrRoute.status === 200 && ssrRoute.routeType) {
      const rt = ssrRoute.routeType;
      if (rt === 'commodity_hub' || rt === 'promoted_hub' || rt === 'category' || rt === 'suppliers_country' || rt === 'product') {
        return 'PRODUCT_DIRECTORY';
      }
      if (rt === 'company' || rt === 'company_products') return 'VENDOR_PROFILE';
      if (rt === 'verify_company') return 'VERIFY_COMPANY';
      if (rt === 'rfq') return 'BUY_LEADS';
    }
    const customPathMatch = initialLoc.pathname.match(/^\/p\/([^/]+)\/?$/i);
    if (customPathMatch && customPathMatch[1]) {
      return 'CUSTOM_PAGE';
    }
    const cleanInitialPath = initialLoc.pathname.replace(/^\/+|\/+$/g, '').toLowerCase();
    if (cleanInitialPath === 'rfq' || cleanInitialPath === 'rfqs' || cleanInitialPath === 'open-orders' || cleanInitialPath === 'buy-leads' || /^rfq\/[^/]+(?:\/[^/]+)?$/.test(cleanInitialPath)) {
      return 'BUY_LEADS';
    }
    if (cleanInitialPath === 'shop' || cleanInitialPath === 'products') return 'PRODUCT_DIRECTORY';
    if (cleanInitialPath === 'suppliers') return 'SUPPLIERS_DIRECTORY';
    if (cleanInitialPath === 'buyers') return 'BUYERS_DIRECTORY';
    const parsed = parseIncomingEmailLinkParams(initialLoc.search);
    if (parsed.forcedView) {
      return parsed.forcedView;
    }
    const params = new URLSearchParams(initialLoc.search);
    if (params.get('country') && findCountryByUrlSegment(params.get('country'))) {
      return 'COUNTRY_HUB';
    }
    const pathSeg = initialLoc.pathname.replace(/^\/+|\/+$/g, '');
    const lowerPathSeg = pathSeg.toLowerCase();
    if (!lowerPathSeg || lowerPathSeg === 'index.html') {
      return 'HOMEPAGE';
    }
    if (lowerPathSeg === 'shop' || lowerPathSeg === 'products') {
      return 'PRODUCT_DIRECTORY';
    }
    if (lowerPathSeg === 'suppliers') {
      return 'SUPPLIERS_DIRECTORY';
    }
    if (lowerPathSeg === 'buyers') {
      return 'BUYERS_DIRECTORY';
    }
    if (lowerPathSeg === 'rfq' || lowerPathSeg === 'rfqs' || lowerPathSeg === 'open-orders' || lowerPathSeg === 'buy-leads' || /^rfq\/[^/]+(?:\/[^/]+)?$/.test(lowerPathSeg)) {
      return 'BUY_LEADS';
    }
    if (
      /^product\/[^/]+$/.test(lowerPathSeg) ||
      /^category\/[^/]+$/.test(lowerPathSeg) ||
      /^suppliers\/[^/]+\/[^/]+$/.test(lowerPathSeg) ||
      /^commodities\/[^/]+$/.test(lowerPathSeg) ||
      /^hub\/[^/]+$/.test(lowerPathSeg) ||
      lowerPathSeg === 'en590-diesel-10ppm-jet-fuel-a1-icumsa-45-sugar'
    ) {
      return 'PRODUCT_DIRECTORY';
    }
    if (lowerPathSeg === 'about-us' || lowerPathSeg === 'about' || lowerPathSeg === 'contact') {
      return 'ABOUT_US';
    }
    if (lowerPathSeg === 'trade-assurance') {
      return 'TRADE_ASSURANCE_PROGRAM';
    }
    if (lowerPathSeg === 'verification-standards') {
      return 'VERIFICATION_STANDARDS';
    }
    if (lowerPathSeg === 'corridors') {
      return 'CORRIDORS';
    }
    if (lowerPathSeg === 'us-wholesale') {
      return 'US_WHOLESALE_HUB';
    }
    if (lowerPathSeg === 'pricing' || lowerPathSeg === 'premium-services') {
      return 'PREMIUM_SERVICES';
    }
    if (lowerPathSeg === 'register' || lowerPathSeg === 'login') {
      return 'HOMEPAGE';
    }
    if (lowerPathSeg === 'success-stories') {
      return 'SUCCESS_STORIES';
    }
    if (lowerPathSeg.startsWith('us-wholesale/')) {
      const wSlug = lowerPathSeg.replace(/^us-wholesale\//, '').replace(/\/+$/, '');
      return VALID_US_WHOLESALE_SLUGS.has(wSlug) ? 'US_WHOLESALE_HUB' : 'NOT_FOUND';
    }
    if (lowerPathSeg === 'blog' || lowerPathSeg.startsWith('blog/')) {
      return 'SEO_BLOG';
    }
    if (/^verify\/[^/]+$/.test(lowerPathSeg)) {
      return 'VERIFY_COMPANY';
    }
    if (lowerPathSeg.startsWith('company/') && lowerPathSeg.replace(/^company\//, '').replace(/\/+$/, '').length > 0) {
      return 'VENDOR_PROFILE';
    }
    if (lowerPathSeg === '404' || lowerPathSeg === '404.html' || lowerPathSeg === '404-not-found') {
      return 'NOT_FOUND';
    }
    if (pathSeg && !pathSeg.includes('/') && findCountryByUrlSegment(pathSeg)) {
      return 'COUNTRY_HUB';
    }
    return 'NOT_FOUND';
  };

  const getInitialBlogSlug = (): string | null => {
    const match = initialLoc.pathname.match(/^\/blog\/([^/]+)\/?$/i);
    if (match && match[1]) {
      try {
        return decodeURIComponent(match[1]);
      } catch {
        return match[1];
      }
    }
    const slugParam = new URLSearchParams(initialLoc.search).get('slug');
    return slugParam ? slugParam.trim() : null;
  };

  const [activeView, setActiveView] = useState<ActiveView>(getInitialView());
  const [selectedBlogSlug, setSelectedBlogSlug] = useState<string | null>(getInitialBlogSlug());
  const [selectedWholesaleSlug, setSelectedWholesaleSlug] = useState<string | null>(getInitialWholesaleSlug());
  const [selectedCustomPageSlug, setSelectedCustomPageSlug] = useState<string | null>(getInitialCustomPageSlug());
  const [selectedCountryHubId, setSelectedCountryHubId] = useState<string>(getInitialCountryHubId());
  const [selectedCurrency, setSelectedCurrency] = useState<Currency>('USD');

  const syncCountryHubUrl = useCallback((countryId: string) => {
    const meta = resolveWorldCountryMeta(countryId);
    setSelectedCountryHubId(meta.id);
    if (typeof window !== 'undefined') {
      const slug = toCountryUrlSlug(meta);
      const nextUrl = `/?view=COUNTRY_HUB&country=${encodeURIComponent(slug)}`;
      try {
        window.history.replaceState({ view: 'COUNTRY_HUB', country: slug }, '', nextUrl);
      } catch {
        // Ignore history restrictions in sandboxed iframes
      }
    }
  }, []);

  const handleOpenCountryHub = useCallback((countryId: string) => {
    syncCountryHubUrl(countryId);
    setActiveView('COUNTRY_HUB');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [syncCountryHubUrl]);

  // Install global automatic layout containment observer across the entire site
  useEffect(() => installGlobalAutoLayoutContainment(), []);

  useEffect(() => {
    const rafId = window.requestAnimationFrame(() => runAutoLayoutContainmentPass());
    return () => window.cancelAnimationFrame(rafId);
  }, [activeView]);

  const fullRfqsLoadedRef = useRef(false);
  useEffect(() => {
    if (
      !fullRfqsLoadedRef.current &&
      (activeView === 'BUY_LEADS' || activeView === 'RFQ_HUB' || activeView === 'DASHBOARD')
    ) {
      fullRfqsLoadedRef.current = true;
      void fetchRFQs();
    }
  }, [activeView]);

  // Global listener: on any unexpected error event, safely divert directly to HOMEPAGE
  // UNLESS an incoming Email Link forced a specific target view.
  useEffect(() => {
    const handleDbError = (e: Event) => {
      const customEvent = e as CustomEvent<{ message: string; code?: string }>;
      console.warn('[TradeHeaven Safety Handled Error]:', customEvent?.detail);
      if (emailLinkForcedViewRef.current) {
        setActiveView(emailLinkForcedViewRef.current);
        return;
      }
      setActiveView('HOMEPAGE');
      if (typeof window !== 'undefined') {
        const url = new URL(window.location.href);
        if (url.searchParams.has('view')) {
          url.searchParams.delete('view');
          window.history.replaceState({}, '', url.pathname);
        }
      }
    };
    window.addEventListener('tradeheaven_database_error', handleDbError);
    return () => window.removeEventListener('tradeheaven_database_error', handleDbError);
  }, []);

  // Products and entities initialized with default rich marketplace dataset + __TH_BOOT__.customCatalog + local products + active image overrides
  const [products, setProducts] = useState<Product[]>(() => {
    try {
      const bootCatalog = typeof window !== 'undefined' ? (window as any).__TH_BOOT__?.customCatalog : null;
      if (bootCatalog && typeof bootCatalog === 'object') {
        if (Array.isArray(bootCatalog.deletedIds)) {
          syncDeletedProductIdsFromServer(bootCatalog.deletedIds);
        }
        if (Array.isArray(bootCatalog.companies) && bootCatalog.companies.length > 0) {
          bootCatalog.companies.forEach((comp: any) => {
            if (comp && comp.id) {
              upsertCatalogCompany(comp);
            }
          });
        }
      }
    } catch {}

    let baseList: Product[] = [...getCatalogProducts()];
    const applyAdditionalProducts = (extraList: any[]) => {
      if (!Array.isArray(extraList) || extraList.length === 0) return;
      const baseMap = new Map<string, Product>();
      baseList.forEach(p => baseMap.set(p.id, p));
      const newAdditions: Product[] = [];
      extraList.forEach(c => {
        if (c && c.id) {
          if (baseMap.has(c.id)) {
            baseMap.set(c.id, { ...baseMap.get(c.id)!, ...c });
          } else {
            newAdditions.push(c);
          }
        }
      });
      baseList = [...newAdditions, ...Array.from(baseMap.values())];
    };

    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const rawCustom = localStorage.getItem('trade_heaven_custom_products');
        if (rawCustom) {
          applyAdditionalProducts(JSON.parse(rawCustom));
        }
      }
    } catch {}

    try {
      const bootProducts = typeof window !== 'undefined' ? (window as any).__TH_BOOT__?.customCatalog?.products : null;
      if (Array.isArray(bootProducts) && bootProducts.length > 0) {
        applyAdditionalProducts(bootProducts);
      }
    } catch {}

    const deletedSet = getDeletedProductIdsSet();
    if (deletedSet.size > 0) {
      baseList = baseList.filter(
        p => p && !deletedSet.has(String(p.id)) && !deletedSet.has(String(p.id).replace(/^prod-db-/, ''))
      );
    }
    return productImageManagerService.sortProductsLatestUploadedFirst(
      productImageManagerService.applyOverridesToProductList(baseList)
    );
  });

  useEffect(() => {
    const mergeCustomCatalog = (companies: any[], customProducts: any[], serverDeletedIds?: string[]) => {
      try {
        const hadServerDeletedList = Array.isArray(serverDeletedIds);
        if (hadServerDeletedList) {
          syncDeletedProductIdsFromServer(serverDeletedIds);
        }
        const deletedSet = getDeletedProductIdsSet();

        if (Array.isArray(companies) && companies.length > 0) {
          companies.forEach(comp => {
            if (comp && comp.id) {
              upsertCatalogCompany(comp);
            }
          });
        }
        const visibleCustomProducts = Array.isArray(customProducts)
          ? customProducts.filter(
              cp => cp && cp.id && !deletedSet.has(String(cp.id)) && !deletedSet.has(String(cp.id).replace(/^prod-db-/, ''))
            )
          : [];
        if (visibleCustomProducts.length > 0 || hadServerDeletedList || deletedSet.size > 0) {
          setProducts(prev => {
            const byId = new Map<string, Product>();
            prev.forEach(p => {
              if (p && !deletedSet.has(String(p.id)) && !deletedSet.has(String(p.id).replace(/^prod-db-/, ''))) {
                byId.set(p.id, p);
              }
            });
            if (hadServerDeletedList) {
              getCatalogProducts().forEach(mp => {
                if (mp && mp.id && !byId.has(mp.id) && !deletedSet.has(String(mp.id))) {
                  byId.set(mp.id, mp);
                }
              });
            }
            const additions: Product[] = [];
            visibleCustomProducts.forEach(cp => {
              if (cp && cp.id) {
                if (byId.has(cp.id)) {
                  byId.set(cp.id, { ...byId.get(cp.id)!, ...cp });
                } else {
                  additions.push(cp);
                }
              }
            });
            return productImageManagerService.sortProductsLatestUploadedFirst(
              productImageManagerService.applyOverridesToProductList([
                ...additions,
                ...Array.from(byId.values())
              ])
            );
          });
        }
      } catch {}
    };

    const syncFromServer = async () => {
      try {
        const res = await fetchWithTimeout(`/api/v1/public/custom-catalog?_t=${Date.now()}`, {
          cache: 'no-store'
        }, 4000);
        if (!res.ok) return;
        const contentType = res.headers.get('content-type') || '';
        if (contentType && !contentType.includes('application/json')) return;
        const data = await res.json().catch(() => null);
        if (data && (data.success || data.status === 'success')) {
          mergeCustomCatalog(data.companies || [], data.products || [], data.deletedIds);
        }
      } catch {}
    };

    // Skip redundant initial mount fetch when server already injected customCatalog into window.__TH_BOOT__
    const hasBootCatalog = Boolean(typeof window !== 'undefined' && (window as any).__TH_BOOT__?.customCatalog);
    if (!hasBootCatalog) {
      void syncFromServer();
    }

    const handleStudioUpdated = (e: Event) => {
      const detail = (e as CustomEvent)?.detail;
      if (detail?.company || detail?.product) {
        mergeCustomCatalog(detail.company ? [detail.company] : [], detail.product ? [detail.product] : []);
      } else {
        void syncFromServer();
      }
    };
    window.addEventListener('tradeheaven_custom_catalog_updated', handleStudioUpdated);
    return () => window.removeEventListener('tradeheaven_custom_catalog_updated', handleStudioUpdated);
  }, []);
  const [rfqs, setRfqs] = useState<RfqRequirement[]>(() => getCatalogRfqs());
  const [selectedRfqId, setSelectedRfqId] = useState<string | null>(() => getCatalogRfqs()[0]?.id || null);
  const [isLoadingInitialData, setIsLoadingInitialData] = useState<boolean>(false);
  const [showLoaderDemo, setShowLoaderDemo] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      return params.get('demo') === 'loader' || params.get('loader_demo') === '1';
    }
    return false;
  });

  // Static category and country lists available immediately in memory without JSON serialization overhead
  const [prefetchedCategories] = useState<any[]>(CATEGORIES_TREE || []);
  const [prefetchedCountryLists] = useState<any[]>(() => getLiteCountriesList());
  const [isPostPaintReady, setIsPostPaintReady] = useState<boolean>(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setIsPostPaintReady(true);
    }, 1500);
    return () => window.clearTimeout(timer);
  }, []);

  const getRouteProductTarget = (): string | null => {
    if (typeof window === 'undefined') return null;
    try {
      const params = new URLSearchParams(window.location.search);
      const viewParam = (params.get('view') || '').toUpperCase();
      const queryTarget =
        params.get('product') ||
        params.get('productId') ||
        (viewParam === 'PRODUCT_DETAIL' ? params.get('id') : null);
      if (queryTarget) return queryTarget;
      const ssrRoute = (window as any).__TH_SSR_ROUTE__ as {
        routeType?: string;
        productId?: string;
        slug?: string;
      } | null;
      if (ssrRoute?.routeType === 'product' && (ssrRoute.productId || ssrRoute.slug)) {
        return String(ssrRoute.productId || ssrRoute.slug);
      }
      const pathMatch = window.location.pathname.match(/^\/product\/([^/]+)\/?$/i);
      if (pathMatch?.[1]) {
        return decodeURIComponent(pathMatch[1]);
      }
    } catch {}
    return null;
  };

  const getRouteRfqTarget = (): string | null => {
    if (typeof window === 'undefined') return null;
    try {
      const params = new URLSearchParams(window.location.search);
      const queryTarget = params.get('rfq') || params.get('rfqId') || params.get('lead');
      if (queryTarget) return queryTarget;
      const ssrRoute = (window as any).__TH_SSR_ROUTE__ as {
        routeType?: string;
        rfqId?: string;
        slug?: string;
      } | null;
      if (ssrRoute?.routeType === 'rfq' && (ssrRoute.rfqId || ssrRoute.slug)) {
        return String(ssrRoute.rfqId || ssrRoute.slug);
      }
      const pathMatch = window.location.pathname.match(/^\/rfq\/([^/]+)\/?$/i);
      if (pathMatch?.[1]) {
        const seg = decodeURIComponent(pathMatch[1]);
        const rfqMatch = resolveRfq(seg, getCatalogRfqs());
        if (rfqMatch) return rfqMatch.id;
      }
    } catch {}
    return null;
  };

  const pendingDeepLinkProductIdRef = useRef<string | null>(getRouteProductTarget());

  const pendingDeepLinkRfqIdRef = useRef<string | null>(getRouteRfqTarget());

  // Modals & Deep-Linked Entities state initialized directly from URL or SSR route payload
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(() => {
    const prodTarget = getRouteProductTarget();
    if (prodTarget) {
      const matched = resolveProduct(prodTarget, getCatalogProducts());
      if (matched) {
        pendingDeepLinkProductIdRef.current = null;
      }
      return matched;
    }
    return null;
  });

  const [selectedRfqForModal, setSelectedRfqForModal] = useState<RfqRequirement | null>(() => {
    const rfqTarget = getRouteRfqTarget();
    if (rfqTarget) {
      const matched = resolveRfq(rfqTarget, getCatalogRfqs());
      if (matched) {
        pendingDeepLinkRfqIdRef.current = null;
      }
      return matched;
    }
    return null;
  });

  const [activeAdminImageInspector, setActiveAdminImageInspector] = useState<AdminImageInspectorRequest | null>(null);

  const [storefrontCompanyId, setStorefrontCompanyId] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      const companyMatch = window.location.pathname.match(/^\/company\/([^/]+)\/?$/i);
      if (companyMatch && companyMatch[1]) {
        try {
          return resolveSupplierId(decodeURIComponent(companyMatch[1]));
        } catch {
          return resolveSupplierId(companyMatch[1]);
        }
      }
      const params = new URLSearchParams(window.location.search);
      const isCheckoutUrl = params.get('action') === 'renew-membership' || params.get('pay_zac') === '1';
      if (!isCheckoutUrl) {
        const sup = params.get('supplier') || params.get('supplierId') || params.get('company') || params.get('vendor');
        if (sup) {
          return resolveSupplierId(sup);
        }
      }
    }
    return null;
  });

  const [catalogLoadedRev, setCatalogLoadedRev] = useState(0);

  const [selectedBuyerId, setSelectedBuyerId] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const buyer = params.get('buyer') || params.get('buyerId');
      if (buyer) return resolveBuyerId(buyer) || buyer;
    }
    return 'buyer-001';
  });

  const [sharedNote, setSharedNote] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const note = params.get('note');
      if (note && note.trim()) return note.trim();
    }
    return null;
  });

  const [isCreateRfqOpen, setIsCreateRfqOpen] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const action = params.get('action');
      return action === 'post-rfq' || action === 'create-rfq';
    }
    return false;
  });

  const [isUpgradeModalOpen, setIsUpgradeModalOpen] = useState(false);
  const [upgradeModalRfq, setUpgradeModalRfq] = useState<RfqRequirement | null>(null);
  const [isVipWithdrawalModalOpen, setIsVipWithdrawalModalOpen] = useState(false);
  const [vipModalBalance, setVipModalBalance] = useState('$0.00 USD');
  const [quickInquiryTarget, setQuickInquiryTarget] = useState<{
    companyId: string;
    companyName: string;
    slug: string;
    country?: string;
    city?: string;
    primaryCategory?: string;
    contactEmail?: string;
    isContactMasked?: boolean;
    product?: Product | null;
    actionType?: 'Quote Request' | 'Product Catalogue PDF' | 'Sourcing Procedures PDF' | 'MOQ & Incoterms';
  } | null>(null);

  useEffect(() => {
    const onOpenDrawer = (ev: Event) => {
      const detail = (ev as CustomEvent<any>)?.detail;
      if (!detail) return;
      const cid = String(detail.companyId || detail.supplierId || '').trim();
      const cname = String(detail.companyName || detail.supplierName || 'Verified Supplier').trim();
      const matched =
        resolveCompanyForStorefront(cid, products) ||
        resolveCompanyForStorefront(detail.slug || cname, products);
      setQuickInquiryTarget({
        companyId: matched?.id || cid || generateCompanySlug(cname),
        companyName: matched?.companyName || cname,
        slug: matched?.slug || detail.slug || generateCompanySlug(matched?.companyName || cname),
        country: matched?.country || detail.country,
        city: matched?.city || detail.city,
        primaryCategory: matched?.primaryCategory || detail.primaryCategory || detail.product?.category,
        contactEmail: matched?.contactEmail || detail.contactEmail,
        isContactMasked: matched?.isContactMasked,
        product: detail.product || null,
        actionType: detail.actionType || 'Quote Request',
      });
    };
    window.addEventListener('th_open_quick_inquiry_drawer', onOpenDrawer);
    return () => window.removeEventListener('th_open_quick_inquiry_drawer', onOpenDrawer);
  }, []);

  useEffect(() => {
    const onOpenCms = () => {
      if (!isAdmin) return;
      try {
        sessionStorage.setItem('th_open_admin_tab', 'UNIVERSAL_CMS');
      } catch {}
      setActiveView('CLIENT_ADMIN');
      if (typeof window !== 'undefined') {
        window.history.pushState({}, '', '/?view=CLIENT_ADMIN&tab=UNIVERSAL_CMS');
      }
    };
    window.addEventListener('th_open_universal_cms_admin', onOpenCms);
    return () => window.removeEventListener('th_open_universal_cms_admin', onOpenCms);
  }, [isAdmin]);

  const handleOpenMembershipUpgradeModal = (rfq?: RfqRequirement) => {
    setUpgradeModalRfq(rfq || null);
    setIsUpgradeModalOpen(true);
  };

  const [catalogCategory, setCatalogCategory] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const cat = params.get('category') || params.get('cat');
      if (cat) return decodeURIComponent(cat);
    }
    return 'ALL';
  });

  const [catalogSearch, setCatalogSearch] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const q = params.get('q') || params.get('search') || params.get('query') || params.get('keyword');
      if (q) return sanitizeSearchKeyword(decodeURIComponent(q));
    }
    return '';
  });

  useEffect(() => {
    const handleActiveSearchChanged = (e: Event) => {
      const detail = (e as CustomEvent<{ query?: string; category?: string }>)?.detail;
      if (detail && typeof detail.query === 'string') {
        const cleaned = sanitizeSearchKeyword(detail.query);
        setCatalogSearch(prev => (prev !== cleaned ? cleaned : prev));
      }
      if (detail && typeof detail.category === 'string') {
        setCatalogCategory(prev => (prev !== detail.category ? detail.category! : prev));
      }
    };
    window.addEventListener('tradeheaven_active_search_changed', handleActiveSearchChanged);
    return () => window.removeEventListener('tradeheaven_active_search_changed', handleActiveSearchChanged);
  }, []);

  const [selectedSupplierTiers, setSelectedSupplierTiers] = useState<string[]>([]);
  const [selectedCountries, setSelectedCountries] = useState<string[]>([]);
  const [searchTimer, setSearchTimer] = useState<NodeJS.Timeout | null>(null);

  // Share Modal state
  const [shareModalConfig, setShareModalConfig] = useState<{
    isOpen: boolean;
    target: CustomLinkTarget | null;
  }>({
    isOpen: false,
    target: null
  });

  const handleDebouncedSearch = useCallback((query: string, immediate = false) => {
    const cleanQuery = sanitizeSearchKeyword(query);
    if (searchTimer) clearTimeout(searchTimer);
    if (immediate) {
      setCatalogSearch(cleanQuery);
      return;
    }
    const timer = setTimeout(() => {
      setCatalogSearch(cleanQuery);
    }, 350);
    setSearchTimer(timer);
  }, [searchTimer]);

  // Listen for browser back/forward buttons
  useEffect(() => {
    const handlePopState = () => {
      const params = new URLSearchParams(window.location.search);
      const rawView = params.get('view');
      const prodId = params.get('product') || params.get('productId');
      const supId = params.get('supplier') || params.get('supplierId') || params.get('company') || params.get('vendor');
      const rfqId = params.get('rfq') || params.get('rfqId') || params.get('lead');
      const buyerIdParam = params.get('buyer') || params.get('buyerId');
      const cat = params.get('category') || params.get('cat');
      const q = params.get('q') || params.get('search') || params.get('query');
      const note = params.get('note');

      if (note && note.trim()) {
        setSharedNote(note.trim());
      } else {
        setSharedNote(null);
      }

      const restrictedAdminViews: ActiveView[] = [
        'CLIENT_ADMIN',
        'PLAN_PRICING_ADMIN',
        'CMS_MANAGEMENT',
        'BULK_ENTITY_CRM',
        'PRODUCT_IMAGE_ADMIN',
        'RENEWAL_INSIGHTS',
        'RENEWAL_EMAIL_EDITOR',
        'MAIL_DELIVERY_HISTORY'
      ];

      const pathSlugMatch = window.location.pathname.match(/^\/blog\/([^/]+)\/?$/i);
      const wholesaleSlugMatch = window.location.pathname.match(/^\/us-wholesale\/([^/]+)\/?$/i);
      const customPageSlugMatch = window.location.pathname.match(/^\/p\/([^/]+)\/?$/i);
      const cleanPath = window.location.pathname.replace(/^\/+|\/+$/g, '').toLowerCase();

      if (customPageSlugMatch && customPageSlugMatch[1]) {
        setActiveView('CUSTOM_PAGE');
        try {
          setSelectedCustomPageSlug(decodeURIComponent(customPageSlugMatch[1]).trim().toLowerCase());
        } catch {
          setSelectedCustomPageSlug(customPageSlugMatch[1].trim().toLowerCase());
        }
      } else if (cleanPath === 'rfq' || cleanPath === 'rfqs' || cleanPath === 'open-orders' || cleanPath === 'buy-leads' || /^rfq\/[^/]+(?:\/[^/]+)?$/.test(cleanPath)) {
        setActiveView('BUY_LEADS');
      } else if (cleanPath === 'shop' || cleanPath === 'products') {
        setActiveView('PRODUCT_DIRECTORY');
      } else if (cleanPath === 'suppliers') {
        setActiveView('SUPPLIERS_DIRECTORY');
      } else if (cleanPath === 'buyers') {
        setActiveView('BUYERS_DIRECTORY');
      } else if (rawView) {
        const lower = rawView.toLowerCase();
        const targetView = VIEW_ALIASES[lower] || (rawView as ActiveView);
        if (targetView === 'CUSTOM_PAGE') {
          const s = params.get('slug') || params.get('page') || '';
          if (s) setSelectedCustomPageSlug(s.trim().toLowerCase());
        }
        if (restrictedAdminViews.includes(targetView) && (!currentUser || !isAdmin)) {
          setActiveView('HOMEPAGE');
        } else {
          setActiveView(targetView);
        }
      } else if (params.get('page') && !/^\d+$/.test(params.get('page')!)) {
        setActiveView('CUSTOM_PAGE');
        setSelectedCustomPageSlug(params.get('page')!.trim().toLowerCase());
      } else if (cleanPath === 'blog' || cleanPath.startsWith('blog/')) {
        setActiveView('SEO_BLOG');
        setSelectedBlogSlug(pathSlugMatch?.[1] ? decodeURIComponent(pathSlugMatch[1]) : null);
      } else if (cleanPath === 'trade-assurance') {
        setActiveView('TRADE_ASSURANCE_PROGRAM');
      } else if (cleanPath === 'verification-standards') {
        setActiveView('VERIFICATION_STANDARDS');
      } else if (cleanPath === 'corridors') {
        setActiveView('CORRIDORS');
      } else if (cleanPath === 'storefront' || cleanPath.startsWith('storefront/')) {
        setActiveView('DEDICATED_STOREFRONT');
      } else if (cleanPath === 'us-wholesale') {
        setActiveView('US_WHOLESALE_HUB');
        setSelectedWholesaleSlug(null);
      } else if (wholesaleSlugMatch && wholesaleSlugMatch[1]) {
        const wSlug = decodeURIComponent(wholesaleSlugMatch[1]).trim().toLowerCase();
        if (VALID_US_WHOLESALE_SLUGS.has(wSlug)) {
          setActiveView('US_WHOLESALE_HUB');
          setSelectedWholesaleSlug(wSlug);
        } else {
          setActiveView('NOT_FOUND');
        }
      } else if (cleanPath === 'about-us') {
        setActiveView('ABOUT_US');
      } else if (cleanPath === 'shop') {
        setActiveView('PRODUCT_DIRECTORY');
      } else if (
        cleanPath === 'en590-diesel-10ppm-jet-fuel-a1-icumsa-45-sugar' ||
        /^commodities\/[^/]+$/.test(cleanPath) ||
        /^hub\/[^/]+$/.test(cleanPath) ||
        /^category\/[^/]+$/.test(cleanPath) ||
        /^suppliers\/[^/]+\/[^/]+$/.test(cleanPath) ||
        /^product\/[^/]+$/.test(cleanPath)
      ) {
        setActiveView('PRODUCT_DIRECTORY');
      } else if (cleanPath === 'suppliers') {
        setActiveView('SUPPLIERS_DIRECTORY');
      } else if (
        cleanPath === 'rfq' ||
        cleanPath === 'rfqs' ||
        cleanPath === 'open-orders' ||
        cleanPath === 'buy-leads' ||
        /^rfq\/[^/]+(?:\/[^/]+)?$/.test(cleanPath)
      ) {
        setActiveView('BUY_LEADS');
      } else if (/^verify\/[^/]+$/.test(cleanPath)) {
        setActiveView('VERIFY_COMPANY');
      } else if (/^company\/[^/]+(?:\/products)?$/.test(cleanPath)) {
        setActiveView('VENDOR_PROFILE');
      } else if (params.get('article') || params.get('post')) {
        setActiveView('INSIGHTS');
      } else if (buyerIdParam) {
        setActiveView('BUYER_PROFILE');
      } else if (!cleanPath || cleanPath === 'index.html') {
        setActiveView('HOMEPAGE');
      } else {
        setActiveView('NOT_FOUND');
      }

      if (buyerIdParam) {
        setSelectedBuyerId(resolveBuyerId(buyerIdParam) || buyerIdParam);
      }

      const companySlugMatch = window.location.pathname.match(/^\/(?:company|verify)\/([^/]+)(?:\/products)?\/?$/i);
      const isCheckoutUrl = params.get('action') === 'renew-membership' || params.get('pay_zac') === '1';
      if (companySlugMatch && companySlugMatch[1]) {
        let rawSlug = companySlugMatch[1];
        try {
          rawSlug = decodeURIComponent(companySlugMatch[1]);
        } catch {}
        if (/^\/verify\//i.test(window.location.pathname)) {
          setActiveView('VERIFY_COMPANY');
        } else {
          setActiveView('VENDOR_PROFILE');
        }
        setStorefrontCompanyId(resolveSupplierId(rawSlug));
      } else if (supId && !isCheckoutUrl) {
        setStorefrontCompanyId(resolveSupplierId(supId));
      } else {
        setStorefrontCompanyId(null);
      }

      const pathProdMatch = window.location.pathname.match(/^\/product\/([^/]+)\/?$/i);
      const pathRfqMatch = window.location.pathname.match(/^\/rfq\/([^/]+)\/?$/i);
      const resolvedProdTarget = prodId || (pathProdMatch?.[1] ? decodeURIComponent(pathProdMatch[1]) : null);
      const resolvedRfqTarget = rfqId || (pathRfqMatch?.[1] ? decodeURIComponent(pathRfqMatch[1]) : null);

      if (resolvedProdTarget && products.length > 0) {
        const found = resolveProduct(resolvedProdTarget, products);
        if (found) setSelectedProduct(found);
      } else if (!resolvedProdTarget) {
        setSelectedProduct(null);
      }

      if (resolvedRfqTarget && rfqs.length > 0) {
        const found = resolveRfq(resolvedRfqTarget, rfqs);
        if (found) setSelectedRfqForModal(found);
      } else if (!resolvedRfqTarget) {
        setSelectedRfqForModal(null);
      }

      if (cat) setCatalogCategory(decodeURIComponent(cat));
      else setCatalogCategory('ALL');

      const rawQ = q || params.get('keyword');
      if (rawQ) setCatalogSearch(sanitizeSearchKeyword(decodeURIComponent(rawQ)));
      else setCatalogSearch('');
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [products, rfqs]);

  // Sync selectedProduct & selectedRfqForModal with URL/SSR route when products/rfqs update
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const viewParam = (params.get('view') || '').toUpperCase();
      const ssrRoute = (window as any).__TH_SSR_ROUTE__ as {
        routeType?: string;
        productId?: string;
        rfqId?: string;
        slug?: string;
      } | null;
      const pathProdMatch = window.location.pathname.match(/^\/product\/([^/]+)\/?$/i);
      const prodId =
        params.get('product') ||
        params.get('productId') ||
        (viewParam === 'PRODUCT_DETAIL' ? params.get('id') : null) ||
        pendingDeepLinkProductIdRef.current ||
        (ssrRoute?.routeType === 'product' ? (ssrRoute.productId || ssrRoute.slug || null) : null) ||
        (pathProdMatch?.[1] ? decodeURIComponent(pathProdMatch[1]) : null);
      if (prodId) {
        const found = resolveProduct(prodId, products);
        const publicSample = found && isSampleLike(found) && !isTieredDisplay(found) && !isAdminSamplePreview();
        if (found && !publicSample) {
          pendingDeepLinkProductIdRef.current = null;
          if (!selectedProduct || selectedProduct.id !== found.id || (found.images?.[0] && found.images[0] !== selectedProduct.images?.[0])) setSelectedProduct(found);
        } else if (publicSample || catalogLoadedRev > 0) {
          pendingDeepLinkProductIdRef.current = null; setSelectedProduct(null); setActiveView('NOT_FOUND');
        } else {
          const timer = window.setTimeout(() => { const retry = resolveProduct(prodId, products); if (!retry || (isSampleLike(retry) && !isTieredDisplay(retry) && !isAdminSamplePreview())) { pendingDeepLinkProductIdRef.current = null; setSelectedProduct(null); setActiveView('NOT_FOUND'); } }, 4000);
          return () => window.clearTimeout(timer);
        }
      }
      const rfqId =
        params.get('rfq') ||
        params.get('rfqId') ||
        params.get('lead') ||
        pendingDeepLinkRfqIdRef.current ||
        (ssrRoute?.routeType === 'rfq' ? (ssrRoute.rfqId || ssrRoute.slug || null) : null);
      if (rfqId && rfqs.length > 0) {
        const found = resolveRfq(rfqId, rfqs);
        if (found) {
          pendingDeepLinkRfqIdRef.current = null;
          if (!selectedRfqForModal || selectedRfqForModal.id !== found.id) {
            setSelectedRfqForModal(found);
            setSelectedRfqId(found.id);
          }
        }
      }
    }
  }, [products, rfqs, catalogLoadedRev]);

  // Update URL when activeView, storefrontCompanyId, selectedProduct, selectedRfqForModal, selectedBuyerId, category, or search changes
  useEffect(() => {
    if (typeof window !== 'undefined') {
      if (activeView === 'NOT_FOUND') {
        return;
      }
      const url = new URL(window.location.href);
      if (
        /^\/(?:commodities\/[^/]+|hub\/[^/]+|en590-diesel-10ppm-jet-fuel-a1-icumsa-45-sugar|product\/[^/]+|category\/[^/]+|suppliers\/[^/]+\/[^/]+|rfq(?:\/[^/]+(?:\/[^/]+)?)?)\/?$/i.test(
          url.pathname
        ) &&
        (activeView === 'PRODUCT_DIRECTORY' || activeView === 'BUY_LEADS')
      ) {
        if (url.searchParams.has('view')) {
          url.searchParams.delete('view');
          window.history.replaceState({}, '', url.toString());
        }
        return;
      }
      const cleanPathViews = new Set<string>([
        'SEO_BLOG',
        'CUSTOM_PAGE',
        'TRADE_ASSURANCE_PROGRAM',
        'VERIFICATION_STANDARDS',
        'US_WHOLESALE_HUB',
        'CORRIDORS',
        'ABOUT_US',
        'PRODUCT_DIRECTORY',
        'SUPPLIERS_DIRECTORY',
        'BUY_LEADS',
      ]);

      if (activeView === 'SEO_BLOG') {
        url.pathname = selectedBlogSlug
          ? `/blog/${encodeURIComponent(selectedBlogSlug)}`
          : '/blog';
        url.searchParams.delete('view');
        url.searchParams.delete('slug');
        url.searchParams.delete('page');
      } else if (activeView === 'US_WHOLESALE_HUB') {
        url.pathname = selectedWholesaleSlug
          ? `/us-wholesale/${encodeURIComponent(selectedWholesaleSlug)}`
          : '/us-wholesale';
        url.searchParams.delete('view');
        url.searchParams.delete('slug');
        url.searchParams.delete('page');
      } else if (activeView === 'CUSTOM_PAGE') {
        url.pathname = selectedCustomPageSlug
          ? `/p/${encodeURIComponent(selectedCustomPageSlug)}`
          : '/p';
        url.searchParams.delete('view');
        url.searchParams.delete('slug');
        url.searchParams.delete('page');
      } else if (activeView === 'TRADE_ASSURANCE_PROGRAM') {
        url.pathname = '/trade-assurance';
        url.searchParams.delete('view');
        url.searchParams.delete('slug');
        url.searchParams.delete('page');
      } else if (activeView === 'VERIFICATION_STANDARDS') {
        url.pathname = '/verification-standards';
        url.searchParams.delete('view');
      } else if (activeView === 'CORRIDORS') {
        url.pathname = '/corridors';
        url.searchParams.delete('view');
      } else if (activeView === 'PREMIUM_SERVICES' || activeView === 'PREMIUM_MEMBERSHIP') {
        url.pathname = '/premium-services';
        url.searchParams.delete('view');
      } else if (activeView === 'SUCCESS_STORIES') {
        url.pathname = '/success-stories';
        url.searchParams.delete('view');
      } else if (activeView === 'ABOUT_US') {
        const lowerAbout = url.pathname.toLowerCase().replace(/\/+$/, '');
        if (lowerAbout !== '/about' && lowerAbout !== '/contact' && lowerAbout !== '/about-us') {
          url.pathname = '/about-us';
        }
        url.searchParams.delete('view');
      } else if (activeView === 'PRODUCT_DIRECTORY') {
        const lowerProd = url.pathname.toLowerCase().replace(/\/+$/, '');
        const keepProdPath =
          lowerProd === '/en590-diesel-10ppm-jet-fuel-a1-icumsa-45-sugar' ||
          /^\/commodities\/[^/]+$/.test(lowerProd) ||
          /^\/hub\/[^/]+$/.test(lowerProd) ||
          /^\/product\/[^/]+$/.test(lowerProd) ||
          /^\/category\/[^/]+$/.test(lowerProd) ||
          /^\/suppliers\/[^/]+\/[^/]+$/.test(lowerProd);
        if (!keepProdPath) {
          url.pathname = '/shop';
        }
        url.searchParams.delete('view');
      } else if (activeView === 'SUPPLIERS_DIRECTORY') {
        const lowerSup = url.pathname.toLowerCase().replace(/\/+$/, '');
        if (!/^\/suppliers\/[^/]+\/[^/]+$/.test(lowerSup)) {
          url.pathname = '/suppliers';
        }
        url.searchParams.delete('view');
      } else if (activeView === 'BUY_LEADS') {
        const lowerRfq = url.pathname.toLowerCase().replace(/\/+$/, '');
        const keepRfqPath =
          lowerRfq === '/rfq' ||
          lowerRfq === '/rfqs' ||
          lowerRfq === '/open-orders' ||
          lowerRfq === '/buy-leads' ||
          /^\/rfq\/[^/]+(?:\/[^/]+)?$/.test(lowerRfq);
        if (!keepRfqPath) {
          url.pathname = '/rfq';
        }
        url.searchParams.delete('view');
      } else if (activeView === 'VENDOR_PROFILE') {
        url.searchParams.delete('view');
        const lowerPath = url.pathname.toLowerCase().replace(/\/+$/, '');
        if (!storefrontCompanyId && !lowerPath.startsWith('/company/')) {
          url.pathname = '/';
        }
      } else if (activeView === 'VERIFY_COMPANY') {
        url.searchParams.delete('view');
      } else {
        const lowerPath = url.pathname.toLowerCase().replace(/\/+$/, '');
        if (
          lowerPath.startsWith('/blog') ||
          lowerPath.startsWith('/p/') ||
          lowerPath.startsWith('/us-wholesale') ||
          lowerPath.startsWith('/commodities/') ||
          lowerPath.startsWith('/hub/') ||
          lowerPath.startsWith('/verify/') ||
          (lowerPath.startsWith('/company/') && !storefrontCompanyId) ||
          ['/trade-assurance', '/verification-standards', '/corridors', '/about-us', '/about', '/contact', '/shop', '/suppliers', '/rfqs', '/open-orders', '/buy-leads', '/en590-diesel-10ppm-jet-fuel-a1-icumsa-45-sugar'].includes(lowerPath)
        ) {
          url.pathname = '/';
        }
        if (activeView === 'HOMEPAGE') {
          url.searchParams.delete('view');
        } else if (!cleanPathViews.has(activeView)) {
          url.searchParams.set('view', activeView);
        }
      }

      if (activeView === 'BUYER_PROFILE' && selectedBuyerId) {
        url.searchParams.set('buyer', selectedBuyerId);
        url.searchParams.delete('buyerId');
      } else {
        url.searchParams.delete('buyer');
        url.searchParams.delete('buyerId');
        url.searchParams.delete('buyerTab');
      }

      if (storefrontCompanyId) {
        const resolvedUnified = resolveCompanyForStorefront(storefrontCompanyId, products);
        const supProfile = resolvedUnified || getCatalogDetailedVendorProfiles()[storefrontCompanyId];
        const supCompany = resolvedUnified || getCatalogCompanies().find(c => c.id === storefrontCompanyId);
        if (supProfile || supCompany) {
          const companySlugPath = getCompanyPath({
            id: resolvedUnified?.id || storefrontCompanyId,
            slug: supCompany?.slug || supProfile?.slug,
            companyName: supCompany?.companyName || supProfile?.companyName || storefrontCompanyId
          });
          url.pathname = companySlugPath;
        }
        url.searchParams.delete('view');
        url.searchParams.delete('supplier');
        url.searchParams.delete('supplierId');
        url.searchParams.delete('company');
        url.searchParams.delete('vendor');
      } else {
        url.searchParams.delete('supplier');
        url.searchParams.delete('supplierId');
        url.searchParams.delete('company');
        url.searchParams.delete('vendor');
        if (activeView !== 'CLIENT_ADMIN' && activeView !== 'DASHBOARD') {
          url.searchParams.delete('tab');
        }
      }

      if (selectedProduct) {
        pendingDeepLinkProductIdRef.current = null;
        url.searchParams.set('product', selectedProduct.id);
        url.searchParams.delete('productId');
      } else if (pendingDeepLinkProductIdRef.current) {
        url.searchParams.set('product', pendingDeepLinkProductIdRef.current);
      } else {
        url.searchParams.delete('product');
        url.searchParams.delete('productId');
      }

      if (selectedRfqForModal) {
        pendingDeepLinkRfqIdRef.current = null;
        url.searchParams.set('rfq', selectedRfqForModal.id);
        url.searchParams.delete('rfqId');
      } else if (pendingDeepLinkRfqIdRef.current) {
        url.searchParams.set('rfq', pendingDeepLinkRfqIdRef.current);
      } else {
        url.searchParams.delete('rfq');
        url.searchParams.delete('rfqId');
        url.searchParams.delete('lead');
      }

      const isSearchableView =
        activeView === 'PRODUCT_DIRECTORY' ||
        activeView === 'BUY_LEADS' ||
        activeView === 'RFQ_HUB' ||
        activeView === 'SUPPLIERS_DIRECTORY' ||
        activeView === 'BUYERS_DIRECTORY';

      if (isSearchableView) {
        if (catalogCategory && catalogCategory !== 'ALL') {
          url.searchParams.set('category', catalogCategory);
        } else {
          url.searchParams.delete('category');
          url.searchParams.delete('cat');
        }
        const cleanSearch = sanitizeSearchKeyword(catalogSearch || '');
        if (cleanSearch) {
          url.searchParams.set('q', cleanSearch);
          url.searchParams.delete('search');
          url.searchParams.delete('query');
          url.searchParams.delete('keyword');
        } else {
          url.searchParams.delete('q');
          url.searchParams.delete('search');
          url.searchParams.delete('query');
          url.searchParams.delete('keyword');
        }
      } else {
        url.searchParams.delete('category');
        url.searchParams.delete('cat');
        url.searchParams.delete('q');
        url.searchParams.delete('search');
        url.searchParams.delete('query');
        url.searchParams.delete('keyword');
        if (activeView !== 'COUNTRY_HUB') {
          url.searchParams.delete('country');
        }
      }

      // Use replaceState if we are still on the same view/path and only search/filter query params changed,
      // preventing iframe history bridge flashes during search typing
      if (url.toString() !== window.location.href) {
        const currentUrl = new URL(window.location.href);
        const sameViewAndPath =
          currentUrl.pathname === url.pathname &&
          currentUrl.searchParams.get('view') === url.searchParams.get('view') &&
          currentUrl.searchParams.get('product') === url.searchParams.get('product') &&
          currentUrl.searchParams.get('rfq') === url.searchParams.get('rfq') &&
          currentUrl.searchParams.get('supplier') === url.searchParams.get('supplier') &&
          currentUrl.searchParams.get('storefront') === url.searchParams.get('storefront');
        if (sameViewAndPath) {
          window.history.replaceState({}, '', url.toString());
        } else {
          window.history.pushState({}, '', url.toString());
        }
      }
    }
  }, [activeView, selectedBlogSlug, selectedWholesaleSlug, selectedCustomPageSlug, storefrontCompanyId, catalogLoadedRev, selectedProduct, selectedRfqForModal, selectedBuyerId, catalogCategory, catalogSearch]);

  useEffect(() => {
    if (activeView !== 'CUSTOM_PAGE' || !selectedCustomPageSlug) return;
    const slugLower = String(selectedCustomPageSlug).trim().toLowerCase();
    const matchedCmsPage = cmsPages.find(
      cp => cp && cp.slug.toLowerCase() === slugLower && (Number(cp.is_published) === 1 || isAdmin)
    );
    if (!matchedCmsPage) return;
    document.title = matchedCmsPage.meta_title || `${matchedCmsPage.title} | Trade Heaven`;
    if (matchedCmsPage.meta_description) {
      let meta = document.querySelector('meta[name="description"]');
      if (!meta) {
        meta = document.createElement('meta');
        meta.setAttribute('name', 'description');
        document.head.appendChild(meta);
      }
      meta.setAttribute('content', matchedCmsPage.meta_description);
    }
  }, [activeView, selectedCustomPageSlug, cmsPages, isAdmin]);

  // Global listener for tradeheaven_open_share custom event
  useEffect(() => {
    const handleOpenShare = (e: Event) => {
      const customEvent = e as CustomEvent<any>;
      const detail = customEvent?.detail;
      const urlParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
      const urlSearchFallback = urlParams
        ? sanitizeSearchKeyword(
            decodeURIComponent(
              urlParams.get('q') || urlParams.get('search') || urlParams.get('query') || urlParams.get('keyword') || ''
            )
          )
        : '';
      const activeSearchQuery = sanitizeSearchKeyword(detail?.search || detail?.query || catalogSearch || urlSearchFallback || '');
      const activeCatFilter =
        detail?.category && detail.category !== 'ALL'
          ? detail.category
          : catalogCategory && catalogCategory !== 'ALL'
            ? catalogCategory
            : urlParams?.get('category') || undefined;
      const activeCountryFilter =
        detail?.country && detail.country !== 'ALL'
          ? detail.country
          : urlParams?.get('country') || undefined;

      if (!detail || (detail.type === 'PAGE' && !detail.id && !detail.search && !detail.query)) {
        // Context-aware fallback when clicking global Share button in Header
        if (selectedProduct) {
          setShareModalConfig({
            isOpen: true,
            target: {
              type: 'PRODUCT',
              productId: selectedProduct.id,
              title: selectedProduct.title,
              subtitle: `${selectedProduct.supplierName} (${selectedProduct.supplierCountry})`,
              imageUrl: selectedProduct.images?.[0]
            }
          });
          return;
        }
        if (selectedRfqForModal) {
          setShareModalConfig({
            isOpen: true,
            target: {
              type: 'RFQ',
              rfqId: selectedRfqForModal.id,
              title: selectedRfqForModal.productName,
              subtitle: `Buyer: ${selectedRfqForModal.buyerCompany} (${selectedRfqForModal.buyerCountry})${Number(selectedRfqForModal.targetPriceUsd||0)>0 ? ` • Target: $${selectedRfqForModal.targetPriceUsd}/unit` : ' • Price on request'}`,
              imageUrl: selectedRfqForModal.image || selectedRfqForModal.images?.[0]
            }
          });
          return;
        }
        if (storefrontCompanyId || activeView === 'VENDOR_PROFILE') {
          const supId = storefrontCompanyId || getCatalogCompanies()[0]?.id || 'comp-bharat-steel';
          const vendorProfile = getCatalogDetailedVendorProfiles()[supId];
          setShareModalConfig({
            isOpen: true,
            target: {
              type: 'SUPPLIER',
              supplierId: supId,
              title: vendorProfile?.companyName,
              subtitle: vendorProfile ? formatUniqueLocation(vendorProfile.city, vendorProfile.country) : undefined,
              imageUrl: vendorProfile?.logoUrl || vendorProfile?.bannerUrl
            }
          });
          return;
        }
        if (activeView === 'BUYER_PROFILE' && selectedBuyerId) {
          const buyersList = getCatalogBuyers();
          const buyerProfile = buyersList.find(b => b.id === selectedBuyerId) || buyersList[0];
          setShareModalConfig({
            isOpen: true,
            target: {
              type: 'BUYER',
              buyerId: buyerProfile.id,
              title: buyerProfile.companyName,
              subtitle: `${formatUniqueLocation(buyerProfile.city, buyerProfile.country)} • ${buyerProfile.businessType}`,
              imageUrl: buyerProfile.logoUrl || buyerProfile.bannerUrl
            }
          });
          return;
        }
        const targetView = ((detail?.view as ActiveView) || activeView) as ActiveView;
        if (
          activeSearchQuery &&
          (targetView === 'PRODUCT_DIRECTORY' ||
            targetView === 'BUY_LEADS' ||
            targetView === 'RFQ_HUB' ||
            targetView === 'SUPPLIERS_DIRECTORY')
        ) {
          setShareModalConfig({
            isOpen: true,
            target: {
              type: 'SEARCH',
              view: targetView,
              search: activeSearchQuery,
              category: activeCatFilter,
              country: activeCountryFilter,
              title:
                detail?.title ||
                (targetView === 'BUY_LEADS' || targetView === 'RFQ_HUB'
                  ? `"${activeSearchQuery}" — Active Wholesale Buy Leads & Buyer RFQs | Trade Heaven`
                  : `"${activeSearchQuery}" Wholesale Suppliers, Products & RFQs | Trade Heaven`),
              subtitle: detail?.subtitle
            }
          });
          return;
        }
        if (
          activeCatFilter &&
          (targetView === 'PRODUCT_DIRECTORY' || targetView === 'BUY_LEADS')
        ) {
          setShareModalConfig({
            isOpen: true,
            target: {
              type: 'CATEGORY',
              view: targetView,
              category: activeCatFilter,
              country: activeCountryFilter,
              title:
                detail?.title ||
                (targetView === 'BUY_LEADS'
                  ? `${activeCatFilter} — Active Wholesale Buy Leads & Buyer RFQs`
                  : `${activeCatFilter} Wholesale Suppliers & Products`)
            }
          });
          return;
        }
        setShareModalConfig({
          isOpen: true,
          target: {
            type: 'PAGE',
            view: targetView,
            country: activeCountryFilter,
            title: detail?.title || document.title,
            subtitle: detail?.subtitle
          }
        });
        return;
      }

      let formattedTarget: CustomLinkTarget;
      if (detail.type === 'STOREFRONT' || detail.type === 'SUPPLIER') {
        const supId = resolveSupplierId(detail.id || detail.supplierId || storefrontCompanyId) || getCatalogCompanies()[0]?.id || 'comp-bharat-steel';
        const vendorProfile = getCatalogDetailedVendorProfiles()[supId];
        formattedTarget = {
          type: 'SUPPLIER',
          supplierId: supId,
          supplierTab: (detail.tab as SupplierTab) || 'OVERVIEW',
          title: detail.title || vendorProfile?.companyName,
          subtitle: detail.subtitle || (vendorProfile ? formatUniqueLocation(vendorProfile.city, vendorProfile.country) : undefined),
          imageUrl: vendorProfile?.logoUrl || vendorProfile?.bannerUrl
        };
      } else if (detail.type === 'PRODUCT') {
        const prodId = detail.id || detail.productId || selectedProduct?.id;
        const prod = resolveProduct(prodId, products) || selectedProduct;
        formattedTarget = {
          type: 'PRODUCT',
          productId: prod?.id || prodId,
          title: detail.title || prod?.title,
          subtitle: detail.subtitle || (prod ? `${prod.supplierName} • MOQ: ${prod.moq || 100} ${prod.moqUnit || 'units'}` : undefined),
          imageUrl: prod?.images?.[0]
        };
      } else if (detail.type === 'RFQ') {
        const rfqId = detail.id || detail.rfqId || selectedRfqForModal?.id;
        const rfq = resolveRfq(rfqId, rfqs) || selectedRfqForModal;
        formattedTarget = {
          type: 'RFQ',
          rfqId: rfq?.id || rfqId,
          rfqTab: (detail.rfqTab as RfqModalTab) || 'DETAILS',
          title: detail.title || rfq?.productName,
          subtitle: detail.subtitle || (rfq ? `Buyer: ${rfq.buyerCompany} (${rfq.buyerCountry})${Number(rfq.targetPriceUsd||0)>0 ? ` • Target: $${rfq.targetPriceUsd}/unit` : ' • Price on request'}` : undefined),
          imageUrl: rfq?.image || rfq?.images?.[0]
        };
      } else if (detail.type === 'BUYER') {
        const bId = resolveBuyerId(detail.id || detail.buyerId || selectedBuyerId) || 'buyer-001';
        const buyersList = getCatalogBuyers();
        const bProf = buyersList.find(b => b.id === bId) || buyersList[0];
        formattedTarget = {
          type: 'BUYER',
          buyerId: bId,
          buyerTab: (detail.buyerTab as BuyerModalTab) || 'OVERVIEW',
          title: detail.title || bProf?.companyName,
          subtitle: detail.subtitle || (bProf ? `${formatUniqueLocation(bProf.city, bProf.country)} • ${bProf.businessType}` : undefined),
          imageUrl: bProf?.logoUrl || bProf?.bannerUrl
        };
      } else if (detail.type === 'ARTICLE') {
        formattedTarget = {
          type: 'ARTICLE',
          articleId: detail.articleId || detail.id,
          view: 'INSIGHTS',
          title: detail.title || 'Trade Heaven Editorial Insight',
          subtitle: detail.subtitle
        };
      } else if (detail.type === 'SEARCH') {
        const targetView = ((detail.view as ActiveView) || activeView) as ActiveView;
        formattedTarget = {
          type: 'SEARCH',
          view: targetView,
          search: activeSearchQuery,
          category: activeCatFilter,
          country: activeCountryFilter,
          title:
            detail.title ||
            (targetView === 'BUY_LEADS' || targetView === 'RFQ_HUB'
              ? `"${activeSearchQuery}" — Active Wholesale Buy Leads & Buyer RFQs | Trade Heaven`
              : `"${activeSearchQuery}" Wholesale Suppliers, Products & RFQs | Trade Heaven`),
          subtitle: detail.subtitle
        };
      } else if (detail.type === 'CATEGORY') {
        formattedTarget = {
          type: 'CATEGORY',
          view: (detail.view as ActiveView) || activeView,
          category: activeCatFilter,
          search: activeSearchQuery || undefined,
          country: activeCountryFilter,
          title: detail.title || `${activeCatFilter} Wholesale Suppliers & Products`
        };
      } else {
        formattedTarget = {
          type: activeSearchQuery ? 'SEARCH' : 'PAGE',
          view: (detail.view as ActiveView) || activeView,
          search: activeSearchQuery || undefined,
          category: activeCatFilter,
          country: activeCountryFilter,
          title: detail.title || document.title,
          subtitle: detail.subtitle
        };
      }

      setShareModalConfig({
        isOpen: true,
        target: formattedTarget
      });
    };

    window.addEventListener('tradeheaven_open_share', handleOpenShare);
    return () => window.removeEventListener('tradeheaven_open_share', handleOpenShare);
  }, [activeView, storefrontCompanyId, selectedProduct, selectedRfqForModal, selectedBuyerId, catalogCategory, catalogSearch, products, rfqs]);
  const [contactModalConfig, setContactModalConfig] = useState<{
    isOpen: boolean;
    targetType: 'RFQ' | 'PRODUCT' | 'SUPPLIER' | 'GENERAL';
    targetId?: string;
    targetTitle?: string;
    targetSubtitle?: string;
    contactEmail?: string;
    contactPhone?: string;
    supplierCompany?: string;
    initialQuantity?: number;
    initialPrice?: number;
  }>({
    isOpen: false,
    targetType: 'GENERAL'
  });
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(() => typeof window !== 'undefined' && /^\/(register|login)\/?$/i.test(window.location.pathname));
  const [authModalMode, setAuthModalMode] = useState<'LOGIN' | 'REGISTER' | 'WORK_WITH_US'>(() => typeof window !== 'undefined' && /^\/register\/?$/i.test(window.location.pathname) ? 'REGISTER' : 'LOGIN');
  const [contactBuyerModalRfq, setContactBuyerModalRfq] = useState<RfqRequirement | null>(null);
  const [directChatTarget, setDirectChatTarget] = useState<any>(null);
  const [isDbModalOpen, setIsDbModalOpen] = useState(false);
  const [checkoutData, setCheckoutData] = useState<PaymentCheckoutData | null>(null);
  const [renewalSuccessToast, setRenewalSuccessToast] = useState<{
    orderId: string;
    companyName: string;
    decisionMakerName?: string;
    planTitle: string;
    paymentMethod?: string;
  } | null>(null);

  useEffect(() => {
    if (!renewalSuccessToast) return;
    const timer = setTimeout(() => {
      setRenewalSuccessToast(null);
    }, 9000);
    return () => clearTimeout(timer);
  }, [renewalSuccessToast]);

  const handleOpenRegisterFree = () => {
    setAuthModalMode('REGISTER');
    setIsAuthModalOpen(true);
  };

  useEffect(() => {
    const handleRegisterEvent = () => {
      setAuthModalMode('REGISTER');
      setIsAuthModalOpen(true);
    };
    const handleLoginEvent = () => {
      setAuthModalMode('LOGIN');
      setIsAuthModalOpen(true);
    };
    const handleSearchProductDirectory = (e: Event) => {
      const customEvent = e as CustomEvent<{ query?: string }>;
      const q = customEvent?.detail?.query ?? '';
      setCatalogSearch(q);
      setActiveView('PRODUCT_DIRECTORY');
    };
    const handleSearchRfqLeads = (e: Event) => {
      const customEvent = e as CustomEvent<{ rfq?: RfqRequirement; query?: string }>;
      if (customEvent?.detail?.rfq) {
        setSelectedRfqForModal(customEvent.detail.rfq);
        setSelectedRfqId(customEvent.detail.rfq.id);
      } else {
        setActiveView('BUY_LEADS');
      }
    };
    const handleOpenAuthEvent = (e: Event) => {
      const customEvent = e as CustomEvent<{ mode?: 'LOGIN' | 'REGISTER' }>;
      setAuthModalMode(customEvent?.detail?.mode === 'REGISTER' ? 'REGISTER' : 'LOGIN');
      setIsAuthModalOpen(true);
    };
    const handleVipWithdrawalEvent = (e: Event) => {
      if (!currentUser) {
        setAuthModalMode('LOGIN');
        setIsAuthModalOpen(true);
        return;
      }
      const customEvent = e as CustomEvent<{ balance?: string; balanceFormatted?: string }>;
      if (customEvent?.detail?.balanceFormatted) {
        setVipModalBalance(customEvent.detail.balanceFormatted);
      } else if (customEvent?.detail?.balance) {
        setVipModalBalance(customEvent.detail.balance);
      } else {
        setVipModalBalance('$0.00 USD');
      }
      setIsVipWithdrawalModalOpen(true);
    };
    const handleMembershipUpgradeEvent = (e: Event) => {
      const customEvent = e as CustomEvent<{ rfq?: RfqRequirement }>;
      handleOpenMembershipUpgradeModal(customEvent?.detail?.rfq || undefined);
    };
    const handleOpenContactBuyerEvent = (e: Event) => {
      const customEvent = e as CustomEvent<{ rfq?: RfqRequirement }>;
      if (customEvent?.detail?.rfq) {
        setContactBuyerModalRfq(customEvent.detail.rfq);
      }
    };
    const handleOpenAdminBuyerDeskEvent = () => {
      const isCurrAdmin = Boolean(
        currentUser && (String(currentUser.role || '').toUpperCase() === 'ADMIN' || currentUser.isVerifiedAdmin === true)
      );
      if (isCurrAdmin) {
        setSelectedRfqForModal(null);
        setContactBuyerModalRfq(null);
        setActiveView('SUPPLIER_MESSAGES');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    };
    const handleOpenInboxConversationEvent = () => {
      setSelectedRfqForModal(null);
      setContactBuyerModalRfq(null);
      setActiveView('SUPPLIER_MESSAGES');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    const handleOpenAdminImageInspector = (e: Event) => {
      if (!isAdmin || !isStrictAdminSessionActive()) return;
      const customEvent = e as CustomEvent<AdminImageInspectorRequest>;
      if (!customEvent?.detail?.id) return;
      const req = customEvent.detail;
      saveImageStudioFocusTarget(req);

      // Clear any open product/RFQ/inspector modals so the admin lands cleanly on Admin Image Correction Studio
      pendingDeepLinkProductIdRef.current = null;
      pendingDeepLinkRfqIdRef.current = null;
      setActiveAdminImageInspector(null);
      setSelectedProduct(null);
      setSelectedRfqForModal(null);
      setSelectedRfqId(null);
      setContactBuyerModalRfq(null);

      if (typeof window !== 'undefined') {
        try {
          const url = new URL(window.location.href);
          url.pathname = '/';
          url.searchParams.set('view', 'CLIENT_ADMIN');
          url.searchParams.set('tab', 'PRODUCT_IMAGE_SYSTEM');
          url.searchParams.delete('product');
          url.searchParams.delete('productId');
          url.searchParams.delete('rfq');
          url.searchParams.delete('rfqId');
          url.searchParams.delete('lead');
          window.history.replaceState({ view: 'CLIENT_ADMIN' }, '', url.toString());
        } catch {}
      }

      setActiveView('CLIENT_ADMIN');
      window.dispatchEvent(
        new CustomEvent('tradeheaven_admin_switch_tab', { detail: { tab: 'PRODUCT_IMAGE_SYSTEM' } })
      );
      window.dispatchEvent(new CustomEvent(FOCUS_IMAGE_STUDIO_ITEM_EVENT, { detail: req }));
    };
    window.addEventListener('tradeheaven_open_register', handleRegisterEvent);
    window.addEventListener('tradeheaven_open_login', handleLoginEvent);
    window.addEventListener('tradeheaven_open_auth', handleOpenAuthEvent);
    window.addEventListener('tradeheaven_search_product_directory', handleSearchProductDirectory);
    window.addEventListener('tradeheaven_search_rfq_leads', handleSearchRfqLeads);
    window.addEventListener('tradeheaven_open_vip_withdrawal_modal', handleVipWithdrawalEvent);
    window.addEventListener('tradeheaven_open_membership_upgrade_modal', handleMembershipUpgradeEvent);
    window.addEventListener('tradeheaven_open_contact_buyer', handleOpenContactBuyerEvent);
    window.addEventListener('tradeheaven_open_admin_buyer_desk', handleOpenAdminBuyerDeskEvent);
    window.addEventListener('tradeheaven_open_inbox_conversation', handleOpenInboxConversationEvent);
    window.addEventListener(OPEN_ADMIN_IMAGE_INSPECTOR_EVENT, handleOpenAdminImageInspector);
    return () => {
      window.removeEventListener('tradeheaven_open_register', handleRegisterEvent);
      window.removeEventListener('tradeheaven_open_login', handleLoginEvent);
      window.removeEventListener('tradeheaven_open_auth', handleOpenAuthEvent);
      window.removeEventListener('tradeheaven_search_product_directory', handleSearchProductDirectory);
      window.removeEventListener('tradeheaven_search_rfq_leads', handleSearchRfqLeads);
      window.removeEventListener('tradeheaven_open_vip_withdrawal_modal', handleVipWithdrawalEvent);
      window.removeEventListener('tradeheaven_open_membership_upgrade_modal', handleMembershipUpgradeEvent);
      window.removeEventListener('tradeheaven_open_contact_buyer', handleOpenContactBuyerEvent);
      window.removeEventListener('tradeheaven_open_admin_buyer_desk', handleOpenAdminBuyerDeskEvent);
      window.removeEventListener('tradeheaven_open_inbox_conversation', handleOpenInboxConversationEvent);
      window.removeEventListener(OPEN_ADMIN_IMAGE_INSPECTOR_EVENT, handleOpenAdminImageInspector);
    };
  }, [currentUser, isAdmin]);

  // Exponential backoff helper to prevent application crashes when backend/database is slow to respond
  const fetchWithRetry = async <T,>(
    fn: () => Promise<T>,
    retries: number = 3,
    delay: number = 1000,
    backoffFactor: number = 2
  ): Promise<T> => {
    try {
      const result = await fn();
      if (!result || (Array.isArray(result) && result.length === 0)) {
        throw new Error('Empty response or empty dataset returned.');
      }
      return result;
    } catch (error) {
      if (retries <= 0) {
        throw error;
      }
      console.warn(`[API Failsafe] Request failed. Retrying in ${delay}ms... (Remaining attempts: ${retries})`, error);
      await new Promise(resolve => setTimeout(resolve, delay));
      return fetchWithRetry(fn, retries - 1, delay * backoffFactor, backoffFactor);
    }
  };

  // Fetch live RFQs from BigRock PHP API non-blocking in background
  const fetchRFQs = async (limit?: number) => {
    try {
      const loadedRfqs = await apiClient.getRfqs(limit && limit > 0 ? { limit } : undefined);
      if (!limit) {
        fullRfqsLoadedRef.current = true;
      }
      const extraLoaded = Array.isArray(loadedRfqs) ? loadedRfqs : [];
      const deletedRfqSet = getDeletedRfqIdsSet();
      if (extraLoaded.length === 0 && deletedRfqSet.size === 0) {
        return;
      }
      const isRfqActive = (r: RfqRequirement | null | undefined) => {
        if (!r || !r.id) return false;
        const rid = String(r.id).trim();
        const stripped = rid.replace(/^rfq-/i, '');
        return !deletedRfqSet.has(rid) && !deletedRfqSet.has(stripped) && !deletedRfqSet.has(`rfq-${stripped}`);
      };
      setRfqs(prev => {
        const merged = sortRfqsRealFirst(
          mergeRfqLists(mergeRfqLists(getCatalogRfqs(), prev), extraLoaded).filter(isRfqActive)
        );
        if (merged.length === prev.length && merged[0]?.id === prev[0]?.id && extraLoaded.length === 0) {
          return prev;
        }
        setSelectedRfqId(currId => (currId && merged.some(r => r.id === currId)) ? currId : (merged[0]?.id || null));
        return merged as any;
      });
    } catch (err) {}
  };

  // Fetch live Products/Listings non-blocking in background without causing unnecessary full-tree re-renders
  const fetchProducts = async (forceFresh: boolean = false, preserveProduct?: Product, skipFullCatalog: boolean = false) => {
    try {
      const prods = await api.getProducts({ forceFresh, skipFullCatalog });
      if (Array.isArray(prods) && prods.length > 0) {
        const mergedIncoming =
          preserveProduct && preserveProduct.id && !prods.some(p => p.id === preserveProduct.id)
            ? [preserveProduct, ...prods]
            : prods;
        setProducts(prev => {
          const nextList = productImageManagerService.sortProductsLatestUploadedFirst(
            productImageManagerService.applyOverridesToProductList(mergedIncoming)
          );
          if (prev.length === nextList.length) {
            let unchanged = true;
            for (let i = 0; i < prev.length; i++) {
              if (
                prev[i].id !== nextList[i].id ||
                prev[i].images?.[0] !== nextList[i].images?.[0] ||
                prev[i].imageUpdatedAt !== nextList[i].imageUpdatedAt ||
                prev[i].updatedAt !== nextList[i].updatedAt
              ) {
                unchanged = false;
                break;
              }
            }
            if (unchanged) return prev;
          }
          return nextList;
        });
      }
    } catch (err) {}
  };

  // 1. Fetch live data & vendor profiles in parallel without sequential waterfall
  const needsFullCatalogAtBoot =
    activeView !== 'HOMEPAGE' ||
    Boolean(
      selectedProduct ||
        storefrontCompanyId ||
        selectedRfqForModal ||
        pendingDeepLinkProductIdRef.current ||
        pendingDeepLinkRfqIdRef.current
    );

  const initializeData = async () => {
    if (needsFullCatalogAtBoot) {
      void loadFullCatalogData();
    }
    await Promise.allSettled([
      fetchProducts(false, undefined, !needsFullCatalogAtBoot),
      fetchRFQs(80)
    ]);
  };

  // Async Initialization on Mount with instant non-blocking background hydration
  useEffect(() => {
    if (typeof window !== 'undefined') {
      (window as any).__TRADEHEAVEN_PREFETCHED_CATEGORIES = CATEGORIES_TREE;
      (window as any).__TRADEHEAVEN_PREFETCHED_COUNTRIES = getLiteCountriesList();
    }

    let isMounted = true;
    const applyOverridesIfChanged = (prevList: Product[]): Product[] => {
      const nextList = productImageManagerService.sortProductsLatestUploadedFirst(
        productImageManagerService.applyOverridesToProductList(prevList)
      );
      let changed = nextList.length !== prevList.length;
      if (!changed) {
        for (let i = 0; i < prevList.length; i++) {
          const p = prevList[i];
          const n = nextList[i];
          if (
            p.id !== n.id ||
            p.images?.[0] !== n.images?.[0] ||
            (p.images?.length || 0) !== (n.images?.length || 0) ||
            p.imageUpdatedAt !== n.imageUpdatedAt ||
            p.updatedAt !== n.updatedAt
          ) {
            changed = true;
            break;
          }
        }
      }
      return changed ? nextList : prevList;
    };

    const applyRfqOverridesIfChanged = (prevList: RfqRequirement[]): RfqRequirement[] => {
      let changed = false;
      const nextList = prevList.map(r => {
        const currentImg = (r as any).image || (r as any).imageUrl || (r as any).images?.[0];
        const resolved = productImageManagerService.resolveImageSrc({
          src: currentImg,
          productId: r.id,
          productTitle: r.productName,
          category: r.category
        });
        if (resolved && resolved !== currentImg) {
          changed = true;
          return { ...r, image: resolved, imageUrl: resolved, images: [resolved] } as RfqRequirement;
        }
        return r;
      });
      return changed ? nextList : prevList;
    };

    const runImageHydration = () =>
      productImageManagerService.ensureHydrated().then(() => {
        if (isMounted) {
          setProducts(prev => applyOverridesIfChanged(prev));
          setRfqs(prev => applyRfqOverridesIfChanged(prev));
          setSelectedProduct(prev => {
            if (!prev) return null;
            const [updated] = productImageManagerService.applyOverridesToProductList([prev]);
            if (updated && updated.images?.[0] !== prev.images?.[0]) {
              return updated;
            }
            return prev;
          });
          setSelectedRfqForModal(prev => {
            if (!prev) return null;
            const [updated] = applyRfqOverridesIfChanged([prev]);
            return updated || prev;
          });
        }
      });

    const hydrationPromise = runImageHydration();
    // Kick off full catalog hydration non-blockingly right after first paint (parallel to API fetches)
    // so it doesn't stall initial boot yet replaces the lightweight seed within ~1-2s instead of 6-8s.
    const fullCatalogKickTimer = !needsFullCatalogAtBoot
      ? window.setTimeout(() => {
          if (!isMounted) return;
          const conn = (navigator as any).connection;
          if (conn?.saveData || /^(slow-2g|2g|3g)$/.test(String(conn?.effectiveType || ''))) return;
          const idle = (window as any).requestIdleCallback as ((cb: () => void, opts?: any) => void) | undefined;
          if (idle) idle(() => { if (isMounted) void loadFullCatalogData(); }, { timeout: 4000 });
          else void loadFullCatalogData();
        }, 1500)
      : null;
    const loadingFailsafeTimer = window.setTimeout(() => {
      if (isMounted) {
        setIsLoadingInitialData(false);
        setIsAppInitialized(true);
      }
    }, 1500);

    Promise.allSettled([initializeData(), hydrationPromise]).finally(() => {
      window.clearTimeout(loadingFailsafeTimer);
      if (isMounted) {
        setIsLoadingInitialData(false);
        setIsAppInitialized(true);
        startWholeSiteBackgroundPreload({
          isAdmin: Boolean(isAdmin),
          getSeedImageUrls: () => {
            const urls: Array<string | undefined | null> = [];
            try {
              for (const p of getCatalogProducts().slice(0, 24)) {
                if (p?.images?.[0]) urls.push(p.images[0]);
              }
              for (const r of getCatalogRfqs().slice(0, 16)) {
                const img = (r as any)?.image_url || (r as any)?.image || (r as any)?.images?.[0];
                if (img) urls.push(img);
              }
              for (const c of getCatalogCompanies().slice(0, 12)) {
                if ((c as any)?.logoUrl) urls.push((c as any).logoUrl);
              }
            } catch {}
            return urls;
          }
        });
        window.setTimeout(() => {
          if (!isMounted) return;
          if (!fullRfqsLoadedRef.current) {
            fullRfqsLoadedRef.current = true;
            void fetchRFQs();
          }
        }, 4000);
      }
    });

    const handleRfqRefresh = () => {
      fetchRFQs();
    };
    let pendingImageUpdateTimer: number | null = null;
    const applyProductImagesUpdatedNow = () => {
      if (!isMounted) return;
      setProducts(prev => applyOverridesIfChanged(prev));
      setRfqs(prev => applyRfqOverridesIfChanged(prev));
      setSelectedProduct(prev => {
        if (!prev) return null;
        const [updated] = productImageManagerService.applyOverridesToProductList([prev]);
        return updated && updated.images?.[0] !== prev.images?.[0] ? updated : prev;
      });
      setSelectedRfqForModal(prev => {
        if (!prev) return null;
        const [updated] = applyRfqOverridesIfChanged([prev]);
        return updated || prev;
      });
    };
    const handleProductImagesUpdated = () => {
      if (pendingImageUpdateTimer !== null) {
        window.clearTimeout(pendingImageUpdateTimer);
      }
      pendingImageUpdateTimer = window.setTimeout(() => {
        pendingImageUpdateTimer = null;
        applyProductImagesUpdatedNow();
      }, 24);
    };
    const handleProductsUpdated = (e: Event) => {
      const detail = (e as CustomEvent)?.detail;
      const deletedId = detail?.deletedId;
      if (deletedId) {
        setProducts(prev => prev.filter(p => p.id !== deletedId));
        setSelectedProduct(prev => (prev && prev.id === deletedId ? null : prev));
      }
      let addedProd: Product | undefined;
      if (detail?.product && detail.product.id) {
        addedProd = detail.product as Product;
        setProducts(prev =>
          productImageManagerService.sortProductsLatestUploadedFirst(
            productImageManagerService.applyOverridesToProductList([
              addedProd!,
              ...prev.filter(p => p.id !== addedProd!.id)
            ])
          )
        );
      }
      if (detail?.deletedId || detail?.product || detail?.forceFetch) {
        fetchProducts(true, addedProd);
      } else {
        handleProductImagesUpdated();
      }
    };
    const handleFullCatalogLoaded = () => {
      if (!isMounted) return;
      setCatalogLoadedRev(r => r + 1);
      if (typeof window !== 'undefined') {
        const companyMatch = window.location.pathname.match(/^\/company\/([^/]+)\/?$/i);
        if (companyMatch && companyMatch[1]) {
          let slugToken = companyMatch[1];
          try {
            slugToken = decodeURIComponent(slugToken);
          } catch {}
          const resolvedId = resolveSupplierId(slugToken);
          if (resolvedId) {
            setStorefrontCompanyId(prev => (prev === resolvedId ? prev : resolvedId));
          }
        } else {
          setStorefrontCompanyId(prev => (prev ? (resolveSupplierId(prev) || prev) : prev));
        }
      }
      const deletedSet = getDeletedProductIdsSet();
      const catalogProds = getCatalogProducts().filter(
        p => p && p.id && !deletedSet.has(String(p.id)) && !deletedSet.has(String(p.id).replace(/^prod-db-/, ''))
      );
      if (catalogProds.length > 0) {
        setProducts(prev => {
          const byId = new Map<string, Product>();
          prev.forEach(p => {
            if (p && p.id) byId.set(p.id, p);
          });
          catalogProds.forEach(cp => {
            if (cp && cp.id && !byId.has(cp.id)) {
              byId.set(cp.id, cp);
            }
          });
          return applyOverridesIfChanged(Array.from(byId.values()));
        });
      }
      const deletedRfqSet = getDeletedRfqIdsSet();
      const catalogRfqs = getCatalogRfqs().filter(r => {
        if (!r || !r.id) return false;
        const rid = String(r.id).trim();
        const stripped = rid.replace(/^rfq-/i, '');
        return !deletedRfqSet.has(rid) && !deletedRfqSet.has(stripped) && !deletedRfqSet.has(`rfq-${stripped}`);
      });
      if (catalogRfqs.length > 0) {
        setRfqs(prev => {
          const merged = sortRfqsRealFirst(mergeRfqLists(catalogRfqs, prev));
          setSelectedRfqId(currId => (currId && merged.some(r => r.id === currId)) ? currId : (merged[0]?.id || null));
          return merged as any;
        });
      }
      const warmUrls: Array<string | undefined | null> = [];
      for (const p of catalogProds.slice(0, 24)) {
        if (p?.images?.[0]) warmUrls.push(p.images[0]);
      }
      for (const r of catalogRfqs.slice(0, 16)) {
        const img = (r as any)?.image_url || (r as any)?.image || (r as any)?.images?.[0];
        if (img) warmUrls.push(img);
      }
      for (const c of getCatalogCompanies().slice(0, 12)) {
        if ((c as any)?.logoUrl) warmUrls.push((c as any).logoUrl);
      }
      if (warmUrls.length > 0) {
        enqueueBackgroundImagePreload(warmUrls, 12);
      }
      if (isAdmin) {
        startAdminBackgroundPreload();
      }
    };

    window.addEventListener(FULL_CATALOG_LOADED_EVENT, handleFullCatalogLoaded);
    window.addEventListener('tradeheaven_rfq_created', handleRfqRefresh);
    window.addEventListener('tradeheaven_rfqs_updated', handleRfqRefresh);
    window.addEventListener('tradeheaven_product_image_saved', handleProductImagesUpdated);
    window.addEventListener('tradeheaven_product_images_updated', handleProductImagesUpdated);
    window.addEventListener('tradeheaven_products_updated', handleProductsUpdated);
    return () => {
      isMounted = false;
      if (fullCatalogKickTimer !== null) {
        window.clearTimeout(fullCatalogKickTimer);
      }
      if (pendingImageUpdateTimer !== null) {
        window.clearTimeout(pendingImageUpdateTimer);
      }
      window.removeEventListener(FULL_CATALOG_LOADED_EVENT, handleFullCatalogLoaded);
      window.removeEventListener('tradeheaven_rfq_created', handleRfqRefresh);
      window.removeEventListener('tradeheaven_rfqs_updated', handleRfqRefresh);
      window.removeEventListener('tradeheaven_product_image_saved', handleProductImagesUpdated);
      window.removeEventListener('tradeheaven_product_images_updated', handleProductImagesUpdated);
      window.removeEventListener('tradeheaven_products_updated', handleProductsUpdated);
    };
  }, []);

  // Global listener for cross-component navigation events
  useEffect(() => {
    const handleGlobalNav = (e: Event) => {
      const customEvent = e as CustomEvent<string>;
      if (customEvent?.detail) {
        handleNavigate(customEvent.detail);
      }
    };
    window.addEventListener('tradeheaven_navigate', handleGlobalNav);
    return () => {
      window.removeEventListener('tradeheaven_navigate', handleGlobalNav);
    };
  }, []);

  // Direct live-location jump from Admin Whole-Site Image Studio
  useEffect(() => {
    const handleOpenLiveLocation = (e: Event) => {
      const detail = (e as CustomEvent<{
        recordId: string;
        recordType: string;
        routeView?: ActiveView;
        fieldPath?: string;
        preferHomepageCard?: boolean;
      }>)?.detail;
      if (!detail) return;
      const { recordId, recordType, routeView, fieldPath, preferHomepageCard } = detail;

      if (recordType === 'PRODUCT') {
        const found = resolveProduct(recordId, products);
        if (preferHomepageCard) {
          setSelectedProduct(null);
          setSelectedRfqForModal(null);
          setActiveView('HOMEPAGE');
          window.setTimeout(() => {
            const el = document.getElementById(`featured-product-card-${recordId}`);
            if (el) {
              el.scrollIntoView({ behavior: 'smooth', block: 'center' });
              el.classList.add('ring-2', 'ring-[#EA580C]', 'ring-offset-2');
              window.setTimeout(() => el.classList.remove('ring-2', 'ring-[#EA580C]', 'ring-offset-2'), 3200);
            } else if (found) {
              setActiveView('PRODUCT_DIRECTORY');
              setSelectedProduct(found);
            }
          }, 300);
        } else {
          setSelectedRfqForModal(null);
          setActiveView('PRODUCT_DIRECTORY');
          if (found) setSelectedProduct(found);
        }
        return;
      }

      if (recordType === 'RFQ') {
        const foundRfq = resolveRfq(recordId, rfqs);
        setSelectedProduct(null);
        setActiveView('BUY_LEADS');
        if (foundRfq) {
          setSelectedRfqForModal(foundRfq);
        }
        return;
      }

      if (recordType === 'CATEGORY') {
        setSelectedProduct(null);
        setSelectedRfqForModal(null);
        setActiveView('HOMEPAGE');
        window.setTimeout(() => {
          const el =
            document.getElementById(`category-card-${recordId}`) ||
            document.getElementById('category-mega-menu');
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
            el.classList.add('ring-2', 'ring-[#EA580C]', 'ring-offset-2');
            window.setTimeout(() => el.classList.remove('ring-2', 'ring-[#EA580C]', 'ring-offset-2'), 3200);
          }
        }, 300);
        return;
      }

      setSelectedProduct(null);
      setSelectedRfqForModal(null);
      const targetView: ActiveView = routeView || 'HOMEPAGE';
      setActiveView(targetView);
      window.setTimeout(() => {
        if (fieldPath === 'homepage.onboardingBannerImage') {
          const el =
            document.querySelector('[data-cms-key="homepage.onboardingBannerImage"]') ||
            document.getElementById('onboarding-banner-section');
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
            return;
          }
        }
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }, 280);
    };
    window.addEventListener('tradeheaven_open_live_image_location', handleOpenLiveLocation);
    return () => {
      window.removeEventListener('tradeheaven_open_live_image_location', handleOpenLiveLocation);
    };
  }, [products, rfqs]);

  // Guard against unauthenticated or non-admin visitors accessing admin views directly
  useEffect(() => {
    const adminViews: ActiveView[] = [
      'CLIENT_ADMIN',
      'PLAN_PRICING_ADMIN',
      'CMS_MANAGEMENT',
      'BULK_ENTITY_CRM',
      'PRODUCT_IMAGE_ADMIN',
      'RENEWAL_INSIGHTS',
      'RENEWAL_EMAIL_EDITOR',
      'MAIL_DELIVERY_HISTORY'
    ];
    if (adminViews.includes(activeView) && (!currentUser || !isAdmin)) {
      setActiveView('HOMEPAGE');
      if (typeof window !== 'undefined') {
        const url = new URL(window.location.href);
        if (url.searchParams.has('view')) {
          url.searchParams.delete('view');
          window.history.replaceState({}, '', url.toString());
        }
      }
      return;
    }
    if (currentUser?.token) {
      fetch('/api/v1/auth/heartbeat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${currentUser.token}`
        },
        body: JSON.stringify({
          currentView: activeView,
          lastAction: `Navigated to ${activeView}`,
          isPassivePing: false
        })
      }).catch(() => {});
    }
  }, [activeView, currentUser, isAdmin]);

  // Keep live user presence active every 45s, capture real portal actions, and auto-expire after 30m of inactivity
  useEffect(() => {
    if (!currentUser?.token) return;
    const INACTIVITY_LIMIT_MS = 30 * 60 * 1000;
    let lastInteractionPingMs = 0;
    let lastClientActivityMs = Date.now();
    let hasExpiredLocally = false;

    const triggerInactivityLogout = () => {
      if (hasExpiredLocally) return;
      hasExpiredLocally = true;
      logout();
    };

    const sendHeartbeat = async (options?: { isPassivePing?: boolean; lastAction?: string }) => {
      if (hasExpiredLocally) return;
      if (Date.now() - lastClientActivityMs >= INACTIVITY_LIMIT_MS) {
        triggerInactivityLogout();
        return;
      }
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      try {
        const res = await fetch('/api/v1/auth/heartbeat', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${currentUser.token}`
          },
          body: JSON.stringify({
            currentView: activeView,
            ...(options?.lastAction ? { lastAction: options.lastAction } : {}),
            isPassivePing: Boolean(options?.isPassivePing)
          })
        });
        if (res.status === 401) {
          const data = await res.json().catch(() => null);
          if (data?.expired || data?.revoked) {
            triggerInactivityLogout();
          }
        }
      } catch {
        // Ignore transient offline network states
      }
    };

    const intervalId = window.setInterval(() => {
      if (Date.now() - lastClientActivityMs >= INACTIVITY_LIMIT_MS) {
        triggerInactivityLogout();
      } else if (document.visibilityState === 'visible') {
        void sendHeartbeat({ isPassivePing: true });
      }
    }, 30000);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        if (Date.now() - lastClientActivityMs >= INACTIVITY_LIMIT_MS) {
          triggerInactivityLogout();
        } else {
          void sendHeartbeat({ isPassivePing: true });
        }
      }
    };

    const handleUserAction = (e: Event) => {
      const now = Date.now();
      lastClientActivityMs = now;
      if (now - lastInteractionPingMs < 15000) return;

      let actionLabel = `Active on ${activeView}`;
      if (e.type === 'click') {
        const target = e.target as HTMLElement | null;
        const btnOrLink = target?.closest('button, a, input, select');
        if (!btnOrLink) return;
        const rawLabel = (
          btnOrLink.getAttribute('aria-label') ||
          btnOrLink.textContent ||
          ''
        )
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 48);
        if (rawLabel) actionLabel = `Interacted: ${rawLabel}`;
      } else if (e.type === 'keydown') {
        actionLabel = `Typing on ${activeView}`;
      }

      lastInteractionPingMs = now;
      void sendHeartbeat({ isPassivePing: false, lastAction: actionLabel });
    };

    document.addEventListener('visibilitychange', handleVisibility);
    document.addEventListener('click', handleUserAction, { capture: true, passive: true });
    document.addEventListener('keydown', handleUserAction, { capture: true, passive: true });
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
      document.removeEventListener('click', handleUserAction, { capture: true });
      document.removeEventListener('keydown', handleUserAction, { capture: true });
    };
  }, [activeView, currentUser, logout]);

  // Dynamic SEO, OpenGraph & Meta Tags based on active view, selected product, and dynamic hero placeholder
  useEffect(() => {
    // Check if target product is specified via selectedProduct state or URL query
    let targetProduct: Product | null = selectedProduct;
    if (!targetProduct && typeof window !== 'undefined') {
      try {
        const params = new URLSearchParams(window.location.search);
        const viewParam = (params.get('view') || '').toUpperCase();
        const urlProdId =
          params.get('productId') ||
          params.get('product') ||
          (viewParam === 'PRODUCT_DETAIL' ? params.get('id') : null);
        if (urlProdId && products.length > 0) {
          targetProduct = products.find(p => p.id === urlProdId) || null;
        }
      } catch {
        targetProduct = null;
      }
    }

    let title = 'Trade Heaven | Global B2B Wholesale Marketplace';
    let description = 'Connect with global suppliers, compare RFQs with clear provenance labels, and review wholesale deals on Trade Heaven\'s B2B platform.';
    let keywords = 'Trade Heaven, TradeHeaven, global B2B marketplace, international wholesale platform, factory manufacturers, direct factory sourcing, cross border trade portal, buy wholesale direct from factory, international exporter directory, global B2B procurement platform, verification-backed trade assurance, bulk purchase import export, global vendors';
    let canonical = 'https://tradeheaven.net';
    let ogType = 'website';
    let ogImage = '';
    let ogImageWidth = '1200';
    let ogImageHeight = '630';
    let ogImageAlt = 'Trade Heaven - Global B2B Marketplace';
    const isProductPage = Boolean(targetProduct);

    // Dynamic hero image placeholder utilizing optimized 1.91:1 / 16:9 aspect ratios and blur-up loading effects
    const dynamicHeroImage = getDynamicHeroImageForView(activeView, siteContent, '1.91:1', 1200, 80);
    ogImage = toCanonicalTradeHeavenAssetUrl(dynamicHeroImage.url) || 'https://tradeheaven.net/og-image.png';
    ogImageAlt = dynamicHeroImage.alt;
    ogImageWidth = String(dynamicHeroImage.width);
    ogImageHeight = String(dynamicHeroImage.height);

    if (targetProduct) {
      const priceVal = targetProduct.fobPriceUsd || (targetProduct.priceTiers && targetProduct.priceTiers[0]?.priceUsd) || 0;
      const priceText = priceVal > 0 ? `$${priceVal}` : 'Factory Direct';
      const moqText = `${targetProduct.moq || targetProduct.minOrderQuantity || 100} ${targetProduct.moqUnit || 'units'}`;
      const cleanDesc = targetProduct.description 
        ? targetProduct.description.slice(0, 160).trim() 
        : `Buy ${targetProduct.title} wholesale at direct manufacturing rates.`;
      
      title = `${targetProduct.title} - Wholesale ${targetProduct.category} | Trade Heaven`;
      description = `${cleanDesc} Supplier ${targetProduct.supplierName} (${targetProduct.supplierCountry}); check the listing provenance and verification badge before ordering. MOQ: ${moqText}. FOB: ${priceText}.`;
      keywords = [
        targetProduct.title,
        `wholesale ${targetProduct.category}`,
        targetProduct.subCategory ? `bulk ${targetProduct.subCategory}` : '',
        `${targetProduct.supplierCountry} manufacturers`,
        `factory direct ${targetProduct.title}`,
        `custom OEM ${targetProduct.title}`,
        `buy ${targetProduct.title} in bulk`,
        `${targetProduct.title} supplier MOQ ${targetProduct.moq || 100}`,
        `${targetProduct.supplierName} supplier`,
        'international B2B sourcing',
        'export container pricing',
        'FOB wholesale rates',
        'trade assurance information',
        'Trade Heaven'
      ].filter(Boolean).join(', ');
      canonical = `https://tradeheaven.net/?product=${encodeURIComponent(targetProduct.id)}`;
      ogType = 'product';

      if (targetProduct.images && targetProduct.images.length > 0 && targetProduct.images[0]) {
        ogImage = toCanonicalTradeHeavenAssetUrl(targetProduct.images[0]) || ogImage;
        ogImageAlt = `${targetProduct.title} - ${targetProduct.supplierName} | Trade Heaven`;
        ogImageWidth = '800';
        ogImageHeight = '800';
      }
    } else if (storefrontCompanyId) {
      const supProfile = getCatalogDetailedVendorProfiles()[storefrontCompanyId];
      const supCompany = getCatalogCompanies().find(c => c.id === storefrontCompanyId);
      if (!supCompany && !supProfile) {
        return;
      }
      const cName = supCompany?.companyName || supProfile?.companyName || 'Global Supplier';
      const seoMeta = buildCompanySeoMetadata(
        {
          id: storefrontCompanyId,
          slug: supCompany?.slug || supProfile?.slug,
          companyName: cName,
          country: supCompany?.country || supProfile?.country || 'Global',
          city: (supProfile as any)?.city || (supCompany as any)?.city || '',
          businessType: supProfile?.businessType || supCompany?.businessType,
          primaryCategory: supProfile?.primaryCategory || supCompany?.primaryCategory,
          categories: supProfile?.categories || supCompany?.categories,
          logoUrl: supProfile?.logoUrl || supCompany?.logoUrl,
          bannerUrl: supProfile?.bannerUrl || supCompany?.bannerUrl
        },
        products
      );
      const curPathNow = typeof window !== 'undefined' ? window.location.pathname : '';
      const isProductsSub = /^\/company\/[^/]+\/products\/?$/i.test(curPathNow);
      const isVerifySub = activeView === 'VERIFY_COMPANY' || /^\/verify\/[^/]+\/?$/i.test(curPathNow);
      title = isProductsSub
        ? fitSeoTitle(`${cName} Products & Catalog`, ' | Trade Heaven', 60)
        : isVerifySub
          ? fitSeoTitle(`Verify ${cName} KYB Status`, ' | Trade Heaven', 60)
          : seoMeta.title;
      description = seoMeta.description;
      canonical = isProductsSub
        ? `https://tradeheaven.net/company/${seoMeta.slug}/products`
        : isVerifySub
          ? `https://tradeheaven.net/verify/${seoMeta.slug}`
          : seoMeta.canonicalUrl;
      ogImage = `https://tradeheaven.net/og-card.php?type=${isProductsSub ? 'products' : isVerifySub ? 'verify' : 'company'}&slug=${encodeURIComponent(seoMeta.slug)}`;
      ogImageAlt = `${cName} Storefront | Trade Heaven`;
    } else if (selectedRfqForModal) {
      const rfqPathMatch = typeof window !== 'undefined' ? window.location.pathname.match(/^\/rfq\/[^/]+\/?$/i) : null;
      const rfqSlug = String((selectedRfqForModal as any).slug || '').trim() || selectedRfqForModal.id;
      title = `${selectedRfqForModal.productName} — Active Buyer RFQ | Trade Heaven`;
      description = `B2B sourcing requirement (${selectedRfqForModal.buyerCountry}); check the RFQ provenance label before quoting. Target Qty: ${selectedRfqForModal.targetQuantity} ${selectedRfqForModal.quantityUnit}.`;
      canonical = rfqPathMatch
        ? `https://tradeheaven.net${window.location.pathname.replace(/\/+$/, '')}`
        : `https://tradeheaven.net/rfq/${encodeURIComponent(rfqSlug)}`;
      const rfqRawImg =
        (selectedRfqForModal as any).image ||
        (selectedRfqForModal as any).imageUrl ||
        (selectedRfqForModal as any).images?.[0];
      if (rfqRawImg) {
        ogImage = toCanonicalTradeHeavenAssetUrl(rfqRawImg) || ogImage;
        ogImageAlt = `${selectedRfqForModal.productName} — Buyer RFQ on Trade Heaven`;
      }
    } else if (
      typeof window !== 'undefined' &&
      /^\/(?:suppliers\/[^/]+\/[^/]+|rfq(?:\/[^/]+(?:\/[^/]+)?)?|category\/[^/]+|product\/[^/]+)\/?$/i.test(
        window.location.pathname
      )
    ) {
      const cleanPath = window.location.pathname.replace(/\/+$/, '') || '/';
      canonical = `https://tradeheaven.net${cleanPath}`;
    } else {
      switch (activeView) {
        case 'HOMEPAGE':
        case 'LANDING_PAGE':
        case 'MARKETPLACE_HOME':
          title = 'Trade Heaven - Global B2B Wholesale Marketplace & Exporter Hub';
          description = 'Trade Heaven is the global B2B wholesale marketplace connecting manufacturers and importers, with verification badges shown only where documents have been reviewed.';
          keywords = 'Trade Heaven, TradeHeaven, global B2B marketplace, US wholesale suppliers, factory manufacturers, cross border trade portal, bank-to-bank trade settlement, SWIFT MT103 DLC';
          canonical = 'https://tradeheaven.net/';
          break;
        case 'PRODUCT_DIRECTORY': {
          const curPath = typeof window !== 'undefined' ? window.location.pathname : '';
          const matchedHub = findCommodityHubByPath(curPath);
          if (matchedHub) {
            title = matchedHub.title;
            description = matchedHub.metaDescription;
            keywords = `${matchedHub.shortLabel}, HS ${matchedHub.hsCode}, ${matchedHub.matchKeywords.join(', ')}, FOB, CIF, Trade Heaven`;
            canonical = `https://tradeheaven.net${matchedHub.path}`;
            break;
          }
          if (isCombinedEn590HubPath(curPath)) {
            title = 'EN590 Diesel 10ppm, Jet Fuel A1 & ICUMSA 45 Sugar Suppliers | Trade Heaven';
            description = 'Compare bulk suppliers, FOB/CIF specs, HS codes, and active RFQs for EN590 10ppm Diesel, Jet Fuel A1, and ICUMSA 45 Refined Sugar on Trade Heaven.';
            keywords = 'EN590 diesel 10ppm, Jet Fuel A1, ICUMSA 45 sugar, bulk commodities FOB CIF, Trade Heaven';
            canonical = `https://tradeheaven.net${COMBINED_EN590_HUB_PATH}`;
            break;
          }
          const dynHub = curPath.match(/^\/hub\/([^/]+)\/?$/i);
          if (dynHub?.[1]) {
            const slug = decodeURIComponent(dynHub[1]);
            const label = slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
            title = `${label} Wholesale Suppliers & Specs | Trade Heaven`;
            description = `Source ${label} wholesale suppliers, export specifications, and buyer RFQs with provenance labels on Trade Heaven.`;
            keywords = `${label} wholesale, ${label} suppliers, bulk ${label}, Trade Heaven`;
            canonical = `https://tradeheaven.net/hub/${encodeURIComponent(slug)}`;
            break;
          }
          const activeDirCat = catalogCategory && catalogCategory !== 'ALL' ? catalogCategory.trim() : '';
          const ssrMeta = (typeof window !== 'undefined' ? (window as any).__TH_SSR_ROUTE__ : null) as {
            status?: number;
            title?: string;
            canonical?: string;
          } | null;
          if (activeDirCat) {
            const catSlug = activeDirCat.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
            title = `Wholesale ${activeDirCat} Suppliers | Trade Heaven`;
            description = `Source bulk ${activeDirCat} wholesale on Trade Heaven (tradeheaven.net). Compare FOB prices, MOQs, provenance and verification badges.`;
            keywords = `${activeDirCat} wholesale, bulk ${activeDirCat} suppliers, ${activeDirCat} manufacturers, B2B ${activeDirCat} exporters, Trade Heaven, tradeheaven.net`;
            canonical = `https://tradeheaven.net/category/${encodeURIComponent(catSlug)}`;
          } else if (
            ssrMeta &&
            ssrMeta.status === 200 &&
            ssrMeta.canonical &&
            /^\/(?:commodities\/|hub\/|category\/|suppliers\/[^/]+\/|product\/)/i.test(curPath)
          ) {
            if (ssrMeta.title) title = ssrMeta.title;
            canonical = ssrMeta.canonical;
          } else {
            title = 'Global Wholesale Products Directory | Trade Heaven';
            description = 'Browse wholesale products from international manufacturers; Compare FOB pricing, MOQ requirements, and Incoterms across core B2B categories.';
            keywords = 'wholesale product catalog, bulk industrial supplies, factory direct products, B2B wholesale marketplace, container load wholesale pricing, Trade Heaven';
            canonical = 'https://tradeheaven.net/shop';
          }
          break;
        }
        case 'RFQ_HUB':
          title = 'Active B2B Buy Leads & RFQs (<60 Days) | Trade Heaven';
          description = 'Access current commercial Request for Quotations (RFQs) and wholesale buy orders from global importers with transparent MOQ, destination port, and Incoterms.';
          keywords = 'live B2B RFQs, request for quotation tenders, active wholesale buy leads, Trade Heaven RFQ hub';
          canonical = 'https://tradeheaven.net/rfqs';
          break;
        case 'SUPPLIERS_DIRECTORY':
          title = 'B2B Suppliers & Manufacturers Directory | Trade Heaven';
          description = 'Find international suppliers and export factories. Verification badges are shown only for reviewed paid members; ';
          keywords = 'global suppliers, international manufacturer directory, factory exporters, wholesale suppliers, Trade Heaven';
          canonical = 'https://tradeheaven.net/suppliers';
          break;
        case 'BUYERS_DIRECTORY':
          title = 'Global Buyers & Importers | Trade Heaven';
          description = 'Connect with international buyers and importers; check provenance labels before outreach.';
          keywords = 'international importers directory, wholesale buyers, global procurement, Trade Heaven';
          canonical = 'https://tradeheaven.net/?view=BUYERS_DIRECTORY';
          break;
        case 'BUY_LEADS':
          title = 'Active B2B Buy Leads & RFQs (<60 Days) | Trade Heaven';
          description = 'Access current commercial Request for Quotations (RFQs) and wholesale buy orders from global importers with transparent MOQ, destination port, and Incoterms.';
          keywords = 'buy leads, purchase orders, international buyer leads, import requirements, Trade Heaven buy leads';
          canonical = 'https://tradeheaven.net/rfqs';
          break;
        case 'POST_BUY_REQUIREMENT':
          title = 'Post Buy Requirement & Source Products | Trade Heaven';
          description = 'Submit your bulk product sourcing requirements. Reach manufacturers and receive factory-direct quotes when real suppliers respond.';
          keywords = 'post buy requirement, submit B2B sourcing request, create RFQ for manufacturers, Trade Heaven';
          canonical = 'https://tradeheaven.net/?view=POST_BUY_REQUIREMENT';
          break;
        case 'POST_SELL_OFFER':
          title = 'Post Sell Offer & Export Wholesale Cargo | Trade Heaven';
          description = 'Broadcast your factory-direct inventory and ready-to-ship wholesale cargo offers to international buyers.';
          keywords = 'post sell offer, list wholesale products, export products online, B2B product listing portal, Trade Heaven';
          canonical = 'https://tradeheaven.net/?view=POST_SELL_OFFER';
          break;
        case 'TRUST_SAFETY':
          title = 'Trust & Safety Center | Trade Heaven';
          description = 'Learn how Trade Heaven supports secure international B2B transactions through supplier verification and Verification-Backed Trade Assurance.';
          keywords = 'B2B trade assurance, bank-to-bank SWIFT MT103 DLC settlement, factory audit verification, Trade Heaven trust safety';
          canonical = 'https://tradeheaven.net/?view=TRUST_SAFETY';
          break;
        case 'INSIGHTS':
          title = 'Trade Finance & MT700 DLC Risk Insights | Trade Heaven';
          description = 'Understand MT700 DLC bankability, vessel risk, trade compliance, sanctions screening, and bulk export financing with Trade Heaven.';
          keywords = 'Trade Finance MT700, Letter of Credit DLC, UCP 600 banking rules, Trade Heaven insights';
          canonical = 'https://tradeheaven.net/?view=INSIGHTS';
          break;
        case 'PREMIUM_MEMBERSHIP':
        case 'PREMIUM_SERVICES':
          title = 'Premium B2B Supplier Membership | Trade Heaven';
          description = 'Upgrade your supplier profile to access priority RFQs, buyer data where available, and enhanced storefront visibility.';
          keywords = 'B2B premium supplier membership, exporter badge after review, priority RFQ access, Trade Heaven Pro';
          canonical = 'https://tradeheaven.net/?view=PREMIUM_MEMBERSHIP';
          break;
        case 'INCOTERMS_CALCULATOR':
        case 'TRADE_TOOLS':
          title = 'Incoterms Cost & Risk Calculator | Trade Heaven';
          description = 'Calculate shipping costs and understand risk transfers for global trade using our interactive Incoterms tool.';
          keywords = 'Incoterms 2020 calculator, FOB vs CIF freight calculator, EXW DDP cost estimator, Trade Heaven trade tools';
          canonical = 'https://tradeheaven.net/?view=INCOTERMS_CALCULATOR';
          break;
        case 'NEGOTIATION_ROOM':
          title = 'B2B Trade Negotiation Room | Trade Heaven';
          description = 'Negotiate wholesale trade terms, draft proforma invoices, and establish Inspection-Triggered Bank Settlement milestones.';
          keywords = 'B2B price negotiation, proforma invoice generator, bank-to-bank payment milestone tracking, Trade Heaven';
          canonical = 'https://tradeheaven.net/?view=NEGOTIATION_ROOM';
          break;
        case 'COUNTRY_HUB': {
          const activeCountryMeta = resolveWorldCountryMeta(selectedCountryHubId);
          const activeCountrySlug = toCountryUrlSlug(activeCountryMeta);
          const activePort = (activeCountryMeta as any).port || activeCountryMeta.name;
          title = `${activeCountryMeta.name} B2B Buyers, Suppliers & Wholesale Exporters | Trade Heaven`;
          description = `Explore verified B2B suppliers, manufacturers, wholesale products, and active import buy offers in ${activeCountryMeta.name} (${activePort}) on Trade Heaven.`;
          keywords = `${activeCountryMeta.name} B2B suppliers, ${activeCountryMeta.name} verified buyers, ${activeCountryMeta.name} wholesale exporters, ${activePort} trade hub, Trade Heaven`;
          canonical = `https://tradeheaven.net/?view=COUNTRY_HUB&country=${activeCountrySlug}`;
          break;
        }
        case 'ABOUT_US':
          title = 'About Trade Heaven | TradeHeaven Ecom Solution LLP — Global B2B Sourcing';
          description = 'Trade Heaven (operated by TradeHeaven Ecom Solution LLP) connects KYB-verified global manufacturers and US, Canadian, and European wholesale buyers via direct bank-to-bank settlement.';
          keywords = 'about Trade Heaven, TradeHeaven Ecom Solution LLP, global trade facilitation platform, physical wholesale marketplace';
          canonical = 'https://tradeheaven.net/about-us';
          break;
        case 'VERIFICATION_STANDARDS':
          title = 'Supplier Verification Standards, KYB Audits & Bank Settlement | Trade Heaven';
          description = 'Review Trade Heaven’s 4-stage KYB corporate screening, SGS/Intertek pre-shipment cargo inspection, and direct bank-to-bank SWIFT MT103 / DLC / SBLC / CAD settlement standards.';
          keywords = 'B2B supplier verification, KYB audit standards, SGS pre-shipment inspection, SWIFT MT103 DLC bank settlement, Trade Heaven';
          canonical = 'https://tradeheaven.net/verification-standards';
          break;
        case 'US_WHOLESALE_HUB':
          title = selectedWholesaleSlug
            ? `${selectedWholesaleSlug.replace(/-/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase())} — US Wholesale | Trade Heaven`
            : 'US Wholesale Directories & Import Playbooks | Trade Heaven';
          description = 'US wholesale category guides and verified overseas factories with HTSUS, FDA, and ISF 10+2 checklists.';
          canonical = selectedWholesaleSlug
            ? `https://tradeheaven.net/us-wholesale/${selectedWholesaleSlug}`
            : 'https://tradeheaven.net/us-wholesale';
          break;
        case 'CORRIDORS':
          title = 'US, Canada & EU Trade Corridors, Incoterms & ISF 10+2 Guide | Trade Heaven';
          description = 'Cross-border B2B logistics playbooks covering FOB vs CIF vs DDP contracts, US Customs ISF 10+2 checklist, and verified manufacturer direct sourcing vs generic bulk directories.';
          canonical = 'https://tradeheaven.net/corridors';
          break;
        case 'NOT_FOUND':
          title = '404 Page Not Found | Trade Heaven';
          description = 'The requested Trade Heaven page or listing path could not be found.';
          canonical = '';
          break;
        case 'CONTACT_US':
        case 'ONBOARD_WITH_US':
          title = 'Contact & Onboard with Trade Heaven | Global Trade Desk';
          description = 'Get in touch with Trade Heaven trade advisors for supplier verification, buyer onboarding, and wholesale sourcing support.';
          keywords = 'contact Trade Heaven, B2B support helpdesk, supplier onboarding support, Trade Heaven';
          canonical = 'https://tradeheaven.net/?view=CONTACT_US';
          break;
        case 'PRODUCT_LISTING_POLICY':
          title = 'Product Listing Policy & Prohibited Items | Trade Heaven';
          description = 'Review Trade Heaven\'s terms of listing products, restricted items, IPR compliance, and regulatory sanctions.';
          keywords = 'product listing policy, prohibited B2B items, export compliance guidelines, Trade Heaven';
          canonical = 'https://tradeheaven.net/?view=PRODUCT_LISTING_POLICY';
          break;
        case 'PRIVACY_POLICY':
          title = 'Privacy Policy | TradeHeaven Ecom Solution LLP | Trade Heaven';
          description = 'Review Trade Heaven\'s privacy terms, data protection commitment, and B2B user rights managed by TradeHeaven Ecom Solution LLP.';
          keywords = 'Trade Heaven privacy policy, TradeHeaven Ecom Solution LLP data protection';
          canonical = 'https://tradeheaven.net/?view=PRIVACY_POLICY';
          break;
        case 'TERMS_OF_USE':
          title = 'Terms of Use Agreement | TradeHeaven Ecom Solution LLP | Trade Heaven';
          description = 'Review Trade Heaven\'s user terms of use, membership rights, trade guidelines, and refund policy operated by TradeHeaven Ecom Solution LLP.';
          keywords = 'Trade Heaven terms of use, TradeHeaven Ecom Solution LLP contract terms';
          canonical = 'https://tradeheaven.net/?view=TERMS_OF_USE';
          break;
        case 'REFUND_POLICY':
          title = 'Return & Refund Policy | Dispute Terms | Trade Heaven';
          description = 'Review Trade Heaven\'s investigation-based refund conditions, inspection failure terms, and dispute mediation rules.';
          keywords = 'Trade Heaven refund policy, trade dispute resolution terms';
          canonical = 'https://tradeheaven.net/?view=REFUND_POLICY';
          break;
        case 'VENDOR_PROFILE':
        case 'VERIFY_COMPANY': {
          const curPathFallback = typeof window !== 'undefined' ? window.location.pathname : '';
          const ssrRouteFallback = typeof window !== 'undefined' ? (window as any).__TH_SSR_ROUTE__ : null;
          if (/^\/(?:company|verify)\/[^/]+/i.test(curPathFallback)) {
            if (ssrRouteFallback && ssrRouteFallback.status === 200 && ssrRouteFallback.title) {
              return;
            }
            const rawSlugFallback = curPathFallback.replace(/^\/(?:company|verify)\//i, '').replace(/\/products\/?$/i, '').replace(/\/+$/, '');
            const prettyFallback = rawSlugFallback.replace(/-/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase());
            title = activeView === 'VERIFY_COMPANY'
              ? fitSeoTitle(`Verify ${prettyFallback} KYB Status`, ' | Trade Heaven', 60)
              : fitSeoTitle(prettyFallback || 'Verified Supplier', ' | Trade Heaven', 60);
            canonical = `https://tradeheaven.net${curPathFallback.replace(/\/+$/, '')}`;
          } else {
            title = 'Verified Supplier Storefront | Trade Heaven';
            canonical = 'https://tradeheaven.net/suppliers';
          }
          description = 'View verified supplier profiles, browse product catalogs, and review KYB verification records on Trade Heaven.';
          keywords = 'verified supplier storefront, audited factory profile, Trade Heaven';
          break;
        }
        case 'BUYER_PROFILE':
          title = 'Verified Global Buyer Profile | Trade Heaven';
          description = 'View verified buyer company profiles, procurement volume requirements, and sourcing history on Trade Heaven.';
          keywords = 'verified buyer profile, importer purchasing history, Trade Heaven';
          canonical = 'https://tradeheaven.net/?view=BUYER_PROFILE';
          break;
        case 'TRADE_ASSURANCE_CERTIFICATE':
          title = 'Trade Assurance Certificate Registry & Verification | Trade Heaven';
          description = 'Apply for an official Trade Heaven Trade Assurance Certificate or search and verify any certificate serial number online.';
          keywords = 'Trade Heaven Trade Assurance Certificate, verify trade assurance certificate number';
          canonical = 'https://tradeheaven.net/?view=TRADE_ASSURANCE_CERTIFICATE';
          break;
        case 'TRADE_ASSURANCE_PROGRAM':
          title = 'Trade Heaven Trade Assurance Certificate — Program & Pricing';
          description = 'Modular, transaction-specific Trade Assurance Certificates for B2B buyers and suppliers. View pricing factors, itemized quote rules, verification, and FAQs.';
          keywords = 'Trade Heaven Trade Assurance Certificate, B2B trade assurance pricing, SGS Intertek inspection';
          canonical = 'https://tradeheaven.net/trade-assurance';
          break;
        case 'B2B_TRUST_CERTIFICATE':
          title = 'B2B Trust Certificate (7-Day Audit) | Trade Heaven';
          description = 'Apply for the official Trade Heaven Independent B2B Trust Certificate (7-day complete audit). Verifies ISO 9001, SOC 2, and country-specific government documents.';
          keywords = 'Trade Heaven B2B Trust Certificate, B2B trust seal verification';
          canonical = 'https://tradeheaven.net/?view=B2B_TRUST_CERTIFICATE';
          break;
      }
    }

    // 1. Update document title
    document.title = title;
    
    // Helper function to create or update meta tags
    const setMetaTag = (attributeName: string, attributeValue: string, content: string, isProperty: boolean = false) => {
      const selector = isProperty 
        ? `meta[property="${attributeValue}"]` 
        : `meta[name="${attributeValue}"]`;
      
      let metaElement = document.querySelector(selector);
      if (metaElement) {
        metaElement.setAttribute('content', content);
      } else {
        metaElement = document.createElement('meta');
        if (isProperty) {
          metaElement.setAttribute('property', attributeValue);
        } else {
          metaElement.setAttribute('name', attributeValue);
        }
        metaElement.setAttribute('content', content);
        document.head.appendChild(metaElement);
      }
    };

    // Helper function to remove meta tags when not on product page
    const removeMetaTag = (attributeValue: string, isProperty: boolean = false) => {
      const selector = isProperty 
        ? `meta[property="${attributeValue}"]` 
        : `meta[name="${attributeValue}"]`;
      const metaElement = document.querySelector(selector);
      if (metaElement) {
        metaElement.remove();
      }
    };

    // 2. Set description meta tags
    setMetaTag('name', 'description', description);
    setMetaTag('property', 'og:description', description, true);
    setMetaTag('name', 'twitter:description', description);

    // 3. Set OpenGraph & Twitter title & metadata
    setMetaTag('property', 'og:title', title, true);
    setMetaTag('name', 'twitter:title', title);
    setMetaTag('property', 'og:url', canonical, true);
    setMetaTag('property', 'og:type', ogType, true);
    setMetaTag('name', 'twitter:card', 'summary_large_image');

    // 4. Set OpenGraph & Twitter image tags with canonical https://tradeheaven.net URLs
    const canonicalOgImage = toCanonicalTradeHeavenAssetUrl(ogImage) || 'https://tradeheaven.net/og-image.png';
    setMetaTag('property', 'og:image', canonicalOgImage, true);
    setMetaTag('property', 'og:image:secure_url', canonicalOgImage, true);
    setMetaTag('property', 'og:image:width', ogImageWidth, true);
    setMetaTag('property', 'og:image:height', ogImageHeight, true);
    setMetaTag('property', 'og:image:alt', ogImageAlt, true);
    setMetaTag('name', 'twitter:image', canonicalOgImage);
    setMetaTag('name', 'twitter:image:alt', ogImageAlt);
    setMetaTag('name', 'theme-color', dynamicHeroImage.themeColor);

    // 5. Product-specific OpenGraph and Twitter tags for social previews and search indexing
    if (isProductPage && targetProduct) {
      const priceVal = targetProduct.fobPriceUsd || (targetProduct.priceTiers && targetProduct.priceTiers[0]?.priceUsd) || 0;
      setMetaTag('property', 'product:price:amount', String(priceVal), true);
      setMetaTag('property', 'product:price:currency', 'USD', true);
      setMetaTag('property', 'og:price:amount', String(priceVal), true);
      setMetaTag('property', 'og:price:currency', 'USD', true);
      setMetaTag('property', 'product:availability', targetProduct.inStock !== false ? 'in stock' : 'preorder', true);
      setMetaTag('property', 'product:condition', 'new', true);
      setMetaTag('property', 'product:retailer_item_id', targetProduct.id, true);
      setMetaTag('property', 'product:category', targetProduct.category, true);
      setMetaTag('property', 'product:brand', targetProduct.supplierName, true);
      if (targetProduct.subCategory) {
        setMetaTag('property', 'product:retailer_category', targetProduct.subCategory, true);
      }

      setMetaTag('name', 'twitter:label1', 'Price');
      setMetaTag('name', 'twitter:data1', priceVal > 0 ? `$${priceVal} USD` : 'Contact for Wholesale Price');
      setMetaTag('name', 'twitter:label2', 'Minimum Order (MOQ)');
      setMetaTag('name', 'twitter:data2', `${targetProduct.moq || targetProduct.minOrderQuantity || 100} ${targetProduct.moqUnit || 'units'}`);
      setMetaTag('name', 'keywords', keywords);
    } else {
      removeMetaTag('product:price:amount', true);
      removeMetaTag('product:price:currency', true);
      removeMetaTag('og:price:amount', true);
      removeMetaTag('og:price:currency', true);
      removeMetaTag('product:availability', true);
      removeMetaTag('product:condition', true);
      removeMetaTag('product:retailer_item_id', true);
      removeMetaTag('product:category', true);
      removeMetaTag('product:brand', true);
      removeMetaTag('product:retailer_category', true);
      removeMetaTag('twitter:label1', false);
      removeMetaTag('twitter:data1', false);
      removeMetaTag('twitter:label2', false);
      removeMetaTag('twitter:data2', false);
      setMetaTag('name', 'keywords', keywords);
    }

    // 6. Update or create canonical link tag (omit on 404/NOT_FOUND routes)
    let canonicalLink = document.querySelector('link[rel="canonical"]');
    if (canonical) {
      if (canonicalLink) {
        canonicalLink.setAttribute('href', canonical);
      } else {
        canonicalLink = document.createElement('link');
        canonicalLink.setAttribute('rel', 'canonical');
        canonicalLink.setAttribute('href', canonical);
        document.head.appendChild(canonicalLink);
      }
      setMetaTag('name', 'robots', 'index, follow, max-image-preview:large');
    } else {
      if (canonicalLink) canonicalLink.remove();
      setMetaTag('name', 'robots', 'noindex, follow');
    }

    // 7. Dynamic Schema.org Product Structured Data injection for search engines
    const ldScriptId = 'tradeheaven-dynamic-product-ld';
    let ldScript = document.getElementById(ldScriptId) as HTMLScriptElement | null;
    if (isProductPage && targetProduct) {
      if (!ldScript) {
        ldScript = document.createElement('script');
        ldScript.id = ldScriptId;
        ldScript.type = 'application/ld+json';
        document.head.appendChild(ldScript);
      }
      const priceVal = targetProduct.fobPriceUsd || (targetProduct.priceTiers && targetProduct.priceTiers[0]?.priceUsd) || 0;
      const productSchema = {
        "@context": "https://schema.org/",
        "@type": "Product",
        "name": targetProduct.title,
        "image": (targetProduct.images && targetProduct.images.length > 0)
          ? targetProduct.images.map(img => toCanonicalTradeHeavenAssetUrl(img)).filter(Boolean)
          : [canonicalOgImage],
        "description": description,
        "sku": targetProduct.id,
        "category": targetProduct.category,
        "brand": {
          "@type": "Brand",
          "name": targetProduct.supplierName
        },
        "offers": {
          "@type": "Offer",
          "url": canonical,
          "priceCurrency": "USD",
          "price": String(priceVal || "0.00"),
          "priceValidUntil": "2027-12-31",
          "itemCondition": "https://schema.org/NewCondition",
          "availability": targetProduct.inStock !== false ? "https://schema.org/InStock" : "https://schema.org/PreOrder",
          "seller": {
            "@type": "Organization",
            "name": targetProduct.supplierName,
            "address": {
              "@type": "PostalAddress",
              "addressCountry": targetProduct.supplierCountry
            }
          }
        }
      };
      ldScript.textContent = JSON.stringify(productSchema);
    } else {
      if (ldScript) {
        ldScript.remove();
      }
    }
  }, [activeView, selectedCountryHubId, selectedWholesaleSlug, selectedProduct, storefrontCompanyId, catalogLoadedRev, selectedRfqForModal, products, siteContent, catalogCategory]);

  // Handlers
  const handleSelectProduct = (product: Product) => {
    void loadFullCatalogData();
    setSelectedProduct(product);
  };

  const handleOpenStorefront = (companyId: string) => {
    void loadFullCatalogData();
    const matched = resolveCompanyForStorefront(companyId, products);
    const resolvedId = matched?.id || companyId;
    const companyPath = matched
      ? getCompanyPath({ id: resolvedId, slug: matched.slug, companyName: matched.companyName })
      : getCompanyPath({ id: resolvedId, companyName: companyId });
    setSelectedProduct(null);
    setQuickInquiryTarget(null);
    setStorefrontCompanyId(resolvedId);
    setActiveView('VENDOR_PROFILE');
    if (typeof window !== 'undefined' && window.location.pathname !== companyPath) {
      window.history.pushState({}, '', companyPath);
    }
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleContactSupplier = (product: Product) => {
    setSelectedProduct(null);
    setActiveView('NEGOTIATION_ROOM');
  };

  const handleOpenCreateRfq = () => {
    setIsCreateRfqOpen(true);
  };

  const handleRfqCreated = async (newRfq: Partial<RfqRequirement>) => {
    try {
      // Direct submission via apiClient if not already saved
      const payload = {
        title: newRfq.productName || (newRfq as any).title || 'Industrial Sourcing Requirement',
        category: newRfq.category || 'Industrial Machinery & CNC',
        quantity: String(newRfq.targetQuantity || (newRfq as any).quantity || '1000'),
        unit: newRfq.quantityUnit || (newRfq as any).unit || 'Pieces',
        targetPrice: String(newRfq.targetPriceUsd || (newRfq as any).targetPrice || '0'),
        incoterms: newRfq.preferredIncoterm || (newRfq as any).incoterms || 'FOB',
        destinationPort: newRfq.destinationPort || 'Port of Hamburg',
        specifications: newRfq.detailedRequirements || newRfq.detailedDescription || (newRfq as any).specifications || '',
        buyer_name: newRfq.buyerName || currentUser?.name || 'Procurement Officer',
        buyer_country: newRfq.buyerCountry || 'United States',
        buyer_email: (newRfq as any).buyerEmail || currentUser?.email || 'support@tradeheaven.net',
        buyer_company: newRfq.buyerCompany || currentUser?.companyName || 'Enterprise Buyer Ltd'
      };

      const res = await apiClient.submitRfq(payload);
      if (res.success && res.data) {
        const created = res.data as RfqRequirement;
        setRfqs(prev => {
          const filtered = prev.filter(r => r.id !== created.id);
          return [created, ...filtered];
        });
        setSelectedRfqId(created.id);
      } else {
        const fallbackRfq: RfqRequirement = {
          id: newRfq.id || `rfq-${Date.now()}`,
          buyerName: newRfq.buyerName || currentUser?.name || 'Procurement Officer',
          buyerCompany: newRfq.buyerCompany || currentUser?.companyName || 'Enterprise Buyer Ltd',
          buyerCountry: newRfq.buyerCountry || 'United States',
          buyerVerified: true,
          productName: newRfq.productName || 'Industrial Sourcing Requirement',
          category: newRfq.category || 'Industrial Machinery & CNC',
          targetQuantity: newRfq.targetQuantity || 100,
          quantityUnit: newRfq.quantityUnit || 'Units',
          targetPriceUsd: newRfq.targetPriceUsd || 100,
          preferredIncoterm: newRfq.preferredIncoterm || 'FOB',
          destinationPort: newRfq.destinationPort || 'Port of Hamburg',
          paymentTerms: newRfq.paymentTerms || 'Direct Bank-to-Bank Settlement (SWIFT MT103 / T/T, DLC, SBLC, CAD)',
          detailedRequirements: newRfq.detailedRequirements || newRfq.detailedDescription || '',
          urgency: 'STANDARD',
          quotesCount: 0,
          postedDate: new Date().toISOString().split('T')[0],
          expiryDate: new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
          status: 'OPEN',
          matchedSupplierCount: 4,
          spamScore: 1.0
        };
        setRfqs(prev => [fallbackRfq, ...prev]);
        setSelectedRfqId(fallbackRfq.id);
      }
    } catch (e) {
      console.error('[handleRfqCreated error]:', e);
    }
    setIsCreateRfqOpen(false);
    setActiveView('RFQ_HUB');
  };

  const handleProductCreated = async (
    newProd: Partial<Product>,
    opts?: { stayInDashboard?: boolean; alreadySaved?: boolean }
  ) => {
    const nowMs = Date.now();
    const fullProd = {
      ...newProd,
      id: newProd.id || `prod-${nowMs}`,
      createdDate: newProd.createdDate || new Date(nowMs).toISOString().split('T')[0],
      createdAt: typeof newProd.createdAt === 'number' ? newProd.createdAt : nowMs,
      updatedAt: nowMs,
      imageUpdatedAt: nowMs
    } as Product;
    if (!opts?.alreadySaved) {
      await api.createProduct(fullProd);
    }
    productImageManagerService.recordProductActivityTimestamp(fullProd.id, nowMs, false);
    setProducts(prev =>
      productImageManagerService.sortProductsLatestUploadedFirst(
        productImageManagerService.applyOverridesToProductList([
          fullProd,
          ...prev.filter(p => p.id !== fullProd.id)
        ])
      )
    );
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('tradeheaven_products_updated', { detail: { product: fullProd, timestamp: nowMs } }));
    }
    if (!opts?.stayInDashboard) {
      setActiveView('PRODUCT_DIRECTORY');
    }
  };

  const handleProductUpdated = (updatedProd: Product) => {
    const nowMs = Date.now();
    const stampedProd: Product = {
      ...updatedProd,
      updatedAt: nowMs,
      imageUpdatedAt: nowMs
    };
    productImageManagerService.recordProductActivityTimestamp(stampedProd.id, nowMs, false);
    setProducts(prev => {
      const exists = prev.some(p => p.id === stampedProd.id);
      const merged = exists
        ? prev.map(p => (p.id === stampedProd.id ? stampedProd : p))
        : [stampedProd, ...prev];
      return productImageManagerService.sortProductsLatestUploadedFirst(
        productImageManagerService.applyOverridesToProductList(merged)
      );
    });
    setSelectedProduct(prev => (prev && prev.id === stampedProd.id ? stampedProd : prev));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('tradeheaven_products_updated', { detail: { product: stampedProd, timestamp: nowMs } }));
    }
  };

  const handleProductDeleted = (productId: string) => {
    setProducts(prev => prev.filter(p => p.id !== productId));
    setSelectedProduct(prev => (prev && prev.id === productId ? null : prev));
  };

  const handleInitiateEscrow = (_thread: NegotiationThread) => {
    // Disabled for claims safety: Trade Heaven does not hold funds or offer escrow deposits.
    // Settlement is bank-to-bank between buyer and supplier; verification/inspection
    // coordination only. Backend types are retained for data compatibility.
  };

  const handleOpenPaymentCheckout = (data: PaymentCheckoutData) => {
    setCheckoutData(data);
  };

  // Centralized Email Link Handler:
  // Specifically parses incoming 'ms_trk' or custom email query params and programmatically
  // forces the app's activeView state (and associated checkout/modal state), overriding any
  // failed default routing both on initial mount, after initialization, and on in-app email link clicks.
  useEffect(() => {
    const handleCustomPaymentEvent = (e: Event) => {
      const customEvent = e as CustomEvent<PaymentCheckoutData>;
      if (customEvent.detail) {
        setCheckoutData(customEvent.detail);
      }
    };
    window.addEventListener('tradeheaven_open_payment_checkout', handleCustomPaymentEvent);

    const applyEmailSearchRoute = (searchString: string, clickedUrl?: string) => {
      try {
        let clickedPathname: string | undefined;
        try { clickedPathname = clickedUrl ? new URL(clickedUrl).pathname : undefined; } catch {}
        const parsed = parseIncomingEmailLinkParams(searchString, clickedPathname);

        // 1. Record MailSuite click telemetry if ms_trk is present
        if (parsed.msTrk && (!hasRecordedEmailClickRef.current || clickedUrl)) {
          hasRecordedEmailClickRef.current = true;
          fetch('/api/v1/admin/mailsuite/simulate-event', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              trackingId: parsed.msTrk,
              eventType: 'CLICK',
              url: clickedUrl || (typeof window !== 'undefined' ? window.location.href : 'https://www.tradeheaven.net'),
              label: `Direct Email Link Click (${parsed.forcedView || 'HOMEPAGE'})`
            })
          }).catch(() => {});
        }

        // 2. Programmatically force activeView when ms_trk or custom email query params are present,
        // overriding any failed default routing after application initialization completes.
        if (parsed.forcedView) {
          emailLinkForcedViewRef.current = parsed.forcedView;
          setActiveView(prev => (prev !== parsed.forcedView ? parsed.forcedView! : prev));

          if (typeof window !== 'undefined') {
            const url = new URL(window.location.href);
            if (parsed.forcedView !== 'HOMEPAGE' && !['PRODUCT_DIRECTORY','BUY_LEADS','SUPPLIERS_DIRECTORY','BUYERS_DIRECTORY'].includes(parsed.forcedView)) {
              url.searchParams.set('view', parsed.forcedView);
            } else {
              url.searchParams.delete('view');
            }
            if (parsed.msTrk && !url.searchParams.has('ms_trk')) {
              url.searchParams.set('ms_trk', parsed.msTrk);
            }
            if (url.toString() !== window.location.href) {
              window.history.replaceState({}, '', url.toString());
            }
          }
        }

        // 3. Open pre-configured payment checkout modal for balance fund / membership renewal email links
        const isZacBalanceLink =
          parsed.payZac ||
          (parsed.msTrk &&
            (parsed.msTrk.toLowerCase().includes('zac-balance') ||
              parsed.msTrk.toLowerCase().includes('zac-ads-failed') ||
              parsed.msTrk.toLowerCase().includes('zac-demo')));

        if (isZacBalanceLink) {
          const company = parsed.company || 'IMPORTATION FADE-TECH (OTEC LTD)';
          const email = parsed.email || 'zac@otec.ltd';
          const amountUsd = parsed.amountUsd || 590;

          setCheckoutData({
            planId: 'ZAC-BALANCE-FUND-590',
            title: `Full Plan Balance Settlement ($${amountUsd}.00 USD) — ${company}`,
            description: `Remaining Plan Balance Settlement for Zachary Aldin (${company}) • Earlier Paid: $400.00 USD • Remaining Balance Due: $${amountUsd}.00 USD`,
            amountUsd,
            type: 'SUBSCRIPTION',
            supplierCompany: company,
            clientEmail: email,
            billingName: `Zachary Aldin (${company})`,
            decisionMakerName: 'Zachary Aldin',
            preferredPaymentMethod: 'Direct Bank Wire Transfer'
          });
        } else if (parsed.action === 'renew-membership') {
          const company = parsed.company || 'ACE Intermediary';
          const email = parsed.email || 'ezekiahali355@gmail.com';
          const decisionMaker = parsed.decisionMaker || 'Ali Charley Ezekiah';
          const address = parsed.address || '1241 Hackberry Avenue Corsicana Texas 75110';
          const paymentMethod = parsed.paymentMethod || 'Debit Card';
          const planId = parsed.planId || 'VIP-RENEWAL-OFFER-2026';
          const amountUsd = parsed.amountUsd || 1499;

          setCheckoutData({
            planId,
            title: `Membership Renewal — Current Offer & Exciting Deals (${company})`,
            description: `Annual Membership Renewal for ${company} (${address}) • Decision Maker: ${decisionMaker} • Preferred Payment: ${paymentMethod}`,
            amountUsd,
            type: 'SUBSCRIPTION',
            supplierCompany: company,
            clientEmail: email,
            billingName: `${decisionMaker} (${company})`,
            address,
            decisionMakerName: decisionMaker,
            preferredPaymentMethod: paymentMethod
          });
        }
      } catch {}
    };

    const activeSearch =
      typeof window !== 'undefined' && window.location.search
        ? window.location.search
        : initialEmailSearchRef.current;
    applyEmailSearchRoute(activeSearch);

    // Global click interceptor for any email preview / internal tradeheaven.net / ms_trk links
    // so clicking links inside rendered email bodies routes inside the SPA instead of hitting iframe/403 errors.
    const handleGlobalEmailAnchorClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest?.('a');
      if (!anchor) return;
      const rawHref = anchor.getAttribute('href') || '';
      if (
        !rawHref ||
        rawHref.startsWith('#') ||
        rawHref.startsWith('mailto:') ||
        rawHref.startsWith('tel:') ||
        rawHref.startsWith('blob:') ||
        anchor.hasAttribute('download')
      ) {
        return;
      }

      try {
        const isTrackedClick = rawHref.includes('/api/v1/track/click/') || rawHref.includes('ms_trk');
        let resolvedUrl = new URL(rawHref, 'https://www.tradeheaven.net');
        if (resolvedUrl.pathname.includes('/api/v1/track/click/')) {
          const nested = resolvedUrl.searchParams.get('url');
          if (nested) {
            resolvedUrl = new URL(nested, 'https://www.tradeheaven.net');
          }
        }
        const host = resolvedUrl.hostname.toLowerCase();
        const isTradeHeavenOrPreviewLink =
          host.includes('tradeheaven.net') ||
          host.includes('.run.app') ||
          host.includes('aistudio.google.com') ||
          (typeof window !== 'undefined' && host === window.location.hostname.toLowerCase());

        if (!isTradeHeavenOrPreviewLink) return;

        // Only intercept explicit tracking/email links or SPA query routes — never hijack normal links without query params
        const sp = resolvedUrl.searchParams;
        const hasSpaOrEmailQuery =
          isTrackedClick ||
          sp.has('ms_trk') ||
          sp.has('pay_zac') ||
          sp.has('from_email') ||
          sp.get('utm_source') === 'email' ||
          sp.has('view') ||
          sp.has('rfq') ||
          sp.has('product') ||
          sp.has('supplier') ||
          sp.has('buyer') ||
          sp.has('action');

        if (hasSpaOrEmailQuery) {
          e.preventDefault();
          e.stopPropagation();
          if (resolvedUrl.search) {
            applyEmailSearchRoute(resolvedUrl.search, resolvedUrl.toString());
          } else {
            setActiveView('HOMEPAGE');
          }
        }
      } catch {}
    };

    document.addEventListener('click', handleGlobalEmailAnchorClick, true);

    return () => {
      window.removeEventListener('tradeheaven_open_payment_checkout', handleCustomPaymentEvent);
      document.removeEventListener('click', handleGlobalEmailAnchorClick, true);
    };
  }, [isAppInitialized]);

  const handleOpenContactModal = (config?: Partial<typeof contactModalConfig>) => {
    setContactModalConfig({
      isOpen: true,
      targetType: config?.targetType || 'GENERAL',
      targetId: config?.targetId,
      targetTitle: config?.targetTitle,
      targetSubtitle: config?.targetSubtitle,
      contactEmail: config?.contactEmail,
      contactPhone: config?.contactPhone,
      supplierCompany: config?.supplierCompany,
      initialQuantity: config?.initialQuantity,
      initialPrice: config?.initialPrice
    });
  };

  const handleCloseContactModal = () => {
    setContactModalConfig(prev => ({ ...prev, isOpen: false }));
  };

  const handleNavigate = (
    view: ActiveView | string, 
    options?: { search?: string; category?: string; subcategory?: string; productId?: string; tab?: string; [key: string]: any }
  ) => {
    // Release initial email-link forced view lock once the user manually navigates
    emailLinkForcedViewRef.current = null;
    const target = String(view || '').trim().toUpperCase();
    if (target && target !== 'HOMEPAGE') {
      void loadFullCatalogData();
    }

    if (options?.category) {
      setCatalogCategory(options.category);
    }
    if (options?.search !== undefined) {
      handleDebouncedSearch(options.search, true);
    }
    if (options?.productId) {
      const prod = products.find(p => p.id === options.productId);
      if (prod) {
        setSelectedProduct(prod);
      }
    } else {
      setSelectedProduct(null);
    }
    setStorefrontCompanyId(null);

    // Sync specific options like 'tab' to URL immediately for components that read from window.location
    if (typeof window !== 'undefined' && options) {
      const url = new URL(window.location.href);
      if (options.tab) {
        url.searchParams.set('tab', options.tab);
      }
      // Handle other generic options
      Object.entries(options).forEach(([key, val]) => {
        if (
          key !== 'search' &&
          key !== 'category' &&
          key !== 'subcategory' &&
          key !== 'productId' &&
          key !== 'tab' &&
          key !== 'openAddProduct' &&
          key !== 'subSection'
        ) {
          url.searchParams.set(key, String(val));
        }
      });
      window.history.pushState({}, '', url.toString());
      if (options.tab) {
        window.dispatchEvent(
          new CustomEvent('tradeheaven_admin_switch_tab', {
            detail: { tab: options.tab }
          })
        );
      }
      if (
        (target === 'DASHBOARD' || target === 'SUPPLIER_DASHBOARD' || target === 'MY_DASHBOARD') &&
        (options.tab || options.openAddProduct || options.subSection)
      ) {
        try {
          sessionStorage.setItem(
            'th_pending_dashboard_intent',
            JSON.stringify({
              tab: options.tab,
              openAddProduct: Boolean(options.openAddProduct),
              subSection: options.subSection
            })
          );
        } catch {}
        window.setTimeout(() => {
          window.dispatchEvent(
            new CustomEvent('tradeheaven_open_dashboard_tab', {
              detail: {
                tab: options.tab,
                openAddProduct: Boolean(options.openAddProduct),
                subSection: options.subSection
              }
            })
          );
        }, 40);
      }
    }

    // Specific modal actions
    if (target === 'POST_BUY_REQUIREMENT' || target === 'CREATE_RFQ') {
      setIsCreateRfqOpen(true);
      return;
    }
    if (target === 'CONTACT_US' || target === 'CONTACT' || target === 'SUPPORT') {
      handleOpenContactModal({ targetType: 'GENERAL' });
      return;
    }
    if (target === 'AUTH_LOGIN' || target === 'LOGIN') {
      setAuthModalMode('LOGIN');
      setIsAuthModalOpen(true);
      return;
    }
    if (target === 'AUTH_REGISTER' || target === 'REGISTER') {
      setAuthModalMode('REGISTER');
      setIsAuthModalOpen(true);
      return;
    }
    if (target === 'DATABASE_BACKUP' || target === 'DATA_MANAGEMENT') {
      setIsDbModalOpen(true);
      return;
    }

    // View Aliases
    if (target === 'HOME' || target === 'MARKETPLACE_HOME' || target === 'HOMEPAGE' || target === '/') {
      setActiveView('HOMEPAGE');
      return;
    }
    if (target === 'PRODUCTS' || target === 'PRODUCT_CATALOG' || target === 'PRODUCT_DIRECTORY' || target === 'CATALOG' || target === 'LISTINGS' || target === 'CATEGORIES') {
      setActiveView('PRODUCT_DIRECTORY');
      return;
    }
    if (target === 'RFQS' || target === 'RFQ_HUB' || target === 'RFQ_COMPARISON' || target === 'TENDERS') {
      setActiveView('RFQ_HUB');
      return;
    }
    if (target === 'TRADE_TOOLS' || target === 'INCOTERMS_CALCULATOR' || target === 'TOOLS' || target === 'CALCULATOR') {
      setActiveView('INCOTERMS_CALCULATOR');
      return;
    }
    if (target === 'PREMIUM_PLANS' || target === 'PREMIUM_SERVICES' || target === 'PREMIUM_MEMBERSHIP' || target === 'PRICING') {
      setActiveView('PREMIUM_SERVICES');
      return;
    }
    if (target === 'SUCCESS_STORIES') {
      setActiveView('SUCCESS_STORIES');
      return;
    }
    if (target === 'CLIENT_PORTAL' || target === 'CLIENT_ADMIN' || target === 'ADMIN_PORTAL') {
      if (!currentUser || !isAdmin) {
        setActiveView('HOMEPAGE');
        setAuthModalMode('LOGIN');
        setIsAuthModalOpen(true);
        return;
      }
      if (typeof window !== 'undefined' && options?.tab) {
        try {
          const url = new URL(window.location.href);
          url.pathname = '/';
          url.searchParams.set('view', 'CLIENT_ADMIN');
          url.searchParams.set('tab', String(options.tab));
          window.history.replaceState({ view: 'CLIENT_ADMIN' }, '', url.toString());
          window.dispatchEvent(
            new CustomEvent('tradeheaven_admin_switch_tab', { detail: { tab: String(options.tab) } })
          );
        } catch {}
      }
      setActiveView('CLIENT_ADMIN');
      return;
    }
    if (target === 'PLAN_PRICING_ADMIN' || target === 'PRICING_ADMIN') {
      if (!currentUser || !isAdmin) {
        setActiveView('HOMEPAGE');
        setAuthModalMode('LOGIN');
        setIsAuthModalOpen(true);
        return;
      }
      setActiveView('PLAN_PRICING_ADMIN');
      return;
    }
    if (target === 'B2B_TRUST_CERTIFICATE' || target === 'TRUST_CERTIFICATE') {
      setActiveView('B2B_TRUST_CERTIFICATE');
      return;
    }
    if (target === 'TRADE_ASSURANCE_PROGRAM') {
      setActiveView('TRADE_ASSURANCE_PROGRAM');
      return;
    }
    if (target === 'VERIFICATION_STANDARDS') {
      setActiveView('VERIFICATION_STANDARDS');
      return;
    }
    if (target === 'US_WHOLESALE_HUB' || target === 'US_WHOLESALE') {
      setSelectedWholesaleSlug(options?.slug ? String(options.slug) : null);
      setActiveView('US_WHOLESALE_HUB');
      return;
    }
    if (target === 'CORRIDORS' || target === 'TRADE_CORRIDORS') {
      setActiveView('CORRIDORS');
      return;
    }
    if (target === 'TRADE_ASSURANCE_CERTIFICATE' || target === 'TRADE_ASSURANCE' || target === 'TRADE_PROTECTION' || target === 'VERIFY_CERTIFICATE' || target === 'CERTIFICATE') {
      setActiveView('TRADE_ASSURANCE_CERTIFICATE');
      return;
    }
    if (target === 'DASHBOARD' || target === 'MY_DASHBOARD') {
      setActiveView('DASHBOARD');
      return;
    }
    if (target === 'WALLET_TOPUP' || target === 'TOPUP' || target === 'TOPUP_WALLET' || target === 'WALLET' || target === 'TOP_UP') {
      setActiveView('WALLET_TOPUP');
      return;
    }
    if (target === 'MEDIATOR_ENGINE' || target === 'MEDIATION_WALLET' || target === 'MEDIATION' || target === 'ESCROW_MEDIATOR') {
      setActiveView('MEDIATOR_ENGINE');
      return;
    }
    if (target === 'SELLER_OFFER' || target === 'POST_SELL_OFFER' || target === 'SELL') {
      setActiveView('POST_SELL_OFFER');
      return;
    }
    if (target === 'BUY_LEADS' || target === 'LEADS') {
      setActiveView('BUY_LEADS');
      return;
    }
    if (target === 'SEO_BLOG' || target === 'BLOG' || target === 'TRADE_BLOG') {
      setSelectedBlogSlug(options?.slug || null);
      setActiveView('SEO_BLOG');
      return;
    }
    if (target === 'CUSTOM_PAGE' || target === 'CUSTOM_PAGES' || target === 'PAGE') {
      const nextSlug = String(options?.slug || options?.pageSlug || '').trim().toLowerCase();
      if (nextSlug) {
        setSelectedCustomPageSlug(nextSlug);
      }
      setActiveView('CUSTOM_PAGE');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (target === 'SUPPLIERS_DIRECTORY' || target === 'SUPPLIERS' || target === 'EXPORTERS') {
      setSelectedProduct(null);
      setSelectedRfqForModal(null);
      setStorefrontCompanyId(null);
      setActiveView('SUPPLIERS_DIRECTORY');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (target === 'BUYERS_DIRECTORY' || target === 'BUYERS' || target === 'VERIFIED_BUYERS' || target === 'IMPORTERS') {
      setActiveView('BUYERS_DIRECTORY');
      return;
    }
    if (target === 'REFUND_POLICY' || target === 'REFUND' || target === 'TRADE_PROTECTION_POLICY') {
      setActiveView('REFUND_POLICY');
      return;
    }
    if (target === 'PRODUCT_LISTING_POLICY' || target === 'LISTING_POLICY' || target === 'PRODUCT_POLICY' || target === 'PROHIBITED_ITEMS' || target === 'PROHIBITED_PRODUCTS' || target === 'LISTING_RULES') {
      setActiveView('PRODUCT_LISTING_POLICY');
      return;
    }
    if (target === 'PRIVACY_POLICY' || target === 'PRIVACY' || target === 'PRIVACY_STATEMENT' || target === 'TERMS_PRIVACY') {
      setActiveView('PRIVACY_POLICY');
      return;
    }
    if (target === 'TERMS_OF_USE' || target === 'TERMS' || target === 'TERMS_AND_CONDITIONS' || target === 'TOS' || target === 'USER_AGREEMENT') {
      setActiveView('TERMS_OF_USE');
      return;
    }
    if (target === 'ONBOARD_WITH_US' || target === 'ONBOARD' || target === 'REGISTER_SELLER' || target === 'WORK_WITH_US') {
      setActiveView('ONBOARD_WITH_US');
      return;
    }
    if (target === 'SUPPLIER_MESSAGES' || target === 'BUYER_INQUIRIES' || target === 'MESSAGES') {
      setActiveView('SUPPLIER_MESSAGES');
      return;
    }
    if (target === 'NEGOTIATION' || target === 'NEGOTIATION_ROOM' || target === 'CHAT') {
      setActiveView('NEGOTIATION_ROOM');
      return;
    }
    if (target === 'VENDOR_PROFILE' || target === 'VENDOR' || target === 'PROFILE' || target === 'STOREFRONT' || target === 'SUPPLIER_PROFILE' || target === 'DEMO_PROFILE') {
      setActiveView('VENDOR_PROFILE');
      return;
    }
    if (target === 'BUYER_PROFILE' || target === 'BUYER' || target === 'BUYER_DEMO' || target === 'IMPORTER_PROFILE') {
      setActiveView('BUYER_PROFILE');
      return;
    }
    if (target === 'CMS_MANAGEMENT' || target === 'CMS' || target === 'SITE_EDITOR') {
      if (!currentUser || !isAdmin) {
        setActiveView('HOMEPAGE');
        setAuthModalMode('LOGIN');
        setIsAuthModalOpen(true);
        return;
      }
      setActiveView('CMS_MANAGEMENT');
      return;
    }
    if (target === 'PRODUCT_IMAGE_ADMIN' || target === 'PRODUCT_IMAGES' || target === 'IMAGE_MANAGER') {
      if (!currentUser || !isAdmin) {
        setActiveView('HOMEPAGE');
        setAuthModalMode('LOGIN');
        setIsAuthModalOpen(true);
        return;
      }
      setActiveView('PRODUCT_IMAGE_ADMIN');
      return;
    }

    const restrictedAdminTargets = [
      'CLIENT_ADMIN',
      'PLAN_PRICING_ADMIN',
      'CMS_MANAGEMENT',
      'BULK_ENTITY_CRM',
      'PRODUCT_IMAGE_ADMIN',
      'RENEWAL_INSIGHTS',
      'RENEWAL_EMAIL_EDITOR',
      'MAIL_DELIVERY_HISTORY'
    ];
    if (restrictedAdminTargets.includes(target)) {
      if (!currentUser || !isAdmin) {
        setActiveView('HOMEPAGE');
        setAuthModalMode('LOGIN');
        setIsAuthModalOpen(true);
        return;
      }
      setActiveView(target as ActiveView);
      return;
    }

    setActiveView(view as ActiveView);
  };

  const handleOpenLiveTool = (tool: 'incoterms' | 'rfq_checker' | 'api_sandbox') => {
    if (tool === 'incoterms') {
      setActiveView('INCOTERMS_CALCULATOR');
    } else if (tool === 'rfq_checker') {
      setActiveView('RFQ_HUB');
    } else if (tool === 'api_sandbox') {
      setIsDbModalOpen(true);
    }
  };

  if (activeView === 'NOT_FOUND') {
    return (
      <div className="fixed inset-0 z-[9999] bg-slate-50 flex items-center justify-center">
        <SEOManager
          activeView={activeView}
          selectedProduct={selectedProduct}
          products={products}
          selectedRfq={selectedRfqForModal}
          rfqs={rfqs}
          selectedBlogSlug={selectedBlogSlug}
          selectedWholesaleSlug={selectedWholesaleSlug}
        />
        <React.Suspense fallback={<TradeHeavenDataLoader size="fullscreen" />}>
          <NotFoundView
            attemptedView={typeof window !== 'undefined' ? window.location.pathname : initialPath}
            onNavigate={handleNavigate}
            onOpenContactModal={() => handleOpenContactModal({ targetType: 'GENERAL' })}
          />
        </React.Suspense>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full max-w-full min-w-0 overflow-x-clip bg-slate-100 text-slate-900 flex flex-col antialiased selection:bg-blue-600 selection:text-white font-sans pb-16 md:pb-0">
      {/* Scroll restoration anchor */}
      <ScrollToTop activeView={activeView} />
      {/* Dynamic SEO Meta Tags Manager */}
      <SEOManager
        activeView={activeView}
        selectedProduct={selectedProduct}
        products={products}
        selectedRfq={selectedRfqForModal}
        rfqs={rfqs}
        selectedBlogSlug={selectedBlogSlug}
        selectedWholesaleSlug={selectedWholesaleSlug}
        storefrontCompanyId={storefrontCompanyId}
        selectedCategory={catalogCategory}
      />

      {/* Active Admin Impersonation Banner */}
      {isImpersonating && (
        <div className="bg-amber-600 text-white px-4 py-2.5 text-xs font-bold flex items-center justify-between gap-3 shadow-md z-50 sticky top-0 animate-in slide-in-from-top-2">
          <div className="flex items-center gap-2 truncate">
            <span className="px-2 py-0.5 rounded bg-black/20 text-amber-200 uppercase font-black text-[10px] tracking-wider">
              Admin Impersonation Mode
            </span>
            <span className="truncate">
              You are currently logged in &amp; operating as <strong>{currentUser?.name}</strong> ({currentUser?.companyName || currentUser?.email}).
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              stopImpersonation();
              handleNavigate('CLIENT_ADMIN');
            }}
            className="px-3 py-1 rounded-lg bg-white text-amber-900 hover:bg-amber-50 font-extrabold text-[11px] shadow-xs shrink-0 cursor-pointer whitespace-nowrap transition-colors"
          >
            Exit &amp; Return to Admin Dashboard
          </button>
        </div>
      )}

      <MapsQuotaBanner />

      {/* 2. MAIN MARKETPLACE APP HEADER */}
      <Header
        activeView={activeView}
        onNavigate={handleNavigate}
        selectedCurrency={selectedCurrency}
        onCurrencyChange={setSelectedCurrency}
        currentUser={currentUser}
        onLogout={() => logout()}
        onOpenAuthModal={() => {
          setAuthModalMode('LOGIN');
          setIsAuthModalOpen(true);
        }}
        onOpenRegisterFree={() => {
          setAuthModalMode('REGISTER');
          setIsAuthModalOpen(true);
        }}
        onOpenOnboardModal={() => {
          handleNavigate('ONBOARD_WITH_US');
        }}
        onOpenContactModal={() => handleOpenContactModal({ targetType: 'GENERAL' })}
        onOpenDbModal={() => setIsDbModalOpen(true)}
        onOpenCreateRfq={handleOpenCreateRfq}
        products={products}
        rfqs={rfqs}
        onSelectProduct={(prod) => {
          handleSelectProduct(prod);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onSelectRfq={(rfq) => {
          setSelectedRfqId(rfq.id);
          setSelectedRfqForModal(rfq);
        }}
        onOpenUpgradeModal={handleOpenMembershipUpgradeModal}
        onRfqsUpdated={(updatedRfqs) => {
          setRfqs(prev => {
            const merged = mergeRfqLists(prev, updatedRfqs);
            if (merged.length === prev.length) return prev;
            return sortRfqsRealFirst(merged);
          });
        }}
        onOpenStorefront={(companyId) => {
          handleOpenStorefront(companyId);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onNavigateToCategory={(category, subcategory) => {
          setCatalogCategory(category || 'ALL');
          setCatalogSearch(subcategory || '');
          setSelectedProduct(null);
          setActiveView('PRODUCT_DIRECTORY');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onNavigateToSearch={(query, targetView) => {
          const cleanQ = sanitizeSearchKeyword(query || '');
          setCatalogCategory('ALL');
          setCatalogSearch(cleanQ);
          setSelectedProduct(null);
          const trimmed = cleanQ.toLowerCase();
          const tokens = trimmed.split(/\s+/).filter(Boolean);
          const hasMatchingProducts =
            tokens.length === 0 ||
            products.some((p) => {
              const hay = `${p.title || ''} ${p.category || ''} ${p.subCategory || ''} ${p.supplierName || ''} ${p.supplierCountry || ''} ${p.description || ''}`.toLowerCase();
              return tokens.every(tk => hay.includes(tk));
            });
          if (targetView) {
            setActiveView(targetView);
          } else if (activeView === 'BUY_LEADS' || activeView === 'RFQ_HUB' || activeView === 'BUYERS_DIRECTORY') {
            setActiveView(activeView);
          } else if (!hasMatchingProducts) {
            setActiveView('BUY_LEADS');
          } else {
            setActiveView('PRODUCT_DIRECTORY');
          }
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      {/* 3. MAIN CONTENT CONTAINER WITH ERROR BOUNDARY & VIEW DISPATCH */}
      <main className="flex-1 w-full min-w-0 max-w-[1600px] 2xl:max-w-[1800px] mx-auto px-3 sm:px-6 lg:px-8 xl:px-10 py-3 sm:py-4 overflow-x-clip min-h-[calc(100vh-160px)]">
        {/* Shared Custom Note Banner when ?note=... is present in the URL */}
        {sharedNote && (
          <div className="mb-4 p-4 rounded-2xl bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 text-white shadow-lg border border-blue-500/30 flex items-center justify-between gap-4 animate-in fade-in slide-in-from-top-2">
            <div className="flex items-start sm:items-center gap-3 min-w-0">
              <span className="p-2 rounded-xl bg-amber-400/20 text-amber-300 border border-amber-400/30 shrink-0">
                <Tag className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <div className="text-[10px] font-black uppercase tracking-wider text-blue-300">
                  Shared Link Note / Instruction
                </div>
                <p className="text-xs sm:text-sm font-bold text-white break-words">
                  "{sharedNote}"
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setSharedNote(null);
                const url = new URL(window.location.href);
                url.searchParams.delete('note');
                window.history.replaceState({}, '', url.toString());
              }}
              className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white transition-colors cursor-pointer shrink-0"
              title="Dismiss note"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Lightweight, Schema-Compliant Breadcrumb Navigation (rendered on all views except homepage & not found) */}
        {activeView !== 'HOMEPAGE' && (activeView as string) !== 'NOT_FOUND' && (
          <BreadcrumbNavigation
            activeView={activeView}
            onNavigate={handleNavigate}
            selectedProduct={selectedProduct}
            selectedRfq={selectedRfqForModal}
            catalogCategory={catalogCategory}
            catalogSearch={catalogSearch}
            storefrontCompanyId={storefrontCompanyId}
            selectedBuyerId={selectedBuyerId}
            onClearProduct={() => setSelectedProduct(null)}
            onClearCategory={() => {
              setCatalogCategory('ALL');
              setCatalogSearch('');
            }}
            onBack={() => {
              if (selectedProduct) {
                setSelectedProduct(null);
              } else if (catalogCategory && catalogCategory !== 'ALL') {
                setCatalogCategory('ALL');
                setCatalogSearch('');
              } else {
                handleNavigate('HOMEPAGE');
              }
            }}
          />
        )}

        <GlobalErrorBoundary fallbackTitle="TradeHeaven Section View Recovery" onReset={() => setActiveView('HOMEPAGE')}>
          {activeView === 'HOMEPAGE' ? (
            <TradeWheelHomePage
              products={products}
              rfqs={rfqs}
              selectedCurrency={selectedCurrency}
              onSelectProduct={handleSelectProduct}
              onOpenStorefront={handleOpenStorefront}
              onContactSupplier={handleContactSupplier}
              onOpenCreateRfq={handleOpenCreateRfq}
              onNavigate={handleNavigate}
              onOpenLiveTool={handleOpenLiveTool}
              onSelectRfq={(rfq) => {
                setSelectedRfqId(rfq.id);
                setSelectedRfqForModal(rfq);
              }}
              onNavigateToCategory={(cat, sub) => {
                setCatalogCategory(cat || 'ALL');
                setCatalogSearch(sub || '');
                setActiveView('PRODUCT_DIRECTORY');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onNavigateToSuppliers={(sector) => {
                if (sector !== undefined) {
                  setCatalogSearch(sector);
                }
                setActiveView('SUPPLIERS_DIRECTORY');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onNavigateToBuyers={(query) => {
                if (query !== undefined) {
                  setCatalogSearch(query);
                }
                setActiveView('BUYERS_DIRECTORY');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onNavigateToRfqs={(query) => {
                if (query !== undefined) {
                  setCatalogSearch(query);
                }
                setActiveView('BUY_LEADS');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              isLoadingProducts={isLoadingInitialData && products.length === 0}
              currentUser={currentUser}
              onOpenRegisterFree={handleOpenRegisterFree}
              onSelectCountry={handleOpenCountryHub}
            />
          ) : (
          <React.Suspense key={activeView} fallback={<TradeHeavenDataLoader size="fullscreen" />}>
            {(() => {
              switch (activeView as string) {
              case 'ABOUT_US':
                return <AboutUs onNavigate={handleNavigate} />;
              case 'TRUST_SAFETY':
                return <TrustAndSafety />;
              case 'MEDIATOR_ENGINE':
                return <TradeHeavenMediatorView embedded={false} />;
              case 'INSIGHTS':
                return <InsightsBlog onNavigate={handleNavigate} currentUser={currentUser} onOpenAuthModal={() => setIsAuthModalOpen(true)} />;
              case 'PRODUCT_DIRECTORY':
                return (
                  <div id="product-directory-wrapper" className="space-y-6">
                    <ProductCatalog
                      products={products}
                      rfqs={rfqs}
                      selectedCurrency={selectedCurrency}
                      onSelectProduct={handleSelectProduct}
                      onOpenStorefront={handleOpenStorefront}
                      onContactSupplier={handleContactSupplier}
                      onSelectRfq={(rfq) => {
                        setSelectedRfqId(rfq.id);
                        setSelectedRfqForModal(rfq);
                      }}
                      onNavigateToBuyLeads={(q) => {
                        setCatalogSearch(q || '');
                        setActiveView('BUY_LEADS');
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      onRfqsUpdated={(updatedRfqs) => {
                        setRfqs(prev => {
                          const merged = mergeRfqLists(prev, updatedRfqs);
                          if (merged.length === prev.length) return prev;
                          return sortRfqsRealFirst(merged);
                        });
                      }}
                      showMatchedRfqs={true}
                      selectedCategory={catalogCategory}
                      onCategoryChange={setCatalogCategory}
                      initialSearch={catalogSearch}
                      isLoading={isLoadingInitialData && products.length === 0}
                      selectedSupplierTiers={selectedSupplierTiers}
                      onSupplierTiersChange={setSelectedSupplierTiers}
                      selectedCountries={selectedCountries}
                      onCountriesChange={setSelectedCountries}
                    />
                  </div>
                );

              case 'RFQ_HUB':
                return (
                  <RfqComparisonView
                    rfqs={rfqs}
                    selectedRfqId={selectedRfqId || rfqs[0]?.id || null}
                    onSelectRfqId={setSelectedRfqId}
                    selectedCurrency={selectedCurrency}
                    onOpenCreateRfq={handleOpenCreateRfq}
                    onAcceptQuote={(quote) => {
                      setActiveView('NEGOTIATION_ROOM');
                    }}
                    onOpenRfqModal={(rfq) => setSelectedRfqForModal(rfq)}
                    onOpenBuyerProfile={(buyerId) => {
                      setSelectedBuyerId(buyerId);
                      setActiveView('BUYER_PROFILE');
                    }}
                    onOpenNegotiation={() => setActiveView('NEGOTIATION_ROOM')}
                    currentUser={currentUser}
                    onOpenUpgradeModal={handleOpenMembershipUpgradeModal}
                    isLoading={isLoadingInitialData && rfqs.length === 0}
                    initialSearch={catalogSearch}
                  />
                );

              case 'SUPPLIER_MESSAGES':
                return (
                  <div className="w-full max-w-7xl min-w-0 mx-auto px-3 sm:px-6 py-4 sm:py-6">
                    {isAdmin ? (
                      <AdminBuyerChatDeskModule />
                    ) : (
                      <SupplierMessagesInbox currentUser={currentUser} />
                    )}
                  </div>
                );

              case 'NEGOTIATION_ROOM':
                return (
                  <TradeNegotiationChat
                    selectedCurrency={selectedCurrency}
                    onInitiateEscrow={handleInitiateEscrow}
                    currentUser={currentUser}
                    onOpenStorefront={handleOpenStorefront}
                    onOpenBuyerProfile={(buyerId) => {
                      setSelectedBuyerId(buyerId);
                      setActiveView('BUYER_PROFILE');
                    }}
                    onNavigate={handleNavigate}
                    onOpenContactModal={handleOpenContactModal}
                  />
                );

              case 'DASHBOARD':
              case 'SUPPLIER_DASHBOARD':
                if (currentUser?.role === 'SUPPLIER' || activeView === 'SUPPLIER_DASHBOARD') {
                  return (
                    <VerifiedSupplierDedicatedDashboard
                      currentUser={currentUser}
                      selectedCurrency={selectedCurrency}
                      products={products}
                      rfqs={rfqs}
                      onProductCreated={handleProductCreated}
                      onProductUpdated={handleProductUpdated}
                      onProductDeleted={handleProductDeleted}
                      onOpenStorefront={handleOpenStorefront}
                      onNavigate={handleNavigate}
                      onOpenCreateRfq={handleOpenCreateRfq}
                    />
                  );
                }
                return (
                  <BuyerSupplierDashboard
                    currentUser={currentUser}
                    currentUserRole={currentUser?.role || 'BUYER'}
                    selectedCurrency={selectedCurrency}
                    products={products}
                    rfqs={rfqs}
                    onProductCreated={handleProductCreated}
                    onProductUpdated={handleProductUpdated}
                    onProductDeleted={handleProductDeleted}
                    onOpenCreateRfq={handleOpenCreateRfq}
                    onOpenStorefront={handleOpenStorefront}
                    onNavigate={handleNavigate}
                    onSelectRfq={(rfq) => {
                      setSelectedRfqId(rfq.id);
                      setSelectedRfqForModal(rfq);
                    }}
                    onOpenUpgradeModal={() => setActiveView('PREMIUM_MEMBERSHIP')}
                  />
                );

              case 'INCOTERMS_CALCULATOR':
                return (
                  <IncotermsCalculator selectedCurrency={selectedCurrency} />
                );

              case 'PREMIUM_SERVICES':
              case 'PREMIUM_MEMBERSHIP':
                return (
                  <div className="space-y-8">
                    <PremiumServicesView
                      selectedCurrency={selectedCurrency}
                      onOpenPaymentCheckout={handleOpenPaymentCheckout}
                      onNavigateToAdmin={isAdmin ? () => handleNavigate('PLAN_PRICING_ADMIN') : undefined}
                    />
                    <CmsDynamicZone pageKey="premium-services" zoneKey="main" />
                  </div>
                );

              case 'SUCCESS_STORIES':
                return (
                  <div className="bg-white">
                    <VideoTestimonialsSection includeOrganizationSchema />
                    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 pb-12">
                      <CmsDynamicZone pageKey="success-stories" zoneKey="main" />
                    </div>
                  </div>
                );

              case 'POST_SELL_OFFER':
                return (
                  <PostSellOfferView
                    selectedCurrency={selectedCurrency}
                    currentUser={currentUser}
                    onProductCreated={handleProductCreated}
                    onNavigate={handleNavigate}
                  />
                );

              case 'BUY_LEADS':
                return (
                  <BuyLeadsView
                    selectedCurrency={selectedCurrency}
                    onSelectRfq={(rfq) => {
                      setSelectedRfqId(rfq.id);
                      setSelectedRfqForModal(rfq);
                    }}
                    onOpenCreateRfq={handleOpenCreateRfq}
                    currentUser={currentUser}
                    onOpenUpgradeModal={handleOpenMembershipUpgradeModal}
                    onOpenRegisterFree={handleOpenRegisterFree}
                    onNavigate={handleNavigate}
                    initialSearch={catalogSearch}
                    rfqs={rfqs}
                    products={products}
                    onRfqsUpdated={(updatedRfqs) => {
                      setRfqs(prev => {
                        const merged = mergeRfqLists(prev, updatedRfqs);
                        if (merged.length === prev.length) return prev;
                        return sortRfqsRealFirst(merged);
                      });
                    }}
                  />
                );

              case 'SEO_BLOG':
                return (
                  <TradeHeavenBlogPortal
                    initialSlug={selectedBlogSlug}
                    onSlugChange={(slug) => setSelectedBlogSlug(slug)}
                    onOpenBuyOrders={() => handleNavigate('BUY_LEADS')}
                    isAdmin={Boolean(isAdmin)}
                  />
                );

              case 'SUPPLIERS_DIRECTORY':
                return (
                  <SuppliersDirectoryView
                    selectedCurrency={selectedCurrency}
                    onOpenStorefront={handleOpenStorefront}
                    currentUser={currentUser}
                    onOpenUpgradeModal={() => setActiveView('PREMIUM_MEMBERSHIP')}
                    initialSearch={catalogSearch}
                  />
                );

              case 'BUYERS_DIRECTORY':
                return (
                  <BuyersDirectoryView
                    selectedCurrency={selectedCurrency}
                    onOpenBuyerProfile={(buyerId) => {
                      setSelectedBuyerId(buyerId);
                      setActiveView('BUYER_PROFILE');
                    }}
                    onOpenCreateRfq={handleOpenCreateRfq}
                    currentUser={currentUser}
                    onOpenUpgradeModal={() => setActiveView('PREMIUM_MEMBERSHIP')}
                    initialSearch={catalogSearch}
                  />
                );

              case 'BUYER_PROFILE':
                return (
                  <BuyerProfilePage
                    buyerId={selectedBuyerId || 'buyer-001'}
                    selectedCurrency={selectedCurrency}
                    onOpenCreateRfq={handleOpenCreateRfq}
                    currentUser={currentUser}
                    onOpenUpgradeModal={() => handleNavigate('PREMIUM_MEMBERSHIP')}
                    onNavigate={handleNavigate}
                    onOpenRfqModal={(rfq) => setSelectedRfqForModal(rfq)}
                  />
                );

              case 'REFUND_POLICY':
                return (
                  <RefundPolicyView onOpenContactModal={() => handleOpenContactModal({ targetType: 'GENERAL' })} />
                );

              case 'PRODUCT_LISTING_POLICY':
                return (
                  <ProductListingPolicyView
                    onNavigate={handleNavigate}
                    onOpenContactModal={handleOpenContactModal}
                  />
                );

              case 'PRIVACY_POLICY':
                return (
                  <PrivacyPolicyView
                    onNavigate={handleNavigate}
                    onOpenContactModal={handleOpenContactModal}
                  />
                );

              case 'TERMS_OF_USE':
                return (
                  <TermsOfUseView
                    onNavigate={handleNavigate}
                    onOpenContactModal={handleOpenContactModal}
                  />
                );

              case 'ONBOARD_WITH_US':
                return (
                  <OnboardWithUsPage
                    currentUser={currentUser}
                    onLogin={user => setCurrentUser(user)}
                    onNavigate={handleNavigate}
                    onOpenCreateRfq={handleOpenCreateRfq}
                  />
                );

              case 'LANDING_PAGE':
                return (
                  <LandingPageView
                    onNavigate={handleNavigate}
                    onOpenCreateRfq={handleOpenCreateRfq}
                    onCategorySelect={() => {
                      handleNavigate('PRODUCT_DIRECTORY');
                    }}
                  />
                );

              case 'VENDOR_PROFILE': {
                const resolvedVendorCompanyId = storefrontCompanyId || resolveUserStorefrontId(currentUser);
                return (
                  <React.Suspense fallback={<div className="py-16 text-center text-sm text-slate-500">Loading verified supplier storefront...</div>}>
                    <SupplierStorefrontPage
                      companyId={resolvedVendorCompanyId}
                      products={products}
                      selectedCurrency={selectedCurrency}
                      onSelectProduct={handleSelectProduct}
                      onOpenCreateRfq={handleOpenCreateRfq}
                      currentUser={currentUser}
                      onOpenUpgradeModal={() => handleNavigate('PREMIUM_MEMBERSHIP')}
                      onNavigate={handleNavigate}
                      onOpenStorefront={handleOpenStorefront}
                    />
                  </React.Suspense>
                );
              }

              case 'VERIFY_COMPANY': {
                const vMatch = typeof window !== 'undefined' ? window.location.pathname.match(/^\/verify\/([^/]+)\/?$/i) : null;
                const vSlug = vMatch?.[1] ? decodeURIComponent(vMatch[1]) : String(storefrontCompanyId || '');
                return (
                  <React.Suspense fallback={<div className="py-16 text-center text-sm text-slate-500">Loading verification record...</div>}>
                    <VerifyCompanyPage
                      slug={vSlug}
                      onNavigateCompany={(slug) => {
                        window.history.pushState({}, '', `/company/${encodeURIComponent(slug)}`);
                        setStorefrontCompanyId(resolveSupplierId(slug));
                        setActiveView('VENDOR_PROFILE');
                      }}
                      onNavigateProducts={(slug) => {
                        window.history.pushState({}, '', `/company/${encodeURIComponent(slug)}/products`);
                        setStorefrontCompanyId(resolveSupplierId(slug));
                        setActiveView('VENDOR_PROFILE');
                      }}
                      onNavigateDirectory={() => handleNavigate('SUPPLIERS_DIRECTORY')}
                    />
                  </React.Suspense>
                );
              }

              case 'DEDICATED_STOREFRONT': {
                const resolvedVendorCompanyId = storefrontCompanyId || resolveUserStorefrontId(currentUser);
                return (
                  <React.Suspense fallback={<div className="py-16 text-center text-sm text-slate-500">Loading verified supplier storefront...</div>}>
                    <SupplierStorefrontPage
                      companyId={resolvedVendorCompanyId}
                      products={products}
                      selectedCurrency={selectedCurrency}
                      onSelectProduct={handleSelectProduct}
                      onOpenCreateRfq={handleOpenCreateRfq}
                      currentUser={currentUser}
                      onOpenUpgradeModal={() => handleNavigate('PREMIUM_MEMBERSHIP')}
                      onNavigate={handleNavigate}
                      onOpenStorefront={handleOpenStorefront}
                    />
                  </React.Suspense>
                );
              }

              case 'COUNTRY_HUB':
                return (
                  <CountryTradeHubView
                    initialCountryId={selectedCountryHubId}
                    products={products}
                    rfqs={rfqs}
                    onCountryChange={syncCountryHubUrl}
                    onSelectProduct={handleSelectProduct}
                    onOpenStorefront={handleOpenStorefront}
                    onOpenProductModal={(title) => {
                      const prod = products.find(p => p && p.title && p.title.toLowerCase().includes((title || '').toLowerCase()));
                      if (prod) setSelectedProduct(prod);
                      else handleOpenContactModal({ targetType: 'GENERAL', targetTitle: `Inquiry: ${title}` });
                    }}
                    onOpenRfqModal={(title) => {
                      handleOpenCreateRfq();
                    }}
                    onOpenContactModal={(supName, cName) => {
                      handleOpenContactModal({
                        targetType: 'SUPPLIER',
                        supplierCompany: cName,
                        targetTitle: `Inquiry for ${supName} (${cName})`
                      });
                    }}
                    onPostRfqForCountry={(req) => {
                      handleOpenCreateRfq();
                    }}
                    onViewAllBuyers={(countryName) => {
                      setCatalogSearch(countryName);
                      setActiveView('BUY_LEADS');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                  />
                );

              case 'MAIL_DELIVERY_HISTORY':
                return (
                  <AdminRouteGuard
                    currentUser={currentUser}
                    onOpenAuthModal={() => setIsAuthModalOpen(true)}
                    onNavigate={handleNavigate}
                    title="Mail Delivery History & Telemetry Hub"
                    description="Email delivery telemetry, SMTP status logs, and open/click tracking are restricted to verified System Administrators."
                    targetViewName="MAIL_DELIVERY_HISTORY"
                  >
                    <MailDeliveryHistoryPage
                      currentUser={currentUser}
                      onOpenAuthModal={() => setIsAuthModalOpen(true)}
                      onNavigate={handleNavigate}
                    />
                  </AdminRouteGuard>
                );

              case 'RENEWAL_INSIGHTS':
                return (
                  <AdminRouteGuard
                    currentUser={currentUser}
                    onOpenAuthModal={() => setIsAuthModalOpen(true)}
                    onNavigate={handleNavigate}
                    title="Mail Open Rate & Renewal Analytics"
                    description="Email campaign telemetry, open rates, and renewal conversion analytics are restricted to verified System Administrators."
                    targetViewName="RENEWAL_INSIGHTS"
                  >
                    <AdminDashboard
                      initialTab="RENEWAL_INSIGHTS"
                      currentUser={currentUser}
                      onNavigate={handleNavigate}
                      selectedCurrency={selectedCurrency}
                      onOpenPaymentCheckout={handleOpenPaymentCheckout}
                      onUpdateCurrentUser={setCurrentUser}
                    />
                  </AdminRouteGuard>
                );

              case 'RENEWAL_EMAIL_EDITOR':
                return (
                  <AdminRouteGuard
                    currentUser={currentUser}
                    onOpenAuthModal={() => setIsAuthModalOpen(true)}
                    onNavigate={handleNavigate}
                    title="Renewal Email HTML Editor"
                    description="The Renewal Email HTML Editor and campaign dispatch controls are restricted to verified System Administrators."
                    targetViewName="RENEWAL_EMAIL_EDITOR"
                  >
                    <AdminDashboard
                      initialTab="RENEWAL_EMAIL_HTML_EDITOR"
                      currentUser={currentUser}
                      onNavigate={handleNavigate}
                      selectedCurrency={selectedCurrency}
                      onOpenPaymentCheckout={handleOpenPaymentCheckout}
                      onUpdateCurrentUser={setCurrentUser}
                    />
                  </AdminRouteGuard>
                );

              case 'CLIENT_ADMIN':
                return (
                  <AdminRouteGuard
                    currentUser={currentUser}
                    onOpenAuthModal={() => setIsAuthModalOpen(true)}
                    onNavigate={handleNavigate}
                    title="Administrator Control Portal"
                    description="The Administrator Control Portal is restricted to verified System Administrators."
                    targetViewName="CLIENT_ADMIN"
                  >
                    <AdminDashboard
                      initialTab="ADMIN_MENU_OVERVIEW"
                      currentUser={currentUser}
                      onNavigate={handleNavigate}
                      selectedCurrency={selectedCurrency}
                      onOpenPaymentCheckout={handleOpenPaymentCheckout}
                      onUpdateCurrentUser={setCurrentUser}
                    />
                  </AdminRouteGuard>
                );

              case 'BULK_ENTITY_CRM':
                return (
                  <AdminRouteGuard
                    currentUser={currentUser}
                    onOpenAuthModal={() => setIsAuthModalOpen(true)}
                    onNavigate={handleNavigate}
                    title="Bulk Lead & Entity CRM Management"
                    description="Upload, validate, edit, assign, and bulk-sync B2B buyer leads, suppliers, RFQs, and trade records."
                    targetViewName="BULK_ENTITY_CRM"
                  >
                    <AdminDashboard
                      initialTab="CRM"
                      currentUser={currentUser}
                      onNavigate={handleNavigate}
                      selectedCurrency={selectedCurrency}
                      onOpenPaymentCheckout={handleOpenPaymentCheckout}
                      onUpdateCurrentUser={setCurrentUser}
                    />
                  </AdminRouteGuard>
                );

              case 'PLAN_PRICING_ADMIN':
                return (
                  <AdminRouteGuard
                    currentUser={currentUser}
                    onOpenAuthModal={() => setIsAuthModalOpen(true)}
                    onNavigate={handleNavigate}
                    title="Plan & Pricing Engine (Tiers & Subscriptions)"
                    description="Configure SaaS membership tiers, platform API rate limits, and Stripe synchronization with verified administrator credentials."
                    targetViewName="PLAN_PRICING_ADMIN"
                  >
                    <AdminDashboard
                      initialTab="PRICING"
                      currentUser={currentUser}
                      onNavigate={handleNavigate}
                      selectedCurrency={selectedCurrency}
                      onOpenPaymentCheckout={handleOpenPaymentCheckout}
                      onUpdateCurrentUser={setCurrentUser}
                    />
                  </AdminRouteGuard>
                );

              case 'CMS_MANAGEMENT':
                return (
                  <AdminRouteGuard
                    currentUser={currentUser}
                    onOpenAuthModal={() => setIsAuthModalOpen(true)}
                    onNavigate={handleNavigate}
                    title="Full-Site CMS & Access Permissions"
                    description="The Full-Site CMS Editor and RBAC Governance Matrix are restricted to verified System Administrators."
                    targetViewName="CMS_MANAGEMENT"
                  >
                    <AdminDashboard
                      initialTab="CMS"
                      currentUser={currentUser}
                      onNavigate={handleNavigate}
                      selectedCurrency={selectedCurrency}
                      onOpenPaymentCheckout={handleOpenPaymentCheckout}
                      onUpdateCurrentUser={setCurrentUser}
                    />
                  </AdminRouteGuard>
                );

              case 'PRODUCT_IMAGE_ADMIN':
                return (
                  <AdminRouteGuard
                    currentUser={currentUser}
                    onOpenAuthModal={() => setIsAuthModalOpen(true)}
                    onNavigate={handleNavigate}
                    title="Dedicated Product Image Management & Upload System"
                    description="Change or upload new images in JPG or any format for all listed products across the marketplace."
                    targetViewName="PRODUCT_IMAGE_ADMIN"
                  >
                    <AdminDashboard
                      initialTab="PRODUCT_IMAGE_SYSTEM"
                      currentUser={currentUser}
                      onNavigate={handleNavigate}
                      selectedCurrency={selectedCurrency}
                      onOpenPaymentCheckout={handleOpenPaymentCheckout}
                      onUpdateCurrentUser={setCurrentUser}
                    />
                  </AdminRouteGuard>
                );

              case 'WALLET_TOPUP':
                return (
                  <DedicatedTopUpWalletPage
                    currentUser={currentUser}
                    selectedCurrency={selectedCurrency}
                    onNavigate={handleNavigate}
                    onOpenStorefront={handleOpenStorefront}
                  />
                );

              case 'SUPPLIER_WITHDRAWAL':
                return (
                  <SupplierBankWithdrawalLandingPage
                    currentUser={currentUser}
                    selectedCurrency={selectedCurrency}
                    onNavigate={handleNavigate}
                    onOpenUpgradeModal={handleOpenMembershipUpgradeModal}
                  />
                );

              case 'DIRECT_TRANSFER_GUIDE':
                return (
                  <DirectSiteTransferGuidePage
                    currentUser={currentUser}
                    onNavigate={handleNavigate}
                    onOpenStorefront={handleOpenStorefront}
                  />
                );

              case 'TRADE_ASSURANCE_CERTIFICATE':
                return (
                  <TradeAssuranceCertificateView
                    selectedCurrency={selectedCurrency}
                    currentUser={currentUser}
                    onOpenPaymentCheckout={handleOpenPaymentCheckout}
                    onOpenStorefront={handleOpenStorefront}
                    onNavigate={handleNavigate}
                  />
                );

              case 'TRADE_ASSURANCE_PROGRAM':
                return (
                  <TradeAssuranceProgramPage
                    onNavigate={handleNavigate}
                  />
                );

              case 'VERIFICATION_STANDARDS':
                return (
                  <VerificationStandardsPage
                    onNavigate={handleNavigate}
                  />
                );

              case 'US_WHOLESALE_HUB':
                return (
                  <UsWholesaleHubPage
                    slug={selectedWholesaleSlug}
                    products={products}
                    onNavigate={handleNavigate}
                    onSelectSlug={(nextSlug) => setSelectedWholesaleSlug(nextSlug)}
                    onSelectProduct={handleSelectProduct}
                    onOpenCreateRfq={handleOpenCreateRfq}
                  />
                );

              case 'CORRIDORS':
                return (
                  <CorridorsHubPage
                    onNavigate={handleNavigate}
                    onOpenCreateRfq={handleOpenCreateRfq}
                  />
                );

              case 'NOT_FOUND':
                return (
                  <NotFoundView
                    attemptedView={typeof window !== 'undefined' ? window.location.pathname : initialPath}
                    onNavigate={handleNavigate}
                    onOpenContactModal={() => handleOpenContactModal({ targetType: 'GENERAL' })}
                  />
                );

              case 'B2B_TRUST_CERTIFICATE':
                return (
                  <B2BTrustCertificatePage
                    selectedCurrency={selectedCurrency}
                    currentUser={currentUser}
                    onOpenPaymentCheckout={handleOpenPaymentCheckout}
                    onNavigate={handleNavigate}
                  />
                );

              case 'CUSTOM_PAGE': {
                const targetSlug = String(selectedCustomPageSlug || '').trim().toLowerCase();
                const allCustomPages = Array.isArray(siteContent?.customPages) ? siteContent.customPages : [];
                const matchedCustomPage = allCustomPages.find(
                  cp => cp && cp.slug.toLowerCase() === targetSlug
                );
                const canViewPage = Boolean(
                  matchedCustomPage && (matchedCustomPage.status === 'PUBLISHED' || isAdmin)
                );
                if (!canViewPage || !matchedCustomPage) {
                  const matchedCmsPage = cmsPages.find(
                    cp => cp && cp.slug.toLowerCase() === targetSlug && (Number(cp.is_published) === 1 || isAdmin)
                  );
                  if (matchedCmsPage) {
                    return (
                      <section className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
                        <header className="border-b border-slate-200 pb-6 flex flex-col gap-3">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <button
                              type="button"
                              onClick={() => handleNavigate('HOMEPAGE')}
                              className="text-xs font-semibold uppercase tracking-wider text-amber-700 hover:text-amber-800 cursor-pointer"
                            >
                              Back to Marketplace
                            </button>
                            {Number(matchedCmsPage.is_published) !== 1 && isAdmin && (
                              <span className="px-2.5 py-1 rounded bg-amber-100 text-amber-900 text-xs font-semibold">
                                Draft Preview (Admin Only)
                              </span>
                            )}
                          </div>
                          <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight">
                            {matchedCmsPage.title}
                          </h1>
                          {matchedCmsPage.meta_description && (
                            <p className="text-base text-slate-600 max-w-3xl leading-relaxed">
                              {matchedCmsPage.meta_description}
                            </p>
                          )}
                        </header>
                        <CmsDynamicZone
                          pageKey={`p:${matchedCmsPage.slug}`}
                          zoneKey="main"
                          className="space-y-6"
                        />
                      </section>
                    );
                  }
                  return (
                    <NotFoundView
                      attemptedView={targetSlug}
                      onNavigate={handleNavigate}
                      onOpenContactModal={() => handleOpenContactModal({ targetType: 'GENERAL' })}
                    />
                  );
                }
                return (
                  <CustomPageRenderer
                    page={matchedCustomPage}
                    selectedCurrency={selectedCurrency}
                    products={products}
                    rfqs={rfqs}
                    onNavigate={handleNavigate}
                    onSelectProduct={handleSelectProduct}
                    onOpenStorefront={handleOpenStorefront}
                    onSelectRfq={(rfq) => {
                      setSelectedRfqId(rfq.id);
                      setSelectedRfqForModal(rfq);
                    }}
                    onOpenCreateRfq={handleOpenCreateRfq}
                    onOpenContactModal={handleOpenContactModal}
                    onOpenRegisterFree={handleOpenRegisterFree}
                    isAdmin={Boolean(isAdmin)}
                    onEditInBuilder={(pageId) => {
                      try {
                        sessionStorage.setItem('th_edit_custom_page_id', pageId);
                      } catch {}
                      handleNavigate('CLIENT_ADMIN', { tab: 'CUSTOM_PAGE_BUILDER', editPage: pageId });
                    }}
                  />
                );
              }

              default:
                return (
                  <TradeWheelHomePage
                    products={products}
                    rfqs={rfqs}
                    selectedCurrency={selectedCurrency}
                    onSelectProduct={handleSelectProduct}
                    onOpenStorefront={handleOpenStorefront}
                    onContactSupplier={handleContactSupplier}
                    onOpenCreateRfq={handleOpenCreateRfq}
                    onNavigate={handleNavigate}
                    onOpenLiveTool={handleOpenLiveTool}
                    onSelectRfq={(rfq) => {
                      setSelectedRfqId(rfq.id);
                      setSelectedRfqForModal(rfq);
                    }}
                    onNavigateToCategory={(cat, sub) => {
                      setCatalogCategory(cat || 'ALL');
                      setCatalogSearch(sub || '');
                      setActiveView('PRODUCT_DIRECTORY');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    onNavigateToSuppliers={() => {
                      setActiveView('SUPPLIERS_DIRECTORY');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    onNavigateToRfqs={() => {
                      setActiveView('BUY_LEADS');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    isLoadingProducts={isLoadingInitialData && products.length === 0}
                    currentUser={currentUser}
                    onOpenRegisterFree={handleOpenRegisterFree}
                    onSelectCountry={handleOpenCountryHub}
                  />
                );
            }
          })()}
          </React.Suspense>
          )}
        </GlobalErrorBoundary>
      </main>

      {/* 4. OFFICIAL SOCIAL & WHATSAPP NETWORK BAR */}
      <div className="w-full px-4 sm:px-6 lg:px-10 xl:px-12 pb-8">
        <TradeHeavenSocialBar onContactClick={() => handleOpenContactModal({ targetType: 'GENERAL' })} />
      </div>

      {activeView === 'HOMEPAGE' && (
        <div>
          <React.Suspense fallback={null}>
            <VideoTestimonialsSection
              compact
              includeOrganizationSchema={false}
              onBrowseAllClick={() => handleNavigate('SUCCESS_STORIES')}
            />
          </React.Suspense>
          <CmsDynamicZone pageKey="home" zoneKey="main" className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 pb-8" />
        </div>
      )}

      <CmsDynamicZone pageKey="global-footer" zoneKey="above" className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 pb-6" />
      <AdminLiveEditBar
        currentPageKey={
          activeView === 'HOMEPAGE'
            ? 'home'
            : activeView === 'PREMIUM_SERVICES' || activeView === 'PREMIUM_MEMBERSHIP'
              ? 'premium-services'
              : activeView === 'SUCCESS_STORIES'
                ? 'success-stories'
                : activeView === 'CUSTOM_PAGE' && selectedCustomPageSlug
                  ? `p:${selectedCustomPageSlug}`
                  : activeView.toLowerCase()
        }
      />

      {/* 5. GLOBAL FOOTER */}
      <div>
        <TradeHeavenFooter
          onNavigate={handleNavigate}
          onContactClick={() => handleOpenContactModal({ targetType: 'GENERAL' })}
          currentUser={currentUser}
          onOpenAuthModal={() => setIsAuthModalOpen(true)}
        />
      </div>

      {/* 6. REAL-TIME AI LIVE CHAT & WHATSAPP DESK WIDGET (Deferred post-paint so homepage LCP/TBT stay near-zero; hidden in Negotiation Room to prevent overlapping chat/actions) */}
      {isPostPaintReady &&
        activeView !== 'CLIENT_ADMIN' &&
        activeView !== 'PRODUCT_IMAGE_ADMIN' &&
        activeView !== 'NEGOTIATION_ROOM' &&
        activeView !== 'VENDOR_PROFILE' &&
        !selectedProduct &&
        !quickInquiryTarget && (
          <React.Suspense fallback={null}>
            <TradeHeavenLiveChatWidget
              currentUser={currentUser}
              activeView={activeView}
              onOpenContactModal={() => handleOpenContactModal({ targetType: 'GENERAL' })}
              onOpenRfqModal={handleOpenCreateRfq}
              onOpenStorefront={handleOpenStorefront}
            />
          </React.Suspense>
        )}

      {/* 6.5 GLOBAL BACKGROUND AUTO-FIX STATUS INDICATOR (Admin-only lazy chunk) */}
      {isAdmin && (
        <React.Suspense fallback={null}>
          <GlobalBackgroundAutoFixIndicator
            currentView={activeView}
            onNavigateToStudio={() => {
              handleNavigate('PRODUCT_IMAGE_ADMIN');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        </React.Suspense>
      )}

      {/* 7. GLOBAL PERSISTENT MOBILE BOTTOM NAVIGATION BAR (< md) */}
      <nav
        id="global-mobile-bottom-nav"
        aria-label="Mobile Marketplace Navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-white/98 border-t border-slate-200 shadow-[0_-6px_20px_-6px_rgba(15,23,42,0.12)] px-1.5 py-1"
      >
        <div className="grid grid-cols-5 items-center max-w-md mx-auto gap-0.5">
          <button
            type="button"
            onClick={() => {
              handleNavigate('HOMEPAGE');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className={`flex flex-col items-center justify-center py-1 px-1 rounded-xl transition-all cursor-pointer ${
              activeView === 'HOMEPAGE' || activeView === 'MARKETPLACE_HOME' || activeView === 'LANDING_PAGE'
                ? 'text-blue-600 bg-blue-50/80 font-bold'
                : 'text-slate-600 hover:text-slate-900 font-medium'
            }`}
          >
            <Home className="w-4 h-4" />
            <span className="text-[10px] mt-0.5 leading-tight truncate">Home</span>
          </button>

          <button
            type="button"
            onClick={() => {
              handleNavigate('PRODUCT_DIRECTORY');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className={`flex flex-col items-center justify-center py-1 px-1 rounded-xl transition-all cursor-pointer ${
              activeView === 'PRODUCT_DIRECTORY'
                ? 'text-blue-600 bg-blue-50/80 font-bold'
                : 'text-slate-600 hover:text-slate-900 font-medium'
            }`}
          >
            <Package className="w-4 h-4" />
            <span className="text-[10px] mt-0.5 leading-tight truncate">Products</span>
          </button>

          <button
            type="button"
            onClick={() => {
              handleNavigate('BUY_LEADS');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className={`relative flex flex-col items-center justify-center py-1 px-1 rounded-xl transition-all cursor-pointer ${
              activeView === 'BUY_LEADS' || activeView === 'RFQ_HUB'
                ? 'text-emerald-600 bg-emerald-50/80 font-bold'
                : 'text-slate-600 hover:text-slate-900 font-medium'
            }`}
          >
            <div className="relative">
              <FileText className="w-4 h-4" />
              <span className="absolute -top-1 -right-2.5 px-1 min-w-[14px] h-3.5 rounded-full bg-emerald-600 text-white text-[8px] font-black flex items-center justify-center">
                {rfqs.length > 99 ? '99+' : rfqs.length}
              </span>
            </div>
            <span className="text-[10px] mt-0.5 leading-tight truncate">RFQs</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (!currentUser) {
                setAuthModalMode('LOGIN');
                setIsAuthModalOpen(true);
                return;
              }
              const email = (currentUser.email || '').toLowerCase();
              const id = (currentUser.id || '').toLowerCase();
              const name = (currentUser.name || '').toLowerCase();
              const isMelissa = email.includes('melissa') || id.includes('melissa') || name.includes('melissa');
              const plan = ((currentUser as any)?.plan || (currentUser as any)?.tier || '').toLowerCase();
              const isBasic = isMelissa || (!plan.includes('vip') && !plan.includes('enterprise'));

              if (isBasic) {
                setVipModalBalance(isMelissa ? '$50,000.00 USD' : '$0.00 USD');
                setIsVipWithdrawalModalOpen(true);
              } else {
                handleNavigate('SUPPLIER_WITHDRAWAL');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }
            }}
            className={`flex flex-col items-center justify-center py-1 px-1 rounded-xl transition-all cursor-pointer ${
              activeView === 'SUPPLIER_WITHDRAWAL' || activeView === 'WALLET_TOPUP'
                ? 'text-indigo-600 bg-indigo-50/80 font-bold'
                : 'text-slate-600 hover:text-slate-900 font-medium'
            }`}
          >
            <Landmark className="w-4 h-4" />
            <span className="text-[10px] mt-0.5 leading-tight truncate">Withdraw</span>
          </button>

          <button
            type="button"
            onClick={() => {
              handleNavigate('DASHBOARD');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className={`relative flex flex-col items-center justify-center py-1 px-1 rounded-xl transition-all cursor-pointer ${
              activeView === 'DASHBOARD'
                ? 'text-blue-600 bg-blue-50/80 font-bold'
                : 'text-slate-600 hover:text-slate-900 font-medium'
            }`}
          >
            <div className="relative">
              <LayoutDashboard className="w-4 h-4" />
              {currentUser && (
                <span className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-emerald-500 ring-1 ring-white" />
              )}
            </div>
            <span className="text-[10px] mt-0.5 leading-tight truncate">Dashboard</span>
          </button>
        </div>
      </nav>

      {/* 8. QUICK SECTION LIVE EDIT MODAL (Strictly Creator & Admin Only) */}
      

      {/* 9. ALL MODALS */}
      <React.Suspense fallback={null}>
        {selectedProduct && (
          <ProductDetailModal
            product={selectedProduct}
            onClose={() => setSelectedProduct(null)}
            selectedCurrency={selectedCurrency}
            onOpenStorefront={handleOpenStorefront}
            onStartNegotiation={() => {
              setSelectedProduct(null);
              setActiveView('NEGOTIATION_ROOM');
            }}
          />
        )}

        {selectedRfqForModal && (
          <RfqDetailModal
            rfq={selectedRfqForModal}
            selectedCurrency={selectedCurrency}
            onClose={() => setSelectedRfqForModal(null)}
            currentUser={currentUser}
            onOpenRegisterFree={handleOpenRegisterFree}
            onOpenUpgradeModal={() => {
              const targetRfq = selectedRfqForModal;
              setSelectedRfqForModal(null);
              handleOpenMembershipUpgradeModal(targetRfq || undefined);
            }}
            onOpenBuyerProfile={(buyerId) => {
              setSelectedRfqForModal(null);
              setSelectedBuyerId(buyerId);
              setActiveView('BUYER_PROFILE');
            }}
            onOpenNegotiation={() => {
              setSelectedRfqForModal(null);
              setActiveView('NEGOTIATION_ROOM');
            }}
            onAcceptQuote={(quote) => {
              setSelectedRfqForModal(null);
              setActiveView('NEGOTIATION_ROOM');
            }}
          />
        )}

        {quickInquiryTarget && (
          <SupplierDirectDeskWidget
            mode="drawer"
            initialOpen={true}
            initialActionType={quickInquiryTarget.actionType || 'Quote Request'}
            preselectedProduct={quickInquiryTarget.product || null}
            company={{
              id: quickInquiryTarget.companyId,
              slug: quickInquiryTarget.slug,
              companyName: quickInquiryTarget.companyName,
              country: quickInquiryTarget.country,
              city: quickInquiryTarget.city,
              primaryCategory: quickInquiryTarget.primaryCategory,
              contactEmail: quickInquiryTarget.contactEmail,
              isContactMasked: quickInquiryTarget.isContactMasked,
            }}
            supplierProducts={products.filter(
              (p) => p.supplierId === quickInquiryTarget.companyId
            )}
            onClose={() => setQuickInquiryTarget(null)}
            onNavigateCompanyPage={(cid) => handleOpenStorefront(cid)}
          />
        )}

        {isCreateRfqOpen && (
          <RfqCreationModal
            isOpen={isCreateRfqOpen}
            onClose={() => setIsCreateRfqOpen(false)}
            selectedCurrency={selectedCurrency}
            onSubmitRfq={handleRfqCreated}
            onRfqCreated={handleRfqCreated}
          />
        )}

        {contactModalConfig.isOpen && (
          <UnifiedContactInquiryModal
            isOpen={contactModalConfig.isOpen}
            onClose={handleCloseContactModal}
            targetType={contactModalConfig.targetType}
            targetId={contactModalConfig.targetId}
            targetTitle={contactModalConfig.targetTitle}
            targetSubtitle={contactModalConfig.targetSubtitle}
            contactEmail={contactModalConfig.contactEmail}
            contactPhone={contactModalConfig.contactPhone}
            supplierCompany={contactModalConfig.supplierCompany}
            initialQuantity={contactModalConfig.initialQuantity}
            initialPrice={contactModalConfig.initialPrice}
            onSuccess={() => {
              fetchRFQs();
            }}
          />
        )}

        {isAuthModalOpen && (
          <AuthModal
            isOpen={isAuthModalOpen}
            onClose={() => setIsAuthModalOpen(false)}
            currentUser={currentUser}
            initialMode={authModalMode}
            onNavigate={handleNavigate}
            onLogin={user => {
              setCurrentUser(user);
            }}
            onLogout={() => {
              logout();
            }}
          />
        )}

        {isUpgradeModalOpen && (
          <MembershipUpgradeModal
            isOpen={isUpgradeModalOpen}
            onClose={() => setIsUpgradeModalOpen(false)}
            rfq={upgradeModalRfq}
            selectedCurrency={selectedCurrency}
            onSelectPlanCheckout={handleOpenPaymentCheckout}
            onViewAllPlans={() => {
              setIsUpgradeModalOpen(false);
              setActiveView('PREMIUM_MEMBERSHIP');
            }}
          />
        )}

        {isVipWithdrawalModalOpen && (
          <VipWithdrawalRequiredModal
            isOpen={isVipWithdrawalModalOpen}
            onClose={() => setIsVipWithdrawalModalOpen(false)}
            userName={currentUser?.name || 'Guest User'}
            companyName={currentUser?.companyName || 'Trade Heaven Member'}
            balanceFormatted={vipModalBalance}
            onUpgrade={() => {
              setIsVipWithdrawalModalOpen(false);
              setIsUpgradeModalOpen(true);
            }}
          />
        )}

        {Boolean(checkoutData) && (
          <PaymentCheckoutModal
            isOpen={Boolean(checkoutData)}
            onClose={() => setCheckoutData(null)}
            checkoutData={checkoutData}
            selectedCurrency={selectedCurrency}
            onNavigate={handleNavigate}
            onPaymentSuccess={orderId => {
            const isMembershipOrSubscription =
              !checkoutData ||
              checkoutData.type === 'SUBSCRIPTION' ||
              checkoutData.type === 'MEMBERSHIP' ||
              checkoutData.title?.toLowerCase().includes('renewal') ||
              checkoutData.title?.toLowerCase().includes('membership') ||
              checkoutData.planId?.toLowerCase().includes('renewal') ||
              checkoutData.planId?.toLowerCase().includes('vip');

            const companyName =
              checkoutData?.supplierCompany ||
              currentUser?.companyName ||
              'ACE Intermediary';

            if (currentUser && isMembershipOrSubscription) {
              setCurrentUser({
                ...currentUser,
                isPremium: true,
                membershipStatus: 'paid',
                tier: 'VIP',
                isVerified: true
              });
            }

            setRenewalSuccessToast({
              orderId,
              companyName,
              decisionMakerName: checkoutData?.decisionMakerName,
              planTitle: checkoutData?.title || 'VIP Membership Renewal',
              paymentMethod: checkoutData?.preferredPaymentMethod || 'Debit Card'
            });

            // Sync conversion status with Admin Renewal Insights
            const targetEmail =
              checkoutData?.clientEmail || currentUser?.email || 'ezekiahali355@gmail.com';
            fetch('/api/v1/admin/renewal-insights/track', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                email: targetEmail,
                eventType: 'CONVERT',
                orderId
              })
            }).catch(() => {});

            addNotification({
              type: 'ORDER',
              title: 'Membership Renewal Complete — Account Updated',
              message: `Account status for ${companyName} is now updated to Active VIP (Ref: ${orderId}). You can now access all your new membership benefits and priority trade deals.`,
              linkView: 'BUY_LEADS'
            });
          }}
          />
        )}

        {renewalSuccessToast && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-6 right-6 z-[100] max-w-md w-[calc(100vw-2rem)] bg-slate-900 text-white border border-emerald-500/50 rounded-2xl shadow-2xl p-4 sm:p-5 animate-in fade-in slide-in-from-bottom-4 duration-200"
          >
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center shrink-0 mt-0.5">
                <CheckCircle2 className="w-5 h-5 text-emerald-400" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    Membership Renewed • Status Updated
                  </span>
                  <button
                    type="button"
                    onClick={() => setRenewalSuccessToast(null)}
                    className="text-slate-400 hover:text-white p-1 rounded-lg transition-colors cursor-pointer"
                    aria-label="Dismiss notification"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <h4 className="text-sm font-black text-white mt-1.5 leading-snug">
                  Account Status Updated for {renewalSuccessToast.companyName}!
                </h4>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                  Your membership renewal payment (<span className="font-mono text-emerald-300 font-bold">{renewalSuccessToast.orderId}</span>) succeeded. Your account status is now updated and you can immediately access your new VIP benefits, priority Golden Leads, and Verification-Backed Trade Assurance support.
                </p>
                <div className="mt-3 pt-2.5 border-t border-slate-800 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-400 truncate">
                    {renewalSuccessToast.decisionMakerName
                      ? `Attn: ${renewalSuccessToast.decisionMakerName}`
                      : renewalSuccessToast.planTitle}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setCheckoutData(null);
                      setRenewalSuccessToast(null);
                      handleNavigate('BUY_LEADS');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black tracking-wide transition-colors shrink-0 cursor-pointer"
                  >
                    Access New Benefits →
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {isDbModalOpen && (
          <BackendDataManagementModal
            isOpen={isDbModalOpen}
            onClose={() => setIsDbModalOpen(false)}
            currentUser={currentUser}
            onOpenAuthModal={() => {
              setAuthModalMode('LOGIN');
              setIsAuthModalOpen(true);
            }}
          />
        )}

        {shareModalConfig.isOpen && (
          <CustomShareModal
            isOpen={shareModalConfig.isOpen}
            onClose={() => setShareModalConfig(prev => ({ ...prev, isOpen: false }))}
            target={shareModalConfig.target}
          />
        )}

        {contactBuyerModalRfq && (
          <ContactBuyerModal
            isOpen={Boolean(contactBuyerModalRfq)}
            onClose={() => setContactBuyerModalRfq(null)}
            rfq={contactBuyerModalRfq}
            currentUser={currentUser}
            onOpenChat={(target) => setDirectChatTarget(target)}
            onOpenUpgradeModal={handleOpenMembershipUpgradeModal}
            onOpenRegisterFree={handleOpenRegisterFree}
            onOpenLogin={() => {
              setAuthModalMode('LOGIN');
              setIsAuthModalOpen(true);
            }}
            onViewRfqDetails={(rfq) => {
              setSelectedRfqId(rfq.id);
              setSelectedRfqForModal(rfq);
            }}
          />
        )}

        {directChatTarget && (
          <BuyLeadDirectChatModal
            isOpen={Boolean(directChatTarget)}
            onClose={() => setDirectChatTarget(null)}
            lead={directChatTarget}
            currentUser={currentUser}
          />
        )}

        {activeAdminImageInspector && isAdmin && isStrictAdminSessionActive() && (
          <AdminQuickImageInspectorModal
            product={{
              id: activeAdminImageInspector.id,
              title: activeAdminImageInspector.title,
              category: activeAdminImageInspector.category || 'Global Sourcing',
              description: activeAdminImageInspector.title,
              images: activeAdminImageInspector.currentUrl ? [activeAdminImageInspector.currentUrl] : [],
              companyId: 'admin',
              pricePerUnit: 0,
              currency: 'USD',
              moq: 1,
              moqUnit: 'Unit',
              priceTiers: [],
              inStock: true,
              originCountry: 'Global',
              leadTimeDays: 7,
              createdAt: new Date().toISOString()
            } as unknown as Product}
            currentImageUrl={activeAdminImageInspector.currentUrl}
            targetType={activeAdminImageInspector.type || 'PRODUCT'}
            fieldPath={activeAdminImageInspector.fieldPath}
            siteLocationLabel={activeAdminImageInspector.siteLocationLabel}
            liveHref={activeAdminImageInspector.liveHref}
            onCheckLiveOnSite={() => {
              const target = activeAdminImageInspector;
              setActiveAdminImageInspector(null);
              if (target.onOpenTarget) {
                target.onOpenTarget();
              } else if (target.type === 'RFQ') {
                const foundRfq = resolveRfq(target.id, rfqs);
                if (foundRfq) {
                  setSelectedRfqId(foundRfq.id);
                  setSelectedRfqForModal(foundRfq);
                }
              } else {
                const foundProd = resolveProduct(target.id, products);
                if (foundProd) {
                  setSelectedProduct(foundProd);
                }
              }
            }}
            onImageDeleted={(deletedId) => {
              setProducts(prev => prev.map(p => (p.id === deletedId ? { ...p, images: [] } : p)));
              setRfqs(prev => prev.map(r => (r.id === deletedId ? ({ ...r, image: '', images: [] } as RfqRequirement) : r)));
              setSelectedProduct(prev => (prev && prev.id === deletedId ? { ...prev, images: [] } : prev));
              setSelectedRfqForModal(prev =>
                prev && prev.id === deletedId ? ({ ...prev, image: '', images: [] } as RfqRequirement) : prev
              );
              window.dispatchEvent(new CustomEvent('tradeheaven_product_images_updated', { detail: { id: deletedId, url: '' } }));
            }}
            onClose={() => setActiveAdminImageInspector(null)}
            onImageUpdated={(updatedId, newUrl) => {
              const cleanUrl = String(newUrl || '').trim();
              setProducts(prev => prev.map(p => (p.id === updatedId ? { ...p, images: [cleanUrl] } : p)));
              setRfqs(prev =>
                prev.map(r => (r.id === updatedId ? ({ ...r, image: cleanUrl, images: [cleanUrl] } as RfqRequirement) : r))
              );
              setSelectedProduct(prev => (prev && prev.id === updatedId ? { ...prev, images: [cleanUrl] } : prev));
              setSelectedRfqForModal(prev =>
                prev && prev.id === updatedId ? ({ ...prev, image: cleanUrl, images: [cleanUrl] } as RfqRequirement) : prev
              );
              setActiveAdminImageInspector(prev => (prev && prev.id === updatedId ? { ...prev, currentUrl: cleanUrl } : prev));
              window.dispatchEvent(
                new CustomEvent('tradeheaven_product_images_updated', { detail: { id: updatedId, url: cleanUrl } })
              );
            }}
          />
        )}

        {/* Floating SMTP Test Sandbox Widget (Publicly Accessible) - REMOVED */}
      </React.Suspense>

      <FestiveOfferPopupModal
        currentUser={currentUser}
        activeView={activeView}
        isAuthModalOpen={isAuthModalOpen}
        onNavigate={handleNavigate}
      />

      {showLoaderDemo && (
        <div
          id="central-glowing-logo-demo-overlay"
          className="fixed inset-0 z-[9999] bg-slate-50 flex flex-col items-center justify-center"
        >
          <TradeHeavenDataLoader size="fullscreen" />
          <button
            type="button"
            onClick={() => {
              setShowLoaderDemo(false);
              if (typeof window !== 'undefined') {
                const url = new URL(window.location.href);
                url.searchParams.delete('demo');
                url.searchParams.delete('loader_demo');
                window.history.replaceState({}, '', url);
              }
            }}
            className="fixed top-5 right-5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-md transition-colors cursor-pointer"
          >
            Exit Demo
          </button>
        </div>
      )}
    </div>
  );
};

export default function App({ initialPath }: { initialPath?: string } = {}) {
  return (
    <GlobalErrorBoundary fallbackTitle="TradeHeaven Marketplace Recovery">
      <GuardedRootView>
        <AuthProvider>
          <SiteContentProvider>
            <SiteCmsProvider>
              <LanguageProvider>
                <NotificationProvider><MainApp initialPath={initialPath} /></NotificationProvider>
              </LanguageProvider>
            </SiteCmsProvider>
          </SiteContentProvider>
        </AuthProvider>
      </GuardedRootView>
    </GlobalErrorBoundary>
  );
}

