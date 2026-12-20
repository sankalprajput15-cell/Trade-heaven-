import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AuthUser, ChatConversation, MultiChatMessage } from '../../types';
import {
  consumeInboxConversationFocus,
  fetchChatConversations,
  fetchChatMessages,
  markChatMessagesRead,
  mergeMessagesChronologically,
  sendChatMessage,
  subscribeMultiIdentityChatEvents,
  toggleChatVisibility
} from '../../services/multiIdentityChatService';
import { ChatMediaBubbleContent } from '../chat/ChatMediaBubbleContent';
import { ChatMediaComposer, ChatMediaSendPayload } from '../chat/ChatMediaComposer';
import { MessageReadStatus } from '../chat/MessageReadStatus';
import { setupChatViewportReadObserver } from '../../utils/chatViewportReadObserver';
import {
  AlertTriangle,
  BadgeCheck,
  Building2,
  Crown,
  Eye,
  EyeOff,
  Loader2,
  Mail,
  MapPin,
  MessagesSquare,
  Phone,
  RefreshCw,
  Search,
  ShieldCheck,
  UserCheck
} from 'lucide-react';
import {
  fetchSupplierDailyMessageQuota,
  FREE_MEMBER_DAILY_MESSAGE_LIMIT,
  getLocalFreeMemberMessageQuota,
  isFreeTierSupplierUser,
  recordLocalFreeMemberMessageSend,
  SupplierDailyMessageQuota
} from '../../services/freeLeadService';

interface SupplierMessagesInboxProps {
  currentUser: AuthUser | null;
}

type ThreadPerspective = 'supplier' | 'buyer';

interface ScopedConversation extends ChatConversation {
  myPerspective: ThreadPerspective;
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
  'trinidad and tobago': '🇹🇹',
  poland: '🇵🇱'
};

function getFlag(country?: string): string {
  return COUNTRY_FLAG_MAP[String(country || '').trim().toLowerCase()] || '🌐';
}

