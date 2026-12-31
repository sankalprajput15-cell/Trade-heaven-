export const TRADE_ASSURANCE_FAQS: Array<{ question: string; answer: string }> = [
  {
    question: 'How much does a Trade Heaven Trade Assurance Certificate cost?',
    answer:
      'Trade Heaven Trade Assurance Certificates use custom modular pricing rather than a single fixed rate. Your quote depends on the type of assurance selected, total order value and requested verification scope, Incoterms, and optional verification or inspection modules. Every client receives a written, itemized quote before making any payment—contact Trade Heaven for assistance and pricing tailored to your transaction.',
  },
  {
    question: "Why doesn't Trade Heaven charge a single flat fee?",
    answer:
      'International B2B transactions differ significantly in risk, volume, and documentation. Bulk commodities, energy or STS (ship-to-ship) deals, and standard wholesale orders require very different levels of KYB/compliance review, inspection coordination, and underwriting. Modular pricing ensures smaller wholesale deals are not overcharged while complex shipments receive the exact coverage they need.',
  },
  {
    question: 'Are third-party fees like bank wires or SGS inspections hidden in the quote?',
    answer:
      "No. Every quote clearly separates Trade Heaven's platform assurance and verification fee from optional third-party costs such as bank wire or LC charges, FX spreads, SGS/Intertek/Bureau Veritas inspection agency fees, or marine cargo insurance.",
  },
  {
    question: 'How are cargo payments settled under a Trade Heaven Trade Assurance Certificate?',
    answer:
      'Trade Heaven is a B2B trade facilitation and verification platform—not a bank or custodial fund holder. All cargo payments are settled directly between buyer and supplier via approved bank-to-bank instruments (SWIFT MT103 / T/T, Documentary Letter of Credit DLC / SBLC, or Documentary Collection D/P / CAD) after agreed SGS, Intertek, or Bureau Veritas inspection and document verification. You can verify any certificate serial number online or via the Live 24/7 WhatsApp Trade Desk at +91 85329 34479 (https://wa.me/918532934479).',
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
      name: 'Trade Heaven Trade Assurance Certificate — Program, Verification & Custom Pricing',
      description:
        'Modular, transaction-specific Trade Assurance Certificates for international B2B buyers and suppliers with transparent custom quotes, itemized fees, and online verification.',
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
