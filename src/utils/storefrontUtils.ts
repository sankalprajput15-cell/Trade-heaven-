import { AuthUser, CompanyProfile, DetailedVendorProfile, Product } from '../types';
import {
  getCatalogCompanies,
  getCatalogDetailedVendorProfiles,
  getCatalogDetailedVendorProfile,
  getCatalogProducts
} from '../data/catalogLoader';
import { getAllSuppliersWithUsers } from '../services/apiService';
import { getSavedLiveProducts, getSavedLiveSuppliers } from '../services/liveCatalogSearchService';
import { loadCustomVendorProfile } from './mediaUploadUtils';
import { generateCompanySlug, getCompanyPath } from './companySeo';

const USER_TO_STOREFRONT_ID: Record<string, string> = {
  'user-supplier-melissa': 'comp-melissa-mpcommodity',
  'user-supplier-catherine': 'comp-ethical-oils',
  'user-supplier-zac': 'comp-zac-importation-fadetech',
  'user-supplier-svetlana': 'comp-joy-bamboo-forest-farm',
  'user-supplier-randy': 'comp-middle-fox-llc',
  'user-supplier-mark': 'comp-atlantic-power-equip',
  'user-supplier-mark-johnson': 'comp-atlantic-power-equip',
  'user-supplier-emmanuel-reverse-energy': 'comp-reverse-energy-sa',
  'user-supplier-lars-blackstone-jade': 'comp-lars-barnhart-blackstone-jade'
};

const STOREFRONT_TO_USER_ID: Record<string, string> = Object.fromEntries(
  Object.entries(USER_TO_STOREFRONT_ID).map(([k, v]) => [v, k])
);

const PLACEHOLDER_EMAIL_RX = /^(?:placeholder|no-?reply|noreply|info@example|test@)/i;

/**
 * Resolves the canonical storefront companyId for any signed-in user
 * so dashboard actions, newly added products, and public storefront previews stay 100% aligned.
 */
export function resolveUserStorefrontId(user?: AuthUser | null): string {
  if (!user) return 'comp-melissa-mpcommodity';

  const uid = String(user.id || '').trim();
  const email = String(user.email || '').toLowerCase().trim();
  const companyName = String(user.companyName || '').toLowerCase().trim();

  if (uid && USER_TO_STOREFRONT_ID[uid]) {
    return USER_TO_STOREFRONT_ID[uid];
  }

  if (email.includes('ethicaloils') || email.includes('catherine.w@')) return 'comp-ethical-oils';
  if (email.includes('mpcommoditybroker')) return 'comp-melissa-mpcommodity';
  if (email.includes('midforkcap') || email.includes('randy@')) return 'comp-middle-fox-llc';
  if (email.includes('atlanticpowerequip') || email.includes('mjohnson@')) return 'comp-atlantic-power-equip';
  if (email.includes('joybambooforestfarm')) return 'comp-joy-bamboo-forest-farm';
  if (email.includes('fadetech') || email.includes('zac@')) return 'comp-zac-importation-fadetech';

  const detailedProfiles = getCatalogDetailedVendorProfiles();
  if (uid && detailedProfiles[uid]) {
    return uid;
  }

  const detailedMatch = Object.values(detailedProfiles).find(v => {
    const vEmail = String(v.contactEmail || '').toLowerCase().trim();
    const vCompany = String(v.companyName || '').toLowerCase().trim();
    return (email && vEmail === email) || (companyName && vCompany === companyName);
  });
  if (detailedMatch) return detailedMatch.id;

  const mockCompanyMatch = getCatalogCompanies().find(c => {
    const cEmail = String(c.contactEmail || '').toLowerCase().trim();
    const cCompany = String(c.companyName || '').toLowerCase().trim();
    return (
      (uid && c.ownerUid === uid) ||
      (uid && c.id === uid) ||
      (email && cEmail === email) ||
      (companyName && cCompany === companyName)
    );
  });
  if (mockCompanyMatch) return mockCompanyMatch.id;

  if (uid) {
    return uid.startsWith('comp-') ? uid : `comp-${uid}`;
  }
  return 'comp-default';
}

/**
 * Builds an editable, complete DetailedVendorProfile for the current user,
 * preferring any saved custom storefront edits in localStorage.
 */
