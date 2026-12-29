import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  CmsBlockRecord,
  CmsBlockType,
  CmsCustomPageRecord,
  CmsElementType,
  CmsOverrideRecord,
  CmsRevisionRecord,
  DEFAULT_VIDEO_TESTIMONIALS,
  VideoTestimonialRecord,
  deleteCmsBlock,
  deleteCmsCustomPage,
  deleteCmsOverride,
  deleteVideoTestimonial,
  fetchSiteCmsBundle,
  fetchVideoTestimonials,
  listCmsRevisions,
  reorderCmsBlocks,
  restoreCmsRevision,
  saveCmsBlock,
  saveCmsCustomPage,
  saveCmsOverride,
  saveVideoTestimonial,
  toggleCmsElementVisibility,
} from '../services/cmsService';
import { useAuth } from './AuthContext';
import {
  isIncognitoCheckMode,
  isStrictAdminSessionActive,
} from '../utils/adminImageInspectorEvent';

interface SiteCmsContextValue {
  overrides: Record<string, CmsOverrideRecord>;
  blocks: CmsBlockRecord[];
  pages: CmsCustomPageRecord[];
  testimonials: VideoTestimonialRecord[];
  revisions: CmsRevisionRecord[];
  source: 'server' | 'fallback';
  isLoading: boolean;
  canUseLiveEdit: boolean;
  isLiveEditMode: boolean;
  setLiveEditMode: (active: boolean) => void;
  toggleLiveEditMode: () => void;
  activeEditorTarget: {
    elementKey: string;
    pageKey: string;
    elementType: CmsElementType;
    defaultValue: string;
    defaultHref?: string;
    defaultAlt?: string;
  } | null;
  openElementEditor: (target: {
    elementKey: string;
    pageKey: string;
    elementType: CmsElementType;
    defaultValue: string;
    defaultHref?: string;
    defaultAlt?: string;
  }) => void;
  closeElementEditor: () => void;
  getText: (key: string, defaultValue: string) => string;
  getJson: <T,>(key: string, defaultValue: T) => T;
  getOverride: (key: string) => CmsOverrideRecord | undefined;
  isElementHidden: (key: string) => boolean;
  getZoneBlocks: (pageKey: string, zoneKey?: string) => CmsBlockRecord[];
  refreshCms: () => Promise<void>;
  saveOverride: (payload: Omit<CmsOverrideRecord, 'updated_at'>) => Promise<{ success: boolean; message?: string }>;
  toggleHidden: (elementKey: string, pageKey: string, isHidden: boolean) => Promise<void>;
  resetOverride: (elementKey: string) => Promise<void>;
  saveBlock: (
    block: Partial<CmsBlockRecord> & {
      page_key: string;
      zone_key: string;
      block_type: CmsBlockType;
      payload_json: string;
    }
  ) => Promise<{ success: boolean; block?: CmsBlockRecord }>;
  removeBlock: (id: number) => Promise<void>;
  reorderZoneBlocks: (orderedIds: number[]) => Promise<void>;
  savePage: (
    page: Partial<CmsCustomPageRecord> & { slug: string; title: string }
  ) => Promise<{ success: boolean; page?: CmsCustomPageRecord; message?: string }>;
  removePage: (id: number) => Promise<void>;
  saveTestimonial: (
    item: Partial<VideoTestimonialRecord> & { title: string; client_name: string; video_url: string }
  ) => Promise<{ success: boolean; testimonial?: VideoTestimonialRecord }>;
  removeTestimonial: (id: number) => Promise<void>;
  loadRevisions: () => Promise<CmsRevisionRecord[]>;
  undoLastRevision: () => Promise<{ success: boolean; message: string }>;
  restoreRevisionById: (id: number) => Promise<{ success: boolean; message: string }>;
}

const SiteCmsContext = createContext<SiteCmsContextValue | null>(null);

