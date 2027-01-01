import type { DetailedBuyerProfile } from '../types';

/**
 * Verified-capability buyer seed (generated 2027-01-01).
 * Source dataset: crm/buyer-discovery-2027-01-01/verified-buyers-2027-01-01.csv
 * (124 rows; internal CRM-only fields intentionally omitted)
 * plus web-checked germanium / sugar / coffee capability rows with exact source URLs.
 *
 * HONESTY RULE: these are companies whose product capability was checked against a
 * public source. They are NOT confirmed live RFQs and must never be labelled as such.
 * Contacts stay gated behind securityService.gateBuyerProfile / PremiumContactGate.
 */
export const CAPABILITY_BADGE = 'Capability checked \u00b7 Not a live RFQ';

export interface VerifiedCapabilityRow {
  category: string; company: string; country: string; product: string;
  capability: string; email: string; phone: string; website: string; source: string;
}

/*ROWS_START*/
const ROWS: VerifiedCapabilityRow[] = [
 {
  "category": "Generators",
  "company": "Energy Turbine Breakers",
  "country": "USA",
  "product": "Used/surplus diesel & gas generators",
  "capability": "20kW-4MW any condition worldwide",
  "email": "sales@etbreakers.com",
  "phone": "(832) 499-0058",
  "website": "energyturbinebreakers.com",
  "source": "https://energyturbinebreakers.com/generators/diesel-generators"
 },
 {
  "category": "Generators",
  "company": "Quantum Technology",
  "country": "USA",
  "product": "Used industrial generators",
  "capability": "20kW-3.5+MW fleets",
  "email": "info@quantumtechnology.net",
  "phone": "610-668-2650",
  "website": "quantumtechnology.net",
  "source": "https://quantumtechnology.net/generators-used/"
 },
 {
  "category": "Generators",
  "company": "Global Power Supply",
  "country": "USA",
  "product": "Used/surplus generators buyback",
  "capability": "100kW+ nationwide",
  "email": "info@globalpwr.com",
  "phone": "800-706-0906",
  "website": "globalpwr.com",
  "source": "https://www.globalpwr.com/we-buy-generators/"
 },
 {
  "category": "Generators",
  "company": "Generator Source",
  "country": "USA",
  "product": "Buys/sells/rents generators",
  "capability": "20kW-4MW+",
  "email": "info@generatorsource.com",
  "phone": "877-866-6895",
  "website": "generatorsource.com",
  "source": "https://generatorsource.com/wp-content/uploads/2026/06/Critical-Power-Brochure-2026.pdf"
 },
 {
  "category": "Generators",
  "company": "Mustang Cat",
  "country": "USA",
  "product": "Used/surplus gensets",
  "capability": "Any brand/condition worldwide",
  "email": "usedpower@mustangcat.com",
  "phone": "(713) 452-7010",
  "website": "mustangpowersystems.com",
  "source": "https://mustangpowersystems.com/webuy/"
 },
 {
  "category": "Generators",
  "company": "Nation Demo",
  "country": "USA",
  "product": "Used/surplus gensets",
  "capability": "Single to full inventory",
  "email": "sales@nationdemo.com",
  "phone": "817-675-6543",
  "website": "nationdemo.com",
  "source": "https://www.nationdemo.com/generators/"
 },
 {
  "category": "Generators",
  "company": "Turnkey Industries",
  "country": "USA",
  "product": "Industrial generators",
  "capability": "25kW-4500kW",
  "email": "sales@turnkey-industries.com",
  "phone": "713-823-0890",
  "website": "turnkey-industries.com",
  "source": "https://turnkey-industries.com/multiquip-dca70ssiu4f-trailer-mounted-diesel-generator-32"
 },
 {
  "category": "Generators",
  "company": "FW Power",
  "country": "UK",
  "product": "Used diesel generators",
  "capability": "6-2500kVA UK-wide",
  "email": "sales@fwpower.co.uk",
  "phone": "+44 1829 863497",
  "website": "fwpower.co.uk",
  "source": "https://www.fwpower.co.uk/sell-your-generators"
 },
 {
  "category": "Generators",
  "company": "Standby Power Solutions",
  "country": "UK",
  "product": "Used diesel generators",
  "capability": "10-4000kVA",
  "email": "sales@standbypowersolutions.co.uk",
  "phone": "+44 1733 590004",
  "website": "standbypowersolutions.co.uk",
  "source": "https://www.standbypowersolutions.co.uk/sell-your-generator/"
 },
 {
  "category": "Generators",
  "company": "Generators For Export",
  "country": "UK",
  "product": "Used generators export",
  "capability": "Single to fleet",
  "email": "sales@gfe.uk.com",
  "phone": "+44 1386 553344",
  "website": "generatorsforexport.com",
  "source": "https://generatorsforexport.com/pages/generators-wanted"
 },
 {
  "category": "Generators",
  "company": "Used Generator Trader",
  "country": "UK",
  "product": "Used diesel generators",
  "capability": "10-2500kVA+",
  "email": "info@ugtgenerators.com",
  "phone": "+44 121 517 0315",
  "website": "usedgenset.com",
  "source": "https://www.usedgenset.com/"
 },
 {
  "category": "Generators",
  "company": "Industrial Generator Buyers",
  "country": "USA",
  "product": "Used industrial generators",
  "capability": "50kW-2MW+",
  "email": "electricalequipmentbuyers@gmail.com",
  "phone": "954-740-1983",
  "website": "industrialgeneratorbuyers.com",
  "source": "https://industrialgeneratorbuyers.com/locations/minnesota"
 },
 {
  "category": "Generators",
  "company": "Reusable Surplus Inc",
  "country": "USA",
  "product": "Surplus generators buyback",
  "capability": "Units to inventories",
  "email": "reusablesurplusinc@gmail.com",
  "phone": "(812) 774-0433",
  "website": "reusablesurplusinc.net",
  "source": "https://reusablesurplusinc.net/our-company/"
 },
 {
  "category": "Generators",
  "company": "Industrial Equipment Buyer",
  "country": "USA",
  "product": "Used generators",
  "capability": "Central Florida",
  "email": "ind.equipmentbuyer@gmail.com",
  "phone": "+1 321-977-1194",
  "website": "industrialequipmentbuyer.com",
  "source": "https://industrialequipmentbuyer.com/sell-generator-central-florida/"
 },
 {
  "category": "Generators",
  "company": "Worldwide Power Products",
  "country": "USA",
  "product": "New/used generators rental",
  "capability": "20kW-3300kW hundreds stock",
  "email": "",
  "phone": "1-713-434-2300",
  "website": "wpowerproducts.com",
  "source": "https://www.wpowerproducts.com/about-us/"
 },
 {
  "category": "Generators",
  "company": "Equipment Supply Canada",
  "country": "Canada",
  "product": "New/used generators",
  "capability": "4kW-2MW+",
  "email": "sales@equipmentsupplycanada.ca",
  "phone": "250-815-5085",
  "website": "equipmentsupplycanada.ca",
  "source": "https://www.equipmentsupplycanada.ca/"
 },
 {
  "category": "Generators",
  "company": "NexSource Power",
  "country": "Canada",
  "product": "Used/new generators rental",
  "capability": "Used sets Red Deer",
  "email": "info@nexsourcepower.com",
  "phone": "(403) 887-4567",
  "website": "nexsourcepower.com",
  "source": "https://nexsourcepower.com/used-generators-for-sale/diesel/"
 },
 {
  "category": "Generators",
  "company": "Ring Power",
  "country": "USA",
  "product": "Cat generators rental/used",
  "capability": "5-5720kW",
  "email": "info@ringpower.com",
  "phone": "904-737-7730",
  "website": "ringpower.com",
  "source": "https://ringpower.com/power-systems/"
 },
 {
  "category": "Generators",
  "company": "Energy Systems",
  "country": "USA",
  "product": "Generac industrial/rental",
  "capability": "15kW-3250kW",
  "email": "info@energysystems.com",
  "phone": "1-800-845-8519",
  "website": "energysystems.com",
  "source": "https://energysystems.com/locations/southwest/"
 },
 {
  "category": "Generators",
  "company": "360 Energy Solutions",
  "country": "USA",
  "product": "Generator rental/used",
  "capability": "20kW-2000kW Miami",
  "email": "info@360energysolutions.net",
  "phone": "(786) 348-2156",
  "website": "360energysolutions.net",
  "source": "http://www.360energysolutions.net/miami-generator-shop/generator-rental-aventura.html"
 },
 {
  "category": "Generators",
  "company": "Trinity Power Rentals",
  "country": "Canada",
  "product": "Generator rentals",
  "capability": "MW scale projects",
  "email": "",
  "phone": "1-888-758-4646",
  "website": "trinitypower.com",
  "source": "https://trinitypower.com/about/"
 },
 {
  "category": "Generators",
  "company": "Power House Generators",
  "country": "USA",
  "product": "Generator sales/rentals",
  "capability": "20kW-2MW+ NY/NJ",
  "email": "",
  "phone": "877-322-0678",
  "website": "phgenerators.com",
  "source": "https://phgenerators.com/"
 },
 {
  "category": "Generators",
  "company": "Foley Inc",
  "country": "USA",
  "product": "Cat power/used",
  "capability": "NJ/PA/DE dealer",
  "email": "",
  "phone": "732-885-3113",
  "website": "foleyinc.com",
  "source": "https://www.foleyinc.com/power/"
 },
 {
  "category": "Fuel/Fertilizer",
  "company": "Enemed Co Ltd",
  "country": "Malta",
  "product": "EN590 Jet A1 Avgas",
  "capability": "Licensed importer/wholesaler",
  "email": "info@enemed.com.mt",
  "phone": "",
  "website": "",
  "source": "https://www.rews.org.mt/wp-content/uploads/2025/10/Website-list-of-Authorised-Providers-general-email-Importers_wholesalers-of-petroleum-21.10.2025.pdf"
 },
 {
  "category": "Fuel/Fertilizer",
  "company": "Attard Petroleum Services",
  "country": "Malta",
  "product": "EN590 Jet A1 gasoil",
  "capability": "Licensed importer",
  "email": "secretary2@asl-shell.com",
  "phone": "",
  "website": "",
  "source": "https://www.rews.org.mt/wp-content/uploads/2025/10/Website-list-of-Authorised-Providers-general-email-Importers_wholesalers-of-petroleum-21.10.2025.pdf"
 },
 {
  "category": "Fuel/Fertilizer",
  "company": "Falzon Fuel Services",
  "country": "Malta",
  "product": "EN590 Jet fuel gasoil",
  "capability": "Licensed importer",
  "email": "corporate@falzongroup.com",
  "phone": "",
  "website": "",
  "source": "https://www.rews.org.mt/wp-content/uploads/2025/10/Website-list-of-Authorised-Providers-general-email-Importers_wholesalers-of-petroleum-21.10.2025.pdf"
 },
 {
  "category": "Fuel/Fertilizer",
  "company": "Liquigas Malta",
  "country": "Malta",
  "product": "LPG",
  "capability": "Licensed importer",
  "email": "info@liquigasmalta.com",
  "phone": "",
  "website": "",
  "source": "https://www.rews.org.mt/wp-content/uploads/2025/10/Website-list-of-Authorised-Providers-general-email-Importers_wholesalers-of-petroleum-21.10.2025.pdf"
 },
 {
  "category": "Fuel/Fertilizer",
  "company": "Easygas Malta",
  "country": "Malta",
  "product": "LPG",
  "capability": "Licensed importer",
  "email": "info@easygas.com",
  "phone": "",
  "website": "",
  "source": "https://www.rews.org.mt/wp-content/uploads/2025/10/Website-list-of-Authorised-Providers-general-email-Importers_wholesalers-of-petroleum-21.10.2025.pdf"
 },
 {
  "category": "Fuel/Fertilizer",
  "company": "PH Borg Ltd",
  "country": "Malta",
  "product": "EN590 gasoil",
  "capability": "Licensed importer",
  "email": "info@phborgltd.com",
  "phone": "",
  "website": "",
  "source": "https://www.rews.org.mt/wp-content/uploads/2025/10/Website-list-of-Authorised-Providers-general-email-Importers_wholesalers-of-petroleum-21.10.2025.pdf"
 },
 {
  "category": "Fuel/Fertilizer",
  "company": "OilMaxx",
  "country": "UK",
  "product": "DERV red diesel HVO",
  "capability": "Bulk up to 36500L drops",
  "email": "info@oilmaxx.co.uk",
  "phone": "0330 232 0101",
  "website": "oilmaxx.co.uk",
  "source": "https://oilmaxx.co.uk/for-business/"
 },
 {
  "category": "Fuel/Fertilizer",
  "company": "LubiQ Fuels",
  "country": "UK",
  "product": "EN590 DERV HVO",
  "capability": "500-36000L+ drops",
  "email": "oil@lubiq.uk",
  "phone": "01324 309100",
  "website": "lubiq.uk",
  "source": "https://lubiq.uk/category/news/page/4/"
 },
 {
  "category": "Fuel/Fertilizer",
  "company": "Morgan Fuels",
  "country": "UK/Ireland",
  "product": "Diesel gas oil bulk",
  "capability": "24 depots 7500 sites",
  "email": "info@morganfuels.com",
  "phone": "028 3084 8365",
  "website": "morganfuels.com",
  "source": "https://newrychamber.com/member/morgan-fuels/"
 },
 {
  "category": "Fuel/Fertilizer",
  "company": "Local Fuels",
  "country": "Ireland",
  "product": "Auto diesel gas oil kerosene",
  "capability": "Regional bulk",
  "email": "sales@localfuels.ie",
  "phone": "0818 350 650",
  "website": "localfuels.ie",
  "source": "https://www.localfuels.ie/"
 },
 {
  "category": "Fuel/Fertilizer",
  "company": "Catom PDM",
  "country": "Netherlands",
  "product": "Diesel petrol gas oil",
  "capability": "Wholesaler open market",
  "email": "info@catompdm.nl",
  "phone": "+31 76 523 28 11",
  "website": "",
  "source": "https://www.crunchbase.com/organization/catom-pdm"
 },
 {
  "category": "Fuel/Fertilizer",
  "company": "Weert Ihnen",
  "country": "Germany",
  "product": "Diesel fuel oil marine",
  "capability": "9000cbm tank farm importer",
  "email": "info@weert-ihnen.de",
  "phone": "04921 92 75-0",
  "website": "weertihnen.de",
  "source": "https://regisonline.de/r3/rest/pdf/?profile=UNT-23490&client=https%3A%2F%2Fregisonline.de%2Fclient%2F&customer=regis&rs=unt&locale=en&duration=10000"
 },
 {
  "category": "Fuel/Fertilizer",
  "company": "Alpetrol",
  "country": "Poland",
  "product": "LPG",
  "capability": "3000t storage 35000t/mo",
  "email": "office@alpetrol.pl",
  "phone": "+48 51 833 30 23",
  "website": "alpetrol.pl",
  "source": "https://alpetrol.pl/en/offer/"
 },
 {
  "category": "Fuel/Fertilizer",
  "company": "Danske Gas",
  "country": "Poland",
  "product": "LPG propane butane",
  "capability": "Wholesale min20t seaborne",
  "email": "",
  "phone": "+48 22 490 8000",
  "website": "danskegas.com",
  "source": "https://danskegas.com/en/lpg"
 },
 {
  "category": "Fuel/Fertilizer",
  "company": "Ukr Euro Trade Oil",
  "country": "Ukraine",
  "product": "Diesel LPG gasoline",
  "capability": "Direct importer min5000L",
  "email": "ukreurotrade.oil@gmail.com",
  "phone": "+38 099 799 7777",
  "website": "ueto.com.ua",
  "source": "https://www.ueto.com.ua/en.html"
 },
 {
  "category": "Fuel/Fertilizer",
  "company": "Rectory Gas Supplies",
  "country": "UK",
  "product": "Bulk LPG",
  "capability": "Independent distributor",
  "email": "info@rectorygassupplies.co.uk",
  "phone": "01759 371 305",
  "website": "rectorygassupplies.co.uk",
  "source": "https://rectorygassupplies.co.uk"
 },
 {
  "category": "Fuel/Fertilizer",
  "company": "Northern Energy",
  "country": "UK",
  "product": "Bulk LPG heating oil",
  "capability": "Bulk distributor",
  "email": "helplpg@northernenergy.co.uk",
  "phone": "01423 772 789",
  "website": "northernenergy.co.uk",
  "source": "https://www.northernenergy.co.uk/news/buying-bulk-lpg-helpful-guide/"
 },
 {
  "category": "Fuel/Fertilizer",
  "company": "Vexon Oil and Gas",
  "country": "USA",
  "product": "ULSD gasoline LPG",
  "capability": "ULSD cargoes 100k bbl min",
  "email": "info@vexonoilandgas.com",
  "phone": "+1 281-854-2354",
  "website": "vexonoilandgas.com",
  "source": "https://vexonoilandgas.com/"
 },
 {
  "category": "Fuel/Fertilizer",
  "company": "American Energy Supply Co",
  "country": "USA",
  "product": "ULSD biodiesel",
  "capability": "Bulk PA/DE/MD",
  "email": "info@fueloilnow.com",
  "phone": "(610) 494-4874",
  "website": "fueloilnow.com",
  "source": "https://fueloilnow.com/on-road-diesel/"
 },
 {
  "category": "Fuel/Fertilizer",
  "company": "Lambert Oil",
  "country": "Canada",
  "product": "Diesel heating oil",
  "capability": "Bulk Ontario",
  "email": "info@lambertoil.ca",
  "phone": "416-531-1158",
  "website": "lambertoil.ca",
  "source": "https://lambertoil.ca/services/fuel-delivery-service/"
 },
 {
  "category": "Fuel/Fertilizer",
  "company": "Northwest Propane Gas",
  "country": "USA",
  "product": "LPG wholesale",
  "capability": "Transport load TX",
  "email": "order@northwestpropane.com",
  "phone": "800-274-6121",
  "website": "northwestpropane.com",
  "source": "https://northwestpropane.com/wholesale-services/"
 },
 {
  "category": "Fuel/Fertilizer",
  "company": "NGL Supply Wholesale",
  "country": "USA",
  "product": "LPG wholesale",
  "capability": "Tulsa supplier",
  "email": "sales@nglep.com",
  "phone": "800-628-2941",
  "website": "nglsupplywholesale.com",
  "source": "https://www.lpgasmagazine.com/2025-suppliers-guide-the-propane-industrys-top-product-sources/2/"
 },
 {
  "category": "Fuel/Fertilizer",
  "company": "Kiros Energy Marketing",
  "country": "Canada",
  "product": "LPG marketing",
  "capability": "Calgary propane",
  "email": "info@kirosenergy.com",
  "phone": "403-910-0570",
  "website": "kirosenergy.com",
  "source": "https://editions.mydigitalpublication.com/publication/?i=814890&p=40&view=issueViewer"
 },
 {
  "category": "Fuel/Fertilizer",
  "company": "American Flight Support",
  "country": "USA",
  "product": "Jet A1 reseller",
  "capability": "Worldwide into-plane",
  "email": "ops@americanflightsupport.com",
  "phone": "+1 888-245-4017",
  "website": "americanflightsupport.com",
  "source": "https://www.americanflightsupport.com/trip-support/aircraft-services/aviation-fuel-supply"
 },
 {
  "category": "Fuel/Fertilizer",
  "company": "ADM Agriculture",
  "country": "UK",
  "product": "Urea 46% fertilizer",
  "capability": "Imported >1Mt via ports",
  "email": "enquiries.adm.agriculture@adm.com",
  "phone": "01427 421200",
  "website": "adm-agri.co.uk",
  "source": "https://www.adm-agri.co.uk/products/fertiliser/"
 },
 {
  "category": "Fuel/Fertilizer",
  "company": "Plater Group",
  "country": "UK",
  "product": "Urea fertilizer chemicals",
  "capability": "UK/EU drums to IBC",
  "email": "enquiries@platergroup.co.uk",
  "phone": "+44 1283 792600",
  "website": "platergroup.co.uk",
  "source": "https://www.platergroup.co.uk/industries/horticulture?page=3"
 },
 {
  "category": "Fuel/Fertilizer",
  "company": "Siman Ltd",
  "country": "Bulgaria",
  "product": "Urea NPK DAP MOP",
  "capability": "Wholesale container+bulk 90 countries",
  "email": "info@siman.bg",
  "phone": "+359 888 804 562",
  "website": "siman.bg",
  "source": "https://siman.bg/products/fertilizers/"
 },
 {
  "category": "Fuel/Fertilizer",
  "company": "AGROFERT Deutschland",
  "country": "Germany",
  "product": "Fertilizer AdBlue",
  "capability": "Distributor Wittenberg",
  "email": "info@agrofert.de",
  "phone": "+49 3594 7919100",
  "website": "agrofert.de",
  "source": "https://www.agrofert.cz/en/our-companies?page=2"
 },
 {
  "category": "Fuel/Fertilizer",
  "company": "GROWMARK",
  "country": "USA",
  "product": "Urea UAN potash phosphates",
  "capability": "4Mt/year distribution",
  "email": "",
  "phone": "(309) 557-6000",
  "website": "growmark.com",
  "source": "https://www.growmark.com/what-we-do/crop-nutrients"
 },
 {
  "category": "Berries/Food",
  "company": "Batch Zero / Diversified Ingredients",
  "country": "USA",
  "product": "Bulk IQF berries cherries",
  "capability": "Wholesale importer manufacturers/foodservice",
  "email": "",
  "phone": "(636) 200-9050",
  "website": "diversifiedingredients.com",
  "source": "https://diversifiedingredients.com/batch-zero/"
 },
 {
  "category": "Berries/Food",
  "company": "Frozen Xpress",
  "country": "USA",
  "product": "IQF berries",
  "capability": "Wholesale importer NY/Miami",
  "email": "hello@frozenxpress.com",
  "phone": "+1 877-237-6936",
  "website": "frozenxpress.com",
  "source": "https://frozenxpress.com/products/iqf-frozen-fruits/"
 },
 {
  "category": "Berries/Food",
  "company": "Crestwood Global LLC",
  "country": "USA",
  "product": "IQF berries purees",
  "capability": "Sample to full container NA/EU",
  "email": "info@crestwoodglobal.com",
  "phone": "",
  "website": "crestwoodglobal.com",
  "source": "https://www.linkedin.com/company/crestwood-global"
 },
 {
  "category": "Berries/Food",
  "company": "Scenic Fruit Company",
  "country": "USA",
  "product": "Frozen berries",
  "capability": "Global freezer network wholesale",
  "email": "info@scenicfruit.com",
  "phone": "(503) 663-3434",
  "website": "scenicfruit.com",
  "source": "https://www.scenicfruit.com/frozen-fruit-and-vegetables.html"
 },
 {
  "category": "Berries/Food",
  "company": "Oregon Fruit Products",
  "country": "USA",
  "product": "Canned/frozen berries purees",
  "capability": "Industrial/foodservice manufacturer",
  "email": "",
  "phone": "503-485-9100",
  "website": "oregonfruit.com",
  "source": "https://oregon-berries.com/wholesale-food-service/"
 },
 {
  "category": "Berries/Food",
  "company": "Brecon Foods",
  "country": "Canada",
  "product": "Frozen fruit IQF berries",
  "capability": "Importer 60 countries 300+ vendors",
  "email": "contact@breconfoods.com",
  "phone": "+1 514-426-8140",
  "website": "breconfoods.com",
  "source": "https://www.breconfoods.com/products/frozen-fruit/"
 },
 {
  "category": "Berries/Food",
  "company": "Alasko Foods Inc",
  "country": "Canada",
  "product": "IQF frozen fruits",
  "capability": "80M+ lbs imports/distribution",
  "email": "",
  "phone": "+1 514-328-6661",
  "website": "alasko.com",
  "source": "http://www.alasko.com/"
 },
 {
  "category": "Berries/Food",
  "company": "Yupi.ca Inc",
  "country": "Canada",
  "product": "Wholesale IQF berries",
  "capability": "BRCGS AA importing 40+ countries",
  "email": "info@yupi.ca",
  "phone": "707-387-9874",
  "website": "yupi.ca",
  "source": "https://www.crunchbase.com/organization/yupi-ca"
 },
 {
  "category": "Berries/Food",
  "company": "MB Global Foods",
  "country": "Canada",
  "product": "Frozen berries",
  "capability": "Importer/exporter NA",
  "email": "hello@mbglobalfoods.com",
  "phone": "",
  "website": "mbglobalfoods.com",
  "source": "https://ca.linkedin.com/company/mb-global-foods"
 },
 {
  "category": "Berries/Food",
  "company": "Defedis",
  "country": "Canada",
  "product": "Frozen berries purees",
  "capability": "Wholesale Quebec/Ontario",
  "email": "info@defedis.com",
  "phone": "450.681.9500",
  "website": "defedis.com",
  "source": "https://defedis.com/products/frozen-foods/"
 },
 {
  "category": "Berries/Food",
  "company": "Mia Food Service Ltd",
  "country": "Canada",
  "product": "Fresh/frozen berries IQF",
  "capability": "Wholesale GTA",
  "email": "sales@miafoodservice.com",
  "phone": "(416) 745-3388",
  "website": "miafoodservice.com",
  "source": "https://www.miafoodservice.com/collections/fruits"
 },
 {
  "category": "Berries/Food",
  "company": "Nature's Touch Frozen Foods",
  "country": "Canada/USA",
  "product": "Frozen berries blends private label",
  "capability": "Largest US retail frozen fruit supplier",
  "email": "",
  "phone": "+1 514-737-7790",
  "website": "naturestouchfrozenfoods.com",
  "source": "https://comments.ustr.gov/sfc/servlet.shepherd/document/download/069SJ00001F3zvlYAB"
 },
 {
  "category": "Berries/Food",
  "company": "Crofter's Food Ltd",
  "country": "Canada",
  "product": "Organic jams preserves co-pack",
  "capability": "NA organic jam manufacturer",
  "email": "",
  "phone": "(705) 746-6301",
  "website": "croftersorganic.com",
  "source": "https://www.zoominfo.com/c/crofters-food-ltd/13451906"
 },
 {
  "category": "Berries/Food",
  "company": "E.D. Smith Foods",
  "country": "Canada",
  "product": "Jams spreads pie fillings",
  "capability": "Manufacturer foodservice/retail",
  "email": "info@edsmith.com",
  "phone": "800-263-9246",
  "website": "edsmith.com",
  "source": "https://www.comanufacturers.com/manufacturers/e-d-smith-foods"
 },
 {
  "category": "Berries/Food",
  "company": "Kiril Mischeff",
  "country": "UK",
  "product": "IQF berries purees juices",
  "capability": "Bulk 10kg cartons manufacturing/foodservice",
  "email": "enquiries@kiril-mischeff.com",
  "phone": "+44 1909 534000",
  "website": "kiril-mischeff.com",
  "source": "https://www.kiril-mischeff.com/product/iqf-blackberries/"
 },
 {
  "category": "Berries/Food",
  "company": "Allfood GmbH",
  "country": "Germany",
  "product": "Frozen fruit raspberries concentrates",
  "capability": "Trader/importer industrial wholesale",
  "email": "info@allfood.de",
  "phone": "+49 89 514 55-0",
  "website": "allfood.de",
  "source": "https://www.allfood.de/en/"
 },
 {
  "category": "Berries/Food",
  "company": "Binder International",
  "country": "Germany",
  "product": "Frozen fruit juices purees",
  "capability": "Global import/export",
  "email": "herrenberg@binder-international.com",
  "phone": "+49 7032 9351 0",
  "website": "binder-international.com",
  "source": "https://www.crunchbase.com/organization/binder-international"
 },
 {
  "category": "Berries/Food",
  "company": "DMH Agrar GmbH",
  "country": "Germany",
  "product": "IQF berries confiture",
  "capability": "Hamburg trading annual contracts",
  "email": "info@dmh-agrar.com",
  "phone": "+49 40-300 39 37-0",
  "website": "dmh-agrar.com",
  "source": "http://www.deutsche-melasse.de/wp/wp-content/uploads/DMH-Presentation-Fruits-2.pdf"
 },
 {
  "category": "Berries/Food",
  "company": "Zentis Fruchtwelt",
  "country": "Germany",
  "product": "Fruit preparations jams fillings",
  "capability": "6 sites 2000 employees",
  "email": "info@zentis.de",
  "phone": "+49 241 4760-0",
  "website": "zentis.de",
  "source": "https://www.zentis.de/en/search/score/desc/0/6/-/"
 },
 {
  "category": "Berries/Food",
  "company": "Schwartauer Werke",
  "country": "Germany",
  "product": "Jams spreads sauces",
  "capability": "German jam leader Hero Group",
  "email": "info@schwartau.de",
  "phone": "+49 451 204 0",
  "website": "schwartau.de",
  "source": "https://hero-group.ch/en/schwartauer-werke"
 },
 {
  "category": "Berries/Food",
  "company": "Hero AG",
  "country": "Switzerland",
  "product": "Fruit spreads jams",
  "capability": "Global manufacturer",
  "email": "info@hero.ch",
  "phone": "+41 62 885 51 11",
  "website": "hero.ch",
  "source": "https://hero-foodservice.com/sites/hero_food_services/files/2024-06/Raspberry%20Fruit%20spread%2028.3G.pdf"
 },
 {
  "category": "Berries/Food",
  "company": "A. Darbo AG",
  "country": "Austria",
  "product": "Jams marmalades fruit prep bulk",
  "capability": "50+ countries bulk MOQ 800kg prep",
  "email": "info@darbo.at",
  "phone": "+43 5242 6951-0",
  "website": "darbo.com",
  "source": "https://darbo.com/en/contact/"
 },
 {
  "category": "Berries/Food",
  "company": "Ardo NV",
  "country": "Belgium",
  "product": "IQF fruit berries mixes",
  "capability": "819000t/year 100+ countries",
  "email": "info@ardo.be",
  "phone": "+32 51 310621",
  "website": "ardo.com",
  "source": "https://www.frozen-goods.com/iqf-frozen-artichoke-suppliers-processors-manufacturers/"
 },
 {
  "category": "Berries/Food",
  "company": "Dirafrost NV",
  "country": "Belgium",
  "product": "IQF fruit purees coulis",
  "capability": "Agrana red fruit specialist",
  "email": "info@dirafrost.be",
  "phone": "+32 13 55 27 01",
  "website": "dirafrost.com",
  "source": "https://freshfromBelgium.com/en/supplier/dirafrost-frozen-fruit-industries-nv"
 },
 {
  "category": "Berries/Food",
  "company": "Storms AS",
  "country": "Norway",
  "product": "IQF berries aseptic fruit jam",
  "capability": "Supplier Norwegian food industry",
  "email": "firmapost@storms.no",
  "phone": "+47 67 17 68 80",
  "website": "storms.no",
  "source": "https://storms.no/en/produkt/frukt-baer-gronnsaker-urter-fryst-aseptisk/"
 },
 {
  "category": "Berries/Food",
  "company": "ELEWA Group BV",
  "country": "Netherlands",
  "product": "Frozen fruit purees jam manufacturers",
  "capability": "NL/Europe manufacturers",
  "email": "info@elewabv.com",
  "phone": "+31 6 86111301",
  "website": "elewabv.com",
  "source": "https://www.linkedin.com/posts/elewa-group-bv_frozenfruit-fruitpuree-juicemanufacturing-activity-7511689694917681153-s44z"
 },
 {
  "category": "Bamboo",
  "company": "amaZulu Inc",
  "country": "USA",
  "product": "Wholesale bamboo poles fencing",
  "capability": "Hundreds to thousands poles FL",
  "email": "info@amazuluinc.com",
  "phone": "(877) 243-5309",
  "website": "amazuluinc.com",
  "source": "https://amazuluinc.com/wholesale-bamboo-poles/"
 },
 {
  "category": "Bamboo",
  "company": "Bamboo Supply Company",
  "country": "USA",
  "product": "Bamboo stakes poles fencing",
  "capability": "FL+WA warehouses nationwide",
  "email": "",
  "phone": "(863) 644-9087",
  "website": "bamboosupply.net",
  "source": "https://www.showcasetexas.org/store/p/12020-Bamboo-Supply-Company.aspx"
 },
 {
  "category": "Bamboo",
  "company": "Smartcrop",
  "country": "USA",
  "product": "Commercial bamboo poles Asper Guadua",
  "capability": "Container loads custom cuts",
  "email": "info@smartcropusa.com",
  "phone": "(954) 302-2529",
  "website": "smartcropusa.com",
  "source": "https://www.smartcropusa.com/post/treated-processed-bamboo-supply"
 },
 {
  "category": "Bamboo",
  "company": "DLH Western",
  "country": "USA",
  "product": "Bamboo stakes poles fence rolls",
  "capability": "Volume packs US freight",
  "email": "support@dlhwestern.com",
  "phone": "+1 281-790-9768",
  "website": "dlhwestern.com",
  "source": "https://dlhwestern.com/?view=wholesale"
 },
 {
  "category": "Bamboo",
  "company": "Bamboo Creasian Inc",
  "country": "USA",
  "product": "Wholesale bamboo poles 1-6in fencing",
  "capability": "CA warehouse 50 states bundles",
  "email": "sales@bamboocreasian.com",
  "phone": "714-846-2159",
  "website": "bamboocreasian.com",
  "source": "https://www.bamboocreasian.com/bamboopole.html"
 },
 {
  "category": "Bamboo",
  "company": "Sunset Bamboo",
  "country": "USA",
  "product": "Bamboo poles fencing",
  "capability": "Nationwide packs",
  "email": "sunsetbamboo@yahoo.com",
  "phone": "1-951-662-3472",
  "website": "sunsetbamboo.com",
  "source": "https://sunsetbamboo.com/products/1-25-x-5-poles-speckled-10-poles"
 },
 {
  "category": "Bamboo",
  "company": "Master Garden Products",
  "country": "USA",
  "product": "Bamboo fence panels garden",
  "capability": "OEM container WA",
  "email": "",
  "phone": "1-800-574-7248",
  "website": "mastergardenproducts.com",
  "source": "https://www.mastergardenproducts.com/bamboofencesandmore.htm"
 },
 {
  "category": "Bamboo",
  "company": "Cali Bamboo",
  "country": "USA",
  "product": "Bamboo fencing poles paneling",
  "capability": "Manufacturer NA",
  "email": "",
  "phone": "1-888-788-2254",
  "website": "calibamboo.com",
  "source": "https://www.prweb.com/releases/cali_bamboo_introduces_online_shopping_for_bamboo_fencing/prweb12750064.htm"
 },
 {
  "category": "Bamboo",
  "company": "Cape May Bamboo Farms",
  "country": "USA",
  "product": "Bamboo poles fencing construction",
  "capability": "Grower-wholesaler NJ",
  "email": "Info@CapeMayBamboo.com",
  "phone": "856-204-2037",
  "website": "CapeMayBamboo.com",
  "source": "https://www.linkedin.com/company/cape-may-bamboo-farms"
 },
 {
  "category": "Bamboo",
  "company": "NYP Corp",
  "country": "USA",
  "product": "Bamboo Tonkin stakes nursery",
  "capability": "Importer bundle/container",
  "email": "sales@nyp-corp.com",
  "phone": "800-524-1052",
  "website": "nyp-corp.com",
  "source": "https://www.showcasetexas.org/nyp-corporation-wholesale-nursery-supplies-clone.aspx"
 },
 {
  "category": "Bamboo",
  "company": "Dayton Bag & Burlap",
  "country": "USA",
  "product": "Bamboo stakes nursery",
  "capability": "Bales 50-500 nationwide",
  "email": "",
  "phone": "800-543-3400",
  "website": "daybag.com",
  "source": "https://www.thomasnet.com/suppliers/usa/bamboo-bamboo-products-3121209?what=Bamboo+%26+Bamboo+Products"
 },
 {
  "category": "Bamboo",
  "company": "A.M. Leonard Inc",
  "country": "USA",
  "product": "Bamboo stakes horticulture",
  "capability": "Wholesale bundles to 1.25in",
  "email": "",
  "phone": "(800) 543-8955",
  "website": "amleo.com",
  "source": "https://www.amleo.com/c/field-staking?product_list_limit=36&product_type_nav=40046"
 },
 {
  "category": "Bamboo",
  "company": "Canada's Bamboo World",
  "country": "Canada",
  "product": "Bamboo poles fencing stakes",
  "capability": "Wholesale Canada since 1998",
  "email": "Sales@bambooworld.com",
  "phone": "604-792-9003",
  "website": "bambooworld.com",
  "source": "https://www.bambooworld.com/about-us-2/"
 },
 {
  "category": "Bamboo",
  "company": "Tiki Escapes",
  "country": "Canada",
  "product": "Bamboo poles fencing furniture",
  "capability": "Wholesaler Canada/USA",
  "email": "tikiescapes@yahoo.ca",
  "phone": "705-329-4949",
  "website": "tikiescapes.com",
  "source": "http://www.tradekey.com/company/Tiki-Escapes-1078529.html"
 },
 {
  "category": "Bamboo",
  "company": "UK Bamboo Supplies Ltd",
  "country": "UK",
  "product": "Bamboo poles fencing screening",
  "capability": "Pallets to thousands 50/60mm",
  "email": "sales@ukbamboo.com",
  "phone": "01825 890041",
  "website": "ukbamboo.com",
  "source": "https://www.ukbamboo.com/about-us/"
 },
 {
  "category": "Bamboo",
  "company": "Bamboo Import Europe",
  "country": "Netherlands",
  "product": "Bamboo poles fencing decking",
  "capability": "Direct import Europe B2B",
  "email": "info@bambooimport.com",
  "phone": "+31 251 313 177",
  "website": "bambooimport.com",
  "source": "https://www.bambooimport.com/en/about-us"
 },
 {
  "category": "Bamboo",
  "company": "Intergard",
  "country": "Netherlands",
  "product": "Bamboo fencing panels garden",
  "capability": "Importer pallet/truck Europe",
  "email": "info@intergard.nl",
  "phone": "+31 546 579030",
  "website": "intergardshop.co.uk",
  "source": "https://www.intergardshop.co.uk/fences"
 },
 {
  "category": "Bamboo",
  "company": "CONBAM",
  "country": "Germany",
  "product": "Bamboo poles fences construction",
  "capability": "Import distribution worldwide",
  "email": "",
  "phone": "+49 2451 4824545",
  "website": "conbam.de",
  "source": "https://www.wlw.com/en/company/conbam-inh-dipl-ing-christoph-toenges-1386692"
 },
 {
  "category": "Bamboo",
  "company": "Van Nifterik Holland BV",
  "country": "Netherlands",
  "product": "Bamboo canes trellises",
  "capability": "Wholesale import/export growers",
  "email": "info@vannifterik.com",
  "phone": "+31 342 42 41 66",
  "website": "vannifterik.com",
  "source": "https://www.vannifterik.com/en"
 },
 {
  "category": "Bamboo",
  "company": "Eden Horticulture Ltd",
  "country": "UK",
  "product": "Bamboo canes plant support",
  "capability": "Trade wholesale 31 markets",
  "email": "sales@edenhorticulture.co.uk",
  "phone": "01952 455725",
  "website": "edenhorticulture.co.uk",
  "source": "https://edenhorticulture.co.uk/collections/plant-support"
 },
 {
  "category": "Bamboo",
  "company": "Provender Nurseries Ltd",
  "country": "UK",
  "product": "Bamboo canes landscaping",
  "capability": "Trade-only bundles 4-10ft",
  "email": "sales@provendernurseries.co.uk",
  "phone": "01322 662 315",
  "website": "provendernurseries.co.uk",
  "source": "https://www.provendernurseries.co.uk/product/bamboo-canes-10ft-50-60lb"
 },
 {
  "category": "Housing",
  "company": "State Housing Company Ltd",
  "country": "Ghana",
  "product": "Affordable housing partnership",
  "capability": "Pokuase 8000 units partners",
  "email": "info@statehousing.gov.gh",
  "phone": "+233 302 221 422",
  "website": "statehousing.gov.gh",
  "source": "http://statehousing.gov.gh/"
 },
 {
  "category": "Housing",
  "company": "LMI Holdings",
  "country": "Ghana",
  "product": "Affordable housing Saglemi",
  "capability": "700 units Mar2027 private partner",
  "email": "info@lmi-ghana.com",
  "phone": "+233 302 224 965",
  "website": "lmi-ghana.com",
  "source": "https://www.isd.gov.gh/700-saglemi-housing-units-to-be-ready-by-march-2027-president-mahama/"
 },
 {
  "category": "Housing",
  "company": "Regimanuel Gray Limited",
  "country": "Ghana",
  "product": "Residential estate JV",
  "capability": "1680 units Klagon SSNIT",
  "email": "info@regimanuelgray.com",
  "phone": "+233 50 141 9091",
  "website": "regimanuelgray.com",
  "source": "https://cassvo.com/biz/regimanuel-gray-estate-management-co-ltd"
 },
 {
  "category": "Housing",
  "company": "Appolonia City",
  "country": "Ghana",
  "product": "Mixed-income urban development",
  "capability": "2325 acre Accra",
  "email": "sales@appolonia.com.gh",
  "phone": "+233 542 777 222",
  "website": "appolonia.com.gh",
  "source": "https://gh.linkedin.com/company/appoloniacityghana"
 },
 {
  "category": "Housing",
  "company": "Adom City Estate",
  "country": "Ghana",
  "product": "Affordable housing alliances",
  "capability": "Low/middle income mortgage linking",
  "email": "support@adomcityestate.com",
  "phone": "+233508676545",
  "website": "adomcityestate.com",
  "source": "https://adomcityestate.com/index.php/about-us/"
 },
 {
  "category": "Housing",
  "company": "African Property Developers PH Group",
  "country": "Ghana",
  "product": "Affordable housing construction",
  "capability": "Estates Tema/Accra",
  "email": "info@group-ph.com",
  "phone": "0303 417 457",
  "website": "group-ph.com",
  "source": "https://www.group-ph.com/property.html"
 },
 {
  "category": "Housing",
  "company": "Reall",
  "country": "UK",
  "product": "Affordable housing investor Africa",
  "capability": "100-unit Tamale Ghana financed",
  "email": "info@reall.net",
  "phone": "",
  "website": "reall.net",
  "source": "https://reall.net/wp-content/uploads/2020/06/Consultancy-Terms-of-Reference-Ghana-Mortgage-Study.pdf"
 },
 {
  "category": "Housing",
  "company": "International Housing Solutions",
  "country": "South Africa/Kenya",
  "product": "Affordable green housing fund",
  "capability": "Six vehicles 200+ EDGE units",
  "email": "info@ihsinvestments.co.za",
  "phone": "+27 11 300 8600",
  "website": "ihsinvestments.co.za",
  "source": "https://www.ihsproperty.co.za/tilisi-press-release/"
 },
 {
  "category": "Housing",
  "company": "Tuhf Capital",
  "country": "South Africa",
  "product": "Rental housing finance",
  "capability": "Buy/build/convert rental",
  "email": "info@tuhfcapital.co.za",
  "phone": "086 000 8843",
  "website": "tuhf.co.za",
  "source": "https://www.tuhf.co.za/contact/"
 },
 {
  "category": "Housing",
  "company": "Watford Community Housing",
  "country": "UK",
  "product": "Affordable housing JV partnerships",
  "capability": "50/50 council JVs invites partners",
  "email": "partnerships@wcht.org.uk",
  "phone": "",
  "website": "wcht.org.uk",
  "source": "https://www.wcht.org.uk/about-us/partnership-working/"
 },
 {
  "category": "Housing",
  "company": "SH Partnerships",
  "country": "UK",
  "product": "Affordable partnerships housing",
  "capability": "1200 homes ambition 103 scheme",
  "email": "contact@shpartnerships.co.uk",
  "phone": "01743 762984",
  "website": "shpartnerships.co.uk",
  "source": "https://www.shpartnerships.co.uk/land-deal-agreed-for-103-new-affordable-homes/"
 },
 {
  "category": "Housing",
  "company": "Peaks & Plains Housing Trust",
  "country": "UK",
  "product": "Affordable development JV S106",
  "capability": "Seeking 15-100 home projects",
  "email": "LetsBuildTogether@peaksplains.org",
  "phone": "",
  "website": "peaksplains.org",
  "source": "https://www.peaksplains.org/news/lets-build-together"
 },
 {
  "category": "Housing",
  "company": "Westchurch Homes",
  "country": "UK",
  "product": "Affordable housebuilder land wanted",
  "capability": "Seeking NW land RP contracts",
  "email": "land@westchurchhomes.co.uk",
  "phone": "0161 233 4010",
  "website": "westchurchhomes.co.uk",
  "source": "https://www.westchurchhomes.co.uk/"
 },
 {
  "category": "Housing",
  "company": "Edokan Africa Limited",
  "country": "Ghana/Africa",
  "product": "Housing PPP BOT partner call",
  "capability": "Investors developers contractors call",
  "email": "partners@edokanafrica.com",
  "phone": "",
  "website": "",
  "source": "https://www.linkedin.com/posts/edokan-africa-limited_edokanafrica-partnerships-ghana-activity-7524503889757433856-ciMK"
 },
 {
  "category": "Finance",
  "company": "Aldermore Bank ABL",
  "country": "UK",
  "product": "Asset-based lending introducers",
  "capability": "Facilities £1m-£50m",
  "email": "businessdevelopments@aldermore.co.uk",
  "phone": "",
  "website": "aldermore.co.uk",
  "source": "https://www.aldermore.co.uk/intermediaries/business-finance/business-finance-for-introducers-and-accountants/"
 },
 {
  "category": "Finance",
  "company": "Leumi ABL",
  "country": "UK",
  "product": "Structured ABL",
  "capability": "Up to £120m",
  "email": "enquiries@leumiabl.co.uk",
  "phone": "01273 716 200",
  "website": "leumiuk.com",
  "source": "https://www.leumiuk.com/leumi-abl/contact-us"
 },
 {
  "category": "Finance",
  "company": "Bibby Financial Services",
  "country": "UK",
  "product": "Invoice asset finance introducers",
  "capability": "£1.3bn funding lead inbox",
  "email": "leads@bibbyfinancialservices.com",
  "phone": "0808 501 6619",
  "website": "bibbyfinancialservices.com",
  "source": "https://www.bibbyfinancialservices.com/introducer/welcome-new-introducers"
 },
 {
  "category": "Finance",
  "company": "Arbuthnot Commercial ABL",
  "country": "UK",
  "product": "ABL cashflow acquisition",
  "capability": "From £1m examples £5m+",
  "email": "ABL@arbuthnot.co.uk",
  "phone": "+44 20 7012 2500",
  "website": "arbuthnotabl.co.uk",
  "source": "https://www.arbuthnotabl.co.uk/"
 },
 {
  "category": "Finance",
  "company": "Close Brothers Invoice Finance",
  "country": "UK",
  "product": "Invoice finance ABL",
  "capability": "Turnover >£5m 90% receivables",
  "email": "salessupport@closeinvoice.co.uk",
  "phone": "0808 303 9351",
  "website": "closeinvoice.co.uk",
  "source": "https://www.fundingagent.co.uk/lender-reviews/close-brothers-reviews"
 },
 {
  "category": "Finance",
  "company": "Skipton Business Finance",
  "country": "UK",
  "product": "Invoice finance ABL",
  "capability": "£3m-£25m",
  "email": "info@skiptonbf.co.uk",
  "phone": "0800 0854 150",
  "website": "skiptonbusinessfinance.co.uk",
  "source": "https://www.fundingagent.co.uk/lender-reviews/skipton-business-finance-reviews"
 },
 {
  "category": "Finance",
  "company": "Time Finance",
  "country": "UK",
  "product": "Invoice ABL intermediaries",
  "capability": "£100k-£5m",
  "email": "intermediaries@timefinance.com",
  "phone": "0161 828 8100",
  "website": "timefinance.com",
  "source": "https://www.fundingagent.co.uk/lender-reviews/time-finance-reviews"
 },
 {
  "category": "Finance",
  "company": "Republic Business Credit",
  "country": "USA",
  "product": "ABL factoring ledgered lines",
  "capability": "Examples $3.5m-$8m",
  "email": "contact@republicbc.com",
  "phone": "(866) 722-4987",
  "website": "republicbc.com",
  "source": "https://republicbc.com/onboarding/"
 },
 {
  "category": "Finance",
  "company": "White Oak Commercial Finance",
  "country": "USA",
  "product": "ABL factoring supply chain",
  "capability": "Middle-market facilities",
  "email": "info@whiteoakcf.com",
  "phone": "",
  "website": "whiteoaksf.com",
  "source": "https://whiteoaksf.com/credit-solutions/asset-based-lending/"
 },
 {
  "category": "Finance",
  "company": "Miller Bates LLC",
  "country": "USA",
  "product": "Private asset-backed bridge",
  "capability": "$750k-$4m Western US",
  "email": "info@millerbates.com",
  "phone": "(801) 990-2222",
  "website": "millerbates.com",
  "source": "https://www.millerbates.com/"
 },
 {
  "category": "Finance",
  "company": "Bridge Financing Group",
  "country": "USA",
  "product": "Private bridge commercial RE",
  "capability": "$200K-$5M+ broker partnerships",
  "email": "Contact@bfgdirect.com",
  "phone": "845-216-1228",
  "website": "bfgdirect.com",
  "source": "https://www.bfgdirect.com/"
 },
 {
  "category": "Germanium",
  "company": "Indium Corporation",
  "country": "USA",
  "product": "Germanium dioxide (GeO2) manufacturer",
  "capability": "Manufactures germanium dioxide in crystalline and amorphous grades",
  "email": "askus@indium.com",
  "phone": "+1 315 853 4900",
  "website": "indium.com",
  "source": "https://www.indium.com/wp-content/uploads/2025/01/Germanium-Dioxide-PDS-98579-R2.pdf"
 },
 {
  "category": "Germanium",
  "company": "Umicore Electro-Optic Materials",
  "country": "Belgium",
  "product": "Germanium wafers, substrates and germanium tetrachloride (GeCl4)",
  "capability": "Global supplier of germanium products for fibre optic, thermal imaging and solar applications",
  "email": "substrates@umicore.com",
  "phone": "+32 14 24 53 67",
  "website": "eom.umicore.com",
  "source": "https://eom.umicore.com/storage/eom/201103-umicore-ge-wafers-for-vcsels.pdf"
 },
 {
  "category": "Germanium",
  "company": "Central Drug House (P) Ltd",
  "country": "India",
  "product": "Germanium dioxide laboratory / industrial chemical",
  "capability": "Supplier of germanium dioxide CAS 1310-53-8",
  "email": "care@cdhfinechemical.com",
  "phone": "+91 11 49404040",
  "website": "cdhfinechemical.com",
  "source": "https://www.cdhfinechemical.com/images/product/msds/50_469704185_GERMANIUMDIOXIDE-CASNO-1310-53-8-MSDS.pdf"
 },
 {
  "category": "Germanium",
  "company": "Tokyo Chemical Industry Co., Ltd. (TCI)",
  "country": "Japan",
  "product": "Germanium(IV) oxide / germanium dioxide reagent",
  "capability": "Manufacturer/supplier of germanium(IV) oxide product G0607",
  "email": "globalbusiness@tcichemicals.com",
  "phone": "+81-3-5640-8878",
  "website": "tcichemicals.com",
  "source": "https://www.tcichemicals.com/KR/ko/documentSearch/productSDSSearchDoc?productCode=G0607&langSelector=en&selectedCountry=KR"
 },
 {
  "category": "Germanium",
  "company": "Nanochemazone",
  "country": "Canada",
  "product": "Germanium dioxide powder and germanium powder",
  "capability": "Advanced materials supplier listing germanium dioxide powder NCZ-AE-142",
  "email": "contact@nanochemazone.com",
  "phone": "",
  "website": "nanochemazone.ca",
  "source": "https://nanochemazone.ca/product-category/other-speciality-chemicals-materials/page/2/?shop_view=list"
 },
 {
  "category": "Sugar",
  "company": "ED&F Man Sugar",
  "country": "United Kingdom",
  "product": "Raw, white and speciality sugar trading",
  "capability": "One of the largest sugar traders, moving over 6,000,000 tonnes per year; sources raw sugar to refineries worldwide",
  "email": "",
  "phone": "",
  "website": "edfmansugar.com",
  "source": "https://www.edfman.com/commodities/"
 },
 {
  "category": "Sugar",
  "company": "Tate & Lyle Sugars (ASR Group)",
  "country": "United Kingdom",
  "product": "Wholesale cane sugars, syrups and treacles",
  "capability": "Supplies wholesale cane sugars to food and drink businesses across UK and Europe from Thames Refinery",
  "email": "",
  "phone": "+44 20 7476 4455",
  "website": "tateandlylesugars.com",
  "source": "https://www.tateandlylesugars.com/our-business/industrial/"
 },
 {
  "category": "Sugar",
  "company": "NutraBridge Foodstuff Trading LLC",
  "country": "UAE",
  "product": "Bulk sugar ICUMSA 45, white refined, raw, brown and caster sugar",
  "capability": "Dubai bulk sugar trader for importers, wholesalers and distributors, 1-100 containers",
  "email": "contactus@nutrabridgefoodstuff.com",
  "phone": "+971 55 883 3727",
  "website": "nutrabridgefoodstuff.com",
  "source": "https://www.linkedin.com/company/nutrabridge-foodstuff-trading-llc"
 },
 {
  "category": "Sugar",
  "company": "SHRIH Trading Co Pvt Ltd",
  "country": "India",
  "product": "ICUMSA 45 refined white, brown, caster and icing sugar, jaggery powder",
  "capability": "B2B sugar manufacturer/exporter, bulk and private-label packing 25-50kg and 1000kg jumbo bags",
  "email": "info@shrihtrading.com",
  "phone": "+91 8169390366",
  "website": "shrihtrading.com",
  "source": "https://www.linkedin.com/posts/shrih-trading-co-pvt-ltd_shrih-sugarsupplier-sugarexporter-activity-7484141103080718337-HIAa"
 },
 {
  "category": "Sugar",
  "company": "Tradea Import & Export Inc.",
  "country": "Canada",
  "product": "Refined white sugar structured CIF/FOB supply programmes",
  "capability": "Reviews refinery relationships and importer mandates across Europe, Africa and Middle East",
  "email": "info@tradeaimportexport.com",
  "phone": "+1 416 648 3591",
  "website": "tradeaimportexport.com",
  "source": "https://www.linkedin.com/posts/refined-white-sugar-is-often-viewed-as-a-activity-7428483171702427648-UCiD"
 },
 {
  "category": "Coffee",
  "company": "Volcafe Ltd",
  "country": "Switzerland",
  "product": "Green coffee trading and downstream instant coffee",
  "capability": "Global green coffee network with offices in origin and destination countries (ED&F Man Commodities)",
  "email": "downstream@volcafe.com",
  "phone": "",
  "website": "volcafe.com",
  "source": "https://www.volcafe.com/pages/contact"
 },
 {
  "category": "Coffee",
  "company": "Bernhard Rothfos (Neumann Kaffee Gruppe)",
  "country": "Germany",
  "product": "Green coffee trading and services",
  "capability": "Green coffee trader covering the full supply chain, part of Neumann Kaffee Gruppe since 1988",
  "email": "info.br@nkg.coffee",
  "phone": "+49 40 37001-0",
  "website": "rothfos.de",
  "source": "https://rothfos.de/en/"
 },
 {
  "category": "Coffee",
  "company": "Royal Kommodities Corp",
  "country": "USA",
  "product": "Wholesale green coffee beans for roasters",
  "capability": "Sources and holds green coffee stock in Atlanta, wholesale B2B lots for roasters worldwide",
  "email": "info@royalkommodities.com",
  "phone": "(404) 649-0723",
  "website": "royalkommodities.com",
  "source": "https://royalkommodities.com/"
 },
 {
  "category": "Coffee",
  "company": "Pachamama Coffee",
  "country": "USA",
  "product": "Organic green coffee beans bulk / wholesale",
  "capability": "Single-origin organic green coffee from farmer-owned cooperatives, bulk bags and wholesale partners",
  "email": "wholesale@pachamamacoffee.com",
  "phone": "(916) 960-3564",
  "website": "pachamamacoffee.com",
  "source": "https://pachamamacoffee.com/pages/organic-green-coffee-beans"
 },
 {
  "category": "Coffee",
  "company": "Leelaprasad International Pvt Ltd (LIT Coffee)",
  "country": "India",
  "product": "Green coffee beans export, Arabica and Robusta",
  "capability": "Export-grade green coffee to importers, roasters and traders; MOQ 5 MT, 320 bags per 20GP",
  "email": "export@leelaprasadcoffee.com",
  "phone": "+91 96869 95189",
  "website": "leelaprasadcoffee.com",
  "source": "https://www.leelaprasadcoffee.com/coffee-export"
 }
];
/*ROWS_END*/

