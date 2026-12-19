import { useEffect, useMemo, useState } from 'react';
import {
  productImageManagerService,
  DuplicateImageRecordMatch,
  DuplicateImageSummary
} from '../services/productImageManagerService';

export interface DuplicateDetectRecordInput {
  id: string;
  title?: string;
  url?: string;
  type?: string;
}

export function useDuplicateImageDetection(
  records: DuplicateDetectRecordInput[],
  enabled = true
) {
  const [version, setVersion] = useState(0);
  const [isScanning, setIsScanning] = useState(false);

  const recordsSignature = useMemo(() => {
    if (!enabled || records.length === 0) return '';
    return records
      .map(r => `${r.id || ''}:${productImageManagerService.getNormalizedBaseImageUrl(r.url || '')}`)
      .join('|');
  }, [records, enabled]);

  useEffect(() => {
    if (typeof window === 'undefined' || !enabled) return;
    const onImageUpdated = () => setVersion(v => v + 1);
    window.addEventListener('tradeheaven_product_images_updated', onImageUpdated);
    window.addEventListener('tradeheaven_product_image_saved', onImageUpdated);
    window.addEventListener('tradeheaven_image_cache_cleared', onImageUpdated);
    return () => {
      window.removeEventListener('tradeheaven_product_images_updated', onImageUpdated);
      window.removeEventListener('tradeheaven_product_image_saved', onImageUpdated);
      window.removeEventListener('tradeheaven_image_cache_cleared', onImageUpdated);
    };
  }, [enabled]);

  useEffect(() => {
    if (!enabled || records.length === 0) return;
    let cancelled = false;
    setIsScanning(true);
    void productImageManagerService
      .scanAndCompareContentHashes(records, { concurrency: 4 })
      .then((summary) => {
        if (!cancelled && (summary?.newlyHashedCount || 0) > 0) {
          setVersion(v => v + 1);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) {
          setIsScanning(false);
        }
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recordsSignature, enabled]);

  const duplicateSummary: DuplicateImageSummary = useMemo(() => {
    if (!enabled) {
      return {
        byRecordId: {},
        byUrl: {},
        byHash: {},
        duplicateRecordIds: [],
        totalDuplicateGroups: 0
      };
    }
    return productImageManagerService.findDuplicateRecords(records);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recordsSignature, version, enabled]);

  const getDuplicateMatch = (id?: string | null, url?: string | null): DuplicateImageRecordMatch | undefined => {
    if (!enabled) return undefined;
    const cleanId = String(id || '').trim();
    if (cleanId && duplicateSummary.byRecordId[cleanId]) {
      return duplicateSummary.byRecordId[cleanId];
    }
    const baseUrl = productImageManagerService.getNormalizedBaseImageUrl(url);
    if (baseUrl && duplicateSummary.byUrl[baseUrl]) {
      return duplicateSummary.byUrl[baseUrl];
    }
    return undefined;
  };

  return {
    duplicateSummary,
    getDuplicateMatch,
    isScanning
  };
}
