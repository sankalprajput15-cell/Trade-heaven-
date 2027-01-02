import type {
  Product,
  RfqRequirement,
  CompanyProfile,
  DetailedBuyerProfile,
  SupplierQuote,
  BankAccountDetails,
  DetailedVendorProfile
} from '../types';
import type { B2BTradeMetric } from './b2bTradeMetrics';
import { sanitizeProductForB2B, sanitizeRfqForB2B, sanitizeCompanyForB2B } from '../utils/b2bTradeSanitizer';
import { isSyntheticOrMismatchedCatalogEntry } from '../utils/catalogIntegrity';
import { isAdminSamplePreview, filterPublicReal, filterPublicTiered } from '../utils/publicVisibility';
import { getShowcaseProducts, getShowcaseRfqs, getCachedPublicDemandRfqs, refreshPublicDemandInBackground } from './tieredDisplay';

import {
  HOMEPAGE_SEED_PRODUCTS,
  HOMEPAGE_SEED_RFQS,
  HOMEPAGE_SEED_COMPANIES,
  HOMEPAGE_SEED_BUYERS,
  HOMEPAGE_SEED_QUOTES,
  HOMEPAGE_SEED_BANK_ACCOUNTS,
  HOMEPAGE_SEED_TRADE_METRICS
} from './homepageSeedData';

export const FULL_CATALOG_LOADED_EVENT = 'tradeheaven:full-catalog-loaded';

interface FullCatalogStore {
  loaded: boolean;
  products: Product[];
  rfqs: RfqRequirement[];
  companies: CompanyProfile[];
  buyers: DetailedBuyerProfile[];
  quotes: SupplierQuote[];
  bankAccounts: BankAccountDetails[];
  tradeMetrics: B2BTradeMetric[];
  detailedVendorProfiles: Record<string, DetailedVendorProfile>;
  getDetailedVendorProfileFn: ((companyId: string, fallbackCompany?: any) => DetailedVendorProfile) | null;
  normalizedDb: {
    suppliers: any[];
    buyers_rfqs: any[];
    service_providers: any[];
    [key: string]: any;
  };
}

const markSampleProduct = (p: Product): Product =>
  sanitizeProductForB2B({ ...p, provenance: 'ai_generated_sample', isSample: true, previewOnly: true } as Product);
const markSampleCompany = (c: CompanyProfile): CompanyProfile =>
  sanitizeCompanyForB2B({ ...c, provenance: 'ai_generated_sample', isSample: true, previewOnly: true } as CompanyProfile);

const ADMIN_PREVIEW = isAdminSamplePreview();
const store: FullCatalogStore = {
  loaded: false,
  products: ADMIN_PREVIEW ? HOMEPAGE_SEED_PRODUCTS.filter(p => !isSyntheticOrMismatchedCatalogEntry(p)).map(markSampleProduct) : getShowcaseProducts(),
  rfqs: ADMIN_PREVIEW ? HOMEPAGE_SEED_RFQS.filter(r => !isSyntheticOrMismatchedCatalogEntry(r)).map(r => sanitizeRfqForB2B(r)) : [...getCachedPublicDemandRfqs(), ...getShowcaseRfqs()],
  companies: ADMIN_PREVIEW ? HOMEPAGE_SEED_COMPANIES.filter(c => !isSyntheticOrMismatchedCatalogEntry(c)).map(markSampleCompany) : [],
  buyers: ADMIN_PREVIEW ? HOMEPAGE_SEED_BUYERS.filter(b => !isSyntheticOrMismatchedCatalogEntry(b)) : [],
  quotes: ADMIN_PREVIEW ? HOMEPAGE_SEED_QUOTES : [],
  bankAccounts: ADMIN_PREVIEW ? HOMEPAGE_SEED_BANK_ACCOUNTS : [],
  tradeMetrics: ADMIN_PREVIEW ? HOMEPAGE_SEED_TRADE_METRICS : [],
  detailedVendorProfiles: {},
  getDetailedVendorProfileFn: null,
  normalizedDb: {
    suppliers: [],
    buyers_rfqs: [],
    service_providers: []
  }
};

let loadPromise: Promise<FullCatalogStore> | null = null;
const listeners = new Set<() => void>();

export function isFullCatalogLoaded(): boolean {
  return store.loaded;
}

export function getCatalogProducts(): Product[] {
  return filterPublicTiered(store.products);
}

export function getCatalogRfqs(): RfqRequirement[] {
  return filterPublicTiered(store.rfqs);
}

export function getCatalogCompanies(): CompanyProfile[] {
  return filterPublicReal(store.companies);
}

export function getCatalogBuyers(): DetailedBuyerProfile[] {
  return filterPublicReal(store.buyers);
}

export function getCatalogQuotes(): SupplierQuote[] {
  return store.quotes;
}

export function getCatalogBankAccounts(): BankAccountDetails[] {
  return store.bankAccounts;
}

export function getCatalogTradeMetrics(): B2BTradeMetric[] {
  return store.tradeMetrics;
}

export function getCatalogDetailedVendorProfiles(): Record<string, DetailedVendorProfile> {
  return store.detailedVendorProfiles;
}

