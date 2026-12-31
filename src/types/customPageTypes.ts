export type CustomPageStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';

export type CustomPageSectionLayout =
  | '1_COL'
  | '2_COL_EQUAL'
  | '2_COL_WIDE_LEFT'
  | '2_COL_WIDE_RIGHT'
  | '3_COL'
  | '4_COL';

export type CustomPageSectionBg =
  | 'white'
  | 'slate'
  | 'navy'
  | 'gradient_blue'
  | 'amber_soft'
  | 'custom_color'
  | 'image';

export type CustomPageWidgetType =
  | 'hero_banner'
  | 'heading'
  | 'rich_text'
  | 'image_media'
  | 'cta_button_row'
  | 'feature_cards'
  | 'stats_counter'
  | 'split_media_content'
  | 'pricing_tiers'
  | 'faq_accordion'
  | 'testimonials'
  | 'rfq_lead_form'
  | 'live_marketplace_grid'
  | 'video_embed'
  | 'spacer_divider'
  | 'custom_html';

export interface CustomPageWidgetStyle {
  textAlign?: 'left' | 'center' | 'right';
  padding?: 'none' | 'sm' | 'md' | 'lg';
  marginTop?: number;
  marginBottom?: number;
  backgroundColor?: string;
  textColor?: string;
  borderRadius?: 'none' | 'sm' | 'md' | 'xl' | '2xl';
  borderWidth?: '0' | '1';
  shadow?: 'none' | 'sm' | 'md' | 'lg';
  customClass?: string;
}

export interface CustomPageWidget {
  id: string;
  type: CustomPageWidgetType;
  title?: string;
  props: Record<string, any>;
  style?: CustomPageWidgetStyle;
}

export interface CustomPageColumn {
  id: string;
  span: number; // 1-12 out of 12 grid columns
  widgets: CustomPageWidget[];
}

export interface CustomPageSection {
  id: string;
  label: string;
  layout: CustomPageSectionLayout;
  containerWidth: 'boxed' | 'full';
  backgroundType: CustomPageSectionBg;
  backgroundColor?: string;
  backgroundImageUrl?: string;
  textColorMode?: 'auto' | 'dark' | 'light';
  paddingY: 'none' | 'sm' | 'md' | 'lg' | 'xl';
  borderStyle?: 'none' | 'hairline' | 'rounded_card';
  hideOnMobile?: boolean;
  hideOnDesktop?: boolean;
  columns: CustomPageColumn[];
}

export interface CustomPageDefinition {
  id: string;
  slug: string;
  title: string;
  description?: string;
  keywords?: string;
  ogImageUrl?: string;
  status: CustomPageStatus;
  showInHeaderNav?: boolean;
  navLabel?: string;
  showInFooter?: boolean;
  includeInSitemap?: boolean;
  templatePreset?: string;
  customCss?: string;
  sections: CustomPageSection[];
  createdAt: string;
  updatedAt: string;
  publishedAt?: string;
}

export const SECTION_LAYOUT_PRESETS: Array<{
  id: CustomPageSectionLayout;
  label: string;
  spans: number[];
}> = [
  { id: '1_COL', label: '1 Column (100%)', spans: [12] },
  { id: '2_COL_EQUAL', label: '2 Columns (50 / 50)', spans: [6, 6] },
  { id: '2_COL_WIDE_LEFT', label: '2 Columns (67 / 33)', spans: [8, 4] },
  { id: '2_COL_WIDE_RIGHT', label: '2 Columns (33 / 67)', spans: [4, 8] },
  { id: '3_COL', label: '3 Columns (33 / 33 / 33)', spans: [4, 4, 4] },
  { id: '4_COL', label: '4 Columns (25 each)', spans: [3, 3, 3, 3] }
];

export interface WidgetPaletteMeta {
  type: CustomPageWidgetType;
  label: string;
  shortDesc: string;
  group: 'Layout & Hero' | 'Content & Media' | 'Conversion & Trust' | 'Live B2B Catalog' | 'Advanced';
}

