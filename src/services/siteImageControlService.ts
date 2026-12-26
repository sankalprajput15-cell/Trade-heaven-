import {
  productImageManagerService,
  normalizeProductAssetUrl
} from './productImageManagerService';
import {
  fetchVisualProductImages,
  fixSingleCatalogImage,
  isSyntheticSpecCardOrPlaceholder,
  validateRealImageUrlLoads
} from './visualProductImageService';

export type UnifiedSiteImageTargetType =
  | 'PRODUCT'
  | 'CATEGORY'
  | 'RFQ'
  | 'HERO_SLIDE'
  | 'SITE_ASSET';

export interface SiteImageReplaceParams {
  targetId: string;
  targetType: UnifiedSiteImageTargetType;
  fieldPath?: string;
  title: string;
  category: string;
  oldImageUrl?: string;
  file?: File;
  imageUrl?: string;
  applyToSameTitle?: boolean;
  banOldUrl?: boolean;
}

export interface SiteImageReplaceResult {
  success: boolean;
  newUrl: string;
  deletedOldUrls: string[];
  replacedOldUrls?: string[];
  updatedTitleRuleKey?: string;
  updatedMatchingIds?: string[];
  bannedOldUrls?: string[];
  updatedAt: string;
  imageUpdatedAt: number;
  usedFallback?: boolean;
}

export interface SiteImageAutoFixItemInput {
  id: string;
  type: UnifiedSiteImageTargetType;
  title: string;
  category: string;
  specifications?: string;
  currentUrl?: string;
  fieldPath?: string;
}

export type ImageAutoPatchSourceMode =
  | 'verified_clean_photo'
  | 'pick_photo_auto'
  | 'alibaba_first'
  | 'alibaba_only'
  | 'google_only';

export interface VisualPhotoCandidate {
  url: string;
  thumbUrl: string;
  title: string;
  source: 'bing_photo' | 'openverse';
  width?: number;
  height?: number;
}

export interface SiteImageAutoFixRowResult {
  id: string;
  type: UnifiedSiteImageTargetType;
  success: boolean;
  newUrl?: string;
  oldUrl?: string;
  deletedOldUrls?: string[];
  updatedAt?: string;
  imageUpdatedAt?: number;
  imageSource?: 'alibaba' | 'google' | 'local' | 'pick_photo';
  sourceUrl?: string;
  imageContentHash?: string;
  pixelHash?: string;
  leftForGoogle?: boolean;
  error?: string;
}

function setNestedField(obj: any, dotPath: string, value: string): any {
  const clone = JSON.parse(JSON.stringify(obj || {}));
  const parts = dotPath.split('.').map(p => p.trim()).filter(Boolean);
  if (parts.length === 0) return clone;
  let cur = clone;
  for (let i = 0; i < parts.length - 1; i++) {
    if (!cur[parts[i]] || typeof cur[parts[i]] !== 'object') {
      cur[parts[i]] = {};
    }
    cur = cur[parts[i]];
  }
  cur[parts[parts.length - 1]] = value;
  return clone;
}

/**
 * Helper used only during legacy PHP fallback when site_images_replace is not yet deployed on a remote host.
 * Persists HERO_SLIDE / CATEGORY / SITE_ASSET URL updates into site-content so they stay live across reloads.
 */