export function buildVendorProfileForUser(
  user?: AuthUser | null,
  explicitCompanyId?: string
): DetailedVendorProfile {
  const storefrontId = explicitCompanyId || resolveUserStorefrontId(user);
  const customSaved = loadCustomVendorProfile(storefrontId);
  if (customSaved) {
    return customSaved;
  }

  const mockComp = getCatalogCompanies().find(
    c =>
      c.id === storefrontId ||
      (user?.email && c.contactEmail?.toLowerCase() === user.email.toLowerCase()) ||
      (user?.companyName && c.companyName?.toLowerCase() === user.companyName.toLowerCase())
  );

  const detailedProfiles = getCatalogDetailedVendorProfiles();
  const base = getCatalogDetailedVendorProfile(storefrontId, mockComp || {
    id: storefrontId,
    companyName: user?.companyName || (user?.name ? `${user.name} Enterprise` : 'My Trade Heaven Storefront'),
    country: user?.country || 'Global',
    contactPerson: user?.name || 'Trade Representative',
    contactEmail: user?.email || '',
    contactPhone: user?.phone || '',
    whatsapp: user?.phone || '',
    tier: (user?.tier as any) || 'GOLD'
  });

  if (!user) return base;

  return {
    ...base,
    id: base.id || storefrontId,
    companyName: detailedProfiles[storefrontId] ? base.companyName : (user.companyName || base.companyName),
    country: detailedProfiles[storefrontId] ? base.country : (user.country || base.country),
    contactPerson: detailedProfiles[storefrontId] ? base.contactPerson : (user.name || base.contactPerson),
    contactEmail: detailedProfiles[storefrontId] ? base.contactEmail : (user.email || base.contactEmail),
    contactPhone: detailedProfiles[storefrontId] ? base.contactPhone : (user.phone || base.contactPhone)
  };
}

/**
 * Determines whether a catalog product belongs to the given storefront/user.
 */
export function doesProductBelongToStorefront(
  product: Product | null | undefined,
  storefrontId: string,
  user?: AuthUser | null
): boolean {
  if (!product) return false;
  const pSuppId = String(product.supplierId || (product as any).supplier_id || '').trim();
  const pOwnerId = String(product.ownerId || (product as any).owner_id || '').trim();
  const sId = String(storefrontId || '').trim();
  const uId = String(user?.id || '').trim();

  const normId = (val: string) => val.toLowerCase().replace(/^comp-/, '').trim();

  if (pSuppId && sId && (pSuppId === sId || normId(pSuppId) === normId(sId))) return true;
  if (pSuppId && uId && (pSuppId === uId || normId(pSuppId) === normId(uId))) return true;
  if (pOwnerId && uId && (pOwnerId === uId || normId(pOwnerId) === normId(uId))) return true;
  if (pOwnerId && sId && (`comp-${pOwnerId}` === sId || normId(pOwnerId) === normId(sId))) return true;

  const userEmail = String(user?.email || '').toLowerCase().trim();
  const prodOwnerEmail = String(product.ownerEmail || (product as any).owner_email || '').toLowerCase().trim();
  const prodSupplierEmail = String(product.supplierEmail || (product as any).supplier_email || '').toLowerCase().trim();
  if (userEmail && (prodOwnerEmail === userEmail || prodSupplierEmail === userEmail)) {
    return true;
  }

  const userCompany = String(user?.companyName || '').toLowerCase().trim();
  const prodCompany = String(product.supplierName || (product as any).supplier_name || '').toLowerCase().trim();

  if (userCompany && prodCompany && (prodCompany === userCompany || (userCompany.length >= 6 && prodCompany.includes(userCompany.slice(0, 14))))) {
    return true;
  }
  if (userEmail && userEmail.includes('mpcommoditybroker') && product.id.includes('melissa')) {
    return true;
  }
  if (userEmail && (userEmail.includes('mjohnson') || userEmail.includes('atlanticpowerequip')) && product.id.includes('mj-')) {
    return true;
  }
  return false;
}

function stripSupplierIdPrefix(val: string): string {
  return String(val || '')
    .toLowerCase()
    .trim()
    .replace(/^(comp-|user-supplier-|user-|sup-)/, '');
}

