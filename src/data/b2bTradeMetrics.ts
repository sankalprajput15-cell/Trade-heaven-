import { B2BTradeMetric, RfqRequirement, Incoterm } from '../types';
import { sanitizeRfqForB2B } from '../utils/b2bTradeSanitizer';
export type { B2BTradeMetric };

export const GLOBAL_B2B_TRADE_METRICS: B2BTradeMetric[] = [
  {
    "main_category": "Agri & Food Processing Machinery & Equipment",
    "subcategory": "Agriculture Bags",
    "total_verified_suppliers": 420,
    "total_buying_leads_rfqs": 285,
    "growth_trend": "+14% this month"
  },
  {
    "main_category": "Agri & Food Processing Machinery & Equipment",
    "subcategory": "Agriculture Choppers Shredders & Cutters",
    "total_verified_suppliers": 210,
    "total_buying_leads_rfqs": 130,
    "growth_trend": "+9% this month"
  },
  {
    "main_category": "Agri & Food Processing Machinery & Equipment",
    "subcategory": "Agriculture Farm Tractors",
    "total_verified_suppliers": 680,
    "total_buying_leads_rfqs": 415,
    "growth_trend": "+18% this month"
  },
  {
    "main_category": "Agri & Food Processing Machinery & Equipment",
    "subcategory": "Agriculture Grinders Multures",
    "total_verified_suppliers": 195,
    "total_buying_leads_rfqs": 110,
    "growth_trend": "+7% this month"
  },
  {
    "main_category": "Agri & Food Processing Machinery & Equipment",
    "subcategory": "Agriculture Harvesters",
    "total_verified_suppliers": 540,
    "total_buying_leads_rfqs": 320,
    "growth_trend": "+15% this month"
  },
  {
    "main_category": "Agri & Food Processing Machinery & Equipment",
    "subcategory": "Agriculture Nets",
    "total_verified_suppliers": 310,
    "total_buying_leads_rfqs": 190,
    "growth_trend": "+11% this month"
  },
  {
    "main_category": "Agri & Food Processing Machinery & Equipment",
    "subcategory": "Agriculture Pumps",
    "total_verified_suppliers": 720,
    "total_buying_leads_rfqs": 450,
    "growth_trend": "+16% this month"
  },
  {
    "main_category": "Agri & Food Processing Machinery & Equipment",
    "subcategory": "Agriculture Sheller",
    "total_verified_suppliers": 165,
    "total_buying_leads_rfqs": 92,
    "growth_trend": "+6% this month"
  },
  {
    "main_category": "Agri & Food Processing Machinery & Equipment",
    "subcategory": "Agriculture Sprayers",
    "total_verified_suppliers": 580,
    "total_buying_leads_rfqs": 360,
    "growth_trend": "+13% this month"
  },
  {
    "main_category": "Agri & Food Processing Machinery & Equipment",
    "subcategory": "Agriculture Threshers",
    "total_verified_suppliers": 290,
    "total_buying_leads_rfqs": 175,
    "growth_trend": "+10% this month"
  },
  {
    "main_category": "Alcoholic Beverages Tobacco & Related Products",
    "subcategory": "Alcoholic Concentrates",
    "total_verified_suppliers": 140,
    "total_buying_leads_rfqs": 75,
    "growth_trend": "+8% this month"
  },
  {
    "main_category": "Alcoholic Beverages Tobacco & Related Products",
    "subcategory": "Cigarette Lighters",
    "total_verified_suppliers": 460,
    "total_buying_leads_rfqs": 290,
    "growth_trend": "+12% this month"
  },
  {
    "main_category": "Alcoholic Beverages Tobacco & Related Products",
    "subcategory": "Cigarette filters",
    "total_verified_suppliers": 220,
    "total_buying_leads_rfqs": 135,
    "growth_trend": "+7% this month"
  },
  {
    "main_category": "Alcoholic Beverages Tobacco & Related Products",
    "subcategory": "Food Grade Alcohol",
    "total_verified_suppliers": 380,
    "total_buying_leads_rfqs": 240,
    "growth_trend": "+15% this month"
  },
  {
    "main_category": "Alcoholic Beverages Tobacco & Related Products",
    "subcategory": "Industrial Alcohol",
    "total_verified_suppliers": 510,
    "total_buying_leads_rfqs": 310,
    "growth_trend": "+17% this month"
  },
  {
    "main_category": "Alcoholic Beverages Tobacco & Related Products",
    "subcategory": "Smoking Water Pipes",
    "total_verified_suppliers": 175,
    "total_buying_leads_rfqs": 98,
    "growth_trend": "+9% this month"
  },
  {
    "main_category": "Alcoholic Beverages Tobacco & Related Products",
    "subcategory": "Wine & Liquor Bottles Buckets Baskets & Other Accessories",
    "total_verified_suppliers": 340,
    "total_buying_leads_rfqs": 210,
    "growth_trend": "+11% this month"
  },
  {
    "main_category": "Bar Accessories and Related Products",
    "subcategory": "Bar Accessories",
    "total_verified_suppliers": 160,
    "total_buying_leads_rfqs": 85,
    "growth_trend": "+10% this month"
  },
  {
    "main_category": "Bar Accessories and Related Products",
    "subcategory": "Bar Bucket",
    "total_verified_suppliers": 120,
    "total_buying_leads_rfqs": 65,
    "growth_trend": "+6% this month"
  },
  {
    "main_category": "Bar Accessories and Related Products",
    "subcategory": "Bar Butler",
    "total_verified_suppliers": 45,
    "total_buying_leads_rfqs": 22,
    "growth_trend": "+4% this month"
  },
  {
    "main_category": "Bar Accessories and Related Products",
    "subcategory": "Bar Coaster",
    "total_verified_suppliers": 175,
    "total_buying_leads_rfqs": 92,
    "growth_trend": "+11% this month"
  },
  {
    "main_category": "Bar Accessories and Related Products",
    "subcategory": "Bar Equipments",
    "total_verified_suppliers": 140,
    "total_buying_leads_rfqs": 78,
    "growth_trend": "+8% this month"
  },
  {
    "main_category": "Bar Accessories and Related Products",
    "subcategory": "Bar Glass Holder",
    "total_verified_suppliers": 85,
    "total_buying_leads_rfqs": 42,
    "growth_trend": "+5% this month"
  },
  {
    "main_category": "Bar Accessories and Related Products",
    "subcategory": "Bar Glasses & Mugs",
    "total_verified_suppliers": 180,
    "total_buying_leads_rfqs": 95,
    "growth_trend": "+12% this month"
  },
  {
    "main_category": "Bar Accessories and Related Products",
    "subcategory": "Bar Knives",
    "total_verified_suppliers": 35,
    "total_buying_leads_rfqs": 18,
    "growth_trend": "+3% this month"
  },
  {
    "main_category": "Bar Accessories and Related Products",
    "subcategory": "Bar Mops",
    "total_verified_suppliers": 60,
    "total_buying_leads_rfqs": 30,
    "growth_trend": "+4% this month"
  },
  {
    "main_category": "Bar Accessories and Related Products",
    "subcategory": "Bar Spoon",
    "total_verified_suppliers": 50,
    "total_buying_leads_rfqs": 25,
    "growth_trend": "+5% this month"
  },
  {
    "main_category": "Farm Inputs - Fertilizers, Pesticides & Seeds",
    "subcategory": "Agriculture Seeds",
    "total_verified_suppliers": 850,
    "total_buying_leads_rfqs": 520,
    "growth_trend": "+19% this month"
  },
  {
    "main_category": "Farm Inputs - Fertilizers, Pesticides & Seeds",
    "subcategory": "Amino Acid Fertilizer",
    "total_verified_suppliers": 320,
    "total_buying_leads_rfqs": 185,
    "growth_trend": "+13% this month"
  },
  {
    "main_category": "Farm Inputs - Fertilizers, Pesticides & Seeds",
    "subcategory": "Ammonium Nitrate",
    "total_verified_suppliers": 610,
    "total_buying_leads_rfqs": 390,
    "growth_trend": "+15% this month"
  },
  {
    "main_category": "Farm Inputs - Fertilizers, Pesticides & Seeds",
    "subcategory": "Azospirillum Biofertilizer",
    "total_verified_suppliers": 140,
    "total_buying_leads_rfqs": 72,
    "growth_trend": "+8% this month"
  },
  {
    "main_category": "Farm Inputs - Fertilizers, Pesticides & Seeds",
    "subcategory": "Azotobacter Biofertilizer",
    "total_verified_suppliers": 125,
    "total_buying_leads_rfqs": 68,
    "growth_trend": "+7% this month"
  },
  {
    "main_category": "Farm Inputs - Fertilizers, Pesticides & Seeds",
    "subcategory": "Bactericides",
    "total_verified_suppliers": 280,
    "total_buying_leads_rfqs": 160,
    "growth_trend": "+10% this month"
  },
  {
    "main_category": "Farm Inputs - Fertilizers, Pesticides & Seeds",
    "subcategory": "Barley Seeds",
    "total_verified_suppliers": 450,
    "total_buying_leads_rfqs": 270,
    "growth_trend": "+14% this month"
  },
  {
    "main_category": "Farm Inputs - Fertilizers, Pesticides & Seeds",
    "subcategory": "Bio Compost",
    "total_verified_suppliers": 390,
    "total_buying_leads_rfqs": 220,
    "growth_trend": "+12% this month"
  },
  {
    "main_category": "Farm Inputs - Fertilizers, Pesticides & Seeds",
    "subcategory": "Bio Fertilizers",
    "total_verified_suppliers": 510,
    "total_buying_leads_rfqs": 310,
    "growth_trend": "+16% this month"
  },
  {
    "main_category": "Farm Inputs - Fertilizers, Pesticides & Seeds",
    "subcategory": "Biofertilizers",
    "total_verified_suppliers": 480,
    "total_buying_leads_rfqs": 295,
    "growth_trend": "+15% this month"
  },
  {
    "main_category": "Farm Products - Grains, Fruits etc",
    "subcategory": "1121 Basmati Rice",
    "total_verified_suppliers": 1150,
    "total_buying_leads_rfqs": 640,
    "growth_trend": "+22% this month"
  },
  {
    "main_category": "Farm Products - Grains, Fruits etc",
    "subcategory": "1401 Basmati Rice",
    "total_verified_suppliers": 890,
    "total_buying_leads_rfqs": 510,
    "growth_trend": "+18% this month"
  },
  {
    "main_category": "Farm Products - Grains, Fruits etc",
    "subcategory": "1509 Basmati Rice",
    "total_verified_suppliers": 940,
    "total_buying_leads_rfqs": 530,
    "growth_trend": "+20% this month"
  },
  {
    "main_category": "Farm Products - Grains, Fruits etc",
    "subcategory": "1718 Basmati Rice",
    "total_verified_suppliers": 780,
    "total_buying_leads_rfqs": 420,
    "growth_trend": "+16% this month"
  },
  {
    "main_category": "Farm Products - Grains, Fruits etc",
    "subcategory": "Activated Carbon from Coconut Shell",
    "total_verified_suppliers": 340,
    "total_buying_leads_rfqs": 210,
    "growth_trend": "+11% this month"
  },
  {
    "main_category": "Farm Products - Grains, Fruits etc",
    "subcategory": "Aged Basmati Rice",
    "total_verified_suppliers": 620,
    "total_buying_leads_rfqs": 380,
    "growth_trend": "+14% this month"
  },
  {
    "main_category": "Farm Products - Grains, Fruits etc",
    "subcategory": "Ajwa Dates",
    "total_verified_suppliers": 410,
    "total_buying_leads_rfqs": 260,
    "growth_trend": "+13% this month"
  },
  {
    "main_category": "Farm Products - Grains, Fruits etc",
    "subcategory": "Ajwain Seeds (Carom Seeds)",
    "total_verified_suppliers": 320,
    "total_buying_leads_rfqs": 180,
    "growth_trend": "+9% this month"
  },
  {
    "main_category": "Farm Products - Grains, Fruits etc",
    "subcategory": "Almonds",
    "total_verified_suppliers": 750,
    "total_buying_leads_rfqs": 460,
    "growth_trend": "+17% this month"
  },
  {
    "main_category": "Farm Products - Grains, Fruits etc",
    "subcategory": "Alphonso Mango",
    "total_verified_suppliers": 530,
    "total_buying_leads_rfqs": 310,
    "growth_trend": "+21% this month"
  },
  {
    "main_category": "Fish & Fish Products",
    "subcategory": "Aquaculture",
    "total_verified_suppliers": 640,
    "total_buying_leads_rfqs": 390,
    "growth_trend": "+15% this month"
  },
  {
    "main_category": "Fish & Fish Products",
    "subcategory": "Canned Fish",
    "total_verified_suppliers": 580,
    "total_buying_leads_rfqs": 340,
    "growth_trend": "+12% this month"
  },
  {
    "main_category": "Fish & Fish Products",
    "subcategory": "Canned Seafood",
    "total_verified_suppliers": 620,
    "total_buying_leads_rfqs": 370,
    "growth_trend": "+14% this month"
  },
  {
    "main_category": "Fish & Fish Products",
    "subcategory": "Canned Shellfish",
    "total_verified_suppliers": 310,
    "total_buying_leads_rfqs": 170,
    "growth_trend": "+9% this month"
  },
  {
    "main_category": "Fish & Fish Products",
    "subcategory": "Crabs Fillets Lobsters & Other Sea Creatures",
    "total_verified_suppliers": 490,
    "total_buying_leads_rfqs": 290,
    "growth_trend": "+16% this month"
  },
  {
    "main_category": "Fish & Fish Products",
    "subcategory": "Dried Fish",
    "total_verified_suppliers": 360,
    "total_buying_leads_rfqs": 205,
    "growth_trend": "+10% this month"
  },
  {
    "main_category": "Fish & Fish Products",
    "subcategory": "Dried Seafood",
    "total_verified_suppliers": 410,
    "total_buying_leads_rfqs": 240,
    "growth_trend": "+11% this month"
  },
  {
    "main_category": "Fish & Fish Products",
    "subcategory": "Dried Shellfish",
    "total_verified_suppliers": 210,
    "total_buying_leads_rfqs": 115,
    "growth_trend": "+7% this month"
  },
  {
    "main_category": "Fish & Fish Products",
    "subcategory": "Fish",
    "total_verified_suppliers": 980,
    "total_buying_leads_rfqs": 580,
    "growth_trend": "+19% this month"
  },
  {
    "main_category": "Fish & Fish Products",
    "subcategory": "Fish Eggs",
    "total_verified_suppliers": 145,
    "total_buying_leads_rfqs": 82,
    "growth_trend": "+8% this month"
  },
  {
    "main_category": "Horticulture - Flowers, Plants & Related Products",
    "subcategory": "Agapanthus Flower Bulbs",
    "total_verified_suppliers": 45,
    "total_buying_leads_rfqs": 24,
    "growth_trend": "+5% this month"
  },
  {
    "main_category": "Horticulture - Flowers, Plants & Related Products",
    "subcategory": "Aloe Vera",
    "total_verified_suppliers": 520,
    "total_buying_leads_rfqs": 310,
    "growth_trend": "+16% this month"
  },
  {
    "main_category": "Horticulture - Flowers, Plants & Related Products",
    "subcategory": "Aloe Vera Extract",
    "total_verified_suppliers": 380,
    "total_buying_leads_rfqs": 225,
    "growth_trend": "+14% this month"
  },
  {
    "main_category": "Horticulture - Flowers, Plants & Related Products",
    "subcategory": "Amaryllis Lily Flower Bulbs",
    "total_verified_suppliers": 65,
    "total_buying_leads_rfqs": 32,
    "growth_trend": "+6% this month"
  },
  {
    "main_category": "Horticulture - Flowers, Plants & Related Products",
    "subcategory": "Aquatic Plants",
    "total_verified_suppliers": 110,
    "total_buying_leads_rfqs": 58,
    "growth_trend": "+7% this month"
  },
  {
    "main_category": "Horticulture - Flowers, Plants & Related Products",
    "subcategory": "Arisaema Flower Bulbs",
    "total_verified_suppliers": 28,
    "total_buying_leads_rfqs": 14,
    "growth_trend": "+3% this month"
  },
  {
    "main_category": "Horticulture - Flowers, Plants & Related Products",
    "subcategory": "Aromatic Plants",
    "total_verified_suppliers": 290,
    "total_buying_leads_rfqs": 165,
    "growth_trend": "+11% this month"
  },
  {
    "main_category": "Horticulture - Flowers, Plants & Related Products",
    "subcategory": "Artificial Grass Synthetic Turf",
    "total_verified_suppliers": 610,
    "total_buying_leads_rfqs": 380,
    "growth_trend": "+18% this month"
  },
  {
    "main_category": "Horticulture - Flowers, Plants & Related Products",
    "subcategory": "Ashwagandha",
    "total_verified_suppliers": 490,
    "total_buying_leads_rfqs": 310,
    "growth_trend": "+19% this month"
  },
  {
    "main_category": "Horticulture - Flowers, Plants & Related Products",
    "subcategory": "Ashwagandha Extract",
    "total_verified_suppliers": 360,
    "total_buying_leads_rfqs": 230,
    "growth_trend": "+17% this month"
  },
  {
    "main_category": "Livestock, Poultry, Meat & Animal Products",
    "subcategory": "Alfalfa Hay",
    "total_verified_suppliers": 670,
    "total_buying_leads_rfqs": 420,
    "growth_trend": "+17% this month"
  },
  {
    "main_category": "Livestock, Poultry, Meat & Animal Products",
    "subcategory": "Animal & Cattle Feed",
    "total_verified_suppliers": 920,
    "total_buying_leads_rfqs": 580,
    "growth_trend": "+20% this month"
  },
  {
    "main_category": "Livestock, Poultry, Meat & Animal Products",
    "subcategory": "Animal By Products",
    "total_verified_suppliers": 340,
    "total_buying_leads_rfqs": 190,
    "growth_trend": "+10% this month"
  },
  {
    "main_category": "Livestock, Poultry, Meat & Animal Products",
    "subcategory": "Bees By-Product & Wax",
    "total_verified_suppliers": 280,
    "total_buying_leads_rfqs": 160,
    "growth_trend": "+12% this month"
  },
  {
    "main_category": "Livestock, Poultry, Meat & Animal Products",
    "subcategory": "Canned Beef",
    "total_verified_suppliers": 410,
    "total_buying_leads_rfqs": 240,
    "growth_trend": "+11% this month"
  },
  {
    "main_category": "Livestock, Poultry, Meat & Animal Products",
    "subcategory": "Canned Chicken",
    "total_verified_suppliers": 530,
    "total_buying_leads_rfqs": 310,
    "growth_trend": "+13% this month"
  },
  {
    "main_category": "Livestock, Poultry, Meat & Animal Products",
    "subcategory": "Canned Lamb",
    "total_verified_suppliers": 220,
    "total_buying_leads_rfqs": 120,
    "growth_trend": "+8% this month"
  },
  {
    "main_category": "Livestock, Poultry, Meat & Animal Products",
    "subcategory": "Canned Meat",
    "total_verified_suppliers": 610,
    "total_buying_leads_rfqs": 370,
    "growth_trend": "+14% this month"
  },
  {
    "main_category": "Livestock, Poultry, Meat & Animal Products",
    "subcategory": "Canned Mutton",
    "total_verified_suppliers": 260,
    "total_buying_leads_rfqs": 145,
    "growth_trend": "+9% this month"
  },
  {
    "main_category": "Livestock, Poultry, Meat & Animal Products",
    "subcategory": "Canned Pork",
    "total_verified_suppliers": 310,
    "total_buying_leads_rfqs": 175,
    "growth_trend": "+10% this month"
  },
  {
    "main_category": "Processed Food & Beverages Products & By Products",
    "subcategory": "Acacia Honey",
    "total_verified_suppliers": 430,
    "total_buying_leads_rfqs": 260,
    "growth_trend": "+15% this month"
  },
  {
    "main_category": "Processed Food & Beverages Products & By Products",
    "subcategory": "Aerated Drinks",
    "total_verified_suppliers": 740,
    "total_buying_leads_rfqs": 480,
    "growth_trend": "+16% this month"
  },
  {
    "main_category": "Processed Food & Beverages Products & By Products",
    "subcategory": "Agglomerated Instant Coffee",
    "total_verified_suppliers": 390,
    "total_buying_leads_rfqs": 230,
    "growth_trend": "+13% this month"
  },
  {
    "main_category": "Processed Food & Beverages Products & By Products",
    "subcategory": "All Purpose Flour",
    "total_verified_suppliers": 810,
    "total_buying_leads_rfqs": 510,
    "growth_trend": "+18% this month"
  },
  {
    "main_category": "Processed Food & Beverages Products & By Products",
    "subcategory": "Amla Powder",
    "total_verified_suppliers": 310,
    "total_buying_leads_rfqs": 175,
    "growth_trend": "+11% this month"
  },
  {
    "main_category": "Processed Food & Beverages Products & By Products",
    "subcategory": "Apple Cider Vinegar",
    "total_verified_suppliers": 460,
    "total_buying_leads_rfqs": 280,
    "growth_trend": "+14% this month"
  },
  {
    "main_category": "Processed Food & Beverages Products & By Products",
    "subcategory": "Apple Juice",
    "total_verified_suppliers": 520,
    "total_buying_leads_rfqs": 310,
    "growth_trend": "+12% this month"
  },
  {
    "main_category": "Processed Food & Beverages Products & By Products",
    "subcategory": "Apple Powder",
    "total_verified_suppliers": 180,
    "total_buying_leads_rfqs": 95,
    "growth_trend": "+8% this month"
  },
  {
    "main_category": "Processed Food & Beverages Products & By Products",
    "subcategory": "Arabic Gum",
    "total_verified_suppliers": 290,
    "total_buying_leads_rfqs": 170,
    "growth_trend": "+10% this month"
  },
  {
    "main_category": "Processed Food & Beverages Products & By Products",
    "subcategory": "Arabica Coffee",
    "total_verified_suppliers": 880,
    "total_buying_leads_rfqs": 550,
    "growth_trend": "+21% this month"
  },
  {
    "main_category": "Computer Software & Hardware",
    "subcategory": "Accounting Financial & Banking Software",
    "total_verified_suppliers": 180,
    "total_buying_leads_rfqs": 95,
    "growth_trend": "+12% this month"
  },
  {
    "main_category": "Computer Software & Hardware",
    "subcategory": "Anti Virus Software",
    "total_verified_suppliers": 650,
    "total_buying_leads_rfqs": 380,
    "growth_trend": "+19% this month"
  },
  {
    "main_category": "Computer Software & Hardware",
    "subcategory": "CAD CAM Software",
    "total_verified_suppliers": 220,
    "total_buying_leads_rfqs": 110,
    "growth_trend": "+14% this month"
  },
  {
    "main_category": "Computer Software & Hardware",
    "subcategory": "CD Drives",
    "total_verified_suppliers": 85,
    "total_buying_leads_rfqs": 35,
    "growth_trend": "-3% this month"
  },
  {
    "main_category": "Computer Software & Hardware",
    "subcategory": "CD-ROM Writer",
    "total_verified_suppliers": 60,
    "total_buying_leads_rfqs": 25,
    "growth_trend": "-5% this month"
  },
  {
    "main_category": "Computer Software & Hardware",
    "subcategory": "CD-ROMs",
    "total_verified_suppliers": 45,
    "total_buying_leads_rfqs": 18,
    "growth_trend": "-8% this month"
  },
  {
    "main_category": "Computer Software & Hardware",
    "subcategory": "Call Centre Software",
    "total_verified_suppliers": 290,
    "total_buying_leads_rfqs": 160,
    "growth_trend": "+16% this month"
  },
  {
    "main_category": "Computer Software & Hardware",
    "subcategory": "Communication Software",
    "total_verified_suppliers": 420,
    "total_buying_leads_rfqs": 240,
    "growth_trend": "+22% this month"
  },
  {
    "main_category": "Computer Software & Hardware",
    "subcategory": "Computer - Motherboards",
    "total_verified_suppliers": 1250,
    "total_buying_leads_rfqs": 720,
    "growth_trend": "+25% this month"
  },
  {
    "main_category": "Computer Software & Hardware",
    "subcategory": "Computer - RAM & ROM",
    "total_verified_suppliers": 1100,
    "total_buying_leads_rfqs": 650,
    "growth_trend": "+20% this month"
  },
  {
    "main_category": "Electrical Household & Other Goods, Components",
    "subcategory": "Adaptors",
    "total_verified_suppliers": 890,
    "total_buying_leads_rfqs": 480,
    "growth_trend": "+15% this month"
  },
  {
    "main_category": "Electrical Household & Other Goods, Components",
    "subcategory": "Batteries & Chargers",
    "total_verified_suppliers": 1420,
    "total_buying_leads_rfqs": 790,
    "growth_trend": "+24% this month"
  },
  {
    "main_category": "Electrical Household & Other Goods, Components",
    "subcategory": "CVT",
    "total_verified_suppliers": 210,
    "total_buying_leads_rfqs": 115,
    "growth_trend": "+8% this month"
  },
  {
    "main_category": "Electrical Household & Other Goods, Components",
    "subcategory": "Cable Assemblies",
    "total_verified_suppliers": 750,
    "total_buying_leads_rfqs": 410,
    "growth_trend": "+13% this month"
  },
  {
    "main_category": "Electrical Household & Other Goods, Components",
    "subcategory": "Cable Glands & Reels",
    "total_verified_suppliers": 340,
    "total_buying_leads_rfqs": 180,
    "growth_trend": "+10% this month"
  },
  {
    "main_category": "Electrical Household & Other Goods, Components",
    "subcategory": "Capacitors",
    "total_verified_suppliers": 980,
    "total_buying_leads_rfqs": 520,
    "growth_trend": "+17% this month"
  },
  {
    "main_category": "Electrical Household & Other Goods, Components",
    "subcategory": "Coaxial Cables",
    "total_verified_suppliers": 620,
    "total_buying_leads_rfqs": 340,
    "growth_trend": "+11% this month"
  },
  {
    "main_category": "Electrical Household & Other Goods, Components",
    "subcategory": "Coffee & Tea Makers",
    "total_verified_suppliers": 540,
    "total_buying_leads_rfqs": 290,
    "growth_trend": "+9% this month"
  },
  {
    "main_category": "Electrical Household & Other Goods, Components",
    "subcategory": "DC AC Inverters & Converters",
    "total_verified_suppliers": 1350,
    "total_buying_leads_rfqs": 780,
    "growth_trend": "+28% this month"
  },
  {
    "main_category": "Electrical Household & Other Goods, Components",
    "subcategory": "Diesel Generators",
    "total_verified_suppliers": 910,
    "total_buying_leads_rfqs": 510,
    "growth_trend": "+19% this month"
  },
  {
    "main_category": "Electronics & Communications",
    "subcategory": "ATM - Automated Teller Machines",
    "total_verified_suppliers": 140,
    "total_buying_leads_rfqs": 75,
    "growth_trend": "+7% this month"
  },
  {
    "main_category": "Electronics & Communications",
    "subcategory": "Amplifiers",
    "total_verified_suppliers": 780,
    "total_buying_leads_rfqs": 420,
    "growth_trend": "+14% this month"
  },
  {
    "main_category": "Electronics & Communications",
    "subcategory": "Audio & Video Broadcasting Equipments",
    "total_verified_suppliers": 290,
    "total_buying_leads_rfqs": 155,
    "growth_trend": "+12% this month"
  },
  {
    "main_category": "Electronics & Communications",
    "subcategory": "Audio Amplifier & Mixer",
    "total_verified_suppliers": 610,
    "total_buying_leads_rfqs": 330,
    "growth_trend": "+15% this month"
  },
  {
    "main_category": "Electronics & Communications",
    "subcategory": "Audio Cassette Parts",
    "total_verified_suppliers": 30,
    "total_buying_leads_rfqs": 12,
    "growth_trend": "-10% this month"
  },
  {
    "main_category": "Electronics & Communications",
    "subcategory": "Banking Equipments",
    "total_verified_suppliers": 210,
    "total_buying_leads_rfqs": 110,
    "growth_trend": "+9% this month"
  },
  {
    "main_category": "Electronics & Communications",
    "subcategory": "Bluetooth & Related Items",
    "total_verified_suppliers": 1150,
    "total_buying_leads_rfqs": 680,
    "growth_trend": "+23% this month"
  },
  {
    "main_category": "Electronics & Communications",
    "subcategory": "CD Players",
    "total_verified_suppliers": 120,
    "total_buying_leads_rfqs": 50,
    "growth_trend": "-4% this month"
  },
  {
    "main_category": "Electronics & Communications",
    "subcategory": "CDs & Cassettes",
    "total_verified_suppliers": 40,
    "total_buying_leads_rfqs": 15,
    "growth_trend": "-7% this month"
  },
  {
    "main_category": "Electronics & Communications",
    "subcategory": "CDs & DVDs Cases",
    "total_verified_suppliers": 55,
    "total_buying_leads_rfqs": 22,
    "growth_trend": "-6% this month"
  },
  {
    "main_category": "Builders Hardware, Construction Material & Equipment",
    "subcategory": "Aggregates",
    "total_verified_suppliers": 840,
    "total_buying_leads_rfqs": 490,
    "growth_trend": "+12% this month"
  },
  {
    "main_category": "Builders Hardware, Construction Material & Equipment",
    "subcategory": "Angles Frames",
    "total_verified_suppliers": 620,
    "total_buying_leads_rfqs": 310,
    "growth_trend": "+8% this month"
  },
  {
    "main_category": "Builders Hardware, Construction Material & Equipment",
    "subcategory": "Bathroom Accessories",
    "total_verified_suppliers": 520,
    "total_buying_leads_rfqs": 280,
    "growth_trend": "+16% this month"
  },
  {
    "main_category": "Builders Hardware, Construction Material & Equipment",
    "subcategory": "Bathtubs",
    "total_verified_suppliers": 340,
    "total_buying_leads_rfqs": 175,
    "growth_trend": "+9% this month"
  },
  {
    "main_category": "Builders Hardware, Construction Material & Equipment",
    "subcategory": "Blocks Tiles & Slabs",
    "total_verified_suppliers": 1150,
    "total_buying_leads_rfqs": 620,
    "growth_trend": "+19% this month"
  },
  {
    "main_category": "Builders Hardware, Construction Material & Equipment",
    "subcategory": "Bricks",
    "total_verified_suppliers": 980,
    "total_buying_leads_rfqs": 540,
    "growth_trend": "+14% this month"
  },
  {
    "main_category": "Builders Hardware, Construction Material & Equipment",
    "subcategory": "Building Construction Machineries and Equipments",
    "total_verified_suppliers": 210,
    "total_buying_leads_rfqs": 95,
    "growth_trend": "+11% this month"
  },
  {
    "main_category": "Builders Hardware, Construction Material & Equipment",
    "subcategory": "Building Fittings",
    "total_verified_suppliers": 490,
    "total_buying_leads_rfqs": 260,
    "growth_trend": "+7% this month"
  },
  {
    "main_category": "Builders Hardware, Construction Material & Equipment",
    "subcategory": "Buildings Sheds & Garages",
    "total_verified_suppliers": 310,
    "total_buying_leads_rfqs": 160,
    "growth_trend": "+13% this month"
  },
  {
    "main_category": "Builders Hardware, Construction Material & Equipment",
    "subcategory": "Cement",
    "total_verified_suppliers": 1520,
    "total_buying_leads_rfqs": 830,
    "growth_trend": "+22% this month"
  },
  {
    "main_category": "Carpets, Mats, Rugs, Floorings",
    "subcategory": "Acrylic Carpet",
    "total_verified_suppliers": 290,
    "total_buying_leads_rfqs": 140,
    "growth_trend": "+6% this month"
  },
  {
    "main_category": "Carpets, Mats, Rugs, Floorings",
    "subcategory": "Area Rugs",
    "total_verified_suppliers": 580,
    "total_buying_leads_rfqs": 310,
    "growth_trend": "+18% this month"
  },
  {
    "main_category": "Carpets, Mats, Rugs, Floorings",
    "subcategory": "Art Rugs",
    "total_verified_suppliers": 190,
    "total_buying_leads_rfqs": 95,
    "growth_trend": "+15% this month"
  },
  {
    "main_category": "Carpets, Mats, Rugs, Floorings",
    "subcategory": "Artificial Grass Mats",
    "total_verified_suppliers": 460,
    "total_buying_leads_rfqs": 230,
    "growth_trend": "+21% this month"
  },
  {
    "main_category": "Carpets, Mats, Rugs, Floorings",
    "subcategory": "Bath Mats",
    "total_verified_suppliers": 410,
    "total_buying_leads_rfqs": 210,
    "growth_trend": "+10% this month"
  },
  {
    "main_category": "Carpets, Mats, Rugs, Floorings",
    "subcategory": "Bath Rugs",
    "total_verified_suppliers": 360,
    "total_buying_leads_rfqs": 180,
    "growth_trend": "+8% this month"
  },
  {
    "main_category": "Carpets, Mats, Rugs, Floorings",
    "subcategory": "Car Mats",
    "total_verified_suppliers": 480,
    "total_buying_leads_rfqs": 250,
    "growth_trend": "+14% this month"
  },
  {
    "main_category": "Carpets, Mats, Rugs, Floorings",
    "subcategory": "Carpet Tack Strip",
    "total_verified_suppliers": 140,
    "total_buying_leads_rfqs": 70,
    "growth_trend": "+4% this month"
  },
  {
    "main_category": "Carpets, Mats, Rugs, Floorings",
    "subcategory": "Carpet Tiles",
    "total_verified_suppliers": 530,
    "total_buying_leads_rfqs": 290,
    "growth_trend": "+17% this month"
  },
  {
    "main_category": "Carpets, Mats, Rugs, Floorings",
    "subcategory": "Carpets",
    "total_verified_suppliers": 600,
    "total_buying_leads_rfqs": 320,
    "growth_trend": "+12% this month"
  },
  {
    "main_category": "Elevators & Escalators",
    "subcategory": "Elevator Parts",
    "total_verified_suppliers": 185,
    "total_buying_leads_rfqs": 95,
    "growth_trend": "+14% this month"
  },
  {
    "main_category": "Furniture, Interior Decoration & Furnishings",
    "subcategory": "Accent Chairs",
    "total_verified_suppliers": 480,
    "total_buying_leads_rfqs": 260,
    "growth_trend": "+19% this month"
  },
  {
    "main_category": "Furniture, Interior Decoration & Furnishings",
    "subcategory": "Acrylic Podiums",
    "total_verified_suppliers": 95,
    "total_buying_leads_rfqs": 45,
    "growth_trend": "+5% this month"
  },
  {
    "main_category": "Furniture, Interior Decoration & Furnishings",
    "subcategory": "Adjustable Height Tables",
    "total_verified_suppliers": 380,
    "total_buying_leads_rfqs": 210,
    "growth_trend": "+24% this month"
  },
  {
    "main_category": "Furniture, Interior Decoration & Furnishings",
    "subcategory": "Adjustable Racks",
    "total_verified_suppliers": 310,
    "total_buying_leads_rfqs": 160,
    "growth_trend": "+11% this month"
  },
  {
    "main_category": "Furniture, Interior Decoration & Furnishings",
    "subcategory": "Advertising Equipments & Materials",
    "total_verified_suppliers": 260,
    "total_buying_leads_rfqs": 130,
    "growth_trend": "+9% this month"
  },
  {
    "main_category": "Furniture, Interior Decoration & Furnishings",
    "subcategory": "Aluminum Furnitures",
    "total_verified_suppliers": 350,
    "total_buying_leads_rfqs": 175,
    "growth_trend": "+13% this month"
  },
  {
    "main_category": "Furniture, Interior Decoration & Furnishings",
    "subcategory": "Antique Furniture",
    "total_verified_suppliers": 160,
    "total_buying_leads_rfqs": 80,
    "growth_trend": "+7% this month"
  },
  {
    "main_category": "Furniture, Interior Decoration & Furnishings",
    "subcategory": "Antique Furnitures",
    "total_verified_suppliers": 145,
    "total_buying_leads_rfqs": 75,
    "growth_trend": "+6% this month"
  },
  {
    "main_category": "Furniture, Interior Decoration & Furnishings",
    "subcategory": "Armrest Chairs",
    "total_verified_suppliers": 420,
    "total_buying_leads_rfqs": 220,
    "growth_trend": "+15% this month"
  },
  {
    "main_category": "Furniture, Interior Decoration & Furnishings",
    "subcategory": "Auditorium Chairs",
    "total_verified_suppliers": 210,
    "total_buying_leads_rfqs": 105,
    "growth_trend": "+10% this month"
  },
  {
    "main_category": "Glass & Ceramics",
    "subcategory": "Bent Glass",
    "total_verified_suppliers": 190,
    "total_buying_leads_rfqs": 90,
    "growth_trend": "+8% this month"
  },
  {
    "main_category": "Glass & Ceramics",
    "subcategory": "Ceramic Cartridge",
    "total_verified_suppliers": 160,
    "total_buying_leads_rfqs": 85,
    "growth_trend": "+12% this month"
  },
  {
    "main_category": "Glass & Ceramics",
    "subcategory": "Ceramic Coasters",
    "total_verified_suppliers": 220,
    "total_buying_leads_rfqs": 110,
    "growth_trend": "+6% this month"
  },
  {
    "main_category": "Glass & Ceramics",
    "subcategory": "Ceramic Colors",
    "total_verified_suppliers": 175,
    "total_buying_leads_rfqs": 80,
    "growth_trend": "+7% this month"
  },
  {
    "main_category": "Glass & Ceramics",
    "subcategory": "Ceramic Fiber",
    "total_verified_suppliers": 195,
    "total_buying_leads_rfqs": 105,
    "growth_trend": "+16% this month"
  },
  {
    "main_category": "Glass & Ceramics",
    "subcategory": "Ceramic Filters",
    "total_verified_suppliers": 130,
    "total_buying_leads_rfqs": 65,
    "growth_trend": "+14% this month"
  },
  {
    "main_category": "Glass & Ceramics",
    "subcategory": "Ceramic Handicrafts",
    "total_verified_suppliers": 340,
    "total_buying_leads_rfqs": 160,
    "growth_trend": "+11% this month"
  },
  {
    "main_category": "Glass & Ceramics",
    "subcategory": "Ceramic Kitchenware",
    "total_verified_suppliers": 510,
    "total_buying_leads_rfqs": 280,
    "growth_trend": "+20% this month"
  },
  {
    "main_category": "Glass & Ceramics",
    "subcategory": "Ceramic Knobs",
    "total_verified_suppliers": 240,
    "total_buying_leads_rfqs": 115,
    "growth_trend": "+5% this month"
  },
  {
    "main_category": "Glass & Ceramics",
    "subcategory": "Ceramic Lamps",
    "total_verified_suppliers": 270,
    "total_buying_leads_rfqs": 135,
    "growth_trend": "+13% this month"
  },
  {
    "main_category": "Heating, Air Conditioner & Ventilation",
    "subcategory": "Air Conditioner Parts",
    "total_verified_suppliers": 215,
    "total_buying_leads_rfqs": 105,
    "growth_trend": "+18% this month"
  },
  {
    "main_category": "Household & General Merchandise",
    "subcategory": "Air Freshners",
    "total_verified_suppliers": 450,
    "total_buying_leads_rfqs": 240,
    "growth_trend": "+15% this month"
  },
  {
    "main_category": "Household & General Merchandise",
    "subcategory": "Baby Bags",
    "total_verified_suppliers": 390,
    "total_buying_leads_rfqs": 195,
    "growth_trend": "+12% this month"
  },
  {
    "main_category": "Household & General Merchandise",
    "subcategory": "Baby Baskets",
    "total_verified_suppliers": 280,
    "total_buying_leads_rfqs": 130,
    "growth_trend": "+8% this month"
  },
  {
    "main_category": "Household & General Merchandise",
    "subcategory": "Baby Bassinet",
    "total_verified_suppliers": 220,
    "total_buying_leads_rfqs": 115,
    "growth_trend": "+14% this month"
  },
  {
    "main_category": "Household & General Merchandise",
    "subcategory": "Baby Bath Tub",
    "total_verified_suppliers": 260,
    "total_buying_leads_rfqs": 135,
    "growth_trend": "+9% this month"
  },
  {
    "main_category": "Household & General Merchandise",
    "subcategory": "Baby Bathrobes",
    "total_verified_suppliers": 310,
    "total_buying_leads_rfqs": 150,
    "growth_trend": "+11% this month"
  },
  {
    "main_category": "Household & General Merchandise",
    "subcategory": "Baby Bibs",
    "total_verified_suppliers": 430,
    "total_buying_leads_rfqs": 230,
    "growth_trend": "+17% this month"
  },
  {
    "main_category": "Household & General Merchandise",
    "subcategory": "Baby Booties",
    "total_verified_suppliers": 290,
    "total_buying_leads_rfqs": 140,
    "growth_trend": "+7% this month"
  },
  {
    "main_category": "Household & General Merchandise",
    "subcategory": "Baby Bottle Accessories",
    "total_verified_suppliers": 340,
    "total_buying_leads_rfqs": 170,
    "growth_trend": "+16% this month"
  },
  {
    "main_category": "Household & General Merchandise",
    "subcategory": "Baby Bottle Brush",
    "total_verified_suppliers": 280,
    "total_buying_leads_rfqs": 135,
    "growth_trend": "+10% this month"
  },
  {
    "main_category": "Jute - Raw Material, Processed & Related Machinery",
    "subcategory": "Coir Fibers",
    "total_verified_suppliers": 640,
    "total_buying_leads_rfqs": 330,
    "growth_trend": "+14% this month"
  },
  {
    "main_category": "Jute - Raw Material, Processed & Related Machinery",
    "subcategory": "Coir Mat",
    "total_verified_suppliers": 490,
    "total_buying_leads_rfqs": 240,
    "growth_trend": "+11% this month"
  },
  {
    "main_category": "Jute - Raw Material, Processed & Related Machinery",
    "subcategory": "Jute Boards",
    "total_verified_suppliers": 380,
    "total_buying_leads_rfqs": 190,
    "growth_trend": "+13% this month"
  },
  {
    "main_category": "Jute - Raw Material, Processed & Related Machinery",
    "subcategory": "Jute Machinery",
    "total_verified_suppliers": 140,
    "total_buying_leads_rfqs": 65,
    "growth_trend": "+9% this month"
  },
  {
    "main_category": "Jute - Raw Material, Processed & Related Machinery",
    "subcategory": "Jute Machinery Spare Parts",
    "total_verified_suppliers": 115,
    "total_buying_leads_rfqs": 55,
    "growth_trend": "+8% this month"
  },
  {
    "main_category": "Jute - Raw Material, Processed & Related Machinery",
    "subcategory": "Jute Products",
    "total_verified_suppliers": 820,
    "total_buying_leads_rfqs": 450,
    "growth_trend": "+18% this month"
  },
  {
    "main_category": "Jute - Raw Material, Processed & Related Machinery",
    "subcategory": "Jute Yarn & Fabric",
    "total_verified_suppliers": 760,
    "total_buying_leads_rfqs": 410,
    "growth_trend": "+16% this month"
  },
  {
    "main_category": "Jute - Raw Material, Processed & Related Machinery",
    "subcategory": "Other Coir Products",
    "total_verified_suppliers": 370,
    "total_buying_leads_rfqs": 180,
    "growth_trend": "+7% this month"
  },
  {
    "main_category": "Jute - Raw Material, Processed & Related Machinery",
    "subcategory": "Raw Jute",
    "total_verified_suppliers": 920,
    "total_buying_leads_rfqs": 510,
    "growth_trend": "+21% this month"
  },
  {
    "main_category": "Raw wood and wood related products",
    "subcategory": "Anti Termite Wood Products",
    "total_verified_suppliers": 340,
    "total_buying_leads_rfqs": 170,
    "growth_trend": "+10% this month"
  },
  {
    "main_category": "Raw wood and wood related products",
    "subcategory": "Ash Wood",
    "total_verified_suppliers": 580,
    "total_buying_leads_rfqs": 310,
    "growth_trend": "+12% this month"
  },
  {
    "main_category": "Raw wood and wood related products",
    "subcategory": "Bamboo",
    "total_verified_suppliers": 1250,
    "total_buying_leads_rfqs": 690,
    "growth_trend": "+25% this month"
  },
  {
    "main_category": "Raw wood and wood related products",
    "subcategory": "Bamboo Products",
    "total_verified_suppliers": 980,
    "total_buying_leads_rfqs": 520,
    "growth_trend": "+22% this month"
  },
  {
    "main_category": "Raw wood and wood related products",
    "subcategory": "Beach Wood",
    "total_verified_suppliers": 430,
    "total_buying_leads_rfqs": 220,
    "growth_trend": "+8% this month"
  },
  {
    "main_category": "Raw wood and wood related products",
    "subcategory": "Cedar Wood",
    "total_verified_suppliers": 510,
    "total_buying_leads_rfqs": 270,
    "growth_trend": "+15% this month"
  },
  {
    "main_category": "Raw wood and wood related products",
    "subcategory": "Chopsticks",
    "total_verified_suppliers": 390,
    "total_buying_leads_rfqs": 210,
    "growth_trend": "+13% this month"
  },
  {
    "main_category": "Raw wood and wood related products",
    "subcategory": "Cork Wood",
    "total_verified_suppliers": 320,
    "total_buying_leads_rfqs": 160,
    "growth_trend": "+9% this month"
  },
  {
    "main_category": "Raw wood and wood related products",
    "subcategory": "Ebony Wood",
    "total_verified_suppliers": 210,
    "total_buying_leads_rfqs": 95,
    "growth_trend": "+6% this month"
  },
  {
    "main_category": "Raw wood and wood related products",
    "subcategory": "Eucalyptus Wood",
    "total_verified_suppliers": 670,
    "total_buying_leads_rfqs": 360,
    "growth_trend": "+18% this month"
  },
  {
    "main_category": "Chemicals & Allied Products",
    "subcategory": "Acetic Acid",
    "total_verified_suppliers": 780,
    "total_buying_leads_rfqs": 420,
    "growth_trend": "+14% this month"
  },
  {
    "main_category": "Chemicals & Allied Products",
    "subcategory": "Acetic Acid (Vinegar)",
    "total_verified_suppliers": 450,
    "total_buying_leads_rfqs": 240,
    "growth_trend": "+9% this month"
  },
  {
    "main_category": "Chemicals & Allied Products",
    "subcategory": "Acetone",
    "total_verified_suppliers": 890,
    "total_buying_leads_rfqs": 480,
    "growth_trend": "+16% this month"
  },
  {
    "main_category": "Chemicals & Allied Products",
    "subcategory": "Acids",
    "total_verified_suppliers": 1150,
    "total_buying_leads_rfqs": 620,
    "growth_trend": "+18% this month"
  },
  {
    "main_category": "Chemicals & Allied Products",
    "subcategory": "Adhesive Sealants & Lubricants",
    "total_verified_suppliers": 680,
    "total_buying_leads_rfqs": 360,
    "growth_trend": "+12% this month"
  },
  {
    "main_category": "Chemicals & Allied Products",
    "subcategory": "Agricultural Chemicals",
    "total_verified_suppliers": 920,
    "total_buying_leads_rfqs": 510,
    "growth_trend": "+21% this month"
  },
  {
    "main_category": "Chemicals & Allied Products",
    "subcategory": "Aldehyde",
    "total_verified_suppliers": 410,
    "total_buying_leads_rfqs": 210,
    "growth_trend": "+8% this month"
  },
  {
    "main_category": "Chemicals & Allied Products",
    "subcategory": "Alum",
    "total_verified_suppliers": 560,
    "total_buying_leads_rfqs": 290,
    "growth_trend": "+11% this month"
  },
  {
    "main_category": "Chemicals & Allied Products",
    "subcategory": "Aluminum Oxide",
    "total_verified_suppliers": 740,
    "total_buying_leads_rfqs": 390,
    "growth_trend": "+15% this month"
  },
  {
    "main_category": "Chemicals & Allied Products",
    "subcategory": "Aluminum Sulfate",
    "total_verified_suppliers": 630,
    "total_buying_leads_rfqs": 330,
    "growth_trend": "+10% this month"
  },
  {
    "main_category": "Display, Printing & Packaging Products",
    "subcategory": "Acrylic Boxes",
    "total_verified_suppliers": 320,
    "total_buying_leads_rfqs": 160,
    "growth_trend": "+7% this month"
  },
  {
    "main_category": "Display, Printing & Packaging Products",
    "subcategory": "Air Bubble Bags",
    "total_verified_suppliers": 480,
    "total_buying_leads_rfqs": 260,
    "growth_trend": "+13% this month"
  },
  {
    "main_category": "Display, Printing & Packaging Products",
    "subcategory": "Aluminium Containers",
    "total_verified_suppliers": 540,
    "total_buying_leads_rfqs": 290,
    "growth_trend": "+15% this month"
  },
  {
    "main_category": "Display, Printing & Packaging Products",
    "subcategory": "Aluminium Drum & Barrel",
    "total_verified_suppliers": 360,
    "total_buying_leads_rfqs": 190,
    "growth_trend": "+10% this month"
  },
  {
    "main_category": "Display, Printing & Packaging Products",
    "subcategory": "Aluminium Foil Tape",
    "total_verified_suppliers": 420,
    "total_buying_leads_rfqs": 220,
    "growth_trend": "+12% this month"
  },
  {
    "main_category": "Display, Printing & Packaging Products",
    "subcategory": "Aluminum Foil",
    "total_verified_suppliers": 710,
    "total_buying_leads_rfqs": 380,
    "growth_trend": "+19% this month"
  },
  {
    "main_category": "Display, Printing & Packaging Products",
    "subcategory": "BOPP Tape",
    "total_verified_suppliers": 650,
    "total_buying_leads_rfqs": 350,
    "growth_trend": "+17% this month"
  },
  {
    "main_category": "Display, Printing & Packaging Products",
    "subcategory": "Baffle Bags",
    "total_verified_suppliers": 380,
    "total_buying_leads_rfqs": 210,
    "growth_trend": "+14% this month"
  },
  {
    "main_category": "Display, Printing & Packaging Products",
    "subcategory": "Bakery Bags",
    "total_verified_suppliers": 290,
    "total_buying_leads_rfqs": 150,
    "growth_trend": "+8% this month"
  },
  {
    "main_category": "Display, Printing & Packaging Products",
    "subcategory": "Blister Foil",
    "total_verified_suppliers": 440,
    "total_buying_leads_rfqs": 230,
    "growth_trend": "+16% this month"
  },
  {
    "main_category": "Industrial Goods & Supplies",
    "subcategory": "Abrasives",
    "total_verified_suppliers": 580,
    "total_buying_leads_rfqs": 310,
    "growth_trend": "+11% this month"
  },
  {
    "main_category": "Industrial Goods & Supplies",
    "subcategory": "Anchors",
    "total_verified_suppliers": 390,
    "total_buying_leads_rfqs": 190,
    "growth_trend": "+9% this month"
  },
  {
    "main_category": "Industrial Goods & Supplies",
    "subcategory": "Battery Scraps",
    "total_verified_suppliers": 840,
    "total_buying_leads_rfqs": 460,
    "growth_trend": "+22% this month"
  },
  {
    "main_category": "Industrial Goods & Supplies",
    "subcategory": "Bearing",
    "total_verified_suppliers": 760,
    "total_buying_leads_rfqs": 410,
    "growth_trend": "+15% this month"
  },
  {
    "main_category": "Industrial Goods & Supplies",
    "subcategory": "Bolts",
    "total_verified_suppliers": 720,
    "total_buying_leads_rfqs": 390,
    "growth_trend": "+13% this month"
  },
  {
    "main_category": "Industrial Goods & Supplies",
    "subcategory": "Cement Bags",
    "total_verified_suppliers": 490,
    "total_buying_leads_rfqs": 270,
    "growth_trend": "+14% this month"
  },
  {
    "main_category": "Industrial Goods & Supplies",
    "subcategory": "Clamps",
    "total_verified_suppliers": 530,
    "total_buying_leads_rfqs": 280,
    "growth_trend": "+10% this month"
  },
  {
    "main_category": "Industrial Goods & Supplies",
    "subcategory": "Clips",
    "total_verified_suppliers": 360,
    "total_buying_leads_rfqs": 180,
    "growth_trend": "+6% this month"
  },
  {
    "main_category": "Industrial Goods & Supplies",
    "subcategory": "Dies & Mouldings",
    "total_verified_suppliers": 310,
    "total_buying_leads_rfqs": 160,
    "growth_trend": "+12% this month"
  },
  {
    "main_category": "Industrial Goods & Supplies",
    "subcategory": "Fasteners",
    "total_verified_suppliers": 750,
    "total_buying_leads_rfqs": 420,
    "growth_trend": "+16% this month"
  },
  {
    "main_category": "Industrial Machinery & Plants",
    "subcategory": "Automobile Machinery",
    "total_verified_suppliers": 280,
    "total_buying_leads_rfqs": 140,
    "growth_trend": "+12% this month"
  },
  {
    "main_category": "Industrial Machinery & Plants",
    "subcategory": "Bag Machinery",
    "total_verified_suppliers": 210,
    "total_buying_leads_rfqs": 105,
    "growth_trend": "+9% this month"
  },
  {
    "main_category": "Industrial Machinery & Plants",
    "subcategory": "Beverages Machinery",
    "total_verified_suppliers": 260,
    "total_buying_leads_rfqs": 130,
    "growth_trend": "+15% this month"
  },
  {
    "main_category": "Industrial Machinery & Plants",
    "subcategory": "Breweries & Distillery Machinery",
    "total_verified_suppliers": 175,
    "total_buying_leads_rfqs": 85,
    "growth_trend": "+11% this month"
  },
  {
    "main_category": "Industrial Machinery & Plants",
    "subcategory": "CNC Machines & Spare Parts",
    "total_verified_suppliers": 620,
    "total_buying_leads_rfqs": 340,
    "growth_trend": "+24% this month"
  },
  {
    "main_category": "Industrial Machinery & Plants",
    "subcategory": "Ceramic Machine",
    "total_verified_suppliers": 190,
    "total_buying_leads_rfqs": 90,
    "growth_trend": "+8% this month"
  },
  {
    "main_category": "Industrial Machinery & Plants",
    "subcategory": "Charcoal/Briquette Making Machinery",
    "total_verified_suppliers": 230,
    "total_buying_leads_rfqs": 115,
    "growth_trend": "+13% this month"
  },
  {
    "main_category": "Industrial Machinery & Plants",
    "subcategory": "Cigarette Making Machine/Tobacco Processing Machine",
    "total_verified_suppliers": 85,
    "total_buying_leads_rfqs": 40,
    "growth_trend": "+4% this month"
  },
  {
    "main_category": "Industrial Machinery & Plants",
    "subcategory": "Coir Machinery",
    "total_verified_suppliers": 140,
    "total_buying_leads_rfqs": 65,
    "growth_trend": "+7% this month"
  },
  {
    "main_category": "Industrial Machinery & Plants",
    "subcategory": "Dairy & Poultry Equipment",
    "total_verified_suppliers": 340,
    "total_buying_leads_rfqs": 170,
    "growth_trend": "+17% this month"
  },
  {
    "main_category": "Marine Equipment & Machinery",
    "subcategory": "Boats & Vessels",
    "total_verified_suppliers": 110,
    "total_buying_leads_rfqs": 55,
    "growth_trend": "+8% this month"
  },
  {
    "main_category": "Marine Equipment & Machinery",
    "subcategory": "Marine Chemicals",
    "total_verified_suppliers": 290,
    "total_buying_leads_rfqs": 145,
    "growth_trend": "+11% this month"
  },
  {
    "main_category": "Marine Equipment & Machinery",
    "subcategory": "Marine Engines",
    "total_verified_suppliers": 165,
    "total_buying_leads_rfqs": 80,
    "growth_trend": "+14% this month"
  },
  {
    "main_category": "Marine Equipment & Machinery",
    "subcategory": "Marine Equipments & Spare Parts",
    "total_verified_suppliers": 320,
    "total_buying_leads_rfqs": 160,
    "growth_trend": "+12% this month"
  },
  {
    "main_category": "Marine Equipment & Machinery",
    "subcategory": "Marine Oil",
    "total_verified_suppliers": 480,
    "total_buying_leads_rfqs": 250,
    "growth_trend": "+16% this month"
  },
  {
    "main_category": "Marine Equipment & Machinery",
    "subcategory": "Marine Propellers",
    "total_verified_suppliers": 95,
    "total_buying_leads_rfqs": 45,
    "growth_trend": "+9% this month"
  },
  {
    "main_category": "Marine Equipment & Machinery",
    "subcategory": "Marine Safety Products",
    "total_verified_suppliers": 270,
    "total_buying_leads_rfqs": 135,
    "growth_trend": "+10% this month"
  },
  {
    "main_category": "Marine Equipment & Machinery",
    "subcategory": "Marine Valves",
    "total_verified_suppliers": 310,
    "total_buying_leads_rfqs": 155,
    "growth_trend": "+13% this month"
  },
  {
    "main_category": "Marine Equipment & Machinery",
    "subcategory": "Nautical Items",
    "total_verified_suppliers": 130,
    "total_buying_leads_rfqs": 60,
    "growth_trend": "+5% this month"
  },
  {
    "main_category": "Marine Equipment & Machinery",
    "subcategory": "Shipping Machinery Equipment & Spare Parts",
    "total_verified_suppliers": 240,
    "total_buying_leads_rfqs": 120,
    "growth_trend": "+15% this month"
  },
  {
    "main_category": "Metal & Metal Products",
    "subcategory": "Aluminium Alloy",
    "total_verified_suppliers": 1120,
    "total_buying_leads_rfqs": 610,
    "growth_trend": "+19% this month"
  },
  {
    "main_category": "Metal & Metal Products",
    "subcategory": "Aluminium Ash",
    "total_verified_suppliers": 380,
    "total_buying_leads_rfqs": 190,
    "growth_trend": "+7% this month"
  },
  {
    "main_category": "Metal & Metal Products",
    "subcategory": "Aluminium Balls",
    "total_verified_suppliers": 260,
    "total_buying_leads_rfqs": 130,
    "growth_trend": "+9% this month"
  },
  {
    "main_category": "Metal & Metal Products",
    "subcategory": "Aluminium Billets",
    "total_verified_suppliers": 980,
    "total_buying_leads_rfqs": 530,
    "growth_trend": "+22% this month"
  },
  {
    "main_category": "Metal & Metal Products",
    "subcategory": "Aluminium Boring Scrap",
    "total_verified_suppliers": 670,
    "total_buying_leads_rfqs": 360,
    "growth_trend": "+14% this month"
  },
  {
    "main_category": "Metal & Metal Products",
    "subcategory": "Aluminium Bronze Scrap",
    "total_verified_suppliers": 520,
    "total_buying_leads_rfqs": 280,
    "growth_trend": "+12% this month"
  },
  {
    "main_category": "Metal & Metal Products",
    "subcategory": "Aluminium Cable Scrap",
    "total_verified_suppliers": 1180,
    "total_buying_leads_rfqs": 640,
    "growth_trend": "+25% this month"
  },
  {
    "main_category": "Metal & Metal Products",
    "subcategory": "Aluminium Can Scrap",
    "total_verified_suppliers": 1350,
    "total_buying_leads_rfqs": 740,
    "growth_trend": "+28% this month"
  },
  {
    "main_category": "Metal & Metal Products",
    "subcategory": "Aluminium Casting Scrap",
    "total_verified_suppliers": 890,
    "total_buying_leads_rfqs": 470,
    "growth_trend": "+17% this month"
  },
  {
    "main_category": "Metal & Metal Products",
    "subcategory": "Aluminium Coil Scrap",
    "total_verified_suppliers": 760,
    "total_buying_leads_rfqs": 410,
    "growth_trend": "+15% this month"
  },
  {
    "main_category": "Metallic Elements",
    "subcategory": "Mercury",
    "total_verified_suppliers": 65,
    "total_buying_leads_rfqs": 30,
    "growth_trend": "+5% this month"
  },
  {
    "main_category": "Mining & Metallurgy",
    "subcategory": "Antimony Ore",
    "total_verified_suppliers": 340,
    "total_buying_leads_rfqs": 170,
    "growth_trend": "+11% this month"
  },
  {
    "main_category": "Mining & Metallurgy",
    "subcategory": "Asbestos",
    "total_verified_suppliers": 120,
    "total_buying_leads_rfqs": 50,
    "growth_trend": "-4% this month"
  },
  {
    "main_category": "Mining & Metallurgy",
    "subcategory": "Barite Ore",
    "total_verified_suppliers": 580,
    "total_buying_leads_rfqs": 310,
    "growth_trend": "+14% this month"
  },
  {
    "main_category": "Mining & Metallurgy",
    "subcategory": "Bauxite & Aluminium Ore",
    "total_verified_suppliers": 1280,
    "total_buying_leads_rfqs": 690,
    "growth_trend": "+23% this month"
  },
  {
    "main_category": "Mining & Metallurgy",
    "subcategory": "Bentonite",
    "total_verified_suppliers": 740,
    "total_buying_leads_rfqs": 390,
    "growth_trend": "+13% this month"
  },
  {
    "main_category": "Mining & Metallurgy",
    "subcategory": "Chrome Ore",
    "total_verified_suppliers": 1450,
    "total_buying_leads_rfqs": 780,
    "growth_trend": "+26% this month"
  },
  {
    "main_category": "Mining & Metallurgy",
    "subcategory": "Clay",
    "total_verified_suppliers": 490,
    "total_buying_leads_rfqs": 250,
    "growth_trend": "+8% this month"
  },
  {
    "main_category": "Mining & Metallurgy",
    "subcategory": "Coltan Tantalite Ore",
    "total_verified_suppliers": 410,
    "total_buying_leads_rfqs": 220,
    "growth_trend": "+20% this month"
  },
  {
    "main_category": "Mining & Metallurgy",
    "subcategory": "Copper Ore",
    "total_verified_suppliers": 1850,
    "total_buying_leads_rfqs": 1020,
    "growth_trend": "+31% this month"
  },
  {
    "main_category": "Mining & Metallurgy",
    "subcategory": "Dolomite",
    "total_verified_suppliers": 620,
    "total_buying_leads_rfqs": 330,
    "growth_trend": "+10% this month"
  },
  {
    "main_category": "Non Metallic Elements",
    "subcategory": "Silicon",
    "total_verified_suppliers": 980,
    "total_buying_leads_rfqs": 530,
    "growth_trend": "+24% this month"
  },
  {
    "main_category": "Non Metallic Elements",
    "subcategory": "Silicon Plates",
    "total_verified_suppliers": 420,
    "total_buying_leads_rfqs": 220,
    "growth_trend": "+15% this month"
  },
  {
    "main_category": "Non Metallic Elements",
    "subcategory": "Silicon Sealants",
    "total_verified_suppliers": 680,
    "total_buying_leads_rfqs": 360,
    "growth_trend": "+12% this month"
  },
  {
    "main_category": "Non Metallic Elements",
    "subcategory": "Silicon Sheets",
    "total_verified_suppliers": 390,
    "total_buying_leads_rfqs": 200,
    "growth_trend": "+14% this month"
  },
  {
    "main_category": "Non Metallic Elements",
    "subcategory": "Silicon Tubes",
    "total_verified_suppliers": 340,
    "total_buying_leads_rfqs": 175,
    "growth_trend": "+9% this month"
  },
  {
    "main_category": "Non Metallic Elements",
    "subcategory": "Silicon Wafer",
    "total_verified_suppliers": 540,
    "total_buying_leads_rfqs": 290,
    "growth_trend": "+28% this month"
  },
  {
    "main_category": "Non Metallic Elements",
    "subcategory": "Sulphur",
    "total_verified_suppliers": 1420,
    "total_buying_leads_rfqs": 760,
    "growth_trend": "+21% this month"
  },
  {
    "main_category": "Paper & Paper Products",
    "subcategory": "ATM Paper Rolls",
    "total_verified_suppliers": 450,
    "total_buying_leads_rfqs": 240,
    "growth_trend": "+11% this month"
  },
  {
    "main_category": "Paper & Paper Products",
    "subcategory": "Absorbent Paper",
    "total_verified_suppliers": 320,
    "total_buying_leads_rfqs": 165,
    "growth_trend": "+8% this month"
  },
  {
    "main_category": "Paper & Paper Products",
    "subcategory": "Adhesive Paper",
    "total_verified_suppliers": 480,
    "total_buying_leads_rfqs": 250,
    "growth_trend": "+13% this month"
  },
  {
    "main_category": "Paper & Paper Products",
    "subcategory": "Air Filter Paper",
    "total_verified_suppliers": 370,
    "total_buying_leads_rfqs": 190,
    "growth_trend": "+15% this month"
  },
  {
    "main_category": "Paper & Paper Products",
    "subcategory": "Anti Rust Paper",
    "total_verified_suppliers": 260,
    "total_buying_leads_rfqs": 130,
    "growth_trend": "+7% this month"
  },
  {
    "main_category": "Paper & Paper Products",
    "subcategory": "Art Paper",
    "total_verified_suppliers": 540,
    "total_buying_leads_rfqs": 290,
    "growth_trend": "+14% this month"
  },
  {
    "main_category": "Paper & Paper Products",
    "subcategory": "Backing Paper",
    "total_verified_suppliers": 310,
    "total_buying_leads_rfqs": 155,
    "growth_trend": "+9% this month"
  },
  {
    "main_category": "Paper & Paper Products",
    "subcategory": "Billing Paper Rolls",
    "total_verified_suppliers": 490,
    "total_buying_leads_rfqs": 260,
    "growth_trend": "+12% this month"
  },
  {
    "main_category": "Paper & Paper Products",
    "subcategory": "Bituminised Waterproof Paper",
    "total_verified_suppliers": 280,
    "total_buying_leads_rfqs": 140,
    "growth_trend": "+10% this month"
  },
  {
    "main_category": "Paper & Paper Products",
    "subcategory": "Bleached Paper",
    "total_verified_suppliers": 610,
    "total_buying_leads_rfqs": 320,
    "growth_trend": "+16% this month"
  },
  {
    "main_category": "Petroleum, Oil & Related Products",
    "subcategory": "A1 Jet Fuel",
    "total_verified_suppliers": 1650,
    "total_buying_leads_rfqs": 920,
    "growth_trend": "+33% this month"
  },
  {
    "main_category": "Petroleum, Oil & Related Products",
    "subcategory": "Asphalt",
    "total_verified_suppliers": 1150,
    "total_buying_leads_rfqs": 620,
    "growth_trend": "+19% this month"
  },
  {
    "main_category": "Petroleum, Oil & Related Products",
    "subcategory": "Automotive Diesel",
    "total_verified_suppliers": 1980,
    "total_buying_leads_rfqs": 1120,
    "growth_trend": "+35% this month"
  },
  {
    "main_category": "Petroleum, Oil & Related Products",
    "subcategory": "Automotive Diesel EN590",
    "total_verified_suppliers": 2150,
    "total_buying_leads_rfqs": 1190,
    "growth_trend": "+38% this month"
  },
  {
    "main_category": "Petroleum, Oil & Related Products",
    "subcategory": "Aviation Fuel Oil",
    "total_verified_suppliers": 1420,
    "total_buying_leads_rfqs": 790,
    "growth_trend": "+29% this month"
  },
  {
    "main_category": "Petroleum, Oil & Related Products",
    "subcategory": "Base Oil",
    "total_verified_suppliers": 1380,
    "total_buying_leads_rfqs": 750,
    "growth_trend": "+24% this month"
  },
  {
    "main_category": "Petroleum, Oil & Related Products",
    "subcategory": "Biodiesel",
    "total_verified_suppliers": 920,
    "total_buying_leads_rfqs": 510,
    "growth_trend": "+27% this month"
  },
  {
    "main_category": "Petroleum, Oil & Related Products",
    "subcategory": "Biodiesel EN590",
    "total_verified_suppliers": 860,
    "total_buying_leads_rfqs": 470,
    "growth_trend": "+26% this month"
  },
  {
    "main_category": "Petroleum, Oil & Related Products",
    "subcategory": "Bitumen",
    "total_verified_suppliers": 1540,
    "total_buying_leads_rfqs": 840,
    "growth_trend": "+21% this month"
  },
  {
    "main_category": "Petroleum, Oil & Related Products",
    "subcategory": "Bitumen Asphalt",
    "total_verified_suppliers": 1280,
    "total_buying_leads_rfqs": 690,
    "growth_trend": "+18% this month"
  },
  {
    "main_category": "Plastic Products",
    "subcategory": "Bio-Degradable Plastic Product",
    "total_verified_suppliers": 620,
    "total_buying_leads_rfqs": 340,
    "growth_trend": "+29% this month"
  },
  {
    "main_category": "Plastic Products",
    "subcategory": "Injection Moulded Products",
    "total_verified_suppliers": 740,
    "total_buying_leads_rfqs": 410,
    "growth_trend": "+16% this month"
  },
  {
    "main_category": "Plastic Products",
    "subcategory": "Plastic Items",
    "total_verified_suppliers": 680,
    "total_buying_leads_rfqs": 370,
    "growth_trend": "+12% this month"
  },
  {
    "main_category": "Plastic Products",
    "subcategory": "Plastic Moulds",
    "total_verified_suppliers": 410,
    "total_buying_leads_rfqs": 220,
    "growth_trend": "+14% this month"
  },
  {
    "main_category": "Plastic Products",
    "subcategory": "Plastic Raw Materials",
    "total_verified_suppliers": 1180,
    "total_buying_leads_rfqs": 650,
    "growth_trend": "+22% this month"
  },
  {
    "main_category": "Plastic Products",
    "subcategory": "Plastic Scrap",
    "total_verified_suppliers": 950,
    "total_buying_leads_rfqs": 520,
    "growth_trend": "+19% this month"
  },
  {
    "main_category": "Plastic Products",
    "subcategory": "Plastic Sheets Laminates",
    "total_verified_suppliers": 560,
    "total_buying_leads_rfqs": 300,
    "growth_trend": "+13% this month"
  },
  {
    "main_category": "Plastic Products",
    "subcategory": "Recycled Plastic",
    "total_verified_suppliers": 890,
    "total_buying_leads_rfqs": 490,
    "growth_trend": "+26% this month"
  },
  {
    "main_category": "Power Plants",
    "subcategory": "Power Plant Spares",
    "total_verified_suppliers": 160,
    "total_buying_leads_rfqs": 80,
    "growth_trend": "+11% this month"
  },
  {
    "main_category": "Refrigeration, Cold Storage",
    "subcategory": "Compressors",
    "total_verified_suppliers": 580,
    "total_buying_leads_rfqs": 310,
    "growth_trend": "+17% this month"
  },
  {
    "main_category": "Refrigeration, Cold Storage",
    "subcategory": "Refrigerator Tubes",
    "total_verified_suppliers": 320,
    "total_buying_leads_rfqs": 165,
    "growth_trend": "+10% this month"
  },
  {
    "main_category": "Rubber & Related Items",
    "subcategory": "Raw Rubber",
    "total_verified_suppliers": 780,
    "total_buying_leads_rfqs": 420,
    "growth_trend": "+16% this month"
  },
  {
    "main_category": "Rubber & Related Items",
    "subcategory": "Rubber Items",
    "total_verified_suppliers": 640,
    "total_buying_leads_rfqs": 350,
    "growth_trend": "+12% this month"
  },
  {
    "main_category": "Rubber & Related Items",
    "subcategory": "Rubber Machinery",
    "total_verified_suppliers": 190,
    "total_buying_leads_rfqs": 95,
    "growth_trend": "+8% this month"
  },
  {
    "main_category": "Rubber & Related Items",
    "subcategory": "Rubber Scrap",
    "total_verified_suppliers": 710,
    "total_buying_leads_rfqs": 380,
    "growth_trend": "+19% this month"
  },
  {
    "main_category": "Rubber & Related Items",
    "subcategory": "Synthetic Rubber",
    "total_verified_suppliers": 860,
    "total_buying_leads_rfqs": 460,
    "growth_trend": "+18% this month"
  },
  {
    "main_category": "Tools & Instruments",
    "subcategory": "Axe",
    "total_verified_suppliers": 210,
    "total_buying_leads_rfqs": 105,
    "growth_trend": "+7% this month"
  },
  {
    "main_category": "Tools & Instruments",
    "subcategory": "Dutch Hoe",
    "total_verified_suppliers": 140,
    "total_buying_leads_rfqs": 70,
    "growth_trend": "+5% this month"
  },
  {
    "main_category": "Tools & Instruments",
    "subcategory": "Farmer Tools",
    "total_verified_suppliers": 320,
    "total_buying_leads_rfqs": 165,
    "growth_trend": "+14% this month"
  },
  {
    "main_category": "Tools & Instruments",
    "subcategory": "Fork Jembe",
    "total_verified_suppliers": 160,
    "total_buying_leads_rfqs": 80,
    "growth_trend": "+6% this month"
  },
  {
    "main_category": "Tools & Instruments",
    "subcategory": "Garden Hose",
    "total_verified_suppliers": 350,
    "total_buying_leads_rfqs": 180,
    "growth_trend": "+12% this month"
  },
  {
    "main_category": "Tools & Instruments",
    "subcategory": "Garden Tools",
    "total_verified_suppliers": 340,
    "total_buying_leads_rfqs": 175,
    "growth_trend": "+13% this month"
  },
  {
    "main_category": "Tools & Instruments",
    "subcategory": "Hand Trowel",
    "total_verified_suppliers": 180,
    "total_buying_leads_rfqs": 90,
    "growth_trend": "+8% this month"
  },
  {
    "main_category": "Tools & Instruments",
    "subcategory": "Hoe",
    "total_verified_suppliers": 220,
    "total_buying_leads_rfqs": 110,
    "growth_trend": "+9% this month"
  },
  {
    "main_category": "Tools & Instruments",
    "subcategory": "Knapsack Sprayer",
    "total_verified_suppliers": 290,
    "total_buying_leads_rfqs": 150,
    "growth_trend": "+16% this month"
  },
  {
    "main_category": "Tools & Instruments",
    "subcategory": "Lawn Mower",
    "total_verified_suppliers": 250,
    "total_buying_leads_rfqs": 125,
    "growth_trend": "+11% this month"
  },
  {
    "main_category": "Transportation - Air, Rail, Auto Components",
    "subcategory": "Aeroplane Models",
    "total_verified_suppliers": 90,
    "total_buying_leads_rfqs": 40,
    "growth_trend": "+4% this month"
  },
  {
    "main_category": "Transportation - Air, Rail, Auto Components",
    "subcategory": "Aerospace - Commercial & Military",
    "total_verified_suppliers": 75,
    "total_buying_leads_rfqs": 35,
    "growth_trend": "+8% this month"
  },
  {
    "main_category": "Transportation - Air, Rail, Auto Components",
    "subcategory": "Aircraft",
    "total_verified_suppliers": 50,
    "total_buying_leads_rfqs": 25,
    "growth_trend": "+6% this month"
  },
  {
    "main_category": "Transportation - Air, Rail, Auto Components",
    "subcategory": "Aircraft & Aerospace",
    "total_verified_suppliers": 65,
    "total_buying_leads_rfqs": 30,
    "growth_trend": "+7% this month"
  },
  {
    "main_category": "Transportation - Air, Rail, Auto Components",
    "subcategory": "Aircraft Engines & Spares",
    "total_verified_suppliers": 85,
    "total_buying_leads_rfqs": 40,
    "growth_trend": "+12% this month"
  },
  {
    "main_category": "Transportation - Air, Rail, Auto Components",
    "subcategory": "Ambulances Special Purpose Vehicles",
    "total_verified_suppliers": 110,
    "total_buying_leads_rfqs": 55,
    "growth_trend": "+9% this month"
  },
  {
    "main_category": "Transportation - Air, Rail, Auto Components",
    "subcategory": "Auto Rickshaw & Spare Parts",
    "total_verified_suppliers": 340,
    "total_buying_leads_rfqs": 180,
    "growth_trend": "+14% this month"
  },
  {
    "main_category": "Transportation - Air, Rail, Auto Components",
    "subcategory": "Automobile Body Parts",
    "total_verified_suppliers": 680,
    "total_buying_leads_rfqs": 370,
    "growth_trend": "+19% this month"
  },
  {
    "main_category": "Transportation - Air, Rail, Auto Components",
    "subcategory": "Automobile Bolts Nuts Springs & Bearings",
    "total_verified_suppliers": 610,
    "total_buying_leads_rfqs": 330,
    "growth_trend": "+15% this month"
  },
  {
    "main_category": "Transportation - Air, Rail, Auto Components",
    "subcategory": "Automobile Brakes & Spare Parts",
    "total_verified_suppliers": 540,
    "total_buying_leads_rfqs": 290,
    "growth_trend": "+17% this month"
  },
  {
    "main_category": "Fuel & Energy Resources",
    "subcategory": "Activated Carbon from Charcoal",
    "total_verified_suppliers": 412,
    "total_buying_leads_rfqs": 238,
    "growth_trend": "+12.4% this month"
  },
  {
    "main_category": "Fuel & Energy Resources",
    "subcategory": "Activated Charcoal",
    "total_verified_suppliers": 528,
    "total_buying_leads_rfqs": 310,
    "growth_trend": "+15.1% this month"
  },
  {
    "main_category": "Fuel & Energy Resources",
    "subcategory": "Agricultural Diesel",
    "total_verified_suppliers": 680,
    "total_buying_leads_rfqs": 425,
    "growth_trend": "+18.3% this month"
  },
  {
    "main_category": "Fuel & Energy Resources",
    "subcategory": "Anthracite Coal",
    "total_verified_suppliers": 1140,
    "total_buying_leads_rfqs": 690,
    "growth_trend": "+22.7% this month"
  },
  {
    "main_category": "Fuel & Energy Resources",
    "subcategory": "Automotive Diesel Fuel",
    "total_verified_suppliers": 1650,
    "total_buying_leads_rfqs": 915,
    "growth_trend": "+26.8% this month"
  },
  {
    "main_category": "Fuel & Energy Resources",
    "subcategory": "B100 Biodiesel",
    "total_verified_suppliers": 395,
    "total_buying_leads_rfqs": 240,
    "growth_trend": "+19.5% this month"
  },
  {
    "main_category": "Fuel & Energy Resources",
    "subcategory": "BBQ Charcoal",
    "total_verified_suppliers": 485,
    "total_buying_leads_rfqs": 275,
    "growth_trend": "+8.2% this month"
  },
  {
    "main_category": "Fuel & Energy Resources",
    "subcategory": "BS IV Diesel",
    "total_verified_suppliers": 720,
    "total_buying_leads_rfqs": 380,
    "growth_trend": "+5.4% this month"
  },
  {
    "main_category": "Fuel & Energy Resources",
    "subcategory": "BS VI Diesel",
    "total_verified_suppliers": 1420,
    "total_buying_leads_rfqs": 840,
    "growth_trend": "+31.2% this month"
  },
  {
    "main_category": "Fuel & Energy Resources",
    "subcategory": "Bamboo Charcoal",
    "total_verified_suppliers": 365,
    "total_buying_leads_rfqs": 195,
    "growth_trend": "+11.0% this month"
  },
  {
    "main_category": "Hotel & Restaurant - Equipments & Products",
    "subcategory": "Catering Equipments",
    "total_verified_suppliers": 285,
    "total_buying_leads_rfqs": 148,
    "growth_trend": "+14.3% this month"
  },
  {
    "main_category": "Information Databases",
    "subcategory": "Venture Capital Directories",
    "total_verified_suppliers": 42,
    "total_buying_leads_rfqs": 28,
    "growth_trend": "+7.5% this month"
  },
  {
    "main_category": "Medical & HealthCare",
    "subcategory": "1 Ply Face Mask",
    "total_verified_suppliers": 180,
    "total_buying_leads_rfqs": 95,
    "growth_trend": "+3.2% this month"
  },
  {
    "main_category": "Medical & HealthCare",
    "subcategory": "2 Ply Face Mask",
    "total_verified_suppliers": 240,
    "total_buying_leads_rfqs": 130,
    "growth_trend": "+4.8% this month"
  },
  {
    "main_category": "Medical & HealthCare",
    "subcategory": "3 Ply Face Mask",
    "total_verified_suppliers": 790,
    "total_buying_leads_rfqs": 460,
    "growth_trend": "+17.6% this month"
  },
  {
    "main_category": "Medical & HealthCare",
    "subcategory": "4 Ply Face Mask",
    "total_verified_suppliers": 360,
    "total_buying_leads_rfqs": 210,
    "growth_trend": "+12.1% this month"
  },
  {
    "main_category": "Medical & HealthCare",
    "subcategory": "5 Ply Face Mask",
    "total_verified_suppliers": 510,
    "total_buying_leads_rfqs": 325,
    "growth_trend": "+16.4% this month"
  },
  {
    "main_category": "Medical & HealthCare",
    "subcategory": "Acupuncture Products",
    "total_verified_suppliers": 88,
    "total_buying_leads_rfqs": 45,
    "growth_trend": "+9.0% this month"
  },
  {
    "main_category": "Medical & HealthCare",
    "subcategory": "Anti Virus Face Mask",
    "total_verified_suppliers": 640,
    "total_buying_leads_rfqs": 390,
    "growth_trend": "+21.3% this month"
  },
  {
    "main_category": "Medical & HealthCare",
    "subcategory": "Arm Pads",
    "total_verified_suppliers": 115,
    "total_buying_leads_rfqs": 58,
    "growth_trend": "+6.2% this month"
  },
  {
    "main_category": "Medical & HealthCare",
    "subcategory": "Aromatherapy Products",
    "total_verified_suppliers": 195,
    "total_buying_leads_rfqs": 112,
    "growth_trend": "+13.7% this month"
  },
  {
    "main_category": "Medical & HealthCare",
    "subcategory": "Autoclaves",
    "total_verified_suppliers": 210,
    "total_buying_leads_rfqs": 125,
    "growth_trend": "+18.9% this month"
  },
  {
    "main_category": "Office Equipment, Stationery & Supplies",
    "subcategory": "Paper Shredder Paper Trimmers",
    "total_verified_suppliers": 110,
    "total_buying_leads_rfqs": 62,
    "growth_trend": "+5.9% this month"
  },
  {
    "main_category": "Office Equipment, Stationery & Supplies",
    "subcategory": "Stationery",
    "total_verified_suppliers": 310,
    "total_buying_leads_rfqs": 165,
    "growth_trend": "+10.4% this month"
  },
  {
    "main_category": "Pollution Control Equipments",
    "subcategory": "Air Filters",
    "total_verified_suppliers": 275,
    "total_buying_leads_rfqs": 155,
    "growth_trend": "+20.1% this month"
  },
  {
    "main_category": "Pollution Control Equipments",
    "subcategory": "Air Fresheners",
    "total_verified_suppliers": 160,
    "total_buying_leads_rfqs": 85,
    "growth_trend": "+8.7% this month"
  },
  {
    "main_category": "Safety & Security Equipment",
    "subcategory": "Army & Police Equipment",
    "total_verified_suppliers": 340,
    "total_buying_leads_rfqs": 190,
    "growth_trend": "+14.8% this month"
  },
  {
    "main_category": "Safety & Security Equipment",
    "subcategory": "CCTV & Accessories",
    "total_verified_suppliers": 820,
    "total_buying_leads_rfqs": 475,
    "growth_trend": "+24.6% this month"
  },
  {
    "main_category": "Safety & Security Equipment",
    "subcategory": "Fire Extinguishers & Products",
    "total_verified_suppliers": 560,
    "total_buying_leads_rfqs": 340,
    "growth_trend": "+16.2% this month"
  },
  {
    "main_category": "Safety & Security Equipment",
    "subcategory": "Safes & Lockers",
    "total_verified_suppliers": 190,
    "total_buying_leads_rfqs": 105,
    "growth_trend": "+11.5% this month"
  },
  {
    "main_category": "Safety & Security Equipment",
    "subcategory": "Surveillance Equipments",
    "total_verified_suppliers": 740,
    "total_buying_leads_rfqs": 430,
    "growth_trend": "+23.1% this month"
  },
  {
    "main_category": "Arts & Antiques",
    "subcategory": "Old Coin",
    "total_verified_suppliers": 85,
    "total_buying_leads_rfqs": 48,
    "growth_trend": "+6.8% this month"
  },
  {
    "main_category": "Books, Magazines, Music & Entertainment",
    "subcategory": "Accordion",
    "total_verified_suppliers": 64,
    "total_buying_leads_rfqs": 32,
    "growth_trend": "+5.1% this month"
  },
  {
    "main_category": "Books, Magazines, Music & Entertainment",
    "subcategory": "Acoustic Guitar",
    "total_verified_suppliers": 320,
    "total_buying_leads_rfqs": 185,
    "growth_trend": "+14.2% this month"
  },
  {
    "main_category": "Books, Magazines, Music & Entertainment",
    "subcategory": "Books, Textbooks & Magazines",
    "total_verified_suppliers": 480,
    "total_buying_leads_rfqs": 260,
    "growth_trend": "+11.8% this month"
  },
  {
    "main_category": "Books, Magazines, Music & Entertainment",
    "subcategory": "Clarinet",
    "total_verified_suppliers": 78,
    "total_buying_leads_rfqs": 42,
    "growth_trend": "+7.0% this month"
  },
  {
    "main_category": "Books, Magazines, Music & Entertainment",
    "subcategory": "Dholak",
    "total_verified_suppliers": 95,
    "total_buying_leads_rfqs": 52,
    "growth_trend": "+8.3% this month"
  },
  {
    "main_category": "Books, Magazines, Music & Entertainment",
    "subcategory": "Drum",
    "total_verified_suppliers": 245,
    "total_buying_leads_rfqs": 130,
    "growth_trend": "+12.6% this month"
  },
  {
    "main_category": "Books, Magazines, Music & Entertainment",
    "subcategory": "Educational Material & Equipments",
    "total_verified_suppliers": 510,
    "total_buying_leads_rfqs": 295,
    "growth_trend": "+16.5% this month"
  },
  {
    "main_category": "Books, Magazines, Music & Entertainment",
    "subcategory": "Electric Guitar",
    "total_verified_suppliers": 380,
    "total_buying_leads_rfqs": 215,
    "growth_trend": "+15.4% this month"
  },
  {
    "main_category": "Books, Magazines, Music & Entertainment",
    "subcategory": "Flute",
    "total_verified_suppliers": 110,
    "total_buying_leads_rfqs": 60,
    "growth_trend": "+6.2% this month"
  },
  {
    "main_category": "Books, Magazines, Music & Entertainment",
    "subcategory": "Harmonica",
    "total_verified_suppliers": 85,
    "total_buying_leads_rfqs": 45,
    "growth_trend": "+4.9% this month"
  },
  {
    "main_category": "Cosmetics, Toiletries & Hygiene Products",
    "subcategory": "Aftershave Lotions",
    "total_verified_suppliers": 340,
    "total_buying_leads_rfqs": 195,
    "growth_trend": "+10.5% this month"
  },
  {
    "main_category": "Cosmetics, Toiletries & Hygiene Products",
    "subcategory": "Agarwood Oil (Oud Oil)",
    "total_verified_suppliers": 410,
    "total_buying_leads_rfqs": 280,
    "growth_trend": "+24.3% this month"
  },
  {
    "main_category": "Cosmetics, Toiletries & Hygiene Products",
    "subcategory": "Alcohol Based Hand Sanitizer",
    "total_verified_suppliers": 680,
    "total_buying_leads_rfqs": 390,
    "growth_trend": "+18.2% this month"
  },
  {
    "main_category": "Cosmetics, Toiletries & Hygiene Products",
    "subcategory": "Alcohol Disinfectant Wipes",
    "total_verified_suppliers": 590,
    "total_buying_leads_rfqs": 340,
    "growth_trend": "+17.1% this month"
  },
  {
    "main_category": "Cosmetics, Toiletries & Hygiene Products",
    "subcategory": "Anti Aging Creams",
    "total_verified_suppliers": 760,
    "total_buying_leads_rfqs": 460,
    "growth_trend": "+22.5% this month"
  },
  {
    "main_category": "Cosmetics, Toiletries & Hygiene Products",
    "subcategory": "Antibacterial Hand Wash",
    "total_verified_suppliers": 520,
    "total_buying_leads_rfqs": 310,
    "growth_trend": "+14.8% this month"
  },
  {
    "main_category": "Cosmetics, Toiletries & Hygiene Products",
    "subcategory": "Antibacterial Wipes",
    "total_verified_suppliers": 610,
    "total_buying_leads_rfqs": 355,
    "growth_trend": "+19.0% this month"
  },
  {
    "main_category": "Cosmetics, Toiletries & Hygiene Products",
    "subcategory": "Antiseptic Wipes",
    "total_verified_suppliers": 470,
    "total_buying_leads_rfqs": 280,
    "growth_trend": "+15.6% this month"
  },
  {
    "main_category": "Cosmetics, Toiletries & Hygiene Products",
    "subcategory": "Argan Oil",
    "total_verified_suppliers": 540,
    "total_buying_leads_rfqs": 325,
    "growth_trend": "+20.8% this month"
  },
  {
    "main_category": "Cosmetics, Toiletries & Hygiene Products",
    "subcategory": "Artificial Nails",
    "total_verified_suppliers": 380,
    "total_buying_leads_rfqs": 220,
    "growth_trend": "+13.4% this month"
  },
  {
    "main_category": "Fitness Equipment & Sports Goods",
    "subcategory": "Acupressure And Massage Balls",
    "total_verified_suppliers": 210,
    "total_buying_leads_rfqs": 120,
    "growth_trend": "+9.7% this month"
  },
  {
    "main_category": "Fitness Equipment & Sports Goods",
    "subcategory": "Acupressure Rollers",
    "total_verified_suppliers": 185,
    "total_buying_leads_rfqs": 105,
    "growth_trend": "+8.4% this month"
  },
  {
    "main_category": "Fitness Equipment & Sports Goods",
    "subcategory": "Archery Bows",
    "total_verified_suppliers": 160,
    "total_buying_leads_rfqs": 92,
    "growth_trend": "+11.2% this month"
  },
  {
    "main_category": "Fitness Equipment & Sports Goods",
    "subcategory": "Archery Accessories",
    "total_verified_suppliers": 140,
    "total_buying_leads_rfqs": 80,
    "growth_trend": "+10.0% this month"
  },
  {
    "main_category": "Fitness Equipment & Sports Goods",
    "subcategory": "Archery Arrows",
    "total_verified_suppliers": 175,
    "total_buying_leads_rfqs": 98,
    "growth_trend": "+12.1% this month"
  },
  {
    "main_category": "Fitness Equipment & Sports Goods",
    "subcategory": "Badminton Accessories",
    "total_verified_suppliers": 310,
    "total_buying_leads_rfqs": 175,
    "growth_trend": "+14.5% this month"
  },
  {
    "main_category": "Fitness Equipment & Sports Goods",
    "subcategory": "Badminton Net",
    "total_verified_suppliers": 240,
    "total_buying_leads_rfqs": 135,
    "growth_trend": "+9.8% this month"
  },
  {
    "main_category": "Fitness Equipment & Sports Goods",
    "subcategory": "Badminton Rackets",
    "total_verified_suppliers": 490,
    "total_buying_leads_rfqs": 285,
    "growth_trend": "+18.6% this month"
  },
  {
    "main_category": "Fitness Equipment & Sports Goods",
    "subcategory": "Badminton Shuttlecock",
    "total_verified_suppliers": 530,
    "total_buying_leads_rfqs": 320,
    "growth_trend": "+21.4% this month"
  },
  {
    "main_category": "Fitness Equipment & Sports Goods",
    "subcategory": "Baseball Accessories",
    "total_verified_suppliers": 220,
    "total_buying_leads_rfqs": 125,
    "growth_trend": "+11.0% this month"
  },
  {
    "main_category": "Gems & Jewellery",
    "subcategory": "Agate Stones",
    "total_verified_suppliers": 310,
    "total_buying_leads_rfqs": 170,
    "growth_trend": "+13.2% this month"
  },
  {
    "main_category": "Gems & Jewellery",
    "subcategory": "Amber Gemstones",
    "total_verified_suppliers": 260,
    "total_buying_leads_rfqs": 145,
    "growth_trend": "+15.0% this month"
  },
  {
    "main_category": "Gems & Jewellery",
    "subcategory": "Amethyst Stones",
    "total_verified_suppliers": 340,
    "total_buying_leads_rfqs": 195,
    "growth_trend": "+16.8% this month"
  },
  {
    "main_category": "Gems & Jewellery",
    "subcategory": "Anklets",
    "total_verified_suppliers": 290,
    "total_buying_leads_rfqs": 160,
    "growth_trend": "+11.4% this month"
  },
  {
    "main_category": "Gems & Jewellery",
    "subcategory": "Aquamarine Gemstones",
    "total_verified_suppliers": 280,
    "total_buying_leads_rfqs": 165,
    "growth_trend": "+17.2% this month"
  },
  {
    "main_category": "Gems & Jewellery",
    "subcategory": "Aquamarine Stones",
    "total_verified_suppliers": 250,
    "total_buying_leads_rfqs": 140,
    "growth_trend": "+14.6% this month"
  },
  {
    "main_category": "Gems & Jewellery",
    "subcategory": "Artificial Anklets",
    "total_verified_suppliers": 320,
    "total_buying_leads_rfqs": 180,
    "growth_trend": "+12.0% this month"
  },
  {
    "main_category": "Gems & Jewellery",
    "subcategory": "Artificial Bangles",
    "total_verified_suppliers": 430,
    "total_buying_leads_rfqs": 250,
    "growth_trend": "+15.8% this month"
  },
  {
    "main_category": "Gems & Jewellery",
    "subcategory": "Artificial Bracelets",
    "total_verified_suppliers": 490,
    "total_buying_leads_rfqs": 290,
    "growth_trend": "+18.5% this month"
  },
  {
    "main_category": "Gems & Jewellery",
    "subcategory": "Artificial Brooches",
    "total_verified_suppliers": 210,
    "total_buying_leads_rfqs": 115,
    "growth_trend": "+8.9% this month"
  },
  {
    "main_category": "Handicrafts, Gifts & Decorative",
    "subcategory": "Aluminum Handicrafts",
    "total_verified_suppliers": 360,
    "total_buying_leads_rfqs": 205,
    "growth_trend": "+13.5% this month"
  },
  {
    "main_category": "Handicrafts, Gifts & Decorative",
    "subcategory": "Artificial Flower",
    "total_verified_suppliers": 620,
    "total_buying_leads_rfqs": 370,
    "growth_trend": "+20.2% this month"
  },
  {
    "main_category": "Handicrafts, Gifts & Decorative",
    "subcategory": "Bamboo Handicrafts",
    "total_verified_suppliers": 410,
    "total_buying_leads_rfqs": 240,
    "growth_trend": "+17.6% this month"
  },
  {
    "main_category": "Handicrafts, Gifts & Decorative",
    "subcategory": "Bone Handicrafts",
    "total_verified_suppliers": 130,
    "total_buying_leads_rfqs": 72,
    "growth_trend": "+6.4% this month"
  },
  {
    "main_category": "Handicrafts, Gifts & Decorative",
    "subcategory": "Brass Handicrafts",
    "total_verified_suppliers": 480,
    "total_buying_leads_rfqs": 285,
    "growth_trend": "+16.9% this month"
  },
  {
    "main_category": "Handicrafts, Gifts & Decorative",
    "subcategory": "Candle Holder",
    "total_verified_suppliers": 390,
    "total_buying_leads_rfqs": 225,
    "growth_trend": "+14.1% this month"
  },
  {
    "main_category": "Handicrafts, Gifts & Decorative",
    "subcategory": "Candles",
    "total_verified_suppliers": 560,
    "total_buying_leads_rfqs": 330,
    "growth_trend": "+18.3% this month"
  },
  {
    "main_category": "Handicrafts, Gifts & Decorative",
    "subcategory": "Cane Handicrafts",
    "total_verified_suppliers": 270,
    "total_buying_leads_rfqs": 155,
    "growth_trend": "+11.8% this month"
  },
  {
    "main_category": "Handicrafts, Gifts & Decorative",
    "subcategory": "Christmas Tree & Decoratives",
    "total_verified_suppliers": 690,
    "total_buying_leads_rfqs": 420,
    "growth_trend": "+25.4% this month"
  },
  {
    "main_category": "Handicrafts, Gifts & Decorative",
    "subcategory": "Clay Handicrafts",
    "total_verified_suppliers": 240,
    "total_buying_leads_rfqs": 135,
    "growth_trend": "+10.2% this month"
  },
  {
    "main_category": "Leather & Leather Products",
    "subcategory": "Animal Leather",
    "total_verified_suppliers": 520,
    "total_buying_leads_rfqs": 310,
    "growth_trend": "+15.7% this month"
  },
  {
    "main_category": "Leather & Leather Products",
    "subcategory": "Bonded Leather",
    "total_verified_suppliers": 430,
    "total_buying_leads_rfqs": 255,
    "growth_trend": "+13.1% this month"
  },
  {
    "main_category": "Leather & Leather Products",
    "subcategory": "Buffalo Leather",
    "total_verified_suppliers": 610,
    "total_buying_leads_rfqs": 370,
    "growth_trend": "+19.4% this month"
  },
  {
    "main_category": "Leather & Leather Products",
    "subcategory": "Chamois Leather",
    "total_verified_suppliers": 180,
    "total_buying_leads_rfqs": 95,
    "growth_trend": "+8.0% this month"
  },
  {
    "main_category": "Leather & Leather Products",
    "subcategory": "Cow Leather",
    "total_verified_suppliers": 890,
    "total_buying_leads_rfqs": 540,
    "growth_trend": "+23.8% this month"
  },
  {
    "main_category": "Leather & Leather Products",
    "subcategory": "Crocodile Leather",
    "total_verified_suppliers": 140,
    "total_buying_leads_rfqs": 82,
    "growth_trend": "+12.5% this month"
  },
  {
    "main_category": "Leather & Leather Products",
    "subcategory": "Emu Leather",
    "total_verified_suppliers": 45,
    "total_buying_leads_rfqs": 24,
    "growth_trend": "+4.2% this month"
  },
  {
    "main_category": "Leather & Leather Products",
    "subcategory": "Finished Leather",
    "total_verified_suppliers": 780,
    "total_buying_leads_rfqs": 470,
    "growth_trend": "+21.0% this month"
  },
  {
    "main_category": "Leather & Leather Products",
    "subcategory": "Foam Leather",
    "total_verified_suppliers": 350,
    "total_buying_leads_rfqs": 195,
    "growth_trend": "+11.6% this month"
  },
  {
    "main_category": "Leather & Leather Products",
    "subcategory": "Goat Leather",
    "total_verified_suppliers": 670,
    "total_buying_leads_rfqs": 410,
    "growth_trend": "+18.9% this month"
  },
  {
    "main_category": "Pets & Pet Supplies",
    "subcategory": "Animal Food",
    "total_verified_suppliers": 730,
    "total_buying_leads_rfqs": 440,
    "growth_trend": "+22.1% this month"
  },
  {
    "main_category": "Pets & Pet Supplies",
    "subcategory": "Aquariums & Equipments",
    "total_verified_suppliers": 380,
    "total_buying_leads_rfqs": 215,
    "growth_trend": "+14.7% this month"
  },
  {
    "main_category": "Pets & Pet Supplies",
    "subcategory": "Dog Clothing & Strapping",
    "total_verified_suppliers": 460,
    "total_buying_leads_rfqs": 275,
    "growth_trend": "+19.3% this month"
  },
  {
    "main_category": "Pets & Pet Supplies",
    "subcategory": "Horse Equipments, Saddles & Tacks",
    "total_verified_suppliers": 210,
    "total_buying_leads_rfqs": 120,
    "growth_trend": "+10.5% this month"
  },
  {
    "main_category": "Pets & Pet Supplies",
    "subcategory": "Pet Cages",
    "total_verified_suppliers": 340,
    "total_buying_leads_rfqs": 190,
    "growth_trend": "+13.8% this month"
  },
  {
    "main_category": "Pets & Pet Supplies",
    "subcategory": "Pet Clothings",
    "total_verified_suppliers": 510,
    "total_buying_leads_rfqs": 310,
    "growth_trend": "+20.4% this month"
  },
  {
    "main_category": "Pets & Pet Supplies",
    "subcategory": "Pet Feeders",
    "total_verified_suppliers": 390,
    "total_buying_leads_rfqs": 230,
    "growth_trend": "+16.2% this month"
  },
  {
    "main_category": "Pets & Pet Supplies",
    "subcategory": "Pet Homes",
    "total_verified_suppliers": 280,
    "total_buying_leads_rfqs": 160,
    "growth_trend": "+12.9% this month"
  },
  {
    "main_category": "Pets & Pet Supplies",
    "subcategory": "Pet Straps",
    "total_verified_suppliers": 320,
    "total_buying_leads_rfqs": 185,
    "growth_trend": "+14.0% this month"
  },
  {
    "main_category": "Pets & Pet Supplies",
    "subcategory": "Pet Toys",
    "total_verified_suppliers": 580,
    "total_buying_leads_rfqs": 360,
    "growth_trend": "+24.0% this month"
  },
  {
    "main_category": "Photographic & Optical Equipment",
    "subcategory": "Optical Brightening Agent",
    "total_verified_suppliers": 290,
    "total_buying_leads_rfqs": 165,
    "growth_trend": "+13.6% this month"
  },
  {
    "main_category": "Photographic & Optical Equipment",
    "subcategory": "Optical Lenses",
    "total_verified_suppliers": 540,
    "total_buying_leads_rfqs": 320,
    "growth_trend": "+19.8% this month"
  },
  {
    "main_category": "Photographic & Optical Equipment",
    "subcategory": "Optical Machinery & Equipment",
    "total_verified_suppliers": 220,
    "total_buying_leads_rfqs": 125,
    "growth_trend": "+15.2% this month"
  },
  {
    "main_category": "Photographic & Optical Equipment",
    "subcategory": "Photo Film Roll",
    "total_verified_suppliers": 95,
    "total_buying_leads_rfqs": 50,
    "growth_trend": "+6.1% this month"
  },
  {
    "main_category": "Photographic & Optical Equipment",
    "subcategory": "Photographic Equipment",
    "total_verified_suppliers": 460,
    "total_buying_leads_rfqs": 270,
    "growth_trend": "+17.4% this month"
  },
  {
    "main_category": "Photographic & Optical Equipment",
    "subcategory": "Spectacle Frames",
    "total_verified_suppliers": 680,
    "total_buying_leads_rfqs": 410,
    "growth_trend": "+21.7% this month"
  },
  {
    "main_category": "Photographic & Optical Equipment",
    "subcategory": "Spectacles, Sunglasses & Accessories",
    "total_verified_suppliers": 810,
    "total_buying_leads_rfqs": 495,
    "growth_trend": "+25.1% this month"
  },
  {
    "main_category": "Textiles, Garment, Fashion Accessories & Footwear",
    "subcategory": "Abaya",
    "total_verified_suppliers": 520,
    "total_buying_leads_rfqs": 340,
    "growth_trend": "+23.5% this month"
  },
  {
    "main_category": "Textiles, Garment, Fashion Accessories & Footwear",
    "subcategory": "Acrylic Fiber",
    "total_verified_suppliers": 430,
    "total_buying_leads_rfqs": 260,
    "growth_trend": "+14.8% this month"
  },
  {
    "main_category": "Textiles, Garment, Fashion Accessories & Footwear",
    "subcategory": "Acrylic Yarn",
    "total_verified_suppliers": 560,
    "total_buying_leads_rfqs": 345,
    "growth_trend": "+18.2% this month"
  },
  {
    "main_category": "Textiles, Garment, Fashion Accessories & Footwear",
    "subcategory": "Activewear",
    "total_verified_suppliers": 920,
    "total_buying_leads_rfqs": 580,
    "growth_trend": "+27.4% this month"
  },
  {
    "main_category": "Textiles, Garment, Fashion Accessories & Footwear",
    "subcategory": "Air Bags",
    "total_verified_suppliers": 310,
    "total_buying_leads_rfqs": 180,
    "growth_trend": "+16.0% this month"
  },
  {
    "main_category": "Textiles, Garment, Fashion Accessories & Footwear",
    "subcategory": "Apparel, Clothing & Garments",
    "total_verified_suppliers": 1450,
    "total_buying_leads_rfqs": 890,
    "growth_trend": "+29.0% this month"
  },
  {
    "main_category": "Textiles, Garment, Fashion Accessories & Footwear",
    "subcategory": "Aprons",
    "total_verified_suppliers": 380,
    "total_buying_leads_rfqs": 215,
    "growth_trend": "+12.3% this month"
  },
  {
    "main_category": "Textiles, Garment, Fashion Accessories & Footwear",
    "subcategory": "Artificial Jewelry",
    "total_verified_suppliers": 840,
    "total_buying_leads_rfqs": 510,
    "growth_trend": "+24.6% this month"
  },
  {
    "main_category": "Textiles, Garment, Fashion Accessories & Footwear",
    "subcategory": "Asbestos Fiber",
    "total_verified_suppliers": 160,
    "total_buying_leads_rfqs": 85,
    "growth_trend": "+5.0% this month"
  },
  {
    "main_category": "Textiles, Garment, Fashion Accessories & Footwear",
    "subcategory": "Baby Accessories",
    "total_verified_suppliers": 670,
    "total_buying_leads_rfqs": 415,
    "growth_trend": "+21.2% this month"
  }
];