async function syncSiteContentFallback(
  params: Pick<SiteImageReplaceParams, 'targetId' | 'targetType' | 'fieldPath'>,
  newUrl: string
): Promise<void> {
  if (
    params.targetType !== 'HERO_SLIDE' &&
    params.targetType !== 'SITE_ASSET' &&
    params.targetType !== 'CATEGORY'
  ) {
    return;
  }
  try {
    let currentSiteContent: any = null;
    for (const getUrl of [`/api/site-content?_t=${Date.now()}`, `/api.php?action=get_content&_t=${Date.now()}`]) {
      try {
        const r = await fetch(getUrl, { cache: 'no-store' });
        if (!r.ok) continue;
        const j = await r.json().catch(() => null);
        const candidate = j?.data || j?.siteContent || (j?.homepage ? j : null);
        if (candidate && typeof candidate === 'object') {
          currentSiteContent = candidate;
          break;
        }
      } catch {
        // try next
      }
    }
    if (!currentSiteContent) return;

    let updated = JSON.parse(JSON.stringify(currentSiteContent));
    let dirty = false;
    if (params.targetType === 'HERO_SLIDE' && Array.isArray(updated?.homepage?.heroSlides)) {
      updated.homepage.heroSlides = updated.homepage.heroSlides.map((s: any) => {
        if (String(s?.id || '') === params.targetId) {
          dirty = true;
          return { ...s, image: newUrl };
        }
        return s;
      });
    } else if (params.targetType === 'CATEGORY' && Array.isArray(updated?.homepage?.categoriesList)) {
      updated.homepage.categoriesList = updated.homepage.categoriesList.map((c: any) => {
        if (String(c?.id || '') === params.targetId) {
          dirty = true;
          return { ...c, image: newUrl };
        }
        return c;
      });
    } else if (params.fieldPath) {
      updated = setNestedField(updated, params.fieldPath, newUrl);
      dirty = true;
    }

    if (!dirty) return;
    updated.siteContentUpdatedAt = Date.now();
    const saveTargets = [
      { url: '/api/site-content', method: 'PUT' },
      { url: '/api.php?action=save_content', method: 'POST' }
    ];
    for (const t of saveTargets) {
      try {
        const sr = await fetch(t.url, {
          method: t.method,
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(updated)
        });
        const sj = await sr.json().catch(() => null);
        if (sr.ok && (sj?.success || sj?.status === 'success')) {
          break;
        }
      } catch {
        // try next
      }
    }
  } catch {
    // non-fatal
  }
}

/**
 * Checks whether a JSON response came from an unmatched PHP gateway default fallback
 * (which returns HTTP 200 {"status":"success","service":"Trade4Deals MySQL PDO API Gateway"})
 * or an HTML SPA fallback page.
 */
function isUnmatchedGatewayResponse(res: Response, json: any): boolean {
  if (res.status === 404 || res.status === 405) return true;
  if (!json || typeof json !== 'object') return true;
  if (json.status === 'fallback' || /received html response/i.test(String(json.message || ''))) return true;
  if (typeof json.service === 'string' && !('newUrl' in json) && !('results' in json) && !('deletedUrl' in json)) {
    return true;
  }
  return false;
}

function isHtmlFallbackPayload(res: Response | null, json: any): boolean {
  const ct = String(res?.headers?.get('content-type') || '').toLowerCase();
  if (ct.includes('text/html')) return true;
  if (!json || typeof json !== 'object') return true;
  if (json.status === 'fallback') return true;
  if (/received html response/i.test(String(json.message || ''))) return true;
  return false;
}

/**
 * Replaces any site image across Node (serverApp.ts), updated PHP (public/api.php),
 * and legacy PHP gateways (via upload_product_image / fix_single_catalog_image fallback).
 */
