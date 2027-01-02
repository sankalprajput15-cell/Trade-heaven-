import { Product, RfqRequirement } from '../types';
import {
  stripMismatchedCategoryModifiers,
  sanitizeProductSpecifications
} from './catalogIntegrity';
import { isPaidPlanTier, isKycEligibleTier, isSampleOrGeneratedRfq, isSampleEntity } from './verificationBadgeUtils';

function hashSeed(input: string): number {
  let h = 2166136261;
  const str = String(input || 'tradeheaven');
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function pickFrom<T>(seed: string, list: readonly T[]): T {
  return list[hashSeed(seed) % list.length];
}

function roundPrice(n: number): number {
  if (n < 1) return Math.max(0.04, Math.round(n * 1000) / 1000);
  if (n < 20) return Math.round(n * 100) / 100;
  if (n < 500) return Math.round(n * 10) / 10;
  return Math.round(n);
}

function pickInRange(seed: string, min: number, max: number): number {
  const ratio = (hashSeed(seed) % 1000) / 999;
  return roundPrice(min + ratio * (max - min));
}

function clampOrPickPrice(rawPrice: number, min: number, max: number, seed: string): number {
  if (Number.isFinite(rawPrice) && rawPrice >= min && rawPrice <= max) {
    return roundPrice(rawPrice);
  }
  return pickInRange(`${seed}|price`, min, max);
}

function clampOrPickQty(rawQty: number, min: number, max: number, presets: readonly number[], seed: string): number {
  if (Number.isFinite(rawQty) && rawQty >= min && rawQty <= max) {
    return Math.max(1, Math.round(rawQty));
  }
  return pickFrom(`${seed}|qty`, presets);
}

export interface RealisticB2bSpec {
  moq: number;
  unit: string;
  unitSingular: string;
  minOrderQuantity: string;
  benchmarkUnitPriceUsd: number;
}

// =============================================================================
// SPECIFICITY-ORDERED REAL-WORLD B2B COMMODITY & INDUSTRIAL PRICING MATCHERS
// Every regex uses strict word boundaries so "Golden Sella Basmati" never matches
// "gold", "Broccoli Florets" never matches "ore", and "Rice Cooker" never matches
// bulk grain "rice".
// =============================================================================

const TURNKEY_PLANT_REGEX =
  /\b(power\s*plant|processing\s*plant|milling\s*plant|crushing\s*plant|crusher\s*plant|refinery\s*plant|turnkey\s*line|complete\s*turnkey|production\s*line|gas\s*turbine|steam\s*turbine|wind\s*turbine|hydro\s*turbine|substation|cogeneration|chp\s*plant|\d+\s*mw\b|\d+\s*tpd\b)\b/i;

const AIRCRAFT_ENGINE_REGEX = /\b(aircraft\s*engine|jet\s*engine|turbine\s*engine)\b/i;
const SPARES_OR_PARTS_REGEX = /\b(spares?|spare\s*parts?|parts?|attachments?|buckets?|filters?|brake\s*discs?|suspension\s*kits?|components?|accessories|fittings|cartridges?|valves?|nozzles?|bearings?|seals?|gaskets?)\b/i;
const SCRAP_REGEX = /\b(scrap|waste|recycl(?:ed|ing)|offcuts?|shredded|ubc|hms\s*1|elmo|meatball|e-?waste|used\s*steel\s*rail)\b/i;

const CAT_EARTHMOVING_REGEX =
  /\b(cat\s*(?:earth|320|323|325|330|336|340|349|374|390|395|d\d|9\d\d|120|140|160)|caterpillar\b|earth\s*mov(?:ing|er)|earthmoving\s*(?:machine|equipment|unit|fleet)|komatsu\s*(?:pc|d\d|wa)|hitachi\s*zx|volvo\s*ec\d|jcb\s*(?:3cx|4cx|js))\b/i;

const JADE_GEMSTONE_REGEX =
  /\b(jade(?:ite)?|nephrite|emerald|ruby|sapphire|topaz|amethyst|tourmaline|opal|cabochon|precious\s*stone|semi-?precious\s*stone|gemstone|raw\s*jade|jade\s*(?:boulder|rough|carving|bead|pendant|bangle))\b/i;

const HEAVY_EQUIPMENT_REGEX =
  /\b(excavators?|bulldozers?|wheel\s*loaders?|backhoes?|motor\s*graders?|skid\s*steers?|earth\s*mov(?:ing|ers?)|tower\s*cranes?|mobile\s*cranes?|crawler\s*cranes?|drilling\s*rigs?|concrete\s*pumps?|dump\s*trucks?|cargo\s*trucks?|combine\s*harvesters?|agricultural\s*harvesters?|farm\s*tractors?|tractors?|forklifts?|diesel\s*generators?|gas\s*generators?|power\s*generators?|standby\s*generators?|industrial\s*generators?|portable\s*generators?|generator\s*sets?|gensets?|generators?|cnc\s*machin(?:e|ing|ery)|injection\s*molding|packaging\s*machines?|printing\s*machines?|refinery\s*machin(?:e|ery)|oil\s*press\s*machin(?:e|ery)|extraction\s*machin(?:e|ery)|processing\s*machin(?:e|ery)|distillation\s*machin(?:e|ery)|making\s*machin(?:e|ery)|filling\s*machin(?:e|ery)|crushing\s*machin(?:e|ery)|milling\s*machin(?:e|ery)|laser\s*cutting|weaving\s*looms?|industrial\s*boilers?|industrial\s*chillers?|elevators?|escalators?)\b/i;

const STORAGE_BLADDER_TANK_REGEX =
  /\b(fuel\s*bladders?|oil\s*bladders?|storage\s*bladders?|collapsible\s*(?:closed\s*)?(?:fuel|oil|water|liquid)?\s*bladder(?:\s*tanks?)?|pillow\s*tanks?|flexi\s*tanks?|fuel\s*tanks?|oil\s*tanks?|storage\s*tanks?|diesel\s*tanks?|water\s*tanks?|ibc\s*tanks?|bladder\s*tanks?|bladders?|fuel\s*hoses?|dispenser\s*nozzles?|flow\s*meters?|pressure\s*gauges?)\b/i;

const SOLAR_PANEL_REGEX = /\b(solar\s*panels?|pv\s*panels?|photovoltaic\s*modules?|monocrystalline\s*solar|polycrystalline\s*solar|topcon.*solar|bifacial.*solar)\b/i;
const SOLAR_INVERTER_BATTERY_REGEX = /\b(solar\s*(?:hybrid\s*)?inverters?|hybrid\s*inverters?|power\s*inverters?|grid[- ]?tie\s*inverters?|micro[- ]?inverters?|ac\/?dc\s*inverters?|vfd\s*inverters?|\binverters?\b|lifepo4|lithium\s*batter(?:y|ies)|server\s*rack\s*batter(?:y|ies)|energy\s*storage\s*systems?|ups\s*systems?)\b/i;
const PRECISION_METAL_FLANGE_REGEX = /\b(titanium\s*(?:flanges?|valves?|fittings?|bolts?|pipes?|tubes?|rods?|bars?|sheets?|plates?)|industrial\s*flanges?|stainless\s*flanges?|pipe\s*flanges?)\b/i;
const LIGHT_MACHINERY_REGEX =
  /\b(welder|welding\s*machine|welding\s*generator|air\s*compressor|compressor|water\s*pump|submersible\s*pump|centrifugal\s*pump|transformer|switchgear|lawn\s*mower|mower|chopper|shredder|sheller|grinder|threshing\s*machine)\b/i;

const APPLIANCE_ELECTRONICS_REGEX =
  /\b(rice\s*cooker|electric\s*cooker|pressure\s*cooker|kitchen\s*cooker|blender|kettle|toaster|microwave|refrigerator|freezer|air\s*conditioner|washing\s*machine|dishwasher|vacuum\s*cleaner|water\s*heater|ceiling\s*fan|electric\s*fan|television|smart\s*tv|laptop|notebook|tablet|smartphone|mobile\s*phone|iphone|samsung\s*galaxy|macbook|monitor|projector|printer|scanner|drone|router|audio\s*amplifier|bluetooth\s*speaker|earbuds?|headphones?|smartwatch|cctv|security\s*camera|power\s*bank|phone\s*charger|usb\s*cable|charging\s*cable|adapter|keyboard|computer\s*mouse|motherboard|graphics\s*card|ssd\s*drive|memory\s*card|pcb\s*board|semiconductor|microchip|sensor\s*module|led\s*light|led\s*bulb|street\s*light|flood\s*light|flashlight)\b/i;

const VEHICLES_REGEX =
  /\b(electric\s*car|ev\s*car|sedan|suv\s*vehicle|pickup\s*truck|passenger\s*bus|cargo\s*van|minivan|motorcycle|motorbike|electric\s*scooter|e-?bike|bicycle|atv\s*quad|golf\s*cart|semi-?trailer|flatbed\s*trailer|ambulance|fire\s*truck)\b/i;

const SOFTWARE_LICENSE_REGEX = /\b(software|saas|erp\s*system|crm\s*platform|antivirus|cloud\s*license|enterprise\s*license)\b/i;
const ADVISORY_SERVICE_REGEX = /\b(legal\s*&\s*trade|escrow\s*advisory|consulting\s*service|inspection\s*service|freight\s*forwarding|customs\s*brokerage)\b/i;

const GOLD_BULLION_REGEX = /\b(gold\s*(?:bar|bullion|dore|dust|nugget|ingot)|alluvial\s*(?:raw\s*)?gold|au\s*metal|physical\s*gold)\b/i;
const SILVER_PLATINUM_REGEX = /\b(silver\s*(?:bar|bullion|ingot)|platinum\s*(?:bar|bullion|ingot)|palladium\s*(?:bar|ingot))\b/i;
const GERMANIUM_WAFER_REGEX = /\bgermanium\s*wafers?\b/i;
const GERMANIUM_CONSUMER_OR_OPTIC_REGEX = /\b(mattress|heating\s*pad|massage|therapy|thermal\s*mat|car\s*seat|pillow|cushion|bracelet|necklace|ring|jewelry|pendant|lenses?|lens|optic(?:s|al)?)\b/i;
const GERMANIUM_METAL_REGEX = /\bgermanium\b/i;
const COPPER_POWDER_REGEX = /\b(copper|bronze)\b.*\bpowder\b|\bpowder\b.*\bcopper\b/i;
const EWASTE_CPU_SCRAP_REGEX = /\b(cpu|processor|pcb|motherboard|ram\s*stick|ic\s*chip)\b.*\bscrap\b|\bgold\s*recovery\b/i;

const JET_FUEL_REGEX = /\b(jet\s*a-?1|jet\s*fuel|a1\s*jet|jp54|ts-?1|aviation\s*(?:turbine\s*)?(?:fuel|kerosene)|avgas)\b/i;
const CRUDE_OIL_REGEX = /\b(crude\s*oil|crude\s*petroleum|bonny\s*light|blco|espo\s*(?:blend|crude)?|light\s*crude|sweet\s*crude|brent\s*crude|wti\s*crude|urals\s*crude|rebco|arab\s*light)\b/i;
const VIRGIN_D6_REGEX = /\b(virgin\s*(?:fuel\s*)?oil\s*d6|fuel\s*oil\s*d6|\bd6\b)\b/i;
const LUBRICANT_MOTOR_OIL_REGEX =
  /\b(engine\s*oil|motor\s*oil|lubricant\s*oil|lubricating\s*oil|lubricants?|hydraulic\s*oil|gear\s*oil|transmission\s*(?:oil|fluid)|transformer\s*oil|compressor\s*oil|cutting\s*oil|brake\s*fluid|radiator\s*coolant|antifreeze|adblue|diesel\s*exhaust\s*fluid|5w-?30|5w-?40|10w-?40|15w-?40|20w-?50|sae\s*\d+w)\b/i;
const DIESEL_PETROLEUM_REGEX =
  /\b(en\s*590|diesel\s*(?:fuel|d2|en590)|ulsd|gasoil|biodiesel|base\s*oil|marine\s*oil|fuel\s*oil|bunker\s*fuel|cst\s*180|cst\s*380|mazut|m100|bitumen|asphalt|lng|lpg|liquefied\s*petroleum|petcoke|petroleum\s*coke|gasoline|petrol|kerosene)\b/i;

const COPPER_CATHODE_REGEX = /\b(copper\s*cathod(?:e|es)?|electrolytic\s*copper|copper\s*rod|copper\s*wire\s*rod|beryllium\s*copper)\b/i;
const COPPER_SCRAP_REGEX = /\b(millberry|copper\s*(?:wire\s*|cable\s*)?scrap|insulated\s*copper\s*cable)\b/i;
const ELECTRIC_MOTOR_SCRAP_REGEX = /\b(electric\s*motor\s*scrap|elmo\s*scrap|meatball\s*scrap)\b/i;
const ALUMINUM_REGEX = /\b(alumin(?:i)?um\s*(?:ingot|billet|sheet|coil|extrusion|ubc|tense|tabor|scrap|alloy|rod|wire))\b/i;
const STEEL_SCRAP_REGEX = /\b(hms\s*1|heavy\s*melting\s*steel|used\s*steel\s*rail|rail\s*scrap|steel\s*scrap|iron\s*scrap|metal\s*scrap|compressor\s*scrap|battery\s*scrap)\b/i;
const STAINLESS_STEEL_REGEX = /\bstainless\s*steel\b/i;
const CARBON_STEEL_REGEX = /\b(steel\s*(?:billet|rebar|coil|plate|beam|pipe|bar|wire|sheet|bloom|slab)|hot\s*rolled\s*coil|cold\s*rolled\s*coil|galvanized\s*steel|pig\s*iron|sponge\s*iron|dri\s*iron|hbi\s*briquette)\b/i;
const FERROALLOY_MINERAL_REGEX =
  /\b(ferro[\s-]*silico[\s-]*manganese|silico[\s-]*manganese|ferro[\s-]*manganese|ferro[\s-]*silicon|ferro[\s-]*chrome|ferro[\s-]*nickel|ferro[\s-]*vanadium|ferro[\s-]*molybdenum|ferro[\s-]*titanium|ferro[\s-]*phosphorus|ferro[\s-]*boron|ferro[\s-]*tungsten|ferro[\s-]*alloys?|manganese\s*(?:ore|metal|flake|briquette|dioxide)|chrome\s*ore|chromite|zinc\s*(?:ingot|ore|concentrate)|lead\s*(?:ingot|ore)|nickel\s*(?:cathode|briquette|ingot|ore)|tin\s*(?:ingot|ore)|cobalt\s*(?:cathode|hydroxide|ore)|lithium\s*(?:carbonate|hydroxide|ore|spodumene)|magnesium\s*ingot|antimony\s*ingot|silicon\s*metal|silicon\s*carbide|graphite\s*electrode|calcined\s*alumina|alumina|ilmenite|rutile|zircon|fluorspar|barite|bentonite|kaolin|feldspar|dolomite|magnesite|talc\s*powder|mica\s*powder|calcium\s*carbide|copper\s*(?:ore|concentrate))\b/i;

const COAL_REGEX = /\b(coking\s*coal|anthracite\s*coal|steam\s*coal|thermal\s*coal|pci\s*coal|bituminous\s*coal|\bcoal\b)\b/i;
const FERTILIZER_REGEX = /\b(urea\s*46|prilled\s*urea|granular\s*urea|\burea\b|npk\s*(?:blend|fertilizer)|dap\s*fertilizer|map\s*fertilizer|potash|mop\b|sop\b|phosphate|fertilizer)\b/i;
const CEMENT_ORE_AGGREGATE_REGEX = /\b(portland\s*cement|cement\s*clinker|\bcement\b|\bclinker\b|iron\s*ore|bauxite|limestone|gypsum|crushed\s*aggregate|aggregate\s*base|silica\s*sand|river\s*sand|quartz\s*lump|slag|fly\s*ash)\b/i;
const POLYMER_CHEMICAL_REGEX =
  /\b(hdpe|ldpe|lldpe|pvc\s*resin|pet\s*resin|polypropylene|polystyrene|abs\s*resin|caustic\s*soda|soda\s*ash|citric\s*acid|resin\s*granules?|polymer\s*granules?|plastic\s*granules?|sulphur|sulfur|titanium\s*dioxide|sodium\s*bicarbonate)\b/i;
const LIQUID_CHEMICAL_SOLVENT_REGEX =
  /\b(sulfuric\s*acid|sulphuric\s*acid|phosphoric\s*acid|hydrochloric\s*acid|nitric\s*acid|acetic\s*acid|methanol|ethanol|isopropyl\s*alcohol|acetone|toluene|xylene|glycerin|glycerine|hydrogen\s*peroxide|liquid\s*bleach|sodium\s*hypochlorite|industrial\s*solvent|paint\s*thinner|liquid\s*fertilizer|liquid\s*chemical)\b/i;

const PACKAGED_RETAIL_FOOD_REGEX =
  /\b(fruit\s*spread|sugar-?free\s*spread|jam|marmalade|preserve|rice\s*cake|tteokbokki|instant\s*rice\s*meal|rice\s*tea|green\s*tea\s*bag|honey\s*jar|sauce|ketchup|mayonnaise|canned\s*food|biscuit|cookie|snack|chocolate\s*bar|noodle|pasta\s*pack)\b/i;
const ASEPTIC_DRUM_PULP_REGEX = /\b(aseptic\s*drum|250\s*kg\s*drum|200\s*kg\s*drum|215\s*kg|juice\s*concentrate|mango\s*pulp|tomato\s*paste\s*drum|bulk\s*apricot\s*jam.*drum)\b/i;
const LIQUID_BEVERAGE_REGEX =
  /\b(alcoholic\s*concentrate|vinegar|cider|beer|ale|wine|whisky|vodka|spirits?|fruit\s*juice|orange\s*juice|apple\s*juice|mango\s*juice|coconut\s*water|bottled\s*water|mineral\s*water|spring\s*water|energy\s*drink|soft\s*drink|beverage|milk|liquid\s*cream|syrup|liquid\s*soap|hand\s*wash|hand\s*sanitizer|shampoo|hair\s*conditioner|body\s*wash|perfume|cologne|fragrance|liquid\s*detergent|laundry\s*liquid|dishwash\s*liquid|floor\s*degreaser|cleaning\s*liquid|wood\s*stain|sealant|emulsion\s*paint|wall\s*paint|acrylic\s*paint|coating|varnish|primer|printing\s*ink)\b/i;

const VANILLA_SAFFRON_REGEX = /\b(vanilla(?:\s*(?:beans?|pods?|extract|powder|paste|caviar|essence|grade\s*[ab]))?|saffron)\b/i;
const HIGH_VALUE_SPICE_REGEX = /\b(cardamom|clove|cinnamon|black\s*pepper|white\s*pepper|nutmeg|mace|star\s*anise|turmeric|cumin|coriander|ginger\s*powder|essential\s*oil|truffle)\b/i;
const RAW_CASHEW_SHELL_REGEX = /\b(raw\s*cashew\s*nuts?\s*in\s*shell|rcn\b|cashew.*in\s*shell)\b/i;
const CASHEW_KERNEL_NUTS_REGEX = /\b(cashew\s*kernels?|cashew\s*nuts?|cashews?|almonds?|walnuts?|pistachios?|macadamia|hazelnuts?|pecans?|pine\s*nuts?)\b/i;
const COFFEE_COCOA_REGEX = /\b(coffee\s*beans?|arabica|robusta|cocoa\s*beans?|cocoa\s*butter|cocoa\s*powder)\b/i;
const SEAFOOD_REGEX = /\b(lobster|king\s*crab|snow\s*crab|salmon|shrimp|prawns?|tuna|mackerel|sardines?|squid|octopus|tilapia|pangasius|cod\s*fillet|seafood|fish\s*fillet)\b/i;
const MEAT_POULTRY_REGEX = /\b(beef(?:\s*cuts?|\s*carcass|\s*quarter|\s*brisket|\s*loin|\s*trim)?|frozen\s*beef|steak|veal|chicken\s*paws?|chicken\s*breast|chicken|poultry|lamb|mutton|pork)\b/i;
const MATTRESS_BEDDING_REGEX = /\b(mattress(?:es)?|spring\s*mattress|foam\s*mattress|memory\s*foam\s*mattress|hotel\s*mattress|orthopedic\s*mattress)\b/i;

const BASMATI_RICE_REGEX = /\b(basmati|1121\s*steam|golden\s*sella|sella\s*basmati)\b/i;
const BULK_RICE_REGEX = /\b(white\s*rice|parboiled\s*rice|jasmine\s*rice|long\s*grain\s*rice|broken\s*rice|brown\s*rice|\brice\b)\b/i;
const SUGAR_BULK_REGEX = /\b(icumsa\s*45|icumsa\s*150|refined\s*(?:cane\s*|white\s*)?sugar|raw\s*(?:cane\s*)?sugar|white\s*sugar|bulk\s*sugar|\bsugar\b(?!-?free|\s*snap\s*peas?))\b/i;
const EDIBLE_OIL_REGEX = /\b(sunflower\s*oil|soybean\s*oil|palm\s*oil|canola\s*oil|rapeseed\s*oil|corn\s*oil|olive\s*oil|cooking\s*oil|vegetable\s*oil|coconut\s*oil|mustard\s*oil|sesame\s*oil|groundnut\s*oil|peanut\s*oil|avocado\s*oil|edible\s*oil)\b/i;
const BULK_GRAIN_PULSE_REGEX = /\b(wheat|yellow\s*corn|maize|barley|oats|sorghum|soybeans?|lentils?|chickpeas?|kidney\s*beans?|sesame\s*seeds?|peanuts?|groundnuts?|wheat\s*flour|corn\s*flour|animal\s*feed|soybean\s*meal)\b/i;
const FRESH_IQF_PRODUCE_REGEX = /\b(avocados?|mango(?:es|s)?|apples?|bananas?|oranges?|citrus|grapes?|pomegranates?|pineapples?|strawberr(?:y|ies)|broccoli|cauliflower|asparagus|baby\s*corn|edamame|sugar\s*snap\s*peas?|garlic|onions?|potato(?:es)?|tomato(?:es)?|ginger|carrots?|iqf\s*frozen|fresh\s*produce)\b/i;
const BIOMASS_BAMBOO_REGEX = /\b(rice\s*husk|briquettes?|wood\s*pellets?|biochar|charcoal(?!\s*(?:black|grey|gray|color|colour|finish|leather|belt|suede|fabric|cotton|denim|linen|brown|tone|shade))|bamboo\s*sticks?|sawdust|timber|lumber|raw\s*jute|coir\s*fiber)\b/i;

const TIRES_REGEX = /\b(tires?|tyres?|tbr\s*315|radial\s*truck.*tire|otr\s*tire)\b/i;
const CONVEYOR_BELT_NEW_REGEX = /\b(conveyor\s*belts?|serpentine\s*drive\s*belts?|v-?belts?|rubber\s*belts?)\b/i;
const BRICKS_PAVERS_REGEX = /\b(clay\s*bricks?|red\s*bricks?|refractory\s*bricks?|facing\s*bricks?|\bbricks?\b|pavers?|concrete\s*blocks?)\b/i;
const TILES_STONE_FLOORING_REGEX = /\b(tiles?|marble|granite|slate|flooring|carpet|rugs?|mats?|glass\s*sheet|plywood|mdf\s*board|gypsum\s*board|wall\s*panel)\b/i;
const USED_CLOTHES_REGEX = /\b(used\s*cloth|second\s*hand\s*(?:cloth|handbag|shoe|apparel)|bales?\s*of\s*cloth|vintage\s*cloth|thrift\s*bale)\b/i;
const DISPOSABLE_PACKAGING_REGEX = /\b(bagasse|takeout\s*box|food\s*container|paper\s*cup|disposable\s*plate|plastic\s*bag|pp\s*woven\s*bag|drip\s*emitter|glass\s*bottle|pet\s*bottle|plastic\s*bottle|jerrycan|corrugated\s*box|carton\s*box)\b/i;
const PPE_GLOVES_REGEX = /\b(nitrile.*gloves?|latex.*gloves?|examination\s*gloves?|surgical\s*masks?|face\s*masks?|syringes?|bandages?|medical\s*gauze|diapers?|wet\s*wipes)\b/i;
const COPY_PAPER_REGEX = /\b(a4\s*cop(?:y|ier)\s*paper|copy\s*paper|thermal\s*paper\s*roll)\b/i;
const STATIONERY_PEN_REGEX = /\b(ballpoint\s*pens?|gel\s*pens?|medim\s*pens?|\bpens?\b|pencils?|notebooks?|markers?|stationery)\b/i;
const COMMERCIAL_FIXTURE_REGEX = /\b(garage\s*doors?|vinyl.*windows?|replacement\s*windows?|kitchen\s*faucets?|faucets?|luggage\s*carts?|mop\s*buckets?|steam\s*table\s*pans?|dispenser\s*bottles?|office\s*chairs?|dining\s*chairs?|sofas?|couches?|mattress(?:es)?|desks?|wardrobes?|cabinets?|conference\s*tables?|storage\s*racks?|podiums?|dermal\s*fillers?|cosmetics?|skincare|cookware|frying\s*pan|thermos|water\s*flask|mugs?|cutlery|knives|hand\s*tools?|power\s*drill|padlock|door\s*lock|hinges?|bolts?|screws?|fasteners?|wheelchair|hospital\s*bed|thermometer|oximeter|toys?|football|basketball|dumbbell|treadmill|helmet)\b/i;
const APPAREL_LEATHER_TEXTILE_REGEX = /\b(leather\s*belts?|belt\s*collection|dress\s*belts?|casual\s*belts?|fashion\s*belts?|reversible\s*belts?|men'?s\s*belts?|women'?s\s*belts?|jeans\s*belts?|tool\s*belts?|scaffolding\s*belts?|bridle\s*belts?|cowhide|(?:full|top)-?grain\s+leather|backpacks?|handbags?|wallets?|suitcases?|luggage|jackets?|coats?|hoodies?|sweatshirts?|sweaters?|t-?shirts?|polo\s*shirts?|shirts?|dresses?|trousers?|pants?|shorts?|skirts?|suits?|uniforms?|sportswear|jerseys?|jeans|denim|garments?|apparel|hotel\s*towels?|bath\s*towels?|bedsheets?|bed\s*linen|blankets?|pillows?|shoes?|sneakers?|boots?|sandals?|slippers?|socks?|gloves?|caps?|hats?|scarves?|sunglasses|eyewear|wristwatches?|watches?|jewelry|necklaces?|rings?|bracelets?|fabric\s*rolls?|yarn|curtains?)\b/i;

export function singularizeUnit(unit: string): string {
  const u = String(unit || 'Units').trim();
  const map: Record<string, string> = {
    Barrels: 'Barrel',
    Gallons: 'Gallon',
    'Metric Tons': 'MT',
    MT: 'MT',
    Tons: 'Ton',
    Pieces: 'Piece',
    Units: 'Unit',
    Sets: 'Set',
    Cartons: 'Carton',
    Bales: 'Bale',
    Containers: 'Container',
    Bags: 'Bag',
    Drums: 'Drum',
    Boxes: 'Box',
    Pairs: 'Pair',
    Rolls: 'Roll',
    Meters: 'Meter',
    Liters: 'Liter',
    Licenses: 'License',
    KG: 'KG',
    Kilograms: 'KG',
    'Sq. Meters': 'Sq.m',
    'Square Meters': 'Sq.m'
  };
  return map[u] || (u.endsWith('s') && u.length > 3 ? u.slice(0, -1) : u);
}

function normalizeUnitLabel(rawUnit?: string | null): string {
  // Strip parenthetical explanations like "Boxes (100 pcs/box)" BEFORE checking slashes!
  let clean = String(rawUnit || '')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return '';

  // Handle "MTxMonths", "MTWeekly", "xftFCL" artifacts cleanly
  if (/^mt\s*x\s*months?$|^mtweekly$|^mt\/month$/i.test(clean)) return 'Metric Tons';
  if (/fcl|container/i.test(clean)) return 'Containers';
  if (/retainer/i.test(clean)) return 'Retainer';

  if (clean.includes('/')) {
    const firstPart = clean.split('/')[0].trim();
    if (firstPart) clean = firstPart;
  }

  if (/^barrels?|^bbls?$/i.test(clean)) return 'Barrels';
  if (/^gallons?|^gal$/i.test(clean)) return 'Gallons';
  if (/^(mt|metric\s*tons?|tons?|tonnes?)$/i.test(clean)) return 'Metric Tons';
  if (/^(kg|kgs|kilograms?)$/i.test(clean)) return 'KG';
  if (/^(pcs|pieces?)$/i.test(clean)) return 'Pieces';
  if (/^(units?)$/i.test(clean)) return 'Units';
  if (/^(sets?|lines?|turnkey\s*lines?)$/i.test(clean)) return 'Sets';
  if (/^(cartons?|ctns?)$/i.test(clean)) return 'Cartons';
  if (/^(boxes?|box)$/i.test(clean)) return 'Boxes';
  if (/^(bales?)$/i.test(clean)) return 'Bales';
  if (/^(bags?)$/i.test(clean)) return 'Bags';
  if (/^(drums?)$/i.test(clean)) return 'Drums';
  if (/^(pairs?)$/i.test(clean)) return 'Pairs';
  if (/^(rolls?)$/i.test(clean)) return 'Rolls';
  if (/^(meters?|metres?|m)$/i.test(clean)) return 'Meters';
  if (/^(liters?|litres?|l)$/i.test(clean)) return 'Liters';
  if (/^(licenses?)$/i.test(clean)) return 'Licenses';
  if (/^(sq\.?\s*meters?|square\s*meters?|sqm)$/i.test(clean)) return 'Sq. Meters';
  if (/^(cubic\s*meters?|cbm)$/i.test(clean)) return 'Cubic Meters';
  return clean;
}

function parseLeadingNumber(val: unknown): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  const s = String(val ?? '').replace(/,/g, '');
  const m = s.match(/(\d+(?:\.\d+)?)/);
  if (!m) return 0;
  const n = Number(m[1]);
  return Number.isFinite(n) ? n : 0;
}

