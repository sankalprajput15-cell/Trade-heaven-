import React, { useState, useEffect, useMemo } from 'react';
import {
  MessageSquare,
  Send,
  FileText,
  ShieldCheck,
  Building2,
  Download,
  Paperclip,
  CheckCircle2,
  Phone,
  Mail,
  Clock,
  Lock,
  ExternalLink,
  X,
  ChevronRight,
  Package,
  MapPin,
  Globe,
} from 'lucide-react';
import { Product } from '../../types';
import { generateCompanySlug, getCompanyPath } from '../../utils/companySeo';
import { resolveCommodityUnitSpec } from '../../utils/commodityUnits';
import {
  SupplierTradeAsset,
  SubmitDirectInquiryResult,
  fetchSupplierAssets,
  submitDirectInquiry,
  isValidTradeEmail,
} from '../../services/directInquiryService';

export interface SupplierDirectDeskWidgetProps {
  mode: 'standing' | 'drawer';
  company: {
    id: string;
    slug?: string;
    companyName: string;
    country?: string;
    city?: string;
    primaryCategory?: string;
    contactEmail?: string;
    isContactMasked?: boolean;
    hasSupplierEmail?: boolean;
  };
  supplierProducts?: Product[];
  preselectedProduct?: Product | null;
  initialActionType?: 'Quote Request' | 'Product Catalogue PDF' | 'Sourcing Procedures PDF' | 'MOQ & Incoterms';
  initialOpen?: boolean;
  onClose?: () => void;
  onNavigateCompanyPage?: (companyId: string, slug: string) => void;
}

const LEAD_STORAGE_KEY = 'th_buyer_gate_profile_v1';
const PROMPT_SESSION_PREFIX = 'th_desk_prompt_shown_';

const INQUIRY_ACTION_CHIPS: Array<{
  id: 'Quote Request' | 'Product Catalogue PDF' | 'Sourcing Procedures PDF' | 'MOQ & Incoterms';
  label: string;
  desc: string;
}> = [
  { id: 'Quote Request', label: 'Request Wholesale Quote (FOB / CIF)', desc: 'Direct proforma pricing & lead time' },
  { id: 'Product Catalogue PDF', label: 'Download Product Catalogue PDF', desc: 'Specifications, grades & packaging brochure' },
  { id: 'Sourcing Procedures PDF', label: 'Get Official Sourcing Procedures PDF', desc: 'SCO, ICPO, SGS inspection & settlement terms' },
  { id: 'MOQ & Incoterms', label: 'Verify MOQ, Stock & Inspection', desc: 'Minimum volume & load port readiness' },
];

