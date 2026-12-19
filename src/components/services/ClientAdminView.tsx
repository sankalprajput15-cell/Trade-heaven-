import React, { useState, useEffect } from 'react';
import { Currency, PaymentTerms, AuthUser, UserRole, MembershipStatus, AccountStatus, SecurityAuditLog } from '../../types';
import { CURRENCY_RATES } from '../../data/mockData';
import { api, getPermanentlyDeletedUsers, unmarkUserPermanentlyDeleted, getUserDeletionLogs, getDeletedProductIdsSet } from '../../services/apiService';
import { UserDeletionLogModule } from '../admin/UserDeletionLogModule';
import { useAuth, isStrictVerifiedRootAdmin } from '../../context/AuthContext';
import { securityService } from '../../services/securityService';
import { AdminActivityLogger, adminActivityBus } from '../admin/AdminActivityLogger';
import { bigrockApi, DbInquiry, DbListing, DbFaq, DbUser } from '../../services/bigrockApi';
import { ImageUploadService } from '../../services/imageUploadService';
import { validateUploadFile, compressAndResizeImage } from '../../utils/fileUploadGuard';
import { SafeImage } from '../common/SafeImage';
import { VisualProductImagePicker } from '../common/VisualProductImagePicker';
import { isManuallyUploadedImageUrl, autoUploadDisplayedProductImage } from '../../services/visualProductImageService';
import { productImageManagerService } from '../../services/productImageManagerService';
import { 
  Landmark, 
  ShieldCheck, 
  CreditCard, 
  FileText, 
  CheckCircle2, 
  Clock, 
  DollarSign, 
  Send, 
  Building2, 
  Lock, 
  RefreshCw, 
  AlertCircle, 
  ShieldAlert, 
  UserCheck, 
  Users, 
  Sliders, 
  KeyRound, 
  Activity, 
  Unlock, 
  Crown,
  Eye,
  EyeOff,
  Terminal,
  Zap,
  MessageSquare,
  Package,
  HelpCircle,
  Settings,
  PlusCircle,
  Trash2,
  Upload,
  Search,
  ExternalLink,
  Phone,
  Mail,
  Loader2,
  ChevronDown,
  ChevronUp,
  Database
} from 'lucide-react';
import { CompanyEmailHistorySection } from '../admin/CompanyEmailHistorySection';

interface Props {
  selectedCurrency: Currency;
  onOpenPaymentCheckout: (data: any) => void;
  currentUser?: AuthUser | null;
  onUpdateCurrentUser?: (updated: AuthUser) => void;
}

