import React, { useState, useEffect } from 'react';
import {
  Building2,
  Search,
  RefreshCw,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Mail,
  Phone,
  Globe,
  Calendar,
  ArrowUpDown,
  Filter,
  CheckSquare,
  Square,
  ChevronDown,
  ChevronUp,
  Trash2,
  AlertCircle,
  LogIn,
  UserCheck,
  Send,
  Award
} from 'lucide-react';
import { CompanyEmailHistorySection } from './CompanyEmailHistorySection';
import { UserDeletionLogModule } from './UserDeletionLogModule';
import { TradeHeavenDataLoader } from '../common/TradeHeavenDataLoader';
import { api, getPermanentlyDeletedUsers } from '../../services/apiService';
import { useAuth } from '../../context/AuthContext';
import type { AuthUser } from '../../types';
import { GoogleVerifyButtonsBar } from '../../utils/googleVerify';
import { SupplierBadgeShareKit } from '../vendor/SupplierBadgeShareKit';
import { generateCompanySlug } from '../../utils/companySeo';

export interface RegisteredSupplier {
  id: string | number;
  name: string;
  email: string;
  company_name?: string;
  companyName?: string;
  phone?: string;
  country?: string;
  role?: string;
  status?: string;
  is_verified?: number | boolean;
  isVerified?: boolean;
  tier?: string;
  created_at?: string;
}

const SUPPLIER_OVERRIDES_KEY = 'th_supplier_tier_overrides_v2';

