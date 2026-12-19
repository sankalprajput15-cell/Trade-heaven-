import type { AuthUser, UserRole, CurrencyRate } from '../types';

export const DEFAULT_USERS: Record<UserRole, AuthUser> = {
  "BUYER": {
    "id": "user-buyer-001",
    "name": "David Sterling",
    "email": "david.sterling@sterlingprocure.com",
    "companyName": "Sterling Global Procurement Corp",
    "country": "United States",
    "role": "BUYER",
    "status": "ACTIVE",
    "isVerified": true,
    "isPremium": false,
    "membershipStatus": "free",
    "joinedDate": "2024-03-15",
    "avatarUrl": "https://images.unsplash.com/photo-1518770660439-4636190af475?w=800&auto=format&fit=crop&q=80"
  },
  "SUPPLIER": {
    "id": "user-supp-001",
    "name": "Elena Zhao",
    "email": "elena.zhao@apexmicro.cn",
    "companyName": "Shenzhen Apex Microelectronics Co., Ltd.",
    "country": "China",
    "role": "SUPPLIER",
    "status": "ACTIVE",
    "isVerified": true,
    "tier": "GOLD",
    "isPremium": false,
    "membershipStatus": "free",
    "joinedDate": "2023-08-20",
    "avatarUrl": "https://images.unsplash.com/photo-1611854779393-1b2da9d400fe?w=800&auto=format&fit=crop&q=80"
  },
  "VERIFIER": {
    "id": "user-verif-001",
    "name": "Dr. Marcus Vance",
    "email": "marcus.vance@tradeheaven-audit.org",
    "companyName": "SGS / TUV Verified Trade Audit Bureau",
    "country": "Germany",
    "role": "VERIFIER",
    "status": "ACTIVE",
    "isVerified": true,
    "isPremium": false,
    "membershipStatus": "free",
    "joinedDate": "2022-11-01",
    "avatarUrl": "https://images.unsplash.com/photo-1565043589221-1a6fd9ae45c7?w=800&auto=format&fit=crop&q=80"
  },
  "ADMIN": {
    "id": "user-admin-001",
    "name": "Administrator",
    "email": "yr943334@gmail.com",
    "password": "Yash@0011",
    "companyName": "Trade Heaven Global Operations & Treasury",
    "country": "United Kingdom",
    "role": "ADMIN",
    "status": "ACTIVE",
    "tier": "VIP",
    "isVerifiedAdmin": true,
    "isVerified": true,
    "isPremium": true,
    "membershipStatus": "paid",
    "joinedDate": "2022-01-10",
    "avatarUrl": "https://images.unsplash.com/photo-1611854779393-1b2da9d400fe?w=800&auto=format&fit=crop&q=80"
  }
};

export const CURRENCY_RATES: CurrencyRate[] = [
  {
    "code": "USD",
    "symbol": "$",
    "rateToUSD": 1,
    "name": "US Dollar"
  },
  {
    "code": "EUR",
    "symbol": "€",
    "rateToUSD": 0.92,
    "name": "Euro"
  },
  {
    "code": "GBP",
    "symbol": "£",
    "rateToUSD": 0.79,
    "name": "British Pound"
  },
  {
    "code": "CNY",
    "symbol": "¥",
    "rateToUSD": 7.24,
    "name": "Chinese Yuan"
  },
  {
    "code": "INR",
    "symbol": "₹",
    "rateToUSD": 84.8,
    "name": "Indian Rupee"
  },
  {
    "code": "AED",
    "symbol": "AED",
    "rateToUSD": 3.67,
    "name": "UAE Dirham"
  },
  {
    "code": "JPY",
    "symbol": "¥",
    "rateToUSD": 153.2,
    "name": "Japanese Yen"
  }
];

