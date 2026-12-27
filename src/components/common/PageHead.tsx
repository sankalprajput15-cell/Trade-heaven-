import React from 'react';
import { Helmet } from 'react-helmet-async';
import { useLanguage } from '../../context/LanguageContext';
import {
  toCanonicalTradeHeavenUrl,
  toCanonicalTradeHeavenAssetUrl
} from '../../utils/tradeHeavenUrl';
import { fitSeoTitle } from '../../utils/socialLinks';

export interface PageHeadProps {
  title: string;
  description: string;
  canonicalPath?: string;
  keywords?: string;
  ogType?: 'website' | 'article' | 'product';
  ogImage?: string;
  ogImageAlt?: string;
  noindex?: boolean;
  jsonLd?: Record<string, any> | Array<Record<string, any>>;
  publishedTime?: string;
  articleSection?: string;
}

const SITE_ORIGIN = 'https://tradeheaven.net';

export function buildCanonicalUrl(pathOrUrl?: string): string | undefined {
  if (!pathOrUrl) return undefined;
  return toCanonicalTradeHeavenUrl(pathOrUrl);
}

export const HOME_ORGANIZATION_AND_WEBSITE_JSONLD: Record<string, any> = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': 'https://tradeheaven.net/#organization',
      name: 'Trade Heaven',
      legalName: 'TradeHeaven Ecom Solution LLP',
      alternateName: ['TradeHeaven', 'Trade Heaven B2B', 'tradeheaven.net'],
      url: 'https://tradeheaven.net/',
      logo: {
        '@type': 'ImageObject',
        url: 'https://tradeheaven.net/logo.png',
      },
      sameAs: [
        'https://www.linkedin.com/in/trade-heaven-957bb633a/',
        'https://www.youtube.com/@tradeheaven-ce1eo',
        'https://www.instagram.com/tradeheavenb2b/',
        'https://www.facebook.com/profile.php?id=61569916454663',
        'https://twitter.com/tradeheaven',
      ],
      contactPoint: [
        {
          '@type': 'ContactPoint',
          telephone: '+91-85329-34479',
          email: 'help@tradeheaven.net',
          contactType: 'customer service',
          areaServed: ['US', 'CA', 'EU', 'Global'],
          availableLanguage: ['English', 'Spanish', 'French', 'German', 'Hindi'],
        },
      ],
    },
    {
      '@type': 'WebSite',
      '@id': 'https://tradeheaven.net/#website',
      url: 'https://tradeheaven.net/',
      name: 'Trade Heaven',
      alternateName: 'TradeHeaven B2B Wholesale Marketplace',
      publisher: {
        '@id': 'https://tradeheaven.net/#organization',
      },
      potentialAction: {
        '@type': 'SearchAction',
        target: {
          '@type': 'EntryPoint',
          urlTemplate: 'https://tradeheaven.net/shop?q={search_term_string}',
        },
        'query-input': 'required name=search_term_string',
      },
    },
  ],
};

export const PageHead: React.FC<PageHeadProps> = ({
  title,
  description,
  canonicalPath,
  keywords,
  ogType = 'website',
  ogImage = 'https://tradeheaven.net/og-image.png',
  ogImageAlt = 'Trade Heaven — Global B2B Wholesale Marketplace',
  noindex = false,
  jsonLd,
  publishedTime,
  articleSection,
}) => {
  const { languageCode } = useLanguage();
  const fullTitle = fitSeoTitle(title, ' | Trade Heaven', 60);
  const canonicalUrl = noindex ? undefined : buildCanonicalUrl(canonicalPath);
  const safeDesc = description.slice(0, 165);
  const safeOgImage = toCanonicalTradeHeavenAssetUrl(ogImage) || `${SITE_ORIGIN}/og-image.png`;

  return (
    <Helmet htmlAttributes={{ lang: languageCode || 'en' }}>
      <title>{fullTitle}</title>
      <meta name="description" content={safeDesc} />
      {keywords && <meta name="keywords" content={keywords} />}
      <meta name="author" content="Trade Heaven" />
      <meta
        name="robots"
        content={noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large'}
      />

      {canonicalUrl && <link rel="canonical" href={canonicalUrl} />}

      <meta property="og:site_name" content="Trade Heaven" />
      <meta property="og:type" content={ogType} />
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={safeDesc} />
      {canonicalUrl && <meta property="og:url" content={canonicalUrl} />}
      <meta property="og:image" content={safeOgImage} />
      <meta property="og:image:secure_url" content={safeOgImage} />
      <meta property="og:image:width" content="1200" />
      <meta property="og:image:height" content="630" />
      <meta property="og:image:alt" content={ogImageAlt} />
      {publishedTime && <meta property="article:published_time" content={publishedTime} />}
      {articleSection && <meta property="article:section" content={articleSection} />}

      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:site" content="@TradeHeavenB2B" />
      <meta name="twitter:title" content={fullTitle} />
      <meta name="twitter:description" content={safeDesc} />
      <meta name="twitter:image" content={safeOgImage} />
      <meta name="twitter:image:alt" content={ogImageAlt} />

      {jsonLd && (
        <script type="application/ld+json">
          {JSON.stringify(jsonLd).replace(/</g, '\\u003c')}
        </script>
      )}
    </Helmet>
  );
};

export default PageHead;
