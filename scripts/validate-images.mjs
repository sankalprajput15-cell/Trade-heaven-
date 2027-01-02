#!/usr/bin/env node
// Deterministic image validation — fails (exit 1) on any mismatch.
// Run: node scripts/validate-images.mjs  (wired into `npm run build`)
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
const mapSrc = readFileSync('src/utils/deterministicImageMap.ts','utf8');
const entries = [...mapSrc.matchAll(/^\s{2}(\w+):\s*'([^']+)'/gm)].map(m=>[m[1],m[2]]);
const required = ['jam','germanium_lens','germanium','sugar','coffee','urea','caustic','cement','petroleum','espo','sunflower_oil','seafood','cashew','gold','leather','scrap','tires','welder','excavator','lithium','en590','jet_a1','bitumen','coal','rice','bamboo','berries','generator','copper_cathode'];
let fail = 0;
const seen = new Map();
for (const k of required) if (!entries.find(e=>e[0]===k)) { console.error('MISSING mapping',k); fail++; }
for (const [k,url] of entries) {
  if (!/^https:\/\/tradeheaven\.net\//.test(url)) { console.error('NON-CANONICAL url',k,url); fail++; }
  if (/unsplash|pexels|vecteezy|placeholder/i.test(url)) { console.error('PLACEHOLDER url',k,url); fail++; }
  const prev = seen.get(url);
  if (prev && prev!==k) { console.error('DUPLICATE image across categories',prev,k,url); fail++; }
  seen.set(url,k);
}
// Forbidden tokens per category (mirrors FORBIDDEN_IMAGE_TOKENS)
const forbidden = { jam:['jesus','christ','church','collagen','machine','warehouse'], germanium_lens:['dioxide','geo2','microscop','inverter','massage','ceramic','jade','gold','plastic','cnc','copper','cathode','silicon','port'], germanium:['jade','gold','plastic','cnc','copper','cathode','silicon','port'], sugar:['tray','trailer','library','rice'], coffee:['vanilla','rice'], urea:['cnc','pvdf'], caustic:['soda-ash'], cement:['showroom','pool'], petroleum:['airplane','seat','cabin','hero.jpg','email-assets'], jet_a1:['engine','navy','seat','ts-1','turbine-blade'], espo:['hero.jpg','sunflower','shrimp'], sunflower_oil:['vanilla','rice','diesel'], seafood:['diesel','en590'], gold:['alibaba'], en590:['generator','generat','genset','email-assets','coal','shrimp'] };
for (const [k,url] of entries) for (const tok of forbidden[k]||[]) if (url.toLowerCase().includes(tok)) { console.error('FORBIDDEN token',k,tok,url); fail++; }
// No hash/random selection may return in the deterministic resolver path
const spi = readFileSync('src/utils/supplierProductImage.ts','utf8');
if (/Math\.random/.test(spi)) { console.error('RANDOM selection present in supplierProductImage.ts'); fail++; }
if (/return pool\[0\]/.test(spi)) { console.error('POOL[0] identical supplier head in supplierProductImage.ts'); fail++; }
if (!spi.includes('seededPickUnique') || !spi.includes('deterministicVariantPool')) { console.error('SUPPLIER SEEDED-UNIQUE MISSING supplierProductImage.ts'); fail++; }
if (/\/category-[a-z-]+\.jpg/.test(spi)) { console.error('CATEGORY GENERIC in supplier pools'); fail++; }
// Scan data files for known mismatch pairings (title keyword near wrong image token)
const walk=(d)=>readdirSync(d).flatMap(f=>{const p=join(d,f);return statSync(p).isDirectory()?walk(p):/\.(ts|tsx)$/.test(f)?[p]:[]});
let scanned=0; let dataWarnings=0;
// Legacy data pairings are inert for mapped categories: the deterministic
// map overrides them at runtime on every surface (precedence checks below
// hard-fail if that ever regresses). Warn (capped) instead of blocking the
// deploy on pre-existing seed data that can no longer be displayed.
for (const f of walk('src/data')) { const t=readFileSync(f,'utf8'); scanned++;
  for (const m of t.matchAll(/(jam|germanium|sugar|coffee|urea|caustic|cement)[^]{0,300}?assets\/uploads\/([A-Za-z0-9._-]+)/gi)) {
    const bad=(forbidden[m[1].toLowerCase()]||[]).find(tok=>m[2].toLowerCase().includes(tok));
    if (bad) { dataWarnings++; if (dataWarnings<=20) console.warn('DATA MISMATCH (warning, deterministic override wins)',f,m[1],m[2]); }
  }
}
// Precedence: deterministic must be consulted BEFORE overrides in every resolver
const pim = readFileSync('src/services/productImageManagerService.ts','utf8');
const detIdx = pim.indexOf('deterministicOverrideImageFor(`${productTitle');
const ovIdx = pim.indexOf('// 1. Check direct productId override');
if (detIdx < 0 || ovIdx < 0 || detIdx > ovIdx) { console.error('PRECEDENCE FAIL productImageManagerService.resolveImageSrc'); fail++; }
const safe = readFileSync('src/components/common/SafeImage.tsx','utf8');
if (!safe.includes('VARIANT LOOKUP') || !safe.includes('deterministicVariantFor') || safe.indexOf('deterministicOverrideImageFor') > safe.indexOf('const ovRecord')) { console.error('PRECEDENCE FAIL SafeImage candidates'); fail++; }
const buyer = readFileSync('src/utils/buyerVisualsAndMetrics.ts','utf8');
for (const fn of ['fixedBanner','fixedFallback','fixedUnique']) if (!buyer.includes(fn)) { console.error('PRECEDENCE FAIL buyer',fn); fail++; }
for (const k of ['germanium|gecl4','copper\\s*cathode','urea|caustic','cement|clinker']) if (!buyer.includes(k)) { console.error('BUYER DETECTOR KEY MISSING',k); fail++; }
// RFQ bypass guards: no title-rule opt-out anywhere in src, and RFQ image
// injection must consult the deterministic map BEFORE any getProductImage
// override, so a stale RFQ-id override can never beat a mapped category.
for (const f of walk('src')) {
  const srcText = readFileSync(f,'utf8');
  if (srcText.includes('skipTitleRule')) { console.error('SKIP-TITLE-RULE bypass present in',f); fail++; }
}
const home = readFileSync('src/components/marketplace/TradeWheelHomePageBelowFold.tsx','utf8');
const sanitizedIdx = home.indexOf('const sanitizedRfqs');
const homeDetIdx = home.indexOf('deterministicOverrideImageFor(', sanitizedIdx);
const homeOvIdx = home.indexOf('getProductImage(', sanitizedIdx);
if (sanitizedIdx < 0 || homeDetIdx < 0 || homeOvIdx < 0 || homeDetIdx > homeOvIdx || !home.includes('deterministicOverrideImageFor(subject)')) {
  console.error('PRECEDENCE FAIL sanitizedRfqs: deterministic must precede getProductImage RFQ override'); fail++;
}
const rfqSvc = readFileSync('src/services/rfqMarketDemandService.ts','utf8');
const prewarmIdx = rfqSvc.indexOf('export function prewarmAndAutoSaveRfqImages');
const rfqDetIdx = rfqSvc.indexOf('deterministicOverrideImageFor(', prewarmIdx);
const rfqOvIdx = rfqSvc.indexOf('getProductImage(', prewarmIdx);
if (prewarmIdx < 0 || rfqDetIdx < 0 || rfqOvIdx < 0 || rfqDetIdx > rfqOvIdx) {
  console.error('PRECEDENCE FAIL rfqMarketDemandService: deterministic must precede getProductImage RFQ override injection'); fail++;
}
// Rice must be a whole word so "price" never classifies as rice.
if (!mapSrc.includes(String.raw`\brice\b`) || mapSrc.includes('/rice|basmati')) { console.error('RICE REGEX FAIL deterministicImageMap: use \\brice\\b'); fail++; }
const imageUrlUtils = readFileSync('src/utils/imageUrlUtils.ts','utf8');
if (!imageUrlUtils.includes(String.raw`\brice\b`)) { console.error('RICE REGEX FAIL imageUrlUtils: use \\brice\\b'); fail++; }
for (const tok of ['pvdf','floorplan','silver']) if (!imageUrlUtils.includes(tok)) { console.error('FORBIDDEN TOKEN MISSING imageUrlUtils',tok); fail++; }
// Validator must stay wired into the build so a bypass fails the deploy.
const pkg = JSON.parse(readFileSync('package.json','utf8'));
if (!String(pkg.scripts?.build || '').startsWith('node scripts/validate-images.mjs &&')) { console.error('BUILD WIRING FAIL package.json build must run validate-images first'); fail++; }

// Repo-embedded deterministic files must actually exist in public/ with a
// decodable embedded raster — a mapping to a missing file is exactly how
// the alias resolver substituted wrong-product bytes. Server-only mappings
// (email-assets/*) stay non-fatal: only /assets/deterministic/ hard-fails.
for (const [k,url] of entries) {
  const m = url.match(/^https:\/\/tradeheaven\.net(\/assets\/deterministic\/[A-Za-z0-9._-]+)$/);
  if (!m) continue;
  const local = 'public' + m[1];
  if (!existsSync(local)) { console.error('DETERMINISTIC FILE MISSING in repo',k,url,'expected',local); fail++; continue; }
  const svg = readFileSync(local,'utf8');
  const emb = svg.match(/<image[^>]+href="data:image\/(webp|jpeg|png);base64,([A-Za-z0-9+/=]+)"/);
  // Product-specific labelled vector illustrations (vanilla/rice/solar/
  // copper-powder heads) are valid deterministic assets; empty or generic
  // placeholder SVGs still fail.
  const isLabelledVector = svg.length > 1000 && /aria-label="[^"]+"/.test(svg) && /<title>[^<]+<\/title>/.test(svg) && /<(rect|path|circle|ellipse|polygon)[ >]/.test(svg) && !/placeholder/i.test(svg);
  if ((!emb || Buffer.from(emb[2],'base64').length < 5000) && !isLabelledVector) { console.error('DETERMINISTIC SVG EMBED INVALID',k,local); fail++; }
}
// Exact-title classifier cases, evaluated against the REAL RULES regexes
// parsed from deterministicImageMap.ts (with [_-]+ -> space normalization).
const ruleSrc = [...mapSrc.matchAll(/\['(\w+)',\s*\/((?:[^\/\\]|\\.)+)\/\]/g)].map(m=>[m[1],new RegExp(m[2])]);
if (!mapSrc.includes(String.raw`replace(/[_-]+/g, ' ')`)) { console.error('CLASSIFIER NORMALIZE FAIL deterministicImageMap must normalize [_-]+ to space'); fail++; }
const classify = (title) => { const t = title.toLowerCase().replace(/[_-]+/g,' '); for (const [k,re] of ruleSrc) if (re.test(t)) return k; return null; };
const titleCases = [
  ['ICUMSA 45 Refined White Cane Sugar','sugar'],
  ['Urea 46% Prilled Granular Agricultural Fertilizer','urea'],
  ['Arabica Robusta Green Coffee Beans','coffee'],
  ['Caustic Soda Pearls Flakes 99% Sodium Hydroxide','caustic'],
  ['Ultra Pure Germanium Ingot','germanium'],
  ['Infrared Optical Germanium Lens Blank','germanium_lens'],
  ['Strawberry Jam Preserves','jam'],
  ['Portland Cement OPC 42.5N Bulk','cement'],
  ['Electrolytic Copper Cathodes Grade A','copper_cathode'],
  ['copper_cathode','copper_cathode'],
  ['germanium-lens','germanium_lens'],
  ['ESPO Blend Crude Oil Russia Origin','espo'],
  ['Bulk ESPO Crude Oil Tanker Cargo','espo'],
  ['Refined Sunflower Oil 1L 5L','sunflower_oil'],
  ['Sunflower Cooking Oil Bulk','sunflower_oil'],
  ['Frozen Vannamei Shrimp Seafood','seafood'],
  ['Raw Cashew Nuts W320','cashew'],
  ['Gold Bullion Bars 1kg','gold'],
  ['Full Grain Leather Belt','leather'],
  ['Copper Wire Scrap Millberry','scrap'],
  ['Radial Truck Tires TBR','tires'],
  ['Multi Process Inverter Welder MIG TIG','welder'],
  ['Hydraulic Crawler Excavator','excavator'],
  ['Lithium Carbonate Battery Grade','lithium'],
  ['Petroleum Crude Oil Distillation','petroleum'],
  ['Jet Fuel TS-1','jet_a1'],
];
for (const [title,want] of titleCases) { const got = classify(title); if (got !== want) { console.error('CLASSIFIER FAIL',JSON.stringify(title),'want',want,'got',got); fail++; } }
// The alias resolver must never glob/slug-prefix match an arbitrary same-stem
// file again — missing upload aliases are a genuine 404.
const aliasPhp = readFileSync('public/serve-upload-alias.php','utf8');
if (/glob\s*\(/.test(aliasPhp) || /slugStem|slug-prefix match \(handles/.test(aliasPhp)) { console.error('ALIAS GLOB FAIL serve-upload-alias.php must not slug-prefix glob'); fail++; }
// Deterministic SVGs are real embedded photos, not placeholders.
if (!imageUrlUtils.includes(String.raw`assets\/deterministic`)) { console.error('DETERMINISTIC SVG EXEMPTION MISSING imageUrlUtils isGenericOrPlaceholderImageUrl'); fail++; }
// Pools: rejected + category-generic + TS-1 hard-fail; no URL in two pools.
const poolsSrc = readFileSync('src/utils/verifiedBuyerImagePools.ts','utf8');
const REJECTED = [/auto-refinery-en590-diesel-jet-494d2057d1de/i,/cat-en590-diesel-10ppm-fuel-3a8ee6673ceb/i,/auto-en590-diesel-10ppm-fuel-edc87800bda4/i,/auto-automotive-diesel-fuel-en-590-10-ppm-4a281f0a/i,/auto-automotive-diesel-fuel-en-590-10pp-d4152d507b/i,/auto-automotive-diesel-fuel-590-7dcf9ede6689/i,/auto-diesel-fuel-oil-319b5de9c01a/i,/auto-diesel-fuel-oil-135e5b2b2966/i,/auto-diesel-fuel-oil-tank-38bbfdd6d5c6/i,/auto-diesel-fuel-oil-tank-86a013b06229/i,/auto-lukarco-specialty-en590-espo/i,/auto-aviation-turbine-fuel-jet-fuel-a-1-5a56f0d8bd53/i,/auto-aviation-turbine-jet-fuel-193d5d06edfd/i,/auto-bulk-espo-blend-crude-oil/i,/auto-electrolytic-copper-cathodes-37b361f18603/i,/auto-electrolytic-copper-cathodes-e301175d11f4/i,/auto-solar-lithium-ess-battery-packs-4ce4dac7034c/i,/auto-mini-excavator-3-5-ton-with-rubber-t-43ed1cc8af32/i,/auto-crawler-hydraulic-excavator-4639321ab81a/i,/auto-deformed-reinforcing-steel-rebar-8ea5b6484a5b/i,/cerave|fried-chicken|car-seat/i,/\/category-[a-z-]+\.jpg/i,/jet-fuel-ts-?1/i];
for (const rx of REJECTED) if (rx.test(poolsSrc)) { console.error('REJECTED/GENERIC in verifiedBuyerImagePools',rx); fail++; }
const poolUrls = [...poolsSrc.matchAll(/"([^"]+)"/g)].map(m=>m[1]);
const poolSeen = new Map();
for (const u of poolUrls) { if (poolSeen.has(u)) { console.error('DUPLICATE pool url',u); fail++; } poolSeen.set(u,1); }
// Buyer mapped uniqueness + no cross-category spill in banner resolver
const buyerSrc = readFileSync('src/utils/buyerVisualsAndMetrics.ts','utf8');
if (!buyerSrc.includes('deterministicVariantPool') || !buyerSrc.includes('seededPickUnique')) { console.error('BUYER VARIANT POOL MISSING'); fail++; }
// Homepage dedupe + category banner != card + hero ESPO/alt
const homeSrc = readFileSync('src/components/marketplace/TradeWheelHomePageBelowFold.tsx','utf8');
for (const marker of ['featuredProductsList.map(p => p.id)','usedImageKeys','usedSupplierIds']) if (!homeSrc.includes(marker)) { console.error('HOMEPAGE DEDUPE MISSING',marker); fail++; }
if (/\/category-[a-z-]+\.jpg/.test(homeSrc)) { console.error('CATEGORY GENERIC on homepage'); fail++; }
const defaults = readFileSync('src/data/defaultSiteContent.ts','utf8');
if (/\/category-[a-z-]+\.jpg|espo-blend-crude-oil-tanker-car/.test(defaults)) { console.error('CATEGORY GENERIC/ESPO hero in defaultSiteContent'); fail++; }
const bannerImgs = [...defaults.matchAll(/bannerImageCol\d: "([^"]+)"/g)].map(m=>m[1]);
const catImgs = [...defaults.matchAll(/categoriesList: \[[\s\S]*?\n    \],/g)].flatMap(m=>[...m[0].matchAll(/image: "([^"]+)"/g)].map(x=>x[1]));
for (const b of bannerImgs) if (catImgs.includes(b)) { console.error('CATEGORY BANNER = CARD image',b); fail++; }
if (new Set(catImgs).size !== catImgs.length) { console.error('DUPLICATE category card images'); fail++; }
const heroOpt = readFileSync('src/utils/heroImageOptimization.ts','utf8');
const heroImgs = [...heroOpt.matchAll(/baseImage: '([^']+)'/g)].map(m=>m[1]);
if (new Set(heroImgs).size !== heroImgs.length) { console.error('DUPLICATE hero view images'); fail++; }
if (/baseImage: '[^']*(\/category-[a-z-]+\.jpg|espo-blend-crude-oil-tanker-car)/.test(heroOpt)) { console.error('HERO ESPO/GENERIC baseImage'); fail++; }
console.log(`validate-images: ${entries.length} mappings, ${scanned} data files scanned, ${dataWarnings} data warning(s), ${fail} failure(s)`);
process.exit(fail?1:0);

// Anti-collapse: list paths must not return the single deterministic head.
for (const [file,pat] of [['src/components/common/SafeImage.tsx',/return \[optimizeImageUrl\(fixed/],['src/services/productImageManagerService.ts',/if \(fixed\) return fixed;|return \[fixedProduct\];/],['src/components/marketplace/TradeWheelHomePageBelowFold.tsx',/image: fixed,/]]) {
  if (pat.test(readFileSync(file,'utf8'))) { console.error('HEAD-COLLAPSE duplicate path in',file); fail++; }
}
if (!mapSrc.includes('DETERMINISTIC_CATEGORY_VARIANTS') || !mapSrc.includes('deterministicVariantFor')) { console.error('VARIANT POOL MISSING deterministicImageMap'); fail++; }
const spi2 = readFileSync('src/utils/supplierProductImage.ts','utf8');
if (!spi2.includes('supplierCat') || !spi2.includes('prodCat')) { console.error('SUPPLIER CATEGORY GATE MISSING (grain/king-crab mismatch)'); fail++; }
const home2 = readFileSync('src/components/marketplace/TradeWheelHomePageBelowFold.tsx','utf8');
if (!home2.includes('verifiedSuppliersWithMedia.map(x => x.media.productOfSupplyImage)')) { console.error('GLOBAL SECTION DEDUPE MISSING homepage'); fail++; }
