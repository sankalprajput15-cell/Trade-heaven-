import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  NegotiationThread,
  Incoterm,
  Currency,
  NegotiationMessage,
  AuthUser
} from '../../types';
import { CURRENCY_RATES } from '../../data/mockData';
import { OFFICIAL_WHATSAPP_DATA } from '../common/TradeHeavenSocialBar';
import { ProformaInvoiceModal } from '../modals/ProformaInvoiceModal';
import { bigrockApi } from '../../services/bigrockApi';
import {
  fetchSupplierDailyMessageQuota,
  getLocalFreeMemberMessageQuota,
  isFreeTierSupplierUser,
  isPaidMemberUser,
  recordServerDailyMessageSend,
  SupplierDailyMessageQuota
} from '../../services/freeLeadService';
import {
  MessageSquare,
  Send,
  ShieldCheck,
  FileText,
  Building,
  DollarSign,
  CheckCircle2,
  Lock,
  AlertCircle,
  MessageCircle,
  Search,
  Filter,
  ArrowLeft,
  Check,
  Plus,
  X,
  ChevronRight,
  Sliders,
  Globe,
  Eye,
  Award,
  TrendingDown,
  Clock,
  MapPin,
  Sparkles,
  Unlock,
  ArrowRight
} from 'lucide-react';

interface GlobalNegotiationOffer {
  id: string;
  roomId: string;
  productTitle: string;
  supplierCompany: string;
  supplierContact: string;
  supplierEmail?: string;
  supplierCountry: string;
  unitPriceUsd: number;
  moqQuantity: number;
  incoterm: Incoterm;
  originPort: string;
  destinationPort: string;
  leadTimeDays: number;
  notes: string;
  submittedAt: string;
  createdAtMs: number;
}

interface Props {
  selectedCurrency: Currency;
  onInitiateEscrow: (thread: NegotiationThread) => void;
  currentUser?: AuthUser | null;
  onOpenStorefront?: (supplierId: string) => void;
  onOpenBuyerProfile?: (buyerId: string) => void;
  onNavigate?: (view: any) => void;
  onOpenContactModal?: (config?: any) => void;
}

const THREADS_STORAGE_KEY = 'tradeheaven_negotiation_threads_v3';
const GLOBAL_OFFERS_STORAGE_KEY = 'tradeheaven_global_negotiation_offers_v1';

const INITIAL_NEGOTIATION_ROOMS: NegotiationThread[] = [
  {
    id: 'thread-9901',
    rfqId: 'rfq-2026-901',
    productTitle: 'Commercial 5.12kWh LiFePO4 Server Rack Batteries (500 Units)',
    buyerId: 'user-nordic-marcus',
    buyerName: 'Marcus Vance',
    buyerCompany: 'Nordic Clean Energy Solutions AB',
    supplierId: 'comp-shenzhen-batt',
    supplierName: 'Elena Zhao (Sales Director)',
    supplierCompany: 'ApexPower Energy Tech Co., Ltd.',
    currentPriceUsd: 670,
    orderQuantity: 500,
    currentIncoterm: 'CIF',
    destinationPort: 'Gothenburg Port, Sweden',
    status: 'AGREED',
    agreedPriceUsd: 670,
    agreedQuantity: 500,
    agreedIncoterm: 'CIF',
    escrowStatus: 'FUNDS_LOCKED',
    lastUpdated: 'Just now',
    messages: [
      {
        id: 'msg-1',
        senderRole: 'BUYER',
        senderName: 'Marcus Vance',
        senderCompany: 'Nordic Clean Energy Solutions AB',
        content: 'Hello Elena, we reviewed your quote for 500 units of 51.2V 100Ah battery modules. Can you offer CIF Gothenburg at $665/unit if we commit to an additional 300 units in Q4?',
        timestamp: '10:14 AM'
      },
      {
        id: 'msg-2',
        senderRole: 'SUPPLIER',
        senderName: 'Elena Zhao',
        senderCompany: 'ApexPower Energy Tech Co., Ltd.',
        content: 'Hello Marcus! Thank you for the update. Given current lithium cell raw material indices, the best volume price we can offer for 500 units CIF Gothenburg is $670/unit including marine insurance. We will include 2% complimentary spare BMS boards.',
        timestamp: '11:45 AM',
        proposedPriceUsd: 670,
        proposedIncoterm: 'CIF',
        attachment: {
          type: 'COUNTER_OFFER',
          title: 'Official Counter-Offer: $670.00 / Unit (CIF Gothenburg)',
          valueSummary: 'Total: $335,000.00 USD (Includes 500 units + 10 spare BMS boards)'
        }
      },
      {
        id: 'msg-3',
        senderRole: 'BUYER',
        senderName: 'Marcus Vance',
        senderCompany: 'Nordic Clean Energy Solutions AB',
        content: 'That works for us. Please issue the Proforma Invoice with 30% T/T deposit and 70% against B/L copy, with Trade Assurance Certificate enabled.',
        timestamp: '12:20 PM'
      },
      {
        id: 'msg-4',
        senderRole: 'SUPPLIER',
        senderName: 'Elena Zhao',
        senderCompany: 'ApexPower Energy Tech Co., Ltd.',
        content: 'Wonderful! The signed Proforma Invoice PI-TH-8891-2026 has been issued and attached. Verification-Backed Trade Assurance & bank-to-bank SWIFT MT103 / DLC settlement coordinates are ready.',
        timestamp: '12:35 PM',
        attachment: {
          type: 'PROFORMA_INVOICE',
          title: 'Proforma Invoice PI-TH-8891-2026.pdf',
          valueSummary: 'Total: $335,000.00 USD | Initial Deposit: $100,500.00 USD (30%)'
        }
      }
    ]
  },
  {
    id: 'thread-9902',
    rfqId: 'rfq-2026-902',
    productTitle: '5-Axis High Precision CNC Vertical Machining Center (12 Units)',
    buyerId: 'user-aero-deutschland',
    buyerName: 'Dr. Henrik Weber',
    buyerCompany: 'Bavaria Aerospace Components AG',
    supplierId: 'comp-hans-cnc',
    supplierName: 'Klaus Fischer (Export VP)',
    supplierCompany: 'KUKA Precision Engineering GmbH',
    currentPriceUsd: 84500,
    orderQuantity: 12,
    currentIncoterm: 'FOB',
    destinationPort: 'Hamburg Port, Germany',
    status: 'IN_PROGRESS',
    escrowStatus: 'NONE',
    lastUpdated: '15m ago',
    messages: [
      {
        id: 'msg-201',
        senderRole: 'BUYER',
        senderName: 'Dr. Henrik Weber',
        senderCompany: 'Bavaria Aerospace Components AG',
        content: 'Good morning Klaus. We are expanding our Munich turbine machining cell. For 12 units of the VMC-850-5AX model, we require Heidenhain TNC-640 controllers and Renishaw RMP60 touch probes.',
        timestamp: '09:00 AM'
      },
      {
        id: 'msg-202',
        senderRole: 'SUPPLIER',
        senderName: 'Klaus Fischer',
        senderCompany: 'KUKA Precision Engineering GmbH',
        content: 'Guten Tag Dr. Weber. We can supply the VMC-850-5AX with optical linear scales and Heidenhain controllers at $84,500/unit FOB Hamburg. Factory testing report by TÜV Rheinland is included.',
        timestamp: '09:42 AM',
        proposedPriceUsd: 84500,
        proposedIncoterm: 'FOB'
      },
      {
        id: 'msg-203',
        senderRole: 'BUYER',
        senderName: 'Dr. Henrik Weber',
        senderCompany: 'Bavaria Aerospace Components AG',
        content: 'Can you guarantee delivery of the first 4 units within 45 days of Trade Assurance & SWIFT MT103 / DLC confirmation?',
        timestamp: '10:05 AM'
      }
    ]
  },
  {
    id: 'thread-9903',
    rfqId: 'rfq-2026-903',
    productTitle: '100% Organic Aegean Denim Fabric (15,000 Meters)',
    buyerId: 'user-mode-paris',
    buyerName: 'Camille Laurent',
    buyerCompany: 'Atelier Mode Paris SARL',
    supplierId: 'comp-anatolian-textile',
    supplierName: 'Mehmet Demir (Global Trade Head)',
    supplierCompany: 'Anatolian Organic Yarns & Fabrics A.S.',
    currentPriceUsd: 3.95,
    orderQuantity: 15000,
    currentIncoterm: 'CIF',
    destinationPort: 'Antwerp Port, Belgium',
    status: 'IN_PROGRESS',
    escrowStatus: 'NONE',
    lastUpdated: '1h ago',
    messages: [
      {
        id: 'msg-301',
        senderRole: 'BUYER',
        senderName: 'Camille Laurent',
        senderCompany: 'Atelier Mode Paris SARL',
        content: 'Bonjour Mehmet, we received the 5-meter sample roll in Paris. The indigo color fastness and hand-feel are excellent. We are ready to place 15,000 meters.',
        timestamp: 'Yesterday 14:10'
      },
      {
        id: 'msg-302',
        senderRole: 'SUPPLIER',
        senderName: 'Mehmet Demir',
        senderCompany: 'Anatolian Organic Yarns & Fabrics A.S.',
        content: 'Wonderful news Camille! For 15,000m roll stock CIF Antwerp, our certified GOTS Organic denim is $3.95/meter. We can ship in a 20-foot container within 18 days.',
        timestamp: 'Yesterday 16:30',
        proposedPriceUsd: 3.95,
        proposedIncoterm: 'CIF'
      }
    ]
  },
  {
    id: 'thread-9904',
    rfqId: 'rfq-2026-904',
    productTitle: 'Semi-Slick Competition Racing Tyres 265/35R18 (800 Units)',
    buyerId: 'user-california-track',
    buyerName: 'Jason Miller',
    buyerCompany: 'TrackPro Racing Supply LLC (California)',
    supplierId: 'comp-apex-motorsport',
    supplierName: 'Sheng Li (Factory Director)',
    supplierCompany: 'Apex Motorsport Components',
    currentPriceUsd: 118,
    orderQuantity: 800,
    currentIncoterm: 'DDP',
    destinationPort: 'Long Beach Port, USA',
    status: 'AGREED',
    agreedPriceUsd: 118,
    agreedQuantity: 800,
    agreedIncoterm: 'DDP',
    escrowStatus: 'FUNDS_LOCKED',
    lastUpdated: 'Yesterday',
    messages: [
      {
        id: 'msg-401',
        senderRole: 'BUYER',
        senderName: 'Jason Miller',
        senderCompany: 'TrackPro Racing Supply LLC',
        content: 'Hi Sheng, our racers loved the 200TW compound on Laguna Seca tests. Need 800 units DDP Long Beach with custom sidewall branding.',
        timestamp: 'Aug 28 08:30'
      },
      {
        id: 'msg-402',
        senderRole: 'SUPPLIER',
        senderName: 'Sheng Li',
        senderCompany: 'Apex Motorsport Components',
        content: 'Hi Jason, custom laser mold tooling is complete. $118/unit DDP Long Beach with all import duties and warehouse delivery included. Proforma Invoice generated.',
        timestamp: 'Aug 28 11:15',
        proposedPriceUsd: 118,
        proposedIncoterm: 'DDP',
        attachment: {
          type: 'PROFORMA_INVOICE',
          title: 'Proforma Invoice PI-TH-9904-2026.pdf',
          valueSummary: 'Total: $94,400.00 USD | DDP Warehouse Delivered'
        }
      }
    ]
  }
];

