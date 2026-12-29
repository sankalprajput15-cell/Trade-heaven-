import React, { useEffect, useState } from 'react';
import { ActiveView, Product, RfqRequirement } from '../../types';
import { SEO } from './SEO';
import { PageHead, HOME_ORGANIZATION_AND_WEBSITE_JSONLD } from './PageHead';
import { TRADE_ASSURANCE_FAQ_JSONLD } from '../../data/tradeAssuranceFaqJsonLd';
import { VERIFICATION_STANDARDS_JSONLD } from '../services/VerificationStandardsPage';
import { CORRIDORS_FAQ_JSONLD } from '../services/CorridorsHubPage';
import {
  US_WHOLESALE_CATEGORIES,
  buildUsWholesaleArticleJsonLd,
} from '../services/UsWholesaleHubPage';
import { DEMO_B2B_BLOG_POSTS } from '../../data/b2bBlogDemoData';
import { useSiteContent } from '../../context/SiteContentContext';
import { toCanonicalTradeHeavenAssetUrl } from '../../utils/tradeHeavenUrl';
import { getCatalogCompanies, getCatalogDetailedVendorProfiles } from '../../data/catalogLoader';
import { buildCompanyJsonLd, buildCompanySeoMetadata } from '../../utils/companySeo';
import { fitSeoTitle } from '../../utils/socialLinks';
import { resolveSupplierId } from '../../utils/customLinkService';
import {
  COMBINED_EN590_HUB_PATH,
  findCommodityHubByPath,
  isCombinedEn590HubPath,
  stripBreadcrumbFromJsonLd,
} from '../../utils/seoHelpers';

interface SEOManagerProps {
  activeView: ActiveView | string;
  selectedProduct?: Product | null;
  products?: Product[];
  selectedRfq?: RfqRequirement | null;
  rfqs?: RfqRequirement[];
  selectedBlogSlug?: string | null;
  selectedWholesaleSlug?: string | null;
  storefrontCompanyId?: string | null;
  selectedCategory?: string | null;
}

