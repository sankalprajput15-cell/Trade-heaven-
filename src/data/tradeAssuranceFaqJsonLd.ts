export const TRADE_ASSURANCE_FAQS: Array<{ question: string; answer: string }> = [
  {
    question: 'How does Trade Heaven trade facilitation support work?',
    answer:
      'Trade Heaven focuses on specification-first matching, KYC/compliance checks before introduction, source-backed listings, and direct bank-to-bank payment between buyer and supplier. Optional facilitation support is quoted in writing based on order scope.',
  },
  {
    question: "Why doesn't Trade Heaven charge a single flat facilitation fee?",
    answer:
      'International B2B transactions differ significantly in risk, volume, and documentation. Bulk commodities and standard wholesale orders require different levels of compliance review and optional inspection coordination. Modular quotes ensure you only pay for the support you request.',
  },
  {
    question: 'Are third-party fees like bank wires or inspections hidden in the quote?',
    answer:
      "No. Every written quote clearly separates Trade Heaven's facilitation fee from optional third-party costs such as bank wire or LC charges, FX spreads, independent inspection agency fees, or marine cargo insurance.",
  },
  {
    question: 'How are cargo payments settled on Trade Heaven?',
    answer:
      'Trade Heaven is a Global B2B Wholesale Marketplace—not a bank or custodial fund holder. All cargo payments are settled directly bank-to-bank between buyer and supplier (SWIFT MT103 / T/T, Documentary Letter of Credit DLC / SBLC, or Documentary Collection D/P / CAD). Contact our support desk at help@tradeheaven.net or WhatsApp +91 85329 34479 (https://wa.me/918532934479).',
  },
];

export const TRADE_ASSURANCE_FAQ_JSONLD: Record<string, any> = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': 'https://tradeheaven.net/#organization',
      name: 'Trade Heaven',
      alternateName: ['TradeHeaven', 'Trade Heaven B2B', 'tradeheaven.net'],
      url: 'https://tradeheaven.net',
      logo: 'https://tradeheaven.net/logo.png',
      contactPoint: [
        {
          '@type': 'ContactPoint',
          telephone: '+91-85329-34479',
          contactType: 'customer service',
          areaServed: 'Global',
        },
      ],
    },
    {
      '@type': 'WebPage',
      '@id': 'https://tradeheaven.net/trade-assurance#webpage',
      url: 'https://tradeheaven.net/trade-assurance',
      name: 'Trade Facilitation & Direct Bank Settlement Overview | Trade Heaven',
      description:
        'Trade Heaven trade facilitation support, KYC/compliance checks before introduction, and direct bank-to-bank settlement between buyer and supplier.',
      isPartOf: {
        '@id': 'https://tradeheaven.net/#website',
      },
      publisher: {
        '@id': 'https://tradeheaven.net/#organization',
      },
    },
    {
      '@type': 'FAQPage',
      '@id': 'https://tradeheaven.net/trade-assurance#faq',
      mainEntity: TRADE_ASSURANCE_FAQS.map((item) => ({
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: item.answer,
        },
      })),
    },
  ],
};