export const SupplierDirectDeskWidget: React.FC<SupplierDirectDeskWidgetProps> = ({
  mode,
  company,
  supplierProducts = [],
  preselectedProduct = null,
  initialActionType = 'Quote Request',
  initialOpen = false,
  onClose,
  onNavigateCompanyPage,
}) => {
  const companySlug = useMemo(
    () => company.slug || generateCompanySlug(company.companyName || company.id),
    [company.slug, company.companyName, company.id]
  );
  const companyPageHref = useMemo(
    () => getCompanyPath({ id: company.id, slug: companySlug, companyName: company.companyName }),
    [company.id, companySlug, company.companyName]
  );

  const hasVerifiedSupplierEmail = useMemo(() => {
    if (typeof company.hasSupplierEmail === 'boolean') return company.hasSupplierEmail;
    return !company.isContactMasked && isValidTradeEmail(company.contactEmail);
  }, [company.hasSupplierEmail, company.isContactMasked, company.contactEmail]);

  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(mode === 'drawer' || initialOpen);
  const [showProactivePrompt, setShowProactivePrompt] = useState<boolean>(false);

  const [step, setStep] = useState<1 | 2 | 3>(preselectedProduct ? 2 : 1);
  const [inquiryType, setInquiryType] = useState<string>(initialActionType);
  const [selectedProductId, setSelectedProductId] = useState<string>(preselectedProduct?.id || '');
  const [selectedProductTitle, setSelectedProductTitle] = useState<string>(
    preselectedProduct?.title || supplierProducts[0]?.title || ''
  );

  const activeProduct = useMemo(() => {
    if (preselectedProduct) return preselectedProduct;
    if (selectedProductId) {
      const found = supplierProducts.find((p) => p.id === selectedProductId);
      if (found) return found;
    }
    return supplierProducts[0] || null;
  }, [preselectedProduct, selectedProductId, supplierProducts]);

  const commoditySpec = useMemo(() => {
    const title = activeProduct?.title || selectedProductTitle || company.primaryCategory || company.companyName;
    const cat = activeProduct?.category || company.primaryCategory || '';
    return resolveCommodityUnitSpec({ title, category: cat });
  }, [activeProduct, selectedProductTitle, company.primaryCategory, company.companyName]);

  const [quantity, setQuantity] = useState<string>(() => {
    if (activeProduct?.moq && activeProduct.moq > 0) return String(activeProduct.moq);
    return String(commoditySpec.moqMin || 500);
  });
  const [unit, setUnit] = useState<string>(() => activeProduct?.moqUnit || activeProduct?.unit || commoditySpec.unit || 'Metric Tons');
  const [incoterm, setIncoterm] = useState<string>('CIF');
  const [destinationPort, setDestinationPort] = useState<string>('');
  const [message, setMessage] = useState<string>(() =>
    preselectedProduct
      ? `Requesting direct export quotation and full product specifications for ${preselectedProduct.title}. Please confirm current FOB/CIF availability, MOQ, and SGS inspection schedule.`
      : `Requesting direct supplier quotation, official product catalogue, and export transaction procedures from ${company.companyName}.`
  );

  const [buyerName, setBuyerName] = useState<string>('');
  const [buyerEmail, setBuyerEmail] = useState<string>('');
  const [buyerPhone, setBuyerPhone] = useState<string>('');
  const [buyerCompany, setBuyerCompany] = useState<string>('');
  const [buyerCountry, setBuyerCountry] = useState<string>('');
  const [attachment, setAttachment] = useState<File | null>(null);
  const [honeypot, setHoneypot] = useState<string>('');

  const [isUnlocked, setIsUnlocked] = useState<boolean>(false);
  const [assets, setAssets] = useState<SupplierTradeAsset[]>([]);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [submitResult, setSubmitResult] = useState<SubmitDirectInquiryResult | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const saved = localStorage.getItem(LEAD_STORAGE_KEY);
      if (saved) {
        const p = JSON.parse(saved);
        if (p?.buyerName) setBuyerName(p.buyerName);
        if (p?.buyerEmail) setBuyerEmail(p.buyerEmail);
        if (p?.buyerPhone) setBuyerPhone(p.buyerPhone);
        if (p?.buyerCompany) setBuyerCompany(p.buyerCompany);
        if (p?.buyerCountry) setBuyerCountry(p.buyerCountry);
        if (p?.buyerEmail && isValidTradeEmail(p.buyerEmail)) {
          setIsUnlocked(true);
        }
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetchSupplierAssets(companySlug, company.id).then((list) => {
      if (active) setAssets(list);
    });
    return () => {
      active = false;
    };
  }, [companySlug, company.id]);

  useEffect(() => {
    if (mode !== 'standing' || isDrawerOpen) return;
    if (typeof window === 'undefined') return;
    const key = `${PROMPT_SESSION_PREFIX}${companySlug}`;
    if (sessionStorage.getItem(key) === '1') return;
    const timer = window.setTimeout(() => {
      setShowProactivePrompt(true);
      try {
        sessionStorage.setItem(key, '1');
      } catch {
        // ignore
      }
    }, 2500);
    return () => window.clearTimeout(timer);
  }, [mode, companySlug, isDrawerOpen]);

  useEffect(() => {
    if (activeProduct) {
      setUnit(activeProduct.moqUnit || activeProduct.unit || commoditySpec.unit || 'Metric Tons');
      if (activeProduct.moq && activeProduct.moq > 0) {
        setQuantity(String(activeProduct.moq));
      } else if (commoditySpec.moqMin) {
        setQuantity(String(commoditySpec.moqMin));
      }
    }
  }, [activeProduct, commoditySpec]);

  const handleClose = () => {
    setIsDrawerOpen(false);
    setShowProactivePrompt(false);
    if (onClose) onClose();
  };

  const handleQuickActionChip = (chipId: typeof INQUIRY_ACTION_CHIPS[number]['id']) => {
    setInquiryType(chipId);
    if (chipId === 'Product Catalogue PDF') {
      setMessage(`Please provide your official downloadable product catalogue PDF, specification sheets, and export packaging options.`);
    } else if (chipId === 'Sourcing Procedures PDF') {
      setMessage(`Please share your official export transaction procedures PDF (SCO, ICPO/LOI requirements, SGS inspection & payment terms).`);
    } else if (chipId === 'MOQ & Incoterms') {
      setMessage(`Confirming MOQ (${quantity} ${unit}), available ${incoterm} load ports, and current inspection schedule.`);
    }
    setStep(2);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanName = buyerName.trim();
    const cleanEmail = buyerEmail.trim();
    const cleanMsg = message.trim();

    if (!cleanName) {
      setErrorMsg('Please enter your full name or procurement contact name.');
      setStep(3);
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Please enter a valid business email address to receive the supplier response and unlock documents.');
      setStep(3);
      return;
    }
    if (!cleanMsg) {
      setErrorMsg('Please describe your requirement or document request.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await submitDirectInquiry({
        supplierId: company.id,
        supplierSlug: companySlug,
        supplierName: company.companyName,
        buyerName: cleanName,
        buyerEmail: cleanEmail,
        buyerPhone: buyerPhone.trim(),
        buyerCompany: buyerCompany.trim(),
        buyerCountry: buyerCountry.trim() || 'Global',
        productId: activeProduct?.id || '',
        productName: activeProduct?.title || selectedProductTitle || '',
        inquiryType,
        quantity: quantity.trim(),
        unit: unit.trim(),
        incoterm,
        destinationPort: destinationPort.trim(),
        message: cleanMsg,
        sourcePageUrl: typeof window !== 'undefined' ? window.location.href : '',
        attachment,
        companyFaxUrl: honeypot,
      });

      if (!res.success) {
        setErrorMsg(res.message || 'Unable to submit inquiry. Please verify your email and try again.');
        setIsSubmitting(false);
        return;
      }

      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(
            LEAD_STORAGE_KEY,
            JSON.stringify({
              buyerName: cleanName,
              buyerEmail: cleanEmail,
              buyerPhone: buyerPhone.trim(),
              buyerCompany: buyerCompany.trim(),
              buyerCountry: buyerCountry.trim(),
            })
          );
        } catch {
          // ignore
        }
      }

      setIsUnlocked(true);
      if (Array.isArray(res.unlocked_assets) && res.unlocked_assets.length > 0) {
        setAssets(res.unlocked_assets);
      }
      setSubmitResult(res);
    } finally {
      setIsSubmitting(false);
    }
  };

  const docAssets = useMemo(
    () => assets.filter((a) => a.asset_type !== 'product_image'),
    [assets]
  );

  return (
    <>
      {mode === 'standing' && !isDrawerOpen && (
        <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-[60] flex flex-col items-end gap-2.5 max-w-[calc(100vw-2rem)]">
          {showProactivePrompt && (
            <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl p-3.5 w-80 max-w-full animate-fadeIn">
              <div className="flex items-start justify-between gap-2 mb-1.5">
                <div className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-lg bg-[#0F294D] text-white flex items-center justify-center shrink-0">
                    <Building2 className="w-3.5 h-3.5" />
                  </span>
                  <div>
                    <div className="text-[11px] font-extrabold text-[#0F294D]">
                      Supplier Direct Desk
                    </div>
                    <div className="text-[10px] text-emerald-700 font-semibold flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block" />
                      Active &amp; Admin Monitored
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowProactivePrompt(false)}
                  className="p-1 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
                  aria-label="Dismiss direct desk prompt"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="text-xs text-slate-700 leading-relaxed mb-2.5">
                Direct trade inquiry &amp; downloadable catalogue desk for{' '}
                <strong className="text-slate-900">{company.companyName}</strong>. Request wholesale pricing or official sourcing procedures.
              </p>
              <button
                type="button"
                onClick={() => {
                  setShowProactivePrompt(false);
                  setIsDrawerOpen(true);
                }}
                className="w-full py-2 px-3 rounded-xl bg-[#0F294D] hover:bg-blue-900 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Open Direct Trade Desk</span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              setShowProactivePrompt(false);
              setIsDrawerOpen(true);
            }}
            className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-[#0F294D] hover:bg-blue-950 text-white shadow-2xl border border-blue-800/60 transition-all cursor-pointer group"
          >
            <span className="relative w-9 h-9 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center shrink-0 shadow-xs">
              <MessageSquare className="w-4.5 h-4.5" />
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-[#0F294D]" />
            </span>
            <div className="text-left leading-tight pr-1">
              <div className="text-xs font-black tracking-tight flex items-center gap-1.5">
                <span>Direct Supplier Desk</span>
              </div>
              <div className="text-[10px] text-blue-200 font-medium truncate max-w-[190px]">
                {company.companyName}
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-blue-200 group-hover:translate-x-0.5 transition-transform" />
          </button>
        </div>
      )}

      {isDrawerOpen && (
        <div
          className="fixed inset-0 z-[70] bg-slate-950/60 backdrop-blur-[2px] flex justify-end"
          onClick={handleClose}
        >
          <aside
            className="w-full max-w-lg bg-white h-full shadow-2xl flex flex-col border-l border-slate-200 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
            aria-label={`Trade Heaven Direct Trade Desk for ${company.companyName}`}
          >
            <div className="bg-[#0F294D] text-white px-5 py-4 flex items-start justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-[10px] uppercase tracking-wider text-amber-300 font-bold mb-1">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Trade Heaven Direct Trade Desk</span>
                </div>
                <h2 className="text-base font-black text-white truncate">
                  {company.companyName}
                </h2>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-blue-100 mt-1">
                  {(company.city || company.country) && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-amber-400" />
                      {[company.city, company.country].filter(Boolean).join(', ')}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 text-emerald-300 font-semibold">
                    <Clock className="w-3 h-3" />
                    {hasVerifiedSupplierEmail ? 'Direct Supplier + Admin Concierge' : 'Trade Heaven Admin Concierge Priority'}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={handleClose}
                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer shrink-0"
                aria-label="Close Direct Trade Desk"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-slate-50 border-b border-slate-200 px-5 py-2.5 flex items-center justify-between gap-2 shrink-0 text-xs">
              <div className="flex items-center gap-1.5 text-slate-600 font-semibold">
                <Globe className="w-3.5 h-3.5 text-blue-600" />
                <span>Every inquiry is logged &amp; tracked</span>
              </div>
              <a
                href={companyPageHref}
                onClick={(e) => {
                  if (onNavigateCompanyPage && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                    e.preventDefault();
                    handleClose();
                    onNavigateCompanyPage(company.id, companySlug);
                  }
                }}
                className="inline-flex items-center gap-1 text-[#0F294D] hover:text-blue-700 font-extrabold transition-colors"
              >
                <span>Open Full Company Page</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {submitResult?.success ? (
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-2.5">
                    <div className="flex items-center gap-2.5">
                      <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
                      <div>
                        <div className="text-xs font-extrabold uppercase tracking-wider text-emerald-800">
                          Direct Inquiry Ticket Logged
                        </div>
                        <div className="text-lg font-black text-slate-900 font-mono">
                          {submitResult.inquiry_ref}
                        </div>
                      </div>
                    </div>
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-emerald-200 text-[11px] font-bold text-emerald-800">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                      <span>
                        {submitResult.routing_label ||
                          (submitResult.routed_to_supplier
                            ? 'Delivered Directly to Supplier & Trade Heaven Concierge Desk'
                            : 'Routed to Trade Heaven Concierge Desk for Priority Handling')}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 leading-relaxed">
                      A confirmation receipt has been dispatched to <strong>{buyerEmail}</strong>. Our trade desk monitors supplier responsiveness and provides verification support if needed.
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                        <FileText className="w-4 h-4 text-blue-600" />
                        <span>Catalogues &amp; Sourcing Procedures Unlocked</span>
                      </h3>
                      <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded">
                        Verified Access
                      </span>
                    </div>

                    {docAssets.length > 0 ? (
                      <div className="space-y-2">
                        {docAssets.map((doc) => (
                          <a
                            key={String(doc.id)}
                            href={doc.file_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            download={doc.file_name}
                            className="flex items-center justify-between gap-3 p-3 rounded-xl bg-white border border-slate-200 hover:border-blue-400 transition-colors"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-slate-900 truncate">{doc.title}</div>
                              <div className="text-[10px] text-slate-500 uppercase font-semibold">
                                {doc.asset_type} · {doc.file_name}
                              </div>
                            </div>
                            <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0F294D] text-white text-[11px] font-bold shrink-0">
                              <Download className="w-3.5 h-3.5" />
                              <span>PDF</span>
                            </span>
                          </a>
                        ))}
                      </div>
                    ) : (
                      <div className="p-3.5 rounded-xl bg-white border border-slate-200 space-y-2 text-xs text-slate-700">
                        <div className="font-extrabold text-slate-900">
                          Trade Heaven Standard Sourcing &amp; Inspection Procedure
                        </div>
                        <ol className="list-decimal list-inside space-y-1 text-[11px] text-slate-600">
                          <li>Buyer issues ICPO / LOI &amp; destination port readiness.</li>
                          <li>Supplier issues FCO / Proforma Invoice &amp; Product Certificate of Analysis (CoA).</li>
                          <li>Independent SGS / Intertek quality &amp; quantity inspection at load terminal.</li>
                          <li>Settlement via L/C at sight, SBLC, or Trade Heaven Escrow milestone release.</li>
                        </ol>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setSubmitResult(null);
                      setStep(1);
                    }}
                    className="w-full py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-bold text-xs cursor-pointer"
                  >
                    Send Another Inquiry or Product Request
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="hidden" aria-hidden="true">
                    <label>
                      Company Fax URL
                      <input
                        type="text"
                        tabIndex={-1}
                        autoComplete="off"
                        value={honeypot}
                        onChange={(e) => setHoneypot(e.target.value)}
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      { n: 1 as const, label: '1. Intent' },
                      { n: 2 as const, label: '2. Volume & Specs' },
                      { n: 3 as const, label: '3. Business Contact' },
                    ].map((s) => (
                      <button
                        key={s.n}
                        type="button"
                        onClick={() => setStep(s.n)}
                        className={`py-2 px-2 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer ${
                          step === s.n
                            ? 'bg-[#0F294D] text-white border-[#0F294D]'
                            : step > s.n
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-slate-50 text-slate-500 border-slate-200'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>

                  {step === 1 && (
                    <div className="space-y-3">
                      <div className="text-xs font-extrabold text-slate-800">
                        Select what you need from {company.companyName}:
                      </div>
                      <div className="space-y-2">
                        {INQUIRY_ACTION_CHIPS.map((chip) => (
                          <button
                            key={chip.id}
                            type="button"
                            onClick={() => handleQuickActionChip(chip.id)}
                            className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                              inquiryType === chip.id
                                ? 'border-blue-600 bg-blue-50/70'
                                : 'border-slate-200 bg-white hover:border-slate-300'
                            }`}
                          >
                            <div>
                              <div className="text-xs font-bold text-slate-900">{chip.label}</div>
                              <div className="text-[11px] text-slate-500">{chip.desc}</div>
                            </div>
                            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                          </button>
                        ))}
                      </div>

                      {supplierProducts.length > 0 && (
                        <div className="space-y-1.5 pt-2">
                          <label className="block text-[11px] font-bold text-slate-700">
                            Target Product / Commodity Line
                          </label>
                          <select
                            value={selectedProductId || activeProduct?.id || ''}
                            onChange={(e) => {
                              const pid = e.target.value;
                              setSelectedProductId(pid);
                              const found = supplierProducts.find((p) => p.id === pid);
                              setSelectedProductTitle(found?.title || '');
                            }}
                            className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-900"
                          >
                            {supplierProducts.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.title}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => setStep(2)}
                        className="w-full py-2.5 rounded-xl bg-[#0F294D] hover:bg-blue-900 text-white font-bold text-xs cursor-pointer"
                      >
                        Continue to Volume &amp; Delivery Terms
                      </button>
                    </div>
                  )}

                  {step === 2 && (
                    <div className="space-y-3.5">
                      {activeProduct && (
                        <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-200 flex items-center gap-2.5">
                          <Package className="w-4 h-4 text-blue-700 shrink-0" />
                          <div className="min-w-0">
                            <div className="text-[10px] font-bold uppercase text-blue-700">Selected Product</div>
                            <div className="text-xs font-extrabold text-slate-900 truncate">{activeProduct.title}</div>
                          </div>
                        </div>
                      )}

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">
                            Inquiry Type
                          </label>
                          <select
                            value={inquiryType}
                            onChange={(e) => setInquiryType(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-900"
                          >
                            {INQUIRY_ACTION_CHIPS.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.id}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">
                            Preferred Incoterms
                          </label>
                          <select
                            value={incoterm}
                            onChange={(e) => setIncoterm(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-900"
                          >
                            <option value="CIF">CIF (Cost, Insurance &amp; Freight)</option>
                            <option value="FOB">FOB (Free On Board)</option>
                            <option value="CFR">CFR (Cost &amp; Freight)</option>
                            <option value="EXW">EXW (Ex Works)</option>
                            <option value="DDP">DDP (Delivered Duty Paid)</option>
                            <option value="TTT">TTT / TTV (Tank Transfer)</option>
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">
                            Order Quantity
                          </label>
                          <input
                            type="text"
                            value={quantity}
                            onChange={(e) => setQuantity(e.target.value)}
                            placeholder={String(commoditySpec.moqMin || 500)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-900"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">
                            Trade Unit
                          </label>
                          <input
                            type="text"
                            value={unit}
                            onChange={(e) => setUnit(e.target.value)}
                            placeholder={commoditySpec.unit || 'Metric Tons'}
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-900"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          Destination Port / Country
                        </label>
                        <input
                          type="text"
                          value={destinationPort}
                          onChange={(e) => setDestinationPort(e.target.value)}
                          placeholder="e.g. Port of Rotterdam, Jebel Ali, Singapore, Houston"
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-900"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          Detailed Specifications / Procedure Request
                        </label>
                        <textarea
                          rows={4}
                          value={message}
                          onChange={(e) => setMessage(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-900 leading-relaxed"
                          placeholder="Specify target grade, SGS/Intertek inspection needs, payment instrument (LC/SBLC/TT), and delivery timeline..."
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          Attach Buyer Spec Sheet / LOI / ICPO (Optional PDF/Image, max 10MB)
                        </label>
                        <label className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 cursor-pointer text-xs text-slate-700">
                          <span className="inline-flex items-center gap-2 truncate">
                            <Paperclip className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                            <span className="truncate">
                              {attachment ? attachment.name : 'Choose PDF, PNG, JPG, or WebP document'}
                            </span>
                          </span>
                          <input
                            type="file"
                            accept=".pdf,image/png,image/jpeg,image/webp"
                            className="hidden"
                            onChange={(e) => setAttachment(e.target.files?.[0] || null)}
                          />
                        </label>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setStep(1)}
                          className="px-4 py-2.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
                        >
                          Back
                        </button>
                        <button
                          type="button"
                          onClick={() => setStep(3)}
                          className="flex-1 py-2.5 rounded-xl bg-[#0F294D] hover:bg-blue-900 text-white font-bold text-xs cursor-pointer"
                        >
                          Continue to Business Contact &amp; Send
                        </button>
                      </div>
                    </div>
                  )}

                  {step === 3 && (
                    <div className="space-y-3.5">
                      <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 flex items-start gap-2.5">
                        <Lock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                        <div>
                          <div className="font-extrabold">Instant Document &amp; Direct Dispatch Verification</div>
                          <div className="text-[11px] text-amber-900 mt-0.5">
                            Enter your business Name &amp; Email to dispatch this direct message and immediately unlock downloadable PDF catalogues and export procedures.
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">
                            Your Full Name *
                          </label>
                          <input
                            type="text"
                            required
                            value={buyerName}
                            onChange={(e) => setBuyerName(e.target.value)}
                            placeholder="e.g. Daniel Carter"
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-900"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">
                            Business Email *
                          </label>
                          <div className="relative">
                            <Mail className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                            <input
                              type="email"
                              required
                              value={buyerEmail}
                              onChange={(e) => setBuyerEmail(e.target.value)}
                              placeholder="procurement@company.com"
                              className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-900"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">
                            Company Name
                          </label>
                          <input
                            type="text"
                            value={buyerCompany}
                            onChange={(e) => setBuyerCompany(e.target.value)}
                            placeholder="Your Importing Entity"
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-900"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">
                            Phone / WhatsApp
                          </label>
                          <div className="relative">
                            <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                            <input
                              type="text"
                              value={buyerPhone}
                              onChange={(e) => setBuyerPhone(e.target.value)}
                              placeholder="+1 / +44 / +971 ..."
                              className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-900"
                            />
                          </div>
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          Country / Jurisdiction
                        </label>
                        <input
                          type="text"
                          value={buyerCountry}
                          onChange={(e) => setBuyerCountry(e.target.value)}
                          placeholder="e.g. United States, UAE, Germany, Singapore"
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-900"
                        />
                      </div>

                      {errorMsg && (
                        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
                          {errorMsg}
                        </div>
                      )}

                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setStep(2)}
                          className="px-4 py-2.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
                        >
                          Back
                        </button>
                        <button
                          type="submit"
                          disabled={isSubmitting}
                          className="flex-1 py-3 px-4 rounded-xl bg-[#0F294D] hover:bg-blue-950 disabled:opacity-60 text-white font-black text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-md"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>
                            {isSubmitting
                              ? 'Dispatching Direct Message...'
                              : 'Send Direct Message & Unlock Documents'}
                          </span>
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="pt-3 border-t border-slate-200 space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-extrabold text-slate-700">
                      <span className="flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5 text-blue-600" />
                        <span>Supplier Catalogues &amp; Procedures ({docAssets.length || 1})</span>
                      </span>
                      {isUnlocked ? (
                        <span className="text-emerald-700 font-bold">Unlocked</span>
                      ) : (
                        <span className="text-amber-700 font-bold inline-flex items-center gap-1">
                          <Lock className="w-3 h-3" /> Email Gate
                        </span>
                      )}
                    </div>
                    {isUnlocked && docAssets.length > 0 ? (
                      <div className="space-y-1.5">
                        {docAssets.map((doc) => (
                          <a
                            key={String(doc.id)}
                            href={doc.file_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            download={doc.file_name}
                            className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 hover:bg-blue-50 border border-slate-200 text-xs"
                          >
                            <span className="font-semibold text-slate-800 truncate">{doc.title}</span>
                            <span className="text-blue-700 font-bold inline-flex items-center gap-1 shrink-0">
                              <Download className="w-3.5 h-3.5" /> PDF
                            </span>
                          </a>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-500">
                        Submit your inquiry with Name &amp; Email above to unlock 1-click PDF downloads and verified sourcing procedures.
                      </p>
                    )}
                  </div>
                </form>
              )}
            </div>
          </aside>
        </div>
      )}
    </>
  );
};
