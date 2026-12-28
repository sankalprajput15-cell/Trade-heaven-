import React from 'react';
import { Product } from '../../types';
import {
  VisualPhotoPickerModal,
  VisualPhotoPickerTarget,
} from './VisualPhotoPickerModal';
import { broadcastMediaSync } from '../../services/mediaEngineService';

export interface SiteImageUsageCatalogItem {
  id: string;
  title: string;
  type: 'PRODUCT' | 'CATEGORY' | 'RFQ' | 'HERO_SLIDE' | 'SITE_ASSET';
  category?: string;
  currentUrl: string;
  siteLocationLabel?: string;
  liveHref?: string;
}

export interface ResolvedUsageOwner {
  id: string;
  title: string;
  type: string;
  category?: string;
  siteLocationLabel: string;
  liveHref: string;
  currentUrl: string;
  canJumpEdit: boolean;
}

export interface AdminQuickImageInspectorModalProps {
  product: Product;
  currentImageUrl: string;
  targetType?: 'PRODUCT' | 'CATEGORY' | 'RFQ' | 'HERO_SLIDE' | 'SITE_ASSET';
  fieldPath?: string;
  siteLocationLabel?: string;
  liveHref?: string;
  status?: 'VERIFIED' | 'DUPLICATE' | 'NEEDS_FIX';
  statusDetail?: string;
  duplicatePeers?: Array<{ id: string; title: string; type: string }>;
  allSiteItems?: SiteImageUsageCatalogItem[];
  onSwitchToEditItem?: (targetId: string, fallbackOwner?: ResolvedUsageOwner) => void;
  skippedReason?: string;
  onCheckLiveOnSite?: () => void;
  onImageDeleted?: (productId: string, deletedFile: boolean) => void;
  onClose: () => void;
  onImageUpdated: (
    productId: string,
    newUrl: string,
    activityMs: number,
    meta?: {
      deletedOldUrls?: string[];
      replacedOldUrls?: string[];
      updatedAt?: string;
      action?: 'UPLOAD' | 'AUTO_FIX' | 'URL';
    }
  ) => void;
}

/**
 * Clean wrapper around the 3-tab VisualPhotoPickerModal.
 * Replaces the retired legacy 20-tile image inspector grid everywhere in the app
 * while preserving the exact props interface for App, DragAndDropPageBuilder, and WholeSiteImageStudio.
 */
export const AdminQuickImageInspectorModal: React.FC<AdminQuickImageInspectorModalProps> = ({
  product,
  currentImageUrl,
  targetType = 'PRODUCT',
  fieldPath,
  siteLocationLabel,
  onClose,
  onImageUpdated,
}) => {
  const pickerTarget: VisualPhotoPickerTarget = {
    id: product.id,
    type: targetType,
    title: product.title || product.id,
    category: product.category || 'General',
    currentUrl: currentImageUrl || product.images?.[0] || '',
    fieldPath,
    siteLocationLabel,
  };

  return (
    <VisualPhotoPickerModal
      target={pickerTarget}
      onClose={onClose}
      onApplied={result => {
        const entityType = targetType === 'RFQ' ? 'rfq' : 'product';
        const match = String(product.id || '').match(/(\d+)$/);
        broadcastMediaSync({
          type: 'media_updated',
          entityType,
          entityId: match ? parseInt(match[1], 10) : undefined,
          filePath: result.newUrl,
        });
        onImageUpdated(product.id, result.newUrl, Date.now(), {
          deletedOldUrls: result.deletedOldUrls,
          replacedOldUrls: currentImageUrl ? [currentImageUrl] : [],
          updatedAt: result.updatedAt,
          action: 'AUTO_FIX',
        });
      }}
    />
  );
};

export default AdminQuickImageInspectorModal;