export async function replaceSiteImage(
  params: SiteImageReplaceParams
): Promise<SiteImageReplaceResult> {
  let base64Data: string | undefined;
  let fileName: string | undefined;
  let mimeType: string | undefined;

  if (params.file) {
    const converted = await productImageManagerService.convertImageFile(
      params.file,
      'webp',
      0.92,
      1400,
      true
    );
    base64Data = converted.dataUrl;
    fileName = converted.fileName;
    mimeType = converted.mimeType;
  }

  if (params.imageUrl && params.imageUrl.trim()) {
    const candidateUrl = params.imageUrl.trim();
    if (isSyntheticSpecCardOrPlaceholder(candidateUrl)) {
      throw new Error('Synthetic spec-card or placeholder images are not allowed. Please choose a real product photo.');
    }
    const loadsOk = await validateRealImageUrlLoads(candidateUrl);
    if (!loadsOk) {
      throw new Error('Selected image URL failed to load (must return HTTP 200 and naturalWidth > 0).');
    }
  }

  const payload = {
    targetId: params.targetId,
    targetType: params.targetType,
    fieldPath: params.fieldPath,
    title: params.title,
    category: params.category,
    fileName,
    mimeType,
    base64Data,
    imageUrl: params.imageUrl,
    oldImageUrl: params.oldImageUrl,
    applyToSameTitle: Boolean(params.applyToSameTitle),
    banOldUrl: Boolean(params.banOldUrl)
  };

  let lastExplicitError = '';

  // 1. Try primary Node endpoint, then direct PHP action endpoint
  for (const endpoint of ['/api/v1/admin/site-images/replace', '/api.php?action=site_images_replace']) {
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload)
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success && json?.newUrl) {
        const cleanNewUrl = normalizeProductAssetUrl(String(json.newUrl)).split('?')[0];
        const deletedOldUrls = Array.isArray(json.deletedOldUrls) ? json.deletedOldUrls : [];
        void productImageManagerService.logAndVerifyUploadPropagation({
          targetId: params.targetId,
          targetType: params.targetType,
          expectedUrl: cleanNewUrl,
          deletedOldUrls,
          source: `replaceSiteImage:${endpoint}`
        });
        return {
          success: true,
          newUrl: cleanNewUrl,
          deletedOldUrls,
          replacedOldUrls: Array.isArray(json.replacedOldUrls) ? json.replacedOldUrls : undefined,
          updatedTitleRuleKey: typeof json.updatedTitleRuleKey === 'string' ? json.updatedTitleRuleKey : undefined,
          updatedMatchingIds: Array.isArray(json.updatedMatchingIds) ? json.updatedMatchingIds : undefined,
          bannedOldUrls: Array.isArray(json.bannedOldUrls) ? json.bannedOldUrls : undefined,
          updatedAt: String(json.updatedAt || new Date().toISOString()),
          imageUpdatedAt: Number(json.imageUpdatedAt || Date.now())
        };
      }
      if (!isUnmatchedGatewayResponse(res, json) && json?.message) {
        lastExplicitError = String(json.message);
      }
    } catch (err: any) {
      if (err?.message) lastExplicitError = String(err.message);
    }
  }

  // 2. Universal fallback for older deployed PHP/cPanel gateways where site_images_replace is not yet present
  if (params.file) {
    const uploaded = await productImageManagerService.uploadAndAssignImageFile(params.file, {
      productId: params.targetId,
      productName: params.title,
      category: params.category,
      oldUrlToReplace: params.oldImageUrl,
      targetFormat: 'webp',
      quality: 0.92,
      autoWebpLossless: true
    });
    const cleanNewUrl = normalizeProductAssetUrl(uploaded.url).split('?')[0];
    await syncSiteContentFallback(params, cleanNewUrl);
    const fallbackDeleted = (uploaded as any)?.deletedOldUrls;
    return {
      success: true,
      newUrl: cleanNewUrl,
      deletedOldUrls: Array.isArray(fallbackDeleted) ? fallbackDeleted : [],
      replacedOldUrls: params.oldImageUrl ? [params.oldImageUrl] : undefined,
      updatedAt: new Date().toISOString(),
      imageUpdatedAt: Date.now(),
      usedFallback: true
    };
  }

  if (params.imageUrl && params.imageUrl.trim()) {
    const rawUrl = params.imageUrl.trim();
    const recordTypeArg: 'PRODUCT' | 'RFQ' | 'CATEGORY' | 'OVERRIDE' =
      params.targetType === 'CATEGORY'
        ? 'CATEGORY'
        : params.targetType === 'RFQ'
          ? 'RFQ'
          : params.targetType === 'PRODUCT'
            ? 'PRODUCT'
            : 'OVERRIDE';

    try {
      const fixed = await fixSingleCatalogImage({
        recordId: params.targetId,
        recordType: recordTypeArg,
        title: params.title,
        category: params.category,
        customImageUrl: rawUrl,
        previousImageUrl: params.oldImageUrl
      });
      if (fixed?.new_image_url) {
        const cleanNewUrl = normalizeProductAssetUrl(fixed.new_image_url).split('?')[0];
        await syncSiteContentFallback(params, cleanNewUrl);
        return {
          success: true,
          newUrl: cleanNewUrl,
          deletedOldUrls: Array.isArray((fixed as any).deletedOldUrls) ? (fixed as any).deletedOldUrls : [],
          replacedOldUrls: params.oldImageUrl ? [params.oldImageUrl] : undefined,
          updatedAt: fixed.updatedAt || new Date().toISOString(),
          imageUpdatedAt: fixed.imageUpdatedAt || Date.now(),
          usedFallback: true
        };
      }
    } catch {
      // Fall through to direct override assignment
    }

    await productImageManagerService.setProductImage(params.targetId, rawUrl, [rawUrl]);
    const cleanNewUrl = normalizeProductAssetUrl(rawUrl).split('?')[0];
    await syncSiteContentFallback(params, cleanNewUrl);
    return {
      success: true,
      newUrl: cleanNewUrl,
      deletedOldUrls: [],
      replacedOldUrls: params.oldImageUrl ? [params.oldImageUrl] : undefined,
      updatedAt: new Date().toISOString(),
      imageUpdatedAt: Date.now(),
      usedFallback: true
    };
  }

  throw new Error(lastExplicitError || 'Unable to upload or replace image on server. Please try again.');
}

