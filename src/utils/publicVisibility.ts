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
  if (prov.includes('user_submitted') || prov.includes('registered')) {
    return e.isSample === true || e.previewOnly === true || e.isSyntheticFallback === true;
  }
  const id = String(e.id || e.supplierId || e.ownerUid || '').toLowerCase();
  const name = String(e.companyName || e.supplierName || e.title || '');
  const desc = String(e.description || '');
  return e.isSample === true || e.previewOnly === true || e.isSyntheticFallback === true
    || prov.includes('sample') || prov.includes('mock') || prov.includes('seed')
    || prov.includes('synthetic') || prov.includes('generated') || prov.includes('fallback')
    || String(e.tier || e.supplierTier || '').toUpperCase() === 'SAMPLE'
    || String(e.verificationStatus || '').toUpperCase().includes('SAMPLE')
    || /^(prod-th-|supp-th-|comp-live-|prod-live-|user-live-|th-prod|th-sup|live-buyer-|live-importer-|rfq-th-|rfq-g4w-)/.test(id)
    || /sample (reference|profile|listing)|not a (real|kyc-verified)/i.test(desc)
    || /export processing zone/i.test(String(e.address || ''))
    || /^(vanilla|solar|germanium|en590|basmati|rice|urea|copper|jet a1)\b.*\b(agri-commodities|global harvest|foodstuffs|industrial machinery|power & electronics|precision equipment)\b/i.test(name);
}
export function cleanUnitText(value: any): string {
  return String(value ?? '')
    .replace(/(\d)(Metric Tons|Metric Ton|Kilograms|Kilogram|Pieces|Piece|Barrels|Barrel|Units|Unit|Liters|Liter|KG|MT)\b/g, '$1 $2')
    .replace(/\s{2,}/g, ' ');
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
      .replace(/\d{1,3}(?:,\d{3})+\+?\s+(?:verified\s+)?(?:international\s+)?importers/gi,'global importers')
      .replace(/\d{1,3}(?:,\d{3})+\+?\s+(?:verified\s+)?(?:products|listings|suppliers|buyers|exporters)/gi,'Browse listings')
      .replace(/\b\d{4,}\+\s+(?:products|listings|suppliers|buyers|importers|exporters)/gi,'Browse listings')
      .replace(/secure instant escrow protection/gi,'documented payment terms')
      .replace(/instant escrow/gi,'documented payment terms')
      .replace(/100% Trade (Protection|Assurance)( Covered)?/gi,'Trade Protection Certificate')
      .replace(/sample listings are labelled preview-only\.?/gi,'')
      .replace(/sample profiles are labelled preview-only\.?/gi,'')
      .replace(/with provenance labels on every listing/gi,'with verification status shown per supplier')
      .replace(/RFQs with provenance labels/gi,'RFQs')
      .replace(/guaranteed\s+(orders?|rfqs?|buyers?|matching|sales)/gi,'buyer RFQ matching subject to demand')
      .replace(/\b(SGS|Bureau Veritas|TUV|TÜV)[^.,;]{0,40}audited/gi,'documents on request')
      .replace(/\b(ISO|CE)[^.,;]{0,30}audited/gi,'documents on request')
      .replace(/audited\s+(global\s+)?(manufacturers|suppliers|exporters)/gi,'listed $2')
      .replace(/0% Trade Protection fee[^.,;]*/gi,'documented payment terms')
      .replace(/verified global buyers/gi,'global buyers')
      .replace(/verified international suppliers/gi,'international suppliers')
      .replace(/Trade Assurance Certificate/gi,'Trade Protection Certificate')
      .replace(/\s{2,}/g,' ') as T;
  }
  if (Array.isArray(value)) return value.map(v=>sanitizePublicClaims(v)) as T;
  if (value && typeof value==='object') {
    const out:any={}; for(const [k,v] of Object.entries(value as any)) out[k]=sanitizePublicClaims(v); return out;
  }
  return value;
}
export function isTieredDisplay(e:any):boolean{
  const p=String(e?.provenance||'').toLowerCase();
  return p==='showcase_template'||p==='public_listing'||e?.displayTier==='showcase'||e?.displayTier==='public';
}
export function tierLabel(e:any):string{
  const p=String(e?.provenance||'').toLowerCase();
  if(p==='public_listing'||e?.displayTier==='public') return 'Public Listing';
  if(p==='showcase_template'||e?.displayTier==='showcase') return 'Showcase';
  return isSampleLike(e)?'Market Demand':'Real Listing';
}
export function filterPublicTiered<T>(list:T[]|undefined|null):T[]{
  if(!Array.isArray(list))return[];
  if(isAdminSamplePreview())return list;
  const real=list.filter((e:any)=>!isSampleLike(e));
  const pub=list.filter((e:any)=>isTieredDisplay(e)&&String(e?.provenance||'').toLowerCase()==='public_listing');
  const show=list.filter((e:any)=>isTieredDisplay(e)&&String(e?.provenance||'').toLowerCase()!=='public_listing');
  const seen=new Set<string>();const out:T[]=[];
  for(const e of [...real,...pub,...show]){const id=String((e as any)?.id||'');if(id&&seen.has(id))continue;if(id)seen.add(id);out.push(e);}
  return out;
}
