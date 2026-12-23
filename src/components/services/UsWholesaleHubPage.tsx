import React, { useMemo } from 'react';
import {
  Package,
  ShieldCheck,
  ArrowRight,
  Globe2,
  CheckCircle2,
  FileText,
  Building2,
  Landmark,
  SearchCheck,
} from 'lucide-react';
import { ActiveView, Product } from '../../types';
import {
  filterFreshListings,
  stripMismatchedCategoryModifiers,
} from '../../utils/catalogIntegrity';

export interface UsWholesaleCategorySpec {
  slug: string;
  title: string;
  shortTitle: string;
  htsChapter: string;
  typicalMoq: string;
  preferredIncoterms: string;
  primaryCorridors: string;
  complianceNotes: string;
  metaTitle: string;
  metaDescription: string;
  keywords: string[];
  searchTokens: string[];
  guideSections: Array<{ heading: string; body: string }>;
  checklist: string[];
  publishedAt: string;
}

export const US_WHOLESALE_CATEGORIES: UsWholesaleCategorySpec[] = [
  {
    slug: 'leather-goods-belts',
    title: 'US Wholesale Leather Goods, Belts & Saddlery',
    shortTitle: 'Leather Goods & Belts',
    htsChapter: 'HTSUS Chapter 42 (4202 / 4203)',
    typicalMoq: '250 – 1,000 units per SKU',
    preferredIncoterms: 'FOB Origin / CIF US Ports / DDP',
    primaryCorridors: 'India (Kanpur, Chennai), Italy, Turkey, Mexico → US Port of LA, Newark, Savannah',
    complianceNotes:
      'Requires US FTC country-of-origin permanent labeling, CPSIA lead/phthalate compliance for buckle hardware, and Fish & Wildlife Form 3-177 if exotic hides are declared.',
    metaTitle: 'US Wholesale Leather Goods & Belts Suppliers | Trade Heaven',
    metaDescription:
      'Source full-grain leather belts, wallets, bags, and OEM saddlery for US retail and wholesale distribution. Includes HTSUS 4203 guide, MOQ, and KYB-verified exporters.',
    keywords: ['leather', 'belt', 'belts', 'wallet', 'saddlery', 'hide', 'bag'],
    searchTokens: ['leather', 'belt', 'bag', 'wallet'],
    publishedAt: '2026-11-15T09:00:00Z',
    guideSections: [
      {
        heading: 'HTSUS Classification & Duty Planning for Leather Goods',
        body:
          'Genuine leather belts (HTSUS 4203.30) and small leather goods (HTSUS 4202) enter US ports with standard MFN duties ranging between 2.7% and 9% depending on bovine vs. textile composition. Importers sourcing from India, Mexico, or European tanneries avoid Section 301 China tariff markups while obtaining Vegetable-Tanned and LWG-certified hides.',
      },
      {
        heading: 'Quality Inspection & Private-Label OEM Benchmarks',
        body:
          'For US retail and western-wear chains, specify hide thickness (3.5mm–4.0mm full-grain cowhide), nickel-free zinc alloy buckle plating, AQL 2.5 final random inspection by SGS or Intertek, and moisture-barrier silica packaging inside master cartons.',
      },
    ],
    checklist: [
      'Confirm Leather Working Group (LWG) gold/silver tannery audit status where required by retail buyers',
      'Verify permanent stamped/sewn Country of Origin labeling per 19 CFR 134',
      'Mandate nickel-release and lead-free testing for zinc/brass belt buckles',
      'Settle via 30% T/T deposit + 70% balance against scanned Bill of Lading or Irrevocable L/C',
    ],
  },
  {
    slug: 'basmati-rice-spices',
    title: 'US Wholesale Basmati Rice, Grains & Culinary Spices',
    shortTitle: 'Basmati Rice & Spices',
    htsChapter: 'HTSUS Chapters 09 & 10 (1006.30 / 0904–0910)',
    typicalMoq: '1 x 20ft FCL (20–25 Metric Tons)',
    preferredIncoterms: 'CIF Houston / Newark / Oakland or FOB Mundra / Nhava Sheva',
    primaryCorridors: 'India, Pakistan, Vietnam → US Ports (Newark, Houston, Los Angeles, Oakland)',
    complianceNotes:
      'Subject to mandatory FDA Prior Notice (21 CFR 1.276), active FDA Food Facility Registration, FSVP Importer DUNS verification, APHIS phytosanitary certificate, and aflatoxin/pesticide residue lab COA.',
    metaTitle: 'US Wholesale Basmati Rice & Spices Importers | Trade Heaven',
    metaDescription:
      'Direct bulk sourcing for US foodservice & ethnic grocery distributors: 1121 Basmati rice, turmeric, cumin, and peppercorns with FDA Prior Notice & SGS COA.',
    keywords: ['basmati', 'rice', 'spice', 'turmeric', 'cumin', 'pepper', 'food', 'grain'],
    searchTokens: ['rice', 'basmati', 'spice', 'grain'],
    publishedAt: '2026-11-18T10:00:00Z',
    guideSections: [
      {
        heading: 'FDA Prior Notice, FSVP & Phytosanitary Documentation',
        body:
          'Every bulk container of aged 1121 Sella/Steam Basmati rice or whole spices entering US ports requires an active FDA Food Facility Registration from the milling or processing plant, FDA Prior Notice filed at least 8 hours prior to ocean arrival, and a designated US Foreign Supplier Verification Program (FSVP) Importer.',
      },
      {
        heading: 'SGS / Intertek Crop & Moisture Verification',
        body:
          'Prevent port refusal and cold-weather condensation claims by locking in moisture <= 12.5%, broken grain < 1.5%, and independent pre-shipment SGS/Intertek testing for pesticide MRLs, heavy metals, and fumigation certificates before releasing SWIFT MT103 or L/C documents.',
      },
    ],
    checklist: [
      'Verify exporter’s active 11-digit FDA Food Facility Registration (FFR) before PO signature',
      'Require SGS/Intertek Certificate of Analysis (moisture, purity, aflatoxin, pesticide MRLs)',
      'Obtain USDA APHIS-compliant Phytosanitary & Non-GMO certificates prior to vessel sailing',
      'Use Bank-to-Bank DLC at Sight or CAD (Cash Against Documents) tied to clean Bill of Lading',
    ],
  },
  {
    slug: 'industrial-machinery-parts',
    title: 'US Wholesale Industrial Machinery Parts, Valves & CNC Components',
    shortTitle: 'Industrial Machinery Parts',
    htsChapter: 'HTSUS Chapter 84 & 73 (8481 / 8483 / 8466)',
    typicalMoq: '100 – 2,500 precision units or custom batch',
    preferredIncoterms: 'FOB / CIF Savannah / Chicago / Los Angeles or DDP',
    primaryCorridors: 'India (Rajkot, Pune, Ludhiana), Germany, Taiwan, Turkey → US Midwest & Gulf Hubs',
    complianceNotes:
      'Requires 3.1 EN 10204 Material Test Certificates (MTC), ASME/ANSI/API dimensional tolerance drawings, and accurate 10-digit HTSUS classification to check Section 232 steel/aluminum or AD/CVD scope exclusions.',
    metaTitle: 'US Wholesale Industrial Machinery Parts & CNC OEM | Trade Heaven',
    metaDescription:
      'Source precision CNC machined components, industrial valves, bearings, and castings for US OEMs with ISO 9001 audits, EN 10204 3.1 MTCs, and SGS QC.',
    keywords: ['machinery', 'cnc', 'valve', 'pump', 'steel', 'casting', 'gear', 'industrial'],
    searchTokens: ['machinery', 'cnc', 'valve', 'industrial'],
    publishedAt: '2026-11-21T11:00:00Z',
    guideSections: [
      {
        heading: 'Material Traceability & First-Article Inspection (FAI)',
        body:
          'US OEMs and MRO distributors purchasing custom forged valves, hydraulic fittings, and CNC shafts require heat-number traceability mapped to EN 10204 3.1 Material Test Certificates and CMM dimensional reports on first-article samples before authorizing tooling or volume production.',
      },
      {
        heading: 'HTSUS & Tariff Diversification for US Manufacturing Supply Chains',
        body:
          'Sourcing precision castings, fasteners, and industrial hardware from audited ISO 9001 / IATF 16949 facilities in India, Taiwan, and Eastern Europe helps US buyers avoid 25% Section 301 surcharges while preserving ASTM/SAE metallurgical standards.',
      },
    ],
    checklist: [
      'Specify exact ASTM / SAE / DIN grade and surface roughness tolerances on Engineering PO',
      'Require First-Article CMM measurement report & 3.1 Material Test Certificate before mass run',
      'Verify Section 232 / AD-CVD tariff scope with a licensed US customs broker prior to dispatch',
      'Arrange pre-shipment SGS/Bureau Veritas dimensional & salt-spray/pressure test witness',
    ],
  },
  {
    slug: 'home-textiles-apparel',
    title: 'US Wholesale Home Textiles, Bedding & Private-Label Apparel',
    shortTitle: 'Home Textiles & Apparel',
    htsChapter: 'HTSUS Chapters 61, 62 & 63 (6302 / 6109)',
    typicalMoq: '500 – 2,000 sets / pieces per colorway',
    preferredIncoterms: 'FOB Origin / CIF Los Angeles / Savannah / New York',
    primaryCorridors: 'India (Panipat, Tiruppur, Karur), Bangladesh, Vietnam, Portugal → US Retail DCs',
    complianceNotes:
      'Must comply with US FTC Textile Fiber Products Identification Act, RN Number labeling, 16 CFR flammability standards, CPSIA tracking labels (if youth sizing), and UFLPA supply-chain cotton origin traceability.',
    metaTitle: 'US Wholesale Home Textiles & Apparel Manufacturers | Trade Heaven',
    metaDescription:
      'Direct mill sourcing for US hospitality & retail buyers: hotel bedding, towels, organic cotton throws, and OEM apparel with OEKO-TEX & UFLPA origin documentation.',
    keywords: ['textile', 'bedding', 'towel', 'cotton', 'apparel', 'garment', 'linen', 'home'],
    searchTokens: ['textile', 'cotton', 'apparel', 'linen'],
    publishedAt: '2026-11-25T14:00:00Z',
    guideSections: [
      {
        heading: 'UFLPA Supply-Chain Traceability & FTC Labeling for US Importers',
        body:
          'U.S. Customs and Border Protection enforces strict supply-chain documentation under the Uyghur Forced Labor Prevention Act (UFLPA) for cotton apparel and home textiles. Importers must obtain yarn-to-gin bale records, spinning mill invoices, and weaver certificates alongside OEKO-TEX Standard 100 or GOTS certifications.',
      },
      {
        heading: 'Hospitality GSM, Shrinkage & Colorfastness Benchmarks',
        body:
          'US hotel suppliers and retail buyers should contractually specify GSM weight tolerances (+/- 3%), AATCC dimensional shrinkage limits (< 5% after 5 industrial washes), and dry/wet crocking fastness verified prior to L/C presentation.',
      },
    ],
    checklist: [
      'Collect yarn origin, ginning, and spinning mill invoices for CBP UFLPA admissibility readiness',
      'Verify FTC fiber content labels, Care Instruction symbols (ASTM D5489), and US RN number',
      'Mandate OEKO-TEX Standard 100 / GOTS certificate verification for chemical safety',
      'Use Bank-to-Bank Documentary Letter of Credit (DLC) with SGS AQL 2.5 inspection release',
    ],
  },
];

