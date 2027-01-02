import React, { useState, useMemo, useRef } from 'react';
import {
  Plus,
  Search,
  Globe,
  FileText,
  Edit3,
  Trash2,
  Copy,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  Monitor,
  Tablet,
  Smartphone,
  ArrowLeft,
  Save,
  Layers,
  LayoutGrid,
  Settings,
  Sliders,
  Upload,
  Check,
  X,
  Eye,
  ArrowUp,
  ArrowDown,
  Loader2,
  Wand2
} from 'lucide-react';
import { ActiveView, Product, RfqRequirement } from '../../types';
import { useSiteContent } from '../../context/SiteContentContext';
import { useAuth } from '../../context/AuthContext';
import {
  CustomPageDefinition,
  CustomPageSection,
  CustomPageSectionLayout,
  CustomPageWidget,
  CustomPageWidgetStyle,
  CustomPageWidgetType,
  CUSTOM_PAGE_TEMPLATES,
  SECTION_LAYOUT_PRESETS,
  WIDGET_PALETTE_ITEMS,
  createDefaultWidget,
  createSectionFromLayout,
  generateBuilderId,
  normalizeCustomPageSlug
} from '../../types/customPageTypes';
import { CustomPageRenderer } from '../cms/CustomPageRenderer';
import { bigrockApi } from '../../services/bigrockApi';
import { getCatalogProducts, getCatalogRfqs } from '../../data/catalogLoader';

interface ElementorCustomPageStudioProps {
  products?: Product[];
  rfqs?: RfqRequirement[];
  onNavigate?: (view: ActiveView | string, options?: any) => void;
  initialEditPageId?: string | null;
}

type LeftPanelTab = 'WIDGETS' | 'INSPECTOR' | 'STRUCTURE' | 'PAGE_SETTINGS';
type InspectorSubTab = 'CONTENT' | 'STYLE' | 'ADVANCED';

const SITE_VIEW_TARGET_OPTIONS: Array<{ value: string; label: string }> = [
  { value: 'HOMEPAGE', label: 'Homepage' },
  { value: 'PRODUCT_DIRECTORY', label: 'Products Catalog' },
  { value: 'SUPPLIERS_DIRECTORY', label: 'Verified Suppliers' },
  { value: 'BUY_LEADS', label: 'Buy Leads / RFQs' },
  { value: 'BUYERS_DIRECTORY', label: 'Verified Buyers' },
  { value: 'POST_BUY_REQUIREMENT', label: 'Post Buying Request' },
  { value: 'POST_SELL_OFFER', label: 'Post Sell Offer' },
  { value: 'PREMIUM_MEMBERSHIP', label: 'Premium Plans & Pricing' },
  { value: 'MEDIATOR_ENGINE', label: 'Settlement & Verification & Bank-to-Bank Settlement' },
  { value: 'TRADE_TOOLS', label: 'Incoterms & Trade Tools' },
  { value: 'CONTACT_US', label: 'Contact Us' },
  { value: 'ABOUT_US', label: 'About Us' },
  { value: 'SEO_BLOG', label: 'Trade Blog' }
];

const CTA_ACTION_OPTIONS: Array<{ value: string; label: string }> = [
  { value: 'SITE_VIEW', label: 'Open Marketplace Page' },
  { value: 'OPEN_RFQ_MODAL', label: 'Open Post RFQ Modal' },
  { value: 'OPEN_CONTACT_MODAL', label: 'Open Contact Desk Modal' },
  { value: 'OPEN_REGISTER', label: 'Open Registration Modal' },
  { value: 'CUSTOM_PAGE', label: 'Open Another Custom Page (slug)' },
  { value: 'EXTERNAL_URL', label: 'Open Custom / External URL' }
];

