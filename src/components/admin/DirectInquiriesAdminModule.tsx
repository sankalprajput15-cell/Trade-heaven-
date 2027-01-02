import React, { useState, useEffect, useMemo } from 'react';
import {
  MessagesSquare,
  Search,
  Download,
  Send,
  Mail,
  Upload,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  Trash2,
  RefreshCw,
  Building2,
} from 'lucide-react';
import { getCatalogCompanies } from '../../data/catalogLoader';
import { generateCompanySlug } from '../../utils/companySeo';
import {
  DirectInquiryRecord,
  SupplierTradeAsset,
  SupplierAssetType,
  adminListDirectInquiries,
  replyToDirectInquiry,
  adminForwardDirectInquiry,
  adminUpdateDirectInquiryStatus,
  fetchSupplierAssets,
  uploadSupplierTradeAsset,
  deleteSupplierTradeAsset,
} from '../../services/directInquiryService';

interface DirectInquiriesAdminModuleProps {
  authToken: string;
}

export const DirectInquiriesAdminModule: React.FC<DirectInquiriesAdminModuleProps> = ({
  authToken,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'INQUIRIES' | 'CATALOGUES'>('INQUIRIES');
  const [inquiries, setInquiries] = useState<DirectInquiryRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [filterMode, setFilterMode] = useState<'ALL' | 'ACTION_REQUIRED' | 'SUPPLIER_ROUTED' | 'REPLIED'>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const [replyText, setReplyText] = useState<string>('');
  const [forwardEmail, setForwardEmail] = useState<string>('');
  const [forwardNote, setForwardNote] = useState<string>('');
  const [actionMsg, setActionMsg] = useState<string>('');

  const companies = useMemo(() => getCatalogCompanies(), []);
  const [selectedSupplierId, setSelectedSupplierId] = useState<string>(companies[0]?.id || '');
  const selectedCompanyObj = useMemo(
    () => companies.find((c) => c.id === selectedSupplierId) || companies[0] || null,
    [companies, selectedSupplierId]
  );
  const selectedSupplierSlug = useMemo(
    () =>
      selectedCompanyObj
        ? selectedCompanyObj.slug || generateCompanySlug(selectedCompanyObj.companyName)
        : '',
    [selectedCompanyObj]
  );

  const [supplierAssets, setSupplierAssets] = useState<SupplierTradeAsset[]>([]);
  const [assetType, setAssetType] = useState<SupplierAssetType>('catalogue');
  const [assetTitle, setAssetTitle] = useState<string>('');
  const [assetDesc, setAssetDesc] = useState<string>('');
  const [assetFile, setAssetFile] = useState<File | null>(null);
  const [uploadingAsset, setUploadingAsset] = useState<boolean>(false);

  const loadInquiries = async () => {
    setLoading(true);
    try {
      const list = await adminListDirectInquiries(authToken);
      setInquiries(list);
      if (list.length > 0 && selectedId === null) {
        setSelectedId(list[0].id);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadInquiries();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!selectedSupplierSlug) return;
    fetchSupplierAssets(selectedSupplierSlug, selectedSupplierId).then(setSupplierAssets);
  }, [selectedSupplierSlug, selectedSupplierId]);

  const filteredInquiries = useMemo(() => {
    return inquiries.filter((inq) => {
      if (filterMode === 'ACTION_REQUIRED' && inq.status !== 'admin_action_required' && inq.supplier_has_contact === 1) {
        return false;
      }
      if (filterMode === 'SUPPLIER_ROUTED' && inq.routed_to_supplier !== 1) {
        return false;
      }
      if (filterMode === 'REPLIED' && inq.status !== 'replied') {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = `${inq.inquiry_ref} ${inq.supplier_name} ${inq.buyer_name} ${inq.buyer_company} ${inq.buyer_email} ${inq.product_name}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [inquiries, filterMode, searchQuery]);

  const selectedInquiry = useMemo(
    () => inquiries.find((i) => i.id === selectedId) || filteredInquiries[0] || null,
    [inquiries, filteredInquiries, selectedId]
  );

  const actionRequiredCount = useMemo(
    () => inquiries.filter((i) => i.status === 'admin_action_required' || i.supplier_has_contact === 0).length,
    [inquiries]
  );

  const handleExportCsv = () => {
    const header = [
      'Ref', 'Date', 'Supplier', 'Supplier Email', 'Has Contact',
      'Buyer Name', 'Buyer Email', 'Buyer Company', 'Country', 'Product',
      'Quantity', 'Incoterm', 'Port', 'Status',
    ];
    const rows = filteredInquiries.map((i) =>
      [
        i.inquiry_ref, i.created_at, i.supplier_name, i.supplier_email || 'MISSING',
        i.supplier_has_contact ? 'Yes' : 'No (Admin Fallback)', i.buyer_name,
        i.buyer_email, i.buyer_company, i.buyer_country, i.product_name,
        `${i.quantity} ${i.unit}`, i.incoterm, i.destination_port, i.status,
      ]
        .map((val) => `"${String(val || '').replace(/"/g, '""')}"`)
        .join(',')
    );
    const csv = [header.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `trade-heaven-direct-inquiries-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInquiry || !replyText.trim()) return;
    setActionMsg('');
    const res = await replyToDirectInquiry({
      role: 'admin',
      inquiryId: selectedInquiry.id,
      message: replyText.trim(),
      authToken,
    });
    if (res.success) {
      setReplyText('');
      setActionMsg(`Reply sent to ${selectedInquiry.buyer_email} and thread marked replied.`);
      await loadInquiries();
    }
  };

  const handleForwardToSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInquiry || !forwardEmail.trim()) return;
    setActionMsg('');
    const res = await adminForwardDirectInquiry({
      inquiryId: selectedInquiry.id,
      supplierEmail: forwardEmail.trim(),
      adminNote: forwardNote.trim(),
      authToken,
    });
    if (res.success) {
      setForwardNote('');
      setActionMsg(`Lead forwarded to ${forwardEmail.trim()} & status updated.`);
      await loadInquiries();
    } else if (res.message) {
      setActionMsg(res.message);
    }
  };

  const handleStatusChange = async (status: string) => {
    if (!selectedInquiry) return;
    await adminUpdateDirectInquiryStatus({
      inquiryId: selectedInquiry.id,
      status,
      authToken,
    });
    setActionMsg(`Status updated to ${status}`);
    await loadInquiries();
  };

  const handleUploadAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSupplierSlug || !assetFile || !assetTitle.trim()) return;
    setUploadingAsset(true);
    setActionMsg('');
    try {
      const res = await uploadSupplierTradeAsset({
        authToken,
        supplierId: selectedSupplierId,
        supplierSlug: selectedSupplierSlug,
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
        setActionMsg(`Uploaded "${res.asset?.title}" to /company/${selectedSupplierSlug}.`);
        const updated = await fetchSupplierAssets(selectedSupplierSlug, selectedSupplierId);
        setSupplierAssets(updated);
      } else {
        setActionMsg(res.message || 'Upload failed.');
      }
    } finally {
      setUploadingAsset(false);
    }
  };

  const handleDeleteAsset = async (id: number | string) => {
    await deleteSupplierTradeAsset(id, authToken);
    const updated = await fetchSupplierAssets(selectedSupplierSlug, selectedSupplierId);
    setSupplierAssets(updated);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200">
        <div>
          <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
            <MessagesSquare className="w-5 h-5 text-[#0F294D]" />
            <span>Direct Inquiries &amp; Catalogues Desk</span>
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Track every buyer inquiry submitted on `/company/{'{slug}'}` storefronts, intervene when suppliers have no email on file, and manage downloadable PDFs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveSubTab('INQUIRIES')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              activeSubTab === 'INQUIRIES'
                ? 'bg-[#0F294D] text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Buyer Inquiries ({inquiries.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('CATALOGUES')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              activeSubTab === 'CATALOGUES'
                ? 'bg-[#0F294D] text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Supplier Catalogues &amp; PDFs
          </button>
        </div>
      </div>

      {actionMsg && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{actionMsg}</span>
        </div>
      )}

      {activeSubTab === 'INQUIRIES' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200">
            <div className="flex flex-wrap items-center gap-2">
              {[
                { id: 'ALL' as const, label: `All (${inquiries.length})` },
                { id: 'ACTION_REQUIRED' as const, label: `Action Required (${actionRequiredCount})` },
                { id: 'SUPPLIER_ROUTED' as const, label: 'Routed to Supplier' },
                { id: 'REPLIED' as const, label: 'Replied' },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilterMode(f.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    filterMode === f.id
                      ? 'bg-[#0F294D] text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter ref, buyer, supplier..."
                  className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-300 text-xs text-slate-900 w-56"
                />
              </div>
              <button
                type="button"
                onClick={() => void loadInquiries()}
                className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 cursor-pointer"
                title="Refresh inquiries"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              </button>
              <button
                type="button"
                onClick={handleExportCsv}
                className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 overflow-hidden max-h-[680px] overflow-y-auto divide-y divide-slate-100">
              {filteredInquiries.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  No direct supplier inquiries matched the current filter.
                </div>
              ) : (
                filteredInquiries.map((inq) => {
                  const isMissingContact = inq.status === 'admin_action_required' || inq.supplier_has_contact === 0;
                  const active = selectedInquiry?.id === inq.id;
                  return (
                    <button
                      key={inq.id}
                      type="button"
                      onClick={() => setSelectedId(inq.id)}
                      className={`w-full text-left p-4 transition-colors cursor-pointer space-y-1.5 ${
                        active ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-black text-[#0F294D]">
                          {inq.inquiry_ref}
                        </span>
                        {isMissingContact ? (
                          <span className="px-2 py-0.5 rounded bg-red-100 text-red-800 text-[10px] font-extrabold inline-flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3" /> NO SUPPLIER EMAIL
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                            {inq.status}
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-extrabold text-slate-900 truncate">
                        {inq.supplier_name}
                      </div>
                      <div className="text-[11px] text-slate-600 truncate">
                        Buyer: {inq.buyer_name} ({inq.buyer_email})
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {inq.inquiry_type} · {inq.quantity} {inq.unit} · {inq.incoterm}
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              {selectedInquiry ? (
                <>
                  <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-200">
                    <div>
                      <div className="text-xs font-mono font-black text-blue-700">
                        {selectedInquiry.inquiry_ref}
                      </div>
                      <h3 className="text-base font-black text-slate-900">
                        {selectedInquiry.supplier_name}
                      </h3>
                      <div className="text-xs text-slate-600 mt-0.5">
                        From: <strong>{selectedInquiry.buyer_name}</strong> ({selectedInquiry.buyer_company || 'Commercial Buyer'}) · {selectedInquiry.buyer_email}
                      </div>
                    </div>
                    <select
                      value={selectedInquiry.status}
                      onChange={(e) => void handleStatusChange(e.target.value)}
                      className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-900"
                    >
                      <option value="new">New</option>
                      <option value="admin_action_required">Admin Action Required</option>
                      <option value="forwarded_to_supplier">Forwarded to Supplier</option>
                      <option value="replied">Replied</option>
                      <option value="closed">Closed</option>
                    </select>
                  </div>

                  {selectedInquiry.supplier_has_contact === 0 && (
                    <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-900 font-bold flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                      <span>
                        NO SUPPLIER CONTACT ON FILE — Trade Heaven Admin fallback handling required. Reply directly to buyer below or forward to a newly verified supplier contact.
                      </span>
                    </div>
                  )}

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs bg-slate-50 p-3 rounded-xl border border-slate-200">
                    <div>
                      <div className="text-[10px] text-slate-500 uppercase font-bold">Requirement</div>
                      <div className="font-bold text-slate-900 truncate">{selectedInquiry.inquiry_type}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-500 uppercase font-bold">Volume</div>
                      <div className="font-bold text-slate-900">{selectedInquiry.quantity} {selectedInquiry.unit}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-500 uppercase font-bold">Terms</div>
                      <div className="font-bold text-slate-900">{selectedInquiry.incoterm}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-500 uppercase font-bold">Port</div>
                      <div className="font-bold text-slate-900 truncate">{selectedInquiry.destination_port || 'TBD'}</div>
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 whitespace-pre-wrap">
                    {selectedInquiry.message}
                  </div>

                  {selectedInquiry.buyer_attachment_url && (
                    <a
                      href={selectedInquiry.buyer_attachment_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-700 hover:underline"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>View Buyer Attachment: {selectedInquiry.buyer_attachment_name || 'Spec Sheet'}</span>
                    </a>
                  )}

                  {selectedInquiry.messages && selectedInquiry.messages.length > 0 && (
                    <div className="space-y-2 pt-2">
                      <div className="text-xs font-bold text-slate-700">Conversation History</div>
                      {selectedInquiry.messages.map((m) => (
                        <div key={m.id} className="p-3 rounded-xl bg-blue-50/50 border border-blue-100 text-xs space-y-1">
                          <div className="font-bold text-slate-900">
                            {m.sender_name} ({m.sender_role}) · <span className="text-slate-500 font-normal">{m.created_at}</span>
                          </div>
                          <div className="text-slate-700 whitespace-pre-wrap">{m.message_body}</div>
                        </div>
                      ))}
                    </div>
                  )}

                  <form onSubmit={handleSendReply} className="space-y-2 pt-2 border-t border-slate-200">
                    <label className="block text-xs font-extrabold text-slate-800">
                      Reply Directly to Buyer ({selectedInquiry.buyer_email})
                    </label>
                    <textarea
                      rows={3}
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Write Trade Heaven Concierge response or attach sourcing terms..."
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-900"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-[#0F294D] hover:bg-blue-900 text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Send Admin Reply</span>
                    </button>
                  </form>

                  <form onSubmit={handleForwardToSupplier} className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 space-y-2">
                    <div className="text-xs font-extrabold text-amber-950 flex items-center gap-1.5">
                      <Mail className="w-4 h-4 text-amber-700" />
                      <span>1-Click Forward Lead to Verified Supplier Contact</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="email"
                        required
                        value={forwardEmail}
                        onChange={(e) => setForwardEmail(e.target.value)}
                        placeholder="supplier@company.com"
                        className="px-3 py-2 rounded-xl border border-amber-300 bg-white text-xs text-slate-900"
                      />
                      <input
                        type="text"
                        value={forwardNote}
                        onChange={(e) => setForwardNote(e.target.value)}
                        placeholder="Optional note for supplier"
                        className="px-3 py-2 rounded-xl border border-amber-300 bg-white text-xs text-slate-900"
                      />
                    </div>
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs cursor-pointer"
                    >
                      Forward Lead to Supplier
                    </button>
                  </form>
                </>
              ) : (
                <div className="p-8 text-center text-xs text-slate-500">
                  Select an inquiry from the list to review buyer specifications, reply, or forward.
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form onSubmit={handleUploadAsset} className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 space-y-3.5">
            <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
              <Upload className="w-4 h-4 text-[#0F294D]" />
              <span>Upload Supplier Catalogue, Procedure PDF or Photo</span>
            </h3>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Target Supplier Storefront</label>
              <select
                value={selectedSupplierId}
                onChange={(e) => setSelectedSupplierId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-900"
              >
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.companyName} ({c.country})
                  </option>
                ))}
              </select>
              <div className="text-[10px] font-mono text-slate-500 mt-1">
                Target page: /company/{selectedSupplierSlug}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Asset Category</label>
              <select
                value={assetType}
                onChange={(e) => setAssetType(e.target.value as SupplierAssetType)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-900"
              >
                <option value="catalogue">Official Product Catalogue PDF</option>
                <option value="procedure">Sourcing / Export Procedure PDF</option>
                <option value="certification">Quality &amp; Inspection Certificate PDF</option>
                <option value="product_image">Verified Product / Facility Photo</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Document Title *</label>
              <input
                type="text"
                required
                value={assetTitle}
                onChange={(e) => setAssetTitle(e.target.value)}
                placeholder="e.g. 2026 Export Product Catalogue & Price Matrix"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-900"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Summary Note</label>
              <input
                type="text"
                value={assetDesc}
                onChange={(e) => setAssetDesc(e.target.value)}
                placeholder="Includes grades, MOQ, FOB/CIF packaging & inspection spec"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-900"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                File ({assetType === 'product_image' ? 'WebP / JPG / PNG' : 'PDF up to 20MB'}) *
              </label>
              <input
                type="file"
                required
                accept={assetType === 'product_image' ? 'image/webp,image/jpeg,image/png' : '.pdf,application/pdf'}
                onChange={(e) => setAssetFile(e.target.files?.[0] || null)}
                className="w-full text-xs text-slate-700"
              />
            </div>

            <button
              type="submit"
              disabled={uploadingAsset}
              className="w-full py-2.5 rounded-xl bg-[#0F294D] hover:bg-blue-900 disabled:opacity-60 text-white font-bold text-xs cursor-pointer"
            >
              {uploadingAsset ? 'Uploading to Supplier Storefront...' : 'Publish Asset to Storefront'}
            </button>
          </form>

          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <Building2 className="w-4 h-4 text-blue-600" />
                <span>Published Assets for {selectedCompanyObj?.companyName}</span>
              </h3>
              <span className="text-xs font-bold text-slate-500">{supplierAssets.length} files</span>
            </div>

            {supplierAssets.length === 0 ? (
              <div className="p-8 rounded-xl bg-slate-50 border border-slate-200 text-center text-xs text-slate-500">
                No custom PDFs uploaded yet for this supplier. Use the form on the left to upload their catalogue or sourcing procedure PDF.
              </div>
            ) : (
              <div className="space-y-2.5">
                {supplierAssets.map((a) => (
                  <div
                    key={String(a.id)}
                    className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-200 bg-slate-50"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-slate-900 truncate">{a.title}</div>
                      <div className="text-[11px] text-slate-500 uppercase font-semibold">
                        {a.asset_type} · {a.file_name}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <a
                        href={a.file_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-bold text-blue-700"
                      >
                        Open
                      </a>
                      <button
                        type="button"
                        onClick={() => void handleDeleteAsset(a.id)}
                        className="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 cursor-pointer"
                        title="Remove asset"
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
      )}
    </div>
  );
};
