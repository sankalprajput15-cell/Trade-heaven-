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
  germanium_lens: 'https://tradeheaven.net/assets/deterministic/germanium-lens-20270101.svg',
  germanium: 'https://tradeheaven.net/assets/deterministic/germanium-20270101.svg',
  sugar: 'https://tradeheaven.net/assets/deterministic/sugar-20270101.svg',
  coffee: 'https://tradeheaven.net/assets/deterministic/coffee-20270101.svg',
  urea: 'https://tradeheaven.net/assets/deterministic/urea-20270101.svg',
  caustic: 'https://tradeheaven.net/assets/deterministic/caustic-20270101.svg',
  cement: 'https://tradeheaven.net/assets/deterministic/cement-20270101.svg',
  petroleum: 'https://tradeheaven.net/assets/deterministic/petroleum-20270101.svg',
  espo: 'https://tradeheaven.net/assets/deterministic/espo-20270101.svg',
  sunflower_oil: 'https://tradeheaven.net/assets/deterministic/sunflower-oil-20270101.svg',
  seafood: 'https://tradeheaven.net/assets/deterministic/seafood-20270101.svg',
  cashew: 'https://tradeheaven.net/assets/deterministic/cashew-20270101.svg',
  gold: 'https://tradeheaven.net/assets/deterministic/gold-20270101.svg',
  leather: 'https://tradeheaven.net/assets/deterministic/leather-20270101.svg',
  scrap: 'https://tradeheaven.net/assets/deterministic/scrap-20270101.svg',
  tires: 'https://tradeheaven.net/assets/deterministic/tires-20270101.svg',
  welder: 'https://tradeheaven.net/assets/deterministic/welder-20270101.svg',
  excavator: 'https://tradeheaven.net/assets/deterministic/excavator-20270101.svg',
  lithium: 'https://tradeheaven.net/assets/deterministic/lithium-20270101.svg',
  en590: 'https://tradeheaven.net/email-assets/en590.jpg',
  jet_a1: 'https://tradeheaven.net/assets/deterministic/jet-a1-20270101.svg',
  rice_husk: 'https://tradeheaven.net/assets/uploads/trade-heaven-high-density-rice-husk-pellets-briquettes-1795979753172.webp',
  copper_powder: 'https://tradeheaven.net/assets/uploads/trade-heaven-spherical-ultrafine-copper-powder-su-7f858a70f8e0.webp',
  vanilla: 'https://tradeheaven.net/assets/uploads/trade-heaven-certified-extraction-grade-vanilla-b-a70abba866c1.webp',
  bitumen: 'https://tradeheaven.net/email-assets/bitumen.jpg',
  coal: 'https://tradeheaven.net/email-assets/coal.jpg',
  rice: 'https://tradeheaven.net/email-assets/rice.jpg',
  bamboo: 'https://tradeheaven.net/email-assets/bamboo.png',
  berries: 'https://tradeheaven.net/email-assets/berries.jpg',
  generator: 'https://tradeheaven.net/email-assets/generator.jpg',
  copper_cathode: 'https://tradeheaven.net/assets/deterministic/copper-cathode-20270101.svg',
} as const;
export type DeterministicCategory = keyof typeof DETERMINISTIC_CATEGORY_IMAGES;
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
  ['rice', /\brice\b|basmati|paddy/],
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
  germanium: ['jade','gold','plastic','film','microcontroller','cnc','copper','cathode','silicon','polysilicon','port','container'],
  sugar: ['tray','bagasse','trailer','library','osmosis','rice','basmati'],
  coffee: ['vanilla','rice','basmati'],
  urea: ['cnc','pvdf','soda-ash'],
  caustic: ['soda-ash','soda_ash'],
  cement: ['showroom','interior','pool','timber'],
  petroleum: ['airplane','seat','massage','cabin','hero.jpg','email-assets'],
  en590: ['coal','crab','shrimp','vanilla','rice'],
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
  const clean = Array.from(new Set(pool.filter(Boolean)));
  if (!clean.length) return '';
  let h = 2166136261 >>> 0;
  const input = String(seed || '');
  for (let i = 0; i < input.length; i++) { h ^= input.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  for (let i = 0; i < clean.length; i++) {
    const cand = clean[(h + i) % clean.length];
    if (!used || !used.has(cand)) { if (used) used.add(cand); return cand; }
  }
  return clean[h % clean.length];
}
