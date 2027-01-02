/**
 * Deterministic image mapping — single source of truth.
 * Every category key maps to ONE fixed, verified image. No hash, no random,
 * no rotation, no used-set probing, no server-override reshuffle for these
 * categories: same subject always resolves to the same URL on every surface,
 * every reload, every visitor. Changing an image = editing this file in a PR.
 * Repo-embedded images live in public/assets/deterministic/*.svg (base64
 * WebP inside SVG text, since binary push is unavailable) so the bytes are
 * versioned with this map and can never be substituted by a server alias.
 * scripts/validate-images.mjs fails CI if a mapping is missing, duplicated
 * across unrelated categories, or contains a forbidden mismatch token.
 */
export const DETERMINISTIC_CATEGORY_IMAGES = {
  jam: 'https://tradeheaven.net/assets/deterministic/jam-20270101.svg',
  germanium_lens: 'https://tradeheaven.net/assets/deterministic/germanium-lens-real-20270103.svg',
  germanium: 'https://tradeheaven.net/assets/deterministic/germanium-20270101.svg',
  sugar: 'https://tradeheaven.net/assets/deterministic/sugar-20270101.svg',
  coffee: 'https://tradeheaven.net/assets/deterministic/coffee-20270101.svg',
  urea: 'https://tradeheaven.net/assets/deterministic/urea-20270101.svg',
  caustic: 'https://tradeheaven.net/assets/deterministic/caustic-20270101.svg',
  cement: 'https://tradeheaven.net/assets/deterministic/cement-20270101.svg',
  petroleum: 'https://tradeheaven.net/assets/deterministic/petroleum-20270101.svg',
  espo: 'https://tradeheaven.net/assets/deterministic/espo-20270101.svg',
  sunflower_oil: 'https://tradeheaven.net/assets/deterministic/sunflower-oil-20270101.svg',
  seafood: 'https://tradeheaven.net/assets/deterministic/seafood-real-20270103.svg',
  cashew: 'https://tradeheaven.net/assets/deterministic/cashew-real-20270103.svg',
  gold: 'https://tradeheaven.net/assets/deterministic/gold-20270101.svg',
  leather: 'https://tradeheaven.net/assets/deterministic/cowhide-leather-real-20270103.svg',
  scrap: 'https://tradeheaven.net/assets/deterministic/scrap-20270101.svg',
  tires: 'https://tradeheaven.net/assets/deterministic/tires-20270101.svg',
  welder: 'https://tradeheaven.net/assets/deterministic/welder-real-20270103.svg',
  excavator: 'https://tradeheaven.net/assets/deterministic/excavator-real-20270103.svg',
  lithium: 'https://tradeheaven.net/assets/deterministic/lithium-real-20270103.svg',
  en590: 'https://tradeheaven.net/assets/deterministic/en590-real-20270103.svg',
  jet_a1: 'https://tradeheaven.net/assets/deterministic/jet-a1-20270101.svg',
  rice_husk: 'https://tradeheaven.net/assets/deterministic/rice-husk-20270102.svg',
  copper_powder: 'https://tradeheaven.net/assets/deterministic/copper-powder-real-20270103.svg',
  vanilla: 'https://tradeheaven.net/assets/deterministic/vanilla-real-20270103.svg',
  bitumen: 'https://tradeheaven.net/email-assets/bitumen.jpg',
  coal: 'https://tradeheaven.net/email-assets/coal.jpg',
  rice: 'https://tradeheaven.net/assets/deterministic/basmati-rice-real-20270103.svg',
  bamboo: 'https://tradeheaven.net/email-assets/bamboo.png',
  berries: 'https://tradeheaven.net/assets/deterministic/berries-real-20270103.svg',
  generator: 'https://tradeheaven.net/email-assets/generator.jpg',
  copper_cathode: 'https://tradeheaven.net/assets/deterministic/copper-cathode-20270101.svg',
  solar: 'https://tradeheaven.net/assets/deterministic/solar-real-20270103.svg',
} as const;
export type DeterministicCategory = keyof typeof DETERMINISTIC_CATEGORY_IMAGES;
import { VISUALLY_VERIFIED_BUYER_IMAGE_POOLS as POOLS } from './verifiedBuyerImagePools';
const poolUrls=(...keys:string[])=>keys.flatMap(k=>(POOLS as any)[k]||[]) as string[];
const fileHas=(urls:string[],re:RegExp,not?:RegExp)=>urls.filter(u=>re.test(u)&&!(not&&not.test(u)));
/** Canonical same-category variant pools: head + filename-filtered verified variants.
 *  Unique per supplier/product seed within category; never cross-category. */
