import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, ExternalLink, RefreshCw, Search, XCircle } from 'lucide-react';
import { GoogleVerifyButtonsBar } from '../../utils/googleVerify';

interface PendingCandidate {
  platform: string;
  url: string;
  title?: string;
  source?: string;
}

interface PendingSupplier {
  id: string;
  slug: string;
  companyName: string;
  website?: string;
  status: string;
  fetchedAt?: string;
  candidates: PendingCandidate[];
}

interface SupplierRow {
  id: string;
  slug: string;
  companyName: string;
  website?: string;
  status: string;
  fetchedAt?: string;
  pendingCount: number;
}

interface SocialAutoFetchAdminModuleProps {
  authToken?: string;
}

export const SocialAutoFetchAdminModule: React.FC<SocialAutoFetchAdminModuleProps> = ({
  authToken = '',
}) => {
  const [pending, setPending] = useState<PendingSupplier[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyKey, setBusyKey] = useState('');
  const [message, setMessage] = useState('');
  const [expandedVerifySlug, setExpandedVerifySlug] = useState('');

  const token =
    authToken ||
    (typeof window !== 'undefined'
      ? localStorage.getItem('th_auth_token') || localStorage.getItem('authToken') || ''
      : '');

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setMessage('');
    try {
      const res = await fetch('/api.php?action=social_pending_list', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.success) {
        setPending(Array.isArray(json.pending) ? json.pending : []);
        setSuppliers(Array.isArray(json.suppliers) ? json.suppliers : []);
      } else {
        setMessage(json.message || 'Unable to load social auto-fetch queue.');
      }
    } catch {
      setMessage('Network error loading queue.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadQueue();
  }, [loadQueue]);

  const handleBatch = async () => {
    setBusyKey('batch');
    setMessage('');
    try {
      const res = await fetch('/api.php?action=social_enrich_batch', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ limit: 10 }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.success) {
        setMessage(`Batch auto-fetch completed for ${json.count || 0} suppliers.`);
        await loadQueue();
      } else {
        setMessage(json.message || 'Batch auto-fetch failed.');
      }
    } catch {
      setMessage('Network error during batch auto-fetch.');
    } finally {
      setBusyKey('');
    }
  };

  const handleSingle = async (slug: string, id: string, websiteOverride?: string) => {
    setBusyKey(`single:${slug}`);
    setMessage('');
    try {
      const res = await fetch('/api.php?action=social_enrich_single', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          slug,
          id,
          ...(websiteOverride && websiteOverride.trim() ? { website: websiteOverride.trim() } : {}),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.success) {
        setMessage(
          websiteOverride
            ? `Saved website and re-enriched ${slug}.`
            : `Refreshed ${slug}.`
        );
        await loadQueue();
      } else {
        setMessage(json.message || `Refresh failed for ${slug}.`);
      }
    } catch {
      setMessage('Network error refreshing supplier.');
    } finally {
      setBusyKey('');
    }
  };

  const handleDecision = async (
    slug: string,
    cand: PendingCandidate,
    decision: 'approve' | 'reject'
  ) => {
    setBusyKey(`${decision}:${slug}:${cand.url}`);
    try {
      const res = await fetch('/api.php?action=social_pending_decision', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          slug,
          url: cand.url,
          platform: cand.platform,
          decision,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.success) {
        setMessage(`${decision === 'approve' ? 'Approved' : 'Rejected'} ${cand.platform} link for ${slug}.`);
        await loadQueue();
      } else {
        setMessage(json.message || 'Unable to save decision.');
      }
    } catch {
      setMessage('Network error saving decision.');
    } finally {
      setBusyKey('');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Social Auto-Fetch Engine</h2>
          <p className="text-sm text-slate-600">
            Review discovered candidate profiles, trigger single refreshes, or batch-enrich the next 10 suppliers.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadQueue()}
            className="px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Reload</span>
          </button>
          <button
            type="button"
            disabled={busyKey === 'batch'}
            onClick={() => void handleBatch()}
            className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${busyKey === 'batch' ? 'animate-spin' : ''}`} />
            <span>{busyKey === 'batch' ? 'Running Batch...' : 'Run Batch Auto-Fetch (Next 10 Suppliers)'}</span>
          </button>
        </div>
      </div>

      {message && (
        <div className="px-4 py-2.5 rounded-xl bg-blue-50 border border-blue-200 text-xs font-medium text-blue-900">
          {message}
        </div>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
        <h3 className="text-sm font-bold text-slate-900">
          Pending Admin Review ({pending.reduce((acc, s) => acc + s.candidates.length, 0)})
        </h3>
        {pending.length === 0 ? (
          <p className="text-xs text-slate-500">
            No pending candidate links awaiting review. Use 1-Click Manual Google Verification on any supplier row to check public profiles directly.
          </p>
        ) : (
          <div className="space-y-4">
            {pending.map((sup) => (
              <div key={sup.slug} className="rounded-xl border border-slate-200 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-slate-900">{sup.companyName}</div>
                    <div className="text-xs text-slate-500 font-mono">/company/{sup.slug}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedVerifySlug((prev) =>
                        prev === `pending:${sup.slug}` ? '' : `pending:${sup.slug}`
                      )
                    }
                    className="px-2.5 py-1 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Search className="w-3 h-3" />
                    <span>Google Verify</span>
                  </button>
                </div>
                {expandedVerifySlug === `pending:${sup.slug}` && (
                  <GoogleVerifyButtonsBar
                    companyName={sup.companyName}
                    website={sup.website}
                    compact
                    onApplyWebsite={(url) => void handleSingle(sup.slug, sup.id, url)}
                  />
                )}
                <div className="space-y-2">
                  {sup.candidates.map((cand) => (
                    <div
                      key={`${sup.slug}-${cand.url}`}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200"
                    >
                      <div className="min-w-0">
                        <span className="text-[11px] font-bold uppercase text-blue-700 mr-2">
                          {cand.platform}
                        </span>
                        <a
                          href={cand.url}
                          target="_blank"
                          rel="noopener noreferrer nofollow"
                          className="text-xs text-slate-800 hover:underline inline-flex items-center gap-1 break-all"
                        >
                          <span>{cand.url}</span>
                          <ExternalLink className="w-3 h-3 shrink-0" />
                        </a>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={busyKey !== ''}
                          onClick={() => void handleDecision(sup.slug, cand, 'approve')}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Approve</span>
                        </button>
                        <button
                          type="button"
                          disabled={busyKey !== ''}
                          onClick={() => void handleDecision(sup.slug, cand, 'reject')}
                          className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-red-50 border border-red-200 text-red-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Reject</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 text-sm font-bold text-slate-900">
          Suppliers Status ({suppliers.length})
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Company</th>
                <th className="px-4 py-2.5 font-semibold">Website</th>
                <th className="px-4 py-2.5 font-semibold">Status</th>
                <th className="px-4 py-2.5 font-semibold">Last Fetch</th>
                <th className="px-4 py-2.5 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {suppliers.map((row) => {
                const isVerifyOpen = expandedVerifySlug === `row:${row.slug}`;
                return (
                  <React.Fragment key={row.id || row.slug}>
                    <tr>
                      <td className="px-4 py-2.5 font-semibold text-slate-900">
                        {row.companyName || row.slug}
                      </td>
                      <td className="px-4 py-2.5 text-slate-600 truncate max-w-[200px]">
                        {row.website || '—'}
                      </td>
                      <td className="px-4 py-2.5 uppercase text-[11px] font-semibold text-slate-700">
                        {row.status}
                      </td>
                      <td className="px-4 py-2.5 text-slate-500">
                        {row.fetchedAt || 'Never'}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedVerifySlug((prev) =>
                                prev === `row:${row.slug}` ? '' : `row:${row.slug}`
                              )
                            }
                            className={`px-2.5 py-1 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                              isVerifyOpen
                                ? 'bg-slate-900 text-white border-slate-900'
                                : 'border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700'
                            }`}
                          >
                            <Search className="w-3 h-3" />
                            <span>Google Verify</span>
                          </button>
                          <button
                            type="button"
                            disabled={busyKey === `single:${row.slug}`}
                            onClick={() => void handleSingle(row.slug, row.id)}
                            className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 cursor-pointer"
                          >
                            {busyKey === `single:${row.slug}` ? 'Fetching...' : 'Fetch Now'}
                          </button>
                        </div>
                      </td>
                    </tr>
                    {isVerifyOpen && (
                      <tr className="bg-slate-50">
                        <td colSpan={5} className="px-4 py-3">
                          <GoogleVerifyButtonsBar
                            companyName={row.companyName || row.slug}
                            website={row.website}
                            compact
                            onApplyWebsite={(url) => void handleSingle(row.slug, row.id, url)}
                          />
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