const BUYER_PROFILES = [
  { company: 'Apex Global Logistics & Trading', country: 'United States', name: 'Michael Sterling' },
  { company: 'Bavaria Agro & Machinery Import GmbH', country: 'Germany', name: 'Stefan Weber' },
  { company: 'Al-Mansoor International General Trading', country: 'United Arab Emirates', name: 'Tariq Al-Mansoor' },
  { company: 'Osaka Nippon Industrial Suppliers Corp', country: 'Japan', name: 'Hiroshi Tanaka' },
  { company: 'Commonwealth Farm Products Ltd', country: 'United Kingdom', name: 'Eleanor Vance' },
  { company: 'Pacific Rim Trade & Commodities', country: 'Singapore', name: 'Chen Wei Ling' },
  { company: 'Rio Grande Agro-Industrial S.A.', country: 'Brazil', name: 'Fernando Silva' },
  { company: 'Euro-Baltic Food & Grain Logistics', country: 'Netherlands', name: 'Lars van der Meer' },
  { company: 'Pan-African Agricultural Supplies', country: 'Kenya', name: 'David Omondi' },
  { company: 'Sydney Oceanics & Farm Machinery Ltd', country: 'Australia', name: 'James MacLeod' },
  { company: 'Nordic Distributing AB', country: 'Sweden', name: 'Astrid Lindholm' },
  { company: 'Enterprise Commodities International', country: 'Canada', name: 'Robert Tremblay' }
];

