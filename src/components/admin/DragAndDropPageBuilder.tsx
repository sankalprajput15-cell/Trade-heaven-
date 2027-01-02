import React, { useState, useMemo, useRef } from 'react';
import {
  GripVertical,
  ArrowUp,
  ArrowDown,
  Eye,
  EyeOff,
  LayoutGrid,
  Columns,
  Upload,
  Pin,
  PinOff,
  Plus,
  Trash2,
  CheckCircle2,
  RefreshCw,
  RotateCcw,
  Layers,
  Image as ImageIcon,
  Sliders,
  Search,
  Minus,
  X
} from 'lucide-react';
import {
  HomepageDisplayConfig,
  CustomPromoBlockConfig,
  HeroColumnId,
  SiteSectionLayouts,
  DEFAULT_HOMEPAGE_DISPLAY_CONFIG,
  DEFAULT_HOMEPAGE_SECTION_ORDER,
  DEFAULT_HERO_COLUMNS_ORDER,
  DEFAULT_SITE_SECTION_LAYOUTS,
  DEFAULT_SECTOR_SHOWCASES
} from '../../data/defaultSiteContent';
import {
  mergeHomepageDisplayConfig,
  normalizeSectionOrder,
  getResponsiveGridColsClass
} from '../../utils/gridLayoutUtils';
import { MOCK_PRODUCTS, MOCK_RFQS, MOCK_COMPANIES } from '../../data/mockData';
import { Product } from '../../types';
import { SafeImage } from '../common/SafeImage';
import { productImageManagerService } from '../../services/productImageManagerService';
import { fixSingleCatalogImage } from '../../services/visualProductImageService';
import { AdminQuickImageInspectorModal } from './AdminQuickImageInspectorModal';
import { resolveSupplierProductMedia } from '../../utils/supplierProductImage';

interface DragAndDropPageBuilderProps {
  displayConfig: HomepageDisplayConfig;
  onUpdateDisplayConfig: (updater: (prev: HomepageDisplayConfig) => HomepageDisplayConfig) => void;
  onPublishNow?: () => Promise<void> | void;
  isSaving?: boolean;
  products?: Product[];
}

type BuilderTab = 'SECTIONS_CANVAS' | 'HERO_COLUMNS' | 'ELEMENTS_GRID';
type ElementTargetKey = keyof SiteSectionLayouts;

const SECTION_CATALOG: Record<
  string,
  {
    title: string;
    subtitle: string;
    badge: string;
    layoutKey?: keyof SiteSectionLayouts;
    visibilityKey?: keyof HomepageDisplayConfig['sectionVisibility'];
  }
> = {
  hero: {
    title: '3-Column Portal Hero & Omnibar',
    subtitle: 'Categories column, Center sliding banners + Spotlight cards, Post Buy Requirement card',
    badge: 'Hero Header',
    visibilityKey: 'hero'
  },
  announcementBanner: {
    title: 'Storefront Announcement Banner',
    subtitle: 'Top promotional and Verification & Bank-to-Bank Settlement compliance announcement strip',
    badge: 'Promo Strip',
    visibilityKey: 'announcementBanner'
  },
  recentRfqs: {
    title: 'Latest Buy Offers (RFQs)',
    subtitle: 'Double-column smooth sliding or grid view of verified importer buying requests',
    badge: 'Live RFQs',
    layoutKey: 'recentRfqs',
    visibilityKey: 'recentRfqs'
  },
  featuredProducts: {
    title: 'Latest & Featured Wholesale Products',
    subtitle: 'Top-rated wholesale products carousel or multi-row grid with direct image inspector',
    badge: 'Products',
    layoutKey: 'featuredProducts',
    visibilityKey: 'featuredProducts'
  },
  companyAds: {
    title: 'Auto-Sliding Company Advertisements',
    subtitle: 'Sponsored exporter banners and verified factory spotlights',
    badge: 'Company Ads',
    visibilityKey: 'companyAds'
  },
  tradeEvents: {
    title: 'Global Trade Events & Expos',
    subtitle: 'Continuously gliding international trade show and B2B expo schedule',
    badge: 'Trade Events',
    visibilityKey: 'tradeEvents'
  },
  sectorShowcases: {
    title: 'Industry Sector Showcases (6 Sectors)',
    subtitle: 'Agriculture, Machinery, Apparel, Beauty/Medical, Packaging & Hardware showcases',
    badge: '6 Sectors',
    layoutKey: 'sectorShowcases',
    visibilityKey: 'sectorShowcases'
  },
  inlineRfqForm: {
    title: 'Inline "Let The Right Supplier Find You" RFQ Form',
    subtitle: 'Embedded quick RFQ submission form on the homepage',
    badge: 'Lead Capture',
    visibilityKey: 'inlineRfqForm'
  },
  categoryShowcase: {
    title: 'Verified B2B Industries & Category Mega Showcase',
    subtitle: 'Interactive category cards with subcategory drill-down',
    badge: 'Categories',
    layoutKey: 'categoryShowcase',
    visibilityKey: 'categoryShowcase'
  },
  newlyRegistered: {
    title: 'Latest Registered Companies',
    subtitle: 'Immediate homepage recognition for newly joined Free & Verified companies',
    badge: 'New Members',
    layoutKey: 'newlyRegisteredCompanies',
    visibilityKey: 'newlyRegistered'
  },
  verifiedSuppliers: {
    title: 'Audited Global Manufacturers & Suppliers',
    subtitle: 'ISO 9001 / reviewed factory profiles with product-of-supply thumbnails',
    badge: 'Suppliers',
    layoutKey: 'verifiedSuppliers',
    visibilityKey: 'verifiedSuppliers'
  },
  onboardingBanner: {
    title: 'Partner Onboarding & Work With Us CTA Banner',
    subtitle: 'Editable partner recruitment banner with custom image and CTA buttons',
    badge: 'Onboarding',
    visibilityKey: 'onboardingBanner'
  },
  faqSection: {
    title: 'Dynamic FAQs Accordion',
    subtitle: 'Expandable B2B trade protection and logistics FAQ section',
    badge: 'FAQs',
    visibilityKey: 'faqSection'
  },
  whyChooseSection: {
    title: 'Why Enterprise Importers Choose Trade Heaven',
    subtitle: '3-pillar trust showcase + Direct WhatsApp trade desk strip',
    badge: 'Trust & Desk',
    visibilityKey: 'whyChooseSection'
  },
  regionBar: {
    title: 'Global Buyers & Suppliers by Country / Region Bar',
    subtitle: 'Country flag navigation hub linking to dedicated Country Trade Portals',
    badge: 'Country Hub',
    visibilityKey: 'regionBar'
  }
};

const HERO_COLUMN_META: Record<
  HeroColumnId,
  { title: string; subtitle: string; widthBadge: string }
