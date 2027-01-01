// Exact SKU / Product ID search helpers.
// A SKU-like query (single token containing a digit, hyphen or underscore,
// e.g. "prod-van-0" or "TH-12345") must match an identifier exactly —
// never fall back to fuzzy title/category matching, which returns
// look-alike products and hides the exact item the admin asked for.

export function normalizeSkuValue(value: unknown): string {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/^(?:sku|product\s*id|item\s*id)\s*[:#]?\s*/i, '')
    .replace(/^#/, '')
    .replace(/\s+/g, '');
}

export function isSkuLikeQuery(query: string): boolean {
  const q = normalizeSkuValue(query);
  if (q.length < 3) return false;
  if (/\s/.test(String(query || '').trim().replace(/^(?:sku|product\s*id|item\s*id)\s*[:#]?\s*/i, ''))) return false;
  if (!/^[a-z0-9][a-z0-9._/-]*$/.test(q) || !/\d/.test(q)) return false;
  // Separator-bearing ids (prod-van-0) or long alphanumeric codes only —
  // short model terms like "250ml" / "icumsa45" stay fuzzy title search.
  return /[-_/]/.test(q) || (q.length >= 10 && /[a-z]/.test(q));
}

export function productSkuValues(product: any): string[] {
  if (!product) return [];
  return [
    product.id,
    product.sku,
    product.productSku,
    product.retailerItemId,
    product.mpn,
    product.productId,
    product.itemCode,
    product.productCode,
    product.barcode,
    product.slug,
  ]
    .filter(Boolean)
    .map(normalizeSkuValue)
    .filter(Boolean);
}

export function matchesExactSku(values: unknown[], query: string): boolean {
  const q = normalizeSkuValue(query);
  if (!q) return false;
  return values.some(v => normalizeSkuValue(v) === q);
}

/**
 * Returns exact identifier matches for a SKU-like query, [] when the query
 * is SKU-like but nothing matches exactly, or null when the query is not
 * SKU-like and the caller should use its normal fuzzy search.
 */
export function exactSkuMatches<T>(
  items: T[],
  query: string,
  getValues: (item: T) => unknown[]
): T[] | null {
  if (!isSkuLikeQuery(query)) return null;
  return items.filter(item => matchesExactSku(getValues(item), query));
}