const INITIAL_GLOBAL_OFFERS: GlobalNegotiationOffer[] = [
  {
    id: 'goffer-101',
    roomId: 'thread-9901',
    productTitle: 'Commercial 5.12kWh LiFePO4 Server Rack Batteries (500 Units)',
    supplierCompany: 'VoltCore Energy Systems Pvt. Ltd.',
    supplierContact: 'Arjun Mehta (Export Head)',
    supplierCountry: 'India',
    unitPriceUsd: 642,
    moqQuantity: 500,
    incoterm: 'CIF',
    originPort: 'Nhava Sheva Port, India',
    destinationPort: 'Gothenburg Port, Sweden',
    leadTimeDays: 24,
    notes: 'UN38.3 & IEC62619 certified Grade-A EVE cells. Includes 2% spare BMS boards and SGS pre-shipment audit.',
    submittedAt: '2h ago',
    createdAtMs: Date.now() - 2 * 60 * 60 * 1000
  },
  {
    id: 'goffer-102',
    roomId: 'thread-9901',
    productTitle: 'Commercial 5.12kWh LiFePO4 Server Rack Batteries (500 Units)',
    supplierCompany: 'ApexPower Energy Tech Co., Ltd.',
    supplierContact: 'Elena Zhao (Sales Director)',
    supplierCountry: 'China',
    unitPriceUsd: 670,
    moqQuantity: 500,
    incoterm: 'CIF',
    originPort: 'Shenzhen Yantian Port, China',
    destinationPort: 'Gothenburg Port, Sweden',
    leadTimeDays: 20,
    notes: 'Current room benchmark quote. Marine insurance included + 10 spare BMS boards.',
    submittedAt: '4h ago',
    createdAtMs: Date.now() - 4 * 60 * 60 * 1000
  },
  {
    id: 'goffer-103',
    roomId: 'thread-9902',
    productTitle: '5-Axis High Precision CNC Vertical Machining Center (12 Units)',
    supplierCompany: 'Taiwan Precision Machine Works',
    supplierContact: 'Lin Wei-Chen (Director)',
    supplierCountry: 'Taiwan',
    unitPriceUsd: 79800,
    moqQuantity: 12,
    incoterm: 'FOB',
    originPort: 'Taichung Port, Taiwan',
    destinationPort: 'Hamburg Port, Germany',
    leadTimeDays: 42,
    notes: 'Heidenhain TNC-640 + Renishaw RMP60 touch probe included. First 4 units ready within 42 days.',
    submittedAt: '3h ago',
    createdAtMs: Date.now() - 3 * 60 * 60 * 1000
  },
  {
    id: 'goffer-104',
    roomId: 'thread-9903',
    productTitle: '100% Organic Aegean Denim Fabric (15,000 Meters)',
    supplierCompany: 'Indigo Looms Textile Mills',
    supplierContact: 'Zeynep Kaya (Export Manager)',
    supplierCountry: 'Turkey',
    unitPriceUsd: 3.72,
    moqQuantity: 15000,
    incoterm: 'CIF',
    originPort: 'Izmir Port, Turkey',
    destinationPort: 'Antwerp Port, Belgium',
    leadTimeDays: 16,
    notes: 'GOTS & OEKO-TEX certified 13.5oz organic indigo twill. Express 20ft FCL dispatch.',
    submittedAt: '5h ago',
    createdAtMs: Date.now() - 5 * 60 * 60 * 1000
  },
  {
    id: 'goffer-105',
    roomId: 'thread-9904',
    productTitle: 'Semi-Slick Competition Racing Tyres 265/35R18 (800 Units)',
    supplierCompany: 'Pacific Grip Motorsport Mfg.',
    supplierContact: 'Kenji Sato (Global Sales)',
    supplierCountry: 'Thailand',
    unitPriceUsd: 111.5,
    moqQuantity: 800,
    incoterm: 'DDP',
    originPort: 'Laem Chabang Port, Thailand',
    destinationPort: 'Long Beach Port, USA',
    leadTimeDays: 22,
    notes: '200TW endurance compound with custom sidewall mold included and duty-paid delivery.',
    submittedAt: '6h ago',
    createdAtMs: Date.now() - 6 * 60 * 60 * 1000
  }
];

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const TradeNegotiationChat: React.FC<Props> = ({
  selectedCurrency,
  onInitiateEscrow,
  currentUser,
  onNavigate
}) => {
  const canViewBuyerDetails = isPaidMemberUser(currentUser);
  const isFreeMember = isFreeTierSupplierUser(currentUser);

  const [hubTab, setHubTab] = useState<'ROOMS' | 'GLOBAL_OFFERS'>('ROOMS');

  const [threads, setThreads] = useState<NegotiationThread[]>(() => {
    try {
      const saved = localStorage.getItem(THREADS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {
      console.warn('Failed to load saved negotiation threads:', e);
    }
    return INITIAL_NEGOTIATION_ROOMS;
  });

  const [globalOffers, setGlobalOffers] = useState<GlobalNegotiationOffer[]>(() => {
    try {
      const saved = localStorage.getItem(GLOBAL_OFFERS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {
      console.warn('Failed to load saved global offers:', e);
    }
    return INITIAL_GLOBAL_OFFERS;
  });

  const [activeThreadId, setActiveThreadId] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(THREADS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed[0]?.id) return parsed[0].id;
      }
    } catch {
      // ignore
    }
    return INITIAL_NEGOTIATION_ROOMS[0].id;
  });

  const [filterStatus, setFilterStatus] = useState<'ALL' | 'IN_PROGRESS' | 'AGREED' | 'FUNDS_LOCKED'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileView, setMobileView] = useState<'ROOMS' | 'CHAT'>('ROOMS');

  // Global offers filters
  const [offerRoomFilter, setOfferRoomFilter] = useState<string>('ALL');
  const [offerSortBy, setOfferSortBy] = useState<'LOWEST_PRICE' | 'FASTEST_LEAD' | 'NEWEST'>('LOWEST_PRICE');
  const [offerSearch, setOfferSearch] = useState('');

  // Active chat state
  const [replyText, setReplyText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [typingSender, setTypingSender] = useState('');
  const [lastDeliveredNotice, setLastDeliveredNotice] = useState<string | null>(null);
  const [quotaErrorNotice, setQuotaErrorNotice] = useState<string | null>(null);
  const [dailyQuota, setDailyQuota] = useState<SupplierDailyMessageQuota>(() =>
    getLocalFreeMemberMessageQuota(currentUser)
  );
  const isDailyMessageRestricted = Boolean(isFreeMember && dailyQuota?.isRestricted);

  useEffect(() => {
    if (!isFreeMember) return;
    let active = true;
    const syncQuota = () => {
      void fetchSupplierDailyMessageQuota({
        supplierId: currentUser?.id,
        supplierEmail: currentUser?.email,
        authToken: currentUser?.token,
        user: currentUser
      }).then(q => {
        if (active) setDailyQuota(q);
      });
    };
    syncQuota();
    window.addEventListener('tradeheaven_free_message_quota_updated', syncQuota);
    return () => {
      active = false;
      window.removeEventListener('tradeheaven_free_message_quota_updated', syncQuota);
    };
  }, [isFreeMember, currentUser]);

  // Persist threads & global offers
  useEffect(() => {
    try {
      localStorage.setItem(THREADS_STORAGE_KEY, JSON.stringify(threads));
    } catch (e) {
      console.warn('Failed to persist negotiation threads:', e);
    }
  }, [threads]);

  useEffect(() => {
    try {
      localStorage.setItem(GLOBAL_OFFERS_STORAGE_KEY, JSON.stringify(globalOffers));
    } catch (e) {
      console.warn('Failed to persist global offers:', e);
    }
  }, [globalOffers]);

  // Counter offer state
  const [isCounterOfferOpen, setIsCounterOfferOpen] = useState(false);
  const [counterPriceUsd, setCounterPriceUsd] = useState<number>(0);
  const [counterQuantity, setCounterQuantity] = useState<number>(0);
  const [counterIncoterm, setCounterIncoterm] = useState<Incoterm>('CIF');
  const [counterPort, setCounterPort] = useState('');
  const [counterNotes, setCounterNotes] = useState('');

  // Modals state
  const [selectedThreadForPi, setSelectedThreadForPi] = useState<NegotiationThread | null>(null);
  const [isNewRoomModalOpen, setIsNewRoomModalOpen] = useState(false);
  const [isGlobalOfferModalOpen, setIsGlobalOfferModalOpen] = useState(false);

  // New room form state
  const [newProductTitle, setNewProductTitle] = useState('');
  const [newSupplierCompany, setNewSupplierCompany] = useState('');
  const [newSupplierName, setNewSupplierName] = useState('');
  const [newQuantity, setNewQuantity] = useState(100);
  const [newPriceUsd, setNewPriceUsd] = useState(50);
  const [newIncoterm, setNewIncoterm] = useState<Incoterm>('CIF');
  const [newPort, setNewPort] = useState('Hamburg Port');
  const [newInitialMessage, setNewInitialMessage] = useState('');

  // Global offer submission form state
  const [offerRoomId, setOfferRoomId] = useState<string>(INITIAL_NEGOTIATION_ROOMS[0].id);
  const [offerProductTitle, setOfferProductTitle] = useState('');
  const [offerSupplierCompany, setOfferSupplierCompany] = useState(currentUser?.companyName || '');
  const [offerSupplierContact, setOfferSupplierContact] = useState(currentUser?.name || '');
  const [offerSupplierEmail, setOfferSupplierEmail] = useState(currentUser?.email || '');
  const [offerSupplierCountry, setOfferSupplierCountry] = useState('');
  const [offerUnitPriceUsd, setOfferUnitPriceUsd] = useState<string>('');
  const [offerMoqQty, setOfferMoqQty] = useState<string>('');
  const [offerIncoterm, setOfferIncoterm] = useState<Incoterm>('CIF');
  const [offerOriginPort, setOfferOriginPort] = useState('');
  const [offerDestinationPort, setOfferDestinationPort] = useState('');
  const [offerLeadTimeDays, setOfferLeadTimeDays] = useState<string>('21');
  const [offerNotes, setOfferNotes] = useState('');
  const [offerFormError, setOfferFormError] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const chatContainerRef = useRef<HTMLDivElement>(null);

  const activeThread = threads.find(t => t.id === activeThreadId) || threads[0] || INITIAL_NEGOTIATION_ROOMS[0];
  const curr = CURRENCY_RATES.find(c => c.code === selectedCurrency) || CURRENCY_RATES[0];

  const formatPrice = (usd: number) => {
    const converted = usd * curr.rateToUSD;
    return `${curr.symbol}${converted.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  // Pre-build buyer redaction terms across all threads so free/guest users never see leaked names/companies/contacts
  const buyerMaskPatterns = useMemo(() => {
    const fullTokens = new Set<string>();
    const firstNameTokens = new Set<string>();

    threads.forEach(t => {
      if (t.buyerCompany && t.buyerCompany.trim().length > 2) {
        fullTokens.add(t.buyerCompany.trim());
        const shortCompany = t.buyerCompany.replace(/\s*\([^)]*\)\s*/g, '').trim();
        if (shortCompany.length > 2) fullTokens.add(shortCompany);
      }
      if (t.buyerName && t.buyerName.trim().length > 2) {
        const cleanName = t.buyerName.trim();
        fullTokens.add(cleanName);
        const stripped = cleanName.replace(/^(Dr\.|Mr\.|Ms\.|Mrs\.)\s+/i, '').trim();
        if (stripped.length > 2) fullTokens.add(stripped);
        const parts = stripped.split(/\s+/);
        if (parts[0] && parts[0].length >= 4) firstNameTokens.add(parts[0]);
        if (parts[1] && parts[1].length >= 4) firstNameTokens.add(parts[1]);
      }
    });

    const sortedFull = Array.from(fullTokens).sort((a, b) => b.length - a.length);
    const sortedShort = Array.from(firstNameTokens).sort((a, b) => b.length - a.length);
    return { sortedFull, sortedShort };
  }, [threads]);

  const maskBuyerMentions = (text: string): string => {
    if (!text || canViewBuyerDetails) return text;
    let masked = text;
    // Mask emails & phone numbers
    masked = masked.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[Protected Email]');
    masked = masked.replace(/\+?\d[\d\s().-]{7,}\d/g, '[Protected Phone]');

    for (const token of buyerMaskPatterns.sortedFull) {
      masked = masked.replace(new RegExp(escapeRegExp(token), 'gi'), '[Protected Buyer]');
    }
    for (const shortToken of buyerMaskPatterns.sortedShort) {
      masked = masked.replace(new RegExp(`\\b${escapeRegExp(shortToken)}\\b`, 'gi'), '[Buyer]');
    }
    return masked;
  };

  const handleUnlockClick = () => {
    if (!currentUser) {
      window.dispatchEvent(new CustomEvent('tradeheaven_open_login'));
    } else if (onNavigate) {
      onNavigate('PREMIUM_MEMBERSHIP');
    } else {
      window.dispatchEvent(new CustomEvent('tradeheaven_navigate', { detail: 'PREMIUM_MEMBERSHIP' }));
    }
  };

  const renderBuyerDetail = (value: string, compact = false) => {
    if (canViewBuyerDetails) return <span>{value}</span>;
    return (
      <span
        className={`inline-flex items-center gap-1 align-middle max-w-full ${compact ? 'text-[10px]' : ''}`}
        title="Upgrade to a paid membership to unlock verified buyer details"
      >
        <span className="blur-[5px] select-none pointer-events-none opacity-80 truncate">
          {value || 'Protected Buyer Entity'}
        </span>
        <Lock className="w-3 h-3 text-amber-500 shrink-0" />
      </span>
    );
  };

  // Sync counter-offer form defaults when active thread changes
  useEffect(() => {
    if (activeThread) {
      setCounterPriceUsd(activeThread.currentPriceUsd || 100);
      setCounterQuantity(activeThread.orderQuantity || 100);
      setCounterIncoterm(activeThread.currentIncoterm || 'CIF');
      setCounterPort(activeThread.destinationPort || '');
      setCounterNotes('');
    }
  }, [activeThreadId, activeThread]);

  // Keep supplier defaults synced when user logs in
  useEffect(() => {
    if (currentUser?.companyName && !offerSupplierCompany) setOfferSupplierCompany(currentUser.companyName);
    if (currentUser?.name && !offerSupplierContact) setOfferSupplierContact(currentUser.name);
    if (currentUser?.email && !offerSupplierEmail) setOfferSupplierEmail(currentUser.email);
  }, [currentUser]);

  // Auto-scroll chat on new message
  useEffect(() => {
    if (hubTab === 'ROOMS') {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [activeThread?.messages?.length, isTyping, hubTab]);

  // Open Global Offer modal pre-filled from a specific room
  const openGlobalOfferModal = (room?: NegotiationThread, beatPrice?: number) => {
    const targetRoom = room || activeThread;
    setOfferFormError(null);
    if (targetRoom) {
      setOfferRoomId(targetRoom.id);
      setOfferProductTitle(targetRoom.productTitle);
      setOfferMoqQty(String(targetRoom.agreedQuantity || targetRoom.orderQuantity || 100));
      setOfferIncoterm(targetRoom.agreedIncoterm || targetRoom.currentIncoterm || 'CIF');
      setOfferDestinationPort(targetRoom.destinationPort || '');
      const basePrice = beatPrice ?? targetRoom.agreedPriceUsd ?? targetRoom.currentPriceUsd ?? 0;
      const suggestedPrice = basePrice > 0 ? Math.max(0.01, Number((basePrice * 0.96).toFixed(2))) : '';
      setOfferUnitPriceUsd(suggestedPrice ? String(suggestedPrice) : '');
    } else {
      setOfferRoomId('GENERAL');
      setOfferProductTitle('');
      setOfferMoqQty('100');
      setOfferUnitPriceUsd('');
      setOfferDestinationPort('');
    }
    setOfferNotes('');
    setIsGlobalOfferModalOpen(true);
  };

  // Compute lowest price per roomId
  const lowestPriceByRoom = useMemo(() => {
    const map: Record<string, number> = {};
    globalOffers.forEach(o => {
      if (!map[o.roomId] || o.unitPriceUsd < map[o.roomId]) {
        map[o.roomId] = o.unitPriceUsd;
      }
    });
    return map;
  }, [globalOffers]);

  const activeRoomOffers = useMemo(
    () =>
      globalOffers
        .filter(o => o.roomId === activeThread?.id)
        .sort((a, b) => a.unitPriceUsd - b.unitPriceUsd),
    [globalOffers, activeThread?.id]
  );

  // Filtered & sorted global offers
  const filteredGlobalOffers = useMemo(() => {
    const q = offerSearch.trim().toLowerCase();
    return globalOffers
      .filter(o => {
        if (offerRoomFilter !== 'ALL' && o.roomId !== offerRoomFilter) return false;
        if (!q) return true;
        return (
          o.productTitle.toLowerCase().includes(q) ||
          o.supplierCompany.toLowerCase().includes(q) ||
          o.supplierCountry.toLowerCase().includes(q) ||
          o.destinationPort.toLowerCase().includes(q) ||
          o.originPort.toLowerCase().includes(q) ||
          o.roomId.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (offerSortBy === 'LOWEST_PRICE') return a.unitPriceUsd - b.unitPriceUsd;
        if (offerSortBy === 'FASTEST_LEAD') return a.leadTimeDays - b.leadTimeDays;
        return b.createdAtMs - a.createdAtMs;
      });
  }, [globalOffers, offerRoomFilter, offerSearch, offerSortBy]);

  // Filter rooms (never let free/guest users probe hidden buyer names via search)
  const filteredThreads = threads.filter(thread => {
    const matchesStatus =
      filterStatus === 'ALL'
        ? true
        : filterStatus === 'FUNDS_LOCKED'
        ? thread.escrowStatus === 'FUNDS_LOCKED'
        : thread.status === filterStatus;

    const q = searchQuery.toLowerCase();
    const matchesSearch =
      !q ||
      thread.productTitle.toLowerCase().includes(q) ||
      (thread.supplierCompany || '').toLowerCase().includes(q) ||
      (canViewBuyerDetails && (thread.buyerCompany || '').toLowerCase().includes(q)) ||
      (canViewBuyerDetails && (thread.buyerName || '').toLowerCase().includes(q)) ||
      thread.id.toLowerCase().includes(q) ||
      (thread.destinationPort || '').toLowerCase().includes(q);

    return matchesStatus && matchesSearch;
  });

  const handleSelectRoom = (threadId: string) => {
    setActiveThreadId(threadId);
    setHubTab('ROOMS');
    setMobileView('CHAT');
  };

  // Handle sending a direct room message
  const handleSendMessage = async (e?: React.FormEvent, customText?: string) => {
    if (e) e.preventDefault();
    const text = (customText || replyText).trim();
    if (!text) return;

    setQuotaErrorNotice(null);
    if (isDailyMessageRestricted) {
      setQuotaErrorNotice(
        `Daily limit reached: Free tier members can send 1 direct buyer message per day (${dailyQuota.sentToday}/${dailyQuota.dailyLimit || 1} used). You can still post unlimited Global Best-Price Offers.`
      );
      return;
    }

    if (isFreeMember) {
      const qRes = await recordServerDailyMessageSend({
        supplierId: currentUser?.id,
        supplierEmail: currentUser?.email,
        targetId: activeThread.id,
        targetType: 'inquiry',
        authToken: currentUser?.token,
        user: currentUser
      });
      setDailyQuota(qRes.quota);
      if (!qRes.allowed) {
        setQuotaErrorNotice(
          qRes.message || 'Daily limit reached: Free tier members can send 1 direct buyer message per day.'
        );
        return;
      }
    }

    const senderName = currentUser?.name || 'Supplier Representative';
    const senderCompany = currentUser?.companyName || 'Global Supplier Member';

    const newMsg: NegotiationMessage = {
      id: `msg-${Date.now()}`,
      senderRole: 'SUPPLIER',
      senderName,
      senderCompany,
      content: text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setThreads(prev =>
      prev.map(t =>
        t.id === activeThread.id
          ? {
              ...t,
              lastUpdated: 'Just now',
              messages: [...t.messages, newMsg]
            }
          : t
      )
    );
    setReplyText('');
    setLastDeliveredNotice(`Message delivered in Room #${activeThread.id} & archived in the Trade Assurance audit log.`);

    bigrockApi
      .submitInquiry({
        name: senderName,
        email: currentUser?.email || 'trader@tradeheaven.net',
        phone: currentUser?.phone || 'N/A',
        company: senderCompany,
        subject: `Negotiation Room #${activeThread.id} - ${activeThread.productTitle}`,
        message: text,
        product: activeThread.productTitle,
        status: 'pending'
      })
      .catch(err => console.log('[Negotiation] Synced locally and queued for remote gateway', err));

    simulateSupplierResponse(activeThread.id, text, activeThread.supplierName || 'Export Desk', activeThread.supplierCompany || 'Verified Manufacturer');
  };

  // Handle formal counter-offer
  const handleProposeCounterOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!counterPriceUsd || counterPriceUsd <= 0) return;

    setQuotaErrorNotice(null);
    if (isDailyMessageRestricted) {
      setQuotaErrorNotice(
        `Daily limit reached: Free tier members can send 1 direct message per day (${dailyQuota.sentToday}/${dailyQuota.dailyLimit || 1} used). Use "Post Global Offer" to submit your best price anytime.`
      );
      return;
    }

    if (isFreeMember) {
      const qRes = await recordServerDailyMessageSend({
        supplierId: currentUser?.id,
        supplierEmail: currentUser?.email,
        targetId: activeThread.id,
        targetType: 'inquiry',
        authToken: currentUser?.token,
        user: currentUser
      });
      setDailyQuota(qRes.quota);
      if (!qRes.allowed) {
        setQuotaErrorNotice(
          qRes.message || 'Daily limit reached: Free tier members can send 1 direct message per day.'
        );
        return;
      }
    }

    const senderName = currentUser?.name || 'Verified Trader';
    const senderCompany = currentUser?.companyName || 'Global Trade Member';
    const effectiveQty = counterQuantity || activeThread.orderQuantity || 100;
    const totalProposalUsd = counterPriceUsd * effectiveQty;

    const counterMsg: NegotiationMessage = {
      id: `msg-${Date.now()}`,
      senderRole: 'SUPPLIER',
      senderName,
      senderCompany,
      content:
        counterNotes ||
        `Formal counter-offer submitted for ${effectiveQty.toLocaleString()} units at $${counterPriceUsd.toFixed(2)} USD/unit (${counterIncoterm} ${counterPort}).`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      proposedPriceUsd: counterPriceUsd,
      proposedIncoterm: counterIncoterm,
      attachment: {
        type: 'COUNTER_OFFER',
        title: `Counter-Offer: $${counterPriceUsd.toFixed(2)} / Unit (${counterIncoterm})`,
        valueSummary: `Proposed Total: $${totalProposalUsd.toLocaleString()} USD | Dest: ${counterPort || activeThread.destinationPort}`
      }
    };

    setThreads(prev =>
      prev.map(t =>
        t.id === activeThread.id
          ? {
              ...t,
              currentPriceUsd: counterPriceUsd,
              orderQuantity: effectiveQty,
              currentIncoterm: counterIncoterm,
              destinationPort: counterPort || t.destinationPort,
              lastUpdated: 'Just now',
              messages: [...t.messages, counterMsg]
            }
          : t
      )
    );

    setIsCounterOfferOpen(false);
    setReplyText('');
    setLastDeliveredNotice(`Counter-offer dispatched in Room #${activeThread.id}.`);

    bigrockApi
      .submitInquiry({
        name: senderName,
        email: currentUser?.email || 'trader@tradeheaven.net',
        phone: currentUser?.phone || 'N/A',
        company: senderCompany,
        subject: `Counter-Offer: Room #${activeThread.id} - $${counterPriceUsd}/unit`,
        message: counterNotes || `Proposed $${counterPriceUsd} USD (${counterIncoterm}) for ${effectiveQty} units. Total: $${totalProposalUsd}`,
        product: activeThread.productTitle,
        status: 'pending'
      })
      .catch(err => console.log('[Negotiation] Counter-offer synced', err));

    simulateSupplierCounterResponse(activeThread.id, counterPriceUsd, counterIncoterm);
  };

  // Handle Global Best-Price Offer submission (OPEN TO ALL USERS)
  const handleSubmitGlobalOffer = (e: React.FormEvent) => {
    e.preventDefault();
    setOfferFormError(null);

    const priceNum = parseFloat(offerUnitPriceUsd);
    const qtyNum = parseInt(offerMoqQty, 10);
    const leadNum = parseInt(offerLeadTimeDays, 10) || 21;

    if (!offerProductTitle.trim()) {
      setOfferFormError('Please enter the product or requirement title.');
      return;
    }
    if (!offerSupplierCompany.trim()) {
      setOfferFormError('Please enter your company or supplier name.');
      return;
    }
    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      setOfferFormError('Please enter a valid best unit price in USD.');
      return;
    }
    if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
      setOfferFormError('Please enter a valid quantity / MOQ.');
      return;
    }

    const newOffer: GlobalNegotiationOffer = {
      id: `goffer-${Date.now()}`,
      roomId: offerRoomId || 'GENERAL',
      productTitle: offerProductTitle.trim(),
      supplierCompany: offerSupplierCompany.trim(),
      supplierContact: offerSupplierContact.trim() || 'Export Desk',
      supplierEmail: offerSupplierEmail.trim() || undefined,
      supplierCountry: offerSupplierCountry.trim() || 'Global',
      unitPriceUsd: priceNum,
      moqQuantity: qtyNum,
      incoterm: offerIncoterm,
      originPort: offerOriginPort.trim() || 'Origin Port TBA',
      destinationPort: offerDestinationPort.trim() || 'Buyer Destination Port',
      leadTimeDays: Math.max(1, leadNum),
      notes: offerNotes.trim() || 'Competitive best-price offer open for Trade Assurance inspection & direct settlement.',
      submittedAt: 'Just now',
      createdAtMs: Date.now()
    };

    setGlobalOffers(prev => [newOffer, ...prev]);

    // If linked to an existing negotiation room, post a visible competitive quote message inside the room
    const linkedRoom = threads.find(t => t.id === newOffer.roomId);
    if (linkedRoom) {
      const offerMsg: NegotiationMessage = {
        id: `msg-go-${Date.now()}`,
        senderRole: 'SUPPLIER',
        senderName: newOffer.supplierContact,
        senderCompany: newOffer.supplierCompany,
        content: `Global Best-Price Offer posted from ${newOffer.supplierCountry}: ${newOffer.moqQuantity.toLocaleString()} units at $${newOffer.unitPriceUsd.toFixed(2)}/unit (${newOffer.incoterm} ${newOffer.destinationPort}), lead time ${newOffer.leadTimeDays} days. ${newOffer.notes}`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        proposedPriceUsd: newOffer.unitPriceUsd,
        proposedIncoterm: newOffer.incoterm,
        attachment: {
          type: 'COUNTER_OFFER',
          title: `Global Offer: $${newOffer.unitPriceUsd.toFixed(2)} / Unit (${newOffer.incoterm})`,
          valueSummary: `Total Est.: $${(newOffer.unitPriceUsd * newOffer.moqQuantity).toLocaleString()} USD | Origin: ${newOffer.originPort}`
        }
      };

      setThreads(prev =>
        prev.map(t =>
          t.id === linkedRoom.id
            ? {
                ...t,
                lastUpdated: 'Just now',
                messages: [...t.messages, offerMsg]
              }
            : t
        )
      );
      setActiveThreadId(linkedRoom.id);
    }

    bigrockApi
      .submitInquiry({
        name: newOffer.supplierContact,
        email: newOffer.supplierEmail || 'supplier-offer@tradeheaven.net',
        phone: currentUser?.phone || 'N/A',
        company: newOffer.supplierCompany,
        subject: `Global Best-Price Offer (${newOffer.roomId}) - ${newOffer.productTitle}`,
        message: `Unit Price: $${newOffer.unitPriceUsd}/unit | Qty: ${newOffer.moqQuantity} | ${newOffer.incoterm} ${newOffer.destinationPort} | Lead: ${newOffer.leadTimeDays} days | Notes: ${newOffer.notes}`,
        product: newOffer.productTitle,
        status: 'pending'
      })
      .catch(err => console.log('[GlobalOffer] Saved locally and queued for sync', err));

    setIsGlobalOfferModalOpen(false);
    setHubTab('GLOBAL_OFFERS');
    setOfferRoomFilter(newOffer.roomId !== 'GENERAL' ? newOffer.roomId : 'ALL');
    setOfferSortBy('LOWEST_PRICE');
    setLastDeliveredNotice(`Global best-price offer published at $${newOffer.unitPriceUsd.toFixed(2)}/unit (${newOffer.incoterm}).`);
  };

  // Simulated intelligent auto-response in demo room
  const simulateSupplierResponse = (threadId: string, text: string, supName: string, supCompany: string) => {
    setIsTyping(true);
    setTypingSender(supName);

    setTimeout(() => {
      let replyContent = `Thank you for your message regarding "${text.slice(0, 40)}${text.length > 40 ? '...' : ''}". Our trade desk is reviewing your specs and logistics schedule.`;

      const lower = text.toLowerCase();
      if (lower.includes('discount') || lower.includes('price') || lower.includes('cheaper')) {
        replyContent = 'We appreciate your volume request. For confirmed orders above MOQ, we can offer optimized tiered pricing with Verification-Backed Trade Assurance included.';
      } else if (lower.includes('cif') || lower.includes('fob') || lower.includes('shipping') || lower.includes('port')) {
        replyContent = 'Confirmed. We coordinate with Maersk, MSC, and COSCO for ocean container freight with full marine insurance coverage to your destination port.';
      } else if (lower.includes('lead time') || lower.includes('production') || lower.includes('days') || lower.includes('delivery')) {
        replyContent = 'Estimated production cycle is 20–25 business days upon confirmation of the 30% SWIFT MT103 / Documentary Letter of Credit.';
      } else if (lower.includes('certificate') || lower.includes('test') || lower.includes('inspection') || lower.includes('sgs')) {
        replyContent = 'ISO 9001, CE, and Mill Test Certificates (MTC) are provided alongside third-party pre-shipment inspection by SGS / Intertek / TÜV.';
      } else if (lower.includes('lock') || lower.includes('agree') || lower.includes('proforma') || lower.includes('escrow')) {
        replyContent = 'Confirmed! Please review the updated Proforma Invoice and proceed with bank-to-bank SWIFT MT103 / DLC settlement under Trade Assurance verification.';
      }

      const supMsg: NegotiationMessage = {
        id: `msg-sup-${Date.now()}`,
        senderRole: 'SUPPLIER',
        senderName: supName,
        senderCompany: supCompany,
        content: replyContent,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };

      setThreads(prev =>
        prev.map(t =>
          t.id === threadId
            ? {
                ...t,
                lastUpdated: 'Just now',
                messages: [...t.messages, supMsg]
              }
            : t
        )
      );

      setIsTyping(false);
    }, 1200);
  };

  const simulateSupplierCounterResponse = (threadId: string, proposedPrice: number, proposedIncoterm: Incoterm) => {
    setIsTyping(true);
    setTypingSender(activeThread.supplierName || 'Export Desk');

    setTimeout(() => {
      const piRef = `PI-TH-${Date.now().toString().slice(-4)}-2026`;
      const supMsg: NegotiationMessage = {
        id: `msg-sup-${Date.now()}`,
        senderRole: 'SUPPLIER',
        senderName: activeThread.supplierName || 'Export Desk',
        senderCompany: activeThread.supplierCompany || 'Verified Manufacturer',
        content: `Proposal received at $${proposedPrice.toFixed(2)} / unit (${proposedIncoterm}). Preliminary terms have been logged and draft Proforma Invoice ${piRef} is ready for review.`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        attachment: {
          type: 'PROFORMA_INVOICE',
          title: `Proforma Invoice ${piRef}.pdf`,
          valueSummary: `Draft Locked: $${proposedPrice.toFixed(2)}/Unit (${proposedIncoterm}) | Trade Assurance Enabled`
        }
      };

      setThreads(prev =>
        prev.map(t =>
          t.id === threadId
            ? {
                ...t,
                status: 'AGREED',
                agreedPriceUsd: proposedPrice,
                agreedIncoterm: proposedIncoterm,
                agreedQuantity: t.orderQuantity,
                lastUpdated: 'Just now',
                messages: [...t.messages, supMsg]
              }
            : t
        )
      );

      setIsTyping(false);
    }, 1500);
  };

  const handleAcceptTermsDirectly = () => {
    const agreedPrice = activeThread.currentPriceUsd || 100;
    const agreedQty = activeThread.orderQuantity || 100;
    const agreedInc = activeThread.currentIncoterm || 'CIF';
    const piRef = `PI-TH-${activeThread.id.slice(-4)}-2026`;

    const supMsg: NegotiationMessage = {
      id: `msg-sup-${Date.now()}`,
      senderRole: 'SUPPLIER',
      senderName: activeThread.supplierName || 'Export Desk',
      senderCompany: activeThread.supplierCompany || 'Verified Manufacturer',
      content: `Commercial terms accepted. Draft Proforma Invoice ${piRef} has been generated with Trade Assurance documentation ready for bank-to-bank settlement.`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      attachment: {
        type: 'PROFORMA_INVOICE',
        title: `Proforma Invoice ${piRef}.pdf`,
        valueSummary: `Agreed: ${formatPrice(agreedPrice * agreedQty)} (${agreedQty} Units @ ${formatPrice(agreedPrice)} ${agreedInc})`
      }
    };

    setThreads(prev =>
      prev.map(t =>
        t.id === activeThread.id
          ? {
              ...t,
              status: 'AGREED',
              agreedPriceUsd: agreedPrice,
              agreedQuantity: agreedQty,
              agreedIncoterm: agreedInc,
              lastUpdated: 'Just now',
              messages: [...t.messages, supMsg]
            }
          : t
      )
    );
  };

  const handleCreateNewRoom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProductTitle.trim()) return;

    const newId = `thread-${Date.now().toString().slice(-4)}`;
    const newRoom: NegotiationThread = {
      id: newId,
      productTitle: newProductTitle.trim(),
      buyerCompany: currentUser?.companyName || 'Verified Procurement Member',
      buyerName: currentUser?.name || 'Procurement Director',
      supplierCompany: newSupplierCompany.trim() || 'Open to All Verified Suppliers',
      supplierName: newSupplierName.trim() || 'Export Sales Director',
      currentPriceUsd: newPriceUsd || 100,
      orderQuantity: newQuantity || 100,
      currentIncoterm: newIncoterm || 'CIF',
      destinationPort: newPort || 'Hamburg Port',
      status: 'IN_PROGRESS',
      escrowStatus: 'NONE',
      lastUpdated: 'Just now',
      messages: [
        {
          id: `msg-init-${Date.now()}`,
          senderRole: 'BUYER',
          senderName: currentUser?.name || 'Procurement Director',
          senderCompany: currentUser?.companyName || 'Verified Procurement Member',
          content:
            newInitialMessage.trim() ||
            `Open requirement posted for ${newQuantity.toLocaleString()} units of ${newProductTitle} at target rate $${newPriceUsd}/unit (${newIncoterm} ${newPort}). Global suppliers welcome to submit their best price.`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          proposedPriceUsd: newPriceUsd,
          proposedIncoterm: newIncoterm
        }
      ]
    };

    setThreads([newRoom, ...threads]);
    setActiveThreadId(newId);
    setIsNewRoomModalOpen(false);
    setHubTab('ROOMS');
    setMobileView('CHAT');

    setNewProductTitle('');
    setNewSupplierCompany('');
    setNewSupplierName('');
    setNewInitialMessage('');
  };

  const quickActions = [
    { label: '5% Volume Discount', text: 'Can you offer a 5% volume discount if we increase the order volume to 2x capacity?' },
    { label: 'Confirm CIF Terms', text: 'Please confirm CIF shipping terms with marine insurance to the destination port.' },
    { label: 'Request MTC / SGS', text: 'Please share the Mill Test Certificate (MTC) and SGS/Intertek inspection report.' },
    { label: 'Lead Time Check', text: 'What is the confirmed production lead time upon SWIFT MT103 / DLC opening?' },
    { label: 'Proforma & Settlement', text: 'Please issue the final Proforma Invoice so we can proceed with Trade Assurance verification and bank-to-bank settlement.' }
  ];

  const activeTotalUnits = activeThread.agreedQuantity || activeThread.orderQuantity || 100;
  const activeUnitPrice = activeThread.agreedPriceUsd || activeThread.currentPriceUsd || 100;
  const activeIncotermLabel = activeThread.agreedIncoterm || activeThread.currentIncoterm || 'CIF';
  const lowestGlobalOfferForRoom = activeRoomOffers[0];

  return (
    <div
      id="negotiation-room-hub"
      className="w-full max-w-full min-w-0 overflow-x-hidden pb-24 md:pb-8 space-y-5 animate-fadeIn text-slate-900"
    >
      {/* Top Banner & Control Bar */}
      <div className="w-full min-w-0 bg-white border border-slate-200 rounded-2xl sm:rounded-3xl p-4 sm:p-6 lg:p-7 shadow-sm">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 sm:gap-5 min-w-0">
          <div className="space-y-2 min-w-0 flex-1">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-[11px] sm:text-xs font-bold border border-blue-200 max-w-full">
              <Globe className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Open Global Negotiation Room &amp; Best-Price Offer Desk</span>
            </div>
            <h1 className="text-xl sm:text-2xl lg:text-3xl font-black text-slate-900 tracking-tight break-words">
              Trade Negotiation Hub &amp; Global Best-Price Offers
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 max-w-3xl font-normal leading-relaxed">
              Accessible to all buyers and suppliers worldwide. Any supplier can post a competitive best-price offer on active requirements, negotiate Incoterms (FOB/CIF/DDP), and generate Proforma Invoices. Buyer identities and contact details remain blurred for free accounts and guests.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2 shrink-0 w-full xl:w-auto">
            <button
              type="button"
              onClick={() => openGlobalOfferModal()}
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-sm cursor-pointer"
            >
              <TrendingDown className="w-4 h-4 shrink-0" />
              <span>Post Global Offer</span>
            </button>

            <button
              type="button"
              onClick={() => setIsNewRoomModalOpen(true)}
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-sm cursor-pointer"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>New Negotiation Room</span>
            </button>

            <a
              href={`${OFFICIAL_WHATSAPP_DATA.url}&text=${encodeURIComponent(`Hello Trade Heaven Mediation Desk, I need assistance with Negotiation Room #${activeThread.id} for ${activeThread.productTitle}`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-[#25D366] hover:bg-[#20bd5a] text-white font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-sm"
            >
              <MessageCircle className="w-4 h-4 shrink-0" />
              <span>WhatsApp Desk</span>
            </a>
          </div>
        </div>

        {/* Free/Guest Buyer Privacy Lock Banner */}
        {!canViewBuyerDetails && (
          <div className="mt-4 p-3 sm:p-3.5 rounded-2xl bg-amber-50 border border-amber-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="p-1.5 rounded-lg bg-amber-100 text-amber-800 shrink-0 mt-0.5">
                <Lock className="w-4 h-4" />
              </div>
              <div className="min-w-0 space-y-0.5">
                <div className="text-xs font-black text-amber-950">
                  Buyer Details Are Blurred for Free &amp; Guest Users
                </div>
                <p className="text-[11px] text-amber-900 leading-relaxed">
                  You can freely browse all rooms and post global best-price offers to win deals. Buyer names, company names, and direct contact info are blurred until you upgrade to a paid plan.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {!currentUser && (
                <button
                  type="button"
                  onClick={() => window.dispatchEvent(new CustomEvent('tradeheaven_open_login'))}
                  className="px-3 py-2 rounded-xl bg-white hover:bg-amber-100 text-amber-950 border border-amber-300 text-[11px] font-bold cursor-pointer"
                >
                  Sign In
                </button>
              )}
              <button
                type="button"
                onClick={handleUnlockClick}
                className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-300 text-[11px] font-black flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <Unlock className="w-3.5 h-3.5" />
                <span>Upgrade to Unlock Buyers</span>
              </button>
            </div>
          </div>
        )}

        {/* Primary View Mode Tabs + Room Filters */}
        <div className="mt-5 pt-4 border-t border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3 min-w-0">
          <div className="grid grid-cols-2 sm:inline-flex items-center gap-1.5 bg-slate-100 p-1 rounded-2xl w-full lg:w-auto">
            <button
              type="button"
              onClick={() => setHubTab('ROOMS')}
              className={`px-3 sm:px-4 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                hubTab === 'ROOMS'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Rooms ({threads.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setHubTab('GLOBAL_OFFERS')}
              className={`px-3 sm:px-4 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                hubTab === 'GLOBAL_OFFERS'
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Award className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Global Offers ({globalOffers.length})</span>
            </button>
          </div>

          {hubTab === 'ROOMS' ? (
            <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2.5 w-full lg:w-auto min-w-0">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 min-w-0">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider shrink-0 flex items-center gap-1">
                  <Filter className="w-3 h-3" />
                </span>
                {[
                  { key: 'ALL', label: `All (${threads.length})` },
                  { key: 'IN_PROGRESS', label: `Active (${threads.filter(t => t.status === 'IN_PROGRESS').length})` },
                  { key: 'AGREED', label: `Agreed / P/I (${threads.filter(t => t.status === 'AGREED').length})` },
                  { key: 'FUNDS_LOCKED', label: `Assurance (${threads.filter(t => t.escrowStatus === 'FUNDS_LOCKED').length})` }
                ].map(tab => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setFilterStatus(tab.key as any)}
                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold whitespace-nowrap transition-all cursor-pointer shrink-0 ${
                      filterStatus === tab.key
                        ? 'bg-slate-900 text-white shadow-xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="relative w-full md:w-64 shrink-0">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder={canViewBuyerDetails ? 'Search product, buyer, room...' : 'Search product, port, room...'}
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-8 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-blue-500 focus:bg-white"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full lg:w-auto min-w-0">
              <div className="relative w-full sm:w-56">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search product, supplier, port..."
                  value={offerSearch}
                  onChange={e => setOfferSearch(e.target.value)}
                  className="w-full pl-9 pr-8 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-emerald-500 focus:bg-white"
                />
                {offerSearch && (
                  <button
                    type="button"
                    onClick={() => setOfferSearch('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <select
                value={offerRoomFilter}
                onChange={e => setOfferRoomFilter(e.target.value)}
                className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:border-emerald-500 cursor-pointer"
              >
                <option value="ALL">All Requirements</option>
                {threads.map(t => (
                  <option key={t.id} value={t.id}>
                    #{t.id} — {t.productTitle.slice(0, 34)}...
                  </option>
                ))}
                <option value="GENERAL">Open Market Offers</option>
              </select>

              <select
                value={offerSortBy}
                onChange={e => setOfferSortBy(e.target.value as any)}
                className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:border-emerald-500 cursor-pointer"
              >
                <option value="LOWEST_PRICE">Sort: Lowest Unit Price</option>
                <option value="FASTEST_LEAD">Sort: Fastest Lead Time</option>
                <option value="NEWEST">Sort: Newest Offers</option>
              </select>
            </div>
          )}
        </div>
      </div>

      {/* Feedback Banner (Global) */}
      {lastDeliveredNotice && (
        <div className="px-4 py-2.5 bg-emerald-50 border border-emerald-200 rounded-2xl text-xs text-emerald-900 font-semibold flex items-center justify-between gap-3">
          <span className="flex items-center gap-2 min-w-0 break-words">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="min-w-0">{lastDeliveredNotice}</span>
          </span>
          <button
            type="button"
            onClick={() => setLastDeliveredNotice(null)}
            className="text-emerald-700 hover:text-emerald-950 p-1 shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* TAB 1: NEGOTIATION ROOMS SPLIT VIEW */}
      {hubTab === 'ROOMS' && (
        <div className="w-full min-w-0 grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start">
          {/* Left Column: Rooms Directory */}
          <div className={`lg:col-span-4 min-w-0 w-full space-y-3 ${mobileView === 'CHAT' ? 'hidden lg:block' : 'block'}`}>
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                Active Rooms ({filteredThreads.length})
              </span>
              <span className="text-[11px] text-emerald-700 font-bold flex items-center gap-1 shrink-0">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                Open Desk
              </span>
            </div>

            <div className="space-y-3 lg:max-h-[760px] lg:overflow-y-auto lg:pr-1">
              {filteredThreads.length === 0 ? (
                <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-6 text-center text-slate-500 space-y-2">
                  <AlertCircle className="w-8 h-8 mx-auto text-slate-400" />
                  <p className="text-xs font-bold text-slate-700">No negotiation rooms found</p>
                  <p className="text-[11px] text-slate-500">Try adjusting your filter or search criteria.</p>
                  <button
                    type="button"
                    onClick={() => {
                      setFilterStatus('ALL');
                      setSearchQuery('');
                    }}
                    className="mt-1 text-xs text-blue-600 font-bold underline cursor-pointer"
                  >
                    Reset Filters
                  </button>
                </div>
              ) : (
                filteredThreads.map(thread => {
                  const isSelected = thread.id === activeThread?.id;
                  const msgs = thread?.messages || [];
                  const lastMessage = msgs[msgs.length - 1];
                  const qty = thread.agreedQuantity || thread.orderQuantity || 100;
                  const unitPrice = thread.agreedPriceUsd || thread.currentPriceUsd || 100;
                  const totalValueUsd = unitPrice * qty;
                  const bestGlobalOffer = lowestPriceByRoom[thread.id];
                  const roomOfferCount = globalOffers.filter(o => o.roomId === thread.id).length;

                  return (
                    <div
                      key={thread.id}
                      onClick={() => handleSelectRoom(thread.id)}
                      className={`w-full min-w-0 p-3.5 sm:p-4 rounded-2xl border transition-all cursor-pointer group ${
                        isSelected
                          ? 'bg-blue-50/90 border-blue-500 shadow-md ring-2 ring-blue-500/15'
                          : 'bg-white border-slate-200 hover:border-blue-300 hover:shadow-xs'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5 min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                          <span
                            className={`text-[9px] font-black uppercase px-2 py-0.5 rounded border ${
                              thread.status === 'AGREED'
                                ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                                : 'bg-amber-100 text-amber-900 border-amber-300'
                            }`}
                          >
                            {thread.status === 'AGREED' ? 'Terms Agreed' : 'Negotiating'}
                          </span>

                          {thread.escrowStatus === 'FUNDS_LOCKED' && (
                            <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-blue-100 text-blue-900 border border-blue-300 flex items-center gap-0.5">
                              <ShieldCheck className="w-2.5 h-2.5" /> Assurance
                            </span>
                          )}

                          <span className="text-[10px] font-mono font-bold text-slate-500">
                            {thread.agreedIncoterm || thread.currentIncoterm || 'CIF'}
                          </span>
                        </div>
                        <span className="text-[10px] text-slate-400 font-mono shrink-0">
                          {thread.lastUpdated || 'Active'}
                        </span>
                      </div>

                      <h4 className="font-bold text-xs sm:text-sm text-slate-900 line-clamp-2 group-hover:text-blue-600 transition-colors break-words">
                        {thread.productTitle}
                      </h4>

                      {/* Buyer info (strictly blurred for free/guest users) */}
                      <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-slate-600 min-w-0">
                        <div className="flex items-center gap-1 min-w-0 flex-1">
                          <Building className="w-3 h-3 text-slate-400 shrink-0" />
                          <span className="font-semibold text-slate-500 shrink-0">Buyer:</span>
                          <span className="min-w-0 truncate">
                            {renderBuyerDetail(thread.buyerCompany, true)}
                          </span>
                        </div>
                        <div className="font-mono font-bold text-slate-900 text-right shrink-0">
                          {formatPrice(totalValueUsd)}
                        </div>
                      </div>

                      {roomOfferCount > 0 && (
                        <div className="mt-2 flex items-center justify-between gap-2 px-2 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-[10px] text-emerald-900 font-bold">
                          <span className="flex items-center gap-1 truncate">
                            <TrendingDown className="w-3 h-3 text-emerald-600 shrink-0" />
                            <span>{roomOfferCount} Global Offer{roomOfferCount > 1 ? 's' : ''}</span>
                          </span>
                          {bestGlobalOffer && (
                            <span className="font-mono shrink-0">
                              Best: {formatPrice(bestGlobalOffer)}/u
                            </span>
                          )}
                        </div>
                      )}

                      <div className="mt-2 pt-2 border-t border-slate-200/80 text-[11px] text-slate-500 flex items-center justify-between gap-2 min-w-0">
                        <p className="truncate italic flex-1 min-w-0">
                          "{maskBuyerMentions(lastMessage?.content || 'No messages yet')}"
                        </p>
                        <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Column: Active Conversation & Commercial Term Sheet */}
          <div className={`lg:col-span-8 min-w-0 w-full space-y-4 ${mobileView === 'ROOMS' ? 'hidden lg:block' : 'block'}`}>
            {activeThread ? (
              <div className="w-full min-w-0 bg-white border border-slate-200 rounded-2xl sm:rounded-3xl overflow-hidden shadow-sm flex flex-col">
                {/* Active Room Header */}
                <div className="bg-slate-900 text-white p-4 sm:p-6 border-b border-slate-800 space-y-3 min-w-0">
                  {/* Mobile Back Button */}
                  <div className="flex lg:hidden items-center justify-between gap-2 pb-2.5 border-b border-slate-800">
                    <button
                      type="button"
                      onClick={() => setMobileView('ROOMS')}
                      className="flex items-center gap-1.5 text-xs font-bold text-blue-400 hover:text-blue-300 cursor-pointer"
                    >
                      <ArrowLeft className="w-4 h-4 shrink-0" />
                      <span>All Rooms ({threads.length})</span>
                    </button>
                    <span className="text-[10px] text-slate-400 font-mono">#{activeThread.id}</span>
                  </div>

                  <div className="flex flex-col md:flex-row md:items-start justify-between gap-3.5 min-w-0">
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="text-[11px] sm:text-xs text-amber-400 font-bold uppercase tracking-wider flex flex-wrap items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                        <span>Room #{activeThread.id}</span>
                        {activeThread.status === 'AGREED' && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-black border border-emerald-500/30">
                            Terms Agreed
                          </span>
                        )}
                      </div>
                      <h2 className="text-base sm:text-lg lg:text-xl font-black text-white leading-snug break-words">
                        {activeThread.productTitle}
                      </h2>
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] sm:text-xs text-slate-300 pt-0.5">
                        <span className="inline-flex items-center gap-1 min-w-0 max-w-full">
                          <span className="text-slate-400 shrink-0">Buyer:</span>
                          {canViewBuyerDetails ? (
                            <strong className="text-white break-words">{activeThread.buyerCompany}</strong>
                          ) : (
                            <button
                              type="button"
                              onClick={handleUnlockClick}
                              className="inline-flex items-center gap-1 text-amber-300 hover:text-amber-200 cursor-pointer"
                              title="Click to unlock buyer details"
                            >
                              <span className="blur-[5px] select-none pointer-events-none opacity-85">
                                {activeThread.buyerCompany}
                              </span>
                              <Lock className="w-3 h-3 shrink-0" />
                              <span className="text-[10px] underline font-bold">Unlock</span>
                            </button>
                          )}
                        </span>
                        <span className="text-slate-600 hidden sm:inline">•</span>
                        <span className="break-words">
                          <span className="text-slate-400">Supplier: </span>
                          <strong className="text-white">{activeThread.supplierCompany}</strong>
                        </span>
                        <span className="text-slate-600 hidden sm:inline">•</span>
                        <span className="text-blue-300 font-mono">
                          Dest: {activeThread.destinationPort || 'Port TBA'}
                        </span>
                      </div>
                    </div>

                    <div className="w-full md:w-auto flex md:flex-col items-center md:items-end justify-between md:justify-center bg-white/10 p-3 sm:p-3.5 rounded-2xl border border-white/15 shrink-0 gap-2">
                      <div className="text-left md:text-right min-w-0">
                        <div className="text-[10px] text-slate-300 uppercase font-bold">Total Contract Value</div>
                        <div className="text-base sm:text-xl font-black text-emerald-400 font-mono break-all">
                          {formatPrice(activeUnitPrice * activeTotalUnits)}
                        </div>
                      </div>
                      <div className="text-[10px] sm:text-[11px] text-slate-300 font-mono text-right">
                        {formatPrice(activeUnitPrice)} / Unit ({activeIncotermLabel})
                      </div>
                    </div>
                  </div>

                  {/* Quick Action Bar in Header */}
                  <div className="pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                      <button
                        type="button"
                        onClick={() => openGlobalOfferModal(activeThread, lowestGlobalOfferForRoom?.unitPriceUsd || activeUnitPrice)}
                        className="flex-1 sm:flex-none px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] sm:text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <TrendingDown className="w-3.5 h-3.5 shrink-0" />
                        <span>Beat Price / Offer</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setSelectedThreadForPi(activeThread)}
                        className="flex-1 sm:flex-none px-3 py-2 rounded-xl bg-blue-600/90 hover:bg-blue-600 text-white font-bold text-[11px] sm:text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5 shrink-0" />
                        <span>View P/I</span>
                      </button>

                      {activeThread.status !== 'AGREED' && (
                        <button
                          type="button"
                          onClick={handleAcceptTermsDirectly}
                          className="w-full sm:w-auto px-3 py-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-white font-bold text-[11px] sm:text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5 shrink-0" />
                          <span>Accept Terms</span>
                        </button>
                      )}
                    </div>

                    <a
                      href={`${OFFICIAL_WHATSAPP_DATA.url}&text=${encodeURIComponent(`Trade Heaven Mediation: Room ${activeThread.id} for ${activeThread.productTitle}`)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-slate-300 hover:text-emerald-400 flex items-center gap-1.5 transition-colors text-[11px] sm:text-xs font-semibold"
                    >
                      <MessageCircle className="w-3.5 h-3.5 text-[#25D366] shrink-0" />
                      <span>Mediation Support</span>
                    </a>
                  </div>
                </div>

                {/* Competing Best-Price Global Offer Strip */}
                {lowestGlobalOfferForRoom && (
                  <div className="px-3.5 sm:px-5 py-2.5 bg-emerald-50 border-b border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs min-w-0">
                    <div className="flex items-center gap-2 min-w-0">
                      <Award className="w-4 h-4 text-emerald-700 shrink-0" />
                      <span className="text-emerald-950 font-semibold break-words min-w-0">
                        Lowest Global Offer:{' '}
                        <strong className="font-mono text-emerald-800">
                          {formatPrice(lowestGlobalOfferForRoom.unitPriceUsd)}/unit ({lowestGlobalOfferForRoom.incoterm})
                        </strong>{' '}
                        by {lowestGlobalOfferForRoom.supplierCompany} ({lowestGlobalOfferForRoom.leadTimeDays}d)
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setOfferRoomFilter(activeThread.id);
                        setHubTab('GLOBAL_OFFERS');
                      }}
                      className="text-[11px] font-black text-emerald-800 hover:text-emerald-950 flex items-center gap-1 shrink-0 cursor-pointer self-start sm:self-center"
                    >
                      <span>View {activeRoomOffers.length} Offer{activeRoomOffers.length > 1 ? 's' : ''}</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                )}

                {/* Chat Thread Messages View */}
                <div
                  ref={chatContainerRef}
                  className="p-3 sm:p-5 lg:p-6 space-y-4 min-h-[340px] max-h-[520px] sm:max-h-[580px] overflow-y-auto overflow-x-hidden bg-slate-50 border-b border-slate-200 w-full min-w-0"
                >
                  <div className="flex items-center justify-center my-1">
                    <div className="px-3 py-1.5 rounded-full bg-slate-200/80 text-slate-600 text-[10px] sm:text-[11px] font-semibold flex items-center gap-1.5 text-center max-w-full">
                      <Lock className="w-3 h-3 text-emerald-600 shrink-0" />
                      <span className="break-words">Timestamped Trade Assurance Room • Open Global Bidding</span>
                    </div>
                  </div>

                  {(activeThread?.messages || []).map((msg, idx) => {
                    const isBuyer = msg.senderRole === 'BUYER';
                    const displayContent = maskBuyerMentions(msg.content || '');
                    const displayAttachmentSummary = msg.attachment?.valueSummary
                      ? maskBuyerMentions(msg.attachment.valueSummary)
                      : '';

                    return (
                      <div
                        key={msg.id || idx}
                        className={`flex flex-col w-full min-w-0 ${isBuyer ? 'items-end' : 'items-start'} animate-fadeIn`}
                      >
                        {/* Sender Meta */}
                        <div className={`flex flex-wrap items-center gap-1.5 text-[10px] text-slate-500 mb-1 px-1 max-w-full ${isBuyer ? 'justify-end' : 'justify-start'}`}>
                          {isBuyer && !canViewBuyerDetails ? (
                            <span className="inline-flex items-center gap-1 font-bold text-slate-700">
                              <span className="blur-[5px] select-none pointer-events-none opacity-80">
                                {msg.senderName} ({msg.senderCompany || 'Buyer'})
                              </span>
                              <Lock className="w-2.5 h-2.5 text-amber-500 shrink-0" />
                              <span className="text-[9px] font-bold text-amber-800 bg-amber-100 border border-amber-200 px-1.5 py-0.5 rounded">
                                Verified Buyer
                              </span>
                            </span>
                          ) : (
                            <span className="font-bold text-slate-700 break-words">
                              {msg.senderName} ({msg.senderCompany || (isBuyer ? 'Buyer' : 'Supplier')})
                            </span>
                          )}
                          <span>•</span>
                          <span className="font-mono shrink-0">{msg.timestamp}</span>
                        </div>

                        {/* Message Bubble */}
                        <div
                          className={`p-3 sm:p-4 rounded-2xl w-fit max-w-[94%] sm:max-w-[85%] lg:max-w-xl min-w-0 overflow-hidden text-xs leading-relaxed shadow-xs break-words ${
                            isBuyer
                              ? 'bg-blue-600 text-white rounded-tr-xs'
                              : 'bg-white text-slate-900 border border-slate-200 rounded-tl-xs'
                          }`}
                        >
                          {displayContent && (
                            <p className="whitespace-pre-line break-words">{displayContent}</p>
                          )}

                          {/* Price Proposal Highlight */}
                          {msg.proposedPriceUsd && (
                            <div
                              className={`mt-2.5 p-2.5 rounded-xl border text-[11px] font-mono font-bold flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 ${
                                isBuyer
                                  ? 'bg-blue-700/80 border-blue-500 text-amber-300'
                                  : 'bg-emerald-50 border-emerald-300 text-emerald-900'
                              }`}
                            >
                              <span className="flex items-center gap-1 shrink-0">
                                <DollarSign className="w-3.5 h-3.5 shrink-0" /> Formal Proposal:
                              </span>
                              <span className="break-words">
                                {formatPrice(msg.proposedPriceUsd)} / Unit ({msg.proposedIncoterm || activeThread.currentIncoterm || 'CIF'})
                              </span>
                            </div>
                          )}

                          {/* Attachment Card */}
                          {msg.attachment && (
                            <div
                              className={`mt-3 p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 min-w-0 ${
                                isBuyer
                                  ? 'bg-blue-700/90 border-blue-400 text-white'
                                  : 'bg-slate-50 border-slate-200 text-slate-900'
                              }`}
                            >
                              <div className="flex items-start gap-2.5 min-w-0 flex-1">
                                <div
                                  className={`p-2 rounded-lg shrink-0 ${
                                    isBuyer ? 'bg-blue-800 text-amber-300' : 'bg-blue-100 text-blue-700'
                                  }`}
                                >
                                  <FileText className="w-4 h-4" />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="font-bold text-xs break-words">{maskBuyerMentions(msg.attachment.title)}</div>
                                  {displayAttachmentSummary && (
                                    <div className={`text-[10px] break-words mt-0.5 ${isBuyer ? 'text-blue-200' : 'text-slate-500'}`}>
                                      {displayAttachmentSummary}
                                    </div>
                                  )}
                                </div>
                              </div>

                              {msg.attachment.type === 'PROFORMA_INVOICE' ? (
                                <button
                                  type="button"
                                  onClick={() => setSelectedThreadForPi(activeThread)}
                                  className={`w-full sm:w-auto px-3 py-1.5 rounded-lg text-xs font-bold shrink-0 flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                                    isBuyer ? 'bg-white text-blue-900 hover:bg-blue-50' : 'bg-blue-600 text-white hover:bg-blue-700'
                                  }`}
                                >
                                  <Eye className="w-3.5 h-3.5 shrink-0" />
                                  <span>Inspect P/I</span>
                                </button>
                              ) : msg.attachment.type === 'COUNTER_OFFER' ? (
                                <button
                                  type="button"
                                  onClick={() => openGlobalOfferModal(activeThread, msg.proposedPriceUsd)}
                                  className={`w-full sm:w-auto px-3 py-1.5 rounded-lg text-xs font-bold shrink-0 flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                                    isBuyer ? 'bg-white text-blue-900 hover:bg-blue-50' : 'bg-emerald-600 text-white hover:bg-emerald-700'
                                  }`}
                                >
                                  <Sliders className="w-3.5 h-3.5 shrink-0" />
                                  <span>Counter / Offer</span>
                                </button>
                              ) : null}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {/* Typing Indicator */}
                  {isTyping && (
                    <div className="flex flex-col items-start animate-fadeIn">
                      <div className="text-[10px] text-slate-500 mb-1 px-1 flex items-center gap-1.5">
                        <span className="font-bold text-blue-600">{typingSender || 'Supplier'}</span> is drafting response...
                      </div>
                      <div className="px-4 py-3 rounded-2xl bg-white border border-slate-200 rounded-tl-xs flex items-center gap-1.5 shadow-xs">
                        <span className="w-2 h-2 rounded-full bg-blue-500 animate-bounce" />
                        <span className="w-2 h-2 rounded-full bg-blue-500 animate-bounce [animation-delay:0.2s]" />
                        <span className="w-2 h-2 rounded-full bg-blue-500 animate-bounce [animation-delay:0.4s]" />
                      </div>
                    </div>
                  )}

                  <div ref={messagesEndRef} />
                </div>

                {/* Quick Action Reply Chips */}
                <div className="px-3 sm:px-4 py-2 bg-slate-100/70 border-b border-slate-200 overflow-x-auto flex items-center gap-2 text-xs min-w-0">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider shrink-0">
                    Quick:
                  </span>
                  {quickActions.map((action, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleSendMessage(undefined, action.text)}
                      className="px-2.5 py-1 rounded-xl bg-white hover:bg-blue-50 text-slate-700 hover:text-blue-700 border border-slate-200 hover:border-blue-300 font-medium text-[11px] whitespace-nowrap transition-all shadow-2xs cursor-pointer shrink-0"
                    >
                      {action.label}
                    </button>
                  ))}
                </div>

                {/* Counter-Offer Drawer */}
                {isCounterOfferOpen && (
                  <div className="p-3.5 sm:p-5 bg-amber-50/60 border-b border-amber-200 space-y-3.5 animate-fadeIn">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <Sliders className="w-4 h-4 text-amber-700 shrink-0" />
                        <h4 className="text-xs font-black text-amber-950 uppercase tracking-wider truncate">
                          Propose Formal Counter-Offer
                        </h4>
                      </div>
                      <button
                        type="button"
                        onClick={() => setIsCounterOfferOpen(false)}
                        className="p-1 rounded-lg hover:bg-amber-100 text-amber-700 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <form onSubmit={handleProposeCounterOffer} className="space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-[10px] text-slate-600 font-bold uppercase mb-1">
                            Unit Price (USD) *
                          </label>
                          <input
                            type="number"
                            step="0.01"
                            required
                            value={counterPriceUsd || ''}
                            onChange={e => setCounterPriceUsd(parseFloat(e.target.value) || 0)}
                            className="w-full bg-white border border-amber-300 rounded-xl px-3 py-2 text-xs font-mono font-bold text-slate-900 focus:outline-none focus:border-amber-500"
                            placeholder="e.g. 640.00"
                          />
                        </div>

                        <div>
                          <label className="block text-[10px] text-slate-600 font-bold uppercase mb-1">
                            Order Quantity
                          </label>
                          <input
                            type="number"
                            value={counterQuantity || ''}
                            onChange={e => setCounterQuantity(parseInt(e.target.value, 10) || 0)}
                            className="w-full bg-white border border-amber-300 rounded-xl px-3 py-2 text-xs font-mono font-bold text-slate-900 focus:outline-none focus:border-amber-500"
                            placeholder="e.g. 500"
                          />
                        </div>

                        <div>
                          <label className="block text-[10px] text-slate-600 font-bold uppercase mb-1">
                            Incoterm
                          </label>
                          <select
                            value={counterIncoterm}
                            onChange={e => setCounterIncoterm(e.target.value as Incoterm)}
                            className="w-full bg-white border border-amber-300 rounded-xl px-3 py-2 text-xs font-bold text-slate-900 focus:outline-none focus:border-amber-500 cursor-pointer"
                          >
                            <option value="CIF">CIF (Cost, Insurance &amp; Freight)</option>
                            <option value="FOB">FOB (Free On Board)</option>
                            <option value="DDP">DDP (Delivered Duty Paid)</option>
                            <option value="CFR">CFR (Cost &amp; Freight)</option>
                            <option value="EXW">EXW (Ex Works)</option>
                            <option value="FCA">FCA (Free Carrier)</option>
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[10px] text-slate-600 font-bold uppercase mb-1">
                            Destination Port / City
                          </label>
                          <input
                            type="text"
                            value={counterPort}
                            onChange={e => setCounterPort(e.target.value)}
                            className="w-full bg-white border border-amber-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-amber-500"
                            placeholder="e.g. Gothenburg Port, Sweden"
                          />
                        </div>

                        <div>
                          <label className="block text-[10px] text-slate-600 font-bold uppercase mb-1">
                            Special Notes
                          </label>
                          <input
                            type="text"
                            value={counterNotes}
                            onChange={e => setCounterNotes(e.target.value)}
                            className="w-full bg-white border border-amber-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-amber-500"
                            placeholder="e.g. Include SGS inspection & spare parts"
                          />
                        </div>
                      </div>

                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-1">
                        <div className="text-xs text-slate-700">
                          Total Counter Value:{' '}
                          <span className="font-mono font-bold text-emerald-700">
                            {formatPrice(counterPriceUsd * (counterQuantity || activeThread.orderQuantity || 100))}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setIsCounterOfferOpen(false)}
                            className="flex-1 sm:flex-none px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            className="flex-1 sm:flex-none px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-black flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>Send Offer</span>
                          </button>
                        </div>
                      </div>
                    </form>
                  </div>
                )}

                {/* Chat Input & Action Footer */}
                <div className="p-3.5 sm:p-5 bg-white space-y-3 border-t border-slate-100 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <div className="flex items-center gap-1.5 text-slate-600 font-medium min-w-0">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                      <span className="truncate">
                        Room #{activeThread.id} • Supplier: <strong>{activeThread.supplierCompany}</strong>
                      </span>
                    </div>
                    <div className="flex items-center gap-1 text-[10px] text-slate-500 font-mono bg-slate-100 px-2 py-0.5 rounded-md shrink-0">
                      <ShieldCheck className="w-3 h-3 text-emerald-600" />
                      <span>Trade Assurance</span>
                    </div>
                  </div>

                  {/* Quota / Sign-In Info */}
                  {!currentUser ? (
                    <div className="px-3 py-2.5 rounded-xl text-[11px] flex flex-col sm:flex-row sm:items-center justify-between gap-2 border bg-slate-50 border-slate-200 text-slate-800">
                      <span className="flex items-center gap-1.5 font-semibold">
                        <Lock className="w-3.5 h-3.5 shrink-0 text-blue-600" />
                        <span>Guests can browse rooms &amp; post Global Offers freely. Sign in to message directly.</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => window.dispatchEvent(new CustomEvent('tradeheaven_open_login'))}
                        className="w-full sm:w-auto px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-[11px] cursor-pointer shrink-0"
                      >
                        Sign In
                      </button>
                    </div>
                  ) : (isFreeMember || quotaErrorNotice) && (
                    <div
                      className={`px-3 py-2 rounded-xl text-[11px] flex flex-col sm:flex-row sm:items-center justify-between gap-2 border ${
                        isDailyMessageRestricted || quotaErrorNotice
                          ? 'bg-rose-50 border-rose-200 text-rose-900'
                          : 'bg-slate-50 border-slate-200 text-slate-700'
                      }`}
                    >
                      <span className="flex items-center gap-1.5 font-semibold">
                        <Lock className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {quotaErrorNotice
                            ? quotaErrorNotice
                            : isDailyMessageRestricted
                            ? `Daily direct message limit reached (${dailyQuota.sentToday}/${dailyQuota.dailyLimit || 1}). You can still submit Global Best-Price Offers.`
                            : `Free Tier Allowance: ${dailyQuota.remainingToday ?? 1}/${dailyQuota.dailyLimit || 1} direct buyer message left today.`}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={handleUnlockClick}
                        className="text-[11px] font-black underline shrink-0 cursor-pointer self-start sm:self-center"
                      >
                        Upgrade
                      </button>
                    </div>
                  )}

                  <form onSubmit={handleSendMessage} className="flex flex-col sm:flex-row gap-2 w-full min-w-0">
                    <div className="relative flex-1 min-w-0">
                      <input
                        type="text"
                        disabled={isDailyMessageRestricted}
                        placeholder={
                          isDailyMessageRestricted
                            ? 'Daily direct limit reached — use Post Global Offer instead.'
                            : 'Write a message on price, MOQ, SGS inspection, or delivery...'
                        }
                        value={replyText}
                        onChange={e => setReplyText(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-3.5 pr-9 py-2.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-blue-500 focus:bg-white disabled:opacity-60 disabled:cursor-not-allowed"
                      />
                      {replyText && !isDailyMessageRestricted && (
                        <button
                          type="button"
                          onClick={() => setReplyText('')}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
                      <button
                        type="button"
                        disabled={isDailyMessageRestricted}
                        onClick={() => setIsCounterOfferOpen(!isCounterOfferOpen)}
                        className={`flex-1 sm:flex-none px-3.5 py-2.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed ${
                          isCounterOfferOpen
                            ? 'bg-amber-100 border-amber-300 text-amber-900'
                            : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        <Sliders className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                        <span>Counter</span>
                      </button>

                      <button
                        type="submit"
                        disabled={isDailyMessageRestricted || !replyText.trim()}
                        className="flex-1 sm:flex-none px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5 shrink-0" />
                        <span>Send</span>
                      </button>
                    </div>
                  </form>

                  {/* Footer Settlement Controls */}
                  <div className="pt-3 border-t border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="text-[11px] text-slate-500 flex items-start sm:items-center gap-1.5 min-w-0">
                      <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5 sm:mt-0" />
                      <span>
                        Trade Heaven facilitates verification and documentation. All cargo payments settle bank-to-bank (SWIFT MT103 / DLC / CAD) after SGS/Intertek/BV inspection.
                      </span>
                    </div>

                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full md:w-auto shrink-0">
                      <button
                        type="button"
                        onClick={() => setSelectedThreadForPi(activeThread)}
                        className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                        <span>Proforma (P/I)</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onInitiateEscrow(activeThread)}
                        className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs flex items-center justify-center gap-1.5 shadow-sm cursor-pointer text-center"
                      >
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>Trade Assurance Settlement</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-slate-500 space-y-2">
                <MessageSquare className="w-10 h-10 text-slate-300 mx-auto" />
                <h3 className="text-base font-bold text-slate-800">Select a Negotiation Room</h3>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  Choose an active requirement to view messages, compare global offers, or submit your best price.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: GLOBAL BEST-PRICE OFFERS BOARD */}
      {hubTab === 'GLOBAL_OFFERS' && (
        <div className="w-full min-w-0 space-y-4">
          {/* Stats Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <div className="text-[11px] font-bold text-slate-500 uppercase">Open Buyer Rooms</div>
              <div className="text-2xl font-black text-slate-900 mt-1 font-mono">{threads.length}</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <div className="text-[11px] font-bold text-slate-500 uppercase">Global Offers Posted</div>
              <div className="text-2xl font-black text-emerald-700 mt-1 font-mono">{globalOffers.length}</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <div className="text-[11px] font-bold text-slate-500 uppercase">Open Access</div>
              <div className="text-sm sm:text-base font-black text-blue-700 mt-1">All Suppliers Welcome</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-slate-500 uppercase">Buyer Privacy</div>
                <div className="text-xs sm:text-sm font-black text-amber-800 mt-1">
                  {canViewBuyerDetails ? 'Unlocked (Paid)' : 'Blurred (Free)'}
                </div>
              </div>
              {!canViewBuyerDetails ? (
                <button
                  type="button"
                  onClick={handleUnlockClick}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-900 text-amber-300 text-[10px] font-black cursor-pointer shrink-0"
                >
                  Unlock
                </button>
              ) : (
                <ShieldCheck className="w-6 h-6 text-emerald-600 shrink-0" />
              )}
            </div>
          </div>

          {/* Empty State */}
          {filteredGlobalOffers.length === 0 ? (
            <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-10 text-center space-y-3">
              <TrendingDown className="w-10 h-10 text-slate-300 mx-auto" />
              <h3 className="text-sm font-black text-slate-800">No global offers match your filter</h3>
              <p className="text-xs text-slate-500">Be the first supplier to post a best-price global offer for buyers.</p>
              <button
                type="button"
                onClick={() => openGlobalOfferModal()}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
              >
                Post Global Offer
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 min-w-0">
              {filteredGlobalOffers.map(offer => {
                const linkedRoom = threads.find(t => t.id === offer.roomId);
                const isLowestForRoom =
                  offer.roomId !== 'GENERAL' &&
                  lowestPriceByRoom[offer.roomId] !== undefined &&
                  offer.unitPriceUsd <= lowestPriceByRoom[offer.roomId];
                const estTotalUsd = offer.unitPriceUsd * offer.moqQuantity;

                return (
                  <div
                    key={offer.id}
                    className={`w-full min-w-0 bg-white rounded-2xl border p-4 sm:p-5 flex flex-col justify-between gap-4 shadow-xs transition-all ${
                      isLowestForRoom
                        ? 'border-emerald-400 ring-2 ring-emerald-500/15'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="space-y-3 min-w-0">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {isLowestForRoom ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300 text-[10px] font-black uppercase">
                              <Sparkles className="w-3 h-3" /> #1 Lowest Price
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 text-blue-800 border border-blue-200 text-[10px] font-bold uppercase">
                              Competitive Offer
                            </span>
                          )}
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[10px] font-bold">
                            {offer.incoterm}
                          </span>
                        </div>
                        <span className="text-[10px] text-slate-400 font-mono">{offer.submittedAt}</span>
                      </div>

                      <div>
                        <h3 className="font-black text-sm text-slate-900 leading-snug break-words">
                          {offer.productTitle}
                        </h3>
                        <p className="text-[11px] text-slate-500 font-mono mt-0.5">
                          {offer.roomId === 'GENERAL' ? 'Open Market Offer' : `Linked Room: #${offer.roomId}`}
                        </p>
                      </div>

                      {/* Price Highlight */}
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-[10px] font-bold uppercase text-slate-500">Best Unit Price</div>
                          <div className="text-lg font-black text-emerald-700 font-mono">
                            {formatPrice(offer.unitPriceUsd)}
                          </div>
                        </div>
                        <div className="text-right min-w-0">
                          <div className="text-[10px] font-bold uppercase text-slate-500">Est. Total ({offer.moqQuantity.toLocaleString()})</div>
                          <div className="text-xs font-mono font-black text-slate-900">
                            {formatPrice(estTotalUsd)}
                          </div>
                        </div>
                      </div>

                      {/* Details */}
                      <div className="space-y-1.5 text-[11px] text-slate-700">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <Building className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="font-bold truncate">{offer.supplierCompany}</span>
                          <span className="text-slate-400 shrink-0">({offer.supplierCountry})</span>
                        </div>

                        <div className="flex items-center gap-1.5 min-w-0">
                          <MapPin className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                          <span className="truncate">
                            {offer.originPort} → {offer.destinationPort}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          <span>Lead Time: <strong>{offer.leadTimeDays} days</strong></span>
                        </div>

                        {linkedRoom && (
                          <div className="flex items-center gap-1.5 min-w-0 pt-1 border-t border-slate-100">
                            <span className="text-slate-500 font-semibold shrink-0">Buyer:</span>
                            {canViewBuyerDetails ? (
                              <span className="font-bold text-slate-900 truncate">{linkedRoom.buyerCompany}</span>
                            ) : (
                              <button
                                type="button"
                                onClick={handleUnlockClick}
                                className="inline-flex items-center gap-1 text-amber-800 hover:text-amber-950 cursor-pointer min-w-0"
                              >
                                <span className="blur-[5px] select-none pointer-events-none truncate">
                                  {linkedRoom.buyerCompany}
                                </span>
                                <Lock className="w-3 h-3 text-amber-600 shrink-0" />
                                <span className="text-[10px] font-bold underline shrink-0">Unlock</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      {offer.notes && (
                        <p className="text-[11px] text-slate-600 bg-slate-50 rounded-xl p-2.5 border border-slate-100 leading-relaxed break-words">
                          {offer.notes}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-slate-100">
                      {linkedRoom && (
                        <button
                          type="button"
                          onClick={() => handleSelectRoom(linkedRoom.id)}
                          className="flex-1 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                          <span>Open Room</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openGlobalOfferModal(linkedRoom, offer.unitPriceUsd)}
                        className="flex-1 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <TrendingDown className="w-3.5 h-3.5 shrink-0" />
                        <span>Beat This Price</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Proforma Invoice Modal */}
      {selectedThreadForPi && (
        <ProformaInvoiceModal
          thread={selectedThreadForPi}
          selectedCurrency={selectedCurrency}
          maskBuyerDetails={!canViewBuyerDetails}
          onClose={() => setSelectedThreadForPi(null)}
          onProceedToEscrow={t => {
            setSelectedThreadForPi(null);
            onInitiateEscrow(t);
          }}
        />
      )}

      {/* Post Global Best-Price Offer Modal (Open to All Users) */}
      {isGlobalOfferModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 animate-fadeIn">
          <div className="bg-white rounded-2xl sm:rounded-3xl max-w-xl w-full max-h-[92vh] overflow-y-auto p-5 sm:p-7 shadow-2xl border border-slate-200 relative text-slate-900 space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="p-2 rounded-xl bg-emerald-50 text-emerald-700 shrink-0">
                  <TrendingDown className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <h3 className="font-black text-slate-900 text-base">Post Global Best-Price Offer</h3>
                  <p className="text-xs text-slate-500">
                    Open to all suppliers. Submit your lowest price directly to active buyers.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsGlobalOfferModalOpen(false)}
                className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-400 hover:text-slate-700 cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {offerFormError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 font-semibold">
                {offerFormError}
              </div>
            )}

            <form onSubmit={handleSubmitGlobalOffer} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Target Negotiation Room / Buyer Requirement
                </label>
                <select
                  value={offerRoomId}
                  onChange={e => {
                    const nextId = e.target.value;
                    setOfferRoomId(nextId);
                    const matched = threads.find(t => t.id === nextId);
                    if (matched) {
                      setOfferProductTitle(matched.productTitle);
                      setOfferMoqQty(String(matched.agreedQuantity || matched.orderQuantity || 100));
                      setOfferIncoterm(matched.agreedIncoterm || matched.currentIncoterm || 'CIF');
                      setOfferDestinationPort(matched.destinationPort || '');
                    }
                  }}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs font-semibold text-slate-900 focus:outline-none focus:border-emerald-500 cursor-pointer"
                >
                  {threads.map(t => (
                    <option key={t.id} value={t.id}>
                      #{t.id} — {t.productTitle}
                    </option>
                  ))}
                  <option value="GENERAL">Open Market (Not linked to a specific room)</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Product / Requirement Title *</label>
                <input
                  type="text"
                  required
                  value={offerProductTitle}
                  onChange={e => setOfferProductTitle(e.target.value)}
                  placeholder="e.g. Commercial 5.12kWh LiFePO4 Server Rack Batteries"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 focus:outline-none focus:border-emerald-500 focus:bg-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Best Unit Price (USD) *</label>
                  <input
                    type="number"
                    required
                    min="0.01"
                    step="0.01"
                    value={offerUnitPriceUsd}
                    onChange={e => setOfferUnitPriceUsd(e.target.value)}
                    placeholder="e.g. 625.00"
                    className="w-full bg-slate-50 border border-emerald-300 rounded-xl px-3 py-2.5 text-xs font-mono font-bold text-slate-900 focus:outline-none focus:border-emerald-600 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Quantity / MOQ *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={offerMoqQty}
                    onChange={e => setOfferMoqQty(e.target.value)}
                    placeholder="e.g. 500"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs font-mono font-bold text-slate-900 focus:outline-none focus:border-emerald-500 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Incoterm</label>
                  <select
                    value={offerIncoterm}
                    onChange={e => setOfferIncoterm(e.target.value as Incoterm)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs font-bold text-slate-900 focus:outline-none focus:border-emerald-500 cursor-pointer"
                  >
                    <option value="CIF">CIF</option>
                    <option value="FOB">FOB</option>
                    <option value="DDP">DDP</option>
                    <option value="CFR">CFR</option>
                    <option value="EXW">EXW</option>
                    <option value="FCA">FCA</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Your Company Name *</label>
                  <input
                    type="text"
                    required
                    value={offerSupplierCompany}
                    onChange={e => setOfferSupplierCompany(e.target.value)}
                    placeholder="e.g. Global Export Industries"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 focus:outline-none focus:border-emerald-500 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Country</label>
                  <input
                    type="text"
                    value={offerSupplierCountry}
                    onChange={e => setOfferSupplierCountry(e.target.value)}
                    placeholder="e.g. India, China, UAE, Germany"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 focus:outline-none focus:border-emerald-500 focus:bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Contact Name</label>
                  <input
                    type="text"
                    value={offerSupplierContact}
                    onChange={e => setOfferSupplierContact(e.target.value)}
                    placeholder="e.g. Export Director"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 focus:outline-none focus:border-emerald-500 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Business Email (Optional)</label>
                  <input
                    type="email"
                    value={offerSupplierEmail}
                    onChange={e => setOfferSupplierEmail(e.target.value)}
                    placeholder="exports@company.com"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 focus:outline-none focus:border-emerald-500 focus:bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Dispatch / Origin Port</label>
                  <input
                    type="text"
                    value={offerOriginPort}
                    onChange={e => setOfferOriginPort(e.target.value)}
                    placeholder="e.g. Mundra Port"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-900 focus:outline-none focus:border-emerald-500 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Destination Port</label>
                  <input
                    type="text"
                    value={offerDestinationPort}
                    onChange={e => setOfferDestinationPort(e.target.value)}
                    placeholder="e.g. Gothenburg Port"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-900 focus:outline-none focus:border-emerald-500 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Lead Time (Days)</label>
                  <input
                    type="number"
                    min="1"
                    value={offerLeadTimeDays}
                    onChange={e => setOfferLeadTimeDays(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs font-mono font-bold text-slate-900 focus:outline-none focus:border-emerald-500 focus:bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Certifications, Payment Terms &amp; Notes</label>
                <textarea
                  rows={3}
                  value={offerNotes}
                  onChange={e => setOfferNotes(e.target.value)}
                  placeholder="Share SGS/ISO certifications, packaging details, warranty, or bulk discount slabs..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-900 focus:outline-none focus:border-emerald-500 focus:bg-white"
                />
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsGlobalOfferModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <TrendingDown className="w-4 h-4" />
                  <span>Publish Global Offer</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* New Negotiation Room Creation Modal */}
      {isNewRoomModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 animate-fadeIn">
          <div className="bg-white rounded-2xl sm:rounded-3xl max-w-lg w-full max-h-[92vh] overflow-y-auto p-5 sm:p-7 shadow-2xl border border-slate-200 relative text-slate-900 space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="p-2 rounded-xl bg-blue-50 text-blue-600 shrink-0">
                  <Plus className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <h3 className="font-black text-slate-900 text-base">Start New Negotiation Room</h3>
                  <p className="text-xs text-slate-500">Launch an open room for competitive global quotes</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsNewRoomModalOpen(false)}
                className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-400 hover:text-slate-700 cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateNewRoom} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Product / Commodity Title *</label>
                <input
                  type="text"
                  required
                  value={newProductTitle}
                  onChange={e => setNewProductTitle(e.target.value)}
                  placeholder="e.g. 5.12kWh LiFePO4 Server Batteries or Organic Cotton Yarn"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 focus:outline-none focus:border-blue-500 focus:bg-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Preferred Supplier (Optional)</label>
                  <input
                    type="text"
                    value={newSupplierCompany}
                    onChange={e => setNewSupplierCompany(e.target.value)}
                    placeholder="Open to all verified suppliers"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 focus:outline-none focus:border-blue-500 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Contact Name (Optional)</label>
                  <input
                    type="text"
                    value={newSupplierName}
                    onChange={e => setNewSupplierName(e.target.value)}
                    placeholder="e.g. Export Sales Director"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 focus:outline-none focus:border-blue-500 focus:bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Order Quantity</label>
                  <input
                    type="number"
                    min="1"
                    value={newQuantity}
                    onChange={e => setNewQuantity(parseInt(e.target.value, 10) || 1)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs font-mono font-bold text-slate-900 focus:outline-none focus:border-blue-500 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Target Rate (USD)</label>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={newPriceUsd}
                    onChange={e => setNewPriceUsd(parseFloat(e.target.value) || 1)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs font-mono font-bold text-slate-900 focus:outline-none focus:border-blue-500 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Incoterm</label>
                  <select
                    value={newIncoterm}
                    onChange={e => setNewIncoterm(e.target.value as Incoterm)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs font-bold text-slate-900 focus:outline-none focus:border-blue-500 cursor-pointer"
                  >
                    <option value="CIF">CIF</option>
                    <option value="FOB">FOB</option>
                    <option value="DDP">DDP</option>
                    <option value="CFR">CFR</option>
                    <option value="EXW">EXW</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Destination Port / City</label>
                <input
                  type="text"
                  value={newPort}
                  onChange={e => setNewPort(e.target.value)}
                  placeholder="e.g. Gothenburg Port or Rotterdam Port"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 focus:outline-none focus:border-blue-500 focus:bg-white"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Opening Commercial Message</label>
                <textarea
                  rows={3}
                  value={newInitialMessage}
                  onChange={e => setNewInitialMessage(e.target.value)}
                  placeholder="State technical specs, quantity roadmap, and required certifications..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-900 focus:outline-none focus:border-blue-500 focus:bg-white"
                />
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsNewRoomModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Launch Negotiation Room</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
