import React, { useState, useEffect, Suspense } from 'react';
import './adminHighContrast.css';
import { AuthUser, Currency } from '../../types';
import { TradeHeavenDataLoader } from '../common/TradeHeavenDataLoader';
import { 
  ALL_COUNTRY_ITEMS, 
  COUNTRIES_DATA, 
  DEDICATED_COUNTRY_SEO_COPY,
  saveCountriesToStorage,
  loadCountriesFromStorage
} from '../../data/countriesData';
import { AdminRouteGuard } from './AdminRouteGuard';
import {
  ActiveUsersPanel,
  ActivePlatformUserSession,
  PlatformAuthEventItem
} from './ActiveUsersPanel';
import { WholeSiteImageStudio } from './WholeSiteImageStudio';
import { DirectInquiriesAdminModule } from './DirectInquiriesAdminModule';
import { useNotifications } from '../../context/NotificationContext';
import { FOCUS_IMAGE_STUDIO_ITEM_EVENT } from '../../utils/adminImageInspectorEvent';

class AdminTabErrorBoundary extends React.Component<
  { resetKey: string; children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { resetKey: string; children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || 'Module failed to load.' };
  }
  componentDidUpdate(prevProps: { resetKey: string }) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false, message: '' });
    }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-6 text-amber-950 space-y-3">
          <div className="text-sm font-bold">This admin module could not load (cached build chunk may be outdated).</div>
          <p className="text-xs text-amber-800">{this.state.message}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F294D] px-4 py-2 text-xs font-bold text-white hover:bg-blue-900 cursor-pointer"
          >
            Reload Page
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

const ClientAdminView = React.lazy(() => import('../services/ClientAdminView').then(m => ({ default: m.ClientAdminView })));
const SiteContentCmsEditor = React.lazy(() => import('../cms/SiteContentCmsEditor').then(m => ({ default: m.SiteContentCmsEditor })));
const BulkEntityCrmModule = React.lazy(() => import('./BulkEntityCrmModule').then(m => ({ default: m.BulkEntityCrmModule })));
const PlanPricingAdminModule = React.lazy(() => import('./PlanPricingAdminModule').then(m => ({ default: m.PlanPricingAdminModule })));
const ActivityLogAdminModule = React.lazy(() => import('./ActivityLogAdminModule').then(m => ({ default: m.ActivityLogAdminModule })));
const DatabaseDiagnosticTool = React.lazy(() => import('../tools/DatabaseDiagnosticTool').then(m => ({ default: m.DatabaseDiagnosticTool })));
const RegisteredSuppliersAdmin = React.lazy(() => import('./RegisteredSuppliersAdmin').then(m => ({ default: m.RegisteredSuppliersAdmin })));
const BulkCsvProductImporter = React.lazy(() => import('./BulkCsvProductImporter').then(m => ({ default: m.BulkCsvProductImporter })));
const BatchImageCsvImporter = React.lazy(() => import('./BatchImageCsvImporter').then(m => ({ default: m.BatchImageCsvImporter })));
const MultiImageBatchUploader = React.lazy(() => import('./MultiImageBatchUploader').then(m => ({ default: m.MultiImageBatchUploader })));
const DedicatedProductImageSystem = React.lazy(() => import('./DedicatedProductImageSystem').then(m => ({ default: m.DedicatedProductImageSystem })));
const CustomEmailDispatcherAdminModule = React.lazy(() => import('./CustomEmailDispatcherAdminModule').then(m => ({ default: m.CustomEmailDispatcherAdminModule })));
const AutomatedEmailMarketingSuite = React.lazy(() => import('./AutomatedEmailMarketingSuite').then(m => ({ default: m.AutomatedEmailMarketingSuite })));
const RenewalOfferEmailHtmlManager = React.lazy(() => import('./RenewalOfferEmailHtmlManager').then(m => ({ default: m.RenewalOfferEmailHtmlManager })));
const RenewalEmailHtmlEditor = React.lazy(() => import('./RenewalEmailHtmlEditor').then(m => ({ default: m.RenewalEmailHtmlEditor })));
const RenewalInsightsAdminModule = React.lazy(() => import('./RenewalInsightsAdminModule').then(m => ({ default: m.RenewalInsightsAdminModule })));
const UserDeletionLogModule = React.lazy(() => import('./UserDeletionLogModule').then(m => ({ default: m.UserDeletionLogModule })));
const ClientUploadsAdminModule = React.lazy(() => import('./ClientUploadsAdminModule').then(m => ({ default: m.ClientUploadsAdminModule })));
const UniversalSiteUploadsVault = React.lazy(() => import('./UniversalSiteUploadsVault').then(m => ({ default: m.UniversalSiteUploadsVault })));
const SeoHealthDashboard = React.lazy(() => import('./SeoHealthDashboard').then(m => ({ default: m.SeoHealthDashboard })));
const SeoRankingTrackerAdminModule = React.lazy(() => import('./SeoRankingTrackerAdminModule').then(m => ({ default: m.SeoRankingTrackerAdminModule })));
const DeploymentHealthMonitor = React.lazy(() => import('./DeploymentHealthMonitor').then(m => ({ default: m.DeploymentHealthMonitor })));
const OffersAnnouncementsAdminModule = React.lazy(() => import('./OffersAnnouncementsAdminModule').then(m => ({ default: m.OffersAnnouncementsAdminModule })));
const MemberListingOfferStudio = React.lazy(() => import('./MemberListingOfferStudio').then(m => ({ default: m.MemberListingOfferStudio })));
const SocialAutoFetchAdminModule = React.lazy(() => import('./SocialAutoFetchAdminModule').then(m => ({ default: m.SocialAutoFetchAdminModule })));
const AdminBuyerChatDeskModule = React.lazy(() => import('./AdminBuyerChatDeskModule').then(m => ({ default: m.AdminBuyerChatDeskModule })));
const AdminWalletManagerModule = React.lazy(() => import('./AdminWalletManagerModule').then(m => ({ default: m.AdminWalletManagerModule })));
const WholeSitePageControlCenter = React.lazy(() => import('./WholeSitePageControlCenter').then(m => ({ default: m.WholeSitePageControlCenter })));
const ElementorCustomPageStudio = React.lazy(() => import('./ElementorCustomPageStudio').then(m => ({ default: m.ElementorCustomPageStudio })));
const CountryPortalCmsManager = React.lazy(() => import('./CountryPortalCmsManager').then(m => ({ default: m.CountryPortalCmsManager })));
const SiteSpeedOptimizerPanel = React.lazy(() => import('./SiteSpeedOptimizerPanel').then(m => ({ default: m.SiteSpeedOptimizerPanel })));
const BlogLaunchRecordsAdminModule = React.lazy(() => import('./BlogLaunchRecordsAdminModule').then(m => ({ default: m.BlogLaunchRecordsAdminModule })));
const AdminCategoryTagExplorer = React.lazy(() => import('./AdminCategoryTagExplorer').then(m => ({ default: m.AdminCategoryTagExplorer })));
const BuyerRadarModule = React.lazy(() => import('./BuyerRadarModule').then(m => ({ default: m.BuyerRadarModule })));
const SmartImporterAdminModule = React.lazy(() => import('./SmartImporterAdminModule').then(m => ({ default: m.SmartImporterAdminModule })));
const SiteBackupsAdminModule = React.lazy(() => import('./SiteBackupsAdminModule').then(m => ({ default: m.SiteBackupsAdminModule })));
const UniversalCmsAdminModule = React.lazy(() => import('./UniversalCmsAdminModule').then(m => ({ default: m.UniversalCmsAdminModule })));
const AutoBuyerDiscoveryModule = React.lazy(() => import('./AutoBuyerDiscoveryModule').then(m => ({ default: m.AutoBuyerDiscoveryModule })));
const LeadDiscoveryCenter = React.lazy(() => import('./LeadDiscoveryCenter').then(m => ({ default: m.LeadDiscoveryCenter })));
const AdminWhatsappQueueModule = React.lazy(() => import('./AdminWhatsappQueueModule').then(m => ({ default: m.AdminWhatsappQueueModule })));
const AdminRolesPermissionsModule = React.lazy(() => import('./AdminRolesPermissionsModule').then(m => ({ default: m.AdminRolesPermissionsModule })));
import { 
  Layout, 
  Database, 
  Globe, 
  Users, 
  CreditCard, 
  Menu, 
  X, 
  ShieldCheck, 
  Plus, 
  Trash2, 
  Edit, 
  Search, 
  ArrowLeft, 
  ChevronRight, 
  Info, 
  CheckCircle2, 
  FileText, 
  Activity, 
  Terminal, 
  Building2, 
  FileSpreadsheet, 
  Image as ImageIcon, 
  Upload, 
  AlertTriangle, 
  RefreshCw, 
  Mail, 
  Bell, 
  Code2, 
  TrendingUp, 
  Zap, 
  FileCheck,
  FolderLock,
  Server,
  Megaphone,
  Contrast,
  MessagesSquare,
  Wallet,
  BookOpen,
  Tag,
  Layers,
  Radar,
  Key
} from 'lucide-react';

export type AdminDashboardTabId = 
  | 'ADMIN_MENU_OVERVIEW'
  | 'CUSTOM_PAGE_BUILDER'
  | 'CATEGORY_TAG_EXPLORER'
  | 'SITE_SPEED_OPTIMIZER'
  | 'WHOLE_SITE_MANAGER'
  | 'ACTIVE_USERS'
  | 'BUYER_CHAT_DESK'
  | 'WALLET_MANAGER'
  | 'CLIENT_LISTING_OFFER_STUDIO'
  | 'OFFERS_ANNOUNCEMENTS'
  | 'MASTER_UPLOADS_VAULT'
  | 'CLIENT_UPLOADS'
  | 'AUTOMATED_EMAIL_SUITE'
  | 'CUSTOM_EMAIL_DISPATCHER'
  | 'RENEWAL_INSIGHTS'
  | 'RENEWAL_EMAIL_HTML_EDITOR'
  | 'PRODUCT_IMAGE_SYSTEM' 
  | 'CMS' 
  | 'DATABASE' 
  | 'DIAGNOSTICS' 
  | 'REGISTERED_SUPPLIERS' 
  | 'COUNTRIES' 
  | 'CRM' 
  | 'PRICING' 
  | 'ACTIVITY_LOGS' 
  | 'USER_DELETION_LOG'
  | 'BULK_CSV_IMPORT' 
  | 'BATCH_IMAGE_IMPORT' 
  | 'MULTI_FILE_UPLOAD'
  | 'SEO_HEALTH'
  | 'SEO_RANKING_TRACKER'
  | 'BLOG_LAUNCH_RECORDS'
  | 'DEPLOYMENT_HEALTH'
  | 'SITE_BACKUPS'
  | 'BUYER_RADAR'
  | 'SOCIAL_AUTO_FETCH'
  | 'SMART_IMPORTER'
  | 'DIRECT_INQUIRIES'
  | 'UNIVERSAL_CMS'
  | 'AUTO_BUYERS_ENGINE'
  | 'LEAD_DISCOVERY_CENTER'
  | 'WHATSAPP_QUEUE'
  | 'ROLES_PERMISSIONS';

