import React, { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, ExternalLink, ShieldCheck } from 'lucide-react';
import {
  cleanRegionLabel,
  extractSameAsUrls,
  SocialLinksData,
} from '../../utils/socialLinks';

interface VerifyCompanyPageProps {
  slug: string;
  onNavigateCompany: (slug: string) => void;
  onNavigateProducts: (slug: string) => void;
  onNavigateDirectory: () => void;
}

export const VerifyCompanyPage: React.FC<VerifyCompanyPageProps> = ({
  slug,
  onNavigateCompany,
  onNavigateProducts,
  onNavigateDirectory,
}) => {
  const [company, setCompany] = useState<any | null>(null);
  const [social, setSocial] = useState<{ website?: string; socialLinks?: SocialLinksData } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.all([
      fetch(`/api/v1/public/companies/${encodeURIComponent(slug)}`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch(`/api.php?action=public_company_social&slug=${encodeURIComponent(slug)}`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    ])
      .then(([compJson, socJson]) => {
        if (cancelled) return;
        if (compJson?.company) setCompany(compJson.company);
        if (socJson?.social) setSocial(socJson.social);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  const companyName = company?.companyName || slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  const loc = cleanRegionLabel(company?.city, company?.country);
  const verifiedLinks = extractSameAsUrls(social?.website || company?.website, social?.socialLinks);
  const tier = String(company?.tier || 'VERIFIED').toUpperCase();

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-6">
      <div className="flex items-center justify-between gap-3">
        <a
          href={`/company/${encodeURIComponent(slug)}`}
          onClick={(e) => {
            e.preventDefault();
            onNavigateCompany(slug);
          }}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 hover:underline"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to {companyName}</span>
        </a>
        <a
          href="/suppliers"
          onClick={(e) => {
            e.preventDefault();
            onNavigateDirectory();
          }}
          className="text-xs font-semibold text-slate-600 hover:text-slate-900"
        >
          Suppliers Directory
        </a>
      </div>

      <section className="rounded-2xl border border-emerald-200 bg-white p-6 sm:p-8 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-6 h-6 text-emerald-700" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
              Trade Heaven Public Verification Record
            </p>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Verification Record: {companyName}
            </h1>
          </div>
        </div>

        {loading ? (
          <div className="py-6 text-sm text-slate-500">Loading verification record...</div>
        ) : (
          <>
            <div className="overflow-hidden rounded-xl border border-slate-200">
              <table className="w-full text-sm text-left">
                <tbody className="divide-y divide-slate-200">
                  <tr>
                    <th className="w-44 bg-slate-50 px-4 py-3 font-semibold text-slate-700">Company Name</th>
                    <td className="px-4 py-3 text-slate-900 font-medium">{companyName}</td>
                  </tr>
                  <tr>
                    <th className="bg-slate-50 px-4 py-3 font-semibold text-slate-700">Jurisdiction</th>
                    <td className="px-4 py-3 text-slate-900">{loc.locationLabel}</td>
                  </tr>
                  <tr>
                    <th className="bg-slate-50 px-4 py-3 font-semibold text-slate-700">Membership Status</th>
                    <td className="px-4 py-3 text-slate-900">
                      <span className="inline-flex items-center gap-1.5 text-emerald-700 font-semibold">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>{tier} Profile on Trade Heaven</span>
                      </span>
                    </td>
                  </tr>
                  {company?.businessType && (
                    <tr>
                      <th className="bg-slate-50 px-4 py-3 font-semibold text-slate-700">Business Type</th>
                      <td className="px-4 py-3 text-slate-900">{company.businessType}</td>
                    </tr>
                  )}
                  {(company?.memberSince || company?.createdAt || company?.created_at) && (
                    <tr>
                      <th className="bg-slate-50 px-4 py-3 font-semibold text-slate-700">Member Since</th>
                      <td className="px-4 py-3 text-slate-900">
                        {String(company.memberSince || company.createdAt || company.created_at).slice(0, 10)}
                      </td>
                    </tr>
                  )}
                  {Number(company?.tradeAssuranceLimitUsd || company?.assuranceLimit || 0) > 0 && (
                    <tr>
                      <th className="bg-slate-50 px-4 py-3 font-semibold text-slate-700">Assurance Limit (USD)</th>
                      <td className="px-4 py-3 text-slate-900 font-semibold">
                        ${Number(company.tradeAssuranceLimitUsd || company.assuranceLimit).toLocaleString()}
                      </td>
                    </tr>
                  )}
                  <tr>
                    <th className="bg-slate-50 px-4 py-3 font-semibold text-slate-700">Public Record URL</th>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700">
                      https://tradeheaven.net/verify/{slug}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {verifiedLinks.length > 0 && (
              <div className="space-y-2">
                <h2 className="text-sm font-bold text-slate-900">Official External Links</h2>
                <div className="flex flex-wrap gap-2">
                  {verifiedLinks.map((u) => (
                    <a
                      key={u}
                      href={u}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-blue-50 text-xs font-medium text-blue-700"
                    >
                      <span className="truncate max-w-[260px]">{u.replace(/^https?:\/\//i, '')}</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap gap-3 pt-2">
              <a
                href={`/company/${encodeURIComponent(slug)}`}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigateCompany(slug);
                }}
                className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold"
              >
                Open Full Company Profile
              </a>
              <a
                href={`/company/${encodeURIComponent(slug)}/products`}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigateProducts(slug);
                }}
                className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-semibold"
              >
                Browse Wholesale Catalog
              </a>
            </div>
          </>
        )}
      </section>
    </div>
  );
};
