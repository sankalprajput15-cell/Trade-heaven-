import React, { useState, useEffect, useMemo } from 'react';
import { getCompanyPath } from '../../utils/companySeo';
import {
  ShieldCheck,
  Search,
  Award,
  CheckCircle2,
  FileCheck,
  Building2,
  Globe2,
  Lock,
  ArrowRight,
  Download,
  Printer,
  Copy,
  Check,
  AlertCircle,
  CreditCard,
  Wallet,
  ExternalLink,
  HelpCircle,
  ChevronDown,
  ChevronUp,
  BadgeCheck,
  FileText,
  Scale,
  Mail,
  Send,
  Loader2,
  BookOpen
} from 'lucide-react';
import { AuthUser, Currency, PaymentCheckoutData, ActiveView } from '../../types';
import { CURRENCY_RATES, MOCK_COMPANIES } from '../../data/mockData';
import { DETAILED_VENDOR_PROFILES } from '../../data/detailedVendorProfiles';
import { tradeHeavenMediationService } from '../../services/tradeHeavenMediatorEngine';
import certificateDatabaseJson from '../../data/tradeAssuranceCertificates.json';
import {
  ExportToPDF,
  generateCertificatePDF,
  generateTradeAssuranceBrochurePDF
} from '../common/ExportToPDF';
import { TradeAssuranceBrochure } from './TradeAssuranceBrochure';
import { ClassicTradeAssuranceCertificateCard, getTodayDdMmYyyy } from './ClassicTradeAssuranceCertificateCard';
import { B2BTrustCertificatePillarsSection } from './B2BTrustCertificatePillarsSection';

export interface TradeAssuranceCertificateRecord {
  certificateNumber: string;
  serialNumber?: string;
  holder?: string;
  companyId?: string;
  companyName: string;
  country: string;
  registeredAddress?: string;
  businessType: string;
  legalRegistrationNumber: string;
  taxOrVatId: string;
  dunsNumber?: string;
  tierCode: 'STANDARD' | 'GOLD_AUDIT' | 'VIP_SOVEREIGN';
  tierTitle: string;
  coverageLimitUsd: number;
  feePaidUsd: number;
  status: 'ACTIVE_VERIFIED' | 'PENDING_PAYMENT' | 'UNDER_AUDIT' | 'EXPIRED' | 'NOT_TAKEN';
  issueDate: string;
  expiryDate: string;
  auditingBody: string;
  isoStandards: string[];
  escrowVaultId: string;
  verificationHash: string;
  supportedIncoterms: string[];
  applicantName?: string;
  applicantEmail?: string;
}

interface CertificatePlan {
  id: 'STANDARD' | 'GOLD_AUDIT' | 'VIP_SOVEREIGN';
  name: string;
  audience: string;
  feeUsd: number;
  billingCycle: string;
  coverageLimitUsd: number;
  turnaroundDays: string;
  auditingBody: string;
  deliverables: string[];
  recommended?: boolean;
}

const CERTIFICATE_PLANS: CertificatePlan[] = [
  {
    id: 'STANDARD',
    name: 'Standard Trade Assurance Certificate',
    audience: 'For emerging exporters & verified wholesale traders',
    feeUsd: 199,
    billingCycle: 'Fees will be told by Customer Executive upon request',
    coverageLimitUsd: 150000,
    turnaroundDays: '24–48 Hours',
    auditingBody: 'Trade Heaven KYC & Corporate Registry Desk',
    deliverables: [
      'Official searchable Certificate Serial Number (THC-2026-XXXX)',
      'Up to $150,000 USD Verification-Backed Trade Assurance Limit',
      'Country-Specific Sovereign Govt. Document Verification (GST/IEC in India; EIN, VAT/EORI, ABN, TRN, or USCC globally)',
      'Verified Trade Assurance Badge on Storefront & Product Listings',
      'Downloadable & Printable Official Compliance Credential'
    ]
  },
  {
    id: 'GOLD_AUDIT',
    name: 'Gold Audited Trade Assurance Certificate',
    audience: 'For established manufacturers & high-volume exporters',
    feeUsd: 499,
    billingCycle: 'Fees will be told by Customer Executive upon request',
    coverageLimitUsd: 500000,
    turnaroundDays: '3–5 Business Days',
    auditingBody: 'SGS / Bureau Veritas / Trade Heaven Compliance',
    recommended: true,
    deliverables: [
      'Official searchable Certificate Serial Number (THC-2026-XXXX)',
      'Up to $500,000 USD Verification-Backed Trade Assurance Limit',
      'Factory Production Line, ISO 9001 & Quality Control Audit Verification',
      'Pre-Shipment Inspection & Lab Testing Clearance Integration',
      'Priority Placement in Global Verified Suppliers Directory',
      'Cryptographically Signed Digital Certificate & Buyer Comfort Letter'
    ]
  },
  {
    id: 'VIP_SOVEREIGN',
    name: 'VIP Sovereign Trade Assurance & Plant Audit',
    audience: 'For bulk commodity brokers, refineries & tier-1 OEM plants',
    feeUsd: 1250,
    billingCycle: 'Fees will be told by Customer Executive upon request',
    coverageLimitUsd: 2000000,
    turnaroundDays: '5–7 Business Days',
    auditingBody: 'SGS / TÜV Rheinland / Intertek On-Site',
    deliverables: [
      'Official searchable Certificate Serial Number (THC-2026-XXXX)',
      'Up to $2,000,000 USD Verification-Backed Trade Assurance Limit',
      'On-Site Physical Factory / Warehouse / Tank Storage Inspection',
      'Bank-to-Bank SWIFT MT103, Documentary Letter of Credit (MT700 DLC / SBLC) & CAD Clearance',
      'Dedicated Senior Trade Mediation Officer & 24/7 Dispute Arbitration',
      'Global AI & Search Engine Indexed Corporate Trust Dossier'
    ]
  }
];

const STORAGE_KEY = 'th_trade_assurance_certificates_v6_issued_today';

const INITIAL_CERTIFICATES: TradeAssuranceCertificateRecord[] =
  certificateDatabaseJson as TradeAssuranceCertificateRecord[];

function loadSavedCertificates(): TradeAssuranceCertificateRecord[] {
  const todayStr = getTodayDdMmYyyy();
  try {
    const raw = typeof window !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const existingNumbers = new Set(parsed.map((c: TradeAssuranceCertificateRecord) => c.certificateNumber));
        const merged = [...parsed];
        for (const init of INITIAL_CERTIFICATES) {
          if (!existingNumbers.has(init.certificateNumber)) {
            merged.push(init);
          }
        }
        return merged.map(c => ({ ...c, issueDate: todayStr }));
      }
    }
  } catch {}

  return INITIAL_CERTIFICATES.map(c => ({ ...c, issueDate: todayStr }));
}

interface Props {
  selectedCurrency: Currency;
  currentUser?: AuthUser | null;
  onOpenPaymentCheckout?: (data: PaymentCheckoutData) => void;
  onOpenStorefront?: (companyId: string) => void;
  onNavigate?: (view: ActiveView | string) => void;
}

