import { DetailedVendorProfile } from '../types';
import { GLOBAL_LEATHER_BELT_COMPANIES } from './leatherBeltCompanies';

export const DETAILED_VENDOR_PROFILES: Record<string, DetailedVendorProfile> = {
  'comp-apex-motorsport': {
    id: 'comp-apex-motorsport',
    companyName: 'Apex Dynamics Precision Forging & Motorsport Ltd.',
    tradeName: 'Apex Dynamics Racing Systems',
    legalRegistrationNumber: 'US-IN-2006-LLC-884920',
    taxVatNumber: 'US849302194',
    dunsNumber: '08-492-8193',
    country: 'United States',
    city: 'Indianapolis, IN',
    address: '4200 Speedway Boulevard, Industrial Park II, Indianapolis, IN 46222',
    establishedYear: 2006,
    yearsInBusiness: 19,
    businessType: 'Manufacturer',
    tier: 'VIP',
    memberTierLabel: 'Diamond VIP Verified Exporter',
    isVerifiedKYC: true,
    kycVerificationDate: '2025-02-14',
    trustScore: 98.4,
    responseRate: '99.2%',
    avgResponseTime: '< 1 hour',
    totalEmployees: '350 - 500 Staff',
    annualRevenueUsd: '$45M - $75M USD',
    tradeAssuranceLimitUsd: 2500000,
    completedOrdersCount: 520,
    factorySizeSqM: 38000,
    productionLines: 8,
    logoUrl: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=800&auto=format&fit=crop&q=80',
    bannerUrl: 'https://images.unsplash.com/photo-1532187863486-abf9dbad1b69?w=800&auto=format&fit=crop&q=80',
    tagline: 'Aerospace-Grade Precision Forged Alloy Wheels, Turbochargers & Monobloc Braking Hardware',
    description: 'Apex Dynamics is an IATF 16949-certified tier-1 manufacturer specializing in aerospace-grade forged 6061-T6 aluminum alloy wheels, CNC billet turbocharger systems, and monobloc racing brake assemblies. Serving professional motorsport series, supercar tuners, and wholesale distributors in over 45 countries with full custom engineering and OEM private label support.',
    acceptedPaymentTerms: [
      'Trade Protection Certificate (Zero-Risk)',
      'L/C at Sight (Irrevocable Confirmed)',
      '30% T/T Advance + 70% against B/L',
      'D/P (Documents Against Payment)'
    ],
    supportedIncotermsList: ['FOB', 'CIF', 'CFR', 'EXW', 'DDP', 'FCA'],
    portsOfDispatch: [
      'Port of Los Angeles (USLAX)',
      'Port of Long Beach (USLGB)',
      'Port of New York / New Jersey (USNYC)'
    ],
    marketDistribution: [
      { market: 'North America', percentage: 42, topCountries: ['USA', 'Canada', 'Mexico'] },
      { market: 'Western Europe', percentage: 28, topCountries: ['Germany', 'UK', 'Italy', 'France'] },
      { market: 'Asia-Pacific & Japan', percentage: 18, topCountries: ['Japan', 'Australia', 'South Korea'] },
      { market: 'Middle East & Gulf', percentage: 12, topCountries: ['UAE', 'Saudi Arabia', 'Qatar'] }
    ],
    oemOdmCapabilities: {
      oemServicesOffered: true,
      customLogoPrinting: true,
      customPackaging: true,
      sampleLeadTimeDays: 7,
      prototype3DModeling: true,
      reverseEngineering: true
    },
    contactPerson: 'Brett Vance',
    contactEmail: 'contact@apexdynamics.mock',
    contactPhone: '+1 (317) 890-4420',
    whatsapp: '+13178904420',
    contactPersonDetails: {
      avatarUrl: 'https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?w=800&auto=format&fit=crop&q=80',
      name: 'Brett Vance',
      designation: 'Director of International Trade & Motorsport OEM Relations',
      email: 'contact@apexdynamics.mock',
      phone: '+1 (317) 890-4420',
      whatsapp: '+13178904420',
      languages: ['English', 'German', 'Spanish'],
      timezone: 'EST (UTC-5) / 08:00 - 19:00',
      isVerified: true,
      responseTime: 'Under 30 minutes'
    },
    complianceCertificates: [
      {
        id: 'cert-iatf-16949',
        name: 'IATF 16949:2016 Automotive Quality System',
        category: 'QUALITY',
        certificateNumber: 'IATF-US-0482910-A',
        issuingAuthority: 'TÜV SÜD Automotive Bureau',
        issueDate: '2023-04-10',
        expiryDate: '2026-04-09',
        documentUrl: 'https://images.unsplash.com/photo-1600189020840-e9918c25269d?w=800&auto=format&fit=crop&q=80',
        thumbnailUrl: 'https://images.unsplash.com/photo-1541658016709-82535e94bc69?w=800&auto=format&fit=crop&q=80',
        type: 'IMAGE',
        verified: true,
        scope: 'Design, precision forging, CNC finishing, and structural verification of alloy wheels and powertrain hardware.'
      },
      {
        id: 'cert-tuv-wheel',
        name: 'TÜV Rheinland Wheel Safety & Fatigue Approval',
        category: 'SAFETY',
        certificateNumber: 'TUV-DE-WHEEL-99420-KBA',
        issuingAuthority: 'TÜV Rheinland Kraftfahrt GmbH (Germany)',
        issueDate: '2024-01-15',
        expiryDate: '2027-01-14',
        documentUrl: 'https://images.unsplash.com/photo-1565043589221-1a6fd9ae45c7?w=800&auto=format&fit=crop&q=80',
        thumbnailUrl: 'https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?w=800&auto=format&fit=crop&q=80',
        type: 'IMAGE',
        verified: true,
        scope: 'Radial fatigue, dynamic cornering bending test, and 13-degree impact resistance compliance (ECE R124).'
      },
      {
        id: 'cert-iso-9001',
        name: 'ISO 9001:2015 Global Quality Management',
        category: 'QUALITY',
        certificateNumber: 'ISO-9001-QMS-891024',
        issuingAuthority: 'SGS United Kingdom Ltd.',
        issueDate: '2023-09-01',
        expiryDate: '2026-08-31',
        documentUrl: 'https://images.unsplash.com/photo-1589301760014-d929f3979dbc?w=800&auto=format&fit=crop&q=80',
        thumbnailUrl: 'https://images.unsplash.com/photo-1536304993881-ff6e9eefa2a6?w=800&auto=format&fit=crop&q=80',
        type: 'IMAGE',
        verified: true,
        scope: 'Quality control across casting, 10,000-ton forging presses, anodizing, and multi-axis milling.'
      },
      {
        id: 'cert-jwl-via',
        name: 'JWL / VIA Japanese Light Alloy Wheel Safety Registry',
        category: 'REGISTRATION',
        certificateNumber: 'VIA-JP-REG-2024-7832',
        issuingAuthority: 'Japan Vehicle Inspection Association (VIA)',
        issueDate: '2024-03-01',
        expiryDate: '2027-02-28',
        documentUrl: 'https://images.unsplash.com/photo-1578844251758-2f71da64c96f?w=800&auto=format&fit=crop&q=80',
        thumbnailUrl: 'https://images.unsplash.com/photo-1580273916550-e323be2ae537?w=800&auto=format&fit=crop&q=80',
        type: 'IMAGE',
        verified: true,
        scope: 'Official accreditation for lightweight forged wheels exported to Japanese domestic market.'
      }
    ],
    factoryDetails: {
      factorySizeSqM: 38000,
      productionLines: 8,
      annualOutputUnits: '250,000 Forged Wheel Sets / Year',
      monthlyCapacity: '22,000 Units / Month',
      rdEngineersCount: 32,
      qaInspectorsCount: 24,
      qcProcedures: [
        '100% In-Line Spectrometer Chemical Composition Analysis',
        'CMM 3D Coordinate Precision Laser Scanning (±0.005mm)',
        'Dynamic Radial & Cornering Fatigue Testing (SAE J2530 Standards)',
        '100% Helium Leak Detection & X-Ray Structural Integrity Scan',
        'Pre-Shipment Salt Spray Corrosion Testing (1000 Hours ASTM B117)'
      ],
      testingEquipment: [
        'Zeiss Industrial 3D CMM Laser Coordinate Scanner',
        'Tinius Olsen 300kN Universal Tensile Testing Machine',
        'Shimadzu Optical Emission Spectrometer (OES)',
        'MTS Dynamic Wheel Radial Bending Fatigue Rig',
        'Ascott 450L Atmospheric Salt Spray Chamber',
        'Mitutoyo Surface Roughness & Roundness Analyzers'
      ],
      tourGallery: [
        {
          id: 'tour-1',
          title: '10,000-Ton Hydraulic Forging Press Line',
          department: 'Heavy Forging & Forming Bay',
          imageUrl: 'https://images.unsplash.com/photo-1574680096145-d05b474e2155?w=800&auto=format&fit=crop&q=80',
          caption: 'High-temperature forging of aerospace 6061-T6 aluminum billets into dense wheel blanks.'
        },
        {
          id: 'tour-2',
          title: '5-Axis DMG MORI CNC Machining Center',
          department: 'Precision Milling & Finishing',
          imageUrl: 'https://images.unsplash.com/photo-1504307651254-35680f356dfd?w=800&auto=format&fit=crop&q=80',
          caption: 'Ultra-precision high-speed 5-axis CNC machining creating intricate multi-spoke motorsport profiles.'
        },
        {
          id: 'tour-3',
          title: 'Automated Dust-Free Powder Coating & Anodizing',
          department: 'Surface Finishing & Treatment',
          imageUrl: 'https://images.unsplash.com/photo-1574680096145-d05b474e2155?w=800&auto=format&fit=crop&q=80',
          caption: 'Class-1000 cleanroom robotic electro-static coating with ceramic clear-coat thermal curing.'
        },
        {
          id: 'tour-4',
          title: 'Metrology & CMM Quality Testing Laboratory',
          department: 'QA & Metrology Center',
          imageUrl: 'https://images.unsplash.com/photo-1541872703-74c5e44368f9?w=800&auto=format&fit=crop&q=80',
          caption: 'Laser 3D coordinate validation guaranteeing runout tolerances within ±0.005mm.'
        }
      ]
    }
  },
  'comp-shenzhen-batt': {
    id: 'comp-shenzhen-batt',
    companyName: 'ApexPower Energy Tech Co., Ltd.',
    tradeName: 'ApexPower Global Energy Systems',
    legalRegistrationNumber: 'CN-91440300MA5FQ99L',
    taxVatNumber: 'CN91440300MA5FQ99L82',
    country: 'China',
    city: 'Shenzhen / Huizhou',
    address: 'Tower 4, High-Tech Industrial Park, Nanshan, Shenzhen, Guangdong 518057',
    establishedYear: 2012,
    yearsInBusiness: 13,
    businessType: 'Manufacturer',
    tier: 'GOLD',
    memberTierLabel: 'Gold Verified Exporter',
    isVerifiedKYC: true,
    kycVerificationDate: '2025-02-10',
    trustScore: 96.8,
    responseRate: '98.5%',
    avgResponseTime: '< 2 hours',
    totalEmployees: '1200+ Staff',
    annualRevenueUsd: '$150M - $200M USD',
    tradeAssuranceLimitUsd: 2000000,
    completedOrdersCount: 680,
    factorySizeSqM: 80000,
    productionLines: 20,
    logoUrl: 'https://images.unsplash.com/photo-1504307651254-35680f356dfd?w=800&auto=format&fit=crop&q=80',
    bannerUrl: 'https://images.unsplash.com/photo-1624365169364-0640dd10e180?w=800&auto=format&fit=crop&q=80',
    tagline: 'Grade-A LiFePO4 Battery Cells, 48V Rack Storage & Commercial Solar Energy Systems',
    description: 'ApexPower is a tier-1 energy storage manufacturer operating 80,000 m² of automated cleanroom facilities in Shenzhen. Specializing in high-cycle LiFePO4 cells (6000+ cycles), residential solar storage batteries, server-rack UPS systems, and smart cloud-monitored battery management systems (BMS).',
    acceptedPaymentTerms: [
      'Trade Protection Certificate',
      'L/C at Sight (Irrevocable Confirmed)',
      '30% T/T Advance + 70% B/L',
      'CAD (Cash Against Documents)'
    ],
    supportedIncotermsList: ['FOB', 'CIF', 'CFR', 'DDP', 'EXW'],
    portsOfDispatch: [
      'Port of Shenzhen (Yantian / Shekou)',
      'Port of Guangzhou (Nansha)',
      'Port of Hong Kong'
    ],
    marketDistribution: [
      { market: 'Europe (EU & UK)', percentage: 38, topCountries: ['Germany', 'Netherlands', 'UK', 'Poland'] },
      { market: 'North America', percentage: 32, topCountries: ['USA', 'Canada'] },
      { market: 'Australia & NZ', percentage: 16, topCountries: ['Australia', 'New Zealand'] },
      { market: 'Southeast Asia & Africa', percentage: 14, topCountries: ['South Africa', 'Philippines', 'Vietnam'] }
    ],
    oemOdmCapabilities: {
      oemServicesOffered: true,
      customLogoPrinting: true,
      customPackaging: true,
      sampleLeadTimeDays: 5,
      prototype3DModeling: true
    },
    contactPerson: 'Elena Zhao',
    contactEmail: 'contact@apexpower.mock',
    contactPhone: '+86 755 8392 4110',
    whatsapp: '+8613800138000',
    contactPersonDetails: {
      avatarUrl: 'https://images.unsplash.com/photo-1504307651254-35680f356dfd?w=800&auto=format&fit=crop&q=80',
      name: 'Elena Zhao',
      designation: 'Senior International Sales Director & Energy Storage Specialist',
      email: 'contact@apexpower.mock',
      phone: '+86 755 8392 4110',
      whatsapp: '+8613800138000',
      languages: ['English', 'Mandarin', 'Cantonese'],
      timezone: 'CST (UTC+8) / 08:30 - 20:30',
      isVerified: true,
      responseTime: 'Under 1 hour'
    },
    complianceCertificates: [
      {
        id: 'cert-ul-1973',
        name: 'UL 1973 / UL 9540A Energy Storage Safety Certification',
        category: 'SAFETY',
        certificateNumber: 'UL-ESS-2024-91048',
        issuingAuthority: 'Underwriters Laboratories (UL LLC)',
        issueDate: '2024-02-01',
        expiryDate: '2027-01-31',
        documentUrl: 'https://images.unsplash.com/photo-1532187863486-abf9dbad1b69?w=800&auto=format&fit=crop&q=80',
        thumbnailUrl: 'https://images.unsplash.com/photo-1494412574643-ff11b0a5c1c3?w=800&auto=format&fit=crop&q=80',
        type: 'IMAGE',
        verified: true,
        scope: 'Stationary battery energy storage systems, thermal runaway containment, and BMS safety logic.'
      },
      {
        id: 'cert-ce-emc',
        name: 'CE Marking & Low Voltage Directive (LVD/EMC)',
        category: 'SAFETY',
        certificateNumber: 'CE-EU-2023-LVD-88391',
        issuingAuthority: 'SGS Fimko Ltd. (CE 0598)',
        issueDate: '2023-06-12',
        expiryDate: '2026-06-11',
        documentUrl: 'https://images.unsplash.com/photo-1541872703-74c5e44368f9?w=800&auto=format&fit=crop&q=80',
        thumbnailUrl: 'https://images.unsplash.com/photo-1565043589221-1a6fd9ae45c7?w=800&auto=format&fit=crop&q=80',
        type: 'IMAGE',
        verified: true,
        scope: 'Compliance with EN 62619, EN 61000-6-1/3 standards for grid-tied residential energy storage.'
      },
      {
        id: 'cert-un383',
        name: 'UN 38.3 Dangerous Goods Transport Safety Test',
        category: 'TRADE',
        certificateNumber: 'UN383-DGR-2024-00918',
        issuingAuthority: 'Shanghai Research Institute of Chemical Industry',
        issueDate: '2024-01-08',
        expiryDate: '2026-12-31',
        documentUrl: 'https://images.unsplash.com/photo-1532187863486-abf9dbad1b69?w=800&auto=format&fit=crop&q=80',
        thumbnailUrl: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?w=800&auto=format&fit=crop&q=80',
        type: 'IMAGE',
        verified: true,
        scope: 'Altitude simulation, thermal test, vibration, shock, external short circuit, impact, overcharge.'
      }
    ],
    factoryDetails: {
      factorySizeSqM: 80000,
      productionLines: 20,
      annualOutputUnits: '12 GWh Annual Energy Storage Capacity',
      monthlyCapacity: '1.0 GWh / Month',
      rdEngineersCount: 85,
      qaInspectorsCount: 60,
      qcProcedures: [
        '100% Automated Cell OCV & IR High-Precision Grading',
        'Automatic Laser Welding with Real-Time Penetration Inspection',
        'Full Thermal Chamber Charge/Discharge Capacity Verification',
        'BMS Protocol Communication & Fault Injection Emulation',
        'High-Voltage Dielectric & Insulation Resistance Testing (3750V DC)'
      ],
      tourGallery: [
        {
          id: 'tour-batt-1',
          title: 'Automated Cleanroom Cell Assembly Line',
          department: 'Cell Stacking & Packaging',
          imageUrl: 'https://images.unsplash.com/photo-1508514177221-188b1cf16e9d?w=800&auto=format&fit=crop&q=80',
          caption: 'Class-10,000 humidity-controlled cleanroom for precision electrode winding and electrolyte filling.'
        },
        {
          id: 'tour-batt-2',
          title: 'Robotic Laser Welding & Busbar Bonding Bay',
          department: 'Pack Assembly Bay',
          imageUrl: 'https://images.unsplash.com/photo-1504307651254-35680f356dfd?w=800&auto=format&fit=crop&q=80',
          caption: 'High-speed robotic fiber lasers bonding copper-nickel busbars with zero heat degradation.'
        },
        {
          id: 'tour-batt-3',
          title: 'Full Aging & Formation Testing Center',
          department: 'Burn-In & QC Testing',
          imageUrl: 'https://images.unsplash.com/photo-1565043589221-1a6fd9ae45c7?w=800&auto=format&fit=crop&q=80',
          caption: 'Multi-cycle formation and thermal aging racks ensuring 100% capacity matching and zero early decay.'
        }
      ]
    }
  },
  'comp-mumbai-chem': {
    id: 'comp-mumbai-chem',
    companyName: 'Sudarshan Petrochem & Polymers Ltd.',
    tradeName: 'Sudarshan Global Polymers',
    legalRegistrationNumber: 'IN-U24100MH2001PLC1329',
    taxVatNumber: '27AABCS1429K1Z4',
    country: 'India',
    city: 'Mumbai',
    address: 'Nariman Point, Marine Drive, Mumbai, Maharashtra 400021',
    establishedYear: 2001,
    yearsInBusiness: 24,
    businessType: 'Manufacturer',
    tier: 'GOLD',
    memberTierLabel: 'Gold Verified Exporter',
    isVerifiedKYC: true,
    kycVerificationDate: '2025-03-01',
    trustScore: 94.5,
    responseRate: '97.0%',
    avgResponseTime: '< 3 hours',
    totalEmployees: '850 Staff',
    annualRevenueUsd: '$60M - $90M USD',
    tradeAssuranceLimitUsd: 1200000,
    completedOrdersCount: 390,
    factorySizeSqM: 65000,
    productionLines: 8,
    logoUrl: 'https://images.unsplash.com/photo-1589758438368-0ad531db3366?w=800&auto=format&fit=crop&q=80',
    bannerUrl: 'https://images.unsplash.com/photo-1624365169364-0640dd10e180?w=800&auto=format&fit=crop&q=80',
    tagline: 'Industrial Petrochemicals, Virgin HDPE Resins & Specialty Titanium Dioxide (TiO2)',
    description: 'Sudarshan Petrochem is an ISO 9001 and REACH-certified producer of chemical commodities, titanium dioxide pigment, polymer resins, industrial solvents, and water treatment compounds. Supplying international packaging converters, paint manufacturers, and industrial compounders across Europe, Middle East, and the Americas.',
    acceptedPaymentTerms: [
      'Trade Protection Certificate',
      '100% Irrevocable Confirmed L/C at Sight',
      '30% Advance + 70% against BL Copy',
      'CAD (Cash Against Documents)'
    ],
    supportedIncotermsList: ['FOB', 'CIF', 'CFR', 'FCA'],
    portsOfDispatch: [
      'Nhava Sheva / JNPT Port, Mumbai (INNSA)',
      'Mundra Port, Gujarat (INMUN)'
    ],
    marketDistribution: [
      { market: 'Middle East & GCC', percentage: 35, topCountries: ['UAE', 'Saudi Arabia', 'Oman'] },
      { market: 'European Union', percentage: 30, topCountries: ['Italy', 'Spain', 'Germany'] },
      { market: 'Africa', percentage: 20, topCountries: ['Egypt', 'Nigeria', 'Kenya'] },
      { market: 'South America', percentage: 15, topCountries: ['Brazil', 'Chile', 'Colombia'] }
    ],
    contactPerson: 'Rajesh Singhania',
    contactEmail: 'contact@sudarshanpetro.in',
    contactPhone: '+91 22 6789 5400',
    whatsapp: '+912267895400',
    complianceCertificates: [
      {
        id: 'cert-reach-eu',
        name: 'EU REACH Compliance Registration',
        category: 'SAFETY',
        certificateNumber: 'REACH-EU-01-2119489379-17',
        issuingAuthority: 'European Chemicals Agency (ECHA)',
        issueDate: '2023-05-10',
        expiryDate: '2026-05-09',
        documentUrl: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=800&auto=format&fit=crop&q=80',
        thumbnailUrl: 'https://images.unsplash.com/photo-1532187863486-abf9dbad1b69?w=800&auto=format&fit=crop&q=80',
        type: 'IMAGE',
        verified: true,
        scope: 'Full registration of Titanium Dioxide (TiO2) and Polyethylene grades for European import.'
      }
    ],
    factoryDetails: {
      factorySizeSqM: 65000,
      productionLines: 8,
      annualOutputUnits: '180,000 Metric Tons / Year',
      monthlyCapacity: '15,000 MT / Month'
    }
  },
  'comp-astra-commodities': {
    id: 'comp-astra-commodities',
    companyName: 'Astra Commodities Llc',
    tradeName: 'Astra Commodities Llc',
    legalRegistrationNumber: 'N/A',
    country: 'United States',
    city: 'Houston',
    address: '12333 SOWDEN RD STE B PMB 479436, HOUSTON, Texas, United States',
    establishedYear: 2026,
    yearsInBusiness: 1,
    businessType: 'Exporter',
    tier: 'FREE',
    memberTierLabel: 'Free Member',
    isVerifiedKYC: false,
    kycVerificationDate: '',
    trustScore: 70,
    responseRate: '95%',
    avgResponseTime: '< 4 hours',
    totalEmployees: '10-50 Staff',
    annualRevenueUsd: '$5M - $10M USD',
    tradeAssuranceLimitUsd: 500000,
    completedOrdersCount: 0,
    factorySizeSqM: 0,
    productionLines: 0,
    logoUrl: 'https://images.unsplash.com/photo-1494412574643-ff11b0a5c1c3?w=800&auto=format&fit=crop&q=80',
    bannerUrl: '',
    tagline: 'Bulk Commodity Exporter',
    description: 'Astra Commodities Llc is a bulk exporter specializing in commodities including diesel fuel, metals, and industrial materials.',
    acceptedPaymentTerms: ['Trade Protection Certificate', 'L/C at Sight'],
    supportedIncotermsList: ['FOB'],
    portsOfDispatch: ['Houston Port'],
    marketDistribution: [
      { market: 'Global', percentage: 100, topCountries: ['Global'] }
    ],
    contactPerson: 'Fred Bernard Zaziski',
    contactEmail: 'contact@astracomodities.com',
    contactPhone: '+1 939-214-3022',
    contactPersonDetails: {
      name: 'Fred Bernard Zaziski',
      designation: 'Export Liaison',
      email: 'contact@astracomodities.com',
      phone: '+1 939-214-3022',
      isVerified: true
    }
  },
  'comp-netgas-energy': {
    id: 'comp-netgas-energy',
    companyName: 'NetGas Energy Services',
    tradeName: 'NetGas Energy Services',
    legalRegistrationNumber: 'N/A',
    country: 'Canada',
    city: 'Edmonton',
    address: '10423 101 St NW, Edmonton, Alberta, Canada',
    establishedYear: 2007,
    yearsInBusiness: 15,
    businessType: 'Brokerage',
    origin: 'Kazakhstan',
    tier: 'FREE',
    memberTierLabel: 'Free Member',
    isVerifiedKYC: false,
    kycVerificationDate: '',
    trustScore: 70,
    responseRate: '90%',
    avgResponseTime: '< 6 hours',
    totalEmployees: '50-100 Staff',
    annualRevenueUsd: '$10M - $20M USD',
    tradeAssuranceLimitUsd: 100000,
    completedOrdersCount: 0,
    factorySizeSqM: 0,
    productionLines: 0,
    logoUrl: 'https://images.unsplash.com/photo-1578575437130-527eed3abbec?w=800&auto=format&fit=crop&q=80',
    bannerUrl: '',
    tagline: 'Largest Independent Inter-Dealer Broker',
    description: 'NetGas Energy is the largest independent inter-dealer broker of commodities, focusing on global commodity markets with high-quality execution and technological innovation.',
    acceptedPaymentTerms: ['Wire Transfer', 'L/C'],
    supportedIncotermsList: ['FOB', 'CIF'],
    portsOfDispatch: ['Global'],
    marketDistribution: [
      { market: 'Global', percentage: 100, topCountries: ['Global'] }
    ],
    contactPerson: 'BRENDA BLANCHE HAMEL',
    contactEmail: 'contact@netgas.ca',
    contactPhone: '+1 825-255-7022',
    contactPersonDetails: {
      name: 'BRENDA BLANCHE HAMEL',
      designation: 'Business Manager',
      email: 'contact@netgas.ca',
      phone: '+1 825-255-7022',
      isVerified: false
    }
  },
  'comp-eec-poland-sp-zoo': {
    id: 'comp-eec-poland-sp-zoo',
    companyName: 'EEC POLAND SP ZOO',
    tradeName: 'EEC Poland European Trade & Export Co.',
    legalRegistrationNumber: 'KRS-0000849201 / NIP: PL5252849102',
    taxVatNumber: 'PL5252849102',
    dunsNumber: '52-849-1029',
    country: 'Poland',
    city: 'Warsaw',
    address: 'Kosciuszko Coast 31/33, 00-379 Warsaw, Poland',
    establishedYear: 2014,
    yearsInBusiness: 12,
    businessType: 'Wholesaler & Exporter',
    tier: 'GOLD',
    memberTierLabel: 'Gold Verified European Supplier',
    isVerifiedKYC: true,
    kycVerificationDate: '2025-06-12',
    trustScore: 92.0,
    responseRate: '98.5%',
    avgResponseTime: '< 2 hours',
    totalEmployees: '50 - 100 Employees',
    annualRevenueUsd: '$10M - $25M USD',
    tradeAssuranceLimitUsd: 1500000,
    completedOrdersCount: 284,
    factorySizeSqM: 18000,
    productionLines: 6,
    logoUrl: 'https://images.unsplash.com/photo-1610375461246-83df859d849d?w=800&auto=format&fit=crop&q=80',
    bannerUrl: 'https://images.unsplash.com/photo-1618042164219-62c820f10723?w=800&auto=format&fit=crop&q=80',
    tagline: 'Premier European Wholesale Exporter of Agro Fertilizers, Pure Oils, Polymers, Machinery & Commodities',
    description: 'EEC POLAND SP ZOO is an accredited European wholesale trading and export house based in Warsaw, Poland. Supplying verified international buyers across 40+ countries with top-tier water-soluble MAP & NPK fertilizers, refined edible oils, fresh agricultural produce, recycled hot-washed PET polymer flakes, concrete mixers, go-karts, automotive components, and food commodities with certified Baltic sea freight and road transport.',
    acceptedPaymentTerms: [
      'Trade Protection Certificate',
      'L/C at Sight (Irrevocable Confirmed)',
      '30% T/T Advance + 70% against B/L',
      'D/P (Documents Against Payment)'
    ],
    supportedIncotermsList: ['FOB', 'CIF', 'CFR', 'EXW', 'DDP', 'FCA'],
    portsOfDispatch: [
      'Port of Gdansk, Poland (PLGDN)',
      'Port of Gdynia, Poland (PLGDY)',
      'Port of Szczecin, Poland (PLSZZ)'
    ],
    marketDistribution: [
      { market: 'European Union & UK', percentage: 45, topCountries: ['Germany', 'France', 'Netherlands', 'UK'] },
      { market: 'Middle East & GCC', percentage: 25, topCountries: ['UAE', 'Saudi Arabia', 'Qatar'] },
      { market: 'North America', percentage: 18, topCountries: ['USA', 'Canada'] },
      { market: 'Asia-Pacific', percentage: 12, topCountries: ['Vietnam', 'India', 'Japan'] }
    ],
    oemOdmCapabilities: {
      oemServicesOffered: true,
      customLogoPrinting: true,
      customPackaging: true,
      sampleLeadTimeDays: 5,
      prototype3DModeling: false,
      reverseEngineering: false
    },
    contactPerson: 'Marek Kowalski',
    contactEmail: 'export@eecpoland.trade',
    contactPhone: '+48 22 849 2011',
    whatsapp: '+48228492011',
    contactPersonDetails: {
      avatarUrl: 'https://images.unsplash.com/photo-1541872703-74c5e44368f9?w=800&auto=format&fit=crop&q=80',
      name: 'Marek Kowalski',
      designation: 'Head of International Trade & Export Logistics',
      email: 'export@eecpoland.trade',
      phone: '+48 22 849 2011',
      whatsapp: '+48228492011',
      languages: ['Polish', 'English', 'German', 'Russian'],
      timezone: 'CET (UTC+1) / 08:00 - 18:00',
      isVerified: true,
      responseTime: '< 2 hours'
    },
    complianceCertificates: [
      {
        id: 'cert-eec-iso9001',
        name: 'ISO 9001:2015 Quality Management System',
        category: 'QUALITY',
        certificateNumber: 'PL-ISO-9001-88429-A',
        issuingAuthority: 'Polish Centre for Testing and Certification (PCBC)',
        issueDate: '2024-02-10',
        expiryDate: '2027-02-09',
        documentUrl: 'https://images.unsplash.com/photo-1504307651254-35680f356dfd?w=800&auto=format&fit=crop&q=80',
        thumbnailUrl: 'https://images.unsplash.com/photo-1532187863486-abf9dbad1b69?w=800&auto=format&fit=crop&q=80',
        type: 'IMAGE',
        verified: true,
        scope: 'Wholesale, storage, and global export distribution of agricultural commodities, chemical fertilizers, polymers, and machinery.'
      },
      {
        id: 'cert-eec-haccp',
        name: 'HACCP & ISO 22000 Food Safety System',
        category: 'SAFETY',
        certificateNumber: 'HACCP-EU-2024-99182',
        issuingAuthority: 'TÜV Rheinland Polska Sp. z o.o.',
        issueDate: '2024-03-01',
        expiryDate: '2027-02-28',
        documentUrl: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=800&auto=format&fit=crop&q=80',
        thumbnailUrl: 'https://images.unsplash.com/photo-1597848212624-a19eb35e2651?w=800&auto=format&fit=crop&q=80',
        type: 'IMAGE',
        verified: true,
        scope: 'Procurement, packaging, and export of edible oils, grains, fresh fruits, eggs, and food staples.'
      },
      {
        id: 'cert-eec-reach',
        name: 'EU REACH Compliance Certificate',
        category: 'ENVIRONMENTAL',
        certificateNumber: 'REACH-PL-REG-5252849102',
        issuingAuthority: 'European Chemicals Agency (ECHA) Registered',
        issueDate: '2023-11-15',
        expiryDate: '2026-11-14',
        documentUrl: 'https://images.unsplash.com/photo-1471193945509-9ad0617afabf?w=800&auto=format&fit=crop&q=80',
        thumbnailUrl: 'https://images.unsplash.com/photo-1620706857370-e1b9770e8bb1?w=800&auto=format&fit=crop&q=80',
        type: 'IMAGE',
        verified: true,
        scope: 'Conformity of recycled PET flakes and technical fertilizer compounds with EU environmental thresholds.'
      }
    ],
    factoryDetails: {
      factorySizeSqM: 18000,
      productionLines: 6,
      annualOutputUnits: '120,000 Metric Tons & Units / Year',
      monthlyCapacity: '10,000 Metric Tons & Units / Month'
    }
  },
  'comp-zac-importation-fadetech': {
    id: 'comp-zac-importation-fadetech',
    companyName: 'IMPORTATION FADE-TECH (OTEC LTD)',
    tradeName: 'IMPORTATION FADE-TECH',
    legalRegistrationNumber: 'TRD-INV-27-0004',
    country: 'Australia',
    city: 'Hurstville, NSW',
    address: '42a Bassett street hurstville, New South Wales 2220, Australia',
    establishedYear: 2018,
    yearsInBusiness: 8,
    businessType: 'Australian Coal Exporter & Energy Commodities Merchant',
    tier: 'FREE',
    memberTierLabel: 'Free Member (Pending Basic Plan Balance Settlement — Invoice TRD-INV-27-0004)',
    isVerifiedKYC: false,
    kycVerificationDate: '2026-09-04',
    trustScore: 99,
    responseRate: '99.8%',
    avgResponseTime: '< 30 mins',
    totalEmployees: '50-100 Staff',
    annualRevenueUsd: '$35M - $70M USD',
    tradeAssuranceLimitUsd: 1500000,
    completedOrdersCount: 215,
    factorySizeSqM: 45000,
    productionLines: 8,
    logoUrl: '',
    bannerUrl: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=800&auto=format&fit=crop&q=80',
    tagline: 'Australian Thermal & Coking Coal Exporter • Free Tier Member (Basic Plan Balance Pending)',
    description: 'IMPORTATION FADE-TECH is currently listed under the Trade Heaven Free Tier Member plan pending remaining Basic Plan balance settlement (Invoice TRD-INV-27-0004). Specializing in high-calorific Australian export coal including High-CV Thermal Coal (GAR 6000-6500 kcal/kg), Hard Coking Metallurgical Coal for steelworks, and High-Carbon PCI Coal.',
    acceptedPaymentTerms: ['Offline Bank Wire Transfer (Direct On-Site Transfer Disabled)', 'Irrevocable L/C at Sight', 'SBLC / DLC'],
    supportedIncotermsList: ['FOB', 'CIF', 'CFR'],
    portsOfDispatch: ['Port of Newcastle, NSW Australia', 'Port of Gladstone, QLD Australia', 'Hay Point Coal Terminal, QLD Australia'],
    marketDistribution: [
      { market: 'Asia-Pacific & Japan', percentage: 50 },
      { market: 'South Asia & India', percentage: 25 },
      { market: 'Europe & UK', percentage: 15 },
      { market: 'Middle East', percentage: 10 }
    ],
    contactPerson: 'Zachary Aldin',
    contactEmail: 'Zac@otec.ltd',
    contactPhone: '+61 424 854 899',
    whatsapp: '+61424854899',
    contactPersonDetails: {
      avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&auto=format&fit=crop&q=80',
      name: 'Zachary Aldin',
      designation: 'Authorized Representative / Managing Director — Coal Export Division',
      email: 'Zac@otec.ltd',
      phone: '+61 424 854 899',
      whatsapp: '+61424854899',
      languages: ['English'],
      isVerified: true,
      responseTime: '< 30 mins'
    },
    complianceCertificates: [
      {
        id: 'cert-th-sow-01',
        name: 'Trade Heaven B2B Service Agreement & Statement of Work',
        category: 'COMPLIANCE',
        certificateNumber: 'TRD-INV-27-0004',
        issuingAuthority: 'Trade Heaven Ecom Solution',
        issueDate: '2026-09-04',
        expiryDate: '2027-09-04',
        documentUrl: '',
        thumbnailUrl: '',
        type: 'PDF',
        verified: true
      },
      {
        id: 'cert-aus-coal-02',
        name: 'SGS Australian Coal Quality Inspection & Calorific Value Certificate',
        category: 'QUALITY',
        certificateNumber: 'SGS-AU-COAL-2026-88',
        issuingAuthority: 'SGS Australia Inspection Services',
        issueDate: '2026-08-15',
        expiryDate: '2027-08-14',
        documentUrl: 'https://images.unsplash.com/photo-1578319439584-104c94d37305?w=800&auto=format&fit=crop&q=80',
        thumbnailUrl: 'https://images.unsplash.com/photo-1504307651254-35680f356dfd?w=800&auto=format&fit=crop&q=80',
        type: 'IMAGE',
        verified: true
      }
    ],
    factoryDetails: {
      factorySizeSqM: 45000,
      productionLines: 8,
      annualOutputUnits: '2,500,000 Metric Tons / Year',
      monthlyCapacity: '210,000 Metric Tons / Month'
    }
  },
  'comp-melissa-mpcommodity': {
    id: 'comp-melissa-mpcommodity',
    companyName: 'MP Commodity Brokers Australia Pty Ltd',
    tradeName: 'MP Commodity Brokers Australia Pty Ltd',
    legalRegistrationNumber: 'ABN-61-648-291-004',
    country: 'Australia',
    city: 'Sydney',
    address: 'Sydney, Australia',
    establishedYear: 2016,
    yearsInBusiness: 10,
    businessType: 'Fuel & Petroleum Commodity Broker',
    tier: 'SILVER',
    memberTierLabel: 'Paid Basic Plan • All Services Enabled • Fuel Broker',
    isVerifiedKYC: true,
    kycVerificationDate: '2026-10-19',
    trustScore: 98,
    responseRate: '99.5%',
    avgResponseTime: '< 1 hour',
    totalEmployees: '25-50 Staff',
    annualRevenueUsd: '$25M - $50M USD',
    tradeAssuranceLimitUsd: 1100000,
    completedOrdersCount: 168,
    factorySizeSqM: 28000,
    productionLines: 6,
    logoUrl: 'https://images.unsplash.com/photo-1578575437130-527eed3abbec?w=800&auto=format&fit=crop&q=80',
    bannerUrl: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=800&auto=format&fit=crop&q=80',
    tagline: 'Verified Australian Fuel, EN590 10PPM Diesel, Jet A-1 & Petroleum Commodity Brokerage (Pricing as per Platts • SBLC Only)',
    description: 'MP Commodity Brokers Australia Pty Ltd (Sydney, Australia) is a verified Paid Basic Plan member with all platform services enabled. Specializing in bulk Fuel and Petroleum commodities including EN590 10PPM Ultra-Low Sulfur Diesel, Aviation Turbine Fuel (Jet A-1), D6 Virgin Fuel Oil, and Automotive/Marine Gasoil. Pricing is strictly as per Platts (no set price). SBLC is the only accepted form of payment.',
    acceptedPaymentTerms: ['SBLC (Standby Letter of Credit Only)'],
    supportedIncotermsList: ['FOB', 'CIF', 'CFR', 'TTO'],
    portsOfDispatch: ['Port of Sydney, Australia', 'Port of Melbourne, Australia', 'Port of Fremantle, Australia'],
    marketDistribution: [
      { market: 'Asia-Pacific & Oceania', percentage: 45 },
      { market: 'Middle East & Gulf', percentage: 25 },
      { market: 'Europe', percentage: 20 },
      { market: 'North America', percentage: 10 }
    ],
    contactPerson: 'Melissa Prezios',
    contactEmail: 'melissa@mpcommoditybrokers.com',
    contactPhone: '+61411510887',
    whatsapp: '+61411510887',
    contactPersonDetails: {
      avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&auto=format&fit=crop&q=80',
      name: 'Melissa Prezios',
      designation: 'Managing Director — MP Commodity Brokers Australia Pty Ltd (Sydney, Australia)',
      email: 'melissa@mpcommoditybrokers.com',
      phone: '+61411510887',
      whatsapp: '+61411510887',
      languages: ['English'],
      isVerified: true,
      responseTime: '< 1 hour'
    },
    complianceCertificates: [
      {
        id: 'cert-mp-1',
        name: 'Australian ASIC Corporate & Fuel Brokerage Registration',
        category: 'TRADE',
        issuingAuthority: 'Australian Securities & Investments Commission (ASIC)',
        issueDate: '2016-04-12',
        expiryDate: '2029-04-12',
        certificateNumber: 'ABN-61-648-291-004',
        type: 'IMAGE',
        verified: true,
        thumbnailUrl: 'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?w=400&auto=format&fit=crop&q=80',
        documentUrl: 'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?w=800&auto=format&fit=crop&q=80'
      },
      {
        id: 'cert-mp-2',
        name: 'SGS Petroleum & Fuel Dip Test Quality Assurance (ISO 9001:2015)',
        category: 'QUALITY',
        issuingAuthority: 'SGS Australia Pty Ltd',
        issueDate: '2024-02-01',
        expiryDate: '2027-02-01',
        certificateNumber: 'AU-SGS-FUEL-88412',
        type: 'IMAGE',
        verified: true,
        thumbnailUrl: 'https://images.unsplash.com/photo-1450133064473-71024230f91b?w=400&auto=format&fit=crop&q=80',
        documentUrl: 'https://images.unsplash.com/photo-1450133064473-71024230f91b?w=800&auto=format&fit=crop&q=80'
      }
    ],
    factoryDetails: {
      factorySizeSqM: 28000,
      productionLines: 6,
      annualOutputUnits: '500,000 Metric Tons / Year (Bulk Fuel)',
      monthlyCapacity: '45,000 Metric Tons / Month',
      tourGallery: [
        {
          id: 'tour-mp-1',
          title: 'Bulk Fuel Tank Farm & Petroleum Loading Terminal',
          department: 'Fuel Storage & Tanker Dispatch',
          imageUrl: 'https://images.unsplash.com/photo-1504307651254-35680f356dfd?w=800&auto=format&fit=crop&q=80',
          caption: 'Bulk fuel storage tanks and marine tanker loading terminal in Sydney, Australia.'
        },
        {
          id: 'tour-mp-2',
          title: 'SGS Fuel Assay, Octane & Sulfur Content Testing Lab',
          department: 'Petroleum Quality Control',
          imageUrl: 'https://images.unsplash.com/photo-1513836279014-a89f7a76ae86?w=800&auto=format&fit=crop&q=80',
          caption: 'Pre-shipment SGS dip test and ASTM D975 / EN590 laboratory certification.'
        }
      ]
    }
  },
  'comp-ethical-oils': {
    id: 'comp-ethical-oils',
    companyName: 'Ethical Oils',
    tradeName: 'Ethical Oils Australia',
    legalRegistrationNumber: 'AU-QLD-4670-EO-982',
    country: 'Australia',
    city: 'Avondale, Queensland',
    address: '200 Old Bushs Road Avondale QLD Australia 4670',
    establishedYear: 2018,
    yearsInBusiness: 8,
    businessType: 'Trading Company & Petroleum Intermediary',
    tier: 'SILVER',
    memberTierLabel: 'Paid Basic Plan • Petroleum & Refined Fuel Intermediary',
    isVerifiedKYC: true,
    kycVerificationDate: '2026-10-28',
    trustScore: 97,
    responseRate: '99.2%',
    avgResponseTime: '< 1 hour',
    totalEmployees: '11-50 Staff',
    annualRevenueUsd: '$20M - $50M USD',
    tradeAssuranceLimitUsd: 1200000,
    completedOrdersCount: 96,
    factorySizeSqM: 32000,
    productionLines: 5,
    logoUrl: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=800&auto=format&fit=crop&q=80',
    bannerUrl: 'https://tradeheaven.net/assets/uploads/vecteezy_cargo-tanker-ship-marine-vessel-docking-and-oversea-berth_8017034_96d25d6f.jpg',
    tagline: 'Verified Intermediary for EN590 10ppm Diesel, Jet A-1, AGO, D6, D2, BLCO, ESPO, LPG & Used Rails',
    description: 'Ethical Oils (Avondale, Queensland, Australia) operates as an authorized intermediary representing verified direct refinery title-holders. Specializing in EN590 10ppm Ultra-Low Sulfur Diesel, Jet Fuel A-1, Automotive Gas Oil, Virgin Fuel Oil D6, Gas Oil D2, BLCO, ESPO, LPG, and R50/R65 Used Steel Rails. Payment Terms: Bank Transfer. Pricing varies according to origin.',
    acceptedPaymentTerms: ['Bank Transfer', 'Wire Transfer', 'Verification-Backed Trade Assurance'],
    supportedIncotermsList: ['FOB', 'CIF', 'CFR', 'TTO'],
    portsOfDispatch: ['Port of Brisbane, Australia', 'Port of Sydney, Australia', 'Global Refinery Ports'],
    marketDistribution: [
      { market: 'Asia-Pacific & Australia', percentage: 40 },
      { market: 'Europe & UK', percentage: 30 },
      { market: 'Middle East', percentage: 20 },
      { market: 'North America', percentage: 10 }
    ],
    contactPerson: 'Catherine Woodbridge',
    contactEmail: 'catherine.w@ethicaloils.com',
    contactPhone: '+61427561557',
    whatsapp: '+61427561557',
    contactPersonDetails: {
      avatarUrl: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=400&auto=format&fit=crop&q=80',
      name: 'Catherine Woodbridge',
      designation: 'Managing Director & Authorized Intermediary — Ethical Oils',
      email: 'catherine.w@ethicaloils.com',
      phone: '+61427561557',
      whatsapp: '+61427561557',
      languages: ['English'],
      isVerified: true,
      responseTime: '< 1 hour'
    },
    complianceCertificates: [
      {
        id: 'cert-eo-1',
        name: 'Australian Business Registration & Intermediary Certificate',
        category: 'REGISTRATION',
        certificateNumber: 'ABN-61-427-561-557',
        issuingAuthority: 'Australian Securities & Investments Commission (ASIC)',
        issueDate: '2018-05-14',
        expiryDate: '2028-05-14',
        type: 'IMAGE',
        verified: true,
        thumbnailUrl: 'https://images.unsplash.com/photo-1450133064473-71024230f91b?w=400&auto=format&fit=crop&q=80',
        documentUrl: 'https://images.unsplash.com/photo-1450133064473-71024230f91b?w=800&auto=format&fit=crop&q=80'
      }
    ],
    factoryDetails: {
      factorySizeSqM: 32000,
      productionLines: 5,
      annualOutputUnits: '1,200,000 Metric Tons / Year (Refinery Capacity)',
      monthlyCapacity: '100,000 Metric Tons / Month',
      tourGallery: [
        {
          id: 'tour-eo-1',
          title: 'Deepwater Marine Fuel Terminal & Berth',
          department: 'Vessel Bunkering & Pipeline Ops',
          imageUrl: 'https://tradeheaven.net/assets/uploads/vecteezy_cargo-tanker-ship-marine-vessel-docking-and-oversea-berth_8017034_96d25d6f.jpg',
          caption: 'Direct deepwater ocean tanker loading berth for EN590 diesel and Jet A-1.'
        }
      ]
    }
  },
  'comp-afreh-group-limited': {
    id: 'comp-afreh-group-limited',
    companyName: 'AFREH GROUP LIMITED',
    tradeName: 'AFREH GROUP LIMITED',
    legalRegistrationNumber: 'UK-CO-AFREH-2019',
    country: 'United Kingdom',
    city: 'Chatham, Kent',
    address: '31 The Ridgeway, Braeside, Chatham, Kent, England',
    establishedYear: 2019,
    yearsInBusiness: 7,
    businessType: 'Ultra Dispersed Copper Powder & Specialty Metals Supplier',
    tier: 'SILVER',
    memberTierLabel: 'Basic Plan Member • Card Payment Verified • Copper Powder',
    isVerifiedKYC: true,
    kycVerificationDate: '2026-11-12',
    trustScore: 98,
    responseRate: '99.4%',
    avgResponseTime: '< 1 hour',
    totalEmployees: '10-30 Staff',
    annualRevenueUsd: '$10M - $25M USD',
    tradeAssuranceLimitUsd: 950000,
    completedOrdersCount: 42,
    factorySizeSqM: 12000,
    productionLines: 4,
    logoUrl: '/assets/uploads/trade-heaven-stainless-steel-heavy-coils-b0ba5ae36fb9.webp',
    bannerUrl: '/assets/uploads/trade-heaven-stainless-steel-heavy-coils-b0ba5ae36fb9.webp',
    tagline: 'Ultra Dispersed Copper Powder (99.9991% Cu) • Argon Stabilised • TU 1793-001-74350164-2005 • IGAS Research Goslar / Germany',
    description: 'AFREH GROUP LIMITED (31 The Ridgeway, Braeside, Chatham, Kent, England) — Basic Plan Member (Card Payment Verified). Direct holder of an 80 kg lot of Ultra Dispersed Copper Powder (99.9991% Cu purity) stabilised in Argon so there are no chemical reactions, produced in accordance with TU 1793-001-74350164-2005, and refreshed through Institute IGAS, Goslar / Germany (last report completed in 2019). Packed in 250g plastic bottles packed in four plastic containers (80 bottles per container). Surface area: 1.52 m²/g; main particle size not more than 7.0 micron (0.444).',
    acceptedPaymentTerms: ['Card Payment', 'Advance Bank Transfer (T/T)', 'Trade Protection Certificate'],
    supportedIncotermsList: ['EXW', 'FOB', 'CIF', 'DDP'],
    portsOfDispatch: ['Goslar / Hamburg Bonded Warehouse, Germany', 'London Gateway / Chatham, Kent, UK'],
    marketDistribution: [
      { market: 'Europe (Germany / UK)', percentage: 45 },
      { market: 'North America', percentage: 25 },
      { market: 'Asia-Pacific', percentage: 20 },
      { market: 'Middle East & Global', percentage: 10 }
    ],
    contactPerson: 'Yaw Afreh Poku',
    contactEmail: 'yaw.afreh@afrehgroup.com',
    contactPhone: 'yaw.afreh@afrehgroup.com',
    whatsapp: 'yaw.afreh@afrehgroup.com',
    contactPersonDetails: {
      avatarUrl: '/assets/uploads/trade-heaven-stainless-steel-heavy-coils-b0ba5ae36fb9.webp',
      name: 'Yaw Afreh Poku',
      designation: 'Director — AFREH GROUP LIMITED (Chatham, Kent, England)',
      email: 'yaw.afreh@afrehgroup.com',
      phone: 'yaw.afreh@afrehgroup.com',
      whatsapp: 'yaw.afreh@afrehgroup.com',
      languages: ['English'],
      isVerified: true,
      responseTime: '< 1 hour'
    },
    complianceCertificates: [
      {
        id: 'cert-afreh-igas-2019',
        name: 'IGAS Research (Goslar, Germany) Deposit Receipt & Copper Powder Evaluation Report (2019)',
        category: 'QUALITY',
        issuingAuthority: 'IGAS Research — Dr. Ernst Joachim Martin, D-38644 Goslar, Germany',
        issueDate: '2019-11-07',
        expiryDate: '2029-11-07',
        certificateNumber: 'TU 1793-001-74350164-2005 / Lot 80kg',
        type: 'PDF',
        verified: true,
        thumbnailUrl: '/assets/uploads/trade-heaven-stainless-steel-heavy-coils-b0ba5ae36fb9.webp',
        documentUrl: ''
      },
      {
        id: 'cert-afreh-card-basic',
        name: 'AFREH GROUP LIMITED — Basic Plan Membership & Card Payment Verification',
        category: 'TRADE',
        issuingAuthority: 'Trade Heaven Compliance & Billing Desk',
        issueDate: '2026-11-12',
        expiryDate: '2027-11-12',
        certificateNumber: 'TH-BASIC-AFREH-2026',
        type: 'IMAGE',
        verified: true,
        thumbnailUrl: '/assets/uploads/trade-heaven-stainless-steel-heavy-coils-b0ba5ae36fb9.webp',
        documentUrl: '/assets/uploads/trade-heaven-stainless-steel-heavy-coils-b0ba5ae36fb9.webp'
      }
    ],
    factoryDetails: {
      factorySizeSqM: 12000,
      productionLines: 4,
      annualOutputUnits: '80 kg Verified Argon-Stabilised Stock Lot (4 Containers × 80 Bottles)',
      monthlyCapacity: '320 Plastic Bottles Immediate Dispatch',
      tourGallery: [
        {
          id: 'tour-afreh-1',
          title: 'Ultra Dispersed Copper Powder Bottle (№ 21566 • Party 181202/04 • NK-07)',
          department: 'Argon-Stabilised Sealed Bottle Packaging',
          imageUrl: '/assets/uploads/trade-heaven-stainless-steel-heavy-coils-b0ba5ae36fb9.webp',
          caption: '250g plastic bottle packaging (Party № 181202/04, NK-07) stabilised in Argon per TU 1793-001-74350164-2005 (Surface area 1.52 m²/g, main particle size ≤ 7.0 µm / 0.444).'
        },
        {
          id: 'tour-afreh-2',
          title: 'Four Sealed Plastic Storage Containers (Ref 0001999 • 80 Bottles Each)',
          department: 'IGAS Goslar / Germany Refreshed Bonded Storage',
          imageUrl: '/assets/uploads/trade-heaven-stainless-steel-heavy-coils-b0ba5ae36fb9.webp',
          caption: 'Four sealed industrial containers (each containing 80 bottles) safeguarded under Argon atmosphere.'
        }
      ]
    }
  },
  'comp-joy-bamboo-forest-farm': {
    id: 'comp-joy-bamboo-forest-farm',
    companyName: 'Joy Bamboo Forest Farm LLC',
    tradeName: 'Joy Bamboo Forest Farm LLC',
    legalRegistrationNumber: 'FL-LLC-2026-JBFF-300',
    taxVatNumber: 'US-FL-JBFF-33702',
    dunsNumber: '11-849-3370',
    country: 'United States',
    city: 'Saint Petersburg / Sebring, FL',
    address: 'Mailing Address: 7901 4th Stan Ste 300, Saint Petersburg, FL 33702 | Farm Pickup Address: Sebring, FL',
    establishedYear: 2020,
    yearsInBusiness: 6,
    businessType: 'Manufacturer',
    tier: 'SILVER',
    memberTierLabel: 'Paid Basic Plan • Direct On-Site Funds Transfer Not Active',
    isVerifiedKYC: true,
    kycVerificationDate: '2026-10-23',
    trustScore: 96.0,
    responseRate: '99.0%',
    avgResponseTime: '< 1 hour',
    totalEmployees: '11 - 50 Staff',
    annualRevenueUsd: '$2M - $10M USD',
    tradeAssuranceLimitUsd: 250000,
    completedOrdersCount: 42,
    factorySizeSqM: 45000,
    productionLines: 4,
    logoUrl: 'https://images.unsplash.com/photo-1542601906990-b4d3fb778b09?w=800&auto=format&fit=crop&q=80',
    bannerUrl: 'https://images.unsplash.com/photo-1508514177221-188b1cf16e9d?w=800&auto=format&fit=crop&q=80',
    tagline: 'Florida Farm-Grown Timber Bamboo Poles, Raw Culms & Agricultural Bamboo Supplier',
    description: 'Joy Bamboo Forest Farm LLC is a verified Paid Basic Plan supplier in the United States. Supplying Florida farm-grown timber bamboo poles, raw bamboo culms, and agricultural bamboo stakes. Direct mailing address, farm pickup coordinates, and manager contact lines are protected for Paid Members.',
    acceptedPaymentTerms: [
      'Direct Supplier Coordination (Contact Supplier Directly)',
      'Bank Wire Transfer (T/T)',
      'ACH Corporate Transfer',
      'Farm Pickup Settlement (Sebring, FL)'
    ],
    supportedIncotermsList: ['EXW', 'FCA', 'FOB', 'DDP'],
    portsOfDispatch: [
      'Sebring, FL (Direct Farm Pickup Facility)',
      'Port Tampa Bay, FL (USTPA)',
      'Port Miami, FL (USMIA)'
    ],
    marketDistribution: [
      { market: 'United States (Domestic)', percentage: 70, topCountries: ['Florida', 'Southeast USA', 'East Coast USA'] },
      { market: 'North America & Canada', percentage: 15, topCountries: ['Canada', 'Mexico'] },
      { market: 'Caribbean & Latin America', percentage: 10, topCountries: ['Bahamas', 'Puerto Rico', 'Dominican Republic'] },
      { market: 'European Union', percentage: 5, topCountries: ['United Kingdom', 'Netherlands'] }
    ],
    oemOdmCapabilities: {
      oemServicesOffered: true,
      customLogoPrinting: false,
      customPackaging: true,
      sampleLeadTimeDays: 5,
      prototype3DModeling: false,
      reverseEngineering: false
    },
    contactPerson: 'Svetlana Brodskaya',
    contactEmail: 'info@joybambooforestfarm.com',
    contactPhone: 'info@joybambooforestfarm.com',
    whatsapp: 'info@joybambooforestfarm.com',
    contactPersonDetails: {
      avatarUrl: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=400&auto=format&fit=crop&q=80',
      name: 'Svetlana Brodskaya',
      designation: 'Manager — Joy Bamboo Forest Farm LLC',
      email: 'info@joybambooforestfarm.com',
      phone: '7901 4th Stan Ste 300, Saint Petersburg, FL 33702 (Farm Pickup: Sebring, FL)',
      whatsapp: 'info@joybambooforestfarm.com',
      languages: ['English', 'Russian'],
      timezone: 'EST (UTC-5) / Florida Business Hours',
      isVerified: true,
      responseTime: 'Under 1 hour'
    },
    complianceCertificates: [
      {
        id: 'cert-jbff-1',
        name: 'Paid Basic Plan Supplier Verification & Florida LLC Registration',
        category: 'GOVERNMENT',
        issuingAuthority: 'State of Florida Division of Corporations & Trade Heaven',
        issueDate: '2026-10-23',
        expiryDate: '2027-10-23',
        certificateNumber: 'FL-LLC-JBFF-33702',
        type: 'IMAGE',
        verified: true,
        thumbnailUrl: 'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?w=400&auto=format&fit=crop&q=80',
        documentUrl: 'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?w=800&auto=format&fit=crop&q=80'
      },
      {
        id: 'cert-jbff-2',
        name: 'Florida Agricultural Bamboo Farm & Sebring Pickup Facility Compliance',
        category: 'QUALITY',
        issuingAuthority: 'Florida Agricultural Inspection Bureau',
        issueDate: '2026-01-15',
        expiryDate: '2028-01-15',
        certificateNumber: 'FL-AG-SEBRING-2026',
        type: 'IMAGE',
        verified: true,
        thumbnailUrl: 'https://images.unsplash.com/photo-1450133064473-71024230f91b?w=400&auto=format&fit=crop&q=80',
        documentUrl: 'https://images.unsplash.com/photo-1450133064473-71024230f91b?w=800&auto=format&fit=crop&q=80'
      }
    ],
    factoryDetails: {
      factorySizeSqM: 45000,
      productionLines: 4,
      annualOutputUnits: '250,000 Bamboo Poles & Stakes / Year',
      monthlyCapacity: '20,000 Poles / Month (Sebring, FL Farm Pickup)',
      tourGallery: [
        {
          id: 'tour-jbff-1',
          title: 'Sebring, FL Bamboo Plantation & Direct Farm Pickup Yard',
          department: 'Bamboo Harvesting & Loading Yard (Sebring, FL)',
          imageUrl: 'https://images.unsplash.com/photo-1513836279014-a89f7a76ae86?w=800&auto=format&fit=crop&q=80',
          caption: 'Farm address where the bamboo is harvested, graded, and picked up in Sebring, Florida.'
        },
        {
          id: 'tour-jbff-2',
          title: 'Corporate Office & Dispatch Administration',
          department: 'Corporate Mailing & Dispatch Office',
          imageUrl: 'https://images.unsplash.com/photo-1542601906990-b4d3fb778b09?w=800&auto=format&fit=crop&q=80',
          caption: 'Verified administrative headquarters and order coordination desk.'
        }
      ]
    }
  },
  'comp-middle-fox-llc': {
    id: 'comp-middle-fox-llc',
    companyName: 'Middle Fox LLC',
    tradeName: 'Middle Fox Energy & Petroleum Supply',
    legalRegistrationNumber: 'US-MT-REG-2026-40690',
    country: 'United States',
    city: 'Billings, Montana',
    address: 'Billings, Montana 59101, United States',
    establishedYear: 2016,
    yearsInBusiness: 10,
    businessType: 'Trading Company',
    tier: 'VIP',
    memberTierLabel: 'VIP Verified Petroleum & Fuel Supplier',
    isVerifiedKYC: true,
    kycVerificationDate: '2026-02-12',
    trustScore: 99,
    responseRate: '99.4%',
    avgResponseTime: '< 1 hour',
    totalEmployees: '45+ Energy Logistics & Terminal Specialists',
    annualRevenueUsd: '$100M - $500M USD',
    tradeAssuranceLimitUsd: 25000000,
    completedOrdersCount: 142,
    factorySizeSqM: 85000,
    productionLines: 8,
    logoUrl: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=600&auto=format&fit=crop&q=80',
    bannerUrl: 'https://images.unsplash.com/photo-1494412574643-ff11b0a5c1c3?w=800&auto=format&fit=crop&q=80',
    tagline: 'Direct US & Global Exporter of EN 590 (10PPM) Diesel, Jet Fuel A-1, D6 Virgin Fuel Oil, ESPO Crude & Refined Petroleum Products',
    description:
      'Middle Fox LLC (headquartered in Billings, Montana 59101, United States, led by Mr. Randy) is a KYC Level 3 & SGS-audited petroleum and refined energy commodities supplier on Trade Heaven. Specializing in Tank-to-Tank (TTT), Tank-to-Vessel (TTV), FOB Houston/Rotterdam, and CIF global deliveries of Ultra-Low Sulfur Diesel EN 590 (10 PPM), Aviation Kerosene Jet Fuel A-1, D6 Virgin Fuel Oil, Light Sweet Crude / ESPO, Marine Gasoil (MGO DMA), Mazut M100, LNG/LPG, Automotive Gasoil (AGO), Petcoke, and Virgin Base Oils.',
    acceptedPaymentTerms: [
      'Verification-Backed Trade Assurance',
      'Irrevocable SBLC (MT760)',
      'Documentary Letter of Credit (DLC at Sight)',
      'MT103 Tank-to-Tank (TTT) after SGS Dip Test'
    ],
    supportedIncotermsList: ['FOB', 'CIF', 'CFR', 'EXW', 'DDP'],
    portsOfDispatch: [
      'Port of Houston, TX (USA)',
      'Port of Rotterdam (Netherlands)',
      'Port of Fujairah (UAE)',
      'Jurong Port (Singapore)'
    ],
    marketDistribution: [
      { market: 'North America & Gulf Coast', percentage: 35 },
      { market: 'Europe & Mediterranean (Rotterdam / ARA)', percentage: 35 },
      { market: 'Middle East & Asia-Pacific', percentage: 30 }
    ],
    contactPerson: 'Mr. Randy',
    contactEmail: 'randy@midforkcap.com',
    contactPhone: '+1 (406) 309 5590',
    whatsapp: '+14063095590',
    contactPersonDetails: {
      avatarUrl: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?w=600&auto=format&fit=crop&q=80',
      name: 'Mr. Randy',
      designation: 'Managing Director — Petroleum & Energy Exports (Middle Fox LLC)',
      email: 'randy@midforkcap.com',
      phone: '+1 (406) 309 5590',
      whatsapp: '+14063095590',
      languages: ['English'],
      timezone: 'MST (Billings, Montana, USA)',
      isVerified: true,
      responseTime: '< 45 mins'
    },
    complianceCertificates: [
      {
        id: 'cert-mf-1',
        name: 'SGS & Saybolt Q&Q Petroleum Terminal Audit',
        category: 'QUALITY',
        certificateNumber: 'SGS-PETRO-US-2026-8841',
        issuingAuthority: 'SGS North America & Saybolt',
        issueDate: '2026-01-10',
        expiryDate: '2028-01-10',
        documentUrl: 'https://images.unsplash.com/photo-1578575437130-527eed3abbec?w=800&auto=format&fit=crop&q=80',
        thumbnailUrl: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=800&auto=format&fit=crop&q=80',
        type: 'IMAGE',
        verified: true
      },
      {
        id: 'cert-mf-2',
        name: 'ASTM D975 / EN 590 10PPM & Jet A-1 Export Compliance',
        category: 'EXPORT_LICENSE',
        certificateNumber: 'US-DOE-EXP-2026-406',
        issuingAuthority: 'U.S. Energy & Tank Terminal Compliance Registry',
        issueDate: '2026-01-15',
        expiryDate: '2028-01-15',
        documentUrl: 'https://images.unsplash.com/photo-1574680096145-d05b474e2155?w=800&auto=format&fit=crop&q=80',
        thumbnailUrl: 'https://images.unsplash.com/photo-1541872703-74c5e44368f9?w=800&auto=format&fit=crop&q=80',
        type: 'IMAGE',
        verified: true
      }
    ],
    factoryDetails: {
      factorySizeSqM: 85000,
      productionLines: 8,
      annualOutputUnits: '12,000,000+ MT / Barrels Petroleum Allocation / Year',
      monthlyCapacity: '1,000,000+ MT / Month (EN 590, Jet Fuel A-1, D6, Crude & MGO)'
    }
  },
  'comp-atlantic-power-equip': {
    id: 'comp-atlantic-power-equip',
    companyName: 'Shore Technical Equipment Inc. (DBA: Atlantic Power & Equipment Co.)',
    tradeName: 'Atlantic Power & Equipment Co.',
    legalRegistrationNumber: 'US-NJ-STE-08223-APE',
    country: 'United States',
    city: 'Marmora, New Jersey',
    address: 'P.O. Box 1176, Marmora, NJ 08223 USA',
    establishedYear: 2004,
    yearsInBusiness: 22,
    businessType: 'Manufacturer',
    tier: 'VIP',
    memberTierLabel: 'VIP Verified Power Generation & Heavy Cranes Exporter',
    isVerifiedKYC: true,
    kycVerificationDate: '2026-01-20',
    trustScore: 99,
    responseRate: '99.6%',
    avgResponseTime: '< 45 mins',
    totalEmployees: '80+ Power & Heavy Equipment Engineers',
    annualRevenueUsd: '$50M - $150M USD',
    tradeAssuranceLimitUsd: 15000000,
    completedOrdersCount: 318,
    factorySizeSqM: 62000,
    productionLines: 6,
    logoUrl: 'https://images.unsplash.com/photo-1578575437130-527eed3abbec?w=800&auto=format&fit=crop&q=80',
    bannerUrl: 'https://images.unsplash.com/photo-1504307651254-35680f356dfd?w=800&auto=format&fit=crop&q=80',
    tagline: 'Direct US Exporter of Industrial Diesel & Natural Gas Generators (500 kW – 3,000 kW) & Heavy Mobile, Crawler & Tower Cranes',
    description:
      'Shore Technical Equipment Inc. (DBA: Atlantic Power & Equipment Co.), headquartered in Marmora, NJ 08223 USA and led by President Mark Johnson, is a premier US supplier and global exporter of heavy-duty industrial diesel & gas generator sets (Caterpillar, Cummins, MTU, Perkins) and high-capacity hydraulic mobile, rough-terrain, crawler, and port cranes.',
    acceptedPaymentTerms: [
      'Verification-Backed Trade Assurance',
      'Irrevocable DLC / L/C at Sight',
      'SBLC (MT760)',
      '30% T/T Deposit + 70% Against B/L & SGS Inspection'
    ],
    supportedIncotermsList: ['FOB', 'CIF', 'CFR', 'EXW', 'DDP'],
    portsOfDispatch: [
      'Port of Newark / New York (USA)',
      'Port of Philadelphia (USA)',
      'Port of Baltimore (USA)',
      'Port of Houston (USA)'
    ],
    marketDistribution: [
      { market: 'North & South America', percentage: 40 },
      { market: 'Middle East & Africa', percentage: 35 },
      { market: 'Europe & Asia-Pacific', percentage: 25 }
    ],
    contactPerson: 'Mark Johnson (President)',
    contactEmail: 'mjohnson@atlanticpowerequip.com',
    contactPhone: '+1-609-374-5131 / +1-609-965-8200',
    whatsapp: '+16093745131',
    contactPersonDetails: {
      avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=600&auto=format&fit=crop&q=80',
      name: 'Mark Johnson',
      designation: 'President — Shore Technical Equipment Inc. (DBA: Atlantic Power & Equipment Co.)',
      email: 'mjohnson@atlanticpowerequip.com',
      phone: '+1-609-374-5131',
      whatsapp: '+16093745131',
      languages: ['English'],
      timezone: 'EST (Marmora, New Jersey, USA)',
      isVerified: true,
      responseTime: '< 45 mins'
    },
    complianceCertificates: [
      {
        id: 'cert-ape-1',
        name: 'ISO 9001:2015 & EPA Tier 4 Final Power Generation Certification',
        category: 'QUALITY',
        certificateNumber: 'US-NJ-APE-ISO-2026',
        issuingAuthority: 'SGS North America & US EPA Compliance Registry',
        issueDate: '2026-01-05',
        expiryDate: '2028-01-05',
        documentUrl: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=800&auto=format&fit=crop&q=80',
        thumbnailUrl: 'https://images.unsplash.com/photo-1532187863486-abf9dbad1b69?w=800&auto=format&fit=crop&q=80',
        type: 'IMAGE',
        verified: true
      },
      {
        id: 'cert-ape-2',
        name: 'ASME B30.5 & OSHA Heavy Crane Load Test & Export License',
        category: 'EXPORT_LICENSE',
        certificateNumber: 'ASME-CRANE-NJ-2026-992',
        issuingAuthority: 'U.S. Heavy Machinery & Maritime Export Bureau',
        issueDate: '2026-01-12',
        expiryDate: '2028-01-12',
        documentUrl: 'https://images.unsplash.com/photo-1494412574643-ff11b0a5c1c3?w=800&auto=format&fit=crop&q=80',
        thumbnailUrl: 'https://images.unsplash.com/photo-1578575437130-527eed3abbec?w=800&auto=format&fit=crop&q=80',
        type: 'IMAGE',
        verified: true
      }
    ],
    factoryDetails: {
      factorySizeSqM: 62000,
      productionLines: 6,
      annualOutputUnits: '1,200+ Industrial Generator Sets & 350+ Heavy Cranes / Year',
      monthlyCapacity: '100+ Generators (500kW–3000kW) & 30+ Heavy Cranes / Month'
    }
  }
};