export const ElementorCustomPageStudio: React.FC<ElementorCustomPageStudioProps> = ({
  products = [],
  rfqs = [],
  onNavigate,
  initialEditPageId = null
}) => {
  const { siteContent, updateSiteContent } = useSiteContent();
  const { user: currentUser } = useAuth();

  const resolvedProducts = useMemo(
    () => (products && products.length > 0 ? products : getCatalogProducts()),
    [products]
  );
  const resolvedRfqs = useMemo(
    () => (rfqs && rfqs.length > 0 ? rfqs : getCatalogRfqs()),
    [rfqs]
  );

  const savedPages: CustomPageDefinition[] = useMemo(
    () => (Array.isArray(siteContent?.customPages) ? siteContent.customPages : []),
    [siteContent?.customPages]
  );

  const [editingPage, setEditingPage] = useState<CustomPageDefinition | null>(() => {
    let targetIdOrSlug = initialEditPageId;
    if (!targetIdOrSlug && typeof window !== 'undefined') {
      try {
        const params = new URLSearchParams(window.location.search);
        const paramEdit = params.get('editPage') || params.get('pageId');
        const ssEdit = sessionStorage.getItem('th_edit_custom_page_id');
        if (paramEdit) {
          targetIdOrSlug = paramEdit;
        } else if (ssEdit) {
          targetIdOrSlug = ssEdit;
          sessionStorage.removeItem('th_edit_custom_page_id');
        }
      } catch {}
    }
    if (targetIdOrSlug) {
      const found = (siteContent?.customPages || []).find(
        p => p.id === targetIdOrSlug || p.slug === targetIdOrSlug
      );
      if (found) return JSON.parse(JSON.stringify(found));
    }
    return null;
  });

  const [leftTab, setLeftTab] = useState<LeftPanelTab>('WIDGETS');
  const [inspectorTab, setInspectorTab] = useState<InspectorSubTab>('CONTENT');
  const [deviceMode, setDeviceMode] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(null);
  const [selectedColumnId, setSelectedColumnId] = useState<string | null>(null);
  const [selectedWidgetId, setSelectedWidgetId] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PUBLISHED' | 'DRAFT' | 'ARCHIVED'>('ALL');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createModalMode, setCreateModalMode] = useState<'AI' | 'TEMPLATE'>('AI');
  const [newPageTitle, setNewPageTitle] = useState('');
  const [newPageSlug, setNewPageSlug] = useState('');
  const [newPageTemplateId, setNewPageTemplateId] = useState<string>('commodity-landing');

  // Elementor AI Builder states
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiTone, setAiTone] = useState('Corporate Executive B2B');
  const [aiGoal, setAiGoal] = useState('Lead Generation & Direct RFQs');
  const [aiAutoPublish, setAiAutoPublish] = useState(false);
  const [isAiGenerating, setIsAiGenerating] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const [showAiSectionModal, setShowAiSectionModal] = useState(false);
  const [aiSectionPrompt, setAiSectionPrompt] = useState('');
  const [isAiSectionBusy, setIsAiSectionBusy] = useState(false);

  const [widgetAiInstruction, setWidgetAiInstruction] = useState('');
  const [isWidgetAiBusy, setIsWidgetAiBusy] = useState(false);
  const [isSeoAiBusy, setIsSeoAiBusy] = useState(false);

  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingAsset, setIsUploadingAsset] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const fileUploadRef = useRef<HTMLInputElement | null>(null);
  const pendingImageSetterRef = useRef<((url: string) => void) | null>(null);

  const showNotice = (type: 'success' | 'error', text: string) => {
    setToast({ type, text });
    window.setTimeout(() => {
      setToast(prev => (prev?.text === text ? null : prev));
    }, 4500);
  };

  const triggerUploadFor = (onUrl: (url: string) => void) => {
    pendingImageSetterRef.current = onUrl;
    if (fileUploadRef.current) {
      fileUploadRef.current.value = '';
      fileUploadRef.current.click();
    }
  };

  const handleFileInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !pendingImageSetterRef.current) return;
    setIsUploadingAsset(true);
    try {
      const res = await bigrockApi.uploadFile(file, 'custom-pages');
      const uploadedUrl = res?.url || res?.publicUrl;
      if (res?.success && uploadedUrl) {
        pendingImageSetterRef.current(uploadedUrl);
        showNotice('success', 'Image uploaded and inserted into your page.');
      } else {
        showNotice('error', res?.error || 'Image upload failed.');
      }
    } catch {
      showNotice('error', 'Failed to upload image file.');
    } finally {
      setIsUploadingAsset(false);
      pendingImageSetterRef.current = null;
    }
  };

  const openEditorForPage = (page: CustomPageDefinition) => {
    const clone: CustomPageDefinition = JSON.parse(JSON.stringify(page));
    setEditingPage(clone);
    const firstSec = clone.sections?.[0];
    setSelectedSectionId(firstSec?.id || null);
    setSelectedColumnId(firstSec?.columns?.[0]?.id || null);
    setSelectedWidgetId(firstSec?.columns?.[0]?.widgets?.[0]?.id || null);
    setLeftTab(firstSec?.columns?.[0]?.widgets?.[0] ? 'INSPECTOR' : 'WIDGETS');
  };

  const handleCreatePageConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    const tpl =
      CUSTOM_PAGE_TEMPLATES.find(t => t.id === newPageTemplateId) || CUSTOM_PAGE_TEMPLATES[0];
    const title = newPageTitle.trim() || tpl.defaultTitle;
    let baseSlug = normalizeCustomPageSlug(newPageSlug.trim() || title);
    const existingSlugs = new Set(savedPages.map(p => p.slug));
    if (existingSlugs.has(baseSlug)) {
      baseSlug = `${baseSlug}-${Date.now().toString(36).slice(-4)}`;
    }
    const now = new Date().toISOString();
    const created: CustomPageDefinition = {
      id: generateBuilderId('page'),
      slug: baseSlug,
      title,
      description: `${title} — Official B2B portal on Trade Heaven.`,
      keywords: `${title}, Trade Heaven, B2B wholesale`,
      status: 'DRAFT',
      showInHeaderNav: false,
      navLabel: title.split(' ').slice(0, 2).join(' '),
      showInFooter: false,
      includeInSitemap: true,
      templatePreset: tpl.id,
      sections: tpl.buildSections(),
      createdAt: now,
      updatedAt: now
    };
    setShowCreateModal(false);
    setNewPageTitle('');
    setNewPageSlug('');
    await persistPageRecord(created, false);
    openEditorForPage(created);
  };

  // ================= ELEMENTOR AI API ACTIONS =================
  const callCustomPageAi = async (payload: Record<string, any>) => {
    const resp = await fetch('/api/v1/admin/custom-pages/ai-generate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-user-role': String(currentUser?.role || 'ADMIN'),
        'x-user-email': String(currentUser?.email || '')
      },
      body: JSON.stringify({
        ...payload,
        user: currentUser
      })
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok || !data?.success) {
      throw new Error(data?.message || `AI generation failed (HTTP ${resp.status}).`);
    }
    return data;
  };

  const handleAiGenerateFullPage = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPrompt = aiPrompt.trim();
    if (!cleanPrompt) {
      setAiError('Describe the page you want AI to build.');
      return;
    }
    setAiError(null);
    setIsAiGenerating(true);
    try {
      const data = await callCustomPageAi({
        mode: 'full_page',
        prompt: cleanPrompt,
        tone: aiTone,
        goal: aiGoal,
        slugHint: newPageSlug.trim() || undefined,
        pageTitle: newPageTitle.trim() || undefined
      });
      const gp = data.generatedPage;
      if (!gp || !Array.isArray(gp.sections) || gp.sections.length === 0) {
        throw new Error('AI returned an incomplete page structure.');
      }

      let baseSlug = normalizeCustomPageSlug(newPageSlug.trim() || gp.slug || gp.title);
      const existingSlugs = new Set(savedPages.map(p => p.slug));
      if (existingSlugs.has(baseSlug)) {
        baseSlug = `${baseSlug}-${Date.now().toString(36).slice(-4)}`;
      }

      const now = new Date().toISOString();
      const aiCreatedPage: CustomPageDefinition = {
        id: generateBuilderId('page'),
        slug: baseSlug,
        title: newPageTitle.trim() || gp.title || 'AI Custom Page',
        description: gp.description || '',
        keywords: gp.keywords || '',
        status: aiAutoPublish ? 'PUBLISHED' : 'DRAFT',
        showInHeaderNav: false,
        navLabel: gp.navLabel || (gp.title || 'Custom').split(' ').slice(0, 2).join(' '),
        showInFooter: false,
        includeInSitemap: true,
        templatePreset: 'ai-generated',
        customCss: gp.customCss || '',
        sections: gp.sections,
        createdAt: now,
        updatedAt: now,
        publishedAt: aiAutoPublish ? now : undefined
      };

      setShowCreateModal(false);
      setAiPrompt('');
      setNewPageTitle('');
      setNewPageSlug('');
      await persistPageRecord(aiCreatedPage, aiAutoPublish);
      openEditorForPage(aiCreatedPage);
      showNotice(
        'success',
        data.summary || `AI built "${aiCreatedPage.title}" with ${aiCreatedPage.sections.length} sections.`
      );
    } catch (err: any) {
      setAiError(err?.message || 'Could not generate AI page.');
    } finally {
      setIsAiGenerating(false);
    }
  };

  const handleAiGenerateSection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPage) return;
    const cleanPrompt = aiSectionPrompt.trim();
    if (!cleanPrompt) return;
    setIsAiSectionBusy(true);
    try {
      const existingSummary = editingPage.sections
        .map(s => `${s.label} (${s.columns.flatMap(c => c.widgets.map(w => w.type)).join(', ')})`)
        .join(' | ');
      const data = await callCustomPageAi({
        mode: 'add_section',
        prompt: cleanPrompt,
        tone: aiTone,
        pageTitle: editingPage.title,
        existingSummary
      });
      if (!data.section) throw new Error('AI did not return a valid section.');
      mutateEditingSections(secs => [...secs, data.section]);
      setSelectedSectionId(data.section.id);
      setSelectedColumnId(data.section.columns?.[0]?.id || null);
      const firstWidget = data.section.columns?.[0]?.widgets?.[0];
      setSelectedWidgetId(firstWidget?.id || null);
      setLeftTab(firstWidget ? 'INSPECTOR' : 'WIDGETS');
      setShowAiSectionModal(false);
      setAiSectionPrompt('');
      showNotice('success', data.summary || 'AI section added to your canvas.');
    } catch (err: any) {
      showNotice('error', err?.message || 'AI section generation failed.');
    } finally {
      setIsAiSectionBusy(false);
    }
  };

  const handleAiRewriteSelectedWidget = async (customInstruction?: string) => {
    if (!editingPage || !selectedWidgetContext) return;
    const instruction = (customInstruction ?? widgetAiInstruction).trim() || 'Improve clarity, persuasiveness, and B2B authority.';
    setIsWidgetAiBusy(true);
    try {
      const data = await callCustomPageAi({
        mode: 'rewrite_widget',
        prompt: instruction,
        tone: aiTone,
        pageTitle: editingPage.title,
        widget: selectedWidgetContext.widget
      });
      updateSelectedWidget(data.props, data.style);
      setWidgetAiInstruction('');
      showNotice('success', data.summary || 'Widget updated with AI.');
    } catch (err: any) {
      showNotice('error', err?.message || 'AI widget rewrite failed.');
    } finally {
      setIsWidgetAiBusy(false);
    }
  };

  const handleAiOptimizeSeo = async () => {
    if (!editingPage) return;
    setIsSeoAiBusy(true);
    try {
      const existingSummary = editingPage.sections
        .map(s => {
          const texts = s.columns
            .flatMap(c => c.widgets)
            .map(w => w.props?.headline || w.props?.heading || w.props?.text || w.props?.body || '')
            .filter(Boolean)
            .join(' ');
          return `${s.label}: ${texts}`;
        })
        .join(' | ')
        .slice(0, 1800);

      const data = await callCustomPageAi({
        mode: 'seo_optimize',
        pageTitle: editingPage.title,
        slugHint: editingPage.slug,
        existingSummary
      });
      if (data.seo) {
        setEditingPage(prev =>
          prev
            ? {
                ...prev,
                title: data.seo.title || prev.title,
                slug: data.seo.slug || prev.slug,
                navLabel: data.seo.navLabel || prev.navLabel,
                description: data.seo.description || prev.description,
                keywords: data.seo.keywords || prev.keywords,
                updatedAt: new Date().toISOString()
              }
            : prev
        );
        showNotice('success', data.summary || 'SEO metadata auto-filled by AI.');
      }
    } catch (err: any) {
      showNotice('error', err?.message || 'AI SEO optimization failed.');
    } finally {
      setIsSeoAiBusy(false);
    }
  };

  const persistPageRecord = async (
    pageToSave: CustomPageDefinition,
    publishNow: boolean
  ): Promise<boolean> => {
    setIsSaving(true);
    try {
      const now = new Date().toISOString();
      const normalizedSlug = normalizeCustomPageSlug(pageToSave.slug || pageToSave.title);
      const duplicateSlug = savedPages.find(
        p => p.slug === normalizedSlug && p.id !== pageToSave.id
      );
      const finalSlug = duplicateSlug
        ? `${normalizedSlug}-${pageToSave.id.slice(-4)}`
        : normalizedSlug;

      const finalPage: CustomPageDefinition = {
        ...pageToSave,
        slug: finalSlug,
        status: publishNow ? 'PUBLISHED' : pageToSave.status,
        publishedAt: publishNow
          ? pageToSave.publishedAt || now
          : pageToSave.publishedAt,
        updatedAt: now
      };

      const nextList = [
        finalPage,
        ...savedPages.filter(p => p.id !== finalPage.id)
      ];

      // 1. Persist through SiteContentContext so Header, Footer, Boot & Incognito sync immediately
      const res = await updateSiteContent(
        {
          ...siteContent,
          customPages: nextList
        },
        currentUser
      );

      // 2. Sync dedicated backend Custom Pages API to update disk backup & regenerate sitemap.xml
      try {
        await fetch('/api/v1/admin/custom-pages', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-user-role': String(currentUser?.role || 'ADMIN'),
            'x-user-email': String(currentUser?.email || '')
          },
          body: JSON.stringify({
            page: finalPage,
            user: currentUser
          })
        });
      } catch {}

      if (editingPage && editingPage.id === finalPage.id) {
        setEditingPage(finalPage);
      }

      if (res.success) {
        showNotice(
          'success',
          publishNow
            ? `Published live at /p/${finalPage.slug} and updated sitemap.xml.`
            : `Saved draft "${finalPage.title}".`
        );
        return true;
      } else {
        showNotice('error', res.message || 'Could not save page to server.');
        return false;
      }
    } catch (err: any) {
      showNotice('error', err?.message || 'Error saving custom page.');
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeletePage = async (page: CustomPageDefinition) => {
    setIsSaving(true);
    try {
      const nextList = savedPages.filter(p => p.id !== page.id);
      await updateSiteContent({ ...siteContent, customPages: nextList }, currentUser);

      try {
        await fetch(`/api/v1/admin/custom-pages/${encodeURIComponent(page.id)}`, {
          method: 'DELETE',
          headers: {
            'x-user-role': String(currentUser?.role || 'ADMIN'),
            'x-user-email': String(currentUser?.email || '')
          }
        });
      } catch {}

      if (editingPage?.id === page.id) {
        setEditingPage(null);
      }
      showNotice('success', `Deleted page "${page.title}".`);
    } catch {
      showNotice('error', 'Failed to delete page.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDuplicatePage = async (page: CustomPageDefinition) => {
    const now = new Date().toISOString();
    const copy: CustomPageDefinition = {
      ...JSON.parse(JSON.stringify(page)),
      id: generateBuilderId('page'),
      title: `${page.title} (Copy)`,
      slug: normalizeCustomPageSlug(`${page.slug}-copy-${Date.now().toString(36).slice(-3)}`),
      status: 'DRAFT',
      showInHeaderNav: false,
      createdAt: now,
      updatedAt: now
    };
    await persistPageRecord(copy, false);
  };

  // ================= BUILDER CANVAS MUTATIONS =================
  const mutateEditingSections = (
    updater: (sections: CustomPageSection[]) => CustomPageSection[]
  ) => {
    setEditingPage(prev => {
      if (!prev) return prev;
      return {
        ...prev,
        sections: updater(prev.sections),
        updatedAt: new Date().toISOString()
      };
    });
  };

  const handleAddSection = (layout: CustomPageSectionLayout = '1_COL') => {
    const newSec = createSectionFromLayout(layout);
    mutateEditingSections(secs => [...secs, newSec]);
    setSelectedSectionId(newSec.id);
    setSelectedColumnId(newSec.columns[0]?.id || null);
    setSelectedWidgetId(null);
    setLeftTab('WIDGETS');
  };

  const handleMoveSection = (sectionId: string, dir: -1 | 1) => {
    mutateEditingSections(secs => {
      const idx = secs.findIndex(s => s.id === sectionId);
      const next = idx + dir;
      if (idx === -1 || next < 0 || next >= secs.length) return secs;
      const arr = [...secs];
      [arr[idx], arr[next]] = [arr[next], arr[idx]];
      return arr;
    });
  };

  const handleDuplicateSection = (sectionId: string) => {
    mutateEditingSections(secs => {
      const idx = secs.findIndex(s => s.id === sectionId);
      if (idx === -1) return secs;
      const clone: CustomPageSection = JSON.parse(JSON.stringify(secs[idx]));
      clone.id = generateBuilderId('sec');
      clone.label = `${clone.label} (Copy)`;
      clone.columns = clone.columns.map(col => ({
        ...col,
        id: generateBuilderId('col'),
        widgets: col.widgets.map(w => ({ ...w, id: generateBuilderId('w') }))
      }));
      const arr = [...secs];
      arr.splice(idx + 1, 0, clone);
      return arr;
    });
  };

  const handleDeleteSection = (sectionId: string) => {
    mutateEditingSections(secs => {
      const remaining = secs.filter(s => s.id !== sectionId);
      return remaining.length > 0 ? remaining : [createSectionFromLayout('1_COL')];
    });
    if (selectedSectionId === sectionId) {
      setSelectedSectionId(null);
      setSelectedWidgetId(null);
    }
  };

  const handleChangeSectionLayout = (sectionId: string, nextLayout: CustomPageSectionLayout) => {
    const preset = SECTION_LAYOUT_PRESETS.find(p => p.id === nextLayout) || SECTION_LAYOUT_PRESETS[0];
    mutateEditingSections(secs =>
      secs.map(s => {
        if (s.id !== sectionId) return s;
        const existingWidgets = s.columns.flatMap(c => c.widgets);
        const newCols = preset.spans.map((span, idx) => ({
          id: s.columns[idx]?.id || generateBuilderId('col'),
          span,
          widgets: idx < s.columns.length ? s.columns[idx].widgets : []
        }));
        if (preset.spans.length < s.columns.length) {
          const overflow = s.columns.slice(preset.spans.length).flatMap(c => c.widgets);
          newCols[newCols.length - 1] = {
            ...newCols[newCols.length - 1],
            widgets: [...newCols[newCols.length - 1].widgets, ...overflow]
          };
        } else if (newCols.every(c => c.widgets.length === 0) && existingWidgets.length > 0) {
          newCols[0].widgets = existingWidgets;
        }
        return {
          ...s,
          layout: preset.id,
          columns: newCols
        };
      })
    );
  };

  const handleInsertWidget = (
    widgetType: CustomPageWidgetType,
    targetSecId?: string | null,
    targetColId?: string | null
  ) => {
    if (!editingPage) return;
    const newWidget = createDefaultWidget(widgetType);
    const secId = targetSecId || selectedSectionId || editingPage.sections[0]?.id;
    let insertedSecId = secId;
    let insertedColId = targetColId || selectedColumnId;

    mutateEditingSections(secs => {
      if (secs.length === 0) {
        const fresh = createSectionFromLayout('1_COL');
        fresh.columns[0].widgets.push(newWidget);
        insertedSecId = fresh.id;
        insertedColId = fresh.columns[0].id;
        return [fresh];
      }
      return secs.map((sec, sIdx) => {
        const matchSec = secId ? sec.id === secId : sIdx === 0;
        if (!matchSec) return sec;
        insertedSecId = sec.id;
        return {
          ...sec,
          columns: sec.columns.map((col, cIdx) => {
            const matchCol = insertedColId ? col.id === insertedColId : cIdx === 0;
            if (!matchCol) return col;
            insertedColId = col.id;
            return {
              ...col,
              widgets: [...col.widgets, newWidget]
            };
          })
        };
      });
    });

    if (insertedSecId) setSelectedSectionId(insertedSecId);
    if (insertedColId) setSelectedColumnId(insertedColId);
    setSelectedWidgetId(newWidget.id);
    setLeftTab('INSPECTOR');
    setInspectorTab('CONTENT');
  };

  const handleMoveWidget = (sectionId: string, columnId: string, widgetId: string, dir: -1 | 1) => {
    mutateEditingSections(secs =>
      secs.map(s => {
        if (s.id !== sectionId) return s;
        return {
          ...s,
          columns: s.columns.map(c => {
            if (c.id !== columnId) return c;
            const idx = c.widgets.findIndex(w => w.id === widgetId);
            const next = idx + dir;
            if (idx === -1 || next < 0 || next >= c.widgets.length) return c;
            const arr = [...c.widgets];
            [arr[idx], arr[next]] = [arr[next], arr[idx]];
            return { ...c, widgets: arr };
          })
        };
      })
    );
  };

  const handleDuplicateWidget = (sectionId: string, columnId: string, widgetId: string) => {
    mutateEditingSections(secs =>
      secs.map(s => {
        if (s.id !== sectionId) return s;
        return {
          ...s,
          columns: s.columns.map(c => {
            if (c.id !== columnId) return c;
            const idx = c.widgets.findIndex(w => w.id === widgetId);
            if (idx === -1) return c;
            const copy: CustomPageWidget = {
              ...JSON.parse(JSON.stringify(c.widgets[idx])),
              id: generateBuilderId('w')
            };
            const arr = [...c.widgets];
            arr.splice(idx + 1, 0, copy);
            return { ...c, widgets: arr };
          })
        };
      })
    );
  };

  const handleDeleteWidget = (sectionId: string, columnId: string, widgetId: string) => {
    mutateEditingSections(secs =>
      secs.map(s => {
        if (s.id !== sectionId) return s;
        return {
          ...s,
          columns: s.columns.map(c =>
            c.id === columnId ? { ...c, widgets: c.widgets.filter(w => w.id !== widgetId) } : c
          )
        };
      })
    );
    if (selectedWidgetId === widgetId) {
      setSelectedWidgetId(null);
    }
  };

  const handleDropPaletteOrWidget = (
    targetSectionId: string,
    targetColumnId: string,
    _targetIndex: number | null,
    payloadRaw: string
  ) => {
    try {
      const data = JSON.parse(payloadRaw);
      if (data?.kind === 'PALETTE_WIDGET' && data.widgetType) {
        handleInsertWidget(data.widgetType as CustomPageWidgetType, targetSectionId, targetColumnId);
        return;
      }
      if (data?.kind === 'EXISTING_WIDGET' && data.widgetId) {
        mutateEditingSections(secs => {
          let movingWidget: CustomPageWidget | null = null;
          const stripped = secs.map(s => ({
            ...s,
            columns: s.columns.map(c => {
              const found = c.widgets.find(w => w.id === data.widgetId);
              if (found) movingWidget = found;
              return { ...c, widgets: c.widgets.filter(w => w.id !== data.widgetId) };
            })
          }));
          if (!movingWidget) return secs;
          return stripped.map(s =>
            s.id === targetSectionId
              ? {
                  ...s,
                  columns: s.columns.map(c =>
                    c.id === targetColumnId
                      ? { ...c, widgets: [...c.widgets, movingWidget!] }
                      : c
                  )
                }
              : s
          );
        });
        setSelectedSectionId(targetSectionId);
        setSelectedColumnId(targetColumnId);
        setSelectedWidgetId(data.widgetId);
      }
    } catch {}
  };

  const selectedSection = useMemo(() => {
    if (!editingPage || !selectedSectionId) return null;
    return editingPage.sections.find(s => s.id === selectedSectionId) || null;
  }, [editingPage, selectedSectionId]);

  const selectedWidgetContext = useMemo(() => {
    if (!editingPage || !selectedWidgetId) return null;
    for (const sec of editingPage.sections) {
      for (const col of sec.columns) {
        const w = col.widgets.find(item => item.id === selectedWidgetId);
        if (w) return { section: sec, column: col, widget: w };
      }
    }
    return null;
  }, [editingPage, selectedWidgetId]);

  const updateSelectedWidget = (
    propsPatch?: Record<string, any>,
    stylePatch?: Partial<CustomPageWidgetStyle>
  ) => {
    if (!selectedWidgetContext) return;
    const { section, column, widget } = selectedWidgetContext;
    mutateEditingSections(secs =>
      secs.map(s =>
        s.id === section.id
          ? {
              ...s,
              columns: s.columns.map(c =>
                c.id === column.id
                  ? {
                      ...c,
                      widgets: c.widgets.map(w =>
                        w.id === widget.id
                          ? {
                              ...w,
                              props: propsPatch ? { ...w.props, ...propsPatch } : w.props,
                              style: stylePatch ? { ...(w.style || {}), ...stylePatch } : w.style
                            }
                          : w
                      )
                    }
                  : c
              )
            }
          : s
      )
    );
  };

  const updateSelectedSection = (patch: Partial<CustomPageSection>) => {
    if (!selectedSection) return;
    mutateEditingSections(secs =>
      secs.map(s => (s.id === selectedSection.id ? { ...s, ...patch } : s))
    );
  };

  const filteredPages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return savedPages.filter(p => {
      if (statusFilter !== 'ALL' && p.status !== statusFilter) return false;
      if (!q) return true;
      return `${p.title} ${p.slug} ${p.description || ''}`.toLowerCase().includes(q);
    });
  }, [savedPages, searchQuery, statusFilter]);

  // ================= RENDER WIDGET CONTENT INSPECTOR =================
  const renderWidgetContentEditor = (w: CustomPageWidget) => {
    const p = w.props || {};
    const fieldCls =
      'w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600';
    const labelCls = 'block text-[11px] font-semibold text-slate-700 mb-1';

    const renderActionSelector = (
      titlePrefix: string,
      actionKey: string,
      targetKey: string
    ) => (
      <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
        <div className="text-[11px] font-semibold text-slate-700">{titlePrefix} Action</div>
        <select
          value={p[actionKey] || 'SITE_VIEW'}
          onChange={e => updateSelectedWidget({ [actionKey]: e.target.value })}
          className={fieldCls}
        >
          {CTA_ACTION_OPTIONS.map(opt => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        {(!p[actionKey] || p[actionKey] === 'SITE_VIEW') && (
          <select
            value={p[targetKey] || 'PRODUCT_DIRECTORY'}
            onChange={e => updateSelectedWidget({ [targetKey]: e.target.value })}
            className={fieldCls}
          >
            {SITE_VIEW_TARGET_OPTIONS.map(v => (
              <option key={v.value} value={v.value}>
                {v.label}
              </option>
            ))}
          </select>
        )}
        {(p[actionKey] === 'CUSTOM_PAGE' || p[actionKey] === 'EXTERNAL_URL') && (
          <input
            type="text"
            value={p[targetKey] || ''}
            onChange={e => updateSelectedWidget({ [targetKey]: e.target.value })}
            placeholder={
              p[actionKey] === 'CUSTOM_PAGE' ? 'Target page slug (e.g. diesel-supply)' : 'https://...'
            }
            className={fieldCls}
          />
        )}
      </div>
    );

    switch (w.type) {
      case 'hero_banner':
        return (
          <div className="space-y-3">
            <div>
              <label className={labelCls}>Eyebrow Kicker</label>
              <input type="text" value={p.eyebrow || ''} onChange={e => updateSelectedWidget({ eyebrow: e.target.value })} className={fieldCls} />
            </div>
            <div>
              <label className={labelCls}>Hero Headline (H1)</label>
              <textarea rows={2} value={p.headline || ''} onChange={e => updateSelectedWidget({ headline: e.target.value })} className={fieldCls} />
            </div>
            <div>
              <label className={labelCls}>Subheadline</label>
              <textarea rows={3} value={p.subheadline || ''} onChange={e => updateSelectedWidget({ subheadline: e.target.value })} className={fieldCls} />
            </div>
            <div>
              <label className={labelCls}>Background Image URL</label>
              <div className="flex gap-1.5">
                <input type="text" value={p.backgroundImageUrl || ''} onChange={e => updateSelectedWidget({ backgroundImageUrl: e.target.value })} placeholder="/assets/uploads/..." className={fieldCls} />
                <button
                  type="button"
                  onClick={() => triggerUploadFor(url => updateSelectedWidget({ backgroundImageUrl: url }))}
                  className="px-2.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload</span>
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className={labelCls}>Min Height ({p.minHeightPx || 360}px)</label>
                <input type="range" min={220} max={640} step={20} value={p.minHeightPx || 360} onChange={e => updateSelectedWidget({ minHeightPx: Number(e.target.value) })} className="w-full" />
              </div>
              <div>
                <label className={labelCls}>Overlay ({p.overlayOpacity ?? 75}%)</label>
                <input type="range" min={10} max={95} step={5} value={p.overlayOpacity ?? 75} onChange={e => updateSelectedWidget({ overlayOpacity: Number(e.target.value) })} className="w-full" />
              </div>
            </div>
            <div>
              <label className={labelCls}>Alignment</label>
              <div className="grid grid-cols-2 gap-1.5">
                {(['left', 'center'] as const).map(a => (
                  <button key={a} type="button" onClick={() => updateSelectedWidget({ align: a })} className={`py-1.5 rounded-lg border text-xs font-semibold capitalize cursor-pointer ${p.align === a || (!p.align && a === 'left') ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-slate-700 border-slate-300'}`}>
                    {a}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className={labelCls}>Primary Button Label</label>
              <input type="text" value={p.primaryCtaLabel || ''} onChange={e => updateSelectedWidget({ primaryCtaLabel: e.target.value })} className={fieldCls} />
            </div>
            {renderActionSelector('Primary Button', 'primaryCtaAction', 'primaryCtaTarget')}
            <div>
              <label className={labelCls}>Secondary Button Label</label>
              <input type="text" value={p.secondaryCtaLabel || ''} onChange={e => updateSelectedWidget({ secondaryCtaLabel: e.target.value })} className={fieldCls} />
            </div>
            {renderActionSelector('Secondary Button', 'secondaryCtaAction', 'secondaryCtaTarget')}
          </div>
        );

      case 'heading':
        return (
          <div className="space-y-3">
            <div>
              <label className={labelCls}>Kicker (Optional)</label>
              <input type="text" value={p.kicker || ''} onChange={e => updateSelectedWidget({ kicker: e.target.value })} className={fieldCls} />
            </div>
            <div>
              <label className={labelCls}>Heading Text</label>
              <textarea rows={2} value={p.text || ''} onChange={e => updateSelectedWidget({ text: e.target.value })} className={fieldCls} />
            </div>
            <div>
              <label className={labelCls}>HTML Tag</label>
              <div className="grid grid-cols-4 gap-1.5">
                {(['h1', 'h2', 'h3', 'h4'] as const).map(tag => (
                  <button key={tag} type="button" onClick={() => updateSelectedWidget({ tag })} className={`py-1.5 rounded-lg border text-xs font-bold uppercase cursor-pointer ${(p.tag || 'h2') === tag ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-slate-700 border-slate-300'}`}>
                    {tag}
                  </button>
                ))}
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input type="checkbox" checked={Boolean(p.showDivider)} onChange={e => updateSelectedWidget({ showDivider: e.target.checked })} />
              <span>Show accent divider underneath</span>
            </label>
          </div>
        );

      case 'rich_text':
        return (
          <div className="space-y-3">
            <div>
              <label className={labelCls}>Paragraph Copy</label>
              <textarea rows={5} value={p.body || ''} onChange={e => updateSelectedWidget({ body: e.target.value })} className={fieldCls} />
            </div>
            <div>
              <label className={labelCls}>Bullet Points (one per line)</label>
              <textarea
                rows={4}
                value={(Array.isArray(p.bullets) ? p.bullets : []).join('\n')}
                onChange={e => updateSelectedWidget({ bullets: e.target.value.split('\n') })}
                className={fieldCls}
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input type="checkbox" checked={Boolean(p.cardSurface)} onChange={e => updateSelectedWidget({ cardSurface: e.target.checked })} />
              <span>Wrap inside subtle callout surface</span>
            </label>
          </div>
        );

      case 'image_media':
        return (
          <div className="space-y-3">
            <div>
              <label className={labelCls}>Image URL or Upload</label>
              <div className="flex gap-1.5">
                <input type="text" value={p.imageUrl || ''} onChange={e => updateSelectedWidget({ imageUrl: e.target.value })} className={fieldCls} />
                <button
                  type="button"
                  onClick={() => triggerUploadFor(url => updateSelectedWidget({ imageUrl: url }))}
                  className="px-2.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload</span>
                </button>
              </div>
            </div>
            <div>
              <label className={labelCls}>Alt Description (SEO)</label>
              <input type="text" value={p.alt || ''} onChange={e => updateSelectedWidget({ alt: e.target.value })} className={fieldCls} />
            </div>
            <div>
              <label className={labelCls}>Caption (Optional)</label>
              <input type="text" value={p.caption || ''} onChange={e => updateSelectedWidget({ caption: e.target.value })} className={fieldCls} />
            </div>
            <div>
              <label className={labelCls}>Aspect Ratio</label>
              <select value={p.aspectRatio || '16:9'} onChange={e => updateSelectedWidget({ aspectRatio: e.target.value })} className={fieldCls}>
                <option value="16:9">16:9 Widescreen</option>
                <option value="4:3">4:3 Standard</option>
                <option value="1:1">1:1 Square</option>
                <option value="auto">Original Height</option>
              </select>
            </div>
            {renderActionSelector('Click Link', 'linkType', 'linkTarget')}
          </div>
        );

      case 'cta_button_row':
        return (
          <div className="space-y-3">
            <div>
              <label className={labelCls}>Primary Button Text</label>
              <input type="text" value={p.primaryLabel || ''} onChange={e => updateSelectedWidget({ primaryLabel: e.target.value })} className={fieldCls} />
            </div>
            <div>
              <label className={labelCls}>Primary Style</label>
              <select value={p.primaryVariant || 'primary'} onChange={e => updateSelectedWidget({ primaryVariant: e.target.value })} className={fieldCls}>
                <option value="primary">Blue Primary</option>
                <option value="dark">Dark Slate</option>
                <option value="emerald">Emerald Green</option>
                <option value="amber">Amber Gold</option>
                <option value="outline">Outline</option>
              </select>
            </div>
            {renderActionSelector('Primary Button', 'primaryAction', 'primaryTarget')}
            <div>
              <label className={labelCls}>Secondary Button Text (leave blank to hide)</label>
              <input type="text" value={p.secondaryLabel || ''} onChange={e => updateSelectedWidget({ secondaryLabel: e.target.value })} className={fieldCls} />
            </div>
            {renderActionSelector('Secondary Button', 'secondaryAction', 'secondaryTarget')}
          </div>
        );

      case 'split_media_content':
        return (
          <div className="space-y-3">
            <div>
              <label className={labelCls}>Image Position</label>
              <div className="grid grid-cols-2 gap-1.5">
                {(['left', 'right'] as const).map(pos => (
                  <button key={pos} type="button" onClick={() => updateSelectedWidget({ imagePosition: pos })} className={`py-1.5 rounded-lg border text-xs font-semibold capitalize cursor-pointer ${(p.imagePosition || 'left') === pos ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-slate-700 border-slate-300'}`}>
                    Image {pos}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className={labelCls}>Image URL or Upload</label>
              <div className="flex gap-1.5">
                <input type="text" value={p.imageUrl || ''} onChange={e => updateSelectedWidget({ imageUrl: e.target.value })} className={fieldCls} />
                <button
                  type="button"
                  onClick={() => triggerUploadFor(url => updateSelectedWidget({ imageUrl: url }))}
                  className="px-2.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload</span>
                </button>
              </div>
            </div>
            <div>
              <label className={labelCls}>Eyebrow</label>
              <input type="text" value={p.eyebrow || ''} onChange={e => updateSelectedWidget({ eyebrow: e.target.value })} className={fieldCls} />
            </div>
            <div>
              <label className={labelCls}>Heading</label>
              <input type="text" value={p.heading || ''} onChange={e => updateSelectedWidget({ heading: e.target.value })} className={fieldCls} />
            </div>
            <div>
              <label className={labelCls}>Body Text</label>
              <textarea rows={3} value={p.body || ''} onChange={e => updateSelectedWidget({ body: e.target.value })} className={fieldCls} />
            </div>
            <div>
              <label className={labelCls}>Bullet Points (one per line)</label>
              <textarea rows={3} value={(Array.isArray(p.bullets) ? p.bullets : []).join('\n')} onChange={e => updateSelectedWidget({ bullets: e.target.value.split('\n') })} className={fieldCls} />
            </div>
            <div>
              <label className={labelCls}>CTA Button Label</label>
              <input type="text" value={p.ctaLabel || ''} onChange={e => updateSelectedWidget({ ctaLabel: e.target.value })} className={fieldCls} />
            </div>
            {renderActionSelector('CTA Button', 'ctaAction', 'ctaTarget')}
          </div>
        );

      case 'feature_cards': {
        const items: Array<{ title: string; description: string; tag?: string }> = Array.isArray(p.items) ? p.items : [];
        return (
          <div className="space-y-3">
            <div>
              <label className={labelCls}>Columns</label>
              <select value={Number(p.columns || 3)} onChange={e => updateSelectedWidget({ columns: Number(e.target.value) })} className={fieldCls}>
                <option value={2}>2 Columns</option>
                <option value={3}>3 Columns</option>
                <option value={4}>4 Columns</option>
              </select>
            </div>
            {items.map((item, idx) => (
              <div key={idx} className="p-2.5 rounded-lg border border-slate-200 bg-slate-50 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
                  <span>Card {idx + 1}</span>
                  <button
                    type="button"
                    onClick={() => updateSelectedWidget({ items: items.filter((_, i) => i !== idx) })}
                    className="text-red-600 hover:underline cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
                <input
                  type="text"
                  value={item.tag || ''}
                  placeholder="Kicker tag"
                  onChange={e => {
                    const next = [...items];
                    next[idx] = { ...next[idx], tag: e.target.value };
                    updateSelectedWidget({ items: next });
                  }}
                  className={fieldCls}
                />
                <input
                  type="text"
                  value={item.title || ''}
                  placeholder="Card Title"
                  onChange={e => {
                    const next = [...items];
                    next[idx] = { ...next[idx], title: e.target.value };
                    updateSelectedWidget({ items: next });
                  }}
                  className={fieldCls}
                />
                <textarea
                  rows={2}
                  value={item.description || ''}
                  placeholder="Card Description"
                  onChange={e => {
                    const next = [...items];
                    next[idx] = { ...next[idx], description: e.target.value };
                    updateSelectedWidget({ items: next });
                  }}
                  className={fieldCls}
                />
              </div>
            ))}
            <button
              type="button"
              onClick={() => updateSelectedWidget({ items: [...items, { tag: 'Feature', title: 'New Feature', description: 'Describe the capability clearly.' }] })}
              className="w-full py-2 rounded-lg border border-dashed border-blue-400 text-blue-700 text-xs font-semibold hover:bg-blue-50 cursor-pointer"
            >
              + Add Feature Card
            </button>
          </div>
        );
      }

      case 'stats_counter': {
        const items: Array<{ value: string; label: string; sublabel?: string }> = Array.isArray(p.items) ? p.items : [];
        return (
          <div className="space-y-3">
            <div>
              <label className={labelCls}>Columns</label>
              <select value={Number(p.columns || 4)} onChange={e => updateSelectedWidget({ columns: Number(e.target.value) })} className={fieldCls}>
                <option value={2}>2 Columns</option>
                <option value={3}>3 Columns</option>
                <option value={4}>4 Columns</option>
              </select>
            </div>
            {items.map((st, idx) => (
              <div key={idx} className="p-2.5 rounded-lg border border-slate-200 bg-slate-50 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
                  <span>Metric {idx + 1}</span>
                  <button type="button" onClick={() => updateSelectedWidget({ items: items.filter((_, i) => i !== idx) })} className="text-red-600 cursor-pointer">Remove</button>
                </div>
                <input type="text" value={st.value || ''} placeholder="Value (e.g. 180+)" onChange={e => { const n = [...items]; n[idx] = { ...n[idx], value: e.target.value }; updateSelectedWidget({ items: n }); }} className={fieldCls} />
                <input type="text" value={st.label || ''} placeholder="Label" onChange={e => { const n = [...items]; n[idx] = { ...n[idx], label: e.target.value }; updateSelectedWidget({ items: n }); }} className={fieldCls} />
                <input type="text" value={st.sublabel || ''} placeholder="Sublabel" onChange={e => { const n = [...items]; n[idx] = { ...n[idx], sublabel: e.target.value }; updateSelectedWidget({ items: n }); }} className={fieldCls} />
              </div>
            ))}
            <button
              type="button"
              onClick={() => updateSelectedWidget({ items: [...items, { value: '99.9%', label: 'New Metric', sublabel: 'Verified data' }] })}
              className="w-full py-2 rounded-lg border border-dashed border-blue-400 text-blue-700 text-xs font-semibold hover:bg-blue-50 cursor-pointer"
            >
              + Add Metric
            </button>
          </div>
        );
      }

      case 'pricing_tiers': {
        const tiers: any[] = Array.isArray(p.tiers) ? p.tiers : [];
        return (
          <div className="space-y-3">
            {tiers.map((tier, idx) => (
              <div key={idx} className="p-2.5 rounded-lg border border-slate-200 bg-slate-50 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
                  <span>Tier {idx + 1}</span>
                  <button type="button" onClick={() => updateSelectedWidget({ tiers: tiers.filter((_, i) => i !== idx) })} className="text-red-600 cursor-pointer">Remove</button>
                </div>
                <input type="text" value={tier.name || ''} placeholder="Plan Name" onChange={e => { const n = [...tiers]; n[idx] = { ...n[idx], name: e.target.value }; updateSelectedWidget({ tiers: n }); }} className={fieldCls} />
                <div className="grid grid-cols-2 gap-1.5">
                  <input type="text" value={tier.price || ''} placeholder="$1,499" onChange={e => { const n = [...tiers]; n[idx] = { ...n[idx], price: e.target.value }; updateSelectedWidget({ tiers: n }); }} className={fieldCls} />
                  <input type="text" value={tier.cadence || ''} placeholder="per year" onChange={e => { const n = [...tiers]; n[idx] = { ...n[idx], cadence: e.target.value }; updateSelectedWidget({ tiers: n }); }} className={fieldCls} />
                </div>
                <textarea rows={3} value={(Array.isArray(tier.features) ? tier.features : []).join('\n')} placeholder="One feature per line" onChange={e => { const n = [...tiers]; n[idx] = { ...n[idx], features: e.target.value.split('\n') }; updateSelectedWidget({ tiers: n }); }} className={fieldCls} />
                <input type="text" value={tier.ctaLabel || ''} placeholder="CTA Label" onChange={e => { const n = [...tiers]; n[idx] = { ...n[idx], ctaLabel: e.target.value }; updateSelectedWidget({ tiers: n }); }} className={fieldCls} />
                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input type="checkbox" checked={Boolean(tier.highlighted)} onChange={e => { const n = [...tiers]; n[idx] = { ...n[idx], highlighted: e.target.checked }; updateSelectedWidget({ tiers: n }); }} />
                  <span>Highlight as Featured Plan</span>
                </label>
              </div>
            ))}
            <button
              type="button"
              onClick={() => updateSelectedWidget({ tiers: [...tiers, { name: 'Custom Plan', audience: 'For teams', price: '$999', cadence: 'per year', highlighted: false, features: ['Feature 1', 'Feature 2'], ctaLabel: 'Get Started', ctaAction: 'OPEN_CONTACT_MODAL', ctaTarget: 'CONTACT_US' }] })}
              className="w-full py-2 rounded-lg border border-dashed border-blue-400 text-blue-700 text-xs font-semibold hover:bg-blue-50 cursor-pointer"
            >
              + Add Pricing Tier
            </button>
          </div>
        );
      }

      case 'faq_accordion': {
        const items: Array<{ q: string; a: string }> = Array.isArray(p.items) ? p.items : [];
        return (
          <div className="space-y-3">
            <div>
              <label className={labelCls}>FAQ Section Heading</label>
              <input type="text" value={p.heading || ''} onChange={e => updateSelectedWidget({ heading: e.target.value })} className={fieldCls} />
            </div>
            {items.map((faq, idx) => (
              <div key={idx} className="p-2.5 rounded-lg border border-slate-200 bg-slate-50 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
                  <span>Question {idx + 1}</span>
                  <button type="button" onClick={() => updateSelectedWidget({ items: items.filter((_, i) => i !== idx) })} className="text-red-600 cursor-pointer">Remove</button>
                </div>
                <input type="text" value={faq.q || ''} placeholder="Question" onChange={e => { const n = [...items]; n[idx] = { ...n[idx], q: e.target.value }; updateSelectedWidget({ items: n }); }} className={fieldCls} />
                <textarea rows={2} value={faq.a || ''} placeholder="Answer" onChange={e => { const n = [...items]; n[idx] = { ...n[idx], a: e.target.value }; updateSelectedWidget({ items: n }); }} className={fieldCls} />
              </div>
            ))}
            <button
              type="button"
              onClick={() => updateSelectedWidget({ items: [...items, { q: 'New Question?', a: 'Provide a clear answer here.' }] })}
              className="w-full py-2 rounded-lg border border-dashed border-blue-400 text-blue-700 text-xs font-semibold hover:bg-blue-50 cursor-pointer"
            >
              + Add FAQ Item
            </button>
          </div>
        );
      }

      case 'testimonials': {
        const items: any[] = Array.isArray(p.items) ? p.items : [];
        return (
          <div className="space-y-3">
            {items.map((t, idx) => (
              <div key={idx} className="p-2.5 rounded-lg border border-slate-200 bg-slate-50 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
                  <span>Review {idx + 1}</span>
                  <button type="button" onClick={() => updateSelectedWidget({ items: items.filter((_, i) => i !== idx) })} className="text-red-600 cursor-pointer">Remove</button>
                </div>
                <input type="text" value={t.name || ''} placeholder="Full Name" onChange={e => { const n = [...items]; n[idx] = { ...n[idx], name: e.target.value }; updateSelectedWidget({ items: n }); }} className={fieldCls} />
                <input type="text" value={t.company || ''} placeholder="Company" onChange={e => { const n = [...items]; n[idx] = { ...n[idx], company: e.target.value }; updateSelectedWidget({ items: n }); }} className={fieldCls} />
                <input type="text" value={t.country || ''} placeholder="Country" onChange={e => { const n = [...items]; n[idx] = { ...n[idx], country: e.target.value }; updateSelectedWidget({ items: n }); }} className={fieldCls} />
                <textarea rows={2} value={t.quote || ''} placeholder="Testimonial quote" onChange={e => { const n = [...items]; n[idx] = { ...n[idx], quote: e.target.value }; updateSelectedWidget({ items: n }); }} className={fieldCls} />
              </div>
            ))}
            <button
              type="button"
              onClick={() => updateSelectedWidget({ items: [...items, { name: 'Client Name', role: 'Procurement Director', company: 'Global Corp', country: 'USA', rating: 5, quote: 'Excellent sourcing speed and inspection transparency.' }] })}
              className="w-full py-2 rounded-lg border border-dashed border-blue-400 text-blue-700 text-xs font-semibold hover:bg-blue-50 cursor-pointer"
            >
              + Add Testimonial
            </button>
          </div>
        );
      }

      case 'rfq_lead_form':
        return (
          <div className="space-y-3">
            <div>
              <label className={labelCls}>Form Heading</label>
              <input type="text" value={p.heading || ''} onChange={e => updateSelectedWidget({ heading: e.target.value })} className={fieldCls} />
            </div>
            <div>
              <label className={labelCls}>Subheading</label>
              <textarea rows={2} value={p.subheading || ''} onChange={e => updateSelectedWidget({ subheading: e.target.value })} className={fieldCls} />
            </div>
            <div>
              <label className={labelCls}>Submit Button Label</label>
              <input type="text" value={p.submitLabel || ''} onChange={e => updateSelectedWidget({ submitLabel: e.target.value })} className={fieldCls} />
            </div>
            <div>
              <label className={labelCls}>Inquiry Subject Tag</label>
              <input type="text" value={p.defaultSubject || ''} onChange={e => updateSelectedWidget({ defaultSubject: e.target.value })} className={fieldCls} />
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input type="checkbox" checked={p.showPhoneField !== false} onChange={e => updateSelectedWidget({ showPhoneField: e.target.checked })} />
              <span>Include Phone / WhatsApp field</span>
            </label>
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input type="checkbox" checked={p.showQuantityField !== false} onChange={e => updateSelectedWidget({ showQuantityField: e.target.checked })} />
              <span>Include Target Quantity / Incoterm field</span>
            </label>
          </div>
        );

      case 'live_marketplace_grid':
        return (
          <div className="space-y-3">
            <div>
              <label className={labelCls}>Live Data Source</label>
              <select value={p.source || 'PRODUCTS'} onChange={e => updateSelectedWidget({ source: e.target.value })} className={fieldCls}>
                <option value="PRODUCTS">Verified Products</option>
                <option value="SUPPLIERS">Verified Suppliers</option>
                <option value="RFQS">Live Buyer RFQs / Buy Leads</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Section Title</label>
              <input type="text" value={p.heading || ''} onChange={e => updateSelectedWidget({ heading: e.target.value })} className={fieldCls} />
            </div>
            <div>
              <label className={labelCls}>Filter Keyword (Optional, e.g. diesel, rice, steel)</label>
              <input type="text" value={p.filterKeyword || ''} onChange={e => updateSelectedWidget({ filterKeyword: e.target.value })} placeholder="Leave blank for latest" className={fieldCls} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className={labelCls}>Columns</label>
                <select value={Number(p.columns || 3)} onChange={e => updateSelectedWidget({ columns: Number(e.target.value) })} className={fieldCls}>
                  <option value={2}>2 Columns</option>
                  <option value={3}>3 Columns</option>
                  <option value={4}>4 Columns</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>Max Items ({p.maxItems || 6})</label>
                <input type="number" min={1} max={12} value={Number(p.maxItems || 6)} onChange={e => updateSelectedWidget({ maxItems: Number(e.target.value) })} className={fieldCls} />
              </div>
            </div>
          </div>
        );

      case 'video_embed':
        return (
          <div className="space-y-3">
            <div>
              <label className={labelCls}>Video Title</label>
              <input type="text" value={p.title || ''} onChange={e => updateSelectedWidget({ title: e.target.value })} className={fieldCls} />
            </div>
            <div>
              <label className={labelCls}>YouTube / Vimeo / MP4 URL</label>
              <input type="text" value={p.videoUrl || ''} onChange={e => updateSelectedWidget({ videoUrl: e.target.value })} placeholder="https://www.youtube.com/watch?v=..." className={fieldCls} />
            </div>
            <div>
              <label className={labelCls}>Caption</label>
              <input type="text" value={p.caption || ''} onChange={e => updateSelectedWidget({ caption: e.target.value })} className={fieldCls} />
            </div>
          </div>
        );

      case 'spacer_divider':
        return (
          <div className="space-y-3">
            <div>
              <label className={labelCls}>Spacer Height ({p.heightPx ?? 32}px)</label>
              <input type="range" min={8} max={160} step={4} value={p.heightPx ?? 32} onChange={e => updateSelectedWidget({ heightPx: Number(e.target.value) })} className="w-full" />
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input type="checkbox" checked={p.showLine !== false} onChange={e => updateSelectedWidget({ showLine: e.target.checked })} />
              <span>Show Horizontal Divider Rule</span>
            </label>
            {p.showLine !== false && (
              <div>
                <label className={labelCls}>Line Color</label>
                <input type="color" value={p.lineColor || '#e2e8f0'} onChange={e => updateSelectedWidget({ lineColor: e.target.value })} className="h-9 w-20 rounded border border-slate-300" />
              </div>
            )}
          </div>
        );

      case 'custom_html':
        return (
          <div className="space-y-2">
            <label className={labelCls}>Custom HTML Markup</label>
            <textarea
              rows={10}
              value={p.html || ''}
              onChange={e => updateSelectedWidget({ html: e.target.value })}
              className={`${fieldCls} font-mono text-[11px]`}
            />
            <p className="text-[11px] text-slate-500">
              Scripts and unsafe attributes are automatically stripped on render.
            </p>
          </div>
        );
    }
  };

  // ================= MAIN VISUAL STUDIO VIEW =================
  if (editingPage) {
    const previewContainerWidth =
      deviceMode === 'mobile'
        ? 'max-w-[390px]'
        : deviceMode === 'tablet'
          ? 'max-w-[768px]'
          : 'max-w-full';

    return (
      <div className="bg-slate-100 border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
        <input
          ref={fileUploadRef}
          type="file"
          accept="image/*"
          onChange={handleFileInputChange}
          className="hidden"
        />

        {/* Top Studio Toolbar */}
        <div className="bg-slate-900 text-white px-4 py-3 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setEditingPage(null)}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>All Pages</span>
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold truncate max-w-[220px] sm:max-w-[320px]">
                  {editingPage.title}
                </span>
                <span
                  className={`text-[11px] font-semibold px-2 py-0.5 rounded ${
                    editingPage.status === 'PUBLISHED'
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-amber-500/20 text-amber-300'
                  }`}
                >
                  {editingPage.status}
                </span>
              </div>
              <div className="text-[11px] text-slate-400 font-mono truncate">
                /p/{editingPage.slug}
              </div>
            </div>
          </div>

          {/* Center Viewport Switcher */}
          <div className="flex items-center gap-1 p-1 bg-slate-800 rounded-lg border border-slate-700">
            {(
              [
                { id: 'desktop', icon: Monitor, label: 'Desktop' },
                { id: 'tablet', icon: Tablet, label: 'Tablet' },
                { id: 'mobile', icon: Smartphone, label: 'Mobile' }
              ] as const
            ).map(vp => {
              const Icon = vp.icon;
              return (
                <button
                  key={vp.id}
                  type="button"
                  onClick={() => setDeviceMode(vp.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
                    deviceMode === vp.id ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
                  }`}
                  title={`${vp.label} Preview`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{vp.label}</span>
                </button>
              );
            })}
          </div>

          {/* Right Save / AI / Preview / Publish Controls */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {isUploadingAsset && (
              <span className="text-xs text-amber-300 font-medium">Uploading image...</span>
            )}
            <button
              type="button"
              onClick={() => setShowAiSectionModal(true)}
              className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-xs"
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>AI Section</span>
            </button>

            <button
              type="button"
              disabled={isSaving}
              onClick={() => void persistPageRecord(editingPage, false)}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save Draft</span>
            </button>

            <button
              type="button"
              onClick={async () => {
                await persistPageRecord(editingPage, editingPage.status === 'PUBLISHED');
                onNavigate?.('CUSTOM_PAGE', { slug: editingPage.slug });
              }}
              className="px-3 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Open Live View</span>
            </button>

            <button
              type="button"
              disabled={isSaving}
              onClick={() => void persistPageRecord(editingPage, true)}
              className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{isSaving ? 'Publishing...' : 'Publish Live'}</span>
            </button>
          </div>
        </div>

        {/* Inline Notification Banner */}
        {toast && (
          <div
            className={`px-4 py-2.5 text-xs font-semibold flex items-center justify-between gap-3 border-b ${
              toast.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-red-50 border-red-200 text-red-800'
            }`}
          >
            <div className="flex items-center gap-2">
              {toast.type === 'success' ? (
                <Check className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{toast.text}</span>
            </div>
            <button type="button" onClick={() => setToast(null)} className="cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Split Elementor Workspace: Left 360px Inspector + Right WYSIWYG Canvas */}
        <div className="flex flex-col lg:flex-row min-h-[760px]">
          {/* Left Builder Sidebar */}
          <aside className="w-full lg:w-[360px] shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col">
            <div className="grid grid-cols-4 border-b border-slate-200 bg-slate-50 text-[11px] font-semibold">
              {(
                [
                  { id: 'WIDGETS', label: 'Widgets', icon: LayoutGrid },
                  { id: 'INSPECTOR', label: 'Edit Item', icon: Sliders },
                  { id: 'STRUCTURE', label: 'Layers', icon: Layers },
                  { id: 'PAGE_SETTINGS', label: 'Page & SEO', icon: Settings }
                ] as const
              ).map(tab => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setLeftTab(tab.id)}
                    className={`py-2.5 px-1 flex flex-col items-center justify-center gap-1 border-b-2 transition-colors cursor-pointer ${
                      leftTab === tab.id
                        ? 'border-blue-600 text-blue-700 bg-white'
                        : 'border-transparent text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="p-4 overflow-y-auto max-h-[700px] space-y-4">
              {/* TAB 1: ELEMENTOR WIDGET PALETTE */}
              {leftTab === 'WIDGETS' && (
                <div className="space-y-4">
                  <div className="p-2.5 rounded-lg bg-blue-50 border border-blue-200 text-xs text-blue-900">
                    Drag any widget onto a section column on the canvas, or click to add immediately.
                  </div>
                  {(
                    [
                      'Layout & Hero',
                      'Content & Media',
                      'Conversion & Trust',
                      'Live B2B Catalog',
                      'Advanced'
                    ] as const
                  ).map(group => {
                    const groupItems = WIDGET_PALETTE_ITEMS.filter(w => w.group === group);
                    return (
                      <div key={group} className="space-y-2">
                        <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">
                          {group}
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          {groupItems.map(item => (
                            <button
                              key={item.type}
                              type="button"
                              draggable
                              onDragStart={e => {
                                e.dataTransfer.setData(
                                  'text/plain',
                                  JSON.stringify({ kind: 'PALETTE_WIDGET', widgetType: item.type })
                                );
                              }}
                              onClick={() => handleInsertWidget(item.type)}
                              className="p-2.5 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-blue-50 hover:border-blue-300 text-left transition-colors cursor-grab active:cursor-grabbing"
                              title={item.shortDesc}
                            >
                              <div className="text-xs font-bold text-slate-900">{item.label}</div>
                              <div className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">
                                {item.shortDesc}
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* TAB 2: SELECTED WIDGET OR SECTION INSPECTOR */}
              {leftTab === 'INSPECTOR' && (
                <div className="space-y-4">
                  {selectedWidgetContext ? (
                    <>
                      <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200">
                        <div>
                          <div className="text-[11px] text-slate-500">Editing Widget</div>
                          <div className="text-sm font-bold text-slate-900 capitalize">
                            {selectedWidgetContext.widget.type.replace(/_/g, ' ')}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedWidgetId(null)}
                          className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
                        >
                          Edit Section Instead
                        </button>
                      </div>

                      {/* Elementor 3-Tab Sub-Switch: Content | Style | Advanced */}
                      <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
                        {(['CONTENT', 'STYLE', 'ADVANCED'] as const).map(st => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => setInspectorTab(st)}
                            className={`py-1.5 rounded-md text-xs font-semibold capitalize cursor-pointer ${
                              inspectorTab === st ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                            }`}
                          >
                            {st.toLowerCase()}
                          </button>
                        ))}
                      </div>

                      {inspectorTab === 'CONTENT' && (
                        <div className="space-y-4">
                          {/* Elementor AI Copywriter Bar for Selected Widget */}
                          {selectedWidgetContext.widget.type !== 'spacer_divider' &&
                            selectedWidgetContext.widget.type !== 'video_embed' &&
                            selectedWidgetContext.widget.type !== 'image_media' && (
                              <div className="p-2.5 rounded-xl bg-indigo-50/80 border border-indigo-200 space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[11px] font-bold text-indigo-900 flex items-center gap-1">
                                    <Sliders className="w-3.5 h-3.5 text-indigo-600" />
                                    <span>Edit With AI</span>
                                  </span>
                                  {isWidgetAiBusy && (
                                    <span className="text-[10px] font-semibold text-indigo-700 flex items-center gap-1">
                                      <Loader2 className="w-3 h-3 animate-spin" />
                                      Rewriting...
                                    </span>
                                  )}
                                </div>
                                <div className="flex gap-1.5">
                                  <input
                                    type="text"
                                    value={widgetAiInstruction}
                                    onChange={e => setWidgetAiInstruction(e.target.value)}
                                    onKeyDown={e => {
                                      if (e.key === 'Enter') {
                                        e.preventDefault();
                                        void handleAiRewriteSelectedWidget();
                                      }
                                    }}
                                    placeholder="e.g. Make sharper for European buyers"
                                    className="flex-1 min-w-0 px-2.5 py-1.5 text-[11px] bg-white border border-indigo-200 rounded-lg focus:outline-none focus:border-indigo-500"
                                  />
                                  <button
                                    type="button"
                                    disabled={isWidgetAiBusy}
                                    onClick={() => void handleAiRewriteSelectedWidget()}
                                    className="px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold cursor-pointer shrink-0 disabled:opacity-60"
                                  >
                                    Apply
                                  </button>
                                </div>
                                <div className="flex flex-wrap gap-1">
                                  {[
                                    { label: 'More Persuasive', prompt: 'Rewrite to be higher converting and more persuasive for international buyers.' },
                                    { label: 'Shorter & Crisp', prompt: 'Make the copy tighter, punchier, and easier to scan.' },
                                    { label: 'Add Specs', prompt: 'Enrich with concrete B2B trade specs, Incoterms, and audit assurance.' }
                                  ].map(chip => (
                                    <button
                                      key={chip.label}
                                      type="button"
                                      disabled={isWidgetAiBusy}
                                      onClick={() => void handleAiRewriteSelectedWidget(chip.prompt)}
                                      className="px-2 py-0.5 rounded bg-white border border-indigo-200 hover:bg-indigo-100 text-[10px] font-semibold text-indigo-800 cursor-pointer disabled:opacity-60"
                                    >
                                      {chip.label}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}

                          {renderWidgetContentEditor(selectedWidgetContext.widget)}
                        </div>
                      )}

                      {inspectorTab === 'STYLE' && (
                        <div className="space-y-3">
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                              Text Alignment
                            </label>
                            <div className="grid grid-cols-3 gap-1.5">
                              {(['left', 'center', 'right'] as const).map(align => (
                                <button
                                  key={align}
                                  type="button"
                                  onClick={() => updateSelectedWidget(undefined, { textAlign: align })}
                                  className={`py-1.5 rounded-lg border text-xs font-semibold capitalize cursor-pointer ${
                                    (selectedWidgetContext.widget.style?.textAlign || 'left') === align
                                      ? 'bg-blue-600 text-white border-blue-600'
                                      : 'bg-white text-slate-700 border-slate-300'
                                  }`}
                                >
                                  {align}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div>
                            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                              Inner Padding
                            </label>
                            <select
                              value={selectedWidgetContext.widget.style?.padding || 'none'}
                              onChange={e => updateSelectedWidget(undefined, { padding: e.target.value as any })}
                              className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                            >
                              <option value="none">None</option>
                              <option value="sm">Compact</option>
                              <option value="md">Medium</option>
                              <option value="lg">Large</option>
                            </select>
                          </div>

                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                Background Color
                              </label>
                              <div className="flex items-center gap-2">
                                <input
                                  type="color"
                                  value={selectedWidgetContext.widget.style?.backgroundColor || '#ffffff'}
                                  onChange={e => updateSelectedWidget(undefined, { backgroundColor: e.target.value })}
                                  className="h-8 w-12 rounded border border-slate-300 cursor-pointer"
                                />
                                <button
                                  type="button"
                                  onClick={() => updateSelectedWidget(undefined, { backgroundColor: undefined })}
                                  className="text-[11px] text-slate-500 hover:text-slate-900 cursor-pointer"
                                >
                                  Clear
                                </button>
                              </div>
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                Text Color
                              </label>
                              <div className="flex items-center gap-2">
                                <input
                                  type="color"
                                  value={selectedWidgetContext.widget.style?.textColor || '#0f172a'}
                                  onChange={e => updateSelectedWidget(undefined, { textColor: e.target.value })}
                                  className="h-8 w-12 rounded border border-slate-300 cursor-pointer"
                                />
                                <button
                                  type="button"
                                  onClick={() => updateSelectedWidget(undefined, { textColor: undefined })}
                                  className="text-[11px] text-slate-500 hover:text-slate-900 cursor-pointer"
                                >
                                  Clear
                                </button>
                              </div>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                Corner Radius
                              </label>
                              <select
                                value={selectedWidgetContext.widget.style?.borderRadius || 'xl'}
                                onChange={e => updateSelectedWidget(undefined, { borderRadius: e.target.value as any })}
                                className="w-full px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                              >
                                <option value="none">Sharp</option>
                                <option value="sm">Small</option>
                                <option value="md">Medium</option>
                                <option value="xl">Rounded</option>
                                <option value="2xl">Extra Rounded</option>
                              </select>
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                Shadow
                              </label>
                              <select
                                value={selectedWidgetContext.widget.style?.shadow || 'none'}
                                onChange={e => updateSelectedWidget(undefined, { shadow: e.target.value as any })}
                                className="w-full px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                              >
                                <option value="none">Flat</option>
                                <option value="sm">Subtle</option>
                                <option value="md">Medium</option>
                                <option value="lg">Elevated</option>
                              </select>
                            </div>
                          </div>

                          <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={selectedWidgetContext.widget.style?.borderWidth === '1'}
                              onChange={e => updateSelectedWidget(undefined, { borderWidth: e.target.checked ? '1' : '0' })}
                            />
                            <span>Add 1px hairline border around widget</span>
                          </label>
                        </div>
                      )}

                      {inspectorTab === 'ADVANCED' && (
                        <div className="space-y-3">
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                Margin Top ({selectedWidgetContext.widget.style?.marginTop || 0}px)
                              </label>
                              <input
                                type="range"
                                min={0}
                                max={96}
                                step={4}
                                value={selectedWidgetContext.widget.style?.marginTop || 0}
                                onChange={e => updateSelectedWidget(undefined, { marginTop: Number(e.target.value) })}
                                className="w-full"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                Margin Bottom ({selectedWidgetContext.widget.style?.marginBottom || 0}px)
                              </label>
                              <input
                                type="range"
                                min={0}
                                max={96}
                                step={4}
                                value={selectedWidgetContext.widget.style?.marginBottom || 0}
                                onChange={e => updateSelectedWidget(undefined, { marginBottom: Number(e.target.value) })}
                                className="w-full"
                              />
                            </div>
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                              Custom CSS Classes
                            </label>
                            <input
                              type="text"
                              value={selectedWidgetContext.widget.style?.customClass || ''}
                              onChange={e => updateSelectedWidget(undefined, { customClass: e.target.value })}
                              placeholder="e.g. max-w-3xl mx-auto"
                              className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg font-mono"
                            />
                          </div>
                        </div>
                      )}
                    </>
                  ) : selectedSection ? (
                    <div className="space-y-3">
                      <div className="pb-2 border-b border-slate-200">
                        <div className="text-[11px] text-slate-500">Editing Section</div>
                        <div className="text-sm font-bold text-slate-900">{selectedSection.label}</div>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">Section Name</label>
                        <input
                          type="text"
                          value={selectedSection.label}
                          onChange={e => updateSelectedSection({ label: e.target.value })}
                          className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">Column Structure</label>
                        <select
                          value={selectedSection.layout}
                          onChange={e => handleChangeSectionLayout(selectedSection.id, e.target.value as CustomPageSectionLayout)}
                          className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                        >
                          {SECTION_LAYOUT_PRESETS.map(p => (
                            <option key={p.id} value={p.id}>{p.label}</option>
                          ))}
                        </select>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">Container Width</label>
                          <select
                            value={selectedSection.containerWidth}
                            onChange={e => updateSelectedSection({ containerWidth: e.target.value as 'boxed' | 'full' })}
                            className="w-full px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                          >
                            <option value="boxed">Boxed (1280px)</option>
                            <option value="full">Full Width</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">Vertical Padding</label>
                          <select
                            value={selectedSection.paddingY}
                            onChange={e => updateSelectedSection({ paddingY: e.target.value as any })}
                            className="w-full px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                          >
                            <option value="none">None (0px)</option>
                            <option value="sm">Compact</option>
                            <option value="md">Normal</option>
                            <option value="lg">Spacious</option>
                            <option value="xl">Hero Tall</option>
                          </select>
                        </div>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">Section Surface / Background</label>
                        <select
                          value={selectedSection.backgroundType}
                          onChange={e => updateSelectedSection({ backgroundType: e.target.value as any })}
                          className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                        >
                          <option value="white">Crisp White</option>
                          <option value="slate">Neutral Slate</option>
                          <option value="navy">Executive Dark Navy</option>
                          <option value="gradient_blue">Blue Gradient</option>
                          <option value="amber_soft">Warm Amber Highlight</option>
                          <option value="custom_color">Custom Hex Color</option>
                          <option value="image">Custom Background Image</option>
                        </select>
                      </div>

                      {selectedSection.backgroundType === 'custom_color' && (
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">Background Color</label>
                          <input
                            type="color"
                            value={selectedSection.backgroundColor || '#ffffff'}
                            onChange={e => updateSelectedSection({ backgroundColor: e.target.value })}
                            className="h-9 w-24 rounded border border-slate-300 cursor-pointer"
                          />
                        </div>
                      )}

                      {selectedSection.backgroundType === 'image' && (
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">Background Photo</label>
                          <div className="flex gap-1.5">
                            <input
                              type="text"
                              value={selectedSection.backgroundImageUrl || ''}
                              onChange={e => updateSelectedSection({ backgroundImageUrl: e.target.value })}
                              placeholder="/assets/uploads/..."
                              className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                            />
                            <button
                              type="button"
                              onClick={() => triggerUploadFor(url => updateSelectedSection({ backgroundImageUrl: url }))}
                              className="px-2.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold cursor-pointer shrink-0"
                            >
                              Upload
                            </button>
                          </div>
                        </div>
                      )}

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">Text Contrast</label>
                          <select
                            value={selectedSection.textColorMode || 'auto'}
                            onChange={e => updateSelectedSection({ textColorMode: e.target.value as any })}
                            className="w-full px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                          >
                            <option value="auto">Auto</option>
                            <option value="dark">Dark Ink</option>
                            <option value="light">White Ink</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">Border Frame</label>
                          <select
                            value={selectedSection.borderStyle || 'none'}
                            onChange={e => updateSelectedSection({ borderStyle: e.target.value as any })}
                            className="w-full px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                          >
                            <option value="none">None</option>
                            <option value="hairline">Top &amp; Bottom Line</option>
                            <option value="rounded_card">Rounded Card Box</option>
                          </select>
                        </div>
                      </div>

                      <div className="pt-2 space-y-2 border-t border-slate-200">
                        <div className="text-[11px] font-semibold text-slate-700">Responsive Visibility</div>
                        <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(selectedSection.hideOnMobile)}
                            onChange={e => updateSelectedSection({ hideOnMobile: e.target.checked })}
                          />
                          <span>Hide section on Mobile phones</span>
                        </label>
                        <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(selectedSection.hideOnDesktop)}
                            onChange={e => updateSelectedSection({ hideOnDesktop: e.target.checked })}
                          />
                          <span>Hide section on Desktop screens</span>
                        </label>
                      </div>
                    </div>
                  ) : (
                    <div className="p-6 text-center text-xs text-slate-500">
                      Click any section or widget on the canvas to customize its content, typography, colors, or spacing.
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: LAYERS & STRUCTURE NAVIGATOR */}
              {leftTab === 'STRUCTURE' && (
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">
                      Add Section With Columns
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {SECTION_LAYOUT_PRESETS.map(p => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => handleAddSection(p.id)}
                          className="px-2.5 py-2 rounded-lg border border-slate-200 hover:border-blue-400 hover:bg-blue-50 text-xs font-semibold text-slate-800 text-left cursor-pointer"
                        >
                          + {p.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-200 space-y-2">
                    <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">
                      Page Layer Tree ({editingPage.sections.length} Sections)
                    </div>
                    {editingPage.sections.map((sec, idx) => (
                      <div key={sec.id} className="rounded-lg border border-slate-200 bg-slate-50 p-2 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedSectionId(sec.id);
                              setSelectedWidgetId(null);
                              setLeftTab('INSPECTOR');
                            }}
                            className="text-xs font-bold text-slate-900 text-left truncate hover:text-blue-600 cursor-pointer"
                          >
                            {idx + 1}. {sec.label}
                          </button>
                          <div className="flex items-center gap-1 shrink-0">
                            <button type="button" onClick={() => handleMoveSection(sec.id, -1)} className="p-1 hover:bg-slate-200 rounded cursor-pointer"><ArrowUp className="w-3 h-3" /></button>
                            <button type="button" onClick={() => handleMoveSection(sec.id, 1)} className="p-1 hover:bg-slate-200 rounded cursor-pointer"><ArrowDown className="w-3 h-3" /></button>
                            <button type="button" onClick={() => handleDeleteSection(sec.id)} className="p-1 hover:bg-red-100 text-red-600 rounded cursor-pointer"><Trash2 className="w-3 h-3" /></button>
                          </div>
                        </div>
                        {sec.columns.map((col, cIdx) => (
                          <div key={col.id} className="pl-3 space-y-1">
                            <div className="text-[10px] font-semibold text-slate-500">
                              Column {cIdx + 1} ({col.span}/12)
                            </div>
                            {col.widgets.map(w => (
                              <button
                                key={w.id}
                                type="button"
                                onClick={() => {
                                  setSelectedSectionId(sec.id);
                                  setSelectedColumnId(col.id);
                                  setSelectedWidgetId(w.id);
                                  setLeftTab('INSPECTOR');
                                }}
                                className={`w-full px-2 py-1 rounded text-left text-[11px] font-medium flex items-center justify-between cursor-pointer ${
                                  selectedWidgetId === w.id
                                    ? 'bg-amber-100 text-amber-950 font-semibold'
                                    : 'bg-white text-slate-700 hover:bg-blue-50'
                                }`}
                              >
                                <span className="truncate capitalize">{w.type.replace(/_/g, ' ')}</span>
                              </button>
                            ))}
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB 4: PAGE SETTINGS, URL SLUG, NAVIGATION & SEO */}
              {leftTab === 'PAGE_SETTINGS' && (
                <div className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">Page Title</label>
                    <input
                      type="text"
                      value={editingPage.title}
                      onChange={e => setEditingPage(prev => (prev ? { ...prev, title: e.target.value } : prev))}
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">URL Slug (/p/...)</label>
                    <input
                      type="text"
                      value={editingPage.slug}
                      onChange={e =>
                        setEditingPage(prev =>
                          prev ? { ...prev, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-') } : prev
                        )
                      }
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg font-mono"
                    />
                    <div className="text-[11px] text-slate-500 mt-1 font-mono">
                      Live link: https://tradeheaven.net/p/{normalizeCustomPageSlug(editingPage.slug || editingPage.title)}
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">Status</label>
                    <select
                      value={editingPage.status}
                      onChange={e =>
                        setEditingPage(prev => (prev ? { ...prev, status: e.target.value as any } : prev))
                      }
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                    >
                      <option value="DRAFT">Draft (Admin Preview Only)</option>
                      <option value="PUBLISHED">Published (Live on Website)</option>
                      <option value="ARCHIVED">Archived</option>
                    </select>
                  </div>

                  <div className="pt-2 border-t border-slate-200 space-y-2">
                    <div className="text-[11px] font-bold text-slate-600 uppercase">Site Menu Placement</div>
                    <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(editingPage.showInHeaderNav)}
                        onChange={e =>
                          setEditingPage(prev => (prev ? { ...prev, showInHeaderNav: e.target.checked } : prev))
                        }
                      />
                      <span>Add link to Top Header Navigation bar</span>
                    </label>
                    {editingPage.showInHeaderNav && (
                      <input
                        type="text"
                        value={editingPage.navLabel || ''}
                        onChange={e =>
                          setEditingPage(prev => (prev ? { ...prev, navLabel: e.target.value } : prev))
                        }
                        placeholder="Short Header Label (1–2 words)"
                        className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                      />
                    )}
                    <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(editingPage.showInFooter)}
                        onChange={e =>
                          setEditingPage(prev => (prev ? { ...prev, showInFooter: e.target.checked } : prev))
                        }
                      />
                      <span>Add link to Website Footer</span>
                    </label>
                    <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editingPage.includeInSitemap !== false}
                        onChange={e =>
                          setEditingPage(prev => (prev ? { ...prev, includeInSitemap: e.target.checked } : prev))
                        }
                      />
                      <span>Include /p/{editingPage.slug} in /sitemap.xml</span>
                    </label>
                  </div>

                  <div className="pt-2 border-t border-slate-200 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-[11px] font-bold text-slate-600 uppercase">SEO &amp; Social Share</div>
                      <button
                        type="button"
                        disabled={isSeoAiBusy}
                        onClick={() => void handleAiOptimizeSeo()}
                        className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-60"
                      >
                        {isSeoAiBusy ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sliders className="w-3 h-3" />}
                        <span>{isSeoAiBusy ? 'Optimizing...' : 'Auto-Fill SEO'}</span>
                      </button>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">Meta Description</label>
                      <textarea
                        rows={2}
                        value={editingPage.description || ''}
                        onChange={e =>
                          setEditingPage(prev => (prev ? { ...prev, description: e.target.value } : prev))
                        }
                        className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">Keywords</label>
                      <input
                        type="text"
                        value={editingPage.keywords || ''}
                        onChange={e =>
                          setEditingPage(prev => (prev ? { ...prev, keywords: e.target.value } : prev))
                        }
                        className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">OG Share Image</label>
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={editingPage.ogImageUrl || ''}
                          onChange={e =>
                            setEditingPage(prev => (prev ? { ...prev, ogImageUrl: e.target.value } : prev))
                          }
                          placeholder="/og-image.png"
                          className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            triggerUploadFor(url =>
                              setEditingPage(prev => (prev ? { ...prev, ogImageUrl: url } : prev))
                            )
                          }
                          className="px-2.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold cursor-pointer shrink-0"
                        >
                          Upload
                        </button>
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">Page Custom CSS</label>
                      <textarea
                        rows={4}
                        value={editingPage.customCss || ''}
                        onChange={e =>
                          setEditingPage(prev => (prev ? { ...prev, customCss: e.target.value } : prev))
                        }
                        placeholder=".th-custom-page-root h1 { letter-spacing: -0.02em; }"
                        className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg font-mono"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </aside>

          {/* Right WYSIWYG Elementor Canvas */}
          <div className="flex-1 min-w-0 bg-slate-200/70 p-4 sm:p-6 overflow-y-auto max-h-[760px]">
            <div className={`mx-auto transition-all duration-200 ${previewContainerWidth} bg-white shadow-lg rounded-xl overflow-hidden border border-slate-300`}>
              <CustomPageRenderer
                page={editingPage}
                products={resolvedProducts}
                rfqs={resolvedRfqs}
                builderMode={true}
                deviceMode={deviceMode}
                selectedSectionId={selectedSectionId}
                selectedWidgetId={selectedWidgetId}
                onSelectSection={secId => {
                  setSelectedSectionId(secId);
                  setSelectedWidgetId(null);
                  setLeftTab('INSPECTOR');
                }}
                onSelectWidget={(secId, colId, wId) => {
                  setSelectedSectionId(secId);
                  setSelectedColumnId(colId);
                  setSelectedWidgetId(wId);
                  setLeftTab('INSPECTOR');
                  setInspectorTab('CONTENT');
                }}
                onMoveSection={handleMoveSection}
                onDuplicateSection={handleDuplicateSection}
                onDeleteSection={handleDeleteSection}
                onMoveWidget={handleMoveWidget}
                onDuplicateWidget={handleDuplicateWidget}
                onDeleteWidget={handleDeleteWidget}
                onQuickAddWidgetToColumn={(secId, colId) => {
                  setSelectedSectionId(secId);
                  setSelectedColumnId(colId);
                  setLeftTab('WIDGETS');
                }}
                onDropPaletteOrWidget={handleDropPaletteOrWidget}
              />

              {/* Elementor-style Bottom Section Adder */}
              <div className="p-6 bg-slate-50 border-t border-dashed border-slate-300 text-center space-y-3">
                <div className="text-xs font-semibold text-slate-600">
                  Add New Section Structure or Generate With AI
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAiSectionModal(true)}
                    className="px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <Sliders className="w-3.5 h-3.5" />
                    <span>+ Generate Section with AI</span>
                  </button>
                  {SECTION_LAYOUT_PRESETS.map(p => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleAddSection(p.id)}
                      className="px-3 py-1.5 rounded-lg bg-white hover:bg-blue-50 border border-slate-300 hover:border-blue-400 text-xs font-semibold text-slate-700 cursor-pointer"
                    >
                      + {p.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* AI Generate Section Modal */}
        {showAiSectionModal && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
            onClick={e => {
              if (e.target === e.currentTarget && !isAiSectionBusy) setShowAiSectionModal(false);
            }}
          >
            <form
              onSubmit={handleAiGenerateSection}
              className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
                <div className="flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-indigo-600" />
                  <h3 className="text-sm font-bold text-slate-900">Generate New Section With AI</h3>
                </div>
                <button
                  type="button"
                  disabled={isAiSectionBusy}
                  onClick={() => setShowAiSectionModal(false)}
                  className="p-1 rounded-lg hover:bg-slate-200 text-slate-500 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-5 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Describe the section you want to insert
                  </label>
                  <textarea
                    rows={3}
                    value={aiSectionPrompt}
                    onChange={e => setAiSectionPrompt(e.target.value)}
                    placeholder="e.g. A 2-column section comparing FOB vs CIF delivery terms on the left and a verified trade inquiry form on the right"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                    required
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    '3-tier supplier verification pricing cards',
                    '4 KPI trade stats strip on navy background',
                    'Buyer FAQ accordion + direct RFQ inquiry form',
                    'Live verified copper & steel products catalog grid'
                  ].map(preset => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setAiSectionPrompt(preset)}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-indigo-50 border border-slate-200 hover:border-indigo-300 text-[11px] font-medium text-slate-700 cursor-pointer"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>
              <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={isAiSectionBusy}
                  onClick={() => setShowAiSectionModal(false)}
                  className="px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isAiSectionBusy || !aiSectionPrompt.trim()}
                  className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {isAiSectionBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sliders className="w-3.5 h-3.5" />}
                  <span>{isAiSectionBusy ? 'Generating Section...' : 'Insert AI Section'}</span>
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    );
  }

  // ================= PAGES LIBRARY / DASHBOARD VIEW =================
  const publishedCount = savedPages.filter(p => p.status === 'PUBLISHED').length;
  const draftCount = savedPages.filter(p => p.status === 'DRAFT').length;
  const headerNavCount = savedPages.filter(p => p.status === 'PUBLISHED' && p.showInHeaderNav).length;

  return (
    <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
      <input
        ref={fileUploadRef}
        type="file"
        accept="image/*"
        onChange={handleFileInputChange}
        className="hidden"
      />

      {/* Studio Header */}
      <div className="px-6 py-5 border-b border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-slate-900">
            Custom Page Studio (Elementor Pro Visual Builder)
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            Create unlimited standalone pages with drag-and-drop columns, 16 interactive B2B widgets, SEO controls, Header/Footer placement, and instant live publishing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setCreateModalMode('AI');
              setAiError(null);
              setShowCreateModal(true);
            }}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 text-white text-xs sm:text-sm font-bold flex items-center gap-2 shrink-0 cursor-pointer whitespace-nowrap shadow-xs"
          >
            <Sliders className="w-4 h-4 shrink-0" />
            <span>Build Page with AI</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setCreateModalMode('TEMPLATE');
              setAiError(null);
              setShowCreateModal(true);
            }}
            className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-bold flex items-center gap-2 shrink-0 cursor-pointer whitespace-nowrap shadow-xs"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>Blank / Template</span>
          </button>
        </div>
      </div>

      {toast && (
        <div
          className={`px-6 py-2.5 text-xs font-semibold flex items-center justify-between gap-3 border-b ${
            toast.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          <span>{toast.text}</span>
          <button type="button" onClick={() => setToast(null)} className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* KPI Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border-b border-slate-200 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        {[
          { label: 'Total Custom Pages', value: savedPages.length, sub: 'All templates & drafts' },
          { label: 'Published Live', value: publishedCount, sub: 'Accessible at /p/slug' },
          { label: 'Saved Drafts', value: draftCount, sub: 'Admin preview only' },
          { label: 'Header Nav Links', value: headerNavCount, sub: 'Pinned to top menu' }
        ].map(m => (
          <div key={m.label} className="p-4 sm:p-5">
            <div className="text-xs font-medium text-slate-500">{m.label}</div>
            <div className="text-2xl font-bold text-slate-900 tabular-nums mt-0.5">{m.value}</div>
            <div className="text-[11px] text-slate-500 mt-0.5">{m.sub}</div>
          </div>
        ))}
      </div>

      {/* Filter Toolbar */}
      <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search pages by title or /p/slug..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
        </div>
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200 self-start">
          {(['ALL', 'PUBLISHED', 'DRAFT', 'ARCHIVED'] as const).map(st => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                statusFilter === st ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              {st === 'ALL' ? 'All' : st.charAt(0) + st.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
      </div>

      {/* Pages Table / Empty State */}
      {filteredPages.length === 0 ? (
        <div className="p-10 sm:p-14 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
            <Sliders className="w-6 h-6" />
          </div>
          <div className="max-w-md mx-auto space-y-1.5">
            <h3 className="text-base font-bold text-slate-900">
              {savedPages.length === 0 ? 'No Custom Pages Created Yet' : 'No Matching Custom Pages'}
            </h3>
            <p className="text-xs sm:text-sm text-slate-600">
              Launch a new landing page, campaign portal, commodity hub, or custom company showcase in seconds using the visual Elementor-style builder.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setCreateModalMode('AI');
                setAiError(null);
                setShowCreateModal(true);
              }}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              <Sliders className="w-4 h-4" />
              <span>Generate First Page with AI</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setCreateModalMode('TEMPLATE');
                setAiError(null);
                setShowCreateModal(true);
              }}
              className="px-5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Start From Template</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="divide-y divide-slate-200">
          {filteredPages.map(pg => (
            <div
              key={pg.id}
              className="px-6 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-bold text-slate-900">{pg.title}</span>
                  <span className="text-slate-300">·</span>
                  <span
                    className={`text-xs font-semibold ${
                      pg.status === 'PUBLISHED'
                        ? 'text-emerald-700'
                        : pg.status === 'DRAFT'
                          ? 'text-amber-700'
                          : 'text-slate-500'
                    }`}
                  >
                    {pg.status === 'PUBLISHED' ? 'Published Live' : pg.status}
                  </span>
                  {pg.showInHeaderNav && (
                    <>
                      <span className="text-slate-300">·</span>
                      <span className="text-xs text-blue-700 font-medium">Top Nav</span>
                    </>
                  )}
                  {pg.showInFooter && (
                    <>
                      <span className="text-slate-300">·</span>
                      <span className="text-xs text-slate-600">Footer</span>
                    </>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 font-mono">
                  <span>/p/{pg.slug}</span>
                  <span>·</span>
                  <span>{pg.sections.length} sections</span>
                  <span>·</span>
                  <span>Updated {new Date(pg.updatedAt).toLocaleDateString()}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => openEditorForPage(pg)}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit in Builder</span>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate?.('CUSTOM_PAGE', { slug: pg.slug })}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-100 text-slate-800 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>View Page</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const url = `${window.location.origin}/p/${pg.slug}`;
                    void navigator.clipboard?.writeText(url);
                    showNotice('success', `Copied live URL: ${url}`);
                  }}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-semibold cursor-pointer"
                  title="Copy Live URL"
                >
                  Copy URL
                </button>

                {pg.status !== 'PUBLISHED' ? (
                  <button
                    type="button"
                    onClick={() => void persistPageRecord(pg, true)}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    Publish
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void persistPageRecord({ ...pg, status: 'DRAFT' }, false)}
                    className="px-3 py-1.5 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    Set Draft
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => void handleDuplicatePage(pg)}
                  className="p-1.5 rounded-lg border border-slate-300 hover:bg-slate-100 text-slate-600 cursor-pointer"
                  title="Duplicate Page"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => void handleDeletePage(pg)}
                  className="p-1.5 rounded-lg border border-red-200 hover:bg-red-50 text-red-600 cursor-pointer"
                  title="Delete Page"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create New Page Modal (AI Generator + Template Picker) */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
          onClick={e => {
            if (e.target === e.currentTarget && !isAiGenerating) setShowCreateModal(false);
          }}
        >
          <div className="w-full max-w-2xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <Wand2 className="w-4 h-4 text-indigo-600" />
                <h3 className="text-base font-bold text-slate-900">
                  {createModalMode === 'AI' ? 'Build Full Page With Elementor AI' : 'Create Page From Starter Layout'}
                </h3>
              </div>
              <button
                type="button"
                disabled={isAiGenerating}
                onClick={() => setShowCreateModal(false)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Mode Switcher */}
            <div className="px-6 pt-4 bg-slate-50 border-b border-slate-200 flex gap-2">
              <button
                type="button"
                disabled={isAiGenerating}
                onClick={() => {
                  setCreateModalMode('AI');
                  setAiError(null);
                }}
                className={`px-4 py-2 text-xs font-bold rounded-t-lg border-b-2 flex items-center gap-1.5 cursor-pointer ${
                  createModalMode === 'AI'
                    ? 'border-indigo-600 text-indigo-700 bg-white'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                <Sliders className="w-3.5 h-3.5" />
                <span>Build with AI Prompt</span>
              </button>
              <button
                type="button"
                disabled={isAiGenerating}
                onClick={() => {
                  setCreateModalMode('TEMPLATE');
                  setAiError(null);
                }}
                className={`px-4 py-2 text-xs font-bold rounded-t-lg border-b-2 flex items-center gap-1.5 cursor-pointer ${
                  createModalMode === 'TEMPLATE'
                    ? 'border-blue-600 text-blue-700 bg-white'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Starter Templates</span>
              </button>
            </div>

            {createModalMode === 'AI' ? (
              <form onSubmit={handleAiGenerateFullPage}>
                <div className="p-6 space-y-4 max-h-[72vh] overflow-y-auto">
                  {aiError && (
                    <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-800 flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{aiError}</span>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-bold text-slate-800 mb-1.5">
                      Describe the page you want AI to architect &amp; write
                    </label>
                    <textarea
                      rows={4}
                      value={aiPrompt}
                      onChange={e => setAiPrompt(e.target.value)}
                      placeholder="Example: Create a dedicated landing page for global buyers importing EN590 10ppm Diesel and Jet A1 via Rotterdam and Fujairah ports, including Verification & Bank-to-Bank Settlement milestone steps, independent inspection highlights, live fuel offers, FAQs, and a container RFQ inquiry form."
                      className="w-full px-3.5 py-2.5 text-xs sm:text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                      required
                    />
                  </div>

                  {/* Quick Prompt Starters */}
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold text-slate-500">
                      Quick B2B Page Ideas (click to fill)
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        {
                          label: 'EN590 Diesel & Aviation Fuel Hub',
                          prompt:
                            'Build a high-converting global buyers page for EN590 10ppm Ultra Low Sulfur Diesel & Jet A1 CIF/FOB bulk trade with KPI metrics, independent pre-shipment inspection, FAQs, and an RFQ form.'
                        },
                        {
                          label: 'Verified India Agro & Rice Exports',
                          prompt:
                            'Create a country sourcing portal for Indian Basmati Rice, Spices & Agro Commodities featuring factory audit standards, live supplier grid, testimonials, and wholesale bulk inquiry form.'
                        },
                        {
                          label: 'Gold & Enterprise Supplier Pricing',
                          prompt:
                            'Build an exporter membership sales page highlighting Verified Supplier, Gold Global Exporter, and Enterprise VIP tiers with comparison cards, ROI stats, testimonials, and direct advisor form.'
                        },
                        {
                          label: 'Industrial Copper & Steel Desk',
                          prompt:
                            'Design an international procurement hub for Copper Cathodes Grade A, Aluminum Ingots, and Structural Steel with container logistics highlights, live RFQ feed, and Verification & Bank-to-Bank Settlement compliance FAQ.'
                        }
                      ].map(idea => (
                        <button
                          key={idea.label}
                          type="button"
                          onClick={() => setAiPrompt(idea.prompt)}
                          className="px-2.5 py-1 rounded-lg bg-indigo-50/70 hover:bg-indigo-100 border border-indigo-200 text-[11px] font-semibold text-indigo-900 cursor-pointer"
                        >
                          {idea.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Voice &amp; Writing Tone
                      </label>
                      <select
                        value={aiTone}
                        onChange={e => setAiTone(e.target.value)}
                        className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                      >
                        <option value="Corporate Executive B2B">Corporate Executive B2B</option>
                        <option value="High-Conversion Exporter Sales">High-Conversion Exporter Sales</option>
                        <option value="Trust, Audit & Verification & Bank-to-Bank Settlement Authority">Trust, Audit &amp; Verification & Bank-to-Bank Settlement Authority</option>
                        <option value="Technical Industrial Specification">Technical Industrial Specification</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Primary Conversion Goal
                      </label>
                      <select
                        value={aiGoal}
                        onChange={e => setAiGoal(e.target.value)}
                        className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                      >
                        <option value="Lead Generation & Direct RFQs">Lead Generation &amp; Direct RFQs</option>
                        <option value="Commodity / Product Campaign">Commodity / Product Campaign</option>
                        <option value="Supplier Membership & Upgrades">Supplier Membership &amp; Upgrades</option>
                        <option value="Country / Regional Sourcing Portal">Country / Regional Sourcing Portal</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Optional Custom Title Override
                      </label>
                      <input
                        type="text"
                        value={newPageTitle}
                        onChange={e => setNewPageTitle(e.target.value)}
                        placeholder="Leave blank to let AI craft title"
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Optional URL Slug (/p/...)
                      </label>
                      <input
                        type="text"
                        value={newPageSlug}
                        onChange={e =>
                          setNewPageSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'))
                        }
                        placeholder="Leave blank for AI auto-slug"
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono"
                      />
                    </div>
                  </div>

                  <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={aiAutoPublish}
                      onChange={e => setAiAutoPublish(e.target.checked)}
                    />
                    <span>Publish immediately after AI generates (otherwise opens as editable Draft)</span>
                  </label>
                </div>

                <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
                  <span className="text-[11px] text-slate-500">
                    Generates responsive sections, widgets, SEO tags &amp; opens directly in the visual builder.
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isAiGenerating}
                      onClick={() => setShowCreateModal(false)}
                      className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isAiGenerating || !aiPrompt.trim()}
                      className="px-5 py-2 rounded-lg bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      {isAiGenerating ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Generating Page...</span>
                        </>
                      ) : (
                        <>
                          <Sliders className="w-3.5 h-3.5" />
                          <span>Generate Page With AI</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </form>
            ) : (
              <form onSubmit={handleCreatePageConfirm}>
                <div className="p-6 space-y-5 max-h-[72vh] overflow-y-auto">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Page Title
                      </label>
                      <input
                        type="text"
                        value={newPageTitle}
                        onChange={e => setNewPageTitle(e.target.value)}
                        placeholder="e.g. Verified EN590 Diesel Supply"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        URL Slug (/p/...)
                      </label>
                      <input
                        type="text"
                        value={newPageSlug}
                        onChange={e =>
                          setNewPageSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'))
                        }
                        placeholder={normalizeCustomPageSlug(newPageTitle || 'new-custom-page')}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-slate-700">Choose Starter Layout</div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {CUSTOM_PAGE_TEMPLATES.map(tpl => (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => setNewPageTemplateId(tpl.id)}
                          className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                            newPageTemplateId === tpl.id
                              ? 'border-blue-600 bg-blue-50/70 ring-2 ring-blue-600/20'
                              : 'border-slate-200 hover:border-slate-300 bg-white'
                          }`}
                        >
                          <div className="text-sm font-bold text-slate-900">{tpl.name}</div>
                          <div className="text-xs text-slate-600 mt-1">{tpl.summary}</div>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setShowCreateModal(false)}
                    className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
                  >
                    Open Visual Builder
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
