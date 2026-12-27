import React, { useState } from 'react';
import { CheckCircle2, Loader2, Send } from 'lucide-react';

interface ZeroResultRfqBoxProps {
  query: string;
  defaultCategory?: string;
}

export const ZeroResultRfqBox: React.FC<ZeroResultRfqBoxProps> = ({
  query,
  defaultCategory = 'General Wholesale',
}) => {
  const trimmed = query.trim();
  const [title, setTitle] = useState(trimmed ? `Bulk Sourcing: ${trimmed}` : '');
  const [quantity, setQuantity] = useState('');
  const [unit, setUnit] = useState('Metric Tons');
  const [incoterms, setIncoterms] = useState('CIF');
  const [destinationPort, setDestinationPort] = useState('');
  const [buyerEmail, setBuyerEmail] = useState('');
  const [buyerCountry, setBuyerCountry] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedRfqUrl, setSubmittedRfqUrl] = useState<string | null>(null);

  if (trimmed.length < 2) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !buyerEmail.trim()) {
      setErrorMsg('Please enter your product requirement and business email.');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api.php?action=create_rfq', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          category: defaultCategory && defaultCategory !== 'ALL' ? defaultCategory : 'General Wholesale',
          quantity: quantity.trim() || '100',
          unit: unit.trim() || 'Units',
          incoterms,
          destinationPort: destinationPort.trim() || 'Major Port',
          buyer_country: buyerCountry.trim() || 'Global',
          buyer_email: buyerEmail.trim(),
          specifications: `Buyer sourcing inquiry submitted from search for "${trimmed}".`,
          source: 'user',
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json?.status === 'error') {
        throw new Error(json?.message || 'Unable to post RFQ right now. Please try again.');
      }
      const slug = json?.slug || json?.data?.slug || '';
      setSubmittedRfqUrl(slug ? `/rfq/${encodeURIComponent(slug)}` : '/rfq');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to submit RFQ. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedRfqUrl) {
    return (
      <div className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-left max-w-2xl mx-auto">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
          <div className="space-y-1.5 text-sm">
            <div className="font-bold text-emerald-950">Free RFQ Published for &ldquo;{trimmed}&rdquo;</div>
            <p className="text-xs text-emerald-800">
              Your sourcing request is now live for verified suppliers. Your email and contact details remain hidden on public pages.
            </p>
            <a
              href={submittedRfqUrl}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-900 underline hover:text-emerald-700"
            >
              View Live RFQ Listing
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-5 rounded-2xl border border-blue-200 bg-blue-50/60 p-5 text-left max-w-2xl mx-auto">
      <h3 className="text-sm sm:text-base font-bold text-slate-900">
        Need Verified Suppliers for &ldquo;{trimmed}&rdquo;? Post a Free RFQ
      </h3>
      <p className="text-xs text-slate-600 mt-1">
        Receive direct quotes from KYB-screened exporters. Buyer emails and phone numbers are never shown publicly.
      </p>
      <form onSubmit={handleSubmit} className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Product & specification"
          required
          className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-900"
        />
        <input
          type="text"
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
          placeholder="Quantity (e.g. 500)"
          className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-900"
        />
        <div className="flex gap-2">
          <input
            type="text"
            value={unit}
            onChange={(e) => setUnit(e.target.value)}
            placeholder="Unit (MT, Bags)"
            className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-900"
          />
          <select
            value={incoterms}
            onChange={(e) => setIncoterms(e.target.value)}
            className="w-24 px-2 py-2 rounded-lg border border-slate-300 bg-white text-slate-900"
          >
            <option value="CIF">CIF</option>
            <option value="FOB">FOB</option>
            <option value="CFR">CFR</option>
            <option value="EXW">EXW</option>
            <option value="DDP">DDP</option>
          </select>
        </div>
        <input
          type="text"
          value={destinationPort}
          onChange={(e) => setDestinationPort(e.target.value)}
          placeholder="Destination port / city"
          className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-900"
        />
        <input
          type="text"
          value={buyerCountry}
          onChange={(e) => setBuyerCountry(e.target.value)}
          placeholder="Importing country"
          className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-900"
        />
        <input
          type="email"
          value={buyerEmail}
          onChange={(e) => setBuyerEmail(e.target.value)}
          placeholder="Business email (kept private)"
          required
          className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-900"
        />
        {errorMsg && (
          <div className="sm:col-span-2 text-xs text-red-700 font-medium">{errorMsg}</div>
        )}
        <div className="sm:col-span-2 flex justify-end pt-1">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs cursor-pointer disabled:opacity-50"
          >
            {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            <span>{submitting ? 'Submitting…' : 'Post Free RFQ'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