/**
 * Auto-fixes one or many site images with automatic fallback to fixSingleCatalogImage
 * when running against a host that does not yet expose /api/v1/admin/site-images/auto-fix.
 */
export async function autoFixSiteImages(
  items: SiteImageAutoFixItemInput[],
  opts?: {
    fastBatchMode?: boolean;
    sourceMode?: ImageAutoPatchSourceMode;
    forceRepatch?: boolean;
  }
): Promise<{ results: SiteImageAutoFixRowResult[] }> {
  if (items.length === 0) return { results: [] };

  const fastBatchMode = Boolean(opts?.fastBatchMode || items.length > 1);
  const sourceMode: ImageAutoPatchSourceMode = opts?.sourceMode || 'verified_clean_photo';
  const forceRepatch = Boolean(opts?.forceRepatch);
  const timeoutMs = items.length > 1 ? 45000 : 25000;
  const serverResultsById = new Map<string, SiteImageAutoFixRowResult>();
  for (const endpoint of ['/api/v1/admin/site-images/auto-fix', '/api.php?action=site_images_auto_fix']) {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ items, fastBatchMode, sourceMode, forceRepatch }),
        ...(ctrl ? { signal: ctrl.signal } : {})
      });
      const json = await res.json().catch(() => null);
      if (!isUnmatchedGatewayResponse(res, json) && Array.isArray(json?.results) && json.results.length > 0) {
        for (const r of json.results) {
          if (!r?.id) continue;
          const cleanId = String(r.id);
          if (
            r.success &&
            r.newUrl &&
            !isSyntheticSpecCardOrPlaceholder(r) &&
            !isSyntheticSpecCardOrPlaceholder(r.newUrl)
          ) {
            const cleanNewUrl = normalizeProductAssetUrl(String(r.newUrl)).split('?')[0];
            const isServerLocalUpload = cleanNewUrl.startsWith('/assets/uploads/');
            const loadsOk = isServerLocalUpload ? true : await validateRealImageUrlLoads(cleanNewUrl);
            if (loadsOk) {
              serverResultsById.set(cleanId, {
                ...r,
                newUrl: cleanNewUrl,
                imageSource: r.imageSource
              });
              if (!fastBatchMode) {
                void productImageManagerService.logAndVerifyUploadPropagation({
                  targetId: cleanId,
                  targetType: r.type,
                  expectedUrl: cleanNewUrl,
                  deletedOldUrls: r.deletedOldUrls,
                  source: `autoFixSiteImages:${endpoint}`
                });
              }
              continue;
            }
          }
          // Record authoritative server skip/failure so we do not cascade into a 3-minute redundant retry loop
          serverResultsById.set(cleanId, {
            id: cleanId,
            type: r.type || 'PRODUCT',
            success: false,
            oldUrl: r.oldUrl,
            leftForGoogle: Boolean(r.leftForGoogle),
            error: r.error || r.message || 'No verified unused matching photo found automatically.'
          });
        }
        if (serverResultsById.size === items.length) {
          return {
            results: items.map(it => serverResultsById.get(it.id)!).filter(Boolean)
          };
        }
        break;
      }
    } catch {
      // Try next endpoint or fall through to per-item fallback
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  // Fallback for any item that was not handled by batch auto-fix
  const results: SiteImageAutoFixRowResult[] = [];
  for (const item of items) {
    const existingServerRow = serverResultsById.get(item.id);
    if (existingServerRow) {
      results.push(existingServerRow);
      continue;
    }
    try {
      if (sourceMode === 'pick_photo_auto') {
        const fetched = await fetchVisualPhotoCandidates({
          title: item.title,
          category: item.category,
          page: 1,
          limit: 12
        });
        let applied: Awaited<ReturnType<typeof applyPickedVisualCandidate>> | null = null;
        for (const candidate of fetched.candidates.slice(0, 4)) {
          if (!candidate?.url) continue;
          try {
            applied = await applyPickedVisualCandidate({
              id: item.id,
              type: item.type,
              title: item.title,
              category: item.category,
              candidateUrl: candidate.url,
              currentUrl: item.currentUrl,
              fieldPath: item.fieldPath
            });
            if (applied?.success && applied.newUrl) break;
          } catch {
            // try next candidate
          }
        }
        if (applied?.success && applied.newUrl) {
          results.push({
            id: item.id,
            type: item.type,
            success: true,
            newUrl: applied.newUrl,
            oldUrl: applied.oldUrl || item.currentUrl,
            deletedOldUrls: applied.deletedOldUrls,
            updatedAt: applied.updatedAt,
            imageUpdatedAt: applied.imageUpdatedAt,
            imageSource: 'pick_photo',
            sourceUrl: applied.sourceUrl,
            imageContentHash: applied.imageContentHash,
            pixelHash: applied.pixelHash
          });
          continue;
        }
      }

      const recordTypeArg: 'PRODUCT' | 'RFQ' | 'CATEGORY' | 'OVERRIDE' =
        item.type === 'CATEGORY'
          ? 'CATEGORY'
          : item.type === 'RFQ'
            ? 'RFQ'
            : item.type === 'PRODUCT'
              ? 'PRODUCT'
              : 'OVERRIDE';

      const fixed = await fixSingleCatalogImage({
        recordId: item.id,
        recordType: recordTypeArg,
        title: item.title,
        category: item.category,
        specifications: item.specifications,
        previousImageUrl: item.currentUrl
      });

      if (fixed?.new_image_url) {
        const cleanNewUrl = normalizeProductAssetUrl(fixed.new_image_url).split('?')[0];
        await syncSiteContentFallback(
          { targetId: item.id, targetType: item.type, fieldPath: item.fieldPath },
          cleanNewUrl
        );
        results.push({
          id: item.id,
          type: item.type,
          success: true,
          newUrl: cleanNewUrl,
          oldUrl: fixed.old_image_url || item.currentUrl,
          deletedOldUrls: Array.isArray((fixed as any).deletedOldUrls) ? (fixed as any).deletedOldUrls : [],
          updatedAt: fixed.updatedAt || new Date().toISOString(),
          imageUpdatedAt: fixed.imageUpdatedAt || Date.now()
        });
      } else {
        results.push({
          id: item.id,
          type: item.type,
          success: false,
          error: 'Could not find a unique replacement photo.'
        });
      }
    } catch (err: any) {
      results.push({
        id: item.id,
        type: item.type,
        success: false,
        error: err?.message || 'Auto-fix failed for this item.'
      });
    }
  }

  return { results };
}