function parsePriceFromRange(priceRange?: string | null): number {
  if (!priceRange) return 0;
  const matches = String(priceRange).replace(/,/g, '').match(/\d+(?:\.\d+)?/g);
  if (!matches || matches.length === 0) return 0;
  const nums = matches.map(Number).filter(n => Number.isFinite(n) && n > 0);
  if (nums.length === 0) return 0;
  return Math.round((nums.reduce((a, b) => a + b, 0) / nums.length) * 100) / 100;
}

const realisticB2bMoqCache = new Map<string, RealisticB2bSpec>();

export function resolveRealisticB2bMoq(item: {
  id?: string;
  title?: string;
  productName?: string;
  category?: string;
  subCategory?: string;
  moq?: number;
  minOrderQuantity?: string | number;
  targetQuantity?: number;
  unit?: string;
  moqUnit?: string;
  quantityUnit?: string;
  fobPriceUsd?: number;
  targetPriceUsd?: number;
  priceRangeUsd?: string;
}): RealisticB2bSpec {
  const cacheKey = `${item.id || ''}|${item.title || ''}|${item.productName || ''}|${item.category || ''}|${item.subCategory || ''}|${item.moq ?? ''}|${item.minOrderQuantity ?? ''}|${item.targetQuantity ?? ''}|${item.unit || ''}|${item.moqUnit || ''}|${item.quantityUnit || ''}|${item.fobPriceUsd ?? ''}|${item.targetPriceUsd ?? ''}|${item.priceRangeUsd || ''}`;
  const cachedSpec = realisticB2bMoqCache.get(cacheKey);
  if (cachedSpec) return cachedSpec;

  const seed = `${item.id || ''}|${item.title || item.productName || ''}|${item.category || ''}`;
  const titleText = `${item.productName || ''} ${item.title || ''}`.trim();
  const fullText = `${titleText} ${item.category || ''} ${item.subCategory || ''}`.trim();

  const existingQty =
    parseLeadingNumber(item.moq) ||
    parseLeadingNumber(item.targetQuantity) ||
    parseLeadingNumber(item.minOrderQuantity);

  let rawUnit = normalizeUnitLabel(item.moqUnit || item.quantityUnit || item.unit);
  if (!rawUnit && typeof item.minOrderQuantity === 'string') {
    const unitMatch = item.minOrderQuantity.replace(/^[\d,.\s]+/, '').trim();
    if (unitMatch) rawUnit = normalizeUnitLabel(unitMatch);
  }

  const rawPrice =
    parseLeadingNumber(item.fobPriceUsd) ||
    parseLeadingNumber(item.targetPriceUsd) ||
    parsePriceFromRange(item.priceRangeUsd);

  let unit = rawUnit || 'Units';
  let moq = existingQty;
  let price = rawPrice;

  const isScrap = SCRAP_REGEX.test(titleText);
  const isSpares = SPARES_OR_PARTS_REGEX.test(titleText);
  const isFuelOrLiquidEquipment =
    STORAGE_BLADDER_TANK_REGEX.test(titleText) ||
    /\b(machine|machinery|pump|filter|tank|bladder|hose|generator|genset|meter|gauge|sensor|valve|nozzle|burner|boiler|engine|injector)\b/i.test(titleText);

  // 1. Advisory / Professional Services
  if (ADVISORY_SERVICE_REGEX.test(titleText)) {
    unit = 'Retainer';
    moq = clampOrPickQty(existingQty, 1, 5, [1, 2], seed);
    price = clampOrPickPrice(rawPrice, 4500, 28000, seed);
  }
  // 2. Software / Enterprise Licenses
  else if (SOFTWARE_LICENSE_REGEX.test(fullText) || rawUnit === 'Licenses') {
    unit = 'Licenses';
    moq = clampOrPickQty(existingQty, 25, 1000, [50, 100, 250, 500], seed);
    price = clampOrPickPrice(rawPrice, 18, 145, seed);
  }
  // 2b. Discrete jewellery / optics / sporting goods — Pieces, NEVER Metric Tons/Liters
  else if (/\b(pool\s*cue|ferrule|earrings?|hoop\s*earrings?|necklace|bracelet|pendant|brooch|cufflinks?|aspheric\s*lenses?|optical\s*lenses?|germanium\s*(?:lens|lenses|wafers?|sputtering\s*targets?)|diamond[-\s]*turned)\b/i.test(titleText) && !isScrap) {
    unit = 'Pieces';
    moq = clampOrPickQty(existingQty, 10, 20000, [100, 250, 500, 1000], seed);
    price = clampOrPickPrice(rawPrice, 0.8, 2500, seed);
  }
  // 3. Complete Turnkey Plants / Production Lines / Power Plants (NOT standalone spares/scrap)
  else if (
    TURNKEY_PLANT_REGEX.test(titleText) &&
    !isScrap &&
    (!isSpares || /\b\d+\s*mw\b|\bgeneration\s*system\b|\bprocessing\s*plant\b/i.test(titleText))
  ) {
    unit = 'Sets';
    moq = clampOrPickQty(existingQty, 1, 5, [1, 2, 3], seed);
    if (/10,000\s*tpd|copper.*processing\s*plant|refinery/i.test(titleText)) {
      price = clampOrPickPrice(rawPrice, 1250000, 2850000, seed);
    } else if (/power\s*plant|turbine|substation|\d+\s*mw\b/i.test(titleText)) {
      price = clampOrPickPrice(rawPrice, 280000, 1450000, seed);
    } else {
      price = clampOrPickPrice(rawPrice, 85000, 420000, seed);
    }
  }
  // 4. Aircraft Engines (complete engine vs spares)
  else if (AIRCRAFT_ENGINE_REGEX.test(titleText) && !isScrap) {
    if (isSpares) {
      unit = 'Sets';
      moq = clampOrPickQty(existingQty, 2, 40, [4, 8, 12, 20], seed);
      price = clampOrPickPrice(rawPrice, 2800, 18500, seed);
    } else {
      unit = 'Units';
      moq = clampOrPickQty(existingQty, 1, 4, [1, 2, 3], seed);
      price = clampOrPickPrice(rawPrice, 380000, 1450000, seed);
    }
  }
  // 5. E-Waste / Ceramic CPU Gold Recovery Scrap (KG, NOT Metric Tons!)
  else if (EWASTE_CPU_SCRAP_REGEX.test(titleText)) {
    unit = 'KG';
    moq = clampOrPickQty(existingQty, 200, 5000, [500, 1000, 2000, 3000], seed);
    price = clampOrPickPrice(rawPrice, 42, 165, seed);
  }
  // 6. Electric Motor Scrap (Elmo / Meatball) — Metric Tons, NOT Units!
  else if (ELECTRIC_MOTOR_SCRAP_REGEX.test(titleText)) {
    unit = 'Metric Tons';
    moq = clampOrPickQty(existingQty, 25, 500, [50, 100, 200, 300], seed);
    price = clampOrPickPrice(rawPrice, 920, 1420, seed);
  }
  // 7. Gold Bullion / Dore / Dust (Strict regex — never matches "Golden Sella Basmati"!)
  else if (GOLD_BULLION_REGEX.test(titleText)) {
    unit = 'KG';
    moq = clampOrPickQty(existingQty, 5, 250, [10, 25, 50, 100], seed);
    price = clampOrPickPrice(rawPrice, 72000, 88000, seed);
  }
  // 8. Silver / Platinum Bars
  else if (SILVER_PLATINUM_REGEX.test(titleText)) {
    unit = 'KG';
    moq = clampOrPickQty(existingQty, 25, 500, [50, 100, 250], seed);
    price = /platinum|palladium/i.test(titleText)
      ? clampOrPickPrice(rawPrice, 28000, 36000, seed)
      : clampOrPickPrice(rawPrice, 880, 1120, seed);
  }
  // 9. Germanium Wafers (Pieces) vs Germanium Metal/Ingots (KG)
  else if (GERMANIUM_WAFER_REGEX.test(titleText)) {
    unit = 'Pieces';
    moq = clampOrPickQty(existingQty, 100, 3000, [250, 500, 1000, 1500], seed);
    price = clampOrPickPrice(rawPrice, 75, 240, seed);
  } else if (GERMANIUM_METAL_REGEX.test(titleText) && !GERMANIUM_CONSUMER_OR_OPTIC_REGEX.test(titleText)) {
    unit = 'KG';
    moq = clampOrPickQty(existingQty, 50, 1000, [100, 250, 500], seed);
    price = clampOrPickPrice(rawPrice, 1350, 2450, seed);
  }
  // 10. High-Purity / Atomized / Nano Copper Powder (KG, NOT Metric Tons!)
  else if (COPPER_POWDER_REGEX.test(titleText)) {
    unit = 'KG';
    moq = clampOrPickQty(existingQty, 100, 3000, [250, 500, 1000, 2000], seed);
    if (/99\.999|nano|sub-?micron|ultrafine|igas/i.test(titleText)) {
      price = clampOrPickPrice(rawPrice, 65, 285, seed);
    } else {
      price = clampOrPickPrice(rawPrice, 16, 78, seed);
    }
  }
  // 11. Tires (TBR / Passenger / OTR — ALWAYS Pieces, never 2 Units!)
  else if (TIRES_REGEX.test(titleText) && !isScrap) {
    unit = 'Pieces';
    moq = clampOrPickQty(existingQty, 100, 5000, [300, 600, 1200, 2400], seed);
    if (/truck|bus|tbr|315\/80|12\.00r20|otr|heavy/i.test(titleText)) {
      price = clampOrPickPrice(rawPrice, 105, 245, seed);
    } else {
      price = clampOrPickPrice(rawPrice, 28, 88, seed);
    }
  }
  // 12. Conveyor Belts & Mattresses (Never tens of thousands of MT or $/KG!)
  else if (MATTRESS_BEDDING_REGEX.test(titleText) && !isScrap) {
    unit = 'Units';
    moq = clampOrPickQty(existingQty, 20, 500, [30, 50, 100, 200], seed);
    price = clampOrPickPrice(rawPrice, 65, 680, seed);
  } else if (CONVEYOR_BELT_NEW_REGEX.test(titleText)) {
    if (isScrap) {
      unit = 'Metric Tons';
      moq = clampOrPickQty(existingQty, 25, 400, [50, 100, 200, 300], seed);
      price = clampOrPickPrice(rawPrice, 165, 290, seed);
    } else if (/serpentine|v-?belt|drive\s*belt/i.test(titleText)) {
      unit = 'Pieces';
      moq = clampOrPickQty(existingQty, 500, 15000, [1000, 2500, 5000], seed);
      price = clampOrPickPrice(rawPrice, 4.5, 22, seed);
    } else {
      unit = 'Meters';
      moq = clampOrPickQty(existingQty, 200, 5000, [500, 1000, 2000, 3000], seed);
      price = clampOrPickPrice(rawPrice, 34, 145, seed);
    }
  }
  // 12b. Fuel / Oil / Water Storage Bladders, Collapsible Tanks & Dispensing Equipment (Units — NEVER Barrels!)
  else if (STORAGE_BLADDER_TANK_REGEX.test(titleText) && !isScrap) {
    unit = 'Units';
    if (/hose|nozzle|gauge|meter/i.test(titleText)) {
      moq = clampOrPickQty(existingQty, 5, 200, [10, 25, 50], seed);
      price = clampOrPickPrice(rawPrice, 45, 850, seed);
    } else {
      moq = clampOrPickQty(existingQty, 1, 25, [1, 2, 5, 10], seed);
      price = clampOrPickPrice(rawPrice, 480, 18500, seed);
    }
  }
  // 12c. Jade & Gemstones (KG / Pieces — NEVER 250 MT bulk cargo!)
  else if (JADE_GEMSTONE_REGEX.test(titleText) && !isScrap) {
    if (/\b(bangle|pendant|bead|ring|bracelet|necklace|carving|statue|cabochon)\b/i.test(titleText)) {
      unit = 'Pieces';
      moq = clampOrPickQty(existingQty, 5, 200, [10, 20, 50, 100], seed);
      price = clampOrPickPrice(rawPrice, 28, 850, seed);
    } else {
      unit = 'KG';
      moq = clampOrPickQty(existingQty, 1, 50, [2, 5, 10, 25], seed);
      price = clampOrPickPrice(rawPrice, 85, 1800, seed);
    }
  }
  // 13. Heavy Earthmoving / CAT / Construction / Industrial Equipment (NOT spares/scrap)
  else if ((CAT_EARTHMOVING_REGEX.test(titleText) || HEAVY_EQUIPMENT_REGEX.test(titleText)) && !isSpares && !isScrap) {
    unit = 'Units';
    if (CAT_EARTHMOVING_REGEX.test(titleText) || /excavators?|bulldozers?|wheel\s*loaders?|backhoes?|skid\s*steers?|earth\s*mov(?:ing|ers?)|cranes?|drilling\s*rigs?|concrete\s*pumps?|dump\s*trucks?|harvesters?/i.test(titleText)) {
      moq = clampOrPickQty(existingQty, 1, 10, [1, 2, 3, 5], seed);
      price = clampOrPickPrice(rawPrice, 24000, 185000, seed);
    } else if (/diesel\s*generators?|gas\s*generators?|industrial\s*generators?|generator\s*sets?|gensets?|generators?/i.test(titleText)) {
      const isPortableSmall = /\b(portable|inverter\s*generator|camping|home\s*backup|[1-9]kw|1[0-5]kw)\b/i.test(titleText);
      moq = clampOrPickQty(existingQty, 1, isPortableSmall ? 50 : 25, isPortableSmall ? [5, 10, 20] : [1, 2, 4, 6, 10], seed);
      price = isPortableSmall
        ? clampOrPickPrice(rawPrice, 450, 3200, seed)
        : clampOrPickPrice(rawPrice, 12000, 145000, seed);
    } else {
      moq = clampOrPickQty(existingQty, 1, 25, [2, 5, 10, 15], seed);
      price = clampOrPickPrice(rawPrice, 6500, 68000, seed);
    }
  }
  // 14. Solar Panels (550W/580W Mono/Bifacial/TOPCon — realistic $68–$145/Piece!)
  else if (SOLAR_PANEL_REGEX.test(titleText)) {
    unit = 'Pieces';
    moq = clampOrPickQty(existingQty, 100, 10000, [300, 600, 1000, 2500], seed);
    price = clampOrPickPrice(rawPrice, 68, 148, seed);
  }
  // 15. Solar Inverters & Energy Storage Batteries
  else if (SOLAR_INVERTER_BATTERY_REGEX.test(titleText)) {
    unit = 'Units';
    moq = clampOrPickQty(existingQty, 10, 500, [25, 50, 100, 250], seed);
    price = clampOrPickPrice(rawPrice, 380, 1950, seed);
  }
  // 15b. Precision Titanium / Industrial Pipe Flanges & Forged Fittings
  else if (PRECISION_METAL_FLANGE_REGEX.test(titleText) && !isScrap) {
    unit = 'Pieces';
    moq = clampOrPickQty(existingQty, 20, 2000, [50, 100, 250, 500], seed);
    price = /titanium/i.test(titleText)
      ? clampOrPickPrice(rawPrice, 65, 580, seed)
      : clampOrPickPrice(rawPrice, 18, 220, seed);
  }
  // 16. Light Industrial Machinery (Welders, Compressors, Pumps, Transformers)
  else if (LIGHT_MACHINERY_REGEX.test(titleText) && !isSpares && !isScrap) {
    unit = 'Units';
    moq = clampOrPickQty(existingQty, 5, 120, [10, 20, 30, 50], seed);
    if (/transformer|switchgear/i.test(titleText)) {
      price = clampOrPickPrice(rawPrice, 2400, 38000, seed);
    } else if (/welding\s*generator|diesel.*welding/i.test(titleText)) {
      price = clampOrPickPrice(rawPrice, 2800, 9500, seed);
    } else {
      price = clampOrPickPrice(rawPrice, 220, 2950, seed);
    }
  }
  // 17. Power Plant / Marine / Industrial / Auto Spares & Attachments
  else if (isSpares && !isScrap) {
    if (/power\s*plant|marine|shipping\s*machinery|turbine|excavator\s*bucket|breaker/i.test(titleText)) {
      unit = /bucket|breaker/i.test(titleText) ? 'Units' : 'Sets';
      moq = clampOrPickQty(existingQty, 2, 80, [5, 10, 20, 40], seed);
      price = clampOrPickPrice(rawPrice, 480, 8500, seed);
    } else {
      unit = rawUnit === 'Sets' ? 'Sets' : 'Pieces';
      moq = clampOrPickQty(existingQty, 100, 10000, [250, 500, 1000, 2500], seed);
      price = clampOrPickPrice(rawPrice, 8, 165, seed);
    }
  }
  // 18. Consumer Appliances, Electronics & Vehicles (Pieces / Units — NEVER Metric Tons!)
  else if (VEHICLES_REGEX.test(titleText) && !isSpares && !isScrap) {
    unit = 'Units';
    if (/bicycle|e-?bike|scooter/i.test(titleText)) {
      moq = clampOrPickQty(existingQty, 20, 500, [30, 50, 100, 200], seed);
      price = clampOrPickPrice(rawPrice, 180, 1150, seed);
    } else if (/motorcycle|motorbike|atv|golf\s*cart/i.test(titleText)) {
      moq = clampOrPickQty(existingQty, 5, 100, [10, 20, 40, 60], seed);
      price = clampOrPickPrice(rawPrice, 950, 4800, seed);
    } else {
      moq = clampOrPickQty(existingQty, 1, 25, [2, 5, 10, 15], seed);
      price = clampOrPickPrice(rawPrice, 11500, 58000, seed);
    }
  } else if (APPLIANCE_ELECTRONICS_REGEX.test(titleText) && !isScrap) {
    const isPieceAccessory =
      /\b(charger|cable|adapter|earbuds?|headphones?|speaker|smartwatch|power\s*bank|keyboard|mouse|ssd|memory\s*card|pcb|microchip|semiconductor|sensor|led\s*light|led\s*bulb|street\s*light|flood\s*light|flashlight)\b/i.test(
        titleText
      );
    unit = isPieceAccessory ? 'Pieces' : 'Units';
    if (isPieceAccessory) {
      moq = clampOrPickQty(existingQty, 200, 10000, [500, 1000, 2500, 5000], seed);
      price = clampOrPickPrice(rawPrice, 1.8, 38, seed);
    } else if (/laptop|macbook|iphone|smartphone|mobile\s*phone|refrigerator|air\s*conditioner|washing\s*machine|dishwasher|smart\s*tv|drone/i.test(titleText)) {
      moq = clampOrPickQty(existingQty, 25, 1500, [50, 100, 250, 500], seed);
      price = clampOrPickPrice(rawPrice, 165, 890, seed);
    } else {
      moq = clampOrPickQty(existingQty, 50, 3000, [100, 250, 500, 1000], seed);
      price = clampOrPickPrice(rawPrice, 18, 125, seed);
    }
  }
  // 19. Energy, Lubricants & Petroleum Fuels (Barrels / Liters / Metric Tons strictly matched to commodity!)
  else if (!isFuelOrLiquidEquipment && LUBRICANT_MOTOR_OIL_REGEX.test(titleText)) {
    if (rawUnit === 'Drums' || /200\s*l\s*drum|208\s*l\s*drum|\bdrums?\b/i.test(titleText)) {
      unit = 'Drums';
      moq = clampOrPickQty(existingQty, 40, 1000, [80, 160, 320, 500], seed);
      price = clampOrPickPrice(rawPrice, 280, 620, seed);
    } else {
      unit = 'Liters';
      moq = clampOrPickQty(existingQty, 1000, 50000, [2000, 5000, 10000, 20000], seed);
      price = clampOrPickPrice(rawPrice, 1.9, 6.8, seed);
    }
  } else if (!isFuelOrLiquidEquipment && VIRGIN_D6_REGEX.test(titleText) && !JET_FUEL_REGEX.test(titleText)) {
    if (rawUnit === 'Metric Tons') {
      unit = 'Metric Tons';
      moq = clampOrPickQty(existingQty, 5000, 100000, [10000, 25000, 50000], seed);
      price = clampOrPickPrice(rawPrice, 410, 580, seed);
    } else {
      unit = 'Gallons';
      moq = clampOrPickQty(existingQty, 100000, 25000000, [1000000, 5000000, 10000000, 20000000], seed);
      price = clampOrPickPrice(rawPrice, 1.32, 2.15, seed);
    }
  } else if (!isFuelOrLiquidEquipment && JET_FUEL_REGEX.test(titleText)) {
    // Jet A1 / JP54: strictly match unit & price-per-unit so Barrels ($78-$112) and MT ($740-$960) never conflate
    const rawUnitStr = String(item.quantityUnit || item.unit || '').trim().toLowerCase();
    const wantsMt =
      (/\bmt\b|metric\s*ton/i.test(rawUnitStr) || rawPrice >= 350) &&
      !/\bbbl\b|\bbarrels?\b/i.test(rawUnitStr);
    if (wantsMt) {
      unit = 'Metric Tons';
      moq = clampOrPickQty(existingQty, 5000, 100000, [10000, 25000, 50000, 100000], seed);
      price = clampOrPickPrice(rawPrice, 740, 960, seed);
    } else {
      unit = 'Barrels';
      moq = clampOrPickQty(existingQty, 50000, 1000000, [50000, 100000, 250000, 500000, 1000000], seed);
      price = clampOrPickPrice(rawPrice, 78, 112, seed);
    }
  } else if (!isFuelOrLiquidEquipment && CRUDE_OIL_REGEX.test(titleText)) {
    // Crude Oil (Brent, WTI, ESPO, BLCO, Urals) ALWAYS trades in Barrels!
    unit = 'Barrels';
    moq = clampOrPickQty(existingQty, 50000, 1000000, [100000, 250000, 500000, 1000000], seed);
    price = clampOrPickPrice(rawPrice, 65, 92, seed);
  } else if (!isFuelOrLiquidEquipment && DIESEL_PETROLEUM_REGEX.test(titleText)) {
    if (rawUnit === 'Barrels' || /\b(gasoline|petrol|kerosene|fuel\s*oil|bunker\s*fuel)\b/i.test(titleText)) {
      unit = 'Barrels';
      moq = clampOrPickQty(existingQty, 10000, 250000, [25000, 50000, 100000], seed);
      price = clampOrPickPrice(rawPrice, 74, 132, seed);
    } else if (/petcoke|petroleum\s*coke/i.test(titleText)) {
      unit = 'Metric Tons';
      moq = clampOrPickQty(existingQty, 5000, 100000, [10000, 25000, 50000], seed);
      price = clampOrPickPrice(rawPrice, 125, 245, seed);
    } else if (/mazut|cst\s*180|cst\s*380|bitumen|asphalt/i.test(titleText)) {
      unit = 'Metric Tons';
      moq = clampOrPickQty(existingQty, 5000, 100000, [10000, 25000, 50000], seed);
      price = clampOrPickPrice(rawPrice, 360, 540, seed);
    } else if (/lpg|lng|liquefied/i.test(titleText)) {
      unit = 'Metric Tons';
      moq = clampOrPickQty(existingQty, 5000, 100000, [10000, 25000, 50000], seed);
      price = clampOrPickPrice(rawPrice, 440, 680, seed);
    } else if (/base\s*oil/i.test(titleText)) {
      unit = 'Metric Tons';
      moq = clampOrPickQty(existingQty, 500, 25000, [1000, 2500, 5000, 10000], seed);
      price = clampOrPickPrice(rawPrice, 780, 1080, seed);
    } else {
      unit = 'Metric Tons';
      moq = clampOrPickQty(existingQty, 5000, 150000, [10000, 25000, 50000, 100000], seed);
      price = clampOrPickPrice(rawPrice, 540, 760, seed);
    }
  }
  // 20. Metals, Cathodes, Ingots & Metal Scrap
  else if (COPPER_CATHODE_REGEX.test(titleText)) {
    unit = 'Metric Tons';
    moq = clampOrPickQty(existingQty, 25, 5000, [50, 100, 250, 500, 1000], seed);
    if (/beryllium/i.test(titleText)) {
      price = clampOrPickPrice(rawPrice, 11500, 16500, seed);
    } else {
      price = clampOrPickPrice(rawPrice, 8450, 9850, seed);
    }
  } else if (COPPER_SCRAP_REGEX.test(titleText)) {
    unit = 'Metric Tons';
    moq = clampOrPickQty(existingQty, 25, 1000, [50, 100, 250, 500], seed);
    if (/insulated|cable|druid|jelly/i.test(titleText)) {
      price = clampOrPickPrice(rawPrice, 3200, 4600, seed);
    } else {
      price = clampOrPickPrice(rawPrice, 7400, 8650, seed);
    }
  } else if (ALUMINUM_REGEX.test(titleText)) {
    unit = 'Metric Tons';
    moq = clampOrPickQty(existingQty, 25, 2500, [50, 100, 250, 500], seed);
    if (isScrap || /ubc|tense|tabor/i.test(titleText)) {
      price = clampOrPickPrice(rawPrice, 1420, 2150, seed);
    } else {
      price = clampOrPickPrice(rawPrice, 2320, 2850, seed);
    }
  } else if (STEEL_SCRAP_REGEX.test(titleText)) {
    unit = 'Metric Tons';
    // Strictly cap scrap orders at realistic 50,000 MT max (fixes 15,000,012 MT = $4.35B bug!)
    moq = clampOrPickQty(existingQty, 100, 50000, [500, 1000, 5000, 15000, 30000], seed);
    price = clampOrPickPrice(rawPrice, 290, 445, seed);
  } else if (STAINLESS_STEEL_REGEX.test(titleText)) {
    if (/pan|bottle|tumbler|utensil|cutlery|kitchen|faucet|sink/i.test(titleText)) {
      unit = 'Pieces';
      moq = clampOrPickQty(existingQty, 500, 50000, [1000, 2500, 5000, 10000], seed);
      price = clampOrPickPrice(rawPrice, 3.5, 45, seed);
    } else {
      unit = 'Metric Tons';
      moq = clampOrPickQty(existingQty, 25, 1000, [50, 100, 250, 500], seed);
      price = clampOrPickPrice(rawPrice, 2150, 3450, seed);
    }
  } else if (CARBON_STEEL_REGEX.test(titleText)) {
    unit = 'Metric Tons';
    moq = clampOrPickQty(existingQty, 50, 10000, [100, 250, 500, 1000, 2500], seed);
    price = clampOrPickPrice(rawPrice, 510, 820, seed);
  } else if (FERROALLOY_MINERAL_REGEX.test(titleText)) {
    // Ferro-silico-manganese, Ferro-silicon, Ferro-chrome, Ores, Industrial Minerals — ALWAYS Metric Tons!
    unit = 'Metric Tons';
    if (/ferro[\s-]*silico|silico[\s-]*manganese|ferro[\s-]*manganese|ferro[\s-]*silicon|ferro[\s-]*chrome|ferro[\s-]*alloy/i.test(titleText)) {
      moq = clampOrPickQty(existingQty, 25, 2500, [50, 100, 250, 500, 1000], seed);
      price = clampOrPickPrice(rawPrice, 980, 1680, seed);
    } else if (/nickel|cobalt|vanadium|molybdenum|tungsten/i.test(titleText)) {
      moq = clampOrPickQty(existingQty, 20, 500, [25, 50, 100, 200], seed);
      price = clampOrPickPrice(rawPrice, 15200, 22500, seed);
    } else if (/lithium/i.test(titleText)) {
      moq = clampOrPickQty(existingQty, 20, 500, [25, 50, 100, 200], seed);
      price = clampOrPickPrice(rawPrice, 10200, 14800, seed);
    } else if (/ore|chromite|ilmenite|rutile|zircon|fluorspar|barite|bentonite|kaolin|feldspar|dolomite|magnesite|talc|mica/i.test(titleText)) {
      moq = clampOrPickQty(existingQty, 100, 25000, [500, 1000, 2500, 5000, 10000], seed);
      price = clampOrPickPrice(rawPrice, 135, 480, seed);
    } else {
      moq = clampOrPickQty(existingQty, 25, 1000, [50, 100, 250, 500], seed);
      price = clampOrPickPrice(rawPrice, 1850, 3450, seed);
    }
  }
  // 21. Coal, Fertilizers, Cement, Ores, Polymers & Liquid Chemicals
  else if (COAL_REGEX.test(titleText)) {
    unit = 'Metric Tons';
    moq = clampOrPickQty(existingQty, 1000, 50000, [2500, 5000, 10000, 25000], seed);
    if (/coking/i.test(titleText)) {
      price = clampOrPickPrice(rawPrice, 185, 275, seed);
    } else if (/anthracite/i.test(titleText)) {
      price = clampOrPickPrice(rawPrice, 135, 225, seed);
    } else {
      price = clampOrPickPrice(rawPrice, 88, 155, seed);
    }
  } else if (FERTILIZER_REGEX.test(titleText)) {
    unit = 'Metric Tons';
    moq = clampOrPickQty(existingQty, 500, 50000, [1000, 5000, 10000, 25000, 50000], seed);
    if (/npk|dap|map|potash|sop|mop/i.test(titleText)) {
      price = clampOrPickPrice(rawPrice, 360, 620, seed);
    } else if (/fmp|fused\s*magnesium/i.test(titleText)) {
      price = clampOrPickPrice(rawPrice, 210, 285, seed);
    } else {
      price = clampOrPickPrice(rawPrice, 315, 425, seed);
    }
  } else if (CEMENT_ORE_AGGREGATE_REGEX.test(titleText)) {
    unit = 'Metric Tons';
    moq = clampOrPickQty(existingQty, 500, 50000, [1000, 2500, 5000, 10000, 25000], seed);
    if (/iron\s*ore/i.test(titleText)) {
      price = clampOrPickPrice(rawPrice, 95, 138, seed);
    } else if (/aggregate|sand|limestone|gypsum|slag|fly\s*ash/i.test(titleText)) {
      price = clampOrPickPrice(rawPrice, 22, 62, seed);
    } else {
      price = clampOrPickPrice(rawPrice, 56, 102, seed);
    }
  } else if (LIQUID_CHEMICAL_SOLVENT_REGEX.test(titleText)) {
    if (rawUnit === 'Metric Tons' || /\biso\s*tank|flexitank|bulk\s*tanker\b/i.test(titleText)) {
      unit = 'Metric Tons';
      moq = clampOrPickQty(existingQty, 20, 1000, [25, 50, 100, 250], seed);
      price = clampOrPickPrice(rawPrice, 480, 1350, seed);
    } else if (rawUnit === 'Drums' || /200\s*l\s*drum|\bdrums?\b/i.test(titleText)) {
      unit = 'Drums';
      moq = clampOrPickQty(existingQty, 40, 800, [80, 160, 320], seed);
      price = clampOrPickPrice(rawPrice, 120, 360, seed);
    } else {
      unit = 'Liters';
      moq = clampOrPickQty(existingQty, 1000, 50000, [2500, 5000, 10000, 25000], seed);
      price = clampOrPickPrice(rawPrice, 0.85, 5.4, seed);
    }
  } else if (POLYMER_CHEMICAL_REGEX.test(titleText)) {
    unit = 'Metric Tons';
    moq = clampOrPickQty(existingQty, 20, 1500, [25, 50, 100, 250, 500], seed);
    if (/hdpe|ldpe|lldpe|pvc|pet\s*resin|polypropylene|abs|polymer|resin/i.test(titleText)) {
      price = clampOrPickPrice(rawPrice, 920, 1480, seed);
    } else {
      price = clampOrPickPrice(rawPrice, 420, 1280, seed);
    }
  }
  // 22. Packaged / Retail Food, Fruit Spreads, Jams, Rice Cakes (BEFORE bulk agri!)
  else if (ASEPTIC_DRUM_PULP_REGEX.test(titleText)) {
    unit = 'Metric Tons';
    moq = clampOrPickQty(existingQty, 20, 120, [20, 36, 55, 80], seed);
    price = clampOrPickPrice(rawPrice, 1120, 1850, seed);
  } else if (PACKAGED_RETAIL_FOOD_REGEX.test(titleText)) {
    unit = rawUnit === 'Boxes' || rawUnit === 'Pieces' ? rawUnit : 'Cartons';
    moq = clampOrPickQty(existingQty, 200, 5000, [500, 1000, 1500, 2500], seed);
    price = clampOrPickPrice(rawPrice, 3.2, 48, seed);
  } else if (LIQUID_BEVERAGE_REGEX.test(titleText)) {
    if (rawUnit === 'Drums' || /200\s*l\s*drum/i.test(titleText)) {
      unit = 'Drums';
      moq = clampOrPickQty(existingQty, 40, 1000, [80, 160, 400], seed);
      price = clampOrPickPrice(rawPrice, 95, 290, seed);
    } else {
      unit = 'Liters';
      moq = clampOrPickQty(existingQty, 1000, 50000, [2500, 5000, 10000, 25000], seed);
      price = clampOrPickPrice(rawPrice, 1.1, 8.5, seed);
    }
  }
  // 23. High-Value Spices, Cashews, Coffee, Cocoa & Seafood
  else if (VANILLA_SAFFRON_REGEX.test(titleText)) {
    unit = 'KG';
    if (/saffron/i.test(titleText)) {
      moq = clampOrPickQty(existingQty, 5, 100, [10, 20, 50], seed);
      price = clampOrPickPrice(rawPrice, 1150, 2400, seed);
    } else {
      moq = clampOrPickQty(existingQty, 100, 1200, [150, 250, 500, 800], seed);
      price = clampOrPickPrice(rawPrice, 120, 395, seed);
    }
  } else if (HIGH_VALUE_SPICE_REGEX.test(titleText)) {
    if (/cardamom/i.test(titleText)) {
      unit = 'KG';
      moq = clampOrPickQty(existingQty, 200, 3000, [500, 1000, 2000], seed);
      price = clampOrPickPrice(rawPrice, 16, 34, seed);
    } else if (/essential\s*oil|truffle/i.test(titleText)) {
      unit = 'KG';
      moq = clampOrPickQty(existingQty, 100, 2000, [200, 500, 1000], seed);
      price = clampOrPickPrice(rawPrice, 32, 140, seed);
    } else {
      unit = 'Metric Tons';
      moq = clampOrPickQty(existingQty, 15, 150, [20, 25, 50, 100], seed);
      price = clampOrPickPrice(rawPrice, 1850, 7400, seed);
    }
  } else if (RAW_CASHEW_SHELL_REGEX.test(titleText)) {
    unit = 'Metric Tons';
    moq = clampOrPickQty(existingQty, 50, 1000, [100, 200, 300, 500], seed);
    price = clampOrPickPrice(rawPrice, 1150, 1680, seed);
  } else if (CASHEW_KERNEL_NUTS_REGEX.test(titleText)) {
    unit = 'Metric Tons';
    moq = clampOrPickQty(existingQty, 16, 150, [16, 25, 40, 60], seed);
    if (/butt|split|pieces/i.test(titleText)) {
      price = clampOrPickPrice(rawPrice, 4400, 5800, seed);
    } else {
      price = clampOrPickPrice(rawPrice, 5600, 7800, seed);
    }
  } else if (COFFEE_COCOA_REGEX.test(titleText)) {
    unit = 'Metric Tons';
    moq = clampOrPickQty(existingQty, 20, 250, [20, 40, 80, 120], seed);
    price = clampOrPickPrice(rawPrice, 3600, 6800, seed);
  } else if (SEAFOOD_REGEX.test(titleText)) {
    unit = 'Metric Tons';
    moq = clampOrPickQty(existingQty, 20, 250, [24, 48, 80, 120], seed);
    if (/lobster|king\s*crab/i.test(titleText)) {
      price = clampOrPickPrice(rawPrice, 12500, 24000, seed);
    } else if (/salmon|shrimp|prawn/i.test(titleText)) {
      price = clampOrPickPrice(rawPrice, 6200, 11500, seed);
    } else {
      price = clampOrPickPrice(rawPrice, 1850, 4400, seed);
    }
  } else if (MEAT_POULTRY_REGEX.test(titleText)) {
    unit = 'Metric Tons';
    moq = clampOrPickQty(existingQty, 24, 250, [25, 50, 100], seed);
    price = /beef|lamb/i.test(titleText)
      ? clampOrPickPrice(rawPrice, 4400, 7800, seed)
      : clampOrPickPrice(rawPrice, 1450, 2850, seed);
  }
  // 23b. Apparel, Leather Belts, Bags, Footwear & Textiles (must run BEFORE Biomass/Charcoal so "Charcoal Black" leather belts NEVER become 500 MT charcoal!)
  else if (APPAREL_LEATHER_TEXTILE_REGEX.test(titleText) && !isScrap) {
    unit = /fabric\s*roll/i.test(titleText)
      ? 'Rolls'
      : /shoe|sneaker|boot|sandal|slipper|sock|glove/i.test(titleText)
        ? 'Pairs'
        : 'Pieces';
    if (unit === 'Rolls') {
      moq = clampOrPickQty(existingQty, 50, 2000, [100, 250, 500], seed);
      price = clampOrPickPrice(rawPrice, 28, 165, seed);
    } else if (/leather\s*belt|belt\s*collection|reversible\s*belt|dress\s*belt|cowhide|buffalo\s*(?:grain|split)|bridle\s*belt/i.test(titleText)) {
      moq = clampOrPickQty(existingQty, 100, 5000, [200, 500, 1000, 2500], seed);
      price = clampOrPickPrice(rawPrice, 3.6, 14.5, seed);
    } else {
      moq = clampOrPickQty(existingQty, 200, 25000, [500, 1000, 2500, 5000, 10000], seed);
      price = clampOrPickPrice(rawPrice, 2.8, 38, seed);
    }
  }
  // 24. Agricultural Bulk Commodities (Rice, Sugar, Edible Oils, Grains, Produce, Biomass)
  else if (BIOMASS_BAMBOO_REGEX.test(titleText)) {
    unit = 'Metric Tons';
    moq = clampOrPickQty(existingQty, 25, 1500, [50, 100, 250, 500], seed);
    price = /bamboo/i.test(titleText)
      ? clampOrPickPrice(rawPrice, 580, 1150, seed)
      : clampOrPickPrice(rawPrice, 130, 320, seed);
  } else if (BASMATI_RICE_REGEX.test(titleText)) {
    unit = 'Metric Tons';
    moq = clampOrPickQty(existingQty, 25, 1000, [25, 50, 100, 250, 500], seed);
    price = clampOrPickPrice(rawPrice, 880, 1380, seed);
  } else if (BULK_RICE_REGEX.test(titleText)) {
    unit = 'Metric Tons';
    moq = clampOrPickQty(existingQty, 25, 5000, [50, 100, 250, 500, 1000], seed);
    price = clampOrPickPrice(rawPrice, 440, 820, seed);
  } else if (SUGAR_BULK_REGEX.test(titleText)) {
    unit = 'Metric Tons';
    moq = clampOrPickQty(existingQty, 50, 25000, [100, 500, 1000, 5000, 12500], seed);
    price = clampOrPickPrice(rawPrice, 450, 640, seed);
  } else if (EDIBLE_OIL_REGEX.test(titleText)) {
    const isBulkTankerOrCrude =
      /\b(flexitank|iso\s*tank|crude|unrefined|vessel|refinery|bulk\s*mt|metric\s*ton)\b/i.test(titleText) ||
      (rawUnit === 'Metric Tons' && !/\b(bottle|pet|jerrycan|tin|liter|litre|1l|2l|5l|20l|virgin|retail)\b/i.test(titleText));
    if (isBulkTankerOrCrude) {
      unit = 'Metric Tons';
      moq = clampOrPickQty(existingQty, 20, 5000, [40, 100, 250, 500, 1000], seed);
      if (/olive\s*oil|avocado\s*oil/i.test(titleText)) {
        price = clampOrPickPrice(rawPrice, 4500, 7600, seed);
      } else {
        price = clampOrPickPrice(rawPrice, 840, 1320, seed);
      }
    } else {
      // Bottled / Jerrycan / Commercial Liquid Cooking Oil -> Liters!
      unit = 'Liters';
      moq = clampOrPickQty(existingQty, 2000, 100000, [5000, 10000, 20000, 50000], seed);
      if (/olive\s*oil|avocado\s*oil/i.test(titleText)) {
        price = clampOrPickPrice(rawPrice, 4.8, 9.4, seed);
      } else {
        price = clampOrPickPrice(rawPrice, 1.05, 2.35, seed);
      }
    }
  } else if (BULK_GRAIN_PULSE_REGEX.test(titleText)) {
    unit = 'Metric Tons';
    moq = clampOrPickQty(existingQty, 25, 10000, [50, 100, 250, 500, 2500], seed);
    if (/wheat|corn|maize|barley|oats|feed/i.test(titleText)) {
      price = clampOrPickPrice(rawPrice, 220, 390, seed);
    } else if (/soybean/i.test(titleText)) {
      price = clampOrPickPrice(rawPrice, 430, 620, seed);
    } else {
      price = clampOrPickPrice(rawPrice, 720, 1480, seed);
    }
  } else if (FRESH_IQF_PRODUCE_REGEX.test(titleText)) {
    unit = 'Metric Tons';
    moq = clampOrPickQty(existingQty, 20, 200, [20, 24, 40, 60, 100], seed);
    if (/avocado/i.test(titleText)) {
      price = clampOrPickPrice(rawPrice, 1750, 2650, seed);
    } else if (/mango|strawberry|strawberries|asparagus/i.test(titleText)) {
      price = clampOrPickPrice(rawPrice, 1150, 2150, seed);
    } else if (/banana/i.test(titleText)) {
      price = clampOrPickPrice(rawPrice, 680, 1050, seed);
    } else {
      price = clampOrPickPrice(rawPrice, 780, 1520, seed);
    }
  }
  // 25. Building Materials, Textiles, Packaging, Medical, Stationery & Commercial Goods
  else if (BRICKS_PAVERS_REGEX.test(titleText)) {
    unit = 'Pieces';
    moq = clampOrPickQty(existingQty, 10000, 200000, [25000, 50000, 80000, 120000], seed);
    price = clampOrPickPrice(rawPrice, 0.28, 1.35, seed);
  } else if (TILES_STONE_FLOORING_REGEX.test(titleText)) {
    unit = 'Sq. Meters';
    moq = clampOrPickQty(existingQty, 300, 15000, [500, 1000, 2500, 5000], seed);
    price = clampOrPickPrice(rawPrice, 7.5, 58, seed);
  } else if (USED_CLOTHES_REGEX.test(titleText)) {
    unit = rawUnit === 'Bales' ? 'Bales' : 'Metric Tons';
    if (unit === 'Bales') {
      moq = clampOrPickQty(existingQty, 150, 1000, [250, 350, 500, 600], seed);
      price = clampOrPickPrice(rawPrice, 45, 135, seed);
    } else {
      moq = clampOrPickQty(existingQty, 20, 100, [20, 25, 48], seed);
      price = clampOrPickPrice(rawPrice, 720, 1450, seed);
    }
  } else if (DISPOSABLE_PACKAGING_REGEX.test(titleText)) {
    unit = 'Pieces';
    moq = clampOrPickQty(existingQty, 10000, 2000000, [25000, 50000, 100000, 500000], seed);
    price = clampOrPickPrice(rawPrice, 0.04, 0.45, seed);
  } else if (PPE_GLOVES_REGEX.test(titleText)) {
    unit = 'Boxes';
    moq = clampOrPickQty(existingQty, 2000, 100000, [5000, 10000, 25000, 50000], seed);
    price = clampOrPickPrice(rawPrice, 2.4, 6.2, seed);
  } else if (COPY_PAPER_REGEX.test(titleText)) {
    unit = 'Boxes';
    moq = clampOrPickQty(existingQty, 1000, 50000, [4000, 8000, 16000, 32000], seed);
    price = clampOrPickPrice(rawPrice, 9.5, 15.5, seed);
  } else if (STATIONERY_PEN_REGEX.test(titleText)) {
    unit = 'Pieces';
    moq = clampOrPickQty(existingQty, 2000, 100000, [5000, 10000, 25000, 50000], seed);
    price = clampOrPickPrice(rawPrice, 0.18, 2.8, seed);
  } else if (COMMERCIAL_FIXTURE_REGEX.test(titleText)) {
    unit = /dispenser|pan/i.test(titleText) ? 'Pieces' : /garage\s*door/i.test(titleText) ? 'Sets' : 'Units';
    moq = clampOrPickQty(existingQty, 20, 5000, [50, 120, 250, 500], seed);
    if (/garage\s*door/i.test(titleText)) {
      price = clampOrPickPrice(rawPrice, 320, 880, seed);
    } else if (/window|cart|table|podium/i.test(titleText)) {
      price = clampOrPickPrice(rawPrice, 85, 420, seed);
    } else {
      price = clampOrPickPrice(rawPrice, 3.2, 85, seed);
    }
  } else if (APPAREL_LEATHER_TEXTILE_REGEX.test(titleText)) {
    unit = /fabric\s*roll/i.test(titleText)
      ? 'Rolls'
      : /shoe|sneaker|boot|sandal|slipper|sock|glove/i.test(titleText)
        ? 'Pairs'
        : 'Pieces';
    if (unit === 'Rolls') {
      moq = clampOrPickQty(existingQty, 50, 2000, [100, 250, 500], seed);
      price = clampOrPickPrice(rawPrice, 28, 165, seed);
    } else if (/leather\s*belt|belt\s*collection|reversible\s*belt|dress\s*belt|cowhide|buffalo\s*grain|bridle\s*belt/i.test(titleText)) {
      moq = clampOrPickQty(existingQty, 200, 15000, [500, 1000, 2500, 5000], seed);
      price = clampOrPickPrice(rawPrice, 4.2, 14.5, seed);
    } else {
      moq = clampOrPickQty(existingQty, 200, 25000, [500, 1000, 2500, 5000, 10000], seed);
      price = clampOrPickPrice(rawPrice, 2.8, 38, seed);
    }
  }
  // 26. Smart Sector-Aware Wholesale Fallback (Never assigns Metric Tons to discrete goods or Pieces to bulk ores!)
  else {
    const inferredFallbackUnit = (() => {
      if (/\b(crude|petroleum|aviation\s*fuel|jet\s*fuel|bunker|fuel\s*oil)\b/i.test(fullText) && !isFuelOrLiquidEquipment) {
        return 'Barrels';
      }
      if (/\b(liquid|beverage|drink|juice|water|milk|wine|beer|oil|lubricant|perfume|shampoo|detergent|paint|solvent|acid|syrup|cleaner|coolant)\b/i.test(fullText) && !isFuelOrLiquidEquipment && !/bottle|jar|press|mill/i.test(titleText)) {
        return 'Liters';
      }
      const bulkSafeText = fullText.replace(/\b(?:full|top|corrected)[-\s]*grain\b/gi, 'leather');
      if (/\b(ferro|alloy|manganese|silicon|chrome|ore|mineral|metal|steel|copper|alumin|iron|zinc|nickel|coal|cement|grain|agri|crop|seed|pulse|bean|flour|feed|fertilizer|resin|polymer|granule|pellet|sand|gravel|scrap|powder|commodity|commodities)\b/i.test(bulkSafeText) && !isFuelOrLiquidEquipment && !/cooker|pan|pot|bottle|chair|table|tool|parts?|watch|jewelry|ring|chain|frame|leather|belt|apparel|garment|shoe|handbag|wallet|mattress|heating\s*pad|massage|therapy/i.test(titleText)) {
        return 'Metric Tons';
      }
      if (/\b(machin|equipment|vehicle|truck|tractor|generator|genset|compressor|pump|turbine|boiler|chiller|crane|forklift|appliance|inverter|battery|device|instrument|bladder|tank)\b/i.test(fullText)) {
        return 'Units';
      }
      if (rawUnit && rawUnit !== 'Units') return rawUnit;
      return 'Pieces';
    })();

    unit = inferredFallbackUnit;

    if (unit === 'Metric Tons') {
      moq = clampOrPickQty(existingQty, 20, 2000, [25, 50, 100, 250], seed);
      price = clampOrPickPrice(rawPrice, 240, 2400, seed);
    } else if (unit === 'Barrels') {
      moq = clampOrPickQty(existingQty, 5000, 250000, [10000, 25000, 50000], seed);
      price = clampOrPickPrice(rawPrice, 65, 135, seed);
    } else if (unit === 'Liters') {
      moq = clampOrPickQty(existingQty, 1000, 50000, [2000, 5000, 10000], seed);
      price = clampOrPickPrice(rawPrice, 1.2, 12, seed);
    } else if (unit === 'KG') {
      moq = clampOrPickQty(existingQty, 100, 10000, [250, 500, 1000, 2500], seed);
      price = clampOrPickPrice(rawPrice, 2.5, 48, seed);
    } else if (unit === 'Sq. Meters') {
      moq = clampOrPickQty(existingQty, 200, 10000, [500, 1000, 2500], seed);
      price = clampOrPickPrice(rawPrice, 6, 65, seed);
    } else if (unit === 'Rolls') {
      moq = clampOrPickQty(existingQty, 50, 2000, [100, 250, 500], seed);
      price = clampOrPickPrice(rawPrice, 18, 180, seed);
    } else if (unit === 'Cartons' || unit === 'Boxes') {
      moq = clampOrPickQty(existingQty, 200, 10000, [500, 1000, 2500], seed);
      price = clampOrPickPrice(rawPrice, 10, 75, seed);
    } else if (unit === 'Sets') {
      moq = clampOrPickQty(existingQty, 25, 2500, [50, 100, 250, 500], seed);
      price = clampOrPickPrice(rawPrice, 18, 480, seed);
    } else if (unit === 'Units') {
      moq = clampOrPickQty(existingQty, 10, 2000, [25, 50, 100, 250], seed);
      price = clampOrPickPrice(rawPrice, 28, 850, seed);
    } else {
      unit = 'Pieces';
      moq = clampOrPickQty(existingQty, 200, 20000, [500, 1000, 2500, 5000], seed);
      price = clampOrPickPrice(rawPrice, 1.8, 65, seed);
    }
  }

  moq = Math.max(1, Math.round(moq));
  const unitSingular = singularizeUnit(unit);
  const specResult: RealisticB2bSpec = {
    moq,
    unit,
    unitSingular,
    minOrderQuantity: `${moq.toLocaleString()} ${moq === 1 ? unitSingular : unit}`,
    benchmarkUnitPriceUsd: roundPrice(Math.max(0.04, price))
  };
  if (realisticB2bMoqCache.size > 4000) {
    realisticB2bMoqCache.clear();
  }
  realisticB2bMoqCache.set(cacheKey, specResult);
  return specResult;
}