function toDetailedVendorProfile(
  raw: any,
  detailedMap: Record<string, DetailedVendorProfile>,
  fallbackProducts: Product[] = []
): DetailedVendorProfile {
  const id = String(raw.id || '').trim();
  const mappedId = USER_TO_STOREFRONT_ID[id] || STOREFRONT_TO_USER_ID[id] || id;
  const customSaved = loadCustomVendorProfile(id) || loadCustomVendorProfile(mappedId);
  const detailed =
    detailedMap[id] ||
    detailedMap[mappedId] ||
    Object.values(detailedMap).find(
      (v) =>
        v &&
        (v.id === id ||
          v.id === mappedId ||
          generateCompanySlug(v.slug || v.companyName) ===
            generateCompanySlug(raw.slug || raw.companyName || raw.name))
    );

  const companyName = String(
    customSaved?.companyName ||
      detailed?.companyName ||
      raw.companyName ||
      raw.name ||
      id ||
      'Verified Supplier'
  ).trim();
  const slug = generateCompanySlug(
    customSaved?.slug || detailed?.slug || raw.slug || companyName,
    id
  );
  const emailRaw = String(
    customSaved?.contactEmail || detailed?.contactEmail || raw.contactEmail || raw.email || ''
  ).trim();
  const hasRealEmail =
    /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(emailRaw) && !PLACEHOLDER_EMAIL_RX.test(emailRaw);

  const matchedProd = fallbackProducts.find(
    (p) =>
      p &&
      (p.supplierId === id ||
        p.supplierId === mappedId ||
        generateCompanySlug(p.supplierName || '') === slug)
  );

  return {
    ...(detailed || {}),
    ...(raw as Partial<DetailedVendorProfile>),
    ...(customSaved || {}),
    id: id || detailed?.id || mappedId,
    slug,
    companyName,
    primaryCategory:
      customSaved?.primaryCategory ||
      detailed?.primaryCategory ||
      raw.primaryCategory ||
      (Array.isArray(raw.categories) && raw.categories[0]) ||
      matchedProd?.category ||
      raw.businessType ||
      'B2B Wholesale',
    country: customSaved?.country || detailed?.country || raw.country || 'Global',
    city: customSaved?.city || detailed?.city || raw.city || '',
    address: customSaved?.address || detailed?.address || raw.address || '',
    establishedYear: customSaved?.establishedYear || detailed?.establishedYear || raw.establishedYear || 2020,
    businessType: customSaved?.businessType || detailed?.businessType || raw.businessType || 'Trading Company',
    tier: customSaved?.tier || detailed?.tier || raw.tier || 'GOLD',
    isVerifiedKYC: Boolean(
      customSaved?.isVerifiedKYC ?? detailed?.isVerifiedKYC ?? raw.isVerifiedKYC ?? true
    ),
    trustScore: Number(customSaved?.trustScore || detailed?.trustScore || raw.trustScore || 94),
    responseRate: customSaved?.responseRate || detailed?.responseRate || raw.responseRate || '98%',
    avgResponseTime: customSaved?.avgResponseTime || detailed?.avgResponseTime || raw.avgResponseTime || '< 2 hours',
    totalEmployees: customSaved?.totalEmployees || detailed?.totalEmployees || raw.totalEmployees || '10 - 50',
    annualRevenueUsd: customSaved?.annualRevenueUsd || detailed?.annualRevenueUsd || raw.annualRevenueUsd || '$10M - $50M',
    logoUrl: customSaved?.logoUrl || detailed?.logoUrl || raw.logoUrl || raw.avatarUrl || '',
    bannerUrl: customSaved?.bannerUrl || detailed?.bannerUrl || raw.bannerUrl || '',
    description:
      customSaved?.description ||
      detailed?.description ||
      raw.description ||
      `${companyName} is a verified B2B supplier and wholesale exporter on Trade Heaven.`,
    contactPerson:
      customSaved?.contactPerson || detailed?.contactPerson || raw.contactPerson || raw.name || 'Export Trade Desk',
    contactEmail: emailRaw,
    contactPhone: customSaved?.contactPhone || detailed?.contactPhone || raw.contactPhone || raw.phone || '',
    isContactMasked:
      typeof customSaved?.isContactMasked === 'boolean'
        ? customSaved.isContactMasked
        : typeof detailed?.isContactMasked === 'boolean'
          ? detailed.isContactMasked
          : !hasRealEmail,
    tradeAssuranceLimitUsd: Number(
      customSaved?.tradeAssuranceLimitUsd ||
        detailed?.tradeAssuranceLimitUsd ||
        raw.tradeAssuranceLimitUsd ||
        250000
    ),
    completedOrdersCount: Number(
      customSaved?.completedOrdersCount || detailed?.completedOrdersCount || raw.completedOrdersCount || 24
    ),
  } as DetailedVendorProfile;
}

/**
 * Resolves ANY supplier/company by ID, user-supplier ID, legacy alias, company slug,
 * or company name across all catalog, registered user, live discovered, and product sources.
 */