/**
 * Permanently deletes an uploaded server file & clears its references with Node + PHP fallback.
 */
export async function deleteSiteImageFile(params: {
  url?: string;
  targetId: string;
  targetType: UnifiedSiteImageTargetType;
  fieldPath?: string;
}): Promise<{ deletedFile: boolean }> {
  let deletedFile = false;
  const cleanUrl = params.url ? normalizeProductAssetUrl(params.url).split('?')[0] : '';

  if (cleanUrl && cleanUrl.startsWith('/assets/uploads/')) {
    const body = JSON.stringify({
      url: cleanUrl,
      force: true,
      targetId: params.targetId,
      targetType: params.targetType,
      fieldPath: params.fieldPath
    });
    for (const endpoint of ['/api/v1/admin/site-images/delete-file', '/api.php?action=site_images_delete_file']) {
      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          cache: 'no-store',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body
        });
        const json = await res.json().catch(() => null);
        if (res.ok && json?.success) {
          deletedFile = true;
          break;
        }
      } catch {
        // try next
      }
    }
  }

  await productImageManagerService.resetProductImage(params.targetId);
  await syncSiteContentFallback(
    { targetId: params.targetId, targetType: params.targetType, fieldPath: params.fieldPath },
    ''
  );
  return { deletedFile };
}

export interface SiteListingDeleteInput {
  id: string;
  type: UnifiedSiteImageTargetType;
  currentUrl?: string;
  fieldPath?: string;
}

export interface SiteListingDeleteResult {
  success: boolean;
  deletedCount: number;
  deletedFiles: string[];
  deletedProductIds: string[];
  deletedRfqIds: string[];
  message?: string;
}

/**
 * Permanently deletes one or many listed items (Product, Buy Lead / RFQ, Hero Slide, Category, or Site Asset)
 * from the website catalog, database stores, snapshot, AND permanently removes their uploaded image file(s) from server storage.
 */