const sanitizedProductCache = new WeakMap<object, any>();
const sanitizedRfqCache = new WeakMap<object, any>();

const PETROLEUM_CATEGORY_GUARD_RX =
  /\b(en\s*-?\s*590|en590|ulsd|diesel|crude\s*oil|crude\s*petroleum|bonny\s*light|blco|espo\s*(?:blend|crude)?|brent\s*crude|wti\s*crude|jet\s*-?\s*a-?1|jp\s*-?\s*54|bitumen|asphalt|fuel\s*oil|mazut|m100|petcoke|petroleum)\b/i;

const EDIBLE_OIL_ONLY_RX =
  /^\s*(?:refined\s+|crude\s+)?(?:sunflower|soybean|soya\s*bean|palm|olive|canola|rapeseed|corn|vegetable|coconut|mustard|cooking)\s*oil\b/i;

function resolveCanonicalCommodityCategory(
  rawCategory?: string,
  titleOrProduct?: string,
  description?: string
): string | undefined {
  const cat = String(rawCategory || '').trim();
  const titleStr = String(titleOrProduct || '').trim();
  const isEquipmentNotLiquid =
    STORAGE_BLADDER_TANK_REGEX.test(titleStr) ||
    HEAVY_EQUIPMENT_REGEX.test(titleStr);
  if (isEquipmentNotLiquid && /\b(agriculture|agro|food|energy|petroleum)\b/i.test(cat)) {
    return 'Industrial Machinery';
  }
  const isPetroleum =
    !isEquipmentNotLiquid &&
    (PETROLEUM_CATEGORY_GUARD_RX.test(titleStr) || /\bcrude\s*oil\b/i.test(String(description || ''))) &&
    !EDIBLE_OIL_ONLY_RX.test(titleStr);
  if (isPetroleum && (!cat || /agriculture|agro|food|chemical|polymer/i.test(cat))) {
    return 'Energy & Petroleum';
  }
  return cat || undefined;
}