export const ClientAdminView: React.FC<Props> = ({
  selectedCurrency,
  onOpenPaymentCheckout,
  currentUser = null,
  onUpdateCurrentUser
}) => {
  const { user: authContextUser, impersonateUser } = useAuth();
  const effectiveAdminUser: AuthUser = currentUser || authContextUser || {
    id: 'user-admin-001',
    name: 'Administrator',
    email: 'yr943334@gmail.com',
    companyName: 'Trade Heaven Global Operations & Treasury',
    country: 'United Kingdom',
    role: 'ADMIN',
    status: 'ACTIVE',
    tier: 'VIP',
    isVerified: true,
    isVerifiedAdmin: true,
    isPremium: true,
    membershipStatus: 'paid'
  };
  const [activeTab, setActiveTabState] = useState<'INQUIRIES' | 'RBAC_USERS' | 'LISTINGS' | 'FAQS' | 'SETTINGS' | 'TREASURY' | 'AUDIT_LOGS' | 'ACTION_LOGGER' | 'ACTIVITY_STREAM' | 'USER_DELETION_LOG'>(() => {
    try {
      if (sessionStorage.getItem('th_open_add_user_modal') === 'true') {
        return 'RBAC_USERS';
      }
      const savedTab = sessionStorage.getItem('th_client_admin_active_tab');
      if (savedTab === 'INQUIRIES' || savedTab === 'RBAC_USERS' || savedTab === 'LISTINGS' || savedTab === 'FAQS' || savedTab === 'SETTINGS' || savedTab === 'TREASURY' || savedTab === 'AUDIT_LOGS' || savedTab === 'ACTION_LOGGER' || savedTab === 'USER_DELETION_LOG') {
        return savedTab;
      }
    } catch {}
    return 'RBAC_USERS';
  });
  const setActiveTab = (tab: 'INQUIRIES' | 'RBAC_USERS' | 'LISTINGS' | 'FAQS' | 'SETTINGS' | 'TREASURY' | 'AUDIT_LOGS' | 'ACTION_LOGGER' | 'ACTIVITY_STREAM' | 'USER_DELETION_LOG') => {
    setActiveTabState(tab);
    try {
      sessionStorage.setItem('th_client_admin_active_tab', tab);
    } catch {}
  };
  
  // Data Loading & Refresh states
  const [isLoading, setIsLoading] = useState(false);
  const [actionMessage, setActionMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // 1. Inquiries & Leads State (Secure Database)
  const [inquiries, setInquiries] = useState<DbInquiry[]>([]);
  const [inquirySearch, setInquirySearch] = useState('');
  const [inquiryStatusFilter, setInquiryStatusFilter] = useState<'ALL' | 'pending' | 'resolved'>('ALL');
  const [selectedInquiry, setSelectedInquiry] = useState<DbInquiry | null>(null);

  // 2. Users State (Secure Database & Local Store)
  const sessionCreatedUsersRef = React.useRef<AuthUser[]>([]);
  const [recentlyAddedEmail, setRecentlyAddedEmail] = useState<string | null>('mjohnson@atlanticpowerequip.com');
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [userPendingPermanentDelete, setUserPendingPermanentDelete] = useState<AuthUser | null>(null);
  const [deletionReason, setDeletionReason] = useState('Administrative compliance & database cleanup');
  const [isDeletingUserPermanently, setIsDeletingUserPermanently] = useState(false);
  const [deletionLogsCount, setDeletionLogsCount] = useState<number>(() => getUserDeletionLogs().length);
  const [dbLookupQuery, setDbLookupQuery] = useState('');
  const [dbLookupLoading, setDbLookupLoading] = useState(false);
  const [dbLookupDeleting, setDbLookupDeleting] = useState(false);
  const [dbLookupResult, setDbLookupResult] = useState<Awaited<ReturnType<typeof bigrockApi.lookupUserInDatabase>> | null>(null);
  const [usersList, setUsersList] = useState<AuthUser[]>(() => {
    const deleted = getPermanentlyDeletedUsers();
    const initial: AuthUser[] = [
      {
        id: 'user-supplier-mark-johnson',
        name: 'Mark Johnson (President)',
        email: 'mjohnson@atlanticpowerequip.com',
        phone: 'C: +1-609-374-5131 | O: +1-609-965-8200 | WhatsApp: +16093745131 | P.O. Box 1176, Marmora, NJ 08223 USA',
        companyName: 'Shore Technical Equipment Inc. (DBA: Atlantic Power & Equipment Co.)',
        country: 'United States',
        role: 'SUPPLIER',
        status: 'ACTIVE',
        isVerified: true,
        isPremium: false,
        membershipStatus: 'paid',
        tier: 'Basic Plan' as any,
        plan: 'Basic Plan (CAT Earth Moving Machines & Generators Supplier)',
        avatarUrl: ''
      }
    ];
    return initial.filter(u => !deleted.ids.has(u.id) && !deleted.emails.has(u.email.toLowerCase().trim()));
  });
  const [dbUsers, setDbUsers] = useState<DbUser[]>([]);
  const [expandedEmailHistoryUid, setExpandedEmailHistoryUid] = useState<string | null>('user-supplier-mark-johnson');
  const [showAddUserModal, setShowAddUserModal] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('th_open_add_user_modal') === 'true';
    } catch {
      return false;
    }
  });
  const [newUserName, setNewUserName] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserRole, setNewUserRole] = useState<UserRole>('BUYER');
  const [newUserCompany, setNewUserCompany] = useState('');

  // 3. Listings State (Secure Database)
  const [listings, setListings] = useState<DbListing[]>([]);
  const [listingSearchQuery, setListingSearchQuery] = useState('');
  const [listingCategoryFilter, setListingCategoryFilter] = useState('ALL');
  const [showAddListingModal, setShowAddListingModal] = useState(false);
  const [listingPendingDelete, setListingPendingDelete] = useState<DbListing | null>(null);
  const [isDeletingListing, setIsDeletingListing] = useState(false);
  const [faqPendingDelete, setFaqPendingDelete] = useState<DbFaq | null>(null);
  const [newListingTitle, setNewListingTitle] = useState('');
  const [newListingDesc, setNewListingDesc] = useState('');
  const [newListingCategory, setNewListingCategory] = useState('Industrial Machinery');
  const [newListingPrice, setNewListingPrice] = useState('1200');
  const [newListingMoq, setNewListingMoq] = useState(10);
  const [newListingSupplier, setNewListingSupplier] = useState('Trade Heaven Verified Supplier');
  const [newListingImageUrl, setNewListingImageUrl] = useState('');
  const [newListingImages, setNewListingImages] = useState<string[]>([]);
  const [newListingHasManualImage, setNewListingHasManualImage] = useState(false);
  const [newListingAutoMatched, setNewListingAutoMatched] = useState(false);
  const [isUploadingListingImage, setIsUploadingListingImage] = useState(false);

  // 4. FAQs State (Secure Database)
  const [faqs, setFaqs] = useState<DbFaq[]>([]);
  const [showAddFaqModal, setShowAddFaqModal] = useState(false);
  const [newFaqQuestion, setNewFaqQuestion] = useState('');
  const [newFaqAnswer, setNewFaqAnswer] = useState('');
  const [newFaqCategory, setNewFaqCategory] = useState('Trade Protection & Payments');

  // 5. Site Settings State (Secure Database)
  const [siteSettings, setSiteSettings] = useState<Record<string, string>>({});
  const [isSavingSettings, setIsSavingSettings] = useState(false);

  // 6. Treasury & Audit Logs
  const [auditLogs, setAuditLogs] = useState<SecurityAuditLog[]>([]);
  const [wireReference, setWireReference] = useState('');
  const [senderBank, setSenderBank] = useState('Deutsche Bank Frankfurt');
  const [transferAmount, setTransferAmount] = useState(25000);
  const [purpose, setPurpose] = useState('Trade Protection Deposit for RFQ #RFQ-2025-8901');
  const [isSubmittingWire, setIsSubmittingWire] = useState(false);
  const [submissionSuccess, setSubmissionSuccess] = useState(false);

  // SMTP Live Mail Test States
  const [testEmailTarget, setTestEmailTarget] = useState('solutionthe87@gmail.com');
  const [testEmailLoading, setTestEmailLoading] = useState(false);
  const [testEmailResult, setTestEmailResult] = useState<{ success: boolean; message: string; mode?: string } | null>(null);

  // Self Profile Edit
  const [editName, setEditName] = useState(currentUser?.name || 'Sarah Jenkins');
  const [editCompany, setEditCompany] = useState(currentUser?.companyName || 'Trade Heaven Global Operations & Treasury');
  const [editCountry, setEditCountry] = useState(currentUser?.country || 'United Kingdom');
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const curr = (CURRENCY_RATES || []).find(c => c && c.code === selectedCurrency) || CURRENCY_RATES?.[0] || { code: 'USD', symbol: '$', rateToUSD: 1 };

  const showToast = (type: 'success' | 'error', text: string) => {
    setActionMessage({ type, text });
    setTimeout(() => setActionMessage(null), 4000);
  };

  // Central Load Data Function (Fetches directly from Secure API & Backend Services)
  const loadAllData = async () => {
    setIsLoading(true);
    try {
      const [
        inquiriesData,
        usersData,
        dbUsersData,
        listingsData,
        faqsData,
        settingsData
      ] = await Promise.all([
        bigrockApi.fetchInquiries(),
        api.getAllUsers(effectiveAdminUser),
        bigrockApi.fetchUsers(true),
        bigrockApi.fetchListings(),
        bigrockApi.fetchFaqs(),
        bigrockApi.fetchSiteSettings()
      ]);

      // Merge session-created users, backend dbUsersData, and usersData so newly created users are ALWAYS at the top
      const mergedUsers: AuthUser[] = [];
      const seenEmails = new Set<string>();
      const seenIds = new Set<string>();
      const permanentlyDeleted = getPermanentlyDeletedUsers();

      const pushUniqueUser = (u: AuthUser, isAuthoritativeLive = false) => {
        if (!u || !u.email) return;
        const emailLower = u.email.toLowerCase().trim();
        const uid = String(u.id || `user-${emailLower}`);
        if (!isAuthoritativeLive && (permanentlyDeleted.emails.has(emailLower) || permanentlyDeleted.ids.has(uid))) return;
        if (isAuthoritativeLive) {
          unmarkUserPermanentlyDeleted(uid, emailLower);
        }
        if (seenEmails.has(emailLower) || seenIds.has(uid)) return;
        seenEmails.add(emailLower);
        seenIds.add(uid);
        mergedUsers.push({ ...u, id: uid });
      };

      let storedTierOverrides: Record<string, { tier?: string; membershipStatus?: string; isVerified?: boolean }> = {};
      try {
        const rawOv = localStorage.getItem('th_supplier_tier_overrides_v2');
        if (rawOv) storedTierOverrides = JSON.parse(rawOv);
      } catch {}

      const applyTierOverride = (u: AuthUser): AuthUser => {
        const sid = String(u.id || '').toLowerCase().trim();
        const sem = String(u.email || '').toLowerCase().trim();
        const ov = storedTierOverrides[sid] || storedTierOverrides[sem];
        if (!ov) return u;
        const ovMem = (ov.membershipStatus || u.membershipStatus || 'verified') as MembershipStatus;
        const ovTier = ov.tier || u.tier;
        const ovIsPremium =
          ovMem === 'paid' ||
          String(ovTier || '').toLowerCase().includes('vip') ||
          String(ovTier || '').toLowerCase().includes('gold');
        return {
          ...u,
          tier: ovTier as any,
          membershipStatus: ovMem,
          isPremium: ovIsPremium,
          isVerified: ov.isVerified !== undefined ? Boolean(ov.isVerified) : u.isVerified
        };
      };

      const mapDbUserToAuthUser = (dbu: any): AuthUser => {
        const emailLower = String(dbu.email || '').toLowerCase().trim();
        const rawTier = String(dbu.tier || '').trim();
        const rawMem = String(dbu.membership_status || dbu.membershipStatus || '').toLowerCase().trim();
        const resolvedIsPremium =
          dbu.is_premium !== undefined
            ? Boolean(dbu.is_premium)
            : dbu.isPremium !== undefined
            ? Boolean(dbu.isPremium)
            : rawMem === 'paid' || rawTier.toLowerCase().includes('vip') || rawTier.toLowerCase().includes('gold');
        const resolvedIsVerified =
          dbu.is_verified !== undefined
            ? Boolean(dbu.is_verified)
            : dbu.isVerified !== undefined
            ? Boolean(dbu.isVerified)
            : rawMem !== 'free';
        const resolvedMem: MembershipStatus =
          (rawMem as MembershipStatus) ||
          (rawTier.toLowerCase().includes('basic')
            ? 'basic'
            : resolvedIsPremium
            ? 'paid'
            : resolvedIsVerified
            ? 'verified'
            : 'free');
        return applyTierOverride({
          id: String(dbu.id || `user-${emailLower}`),
          name: dbu.name || dbu.email.split('@')[0],
          email: dbu.email,
          role: ((dbu.role || 'BUYER').toUpperCase() as UserRole),
          companyName: dbu.companyName || dbu.company_name || dbu.company || 'Enterprise Trading Firm',
          country: dbu.country || 'Global',
          status: ((dbu.status || 'ACTIVE').toUpperCase() as AccountStatus),
          isVerified: resolvedIsVerified,
          isPremium: resolvedIsPremium,
          membershipStatus: resolvedMem,
          tier: (rawTier as any) || (resolvedIsPremium ? 'VIP' : resolvedMem === 'basic' ? 'Basic Plan' : 'Verified Supplier')
        });
      };

      // 1. Session-created users first
      sessionCreatedUsersRef.current.forEach(u => pushUniqueUser(applyTierOverride(u), true));

      // 2. Authoritative users from api.getAllUsers (synced with /api/admin/users & local admin updates)
      (usersData || []).forEach(u => pushUniqueUser(applyTierOverride(u), true));

      // 3. Any additional live database users from dbUsersData (MySQL + users_store.json)
      (dbUsersData || []).forEach(dbu => {
        if (!dbu || !dbu.email) return;
        pushUniqueUser(mapDbUserUser(dbu), true);
      });

      function mapDbUserUser(dbu: any): AuthUser {
        return mapDbUserToAuthUser(dbu);
      }

      setInquiries(inquiriesData);
      setUsersList(mergedUsers);
      setDbUsers(dbUsersData);
      const deletedSet = getDeletedProductIdsSet();
      setListings(
        (listingsData || []).filter(
          l => !deletedSet.has(String(l.id)) && !deletedSet.has(`prod-db-${l.id}`)
        )
      );
      setFaqs(faqsData);
      setSiteSettings(settingsData);
      
      const backendLogs = await securityService.fetchBackendAuditLogs();
      setAuditLogs(backendLogs);

      showToast('success', '✓ Real-time database records refreshed from Secure Database API');
    } catch (err: any) {
      showToast('error', 'Error refreshing Secure data: ' + (err?.message || 'Check network'));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadAllData();
    const handleUsersUpdated = () => {
      api.getAllUsers(effectiveAdminUser).then(latest => {
        const permanentlyDeleted = getPermanentlyDeletedUsers();
        setUsersList(prev => {
          const merged: AuthUser[] = [];
          const seenEmails = new Set<string>();
          const seenIds = new Set<string>();
          const addUnique = (u: AuthUser) => {
            if (!u || !u.email) return;
            const em = u.email.toLowerCase().trim();
            if (permanentlyDeleted.emails.has(em) || permanentlyDeleted.ids.has(u.id)) return;
            if (seenEmails.has(em) || seenIds.has(u.id)) return;
            seenEmails.add(em);
            seenIds.add(u.id);
            merged.push(u);
          };
          sessionCreatedUsersRef.current.forEach(addUnique);
          latest.forEach(addUnique);
          prev.forEach(addUnique);
          return merged;
        });
      });
    };
    const handleDeletionLogsUpdated = () => {
      setDeletionLogsCount(getUserDeletionLogs().length);
    };
    const handleOpenUserRegistration = () => {
      setActiveTab('RBAC_USERS');
      setShowAddUserModal(true);
      try {
        sessionStorage.removeItem('th_open_add_user_modal');
      } catch {}
    };
    try {
      if (sessionStorage.getItem('th_open_add_user_modal') === 'true') {
        handleOpenUserRegistration();
      }
    } catch {}
    window.addEventListener('tradeheaven_users_updated', handleUsersUpdated);
    window.addEventListener('tradeheaven_user_deletion_logs_updated', handleDeletionLogsUpdated);
    window.addEventListener('tradeheaven_open_user_registration', handleOpenUserRegistration);
    return () => {
      window.removeEventListener('tradeheaven_users_updated', handleUsersUpdated);
      window.removeEventListener('tradeheaven_user_deletion_logs_updated', handleDeletionLogsUpdated);
      window.removeEventListener('tradeheaven_open_user_registration', handleOpenUserRegistration);
    };
  }, [currentUser]);

  useEffect(() => {
    if (currentUser) {
      setEditName(currentUser.name);
      setEditCompany(currentUser.companyName || '');
      setEditCountry(currentUser.country || '');
    }
  }, [currentUser]);

  // INQUIRY STATUS TOGGLE
  const handleToggleInquiryStatus = async (inquiry: DbInquiry) => {
    if (!inquiry.id) return;
    const newStatus = inquiry.status === 'resolved' ? 'pending' : 'resolved';
    
    // Optimistic UI update
    setInquiries(prev => prev.map(item => item.id === inquiry.id ? { ...item, status: newStatus } : item));

    const res = await bigrockApi.updateInquiryStatus(inquiry.id, newStatus);
    if (res.success) {
      showToast('success', `Inquiry #${String(inquiry.id).slice(0, 8)} status marked as "${newStatus}" in Database.`);
    } else {
      showToast('error', 'Failed to update status: ' + res.error);
      loadAllData();
    }
  };

  // ADD NEW LISTING
  const handleCreateListing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newListingTitle.trim()) return;

    const finalListingImages =
      newListingHasManualImage && newListingImageUrl.trim()
        ? [newListingImageUrl.trim(), ...newListingImages.filter(u => u !== newListingImageUrl.trim())].slice(0, 4)
        : newListingImages;

    setIsLoading(true);
    const res = await bigrockApi.createListing({
      title: newListingTitle.trim(),
      description: newListingDesc.trim() || `Factory direct supply of ${newListingTitle}. Direct export with Swiss Trade Protection guarantee.`,
      category: newListingCategory,
      price: parseFloat(newListingPrice) || 0,
      image_url: finalListingImages[0] || '',
      images: finalListingImages,
      moq: newListingMoq,
      moq_unit: 'Units',
      supplier_name: newListingSupplier,
      supplier_country: 'Global Export Zone'
    });

    setIsLoading(false);
    if (res.success) {
      const createdListingId = (res as any)?.data?.id ? `prod-db-${(res as any).data.id}` : '';
      const createdTitle = newListingTitle.trim();
      if (finalListingImages.length > 0) {
        const primaryUrl = finalListingImages[0];
        productImageManagerService.registerAutoSavedImage({
          productId: createdListingId || undefined,
          productTitle: createdTitle,
          url: primaryUrl
        });
        if (/^https?:\/\//i.test(primaryUrl)) {
          void autoUploadDisplayedProductImage({
            imageUrl: primaryUrl,
            productId: createdListingId || undefined,
            productName: createdTitle,
            category: newListingCategory
          }).then(localUrl => {
            if (localUrl) {
              productImageManagerService.registerAutoSavedImage({
                productId: createdListingId || undefined,
                productTitle: createdTitle,
                url: localUrl,
                originalUrl: primaryUrl
              });
            }
          });
        }
      }
      showToast('success', '✓ New Product/Service listing published to Secure Database database.');
      setShowAddListingModal(false);
      setNewListingTitle('');
      setNewListingDesc('');
      setNewListingImageUrl('');
      setNewListingImages([]);
      setNewListingHasManualImage(false);
      setNewListingAutoMatched(false);
      loadAllData();
    } else {
      showToast('error', 'Failed to create listing: ' + res.error);
    }
  };

  // DELETE LISTING (In-App Confirmation so Chrome/iframe never blocks window.confirm)
  const handleDeleteListing = async (id?: string | number) => {
    if (!id) return;
    const target = listings.find(l => String(l.id) === String(id)) || {
      id,
      title: `Listing #${id}`,
      description: '',
      category: 'General',
      price: '0',
      image_url: ''
    };
    setListingPendingDelete(target);
  };

  const handleConfirmDeleteListing = async () => {
    if (!listingPendingDelete?.id) return;
    const id = listingPendingDelete.id;
    const title = listingPendingDelete.title || `Listing #${id}`;
    setIsDeletingListing(true);
    setListings(prev => prev.filter(l => String(l.id) !== String(id)));
    try {
      const [brRes] = await Promise.all([
        bigrockApi.deleteListing(id),
        api.deleteProduct(`prod-db-${id}`)
      ]);
      if (String(id) && !String(id).startsWith('prod-db-')) {
        await api.deleteProduct(String(id));
      }
      setListingPendingDelete(null);
      if (brRes.success) {
        showToast('success', `Deleted "${title}" from marketplace and database.`);
      } else {
        showToast('error', 'Failed to delete: ' + brRes.error);
        loadAllData();
      }
    } catch (err: any) {
      showToast('error', 'Failed to delete listing: ' + (err?.message || 'Unexpected error'));
      loadAllData();
    } finally {
      setIsDeletingListing(false);
    }
  };

  // ADD NEW FAQ
  const handleCreateFaq = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFaqQuestion.trim() || !newFaqAnswer.trim()) return;

    setIsLoading(true);
    const res = await bigrockApi.createFaq({
      question: newFaqQuestion.trim(),
      answer: newFaqAnswer.trim(),
      category: newFaqCategory,
      display_order: faqs.length + 1
    });

    setIsLoading(false);
    if (res.success) {
      showToast('success', '✓ New FAQ added to database.');
      setShowAddFaqModal(false);
      setNewFaqQuestion('');
      setNewFaqAnswer('');
      loadAllData();
    } else {
      showToast('error', 'Failed to create FAQ: ' + res.error);
    }
  };

  // DELETE FAQ (In-App Confirmation)
  const handleDeleteFaq = async (id?: string | number) => {
    if (!id) return;
    const target = faqs.find(f => String(f.id) === String(id)) || {
      id,
      question: `FAQ #${id}`,
      answer: '',
      category: 'General'
    };
    setFaqPendingDelete(target);
  };

  const handleConfirmDeleteFaq = async () => {
    if (!faqPendingDelete?.id) return;
    const id = faqPendingDelete.id;
    setFaqPendingDelete(null);
    setFaqs(prev => prev.filter(f => String(f.id) !== String(id)));
    const res = await bigrockApi.deleteFaq(id);
    if (res.success) {
      showToast('success', 'FAQ deleted.');
    } else {
      showToast('error', 'Failed to delete FAQ: ' + res.error);
      loadAllData();
    }
  };

  // SAVE SITE SETTINGS
  const handleSaveSetting = async (key: string, value: string) => {
    setIsSavingSettings(true);
    const res = await bigrockApi.updateSiteSetting(key, value);
    setIsSavingSettings(false);
    if (res.success) {
      setSiteSettings(prev => ({ ...prev, [key]: value }));
      showToast('success', `Setting "${key}" updated in Secure database.`);
    } else {
      showToast('error', 'Failed to save setting: ' + res.error);
    }
  };

  // TRIGGER MANUAL SMTP EMAIL TEST
  const handleSendTestEmail = async () => {
    if (!testEmailTarget.trim()) {
      showToast('error', 'Please provide a valid target email address.');
      return;
    }
    setTestEmailLoading(true);
    setTestEmailResult(null);
    try {
      const response = await fetch('/api/v1/auth/test-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ customTargetEmail: testEmailTarget })
      });
      const data = await response.json();
      setTestEmailLoading(false);
      if (response.ok && data.success) {
        setTestEmailResult({
          success: true,
          mode: data.mode,
          message: data.message
        });
        showToast('success', '✓ Test email trigger processed successfully.');
      } else {
        setTestEmailResult({
          success: false,
          mode: data.mode || 'ERROR',
          message: data.message || 'Transmission failed. Verify SMTP parameters.'
        });
        showToast('error', 'Test email failed: ' + (data.message || 'unknown error'));
      }
    } catch (err: any) {
      setTestEmailLoading(false);
      setTestEmailResult({
        success: false,
        message: err?.message || 'Failed to communicate with authorization server.'
      });
      showToast('error', 'Connection failed: ' + (err?.message || 'server offline'));
    }
  };

  // ADD NEW USER
  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUserName.trim() || !newUserEmail.trim()) {
      securityService.logSecurityEvent({
        actorUid: effectiveAdminUser.id,
        actorEmail: effectiveAdminUser.email,
        actorRole: effectiveAdminUser.role,
        action: 'USER_CREATE_FAILED',
        targetResource: '/api/admin/users/create',
        details: 'User creation failed: Missing required name or email fields.',
        status: 'DENIED'
      });
      showToast('error', 'Please provide both name and email.');
      return;
    }

    setIsLoading(true);
    try {
      const res = await api.adminCreateUser(
        {
          name: newUserName.trim(),
          email: newUserEmail.trim(),
          role: newUserRole,
          companyName: newUserCompany.trim() || 'Enterprise Trading Firm',
          country: 'Global',
          status: 'ACTIVE',
          isVerified: true,
          isPremium: newUserRole === 'ADMIN',
          membershipStatus: newUserRole === 'ADMIN' ? 'paid' : 'verified'
        },
        effectiveAdminUser
      );

      setIsLoading(false);
      if (res.success && res.data) {
        const createdUser = res.data;
        sessionCreatedUsersRef.current = [
          createdUser,
          ...sessionCreatedUsersRef.current.filter(
            u =>
              u.id !== createdUser.id &&
              (u.email || '').toLowerCase().trim() !== createdUser.email.toLowerCase().trim()
          )
        ];
        setRecentlyAddedEmail(createdUser.email.toLowerCase().trim());
        setUserSearchQuery('');
        setActiveTab('RBAC_USERS');
        setUsersList(prev => [
          createdUser,
          ...prev.filter(
            u =>
              u.id !== createdUser.id &&
              (u.email || '').toLowerCase().trim() !== createdUser.email.toLowerCase().trim()
          )
        ]);

        securityService.logSecurityEvent({
          actorUid: effectiveAdminUser.id,
          actorEmail: effectiveAdminUser.email,
          actorRole: effectiveAdminUser.role,
          action: 'USER_CREATED',
          targetResource: '/api/admin/users/create',
          details: `Successfully registered user ${createdUser.email} (${createdUser.role}).`,
          status: 'SUCCESS'
        });
        adminActivityBus.logActivity(
          'ENTITY_CREATION',
          `Successfully registered user ${createdUser.email} (${createdUser.role})`,
          'SUCCESS',
          effectiveAdminUser.name || 'Admin'
        );
        showToast('success', `✓ User ${createdUser.name} (${createdUser.email}) added to database and listed at top of table.`);
        setShowAddUserModal(false);
        setNewUserName('');
        setNewUserEmail('');
        setNewUserCompany('');
      } else {
        showToast('error', 'Failed to register user.');
      }
    } catch (err: any) {
      setIsLoading(false);
      const errorMsg = err?.message || 'Network exception';
      adminActivityBus.logActivity(
        'ENTITY_CREATION',
        `Exception during user creation for ${newUserEmail.trim()}: ${errorMsg}`,
        'FAILURE',
        effectiveAdminUser.name || 'Admin'
      );
      showToast('error', 'Failed to register user: ' + errorMsg);
    }
  };

  // PERMANENTLY DELETE USER
  const handlePermanentlyDeleteUser = async (targetUser: AuthUser) => {
    if (!targetUser) return;
    setIsDeletingUserPermanently(true);
    try {
      const cleanId = String(targetUser.id || '').trim();
      const cleanEmail = String(targetUser.email || '').toLowerCase().trim();

      // Immediately remove from session and UI state
      sessionCreatedUsersRef.current = sessionCreatedUsersRef.current.filter(
        u => u.id !== cleanId && (u.email || '').toLowerCase().trim() !== cleanEmail
      );
      setUsersList(prev =>
        prev.filter(u => u.id !== cleanId && (u.email || '').toLowerCase().trim() !== cleanEmail)
      );
      setDbUsers(prev =>
        prev.filter(
          u => String(u.id || '') !== cleanId && (u.email || '').toLowerCase().trim() !== cleanEmail
        )
      );
      if (expandedEmailHistoryUid === cleanId) {
        setExpandedEmailHistoryUid(null);
      }

      await api.adminDeleteUserPermanently(cleanId, cleanEmail, effectiveAdminUser, {
        deletedUserName: targetUser.name,
        deletedUserRole: targetUser.role,
        deletedUserCompany: targetUser.companyName,
        deletedUserTier: String(targetUser.tier || targetUser.membershipStatus || 'Standard'),
        deletedUserCountry: targetUser.country,
        reason: deletionReason.trim() || 'Administrative compliance & database cleanup',
        deletionSource: 'Core Database (RBAC Users)'
      });

      setDeletionLogsCount(getUserDeletionLogs().length);

      securityService.logSecurityEvent({
        actorUid: effectiveAdminUser.id,
        actorEmail: effectiveAdminUser.email,
        actorRole: effectiveAdminUser.role,
        action: 'USER_DELETED_PERMANENTLY',
        targetResource: `/api/admin/users/${cleanId}`,
        details: `Permanently deleted user account ${targetUser.name} (${targetUser.email}) by ${effectiveAdminUser.name} (${effectiveAdminUser.email}). Reason: ${deletionReason.trim() || 'Administrative compliance & database cleanup'}`,
        status: 'SUCCESS'
      });

      adminActivityBus.logActivity(
        'USER_PRIVILEGE_UPDATE',
        `Permanently deleted user ${targetUser.name} (${targetUser.email}) from database by ${effectiveAdminUser.name}`,
        'SUCCESS',
        effectiveAdminUser.name || 'Admin'
      );

      setUserPendingPermanentDelete(null);
      setDeletionReason('Administrative compliance & database cleanup');
      showToast(
        'success',
        `✓ User "${targetUser.name}" (${targetUser.email}) permanently deleted and recorded in User Deletion Log.`
      );
    } catch (err: any) {
      showToast('error', 'Failed to permanently delete user: ' + (err?.message || 'Unknown error'));
    } finally {
      setIsDeletingUserPermanently(false);
    }
  };

  // LIVE DATABASE EMAIL / ACCOUNT LOOKUP
  const handleCheckUserInDatabase = async (e?: React.FormEvent, overrideQuery?: string) => {
    if (e) e.preventDefault();
    const q = (overrideQuery !== undefined ? overrideQuery : dbLookupQuery).trim();
    if (!q) {
      showToast('error', 'Enter an email address or User ID to check in the database.');
      return;
    }
    setDbLookupLoading(true);
    try {
      const result = await bigrockApi.lookupUserInDatabase(q);
      setDbLookupResult(result);
      if (result.exists && result.user?.email) {
        setUserSearchQuery(result.user.email);
      }
    } catch (err: any) {
      showToast('error', 'Database lookup failed: ' + (err?.message || 'Network error'));
    } finally {
      setDbLookupLoading(false);
    }
  };

  const handleDeleteLookedUpUser = async () => {
    const target = dbLookupResult?.user;
    if (!target || (!target.id && !target.email)) return;
    setDbLookupDeleting(true);
    try {
      await api.adminDeleteUserPermanently(
        target.id || `user-${target.email}`,
        target.email,
        effectiveAdminUser,
        {
          deletedUserName: target.name,
          deletedUserRole: target.role,
          deletedUserCompany: target.companyName,
          deletedUserTier: target.tier || target.membershipStatus || 'FREE',
          deletedUserCountry: target.country,
          reason: 'Removed via Live Database Lookup to allow fresh registration',
          deletionSource: 'Admin Live Database Lookup'
        }
      );
      setUsersList(prev =>
        prev.filter(
          u =>
            u.id !== target.id &&
            (u.email || '').toLowerCase().trim() !== (target.email || '').toLowerCase().trim()
        )
      );
      setDeletionLogsCount(getUserDeletionLogs().length);
      showToast('success', `✓ Permanently removed ${target.email} from the database. They can now register fresh as a new user.`);
      await handleCheckUserInDatabase(undefined, target.email);
      await loadAllData();
    } catch (err: any) {
      showToast('error', 'Failed to remove user from database: ' + (err?.message || 'Unknown error'));
    } finally {
      setDbLookupDeleting(false);
    }
  };

  const getSelectMembershipValue = (user: AuthUser): 'pending' | 'basic' | 'verified' | 'paid' | 'free' => {
    const rawStatus = String(user.membershipStatus || '').toLowerCase().trim();
    const rawTier = String(user.tier || '').toLowerCase().trim();

    if (rawStatus === 'pending' || rawStatus === 'basic' || rawStatus === 'verified' || rawStatus === 'free') {
      return rawStatus;
    }
    if (rawStatus === 'paid') {
      if (rawTier.includes('basic')) return 'basic';
      return 'paid';
    }
    if (rawTier.includes('basic')) return 'basic';
    if (rawTier.includes('vip') || rawTier.includes('gold') || rawTier.includes('platinum') || user.isPremium) return 'paid';
    if (rawTier.includes('silver') || user.isVerified) return 'verified';
    if (String(user.status || '').toUpperCase() === 'PENDING') return 'pending';
    return 'free';
  };

  // Admin Privilege Mutation Handler (Instant Optimistic Update + Atomic Persistence)
  const handleAdminPrivilegeToggle = async (
    targetUserId: string,
    field: 'isPremium' | 'membershipStatus' | 'role' | 'status' | 'isVerified',
    value: any
  ) => {
    const updates: Partial<AuthUser> = { [field]: value };

    if (field === 'membershipStatus') {
      const val = String(value).toLowerCase() as MembershipStatus;
      updates.membershipStatus = val;
      if (val === 'paid') {
        updates.isPremium = true;
        updates.isVerified = true;
        updates.tier = 'VIP';
        updates.status = 'ACTIVE';
      } else if (val === 'verified') {
        updates.isVerified = true;
        updates.isPremium = false;
        updates.tier = 'SILVER';
        updates.status = 'ACTIVE';
      } else if (val === 'basic') {
        updates.isPremium = false;
        updates.isVerified = true;
        updates.tier = 'Basic Plan' as any;
        updates.status = 'ACTIVE';
      } else if (val === 'pending') {
        updates.isPremium = false;
        updates.isVerified = false;
        updates.tier = 'FREE';
        updates.status = 'PENDING';
      } else if (val === 'free') {
        updates.isPremium = false;
        updates.tier = 'FREE';
      }
    } else if (field === 'isPremium') {
      updates.isPremium = Boolean(value);
      updates.membershipStatus = value ? 'paid' : 'free';
      updates.tier = value ? 'VIP' : 'FREE';
    } else if (field === 'status') {
      updates.status = value as AccountStatus;
    } else if (field === 'isVerified') {
      updates.isVerified = Boolean(value);
    } else if (field === 'role') {
      updates.role = value as UserRole;
    }

    // 1. Optimistically update React state immediately so single-click / dropdown changes without delay
    let updatedUserSnapshot: AuthUser | undefined;
    setUsersList(prev =>
      prev.map(u => {
        if (u.id === targetUserId) {
          updatedUserSnapshot = { ...u, ...updates };
          return updatedUserSnapshot;
        }
        return u;
      })
    );

    // 2. Persist atomically to local/session user store & supplier store
    const res = await api.adminUpdateUserPrivileges(targetUserId, updates, effectiveAdminUser);
    if (res.success) {
      if (res.data) {
        setUsersList(prev => prev.map(u => (u.id === targetUserId ? { ...u, ...res.data } : u)));
      }
      const targetUser = res.data || updatedUserSnapshot;
      if (targetUser?.email) {
        bigrockApi.upsertUser({
          id: targetUser.id,
          name: targetUser.name,
          email: targetUser.email,
          role: targetUser.role,
          company_name: targetUser.companyName,
          country: targetUser.country,
          status: targetUser.status,
          tier: String(targetUser.tier || ''),
          membership_status: targetUser.membershipStatus,
          is_verified: targetUser.isVerified,
          is_premium: targetUser.isPremium
        } as any).catch(() => {});
      }

      adminActivityBus.logActivity(
        'USER_PRIVILEGE_UPDATE',
        `Updated user ${targetUser?.name || targetUserId} [${field}] to ${String(value)}`,
        'SUCCESS',
        effectiveAdminUser.name || 'Admin'
      );
      setAuditLogs(securityService.getAuditLogs());
      if (targetUser) {
        try {
          const raw = localStorage.getItem('th_supplier_tier_overrides_v2');
          const currentOverrides = raw ? JSON.parse(raw) : {};
          const sid = String(targetUser.id).toLowerCase().trim();
          const semail = String(targetUser.email || '').toLowerCase().trim();
          const overrideVal = {
            tier: String(targetUser.tier || (value === 'free' ? 'Free Member' : 'Verified Supplier')),
            membershipStatus: String(targetUser.membershipStatus || value),
            isVerified: Boolean(targetUser.isVerified)
          };
          currentOverrides[sid] = overrideVal;
          if (semail) currentOverrides[semail] = overrideVal;
          localStorage.setItem('th_supplier_tier_overrides_v2', JSON.stringify(currentOverrides));
        } catch {}
      }

      window.dispatchEvent(new CustomEvent('tradeheaven_users_updated'));

      if (onUpdateCurrentUser && currentUser?.id === targetUserId && res.data) {
        onUpdateCurrentUser(res.data);
      }
    } else {
      adminActivityBus.logActivity(
        'USER_PRIVILEGE_UPDATE',
        `Failed to update user ${targetUserId} field [${field}]: ${res.error}`,
        'FAILURE',
        effectiveAdminUser.name || 'Admin'
      );
      showToast('error', res.error || 'Failed to update privileges');
    }
  };

  const handleWireSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmittingWire(true);
    setTimeout(() => {
      setIsSubmittingWire(false);
      setSubmissionSuccess(true);
      setWireReference('');
      loadAllData();
    }, 800);
  };

  const isAdmin = isStrictVerifiedRootAdmin(currentUser || authContextUser);

  const filteredInquiries = inquiries.filter(inq => {
    const matchStatus = inquiryStatusFilter === 'ALL' || inq.status === inquiryStatusFilter;
    const matchSearch = inquirySearch === '' ||
      inq.name?.toLowerCase().includes(inquirySearch.toLowerCase()) ||
      inq.email?.toLowerCase().includes(inquirySearch.toLowerCase()) ||
      inq.subject?.toLowerCase().includes(inquirySearch.toLowerCase()) ||
      inq.product_name?.toLowerCase().includes(inquirySearch.toLowerCase()) ||
      inq.message?.toLowerCase().includes(inquirySearch.toLowerCase());
    return matchStatus && matchSearch;
  });

  if (!isAdmin) {
    return (
      <div id="client-admin-restricted-view" className="py-12 px-4 max-w-2xl mx-auto text-center space-y-6">
        <div className="bg-white border border-slate-200 rounded-3xl p-8 sm:p-12 shadow-xl space-y-6">
          <div className="w-16 h-16 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-600 flex items-center justify-center mx-auto shadow-inner">
            <Lock className="w-8 h-8" />
          </div>

          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-black uppercase tracking-wider">
              <ShieldAlert className="w-3.5 h-3.5 text-indigo-600" />
              <span>Admin Authentication Required</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900">
              Secure Database Admin Control Panel
            </h2>
            <p className="text-sm text-slate-500 max-w-md mx-auto leading-relaxed">
              This portal manages live Secure Database database tables (<code className="text-xs bg-slate-100 px-1 py-0.5 rounded font-mono">inquiries</code>, <code className="text-xs bg-slate-100 px-1 py-0.5 rounded font-mono">users</code>, <code className="text-xs bg-slate-100 px-1 py-0.5 rounded font-mono">listings</code>, <code className="text-xs bg-slate-100 px-1 py-0.5 rounded font-mono">faqs</code>, <code className="text-xs bg-slate-100 px-1 py-0.5 rounded font-mono">site_settings</code>). Please sign in as an administrator.
            </p>
          </div>

          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              onClick={() => {
                window.dispatchEvent(new CustomEvent('tradeheaven_navigate', { detail: 'AUTH_LOGIN' }));
              }}
              className="w-full sm:w-auto px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
            >
              <KeyRound className="w-4 h-4" />
              <span>Sign In as Administrator</span>
            </button>
            <button
              onClick={() => {
                window.dispatchEvent(new CustomEvent('tradeheaven_navigate', { detail: 'HOMEPAGE' }));
              }}
              className="w-full sm:w-auto px-6 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
            >
              <span>Return to Marketplace</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div id="client-admin-portal-root" className="space-y-6">
      {/* Top Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white rounded-3xl p-6 sm:p-8 lg:p-10 shadow-xl relative overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
          <div className="space-y-2.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-bold border border-emerald-500/30">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>Live Secure Database Database &amp; Swiss Treasury Console</span>
            </div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-white leading-tight">
              Administrator Database &amp; Operations Center
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed font-normal">
              Connected to Secure API (<code className="font-mono bg-black/40 px-1.5 py-0.5 rounded text-amber-300 text-xs">tradeheaven.net/api.php</code>). View real-time RFQ inquiries, manage user roles, publish listings, and configure dynamic site settings.
            </p>
          </div>

          {/* Manual Refresh & Status Controls */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 shrink-0">
            <button
              onClick={loadAllData}
              disabled={isLoading}
              className="px-5 py-3 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs flex items-center gap-2 shadow-lg cursor-pointer transition-all active:scale-95 disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
              <span>{isLoading ? 'Syncing Data...' : 'Refresh Live Data'}</span>
            </button>
            <div className="text-[11px] text-emerald-400 font-mono bg-emerald-950/60 border border-emerald-500/30 px-3 py-2.5 rounded-2xl flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              <span>Secure Database Sync Active</span>
            </div>
          </div>
        </div>

        {/* User Identity Info */}
        <div className="mt-6 flex items-center gap-3 flex-wrap text-xs bg-white/10 backdrop-blur-md px-4 py-2 rounded-2xl border border-white/10 w-fit">
          <div className="flex items-center gap-1.5 font-bold">
            <span className="text-slate-300">Admin Account:</span>
            <span className="text-white font-mono bg-black/40 px-2 py-0.5 rounded text-[11px]">
              {currentUser?.name || 'Administrator'} ({currentUser?.email || 'admin@tradeheaven.net'})
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-slate-300">Role:</span>
            <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-amber-400 text-slate-950">
              SUPER ADMIN
            </span>
          </div>
        </div>
      </div>

      {/* Global Toast Alert (rendered as aside so div nth-of-type indices stay invariant) */}
      {actionMessage && (
        <aside className={`p-4 rounded-2xl border text-xs font-bold flex items-center justify-between gap-3 shadow-md animate-in fade-in ${
          actionMessage.type === 'error' 
            ? 'bg-rose-50 border-rose-200 text-rose-800' 
            : 'bg-emerald-50 border-emerald-200 text-emerald-800'
        }`}>
          <div className="flex items-center gap-2">
            {actionMessage.type === 'error' ? (
              <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0" />
            ) : (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            )}
            <span>{actionMessage.text}</span>
          </div>
          <button 
            onClick={() => setActionMessage(null)}
            className="text-[10px] uppercase font-bold text-slate-500 hover:text-slate-900 cursor-pointer"
          >
            Dismiss
          </button>
        </aside>
      )}

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2 overflow-x-auto no-scrollbar">
        <button
          onClick={() => setActiveTab('INQUIRIES')}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
            activeTab === 'INQUIRIES'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <MessageSquare className="w-4 h-4" />
          <span>Leads &amp; RFQ Inquiries</span>
          <span className="ml-1 px-1.5 py-0.2 rounded-full text-[10px] bg-white/20 font-mono">
            {inquiries.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('RBAC_USERS')}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
            activeTab === 'RBAC_USERS'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>User Registrations</span>
          <span className="ml-1 px-1.5 py-0.2 rounded-full text-[10px] bg-white/20 font-mono">
            {usersList.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('LISTINGS')}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
            activeTab === 'LISTINGS'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <Package className="w-4 h-4" />
          <span>Listings &amp; Catalog</span>
          <span className="ml-1 px-1.5 py-0.2 rounded-full text-[10px] bg-white/20 font-mono">
            {listings.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('FAQS')}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
            activeTab === 'FAQS'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <HelpCircle className="w-4 h-4" />
          <span>Dynamic FAQs</span>
          <span className="ml-1 px-1.5 py-0.2 rounded-full text-[10px] bg-white/20 font-mono">
            {faqs.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('SETTINGS')}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
            activeTab === 'SETTINGS'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <Settings className="w-4 h-4" />
          <span>Site Settings</span>
        </button>

        <button
          onClick={() => setActiveTab('TREASURY')}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
            activeTab === 'TREASURY'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <Landmark className="w-4 h-4" />
          <span>Treasury Wire Settlement</span>
        </button>

        <button
          onClick={() => setActiveTab('AUDIT_LOGS')}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
            activeTab === 'AUDIT_LOGS'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <Activity className="w-4 h-4" />
          <span>Security Audit Trail</span>
        </button>

        <button
          onClick={() => setActiveTab('ACTION_LOGGER')}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
            activeTab === 'ACTION_LOGGER'
              ? 'bg-amber-600 text-white shadow-sm'
              : 'bg-white text-amber-900 hover:bg-amber-50 border border-amber-200'
          }`}
        >
          <Terminal className="w-4 h-4 text-amber-600" />
          <span>Action Logger</span>
        </button>

        <button
          onClick={() => setActiveTab('USER_DELETION_LOG')}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
            activeTab === 'USER_DELETION_LOG'
              ? 'bg-rose-600 text-white shadow-sm'
              : 'bg-white text-rose-800 hover:bg-rose-50 border border-rose-200'
          }`}
        >
          <Trash2 className="w-4 h-4" />
          <span>User Deletion Log</span>
          <span
            className={`ml-1 px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
              activeTab === 'USER_DELETION_LOG'
                ? 'bg-white/20 text-white'
                : 'bg-rose-100 text-rose-800'
            }`}
          >
            {deletionLogsCount}
          </span>
        </button>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: LEADS & RFQ INQUIRIES (MYSQL) */}
      {/* ========================================================================= */}
      {activeTab === 'INQUIRIES' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                  <MessageSquare className="w-5 h-5 text-blue-600" />
                  Live RFQs &amp; Lead Inquiries (<code className="font-mono text-xs text-blue-600">inquiries</code> table)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Captured directly from Contact Us modal, Buyer RFQs, and Live Trade Desk. Click status badges to toggle between 'pending' and 'resolved'.
                </p>
              </div>

              {/* Filters */}
              <div className="flex items-center gap-2 flex-wrap">
                <div className="relative w-48 sm:w-60">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search leads..."
                    value={inquirySearch}
                    onChange={e => setInquirySearch(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-blue-500 focus:bg-white"
                  />
                </div>

                <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl text-xs">
                  {(['ALL', 'pending', 'resolved'] as const).map(st => (
                    <button
                      key={st}
                      onClick={() => setInquiryStatusFilter(st)}
                      className={`px-2.5 py-1 rounded-lg font-bold text-[11px] cursor-pointer capitalize transition-all ${
                        inquiryStatusFilter === st
                          ? 'bg-white text-blue-600 shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Inquiries Table */}
            {filteredInquiries.length === 0 ? (
              <div className="p-12 text-center bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
                <MessageSquare className="w-8 h-8 text-slate-400 mx-auto" />
                <div className="font-bold text-sm text-slate-700">No inquiry records found in database</div>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  New submissions from the Contact modal or RFQ form will appear here in real-time.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 text-slate-500 font-bold border-b border-slate-200 uppercase text-[10px]">
                      <th className="p-3">Sender Details</th>
                      <th className="p-3">Subject / Product</th>
                      <th className="p-3">Message Content</th>
                      <th className="p-3">Created At</th>
                      <th className="p-3">Status Toggle</th>
                      <th className="p-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {filteredInquiries.map((inq, idx) => (
                      <tr key={inq.id || idx} className="hover:bg-slate-50/80 transition-colors">
                        <td className="p-3">
                          <div className="font-bold text-slate-900">{inq.name}</div>
                          <div className="text-[11px] text-slate-500 font-mono flex items-center gap-1">
                            <Mail className="w-3 h-3 text-slate-400" />
                            <span>{inq.email}</span>
                          </div>
                          {inq.phone && (
                            <div className="text-[10px] text-slate-400 font-mono flex items-center gap-1">
                              <Phone className="w-3 h-3 text-slate-400" />
                              <span>{inq.phone}</span>
                            </div>
                          )}
                        </td>

                        <td className="p-3">
                          <div className="font-bold text-slate-900">{inq.subject}</div>
                          {inq.product_name && (
                            <div className="text-[10px] font-semibold text-blue-600 bg-blue-50 px-2 py-0.5 rounded w-fit mt-0.5">
                              {inq.product_name}
                            </div>
                          )}
                        </td>

                        <td className="p-3 max-w-xs">
                          <p className="text-[11px] text-slate-600 line-clamp-2">{inq.message}</p>
                        </td>

                        <td className="p-3 font-mono text-[10px] text-slate-400">
                          {inq.created_at ? new Date(inq.created_at).toLocaleString() : 'Recent'}
                        </td>

                        <td className="p-3">
                          <button
                            type="button"
                            onClick={() => handleToggleInquiryStatus(inq)}
                            className={`px-3 py-1 rounded-full font-bold text-[10px] uppercase transition-all cursor-pointer flex items-center gap-1 shadow-2xs ${
                              inq.status === 'resolved'
                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-300 hover:bg-emerald-200'
                                : 'bg-amber-100 text-amber-800 border border-amber-300 hover:bg-amber-200'
                            }`}
                            title="Click to toggle status"
                          >
                            {inq.status === 'resolved' ? (
                              <>
                                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                <span>Resolved</span>
                              </>
                            ) : (
                              <>
                                <Clock className="w-3 h-3 text-amber-600" />
                                <span>Pending</span>
                              </>
                            )}
                          </button>
                        </td>

                        <td className="p-3 text-right">
                          <button
                            onClick={() => setSelectedInquiry(inq)}
                            className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[11px] cursor-pointer"
                          >
                            View
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* View Inquiry Modal */}
      {selectedInquiry && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-3xl p-6 max-w-lg w-full shadow-2xl space-y-4 text-xs animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="font-black text-slate-900 text-base flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-blue-600" />
                <span>Inquiry Details (#{selectedInquiry.id ? String(selectedInquiry.id).slice(0, 8) : 'Lead'})</span>
              </div>
              <button
                onClick={() => setSelectedInquiry(null)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2 bg-slate-50 p-3 rounded-2xl border border-slate-100">
                <div>
                  <div className="text-[10px] text-slate-400 font-bold uppercase">Customer Name</div>
                  <div className="font-bold text-slate-900">{selectedInquiry.name}</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400 font-bold uppercase">Status</div>
                  <div className="font-bold capitalize text-blue-600">{selectedInquiry.status}</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400 font-bold uppercase">Email</div>
                  <div className="font-mono text-slate-700">{selectedInquiry.email}</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400 font-bold uppercase">Phone / WhatsApp</div>
                  <div className="font-mono text-slate-700">{selectedInquiry.phone || 'N/A'}</div>
                </div>
              </div>

              <div>
                <div className="text-[10px] text-slate-400 font-bold uppercase mb-1">Subject / Product</div>
                <div className="font-bold text-slate-900 p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                  {selectedInquiry.subject}
                </div>
              </div>

              <div>
                <div className="text-[10px] text-slate-400 font-bold uppercase mb-1">Full Message Content</div>
                <div className="text-slate-700 p-3 bg-slate-50 rounded-xl border border-slate-100 whitespace-pre-wrap leading-relaxed">
                  {selectedInquiry.message}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  handleToggleInquiryStatus(selectedInquiry);
                  setSelectedInquiry(null);
                }}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs cursor-pointer"
              >
                Toggle Status to {selectedInquiry.status === 'resolved' ? 'Pending' : 'Resolved'}
              </button>
              <button
                type="button"
                onClick={() => setSelectedInquiry(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: RBAC & USER MANAGEMENT (MYSQL & ACTIVE STORE) */}
      {/* ========================================================================= */}
      {activeTab === 'RBAC_USERS' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-black text-slate-900 flex items-center gap-2 flex-wrap">
                  <UserCheck className="w-5 h-5 text-blue-600" />
                  <span>Registered Accounts (<code className="font-mono text-xs text-blue-600">users</code> table)</span>
                  <span className="px-2 py-0.5 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-[11px] font-bold">
                    {usersList.length} Total in Database
                  </span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Synchronized live with the backend database. Verify whether any email exists, remove stuck accounts for fresh registration, or update role &amp; tier privileges.
                </p>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <div className="relative w-48 sm:w-64">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Filter table by email, name, or role..."
                    value={userSearchQuery}
                    onChange={e => setUserSearchQuery(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-blue-500 focus:bg-white"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddUserModal(true)}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-xs shrink-0"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>Add User to Database</span>
                </button>
              </div>
            </div>

            {/* Live Database Email / Account Existence Checker */}
            <div className="rounded-2xl border border-indigo-200 bg-indigo-50/50 p-4 space-y-3">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
                <div>
                  <div className="text-xs font-black text-indigo-950 flex items-center gap-1.5">
                    <Database className="w-4 h-4 text-indigo-600" />
                    <span>Live Database User Check (Check if an email exists or blocks new sign-up)</span>
                  </div>
                  <p className="text-[11px] text-indigo-900/80 mt-0.5">
                    Query the live server database, local JSON user store, and deletion audit registry directly by email or User ID.
                  </p>
                </div>
                <form onSubmit={handleCheckUserInDatabase} className="flex items-center gap-2 w-full md:w-auto">
                  <input
                    type="text"
                    placeholder="Enter email (e.g. user@company.com)"
                    value={dbLookupQuery}
                    onChange={e => setDbLookupQuery(e.target.value)}
                    className="flex-1 md:w-72 bg-white border border-indigo-200 rounded-xl px-3 py-1.5 text-xs text-slate-900 font-semibold focus:outline-none focus:border-indigo-500"
                  />
                  <button
                    type="submit"
                    disabled={dbLookupLoading}
                    className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer shrink-0 shadow-xs"
                  >
                    {dbLookupLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                    <span>{dbLookupLoading ? 'Checking...' : 'Check in Database'}</span>
                  </button>
                </form>
              </div>

              {dbLookupResult && (
                <div
                  className={`rounded-xl border p-3.5 text-xs space-y-2 ${
                    dbLookupResult.exists
                      ? 'bg-amber-50 border-amber-300 text-amber-950'
                      : 'bg-emerald-50 border-emerald-300 text-emerald-950'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-black">
                      {dbLookupResult.exists ? (
                        <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      )}
                      <span>
                        {dbLookupResult.exists
                          ? `FOUND IN DATABASE: ${dbLookupResult.query}`
                          : `NOT IN DATABASE (Available to Register): ${dbLookupResult.query}`}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {dbLookupResult.sources?.mysql && (
                        <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-900 border border-blue-200 text-[10px] font-bold">
                          MySQL users table
                        </span>
                      )}
                      {dbLookupResult.sources?.usersStoreJson && (
                        <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-900 border border-indigo-200 text-[10px] font-bold">
                          users_store.json
                        </span>
                      )}
                      {dbLookupResult.sources?.serverStore && (
                        <span className="px-2 py-0.5 rounded bg-slate-200 text-slate-900 border border-slate-300 text-[10px] font-bold">
                          Server Store
                        </span>
                      )}
                      {dbLookupResult.sources?.seedRegistry && (
                        <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-bold">
                          Seed Registry
                        </span>
                      )}
                      {dbLookupResult.wasDeleted && (
                        <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-900 border border-rose-200 text-[10px] font-bold">
                          Previously Deleted
                        </span>
                      )}
                    </div>
                  </div>

                  <p className="text-[11px] opacity-90">{dbLookupResult.message}</p>

                  {dbLookupResult.exists && dbLookupResult.user && (
                    <div className="bg-white/90 border border-amber-200 rounded-xl p-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] flex-1">
                        <div>
                          <div className="text-[10px] text-slate-400 font-bold uppercase">Name &amp; Role</div>
                          <div className="font-bold text-slate-900">
                            {dbLookupResult.user.name} ({dbLookupResult.user.role})
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-400 font-bold uppercase">Company</div>
                          <div className="font-semibold text-slate-800">{dbLookupResult.user.companyName || '—'}</div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-400 font-bold uppercase">Status &amp; Tier</div>
                          <div className="font-semibold text-slate-800">
                            {dbLookupResult.user.status || 'ACTIVE'} • {dbLookupResult.user.tier || 'FREE'}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-400 font-bold uppercase">Database UID</div>
                          <div className="font-mono text-[10px] text-slate-700">{dbLookupResult.user.id}</div>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={dbLookupDeleting}
                        onClick={handleDeleteLookedUpUser}
                        className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer shrink-0 shadow-xs"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{dbLookupDeleting ? 'Deleting...' : 'Delete from Database (Allow New Sign-Up)'}</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Inline Quick-Add User Bar */}
            <form
              onSubmit={handleAddUser}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 bg-slate-50 border border-slate-200 rounded-2xl p-3.5 items-end"
            >
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. John Doe"
                  value={newUserName}
                  onChange={e => setNewUserName(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-900 font-semibold focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Work Email *</label>
                <input
                  type="email"
                  required
                  placeholder="john@company.com"
                  value={newUserEmail}
                  onChange={e => setNewUserEmail(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-900 font-semibold focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Company Name</label>
                <input
                  type="text"
                  placeholder="Apex Manufacturing Ltd"
                  value={newUserCompany}
                  onChange={e => setNewUserCompany(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Assigned Role</label>
                <select
                  value={newUserRole}
                  onChange={e => setNewUserRole(e.target.value as UserRole)}
                  className="w-full bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-900 font-bold focus:outline-none focus:border-blue-500 cursor-pointer"
                >
                  <option value="BUYER">BUYER</option>
                  <option value="SUPPLIER">SUPPLIER</option>
                  <option value="VERIFIER">VERIFIER</option>
                  <option value="ADMIN">ADMIN</option>
                </select>
              </div>
              <div>
                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer shadow-xs transition-colors h-[34px]"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>Register User Now</span>
                </button>
              </div>
            </form>

            {/* Users Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-slate-500 font-bold border-b border-slate-200 uppercase text-[10px]">
                    <th className="p-3">User &amp; Organization</th>
                    <th className="p-3">UID</th>
                    <th className="p-3">Assigned Role</th>
                    <th className="p-3">Account Status (Approval)</th>
                    <th className="p-3">Supplier &amp; Membership Status</th>
                    <th className="p-3 text-right">Admin Controls</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {usersList
                    .filter(u => {
                      if (!userSearchQuery.trim()) return true;
                      const q = userSearchQuery.toLowerCase().trim();
                      return (
                        (u.name || '').toLowerCase().includes(q) ||
                        (u.email || '').toLowerCase().includes(q) ||
                        (u.companyName || '').toLowerCase().includes(q) ||
                        (u.role || '').toLowerCase().includes(q)
                      );
                    })
                    .map((user) => {
                    const isHistoryExpanded = expandedEmailHistoryUid === user.id;
                    const isRecentlyAdded =
                      recentlyAddedEmail &&
                      (user.email || '').toLowerCase().trim() === recentlyAddedEmail;
                    return (
                      <React.Fragment key={user.id}>
                        <tr className={`transition-colors ${isHistoryExpanded ? 'bg-blue-50/40' : isRecentlyAdded ? 'bg-emerald-50/60 hover:bg-emerald-50' : 'hover:bg-slate-50/80'}`}>
                          <td className="p-3">
                            <div className="font-bold text-slate-900 flex items-center gap-1.5 flex-wrap">
                              <span>{user.name}</span>
                              {user.isPremium && (
                                <span title="Paid Premium Member">
                                  <Crown className="w-3 h-3 text-amber-500" />
                                </span>
                              )}
                              {isRecentlyAdded && (
                                <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[9px] font-black uppercase tracking-wider">
                                  Registered
                                </span>
                              )}

                              {/* Dedicated Membership Status Badge */}
                              <span
                                className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wide border ${
                                  getSelectMembershipValue(user) === 'paid'
                                    ? 'bg-amber-100 text-amber-900 border-amber-300'
                                    : getSelectMembershipValue(user) === 'verified'
                                    ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                                    : getSelectMembershipValue(user) === 'basic'
                                    ? 'bg-blue-100 text-blue-900 border-blue-300'
                                    : getSelectMembershipValue(user) === 'pending'
                                    ? 'bg-rose-100 text-rose-900 border-rose-300'
                                    : 'bg-slate-200 text-slate-800 border-slate-300'
                                }`}
                              >
                                Membership: {getSelectMembershipValue(user)}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-500 font-mono">{user.email}</div>
                            <div className="text-[10px] text-slate-400 mb-1.5">{user.companyName}</div>

                            {/* Secure Admin-Only Membership Management Dropdown */}
                            {effectiveAdminUser?.role === 'ADMIN' && (
                              <div className="inline-flex items-center gap-1.5 bg-slate-100/90 border border-slate-200 px-2.5 py-1 rounded-xl shadow-2xs">
                                <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider">Change Status:</span>
                                <select
                                  value={getSelectMembershipValue(user)}
                                  onChange={(e) => {
                                    handleAdminPrivilegeToggle(user.id, 'membershipStatus', e.target.value);
                                  }}
                                  className={`border rounded-lg px-2.5 py-1 font-bold text-[11px] cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all ${
                                    getSelectMembershipValue(user) === 'paid'
                                      ? 'bg-amber-50 border-amber-300 text-amber-900'
                                      : getSelectMembershipValue(user) === 'verified'
                                      ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                                      : getSelectMembershipValue(user) === 'basic'
                                      ? 'bg-blue-50 border-blue-300 text-blue-900'
                                      : getSelectMembershipValue(user) === 'pending'
                                      ? 'bg-rose-50 border-rose-300 text-rose-900'
                                      : 'bg-white border-slate-200 text-slate-900'
                                  }`}
                                  title="Dedicated Admin Membership Status Controller"
                                >
                                  <option value="paid">Paid (VIP / Gold)</option>
                                  <option value="verified">Verified (Silver)</option>
                                  <option value="basic">Basic Plan</option>
                                  <option value="pending">Pending Review</option>
                                  <option value="free">Free Tier</option>
                                </select>
                              </div>
                            )}
                          </td>

                          <td className="p-3 font-mono text-[11px] text-slate-600">
                            <span className="bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                              {user.id}
                            </span>
                          </td>

                          <td className="p-3 whitespace-nowrap">
                            <select
                              value={user.role}
                              onChange={(e) => handleAdminPrivilegeToggle(user.id, 'role', e.target.value as UserRole)}
                              className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-900 font-bold text-[11px] cursor-pointer focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all"
                            >
                              <option value="BUYER">BUYER</option>
                              <option value="SUPPLIER">SUPPLIER</option>
                              <option value="VERIFIER">VERIFIER</option>
                              <option value="ADMIN">ADMIN</option>
                            </select>
                          </td>

                          <td className="p-3 whitespace-nowrap">
                            <select
                              value={user.status || 'ACTIVE'}
                              onChange={(e) => handleAdminPrivilegeToggle(user.id, 'status', e.target.value)}
                              className={`border rounded-lg px-2.5 py-1.5 font-bold text-[11px] cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all ${
                                (user.status || 'ACTIVE') === 'ACTIVE'
                                  ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                                  : user.status === 'PENDING'
                                  ? 'bg-amber-50 border-amber-300 text-amber-900'
                                  : 'bg-rose-50 border-rose-300 text-rose-900'
                              }`}
                            >
                              <option value="PENDING">Pending Approval</option>
                              <option value="ACTIVE">Active</option>
                              <option value="SUSPENDED">Suspended</option>
                            </select>
                            <button
                              type="button"
                              onClick={() => {
                                const order: AccountStatus[] = ['ACTIVE', 'PENDING', 'SUSPENDED'];
                                const current = (user.status || 'ACTIVE') as AccountStatus;
                                const next = order[(order.indexOf(current) + 1) % order.length];
                                handleAdminPrivilegeToggle(user.id, 'status', next);
                              }}
                              className="ml-1.5 px-2 py-1 rounded-lg bg-slate-100 hover:bg-blue-50 text-slate-600 hover:text-blue-700 border border-slate-200 hover:border-blue-200 text-[10px] font-bold cursor-pointer transition-colors"
                              title="Single-Click Cycle Account Status"
                            >
                              ↻
                            </button>
                          </td>

                          <td className="p-3 whitespace-nowrap">
                            <select
                              value={getSelectMembershipValue(user)}
                              onChange={(e) => {
                                handleAdminPrivilegeToggle(user.id, 'membershipStatus', e.target.value);
                              }}
                              className={`border rounded-lg px-2.5 py-1.5 font-bold text-[11px] cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all ${
                                getSelectMembershipValue(user) === 'paid'
                                  ? 'bg-amber-50 border-amber-300 text-amber-900'
                                  : getSelectMembershipValue(user) === 'verified'
                                  ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                                  : getSelectMembershipValue(user) === 'basic'
                                  ? 'bg-blue-50 border-blue-300 text-blue-900'
                                  : getSelectMembershipValue(user) === 'pending'
                                  ? 'bg-rose-50 border-rose-300 text-rose-900'
                                  : 'bg-slate-50 border-slate-200 text-slate-900'
                              }`}
                            >
                              <option value="pending">Pending</option>
                              <option value="basic">Basic Plan</option>
                              <option value="verified">Verified Supplier</option>
                              <option value="paid">VIP Paid</option>
                              <option value="free">Free Tier</option>
                            </select>
                            <button
                              type="button"
                              onClick={() => {
                                const order: Array<'pending' | 'basic' | 'verified' | 'paid' | 'free'> = [
                                  'pending',
                                  'basic',
                                  'verified',
                                  'paid',
                                  'free'
                                ];
                                const current = getSelectMembershipValue(user);
                                const next = order[(order.indexOf(current) + 1) % order.length];
                                handleAdminPrivilegeToggle(user.id, 'membershipStatus', next);
                              }}
                              className="ml-1.5 px-2 py-1 rounded-lg bg-slate-100 hover:bg-blue-50 text-slate-600 hover:text-blue-700 border border-slate-200 hover:border-blue-200 text-[10px] font-bold cursor-pointer transition-colors"
                              title="Single-Click Cycle Supplier & Membership Status"
                            >
                              ↻
                            </button>
                          </td>

                          <td className="p-3 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setExpandedEmailHistoryUid(isHistoryExpanded ? null : user.id)}
                                className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border transition-colors cursor-pointer flex items-center gap-1 ${
                                  isHistoryExpanded
                                    ? 'bg-slate-900 border-slate-900 text-white'
                                    : 'bg-blue-50 border-blue-200 text-blue-700 hover:bg-blue-100'
                                }`}
                                title="View automated & manual emails sent to this company contact"
                              >
                                <Mail className="w-3 h-3" />
                                <span>Email History</span>
                                {isHistoryExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleAdminPrivilegeToggle(user.id, 'isVerified', !user.isVerified)}
                                className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border transition-colors cursor-pointer ${
                                  user.isVerified
                                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                                    : 'bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100'
                                }`}
                              >
                                {user.isVerified ? '✓ KYC Verified' : 'Unverified'}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  adminActivityBus.logActivity('IMPERSONATION', `Admin impersonated client ${user.name} (${user.email})`, 'SUCCESS', currentUser?.name || 'Admin');
                                  impersonateUser(user);
                                  if (typeof window !== 'undefined') {
                                    window.location.href = '/?view=HOMEPAGE';
                                  }
                                }}
                                className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-bold shadow-xs flex items-center gap-1 cursor-pointer transition-colors"
                                title="Login directly into this client account as an admin to make changes"
                              >
                                <ExternalLink className="w-3 h-3" />
                                <span>Login As</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setUserPendingPermanentDelete(user)}
                                className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200 hover:border-rose-600 text-[10px] font-bold shadow-2xs flex items-center gap-1 cursor-pointer transition-colors"
                                title="Permanently delete this user account from the database"
                              >
                                <Trash2 className="w-3 h-3" />
                                <span>Delete Permanently</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                        {isHistoryExpanded && (
                          <tr className="bg-slate-50/90 border-b-2 border-blue-200">
                            <td colSpan={6} className="p-4">
                              <CompanyEmailHistorySection
                                companyId={user.id}
                                companyName={user.companyName || user.name}
                                contactEmail={user.email}
                                contactName={user.name}
                              />
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Compliance User Deletion Log directly accessible under RBAC Users */}
          <UserDeletionLogModule compact currentUser={effectiveAdminUser} />
        </div>
      )}

      {/* Permanent User Deletion Confirmation Modal */}
      {userPendingPermanentDelete && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-rose-200 rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-4 text-xs animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="font-black text-rose-700 text-base flex items-center gap-2">
                <Trash2 className="w-5 h-5 text-rose-600" />
                <span>Delete User Permanently</span>
              </div>
              <button
                type="button"
                onClick={() => setUserPendingPermanentDelete(null)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="bg-rose-50 border border-rose-200 rounded-2xl p-3.5 space-y-1.5">
              <div className="font-black text-rose-900 text-xs flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>Warning: Permanent Database Removal &amp; Compliance Logging</span>
              </div>
              <p className="text-[11px] text-rose-800 leading-relaxed">
                You are about to permanently delete this user from both the local store and backend MySQL database. For compliance and data traceability, this deletion will be logged in the <strong>User Deletion Log</strong> with your administrator identity and timestamp.
              </p>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-slate-500 font-semibold">Full Name:</span>
                <span className="font-black text-slate-900">{userPendingPermanentDelete.name}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 font-semibold">Email:</span>
                <span className="font-mono font-bold text-blue-700">{userPendingPermanentDelete.email}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 font-semibold">Company:</span>
                <span className="font-bold text-slate-800">{userPendingPermanentDelete.companyName || '—'}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 font-semibold">Role / Tier:</span>
                <span className="font-bold text-slate-700">
                  {userPendingPermanentDelete.role} • {userPendingPermanentDelete.tier || userPendingPermanentDelete.membershipStatus || 'Standard'}
                </span>
              </div>
              <div className="flex items-center justify-between pt-1 mt-1 border-t border-slate-200">
                <span className="text-slate-500 font-semibold">Deleted By Admin:</span>
                <span className="font-mono font-bold text-slate-900">
                  {effectiveAdminUser.name} ({effectiveAdminUser.email})
                </span>
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Compliance / Deletion Reason
              </label>
              <input
                type="text"
                value={deletionReason}
                onChange={(e) => setDeletionReason(e.target.value)}
                placeholder="e.g., GDPR erasure request, duplicate account, policy violation..."
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 font-medium focus:outline-none focus:border-rose-500"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                disabled={isDeletingUserPermanently}
                onClick={() => setUserPendingPermanentDelete(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeletingUserPermanently}
                onClick={() => handlePermanentlyDeleteUser(userPendingPermanentDelete)}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-xs cursor-pointer shadow-sm flex items-center gap-1.5 transition-colors disabled:opacity-50"
              >
                {isDeletingUserPermanently ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Yes, Delete Permanently</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add User Modal */}
      {showAddUserModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={handleAddUser} className="bg-white border border-slate-200 rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-4 text-xs animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="font-black text-slate-900 text-base flex items-center gap-2">
                <Users className="w-5 h-5 text-blue-600" />
                <span>Register User to Database</span>
              </div>
              <button
                type="button"
                onClick={() => setShowAddUserModal(false)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Full Name *</label>
              <input
                type="text"
                required
                placeholder="e.g. John Doe"
                value={newUserName}
                onChange={e => setNewUserName(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 font-semibold focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Work Email *</label>
              <input
                type="email"
                required
                placeholder="john@company.com"
                value={newUserEmail}
                onChange={e => setNewUserEmail(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 font-semibold focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Company Name</label>
              <input
                type="text"
                placeholder="Apex Manufacturing Ltd"
                value={newUserCompany}
                onChange={e => setNewUserCompany(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Assigned Role</label>
              <select
                value={newUserRole}
                onChange={e => setNewUserRole(e.target.value as UserRole)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 font-bold focus:outline-none focus:border-blue-500"
              >
                <option value="BUYER">BUYER</option>
                <option value="SUPPLIER">SUPPLIER</option>
                <option value="VERIFIER">VERIFIER</option>
                <option value="ADMIN">ADMIN</option>
              </select>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowAddUserModal(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs cursor-pointer shadow-sm"
              >
                Save to Database
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: LISTINGS & PRODUCT CATALOG (MYSQL) */}
      {/* ========================================================================= */}
      {activeTab === 'LISTINGS' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                  <Package className="w-5 h-5 text-blue-600" />
                  Product &amp; Service Listings (<code className="font-mono text-xs text-blue-600">listings</code> table)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Live products hosted on Secure Database database and indexed in the global B2B catalog.
                </p>
              </div>

              <button
                onClick={() => setShowAddListingModal(true)}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-xs shrink-0"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>Add Product Listing</span>
              </button>
            </div>

            {/* Category & Tag/Keyword Filter Bar for Database Listings */}
            {listings.length > 0 && (() => {
              const listingCategories = Array.from(
                new Set(listings.map(item => String(item.category || '').trim()).filter(Boolean))
              ).sort((a, b) => a.localeCompare(b));
              return (
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 bg-slate-50 border border-slate-200 rounded-2xl p-3">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={listingSearchQuery}
                      onChange={e => setListingSearchQuery(e.target.value)}
                      placeholder="Filter listings by product title, supplier, tag, or description..."
                      className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-900"
                    />
                  </div>
                  <select
                    value={listingCategoryFilter}
                    onChange={e => setListingCategoryFilter(e.target.value)}
                    aria-label="Filter listings by category"
                    className="px-3 py-2 text-xs font-bold bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-900 cursor-pointer"
                  >
                    <option value="ALL">All Categories ({listings.length})</option>
                    {listingCategories.map(cat => (
                      <option key={cat} value={cat}>
                        {cat} ({listings.filter(item => String(item.category || '').trim() === cat).length})
                      </option>
                    ))}
                  </select>
                  {(listingCategoryFilter !== 'ALL' || listingSearchQuery.trim() !== '') && (
                    <button
                      type="button"
                      onClick={() => {
                        setListingCategoryFilter('ALL');
                        setListingSearchQuery('');
                      }}
                      className="px-3 py-2 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 border border-rose-200 cursor-pointer whitespace-nowrap"
                    >
                      Clear
                    </button>
                  )}
                </div>
              );
            })()}

            {listings.length === 0 ? (
              <div className="p-12 text-center bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
                <Package className="w-8 h-8 text-slate-400 mx-auto" />
                <div className="font-bold text-sm text-slate-700">No database listings currently in database</div>
                <button
                  onClick={() => setShowAddListingModal(true)}
                  className="text-xs text-blue-600 font-bold hover:underline"
                >
                  Create your first product listing
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {listings
                  .filter(l => {
                    const matchCat =
                      listingCategoryFilter === 'ALL' ||
                      String(l.category || '').trim().toLowerCase() === listingCategoryFilter.toLowerCase();
                    const q = listingSearchQuery.trim().toLowerCase();
                    const matchQ =
                      !q ||
                      [l.title, l.category, l.description, l.supplier_name, l.supplierName, l.owner_email, l.ownerEmail]
                        .join(' ')
                        .toLowerCase()
                        .includes(q);
                    return matchCat && matchQ;
                  })
                  .map((l) => (
                  <div key={l.id} className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex flex-col justify-between gap-3 relative group">
                    <div className="space-y-2">
                      <div className="w-full h-36 rounded-xl overflow-hidden bg-white border border-slate-200 relative">
                        <SafeImage
                          src={l.image_url && l.image_url.trim() ? l.image_url.trim() : ''}
                          alt={l.title}
                          productTitle={l.title}
                          category={l.category}
                          className="w-full h-full"
                          imgClassName="w-full h-full object-cover"
                          disableLiveUpload
                        />
                        <span className="absolute top-2 right-2 px-2 py-0.5 rounded bg-black/70 text-white text-[10px] font-bold uppercase font-mono backdrop-blur-xs">
                          {l.category}
                        </span>
                      </div>

                      <h4 className="font-bold text-slate-900 text-sm line-clamp-1">{l.title}</h4>
                      <p className="text-slate-500 text-xs line-clamp-2">{l.description}</p>
                      
                      <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-200">
                        <span className="font-bold text-emerald-700 font-mono">
                          ${Number(l.price || 0).toLocaleString()} USD
                        </span>
                        <span className="text-slate-500 text-[11px]">
                          MOQ: {l.moq || 1} {l.moq_unit || 'Units'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-200">
                      <span className="text-[10px] text-slate-400 font-mono">
                        {l.supplier_name || 'Verified Exporter'}
                      </span>
                      <button
                        onClick={() => handleDeleteListing(l.id)}
                        className="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-[11px] flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Add Listing Modal */}
      {showAddListingModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={handleCreateListing} className="bg-white border border-slate-200 rounded-3xl p-6 max-w-lg w-full shadow-2xl space-y-4 text-xs animate-in zoom-in-95 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="font-black text-slate-900 text-base flex items-center gap-2">
                <Package className="w-5 h-5 text-blue-600" />
                <span>Create New Product Listing</span>
              </div>
              <button
                type="button"
                onClick={() => setShowAddListingModal(false)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Product Title *</label>
              <input
                type="text"
                required
                placeholder="e.g. Industrial Hydraulic Press 500-Ton"
                value={newListingTitle}
                onChange={e => setNewListingTitle(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 font-bold focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Category</label>
                <select
                  value={newListingCategory}
                  onChange={e => setNewListingCategory(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 font-semibold focus:outline-none focus:border-blue-500"
                >
                  <option value="Industrial Machinery">Industrial Machinery</option>
                  <option value="Chemicals & Raw Materials">Chemicals & Raw Materials</option>
                  <option value="Electronics & Components">Electronics & Components</option>
                  <option value="Apparel & Textiles">Apparel & Textiles</option>
                  <option value="Agriculture & Food">Agriculture & Food</option>
                  <option value="Metals & Metallurgy">Metals & Metallurgy</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Price ($ USD)</label>
                <input
                  type="number"
                  required
                  value={newListingPrice}
                  onChange={e => setNewListingPrice(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 font-mono font-bold focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            {/* Image Upload / Storage */}
            <div className="space-y-2">
              <label className="block font-bold text-slate-700">
                Product Image Upload / Custom URL (Leave empty to auto-fetch via Visual Product Search)
              </label>
              <div className="flex items-center gap-2">
                <label className="px-3 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold border border-blue-200 flex items-center gap-1.5 cursor-pointer shrink-0">
                  {isUploadingListingImage ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                  <span>{isUploadingListingImage ? 'Uploading...' : 'Upload Image File'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    disabled={isUploadingListingImage}
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      setIsUploadingListingImage(true);
                      try {
                        // 1. Instant local FileReader preview
                        const preview = await ImageUploadService.readAsPreview(f, {
                          maxSizeBytes: 8 * 1024 * 1024
                        });
                        setNewListingImageUrl(preview.previewUrl);
                        setNewListingHasManualImage(true);
                        setNewListingAutoMatched(false);
                        showToast('success', `Preview generated (${preview.formattedSize}). Syncing storage...`);

                        // 2. Storage upload
                        const res = await bigrockApi.uploadFile(f, 'listings');
                        if (res.success && res.publicUrl) {
                          setNewListingImageUrl(res.publicUrl);
                          showToast('success', 'Image uploaded to storage successfully!');
                        }
                      } catch (err: any) {
                        showToast('error', err?.message || 'Failed to read image preview.');
                      } finally {
                        setIsUploadingListingImage(false);
                        e.target.value = '';
                      }
                    }}
                  />
                </label>
                <input
                  type="url"
                  value={newListingImageUrl}
                  onChange={e => {
                    const val = e.target.value;
                    setNewListingImageUrl(val);
                    setNewListingHasManualImage(isManuallyUploadedImageUrl(val));
                    if (val.trim()) setNewListingAutoMatched(false);
                  }}
                  placeholder="https://... (leave empty for Visual Product Search)"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-700 font-mono text-[11px] focus:outline-none focus:border-blue-500"
                />
              </div>

              <VisualProductImagePicker
                productName={newListingTitle}
                category={newListingCategory}
                specifications={newListingDesc}
                hasManualImage={newListingHasManualImage}
                selectedImages={
                  newListingHasManualImage && newListingImageUrl.trim()
                    ? [newListingImageUrl.trim()]
                    : newListingImages
                }
                isAutoMatched={!newListingHasManualImage && newListingAutoMatched}
                maxSelect={4}
                compact
                onSelectImages={(urls, isAuto) => {
                  setNewListingImages(urls);
                  setNewListingAutoMatched(isAuto);
                  if (urls.length > 0 && newListingHasManualImage) {
                    setNewListingImageUrl('');
                    setNewListingHasManualImage(false);
                  }
                }}
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Description</label>
              <textarea
                rows={3}
                placeholder="Technical specifications, materials, warranty, port of dispatch..."
                value={newListingDesc}
                onChange={e => setNewListingDesc(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-900 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowAddListingModal(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isLoading}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs cursor-pointer shadow-sm disabled:opacity-50"
              >
                Publish Listing
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 4: DYNAMIC FAQS (MYSQL) */}
      {/* ========================================================================= */}
      {activeTab === 'FAQS' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                  <HelpCircle className="w-5 h-5 text-blue-600" />
                  Dynamic FAQs (<code className="font-mono text-xs text-blue-600">faqs</code> table)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Manage questions and answers displayed in the live dynamic FAQ accordion across Trade Heaven.
                </p>
              </div>

              <button
                onClick={() => setShowAddFaqModal(true)}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-xs shrink-0"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>Add FAQ Item</span>
              </button>
            </div>

            <div className="space-y-3">
              {faqs.map((f, idx) => (
                <div key={f.id || idx} className="p-4 bg-slate-50 border border-slate-200 rounded-2xl flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-blue-100 text-blue-800 font-mono">
                        {f.category || 'General'}
                      </span>
                      <h4 className="font-bold text-slate-900 text-sm">{f.question}</h4>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed pl-1">{f.answer}</p>
                  </div>

                  <button
                    onClick={() => handleDeleteFaq(f.id)}
                    className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 cursor-pointer shrink-0 transition-colors"
                    title="Delete FAQ"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Add FAQ Modal */}
      {showAddFaqModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={handleCreateFaq} className="bg-white border border-slate-200 rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-4 text-xs animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="font-black text-slate-900 text-base flex items-center gap-2">
                <HelpCircle className="w-5 h-5 text-blue-600" />
                <span>Create New FAQ</span>
              </div>
              <button
                type="button"
                onClick={() => setShowAddFaqModal(false)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Question *</label>
              <input
                type="text"
                required
                placeholder="e.g. How does trade protection inspection work?"
                value={newFaqQuestion}
                onChange={e => setNewFaqQuestion(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 font-bold focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Category</label>
              <select
                value={newFaqCategory}
                onChange={e => setNewFaqCategory(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 font-bold focus:outline-none focus:border-blue-500"
              >
                <option value="Trade Protection & Payments">Trade Protection & Payments</option>
                <option value="Factory Verification">Factory Verification</option>
                <option value="Buying & RFQs">Buying & RFQs</option>
                <option value="Shipping & Logistics">Shipping & Logistics</option>
                <option value="Account & Membership">Account & Membership</option>
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Answer *</label>
              <textarea
                required
                rows={4}
                placeholder="Comprehensive answer..."
                value={newFaqAnswer}
                onChange={e => setNewFaqAnswer(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-900 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowAddFaqModal(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs cursor-pointer shadow-sm"
              >
                Save FAQ
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 5: SITE SETTINGS (MYSQL) */}
      {/* ========================================================================= */}
      {activeTab === 'SETTINGS' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm space-y-6">
            <div className="pb-3 border-b border-slate-100">
              <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                <Settings className="w-5 h-5 text-blue-600" />
                Dynamic Site Settings (<code className="font-mono text-xs text-blue-600">site_settings</code> table)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Manage global banner announcements, contact details, and platform configuration persisted in Secure Database database.
              </p>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Top Announcement Banner Text</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={siteSettings.announcement_banner || ''}
                    onChange={e => setSiteSettings({ ...siteSettings, announcement_banner: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 font-medium focus:outline-none focus:border-blue-500"
                  />
                  <button
                    onClick={() => handleSaveSetting('announcement_banner', siteSettings.announcement_banner)}
                    disabled={isSavingSettings}
                    className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs cursor-pointer shrink-0"
                  >
                    Save
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Official Support Phone / WhatsApp</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={siteSettings.support_phone || '+91 8532934479'}
                      onChange={e => setSiteSettings({ ...siteSettings, support_phone: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 font-mono focus:outline-none focus:border-blue-500"
                    />
                    <button
                      onClick={() => handleSaveSetting('support_phone', siteSettings.support_phone)}
                      className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs cursor-pointer shrink-0"
                    >
                      Save
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Official Support Email</label>
                  <div className="flex gap-2">
                    <input
                      type="email"
                      value={siteSettings.support_email || 'help@tradeheaven.net'}
                      onChange={e => setSiteSettings({ ...siteSettings, support_email: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 font-mono focus:outline-none focus:border-blue-500"
                    />
                    <button
                      onClick={() => handleSaveSetting('support_email', siteSettings.support_email)}
                      className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs cursor-pointer shrink-0"
                    >
                      Save
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Headquarters Address</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={siteSettings.headquarters_address || 'Trade Heaven Global Operations & Treasury, Zurich, Switzerland & London, UK'}
                    onChange={e => setSiteSettings({ ...siteSettings, headquarters_address: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 focus:outline-none focus:border-blue-500"
                  />
                  <button
                    onClick={() => handleSaveSetting('headquarters_address', siteSettings.headquarters_address)}
                    className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs cursor-pointer shrink-0"
                  >
                    Save
                  </button>
                </div>
              </div>
            </div>
          </div>

        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 6: TREASURY WIRE SETTLEMENT */}
      {/* ========================================================================= */}
      {activeTab === 'TREASURY' && (
        <div className="space-y-5">
          <div className="space-y-6">
            <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
              <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 text-indigo-600 flex items-center justify-center font-bold">
                <Landmark className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-black text-slate-900">Direct Custodial trade protection Vault Settlement</h3>
                <p className="text-xs text-slate-500">Record international SWIFT/SEPA transfers directly to Trade Heaven neutral Swiss vaults.</p>
              </div>
            </div>

            {submissionSuccess ? (
              <div className="p-8 text-center bg-emerald-50 border border-emerald-200 rounded-2xl space-y-3">
                <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
                <h4 className="text-base font-black text-emerald-950">Wire Transfer Settlement Confirmed</h4>
                <p className="text-xs text-emerald-800 max-w-md mx-auto">
                  Transfer reference registered. trade protection vault custody funds allocated to verified transaction.
                </p>
                <button
                  onClick={() => setSubmissionSuccess(false)}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs cursor-pointer"
                >
                  Submit Another Wire Notice
                </button>
              </div>
            ) : (
              <form onSubmit={handleWireSubmit} className="space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Sender Bank &amp; Branch</label>
                    <input
                      type="text"
                      required
                      value={senderBank}
                      onChange={e => setSenderBank(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-slate-900 font-semibold focus:outline-none focus:border-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Transfer Amount ($ USD)</label>
                    <input
                      type="number"
                      required
                      min="1000"
                      value={transferAmount}
                      onChange={e => setTransferAmount(Number(e.target.value))}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-slate-900 font-mono font-bold text-emerald-700 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">SWIFT / UTR Wire Reference</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. SWIFT-REF-2025-CH-99201"
                    value={wireReference}
                    onChange={e => setWireReference(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-slate-900 font-mono focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Contract / Order Purpose</label>
                  <input
                    type="text"
                    value={purpose}
                    onChange={e => setPurpose(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-slate-900 focus:outline-none focus:border-blue-500"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmittingWire}
                  className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-md transition-colors disabled:opacity-50"
                >
                  <Send className="w-4 h-4" />
                  <span>{isSubmittingWire ? 'Recording SWIFT Settlement...' : 'Register Wire Notice with Treasury'}</span>
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 7: AUDIT LOGS */}
      {/* ========================================================================= */}
      {activeTab === 'AUDIT_LOGS' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                  <Activity className="w-5 h-5 text-amber-500" />
                  Tamper-Resistant Security Audit Trail
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Immutable event log recording authorization checks, contact gating, and membership tier changes.
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse font-mono">
                <thead>
                  <tr className="bg-slate-50 text-slate-500 font-bold border-b border-slate-200 uppercase text-[10px]">
                    <th className="p-3">Timestamp</th>
                    <th className="p-3">Actor &amp; Role</th>
                    <th className="p-3">Security Action</th>
                    <th className="p-3">Resource Target</th>
                    <th className="p-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-[11px]">
                  {auditLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/80">
                      <td className="p-3 text-slate-400">{new Date(log.timestamp).toLocaleTimeString()}</td>
                      <td className="p-3 text-slate-700">
                        <span className="font-bold">{log.actorEmail}</span> ({log.actorRole})
                      </td>
                      <td className="p-3 font-bold text-slate-900">{log.action}</td>
                      <td className="p-3 text-slate-500">{log.targetResource}</td>
                      <td className="p-3">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          log.status === 'SUCCESS'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}>
                          {log.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <UserDeletionLogModule compact currentUser={effectiveAdminUser} />
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 8: ACTION LOGGER */}
      {/* ========================================================================= */}
      {activeTab === 'ACTION_LOGGER' && (
        <AdminActivityLogger currentUser={currentUser} />
      )}

      {/* ========================================================================= */}
      {/* TAB 9: USER DELETION LOG (COMPLIANCE & DATA TRACEABILITY) */}
      {/* ========================================================================= */}
      {activeTab === 'USER_DELETION_LOG' && (
        <UserDeletionLogModule currentUser={effectiveAdminUser} />
      )}

      {/* IN-APP DELETE LISTING CONFIRMATION MODAL */}
      {listingPendingDelete && (
        <div
          className="fixed inset-0 z-[120] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={e => {
            if (e.target === e.currentTarget && !isDeletingListing) setListingPendingDelete(null);
          }}
        >
          <div className="bg-white border border-slate-200 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-rose-100 border border-rose-200 text-rose-600 flex items-center justify-center shrink-0">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-rose-600 block">
                    Permanent Listing Removal
                  </span>
                  <h3 className="text-base font-black text-slate-900">
                    Delete Product Listing?
                  </h3>
                </div>
              </div>
              <button
                type="button"
                disabled={isDeletingListing}
                onClick={() => setListingPendingDelete(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                ✕
              </button>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed font-medium">
              Are you sure you want to delete <strong className="text-slate-900">"{listingPendingDelete.title}"</strong> (ID: {listingPendingDelete.id})? It will be permanently removed from the database, catalog, and marketplace search.
            </p>
            <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={isDeletingListing}
                onClick={() => setListingPendingDelete(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeletingListing}
                onClick={() => void handleConfirmDeleteListing()}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isDeletingListing ? 'Deleting...' : 'Confirm & Delete Listing'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* IN-APP DELETE FAQ CONFIRMATION MODAL */}
      {faqPendingDelete && (
        <div
          className="fixed inset-0 z-[120] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={e => {
            if (e.target === e.currentTarget) setFaqPendingDelete(null);
          }}
        >
          <div className="bg-white border border-slate-200 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <h3 className="text-base font-black text-slate-900">Delete FAQ Item?</h3>
            <p className="text-xs text-slate-600 leading-relaxed font-medium">
              Are you sure you want to delete <strong className="text-slate-900">"{faqPendingDelete.question}"</strong>?
            </p>
            <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setFaqPendingDelete(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDeleteFaq()}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete FAQ</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
