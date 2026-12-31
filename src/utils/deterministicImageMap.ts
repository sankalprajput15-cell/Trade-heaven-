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
  petroleum: 'https://tradeheaven.net/email-assets/hero.jpg',
  en590: 'https://tradeheaven.net/email-assets/en590.jpg',
  jet_a1: 'https://tradeheaven.net/assets/uploads/cat-aviation-turbine-fuel-jet-a-1-ts-1-3cd37d368d5c.webp',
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
  ['jet_a1', /jet\s*a-?1|aviation\s*(turbine\s*)?fuel|jp\s*54/],
  ['en590', /en\s*590|ulsd|\bdiesel\b/],
  ['bitumen', /bitumen|asphalt/],
  ['petroleum', /petroleum|crude|espo|blco|mazut|fuel\s*oil/],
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
  petroleum: ['airplane','seat','massage','cabin'],
  en590: ['coal','crab','shrimp','vanilla','rice'],
  jet_a1: ['engine','navy','seat','en590','diesel'],
  rice_husk: ['basmati','jasmine','cooked'],
  copper_powder: ['cathode','wire','scrap'],
  vanilla: ['coffee','cinnamon'],
};
