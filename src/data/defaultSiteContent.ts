import type { CustomPageDefinition } from '../types/customPageTypes';
export type { CustomPageDefinition } from '../types/customPageTypes';

export interface TierPlanCMS {
  id: string;
  name: string;
  badgeColor: string;
  description: string;
  annualUsd: number;
  monthlyUsd: number;
  dailyQuotes: string;
  catalogListings: string;
  escrowFee: string;
  features: string[];
  popular: boolean;
  cta: string;
}

export interface CreditPackCMS {
  id: string;
  name: string;
  credits: number;
  priceUsd: number;
  costPerQuote: string;
  popular: boolean;
  description: string;
}

export interface FaqItemCMS {
  q: string;
  a: string;
}

export interface H2HFeatureCMS {
  number: string;
  title: string;
  description: string;
  color: string;
}

export interface TestimonialCMS {
  id: string;
  name: string;
  title: string;
  company: string;
  country: string;
  countryFlag: string;
  avatar: string;
  quote: string;
  rating: number;
  verifiedDealSize: string;
  category: string;
}

export interface TradeSpecialistCMS {
  name: string;
  title: string;
  quote: string;
  avatar: string;
  badge: string;
}

export interface EscrowMilestoneCMS {
  step: string;
  title: string;
  description: string;
  tag: string;
}

export interface CategoryItemCMS {
  id: string;
  name: string;
  description: string;
  iconName: string;
  image: string;
  badge?: string;
  productCount: string;
}

export interface SectionGridLayoutConfig {
  layoutMode?: 'GRID' | 'CAROUSEL';
  columns: number;
  rows: number;
  itemCount: number;
  autoSyncCount?: boolean;
  autoSlide?: boolean;
  autoSlideIntervalMs?: number;
}

export type HeroColumnId = 'categories' | 'banner' | 'quickRfq';

export const DEFAULT_HERO_COLUMNS_ORDER: HeroColumnId[] = ['categories', 'banner', 'quickRfq'];

export type BuiltInHomepageSectionId =
  | 'hero'
  | 'announcementBanner'
  | 'recentRfqs'
  | 'featuredProducts'
  | 'companyAds'
  | 'tradeEvents'
  | 'sectorShowcases'
  | 'inlineRfqForm'
  | 'categoryShowcase'
  | 'newlyRegistered'
  | 'verifiedSuppliers'
  | 'onboardingBanner'
  | 'faqSection'
  | 'whyChooseSection'
  | 'regionBar';

export const DEFAULT_HOMEPAGE_SECTION_ORDER: string[] = [
  'hero',
  'announcementBanner',
  'recentRfqs',
  'featuredProducts',
  'companyAds',
  'tradeEvents',
  'sectorShowcases',
  'inlineRfqForm',
  'categoryShowcase',
  'newlyRegistered',
  'verifiedSuppliers',
  'onboardingBanner',
  'faqSection',
  'whyChooseSection',
  'regionBar'
];

export interface HomepageSectionStyleConfig {
  surface?: 'default' | 'white' | 'slate' | 'navy' | 'amber';
  padding?: 'compact' | 'normal' | 'spacious';
  align?: 'left' | 'center';
  customEyebrow?: string;
  customHeading?: string;
  customSubheading?: string;
  customCtaLabel?: string;
}

export interface CustomPromoBlockConfig {
  id: string;
  eyebrow?: string;
  title: string;
  subtitle?: string;
  body?: string;
  imageUrl?: string;
  ctaLabel?: string;
  ctaView?: string;
  layout?: 'banner' | 'split' | 'card';
  surface?: 'white' | 'slate' | 'navy' | 'amber';
}

export interface SiteSectionLayouts {
  featuredProducts: SectionGridLayoutConfig;
  recentRfqs: SectionGridLayoutConfig;
  categoryShowcase: SectionGridLayoutConfig;
  verifiedSuppliers: SectionGridLayoutConfig;
  sectorShowcases?: SectionGridLayoutConfig;
  newlyRegisteredCompanies?: SectionGridLayoutConfig;
  productsDirectory: SectionGridLayoutConfig;
  buyLeadsDirectory: SectionGridLayoutConfig;
  suppliersDirectory: SectionGridLayoutConfig;
}