const PORTS = [
  'Port of Rotterdam, Netherlands',
  'Jebel Ali Port, Dubai, UAE',
  'Port of Hamburg, Germany',
  'Port of Los Angeles, USA',
  'Jurong Port, Singapore',
  'Yokohama Port, Japan',
  'Port of Antwerp, Belgium',
  'Port of Qingdao, China',
  'Port of Felixstowe, UK',
  'Santos Port, Brazil'
];

const INCOTERMS: Incoterm[] = ['CIF', 'FOB', 'CFR', 'DDP', 'FCA', 'EXW'];

const FIRST_NAMES_EXPANDED = [
  'Marcus', 'Elena', 'Lucas', 'Sven', 'Tariq', 'Chen', 'Hiroshi', 'Astrid', 'Mateo', 'Kareem',
  'David', 'Sophia', 'Vikram', 'Laurent', 'Amira', 'James', 'Klaus', 'Carlos', 'Isabella', 'Diego',
  'Fatima', 'Liam', 'Zainab', 'Alexander', 'Freja', 'Nikolai', 'Kwame', 'Giovanni', 'Hugo', 'Henrik',
  'Arjun', 'Ren', 'Thiago', 'Dmitri', 'Mikhail', 'Arthur', 'Louis', 'Gabriel', 'Magnus', 'Oskar',
  'Rohan', 'Taro', 'Kazuki', 'Felipe', 'Rodrigo', 'Bruno', 'Kofi', 'Jabari', 'Lorenzo', 'Alessio',
  'Charles', 'Christopher', 'Daniel', 'Benjamin', 'Theodore', 'Alejandro', 'Javier', 'Wei', 'Kenji', 'Daisuke',
  'Omar', 'Suresh', 'Rajesh', 'Stefan', 'Jean-Pierre', 'Etienne', 'Sergei', 'Andrei', 'Emeka', 'Matteo',
  'Karan', 'Dev', 'Aditya', 'Ryota', 'Shun', 'Gustavo', 'Babatunde', 'Marco', 'Leonardo', 'Federico'
];