export async function deleteSiteListingsPermanently(
  items: SiteListingDeleteInput[]
): Promise<SiteListingDeleteResult> {
  if (!Array.isArray(items) || items.length === 0) {
    return {
      success: false,
      deletedCount: 0,
      deletedFiles: [],
      deletedProductIds: [],
      deletedRfqIds: [],
      message: 'No items selected to delete.'
    };
  }

  let json: any = null;
  let lastStatus = 0;
  try {
    const res = await fetch('/api/v1/admin/site-items/delete-listing', {
      method: 'POST',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ items })
    });
    lastStatus = res.status;
    json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) {
      json = null;
    }
  } catch {
    json = null;
  }

  if (!json?.success) {
    const res2 = await fetch('/api.php?action=site_items_delete_listing', {
      method: 'POST',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ items })
    });
    lastStatus = res2.status;
    json = await res2.json().catch(() => null);
    if (!res2.ok || !json?.success) {
      throw new Error(json?.message || `Failed to permanently delete listing(s) (HTTP ${lastStatus || 500}).`);
    }
  }

  // Clear local override entries for every deleted item immediately
  for (const it of items) {
    if (it?.id) {
      await productImageManagerService.resetProductImage(it.id).catch(() => {});
    }
  }

  return {
    success: true,
    deletedCount: Number(json.deletedCount || items.length),
    deletedFiles: Array.isArray(json.deletedFiles) ? json.deletedFiles : [],
    deletedProductIds: Array.isArray(json.deletedProductIds) ? json.deletedProductIds : [],
    deletedRfqIds: Array.isArray(json.deletedRfqIds) ? json.deletedRfqIds : [],
    message: json.message
  };
}

export type CompressOptimizeScope = 'HIGH_RES_AND_NON_WEBP' | 'ALL' | 'SELECTED';

export interface CompressOptimizeOptions {
  scope?: CompressOptimizeScope;
  targetIds?: string[];
  maxDimension?: number;
  quality?: number;
  thresholdKB?: number;
  limit?: number;
}

export interface CompressOptimizeItemReport {
  file: string;
  newFile: string;
  beforeBytes: number;
  afterBytes: number;
  savedBytes: number;
  beforeDims?: string;
  afterDims?: string;
  convertedToWebp: boolean;
  resized: boolean;
  mirroredExternal?: boolean;
}

export interface CompressOptimizeResult {
  success: boolean;
  scope: CompressOptimizeScope;
  maxDimension: number;
  quality: number;
  thresholdKB: number;
  totalScanned: number;
  optimizedCount: number;
  convertedToWebpCount: number;
  resizedHighResCount: number;
  externalMirroredCount: number;
  skippedAlreadyOptimal: number;
  totalBeforeBytes: number;
  totalAfterBytes: number;
  savedBytes: number;
  savedPercent: number;
  updatedOverrides: Array<{ id: string; url: string; updatedAt: string }>;
  items: CompressOptimizeItemReport[];
  message?: string;
}

/**
 * Bulk-reduces high-resolution and non-WebP product/site image files into
 * standard web-optimized WebP format on the server and propagates updated URLs.
 */
export async function compressAndOptimizeSiteImages(
  options: CompressOptimizeOptions = {}
): Promise<CompressOptimizeResult> {
  const payload = {
    scope: options.scope || 'HIGH_RES_AND_NON_WEBP',
    targetIds: Array.isArray(options.targetIds) ? options.targetIds : undefined,
    maxDimension: options.maxDimension ?? 1000,
    quality: options.quality ?? 80,
    thresholdKB: options.thresholdKB ?? 90,
    limit: options.limit ?? 600
  };

  let lastError = 'Failed to compress and optimize images to WebP.';
  for (const endpoint of [
    '/api/v1/admin/site-images/compress-optimize',
    '/api/v1/admin/compress-optimize-images'
  ]) {
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload)
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        const updatedOverrides: Array<{ id: string; url: string; updatedAt: string }> = Array.isArray(
          json.updatedOverrides
        )
          ? json.updatedOverrides
          : [];
        if (updatedOverrides.length > 0) {
          productImageManagerService.applyServerOverrideSnapshot(
            updatedOverrides.map(u => ({
              id: u.id,
              url: normalizeProductAssetUrl(u.url).split('?')[0],
              updatedAt: u.updatedAt || new Date().toISOString(),
              updatedBy: 'webp-optimizer',
              locked: true,
              serverVerified: true
            }))
          );
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('tradeheaven_product_images_updated'));
          }
        }
        return {
          success: true,
          scope: (json.scope || payload.scope) as CompressOptimizeScope,
          maxDimension: Number(json.maxDimension || payload.maxDimension),
          quality: Number(json.quality || payload.quality),
          thresholdKB: Number(json.thresholdKB || payload.thresholdKB),
          totalScanned: Number(json.totalScanned || 0),
          optimizedCount: Number(json.optimizedCount || 0),
          convertedToWebpCount: Number(json.convertedToWebpCount || 0),
          resizedHighResCount: Number(json.resizedHighResCount || 0),
          externalMirroredCount: Number(json.externalMirroredCount || 0),
          skippedAlreadyOptimal: Number(json.skippedAlreadyOptimal || 0),
          totalBeforeBytes: Number(json.totalBeforeBytes || 0),
          totalAfterBytes: Number(json.totalAfterBytes || 0),
          savedBytes: Number(json.savedBytes || 0),
          savedPercent: Number(json.savedPercent || 0),
          updatedOverrides,
          items: Array.isArray(json.items) ? json.items : [],
          message: json.message
        };
      }
      if (!isUnmatchedGatewayResponse(res, json) && json?.message) {
        lastError = String(json.message);
      }
    } catch (err: any) {
      if (err?.message) lastError = String(err.message);
    }
  }

  throw new Error(lastError);
}