export const WIDGET_PALETTE_ITEMS: WidgetPaletteMeta[] = [
  { type: 'hero_banner', label: 'Hero Banner', shortDesc: 'Full banner with headline, subtext & dual CTA', group: 'Layout & Hero' },
  { type: 'split_media_content', label: 'Image + Text Split', shortDesc: '2-column showcase with bullet points & CTA', group: 'Layout & Hero' },
  { type: 'heading', label: 'Heading & Kicker', shortDesc: 'H1–H4 title with optional kicker & divider', group: 'Content & Media' },
  { type: 'rich_text', label: 'Rich Text & Bullets', shortDesc: 'Formatted paragraphs & key bullet takeaways', group: 'Content & Media' },
  { type: 'image_media', label: 'Image / Upload Photo', shortDesc: 'Upload or link photo with caption & click URL', group: 'Content & Media' },
  { type: 'video_embed', label: 'Video Player / Embed', shortDesc: 'YouTube, Vimeo, or direct MP4 video', group: 'Content & Media' },
  { type: 'spacer_divider', label: 'Spacer & Divider', shortDesc: 'Adjustable vertical spacing & hairline rule', group: 'Content & Media' },
  { type: 'cta_button_row', label: 'Button / CTA Group', shortDesc: '1–2 action buttons linking views, modals, URLs', group: 'Conversion & Trust' },
  { type: 'feature_cards', label: 'Feature Grid Cards', shortDesc: 'Multi-column icon cards for capabilities', group: 'Conversion & Trust' },
  { type: 'stats_counter', label: 'KPI Stats Strip', shortDesc: 'Tabular metric counters with unit labels', group: 'Conversion & Trust' },
  { type: 'pricing_tiers', label: 'Pricing / Plan Tiers', shortDesc: 'Side-by-side plan comparison cards with CTA', group: 'Conversion & Trust' },
  { type: 'faq_accordion', label: 'FAQ Accordion', shortDesc: 'Interactive expandable questions & answers', group: 'Conversion & Trust' },
  { type: 'testimonials', label: 'Client Testimonials', shortDesc: 'Verified buyer & exporter review cards', group: 'Conversion & Trust' },
  { type: 'rfq_lead_form', label: 'Live RFQ / Lead Form', shortDesc: 'Working inquiry form that submits to Admin', group: 'Live B2B Catalog' },
  { type: 'live_marketplace_grid', label: 'Live Products / Suppliers / RFQs', shortDesc: 'Dynamic Trade Heaven items filtered by keyword', group: 'Live B2B Catalog' },
  { type: 'custom_html', label: 'Custom HTML Block', shortDesc: 'Sanitized custom markup & layout embeds', group: 'Advanced' }
];

export function generateBuilderId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function normalizeCustomPageSlug(raw: string): string {
  const cleaned = String(raw || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-_]/g, '')
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return cleaned || `custom-page-${Date.now().toString(36)}`;
}