const LAST_NAMES_EXPANDED = [
  'Sterling', 'Rostova', 'Lindholm', 'Vance', 'Al-Mansoor', 'Wei Ling', 'Tanaka', 'Weber', 'Silva', 'El-Sayed',
  'Tremblay', 'Fischer', 'Patel', 'Dubois', 'Omondi', 'MacLeod', 'Schneider', 'Mendoza', 'Santoro', 'Becker',
  'Khatib', 'Moreau', 'Nkosi', 'Richter', 'Schäfer', 'Ivanov', 'Kuznetsov', 'Diallo', 'Ferrari', 'Leroy',
  'Eriksson', 'Chatterjee', 'Kobayashi', 'Castillo', 'Guerrero', 'Silva', 'Okafor', 'Adeyemi', 'Lombardi', 'Barone',
  'Hoffmann', 'Koch', 'Bauer', 'Yamamoto', 'Nakamura', 'Saito', 'Zhang', 'Wang', 'Li', 'Liu',
  'Al-Hashimi', 'Al-Sayed', 'El-Masry', 'Sharma', 'Verma', 'Gupta', 'Iyer', 'Osei', 'Mensah', 'Keita',
  'Sokolov', 'Popov', 'Smirnov', 'Volkov', 'De Jong', 'Van Dijk', 'Bakker', 'Visser', 'Smit', 'Colombo',
  'Dupont', 'Lambert', 'Martin', 'Bernard', 'Johansson', 'Andersson', 'Karlsson', 'Nilsson', 'Larsson', 'Morales'
];