export const DETERMINISTIC_CATEGORY_VARIANTS: Record<string,string[]> = {
  jam: fileHas(poolUrls('jam_spreads','agro_food'),/jam|marmalade|preserves|fruit[-_ ]?spread/i,/collagen|machine|dragon|dried|jelly-candy|your-logo|sugar-free/i),
  sugar: fileHas(poolUrls('agro_food'),/icumsa|sugar/i,/snap-peas|sugar-free|jam|rice|tray|bagasse/i),
  coffee: fileHas(poolUrls('agro_food'),/coffee|arabica|robusta/i,/vanilla|rice/i),
  rice: [], // head-only real photo (variants had watermarks); exhausted => head displays
  seafood: [], // head-only real photo; exhausted => head displays
  en590: [], // head-only real photo; exhausted => unique matched placeholder
  jet_a1: fileHas(poolUrls('aviation_fuel'),/jet|aviation/i,/sugar-meat|ts-1|engine|navy/i),
  petroleum: poolUrls('petroleum_crude'),
  espo: fileHas(poolUrls('petroleum_crude'),/espo|crude/i,/hero|sunflower|shrimp/i),
  coal: poolUrls('coal'),
  copper_cathode: fileHas(poolUrls('copper_metal'),/cathode/i),
  cashew: [], // head-only real photo (variants had expiry text); exhausted => head displays
  gold: fileHas(poolUrls('copper_metal'),/gold|bullion/i),
  scrap: fileHas(poolUrls('copper_metal'),/scrap|millberry/i),
  tires: fileHas(poolUrls('automotive_ev'),/tires?|tyres?/i,/scrap/i),
  welder: [], // head-only real photo; exhausted => unique matched placeholder
  excavator: [], // head-only real photo; exhausted => unique matched placeholder
  lithium: [], // head-only real photo; exhausted => unique matched placeholder
  urea: fileHas(poolUrls('chemicals_polymers'),/urea/i,/pvdf/i),
  caustic: fileHas(poolUrls('chemicals_polymers'),/caustic/i,/soda-ash/i),
  cement: fileHas(poolUrls('construction_building'),/cement/i,/showroom|pool/i),
  germanium: [], // head-only real photo; exhausted => unique matched placeholder
  sunflower_oil: fileHas(poolUrls('agro_food'),/sunflower/i,/vanilla|rice|diesel/i),
  vanilla: fileHas(poolUrls('agro_food'),/vanilla/i,/coffee|cinnamon|container|extract|amazon|label|port|terminal/i),
  rice_husk: fileHas(poolUrls('coal','agro_food'),/rice[-_ ]?husk|husk[-_ ]?(pellet|briquette)/i,/container|port|terminal|basmati|jasmine/i),
  bamboo: fileHas(poolUrls('agro_food','general_trade'),/bamboo/i),
  berries: [], // head-only real photo; exhausted => unique matched placeholder
  leather: [], // head-only real photo; exhausted => unique matched placeholder
};
export function normalizeImageKey(url?:string|null):string{
  let u=String(url||'').trim();
  // Unwrap image-proxy URLs so proxied and direct forms claim the same key.
  const proxy=u.match(/[?&]url=([^&]+)/i);
  if(proxy && /proxy-image/i.test(u)){ try{u=decodeURIComponent(proxy[1]);}catch{} }
  u=u.split('#')[0].split('?')[0].toLowerCase();
  try{u=decodeURIComponent(u);}catch{}
  if(u.startsWith('//')) u='https:'+u;
  if(u.startsWith('/')) u='https://tradeheaven.net'+u;
  u=u.replace(/^http:\/\/(www\.)?tradeheaven\.net\//,'https://tradeheaven.net/');
  // Same photo at another size/crop is still the same displayed image.
  u=u.replace(/[-_](?:thumb|thumbnail|small|medium|large|scaled|\d+x\d+)(?=\.[a-z0-9]+$)/,'');
  return u;
}
export function hashImageSeed(seed:string):number{
  let h=2166136261>>>0; const input=String(seed||'');
  for(let i=0;i<input.length;i++){h^=input.charCodeAt(i);h=Math.imul(h,16777619)>>>0;}
  return h;
}
const escXml=(v:string)=>String(v||'').replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c] as string));
/** Unique flag/category placeholder: pool exhausted => this, never a repeat.
 *  Seed is embedded, so two placeholders are never the same displayed image. */
