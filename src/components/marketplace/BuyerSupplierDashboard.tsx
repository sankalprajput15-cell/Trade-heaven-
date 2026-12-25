import React, { useState, useEffect, useMemo } from 'react';
import { UserRole, Currency, EscrowTransaction, RfqRequirement, Product, AuthUser } from '../../types';
import { CURRENCY_RATES, MOCK_ESCROWS, MOCK_RFQS, MOCK_PRODUCTS } from '../../data/mockData';
import { OFFICIAL_WHATSAPP_DATA } from '../common/TradeHeavenSocialBar';
import { TradeHeavenMediatorView } from './TradeHeavenMediatorView';
import { TopUpWallet } from './TopUpWallet';
import { TransactionLedgerView } from './TransactionLedgerView';
import { SupplierBankAccountManagement } from './SupplierBankAccountManagement';
import { tradeHeavenMediationService, MediationSystemState } from '../../services/tradeHeavenMediatorEngine';
import { formatBalanceInNativeCurrency } from '../../utils/entityCurrency';
import { generateCommercialInvoicePDF } from '../common/ExportToPDF';
import { SafeImage } from '../common/SafeImage';
import { SupplierMessagesInbox } from '../vendor/SupplierMessagesInbox';
import { MyStorefrontStudioTab } from '../vendor/MyStorefrontStudioTab';
import { resolveUserStorefrontId } from '../../utils/storefrontUtils';
const MemberBuyerRadarModule = React.lazy(() =>
  import('../admin/BuyerRadarModule').then((m) => ({ default: m.BuyerRadarModule }))
);
import { 
  LayoutDashboard, 
  Landmark,
  ShieldCheck, 
  Package, 
  FileText, 
  DollarSign, 
  TrendingUp, 
  Clock, 
  CheckCircle2, 
  AlertCircle, 
  ArrowUpRight, 
  Building, 
  Layers, 
  Download,
  ExternalLink,
  MessageCircle,
  CreditCard,
  PlusCircle,
  Settings,
  Mail,
  Bell,
  Check,
  RefreshCw,
  Eye,
  X,
  Send,
  Activity,
  BookOpen,
  Globe,
  Radar,
  Wallet,
  Lock,
  Bookmark,
  BookmarkCheck,
  Trash2,
  Crown,
  ArrowRight,
  Store
} from 'lucide-react';
import { ActiveView } from '../../types';
import { getSavedLeads, removeSavedLead, subscribeToSavedLeads } from '../../services/savedLeadsService';
import { isPaidMemberUser, isPaidEntity } from '../../services/freeLeadService';
import { getFreshRfqDate } from '../../utils/rfqDateUtils';
import { RANDY_10_PETROLEUM_BUYER_VISITS, MARK_JOHNSON_15_BUYER_VISITS, MELISSA_DEAL_AND_TIMELINE } from '../../data/detailedVendorProfiles';
import {
  VipWithdrawalRequiredModal,
  triggerVipWithdrawalModal,
} from '../modals/VipWithdrawalRequiredModal';
import {
  UpgradeRequiredModal,
  triggerUpgradeRequiredModal,
} from '../modals/UpgradeRequiredModal';
import { useAuth } from '../../context/AuthContext';

interface Props {
  currentUser: AuthUser | null;
  currentUserRole: UserRole;
  selectedCurrency: Currency;
  products?: Product[];
  rfqs?: RfqRequirement[];
  onProductCreated?: (product: Product, opts?: { stayInDashboard?: boolean; alreadySaved?: boolean }) => void;
  onProductUpdated?: (product: Product) => void;
  onProductDeleted?: (productId: string) => void;
  onOpenCreateRfq: () => void;
  onOpenStorefront: (companyId: string) => void;
  onNavigate?: (view: ActiveView) => void;
  onSelectRfq?: (rfq: RfqRequirement) => void;
  onOpenUpgradeModal?: () => void;
  initialTab?: 'OVERVIEW' | 'MY_STOREFRONT' | 'TOPUP_WALLET' | 'BANK_ACCOUNTS' | 'TRANSACTION_LEDGER' | 'MEDIATION_WALLET' | 'RFQS' | 'SAVED_LEADS' | 'MESSAGES' | 'SETTINGS' | 'DOCUMENTS' | 'RECEIVE_FUNDS';
}

const AVAILABLE_CATEGORIES = [
  'Hotel Supplies',
  'Agriculture, Spices & Food Commodities',
  'Automotive Parts & Transportation',
  'Chemicals, Polymers & Resins',
  'Construction, Hardware & Building Materials',
  'Electronics & Component PCB',
  'Industrial Machinery & Automation',
  'Medical, Healthcare & PPE',
  'Packaging, Printing & Paper',
  'Renewable Energy & Solar',
  'Textiles, Fabrics & Apparel'
];

interface SimulationLog {
  id: string;
  timestamp: string;
  title: string;
  category: string;
  matched: boolean;
  destination: string;
  email: string;
  quantity: string;
  incoterm: string;
  price: string;
}

