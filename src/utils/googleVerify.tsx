import React, { useState } from 'react';
import {
  Search,
  ExternalLink,
  Copy,
  Check,
  Globe,
  ShieldAlert,
  Phone,
  Share2,
  Building2,
  ArrowRight,
} from 'lucide-react';

export interface GoogleVerifyLink {
  id: 'website' | 'social' | 'phone' | 'risk' | 'registry';
  label: string;
  query: string;
  url: string;
  gl: string;
}

export interface GoogleVerifyButtonsBarProps {
  companyName: string;
  country?: string;
  email?: string;
  phone?: string;
  website?: string;
  compact?: boolean;
  onApplyWebsite?: (url: string) => void;
}

const COUNTRY_TO_GL: Record<string, string> = {
  'united states': 'us',
  usa: 'us',
  us: 'us',
  america: 'us',
  'united kingdom': 'gb',
  uk: 'gb',
  england: 'gb',
  'great britain': 'gb',
  scotland: 'gb',
  india: 'in',
  china: 'cn',
  germany: 'de',
  france: 'fr',
  italy: 'it',
  spain: 'es',
  netherlands: 'nl',
  belgium: 'be',
  switzerland: 'ch',
  austria: 'at',
  sweden: 'se',
  norway: 'no',
  denmark: 'dk',
  finland: 'fi',
  poland: 'pl',
  turkey: 'tr',
  turkiye: 'tr',
  uae: 'ae',
  'united arab emirates': 'ae',
  dubai: 'ae',
  'abu dhabi': 'ae',
  'saudi arabia': 'sa',
  qatar: 'qa',
  kuwait: 'kw',
  oman: 'om',
  bahrain: 'bh',
  egypt: 'eg',
  'south africa': 'za',
  nigeria: 'ng',
  kenya: 'ke',
  morocco: 'ma',
  ghana: 'gh',
  singapore: 'sg',
  malaysia: 'my',
  indonesia: 'id',
  thailand: 'th',
  vietnam: 'vn',
  philippines: 'ph',
  japan: 'jp',
  'south korea': 'kr',
  korea: 'kr',
  taiwan: 'tw',
  'hong kong': 'hk',
  australia: 'au',
  'new zealand': 'nz',
  canada: 'ca',
  mexico: 'mx',
  brazil: 'br',
  argentina: 'ar',
  chile: 'cl',
  colombia: 'co',
  peru: 'pe',
  pakistan: 'pk',
  bangladesh: 'bd',
  'sri lanka': 'lk',
  israel: 'il',
  jordan: 'jo',
  iraq: 'iq',
  ukraine: 'ua',
  kazakhstan: 'kz',
  greece: 'gr',
  portugal: 'pt',
  ireland: 'ie',
  'czech republic': 'cz',
  czechia: 'cz',
  romania: 'ro',
  hungary: 'hu',
  russia: 'ru',
};

export function resolveCountryGlCode(country?: string): string {
  const clean = (country || '').trim().toLowerCase();
  if (!clean) return 'us';
  if (COUNTRY_TO_GL[clean]) return COUNTRY_TO_GL[clean];
  for (const [name, code] of Object.entries(COUNTRY_TO_GL)) {
    if (clean.includes(name)) return code;
  }
  return 'us';
}

function buildGoogleSearchUrl(query: string, gl: string): string {
  const params = new URLSearchParams({
    q: query,
    hl: 'en',
    gl,
  });
  return `https://www.google.com/search?${params.toString()}`;
}

