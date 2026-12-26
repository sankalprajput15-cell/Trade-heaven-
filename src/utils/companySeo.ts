import type { CompanyProfile, DetailedVendorProfile, Product } from '../types';
import { CANONICAL_TRADEHEAVEN_ORIGIN, toCanonicalTradeHeavenAssetUrl } from './tradeHeavenUrl';

/**
 * Generates a clean, exact-match, URL-safe slug from a company name.
 * Example: "ABC Global Exports Ltd" -> "abc-global-exports-ltd"
 */
export function generateCompanySlug(rawName?: string | null, fallbackId?: string | null): string {
  const cleaned = String(rawName || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120)
    .replace(/-+$/g, '');

  if (cleaned.length >= 2) {
    return cleaned;
  }
  const fb = String(fallbackId || 'verified-supplier')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return fb || 'verified-supplier';
}

export interface CompanySeoInput {
  id: string;
  slug?: string;
  companyName: string;
  country?: string;
  city?: string;
  address?: string;
  description?: string;
  businessType?: string;
  primaryCategory?: string;
  categories?: string[];
  logoUrl?: string;
  bannerUrl?: string;
  contactEmail?: string;
  contactPhone?: string;
  isContactMasked?: boolean;
  updatedAt?: string;
  kycVerificationDate?: string;
}

/**
 * Resolves the canonical clean URL path for a company profile: `/company/[slug]`
 */
export function getCompanyPath(
  company: Pick<CompanySeoInput, 'id' | 'companyName' | 'slug'> | null | undefined
): string {
  if (!company) return '/suppliers';
  const slug = company.slug
    ? generateCompanySlug(company.slug, company.id)
    : generateCompanySlug(company.companyName, company.id);
  return `/company/${slug}`;
}

/**
 * Resolves the canonical absolute URL for a company profile: `https://tradeheaven.net/company/[slug]`
 */
export function getCanonicalCompanyUrl(
  company: Pick<CompanySeoInput, 'id' | 'companyName' | 'slug'> | null | undefined
): string {
  return `${CANONICAL_TRADEHEAVEN_ORIGIN}${getCompanyPath(company)}`;
}

/**
 * Determines a company's primary category from explicit metadata or linked product catalog.
 */
export function resolveCompanyPrimaryCategory(
  company: CompanySeoInput,
  products?: Product[]
): string {
  if (company.primaryCategory && company.primaryCategory.trim()) {
    return company.primaryCategory.trim();
  }
  if (Array.isArray(company.categories) && company.categories.length > 0 && company.categories[0]?.trim()) {
    return company.categories[0].trim();
  }
  if (Array.isArray(products) && products.length > 0) {
    const cid = String(company.id || '').toLowerCase();
    const cname = String(company.companyName || '').toLowerCase().trim();
    const matched = products.find(
      (p) =>
        (cid && String(p.supplierId || '').toLowerCase() === cid) ||
        (cname && cname.length > 2 && String(p.supplierName || '').toLowerCase().trim() === cname)
    );
    if (matched?.category && matched.category.trim()) {
      return matched.category.trim();
    }
  }
  if (company.businessType && company.businessType.trim()) {
    return company.businessType.trim();
  }
  return 'B2B Wholesale';
}

function isSafeHttpUrl(url?: string | null): boolean {
  if (!url) return false;
  const trimmed = String(url).trim();
  return /^https?:\/\//i.test(trimmed) || trimmed.startsWith('/');
}

/**
 * Exact-match Directory Authority SEO metadata formula for `/company/[slug]` pages.
 */
export function buildCompanySeoMetadata(
  company: CompanySeoInput,
  products?: Product[]
): {
  slug: string;
  title: string;
  description: string;
  canonicalUrl: string;
  ogTitle: string;
  ogDescription: string;
  ogUrl: string;
  ogImage: string;
  keywords: string;
  primaryCategory: string;
} {
  const companyName = String(company.companyName || 'Verified Global Supplier').trim();
  const country = String(company.country || 'Global').trim();
  const primaryCategory = resolveCompanyPrimaryCategory(company, products);
  const slug = company.slug
    ? generateCompanySlug(company.slug, company.id)
    : generateCompanySlug(companyName, company.id);
  const canonicalUrl = `${CANONICAL_TRADEHEAVEN_ORIGIN}/company/${slug}`;

  const title = `${companyName} - Verified Supplier & Exporter in ${country} | Trade Heaven`;
  const description = `Contact ${companyName}, a verified ${primaryCategory} supplier from ${country} on Trade Heaven. View product catalog, export details, and send direct RFQs.`;

  const rawImg = company.logoUrl || company.bannerUrl || '';
  const ogImage =
    rawImg && isSafeHttpUrl(rawImg)
      ? toCanonicalTradeHeavenAssetUrl(rawImg)
      : `${CANONICAL_TRADEHEAVEN_ORIGIN}/og-image.png`;

  const keywords = [
    companyName,
    `${companyName} ${country}`,
    `${companyName} supplier`,
    `${companyName} exporter`,
    `verified ${primaryCategory} supplier`,
    `${primaryCategory} exporter ${country}`,
    'Trade Heaven'
  ].join(', ');

  return {
    slug,
    title,
    description,
    canonicalUrl,
    ogTitle: title,
    ogDescription: description,
    ogUrl: canonicalUrl,
    ogImage,
    keywords,
    primaryCategory
  };
}

/**
 * Builds 2026 Google-compliant JSON-LD structured data for `/company/[slug]`.
 * Includes strictly visible `Organization` and `BreadcrumbList` schemas.
 * Explicitly excludes deprecated FAQPage and HowTo schemas.
 */
