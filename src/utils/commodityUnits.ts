// Trade Heaven — Universal Commodity Unit Norms & B2B Trade Specifications

export interface CommodityUnitSpec {
  unit: string;
  unitSingular: string;
  moq: string;
  moqMin: number;
  moqMax: number;
  neverPieces: boolean;
  packaging: string;
  packagingNote: string;
  fobPriceRange: string;
  fobMinUsd: number;
  fobMaxUsd: number;
  fobPriceUsd: number;
  leadTime: string;
  inspection: string;
}

export const INDUSTRY_SUPPLIER_SUFFIXES: Record<string, string[]> = {
  'Energy & Petroleum': ['Global Trading Co.', 'Export & Import Corp.', 'Industrial Enterprises', 'Global Logistics & Supply', 'International Sourcing Ltd.', 'Prime Commodities Group'],
  'Agriculture & Food': ['Agro Exports Ltd.', 'Grain & Food Corp.', 'Global Harvest Trading', 'Agri Processors Co.', 'International Food Co.', 'Prime Harvest Group'],
  'Metals & Minerals': ['Metals & Mining Corp.', 'Global Minerals Ltd.', 'Industrial Alloys Co.', 'Steel & Copper Trading', 'International Metals Group', 'Prime Ore Enterprises'],
  'Chemicals & Polymers': ['Chemicals & Polymers Ltd.', 'Global Chemical Corp.', 'Industrial Solutions Co.', 'Polymer Trading Group', 'International Chemical Supply', 'Prime Petrochem Ltd.'],
  'Construction & Building': ['Construction Materials Ltd.', 'Building Supplies Corp.', 'Global Cement & Concrete', 'Industrial Masonry Co.', 'International Building Group', 'Prime Infrastructure Ltd.'],
  'Medical & Pharma': ['Medical & Healthcare Ltd.', 'Pharma Solutions Corp.', 'Global Medical Supply', 'Surgical Enterprises Co.', 'International Pharma Group', 'Prime Healthcare Ltd.'],
  'Industrial Machinery': ['Industrial Machinery Ltd.', 'Equipment & Tools Corp.', 'Global Engineering Co.', 'Heavy Machinery Group', 'International Industrial Supply', 'Prime Machinery Ltd.'],
  'Textiles & Leather': ['Textiles & Apparel Ltd.', 'Leather & Goods Corp.', 'Global Fabrics Co.', 'Garment Export Group', 'International Textile Supply', 'Prime Apparel Ltd.'],
  'General B2B Trade': ['Global Trading Co.', 'Export & Import Corp.', 'Industrial Enterprises', 'Global Logistics & Supply', 'International Sourcing Ltd.', 'Prime Commodities Group']
};

export function classifyCommodityDomain(text = '', category = ''): string {
  const hay = `${text} ${category}`.toLowerCase();
  if (/en\s?590|diesel|oil|fuel|crude|energy/.test(hay)) return 'Energy & Petroleum';
  if (/urea|sugar|rice|grain|food|coffee|olive|seafood|shrimp|prawn/.test(hay)) return 'Agriculture & Food';
  if (/copper|metal|coal|steel|aluminum|iron/.test(hay)) return 'Metals & Minerals';
  if (/chemical|polymer|resin|soda|acid/.test(hay)) return 'Chemicals & Polymers';
  if (/cement|brick|concrete|wood|glass/.test(hay)) return 'Construction & Building';
  if (/medical|pharma|syringe|dermal/.test(hay)) return 'Medical & Pharma';
  if (/machinery|equipment|industrial|pump/.test(hay)) return 'Industrial Machinery';
  if (/leather|textile|fabric|cotton|apparel/.test(hay)) return 'Textiles & Leather';
  return 'General B2B Trade';
}