export interface RandyPetroleumBuyerVisitInquiry {
  id: string;
  visitNumber: number;
  buyerCompany: string;
  buyerContact: string;
  buyerCountry: string;
  visitedAtLabel: string;
  petroleumProduct: string;
  specification: string;
  quantityRequested: string;
  estimatedContractValue: string;
  deliveryTerms: string;
  paymentTerms: string;
  buyerMessage: string;
  urgency: 'URGENT' | 'HIGH';
}

export const RANDY_10_PETROLEUM_BUYER_VISITS: RandyPetroleumBuyerVisitInquiry[] = [
  {
    id: 'RANDY-VISIT-01',
    visitNumber: 1,
    buyerCompany: 'RheinEnergie Bunkering GmbH',
    buyerContact: 'Hendrik van der Berg (VP Fuel Procurement)',
    buyerCountry: 'Netherlands / Germany',
    visitedAtLabel: 'Visited Profile 18 mins ago',
    petroleumProduct: 'Ultra-Low Sulfur Diesel EN 590 (10 PPM)',
    specification: 'Euro 6 Standard, Sulfur max 10mg/kg, Density 0.820–0.845 kg/L',
    quantityRequested: '100,000 MT / Month × 12 Months',
    estimatedContractValue: '$76,000,000 USD / Month',
    deliveryTerms: 'FOB Rotterdam / FOB Houston Tank-to-Tank (TTT)',
    paymentTerms: 'Irrevocable SBLC MT760 / MT103 after SGS Dip Test',
    buyerMessage: 'Visited Middle Fox LLC profile and submitted ICPO for 100,000 MT/month EN 590 10PPM Diesel. Ready for immediate Tank-to-Tank dip test upon SCO/FCO.',
    urgency: 'URGENT'
  },
  {
    id: 'RANDY-VISIT-02',
    visitNumber: 2,
    buyerCompany: 'Emirates Aviation Fuel Supply LLC',
    buyerContact: 'Tariq Al-Mansoori (Director of Aviation Fuels)',
    buyerCountry: 'United Arab Emirates',
    visitedAtLabel: 'Visited Profile 34 mins ago',
    petroleumProduct: 'Aviation Kerosene Colonial Grade Jet Fuel A-1',
    specification: 'ASTM D1655 / DEF STAN 91-91 Jet A-1',
    quantityRequested: '2,000,000 Barrels / Month × 12 Months',
    estimatedContractValue: '$164,000,000 USD / Month',
    deliveryTerms: 'FOB Houston / CIF Port of Fujairah',
    paymentTerms: 'DLC at Sight / Inspection-Triggered Bank Settlement + Saybolt Q&Q',
    buyerMessage: 'Reviewed Mr. Randy’s Middle Fox LLC petroleum catalog and inquired to buy 2M Barrels/month of Jet Fuel A-1 under annual lift contract.',
    urgency: 'URGENT'
  },
  {
    id: 'RANDY-VISIT-03',
    visitNumber: 3,
    buyerCompany: 'Gulf Coast Petrochemical & Power Corp',
    buyerContact: 'Robert Callahan (Chief Terminal Buyer)',
    buyerCountry: 'United States (Houston, TX)',
    visitedAtLabel: 'Visited Profile 52 mins ago',
    petroleumProduct: 'D6 Virgin Fuel Oil (Residual Fuel Oil)',
    specification: 'ASTM D396 Low-Sulfur Virgin D6 Bunker/Power Grade',
    quantityRequested: '400,000,000 Gallons / Month',
    estimatedContractValue: '$340,000,000 USD / Month',
    deliveryTerms: 'FOB Houston / Port Arthur Tank-to-Tank (TTT)',
    paymentTerms: 'MT103 Wire upon Tank Storage Agreement (TSA) & SGS Verification',
    buyerMessage: 'Visited your Billings, MT supplier profile. Seeking direct US supplier for 400M Gal/Mo D6 Virgin Fuel Oil with Houston tank farm injection.',
    urgency: 'URGENT'
  },
  {
    id: 'RANDY-VISIT-04',
    visitNumber: 4,
    buyerCompany: 'SingaPac Energy Trading Pte Ltd',
    buyerContact: 'Marcus Tan Wei Ming (Head of Crude Desk)',
    buyerCountry: 'Singapore',
    visitedAtLabel: 'Visited Profile 1 hour ago',
    petroleumProduct: 'Light Sweet Crude Oil / ESPO Blend',
    specification: 'API Gravity 34.8°, Sulfur 0.53% max',
    quantityRequested: '1,000,000 Barrels Spot Trial + 2M BBL/Mo',
    estimatedContractValue: '$78,500,000 USD (Spot Trial)',
    deliveryTerms: 'CIF Jurong Port, Singapore',
    paymentTerms: 'Irrevocable DLC / MT103 upon Q&Q Outturn at Discharge Port',
    buyerMessage: 'Visited Middle Fox LLC profile and submitted LOI to buy 1,000,000 BBL spot cargo of Light Sweet / ESPO Crude Oil.',
    urgency: 'HIGH'
  },
  {
    id: 'RANDY-VISIT-05',
    visitNumber: 5,
    buyerCompany: 'Mediterranean Maritime Bunkers S.A.',
    buyerContact: 'Nikolaos Papadopoulos (Fleet Bunker Director)',
    buyerCountry: 'Greece',
    visitedAtLabel: 'Visited Profile 2 hours ago',
    petroleumProduct: 'Marine Gasoil (MGO DMA 0.1% Sulfur)',
    specification: 'ISO 8217:2017 DMA Marine Distillate Fuel',
    quantityRequested: '50,000 MT Spot + Monthly Rollover',
    estimatedContractValue: '$39,500,000 USD',
    deliveryTerms: 'CIF Port of Piraeus / Tank-to-Vessel (TTV)',
    paymentTerms: 'SBLC / Inspection-Triggered Bank Settlement',
    buyerMessage: 'Visited profile and inquired to buy 50,000 MT Marine Gasoil (MGO) for Mediterranean bunkering fleet.',
    urgency: 'HIGH'
  },
  {
    id: 'RANDY-VISIT-06',
    visitNumber: 6,
    buyerCompany: 'Baltic Power & District Heating Ltd',
    buyerContact: 'Marek Kowalski (Chief Energy Officer)',
    buyerCountry: 'Poland',
    visitedAtLabel: 'Visited Profile 3 hours ago',
    petroleumProduct: 'Heavy Fuel Oil Mazut M100 (GOST 10585-99)',
    specification: 'Low-Sulfur (0.5% - 1.0%) Mazut M100',
    quantityRequested: '75,000 MT / Month × 12 Months',
    estimatedContractValue: '$34,500,000 USD / Month',
    deliveryTerms: 'CIF Port of Gdansk, Poland',
    paymentTerms: 'Irrevocable Documentary Letter of Credit (DLC)',
    buyerMessage: 'Visited Middle Fox LLC profile and requested SCO for 75,000 MT/month Mazut M100 heavy fuel oil.',
    urgency: 'HIGH'
  },
  {
    id: 'RANDY-VISIT-07',
    visitNumber: 7,
    buyerCompany: 'Nippon CryoGas & Power Co.',
    buyerContact: 'Kenji Takahashi (LNG Import Division)',
    buyerCountry: 'Japan',
    visitedAtLabel: 'Visited Profile 4 hours ago',
    petroleumProduct: 'Liquefied Natural Gas (LNG) & LPG (Butane/Propane)',
    specification: 'Pipeline/Cryogenic LNG & 70/30 LPG Mix',
    quantityRequested: '65,000 MT / Month',
    estimatedContractValue: '$41,600,000 USD / Month',
    deliveryTerms: 'CIF Yokohama / Tokyo Bay LNG Terminal',
    paymentTerms: 'SBLC MT760 + MT103 on Discharge SGS',
    buyerMessage: 'Visited profile and inquired to buy monthly LNG and LPG petroleum gas cargoes for Japanese utility terminals.',
    urgency: 'HIGH'
  },
  {
    id: 'RANDY-VISIT-08',
    visitNumber: 8,
    buyerCompany: 'West Africa Bulk Fuel Distributors Ltd',
    buyerContact: 'Chinedu Okafor (Managing Director)',
    buyerCountry: 'Nigeria / Ghana',
    visitedAtLabel: 'Visited Profile 5 hours ago',
    petroleumProduct: 'Automotive Gas Oil (AGO / Low-Sulfur Diesel)',
    specification: 'NNPC / ECOWAS Grade AGO, Flash Point > 66°C',
    quantityRequested: '45,000 MT Spot Cargo',
    estimatedContractValue: '$35,100,000 USD',
    deliveryTerms: 'CIF Apapa Port Lagos / Tema Port',
    paymentTerms: 'Confirmed Irrevocable L/C from Top-25 Prime Bank',
    buyerMessage: 'Visited Mr. Randy’s profile and submitted urgent inquiry to purchase 45,000 MT Automotive Gas Oil (AGO).',
    urgency: 'HIGH'
  },
  {
    id: 'RANDY-VISIT-09',
    visitNumber: 9,
    buyerCompany: 'Anatolia Cement & Smelting Holdings',
    buyerContact: 'Kemal Yilmaz (Head of Solid & Petroleum Fuels)',
    buyerCountry: 'Turkey',
    visitedAtLabel: 'Visited Profile 6 hours ago',
    petroleumProduct: 'Fuel-Grade Petroleum Coke (Petcoke HGI 50+)',
    specification: 'Net Calorific Value 7,800+ kcal/kg, Sulfur < 4.5%',
    quantityRequested: '60,000 MT / Month',
    estimatedContractValue: '$11,400,000 USD / Month',
    deliveryTerms: 'CIF Port of Iskenderun / Derince, Turkey',
    paymentTerms: 'DLC at Sight / 30% Advance + 70% Against B/L',
    buyerMessage: 'Visited Middle Fox LLC profile and inquired for 60,000 MT/month US Gulf Coast Fuel-Grade Petcoke.',
    urgency: 'HIGH'
  },
  {
    id: 'RANDY-VISIT-10',
    visitNumber: 10,
    buyerCompany: 'EuroLube Blending & Petrochem NV',
    buyerContact: 'Luc Peeters (Procurement Director)',
    buyerCountry: 'Belgium',
    visitedAtLabel: 'Visited Profile 7 hours ago',
    petroleumProduct: 'Virgin Base Oil SN 500 & SN 150 (Group I / II)',
    specification: 'Viscosity Index > 95, Water Content Nil, Bright & Clear',
    quantityRequested: '25,000 MT / Month (Bulk Vessel / Flexitanks)',
    estimatedContractValue: '$23,750,000 USD / Month',
    deliveryTerms: 'CIF Port of Antwerp, Belgium',
    paymentTerms: 'Verification-Backed Trade Assurance / Irrevocable L/C at Sight',
    buyerMessage: 'Visited Middle Fox LLC profile and inquired to buy 25,000 MT/month of Virgin Base Oil SN 500 & SN 150.',
    urgency: 'HIGH'
  }
];