export function createDefaultWidget(type: CustomPageWidgetType): CustomPageWidget {
  const id = generateBuilderId('w');
  const baseStyle: CustomPageWidgetStyle = {
    textAlign: 'left',
    padding: 'none',
    marginTop: 0,
    marginBottom: 0,
    borderRadius: 'xl',
    borderWidth: '0',
    shadow: 'none'
  };

  switch (type) {
    case 'hero_banner':
      return {
        id,
        type,
        props: {
          eyebrow: 'Global B2B Trade Desk',
          headline: 'Direct Factory Sourcing With Trade Assurance Options',
          subheadline: 'Connect directly with audited international manufacturers, compare container-load FOB pricing, and settle directly bank-to-bank with Verification-Backed Trade Assurance.',
          backgroundImageUrl: '',
          overlayOpacity: 75,
          minHeightPx: 360,
          align: 'left',
          primaryCtaLabel: 'Request Verified Quotes',
          primaryCtaAction: 'OPEN_RFQ_MODAL',
          primaryCtaTarget: 'POST_BUY_REQUIREMENT',
          secondaryCtaLabel: 'Browse Catalog',
          secondaryCtaAction: 'SITE_VIEW',
          secondaryCtaTarget: 'PRODUCT_DIRECTORY'
        },
        style: baseStyle
      };
    case 'heading':
      return {
        id,
        type,
        props: {
          kicker: 'Overview',
          text: 'Section Headline',
          tag: 'h2',
          showDivider: false
        },
        style: baseStyle
      };
    case 'rich_text':
      return {
        id,
        type,
        props: {
          body: 'Write clear, persuasive information for buyers and suppliers here. Use separate lines for paragraphs.',
          bullets: [
            'ISO & SGS audited international suppliers',
            'Direct factory FOB & CIF delivery terms',
            'Dedicated trade desk verification on every order'
          ],
          cardSurface: false
        },
        style: baseStyle
      };
    case 'image_media':
      return {
        id,
        type,
        props: {
          imageUrl: '/og-image.png',
          alt: 'Trade Heaven Global Showcase',
          caption: '',
          aspectRatio: '16:9',
          linkType: 'NONE',
          linkTarget: ''
        },
        style: { ...baseStyle, borderRadius: 'xl', shadow: 'sm' }
      };
    case 'cta_button_row':
      return {
        id,
        type,
        props: {
          primaryLabel: 'Get Started Now',
          primaryAction: 'OPEN_RFQ_MODAL',
          primaryTarget: 'POST_BUY_REQUIREMENT',
          primaryVariant: 'primary',
          secondaryLabel: 'Contact Trade Desk',
          secondaryAction: 'OPEN_CONTACT_MODAL',
          secondaryTarget: 'CONTACT_US',
          secondaryVariant: 'outline'
        },
        style: baseStyle
      };
    case 'feature_cards':
      return {
        id,
        type,
        props: {
          columns: 3,
          items: [
            { title: 'Verified Exporters', description: 'Every factory completes compliance screening, registration checks, and capacity review.', tag: 'Trust' },
            { title: 'Verification-Backed Trade Assurance', description: 'Bank-to-bank settlements (SWIFT MT103, DLC, SBLC, or CAD) aligned to pre-shipment SGS / Intertek inspection and Bill of Lading milestones.', tag: 'Security' },
            { title: 'Global Logistics', description: 'Door-to-port and CIF/FOB container scheduling across 180+ trading corridors.', tag: 'Freight' }
          ]
        },
        style: baseStyle
      };
    case 'stats_counter':
      return {
        id,
        type,
        props: {
          columns: 4,
          items: [
            { value: '180+', label: 'Countries Covered', sublabel: 'Active import & export corridors' },
            { value: '100%', label: 'Inspection-Verified', sublabel: 'Bank-to-bank settlement milestones' },
            { value: '24 hrs', label: 'Supplier Response', sublabel: 'Direct manufacturer quotes' },
            { value: 'SGS / TÜV', label: 'Audit Standards', sublabel: 'Pre-shipment quality checks' }
          ]
        },
        style: baseStyle
      };
    case 'split_media_content':
      return {
        id,
        type,
        props: {
          imagePosition: 'left',
          eyebrow: 'Verified Operations',
          heading: 'Scale Cross-Border Procurement Without Middleman Delays',
          body: 'Review audited factory capacities, request tailored proforma invoices, and lock container pricing directly with decision-makers.',
          bullets: [
            'Transparent tiered FOB & CIF pricing',
            'Dedicated legal & treasury compliance desk',
            'Multi-currency payment & letter of credit guidance'
          ],
          imageUrl: '/og-image.png',
          ctaLabel: 'Open Suppliers Directory',
          ctaAction: 'SITE_VIEW',
          ctaTarget: 'SUPPLIERS_DIRECTORY'
        },
        style: baseStyle
      };
    case 'pricing_tiers':
      return {
        id,
        type,
        props: {
          tiers: [
            {
              name: 'Verified Supplier',
              audience: 'For active exporters',
              price: '$1,499',
              cadence: 'per year',
              highlighted: false,
              features: ['Verified Factory Badge', '50 Product Listings', 'Direct Buyer RFQ Access', 'Standard Trade Assurance Support'],
              ctaLabel: 'Select Plan',
              ctaAction: 'SITE_VIEW',
              ctaTarget: 'PREMIUM_MEMBERSHIP'
            },
            {
              name: 'Gold Global Exporter',
              audience: 'For scaling manufacturers',
              price: '$3,900',
              cadence: 'per year',
              highlighted: true,
              features: ['Priority Search Ranking', 'Unlimited Catalog SKUs', 'Dedicated Trade Manager', 'Promoted Home Placement'],
              ctaLabel: 'Upgrade to Gold',
              ctaAction: 'SITE_VIEW',
              ctaTarget: 'PREMIUM_MEMBERSHIP'
            },
            {
              name: 'Enterprise VIP Desk',
              audience: 'For high-volume commodities',
              price: '$6,500',
              cadence: 'per year',
              highlighted: false,
              features: ['Guaranteed Buyer Matchmaking', 'Custom Page & Ad Spotlight', 'SGS Pre-Shipment Coordination', 'Full Treasury Support'],
              ctaLabel: 'Talk to Advisors',
              ctaAction: 'OPEN_CONTACT_MODAL',
              ctaTarget: 'CONTACT_US'
            }
          ]
        },
        style: baseStyle
      };
    case 'faq_accordion':
      return {
        id,
        type,
        props: {
          heading: 'Frequently Asked Questions',
          items: [
            { q: 'How does Trade Heaven verify suppliers before listing?', a: 'Every exporter undergoes business registration review, ownership validation, and optional SGS/TÜV capacity verification.' },
            { q: 'What bank-to-bank settlement methods do international buyers use?', a: 'Buyers and suppliers settle directly via Bank-to-Bank SWIFT MT103 / T/T, Documentary Letter of Credit (DLC / SBLC), and Documentary Collection (D/P / CAD) backed by Verification-Backed Trade Assurance.' }
          ]
        },
        style: baseStyle
      };
    case 'testimonials':
      return {
        id,
        type,
        props: {
          columns: 2,
          items: [
            {
              name: 'David Lindstrom',
              role: 'VP Global Sourcing',
              company: 'Nordic Bulk Procurement AB',
              country: 'Sweden',
              quote: 'Trade Heaven connected our procurement desk directly with audited manufacturers and cut our supplier vetting cycle from six weeks to four days.',
              rating: 5
            },
            {
              name: 'Amira Al-Mansoor',
              role: 'Managing Director',
              company: 'Gulf Petro & Industrial Supplies',
              country: 'United Arab Emirates',
              quote: 'Having transparent documentation, inspection reports, and bank-to-bank settlement milestones inside one portal made cross-border fulfillment seamless.',
              rating: 5
            }
          ]
        },
        style: baseStyle
      };
    case 'rfq_lead_form':
      return {
        id,
        type,
        props: {
          heading: 'Send Your Inquiry Directly to Trade Heaven Desk',
          subheading: 'Submit product specs, target quantity, and port of destination. Our team responds within 24 hours.',
          submitLabel: 'Submit Trade Inquiry',
          defaultSubject: 'Custom Page Trade Inquiry',
          showQuantityField: true,
          showPhoneField: true
        },
        style: baseStyle
      };
    case 'live_marketplace_grid':
      return {
        id,
        type,
        props: {
          source: 'PRODUCTS', // 'PRODUCTS' | 'SUPPLIERS' | 'RFQS'
          heading: 'Featured Live Listings',
          filterKeyword: '',
          filterCategory: 'ALL',
          columns: 3,
          maxItems: 6
        },
        style: baseStyle
      };
    case 'video_embed':
      return {
        id,
        type,
        props: {
          videoUrl: '',
          title: 'Factory Operations Walkthrough',
          caption: 'Paste any YouTube, Vimeo, or direct MP4 URL to embed cleanly.'
        },
        style: baseStyle
      };
    case 'spacer_divider':
      return {
        id,
        type,
        props: {
          heightPx: 32,
          showLine: true,
          lineColor: '#e2e8f0'
        },
        style: baseStyle
      };
    case 'custom_html':
      return {
        id,
        type,
        props: {
          html: '<div style="padding:20px;border:1px solid #cbd5e1;border-radius:12px;background:#f8fafc;">\n  <h3 style="margin:0 0 8px;font-weight:700;color:#0f172a;">Custom HTML Section</h3>\n  <p style="margin:0;color:#475569;font-size:14px;">Add custom banners, specification tables, or styled callouts here.</p>\n</div>'
        },
        style: baseStyle
      };
  }
}

