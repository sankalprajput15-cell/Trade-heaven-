import React, { useState, useRef } from 'react';
import {
  FileText,
  Upload,
  X,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Trash2,
  ShieldCheck,
  Phone,
  Mail,
  Building2,
  Globe2,
  Plus
} from 'lucide-react';
import { RfqRequirement } from '../../types';
import { CountryFlag } from '../common/CountryFlag';

export interface ExtractedRealLeadDraft {
  id: string;
  productName: string;
  category: string;
  targetQuantity: number;
  quantityUnit: string;
  targetPriceUsd: number;
  preferredIncoterm: string;
  destinationPort: string;
  paymentTerms: string;
  detailedRequirements: string;
  buyerName: string;
  buyerCompany: string;
  buyerCountry: string;
  buyerEmail: string;
  buyerPhone: string;
  buyerAddress?: string;
  rawPhoneRejected?: string;
  sourceFileName?: string;
}

interface RealPdfBuyLeadsImporterModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImported?: (savedRfqs: RfqRequirement[]) => void;
}

export const RealPdfBuyLeadsImporterModal: React.FC<RealPdfBuyLeadsImporterModalProps> = ({
  isOpen,
  onClose,
  onImported
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [isExtracting, setIsExtracting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [draftLeads, setDraftLeads] = useState<ExtractedRealLeadDraft[]>([]);
  const [rejectedPhoneCount, setRejectedPhoneCount] = useState<number>(0);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).filter(f =>
      /\.(pdf|csv|txt)$/i.test(f.name)
    );
    if (files.length === 0) {
      setErrorMsg('Please select one or more PDF, CSV, or TXT files containing real buyer data.');
      return;
    }
    setErrorMsg(null);
    setSuccessMsg(null);
    setSelectedFiles(prev => {
      const names = new Set(prev.map(p => p.name));
      return [...prev, ...files.filter(f => !names.has(f.name))];
    });
  };

  const handleRemoveFile = (name: string) => {
    setSelectedFiles(prev => prev.filter(f => f.name !== name));
  };

  const handleExtractFiles = async () => {
    if (selectedFiles.length === 0) {
      setErrorMsg('Select at least one PDF or CSV file first.');
      return;
    }
    setIsExtracting(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const allExtracted: ExtractedRealLeadDraft[] = [];
      let totalRejectedPhones = 0;

      for (const file of selectedFiles) {
        const formData = new FormData();
        formData.append('file', file);

        const adminTok = typeof window !== 'undefined' ? String(window.localStorage.getItem('th_session_jwt_token') || '').trim() : '';
        const res = await fetch('/api/v1/admin/rfqs/extract-pdf', {
          method: 'POST',
          headers: adminTok ? { Authorization: `Bearer ${adminTok}` } : undefined,
          body: formData
        });
        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.success) {
          throw new Error(data?.message || `Failed to extract leads from ${file.name}`);
        }
        if (Array.isArray(data.leads)) {
          allExtracted.push(...data.leads);
        }
        totalRejectedPhones += Number(data.rejectedPhoneCount || 0);
      }

      setDraftLeads(allExtracted);
      setRejectedPhoneCount(totalRejectedPhones);

      if (allExtracted.length === 0) {
        setErrorMsg('No real buy-lead records were found in the uploaded file(s). Please check the file contents.');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Error extracting real buy leads from uploaded file.');
    } finally {
      setIsExtracting(false);
    }
  };

  const handleUpdateDraft = (index: number, field: keyof ExtractedRealLeadDraft, value: any) => {
    setDraftLeads(prev =>
      prev.map((item, idx) => (idx === index ? { ...item, [field]: value } : item))
    );
  };

  const handleRemoveDraft = (index: number) => {
    setDraftLeads(prev => prev.filter((_, idx) => idx !== index));
  };

  const handleSaveLeads = async () => {
    if (draftLeads.length === 0) return;
    setIsSaving(true);
    setErrorMsg(null);
    try {
      const adminTok = typeof window !== 'undefined' ? String(window.localStorage.getItem('th_session_jwt_token') || '').trim() : '';
      const res = await fetch('/api/v1/admin/rfqs/save-imported', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(adminTok ? { Authorization: `Bearer ${adminTok}` } : {})
        },
        body: JSON.stringify({ leads: draftLeads })
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        throw new Error(data?.message || 'Failed to save imported real buy leads.');
      }

      const savedCount = Number(data.savedCount || draftLeads.length);
      setSuccessMsg(`Saved ${savedCount} verified real buy lead${savedCount === 1 ? '' : 's'} to live Buy Leads (zero fake contacts).`);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('tradeheaven_rfq_created'));
      }
      if (onImported && Array.isArray(data.rfqs)) {
        onImported(data.rfqs);
      }
      setDraftLeads([]);
      setSelectedFiles([]);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to persist real buy leads.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[120] bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center">
              <FileText className="w-5 h-5 text-emerald-300" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black tracking-tight">
                Upload Real Buy Leads (PDF / CSV)
              </h2>
              <p className="text-xs text-slate-300">
                100% Original Data Only — Extracts exact contacts printed in your files and validates country calling codes. Never invents fake numbers or emails.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
            aria-label="Close importer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {/* Zero Fake Data Policy Banner */}
          <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-start gap-3 text-xs text-emerald-950">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <strong className="font-black">Strict Authentic Contact Guarantee:</strong> Only phone numbers and emails explicitly written in your uploaded PDF/CSV are imported. Every phone number is checked against the buyer&apos;s country dialing code—missing or unverified contacts stay blank rather than generating fake data.
            </div>
          </div>

          {/* File Upload Dropzone */}
          <div className="border-2 border-dashed border-slate-300 hover:border-blue-500 rounded-2xl p-6 text-center bg-slate-50/70 transition-colors">
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.csv,.txt"
              multiple
              onChange={handleFileChange}
              className="hidden"
            />
            <Upload className="w-8 h-8 text-blue-600 mx-auto mb-2" />
            <div className="text-sm font-bold text-slate-900">
              Select Real Buyer PDF, CSV, or Text Files
            </div>
            <p className="text-xs text-slate-500 mt-1 mb-4">
              Upload one or multiple PDF buyer lists (up to 15 MB each). Every extracted contact will be previewed before publishing.
            </p>
            <div className="flex items-center justify-center gap-3 flex-wrap">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-4 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-slate-900 border border-slate-300 font-bold text-xs inline-flex items-center gap-2 cursor-pointer shadow-2xs"
              >
                <Plus className="w-4 h-4 text-blue-600" />
                <span>Choose PDF / CSV Files</span>
              </button>

              {selectedFiles.length > 0 && (
                <button
                  type="button"
                  disabled={isExtracting}
                  onClick={handleExtractFiles}
                  className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-bold text-xs inline-flex items-center gap-2 cursor-pointer shadow-sm"
                >
                  {isExtracting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Extracting Authentic Records...</span>
                    </>
                  ) : (
                    <>
                      <FileText className="w-4 h-4" />
                      <span>Extract Real Buy Leads ({selectedFiles.length} {selectedFiles.length === 1 ? 'File' : 'Files'})</span>
                    </>
                  )}
                </button>
              )}
            </div>

            {selectedFiles.length > 0 && (
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                {selectedFiles.map(file => (
                  <span
                    key={file.name}
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-800 shadow-2xs"
                  >
                    <FileText className="w-3.5 h-3.5 text-rose-600" />
                    <span className="max-w-[220px] truncate">{file.name}</span>
                    <span className="text-[10px] text-slate-400 font-mono">
                      {(file.size / 1024).toFixed(0)} KB
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveFile(file.name)}
                      className="text-slate-400 hover:text-rose-600 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {errorMsg && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-800 font-semibold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Extracted Leads Preview & Verification Table */}
          {draftLeads.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h3 className="text-sm font-black text-slate-900">
                  Review Extracted Real Buy Leads ({draftLeads.length})
                </h3>
                {rejectedPhoneCount > 0 && (
                  <span className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg">
                    {rejectedPhoneCount} unverified/mismatched phone(s) cleared automatically
                  </span>
                )}
              </div>

              <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
                {draftLeads.map((lead, idx) => (
                  <div
                    key={lead.id}
                    className="p-3.5 rounded-2xl border border-slate-200 bg-white shadow-2xs space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <div>
                          <label className="text-[10px] font-bold uppercase text-slate-400">Product / Requirement</label>
                          <input
                            type="text"
                            value={lead.productName}
                            onChange={e => handleUpdateDraft(idx, 'productName', e.target.value)}
                            className="w-full mt-0.5 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-900"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold uppercase text-slate-400 flex items-center gap-1">
                            <Building2 className="w-3 h-3" /> Buyer Company &amp; Name
                          </label>
                          <input
                            type="text"
                            value={lead.buyerCompany}
                            onChange={e => handleUpdateDraft(idx, 'buyerCompany', e.target.value)}
                            className="w-full mt-0.5 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-800"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold uppercase text-slate-400 flex items-center gap-1">
                            <Globe2 className="w-3 h-3" /> Country
                          </label>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <CountryFlag country={lead.buyerCountry} size="sm" />
                            <input
                              type="text"
                              value={lead.buyerCountry}
                              onChange={e => handleUpdateDraft(idx, 'buyerCountry', e.target.value)}
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-800"
                            />
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveDraft(idx)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                        title="Remove lead"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 border-t border-slate-100">
                      <div>
                        <label className="text-[10px] font-bold uppercase text-slate-400 flex items-center gap-1">
                          <Phone className="w-3 h-3" /> Verified Phone (Exact from PDF)
                        </label>
                        <input
                          type="text"
                          value={lead.buyerPhone}
                          placeholder="Not in PDF (left blank)"
                          onChange={e => handleUpdateDraft(idx, 'buyerPhone', e.target.value)}
                          className={`w-full mt-0.5 px-2.5 py-1.5 rounded-lg border text-xs font-mono ${
                            lead.buyerPhone
                              ? 'border-emerald-300 bg-emerald-50/40 text-emerald-950 font-semibold'
                              : 'border-slate-200 bg-slate-50 text-slate-500'
                          }`}
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold uppercase text-slate-400 flex items-center gap-1">
                          <Mail className="w-3 h-3" /> Verified Email (Exact from PDF)
                        </label>
                        <input
                          type="text"
                          value={lead.buyerEmail}
                          placeholder="Not in PDF (left blank)"
                          onChange={e => handleUpdateDraft(idx, 'buyerEmail', e.target.value)}
                          className={`w-full mt-0.5 px-2.5 py-1.5 rounded-lg border text-xs font-mono ${
                            lead.buyerEmail
                              ? 'border-emerald-300 bg-emerald-50/40 text-emerald-950 font-semibold'
                              : 'border-slate-200 bg-slate-50 text-slate-500'
                          }`}
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold uppercase text-slate-400">Quantity &amp; Destination Port</label>
                        <div className="mt-0.5 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 truncate">
                          {lead.targetQuantity?.toLocaleString()} {lead.quantityUnit} • {lead.destinationPort || lead.buyerCountry}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
          <div className="text-xs text-slate-500">
            {draftLeads.length > 0
              ? `${draftLeads.length} real buy leads ready to publish`
              : 'Upload PDF or CSV files containing real buyer contacts'}
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 font-bold text-xs cursor-pointer"
            >
              Close
            </button>
            {draftLeads.length > 0 && (
              <button
                type="button"
                disabled={isSaving}
                onClick={handleSaveLeads}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-black text-xs inline-flex items-center gap-2 cursor-pointer shadow-sm"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Saving Real Leads...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Publish {draftLeads.length} Verified Real Buy Leads</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