export function sanitizeProductForB2B<T extends Partial<Product> & Record<string, any>>(product: T): T {
  if (!product || typeof product !== 'object') return product;
  const cached = sanitizedProductCache.get(product);
  if (cached) return cached;

  const resolvedCategory = resolveCanonicalCommodityCategory(product.category, product.title, product.description) || product.category;

  const cleanTitle = stripMismatchedCategoryModifiers(
    product.title || '',
    resolvedCategory,
    product.subCategory
  );
  const cleanDescription = stripMismatchedCategoryModifiers(
    product.description || '',
    resolvedCategory,
    product.subCategory
  );
  const cleanSpecs = sanitizeProductSpecifications(
    product.specifications,
    cleanTitle || product.title,
    resolvedCategory,
    product.subCategory
  );

  const spec = resolveRealisticB2bMoq({ ...product, category: resolvedCategory, title: cleanTitle || product.title });
  const seed = `${product.id || ''}|${cleanTitle || product.title || ''}`;
  const effectiveFob = Math.max(0.05, Number(spec.benchmarkUnitPriceUsd) || 1);

  const low = roundPrice(Math.max(0.05, effectiveFob * 0.92));
  const high = roundPrice(Math.max(low + (low < 1 ? 0.05 : 1), effectiveFob * 1.12));
  const priceRangeUsd = `$${low.toLocaleString()} - $${high.toLocaleString()} / ${spec.unitSingular}`;

  const priceTiers =
    Array.isArray(product.priceTiers) && product.priceTiers.length > 0
      ? product.priceTiers.map((tier: any, idx: number) => {
          const tierPrice = roundPrice(Math.max(0.05, effectiveFob * (1 - idx * 0.04)));
          const minUnits = idx === 0
            ? spec.moq
            : Math.max(parseLeadingNumber(tier?.minUnits), spec.moq * (idx + 1));
          return {
            ...tier,
            minUnits,
            ...(tier?.maxUnits ? { maxUnits: Math.max(minUnits, parseLeadingNumber(tier.maxUnits)) } : {}),
            minQty: minUnits,
            priceUsd: tierPrice
          };
        })
      : product.priceTiers;

  const leadTimeDays =
    typeof product.leadTimeDays === 'number' && product.leadTimeDays > 0
      ? product.leadTimeDays
      : pickFrom(seed, [7, 10, 14, 15, 21]);

  const verifiedReviewsList = Array.isArray((product as any).verifiedReviews)
    ? (product as any).verifiedReviews.filter(Boolean)
    : [];
  const hasVerifiedReviews =
    Boolean((product as any).hasVerifiedReviews) || verifiedReviewsList.length > 0;

  const reviewCount =
    hasVerifiedReviews && typeof product.reviewCount === 'number' && product.reviewCount > 0
      ? Math.round(product.reviewCount)
      : verifiedReviewsList.length > 0
        ? verifiedReviewsList.length
        : undefined;

  const rating =
    hasVerifiedReviews && typeof product.rating === 'number' && Number.isFinite(product.rating) && product.rating >= 1 && product.rating <= 5
      ? Number(product.rating.toFixed(1))
      : undefined;

  const isSampleProduct = isSampleEntity(product);
  const safeSupplierIsVerified = !isSampleProduct && isKycEligibleTier(product.supplierTier) ? Boolean(product.supplierIsVerified) : false;
  const supplierTrustScore =
    safeSupplierIsVerified &&
    typeof product.supplierTrustScore === 'number' &&
    product.supplierTrustScore >= 1
      ? Math.min(100, Math.round(product.supplierTrustScore))
      : undefined;

  const locCleaned = sanitizeCompanyAndLocation(
    product.supplierName || '',
    '',
    product.supplierCountry || ''
  );
  const sanitizedDescription = (cleanDescription || '')
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[contact protected]')
    .replace(/(?:WhatsApp|Tel|Phone|Mobile|Cell|C|O)\s*:\s*\+?[0-9][0-9\s().-]{6,}[0-9]/gi, '[contact protected]')
    .replace(/\+\d{1,3}[\s.-]?\(?\d{3}\)?[\s.-]?\d{3,4}[\s.-]?\d{4}\b/g, '[contact protected]')
    .replace(/\b(Pty\s+Ltd|Co\.?\s+Ltd)\s+Ltd\b/ig, '$1')
    .replace(/\b(Corp|Inc|LLC|Co|Ltd|GmbH|S\.A\.|Plc|Group|Holding)\s+\1\b/ig, '$1');
  // Vanilla: title origin is the provenance. Seed homepage data paired an
  // Indonesia-origin/Jakarta supplier with supplierCountry Papua New Guinea,
  // so aligning the title to supplierCountry created the mismatch. Align
  // supplierCountry, flag, location and port to the title origin instead.
  const isVanillaProduct = /\bvanilla\b/i.test(cleanTitle || product.title || '');
  const vanillaOrigin = isVanillaProduct
    ? (cleanTitle || '').match(/-\s*([A-Za-z][A-Za-z ]*?)\s+Origin\b/i)?.[1]?.trim()
    : undefined;
  const vanillaPortByOrigin: Record<string, string> = {
    indonesia: 'Jakarta (Tanjung Priok) / Jakarta Air Cargo',
    madagascar: 'Toamasina Port / Antananarivo (Air)',
    'papua new guinea': 'Port Moresby',
    kenya: 'Mombasa Port',
    uganda: 'Entebbe (Air) / Mombasa Port',
    mexico: 'Veracruz Port',
    india: 'Nhava Sheva Port',
    comoros: 'Moroni Port',
    tanzania: 'Dar es Salaam Port'
  };
  const alignedSupplierCountry = vanillaOrigin || locCleaned.country;
  const alignedTitle = (() => {
    let t = cleanTitle && !vanillaOrigin && product.supplierCountry && locCleaned.country && locCleaned.country !== 'Global'
      ? cleanTitle.replace(/-\s*[A-Za-z][A-Za-z ]*?\s+Origin\b/g, `- ${locCleaned.country} Origin`)
      : cleanTitle;
    // "Madagascar Bourbon ... - Indonesia Origin" contradicts itself (and its slug).
    if (t && vanillaOrigin && vanillaOrigin.toLowerCase() !== 'madagascar') {
      t = t.replace(/\bMadagascar\s+Bourbon\b/gi, 'Bourbon').replace(/\bMadagascar\s+(?=Vanilla)/gi, '');
    }
    return t;
  })();
  const alignedPortOfDispatch = isVanillaProduct
    ? vanillaPortByOrigin[String(alignedSupplierCountry || '').toLowerCase()] || `${alignedSupplierCountry} Export Port`
    : product.portOfDispatch;

  const result = {
    ...product,
    ...(resolvedCategory ? { category: resolvedCategory } : {}),
    ...(alignedTitle ? { title: alignedTitle } : {}),
    ...(sanitizedDescription ? { description: sanitizedDescription } : {}),
    ...(cleanSpecs !== undefined ? { specifications: cleanSpecs } : {}),
    ...(product.supplierName ? { supplierName: locCleaned.companyName } : {}),
    ...(product.supplierCountry || vanillaOrigin ? { supplierCountry: alignedSupplierCountry } : {}),
    ...(alignedPortOfDispatch ? { portOfDispatch: alignedPortOfDispatch } : {}),
    ...(isVanillaProduct && vanillaOrigin
      ? {
          supplierLocation: vanillaOrigin === 'Indonesia' ? 'Jakarta, Indonesia' : vanillaOrigin,
          location: vanillaOrigin === 'Indonesia' ? 'Jakarta, Indonesia' : vanillaOrigin
        }
      : {}),
    ...(isSampleProduct
      ? {
          provenance: ['showcase_template','public_listing'].includes(String((product as any).provenance||'')) ? (product as any).provenance : 'ai_generated_sample',
          displayTier: (product as any).displayTier,
          isSample: true,
          previewOnly: true,
          supplierTier: 'SAMPLE',
          certifications: ['Market Demand'],
          description: sanitizedDescription
            .replace(/\bVerified\s+VIP\s+Paid\s+Client\b/gi, 'Market profile')
            .replace(/\bVIP\s+Paid\s+Client\b/gi, 'Market profile')
            .replace(/\bPaid\s+Client\b/gi, 'Market profile')
            .replace(/\b(?:KYC|KYB)\s+Verified\b/gi, 'Market Demand')
            .replace(/\bPremium Partner\b/gi, 'Market Demand')
            .replace(/\bVerified\b/gi, 'Market Demand')
        }
      : {}),
    ...(product.supplyAbilityPerMonth ? { supplyAbilityPerMonth: String(product.supplyAbilityPerMonth).replace(/(\d)(Metric Tons|Metric Ton|Kilograms|Kilogram|Pieces|Piece|Barrels|Barrel|Units|Unit|Liters|Liter|KG|MT)\b/g, '$1 $2') } : {}),
    moq: spec.moq,
    unit: spec.unit,
    moqUnit: spec.unit,
    minOrderQuantity: String(spec.minOrderQuantity || '').replace(/(\d)(Metric Tons|Kilograms|Pieces|Barrels|Units|Liters|KG|MT)\b/g, '$1 $2'),
    fobPriceUsd: ['showcase_template','public_listing'].includes(String((product as any).provenance||'')) ? 0 : effectiveFob,
    priceRangeUsd: ['showcase_template','public_listing'].includes(String((product as any).provenance||'')) ? '' : priceRangeUsd,
    priceTiers: ['showcase_template','public_listing'].includes(String((product as any).provenance||'')) ? [] : priceTiers,
    leadTimeDays,
    hasVerifiedReviews,
    reviewCount,
    rating,
    supplierIsVerified: safeSupplierIsVerified,
    supplierTrustScore
  };
  sanitizedProductCache.set(product, result);
  sanitizedProductCache.set(result, result);
  return result;
}