const GLOBAL_BUYER_PORTS_EXPANDED = [
  { country: 'United States', port: 'Port of Los Angeles, USA', code: '+1', domain: 'us' },
  { country: 'Germany', port: 'Port of Hamburg, Germany', code: '+49', domain: 'de' },
  { country: 'United Arab Emirates', port: 'Jebel Ali Port, Dubai, UAE', code: '+971', domain: 'ae' },
  { country: 'Singapore', port: 'Jurong Port, Singapore', code: '+65', domain: 'sg' },
  { country: 'Netherlands', port: 'Port of Rotterdam, Netherlands', code: '+31', domain: 'nl' },
  { country: 'United Kingdom', port: 'Port of Felixstowe, UK', code: '+44', domain: 'co.uk' },
  { country: 'Japan', port: 'Yokohama Port, Japan', code: '+81', domain: 'co.jp' },
  { country: 'Australia', port: 'Port of Melbourne, Australia', code: '+61', domain: 'com.au' },
  { country: 'Canada', port: 'Port of Vancouver, Canada', code: '+1', domain: 'ca' },
  { country: 'Brazil', port: 'Santos Port, Brazil', code: '+55', domain: 'com.br' },
  { country: 'South Korea', port: 'Port of Busan, South Korea', code: '+82', domain: 'co.kr' },
  { country: 'Spain', port: 'Port of Valencia, Spain', code: '+34', domain: 'es' },
  { country: 'Italy', port: 'Port of Genoa, Italy', code: '+39', domain: 'it' },
  { country: 'France', port: 'Port of Marseille, France', code: '+33', domain: 'fr' },
  { country: 'India', port: 'Nhava Sheva Port, India', code: '+91', domain: 'in' },
  { country: 'Saudi Arabia', port: 'Jeddah Islamic Port, Saudi Arabia', code: '+966', domain: 'com.sa' },
  { country: 'Turkey', port: 'Port of Ambarli, Istanbul, Turkey', code: '+90', domain: 'com.tr' },
  { country: 'Vietnam', port: 'Hai Phong Port, Vietnam', code: '+84', domain: 'vn' },
  { country: 'South Africa', port: 'Port of Durban, South Africa', code: '+27', domain: 'co.za' },
  { country: 'Mexico', port: 'Port of Manzanillo, Mexico', code: '+52', domain: 'com.mx' },
  { country: 'Thailand', port: 'Laem Chabang Port, Thailand', code: '+66', domain: 'co.th' },
  { country: 'Malaysia', port: 'Port Klang, Malaysia', code: '+60', domain: 'com.my' },
  { country: 'Egypt', port: 'Port of Alexandria, Egypt', code: '+20', domain: 'com.eg' },
  { country: 'Chile', port: 'Port of Valparaiso, Chile', code: '+56', domain: 'cl' },
  { country: 'Indonesia', port: 'Tanjung Priok, Jakarta, Indonesia', code: '+62', domain: 'co.id' },
  { country: 'Belgium', port: 'Port of Antwerp, Belgium', code: '+32', domain: 'be' },
  { country: 'Poland', port: 'Port of Gdansk, Poland', code: '+48', domain: 'pl' },
  { country: 'Sweden', port: 'Port of Gothenburg, Sweden', code: '+46', domain: 'se' },
  { country: 'Norway', port: 'Port of Oslo, Norway', code: '+47', domain: 'no' },
  { country: 'Greece', port: 'Port of Piraeus, Greece', code: '+30', domain: 'gr' }
];

