import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Image as ImageIcon, Upload, X } from 'lucide-react';
import { ActiveView, Product } from '../../types';
import { productImageManagerService } from '../../services/productImageManagerService';
import { getCatalogProducts } from '../../data/catalogLoader';
import { useSiteContent } from '../../context/SiteContentContext';

interface HeaderQuickUploadModalProps {
  products: Product[];
  onClose: () => void;
  onNavigate: (view: ActiveView | string, options?: any) => void;
}

export const HeaderQuickUploadModal: React.FC<HeaderQuickUploadModalProps> = ({
  products,
  onClose,
  onNavigate
}) => {
  const { publishChangesToServer, updatePageContent } = useSiteContent();
  const [quickUploadTargetType, setQuickUploadTargetType] = useState<'PRODUCT' | 'HERO' | 'GLOBAL_ALL'>('PRODUCT');
  const [selectedQuickProductId, setSelectedQuickProductId] = useState<string>('');
  const [quickProductFilter, setQuickProductFilter] = useState<string>('');
  const [quickBeforeUrl, setQuickBeforeUrl] = useState<string>('');
  const [quickAfterUrl, setQuickAfterUrl] = useState<string>('');
  const [quickDirectUrl, setQuickDirectUrl] = useState<string>('');
  const [isQuickUploading, setIsQuickUploading] = useState<boolean>(false);
  const [quickUploadMessage, setQuickUploadMessage] = useState<string>('');

  const availableProductsList = useMemo(() => {
    const base = products && products.length > 0 ? products : getCatalogProducts();
    return productImageManagerService.sortProductsLatestUploadedFirst(
      productImageManagerService.applyOverridesToProductList(base)
    );
  }, [products, quickAfterUrl]);

  useEffect(() => {
    if (!selectedQuickProductId && availableProductsList.length > 0) {
      const first = availableProductsList[0];
      setSelectedQuickProductId(first.id);
      const ov = productImageManagerService.getState().overrides[first.id];
      setQuickBeforeUrl(ov?.previousPrimary || first.images?.[0] || '');
      setQuickAfterUrl(ov?.primary || first.images?.[0] || '');
      setQuickDirectUrl(ov?.primary || first.images?.[0] || '');
    }
  }, [availableProductsList, selectedQuickProductId]);

  const handleSelectQuickProduct = (pid: string) => {
    setSelectedQuickProductId(pid);
    const prod = availableProductsList.find((p) => p.id === pid);
    const ov = productImageManagerService.getState().overrides[pid];
    const currentPrimary = ov?.primary || prod?.images?.[0] || '';
    const prevPrimary = ov?.previousPrimary || prod?.images?.[0] || currentPrimary;
    setQuickBeforeUrl(prevPrimary);
    setQuickAfterUrl(currentPrimary);
    setQuickDirectUrl(currentPrimary);
    setQuickUploadMessage('');
  };

  const handleTopBarQuickFileUpload = async (file: File) => {
    setIsQuickUploading(true);
    setQuickUploadMessage('Uploading image & syncing live to server (Incognito ready)...');
    try {
      if (quickUploadTargetType === 'PRODUCT' && selectedQuickProductId) {
        const prod = availableProductsList.find((p) => p.id === selectedQuickProductId);
        const currentImg =
          productImageManagerService.getState().overrides[selectedQuickProductId]?.primary ||
          prod?.images?.[0] ||
          '';
        setQuickBeforeUrl(currentImg);

        const res = await productImageManagerService.uploadAndAssignImageFile(file, {
          targetFormat: 'jpg',
          quality: 0.92,
          productId: selectedQuickProductId
        });
        await productImageManagerService.setProductImage(selectedQuickProductId, res.url);
        await productImageManagerService.forceSyncToServer();
        setQuickAfterUrl(res.url);
        setQuickDirectUrl(res.url);
        setQuickUploadMessage(
          `Uploaded & updated "${prod?.title || selectedQuickProductId}" in real time! Active in Incognito.`
        );
      } else if (quickUploadTargetType === 'HERO') {
        const res = await productImageManagerService.uploadAndAssignImageFile(file, {
          targetFormat: 'jpg',
          quality: 0.92
        });
        await updatePageContent('homepage', { heroBgImage: res.url });
        await publishChangesToServer();
        await productImageManagerService.forceSyncToServer();
        setQuickAfterUrl(res.url);
        setQuickDirectUrl(res.url);
        setQuickUploadMessage('Hero Banner image uploaded & published live to server (Incognito ready)!');
      } else if (quickUploadTargetType === 'GLOBAL_ALL') {
        const res = await productImageManagerService.uploadAndAssignImageFile(file, {
          targetFormat: 'jpg',
          quality: 0.92,
          applyToAll: true,
          productIds: availableProductsList.map((p) => p.id)
        });
        await productImageManagerService.setAllProductsImage(
          res.url,
          availableProductsList.map((p) => p.id)
        );
        await productImageManagerService.forceSyncToServer();
        setQuickAfterUrl(res.url);
        setQuickDirectUrl(res.url);
        setQuickUploadMessage('Uploaded & applied image across all listed products in real time!');
      }
    } catch (err: any) {
      setQuickUploadMessage(err?.message || 'Upload failed');
    } finally {
      setIsQuickUploading(false);
    }
  };

  const handleTopBarApplyDirectUrl = async (urlToApply: string) => {
    const clean = urlToApply.trim();
    if (!clean) return;
    setIsQuickUploading(true);
    setQuickUploadMessage('Applying image URL & syncing live to server...');
    try {
      if (quickUploadTargetType === 'PRODUCT' && selectedQuickProductId) {
        const prod = availableProductsList.find((p) => p.id === selectedQuickProductId);
        const currentImg =
          productImageManagerService.getState().overrides[selectedQuickProductId]?.primary ||
          prod?.images?.[0] ||
          '';
        if (currentImg && currentImg !== clean) {
          setQuickBeforeUrl(currentImg);
        }
        await productImageManagerService.setProductImage(selectedQuickProductId, clean);
        await productImageManagerService.forceSyncToServer();
        setQuickAfterUrl(clean);
        setQuickDirectUrl(clean);
        setQuickUploadMessage(
          `Applied image to "${prod?.title || selectedQuickProductId}" & synced for Incognito!`
        );
      } else if (quickUploadTargetType === 'HERO') {
        await updatePageContent('homepage', { heroBgImage: clean });
        await publishChangesToServer();
        await productImageManagerService.forceSyncToServer();
        setQuickAfterUrl(clean);
        setQuickDirectUrl(clean);
        setQuickUploadMessage('Hero Banner image updated & synced live!');
      } else if (quickUploadTargetType === 'GLOBAL_ALL') {
        await productImageManagerService.setAllProductsImage(
          clean,
          availableProductsList.map((p) => p.id)
        );
        await productImageManagerService.forceSyncToServer();
        setQuickAfterUrl(clean);
        setQuickDirectUrl(clean);
        setQuickUploadMessage('Applied image across all listed products & synced live!');
      }
    } finally {
      setIsQuickUploading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[99999] bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-3xl overflow-hidden shadow-2xl text-slate-900">
        <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between border-b border-slate-800">
          <div className="min-w-0 pr-4">
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-400">
              <span>Top Admin Bar · Real-Time Image Upload &amp; Before / After Controller</span>
            </div>
            <h3 className="text-sm sm:text-base font-black mt-0.5">
              Upload &amp; Change Any Product or Page Image in Real Time (Incognito Ready)
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[82vh] overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {[
              { id: 'PRODUCT', label: '1. Specific Product (Before / After)' },
              { id: 'HERO', label: '2. Homepage Hero Banner Image' },
              { id: 'GLOBAL_ALL', label: '3. Apply to All Listed Products' }
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setQuickUploadTargetType(tab.id as any);
                  setQuickUploadMessage('');
                }}
                className={`px-3 py-2.5 rounded-xl text-xs font-black border text-left transition-all cursor-pointer ${
                  quickUploadTargetType === tab.id
                    ? 'bg-blue-600 text-white border-blue-700 shadow-xs'
                    : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {quickUploadTargetType === 'PRODUCT' && (
            <div className="space-y-2 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <label className="text-[11px] font-black text-slate-700 uppercase">
                  Select Product to Change Image ({availableProductsList.length} Products)
                </label>
                <input
                  type="text"
                  value={quickProductFilter}
                  onChange={(e) => setQuickProductFilter(e.target.value)}
                  placeholder="Filter products by name or ID..."
                  className="bg-white border border-slate-300 rounded-lg px-2.5 py-1 text-xs text-slate-800 focus:outline-none focus:border-blue-600"
                />
              </div>
              <select
                value={selectedQuickProductId}
                onChange={(e) => handleSelectQuickProduct(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2.5 text-xs font-bold text-slate-900 focus:outline-none focus:border-blue-600"
              >
                {availableProductsList
                  .filter((p) => {
                    if (!quickProductFilter.trim()) return true;
                    const q = quickProductFilter.toLowerCase();
                    return (
                      (p.title || '').toLowerCase().includes(q) ||
                      (p.id || '').toLowerCase().includes(q) ||
                      (p.category || '').toLowerCase().includes(q)
                    );
                  })
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      [{p.id}] {p.title} ({p.category})
                    </option>
                  ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-slate-200 text-slate-700">
                  BEFORE (Previous Image)
                </span>
              </div>
              <div className="h-44 rounded-xl overflow-hidden bg-white border border-slate-200 flex items-center justify-center">
                {quickBeforeUrl ? (
                  <img
                    src={quickBeforeUrl}
                    alt="Before product upload"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-xs text-slate-400">No previous image</span>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-300">
                  AFTER (Live Uploaded Image)
                </span>
                {quickAfterUrl && (
                  <span className="text-[10px] font-bold text-emerald-600 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>Live &amp; Incognito Synced</span>
                  </span>
                )}
              </div>
              <div className="h-44 rounded-xl overflow-hidden bg-white border-2 border-emerald-500 flex items-center justify-center">
                {quickAfterUrl ? (
                  <img
                    src={quickAfterUrl}
                    alt="After product upload"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-xs text-slate-400">Upload an image below</span>
                )}
              </div>
            </div>
          </div>

          <label className="border-2 border-dashed border-blue-400 hover:border-blue-600 bg-blue-50/50 hover:bg-blue-50 rounded-xl p-5 flex flex-col items-center justify-center text-center cursor-pointer transition-all">
            <Upload className="w-7 h-7 text-blue-600 mb-1.5" />
            <span className="text-xs sm:text-sm font-black text-slate-900">
              {isQuickUploading
                ? 'Uploading & Publishing Live to Server...'
                : 'Click to Upload New Image File from Computer (Real-Time)'}
            </span>
            <span className="text-[11px] text-slate-600 mt-0.5">
              Supports JPG, PNG, WEBP, AVIF, GIF, SVG · Saves to server disk &amp; updates Incognito immediately
            </span>
            <input
              type="file"
              accept="image/*,.jpg,.jpeg,.png,.webp,.avif,.gif,.svg"
              className="hidden"
              disabled={isQuickUploading}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleTopBarQuickFileUpload(file);
                e.target.value = '';
              }}
            />
          </label>

          {quickUploadMessage && (
            <div className="px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{quickUploadMessage}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-[11px] font-bold text-slate-600 uppercase block">
              Or Paste Direct Image URL / Local Asset Path
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={quickDirectUrl}
                onChange={(e) => setQuickDirectUrl(e.target.value)}
                placeholder="/assets/uploads/... or https://..."
                className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-mono text-slate-800 focus:outline-none focus:border-blue-600"
              />
              <button
                type="button"
                disabled={isQuickUploading}
                onClick={() => handleTopBarApplyDirectUrl(quickDirectUrl)}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer shrink-0"
              >
                Apply Now
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-[11px] font-bold text-slate-600 uppercase block">
              Or Select Any Uploaded Image from Server Media Library
            </label>
            <div className="grid grid-cols-5 sm:grid-cols-7 gap-2 max-h-36 overflow-y-auto p-2 bg-slate-50 rounded-xl border border-slate-200">
              {productImageManagerService
                .getState()
                .mediaLibrary.slice(0, 21)
                .map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleTopBarApplyDirectUrl(item.url)}
                    className={`relative aspect-square rounded-lg overflow-hidden border-2 cursor-pointer transition-all ${
                      quickAfterUrl === item.url
                        ? 'border-emerald-600 ring-2 ring-emerald-400/40'
                        : 'border-slate-200 hover:border-blue-500'
                    }`}
                    title={item.name}
                  >
                    <img src={item.url} alt={item.name} className="w-full h-full object-cover" />
                  </button>
                ))}
            </div>
          </div>
        </div>

        <div className="bg-slate-50 px-6 py-3.5 border-t border-slate-200 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              onClose();
              onNavigate('PRODUCT_IMAGE_ADMIN');
            }}
            className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <ImageIcon className="w-3.5 h-3.5 text-blue-600" />
            <span>Open Full Product Image Studio</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