/**
 * Fetches pre-filtered, watermark-free, disambiguated photographic candidates
 * so the admin can visually inspect and pick the exact real photo before saving.
 */
export async function fetchVisualPhotoCandidates(params: {
  title: string;
  category?: string;
  customQuery?: string;
  page?: number;
  limit?: number;
}): Promise<{
  queryUsed: string;
  page: number;
  candidates: VisualPhotoCandidate[];
}> {
  const page = Math.max(1, Number(params.page || 1));
  const limit = Math.max(6, Math.min(36, Number(params.limit || 18)));
  const queryText = String(params.customQuery || params.title || '').trim();
  let primaryErrorMsg = '';
  let sawHtmlOrMissingRoute = false;

  try {
    const res = await fetch('/api/v1/admin/site-images/visual-candidates', {
      method: 'POST',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        title: params.title,
        category: params.category || '',
        customQuery: params.customQuery || '',
        page,
        limit
      })
    });
    const json = await res.json().catch(() => null);
    if (res.ok && json?.success && Array.isArray(json.candidates)) {
      return {
        queryUsed: String(json.queryUsed || queryText),
        page: Number(json.page || page),
        candidates: json.candidates
      };
    }
    if (isHtmlFallbackPayload(res, json) || isUnmatchedGatewayResponse(res, json)) {
      sawHtmlOrMissingRoute = true;
    } else if (json?.message) {
      primaryErrorMsg = String(json.message);
    }
  } catch (err: any) {
    sawHtmlOrMissingRoute = true;
    primaryErrorMsg = String(err?.message || '');
  }

  // Fallback for live hosts (e.g. tradeheaven.net cPanel/PHP or older server build) where visual-candidates route isn't deployed yet
  if (sawHtmlOrMissingRoute) {
    try {
      const fb = await fetchVisualProductImages({
        productName: queryText,
        category: params.category || '',
        count: Math.max(24, limit),
        searchPage: Math.max(0, page - 1),
        forceRefresh: page > 1
      });
      const rawPool = Array.isArray(fb?.pool) && fb.pool.length > 0 ? fb.pool : fb?.images || [];
      const seen = new Set<string>();
      const blockedWatermarkRx = /shutterstock|istockphoto|gettyimages|dreamstime|123rf|alamy|depositphotos|vecteezy|watermark|alicdn\.com/i;
      const mapped: VisualPhotoCandidate[] = [];
      for (const item of rawPool) {
        const u = String(item?.url || '').trim();
        if (!u || seen.has(u) || blockedWatermarkRx.test(u) || isSyntheticSpecCardOrPlaceholder(item)) {
          continue;
        }
        seen.add(u);
        mapped.push({
          url: u,
          thumbUrl: String(item?.thumbnailUrl || u).trim(),
          title: String(item?.title || queryText || params.title),
          source: 'openverse',
          width: item?.width,
          height: item?.height
        });
        if (mapped.length >= limit) break;
      }
      if (mapped.length > 0) {
        return {
          queryUsed: String(fb?.queryUsed || queryText),
          page,
          candidates: mapped
        };
      }
    } catch {
      // Fall through to clean plain-language message below
    }
    throw new Error(
      'Photo search could not reach the live Pick Photo API on this domain (the server returned a webpage instead of JSON). Tap Retry, or redeploy the latest server build on tradeheaven.net.'
    );
  }

  throw new Error(primaryErrorMsg || 'Failed to load candidate photos. Please try again.');
}

/**
 * Downloads the exact candidate photo chosen by the admin, converts it to fast WebP,
 * saves it across all server stores, and deletes the replaced old file.
 */