function formatMessageTime(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  if (
    d.getDate() === now.getDate() &&
    d.getMonth() === now.getMonth() &&
    d.getFullYear() === now.getFullYear()
  ) {
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export const SupplierMessagesInbox: React.FC<SupplierMessagesInboxProps> = ({ currentUser }) => {
  const [conversations, setConversations] = useState<ScopedConversation[]>([]);
  const [selectedConvId, setSelectedConvId] = useState<string>('');
  const [messages, setMessages] = useState<MultiChatMessage[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [inboxFilter, setInboxFilter] = useState<'all' | 'buyer' | 'supplier'>('all');
  const [loadingThreads, setLoadingThreads] = useState(true);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [sending, setSending] = useState(false);
  const [togglingVisibility, setTogglingVisibility] = useState(false);
  const [dailyQuota, setDailyQuota] = useState<SupplierDailyMessageQuota | null>(null);

  const selectedConvIdRef = useRef<string>('');
  selectedConvIdRef.current = selectedConvId;
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const messagesContainerRef = useRef<HTMLDivElement | null>(null);

  const userId = currentUser?.id || '';
  const userEmail = (currentUser?.email || '').trim().toLowerCase();
  const userCompany = (currentUser?.companyName || '').trim();
  const userAuthToken = currentUser?.token;
  const userRoleUpper = String(currentUser?.role || '').toUpperCase();
  const isAuthenticatedUser = Boolean(currentUser && (userId || userEmail) && userRoleUpper !== 'ADMIN');
  const isFreeMember = Boolean(isAuthenticatedUser && isFreeTierSupplierUser(currentUser));

  const conversationsRef = useRef<ScopedConversation[]>([]);
  conversationsRef.current = conversations;

  const doesUserMatchConv = useCallback(
    (conv: ScopedConversation | null | undefined): boolean => {
      if (!conv || !isAuthenticatedUser) return false;
      if (conv.myPerspective === 'buyer') {
        const idnEmail = String(conv.identity?.email || '').trim().toLowerCase();
        const idnComp = String(conv.identity?.companyName || '').trim().toLowerCase();
        const normComp = userCompany.toLowerCase();
        if (userEmail && idnEmail && idnEmail === userEmail) return true;
        if (normComp.length >= 3 && idnComp && idnComp === normComp) return true;
        if (userId && conv.identityId && conv.identityId === userId) return true;
        return false;
      }
      if (userEmail && conv.supplierEmail && conv.supplierEmail.trim().toLowerCase() === userEmail) {
        return true;
      }
      if (userId && conv.supplierId) {
        if (conv.supplierId === userId) return true;
        const normConv = conv.supplierId.replace(/^(supp-|user-supplier-)/i, '');
        const normUser = userId.replace(/^(supp-|user-supplier-)/i, '');
        if (normConv && normUser && normConv === normUser) return true;
      }
      return false;
    },
    [isAuthenticatedUser, userEmail, userId, userCompany]
  );

  const loadMessages = useCallback(
    async (convId: string, silent = false) => {
      if (!convId || !isAuthenticatedUser) {
        setMessages([]);
        return;
      }
      if (!silent) setLoadingMsgs(true);
      try {
        const matchedConv = conversationsRef.current.find(c => c.id === convId);
        const readerRole = matchedConv?.myPerspective === 'buyer' ? 'buyer_identity' : 'supplier';
        const canMarkRead = Boolean(
          (matchedConv?.myPerspective === 'buyer' || userAuthToken) && doesUserMatchConv(matchedConv)
        );
        const list = await fetchChatMessages(
          convId,
          canMarkRead ? readerRole : undefined,
          userAuthToken
        );
        if (selectedConvIdRef.current !== convId) return;
        setMessages(prev => {
          const prevForConv = prev.filter(m => m.conversationId === convId);
          const merged = mergeMessagesChronologically(prevForConv, list, convId);
          if (
            prev.length === merged.length &&
            prev.every((m, idx) => m.id === merged[idx]?.id && m.isRead === merged[idx]?.isRead)
          ) {
            return prev;
          }
          return merged;
        });
        if (canMarkRead) {
          setConversations(prev =>
            prev.map(c => {
              if (c.id !== convId) return c;
              return c.myPerspective === 'buyer'
                ? { ...c, unreadForAdmin: 0, unreadCount: 0 }
                : { ...c, unreadForSupplier: 0, unreadCount: 0 };
            })
          );
        }
      } catch {
        // Keep existing messages on transient network error
      } finally {
        if (!silent) setLoadingMsgs(false);
      }
    },
    [isAuthenticatedUser, userAuthToken, doesUserMatchConv]
  );

  const loadConversations = useCallback(
    async (alsoReloadActiveMessages = false) => {
      if (!isAuthenticatedUser) {
        setConversations([]);
        setLoadingThreads(false);
        return;
      }
      try {
        const [supplierList, buyerList] = await Promise.all([
          fetchChatConversations({
            viewMode: 'supplier',
            supplierId: userId,
            supplierEmail: userEmail
          }),
          fetchChatConversations({
            viewMode: 'buyer',
            buyerId: userId,
            buyerEmail: userEmail,
            buyerCompany: userCompany
          })
        ]);

        const mergedMap = new Map<string, ScopedConversation>();
        for (const c of supplierList) {
          mergedMap.set(c.id, { ...c, myPerspective: 'supplier' });
        }
        for (const c of buyerList) {
          const existing = mergedMap.get(c.id);
          // If the user is registered as a BUYER or not the supplier on this thread, treat as buyer perspective
          if (!existing || userRoleUpper === 'BUYER') {
            mergedMap.set(c.id, { ...c, myPerspective: 'buyer' });
          }
        }

        const merged = Array.from(mergedMap.values()).sort(
          (a, b) => new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime()
        );

        conversationsRef.current = merged;
        setConversations(merged);

        const pendingFocus = consumeInboxConversationFocus();
        if (pendingFocus?.conversationId && merged.some(c => c.id === pendingFocus.conversationId)) {
          setSelectedConvId(pendingFocus.conversationId);
          setInboxFilter('all');
          await loadMessages(pendingFocus.conversationId, true);
        } else if (!selectedConvIdRef.current && merged.length > 0) {
          setSelectedConvId(merged[0].id);
        } else if (alsoReloadActiveMessages && selectedConvIdRef.current) {
          await loadMessages(selectedConvIdRef.current, true);
        }
      } catch {
        // Keep existing conversations on transient network error
      } finally {
        setLoadingThreads(false);
      }
    },
    [isAuthenticatedUser, userId, userEmail, userCompany, userRoleUpper, loadMessages]
  );

  useEffect(() => {
    void loadConversations();
  }, [loadConversations]);

  // Listen for direct inbox focus jumps triggered when clicking a message notification
  useEffect(() => {
    if (!isAuthenticatedUser) return;
    const onFocusConv = (e: Event) => {
      const detail = (e as CustomEvent<{ conversationId?: string }>).detail;
      const targetId = detail?.conversationId || consumeInboxConversationFocus()?.conversationId;
      if (!targetId) return;
      setInboxFilter('all');
      if (conversationsRef.current.some(c => c.id === targetId)) {
        setSelectedConvId(targetId);
        void loadMessages(targetId);
      } else {
        void loadConversations(true);
      }
    };
    window.addEventListener('tradeheaven_open_inbox_conversation', onFocusConv);
    return () => window.removeEventListener('tradeheaven_open_inbox_conversation', onFocusConv);
  }, [isAuthenticatedUser, loadConversations, loadMessages]);

  useEffect(() => {
    if (selectedConvId && isAuthenticatedUser) {
      setMessages(prev => prev.filter(m => m.conversationId === selectedConvId));
      void loadMessages(selectedConvId);
    } else {
      setMessages([]);
    }
  }, [selectedConvId, isAuthenticatedUser, loadMessages]);

  useEffect(() => {
    const container = messagesContainerRef.current;
    if (container) {
      container.scrollTop = container.scrollHeight;
    }
  }, [messages.length, selectedConvId]);

  // Viewport Intersection & Open Thread Read Observer
  useEffect(() => {
    const container = messagesContainerRef.current;
    const convId = selectedConvId;
    const matchedConv = conversations.find(c => c.id === convId);
    const isBuyerPerspective = matchedConv?.myPerspective === 'buyer';
    const readerRole = isBuyerPerspective ? 'buyer_identity' : 'supplier';
    const incomingSenderRole = isBuyerPerspective ? 'supplier' : 'buyer_identity';
    const canMarkRead = Boolean((isBuyerPerspective || userAuthToken) && doesUserMatchConv(matchedConv));
    if (!container || !convId || !canMarkRead) return;

    const cleanup = setupChatViewportReadObserver(
      container,
      convId,
      readerRole,
      () => {
        setMessages(prev =>
          prev.map(m =>
            m.senderRole === incomingSenderRole && !m.isRead
              ? { ...m, isRead: true, readAt: new Date().toISOString() }
              : m
          )
        );
        setConversations(prev =>
          prev.map(c => {
            if (c.id !== convId) return c;
            return isBuyerPerspective
              ? { ...c, unreadForAdmin: 0, unreadCount: 0 }
              : { ...c, unreadForSupplier: 0, unreadCount: 0 };
          })
        );
      },
      { authToken: userAuthToken, enabled: canMarkRead }
    );
    return cleanup;
  }, [selectedConvId, messages.length, conversations, userAuthToken, doesUserMatchConv]);

  // Mark incoming messages as read when tab regains visibility/focus
  useEffect(() => {
    const syncVisibleRead = () => {
      const convId = selectedConvIdRef.current;
      const matchedConv = conversationsRef.current.find(c => c.id === convId);
      const isBuyerPerspective = matchedConv?.myPerspective === 'buyer';
      if (
        !convId ||
        document.visibilityState !== 'visible' ||
        (!isBuyerPerspective && !userAuthToken) ||
        !doesUserMatchConv(matchedConv)
      ) {
        return;
      }
      const readerRole = isBuyerPerspective ? 'buyer_identity' : 'supplier';
      const incomingSenderRole = isBuyerPerspective ? 'supplier' : 'buyer_identity';
      const hasUnreadIncoming = messages.some(m => m.senderRole === incomingSenderRole && !m.isRead);
      if (hasUnreadIncoming) {
        void markChatMessagesRead(convId, readerRole, userAuthToken)
          .then(res => {
            if (res?.skippedUnauthenticated) return;
            setMessages(prev =>
              prev.map(m =>
                m.senderRole === incomingSenderRole && !m.isRead
                  ? { ...m, isRead: true, readAt: new Date().toISOString() }
                  : m
              )
            );
            setConversations(prev =>
              prev.map(c => {
                if (c.id !== convId) return c;
                return isBuyerPerspective
                  ? { ...c, unreadForAdmin: 0, unreadCount: 0 }
                  : { ...c, unreadForSupplier: 0, unreadCount: 0 };
              })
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
  }, [messages, userAuthToken, doesUserMatchConv]);

  // Real-time subscription (WS + SSE + BroadcastChannel)
  useEffect(() => {
    if (!isAuthenticatedUser) return;
    const unsub = subscribeMultiIdentityChatEvents(evt => {
      if (evt.type === 'chat:connected') {
        void loadConversations(true);
      } else if (evt.type === 'chat:new_message') {
        const msg: MultiChatMessage | undefined = evt.payload?.message;
        const convId = String(evt.payload?.conversationId || msg?.conversationId || '');
        if (convId && convId === selectedConvIdRef.current && msg) {
          const matchedConv = conversationsRef.current.find(c => c.id === convId);
          const isBuyerPerspective = matchedConv?.myPerspective === 'buyer';
          const readerRole = isBuyerPerspective ? 'buyer_identity' : 'supplier';
          const incomingSenderRole = isBuyerPerspective ? 'supplier' : 'buyer_identity';
          const canMarkRead = Boolean((isBuyerPerspective || userAuthToken) && doesUserMatchConv(matchedConv));
          const isIncomingAndVisible =
            canMarkRead && msg.senderRole === incomingSenderRole && document.visibilityState === 'visible';
          const normalizedMsg: MultiChatMessage = isIncomingAndVisible
            ? { ...msg, isRead: true, readAt: new Date().toISOString() }
            : msg;
          setMessages(prev =>
            prev.some(m => m.id === normalizedMsg.id) ? prev : [...prev, normalizedMsg]
          );
          if (isIncomingAndVisible) {
            void markChatMessagesRead(convId, readerRole, userAuthToken).catch(() => {});
          }
        }
        void loadConversations();
      } else if (
        evt.type === 'chat:visibility_updated' ||
        evt.type === 'chat:conversation_created' ||
        evt.type === 'chat:identity_updated'
      ) {
        void loadConversations(true);
      } else if (evt.type === 'chat:messages_read') {
        const convId = String(evt.payload?.conversationId || '');
        const readSenderRole = String(evt.payload?.readSenderRole || '');
        const readAt = evt.payload?.readAt ? String(evt.payload.readAt) : new Date().toISOString();
        const targetSenderRole =
          readSenderRole ||
          (evt.payload?.readerRole === 'buyer_identity' ? 'supplier' : 'buyer_identity');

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
              if (evt.payload?.readerRole === 'supplier') {
                return { ...c, ...updateLast, unreadForSupplier: 0 };
              }
              return { ...c, ...updateLast, unreadForAdmin: 0 };
            })
          );
        }
      }
    });
    return unsub;
  }, [isAuthenticatedUser, userAuthToken, doesUserMatchConv, loadConversations]);

  // Periodic & focus fallback sync
  useEffect(() => {
    if (!isAuthenticatedUser) return;
    const syncNow = () => {
      if (document.visibilityState === 'visible') {
        void loadConversations(true);
      }
    };
    const intervalId = window.setInterval(syncNow, 10000);
    window.addEventListener('focus', syncNow);
    document.addEventListener('visibilitychange', syncNow);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', syncNow);
      document.removeEventListener('visibilitychange', syncNow);
    };
  }, [isAuthenticatedUser, loadConversations]);

  const buyerThreadCount = useMemo(
    () => conversations.filter(c => c.myPerspective === 'buyer').length,
    [conversations]
  );
  const supplierThreadCount = useMemo(
    () => conversations.filter(c => c.myPerspective === 'supplier').length,
    [conversations]
  );

  const filteredConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return conversations.filter(c => {
      if (inboxFilter !== 'all' && c.myPerspective !== inboxFilter) return false;
      if (!q) return true;
      const idn = c.identity;
      return (
        (idn?.buyerName || '').toLowerCase().includes(q) ||
        (idn?.companyName || '').toLowerCase().includes(q) ||
        (idn?.country || '').toLowerCase().includes(q) ||
        (idn?.productInterest || '').toLowerCase().includes(q) ||
        (c.supplierName || '').toLowerCase().includes(q) ||
        (c.supplierCompany || '').toLowerCase().includes(q) ||
        (c.supplierCountry || '').toLowerCase().includes(q) ||
        (c.lastMessage || '').toLowerCase().includes(q)
      );
    });
  }, [conversations, searchQuery, inboxFilter]);

  const activeConv = useMemo(
    () => conversations.find(c => c.id === selectedConvId) || null,
    [conversations, selectedConvId]
  );

  const isReplyingAsBuyer = activeConv?.myPerspective === 'buyer';

  const totalUnread = useMemo(
    () =>
      conversations.reduce(
        (sum, c) => sum + (c.myPerspective === 'buyer' ? c.unreadForAdmin ?? 0 : c.unreadForSupplier ?? c.unreadCount ?? 0),
        0
      ),
    [conversations]
  );

  const refreshDailyQuota = useCallback(async () => {
    if (!isFreeMember) {
      setDailyQuota(null);
      return;
    }
    try {
      const q = await fetchSupplierDailyMessageQuota({
        supplierId: userId,
        supplierEmail: userEmail,
        conversationId: selectedConvIdRef.current || undefined,
        authToken: userAuthToken,
        user: currentUser
      });
      setDailyQuota(q);
    } catch {
      setDailyQuota(getLocalFreeMemberMessageQuota(currentUser));
    }
  }, [isFreeMember, userId, userEmail, userAuthToken, currentUser]);

  useEffect(() => {
    void refreshDailyQuota();
  }, [refreshDailyQuota, selectedConvId, messages.length]);

  useEffect(() => {
    if (!isFreeMember) return;
    const onQuotaEvt = () => {
      void refreshDailyQuota();
    };
    window.addEventListener('tradeheaven_free_message_quota_updated', onQuotaEvt);
    return () => {
      window.removeEventListener('tradeheaven_free_message_quota_updated', onQuotaEvt);
    };
  }, [isFreeMember, refreshDailyQuota]);

  const effectiveQuota = useMemo<SupplierDailyMessageQuota>(() => {
    const local = getLocalFreeMemberMessageQuota(currentUser);
    if (!isFreeMember) return dailyQuota || local;

    // Lifetime one-time count across all outgoing supplier messages
    const threadSupplierMsgs =
      activeConv?.myPerspective === 'supplier'
        ? messages.filter(m => m.senderRole === 'supplier').length
        : 0;

    const sentTotal = Math.max(
      dailyQuota?.sentToday ?? 0,
      local.sentToday,
      threadSupplierMsgs
    );
    const limit = dailyQuota?.dailyLimit ?? FREE_MEMBER_DAILY_MESSAGE_LIMIT;
    const remaining = Math.max(0, limit - sentTotal);
    return {
      ...(dailyQuota || local),
      isFreeMember: true,
      isOneTimeLimit: true,
      dailyLimit: limit,
      sentToday: sentTotal,
      remainingToday: remaining,
      isRestricted: sentTotal >= limit
    };
  }, [isFreeMember, currentUser, dailyQuota, messages, activeConv?.myPerspective]);

  // Free member quota only limits outgoing supplier messages — real buyers can always reply to incoming supplier quotes!
  const isMessageLimitReached = Boolean(!isReplyingAsBuyer && isFreeMember && effectiveQuota.isRestricted);

  const handleToggleMyContactVisibility = async (field: 'showPhone' | 'showEmail') => {
    if (!activeConv || activeConv.myPerspective !== 'buyer' || togglingVisibility) return;
    setTogglingVisibility(true);
    try {
      const nextVal = !activeConv[field];
      const updated = await toggleChatVisibility({
        conversationId: activeConv.id,
        [field]: nextVal
      });
      setConversations(prev =>
        prev.map(c =>
          c.id === activeConv.id
            ? { ...c, showPhone: updated.showPhone, showEmail: updated.showEmail, showCompany: updated.showCompany }
            : c
        )
      );
    } catch {
      // Ignore transient toggle errors
    } finally {
      setTogglingVisibility(false);
    }
  };

  const handleSendReply = async (payload: ChatMediaSendPayload) => {
    if (!activeConv) return;
    const senderRole = activeConv.myPerspective === 'buyer' ? 'buyer_identity' : 'supplier';

    if (senderRole === 'supplier' && isMessageLimitReached) {
      throw new Error(
        `One-time free buyer chat already used (${effectiveQuota.sentToday}/${effectiveQuota.dailyLimit || 1}). Upgrade to a Paid Membership to unlock unlimited buyer chats.`
      );
    }

    setSending(true);
    try {
      const items =
        payload.attachments && payload.attachments.length > 0
          ? payload.attachments
          : payload.mediaUrl
            ? [
                {
                  id: 'att-first',
                  mediaType: payload.mediaType,
                  mediaUrl: payload.mediaUrl,
                  mediaName: payload.mediaName,
                  mediaSize: payload.mediaSize
                }
              ]
            : [];

      if (items.length > 0) {
        const first = items[0];
        const sentFirst = await sendChatMessage({
          conversationId: activeConv.id,
          senderRole,
          supplierId: senderRole === 'supplier' ? userId : undefined,
          supplierEmail: senderRole === 'supplier' ? userEmail : undefined,
          authToken: userAuthToken,
          messageText: payload.messageText,
          mediaType: first.mediaType,
          mediaUrl: first.mediaUrl,
          mediaName: first.mediaName,
          mediaSize: first.mediaSize
        });
        setMessages(prev => (prev.some(m => m.id === sentFirst.id) ? prev : [...prev, sentFirst]));

        if (!(senderRole === 'supplier' && isFreeMember)) {
          for (let i = 1; i < items.length; i++) {
            const item = items[i];
            const sentExtra = await sendChatMessage({
              conversationId: activeConv.id,
              senderRole,
              supplierId: senderRole === 'supplier' ? userId : undefined,
              supplierEmail: senderRole === 'supplier' ? userEmail : undefined,
              authToken: userAuthToken,
              messageText: '',
              mediaType: item.mediaType,
              mediaUrl: item.mediaUrl,
              mediaName: item.mediaName,
              mediaSize: item.mediaSize
            });
            setMessages(prev => (prev.some(m => m.id === sentExtra.id) ? prev : [...prev, sentExtra]));
          }
        }
      } else {
        const sent = await sendChatMessage({
          conversationId: activeConv.id,
          senderRole,
          supplierId: senderRole === 'supplier' ? userId : undefined,
          supplierEmail: senderRole === 'supplier' ? userEmail : undefined,
          authToken: userAuthToken,
          messageText: payload.messageText,
          mediaType: 'none',
          mediaUrl: '',
          mediaName: '',
          mediaSize: 0
        });
        setMessages(prev => (prev.some(m => m.id === sent.id) ? prev : [...prev, sent]));
      }

      if (senderRole === 'supplier' && isFreeMember) {
        recordLocalFreeMemberMessageSend(currentUser, activeConv.id);
      }
      await Promise.all([loadConversations(), senderRole === 'supplier' ? refreshDailyQuota() : Promise.resolve()]);
    } catch (err) {
      if (senderRole === 'supplier' && isFreeMember) {
        void refreshDailyQuota();
      }
      throw err;
    } finally {
      setSending(false);
    }
  };

  if (!isAuthenticatedUser) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600 border border-blue-200">
          <ShieldCheck className="h-6 w-6" />
        </div>
        <h2 className="text-base font-extrabold text-slate-900">Sign in to access Trade Messages</h2>
        <p className="mx-auto mt-1.5 max-w-md text-xs text-slate-600">
          Sign in to your registered buyer or supplier account to view direct Buy Lead inquiries, exchange PDF/Word/Excel documents, and reply in real time.
        </p>
        <button
          type="button"
          onClick={() => window.dispatchEvent(new CustomEvent('tradeheaven_open_login'))}
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-blue-700 cursor-pointer"
        >
          <span>Sign In to Portal Messages</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white shadow-xs">
            <MessagesSquare className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-slate-900">
              Direct Trade Messages &amp; Buy Lead Inbox
              {totalUnread > 0 && (
                <span className="ml-2 rounded-full bg-rose-600 px-2 py-0.5 text-[11px] font-bold text-white">
                  {totalUnread} new
                </span>
              )}
            </h2>
            <p className="text-xs text-slate-500">
              Chat directly with verified buyers or reply to incoming supplier quotes on your Buy Leads. Share PDF, Word, Excel, photos &amp; videos.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void loadConversations(true)}
          className="inline-flex items-center gap-1.5 self-start rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:self-auto cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Refresh Inbox
        </button>
      </div>

      {/* Main Inbox Grid */}
      <div className="grid w-full min-w-0 grid-cols-1 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm lg:h-[min(74vh,680px)] lg:min-h-[520px] lg:grid-cols-12">
        {/* Left Thread List */}
        <div className="flex min-w-0 min-h-0 flex-col border-b border-slate-200 bg-slate-50/70 lg:col-span-4 lg:border-b-0 lg:border-r">
          <div className="border-b border-slate-200 bg-white p-3 space-y-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search buyer, supplier, company, product..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none"
              />
            </div>

            {(buyerThreadCount > 0 || supplierThreadCount > 0) && buyerThreadCount > 0 && supplierThreadCount > 0 && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setInboxFilter('all')}
                  className={`flex-1 rounded-lg px-2 py-1 text-[11px] font-bold transition cursor-pointer ${
                    inboxFilter === 'all' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  All ({conversations.length})
                </button>
                <button
                  type="button"
                  onClick={() => setInboxFilter('buyer')}
                  className={`flex-1 rounded-lg px-2 py-1 text-[11px] font-bold transition cursor-pointer ${
                    inboxFilter === 'buyer' ? 'bg-emerald-600 text-white' : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                  }`}
                >
                  My Buy Leads ({buyerThreadCount})
                </button>
                <button
                  type="button"
                  onClick={() => setInboxFilter('supplier')}
                  className={`flex-1 rounded-lg px-2 py-1 text-[11px] font-bold transition cursor-pointer ${
                    inboxFilter === 'supplier' ? 'bg-blue-600 text-white' : 'bg-blue-50 text-blue-700 hover:bg-blue-100'
                  }`}
                >
                  To Buyers ({supplierThreadCount})
                </button>
              </div>
            )}
          </div>

          <div className="flex-1 min-h-0 max-h-[260px] sm:max-h-[320px] lg:max-h-none divide-y divide-slate-200/70 overflow-y-auto overflow-x-hidden">
            {loadingThreads ? (
              <div className="flex items-center justify-center py-12 text-xs text-slate-500">
                <Loader2 className="mr-2 h-4 w-4 animate-spin text-blue-600" /> Loading conversations...
              </div>
            ) : filteredConversations.length === 0 ? (
              <div className="px-5 py-12 text-center">
                <MessagesSquare className="mx-auto mb-2 h-8 w-8 text-slate-300" />
                <p className="text-xs font-bold text-slate-700">No messages yet</p>
                <p className="mt-1 text-[11px] text-slate-500">
                  Start a direct chat from any Buy Lead card, or reply here when suppliers message your posted requirements.
                </p>
              </div>
            ) : (
              filteredConversations.map(conv => {
                const isSelected = conv.id === selectedConvId;
                const isBuyerSide = conv.myPerspective === 'buyer';
                const unread = isBuyerSide ? conv.unreadForAdmin ?? 0 : conv.unreadForSupplier ?? conv.unreadCount ?? 0;
                const buyer = conv.identity;
                const peerTitle = isBuyerSide
                  ? conv.supplierCompany || conv.supplierName || 'Verified Supplier'
                  : buyer?.buyerName || 'International Buyer';
                const peerSub = isBuyerSide
                  ? `${conv.supplierName ? `${conv.supplierName} • ` : ''}${conv.supplierCountry || 'Global Supplier'}`
                  : `${buyer?.city ? `${buyer.city}, ` : ''}${buyer?.country || 'Global'}`;
                const peerFlag = getFlag(isBuyerSide ? conv.supplierCountry : buyer?.country);
                const myOwnRole = isBuyerSide ? 'buyer_identity' : 'supplier';

                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => setSelectedConvId(conv.id)}
                    className={`w-full px-3.5 py-3 text-left transition cursor-pointer ${
                      isSelected ? 'border-l-4 border-l-blue-600 bg-blue-50/70' : 'hover:bg-white'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-base">
                          {peerFlag}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1">
                            <span className="truncate text-xs font-extrabold text-slate-900">
                              {peerTitle}
                            </span>
                            <BadgeCheck className={`h-3.5 w-3.5 shrink-0 ${isBuyerSide ? 'text-emerald-600' : 'text-blue-600'}`} />
                            {unread > 0 && (
                              <span className="rounded-full bg-rose-600 px-1.5 py-0.2 text-[10px] font-bold text-white">
                                {unread}
                              </span>
                            )}
                          </div>
                          <p className="truncate text-[11px] text-slate-500">{peerSub}</p>
                        </div>
                      </div>
                      <span className="shrink-0 text-[10px] text-slate-400">
                        {formatMessageTime(conv.updatedAt)}
                      </span>
                    </div>

                    <div className="mt-1.5 flex items-center justify-between gap-2">
                      {buyer?.productInterest ? (
                        <p className="truncate text-[10px] font-semibold text-blue-700">
                          {isBuyerSide ? 'Lead: ' : 'Interest: '}
                          {buyer.productInterest}
                        </p>
                      ) : (
                        <span />
                      )}
                      {!isBuyerSide ? (
                        <span className="shrink-0 inline-flex items-center gap-0.5 rounded bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[9px] font-extrabold text-emerald-700">
                          <ShieldCheck className="h-2.5 w-2.5" /> Verified Buyer
                        </span>
                      ) : (
                        <span className="shrink-0 rounded bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[9px] font-extrabold text-emerald-700">
                          Buyer Reply Mode
                        </span>
                      )}
                    </div>

                    {conv.lastMessage && (
                      <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-600">
                        {conv.lastMessageSenderRole === myOwnRole && (
                          <MessageReadStatus
                            isRead={Boolean(conv.lastMessageIsRead)}
                            variant="compact"
                            recipientLabel={isBuyerSide ? 'supplier' : 'buyer'}
                          />
                        )}
                        <p className="truncate">{conv.lastMessage}</p>
                      </div>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Center Active Conversation */}
        <div className="flex min-w-0 min-h-0 flex-col lg:col-span-8">
          {!activeConv ? (
            <div className="flex flex-1 flex-col items-center justify-center p-6 sm:p-10 text-center text-slate-500">
              <MessagesSquare className="mb-3 h-10 w-10 text-slate-300" />
              <p className="text-sm font-bold text-slate-800">Select a Conversation</p>
              <p className="mt-1 max-w-sm text-xs text-slate-500">
                Choose a thread from the left inbox to view specifications, download shared trade documents, and reply in real time.
              </p>
            </div>
          ) : (
            <>
              {/* Conversation Header */}
              <div className="border-b border-slate-200 bg-white p-3 sm:p-4 min-w-0">
                {isReplyingAsBuyer ? (
                  <>
                    {/* Real Buyer Viewing an Incoming Supplier Inquiry */}
                    <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between min-w-0">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-xl">
                          {getFlag(activeConv.supplierCountry)}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2 min-w-0">
                            <h3 className="text-sm font-extrabold text-slate-900 break-words">
                              {activeConv.supplierCompany || activeConv.supplierName || 'Verified Supplier'}
                            </h3>
                            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 border border-emerald-200">
                              <UserCheck className="h-3 w-3 shrink-0" /> Replying as Buyer ({activeConv.identity?.buyerName})
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-slate-500">
                            Contact: <strong className="text-slate-700">{activeConv.supplierName || 'Export Manager'}</strong>
                            {activeConv.supplierCountry ? ` • ${activeConv.supplierCountry}` : ''}
                            {activeConv.supplierEmail ? ` • ${activeConv.supplierEmail}` : ''}
                          </p>
                          {activeConv.identity?.productInterest && (
                            <p className="mt-0.5 text-xs font-semibold text-blue-700 break-words">
                              Your Buy Lead: {activeConv.identity.productInterest}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Optional Contact Reveal Toggles for Real Buyer */}
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={togglingVisibility}
                          onClick={() => void handleToggleMyContactVisibility('showPhone')}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                            activeConv.showPhone
                              ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                              : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                          }`}
                          title="Control whether this supplier can see your direct phone number"
                        >
                          {activeConv.showPhone ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                          {activeConv.showPhone ? 'Phone Shared' : 'Share Phone'}
                        </button>
                        <button
                          type="button"
                          disabled={togglingVisibility}
                          onClick={() => void handleToggleMyContactVisibility('showEmail')}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                            activeConv.showEmail
                              ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                              : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                          }`}
                          title="Control whether this supplier can see your direct email address"
                        >
                          {activeConv.showEmail ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                          {activeConv.showEmail ? 'Email Shared' : 'Share Email'}
                        </button>
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    {/* Supplier Viewing a Buyer Identity Card (Respecting Privacy Toggles) */}
                    <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between min-w-0">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-xl">
                          {getFlag(activeConv.identity?.country)}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2 min-w-0">
                            <h3 className="text-sm font-extrabold text-slate-900 break-words">
                              {activeConv.identity?.buyerName || 'Verified Buyer'}
                            </h3>
                            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 border border-emerald-200">
                              <ShieldCheck className="h-3 w-3 shrink-0" /> Verified Buyer
                            </span>
                            <span className="text-xs font-medium text-slate-500">
                              {activeConv.identity?.city ? `${activeConv.identity.city}, ` : ''}
                              {activeConv.identity?.country}
                            </span>
                          </div>
                          {activeConv.identity?.productInterest && (
                            <p className="mt-0.5 text-xs font-semibold text-blue-700 break-words">
                              Sourcing Interest: {activeConv.identity.productInterest}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Buyer Contact Details Card (Blurred Protected Fields matching BuyLeadsView) */}
                    <div className="mt-3 relative rounded-2xl border border-slate-200 bg-slate-50/90 p-3.5 overflow-hidden min-w-0">
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 flex items-center gap-1 min-w-0">
                          <Building2 className="w-3 h-3 text-blue-600 shrink-0" />
                          <span className="truncate">Buyer Contact Details</span>
                        </span>
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-white bg-blue-600 px-2.5 py-1 rounded-full shrink-0">
                          <ShieldCheck className="w-2.5 h-2.5" />
                          <span>Direct Portal Chat</span>
                        </span>
                      </div>

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 min-w-0 text-xs text-slate-800">
                        <div className="flex min-w-0 items-start gap-2">
                          <Phone className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                          <div className="min-w-0">
                            <p className="text-[10px] font-bold uppercase text-slate-400">Phone / WhatsApp</p>
                            {activeConv.showPhone ? (
                              <p className="truncate text-xs font-bold text-slate-900 font-mono">
                                {activeConv.identity?.phone || 'Direct via Portal Chat'}
                              </p>
                            ) : (
                              <p
                                style={{ filter: 'blur(5px)', userSelect: 'none' }}
                                aria-hidden="true"
                                className="truncate text-xs font-mono text-slate-800"
                              >
                                Protected — Sign in to view
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex min-w-0 items-start gap-2">
                          <Mail className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                          <div className="min-w-0">
                            <p className="text-[10px] font-bold uppercase text-slate-400">Email Address</p>
                            {activeConv.showEmail ? (
                              <p className="truncate text-xs font-bold text-slate-900 font-mono">
                                {activeConv.identity?.email || 'Direct via Portal Chat'}
                              </p>
                            ) : (
                              <p
                                style={{ filter: 'blur(5px)', userSelect: 'none' }}
                                aria-hidden="true"
                                className="truncate text-xs font-mono text-slate-800"
                              >
                                Protected — Sign in to view
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex min-w-0 items-start gap-2">
                          <Building2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                          <div className="min-w-0">
                            <p className="text-[10px] font-bold uppercase text-slate-400">Company &amp; Location</p>
                            {activeConv.showCompany ? (
                              <div className="space-y-0.5">
                                <p className="truncate text-xs font-bold text-slate-900">
                                  {activeConv.identity?.companyName}
                                </p>
                                {activeConv.identity?.address && (
                                  <p className="inline-flex items-center gap-1 truncate text-[11px] text-slate-600">
                                    <MapPin className="h-3 w-3 shrink-0" /> {activeConv.identity.address}
                                  </p>
                                )}
                                {(activeConv.identity?.companyRegNo || activeConv.identity?.vatRegNo) && (
                                  <p className="text-[10.5px] font-mono text-emerald-800">
                                    {activeConv.identity?.companyRegNo ? `Reg: ${activeConv.identity.companyRegNo}` : ''}
                                    {activeConv.identity?.companyRegNo && activeConv.identity?.vatRegNo ? ' • ' : ''}
                                    {activeConv.identity?.vatRegNo ? `VAT: ${activeConv.identity.vatRegNo}` : ''}
                                  </p>
                                )}
                                {activeConv.identity?.website && (
                                  <p className="truncate text-[10.5px] text-blue-700 font-semibold">
                                    {activeConv.identity.website}
                                  </p>
                                )}
                              </div>
                            ) : (
                              <p
                                style={{ filter: 'blur(5px)', userSelect: 'none' }}
                                aria-hidden="true"
                                className="truncate text-xs font-semibold text-slate-800"
                              >
                                Protected Company &amp; Buyer Address
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                      {activeConv.showCompany &&
                        activeConv.identity?.verificationDocuments &&
                        activeConv.identity.verificationDocuments.length > 0 && (
                          <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-emerald-200/80 pt-2 text-[10.5px] text-emerald-900">
                            <span className="inline-flex items-center gap-1 font-bold text-emerald-800">
                              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                              KYB Verified Docs on File:
                            </span>
                            {activeConv.identity.verificationDocuments.map((doc, idx) => (
                              <span key={idx} className="rounded bg-emerald-100/80 px-1.5 py-0.5 font-medium text-emerald-900">
                                {doc}
                              </span>
                            ))}
                          </div>
                        )}
                      {(!activeConv.showPhone || !activeConv.showEmail || !activeConv.showCompany) && (
                        <div className="mt-2.5 flex items-center gap-1.5 border-t border-slate-200/80 pt-2 text-[11px] text-slate-500">
                          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-blue-600" />
                          <span>
                            Direct Buyer Portal Messaging: Your messages and attached trade documents reach the buyer directly here.
                          </span>
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>

              {/* Message Thread */}
              <div
                ref={messagesContainerRef}
                className="flex-1 min-h-[280px] sm:min-h-[320px] max-h-[55vh] lg:max-h-none space-y-3 overflow-y-auto overflow-x-hidden bg-slate-50/40 p-3 sm:p-4"
              >
                {loadingMsgs ? (
                  <div className="flex items-center justify-center py-10 text-xs text-slate-500">
                    <Loader2 className="mr-2 h-4 w-4 animate-spin text-blue-600" /> Loading messages...
                  </div>
                ) : messages.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-400">
                    No messages in this conversation yet. Send your first response below.
                  </div>
                ) : (
                  messages.map(msg => {
                    const isOwn = isReplyingAsBuyer
                      ? msg.senderRole === 'buyer_identity'
                      : msg.senderRole === 'supplier';
                    const senderLabel = isOwn
                      ? isReplyingAsBuyer
                        ? activeConv.identity?.buyerName || currentUser?.name || 'You (Buyer)'
                        : currentUser?.companyName || currentUser?.name || 'You'
                      : isReplyingAsBuyer
                        ? activeConv.supplierCompany || activeConv.supplierName || 'Supplier'
                        : activeConv.identity?.buyerName || 'Buyer';

                    return (
                      <div
                        key={msg.id}
                        data-chat-message-id={msg.id}
                        className={`flex min-w-0 ${isOwn ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className={`min-w-0 max-w-[88%] rounded-2xl px-3.5 py-2.5 shadow-xs sm:max-w-[75%] overflow-hidden ${
                            isOwn
                              ? isReplyingAsBuyer
                                ? 'rounded-br-sm bg-emerald-600 text-white'
                                : 'rounded-br-sm bg-blue-600 text-white'
                              : 'rounded-bl-sm border border-slate-200 bg-white text-slate-900'
                          }`}
                        >
                          <div
                            className={`mb-1 flex flex-wrap items-center gap-1.5 text-[10px] font-bold ${
                              isOwn ? (isReplyingAsBuyer ? 'text-emerald-100' : 'text-blue-100') : 'text-slate-500'
                            }`}
                          >
                            <span>{senderLabel}</span>
                            {!isOwn && !isReplyingAsBuyer && (
                              <span className="inline-flex items-center gap-0.5 rounded bg-emerald-50 px-1 py-0.2 text-[9px] font-extrabold text-emerald-700 border border-emerald-200">
                                <ShieldCheck className="h-2.5 w-2.5" /> Verified
                              </span>
                            )}
                            <span>•</span>
                            <span>{formatMessageTime(msg.createdAt)}</span>
                          </div>

                          <ChatMediaBubbleContent message={msg} isOwnMessage={isOwn} />

                          {msg.messageText && (
                            <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">
                              {msg.messageText}
                            </p>
                          )}

                          {isOwn ? (
                            <MessageReadStatus
                              isRead={Boolean(msg.isRead)}
                              readAt={msg.readAt}
                              variant="bubble"
                              recipientLabel={isReplyingAsBuyer ? 'supplier' : 'buyer'}
                            />
                          ) : (
                            <div className="mt-1 flex items-center justify-end gap-1 text-[10px] text-slate-400">
                              <span>{msg.isRead ? 'Seen' : 'Unseen'}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* One-Time Free Buyer Chat Banner (Supplier Mode Only) */}
              {!isReplyingAsBuyer && isFreeMember && (
                <div
                  className={`border-t px-3.5 py-2.5 text-xs flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between ${
                    isMessageLimitReached
                      ? 'border-rose-200 bg-rose-50 text-rose-900'
                      : 'border-amber-200 bg-amber-50 text-amber-950'
                  }`}
                >
                  <div className="flex items-start gap-2 min-w-0">
                    <AlertTriangle
                      className={`mt-0.5 h-4 w-4 shrink-0 ${isMessageLimitReached ? 'text-rose-600' : 'text-amber-600'}`}
                    />
                    <div className="min-w-0">
                      <p className="font-extrabold">
                        {isMessageLimitReached
                          ? `One-Time Free Buyer Chat Used (${effectiveQuota.sentToday}/${effectiveQuota.dailyLimit || 1})`
                          : `One-Time Free Buyer Chat Allowance: ${effectiveQuota.remainingToday ?? 1} of ${effectiveQuota.dailyLimit || 1} remaining`}
                      </p>
                      <p className="text-[11px] opacity-90">
                        {isMessageLimitReached
                          ? 'Direct chat with buyers is open exclusively for Paid Members. Upgrade your membership to unlock unlimited buyer chats and document sharing.'
                          : 'Free accounts include 1 complimentary one-time message to a buyer. Upgrade to a Paid Plan for unlimited buyer chats.'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => window.dispatchEvent(new CustomEvent('tradeheaven_open_membership_upgrade_modal'))}
                    className="inline-flex items-center justify-center gap-1.5 self-start sm:self-auto shrink-0 rounded-lg bg-amber-400 hover:bg-amber-300 px-3 py-1.5 text-[11px] font-black text-slate-950 shadow-2xs cursor-pointer"
                  >
                    <Crown className="h-3.5 w-3.5" />
                    <span>Upgrade to Paid Plan</span>
                  </button>
                </div>
              )}

              {/* Composer */}
              <ChatMediaComposer
                disabled={sending || isMessageLimitReached}
                sending={sending}
                maxAttachments={!isReplyingAsBuyer && isFreeMember ? 1 : 10}
                placeholder={
                  isMessageLimitReached
                    ? 'One-time free buyer chat used. Upgrade to a Paid Membership for unlimited buyer messaging.'
                    : isReplyingAsBuyer
                      ? `Reply to ${activeConv.supplierCompany || activeConv.supplierName || 'supplier'} with PO, specs, PDF/Word/Excel or images...`
                      : `Reply to ${activeConv.identity?.buyerName || 'buyer'} with quote details, PDF/Word/Excel, images, or video...`
                }
                onSend={handleSendReply}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
};