export function uniquePlaceholderImage(seed:string,label='',origin=''):string{
  const h=hashImageSeed(seed||label||'trade-heaven');
  const hue=h%360, hue2=(hue+48)%360;
  const title=escXml((label||'Trade Heaven').slice(0,34));
  const place=escXml((origin||'Global').slice(0,26));
  const bars=Array.from({length:12},(_,i)=>`<rect x="${40+i*48}" y="${408+((h>>(i%24))%28)}" width="26" height="${18+((h>>(i%20))%34)}" rx="6" fill="rgba(255,255,255,.28)"/>`).join('');
  const initials=escXml((label||'TH').split(/[^A-Za-z0-9]+/).filter(Boolean).slice(0,2).map(w=>w[0]).join('').toUpperCase()||'TH');
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480" viewBox="0 0 640 480"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${hue},62%,30%)"/><stop offset="1" stop-color="hsl(${hue2},68%,18%)"/></linearGradient></defs><rect width="640" height="480" fill="url(#g)"/><circle cx="${120+(h%400)}" cy="${90+(h%160)}" r="150" fill="rgba(255,255,255,.08)"/><rect x="252" y="128" width="136" height="104" rx="18" fill="rgba(255,255,255,.14)" stroke="rgba(255,255,255,.45)"/><path d="M252 176h136M320 128v104" stroke="rgba(255,255,255,.45)" stroke-width="5"/><text x="320" y="292" text-anchor="middle" font-family="Arial,sans-serif" font-size="42" font-weight="700" fill="#fff">${initials}</text><text x="320" y="342" text-anchor="middle" font-family="Arial,sans-serif" font-size="25" font-weight="600" fill="#fff">${title}</text><text x="320" y="382" text-anchor="middle" font-family="Arial,sans-serif" font-size="21" fill="rgba(255,255,255,.85)">${place}</text><!--${h.toString(16)}-->${bars}<!--${h.toString(16)}--></svg>`;
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
}
/** Allocate one image from candidates against a used-set; exhausted => unique placeholder. */
export function allocateUniqueImage(candidates:readonly string[],seed:string,used?:Set<string>,label='',origin=''):string{
  const picked=seededPickUnique(candidates,seed,used);
  if(picked) return picked;
  const ph=uniquePlaceholderImage(seed,label,origin);
  if(used){used.add(ph);used.add(normalizeImageKey(ph));}
  return ph;
}
/* Page-level claim registry: one normalized image key per mounted card.
 * SafeImage claims its candidate list; a later card whose candidates are
 * all claimed by other cards gets same-category variants already in its
 * list, else a unique placeholder. Claims release on unmount (pagination). */
const PAGE_IMAGE_CLAIMS=new Map<string,{owner:string,seed:string}>();
const isDeterministicHead=(u:string)=>/\/assets\/deterministic\//i.test(u);
export function claimPageImageCandidates(owner:string,candidates:readonly string[],seed:string,label='',origin=''):string[]{
  if(!owner) return [...candidates];
  for(const [k,v] of Array.from(PAGE_IMAGE_CLAIMS)) if(v.owner===owner) PAGE_IMAGE_CLAIMS.delete(k);
  const out:string[]=[]; const seen=new Set<string>();
  for(const cand of candidates){
    if(!cand) continue;
    const key=normalizeImageKey(cand);
    if(seen.has(key)) continue;
    // Deterministic real head must always display: it is the matched photo
    // for this product; claim starvation turned 11 real heads into initials
    // placeholders when the same product mounted in multiple sections.
    if(isDeterministicHead(cand)){ seen.add(key); out.push(cand); continue; }
    const holder=PAGE_IMAGE_CLAIMS.get(key);
    if(holder && holder.owner!==owner && holder.seed!==seed) continue;
    seen.add(key);
    if(out.length===0 && !holder) PAGE_IMAGE_CLAIMS.set(key,{owner,seed});
    out.push(cand);
  }
  out.push(uniquePlaceholderImage(`${owner}:${seed}`,label,origin));
  return out;
}
export function isPageImageClaimedByOther(owner:string,url:string,seed=''):boolean{
  if(!url || url.startsWith('data:') || isDeterministicHead(url)) return false;
  const holder=PAGE_IMAGE_CLAIMS.get(normalizeImageKey(url));
  return Boolean(holder && holder.owner!==owner && holder.seed!==seed);
}
export function claimPageImage(owner:string,url:string,seed=''):boolean{
  if(!owner || !url || url.startsWith('data:') || isDeterministicHead(url)) return true;
  const key=normalizeImageKey(url); const holder=PAGE_IMAGE_CLAIMS.get(key);
  if(holder && holder.owner!==owner && holder.seed!==seed) return false;
  for(const [k,v] of Array.from(PAGE_IMAGE_CLAIMS)) if(v.owner===owner) PAGE_IMAGE_CLAIMS.delete(k);
  PAGE_IMAGE_CLAIMS.set(key,{owner,seed}); return true;
}
export function releasePageImageClaims(owner:string):void{
  for(const [k,v] of Array.from(PAGE_IMAGE_CLAIMS)) if(v.owner===owner) PAGE_IMAGE_CLAIMS.delete(k);
}
export function deterministicVariantPoolForCategory(cat:DeterministicCategory):string[]{
  const head=DETERMINISTIC_CATEGORY_IMAGES[cat];
  const vars=(DETERMINISTIC_CATEGORY_VARIANTS[cat]||[]).filter(u=>!/container|terminal|port-photo|warehouse/i.test(u)).map(u=>u.startsWith('/')?'https://tradeheaven.net'+u:u);
  return Array.from(new Map([head,...vars].map(u=>[normalizeImageKey(u),u])).values());
}
export function deterministicVariantFor(subject:string,seed='',used?:Set<string>):string|null{
  const cat=deterministicCategoryFor(subject); if(!cat) return null;
  return seededPickUnique(deterministicVariantPoolForCategory(cat),seed||subject,used);
}
export function isDeterministicVariantUrl(subject:string,url?:string|null):boolean{
  const cat=deterministicCategoryFor(subject); if(!cat||!url) return false;
  const k=normalizeImageKey(url);
  return deterministicVariantPoolForCategory(cat).some(u=>normalizeImageKey(u)===k);
}
/** Ordered classifier: specific commodities before generic sectors. */
const RULES: Array<[DeterministicCategory, RegExp]> = [
  ['jam', /\b(jam|marmalade|fruit\s*spread|preserves?)\b/],
  ['germanium_lens', /(?:germanium[^.]*\b(?:lens|lenses|aspheric|optical|optics|window|dome)\b|\b(?:lens|lenses|aspheric|infrared\s+optical|precision\s+optics)\b[^.]*germanium)/],
  ['germanium', /germanium|gecl4/],
  ['sugar', /icumsa|\bsugar\b/],
  ['coffee', /coffee|arabica|robusta/],
  ['urea', /\burea\b/],
  ['caustic', /caustic|naoh|sodium\s*hydroxide/],
  ['cement', /cement|clinker/],
  ['generator', /generator|genset/],
  ['sunflower_oil', /sunflower\s*(oil|seed oil)?|refined\s+sunflower/],
  ['seafood', /seafood|shrimp|prawns?|lobster|crab|salmon|tuna|vannamei/],
  ['cashew', /cashew/],
  ['lithium', /lithium\s*(carbonate|hydroxide|chloride)?|\bli2co3\b/],
  ['gold', /\bgold\b|bullion|dore\s*bar/],
  ['leather', /leather|cowhide|calfskin/],
  ['tires', /\b(tires?|tyres?)\b|tbr\s*\d/],
  ['welder', /weld(er|ing machine|ing equipment)/],
  ['excavator', /excavat(or|ion machine)/],
  ['scrap', /\bscrap\b|millberry/],
  ['espo', /\bespo\b/],
  ['jet_a1', /jet\s*a\s*1|jet\s*(fuel\s*)?ts\s*1|aviation\s*(turbine\s*)?fuel|jp\s*54/],
  ['en590', /en\s*590|ulsd|\bdiesel\b/],
  ['bitumen', /bitumen|asphalt/],
  ['petroleum', /petroleum|crude|blco|mazut|fuel\s*oil/],
  ['coal', /\bcoal\b|anthracite|coking/],
  ['copper_powder', /copper\s*powder/],
  ['copper_cathode', /copper\s*cathode|electrolytic\s*copper(?!\s*powder)/],
  ['rice_husk', /rice\s*husk|husk\s*(pellet|briquette)/],
  ['vanilla', /vanilla/],
  ['rice', /\brice\b|basmati|paddy|\bgrains?\b|wheat|corn|maize|soybean/],
  ['solar', /\bsolar\b|photovoltaic|pv\s*module/],
  ['bamboo', /\bbamboo\b/],
  ['berries', /berr|strawberry|blueberry|raspberry/],
];
export function deterministicCategoryFor(subject: string): DeterministicCategory | null {
  // Normalize slug separators so 'copper_cathode' / 'germanium-lens' classify like spaced titles.
  const s = String(subject || '').toLowerCase().replace(/[_-]+/g, ' ');
  for (const [key, re] of RULES) if (re.test(s)) return key;
  return null;
}
export function deterministicImageFor(subject: string): string | null {
  const key = deterministicCategoryFor(subject);
  return key ? DETERMINISTIC_CATEGORY_IMAGES[key] : null;
}
/**
 * PERMANENT PRECEDENCE: for a mapped category the deterministic image wins
 * over EVERY other source — server overrides (media_overrides /
 * product-image-overrides.json), localStorage/IndexedDB overrides, manual/
 * locked/audit entries, title rules, URL replacements, category/global
 * defaults, buyer bannerUrl and catalog src. Overrides are not deleted
 * (admin data preserved); they are simply never consulted for mapped
 * subjects, so a stale/mismatched override can never resurface live.
 * Returns null only for unmapped subjects (normal override flow applies).
 */
export function deterministicOverrideImageFor(subject: string): string | null {
  return deterministicImageFor(subject);
}
export function isDeterministicSubject(subject: string): boolean {
  return deterministicCategoryFor(subject) !== null;
}
/** Forbidden tokens: an image URL for a category must never contain these. */
export const FORBIDDEN_IMAGE_TOKENS: Record<string, string[]> = {
  jam: ['jesus','christ','church','collagen','machine','dragon','jelly-candy','your-logo','warehouse','city'],
  germanium_lens: ['dioxide','geo2','microscop','inverter','massage','ceramic','jade','gold','plastic','film','microcontroller','cnc','copper','cathode','silicon','polysilicon','port','container'],
  germanium: ['jade','gold','plastic','film','microcontroller','cnc','copper','cathode','silicon','polysilicon','port','container','microscop','dioxide','geo2','inverter'],
  solar: ['port','container','battery-pack','wind','hydro','germanium'],
  sugar: ['tray','bagasse','trailer','library','osmosis','rice','basmati'],
  coffee: ['vanilla','rice','basmati'],
  urea: ['cnc','pvdf','soda-ash'],
  caustic: ['soda-ash','soda_ash'],
  cement: ['showroom','interior','pool','timber'],
  petroleum: ['airplane','seat','massage','cabin','hero.jpg','email-assets'],
  en590: ['coal','crab','shrimp','vanilla','rice','generator','generat','genset','email-assets'],
  jet_a1: ['engine','navy','seat','en590','diesel','ts-1','turbine-blade','superalloy'],
  rice_husk: ['basmati','jasmine','cooked'],
  copper_powder: ['cathode','wire','scrap'],
  vanilla: ['coffee','cinnamon'],
  espo: ['hero.jpg','container-terminal','sunflower','shrimp'],
  sunflower_oil: ['vanilla','rice','basmati','diesel'],
  seafood: ['diesel','en590','vanilla'],
  gold: ['alibaba','watermark'],
};

/**
 * Variant pool for a mapped category: the deterministic image is the head,
 * followed by same-category pool variants supplied by the caller. Callers
 * seed-pick within this list (and skip used URLs) so repeated cards in one
 * category are unique instead of collapsing onto the single deterministic
 * image, while never crossing into another category.
 */
export function deterministicVariantPool(subject: string, variants: readonly string[] = []): string[] {
  const head = deterministicImageFor(subject);
  if (!head) return [...variants];
  return [head, ...variants.filter((u) => u && u !== head)];
}
export function seededPickUnique(pool: readonly string[], seed: string, used?: Set<string>): string {
  const clean = Array.from(new Map(pool.filter(Boolean).map(u=>[normalizeImageKey(u),u])).values());
  if (!clean.length) return '';
  const h = hashImageSeed(seed);
  for (let i = 0; i < clean.length; i++) {
    const cand = clean[(h + i) % clean.length];
    const key = normalizeImageKey(cand);
    if (!used || (!used.has(cand) && !used.has(key))) { if (used) { used.add(cand); used.add(key); } return cand; }
  }
  // Pool exhausted against the used-set: return '' so callers show a unique
  // placeholder instead of repeating an image already on the page.
  return used ? '' : clean[h % clean.length];
}
