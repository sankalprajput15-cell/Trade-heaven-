import React, { useEffect, useState } from 'react';

interface CrossLinkItem {
  label: string;
  href: string;
  meta?: string;
}

interface CrossLinksResponse {
  relatedCategories?: CrossLinkItem[];
  supplierHubs?: CrossLinkItem[];
  relatedProducts?: CrossLinkItem[];
  relatedSuppliers?: CrossLinkItem[];
  relatedRfqs?: CrossLinkItem[];
}

interface SeoCrossLinksSectionProps {
  context: 'home' | 'product' | 'company' | 'rfq' | 'category' | 'hub';
  slug?: string;
  category?: string;
  country?: string;
  className?: string;
}

export const SeoCrossLinksSection: React.FC<SeoCrossLinksSectionProps> = ({
  context,
  slug,
  category,
  country,
  className = '',
}) => {
  const [links, setLinks] = useState<CrossLinksResponse | null>(null);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({ context });
    if (slug) params.set('slug', slug);
    if (category) params.set('category', category);
    if (country) params.set('country', country);

    fetch(`/api/v1/public/seo-links?${params.toString()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (active && json && json.success) setLinks(json);
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, [context, slug, category, country]);

  const groups: Array<{ title: string; items: CrossLinkItem[] }> = links
    ? [
        { title: 'Suppliers by Country', items: links.supplierHubs || [] },
        { title: 'Related Categories', items: links.relatedCategories || [] },
        { title: 'Featured Products', items: links.relatedProducts || [] },
        { title: 'Active Buyer RFQs', items: links.relatedRfqs || [] },
      ].filter((g) => g.items.length > 0)
    : [];

  if (groups.length === 0) return null;

  const handleNav = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    if (!href.startsWith('/')) return;
    e.preventDefault();
    window.history.pushState({}, '', href);
    window.dispatchEvent(new PopStateEvent('popstate'));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <section
      aria-label="Explore Related Trade Directories"
      className={`border-t border-slate-200 bg-slate-50/80 py-6 px-4 ${className}`}
    >
      <div className="max-w-7xl mx-auto">
        <h2 className="text-sm font-bold uppercase tracking-wide text-slate-700 mb-4">
          Explore Related Trade Heaven Directories
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {groups.map((group) => (
            <div key={group.title}>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                {group.title}
              </h3>
              <ul className="space-y-1.5">
                {group.items.slice(0, 6).map((item) => (
                  <li key={`${group.title}-${item.href}`}>
                    <a
                      href={item.href}
                      onClick={(e) => handleNav(e, item.href)}
                      className="text-xs text-slate-700 hover:text-orange-600 hover:underline leading-snug block"
                    >
                      <span>{item.label}</span>
                      {item.meta ? (
                        <span className="text-slate-400 ml-1">({item.meta})</span>
                      ) : null}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default SeoCrossLinksSection;