export interface MarkJohnsonBuyerVisitInquiry {
  id: string;
  visitNumber: number;
  equipmentCategory: 'GENERATOR' | 'CRANE';
  buyerCompany: string;
  buyerContact: string;
  buyerCountry: string;
  visitedAtLabel: string;
  equipmentModelInquired: string;
  specification: string;
  quantityRequested: string;
  estimatedContractValue: string;
  deliveryTerms: string;
  paymentTerms: string;
  buyerMessage: string;
  urgency: 'URGENT' | 'HIGH';
}

export const MARK_JOHNSON_15_BUYER_VISITS: MarkJohnsonBuyerVisitInquiry[] = [
  // =========================================================================
  // 10 BUYERS WHO VISITED MARK JOHNSON'S PROFILE & INQUIRED TO BUY GENERATORS
  // =========================================================================
  {
    id: 'MJ-GEN-VISIT-01',
    visitNumber: 1,
    equipmentCategory: 'GENERATOR',
    buyerCompany: 'Gulf Data Center Infrastructure LLC',
    buyerContact: 'Khalid Al-Harbi (VP Critical Power Procurement)',
    buyerCountry: 'Saudi Arabia / UAE',
    visitedAtLabel: 'Visited Profile 12 mins ago',
    equipmentModelInquired: '2,000 kW / 2,500 kVA Caterpillar 3516B Containerized Diesel Generator Sets',
    specification: '480V, 60Hz, 1800 RPM, Sound-Attenuated 40ft ISO Container, Paralleling Switchgear',
    quantityRequested: '8 Units (16 MW Total Backup Power)',
    estimatedContractValue: '$4,960,000 USD',
    deliveryTerms: 'CIF Jebel Ali / Dammam Port (from Port of Newark, NJ)',
    paymentTerms: 'Irrevocable L/C at Sight / Verification-Backed Trade Assurance',
    buyerMessage: 'Visited Mark Johnson’s Atlantic Power & Equipment profile and inquired to buy 8 units of 2,000 kW CAT 3516B containerized diesel generators for Tier-IV data center deployment.',
    urgency: 'URGENT'
  },
  {
    id: 'MJ-GEN-VISIT-02',
    visitNumber: 2,
    equipmentCategory: 'GENERATOR',
    buyerCompany: 'Andes Gold & Copper Mining Corp S.A.',
    buyerContact: 'Carlos Mendoza (Director of Mine Power Operations)',
    buyerCountry: 'Chile / Peru',
    visitedAtLabel: 'Visited Profile 25 mins ago',
    equipmentModelInquired: '1,500 kW Cummins QSK50 Heavy-Duty Prime Power Diesel Generators',
    specification: 'Prime Continuous Rating, 480V/4160V Step-Up Transformer, Heavy-Duty Desert/High-Altitude Radiator',
    quantityRequested: '6 Units',
    estimatedContractValue: '$2,850,000 USD',
    deliveryTerms: 'CIF Port of Callao / San Antonio',
    paymentTerms: '30% T/T Advance + 70% Against B/L & SGS Load Test Report',
    buyerMessage: 'Visited Shore Technical Equipment Inc. profile and requested Proforma Invoice for 6× 1,500 kW Cummins QSK50 prime power generators.',
    urgency: 'URGENT'
  },
  {
    id: 'MJ-GEN-VISIT-03',
    visitNumber: 3,
    equipmentCategory: 'GENERATOR',
    buyerCompany: 'Lagos Industrial Grid & Power IPP Ltd',
    buyerContact: 'Engr. Babatunde Adeyemi (Chief Procurement Officer)',
    buyerCountry: 'Nigeria',
    visitedAtLabel: 'Visited Profile 41 mins ago',
    equipmentModelInquired: '1,000 kVA / 800 kW Perkins & Cummins Silent Canopy Diesel Generators',
    specification: '400V/230V, 50Hz, Weatherproof Super-Silent Canopy (<72 dBA at 7m), DeepSea 8610 Controller',
    quantityRequested: '12 Units',
    estimatedContractValue: '$2,160,000 USD',
    deliveryTerms: 'CIF Apapa Port, Lagos',
    paymentTerms: 'Confirmed Irrevocable DLC / Verification-Backed Trade Assurance',
    buyerMessage: 'Visited Mark Johnson’s profile and submitted urgent RFQ to buy 12 units of 1,000 kVA silent diesel generators for industrial estate micro-grids.',
    urgency: 'URGENT'
  },
  {
    id: 'MJ-GEN-VISIT-04',
    visitNumber: 4,
    equipmentCategory: 'GENERATOR',
    buyerCompany: 'TexMex Petrochemical & Midstream Energy LP',
    buyerContact: 'brandon.miller@texmexpetro.com (Senior Plant Buyer)',
    buyerCountry: 'United States / Mexico',
    visitedAtLabel: 'Visited Profile 58 mins ago',
    equipmentModelInquired: '2,500 kW Caterpillar G3520C Natural Gas Generator Sets',
    specification: 'Continuous Natural Gas CHP / Pipeline Gas Package, 4160V, Low-NOx Emissions',
    quantityRequested: '4 Units',
    estimatedContractValue: '$3,400,000 USD',
    deliveryTerms: 'EXW Marmora, NJ / DDP Monterrey, Mexico',
    paymentTerms: 'Verification-Backed Trade Assurance / Domestic Wire upon Inspection',
    buyerMessage: 'Visited Atlantic Power & Equipment profile and inquired to purchase 4× CAT G3520C 2,500 kW natural gas generators.',
    urgency: 'URGENT'
  },
  {
    id: 'MJ-GEN-VISIT-05',
    visitNumber: 5,
    equipmentCategory: 'GENERATOR',
    buyerCompany: 'EuroMed Hospital & Healthcare Engineering GmbH',
    buyerContact: 'Dr. Lukas Weber (Hospital Infrastructure Lead)',
    buyerCountry: 'Germany / Poland',
    visitedAtLabel: 'Visited Profile 1 hour ago',
    equipmentModelInquired: '750 kW / 938 kVA MTU 16V2000 Emergency Standby Diesel Generators',
    specification: 'UL2200 Listed, NFPA 110 Level 1 Hospital Standby Compliant, Automatic Transfer Switch (ATS)',
    quantityRequested: '10 Units',
    estimatedContractValue: '$1,950,000 USD',
    deliveryTerms: 'CIF Port of Hamburg / Bremerhaven',
    paymentTerms: 'Irrevocable L/C at Sight',
    buyerMessage: 'Visited Mark Johnson’s profile and inquired to buy 10 emergency standby 750 kW MTU diesel generator sets with ATS panels.',
    urgency: 'HIGH'
  },
  {
    id: 'MJ-GEN-VISIT-06',
    visitNumber: 6,
    equipmentCategory: 'GENERATOR',
    buyerCompany: 'Caribbean Resort & Island Utility Power Corp',
    buyerContact: 'Devon Clarke (Operations & Power Director)',
    buyerCountry: 'Jamaica / Bahamas / Dominican Republic',
    visitedAtLabel: 'Visited Profile 2 hours ago',
    equipmentModelInquired: '500 kW Caterpillar C15 Trailer-Mounted Mobile Diesel Generators',
    specification: 'EPA Tier 4 Final, Tri-Axle Highway Trailer, 1200-Gallon Sub-Base Fuel Tank, Multi-Voltage Switchable',
    quantityRequested: '15 Units',
    estimatedContractValue: '$2,175,000 USD',
    deliveryTerms: 'CIF Kingston / Nassau Port',
    paymentTerms: 'Verification-Backed Trade Assurance / 40% T/T + 60% Prior to Shipment',
    buyerMessage: 'Visited Atlantic Power & Equipment Co. profile and inquired to buy 15 mobile 500 kW trailer-mounted generators for hurricane-resilient utility fleet.',
    urgency: 'HIGH'
  },
  {
    id: 'MJ-GEN-VISIT-07',
    visitNumber: 7,
    equipmentCategory: 'GENERATOR',
    buyerCompany: 'Manila Telecom Tower & Infrastructure Inc.',
    buyerContact: 'Rafael Santos (VP Network Power)',
    buyerCountry: 'Philippines',
    visitedAtLabel: 'Visited Profile 3 hours ago',
    equipmentModelInquired: '600 kW Cummins KTA38-G5 Enclosed Diesel Generator Sets',
    specification: '60Hz, 480V, Tropicalized Corrosion-Resistant Aluminum Enclosure, 24-Hour Base Tank',
    quantityRequested: '14 Units',
    estimatedContractValue: '$1,890,000 USD',
    deliveryTerms: 'CIF Port of Manila',
    paymentTerms: 'Irrevocable L/C at Sight / SBLC',
    buyerMessage: 'Visited Mark Johnson’s profile and inquired to buy 14 units of 600 kW Cummins KTA38 generator sets.',
    urgency: 'HIGH'
  },
  {
    id: 'MJ-GEN-VISIT-08',
    visitNumber: 8,
    equipmentCategory: 'GENERATOR',
    buyerCompany: 'Queensland Mining & Remote Camp Services Pty Ltd',
    buyerContact: 'Liam O’Connor (Fleet Procurement Manager)',
    buyerCountry: 'Australia',
    visitedAtLabel: 'Visited Profile 3.5 hours ago',
    equipmentModelInquired: '1,250 kW Caterpillar 3512C Skid-Mounted Diesel Generators',
    specification: '50Hz, 415V, Heavy-Duty Mining Spec Skid, Fire Suppression System, Load Bank Tested',
    quantityRequested: '6 Units',
    estimatedContractValue: '$2,340,000 USD',
    deliveryTerms: 'CIF Port of Brisbane, Australia',
    paymentTerms: 'Verification-Backed Trade Assurance / DLC at Sight',
    buyerMessage: 'Visited profile and inquired to buy 6× 1,250 kW CAT 3512C diesel generators for remote mining power stations.',
    urgency: 'HIGH'
  },
  {
    id: 'MJ-GEN-VISIT-09',
    visitNumber: 9,
    equipmentCategory: 'GENERATOR',
    buyerCompany: 'East Africa Port & Cold Chain Logistics Ltd',
    buyerContact: 'Samuel Mwangi (Technical Procurement Director)',
    buyerCountry: 'Kenya / Tanzania',
    visitedAtLabel: 'Visited Profile 4 hours ago',
    equipmentModelInquired: '800 kW / 1,000 kVA Perkins 4008TAG2A Reefer & Cold-Storage Generators',
    specification: '50Hz, 400V, High-Starting-Current Alternator for Reefer Containers, Dual-Fuel Ready',
    quantityRequested: '8 Units',
    estimatedContractValue: '$1,480,000 USD',
    deliveryTerms: 'CIF Port of Mombasa, Kenya',
    paymentTerms: 'Confirmed L/C / Verification-Backed Trade Assurance',
    buyerMessage: 'Visited Mark Johnson’s profile and inquired to purchase 8× 800 kW Perkins generators for port reefer container yards.',
    urgency: 'HIGH'
  },
  {
    id: 'MJ-GEN-VISIT-10',
    visitNumber: 10,
    equipmentCategory: 'GENERATOR',
    buyerCompany: 'Balkan Hydro & Industrial Power Systems d.o.o.',
    buyerContact: 'Milan Petrovic (Managing Partner)',
    buyerCountry: 'Serbia / Romania',
    visitedAtLabel: 'Visited Profile 5 hours ago',
    equipmentModelInquired: '3,000 kVA / 2,400 kW MTU 20V4000G63 High-Voltage Diesel Generators',
    specification: '11kV / 6.3kV Medium-Voltage Alternator, Turnkey Acoustic Power Module',
    quantityRequested: '4 Units',
    estimatedContractValue: '$2,920,000 USD',
    deliveryTerms: 'CIF Port of Constanta, Romania',
    paymentTerms: 'Irrevocable SBLC / DLC at Sight',
    buyerMessage: 'Visited Shore Technical Equipment Inc. profile and inquired to buy 4 units of 3,000 kVA MTU medium-voltage diesel generators.',
    urgency: 'HIGH'
  },

  // =========================================================================
  // 5 BUYERS WHO VISITED MARK JOHNSON'S PROFILE & INQUIRED TO BUY CRANES
  // =========================================================================
  {
    id: 'MJ-CRANE-VISIT-11',
    visitNumber: 11,
    equipmentCategory: 'CRANE',
    buyerCompany: 'Al-Futtaim Heavy Lift & Infrastructure Contracting LLC',
    buyerContact: 'Rashid Al-Nuaimi (Director of Heavy Lift Fleet)',
    buyerCountry: 'United Arab Emirates / Qatar',
    visitedAtLabel: 'Visited Profile 19 mins ago',
    equipmentModelInquired: 'Liebherr LTM 1300-6.2 (300-Ton) All-Terrain Hydraulic Mobile Crane',
    specification: '300-Ton Lift Capacity, 78m Telescopic Boom + 70m Luffing Jib, 6-Axle Carrier, LICCON2 LMI',
    quantityRequested: '2 Units',
    estimatedContractValue: '$3,900,000 USD',
    deliveryTerms: 'CIF Jebel Ali Port, Dubai (from US East Coast)',
    paymentTerms: 'Irrevocable DLC at Sight / Verification-Backed Trade Assurance + SGS Load Test',
    buyerMessage: 'Visited Mark Johnson’s profile and inquired to buy 2 units of 300-Ton Liebherr All-Terrain Mobile Cranes for petrochemical plant erection.',
    urgency: 'URGENT'
  },
  {
    id: 'MJ-CRANE-VISIT-12',
    visitNumber: 12,
    equipmentCategory: 'CRANE',
    buyerCompany: 'Pacific Bridge & Port Engineering Corp',
    buyerContact: 'David Hendrickson (VP Heavy Civil Equipment)',
    buyerCountry: 'United States / Canada',
    visitedAtLabel: 'Visited Profile 47 mins ago',
    equipmentModelInquired: 'Manitowoc 999 (275-Ton) Lattice-Boom Crawler Crane',
    specification: '275 US Ton Capacity, 240 ft Heavy-Duty #82 Main Boom, Cummins QSC8.3 Engine, Self-Erecting Counterweight',
    quantityRequested: '2 Units',
    estimatedContractValue: '$2,680,000 USD',
    deliveryTerms: 'FOB / EXW Marmora, NJ or Delivered to Seattle, WA',
    paymentTerms: 'Verification-Backed Trade Assurance / Wire Transfer upon Yard Inspection',
    buyerMessage: 'Visited Atlantic Power & Equipment Co. profile and inquired to buy 2× Manitowoc 999 Lattice-Boom Crawler Cranes for bridge construction.',
    urgency: 'URGENT'
  },
  {
    id: 'MJ-CRANE-VISIT-13',
    visitNumber: 13,
    equipmentCategory: 'CRANE',
    buyerCompany: 'Sonatrach Energy Logistics & Desert Rigging SPA',
    buyerContact: 'Karim Benali (Head of Oilfield Lifting Equipment)',
    buyerCountry: 'Algeria / Morocco',
    visitedAtLabel: 'Visited Profile 1.5 hours ago',
    equipmentModelInquired: 'Grove RT9130E-2 (130-Ton) Rough-Terrain Hydraulic Cranes',
    specification: '130-Ton Capacity, 160 ft 5-Section Full-Power Boom, 4x4x4 Off-Road Drive, Desert Cooling Pack',
    quantityRequested: '4 Units',
    estimatedContractValue: '$2,960,000 USD',
    deliveryTerms: 'CIF Port of Algiers / Casablanca',
    paymentTerms: 'Confirmed Irrevocable L/C from Top Prime Bank',
    buyerMessage: 'Visited Mark Johnson’s profile and submitted inquiry to purchase 4 units of Grove RT9130E-2 130-Ton Rough-Terrain Cranes.',
    urgency: 'URGENT'
  },
  {
    id: 'MJ-CRANE-VISIT-14',
    visitNumber: 14,
    equipmentCategory: 'CRANE',
    buyerCompany: 'Constructora Metropolitana Bogota S.A.S.',
    buyerContact: 'Alejandro Restrepo (Chief Machinery Buyer)',
    buyerCountry: 'Colombia / Panama',
    visitedAtLabel: 'Visited Profile 2.5 hours ago',
    equipmentModelInquired: 'Tadano ATF 220G-5 (220-Ton) All-Terrain Crane & Link-Belt HTC-86110 (110-Ton) Truck Crane',
    specification: '220T All-Terrain (68m Boom) + 110T Hydraulic Truck Crane Package, Full Counterweight & Block Set',
    quantityRequested: '3 Units Total (2× Tadano 220T + 1× Link-Belt 110T)',
    estimatedContractValue: '$2,740,000 USD',
    deliveryTerms: 'CIF Port of Cartagena, Colombia',
    paymentTerms: 'Verification-Backed Trade Assurance / 30% Deposit + 70% Against B/L',
    buyerMessage: 'Visited Shore Technical Equipment Inc. profile and inquired to buy 3 hydraulic mobile & truck cranes for highway infrastructure projects.',
    urgency: 'HIGH'
  },
  {
    id: 'MJ-CRANE-VISIT-15',
    visitNumber: 15,
    equipmentCategory: 'CRANE',
    buyerCompany: 'Nordic Wind Turbine & Port Stevedoring AS',
    buyerContact: 'Soren Lindqvist (Fleet & Port Crane Director)',
    buyerCountry: 'Norway / Denmark',
    visitedAtLabel: 'Visited Profile 4.5 hours ago',
    equipmentModelInquired: 'Terex / Demag AC 250-5 (250-Ton) All-Terrain Crane & Heavy Port Mobile Crane',
    specification: '250-Ton Capacity, 70m Main Boom, IC-1 Plus Control System, Wind-Farm Heavy Lift Kit',
    quantityRequested: '2 Units',
    estimatedContractValue: '$2,590,000 USD',
    deliveryTerms: 'CIF Port of Oslo / Esbjerg',
    paymentTerms: 'Irrevocable DLC / Verification-Backed Trade Assurance',
    buyerMessage: 'Visited Mark Johnson’s profile and inquired to buy 2× 250-Ton heavy mobile cranes for port wind-turbine component handling.',
    urgency: 'HIGH'
  }
];