export function sanitizeRfqForB2B<T extends Partial<RfqRequirement> & Record<string, any>>(rfq: T): T {
  if (!rfq || typeof rfq !== 'object') return rfq;
  const cached = sanitizedRfqCache.get(rfq);
  if (cached) return cached;

  const resolvedRfqCategory =
    resolveCanonicalCommodityCategory(
      rfq.category,
      rfq.productName || rfq.title,
      rfq.detailedRequirements || rfq.detailedDescription
    ) || rfq.category;

  const rawTitleFallback = (() => {
    const cat = String(resolvedRfqCategory || '').trim();
    const port = String(rfq.destinationPort || '').trim();
    if (cat && port) return `${cat} — Import Inquiry (${port})`;
    if (cat) return `${cat} Procurement Inquiry`;
    return 'Wholesale Commodity Sourcing Requirement';
  })();
  const rawCleanTitle = String(rfq.title || rfq.productName || rawTitleFallback)
    .replace(/\[?auto[-_\s]?generated\]?/gi, '')
    .replace(/\bFresh\s+Fresh\b/gi, 'Fresh')
    .replace(/\bCertified\s+Certified\b/gi, 'Certified')
    .replace(/\bBulk\s+Commercial\s+Commercial\b/gi, 'Bulk Commercial')
    .replace(/\bPremium\s+Export\s+Grade\s+Premium\b/gi, 'Premium Export Grade')
    .replace(/\s+/g, ' ')
    .trim();
  const cleanTitle = stripMismatchedCategoryModifiers(rawCleanTitle, resolvedRfqCategory);

  const rawCleanProductName = String(rfq.productName || cleanTitle)
    .replace(/\[?auto[-_\s]?generated\]?/gi, '')
    .replace(/\bFresh\s+Fresh\b/gi, 'Fresh')
    .replace(/\bCertified\s+Certified\b/gi, 'Certified')
    .replace(/\bBulk\s+Commercial\s+Commercial\b/gi, 'Bulk Commercial')
    .replace(/\bPremium\s+Export\s+Grade\s+Premium\b/gi, 'Premium Export Grade')
    .replace(/\s+/g, ' ')
    .trim();
  const cleanProductName = stripMismatchedCategoryModifiers(rawCleanProductName, resolvedRfqCategory);

  const seed = `${rfq.id || ''}|${cleanProductName}|${rfq.buyerCountry || ''}`;
  const spec = resolveRealisticB2bMoq({
    id: rfq.id,
    title: cleanTitle,
    productName: cleanProductName,
    category: resolvedRfqCategory,
    targetQuantity: parseLeadingNumber(rfq.targetQuantity ?? rfq.quantity),
    quantityUnit: rfq.quantityUnit || rfq.unit,
    targetPriceUsd: parseLeadingNumber(rfq.targetPriceUsd ?? rfq.targetPrice)
  });

  const targetQuantity = spec.moq;
  const quantityUnit = spec.unit;
  const isTieredRfq = ['showcase_template','public_listing'].includes(String((rfq as any).provenance||''));
  const targetPriceUsd = isTieredRfq ? 0 : Math.max(0.05, Number(spec.benchmarkUnitPriceUsd) || 1);
  const estimatedOrderValueUsd = Math.max(
    targetPriceUsd,
    Math.round(targetQuantity * targetPriceUsd * 100) / 100
  );

  const quotesCount = isTieredRfq ? 0 :
    typeof rfq.quotesCount === 'number' && rfq.quotesCount > 0
      ? rfq.quotesCount
      : (hashSeed(`${seed}-q`) % 8) + 2;

  const viewsCount = isTieredRfq ? 0 :
    typeof rfq.viewsCount === 'number' && rfq.viewsCount > 0
      ? rfq.viewsCount
      : (hashSeed(`${seed}-v`) % 420) + 95;

  const rawBuyerCountry = String(rfq.buyerCountry || rfq.destinationCountry || 'United Arab Emirates')
    .replace(/United States\s*-\s*Singapore/gi, 'United States')
    .trim() || 'United Arab Emirates';

  const plausibilityAudit = auditListingPlausibility({
    title: cleanTitle,
    productName: cleanProductName,
    category: resolvedRfqCategory,
    unit: quantityUnit,
    priceUsd: targetPriceUsd,
    quantity: targetQuantity
  });

  const rawPlausibilityAudit = auditListingPlausibility({
    title: rfq.title || cleanTitle,
    productName: rfq.productName || cleanProductName,
    category: rfq.category || resolvedRfqCategory,
    unit: rfq.quantityUnit || rfq.unit,
    priceUsd: parseLeadingNumber(rfq.targetPriceUsd ?? rfq.targetPrice),
    quantity: parseLeadingNumber(rfq.targetQuantity ?? rfq.quantity)
  });

  const result = {
    ...rfq,
    ...(resolvedRfqCategory ? { category: resolvedRfqCategory } : {}),
    title: cleanTitle,
    productName: cleanProductName,
    targetQuantity,
    quantity: String(targetQuantity),
    quantityUnit,
    unit: quantityUnit,
    targetPriceUsd,
    targetPrice: String(targetPriceUsd),
    estimatedOrderValueUsd,
    quotesCount,
    viewsCount,
    buyerCountry: rawBuyerCountry,
    destinationPort: String(rfq.destinationPort || `Port of ${rawBuyerCountry || 'Rotterdam'}`).trim(),
    preferredIncoterm: (rfq.preferredIncoterm || 'CIF') as any,
    status: rfq.status || 'OPEN',
    ...(!plausibilityAudit.plausible
      ? { plausibilityFlag: plausibilityAudit.flagReason }
      : !rawPlausibilityAudit.plausible
        ? { adminSanitizedFrom: rawPlausibilityAudit.flagReason }
        : {})
  };
  sanitizedRfqCache.set(rfq, result);
  sanitizedRfqCache.set(result, result);
  return result;
}