const B2B_CORP_SUFFIXES_EXPANDED = [
  'Industries Group', 'Commodities Corp', 'Logistics & Trade', 'Procurement AG', 'Global Sourcing Ltd',
  'Holdings International', 'Commercial Partners', 'Distribution SA', 'Supply Chain Network', 'Merchants Pte Ltd',
  'Universal Materials BV', 'Strategic Logistics Corp', 'International Freight & Trade', 'Meridian Supply Partners',
  'Nexus Raw Materials Ltd', 'Vanguard Trading SA', 'Equator Commodities Group', 'Atlas Sourcing LLC',
  'Titan Industrial Supply', 'Sovereign Merchant Alliance', 'Keystone Procurement Pte', 'Pinnacle Trade Ltd'
];

const TITLE_TEMPLATES_1 = [
  'Grade-A Certified %s (Bulk Industrial Supply)',
  'Commercial Specification %s (Immediate Export Order)',
  'High Purity %s (Spot Vessel / FCL Delivery)',
  'Factory Direct %s (Annual Wholesale Contract)',
  'International Standard %s (SGS Tested at Loading Port)',
  'Custom Formulated %s for Manufacturing Plant',
  'Prime Quality %s (Urgent Turnkey Sourcing)',
  'OEM Specification %s for Global Distribution'
];

