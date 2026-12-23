import { extractListingTimestampMs, formatActiveVerificationDate } from './catalogIntegrity';

/**
 * Returns a truthful active verification label ("Today", "1 day ago", "Dec 19, 2026", or
 * "Verified Active") from real postedDate / createdDate / created_at metadata without masking old dates.
 */
export function getFreshRfqDate(
  itemOrDate?: { id?: string; postedDate?: string; createdDate?: string; created_at?: string; createdAt?: number | string; title?: string; productName?: string } | string | null,
  _index = 0
): string {
  if (!itemOrDate) {
    return 'Verified Active';
  }

  const ts =
    typeof itemOrDate === 'string'
      ? extractListingTimestampMs({ postedDate: itemOrDate })
      : extractListingTimestampMs(itemOrDate);

  if (ts !== null) {
    const diffDays = Math.floor((Date.now() - ts) / (1000 * 60 * 60 * 24));
    if (diffDays <= 0) return 'Today';
    if (diffDays === 1) return '1 day ago';
    if (diffDays <= 6) return `${diffDays} days ago`;
    return formatActiveVerificationDate({ postedDate: ts });
  }

  return 'Verified Active';
}

/**
 * Simple helper for requirement or buy offer lists
 */
export function formatRequirementDate(dateString?: string, identifier?: string): string {
  return getFreshRfqDate(identifier ? { id: identifier, postedDate: dateString } : dateString);
}
