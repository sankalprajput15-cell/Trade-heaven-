import React, { useState, useEffect, useMemo } from 'react';
import {
  SlidersHorizontal,
  Check,
  Search,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  AlertCircle,
  Info
} from 'lucide-react';
import { resolveRealisticB2bMoq } from '../../utils/b2bTradeSanitizer';

export interface ProductClarificationSelection {
  baseQuery: string;
  refinedQuery: string;
  varietyId?: string;
  varietyLabel: string;
  gradeSpecs: string[];
  originCountry: string;
  incoterm: string;
  customNote: string;
}

interface VarietyOption {
  id: string;
  label: string;
  subtitle: string;
  queryValue: string;
  unitHint?: string;
  sectorHint?: string;
}

interface ClarificationBlueprint {
  domainLabel: string;
  reason: string;
  isAgro: boolean;
  varieties: VarietyOption[];
  gradeOptions: string[];
}

function titleCaseClean(input: string): string {
  return String(input || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map(w =>
      w
        .split('-')
        .map(part => (part ? part.charAt(0).toUpperCase() + part.slice(1).toLowerCase() : ''))
        .join('-')
    )
    .join(' ');
}

/**
 * Returns true when a search query is broad or ambiguous (e.g. "potato", "oil", "steel", "rice", "solar")
 * and the user has not yet confirmed the exact product/lead type.
 * While this returns true, callers MUST hide uncertain search results until the user confirms their options.
 */
export function needsSearchClarification(
  rawQuery: string,
  activeSelection: ProductClarificationSelection | null
): boolean {
  const trimmed = String(rawQuery || '').trim();
  if (trimmed.length < 2) return false;

  // Already confirmed by the user for this exact refined query
  if (
    activeSelection &&
    activeSelection.refinedQuery.trim().toLowerCase() === trimmed.toLowerCase()
  ) {
    return false;
  }

  // Specific technical codes / SKUs / IDs (e.g. EN590 10ppm, ICUMSA 45, JP54, ASTM A36, RFQ-..., prod-...) are already exact
  if (
    /^(?:rfq|prod|comp|buyer)-/i.test(trimmed) ||
    /\b(?:en\s*-?\s*590|icumsa\s*-?\s*45|jp\s*-?\s*54|jet\s*-?\s*a\s*-?\s*1|sn\s*500|sn\s*150|astm|din\s*\d+|iso\s*\d+|hs\s*\d{4})\b/i.test(
      trimmed
    )
  ) {
    return false;
  }

  const words = trimmed
    .split(/\s+/)
    .map(w => w.replace(/[^a-z0-9]/gi, ''))
    .filter(w => w.length >= 2);

  // Any 1-2 word general product query (like "Potato", "Oil", "Sweet Potato", "Steel", "Rice") needs confirmation first
  return words.length >= 1 && words.length <= 2;
}

function buildClarificationBlueprint(rawQuery: string): ClarificationBlueprint {
  const q = String(rawQuery || '').trim();
  const lower = q.toLowerCase();
  const display = titleCaseClean(q);

  const agroGrades = [
    'Export Grade A',
    'Organic / Residue-Free',
    '25–50kg Mesh / PP Bags',
    'Reefer / Cold-Chain',
    '20ft / 40ft FCL',
    'OEM / Retail Pack'
  ];

  const industrialGrades = [
    'ISO / SGS Audited',
    'Factory Direct Bulk',
    'OEM / Custom Spec',
    '20ft / 40ft FCL',
    'Spot / Ready Stock',
    'Annual Contract'
  ];

  // 1. Potatoes & Tubers
  if (/\b(?:potato|potatoes|aloo|sweet\s*potato(?:es)?|fries)\b/i.test(lower)) {
    return {
      domainLabel: 'Fresh & Processed Potatoes',
      reason: `Why we ask: "${display}" can refer to Fresh Crop (Metric Tons), Frozen Fries (Metric Tons), Potato Starch, or Industrial Peeling Machinery (Units). Confirming your exact form prevents wrong images, wrong order units, and irrelevant results.`,
      isAgro: true,
      gradeOptions: agroGrades,
      varieties: [
        {
          id: 'fresh-table-potato',
          label: 'Fresh Table Potatoes',
          subtitle: 'Washed / unwashed export crop (45mm+)',
          queryValue: 'Fresh Potatoes',
          unitHint: 'Metric Tons',
          sectorHint: 'Agriculture & Food Commodities'
        },
        {
          id: 'fresh-sweet-potato',
          label: 'Fresh Sweet Potatoes',
          subtitle: 'Orange / purple / white bulk wholesale',
          queryValue: 'Sweet Potatoes',
          unitHint: 'Metric Tons',
          sectorHint: 'Agriculture & Food Commodities'
        },
        {
          id: 'iqf-frozen-potato',
          label: 'IQF Frozen Cut Potatoes / Fries',
          subtitle: 'Pre-fried French fries, cubes, wedges',
          queryValue: 'Frozen Potato',
          unitHint: 'Metric Tons',
          sectorHint: 'Agriculture & Food Commodities'
        },
        {
          id: 'dehydrated-potato',
          label: 'Dehydrated Potato Flakes / Starch',
          subtitle: 'Food-grade powder, granules & starch',
          queryValue: 'Potato Flakes',
          unitHint: 'Metric Tons',
          sectorHint: 'Agriculture & Food Commodities'
        },
        {
          id: 'seed-potato',
          label: 'Certified Seed Potatoes',
          subtitle: 'High-yield planting seed tubers',
          queryValue: 'Seed Potato',
          unitHint: 'Metric Tons',
          sectorHint: 'Agriculture & Food Commodities'
        },
        {
          id: 'potato-machine',
          label: 'Potato Processing / Peeling Machine',
          subtitle: 'Industrial washer, peeler, slicer or fryer line',
          queryValue: 'Potato Machine',
          unitHint: 'Units',
          sectorHint: 'Industrial Machinery & Equipment'
        }
      ]
    };
  }

  // 2. Oils (disambiguates edible vs lubricant vs crude petroleum & accurate Liters / Barrels / MT units)
  if (/\boil\b/i.test(lower) || /\b(?:sunflower|palm|olive|coconut|soybean|canola|mustard|sesame)\s*oil\b/i.test(lower)) {
    return {
      domainLabel: 'Edible, Lubricant & Petroleum Oils',
      reason: `Why we ask: "${display}" trades in completely different units — Edible & Engine Oils trade in Liters/Drums, Bulk Refinery Oils in Metric Tons, Crude Petroleum in Barrels, and Oil Presses in Units. Choosing below locks in the right unit and matching Trade Heaven records.`,
      isAgro: !/\b(?:crude|fuel|base|lubricant|hydraulic|engine|motor)\b/i.test(lower),
      gradeOptions: /\b(?:crude|fuel|base|lubricant|hydraulic|engine|motor)\b/i.test(lower)
        ? industrialGrades
        : agroGrades,
      varieties: [
        {
          id: 'refined-edible-oil',
          label: 'Refined Edible Cooking Oil (RBD)',
          subtitle: 'Sunflower, palm, soybean in PET / jerrycan',
          queryValue: /sunflower|palm|olive|coconut|soybean|canola|mustard/i.test(lower)
            ? `Refined ${display}`
            : 'Refined Sunflower Oil',
          unitHint: 'Liters',
          sectorHint: 'Agriculture & Food Commodities'
        },
        {
          id: 'virgin-cold-pressed-oil',
          label: 'Extra Virgin / Cold-Pressed Oil',
          subtitle: 'Olive, coconut, avocado & specialty food oil',
          queryValue: 'Extra Virgin Olive Oil',
          unitHint: 'Liters',
          sectorHint: 'Agriculture & Food Commodities'
        },
        {
          id: 'crude-veg-oil',
          label: 'Crude Vegetable Oil (Bulk Flexitank)',
          subtitle: 'Unrefined agro oil for refineries',
          queryValue: 'Crude Sunflower Oil Bulk Flexitank',
          unitHint: 'Metric Tons',
          sectorHint: 'Agriculture & Food Commodities'
        },
        {
          id: 'lubricant-base-oil',
          label: 'Engine Oil / Industrial Lubricant',
          subtitle: '5W-30 / 15W-40, hydraulic & gear lubricants',
          queryValue: 'Engine Oil Lubricant',
          unitHint: 'Liters',
          sectorHint: 'Energy, Fuel & Petrochemicals'
        },
        {
          id: 'crude-fuel-oil',
          label: 'Crude Petroleum / Fuel Oil',
          subtitle: 'Brent, ESPO, BLCO & refinery crude contracts',
          queryValue: 'Crude Oil',
          unitHint: 'Barrels',
          sectorHint: 'Energy, Fuel & Petrochemicals'
        },
        {
          id: 'oil-machine',
          label: 'Oil Press / Refining Machine',
          subtitle: 'Cold press expeller & refinery plant',
          queryValue: 'Oil Press Machine',
          unitHint: 'Units',
          sectorHint: 'Industrial Machinery & Equipment'
        }
      ]
    };
  }

  // 3. Fresh Vegetables & Fruits
  if (
    /\b(?:vegetable|vegetables|onion|onions|tomato|tomatoes|garlic|ginger|carrot|carrots|mango|mangoes|banana|bananas|apple|apples|orange|lemon|citrus|fruit|fruits|avocado|broccoli|chilli|chili|pepper|mushroom|cabbage|cauliflower|okra|spinach|yam|cassava|pineapple|pomegranate|grape|berry|dates?)\b/i.test(
      lower
    )
  ) {
    return {
      domainLabel: `Fresh & Processed ${display}`,
      reason: `Why we ask: "${display}" can be traded as fresh crop, IQF frozen, dehydrated powder (Metric Tons), or processing equipment (Units). Selecting the exact form ensures accurate pricing, units, and Trade Heaven matches.`,
      isAgro: true,
      gradeOptions: agroGrades,
      varieties: [
        {
          id: 'fresh-whole',
          label: `Fresh Whole ${display}`,
          subtitle: 'New crop export grade, sorted & graded',
          queryValue: `Fresh ${display}`
        },
        {
          id: 'iqf-frozen',
          label: `IQF Frozen Cut ${display}`,
          subtitle: 'Individually quick frozen for foodservice',
          queryValue: `Frozen ${display}`
        },
        {
          id: 'dehydrated-dried',
          label: `Dehydrated / Dried ${display} Powder`,
          subtitle: 'Flakes, slices, granules or fine powder',
          queryValue: `Dried ${display}`
        },
        {
          id: 'organic-certified',
          label: `Organic Certified ${display}`,
          subtitle: 'Residue-free / GlobalGAP certified lots',
          queryValue: `Organic ${display}`
        },
        {
          id: 'canned-puree',
          label: `Canned / Puree / Paste ${display}`,
          subtitle: 'Aseptic drums, tins & retail jars',
          queryValue: `${display} Paste`
        },
        {
          id: 'produce-machine',
          label: `${display} Sorting / Processing Machine`,
          subtitle: 'Washer, grader, dehydrator or packing line',
          queryValue: `${display} Machine`
        }
      ]
    };
  }

  // 4. Rice, Sugar, Grains, Spices, Coffee, Nuts, Pulses
  if (
    /\b(?:rice|basmati|wheat|corn|maize|sugar|icumsa|coffee|cocoa|tea|cashew|almond|nut|nuts|spice|spices|vanilla|turmeric|cardamom|pulses?|lentils?|chickpeas?|beans?|peas?|flour|grain|grains|honey|jam|jams)\b/i.test(
      lower
    )
  ) {
    return {
      domainLabel: `Bulk Agro & Food — ${display}`,
      reason: `Why we ask: Bulk agro commodities trade in Metric Tons (or KG for high-value spices), whereas retail packs trade in Cartons and mills in Units. Picking your exact specification ensures accurate units and live demand.`,
      isAgro: true,
      gradeOptions: agroGrades,
      varieties: [
        {
          id: 'export-grade-bulk',
          label: `Export Grade A Bulk ${display}`,
          subtitle: 'Direct mill / exporter wholesale lots',
          queryValue: display,
          unitHint: 'Metric Tons'
        },
        {
          id: 'raw-unprocessed',
          label: `Raw / Unprocessed ${display}`,
          subtitle: 'Farm-gate or raw processing feedstock',
          queryValue: `Raw ${display}`
        },
        {
          id: 'organic-specialty',
          label: `Organic / Specialty ${display}`,
          subtitle: 'Certified organic & single-origin lots',
          queryValue: `Organic ${display}`
        },
        {
          id: 'retail-private-label',
          label: `Retail Packaged / Private Label ${display}`,
          subtitle: 'OEM custom bags, pouches or jars',
          queryValue: `Packaged ${display}`
        },
        {
          id: 'agro-machine',
          label: `${display} Milling / Packing Machine`,
          subtitle: 'Processing, sorting or packaging equipment',
          queryValue: `${display} Machine`
        }
      ]
    };
  }

  // 5. Fuel & Energy
  if (/\b(?:diesel|en590|jet\s*a1|jp54|fuel|crude|petroleum|coal|bitumen|lng|lpg|mazut)\b/i.test(lower)) {
    return {
      domainLabel: 'Refined Fuels & Energy Contracts',
      reason: `Why we ask: Energy contracts use different trade units — Crude Oil & Jet A1 trade in Barrels, while EN590 Diesel, Coal, Bitumen & LNG trade in Metric Tons. Confirming your exact fuel grade locks in accurate Trade Heaven volumes and pricing.`,
      isAgro: false,
      gradeOptions: industrialGrades,
      varieties: [
        {
          id: 'en590-10ppm',
          label: 'EN590 10ppm ULSD Diesel',
          subtitle: 'SGS verified FOB Rotterdam / Fujairah / CIF',
          queryValue: 'EN590 10ppm Diesel',
          unitHint: 'Metric Tons'
        },
        {
          id: 'jet-a1',
          label: 'Jet A1 Aviation Turbine Fuel',
          subtitle: 'Colonial grade / DEF STAN 91-91 bulk',
          queryValue: 'Jet A1 Aviation Fuel',
          unitHint: 'Barrels'
        },
        {
          id: 'crude-oil',
          label: 'Crude Oil (ESPO / Brent / BLCO)',
          subtitle: 'Refinery crude contracts in barrels',
          queryValue: 'Crude Oil',
          unitHint: 'Barrels'
        },
        {
          id: 'thermal-coking-coal',
          label: 'Thermal / Metallurgical Coking Coal',
          subtitle: 'Bulk vessel lots, GAR 5500–6500 kcal',
          queryValue: 'Coking Coal',
          unitHint: 'Metric Tons'
        },
        {
          id: 'bitumen-asphalt',
          label: 'Bitumen 60/70 & 80/100',
          subtitle: 'Steel drums, jumbo bags or bulk tanker',
          queryValue: 'Bitumen 60/70',
          unitHint: 'Metric Tons'
        },
        {
          id: 'lng-lpg',
          label: 'LNG / LPG Bulk Supply',
          subtitle: 'Propane / butane mix, vessel or ISO tank',
          queryValue: 'LPG LNG Gas',
          unitHint: 'Metric Tons'
        }
      ]
    };
  }

  // 5b. Ferroalloys, Manganese, Silicon, Chrome & Metallurgical Minerals
  if (/\b(?:ferro[\s-]*silico|silico[\s-]*manganese|ferro[\s-]*manganese|ferro[\s-]*silicon|ferro[\s-]*chrome|ferro[\s-]*alloy|manganese|chromite|bauxite|ilmenite|rutile|zircon|fluorspar|alumina|silicon\s*metal)\b/i.test(lower)) {
    return {
      domainLabel: `Ferroalloys & Minerals — ${display}`,
      reason: `Why we ask: Metallurgical alloys like ${display} are priced per Metric Ton based on lump size (10–50mm / 10–100mm), chemical grade (e.g. 65/17 or 60/14), and carbon content. Selecting your exact spec lets Trade Heaven pull matching global steelmill buyers & suppliers.`,
      isAgro: false,
      gradeOptions: [
        '10–50mm / 10–100mm Lumps',
        '1 MT Jumbo FIBC Bags',
        'SGS / MTC Lab Analysis',
        '20ft / 40ft FCL Bulk',
        'Spot / Ready Stock',
        'Annual Steelmill Contract'
      ],
      varieties: [
        {
          id: 'standard-lumps',
          label: `${display} — Standard Lumps (10–50mm / 10–100mm)`,
          subtitle: 'Steelmaking grade bulk export in 1 MT jumbo bags',
          queryValue: display,
          unitHint: 'Metric Tons'
        },
        {
          id: 'high-grade-alloy',
          label: `${display} — High-Purity / Low-Carbon Grade`,
          subtitle: 'Low phosphorus/sulfur refined alloy specification',
          queryValue: `${display} Low Carbon`,
          unitHint: 'Metric Tons'
        },
        {
          id: 'fines-briquettes',
          label: `${display} — Fines, Granules or Briquettes`,
          subtitle: '0–10mm screened fines, powder or furnace briquettes',
          queryValue: `${display} Briquettes`,
          unitHint: 'Metric Tons'
        },
        {
          id: 'raw-ore',
          label: `${display} — Raw Mineral / Ore Feedstock`,
          subtitle: 'Bulk vessel / container smelting ore supply',
          queryValue: `${display} Ore`,
          unitHint: 'Metric Tons'
        }
      ]
    };
  }

  // 6. Metals, Copper, Steel, Aluminum
  if (/\b(?:copper|steel|stainless|aluminum|aluminium|iron|metal|scrap|cathode|rebar|coil|brass|zinc|nickel|titanium|alloy)\b/i.test(lower)) {
    return {
      domainLabel: `Industrial Metals — ${display}`,
      reason: `Why we ask: Industrial metals trade in Metric Tons for cathodes, coils, pipes, and scrap, while CNC/forming machinery trades in Units. Choosing the exact form ensures accurate tonnage quotes and matched Trade Heaven buyers.`,
      isAgro: false,
      gradeOptions: industrialGrades,
      varieties: [
        {
          id: 'cathodes-ingots',
          label: `Grade A ${display} Cathodes / Ingots`,
          subtitle: '99.99% LME purity, SGS / CIQ inspected',
          queryValue: `${display} Cathode`
        },
        {
          id: 'coils-sheets',
          label: `${display} Coils / Sheets / Plates`,
          subtitle: 'Cold-rolled, hot-rolled or galvanized',
          queryValue: `${display} Coil`
        },
        {
          id: 'pipes-rebar-profiles',
          label: `${display} Pipes / Rebar / Rods`,
          subtitle: 'Structural & construction grade lengths',
          queryValue: `${display} Pipe`
        },
        {
          id: 'industrial-scrap',
          label: `${display} Scrap (Millberry / HMS)`,
          subtitle: 'Clean bare bright wire or shredded scrap',
          queryValue: `${display} Scrap`
        },
        {
          id: 'metal-machine',
          label: `${display} Forming / CNC Machinery`,
          subtitle: 'Rolling mill, cutting or fabrication machine',
          queryValue: `${display} Machine`
        }
      ]
    };
  }

  // 7. Solar, Battery & Electronics
  if (/\b(?:solar|battery|lithium|inverter|panel|led|pcb|semiconductor|electronic|cable|wire|sensor)\b/i.test(lower)) {
    return {
      domainLabel: `Clean Energy & Electronics — ${display}`,
      reason: `Why we ask: Solar panels and electronic components trade in Pieces, while inverters and battery systems trade in Units. Picking your exact hardware type guarantees accurate unit pricing and relevant Trade Heaven listings.`,
      isAgro: false,
      gradeOptions: industrialGrades,
      varieties: [
        {
          id: 'solar-panels',
          label: 'Tier-1 Monocrystalline Solar Panels',
          subtitle: '550W–700W N-Type bifacial PV modules',
          queryValue: 'Solar Panel',
          unitHint: 'Pieces'
        },
        {
          id: 'lithium-ess',
          label: 'LiFePO4 / Lithium ESS Battery Packs',
          subtitle: '48V rack, wall-mount & commercial BESS',
          queryValue: 'Lithium Battery',
          unitHint: 'Units'
        },
        {
          id: 'inverters',
          label: 'Hybrid & Grid-Tie Solar Inverters',
          subtitle: '5kW–100kW three-phase MPPT inverters',
          queryValue: 'Solar Inverter',
          unitHint: 'Units'
        },
        {
          id: 'oem-components',
          label: `OEM ${display} Components / Hardware`,
          subtitle: 'Direct factory electronics & assemblies',
          queryValue: display,
          unitHint: 'Pieces'
        }
      ]
    };
  }

  // 8. Textiles, Apparel & Leather
  if (/\b(?:leather|cotton|fabric|textile|apparel|garment|yarn|belt|denim|shoe|footwear|clothing|shirt|jacket)\b/i.test(lower)) {
    return {
      domainLabel: `Textiles, Apparel & Leather — ${display}`,
      reason: `Why we ask: Finished garments trade in Pieces, footwear in Pairs, fabric in Rolls/Meters, and sewing machinery in Units. Confirming below ensures Trade Heaven shows the right order unit and verified matches.`,
      isAgro: false,
      gradeOptions: industrialGrades,
      varieties: [
        {
          id: 'raw-fabric-hides',
          label: `Raw ${display} Rolls / Hides`,
          subtitle: 'Bulk mill rolls, full-grain hides or greige',
          queryValue: `${display} Fabric`,
          unitHint: 'Rolls'
        },
        {
          id: 'finished-oem',
          label: `Finished OEM ${display} (Private Label)`,
          subtitle: 'Custom logo, sizing & retail packaging',
          queryValue: display,
          unitHint: 'Pieces'
        },
        {
          id: 'yarn-thread',
          label: 'Spun Yarn / Thread / Trims',
          subtitle: 'Combed cotton, polyester & industrial cones',
          queryValue: `${display} Yarn`,
          unitHint: 'Metric Tons'
        },
        {
          id: 'textile-machine',
          label: `${display} Sewing / Weaving Machinery`,
          subtitle: 'Industrial loom, cutter or stitching machine',
          queryValue: `${display} Machine`,
          unitHint: 'Units'
        }
      ]
    };
  }

  // 9. Chemicals & Polymers
  if (/\b(?:chemical|polymer|resin|hdpe|ldpe|pvc|pp|urea|fertilizer|plastic|acid|caustic|solvent)\b/i.test(lower)) {
    return {
      domainLabel: `Chemicals & Polymers — ${display}`,
      reason: `Why we ask: Dry resins and fertilizers trade in Metric Tons, whereas liquid acids and solvents trade in Liters or Drums. Selecting your exact form ensures realistic Trade Heaven order units and specifications.`,
      isAgro: false,
      gradeOptions: industrialGrades,
      varieties: [
        {
          id: 'virgin-granules',
          label: `Virgin ${display} Granules / Pellets`,
          subtitle: 'Injection, blow molding or film grade',
          queryValue: `${display} Granules`
        },
        {
          id: 'recycled-regrind',
          label: `Recycled ${display} Flakes / Regrind`,
          subtitle: 'Washed PCR / PIR industrial feedstock',
          queryValue: `Recycled ${display}`
        },
        {
          id: 'industrial-coa',
          label: `Industrial Grade ${display} (COA / MSDS)`,
          subtitle: '25kg bags, IBC totes or bulk drums',
          queryValue: `Industrial ${display}`
        },
        {
          id: 'agri-fertilizer',
          label: 'Agricultural / Fertilizer Grade',
          subtitle: 'Prilled / granular bulk export supply',
          queryValue: `${display} Fertilizer`
        }
      ]
    };
  }

  // 10. Machinery & Heavy Equipment
  if (/\b(?:machine|machinery|cnc|excavator|loader|crane|generator|genset|pump|tractor|forklift|compressor)\b/i.test(lower)) {
    return {
      domainLabel: `Industrial Machinery — ${display}`,
      reason: `Why we ask: Complete machinery trades in Units, turnkey production lines in Sets, and replacement spare parts in Pieces. Choosing below helps Trade Heaven match exact equipment buyers & factories.`,
      isAgro: false,
      gradeOptions: industrialGrades,
      varieties: [
        {
          id: 'new-oem-machine',
          label: `New Factory OEM ${display}`,
          subtitle: 'CE / ISO certified commercial equipment',
          queryValue: display,
          unitHint: 'Units'
        },
        {
          id: 'turnkey-line',
          label: `Complete ${display} Production Line`,
          subtitle: 'Automated turnkey plant with installation',
          queryValue: `${display} Line`,
          unitHint: 'Sets'
        },
        {
          id: 'spare-parts',
          label: `${display} Spare Parts & Attachments`,
          subtitle: 'OEM replacement parts & wear components',
          queryValue: `${display} Parts`,
          unitHint: 'Pieces'
        }
      ]
    };
  }

  // 11. Universal Smart B2B Selector (works for ANY searched keyword — auto-infers realistic B2B trade unit!)
  const inferredUnit = resolveRealisticB2bMoq({ title: display, productName: display }).unit;
  return {
    domainLabel: `Specify Exact "${display}"`,
    reason: `Why we ask: Confirming whether you need bulk commercial ${display} (traded in ${inferredUnit}), OEM/custom specifications, or processing machinery (Units) ensures Trade Heaven fetches exact global matches with the right order units and pricing.`,
    isAgro: false,
    gradeOptions: industrialGrades,
    varieties: [
      {
        id: 'finished-export',
        label: `Commercial / Export Grade ${display}`,
        subtitle: `Standard verified bulk supply (measured in ${inferredUnit})`,
        queryValue: `Commercial ${display}`,
        unitHint: inferredUnit
      },
      {
        id: 'raw-bulk',
        label: `Raw / Unprocessed Bulk ${display}`,
        subtitle: `Primary bulk feedstock & mill supply (${inferredUnit})`,
        queryValue: `Raw ${display}`,
        unitHint: inferredUnit
      },
      {
        id: 'oem-private-label',
        label: `OEM / Custom Specification ${display}`,
        subtitle: `Custom grading, labeling & packaging (${inferredUnit})`,
        queryValue: `OEM ${display}`,
        unitHint: inferredUnit
      },
      {
        id: 'processing-machine',
        label: `${display} Processing / Production Machine`,
        subtitle: 'Industrial equipment for making or packing this product',
        queryValue: `${display} Machine`,
        unitHint: 'Units'
      }
    ]
  };
}

interface ProductSearchClarifierProps {
  searchQuery: string;
  resultCount: number;
  activeCountries?: string[];
  selectedIncoterm?: string;
  activeSelection: ProductClarificationSelection | null;
  mode?: 'products' | 'buy_leads' | 'buyers';
  showIncotermStep?: boolean;
  onApplyClarification: (selection: ProductClarificationSelection) => void;
  onResetClarification: () => void;
}

export const ProductSearchClarifier: React.FC<ProductSearchClarifierProps> = ({
  searchQuery,
  resultCount,
  activeCountries = [],
  selectedIncoterm = 'ALL',
  activeSelection,
  mode = 'products',
  showIncotermStep = true,
  onApplyClarification,
  onResetClarification
}) => {
  const trimmedQuery = searchQuery.trim();
  const baseQuery = activeSelection?.baseQuery || trimmedQuery;

  const blueprint = useMemo(() => buildClarificationBlueprint(baseQuery), [baseQuery]);
  const isGated = needsSearchClarification(trimmedQuery, activeSelection);

  const [isExpanded, setIsExpanded] = useState<boolean>(() => isGated);
  const [selectedVarietyId, setSelectedVarietyId] = useState<string>('');
  const [selectedGrades, setSelectedGrades] = useState<string[]>([]);
  const [selectedOrigin, setSelectedOrigin] = useState<string>(activeCountries[0] || 'Any');
  const [selectedTerm, setSelectedTerm] = useState<string>(selectedIncoterm || 'ALL');
  const [customNote, setCustomNote] = useState<string>('');
  const [validationMsg, setValidationMsg] = useState<string>('');

  // Keep selector open automatically whenever a new broad query requires confirmation
  useEffect(() => {
    if (!trimmedQuery || trimmedQuery.length < 2) {
      setIsExpanded(false);
      setValidationMsg('');
      return;
    }
    const isSameAsApplied =
      activeSelection &&
      activeSelection.refinedQuery.trim().toLowerCase() === trimmedQuery.toLowerCase();
    if (isSameAsApplied) {
      setIsExpanded(false);
      setValidationMsg('');
      return;
    }
    setSelectedVarietyId('');
    setSelectedGrades([]);
    setSelectedOrigin(activeCountries[0] || 'Any');
    setSelectedTerm(selectedIncoterm || 'ALL');
    setCustomNote('');
    setValidationMsg('');
    setIsExpanded(needsSearchClarification(trimmedQuery, activeSelection));
  }, [trimmedQuery, activeSelection]);

  if (trimmedQuery.length < 2) {
    return null;
  }

  const originOptions = /vanilla/i.test(trimmedQuery)
    ? ['Any', 'Indonesia', 'Madagascar', 'Uganda', 'Papua New Guinea', 'India', 'Comoros']
    : /solar|photovoltaic|inverter/i.test(trimmedQuery)
      ? ['Any', 'China', 'India', 'Vietnam', 'Germany', 'United States']
      : /germanium/i.test(trimmedQuery)
        ? ['Any', 'China', 'Germany', 'Belgium', 'United States', 'Canada']
        : ['Any', 'India', 'Vietnam', 'China', 'UAE', 'Turkey', 'Germany', 'United States'];
  const incotermOptions = ['ALL', 'FOB', 'CIF', 'CFR', 'EXW', 'DDP'];

  const modeCopy =
    mode === 'buy_leads'
      ? {
          badge: 'Exact Buy Lead Selector',
          heading: `Which exact "${titleCaseClean(baseQuery)}" buyer leads do you need?`,
          subtitle:
            'Select the exact product variety and details below. Results stay hidden until you confirm so only accurate buyer RFQs are shown.',
          cta: 'Show Exact Verified Buy Leads',
          originLabel: '3. Preferred Buyer Country',
          collapsedPrompt: `Need a more specific type of "${trimmedQuery}" buy leads?`
        }
      : mode === 'buyers'
        ? {
            badge: 'Exact Buyer Selector',
            heading: `Which exact "${titleCaseClean(baseQuery)}" buyers are you looking for?`,
            subtitle:
              'Select the exact commodity variety and preferences below. Results stay hidden until you confirm so only matching buyers are shown.',
            cta: 'Show Exact Verified Buyers',
            originLabel: '3. Preferred Buyer Country',
            collapsedPrompt: `Need buyers for a more specific type of "${trimmedQuery}"?`
          }
        : {
          badge: 'Exact Supplier & Product Selector',
          heading: `Which exact "${titleCaseClean(baseQuery)}" product are you sourcing?`,
          subtitle:
            'Select the exact variety, grade, or origin below. Results stay hidden until you confirm so only verified matching suppliers, specifications, and trade units are shown.',
          cta: 'Show Verified Supplier Cards',
          originLabel: '3. Preferred Origin',
          collapsedPrompt: `Looking for a more specific type of "${trimmedQuery}"?`
        };

  const toggleGrade = (grade: string) => {
    setSelectedGrades(prev =>
      prev.includes(grade) ? prev.filter(g => g !== grade) : [...prev, grade].slice(0, 3)
    );
  };

  const handleApply = (overrideVariety?: VarietyOption, allowDirectBypass = false) => {
    const chosenVariety =
      overrideVariety || blueprint.varieties.find(v => v.id === selectedVarietyId);

    if (!chosenVariety && !customNote.trim() && !allowDirectBypass) {
      setValidationMsg(
        'Please pick a product type above (or click "Search Directly") so Trade Heaven can match accurate units and verified global suppliers.'
      );
      return;
    }

    setValidationMsg('');
    const baseClean = chosenVariety ? chosenVariety.queryValue : baseQuery;
    const refinedQuery = baseClean.replace(/\s+/g, ' ').trim();
    const selection: ProductClarificationSelection = {
      baseQuery,
      refinedQuery,
      varietyId: chosenVariety?.id || undefined,
      varietyLabel:
        chosenVariety?.label ||
        (customNote.trim() ? `${titleCaseClean(baseQuery)} — ${customNote.trim()}` : titleCaseClean(baseQuery)),
      gradeSpecs: selectedGrades,
      originCountry: selectedOrigin,
      incoterm: selectedTerm,
      customNote: customNote.trim()
    };

    setIsExpanded(false);
    onApplyClarification(selection);
  };

  // Collapsed bar (only allowed once clarified or when query is already specific)
  if (!isExpanded && !isGated) {
    return (
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2.5 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          {activeSelection ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <SlidersHorizontal className="w-4 h-4 text-blue-600 shrink-0" />
          )}
          <div className="min-w-0">
            {activeSelection ? (
              <div className="flex flex-wrap items-center gap-1.5 text-slate-800 font-semibold">
                <span>Confirmed Match:</span>
                <span className="text-blue-700 font-bold">{activeSelection.varietyLabel}</span>
                {activeSelection.gradeSpecs.length > 0 && (
                  <span className="text-slate-500">· {activeSelection.gradeSpecs.join(', ')}</span>
                )}
                {activeSelection.originCountry !== 'Any' && (
                  <span className="text-emerald-700 font-semibold">· {activeSelection.originCountry}</span>
                )}
                {showIncotermStep && activeSelection.incoterm !== 'ALL' && (
                  <span className="text-slate-600 font-mono">· {activeSelection.incoterm}</span>
                )}
                <span className="text-slate-400 font-mono">({resultCount} found)</span>
              </div>
            ) : (
              <span className="text-slate-700 font-medium">{modeCopy.collapsedPrompt}</span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setIsExpanded(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-blue-50 text-blue-700 border border-blue-200 font-bold text-xs transition-colors cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>{activeSelection ? 'Change Options' : 'Specify Exact Details'}</span>
            <ChevronDown className="w-3.5 h-3.5" />
          </button>
          {activeSelection && (
            <button
              type="button"
              onClick={() => {
                setSelectedVarietyId('');
                setSelectedGrades([]);
                setSelectedOrigin('Any');
                setSelectedTerm('ALL');
                setCustomNote('');
                setValidationMsg('');
                onResetClarification();
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-600 border border-slate-200 font-semibold text-xs transition-colors cursor-pointer"
              title="Reset specification"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white border-2 border-blue-200 rounded-xl sm:rounded-2xl p-3.5 sm:p-5 shadow-xs space-y-4">
      {/* Header (Clean — no sparkle icon) */}
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-0.5 min-w-0">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-blue-700">
            <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
            <span>
              {modeCopy.badge} · {blueprint.domainLabel}
            </span>
          </div>
          <h3 className="text-sm sm:text-base font-black text-slate-900 leading-snug">
            {modeCopy.heading}
          </h3>
          <p className="text-xs text-slate-600">{modeCopy.subtitle}</p>
        </div>
        {!isGated && (
          <button
            type="button"
            onClick={() => setIsExpanded(false)}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
            title="Minimize options"
          >
            <ChevronUp className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Clear Reason Banner explaining WHY Trade Heaven asks for these details */}
      <div className="flex items-start gap-2.5 p-3 rounded-xl bg-blue-50/80 border border-blue-200/80 text-xs text-blue-950 leading-relaxed">
        <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
        <p className="font-medium">{blueprint.reason}</p>
      </div>

      {/* Step 1: Exact Product Variety / Type */}
      <div className="space-y-2">
        <div className="text-[11px] font-bold text-slate-700 uppercase tracking-wide">
          1. Select Product Type / Variety <span className="text-rose-600">*</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {blueprint.varieties.map(opt => {
            const isSelected = selectedVarietyId === opt.id;
            const optUnit = opt.unitHint || resolveRealisticB2bMoq({ title: opt.queryValue, productName: opt.queryValue }).unit;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setSelectedVarietyId(isSelected ? '' : opt.id);
                  if (validationMsg) setValidationMsg('');
                }}
                className={`text-left p-2.5 sm:p-3 rounded-xl border transition-all cursor-pointer flex items-start justify-between gap-2 ${
                  isSelected
                    ? 'bg-blue-600 border-blue-600 text-white shadow-xs'
                    : 'bg-slate-50 hover:bg-blue-50/60 border-slate-200 hover:border-blue-300 text-slate-900'
                }`}
              >
                <div className="min-w-0">
                  <div className={`text-xs font-bold leading-snug ${isSelected ? 'text-white' : 'text-slate-900'}`}>
                    {opt.label}
                  </div>
                  <div className={`text-[11px] mt-0.5 leading-tight ${isSelected ? 'text-blue-100' : 'text-slate-500'}`}>
                    {opt.subtitle}
                  </div>
                  <div className={`text-[10px] font-mono font-bold mt-1.5 ${isSelected ? 'text-blue-100' : 'text-blue-700'}`}>
                    Trade Unit: {optUnit}
                  </div>
                </div>
                <div
                  className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 mt-0.5 ${
                    isSelected ? 'bg-white text-blue-600 border-white' : 'border-slate-300 bg-white'
                  }`}
                >
                  {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Step 2: Quality Grade & Packaging (Multi-select) */}
      <div className="space-y-2">
        <div className="text-[11px] font-bold text-slate-700 uppercase tracking-wide">
          2. Grade, Packaging &amp; Volume <span className="text-slate-400 font-medium normal-case">(optional)</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {blueprint.gradeOptions.map(grade => {
            const active = selectedGrades.includes(grade);
            return (
              <button
                key={grade}
                type="button"
                onClick={() => toggleGrade(grade)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer flex items-center gap-1 ${
                  active
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-blue-300 hover:bg-slate-50'
                }`}
              >
                {active && <Check className="w-3 h-3 shrink-0" />}
                <span>{grade}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Step 3: Origin & Trade Terms + Optional Custom Note */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1 border-t border-slate-100">
        <div className="space-y-1.5">
          <div className="text-[11px] font-bold text-slate-700 uppercase tracking-wide">
            {modeCopy.originLabel}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {originOptions.map(country => {
              const active = selectedOrigin === country;
              return (
                <button
                  key={country}
                  type="button"
                  onClick={() => setSelectedOrigin(country)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {country}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="text-[11px] font-bold text-slate-700 uppercase tracking-wide">
            {showIncotermStep ? '4. Trade Term (Incoterm) & Extra Spec' : '4. Extra Specification (Optional)'}
          </div>
          {showIncotermStep && (
            <div className="flex flex-wrap gap-1.5 mb-2">
              {incotermOptions.map(term => {
                const active = selectedTerm === term;
                return (
                  <button
                    key={term}
                    type="button"
                    onClick={() => setSelectedTerm(term)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold border transition-colors cursor-pointer ${
                      active
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {term === 'ALL' ? 'Any Term' : term}
                  </button>
                );
              })}
            </div>
          )}
          <input
            type="text"
            value={customNote}
            onChange={e => {
              setCustomNote(e.target.value);
              if (validationMsg) setValidationMsg('');
            }}
            onKeyDown={e => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleApply();
              }
            }}
            placeholder="Optional detail (e.g. caliber 45mm+, washed, 99.9% purity, HS code)..."
            className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
          />
        </div>
      </div>

      {validationMsg && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold">
          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
          <span>{validationMsg}</span>
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 pt-2 border-t border-slate-100">
        <div className="text-[11px] text-slate-500">
          {selectedVarietyId
            ? `Ready to fetch live & verified Trade Heaven results for "${
                blueprint.varieties.find(v => v.id === selectedVarietyId)?.label
              }".`
            : 'Pick an option above for exact units & specs, or click "Search Directly" to fetch global Trade Heaven matches immediately.'}
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleApply(undefined, true)}
            className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs transition-colors cursor-pointer"
          >
            Search Directly
          </button>
          <button
            type="button"
            onClick={() => handleApply()}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-xs transition-colors cursor-pointer"
          >
            <Search className="w-3.5 h-3.5 shrink-0" />
            <span>{modeCopy.cta}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