export const DEFAULT_SITE_SECTION_LAYOUTS: SiteSectionLayouts = {
  featuredProducts: {
    layoutMode: 'CAROUSEL',
    columns: 4,
    rows: 1,
    itemCount: 12,
    autoSyncCount: false,
    autoSlide: true,
    autoSlideIntervalMs: 4500
  },
  recentRfqs: {
    layoutMode: 'GRID',
    columns: 2,
    rows: 10,
    itemCount: 20,
    autoSyncCount: false,
    autoSlide: true,
    autoSlideIntervalMs: 5200
  },
  categoryShowcase: {
    layoutMode: 'GRID',
    columns: 3,
    rows: 4,
    itemCount: 12,
    autoSyncCount: true
  },
  verifiedSuppliers: {
    layoutMode: 'GRID',
    columns: 3,
    rows: 2,
    itemCount: 6,
    autoSyncCount: true
  },
  sectorShowcases: {
    layoutMode: 'GRID',
    columns: 4,
    rows: 1,
    itemCount: 4,
    autoSyncCount: true
  },
  newlyRegisteredCompanies: {
    layoutMode: 'GRID',
    columns: 4,
    rows: 2,
    itemCount: 8,
    autoSyncCount: true
  },
  productsDirectory: {
    layoutMode: 'GRID',
    columns: 4,
    rows: 13,
    itemCount: 50,
    autoSyncCount: false
  },
  buyLeadsDirectory: {
    layoutMode: 'GRID',
    columns: 3,
    rows: 7,
    itemCount: 20,
    autoSyncCount: false
  },
  suppliersDirectory: {
    layoutMode: 'GRID',
    columns: 3,
    rows: 17,
    itemCount: 50,
    autoSyncCount: false
  }
};

export interface SectorShowcaseDefinition {
  id: string;
  title: string;
  keywords: string[];
}

export const DEFAULT_SECTOR_SHOWCASES: SectorShowcaseDefinition[] = [
  {
    id: 'sector-agriculture',
    title: 'AGRICULTURE & FOOD',
    keywords: ['agriculture', 'rice', 'grain', 'spice', 'food', 'seed', 'edible oil', 'cooking oil', 'sunflower oil', 'palm oil', 'agro', 'vanilla', 'shrimp', 'sugar', 'mango', 'cashew']
  },
  {
    id: 'sector-machinery',
    title: 'MACHINERY & INDUSTRIAL',
    keywords: ['machinery', 'industrial', 'machine', 'pump', 'cnc', 'generator', 'equipment', 'excavator', 'chipper', 'foundry', 'conveyor', 'trench']
  },
  {
    id: 'sector-apparel',
    title: 'APPAREL & TEXTILES',
    keywords: ['apparel', 'textile', 'garment', 'cotton', 'fabric', 'clothing', 'jacket', 'wear', 'leather', 'denim', 'embroidery', 'belt']
  },
  {
    id: 'sector-beauty',
    title: 'BEAUTY, MEDICAL & PERSONAL CARE',
    keywords: ['beauty', 'cosmetic', 'skin', 'personal care', 'hair', 'soap', 'medical', 'health', 'diagnostic', 'surgical', 'dermal']
  },
  {
    id: 'sector-packaging',
    title: 'PACKAGING, CHEMICALS & MINERALS',
    keywords: ['packaging', 'chemical', 'mineral', 'jade', 'polymer', 'bottle', 'solvent', 'steel', 'metal', 'copper', 'coal', 'en590', 'diesel']
  },
  {
    id: 'sector-home-garden',
    title: 'HOME, ELECTRONICS & SOLAR',
    keywords: ['home', 'solar', 'electronic', 'led', 'battery', 'pcb', 'pool', 'swimming', 'spa', 'inverter', 'generation']
  }
];

export interface HomepageDisplayConfig {
  featuredProductsMode: 'AUTO_LATEST' | 'PINNED_FIRST' | 'PINNED_ONLY';
  pinnedProductIds: string[];
  hiddenProductIds: string[];
  featuredRfqsMode: 'AUTO_LATEST' | 'PINNED_FIRST' | 'PINNED_ONLY';
  pinnedRfqIds: string[];
  hiddenRfqIds: string[];
  pinnedSupplierIds: string[];
  hiddenSupplierIds: string[];
  pinnedCategoryIds?: string[];
  hiddenCategoryIds?: string[];
  sectorShowcasesConfig?: Record<
    string,
    {
      pinnedSupplierIds?: string[];
      hiddenSupplierIds?: string[];
      pinnedProductIds?: string[];
      hiddenProductIds?: string[];
      supplierCount?: number;
      productCount?: number;
    }
  >;
  sectionOrder?: string[];
  heroColumnsOrder?: HeroColumnId[];
  heroColumnVisibility?: {
    categories: boolean;
    banner: boolean;
    quickRfq: boolean;
  };
  sectionStyles?: Record<string, HomepageSectionStyleConfig>;
  customBlocks?: CustomPromoBlockConfig[];
  sectionVisibility: {
    hero?: boolean;
    announcementBanner: boolean;
    recentRfqs: boolean;
    featuredProducts: boolean;
    companyAds?: boolean;
    tradeEvents?: boolean;
    sectorShowcases?: boolean;
    inlineRfqForm?: boolean;
    categoryShowcase: boolean;
    newlyRegistered?: boolean;
    verifiedSuppliers: boolean;
    onboardingBanner: boolean;
    faqSection: boolean;
    whyChooseSection: boolean;
    regionBar: boolean;
    [key: string]: boolean | undefined;
  };
  sectionLayouts?: SiteSectionLayouts;
}

