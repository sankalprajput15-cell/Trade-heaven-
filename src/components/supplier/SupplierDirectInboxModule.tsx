import React, { useState, useEffect } from 'react';
import {
  MessageSquare,
  Send,
  Upload,
  FileText,
  Trash2,
  CheckCircle2,
  RefreshCw,
  ExternalLink,
} from 'lucide-react';
import { generateCompanySlug } from '../../utils/companySeo';
import {
  DirectInquiryRecord,
  SupplierTradeAsset,
  SupplierAssetType,
  supplierListDirectInquiries,
  replyToDirectInquiry,
  fetchSupplierAssets,
  uploadSupplierTradeAsset,
  deleteSupplierTradeAsset,
} from '../../services/directInquiryService';

interface SupplierDirectInboxModuleProps {
  supplierId: string;
  companyName: string;
  authToken?: string;
}

export const SupplierDirectInboxModule: React.FC<SupplierDirectInboxModuleProps> = ({
  supplierId,
  companyName,
  authToken = '',
}) => {
  const supplierSlug = generateCompanySlug(companyName || supplierId);
  const [inquiries, setInquiries] = useState<DirectInquiryRecord[]>([]);
  const [assets, setAssets] = useState<SupplierTradeAsset[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [replyText, setReplyText] = useState<string>('');
  const [statusMsg, setStatusMsg] = useState<string>('');

  const [assetType, setAssetType] = useState<SupplierAssetType>('catalogue');
  const [assetTitle, setAssetTitle] = useState<string>('');
  const [assetDesc, setAssetDesc] = useState<string>('');
  const [assetFile, setAssetFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState<boolean>(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [inqList, assetList] = await Promise.all([
        supplierListDirectInquiries(supplierSlug, supplierId, authToken),
        fetchSupplierAssets(supplierSlug, supplierId),
      ]);
      setInquiries(inqList);
      setAssets(assetList);
      if (inqList.length > 0 && selectedId === null) {
        setSelectedId(inqList[0].id);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supplierId, supplierSlug]);

  const selected = inquiries.find((i) => i.id === selectedId) || inquiries[0] || null;

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !replyText.trim()) return;
    const res = await replyToDirectInquiry({
      role: 'supplier',
      inquiryId: selected.id,
      message: replyText.trim(),
      authToken,
    });
    if (res.success) {
      setReplyText('');
      setStatusMsg(`Direct response sent to buyer ${selected.buyer_email}.`);
      await loadData();
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assetFile || !assetTitle.trim()) return;
    setUploading(true);
    setStatusMsg('');
    try {
      const res = await uploadSupplierTradeAsset({
        authToken,
        supplierId,
        supplierSlug,
        assetType,
        title: assetTitle.trim(),
        description: assetDesc.trim(),
        file: assetFile,
        isPublic: true,
      });
      if (res.success) {
        setAssetTitle('');
        setAssetDesc('');
        setAssetFile(null);
        setStatusMsg('Published document to your live /company storefront page.');
        await loadData();
      } else {
        setStatusMsg(res.message || 'Upload failed.');
      }
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id: number | string) => {
    await deleteSupplierTradeAsset(id, authToken);
    await loadData();
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-[#0F294D]" />
            <span>Direct Desk &amp; Catalogue PDFs</span>
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Respond directly to buyer inquiries from <code>/company/{supplierSlug}</code> and publish downloadable catalogues &amp; export procedures.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadData()}
          className="px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {statusMsg && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100 max-h-[480px] overflow-y-auto">
          {inquiries.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No direct storefront inquiries yet. Share your public page <code>/company/{supplierSlug}</code> to capture buyer RFQs directly.
            </div>
          ) : (
            inquiries.map((inq) => (
              <button
                key={inq.id}
                type="button"
                onClick={() => setSelectedId(inq.id)}
                className={`w-full text-left p-4 cursor-pointer space-y-1 ${
                  selected?.id === inq.id ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-mono font-bold text-[#0F294D]">{inq.inquiry_ref}</span>
                  <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-bold">{inq.status}</span>
                </div>
                <div className="text-xs font-extrabold text-slate-900 truncate">
                  {inq.buyer_name} · {inq.buyer_company || inq.buyer_country}
                </div>
                <div className="text-[11px] text-slate-600 truncate">
                  {inq.product_name || inq.inquiry_type} · {inq.quantity} {inq.unit} ({inq.incoterm})
                </div>
              </button>
            ))
          )}
        </div>

        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          {selected ? (
            <>
              <div className="border-b border-slate-200 pb-3">
                <div className="text-xs font-mono font-bold text-blue-700">{selected.inquiry_ref}</div>
                <h3 className="text-sm font-black text-slate-900">
                  {selected.buyer_name} ({selected.buyer_company || selected.buyer_country})
                </h3>
                <div className="text-xs text-slate-600">
                  {selected.buyer_email} {selected.buyer_phone ? `· ${selected.buyer_phone}` : ''}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 whitespace-pre-wrap">
                {selected.message}
              </div>

              {selected.buyer_attachment_url && (
                <a
                  href={selected.buyer_attachment_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-700"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Buyer Spec Attachment: {selected.buyer_attachment_name}</span>
                </a>
              )}

              <form onSubmit={handleReply} className="space-y-2 pt-2 border-t border-slate-200">
                <textarea
                  rows={3}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Write your quotation, FCO validity, or shipping response..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-900"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#0F294D] hover:bg-blue-900 text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Reply to Buyer</span>
                </button>
              </form>
            </>
          ) : (
            <div className="p-8 text-center text-xs text-slate-500">
              Select a buyer inquiry to inspect specifications and reply.
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <form onSubmit={handleUpload} className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
            <Upload className="w-4 h-4 text-[#0F294D]" />
            <span>Upload Catalogue / Procedure PDF</span>
          </h3>
          <select
            value={assetType}
            onChange={(e) => setAssetType(e.target.value as SupplierAssetType)}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-900"
          >
            <option value="catalogue">Product Catalogue PDF</option>
            <option value="procedure">Export / Sourcing Procedure PDF</option>
            <option value="certification">Certification / Quality Audit PDF</option>
            <option value="product_image">Product / Factory Image</option>
          </select>
          <input
            type="text"
            required
            value={assetTitle}
            onChange={(e) => setAssetTitle(e.target.value)}
            placeholder="Document Title (e.g. Export Catalogue 2026)"
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-900"
          />
          <input
            type="text"
            value={assetDesc}
            onChange={(e) => setAssetDesc(e.target.value)}
            placeholder="Short description for buyers"
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-900"
          />
          <input
            type="file"
            required
            accept={assetType === 'product_image' ? 'image/webp,image/jpeg,image/png' : '.pdf,application/pdf'}
            onChange={(e) => setAssetFile(e.target.files?.[0] || null)}
            className="w-full text-xs text-slate-700"
          />
          <button
            type="submit"
            disabled={uploading}
            className="w-full py-2.5 rounded-xl bg-[#0F294D] hover:bg-blue-900 text-white font-bold text-xs cursor-pointer"
          >
            {uploading ? 'Uploading...' : 'Publish to Company Page'}
          </button>
        </form>

        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
            <FileText className="w-4 h-4 text-blue-600" />
            <span>Your Storefront Downloadable Files ({assets.length})</span>
          </h3>
          {assets.length === 0 ? (
            <div className="p-6 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-500 text-center">
              Upload your product catalogues or sourcing procedures so verified buyers can download them after submitting their inquiry.
            </div>
          ) : (
            <div className="space-y-2">
              {assets.map((a) => (
                <div key={String(a.id)} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 truncate">{a.title}</div>
                    <div className="text-[10px] text-slate-500 uppercase">{a.asset_type} · {a.file_name}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <a
                      href={a.file_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-bold text-blue-700"
                    >
                      Open
                    </a>
                    <button
                      type="button"
                      onClick={() => void handleDelete(a.id)}
                      className="p-1.5 rounded-lg bg-red-50 text-red-700 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
