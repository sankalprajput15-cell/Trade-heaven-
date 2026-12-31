#!/usr/bin/env node
// Deterministic image validation — fails (exit 1) on any mismatch.
// Run: node scripts/validate-images.mjs  (add to CI / pre-deploy)
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
const mapSrc = readFileSync('src/utils/deterministicImageMap.ts','utf8');
const entries = [...mapSrc.matchAll(/^\s{2}(\w+):\s*'([^']+)'/gm)].map(m=>[m[1],m[2]]);
const required = ['jam','germanium_lens','germanium','sugar','coffee','urea','caustic','cement','petroleum','en590','jet_a1','bitumen','coal','rice','bamboo','berries','generator','copper_cathode'];
let fail = 0;
const seen = new Map();
for (const k of required) if (!entries.find(e=>e[0]===k)) { console.error('MISSING mapping',k); fail++; }
for (const [k,url] of entries) {
  if (!/^https:\/\/tradeheaven\.net\//.test(url)) { console.error('NON-CANONICAL url',k,url); fail++; }
  if (/unsplash|pexels|vecteezy|placeholder/i.test(url)) { console.error('PLACEHOLDER url',k,url); fail++; }
  const prev = seen.get(url);
  if (prev && prev!==k && !['en590','jet_a1'].includes(k)) { console.error('DUPLICATE image across categories',prev,k,url); fail++; }
  seen.set(url,k);
}
// Forbidden tokens per category (mirrors FORBIDDEN_IMAGE_TOKENS)
const forbidden = { jam:['jesus','christ','church','collagen','machine','warehouse'], germanium_lens:['dioxide','geo2','microscop','inverter','massage','ceramic','jade','gold','plastic','cnc','copper','cathode','silicon','port'], germanium:['jade','gold','plastic','cnc','copper','cathode','silicon','port'], sugar:['tray','trailer','library','rice'], coffee:['vanilla','rice'], urea:['cnc','pvdf'], caustic:['soda-ash'], cement:['showroom','pool'], petroleum:['airplane','seat','cabin'], jet_a1:['engine','navy','seat'] };
for (const [k,url] of entries) for (const tok of forbidden[k]||[]) if (url.toLowerCase().includes(tok)) { console.error('FORBIDDEN token',k,tok,url); fail++; }
// No hash/random selection may return in the deterministic resolver path
const spi = readFileSync('src/utils/supplierProductImage.ts','utf8');
if (/pool\[h % pool\.length\]|\(h \+ i\) % pool\.length|Math\.random/.test(spi)) { console.error('HASH/RANDOM selection present in supplierProductImage.ts'); fail++; }
// Scan data files for known mismatch pairings (title keyword near wrong image token)
const walk=(d)=>readdirSync(d).flatMap(f=>{const p=join(d,f);return statSync(p).isDirectory()?walk(p):/\.(ts|tsx)$/.test(f)?[p]:[]});
let scanned=0;
for (const f of walk('src/data')) { const t=readFileSync(f,'utf8'); scanned++;
  for (const m of t.matchAll(/(jam|germanium|sugar|coffee|urea|caustic|cement)[^]{0,300}?assets\/uploads\/([A-Za-z0-9._-]+)/gi)) {
    const bad=(forbidden[m[1].toLowerCase()]||[]).find(tok=>m[2].toLowerCase().includes(tok));
    if (bad) { console.error('DATA MISMATCH',f,m[1],m[2]); fail++; }
  }
}
// Precedence: deterministic must be consulted BEFORE overrides in every resolver
const pim = readFileSync('src/services/productImageManagerService.ts','utf8');
const detIdx = pim.indexOf('deterministicOverrideImageFor(`${productTitle');
const ovIdx = pim.indexOf('// 1. Check direct productId override');
if (detIdx < 0 || ovIdx < 0 || detIdx > ovIdx) { console.error('PRECEDENCE FAIL productImageManagerService.resolveImageSrc'); fail++; }
const safe = readFileSync('src/components/common/SafeImage.tsx','utf8');
if (!safe.includes('DUMB LOOKUP') || safe.indexOf('deterministicOverrideImageFor') > safe.indexOf('const ovRecord')) { console.error('PRECEDENCE FAIL SafeImage candidates'); fail++; }
const buyer = readFileSync('src/utils/buyerVisualsAndMetrics.ts','utf8');
for (const fn of ['fixedBanner','fixedFallback','fixedUnique']) if (!buyer.includes(fn)) { console.error('PRECEDENCE FAIL buyer',fn); fail++; }
for (const k of ['germanium|gecl4','copper\\s*cathode','urea|caustic','cement|clinker']) if (!buyer.includes(k)) { console.error('BUYER DETECTOR KEY MISSING',k); fail++; }
console.log(`validate-images: ${entries.length} mappings, ${scanned} data files scanned, ${fail} failure(s)`);
process.exit(fail?1:0);