export const DEFAULT_HOMEPAGE_DISPLAY_CONFIG: HomepageDisplayConfig = {
  featuredProductsMode: 'PINNED_FIRST',
  pinnedProductIds: [],
  hiddenProductIds: [],
  featuredRfqsMode: 'PINNED_FIRST',
  pinnedRfqIds: [],
  hiddenRfqIds: [],
  pinnedSupplierIds: [],
  hiddenSupplierIds: [],
  pinnedCategoryIds: [],
  hiddenCategoryIds: [],
  sectorShowcasesConfig: {},
  sectionOrder: [...DEFAULT_HOMEPAGE_SECTION_ORDER],
  heroColumnsOrder: [...DEFAULT_HERO_COLUMNS_ORDER],
  heroColumnVisibility: {
    categories: true,
    banner: true,
    quickRfq: true
  },
  sectionStyles: {},
  customBlocks: [],
  sectionVisibility: {
    hero: true,
    announcementBanner: true,
    recentRfqs: true,
    featuredProducts: true,
    companyAds: true,
    tradeEvents: true,
    sectorShowcases: true,
    inlineRfqForm: true,
    categoryShowcase: true,
    newlyRegistered: false,
    verifiedSuppliers: true,
    onboardingBanner: true,
    faqSection: true,
    whyChooseSection: true,
    regionBar: true
  },
  sectionLayouts: {
    featuredProducts: { ...DEFAULT_SITE_SECTION_LAYOUTS.featuredProducts },
    recentRfqs: { ...DEFAULT_SITE_SECTION_LAYOUTS.recentRfqs },
    categoryShowcase: { ...DEFAULT_SITE_SECTION_LAYOUTS.categoryShowcase },
    verifiedSuppliers: { ...DEFAULT_SITE_SECTION_LAYOUTS.verifiedSuppliers },
    sectorShowcases: { ...DEFAULT_SITE_SECTION_LAYOUTS.sectorShowcases! },
    newlyRegisteredCompanies: { ...DEFAULT_SITE_SECTION_LAYOUTS.newlyRegisteredCompanies! },
    productsDirectory: { ...DEFAULT_SITE_SECTION_LAYOUTS.productsDirectory },
    buyLeadsDirectory: { ...DEFAULT_SITE_SECTION_LAYOUTS.buyLeadsDirectory },
    suppliersDirectory: { ...DEFAULT_SITE_SECTION_LAYOUTS.suppliersDirectory }
  }
};

export interface SiteContent {
  brand: {
    siteName: string;
    siteTagline: string;
    logoBadge: string;
    topBarAnnouncement: string;
    supportEmail: string;
    supportPhone: string;
    whatsappNumber: string;
    whatsappUrl: string;
    officeAddress: string;
    escrowBadgeNotice: string;
    countriesNotice: string;
  };
  homepage: {
    announcementTicker: string;
    heroHeadline: string;
    heroHeadlineGradient: string;
    heroSubheadline: string;
    heroTrustEyebrow: string;
    heroBgImage: string;
    heroSlides?: HeroBannerSlideCMS[];
    searchPlaceholder: string;
    tradeSpecialist: TradeSpecialistCMS;
    bannerImageCol1: string;
    bannerTitleCol1: string;
    bannerDescCol1: string;
    bannerImageCol2: string;
    bannerTitleCol2: string;
    bannerSubtitleCol2: string;
    bannerBadgeCol2: string;
    bannerImageCol3: string;
    bannerTitleCol3: string;
    bannerDescCol3: string;
    verifiedBuyersCount: string;
    verifiedBuyersLabel: string;
    activeSuppliersCount: string;
    activeSuppliersLabel: string;
    supportedCountriesCount: string;
    supportedCountriesLabel: string;
    tradeVolumeGmv: string;
    tradeVolumeGmvLabel: string;
    h2hHeadline: string;
    h2hSubheadline: string;
    h2hPillBadge: string;
    h2hButtonText: string;
    h2hFeatures: H2HFeatureCMS[];
    featuredCategoriesHeading: string;
    featuredCategoriesSubheading: string;
    categoriesList: CategoryItemCMS[];
    flashDealsHeading: string;
    flashDealsSubheading: string;
    testimonialsHeading: string;
    testimonialsSubheading: string;
    testimonials: TestimonialCMS[];
    onboardingBannerImage?: string;
    onboardingBannerTitle?: string;
    onboardingBannerHighlight?: string;
    onboardingBannerDesc?: string;
  };
  homepageDisplayConfig?: HomepageDisplayConfig;
  productsPage: {
    title: string;
    subtitle: string;
    bannerImageUrl: string;
    badgeText: string;
    ctaBannerTitle: string;
    ctaBannerDesc: string;
    ctaButtonText: string;
  };
  buyLeadsPage: {
    title: string;
    subtitle: string;
    bannerImageUrl: string;
    badgeText: string;
    urgentNoticeText: string;
    postRfqButtonText: string;
  };
  suppliersPage: {
    title: string;
    subtitle: string;
    bannerImageUrl: string;
    badgeText: string;
    auditGuaranteeText: string;
  };
  postRfqPage: {
    title: string;
    subtitle: string;
    bannerImageUrl: string;
    badgeText: string;
    step1Title: string;
    step2Title: string;
    step3Title: string;
    guaranteeText: string;
  };
  postSellOfferPage: {
    title: string;
    subtitle: string;
    bannerImageUrl: string;
    badgeText: string;
    sellerNotice: string;
    complianceTip: string;
  };
  premiumPlansPage: {
    title: string;
    subtitle: string;
    bannerImageUrl: string;
    annualDiscountBadge: string;
    tiers: TierPlanCMS[];
    creditPacks: CreditPackCMS[];
    faqs: FaqItemCMS[];
    vipConsultingHeadline: string;
    vipConsultingDescription: string;
    vipConsultingButtonText: string;
  };
  escrowPolicy: {
    title: string;
    subtitle: string;
    bankRailNotice: string;
    guaranteeNotice: string;
    milestones: EscrowMilestoneCMS[];
    refundTermsSnippet: string;
  };
  clientAdminPage: {
    title: string;
    subtitle: string;
    wireInstructionsNotice: string;
    treasuryGuarantee: string;
  };
  tradeToolsPage: {
    title: string;
    subtitle: string;
    incotermsDesc: string;
    cbmDesc: string;
    piGeneratorDesc: string;
  };
  headerAndFooter: {
    headerEscrowNotice: string;
    headerCountriesNotice: string;
    footerTagline: string;
    footerMission: string;
    footerCopyright: string;
    footerIsoText: string;
    footerSupportEmail: string;
    footerSupportPhone: string;
    footerHeadquarters: string;
  };
  customPages?: CustomPageDefinition[];
}