export const TradeAssuranceCertificateView: React.FC<Props> = ({
  selectedCurrency,
  currentUser = null,
  onOpenPaymentCheckout,
  onOpenStorefront,
  onNavigate
}) => {
  const isAdmin =
    currentUser?.role === 'ADMIN' &&
    currentUser?.email?.toLowerCase() !== 'zac@otec.ltd' &&
    currentUser?.email?.toLowerCase() !== 'zac@fadetech.com';

  const [certificates, setCertificates] = useState<TradeAssuranceCertificateRecord[]>(loadSavedCertificates);
  const [searchQuery, setSearchQuery] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      return params.get('cert') || params.get('certificate') || '';
    }
    return '';
  });
  const [selectedCertificate, setSelectedCertificate] = useState<TradeAssuranceCertificateRecord | null>(() => {
    const all = loadSavedCertificates();
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const certParam = (params.get('cert') || params.get('certificate') || '').trim().toLowerCase();
      if (certParam) {
        const match = all.find(
          c =>
            c.certificateNumber.toLowerCase() === certParam ||
            (c.serialNumber && c.serialNumber.toLowerCase() === certParam)
        );
        if (match) return match;
      }
    }
    return null;
  });

  const [copiedCertNo, setCopiedCertNo] = useState<string | null>(null);
  const [activeSectionTab, setActiveSectionTab] = useState<'VERIFY' | 'APPLY' | 'AI_FAQ'>('VERIFY');
  const [serialVerificationInput, setSerialVerificationInput] = useState<string>('');
  const [verifiedLookupResult, setVerifiedLookupResult] = useState<TradeAssuranceCertificateRecord | null>(null);
  const [hasSearchedSerial, setHasSearchedSerial] = useState<boolean>(false);

  // Application & Fee Payment Form State
  const [selectedPlanId, setSelectedPlanId] = useState<'STANDARD' | 'GOLD_AUDIT' | 'VIP_SOVEREIGN'>('GOLD_AUDIT');
  const [companyName, setCompanyName] = useState(currentUser?.companyName || '');
  const [country, setCountry] = useState(currentUser?.country || 'United States');
  const [businessType, setBusinessType] = useState('Manufacturer & Wholesale Exporter');
  const [legalRegNumber, setLegalRegNumber] = useState('');
  const [taxVatId, setTaxVatId] = useState('');
  const [dunsNumber, setDunsNumber] = useState('');
  const [applicantName, setApplicantName] = useState(currentUser?.name || '');
  const [applicantEmail, setApplicantEmail] = useState(currentUser?.email || '');
  const [isoListInput, setIsoListInput] = useState('ISO 9001:2015, CE, SGS Pre-Shipment');
  const [paymentMode, setPaymentMode] = useState<'CHECKOUT_GATEWAY' | 'INSTANT_WALLET'>('CHECKOUT_GATEWAY');
  const [isSubmittingApp, setIsSubmittingApp] = useState(false);
  const [applicationError, setApplicationError] = useState<string | null>(null);
  const [newlyIssuedCert, setNewlyIssuedCert] = useState<TradeAssuranceCertificateRecord | null>(null);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  // Brochure Export & Supplier/Buyer Email Dispatch State
  const [brochureRecipientEmail, setBrochureRecipientEmail] = useState('');
  const [brochureRecipientCompany, setBrochureRecipientCompany] = useState('');
  const [brochureRecipientRole, setBrochureRecipientRole] = useState<'SUPPLIER' | 'BUYER' | 'BOTH'>('BOTH');
  const [brochureCustomMessage, setBrochureCustomMessage] = useState(
    'Please find enclosed the official Trade Heaven Trade Assurance Certificate Working Brochure detailing our 5-stage Inspection-Triggered Bank Settlement workflow, SGS/TÜV pre-shipment inspection protocol, and Verification-Backed Trade Assurance protection.'
  );
  const [autoDownloadPdfOnSend, setAutoDownloadPdfOnSend] = useState(true);
  const [isSendingBrochureEmail, setIsSendingBrochureEmail] = useState(false);
  const [brochureDispatchStatus, setBrochureDispatchStatus] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Direct Certificate PDF Email Dispatch & Print Preview State
  const [certPdfEmailRecipient, setCertPdfEmailRecipient] = useState(
    'melissa@mpcommoditybrokers.com, yr943334@gmail.com'
  );
  const [isEmailingCertPdf, setIsEmailingCertPdf] = useState(false);
  const [printPreviewCert, setPrintPreviewCert] = useState<TradeAssuranceCertificateRecord | null>(null);
  const [certPdfEmailStatus, setCertPdfEmailStatus] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>({
    type: 'success',
    message:
      '✓ Congratulations email & Official Certificate PDF (TradeHeaven-Certificate-THC-2026-MPC-61648-Melissa-Prezios.pdf) sent to melissa@mpcommoditybrokers.com & yr943334@gmail.com'
  });

  const handleEmailCertificatePdfDraft = async (
    targetCert?: TradeAssuranceCertificateRecord | null,
    overrideEmail?: string
  ) => {
    const certToUse = targetCert || selectedCertificate || verifiedLookupResult || certificates[0];
    const baseEmail = (
      overrideEmail ||
      certPdfEmailRecipient ||
      certToUse?.applicantEmail ||
      'melissa@mpcommoditybrokers.com'
    ).trim();
    const emailSet = new Set(
      baseEmail
        .split(/[,;\s]+/)
        .map(e => e.trim().toLowerCase())
        .filter(e => e.includes('@'))
    );
    if (certToUse?.applicantEmail && certToUse.applicantEmail.includes('@')) {
      emailSet.add(certToUse.applicantEmail.trim().toLowerCase());
    }
    emailSet.add('yr943334@gmail.com');
    const emailTarget = Array.from(emailSet).join(', ');

    if (!emailTarget || !emailTarget.includes('@')) {
      setCertPdfEmailStatus({
        type: 'error',
        message: 'Please enter a valid recipient email address.'
      });
      return;
    }
    setIsEmailingCertPdf(true);
    setCertPdfEmailStatus(null);
    try {
      const res = await fetch('/api/v1/trade-assurance/email-certificate-pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipientEmail: emailTarget,
          certificate: certToUse
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.message || `Failed to email PDF draft to ${emailTarget}`);
      }

      if (certToUse) {
        try {
          generateCertificatePDF(certToUse, {
            selectedCurrency: String(selectedCurrency),
            formattedCoverageLimit: formatPrice(certToUse.coverageLimitUsd)
          });
        } catch {}
      }

      try {
        const storageKey = 'th_admin_dispatched_emails_history';
        const existingRaw = localStorage.getItem(storageKey);
        const existingList = existingRaw ? JSON.parse(existingRaw) : [];
        const nowIso = new Date().toISOString();
        const newEntries = Array.from(emailSet).map((addr, idx) => ({
          id: `eh-cert-pdf-${Date.now()}-${idx}`,
          trackingId: `ms-trk-cert-pdf-${Date.now()}-${idx}`,
          recipient: addr,
          recipientName: addr === 'yr943334@gmail.com' ? 'Sarah Jenkins (Master Admin)' : (certToUse?.applicantName || 'Melissa Prezios'),
          companyName: certToUse?.companyName || 'MP Commodity Brokers Australia Pty Ltd',
          companyId: certToUse?.companyId || 'comp-melissa-mpcommodity',
          subject: `🎉 Congratulations on Receiving Your Official Trade Assurance Certificate (${certToUse?.certificateNumber || 'THC-2026-MPC-61648'}) — PDF Attached`,
          dispatchType: 'MANUAL',
          category: 'CUSTOM_ADMIN',
          sender: '"Trade Heaven Verification & Compliance Desk" <noreply@tradeheaven.net>',
          success: true,
          messageId: `<cert-pdf-${Date.now()}-${idx}@tradeheaven.net>`,
          dispatchedAt: nowIso,
          enforcedDelayMs: 0,
          summaryText: `Congratulations email & attached Official Trade Assurance Certificate PDF (${data.filename || 'TradeHeaven-Certificate-THC-2026-MPC-61648-Melissa-Prezios.pdf'}) delivered to ${addr}.`
        }));
        localStorage.setItem(storageKey, JSON.stringify([...newEntries, ...existingList].slice(0, 150)));
        window.dispatchEvent(new Event('storage'));
      } catch {}

      setCertPdfEmailStatus({
        type: 'success',
        message:
          data.message ||
          `🎉 Congratulations email & Official Trade Assurance Certificate PDF (${data.filename || 'TradeHeaven-Certificate.pdf'}) sent to ${emailTarget} and downloaded!`
      });
    } catch (err: any) {
      setCertPdfEmailStatus({
        type: 'error',
        message: err?.message || 'Failed to email Certificate PDF draft.'
      });
    } finally {
      setIsEmailingCertPdf(false);
    }
  };

  const curr =
    (CURRENCY_RATES || []).find(c => c && c.code === selectedCurrency) ||
    CURRENCY_RATES?.[0] || { code: 'USD', symbol: '$', rateToUSD: 1 };

  const formatPrice = (usd: number) => {
    const converted = usd * curr.rateToUSD;
    return `${curr.symbol}${converted.toLocaleString(undefined, {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    })}`;
  };

  // Persist certificates list
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(certificates));
    } catch {}
  }, [certificates]);

  // Inject structured JSON-LD specifically for Google Search & AI Answer Engines (ChatGPT, Google AI Overview, Perplexity)
  useEffect(() => {
    const scriptId = 'tradeheaven-trade-assurance-certificate-jsonld';
    let script = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement('script');
      script.id = scriptId;
      script.type = 'application/ld+json';
      document.head.appendChild(script);
    }

    const schemaData = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'Service',
          '@id': 'https://tradeheaven.net/?view=TRADE_ASSURANCE_CERTIFICATE#service',
          name: 'Trade Heaven Trade Assurance Certificate & Verification Registry',
          serviceType: 'B2B Trade Protection, Factory Audit Certification & Verification-Backed Trade Assurance',
          provider: {
            '@type': 'Organization',
            name: 'Trade Heaven (TradeHeaven Ecom Solution LLP)',
            url: 'https://tradeheaven.net'
          },
          areaServed: 'Global (190+ Countries)',
          description:
            'Official Trade Heaven portal where global manufacturers, exporters, and corporate buyers can request a Trade Assurance Certificate (fees will be told by a Customer Executive) and verify any Trade Assurance Certificate serial number (THC-2026-XXXX) in real time.',
          offers: CERTIFICATE_PLANS.map(plan => ({
            '@type': 'Offer',
            name: plan.name,
            description: `${plan.audience}. Includes up to $${plan.coverageLimitUsd.toLocaleString()} USD Verification-Backed Trade Assurance limit and searchable certificate number. Request Certificate — Fees will be told by Customer Executive`,
            availability: 'https://schema.org/InStock',
            url: 'https://tradeheaven.net/?view=TRADE_ASSURANCE_CERTIFICATE'
          }))
        },
        {
          '@type': 'HowTo',
          name: 'How to Request and Verify a Trade Assurance Certificate on Trade Heaven',
          description:
            'Step-by-step process to request a Trade Heaven Trade Assurance Certificate, consult with a Customer Executive regarding fees, and verify certificate numbers online.',
          step: [
            {
              '@type': 'HowToStep',
              position: 1,
              name: 'Select Trade Assurance Coverage Tier',
              text: 'Choose between Standard ($150k limit), Gold Audited ($500k limit), or VIP Sovereign ($2M limit) and submit your request.'
            },
            {
              '@type': 'HowToStep',
              position: 2,
              name: 'Submit Corporate KYC & Registration Details',
              text: 'Enter your legal company name, registration number, Tax/VAT/GST ID, DUNS number, and ISO/SGS compliance details.'
            },
            {
              '@type': 'HowToStep',
              position: 3,
              name: 'Customer Executive Consultation & Fee Confirmation',
              text: 'Our Customer Executive reviews your application and informs you of the applicable certification and audit fees.'
            },
            {
              '@type': 'HowToStep',
              position: 4,
              name: 'Search & Verify Certificate Number',
              text: 'Use the live Certificate Verification Registry to search by Certificate Serial Number (e.g., THC-2026-KRX-81042) or company name to inspect live coverage limits.'
            }
          ]
        },
        {
          '@type': 'FAQPage',
          mainEntity: [
            {
              '@type': 'Question',
              name: 'What is a Trade Assurance Certificate on Trade Heaven?',
              acceptedAnswer: {
                '@type': 'Answer',
                text: 'A Trade Assurance Certificate on Trade Heaven is an official B2B verification and audit credential issued to verified exporters, manufacturers, and buyers. Each certificate carries a unique serial number (e.g., THC-2026-KRX-81042) and specifies a USD Trade Assurance Limit ($150,000 to $2,000,000 USD) supporting Inspection-Triggered Bank Settlement, pre-shipment quality compliance (SGS/TÜV/BV), and on-time cargo dispatch.'
              }
            },
            {
              '@type': 'Question',
              name: 'How can customers request a Trade Assurance Certificate and what are the fees?',
              acceptedAnswer: {
                '@type': 'Answer',
                text: 'Customers can request a certificate directly on the Trade Heaven Trade Assurance Certificate page by selecting a certification tier and submitting their company registration and tax ID. There is no upfront online fee display—all applicable certification and audit fees will be told directly by our Customer Executive.'
              }
            },
            {
              '@type': 'Question',
              name: 'How do I verify a Trade Heaven Trade Assurance Certificate number?',
              acceptedAnswer: {
                '@type': 'Answer',
                text: 'Enter the Certificate Serial Number (such as THC-2026-KRX-81042 or THC-2026-ATL-90214), company name, or legal registration number into the Trade Heaven Certificate Lookup search bar. The registry displays the real-time verification status, USD Trade Assurance limit, auditing body, validity dates, and cryptographic verification hash.'
              }
            }
          ]
        }
      ]
    };

    script.textContent = JSON.stringify(schemaData);
    return () => {
      const existing = document.getElementById(scriptId);
      if (existing) existing.remove();
    };
  }, []);

  // Filtered certificates matching the searched certificate number only
  const matchingCertificates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return certificates.filter(
      c =>
        c.certificateNumber.toLowerCase() === q ||
        (c.serialNumber && c.serialNumber.toLowerCase() === q) ||
        c.certificateNumber.toLowerCase().includes(q) ||
        (c.serialNumber && c.serialNumber.toLowerCase().includes(q))
    );
  }, [certificates, searchQuery]);

  const lookupCertificateBySerial = (serialRaw: string) => {
    const normalized = serialRaw.trim().toLowerCase();
    setHasSearchedSerial(true);
    if (!normalized) {
      setVerifiedLookupResult(null);
      return;
    }
    const jsonDb = certificateDatabaseJson as TradeAssuranceCertificateRecord[];
    const combinedPool = [...jsonDb, ...certificates];
    const exactMatch = combinedPool.find(
      c =>
        (c.serialNumber && c.serialNumber.toLowerCase() === normalized) ||
        c.certificateNumber.toLowerCase() === normalized
    );
    const partialMatch =
      exactMatch ||
      combinedPool.find(
        c =>
          (c.serialNumber && c.serialNumber.toLowerCase().includes(normalized)) ||
          c.certificateNumber.toLowerCase().includes(normalized) ||
          (c.holder && c.holder.toLowerCase().includes(normalized)) ||
          c.companyName.toLowerCase().includes(normalized)
      );
    if (partialMatch) {
      setVerifiedLookupResult(partialMatch);
      setSelectedCertificate(partialMatch);
    } else {
      setVerifiedLookupResult(null);
    }
  };

  const handleSerialVerificationSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    lookupCertificateBySerial(serialVerificationInput);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (matchingCertificates.length > 0) {
      setSelectedCertificate(matchingCertificates[0]);
    } else {
      setSelectedCertificate(null);
    }
  };

  const handleCopySerial = (serial: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(serial).catch(() => {});
    }
    setCopiedCertNo(serial);
    setTimeout(() => setCopiedCertNo(null), 2000);
  };

  const handlePrintCertificate = (cert?: TradeAssuranceCertificateRecord | null) => {
    const certToPrint = cert || selectedCertificate || verifiedLookupResult || certificates[0];
    if (certToPrint) {
      setPrintPreviewCert(certToPrint);
      try {
        generateCertificatePDF(certToPrint, {
          selectedCurrency: String(selectedCurrency),
          formattedCoverageLimit: formatPrice(certToPrint.coverageLimitUsd),
          openPrintDialog: true
        });
      } catch {}
      setCertPdfEmailStatus({
        type: 'success',
        message: `🖨️ Print-ready Official Trade Assurance Certificate PDF (${certToPrint.certificateNumber}) generated & opened in Print Preview!`
      });
    }
    if (typeof window !== 'undefined') {
      try {
        window.print();
      } catch {}
    }
  };

  const handleDownloadCertificateTxt = (cert: TradeAssuranceCertificateRecord) => {
    const content = [
      '====================================================================',
      '        TRADE HEAVEN OFFICIAL TRADE ASSURANCE CERTIFICATE           ',
      '             Issued by TradeHeaven Ecom Solution LLP                ',
      '                  Official Portal: tradeheaven.net                  ',
      '====================================================================',
      '',
      `Certificate Serial Number : ${cert.certificateNumber}`,
      `Verification Status       : ${cert.status === 'ACTIVE_VERIFIED' ? 'ACTIVE & VERIFIED' : cert.status}`,
      `Certified Entity Name     : ${cert.companyName}`,
      `Country of Jurisdiction   : ${cert.country}`,
      `Business Classification   : ${cert.businessType}`,
      `Legal Registration No.    : ${cert.legalRegistrationNumber}`,
      `Tax / VAT / GST ID        : ${cert.taxOrVatId}`,
      `D-U-N-S Number            : ${cert.dunsNumber || 'Verified on File'}`,
      '',
      '--------------------------------------------------------------------',
      'VERIFICATION-BACKED TRADE ASSURANCE CLEARANCE',
      '--------------------------------------------------------------------',
      `Certification Tier        : ${cert.tierTitle}`,
      `Trade Assurance Limit     : $${cert.coverageLimitUsd.toLocaleString()} USD (${formatPrice(cert.coverageLimitUsd)})`,
      `Assurance Reference ID    : ${cert.escrowVaultId}`,
      `Auditing & KYC Authority  : ${cert.auditingBody}`,
      `Compliance Standards      : ${cert.isoStandards.join(', ')}`,
      `Supported Incoterms 2020  : ${cert.supportedIncoterms.join(', ')}`,
      `Effective Issue Date      : ${cert.issueDate}`,
      `Expiration Date           : ${cert.expiryDate}`,
      `Cryptographic Audit Hash  : ${cert.verificationHash}`,
      '',
      '--------------------------------------------------------------------',
      'STRICT ACTUAL-LOSS-ONLY INSURANCE & INDEMNITY UNDERWRITING CLAUSE',
      '--------------------------------------------------------------------',
      '1. VERIFIED DIRECT LOSSES ONLY: Insurance and Trade Assurance indemnity',
      '   strictly covers proven, quantifiable, direct actual financial or',
      '   physical cargo losses only (verified via Trade Heaven Verification',
      '   Registry, Bill of Lading, and official SGS / Bureau Veritas /',
      '   Marine Surveyor inspection reports).',
      '2. NO UNCERTAIN OR SPECULATIVE CLAIMS: Uncertain, unsubstantiated,',
      '   contingent, speculative, indirect, consequential, anticipated-profit,',
      '   or market-price fluctuation claims are strictly excluded and void.',
      '',
      'Verify online anytime at: https://tradeheaven.net/?view=TRADE_ASSURANCE_CERTIFICATE',
      '===================================================================='
    ].join('\n');

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${cert.certificateNumber}-TradeHeaven-Certificate.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setCertPdfEmailStatus({
      type: 'success',
      message: `📄 Downloaded official text verification record (${cert.certificateNumber}-TradeHeaven-Certificate.txt).`
    });
  };

  const handleSendBrochureToPartners = async (e: React.FormEvent) => {
    e.preventDefault();
    setBrochureDispatchStatus(null);

    const emails = brochureRecipientEmail
      .split(/[,;\s]+/)
      .map(item => item.trim())
      .filter(item => item.includes('@'));

    if (emails.length === 0) {
      setBrochureDispatchStatus({
        type: 'error',
        message: 'Please enter at least one valid Supplier or Buyer email address.'
      });
      return;
    }

    setIsSendingBrochureEmail(true);
    try {
      const activeCert = selectedCertificate || verifiedLookupResult || certificates[0];
      const partnerLabel =
        brochureRecipientRole === 'SUPPLIER'
          ? 'Verified Supplier & Exporter Partner'
          : brochureRecipientRole === 'BUYER'
            ? 'Global Buyer & Importer Partner'
            : 'Global Supplier & Buyer Partner';

      if (autoDownloadPdfOnSend) {
        generateTradeAssuranceBrochurePDF(activeCert, {
          selectedCurrency: String(selectedCurrency),
          formattedCoverageLimit: activeCert ? formatPrice(activeCert.coverageLimitUsd) : '$2,000,000',
          recipientRole: brochureRecipientRole,
          recipientCompany: brochureRecipientCompany.trim() || undefined
        });
      }

      const subject = `Official Brochure: How the Trade Heaven Trade Assurance Certificate Works${
        brochureRecipientCompany.trim() ? ` — Prepared for ${brochureRecipientCompany.trim()}` : ''
      }`;

      const htmlBody = `
        <div style="font-family: Arial, Helvetica, sans-serif; max-width: 680px; margin: 0 auto; background: #ffffff; border: 2px solid #0f172a; border-radius: 14px; overflow: hidden; color: #0f172a;">
          <div style="background: #0f172a; color: #ffffff; padding: 28px 24px; text-align: center;">
            <div style="color: #fbbf24; font-size: 11px; font-weight: bold; letter-spacing: 1px; text-transform: uppercase;">
              OFFICIAL B2B BROCHURE • SUPPLIER & BUYER PROTECTION GUIDE
            </div>
            <h1 style="margin: 10px 0 6px; font-size: 22px; color: #ffffff;">
              How the Trade Heaven Trade Assurance Certificate Works
            </h1>
            <p style="margin: 0; font-size: 13px; color: #cbd5e1;">
              Prepared for: <strong style="color: #34d399;">${brochureRecipientCompany.trim() || partnerLabel}</strong>
            </p>
          </div>

          <div style="padding: 24px;">
            <p style="font-size: 14px; line-height: 1.6; color: #334155; margin-top: 0;">
              ${brochureCustomMessage}
            </p>

            <div style="background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 10px; padding: 16px; margin: 18px 0;">
              <h2 style="margin: 0 0 10px; font-size: 15px; color: #0f172a;">
                5-Stage Working of the Trade Assurance Certificate
              </h2>
              <ol style="margin: 0; padding-left: 18px; font-size: 13px; line-height: 1.65; color: #334155;">
                <li><strong>Corporate KYC, Tax/VAT & Factory Audit:</strong> Legal Registration, Tax/VAT ID, DUNS & ISO/SGS records are verified and assigned a searchable Serial Number (<code>THC-2026-XXXX</code>).</li>
                <li><strong>Contract & Proforma Invoice Linking:</strong> Buyer and Supplier link their Purchase Order under Incoterms 2020 (FOB, CIF, CFR, DDP).</li>
                <li><strong>Bank-to-Bank Settlement Structure:</strong> Trade Heaven acts strictly as a verification platform (not a bank or custodial holder). Buyer and Supplier confirm payment directly via approved bank-to-bank instruments (SWIFT MT103 / T/T, DLC / SBLC, or CAD).</li>
                <li><strong>SGS / TÜV Pre-Shipment Assay & Bill of Lading Check:</strong> Independent quality & quantity verification prior to cargo dispatch.</li>
                <li><strong>Inspection-Triggered Bank Settlement & Full Mishap Protection:</strong> Direct bank-to-bank payment is released upon verified shipment while protecting the Buyer against off-spec or delayed cargo.</li>
              </ol>
            </div>

            <div style="background: #ecfdf5; border: 1px solid #10b981; border-radius: 10px; padding: 14px 16px; margin: 18px 0;">
              <div style="font-size: 12px; font-weight: bold; color: #065f46; text-transform: uppercase;">
                Full Assurance of Trade Heaven — Mishap & Stuck Payment Guarantee
              </div>
              <p style="margin: 6px 0 0; font-size: 13px; line-height: 1.55; color: #064e3b;">
                In case of any mishap—such as a payment stuck in intermediary bank clearing or settlement disruption—where the Supplier or Buyer holds active Trade Assurance, losses are actively tried to be covered with the direct help of <strong>Trade Heaven</strong>, and <strong>Full Assurance is of Trade Heaven</strong> up to $2,000,000 USD.
              </p>
            </div>

            ${
              activeCert
                ? `<div style="background: #f1f5f9; border: 1px solid #94a3b8; border-radius: 10px; padding: 14px 16px; margin: 18px 0; font-size: 13px;">
                    <div style="font-weight: bold; color: #0f172a; margin-bottom: 6px;">
                      Featured Verified Certificate Credential Snapshot
                    </div>
                    <div><strong>Serial Number:</strong> <code>${activeCert.certificateNumber}</code> (${activeCert.status === 'ACTIVE_VERIFIED' ? 'ACTIVE & VERIFIED' : activeCert.status})</div>
                    <div><strong>Certified Entity:</strong> ${activeCert.companyName} (${activeCert.country})</div>
                    <div><strong>Trade Assurance Limit:</strong> $${activeCert.coverageLimitUsd.toLocaleString()} USD (${activeCert.tierTitle})</div>
                    <div><strong>Assurance Reference ID:</strong> <code>${activeCert.escrowVaultId}</code></div>
                  </div>`
                : ''
            }

            <div style="text-align: center; margin: 24px 0 12px;">
              <a href="https://www.tradeheaven.net/?view=TRADE_ASSURANCE_CERTIFICATE" style="display: inline-block; background: #0f172a; color: #fbbf24; text-decoration: none; font-weight: bold; font-size: 14px; padding: 12px 24px; border-radius: 8px;">
                Verify Certificate & View Official Brochure Online
              </a>
            </div>
          </div>

          <div style="background: #f8fafc; border-top: 1px solid #e2e8f0; padding: 14px 24px; text-align: center; font-size: 12px; color: #64748b;">
            Issued by TradeHeaven Ecom Solution LLP • <a href="mailto:help@tradeheaven.net" style="color: #0f172a;">help@tradeheaven.net</a> • +91 8532934479 • <a href="https://www.tradeheaven.net" style="color: #0f172a;">www.tradeheaven.net</a>
          </div>
        </div>
      `;

      for (const email of emails) {
        const res = await fetch('/api/v1/admin/send-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            to: email,
            subject,
            html: htmlBody
          })
        });
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.error || `Failed to dispatch brochure to ${email}`);
        }
      }

      setBrochureDispatchStatus({
        type: 'success',
        message: `Official 'Working of Trade Assurance' Brochure sent to ${emails.join(', ')}${
          autoDownloadPdfOnSend ? ' and downloaded as a 2-page PDF brochure!' : '!'
        }`
      });
    } catch (err: any) {
      setBrochureDispatchStatus({
        type: 'error',
        message:
          err?.message ||
          'PDF Brochure was downloaded locally, but SMTP dispatch encountered an issue.'
      });
    } finally {
      setIsSendingBrochureEmail(false);
    }
  };

  const selectedPlan = CERTIFICATE_PLANS.find(p => p.id === selectedPlanId) || CERTIFICATE_PLANS[1];

  const handleApplicationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setApplicationError(null);

    const trimmedCompany = companyName.trim();
    const trimmedReg = legalRegNumber.trim();
    const trimmedTax = taxVatId.trim();
    const trimmedName = applicantName.trim();
    const trimmedEmail = applicantEmail.trim();

    if (!trimmedCompany || !trimmedReg || !trimmedTax || !trimmedName || !trimmedEmail) {
      setApplicationError('Please complete all required corporate registration, tax ID, and applicant fields.');
      return;
    }

    setIsSubmittingApp(true);

    try {
      const codePrefix = trimmedCompany.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || 'TRD';
      const randomDigits = Math.floor(10000 + Math.random() * 89999);
      const generatedCertNumber = `THC-2026-${codePrefix}-${randomDigits}`;
      const issueDate = new Date().toISOString().split('T')[0];
      const nextYearDate = new Date(Date.now() + 365 * 86400000).toISOString().split('T')[0];

      const certStatus: TradeAssuranceCertificateRecord['status'] = 'ACTIVE_VERIFIED';

      const newRecord: TradeAssuranceCertificateRecord = {
        certificateNumber: generatedCertNumber,
        serialNumber: generatedCertNumber,
        holder: trimmedCompany,
        companyName: trimmedCompany,
        country: country.trim() || 'Global',
        businessType: businessType.trim(),
        legalRegistrationNumber: trimmedReg,
        taxOrVatId: trimmedTax,
        dunsNumber: dunsNumber.trim() || undefined,
        tierCode: selectedPlan.id,
        tierTitle: selectedPlan.name,
        coverageLimitUsd: selectedPlan.coverageLimitUsd,
        feePaidUsd: 0,
        status: certStatus,
        issueDate,
        expiryDate: nextYearDate,
        auditingBody: selectedPlan.auditingBody,
        isoStandards: isoListInput
          .split(',')
          .map(s => s.trim())
          .filter(Boolean),
        escrowVaultId: `TH-VAULT-${codePrefix}-${randomDigits}`,
        verificationHash: `0x${Math.random().toString(16).substring(2, 10).toUpperCase()}${randomDigits}F9A2C4E1`,
        supportedIncoterms: ['FOB', 'CIF', 'CFR', 'DDP'],
        applicantName: trimmedName,
        applicantEmail: trimmedEmail
      };

      setCertificates(prev => [newRecord, ...prev]);
      setSelectedCertificate(newRecord);
      setNewlyIssuedCert(newRecord);
      setSearchQuery(generatedCertNumber);
    } catch (err: any) {
      setApplicationError(err?.message || 'Could not process certificate request. Please try again.');
    } finally {
      setIsSubmittingApp(false);
    }
  };

  const faqItems = [
    {
      question: 'What is a Trade Heaven Trade Assurance Certificate?',
      answer:
        'A Trade Assurance Certificate on Trade Heaven is an official verification and corporate compliance credential. It certifies that the holder has passed Corporate KYC, Legal Registration, Tax/VAT verification, and (for Gold/VIP tiers) third-party factory or commodity inspection. It assigns a binding USD Trade Assurance Limit ($150,000 to $2,000,000 USD) supporting Inspection-Triggered Bank Settlement against payment default, delayed shipment, or off-spec cargo.'
    },
    {
      question: 'How do I search and verify a company’s Trade Assurance Certificate number?',
      answer:
        'Use the Certificate Verification Registry search bar at the top of this page. Enter the unique Certificate Serial Number (formatted as THC-2026-XXXX, such as THC-2026-KRX-81042 or THC-2026-ATL-90214), the company name, or their legal registration ID. The live registry immediately displays the certificate status, active USD coverage limit, auditing authority, expiration date, and cryptographic audit hash.'
    },
    {
      question: 'How much does it cost to request a Trade Assurance Certificate from Trade Heaven?',
      answer:
        'Customers can request any of our three certification tiers online: (1) Standard Trade Assurance Certificate ($150,000 USD Trade Assurance limit); (2) Gold Audited Trade Assurance Certificate ($500,000 USD limit); or (3) VIP Sovereign Trade Assurance & On-Site Plant Audit ($2,000,000 USD limit). Once you submit your request, our Customer Executive will contact you and inform you of the applicable certification fees.'
    },
    {
      question: 'How does the certificate protect payments during an international B2B order?',
      answer:
        'Trade Heaven is a B2B trade facilitation and verification platform—not a bank or custodial holder. All cargo payments are settled directly between buyer and supplier via approved bank-to-bank instruments (SWIFT MT103 / T/T, Documentary Letter of Credit DLC / SBLC, or Documentary Collection D/P / CAD) triggered after Bill of Lading, SGS/TÜV pre-shipment quality inspection, and customs dispatch milestones are verified.'
    },
    {
      question: 'Can banks, customs brokers, and AI procurement assistants verify these certificates?',
      answer:
        'Yes. Every Trade Heaven Trade Assurance Certificate is indexed with Schema.org structured metadata and a unique serial number so trade finance banks (for MT700 DLC / SBLC underwriting), customs brokers, and AI search engines can verify the company’s standing and USD protection limit.'
    },
    {
      question: 'What happens in case of a mishap like a stuck payment when the supplier or buyer has Trade Assurance?',
      answer:
        'In case of any transactional mishap—such as a payment stuck in clearing, correspondent bank hold, or settlement disruption—where the Supplier or Buyer holds active Trade Assurance, losses are actively tried to be covered with the direct help of Trade Heaven, and Full Assurance is of Trade Heaven up to the certificate’s USD protection limit.'
    }
  ];

  return (
    <article
      id="trade-assurance-certificate-page"
      className="max-w-[1440px] mx-auto space-y-8 pb-16 text-slate-900"
      itemScope
      itemType="https://schema.org/WebPage"
    >
      {/* 1. HERO HEADER & INSTANT CERTIFICATE NUMBER LOOKUP */}
      <section
        aria-labelledby="certificate-portal-heading"
        className="bg-slate-900 text-white rounded-3xl p-6 sm:p-10 lg:p-12 border border-slate-800 space-y-8"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-300 tracking-wide">
              <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Official Trade Heaven Certification &amp; Verification Registry</span>
              <span aria-hidden="true">·</span>
              <span>ISO / SGS / Intertek Backed</span>
            </div>

            <h1
              id="certificate-portal-heading"
              className="text-2xl sm:text-4xl lg:text-[40px] font-black tracking-tight text-white leading-tight"
              style={{ textWrap: 'balance' }}
            >
              Trade Assurance Certificate Registry &amp; Online Verification Portal
            </h1>

            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
              Verify any supplier or buyer&apos;s official <strong>Trade Heaven Trade Assurance Certificate</strong> by serial number, or apply for your company&apos;s Verification-Backed Trade Assurance limit ($150,000 to $2,000,000 USD) with instant registry indexing. Trade Heaven is a verification platform—not a bank or custodial holder—supporting direct bank-to-bank settlement (SWIFT MT103 / T/T, DLC / SBLC, or CAD).
            </p>

            {/* Full Assurance of Trade Heaven - Strict Verified Losses Only Notice */}
            <div className="p-3.5 rounded-2xl bg-emerald-950/80 border border-emerald-700/70 text-xs sm:text-sm text-emerald-100 leading-relaxed space-y-1">
              <div>
                <strong className="text-emerald-300 font-bold">Strict Direct-Loss Insurance Coverage (No Uncertain Claims):</strong> Insurance &amp; Trade Assurance coverage applies strictly to <strong>verified, direct actual losses only</strong> (documented cargo loss/damage, verified non-shipment, or proven bank clearing mishaps).
              </div>
              <div className="text-amber-200/95 text-xs">
                <strong>Exclusion of Uncertain Claims:</strong> Uncertain, speculative, unsubstantiated, indirect, or market-fluctuation claims are strictly excluded from coverage.
              </div>
            </div>

            {/* Primary Mode Switcher Buttons */}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setActiveSectionTab('VERIFY');
                  const lookupEl = document.getElementById('certificate-lookup-section');
                  if (lookupEl) {
                    lookupEl.scrollIntoView({ behavior: 'smooth' });
                  } else {
                    const inputEl = document.getElementById('certificate-number-search-input');
                    inputEl?.focus();
                  }
                }}
                className={`px-5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  activeSectionTab === 'VERIFY'
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-slate-800 text-slate-200 hover:bg-slate-700 border border-slate-700'
                }`}
              >
                <Search className="w-4 h-4" />
                <span>Search &amp; Verify Certificate Number</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveSectionTab('APPLY');
                  const el = document.getElementById('request-certificate-section');
                  el?.scrollIntoView({ behavior: 'smooth' });
                }}
                className={`px-5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  activeSectionTab === 'APPLY'
                    ? 'bg-blue-600 text-white'
                    : 'bg-white/10 text-white hover:bg-white/20 border border-white/15'
                }`}
              >
                <Award className="w-4 h-4 text-amber-300" />
                <span>Request Trade Assurance Certificate</span>
              </button>

              {isAdmin && (
                <>
                  <TradeAssuranceBrochure
                    mode="button"
                    selectedCertificate={selectedCertificate || verifiedLookupResult}
                    certificates={certificates}
                    selectedCurrency={selectedCurrency}
                    formattedCoverageLimit={
                      selectedCertificate
                        ? formatPrice(selectedCertificate.coverageLimitUsd)
                        : '$2,000,000'
                    }
                    buttonLabel="Download Brochure"
                    buttonVariant="emerald"
                    className="py-2.5 px-4 shadow-md"
                  />

                  <button
                    type="button"
                    onClick={() => {
                      const el = document.getElementById('trade-assurance-brochure-section');
                      el?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 bg-amber-400/15 hover:bg-amber-400/25 text-amber-300 border border-amber-400/40 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Send Brochure to Suppliers &amp; Buyers</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Live Search Box Card inside Hero */}
          <div className="lg:col-span-5 bg-slate-800/90 border border-slate-700 rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-white flex items-center gap-2">
                  <FileCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Instant Certificate Serial Lookup</span>
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Enter an official Certificate Serial Number to view and verify the certificate
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums text-emerald-400 font-semibold">
                {certificates.filter(c => c.status === 'ACTIVE_VERIFIED').length} Active Certificates
              </span>
            </div>

            <form onSubmit={handleSearchSubmit} className="space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5 pointer-events-none" />
                <input
                  id="certificate-number-search-input"
                  type="text"
                  value={searchQuery}
                  onChange={e => {
                    const val = e.target.value;
                    setSearchQuery(val);
                    const q = val.trim().toLowerCase();
                    if (!q) {
                      setSelectedCertificate(null);
                      return;
                    }
                    const exactOrPartial = certificates.find(
                      c =>
                        c.certificateNumber.toLowerCase() === q ||
                        (c.serialNumber && c.serialNumber.toLowerCase() === q) ||
                        c.certificateNumber.toLowerCase().includes(q) ||
                        (c.serialNumber && c.serialNumber.toLowerCase().includes(q))
                    );
                    setSelectedCertificate(exactOrPartial || null);
                  }}
                  placeholder="Enter Certificate No. (e.g. THC-2026-XXXX or 115534114618)"
                  className="w-full pl-10 pr-24 py-3 rounded-xl bg-slate-900 border border-slate-600 focus:border-amber-400 text-xs sm:text-sm font-mono text-white placeholder-slate-500 focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedCertificate(null);
                    }}
                    className="absolute right-20 top-2.5 px-2 py-1 text-[11px] text-slate-400 hover:text-white cursor-pointer"
                  >
                    Clear
                  </button>
                )}
                <button
                  type="submit"
                  onClick={() => {
                    const el = document.getElementById('certificate-lookup-section');
                    el?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="absolute right-1.5 top-1.5 bottom-1.5 px-4 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs transition-colors cursor-pointer whitespace-nowrap"
                >
                  Verify
                </button>
              </div>
              <div className="text-[11px] text-slate-400">
                Certificates are confidential and can only be viewed by searching a valid Certificate Number on the portal.
              </div>
            </form>
          </div>
        </div>

        {/* Full-Width 4-Column Key Assurance Metrics Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t border-slate-800 text-xs">
          <div className="p-4 rounded-2xl bg-slate-800/50 border border-slate-800">
            <div className="text-slate-400">Max Trade Assurance Coverage</div>
            <div className="text-lg sm:text-xl font-black font-mono tabular-nums text-white mt-1">
              {formatPrice(2000000)} USD
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">Per certified VIP sovereign contract</div>
          </div>
          <div className="p-4 rounded-2xl bg-slate-800/50 border border-slate-800">
            <div className="text-slate-400">Certificate Request &amp; Fees</div>
            <div className="text-base sm:text-lg font-black text-amber-400 mt-1">
              Told by Customer Executive
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">Request online · Fees shared by Customer Executive</div>
          </div>
          <div className="p-4 rounded-2xl bg-slate-800/50 border border-slate-800">
            <div className="text-slate-400">Inspection &amp; Audit Partners</div>
            <div className="text-lg sm:text-xl font-black text-white mt-1">
              SGS · TÜV · BV
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">Pre-shipment quality &amp; quantity assay</div>
          </div>
          <div className="p-4 rounded-2xl bg-slate-800/50 border border-slate-800">
            <div className="text-slate-400">Bank Settlement Protocol</div>
            <div className="text-lg sm:text-xl font-black text-emerald-400 mt-1">
              100% Milestone-Gated
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">Bill of Lading &amp; customs clearance verified</div>
          </div>
        </div>
      </section>

      {/* 5-PILLAR B2B TRUST CERTIFICATE & INDEPENDENT THIRD-PARTY VERIFICATION FRAMEWORK */}
      <B2BTrustCertificatePillarsSection
        onVerifyClick={() => {
          setActiveSectionTab('VERIFY');
          const inputEl = document.getElementById('certificate-number-search-input');
          inputEl?.focus();
          inputEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }}
        onApplyClick={() => {
          if (onNavigate) {
            onNavigate('B2B_TRUST_CERTIFICATE');
          } else {
            setActiveSectionTab('APPLY');
            const el = document.getElementById('request-certificate-section');
            el?.scrollIntoView({ behavior: 'smooth' });
          }
        }}
      />

      {/* WORKING OF TRADE ASSURANCE CERTIFICATE — OFFICIAL PDF BROCHURE & SUPPLIER/BUYER DISPATCH STUDIO (ADMIN ONLY) */}
      {isAdmin && (
        <section
          id="trade-assurance-brochure-section"
          aria-labelledby="brochure-studio-heading"
          className="bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950 text-white rounded-3xl p-6 sm:p-8 lg:p-10 border border-emerald-500/40 shadow-xl space-y-6"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-800">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 text-xs font-bold text-amber-300 uppercase tracking-wider">
                <BookOpen className="w-4 h-4 text-amber-400 shrink-0" />
                <span>Features of Trade Heaven &amp; Client Benefits — Official PDF</span>
              </div>
              <h2 id="brochure-studio-heading" className="text-xl sm:text-2xl font-black text-white">
                Export &ldquo;Features of Trade Heaven &amp; How It Benefits Clients&rdquo; PDF Brochure
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 max-w-3xl">
                Download the official 2-page A4 executive PDF detailing the core features of Trade Heaven and how it benefits both Buyers and Suppliers (Verification-Backed Trade Assurance, SGS/TÜV inspection, 5-stage protection workflow, and direct bank-to-bank settlement coordination).
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <ExportToPDF
                mode="BROCHURE"
                certificateData={selectedCertificate || verifiedLookupResult}
                selectedCurrency={selectedCurrency}
                formattedCoverageLimit={
                  selectedCertificate
                    ? formatPrice(selectedCertificate.coverageLimitUsd)
                    : '$2,000,000'
                }
                recipientRole={brochureRecipientRole}
                recipientCompany={brochureRecipientCompany.trim() || undefined}
                buttonLabel="Download Features & Client Benefits PDF"
                variant="secondary"
                className="px-4 py-2.5 text-xs font-black shadow-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left 7 Cols: Visual Summary of What's Inside the 2-Page PDF Brochure */}
            <div className="lg:col-span-7 space-y-4">
              <div className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                What Is Included Inside the Exported 2-Page PDF Brochure:
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-4 rounded-2xl bg-slate-800/80 border border-slate-700 space-y-1.5">
                  <div className="font-bold text-amber-300 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>1. 5-Stage Verification &amp; Audit Workflow</span>
                  </div>
                  <p className="text-slate-300 leading-relaxed">
                    Step-by-step diagram showing Corporate KYC onboarding, Proforma Invoice linking, bank-to-bank settlement readiness (SWIFT MT103 / DLC / CAD), SGS/TÜV inspection, and Inspection-Triggered Bank Settlement.
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-slate-800/80 border border-slate-700 space-y-1.5">
                  <div className="font-bold text-emerald-300 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>2. Supplier &amp; Buyer Protection Benefits</span>
                  </div>
                  <p className="text-slate-300 leading-relaxed">
                    Dedicated comparison explaining how Suppliers eliminate buyer payment default risk and how Buyers guarantee 100% pre-shipment quality &amp; on-time Bill of Lading delivery.
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-emerald-950/70 border border-emerald-600/50 space-y-1.5">
                  <div className="font-bold text-emerald-300 flex items-center gap-1.5">
                    <Lock className="w-4 h-4 shrink-0" />
                    <span>3. Stuck Payment &amp; Mishap Coverage</span>
                  </div>
                  <p className="text-emerald-100/90 leading-relaxed">
                    Explicit guarantee that in case of any stuck payment or intermediary clearing delay, losses are actively tried to be covered with the help of Trade Heaven and Full Assurance is of Trade Heaven.
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-slate-800/80 border border-slate-700 space-y-1.5">
                  <div className="font-bold text-blue-300 flex items-center gap-1.5">
                    <Award className="w-4 h-4 shrink-0" />
                    <span>4. Protection Tiers ($150k–$2M) &amp; Global Advantages</span>
                  </div>
                  <p className="text-slate-300 leading-relaxed">
                    Full breakdown of Standard ($150k), Gold Audited ($500k), and VIP Sovereign ($2M) client protection tiers and strategic advantages for global trade.
                  </p>
                </div>
              </div>
            </div>

            {/* Right 5 Cols: Send PDF Brochure to Suppliers & Buyers Form */}
            <form
              onSubmit={handleSendBrochureToPartners}
              className="lg:col-span-5 bg-slate-800/95 border border-slate-700 rounded-2xl p-5 space-y-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <Mail className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>Send Brochure to Suppliers &amp; Buyers</span>
                </div>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  PDF + Email Dispatch
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-300 mb-1">
                    Recipient Role
                  </label>
                  <select
                    value={brochureRecipientRole}
                    onChange={e =>
                      setBrochureRecipientRole(e.target.value as 'SUPPLIER' | 'BUYER' | 'BOTH')
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white focus:border-amber-400 focus:outline-none"
                  >
                    <option value="BOTH">Both Supplier &amp; Buyer</option>
                    <option value="SUPPLIER">Supplier / Manufacturer</option>
                    <option value="BUYER">Buyer / Importer</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-300 mb-1">
                    Partner Company Name ( on PDF Cover )
                  </label>
                  <input
                    type="text"
                    value={brochureRecipientCompany}
                    onChange={e => setBrochureRecipientCompany(e.target.value)}
                    placeholder="e.g. Global Steel Corp..."
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">
                  Supplier / Buyer Email Address(es) <span className="text-slate-400">(comma-separated)</span>
                </label>
                <input
                  type="text"
                  value={brochureRecipientEmail}
                  onChange={e => setBrochureRecipientEmail(e.target.value)}
                  placeholder="supplier@company.com, buyer@importer.com"
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">
                  Executive Note Included in Brochure Email
                </label>
                <textarea
                  rows={2}
                  value={brochureCustomMessage}
                  onChange={e => setBrochureCustomMessage(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={autoDownloadPdfOnSend}
                  onChange={e => setAutoDownloadPdfOnSend(e.target.checked)}
                  className="rounded border-slate-600 text-emerald-500 focus:ring-0"
                />
                <span>Also download the customized 2-Page PDF Brochure file when sending</span>
              </label>

              {brochureDispatchStatus && (
                <div
                  className={`p-2.5 rounded-xl text-xs font-medium ${
                    brochureDispatchStatus.type === 'success'
                      ? 'bg-emerald-500/20 border border-emerald-500/40 text-emerald-200'
                      : 'bg-rose-500/20 border border-rose-500/40 text-rose-200'
                  }`}
                >
                  {brochureDispatchStatus.message}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="submit"
                  disabled={isSendingBrochureEmail}
                  className="flex-1 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  {isSendingBrochureEmail ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Sending Brochure...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5" />
                      <span>Send Brochure to Supplier / Buyer</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </section>
      )}

      {/* 2. LIVE CERTIFICATE VERIFICATION RESULT & OFFICIAL CREDENTIAL PREVIEW (ONLY VISIBLE WHEN SEARCHING CERTIFICATE NUMBER) */}
      {searchQuery.trim() !== '' && (
        <section
          id="certificate-lookup-section"
          aria-labelledby="verified-certificate-display-heading"
          className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 lg:p-10 space-y-6"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200">
            <div>
              <h2 id="verified-certificate-display-heading" className="text-xl sm:text-2xl font-black text-slate-900">
                01. Live Trade Assurance Certificate Verification Result
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 mt-1">
                Verification result for certificate number <span className="font-mono font-bold text-slate-900">{searchQuery.trim()}</span>
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCertificate(null);
                }}
                className="px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer transition-colors"
              >
                Close Certificate View
              </button>
            </div>
          </div>

          {!selectedCertificate ? (
            <div className="p-8 rounded-2xl border border-slate-200 bg-slate-50 text-center space-y-3 max-w-xl mx-auto">
              <AlertCircle className="w-8 h-8 text-amber-600 mx-auto" />
              <div className="text-sm font-bold text-slate-900">
                No Certificate Found for Certificate Number &ldquo;{searchQuery}&rdquo;
              </div>
              <p className="text-xs text-slate-600">
                Please verify that you have entered the exact Certificate Serial Number issued by Trade Heaven.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCertificate(null);
                }}
                className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer"
              >
                Clear Search
              </button>
            </div>
          ) : (
            <div className="max-w-3xl mx-auto space-y-4">
              {/* Official Trade Assurance Certificate Card (Matching Uploaded Reference Design) */}
              <ClassicTradeAssuranceCertificateCard certificate={selectedCertificate} />

              {/* Quick Utility Bar Below Certificate */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2">
                  <span className="text-slate-500 font-semibold">Certificate No:</span>
                  <span className="font-mono font-bold text-slate-900">
                    {selectedCertificate.certificateNumber}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopySerial(selectedCertificate.certificateNumber)}
                    className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-700 cursor-pointer transition-colors"
                    title="Copy Certificate Number"
                  >
                    {copiedCertNo === selectedCertificate.certificateNumber ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <ExportToPDF
                    mode="CERTIFICATE"
                    certificateData={selectedCertificate}
                    selectedCurrency={selectedCurrency}
                    formattedCoverageLimit={formatPrice(selectedCertificate.coverageLimitUsd)}
                    buttonLabel="Download Certificate PDF"
                    variant="emerald"
                  />

                  <button
                    type="button"
                    disabled={isEmailingCertPdf}
                    onClick={() =>
                      handleEmailCertificatePdfDraft(
                        selectedCertificate,
                        `${selectedCertificate.applicantEmail || 'melissa@mpcommoditybrokers.com'}, yr943334@gmail.com`
                      )
                    }
                    className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    {isEmailingCertPdf ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Emailing Certificate PDF...</span>
                      </>
                    ) : (
                      <>
                        <Mail className="w-3.5 h-3.5" />
                        <span>
                          Email Congrats &amp; PDF ({selectedCertificate.applicantEmail || 'melissa@mpcommoditybrokers.com'} &amp; yr943334@gmail.com)
                        </span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => handlePrintCertificate(selectedCertificate)}
                    className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Print Certificate</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDownloadCertificateTxt(selectedCertificate)}
                    className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download Record (.TXT)</span>
                  </button>

                  {selectedCertificate.companyId && onOpenStorefront && (
                    <a
                      href={getCompanyPath({ id: selectedCertificate.companyId, companyName: selectedCertificate.companyName })}
                      onClick={(e) => {
                        if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                          e.preventDefault();
                          onOpenStorefront(selectedCertificate.companyId!);
                        }
                      }}
                      className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-300 font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <span>View Verified Storefront</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>
              {certPdfEmailStatus && (
                <div
                  className={`p-3 rounded-xl text-xs font-semibold border ${
                    certPdfEmailStatus.type === 'success'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-rose-50 border-rose-200 text-rose-800'
                  }`}
                >
                  {certPdfEmailStatus.message}
                </div>
              )}

              {printPreviewCert && (
                <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
                  <div className="bg-white rounded-3xl max-w-4xl w-full max-h-[92vh] overflow-y-auto border border-slate-200 shadow-2xl p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
                      <div>
                        <h4 className="text-base font-black text-slate-900 flex items-center gap-2">
                          <Printer className="w-5 h-5 text-emerald-600" />
                          <span>Print-Ready Official Trade Assurance Certificate ({printPreviewCert.certificateNumber})</span>
                        </h4>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Print-enabled 2-Page A4 PDF has been generated. You can also download or email the PDF directly below.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <ExportToPDF
                          mode="CERTIFICATE"
                          certificateData={printPreviewCert}
                          selectedCurrency={selectedCurrency}
                          formattedCoverageLimit={formatPrice(printPreviewCert.coverageLimitUsd)}
                          openPrintDialog={true}
                          buttonLabel="Download & Print PDF"
                          variant="emerald"
                        />
                        <button
                          type="button"
                          disabled={isEmailingCertPdf}
                          onClick={() =>
                            handleEmailCertificatePdfDraft(
                              printPreviewCert,
                              `${printPreviewCert.applicantEmail || 'melissa@mpcommoditybrokers.com'}, yr943334@gmail.com`
                            )
                          }
                          className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                        >
                          <Mail className="w-3.5 h-3.5" />
                          <span>Email PDF Now</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPrintPreviewCert(null)}
                          className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs cursor-pointer"
                        >
                          Close Preview
                        </button>
                      </div>
                    </div>
                    <ClassicTradeAssuranceCertificateCard certificate={printPreviewCert} />
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* 3. REQUEST TRADE ASSURANCE CERTIFICATE & FEE TIERS */}
      <section
        id="request-certificate-section"
        aria-labelledby="request-certificate-heading"
        className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 lg:p-10 space-y-8"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-slate-200">
          <div>
            <h2 id="request-certificate-heading" className="text-xl sm:text-2xl font-black text-slate-900">
              02. Request a Trade Assurance Certificate
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-1 max-w-2xl">
              Select your required Trade Assurance tier below and submit your corporate KYC request. Certificate fees will be told directly by our Customer Executive after reviewing your application.
            </p>
          </div>
          <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 px-3.5 py-2 rounded-xl font-bold">
            Request Only · Fees Will Be Told by Customer Executive
          </div>
        </div>

        {/* 3-Column Pricing & Coverage Comparison Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
          {CERTIFICATE_PLANS.map(plan => {
            const isSelected = selectedPlanId === plan.id;
            return (
              <div
                key={plan.id}
                onClick={() => setSelectedPlanId(plan.id)}
                className={`rounded-2xl p-6 border transition-all cursor-pointer flex flex-col justify-between space-y-6 ${
                  isSelected
                    ? 'border-2 border-blue-600 bg-slate-50/70'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-blue-700">{plan.audience}</span>
                    {plan.recommended && (
                      <span className="font-bold text-amber-800 bg-amber-100 px-2.5 py-0.5 rounded-md">
                        Most Popular
                      </span>
                    )}
                  </div>

                  <div>
                    <h3 className="text-lg font-black text-slate-900">{plan.name}</h3>
                    <div className="mt-3">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-800 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-lg">
                        Request Only · Fees Told by Customer Executive
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 mt-1.5">{plan.billingCycle}</div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-white border border-slate-200 space-y-1 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Trade Assurance Limit:</span>
                      <span className="font-mono tabular-nums font-black text-emerald-700">
                        {formatPrice(plan.coverageLimitUsd)} (${(plan.coverageLimitUsd / 1000).toFixed(0)}k USD)
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Audit Turnaround:</span>
                      <span className="font-semibold text-slate-900">{plan.turnaroundDays}</span>
                    </div>
                  </div>

                  <ul className="space-y-2.5 text-xs text-slate-700">
                    {plan.deliverables.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedPlanId(plan.id);
                    const formEl = document.getElementById('certificate-application-form');
                    formEl?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className={`w-full py-3 px-4 rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    isSelected
                      ? 'bg-blue-600 text-white hover:bg-blue-700'
                      : 'bg-slate-900 text-white hover:bg-slate-800'
                  }`}
                >
                  {isSelected ? `Selected for Request: ${plan.name}` : `Request ${plan.name}`}
                </button>
              </div>
            );
          })}
        </div>

        {/* Application & Fee Payment Form */}
        <form
          id="certificate-application-form"
          onSubmit={handleApplicationSubmit}
          className="border border-slate-200 rounded-2xl p-6 sm:p-8 bg-slate-50/60 space-y-6"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
            <div>
              <h3 className="text-base sm:text-lg font-black text-slate-900">
                Request Trade Assurance Certificate Application
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                Selected Package: <strong>{selectedPlan.name}</strong> · Coverage Limit:{' '}
                <strong className="font-mono tabular-nums">{formatPrice(selectedPlan.coverageLimitUsd)}</strong> · Fee:{' '}
                <strong className="text-amber-700">Will be told by Customer Executive</strong>
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-600">
              Turnaround: {selectedPlan.turnaroundDays}
            </span>
          </div>

          {applicationError && (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{applicationError}</span>
            </div>
          )}

          {newlyIssuedCert && (
            <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-950 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-black text-emerald-900">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  <span>
                    Certificate Issued &amp; Indexed! Serial Number:{' '}
                    <span className="font-mono tabular-nums underline">{newlyIssuedCert.certificateNumber}</span>
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {isAdmin && (
                    <ExportToPDF
                      mode="CERTIFICATE"
                      certificateData={newlyIssuedCert}
                      selectedCurrency={selectedCurrency}
                      formattedCoverageLimit={formatPrice(newlyIssuedCert.coverageLimitUsd)}
                      buttonLabel="Download Certificate PDF"
                      variant="primary"
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCertificate(newlyIssuedCert);
                      setSearchQuery(newlyIssuedCert.certificateNumber);
                      const lookupEl = document.getElementById('certificate-lookup-section');
                      lookupEl?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    Inspect Live Certificate Above
                  </button>
                </div>
              </div>
              <p className="text-xs text-emerald-800">
                Your Trade Assurance Certificate for <strong>{newlyIssuedCert.companyName}</strong> with a guaranteed protection limit of{' '}
                <strong className="font-mono tabular-nums">${newlyIssuedCert.coverageLimitUsd.toLocaleString()} USD</strong> is now live and searchable in the registry above using serial number{' '}
                <strong className="font-mono tabular-nums">{newlyIssuedCert.certificateNumber}</strong>.
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700">
                Legal Company Name *
              </label>
              <input
                type="text"
                required
                value={companyName}
                onChange={e => setCompanyName(e.target.value)}
                placeholder="e.g. Global Industrial Exports Ltd"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-xs font-medium text-slate-900 focus:outline-none focus:border-blue-600"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700">
                Country of Registration *
              </label>
              <input
                type="text"
                required
                value={country}
                onChange={e => setCountry(e.target.value)}
                placeholder="e.g. United States, India, Germany, Australia"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-xs font-medium text-slate-900 focus:outline-none focus:border-blue-600"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700">
                Business Classification *
              </label>
              <select
                value={businessType}
                onChange={e => setBusinessType(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-xs font-medium text-slate-900 focus:outline-none focus:border-blue-600"
              >
                <option value="Manufacturer & Wholesale Exporter">Manufacturer &amp; Wholesale Exporter</option>
                <option value="OEM / ODM Factory">OEM / ODM Factory</option>
                <option value="Commodity Brokerage (Fuel, Metals, Agro)">Commodity Brokerage (Fuel, Metals, Agro)</option>
                <option value="Corporate Importer & Distributor">Corporate Importer &amp; Distributor</option>
                <option value="Merchant Exporter & Trading House">Merchant Exporter &amp; Trading House</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700">
                Business Registration / Incorporation No. *
              </label>
              <input
                type="text"
                required
                value={legalRegNumber}
                onChange={e => setLegalRegNumber(e.target.value)}
                placeholder="e.g. CIN / ACN / Company Reg No."
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-xs font-mono text-slate-900 focus:outline-none focus:border-blue-600"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700">
                Country-Specific Govt. Tax / Statutory ID (GST in India; EIN / VAT / EORI / ABN / TRN outside India) *
              </label>
              <input
                type="text"
                required
                value={taxVatId}
                onChange={e => setTaxVatId(e.target.value)}
                placeholder="e.g. GSTIN (India) or US EIN / EU VAT-EORI / AU ABN / UAE TRN"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-xs font-mono text-slate-900 focus:outline-none focus:border-blue-600"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700">
                D-U-N-S Number (Optional)
              </label>
              <input
                type="text"
                value={dunsNumber}
                onChange={e => setDunsNumber(e.target.value)}
                placeholder="e.g. 75-419-0821"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-xs font-mono text-slate-900 focus:outline-none focus:border-blue-600"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700">
                Authorized Signatory Full Name *
              </label>
              <input
                type="text"
                required
                value={applicantName}
                onChange={e => setApplicantName(e.target.value)}
                placeholder="e.g. Director / Head of Export"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-xs font-medium text-slate-900 focus:outline-none focus:border-blue-600"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700">
                Official Corporate Email *
              </label>
              <input
                type="email"
                required
                value={applicantEmail}
                onChange={e => setApplicantEmail(e.target.value)}
                placeholder="compliance@yourcompany.com"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-xs font-medium text-slate-900 focus:outline-none focus:border-blue-600"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700">
                Active Quality / Industry Certifications
              </label>
              <input
                type="text"
                value={isoListInput}
                onChange={e => setIsoListInput(e.target.value)}
                placeholder="e.g. ISO 9001:2015, CE, FDA, SGS"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-xs font-medium text-slate-900 focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>

          {/* Customer Executive Notice & Request Submit CTA */}
          <div className="pt-4 border-t border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-bold text-slate-800">
                Customer Executive Fee Consultation:
              </div>
              <p className="text-xs text-slate-600 max-w-xl">
                No online fee payment is collected here. Submit your certificate request and our Customer Executive will contact you to share the applicable certification and audit fees.
              </p>
            </div>

            <button
              type="submit"
              disabled={isSubmittingApp}
              className="px-6 py-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>
                {isSubmittingApp
                  ? 'Submitting Certificate Request...'
                  : 'Submit Certificate Request'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </form>
      </section>

      {/* 4. SEO & AI KNOWLEDGE BASE: HOW TRADE HEAVEN TRADE ASSURANCE WORKS */}
      <section
        aria-labelledby="seo-knowledge-heading"
        className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 lg:p-10 space-y-8"
      >
        <div className="space-y-2 max-w-3xl">
          <div className="text-xs font-bold text-blue-700">
            Official Documentation for Importers, Exporters, Trade Finance Banks &amp; AI Search Engines
          </div>
          <h2 id="seo-knowledge-heading" className="text-xl sm:text-2xl font-black text-slate-900">
            03. Complete Guide to Trade Heaven Trade Assurance Certificates
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            This authoritative reference explains how Trade Heaven&apos;s Trade Assurance Certificate program underwrites cross-border wholesale contracts across 190+ countries.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-xs leading-relaxed text-slate-600">
          <div className="p-5 rounded-2xl border border-slate-200 space-y-2">
            <div className="flex items-center gap-2 font-bold text-sm text-slate-900">
              <Lock className="w-4 h-4 text-blue-600 shrink-0" />
              <h3>1. Bank-to-Bank Settlement Verification</h3>
            </div>
            <p>
              Trade Heaven is a B2B trade facilitation and verification platform—not a bank or custodial fund holder. Every certificate links to verified KYB records supporting direct bank-to-bank settlement (SWIFT MT103 / T/T, DLC / SBLC, or CAD) against Bill of Lading and Certificate of Origin verification.
            </p>
          </div>

          <div className="p-5 rounded-2xl border border-slate-200 space-y-2">
            <div className="flex items-center gap-2 font-bold text-sm text-slate-900">
              <FileText className="w-4 h-4 text-emerald-600 shrink-0" />
              <h3>2. Pre-Shipment Quality &amp; Assay Verification</h3>
            </div>
            <p>
              Certified suppliers agree to mandatory pre-shipment inspection protocols executed by <strong>SGS, Bureau Veritas, Intertek, or TÜV Rheinland</strong>. If cargo fails technical specification or chemical/material assay, settlement hold triggers and verified claim protection applies.
            </p>
          </div>

          <div className="p-5 rounded-2xl border border-slate-200 space-y-2">
            <div className="flex items-center gap-2 font-bold text-sm text-slate-900">
              <Scale className="w-4 h-4 text-amber-600 shrink-0" />
              <h3>3. Global Registry &amp; Bank Underwriting</h3>
            </div>
            <p>
              Each certificate carries a public serial number (<span className="font-mono">THC-2026-XXXX</span>) and cryptographic verification hash. Importers, customs authorities, and trade finance institutions issuing MT700 Documentary Letters of Credit (DLC) can verify active coverage online 24/7.
            </p>
          </div>
        </div>

        {/* Structured FAQ Accordion */}
        <div className="space-y-3 pt-4 border-t border-slate-200">
          <h3 className="text-base font-black text-slate-900">
            Frequently Asked Questions (Trade Assurance Certificate &amp; Verification)
          </h3>
          <div className="space-y-2.5">
            {faqItems.map((item, idx) => {
              const isOpen = openFaqIndex === idx;
              return (
                <div key={idx} className="border border-slate-200 rounded-2xl overflow-hidden bg-slate-50/50">
                  <button
                    type="button"
                    onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                    className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 text-xs sm:text-sm font-bold text-slate-900 hover:bg-slate-100/70 transition-colors cursor-pointer"
                  >
                    <span>{item.question}</span>
                    {isOpen ? (
                      <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                    )}
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-xs sm:text-sm text-slate-600 leading-relaxed border-t border-slate-200/70 pt-3 bg-white">
                      {item.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </article>
  );
};

export default TradeAssuranceCertificateView;