export function buildUsWholesaleArticleJsonLd(cat: UsWholesaleCategorySpec): Record<string, any> {
  const url = `https://tradeheaven.net/us-wholesale/${cat.slug}`;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Trade Heaven', item: 'https://tradeheaven.net/' },
          { '@type': 'ListItem', position: 2, name: 'US Wholesale Sourcing', item: 'https://tradeheaven.net/us-wholesale' },
          { '@type': 'ListItem', position: 3, name: cat.shortTitle, item: url },
        ],
      },
      {
        '@type': 'Article',
        '@id': `${url}#article`,
        headline: cat.title,
        description: cat.metaDescription,
        datePublished: cat.publishedAt,
        dateModified: cat.publishedAt,
        articleSection: 'US Wholesale Procurement',
        mainEntityOfPage: { '@type': 'WebPage', '@id': url },
        author: {
          '@type': 'Organization',
          name: 'Trade Heaven US Corridor Desk',
          url: 'https://tradeheaven.net/',
        },
        publisher: {
          '@type': 'Organization',
          name: 'Trade Heaven',
          url: 'https://tradeheaven.net/',
          logo: { '@type': 'ImageObject', url: 'https://tradeheaven.net/logo.png' },
        },
      },
    ],
  };
}

interface UsWholesaleHubPageProps {
  slug?: string | null;
  products: Product[];
  onNavigate: (view: ActiveView | string, params?: Record<string, any>) => void;
  onSelectSlug: (slug: string | null) => void;
  onSelectProduct: (product: Product) => void;
  onOpenCreateRfq: () => void;
}