export const SEOManager: React.FC<SEOManagerProps> = ({
  activeView,
  selectedProduct,
  products,
  selectedRfq,
  rfqs,
  selectedBlogSlug,
  selectedWholesaleSlug,
  storefrontCompanyId,
  selectedCategory,
}) => {
  const { siteContent } = useSiteContent();
  const [autoSeoMod, setAutoSeoMod] = useState<typeof import('../../services/autoSeoEngine').autoSeoEngine | null>(null);
  const [fetchedCompany, setFetchedCompany] = useState<any | null>(null);
  const [fetchedProduct, setFetchedProduct] = useState<any | null>(null);
  const [fetchedRfq, setFetchedRfq] = useState<any | null>(null);

  const cleanPathname = typeof window !== 'undefined' ? window.location.pathname.replace(/\/+$/, '') || '/' : '/';
  const productSlugMatch = typeof window !== 'undefined' ? window.location.pathname.match(/^\/product\/([^/]+)\/?$/i) : null;
  const rfqSlugOrCatMatch = typeof window !== 'undefined' ? window.location.pathname.match(/^\/rfq\/([^/]+)\/?$/i) : null;
  const isProgrammaticHubPath =
    typeof window !== 'undefined' &&
    /^\/(?:suppliers\/[^/]+\/[^/]+|rfq\/[^/]+\/[^/]+|category\/[^/]+)\/?$/i.test(window.location.pathname);

  useEffect(() => {
    if (!productSlugMatch?.[1]) {
      setFetchedProduct(null);
      return;
    }
    let cancelled = false;
    const slug = decodeURIComponent(productSlugMatch[1]);
    fetch(`/api/v1/public/products/${encodeURIComponent(slug)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!cancelled && json?.success && json.product) setFetchedProduct(json.product);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [productSlugMatch?.[1]]);

  useEffect(() => {
    if (!rfqSlugOrCatMatch?.[1]) {
      setFetchedRfq(null);
      return;
    }
    let cancelled = false;
    const ref = decodeURIComponent(rfqSlugOrCatMatch[1]);
    fetch(`/api/v1/public/rfqs/${encodeURIComponent(ref)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!cancelled && json?.success && json.rfq) setFetchedRfq(json.rfq);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [rfqSlugOrCatMatch?.[1]]);

  // Remove static pre-hydration SEO tags once Helmet mounts so search engines see single canonical tags
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.querySelectorAll('[data-th-static-seo="true"]').forEach(el => {
        try {
          el.remove();
        } catch {}
      });
    }
  }, []);

  // Lazy-load Auto-SEO engine post-paint so countriesData/rfqMarketDemand stay out of initial boot bundle
  useEffect(() => {
    let cancelled = false;
    const isHomepage = activeView === 'HOMEPAGE' || activeView === 'MARKETPLACE_HOME';
    const delayMs = isHomepage && !selectedProduct ? 1800 : 120;
    const timer = setTimeout(() => {
      import('../../services/autoSeoEngine')
        .then((mod) => {
          if (!cancelled && mod?.autoSeoEngine) {
            setAutoSeoMod(mod.autoSeoEngine);
          }
        })
        .catch(() => {});
    }, delayMs);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [activeView, selectedProduct]);

  // Automatically register catalog with Auto-SEO Engine once loaded
  useEffect(() => {
    if (autoSeoMod && products && products.length > 0) {
      autoSeoMod.registerCatalogForAutonomousSeo(products);
    }
  }, [autoSeoMod, products]);

  // Detect whether current route is a /company/[slug], /company/[slug]/products, or /verify/[slug] page
  const activeCompanySlugMatch =
    typeof window !== 'undefined' ? window.location.pathname.match(/^\/company\/([^/]+)(?:\/products)?\/?$/i) : null;
  const activeVerifySlugMatch =
    typeof window !== 'undefined' ? window.location.pathname.match(/^\/verify\/([^/]+)\/?$/i) : null;
  const isCompanyProductsSubroute =
    typeof window !== 'undefined' ? /^\/company\/[^/]+\/products\/?$/i.test(window.location.pathname) : false;
  const activeSlugCandidate = activeCompanySlugMatch?.[1] || activeVerifySlugMatch?.[1] || null;
  const activeCompanyId = storefrontCompanyId || (
    activeSlugCandidate
      ? (() => {
          try {
            return resolveSupplierId(decodeURIComponent(activeSlugCandidate));
          } catch {
            return resolveSupplierId(activeSlugCandidate);
          }
        })()
      : null
  );
  const isCompanyProfilePage = Boolean(activeCompanyId && activeView !== 'NOT_FOUND');

  useEffect(() => {
    if (!isCompanyProfilePage || !activeCompanyId) {
      setFetchedCompany(null);
      return;
    }
    const supProfile = getCatalogDetailedVendorProfiles()[activeCompanyId];
    const supCompany = getCatalogCompanies().find((c) => c.id === activeCompanyId);
    if (supProfile || supCompany) {
      setFetchedCompany(null);
      return;
    }
    let cancelled = false;
    const slugRef = (activeSlugCandidate ? decodeURIComponent(activeSlugCandidate) : activeCompanyId).trim();
    if (!slugRef) return;
    fetch(`/api/v1/public/companies/${encodeURIComponent(slugRef)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: any) => {
        if (!cancelled && data?.success && data?.company) {
          setFetchedCompany(data.company);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isCompanyProfilePage, activeCompanyId, activeSlugCandidate]);

  useEffect(() => {
    if (isCompanyProfilePage) {
      // Suppress unrelated global auto-SEO JSON-LD on /company/[slug] so Googlebot only sees visible Organization + BreadcrumbList
      if (typeof document !== 'undefined') {
        const existing = document.getElementById('tradeheaven-auto-seo-jsonld');
        if (existing) {
          try { existing.remove(); } catch {}
        }
      }
      return;
    }
    if (!autoSeoMod) return;
    const syncJsonLdToHead = () => {
      try {
        const nodes = autoSeoMod.getTopJsonLdGraphNodes(12);
        let script = document.getElementById('tradeheaven-auto-seo-jsonld') as HTMLScriptElement | null;
        if (!script) {
          script = document.createElement('script');
          script.id = 'tradeheaven-auto-seo-jsonld';
          script.type = 'application/ld+json';
          document.head.appendChild(script);
        }
        script.text = JSON.stringify({
          '@context': 'https://schema.org',
          '@graph': nodes
        });
      } catch {}
    };

    const timer = setTimeout(syncJsonLdToHead, 400);
    const handleSeoUpdate = () => {
      syncJsonLdToHead();
    };
    window.addEventListener('tradeheaven_auto_seo_updated', handleSeoUpdate);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('tradeheaven_auto_seo_updated', handleSeoUpdate);
    };
  }, [autoSeoMod, isCompanyProfilePage]);

  // 1. Check if a specific product listing page is targeted (either via prop or URL param)
  const targetProduct = selectedProduct || (
    typeof window !== 'undefined' && products ? (
      (() => {
        try {
          const params = new URLSearchParams(window.location.search);
          const viewParam = (params.get('view') || '').toUpperCase();
          const pId =
            params.get('productId') ||
            params.get('product') ||
            (viewParam === 'PRODUCT_DETAIL' ? params.get('id') : null);
          return pId ? products.find(p => p.id === pId) || null : null;
        } catch {
          return null;
        }
      })()
    ) : null
  );

  if (targetProduct) {
    const autoRec = autoSeoMod
      ? (autoSeoMod.getProductSeoRecord(targetProduct.id) || autoSeoMod.previewProductSeo(targetProduct, false))
      : null;
    const price = targetProduct.fobPriceUsd || (targetProduct.priceTiers && targetProduct.priceTiers[0]?.priceUsd) || 0;
    const priceDisplay = price > 0 ? `$${price}` : 'Factory Direct';
    const moqDisplay = `${targetProduct.moq || targetProduct.minOrderQuantity || 100} ${targetProduct.moqUnit || 'units'}`;
    const cleanDesc = targetProduct.description
      ? targetProduct.description.slice(0, 160).trim()
      : `Buy ${targetProduct.title} in bulk directly from verified international factories.`;
    const fullDesc = autoRec?.metaDescription || `${cleanDesc} Verified supplier ${targetProduct.supplierName} (${targetProduct.supplierCountry}). MOQ: ${moqDisplay}. FOB Price: ${priceDisplay}. Verification-Backed Trade Assurance on Trade Heaven.`;

    const productOgImage = toCanonicalTradeHeavenAssetUrl(
      (targetProduct.images && targetProduct.images.length > 0 && targetProduct.images[0])
        ? targetProduct.images[0]
        : autoRec?.imageUrl || 'https://tradeheaven.net/og-image.png'
    );

    const prodSlug = String((targetProduct as any).slug || fetchedProduct?.slug || targetProduct.id).trim();
    const productCanonical = productSlugMatch
      ? `https://tradeheaven.net${cleanPathname}`
      : `https://tradeheaven.net/product/${encodeURIComponent(prodSlug)}`;
    return (
      <SEO
        title={autoRec?.seoTitle || `${targetProduct.title} - Wholesale ${targetProduct.category} | Trade Heaven`}
        description={fullDesc}
        keywords={autoRec?.keywords?.join(', ') || `${targetProduct.title}, wholesale ${targetProduct.category}, ${targetProduct.subCategory ? `bulk ${targetProduct.subCategory}, ` : ''}${targetProduct.supplierCountry} manufacturers, factory direct ${targetProduct.title}, custom OEM ${targetProduct.title}, buy ${targetProduct.title} in bulk, ${targetProduct.title} supplier MOQ ${targetProduct.moq || 100}, verified ${targetProduct.supplierName}, international B2B sourcing, export container pricing, FOB wholesale rates, Trade Heaven`}
        canonicalUrl={productCanonical}
        ogImage={productOgImage}
        ogType="product"
        productData={{
          price: price > 0 ? price : undefined,
          currency: 'USD',
          availability: targetProduct.inStock !== false ? 'in stock' : 'preorder',
          category: targetProduct.category,
          brand: targetProduct.supplierName,
          seller: targetProduct.supplierName,
          retailerItemId: targetProduct.id,
          condition: 'new',
          moq: targetProduct.moq || targetProduct.minOrderQuantity || 1,
          moqUnit: targetProduct.moqUnit || 'units',
          hasVerifiedReviews:
            Boolean((targetProduct as any).hasVerifiedReviews) ||
            (Array.isArray((targetProduct as any).verifiedReviews) &&
              (targetProduct as any).verifiedReviews.length > 0),
          verifiedReviewCount:
            Array.isArray((targetProduct as any).verifiedReviews) &&
            (targetProduct as any).verifiedReviews.length > 0
              ? (targetProduct as any).verifiedReviews.length
              : Boolean((targetProduct as any).hasVerifiedReviews) && Number(targetProduct.reviewCount || 0) > 0
                ? Number(targetProduct.reviewCount)
                : 0,
          rating:
            Boolean((targetProduct as any).hasVerifiedReviews) ||
            (Array.isArray((targetProduct as any).verifiedReviews) &&
              (targetProduct as any).verifiedReviews.length > 0)
              ? targetProduct.rating
              : undefined,
          reviewCount:
            Boolean((targetProduct as any).hasVerifiedReviews) ||
            (Array.isArray((targetProduct as any).verifiedReviews) &&
              (targetProduct as any).verifiedReviews.length > 0)
              ? targetProduct.reviewCount
              : undefined,
          countryOfOrigin: targetProduct.supplierCountry
        }}
      />
    );
  }

  // 1b. Check if a specific buyer RFQ / Tender is targeted
  const targetRfq = selectedRfq || (
    typeof window !== 'undefined' && rfqs ? (
      (() => {
        try {
          const params = new URLSearchParams(window.location.search);
          const rfqId = params.get('rfq') || params.get('rfqId') || params.get('lead');
          return rfqId ? rfqs.find(r => r.id === rfqId) || null : null;
        } catch {
          return null;
        }
      })()
    ) : null
  );

  if (targetRfq || fetchedRfq) {
    const activeRfq: any = targetRfq || fetchedRfq;
    const rfqTitle = String(activeRfq.productName || activeRfq.title || activeRfq.id).trim();
    const rfqCountry = String(activeRfq.buyerCountry || activeRfq.country || 'Global').trim();
    const rfqCat = String(activeRfq.category || 'Wholesale Sourcing').trim();
    const rfqQty = activeRfq.targetQuantity || activeRfq.quantity ? `${activeRfq.targetQuantity || activeRfq.quantity} ${activeRfq.quantityUnit || activeRfq.unit || 'units'}` : 'Bulk Order';
    const rawRfqImg = activeRfq.image || activeRfq.imageUrl || activeRfq.images?.[0];
    const rfqOgImage = toCanonicalTradeHeavenAssetUrl(rawRfqImg) || 'https://tradeheaven.net/og-image.png';
    const rfqSlug = String(activeRfq.slug || activeRfq.id).trim();
    const rfqCanonical = rfqSlugOrCatMatch
      ? `https://tradeheaven.net${cleanPathname}`
      : `https://tradeheaven.net/rfq/${encodeURIComponent(rfqSlug)}`;

    return (
      <SEO
        title={`${rfqTitle.slice(0, 46).trim()} — Buyer RFQ | Trade Heaven`}
        description={`Verified B2B Buyer RFQ on Trade Heaven (tradeheaven.net) from ${rfqCountry} seeking ${rfqQty} in ${rfqCat}. Direct buyer details are protected behind platform verification.`}
        keywords={`${rfqTitle}, ${rfqCat} buy lead, ${rfqCountry} wholesale importer, B2B RFQ tender, factory quote request, Trade Heaven`}
        canonicalUrl={rfqCanonical}
        ogImage={rfqOgImage}
        ogImageAlt={`${rfqTitle} — Trade Heaven Verified Buyer RFQ`}
      />
    );
  }

  if (
    isProgrammaticHubPath ||
    cleanPathname.toLowerCase() === '/en590-diesel-10ppm-jet-fuel-a1-icumsa-45-sugar' ||
    cleanPathname.toLowerCase() === '/about' ||
    cleanPathname.toLowerCase() === '/contact' ||
    (rfqSlugOrCatMatch && !fetchedRfq) ||
    (productSlugMatch && !fetchedProduct)
  ) {
    const cleanLower = cleanPathname.toLowerCase();
    const ssrRoute = (typeof window !== 'undefined' ? (window as any).__TH_SSR_ROUTE__ : null) as {
      status?: number;
      title?: string;
      canonical?: string;
    } | null;
    const lockedTitle = ssrRoute && ssrRoute.status === 200 && ssrRoute.title ? ssrRoute.title : null;
    const lockedCanonicalPath = ssrRoute && ssrRoute.status === 200 && ssrRoute.canonical
      ? ssrRoute.canonical.replace(/^https?:\/\/[^/]+/i, '') || cleanLower
      : cleanLower;
    return (
      <PageHead
        title={
          lockedTitle ||
          (cleanLower === '/en590-diesel-10ppm-jet-fuel-a1-icumsa-45-sugar'
            ? 'EN590 10ppm Diesel, Jet Fuel A1 & ICUMSA 45 Sugar | Trade Heaven'
            : cleanLower === '/about'
              ? 'About Trade Heaven | Global B2B Wholesale Marketplace'
              : cleanLower === '/contact'
                ? 'Contact Trade Heaven | Buyer & Supplier Support'
                : 'Trade Heaven — Verified Global B2B Directory')
        }
        description={
          cleanLower === '/en590-diesel-10ppm-jet-fuel-a1-icumsa-45-sugar'
            ? 'Dedicated B2B commodity hub for EN590 10ppm diesel, Jet Fuel A1, and ICUMSA 45 sugar wholesale listings and active buyer RFQs on Trade Heaven.'
            : 'Explore verified suppliers, wholesale products, and active buyer RFQs on Trade Heaven.'
        }
        canonicalPath={lockedCanonicalPath}
      />
    );
  }

  // 1c. Exact-match Directory Authority SEO & 2026 JSON-LD for /company/[slug] profiles
  if (isCompanyProfilePage && activeCompanyId) {
    const supProfile = getCatalogDetailedVendorProfiles()[activeCompanyId];
    const supCompany = getCatalogCompanies().find((c) => c.id === activeCompanyId);
    const dynCompany = !supProfile && !supCompany ? fetchedCompany : null;
    if (!supProfile && !supCompany && !dynCompany) {
      // Preserve SSR-injected exact-match metadata while newly registered company hydrates
      return null;
    }
    const seoInput = {
      id: dynCompany?.id || activeCompanyId,
      slug: supProfile?.slug || supCompany?.slug || dynCompany?.slug,
      companyName: supProfile?.companyName || supCompany?.companyName || dynCompany?.companyName || 'Verified Global Supplier',
      country: supProfile?.country || supCompany?.country || dynCompany?.country || 'Global',
      city: (supProfile as any)?.city || (supCompany as any)?.city || dynCompany?.city || '',
      description: supProfile?.description || (supCompany as any)?.description || dynCompany?.description || '',
      businessType: supProfile?.businessType || supCompany?.businessType || dynCompany?.businessType,
      primaryCategory: supProfile?.primaryCategory || supCompany?.primaryCategory || dynCompany?.primaryCategory,
      categories: supProfile?.categories || supCompany?.categories || dynCompany?.categories,
      logoUrl: supProfile?.logoUrl || supCompany?.logoUrl || dynCompany?.logoUrl,
      bannerUrl: supProfile?.bannerUrl || supCompany?.bannerUrl || dynCompany?.bannerUrl,
      contactEmail: supProfile?.contactEmail || (supCompany as any)?.contactEmail,
      contactPhone: supProfile?.contactPhone || (supCompany as any)?.contactPhone,
      isContactMasked: true,
    };
    const meta = buildCompanySeoMetadata(seoInput, products);
    const jsonLd = buildCompanyJsonLd(seoInput, products);
    const canonPath = isCompanyProductsSubroute
      ? `/company/${meta.slug}/products`
      : activeVerifySlugMatch
        ? `/verify/${meta.slug}`
        : `/company/${meta.slug}`;
    const pageTitle = isCompanyProductsSubroute
      ? fitSeoTitle(`${seoInput.companyName} Products & Catalog`, ' | Trade Heaven', 60)
      : activeVerifySlugMatch || activeView === 'VERIFY_COMPANY'
        ? fitSeoTitle(`Verify ${seoInput.companyName} KYB Status`, ' | Trade Heaven', 60)
        : meta.title;
    const ogTypeCard = isCompanyProductsSubroute
      ? 'products'
      : activeVerifySlugMatch
        ? 'verify'
        : 'company';

    return (
      <PageHead
        title={pageTitle}
        description={meta.description}
        canonicalPath={canonPath}
        keywords={meta.keywords}
        ogImage={`https://tradeheaven.net/og-card.php?type=${ogTypeCard}&slug=${encodeURIComponent(meta.slug)}`}
        ogImageAlt={`${seoInput.companyName} — Verified Supplier on Trade Heaven`}
        jsonLd={jsonLd}
      />
    );
  }

  // 2. View-specific standard SEO tags with strict self-referencing canonicals
  switch (activeView) {
    case 'HOMEPAGE':
    case 'MARKETPLACE_HOME':
      return (
        <PageHead
          title="Trade Heaven - Global B2B Wholesale Marketplace & Exporter Hub"
          description="Trade Heaven is the global B2B wholesale marketplace connecting KYB-verified manufacturers and importers with SGS inspection and direct bank-to-bank settlement."
          canonicalPath="/"
          keywords="Trade Heaven, TradeHeaven, global B2B marketplace, US wholesale suppliers, verified factory manufacturers, cross border trade portal, bank-to-bank trade settlement, SWIFT MT103 DLC"
          jsonLd={HOME_ORGANIZATION_AND_WEBSITE_JSONLD}
        />
      );
    case 'NOT_FOUND':
      return (
        <PageHead
          title="404 Page Not Found | Trade Heaven"
          description="The requested Trade Heaven page or listing path could not be found. Browse active wholesale categories, verified suppliers, or post a sourcing RFQ."
          noindex={true}
        />
      );
    case 'PRODUCT_DIRECTORY': {
      // Strictly noindex raw internal search result URLs (?q=*, ?search=*, /search*)
      if (typeof window !== 'undefined') {
        const sp = new URLSearchParams(window.location.search);
        const hasRawSearch =
          Boolean((sp.get('q') || '').trim()) ||
          Boolean((sp.get('search') || '').trim()) ||
          /^\/search(?:\/|$)/i.test(window.location.pathname);
        if (hasRawSearch) {
          return (
            <PageHead
              title="Search Wholesale Products | Trade Heaven"
              description="Internal catalog search results on Trade Heaven."
              canonicalPath="/shop"
              noindex={true}
            />
          );
        }
        const hub = findCommodityHubByPath(window.location.pathname);
        if (hub) {
          return (
            <PageHead
              title={hub.title}
              description={hub.metaDescription}
              canonicalPath={hub.path}
              keywords={`${hub.shortLabel}, HS ${hub.hsCode}, ${hub.matchKeywords.join(', ')}, FOB, CIF, Trade Heaven`}
            />
          );
        }
        if (isCombinedEn590HubPath(window.location.pathname)) {
          return (
            <PageHead
              title="EN590 Diesel 10ppm, Jet Fuel A1 & ICUMSA 45 Sugar Suppliers | Trade Heaven"
              description="Compare verified bulk suppliers, FOB/CIF specs, HS codes, and active RFQs for EN590 10ppm Diesel, Jet Fuel A1, and ICUMSA 45 Refined Sugar on Trade Heaven."
              canonicalPath={COMBINED_EN590_HUB_PATH}
              keywords="EN590 diesel 10ppm, Jet Fuel A1, ICUMSA 45 sugar, bulk commodities FOB CIF, Trade Heaven"
            />
          );
        }
        const dynHubMatch = window.location.pathname.match(/^\/hub\/([^/]+)\/?$/i);
        if (dynHubMatch?.[1]) {
          const slug = decodeURIComponent(dynHubMatch[1]);
          const label = slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
          return (
            <PageHead
              title={`${label} Wholesale Suppliers & Specs | Trade Heaven`}
              description={`Source verified ${label} wholesale suppliers, export specifications, and active buyer RFQs on Trade Heaven.`}
              canonicalPath={`/hub/${encodeURIComponent(slug)}`}
            />
          );
        }
      }
      let dirCategory = selectedCategory && selectedCategory !== 'ALL' ? selectedCategory.trim() : '';
      if (!dirCategory && typeof window !== 'undefined') {
        try {
          dirCategory = (new URLSearchParams(window.location.search).get('category') || '').trim();
        } catch {}
      }
      if (dirCategory) {
        const catSlug = dirCategory.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
        return (
          <SEO
            title={`Wholesale ${dirCategory} Suppliers | Trade Heaven`}
            description={`Source bulk ${dirCategory} wholesale direct from KYB-verified manufacturers on Trade Heaven (tradeheaven.net). Compare FOB prices, MOQs, and Trade Assurance.`}
            keywords={`${dirCategory} wholesale, bulk ${dirCategory} suppliers, ${dirCategory} manufacturers, B2B ${dirCategory} exporters, Trade Heaven, tradeheaven.net`}
            canonicalUrl={`https://tradeheaven.net/category/${encodeURIComponent(catSlug)}`}
          />
        );
      }
      if (typeof window !== 'undefined') {
        const ssrRoute = (window as any).__TH_SSR_ROUTE__ as { status?: number; title?: string; canonical?: string } | null;
        if (ssrRoute && ssrRoute.status === 200 && ssrRoute.canonical && /^\/(?:commodities\/|hub\/|category\/|suppliers\/[^/]+\/|product\/)/i.test(window.location.pathname)) {
          const canonPath = ssrRoute.canonical.replace(/^https?:\/\/[^/]+/i, '') || cleanPathname;
          return (
            <PageHead
              title={ssrRoute.title || 'Trade Heaven — Verified Global B2B Directory'}
              description="Explore verified wholesale suppliers, export specifications, and active buyer RFQs on Trade Heaven."
              canonicalPath={canonPath}
            />
          );
        }
      }
      return (
        <SEO
          title="Global Wholesale Products Directory | Trade Heaven"
          description="Browse wholesale products from KYB-verified international manufacturers. Compare FOB pricing, MOQ requirements, and Incoterms across core B2B categories."
          keywords="wholesale product catalog, bulk industrial supplies, factory direct products, B2B wholesale marketplace, OEM ODM private label products, container load wholesale pricing, Trade Heaven"
          canonicalUrl="https://tradeheaven.net/shop"
        />
      );
    }
    case 'SUPPLIERS_DIRECTORY':
      return (
        <SEO
          title="Verified B2B Suppliers & Manufacturers Directory | Trade Heaven"
          description="Find audited international suppliers and export factories screened under Trade Heaven KYB standards. Inspect capabilities, primary categories, and compliance records."
          keywords="verified global suppliers, international manufacturer directory, audited factory exporters, ISO certified manufacturers, US wholesale suppliers, Trade Heaven"
          canonicalUrl="https://tradeheaven.net/suppliers"
        />
      );
    case 'BUYERS_DIRECTORY':
      return (
        <SEO
          title="Global Wholesale Buyers Directory | Trade Heaven"
          description="Connect with active international wholesale buyers, importers, and procurement officers sourcing across US, Canadian, European, and global corridors."
          keywords="international importers directory, verified wholesale buyers, global procurement officers, corporate purchasing agents, Trade Heaven"
          canonicalUrl="https://tradeheaven.net/?view=BUYERS_DIRECTORY"
        />
      );
    case 'BUY_LEADS':
    case 'RFQ_HUB':
      return (
        <SEO
          title="Active B2B Buy Leads & RFQs (<60 Days) | Trade Heaven"
          description="Access current commercial Request for Quotations (RFQs) and wholesale buy orders from global importers with transparent MOQ, destination port, and Incoterms."
          keywords="live B2B RFQs, request for quotation tenders, active wholesale buy leads, US import sourcing requests, bulk buyer inquiries, Trade Heaven"
          canonicalUrl="https://tradeheaven.net/rfqs"
        />
      );
    case 'POST_BUY_REQUIREMENT':
      return (
        <SEO
          title="Post a Sourcing RFQ | Trade Heaven"
          description="Submit your bulk product sourcing requirements. Reach verified international factories and receive factory-direct FOB/CIF quotes."
          canonicalUrl="https://tradeheaven.net/?view=POST_BUY_REQUIREMENT"
          keywords="post buy requirement, submit B2B sourcing request, create RFQ for manufacturers, request factory quotes, Trade Heaven"
        />
      );
    case 'POST_SELL_OFFER':
      return (
        <SEO
          title="Post B2B Cargo Offers | Trade Heaven"
          description="Broadcast your ready-to-ship wholesale inventory and factory production capacity to verified importers globally."
          canonicalUrl="https://tradeheaven.net/?view=POST_SELL_OFFER"
          keywords="post sell offer, list wholesale products, export products online, B2B product listing portal, Trade Heaven"
        />
      );
    case 'INCOTERMS_CALCULATOR':
    case 'TRADE_TOOLS':
      return (
        <SEO
          title="Incoterms 2020 Calculator & Trade Tools | Trade Heaven"
          description="Calculate international shipping cost allocation and risk transfer points across FOB, CIF, EXW, and DDP Incoterms 2020 rules."
          keywords="Incoterms 2020 calculator, FOB vs CIF freight calculator, EXW DDP cost estimator, landed cost tool, Trade Heaven"
          canonicalUrl="https://tradeheaven.net/?view=INCOTERMS_CALCULATOR"
        />
      );
    case 'PREMIUM_SERVICES':
    case 'PREMIUM_MEMBERSHIP':
      return (
        <SEO
          title="Verified B2B Supplier Memberships | Trade Heaven"
          description="Upgrade your supplier storefront with KYB verification, priority RFQ placement, and direct buyer inquiry visibility."
          keywords="B2B supplier membership, verified exporter badge, priority RFQ access, Trade Heaven Pro"
          canonicalUrl="https://tradeheaven.net/?view=PREMIUM_MEMBERSHIP"
        />
      );
    case 'ABOUT_US':
      return (
        <PageHead
          title="About Trade Heaven | TradeHeaven Ecom Solution LLP — Global B2B Sourcing"
          description="Trade Heaven (TradeHeaven Ecom Solution LLP) connects KYB-verified global manufacturers and US, Canada, and EU buyers via bank-to-bank settlement."
          canonicalPath="/about-us"
          keywords="about Trade Heaven, TradeHeaven Ecom Solution LLP, global trade facilitation platform, physical wholesale marketplace, bank-to-bank settlement"
        />
      );
    case 'VERIFICATION_STANDARDS':
      return (
        <PageHead
          title="Supplier Verification Standards, KYB Audits & Bank Settlement | Trade Heaven"
          description="Review Trade Heaven's 4-stage KYB corporate screening, SGS/Intertek pre-shipment cargo inspection, and direct bank-to-bank SWIFT MT103 / DLC / SBLC / CAD settlement standards."
          canonicalPath="/verification-standards"
          keywords="B2B supplier verification, KYB audit standards, SGS pre-shipment inspection, SWIFT MT103 DLC bank settlement, Trade Heaven"
          jsonLd={VERIFICATION_STANDARDS_JSONLD}
        />
      );
    case 'US_WHOLESALE_HUB': {
      const catSpec = selectedWholesaleSlug
        ? US_WHOLESALE_CATEGORIES.find((c) => c.slug === selectedWholesaleSlug) || null
        : null;
      if (catSpec) {
        return (
          <PageHead
            title={catSpec.metaTitle}
            description={catSpec.metaDescription}
            canonicalPath={`/us-wholesale/${catSpec.slug}`}
            ogType="article"
            publishedTime={catSpec.publishedAt}
            articleSection="US Wholesale Sourcing"
            keywords={`${catSpec.title}, ${catSpec.htsChapter}, US wholesale importers, ${catSpec.keywords.join(', ')}, Trade Heaven`}
            jsonLd={buildUsWholesaleArticleJsonLd(catSpec)}
          />
        );
      }
      return (
        <PageHead
          title="US Wholesale Directories & Import Playbooks | Trade Heaven"
          description="US wholesale category guides and verified overseas factories for leather goods, Basmati rice & spices, CNC machinery parts, and home textiles—with HTSUS, FDA, and ISF 10+2 checklists."
          canonicalPath="/us-wholesale"
          keywords="US wholesale sourcing, wholesale leather belts suppliers, Basmati rice importers USA, industrial CNC machinery OEM, home textiles UFLPA compliance, Trade Heaven"
        />
      );
    }
    case 'CORRIDORS':
      return (
        <PageHead
          title="US, Canada & EU Trade Corridors, Incoterms & ISF 10+2 Guide | Trade Heaven"
          description="Cross-border B2B logistics playbooks covering FOB vs CIF vs DDP contracts, US Customs ISF 10+2 checklist, and verified manufacturer direct sourcing vs generic bulk directories."
          canonicalPath="/corridors"
          keywords="US trade corridors, FOB vs CIF vs DDP Incoterms, ISF 10+2 customs checklist, B2B direct manufacturer sourcing, Trade Heaven"
          jsonLd={CORRIDORS_FAQ_JSONLD}
        />
      );
    case 'TRUST_SAFETY':
      return (
        <SEO
          title="Trust & Safety | Verification-Backed Trade Assurance | Trade Heaven"
          description="Discover Trade Heaven KYB supplier checks, SGS factory audits, and direct bank-to-bank settlement coordination protecting B2B buyers and exporters."
          keywords="B2B trade assurance, bank-to-bank SWIFT MT103 DLC settlement, factory audit verification, Trade Heaven trust safety"
          canonicalUrl="https://tradeheaven.net/?view=TRUST_SAFETY"
        />
      );
    case 'SEO_BLOG': {
      const matchedPost = selectedBlogSlug
        ? DEMO_B2B_BLOG_POSTS.find((p) => p.slug === selectedBlogSlug) || null
        : null;
      if (matchedPost) {
        const canonicalPath = `/blog/${matchedPost.slug}`;
        const url = `https://tradeheaven.net${canonicalPath}`;
        let parsedSchema: any = null;
        try {
          parsedSchema = matchedPost.schema_json_ld ? JSON.parse(matchedPost.schema_json_ld) : null;
        } catch {
          parsedSchema = null;
        }
        const cleanedSchema = parsedSchema ? stripBreadcrumbFromJsonLd(parsedSchema) : undefined;

        return (
          <PageHead
            title={`${matchedPost.seo_title || matchedPost.title} | Trade Heaven`}
            description={matchedPost.meta_description}
            canonicalPath={canonicalPath}
            ogType="article"
            publishedTime={matchedPost.published_at}
            articleSection={`${matchedPost.target_region} B2B Trade Intelligence`}
            keywords={[matchedPost.primary_keyword, ...(matchedPost.long_tail_keywords || [])].join(', ')}
            jsonLd={cleanedSchema || undefined}
          />
        );
      }
      return (
        <PageHead
          title="Trade Heaven Global Trade Intelligence | B2B Sourcing Guides"
          description="Verified B2B sourcing, customs compliance, FDA Prior Notice, CBSA CARM, and EU CBAM guides for wholesale buyers and importers in the USA, Canada, and Europe."
          canonicalPath="/blog"
          keywords="Trade Heaven blog, B2B sourcing guides USA Canada Europe, USA FDA Prior Notice wholesale, Canada CARM import duties, EU CBAM compliance, Trade Heaven"
        />
      );
    }
    case 'INSIGHTS':
      return (
        <SEO
          title="Trade Finance & MT700 DLC Risk Insights | Trade Heaven"
          description="Understand MT700 DLC bankability, vessel risk, trade compliance, sanctions screening, and bulk export financing with Trade Heaven."
          keywords="Trade Finance MT700, Letter of Credit DLC, UCP 600 banking rules, OFAC maritime compliance, Trade Heaven insights"
          canonicalUrl="https://tradeheaven.net/?view=INSIGHTS"
          ogType="article"
        />
      );
    case 'LANDING_PAGE':
      return (
        <SEO
          title="Trade Heaven Marketplace"
          description="Connect directly with verified global factories and institutional wholesale buyers."
          canonicalUrl="https://tradeheaven.net/?view=LANDING_PAGE"
          keywords="Trade Heaven, B2B wholesale marketplace, verified factories, international procurement"
        />
      );
    case 'PRODUCT_LISTING_POLICY':
      return (
        <SEO
          title="Product Listing Policy & Prohibited Items | Trade Heaven"
          description="Learn about Trade Heaven's product listing rules, prohibited categories, intellectual property compliance, and sanctions enforcement."
          canonicalUrl="https://tradeheaven.net/?view=PRODUCT_LISTING_POLICY"
        />
      );
    case 'PRIVACY_POLICY':
      return (
        <SEO
          title="Privacy Policy | TradeHeaven Ecom Solution LLP | Trade Heaven"
          description="Review Trade Heaven's privacy policy, data collection terms, B2B account protection, and data subject rights by TradeHeaven Ecom Solution LLP."
          canonicalUrl="https://tradeheaven.net/?view=PRIVACY_POLICY"
        />
      );
    case 'TERMS_OF_USE':
      return (
        <SEO
          title="Terms of Use Agreement | TradeHeaven Ecom Solution LLP | Trade Heaven"
          description="Read Trade Heaven's terms of use, membership rights, investigation-based refund policy, and trade dispute terms operated by TradeHeaven Ecom Solution LLP."
          canonicalUrl="https://tradeheaven.net/?view=TERMS_OF_USE"
        />
      );
    case 'REFUND_POLICY':
      return (
        <SEO
          title="Return & Refund Policy | Investigation & Dispute Terms | Trade Heaven"
          description="Review Trade Heaven's investigation-based refund conditions, service continuation terms, and dispute mediation rules."
          canonicalUrl="https://tradeheaven.net/?view=REFUND_POLICY"
        />
      );
    case 'TRADE_ASSURANCE_CERTIFICATE':
      return (
        <SEO
          title="Trade Assurance Certificate Registry & Verification | Trade Heaven"
          description="Request an official Trade Heaven Trade Assurance Certificate or verify any certificate serial number online before executing a cross-border transaction."
          canonicalUrl="https://tradeheaven.net/?view=TRADE_ASSURANCE_CERTIFICATE"
        />
      );
    case 'TRADE_ASSURANCE_PROGRAM':
      return (
        <PageHead
          title="Trade Heaven Trade Assurance Certificate — Program & Pricing"
          description="Modular, transaction-specific Trade Assurance Certificates for B2B buyers and suppliers. View pricing factors, itemized quote rules, verification, and FAQs."
          canonicalPath="/trade-assurance"
          keywords="Trade Heaven Trade Assurance Certificate, B2B trade assurance pricing, SGS Intertek inspection, bank-to-bank settlement coverage"
          jsonLd={TRADE_ASSURANCE_FAQ_JSONLD}
        />
      );
    case 'B2B_TRUST_CERTIFICATE':
      return (
        <SEO
          title="B2B Trust Certificate (7-Day Audit) | Trade Heaven"
          description="Apply for the official Trade Heaven Independent B2B Trust Certificate (7-day complete audit) verifying ISO 9001 and government corporate registrations."
          canonicalUrl="https://tradeheaven.net/?view=B2B_TRUST_CERTIFICATE"
        />
      );
    case 'CUSTOM_PAGE': {
      const pathMatch = typeof window !== 'undefined' ? window.location.pathname.match(/^\/p\/([^/]+)\/?$/i) : null;
      const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
      const rawSlug = pathMatch?.[1] || params?.get('slug') || params?.get('page') || '';
      let slug = rawSlug;
      try {
        slug = decodeURIComponent(rawSlug).trim().toLowerCase();
      } catch {
        slug = rawSlug.trim().toLowerCase();
      }
      const matched = (siteContent?.customPages || []).find(
        cp => cp && cp.slug.toLowerCase() === slug
      );
      if (matched) {
        return (
          <SEO
            title={`${matched.title} | Trade Heaven`}
            description={matched.description || `${matched.title} on Trade Heaven global B2B wholesale marketplace.`}
            keywords={matched.keywords || `${matched.title}, Trade Heaven, B2B wholesale`}
            canonicalUrl={`https://tradeheaven.net/p/${matched.slug}`}
            ogImage={matched.ogImageUrl || undefined}
          />
        );
      }
      return (
        <PageHead
          title="404 Page Not Found | Trade Heaven"
          description="The requested custom page could not be found on Trade Heaven."
          noindex={true}
        />
      );
    }
    default:
      return (
        <PageHead
          title="Trade Heaven - Global B2B Wholesale Marketplace & Exporter Hub"
          description="Trade Heaven connects KYB-verified global manufacturers and international wholesale buyers with SGS inspection and direct bank-to-bank settlement."
          canonicalPath="/"
          jsonLd={HOME_ORGANIZATION_AND_WEBSITE_JSONLD}
        />
      );
  }
};