export function buildCompanyJsonLd(
  company: CompanySeoInput,
  products?: Product[]
): Record<string, any> {
  const meta = buildCompanySeoMetadata(company, products);
  const companyName = String(company.companyName || 'Verified Global Supplier').trim();
  const country = String(company.country || 'Global').trim();
  const city = String(company.city || '').trim();
  const description =
    company.description && company.description.trim()
      ? company.description.trim().slice(0, 320)
      : meta.description;

  const orgNode: Record<string, any> = {
    '@type': 'Organization',
    '@id': `${meta.canonicalUrl}#organization`,
    name: companyName,
    url: meta.canonicalUrl,
    description
  };

  if (company.logoUrl && isSafeHttpUrl(company.logoUrl) && !/\.mock/i.test(company.logoUrl)) {
    orgNode.logo = toCanonicalTradeHeavenAssetUrl(company.logoUrl);
  }

  const addressNode: Record<string, any> = {
    '@type': 'PostalAddress',
    addressCountry: country
  };
  if (city) {
    addressNode.addressLocality = city;
  }
  orgNode.address = addressNode;

  const contactPoint: Record<string, any> = {
    '@type': 'ContactPoint',
    contactType: 'sales',
    areaServed: 'Worldwide',
    url: meta.canonicalUrl
  };
  if (
    !company.isContactMasked &&
    company.contactPhone &&
    !/mock|example|555-01/i.test(company.contactPhone)
  ) {
    contactPoint.telephone = company.contactPhone.trim();
  }
  if (
    !company.isContactMasked &&
    company.contactEmail &&
    !/mock|example\.com/i.test(company.contactEmail) &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(company.contactEmail.trim())
  ) {
    contactPoint.email = company.contactEmail.trim();
  }
  orgNode.contactPoint = [contactPoint];

  const breadcrumbItems: Array<Record<string, any>> = [
    {
      '@type': 'ListItem',
      position: 1,
      name: 'Home',
      item: `${CANONICAL_TRADEHEAVEN_ORIGIN}/`
    },
    {
      '@type': 'ListItem',
      position: 2,
      name: 'Suppliers',
      item: `${CANONICAL_TRADEHEAVEN_ORIGIN}/suppliers`
    }
  ];

  const middleLabel =
    meta.primaryCategory && meta.primaryCategory !== 'B2B Wholesale'
      ? meta.primaryCategory
      : country;
  const middleUrl =
    meta.primaryCategory && meta.primaryCategory !== 'B2B Wholesale'
      ? `${CANONICAL_TRADEHEAVEN_ORIGIN}/shop?category=${encodeURIComponent(meta.primaryCategory)}`
      : `${CANONICAL_TRADEHEAVEN_ORIGIN}/corridors`;

  breadcrumbItems.push({
    '@type': 'ListItem',
    position: 3,
    name: middleLabel,
    item: middleUrl
  });
  breadcrumbItems.push({
    '@type': 'ListItem',
    position: 4,
    name: companyName,
    item: meta.canonicalUrl
  });

  return {
    '@context': 'https://schema.org',
    '@graph': [
      orgNode,
      {
        '@type': 'BreadcrumbList',
        itemListElement: breadcrumbItems
      }
    ]
  };
}

/**
 * Finds related verified suppliers in the same primary category for internal crawl discovery.
 */
export function findRelatedCompaniesByCategory(
  currentCompany: CompanySeoInput | DetailedVendorProfile,
  allCompanies: Array<CompanyProfile | CompanySeoInput>,
  products: Product[] = [],
  limit = 6
): Array<CompanyProfile & { slug: string; primaryCategory: string }> {
  const currentId = String(currentCompany.id || '').toLowerCase();
  const currentSlug = generateCompanySlug(currentCompany.companyName, currentCompany.id);
  const targetCategory = resolveCompanyPrimaryCategory(currentCompany, products).toLowerCase();
  const targetCountry = String(currentCompany.country || '').toLowerCase().trim();

  const seenSlugs = new Set<string>([currentSlug]);
  const scored: Array<{
    company: CompanyProfile & { slug: string; primaryCategory: string };
    score: number;
  }> = [];

  for (const c of allCompanies) {
    if (!c || !c.companyName) continue;
    const cid = String(c.id || '').toLowerCase();
    if (cid === currentId) continue;
    if ((c as CompanyProfile).status === 'SUSPENDED') continue;
    const slug = (c as CompanyProfile).slug
      ? generateCompanySlug((c as CompanyProfile).slug, c.id)
      : generateCompanySlug(c.companyName, c.id);
    if (seenSlugs.has(slug)) continue;
    seenSlugs.add(slug);

    const cat = resolveCompanyPrimaryCategory(c as CompanySeoInput, products);
    const catLower = cat.toLowerCase();
    let score = 0;

    if (targetCategory && catLower === targetCategory) {
      score += 100;
    } else if (
      targetCategory &&
      (catLower.includes(targetCategory.split(' ')[0]) ||
        targetCategory.includes(catLower.split(' ')[0]))
    ) {
      score += 50;
    }

    if (targetCountry && String(c.country || '').toLowerCase().trim() === targetCountry) {
      score += 20;
    }

    if ((c as CompanyProfile).isVerifiedKYC) score += 10;
    if ((c as CompanyProfile).tier === 'VIP' || (c as CompanyProfile).tier === 'PLATINUM') score += 8;
    else if ((c as CompanyProfile).tier === 'GOLD') score += 5;

    scored.push({
      company: {
        ...(c as CompanyProfile),
        slug,
        primaryCategory: cat
      },
      score
    });
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((s) => s.company);
}