export const CATEGORIES_TREE = [
  {
    "id": "cat-leather-belts-goods",
    "name": "Leather Belts & Genuine Leather Goods",
    "icon": "Briefcase",
    "image": "/assets/uploads/trade-heaven-custom-private-label-full-grain-cowh-a43b7b7269e6.webp",
    "subcategories": [
      "Leather Belt",
      "Genuine Leather Belt",
      "Full Grain Leather Belt",
      "Buffalo & Cow Crust Leather Belt",
      "Fashion & Dress Belts",
      "Industrial Tool & Scaffolding Belts",
      "Crocodile & Exotic Leather Belts",
      "Leather Wallets & Bags"
    ],
    "count": "2,420+ Verified Suppliers | 1,180+ RFQs"
  },
  {
    "id": "cat-bamboo-wood-products",
    "name": "Bamboo & Wood Products",
    "icon": "Trees",
    "image": "https://images.unsplash.com/photo-1542601906990-b4d3fb778b09?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "Bamboo Sticks & Skewers",
      "Incense Raw Materials",
      "Hospitality Tableware",
      "Natural Bamboo Skewers",
      "Teppo Skewers",
      "Raw Bamboo-Core Incense Sticks",
      "Disposable Bamboo Bowls",
      "Chopsticks & Toothpicks",
      "Wooden Ice Cream Sticks",
      "Bamboo Poles & Fencing"
    ],
    "count": "1,450+ Verified Suppliers | 890+ RFQs"
  },
  {
    "id": "cat-hotel-supplies",
    "name": "Hotel Supplies",
    "icon": "Building2",
    "image": "https://images.unsplash.com/photo-1508514177221-188b1cf16e9d?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "Hotel Amenities & Toiletries",
      "Commercial Linens & Bedding",
      "Restaurant & Kitchen Equipment",
      "Janitorial & Housekeeping Supplies",
      "Foodservice Disposables & Cutlery",
      "Commercial Cookware & Gastronorm Pans",
      "PPE Equipment & Safety",
      "Hotel Cleaning Chemicals",
      "Hotel Furniture & Banquet Seating",
      "Emergency & Storm Supplies",
      "Catering & Buffet Equipments",
      "Hotel Back-Office & Stationery"
    ],
    "count": "3,845+ Verified Suppliers | 2,190+ RFQs"
  },
  {
    "id": "cat-construction-excavation",
    "name": "Construction & Excavation Machinery",
    "icon": "Tractor",
    "image": "https://images.unsplash.com/photo-1580273916550-e323be2ae537?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "Excavator",
      "Bulldozer",
      "Wheel Loader",
      "Backhoe",
      "Crawler Excavator",
      "Mini Excavator",
      "Skid Steer Loader",
      "Dump Truck",
      "Excavator Bucket",
      "Hydraulic Excavator"
    ],
    "count": "1,240+ Verified Suppliers | 560+ RFQs"
  },
  {
    "id": "cat-welding-equipment",
    "name": "Welding & Soldering Equipment",
    "icon": "Flame",
    "image": "https://images.unsplash.com/photo-1619642751034-765dfdf7c58e?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "Welder Machine",
      "Laser Welder",
      "Laser Cutting Machine",
      "Plastic Welding Machine",
      "Spot Welder",
      "Butt Welding Machine",
      "Ultrasonic Welder",
      "MIG Welder",
      "TIG Welder",
      "Submerged Arc Welder"
    ],
    "count": "980+ Verified Suppliers | 420+ RFQs"
  },
  {
    "id": "cat-computer-software",
    "name": "Computer Software & Hardware",
    "icon": "Laptop",
    "image": "https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "Accounting Financial & Banking Software",
      "Anti Virus Software",
      "CAD CAM Software",
      "CD Drives",
      "CD-ROM Writer",
      "CD-ROMs",
      "Call Centre Software",
      "Communication Software",
      "Computer - Motherboards",
      "Computer - RAM & ROM"
    ],
    "count": "3,820+ Verified Suppliers | 2,430+ RFQs"
  },
  {
    "id": "cat-electrical-components",
    "name": "Electrical Household & Other Goods, Components",
    "icon": "Zap",
    "image": "https://images.unsplash.com/photo-1559056199-641a0ac8b55e?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "Adaptors",
      "Batteries & Chargers",
      "CVT",
      "Cable Assemblies",
      "Cable Glands & Reels",
      "Capacitors",
      "Coaxial Cables",
      "Coffee & Tea Makers",
      "DC AC Inverters & Converters",
      "Diesel Generators"
    ],
    "count": "7,740+ Verified Suppliers | 4,320+ RFQs"
  },
  {
    "id": "cat-electronics-comm",
    "name": "Electronics & Communications",
    "icon": "Radio",
    "image": "https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "ATM - Automated Teller Machines",
      "Amplifiers",
      "Audio & Video Broadcasting Equipments",
      "Audio Amplifier & Mixer",
      "Audio Cassette Parts",
      "Banking Equipments",
      "Bluetooth & Related Items",
      "CD Players",
      "CDs & Cassettes",
      "CDs & DVDs Cases"
    ],
    "count": "3,950+ Verified Suppliers | 2,120+ RFQs"
  },
  {
    "id": "cat-machinery",
    "name": "Industrial Machinery & Automation",
    "icon": "Cpu",
    "image": "https://images.unsplash.com/photo-1532187863486-abf9dbad1b69?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "CNC Machining Centers",
      "Hydraulic Presses",
      "Plastic Injection Molding",
      "Laser Cutting Machines",
      "Conveyor Systems",
      "Robotic Welding Arms"
    ],
    "count": "24,800+ Products"
  },
  {
    "id": "cat-agri-machinery",
    "name": "Agri & Food Processing Machinery & Equipment",
    "icon": "Wrench",
    "image": "https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "Agriculture Bags",
      "Agriculture Choppers Shredders & Cutters",
      "Agriculture Farm Tractors",
      "Agriculture Grinders Multures",
      "Agriculture Harvesters",
      "Agriculture Nets",
      "Agriculture Pumps",
      "Agriculture Sheller",
      "Agriculture Sprayers",
      "Agriculture Thresher"
    ],
    "count": "3,840+ Verified Suppliers | 2,470+ RFQs"
  },
  {
    "id": "cat-farm-products",
    "name": "Farm Products - Grains, Fruits etc",
    "icon": "Wheat",
    "image": "https://images.unsplash.com/photo-1459411621453-7b03977f4bfc?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "Frozen Broccoli",
      "IQF Vegetables",
      "Frozen Strawberries",
      "Frozen Cauliflower",
      "Frozen Garlic",
      "Sunflower Oil",
      "Refined Sunflower Oil",
      "1121 Basmati Rice",
      "Alfalfa Hay",
      "Apples",
      "Arabica Coffee",
      "Avocados",
      "Bananas",
      "Barley",
      "Basmati Rice",
      "Black Pepper",
      "Cashew Nuts"
    ],
    "count": "5,850+ Verified Suppliers | 4,120+ RFQs"
  },
  {
    "id": "cat-farm-inputs",
    "name": "Farm Inputs - Fertilizers, Pesticides & Seeds",
    "icon": "Sprout",
    "image": "https://images.unsplash.com/photo-1590301157890-4810ed352733?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "Agricultural Seeds",
      "Ammonium Nitrate",
      "Ammonium Sulfate",
      "Bio Fertilizers",
      "Compost",
      "Insecticides",
      "Organic Fertilizers",
      "NPK Fertilizers",
      "Pesticides",
      "Potash"
    ],
    "count": "2,980+ Verified Suppliers | 1,840+ RFQs"
  },
  {
    "id": "cat-processed-food",
    "name": "Processed Food & Beverages Products & By Products",
    "icon": "UtensilsCrossed",
    "image": "https://images.unsplash.com/photo-1523049673857-eb18f1d7b578?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "Sunflower Oil",
      "Olive Oil",
      "Edible Cooking Oil",
      "Almond Milk",
      "Apple Cider Vinegar",
      "Apple Juice",
      "Apple Powder",
      "Arabic Gum",
      "Arabica Coffee",
      "Bakery Ingredients",
      "Canned Vegetables",
      "Chocolate Products"
    ],
    "count": "4,450+ Verified Suppliers | 3,180+ RFQs"
  },
  {
    "id": "cat-livestock",
    "name": "Livestock, Poultry, Meat & Animal Products",
    "icon": "Beef",
    "image": "https://images.unsplash.com/photo-1518977676601-b53f82aba655?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "Beef Meat",
      "Chicken Eggs",
      "Day-Old Chicks",
      "Frozen Chicken",
      "Frozen Pork",
      "Halal Beef",
      "Honey",
      "Live Cattle",
      "Live Sheep",
      "Milk Powder"
    ],
    "count": "3,420+ Verified Suppliers | 2,160+ RFQs"
  },
  {
    "id": "cat-fish",
    "name": "Fish & Fish Products",
    "icon": "Fish",
    "image": "https://images.unsplash.com/photo-1615141982883-c7ad0e69fd62?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "Anchovies",
      "Canned Fish",
      "Canned Tuna",
      "Caviar",
      "Cod Fish",
      "Crab",
      "Frozen Fish",
      "Frozen Shrimp",
      "Mackerel",
      "Salmon"
    ],
    "count": "2,810+ Verified Suppliers | 1,790+ RFQs"
  },
  {
    "id": "cat-beverages-tobacco",
    "name": "Alcoholic Beverages Tobacco & Related Products",
    "icon": "Wine",
    "image": "https://images.unsplash.com/photo-1544551763-46a013bb70d5?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "Absinthe",
      "Alcoholic Beverages",
      "Ale",
      "Anisette",
      "Beer",
      "Brandy",
      "Cachaça",
      "Calvados",
      "Champagne",
      "Cider"
    ],
    "count": "1,950+ Verified Suppliers | 1,120+ RFQs"
  },
  {
    "id": "cat-bar-accessories",
    "name": "Bar Accessories and Related Products",
    "icon": "GlassWater",
    "image": "https://images.unsplash.com/photo-1563805042-7684c019e1cb?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "Alcohol Meter",
      "Bar Accessories",
      "Bar Sets",
      "Beer Chillers",
      "Beer Dispensers",
      "Beer Glasses",
      "Beer Kegs",
      "Beer Towers",
      "Beverage Dispensers"
    ],
    "count": "1,420+ Verified Suppliers | 890+ RFQs"
  },
  {
    "id": "cat-horticulture",
    "name": "Horticulture - Flowers, Plants & Related Products",
    "icon": "Flower2",
    "image": "https://images.unsplash.com/photo-1541872703-74c5e44368f9?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "Artificial Grass",
      "Artificial Plants",
      "Bonsai Plants",
      "Cut Flowers",
      "Fresh Roses",
      "Greenhouses",
      "Hydroponics Systems",
      "Plant Nursery Pots",
      "Seedling Trays",
      "Succulents"
    ],
    "count": "2,130+ Verified Suppliers | 1,350+ RFQs"
  },
  {
    "id": "cat-automotive",
    "name": "Automotive Parts & Transportation",
    "icon": "Car",
    "image": "https://images.unsplash.com/photo-1486262715619-67b85e0b08d3?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "Forged Alloy Wheels",
      "Turbochargers & Engine Assemblies",
      "Big Brake Kits & Calipers",
      "EV Powertrain & BMS",
      "Carbon Fiber Aero Kits",
      "Automotive Wire Harnesses"
    ],
    "count": "38,400+ Products"
  },
  {
    "id": "cat-electronics",
    "name": "Electronics & Component PCB",
    "icon": "Radio",
    "image": "https://images.unsplash.com/photo-1578844251758-2f71da64c96f?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "Multilayer PCBs",
      "Semiconductors & ICs",
      "Lithium LiFePO4 Batteries",
      "Sensors & Transducers",
      "Power Inverters",
      "SMT Surface Mount Assemblies"
    ],
    "count": "42,100+ Products"
  },
  {
    "id": "cat-chemicals",
    "name": "Chemicals, Polymers & Resins",
    "icon": "FlaskConical",
    "image": "https://images.unsplash.com/photo-1580273916550-e323be2ae537?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "Virgin HDPE / Polypropylene",
      "Industrial Solvents",
      "Titanium Dioxide Pigments",
      "Water Treatment Chemicals",
      "Specialty Adhesives",
      "Agrochemicals"
    ],
    "count": "18,300+ Products"
  },
  {
    "id": "cat-textiles",
    "name": "Textiles, Fabrics & Apparel",
    "icon": "Scissors",
    "image": "https://images.unsplash.com/photo-1508514177221-188b1cf16e9d?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "Organic Cotton Fabrics",
      "Raw Selvedge Denim",
      "Technical Workwear",
      "Polyester Filament Yarn",
      "Non-Woven Geotextiles",
      "Home Textile Linens"
    ],
    "count": "31,500+ Products"
  },
  {
    "id": "cat-medical",
    "name": "Medical Devices & Healthcare",
    "icon": "Stethoscope",
    "image": "https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "Surgical Instruments",
      "Hospital Beds & Equipment",
      "Nitrile Examination Gloves",
      "Diagnostic Test Kits",
      "Orthopedic Titanium Implants",
      "Dental Units"
    ],
    "count": "12,400+ Products"
  },
  {
    "id": "cat-renewable",
    "name": "Renewable Energy & Solar",
    "icon": "Sun",
    "image": "https://images.unsplash.com/photo-1466611653911-95081537e5b7?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "Monocrystalline Solar Panels",
      "Hybrid Solar Inverters",
      "Commercial ESS Battery Packs",
      "Wind Turbine Generators",
      "EV Fast Charging Stations",
      "Solar Water Heaters"
    ],
    "count": "9,700+ Products"
  },
  {
    "id": "cat-packaging",
    "name": "Packaging, Paper & Logistics",
    "icon": "Box",
    "image": "https://images.unsplash.com/photo-1535813547-99c456a41d4a?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "Corrugated Shipping Cartons",
      "Biodegradable Mailers",
      "Glass Cosmetic Bottles",
      "Aluminum Can Packaging",
      "Custom Printed Stand-Up Pouches",
      "Stretch Film Rolls"
    ],
    "count": "14,200+ Products"
  },
  {
    "id": "cat-builders-hardware",
    "name": "Builders Hardware, Construction Material & Equipment",
    "icon": "Building2",
    "image": "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "Aggregates",
      "Angles Frames",
      "Bathroom Accessories",
      "Bathtubs",
      "Blocks Tiles & Slabs",
      "Bricks",
      "Building Construction Machineries and Equipments",
      "Building Fittings",
      "Buildings Sheds & Garages",
      "Cement"
    ],
    "count": "7,000+ Verified Suppliers | 3,760+ RFQs"
  },
  {
    "id": "cat-carpets-floorings",
    "name": "Carpets, Mats, Rugs, Floorings",
    "icon": "Layers",
    "image": "https://images.unsplash.com/photo-1535813547-99c456a41d4a?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "Acrylic Carpet",
      "Area Rugs",
      "Art Rugs",
      "Artificial Grass Mats",
      "Bath Mats",
      "Bath Rugs",
      "Car Mats",
      "Carpet Tack Strip",
      "Carpet Tiles",
      "Carpets"
    ],
    "count": "4,040+ Verified Suppliers | 2,095+ RFQs"
  },
  {
    "id": "cat-elevators-escalators",
    "name": "Elevators & Escalators",
    "icon": "ArrowUpDown",
    "image": "https://images.unsplash.com/photo-1541872703-74c5e44368f9?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "Elevator Parts"
    ],
    "count": "185+ Verified Suppliers | 95+ RFQs"
  },
  {
    "id": "cat-furniture-interior",
    "name": "Furniture, Interior Decoration & Furnishings",
    "icon": "Armchair",
    "image": "https://images.unsplash.com/photo-1535813547-99c456a41d4a?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "Accent Chairs",
      "Acrylic Podiums",
      "Adjustable Height Tables",
      "Adjustable Racks",
      "Advertising Equipments & Materials",
      "Aluminum Furnitures",
      "Antique Furniture",
      "Antique Furnitures",
      "Armrest Chairs",
      "Auditorium Chairs"
    ],
    "count": "2,810+ Verified Suppliers | 1,465+ RFQs"
  },
  {
    "id": "cat-glass-ceramics",
    "name": "Glass & Ceramics",
    "icon": "Layers",
    "image": "https://images.unsplash.com/photo-1567789884554-0b844b597180?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "Bent Glass",
      "Ceramic Cartridge",
      "Ceramic Coasters",
      "Ceramic Colors",
      "Ceramic Fiber",
      "Ceramic Filters",
      "Ceramic Handicrafts",
      "Ceramic Kitchenware",
      "Ceramic Knobs",
      "Ceramic Lamps"
    ],
    "count": "2,435+ Verified Suppliers | 1,245+ RFQs"
  },
  {
    "id": "cat-hvac",
    "name": "Heating, Air Conditioner & Ventilation",
    "icon": "Wind",
    "image": "https://images.unsplash.com/photo-1509391366360-2e959784a276?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "Air Conditioner Parts"
    ],
    "count": "215+ Verified Suppliers | 105+ RFQs"
  },
  {
    "id": "cat-household-merchandise",
    "name": "Household & General Merchandise",
    "icon": "Home",
    "image": "https://images.unsplash.com/photo-1466611653911-95081537e5b7?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "Air Freshners",
      "Baby Bags",
      "Baby Baskets",
      "Baby Bassinet",
      "Baby Bath Tub",
      "Baby Bathrobes",
      "Baby Bibs",
      "Baby Booties",
      "Baby Bottle Accessories",
      "Baby Bottle Brush"
    ],
    "count": "3,350+ Verified Suppliers | 1,675+ RFQs"
  },
  {
    "id": "cat-jute-machinery",
    "name": "Jute - Raw Material, Processed & Related Machinery",
    "icon": "Package",
    "image": "https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "Coir Fibers",
      "Coir Mat",
      "Jute Boards",
      "Jute Machinery",
      "Jute Machinery Spare Parts",
      "Jute Products",
      "Jute Yarn & Fabric",
      "Other Coir Products",
      "Raw Jute"
    ],
    "count": "4,635+ Verified Suppliers | 2,435+ RFQs"
  },
  {
    "id": "cat-raw-wood",
    "name": "Raw wood and wood related products",
    "icon": "Trees",
    "image": "https://images.unsplash.com/photo-1516214104703-d870798883c5?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "Anti Termite Wood Products",
      "Ash Wood",
      "Bamboo",
      "Bamboo Products",
      "Beach Wood",
      "Cedar Wood",
      "Chopsticks",
      "Cork Wood",
      "Ebony Wood",
      "Eucalyptus Wood"
    ],
    "count": "5,740+ Verified Suppliers | 3,045+ RFQs"
  },
  {
    "id": "cat-chemicals-allied",
    "name": "Chemicals & Allied Products",
    "icon": "FlaskConical",
    "image": "https://images.unsplash.com/photo-1508514177221-188b1cf16e9d?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "Acetic Acid",
      "Acetic Acid (Vinegar)",
      "Acetone",
      "Acids",
      "Adhesive Sealants & Lubricants",
      "Agricultural Chemicals",
      "Aldehyde",
      "Alum",
      "Aluminum Oxide",
      "Aluminum Sulfate"
    ],
    "count": "7,210+ Verified Suppliers | 3,850+ RFQs"
  },
  {
    "id": "cat-display-packaging",
    "name": "Display, Printing & Packaging Products",
    "icon": "Printer",
    "image": "https://images.unsplash.com/photo-1513836279014-a89f7a76ae86?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "Acrylic Boxes",
      "Air Bubble Bags",
      "Aluminium Containers",
      "Aluminium Drum & Barrel",
      "Aluminium Foil Tape",
      "Aluminum Foil",
      "BOPP Tape",
      "Baffle Bags",
      "Bakery Bags",
      "Blister Foil"
    ],
    "count": "4,550+ Verified Suppliers | 2,390+ RFQs"
  },
  {
    "id": "cat-industrial-goods",
    "name": "Industrial Goods & Supplies",
    "icon": "Wrench",
    "image": "https://images.unsplash.com/photo-1565043589221-1a6fd9ae45c7?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "Abrasives",
      "Anchors",
      "Battery Scraps",
      "Bearing",
      "Bolts",
      "Cement Bags",
      "Clamps",
      "Clips",
      "Dies & Mouldings",
      "Fasteners"
    ],
    "count": "5,730+ Verified Suppliers | 3,090+ RFQs"
  },
  {
    "id": "cat-industrial-machinery",
    "name": "Industrial Machinery & Plants",
    "icon": "Cog",
    "image": "https://images.unsplash.com/photo-1535813547-99c456a41d4a?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "Automobile Machinery",
      "Bag Machinery",
      "Beverages Machinery",
      "Breweries & Distillery Machinery",
      "CNC Machines & Spare Parts",
      "Ceramic Machine",
      "Charcoal/Briquette Making Machinery",
      "Cigarette Making Machine/Tobacco Processing Machine",
      "Coir Machinery",
      "Dairy & Poultry Equipment"
    ],
    "count": "2,570+ Verified Suppliers | 1,280+ RFQs"
  },
  {
    "id": "cat-marine-equipment",
    "name": "Marine Equipment & Machinery",
    "icon": "Anchor",
    "image": "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "Boats & Vessels",
      "Marine Chemicals",
      "Marine Engines",
      "Marine Equipments & Spare Parts",
      "Marine Oil",
      "Marine Propellers",
      "Marine Safety Products",
      "Marine Valves",
      "Nautical Items",
      "Shipping Machinery Equipment & Spare Parts"
    ],
    "count": "2,350+ Verified Suppliers | 1,175+ RFQs"
  },
  {
    "id": "cat-metal-products",
    "name": "Metal & Metal Products",
    "icon": "Shield",
    "image": "/assets/uploads/trade-heaven-australian-high-cv-thermal-export-co-b89b4f47f6f8.webp",
    "subcategories": [
      "Aluminium Alloy",
      "Aluminium Ash",
      "Aluminium Balls",
      "Aluminium Billets",
      "Aluminium Boring Scrap",
      "Aluminium Bronze Scrap",
      "Aluminium Cable Scrap",
      "Aluminium Can Scrap",
      "Aluminium Casting Scrap",
      "Aluminium Coil Scrap"
    ],
    "count": "9,120+ Verified Suppliers | 4,960+ RFQs"
  },
  {
    "id": "cat-metallic-elements",
    "name": "Metallic Elements",
    "icon": "Shield",
    "image": "https://images.unsplash.com/photo-1565043589221-1a6fd9ae45c7?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "Mercury"
    ],
    "count": "65+ Verified Suppliers | 30+ RFQs"
  },
  {
    "id": "cat-mining-metallurgy",
    "name": "Mining & Metallurgy",
    "icon": "Pickaxe",
    "image": "https://images.unsplash.com/photo-1535813547-99c456a41d4a?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "Antimony Ore",
      "Asbestos",
      "Barite Ore",
      "Bauxite & Aluminium Ore",
      "Bentonite",
      "Chrome Ore",
      "Clay",
      "Coltan Tantalite Ore",
      "Copper Ore",
      "Dolomite"
    ],
    "count": "8,880+ Verified Suppliers | 4,820+ RFQs"
  },
  {
    "id": "cat-non-metallic",
    "name": "Non Metallic Elements",
    "icon": "Layers",
    "image": "https://images.unsplash.com/photo-1504917599217-d4dc5ebe6122?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "Silicon",
      "Silicon Plates",
      "Silicon Sealants",
      "Silicon Sheets",
      "Silicon Tubes",
      "Silicon Wafer",
      "Sulphur"
    ],
    "count": "4,770+ Verified Suppliers | 2,540+ RFQs"
  },
  {
    "id": "cat-paper-products",
    "name": "Paper & Paper Products",
    "icon": "FileText",
    "image": "https://tradeheaven.net/assets/uploads/vecteezy_cargo-tanker-ship-marine-vessel-docking-and-oversea-berth_8017034_96d25d6f.jpg",
    "subcategories": [
      "ATM Paper Rolls",
      "Absorbent Paper",
      "Adhesive Paper",
      "Air Filter Paper",
      "Anti Rust Paper",
      "Art Paper",
      "Backing Paper",
      "Billing Paper Rolls",
      "Bituminised Waterproof Paper",
      "Bleached Paper"
    ],
    "count": "4,110+ Verified Suppliers | 2,160+ RFQs"
  },
  {
    "id": "cat-petroleum-oil",
    "name": "Petroleum, Oil & Related Products",
    "icon": "Fuel",
    "image": "https://images.unsplash.com/photo-1578844251758-2f71da64c96f?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "A1 Jet Fuel",
      "Asphalt",
      "Automotive Diesel",
      "Automotive Diesel EN590",
      "Aviation Fuel Oil",
      "Base Oil",
      "Biodiesel",
      "Biodiesel EN590",
      "Bitumen",
      "Bitumen Asphalt"
    ],
    "count": "14,340+ Verified Suppliers | 8,000+ RFQs"
  },
  {
    "id": "cat-plastic-products",
    "name": "Plastic Products",
    "icon": "Box",
    "image": "https://images.unsplash.com/photo-1580273916550-e323be2ae537?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "Bio-Degradable Plastic Product",
      "Injection Moulded Products",
      "Plastic Items",
      "Plastic Moulds",
      "Plastic Raw Materials",
      "Plastic Scrap",
      "Plastic Sheets Laminates",
      "Recycled Plastic"
    ],
    "count": "6,030+ Verified Suppliers | 3,300+ RFQs"
  },
  {
    "id": "cat-power-plants",
    "name": "Power Plants",
    "icon": "Zap",
    "image": "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "Power Plant Spares"
    ],
    "count": "160+ Verified Suppliers | 80+ RFQs"
  },
  {
    "id": "cat-refrigeration-storage",
    "name": "Refrigeration, Cold Storage",
    "icon": "Snowflake",
    "image": "https://images.unsplash.com/photo-1494412574643-ff11b0a5c1c3?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "Compressors",
      "Refrigerator Tubes"
    ],
    "count": "900+ Verified Suppliers | 475+ RFQs"
  },
  {
    "id": "cat-rubber-items",
    "name": "Rubber & Related Items",
    "icon": "CircleDot",
    "image": "https://images.unsplash.com/photo-1504917599217-d4dc5ebe6122?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "Raw Rubber",
      "Rubber Items",
      "Rubber Machinery",
      "Rubber Scrap",
      "Synthetic Rubber"
    ],
    "count": "3,180+ Verified Suppliers | 1,705+ RFQs"
  },
  {
    "id": "cat-tools-instruments",
    "name": "Tools & Instruments",
    "icon": "Hammer",
    "image": "https://images.unsplash.com/photo-1565043589221-1a6fd9ae45c7?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "Axe",
      "Dutch Hoe",
      "Farmer Tools",
      "Fork Jembe",
      "Garden Hose",
      "Garden Tools",
      "Hand Trowel",
      "Hoe",
      "Knapsack Sprayer",
      "Lawn Mower"
    ],
    "count": "2,460+ Verified Suppliers | 1,280+ RFQs"
  },
  {
    "id": "cat-transportation-components",
    "name": "Transportation - Air, Rail, Auto Components",
    "icon": "Plane",
    "image": "https://images.unsplash.com/photo-1565043589221-1a6fd9ae45c7?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "Aeroplane Models",
      "Aerospace - Commercial & Military",
      "Aircraft",
      "Aircraft & Aerospace",
      "Aircraft Engines & Spares",
      "Ambulances Special Purpose Vehicles",
      "Auto Rickshaw & Spare Parts",
      "Automobile Body Parts",
      "Automobile Bolts Nuts Springs & Bearings",
      "Automobile Brakes & Spare Parts"
    ],
    "count": "2,745+ Verified Suppliers | 1,465+ RFQs"
  },
  {
    "id": "cat-fuel-energy-resources",
    "name": "Fuel & Energy Resources",
    "icon": "Fuel",
    "image": "https://images.unsplash.com/photo-1600189020840-e9918c25269d?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "Activated Carbon from Charcoal",
      "Activated Charcoal",
      "Agricultural Diesel",
      "Anthracite Coal",
      "Automotive Diesel Fuel",
      "B100 Biodiesel",
      "BBQ Charcoal",
      "BS IV Diesel",
      "BS VI Diesel",
      "Bamboo Charcoal"
    ],
    "count": "8,045+ Verified Suppliers | 4,683+ RFQs"
  },
  {
    "id": "cat-hotel-restaurant",
    "name": "Hotel & Restaurant - Equipments & Products",
    "icon": "UtensilsCrossed",
    "image": "https://images.unsplash.com/photo-1516214104703-d870798883c5?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "PPE Equipment & Safety",
      "Cleaning Supplies & Chemicals",
      "Foodservice Disposables",
      "Janitorial & Housekeeping",
      "Restaurant & Kitchen Supplies",
      "Office & Stationery Supplies",
      "Storm & Emergency Supplies",
      "Tactical & Duty Gear",
      "Catering Equipments",
      "Commercial Cookware & Gastronorm Pans",
      "Hotel Amenities & Toiletries",
      "Commercial Linens & Towels"
    ],
    "count": "3,845+ Verified Suppliers | 2,190+ RFQs"
  },
  {
    "id": "cat-information-databases",
    "name": "Information Databases",
    "icon": "FileText",
    "image": "https://images.unsplash.com/photo-1590490360182-c33d57733427?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "Venture Capital Directories"
    ],
    "count": "42+ Verified Suppliers | 28+ RFQs"
  },
  {
    "id": "cat-medical-healthcare",
    "name": "Medical & HealthCare",
    "icon": "Stethoscope",
    "image": "https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "1 Ply Face Mask",
      "2 Ply Face Mask",
      "3 Ply Face Mask",
      "4 Ply Face Mask",
      "5 Ply Face Mask",
      "Acupuncture Products",
      "Anti Virus Face Mask",
      "Arm Pads",
      "Aromatherapy Products",
      "Autoclaves"
    ],
    "count": "3,248+ Verified Suppliers | 1,845+ RFQs"
  },
  {
    "id": "cat-office-stationery",
    "name": "Office Equipment, Stationery & Supplies",
    "icon": "Printer",
    "image": "https://images.unsplash.com/photo-1579684385127-1ef15d508118?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "Paper Shredder Paper Trimmers",
      "Stationery"
    ],
    "count": "420+ Verified Suppliers | 227+ RFQs"
  },
  {
    "id": "cat-pollution-control",
    "name": "Pollution Control Equipments",
    "icon": "Wind",
    "image": "https://images.unsplash.com/photo-1509391366360-2e959784a276?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "Air Filters",
      "Air Fresheners"
    ],
    "count": "435+ Verified Suppliers | 240+ RFQs"
  },
  {
    "id": "cat-safety-security-equipment",
    "name": "Safety & Security Equipment",
    "icon": "Shield",
    "image": "https://images.unsplash.com/photo-1466611653911-95081537e5b7?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "Army & Police Equipment",
      "CCTV & Accessories",
      "Fire Extinguishers & Products",
      "Safes & Lockers",
      "Surveillance Equipments"
    ],
    "count": "2,650+ Verified Suppliers | 1,540+ RFQs"
  },
  {
    "id": "cat-arts-antiques",
    "name": "Arts & Antiques",
    "icon": "Coins",
    "image": "https://images.unsplash.com/photo-1466611653911-95081537e5b7?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "Old Coin"
    ],
    "count": "85+ Verified Suppliers | 48+ RFQs"
  },
  {
    "id": "cat-books-music-entertainment",
    "name": "Books, Magazines, Music & Entertainment",
    "icon": "Music",
    "image": "https://images.unsplash.com/photo-1541872703-74c5e44368f9?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "Accordion",
      "Acoustic Guitar",
      "Books, Textbooks & Magazines",
      "Clarinet",
      "Dholak",
      "Drum",
      "Educational Material & Equipments",
      "Electric Guitar",
      "Flute",
      "Harmonica"
    ],
    "count": "2,367+ Verified Suppliers | 1,316+ RFQs"
  },
  {
    "id": "cat-cosmetics-toiletries",
    "name": "Cosmetics, Toiletries & Hygiene Products",
    "icon": "Heart",
    "image": "https://images.unsplash.com/photo-1565043589221-1a6fd9ae45c7?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "Aftershave Lotions",
      "Agarwood Oil (Oud Oil)",
      "Alcohol Based Hand Sanitizer",
      "Alcohol Disinfectant Wipes",
      "Anti Aging Creams",
      "Antibacterial Hand Wash",
      "Antibacterial Wipes",
      "Antiseptic Wipes",
      "Argan Oil",
      "Artificial Nails"
    ],
    "count": "5,300+ Verified Suppliers | 3,170+ RFQs"
  },
  {
    "id": "cat-fitness-sports",
    "name": "Fitness Equipment & Sports Goods",
    "icon": "Dumbbell",
    "image": "https://images.unsplash.com/photo-1541872703-74c5e44368f9?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "Acupressure And Massage Balls",
      "Acupressure Rollers",
      "Archery Bows",
      "Archery Accessories",
      "Archery Arrows",
      "Badminton Accessories",
      "Badminton Net",
      "Badminton Rackets",
      "Badminton Shuttlecock",
      "Baseball Accessories"
    ],
    "count": "2,660+ Verified Suppliers | 1,540+ RFQs"
  },
  {
    "id": "cat-gems-jewellery",
    "name": "Gems & Jewellery",
    "icon": "Gem",
    "image": "https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "Agate Stones",
      "Amber Gemstones",
      "Amethyst Stones",
      "Anklets",
      "Aquamarine Gemstones",
      "Aquamarine Stones",
      "Artificial Anklets",
      "Artificial Bangles",
      "Artificial Bracelets",
      "Artificial Brooches"
    ],
    "count": "3,270+ Verified Suppliers | 1,890+ RFQs"
  },
  {
    "id": "cat-handicrafts-decorative",
    "name": "Handicrafts, Gifts & Decorative",
    "icon": "Gift",
    "image": "https://images.unsplash.com/photo-1513836279014-a89f7a76ae86?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "Aluminum Handicrafts",
      "Artificial Flower",
      "Bamboo Handicrafts",
      "Bone Handicrafts",
      "Brass Handicrafts",
      "Candle Holder",
      "Candles",
      "Cane Handicrafts",
      "Christmas Tree & Decoratives",
      "Clay Handicrafts"
    ],
    "count": "4,150+ Verified Suppliers | 2,437+ RFQs"
  },
  {
    "id": "cat-leather-products",
    "name": "Leather & Leather Products",
    "icon": "Briefcase",
    "image": "https://images.unsplash.com/photo-1542601906990-b4d3fb778b09?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "Animal Leather",
      "Bonded Leather",
      "Buffalo Leather",
      "Chamois Leather",
      "Cow Leather",
      "Crocodile Leather",
      "Emu Leather",
      "Finished Leather",
      "Foam Leather",
      "Goat Leather"
    ],
    "count": "4,615+ Verified Suppliers | 2,756+ RFQs"
  },
  {
    "id": "cat-pets-supplies",
    "name": "Pets & Pet Supplies",
    "icon": "Dog",
    "image": "https://images.unsplash.com/photo-1558769132-cb1aea458c5e?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "Animal Food",
      "Aquariums & Equipments",
      "Dog Clothing & Strapping",
      "Horse Equipments, Saddles & Tacks",
      "Pet Cages",
      "Pet Clothings",
      "Pet Feeders",
      "Pet Homes",
      "Pet Straps",
      "Pet Toys"
    ],
    "count": "3,990+ Verified Suppliers | 2,440+ RFQs"
  },
  {
    "id": "cat-photographic-optical",
    "name": "Photographic & Optical Equipment",
    "icon": "Camera",
    "image": "https://images.unsplash.com/photo-1489987707025-afc232f7ea0f?w=800&auto=format&fit=crop&q=80",
    "subcategories": [
      "Optical Brightening Agent",
      "Optical Lenses",
      "Optical Machinery & Equipment",
      "Photo Film Roll",
      "Photographic Equipment",
      "Spectacle Frames",
      "Spectacles, Sunglasses & Accessories"
    ],
    "count": "3,095+ Verified Suppliers | 1,835+ RFQs"
  },
  {
    "id": "cat-textiles-apparel-footwear",
    "name": "Textiles, Garment, Fashion Accessories & Footwear",
    "icon": "Shirt",
    "image": "/assets/uploads/trade-heaven-custom-private-label-full-grain-cowh-a43b7b7269e6.webp",
    "subcategories": [
      "Leather Belt",
      "Genuine Leather Belt",
      "Abaya",
      "Acrylic Fiber",
      "Acrylic Yarn",
      "Activewear",
      "Air Bags",
      "Apparel, Clothing & Garments",
      "Aprons",
      "Artificial Jewelry",
      "Asbestos Fiber",
      "Baby Accessories"
    ],
    "count": "5,680+ Verified Suppliers | 3,425+ RFQs"
  }
];