const SYNONYMS: Record<string, string[]> = {
  jam: ['jam', 'marmalade', 'preserves', 'fruit spread', 'jelly'],
  germanium: ['germanium', 'geo2', 'gecl4', 'germanium dioxide', 'germanium oxide'],
  sugar: ['sugar', 'icumsa', 'sucrose', 'cane sugar', 'refined sugar'],
  coffee: ['coffee', 'arabica', 'robusta', 'green coffee'],
  urea: ['urea'],
  berries: ['berries', 'berry', 'strawberry', 'blueberry', 'raspberry'],
};

function slug(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48);
}

export function capabilitySearchText(row: VerifiedCapabilityRow): string {
  const base = [row.category, row.company, row.country, row.product, row.capability, row.website]
    .join(' ').toLowerCase();
  const extra = Object.entries(SYNONYMS)
    .filter(([k]) => base.includes(k))
    .flatMap(([, v]) => v).join(' ');
  return `${base} ${extra}`;
}

const FILLER = new Set(['wholesale','bulk','buyer','buyers','importer','importers','supplier','suppliers','export','grade','commercial','industrial','the','and','for']);

export function rowMatchesQuery(row: VerifiedCapabilityRow, query: string): boolean {
  const q = String(query || '').trim().toLowerCase();
  if (q.length < 2) return true;
  const hay = capabilitySearchText(row);
  if (hay.includes(q)) return true;
  const tokens = q.split(/[\s\-_/]+/).map(t => t.replace(/[^a-z0-9]/g, ''))
    .filter(t => t.length >= 2 && !FILLER.has(t));
  if (tokens.length === 0) return hay.includes(q.replace(/[^a-z0-9]/g, ''));
  // A seeded row matches when every meaningful token is present, OR when the
  // query is a known synonym of a product this company demonstrably deals in.
  if (tokens.every(t => hay.includes(t))) return true;
  return tokens.some(t => (SYNONYMS[t] || []).some(syn => hay.includes(syn)) && hay.includes(t) === false && (SYNONYMS[t] || []).some(syn => syn !== t && hay.includes(syn)));
}

