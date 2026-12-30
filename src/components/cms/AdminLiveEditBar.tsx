import React, { useEffect, useState } from 'react';
import {
  Eye,
  EyeOff,
  Layers,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Undo2,
  X,
} from 'lucide-react';
import { useSiteCms } from '../../context/SiteCmsContext';
import { CmsBlockType, sanitizeCmsUrl } from '../../services/cmsService';

interface AdminLiveEditBarProps {
  currentPageKey: string;
}

export const AdminLiveEditBar: React.FC<AdminLiveEditBarProps> = ({ currentPageKey }) => {
  const {
    canUseLiveEdit,
    isLiveEditMode,
    toggleLiveEditMode,
    activeEditorTarget,
    closeElementEditor,
    getOverride,
    saveOverride,
    toggleHidden,
    resetOverride,
    saveBlock,
    undoLastRevision,
  } = useSiteCms();

  const [editValue, setEditValue] = useState('');
  const [editHref, setEditHref] = useState('');
  const [editAlt, setEditAlt] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  const [showAddBlock, setShowAddBlock] = useState(false);
  const [blockType, setBlockType] = useState<CmsBlockType>('heading_text');
  const [blockTitle, setBlockTitle] = useState('');
  const [blockBody, setBlockBody] = useState('');
  const [blockCtaLabel, setBlockCtaLabel] = useState('');
  const [blockCtaHref, setBlockCtaHref] = useState('');
  const [blockMediaUrl, setBlockMediaUrl] = useState('');

  useEffect(() => {
    if (!activeEditorTarget) return;
    const ov = getOverride(activeEditorTarget.elementKey);
    setEditValue(ov?.content_value ?? activeEditorTarget.defaultValue ?? '');
    setEditHref(ov?.href_value ?? activeEditorTarget.defaultHref ?? '');
    setEditAlt(ov?.media_alt ?? activeEditorTarget.defaultAlt ?? '');
  }, [activeEditorTarget, getOverride]);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 3200);
    return () => clearTimeout(t);
  }, [notice]);

  if (!canUseLiveEdit) return null;

  const handleSaveElement = async () => {
    if (!activeEditorTarget) return;
    const res = await saveOverride({
      element_key: activeEditorTarget.elementKey,
      page_key: activeEditorTarget.pageKey,
      element_type: activeEditorTarget.elementType,
      content_value: editValue,
      href_value: sanitizeCmsUrl(editHref),
      media_alt: editAlt,
      is_hidden: Number(getOverride(activeEditorTarget.elementKey)?.is_hidden || 0),
    });
    setNotice(res.success ? 'Saved live.' : 'Could not save override.');
    closeElementEditor();
  };

  const handleAddBlock = async () => {
    const payload = {
      title: blockTitle.trim(),
      body: blockBody.trim(),
      ctaLabel: blockCtaLabel.trim(),
      ctaHref: sanitizeCmsUrl(blockCtaHref),
      mediaUrl: sanitizeCmsUrl(blockMediaUrl),
    };
    const res = await saveBlock({
      page_key: currentPageKey || 'home',
      zone_key: 'main',
      block_type: blockType,
      payload_json: JSON.stringify(payload),
    });
    if (res.success) {
      setShowAddBlock(false);
      setBlockTitle('');
      setBlockBody('');
      setBlockCtaLabel('');
      setBlockCtaHref('');
      setBlockMediaUrl('');
      setNotice(`Added section block on "${currentPageKey}".`);
    }
  };

  const openGuestPreview = () => {
    const url = new URL(window.location.href);
    url.searchParams.set('incognito_check', '1');
    window.location.assign(url.toString());
  };

  const isAdminSidebarView = currentPageKey === 'client_admin' || currentPageKey === 'product_image_admin';

  return (
    <>
      <div
        className={`fixed bottom-20 sm:bottom-4 z-50 flex flex-wrap items-center gap-1.5 rounded-xl bg-slate-900/95 text-white border border-slate-700 shadow-2xl px-2.5 py-2 backdrop-blur ${
          isAdminSidebarView ? 'right-3 sm:right-4' : 'left-3 sm:left-4'
        }`}
      >
        <button
          type="button"
          onClick={toggleLiveEditMode}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
            isLiveEditMode
              ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
              : 'bg-slate-800 text-white hover:bg-slate-700'
          }`}
        >
          <Pencil className="w-3.5 h-3.5" />
          <span>{isLiveEditMode ? 'Live Edit: ON' : 'Live Edit'}</span>
        </button>

        {isLiveEditMode && (
          <>
            <button
              type="button"
              onClick={() => setShowAddBlock(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Block</span>
            </button>
            <button
              type="button"
              onClick={async () => {
                const res = await undoLastRevision();
                setNotice(res.message);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span>Undo</span>
            </button>
            <button
              type="button"
              onClick={() =>
                window.dispatchEvent(new CustomEvent('th_open_universal_cms_admin', { detail: { tab: 'PAGES' } }))
              }
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>CMS Panel</span>
            </button>
            <button
              type="button"
              onClick={openGuestPreview}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 cursor-pointer"
              title="Verify live guest view without Admin controls"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Preview as Guest</span>
            </button>
          </>
        )}

        {notice && (
          <span className="ml-1 text-[11px] font-medium text-amber-300 px-2">{notice}</span>
        )}
      </div>

      {activeEditorTarget && (
        <div className="fixed inset-0 z-[70] bg-slate-950/60 flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 bg-slate-900 text-white">
              <div>
                <h3 className="text-sm font-bold">Edit Live Element</h3>
                <p className="text-[11px] text-slate-300 mt-0.5">{activeEditorTarget.elementKey}</p>
              </div>
              <button
                type="button"
                onClick={closeElementEditor}
                className="p-1.5 rounded-lg hover:bg-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {activeEditorTarget.elementType === 'image' ? 'Image URL' : 'Content Text'}
                </label>
                <textarea
                  value={editValue}
                  onChange={e => setEditValue(e.target.value)}
                  rows={4}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              {activeEditorTarget.elementType === 'link' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Target URL</label>
                  <input
                    type="text"
                    value={editHref}
                    onChange={e => setEditHref(e.target.value)}
                    placeholder="https://... or /path"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              )}

              {activeEditorTarget.elementType === 'image' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Alt Text</label>
                  <input
                    type="text"
                    value={editAlt}
                    onChange={e => setEditAlt(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      const curHidden = Number(getOverride(activeEditorTarget.elementKey)?.is_hidden || 0) === 1;
                      await toggleHidden(activeEditorTarget.elementKey, activeEditorTarget.pageKey, !curHidden);
                      setNotice(curHidden ? 'Element visible.' : 'Element hidden.');
                      closeElementEditor();
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <EyeOff className="w-3.5 h-3.5" />
                    <span>Toggle Hide</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await resetOverride(activeEditorTarget.elementKey);
                      setNotice('Reset to default.');
                      closeElementEditor();
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => void handleSaveElement()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Changes</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showAddBlock && (
        <div className="fixed inset-0 z-[70] bg-slate-950/60 flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 bg-slate-900 text-white">
              <div>
                <h3 className="text-sm font-bold">Add Section Block</h3>
                <p className="text-[11px] text-slate-300 mt-0.5">Target page: {currentPageKey}</p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddBlock(false)}
                className="p-1.5 rounded-lg hover:bg-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Block Type</label>
                <select
                  value={blockType}
                  onChange={e => setBlockType(e.target.value as CmsBlockType)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="heading_text">Heading + Text</option>
                  <option value="cta_banner">CTA Banner</option>
                  <option value="image_card">Image Card</option>
                  <option value="video_card">Video Card</option>
                  <option value="faq_item">FAQ Item</option>
                  <option value="pdf_brochure">PDF Brochure Row</option>
                  <option value="custom_notice">Notice Banner</option>
                </select>
              </div>
              <input
                type="text"
                value={blockTitle}
                onChange={e => setBlockTitle(e.target.value)}
                placeholder="Heading / Title"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <textarea
                value={blockBody}
                onChange={e => setBlockBody(e.target.value)}
                placeholder="Body text / description"
                rows={3}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <div className="grid sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={blockCtaLabel}
                  onChange={e => setBlockCtaLabel(e.target.value)}
                  placeholder="Button label (optional)"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  value={blockCtaHref}
                  onChange={e => setBlockCtaHref(e.target.value)}
                  placeholder="Button URL (optional)"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <input
                type="text"
                value={blockMediaUrl}
                onChange={e => setBlockMediaUrl(e.target.value)}
                placeholder="Media / PDF / Video URL (optional)"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddBlock(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void handleAddBlock()}
                  className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
                >
                  Publish Block
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
