/**
 * Deterministic image mapping — single source of truth.
 * Every category key maps to ONE fixed, verified image. No hash, no random,
 * no rotation, no used-set probing, no server-override reshuffle for these
 * categories: same subject always resolves to the same URL on every surface,
 * every reload, every visitor. Changing an image = editing this file in a PR.
 * scripts/validate-images.mjs fails CI if a mapping is missing, duplicated
 * across unrelated categories, or contains a forbidden mismatch token.
 */
export const DETERMINISTIC_CATEGORY_IMAGES = {
  jam: 'https://tradeheaven.net/assets/uploads/cat-jam-iso-9001-sgs-inspected-batch-56e0c633c350.jpg',
  germanium_lens: 'https://tradeheaven.net/assets/uploads/trade-heaven-infrared-optical-germanium-lens-blan-b29b5ea2a3c5.webp',
  germanium: 'https://tradeheaven.net/assets/uploads/auto-ultra-pure-germanium-dioxide-geo2-99-ca43c420a71d.jpg',
  sugar: 'https://tradeheaven.net/assets/uploads/trade-heaven-icumsa-45-refined-white-cane-sugar-d-e0e68da017f5.webp',
  coffee: 'https://tradeheaven.net/assets/uploads/trade-heaven-arabica-robusta-green-coffee-beans-e--1795631518741.webp',
  urea: 'https://tradeheaven.net/assets/uploads/trade-heaven-urea-46-prilled-granular-agricultura-010e7093a7b3.webp',
  caustic: 'https://tradeheaven.net/assets/uploads/trade-heaven-caustic-soda-pearls-flakes-99-sodium-039bcbdd25a9.webp',
  cement: 'https://tradeheaven.net/assets/uploads/trade-heaven-portland-cement-opc-42-5n-42-5r-bulk-c0f00c041ee1.webp',
  petroleum: 'https://tradeheaven.net/email-assets/hero.jpg',
  en590: 'https://tradeheaven.net/email-assets/en590.jpg',
  jet_a1: 'https://tradeheaven.net/email-assets/en590.jpg',
  bitumen: 'https://tradeheaven.net/email-assets/bitumen.jpg',
  coal: 'https://tradeheaven.net/email-assets/coal.jpg',
  rice: 'https://tradeheaven.net/email-assets/rice.jpg',
  bamboo: 'https://tradeheaven.net/email-assets/bamboo.png',
  berries: 'https://tradeheaven.net/email-assets/berries.jpg',
  generator: 'https://tradeheaven.net/email-assets/generator.jpg',
  copper_cathode: 'https://tradeheaven.net/assets/uploads/trade-heaven-electrolytic-copper-cathodes-grade-a-65785f901945.webp',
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
  ['copper_cathode', /copper\s*cathode|electrolytic\s*copper/],
  ['rice', /\brice\b|basmati|paddy/],
  ['bamboo', /\bbamboo\b/],
  ['berries', /berr|strawberry|blueberry|raspberry/],
];
export function deterministicCategoryFor(subject: string): DeterministicCategory | null {
  const s = String(subject || '').toLowerCase();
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
  jet_a1: ['engine','navy','seat'],
};