const TITLE_TEMPLATES_2 = [
  'Industrial Grade %s (Custom Packaging / Private Label)',
  'Bulk %s (Prompt Loading & Delivery Stream)',
  'Long-Term Supply Contract: %s (Verified Importer)',
  'Standard Export Quality %s (FOB / CIF Contract)',
  'High Volume Procurement: %s for Enterprise Operations',
  'Certified %s (Pre-Shipment Inspection Required)',
  'Containerized Bulk %s (Regular Monthly Schedule)',
  'Premium Quality %s (Strict Technical Tolerances)'
];

export const METRICS_DERIVED_RFQS: RfqRequirement[] = GLOBAL_B2B_TRADE_METRICS.flatMap((m, idx) => {
  const geo1 = GLOBAL_BUYER_PORTS_EXPANDED[(idx * 7 + 3) % GLOBAL_BUYER_PORTS_EXPANDED.length];
  const geo2 = GLOBAL_BUYER_PORTS_EXPANDED[(idx * 13 + 11) % GLOBAL_BUYER_PORTS_EXPANDED.length];
  
  const fn1 = FIRST_NAMES_EXPANDED[(idx * 17 + 5) % FIRST_NAMES_EXPANDED.length];
  const ln1 = LAST_NAMES_EXPANDED[(idx * 23 + 9) % LAST_NAMES_EXPANDED.length];
  const buyer1Name = `${fn1} ${ln1}`;
  const buyer1Company = `${ln1} ${B2B_CORP_SUFFIXES_EXPANDED[(idx * 11 + 2) % B2B_CORP_SUFFIXES_EXPANDED.length]}`;
  const domain1 = `${buyer1Company.toLowerCase().replace(/[^a-z0-9]/g, '')}.${geo1.domain}`;
  const cleanP1 = `${fn1.toLowerCase()}.${ln1.toLowerCase()}`.replace(/[^a-z0-9.]/g, '');
  const buyer1Email = `${cleanP1}@${domain1}`;
  const buyer1Phone = `${geo1.code} ${Math.floor(200 + (idx * 17) % 700)} ${Math.floor(100 + (idx * 31) % 899)} ${Math.floor(1000 + (idx * 53) % 8999)}`;

  const fn2 = FIRST_NAMES_EXPANDED[(idx * 19 + 8) % FIRST_NAMES_EXPANDED.length];
  const ln2 = LAST_NAMES_EXPANDED[(idx * 29 + 14) % LAST_NAMES_EXPANDED.length];
  const buyer2Name = `${fn2} ${ln2}`;
  const buyer2Company = `${ln2} ${B2B_CORP_SUFFIXES_EXPANDED[(idx * 13 + 7) % B2B_CORP_SUFFIXES_EXPANDED.length]}`;
  const domain2 = `${buyer2Company.toLowerCase().replace(/[^a-z0-9]/g, '')}.${geo2.domain}`;
  const cleanP2 = `${fn2.toLowerCase()}.${ln2.toLowerCase()}`.replace(/[^a-z0-9.]/g, '');
  const buyer2Email = `${cleanP2}@${domain2}`;
  const buyer2Phone = `${geo2.code} ${Math.floor(200 + (idx * 23) % 700)} ${Math.floor(100 + (idx * 43) % 899)} ${Math.floor(1000 + (idx * 67) % 8999)}`;

  const inco1 = INCOTERMS[(idx * 3) % INCOTERMS.length];
  const inco2 = INCOTERMS[(idx * 5 + 2) % INCOTERMS.length];

  const sub = m.subcategory.toLowerCase();
  const main = m.main_category.toLowerCase();

  const unit = main.includes('software') ? 'Licenses'
             : sub.includes('fuel') || sub.includes('diesel') || sub.includes('base oil') || sub.includes('biodiesel') || sub.includes('marine oil') ? 'Barrels'
             : main.includes('machinery') || main.includes('transportation') || main.includes('marine') || sub.includes('aircraft') || sub.includes('engine') || sub.includes('boat') || sub.includes('tractor') || sub.includes('pump') || sub.includes('machines') || sub.includes('generators') || sub.includes('parts') || sub.includes('elevator') || sub.includes('chair') || sub.includes('table') || sub.includes('rack') || sub.includes('podium') || sub.includes('compressor') || sub.includes('mower') ? 'Units' 
             : main.includes('beverage') || sub.includes('juice') || sub.includes('vinegar') || sub.includes('ale') || sub.includes('cider') || sub.includes('freshners') || sub.includes('acid') || sub.includes('acetone') || sub.includes('liquid') ? 'Liters'
             : main.includes('mining') || main.includes('metal') || main.includes('petroleum') || sub.includes('ore') || sub.includes('scrap') || sub.includes('billet') || sub.includes('alloy') || sub.includes('asphalt') || sub.includes('bitumen') || sub.includes('sulphur') || sub.includes('silicon') || sub.includes('raw rubber') || sub.includes('cement') || sub.includes('aggregates') || sub.includes('brick') || sub.includes('sand') || sub.includes('raw jute') || sub.includes('coir fibers') || sub.includes('wood') || sub.includes('bamboo') || sub.includes('grain') || sub.includes('rice') || sub.includes('wheat') || sub.includes('flour') ? 'Metric Tons'
             : sub.includes('carpet') || sub.includes('mat') || sub.includes('rug') || sub.includes('tiles') || sub.includes('slabs') || sub.includes('glass') || sub.includes('sheets') || sub.includes('wafer') ? 'Sq. Meters'
             : sub.includes('tape') || sub.includes('rolls') || sub.includes('foil') || sub.includes('yarn') || sub.includes('fabric') || sub.includes('cloth') ? 'Rolls'
             : sub.includes('set') || sub.includes('accessories') || sub.includes('fittings') || sub.includes('kitchenware') || sub.includes('knobs') || sub.includes('lamps') || sub.includes('cartridge') || sub.includes('coasters') ? 'Sets'
             : 'Pieces';

  const baseQty = Math.round(m.total_buying_leads_rfqs * 12 + 150);
  const basePrice = Math.round((m.total_verified_suppliers % 80) * 15 + 45);

  const tpl1 = TITLE_TEMPLATES_1[idx % TITLE_TEMPLATES_1.length];
  const tpl2 = TITLE_TEMPLATES_2[(idx * 3 + 1) % TITLE_TEMPLATES_2.length];
  const prodTitle1 = tpl1.replace('%s', m.subcategory);
  const prodTitle2 = tpl2.replace('%s', m.subcategory);

  const rfq1: RfqRequirement = {
    id: `RFQ-METRIC-${idx + 1}-01`,
    buyerName: buyer1Name,
    buyerCompany: buyer1Company,
    buyerCountry: geo1.country,
    buyerEmail: buyer1Email,
    buyerPhone: buyer1Phone,
    buyerVerified: true,
    productName: prodTitle1,
    category: m.main_category,
    targetQuantity: baseQty,
    quantityUnit: unit,
    targetPriceUsd: basePrice,
    preferredIncoterm: inco1,
    destinationPort: geo1.port,
    paymentTerms: 'Irrevocable L/C at sight from Top 50 Global Bank',
    detailedRequirements: `Direct procurement for verified ${m.subcategory}. Full standard international specifications required with SGS / Intertek certificate at loading port. Fast supplier turnaround requested.`,
    detailedDescription: `Direct procurement for verified ${m.subcategory}. Full standard international specifications required with SGS / Intertek certificate at loading port. Fast supplier turnaround requested.`,
    urgency: 'URGENT',
    quotesCount: Math.floor(m.total_buying_leads_rfqs / 15) + 4,
    postedDate: '2026-08-25',
    expiryDate: '2026-11-30',
    status: 'OPEN',
    matchedSupplierCount: m.total_verified_suppliers,
    spamScore: 0.2
  };

  const rfq2: RfqRequirement = {
    id: `RFQ-METRIC-${idx + 1}-02`,
    buyerName: buyer2Name,
    buyerCompany: buyer2Company,
    buyerCountry: geo2.country,
    buyerEmail: buyer2Email,
    buyerPhone: buyer2Phone,
    buyerVerified: true,
    productName: prodTitle2,
    category: m.main_category,
    targetQuantity: Math.round(baseQty * 0.6),
    quantityUnit: unit,
    targetPriceUsd: Math.round(basePrice * 1.15),
    preferredIncoterm: inco2,
    destinationPort: geo2.port,
    paymentTerms: '30% T/T Advance Deposit + 70% Irrevocable DLC at sight',
    detailedRequirements: `Seeking certified exporter/manufacturer for ${m.subcategory}. Requires SGS inspection at loading port. Long term supply contract.`,
    detailedDescription: `Seeking certified exporter/manufacturer for ${m.subcategory}. Requires SGS inspection at loading port. Long term supply contract.`,
    urgency: 'LONG_TERM_CONTRACT',
    quotesCount: Math.floor(m.total_buying_leads_rfqs / 22) + 2,
    postedDate: '2026-08-28',
    expiryDate: '2026-12-15',
    status: 'OPEN',
    matchedSupplierCount: m.total_verified_suppliers,
    spamScore: 0.1
  };

  return [sanitizeRfqForB2B(rfq1), sanitizeRfqForB2B(rfq2)];
});