export const BuyerSupplierDashboard: React.FC<Props> = ({
  currentUser,
  currentUserRole,
  selectedCurrency,
  products = MOCK_PRODUCTS,
  rfqs = MOCK_RFQS,
  onProductCreated,
  onProductUpdated,
  onProductDeleted,
  onOpenCreateRfq,
  onOpenStorefront,
  onNavigate,
  onSelectRfq,
  onOpenUpgradeModal,
  initialTab
}) => {
  const userStorefrontId = useMemo(() => resolveUserStorefrontId(currentUser), [currentUser]);
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'MY_STOREFRONT' | 'LIVE_RADAR' | 'TOPUP_WALLET' | 'BANK_ACCOUNTS' | 'TRANSACTION_LEDGER' | 'MEDIATION_WALLET' | 'RFQS' | 'SAVED_LEADS' | 'MESSAGES' | 'SETTINGS' | 'DOCUMENTS' | 'RECEIVE_FUNDS'>(
    initialTab || 'TRANSACTION_LEDGER'
  );
  const [storefrontSection, setStorefrontSection] = useState<'PRODUCTS' | 'BRANDING' | 'CERTIFICATES'>('PRODUCTS');
  const [openAddStorefrontProduct, setOpenAddStorefrontProduct] = useState(false);

  const [savedLeadList, setSavedLeadList] = useState<RfqRequirement[]>(() => 
    getSavedLeads(rfqs, currentUser?.email)
  );

  useEffect(() => {
    const syncSaved = () => {
      setSavedLeadList(getSavedLeads(rfqs, currentUser?.email));
    };
    syncSaved();
    const unsub = subscribeToSavedLeads(() => syncSaved());
    return () => unsub();
  }, [rfqs, currentUser?.email]);

  useEffect(() => {
    const applyIntent = (detail?: { tab?: string; openAddProduct?: boolean; subSection?: string }) => {
      if (!detail) return;
      const requestedTab = String(detail.tab || '').toUpperCase();
      if (
        requestedTab === 'MY_STOREFRONT' ||
        requestedTab === 'PRODUCTS' ||
        requestedTab === 'BRANDING' ||
        requestedTab === 'CERTIFICATES' ||
        requestedTab === 'STOREFRONT_BRANDING'
      ) {
        setActiveTab('MY_STOREFRONT');
        if (requestedTab === 'BRANDING' || detail.subSection === 'BRANDING') {
          setStorefrontSection('BRANDING');
        } else if (requestedTab === 'CERTIFICATES' || detail.subSection === 'CERTIFICATES') {
          setStorefrontSection('CERTIFICATES');
        } else {
          setStorefrontSection('PRODUCTS');
        }
        if (detail.openAddProduct) {
          setOpenAddStorefrontProduct(true);
        }
      } else if (requestedTab) {
        setActiveTab(requestedTab as any);
      }
    };

    try {
      const pendingRaw = sessionStorage.getItem('th_pending_dashboard_intent');
      if (pendingRaw) {
        sessionStorage.removeItem('th_pending_dashboard_intent');
        applyIntent(JSON.parse(pendingRaw));
      }
    } catch {}

    const handleDashboardTab = (e: Event) => {
      const custom = e as CustomEvent<{ tab?: string; openAddProduct?: boolean; subSection?: string }>;
      applyIntent(custom?.detail);
    };
    const handleMediationStage = (e: Event) => {
      const custom = e as CustomEvent<{ stage?: string }>;
      if (custom?.detail?.stage === 'TOPUP') {
        setActiveTab('TOPUP_WALLET');
      }
    };
    window.addEventListener('tradeheaven_open_dashboard_tab', handleDashboardTab);
    window.addEventListener('tradeheaven_open_mediation_stage', handleMediationStage);
    return () => {
      window.removeEventListener('tradeheaven_open_dashboard_tab', handleDashboardTab);
      window.removeEventListener('tradeheaven_open_mediation_stage', handleMediationStage);
    };
  }, []);
  const curr = (CURRENCY_RATES || []).find(c => c && c.code === selectedCurrency) || CURRENCY_RATES?.[0] || { code: 'USD', symbol: '$', rateToUSD: 1 };

  const handleDownloadTemplate = (title: string) => {
    const refId = `TH-DOC-${Date.now().toString().slice(-6)}`;
    generateCommercialInvoicePDF({
      receiptId: refId,
      orderId: refId,
      issuedAt: new Date().toISOString().slice(0, 10),
      title: `Trade Heaven Official ${title}`,
      description: `Standardized International B2B ${title} with Segregated Technical Specifications (Part A) & Commercial Valuation Schedule (Part B).`,
      type: title.toUpperCase().replace(/\s+/g, '_'),
      amountUsd: 24500,
      convertedAmountFormatted: `${curr.symbol}${(24500 * curr.rateToUSD).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (${curr.code})`,
      currency: curr.code,
      billingName: currentUser?.name || 'Authorized Procurement Officer',
      companyName: currentUser?.companyName || 'Global Trade Partner Corp.',
      supplierCompany: 'TRADEHEAVEN ECOM SOLUTION LLP',
      clientEmail: currentUser?.email || 'procurement@tradeheaven.net',
      incoterm: 'CIF / FOB (Incoterms 2020)',
      paymentMethod: '30% SWIFT MT103 Advance + 70% Verified B/L / Inspection',
      status: 'OFFICIAL TEMPLATE',
      items: [
        {
          itemNo: '01',
          skuOrHsCode: 'HS-8504.40 / TH-IND-01',
          productName: 'Industrial Grade Export Commodity Lot A',
          technicalSpecs: 'ISO 9001 & SGS AQL 1.5 Batch Verified; Export Customs & Certificate of Origin Compliant',
          packagingSpecs: 'ISPM-15 Heat-Treated Sea-Worthy Pallets (20ft FCL)',
          incoterm: 'CIF (2020)',
          leadTime: '14 – 21 Days',
          quantity: 100,
          unit: 'Units',
          unitPriceUsd: 185,
          taxOrFeeUsd: 0,
          lineTotalUsd: 18500
        },
        {
          itemNo: '02',
          skuOrHsCode: 'HS-8479.89 / TH-IND-02',
          productName: 'Precision Spare & Auxiliary Assembly Kit',
          technicalSpecs: 'CE / RoHS / TÜV Rheinland Certified; Moisture-Barrier Vacuum Sealed',
          packagingSpecs: 'Reinforced Export Cartons on Euro Pallets',
          incoterm: 'CIF (2020)',
          leadTime: '14 – 21 Days',
          quantity: 50,
          unit: 'Sets',
          unitPriceUsd: 120,
          taxOrFeeUsd: 0,
          lineTotalUsd: 6000
        }
      ]
    });
  };

  const isAdmin = currentUser?.role === 'ADMIN';

  const filteredEscrows = useMemo(() => {
    if (isAdmin) return MOCK_ESCROWS;
    if (!currentUser) return [];
    return MOCK_ESCROWS.filter(e => 
      e.buyerCompany === currentUser.companyName || 
      e.supplierCompany === currentUser.companyName
    );
  }, [currentUser, isAdmin]);

  const totalProtectedVolume = useMemo(() => {
    return filteredEscrows.reduce((acc, e) => acc + e.totalAmountUsd, 0);
  }, [filteredEscrows]);

  // Settings State loaded from localStorage or defaults
  const [alertsEnabled, setAlertsEnabled] = useState<boolean>(() => {
    return localStorage.getItem('th_alerts_enabled') !== 'false';
  });
  const [alertEmail, setAlertEmail] = useState<string>(() => {
    return localStorage.getItem('th_alert_email') || currentUser?.email || 'procurement@tradeheaven.net';
  });
  const [selectedCategories, setSelectedCategories] = useState<string[]>(() => {
    const saved = localStorage.getItem('th_alert_categories');
    return saved ? JSON.parse(saved) : [
      'Renewable Energy & Solar',
      'Industrial Machinery & Automation',
      'Electronics & Component PCB',
      'Chemicals, Polymers & Resins'
    ];
  });
  const [frequency, setFrequency] = useState<'INSTANT' | 'DAILY' | 'WEEKLY'>(() => {
    return (localStorage.getItem('th_alert_frequency') as any) || 'INSTANT';
  });

  // Simulated Email Logs list
  const [simulationLogs, setSimulationLogs] = useState<SimulationLog[]>(() => {
    const saved = localStorage.getItem('th_alert_simulation_logs');
    return saved ? JSON.parse(saved) : [];
  });

  const [saveSuccess, setSaveSuccess] = useState(false);
  const [selectedLogForPreview, setSelectedLogForPreview] = useState<SimulationLog | null>(null);
  const [testScenarioRunning, setTestScenarioRunning] = useState(false);
  const [mediationState, setMediationState] = useState<MediationSystemState | null>(null);

  const { user: authUser, currentUser: contextUser } = useAuth();
  const effectiveUser = contextUser || authUser || currentUser;

  useEffect(() => {
    const fetchMediation = async () => {
      try {
        const state = await tradeHeavenMediationService.getState();
        setMediationState(state);
      } catch (err) {}
    };
    fetchMediation();

    const handleMediationUpdated = (e: Event) => {
      const customEvent = e as CustomEvent<MediationSystemState>;
      if (customEvent.detail && customEvent.detail.wallets) {
        setMediationState(customEvent.detail);
      } else {
        fetchMediation();
      }
    };

    const handleStorageSync = (e: StorageEvent) => {
      if (e.key === 'th_mediation_admin_state_v1') {
        fetchMediation();
      }
    };

    let bc: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        bc = new BroadcastChannel('th_mediation_wallet_sync');
        bc.onmessage = (event) => {
          const payload = event.data as MediationSystemState | null;
          if (payload && Array.isArray(payload.wallets)) {
            setMediationState(payload);
          } else {
            fetchMediation();
          }
        };
      }
    } catch {
      // ignore unsupported BroadcastChannel
    }

    window.addEventListener('tradeheaven_mediation_updated', handleMediationUpdated);
    window.addEventListener('storage', handleStorageSync);
    return () => {
      window.removeEventListener('tradeheaven_mediation_updated', handleMediationUpdated);
      window.removeEventListener('storage', handleStorageSync);
      if (bc) {
        try { bc.close(); } catch {}
      }
    };
  }, [currentUser?.id, currentUser?.email, effectiveUser?.id, effectiveUser?.email]);

  const currentTier = useMemo(() => {
    return String(
      effectiveUser?.tier ||
      effectiveUser?.plan ||
      effectiveUser?.membershipStatus ||
      'Basic Plan'
    );
  }, [effectiveUser]);

  const isVipOrEnterprise = useMemo(() => {
    if (!effectiveUser) return false;
    const tierUpper = String(effectiveUser.tier || '').trim().toUpperCase();
    const planUpper = String(effectiveUser.plan || '').trim().toUpperCase();
    const statusUpper = String(effectiveUser.membershipStatus || '').trim().toUpperCase();

    const isDirectTier = tierUpper === 'VIP' || tierUpper === 'ENTERPRISE';
    const isDirectPlan = planUpper.includes('VIP') || planUpper.includes('ENTERPRISE');
    const isDirectStatus = statusUpper === 'VIP' || statusUpper === 'ENTERPRISE';

    const isExplicitBasic =
      tierUpper === 'BASIC' ||
      tierUpper === 'BASIC PLAN' ||
      tierUpper === 'FREE' ||
      tierUpper === 'SILVER' ||
      tierUpper === 'GOLD' ||
      tierUpper === 'PLATINUM';

    if (isExplicitBasic && !tierUpper.includes('VIP') && !tierUpper.includes('ENTERPRISE')) {
      return false;
    }

    return isDirectTier || isDirectPlan || isDirectStatus;
  }, [effectiveUser]);

  const [showVipModal, setShowVipModal] = useState(false);
  const [showUpgradeRequiredModal, setShowUpgradeRequiredModal] = useState(false);

  useEffect(() => {
    const handleOpenVip = () => setShowVipModal(true);
    const handleOpenUpgradeReq = () => {
      if (!isVipOrEnterprise) setShowUpgradeRequiredModal(true);
    };
    window.addEventListener('tradeheaven_open_vip_withdrawal_modal', handleOpenVip);
    window.addEventListener('tradeheaven_open_upgrade_required_modal', handleOpenUpgradeReq);
    return () => {
      window.removeEventListener('tradeheaven_open_vip_withdrawal_modal', handleOpenVip);
      window.removeEventListener('tradeheaven_open_upgrade_required_modal', handleOpenUpgradeReq);
    };
  }, [isVipOrEnterprise]);

  const isMelissa = useMemo(() => {
    if (!effectiveUser) return false;
    const email = (effectiveUser.email || '').toLowerCase();
    const id = (effectiveUser.id || '').toLowerCase();
    const name = (effectiveUser.name || '').toLowerCase();
    const comp = (effectiveUser.companyName || (effectiveUser as any).company || '').toLowerCase();
    return (
      id === 'user-supplier-melissa' ||
      id.includes('melissa') ||
      email.includes('melissa') ||
      name.includes('melissa') ||
      comp.includes('mp commodity')
    );
  }, [effectiveUser]);

  const isBasicUser = useMemo(() => {
    if (!isVipOrEnterprise) return true;
    if (isMelissa) return true;
    const plan = ((effectiveUser as any)?.plan || (effectiveUser as any)?.tier || (effectiveUser as any)?.membershipStatus || '').toLowerCase();
    return !plan.includes('vip') && !plan.includes('enterprise');
  }, [isVipOrEnterprise, isMelissa, effectiveUser]);

  const userBalance = useMemo(() => {
    if (!mediationState || !currentUser) return { avail: '$0.00', locked: '$0.00', hasLocked: false };
    
    let totalAvailPaise = 0;
    let totalLockedPaise = 0;
    
    mediationState.wallets.forEach(w => {
      const isMelissaMatch = isMelissa && (
        w.id === 'wal-supp-melissa' ||
        w.entity_id === 'comp-melissa-mpcommodity' ||
        w.entity_id === 'user-supplier-melissa'
      );

      const isOwnWallet = isMelissaMatch ||
                         w.entity_id === currentUser.id || 
                         w.entity_id.includes(currentUser.id) || 
                         (currentUser.companyName && (w.company_name === currentUser.companyName || w.company_name.toLowerCase().includes(currentUser.companyName.toLowerCase())));
      
      if (isOwnWallet) {
        totalAvailPaise += Number(w.available_balance || 0);
        totalLockedPaise += Number(w.locked_balance || 0);
      }
    });
    
    const entityKey = isMelissa ? 'comp-melissa-mpcommodity' : currentUser.id;
    const formatted = formatBalanceInNativeCurrency(totalAvailPaise, entityKey);
    const lockedFormatted = formatBalanceInNativeCurrency(totalLockedPaise, entityKey);
    
    return {
      avail: formatted.nativeAmount,
      locked: lockedFormatted.nativeAmount,
      hasLocked: totalLockedPaise > 0
    };
  }, [mediationState, currentUser, isMelissa]);

  const [liveNotificationToast, setLiveNotificationToast] = useState<{
    show: boolean;
    title: string;
    category: string;
    email: string;
  }>({ show: false, title: '', category: '', email: '' });

  // Update email if currentUser changes and alertEmail was default
  useEffect(() => {
    if (currentUser?.email && alertEmail === 'procurement@tradeheaven.net') {
      setAlertEmail(currentUser.email);
    }
  }, [currentUser]);

  // Keep localStorage in sync with user state dynamically
  useEffect(() => {
    localStorage.setItem('th_alerts_enabled', String(alertsEnabled));
  }, [alertsEnabled]);

  const handleSaveSettings = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    localStorage.setItem('th_alerts_enabled', String(alertsEnabled));
    localStorage.setItem('th_alert_email', alertEmail);
    localStorage.setItem('th_alert_categories', JSON.stringify(selectedCategories));
    localStorage.setItem('th_alert_frequency', frequency);

    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 3000);
  };

  const handleToggleCategory = (cat: string) => {
    setSelectedCategories(prev => 
      prev.includes(cat) ? prev.filter(c => c !== cat) : [...prev, cat]
    );
  };

  const handleSelectAllCategories = () => {
    setSelectedCategories(AVAILABLE_CATEGORIES);
  };

  const handleDeselectAllCategories = () => {
    setSelectedCategories([]);
  };

  // Listen to window event 'tradeheaven_rfq_created' to simulate live incoming alerts
  useEffect(() => {
    const handleLiveRfq = (e: Event) => {
      const customEvent = e as CustomEvent<RfqRequirement>;
      const newRfq = customEvent.detail;
      if (!newRfq) return;

      const isEnabled = localStorage.getItem('th_alerts_enabled') !== 'false';
      const savedEmail = localStorage.getItem('th_alert_email') || currentUser?.email || 'procurement@tradeheaven.net';
      const categoriesJson = localStorage.getItem('th_alert_categories');
      const savedCategories: string[] = categoriesJson ? JSON.parse(categoriesJson) : AVAILABLE_CATEGORIES;

      const isMatch = savedCategories.includes(newRfq.category);

      if (isEnabled && isMatch) {
        const logItem: SimulationLog = {
          id: `log-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          timestamp: new Date().toLocaleTimeString(),
          title: newRfq.productName,
          category: newRfq.category,
          matched: true,
          destination: newRfq.destinationPort,
          email: savedEmail,
          quantity: `${newRfq.targetQuantity} ${newRfq.quantityUnit}`,
          incoterm: newRfq.preferredIncoterm,
          price: `$${newRfq.targetPriceUsd}`
        };

        setSimulationLogs(prev => {
          const updated = [logItem, ...prev].slice(0, 30);
          localStorage.setItem('th_alert_simulation_logs', JSON.stringify(updated));
          return updated;
        });

        // Trigger dynamic interactive visual alert toast
        setLiveNotificationToast({
          show: true,
          title: newRfq.productName,
          category: newRfq.category,
          email: savedEmail
        });
        setTimeout(() => {
          setLiveNotificationToast(prev => ({ ...prev, show: false }));
        }, 7000);
      }
    };

    window.addEventListener('tradeheaven_rfq_created', handleLiveRfq);
    return () => window.removeEventListener('tradeheaven_rfq_created', handleLiveRfq);
  }, [currentUser]);

  // Run Sourcing Trigger Simulation Test
  const handleTriggerSimulationTest = () => {
    if (selectedCategories.length === 0) {
      alert("Please select at least one matching category first to test alerts!");
      return;
    }

    setTestScenarioRunning(true);

    setTimeout(() => {
      // Pick a random category from the user's selected list
      const matchedCategory = selectedCategories[Math.floor(Math.random() * selectedCategories.length)];
      
      // Select mock data templates
      const templates: Record<string, Array<{title: string; quantity: string; port: string; price: string; incoterm: string}>> = {
        'Renewable Energy & Solar': [
          { title: '400kW C&I Hybrid Solar Inverter System with Smart BMS', quantity: '12 Sets', port: 'Port of Hamburg, Germany', price: '$8,400', incoterm: 'DDP' },
          { title: 'Premium N-Type TopCon Glass-Glass Solar Modules 450W', quantity: '2,400 Pcs', port: 'Rotterdam Port, Netherlands', price: '$42', incoterm: 'CIF' }
        ],
        'Industrial Machinery & Automation': [
          { title: 'High-Speed CNC Laser Metal Tube Cutter 3000W', quantity: '1 Unit', port: 'Port of Los Angeles, USA', price: '$48,000', incoterm: 'FOB' },
          { title: 'Automatic Corrugated Carton Packaging production Line', quantity: '2 Sets', port: 'Genoa Port, Italy', price: '$124,000', incoterm: 'CIF' }
        ],
        'Electronics & Component PCB': [
          { title: 'Rigid-Flex Multilayer Printed Circuit Boards for Automotive Radar', quantity: '50,000 Pcs', port: 'Shenzhen Port, China', price: '$1.45', incoterm: 'EXW' },
          { title: 'IoT Wireless Smart Gateway Modules (Zigbee/BLE/5G)', quantity: '5,000 Pcs', port: 'Singapore Changi Port', price: '$18.50', incoterm: 'FOB' }
        ],
        'Chemicals, Polymers & Resins': [
          { title: 'Virgin Food-Grade PET Resin Chips (Polyethylene Terephthalate)', quantity: '240 Metric Tons', port: 'Port of Houston, USA', price: '$1,120', incoterm: 'CIF' },
          { title: 'Eco-Friendly High-Purity Liquid Epoxy Resin', quantity: '48 Barrels', port: 'Antwerp Port, Belgium', price: '$3,400', incoterm: 'CIF' }
        ],
        'Agriculture, Spices & Food Commodities': [
          { title: 'Organic Premium Grade Ceylon Cinnamon Quills', quantity: '12 Metric Tons', port: 'Port of Melbourne, Australia', price: '$6,200', incoterm: 'FOB' },
          { title: 'Extra Virgin Cold-Pressed Spanish Olive Oil (Bulk IBC Tanks)', quantity: '40 IBC Tanks', port: 'Port of Montreal, Canada', price: '$4,150', incoterm: 'DDP' }
        ],
        'Automotive Parts & Transportation': [
          { title: 'High-Performance Semi-Metallic Disc Brake Pads (All Models)', quantity: '12,000 Sets', port: 'Port of Miami, USA', price: '$4.80', incoterm: 'FOB' },
          { title: 'Traction LiFePO4 Electric Bus Battery Pack 150kWh', quantity: '5 Units', port: 'Port of Oslo, Norway', price: '$32,000', incoterm: 'CIF' }
        ],
        'Construction, Hardware & Building Materials': [
          { title: 'Premium Hot-Dip Galvanized Steel Scaffold Pipes 48mm', quantity: '15,000 Meters', port: 'Port of Jebel Ali, Dubai', price: '$3.10', incoterm: 'CIF' },
          { title: 'Double-Glazed Aluminum Frame Curtain Wall Systems', quantity: '4,500 Sqm', port: 'Port of Dublin, Ireland', price: '$85', incoterm: 'DDP' }
        ],
        'Medical, Healthcare & PPE': [
          { title: 'Nitrile Examination Gloves Powder-Free Blue (Bulk Cartons)', quantity: '5,000 Cartons', port: 'Port of Boston, USA', price: '$14.20', incoterm: 'CIF' },
          { title: 'High-Resolution Portable Ultrasound Diagnostic System', quantity: '15 Units', port: 'Rio de Janeiro Port, Brazil', price: '$7,200', incoterm: 'FOB' }
        ],
        'Packaging, Printing & Paper': [
          { title: 'Biodegradable Craft Paper Shopping Bags with Twisted Handles', quantity: '100,000 Pcs', port: 'Port of Vancouver, Canada', price: '$0.12', incoterm: 'DDP' },
          { title: 'White Cardboard Gift Cosmetic Boxes with Spot UV Embossing', quantity: '50,000 Pcs', port: 'Port of London, UK', price: '$0.35', incoterm: 'CIF' }
        ],
        'Textiles, Fabrics & Apparel': [
          { title: '100% Organic Aegean Ring Spun Cotton Denim 13oz', quantity: '20,000 Meters', port: 'Paris Orly Logistics Center, France', price: '$3.85', incoterm: 'DDP' },
          { title: 'Seamless High-Stretch Recycled Spandex Yoga Sets', quantity: '8,000 Sets', port: 'Port of Auckland, New Zealand', price: '$7.40', incoterm: 'FOB' }
        ]
      };

      const selectedTemplateList = templates[matchedCategory] || [
        { title: 'Bulk High-Grade B2B Wholesale Sourcing Order', quantity: '5,000 Units', port: 'Global Port Hub', price: '$15.00', incoterm: 'CIF' }
      ];

      const template = selectedTemplateList[Math.floor(Math.random() * selectedTemplateList.length)];

      const mockLog: SimulationLog = {
        id: `log-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        timestamp: new Date().toLocaleTimeString(),
        title: template.title,
        category: matchedCategory,
        matched: true,
        destination: template.port,
        email: alertEmail,
        quantity: template.quantity,
        incoterm: template.incoterm,
        price: template.price
      };

      setSimulationLogs(prev => {
        const updated = [mockLog, ...prev].slice(0, 30);
        localStorage.setItem('th_alert_simulation_logs', JSON.stringify(updated));
        return updated;
      });

      setSelectedLogForPreview(mockLog);
      setTestScenarioRunning(false);
    }, 1200);
  };

  const handleClearLogs = () => {
    setSimulationLogs([]);
    localStorage.removeItem('th_alert_simulation_logs');
  };

  const formatPrice = (usd: number) => {
    const converted = usd * curr.rateToUSD;
    return `${curr.symbol}${converted.toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
  };

  const [showRandyTenBuyersDetails, setShowRandyTenBuyersDetails] = useState(false);
  const [sendingRandyAlert, setSendingRandyAlert] = useState(false);
  const [randyAlertBanner, setRandyAlertBanner] = useState<string | null>(
    '⛽ Message Sent to Mr. Randy (randy@midforkcap.com • Middle Fox LLC): 10 verified buyers visited his profile and inquired to buy petroleum products.'
  );

  const handleDispatchRandyPetroleumAlert = async () => {
    setSendingRandyAlert(true);
    try {
      const res = await fetch('/api/v1/admin/send-randy-10-buyers-petroleum-alert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      });
      const data = await res.json();
      if (res.ok && data?.success) {
        setRandyAlertBanner(
          data.message ||
            '⛽ Dispatched message to Mr. Randy (randy@midforkcap.com • Middle Fox LLC): 10 buyers visited his profile and inquired to buy petroleum products!'
        );
      }
    } catch {
      // ignore offline error
    } finally {
      setSendingRandyAlert(false);
    }
  };

  const [showMarkJohnsonBuyersDetails, setShowMarkJohnsonBuyersDetails] = useState(false);
  const [sendingMarkJohnsonAlert, setSendingMarkJohnsonAlert] = useState(false);
  const [markJohnsonAlertBanner, setMarkJohnsonAlertBanner] = useState<string | null>(
    '⚡🏗️ Message Sent to Mark Johnson (mjohnson@atlanticpowerequip.com • Shore Technical Equipment Inc. / Atlantic Power & Equipment Co.) & Copy Shared at yr943334@gmail.com: 10 buyers visited his profile and inquired to buy generators and 5 for cranes.'
  );

  const handleDispatchMarkJohnsonAlert = async () => {
    setSendingMarkJohnsonAlert(true);
    try {
      const res = await fetch('/api/v1/admin/send-mark-johnson-15-buyers-generators-cranes-alert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      });
      const data = await res.json();
      if (res.ok && data?.success) {
        setMarkJohnsonAlertBanner(
          data.message ||
            '⚡🏗️ Dispatched message to Mark Johnson (mjohnson@atlanticpowerequip.com • Atlantic Power & Equipment Co.): 10 buyers visited his profile and inquired to buy generators and 5 for cranes!'
        );
      }
    } catch {
      // ignore offline error
    } finally {
      setSendingMarkJohnsonAlert(false);
    }
  };

  const isMarkJohnsonUser =
    isAdmin ||
    currentUser?.email?.toLowerCase() === 'mjohnson@atlanticpowerequip.com' ||
    currentUser?.id === 'comp-atlantic-power-equip';

  const isRandyUser =
    isAdmin ||
    currentUser?.email?.toLowerCase() === 'randy@midforkcap.com' ||
    currentUser?.id === 'comp-middle-fox-llc';

  const isMelissaUser =
    isAdmin ||
    currentUser?.email?.toLowerCase() === 'melissa@mpcommoditybrokers.com' ||
    currentUser?.id === 'comp-melissa-mpcommodity' ||
    currentUser?.id === 'user-supplier-melissa';

  const [showMelissaDealTimeline, setShowMelissaDealTimeline] = useState(true);
  const [sendingMelissaDealAlert, setSendingMelissaDealAlert] = useState(false);
  const [melissaDealAlertBanner, setMelissaDealAlertBanner] = useState<string | null>(
    '📋 Deal & Timeline Email Alert Sent to Melissa Prezios (melissa@mpcommoditybrokers.com • MP Commodity Brokers Australia Pty Ltd): Deal DEAL-TH-AU-61648-FUEL (EN590 10PPM / Jet A-1 / D6 • Platts • SBLC Only • $50,000.00 USD in Vault TH-VAULT-AU-61648) + Complete 6-Stage Execution Timeline (~36h remaining in 48h window).'
  );

  const handleDispatchMelissaDealTimelineAlert = async () => {
    setSendingMelissaDealAlert(true);
    try {
      const res = await fetch('/api/v1/admin/send-melissa-deal-timeline-alert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sendAdminCopy: true })
      });
      const data = await res.json();
      if (res.ok && data?.success) {
        const trk = data?.melissaReceipt?.trackingId ? ` (MailSuite ID: ${data.melissaReceipt.trackingId})` : '';
        setMelissaDealAlertBanner(
          (data.message ||
            '📋 Deal & 6-Stage Timeline Alert dispatched to Melissa Prezios (melissa@mpcommoditybrokers.com • MP Commodity Brokers Australia Pty Ltd)!') +
            trk
        );
      }
    } catch {
      // ignore offline error
    } finally {
      setSendingMelissaDealAlert(false);
    }
  };

  const handleDispatchMelissaVipClaimOrReturnAlert = async () => {
    setSendingMelissaDealAlert(true);
    try {
      const res = await fetch('/api/v1/admin/send-melissa-vip-claim-or-return-alert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sendAdminCopy: true })
      });
      const data = await res.json();
      if (res.ok && data?.success) {
        const trk = data?.melissaReceipt?.trackingId ? ` (MailSuite ID: ${data.melissaReceipt.trackingId})` : '';
        setMelissaDealAlertBanner(
          (data.message ||
            '⏳ Final VIP Upgrade & Claim-or-Return Alert dispatched to Melissa Prezios (melissa@mpcommoditybrokers.com)!') +
            trk
        );
      }
    } catch {
      // ignore offline error
    } finally {
      setSendingMelissaDealAlert(false);
    }
  };

  return (
    <div id="buyer-supplier-dashboard" className="max-w-[1440px] mx-auto space-y-4 sm:space-y-6">
      {/* MELISSA PREZIOS (MP COMMODITY BROKERS AUSTRALIA PTY LTD) — DEAL SUMMARY & 6-STAGE EXECUTION TIMELINE ALERT */}
      {isMelissaUser && (
        <div className="bg-gradient-to-r from-slate-900 via-cyan-950 to-slate-900 text-white rounded-2xl border border-cyan-500/40 p-4 sm:p-5 shadow-md space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-cyan-500/20 border border-cyan-400/40 text-cyan-300 text-[11px] font-bold uppercase tracking-wider">
                <Mail className="w-3 h-3" />
                <span>Deal &amp; Timeline Alert • MP Commodity Brokers Australia Pty Ltd (Attn: Melissa Prezios)</span>
              </div>
              <h2 className="text-base sm:text-lg font-bold text-white">
                📋 Deal Alert Sent to Melissa (<span className="font-mono text-cyan-300">{MELISSA_DEAL_AND_TIMELINE.beneficiaryEmail}</span>): {MELISSA_DEAL_AND_TIMELINE.dealReference} &amp; 6-Stage Timeline
              </h2>
              {melissaDealAlertBanner && (
                <p className="text-xs text-emerald-300 font-medium">{melissaDealAlertBanner}</p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowMelissaDealTimeline((prev) => !prev)}
                className="px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-white font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Clock className="w-3.5 h-3.5 text-cyan-300" />
                <span>{showMelissaDealTimeline ? 'Hide Deal & Timeline' : 'Show Deal & 6-Stage Timeline'}</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenStorefront('comp-melissa-mpcommodity')}
                className="px-3.5 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open Melissa&apos;s Profile</span>
              </button>
              {isAdmin && (
                <>
                  <button
                    type="button"
                    onClick={handleDispatchMelissaVipClaimOrReturnAlert}
                    disabled={sendingMelissaDealAlert}
                    className="px-3.5 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{sendingMelissaDealAlert ? 'Sending...' : 'Send VIP & Claim-or-Return Alert'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDispatchMelissaDealTimelineAlert}
                    disabled={sendingMelissaDealAlert}
                    className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{sendingMelissaDealAlert ? 'Sending...' : 'Re-Send Deal & Timeline Alert'}</span>
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-2 border-t border-white/15 text-xs">
            <div className="bg-white/5 border border-white/15 rounded-xl p-2.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Commodities &amp; Pricing</div>
              <div className="font-bold text-white mt-0.5">EN590 10PPM, Jet A-1, D6, MGO</div>
              <div className="text-[11px] text-cyan-300">{MELISSA_DEAL_AND_TIMELINE.pricingTerms}</div>
            </div>
            <div className="bg-white/5 border border-white/15 rounded-xl p-2.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Payment Instrument</div>
              <div className="font-bold text-white mt-0.5">{MELISSA_DEAL_AND_TIMELINE.paymentInstrument}</div>
              <div className="text-[11px] text-amber-300">{MELISSA_DEAL_AND_TIMELINE.volumeAllocation}</div>
            </div>
            <div className="bg-white/5 border border-white/15 rounded-xl p-2.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Verification-Backed Trade Assurance</div>
              <div className="font-bold text-emerald-300 mt-0.5">
                {MELISSA_DEAL_AND_TIMELINE.escrowBalanceUsd} ({MELISSA_DEAL_AND_TIMELINE.vaultReference})
              </div>
              <div className="text-[11px] text-slate-300">
                Cert {MELISSA_DEAL_AND_TIMELINE.certificateNumber} ({MELISSA_DEAL_AND_TIMELINE.tradeAssuranceLimitUsd})
              </div>
            </div>
            <div className="bg-red-950/50 border border-red-400/30 rounded-xl p-2.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-red-300">Active Clearing Deadline</div>
              <div className="font-bold text-white mt-0.5">{MELISSA_DEAL_AND_TIMELINE.clearingDeadlineSummary}</div>
              <div className="text-[11px] text-amber-200">{MELISSA_DEAL_AND_TIMELINE.vipUpgradeRateUsd}</div>
            </div>
          </div>

          {showMelissaDealTimeline && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-2">
              {MELISSA_DEAL_AND_TIMELINE.stages.map((item) => {
                const badgeClass =
                  item.status === 'COMPLETED'
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
                    : item.status === 'ACTIVE_URGENT'
                      ? 'bg-red-500/25 text-red-200 border-red-400/50'
                      : item.status === 'NEXT'
                        ? 'bg-sky-500/20 text-sky-300 border-sky-400/40'
                        : 'bg-white/10 text-slate-300 border-white/20';
                const statusLabel =
                  item.status === 'COMPLETED'
                    ? 'COMPLETED'
                    : item.status === 'ACTIVE_URGENT'
                      ? 'URGENT ACTION'
                      : item.status === 'NEXT'
                        ? 'NEXT MILESTONE'
                        : 'SCHEDULED';
                return (
                  <div
                    key={item.id}
                    className="bg-white/5 border border-white/15 rounded-xl p-3 space-y-1.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-cyan-300">{item.phaseLabel}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${badgeClass}`}>
                        {statusLabel}
                      </span>
                    </div>
                    <div className="font-bold text-white leading-snug">{item.title}</div>
                    <div className="text-[11px] font-semibold text-amber-300">{item.windowLabel}</div>
                    <div className="text-[11px] text-slate-300 leading-relaxed">{item.details}</div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* MARK JOHNSON (ATLANTIC POWER & EQUIPMENT CO.) — 10 BUYERS FOR GENERATORS & 5 BUYERS FOR CRANES NOTIFICATION */}
      {isMarkJohnsonUser && (
        <div className="bg-gradient-to-r from-slate-900 via-amber-950 to-slate-900 text-white rounded-2xl border border-amber-500/40 p-4 sm:p-5 shadow-md space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300 text-[11px] font-bold uppercase tracking-wider">
                <Mail className="w-3 h-3" />
                <span>Official Supplier Message • Shore Technical Equipment Inc. / Atlantic Power &amp; Equipment Co. (Attn: Mark Johnson)</span>
              </div>
              <h2 className="text-base sm:text-lg font-bold text-white">
                ⚡🏗️ Message to Mark Johnson (<span className="font-mono text-amber-300">mjohnson@atlanticpowerequip.com</span>): 10 Buyers Visited Profile &amp; Inquired to Buy Generators + 5 for Cranes
              </h2>
              {markJohnsonAlertBanner && (
                <p className="text-xs text-emerald-300 font-medium">{markJohnsonAlertBanner}</p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowMarkJohnsonBuyersDetails((prev) => !prev)}
                className="px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-white font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5 text-amber-300" />
                <span>{showMarkJohnsonBuyersDetails ? 'Hide 15 Buyer Inquiries' : 'View 10 Generator & 5 Crane Inquiries'}</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenStorefront('comp-atlantic-power-equip')}
                className="px-3.5 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open Mark Johnson&apos;s Profile</span>
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={handleDispatchMarkJohnsonAlert}
                  disabled={sendingMarkJohnsonAlert}
                  className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{sendingMarkJohnsonAlert ? 'Sending...' : 'Re-Send Message to Mark Johnson'}</span>
                </button>
              )}
            </div>
          </div>

          {showMarkJohnsonBuyersDetails && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-3 border-t border-white/15">
              {MARK_JOHNSON_15_BUYER_VISITS.map((visit) => (
                <div
                  key={visit.id}
                  className="bg-white/5 border border-white/15 rounded-xl p-3 space-y-1 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-amber-300">
                      #{visit.visitNumber} ({visit.equipmentCategory === 'GENERATOR' ? '⚡ Generator' : '🏗️ Crane'}) • {visit.buyerCompany} ({visit.buyerCountry})
                    </span>
                    <span className="text-[10px] font-semibold text-sky-300">{visit.visitedAtLabel}</span>
                  </div>
                  <div className="font-bold text-white">
                    {visit.equipmentCategory === 'GENERATOR' ? '⚡' : '🏗️'} {visit.equipmentModelInquired}
                  </div>
                  <div className="text-slate-300">
                    Quantity: <strong className="text-white">{visit.quantityRequested}</strong> •{' '}
                    <strong className="text-emerald-300">{visit.estimatedContractValue}</strong>
                  </div>
                  <div className="text-[11px] text-amber-100/80 italic">&ldquo;{visit.buyerMessage}&rdquo;</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* MR. RANDY (MIDDLE FOX LLC) — 10 BUYERS VISITED PROFILE & INQUIRED FOR PETROLEUM PRODUCTS NOTIFICATION */}
      {isRandyUser && (
        <div className="bg-gradient-to-r from-slate-900 via-sky-950 to-slate-900 text-white rounded-2xl border border-sky-500/40 p-4 sm:p-5 shadow-md space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-sky-500/20 border border-sky-400/40 text-sky-300 text-[11px] font-bold uppercase tracking-wider">
                <Mail className="w-3 h-3" />
                <span>Official Supplier Message • Middle Fox LLC (Attn: Mr. Randy)</span>
              </div>
              <h2 className="text-base sm:text-lg font-bold text-white">
                ⛽ Message to Mr. Randy (<span className="font-mono text-sky-300">randy@midforkcap.com</span>): 10 Buyers Visited His Profile &amp; Inquired to Buy Petroleum Products
              </h2>
              {randyAlertBanner && (
                <p className="text-xs text-emerald-300 font-medium">{randyAlertBanner}</p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowRandyTenBuyersDetails((prev) => !prev)}
                className="px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-white font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5 text-sky-300" />
                <span>{showRandyTenBuyersDetails ? 'Hide 10 Buyer Inquiries' : 'View All 10 Petroleum Buyer Inquiries'}</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenStorefront('comp-middle-fox-llc')}
                className="px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open Randy&apos;s Profile (Middle Fox LLC)</span>
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={handleDispatchRandyPetroleumAlert}
                  disabled={sendingRandyAlert}
                  className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{sendingRandyAlert ? 'Sending...' : 'Re-Send Message to Randy'}</span>
                </button>
              )}
            </div>
          </div>

          {showRandyTenBuyersDetails && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-3 border-t border-white/15">
              {RANDY_10_PETROLEUM_BUYER_VISITS.map((visit) => (
                <div
                  key={visit.id}
                  className="bg-white/5 border border-white/15 rounded-xl p-3 space-y-1 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-sky-300">
                      #{visit.visitNumber} • {visit.buyerCompany} ({visit.buyerCountry})
                    </span>
                    <span className="text-[10px] font-semibold text-amber-300">{visit.visitedAtLabel}</span>
                  </div>
                  <div className="font-bold text-white">⛽ {visit.petroleumProduct}</div>
                  <div className="text-slate-300">
                    Volume: <strong className="text-white">{visit.quantityRequested}</strong> •{' '}
                    <strong className="text-emerald-300">{visit.estimatedContractValue}</strong>
                  </div>
                  <div className="text-[11px] text-sky-100/80 italic">&ldquo;{visit.buyerMessage}&rdquo;</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Top Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-semibold text-blue-600">
              <LayoutDashboard className="w-3.5 h-3.5 shrink-0" />
              <span>All-in-One Account, Storefront &amp; Trade Console</span>
              <span aria-hidden="true">·</span>
              <span className="text-slate-500 font-mono">KYC Level 3 Verified</span>
            </div>
            <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-slate-900 tracking-tight">
              {currentUserRole === 'SUPPLIER'
                ? 'Manufacturer & Exporter Console'
                : 'Unified Account & Storefront Hub'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 max-w-2xl">
              Manage your storefront products, company branding, certificates, buyer messages, RFQ tenders, wallet deposits, and bank withdrawals from one workspace.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setActiveTab('MY_STOREFRONT');
                setStorefrontSection('PRODUCTS');
                setOpenAddStorefrontProduct(true);
              }}
              className="h-9 sm:h-10 px-3.5 sm:px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <PlusCircle className="w-4 h-4 shrink-0" />
              <span>Add Storefront Product</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenStorefront(userStorefrontId)}
              className="h-9 sm:h-10 px-3.5 sm:px-4 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Eye className="w-4 h-4 text-blue-600 shrink-0" />
              <span>View Storefront</span>
            </button>
            <button
              type="button"
              onClick={onOpenCreateRfq}
              className="h-9 sm:h-10 px-3.5 sm:px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileText className="w-4 h-4 shrink-0" />
              <span>Post New RFQ</span>
            </button>
          </div>
        </div>

        {/* All-in-One Quick Task Strip */}
        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mr-1 whitespace-nowrap">
            Quick Actions:
          </span>
          <button
            type="button"
            onClick={() => {
              setActiveTab('MY_STOREFRONT');
              setStorefrontSection('PRODUCTS');
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 border transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'MY_STOREFRONT' && storefrontSection === 'PRODUCTS'
                ? 'bg-blue-50 text-blue-700 border-blue-200'
                : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
            }`}
          >
            <Package className="w-3.5 h-3.5 text-blue-600 shrink-0" />
            <span>My Storefront Products</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('MY_STOREFRONT');
              setStorefrontSection('BRANDING');
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 border transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'MY_STOREFRONT' && storefrontSection === 'BRANDING'
                ? 'bg-blue-50 text-blue-700 border-blue-200'
                : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
            }`}
          >
            <Store className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
            <span>Logo &amp; Storefront Info</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('MY_STOREFRONT');
              setStorefrontSection('CERTIFICATES');
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 border transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'MY_STOREFRONT' && storefrontSection === 'CERTIFICATES'
                ? 'bg-blue-50 text-blue-700 border-blue-200'
                : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>Certificates &amp; Factory Photos</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('MESSAGES')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 border transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'MESSAGES'
                ? 'bg-blue-50 text-blue-700 border-blue-200'
                : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
            }`}
          >
            <Mail className="w-3.5 h-3.5 text-blue-600 shrink-0" />
            <span>Buyer Inquiries</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('TOPUP_WALLET')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 border transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'TOPUP_WALLET'
                ? 'bg-blue-50 text-blue-700 border-blue-200'
                : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
            }`}
          >
            <CreditCard className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
            <span>Wallet Top-Up</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('BANK_ACCOUNTS')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 border transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'BANK_ACCOUNTS'
                ? 'bg-blue-50 text-blue-700 border-blue-200'
                : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
            }`}
          >
            <Landmark className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>Bank &amp; Withdraw</span>
          </button>
          <a
            href={OFFICIAL_WHATSAPP_DATA.url}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <MessageCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>Trade Desk</span>
          </a>
        </div>
      </div>

      {/* Metric Counters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 bg-white rounded-xl border border-slate-200 space-y-2 relative overflow-hidden group hover:border-emerald-400 transition-all">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span className="flex items-center gap-1.5">
              <Wallet className="w-3.5 h-3.5 text-emerald-600" />
              Your Account Balance
            </span>
            <div className="flex items-center gap-1.5">
              <button 
                onClick={() => setActiveTab('TOPUP_WALLET')}
                className="text-[10px] font-bold text-emerald-700 hover:text-emerald-900 flex items-center gap-0.5 cursor-pointer bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 transition-colors"
              >
                Top Up
              </button>
              <button 
                onClick={() => {
                  if (!isVipOrEnterprise || isBasicUser) {
                    setShowUpgradeRequiredModal(true);
                  } else {
                    setActiveTab('BANK_ACCOUNTS');
                  }
                }}
                className="text-[10px] font-bold text-slate-700 hover:text-slate-900 flex items-center gap-1 cursor-pointer bg-slate-100 hover:bg-slate-200 px-2 py-0.5 rounded border border-slate-200 transition-colors"
                title={(!isVipOrEnterprise || isBasicUser) ? "Available with VIP plan" : "Withdraw funds to saved bank account"}
              >
                Withdraw
              </button>
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums tracking-tight">
            {userBalance.avail}
          </div>
          <div className="flex flex-col gap-1">
            <div className="text-[10px] text-slate-500 flex items-center justify-between">
              <span>Secure Trade Funds</span>
              {userBalance.hasLocked && (
                <span className="text-amber-700 font-bold flex items-center gap-1">
                  <ShieldCheck className="w-2.5 h-2.5" />
                  {userBalance.locked} Pending Inspection
                </span>
              )}
            </div>
            <button 
              onClick={() => {
                if (!isVipOrEnterprise || isBasicUser) {
                  setShowUpgradeRequiredModal(true);
                } else {
                  setActiveTab('BANK_ACCOUNTS');
                }
              }}
              className="text-[10px] text-emerald-700 hover:text-emerald-800 font-medium transition-colors text-left cursor-pointer flex items-center justify-between"
            >
              <span>Manage saved bank accounts (SWIFT/IFSC) &amp; withdraw funds →</span>
              {(!isVipOrEnterprise || isBasicUser) && (
                <span className="text-[9px] font-bold text-amber-700 bg-amber-50 px-1.5 py-0.2 rounded border border-amber-200 flex items-center gap-0.5">
                  <Crown className="w-2.5 h-2.5" />
                  VIP Only
                </span>
              )}
            </button>
          </div>
        </div>

        <div className="p-5 bg-white rounded-xl border border-slate-200 space-y-1.5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Verified Orders In-Transit</span>
            <Package className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
            4 Shipments
          </div>
          <div className="text-xs text-slate-500">
            SGS Pre-Shipment Inspection Passed
          </div>
        </div>

        <div className="p-5 bg-white rounded-xl border border-slate-200 space-y-1.5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>KYC Compliance Status</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900">
            Level 3 Verified
          </div>
          <div className="text-xs text-slate-500 font-mono tabular-nums">
            Audit ID: TH-CORP-98421
          </div>
        </div>

        <div className="p-5 bg-white rounded-xl border border-slate-200 space-y-1.5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Active Trade RFQs</span>
            <FileText className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {rfqs.length} Active
          </div>
          <div className="text-xs text-slate-500">
            Global Marketplace Tenders
          </div>
        </div>
      </div>

      {/* Unified Single-Line Segmented Tab Interface */}
      <div className="bg-white border border-slate-200 rounded-xl p-1.5 overflow-x-auto no-scrollbar">
        <div
          role="tablist"
          aria-label="Dashboard Sections"
          className="flex items-center gap-1 min-w-max"
        >
          {(
            [
              {
                id: 'MY_STOREFRONT',
                label: 'My Storefront & Products',
                icon: Store
              },
              {
                id: 'LIVE_RADAR',
                label: String(currentUser?.role || '').toUpperCase() === 'BUYER' ? 'Find Suppliers Radar' : 'Find Buyers Radar',
                icon: Radar
              },
              {
                id: 'TRANSACTION_LEDGER',
                label: 'Transaction Ledger',
                icon: BookOpen
              },
              {
                id: 'TOPUP_WALLET',
                label: 'Top-Up Wallet',
                icon: CreditCard
              },
              {
                id: 'BANK_ACCOUNTS',
                label: 'Bank Accounts & Withdrawals',
                icon: Landmark
              },
              {
                id: 'MEDIATION_WALLET',
                label: 'Trade Assurance Engine',
                icon: Layers
              },
              {
                id: 'OVERVIEW',
                label: `Active Contracts (${filteredEscrows.length})`,
                icon: ShieldCheck
              },
              {
                id: 'RFQS',
                label: `Sourcing RFQs (${rfqs.length})`,
                icon: FileText
              },
              {
                id: 'SAVED_LEADS',
                label: `Saved Leads (${savedLeadList.length})`,
                icon: Bookmark
              },
              {
                id: 'MESSAGES',
                label: 'Messages / Buyer Inquiries',
                icon: MessageCircle
              },
              {
                id: 'SETTINGS',
                label: 'Alerts & Settings',
                icon: Settings
              },
              {
                id: 'DOCUMENTS',
                label: 'Documents',
                icon: Download
              },
              {
                id: 'RECEIVE_FUNDS',
                label: 'Direct Receive Funds',
                icon: DollarSign
              } as const
            ] as const
          ).map(tab => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                aria-selected={isActive}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`h-9 px-3.5 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-slate-900 text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Content: Unified Storefront, Product Catalog, Branding & Certificates Studio */}
      {activeTab === 'MY_STOREFRONT' && (
        <MyStorefrontStudioTab
          currentUser={currentUser}
          selectedCurrency={selectedCurrency}
          products={products}
          onProductCreated={onProductCreated}
          onProductUpdated={onProductUpdated}
          onProductDeleted={onProductDeleted}
          onOpenStorefront={onOpenStorefront}
          onOpenCreateRfq={onOpenCreateRfq}
          initialSection={storefrontSection}
          openAddProductInitially={openAddStorefrontProduct}
          onClearAddProductTrigger={() => setOpenAddStorefrontProduct(false)}
        />
      )}

      {/* Tab Content: Bank Accounts & Fund Withdrawals */}
      {activeTab === 'BANK_ACCOUNTS' && (
        <SupplierBankAccountManagement
          currentUser={currentUser}
        />
      )}

      {/* Tab Content: Transaction Ledger */}
      {activeTab === 'TRANSACTION_LEDGER' && (
        <TransactionLedgerView
          onNavigateToTopUp={() => setActiveTab('TOPUP_WALLET')}
          onNavigateToMediationEngine={() => setActiveTab('MEDIATION_WALLET')}
        />
      )}

      {/* Tab Content: Top-Up Wallet */}
      {activeTab === 'TOPUP_WALLET' && (
        <TopUpWallet
          onNavigateToFullEngine={() => {
            setActiveTab('MEDIATION_WALLET');
            setTimeout(() => {
              window.dispatchEvent(
                new CustomEvent('tradeheaven_open_mediation_stage', {
                  detail: { stage: 'LOCK_ESCROW' }
                })
              );
            }, 60);
          }}
        />
      )}

      {/* Tab Content: TradeHeavenMediatorEngine */}
      {activeTab === 'MEDIATION_WALLET' && (
        <TradeHeavenMediatorView embedded={true} />
      )}

      {/* Tab Content: Direct Receive Funds (VIP Only) */}
      {activeTab === 'RECEIVE_FUNDS' && (
        <div className="bg-white border border-slate-200 rounded-3xl p-8 space-y-6 animate-fadeIn">
          <div className="flex items-center gap-4 border-b border-slate-100 pb-6">
            <div className="w-12 h-12 rounded-2xl bg-emerald-100 flex items-center justify-center text-emerald-700">
              <DollarSign className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-black text-slate-900">Direct Funds Receiving Console</h2>
              <p className="text-sm text-slate-500">VIP Exclusive: Generate payment links and receive funds directly from your global buyers.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="md:col-span-2 space-y-4">
              <div className="p-6 bg-slate-50 rounded-2xl border border-slate-200 space-y-4">
                <h3 className="font-bold text-slate-900 flex items-center gap-2">
                  <PlusCircle className="w-4 h-4 text-blue-600" />
                  Create New Receive Funds Request
                </h3>
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-500 uppercase">Buyer Email / ID</label>
                      <input type="text" className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs" placeholder="e.g. buyer@example.com" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-500 uppercase">Amount (USD)</label>
                      <input type="number" className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs" placeholder="0.00" />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-500 uppercase">Purpose of Payment / Invoice Reference</label>
                    <input type="text" className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs" placeholder="e.g. Invoice #INV-2026-001" />
                  </div>
                  <button className="w-full py-3 bg-slate-900 text-white rounded-xl font-bold text-xs hover:bg-slate-800 transition-colors">
                    Generate Payment Link & Notify Buyer
                  </button>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3 font-bold text-slate-700">Reference</th>
                      <th className="px-4 py-3 font-bold text-slate-700">Buyer</th>
                      <th className="px-4 py-3 font-bold text-slate-700">Amount</th>
                      <th className="px-4 py-3 font-bold text-slate-700">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    <tr>
                      <td className="px-4 py-4 font-mono text-slate-500">PAY-RF-9210</td>
                      <td className="px-4 py-4 font-semibold text-slate-900">Alpha Trading Corp</td>
                      <td className="px-4 py-4 font-bold text-slate-900">$12,500.00</td>
                      <td className="px-4 py-4">
                        <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold text-[10px]">AWAITING PAYMENT</span>
                      </td>
                    </tr>
                    <tr>
                      <td className="px-4 py-4 font-mono text-slate-500">PAY-RF-8842</td>
                      <td className="px-4 py-4 font-semibold text-slate-900">Global Logistics Ltd</td>
                      <td className="px-4 py-4 font-bold text-slate-900">$5,200.00</td>
                      <td className="px-4 py-4">
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px]">SETTLED</span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <div className="space-y-4">
              <div className="p-5 bg-blue-600 text-white rounded-2xl space-y-3 shadow-lg shadow-blue-200">
                <h3 className="font-bold flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4" />
                  VIP Protection
                </h3>
                <p className="text-[11px] opacity-90 leading-relaxed">
                  As a VIP member, your direct receiving requests are protected by our 100% Anti-Fraud Guarantee. Funds are verified by our treasury before being released to your wallet.
                </p>
                <div className="pt-2 border-t border-white/20">
                  <span className="text-[10px] font-bold">VIP SETTLEMENT SPEED: <span className="text-blue-100">INSTANT</span></span>
                </div>
              </div>

              <div className="p-5 border border-slate-200 rounded-2xl space-y-3 bg-slate-50">
                <h4 className="font-bold text-slate-900 text-xs">Merchant Fee Schedule</h4>
                <div className="space-y-2 text-[11px]">
                  <div className="flex justify-between">
                    <span className="text-slate-500">VIP Platform Fee</span>
                    <span className="font-bold text-emerald-600">0.5%</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Standard Buyer Fee</span>
                    <span className="font-bold">None</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab Content: Escrows */}
      {activeTab === 'OVERVIEW' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredEscrows.map(tp => (
              <div
                key={tp.id}
                className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4 hover:border-blue-400 transition-all"
              >
                <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-100">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-800">
                        {tp.id}
                      </span>
                      <span className="text-xs text-slate-500 font-mono">{tp.incoterm} • {tp.portOfDestination}</span>
                    </div>
                    <h3 className="font-bold text-sm text-slate-900 mt-1">
                      {tp.productTitle}
                    </h3>
                  </div>

                  <div className="text-right">
                    <span className="text-[10px] font-black uppercase px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
                      {tp.status.replace('_', ' ')}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                    <span className="text-[10px] text-slate-500">Total Contract Value:</span>
                    <div className="font-mono font-bold text-slate-900 text-sm mt-0.5">
                      {formatPrice(tp.totalAmountUsd)}
                    </div>
                  </div>
                  <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                    <span className="text-[10px] text-slate-500">Trade Protection Deposit (Held):</span>
                    <div className="font-mono font-bold text-emerald-600 text-sm mt-0.5">
                      {formatPrice(tp.depositAmountUsd)}
                    </div>
                  </div>
                </div>

                {/* Milestones Stepper */}
                <div className="space-y-1.5 pt-1">
                  <div className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">
                    Release Milestones
                  </div>
                  <div className="space-y-1.5">
                    {tp.milestones.map((m, idx) => (
                      <div
                        key={idx}
                        className={`p-2.5 rounded-xl border flex items-center justify-between text-xs ${
                          m.status === 'RELEASED'
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                            : m.status === 'PENDING_APPROVAL'
                            ? 'bg-amber-50 border-amber-200 text-amber-950'
                            : 'bg-slate-50 border-slate-200 text-slate-500'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className={`w-3.5 h-3.5 ${
                            m.status === 'RELEASED' ? 'text-emerald-600' : 'text-slate-400'
                          }`} />
                          <span className="font-semibold text-xs">{m.title} ({m.percentage}%)</span>
                        </div>
                        <span className="font-mono font-bold text-xs">{formatPrice(m.amountUsd)}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                  <span>Supplier: <strong>{tp.supplierCompany}</strong></span>
                  <button
                    type="button"
                    onClick={() =>
                      generateCommercialInvoicePDF({
                        receiptId: tp.id,
                        orderId: tp.id,
                        issuedAt: tp.createdAt,
                        title: tp.productTitle,
                        description: `Verification-Backed Trade Assurance Contract between ${tp.buyerCompany} and ${tp.supplierCompany}`,
                        type: 'PROFORMA_INVOICE',
                        amountUsd: tp.totalAmountUsd,
                        convertedAmountFormatted: `${formatPrice(tp.totalAmountUsd)} (${curr.code})`,
                        currency: curr.code,
                        billingName: currentUser?.name || 'Procurement Director',
                        companyName: tp.buyerCompany,
                        supplierCompany: tp.supplierCompany,
                        incoterm: `${tp.incoterm} (Incoterms 2020)`,
                        paymentMethod: 'Bank-to-Bank SWIFT MT103 / DLC / CAD',
                        status: tp.status,
                        items: [
                          {
                            itemNo: '01',
                            skuOrHsCode: `HS-8479 / ${tp.id}`,
                            productName: tp.productTitle,
                            technicalSpecs: 'ISO 9001 Quality Management & SGS Pre-Shipment Inspection Verified',
                            packagingSpecs: 'Standard Export Containerized Packaging',
                            incoterm: tp.incoterm,
                            leadTime: '14 – 25 Days',
                            quantity: 1,
                            unit: 'Contract Lot',
                            unitPriceUsd: tp.totalAmountUsd,
                            taxOrFeeUsd: 0,
                            lineTotalUsd: tp.totalAmountUsd
                          }
                        ]
                      })
                    }
                    className="text-blue-600 hover:underline font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <span>Download Proforma P/I PDF</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab Content: RFQs */}
      {activeTab === 'RFQS' && (
        <div className="space-y-3">
          {(rfqs && rfqs.length > 0 ? rfqs : MOCK_RFQS).map(rfq => (
            <div
              key={rfq.id}
              className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-fadeIn"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-800">
                    {rfq.id}
                  </span>
                  <span className="text-xs text-blue-600 font-bold">{rfq.category}</span>
                  <span className="text-xs text-slate-400">•</span>
                  <span className="text-xs text-slate-500">{rfq.destinationPort}</span>
                </div>
                <h4 className="font-bold text-sm text-slate-900">
                  {rfq.productName}
                </h4>
                <div className="text-xs text-slate-600">
                  Volume Target: <strong>{rfq.targetQuantity.toLocaleString()} {rfq.quantityUnit}</strong> • Incoterm: <strong>{rfq.preferredIncoterm}</strong>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <span className="text-xs font-bold px-3 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                  {Math.max(1, Number(rfq.quotesCount || 2))} Factory Bids
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Tab Content: LIVE_RADAR (Suppliers find Buyers / Buyers find Suppliers) */}
      {activeTab === 'LIVE_RADAR' && (
        <React.Suspense
          fallback={
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-600">
              Loading Live Buyer &amp; Supplier Radar…
            </div>
          }
        >
          <MemberBuyerRadarModule
            currentUser={currentUser}
            scope="MEMBER"
            defaultTargetRole={
              String(currentUser?.role || '').toUpperCase() === 'BUYER' ? 'SUPPLIERS' : 'BUYERS'
            }
          />
        </React.Suspense>
      )}

      {/* Tab Content: MESSAGES */}
      {activeTab === 'MESSAGES' && (
        <SupplierMessagesInbox currentUser={currentUser} />
      )}

      {/* Tab Content: SAVED_LEADS */}
      {activeTab === 'SAVED_LEADS' && (
        <div className="space-y-6 animate-fadeIn">
          {/* Saved Leads Header Banner */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xs">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="p-1.5 rounded-lg bg-amber-50 text-amber-700 border border-amber-200">
                  <Bookmark className="w-4 h-4 fill-amber-500 text-amber-600" />
                </span>
                <h3 className="text-lg font-bold text-slate-900 tracking-tight">
                  Saved Procurement Leads &amp; Tender Bookmarks
                </h3>
              </div>
              <p className="text-xs text-slate-600 max-w-2xl">
                Review your bookmarked high-value tenders, prepare quotation proposals, and unlock direct corporate buyer contact channels.
              </p>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap">
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate('BUY_LEADS')}
                  className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center gap-1.5 transition-all shadow-xs cursor-pointer"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>Browse More Buy Leads</span>
                </button>
              )}
              {savedLeadList.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm("Are you sure you want to remove all saved leads from your dashboard?")) {
                      savedLeadList.forEach(lead => removeSavedLead(lead.id, currentUser?.email));
                    }
                  }}
                  className="px-3 py-2.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                  title="Clear all saved leads from your account"
                >
                  <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                  <span>Clear All</span>
                </button>
              )}
            </div>
          </div>

          {/* Quick Metrics Bar when leads exist */}
          {savedLeadList.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 bg-white border border-slate-200 rounded-xl space-y-1 shadow-2xs">
                <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                  <Bookmark className="w-3.5 h-3.5 text-amber-600" />
                  <span>Total Saved Tenders</span>
                </div>
                <div className="text-xl font-bold font-mono text-slate-900">
                  {savedLeadList.length} <span className="text-xs font-normal text-slate-500">leads bookmarked</span>
                </div>
              </div>

              <div className="p-4 bg-white border border-slate-200 rounded-xl space-y-1 shadow-2xs">
                <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                  <DollarSign className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Estimated Deal Volume</span>
                </div>
                <div className="text-xl font-bold font-mono text-emerald-700">
                  {formatPrice(
                    savedLeadList.reduce((acc, lead) => {
                      const val = (lead.targetPriceUsd && lead.targetQuantity) ? lead.targetPriceUsd * lead.targetQuantity : (lead.targetPriceUsd || 0);
                      return acc + val;
                    }, 0)
                  )}
                </div>
              </div>

              <div className="p-4 bg-white border border-slate-200 rounded-xl space-y-1 shadow-2xs">
                <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 text-blue-600" />
                  <span>Buyer Geographies</span>
                </div>
                <div className="text-xl font-bold font-mono text-slate-900">
                  {new Set(savedLeadList.map(l => l.buyerCountry).filter(Boolean)).size} <span className="text-xs font-normal text-slate-500">unique countries</span>
                </div>
              </div>
            </div>
          )}

          {/* Saved Leads Cards Grid or Empty State */}
          {savedLeadList.length === 0 ? (
            <div className="p-12 text-center bg-white border border-slate-200 rounded-3xl space-y-4 shadow-xs">
              <div className="w-16 h-16 rounded-3xl bg-amber-50 border border-amber-200 flex items-center justify-center mx-auto text-amber-600">
                <Bookmark className="w-8 h-8" />
              </div>
              <div className="space-y-1.5 max-w-md mx-auto">
                <h4 className="text-lg font-bold text-slate-900">No Saved Leads in Your Dashboard</h4>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  You haven't bookmarked any procurement leads yet. Browse verified tenders in the Buy Leads Hub and click the bookmark button on any lead to store it here for quick quotes and follow-ups.
                </p>
              </div>
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate('BUY_LEADS')}
                  className="px-6 py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs inline-flex items-center gap-2 shadow-sm transition-all cursor-pointer"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>Browse Buy Leads Hub</span>
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 items-stretch">
              {savedLeadList.map(rfq => {
                const isPaidLead = isPaidEntity(rfq);
                const isCallerPaid = isPaidMemberUser(currentUser);
                const isClaimed = Boolean(currentUser) && (localStorage.getItem(`tradeheaven_claimed_rfq_${rfq.id}`) === 'true');

                return (
                  <div
                    key={rfq.id}
                    className="bg-white border border-slate-200 hover:border-blue-400 rounded-2xl p-5 transition-all flex flex-col justify-between h-full shadow-xs hover:shadow-md"
                  >
                    <div className="space-y-3 flex-1 flex flex-col">
                      {/* Top Header */}
                      <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-100 min-h-[52px]">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-blue-100 text-blue-800 shrink-0">
                              {rfq.id}
                            </span>
                            <span className="text-[10px] text-blue-700 font-semibold flex items-center gap-1 bg-blue-50/80 px-2 py-0.5 rounded-full border border-blue-200/80 shrink-0">
                              <Clock className="w-2.5 h-2.5 text-blue-500 shrink-0" />
                              <span>{getFreshRfqDate(rfq)}</span>
                            </span>
                            {isPaidLead && (
                              <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-slate-900 text-amber-400 border border-amber-400/40 flex items-center gap-1 shadow-2xs shrink-0">
                                <Crown className="w-2.5 h-2.5 text-amber-400" />
                                <span>Verified VIP Lead</span>
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500 font-bold mt-1 truncate">{rfq.category}</div>
                        </div>

                        {/* Remove Bookmark Button */}
                        <button
                          type="button"
                          onClick={() => removeSavedLead(rfq.id, currentUser?.email)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer shrink-0"
                          title="Remove lead from saved bookmarks"
                          aria-label="Remove bookmark"
                        >
                          <BookmarkCheck className="w-4 h-4 text-amber-600 fill-amber-500" />
                        </button>
                      </div>

                      {/* Product Name & Image */}
                      <div className="flex items-center gap-3 h-13">
                        <SafeImage
                          src={rfq.image || rfq.images?.[0]}
                          productId={rfq.id}
                          alt={rfq.productName}
                          productTitle={rfq.productName}
                          category={rfq.category}
                          type="rfq"
                          isThumbnail
                          className="w-12 h-12 rounded-lg border border-slate-200 shrink-0 bg-slate-100 shadow-2xs overflow-hidden"
                          imgClassName="w-full h-full object-cover"
                        />
                        <div className="min-w-0 flex-1">
                          <h4 className="font-bold text-sm text-slate-900 line-clamp-2 leading-snug">
                            {rfq.productName}
                          </h4>
                        </div>
                      </div>

                      {/* Volume & Destination Matrix */}
                      <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5 text-xs">
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500 shrink-0">Target Volume:</span>
                          <span className="font-mono font-bold text-slate-900 text-right truncate">
                            {rfq.targetQuantity?.toLocaleString()} {rfq.quantityUnit}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500 shrink-0">Destination:</span>
                          <span className="font-semibold text-slate-800 text-right truncate">{rfq.destinationPort || 'Global Port'}</span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500 shrink-0">Incoterms / Target:</span>
                          <span className="font-mono font-bold text-emerald-700 text-right truncate">
                            {rfq.preferredIncoterm} • {formatPrice(rfq.targetPriceUsd)}/unit
                          </span>
                        </div>
                      </div>

                      {/* Description Snippet */}
                      <div className="h-12 overflow-hidden text-xs text-slate-600 font-medium p-2 bg-slate-50/70 rounded-xl border border-slate-100">
                        {!isCallerPaid && (!isClaimed || isPaidLead) ? (
                          <div className="relative h-full flex items-center justify-between">
                            <span className="line-clamp-2 pr-1">
                              "{rfq.detailedDescription?.slice(0, 35)}
                              <span className="blur-[2px] opacity-60">
                                {' '}{rfq.detailedDescription?.slice(35) || '... technical compliance standards and requirements.'}"
                              </span>
                            </span>
                          </div>
                        ) : (
                          <p className="line-clamp-2">
                            "{rfq.detailedDescription}"
                          </p>
                        )}
                      </div>

                      {/* Buyer Company */}
                      <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-600 flex items-center justify-between">
                        <span className="font-bold text-slate-800 truncate">
                          🏢 {rfq.buyerCompany} ({rfq.buyerCountry})
                        </span>
                        <span className="font-mono text-[10px] bg-blue-50 text-blue-700 px-1.5 py-0.5 rounded font-bold border border-blue-200">
                          {Math.max(1, Number(rfq.quotesCount || 2))} Bids
                        </span>
                      </div>
                    </div>

                    {/* Actions Bar */}
                    <div className="pt-4 mt-3 border-t border-slate-100 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (onSelectRfq) {
                            onSelectRfq(rfq);
                          } else if (onNavigate) {
                            onNavigate('BUY_LEADS');
                          }
                        }}
                        className="flex-1 py-2 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center justify-center gap-1 transition-colors shadow-xs cursor-pointer"
                      >
                        <span>Quote Tender</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>

                      {!isCallerPaid && (
                        <button
                          type="button"
                          onClick={() => onOpenUpgradeModal?.()}
                          className="py-2 px-3 rounded-xl bg-gradient-to-r from-amber-400 via-amber-300 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 transition-all shadow-xs shrink-0 cursor-pointer"
                          title="Upgrade to view direct buyer contact details"
                        >
                          <Crown className="w-3.5 h-3.5 fill-slate-950" />
                          <span>Upgrade</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => removeSavedLead(rfq.id, currentUser?.email)}
                        className="p-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 text-slate-500 transition-colors cursor-pointer shrink-0"
                        title="Remove from saved leads"
                        aria-label="Remove lead"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Tab Content: SETTINGS */}
      {activeTab === 'SETTINGS' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-fadeIn">
          {/* Settings Setup Form */}
          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 space-y-6 shadow-sm">
            <div className="flex items-start justify-between border-b border-slate-100 pb-5">
              <div className="space-y-1.5">
                <h3 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                  <Bell className="w-5 h-5 text-blue-600" />
                  <span>RFQ Category Match Alerts</span>
                </h3>
                <p className="text-xs text-slate-500 max-w-xl font-normal leading-relaxed">
                  Stay ahead of global demand. Set up real-time email triggers and daily digests whenever procurement officers publish verified wholesale RFQs corresponding to your industrial capacity.
                </p>
              </div>

              {/* Fully functional toggle switch */}
              <button
                type="button"
                onClick={() => {
                  setAlertsEnabled(!alertsEnabled);
                }}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  alertsEnabled ? 'bg-blue-600' : 'bg-slate-200'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                    alertsEnabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Config Panel Content with beautiful disabled states when alerts are toggled off */}
            <form onSubmit={handleSaveSettings} className={`space-y-6 transition-all duration-300 ${!alertsEnabled ? 'opacity-40 pointer-events-none' : ''}`}>
              
              {/* Alert Destination Email Input */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Notification Alert Destination Email
                </label>
                <div className="relative">
                  <Mail className="absolute left-4 top-3.5 w-4 h-4 text-slate-400" />
                  <input
                    type="email"
                    required
                    disabled={!alertsEnabled}
                    value={alertEmail}
                    onChange={(e) => setAlertEmail(e.target.value)}
                    className="w-full pl-11 pr-24 py-3 bg-slate-50 hover:bg-slate-100 focus:bg-white text-xs text-slate-950 font-medium rounded-xl border border-slate-200 focus:border-blue-500 focus:outline-none transition-all"
                    placeholder="e.g., procurement@yourcompany.com"
                  />
                  <div className="absolute right-3 top-2 px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 text-[10px] font-bold border border-emerald-100 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>Active Target</span>
                  </div>
                </div>
                <p className="text-[10px] text-slate-400 font-normal">
                  Alert dispatches will be delivered to this verified mailbox. Standard rates limits apply depending on your SaaS Tier.
                </p>
              </div>

              {/* Multi-select category options */}
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider">
                    Sourcing Categories to Monitor
                  </label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={!alertsEnabled}
                      onClick={handleSelectAllCategories}
                      className="text-[10px] font-bold text-blue-600 hover:text-blue-700 cursor-pointer"
                    >
                      Select All
                    </button>
                    <span className="text-slate-300 text-xs">|</span>
                    <button
                      type="button"
                      disabled={!alertsEnabled}
                      onClick={handleDeselectAllCategories}
                      className="text-[10px] font-bold text-slate-500 hover:text-slate-600 cursor-pointer"
                    >
                      Deselect All
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {AVAILABLE_CATEGORIES.map((cat) => {
                    const isChecked = selectedCategories.includes(cat);
                    return (
                      <button
                        key={cat}
                        type="button"
                        disabled={!alertsEnabled}
                        onClick={() => handleToggleCategory(cat)}
                        className={`flex items-center justify-between text-left p-3 rounded-xl border text-xs transition-all cursor-pointer ${
                          isChecked 
                            ? 'bg-blue-50/70 border-blue-300 text-blue-900 font-bold' 
                            : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50 hover:border-slate-300'
                        }`}
                      >
                        <span className="truncate">{cat}</span>
                        {isChecked ? (
                          <div className="w-4 h-4 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0">
                            <Check className="w-2.5 h-2.5 stroke-[3]" />
                          </div>
                        ) : (
                          <div className="w-4 h-4 rounded-full border border-slate-300 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
                <p className="text-[10px] text-slate-400 font-normal">
                  You have matched <strong>{selectedCategories.length} out of {AVAILABLE_CATEGORIES.length}</strong> categories. New tenders outside this matching logic will not trigger email dispatches.
                </p>
              </div>

              {/* Frequency options */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Dispatch Frequency Interval
                </label>
                <div className="grid grid-cols-3 gap-2.5">
                  {[
                    { value: 'INSTANT', title: 'Instant Alert', desc: 'Notify me immediately' },
                    { value: 'DAILY', title: 'Daily Digest', desc: 'Single summary at 18:00' },
                    { value: 'WEEKLY', title: 'Weekly Digest', desc: 'Consolidated report' }
                  ].map((freqOption) => {
                    const isSelected = frequency === freqOption.value;
                    return (
                      <button
                        key={freqOption.value}
                        type="button"
                        disabled={!alertsEnabled}
                        onClick={() => setFrequency(freqOption.value as any)}
                        className={`p-3.5 rounded-xl border text-left flex flex-col justify-between h-20 transition-all cursor-pointer ${
                          isSelected 
                            ? 'bg-blue-600 text-white border-blue-600 shadow-md shadow-blue-100' 
                            : 'bg-white border-slate-200 text-slate-800 hover:border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        <span className="text-xs font-bold">{freqOption.title}</span>
                        <span className={`text-[9px] ${isSelected ? 'text-blue-100' : 'text-slate-400'}`}>
                          {freqOption.desc}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Submit & Test dispatch bar */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-4 border-t border-slate-100">
                <button
                  type="submit"
                  disabled={!alertsEnabled}
                  className="px-6 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer grow sm:grow-0"
                >
                  <Check className="w-4 h-4" />
                  <span>Save Configuration</span>
                </button>

                <button
                  type="button"
                  onClick={handleTriggerSimulationTest}
                  disabled={testScenarioRunning || !alertsEnabled || selectedCategories.length === 0}
                  className="px-5 py-3 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer"
                >
                  {testScenarioRunning ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Generating Match...</span>
                    </>
                  ) : (
                    <>
                      <Activity className="w-4 h-4 text-blue-500 animate-pulse" />
                      <span>Simulate Live RFQ Trigger</span>
                    </>
                  )}
                </button>
              </div>
            </form>

            {/* Alerts Off Banner */}
            {!alertsEnabled && (
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex gap-3 text-amber-900 text-xs animate-fadeIn">
                <AlertCircle className="w-5 h-5 shrink-0 text-amber-600 mt-0.5" />
                <div className="space-y-1">
                  <h4 className="font-bold">Email Notifications Are Paused</h4>
                  <p className="text-slate-600 leading-relaxed font-normal">
                    You currently have category-matching emails turned off. You will not receive notifications when matching RFQs are published by buyers. Toggle the switch at the top right to reactivate.
                  </p>
                </div>
              </div>
            )}

            {/* Quick success message feedback */}
            {saveSuccess && (
              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2 animate-slideUp">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>Configuration preferences saved successfully to B2B Secure Local Storage!</span>
              </div>
            )}
          </div>

          {/* Sidebar Panel: Live Simulation & Mail Logs Tracker */}
          <div className="bg-slate-900 text-slate-100 rounded-3xl p-6 sm:p-7 space-y-5 flex flex-col justify-between shadow-lg">
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <Activity className="w-4 h-4 text-emerald-400 animate-pulse" />
                  <span className="text-xs font-bold tracking-wider uppercase text-slate-300">Live Email Alert Logs</span>
                </div>
                {simulationLogs.length > 0 && (
                  <button
                    onClick={handleClearLogs}
                    className="text-[10px] text-slate-400 hover:text-slate-200 cursor-pointer font-bold"
                  >
                    Clear History
                  </button>
                )}
              </div>

              {simulationLogs.length === 0 ? (
                <div className="py-12 text-center space-y-3">
                  <Mail className="w-10 h-10 text-slate-700 mx-auto" />
                  <p className="text-xs text-slate-400 max-w-xs mx-auto leading-relaxed">
                    No simulated emails dispatched yet. Toggle email alerts on, verify your categories, and click the <strong className="text-blue-400 font-bold">Simulate Live RFQ Trigger</strong> button to fire an alert!
                  </p>
                </div>
              ) : (
                <div className="space-y-3.5 max-h-96 overflow-y-auto pr-1">
                  {simulationLogs.map((log) => (
                    <div
                      key={log.id}
                      onClick={() => setSelectedLogForPreview(log)}
                      className="group p-3.5 rounded-xl bg-slate-850 hover:bg-slate-800 border border-slate-800 hover:border-slate-700 transition-all cursor-pointer space-y-2 text-left"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[9px] font-semibold text-slate-400 font-mono">
                          🕒 {log.timestamp}
                        </span>
                        <span className="text-[9px] font-black uppercase text-emerald-400 bg-emerald-950/80 px-2 py-0.5 rounded border border-emerald-900/60">
                          MATCH DISPATCHED
                        </span>
                      </div>

                      <div className="space-y-0.5">
                        <h4 className="font-bold text-xs text-white group-hover:text-blue-400 transition-colors truncate">
                          {log.title}
                        </h4>
                        <div className="text-[10px] text-slate-400 truncate">
                          Category: <strong>{log.category}</strong>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-[10px] text-slate-500 pt-1 border-t border-slate-800">
                        <span>To: <span className="text-slate-300 truncate max-w-[120px] inline-block align-bottom font-mono">{log.email}</span></span>
                        <span className="text-blue-400 font-bold flex items-center gap-1 group-hover:underline">
                          <Eye className="w-3 h-3" /> Preview HTML
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Sponsoring informational section */}
            <div className="pt-4 border-t border-slate-800 space-y-2">
              <div className="p-3.5 rounded-2xl bg-blue-950/50 border border-blue-900/30 text-blue-300 text-[11px] leading-relaxed font-normal">
                <span className="font-bold text-xs text-white block mb-0.5 flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  Instant B2B Mail Relays
                </span>
                Trade Heaven leverages localized SMTP clusters and instant webhooks. Sponsoring suppliers typically double their sales hit rates by responding to RFQs within the first 60 minutes of posting.
              </div>
            </div>
          </div>
        </div>
      )}

            {activeTab === 'DOCUMENTS' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 animate-fadeIn">
          <div className="md:col-span-3 mb-2">
            <h3 className="text-lg font-black text-slate-900 tracking-tight">Standardized Document Library</h3>
            <p className="text-sm text-slate-500">Download official, globally recognized PDF templates for international trade transactions.</p>
          </div>

          {[
            {
              title: 'Commercial Invoice',
              desc: 'Standardized format for international customs declaration and valuation.',
              icon: <FileText className="w-6 h-6 text-blue-600" />
            },
            {
              title: 'Packing List',
              desc: 'Detailed itemized list of goods, weights, and packaging specs for freight forwarders.',
              icon: <Package className="w-6 h-6 text-indigo-600" />
            },
            {
              title: 'Bill of Lading (B/L)',
              desc: 'Official template for carrier receipt and contract of carriage.',
              icon: <Layers className="w-6 h-6 text-emerald-600" />
            }
          ].map((doc, idx) => (
            <div key={idx} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm hover:shadow-md transition-shadow flex flex-col h-full">
              <div className="w-12 h-12 bg-slate-50 rounded-xl flex items-center justify-center border border-slate-100 mb-4">
                {doc.icon}
              </div>
              <h4 className="font-bold text-slate-900 mb-2">{doc.title}</h4>
              <p className="text-xs text-slate-500 mb-6 flex-grow leading-relaxed">{doc.desc}</p>
              <button 
                onClick={() => handleDownloadTemplate(doc.title)} 
                className="mt-auto w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 text-sm font-bold transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Download PDF
              </button>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'RECEIVE_FUNDS' && (
        <div className="space-y-6 animate-fadeIn">
          {currentUser?.tier !== 'VIP' ||
          tradeHeavenMediationService.isBasicPlanStatus(currentUser?.tier || currentUser?.plan, currentUser?.id) ||
          String(currentUser?.tier || currentUser?.plan || '').toLowerCase().includes('basic') ||
          String(currentUser?.id || '').toLowerCase().includes('melissa') ||
          String(currentUser?.email || '').toLowerCase().includes('mpcommodity') ||
          String(currentUser?.id || '').toLowerCase().includes('zac') ? (
            <div className="bg-white border border-amber-300 rounded-3xl p-8 shadow-sm space-y-5">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-amber-100 pb-5">
                <div>
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-900 text-[10px] font-black uppercase tracking-wider border border-amber-300 mb-2">
                    <Crown className="w-3 h-3" />
                    VIP Plan Feature
                  </div>
                  <h3 className="text-2xl font-black text-slate-900 tracking-tight">
                    Direct-to-Site Funds Receiving
                  </h3>
                  <p className="text-sm text-slate-600 mt-1">
                    Your account (<strong>{currentUser?.companyName || currentUser?.name || 'Basic Plan Holder'}</strong>) is currently registered under a <strong>Basic Plan</strong>.
                  </p>
                </div>
                <span className="px-3.5 py-1.5 rounded-xl bg-slate-100 border border-slate-300 text-slate-700 font-mono text-xs font-bold uppercase">
                  Current Plan: {currentUser?.tier || 'Basic Plan'}
                </span>
              </div>

              <div className="p-5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 text-sm leading-relaxed space-y-2">
                <div className="font-black text-amber-900 uppercase tracking-wide text-xs">
                  VIP Membership Required to Receive Direct-to-Site Funds
                </div>
                <p className="text-xs text-amber-900 font-medium">
                  Under Trade Heaven payment service rules, users and suppliers with a <strong>Basic</strong> plan status cannot initiate or receive direct-to-site fund transfers. Only verified <strong>VIP Plan</strong> members are authorized to use direct on-site settlement links and receive instant wallet payouts.
                </p>
              </div>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-3xl p-8 shadow-sm space-y-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-6">
                <div>
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 text-amber-800 text-[10px] font-black uppercase tracking-wider border border-amber-200 mb-2">
                    <ShieldCheck className="w-3 h-3" />
                    VIP Elite Feature
                  </div>
                  <h3 className="text-2xl font-black text-slate-900 tracking-tight">Direct Funds Receiving</h3>
                  <p className="text-sm text-slate-500 mt-1">Accept instant payments from global buyers directly on your Trade Heaven storefront.</p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right hidden md:block">
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Gateway Status</div>
                    <div className="text-sm font-black text-emerald-600 flex items-center justify-end gap-1.5 mt-0.5">
                      <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                      Operational (VIP Active)
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="p-6 bg-slate-50 rounded-2xl border border-slate-100 space-y-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-100 flex items-center justify-center text-blue-600">
                    <RefreshCw className="w-5 h-5" />
                  </div>
                  <h4 className="font-bold text-slate-900">Instant Settlement</h4>
                  <p className="text-xs text-slate-500 leading-relaxed">Funds are settled into your Trade Heaven treasury wallet immediately upon buyer confirmation.</p>
                </div>
                <div className="p-6 bg-slate-50 rounded-2xl border border-slate-100 space-y-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center text-emerald-600">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <h4 className="font-bold text-slate-900">0% Transaction Fee</h4>
                  <p className="text-xs text-slate-500 leading-relaxed">As a VIP member, you bypass standard platform processing fees on all direct incoming transfers.</p>
                </div>
                <div className="p-6 bg-slate-50 rounded-2xl border border-slate-100 space-y-3">
                  <div className="w-10 h-10 rounded-xl bg-purple-100 flex items-center justify-center text-purple-600">
                    <Globe className="w-5 h-5" />
                  </div>
                  <h4 className="font-bold text-slate-900">Global Rails</h4>
                  <p className="text-xs text-slate-500 leading-relaxed">Supports SWIFT, SEPA, and instant IMPS/RTGS for seamless cross-border capital flow.</p>
                </div>
              </div>

              <div className="bg-slate-900 rounded-3xl p-8 text-white relative overflow-hidden">
                <div className="absolute top-0 right-0 w-64 h-64 bg-blue-600/10 blur-3xl -mr-32 -mt-32" />
                <div className="relative z-10 space-y-6">
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1">
                      <h4 className="text-xl font-bold">Your Unique Receiving Link</h4>
                      <p className="text-slate-400 text-sm">Send this secure link to buyers for direct invoice settlement.</p>
                    </div>
                    <button className="p-2.5 rounded-xl bg-white/10 hover:bg-white/20 transition-colors cursor-pointer">
                      <Settings className="w-5 h-5" />
                    </button>
                  </div>

                  <div className="flex items-center gap-2 p-2 bg-white/5 border border-white/10 rounded-2xl">
                    <div className="flex-grow px-4 font-mono text-sm text-blue-300 truncate">
                      https://tradeheaven.net/pay/{currentUser?.companyName?.toLowerCase().replace(/\s+/g, '-') || 'supplier'}
                    </div>
                    <button className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 font-bold text-xs transition-all cursor-pointer shadow-lg shadow-blue-900/40">
                      Copy Link
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                    <button className="flex items-center justify-center gap-2 py-3 rounded-2xl bg-white text-slate-900 font-bold text-sm hover:bg-slate-100 transition-all cursor-pointer">
                      <Download className="w-4 h-4" />
                      Download QR Code
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadTemplate('Commercial Invoice')}
                      className="flex items-center justify-center gap-2 py-3 rounded-2xl border border-white/20 hover:bg-white/5 font-bold text-sm transition-all cursor-pointer"
                    >
                      <PlusCircle className="w-4 h-4" />
                      Generate New Invoice
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Embedded Live Simulated Mail Client Popup / Preview Overlay */}
      {selectedLogForPreview && (
        <div className="fixed inset-0 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4 z-100 animate-fadeIn">
          <div className="bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-hidden shadow-2xl flex flex-col">
            {/* Window title bar */}
            <div className="bg-slate-800 px-6 py-4 flex items-center justify-between border-b border-slate-700">
              <div className="flex items-center gap-2.5">
                <div className="w-3 h-3 rounded-full bg-rose-500" />
                <div className="w-3 h-3 rounded-full bg-amber-400" />
                <div className="w-3 h-3 rounded-full bg-emerald-500" />
                <span className="text-xs font-mono font-bold text-slate-300 ml-2">Secure SMTP Mail Relay Inspector</span>
              </div>
              <button
                onClick={() => setSelectedLogForPreview(null)}
                className="w-8 h-8 rounded-full bg-slate-750 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center transition-all cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Email Header Info */}
            <div className="bg-slate-950 p-5 space-y-2 border-b border-slate-800 text-left text-xs font-mono">
              <div className="flex gap-4">
                <span className="text-slate-500 w-16 text-right select-none">From:</span>
                <span className="text-blue-400 font-bold">Trade Heaven RFQ Dispatcher &lt;alerts@tradeheaven.net&gt;</span>
              </div>
              <div className="flex gap-4">
                <span className="text-slate-500 w-16 text-right select-none">To:</span>
                <span className="text-slate-200">{selectedLogForPreview.email}</span>
              </div>
              <div className="flex gap-4">
                <span className="text-slate-500 w-16 text-right select-none">Subject:</span>
                <span className="text-emerald-400 font-bold">⚡ [NEW MATCH] RFQ posted under category: "{selectedLogForPreview.category}"</span>
              </div>
              <div className="flex gap-4">
                <span className="text-slate-500 w-16 text-right select-none">Timestamp:</span>
                <span className="text-slate-400">{selectedLogForPreview.timestamp} (Verified Dispatch)</span>
              </div>
            </div>

            {/* Email Body - Beautiful Rich HTML Render Simulation */}
            <div className="bg-slate-50 p-6 sm:p-8 overflow-y-auto text-left text-slate-800">
              <div className="bg-white rounded-2xl border border-slate-200 max-w-xl mx-auto overflow-hidden shadow-xs">
                {/* Brand Header */}
                <div className="bg-slate-900 text-white p-5 text-center space-y-1">
                  <div className="font-black text-lg tracking-tight">TRADE HEAVEN</div>
                  <div className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Global Wholesale Sourcing Engine</div>
                </div>

                {/* Email Body Message */}
                <div className="p-6 space-y-5 text-sm">
                  <div className="space-y-1">
                    <h3 className="font-bold text-base text-slate-900">
                      Hello Verified Trade Partner,
                    </h3>
                    <p className="text-xs text-slate-600">
                      A brand-new wholesale sourcing tender has been posted by an verified buyer that matches your pre-registered category interest:
                    </p>
                  </div>

                  {/* Highlights block */}
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3 text-xs leading-normal">
                    <div className="pb-2 border-b border-slate-200">
                      <span className="text-[10px] text-slate-400 font-bold uppercase block tracking-wider">Product Name Required:</span>
                      <strong className="text-sm font-black text-slate-900">{selectedLogForPreview.title}</strong>
                    </div>

                    <div className="grid grid-cols-2 gap-3 pt-1">
                      <div>
                        <span className="text-[9px] text-slate-400 font-bold uppercase block">Category Filter:</span>
                        <strong className="text-slate-800 font-semibold">{selectedLogForPreview.category}</strong>
                      </div>
                      <div>
                        <span className="text-[9px] text-slate-400 font-bold uppercase block">Procurement Volume:</span>
                        <strong className="text-slate-800 font-bold">{selectedLogForPreview.quantity}</strong>
                      </div>
                      <div>
                        <span className="text-[9px] text-slate-400 font-bold uppercase block">Preferred Incoterm:</span>
                        <strong className="text-blue-700 font-bold">{selectedLogForPreview.incoterm}</strong>
                      </div>
                      <div>
                        <span className="text-[9px] text-slate-400 font-bold uppercase block">Target Price limit:</span>
                        <strong className="text-slate-800 font-bold font-mono">{selectedLogForPreview.price}</strong>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-slate-200">
                      <span className="text-[9px] text-slate-400 font-bold uppercase block">Destination Port:</span>
                      <strong className="text-slate-800 font-semibold">{selectedLogForPreview.destination}</strong>
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-900 space-y-1">
                    <span className="font-bold block">🛡️ Trade Heaven Assurance &amp; trade protection Included</span>
                    <span>The buyer has opted into Verification-Backed Trade Assurance (Inspection-Triggered Bank Settlement via SWIFT MT103 / DLC / CAD). Trade Heaven is a verification platform—not a bank or custodial holder—and payments settle directly bank-to-bank upon verified inspection.</span>
                  </div>

                  <div className="text-center pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedLogForPreview(null);
                        setActiveTab('RFQS');
                      }}
                      className="inline-block px-7 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs transition-all shadow-md shadow-blue-100 cursor-pointer"
                    >
                      Prepare Quotation Bid Now
                    </button>
                  </div>
                </div>

                {/* Email Footer */}
                <div className="bg-slate-50 p-4 border-t border-slate-200 text-center text-[10px] text-slate-400 space-y-1">
                  <span>© 2026 Trade Heaven AG. All rights reserved.</span>
                  <div className="flex justify-center gap-3">
                    <span className="underline">Unsubscribe</span>
                    <span>•</span>
                    <span className="underline">Modify Sourcing Alerts</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Footer buttons */}
            <div className="p-4 bg-slate-800 border-t border-slate-700 text-right">
              <button
                type="button"
                onClick={() => setSelectedLogForPreview(null)}
                className="px-5 py-2.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-white text-xs font-bold transition-all cursor-pointer"
              >
                Close Mail Inspector
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dynamic Incoming Alert Live Toast overlay */}
      {liveNotificationToast.show && (
        <div className="fixed bottom-6 right-6 bg-slate-900 text-white border border-slate-700 p-4.5 rounded-2xl shadow-2xl w-80 max-w-sm z-200 animate-slideUp flex gap-3 items-start">
          <div className="w-8 h-8 rounded-xl bg-blue-600 flex items-center justify-center text-white shrink-0 shadow-sm shadow-blue-500/20">
            <Bell className="w-4 h-4 animate-bounce" />
          </div>
          <div className="space-y-1 text-left select-none">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[10px] text-blue-400 font-bold uppercase tracking-wider">Dynamic Email Dispatched!</span>
              <button 
                onClick={() => setLiveNotificationToast(prev => ({ ...prev, show: false }))} 
                className="text-slate-400 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <h4 className="font-extrabold text-xs text-white truncate max-w-[200px]">
              {liveNotificationToast.title}
            </h4>
            <p className="text-[10px] text-slate-400 leading-normal font-normal">
              Matched: <strong className="text-slate-300 font-semibold">{liveNotificationToast.category}</strong>. Sent to <span className="text-blue-300 underline font-mono">{liveNotificationToast.email}</span>
            </p>
          </div>
        </div>
      )}

      {/* VIP Plan Withdrawal Restriction Modal */}
      <VipWithdrawalRequiredModal
        isOpen={showVipModal}
        onClose={() => setShowVipModal(false)}
        userName={currentUser?.name || 'Melissa Prezios'}
        companyName={currentUser?.companyName || (currentUser as any)?.company || 'MP Commodity Brokers Australia Pty Ltd'}
        balanceFormatted={userBalance.avail}
        onUpgradeToVip={() => {
          setShowVipModal(false);
          if (onOpenUpgradeModal) {
            onOpenUpgradeModal();
          }
        }}
      />

      {/* Upgrade Required Modal triggering MembershipUpgradeModal */}
      <UpgradeRequiredModal
        isOpen={showUpgradeRequiredModal}
        onClose={() => setShowUpgradeRequiredModal(false)}
        currentTier={currentTier}
        userName={effectiveUser?.name || 'Member'}
        companyName={effectiveUser?.companyName || (effectiveUser as any)?.company || 'Trade Heaven Supplier'}
        onTriggerUpgrade={() => {
          setShowUpgradeRequiredModal(false);
          window.dispatchEvent(
            new CustomEvent('tradeheaven_open_payment_checkout', {
              detail: {
                planId: 'vip-business-plan',
                title: 'VIP Business Plan (Annual — $6,100)',
                planName: 'VIP Business Plan',
                description: 'VIP Business Plan (Annual) • Direct Treasury Payout & SWIFT Wire Liquidity Upgrade',
                amountUsd: 6100,
                amount: 6100,
                type: 'SUBSCRIPTION',
                currency: 'USD',
                billingCycle: 'ANNUAL',
                supplierCompany: effectiveUser?.companyName || (effectiveUser as any)?.company || 'Trade Heaven Supplier',
                companyName: effectiveUser?.companyName || (effectiveUser as any)?.company || 'Trade Heaven Supplier',
                clientEmail: effectiveUser?.email || 'procurement@tradeheaven.net',
                billingName: effectiveUser?.name || 'Supplier Member',
                preferredPaymentMethod: 'WIRE_TRANSFER'
              }
            })
          );
        }}
      />
    </div>
  );
};