export function buildGoogleVerifyLinks(
  companyName: string,
  country?: string,
  phone?: string
): GoogleVerifyLink[] {
  const name = (companyName || '').trim() || 'Company';
  const ctry = (country || '').trim();
  const ph = (phone || '').trim();
  const gl = resolveCountryGlCode(ctry);
  const ctryPart = ctry ? ` "${ctry}"` : '';

  const links: GoogleVerifyLink[] = [
    {
      id: 'website',
      label: 'Official Website',
      query: `"${name}"${ctryPart}`,
      url: buildGoogleSearchUrl(`"${name}"${ctryPart}`, gl),
      gl,
    },
    {
      id: 'social',
      label: 'LinkedIn & Facebook',
      query: `"${name}"${ctryPart} (site:linkedin.com OR site:facebook.com)`,
      url: buildGoogleSearchUrl(
        `"${name}"${ctryPart} (site:linkedin.com OR site:facebook.com)`,
        gl
      ),
      gl,
    },
  ];

  if (ph) {
    links.push({
      id: 'phone',
      label: 'Phone Check',
      query: `"${name}" OR "${ph}"`,
      url: buildGoogleSearchUrl(`"${name}" OR "${ph}"`, gl),
      gl,
    });
  }

  links.push(
    {
      id: 'risk',
      label: 'Legit / Risk Check',
      query: `"${name}" (scam OR fraud OR complaint OR review OR sanctions)`,
      url: buildGoogleSearchUrl(
        `"${name}" (scam OR fraud OR complaint OR review OR sanctions)`,
        gl
      ),
      gl,
    },
    {
      id: 'registry',
      label: 'Registry / Address',
      query: `"${name}"${ctryPart} (registry OR incorporation OR address OR LEI)`,
      url: buildGoogleSearchUrl(
        `"${name}"${ctryPart} (registry OR incorporation OR address OR LEI)`,
        gl
      ),
      gl,
    }
  );

  return links;
}

const BUTTON_ICON: Record<GoogleVerifyLink['id'], React.ReactNode> = {
  website: <Globe className="w-3.5 h-3.5 text-blue-600" />,
  social: <Share2 className="w-3.5 h-3.5 text-sky-600" />,
  phone: <Phone className="w-3.5 h-3.5 text-emerald-600" />,
  risk: <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />,
  registry: <Building2 className="w-3.5 h-3.5 text-slate-600" />,
};

export const GoogleVerifyButtonsBar: React.FC<GoogleVerifyButtonsBarProps> = ({
  companyName,
  country,
  phone,
  website,
  compact = false,
  onApplyWebsite,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [websiteInput, setWebsiteInput] = useState<string>(website || '');

  const links = buildGoogleVerifyLinks(companyName, country, phone);

  const handleCopy = async (id: string, query: string) => {
    try {
      await navigator.clipboard.writeText(query);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1600);
    } catch {
      // Clipboard API unavailable
    }
  };

  const handleApply = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = websiteInput.trim();
    if (!cleaned || !onApplyWebsite) return;
    const normalized = /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;
    onApplyWebsite(normalized);
  };

  return (
    <div
      className={`rounded-lg border border-slate-200 bg-white ${
        compact ? 'p-2.5 space-y-2' : 'p-3.5 space-y-3'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
          <Search className="w-3.5 h-3.5 text-blue-600" />
          <span>1-Click Manual Google Verification</span>
          <span className="text-[11px] font-normal text-slate-500">
            (Free • Zero quota • hl=en, gl={links[0]?.gl || 'us'})
          </span>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {links.map((link) => (
          <div
            key={link.id}
            className="inline-flex items-stretch rounded-md border border-slate-200 bg-slate-50 overflow-hidden"
          >
            <a
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              title={`Search Google: ${link.query}`}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-800 hover:bg-blue-50 hover:text-blue-700 transition-colors"
            >
              {BUTTON_ICON[link.id]}
              <span>{link.label}</span>
              <ExternalLink className="w-3 h-3 text-slate-400" />
            </a>
            <button
              type="button"
              onClick={() => void handleCopy(link.id, link.query)}
              title="Copy search query"
              className="px-2 border-l border-slate-200 text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
            >
              {copiedId === link.id ? (
                <Check className="w-3 h-3 text-emerald-600" />
              ) : (
                <Copy className="w-3 h-3" />
              )}
            </button>
          </div>
        ))}
      </div>

      {onApplyWebsite && (
        <form onSubmit={handleApply} className="flex flex-col sm:flex-row gap-2 pt-1">
          <input
            type="text"
            value={websiteInput}
            onChange={(e) => setWebsiteInput(e.target.value)}
            placeholder="Paste verified website URL (e.g. https://company.com) to enrich..."
            className="flex-1 px-3 py-1.5 text-xs rounded-md border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button
            type="submit"
            disabled={!websiteInput.trim()}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <span>Paste Verified Website → Enrich</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </form>
      )}
    </div>
  );
};