export function auditListingPlausibility(input: {
  title?: string;
  productName?: string;
  category?: string;
  unit?: string;
  priceUsd?: number;
  quantity?: number;
}): { plausible: boolean; flagReason?: string } {
  const hay = `${input.productName || ''} ${input.title || ''}`.toLowerCase();
  const unit = String(input.unit || '').trim().toLowerCase();
  const price = Number(input.priceUsd || 0);
  const qty = Number(input.quantity || 0);

  if (!hay.trim()) return { plausible: true };

  if (/\bbeef\b|\blamb\b|\bmutton\b|\bpork\b|\bpoultry\b|\bchicken\b/.test(hay) && /barrel|bbl|liter|litre/.test(unit)) {
    return { plausible: false, flagReason: `Meat/poultry listed with liquid unit "${input.unit}"` };
  }
  if (/\binverter\b/.test(hay) && /liter|litre|barrel|bbl|metric\s*ton|\bmt\b/.test(unit)) {
    return { plausible: false, flagReason: `Inverter listed with incompatible unit "${input.unit}"` };
  }
  if (/\bvanilla\b/.test(hay)) {
    if (/metric\s*ton|\bmt\b/.test(unit) && qty >= 50) {
      return { plausible: false, flagReason: `Vanilla MOQ ${qty} ${input.unit} is implausibly high` };
    }
    if (price > 0 && price < 25) {
      return { plausible: false, flagReason: `Vanilla unit price $${price}/${input.unit || 'unit'} is implausibly low` };
    }
  }
  if (/\b(generator|genset|conveyor|belt)\b/.test(hay) && !/scrap/.test(hay)) {
    if (/metric\s*ton|\bmt\b/.test(unit) && qty >= 1000) {
      return { plausible: false, flagReason: `Equipment/belt volume ${qty} ${input.unit} is implausibly high` };
    }
    if (/\b(generator|genset)\b/.test(hay) && price > 0 && price < 150) {
      return { plausible: false, flagReason: `Generator unit price $${price} is implausibly low` };
    }
  }
  if (/\bmattress(?:es)?\b/.test(hay)) {
    if (/\bkg\b|kilogram|metric\s*ton|\bmt\b/.test(unit)) {
      return { plausible: false, flagReason: `Mattress listed by weight "${input.unit}" instead of Units/Pieces` };
    }
    if (price > 1500) {
      return { plausible: false, flagReason: `Mattress unit price $${price} is implausibly high` };
    }
  }
  if (/jet\s*a-?1|jet\s*fuel|jp54/.test(hay)) {
    if (/barrel|bbl/.test(unit) && price > 250) {
      return { plausible: false, flagReason: `Jet fuel Barrel price $${price}/BBL looks like MT pricing` };
    }
    if (/metric\s*ton|\bmt\b/.test(unit) && price > 0 && price < 300) {
      return { plausible: false, flagReason: `Jet fuel MT price $${price}/MT looks like Barrel pricing` };
    }
  }
  if (CAT_EARTHMOVING_REGEX.test(hay) && !SPARES_OR_PARTS_REGEX.test(hay)) {
    if (price > 0 && price < 5000) {
      return { plausible: false, flagReason: `Heavy earthmoving equipment price $${price}/${input.unit || 'unit'} is implausibly low` };
    }
    if (qty >= 50) {
      return { plausible: false, flagReason: `Heavy earthmoving equipment MOQ ${qty} ${input.unit || 'units'} is implausibly high` };
    }
    if (/piece|\bpcs?\b|metric\s*ton|\bmt\b|\bkg\b|liter|litre|barrel/.test(unit)) {
      return { plausible: false, flagReason: `Heavy earthmoving equipment listed with incompatible unit "${input.unit}"` };
    }
  }
  if (JADE_GEMSTONE_REGEX.test(hay)) {
    if (/metric\s*ton|\bmt\b|ton\b|barrel|bbl|liter|litre/.test(unit)) {
      return { plausible: false, flagReason: `Jade/gemstone listed in bulk unit "${input.unit}" instead of KG/Pieces` };
    }
    if (/\bkg\b|kilogram/.test(unit) && qty >= 200) {
      return { plausible: false, flagReason: `Jade/gemstone MOQ ${qty} KG is implausibly high` };
    }
  }
  if (/leather\s*belt|buffalo\s*(?:leather|grain|split).*belt|cowhide.*belt|dress\s*belt|bridle\s*belt/.test(hay)) {
    if (/metric\s*ton|\bmt\b|ton\b|barrel|bbl|liter|litre|\bkg\b|kilogram/.test(unit)) {
      return { plausible: false, flagReason: `Leather belt listed in bulk unit "${input.unit}" instead of Pieces` };
    }
    if (price > 95) {
      return { plausible: false, flagReason: `Leather belt unit price $${price} is implausibly high for Piece pricing` };
    }
  }

  return { plausible: true };
}

