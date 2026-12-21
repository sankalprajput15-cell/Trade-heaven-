import React, { useEffect, useState } from 'react';
import { ActiveView, Product } from '../../types';
import { SEO } from './SEO';
import { TRADE_ASSURANCE_FAQ_JSONLD } from '../../data/tradeAssuranceFaqJsonLd';
import { useSiteContent } from '../../context/SiteContentContext';

interface SEOManagerProps {
  activeView: ActiveView | string;
  selectedProduct?: Product | null;
  products?: Product[];
}

export const SEOManager: React.FC<SEOManagerProps> = ({ 
  activeView, 
  selectedProduct,
  products 
}) => {
  const { siteContent } = useSiteContent();
  const [autoSeoMod, setAutoSeoMod] = useState<typeof import('../../services/autoSeoEngine').autoSeoEngine | null>(null);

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

  useEffect(() => {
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
  }, [autoSeoMod]);

  // 1. Check if a specific product listing page is targeted (either via prop or URL param)
  const targetProduct = selectedProduct || (
    typeof window !== 'undefined' && products ? (
      (() => {
        try {
          const params = new URLSearchParams(window.location.search);
          const pId = params.get('productId') || params.get('product');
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

    const productOgImage = (targetProduct.images && targetProduct.images.length > 0 && targetProduct.images[0])
      ? targetProduct.images[0]
      : autoRec?.imageUrl || 'https://tradeheaven.net/og-image.png';

    return (
      <SEO
        title={autoRec?.seoTitle || `${targetProduct.title} - Wholesale ${targetProduct.category} | Trade Heaven`}
        description={fullDesc}
        keywords={autoRec?.keywords?.join(', ') || `${targetProduct.title}, wholesale ${targetProduct.category}, ${targetProduct.subCategory ? `bulk ${targetProduct.subCategory}, ` : ''}${targetProduct.supplierCountry} manufacturers, factory direct ${targetProduct.title}, custom OEM ${targetProduct.title}, buy ${targetProduct.title} in bulk, ${targetProduct.title} supplier MOQ ${targetProduct.moq || 100}, verified ${targetProduct.supplierName}, international B2B sourcing, export container pricing, FOB wholesale rates, Trade Heaven`}
        canonicalUrl={`https://tradeheaven.net/?view=PRODUCT_DIRECTORY&productId=${encodeURIComponent(targetProduct.id)}`}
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
          rating: targetProduct.rating,
          reviewCount: targetProduct.reviewCount,
          countryOfOrigin: targetProduct.supplierCountry
        }}
      />
    );
  }


  // 2. View-specific standard SEO tags
  switch (activeView) {
    case 'HOMEPAGE':
    case 'MARKETPLACE_HOME':
      return <SEO 
        title="Trade Heaven - Global B2B Wholesale Marketplace & Exporter Hub" 
        description="Trade Heaven is the premier global B2B marketplace. Source wholesale products, find verified manufacturers, and trade across borders with Verification-Backed Trade Assurance and bank-to-bank settlement."
        keywords="Trade Heaven, TradeHeaven, global B2B marketplace, international wholesale platform, verified factory manufacturers, direct factory sourcing, cross border trade portal, buy wholesale direct from factory, international exporter directory, global B2B procurement platform, supply chain sourcing network, verification-backed trade assurance, bulk purchase import export, verified global vendors"
      />;
    case 'PRODUCT_DIRECTORY':
      return <SEO 
        title="Global Wholesale Products Directory | Trade Heaven"
        description="Browse thousands of wholesale products from verified international suppliers. Get factory-direct pricing on electronics, apparel, machinery, and more."
        keywords="wholesale product catalog, bulk industrial supplies, factory direct products, B2B wholesale marketplace, manufacturing inventory, wholesale electronics suppliers, industrial machinery exporters, chemical suppliers direct, raw materials wholesale, OEM ODM private label products, container load wholesale pricing, minimum order quantity MOQ sourcing, direct from manufacturer, bulk commercial supplies, Trade Heaven"
        canonicalUrl="https://tradeheaven.net/?view=PRODUCT_DIRECTORY"
      />;
    case 'SUPPLIERS_DIRECTORY':
      return <SEO 
        title="Verified B2B Suppliers & Manufacturers Directory | Trade Heaven"
        description="Find trusted, audited international suppliers and factories. View inspection reports, production capacities, and compliance certifications."
        keywords="verified global suppliers, international manufacturer directory, audited factory exporters, ISO certified manufacturers, OEM ODM custom manufacturing partners, top exporters directory, verified Chinese manufacturers, Indian export suppliers, European wholesale factories, verified African suppliers, North American manufacturing partners, factory audit reports, wholesale supplier directory, Trade Heaven"
        canonicalUrl="https://tradeheaven.net/?view=SUPPLIERS_DIRECTORY"
      />;
    case 'BUYERS_DIRECTORY':
      return <SEO 
        title="Global Wholesale Buyers Directory | Trade Heaven"
        description="Connect with active international wholesale buyers, importers, and procurement agents looking to source products."
        keywords="international importers directory, verified wholesale buyers, global procurement officers, corporate purchasing agents, vetted trade importers, commodity buyers list, retail chain sourcing buyers, distributor network directory, international purchasing consortiums, high volume procurement leads, verified trade buyers, Trade Heaven"
        canonicalUrl="https://tradeheaven.net/?view=BUYERS_DIRECTORY"
      />;
    case 'BUY_LEADS':
    case 'RFQ_HUB':
      return <SEO 
        title="Live B2B Buy Leads & RFQs | Trade Heaven"
        description="Access real-time Request for Quotations (RFQs) and buy leads from active global importers. Quote directly and win international contracts."
        keywords="live B2B RFQs, request for quotation tenders, active manufacturing tenders, global procurement tenders, wholesale buy leads, international sourcing requests, bulk buyer inquiries, contract manufacturing RFQ, government and enterprise trade tenders, supplier quote submissions, industrial supply RFQ, commercial procurement bids, Trade Heaven RFQ hub"
        canonicalUrl="https://tradeheaven.net/?view=RFQ_HUB"
      />;
    case 'POST_BUY_REQUIREMENT':
      return <SEO 
        title="Post a Sourcing RFQ | Trade Heaven"
        description="Submit your product sourcing requirements. Reach thousands of verified manufacturers and get competitive factory-direct quotes."
        keywords="post buy requirement, submit B2B sourcing request, create RFQ for manufacturers, request factory quotes, custom manufacturing quotes, find suppliers for my product, bulk procurement request, private label OEM inquiry, free RFQ submission, reverse auction sourcing, factory price discovery, Trade Heaven"
      />;
    case 'POST_SELL_OFFER':
      return <SEO 
        title="Post B2B Cargo Offers | Trade Heaven"
        description="Broadcast your ready-to-ship inventory and cargo offers to thousands of active wholesale buyers globally."
        keywords="post sell offer, list wholesale products, export products online, B2B product listing portal, find international buyers for my products, factory excess inventory sale, bulk stocklot offers, direct manufacturer catalog publishing, wholesale supply broadcasting, global trade leads, Trade Heaven"
      />;
    case 'INCOTERMS_CALCULATOR':
    case 'TRADE_TOOLS':
      return <SEO 
        title="Incoterms 2020 Calculator & Trade Tools | Trade Heaven"
        description="Calculate international shipping costs, FOB, CIF, EXW pricing, and manage your logistics with our B2B trade calculators."
        keywords="Incoterms 2020 calculator, FOB vs CIF freight calculator, EXW DDP cost estimator, international shipping risk transfer, ocean freight cost calculator, air cargo tariff estimator, customs duty and freight estimator, landed cost calculation tool, container shipping volume calculator, port to port logistics estimator, Trade Heaven trade tools"
        canonicalUrl="https://tradeheaven.net/?view=INCOTERMS_CALCULATOR"
      />;
    case 'PREMIUM_SERVICES':
    case 'PREMIUM_MEMBERSHIP':
      return <SEO 
        title="Premium B2B Supplier Memberships | Trade Heaven"
        description="Upgrade your supplier storefront. Get priority ranking, verified badges, and direct access to high-value RFQs."
        keywords="B2B premium supplier membership, verified exporter badge, priority RFQ access, top search ranking for manufacturers, global buyer contact reveals, trade matchmaking services, export marketing packages, verified trust seal certification, VIP supplier portal, high conversion B2B storefront, Trade Heaven Pro"
        canonicalUrl="https://tradeheaven.net/?view=PREMIUM_MEMBERSHIP"
      />;
    case 'ABOUT_US':
      return <SEO 
        title="About Trade Heaven | Global B2B Trade Engine"
        description="Learn how Trade Heaven facilitates cross-border trade with verified factory audits, Inspection-Triggered Bank Settlement, and transparent supply chain tools."
        keywords="about Trade Heaven, Tradeheaven ECOM Solution LLP, global trade facilitation platform, international B2B mission, cross-border commerce vision, world trade network, trusted B2B trade marketplace, international export ecosystem"
        canonicalUrl="https://tradeheaven.net/?view=ABOUT_US"
      />;
    case 'TRUST_SAFETY':
      return <SEO 
        title="Trust & Safety | Verification-Backed Trade Assurance | Trade Heaven"
        description="Discover our Verification-Backed Trade Assurance, SGS factory audits, and Inspection-Triggered Bank Settlement protecting buyers and sellers in global trade."
        keywords="B2B trade assurance, bank-to-bank SWIFT MT103 DLC settlement, factory audit verification, fraud prevention in international trade, dispute resolution for exporters, supplier credit background check, trade assurance guarantee, letter of credit handling, cargo inspection SGS compliance, safe international trade, Trade Heaven trust safety"
        canonicalUrl="https://tradeheaven.net/?view=TRUST_SAFETY"
      />;
    case 'SEO_BLOG':
      return <SEO 
        title="Trade Heaven Global Trade Intelligence | B2B Sourcing Guides"
        description="Verified B2B sourcing, customs compliance, FDA Prior Notice, CBSA CARM, and EU CBAM guides for wholesale buyers and importers in the USA, Canada, and Europe."
        keywords="Trade Heaven blog, B2B sourcing guides USA Canada Europe, USA FDA Prior Notice wholesale, Canada CARM import duties, EU CBAM compliance, Incoterms 2020 wholesale buyers, Trade Heaven"
        canonicalUrl="https://tradeheaven.net/blog"
        ogType="website"
      />;
    case 'INSIGHTS':
      return <SEO 
        title="Trade Finance & MT700 DLC Risk Insights | Trade Heaven"
        description="Is your cargo truly financeable? Understand MT700 DLC bankability, vessel risk, trade compliance, sanctions screening, and bulk export financing with Trade Heaven."
        keywords="Trade Finance MT700, Letter of Credit DLC bankable, cargo financing risk, bulk export transaction compliance, vessel sanctions screening, OFAC maritime compliance, bill of lading discrepancies, UCP 600 banking rules, trade risk mitigation, shipping document compliance, cargo financibility, international trade execution platform, Trade Heaven insights"
        canonicalUrl="https://tradeheaven.net/?view=INSIGHTS"
        ogType="article"
      />;
    case 'LANDING_PAGE':
      return <SEO 
        title="Trade Heaven Marketplace"
        description="Join the world's most secure B2B trading platform."
        keywords="Trade Heaven, B2B wholesale marketplace, verified factories, international procurement, factory direct inventory, trade assurance, global B2B exporters"
      />;
    case 'PRODUCT_LISTING_POLICY':
      return <SEO 
        title="Product Listing Policy & Prohibited Items | Trade Heaven"
        description="Learn about Trade Heaven's product listing rules, prohibited categories, intellectual property compliance, and zero-tolerance policies."
        keywords="product listing policy, prohibited B2B items, export compliance guidelines, restricted trade commodities, intellectual property rights IPR protection, anti-counterfeit policy, trade sanctions screening rules, Trade Heaven"
        canonicalUrl="https://tradeheaven.net/?view=PRODUCT_LISTING_POLICY"
      />;
    case 'PRIVACY_POLICY':
      return <SEO 
        title="Privacy Policy | Tradeheaven ECOM Solution LLP | Trade Heaven"
        description="Review Trade Heaven's privacy policy, data collection terms, B2B account protection, and data subject rights by Tradeheaven ECOM Solution LLP."
        keywords="Trade Heaven privacy policy, Tradeheaven ECOM Solution LLP data protection, B2B corporate privacy, GDPR data subject rights, international business data security, secure user authentication, trade confidentiality"
        canonicalUrl="https://tradeheaven.net/?view=PRIVACY_POLICY"
      />;
    case 'TERMS_OF_USE':
      return <SEO 
        title="Terms of Use Agreement | Tradeheaven ECOM Solution LLP | Trade Heaven"
        description="Read Trade Heaven's terms of use, membership rights, investigation-based refund policy, and trade dispute terms operated by Tradeheaven ECOM Solution LLP."
        keywords="Trade Heaven terms of use, B2B user agreement, membership rights, trade dispute mediation, commercial trade platform terms, Tradeheaven ECOM Solution LLP contract terms"
        canonicalUrl="https://tradeheaven.net/?view=TERMS_OF_USE"
      />;
    case 'REFUND_POLICY':
      return <SEO 
        title="Return & Refund Policy | Investigation & Dispute Terms | Trade Heaven"
        description="Review Trade Heaven's investigation-based refund conditions, service continuation terms, and dispute mediation rules."
        keywords="Trade Heaven refund policy, trade dispute resolution terms, supplier cancellation policy, investigation-based refund conditions, inspection failure claims, trade assurance refund terms"
        canonicalUrl="https://tradeheaven.net/?view=REFUND_POLICY"
      />;
    case 'TRADE_ASSURANCE_CERTIFICATE':
      return <SEO 
        title="Trade Assurance Certificate Registry & Verification | Trade Heaven"
        description="Request an official Trade Heaven Trade Assurance Certificate ($150k–$2M USD Verification-Backed Trade Assurance coverage) or verify any certificate serial number online."
        keywords="Trade Heaven Trade Assurance Certificate, verify trade assurance certificate number, THC-2026 certificate lookup, apply for trade assurance certificate, B2B trade assurance certificate, SGS factory audit certificate, TradeHeaven certificate verification, supplier compliance credential"
        canonicalUrl="https://tradeheaven.net/?view=TRADE_ASSURANCE_CERTIFICATE"
      />;
    case 'TRADE_ASSURANCE_PROGRAM':
      return <SEO 
        title="Trade Heaven Trade Assurance Certificate — Program & Pricing"
        description="Modular, transaction-specific Trade Assurance Certificates for B2B buyers and suppliers. View pricing factors, itemized quote rules, verification, and FAQs."
        keywords="Trade Heaven Trade Assurance Certificate, B2B trade assurance pricing, modular trade protection, SGS Intertek inspection, Incoterms bank-to-bank settlement coverage, verify Trade Heaven certificate"
        canonicalUrl="https://tradeheaven.net/trade-assurance"
        jsonLd={TRADE_ASSURANCE_FAQ_JSONLD}
      />;
    case 'B2B_TRUST_CERTIFICATE':
      return <SEO 
        title="B2B Trust Certificate (7-Day Audit) | Trade Heaven"
        description="Apply for the official Trade Heaven Independent B2B Trust Certificate (7-day complete audit). Verifies ISO 9001, SOC 2, and country-specific government documents."
        keywords="Trade Heaven B2B Trust Certificate, B2B trust seal verification, ISO 9001 SOC 2 B2B certificate, country specific government registration check, GST IEC EIN VAT EORI verification, corporate verification, TradeHeaven trust badge"
        canonicalUrl="https://tradeheaven.net/?view=B2B_TRUST_CERTIFICATE"
      />;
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
      return <SEO />;
    }
    default:
      return <SEO />;
  }
};