export function toCapabilityBuyerProfile(row: VerifiedCapabilityRow, index: number): DetailedBuyerProfile {
  const profile = {
    id: `capability-${slug(row.company)}-${index}`,
    companyName: row.company,
    legalRegistrationNumber: 'Capability checked from public source',
    country: row.country,
    city: '',
    address: row.country,
    establishedYear: 0,
    businessType: 'Trading Company',
    tier: 'FREE',
    isVerifiedKYC: false,
    trustScore: 0,
    annualPurchasingVolumeUsd: row.capability,
    targetCategories: [row.category, row.product],
    activeRfqsCount: 0,
    description: `${row.product}. ${row.capability}. Capability checked from a public source; this is not a confirmed live RFQ.`,
    contactPerson: 'Corporate Procurement Officer',
    contactDesignation: 'Procurement',
    contactEmail: row.email,
    contactPhone: row.phone,
    isContactMasked: true,
    // Extra provenance fields (read via casts in the directory card):
    verificationBadge: CAPABILITY_BADGE,
    isCapabilityChecked: true,
    isLiveRfq: false,
    isSamplePreview: false,
    productDealing: row.product,
    capabilityNote: row.capability,
    website: row.website,
    sourceUrl: row.source,
    sourceQuery: capabilitySearchText(row),
    searchKeywords: capabilitySearchText(row),
  };
  return profile as unknown as DetailedBuyerProfile;
}

export const VERIFIED_CAPABILITY_ROWS: VerifiedCapabilityRow[] = ROWS;

export const VERIFIED_CAPABILITY_BUYER_PROFILES: DetailedBuyerProfile[] =
  ROWS.map((row, i) => toCapabilityBuyerProfile(row, i));

/** Instant local search over the seeded capability dataset. No network, no clarifier gate. */
export function searchVerifiedCapabilityBuyers(query: string, country?: string): DetailedBuyerProfile[] {
  const c = String(country || '').trim().toLowerCase();
  return ROWS
    .map((row, i) => ({ row, profile: VERIFIED_CAPABILITY_BUYER_PROFILES[i] }))
    .filter(({ row }) => rowMatchesQuery(row, query))
    .filter(({ row }) => !c || c === 'all' || row.country.toLowerCase().includes(c))
    .map(({ profile }) => profile);
}

export function countVerifiedCapabilityMatches(query: string): number {
  return ROWS.filter(row => rowMatchesQuery(row, query)).length;
}