export interface HeroBannerSlideCMS {
  id: string;
  eyebrow: string;
  title: string;
  highlight: string;
  suffix: string;
  subtitle: string;
  image: string;
  imageAlt: string;
  primaryCta: string;
  primaryAction: 'PRODUCTS' | 'SUPPLIERS' | 'RFQS';
  secondaryCta: string;
  searchHint: string;
}

export const DEFAULT_HERO_BANNER_SLIDES: HeroBannerSlideCMS[] = [
  {
    id: 'global-logistics',
    eyebrow: 'Global B2B Trade Portal · 200+ Countries',
    title: 'Connect Directly With',
    highlight: 'Verified Manufacturers',
    suffix: '& Bulk Importers',
    subtitle:
      'Source wholesale factory inventory, submit bulk RFQs, and compare FOB / CIF container rates on one unified B2B marketplace.',
    image: '',
    imageAlt: 'International maritime container terminal shipping freight globally',
    primaryCta: 'Source Products',
    primaryAction: 'PRODUCTS',
    secondaryCta: 'Post Buy Offer',
    searchHint: ''
  },
  {
    id: 'industrial-machinery',
    eyebrow: 'ISO 9001 & CE Audited Factories',
    title: 'Precision Machinery &',
    highlight: 'Industrial Automation',
    suffix: 'Direct Exporters',
    subtitle:
      'Access audited CNC machining centers, solar energy plants, and heavy equipment manufacturers with direct trade protection.',
    image: '',
    imageAlt: 'Modern precision CNC manufacturing plant floor with robotic automation',
    primaryCta: 'Browse Machinery',
    primaryAction: 'SUPPLIERS',
    secondaryCta: 'Post Buy Offer',
    searchHint: 'Industrial Machinery & Automation'
  },
  {
    id: 'agro-commodities',
    eyebrow: 'High-Volume Bulk Export Hub',
    title: 'Bulk Agricultural &',
    highlight: 'Wholesale Commodities',
    suffix: 'Verified Supply',
    subtitle:
      'Explore 1121 Basmati rice, refined oils, raw cotton, and bulk agro commodities from certified primary exporters.',
    image: '',
    imageAlt: 'Global agricultural commodities export warehouse with inspected grain samples',
    primaryCta: 'View Active RFQs',
    primaryAction: 'RFQS',
    secondaryCta: 'Post Buy Offer',
    searchHint: 'Farm Products - Grains, Fruits etc'
  }
];

