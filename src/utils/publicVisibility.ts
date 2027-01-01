// Public surfaces show real listings only. Sample/seed/mock data is admin-only.
export function isAdminSamplePreview(): boolean {
  try {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem('th_admin_sample_preview') === '1'
      || Boolean(window.localStorage.getItem('th_admin_session_v1'));
  } catch { return false; }
}
export function isSampleLike(e: any): boolean {
  if (!e || typeof e !== 'object') return false;
  const prov = String(e.provenance || e.source || e.dataSource || '').toLowerCase();
  return e.isSample === true || e.previewOnly === true
    || prov.includes('sample') || prov.includes('mock') || prov.includes('seed')
    || String(e.tier || e.supplierTier || '').toUpperCase() === 'SAMPLE'
    || String(e.verificationStatus || '').toUpperCase().includes('SAMPLE');
}
export function isPublicReal(e: any): boolean { return isAdminSamplePreview() || !isSampleLike(e); }
export function filterPublicReal<T>(list: T[] | undefined | null): T[] {
  if (!Array.isArray(list)) return [];
  return isAdminSamplePreview() ? list : list.filter((e:any)=>!isSampleLike(e));
}
export function dedupeByKey<T>(list: T[], keyFn:(e:T)=>string): T[] {
  const seen=new Set<string>(); const out:T[]=[];
  for (const e of list||[]) { const k=keyFn(e); if(k&&seen.has(k)) continue; if(k)seen.add(k); out.push(e); }
  return out;
}
export function sanitizePublicClaims<T>(value:T):T {
  if (typeof value==='string') {
    return value
      .replace(/125,000\+?\s+verified (international )?importers/gi,'global importers')
      .replace(/500,000\+?\s+products/gi,'wholesale products')
      .replace(/1,200,000\+?\s+verified products/gi,'wholesale products')
      .replace(/secure instant escrow protection/gi,'documented payment terms')
      .replace(/instant escrow/gi,'documented payment terms')
      .replace(/100% Trade (Protection|Assurance)( Covered)?/gi,'Trade Protection Certificate')
      .replace(/sample listings are labelled preview-only\.?/gi,'')
      .replace(/sample profiles are labelled preview-only\.?/gi,'')
      .replace(/with provenance labels on every listing/gi,'with verification status shown per supplier')
      .replace(/RFQs with provenance labels/gi,'RFQs')
      .replace(/\s{2,}/g,' ') as T;
  }
  if (Array.isArray(value)) return value.map(v=>sanitizePublicClaims(v)) as T;
  if (value && typeof value==='object') {
    const out:any={}; for(const [k,v] of Object.entries(value as any)) out[k]=sanitizePublicClaims(v); return out;
  }
  return value;
}