/**
 * Checks whether a raw product.priceRangeUsd string is compatible with the
 * sanitized RealisticB2bSpec unit and benchmark price range so stale/implausible
 * strings like "$2.81 / kg" on vanilla or "$2.14 / Liter" on inverters are never displayed.
 */
export function isPriceRangePlausibleForSpec(
  priceRangeUsd: string | null | undefined,
  spec: RealisticB2bSpec
): boolean {
  const raw = String(priceRangeUsd || '').trim();
  if (!raw || /\$0\b/.test(raw)) return false;
  const nums = raw.replace(/,/g, '').match(/\d+(?:\.\d+)?/g);
  if (!nums || nums.length === 0) return false;
  const values = nums.map(Number).filter(n => Number.isFinite(n) && n > 0);
  if (values.length === 0) return false;
  const avg = values.reduce((a, b) => a + b, 0) / values.length;
  const bench = Math.max(0.04, Number(spec.benchmarkUnitPriceUsd || 0));
  if (avg < bench * 0.28 || avg > bench * 3.8) return false;
  // Reject explicit unit mismatches (e.g. "/ Liter" on a Unit/Piece item, "/ Piece" on MT/BBL)
  const slashUnitMatch = raw.match(/\/\s*([a-zA-Z.]+(?:\s+[a-zA-Z.]+)?)\s*$/);
  if (slashUnitMatch) {
    const rawUnit = slashUnitMatch[1].trim().toLowerCase();
    const specUnit = String(spec.unit || '').trim().toLowerCase();
    const specSing = String(spec.unitSingular || '').trim().toLowerCase();
    const isLiquidRaw = /^(l|liter|litre|liters|litres|gal|gallon|gallons|bbl|barrel|barrels)$/.test(rawUnit);
    const isLiquidSpec = /(liter|litre|gallon|barrel)/.test(specUnit) || /(liter|litre|gallon|barrel)/.test(specSing);
    if (isLiquidRaw !== isLiquidSpec) return false;
    const isWeightRaw = /^(mt|metric\s*ton|metric\s*tons|ton|tons|tonne|tonnes|kg|kgs|kilogram|kilograms)$/.test(rawUnit);
    const isWeightSpec = /(metric\s*ton|\bmt\b|\bkg\b|kilogram)/.test(specUnit) || /(metric\s*ton|\bmt\b|\bkg\b|kilogram)/.test(specSing);
    if (isWeightRaw !== isWeightSpec) return false;
  }
  return true;
}

const CITY_CANONICAL_COUNTRY_MAP: Record<string, { country: string; accepted?: RegExp }> = {
  houston: { country: 'United States', accepted: /^(united\s*states|usa?|u\.s\.a?\.)$/i },
  'new york': { country: 'United States', accepted: /^(united\s*states|usa?|u\.s\.a?\.)$/i },
  'los angeles': { country: 'United States', accepted: /^(united\s*states|usa?|u\.s\.a?\.)$/i },
  singapore: { country: 'Singapore', accepted: /^singapore$/i },
  yokohama: { country: 'Japan', accepted: /^japan$/i },
  tokyo: { country: 'Japan', accepted: /^japan$/i },
  osaka: { country: 'Japan', accepted: /^japan$/i },
  jubail: { country: 'Saudi Arabia', accepted: /^(saudi\s*arabia|ksa)$/i },
  yanbu: { country: 'Saudi Arabia', accepted: /^(saudi\s*arabia|ksa)$/i },
  dammam: { country: 'Saudi Arabia', accepted: /^(saudi\s*arabia|ksa)$/i },
  newcastle: { country: 'Australia', accepted: /^(australia|uk|united\s*kingdom)$/i },
  rotterdam: { country: 'Netherlands', accepted: /^(netherlands|holland)$/i },
  fujairah: { country: 'UAE', accepted: /^(uae|united\s*arab\s*emirates)$/i },
  dubai: { country: 'UAE', accepted: /^(uae|united\s*arab\s*emirates)$/i },
  'jebel ali': { country: 'UAE', accepted: /^(uae|united\s*arab\s*emirates)$/i },
  zurich: { country: 'Switzerland', accepted: /^switzerland$/i },
  geneva: { country: 'Switzerland', accepted: /^switzerland$/i },
  hamburg: { country: 'Germany', accepted: /^germany$/i },
  busan: { country: 'South Korea', accepted: /^(south\s*korea|korea)$/i },
  yeosu: { country: 'South Korea', accepted: /^(south\s*korea|korea)$/i },
  seoul: { country: 'South Korea', accepted: /^(south\s*korea|korea)$/i },
  qingdao: { country: 'China', accepted: /^china$/i },
  'richards bay': { country: 'South Africa', accepted: /^south\s*africa$/i },
  vostochny: { country: 'Russia', accepted: /^(russia|russian\s*federation)$/i },
  kozmino: { country: 'Russia', accepted: /^(russia|russian\s*federation)$/i },
  'puerto bolivar': { country: 'Colombia', accepted: /^colombia$/i },
  kalimantan: { country: 'Indonesia', accepted: /^indonesia$/i },
  jakarta: { country: 'Indonesia', accepted: /^indonesia$/i },
  oslo: { country: 'Norway', accepted: /^norway$/i },
  valencia: { country: 'Spain', accepted: /^spain$/i },
  genoa: { country: 'Italy', accepted: /^italy$/i },
  marseille: { country: 'France', accepted: /^france$/i },
  istanbul: { country: 'Turkey', accepted: /^(turkey|turkiye)$/i },
  valparaiso: { country: 'Chile', accepted: /^chile$/i },
  guayaquil: { country: 'Ecuador', accepted: /^ecuador$/i },
  accra: { country: 'Ghana', accepted: /^ghana$/i },
  lima: { country: 'Peru', accepted: /^peru$/i },
  entebbe: { country: 'Uganda', accepted: /^uganda$/i },
  abidjan: { country: 'Ivory Coast', accepted: /^(ivory\s*coast|cote\s*d.?ivoire)$/i },
  'dar es salaam': { country: 'Tanzania', accepted: /^tanzania$/i },
  lagos: { country: 'Nigeria', accepted: /^nigeria$/i },
  'ho chi minh': { country: 'Vietnam', accepted: /^vietnam$/i },
  kochi: { country: 'India', accepted: /^india$/i },
  mombasa: { country: 'Kenya', accepted: /^kenya$/i },
  toamasina: { country: 'Madagascar', accepted: /^madagascar$/i },
  'port moresby': { country: 'Papua New Guinea', accepted: /^papua\s*new\s*guinea$/i },
  vancouver: { country: 'Canada', accepted: /^canada$/i },
  london: { country: 'United Kingdom', accepted: /^(uk|united\s*kingdom|great\s*britain)$/i },
  'london gateway': { country: 'United Kingdom', accepted: /^(uk|united\s*kingdom|great\s*britain)$/i },
  warwickshire: { country: 'United Kingdom', accepted: /^(uk|united\s*kingdom|great\s*britain)$/i },
  mangistau: { country: 'Kazakhstan', accepted: /^kazakhstan$/i },
  kulsary: { country: 'Kazakhstan', accepted: /^kazakhstan$/i },
  almaty: { country: 'Kazakhstan', accepted: /^kazakhstan$/i }
};

export function cleanDoubledCompanyName(name?: string | null): string {
  let out = String(name || 'Global Supplier').trim();
  for (let i = 0; i < 2; i++) {
    out = out
      .replace(/\b(Pty\s+Ltd|Co\.?\s+Ltd)\s+Ltd\b/ig, '$1')
      .replace(/\b(Corp|Inc|LLC|Co|Ltd|GmbH|S\.A\.|Plc|Group|Holding|Limited|S\.A\.C\.|S\.A\.L\.)\s+\1\b/ig, '$1');
  }
  return out.replace(/\s{2,}/g, ' ').trim() || 'Global Supplier';
}

export function sanitizeCompanyAndLocation(companyName?: string, city?: string, country?: string): { companyName: string; city: string; country: string } {
  const cName = cleanDoubledCompanyName(companyName);
  let cCity = String(city || '').replace(/\s{2,}/g, ' ').trim();
  let cCountry = String(country || 'Global')
    .replace(/United States\s*-\s*Singapore/gi, 'United States')
    .replace(/\s{2,}/g, ' ')
    .trim() || 'Global';

  // Address-in-country display: seed/API rows sometimes put a street, hub or
  // "City, Country" string in the country field. Keep only the country part
  // so flags and "City, Country" labels never render an address as a country.
  cCountry = cCountry.replace(/\s*\([^)]*\d[^)]*\)\s*$/, '').trim() || cCountry;
  if (cCountry.includes(',')) {
    const parts = cCountry.split(',').map(p => p.trim()).filter(Boolean);
    const last = parts[parts.length - 1] || '';
    const cityRule = CITY_CANONICAL_COUNTRY_MAP[last.toLowerCase()];
    if (cityRule) {
      if (!cCity) cCity = last;
      cCountry = cityRule.country;
    } else if (parts.length > 1 && last.length <= 40 && !/\d/.test(last)) {
      if (!cCity && parts.length > 1) cCity = parts[parts.length - 2];
      cCountry = last;
    }
  }
  const countryCityRule = CITY_CANONICAL_COUNTRY_MAP[cCountry.toLowerCase()];
  if (countryCityRule) {
    if (!cCity) cCity = cCountry;
    cCountry = countryCityRule.country;
  }
  // City field carrying ", Country" suffix: keep the city only.
  if (cCity.includes(',')) {
    const cityParts = cCity.split(',').map(p => p.trim()).filter(Boolean);
    if (cityParts.length > 1) cCity = cityParts[0];
  }

  const cityLower = cCity.toLowerCase();
  for (const [cityKey, rule] of Object.entries(CITY_CANONICAL_COUNTRY_MAP)) {
    if (
      cityLower === cityKey ||
      cityLower.startsWith(`${cityKey},`) ||
      cityLower.startsWith(`${cityKey} `) ||
      cityLower.includes(` ${cityKey}`)
    ) {
      if (!rule.accepted || !rule.accepted.test(cCountry)) {
        // Explicit supplier country is the flag/origin provenance; a mismatched
        // seed city (e.g. Jakarta on a Papua New Guinea vanilla supplier) must
        // not override it. Drop the city instead.
        if (cCountry && cCountry !== 'Global') {
          cCity = cCountry;
        } else {
          cCountry = rule.country;
          if (cityKey === 'singapore') cCity = 'Singapore';
        }
      }
      break;
    }
  }

  return { companyName: cName, city: cCity || 'Trade Hub', country: cCountry };
}

