import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AdminBuyerIdentity,
  ChatConversation,
  ChatMediaType,
  MultiChatMessage
} from '../../types';
import {
  buildAdsAndBannerIcpoMessage,
  ChatThreadInsight,
  consumeAdminBuyerDeskFocus,
  createBuyerIdentity,
  createOrGetChatConversation,
  deleteBuyerIdentity,
  fetchBuyerIdentities,
  fetchChatConversations,
  fetchChatMessages,
  fetchChatThreadInsight,
  JEL_JAPAN_ICPO_PDF_NAME,
  JEL_JAPAN_ICPO_PDF_SIZE_BYTES,
  JEL_JAPAN_ICPO_PDF_URL,
  JEL_JAPAN_IDENTITY_ID,
  markChatMessagesRead,
  mergeMessagesChronologically,
  processUnseenChatAlerts,
  reverifyChatEmailAlert,
  sendAdCampaignSuccessEmail,
  sendChatMessage,
  sendIcpoEmailToSupplier,
  subscribeMultiIdentityChatEvents,
  toggleChatVisibility,
  updateBuyerIdentity
} from '../../services/multiIdentityChatService';
import { ChatMediaBubbleContent } from '../chat/ChatMediaBubbleContent';
import { ChatMediaComposer } from '../chat/ChatMediaComposer';
import { MessageReadStatus } from '../chat/MessageReadStatus';
import { setupChatViewportReadObserver } from '../../utils/chatViewportReadObserver';
import { CompanyEmailHistorySection } from './CompanyEmailHistorySection';
import { TradeChatSuggestionsBar } from './TradeChatSuggestionsBar';
import {
  ArrowDown,
  ArrowLeft,
  BadgeCheck,
  BellRing,
  Building2,
  ChevronDown,
  ChevronUp,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Globe,
  Loader2,
  Mail,
  MapPin,
  Maximize2,
  Megaphone,
  MessageSquarePlus,
  MessagesSquare,
  Minimize2,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Send,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  UserCheck,
  Users,
  X
} from 'lucide-react';

interface RegisteredSupplierOption {
  id: string;
  name: string;
  email: string;
  companyName: string;
  country: string;
  role: string;
}

const COUNTRY_FLAG_MAP: Record<string, string> = {
  'united states': '🇺🇸',
  usa: '🇺🇸',
  germany: '🇩🇪',
  india: '🇮🇳',
  china: '🇨🇳',
  'united kingdom': '🇬🇧',
  uk: '🇬🇧',
  uae: '🇦🇪',
  'united arab emirates': '🇦🇪',
  sweden: '🇸🇪',
  singapore: '🇸🇬',
  japan: '🇯🇵',
  canada: '🇨🇦',
  france: '🇫🇷',
  italy: '🇮🇹',
  spain: '🇪🇸',
  brazil: '🇧🇷',
  australia: '🇦🇺',
  netherlands: '🇳🇱',
  turkey: '🇹🇷',
  vietnam: '🇻🇳',
  thailand: '🇹🇭',
  'trinidad and tobago': '🇹🇹',
  poland: '🇵🇱'
};

function getCountryFlag(country?: string): string {
  const key = String(country || '').trim().toLowerCase();
  return COUNTRY_FLAG_MAP[key] || '🌐';
}