export function resolveCompanyForStorefront(
  idOrSlug?: string | null,
  extraProducts: Product[] = []
): DetailedVendorProfile | null {
  const rawQuery = String(idOrSlug || '').trim();
  if (!rawQuery) return null;

  const queryLower = rawQuery.toLowerCase();
  const querySlug = generateCompanySlug(rawQuery);
  const queryNorm = stripSupplierIdPrefix(rawQuery);
  const mappedAliasId = USER_TO_STOREFRONT_ID[rawQuery] || STOREFRONT_TO_USER_ID[rawQuery] || '';

  const detailedMap = getCatalogDetailedVendorProfiles();
  const detailedList = Object.values(detailedMap || {});
  const allCatalogCompanies = getCatalogCompanies();
  let registeredAndUserCompanies: CompanyProfile[] = [];
  try {
    registeredAndUserCompanies = getAllSuppliersWithUsers() || [];
  } catch {
    registeredAndUserCompanies = [];
  }
  let liveSuppliers: CompanyProfile[] = [];
  try {
    liveSuppliers = getSavedLiveSuppliers() || [];
  } catch {
    liveSuppliers = [];
  }

  let savedLiveProducts: Product[] = [];
  try {
    savedLiveProducts = getSavedLiveProducts() || [];
  } catch {
    savedLiveProducts = [];
  }
  const allProds = [...extraProducts, ...getCatalogProducts(), ...savedLiveProducts];

  // Combine in priority order so richest user/catalog record wins on exact match
  const candidates: any[] = [
    ...registeredAndUserCompanies,
    ...allCatalogCompanies,
    ...detailedList,
    ...liveSuppliers,
    {
      id: 'comp-zac-importation-fadetech',
      ownerUid: 'user-supplier-zac',
      slug: 'importation-fade-tech',
      companyName: 'IMPORTATION FADE-TECH',
      country: 'Australia',
      businessType: 'Importer / Exporter',
      primaryCategory: 'Industrial & Commodity Wholesale',
      tier: 'FREE',
      isVerifiedKYC: false,
      trustScore: 86,
      contactPerson: 'Zachary Aldin',
      contactEmail: 'zac@otec.ltd',
    },
  ];

  // 1. Direct ID / ownerUid / mapped alias match
  const directMatch = candidates.find((c) => {
    if (!c) return false;
    const cid = String(c.id || '').trim();
    const cidLower = cid.toLowerCase();
    const ownerLower = String(c.ownerUid || '').toLowerCase().trim();
    return (
      cid === rawQuery ||
      cidLower === queryLower ||
      (mappedAliasId && (cid === mappedAliasId || cidLower === mappedAliasId.toLowerCase())) ||
      (ownerLower && ownerLower === queryLower)
    );
  });
  if (directMatch) {
    return toDetailedVendorProfile(directMatch, detailedMap, allProds);
  }

  // 2. Exact canonical slug match (e.g. "reverse-energy-pty-ltd-bongani-mbele")
  const exactSlugMatch = candidates.find((c) => {
    if (!c) return false;
    const cSlug = generateCompanySlug(c.slug || c.companyName || c.name || c.id);
    return cSlug === queryLower || cSlug === querySlug;
  });
  if (exactSlugMatch) {
    return toDetailedVendorProfile(exactSlugMatch, detailedMap, allProds);
  }

  // 3. Normalized ID / prefix-stripped or partial company slug match
  const fuzzyMatch = candidates.find((c) => {
    if (!c) return false;
    const cidNorm = stripSupplierIdPrefix(String(c.id || ''));
    const cSlug = generateCompanySlug(c.slug || c.companyName || c.name || c.id);
    if (queryNorm && cidNorm && queryNorm === cidNorm) return true;
    if (querySlug.length >= 4 && (cSlug.includes(querySlug) || querySlug.includes(cSlug))) {
      return true;
    }
    return false;
  });
  if (fuzzyMatch) {
    return toDetailedVendorProfile(fuzzyMatch, detailedMap, allProds);
  }

  // 4. Fallback via any matching product's supplier metadata
  const matchedProd = allProds.find((p) => {
    if (!p) return false;
    const psid = String(p.supplierId || '').trim();
    const pSlug = generateCompanySlug(p.supplierName || '');
    return (
      psid === rawQuery ||
      psid.toLowerCase() === queryLower ||
      (mappedAliasId && psid === mappedAliasId) ||
      (pSlug && (pSlug === queryLower || pSlug === querySlug))
    );
  });

  if (matchedProd) {
    return toDetailedVendorProfile(
      {
        id: matchedProd.supplierId || rawQuery,
        slug: generateCompanySlug(matchedProd.supplierName || rawQuery),
        companyName: matchedProd.supplierName || 'Verified Supplier',
        primaryCategory: matchedProd.category,
        country: matchedProd.supplierCountry || 'Global',
        city: '',
        tier: matchedProd.supplierTier || 'GOLD',
        trustScore: matchedProd.supplierTrustScore || 95,
        contactEmail: matchedProd.supplierEmail || '',
      },
      detailedMap,
      allProds
    );
  }

  return null;
}

export function getPublicStorefrontUrl(storefrontId: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://tradeheaven.net';
  const normalizedId = String(storefrontId || '').trim();
  const resolved = resolveCompanyForStorefront(normalizedId);
  if (resolved) {
    return `${origin}${getCompanyPath({ id: resolved.id, slug: resolved.slug, companyName: resolved.companyName })}`;
  }
  return `${origin}${getCompanyPath({ id: normalizedId, companyName: normalizedId })}`;
}