const COMMODITY_SECTOR_SPECS: Record<string, CommodityUnitSpec> = {
  'en590': {
    unit: 'Metric Tons (MT)',
    unitSingular: 'MT',
    moq: '50,000 MT',
    moqMin: 1000,
    moqMax: 100000,
    neverPieces: true,
    packaging: 'Vessel / Pipeline / Tanker Storage',
    packagingNote: 'Vessel / Pipeline / Tanker Storage',
    fobPriceRange: '$640 - $690 / MT',
    fobMinUsd: 500,
    fobMaxUsd: 1000,
    fobPriceUsd: 665,
    leadTime: '10 - 21 Days',
    inspection: 'SGS / Saybolt Quantity & Quality Certification'
  },
  'jet fuel': {
    unit: 'Barrels (BBL) / Metric Tons',
    unitSingular: 'BBL',
    moq: '100,000 BBL',
    moqMin: 10000,
    moqMax: 500000,
    neverPieces: true,
    packaging: 'Aviation Hydrant / Pipeline / Tanker',
    packagingNote: 'Aviation Hydrant / Pipeline / Tanker',
    fobPriceRange: '$820 - $890 / MT',
    fobMinUsd: 700,
    fobMaxUsd: 1200,
    fobPriceUsd: 850,
    leadTime: '7 - 14 Days',
    inspection: 'SGS Aviation Fuel Grade A1 Certificate'
  },
  'urea': {
    unit: 'Metric Tons (MT)',
    unitSingular: 'MT',
    moq: '1,000 MT',
    moqMin: 100,
    moqMax: 50000,
    neverPieces: true,
    packaging: '50kg PP Woven Bags in Jumbo Containers',
    packagingNote: '50kg PP Woven Bags in Jumbo Containers',
    fobPriceRange: '$320 - $370 / MT',
    fobMinUsd: 250,
    fobMaxUsd: 600,
    fobPriceUsd: 345,
    leadTime: '14 - 25 Days',
    inspection: 'Pre-Shipment Inspection (SGS / BV)'
  },
  'sugar': {
    unit: 'Metric Tons (MT)',
    unitSingular: 'MT',
    moq: '500 MT',
    moqMin: 50,
    moqMax: 25000,
    neverPieces: true,
    packaging: '50kg Polypropylene Bags with PE Liner',
    packagingNote: '50kg Polypropylene Bags with PE Liner',
    fobPriceRange: '$520 - $580 / MT',
    fobMinUsd: 400,
    fobMaxUsd: 800,
    fobPriceUsd: 550,
    leadTime: '10 - 20 Days',
    inspection: 'ICUMSA 45 Certification / SGS'
  },
  'coal': {
    unit: 'Metric Tons (MT)',
    unitSingular: 'MT',
    moq: '10,000 MT',
    moqMin: 1000,
    moqMax: 100000,
    neverPieces: true,
    packaging: 'Bulk Carrier Vessel (Non-Caking / Thermal)',
    packagingNote: 'Bulk Carrier Vessel (Non-Caking / Thermal)',
    fobPriceRange: '$110 - $145 / MT',
    fobMinUsd: 80,
    fobMaxUsd: 300,
    fobPriceUsd: 125,
    leadTime: '15 - 30 Days',
    inspection: 'Certificate of Sampling & Analysis (SGS)'
  },
  'copper': {
    unit: 'Metric Tons (MT)',
    unitSingular: 'MT',
    moq: '25 MT',
    moqMin: 5,
    moqMax: 1000,
    neverPieces: true,
    packaging: 'Strapped Bundles / Wooden Pallets',
    packagingNote: 'Strapped Bundles / Wooden Pallets',
    fobPriceRange: '$8,400 - $9,200 / MT',
    fobMinUsd: 6000,
    fobMaxUsd: 15000,
    fobPriceUsd: 8800,
    leadTime: '7 - 14 Days',
    inspection: 'LME Grade A Purity 99.99%'
  },
  'cement': {
    unit: 'Metric Tons (MT)',
    unitSingular: 'MT',
    moq: '500 MT',
    moqMin: 100,
    moqMax: 20000,
    neverPieces: true,
    packaging: '50kg Paper Bags / Bulk Silo Truck',
    packagingNote: '50kg Paper Bags / Bulk Silo Truck',
    fobPriceRange: '$75 - $95 / MT',
    fobMinUsd: 50,
    fobMaxUsd: 200,
    fobPriceUsd: 85,
    leadTime: '7 - 12 Days',
    inspection: 'ASTM C150 / EN 197-1 Standard'
  },
  'seafood': {
    unit: 'Metric Tons (MT)',
    unitSingular: 'MT',
    moq: '5 MT',
    moqMin: 1,
    moqMax: 100,
    neverPieces: true,
    packaging: 'IQF Frozen Master Cartons (20kg)',
    packagingNote: 'IQF Frozen Master Cartons (20kg)',
    fobPriceRange: '$6,500 - $8,500 / MT',
    fobMinUsd: 4000,
    fobMaxUsd: 15000,
    fobPriceUsd: 7200,
    leadTime: '5 - 10 Days',
    inspection: 'HACCP / FDA / EU Health Certificate'
  },
  'default': {
    unit: 'Metric Tons (MT)',
    unitSingular: 'MT',
    moq: '100 MT',
    moqMin: 10,
    moqMax: 5000,
    neverPieces: true,
    packaging: 'Standard Export Pallets / Containerized',
    packagingNote: 'Standard Export Pallets / Containerized',
    fobPriceRange: '$250 - $1,500 / MT',
    fobMinUsd: 100,
    fobMaxUsd: 5000,
    fobPriceUsd: 650,
    leadTime: '10 - 20 Days',
    inspection: 'SGS / Bureau Veritas Certified'
  }
};