export function getCatalogDetailedVendorProfile(companyId: string, fallbackCompany?: any): DetailedVendorProfile {
  if (store.getDetailedVendorProfileFn) {
    return store.getDetailedVendorProfileFn(companyId, fallbackCompany);
  }
  const existing = store.detailedVendorProfiles[companyId];
  if (existing) return sanitizeCompanyForB2B(existing);
  const fallback = sanitizeCompanyForB2B(fallbackCompany || store.companies.find(c => c.id === companyId) || {});
  return {
    id: companyId,
    companyName: fallback.companyName || 'Supplier',
    legalRegistrationNumber: fallback.legalRegistrationNumber || '',
    country: fallback.country || 'Global',
    city: fallback.city || 'Trade Hub',
    address: fallback.address || 'International Export Zone',
    establishedYear: fallback.establishedYear || 0,
    employeeCount: fallback.employeeCount || '',
    annualExportVolume: fallback.annualExportVolume || '',
    tier: fallback.tier || 'FREE',
    verificationStatus: fallback.verificationStatus || 'UNVERIFIED',
    trustScore: fallback.trustScore || 0,
    responseRate: fallback.responseRate || 0,
    avgResponseTime: fallback.avgResponseTime || '',
    onTimeDeliveryRate: fallback.onTimeDeliveryRate || 0,
    mainCategories: fallback.mainCategories || ['Industrial & Wholesale'],
    certifications: fallback.certifications || [],
    contactPerson: fallback.contactPerson || '',
    contactEmail: fallback.contactEmail || '',
    contactPhone: fallback.contactPhone || '',
    tagline: fallback.tagline || '',
    aboutOverview: fallback.aboutOverview || '',
    logoUrl: fallback.logoUrl,
    bannerUrl: fallback.bannerUrl,
    factoryProfile: {
      factorySizeSqm: '12,000+ sqm',
      productionLines: 8,
      annualOutputValue: '$25M+ USD',
      qaQcInspectors: 18,
      rAndDEngineers: 12,
      oemOdmSupported: true,
      exportPorts: ['Major International Seaports']
    },
    tradeCapabilities: {
      acceptedDeliveryTerms: ['FOB', 'CIF', 'EXW', 'DDP'],
      acceptedPaymentCurrency: ['USD', 'EUR', 'GBP'],
      acceptedPaymentType: ['T/T', 'L/C', 'SWIFT MT103'],
      languagesSpoken: ['English'],
      exportMarkets: [
        { region: 'North America', percentage: 35 },
        { region: 'Europe', percentage: 35 },
        { region: 'Asia & Middle East', percentage: 30 }
      ]
    },
    featuredProducts: [],
    certificationsDetailed: []
  } as unknown as DetailedVendorProfile;
}

export function getCatalogNormalizedDb() {
  return store.normalizedDb;
}

export function upsertCatalogCompany(comp: CompanyProfile): void {
  if (!comp?.id) return;
  const cleanComp = sanitizeCompanyForB2B(comp);
  const idx = store.companies.findIndex(c => c.id === cleanComp.id);
  if (idx >= 0) {
    store.companies[idx] = { ...store.companies[idx], ...cleanComp };
  } else {
    store.companies.unshift(cleanComp);
  }
}

export function subscribeFullCatalogLoaded(cb: () => void): () => void {
  if (store.loaded) {
    cb();
    return () => {};
  }
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export async function loadFullCatalogData(): Promise<FullCatalogStore> {
  if (!isAdminSamplePreview()) { store.loaded = true; refreshPublicDemandInBackground(); return store; }
  if (store.loaded) return store;
  if (loadPromise) return loadPromise;

  loadPromise = Promise.all([
    import('./mockData'),
    import('./detailedVendorProfiles')
  ])
    .then(([mockMod, vendorMod]) => {
      // Preserve any custom companies inserted prior to hydration
      const extraCompanies = store.companies.filter(
        c => !mockMod.MOCK_COMPANIES.some(mc => mc.id === c.id)
      );
      store.products = mockMod.MOCK_PRODUCTS
        .filter(p => !isSyntheticOrMismatchedCatalogEntry(p))
        .map(markSampleProduct);
      store.rfqs = mockMod.MOCK_RFQS
        .filter(r => !isSyntheticOrMismatchedCatalogEntry(r))
        .map(r => sanitizeRfqForB2B(r));
      store.companies = [
        ...extraCompanies,
        ...mockMod.MOCK_COMPANIES
          .filter(c => !isSyntheticOrMismatchedCatalogEntry(c))
          .map(markSampleCompany)
      ];
      store.buyers = mockMod.MOCK_BUYER_PROFILES.filter(b => !isSyntheticOrMismatchedCatalogEntry(b));
      store.quotes = mockMod.MOCK_QUOTES;
      store.bankAccounts = mockMod.MOCK_BANK_ACCOUNTS;
      store.tradeMetrics = mockMod.GLOBAL_B2B_TRADE_METRICS || [];
      store.normalizedDb = (mockMod as any).NORMALIZED_B2B_DATABASE || store.normalizedDb;
      store.detailedVendorProfiles = vendorMod.DETAILED_VENDOR_PROFILES || {};
      store.getDetailedVendorProfileFn = vendorMod.getDetailedVendorProfile || null;
      store.loaded = true;

      listeners.forEach(fn => {
        try {
          fn();
        } catch {}
      });
      listeners.clear();

      if (typeof window !== 'undefined') {
        try {
          window.dispatchEvent(new CustomEvent(FULL_CATALOG_LOADED_EVENT));
        } catch {}
      }

      return store;
    })
    .catch((err) => {
      loadPromise = null;
      console.warn('[catalogLoader] Deferred full catalog load failed:', err);
      return store;
    });

  return loadPromise;
}