function getStoredSupplierOverrides(): Record<string, { tier: string; membershipStatus: string; isVerified: boolean }> {
  try {
    const raw = localStorage.getItem(SUPPLIER_OVERRIDES_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveSupplierOverride(idOrEmail: string, override: { tier: string; membershipStatus: string; isVerified: boolean }) {
  try {
    const current = getStoredSupplierOverrides();
    current[String(idOrEmail).toLowerCase().trim()] = override;
    localStorage.setItem(SUPPLIER_OVERRIDES_KEY, JSON.stringify(current));
  } catch {}
}

export const getSupplierTierValue = (tier?: string, status?: string, membershipStatus?: string): 'paid' | 'verified' | 'basic' | 'free' => {
  const t = String(tier || '').toLowerCase();
  const s = String(status || '').toLowerCase();
  const m = String(membershipStatus || '').toLowerCase();
  if (m === 'free' || s === 'free' || t.includes('free')) return 'free';
  if (m === 'basic' || s === 'basic' || t.includes('basic')) return 'basic';
  if (m === 'paid' || s === 'paid' || t.includes('vip') || t.includes('gold') || t.includes('platinum')) return 'paid';
  return 'verified';
};

export const RegisteredSuppliersAdmin: React.FC = () => {
  const { user: currentUser, impersonateUser } = useAuth();
  const [suppliers, setSuppliers] = useState<RegisteredSupplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');
  const [verificationFilter, setVerificationFilter] = useState<'ALL' | 'VERIFIED' | 'UNVERIFIED'>('ALL');
  const [error, setError] = useState<string | null>(null);
  const [actionLoadingId, setActionLoadingId] = useState<string | number | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string | number>>(new Set());
  const [isBulkProcessing, setIsBulkProcessing] = useState(false);
  const [expandedEmailHistoryId, setExpandedEmailHistoryId] = useState<string | number | null>('user-supplier-mark-johnson');
  const [expandedVerifyId, setExpandedVerifyId] = useState<string | number | null>(null);
  const [expandedBadgeId, setExpandedBadgeId] = useState<string | number | null>(null);
  const [supplierToDeletePermanently, setSupplierToDeletePermanently] = useState<RegisteredSupplier | null>(null);
  const [deletionReason, setDeletionReason] = useState('Administrative supplier compliance & directory cleanup');
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [isEmailingCounterOffer, setIsEmailingCounterOffer] = useState(false);

  const adminToken =
    currentUser?.token ||
    (typeof window !== 'undefined'
      ? localStorage.getItem('th_auth_token') || localStorage.getItem('authToken') || ''
      : '');

  const handleEmailListedClientsCounterOffer = async (targetOnlySelected: boolean) => {
    setIsEmailingCounterOffer(true);
    try {
      const selectedEmails = targetOnlySelected
        ? suppliers
            .filter((s) => selectedIds.has(s.id) && s.email)
            .map((s) => String(s.email).trim())
        : suppliers.filter((s) => s.email).map((s) => String(s.email).trim());

      const res = await fetch('/api/v1/admin/email-listed-clients-counter-offer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          scope: 'REGISTERED_CLIENTS',
          ...(targetOnlySelected && selectedEmails.length > 0 ? { recipientEmails: selectedEmails } : {})
        })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.success) {
        let finalPayload = data;
        if (data.inProgress) {
          setStatusBanner(
            `⏳ Sending Buyer Request & Counter-Offer alerts to ${data.totalTargeted} listed client(s) (${data.processedCount || 0}/${data.totalTargeted} processed)...`
          );
          for (let attempt = 0; attempt < 90; attempt++) {
            await new Promise((r) => setTimeout(r, 2000));
            const pollRes = await fetch('/api/v1/admin/counter-offer-broadcast-status', {
              headers: { Accept: 'application/json' }
            });
            if (!pollRes.ok) break;
            const pollData = await pollRes.json().catch(() => null);
            if (!pollData) break;
            finalPayload = pollData;
            if (pollData.inProgress) {
              setStatusBanner(
                `⏳ Sending Buyer Request & Counter-Offer alerts (${pollData.processedCount || 0}/${pollData.totalTargeted} processed, ${pollData.deliveredCount || 0} delivered)...`
              );
            } else {
              break;
            }
          }
        }
        setStatusBanner(
          finalPayload.smtpConfigured
            ? `✓ Sent Buyer Request & Counter-Offer alert via SMTP to ${finalPayload.deliveredCount}/${finalPayload.totalTargeted} listed client(s).`
            : `ℹ️ Queued Buyer Request & Counter-Offer alert in MailSuite for ${finalPayload.totalTargeted} listed client(s) (SMTP credentials unset for external delivery).`
        );
      } else {
        setStatusBanner(data?.message || 'Failed to trigger listed-clients counter-offer broadcast.');
      }
    } catch (err: any) {
      setStatusBanner(err?.message || 'Network error triggering listed-clients counter-offer broadcast.');
    } finally {
      setIsEmailingCounterOffer(false);
    }
  };

  const handleSendCatherineAlertDirect = async () => {
    setActionLoadingId('catherine-alert');
    try {
      const res = await fetch('/api/v1/admin/send-catherine-82-en590-buyers-alert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ adminEmail: 'sankalprajput15@gmail.com' })
      });
      const data = await res.json();
      if (res.ok && data?.success) {
        setStatusBanner(
          data.message ||
          '⚡⛽ Dispatched official inquiry alert to Catherine Woodbridge (catherine.w@ethicaloils.com • Ethical Oils): 82 verified EN 590 buyers contacted Ethical Oils! Copies sent to sankalprajput15@gmail.com & yr943334@gmail.com.'
        );
      } else {
        setStatusBanner(data?.message || 'Failed to dispatch alert to Catherine Woodbridge.');
      }
    } catch (err: any) {
      setStatusBanner(err?.message || 'Network error dispatching alert.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleLoginAsSupplier = (sup: RegisteredSupplier) => {
    const authUser: AuthUser = {
      id: String(sup.id || `sup-${Date.now()}`),
      name: sup.name || 'Verified Supplier',
      email: sup.email,
      companyName: sup.companyName || sup.company_name || sup.name,
      country: sup.country || 'United States',
      role: 'SUPPLIER',
      isVerified: true,
      isPremium: true,
      membershipStatus: 'paid',
      tier: (sup.tier as any) || 'Verified Supplier',
      avatarUrl: (sup as any).avatarUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&auto=format&fit=crop&q=80',
      phone: sup.phone
    };
    if (impersonateUser) {
      impersonateUser(authUser);
    }
    setStatusBanner(`Logged in as ${authUser.name} (${authUser.companyName}). Switched to Supplier session.`);
    window.dispatchEvent(new CustomEvent('tradeheaven_navigate', { detail: 'DASHBOARD' }));
  };

  const fetchSuppliers = async () => {
    setLoading(true);
    setError(null);
    const markJohnsonSupplier: RegisteredSupplier = {
      id: 'user-supplier-mark-johnson',
      name: 'Mark Johnson (President)',
      email: 'mjohnson@atlanticpowerequip.com',
      company_name: 'Shore Technical Equipment Inc. (DBA: Atlantic Power & Equipment Co.)',
      companyName: 'Shore Technical Equipment Inc. (DBA: Atlantic Power & Equipment Co.)',
      phone: 'C: +1-609-374-5131 | O: +1-609-965-8200 | WhatsApp: +16093745131 | P.O. Box 1176, Marmora, NJ 08223 USA',
      country: 'United States (Marmora, New Jersey 08223)',
      role: 'SUPPLIER',
      status: 'ACTIVE',
      is_verified: 1,
      isVerified: true,
      tier: 'Paid Basic Plan (CAT Earth Moving Machines & Generators • Golden Lead 10 Generators to Canada)',
      created_at: '2026-10-25 18:10:00 UTC'
    };
    const randySupplier: RegisteredSupplier = {
      id: 'comp-middle-fox-llc',
      name: 'Mr. Randy',
      email: 'randy@midforkcap.com',
      company_name: 'Middle Fox LLC',
      companyName: 'Middle Fox LLC',
      phone: '+1 (406) 309 5590',
      country: 'United States (Kalispell, MT / Houston, TX)',
      role: 'SUPPLIER',
      status: 'ACTIVE',
      is_verified: 1,
      isVerified: true,
      tier: 'VIP Petroleum Exporter (EN 590 & Jet Fuel A-1)',
      created_at: '2026-10-25 06:30:00 UTC'
    };
    const donaldSupplier: RegisteredSupplier = {
      id: 'comp-girlsenberries',
      name: 'Donald Sorkin',
      email: 'sorkindon@gmail.com',
      company_name: 'Girlsenberries',
      companyName: 'Girlsenberries',
      phone: '+1 (555) 234-5678',
      country: 'United States',
      role: 'SUPPLIER',
      status: 'ACTIVE',
      is_verified: 1,
      isVerified: true,
      tier: 'VIP Commercial Food & Berries Exporter',
      created_at: '2026-10-22 14:20:00 UTC'
    };
    const melissaSupplier: RegisteredSupplier = {
      id: 'user-supplier-melissa',
      name: 'Melissa Prezios',
      email: 'melissa@mpcommoditybrokers.com',
      company_name: 'MP Commodity Brokers Australia Pty Ltd',
      companyName: 'MP Commodity Brokers Australia Pty Ltd',
      phone: '+61411510887',
      country: 'Sydney, Australia',
      role: 'SUPPLIER',
      status: 'ACTIVE',
      is_verified: 1,
      isVerified: true,
      tier: 'Paid Basic Plan (Fuel • Pricing as per Platts • SBLC Only)',
      created_at: '2026-10-19 21:34:46 UTC'
    };
    const svetlanaSupplier: RegisteredSupplier = {
      id: 'user-supplier-svetlana',
      name: 'Svetlana Brodskaya (Manager)',
      email: 'info@joybambooforestfarm.com',
      company_name: 'Joy Bamboo Forest Farm LLC',
      companyName: 'Joy Bamboo Forest Farm LLC',
      phone: 'Mailing: 7901 4th Stan Ste 300, Saint Petersburg, FL 33702 | Farm Pickup: Sebring, FL',
      country: 'United States (Saint Petersburg, FL 33702 / Farm Pickup: Sebring, FL)',
      role: 'SUPPLIER',
      status: 'ACTIVE',
      is_verified: 1,
      isVerified: true,
      tier: 'Paid Basic Plan (Bamboo Forest Farm • Sebring, FL Pickup)',
      created_at: '2026-10-23 12:00:00 UTC'
    };
    const aceIntermediarySupplier: RegisteredSupplier = {
      id: 'fad-ali-ace-002',
      name: 'Ali Charley Ezekiah',
      email: 'ezekiahali355@gmail.com',
      company_name: 'ACE Intermediary',
      companyName: 'ACE Intermediary',
      phone: '+1 (903) 872-1241',
      country: 'United States (1241 Hackberry Avenue Corsicana Texas 75110)',
      role: 'SUPPLIER',
      status: 'ACTIVE',
      is_verified: 1,
      isVerified: true,
      tier: 'Basic Business Plan (North American Commodity Spotlight RFQ Broadcast)',
      created_at: '2026-10-24 10:00:00 UTC'
    };
    const emmanuelSupplier: RegisteredSupplier = {
      id: 'user-supplier-emmanuel-reverse-energy',
      name: 'Emmanuel (Bongani Mbele)',
      email: 'reverseenergypty@gmail.com',
      company_name: 'Reverse Energy Pty Ltd (Bongani Mbele)',
      companyName: 'Reverse Energy Pty Ltd (Bongani Mbele)',
      phone: '+27 73 402 7794',
      country: 'South Africa (Johannesburg / Mpumalanga Coal Belt)',
      role: 'SUPPLIER',
      status: 'FREE',
      is_verified: 0,
      isVerified: false,
      tier: 'Free Member (South African Coal Exporter • RB1 / RB2 / RB3 Steam & Thermal Coal)',
      created_at: '2026-11-04 09:30:00 UTC'
    };
    const larsBarnhartSupplier: RegisteredSupplier = {
      id: 'user-supplier-lars-blackstone-jade',
      name: 'Lars Barnhart',
      email: 'Larsbarnhart25@gmail.com',
      company_name: 'Blackstone Jade Co',
      companyName: 'Blackstone Jade Co',
      phone: '+1 208-704-0146',
      country: 'United States (1521 north 9th street apt 126 coeurdalene Idaho 83814)',
      role: 'SUPPLIER',
      status: 'FREE',
      is_verified: 0,
      isVerified: false,
      tier: 'Free Member (Wyoming/Idaho Black Jade, Rough Matrix & Precious Gemstones Exporter)',
      created_at: '2026-11-04 11:00:00 UTC'
    };
    const afrehGroupSupplier: RegisteredSupplier = {
      id: 'user-supplier-afreh-yaw',
      name: 'Yaw Afreh Poku',
      email: 'yaw.afreh@afrehgroup.com',
      company_name: 'AFREH GROUP LIMITED',
      companyName: 'AFREH GROUP LIMITED',
      phone: 'Card Payment Verified',
      country: 'England (31 The Ridgeway, Braeside, Chatham, Kent, England)',
      role: 'SUPPLIER',
      status: 'ACTIVE',
      is_verified: 1,
      isVerified: true,
      tier: 'Basic Plan Member (Card Payment • Ultra Dispersed Copper Powder TU 1793-001-74350164-2005)',
      created_at: '2026-11-12 22:25:00 UTC'
    };
    const zacSupplier: RegisteredSupplier = {
      id: 'user-supplier-zac',
      name: 'Zachary Aldin',
      email: 'zac@otec.ltd',
      company_name: 'IMPORTATION FADE-TECH (OTEC LTD)',
      companyName: 'IMPORTATION FADE-TECH (OTEC LTD)',
      phone: '+61 424 854 899',
      country: 'Australia',
      role: 'SUPPLIER',
      status: 'FREE',
      is_verified: 0,
      isVerified: false,
      tier: 'Free Member',
      created_at: '2026-09-04 10:00:00 UTC'
    };
    const catherineSupplier: RegisteredSupplier = {
      id: 'user-supplier-catherine',
      name: 'Catherine Woodbridge',
      email: 'catherine.w@ethicaloils.com',
      company_name: 'Ethical Oils',
      companyName: 'Ethical Oils',
      phone: '+61427561557',
      country: 'Australia (200 Old Bushs Road Avondale QLD Australia 4670)',
      role: 'SUPPLIER',
      status: 'ACTIVE',
      is_verified: 1,
      isVerified: true,
      tier: 'Paid Basic Plan (Refined Petroleum Intermediary • EN 590, Jet A-1, AGO, D6, BLCO, ESPO, LPG)',
      created_at: '2026-11-18 08:30:00 UTC'
    };

    const filterOutDeleted = (list: RegisteredSupplier[]) => {
      const deleted = getPermanentlyDeletedUsers();
      const overrides = getStoredSupplierOverrides();
      return list
        .filter(s => {
          const sid = String(s.id || '').trim();
          const em = String(s.email || '').toLowerCase().trim();
          return !deleted.ids.has(sid) && !deleted.emails.has(em);
        })
        .map(s => {
          const sid = String(s.id || '').toLowerCase().trim();
          const em = String(s.email || '').toLowerCase().trim();
          const override = overrides[sid] || overrides[em];
          if (override) {
            return {
              ...s,
              tier: override.tier,
              status: override.membershipStatus.toUpperCase(),
              is_verified: override.isVerified ? 1 : 0,
              isVerified: override.isVerified
            };
          }
          return s;
        });
    };

    const mergeWithSeedSupplier = (serverRow: any, seed: RegisteredSupplier): RegisteredSupplier => {
      const serverTier = String(serverRow?.tier || '').trim();
      const serverMem = String(serverRow?.membershipStatus || serverRow?.membership_status || '').trim();
      const serverStatus = String(serverRow?.status || '').trim();
      const hasValidServerTier =
        Boolean(serverTier) &&
        serverTier.toUpperCase() !== 'SILVER' &&
        !(seed.email?.toLowerCase().includes('mpcommoditybroker') && serverTier.toLowerCase().includes('free'));
      const resolvedTier = hasValidServerTier ? serverTier : seed.tier;
      const resolvedIsVerified =
        serverRow?.isVerified !== undefined
          ? Boolean(serverRow.isVerified)
          : serverRow?.is_verified !== undefined
          ? Boolean(serverRow.is_verified)
          : Boolean(seed.isVerified);
      return {
        ...seed,
        ...serverRow,
        id: serverRow?.id || seed.id,
        name: serverRow?.name || seed.name,
        email: seed.email || serverRow?.email,
        company_name: serverRow?.companyName || serverRow?.company_name || seed.company_name,
        companyName: serverRow?.companyName || serverRow?.company_name || seed.companyName,
        phone: serverRow?.phone || seed.phone,
        country: serverRow?.country || seed.country,
        tier: resolvedTier,
        status: serverStatus || seed.status,
        membershipStatus: serverMem || (seed as any).membershipStatus,
        is_verified: resolvedIsVerified ? 1 : 0,
        isVerified: resolvedIsVerified
      } as RegisteredSupplier;
    };

    try {
      const [res, adminUsersRes] = await Promise.all([
        fetch('/api.php?action=get_users', {
          headers: adminToken ? { Authorization: `Bearer ${adminToken}` } : {},
        }),
        fetch('/api/admin/users').catch(() => null)
      ]);
      if (!res.ok) {
        throw new Error(`HTTP error! status: ${res.status}`);
      }
      const json = await res.json();
      let usersList: any[] = [];
      if (json && json.data && Array.isArray(json.data)) {
        usersList = json.data;
      } else if (Array.isArray(json)) {
        usersList = json;
      }

      // Overlay authoritative /api/admin/users records by id or email so local server updates always reflect
      if (adminUsersRes && adminUsersRes.ok) {
        try {
          const adminJson = await adminUsersRes.json();
          if (adminJson && Array.isArray(adminJson.data)) {
            const adminByEmail = new Map<string, any>();
            const adminById = new Map<string, any>();
            adminJson.data.forEach((au: any) => {
              if (au?.email) adminByEmail.set(String(au.email).toLowerCase().trim(), au);
              if (au?.id) adminById.set(String(au.id).trim(), au);
            });
            usersList = usersList.map((u) => {
              const em = String(u?.email || '').toLowerCase().trim();
              const uid = String(u?.id || '').trim();
              const match = (em && adminByEmail.get(em)) || (uid && adminById.get(uid));
              if (!match) return u;
              return {
                ...u,
                tier: match.tier || u.tier,
                membershipStatus: match.membershipStatus || u.membershipStatus,
                membership_status: match.membershipStatus || u.membership_status,
                status: match.status || u.status,
                isVerified: match.isVerified !== undefined ? match.isVerified : u.isVerified,
                is_verified: match.isVerified !== undefined ? (match.isVerified ? 1 : 0) : u.is_verified,
                isPremium: match.isPremium !== undefined ? match.isPremium : u.isPremium
              };
            });
          }
        } catch {}
      }

      const supplierList = usersList.filter((u) => {
        const role = String(u.role || '').toLowerCase();
        return role === 'supplier' || role === 'vendors' || role === 'vendor';
      });

      const finalSuppliers = (supplierList.length > 0 ? supplierList : usersList).map((s) => {
        const emailLower = String(s.email || '').toLowerCase();
        if (emailLower.includes('afrehgroup')) {
          return mergeWithSeedSupplier(s, afrehGroupSupplier);
        }
        if (emailLower.includes('atlanticpowerequip')) {
          return mergeWithSeedSupplier(s, markJohnsonSupplier);
        }
        if (emailLower.includes('midforkcap')) {
          return mergeWithSeedSupplier(s, randySupplier);
        }
        if (emailLower.includes('sorkindon')) {
          return mergeWithSeedSupplier(s, donaldSupplier);
        }
        if (emailLower.includes('mpcommoditybroker')) {
          return mergeWithSeedSupplier(s, melissaSupplier);
        }
        if (emailLower.includes('joybambooforestfarm')) {
          return mergeWithSeedSupplier(s, svetlanaSupplier);
        }
        if (emailLower.includes('ezekiahali') || emailLower.includes('ace')) {
          return mergeWithSeedSupplier(s, aceIntermediarySupplier);
        }
        if (emailLower.includes('reverseenergy') || emailLower.includes('reverseenergypty')) {
          return mergeWithSeedSupplier(s, emmanuelSupplier);
        }
        if (emailLower.includes('larsbarnhart') || emailLower.includes('blackstone')) {
          return mergeWithSeedSupplier(s, larsBarnhartSupplier);
        }
        if (emailLower === 'zac@otec.ltd') {
          return mergeWithSeedSupplier(s, zacSupplier);
        }
        if (emailLower.includes('ethicaloils') || emailLower.includes('catherine.w')) {
          return mergeWithSeedSupplier(s, catherineSupplier);
        }
        return s;
      });

      const hasCatherine = finalSuppliers.some((s) => String(s.email || '').toLowerCase().includes('ethicaloils') || String(s.company_name || '').toLowerCase().includes('ethical oils'));
      const hasAfreh = finalSuppliers.some((s) => String(s.email || '').toLowerCase().includes('afrehgroup') || String(s.company_name || '').toLowerCase().includes('afreh group'));
      const hasLars = finalSuppliers.some((s) => String(s.email || '').toLowerCase().includes('larsbarnhart') || String(s.company_name || '').toLowerCase().includes('blackstone jade'));
      const hasEmmanuel = finalSuppliers.some((s) => String(s.email || '').toLowerCase().includes('reverseenergypty') || String(s.company_name || '').toLowerCase().includes('reverse energy'));
      const hasMark = finalSuppliers.some((s) => String(s.email || '').toLowerCase().includes('atlanticpowerequip'));
      const hasRandy = finalSuppliers.some((s) => String(s.email || '').toLowerCase().includes('midforkcap'));
      const hasDonald = finalSuppliers.some((s) => String(s.email || '').toLowerCase().includes('sorkindon'));
      const hasMelissa = finalSuppliers.some((s) => String(s.email || '').toLowerCase().includes('mpcommoditybroker'));
      const hasSvetlana = finalSuppliers.some((s) => String(s.email || '').toLowerCase().includes('joybambooforestfarm'));
      const hasAce = finalSuppliers.some((s) => String(s.email || '').toLowerCase().includes('ezekiahali') || String(s.company_name || '').toLowerCase().includes('ace intermediary'));
      const hasZac = finalSuppliers.some((s) => String(s.email || '').toLowerCase().trim() === 'zac@otec.ltd');

      let merged = [...finalSuppliers];
      if (!hasCatherine) merged = [catherineSupplier, ...merged];
      if (!hasZac) merged = [zacSupplier, ...merged];
      if (!hasAfreh) merged = [afrehGroupSupplier, ...merged];
      if (!hasLars) merged = [larsBarnhartSupplier, ...merged];
      if (!hasEmmanuel) merged = [emmanuelSupplier, ...merged];
      if (!hasAce) merged = [aceIntermediarySupplier, ...merged];
      if (!hasMelissa) merged = [melissaSupplier, ...merged];
      if (!hasSvetlana) merged = [svetlanaSupplier, ...merged];
      if (!hasDonald) merged = [donaldSupplier, ...merged];
      if (!hasRandy) merged = [randySupplier, ...merged];
      if (!hasMark) merged = [markJohnsonSupplier, ...merged];
      setSuppliers(filterOutDeleted(merged));
    } catch (err: any) {
      console.warn('[RegisteredSuppliersAdmin] Using local supplier store:', err);
      setSuppliers(filterOutDeleted([catherineSupplier, zacSupplier, afrehGroupSupplier, larsBarnhartSupplier, emmanuelSupplier, aceIntermediarySupplier, markJohnsonSupplier, randySupplier, donaldSupplier, svetlanaSupplier, melissaSupplier]));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSuppliers();
    window.addEventListener('tradeheaven_users_updated', fetchSuppliers);
    return () => window.removeEventListener('tradeheaven_users_updated', fetchSuppliers);
  }, []);

  const handlePermanentlyDeleteSupplier = async (sup: RegisteredSupplier) => {
    setActionLoadingId(sup.id);
    try {
      const cleanId = String(sup.id || '').trim();
      const cleanEmail = String(sup.email || '').toLowerCase().trim();
      setSuppliers(prev =>
        prev.filter(s => String(s.id) !== cleanId && String(s.email || '').toLowerCase().trim() !== cleanEmail)
      );
      await api.adminDeleteUserPermanently(cleanId, cleanEmail, currentUser, {
        deletedUserName: sup.name,
        deletedUserRole: sup.role || 'SUPPLIER',
        deletedUserCompany: sup.company_name || sup.companyName || sup.name,
        deletedUserTier: sup.tier || 'Supplier Account',
        deletedUserCountry: sup.country || 'Global',
        reason: deletionReason.trim() || 'Administrative supplier compliance & directory cleanup',
        deletionSource: 'Registered Suppliers Admin'
      });
      setSupplierToDeletePermanently(null);
      setDeletionReason('Administrative supplier compliance & directory cleanup');
      setStatusBanner(`✓ Permanently deleted user "${sup.name}" (${sup.email}) and logged in User Deletion Log.`);
      setTimeout(() => setStatusBanner(null), 4000);
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleBulkDeletePermanently = async () => {
    if (selectedIds.size === 0) return;
    setIsBulkProcessing(true);
    try {
      const targets = suppliers.filter(s => selectedIds.has(s.id));
      for (const sup of targets) {
        await api.adminDeleteUserPermanently(String(sup.id), sup.email, currentUser, {
          deletedUserName: sup.name,
          deletedUserRole: sup.role || 'SUPPLIER',
          deletedUserCompany: sup.company_name || sup.companyName || sup.name,
          deletedUserTier: sup.tier || 'Supplier Account',
          deletedUserCountry: sup.country || 'Global',
          reason: 'Bulk permanent deletion from Registered Suppliers Admin',
          deletionSource: 'Registered Suppliers Admin (Bulk)'
        });
      }
      setSuppliers(prev => prev.filter(s => !selectedIds.has(s.id)));
      setSelectedIds(new Set());
      setStatusBanner(`✓ Permanently deleted ${targets.length} selected user(s) and recorded in User Deletion Log.`);
      setTimeout(() => setStatusBanner(null), 4000);
    } finally {
      setIsBulkProcessing(false);
    }
  };

  const handleSupplierTierChange = async (sup: RegisteredSupplier, val: string) => {
    const newTier =
      val === 'paid'
        ? 'VIP Gold Exporter'
        : val === 'basic'
        ? 'Basic Plan'
        : val === 'free'
        ? 'Free Member'
        : 'Verified Supplier';
    const newIsVerified = val !== 'free';
    const newStatus = val === 'free' ? 'FREE' : 'ACTIVE';

    saveSupplierOverride(String(sup.id), { tier: newTier, membershipStatus: val, isVerified: newIsVerified });
    if (sup.email) {
      saveSupplierOverride(String(sup.email), { tier: newTier, membershipStatus: val, isVerified: newIsVerified });
    }

    setSuppliers(prev =>
      prev.map(s => {
        if (s.id === sup.id || (sup.email && s.email === sup.email)) {
          return {
            ...s,
            tier: newTier,
            status: newStatus,
            membershipStatus: val,
            is_verified: newIsVerified ? 1 : 0,
            isVerified: newIsVerified
          } as RegisteredSupplier;
        }
        return s;
      })
    );

    setStatusBanner(`✓ Updated status for ${sup.name || sup.email} to: ${newTier}`);
    setTimeout(() => setStatusBanner(null), 3000);

    const payload = {
      id: sup.id,
      email: sup.email,
      name: sup.name,
      companyName: sup.companyName || sup.company_name,
      company_name: sup.companyName || sup.company_name,
      country: sup.country,
      phone: sup.phone,
      role: 'SUPPLIER',
      status: newStatus,
      tier: newTier,
      membershipStatus: val,
      membership_status: val,
      isPremium: val === 'paid',
      is_premium: val === 'paid',
      isVerified: newIsVerified,
      is_verified: newIsVerified
    };

    try {
      await fetch(`/api/admin/users/${encodeURIComponent(String(sup.id))}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    } catch {}

    try {
      await fetch('/api.php?action=upsert_user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    } catch {}

    try {
      await api.adminUpdateUserPrivileges(
        String(sup.id),
        {
          email: sup.email,
          name: sup.name,
          companyName: sup.companyName || sup.company_name,
          tier: newTier,
          membershipStatus: val as any,
          isPremium: val === 'paid',
          isVerified: newIsVerified
        } as any,
        currentUser
      );
    } catch {}
  };

  const handleToggleVerification = async (sup: RegisteredSupplier) => {
    const currentVerified = sup.is_verified === 1 || sup.is_verified === true || sup.isVerified === true;
    const newVerifiedState = currentVerified ? 0 : 1;
    setActionLoadingId(sup.id);

    try {
      const res = await fetch('/api.php?action=toggle_verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: sup.id, is_verified: currentVerified ? 1 : 0 })
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.status === 'success') {
        const finalVerified = Boolean(json.is_verified);
        setSuppliers((prev) =>
          prev.map((s) => {
            if (s.id === sup.id) {
              return { ...s, is_verified: json.is_verified, isVerified: finalVerified };
            }
            return s;
          })
        );
        if (finalVerified) {
          setExpandedBadgeId(sup.id);
        }
      } else {
        setSuppliers((prev) =>
          prev.map((s) => {
            if (s.id === sup.id) {
              return { ...s, is_verified: newVerifiedState, isVerified: Boolean(newVerifiedState) };
            }
            return s;
          })
        );
        if (newVerifiedState === 1) {
          setExpandedBadgeId(sup.id);
        }
      }
    } catch {
      setSuppliers((prev) =>
        prev.map((s) => {
          if (s.id === sup.id) {
            return { ...s, is_verified: newVerifiedState, isVerified: Boolean(newVerifiedState) };
          }
          return s;
        })
      );
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleApplyVerifiedWebsite = async (sup: RegisteredSupplier, websiteUrl: string) => {
    const companyName = sup.company_name || sup.companyName || sup.name || 'Supplier';
    const slug = (sup as any).slug || generateCompanySlug(companyName, String(sup.id));
    setActionLoadingId(sup.id);
    try {
      const res = await fetch('/api.php?action=social_enrich_single', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(adminToken ? { Authorization: `Bearer ${adminToken}` } : {}),
        },
        body: JSON.stringify({
          id: sup.id,
          slug,
          companyName,
          email: sup.email,
          website: websiteUrl,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.success) {
        setSuppliers((prev) =>
          prev.map((s) => (s.id === sup.id ? { ...s, website: websiteUrl } : s))
        );
        setStatusBanner(`✓ Saved verified website (${websiteUrl}) and triggered social enrichment for ${companyName}.`);
      } else {
        setStatusBanner(json.message || `Could not enrich website for ${companyName}.`);
      }
    } catch {
      setStatusBanner(`Network error enriching website for ${companyName}.`);
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleBulkToggleVerification = async (targetVerifiedState: number) => {
    if (selectedIds.size === 0) return;
    setIsBulkProcessing(true);
    try {
      const idsArray = Array.from(selectedIds);
      await Promise.all(
        idsArray.map(async (id) => {
          await fetch('/api.php?action=toggle_verification', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id, is_verified: targetVerifiedState === 1 ? 0 : 1 })
          }).catch(() => {});
        })
      );

      setSuppliers((prev) =>
        prev.map((s) => {
          if (selectedIds.has(s.id)) {
            return { ...s, is_verified: targetVerifiedState, isVerified: Boolean(targetVerifiedState) };
          }
          return s;
        })
      );
      setSelectedIds(new Set());
    } catch (e) {
      console.error(e);
    } finally {
      setIsBulkProcessing(false);
    }
  };

  const filteredSuppliers = suppliers.filter((s) => {
    const matchesSearch =
      (s.name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (s.email || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (s.company_name || s.companyName || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (s.country || '').toLowerCase().includes(searchQuery.toLowerCase());

    const isVerified = s.is_verified === 1 || s.is_verified === true || s.isVerified === true;
    if (verificationFilter === 'VERIFIED' && !isVerified) return false;
    if (verificationFilter === 'UNVERIFIED' && isVerified) return false;

    return matchesSearch;
  });

  const sortedSuppliers = [...filteredSuppliers].sort((a, b) => {
    const timeA = a.created_at ? new Date(a.created_at).getTime() : 0;
    const timeB = b.created_at ? new Date(b.created_at).getTime() : 0;
    if (timeA === timeB) {
      return String(b.id).localeCompare(String(a.id));
    }
    return sortOrder === 'desc' ? timeB - timeA : timeA - timeB;
  });

  const handleSelectAll = () => {
    if (selectedIds.size === sortedSuppliers.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(sortedSuppliers.map((s) => s.id)));
    }
  };

  const handleToggleSelectOne = (id: string | number) => {
    const next = new Set(selectedIds);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    setSelectedIds(next);
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 text-white p-6 rounded-2xl shadow-lg border border-blue-900/50 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-500/30 text-blue-300 border border-blue-400/30">
              Database Directory &amp; Email Audit
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              Live MySQL &amp; SMTP Sync
            </span>
          </div>
          <h1 className="text-2xl font-black tracking-tight text-white flex items-center gap-2.5">
            <Building2 className="w-7 h-7 text-blue-400" />
            Company Profiles &amp; Contact Email History
          </h1>
          <p className="text-slate-300 text-sm mt-1 max-w-2xl">
            Inspect registered company profiles, verification statuses, and expand the <strong>Email History</strong> section on any company profile to view all automated and manual emails sent to that contact.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleEmailListedClientsCounterOffer(false)}
            disabled={loading || isEmailingCounterOffer}
            className="px-4 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl text-xs font-black transition-all shadow-md flex items-center gap-2 disabled:opacity-50 cursor-pointer"
            title="Email every listed client that buyers have made requests to buy and invite them to log in to Counter Offer"
          >
            <Mail className="w-4 h-4" />
            <span>
              {isEmailingCounterOffer
                ? 'Sending Counter-Offer Alerts...'
                : 'Email All Listed Clients (Counter Offer)'}
            </span>
          </button>
          <button
            onClick={fetchSuppliers}
            disabled={loading}
            className="px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition-all shadow-md flex items-center gap-2 shrink-0 disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh Profiles</span>
          </button>
        </div>
      </div>

      {/* Bulk Action Bar */}
      {selectedIds.size > 0 && (
        <div className="bg-slate-900 text-white p-4 rounded-2xl shadow-xl flex items-center justify-between gap-4 border border-blue-500/30 animate-in fade-in slide-in-from-top-2 duration-200">
          <div className="flex items-center gap-3">
            <span className="w-7 h-7 rounded-full bg-blue-600 flex items-center justify-center font-black text-xs text-white">
              {selectedIds.size}
            </span>
            <span className="text-xs font-bold tracking-tight">Suppliers selected for bulk action</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleEmailListedClientsCounterOffer(true)}
              disabled={isBulkProcessing || isEmailingCounterOffer}
              className="px-3.5 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition-all shadow-sm flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>Email Selected (Counter Offer)</span>
            </button>
            <button
              onClick={() => handleBulkToggleVerification(1)}
              disabled={isBulkProcessing}
              className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-all shadow-sm flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Mark Verified (Batch)</span>
            </button>
            <button
              onClick={() => handleBulkToggleVerification(0)}
              disabled={isBulkProcessing}
              className="px-3.5 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-bold transition-all shadow-sm flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Mark Unverified (Batch)</span>
            </button>
            <button
              onClick={handleBulkDeletePermanently}
              disabled={isBulkProcessing}
              className="px-3.5 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold transition-all shadow-sm flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete Permanently (Batch)</span>
            </button>
            <button
              onClick={() => setSelectedIds(new Set())}
              className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-bold transition-all border border-slate-700 cursor-pointer"
            >
              Clear Selection
            </button>
          </div>
        </div>
      )}

      {statusBanner && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-bold flex items-center justify-between">
          <span>{statusBanner}</span>
          <button onClick={() => setStatusBanner(null)} className="text-emerald-600 hover:text-emerald-900 font-black cursor-pointer">✕</button>
        </div>
      )}

      {/* Search, Filter & Sorting Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="relative w-full md:w-80">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by company name or email address..."
            className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto justify-between md:justify-end">
          <div className="flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            <select
              value={verificationFilter}
              onChange={(e) => setVerificationFilter(e.target.value as any)}
              className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-all border border-slate-200 cursor-pointer focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
            >
              <option value="ALL">All Statuses</option>
              <option value="VERIFIED">Verified Only</option>
              <option value="UNVERIFIED">Unverified Only</option>
            </select>
          </div>

          <button
            onClick={() => setSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'))}
            className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold flex items-center gap-2 transition-all border border-slate-200 cursor-pointer"
            title="Toggle chronological vs reverse-chronological order"
          >
            <ArrowUpDown className="w-3.5 h-3.5 text-blue-600" />
            <span>{sortOrder === 'desc' ? '🕒 Newest First' : '📅 Oldest First'}</span>
          </button>

          <div className="text-xs font-semibold text-slate-500 shrink-0 pl-2">
            Total: <span className="font-bold text-slate-900">{sortedSuppliers.length}</span>
          </div>
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-xl text-sm flex items-center gap-2">
          <XCircle className="w-5 h-5 text-red-500 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Table Content */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {loading && suppliers.length === 0 ? (
          <TradeHeavenDataLoader />
        ) : sortedSuppliers.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700 border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                  <th className="p-4 w-12 text-center">
                    <button
                      onClick={handleSelectAll}
                      className="text-slate-500 hover:text-slate-900 cursor-pointer"
                      title="Select all"
                    >
                      {selectedIds.size === sortedSuppliers.length && sortedSuppliers.length > 0 ? (
                        <CheckSquare className="w-4 h-4 text-blue-600" />
                      ) : (
                        <Square className="w-4 h-4" />
                      )}
                    </button>
                  </th>
                  <th className="p-4">Supplier / Contact</th>
                  <th className="p-4">Company Profile</th>
                  <th className="p-4">Corporate Email</th>
                  <th className="p-4">Country &amp; Phone</th>
                  <th className="p-4">Verification Status</th>
                  <th className="p-4 text-right">Email History</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sortedSuppliers.map((sup, index) => {
                  const isVerified = sup.is_verified === 1 || sup.is_verified === true || sup.isVerified === true;
                  const companyName = sup.company_name || sup.companyName || 'Enterprise Supplier';
                  const registeredDate = sup.created_at || 'Recently';
                  const isSelected = selectedIds.has(sup.id);
                  const isHistoryExpanded = expandedEmailHistoryId === sup.id;
                  const isVerifyExpanded = expandedVerifyId === sup.id;
                  const isBadgeExpanded = expandedBadgeId === sup.id;
                  const resolvedSlug = String((sup as any).slug || generateCompanySlug(companyName, String(sup.id)));

                  return (
                    <React.Fragment key={sup.id || index}>
                      <tr
                        className={`hover:bg-slate-50 transition-colors ${
                          isSelected ? 'bg-blue-50/50' : isHistoryExpanded ? 'bg-blue-50/30' : ''
                        }`}
                      >
                        <td className="p-4 text-center">
                          <button
                            onClick={() => handleToggleSelectOne(sup.id)}
                            className="text-slate-400 hover:text-slate-900 cursor-pointer"
                          >
                            {isSelected ? (
                              <CheckSquare className="w-4 h-4 text-blue-600" />
                            ) : (
                              <Square className="w-4 h-4" />
                            )}
                          </button>
                        </td>
                        <td className="p-4">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center font-black text-xs shrink-0 shadow-2xs">
                              {(sup.name || 'S').slice(0, 2).toUpperCase()}
                            </div>
                            <div>
                              <div className="font-black text-slate-900">{sup.name || 'Trade Partner'}</div>
                              <div className="text-[10px] text-slate-400 font-mono mb-1">ID: {sup.id}</div>
                              {/* Admin Membership Status Controller */}
                              <div className="inline-flex items-center gap-1 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-lg">
                                <span className="text-[9px] font-bold text-slate-500 uppercase">Tier:</span>
                                <select
                                  value={getSupplierTierValue(sup.tier, sup.status, (sup as any).membershipStatus || (sup as any).membership_status)}
                                  onChange={(e) => handleSupplierTierChange(sup, e.target.value)}
                                  className="bg-white border border-slate-200 rounded px-1.5 py-0.5 font-bold text-[10px] text-slate-800 cursor-pointer focus:outline-none"
                                >
                                  <option value="paid">Paid (VIP)</option>
                                  <option value="verified">Verified</option>
                                  <option value="basic">Basic Plan</option>
                                  <option value="free">Free Member</option>
                                </select>
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="p-4">
                          <div className="font-bold text-slate-900">{companyName}</div>
                          {sup.tier && (
                            <div className="text-[10px] font-semibold text-blue-700 mt-0.5">{sup.tier}</div>
                          )}
                          <div className="flex items-center gap-1 text-[10px] text-slate-400 font-mono mt-0.5">
                            <Calendar className="w-3 h-3" />
                            <span>{registeredDate}</span>
                          </div>
                        </td>
                        <td className="p-4">
                          <div className="flex items-center gap-1.5 text-blue-600 font-medium">
                            <Mail className="w-3.5 h-3.5 text-slate-400" />
                            <span>{sup.email}</span>
                          </div>
                        </td>
                        <td className="p-4">
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-1 text-slate-800 font-medium">
                              <Globe className="w-3.5 h-3.5 text-slate-400" />
                              <span>{sup.country || 'United States'}</span>
                            </div>
                            {sup.phone && (
                              <div className="flex items-center gap-1 text-[11px] text-slate-500 font-mono">
                                <Phone className="w-3 h-3 text-slate-400" />
                                <span>{sup.phone}</span>
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="p-4">
                          <div className="flex items-center gap-2">
                            {isVerified ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-200">
                                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                                <span>VERIFIED</span>
                              </span>
                            ) : getSupplierTierValue(sup.tier, sup.status, (sup as any).membershipStatus || (sup as any).membership_status) === 'free' ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-slate-200 text-slate-700 border border-slate-300">
                                <span>FREE MEMBER</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-amber-100 text-amber-800 border border-amber-200">
                                <CheckCircle2 className="w-3.5 h-3.5 text-amber-600" />
                                <span>ACTIVE</span>
                              </span>
                            )}
                            <button
                              onClick={() => handleToggleVerification(sup)}
                              disabled={actionLoadingId === sup.id}
                              className="px-2.5 py-1 bg-slate-100 hover:bg-blue-50 hover:text-blue-600 hover:border-blue-300 text-slate-700 rounded-lg text-[10px] font-bold transition-all border border-slate-200 cursor-pointer disabled:opacity-50 flex items-center gap-1"
                              title="Toggle verification status in database"
                            >
                              {actionLoadingId === sup.id ? (
                                <RefreshCw className="w-3 h-3 animate-spin" />
                              ) : (
                                <span>Toggle</span>
                              )}
                            </button>
                          </div>
                        </td>
                        <td className="p-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            {String(sup.email || '').toLowerCase().includes('catherine.w') && (
                              <button
                                type="button"
                                onClick={() => handleSendCatherineAlertDirect()}
                                disabled={actionLoadingId === 'catherine-alert'}
                                className="px-3 py-1.5 rounded-xl text-xs font-black inline-flex items-center gap-1.5 bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-700 hover:to-amber-800 text-white shadow-xs transition-all cursor-pointer disabled:opacity-50 border border-amber-500/50"
                                title="Dispatch official alert: 82 verified EN 590 buyers unanswered inquiries (CC Admin: sankalprajput15@gmail.com & yr943334@gmail.com)"
                              >
                                <Send className="w-3.5 h-3.5" />
                                <span>{actionLoadingId === 'catherine-alert' ? 'Sending...' : '⚡ Send 82 EN590 Buyers Alert'}</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleLoginAsSupplier(sup)}
                              className="px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-all cursor-pointer"
                              title={`Sign in and manage portal directly as ${sup.name} (${sup.companyName || sup.company_name})`}
                            >
                              <LogIn className="w-3.5 h-3.5" />
                              <span>Login as Supplier</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedVerifyId(isVerifyExpanded ? null : sup.id)
                              }
                              className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer border ${
                                isVerifyExpanded
                                  ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                                  : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-300'
                              }`}
                              title="Open 1-Click Google Verification & Website Enricher"
                            >
                              <Search className="w-3.5 h-3.5" />
                              <span>Verify</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedBadgeId(isBadgeExpanded ? null : sup.id)
                              }
                              className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer border ${
                                isBadgeExpanded
                                  ? 'bg-emerald-700 text-white border-emerald-700 shadow-xs'
                                  : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200'
                              }`}
                              title="Show Supplier Verification Badge & Social Share Kit"
                            >
                              <Award className="w-3.5 h-3.5" />
                              <span>Share Kit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedEmailHistoryId(isHistoryExpanded ? null : sup.id)
                              }
                              className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer border ${
                                isHistoryExpanded
                                  ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                                  : 'bg-blue-50 hover:bg-blue-100 text-blue-700 border-blue-200'
                              }`}
                            >
                              <Mail className="w-3.5 h-3.5" />
                              <span>Email History</span>
                              {isHistoryExpanded ? (
                                <ChevronUp className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => setSupplierToDeletePermanently(sup)}
                              className="px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200 hover:border-rose-600 transition-all cursor-pointer"
                              title="Permanently delete this user and company profile from the database"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Delete Permanently</span>
                            </button>
                          </div>
                        </td>
                      </tr>

                      {/* Expandable 1-Click Google Verify Bar */}
                      {isVerifyExpanded && (
                        <tr>
                          <td colSpan={7} className="p-4 bg-slate-50 border-b border-slate-200">
                            <GoogleVerifyButtonsBar
                              companyName={companyName}
                              country={sup.country}
                              email={sup.email}
                              website={(sup as any).website}
                              onApplyWebsite={(url) => void handleApplyVerifiedWebsite(sup, url)}
                            />
                          </td>
                        </tr>
                      )}

                      {/* Expandable Verified Supplier Share Kit */}
                      {isBadgeExpanded && (
                        <tr>
                          <td colSpan={7} className="p-4 bg-emerald-50/40 border-b border-slate-200">
                            <SupplierBadgeShareKit
                              companySlug={resolvedSlug}
                              companyName={companyName}
                              country={sup.country}
                              website={(sup as any).website}
                              compact
                            />
                          </td>
                        </tr>
                      )}

                      {/* Expandable Email History Section for this Company Profile */}
                      {isHistoryExpanded && (
                        <tr>
                          <td colSpan={7} className="p-4 bg-slate-100/70 border-b border-slate-200">
                            <CompanyEmailHistorySection
                              companyId={String(sup.id)}
                              companyName={companyName}
                              contactName={sup.name || 'Trade Partner'}
                              contactEmail={sup.email}
                              contactPhone={sup.phone}
                              onClose={() => setExpandedEmailHistoryId(null)}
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
        ) : (
          <div className="text-center py-16 text-slate-400">
            <Building2 className="w-12 h-12 mx-auto text-slate-300 mb-3" />
            <p className="text-sm font-bold text-slate-700">No matching suppliers found</p>
            <p className="text-xs text-slate-500 mt-1">
              Try adjusting your search query or verification filter settings.
            </p>
          </div>
        )}
      </div>

      {/* Permanent Supplier/User Deletion Confirmation Modal */}
      {supplierToDeletePermanently && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-rose-200 rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-4 text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="font-black text-rose-700 text-base flex items-center gap-2">
                <Trash2 className="w-5 h-5 text-rose-600" />
                <span>Delete User &amp; Profile Permanently</span>
              </div>
              <button
                type="button"
                onClick={() => setSupplierToDeletePermanently(null)}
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
                This will permanently remove <strong>{supplierToDeletePermanently.name}</strong> ({supplierToDeletePermanently.email}) from the database and record the action in the <strong>User Deletion Log</strong>.
              </p>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Compliance / Deletion Reason
              </label>
              <input
                type="text"
                value={deletionReason}
                onChange={(e) => setDeletionReason(e.target.value)}
                placeholder="Reason for permanent deletion..."
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 font-medium focus:outline-none focus:border-rose-500"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setSupplierToDeletePermanently(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handlePermanentlyDeleteSupplier(supplierToDeletePermanently)}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-xs cursor-pointer shadow-sm flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Yes, Delete Permanently</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Compliance User Deletion Log */}
      <UserDeletionLogModule compact currentUser={currentUser} />
    </div>
  );
};

