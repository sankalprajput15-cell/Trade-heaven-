/**
 * Shared badge integrity rules for Trade Heaven.
 * Free/unpaid accounts must NEVER display KYC Verified, Verified Supplier, Audited,
 * or fabricated/inflated Trust % badges.
 */

const PAID_PLAN_TOKENS = new Set([
  'BASIC',
  'SILVER',
  'GOLD',
  'PLATINUM',
  'VIP',
  'PRO',
  'ENTERPRISE',
  'PAID',
  'PREMIUM',
  'ESTABLISHMENT',
  'FOUNDING_PARTNER'
]);

export function isPaidPlanTier(tier?: string | null): boolean {
  const norm = String(tier || '')
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, '_');
  if (!norm) return false;
  if (norm.includes('FREE') || norm === 'UNVERIFIED' || norm === 'GUEST') return false;
  if (PAID_PLAN_TOKENS.has(norm)) return true;
  return /\b(BASIC|SILVER|GOLD|PLATINUM|VIP|PRO|ENTERPRISE|PREMIUM|ESTABLISHMENT)\b/.test(norm);
}

export function isKycEligibleTier(tier?: string | null): boolean {
  const norm = String(tier || '').trim().toUpperCase().replace(/[\s-]+/g, '_');
  // SILVER is the internal tier code for the Basic Plan (apiService maps Basic -> SILVER),
  // so Basic/SILVER must never be KYC/KYB eligible.
  return isPaidPlanTier(tier) && norm !== 'BASIC' && norm !== 'SILVER' && !norm.startsWith('BASIC_') && !norm.startsWith('SILVER_');
}

export function isSampleEntity(input: Record<string, any> | null | undefined): boolean {
  if (!input) return false;
  const prov = String(input.provenance || input.source || '').toLowerCase();
  const tier = String(input.tier || input.supplierTier || '').toUpperCase();
  return (
    tier === 'SAMPLE' ||
    input.isSample === true ||
    input.isSampleCompany === true ||
    input.isSampleProduct === true ||
    input.previewOnly === true ||
    prov === 'ai_generated_sample' ||
    prov === 'sample' ||
    prov === 'seed' ||
    prov === 'mock'
  );
}

export function isEffectivelyVerifiedEntity(input: {
  tier?: string | null;
  isVerifiedKYC?: boolean | null;
  supplierIsVerified?: boolean | null;
  [key: string]: any;
}): boolean {
  if (isSampleEntity(input)) return false;
  if (!isKycEligibleTier(input.tier)) return false;
  return Boolean(input.isVerifiedKYC ?? input.supplierIsVerified);
}

export function getDisplayTrustScore(input: {
  tier?: string | null;
  isVerifiedKYC?: boolean | null;
  supplierIsVerified?: boolean | null;
  trustScore?: number | null;
  [key: string]: any;
}): number | null {
  if (!isEffectivelyVerifiedEntity(input)) return null;
  const n = Number(input.trustScore);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.max(0, Math.min(100, Math.round(n)));
}

export interface EntityVerificationBadge {
  isSample: boolean;
  isPaid: boolean;
  isFree: boolean;
  isKycVerified: boolean;
  tierLabel: string;
  trustScore: number | null;
  /**
   * Non-contradictory single badge string shared across /shop, Home Featured,
   * /suppliers, and Storefront:
   * - Free tier => 'Free Member · Unverified' (never KYC Verified)
   * - Paid + real KYC evidence => '{tierLabel} · KYC Verified'
   * - Paid without KYC evidence => '{tierLabel}' (never '{tierLabel} · Unverified')
   */
  badgeText: string;
}

export function getPlanTierLabel(tier?: string | null): string {
  const norm = String(tier || '').trim().toUpperCase().replace(/[\s-]+/g, '_');
  if (norm === 'SAMPLE') return 'Market Demand';
  if (!isPaidPlanTier(tier)) return 'Free Member';
  if (norm === 'PLATINUM' || norm === 'VIP' || norm === 'VIP_BUSINESS' || norm === 'ENTERPRISE') {
    return 'VIP Business';
  }
  if (norm === 'GOLD' || norm === 'PREMIUM' || norm === 'PREMIUM_PARTNER' || norm === 'ESTABLISHMENT') {
    return 'Premium Partner';
  }
  return 'Basic Plan';
}

export function getEntityVerificationBadge(input: {
  tier?: string | null;
  isVerifiedKYC?: boolean | null;
  supplierIsVerified?: boolean | null;
  trustScore?: number | null;
  membershipStatus?: string | null;
  [key: string]: any;
}): EntityVerificationBadge {
  if (isSampleEntity(input)) {
    return {
      isSample: true,
      isPaid: false,
      isFree: false,
      isKycVerified: false,
      tierLabel: 'Market Demand',
      trustScore: null,
      badgeText: 'Market Demand'
    };
  }
  const isPaid =
    isPaidPlanTier(input.tier) &&
    String(input.membershipStatus || '').trim().toLowerCase() !== 'free';
  const tierLabel = isPaid ? getPlanTierLabel(input.tier) : 'Free Member';
  const isKycVerified = isPaid && isKycEligibleTier(input.tier) && Boolean(input.isVerifiedKYC ?? input.supplierIsVerified);
  const trustScore = isKycVerified
    ? getDisplayTrustScore({
        tier: input.tier,
        isVerifiedKYC: true,
        trustScore: input.trustScore
      })
    : null;
  const badgeText = !isPaid
    ? 'Free Member · Unverified'
    : isKycVerified
      ? `${tierLabel} · KYC Verified`
      : tierLabel;
  return {
    isSample: false,
    isPaid,
    isFree: !isPaid,
    isKycVerified,
    tierLabel,
    trustScore,
    badgeText
  };
}

export function isRealProvenanceRfq(rfq: Record<string, any> | null | undefined): boolean {
  if (!rfq) return false;
  const prov = String(rfq.provenance || '').toLowerCase();
  const src = String(rfq.source || '').toLowerCase();
  if (prov === 'ai_generated_sample' || rfq.isSample === true) return false;
  if (src === 'auto_generated' || src === 'sample') return false;
  if (String(rfq.reviewStatus || '').toUpperCase() === 'PENDING_ADMIN_REVIEW') return false;
  const hasExternalProvenance =
    Boolean(rfq.sourceUrl && /^https?:\/\//i.test(String(rfq.sourceUrl))) &&
    Boolean(rfq.fetchedAt || rfq.freshnessIso || rfq.postedDate);
  const isPlatformReal =
    src === 'platform_submitted' ||
    src === 'user_submitted' ||
    prov === 'public_tender_api' ||
    rfq.isVerifiedPublicTender === true;
  return hasExternalProvenance || (isPlatformReal && Boolean(rfq.buyerVerified));
}

export function isSampleOrGeneratedRfq(rfq: Record<string, any> | null | undefined): boolean {
  if (!rfq) return false;
  const prov = String(rfq.provenance || '').toLowerCase();
  const src = String(rfq.source || '').toLowerCase();
  return (
    prov === 'ai_generated_sample' ||
    rfq.isSample === true ||
    src === 'auto_generated' ||
    src === 'sample' ||
    String(rfq.id || '').startsWith('rfq-auto-') ||
    String(rfq.reviewStatus || '').toUpperCase() === 'PENDING_ADMIN_REVIEW' ||
    // Seed/catalog RFQs carry no provenance, source, or source URL at all;
    // without real provenance they must be labelled Sample, never real buyers.
    (!prov && !src && !rfq.sourceUrl)
  );
}