function formatChatTime(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  const sameDay =
    d.getDate() === now.getDate() &&
    d.getMonth() === now.getMonth() &&
    d.getFullYear() === now.getFullYear();
  if (sameDay) {
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

interface IdentityFormState {
  id?: string;
  buyerName: string;
  title: string;
  companyName: string;
  country: string;
  city: string;
  phone: string;
  email: string;
  website: string;
  productInterest: string;
  address: string;
  destinationPort: string;
  companyRegNo: string;
  vatRegNo: string;
  icpoReference: string;
  icpoPdfUrl: string;
  icpoPdfName: string;
}

const EMPTY_IDENTITY_FORM: IdentityFormState = {
  buyerName: '',
  title: '',
  companyName: '',
  country: 'United States',
  city: '',
  phone: '',
  email: '',
  website: '',
  productInterest: '',
  address: '',
  destinationPort: '',
  companyRegNo: '',
  vatRegNo: '',
  icpoReference: '',
  icpoPdfUrl: '',
  icpoPdfName: ''
};

export const AdminBuyerChatDeskModule: React.FC = () => {
  const [identities, setIdentities] = useState<AdminBuyerIdentity[]>([]);
  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [suppliers, setSuppliers] = useState<RegisteredSupplierOption[]>([]);
  const [selectedConvId, setSelectedConvId] = useState<string>('');
  const [messages, setMessages] = useState<MultiChatMessage[]>([]);

  const [loadingInitial, setLoadingInitial] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sendingMessage, setSendingMessage] = useState(false);
  const [togglingKey, setTogglingKey] = useState<string | null>(null);
  const [checkingAlerts, setCheckingAlerts] = useState(false);
  const [reverifyingMsgId, setReverifyingMsgId] = useState<string | null>(null);
  const [alertStatusBanner, setAlertStatusBanner] = useState<string | null>(null);
  const [threadInsight, setThreadInsight] = useState<ChatThreadInsight | null>(null);
  const [showSupplierEmailHistory, setShowSupplierEmailHistory] = useState(false);

  // Filters & Top Switcher
  const [sidebarSearch, setSidebarSearch] = useState('');
  const [filterIdentityId, setFilterIdentityId] = useState<string>('ALL');
  const [filterSupplierKey, setFilterSupplierKey] = useState<string>('ALL');
  const [groupBySupplier, setGroupBySupplier] = useState<boolean>(true);
  const [expandedSupplierGroups, setExpandedSupplierGroups] = useState<Record<string, boolean>>({});
  const [expandedGroupLimits, setExpandedGroupLimits] = useState<Record<string, number>>({});
  const [switcherIdentityId, setSwitcherIdentityId] = useState<string>('');
  const [switcherSupplierId, setSwitcherSupplierId] = useState<string>('');
  const [startingThread, setStartingThread] = useState(false);

  // Persona Manager Modal
  const [personaModalOpen, setPersonaModalOpen] = useState(false);
  const [personaForm, setPersonaForm] = useState<IdentityFormState>(EMPTY_IDENTITY_FORM);
  const [savingPersona, setSavingPersona] = useState(false);
  const [personaError, setPersonaError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [isScrolledUp, setIsScrolledUp] = useState(false);

  // Send ICPO & Chat Modal
  const [icpoModalOpen, setIcpoModalOpen] = useState(false);
  const [icpoIdentityId, setIcpoIdentityId] = useState<string>(JEL_JAPAN_IDENTITY_ID);
  const [icpoSupplierId, setIcpoSupplierId] = useState<string>('');
  const [icpoMessageText, setIcpoMessageText] = useState<string>('');
  const [icpoRevealCompany, setIcpoRevealCompany] = useState<boolean>(true);
  const [icpoAlsoEmail, setIcpoAlsoEmail] = useState<boolean>(false);
  const [icpoError, setIcpoError] = useState<string | null>(null);
  const [sendingIcpo, setSendingIcpo] = useState<boolean>(false);
  const [sendingAdMail, setSendingAdMail] = useState<boolean>(false);
  const [composerDraft, setComposerDraft] = useState<{ text: string; nonce: number } | null>(null);
  const [personasExpanded, setPersonasExpanded] = useState<boolean>(false);
  const [personaSearch, setPersonaSearch] = useState<string>('');
  const [mobilePane, setMobilePane] = useState<'list' | 'chat'>('list');
  const [mobileStarterOpen, setMobileStarterOpen] = useState<boolean>(false);
  const [mobileDetailsOpen, setMobileDetailsOpen] = useState<boolean>(false);
  const [isDesktopFullscreen, setIsDesktopFullscreen] = useState<boolean>(false);
  const [isCompactViewport, setIsCompactViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 1024 : false
  );
  const [mobileViewport, setMobileViewport] = useState<{ height: number; offsetTop: number }>(() => ({
    height: typeof window !== 'undefined' ? window.visualViewport?.height || window.innerHeight : 720,
    offsetTop: typeof window !== 'undefined' ? window.visualViewport?.offsetTop || 0 : 0
  }));

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const messagesContainerRef = useRef<HTMLDivElement | null>(null);
  const selectedConvIdRef = useRef<string>('');
  selectedConvIdRef.current = selectedConvId;

  const loadSuppliers = useCallback(async () => {
    try {
      const res = await fetch(`/api.php?action=get_users&_t=${Date.now()}`, {
        headers: { Accept: 'application/json' }
      });
      const json = await res.json().catch(() => ({}));
      const rawUsers = Array.isArray(json?.data) ? json.data : [];
      const mapped: RegisteredSupplierOption[] = rawUsers
        .filter((u: any) => String(u.role || '').toUpperCase() !== 'ADMIN')
        .map((u: any) => ({
          id: String(u.id),
          name: String(u.name || u.companyName || u.company_name || 'Verified Supplier'),
          email: String(u.email || ''),
          companyName: String(u.companyName || u.company_name || u.name || 'Verified Supplier'),
          country: String(u.country || 'Global'),
          role: String(u.role || 'SUPPLIER').toUpperCase()
        }));
      // Prioritize SUPPLIER accounts at the top sorted cleanly by supplier name
      mapped.sort((a, b) => {
        if (a.role === 'SUPPLIER' && b.role !== 'SUPPLIER') return -1;
        if (a.role !== 'SUPPLIER' && b.role === 'SUPPLIER') return 1;
        return a.name.localeCompare(b.name);
      });
      setSuppliers(mapped);
      if (mapped.length > 0) {
        setSwitcherSupplierId(prev => prev || mapped[0].id);
      }
    } catch {
      // keep existing
    }
  }, []);

  const loadMessagesForThread = useCallback(async (convId: string, silent = false) => {
    if (!convId) {
      setMessages([]);
      return;
    }
    if (!silent) setLoadingMessages(true);
    try {
      const list = await fetchChatMessages(convId, 'buyer_identity');
      if (selectedConvIdRef.current !== convId) return;
      const scopedList = list.filter(
        m => m?.id && (!m.conversationId || String(m.conversationId) === convId)
      );
      setMessages(prev => {
        const prevForConv = prev.filter(
          m => m?.id && (!m.conversationId || String(m.conversationId) === convId)
        );
        const merged = mergeMessagesChronologically(prevForConv, scopedList, convId);
        if (
          prev.length === merged.length &&
          prev.every((m, idx) =>
            m.id === merged[idx]?.id &&
            m.conversationId === merged[idx]?.conversationId &&
            m.isRead === merged[idx]?.isRead &&
            m.emailAlertSent === merged[idx]?.emailAlertSent
          )
        ) {
          return prev;
        }
        return merged;
      });
      // Clear local unread badge immediately after mark-read fetch only if actually non-zero
      setConversations(prev => {
        const target = prev.find(c => c.id === convId);
        if (!target || ((target.unreadForAdmin || 0) === 0 && (target.unreadCount || 0) === 0)) {
          return prev;
        }
        return prev.map(c =>
          c.id === convId ? { ...c, unreadForAdmin: 0, unreadCount: 0 } : c
        );
      });
    } catch {
      // Preserve only messages belonging to this conversation on transient network error
      if (selectedConvIdRef.current === convId) {
        setMessages(prev => prev.filter(m => !m.conversationId || m.conversationId === convId));
      }
    } finally {
      if (!silent && selectedConvIdRef.current === convId) {
        setLoadingMessages(false);
      }
    }
  }, []);

  const conversationsRef = useRef<ChatConversation[]>([]);
  conversationsRef.current = conversations;

  const loadThreadInsight = useCallback(async (conv: ChatConversation | null) => {
    if (!conv) {
      setThreadInsight(null);
      return;
    }
    const targetConvId = conv.id;
    try {
      const insight = await fetchChatThreadInsight({
        conversationId: conv.id,
        supplierEmail: conv.supplierEmail,
        supplierId: conv.supplierId
      });
      if (selectedConvIdRef.current !== targetConvId) return;
      if (insight) {
        setThreadInsight(insight);
      }
    } catch {
      // Keep last insight on transient network error
    }
  }, []);

  const refreshDeskData = useCallback(async (alsoReloadActiveMessages = false) => {
    try {
      const [idList, convList] = await Promise.all([
        fetchBuyerIdentities(),
        fetchChatConversations({ viewMode: 'admin' })
      ]);
      const prevConvs = conversationsRef.current;
      const prevActiveObj = selectedConvIdRef.current
        ? prevConvs.find(c => c.id === selectedConvIdRef.current) || null
        : null;
      setIdentities(prev => {
        if (
          prev.length === idList.length &&
          prev.every((item, idx) => {
            const n = idList[idx];
            return (
              n &&
              item.id === n.id &&
              item.buyerName === n.buyerName &&
              item.companyName === n.companyName &&
              item.email === n.email &&
              item.phone === n.phone &&
              item.icpoPdfUrl === n.icpoPdfUrl &&
              item.verifiedBuyer === n.verifiedBuyer &&
              item.createdAt === n.createdAt
            );
          })
        ) {
          return prev;
        }
        return idList;
      });
      setConversations(prev => {
        if (
          prev.length === convList.length &&
          prev.every((c, idx) => {
            const n = convList[idx];
            return (
              n &&
              c.id === n.id &&
              c.updatedAt === n.updatedAt &&
              c.lastMessage === n.lastMessage &&
              c.lastMessageIsRead === n.lastMessageIsRead &&
              c.lastMessageSenderRole === n.lastMessageSenderRole &&
              c.showPhone === n.showPhone &&
              c.showEmail === n.showEmail &&
              c.showCompany === n.showCompany &&
              (c.unreadForAdmin || 0) === (n.unreadForAdmin || 0) &&
              (c.unreadForSupplier || 0) === (n.unreadForSupplier || 0) &&
              (c.unreadCount || 0) === (n.unreadCount || 0)
            );
          })
        ) {
          return prev;
        }
        return convList;
      });
      conversationsRef.current = convList;

      const pendingFocus = consumeAdminBuyerDeskFocus();
      if (pendingFocus) {
        const matchedIdentity = pendingFocus.identityId
          ? idList.find(i => i.id === pendingFocus.identityId)
          : undefined;
        const targetIdentityId = matchedIdentity?.id || pendingFocus.identityId || '';

        if (targetIdentityId) {
          setSwitcherIdentityId(targetIdentityId);
          setFilterIdentityId(targetIdentityId);
        } else if (idList.length > 0) {
          setSwitcherIdentityId(prev => (prev && idList.some(i => i.id === prev) ? prev : idList[0].id));
        }

        const focusedConv =
          (pendingFocus.conversationId && convList.find(c => c.id === pendingFocus.conversationId)) ||
          (targetIdentityId && convList.find(c => c.identityId === targetIdentityId)) ||
          null;

        if (!targetIdentityId && focusedConv?.identityId) {
          setSwitcherIdentityId(focusedConv.identityId);
          setFilterIdentityId(focusedConv.identityId);
        }

        if (focusedConv) {
          setSelectedConvId(focusedConv.id);
          setMobilePane('chat');
          void loadThreadInsight(focusedConv);
          setAlertStatusBanner(
            `Acting as ${focusedConv.identity?.buyerName || pendingFocus.buyerName || 'Buyer'} (${focusedConv.identity?.companyName || pendingFocus.companyName || ''}) — ready to reply to ${focusedConv.supplierCompany || focusedConv.supplierName}.`
          );
        } else {
          setSelectedConvId('');
          setThreadInsight(null);
          setAlertStatusBanner(
            `Acting as ${pendingFocus.buyerName || 'Buyer'}${pendingFocus.companyName ? ` (${pendingFocus.companyName})` : ''}. No supplier messages yet — choose any Registered Supplier above and click "Open Chat" to start messaging as this buyer.`
          );
        }
        return;
      }

      if (idList.length > 0) {
        const preferredId = idList.find(i => i.id === JEL_JAPAN_IDENTITY_ID)?.id || idList[0].id;
        setSwitcherIdentityId(prev => (prev && idList.some(i => i.id === prev) ? prev : preferredId));
      }
      const targetConvId = selectedConvIdRef.current || (convList[0]?.id ?? '');
      if (!selectedConvIdRef.current && convList.length > 0) {
        setSelectedConvId(convList[0].id);
      } else if (alsoReloadActiveMessages && selectedConvIdRef.current) {
        await loadMessagesForThread(selectedConvIdRef.current, true);
      }
      const activeConvObj = convList.find(c => c.id === targetConvId) || null;
      const activeChanged =
        !alsoReloadActiveMessages ||
        !prevActiveObj ||
        !activeConvObj ||
        prevActiveObj.id !== activeConvObj.id ||
        prevActiveObj.updatedAt !== activeConvObj.updatedAt ||
        (prevActiveObj.unreadForAdmin || 0) !== (activeConvObj.unreadForAdmin || 0);
      if (activeChanged) {
        void loadThreadInsight(activeConvObj);
      }
    } catch {
      // Preserve existing desk state on transient network error
    } finally {
      setLoadingInitial(false);
    }
  }, [loadMessagesForThread, loadThreadInsight]);

  useEffect(() => {
    void refreshDeskData();
    void loadSuppliers();
    const onDeskFocus = () => {
      void refreshDeskData();
    };
    window.addEventListener('tradeheaven_open_admin_buyer_desk', onDeskFocus);
    return () => {
      window.removeEventListener('tradeheaven_open_admin_buyer_desk', onDeskFocus);
    };
  }, [refreshDeskData, loadSuppliers]);

  useEffect(() => {
    if (selectedConvId) {
      // Immediately drop messages & insights from the previously open buyer thread so they NEVER flash or bleed across identities
      setMessages(prev => prev.filter(m => m.conversationId === selectedConvId));
      setThreadInsight(null);
      void loadMessagesForThread(selectedConvId);
      const convObj = conversationsRef.current.find(c => c.id === selectedConvId) || null;
      void loadThreadInsight(convObj);
    } else {
      setMessages([]);
      setThreadInsight(null);
    }
  }, [selectedConvId, loadMessagesForThread, loadThreadInsight]);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'auto') => {
    const container = messagesContainerRef.current;
    if (container) {
      container.scrollTo({
        top: container.scrollHeight,
        behavior
      });
    } else if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior, block: 'end' });
    }
  }, []);

  const handleMessagesScroll = useCallback(() => {
    const container = messagesContainerRef.current;
    if (!container) return;
    const distanceToBottom = container.scrollHeight - container.scrollTop - container.clientHeight;
    setIsScrolledUp(distanceToBottom > 160);
  }, []);

  // Crisp auto-scroll on thread switch or new message without prolonged smooth-scroll fighting
  useEffect(() => {
    scrollToBottom('auto');
    const t1 = setTimeout(() => scrollToBottom('auto'), 80);
    return () => {
      clearTimeout(t1);
    };
  }, [messages.length, selectedConvId, scrollToBottom]);

  // Keep pinned when media loads
  useEffect(() => {
    const handleMediaLoaded = () => {
      const container = messagesContainerRef.current;
      if (!container) return;
      const distanceToBottom = container.scrollHeight - container.scrollTop - container.clientHeight;
      if (distanceToBottom < 320) {
        scrollToBottom('auto');
      }
    };
    window.addEventListener('tradeheaven_chat_media_loaded', handleMediaLoaded);
    return () => window.removeEventListener('tradeheaven_chat_media_loaded', handleMediaLoaded);
  }, [scrollToBottom]);

  // Only keep pinned to bottom when container scrollHeight grows while user is already near bottom
  useEffect(() => {
    const container = messagesContainerRef.current;
    if (!container) return;

    let rafId = 0;
    let lastScrollHeight = container.scrollHeight;
    const observer = new ResizeObserver(() => {
      const nextScrollHeight = container.scrollHeight;
      if (nextScrollHeight <= lastScrollHeight) {
        lastScrollHeight = nextScrollHeight;
        return;
      }
      const distanceToBottom = lastScrollHeight - container.scrollTop - container.clientHeight;
      lastScrollHeight = nextScrollHeight;
      if (distanceToBottom < 180) {
        cancelAnimationFrame(rafId);
        rafId = requestAnimationFrame(() => {
          scrollToBottom('auto');
        });
      }
    });

    observer.observe(container);
    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [selectedConvId, scrollToBottom]);

  // Viewport Intersection & Open Thread Read Observer
  useEffect(() => {
    const container = messagesContainerRef.current;
    const convId = selectedConvId;
    if (!container || !convId) return;

    const cleanup = setupChatViewportReadObserver(
      container,
      convId,
      'buyer_identity',
      () => {
        setMessages(prev =>
          prev.map(m =>
            m.senderRole === 'supplier' && !m.isRead
              ? { ...m, isRead: true, readAt: new Date().toISOString() }
              : m
          )
        );
        setConversations(prev =>
          prev.map(c => (c.id === convId ? { ...c, unreadForAdmin: 0, unreadCount: 0 } : c))
        );
      }
    );
    return cleanup;
  }, [selectedConvId, messages.length]);

  // Mark active conversation incoming messages as read when tab becomes visible/focused
  useEffect(() => {
    const syncVisibleRead = () => {
      const convId = selectedConvIdRef.current;
      if (!convId || document.visibilityState !== 'visible') return;
      const hasUnreadIncoming = messages.some(m => m.senderRole === 'supplier' && !m.isRead);
      if (hasUnreadIncoming) {
        void markChatMessagesRead(convId, 'buyer_identity')
          .then(() => {
            setMessages(prev =>
              prev.map(m =>
                m.senderRole === 'supplier' && !m.isRead
                  ? { ...m, isRead: true, readAt: new Date().toISOString() }
                  : m
              )
            );
            setConversations(prev =>
              prev.map(c => (c.id === convId ? { ...c, unreadForAdmin: 0, unreadCount: 0 } : c))
            );
          })
          .catch(() => {});
      }
    };
    window.addEventListener('focus', syncVisibleRead);
    document.addEventListener('visibilitychange', syncVisibleRead);
    return () => {
      window.removeEventListener('focus', syncVisibleRead);
      document.removeEventListener('visibilitychange', syncVisibleRead);
    };
  }, [messages]);

  // Real-time multi-transport subscription (SSE + WebSocket + BroadcastChannel)
  useEffect(() => {
    const unsub = subscribeMultiIdentityChatEvents(evt => {
      if (evt.type === 'chat:connected') {
        void refreshDeskData(true);
      } else if (evt.type === 'chat:new_message') {
        const msg: MultiChatMessage | undefined = evt.payload?.message;
        const convId = String(evt.payload?.conversationId || msg?.conversationId || '');
        if (convId && !selectedConvIdRef.current) {
          setSelectedConvId(convId);
        }
        if (convId && convId === selectedConvIdRef.current && msg) {
          const isIncomingAndVisible =
            msg.senderRole === 'supplier' && document.visibilityState === 'visible';
          const normalizedMsg: MultiChatMessage = isIncomingAndVisible
            ? { ...msg, isRead: true, readAt: new Date().toISOString() }
            : msg;
          setMessages(prev =>
            prev.some(m => m.id === normalizedMsg.id) ? prev : [...prev, normalizedMsg]
          );
          if (isIncomingAndVisible) {
            void markChatMessagesRead(convId, 'buyer_identity').catch(() => {});
          }
        }
        void fetchChatConversations({ viewMode: 'admin' })
          .then(list => {
            setConversations(list);
            if (!selectedConvIdRef.current && list.length > 0) {
              setSelectedConvId(list[0].id);
            }
          })
          .catch(() => {});
      } else if (
        evt.type === 'chat:visibility_updated' ||
        evt.type === 'chat:conversation_created' ||
        evt.type === 'chat:identity_updated' ||
        evt.type === 'chat:identity_deleted'
      ) {
        void refreshDeskData(true);
      } else if (evt.type === 'chat:messages_read') {
        const convId = String(evt.payload?.conversationId || '');
        const readSenderRole = String(evt.payload?.readSenderRole || '');
        const readAt = evt.payload?.readAt ? String(evt.payload.readAt) : new Date().toISOString();
        const targetSenderRole =
          readSenderRole ||
          (evt.payload?.readerRole === 'supplier' ? 'buyer_identity' : 'supplier');

        if (convId && convId === selectedConvIdRef.current) {
          setMessages(prev =>
            prev.map(m =>
              m.senderRole === targetSenderRole && !m.isRead
                ? { ...m, isRead: true, readAt: m.readAt || readAt }
                : m
            )
          );
        }
        if (convId) {
          setConversations(prev =>
            prev.map(c => {
              if (c.id !== convId) return c;
              const updateLast =
                c.lastMessageSenderRole === targetSenderRole ? { lastMessageIsRead: true } : {};
              if (evt.payload?.readerRole === 'buyer_identity') {
                return { ...c, ...updateLast, unreadForAdmin: 0, unreadCount: 0 };
              }
              return { ...c, ...updateLast, unreadForSupplier: 0 };
            })
          );
        }
      } else if (evt.type === 'chat:alerts_processed') {
        const ids = Array.isArray(evt.payload?.messageIds) ? new Set<string>(evt.payload.messageIds.map(String)) : null;
        const sentAt = evt.payload?.emailAlertSentAt ? String(evt.payload.emailAlertSentAt) : new Date().toISOString();
        if (ids && ids.size > 0) {
          setMessages(prev =>
            prev.map(m =>
              ids.has(m.id) ? { ...m, emailAlertSent: true, emailAlertSentAt: m.emailAlertSentAt || sentAt } : m
            )
          );
        }
      }
    });
    return unsub;
  }, [refreshDeskData]);

  // Guaranteed periodic & focus fallback sync so cross-browser Chrome messages always appear within seconds
  useEffect(() => {
    const syncNow = () => {
      if (document.visibilityState === 'visible') {
        void refreshDeskData(true);
      }
    };
    const intervalId = window.setInterval(syncNow, 20000);
    window.addEventListener('focus', syncNow);
    document.addEventListener('visibilitychange', syncNow);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', syncNow);
      document.removeEventListener('visibilitychange', syncNow);
    };
  }, [refreshDeskData]);

  const activeConversation = useMemo(
    () => conversations.find(c => c.id === selectedConvId) || null,
    [conversations, selectedConvId]
  );

  const activeFullIdentity = useMemo(() => {
    if (!activeConversation) return null;
    return identities.find(i => i.id === activeConversation.identityId) || null;
  }, [activeConversation, identities]);

  const isChatFullscreen = Boolean(
    activeConversation &&
      ((isCompactViewport && mobilePane === 'chat') || (!isCompactViewport && isDesktopFullscreen))
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleResize = () => {
      setIsCompactViewport(window.innerWidth < 1024);
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    if (!isChatFullscreen || typeof window === 'undefined') return;
    const prevOverflow = document.body.style.overflow;
    const prevOverscroll = document.body.style.overscrollBehavior;
    document.body.style.overflow = 'hidden';
    document.body.style.overscrollBehavior = 'none';

    const updateViewport = () => {
      const vv = window.visualViewport;
      const layoutH = window.innerHeight;
      const keyboardLikelyOpen = Boolean(vv && layoutH - vv.height > 120);
      const height = keyboardLikelyOpen && vv ? Math.max(260, Math.round(vv.height)) : layoutH;
      const offsetTop = keyboardLikelyOpen && vv ? Math.max(0, Math.round(vv.offsetTop)) : 0;
      setMobileViewport(prev =>
        prev.height === height && prev.offsetTop === offsetTop ? prev : { height, offsetTop }
      );
    };

    updateViewport();
    const vv = window.visualViewport;
    if (vv) {
      vv.addEventListener('resize', updateViewport);
      vv.addEventListener('scroll', updateViewport);
    }
    window.addEventListener('resize', updateViewport);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !personaModalOpen && !icpoModalOpen) {
        if (mobileDetailsOpen) {
          setMobileDetailsOpen(false);
        } else if (!isCompactViewport && isDesktopFullscreen) {
          setIsDesktopFullscreen(false);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      document.body.style.overscrollBehavior = prevOverscroll;
      if (vv) {
        vv.removeEventListener('resize', updateViewport);
        vv.removeEventListener('scroll', updateViewport);
      }
      window.removeEventListener('resize', updateViewport);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isChatFullscreen, isCompactViewport, isDesktopFullscreen, mobileDetailsOpen, personaModalOpen, icpoModalOpen]);

  const handleSendAdsLiveMail = useCallback(async () => {
    if (!activeConversation?.supplierEmail || sendingAdMail) return;
    setSendingAdMail(true);
    try {
      const res = await sendAdCampaignSuccessEmail({
        supplierId: activeConversation.supplierId,
        recipientEmail: activeConversation.supplierEmail,
        recipientName: activeConversation.supplierName || activeConversation.supplierCompany || 'Supplier',
        companyName: activeConversation.supplierCompany || activeConversation.supplierName || 'Trade Heaven Supplier',
        campaignNote:
          'Your sponsored ads and banner campaign on Trade Heaven is live and actively generating verified buyer inquiries and ICPO leads in your chat inbox.'
      });
      setAlertStatusBanner(
        res.success
          ? `Ads Campaign Live email sent to ${activeConversation.supplierEmail} (Admin Copy: ${res.adminCopiesSent || 0}/${res.adminCopyRecipients?.length || 0} admin inbox(es)).`
          : `Unable to send Ads Campaign Live email: ${res.error || res.message || 'relay pending'}.`
      );
    } catch {
      setAlertStatusBanner('Network error while sending Ads Campaign Live email.');
    } finally {
      setSendingAdMail(false);
    }
  }, [activeConversation, sendingAdMail]);

  const getSupplierGroupKey = useCallback((c: ChatConversation) => {
    const sid = String(c.supplierId || '').trim().toLowerCase();
    if (sid) return `id:${sid}`;
    const semail = String(c.supplierEmail || '').trim().toLowerCase();
    if (semail) return `email:${semail}`;
    return `name:${String(c.supplierCompany || c.supplierName || 'unknown').trim().toLowerCase()}`;
  }, []);

  const allSupplierOptions = useMemo(() => {
    const map = new Map<string, { key: string; company: string; name: string; count: number; unread: number; latestMs: number }>();
    for (const c of conversations) {
      const key = getSupplierGroupKey(c);
      const existing = map.get(key);
      const ms = new Date(c.updatedAt || 0).getTime() || 0;
      const unread = c.unreadForAdmin ?? c.unreadCount ?? 0;
      const company = (c.supplierCompany || c.supplierName || 'Verified Supplier').replace(/,\s*/g, ', ').trim();
      if (!existing) {
        map.set(key, { key, company, name: c.supplierName || '', count: 1, unread, latestMs: ms });
      } else {
        existing.count += 1;
        existing.unread += unread;
        if (ms > existing.latestMs) {
          existing.latestMs = ms;
          if (company) existing.company = company;
          if (c.supplierName) existing.name = c.supplierName;
        }
      }
    }
    return Array.from(map.values()).sort((a, b) => b.latestMs - a.latestMs);
  }, [conversations, getSupplierGroupKey]);

  const filteredConversations = useMemo(() => {
    const q = sidebarSearch.trim().toLowerCase();
    return conversations.filter(c => {
      if (filterIdentityId !== 'ALL' && c.identityId !== filterIdentityId) {
        return false;
      }
      if (filterSupplierKey !== 'ALL' && getSupplierGroupKey(c) !== filterSupplierKey) {
        return false;
      }
      if (!q) return true;
      return (
        c.supplierName.toLowerCase().includes(q) ||
        (c.supplierCompany || '').toLowerCase().includes(q) ||
        (c.supplierEmail || '').toLowerCase().includes(q) ||
        (c.identity?.buyerName || '').toLowerCase().includes(q) ||
        (c.identity?.companyName || '').toLowerCase().includes(q) ||
        (c.lastMessage || '').toLowerCase().includes(q)
      );
    });
  }, [conversations, filterIdentityId, filterSupplierKey, getSupplierGroupKey, sidebarSearch]);

  const supplierGroups = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        company: string;
        name: string;
        country: string;
        email: string;
        threads: ChatConversation[];
        unread: number;
        latestUpdatedAt: string;
        latestMs: number;
        anyPhoneOrEmailExposed: boolean;
      }
    >();
    for (const c of filteredConversations) {
      const key = getSupplierGroupKey(c);
      const ms = new Date(c.updatedAt || 0).getTime() || 0;
      const unread = c.unreadForAdmin ?? c.unreadCount ?? 0;
      const cleanCompany = (c.supplierCompany || c.supplierName || 'Verified Supplier').replace(/,\s*/g, ', ').trim();
      const existing = map.get(key);
      if (!existing) {
        map.set(key, {
          key,
          company: cleanCompany,
          name: c.supplierName || '',
          country: c.supplierCountry || '',
          email: c.supplierEmail || '',
          threads: [c],
          unread,
          latestUpdatedAt: c.updatedAt,
          latestMs: ms,
          anyPhoneOrEmailExposed: Boolean(c.showPhone || c.showEmail)
        });
      } else {
        existing.threads.push(c);
        existing.unread += unread;
        if (c.showPhone || c.showEmail) existing.anyPhoneOrEmailExposed = true;
        if (ms > existing.latestMs) {
          existing.latestMs = ms;
          existing.latestUpdatedAt = c.updatedAt;
          if (cleanCompany) existing.company = cleanCompany;
          if (c.supplierName) existing.name = c.supplierName;
        }
      }
    }
    return Array.from(map.values()).sort((a, b) => b.latestMs - a.latestMs);
  }, [filteredConversations, getSupplierGroupKey]);

  const totalUnreadCount = useMemo(
    () => conversations.reduce((acc, c) => acc + (c.unreadForAdmin ?? c.unreadCount ?? 0), 0),
    [conversations]
  );

  const handleOpenCreatePersona = () => {
    setPersonaError(null);
    setPersonaForm(EMPTY_IDENTITY_FORM);
    setPersonaModalOpen(true);
  };

  const handleOpenEditPersona = (identity: AdminBuyerIdentity) => {
    setPersonaError(null);
    setPersonaForm({
      id: identity.id,
      buyerName: identity.buyerName,
      title: identity.title || '',
      companyName: identity.companyName,
      country: identity.country,
      city: identity.city,
      phone: identity.phone,
      email: identity.email,
      website: identity.website || '',
      productInterest: identity.productInterest,
      address: identity.address || '',
      destinationPort: identity.destinationPort || '',
      companyRegNo: identity.companyRegNo || '',
      vatRegNo: identity.vatRegNo || '',
      icpoReference: identity.icpoReference || '',
      icpoPdfUrl: identity.icpoPdfUrl || '',
      icpoPdfName: identity.icpoPdfName || ''
    });
    setPersonaModalOpen(true);
  };

  const handleSavePersona = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!personaForm.buyerName.trim() || !personaForm.companyName.trim()) {
      setPersonaError('Buyer Full Name and Company / Import Firm Name are required.');
      return;
    }
    setSavingPersona(true);
    setPersonaError(null);
    try {
      const payloadBase = {
        buyerName: personaForm.buyerName.trim(),
        title: personaForm.title.trim() || undefined,
        companyName: personaForm.companyName.trim(),
        country: personaForm.country.trim() || 'United States',
        city: personaForm.city.trim(),
        phone: personaForm.phone.trim(),
        email: personaForm.email.trim(),
        website: personaForm.website.trim() || undefined,
        productInterest: personaForm.productInterest.trim(),
        address: personaForm.address.trim(),
        destinationPort: personaForm.destinationPort.trim() || undefined,
        companyRegNo: personaForm.companyRegNo.trim() || undefined,
        vatRegNo: personaForm.vatRegNo.trim() || undefined,
        icpoReference: personaForm.icpoReference.trim() || undefined,
        icpoPdfUrl: personaForm.icpoPdfUrl.trim() || undefined,
        icpoPdfName: personaForm.icpoPdfName.trim() || undefined,
        verifiedBuyer: true
      };
      if (personaForm.id) {
        const updated = await updateBuyerIdentity({
          id: personaForm.id,
          ...payloadBase
        });
        setIdentities(prev => prev.map(i => (i.id === updated.id ? updated : i)));
      } else {
        const created = await createBuyerIdentity(payloadBase);
        setIdentities(prev => [created, ...prev]);
        setSwitcherIdentityId(created.id);
      }
      setPersonaModalOpen(false);
      await refreshDeskData();
    } catch (err: any) {
      setPersonaError(err?.message || 'Unable to save buyer persona.');
    } finally {
      setSavingPersona(false);
    }
  };

  const handleOpenSendIcpoModal = (overrideIdentityId?: string, overrideSupplierId?: string) => {
    setIcpoError(null);
    const chosenIdentId =
      overrideIdentityId ||
      identities.find(i => i.id === JEL_JAPAN_IDENTITY_ID)?.id ||
      switcherIdentityId ||
      identities[0]?.id ||
      JEL_JAPAN_IDENTITY_ID;
    const chosenIdent = identities.find(i => i.id === chosenIdentId) || null;
    const chosenSuppId =
      overrideSupplierId ||
      switcherSupplierId ||
      activeConversation?.supplierId ||
      suppliers[0]?.id ||
      '';
    const chosenSupp = suppliers.find(s => s.id === chosenSuppId);
    const suppLabel = chosenSupp?.name || chosenSupp?.companyName || activeConversation?.supplierName || 'Team';

    setIcpoIdentityId(chosenIdentId);
    setIcpoSupplierId(chosenSuppId);
    setIcpoMessageText(buildAdsAndBannerIcpoMessage(suppLabel, chosenIdent));
    setIcpoRevealCompany(true);
    setIcpoAlsoEmail(false);
    setIcpoModalOpen(true);
  };

  const handleConfirmSendIcpo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!icpoIdentityId || !icpoSupplierId) {
      setIcpoError('Please choose both a Verified Buyer Identity and a target Supplier.');
      return;
    }
    const supplier = suppliers.find(s => s.id === icpoSupplierId);
    if (!supplier) {
      setIcpoError('Selected supplier could not be found.');
      return;
    }
    const identity = identities.find(i => i.id === icpoIdentityId) || null;
    const isJelIdentity =
      identity?.id === JEL_JAPAN_IDENTITY_ID ||
      String(identity?.companyName || '').toLowerCase().includes('jel japan');
    const pdfUrl = identity?.icpoPdfUrl || (isJelIdentity ? JEL_JAPAN_ICPO_PDF_URL : '');
    const pdfName = identity?.icpoPdfName || (isJelIdentity ? JEL_JAPAN_ICPO_PDF_NAME : '');
    const pdfSize = identity?.icpoPdfUrl ? 0 : isJelIdentity ? JEL_JAPAN_ICPO_PDF_SIZE_BYTES : 0;
    const trimmedMsg = icpoMessageText.trim();
    if (!trimmedMsg) {
      setIcpoError('Please enter the message you want to send along with the ICPO.');
      return;
    }

    setSendingIcpo(true);
    setIcpoError(null);
    try {
      const conv = await createOrGetChatConversation({
        identityId: icpoIdentityId,
        supplierId: supplier.id,
        supplierName: supplier.name,
        supplierEmail: supplier.email,
        supplierCompany: supplier.companyName,
        supplierCountry: supplier.country
      });

      if (icpoRevealCompany && !conv.showCompany) {
        await toggleChatVisibility({ conversationId: conv.id, showCompany: true }).catch(() => {});
      }

      const sent = await sendChatMessage({
        conversationId: conv.id,
        senderRole: 'buyer_identity',
        messageText: trimmedMsg,
        mediaType: pdfUrl ? 'pdf' : 'none',
        mediaUrl: pdfUrl,
        mediaName: pdfName,
        mediaSize: pdfSize
      });

      let emailNote = ' If the supplier does not see this message within 1 minute, an email alert (and Admin Copy) will be sent automatically.';
      if (icpoAlsoEmail && supplier.email && supplier.email.includes('@')) {
        const emailRes = await sendIcpoEmailToSupplier({
          supplierId: supplier.id,
          supplierName: supplier.name,
          supplierCompany: supplier.companyName,
          supplierEmail: supplier.email,
          identityId: icpoIdentityId,
          messageText: trimmedMsg,
          icpoPdfUrl: pdfUrl || undefined,
          icpoPdfName: pdfName || undefined,
          fromAdsCampaign: true
        });
        emailNote = emailRes.supplierMailAccepted
          ? ` Direct ICPO & Ads Campaign Lead email sent to ${supplier.email}${emailRes.adminCopyAccepted ? ` + Admin Copy sent to ${emailRes.adminCopiesSent || 1}/${emailRes.adminCopyRecipients?.length || 1} admin inbox(es)` : ''}.`
          : ` Chat sent; direct email delivery returned: ${emailRes.error || emailRes.message || 'relay pending'}. Automatic 1-minute unseen alert remains armed.`;
      }

      await refreshDeskData(true);
      setSelectedConvId(conv.id);
      setMobilePane('chat');
      setMessages(prev => {
        const scoped = prev.filter(m => m.conversationId === conv.id);
        return scoped.some(m => m.id === sent.id) ? scoped : [...scoped, sent];
      });
      setIcpoModalOpen(false);
      setAlertStatusBanner(
        `ICPO & ads/banner inquiry sent to ${supplier.companyName || supplier.name} as ${identity?.buyerName || 'Verified Buyer'}${identity?.companyName ? ` (${identity.companyName})` : ''}.${emailNote}`
      );
      setTimeout(() => scrollToBottom('smooth'), 120);
    } catch (err: any) {
      setIcpoError(err?.message || 'Unable to send ICPO to supplier.');
    } finally {
      setSendingIcpo(false);
    }
  };

  const handleDeletePersona = async (id: string) => {
    try {
      await deleteBuyerIdentity(id);
      setIdentities(prev => prev.filter(i => i.id !== id));
      setConfirmDeleteId(null);
      await refreshDeskData();
    } catch {
      // ignore
    }
  };

  const handleStartConversation = async () => {
    if (!switcherIdentityId || !switcherSupplierId || startingThread) return;
    const supplier = suppliers.find(s => s.id === switcherSupplierId);
    if (!supplier) return;

    setStartingThread(true);
    try {
      const conv = await createOrGetChatConversation({
        identityId: switcherIdentityId,
        supplierId: supplier.id,
        supplierName: supplier.name,
        supplierEmail: supplier.email,
        supplierCompany: supplier.companyName,
        supplierCountry: supplier.country
      });
      await refreshDeskData();
      setSelectedConvId(conv.id);
      setMobilePane('chat');
    } finally {
      setStartingThread(false);
    }
  };

  const handleTogglePrivacy = async (field: 'showPhone' | 'showEmail' | 'showCompany') => {
    if (!activeConversation) return;
    const nextVal = !activeConversation[field];
    setTogglingKey(field);
    // Optimistic update
    setConversations(prev =>
      prev.map(c => (c.id === activeConversation.id ? { ...c, [field]: nextVal } : c))
    );
    try {
      await toggleChatVisibility({
        conversationId: activeConversation.id,
        [field]: nextVal
      });
    } catch {
      // Revert on failure
      setConversations(prev =>
        prev.map(c => (c.id === activeConversation.id ? { ...c, [field]: !nextVal } : c))
      );
    } finally {
      setTogglingKey(null);
    }
  };

  const handleSendAdminMessage = async (payload: {
    messageText: string;
    mediaType: ChatMediaType;
    mediaUrl: string;
    mediaName: string;
    mediaSize: number;
    attachments?: Array<{
      id: string;
      mediaType: ChatMediaType;
      mediaUrl: string;
      mediaName: string;
      mediaSize: number;
    }>;
  }) => {
    if (!activeConversation) return;
    const targetConvId = activeConversation.id;
    setSendingMessage(true);
    try {
      const items = payload.attachments && payload.attachments.length > 0
        ? payload.attachments
        : payload.mediaUrl
          ? [{
              id: 'att-first',
              mediaType: payload.mediaType,
              mediaUrl: payload.mediaUrl,
              mediaName: payload.mediaName,
              mediaSize: payload.mediaSize
            }]
          : [];

      if (items.length > 0) {
        // Send first attachment alongside user's text message
        const first = items[0];
        const sentFirst = await sendChatMessage({
          conversationId: targetConvId,
          senderRole: 'buyer_identity',
          messageText: payload.messageText,
          mediaType: first.mediaType,
          mediaUrl: first.mediaUrl,
          mediaName: first.mediaName,
          mediaSize: first.mediaSize
        });
        if (selectedConvIdRef.current === targetConvId) {
          setMessages(prev => {
            const scoped = prev.filter(m => m.conversationId === targetConvId);
            return scoped.some(m => m.id === sentFirst.id) ? scoped : [...scoped, sentFirst];
          });
          scrollToBottom('smooth');
        }

        // Send all subsequent attachments (e.g. video, additional screenshots, etc.)
        for (let i = 1; i < items.length; i++) {
          const item = items[i];
          const sentExtra = await sendChatMessage({
            conversationId: targetConvId,
            senderRole: 'buyer_identity',
            messageText: '',
            mediaType: item.mediaType,
            mediaUrl: item.mediaUrl,
            mediaName: item.mediaName,
            mediaSize: item.mediaSize
          });
          if (selectedConvIdRef.current === targetConvId) {
            setMessages(prev => {
              const scoped = prev.filter(m => m.conversationId === targetConvId);
              return scoped.some(m => m.id === sentExtra.id) ? scoped : [...scoped, sentExtra];
            });
            scrollToBottom('smooth');
          }
        }
      } else {
        const sent = await sendChatMessage({
          conversationId: targetConvId,
          senderRole: 'buyer_identity',
          messageText: payload.messageText,
          mediaType: 'none',
          mediaUrl: '',
          mediaName: '',
          mediaSize: 0
        });
        if (selectedConvIdRef.current === targetConvId) {
          setMessages(prev => {
            const scoped = prev.filter(m => m.conversationId === targetConvId);
            return scoped.some(m => m.id === sent.id) ? scoped : [...scoped, sent];
          });
        }
      }

      await fetchChatConversations({ viewMode: 'admin' }).then(setConversations);
      if (selectedConvIdRef.current === targetConvId) {
        scrollToBottom('smooth');
        setTimeout(() => scrollToBottom('smooth'), 60);
        setTimeout(() => scrollToBottom('smooth'), 220);
      }
    } finally {
      setSendingMessage(false);
    }
  };

  const handleRunUnseenAlertCheck = async () => {
    if (checkingAlerts) return;
    setCheckingAlerts(true);
    setAlertStatusBanner(null);
    try {
      const summary = await processUnseenChatAlerts(0, { manualTrigger: true });
      await refreshDeskData(true);
      if (activeConversation) {
        await loadThreadInsight(activeConversation);
      }
      if (summary.alertsSent > 0 || (summary.adminCopiesSent || 0) > 0) {
        const idSet = new Set(summary.messageIds || []);
        setMessages(prev =>
          prev.map(m =>
            idSet.has(m.id) ? { ...m, emailAlertSent: true, emailAlertSentAt: new Date().toISOString() } : m
          )
        );
        const sentSummary = (summary.details || [])
          .filter(d => d.supplierMailAccepted || d.adminCopyAccepted)
          .map(d =>
            d.targetRole === 'admin_copy'
              ? `Admin Copy (${d.recipient})`
              : `${d.recipient} [Supplier: ${d.supplierMailAccepted ? 'Sent' : 'Failed'}, Admin Copy: ${d.adminCopyAccepted ? 'Sent' : 'Failed'}]`
          )
          .join('; ');
        setAlertStatusBanner(
          `SMTP Alert Scan (${summary.smtpVerified ? 'Verified SMTP' : 'Mail Relay'}): ${summary.supplierAlerts} supplier alert(s), ${summary.adminCopiesSent || 0} admin copy/copies dispatched.${sentSummary ? ` Details: ${sentSummary}` : ''}`
        );
      } else if ((summary.failedCount || 0) > 0) {
        const firstErr = summary.details?.find(d => d.error)?.error || 'SMTP/mail relay rejected delivery';
        setAlertStatusBanner(
          `Found pending alert(s) across ${summary.checkedConversations || 0} thread(s), but delivery failed: ${firstErr}`
        );
      } else {
        setAlertStatusBanner(
          `Scanned ${summary.checkedConversations || 0} thread(s) (${summary.checkedMessages || 0} message(s)): all unread buyer/supplier chat alerts are verified and delivered.`
        );
      }
    } catch {
      setAlertStatusBanner('Unable to check unseen alerts right now.');
    } finally {
      setCheckingAlerts(false);
    }
  };

  const handleReverifyMessageAlert = async (msg: MultiChatMessage) => {
    if (!activeConversation || reverifyingMsgId) return;
    setReverifyingMsgId(msg.id);
    try {
      const result = await reverifyChatEmailAlert({
        conversationId: activeConversation.id,
        messageId: msg.id,
        messageText: msg.messageText,
        supplierEmail: activeConversation.supplierEmail,
        supplierName: activeConversation.supplierName,
        supplierCompany: activeConversation.supplierCompany,
        buyerName: activeFullIdentity?.buyerName || activeConversation.identity?.buyerName || 'International Buyer',
        buyerCountry: activeFullIdentity?.country || activeConversation.identity?.country || 'Global'
      });
      if (result.data) {
        setThreadInsight(prev =>
          prev
            ? {
                ...prev,
                emailAlertReceiptsByMsgId: {
                  ...(prev.emailAlertReceiptsByMsgId || {}),
                  [msg.id]: result.data!
                }
              }
            : prev
        );
        const r = result.data;
        setAlertStatusBanner(
          `Re-verify result -> Supplier (${r.supplierEmail}): ${r.supplierMailAccepted ? 'Accepted' : 'Failed'} | Admin Copy (${r.adminCopyRecipients.join(', ')}): ${r.adminCopyAccepted ? 'Accepted' : 'Failed'}${r.error ? ` — ${r.error}` : ''}`
        );
      } else {
        setAlertStatusBanner(result.message || 'Unable to re-verify email alert delivery.');
      }
    } catch {
      setAlertStatusBanner('Network error while re-verifying email alert delivery.');
    } finally {
      setReverifyingMsgId(null);
    }
  };

  return (
    <div className="w-full max-w-full min-w-0 space-y-3.5 sm:space-y-5 pb-24 lg:pb-0">
      {/* Top Header & Identity Switcher / New Chat Bar */}
      <div className="w-full min-w-0 rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-5 shadow-sm">
        <div className="flex flex-col gap-3 sm:gap-4 lg:flex-row lg:items-center lg:justify-between min-w-0">
          <div className="min-w-0">
            <div className="flex items-start sm:items-center gap-2.5 min-w-0">
              <span className="inline-flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
                <MessagesSquare className="h-4 w-4 sm:h-5 sm:w-5" />
              </span>
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-extrabold text-slate-900 break-words">
                  Buyer Identities &amp; Live Multi-Thread Chat Desk
                </h2>
                <p className="text-[11px] sm:text-xs text-slate-500 break-words">
                  Manage international buyer personas, control contact privacy per thread, and chat live with Videos, Images &amp; PDFs.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
            <button
              type="button"
              onClick={handleOpenCreatePersona}
              className="inline-flex min-h-[40px] sm:min-h-0 items-center justify-center gap-1.5 rounded-xl border border-slate-900 bg-slate-900 px-3 py-2 text-xs font-bold text-white shadow-sm hover:bg-slate-800 cursor-pointer"
            >
              <Plus className="h-4 w-4 shrink-0" />
              <span className="truncate">Create Identity</span>
            </button>
            <button
              type="button"
              disabled={suppliers.length === 0}
              onClick={() => handleOpenSendIcpoModal()}
              className="inline-flex min-h-[40px] sm:min-h-0 md:hidden items-center justify-center gap-1.5 rounded-xl border border-emerald-700 bg-emerald-600 px-3 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 disabled:border-slate-300 disabled:bg-slate-200 disabled:text-slate-500 cursor-pointer"
            >
              <FileText className="h-4 w-4 shrink-0" />
              <span className="truncate">Send ICPO &amp; Chat</span>
            </button>
            <button
              type="button"
              disabled={checkingAlerts}
              onClick={() => void handleRunUnseenAlertCheck()}
              className="inline-flex min-h-[40px] sm:min-h-0 items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900 hover:bg-amber-100 disabled:opacity-60 cursor-pointer"
              title="Scan all live threads for unverified/unseen >60s messages and send verified SMTP alerts to both Supplier and Admin Copy"
            >
              {checkingAlerts ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
              ) : (
                <BellRing className="h-3.5 w-3.5 shrink-0" />
              )}
              <span className="truncate">{checkingAlerts ? 'Checking...' : 'Check 1m Alerts'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                void refreshDeskData(true);
                void loadSuppliers();
              }}
              className="inline-flex min-h-[40px] sm:min-h-0 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5 shrink-0" />
              <span>Sync</span>
            </button>
          </div>
        </div>

        {alertStatusBanner && (
          <div className="mt-3 flex items-start sm:items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/80 px-3 sm:px-3.5 py-2 text-xs font-semibold text-amber-900 min-w-0">
            <span className="inline-flex min-w-0 flex-1 items-start sm:items-center gap-1.5 break-words">
              <BellRing className="h-3.5 w-3.5 shrink-0 text-amber-600 mt-0.5 sm:mt-0" />
              <span className="min-w-0 break-words">{alertStatusBanner}</span>
            </span>
            <button
              type="button"
              onClick={() => setAlertStatusBanner(null)}
              className="shrink-0 rounded p-0.5 text-amber-700 hover:bg-amber-100 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Saved Buyer Personas Strip (Compact & Collapsible so Chat sits above the fold) */}
        <div className="mt-3.5 border-t border-slate-100 pt-3 min-w-0">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600">
                Active Buyer Personas ({identities.length})
              </span>
              {filterIdentityId !== 'ALL' && (
                <button
                  type="button"
                  onClick={() => setFilterIdentityId('ALL')}
                  className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10.5px] font-bold text-blue-700 hover:bg-blue-100 cursor-pointer"
                >
                  <span>Filtered</span>
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              {personasExpanded && (
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3 w-3 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={personaSearch}
                    onChange={e => setPersonaSearch(e.target.value)}
                    placeholder="Filter personas..."
                    className="w-36 sm:w-44 rounded-lg border border-slate-300 bg-slate-50 py-1 pl-7 pr-2 text-[11px] text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none"
                  />
                </div>
              )}
              <button
                type="button"
                onClick={() => setPersonasExpanded(prev => !prev)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <span>{personasExpanded ? 'Collapse' : `Show All (${identities.length})`}</span>
                {personasExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>

          {(() => {
            const q = personaSearch.trim().toLowerCase();
            const sorted = [...identities].sort((a, b) => {
              if (a.id === JEL_JAPAN_IDENTITY_ID && b.id !== JEL_JAPAN_IDENTITY_ID) return -1;
              if (b.id === JEL_JAPAN_IDENTITY_ID && a.id !== JEL_JAPAN_IDENTITY_ID) return 1;
              return 0;
            });
            const visible = personasExpanded
              ? sorted.filter(p => !q || `${p.buyerName} ${p.companyName} ${p.country} ${p.city || ''}`.toLowerCase().includes(q))
              : sorted.slice(0, 6);

            return (
              <div
                className={
                  personasExpanded
                    ? 'grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3 max-h-[260px] overflow-y-auto pr-1 min-w-0'
                    : 'flex gap-2 overflow-x-auto pb-1 min-w-0'
                }
              >
                {visible.map(persona => {
                  const isFiltered = filterIdentityId === persona.id;
                  return (
                    <div
                      key={persona.id}
                      className={`group flex min-w-0 items-center gap-2 rounded-xl border px-2.5 py-1.5 text-left transition ${
                        personasExpanded ? 'w-full' : 'shrink-0 max-w-[260px]'
                      } ${
                        isFiltered
                          ? 'border-blue-500 bg-blue-50/80 shadow-xs'
                          : 'border-slate-200 bg-slate-50/80 hover:border-slate-300 hover:bg-white'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setFilterIdentityId(isFiltered ? 'ALL' : persona.id);
                          setSwitcherIdentityId(persona.id);
                        }}
                        className="flex min-w-0 flex-1 items-center gap-2 text-left cursor-pointer"
                      >
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-sm shadow-2xs">
                          {getCountryFlag(persona.country)}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1 min-w-0">
                            <span className="truncate text-xs font-bold text-slate-900">{persona.buyerName}</span>
                            <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-label="Verified Buyer" />
                          </div>
                          <p className="truncate text-[10.5px] text-slate-500">
                            {persona.companyName}
                            {persona.country ? ` • ${persona.country}` : ''}
                          </p>
                        </div>
                      </button>
                      <div className="flex shrink-0 items-center gap-0.5 border-l border-slate-200 pl-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenEditPersona(persona)}
                          className="rounded p-1 text-slate-500 hover:bg-slate-200/70 hover:text-slate-800 cursor-pointer"
                          title="Edit Buyer Persona"
                        >
                          <Edit3 className="h-3 w-3" />
                        </button>
                        {confirmDeleteId === persona.id ? (
                          <button
                            type="button"
                            onClick={() => handleDeletePersona(persona.id)}
                            className="rounded bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold text-white cursor-pointer"
                          >
                            OK
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(persona.id)}
                            className="rounded p-1 text-slate-400 hover:bg-rose-100 hover:text-rose-600 cursor-pointer"
                            title="Delete Buyer Persona"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
                {!personasExpanded && identities.length > 6 && (
                  <button
                    type="button"
                    onClick={() => setPersonasExpanded(true)}
                    className="shrink-0 inline-flex items-center gap-1 rounded-xl border border-dashed border-slate-300 bg-white px-3 py-2 text-[11px] font-bold text-slate-600 hover:border-blue-400 hover:text-blue-700 cursor-pointer"
                  >
                    +{identities.length - 6} more
                  </button>
                )}
              </div>
            );
          })()}
        </div>

        {/* Top Identity Switcher -> Start Chat with any Registered Supplier (collapsible on phone) */}
        <div className="mt-3.5 rounded-xl border border-blue-100 bg-blue-50/50 p-2.5 sm:p-3 overflow-hidden">
          <button
            type="button"
            onClick={() => setMobileStarterOpen(prev => !prev)}
            className="flex w-full items-center justify-between gap-2 md:hidden py-1 text-left cursor-pointer"
          >
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-900">
              <MessageSquarePlus className="h-4 w-4 text-blue-600 shrink-0" /> Start / Open New Supplier Chat
            </span>
            <span className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-white px-2 py-0.5 text-[11px] font-bold text-blue-700">
              <span>{mobileStarterOpen ? 'Hide' : 'Select'}</span>
              {mobileStarterOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </span>
          </button>

          <div
            className={`${
              mobileStarterOpen ? 'mt-2.5 grid' : 'hidden md:grid'
            } grid-cols-1 gap-2 md:grid-cols-2 xl:flex xl:flex-row xl:items-center min-w-0`}
          >
            <span className="hidden md:inline-flex items-center gap-1.5 text-xs font-bold text-blue-900 shrink-0 md:col-span-2 xl:col-span-1">
              <MessageSquarePlus className="h-4 w-4 text-blue-600 shrink-0" /> Start / Open Thread:
            </span>
            <select
              value={switcherIdentityId}
              onChange={e => setSwitcherIdentityId(e.target.value)}
              className="w-full min-w-0 max-w-full xl:flex-1 truncate rounded-lg border border-slate-300 bg-white px-3 py-2.5 md:py-2 text-base md:text-xs font-semibold text-slate-800 focus:border-blue-500 focus:outline-none"
            >
              <option value="">-- Select Buyer Identity --</option>
              {identities.map(i => (
                <option key={i.id} value={i.id}>
                  {getCountryFlag(i.country)} {i.buyerName} — {i.companyName} ({i.country})
                </option>
              ))}
            </select>
            <span className="hidden text-xs font-bold text-slate-400 xl:inline shrink-0">→</span>
            <select
              value={switcherSupplierId}
              onChange={e => setSwitcherSupplierId(e.target.value)}
              className="w-full min-w-0 max-w-full xl:flex-1 truncate rounded-lg border border-slate-300 bg-white px-3 py-2.5 md:py-2 text-base md:text-xs font-semibold text-slate-800 focus:border-blue-500 focus:outline-none"
            >
              <option value="">-- Select Registered Supplier --</option>
              {suppliers.map(s => (
                <option key={s.id} value={s.id}>
                  {s.name} — {s.companyName} ({s.country} • {s.role})
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={!switcherIdentityId || !switcherSupplierId || startingThread}
              onClick={handleStartConversation}
              className="inline-flex min-h-[42px] md:min-h-0 w-full md:col-span-2 xl:w-auto shrink-0 whitespace-nowrap items-center justify-center gap-1.5 rounded-lg border border-blue-700 bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-blue-700 disabled:border-slate-300 disabled:bg-slate-200 disabled:text-slate-500 cursor-pointer"
            >
              {startingThread ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <MessagesSquare className="h-3.5 w-3.5" />}
              <span>Open Chat</span>
            </button>
            <button
              type="button"
              disabled={suppliers.length === 0}
              onClick={() => handleOpenSendIcpoModal()}
              className="inline-flex min-h-[42px] md:min-h-0 w-full md:col-span-2 xl:w-auto shrink-0 whitespace-nowrap items-center justify-center gap-1.5 rounded-lg border border-emerald-700 bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 disabled:border-slate-300 disabled:bg-slate-200 disabled:text-slate-500 cursor-pointer"
              title="Attach the JEL Japan ICPO PDF, mention Trade Heaven ads/banner, and send directly to any selected supplier"
            >
              <FileText className="h-3.5 w-3.5" />
              <span>Send ICPO &amp; Chat</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Split Workspace: Master/Detail on Mobile, Side-by-Side on Desktop */}
      <div className="grid w-full max-w-full min-w-0 grid-cols-1 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm lg:h-[min(82vh,820px)] lg:min-h-[640px] lg:grid-cols-12">
        {/* LEFT SIDEBAR: Multi-Thread Conversation Inbox */}
        <div
          className={`${
            mobilePane === 'chat' && activeConversation ? 'hidden lg:flex' : 'flex'
          } w-full max-w-full min-w-0 min-h-[420px] max-h-[600px] lg:max-h-none lg:min-h-0 flex-col border-b border-slate-200 bg-slate-50/70 lg:col-span-4 lg:border-b-0 lg:border-r`}
        >
          <div className="border-b border-slate-200 bg-white p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
                  <Users className="h-4 w-4 shrink-0 text-blue-600" /> Supplier Threads
                </h3>
                <p className="text-[11px] font-medium text-slate-500">
                  {supplierGroups.length} supplier{supplierGroups.length === 1 ? '' : 's'} • {filteredConversations.length} thread{filteredConversations.length === 1 ? '' : 's'}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                {totalUnreadCount > 0 && (
                  <span className="rounded-full bg-rose-600 px-2 py-0.5 text-[11px] font-bold text-white">
                    {totalUnreadCount} unread
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setGroupBySupplier(v => !v)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[10.5px] font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                  title="Switch between grouped by supplier or flat chronological list"
                >
                  {groupBySupplier ? 'All Flat' : 'Group'}
                </button>
              </div>
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={sidebarSearch}
                onChange={e => setSidebarSearch(e.target.value)}
                placeholder="Search supplier, company, or buyer..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 sm:py-1.5 pl-8 pr-3 text-base sm:text-xs text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none"
              />
            </div>
            {allSupplierOptions.length > 1 && (
              <select
                value={filterSupplierKey}
                onChange={e => setFilterSupplierKey(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 sm:py-1.5 text-base sm:text-xs font-semibold text-slate-700 focus:border-blue-500 focus:bg-white focus:outline-none"
              >
                <option value="ALL">All Suppliers ({allSupplierOptions.length} suppliers · {conversations.length} threads)</option>
                {allSupplierOptions.map(opt => (
                  <option key={opt.key} value={opt.key}>
                    {opt.company} ({opt.count}{opt.unread > 0 ? ` · ${opt.unread} unread` : ''})
                  </option>
                ))}
              </select>
            )}
            {(filterIdentityId !== 'ALL' || filterSupplierKey !== 'ALL') && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700">
                <span className="truncate">
                  Filtered:{' '}
                  {filterIdentityId !== 'ALL'
                    ? identities.find(i => i.id === filterIdentityId)?.buyerName || 'Persona'
                    : ''}
                  {filterIdentityId !== 'ALL' && filterSupplierKey !== 'ALL' ? ' + ' : ''}
                  {filterSupplierKey !== 'ALL'
                    ? allSupplierOptions.find(s => s.key === filterSupplierKey)?.company || 'Supplier'
                    : ''}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setFilterIdentityId('ALL');
                    setFilterSupplierKey('ALL');
                  }}
                  className="shrink-0 underline hover:text-blue-900 cursor-pointer"
                >
                  Show All
                </button>
              </div>
            )}
          </div>

          <div className="flex-1 min-h-0 divide-y divide-slate-200/70 overflow-y-auto overflow-x-hidden">
            {loadingInitial ? (
              <div className="flex items-center justify-center py-14 text-xs text-slate-500">
                <Loader2 className="mr-2 h-4 w-4 animate-spin text-blue-600" /> Loading conversations...
              </div>
            ) : filteredConversations.length === 0 ? (
              <div className="px-5 py-12 text-center">
                <MessagesSquare className="mx-auto mb-2 h-8 w-8 text-slate-300" />
                <p className="text-xs font-bold text-slate-700">No active supplier chats yet</p>
                <p className="mt-1 text-[11px] text-slate-500">
                  Pick a Buyer Identity and a Registered Supplier above and click &ldquo;Open Chat&rdquo; to start.
                </p>
              </div>
            ) : groupBySupplier && filterSupplierKey === 'ALL' && !sidebarSearch.trim() ? (
              supplierGroups.map(group => {
                const isSingle = group.threads.length === 1;
                const isExpanded = isSingle || Boolean(expandedSupplierGroups[group.key]);
                const limit = expandedGroupLimits[group.key] || 5;
                const visibleThreads = isSingle ? group.threads : group.threads.slice(0, limit);
                const hiddenCount = group.threads.length - visibleThreads.length;

                const renderThreadRow = (conv: ChatConversation, nested: boolean) => {
                  const isSelected = conv.id === selectedConvId;
                  const unread = conv.unreadForAdmin ?? conv.unreadCount ?? 0;
                  const resolvedIdent = identities.find(i => i.id === conv.identityId) || conv.identity;
                  const displayBuyerName =
                    resolvedIdent?.buyerName && resolvedIdent.buyerName !== 'Verified Buyer'
                      ? resolvedIdent.buyerName
                      : conv.identity?.buyerName || 'Buyer';
                  const displayCountry =
                    resolvedIdent?.country && resolvedIdent.country !== 'Global'
                      ? resolvedIdent.country
                      : conv.identity?.country;
                  return (
                    <button
                      key={conv.id}
                      type="button"
                      onClick={() => {
                        setSelectedConvId(conv.id);
                        setMobilePane('chat');
                      }}
                      className={`w-full ${nested ? 'pl-5 pr-3.5 py-2.5 bg-slate-50/70 border-t border-slate-100' : 'px-3.5 py-3'} text-left transition cursor-pointer ${
                        isSelected
                          ? 'border-l-4 border-l-blue-600 bg-blue-50/80'
                          : 'hover:bg-white'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="shrink-0 text-xs">{getCountryFlag(displayCountry)}</span>
                            <span className="truncate text-xs font-extrabold text-slate-900">
                              {nested ? displayBuyerName : (conv.supplierCompany || conv.supplierName)}
                            </span>
                            {nested && <BadgeCheck className="h-3 w-3 shrink-0 text-emerald-600" />}
                            {unread > 0 && (
                              <span className="rounded-full bg-rose-600 px-1.5 py-0.2 text-[10px] font-bold text-white">
                                {unread}
                              </span>
                            )}
                          </div>
                          {!nested && (
                            <p className="truncate text-[11px] text-slate-500">
                              {conv.supplierName} {conv.supplierCountry ? `• ${conv.supplierCountry}` : ''}
                            </p>
                          )}
                        </div>
                        <span className="shrink-0 text-[10px] font-medium text-slate-400">
                          {formatChatTime(conv.updatedAt)}
                        </span>
                      </div>

                      {!nested && (
                        <div className="mt-1.5 flex items-center justify-between gap-2">
                          <span className="inline-flex min-w-0 items-center gap-1 rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-bold text-slate-700">
                            <span className="shrink-0">{getCountryFlag(displayCountry)}</span>
                            <span className="truncate">Buyer: {displayBuyerName}</span>
                            <BadgeCheck className="h-3 w-3 shrink-0 text-emerald-600" />
                          </span>
                          <span className="inline-flex items-center gap-1 text-[10px] text-slate-400">
                            {conv.showPhone || conv.showEmail || conv.showCompany ? (
                              <Eye className="h-3 w-3 text-emerald-600" />
                            ) : (
                              <EyeOff className="h-3 w-3 text-amber-500" />
                            )}
                          </span>
                        </div>
                      )}

                      {conv.lastMessage && (
                        <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-600">
                          {conv.lastMessageSenderRole === 'buyer_identity' && (() => {
                            const sEmail = String(conv.supplierEmail || '').trim().toLowerCase();
                            const convVerified = Boolean(
                              threadInsight?.verifiedConvReadIds?.includes(conv.id) ||
                              (sEmail && threadInsight?.verifiedEmailsByLogin?.includes(sEmail))
                            );
                            return (
                              <MessageReadStatus
                                isRead={Boolean(conv.lastMessageIsRead)}
                                unconfirmedRead={Boolean(conv.lastMessageIsRead && !convVerified)}
                                variant="compact"
                                recipientLabel="supplier"
                              />
                            );
                          })()}
                          <span className="truncate">{conv.lastMessage}</span>
                        </div>
                      )}
                    </button>
                  );
                };

                if (isSingle) {
                  return renderThreadRow(group.threads[0], false);
                }

                return (
                  <div key={group.key} className="bg-white">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedSupplierGroups(prev => ({ ...prev, [group.key]: !prev[group.key] }))
                      }
                      className="w-full px-3.5 py-3 text-left transition hover:bg-slate-50 cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="truncate text-xs font-extrabold text-slate-900">
                              {group.company}
                            </span>
                            <span className="rounded-md bg-blue-50 px-1.5 py-0.5 text-[10px] font-bold text-blue-700">
                              {group.threads.length} threads
                            </span>
                            {group.unread > 0 && (
                              <span className="rounded-full bg-rose-600 px-1.5 py-0.2 text-[10px] font-bold text-white">
                                {group.unread}
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 truncate text-[11px] text-slate-500">
                            {group.name}{group.country ? ` • ${group.country}` : ''}
                            {group.threads.length > 3 ? ' • Buy Lead replies' : ''}
                            {!group.anyPhoneOrEmailExposed ? ' • Phone & Email masked' : ''}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1 text-[10px] font-semibold text-slate-400">
                          <span>{formatChatTime(group.latestUpdatedAt)}</span>
                          {isExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                        </div>
                      </div>
                    </button>

                    {isExpanded && (
                      <div>
                        {visibleThreads.map(conv => renderThreadRow(conv, true))}
                        {hiddenCount > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedGroupLimits(prev => ({ ...prev, [group.key]: group.threads.length }))
                            }
                            className="w-full border-t border-slate-100 bg-slate-50 py-2 text-center text-[11px] font-bold text-blue-700 hover:bg-blue-50 cursor-pointer"
                          >
                            Show all {group.threads.length} threads from {group.company} (+{hiddenCount} more)
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            ) : (
              filteredConversations.map(conv => {
                const isSelected = conv.id === selectedConvId;
                const unread = conv.unreadForAdmin ?? conv.unreadCount ?? 0;
                const resolvedIdent = identities.find(i => i.id === conv.identityId) || conv.identity;
                const displayBuyerName =
                  resolvedIdent?.buyerName && resolvedIdent.buyerName !== 'Verified Buyer'
                    ? resolvedIdent.buyerName
                    : conv.identity?.buyerName || 'Buyer';
                const displayCountry =
                  resolvedIdent?.country && resolvedIdent.country !== 'Global'
                    ? resolvedIdent.country
                    : conv.identity?.country;
                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => {
                      setSelectedConvId(conv.id);
                      setMobilePane('chat');
                    }}
                    className={`w-full px-3.5 py-3 text-left transition cursor-pointer ${
                      isSelected
                        ? 'border-l-4 border-l-blue-600 bg-blue-50/70'
                        : 'hover:bg-white'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-xs font-extrabold text-slate-900">
                            {conv.supplierCompany || conv.supplierName}
                          </span>
                          {unread > 0 && (
                            <span className="rounded-full bg-rose-600 px-1.5 py-0.2 text-[10px] font-bold text-white">
                              {unread}
                            </span>
                          )}
                        </div>
                        <p className="truncate text-[11px] text-slate-500">
                          {conv.supplierName} {conv.supplierCountry ? `• ${conv.supplierCountry}` : ''}
                        </p>
                      </div>
                      <span className="shrink-0 text-[10px] font-medium text-slate-400">
                        {formatChatTime(conv.updatedAt)}
                      </span>
                    </div>

                    {/* Buyer Identity Badge */}
                    <div className="mt-1.5 flex items-center justify-between gap-2">
                      <span className="inline-flex min-w-0 items-center gap-1 rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-bold text-slate-700">
                        <span className="shrink-0">{getCountryFlag(displayCountry)}</span>
                        <span className="truncate">Buyer: {displayBuyerName}</span>
                        <BadgeCheck className="h-3 w-3 shrink-0 text-emerald-600" />
                      </span>
                      <span className="inline-flex items-center gap-1 text-[10px] text-slate-400">
                        {conv.showPhone || conv.showEmail || conv.showCompany ? (
                          <Eye className="h-3 w-3 text-emerald-600" />
                        ) : (
                          <EyeOff className="h-3 w-3 text-amber-500" />
                        )}
                      </span>
                    </div>

                    {conv.lastMessage && (
                      <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-slate-600">
                        {conv.lastMessageSenderRole === 'buyer_identity' && (() => {
                          const sEmail = String(conv.supplierEmail || '').trim().toLowerCase();
                          const convVerified = Boolean(
                            threadInsight?.verifiedConvReadIds?.includes(conv.id) ||
                            (sEmail && threadInsight?.verifiedEmailsByLogin?.includes(sEmail))
                          );
                          return (
                            <MessageReadStatus
                              isRead={Boolean(conv.lastMessageIsRead)}
                              unconfirmedRead={Boolean(conv.lastMessageIsRead && !convVerified)}
                              variant="compact"
                              recipientLabel="supplier"
                            />
                          );
                        })()}
                        <p className="truncate">{conv.lastMessage}</p>
                      </div>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* CENTER CHAT WINDOW (Portaled to document.body in full-screen mode so keyboard/bottom nav/ancestors never clip options or Send) */}
        {isChatFullscreen && !isCompactViewport && (
          <div className="hidden lg:flex lg:col-span-8 flex-1 flex-col items-center justify-center bg-slate-50 p-8 text-center text-slate-500">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
              <Maximize2 className="h-6 w-6" />
            </div>
            <p className="text-sm font-extrabold text-slate-900">Chat is open in Full Screen</p>
            <p className="mt-1 max-w-sm text-xs text-slate-500">
              All controls, buyer privacy toggles, templates, and media tools are accessible in the full-screen window.
            </p>
            <button
              type="button"
              onClick={() => setIsDesktopFullscreen(false)}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-700 cursor-pointer"
            >
              <Minimize2 className="h-3.5 w-3.5" />
              <span>Exit Full Screen</span>
            </button>
          </div>
        )}
        {(() => {
          const isKeyboardShrunk =
            isChatFullscreen &&
            isCompactViewport &&
            typeof window !== 'undefined' &&
            window.innerHeight - mobileViewport.height > 120;
          const chatPanelContent = (
            <>
              {isChatFullscreen && (
                <div
                  className="fixed inset-0 z-[10019] bg-white print:hidden"
                  aria-hidden="true"
                />
              )}
              <div
                style={
                  isKeyboardShrunk
                    ? { top: `${mobileViewport.offsetTop}px`, height: `${mobileViewport.height}px` }
                    : undefined
                }
                className={`${
                  isChatFullscreen
                    ? isKeyboardShrunk
                      ? 'fixed left-0 right-0 z-[10020] flex w-full flex-col overflow-hidden bg-white print:static print:h-auto print:overflow-visible'
                      : 'fixed inset-0 z-[10020] flex h-[100dvh] w-full flex-col overflow-hidden bg-white print:static print:h-auto print:overflow-visible'
                    : mobilePane === 'list' && activeConversation
                      ? 'hidden lg:flex lg:col-span-8 lg:min-h-0 flex-1 flex-col overflow-hidden bg-white'
                      : 'flex w-full max-w-full min-w-0 min-h-[420px] lg:min-h-0 flex-1 flex-col overflow-hidden bg-white lg:col-span-8'
                }`}
              >
              {!activeConversation ? (
                <div className="flex flex-1 flex-col items-center justify-center p-6 sm:p-10 text-center text-slate-500">
                  <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
                    <MessagesSquare className="h-7 w-7" />
                  </div>
                  <h4 className="text-base font-extrabold text-slate-900">
                    Select or Start a Supplier Conversation
                  </h4>
                  <p className="mt-1 max-w-md text-xs text-slate-500">
                    Each conversation lets you act as your chosen international Buyer Identity, toggle Phone/Email/Company visibility live, and exchange Images, Videos, and PDF documents.
                  </p>
                </div>
              ) : (
                <>
                  {/* Active Chat Header + Live Privacy Controls */}
                  <div className="relative w-full max-w-full min-w-0 shrink-0 border-b border-slate-200 bg-white px-2.5 sm:px-4 py-2 sm:py-2.5 pt-[max(0.5rem,env(safe-area-inset-top))] z-30">
                    {/* Mobile Compact Top Bar */}
                    <div className="flex items-center justify-between gap-2 lg:hidden">
                      <button
                        type="button"
                        onClick={() => {
                          setMobilePane('list');
                          setMobileDetailsOpen(false);
                        }}
                        className="inline-flex h-9 shrink-0 items-center gap-1 rounded-xl border border-slate-300 bg-slate-50 px-2.5 text-xs font-bold text-slate-800 hover:bg-slate-100 cursor-pointer"
                      >
                        <ArrowLeft className="h-4 w-4" />
                        <span>Threads</span>
                      </button>
                      <div className="min-w-0 flex-1 px-0.5">
                        <p className="truncate text-xs font-extrabold text-slate-900 leading-tight">
                          {activeConversation.supplierCompany || activeConversation.supplierName}
                        </p>
                        <p className="truncate text-[10.5px] font-medium text-emerald-700 leading-tight mt-0.5">
                          As: {activeFullIdentity?.buyerName || activeConversation.identity?.buyerName} • Verified
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setMobileDetailsOpen(prev => !prev)}
                        className={`inline-flex h-9 shrink-0 items-center gap-1 rounded-xl border px-2.5 text-xs font-bold cursor-pointer ${
                          mobileDetailsOpen
                            ? 'border-blue-600 bg-blue-600 text-white'
                            : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                        aria-expanded={mobileDetailsOpen}
                        aria-label="Chat options and privacy controls"
                      >
                        {mobileDetailsOpen ? <X className="h-4 w-4" /> : <SlidersHorizontal className="h-3.5 w-3.5" />}
                        <span>{mobileDetailsOpen ? 'Close' : 'Options'}</span>
                      </button>
                    </div>

                    {/* Desktop Header (Compact & Always Accessible in Full Screen) */}
                    <div className="hidden lg:flex w-full max-w-full min-w-0 flex-col gap-2 xl:flex-row xl:items-center xl:justify-between">
                      <div className="min-w-0 max-w-full flex-1">
                        <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
                          <span className="text-sm font-extrabold text-slate-900 truncate max-w-[320px]">
                            {activeConversation.supplierCompany || activeConversation.supplierName}
                          </span>
                          {activeConversation.supplierCountry && (
                            <span className="shrink-0 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                              {getCountryFlag(activeConversation.supplierCountry)} {activeConversation.supplierCountry}
                            </span>
                          )}
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-blue-700">
                            <UserCheck className="h-3 w-3 shrink-0" />
                            <span>
                              As: {activeFullIdentity?.buyerName || activeConversation.identity?.buyerName}
                            </span>
                          </span>
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                            <ShieldCheck className="h-3 w-3 shrink-0" /> Verified Buyer
                          </span>
                          {(activeFullIdentity?.icpoPdfUrl || activeConversation.identity?.icpoPdfUrl) && (
                            <a
                              href={activeFullIdentity?.icpoPdfUrl || activeConversation.identity?.icpoPdfUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              <FileText className="h-3 w-3 text-rose-600" /> View ICPO PDF
                              <ExternalLink className="h-2.5 w-2.5 text-slate-400" />
                            </a>
                          )}
                        </div>
                        <p className="mt-0.5 truncate text-[11px] text-slate-500">
                          Persona: {activeFullIdentity?.companyName || activeConversation.identity?.companyName}
                          {activeFullIdentity?.companyRegNo ? ` (Reg: ${activeFullIdentity.companyRegNo})` : ''}
                          {activeFullIdentity?.vatRegNo ? ` • VAT: ${activeFullIdentity.vatRegNo}` : ''}
                          {activeFullIdentity?.website ? ` • ${activeFullIdentity.website}` : ''}
                          {activeFullIdentity?.phone ? ` • ${activeFullIdentity.phone}` : ''}
                          {activeFullIdentity?.email ? ` • ${activeFullIdentity.email}` : ''}
                        </p>
                      </div>

                      {/* Per-Chat Privacy Visibility Toggles + Full Screen Toggle */}
                      <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          disabled={togglingKey === 'showPhone'}
                          onClick={() => handleTogglePrivacy('showPhone')}
                          className={`inline-flex shrink-0 whitespace-nowrap items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold transition cursor-pointer ${
                            activeConversation.showPhone
                              ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                              : 'border-amber-200 bg-amber-50 text-amber-800'
                          }`}
                          title="Toggle Buyer Phone visibility for this supplier"
                        >
                          <Phone className="h-3.5 w-3.5 shrink-0" />
                          <span>Phone: {activeConversation.showPhone ? 'Visible' : 'Hidden'}</span>
                          {activeConversation.showPhone ? <Eye className="h-3 w-3 shrink-0" /> : <EyeOff className="h-3 w-3 shrink-0" />}
                        </button>

                        <button
                          type="button"
                          disabled={togglingKey === 'showEmail'}
                          onClick={() => handleTogglePrivacy('showEmail')}
                          className={`inline-flex shrink-0 whitespace-nowrap items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold transition cursor-pointer ${
                            activeConversation.showEmail
                              ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                              : 'border-amber-200 bg-amber-50 text-amber-800'
                          }`}
                          title="Toggle Buyer Email visibility for this supplier"
                        >
                          <Mail className="h-3.5 w-3.5 shrink-0" />
                          <span>Email: {activeConversation.showEmail ? 'Visible' : 'Hidden'}</span>
                          {activeConversation.showEmail ? <Eye className="h-3 w-3 shrink-0" /> : <EyeOff className="h-3 w-3 shrink-0" />}
                        </button>

                        <button
                          type="button"
                          disabled={togglingKey === 'showCompany'}
                          onClick={() => handleTogglePrivacy('showCompany')}
                          className={`inline-flex shrink-0 whitespace-nowrap items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold transition cursor-pointer ${
                            activeConversation.showCompany
                              ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                              : 'border-amber-200 bg-amber-50 text-amber-800'
                          }`}
                          title="Toggle Buyer Company & Exact Address visibility for this supplier"
                        >
                          <Building2 className="h-3.5 w-3.5 shrink-0" />
                          <span>Company: {activeConversation.showCompany ? 'Visible' : 'Hidden'}</span>
                          {activeConversation.showCompany ? <Eye className="h-3 w-3 shrink-0" /> : <EyeOff className="h-3 w-3 shrink-0" />}
                        </button>

                        <button
                          type="button"
                          onClick={() => setShowSupplierEmailHistory(prev => !prev)}
                          className={`inline-flex shrink-0 whitespace-nowrap items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold transition cursor-pointer ${
                            showSupplierEmailHistory
                              ? 'border-indigo-400 bg-indigo-600 text-white shadow-sm'
                              : 'border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
                          }`}
                          title="View all emails disposed to this supplier (Onboarding, Chat Alerts, Campaigns & Custom Dispatches)"
                        >
                          <Mail className="h-3.5 w-3.5 shrink-0" />
                          <span>{showSupplierEmailHistory ? 'Hide Emails' : 'Email History'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setIsDesktopFullscreen(prev => !prev)}
                          className={`inline-flex shrink-0 whitespace-nowrap items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                            isDesktopFullscreen
                              ? 'border-slate-900 bg-slate-900 text-white hover:bg-slate-800'
                              : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                          }`}
                          title={isDesktopFullscreen ? 'Exit Full Screen Chat (Esc)' : 'Expand Chat to Full Screen'}
                        >
                          {isDesktopFullscreen ? (
                            <>
                              <Minimize2 className="h-3.5 w-3.5 shrink-0" />
                              <span>Exit Full Screen</span>
                            </>
                          ) : (
                            <>
                              <Maximize2 className="h-3.5 w-3.5 shrink-0" />
                              <span>Full Screen</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Mobile Options Overlay Sheet (Bounded & scrollable — never crushes messages or hides Send button) */}
                  {mobileDetailsOpen && (
                    <div
                      className="fixed inset-0 z-[10030] flex flex-col justify-start bg-slate-950/45 pt-[max(3.5rem,calc(env(safe-area-inset-top)+3.25rem))] px-2.5 pb-4 lg:hidden"
                      onClick={() => setMobileDetailsOpen(false)}
                    >
                      <div
                        className="w-full max-h-[72dvh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xl space-y-3"
                        onClick={e => e.stopPropagation()}
                      >
                        <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-2.5">
                          <div className="min-w-0">
                            <p className="text-sm font-extrabold text-slate-900">
                              {activeConversation.supplierCompany || activeConversation.supplierName}
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-500 break-words">
                              {activeConversation.supplierName}
                              {activeConversation.supplierCountry ? ` • ${getCountryFlag(activeConversation.supplierCountry)} ${activeConversation.supplierCountry}` : ''}
                              {activeConversation.supplierEmail ? ` • ${activeConversation.supplierEmail}` : ''}
                            </p>
                            <p className="mt-1 text-[11px] font-semibold text-blue-700 break-words">
                              Acting as: {activeFullIdentity?.buyerName || activeConversation.identity?.buyerName} ({activeFullIdentity?.companyName || activeConversation.identity?.companyName})
                            </p>
                            {(activeFullIdentity?.companyRegNo || activeFullIdentity?.vatRegNo || activeFullIdentity?.phone || activeFullIdentity?.email) && (
                              <p className="mt-0.5 text-[10.5px] text-slate-500 break-all">
                                {activeFullIdentity?.companyRegNo ? `Reg: ${activeFullIdentity.companyRegNo}` : ''}
                                {activeFullIdentity?.vatRegNo ? ` • VAT: ${activeFullIdentity.vatRegNo}` : ''}
                                {activeFullIdentity?.phone ? ` • ${activeFullIdentity.phone}` : ''}
                                {activeFullIdentity?.email ? ` • ${activeFullIdentity.email}` : ''}
                              </p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => setMobileDetailsOpen(false)}
                            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200 cursor-pointer"
                            aria-label="Close options"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>

                        {/* Privacy Visibility Controls */}
                        <div>
                          <p className="mb-1.5 flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-wider text-slate-500">
                            <Shield className="h-3.5 w-3.5 text-blue-600" />
                            Supplier View Privacy (Live Sync)
                          </p>
                          <div className="grid grid-cols-1 gap-2">
                            <button
                              type="button"
                              disabled={togglingKey === 'showPhone'}
                              onClick={() => handleTogglePrivacy('showPhone')}
                              className={`flex min-h-[42px] w-full items-center justify-between rounded-xl border px-3 text-xs font-bold cursor-pointer ${
                                activeConversation.showPhone
                                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                                  : 'border-amber-200 bg-amber-50 text-amber-800'
                              }`}
                            >
                              <span className="inline-flex items-center gap-2">
                                <Phone className="h-4 w-4 shrink-0" />
                                Buyer Phone
                              </span>
                              <span className="inline-flex items-center gap-1">
                                {activeConversation.showPhone ? 'Visible' : 'Hidden'}
                                {activeConversation.showPhone ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                              </span>
                            </button>

                            <button
                              type="button"
                              disabled={togglingKey === 'showEmail'}
                              onClick={() => handleTogglePrivacy('showEmail')}
                              className={`flex min-h-[42px] w-full items-center justify-between rounded-xl border px-3 text-xs font-bold cursor-pointer ${
                                activeConversation.showEmail
                                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                                  : 'border-amber-200 bg-amber-50 text-amber-800'
                              }`}
                            >
                              <span className="inline-flex items-center gap-2">
                                <Mail className="h-4 w-4 shrink-0" />
                                Buyer Email
                              </span>
                              <span className="inline-flex items-center gap-1">
                                {activeConversation.showEmail ? 'Visible' : 'Hidden'}
                                {activeConversation.showEmail ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                              </span>
                            </button>

                            <button
                              type="button"
                              disabled={togglingKey === 'showCompany'}
                              onClick={() => handleTogglePrivacy('showCompany')}
                              className={`flex min-h-[42px] w-full items-center justify-between rounded-xl border px-3 text-xs font-bold cursor-pointer ${
                                activeConversation.showCompany
                                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                                  : 'border-amber-200 bg-amber-50 text-amber-800'
                              }`}
                            >
                              <span className="inline-flex items-center gap-2">
                                <Building2 className="h-4 w-4 shrink-0" />
                                Company &amp; Exact Address
                              </span>
                              <span className="inline-flex items-center gap-1">
                                {activeConversation.showCompany ? 'Visible' : 'Hidden'}
                                {activeConversation.showCompany ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                              </span>
                            </button>
                          </div>
                        </div>

                        {/* Quick Actions */}
                        <div>
                          <p className="mb-1.5 text-[10.5px] font-extrabold uppercase tracking-wider text-slate-500">
                            Quick Actions
                          </p>
                          <div className="grid grid-cols-1 gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setMobileDetailsOpen(false);
                                handleOpenSendIcpoModal(activeConversation.identityId, activeConversation.supplierId);
                              }}
                              className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-3 text-xs font-bold text-emerald-800 cursor-pointer"
                            >
                              <FileText className="h-4 w-4 text-emerald-600" />
                              Send ICPO + Ads/Banner Intro
                            </button>

                            <button
                              type="button"
                              disabled={sendingAdMail || !activeConversation.supplierEmail}
                              onClick={async () => {
                                setMobileDetailsOpen(false);
                                await handleSendAdsLiveMail();
                              }}
                              className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3 text-xs font-bold text-blue-800 disabled:opacity-50 cursor-pointer"
                            >
                              {sendingAdMail ? <Loader2 className="h-4 w-4 animate-spin text-blue-600" /> : <Megaphone className="h-4 w-4 text-blue-600" />}
                              Send Ads Live Mail
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setShowSupplierEmailHistory(prev => !prev);
                                setMobileDetailsOpen(false);
                              }}
                              className={`flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border px-3 text-xs font-bold cursor-pointer ${
                                showSupplierEmailHistory
                                  ? 'border-indigo-400 bg-indigo-600 text-white'
                                  : 'border-indigo-200 bg-indigo-50 text-indigo-700'
                              }`}
                            >
                              <Mail className="h-4 w-4" />
                              {showSupplierEmailHistory ? 'Hide Supplier Email History' : 'View Supplier Email History'}
                            </button>

                            {(activeFullIdentity?.icpoPdfUrl || activeConversation.identity?.icpoPdfUrl) && (
                              <a
                                href={activeFullIdentity?.icpoPdfUrl || activeConversation.identity?.icpoPdfUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-700"
                              >
                                <FileText className="h-4 w-4 text-rose-600" />
                                View ICPO PDF
                                <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
                              </a>
                            )}
                          </div>
                        </div>

                        <p className="text-center text-[10.5px] text-slate-400">
                          1-min unseen alert active: supplier + Admin Copy emailed automatically after 60s unread.
                        </p>

                        <button
                          type="button"
                          onClick={() => setMobileDetailsOpen(false)}
                          className="min-h-[42px] w-full rounded-xl bg-slate-900 text-xs font-bold text-white cursor-pointer"
                        >
                          Done
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Privacy Status Strip (Desktop) */}
                  <div className="hidden lg:flex w-full max-w-full min-w-0 shrink-0 flex-wrap items-center justify-between gap-1.5 border-b border-slate-100 bg-slate-50 px-4 py-1 text-[11px] text-slate-600">
                    <span className="inline-flex min-w-0 max-w-full flex-wrap items-center gap-1.5">
                      <Shield className="h-3.5 w-3.5 shrink-0 text-blue-600" />
                      <span>
                        Supplier view privacy: Phone is{' '}
                        <strong>{activeConversation.showPhone ? 'UNMASKED' : 'MASKED'}</strong>, Email is{' '}
                        <strong>{activeConversation.showEmail ? 'UNMASKED' : 'MASKED'}</strong>, Company/Address is{' '}
                        <strong>{activeConversation.showCompany ? 'UNMASKED' : 'MASKED'}</strong>.
                      </span>
                    </span>
                    <span className="shrink-0 text-[10px] text-slate-400">Changes sync live to supplier</span>
                  </div>

                  {showSupplierEmailHistory && (
                    <div className="shrink-0 max-h-[38vh] sm:max-h-72 overflow-y-auto border-b border-indigo-100 bg-indigo-50/30 p-3">
                      <div className="mb-2 flex items-center justify-between lg:hidden">
                        <span className="text-xs font-bold text-indigo-900">Supplier Email History</span>
                        <button
                          type="button"
                          onClick={() => setShowSupplierEmailHistory(false)}
                          className="rounded-lg bg-white border border-indigo-200 px-2.5 py-1 text-[11px] font-bold text-indigo-700 cursor-pointer"
                        >
                          Hide
                        </button>
                      </div>
                      <CompanyEmailHistorySection
                        companyId={activeConversation.supplierId}
                        companyName={activeConversation.supplierCompany || activeConversation.supplierName}
                        contactName={activeConversation.supplierName}
                        contactEmail={activeConversation.supplierEmail}
                      />
                    </div>
                  )}

                  {/* Messages List (min-h-0 so soft keyboard & short screens NEVER push options/Send off screen) */}
                  <div
                    ref={messagesContainerRef}
                    className="flex-1 min-h-0 space-y-2.5 sm:space-y-3 overflow-y-auto overflow-x-hidden overscroll-contain bg-slate-50/40 p-2.5 sm:p-4"
                  >
                    {(() => {
                      const threadMessages = messages.filter(
                        m => m?.id && (!m.conversationId || m.conversationId === activeConversation.id)
                      );
                      const supplierReplies = threadMessages.filter(m => m.senderRole === 'supplier');
                      const lastSupplierReplyMs = supplierReplies.reduce((maxMs, m) => {
                        const t = new Date(m.createdAt).getTime();
                        return Number.isFinite(t) && t > maxMs ? t : maxMs;
                      }, 0);
                      const hasVerifiedLogin = Boolean(threadInsight?.hasVerifiedLogin);
                      const verifiedReadIdsSet = new Set<string>(threadInsight?.verifiedMessageIds || []);
                      const hasAnyUnconfirmedDbRead = threadMessages.some(m => {
                        if (m.senderRole !== 'buyer_identity' || !m.isRead) return false;
                        const msgCreatedMs = new Date(m.createdAt).getTime();
                        const confirmed =
                          verifiedReadIdsSet.has(m.id) ||
                          hasVerifiedLogin ||
                          (lastSupplierReplyMs > 0 && msgCreatedMs <= lastSupplierReplyMs);
                        return !confirmed;
                      });
                      const alertReceiptsMap = threadInsight?.emailAlertReceiptsByMsgId || {};
                      const buyerAlertMsgs = threadMessages.filter(
                        m => m.senderRole === 'buyer_identity' && (m.emailAlertSent || Boolean(alertReceiptsMap[m.id]))
                      );
                      const verifiedAlertsCount = buyerAlertMsgs.filter(
                        m => alertReceiptsMap[m.id]?.supplierMailAccepted && alertReceiptsMap[m.id]?.adminCopyAccepted
                      ).length;
                      const unverifiedAlertsCount = buyerAlertMsgs.length - verifiedAlertsCount;

                      return (
                        <div
                          data-testid="real-supplier-login-insight"
                          className={`rounded-xl border px-2.5 py-1.5 sm:px-3 sm:py-2 text-[10.5px] sm:text-[11px] leading-snug ${
                            hasVerifiedLogin || supplierReplies.length > 0
                              ? 'border-emerald-200 bg-emerald-50/80 text-emerald-900'
                              : 'border-amber-200 bg-amber-50/90 text-amber-950'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <span className="font-bold">
                              {hasVerifiedLogin
                                ? threadInsight?.isCurrentlyOnline
                                  ? `Verified Supplier Session Active (${activeConversation.supplierEmail || activeConversation.supplierName})`
                                  : `Verified Supplier Login Recorded: ${new Date(threadInsight?.lastLoginAt || '').toLocaleString()}`
                                : supplierReplies.length > 0
                                  ? `Supplier Replied in Thread (${new Date(lastSupplierReplyMs).toLocaleString()})`
                                  : `No Supplier Login Recorded Yet (${activeConversation.supplierEmail || activeConversation.supplierName})`}
                            </span>
                            <span className="text-[10px] font-semibold opacity-90">
                              {buyerAlertMsgs.length === 0
                                ? 'No email alert triggered yet'
                                : unverifiedAlertsCount > 0
                                  ? `DB Flag Only: ${unverifiedAlertsCount} unverified (0 admin copy) • ${verifiedAlertsCount} verified`
                                  : `Verified Alerts: ${verifiedAlertsCount} (Supplier + Admin Copy)`}
                            </span>
                          </div>
                          {!hasVerifiedLogin && supplierReplies.length === 0 && (
                            <p className="mt-1 hidden sm:block text-[10.5px] text-amber-900/90">
                              {hasAnyUnconfirmedDbRead
                                ? '0 supplier logins and 0 supplier replies recorded. Earlier DB read flag without a supplier login is shown below as Sent (Unconfirmed) instead of Seen.'
                                : '0 supplier logins and 0 supplier replies recorded. Message status reflects actual delivery only until the supplier signs in or replies.'}
                            </p>
                          )}
                        </div>
                      );
                    })()}

                    {loadingMessages ? (
                      <div className="flex items-center justify-center py-12 text-xs text-slate-500">
                        <Loader2 className="mr-2 h-4 w-4 animate-spin text-blue-600" /> Loading chat history...
                      </div>
                    ) : messages.filter(m => m?.id && (!m.conversationId || m.conversationId === activeConversation.id)).length === 0 ? (
                      <div className="flex h-full flex-col items-center justify-center py-10 text-center text-slate-400">
                        <p className="text-xs font-semibold text-slate-600">
                          No messages yet with {activeConversation.supplierCompany || activeConversation.supplierName}
                        </p>
                        <p className="mt-1 text-[11px]">
                          Send an opening inquiry as {activeFullIdentity?.buyerName || 'this buyer identity'} or share product specs / PDF / video below.
                        </p>
                      </div>
                    ) : (
                      (() => {
                        const threadMessages = messages.filter(
                          m => m?.id && (!m.conversationId || m.conversationId === activeConversation.id)
                        );
                        const supplierReplies = threadMessages.filter(m => m.senderRole === 'supplier');
                        const lastSupplierReplyMs = supplierReplies.reduce((maxMs, m) => {
                          const t = new Date(m.createdAt).getTime();
                          return Number.isFinite(t) && t > maxMs ? t : maxMs;
                        }, 0);
                        const hasVerifiedLogin = Boolean(threadInsight?.hasVerifiedLogin);
                        const lastLoginMs = threadInsight?.lastLoginAt
                          ? new Date(threadInsight.lastLoginAt).getTime()
                          : 0;
                        const verifiedReadIdsSet = new Set<string>(threadInsight?.verifiedMessageIds || []);

                        return threadMessages.map(msg => {
                          const isBuyerIdentity = msg.senderRole === 'buyer_identity';
                          const msgCreatedMs = new Date(msg.createdAt).getTime();
                          const readAtMs = msg.readAt ? new Date(msg.readAt).getTime() : 0;
                          const isConfirmedSupplierRead = Boolean(
                            msg.isRead &&
                              (verifiedReadIdsSet.has(msg.id) ||
                                (hasVerifiedLogin &&
                                  lastLoginMs > 0 &&
                                  (!readAtMs || lastLoginMs <= readAtMs + 60000)) ||
                                (lastSupplierReplyMs > 0 && msgCreatedMs <= lastSupplierReplyMs))
                          );
                          const isUnconfirmedRead = Boolean(isBuyerIdentity && msg.isRead && !isConfirmedSupplierRead);

                          return (
                            <div
                              key={msg.id}
                              data-chat-message-id={msg.id}
                              className={`flex min-w-0 ${isBuyerIdentity ? 'justify-end' : 'justify-start'}`}
                            >
                              <div
                                className={`min-w-0 max-w-[90%] rounded-2xl px-3 sm:px-3.5 py-2 sm:py-2.5 shadow-xs sm:max-w-[75%] overflow-hidden ${
                                  isBuyerIdentity
                                    ? 'rounded-br-sm bg-blue-600 text-white print:border print:border-blue-300 print:bg-blue-50 print:text-slate-900'
                                    : 'rounded-bl-sm border border-slate-200 bg-white text-slate-900'
                                }`}
                              >
                                <div className={`mb-1 flex flex-wrap items-center gap-1.5 text-[10px] font-bold ${isBuyerIdentity ? 'text-blue-100 print:text-blue-800' : 'text-slate-500'}`}>
                                  <span>
                                    {isBuyerIdentity
                                      ? `${activeFullIdentity?.buyerName || activeConversation.identity?.buyerName || 'Buyer Identity'}`
                                      : activeConversation.supplierName}
                                  </span>
                                  {isBuyerIdentity && (
                                    <span className="inline-flex items-center gap-0.5 rounded bg-emerald-400/25 px-1 py-0.2 text-[9px] font-extrabold text-emerald-100">
                                      <ShieldCheck className="h-2.5 w-2.5" /> Verified Buyer
                                    </span>
                                  )}
                                  <span>•</span>
                                  <span>{formatChatTime(msg.createdAt)}</span>
                                </div>

                                <ChatMediaBubbleContent message={msg} isOwnMessage={isBuyerIdentity} />

                                {msg.messageText && (
                                  <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">
                                    {msg.messageText}
                                  </p>
                                )}

                                {isBuyerIdentity ? (
                                  <div className="mt-1 flex flex-wrap items-center justify-end gap-2">
                                    {(() => {
                                      const alertReceipt = threadInsight?.emailAlertReceiptsByMsgId?.[msg.id];
                                      const hasAnyAlert = Boolean(msg.emailAlertSent || alertReceipt);
                                      const isFullyVerified = Boolean(
                                        alertReceipt?.supplierMailAccepted && alertReceipt?.adminCopyAccepted
                                      );
                                      const isReverifying = reverifyingMsgId === msg.id;
                                      const supplierTarget =
                                        alertReceipt?.supplierEmail || activeConversation.supplierEmail || 'supplier';
                                      const adminList = (
                                        alertReceipt?.adminCopyRecipients ||
                                        threadInsight?.adminAlertRecipients ||
                                        []
                                      ).join(', ');

                                      if (!hasAnyAlert) {
                                        return (
                                          <button
                                            type="button"
                                            disabled={isReverifying}
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              void handleReverifyMessageAlert(msg);
                                            }}
                                            className="inline-flex items-center gap-1 rounded bg-white/15 px-1.5 py-0.5 text-[10px] font-bold text-blue-100 hover:bg-white/25 disabled:opacity-60"
                                            title={`Immediately email ${supplierTarget} + Admin Copy regarding this buyer message`}
                                          >
                                            <BellRing className="h-2.5 w-2.5 shrink-0" />
                                            <span>{isReverifying ? 'Sending Email...' : `Email ${supplierTarget}`}</span>
                                          </button>
                                        );
                                      }

                                      return (
                                        <span
                                          className={`inline-flex flex-wrap items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                            isFullyVerified
                                              ? 'bg-emerald-400/25 text-emerald-100'
                                              : 'bg-amber-400/20 text-amber-100'
                                          }`}
                                          title={
                                            alertReceipt
                                              ? `To: ${supplierTarget} (${alertReceipt.supplierMailAccepted ? 'Accepted' : 'Failed'}) | Admin Copy: ${adminList} (${alertReceipt.adminCopyAccepted ? 'Accepted' : 'Failed'}) | Mode: ${alertReceipt.deliveryMode} | At: ${new Date(alertReceipt.sentAt).toLocaleString()}${alertReceipt.error ? ` | Error: ${alertReceipt.error}` : ''}`
                                              : `DB flag at ${msg.emailAlertSentAt || 'unknown'}: PHP mail() ran without SMTP verification or Admin Copy (${supplierTarget} only). Click Re-verify to send to both Supplier + Admin Copy.`
                                          }
                                        >
                                          <BellRing className="h-2.5 w-2.5 shrink-0" />
                                          {isFullyVerified ? (
                                            <span>
                                              Verified Alert → {supplierTarget} + Admin Copy
                                            </span>
                                          ) : alertReceipt ? (
                                            <span>
                                              Alert Partial ({supplierTarget}: {alertReceipt.supplierMailAccepted ? 'OK' : 'Fail'}, Admin Copy: {alertReceipt.adminCopyAccepted ? 'OK' : 'Fail'})
                                            </span>
                                          ) : (
                                            <span>
                                              Unverified PHP Alert → {supplierTarget} (0 Admin Copy)
                                            </span>
                                          )}
                                          <button
                                            type="button"
                                            disabled={isReverifying}
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              void handleReverifyMessageAlert(msg);
                                            }}
                                            className="ml-1 rounded bg-white/20 px-1.5 py-0.2 text-[9px] font-extrabold text-white hover:bg-white/30 disabled:opacity-60"
                                          >
                                            {isReverifying
                                              ? 'Sending...'
                                              : isFullyVerified
                                                ? 'Resend'
                                                : 'Re-verify & Copy Admin'}
                                          </button>
                                        </span>
                                      );
                                    })()}
                                    <MessageReadStatus
                                      isRead={isConfirmedSupplierRead}
                                      readAt={isConfirmedSupplierRead ? msg.readAt : undefined}
                                      unconfirmedRead={isUnconfirmedRead}
                                      variant="bubble"
                                      recipientLabel="supplier"
                                    />
                                  </div>
                                ) : (
                                  <div className="mt-1 flex items-center justify-end gap-2 text-[10px] text-slate-400">
                                    {msg.emailAlertSent && (
                                      <span className="inline-flex items-center gap-1 rounded bg-amber-50 px-1.5 py-0.5 font-semibold text-amber-700 border border-amber-200">
                                        <BellRing className="h-2.5 w-2.5" /> 1m Admin Alert Sent
                                      </span>
                                    )}
                                    <span>{msg.isRead ? 'Seen' : 'Unseen'}</span>
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        });
                      })()
                    )}
                    <div ref={messagesEndRef} />
                  </div>

                  {/* Quick Action Bar for ICPO & Trade Heaven Ads/Banner Intro (Desktop/Tablet; on phones these live inside the top Options sheet to save vertical room above the keyboard) */}
                  <div className="hidden sm:flex shrink-0 items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/80 px-3 py-1.5 overflow-x-auto no-scrollbar">
                    <span className="hidden md:inline text-[11px] text-slate-500">
                      1-min unseen email alert active — supplier + Admin Copy emailed automatically if unread after 60s.
                    </span>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        disabled={sendingAdMail || !activeConversation.supplierEmail}
                        onClick={() => void handleSendAdsLiveMail()}
                        className="inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-800 hover:bg-blue-100 disabled:opacity-50 transition cursor-pointer"
                        title="Send 'Your Ad Campaign is Live / Successful' email to this supplier + Admin Copy to all admins"
                      >
                        {sendingAdMail ? <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" /> : <Megaphone className="h-3.5 w-3.5 text-blue-600" />}
                        <span>Send Ads Live Mail</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenSendIcpoModal(activeConversation.identityId, activeConversation.supplierId)}
                        className="inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100 transition cursor-pointer"
                      >
                        <FileText className="h-3.5 w-3.5 text-emerald-600" />
                        <span>Send ICPO + Ads/Banner Intro</span>
                      </button>
                    </div>
                  </div>

                  {/* International Trade Reply Suggestions Bar */}
                  <TradeChatSuggestionsBar
                    context={{
                      supplierName: activeConversation.supplierName || activeConversation.supplierCompany || 'Supplier',
                      supplierCompany: activeConversation.supplierCompany || activeConversation.supplierName || 'your company',
                      buyerName: activeFullIdentity?.buyerName || activeConversation.identity?.buyerName || 'Authorized Buyer',
                      buyerCompany: activeFullIdentity?.companyName || activeConversation.identity?.companyName || 'our company',
                      buyerTitle: activeFullIdentity?.title || activeConversation.identity?.title || '',
                      destinationPort: activeFullIdentity?.destinationPort || activeConversation.identity?.destinationPort || '',
                      productInterest: activeFullIdentity?.productInterest || activeConversation.identity?.productInterest || '',
                      lastMessageText: messages.length > 0 ? messages[messages.length - 1]?.messageText || '' : '',
                      lastSenderRole: messages.length > 0 ? messages[messages.length - 1]?.senderRole || '' : ''
                    }}
                    onInsert={text => setComposerDraft({ text, nonce: Date.now() })}
                  />

                  {/* Rich Media Composer */}
                  <ChatMediaComposer
                    sending={sendingMessage}
                    externalDraft={composerDraft}
                    placeholder={`Reply as ${activeFullIdentity?.buyerName || activeConversation.identity?.buyerName || 'Buyer'}...`}
                    onSend={handleSendAdminMessage}
                  />
                </>
              )}
            </div>
            </>
          );

          return isChatFullscreen && typeof document !== 'undefined'
            ? createPortal(chatPanelContent, document.body)
            : chatPanelContent;
        })()}
      </div>

      {/* Create / Edit Buyer Identity Modal */}
      {personaModalOpen && (
        <div
          className="fixed inset-0 z-[10040] flex items-end sm:items-center justify-center bg-slate-950/60 p-0 sm:p-4 backdrop-blur-xs"
          onClick={() => setPersonaModalOpen(false)}
        >
          <div
            className="flex max-h-[94dvh] sm:max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl bg-white shadow-2xl"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex shrink-0 items-center justify-between border-b border-slate-200 bg-slate-50 px-4 sm:px-5 py-3.5 sm:py-4">
              <div className="flex items-center gap-2 min-w-0">
                <Globe className="h-5 w-5 shrink-0 text-blue-600" />
                <h3 className="truncate text-sm sm:text-base font-extrabold text-slate-900">
                  {personaForm.id ? 'Edit Buyer Identity' : 'Create New Buyer Identity'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPersonaModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSavePersona} className="flex-1 space-y-3.5 overflow-y-auto p-4 sm:p-5">
              {personaError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                  {personaError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Buyer Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={personaForm.buyerName}
                    onChange={e => setPersonaForm(p => ({ ...p, buyerName: e.target.value }))}
                    placeholder="e.g., Marcus Vance"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Company / Import Firm Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={personaForm.companyName}
                    onChange={e => setPersonaForm(p => ({ ...p, companyName: e.target.value }))}
                    placeholder="e.g., Pacific Timber & Stone LLC"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Country *
                  </label>
                  <input
                    type="text"
                    required
                    value={personaForm.country}
                    onChange={e => setPersonaForm(p => ({ ...p, country: e.target.value }))}
                    placeholder="e.g., United States"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    City / Port
                  </label>
                  <input
                    type="text"
                    value={personaForm.city}
                    onChange={e => setPersonaForm(p => ({ ...p, city: e.target.value }))}
                    placeholder="e.g., Seattle, WA"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Phone / WhatsApp Number
                  </label>
                  <input
                    type="text"
                    value={personaForm.phone}
                    onChange={e => setPersonaForm(p => ({ ...p, phone: e.target.value }))}
                    placeholder="e.g., +1 206-555-0194"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Business Email Address
                  </label>
                  <input
                    type="email"
                    value={personaForm.email}
                    onChange={e => setPersonaForm(p => ({ ...p, email: e.target.value }))}
                    placeholder="e.g., marcus.vance@pacifictimberstone.com"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Product Interest / Category
                </label>
                <input
                  type="text"
                  value={personaForm.productInterest}
                  onChange={e => setPersonaForm(p => ({ ...p, productInterest: e.target.value }))}
                  placeholder="e.g., Black Jade, Minerals, Industrial Stone"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Exact Street / Port Warehouse Address (Hidden by default)
                </label>
                <div className="relative">
                  <MapPin className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={personaForm.address}
                    onChange={e => setPersonaForm(p => ({ ...p, address: e.target.value }))}
                    placeholder="e.g., 1420 Harbor Island Way, Suite 410, Seattle, WA"
                    className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Signatory Title / Role
                  </label>
                  <input
                    type="text"
                    value={personaForm.title}
                    onChange={e => setPersonaForm(p => ({ ...p, title: e.target.value }))}
                    placeholder="e.g., President & CEO"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Official Website
                  </label>
                  <input
                    type="text"
                    value={personaForm.website}
                    onChange={e => setPersonaForm(p => ({ ...p, website: e.target.value }))}
                    placeholder="e.g., www.jeljapanenterpriseltd.info"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Company Reg. No.
                  </label>
                  <input
                    type="text"
                    value={personaForm.companyRegNo}
                    onChange={e => setPersonaForm(p => ({ ...p, companyRegNo: e.target.value }))}
                    placeholder="e.g., C2014081201614"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    VAT Reg. No.
                  </label>
                  <input
                    type="text"
                    value={personaForm.vatRegNo}
                    onChange={e => setPersonaForm(p => ({ ...p, vatRegNo: e.target.value }))}
                    placeholder="e.g., 129222"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Nominated Destination Port
                  </label>
                  <input
                    type="text"
                    value={personaForm.destinationPort}
                    onChange={e => setPersonaForm(p => ({ ...p, destinationPort: e.target.value }))}
                    placeholder="e.g., Port of Point Lisas, Trinidad & Tobago"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    ICPO PDF Path / URL
                  </label>
                  <input
                    type="text"
                    value={personaForm.icpoPdfUrl}
                    onChange={e => setPersonaForm(p => ({ ...p, icpoPdfUrl: e.target.value }))}
                    placeholder="/assets/aistudio/..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
                <button
                  type="button"
                  onClick={() => setPersonaModalOpen(false)}
                  className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPersona}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-700 disabled:bg-slate-300"
                >
                  {savingPersona && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>{personaForm.id ? 'Save Changes' : 'Save Buyer Identity'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Send ICPO & Chat with Supplier Modal */}
      {icpoModalOpen && (() => {
        const selectedIdent = identities.find(i => i.id === icpoIdentityId) || null;
        const selectedSupp = suppliers.find(s => s.id === icpoSupplierId) || null;
        const isSelectedJel =
          selectedIdent?.id === JEL_JAPAN_IDENTITY_ID ||
          String(selectedIdent?.companyName || '').toLowerCase().includes('jel japan');
        const pdfUrl = selectedIdent?.icpoPdfUrl || (isSelectedJel ? JEL_JAPAN_ICPO_PDF_URL : '');
        const pdfName = selectedIdent?.icpoPdfName || (isSelectedJel ? JEL_JAPAN_ICPO_PDF_NAME : '');

        return (
          <div
            className="fixed inset-0 z-[10040] flex items-end sm:items-center justify-center bg-slate-950/60 p-0 sm:p-4 backdrop-blur-xs"
            onClick={() => setIcpoModalOpen(false)}
          >
            <div
              className="flex max-h-[94dvh] sm:max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl bg-white shadow-2xl"
              onClick={e => e.stopPropagation()}
            >
              <div className="flex shrink-0 items-center justify-between border-b border-slate-200 bg-slate-900 px-4 sm:px-5 py-3.5 text-white">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white">
                    <FileText className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="truncate text-sm sm:text-base font-extrabold">
                      Send ICPO &amp; Start Chat as Verified Buyer
                    </h3>
                    <p className="truncate text-[11px] text-slate-300">
                      Attach official ICPO PDF, mention Trade Heaven ads/banner, and auto-alert supplier in 1 min if unseen.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIcpoModalOpen(false)}
                  className="rounded-lg p-1 text-slate-300 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <form onSubmit={handleConfirmSendIcpo} className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
                {icpoError && (
                  <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                    {icpoError}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      Verified Buyer Identity *
                    </label>
                    <select
                      value={icpoIdentityId}
                      onChange={e => {
                        const nextId = e.target.value;
                        setIcpoIdentityId(nextId);
                        const nextIdent = identities.find(i => i.id === nextId) || null;
                        setIcpoMessageText(
                          buildAdsAndBannerIcpoMessage(selectedSupp?.name || selectedSupp?.companyName || 'Team', nextIdent)
                        );
                      }}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base sm:text-xs font-semibold text-slate-800 focus:border-blue-500 focus:outline-none"
                    >
                      {identities.map(i => (
                        <option key={i.id} value={i.id}>
                          {getCountryFlag(i.country)} {i.buyerName} — {i.companyName} (Verified)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      Choose Target Supplier *
                    </label>
                    <select
                      value={icpoSupplierId}
                      onChange={e => {
                        const nextSuppId = e.target.value;
                        setIcpoSupplierId(nextSuppId);
                        const nextSupp = suppliers.find(s => s.id === nextSuppId);
                        setIcpoMessageText(
                          buildAdsAndBannerIcpoMessage(nextSupp?.name || nextSupp?.companyName || 'Team', selectedIdent)
                        );
                      }}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base sm:text-xs font-semibold text-slate-800 focus:border-blue-500 focus:outline-none"
                    >
                      <option value="">-- Select Supplier --</option>
                      {suppliers.map(s => (
                        <option key={s.id} value={s.id}>
                          {s.name} — {s.companyName} ({s.country})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Attached ICPO PDF Preview Card (Never shows another buyer's PDF) */}
                {pdfUrl ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-rose-100 text-rose-600">
                        <FileText className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-slate-900">{pdfName || 'Attached ICPO PDF'}</p>
                        <p className="text-[11px] font-semibold text-emerald-700">
                          {isSelectedJel
                            ? 'Official Signed ICPO + Annex A (Inc. Cert.) & Annex B (VAT Cert.)'
                            : `ICPO PDF linked to ${selectedIdent?.companyName || 'this buyer identity'}`}
                        </p>
                      </div>
                    </div>
                    <a
                      href={pdfUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100"
                    >
                      <ExternalLink className="h-3.5 w-3.5" /> Preview PDF
                    </a>
                  </div>
                ) : (
                  <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-[11px] font-semibold text-amber-900">
                    No ICPO PDF is attached to {selectedIdent?.buyerName || 'this buyer identity'} yet — message will be sent without attaching another company&rsquo;s PDF.
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Chat Message to Supplier (Mentions Trade Heaven Ads &amp; Banner)
                  </label>
                  <textarea
                    rows={8}
                    required
                    value={icpoMessageText}
                    onChange={e => setIcpoMessageText(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3 text-base sm:text-xs leading-relaxed text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                  <label className="flex items-start gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={icpoRevealCompany}
                      onChange={e => setIcpoRevealCompany(e.target.checked)}
                      className="mt-0.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                    />
                    <span className="text-slate-700">
                      <strong>Share Buyer Company &amp; KYB Details</strong> immediately with this supplier (so they see{' '}
                      {selectedIdent?.companyName || 'this buyer company'}
                      {selectedIdent?.companyRegNo ? `, Reg No. ${selectedIdent.companyRegNo}` : ''}
                      {selectedIdent?.vatRegNo ? `, VAT Reg. No. ${selectedIdent.vatRegNo}` : ''}, and Verified status).
                    </span>
                  </label>
                  <label className={`flex items-start gap-2 ${selectedSupp?.email ? 'cursor-pointer' : 'opacity-50 cursor-not-allowed'}`}>
                    <input
                      type="checkbox"
                      disabled={!selectedSupp?.email}
                      checked={icpoAlsoEmail && Boolean(selectedSupp?.email)}
                      onChange={e => setIcpoAlsoEmail(e.target.checked)}
                      className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span className="text-slate-700">
                      <strong>Also email this ICPO right now</strong> to {selectedSupp?.email || '(no email on file)'} (even if unchecked, an email alert is automatically sent after <strong>1 minute</strong> if the supplier hasn&rsquo;t seen the chat message).
                    </span>
                  </label>
                </div>

                <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
                  <button
                    type="button"
                    onClick={() => setIcpoModalOpen(false)}
                    className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={sendingIcpo || !icpoSupplierId}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 disabled:bg-slate-300"
                  >
                    {sendingIcpo ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                    <span>{sendingIcpo ? 'Sending ICPO...' : 'Send ICPO & Open Chat'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