export async function applyPickedVisualCandidate(params: {
  id: string;
  type: UnifiedSiteImageTargetType;
  title: string;
  category: string;
  candidateUrl: string;
  currentUrl?: string;
  fieldPath?: string;
}): Promise<{
  success: boolean;
  newUrl: string;
  oldUrl?: string;
  deletedOldUrls: string[];
  updatedAt: string;
  imageUpdatedAt: number;
  sourceUrl?: string;
  imageContentHash?: string;
  pixelHash?: string;
}> {
  let sawHtmlOrMissingRoute = false;
  let primaryErrorMsg = '';

  try {
    const res = await fetch('/api/v1/admin/site-images/apply-picked-candidate', {
      method: 'POST',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(params)
    });
    const json = await res.json().catch(() => null);
    if (res.ok && json?.success && json?.newUrl) {
      const cleanNewUrl = normalizeProductAssetUrl(String(json.newUrl)).split('?')[0];
      const deletedOldUrls: string[] = Array.isArray(json.deletedOldUrls) ? json.deletedOldUrls : [];
      productImageManagerService.applyServerOverrideSnapshot([
        {
          id: params.id,
          url: cleanNewUrl,
          updatedAt: String(json.updatedAt || new Date().toISOString()),
          updatedBy: 'admin-visual-picker',
          locked: true,
          serverVerified: true,
          deletedOldUrls,
          ...(json.sourceUrl ? { sourceUrl: String(json.sourceUrl) } : {}),
          ...(json.imageContentHash ? { imageContentHash: String(json.imageContentHash) } : {}),
          ...(json.pixelHash ? { pixelHash: String(json.pixelHash) } : {})
        }
      ]);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('tradeheaven_product_images_updated'));
        window.dispatchEvent(new Event('tradeheaven_products_updated'));
      }
      return {
        success: true,
        newUrl: cleanNewUrl,
        oldUrl: json.oldUrl,
        deletedOldUrls,
        updatedAt: String(json.updatedAt || new Date().toISOString()),
        imageUpdatedAt: Number(json.imageUpdatedAt || Date.now()),
        sourceUrl: json.sourceUrl,
        imageContentHash: json.imageContentHash,
        pixelHash: json.pixelHash
      };
    }
    if (isHtmlFallbackPayload(res, json) || isUnmatchedGatewayResponse(res, json)) {
      sawHtmlOrMissingRoute = true;
    } else if (json?.message) {
      primaryErrorMsg = String(json.message);
    }
  } catch (err: any) {
    sawHtmlOrMissingRoute = true;
    primaryErrorMsg = String(err?.message || '');
  }

  // Fallback to universal replaceSiteImage (supports /api.php?action=site_images_replace and legacy PHP gateways)
  if (sawHtmlOrMissingRoute) {
    try {
      const replaced = await replaceSiteImage({
        targetId: params.id,
        targetType: params.type,
        fieldPath: params.fieldPath,
        title: params.title,
        category: params.category,
        oldImageUrl: params.currentUrl,
        imageUrl: params.candidateUrl
      });
      if (replaced?.success && replaced?.newUrl) {
        const cleanNewUrl = normalizeProductAssetUrl(String(replaced.newUrl)).split('?')[0];
        productImageManagerService.applyServerOverrideSnapshot([
          {
            id: params.id,
            url: cleanNewUrl,
            updatedAt: replaced.updatedAt,
            updatedBy: 'admin-visual-picker',
            locked: true,
            serverVerified: true,
            deletedOldUrls: replaced.deletedOldUrls
          }
        ]);
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('tradeheaven_product_images_updated'));
          window.dispatchEvent(new Event('tradeheaven_products_updated'));
        }
        return {
          success: true,
          newUrl: cleanNewUrl,
          oldUrl: params.currentUrl,
          deletedOldUrls: replaced.deletedOldUrls,
          updatedAt: replaced.updatedAt,
          imageUpdatedAt: replaced.imageUpdatedAt,
          sourceUrl: params.candidateUrl
        };
      }
    } catch (fbErr: any) {
      const msg = String(fbErr?.message || '');
      if (/received html response/i.test(msg)) {
        throw new Error(
          'Could not save this photo because the live server returned a webpage instead of JSON. Please redeploy the latest build on tradeheaven.net or use Upload.'
        );
      }
      throw fbErr;
    }
  }

  if (/received html response/i.test(primaryErrorMsg)) {
    throw new Error(
      'Could not save this photo because the live server returned a webpage instead of JSON. Please redeploy the latest build on tradeheaven.net or use Upload.'
    );
  }
  throw new Error(primaryErrorMsg || 'Failed to apply picked photo. Please try another photo.');
}