export const UsWholesaleHubPage: React.FC<UsWholesaleHubPageProps> = ({
  slug,
  products,
  onNavigate,
  onSelectSlug,
  onSelectProduct,
  onOpenCreateRfq,
}) => {
  const activeSpec = useMemo(
    () => US_WHOLESALE_CATEGORIES.find((c) => c.slug === slug) || null,
    [slug]
  );

  const matchedProducts = useMemo(() => {
    const tokens = activeSpec
      ? activeSpec.keywords
      : ['leather', 'basmati', 'rice', 'spice', 'machinery', 'valve', 'textile', 'cotton', 'apparel'];
    const cleaned = filterFreshListings(products || []).map((p) => ({
      ...p,
      title: stripMismatchedCategoryModifiers(p.title, p.category, p.subCategory) || p.title,
    }));
    return cleaned
      .filter((p) => {
        const hay = `${p.title} ${p.category} ${p.subCategory} ${p.description}`.toLowerCase();
        return tokens.some((tok) => hay.includes(tok));
      })
      .slice(0, 6);
  }, [products, activeSpec]);

  return (
    <main className="w-full min-h-screen bg-slate-50 text-slate-900">
      {/* Header Banner */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-5">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-700 bg-blue-50 border border-blue-200 rounded-md px-3 py-1">
            <Globe2 className="w-4 h-4 text-blue-600 shrink-0" />
            <span>US Wholesale Import Playbooks &amp; Verified Exporters</span>
          </div>

          <h1 className="text-2xl sm:text-4xl font-black text-[#0F294D] tracking-tight leading-tight">
            {activeSpec
              ? activeSpec.title
              : 'US Wholesale Sourcing Directories — High-Demand Import Categories'}
          </h1>

          <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-3xl">
            {activeSpec
              ? `${activeSpec.metaDescription} HTSUS Classification: ${activeSpec.htsChapter}. Typical MOQ: ${activeSpec.typicalMoq}.`
              : 'Direct factory-to-US-port sourcing guides for American importers, distributors, and retail buyers. Explore HTSUS customs classifications, ISF 10+2 readiness, MOQ tiers, and KYB-verified global suppliers.'}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={onOpenCreateRfq}
              className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-lg bg-[#0F294D] hover:bg-blue-900 text-white text-sm font-bold transition-colors cursor-pointer"
            >
              <FileText className="w-4 h-4 shrink-0" />
              <span>Post US Import RFQ</span>
            </button>
            {activeSpec ? (
              <button
                type="button"
                onClick={() => onSelectSlug(null)}
                className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-lg bg-white hover:bg-slate-50 text-[#0F294D] border border-slate-300 text-sm font-bold transition-colors cursor-pointer"
              >
                <span>View All US Wholesale Categories</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate('CORRIDORS')}
                className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-lg bg-white hover:bg-slate-50 text-[#0F294D] border border-slate-300 text-sm font-bold transition-colors cursor-pointer"
              >
                <span>View US / CA / EU Trade Corridors</span>
              </button>
            )}
          </div>
        </div>
      </section>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 space-y-10 sm:space-y-12">
        {/* Category Navigation Pills (existing border/card style) */}
        <section className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xs space-y-5">
          <h2 className="text-lg sm:text-xl font-extrabold text-[#0F294D]">
            {activeSpec ? 'Explore All US Import Sectors' : 'Core US Wholesale Import Corridors'}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {US_WHOLESALE_CATEGORIES.map((cat) => {
              const isSelected = activeSpec?.slug === cat.slug;
              return (
                <article
                  key={cat.slug}
                  className={`rounded-xl p-5 border transition-colors flex flex-col justify-between space-y-3 ${
                    isSelected
                      ? 'bg-blue-50/70 border-blue-400'
                      : 'bg-slate-50 border-slate-200 hover:border-blue-300'
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-blue-700">
                      {cat.htsChapter}
                    </div>
                    <h3 className="text-base font-bold text-slate-900">{cat.shortTitle}</h3>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                      {cat.metaDescription}
                    </p>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-200/80 text-xs">
                    <span className="font-semibold text-slate-700">MOQ: {cat.typicalMoq}</span>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectSlug(cat.slug);
                        if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="inline-flex items-center gap-1 font-bold text-[#0F294D] hover:text-blue-700 cursor-pointer"
                    >
                      <span>{isSelected ? 'Selected Guide' : 'Open US Sourcing Guide'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Detailed Category Playbook when a slug is selected */}
        {activeSpec && (
          <section className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xs space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-slate-50 border border-slate-200 rounded-xl p-5">
              <div>
                <div className="text-xs font-bold uppercase text-slate-500">HTSUS Chapter</div>
                <div className="text-sm font-bold text-[#0F294D] mt-1">{activeSpec.htsChapter}</div>
              </div>
              <div>
                <div className="text-xs font-bold uppercase text-slate-500">Incoterms &amp; Settlement</div>
                <div className="text-sm font-bold text-[#0F294D] mt-1">{activeSpec.preferredIncoterms}</div>
              </div>
              <div>
                <div className="text-xs font-bold uppercase text-slate-500">Primary Supply Corridors</div>
                <div className="text-sm font-bold text-[#0F294D] mt-1">{activeSpec.primaryCorridors}</div>
              </div>
            </div>

            <div className="space-y-5">
              {activeSpec.guideSections.map((sec) => (
                <article key={sec.heading} className="space-y-2">
                  <h2 className="text-lg sm:text-xl font-extrabold text-[#0F294D]">{sec.heading}</h2>
                  <p className="text-sm sm:text-base text-slate-600 leading-relaxed">{sec.body}</p>
                </article>
              ))}
            </div>

            <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-5 space-y-3">
              <h3 className="text-base font-bold text-[#0F294D] flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-blue-700 shrink-0" />
                <span>US Importer Compliance &amp; Settlement Checklist</span>
              </h3>
              <ul className="space-y-2">
                {activeSpec.checklist.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-sm text-slate-700">
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <p className="text-xs text-slate-600 pt-1">{activeSpec.complianceNotes}</p>
            </div>
          </section>
        )}

        {/* Matching Verified Inventory */}
        {matchedProducts.length > 0 && (
          <section className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xs space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-extrabold text-[#0F294D]">
                  Verified Exporter Listings {activeSpec ? `— ${activeSpec.shortTitle}` : ''}
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 mt-1">
                  Cross-checked by category integrity rules for US wholesale procurement.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('PRODUCT_DIRECTORY', activeSpec ? { search: activeSpec.searchTokens[0] } : undefined)}
                className="inline-flex items-center gap-1.5 text-sm font-bold text-blue-700 hover:text-blue-900 cursor-pointer"
              >
                <span>Browse Full Catalog</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {matchedProducts.map((product) => (
                <article
                  key={product.id}
                  onClick={() => onSelectProduct(product)}
                  className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2.5 hover:border-blue-400 transition-colors cursor-pointer flex flex-col justify-between"
                >
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-blue-700">
                      {product.category}
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 line-clamp-2">{product.title}</h3>
                    <div className="text-xs text-slate-600 flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{product.supplierName} ({product.supplierCountry})</span>
                    </div>
                  </div>
                  <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-xs">
                    <span className="font-bold text-[#0F294D]">
                      {product.fobPriceUsd ? `$${product.fobPriceUsd} FOB` : product.priceRangeUsd || 'Factory Quote'}
                    </span>
                    <span className="text-slate-600">
                      MOQ: {product.moq || product.minOrderQuantity || 'Contact'}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* Settlement Banner */}
        <section className="bg-[#0F294D] text-white rounded-2xl p-6 sm:p-8 shadow-sm border border-blue-900">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-8 space-y-2">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-200">
                <Landmark className="w-4 h-4 shrink-0" />
                <span>Direct Bank-to-Bank Trade Settlement</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-black tracking-tight">
                Import Into US Ports With Verified Exporters &amp; SGS Inspection
              </h2>
              <p className="text-sm text-slate-200 leading-relaxed">
                Trade Heaven connects verified buyers and audited suppliers without holding client
                funds. All cargo settles bank-to-bank via SWIFT MT103 / T/T, Documentary Letter of Credit
                (DLC), SBLC, or CAD after agreed inspection milestones.
              </p>
            </div>
            <div className="lg:col-span-4 flex flex-col gap-3">
              <button
                type="button"
                onClick={() => onNavigate('VERIFICATION_STANDARDS')}
                className="w-full h-11 px-5 rounded-lg bg-white hover:bg-slate-100 text-[#0F294D] font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <SearchCheck className="w-4 h-4 shrink-0" />
                <span>View Verification Standards</span>
              </button>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
};

export default UsWholesaleHubPage;