export function resolveCommodityUnitSpec(
  queryOrTitleOrProduct: string | { title?: string; category?: string; description?: string } = ''
): CommodityUnitSpec {
  const raw =
    typeof queryOrTitleOrProduct === 'object' && queryOrTitleOrProduct !== null
      ? `${queryOrTitleOrProduct.title || ''} ${queryOrTitleOrProduct.category || ''} ${queryOrTitleOrProduct.description || ''}`
      : String(queryOrTitleOrProduct || '');
  const lower = raw.toLowerCase();
  if (/en\s?590|diesel|gasoil|ulsd/.test(lower)) return COMMODITY_SECTOR_SPECS['en590'];
  if (/jet\s?a1|jet\s?fuel|aviation|jp54/.test(lower)) return COMMODITY_SECTOR_SPECS['jet fuel'];
  if (/urea|fertiliz|dap|npk/.test(lower)) return COMMODITY_SECTOR_SPECS['urea'];
  if (/icumsa|sugar/.test(lower)) return COMMODITY_SECTOR_SPECS['sugar'];
  if (/coal|anthracite|thermal|coking/.test(lower)) return COMMODITY_SECTOR_SPECS['coal'];
  if (/copper|cathode|wire\s*rod|metal/.test(lower)) return COMMODITY_SECTOR_SPECS['copper'];
  if (/cement|clinker|portland|concrete/.test(lower)) return COMMODITY_SECTOR_SPECS['cement'];
  if (/prawn|shrimp|seafood|fish|salmon|tuna/.test(lower)) return COMMODITY_SECTOR_SPECS['seafood'];
  return COMMODITY_SECTOR_SPECS['default'];
}

function isDisallowedUnit(unit: unknown, neverPieces: boolean): boolean {
  const normalized = String(unit || '').trim().toLowerCase();
  if (!normalized) return true;
  if (normalized === 'units' || normalized === 'unit' || normalized === 'pcs') return true;
  if (neverPieces && /^pieces?$/.test(normalized)) return true;
  return false;
}

export function sanitizeCommodityListing<T extends Record<string, any>>(item: T): T {
  const spec = resolveCommodityUnitSpec(item);
  const badUnit = isDisallowedUnit(item.unit, spec.neverPieces);
  const moqStr = String(item.moq || '').trim();
  const badMoq = !moqStr || moqStr === '1' || /^1\s*unit$/i.test(moqStr) || (spec.neverPieces && /pieces?|pcs/i.test(moqStr));
  const priceStr = String(item.priceRange || '').trim();
  const badPrice = !priceStr || (spec.neverPieces && /\/\s*(pieces?|pcs)/i.test(priceStr));

  return {
    ...item,
    unit: badUnit ? spec.unit : item.unit,
    moq: badMoq ? spec.moq : item.moq,
    packaging: item.packaging || spec.packaging,
    priceRange: badPrice ? spec.fobPriceRange : item.priceRange,
    leadTime: item.leadTime || spec.leadTime,
    inspection: item.inspection || spec.inspection,
  };
}

export function sanitizeCommodityRfq<T extends Record<string, any>>(rfq: T): T {
  const spec = resolveCommodityUnitSpec(rfq);
  const badUnit = isDisallowedUnit(rfq.unit, spec.neverPieces);
  const qtyStr = String(rfq.quantity || '').trim();
  const badQty = !qtyStr || qtyStr === '1' || /^1\s*unit$/i.test(qtyStr) || (spec.neverPieces && /pieces?|pcs/i.test(qtyStr));

  return {
    ...rfq,
    unit: badUnit ? spec.unit : rfq.unit,
    quantity: badQty ? spec.moq : rfq.quantity,
  };
}

export function normalizeCompanyNameKey(name = ''): string {
  return String(name || '')
    .toLowerCase()
    .replace(/\b(ltd|limited|llc|inc|corp|co|pty|pvt|gmbh|b\.?v\.?|s\.?a\.?|plc|llp|too)\b\.?/gi, '')
    .replace(/[^a-z0-9]/g, '')
    .trim();
}

export function getCompanyMonogram(name = ''): string {
  const clean = String(name || '').trim();
  if (!clean) return 'TH';
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0] || ''}${parts[1][0] || ''}`.toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}