export interface MelissaDealTimelineStage {
  id: string;
  stageNumber: number;
  phaseLabel: string;
  title: string;
  windowLabel: string;
  status: 'COMPLETED' | 'ACTIVE_URGENT' | 'NEXT' | 'SCHEDULED';
  details: string;
}

export const MELISSA_DEAL_AND_TIMELINE = {
  dealReference: 'DEAL-TH-AU-61648-FUEL',
  vaultReference: 'TH-VAULT-AU-61648',
  certificateNumber: 'THC-2026-MPC-61648',
  beneficiaryName: 'Melissa Prezios',
  beneficiaryEmail: 'melissa@mpcommoditybrokers.com',
  beneficiaryPhone: '+61411510887',
  companyId: 'comp-melissa-mpcommodity',
  companyName: 'MP Commodity Brokers Australia Pty Ltd',
  location: 'Sydney, Australia',
  registrationNumber: 'ABN-61-648-291-004',
  commodities: 'EN590 10PPM Ultra-Low Sulfur Diesel, Aviation Jet Fuel A-1, D6 Virgin Fuel Oil & Marine Gasoil (MGO)',
  volumeAllocation: '5,000 – 50,000 MT (Diesel / Jet A-1) & 10,000 – 50,000 BBL (D6 / MGO)',
  pricingTerms: 'As per Platts Benchmark (No Set Price)',
  paymentInstrument: 'SBLC Only (Standby Letter of Credit)',
  escrowBalanceUsd: '$50,000.00 USD',
  tradeAssuranceLimitUsd: '$1,100,000.00 USD',
  vipUpgradeRateUsd: '$5,000.00 USD (Discounted from $6,100/yr • 30-Day Service Judgement Agreement)',
  clearingDeadlineSummary: 'Funds held >12 Hours • ~36 Hours Remaining in 48-Hour Clearing Window',
  stages: [
    {
      id: 'mel-stage-1',
      stageNumber: 1,
      phaseLabel: 'Stage 1 • Foundation',
      title: 'KYC Verification, Platts/SBLC Alignment & Trade Assurance Certificate',
      windowLabel: 'Completed (Nov 4 – Nov 9, 2026)',
      status: 'COMPLETED',
      details:
        'Australian corporate registration (ABN-61-648-291-004) verified, storefront aligned to SBLC-Only & Platts pricing (Sydney, Australia), and Official Trade Assurance Certificate THC-2026-MPC-61648 ($1,100,000 USD) issued.'
    },
    {
      id: 'mel-stage-2',
      stageNumber: 2,
      phaseLabel: 'Stage 2 • Settlement Allocation',
      title: 'Trade Assurance Settlement Credit Allocation ($50,000.00 USD)',
      windowLabel: 'Completed (Vault: TH-VAULT-AU-61648)',
      status: 'COMPLETED',
      details:
        '$50,000.00 USD commission/settlement allocation (DEP-USD-50000-MELISSA) credited under Trade Heaven Settlement Reference TH-VAULT-AU-61648.'
    },
    {
      id: 'mel-stage-3',
      stageNumber: 3,
      phaseLabel: 'Stage 3 • Action Required',
      title: '48-Hour Clearing Window & VIP Upgrade Activation ($5,000 USD)',
      windowLabel: 'Active Now (~36 Hours Remaining)',
      status: 'ACTIVE_URGENT',
      details:
        'Account is on Basic Plan (>12h in vault). Complete discounted $5,000 USD VIP Upgrade checkout (backed by the 30-Day Service Judgement Agreement) and confirm bank payout routing before the 48-hour clearing timer triggers automated reversal.'
    },
    {
      id: 'mel-stage-4',
      stageNumber: 4,
      phaseLabel: 'Stage 4 • Instrument Lock',
      title: 'Buyer Purchase Schedule, Counter-Offer & SBLC (MT760) Bank Verification',
      windowLabel: 'T+1 to T+3 Business Days',
      status: 'NEXT',
      details:
        'Finalize institutional buyer FOB/CIF/TTO schedule, confirm Platts index pricing formula, and complete issuing/receiving bank verification for the Standby Letter of Credit (SBLC Only).'
    },
    {
      id: 'mel-stage-5',
      stageNumber: 5,
      phaseLabel: 'Stage 5 • Inspection & Lift-Off',
      title: 'SGS / Saybolt Dip Test, Cargo Allocation & Clean On-Board B/L',
      windowLabel: 'T+4 to T+7 Business Days',
      status: 'SCHEDULED',
      details:
        'Execute independent SGS/Saybolt dip test & sulfur/flash-point assay at loading terminal, release terminal allocation, and issue Clean On-Board Bill of Lading under $1.1M Trade Assurance coverage.'
    },
    {
      id: 'mel-stage-6',
      stageNumber: 6,
      phaseLabel: 'Stage 6 • Final Settlement',
      title: 'Commercial Invoice Clearing & Direct SWIFT Payout Release',
      windowLabel: 'T+7 to T+10 Business Days',
      status: 'SCHEDULED',
      details:
        'Bank-to-bank SBLC / SWIFT settlement reconciliation, instant release of $50,000.00 USD + deal proceeds to verified corporate bank account, and ongoing 30-day VIP trade desk support.'
    }
  ] as MelissaDealTimelineStage[]
};