export function createSectionFromLayout(
  layout: CustomPageSectionLayout = '1_COL',
  label?: string,
  initialWidgetsPerCol?: CustomPageWidgetType[][]
): CustomPageSection {
  const preset = SECTION_LAYOUT_PRESETS.find(p => p.id === layout) || SECTION_LAYOUT_PRESETS[0];
  const columns: CustomPageColumn[] = preset.spans.map((span, idx) => {
    const widgetTypes = initialWidgetsPerCol?.[idx] || [];
    return {
      id: generateBuilderId('col'),
      span,
      widgets: widgetTypes.map(wt => createDefaultWidget(wt))
    };
  });
  return {
    id: generateBuilderId('sec'),
    label: label || preset.label,
    layout: preset.id,
    containerWidth: 'boxed',
    backgroundType: 'white',
    textColorMode: 'auto',
    paddingY: 'md',
    borderStyle: 'none',
    columns
  };
}

export interface CustomPagePresetTemplate {
  id: string;
  name: string;
  summary: string;
  defaultTitle: string;
  defaultSlug: string;
  buildSections: () => CustomPageSection[];
}

export const CUSTOM_PAGE_TEMPLATES: CustomPagePresetTemplate[] = [
  {
    id: 'blank',
    name: 'Blank Canvas',
    summary: 'Start clean with an empty section and drop any widgets you want.',
    defaultTitle: 'Untitled Custom Page',
    defaultSlug: 'new-custom-page',
    buildSections: () => [createSectionFromLayout('1_COL', 'Main Section')]
  },
  {
    id: 'commodity-landing',
    name: 'Commodity / Product Campaign Page',
    summary: 'Hero banner, KPI strip, 2-col overview, live catalog feed, FAQs & inquiry form.',
    defaultTitle: 'Bulk Wholesale Commodity Sourcing',
    defaultSlug: 'bulk-commodity-sourcing',
    buildSections: () => {
      const hero = createSectionFromLayout('1_COL', 'Hero Showcase', [['hero_banner']]);
      hero.containerWidth = 'full';
      hero.paddingY = 'none';
      const stats = createSectionFromLayout('1_COL', 'Trade Metrics', [['stats_counter']]);
      stats.backgroundType = 'slate';
      const split = createSectionFromLayout('1_COL', 'Capabilities Overview', [['split_media_content']]);
      const catalog = createSectionFromLayout('1_COL', 'Live Marketplace Listings', [['live_marketplace_grid']]);
      catalog.backgroundType = 'slate';
      const leadAndFaq = createSectionFromLayout('2_COL_EQUAL', 'FAQ & Direct Inquiry', [['faq_accordion'], ['rfq_lead_form']]);
      return [hero, stats, split, catalog, leadAndFaq];
    }
  },
  {
    id: 'supplier-membership-promo',
    name: 'Supplier Verification & Pricing Promo',
    summary: 'High-converting B2B exporter landing page with tiers, proof & contact form.',
    defaultTitle: 'Global Exporter Acceleration Program',
    defaultSlug: 'exporter-acceleration',
    buildSections: () => {
      const hero = createSectionFromLayout('1_COL', 'Hero Banner', [['hero_banner']]);
      hero.paddingY = 'none';
      const features = createSectionFromLayout('1_COL', 'Platform Pillars', [['heading', 'feature_cards']]);
      const tiers = createSectionFromLayout('1_COL', 'Membership & Audit Tiers', [['pricing_tiers']]);
      tiers.backgroundType = 'slate';
      const proof = createSectionFromLayout('1_COL', 'Client Testimonials', [['testimonials']]);
      const cta = createSectionFromLayout('1_COL', 'Inquiry Desk', [['rfq_lead_form']]);
      cta.backgroundType = 'navy';
      return [hero, features, tiers, proof, cta];
    }
  },
  {
    id: 'custom-lead-hub',
    name: '2-Column Buyer Tender & Contact Page',
    summary: 'Split landing page pairing verification trust copy with live RFQ submission.',
    defaultTitle: 'Direct Buyer Procurement Desk',
    defaultSlug: 'buyer-procurement-desk',
    buildSections: () => {
      const top = createSectionFromLayout('1_COL', 'Page Title', [['heading']]);
      top.backgroundType = 'gradient_blue';
      const mainSplit = createSectionFromLayout('2_COL_WIDE_LEFT', 'Program Details & Inquiry Form', [
        ['rich_text', 'feature_cards', 'faq_accordion'],
        ['rfq_lead_form']
      ]);
      const suppliers = createSectionFromLayout('1_COL', 'Verified Suppliers Grid', [['live_marketplace_grid']]);
      if (suppliers.columns[0]?.widgets[0]) {
        suppliers.columns[0].widgets[0].props.source = 'SUPPLIERS';
        suppliers.columns[0].widgets[0].props.heading = 'Audited Manufacturers Ready for Quotes';
      }
      return [top, mainSplit, suppliers];
    }
  }
];

export function sanitizeCustomHtmlMarkup(rawHtml: string): string {
  const html = String(rawHtml || '');
  return html
    .replace(/<\s*(script|iframe|object|embed|form)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
    .replace(/<\s*(script|iframe|object|embed)[^>]*\/?>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\s(href|src)\s*=\s*(["'])\s*javascript:[^"']*\2/gi, ' $1="#"');
}