> = {
  categories: {
    title: 'Top Categories Sidebar',
    subtitle: '14 Global Wholesale Sectors with flyout subcategories',
    widthBadge: 'Left / 3 Cols'
  },
  banner: {
    title: 'Hero Sliding Banner + Top Products & Buy Offers',
    subtitle: 'Interactive promotional slides, 3 Spotlight product cards & live RFQ ticker',
    widthBadge: 'Center / 6 Cols'
  },
  quickRfq: {
    title: 'Post Buy Requirement & Free Company Registration Card',
    subtitle: 'Fast-track RFQ CTA and instant Free Member registration widget',
    widthBadge: 'Right / 3 Cols'
  }
};

export const DragAndDropPageBuilder: React.FC<DragAndDropPageBuilderProps> = ({
  displayConfig: rawConfig,
  onUpdateDisplayConfig,
  onPublishNow,
  isSaving = false,
  products: propProducts
}) => {
  const config = useMemo(() => mergeHomepageDisplayConfig(rawConfig), [rawConfig]);
  const [activeTab, setActiveTab] = useState<BuilderTab>('SECTIONS_CANVAS');
  const [draggedSectionId, setDraggedSectionId] = useState<string | null>(null);
  const [dragOverSectionId, setDragOverSectionId] = useState<string | null>(null);

  const [draggedHeroCol, setDraggedHeroCol] = useState<HeroColumnId | null>(null);
  const [elementTarget, setElementTarget] = useState<ElementTargetKey>('featuredProducts');
  const [elementSearch, setElementSearch] = useState('');
  const [draggedCardId, setDraggedCardId] = useState<string | null>(null);
  const [inspectingProduct, setInspectingProduct] = useState<{ product: Product; imageUrl: string } | null>(null);
  const [fixingIds, setFixingIds] = useState<Record<string, boolean>>({});
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [activeBuilderSectorPicker, setActiveBuilderSectorPicker] = useState<{
    sectorId: string;
    mode: 'SUPPLIERS' | 'PRODUCTS';
  } | null>(null);
  const [builderSectorQuery, setBuilderSectorQuery] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const uploadTargetRef = useRef<{ product: Product; currentUrl: string } | null>(null);

  const handleBuilderSectorCount = (
    sectorId: string,
    target: 'SUPPLIERS' | 'PRODUCTS',
    nextCount: number
  ) => {
    const maxCap = target === 'SUPPLIERS' ? 12 : 24;
    const clamped = Math.max(0, Math.min(maxCap, Math.round(nextCount)));
    const countKey = target === 'SUPPLIERS' ? 'supplierCount' : 'productCount';
    onUpdateDisplayConfig(prev => {
      const allSectors = prev.sectorShowcasesConfig || {};
      const cur = allSectors[sectorId] || {};
      return {
        ...prev,
        sectorShowcasesConfig: {
          ...allSectors,
          [sectorId]: {
            ...cur,
            [countKey]: clamped
          }
        }
      };
    });
  };

  const handleBuilderSectorItem = (
    sectorId: string,
    target: 'SUPPLIERS' | 'PRODUCTS',
    action: 'PIN' | 'HIDE',
    itemId: string
  ) => {
    onUpdateDisplayConfig(prev => {
      const allSectors = prev.sectorShowcasesConfig || {};
      const cur = allSectors[sectorId] || {};
      const pinKey = target === 'SUPPLIERS' ? 'pinnedSupplierIds' : 'pinnedProductIds';
      const hideKey = target === 'SUPPLIERS' ? 'hiddenSupplierIds' : 'hiddenProductIds';
      const countKey = target === 'SUPPLIERS' ? 'supplierCount' : 'productCount';
      const maxCap = target === 'SUPPLIERS' ? 12 : 24;
      const curPinned = Array.isArray(cur[pinKey]) ? cur[pinKey]! : [];
      const curHidden = Array.isArray(cur[hideKey]) ? cur[hideKey]! : [];

      let nextPinned = curPinned;
      let nextHidden = curHidden;
      const nextPatch: Record<string, any> = {};

      if (action === 'PIN') {
        const isPinned = curPinned.includes(itemId);
        nextPinned = isPinned ? curPinned.filter(id => id !== itemId) : [itemId, ...curPinned];
        nextHidden = isPinned ? curHidden : curHidden.filter(id => id !== itemId);
        if (!isPinned && typeof cur[countKey] === 'number' && cur[countKey]! < nextPinned.length) {
          nextPatch[countKey] = Math.min(maxCap, nextPinned.length);
        }
      } else {
        const isHidden = curHidden.includes(itemId);
        nextHidden = isHidden ? curHidden.filter(id => id !== itemId) : [...curHidden, itemId];
        nextPinned = isHidden ? curPinned : curPinned.filter(id => id !== itemId);
      }

      return {
        ...prev,
        sectorShowcasesConfig: {
          ...allSectors,
          [sectorId]: {
            ...cur,
            ...nextPatch,
            [pinKey]: nextPinned,
            [hideKey]: nextHidden
          }
        }
      };
    });
  };

  // New custom promo block state
  const [newBlockTitle, setNewBlockTitle] = useState('');
  const [newBlockSubtitle, setNewBlockSubtitle] = useState('VERIFIED GLOBAL TRADE');
  const [newBlockDesc, setNewBlockDesc] = useState('');
  const [newBlockCta, setNewBlockCta] = useState('Explore Directory');
  const [newBlockSurface, setNewBlockSurface] = useState<'navy' | 'amber' | 'slate' | 'white'>('navy');

  const orderedSectionIds = useMemo(
    () =>
      normalizeSectionOrder(
        config.sectionOrder || DEFAULT_HOMEPAGE_SECTION_ORDER,
        config.customBlocks || []
      ),
    [config.sectionOrder, config.customBlocks]
  );

  const heroColumnOrder = useMemo<HeroColumnId[]>(() => {
    const raw = config.heroColumnsOrder;
    if (Array.isArray(raw) && raw.length === 3) return raw;
    return DEFAULT_HERO_COLUMNS_ORDER;
  }, [config.heroColumnsOrder]);

  const allProducts = useMemo(() => {
    const base = propProducts && propProducts.length > 0 ? propProducts : MOCK_PRODUCTS;
    return productImageManagerService.applyOverridesToProductList(base);
  }, [propProducts]);

  // Section Drag & Drop handlers
  const handleSectionDrop = (targetId: string) => {
    if (!draggedSectionId || draggedSectionId === targetId) {
      setDraggedSectionId(null);
      setDragOverSectionId(null);
      return;
    }
    const nextOrder = [...orderedSectionIds];
    const fromIdx = nextOrder.indexOf(draggedSectionId);
    const toIdx = nextOrder.indexOf(targetId);
    if (fromIdx < 0 || toIdx < 0) return;
    nextOrder.splice(fromIdx, 1);
    nextOrder.splice(toIdx, 0, draggedSectionId);

    onUpdateDisplayConfig(prev => ({
      ...prev,
      sectionOrder: nextOrder
    }));
    setDraggedSectionId(null);
    setDragOverSectionId(null);
    setStatusNotice(`Moved section to position #${toIdx + 1}. Click "Publish Live" to save globally.`);
  };

  const handleMoveSection = (sectionId: string, delta: -1 | 1) => {
    const idx = orderedSectionIds.indexOf(sectionId);
    if (idx < 0) return;
    const targetIdx = idx + delta;
    if (targetIdx < 0 || targetIdx >= orderedSectionIds.length) return;
    const nextOrder = [...orderedSectionIds];
    const [moved] = nextOrder.splice(idx, 1);
    nextOrder.splice(targetIdx, 0, moved);
    onUpdateDisplayConfig(prev => ({
      ...prev,
      sectionOrder: nextOrder
    }));
  };

  const handleToggleSectionVisibility = (sectionId: string) => {
    const meta = SECTION_CATALOG[sectionId];
    const visKey = (meta?.visibilityKey || sectionId) as keyof HomepageDisplayConfig['sectionVisibility'];
    onUpdateDisplayConfig(prev => ({
      ...prev,
      sectionVisibility: {
        ...prev.sectionVisibility,
        [visKey]: prev.sectionVisibility[visKey] === false ? true : false
      }
    }));
  };

  const handleUpdateSectionLayout = (
    layoutKey: keyof SiteSectionLayouts,
    patch: Record<string, any>
  ) => {
    onUpdateDisplayConfig(prev => {
      const current = (prev.sectionLayouts?.[layoutKey] ||
        (DEFAULT_SITE_SECTION_LAYOUTS as any)[layoutKey] || {
          columns: 4,
          rows: 2,
          itemCount: 8,
          layoutMode: 'GRID'
        }) as any;
      return {
        ...prev,
        sectionLayouts: {
          ...(prev.sectionLayouts || DEFAULT_SITE_SECTION_LAYOUTS),
          [layoutKey]: {
            ...current,
            ...patch
          }
        }
      };
    });
  };

  const handleAddCustomBlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBlockTitle.trim()) return;
    const newBlock: CustomPromoBlockConfig = {
      id: `custom-block-${Date.now()}`,
      eyebrow: newBlockSubtitle.trim() || 'SPECIAL TRADE SPOTLIGHT',
      title: newBlockTitle.trim(),
      body:
        newBlockDesc.trim() ||
        'Direct manufacturer pricing and verified export protection for international wholesale buyers.',
      ctaLabel: newBlockCta.trim() || 'Explore Directory',
      ctaView: 'PRODUCT_DIRECTORY',
      surface: newBlockSurface
    };
    onUpdateDisplayConfig(prev => {
      const nextBlocks = [...(prev.customBlocks || []), newBlock];
      return {
        ...prev,
        customBlocks: nextBlocks,
        sectionOrder: normalizeSectionOrder([...(prev.sectionOrder || DEFAULT_HOMEPAGE_SECTION_ORDER), newBlock.id], nextBlocks),
        sectionVisibility: {
          ...prev.sectionVisibility,
          [newBlock.id]: true
        }
      };
    });
    setNewBlockTitle('');
    setNewBlockDesc('');
    setStatusNotice(`Added custom section "${newBlock.title}". You can drag it anywhere in the page order.`);
  };

  const handleDeleteCustomBlock = (blockId: string) => {
    onUpdateDisplayConfig(prev => ({
      ...prev,
      customBlocks: (prev.customBlocks || []).filter(b => b.id !== blockId),
      sectionOrder: (prev.sectionOrder || []).filter(id => id !== blockId)
    }));
  };

  // Hero 3-column Drag & Drop
  const handleHeroColDrop = (targetCol: HeroColumnId) => {
    if (!draggedHeroCol || draggedHeroCol === targetCol) {
      setDraggedHeroCol(null);
      return;
    }
    const next = [...heroColumnOrder];
    const fromIdx = next.indexOf(draggedHeroCol);
    const toIdx = next.indexOf(targetCol);
    if (fromIdx < 0 || toIdx < 0) return;
    next.splice(fromIdx, 1);
    next.splice(toIdx, 0, draggedHeroCol);
    onUpdateDisplayConfig(prev => ({
      ...prev,
      heroColumnsOrder: next
    }));
    setDraggedHeroCol(null);
    setStatusNotice('Updated Hero 3-Column horizontal position order.');
  };

  // Element-level Drag & Drop (Pinning & Reordering Cards inside a section)
  const activeElementLayout = useMemo(() => {
    return (
      (config.sectionLayouts as any)?.[elementTarget] ||
      (DEFAULT_SITE_SECTION_LAYOUTS as any)[elementTarget] || {
        columns: 4,
        rows: 3,
        itemCount: 12,
        layoutMode: 'GRID'
      }
    );
  }, [config.sectionLayouts, elementTarget]);

  const isProductTarget =
    elementTarget === 'featuredProducts' ||
    elementTarget === 'productsDirectory' ||
    elementTarget === 'sectorShowcases';
  const isRfqTarget = elementTarget === 'recentRfqs' || elementTarget === 'buyLeadsDirectory';

  const pinnedIdsForTarget = useMemo(() => {
    if (isProductTarget) return config.pinnedProductIds || [];
    if (isRfqTarget) return config.pinnedRfqIds || [];
    return config.pinnedSupplierIds || [];
  }, [config.pinnedProductIds, config.pinnedRfqIds, config.pinnedSupplierIds, isProductTarget, isRfqTarget]);

  const hiddenIdsForTarget = useMemo(() => {
    if (isProductTarget) return config.hiddenProductIds || [];
    if (isRfqTarget) return config.hiddenRfqIds || [];
    return config.hiddenSupplierIds || [];
  }, [config.hiddenProductIds, config.hiddenRfqIds, config.hiddenSupplierIds, isProductTarget, isRfqTarget]);

  const orderedCardsForTarget = useMemo(() => {
    const q = elementSearch.trim().toLowerCase();
    const pinnedSet = new Set(pinnedIdsForTarget);
    if (isProductTarget) {
      const byId = new Map(allProducts.map(p => [p.id, p]));
      const pinned = pinnedIdsForTarget.map(id => byId.get(id)).filter(Boolean) as Product[];
      const rest = allProducts.filter(p => p && !pinnedSet.has(p.id));
      const combined = [...pinned, ...rest];
      return combined
        .filter(p => !q || p.title.toLowerCase().includes(q) || (p.category || '').toLowerCase().includes(q))
        .slice(0, Math.max(24, Number(activeElementLayout.itemCount) || 12));
    }
    if (isRfqTarget) {
      const byId = new Map(MOCK_RFQS.map(r => [r.id, r]));
      const pinned = pinnedIdsForTarget.map(id => byId.get(id)).filter(Boolean) as typeof MOCK_RFQS;
      const rest = MOCK_RFQS.filter(r => r && !pinnedSet.has(r.id));
      const combined = [...pinned, ...rest];
      return combined
        .filter(
          r =>
            !q ||
            r.productName.toLowerCase().includes(q) ||
            (r.buyerCountry || '').toLowerCase().includes(q)
        )
        .slice(0, Math.max(24, Number(activeElementLayout.itemCount) || 20));
    }
    const byId = new Map(MOCK_COMPANIES.map(c => [c.id, c]));
    const pinned = pinnedIdsForTarget.map(id => byId.get(id)).filter(Boolean) as typeof MOCK_COMPANIES;
    const rest = MOCK_COMPANIES.filter(c => c && !pinnedSet.has(c.id));
    const combined = [...pinned, ...rest];
    return combined
      .filter(
        c =>
          !q ||
          c.companyName.toLowerCase().includes(q) ||
          (c.country || '').toLowerCase().includes(q)
      )
      .slice(0, Math.max(18, Number(activeElementLayout.itemCount) || 6));
  }, [
    allProducts,
    isProductTarget,
    isRfqTarget,
    pinnedIdsForTarget,
    elementSearch,
    activeElementLayout.itemCount
  ]);

  const handleCardDrop = (targetCardId: string) => {
    if (!draggedCardId || draggedCardId === targetCardId) {
      setDraggedCardId(null);
      return;
    }
    const currentVisibleIds = orderedCardsForTarget.map((item: any) => item.id);
    const fromIdx = currentVisibleIds.indexOf(draggedCardId);
    const toIdx = currentVisibleIds.indexOf(targetCardId);
    if (fromIdx < 0 || toIdx < 0) return;
    currentVisibleIds.splice(fromIdx, 1);
    currentVisibleIds.splice(toIdx, 0, draggedCardId);

    const nextPinned = currentVisibleIds.slice(0, Math.max(toIdx + 1, pinnedIdsForTarget.length, 8));
    onUpdateDisplayConfig(prev => {
      if (isProductTarget) {
        return { ...prev, pinnedProductIds: nextPinned, featuredProductsMode: 'PINNED_FIRST' };
      }
      if (isRfqTarget) {
        return { ...prev, pinnedRfqIds: nextPinned, featuredRfqsMode: 'PINNED_FIRST' };
      }
      return { ...prev, pinnedSupplierIds: nextPinned };
    });
    setDraggedCardId(null);
    setStatusNotice(`Reordered card to slot #${toIdx + 1} and pinned position.`);
  };

  const handleTogglePinCard = (id: string) => {
    const exists = pinnedIdsForTarget.includes(id);
    const next = exists ? pinnedIdsForTarget.filter(x => x !== id) : [id, ...pinnedIdsForTarget];
    onUpdateDisplayConfig(prev => {
      if (isProductTarget) return { ...prev, pinnedProductIds: next };
      if (isRfqTarget) return { ...prev, pinnedRfqIds: next };
      return { ...prev, pinnedSupplierIds: next };
    });
  };

  const handleToggleHideCard = (id: string) => {
    const exists = hiddenIdsForTarget.includes(id);
    const next = exists ? hiddenIdsForTarget.filter(x => x !== id) : [...hiddenIdsForTarget, id];
    onUpdateDisplayConfig(prev => {
      if (isProductTarget) return { ...prev, hiddenProductIds: next };
      if (isRfqTarget) return { ...prev, hiddenRfqIds: next };
      return { ...prev, hiddenSupplierIds: next };
    });
  };

  const handleQuickAutoFixProduct = async (prod: Product, currentUrl: string) => {
    setFixingIds(prev => ({ ...prev, [prod.id]: true }));
    try {
      const res = await fixSingleCatalogImage({
        recordId: prod.id,
        recordType: 'PRODUCT',
        title: prod.title,
        category: prod.category,
        previousImageUrl: currentUrl
      });
      await productImageManagerService.syncFromServer(true, false, { bypassCooldown: true });
      setStatusNotice(`Auto-fixed image for "${prod.title}" -> ${res.new_image_url}`);
    } catch (err: any) {
      setStatusNotice(err?.message || `Auto-fix failed for "${prod.title}". Use Inspect to pick manually.`);
    } finally {
      setFixingIds(prev => ({ ...prev, [prod.id]: false }));
    }
  };

  const handleDirectUploadChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const target = uploadTargetRef.current;
    if (!file || !target) return;
    const { product: prod, currentUrl } = target;
    setFixingIds(prev => ({ ...prev, [prod.id]: true }));
    try {
      const uploaded = await productImageManagerService.uploadAndAssignImageFile(file, {
        productId: prod.id,
        productName: prod.title,
        category: prod.category,
        targetFormat: 'webp',
        autoWebpLossless: true
      });
      if (uploaded?.url) {
        await fixSingleCatalogImage({
          recordId: prod.id,
          recordType: 'PRODUCT',
          title: prod.title,
          category: prod.category,
          customImageUrl: uploaded.url.split('?')[0],
          previousImageUrl: currentUrl
        });
        await productImageManagerService.syncFromServer(true, false, { bypassCooldown: true });
        setStatusNotice(`Uploaded new image for "${prod.title}" (${uploaded.url.split('?')[0]}).`);
      }
    } catch (err: any) {
      setStatusNotice(err?.message || `Upload failed for "${prod.title}".`);
    } finally {
      setFixingIds(prev => ({ ...prev, [prod.id]: false }));
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-5">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={e => void handleDirectUploadChange(e)}
      />

      {/* Top Builder Navigation & Instant Publish Bar */}
      <div className="bg-slate-900 text-white rounded-2xl p-4 sm:p-5 border border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-[11px] font-black uppercase tracking-wider text-amber-400">
            <Layers className="w-4 h-4" />
            <span>Pro Visual Drag &amp; Drop Page &amp; Element Builder</span>
          </div>
          <h3 className="text-base sm:text-lg font-black text-white">
            Drag Sections, Hero Columns, Rows × Columns &amp; Individual Product/Supplier Cards
          </h3>
          <p className="text-xs text-slate-300">
            Changes preview immediately across your workspace and sync to Google live site when you click Publish Live.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              onUpdateDisplayConfig(() => mergeHomepageDisplayConfig(DEFAULT_HOMEPAGE_DISPLAY_CONFIG));
              setStatusNotice('Reset layout order and grid dimensions to factory defaults.');
            }}
            className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Defaults</span>
          </button>
          {onPublishNow && (
            <button
              type="button"
              disabled={isSaving}
              onClick={() => void onPublishNow()}
              className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 text-xs font-black inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              {isSaving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
              <span>{isSaving ? 'Publishing...' : 'Publish Live to Server'}</span>
            </button>
          )}
        </div>
      </div>

      {statusNotice && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center justify-between gap-2">
          <span>{statusNotice}</span>
          <button
            type="button"
            onClick={() => setStatusNotice(null)}
            className="text-[11px] text-emerald-700 hover:underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 3 Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('SECTIONS_CANVAS')}
          className={`px-4 py-2.5 rounded-xl text-xs font-black inline-flex items-center gap-2 transition-colors cursor-pointer ${
            activeTab === 'SECTIONS_CANVAS'
              ? 'bg-[#0F294D] text-white shadow-xs'
              : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
          }`}
        >
          <Layers className="w-4 h-4 text-amber-400" />
          <span>1. Drag &amp; Drop Page Sections ({orderedSectionIds.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('HERO_COLUMNS')}
          className={`px-4 py-2.5 rounded-xl text-xs font-black inline-flex items-center gap-2 transition-colors cursor-pointer ${
            activeTab === 'HERO_COLUMNS'
              ? 'bg-[#0F294D] text-white shadow-xs'
              : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
          }`}
        >
          <Columns className="w-4 h-4 text-emerald-400" />
          <span>2. Hero 3-Column Positioner</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('ELEMENTS_GRID')}
          className={`px-4 py-2.5 rounded-xl text-xs font-black inline-flex items-center gap-2 transition-colors cursor-pointer ${
            activeTab === 'ELEMENTS_GRID'
              ? 'bg-[#0F294D] text-white shadow-xs'
              : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
          }`}
        >
          <LayoutGrid className="w-4 h-4 text-orange-400" />
          <span>3. Drag &amp; Drop Cards, Rows × Cols &amp; Images</span>
        </button>
      </div>

      {/* TAB 1: SECTIONS DRAG & DROP CANVAS */}
      {activeTab === 'SECTIONS_CANVAS' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 space-y-2.5">
            <div className="text-xs font-bold text-slate-600 flex items-center justify-between px-1">
              <span>Drag any section row by its handle (or use Up/Down arrows) to reorder the entire homepage:</span>
              <span className="text-[11px] text-slate-400">Top to Bottom Live Order</span>
            </div>

            {orderedSectionIds.map((sectionId, idx) => {
              const stdMeta = SECTION_CATALOG[sectionId];
              const customBlock = (config.customBlocks || []).find(b => b.id === sectionId);
              if (!stdMeta && !customBlock) return null;

              const title = customBlock ? `Custom Block: ${customBlock.title}` : stdMeta.title;
              const subtitle = customBlock ? customBlock.body || customBlock.subtitle || '' : stdMeta.subtitle;
              const badge = customBlock ? 'Custom Promo' : stdMeta.badge;
              const isVisible = customBlock
                ? config.sectionVisibility[customBlock.id] !== false
                : stdMeta.visibilityKey
                ? config.sectionVisibility[stdMeta.visibilityKey] !== false
                : true;

              const layoutKey = stdMeta?.layoutKey;
              const layoutObj = layoutKey ? (config.sectionLayouts as any)?.[layoutKey] : null;

              return (
                <div
                  key={sectionId}
                  draggable
                  onDragStart={() => setDraggedSectionId(sectionId)}
                  onDragOver={e => {
                    e.preventDefault();
                    setDragOverSectionId(sectionId);
                  }}
                  onDragLeave={() => {
                    if (dragOverSectionId === sectionId) setDragOverSectionId(null);
                  }}
                  onDrop={() => handleSectionDrop(sectionId)}
                  onDragEnd={() => {
                    setDraggedSectionId(null);
                    setDragOverSectionId(null);
                  }}
                  className={`p-3.5 rounded-xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    dragOverSectionId === sectionId
                      ? 'border-blue-600 bg-blue-50/70 ring-2 ring-blue-500/30'
                      : isVisible
                      ? 'bg-white border-slate-200 hover:border-slate-300 shadow-2xs'
                      : 'bg-slate-50 border-slate-200/70 opacity-65'
                  }`}
                >
                  <div className="flex items-start sm:items-center gap-3 min-w-0">
                    <div
                      className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-grab active:cursor-grabbing shrink-0"
                      title="Drag to reorder section"
                    >
                      <GripVertical className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded bg-[#0F294D] text-white text-[10px] font-black">
                          #{idx + 1}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-orange-50 text-[#EA580C] border border-orange-200 text-[10px] font-bold">
                          {badge}
                        </span>
                        <h4 className="text-xs sm:text-sm font-black text-slate-900 truncate">{title}</h4>
                      </div>
                      <p className="text-[11px] text-slate-500 truncate mt-0.5">{subtitle}</p>
                    </div>
                  </div>

                  {/* Quick Inline Columns x Rows x Count Controls */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {layoutKey && layoutObj && (
                      <div className="flex items-center gap-1.5 bg-slate-100 px-2.5 py-1.5 rounded-lg border border-slate-200 text-[11px]">
                        <Sliders className="w-3 h-3 text-[#0F294D]" />
                        <span className="text-slate-600 font-semibold">Cols:</span>
                        <select
                          value={layoutObj.columns || 4}
                          onChange={e =>
                            handleUpdateSectionLayout(layoutKey, {
                              columns: Number(e.target.value)
                            })
                          }
                          className="bg-white border border-slate-300 rounded px-1.5 py-0.5 font-bold text-slate-900 cursor-pointer"
                        >
                          {[1, 2, 3, 4, 5, 6].map(n => (
                            <option key={n} value={n}>
                              {n}
                            </option>
                          ))}
                        </select>

                        <span className="text-slate-600 font-semibold ml-1">Rows:</span>
                        <select
                          value={layoutObj.rows || 2}
                          onChange={e => {
                            const rows = Number(e.target.value);
                            const cols = Number(layoutObj.columns) || 4;
                            handleUpdateSectionLayout(layoutKey, {
                              rows,
                              itemCount: Math.max(cols * rows, Number(layoutObj.itemCount) || cols * rows)
                            });
                          }}
                          className="bg-white border border-slate-300 rounded px-1.5 py-0.5 font-bold text-slate-900 cursor-pointer"
                        >
                          {[1, 2, 3, 4, 5, 6, 8, 10].map(n => (
                            <option key={n} value={n}>
                              {n}
                            </option>
                          ))}
                        </select>

                        <span className="text-slate-600 font-semibold ml-1">Items:</span>
                        <input
                          type="number"
                          min={1}
                          max={60}
                          value={layoutObj.itemCount || 8}
                          onChange={e =>
                            handleUpdateSectionLayout(layoutKey, {
                              itemCount: Math.max(1, Math.min(60, Number(e.target.value) || 4))
                            })
                          }
                          className="w-12 bg-white border border-slate-300 rounded px-1 py-0.5 font-bold text-slate-900 text-center"
                        />
                      </div>
                    )}

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => handleMoveSection(sectionId, -1)}
                        className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 text-slate-700 cursor-pointer"
                        title="Move Section Up"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === orderedSectionIds.length - 1}
                        onClick={() => handleMoveSection(sectionId, 1)}
                        className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 text-slate-700 cursor-pointer"
                        title="Move Section Down"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleSectionVisibility(sectionId)}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer ${
                          isVisible
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
                            : 'bg-rose-50 text-rose-800 border border-rose-200 hover:bg-rose-100'
                        }`}
                      >
                        {isVisible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        <span>{isVisible ? 'Visible' : 'Hidden'}</span>
                      </button>
                      {customBlock && (
                        <button
                          type="button"
                          onClick={() => handleDeleteCustomBlock(customBlock.id)}
                          className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 cursor-pointer"
                          title="Delete Custom Block"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right Sidebar: Add Custom Promo Block */}
          <div className="lg:col-span-4 space-y-4">
            <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-2xs space-y-3.5">
              <div className="flex items-center gap-2">
                <Plus className="w-4 h-4 text-[#EA580C]" />
                <h4 className="text-sm font-black text-[#0F294D]">Add Custom Draggable Section</h4>
              </div>
              <p className="text-xs text-slate-500">
                Create a custom promotional banner or industry spotlight block and drag it anywhere on the homepage.
              </p>

              <form onSubmit={handleAddCustomBlock} className="space-y-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Eyebrow Subtitle</label>
                  <input
                    type="text"
                    value={newBlockSubtitle}
                    onChange={e => setNewBlockSubtitle(e.target.value)}
                    placeholder="e.g. VERIFIED GLOBAL TRADE"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Section Heading *</label>
                  <input
                    type="text"
                    required
                    value={newBlockTitle}
                    onChange={e => setNewBlockTitle(e.target.value)}
                    placeholder="e.g. Direct Factory Container Deals — Q4 Clearance"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Description</label>
                  <textarea
                    rows={2}
                    value={newBlockDesc}
                    onChange={e => setNewBlockDesc(e.target.value)}
                    placeholder="Describe the promotion, trade protection, or sourcing advantage..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Button Text</label>
                    <input
                      type="text"
                      value={newBlockCta}
                      onChange={e => setNewBlockCta(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Color Theme</label>
                    <select
                      value={newBlockSurface}
                      onChange={e => setNewBlockSurface(e.target.value as any)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs font-bold"
                    >
                      <option value="navy">Trade Navy</option>
                      <option value="amber">Action Orange</option>
                      <option value="slate">Dark Slate</option>
                      <option value="white">Clean White</option>
                    </select>
                  </div>
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Insert Draggable Section</span>
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: HERO 3-COLUMN DRAG & DROP POSITIONER */}
      {activeTab === 'HERO_COLUMNS' && (
        <div className="bg-white rounded-2xl p-5 border border-slate-200 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
            <div>
              <h4 className="text-sm font-black text-[#0F294D]">
                Hero 3-Column Portal Layout — Drag Left, Center, or Right to Reposition
              </h4>
              <p className="text-xs text-slate-500">
                Swap the position of the Top Categories sidebar, Center Sliding Banner, and Right RFQ/Registration card.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                onUpdateDisplayConfig(prev => ({
                  ...prev,
                  heroColumnsOrder: [...DEFAULT_HERO_COLUMNS_ORDER]
                }))
              }
              className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
            >
              Reset Default 3-Column Order
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {heroColumnOrder.map((colKey, idx) => {
              const meta = HERO_COLUMN_META[colKey];
              return (
                <div
                  key={colKey}
                  draggable
                  onDragStart={() => setDraggedHeroCol(colKey)}
                  onDragOver={e => e.preventDefault()}
                  onDrop={() => handleHeroColDrop(colKey)}
                  className="p-4 rounded-2xl border-2 border-dashed border-slate-300 hover:border-[#0F294D] bg-slate-50/70 flex flex-col justify-between gap-4 cursor-grab active:cursor-grabbing transition-all"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#0F294D] text-white text-[10px] font-black">
                        Column Slot #{idx + 1}
                      </span>
                      <span className="text-[11px] font-bold text-[#EA580C]">{meta.widthBadge}</span>
                    </div>
                    <h5 className="text-sm font-black text-slate-900">{meta.title}</h5>
                    <p className="text-xs text-slate-600 leading-relaxed">{meta.subtitle}</p>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-slate-200 text-[11px] font-bold text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <GripVertical className="w-3.5 h-3.5" />
                      Drag to swap column
                    </span>
                    <div className="flex items-center gap-1">
                      {idx > 0 && (
                        <button
                          type="button"
                          onMouseDown={() => setDraggedHeroCol(colKey)}
                          onClick={() => handleHeroColDrop(heroColumnOrder[idx - 1])}
                          className="px-2 py-1 rounded bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 cursor-pointer"
                        >
                          ← Left
                        </button>
                      )}
                      {idx < 2 && (
                        <button
                          type="button"
                          onMouseDown={() => setDraggedHeroCol(colKey)}
                          onClick={() => handleHeroColDrop(heroColumnOrder[idx + 1])}
                          className="px-2 py-1 rounded bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 cursor-pointer"
                        >
                          Right →
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: ELEMENTS / CARDS DRAG & DROP GRID + INLINE IMAGE INSPECTOR */}
      {activeTab === 'ELEMENTS_GRID' && (
        <div className="space-y-4">
          {/* Target Section Selector + Grid Dimensions Bar */}
          <div className="bg-white rounded-2xl p-4 border border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <label className="text-xs font-black text-[#0F294D]">Select Section to Edit Cards &amp; Grid:</label>
              <select
                value={elementTarget}
                onChange={e => setElementTarget(e.target.value as ElementTargetKey)}
                className="px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-black text-slate-900 cursor-pointer"
              >
                <option value="featuredProducts">Homepage — Latest &amp; Featured Products</option>
                <option value="productsDirectory">Full Product Directory Page (/products)</option>
                <option value="sectorShowcases">Homepage — 6 Industry Sector Showcases</option>
                <option value="recentRfqs">Homepage — Latest Buy Offers (RFQs)</option>
                <option value="buyLeadsDirectory">Full RFQ / Buy Leads Directory Page</option>
                <option value="verifiedSuppliers">Homepage — Audited Global Suppliers</option>
                <option value="newlyRegisteredCompanies">Homepage — Latest Registered Companies</option>
                <option value="suppliersDirectory">Full Suppliers Directory Page</option>
              </select>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={elementSearch}
                  onChange={e => setElementSearch(e.target.value)}
                  placeholder="Filter cards by title..."
                  className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs"
                />
              </div>
            </div>

            {/* Live Columns x Rows x Total Items Controls for Selected Section */}
            <div className="flex flex-wrap items-center gap-2 bg-slate-100 p-2 rounded-xl border border-slate-200 text-xs">
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-slate-700">Columns:</span>
                <select
                  value={activeElementLayout.columns || 4}
                  onChange={e =>
                    handleUpdateSectionLayout(elementTarget, {
                      columns: Number(e.target.value)
                    })
                  }
                  className="bg-white border border-slate-300 rounded-lg px-2 py-1 font-black text-[#0F294D] cursor-pointer"
                >
                  {[1, 2, 3, 4, 5, 6].map(n => (
                    <option key={n} value={n}>
                      {n} Columns
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="font-bold text-slate-700">Rows:</span>
                <select
                  value={activeElementLayout.rows || 3}
                  onChange={e => {
                    const rows = Number(e.target.value);
                    const cols = Number(activeElementLayout.columns) || 4;
                    handleUpdateSectionLayout(elementTarget, {
                      rows,
                      itemCount: Math.max(cols * rows, Number(activeElementLayout.itemCount) || cols * rows)
                    });
                  }}
                  className="bg-white border border-slate-300 rounded-lg px-2 py-1 font-black text-[#0F294D] cursor-pointer"
                >
                  {[1, 2, 3, 4, 5, 6, 8, 10, 12].map(n => (
                    <option key={n} value={n}>
                      {n} Rows
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="font-bold text-slate-700">Visible Cards:</span>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={activeElementLayout.itemCount || 12}
                  onChange={e =>
                    handleUpdateSectionLayout(elementTarget, {
                      itemCount: Math.max(1, Math.min(100, Number(e.target.value) || 4))
                    })
                  }
                  className="w-16 bg-white border border-slate-300 rounded-lg px-2 py-1 font-black text-emerald-700 text-center"
                />
              </div>

              <div className="flex items-center gap-1.5">
                <span className="font-bold text-slate-700">Display:</span>
                <select
                  value={activeElementLayout.layoutMode || 'GRID'}
                  onChange={e =>
                    handleUpdateSectionLayout(elementTarget, {
                      layoutMode: e.target.value
                    })
                  }
                  className="bg-white border border-slate-300 rounded-lg px-2 py-1 font-black text-slate-900 cursor-pointer"
                >
                  <option value="GRID">Multi-Row Grid</option>
                  <option value="CAROUSEL">Sliding Carousel</option>
                </select>
              </div>
            </div>
          </div>

          {elementTarget === 'sectorShowcases' && (
            <div className="bg-white rounded-2xl p-4 border border-slate-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
                <div>
                  <h4 className="text-xs font-black text-[#0F294D]">
                    Commodity Sectors (6 Showcases) — Increase / Decrease Display Count &amp; Add / Remove Items
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    Set exact Featured Suppliers &amp; Featured Products counts per commodity sector, or search to add/remove items.
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {DEFAULT_SECTOR_SHOWCASES.map(sec => {
                  const cfg = config.sectorShowcasesConfig?.[sec.id] || {};
                  const supCount =
                    typeof cfg.supplierCount === 'number'
                      ? cfg.supplierCount
                      : Math.max(2, Math.min(12, cfg.pinnedSupplierIds?.length || 2));
                  const prodCount =
                    typeof cfg.productCount === 'number'
                      ? cfg.productCount
                      : Math.max(0, Math.min(24, Number(activeElementLayout.itemCount) || 4));
                  const isSupOpen =
                    activeBuilderSectorPicker?.sectorId === sec.id &&
                    activeBuilderSectorPicker?.mode === 'SUPPLIERS';
                  const isProdOpen =
                    activeBuilderSectorPicker?.sectorId === sec.id &&
                    activeBuilderSectorPicker?.mode === 'PRODUCTS';

                  return (
                    <div key={sec.id} className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2.5">
                      <div className="font-black text-xs text-[#0F294D]">{sec.title}</div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-slate-700">Suppliers:</span>
                          <button
                            type="button"
                            disabled={supCount <= 0}
                            onClick={() => handleBuilderSectorCount(sec.id, 'SUPPLIERS', supCount - 1)}
                            className="w-6 h-6 rounded bg-white border border-slate-300 hover:bg-slate-100 disabled:opacity-40 flex items-center justify-center cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="w-6 text-center font-black text-[#0F294D] tabular-nums">{supCount}</span>
                          <button
                            type="button"
                            disabled={supCount >= 12}
                            onClick={() => handleBuilderSectorCount(sec.id, 'SUPPLIERS', supCount + 1)}
                            className="w-6 h-6 rounded bg-white border border-slate-300 hover:bg-slate-100 disabled:opacity-40 flex items-center justify-center cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            if (isSupOpen) setActiveBuilderSectorPicker(null);
                            else {
                              setActiveBuilderSectorPicker({ sectorId: sec.id, mode: 'SUPPLIERS' });
                              setBuilderSectorQuery('');
                            }
                          }}
                          className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer border ${
                            isSupOpen
                              ? 'bg-amber-400 text-slate-950 border-amber-300'
                              : 'bg-blue-600 text-white border-blue-500 hover:bg-blue-500'
                          }`}
                        >
                          Add / Remove Suppliers
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-slate-700">Products:</span>
                          <button
                            type="button"
                            disabled={prodCount <= 0}
                            onClick={() => handleBuilderSectorCount(sec.id, 'PRODUCTS', prodCount - 1)}
                            className="w-6 h-6 rounded bg-white border border-slate-300 hover:bg-slate-100 disabled:opacity-40 flex items-center justify-center cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="w-6 text-center font-black text-emerald-700 tabular-nums">{prodCount}</span>
                          <button
                            type="button"
                            disabled={prodCount >= 24}
                            onClick={() => handleBuilderSectorCount(sec.id, 'PRODUCTS', prodCount + 1)}
                            className="w-6 h-6 rounded bg-white border border-slate-300 hover:bg-slate-100 disabled:opacity-40 flex items-center justify-center cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            if (isProdOpen) setActiveBuilderSectorPicker(null);
                            else {
                              setActiveBuilderSectorPicker({ sectorId: sec.id, mode: 'PRODUCTS' });
                              setBuilderSectorQuery('');
                            }
                          }}
                          className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer border ${
                            isProdOpen
                              ? 'bg-amber-400 text-slate-950 border-amber-300'
                              : 'bg-blue-600 text-white border-blue-500 hover:bg-blue-500'
                          }`}
                        >
                          Add / Remove Products
                        </button>
                      </div>

                      {(isSupOpen || isProdOpen) && (() => {
                        const mode = activeBuilderSectorPicker!.mode;
                        const q = builderSectorQuery.trim().toLowerCase();
                        const pinnedList = (mode === 'SUPPLIERS' ? cfg.pinnedSupplierIds : cfg.pinnedProductIds) || [];
                        const hiddenList = (mode === 'SUPPLIERS' ? cfg.hiddenSupplierIds : cfg.hiddenProductIds) || [];
                        const pool =
                          mode === 'SUPPLIERS'
                            ? MOCK_COMPANIES.map(c => ({ id: c.id, title: c.companyName, sub: c.country || '' }))
                            : allProducts.map(p => ({ id: p.id, title: p.title, sub: p.category || '' }));
                        const filtered = (q
                          ? pool.filter(x => x.title.toLowerCase().includes(q) || x.sub.toLowerCase().includes(q) || x.id.toLowerCase().includes(q))
                          : pool
                        ).slice(0, 25);

                        return (
                          <div className="p-2.5 rounded-lg bg-slate-900 text-white space-y-2 text-[11px]">
                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                value={builderSectorQuery}
                                onChange={e => setBuilderSectorQuery(e.target.value)}
                                placeholder={`Search ${mode === 'SUPPLIERS' ? 'suppliers' : 'products'}...`}
                                className="flex-1 px-2.5 py-1 rounded bg-slate-800 border border-slate-600 text-white placeholder:text-slate-400"
                              />
                              <button
                                type="button"
                                onClick={() => setActiveBuilderSectorPicker(null)}
                                className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <div className="max-h-40 overflow-y-auto divide-y divide-slate-800">
                              {filtered.map(item => {
                                const isPinned = pinnedList.includes(item.id);
                                const isHidden = hiddenList.includes(item.id);
                                return (
                                  <div key={item.id} className="py-1.5 flex items-center justify-between gap-2">
                                    <div className="min-w-0 flex-1 truncate">{item.title}</div>
                                    <div className="flex items-center gap-1 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() => handleBuilderSectorItem(sec.id, mode, 'PIN', item.id)}
                                        className={`px-2 py-0.5 rounded font-bold cursor-pointer ${
                                          isPinned ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 hover:bg-blue-600'
                                        }`}
                                      >
                                        {isPinned ? 'Added' : 'Add'}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleBuilderSectorItem(sec.id, mode, 'HIDE', item.id)}
                                        className={`px-2 py-0.5 rounded font-bold cursor-pointer ${
                                          isHidden ? 'bg-emerald-600 text-white' : 'bg-rose-800 hover:bg-rose-700'
                                        }`}
                                      >
                                        {isHidden ? 'Restore' : 'Remove'}
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Live Draggable Cards Grid Preview */}
          <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-600">
              <span>
                Showing live preview in{' '}
                <strong className="text-slate-900">{activeElementLayout.columns || 4} Columns</strong> ×{' '}
                <strong className="text-slate-900">{activeElementLayout.rows || 3} Rows</strong> (Drag any card to
                reposition, or click Inspect / Auto-Fix / Upload to change its image):
              </span>
              <span className="font-bold text-[#0F294D]">
                {pinnedIdsForTarget.length} Pinned · {hiddenIdsForTarget.length} Hidden
              </span>
            </div>

            <div
              className={`grid ${getResponsiveGridColsClass(
                Number(activeElementLayout.columns) || 4,
                false,
                true
              )} gap-3`}
            >
              {orderedCardsForTarget.map((item: any, idx: number) => {
                const id = item.id;
                const isPinned = pinnedIdsForTarget.includes(id);
                const isHidden = hiddenIdsForTarget.includes(id);

                const title = item.title || item.productName || item.companyName || id;
                const subtitle = item.category || item.buyerCountry || item.country || '';
                let imgUrl = '';

                if (isProductTarget) {
                  imgUrl = productImageManagerService.resolveImageSrc({
                    src: item.images?.[0],
                    productId: item.id,
                    productTitle: item.title,
                    category: item.category,
                    imageIndex: 0
                  });
                } else if (!isRfqTarget) {
                  const media = resolveSupplierProductMedia(item, allProducts);
                  imgUrl = media.productOfSupplyImage;
                }

                return (
                  <div
                    key={id}
                    draggable
                    onDragStart={() => setDraggedCardId(id)}
                    onDragOver={e => e.preventDefault()}
                    onDrop={() => handleCardDrop(id)}
                    className={`rounded-xl border p-2.5 bg-white transition-all flex flex-col justify-between gap-2 cursor-grab active:cursor-grabbing ${
                      isHidden
                        ? 'opacity-45 border-rose-300 bg-rose-50/30'
                        : isPinned
                        ? 'border-amber-400 ring-1 ring-amber-400/50 shadow-xs'
                        : 'border-slate-200 hover:border-slate-300 shadow-2xs'
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-1">
                        <span className="px-1.5 py-0.5 rounded bg-slate-900 text-white text-[10px] font-black inline-flex items-center gap-1">
                          <GripVertical className="w-3 h-3 text-amber-400" />#{idx + 1}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleTogglePinCard(id)}
                            className={`p-1 rounded text-[10px] font-bold cursor-pointer ${
                              isPinned
                                ? 'bg-amber-400 text-slate-950'
                                : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                            }`}
                            title={isPinned ? 'Unpin card' : 'Pin card to top'}
                          >
                            {isPinned ? <PinOff className="w-3 h-3" /> : <Pin className="w-3 h-3" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleHideCard(id)}
                            className={`p-1 rounded text-[10px] font-bold cursor-pointer ${
                              isHidden
                                ? 'bg-rose-600 text-white'
                                : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                            }`}
                            title={isHidden ? 'Unhide card' : 'Hide card'}
                          >
                            {isHidden ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                          </button>
                        </div>
                      </div>

                      {imgUrl && (
                        <div className="relative h-28 rounded-lg overflow-hidden bg-slate-100 border border-slate-200">
                          <SafeImage
                            src={imgUrl}
                            alt={title}
                            productId={isProductTarget ? id : undefined}
                            productTitle={title}
                            category={subtitle}
                            type="product"
                            className="w-full h-full"
                            imgClassName="w-full h-full object-cover"
                          />
                        </div>
                      )}

                      <div>
                        <div className="text-[10px] font-bold text-[#EA580C] uppercase truncate">{subtitle}</div>
                        <h5 className="text-xs font-bold text-slate-900 line-clamp-2 leading-snug">{title}</h5>
                      </div>
                    </div>

                    {isProductTarget && (
                      <div className="grid grid-cols-3 gap-1 pt-2 border-t border-slate-100">
                        <button
                          type="button"
                          onClick={() => setInspectingProduct({ product: item as Product, imageUrl: imgUrl })}
                          className="px-1.5 py-1 rounded bg-slate-900 hover:bg-blue-900 text-white text-[10px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                          title="Inspect & choose Wikimedia / Vault photo (shows IN USE · TRADE HEAVEN tags)"
                        >
                          <ImageIcon className="w-3 h-3" />
                          <span>Inspect</span>
                        </button>
                        <button
                          type="button"
                          disabled={Boolean(fixingIds[id])}
                          onClick={() => void handleQuickAutoFixProduct(item as Product, imgUrl)}
                          className="px-1.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-[10px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                          title="Auto-fix with unique unused image"
                        >
                          <span>{fixingIds[id] ? '...' : 'Fix'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            uploadTargetRef.current = { product: item as Product, currentUrl: imgUrl };
                            fileInputRef.current?.click();
                          }}
                          className="px-1.5 py-1 rounded bg-[#EA580C] hover:bg-[#C2410C] text-white text-[10px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                          title="Upload custom photo from device"
                        >
                          <Upload className="w-3 h-3" />
                          <span>Upload</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {inspectingProduct && (
        <AdminQuickImageInspectorModal
          product={inspectingProduct.product}
          currentImageUrl={inspectingProduct.imageUrl}
          onClose={() => setInspectingProduct(null)}
          onImageUpdated={(_pid, newUrl) => {
            setStatusNotice(`Updated image for "${inspectingProduct.product.title}" -> ${newUrl}`);
          }}
        />
      )}
    </div>
  );
};