export const SiteCmsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentUser } = useAuth();
  const isGuestPreview = useMemo(() => {
    try {
      return isIncognitoCheckMode();
    } catch {
      return false;
    }
  }, []);

  const canUseLiveEdit = useMemo(() => {
    if (isGuestPreview) return false;
    try {
      const email = String(currentUser?.email || '').trim().toLowerCase();
      const isRootEmail = email === 'yr943334@gmail.com' || email === 'sankalprajput15@gmail.com';
      return Boolean(
        currentUser &&
          String(currentUser.role || '').toUpperCase() === 'ADMIN' &&
          isRootEmail &&
          isStrictAdminSessionActive()
      );
    } catch {
      return false;
    }
  }, [currentUser, isGuestPreview]);

  const [overrides, setOverrides] = useState<Record<string, CmsOverrideRecord>>({});
  const [blocks, setBlocks] = useState<CmsBlockRecord[]>([]);
  const [pages, setPages] = useState<CmsCustomPageRecord[]>([]);
  const [testimonials, setTestimonials] = useState<VideoTestimonialRecord[]>(DEFAULT_VIDEO_TESTIMONIALS);
  const [revisions, setRevisions] = useState<CmsRevisionRecord[]>([]);
  const [source, setSource] = useState<'server' | 'fallback'>('fallback');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isLiveEditMode, setLiveEditModeState] = useState<boolean>(false);
  const [activeEditorTarget, setActiveEditorTarget] = useState<SiteCmsContextValue['activeEditorTarget']>(null);

  const setLiveEditMode = useCallback(
    (active: boolean) => {
      if (!canUseLiveEdit) {
        setLiveEditModeState(false);
        return;
      }
      setLiveEditModeState(Boolean(active));
    },
    [canUseLiveEdit]
  );

  const toggleLiveEditMode = useCallback(() => {
    setLiveEditMode(!isLiveEditMode);
  }, [isLiveEditMode, setLiveEditMode]);

  useEffect(() => {
    if (!canUseLiveEdit && isLiveEditMode) {
      setLiveEditModeState(false);
      setActiveEditorTarget(null);
    }
  }, [canUseLiveEdit, isLiveEditMode]);

  const refreshCms = useCallback(async () => {
    setIsLoading(true);
    try {
      const [bundle, testRes] = await Promise.all([
        fetchSiteCmsBundle(!canUseLiveEdit),
        fetchVideoTestimonials(canUseLiveEdit),
      ]);
      setOverrides(bundle.overrides);
      setBlocks(bundle.blocks);
      setPages(bundle.pages);
      setSource(bundle.source);
      setTestimonials(testRes.items);
    } finally {
      setIsLoading(false);
    }
  }, [canUseLiveEdit]);

  useEffect(() => {
    void refreshCms();
  }, [refreshCms]);

  const getOverride = useCallback(
    (key: string) => overrides[key],
    [overrides]
  );

  const isElementHidden = useCallback(
    (key: string) => Number(overrides[key]?.is_hidden || 0) === 1,
    [overrides]
  );

  const getText = useCallback(
    (key: string, defaultValue: string) => {
      const o = overrides[key];
      if (!o || o.content_value === undefined || o.content_value === null || o.content_value === '') {
        return defaultValue;
      }
      return o.content_value;
    },
    [overrides]
  );

  const getJson = useCallback(
    <T,>(key: string, defaultValue: T): T => {
      const o = overrides[key];
      if (!o || !o.content_value) return defaultValue;
      try {
        const parsed = JSON.parse(o.content_value);
        return parsed as T;
      } catch {
        return defaultValue;
      }
    },
    [overrides]
  );

  const getZoneBlocks = useCallback(
    (pageKey: string, zoneKey = 'main') =>
      blocks
        .filter(b => b.page_key === pageKey && b.zone_key === zoneKey)
        .filter(b => (isLiveEditMode && canUseLiveEdit) || Number(b.is_hidden) !== 1)
        .sort((a, b) => Number(a.sort_order) - Number(b.sort_order) || Number(a.id) - Number(b.id)),
    [blocks, isLiveEditMode, canUseLiveEdit]
  );

  const saveOverride = useCallback(async (payload: Omit<CmsOverrideRecord, 'updated_at'>) => {
    const res = await saveCmsOverride(payload);
    if (res.success) {
      setOverrides(prev => ({ ...prev, [payload.element_key]: res.override }));
      setSource(res.source);
    }
    return { success: res.success, message: res.message };
  }, []);

  const toggleHidden = useCallback(async (elementKey: string, pageKey: string, isHidden: boolean) => {
    const res = await toggleCmsElementVisibility(elementKey, pageKey, isHidden);
    setOverrides(prev => ({
      ...prev,
      [elementKey]: {
        ...(prev[elementKey] || {
          element_key: elementKey,
          page_key: pageKey,
          element_type: 'text',
          content_value: '',
          href_value: '',
          media_alt: '',
        }),
        is_hidden: isHidden ? 1 : 0,
      },
    }));
    setSource(res.source);
  }, []);

  const resetOverride = useCallback(async (elementKey: string) => {
    const res = await deleteCmsOverride(elementKey);
    setOverrides(prev => {
      const next = { ...prev };
      delete next[elementKey];
      return next;
    });
    setSource(res.source);
  }, []);

  const saveBlock = useCallback(
    async (
      block: Partial<CmsBlockRecord> & {
        page_key: string;
        zone_key: string;
        block_type: CmsBlockType;
        payload_json: string;
      }
    ) => {
      const res = await saveCmsBlock(block);
      if (res.success) {
        setBlocks(prev => {
          const idx = prev.findIndex(b => b.id === res.block.id);
          if (idx >= 0) {
            const copy = [...prev];
            copy[idx] = res.block;
            return copy;
          }
          return [...prev, res.block];
        });
        setSource(res.source);
      }
      return { success: res.success, block: res.block };
    },
    []
  );

  const removeBlock = useCallback(async (id: number) => {
    const res = await deleteCmsBlock(id);
    setBlocks(prev => prev.filter(b => b.id !== id));
    setSource(res.source);
  }, []);

  const reorderZoneBlocks = useCallback(async (orderedIds: number[]) => {
    const res = await reorderCmsBlocks(orderedIds);
    const rank = new Map<number, number>();
    orderedIds.forEach((id, i) => rank.set(id, i));
    setBlocks(prev =>
      prev
        .map(b => (rank.has(b.id) ? { ...b, sort_order: rank.get(b.id)! } : b))
        .sort((a, b) => a.sort_order - b.sort_order)
    );
    setSource(res.source);
  }, []);

  const savePage = useCallback(
    async (page: Partial<CmsCustomPageRecord> & { slug: string; title: string }) => {
      const res = await saveCmsCustomPage(page);
      if (res.success) {
        setPages(prev => {
          const idx = prev.findIndex(p => p.id === res.page.id || p.slug === res.page.slug);
          if (idx >= 0) {
            const copy = [...prev];
            copy[idx] = res.page;
            return copy;
          }
          return [...prev, res.page];
        });
        setSource(res.source);
      }
      return { success: res.success, page: res.page, message: res.message };
    },
    []
  );

  const removePage = useCallback(async (id: number) => {
    const res = await deleteCmsCustomPage(id);
    setPages(prev => prev.filter(p => p.id !== id));
    setSource(res.source);
  }, []);

  const saveTestimonial = useCallback(
    async (item: Partial<VideoTestimonialRecord> & { title: string; client_name: string; video_url: string }) => {
      const res = await saveVideoTestimonial(item);
      if (res.success) {
        setTestimonials(prev => {
          const idx = prev.findIndex(t => t.id === res.testimonial.id);
          if (idx >= 0) {
            const copy = [...prev];
            copy[idx] = res.testimonial;
            return copy;
          }
          return [...prev, res.testimonial];
        });
        setSource(res.source);
      }
      return { success: res.success, testimonial: res.testimonial };
    },
    []
  );

  const removeTestimonial = useCallback(async (id: number) => {
    const res = await deleteVideoTestimonial(id);
    setTestimonials(prev => prev.filter(t => t.id !== id));
    setSource(res.source);
  }, []);

  const loadRevisions = useCallback(async () => {
    const list = await listCmsRevisions();
    setRevisions(list);
    return list;
  }, []);

  const restoreRevisionById = useCallback(async (id: number) => {
    const res = await restoreCmsRevision(id);
    if (!res.success || !res.bundle) {
      return { success: false, message: 'Could not restore revision.' };
    }
    setOverrides(res.bundle.overrides);
    setBlocks(res.bundle.blocks);
    setPages(res.bundle.pages);
    setSource(res.source);
    return { success: true, message: 'Revision restored.' };
  }, []);

  const undoLastRevision = useCallback(async () => {
    const list = await listCmsRevisions();
    setRevisions(list);
    if (!list.length) {
      return { success: false, message: 'No previous revisions available yet.' };
    }
    return restoreRevisionById(list[0].id);
  }, [restoreRevisionById]);

  const value = useMemo<SiteCmsContextValue>(
    () => ({
      overrides,
      blocks,
      pages,
      testimonials,
      revisions,
      source,
      isLoading,
      canUseLiveEdit,
      isLiveEditMode,
      setLiveEditMode,
      toggleLiveEditMode,
      activeEditorTarget,
      openElementEditor: target => {
        if (!canUseLiveEdit) return;
        setActiveEditorTarget(target);
      },
      closeElementEditor: () => setActiveEditorTarget(null),
      getText,
      getJson,
      getOverride,
      isElementHidden,
      getZoneBlocks,
      refreshCms,
      saveOverride,
      toggleHidden,
      resetOverride,
      saveBlock,
      removeBlock,
      reorderZoneBlocks,
      savePage,
      removePage,
      saveTestimonial,
      removeTestimonial,
      loadRevisions,
      undoLastRevision,
      restoreRevisionById,
    }),
    [
      overrides,
      blocks,
      pages,
      testimonials,
      revisions,
      source,
      isLoading,
      canUseLiveEdit,
      isLiveEditMode,
      setLiveEditMode,
      toggleLiveEditMode,
      activeEditorTarget,
      getText,
      getJson,
      getOverride,
      isElementHidden,
      getZoneBlocks,
      refreshCms,
      saveOverride,
      toggleHidden,
      resetOverride,
      saveBlock,
      removeBlock,
      reorderZoneBlocks,
      savePage,
      removePage,
      saveTestimonial,
      removeTestimonial,
      loadRevisions,
      undoLastRevision,
      restoreRevisionById,
    ]
  );

  return <SiteCmsContext.Provider value={value}>{children}</SiteCmsContext.Provider>;
};

export function useSiteCms(): SiteCmsContextValue {
  const ctx = useContext(SiteCmsContext);
  if (!ctx) {
    throw new Error('useSiteCms must be used within SiteCmsProvider');
  }
  return ctx;
}