export function sanitizeCompanyForB2B<T extends Record<string, any>>(company: T): T {
  if (!company || typeof company !== 'object') return company;
  const fixed = sanitizeCompanyAndLocation(
    company.companyName || company.name || '',
    company.city || '',
    company.country || ''
  );
  const rawDesc = String(company.description || '');
  const cleanDesc = rawDesc
    ? rawDesc
        .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[contact protected]')
        .replace(/(?:WhatsApp|Tel|Phone|Mobile|Cell|C|O)\s*:\s*\+?[0-9][0-9\s().-]{6,}[0-9]/gi, '[contact protected]')
        .replace(/\+\d{1,3}[\s.-]?\(?\d{3}\)?[\s.-]?\d{3,4}[\s.-]?\d{4}\b/g, '[contact protected]')
        .replace(/\b(Pty\s+Ltd|Co\.?\s+Ltd)\s+Ltd\b/ig, '$1')
        .replace(/\b(Corp|Inc|LLC|Co|Ltd|GmbH|S\.A\.|Plc|Group|Holding)\s+\1\b/ig, '$1')
        .replace(/\s*\([^)]*\d[^)]*(?:street|apt|road|avenue|lane|drive)[^)]*\)/gi, '')
    : rawDesc;
  const rawEmail = String(company.contactEmail || '');
  const cleanEmail = rawEmail && /\s/.test(rawEmail)
    ? rawEmail.replace(/\s+/g, '').toLowerCase()
    : rawEmail;
  const isSampleCompany = isSampleEntity(company);
  const isPaid = !isSampleCompany && isPaidPlanTier(company.tier) && String(company.membershipStatus || '').toLowerCase() !== 'free';
  const safeIsVerifiedKYC = isPaid && isKycEligibleTier(company.tier) ? Boolean(company.isVerifiedKYC) : false;
  const sampleDesc = cleanDesc
    .replace(/\bVerified\s+VIP\s+Paid\s+Client\b/gi, 'Market profile')
    .replace(/\bVIP\s+Paid\s+Client\b/gi, 'Market profile')
    .replace(/\bPaid\s+Client\b/gi, 'Market profile')
    .replace(/\b(?:KYC|KYB)\s+Verified\b/gi, 'Market Demand')
    .replace(/\bPremium Partner\b/gi, 'Market Demand')
    .replace(/\bVerified B2B Exporter\b/gi, 'Market supplier profile')
    .replace(/\bVerified\b/gi, 'Market Demand')
    .replace(/\btop-rated supplier\b/gi, 'sample supplier profile');
  // Vanilla sample company: Jakarta city is the provenance; a Madagascar
  // country field on the same seed profile made flag/location/port disagree
  // with the Indonesia-origin vanilla product. Align to Jakarta, Indonesia.
  const isVanillaJakartaSample =
    isSampleCompany &&
    /vanilla/i.test(`${company.companyName || ''} ${company.primaryCategory || ''} ${company.description || ''}`) &&
    /jakarta/i.test(`${company.city || ''} ${company.description || ''}`);
  return {
    ...company,
    companyName: fixed.companyName,
    city: isVanillaJakartaSample ? 'Jakarta' : company.city ? fixed.city : company.city,
    country: isVanillaJakartaSample ? 'Indonesia' : fixed.country,
    isVerifiedKYC: safeIsVerifiedKYC,
    // Registration year is not an established year: never show Est. <current/future>
    establishedYear: Number(company.establishedYear) > 1900 && Number(company.establishedYear) < new Date().getFullYear() ? Number(company.establishedYear) : undefined,
    // Public cards show city/country only, never a full street address.
    address: /\d/.test(String(company.address || '')) && /(street|st\.|road|rd\.|avenue|ave\.|lane|drive|suite|apt|floor|building|plot|block)/i.test(String(company.address || '')) ? [fixed.city, fixed.country].filter(Boolean).join(', ') : company.address,
    ...(safeIsVerifiedKYC ? {} : { trustScore: undefined }),
    ...(isSampleCompany
      ? {
          provenance: 'ai_generated_sample',
          isSample: true,
          previewOnly: true,
          tier: 'SAMPLE',
          certifications: ['Market Demand'],
          tradeAssuranceLimitUsd: 0,
          // Sample profiles carry no real track record: clear reply/export/
          // year/revenue stats so cards cannot present invented performance.
          responseRate: undefined,
          avgResponseTime: undefined,
          completedOrdersCount: undefined,
          completedImportsCount: undefined,
          exportOrdersCount: undefined,
          establishedYear: undefined,
          annualRevenueUsd: undefined,
          description: sampleDesc || 'Supplier profile on Trade Heaven.'
        }
      : rawDesc
        ? { description: cleanDesc }
        : {}),
    ...(rawEmail ? { contactEmail: cleanEmail } : {})
  };
}

export function normalizeIndustrySector(cat?: string | null): string {
  const s = String(cat || '').trim();
  if (!s) return 'General Wholesale';
  const l = s.toLowerCase();
  if (l === 'all') return 'ALL';
  if (l.includes('solar') || l.includes('renewable')) return 'Solar & Renewable Energy';
  if (
    l.includes('machinery') ||
    l.includes('excavation') ||
    l.includes('elevator') ||
    l.includes('escalator') ||
    l.includes('power plant') ||
    l.includes('welding') ||
    l.includes('refrigeration') ||
    l.includes('heating, air') ||
    l.includes('pollution control') ||
    l.includes('marine equipment')
  ) {
    return 'Machinery & Industrial Equipment';
  }
  if (l.includes('automotive') || l.includes('vehicle') || l.includes('tire') || l.includes('rail, auto')) {
    return 'Vehicles & Automotive';
  }
  if (
    l.includes('transportation & logistics') ||
    l.includes('business & consulting') ||
    l.includes('services -') ||
    l.includes('computer software') ||
    l.includes('information database')
  ) {
    return 'Business Services & Logistics';
  }
  if (l.includes('fuel') || l.includes('petroleum') || l.startsWith('energy')) {
    return 'Energy & Petroleum';
  }
  if (
    l.includes('metal') ||
    l.includes('metallurgy') ||
    l.includes('mining') ||
    l.includes('mineral') ||
    l.includes('scrap') ||
    l.includes('recycled') ||
    l.includes('non metallic')
  ) {
    return 'Metals, Minerals & Metallurgy';
  }
  if (l.includes('chemical') || l.includes('polymer') || l.includes('plastic') || l.includes('rubber') || l.includes('incense raw')) {
    return 'Chemicals, Plastics & Polymers';
  }
  if (l.includes('electronic') || l.includes('electrical') || l.includes('semiconductor') || l.includes('lighting') || l.includes('photographic')) {
    return 'Electronics & Electrical';
  }
  if (l.includes('medical') || l.includes('health') || l.includes('cosmetics') || l.includes('toiletries') || l.includes('hygiene')) {
    return 'Medical, Health & Beauty';
  }
  if (l.includes('leather') || l.includes('apparel') || l.includes('textile') || l.includes('garment') || l.includes('footwear') || l.includes('jute')) {
    return 'Apparel, Textiles & Leather';
  }
  if (
    l.includes('agriculture') ||
    l.includes('agro') ||
    l.includes('food') ||
    l.includes('beverage') ||
    l.includes('fish') ||
    l.includes('livestock') ||
    l.includes('farm') ||
    l.includes('horticulture') ||
    l.includes('pet care') ||
    l === 'bamboo & agricultural'
  ) {
    return 'Agriculture & Food';
  }
  if (
    l.includes('construction') ||
    l.includes('building') ||
    l.includes('builder') ||
    l.includes('cement') ||
    l.includes('glass & ceramic') ||
    l.includes('raw wood') ||
    l.includes('wood & bamboo') ||
    l.includes('bamboo & wood') ||
    l.includes('carpets, mats')
  ) {
    return 'Construction & Building Materials';
  }
  if (l.includes('packaging') || l.includes('paper') || l.includes('office') || l.includes('printing') || l.includes('books')) {
    return 'Packaging, Paper & Office';
  }
  if (
    l.includes('tools') ||
    l.includes('hardware') ||
    l.includes('industrial') ||
    l.includes('commercial') ||
    l.includes('safety & security') ||
    l.includes('lab equipment')
  ) {
    return 'Industrial Supplies & Hardware';
  }
  if (
    l.includes('hotel') ||
    l.includes('hospitality') ||
    l.includes('home') ||
    l.includes('furniture') ||
    l.includes('garden') ||
    l.includes('appliance') ||
    l.includes('gifts') ||
    l.includes('handicrafts') ||
    l.includes('arts & antiques') ||
    l.includes('gems') ||
    l.includes('fitness') ||
    l.includes('household') ||
    l.includes('pets & pet') ||
    l.includes('bar accessories')
  ) {
    return 'Home, Hospitality & Consumer Goods';
  }
  return s;
}

const RFQ_COMMODITY_FAMILY_PATTERNS: Array<{ key: string; re: RegExp }> = [
  { key: 'en590', re: /\b(en\s*-?\s*590|ulsd|automotive\s*diesel|diesel\s*fuel)\b/ },
  { key: 'jet-a1', re: /\b(jet\s*-?\s*a-?1|jp\s*-?\s*54|aviation\s*(?:turbine\s*)?(?:jet\s*)?fuel|aviation\s*kerosene)\b/ },
  { key: 'fuel-d6', re: /\b(virgin\s*(?:fuel\s*)?oil\s*d6|fuel\s*oil\s*d6|mazut)\b/ },
  { key: 'crude-oil', re: /\b(espo|blco|bonny\s*light|crude\s*oil|wti\s*crude|brent\s*crude|bitumen|base\s*oil)\b/ },
  { key: 'lng-lpg', re: /\b(lng|lpg|propane|butane|natural\s*gas)\b/ },
  { key: 'icumsa-sugar', re: /\b(icumsa\s*45|icumsa\s*150|refined\s*(?:cane\s*|white\s*)?sugar|brazilian\s*sugar|\bsugar\b)\b/ },
  { key: 'basmati-rice', re: /\b(basmati|1121\s*steam|golden\s*sella|parboiled\s*rice|jasmine\s*rice|white\s*rice|\brice\b)\b/ },
  { key: 'grain-pulse', re: /\b(wheat|yellow\s*corn|maize|soybeans?|barley|lentils?|chickpeas?|pulses?|sorghum|millet)\b/ },
  { key: 'vanilla', re: /\bvanilla\b/ },
  { key: 'urea', re: /\b(prilled\s*urea|granular\s*urea|urea\s*46|\burea\b)\b/ },
  { key: 'fertilizer', re: /\b(dap|npk|potash|mop|fertilizer|ammonium\s*nitrate|phosphate)\b/ },
  { key: 'seafood', re: /\b(frozen\s*(?:prawns?|shrimp)|vannamei|black\s*tiger\s*prawns?|prawns?|shrimp|king\s*crab|lobster|tuna|salmon|mackerel|squid|seafood|fish\s*fillet)\b/ },
  { key: 'edible-oil', re: /\b(sunflower\s*oil|palm\s*oil|soybean\s*oil|olive\s*oil|canola\s*oil|rapeseed\s*oil|coconut\s*oil|edible\s*oil|cooking\s*oil)\b/ },
  { key: 'coffee-cocoa-tea', re: /\b(arabica|robusta|coffee|cocoa|matcha|green\s*tea|black\s*tea|\btea\b)\b/ },
  { key: 'spices', re: /\b(cardamom|turmeric|black\s*pepper|saffron|cloves?|cinnamon|ginger|garlic|cumin|coriander|chilli|spices?)\b/ },
  { key: 'fruits-nuts', re: /\b(cashew|almond|pistachio|walnut|dates?|avocado|mango|banana|apple|citrus|raisins?|sesame)\b/ },
  { key: 'meat-dairy', re: /\b(halal\s*beef|beef|poultry|chicken|mutton|lamb|pork|milk\s*powder|whey|butter|cheese|dairy)\b/ },
  { key: 'solar', re: /\b(solar\s*(?:panel|module|pv|inverter|battery|light|system)|photovoltaic|pv\s*module|bifacial|monocrystalline)\b/ },
  { key: 'generator-power', re: /\b(generator|genset|transformer|switchgear|substation|power\s*plant|turbine|ups\s*system)\b/ },
  { key: 'inverter-battery', re: /\b(inverter|lithium\s*(?:ion\s*)?battery|lifepo4|bess|energy\s*storage|battery\s*pack)\b/ },
  { key: 'copper-aluminum', re: /\b(copper\s*(?:cathode|wire|rod|scrap|coil)|aluminum\s*(?:ingot|billet|coil|foil|extrusion)|aluminium|bauxite|zinc|nickel|lithium\s*carbonate)\b/ },
  { key: 'steel-metal', re: /\b(steel|rebar|billet|hrc|crc|galvanized|stainless|iron\s*ore|wire\s*rod|structural\s*steel|pipe|tubes?)\b/ },
  { key: 'cement-construction', re: /\b(cement|clinker|porcelain|ceramic\s*tile|granite|marble|gypsum|glass\s*sheet|roofing|plywood|timber|lumber)\b/ },
  { key: 'chemicals-polymer', re: /\b(hdpe|ldpe|lldpe|pvc|pet\s*resin|polypropylene|caustic\s*soda|soda\s*ash|sulfuric\s*acid|methanol|ethanol|acetone|solvent|chemical|resin)\b/ },
  { key: 'textiles-apparel', re: /\b(cotton\s*yarn|denim|fabric|polyester|garment|t-?shirt|hoodie|apparel|bedsheet|towel|textile|silk|wool|linen|jute)\b/ },
  { key: 'leather', re: /\b(leather|buffalo\s*belt|cowhide|footwear|shoes?|handbag|wallet|jacket)\b/ },
  { key: 'machinery', re: /\b(cnc|excavator|bulldozer|forklift|crane|tractor|compressor|pump|valve|boiler|chiller|lathe|milling|conveyor|machinery|packaging\s*machine)\b/ },
  { key: 'automotive', re: /\b(tire|tyre|brake\s*pad|engine|auto\s*parts?|spare\s*parts?|oil\s*filter|battery\s*12v|ev\s*charger|electric\s*vehicle|truck|bus|automotive)\b/ },
  { key: 'electronics', re: /\b(laptop|smartphone|pcb|semiconductor|led\s*display|server|router|sensor|microchip|capacitor|cctv|electronics|cable|fiber\s*optic)\b/ },
  { key: 'medical-pharma', re: /\b(nitrile\s*glove|surgical|syringe|vaccine|pharmaceutical|api\s*grade|catheter|mri|ultrasound|ventilator|medical|ppe|face\s*mask)\b/ },
  { key: 'wood-biomass', re: /\b(bamboo|wood\s*pellet|charcoal\s*briquette|hardwood\s*charcoal|sawdust|mdf|furniture)\b/ },
  { key: 'packaging-paper', re: /\b(kraft\s*paper|corrugated\s*box|carton|a4\s*paper|pulp|stretch\s*film|jumbo\s*bag|fibc|bottle|packaging)\b/ },
];

export function getRfqCommodityFamily(rfq: {
  productName?: string;
  title?: string;
  category?: string;
}): string {
  const raw = String(rfq.productName || rfq.title || '')
    .toLowerCase()
    .replace(/^wanted:\s*/i, '')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\b\d[\d,.]*\s*(?:mt|metric\s*tons?|tons?|tonnes?|barrels?|bbl|kg|kgs|liters?|litres?|units?|pieces?|pcs|meters?|drums?|gallons?|containers?|fcl|teu|mw|kw|kva|lb|lbs|bags?|boxes?|cartons?|pallets?)\b/gi, ' ');

  for (const entry of RFQ_COMMODITY_FAMILY_PATTERNS) {
    if (entry.re.test(raw)) {
      if (entry.key === 'wood-biomass' && /leather|belt|apparel|jacket|shoe|hoodie|cotton|garment/.test(raw)) {
        continue;
      }
      if (entry.key === 'en590' && /generator|genset|pump|tank|bladder/.test(raw)) {
        continue;
      }
      return entry.key;
    }
  }

  const cleaned = raw
    .replace(/\b(bulk|urgent|spot|contract|container|order|export|import|grade|certified|direct|verified|premium|quality|supply|sourcing|requirement|for|fresh|wholesale|international|oem|odm|factory|supplier|buyer|shipment|delivery|fob|cif|cfr|exw|ddp|monthly|annual|trial|sample|high|pure|refined|natural|raw|new|top|best|with|and|the|of|in|to)\b/gi, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

  if (!cleaned) {
    return String(rfq.category || 'general').toLowerCase().replace(/[^a-z0-9]+/g, '-').trim() || 'general';
  }
  return cleaned.split(/\s+/).slice(0, 2).join('-');
}

/**
 * Deduplicates Sample/AI-generated RFQs by normalized commodity-family + country
 * (keeping the first occurrence). Real and Unverified RFQs are NEVER dropped.
 * Ensures header totals, budget sums, status sums, and country facet counts stay
 * mutually consistent without fabricating or relabeling sample records as real.
 */
export function dedupeSampleRfqsByFamilyAndCountry<T extends Record<string, any>>(rfqs: T[]): T[] {
  if (!Array.isArray(rfqs) || rfqs.length === 0) return [];
  const seenSampleFamilyCountry = new Set<string>();
  const seenIds = new Set<string>();
  const result: T[] = [];

  for (const r of rfqs) {
    if (!r) continue;
    const id = String(r.id || '').trim();
    if (id && seenIds.has(id)) continue;

    if (isSampleOrGeneratedRfq(r)) {
      const fam = getRfqCommodityFamily(r);
      const normCountry = String(r.buyerCountry || '').toLowerCase().trim() || 'unspecified';
      const sig = `${fam}::${normCountry}`;
      if (seenSampleFamilyCountry.has(sig)) continue;
      seenSampleFamilyCountry.add(sig);
    }

    if (id) seenIds.add(id);
    result.push(r);
  }
  return result;
}

