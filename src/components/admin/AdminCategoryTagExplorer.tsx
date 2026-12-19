import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  AuthUser,
  Product,
  RfqRequirement,
  DetailedBuyerProfile,
  CompanyProfile,
  Currency
} from '../../types';
import { CATEGORIES_TREE, CURRENCY_RATES } from '../../data/coreLightData';
import {
  getCatalogProducts,
  getCatalogRfqs,
  getCatalogBuyers,
  getCatalogCompanies,
  loadFullCatalogData
} from '../../data/catalogLoader';
import { api, getAllSuppliersWithUsers } from '../../services/apiService';
import { apiClient } from '../../services/apiClient';
import { bigrockApi, DbInquiry } from '../../services/bigrockApi';
import { getSavedLiveProducts } from '../../services/liveCatalogSearchService';
import { SafeImage } from '../common/SafeImage';
import {
  Tag,
  Filter,
  Search,
  Package,
  FileText,
  Users,
  Building2,
  MessageSquare,
  Mail,
  Phone,
  Globe,
  Download,
  RefreshCw,
  Copy,
  Check,
  X,
  Plus,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  ShieldCheck,
  Sparkles,
  Layers,
  CheckCircle2,
  SlidersHorizontal
} from 'lucide-react';

type ExplorerSection = 'ALL' | 'PRODUCTS' | 'RFQS' | 'BUYERS' | 'SUPPLIERS' | 'INQUIRIES';
type ContactFilterMode = 'ALL' | 'HAS_ANY_CONTACT' | 'HAS_EMAIL' | 'HAS_PHONE';
type TagMatchMode = 'ANY' | 'ALL';

interface AdminCategoryTagExplorerProps {
  currentUser: AuthUser;
  selectedCurrency?: Currency;
  onNavigate?: (view: any, options?: any) => void;
}

interface UnifiedBuyerContact {
  id: string;
  companyName: string;
  contactPerson: string;
  email: string;
  phone: string;
  whatsapp?: string;
  country: string;
  city?: string;
  categories: string[];
  tags: string[];
  annualVolume?: string;
  tier?: string;
  isVerified?: boolean;
  source: 'BUYER_PROFILE' | 'REGISTERED_USER' | 'RFQ_BUYER';
  description?: string;
  originalBuyerId?: string;
}

const POPULAR_TRADE_TAGS: string[] = [
  'EN590',
  'Jet A1',
  'Diesel',
  'Leather Belt',
  'Canvas',
  'Generator',
  'Excavator',
  'Bamboo',
  'Hotel Supplies',
  'Sunflower Oil',
  'Cashew',
  'Seafood',
  'Copper',
  'Gold',
  'Coal',
  'Welder',
  'Tires',
  'Conveyor Belt',
  'Avocado',
  'Rice',
  'Sugar',
  'Solar',
  'Steel',
  'Textiles'
];

const QUICK_ATTRIBUTE_TAGS: Array<{ id: string; label: string }> = [
  { id: 'attr:verified-contact', label: 'Verified Contact' },
  { id: 'attr:has-email', label: 'Has Direct Email' },
  { id: 'attr:has-phone', label: 'Has Phone / WhatsApp' },
  { id: 'attr:vip-gold', label: 'VIP / Gold Tier' },
  { id: 'attr:open-active', label: 'Open / Live' }
];

function cleanStr(val: unknown): string {
  return String(val ?? '').trim();
}

function isRealEmail(email?: string): boolean {
  const e = cleanStr(email).toLowerCase();
  if (!e || !e.includes('@') || !e.includes('.')) return false;
  if (e.includes('hidden') || e.includes('locked') || e.includes('upgrade') || e.includes('not verified')) return false;
  return true;
}

function isRealPhone(phone?: string): boolean {
  const p = cleanStr(phone);
  if (!p) return false;
  const lower = p.toLowerCase();
  if (lower.includes('hidden') || lower.includes('locked') || lower.includes('upgrade') || lower.includes('not verified')) return false;
  return /\d{5,}/.test(p.replace(/[^\d]/g, ''));
}

function normalizeCategoryLabel(raw?: string): string {
  const s = cleanStr(raw);
  if (!s) return 'General Trade & Wholesale';
  return s;
}

