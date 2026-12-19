import { AuthUser, DetailedVendorProfile, Product } from '../types';
import {
  getCatalogCompanies,
  getCatalogDetailedVendorProfiles,
  getCatalogDetailedVendorProfile
} from '../data/catalogLoader';
import { loadCustomVendorProfile } from './mediaUploadUtils';

const USER_TO_STOREFRONT_ID: Record<string, string> = {
  'user-supplier-melissa': 'comp-melissa-mpcommodity',
  'user-supplier-catherine': 'comp-ethical-oils',
  'user-supplier-zac': 'comp-zac-importation-fadetech',
  'user-supplier-svetlana': 'comp-joy-bamboo-forest-farm',
  'user-supplier-randy': 'comp-middle-fox-llc',
  'user-supplier-mark': 'comp-atlantic-power-equip',
  'user-supplier-afreh-yaw': 'comp-afreh-group-limited'
};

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

export function getPublicStorefrontUrl(storefrontId: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://tradeheaven.net';
  return `${origin}/?view=VENDOR_PROFILE&supplier=${encodeURIComponent(storefrontId)}`;
}