export const DEFAULT_SITE_CONTENT: SiteContent = {
  brand: {
    siteName: "Trade Heaven",
    siteTagline: "Global B2B Marketplace & Verified Exporters Network",
    logoBadge: "VERIFIED TRADE",
    topBarAnnouncement: "Exclusive Deal: 2026 Global Sourcing Expo online passes now active • 0% Trade Protection fee for first $50,000 container orders",
    supportEmail: "support@tradeheaven.net",
    supportPhone: "+1 (800) 555-TRADE / +91 85329 34479",
    whatsappNumber: "+91 85329 34479",
    whatsappUrl: "https://wa.me/918532934479?text=Hello%20Trade%20Heaven,%20I%20am%20inquiring%20about%20verified%20suppliers,%20RFQs,%20and%20B2B%20trade.",
    officeAddress: "TradeHeaven Ecom Solution LLP, B-18424, Gauri Ganj, Auraiya Road, In Front Of Anshik Motor, Dibiyapur, Auraiya, Uttar Pradesh 206244, India",
    escrowBadgeNotice: "KYB Verified / Documents Checked — verification + inspection coordination, bank-to-bank settlement; not payment cover and no fund holding",
    countriesNotice: "USA, Canada, UK & Europe Focus"
  },
  homepage: {
    announcementTicker: "Exclusive Deal: 2026 Global Sourcing Expo online passes now active • 0% Trade Protection fee for first $50,000 container orders",
    heroHeadline: "Close Trade Deals With",
    heroHeadlineGradient: "Verified Global Buyers & Bulk RFQs",
    heroSubheadline: "Direct Bank-to-Bank Trade Settlement (SWIFT MT103 / T/T, DLC, SBLC, CAD) + KYB Verification & SGS/Intertek Inspection Support for audited global suppliers and buyers.",
    heroTrustEyebrow: "Audited Global Manufacturers • Real-Time FOB & CIF Sourcing • Trade Assurance",
    heroBgImage: "/assets/uploads/trade-heaven-bulk-espo-blend-crude-oil-tanker-car-72b2926c6210.webp",
    heroSlides: DEFAULT_HERO_BANNER_SLIDES,
    searchPlaceholder: "Search 500,000+ products, factory OEM services, CAS numbers, or HS codes...",
    tradeSpecialist: {
      name: "Elena Rostova",
      title: "Global Sourcing Director",
      quote: "Assisting enterprise buyers with verified factory matchmaking & Incoterms CIF logistics.",
      avatar: "/assets/uploads/category-machinery-industrial.jpg",
      badge: "Verified Trade Specialist"
    },
    bannerImageCol1: "/assets/uploads/trade-heaven-bulk-espo-blend-crude-oil-tanker-car-72b2926c6210.webp",
    bannerTitleCol1: "Verified Container Sourcing",
    bannerDescCol1: "Direct FOB / CIF container shipments with factory document checks.",
    bannerImageCol2: "/assets/uploads/category-machinery-industrial.jpg",
    bannerTitleCol2: "2026 Global Sourcing & Manufacturing Expo",
    bannerSubtitleCol2: "Connect directly with 10,000+ verified Asian & European production plants.",
    bannerBadgeCol2: "FEATURED GLOBAL TRADE EVENT",
    bannerImageCol3: "https://tradeheaven.net/assets/uploads/category-machinery-industrial.jpg",
    bannerTitleCol3: "Gold Exporter Membership",
    bannerDescCol3: "Get 30 daily high-priority quotes and first-page catalog placement.",
    verifiedBuyersCount: "5,200,000+",
    verifiedBuyersLabel: "Verified Importers & Procurement Officers",
    activeSuppliersCount: "480,000+",
    activeSuppliersLabel: "Audited Production Plants & Factories",
    supportedCountriesCount: "184+",
    supportedCountriesLabel: "Active Maritime Export Corridors",
    tradeVolumeGmv: "$142,850,000+",
    tradeVolumeGmvLabel: "KYB-Verified Bank-to-Bank Container Orders (2025-26)",
    h2hHeadline: "Personalized International Export Management & Matchmaking",
    h2hSubheadline: "Unlike generic directory listings, Trade Heaven provides every enterprise exporter and high-volume buyer with a dedicated International Export Manager (IEM) to coordinate communication, verify contracts, and ensure smooth delivery.",
    h2hPillBadge: "Trade Heaven H2H (Human-to-Human) & IEM Advantage",
    h2hButtonText: "Speak with an IEM Specialist",
    h2hFeatures: [
      {
        number: "01",
        title: "H2H Account Management",
        description: "Dedicated Key Account Managers assist with quote translations, buyer verification, follow-ups, and negotiation support.",
        color: "bg-blue-600"
      },
      {
        number: "02",
        title: "IEM Strategic Advisory",
        description: "Export market intelligence, pricing strategy benchmarked against global trade flows, and regulatory compliance consulting.",
        color: "bg-emerald-600"
      },
      {
        number: "03",
        title: "D2D Direct Sourcing",
        description: "Direct connection to active purchasing agents without middleman markups, ensuring transparent wholesale FOB rates.",
        color: "bg-amber-500"
      },
      {
        number: "04",
        title: "KYB Verification & SGS/Intertek Inspection",
        description: "Direct Bank-to-Bank Trade Settlement (SWIFT MT103 / T/T, DLC, SBLC, CAD) paired with KYB verification and SGS/Intertek inspection support against verified Bill of Lading (B/L) release.",
        color: "bg-purple-600"
      }
    ],
    featuredCategoriesHeading: "Explore Verified Industrial Sectors & Raw Materials",
    featuredCategoriesSubheading: "Browse over 450+ sub-sectors with direct manufacturer contact and compliance documentation.",
    categoriesList: [
      {
        id: "cat-leather-belts",
        name: "Leather Belts & Genuine Leather Goods",
        description: "Full-grain cowhide belts, buffalo grain dress belts, scaffolding tool belts, exotic crocodile belts.",
        iconName: "Briefcase",
        image: "/assets/uploads/trade-heaven-custom-private-label-full-grain-cowh-a43b7b7269e6.webp",
        badge: "Verified Tannery",
        productCount: "2,420+ Products"
      },
      {
        id: "cat-1",
        name: "Machinery & Industrial Equipment",
        description: "CNC milling machines, packaging lines, hydraulic presses, automation.",
        iconName: "Cpu",
        image: "https://tradeheaven.net/assets/uploads/category-machinery-industrial.jpg",
        badge: "Top Sourced",
        productCount: "48,200+ Products"
      },
      {
        id: "cat-2",
        name: "Automotive & Electric Vehicles",
        description: "EV battery cells, charging stations, Tier-1 brake assemblies, alloy wheels.",
        iconName: "Car",
        image: "/assets/uploads/category-automotive-ev.jpg",
        badge: "High Growth",
        productCount: "32,900+ Products"
      },
      {
        id: "cat-3",
        name: "Electronics & Semiconductors",
        description: "SMD microcontrollers, OLED display panels, power transformers, sensors.",
        iconName: "Radio",
        image: "https://tradeheaven.net/assets/uploads/category-electronics-semiconductors.jpg",
        badge: "Verified OEM",
        productCount: "64,100+ Products"
      },
      {
        id: "cat-4",
        name: "Chemicals & Raw Polymers",
        description: "Industrial solvents, HDPE resins, specialty pigments, organic additives.",
        iconName: "FlaskConical",
        image: "/assets/uploads/category-chemicals-polymers.jpg",
        badge: "REACH Compliant",
        productCount: "28,500+ Products"
      },
      {
        id: "cat-5",
        name: "Textiles, Garments & Leather Accessories",
        description: "Genuine leather belts, organic cotton yarns, technical outerwear, wallets & bags.",
        iconName: "Scissors",
        image: "https://tradeheaven.net/assets/uploads/category-textiles-garments.jpg",
        badge: "LWG / OEKO-TEX",
        productCount: "52,400+ Products"
      },
      {
        id: "cat-6",
        name: "Renewable Energy & Solar",
        description: "Tier-1 N-Type TOPCon solar panels, commercial hybrid inverters, BESS.",
        iconName: "Sun",
        image: "https://tradeheaven.net/assets/uploads/category-renewable-solar.jpg",
        badge: "CE / TÜV Certified",
        productCount: "19,800+ Products"
      },
      {
        id: "cat-7",
        name: "Agriculture & Agro Commodities",
        description: "Refined ICUMSA 45 sugar, Non-GMO soy, Robusta coffee, cashew nuts.",
        iconName: "Wheat",
        image: "https://tradeheaven.net/assets/uploads/category-agriculture-agro.jpg",
        badge: "Phytosanitary Cert",
        productCount: "41,300+ Products"
      },
      {
        id: "cat-8",
        name: "Medical & Diagnostic Supplies",
        description: "Nitrile examination gloves, hospital ICU patient monitors, surgical drape sets.",
        iconName: "Stethoscope",
        image: "https://tradeheaven.net/assets/uploads/category-medical-diagnostics.jpg",
        badge: "FDA 510(k) / CE",
        productCount: "15,700+ Products"
      },
      {
        id: "cat-9",
        name: "Building & Construction Materials",
        description: "Deformed steel rebar, porcelain floor tiles, extruded aluminum profiles.",
        iconName: "Box",
        image: "https://tradeheaven.net/assets/uploads/category-building-construction.jpg",
        badge: "ASTM / ISO",
        productCount: "37,000+ Products"
      }
    ],
    flashDealsHeading: "Limited-Time Factory Direct Flash Deals",
    flashDealsSubheading: "Discounted container lots with ready stock available for immediate maritime shipment.",
    testimonialsHeading: "Verified Importers & Global Trade Case Studies",
    testimonialsSubheading: "See how international purchasing directors and enterprise manufacturers execute multi-million dollar container shipments through Trade Heaven.",
    testimonials: [
      {
        id: "test-1",
        name: "Henrik Lindqvist",
        title: "VP of Global Procurement",
        company: "Nordic Industrial Logistics AB",
        country: "Sweden",
        countryFlag: "🇸🇪",
        avatar: "/assets/uploads/category-chemicals-polymers.jpg",
        quote: "We sourced thirty 40HQ containers of high-purity industrial chemicals through Trade Heaven. Document checks and third-party TÜV pre-shipment inspection coordination helped our board review the order.",
        rating: 5,
        verifiedDealSize: "$420,000 CIF Gothenburg",
        category: "Industrial Chemicals"
      },
      {
        id: "test-2",
        name: "Victoria Sterling",
        title: "Chief Supply Chain Officer",
        company: "Apex Solar & Infrastructure UK",
        country: "United Kingdom",
        countryFlag: "🇬🇧",
        avatar: "https://tradeheaven.net/assets/uploads/category-renewable-solar.jpg",
        quote: "The H2H Key Account Manager assigned to our company coordinated daily with the Shanghai solar factory to streamline our customs proforma invoice and Bill of Lading.",
        rating: 5,
        verifiedDealSize: "$1,850,000 CIF Southampton",
        category: "Renewable Energy"
      },
      {
        id: "test-3",
        name: "Carlos Mendoza",
        title: "Managing Director",
        company: "MexAgro Importers S.A.",
        country: "Mexico",
        countryFlag: "🇲🇽",
        avatar: "https://tradeheaven.net/assets/uploads/category-agriculture-agro.jpg",
        quote: "Zero broker markups and true factory direct pricing. We cut our raw material procurement lead time by 18 days and saved $64,000 on our first quarter orders.",
        rating: 5,
        verifiedDealSize: "$310,000 FOB Santos",
        category: "Agro Commodities"
      }
    ]
  },
  productsPage: {
    title: "Global Wholesale Product Catalog",
    subtitle: "Explore verified industrial machinery, raw chemicals, electronics, textiles, and green energy products directly from audited production facilities.",
    bannerImageUrl: "https://tradeheaven.net/assets/uploads/category-machinery-industrial.jpg",
    badgeText: "Factory-Direct Wholesale Catalog",
    ctaBannerTitle: "Looking for Custom Specifications or OEM / ODM?",
    ctaBannerDesc: "Post a tailored Request for Quotation (RFQ) to receive competing proposals from verified manufacturers within 24 hours.",
    ctaButtonText: "Post Buy Requirement (Free)"
  },
  buyLeadsPage: {
    title: "Live Global Buy Leads & Purchasing RFQs",
    subtitle: "Real-time buying tenders broadcasted by verified international procurement managers seeking immediate container shipments.",
    bannerImageUrl: "/assets/uploads/b2b_global_logistics_hero_1795156803921.jpg",
    badgeText: "Real-Time Sourcing Tenders",
    urgentNoticeText: "🔥 24 Urgent Buy Leads Added in the Last 3 Hours from North America & EU Buyers",
    postRfqButtonText: "Post New Sourcing Tender"
  },
  suppliersPage: {
    title: "Audited Global Exporters & Manufacturing Directory",
    subtitle: "Partner with ISO 9001, CE, and SGS audited production facilities for international buyers with verified export records.",
    bannerImageUrl: "/assets/uploads/b2b_factory_machinery_hero_1795156798466.jpg",
    badgeText: "Vetted Manufacturing Facilities",
    auditGuaranteeText: "Gold and VIP suppliers showing a Verified badge have had corporate documents checked; factory/inspection checks are available for selected suppliers and orders."
  },
  postRfqPage: {
    title: "Post Your Sourcing Requirement (RFQ)",
    subtitle: "Submit your product specifications, target volume, and preferred Incoterm to receive competitive quotes from verified global manufacturers.",
    bannerImageUrl: "/assets/uploads/b2b_bulk_trade_hero_1795156798871.jpg",
    badgeText: "Zero Broker Fee Sourcing",
    step1Title: "1. Specify Product & Quantity",
    step2Title: "2. Delivery & Incoterms Requirements",
    step3Title: "3. Buyer Credentials & Submission",
    guaranteeText: "Buyer Privacy: Your personal contact information is protected until you choose to accept a supplier's quote."
  },
  postSellOfferPage: {
    title: "Post a Wholesale Product / Sell Offer",
    subtitle: "List your manufactured goods and container lots in Trade Heaven's global B2B directory to receive direct RFQ inquiries.",
    bannerImageUrl: "https://tradeheaven.net/assets/uploads/category-electronics-semiconductors.jpg",
    badgeText: "Global Exporter Listing Suite",
    sellerNotice: "High-resolution product imagery, exact HS codes, and verified compliance certifications result in 4x higher buyer inquiry rates.",
    complianceTip: "Ensure your FOB / CIF price ranges and minimum order quantities (MOQ) accurately reflect current production capacity."
  },
  premiumPlansPage: {
    title: "Trade Heaven Exporter Membership & Growth Plans",
    subtitle: "Accelerate your international trade revenue with high-priority buy lead quotes, dedicated Account Managers, and premier catalog positioning.",
    bannerImageUrl: "/assets/uploads/country_hero_europe_trade_1795254805670.jpg",
    annualDiscountBadge: "Save 20% with Annual B2B Exporter Billing",
    tiers: [],
    creditPacks: [],
    faqs: [
      {
        q: "What is the difference between Free and Gold Exporter membership?",
        a: "Gold Verified Suppliers receive a verified audit badge, 30 daily high-priority quotes (compared to 3), instant WhatsApp buy lead notifications, top category rankings, and a dedicated bilingual Key Account Manager."
      },
      {
        q: "How does the Trade Heaven Trade Assurance Certificate work?",
        a: "Direct Bank-to-Bank Trade Settlement (SWIFT MT103 / T/T, DLC, SBLC, CAD) + KYB Verification & SGS/Intertek Inspection Support. Cargo payments settle directly between buyer and supplier once inspection and Bill of Lading documents are verified."
      },
      {
        q: "Can I pay via international bank wire (T/T)?",
        a: "Yes! We accept international wire transfers in USD, EUR, GBP, AED, and SGD. Official proforma invoices with SWIFT/IBAN details are generated automatically in the Client Admin portal."
      }
    ],
    vipConsultingHeadline: "Need Custom Enterprise Sourcing or Government Tender Support?",
    vipConsultingDescription: "Our International Export Management (IEM) team provides bespoke contract structuring, letters of credit (L/C), and international logistics oversight.",
    vipConsultingButtonText: "Schedule VIP Consultation"
  },
  escrowPolicy: {
    title: "Verification + Inspection Coordination & Bank-to-Bank Settlement",
    subtitle: "Trade Heaven is a B2B trade facilitation and verification platform—not a bank or custodial holder. All cargo payments are settled directly between buyer and supplier via approved bank-to-bank instruments (SWIFT MT103, DLC, SBLC, or CAD) after agreed SGS/Intertek/BV inspection and document verification.",
    bankRailNotice: "Cargo payments settle directly between buyer and supplier through verified Tier-1 banking rails (SWIFT MT103, DLC, SBLC, or Documentary Collection).",
    guaranteeNotice: "Verification scope and inspection coordination (SGS / Intertek / BV where arranged) are specified in writing. This is not insurance, payment cover, or fund holding.",
    milestones: [
      {
        step: "01",
        title: "Proforma Invoice & Bank-to-Bank Instrument Setup",
        description: "Buyer and supplier finalize Incoterms FOB/CIF contract and agree on an approved bank-to-bank payment instrument (SWIFT MT103, DLC, SBLC, or CAD).",
        tag: "Terms Verified"
      },
      {
        step: "02",
        title: "Manufacturing & SGS Inspection",
        description: "Supplier proceeds with production. Certified independent inspectors (SGS, TÜV, BV) test cargo against agreed specs.",
        tag: "On-site Verification"
      },
      {
        step: "03",
        title: "Container Loading & Bill of Lading",
        description: "Container sealed at port of origin. Master ocean Bill of Lading (B/L) issued and verified alongside pre-shipment inspection records.",
        tag: "Transit Verified"
      },
      {
        step: "04",
        title: "Customs Clearance & Direct Bank Settlement",
        description: "Upon verified SGS/Intertek/BV inspection and compliant shipping documents, the issuing bank settles payment directly to the supplier per contract.",
        tag: "Final Settlement"
      }
    ],
    refundTermsSnippet: "Verification scope, inspection arrangements, and dispute-support process are governed by the written service terms. Trade Heaven does not guarantee payment, delivery, or order value."
  },
  clientAdminPage: {
    title: "Client Billing & Treasury Operations",
    subtitle: "Manage platform subscription tiers, review wire transfer payments, download official tax invoices, and configure banking details.",
    wireInstructionsNotice: "The Bank Transfer Instructions are as follows: Beneficiary Account Name - TRADEHEAVEN ECOM SOLUTION LLP | A/c No: 44153189222 | A/c type: Current account Bank Account | Bank Name - State Bank Of India | Branch Name & Address - State Bank of India NTPC dibiyapur auraiya, Uttar Pradesh, 206244 | SWIFT CODE: SBININBB124 | IFSC Code: SBIN0010346",
    treasuryGuarantee: "Settlement is bank-to-bank between buyer and supplier through their own banks."
  },
  tradeToolsPage: {
    title: "Global Trade Intelligence & Calculation Tools",
    subtitle: "Calculate Incoterms 2020 cost breakdowns, container volumetric CBM capacity, and generate automated Proforma Invoices (P/I).",
    incotermsDesc: "Instant liability, insurance, and freight cost mapping between EXW, FOB, CFR, CIF, and DDP.",
    cbmDesc: "Accurately calculate how many pallets and master cartons fit inside standard 20GP, 40GP, and 40HQ maritime containers.",
    piGeneratorDesc: "Generate export-ready proforma invoices compliant with international trade law."
  },
  headerAndFooter: {
    headerEscrowNotice: "KYB Verified / Documents Checked — verification + inspection coordination, bank-to-bank settlement; not payment cover and no fund holding",
    headerCountriesNotice: "USA, Canada, UK & Europe Focus",
    footerTagline: "Trade Heaven is an international B2B marketplace and export portal connecting verified global buyers with vetted manufacturing plants for international buyers.",
    footerMission: "Empowering transparent global trade through Direct Bank-to-Bank Trade Settlement (SWIFT MT103 / T/T, DLC, SBLC, CAD), KYB Verification, and SGS/Intertek Inspection Support.",
    footerCopyright: "© 2025–2026 TradeHeaven Ecom Solution LLP. All rights reserved.",
    footerIsoText: "Govt. Registered LLP (MCA) • GST Compliant Entity",
    footerSupportEmail: "support@tradeheaven.net",
    footerSupportPhone: "+91 93685 02627 / help@tradeheaven.net",
    footerHeadquarters: "TradeHeaven Ecom Solution LLP, B-18424, Gauri Ganj, Auraiya Road, In Front Of Anshik Motor, Dibiyapur, Auraiya, UP - 206244, India"
  },
  homepageDisplayConfig: { ...DEFAULT_HOMEPAGE_DISPLAY_CONFIG },
  customPages: []
};