function matchesCategoryFilter(itemCategories: string[], itemText: string, selectedCategory: string): boolean {
  if (selectedCategory === 'ALL') return true;
  const target = selectedCategory.toLowerCase().trim();
  const targetWords = target
    .split(/[^a-z0-9]+/)
    .filter(w => w.length >= 3 && !['and', 'the', 'for', 'goods', 'products', 'other'].includes(w));

  for (const cat of itemCategories) {
    const c = cleanStr(cat).toLowerCase();
    if (!c) continue;
    if (c === target || c.includes(target) || target.includes(c)) return true;
  }

  // Also check subcategories of the selected category in CATEGORIES_TREE
  const treeMatch = (CATEGORIES_TREE || []).find(c => c.name.toLowerCase() === target);
  if (treeMatch && Array.isArray(treeMatch.subcategories)) {
    const hay = `${itemCategories.join(' ')} ${itemText}`.toLowerCase();
    for (const sub of treeMatch.subcategories) {
      const subLower = cleanStr(sub).toLowerCase();
      if (subLower.length >= 3 && hay.includes(subLower)) return true;
    }
  }

  if (targetWords.length > 0) {
    const hay = `${itemCategories.join(' ')} ${itemText}`.toLowerCase();
    const matchedWords = targetWords.filter(w => hay.includes(w));
    if (matchedWords.length >= Math.min(2, targetWords.length)) return true;
  }

  return false;
}

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '').replace(/\r?\n/g, ' ').trim();
  if (/[",]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export const AdminCategoryTagExplorer: React.FC<AdminCategoryTagExplorerProps> = ({
  currentUser,
  selectedCurrency = 'USD',
  onNavigate
}) => {
  // Raw loaded datasets
  const [products, setProducts] = useState<Product[]>(() => getCatalogProducts());
  const [rfqs, setRfqs] = useState<RfqRequirement[]>(() => getCatalogRfqs());
  const [buyers, setBuyers] = useState<DetailedBuyerProfile[]>(() => getCatalogBuyers());
  const [suppliers, setSuppliers] = useState<CompanyProfile[]>(() => getAllSuppliersWithUsers() || getCatalogCompanies());
  const [registeredUsers, setRegisteredUsers] = useState<AuthUser[]>([]);
  const [inquiries, setInquiries] = useState<DbInquiry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [lastSyncedAt, setLastSyncedAt] = useState<string>('');

  // Filter states
  const [activeSection, setActiveSection] = useState<ExplorerSection>('ALL');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [selectedAttrTags, setSelectedAttrTags] = useState<string[]>([]);
  const [tagMatchMode, setTagMatchMode] = useState<TagMatchMode>('ANY');
  const [customTagInput, setCustomTagInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCountry, setSelectedCountry] = useState<string>('ALL');
  const [contactFilter, setContactFilter] = useState<ContactFilterMode>('ALL');
  const [showAllCategoriesGrid, setShowAllCategoriesGrid] = useState(false);

  // Pagination & feedback
  const [currentPage, setCurrentPage] = useState(1);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const PAGE_SIZE = 20;

  const curr =
    (CURRENCY_RATES || []).find(c => c.code === selectedCurrency) ||
    CURRENCY_RATES?.[0] || { code: 'USD', symbol: '$', rateToUSD: 1 };

  const triggerToast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(prev => (prev === msg ? null : prev)), 3200);
  }, []);

  const copyText = useCallback(
    (text: string, idKey: string, label: string) => {
      if (!text) return;
      try {
        navigator.clipboard.writeText(text);
        setCopiedId(idKey);
        triggerToast(`Copied ${label}: ${text}`);
        window.setTimeout(() => setCopiedId(prev => (prev === idKey ? null : prev)), 1800);
      } catch {
        triggerToast(`${label}: ${text}`);
      }
    },
    [triggerToast]
  );

  // Load ALL live + catalog datasets in parallel
  const loadAllDatasets = useCallback(
    async (forceFresh = false) => {
      setIsLoading(true);
      try {
        await loadFullCatalogData();
        const [
          liveProductsRes,
          liveRfqsRes,
          phpRfqsRes,
          liveBuyersRes,
          liveSuppliersRes,
          allUsersRes,
          inquiriesRes
        ] = await Promise.allSettled([
          api.getProducts({ forceFresh }),
          api.getRfqs(),
          apiClient.getRfqs(),
          api.getBuyers(currentUser),
          api.getSuppliers(currentUser),
          api.getAllUsers(currentUser),
          bigrockApi.fetchInquiries()
        ]);

        // 1. Products (deduped)
        const prodMap = new Map<string, Product>();
        const addProd = (p?: Product) => {
          if (p?.id && !prodMap.has(p.id)) prodMap.set(p.id, p);
        };
        if (liveProductsRes.status === 'fulfilled' && Array.isArray(liveProductsRes.value)) {
          liveProductsRes.value.forEach(addProd);
        }
        getSavedLiveProducts().forEach(addProd);
        getCatalogProducts().forEach(addProd);
        setProducts(Array.from(prodMap.values()));

        // 2. RFQs (deduped)
        const rfqMap = new Map<string, RfqRequirement>();
        const addRfq = (r?: any) => {
          if (r?.id && !rfqMap.has(String(r.id))) rfqMap.set(String(r.id), r as RfqRequirement);
        };
        if (phpRfqsRes.status === 'fulfilled' && Array.isArray(phpRfqsRes.value)) {
          phpRfqsRes.value.forEach(addRfq);
        }
        if (liveRfqsRes.status === 'fulfilled' && Array.isArray(liveRfqsRes.value)) {
          liveRfqsRes.value.forEach(addRfq);
        }
        getCatalogRfqs().forEach(addRfq);
        setRfqs(Array.from(rfqMap.values()));

        // 3. Buyers (deduped)
        const buyerMap = new Map<string, DetailedBuyerProfile>();
        const addBuyer = (b?: DetailedBuyerProfile) => {
          if (b?.id && !buyerMap.has(b.id)) buyerMap.set(b.id, b);
        };
        if (liveBuyersRes.status === 'fulfilled' && Array.isArray(liveBuyersRes.value)) {
          liveBuyersRes.value.forEach(addBuyer);
        }
        getCatalogBuyers().forEach(addBuyer);
        setBuyers(Array.from(buyerMap.values()));

        // 4. Suppliers (deduped)
        const supMap = new Map<string, CompanyProfile>();
        const addSup = (s?: CompanyProfile) => {
          if (s?.id && !supMap.has(s.id)) supMap.set(s.id, s);
        };
        getAllSuppliersWithUsers().forEach(addSup);
        if (liveSuppliersRes.status === 'fulfilled' && Array.isArray(liveSuppliersRes.value)) {
          liveSuppliersRes.value.forEach(addSup);
        }
        getCatalogCompanies().forEach(addSup);
        setSuppliers(Array.from(supMap.values()));

        // 5. Users
        if (allUsersRes.status === 'fulfilled' && Array.isArray(allUsersRes.value)) {
          setRegisteredUsers(allUsersRes.value);
        }

        // 6. Inquiries
        if (inquiriesRes.status === 'fulfilled' && Array.isArray(inquiriesRes.value)) {
          setInquiries(inquiriesRes.value);
        }

        setLastSyncedAt(new Date().toLocaleTimeString());
      } catch (err) {
        console.warn('[AdminCategoryTagExplorer] loadAllDatasets error:', err);
      } finally {
        setIsLoading(false);
      }
    },
    [currentUser]
  );

  useEffect(() => {
    void loadAllDatasets(false);
  }, [loadAllDatasets]);

  // Reset pagination whenever filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [activeSection, selectedCategory, selectedTags, selectedAttrTags, tagMatchMode, searchQuery, selectedCountry, contactFilter]);

  // Build unified buyer contacts list combining Buyer Profiles + Registered Buyers + RFQ Buyers with contact info
  const unifiedBuyerContacts: UnifiedBuyerContact[] = useMemo(() => {
    const list: UnifiedBuyerContact[] = [];
    const seenKey = new Set<string>();

    const pushContact = (item: UnifiedBuyerContact) => {
      const emailKey = isRealEmail(item.email) ? `e:${item.email.toLowerCase()}` : '';
      const nameKey = `c:${item.companyName.toLowerCase()}::${item.contactPerson.toLowerCase()}`;
      const key = emailKey || nameKey;
      if (seenKey.has(key)) return;
      seenKey.add(key);
      list.push(item);
    };

    // From DetailedBuyerProfile
    buyers.forEach(b => {
      const email = isRealEmail(b.contactEmail) ? cleanStr(b.contactEmail) : '';
      const phone = isRealPhone(b.contactPhone) ? cleanStr(b.contactPhone) : '';
      const whatsapp = isRealPhone(b.whatsapp) ? cleanStr(b.whatsapp) : phone;
      const rawCats =
        (Array.isArray(b.targetCategories) && b.targetCategories.length > 0
          ? b.targetCategories
          : Array.isArray((b as any).sourcingCategories) && (b as any).sourcingCategories.length > 0
            ? (b as any).sourcingCategories
            : ['General Trade & Wholesale']) as string[];
      pushContact({
        id: b.id,
        companyName: cleanStr(b.companyName) || 'Verified Global Buyer',
        contactPerson: cleanStr(b.contactPerson) || 'Procurement Officer',
        email,
        phone,
        whatsapp,
        country: cleanStr(b.country) || 'Global',
        city: cleanStr(b.city),
        categories: rawCats,
        tags: [...rawCats, cleanStr(b.businessType), cleanStr(b.tier), ...(b.mainMarkets || [])].filter(Boolean),
        annualVolume: cleanStr(b.annualPurchasingVolumeUsd || b.annualRevenueUsd),
        tier: cleanStr(b.tier) || 'VERIFIED',
        isVerified: Boolean(b.isVerifiedKYC),
        source: 'BUYER_PROFILE',
        description: cleanStr(b.description),
        originalBuyerId: b.id
      });
    });

    // From Registered Users with BUYER / BOTH role
    registeredUsers.forEach(u => {
      const roleUpper = cleanStr(u.role).toUpperCase();
      if (roleUpper !== 'BUYER' && roleUpper !== 'BOTH' && roleUpper !== 'IMPORTER') return;
      const email = isRealEmail(u.email) ? cleanStr(u.email) : '';
      const phone = isRealPhone(u.phone) ? cleanStr(u.phone) : '';
      pushContact({
        id: `reg-buyer-${u.id}`,
        companyName: cleanStr(u.companyName) || cleanStr(u.name) || 'Registered Buyer',
        contactPerson: cleanStr(u.name) || 'Account Holder',
        email,
        phone,
        country: cleanStr(u.country) || 'Global',
        categories: [normalizeCategoryLabel((u as any).category || (u as any).industry || (u as any).plan)],
        tags: [roleUpper, cleanStr(u.tier), cleanStr(u.membershipStatus)].filter(Boolean),
        tier: cleanStr(u.tier) || 'FREE',
        isVerified: Boolean(u.isVerified),
        source: 'REGISTERED_USER',
        description: cleanStr((u as any).businessType || 'Registered Trade Heaven Buyer Account')
      });
    });

    // From RFQs that carry direct buyer contact info
    rfqs.forEach(r => {
      const email = isRealEmail(r.buyerEmail || (r as any).contactEmail)
        ? cleanStr(r.buyerEmail || (r as any).contactEmail)
        : '';
      const phone = isRealPhone(r.buyerPhone || (r as any).contactPhone || (r as any).whatsapp)
        ? cleanStr(r.buyerPhone || (r as any).contactPhone || (r as any).whatsapp)
        : '';
      if (!email && !phone) return;
      const estVal = r.estimatedOrderValueUsd || (r.targetPriceUsd && r.targetQuantity ? r.targetPriceUsd * r.targetQuantity : 0);
      pushContact({
        id: `rfq-buyer-${r.id}`,
        companyName: cleanStr(r.buyerCompany || r.buyerName) || 'Active RFQ Buyer',
        contactPerson: cleanStr(r.buyerName) || 'Procurement Manager',
        email,
        phone,
        country: cleanStr(r.buyerCountry) || 'Global',
        categories: [normalizeCategoryLabel(r.category)],
        tags: [cleanStr(r.category), cleanStr(r.productName || r.title), cleanStr(r.preferredIncoterm)].filter(Boolean),
        annualVolume: estVal > 0 ? `$${Number(estVal).toLocaleString()} RFQ` : undefined,
        tier: r.buyerVerified ? 'VERIFIED' : 'OPEN',
        isVerified: Boolean(r.buyerVerified),
        source: 'RFQ_BUYER',
        description: cleanStr(r.title || r.productName)
      });
    });

    return list;
  }, [buyers, registeredUsers, rfqs]);

  const getSupplierCategories = useCallback((s: CompanyProfile): string[] => {
    const raw = (s as any).mainCategories;
    if (Array.isArray(raw) && raw.length > 0) return raw.map((c: unknown) => cleanStr(c)).filter(Boolean);
    const derived: string[] = [];
    if (cleanStr(s.businessType)) derived.push(cleanStr(s.businessType));
    return derived;
  }, []);

  // Build master list of all categories (CATEGORIES_TREE + dynamic categories found in live data)
  const allCategoriesWithCounts = useMemo(() => {
    const treeNames = (CATEGORIES_TREE || []).map(c => c.name);
    const dynamicSet = new Set<string>(treeNames);

    products.forEach(p => {
      if (cleanStr(p.category)) dynamicSet.add(cleanStr(p.category));
    });
    rfqs.forEach(r => {
      if (cleanStr(r.category)) dynamicSet.add(cleanStr(r.category));
    });
    unifiedBuyerContacts.forEach(b => {
      b.categories.forEach(c => {
        if (cleanStr(c)) dynamicSet.add(cleanStr(c));
      });
    });
    suppliers.forEach(s => {
      const cats = (s as any).mainCategories;
      if (Array.isArray(cats)) {
        cats.forEach((c: unknown) => {
          if (cleanStr(c)) dynamicSet.add(cleanStr(c));
        });
      }
    });

    const catList = Array.from(dynamicSet).map(name => {
      const pCount = products.filter(p => matchesCategoryFilter([p.category, p.subCategory || ''], `${p.title} ${p.description || ''}`, name)).length;
      const rCount = rfqs.filter(r => matchesCategoryFilter([r.category], `${r.title || ''} ${r.productName || ''} ${r.detailedRequirements || ''}`, name)).length;
      const bCount = unifiedBuyerContacts.filter(b => matchesCategoryFilter(b.categories, `${b.companyName} ${b.description || ''} ${b.tags.join(' ')}`, name)).length;
      const sCount = suppliers.filter(s => matchesCategoryFilter(getSupplierCategories(s), `${s.companyName} ${s.description || ''}`, name)).length;
      const total = pCount + rCount + bCount + sCount;
      return { name, pCount, rCount, bCount, sCount, total };
    });

    return catList.sort((a, b) => b.total - a.total);
  }, [products, rfqs, unifiedBuyerContacts, suppliers, getSupplierCategories]);

  // Available countries across all records
  const availableCountries = useMemo(() => {
    const set = new Set<string>();
    products.forEach(p => cleanStr(p.supplierCountry) && set.add(cleanStr(p.supplierCountry)));
    rfqs.forEach(r => cleanStr(r.buyerCountry) && set.add(cleanStr(r.buyerCountry)));
    unifiedBuyerContacts.forEach(b => cleanStr(b.country) && set.add(cleanStr(b.country)));
    suppliers.forEach(s => cleanStr(s.country) && set.add(cleanStr(s.country)));
    return Array.from(set).filter(c => c.length > 1 && c.toLowerCase() !== 'global').sort((a, b) => a.localeCompare(b));
  }, [products, rfqs, unifiedBuyerContacts, suppliers]);

  // Dynamic tag suggestions based on selected category
  const suggestedTags = useMemo(() => {
    if (selectedCategory !== 'ALL') {
      const match = (CATEGORIES_TREE || []).find(
        c => c.name.toLowerCase() === selectedCategory.toLowerCase()
      );
      if (match && Array.isArray(match.subcategories) && match.subcategories.length > 0) {
        return match.subcategories;
      }
    }
    return POPULAR_TRADE_TAGS;
  }, [selectedCategory]);

  // Shared text/tag/country/contact matcher
  const matchesCommonFilters = useCallback(
    (opts: {
      haystack: string;
      categories: string[];
      country?: string;
      email?: string;
      phone?: string;
      tier?: string;
      isVerified?: boolean;
      isOpen?: boolean;
    }): boolean => {
      const hay = opts.haystack.toLowerCase();

      // 1. Category filter
      if (!matchesCategoryFilter(opts.categories, opts.haystack, selectedCategory)) {
        return false;
      }

      // 2. Search query
      const q = searchQuery.trim().toLowerCase();
      if (q) {
        const tokens = q.split(/\s+/).filter(Boolean);
        if (!tokens.every(t => hay.includes(t))) return false;
      }

      // 3. Selected keyword tags
      if (selectedTags.length > 0) {
        if (tagMatchMode === 'ALL') {
          if (!selectedTags.every(tag => hay.includes(tag.toLowerCase()))) return false;
        } else {
          if (!selectedTags.some(tag => hay.includes(tag.toLowerCase()))) return false;
        }
      }

      // 4. Attribute tags
      const hasEmail = isRealEmail(opts.email);
      const hasPhone = isRealPhone(opts.phone);
      for (const attr of selectedAttrTags) {
        if (attr === 'attr:verified-contact' && !(hasEmail || hasPhone)) return false;
        if (attr === 'attr:has-email' && !hasEmail) return false;
        if (attr === 'attr:has-phone' && !hasPhone) return false;
        if (attr === 'attr:vip-gold') {
          const t = cleanStr(opts.tier).toUpperCase();
          if (!['VIP', 'GOLD', 'PLATINUM', 'ENTERPRISE', 'PRO'].some(k => t.includes(k))) return false;
        }
        if (attr === 'attr:open-active' && opts.isOpen === false) return false;
      }

      // 5. Country filter
      if (selectedCountry !== 'ALL') {
        const c = cleanStr(opts.country).toLowerCase();
        if (!c || !c.includes(selectedCountry.toLowerCase())) return false;
      }

      // 6. Contact availability dropdown
      if (contactFilter === 'HAS_ANY_CONTACT' && !(hasEmail || hasPhone)) return false;
      if (contactFilter === 'HAS_EMAIL' && !hasEmail) return false;
      if (contactFilter === 'HAS_PHONE' && !hasPhone) return false;

      return true;
    },
    [selectedCategory, searchQuery, selectedTags, tagMatchMode, selectedAttrTags, selectedCountry, contactFilter]
  );

  // Filtered datasets
  const filteredProducts = useMemo(() => {
    return products.filter(p => {
      const email = p.supplierEmail || p.ownerEmail || '';
      const specsText = Array.isArray(p.specifications)
        ? p.specifications.map(s => `${s.name} ${s.value}`).join(' ')
        : p.specifications && typeof p.specifications === 'object'
          ? Object.entries(p.specifications).map(([k, v]) => `${k} ${v}`).join(' ')
          : '';
      const haystack = [
        p.title,
        p.category,
        p.subCategory,
        p.description,
        p.supplierName,
        p.supplierCountry,
        p.portOfDispatch,
        email,
        specsText,
        ...(p.supportedIncoterms || [])
      ].join(' ');
      return matchesCommonFilters({
        haystack,
        categories: [p.category, p.subCategory || ''],
        country: p.supplierCountry,
        email,
        phone: '',
        tier: p.supplierTier,
        isVerified: p.supplierIsVerified,
        isOpen: true
      });
    });
  }, [products, matchesCommonFilters]);

  const filteredRfqs = useMemo(() => {
    return rfqs.filter(r => {
      const email = cleanStr(r.buyerEmail || (r as any).contactEmail);
      const phone = cleanStr(r.buyerPhone || (r as any).contactPhone || (r as any).whatsapp);
      const haystack = [
        r.title,
        r.productName,
        r.category,
        r.detailedRequirements,
        r.detailedDescription,
        r.buyerName,
        r.buyerCompany,
        r.buyerCountry,
        r.destinationPort,
        r.preferredIncoterm,
        r.searchKeyword,
        email,
        phone
      ].join(' ');
      return matchesCommonFilters({
        haystack,
        categories: [r.category],
        country: r.buyerCountry,
        email,
        phone,
        tier: r.buyerVerified ? 'GOLD' : '',
        isVerified: r.buyerVerified,
        isOpen: cleanStr(r.status).toUpperCase() !== 'CLOSED'
      });
    });
  }, [rfqs, matchesCommonFilters]);

  const filteredBuyers = useMemo(() => {
    return unifiedBuyerContacts.filter(b => {
      const haystack = [
        b.companyName,
        b.contactPerson,
        b.email,
        b.phone,
        b.country,
        b.city,
        b.description,
        b.annualVolume,
        b.tier,
        ...b.categories,
        ...b.tags
      ].join(' ');
      return matchesCommonFilters({
        haystack,
        categories: b.categories,
        country: b.country,
        email: b.email,
        phone: b.phone,
        tier: b.tier,
        isVerified: b.isVerified,
        isOpen: true
      });
    });
  }, [unifiedBuyerContacts, matchesCommonFilters]);

  const filteredSuppliers = useMemo(() => {
    return suppliers.filter(s => {
      const email = cleanStr(s.contactEmail);
      const phone = cleanStr(s.contactPhone || s.whatsapp);
      const cats = getSupplierCategories(s);
      const haystack = [
        s.companyName,
        s.contactPerson,
        email,
        phone,
        s.country,
        s.city,
        s.description,
        s.businessType,
        s.tier,
        ...cats,
        ...(s.mainMarkets || []),
        ...(s.certifications || [])
      ].join(' ');
      return matchesCommonFilters({
        haystack,
        categories: cats,
        country: s.country,
        email,
        phone,
        tier: s.tier,
        isVerified: Boolean(s.isVerifiedKYC),
        isOpen: true
      });
    });
  }, [suppliers, matchesCommonFilters, getSupplierCategories]);

  const filteredInquiries = useMemo(() => {
    return inquiries.filter(inq => {
      const email = cleanStr(inq.email);
      const phone = cleanStr(inq.phone);
      const haystack = [
        inq.name,
        inq.company,
        email,
        phone,
        inq.product,
        inq.message,
        inq.status,
        (inq as any).country,
        (inq as any).category
      ].join(' ');
      return matchesCommonFilters({
        haystack,
        categories: [cleanStr((inq as any).category || inq.product)],
        country: cleanStr((inq as any).country),
        email,
        phone,
        isOpen: cleanStr(inq.status).toLowerCase() !== 'resolved'
      });
    });
  }, [inquiries, matchesCommonFilters]);

  const totalMatchingCount =
    filteredProducts.length +
    filteredRfqs.length +
    filteredBuyers.length +
    filteredSuppliers.length +
    filteredInquiries.length;

  const hasActiveFilters =
    selectedCategory !== 'ALL' ||
    selectedTags.length > 0 ||
    selectedAttrTags.length > 0 ||
    searchQuery.trim() !== '' ||
    selectedCountry !== 'ALL' ||
    contactFilter !== 'ALL';

  const handleToggleTag = (tag: string) => {
    setSelectedTags(prev =>
      prev.some(t => t.toLowerCase() === tag.toLowerCase())
        ? prev.filter(t => t.toLowerCase() !== tag.toLowerCase())
        : [...prev, tag]
    );
  };

  const handleToggleAttrTag = (attrId: string) => {
    setSelectedAttrTags(prev =>
      prev.includes(attrId) ? prev.filter(x => x !== attrId) : [...prev, attrId]
    );
  };

  const handleAddCustomTag = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = customTagInput.trim();
    if (!cleaned) return;
    if (!selectedTags.some(t => t.toLowerCase() === cleaned.toLowerCase())) {
      setSelectedTags(prev => [...prev, cleaned]);
    }
    setCustomTagInput('');
  };

  const handleResetFilters = () => {
    setSelectedCategory('ALL');
    setSelectedTags([]);
    setSelectedAttrTags([]);
    setSearchQuery('');
    setSelectedCountry('ALL');
    setContactFilter('ALL');
    setTagMatchMode('ANY');
  };

  // CSV Export for current active tab
  const handleExportCsv = () => {
    let headers: string[] = [];
    let rows: string[][] = [];
    let filePrefix = 'trade-heaven-export';

    if (activeSection === 'PRODUCTS') {
      filePrefix = 'products';
      headers = ['ID', 'Title', 'Category', 'SubCategory', 'Supplier', 'Country', 'Supplier Email', 'MOQ', 'Unit Price USD', 'Port'];
      rows = filteredProducts.map(p => [
        p.id,
        p.title,
        p.category,
        p.subCategory || '',
        p.supplierName,
        p.supplierCountry,
        p.supplierEmail || p.ownerEmail || '',
        `${p.moq || ''} ${p.moqUnit || ''}`.trim(),
        String(p.priceTiers?.[0]?.priceUsd ?? p.fobPriceUsd ?? ''),
        p.portOfDispatch || ''
      ]);
    } else if (activeSection === 'RFQS') {
      filePrefix = 'rfqs';
      headers = ['ID', 'Title', 'Category', 'Buyer Name', 'Buyer Company', 'Country', 'Email', 'Phone', 'Quantity', 'Estimated Value USD', 'Port', 'Status'];
      rows = filteredRfqs.map(r => [
        r.id,
        r.title || r.productName || '',
        r.category,
        r.buyerName || '',
        r.buyerCompany || '',
        r.buyerCountry || '',
        cleanStr(r.buyerEmail || (r as any).contactEmail),
        cleanStr(r.buyerPhone || (r as any).contactPhone),
        `${r.targetQuantity || ''} ${r.quantityUnit || ''}`.trim(),
        String(r.estimatedOrderValueUsd || r.targetPriceUsd || ''),
        r.destinationPort || '',
        r.status || 'OPEN'
      ]);
    } else if (activeSection === 'BUYERS' || activeSection === 'ALL') {
      filePrefix = 'buyers-contacts';
      headers = ['ID', 'Company', 'Contact Person', 'Email', 'Phone', 'Country', 'Categories', 'Annual Volume', 'Tier', 'Source'];
      rows = filteredBuyers.map(b => [
        b.id,
        b.companyName,
        b.contactPerson,
        b.email,
        b.phone,
        b.country,
        b.categories.join('; '),
        b.annualVolume || '',
        b.tier || '',
        b.source
      ]);
    } else if (activeSection === 'SUPPLIERS') {
      filePrefix = 'suppliers-contacts';
      headers = ['ID', 'Company', 'Contact Person', 'Email', 'Phone', 'Country', 'Categories', 'Tier', 'KYC Verified'];
      rows = filteredSuppliers.map(s => [
        s.id,
        s.companyName,
        s.contactPerson || '',
        s.contactEmail || '',
        s.contactPhone || s.whatsapp || '',
        s.country || '',
        getSupplierCategories(s).join('; '),
        s.tier || '',
        s.isVerifiedKYC ? 'VERIFIED' : 'STANDARD'
      ]);
    } else if (activeSection === 'INQUIRIES') {
      filePrefix = 'inquiries';
      headers = ['ID', 'Name', 'Company', 'Email', 'Phone', 'Product', 'Message', 'Status', 'Created At'];
      rows = filteredInquiries.map(i => [
        String(i.id || ''),
        i.name || '',
        i.company || '',
        i.email || '',
        i.phone || '',
        i.product || '',
        i.message || '',
        i.status || '',
        i.created_at || ''
      ]);
    }

    if (rows.length === 0) {
      triggerToast('No matching rows to export.');
      return;
    }

    const csv = [headers.map(escapeCsvCell).join(','), ...rows.map(r => r.map(escapeCsvCell).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const catSlug = selectedCategory === 'ALL' ? 'all' : selectedCategory.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 28);
    a.download = `tradeheaven-${filePrefix}-${catSlug}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    triggerToast(`Exported ${rows.length} ${filePrefix} records to CSV.`);
  };

  // Helper to paginate active list
  const getActiveListCount = () => {
    if (activeSection === 'PRODUCTS') return filteredProducts.length;
    if (activeSection === 'RFQS') return filteredRfqs.length;
    if (activeSection === 'BUYERS') return filteredBuyers.length;
    if (activeSection === 'SUPPLIERS') return filteredSuppliers.length;
    if (activeSection === 'INQUIRIES') return filteredInquiries.length;
    return totalMatchingCount;
  };
  const totalPages = Math.max(1, Math.ceil(getActiveListCount() / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const sliceStart = (safePage - 1) * PAGE_SIZE;
  const sliceEnd = sliceStart + PAGE_SIZE;

  const visibleCategories = showAllCategoriesGrid
    ? allCategoriesWithCounts
    : allCategoriesWithCounts.slice(0, 14);

  return (
    <div className="space-y-5" data-testid="admin-category-tag-explorer">
      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-xl border border-slate-700 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* HEADER BAR */}
      <div className="bg-gradient-to-r from-[#0F294D] via-[#133563] to-[#1E40AF] rounded-2xl p-5 sm:p-6 text-white shadow-sm border border-blue-900/40">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-amber-300 text-xs font-black uppercase tracking-wider">
              <Tag className="w-4 h-4" />
              <span>Master Admin Category &amp; Tag Intelligence</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black tracking-tight">
              Category &amp; Tag Filter Hub — Products, RFQs, Buyer Contacts &amp; Suppliers
            </h2>
            <p className="text-xs sm:text-sm text-blue-100 max-w-3xl">
              Filter every product, RFQ/buy lead, verified buyer contact, supplier, and inquiry across Trade Heaven by category, product tags, country, or direct contact availability.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void loadAllDatasets(true)}
              disabled={isLoading}
              className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              <span>{isLoading ? 'Syncing...' : 'Refresh Live Data'}</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-black inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Filtered CSV</span>
            </button>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 mt-5">
          {[
            { id: 'ALL' as ExplorerSection, label: 'All Matched', count: totalMatchingCount, icon: Layers },
            { id: 'PRODUCTS' as ExplorerSection, label: 'Products', count: filteredProducts.length, icon: Package },
            { id: 'RFQS' as ExplorerSection, label: 'RFQs / Buy Leads', count: filteredRfqs.length, icon: FileText },
            { id: 'BUYERS' as ExplorerSection, label: 'Buyer Contacts', count: filteredBuyers.length, icon: Users },
            { id: 'SUPPLIERS' as ExplorerSection, label: 'Suppliers', count: filteredSuppliers.length, icon: Building2 },
            { id: 'INQUIRIES' as ExplorerSection, label: 'Inquiries', count: filteredInquiries.length, icon: MessageSquare }
          ].map(card => {
            const Icon = card.icon;
            const active = activeSection === card.id;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => setActiveSection(card.id)}
                className={`p-3 rounded-xl text-left transition-all cursor-pointer border ${
                  active
                    ? 'bg-white text-slate-900 border-white shadow-md'
                    : 'bg-white/10 hover:bg-white/20 text-white border-white/15'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <Icon className={`w-4 h-4 ${active ? 'text-blue-600' : 'text-blue-200'}`} />
                  <span className={`text-lg font-black tabular-nums ${active ? 'text-slate-900' : 'text-white'}`}>
                    {card.count.toLocaleString()}
                  </span>
                </div>
                <div className={`text-[11px] font-bold mt-1 truncate ${active ? 'text-slate-600' : 'text-blue-100'}`}>
                  {card.label}
                </div>
              </button>
            );
          })}
        </div>
        {lastSyncedAt && (
          <div className="text-[11px] text-blue-200 mt-3 flex items-center justify-between">
            <span>Last live sync: {lastSyncedAt}</span>
            <span>{allCategoriesWithCounts.length} active categories indexed</span>
          </div>
        )}
      </div>

      {/* UNIFIED CATEGORY + TAG + COUNTRY + CONTACT FILTER PANEL */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-blue-600" />
            <h3 className="text-sm font-black text-slate-900">
              Category, Tag &amp; Contact Filters
            </h3>
          </div>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="text-xs font-bold text-rose-600 hover:text-rose-700 inline-flex items-center gap-1 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Reset All Filters</span>
            </button>
          )}
        </div>

        {/* Row 1: Search, Category Dropdown, Country Dropdown, Contact Availability */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search product, company, email, phone..."
              className="w-full pl-9 pr-8 py-2.5 text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white text-slate-900"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <select
            value={selectedCategory}
            onChange={e => setSelectedCategory(e.target.value)}
            aria-label="Filter by Category"
            className="w-full px-3 py-2.5 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-900 cursor-pointer"
          >
            <option value="ALL">All Categories ({allCategoriesWithCounts.length})</option>
            {allCategoriesWithCounts.map(cat => (
              <option key={cat.name} value={cat.name}>
                {cat.name} ({cat.total} — {cat.pCount}P / {cat.rCount}R / {cat.bCount}B)
              </option>
            ))}
          </select>

          <select
            value={selectedCountry}
            onChange={e => setSelectedCountry(e.target.value)}
            aria-label="Filter by Country"
            className="w-full px-3 py-2.5 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-900 cursor-pointer"
          >
            <option value="ALL">All Countries ({availableCountries.length})</option>
            {availableCountries.map(country => (
              <option key={country} value={country}>
                {country}
              </option>
            ))}
          </select>

          <select
            value={contactFilter}
            onChange={e => setContactFilter(e.target.value as ContactFilterMode)}
            aria-label="Filter by Contact Availability"
            className="w-full px-3 py-2.5 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-900 cursor-pointer"
          >
            <option value="ALL">All Records (With or Without Contact)</option>
            <option value="HAS_ANY_CONTACT">Has Direct Email or Phone</option>
            <option value="HAS_EMAIL">Has Verified Email Address</option>
            <option value="HAS_PHONE">Has Phone / WhatsApp Number</option>
          </select>
        </div>

        {/* Row 2: Quick Category Selector Grid */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5 text-blue-600" />
              Browse by Category
            </span>
            {allCategoriesWithCounts.length > 14 && (
              <button
                type="button"
                onClick={() => setShowAllCategoriesGrid(v => !v)}
                className="text-xs font-bold text-blue-600 hover:underline cursor-pointer"
              >
                {showAllCategoriesGrid ? 'Show Top Categories' : `Show All ${allCategoriesWithCounts.length} Categories`}
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedCategory('ALL')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                selectedCategory === 'ALL'
                  ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                  : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
              }`}
            >
              All Categories
            </button>
            {visibleCategories.map(cat => {
              const active = selectedCategory === cat.name;
              return (
                <button
                  key={cat.name}
                  type="button"
                  onClick={() => setSelectedCategory(active ? 'ALL' : cat.name)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                    active
                      ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                      : 'bg-slate-50 hover:bg-blue-50 hover:border-blue-300 text-slate-800 border-slate-200'
                  }`}
                >
                  <span className="truncate max-w-[200px]">{cat.name}</span>
                  <span
                    className={`text-[10px] font-black px-1.5 py-0.5 rounded tabular-nums ${
                      active ? 'bg-white/20 text-white' : 'bg-slate-200/80 text-slate-700'
                    }`}
                  >
                    {cat.total}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Row 3: Interactive Tags + Custom Tag Input */}
        <div className="space-y-2 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Tag className="w-3.5 h-3.5 text-amber-600" />
              {selectedCategory !== 'ALL' ? `${selectedCategory} — Subcategory & Product Tags` : 'Quick Product, Commodity & Industry Tags'}
            </span>
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-slate-500 font-semibold">Tag match:</span>
              <div className="inline-flex rounded-lg border border-slate-200 overflow-hidden text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setTagMatchMode('ANY')}
                  className={`px-2.5 py-1 cursor-pointer ${
                    tagMatchMode === 'ANY' ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  Match ANY
                </button>
                <button
                  type="button"
                  onClick={() => setTagMatchMode('ALL')}
                  className={`px-2.5 py-1 cursor-pointer ${
                    tagMatchMode === 'ALL' ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  Match ALL
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {suggestedTags.map(tag => {
              const active = selectedTags.some(t => t.toLowerCase() === tag.toLowerCase());
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => handleToggleTag(tag)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold border transition-colors cursor-pointer inline-flex items-center gap-1 ${
                    active
                      ? 'bg-amber-500 text-slate-950 border-amber-600 font-bold'
                      : 'bg-white hover:bg-amber-50 hover:border-amber-300 text-slate-700 border-slate-200'
                  }`}
                >
                  <span>#{tag}</span>
                  {active && <X className="w-3 h-3" />}
                </button>
              );
            })}

            {/* Inline Custom Tag Input */}
            <form onSubmit={handleAddCustomTag} className="inline-flex items-center gap-1">
              <input
                type="text"
                value={customTagInput}
                onChange={e => setCustomTagInput(e.target.value)}
                placeholder="+ Add custom tag..."
                className="px-2.5 py-1 text-xs bg-slate-50 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 w-36 text-slate-900"
              />
              <button
                type="submit"
                className="px-2 py-1 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-0.5 cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>Tag</span>
              </button>
            </form>
          </div>

          {/* Quality / Contact Attribute Tags */}
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="text-[11px] font-bold text-slate-400 mr-1">Quick Filters:</span>
            {QUICK_ATTRIBUTE_TAGS.map(attr => {
              const active = selectedAttrTags.includes(attr.id);
              return (
                <button
                  key={attr.id}
                  type="button"
                  onClick={() => handleToggleAttrTag(attr.id)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold border transition-colors cursor-pointer inline-flex items-center gap-1 ${
                    active
                      ? 'bg-emerald-600 text-white border-emerald-700'
                      : 'bg-slate-50 hover:bg-emerald-50 text-slate-700 border-slate-200'
                  }`}
                >
                  <Sparkles className="w-3 h-3" />
                  <span>{attr.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Filter Chips Bar */}
        {hasActiveFilters && (
          <div className="flex flex-wrap items-center gap-1.5 pt-2.5 border-t border-slate-100">
            <span className="text-[11px] font-black text-slate-500 uppercase mr-1">Active:</span>
            {selectedCategory !== 'ALL' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-blue-100 text-blue-900 text-xs font-bold">
                Category: {selectedCategory}
                <button type="button" onClick={() => setSelectedCategory('ALL')} className="cursor-pointer">
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
            {selectedCountry !== 'ALL' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-indigo-100 text-indigo-900 text-xs font-bold">
                Country: {selectedCountry}
                <button type="button" onClick={() => setSelectedCountry('ALL')} className="cursor-pointer">
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
            {selectedTags.map(tag => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-100 text-amber-950 text-xs font-bold"
              >
                #{tag}
                <button type="button" onClick={() => handleToggleTag(tag)} className="cursor-pointer">
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
            {contactFilter !== 'ALL' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-100 text-emerald-900 text-xs font-bold">
                {contactFilter.replace(/_/g, ' ')}
                <button type="button" onClick={() => setContactFilter('ALL')} className="cursor-pointer">
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
          </div>
        )}
      </div>

      {/* SECTION TABS BAR */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl p-2">
        <div className="flex flex-wrap items-center gap-1">
          {[
            { id: 'ALL' as ExplorerSection, label: 'All Overview', count: totalMatchingCount },
            { id: 'PRODUCTS' as ExplorerSection, label: 'Products', count: filteredProducts.length },
            { id: 'RFQS' as ExplorerSection, label: 'RFQs & Buy Leads', count: filteredRfqs.length },
            { id: 'BUYERS' as ExplorerSection, label: 'Buyers & Contacts', count: filteredBuyers.length },
            { id: 'SUPPLIERS' as ExplorerSection, label: 'Suppliers', count: filteredSuppliers.length },
            { id: 'INQUIRIES' as ExplorerSection, label: 'Inquiries', count: filteredInquiries.length }
          ].map(tab => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSection(tab.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-black transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                activeSection === tab.id
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`px-1.5 py-0.5 rounded text-[10px] tabular-nums ${
                  activeSection === tab.id ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
                }`}
              >
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        {activeSection !== 'ALL' && totalPages > 1 && (
          <div className="flex items-center gap-2 pr-2">
            <span className="text-xs font-semibold text-slate-500 tabular-nums">
              Page {safePage} of {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* ALL OVERVIEW VIEW */}
      {activeSection === 'ALL' && (
        <div className="space-y-5">
          {/* Top Matching Products Preview */}
          <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Package className="w-4 h-4 text-blue-600" />
                <h4 className="text-sm font-black text-slate-900">
                  Matching Products ({filteredProducts.length})
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setActiveSection('PRODUCTS')}
                className="text-xs font-bold text-blue-600 hover:underline cursor-pointer"
              >
                View all {filteredProducts.length} products →
              </button>
            </div>
            {filteredProducts.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">No products match the current category/tag filters.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                {filteredProducts.slice(0, 6).map(prod => (
                  <div key={prod.id} className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 flex gap-3 items-start">
                    <div className="w-16 h-16 rounded-lg overflow-hidden bg-white border border-slate-200 shrink-0">
                      <SafeImage
                        src={prod.images?.[0] || ''}
                        alt={prod.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="text-xs font-black text-slate-900 line-clamp-2">{prod.title}</div>
                      <div className="flex flex-wrap gap-1">
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                          {prod.category}
                        </span>
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-200/70 text-slate-700">
                          {prod.supplierCountry || 'Global'}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-600 truncate">
                        {prod.supplierName} • MOQ: {prod.moq} {prod.moqUnit}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Top Matching RFQs Preview */}
          <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-amber-600" />
                <h4 className="text-sm font-black text-slate-900">
                  Matching RFQs &amp; Buy Leads ({filteredRfqs.length})
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setActiveSection('RFQS')}
                className="text-xs font-bold text-blue-600 hover:underline cursor-pointer"
              >
                View all {filteredRfqs.length} RFQs →
              </button>
            </div>
            {filteredRfqs.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">No RFQs match the current category/tag filters.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {filteredRfqs.slice(0, 6).map(rfq => {
                  const rEmail = cleanStr((rfq as any).buyerEmail || (rfq as any).contactEmail);
                  const rPhone = cleanStr((rfq as any).buyerPhone || (rfq as any).contactPhone);
                  return (
                    <div key={rfq.id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="text-xs font-black text-slate-900 line-clamp-2">{rfq.title || rfq.productName}</div>
                        <span className="text-[10px] font-black px-2 py-0.5 rounded bg-amber-100 text-amber-900 shrink-0">
                          {rfq.category}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-600 flex flex-wrap gap-x-3 gap-y-1">
                        <span><strong>Buyer:</strong> {rfq.buyerCompany || rfq.buyerName || 'Verified Importer'}</span>
                        <span><strong>Country:</strong> {rfq.buyerCountry || 'Global'}</span>
                        <span><strong>Qty:</strong> {rfq.targetQuantity?.toLocaleString?.() || rfq.targetQuantity || 'Bulk'} {rfq.quantityUnit || ''}</span>
                      </div>
                      {(isRealEmail(rEmail) || isRealPhone(rPhone)) && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          {isRealEmail(rEmail) && (
                            <button
                              type="button"
                              onClick={() => copyText(rEmail, `rfq-e-${rfq.id}`, 'Buyer Email')}
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 px-2 py-1 rounded-md cursor-pointer"
                            >
                              <Mail className="w-3 h-3" />
                              <span>{rEmail}</span>
                              {copiedId === `rfq-e-${rfq.id}` ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3 opacity-60" />}
                            </button>
                          )}
                          {isRealPhone(rPhone) && (
                            <button
                              type="button"
                              onClick={() => copyText(rPhone, `rfq-p-${rfq.id}`, 'Buyer Phone')}
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 px-2 py-1 rounded-md cursor-pointer"
                            >
                              <Phone className="w-3 h-3" />
                              <span>{rPhone}</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Top Matching Buyer Contacts Preview */}
          <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-emerald-600" />
                <h4 className="text-sm font-black text-slate-900">
                  Matching Buyers &amp; Direct Contacts ({filteredBuyers.length})
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setActiveSection('BUYERS')}
                className="text-xs font-bold text-blue-600 hover:underline cursor-pointer"
              >
                View all {filteredBuyers.length} buyer contacts →
              </button>
            </div>
            {filteredBuyers.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">No buyer contacts match the current category/tag filters.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                {filteredBuyers.slice(0, 6).map(buyer => (
                  <div key={buyer.id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-black text-slate-900 truncate">{buyer.companyName}</div>
                        <div className="text-[11px] text-slate-600 truncate">
                          {buyer.contactPerson} • {buyer.country}
                        </div>
                      </div>
                      {buyer.isVerified && (
                        <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {buyer.categories.slice(0, 2).map(cat => (
                        <span key={cat} className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-800 border border-indigo-200">
                          {cat}
                        </span>
                      ))}
                    </div>
                    <div className="space-y-1 pt-1 border-t border-slate-200/70">
                      <div className="flex items-center justify-between gap-1 text-[11px]">
                        <span className="text-slate-600 truncate inline-flex items-center gap-1">
                          <Mail className="w-3 h-3 text-blue-600 shrink-0" />
                          {buyer.email || <span className="text-slate-400 italic">No email on record</span>}
                        </span>
                        {buyer.email && (
                          <button
                            type="button"
                            onClick={() => copyText(buyer.email, `b-e-${buyer.id}`, 'Email')}
                            className="text-blue-600 hover:text-blue-800 cursor-pointer shrink-0"
                          >
                            {copiedId === `b-e-${buyer.id}` ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                          </button>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-1 text-[11px]">
                        <span className="text-slate-600 truncate inline-flex items-center gap-1">
                          <Phone className="w-3 h-3 text-emerald-600 shrink-0" />
                          {buyer.phone || <span className="text-slate-400 italic">No phone on record</span>}
                        </span>
                        {buyer.phone && (
                          <button
                            type="button"
                            onClick={() => copyText(buyer.phone, `b-p-${buyer.id}`, 'Phone')}
                            className="text-emerald-600 hover:text-emerald-800 cursor-pointer shrink-0"
                          >
                            {copiedId === `b-p-${buyer.id}` ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Top Matching Suppliers Preview */}
          <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-indigo-600" />
                <h4 className="text-sm font-black text-slate-900">
                  Matching Suppliers &amp; Exporters ({filteredSuppliers.length})
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setActiveSection('SUPPLIERS')}
                className="text-xs font-bold text-blue-600 hover:underline cursor-pointer"
              >
                View all {filteredSuppliers.length} suppliers →
              </button>
            </div>
            {filteredSuppliers.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">No suppliers match the current category/tag filters.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                {filteredSuppliers.slice(0, 6).map(sup => (
                  <div key={sup.id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black text-slate-900 truncate">{sup.companyName}</span>
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 shrink-0">
                        {sup.country}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-600 truncate">
                      {sup.contactPerson || 'Export Desk'} {sup.contactEmail ? `• ${sup.contactEmail}` : ''}
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {getSupplierCategories(sup).slice(0, 2).map(c => (
                        <span key={c} className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-700">
                          {c}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* PRODUCTS TABLE VIEW */}
      {activeSection === 'PRODUCTS' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-black uppercase text-slate-500">
                  <th className="py-3 px-4">Product</th>
                  <th className="py-3 px-4">Category &amp; Tags</th>
                  <th className="py-3 px-4">Supplier &amp; Contact</th>
                  <th className="py-3 px-4">Price / MOQ</th>
                  <th className="py-3 px-4">Country / Port</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredProducts.slice(sliceStart, sliceEnd).map(prod => {
                  const unitPrice = prod.priceTiers?.[0]?.priceUsd ?? prod.fobPriceUsd;
                  const supEmail = prod.supplierEmail || prod.ownerEmail || '';
                  return (
                    <tr key={prod.id} className="hover:bg-slate-50/80">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3 min-w-[220px]">
                          <div className="w-12 h-12 rounded-lg overflow-hidden bg-slate-100 border border-slate-200 shrink-0">
                            <SafeImage src={prod.images?.[0] || ''} alt={prod.title} className="w-full h-full object-cover" />
                          </div>
                          <div className="min-w-0">
                            <div className="font-bold text-slate-900 line-clamp-2">{prod.title}</div>
                            <div className="text-[10px] text-slate-400 font-mono">{prod.id}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap gap-1 max-w-[200px]">
                          <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200 text-[10px] font-bold">
                            {prod.category}
                          </span>
                          {prod.subCategory && prod.subCategory !== prod.category && (
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-semibold">
                              {prod.subCategory}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{prod.supplierName}</div>
                        {isRealEmail(supEmail) && (
                          <button
                            type="button"
                            onClick={() => copyText(supEmail, `pe-${prod.id}`, 'Supplier Email')}
                            className="text-[11px] text-blue-600 hover:underline inline-flex items-center gap-1 mt-0.5 cursor-pointer"
                          >
                            <Mail className="w-3 h-3" />
                            <span>{supEmail}</span>
                          </button>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-black text-emerald-700">
                          {prod.priceRangeUsd || (unitPrice ? `${curr.symbol}${(unitPrice * curr.rateToUSD).toLocaleString(undefined, { maximumFractionDigits: 2 })}` : 'On Request')}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          MOQ: {prod.moq} {prod.moqUnit}
                        </div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-semibold text-slate-800">{prod.supplierCountry || 'Global'}</div>
                        <div className="text-[11px] text-slate-500">{prod.portOfDispatch || 'International Port'}</div>
                      </td>
                    </tr>
                  );
                })}
                {filteredProducts.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-500 text-xs">
                      No products found for these category/tag filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* RFQS TABLE VIEW */}
      {activeSection === 'RFQS' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-black uppercase text-slate-500">
                  <th className="py-3 px-4">RFQ / Buy Requirement</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Buyer &amp; Direct Contact</th>
                  <th className="py-3 px-4">Volume &amp; Budget</th>
                  <th className="py-3 px-4">Destination</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredRfqs.slice(sliceStart, sliceEnd).map(rfq => {
                  const rEmail = cleanStr((rfq as any).buyerEmail || (rfq as any).contactEmail);
                  const rPhone = cleanStr((rfq as any).buyerPhone || (rfq as any).contactPhone || (rfq as any).whatsapp);
                  return (
                    <tr key={rfq.id} className="hover:bg-slate-50/80">
                      <td className="py-3 px-4 max-w-sm">
                        <div className="font-bold text-slate-900">{rfq.title || rfq.productName}</div>
                        <div className="text-[11px] text-slate-500 line-clamp-2 mt-0.5">{rfq.detailedRequirements || rfq.detailedDescription}</div>
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-900 border border-amber-200 text-[10px] font-bold">
                          {rfq.category}
                        </span>
                      </td>
                      <td className="py-3 px-4 space-y-1">
                        <div className="font-bold text-slate-900">{rfq.buyerCompany || rfq.buyerName || 'Verified Buyer'}</div>
                        {isRealEmail(rEmail) && (
                          <button
                            type="button"
                            onClick={() => copyText(rEmail, `re-${rfq.id}`, 'RFQ Buyer Email')}
                            className="flex items-center gap-1 text-[11px] text-blue-700 hover:underline cursor-pointer"
                          >
                            <Mail className="w-3 h-3" />
                            <span>{rEmail}</span>
                          </button>
                        )}
                        {isRealPhone(rPhone) && (
                          <button
                            type="button"
                            onClick={() => copyText(rPhone, `rp-${rfq.id}`, 'RFQ Buyer Phone')}
                            className="flex items-center gap-1 text-[11px] text-emerald-700 hover:underline cursor-pointer"
                          >
                            <Phone className="w-3 h-3" />
                            <span>{rPhone}</span>
                          </button>
                        )}
                        {!isRealEmail(rEmail) && !isRealPhone(rPhone) && (
                          <span className="text-[11px] text-slate-400 italic">Via Trade Desk</span>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-bold text-slate-900">
                          {rfq.targetQuantity?.toLocaleString?.() || rfq.targetQuantity || 'Bulk'} {rfq.quantityUnit || ''}
                        </div>
                        {(rfq.estimatedOrderValueUsd || rfq.targetPriceUsd) ? (
                          <div className="text-[11px] text-emerald-700 font-bold">
                            {rfq.estimatedOrderValueUsd
                              ? `Est. $${Number(rfq.estimatedOrderValueUsd).toLocaleString()}`
                              : `Target: $${Number(rfq.targetPriceUsd).toLocaleString()}/unit`}
                          </div>
                        ) : null}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-semibold text-slate-800">{rfq.buyerCountry || 'Global'}</div>
                        <div className="text-[11px] text-slate-500">{rfq.destinationPort || rfq.preferredIncoterm || 'CIF/FOB'}</div>
                      </td>
                    </tr>
                  );
                })}
                {filteredRfqs.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-500 text-xs">
                      No RFQs found for these category/tag filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* BUYERS & CONTACTS TABLE VIEW */}
      {activeSection === 'BUYERS' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-black uppercase text-slate-500">
                  <th className="py-3 px-4">Buyer Company &amp; Person</th>
                  <th className="py-3 px-4">Direct Email &amp; Phone</th>
                  <th className="py-3 px-4">Categories &amp; Tags</th>
                  <th className="py-3 px-4">Country / Volume</th>
                  <th className="py-3 px-4">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredBuyers.slice(sliceStart, sliceEnd).map(buyer => (
                  <tr key={buyer.id} className="hover:bg-slate-50/80">
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900 flex items-center gap-1.5">
                        <span>{buyer.companyName}</span>
                        {buyer.isVerified && <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
                      </div>
                      <div className="text-[11px] text-slate-600">{buyer.contactPerson}</div>
                      <span className="inline-block mt-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                        {buyer.source.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="py-3 px-4 space-y-1">
                      {buyer.email ? (
                        <button
                          type="button"
                          onClick={() => copyText(buyer.email, `be-${buyer.id}`, 'Email')}
                          className="flex items-center gap-1.5 text-blue-700 font-bold hover:underline cursor-pointer"
                        >
                          <Mail className="w-3.5 h-3.5 shrink-0" />
                          <span>{buyer.email}</span>
                          {copiedId === `be-${buyer.id}` ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3 opacity-60" />}
                        </button>
                      ) : (
                        <div className="text-[11px] text-slate-400 italic">No email listed</div>
                      )}
                      {buyer.phone ? (
                        <button
                          type="button"
                          onClick={() => copyText(buyer.phone, `bp-${buyer.id}`, 'Phone')}
                          className="flex items-center gap-1.5 text-emerald-800 font-bold hover:underline cursor-pointer"
                        >
                          <Phone className="w-3.5 h-3.5 shrink-0" />
                          <span>{buyer.phone}</span>
                          {copiedId === `bp-${buyer.id}` ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3 opacity-60" />}
                        </button>
                      ) : (
                        <div className="text-[11px] text-slate-400 italic">No phone listed</div>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex flex-wrap gap-1 max-w-xs">
                        {buyer.categories.slice(0, 3).map(cat => (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setSelectedCategory(cat)}
                            className="px-2 py-0.5 rounded bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 text-[10px] font-bold cursor-pointer"
                          >
                            {cat}
                          </button>
                        ))}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-semibold text-slate-800 flex items-center gap-1">
                        <Globe className="w-3 h-3 text-slate-400" />
                        <span>{buyer.country}</span>
                      </div>
                      {buyer.annualVolume && (
                        <div className="text-[11px] text-emerald-700 font-bold">{buyer.annualVolume}</div>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            copyText(
                              `${buyer.companyName} | ${buyer.contactPerson} | ${buyer.email || 'N/A'} | ${buyer.phone || 'N/A'} | ${buyer.country}`,
                              `bc-${buyer.id}`,
                              'Contact Card'
                            )
                          }
                          className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Copy className="w-3 h-3" />
                          <span>Copy All</span>
                        </button>
                        {buyer.originalBuyerId && onNavigate && (
                          <button
                            type="button"
                            onClick={() => onNavigate('BUYER_PROFILE', { buyerId: buyer.originalBuyerId })}
                            className="px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <ExternalLink className="w-3 h-3" />
                            <span>Profile</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredBuyers.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-500 text-xs">
                      No buyer contacts found for these category/tag filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUPPLIERS TABLE VIEW */}
      {activeSection === 'SUPPLIERS' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-black uppercase text-slate-500">
                  <th className="py-3 px-4">Supplier Company</th>
                  <th className="py-3 px-4">Contact Person &amp; Details</th>
                  <th className="py-3 px-4">Categories</th>
                  <th className="py-3 px-4">Country / Tier</th>
                  <th className="py-3 px-4">Storefront</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredSuppliers.slice(sliceStart, sliceEnd).map(sup => (
                  <tr key={sup.id} className="hover:bg-slate-50/80">
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900">{sup.companyName}</div>
                      <div className="text-[10px] text-slate-400 font-mono">{sup.id}</div>
                    </td>
                    <td className="py-3 px-4 space-y-1">
                      <div className="font-semibold text-slate-700">{sup.contactPerson || 'Export Manager'}</div>
                      {isRealEmail(sup.contactEmail) && (
                        <button
                          type="button"
                          onClick={() => copyText(sup.contactEmail!, `se-${sup.id}`, 'Supplier Email')}
                          className="flex items-center gap-1 text-[11px] text-blue-700 hover:underline cursor-pointer"
                        >
                          <Mail className="w-3 h-3" />
                          <span>{sup.contactEmail}</span>
                        </button>
                      )}
                      {isRealPhone(sup.contactPhone) && (
                        <button
                          type="button"
                          onClick={() => copyText(sup.contactPhone!, `sp-${sup.id}`, 'Supplier Phone')}
                          className="flex items-center gap-1 text-[11px] text-emerald-700 hover:underline cursor-pointer"
                        >
                          <Phone className="w-3 h-3" />
                          <span>{sup.contactPhone}</span>
                        </button>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex flex-wrap gap-1 max-w-xs">
                        {getSupplierCategories(sup).slice(0, 3).map(cat => (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setSelectedCategory(cat)}
                            className="px-2 py-0.5 rounded bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 text-[10px] font-bold cursor-pointer"
                          >
                            {cat}
                          </button>
                        ))}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-semibold text-slate-800">{sup.country}</div>
                      <span className="inline-block text-[10px] font-black px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 mt-0.5">
                        {sup.tier || 'VERIFIED'}
                      </span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {onNavigate && (
                        <button
                          type="button"
                          onClick={() => onNavigate('VENDOR_PROFILE', { supplierId: sup.id, company: sup })}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span>Storefront</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {filteredSuppliers.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-500 text-xs">
                      No suppliers found for these category/tag filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* INQUIRIES TABLE VIEW */}
      {activeSection === 'INQUIRIES' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-black uppercase text-slate-500">
                  <th className="py-3 px-4">Sender &amp; Company</th>
                  <th className="py-3 px-4">Direct Contact</th>
                  <th className="py-3 px-4">Product / Topic</th>
                  <th className="py-3 px-4">Message</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredInquiries.slice(sliceStart, sliceEnd).map((inq, idx) => (
                  <tr key={inq.id || idx} className="hover:bg-slate-50/80">
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900">{inq.name || 'Portal Visitor'}</div>
                      <div className="text-[11px] text-slate-600">{inq.company || '—'}</div>
                    </td>
                    <td className="py-3 px-4 space-y-1">
                      {isRealEmail(inq.email) && (
                        <button
                          type="button"
                          onClick={() => copyText(inq.email, `ie-${inq.id || idx}`, 'Email')}
                          className="flex items-center gap-1 text-[11px] text-blue-700 hover:underline cursor-pointer"
                        >
                          <Mail className="w-3 h-3" />
                          <span>{inq.email}</span>
                        </button>
                      )}
                      {isRealPhone(inq.phone) && (
                        <button
                          type="button"
                          onClick={() => copyText(inq.phone!, `ip-${inq.id || idx}`, 'Phone')}
                          className="flex items-center gap-1 text-[11px] text-emerald-700 hover:underline cursor-pointer"
                        >
                          <Phone className="w-3 h-3" />
                          <span>{inq.phone}</span>
                        </button>
                      )}
                    </td>
                    <td className="py-3 px-4 font-bold text-slate-800">{inq.product || 'General Trade'}</td>
                    <td className="py-3 px-4 max-w-md text-slate-600 line-clamp-2">{inq.message}</td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                          cleanStr(inq.status).toLowerCase() === 'resolved'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-900'
                        }`}
                      >
                        {inq.status || 'pending'}
                      </span>
                    </td>
                  </tr>
                ))}
                {filteredInquiries.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-500 text-xs">
                      No database inquiries match these category/tag filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* BOTTOM PAGINATION BAR */}
      {activeSection !== 'ALL' && totalPages > 1 && (
        <div className="flex items-center justify-between bg-white border border-slate-200 rounded-xl px-4 py-3 text-xs">
          <span className="text-slate-600 font-semibold tabular-nums">
            Showing {sliceStart + 1}–{Math.min(sliceEnd, getActiveListCount())} of {getActiveListCount().toLocaleString()} records
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              className="px-3 py-1.5 rounded-lg border border-slate-200 font-bold hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
            >
              Previous
            </button>
            <span className="font-black text-slate-900 tabular-nums">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              className="px-3 py-1.5 rounded-lg border border-slate-200 font-bold hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