interface AdminDashboardProps {
  initialTab?: AdminDashboardTabId;
  currentUser: AuthUser | null;
  onNavigate: (view: any, options?: any) => void;
  selectedCurrency: Currency;
  onOpenPaymentCheckout: (data: any) => void;
  onUpdateCurrentUser?: (updated: AuthUser) => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  initialTab = 'ADMIN_MENU_OVERVIEW',
  currentUser,
  onNavigate,
  selectedCurrency,
  onOpenPaymentCheckout,
  onUpdateCurrentUser
}) => {
  const getInitialTab = (): AdminDashboardTabId => {
    if (typeof window !== 'undefined') {
      try {
        if (sessionStorage.getItem('th_open_add_user_modal') === 'true') {
          return 'DATABASE';
        }
      } catch {}
      const params = new URLSearchParams(window.location.search);
      const tabParam = params.get('tab');
      if (tabParam) {
        const normalized = tabParam.toUpperCase().replace(/-/g, '_');
        
        // Define all valid tabs for strict validation
        const validTabs: string[] = [
          'ADMIN_MENU_OVERVIEW',
          'CUSTOM_PAGE_BUILDER',
          'CATEGORY_TAG_EXPLORER',
          'SITE_SPEED_OPTIMIZER',
          'WHOLE_SITE_MANAGER',
          'ACTIVE_USERS',
          'BUYER_CHAT_DESK',
          'WALLET_MANAGER',
          'CLIENT_LISTING_OFFER_STUDIO',
          'OFFERS_ANNOUNCEMENTS', 'MASTER_UPLOADS_VAULT', 'CLIENT_UPLOADS', 'AUTOMATED_EMAIL_SUITE',
          'CUSTOM_EMAIL_DISPATCHER', 'RENEWAL_INSIGHTS', 'RENEWAL_EMAIL_HTML_EDITOR',
          'PRODUCT_IMAGE_SYSTEM', 'CMS', 'DATABASE', 'DIAGNOSTICS',
          'REGISTERED_SUPPLIERS', 'COUNTRIES', 'CRM', 'PRICING',
          'ACTIVITY_LOGS', 'USER_DELETION_LOG', 'BULK_CSV_IMPORT',
          'BATCH_IMAGE_IMPORT', 'MULTI_FILE_UPLOAD', 'SEO_HEALTH', 'SEO_RANKING_TRACKER', 'BLOG_LAUNCH_RECORDS', 'DEPLOYMENT_HEALTH', 'SITE_BACKUPS', 'BUYER_RADAR',
          'SOCIAL_AUTO_FETCH', 'SMART_IMPORTER', 'DIRECT_INQUIRIES', 'UNIVERSAL_CMS', 'AUTO_BUYERS_ENGINE', 'LEAD_DISCOVERY_CENTER',
          'WHATSAPP_QUEUE', 'ROLES_PERMISSIONS'
        ];

        // Direct match
        if (validTabs.includes(normalized)) {
          return normalized as AdminDashboardTabId;
        }
        if (
          normalized === 'LEAD_CENTER' ||
          normalized === 'LEAD_DISCOVERY' ||
          normalized === 'OUTREACH_CENTER'
        ) {
          return 'LEAD_DISCOVERY_CENTER';
        }
        if (
          normalized === 'AUTO_BUYERS' ||
          normalized === 'AUTO_BUYER' ||
          normalized === 'UNLIMITED_BUYERS'
        ) {
          return 'AUTO_BUYERS_ENGINE';
        }
        if (
          normalized === 'CUSTOM_PAGE' ||
          normalized === 'CUSTOM_PAGES' ||
          normalized === 'ELEMENTOR' ||
          normalized === 'PAGE_BUILDER' ||
          normalized === 'BUILD_PAGE' ||
          normalized === 'ADD_PAGE' ||
          normalized === 'NEW_PAGE'
        ) {
          return 'CUSTOM_PAGE_BUILDER';
        }
        if (
          normalized === 'CATEGORIES' ||
          normalized === 'TAGS' ||
          normalized === 'FILTERS' ||
          normalized === 'CATEGORY_FILTERS' ||
          normalized === 'TAG_FILTERS' ||
          normalized === 'EXPLORER'
        ) {
          return 'CATEGORY_TAG_EXPLORER';
        }
        if (
          normalized === 'SPEED' ||
          normalized === 'SPEED_OPTIMIZER' ||
          normalized === 'IMAGE_SPEED' ||
          normalized === 'TURBO'
        ) {
          return 'SITE_SPEED_OPTIMIZER';
        }
        if (
          normalized === 'WHOLE_SITE' ||
          normalized === 'SITE_PAGES' ||
          normalized === 'PAGE_MANAGER' ||
          normalized === 'PAGES' ||
          normalized === 'HOMEPAGE_MANAGER'
        ) {
          return 'WHOLE_SITE_MANAGER';
        }
        if (
          normalized === 'FINANCIAL_MANAGEMENT' ||
          normalized === 'FINANCIAL' ||
          normalized === 'FINANCE' ||
          normalized === 'WALLET' ||
          normalized === 'WALLET_ADJUST'
        ) {
          return 'WALLET_MANAGER';
        }

        // Legacy & common aliases
        if (normalized === 'USERS' || normalized === 'RBAC_USERS' || normalized === 'USER_REGISTRATION') {
          return 'DATABASE';
        }
        if (normalized === 'MASTER_UPLOADS' || normalized === 'UPLOADS_VAULT' || normalized === 'SITE_UPLOADS' || normalized === 'ALL_UPLOADS') {
          return 'MASTER_UPLOADS_VAULT';
        }
        if (normalized === 'UPLOADS' || normalized === 'WIRE_SLIPS') {
          return 'CLIENT_UPLOADS';
        }
        if (normalized === 'SEO_TRACKER' || normalized === 'RANKING_TRACKER' || normalized === 'SEO_VISIBILITY' || normalized === 'LOOKER') {
          return 'SEO_RANKING_TRACKER';
        }
        if (normalized === 'SEO' || normalized === 'SEO_DASHBOARD' || normalized === 'HEALTH') {
          return 'SEO_HEALTH';
        }
        if (normalized === 'BLOG' || normalized === 'BLOG_RECORDS' || normalized === 'BLOG_LAUNCHES' || normalized === 'AUTO_BLOGGER') {
          return 'BLOG_LAUNCH_RECORDS';
        }
        if (normalized === 'IMPORTER' || normalized === 'SMART_IMPORT' || normalized === 'EXCEL_IMPORT' || normalized === 'PDF_IMPORT' || normalized === 'AI_IMPORT') {
          return 'SMART_IMPORTER';
        }
        if (normalized === 'DIRECT_DESK' || normalized === 'INQUIRIES' || normalized === 'DIRECT_LEADS') {
          return 'DIRECT_INQUIRIES';
        }
        if (normalized === 'CMS_LIVE' || normalized === 'VIDEO_TESTIMONIALS' || normalized === 'PREMIUM_HUB_CMS') {
          return 'UNIVERSAL_CMS';
        }
      }
    }
    return initialTab;
  };

  const [activeTab, setActiveTab] = useState<AdminDashboardTabId>(getInitialTab);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const ADMIN_THEME_STORAGE_KEY = 'tradeheaven_admin_theme';
  const [adminTheme, setAdminTheme] = useState<'default' | 'high-contrast'>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = window.localStorage.getItem('tradeheaven_admin_theme');
        if (stored === 'high-contrast' || stored === 'default') {
          return stored;
        }
      } catch {}
    }
    return 'default';
  });
  const isHighContrast = adminTheme === 'high-contrast';

  const handleSetAdminTheme = (nextTheme: 'default' | 'high-contrast') => {
    setAdminTheme(nextTheme);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(ADMIN_THEME_STORAGE_KEY, nextTheme);
      } catch {}
    }
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onStorage = (e: StorageEvent) => {
      if (e.key === ADMIN_THEME_STORAGE_KEY && (e.newValue === 'default' || e.newValue === 'high-contrast')) {
        setAdminTheme(e.newValue);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const isStrictAdmin = Boolean(
    currentUser &&
      ['yr943334@gmail.com', 'sankalprajput15@gmail.com'].includes(
        (currentUser.email || '').trim().toLowerCase()
      ) &&
      currentUser.role === 'ADMIN' &&
      currentUser.isVerifiedAdmin === true &&
      (currentUser as any).otpVerified === true &&
      typeof currentUser.token === 'string' &&
      currentUser.token.trim().length >= 8
  );

  const effectiveAdminUser: AuthUser | null = isStrictAdmin ? currentUser : null;

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const tabParam = params.get('tab');
      if (tabParam) {
        const normalized = tabParam.toUpperCase().replace(/-/g, '_');
        
        const validTabs: string[] = [
          'ADMIN_MENU_OVERVIEW', 'CUSTOM_PAGE_BUILDER', 'CATEGORY_TAG_EXPLORER', 'SITE_SPEED_OPTIMIZER', 'WHOLE_SITE_MANAGER', 'ACTIVE_USERS', 'BUYER_CHAT_DESK', 'WALLET_MANAGER', 'CLIENT_LISTING_OFFER_STUDIO',
          'OFFERS_ANNOUNCEMENTS', 'MASTER_UPLOADS_VAULT', 'CLIENT_UPLOADS', 'AUTOMATED_EMAIL_SUITE',
          'CUSTOM_EMAIL_DISPATCHER', 'RENEWAL_INSIGHTS', 'RENEWAL_EMAIL_HTML_EDITOR',
          'PRODUCT_IMAGE_SYSTEM', 'CMS', 'DATABASE', 'DIAGNOSTICS',
          'REGISTERED_SUPPLIERS', 'COUNTRIES', 'CRM', 'PRICING',
          'ACTIVITY_LOGS', 'USER_DELETION_LOG', 'BULK_CSV_IMPORT',
          'BATCH_IMAGE_IMPORT', 'MULTI_FILE_UPLOAD', 'SEO_HEALTH', 'SEO_RANKING_TRACKER', 'BLOG_LAUNCH_RECORDS', 'DEPLOYMENT_HEALTH', 'SITE_BACKUPS', 'BUYER_RADAR',
          'SOCIAL_AUTO_FETCH', 'SMART_IMPORTER', 'DIRECT_INQUIRIES', 'UNIVERSAL_CMS', 'AUTO_BUYERS_ENGINE', 'LEAD_DISCOVERY_CENTER'
        ];

        if (validTabs.includes(normalized)) {
          setActiveTab(normalized as AdminDashboardTabId);
          return;
        }
        if (
          normalized === 'LEAD_CENTER' ||
          normalized === 'LEAD_DISCOVERY' ||
          normalized === 'OUTREACH_CENTER'
        ) {
          setActiveTab('LEAD_DISCOVERY_CENTER');
          return;
        }
        if (
          normalized === 'AUTO_BUYERS' ||
          normalized === 'AUTO_BUYER' ||
          normalized === 'UNLIMITED_BUYERS'
        ) {
          setActiveTab('AUTO_BUYERS_ENGINE');
          return;
        }

        if (
          normalized === 'CUSTOM_PAGE' ||
          normalized === 'CUSTOM_PAGES' ||
          normalized === 'ELEMENTOR' ||
          normalized === 'PAGE_BUILDER' ||
          normalized === 'BUILD_PAGE' ||
          normalized === 'ADD_PAGE' ||
          normalized === 'NEW_PAGE'
        ) {
          setActiveTab('CUSTOM_PAGE_BUILDER');
          return;
        }

        // Aliases
        if (
          normalized === 'CATEGORIES' ||
          normalized === 'TAGS' ||
          normalized === 'FILTERS' ||
          normalized === 'CATEGORY_FILTERS' ||
          normalized === 'TAG_FILTERS' ||
          normalized === 'EXPLORER'
        ) {
          setActiveTab('CATEGORY_TAG_EXPLORER');
          return;
        }
        if (
          normalized === 'WHOLE_SITE' ||
          normalized === 'SITE_PAGES' ||
          normalized === 'PAGE_MANAGER' ||
          normalized === 'PAGES' ||
          normalized === 'HOMEPAGE_MANAGER'
        ) {
          setActiveTab('WHOLE_SITE_MANAGER');
          return;
        }
        if (
          normalized === 'FINANCIAL_MANAGEMENT' ||
          normalized === 'FINANCIAL' ||
          normalized === 'FINANCE' ||
          normalized === 'WALLET' ||
          normalized === 'WALLET_ADJUST' ||
          normalized === 'ESCROW_WALLET' ||
          normalized === 'WALLET_FUNDS'
        ) {
          setActiveTab('WALLET_MANAGER');
          return;
        }
        if (normalized === 'USERS' || normalized === 'RBAC_USERS' || normalized === 'USER_REGISTRATION') {
          setActiveTab('DATABASE');
          return;
        }
        if (normalized === 'MASTER_UPLOADS' || normalized === 'UPLOADS_VAULT' || normalized === 'SITE_UPLOADS' || normalized === 'ALL_UPLOADS') {
          setActiveTab('MASTER_UPLOADS_VAULT');
          return;
        }
        if (normalized === 'UPLOADS' || normalized === 'WIRE_SLIPS') {
          setActiveTab('CLIENT_UPLOADS');
          return;
        }
        if (normalized === 'SEO_TRACKER' || normalized === 'RANKING_TRACKER' || normalized === 'SEO_VISIBILITY' || normalized === 'LOOKER') {
          setActiveTab('SEO_RANKING_TRACKER');
          return;
        }
        if (normalized === 'SEO' || normalized === 'SEO_DASHBOARD' || normalized === 'HEALTH') {
          setActiveTab('SEO_HEALTH');
          return;
        }
        if (normalized === 'BLOG' || normalized === 'BLOG_RECORDS' || normalized === 'BLOG_LAUNCHES' || normalized === 'AUTO_BLOGGER') {
          setActiveTab('BLOG_LAUNCH_RECORDS');
          return;
        }
        if (normalized === 'IMPORTER' || normalized === 'SMART_IMPORT' || normalized === 'EXCEL_IMPORT' || normalized === 'PDF_IMPORT' || normalized === 'AI_IMPORT') {
          setActiveTab('SMART_IMPORTER');
          return;
        }
        if (normalized === 'DIRECT_DESK' || normalized === 'INQUIRIES' || normalized === 'DIRECT_LEADS') {
          setActiveTab('DIRECT_INQUIRIES');
          return;
        }
        if (normalized === 'CMS_LIVE' || normalized === 'VIDEO_TESTIMONIALS' || normalized === 'PREMIUM_HUB_CMS') {
          setActiveTab('UNIVERSAL_CMS');
          return;
        }
      }
      try {
        if (sessionStorage.getItem('th_open_add_user_modal') === 'true') {
          setActiveTab('DATABASE');
          return;
        }
      } catch {}
    }
    // Do not reset an already-selected tab on re-render/remount.
  }, []);

  const [liveUserSessions, setLiveUserSessions] = useState<ActivePlatformUserSession[]>([]);
  const [recentAuthEvents, setRecentAuthEvents] = useState<PlatformAuthEventItem[]>([]);
  const [authEmailAlertsEnabled, setAuthEmailAlertsEnabled] = useState<boolean>(true);
  const [isTogglingAuthAlerts, setIsTogglingAuthAlerts] = useState(false);
  const [liveUserCounts, setLiveUserCounts] = useState<{
    onlineCount: number;
    activeSessionCount: number;
    totalRegisteredUsers: number;
  }>({ onlineCount: 0, activeSessionCount: 0, totalRegisteredUsers: 0 });
  const [isLoadingLiveUsers, setIsLoadingLiveUsers] = useState(false);

  const fetchLiveActiveUsers = async () => {
    if (!isStrictAdmin) return;
    setIsLoadingLiveUsers(true);
    try {
      const headers: Record<string, string> = {};
      if (currentUser?.token) {
        headers.Authorization = `Bearer ${currentUser.token}`;
      }
      if (currentUser?.email) {
        headers['x-user-email'] = currentUser.email;
      }
      if (currentUser?.role) {
        headers['x-user-role'] = currentUser.role;
      }
      const res = await fetch('/api/v1/admin/active-users', {
        cache: 'no-cache',
        headers
      });
      const data = await res.json();
      if (res.ok && data?.success) {
        setLiveUserSessions(Array.isArray(data.sessions) ? data.sessions : []);
        if (Array.isArray(data.recentAuthEvents)) {
          setRecentAuthEvents(data.recentAuthEvents);
        }
        if (typeof data.authAlertSettings?.emailAlertsEnabled === 'boolean') {
          setAuthEmailAlertsEnabled(data.authAlertSettings.emailAlertsEnabled);
        }
        setLiveUserCounts({
          onlineCount: Number(data.onlineCount || 0),
          activeSessionCount: Number(data.activeSessionCount || 0),
          totalRegisteredUsers: Number(data.totalRegisteredUsers || 0)
        });
      }
    } catch {} finally {
      setIsLoadingLiveUsers(false);
    }
  };

  const handleToggleAuthEmailAlerts = async () => {
    if (!isStrictAdmin || isTogglingAuthAlerts) return;
    setIsTogglingAuthAlerts(true);
    try {
      const nextVal = !authEmailAlertsEnabled;
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (currentUser?.token) {
        headers.Authorization = `Bearer ${currentUser.token}`;
      }
      const res = await fetch('/api/v1/admin/auth-alert-settings', {
        method: 'POST',
        headers,
        body: JSON.stringify({ emailAlertsEnabled: nextVal })
      });
      const data = await res.json();
      if (res.ok && data?.success) {
        setAuthEmailAlertsEnabled(Boolean(data.emailAlertsEnabled));
      }
    } catch {} finally {
      setIsTogglingAuthAlerts(false);
    }
  };

  useEffect(() => {
    if (!isStrictAdmin || (activeTab !== 'ADMIN_MENU_OVERVIEW' && activeTab !== 'ACTIVE_USERS')) return;
    void fetchLiveActiveUsers();
    const interval = window.setInterval(() => {
      void fetchLiveActiveUsers();
    }, 10000);
    return () => window.clearInterval(interval);
  }, [isStrictAdmin, activeTab, currentUser?.token]);

  const {
    notifications,
    deliveryQueueStatus,
    isDeliveryQueueFlagged,
    resetDeliveryQueueAlert,
    simulateDeliveryQueueFailures,
    refreshDeliveryQueueStatus
  } = useNotifications();

  const latestQueueAlertNotification = notifications.find(
    (n) => n.type === 'SYSTEM' && n.title.toLowerCase().includes('delivery queue')
  );

  // Tab is initialized once from URL/initialTab; sidebar clicks persist ?tab=
  // so remounts/re-renders do not bounce Bulk CSV/Diagnostics/Country to overview.

  useEffect(() => {
    const handleAdminSwitchTab = (e: Event) => {
      const custom = e as CustomEvent<{ tab?: string }>;
      const rawTab = custom?.detail?.tab;
      if (rawTab) {
        const normalized = rawTab.toUpperCase().replace(/-/g, '_');
        if (normalized === 'SEO_RANKING_TRACKER' || normalized === 'SEO_TRACKER' || normalized === 'RANKING_TRACKER' || normalized === 'SEO_VISIBILITY') {
          setActiveTab('SEO_RANKING_TRACKER');
          return;
        }
        if (normalized === 'SEO_HEALTH' || normalized === 'SEO' || normalized === 'SEO_DASHBOARD' || normalized === 'HEALTH') {
          setActiveTab('SEO_HEALTH');
          return;
        }
        if (normalized === 'BLOG_LAUNCH_RECORDS' || normalized === 'BLOG' || normalized === 'BLOG_RECORDS' || normalized === 'BLOG_LAUNCHES') {
          setActiveTab('BLOG_LAUNCH_RECORDS');
          return;
        }
        if (normalized === 'DATABASE' || normalized === 'USERS' || normalized === 'RBAC_USERS' || normalized === 'USER_REGISTRATION') {
          setActiveTab('DATABASE');
          return;
        }
        if (
          normalized === 'PRODUCT_IMAGE_SYSTEM' ||
          normalized === 'PRODUCT_IMAGES' ||
          normalized === 'IMAGE_STUDIO' ||
          normalized === 'IMAGE_CORRECTION'
        ) {
          setActiveTab('PRODUCT_IMAGE_SYSTEM');
          return;
        }
        if (
          normalized === 'BUYER_RADAR' ||
          normalized === 'GOOGLE_BUYER_RADAR' ||
          normalized === 'FIND_BUYERS' ||
          normalized === 'LIVE_BUYERS'
        ) {
          setActiveTab('BUYER_RADAR');
          return;
        }
      }
      const resolved = getInitialTab();
      setActiveTab(resolved);
    };
    const handleFocusImageStudio = () => {
      setActiveTab('PRODUCT_IMAGE_SYSTEM');
    };
    const handleOpenUserRegistration = () => {
      setActiveTab('DATABASE');
    };
    window.addEventListener('tradeheaven_admin_switch_tab', handleAdminSwitchTab);
    window.addEventListener(FOCUS_IMAGE_STUDIO_ITEM_EVENT, handleFocusImageStudio);
    window.addEventListener('tradeheaven_open_user_registration', handleOpenUserRegistration);
    window.addEventListener('popstate', handleAdminSwitchTab);
    return () => {
      window.removeEventListener('tradeheaven_admin_switch_tab', handleAdminSwitchTab);
      window.removeEventListener(FOCUS_IMAGE_STUDIO_ITEM_EVENT, handleFocusImageStudio);
      window.removeEventListener('tradeheaven_open_user_registration', handleOpenUserRegistration);
      window.removeEventListener('popstate', handleAdminSwitchTab);
    };
  }, []);

  // --- COUNTRY PORTALS STATE ---
  const [allCountries, setAllCountries] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCountryId, setSelectedCountryId] = useState<string | null>(null);
  
  // Country edit/add form states
  const [isEditingCountry, setIsEditingCountry] = useState(false);
  const [isAddingCountry, setIsAddingCountry] = useState(false);
  const [countryForm, setCountryForm] = useState({
    id: '',
    name: '',
    code: '',
    flag: '🌐',
    statsCompanies: 1500,
    statsProducts: 2000,
    statsRfqs: 500,
    topExports: '',
    topImports: '',
    seoHeadline: '',
    seoSections: [
      { title: '', body: '' },
      { title: '', body: '' },
      { title: '', body: '' },
      { title: '', body: '' }
    ]
  });

  const [toastMessage, setToastMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Load countries lists
  useEffect(() => {
    loadCountriesFromStorage();
    setAllCountries([...ALL_COUNTRY_ITEMS]);
  }, []);

  const triggerToast = (type: 'success' | 'error', text: string) => {
    setToastMessage({ type, text });
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Select country to view/edit
  const handleSelectCountry = (id: string) => {
    setSelectedCountryId(id);
    const countryObj = COUNTRIES_DATA[id] || {
      id,
      name: id,
      code: id.slice(0, 2).toUpperCase(),
      flag: '🌐',
      stats: { companies: 1200, products: 1800, rfqs: 400 },
      topExports: [],
      topImports: []
    };
    const seoObj = DEDICATED_COUNTRY_SEO_COPY[id] || {
      headline: '',
      sections: []
    };

    // fill form
    setCountryForm({
      id: countryObj.id,
      name: countryObj.name,
      code: countryObj.code,
      flag: countryObj.flag || '🌐',
      statsCompanies: countryObj.stats?.companies || 1000,
      statsProducts: countryObj.stats?.products || 1000,
      statsRfqs: countryObj.stats?.rfqs || 200,
      topExports: (countryObj.topExports || []).join(', '),
      topImports: (countryObj.topImports || []).join(', '),
      seoHeadline: seoObj.headline || `THE LARGEST B2B MARKETPLACE IN ${countryObj.name.toUpperCase()} – TRADE HEAVEN`,
      seoSections: [
        { title: seoObj.sections?.[0]?.title || 'Leading Cross-Border Trade Facilitator', body: seoObj.sections?.[0]?.body || '' },
        { title: seoObj.sections?.[1]?.title || 'Seamless Market Access', body: seoObj.sections?.[1]?.body || '' },
        { title: seoObj.sections?.[2]?.title || 'Build High-Value Partnerships', body: seoObj.sections?.[2]?.body || '' },
        { title: seoObj.sections?.[3]?.title || 'Value-Added Sourcing Support', body: seoObj.sections?.[3]?.body || '' }
      ]
    });
    setIsEditingCountry(true);
    setIsAddingCountry(false);
  };

  // Open empty add country form
  const handleOpenAddCountry = () => {
    setCountryForm({
      id: '',
      name: '',
      code: '',
      flag: '🌐',
      statsCompanies: 2400,
      statsProducts: 3100,
      statsRfqs: 650,
      topExports: 'Raw Commodities, Agricultural Products, Heavy Machinery, Textiles',
      topImports: 'Industrial Electronics, Refined Petroleum, Chemicals, Vehicles',
      seoHeadline: '',
      seoSections: [
        { title: 'Leading Cross-Border Trade Facilitator', body: 'Trade Heaven breaks down international sourcing friction.' },
        { title: 'Seamless Market Access', body: 'Connect directly with certified manufacturers and bulk importers.' },
        { title: 'Build High-Value Partnerships', body: 'Accelerate wholesale trading under Swiss Trade Protection.' },
        { title: 'Value-Added Sourcing Support', body: 'Get dedicated account managers and fast multi-currency settlement.' }
      ]
    });
    setIsAddingCountry(true);
    setIsEditingCountry(false);
    setSelectedCountryId(null);
  };

  // Save Country form
  const handleSaveCountry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!countryForm.id || !countryForm.name) {
      triggerToast('error', 'Country ID and Name are required.');
      return;
    }

    const normId = countryForm.id.toLowerCase().trim().replace(/\s+/g, '-');
    
    // 1. Prepare country metadata
    const countryMeta = {
      id: normId,
      name: countryForm.name.trim(),
      code: countryForm.code.toUpperCase().trim() || normId.slice(0, 2).toUpperCase(),
      flag: countryForm.flag.trim() || '🌐'
    };

    // 2. Prepare detailed country data
    const exportsArray = countryForm.topExports.split(',').map(s => s.trim()).filter(Boolean);
    const importsArray = countryForm.topImports.split(',').map(s => s.trim()).filter(Boolean);

    const updatedCountryData = {
      id: normId,
      name: countryMeta.name,
      code: countryMeta.code,
      flag: countryMeta.flag,
      stats: {
        companies: Number(countryForm.statsCompanies) || 1200,
        products: Number(countryForm.statsProducts) || 2000,
        rfqs: Number(countryForm.statsRfqs) || 500
      },
      topExports: exportsArray.length > 0 ? exportsArray : ['Industrial Raw Materials', 'Machinery Spare Parts'],
      topImports: importsArray.length > 0 ? importsArray : ['Consumer Hardware', 'Chemical Resins'],
      premiumSuppliers: COUNTRIES_DATA[normId]?.premiumSuppliers || [],
      latestSuppliers: COUNTRIES_DATA[normId]?.latestSuppliers || [],
      latestProducts: COUNTRIES_DATA[normId]?.latestProducts || [],
      latestBuyOffers: COUNTRIES_DATA[normId]?.latestBuyOffers || []
    };

    // 3. Prepare SEO copywriting
    const updatedSeoCopy = {
      headline: countryForm.seoHeadline || `THE LARGEST B2B MARKETPLACE IN ${countryMeta.name.toUpperCase()} – TRADE HEAVEN`,
      sections: countryForm.seoSections.filter(s => s.title.trim() && s.body.trim())
    };

    // Save to cache structures and persistent storage
    const currentList = [...ALL_COUNTRY_ITEMS];
    const existingIndex = currentList.findIndex(c => c.id === normId);
    
    if (existingIndex > -1) {
      currentList[existingIndex] = countryMeta;
    } else {
      currentList.push(countryMeta);
    }

    const currentData = { ...COUNTRIES_DATA, [normId]: updatedCountryData };
    const currentSeo = { ...DEDICATED_COUNTRY_SEO_COPY, [normId]: updatedSeoCopy };

    saveCountriesToStorage(currentList, currentData, currentSeo);
    
    // Sync React states
    setAllCountries(currentList);
    loadCountriesFromStorage();

    triggerToast('success', `Successfully saved country portal: ${countryMeta.flag} ${countryMeta.name}`);
    setIsEditingCountry(false);
    setIsAddingCountry(false);
    setSelectedCountryId(null);
  };

  // Remove Country portal
  const handleRemoveCountry = (id: string) => {
    if (!confirm(`Are you sure you want to delete the ${id} B2B Portal? This cannot be undone.`)) return;

    const newList = ALL_COUNTRY_ITEMS.filter(c => c.id !== id);
    const newData = { ...COUNTRIES_DATA };
    delete newData[id];
    const newSeo = { ...DEDICATED_COUNTRY_SEO_COPY };
    delete newSeo[id];

    saveCountriesToStorage(newList, newData, newSeo);
    setAllCountries(newList);
    loadCountriesFromStorage();

    triggerToast('success', `Successfully deleted B2B portal page: "${id}"`);
    if (selectedCountryId === id) {
      setIsEditingCountry(false);
      setSelectedCountryId(null);
    }
  };

  const filteredCountries = allCountries.filter(c => 
    c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.code.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const navigationItems: Array<{
    id: AdminDashboardTabId | 'MAIL_DELIVERY_HISTORY';
    label: string;
    icon: any;
  }> = [
    { id: 'ADMIN_MENU_OVERVIEW', label: '🏠 Admin Menu & Live Users', icon: Layout },
    { id: 'CUSTOM_PAGE_BUILDER', label: '🎨 Custom Page Builder (Elementor)', icon: Layers },
    { id: 'CATEGORY_TAG_EXPLORER', label: '🏷️ Category & Tag Filter Hub', icon: Tag },
    { id: 'SITE_SPEED_OPTIMIZER', label: '⚡ Site Speed & Image Booster', icon: Zap },
    { id: 'WHOLE_SITE_MANAGER', label: '🗺️ Whole Site Page Manager', icon: Globe },
    { id: 'ACTIVE_USERS', label: '🟢 Active Users', icon: Users },
    { id: 'WALLET_MANAGER', label: '💰 Financial Management', icon: Wallet },
    { id: 'BUYER_RADAR', label: '📡 Buyer Radar (Maps & Google)', icon: Radar },
    { id: 'AUTO_BUYERS_ENGINE', label: 'Auto Buyer & Supplier Engine (NO India)', icon: Globe },
    { id: 'LEAD_DISCOVERY_CENTER', label: 'Lead Discovery & Outreach Center', icon: ShieldCheck },
    { id: 'DIRECT_INQUIRIES', label: 'Direct Inquiries & Catalogues Desk', icon: MessagesSquare },
    { id: 'UNIVERSAL_CMS', label: 'Universal CMS & Video Stories', icon: Layers },
    { id: 'BUYER_CHAT_DESK', label: '💬 Buyer Identities & Live Chat Desk', icon: MessagesSquare },
    { id: 'CLIENT_LISTING_OFFER_STUDIO', label: '➕ Client, Listing & Offer Studio', icon: Plus },
    { id: 'OFFERS_ANNOUNCEMENTS', label: '📢 Offers, Banners & Announcements', icon: Megaphone },
    { id: 'MASTER_UPLOADS_VAULT', label: '🌐 Universal Site Uploads & Files Vault', icon: FolderLock },
    { id: 'CLIENT_UPLOADS', label: '📄 Client Uploads & Wire Slips', icon: FileCheck },
    { id: 'AUTOMATED_EMAIL_SUITE', label: '🚀 Automated Email & Tracking Suite', icon: Zap },
    { id: 'CUSTOM_EMAIL_DISPATCHER', label: '✉️ Dispatch & Mail Center', icon: Mail },
    { id: 'RENEWAL_INSIGHTS', label: '📈 Renewal Insights (Open Rate)', icon: TrendingUp },
    { id: 'RENEWAL_EMAIL_HTML_EDITOR', label: '💻 Renewal Offer HTML Editor', icon: Code2 },
    { id: 'MAIL_DELIVERY_HISTORY', label: '📬 Mail Delivery History & Telemetry Hub', icon: Mail },
    { id: 'PRODUCT_IMAGE_SYSTEM', label: '📸 Product Image System (All)', icon: ImageIcon },
    { id: 'CMS', label: '🌟 Site Content CMS', icon: Layout },
    { id: 'DATABASE', label: '🗄️ Core Database', icon: Database },
    { id: 'SMART_IMPORTER', label: 'PDF & Sheet Smart Importer', icon: FileSpreadsheet },
    { id: 'BULK_CSV_IMPORT', label: '📥 Bulk CSV Product Import', icon: FileSpreadsheet },
    { id: 'BATCH_IMAGE_IMPORT', label: '🖼️ Batch Image URL Import', icon: ImageIcon },
    { id: 'MULTI_FILE_UPLOAD', label: '📂 Multi-File Image Uploader', icon: Upload },
    { id: 'DIAGNOSTICS', label: '🔬 Registration Diagnostics', icon: Terminal },
    { id: 'REGISTERED_SUPPLIERS', label: '🏭 Registered Suppliers', icon: Building2 },
    { id: 'COUNTRIES', label: '📄 Country Portals (SEO)', icon: Globe },
    { id: 'SEO_RANKING_TRACKER', label: '🔍 SEO & Ranking Tracker', icon: TrendingUp },
    { id: 'SOCIAL_AUTO_FETCH', label: '🌐 Social Auto-Fetch', icon: Globe },
    { id: 'BLOG_LAUNCH_RECORDS', label: '📰 Blog Launch Records & Timestamps', icon: BookOpen },
    { id: 'SEO_HEALTH', label: '📈 SEO Health Dashboard', icon: Activity },
    { id: 'DEPLOYMENT_HEALTH', label: '🚀 Deployment & cPanel Health', icon: Server },
    { id: 'SITE_BACKUPS', label: '💾 Site Backups', icon: Database },
    { id: 'CRM', label: '📊 Lead CRM Hub', icon: Users },
    { id: 'PRICING', label: '💎 Pricing & API Engine', icon: CreditCard },
    { id: 'USER_DELETION_LOG', label: '🗑️ User Deletion Log', icon: Trash2 },
    { id: 'ACTIVITY_LOGS', label: '🛡️ System Activity Logs', icon: Activity },
    { id: 'WHATSAPP_QUEUE', label: '💬 WhatsApp Outbox & Telemetry', icon: MessagesSquare },
    { id: 'ROLES_PERMISSIONS', label: '🔑 Roles & Access Permissions', icon: Key }
  ];

  const handleSelectSidebarTab = (tabId: AdminDashboardTabId | 'MAIL_DELIVERY_HISTORY') => {
    setIsSidebarOpen(false);
    if (tabId === 'MAIL_DELIVERY_HISTORY') {
      onNavigate('MAIL_DELIVERY_HISTORY');
      return;
    }
    setActiveTab(tabId);
    if (typeof window !== 'undefined') {
      try {
        const url = new URL(window.location.href);
        url.searchParams.set('tab', tabId);
        window.history.replaceState({}, '', url.toString());
      } catch {}
      const mainEl = document.getElementById('admin-main-viewport');
      if (mainEl) {
        mainEl.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  };

  if (!isStrictAdmin || !effectiveAdminUser) {
    return (
      <AdminRouteGuard
        currentUser={currentUser}
        onOpenAuthModal={() => {
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('tradeheaven_open_login'));
          }
        }}
        onNavigate={onNavigate}
        title="Administrator Control Portal"
        description="The Trade Heaven Admin Console is strictly restricted to verified root System Administrators."
      >
        {null}
      </AdminRouteGuard>
    );
  }

  const activeNavigationItem = navigationItems.find(item => item.id === activeTab);
  const activeTabLabel = (activeNavigationItem?.label || activeTab).replace(/^[^\p{L}\p{N}]+/u, '').trim();

  return (
    <div
      id="unified-admin-dashboard"
      data-admin-theme={adminTheme}
      className={`min-h-screen flex flex-col lg:flex-row rounded-3xl overflow-hidden shadow-xs transition-colors duration-200 ${
        isHighContrast
          ? 'bg-black text-white border-2 border-white'
          : 'bg-slate-50 text-slate-900 border border-slate-200'
      }`}
    >
      <div className="sr-only" role="status" aria-live="polite">
        {isHighContrast
          ? 'Admin Dashboard theme set to High Contrast accessibility mode.'
          : 'Admin Dashboard theme set to Default mode.'}
      </div>

      {/* MOBILE HEADER BAR */}
      <div
        className={`lg:hidden p-4 flex items-center justify-between gap-2 border-b ${
          isHighContrast ? 'bg-black text-white border-b-2 border-white' : 'bg-slate-900 text-white border-slate-800'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <div
            className={`w-8 h-8 rounded-lg flex items-center justify-center font-black text-xs shrink-0 ${
              isHighContrast ? 'bg-[#ffe600] text-black border-2 border-white' : 'bg-blue-600 text-white'
            }`}
          >
            TH
          </div>
          <div className="min-w-0">
            <div className="font-extrabold text-xs tracking-wider truncate">TRADE HEAVEN</div>
            <div className={`text-[10px] font-bold uppercase truncate ${isHighContrast ? 'text-[#ffe600]' : 'text-blue-400'}`}>
              System Control Center
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleSetAdminTheme(isHighContrast ? 'default' : 'high-contrast')}
            aria-pressed={isHighContrast}
            aria-label={`Switch Admin Dashboard theme to ${isHighContrast ? 'Default' : 'High Contrast'}`}
            className={`px-3 py-2 min-h-[40px] rounded-lg text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
              isHighContrast
                ? 'bg-[#ffe600] text-black border-2 border-white'
                : 'bg-slate-800 hover:bg-slate-700 text-white border border-slate-700'
            }`}
          >
            <Contrast className="w-4 h-4 shrink-0" />
            <span>{isHighContrast ? 'High Contrast' : 'Default'}</span>
          </button>
          <button 
            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
            className={`px-3 py-2 min-h-[40px] rounded-lg text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
              isHighContrast
                ? 'bg-black text-white border-2 border-white hover:border-[#ffe600] hover:bg-neutral-900'
                : 'bg-blue-600 hover:bg-blue-500 text-white'
            }`}
            type="button"
          >
            {isSidebarOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            <span>{isSidebarOpen ? 'Close Menu' : 'Admin Menu'}</span>
          </button>
        </div>
      </div>

      {/* PERSISTENT SIDEBAR DESKTOP / COLLAPSED MOBILE */}
      <div className={`
        ${isSidebarOpen ? 'flex' : 'hidden lg:flex'}
        w-full lg:w-72 flex-col border-b lg:border-b-0 lg:border-r shrink-0 lg:min-h-screen
        ${isHighContrast
          ? 'bg-black text-white border-white lg:border-r-2'
          : 'bg-slate-900 text-slate-200 border-slate-800'}
      `}>
        {/* LOGO SECTION */}
        <div className="p-5 border-b border-slate-800 hidden lg:flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center font-black text-white text-sm shadow-md shadow-blue-500/20">
              TH
            </div>
            <div>
              <h1 className="font-black text-white text-sm tracking-tight leading-none">TRADE HEAVEN</h1>
              <span className="text-[10px] text-blue-400 font-extrabold uppercase tracking-widest mt-1 block">ADMIN CONSOLE</span>
            </div>
          </div>
          <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-black uppercase">
            Live
          </span>
        </div>

        {/* LOGGED IN USER CARD */}
        <div className="p-3.5 mx-4 mt-4 mb-2 bg-slate-800/90 rounded-2xl border border-slate-700/80 flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-blue-500/20 border border-blue-400/30 text-blue-300 flex items-center justify-center font-black text-xs shrink-0">
              {effectiveAdminUser.name.slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="text-white text-xs font-black truncate">{effectiveAdminUser.name}</div>
              <div className="text-[10px] text-slate-400 truncate font-semibold">{effectiveAdminUser.email}</div>
            </div>
          </div>
          <span className="px-2 py-0.5 rounded bg-blue-600/30 text-blue-200 border border-blue-400/30 text-[9px] font-black uppercase shrink-0">
            Admin
          </span>
        </div>

        {/* SIDEBAR DELIVERY QUEUE STATUS INDICATOR (INTERACTIVE) */}
        <button
          type="button"
          id="admin-sidebar-queue-indicator"
          onClick={() => {
            handleSelectSidebarTab('CUSTOM_EMAIL_DISPATCHER');
            refreshDeliveryQueueStatus();
          }}
          className={`mx-4 mb-3 p-3 rounded-xl border text-left transition-all cursor-pointer ${
            isDeliveryQueueFlagged
              ? 'bg-rose-950/80 border-rose-500/60 text-rose-200 shadow-lg shadow-rose-950/50 hover:bg-rose-900/80'
              : 'bg-slate-800/80 hover:bg-slate-800 border-slate-700/80 text-slate-200'
          }`}
          title="Click to open Dispatch & Mail Center and refresh SMTP queue status"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                  isDeliveryQueueFlagged
                    ? 'bg-rose-500 animate-ping'
                    : 'bg-emerald-400'
                }`}
              />
              <span className="text-[11px] font-black uppercase tracking-wider truncate">
                {isDeliveryQueueFlagged ? 'Queue Flagged (5+ Err)' : 'Delivery Queue OK'}
              </span>
            </div>
            <span
              className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold ${
                isDeliveryQueueFlagged
                  ? 'bg-rose-500/30 text-rose-200 border border-rose-400/40'
                  : 'bg-emerald-500/20 text-emerald-300'
              }`}
            >
              {deliveryQueueStatus.consecutiveFailures}/{deliveryQueueStatus.failureThreshold}
            </span>
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[10px] text-slate-400 font-semibold">
            <span>Min Delay: {deliveryQueueStatus.minDelayMs / 1000}s</span>
            <span>Sent: {deliveryQueueStatus.totalProcessed}</span>
          </div>
        </button>

        {/* NAVIGATION LINKS */}
        <nav aria-label="Admin Console Navigation" className="flex-1 px-3 py-1 pb-16 space-y-1 overflow-y-auto max-h-[65vh] lg:max-h-none">
          {navigationItems.map(item => {
            const isActive = activeTab === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectSidebarTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`
                  w-full px-3.5 py-2.5 rounded-xl text-xs font-bold flex items-center justify-between gap-2.5 transition-all cursor-pointer text-left
                  ${isActive 
                    ? (isHighContrast
                        ? 'bg-[#ffe600] text-black border-2 border-white font-black'
                        : 'bg-blue-600 text-white shadow-md shadow-blue-600/20 font-black ring-1 ring-blue-400/40')
                    : (isHighContrast
                        ? 'bg-black text-white border border-transparent hover:border-[#ffe600] hover:underline'
                        : 'hover:bg-slate-800 text-slate-300 hover:text-white')}
                `}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? (isHighContrast ? 'text-black' : 'text-white') : (isHighContrast ? 'text-white' : 'text-slate-400')}`} />
                  <span className="truncate">{item.label}</span>
                </span>
                {isActive && <ChevronRight className={`w-3.5 h-3.5 shrink-0 ${isHighContrast ? 'text-black' : 'text-blue-200'}`} />}
              </button>
            );
          })}
        </nav>

        {/* FOOTER ACTION */}
        <div className={`p-4 border-t mt-auto space-y-2.5 ${isHighContrast ? 'border-t-2 border-white' : 'border-slate-800'}`}>
          <button
            type="button"
            onClick={() => onNavigate('HOMEPAGE')}
            className={`w-full py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 border ${
              isHighContrast
                ? 'bg-black hover:bg-neutral-900 text-white border-2 border-white hover:border-[#ffe600]'
                : 'bg-slate-800 hover:bg-slate-700 text-white border-slate-700'
            }`}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Marketplace Home</span>
          </button>
        </div>
      </div>

      {/* MAIN VIEWPORT */}
      <main
        id="admin-main-viewport"
        className={`flex-1 min-w-0 p-4 sm:p-6 lg:p-8 overflow-y-auto space-y-6 ${
          isHighContrast ? 'bg-black text-white' : ''
        }`}
      >
        {/* TOP WORKSPACE UTILITY BAR WITH ACCESSIBILITY THEME TOGGLE */}
        <div
          id="admin-workspace-topbar"
          className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b ${
            isHighContrast ? 'border-b-2 border-white' : 'border-slate-200'
          }`}
        >
          <div className="min-w-0 flex items-center gap-2.5 text-xs">
            {activeTab !== 'ADMIN_MENU_OVERVIEW' && (
              <button
                type="button"
                onClick={() => handleSelectSidebarTab('ADMIN_MENU_OVERVIEW')}
                data-testid="admin-back-to-menu-btn"
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors ${
                  isHighContrast
                    ? 'bg-black text-white border-2 border-white hover:border-[#ffe600]'
                    : 'bg-white hover:bg-slate-100 text-slate-800 border border-slate-300'
                }`}
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Admin Menu</span>
              </button>
            )}
            <span className={isHighContrast ? 'font-bold text-slate-200 whitespace-nowrap' : 'font-semibold text-slate-500 whitespace-nowrap'}>
              Admin Console
            </span>
            <span aria-hidden="true" className={isHighContrast ? 'text-white font-bold' : 'text-slate-400'}>/</span>
            <h2 className={`font-black text-sm sm:text-base truncate ${isHighContrast ? 'text-white' : 'text-slate-900'}`}>
              {activeTabLabel}
            </h2>
          </div>

          <div
            role="group"
            aria-label="Admin Dashboard Accessibility Theme"
            data-testid="admin-theme-toggle-group"
            className={`inline-flex items-center p-1 rounded-xl gap-1 shrink-0 self-start sm:self-auto ${
              isHighContrast
                ? 'bg-black border-2 border-white'
                : 'bg-slate-200/80 border border-slate-300/80'
            }`}
          >
            <button
              type="button"
              onClick={() => handleSetAdminTheme('default')}
              aria-pressed={!isHighContrast}
              data-testid="admin-theme-default-btn"
              className={`px-4 py-2 min-h-[40px] rounded-lg text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                !isHighContrast
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'bg-black text-white hover:underline border border-transparent'
              }`}
            >
              Default
            </button>
            <button
              type="button"
              onClick={() => handleSetAdminTheme('high-contrast')}
              aria-pressed={isHighContrast}
              data-testid="admin-theme-high-contrast-btn"
              className={`px-4 py-2 min-h-[40px] rounded-lg text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffe600] ${
                isHighContrast
                  ? 'bg-[#ffe600] text-black font-black border-2 border-white'
                  : 'text-slate-700 hover:text-slate-900 hover:bg-white/60'
              }`}
            >
              <Contrast className="w-4 h-4 shrink-0" />
              <span>High Contrast</span>
            </button>
          </div>
        </div>
        
        {/* TOAST ALERT */}
        {toastMessage && (
          <div className={`
            fixed top-4 right-4 z-50 p-4 rounded-2xl shadow-xl border flex items-center gap-3 animate-in fade-in slide-in-from-top-4 duration-350
            ${toastMessage.type === 'success' 
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900' 
              : 'bg-rose-50 border-rose-200 text-rose-900'}
          `}>
            <CheckCircle2 className={`w-5 h-5 ${toastMessage.type === 'success' ? 'text-emerald-600' : 'text-rose-600'}`} />
            <span className="text-xs font-bold">{toastMessage.text}</span>
          </div>
        )}

        {/* AUTOMATED DELIVERY QUEUE STATUS INDICATOR BANNER (Shown on Dispatch Center or if Flagged) */}
        {(activeTab === 'CUSTOM_EMAIL_DISPATCHER' || isDeliveryQueueFlagged) && (
        <div
          id="admin-delivery-queue-status-indicator"
          className={`p-4 sm:p-5 rounded-2xl border transition-all ${
            isDeliveryQueueFlagged
              ? 'bg-rose-50 border-rose-300 text-rose-950 shadow-md shadow-rose-500/10'
              : 'bg-white border-slate-200 text-slate-800 shadow-xs'
          }`}
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                  isDeliveryQueueFlagged
                    ? 'bg-rose-600 text-white shadow-md shadow-rose-600/30'
                    : 'bg-emerald-50 text-emerald-600 border border-emerald-200'
                }`}
              >
                {isDeliveryQueueFlagged ? (
                  <AlertTriangle className="w-5 h-5" />
                ) : (
                  <Mail className="w-5 h-5" />
                )}
              </div>
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs sm:text-sm font-black tracking-tight">
                    {isDeliveryQueueFlagged
                      ? `🚨 DELIVERY QUEUE CRITICAL FLAG: ${deliveryQueueStatus.consecutiveFailures} Consecutive Failures Detected`
                      : 'Serialized SMTP Delivery Queue Status: HEALTHY'}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider ${
                      isDeliveryQueueFlagged
                        ? 'bg-rose-600 text-white'
                        : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {isDeliveryQueueFlagged ? 'FLAGGED • ACTION REQUIRED' : 'SERIALIZED 2S INTERVAL'}
                  </span>
                </div>
                <p
                  className={`text-xs leading-relaxed ${
                    isDeliveryQueueFlagged ? 'text-rose-800 font-semibold' : 'text-slate-500'
                  }`}
                >
                  {isDeliveryQueueFlagged
                    ? `Automated NotificationContext alert triggered after reaching the ${deliveryQueueStatus.failureThreshold}-failure threshold. Last error: "${
                        deliveryQueueStatus.lastFailureReason || 'SMTP transport error'
                      }".`
                    : `All single-recipient batch operations are strictly serialized with a minimum ${
                        deliveryQueueStatus.minDelayMs / 1000
                      }s delay. Consecutive failures: ${deliveryQueueStatus.consecutiveFailures}/${
                        deliveryQueueStatus.failureThreshold
                      } (Queue depth: ${deliveryQueueStatus.queueDepth}, Total processed: ${
                        deliveryQueueStatus.totalProcessed
                      }).`}
                </p>
                {isDeliveryQueueFlagged && latestQueueAlertNotification && (
                  <div className="mt-2 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/90 border border-rose-200 text-[11px] text-rose-900 font-bold">
                    <Bell className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                    <span>
                      NotificationContext Logged: &ldquo;{latestQueueAlertNotification.title}&rdquo;
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {isDeliveryQueueFlagged ? (
                <button
                  type="button"
                  onClick={async () => {
                    await resetDeliveryQueueAlert();
                    triggerToast('success', 'Delivery queue failure counter reset and status indicator cleared.');
                  }}
                  className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Acknowledge &amp; Reset Flag</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={async () => {
                    await simulateDeliveryQueueFailures(5);
                    triggerToast('error', 'Simulated 5 consecutive queue failures — NotificationContext alert triggered.');
                  }}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold flex items-center gap-1.5 border border-slate-200 transition-all cursor-pointer"
                  title="Simulate 5 consecutive failures to verify NotificationContext & status flag"
                >
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                  <span>Test 5-Failure Alert</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => handleSelectSidebarTab('OFFERS_ANNOUNCEMENTS')}
                className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold flex items-center gap-1.5 shadow-xs transition-all cursor-pointer"
              >
                <Megaphone className="w-3.5 h-3.5" />
                <span>Offers &amp; Announcements Hub</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('ACTIVITY_LOGS')}
                className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold flex items-center gap-1.5 transition-all cursor-pointer"
              >
                <Activity className="w-3.5 h-3.5" />
                <span>Inspect Logs</span>
              </button>
            </div>
          </div>
        </div>
        )}

        {/* VIEW CONDITIONAL RENDERING */}
        {activeTab === 'ADMIN_MENU_OVERVIEW' && (
          <div className="space-y-6" data-testid="admin-menu-overview">
            {/* Quick-Launch Custom Page Builder (Elementor Pro Studio) Banner */}
            <div className="bg-gradient-to-r from-[#0F294D] via-[#1E3A8A] to-[#EA580C] rounded-2xl p-4 sm:p-5 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm border border-blue-900/50">
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-white text-[#0F294D] flex items-center justify-center shrink-0">
                  <Layers className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-black leading-tight">
                    Elementor Pro Custom Page Builder — Create &amp; Publish New Pages
                  </h3>
                  <p className="text-xs text-blue-100 mt-0.5">
                    Build unlimited new pages at /p/your-slug with drag-and-drop widgets, starter templates, SEO settings, header/footer menu placement, and instant live publishing.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleSelectSidebarTab('CUSTOM_PAGE_BUILDER')}
                className="px-4 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-[#0F294D] text-xs font-black inline-flex items-center justify-center gap-1.5 shadow-sm transition-colors cursor-pointer shrink-0 whitespace-nowrap"
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Open Page Builder</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Quick-Launch Category & Tag Filter Hub Banner */}
            <div className="bg-gradient-to-r from-emerald-900 via-teal-800 to-[#0F294D] rounded-2xl p-4 sm:p-5 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm border border-emerald-700/50">
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-emerald-400 text-slate-950 flex items-center justify-center shrink-0">
                  <Tag className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-black leading-tight">
                    Category &amp; Tag Filter Hub — Products, RFQs, Buyers &amp; Contacts
                  </h3>
                  <p className="text-xs text-emerald-100 mt-0.5">
                    Browse and filter every product, RFQ/buy lead, verified buyer contact, supplier, and inquiry by category, tags, country, or direct email/phone — with 1-click CSV export.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleSelectSidebarTab('CATEGORY_TAG_EXPLORER')}
                className="px-4 py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-black inline-flex items-center justify-center gap-1.5 shadow-sm transition-colors cursor-pointer shrink-0 whitespace-nowrap"
              >
                <Tag className="w-3.5 h-3.5" />
                <span>Open Category &amp; Tag Filters</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Quick-Launch 1-Click Site Speed & Image Booster Banner */}
            <div className="bg-gradient-to-r from-[#0F294D] to-[#1D4ED8] rounded-2xl p-4 sm:p-5 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm border border-blue-900/50">
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
                  <Zap className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-black leading-tight">
                    1-Click Site Speed &amp; Fast Image Booster
                  </h3>
                  <p className="text-xs text-blue-100 mt-0.5">
                    Compress heavy uploads, pre-warm fast WebP thumbnails, and accelerate loading across all browser windows with zero data loss.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleSelectSidebarTab('SITE_SPEED_OPTIMIZER')}
                className="px-4 py-2.5 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-black inline-flex items-center justify-center gap-1.5 shadow-sm transition-colors cursor-pointer shrink-0 whitespace-nowrap"
              >
                <Zap className="w-3.5 h-3.5" />
                <span>Open Speed Booster</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <WholeSiteImageStudio
              onViewLiveItem={(record) => {
                onNavigate('HOMEPAGE');
                window.setTimeout(() => {
                  const el =
                    record.recordType === 'CATEGORY'
                      ? document.getElementById(`category-card-${record.recordId}`) ||
                        document.getElementById('category-mega-menu')
                      : record.recordType === 'RFQ'
                        ? document.getElementById('recent-rfqs-section')
                        : document.getElementById(`featured-product-card-${record.recordId}`) ||
                          document.getElementById('featured-products-section') ||
                          document.getElementById('category-mega-menu');
                  if (el) {
                    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    if (el.id.startsWith('featured-product-card-')) {
                      el.classList.add('ring-2', 'ring-[#EA580C]', 'ring-offset-2');
                      window.setTimeout(() => {
                        el.classList.remove('ring-2', 'ring-[#EA580C]', 'ring-offset-2');
                      }, 3200);
                    }
                  }
                }, 300);
              }}
            />

            {/* ADMIN MENU GRID RIGHT IN MAIN VIEWPORT */}
            <section
              aria-labelledby="admin-viewport-menu-heading"
              data-testid="admin-viewport-menu"
              className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div>
                  <h3 id="admin-viewport-menu-heading" className="text-base sm:text-lg font-black text-slate-900">
                    Admin Menu
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Select any management tool below to open it inside this workspace.
                  </p>
                </div>
                <span className="text-xs font-semibold text-slate-500 tabular-nums">
                  {navigationItems.filter(i => i.id !== 'ADMIN_MENU_OVERVIEW').length} Modules
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {navigationItems
                  .filter(item => item.id !== 'ADMIN_MENU_OVERVIEW')
                  .map(item => {
                    const Icon = item.icon;
                    const cleanLabel = item.label.replace(/^[^\p{L}\p{N}]+/u, '').trim();
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectSidebarTab(item.id)}
                        className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-white hover:border-blue-500 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer group"
                      >
                        <span className="flex items-center gap-3 min-w-0">
                          <span className="w-9 h-9 rounded-lg bg-white border border-slate-200 text-blue-600 flex items-center justify-center shrink-0">
                            <Icon className="w-4 h-4" />
                          </span>
                          <span className="text-xs font-bold text-slate-900 truncate">
                            {cleanLabel}
                          </span>
                        </span>
                        <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-blue-600 shrink-0" />
                      </button>
                    );
                  })}
              </div>
            </section>

            <ActiveUsersPanel
              sessions={liveUserSessions}
              recentAuthEvents={recentAuthEvents}
              counts={liveUserCounts}
              isLoading={isLoadingLiveUsers}
              authEmailAlertsEnabled={authEmailAlertsEnabled}
              isTogglingAuthAlerts={isTogglingAuthAlerts}
              onRefresh={() => void fetchLiveActiveUsers()}
              onToggleAuthEmailAlerts={() => void handleToggleAuthEmailAlerts()}
            />
          </div>
        )}

        <AdminTabErrorBoundary resetKey={activeTab}>
        <Suspense
          fallback={
            <div className="bg-white rounded-2xl border border-slate-200 p-8 flex items-center justify-center">
              <TradeHeavenDataLoader message="Loading admin module..." />
            </div>
          }
        >
        {activeTab === 'CUSTOM_PAGE_BUILDER' && (
          <div className="space-y-4" data-testid="admin-custom-page-builder-section">
            <ElementorCustomPageStudio
              onNavigate={onNavigate}
            />
          </div>
        )}

        {activeTab === 'CATEGORY_TAG_EXPLORER' && (
          <div className="space-y-4" data-testid="admin-category-tag-explorer-section">
            <AdminCategoryTagExplorer
              currentUser={effectiveAdminUser}
              selectedCurrency={selectedCurrency}
              onNavigate={onNavigate}
            />
          </div>
        )}

        {activeTab === 'SITE_SPEED_OPTIMIZER' && (
          <div className="space-y-4" data-testid="admin-site-speed-optimizer-section">
            <SiteSpeedOptimizerPanel currentUser={effectiveAdminUser} />
          </div>
        )}

        {activeTab === 'WHOLE_SITE_MANAGER' && (
          <div className="space-y-4" data-testid="admin-whole-site-manager-section">
            <WholeSitePageControlCenter
              currentUser={effectiveAdminUser}
              onNavigate={onNavigate}
              onOpenAdminTab={tabId => handleSelectSidebarTab(tabId)}
            />
          </div>
        )}

        {activeTab === 'ACTIVE_USERS' && (
          <div className="space-y-4" data-testid="admin-active-users-section">
            <ActiveUsersPanel
              sessions={liveUserSessions}
              recentAuthEvents={recentAuthEvents}
              counts={liveUserCounts}
              isLoading={isLoadingLiveUsers}
              authEmailAlertsEnabled={authEmailAlertsEnabled}
              isTogglingAuthAlerts={isTogglingAuthAlerts}
              onRefresh={() => void fetchLiveActiveUsers()}
              onToggleAuthEmailAlerts={() => void handleToggleAuthEmailAlerts()}
            />
          </div>
        )}

        {activeTab === 'WALLET_MANAGER' && (
          <div className="space-y-4">
            <AdminWalletManagerModule />
          </div>
        )}

        {activeTab === 'BUYER_CHAT_DESK' && (
          <div className="w-full max-w-full min-w-0 space-y-4" data-testid="admin-buyer-chat-desk-section">
            <AdminBuyerChatDeskModule />
          </div>
        )}

        {activeTab === 'CLIENT_LISTING_OFFER_STUDIO' && (
          <div className="space-y-4">
            <MemberListingOfferStudio onNavigate={onNavigate} />
          </div>
        )}

        {activeTab === 'OFFERS_ANNOUNCEMENTS' && (
          <div className="space-y-4">
            <OffersAnnouncementsAdminModule onRefreshQueue={refreshDeliveryQueueStatus} />
          </div>
        )}

        {activeTab === 'MASTER_UPLOADS_VAULT' && (
          <div className="space-y-4">
            <UniversalSiteUploadsVault
              currentUserEmail={effectiveAdminUser.email}
            />
          </div>
        )}

        {activeTab === 'CLIENT_UPLOADS' && (
          <div className="space-y-4">
            <ClientUploadsAdminModule
              onOpenPaymentCheckout={onOpenPaymentCheckout}
              currentUserEmail={effectiveAdminUser.email}
            />
          </div>
        )}

        {activeTab === 'WHATSAPP_QUEUE' && (
          <div className="space-y-4">
            <AdminWhatsappQueueModule />
          </div>
        )}

        {activeTab === 'ROLES_PERMISSIONS' && (
          <div className="space-y-4">
            <AdminRolesPermissionsModule />
          </div>
        )}

        {activeTab === 'AUTOMATED_EMAIL_SUITE' && (
          <div className="space-y-4">
            <AutomatedEmailMarketingSuite
              onOpenPaymentCheckout={onOpenPaymentCheckout}
              onSwitchToCustomDispatcher={() => handleSelectSidebarTab('CUSTOM_EMAIL_DISPATCHER')}
            />
          </div>
        )}

        {activeTab === 'CUSTOM_EMAIL_DISPATCHER' && (
          <div className="space-y-6">
            <AutomatedEmailMarketingSuite
              onOpenPaymentCheckout={onOpenPaymentCheckout}
            />
            <div className="p-4 rounded-2xl bg-slate-900 text-white border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400/30 text-amber-300 flex items-center justify-center shrink-0">
                  <Code2 className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs sm:text-sm font-black">
                    Manage Automated &lsquo;Renewal Offer&rsquo; HTML Templates &amp; Conversion Insights
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Edit raw HTML source with dynamic placeholders (<code className="text-amber-300 font-mono">{'{{userName}}'}</code>, <code className="text-emerald-300 font-mono">{'{{planName}}'}</code>) or monitor open rates, CTR, and conversion status.
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleSelectSidebarTab('RENEWAL_INSIGHTS')}
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer transition-all"
                >
                  <TrendingUp className="w-3.5 h-3.5" />
                  <span>Renewal Insights →</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectSidebarTab('RENEWAL_EMAIL_HTML_EDITOR')}
                  className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black flex items-center gap-1.5 cursor-pointer transition-all"
                >
                  <Code2 className="w-3.5 h-3.5" />
                  <span>Renewal HTML Editor →</span>
                </button>
              </div>
            </div>
            <CustomEmailDispatcherAdminModule onOpenPaymentCheckout={onOpenPaymentCheckout} />
          </div>
        )}

        {activeTab === 'RENEWAL_INSIGHTS' && (
          <div className="space-y-4">
            <RenewalInsightsAdminModule
              onOpenPaymentCheckout={onOpenPaymentCheckout}
              onNavigateToHtmlEditor={() => handleSelectSidebarTab('RENEWAL_EMAIL_HTML_EDITOR')}
              onNavigateToDispatcher={() => handleSelectSidebarTab('CUSTOM_EMAIL_DISPATCHER')}
            />
          </div>
        )}

        {activeTab === 'RENEWAL_EMAIL_HTML_EDITOR' && (
          <div className="space-y-6">
            <RenewalEmailHtmlEditor
              onOpenPaymentCheckout={onOpenPaymentCheckout}
              onNavigateToInsights={() => handleSelectSidebarTab('RENEWAL_INSIGHTS')}
            />
            <RenewalOfferEmailHtmlManager onOpenPaymentCheckout={onOpenPaymentCheckout} />
          </div>
        )}

        {activeTab === 'PRODUCT_IMAGE_SYSTEM' && (
          <div className="space-y-4">
            <DedicatedProductImageSystem
              onViewOnHomepage={(record) => {
                onNavigate('HOMEPAGE');
                window.setTimeout(() => {
                  const el =
                    record.recordType === 'CATEGORY'
                      ? document.getElementById(`category-card-${record.recordId}`) ||
                        document.getElementById('category-mega-menu')
                      : record.recordType === 'RFQ'
                        ? document.getElementById('recent-rfqs-section')
                        : document.getElementById(`featured-product-card-${record.recordId}`) ||
                          document.getElementById('featured-products-section') ||
                          document.getElementById('category-mega-menu');
                  if (el) {
                    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    if (el.id.startsWith('featured-product-card-')) {
                      el.classList.add('ring-2', 'ring-[#EA580C]', 'ring-offset-2');
                      window.setTimeout(() => {
                        el.classList.remove('ring-2', 'ring-[#EA580C]', 'ring-offset-2');
                      }, 3200);
                    }
                  }
                }, 300);
              }}
            />
          </div>
        )}

        {activeTab === 'BULK_CSV_IMPORT' && (
          <div className="space-y-4">
            <BulkCsvProductImporter onImportSuccess={(count) => triggerToast('success', `Successfully imported ${count} products into supplier catalog!`)} />
          </div>
        )}

        {activeTab === 'MULTI_FILE_UPLOAD' && (
          <div className="space-y-4">
            <MultiImageBatchUploader onAssignImages={(assignments) => triggerToast('success', `Successfully assigned and saved ${assignments.length} product images!`)} />
          </div>
        )}

        {activeTab === 'BATCH_IMAGE_IMPORT' && (
          <div className="space-y-4">
            <BatchImageCsvImporter onUpdateSuccess={(count) => triggerToast('success', `Successfully updated ${count} product image URLs!`)} />
          </div>
        )}

        {activeTab === 'CMS' && (
          <div className="space-y-4">
            <SiteContentCmsEditor currentUser={effectiveAdminUser} />
          </div>
        )}

        {activeTab === 'DATABASE' && (
          <div className="space-y-4">
            <ClientAdminView
              selectedCurrency={selectedCurrency}
              onOpenPaymentCheckout={onOpenPaymentCheckout}
              currentUser={effectiveAdminUser}
              onUpdateCurrentUser={onUpdateCurrentUser}
            />
          </div>
        )}

        {activeTab === 'DIAGNOSTICS' && (
          <div className="space-y-4">
            <DatabaseDiagnosticTool />
          </div>
        )}

        {activeTab === 'REGISTERED_SUPPLIERS' && (
          <div className="space-y-4">
            <RegisteredSuppliersAdmin />
          </div>
        )}

        {activeTab === 'SOCIAL_AUTO_FETCH' && (
          <div className="space-y-4">
            <SocialAutoFetchAdminModule authToken={effectiveAdminUser?.token || ''} />
          </div>
        )}

        {activeTab === 'SMART_IMPORTER' && (
          <div className="space-y-4" data-testid="admin-smart-importer-section">
            <SmartImporterAdminModule
              authToken={effectiveAdminUser?.token || ''}
              onPublishedSuccess={(count) =>
                triggerToast('success', `Published ${count} verified record(s) to Trade Heaven!`)
              }
            />
          </div>
        )}

        {activeTab === 'AUTO_BUYERS_ENGINE' && (
          <div className="space-y-4" data-testid="admin-auto-buyers-engine-section">
            <AutoBuyerDiscoveryModule
              authToken={effectiveAdminUser?.token || ''}
              onBuyersSaved={(count) =>
                triggerToast('success', `Verified & saved ${count} non-Indian record(s) live to portal!`)
              }
            />
          </div>
        )}

        {activeTab === 'LEAD_DISCOVERY_CENTER' && (
          <div className="space-y-4" data-testid="admin-lead-discovery-center-section">
            <LeadDiscoveryCenter
              authToken={effectiveAdminUser?.token || ''}
              onNotify={triggerToast}
            />
          </div>
        )}

        {activeTab === 'CRM' && (
          <div className="space-y-4">
            <BulkEntityCrmModule />
          </div>
        )}

        {activeTab === 'PRICING' && (
          <div className="space-y-4">
            <PlanPricingAdminModule
              currentUserRole={effectiveAdminUser.role}
              onNavigateView={onNavigate}
            />
          </div>
        )}

        {activeTab === 'ACTIVITY_LOGS' && (
          <div className="space-y-4">
            <ActivityLogAdminModule />
          </div>
        )}

        {activeTab === 'USER_DELETION_LOG' && (
          <div className="space-y-4">
            <UserDeletionLogModule currentUser={effectiveAdminUser} />
          </div>
        )}

        {activeTab === 'SEO_RANKING_TRACKER' && (
          <SeoRankingTrackerAdminModule
            onOpenBlogArticle={(slug) => {
              onNavigate('SEO_BLOG', { slug });
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenBlogPortal={() => {
              onNavigate('SEO_BLOG');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {activeTab === 'SEO_HEALTH' && (
          <SeoHealthDashboard
            currentUser={effectiveAdminUser}
            onOpenRankingTracker={() => handleSelectSidebarTab('SEO_RANKING_TRACKER')}
            onOpenBlogArticle={(slug) => {
              onNavigate('SEO_BLOG', { slug });
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {activeTab === 'BLOG_LAUNCH_RECORDS' && (
          <BlogLaunchRecordsAdminModule
            onOpenBlogArticle={(slug) => {
              onNavigate('SEO_BLOG', { slug });
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenBlogPortal={() => {
              onNavigate('SEO_BLOG');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {activeTab === 'DEPLOYMENT_HEALTH' && (
          <DeploymentHealthMonitor />
        )}

        {activeTab === 'SITE_BACKUPS' && (
          <SiteBackupsAdminModule authToken={effectiveAdminUser?.token || ''} />
        )}

        {activeTab === 'BUYER_RADAR' && (
          <BuyerRadarModule currentUser={effectiveAdminUser} />
        )}

        {activeTab === 'DIRECT_INQUIRIES' && (
          <DirectInquiriesAdminModule authToken={effectiveAdminUser?.token || ''} />
        )}

        {activeTab === 'UNIVERSAL_CMS' && (
          <UniversalCmsAdminModule />
        )}

        {activeTab === 'COUNTRIES' && (
          <CountryPortalCmsManager
            initialCountryId={selectedCountryId || 'uk'}
            onPreviewLiveCountry={(cid) => {
              window.location.href = `/?view=COUNTRY_HUB&country=${encodeURIComponent(cid)}`;
            }}
          />
        )}
        </Suspense>
        </AdminTabErrorBoundary>

      </main>
    </div>
  );
};