export function getDetailedVendorProfile(companyId: string, fallbackBase?: any): DetailedVendorProfile {
  if (companyId === 'user-supplier-catherine' || companyId === 'comp-ethical-oils') {
    return DETAILED_VENDOR_PROFILES['comp-ethical-oils'];
  }
  if (companyId === 'user-supplier-melissa') {
    return DETAILED_VENDOR_PROFILES['comp-melissa-mpcommodity'];
  }
  if (companyId === 'user-supplier-zac') {
    return DETAILED_VENDOR_PROFILES['comp-zac-importation-fadetech'];
  }
  if (companyId === 'user-supplier-svetlana') {
    return DETAILED_VENDOR_PROFILES['comp-joy-bamboo-forest-farm'];
  }
  if (companyId === 'user-supplier-randy') {
    return DETAILED_VENDOR_PROFILES['comp-middle-fox-llc'];
  }
  if (companyId === 'user-supplier-mark' || companyId === 'comp-atlantic-power-equip') {
    return DETAILED_VENDOR_PROFILES['comp-atlantic-power-equip'];
  }
  if (companyId === 'user-supplier-afreh-yaw' || companyId === 'comp-afreh-group-limited') {
    return DETAILED_VENDOR_PROFILES['comp-afreh-group-limited'];
  }
  if (DETAILED_VENDOR_PROFILES[companyId]) {
    return DETAILED_VENDOR_PROFILES[companyId];
  }
  const beltComp = GLOBAL_LEATHER_BELT_COMPANIES.find(c => c.id === companyId);
  // Generate high quality fallback from base company profile
  const base = fallbackBase || beltComp || {};
  const resolvedName = base.companyName || `Verified Manufacturer (${companyId || 'OEM'})`;
  return {
    id: companyId || 'comp-default',
    companyName: resolvedName,
    tradeName: base.tradeName || resolvedName,
    legalRegistrationNumber: base.legalRegistrationNumber || `INTL-REG-${(companyId || 'OEM').toUpperCase()}`,
    country: base.country || 'Global',
    city: base.city || 'Export Center',
    address: base.address || 'Export Processing Zone, Port District',
    establishedYear: base.establishedYear || 2010,
    yearsInBusiness: new Date().getFullYear() - (base.establishedYear || 2010),
    businessType: base.businessType || 'Manufacturer',
    tier: base.tier || 'GOLD',
    memberTierLabel: `${base.tier || 'GOLD'} Verified Exporter`,
    isVerifiedKYC: base.isVerifiedKYC ?? true,
    kycVerificationDate: base.kycVerificationDate || '2025-01-15',
    trustScore: base.trustScore || 95,
    responseRate: base.responseRate || '98.0%',
    avgResponseTime: base.avgResponseTime || '< 2 hours',
    totalEmployees: base.totalEmployees || '300+ Staff',
    annualRevenueUsd: base.annualRevenueUsd || '$25M - $50M USD',
    tradeAssuranceLimitUsd: base.tradeAssuranceLimitUsd || 1000000,
    completedOrdersCount: base.completedOrdersCount || 250,
    factorySizeSqM: base.factorySizeSqM || 25000,
    productionLines: base.productionLines || 6,
    logoUrl: base.logoUrl || '',
    bannerUrl: base.bannerUrl || '',
    tagline: 'Certified International Manufacturer & Direct Exporter',
    description: base.description || 'Verified manufacturer offering bulk wholesale manufacturing, OEM/ODM private labeling, and global logistics support with full trade assurance protection.',
    acceptedPaymentTerms: ['Trade Protection Certificate', 'L/C at Sight', '30% T/T + 70% B/L', 'D/P'],
    supportedIncotermsList: ['FOB', 'CIF', 'CFR', 'EXW', 'DDP'],
    portsOfDispatch: ['Primary International Container Port'],
    marketDistribution: [
      { market: 'North America', percentage: 40 },
      { market: 'Europe', percentage: 35 },
      { market: 'Middle East & Asia', percentage: 25 }
    ],
    contactPerson: base.contactPerson || 'Export Liaison Officer',
    contactEmail: base.contactEmail || 'contact@companytrade.mock',
    contactPhone: base.contactPhone || '+1 (800) 555-0199',
    whatsapp: base.whatsapp || '+18005550199',
    contactPersonDetails: {
      avatarUrl: 'https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?w=800&auto=format&fit=crop&q=80',
      name: base.contactPerson || 'Export Liaison Officer',
      designation: 'Director of International Trade Relations',
      email: base.contactEmail || 'contact@companytrade.mock',
      phone: base.contactPhone || '+1 (800) 555-0199',
      whatsapp: base.whatsapp || '+18005550199',
      languages: ['English'],
      timezone: 'Standard Business Hours',
      isVerified: true,
      responseTime: '< 2 hours'
    },
    complianceCertificates: (base.certifications || ['ISO 9001:2015', 'CE Certified', 'SGS Audited']).map((c: string, idx: number) => ({
      id: `cert-${idx}`,
      name: c,
      category: 'QUALITY',
      certificateNumber: `AUDIT-REG-${2024 + idx}-009`,
      issuingAuthority: 'Accredited International Audit Bureau',
      issueDate: '2024-01-10',
      expiryDate: '2027-01-09',
      documentUrl: 'https://images.unsplash.com/photo-1578575437130-527eed3abbec?w=800&auto=format&fit=crop&q=80',
      thumbnailUrl: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=800&auto=format&fit=crop&q=80',
      type: 'IMAGE',
      verified: true
    })),
    factoryDetails: {
      factorySizeSqM: base.factorySizeSqM || 25000,
      productionLines: base.productionLines || 6,
      annualOutputUnits: '150,000 Units / Year',
      monthlyCapacity: '12,500 Units / Month'
    }
  };
}
