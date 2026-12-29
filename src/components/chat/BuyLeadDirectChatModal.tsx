import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BadgeCheck,
  Building2,
  CheckCircle2,
  Crown,
  FileText,
  Globe,
  Loader2,
  Lock,
  MessageSquare,
  Package,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  X
} from 'lucide-react';
import { AuthUser, ChatConversation, MultiChatMessage } from '../../types';
import {
  BuyLeadChatTarget,
  fetchChatMessages,
  markChatMessagesRead,
  mergeMessagesChronologically,
  openAdminBuyerDeskForLead,
  openBuyLeadChat,
  sendChatMessage,
  subscribeMultiIdentityChatEvents
} from '../../services/multiIdentityChatService';
import { ChatMediaBubbleContent } from './ChatMediaBubbleContent';
import { ChatMediaComposer, ChatMediaSendPayload } from './ChatMediaComposer';
import { MessageReadStatus } from './MessageReadStatus';
import { setupChatViewportReadObserver } from '../../utils/chatViewportReadObserver';
import {
  fetchSupplierDailyMessageQuota,
  FREE_MEMBER_DAILY_MESSAGE_LIMIT,
  getLocalFreeMemberMessageQuota,
  isFreeTierSupplierUser,
  recordLocalFreeMemberMessageSend,
  SupplierDailyMessageQuota
} from '../../services/freeLeadService';

interface BuyLeadDirectChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  lead: BuyLeadChatTarget | null;
  currentUser: AuthUser | null;
}

function formatChatTime(iso?: string): string {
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

export const BuyLeadDirectChatModal: React.FC<BuyLeadDirectChatModalProps> = ({
  isOpen,
  onClose,
  lead,
  currentUser
}) => {
  const [conversation, setConversation] = useState<ChatConversation | null>(null);
  const [messages, setMessages] = useState<MultiChatMessage[]>([]);
  const [initializing, setInitializing] = useState(false);
  const [sending, setSending] = useState(false);
  const [initError, setInitError] = useState<string | null>(null);
  const [blockedByOneTimeLimit, setBlockedByOneTimeLimit] = useState(false);
  const [dailyQuota, setDailyQuota] = useState<SupplierDailyMessageQuota | null>(null);

  const convIdRef = useRef<string>('');
  convIdRef.current = conversation?.id || '';
  const messagesContainerRef = useRef<HTMLDivElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const isSignedIn = Boolean(currentUser && (currentUser.id || currentUser.email));
  const isAdminUser = String(currentUser?.role || '').toUpperCase() === 'ADMIN';
  const supplierId = currentUser?.id || '';
  const supplierEmail = (currentUser?.email || '').trim().toLowerCase();
  const authToken = currentUser?.token;
  const isFreeMember = Boolean(isSignedIn && !isAdminUser && isFreeTierSupplierUser(currentUser));

  const openUpgradeModal = useCallback(() => {
    onClose();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('tradeheaven_open_membership_upgrade_modal'));
    }
  }, [onClose]);

  const scrollToBottom = useCallback(() => {
    const el = messagesContainerRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, []);

  const loadThreadMessages = useCallback(
    async (convId: string) => {
      if (!convId || !isSignedIn) return;
      try {
        const list = await fetchChatMessages(convId, authToken ? 'supplier' : undefined, authToken);
        if (convIdRef.current !== convId) return;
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
      } catch {
        // Keep current messages on transient error
      }
    },
    [isSignedIn, authToken]
  );

  // Free member one-time chat quota
  const refreshDailyQuota = useCallback(async () => {
    if (!isFreeMember || !currentUser) {
      setDailyQuota(null);
      return null;
    }
    try {
      const q = await fetchSupplierDailyMessageQuota({
        supplierId,
        supplierEmail,
        conversationId: convIdRef.current || undefined,
        authToken,
        user: currentUser
      });
      setDailyQuota(q);
      return q;
    } catch {
      const local = getLocalFreeMemberMessageQuota(currentUser);
      setDailyQuota(local);
      return local;
    }
  }, [isFreeMember, currentUser, supplierId, supplierEmail, authToken]);

  // Open or reuse the persistent Buy Lead conversation when modal opens
  useEffect(() => {
    if (!isOpen || !lead) {
      setConversation(null);
      setMessages([]);
      setInitError(null);
      setBlockedByOneTimeLimit(false);
      return;
    }
    if (!isSignedIn || !currentUser) {
      return;
    }

    let cancelled = false;
    setInitializing(true);
    setInitError(null);
    setBlockedByOneTimeLimit(false);

    void (async () => {
      try {
        // Always refresh free-member one-time quota first
        if (isFreeMember) {
          const q = await fetchSupplierDailyMessageQuota({
            supplierId,
            supplierEmail,
            authToken,
            user: currentUser
          }).catch(() => getLocalFreeMemberMessageQuota(currentUser));
          if (cancelled) return;
          setDailyQuota(q);
        }

        const conv = await openBuyLeadChat(lead, {
          id: currentUser.id || `supp-${supplierEmail || Date.now()}`,
          name: currentUser.name || currentUser.companyName || 'Verified Supplier',
          email: currentUser.email || '',
          companyName: currentUser.companyName || currentUser.name || '',
          country: (currentUser as any).country || 'India'
        });
        if (cancelled) return;
        setConversation(conv);
        const list = await fetchChatMessages(conv.id, authToken ? 'supplier' : undefined, authToken);
        if (cancelled) return;
        setMessages(list);
        window.setTimeout(scrollToBottom, 60);
      } catch (err: any) {
        if (cancelled) return;
        if (
          err?.code === 'FREE_MEMBER_ONE_TIME_CHAT_LIMIT' ||
          err?.code === 'FREE_MEMBER_DAILY_MESSAGE_LIMIT' ||
          err?.status === 403 ||
          err?.status === 429
        ) {
          setBlockedByOneTimeLimit(true);
          if (err?.quota) setDailyQuota(err.quota);
        } else {
          setInitError(err?.message || 'Unable to connect to buyer messaging right now. Please try again.');
        }
      } finally {
        if (!cancelled) setInitializing(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isOpen, lead, isSignedIn, isFreeMember, currentUser, supplierId, supplierEmail, authToken, scrollToBottom]);

  // Auto-scroll when messages arrive
  useEffect(() => {
    if (isOpen && messages.length > 0) {
      scrollToBottom();
    }
  }, [isOpen, messages.length, scrollToBottom]);

  // Escape key close
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  // Subscribe to cross-tab BroadcastChannel + bounded HTTP thread polling only while modal is open
  useEffect(() => {
    if (!isOpen || !isSignedIn || !conversation?.id) return;
    const activeConvId = conversation.id;

    return subscribeMultiIdentityChatEvents(
      evt => {
        if (evt.type === 'chat:connected') {
          void loadThreadMessages(activeConvId);
        } else if (evt.type === 'chat:new_message') {
          const msg: MultiChatMessage | undefined = evt.payload?.message;
          const evtConvId = String(evt.payload?.conversationId || msg?.conversationId || '');
          if (evtConvId === activeConvId && msg) {
            const isIncoming = msg.senderRole === 'buyer_identity' && document.visibilityState === 'visible';
            const normalized = isIncoming
              ? { ...msg, isRead: true, readAt: new Date().toISOString() }
              : msg;
            setMessages(prev => (prev.some(m => m.id === normalized.id) ? prev : [...prev, normalized]));
            if (isIncoming && authToken) {
              void markChatMessagesRead(activeConvId, 'supplier', authToken).catch(() => {});
            }
          }
        } else if (evt.type === 'chat:messages_read') {
          const evtConvId = String(evt.payload?.conversationId || '');
          if (evtConvId === activeConvId) {
            const readAt = evt.payload?.readAt ? String(evt.payload.readAt) : new Date().toISOString();
            const targetRole =
              String(evt.payload?.readSenderRole || '') ||
              (evt.payload?.readerRole === 'buyer_identity' ? 'supplier' : 'buyer_identity');
            setMessages(prev =>
              prev.map(m =>
                m.senderRole === targetRole && !m.isRead ? { ...m, isRead: true, readAt: m.readAt || readAt } : m
              )
            );
          }
        }
      },
      {
        isActive: () => Boolean(isOpen && isSignedIn && convIdRef.current),
        pollFn: () => (convIdRef.current ? loadThreadMessages(convIdRef.current) : Promise.resolve()),
        pollIntervalMs: 10000,
        maxConsecutiveFailures: 2
      }
    );
  }, [isOpen, isSignedIn, conversation?.id, authToken, loadThreadMessages]);

  // Viewport read observer for incoming buyer replies
  useEffect(() => {
    const container = messagesContainerRef.current;
    const convId = conversation?.id;
    if (!isOpen || !container || !convId || !authToken || isAdminUser) return;

    return setupChatViewportReadObserver(
      container,
      convId,
      'supplier',
      () => {
        setMessages(prev =>
          prev.map(m =>
            m.senderRole === 'buyer_identity' && !m.isRead
              ? { ...m, isRead: true, readAt: new Date().toISOString() }
              : m
          )
        );
      },
      { authToken, enabled: true }
    );
  }, [isOpen, conversation?.id, messages.length, authToken, isAdminUser]);

  const effectiveQuota = useMemo<SupplierDailyMessageQuota>(() => {
    const local = getLocalFreeMemberMessageQuota(currentUser);
    if (!isFreeMember) return dailyQuota || local;
    const threadSupplierMsgCount = messages.filter(m => m.senderRole === 'supplier').length;
    const sentTotal = Math.max(dailyQuota?.sentToday ?? 0, local.sentToday, threadSupplierMsgCount);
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
  }, [isFreeMember, currentUser, dailyQuota, messages]);

  const isMessageLimitReached = Boolean(isFreeMember && (blockedByOneTimeLimit || effectiveQuota.isRestricted));

  const handleSendPayload = async (payload: ChatMediaSendPayload) => {
    if (!conversation) return;
    if (isMessageLimitReached) {
      throw new Error(
        'Your one-time free buyer chat has already been used. Upgrade to a Paid Membership for unlimited buyer chats.'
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
          conversationId: conversation.id,
          senderRole: 'supplier',
          supplierId,
          supplierEmail,
          authToken,
          messageText: payload.messageText,
          mediaType: first.mediaType,
          mediaUrl: first.mediaUrl,
          mediaName: first.mediaName,
          mediaSize: first.mediaSize
        });
        setMessages(prev => (prev.some(m => m.id === sentFirst.id) ? prev : [...prev, sentFirst]));

        // Only Paid Members / Admins can send multiple sequential attachments
        if (!isFreeMember) {
          for (let i = 1; i < items.length; i++) {
            const item = items[i];
            const sentExtra = await sendChatMessage({
              conversationId: conversation.id,
              senderRole: 'supplier',
              supplierId,
              supplierEmail,
              authToken,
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
          conversationId: conversation.id,
          senderRole: 'supplier',
          supplierId,
          supplierEmail,
          authToken,
          messageText: payload.messageText,
          mediaType: 'none',
          mediaUrl: '',
          mediaName: '',
          mediaSize: 0
        });
        setMessages(prev => (prev.some(m => m.id === sent.id) ? prev : [...prev, sent]));
      }

      if (isFreeMember && currentUser) {
        recordLocalFreeMemberMessageSend(currentUser, conversation.id);
        void refreshDailyQuota();
      }
      window.setTimeout(scrollToBottom, 50);
    } finally {
      setSending(false);
    }
  };

  const handleQuickStarter = async (starterText: string) => {
    if (!conversation || sending || isMessageLimitReached) return;
    try {
      await handleSendPayload({
        messageText: starterText,
        mediaType: 'none',
        mediaUrl: '',
        mediaName: '',
        mediaSize: 0
      });
    } catch (err: any) {
      setInitError(err?.message || 'Unable to send message.');
    }
  };

  if (!isOpen || !lead) return null;

  const buyerTitle = conversation?.identity?.buyerName || lead.buyerName || 'Procurement Desk';
  const companyTitle = conversation?.identity?.companyName || lead.companyName || buyerTitle;
  const locationLabel = [lead.city, lead.country].filter(Boolean).join(', ') || 'Global';

  const quickTemplates = [
    `Hello ${buyerTitle}, we manufacture and export ${lead.productInterest}. We can supply ${lead.quantityLabel || 'your target volume'} with competitive FOB/CIF pricing. Would you like our latest quotation sheet and specs?`,
    `Hi ${buyerTitle}, please find our factory quotation and product specifications for ${lead.productInterest}. Let us know your target port and delivery schedule so we can finalize pricing.`,
    `Greetings from ${currentUser?.companyName || 'our export team'}. We have ready export stock for ${lead.productInterest} with ISO/SGS quality compliance. Can we share samples and commercial terms?`
  ];

  return (
    <div
      className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-950/65 p-2 sm:p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="relative flex h-[92vh] sm:h-[86vh] max-h-[780px] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={e => e.stopPropagation()}
      >
        {/* Top Buyer Header */}
        <div className="shrink-0 border-b border-slate-200 bg-slate-900 px-4 py-3.5 text-white sm:px-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
                <MessageSquare className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="truncate text-sm sm:text-base font-extrabold text-white">
                    {buyerTitle}
                  </h3>
                  <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300 border border-emerald-400/30">
                    <BadgeCheck className="h-3 w-3" /> Verified Buyer Desk
                  </span>
                </div>
                <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-300">
                  <span className="inline-flex items-center gap-1 truncate">
                    <Building2 className="h-3 w-3 text-blue-400 shrink-0" />
                    <span className="truncate font-semibold text-white/95">{companyTitle}</span>
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Globe className="h-3 w-3 text-emerald-400 shrink-0" />
                    {locationLabel}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {conversation && (
                <button
                  type="button"
                  onClick={() => void loadThreadMessages(conversation.id)}
                  className="rounded-lg bg-white/10 p-1.5 text-slate-200 hover:bg-white/20 hover:text-white transition cursor-pointer"
                  title="Refresh messages"
                >
                  <RefreshCw className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg bg-white/10 p-1.5 text-slate-200 hover:bg-white/20 hover:text-white transition cursor-pointer"
                aria-label="Close buyer chat"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Sourcing Requirement Strip */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/10 px-3 py-2 text-[11px] text-slate-100 border border-white/10">
            <div className="flex items-center gap-2 min-w-0">
              <Package className="h-3.5 w-3.5 shrink-0 text-amber-300" />
              <span className="truncate font-semibold">
                Requirement: <span className="text-white font-bold">{lead.productInterest}</span>
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0 text-[10.5px] text-slate-200">
              {lead.quantityLabel && (
                <span className="rounded bg-white/10 px-2 py-0.5 font-semibold">
                  Qty: {lead.quantityLabel}
                </span>
              )}
              {lead.targetPort && (
                <span className="rounded bg-white/10 px-2 py-0.5 font-semibold">
                  Port: {lead.targetPort}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Direct Routing Assurance Bar */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-blue-50/70 px-4 py-2 text-[11px] text-blue-900">
          <div className="flex items-center gap-1.5 font-semibold">
            <ShieldCheck className="h-3.5 w-3.5 text-blue-600 shrink-0" />
            <span>
              Direct Portal Messaging — your quotation, PDF, Word, Excel, photos &amp; videos are delivered straight to the buyer&apos;s inbox.
            </span>
          </div>
          {isAdminUser ? (
            <button
              type="button"
              onClick={() => {
                void openAdminBuyerDeskForLead(lead, conversation?.id).then(() => {
                  onClose();
                });
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 px-3 py-1 text-[11px] font-bold text-white shadow-2xs shrink-0 cursor-pointer"
            >
              <UserCheck className="h-3.5 w-3.5" />
              <span>Act as Buyer &amp; Reply to Suppliers</span>
            </button>
          ) : (
            <span className="inline-flex items-center gap-1 font-bold text-emerald-700 shrink-0">
              <CheckCircle2 className="h-3.5 w-3.5" /> Replies arrive live here &amp; in Messages
            </span>
          )}
        </div>

        {/* Body */}
        {!isSignedIn ? (
          <div className="flex flex-1 flex-col items-center justify-center bg-slate-50/50 p-6 text-center">
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-100 text-blue-600">
              <Lock className="h-7 w-7" />
            </div>
            <h4 className="text-base font-extrabold text-slate-900">
              Sign in to chat directly with {buyerTitle}
            </h4>
            <p className="mt-1.5 max-w-md text-xs text-slate-600 leading-relaxed">
              Paid Members enjoy unlimited direct buyer chats &amp; document sharing. Free Members receive <strong>1 complimentary one-time buyer chat</strong> to test direct outreach.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  window.dispatchEvent(new CustomEvent('tradeheaven_open_login'));
                }}
                className="rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-blue-700 cursor-pointer"
              >
                Sign In to Chat
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  window.dispatchEvent(new CustomEvent('tradeheaven_open_register'));
                }}
                className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-xs font-bold text-slate-800 hover:bg-slate-50 cursor-pointer"
              >
                Register Free (1-Time Trial)
              </button>
              <button
                type="button"
                onClick={openUpgradeModal}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-black text-slate-950 hover:bg-amber-300 cursor-pointer"
              >
                <Crown className="h-3.5 w-3.5" />
                <span>View Paid Plans</span>
              </button>
            </div>
          </div>
        ) : blockedByOneTimeLimit ? (
          <div className="flex flex-1 flex-col items-center justify-center bg-slate-50/60 p-6 text-center">
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-600 border border-amber-200">
              <Crown className="h-7 w-7" />
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-3 py-1 text-[11px] font-extrabold text-rose-700">
              One-Time Free Buyer Chat Already Used (1/1)
            </span>
            <h4 className="mt-3 text-base sm:text-lg font-extrabold text-slate-900">
              Upgrade to a Paid Membership for Unlimited Buyer Chats
            </h4>
            <p className="mt-2 max-w-md text-xs sm:text-sm text-slate-600 leading-relaxed">
              Free accounts include a single one-time chat with a buyer. Direct messaging and document sharing across all Buy Leads and verified international buyers is unlocked for Paid Members.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={openUpgradeModal}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 px-6 py-2.5 text-xs sm:text-sm font-black text-slate-950 shadow-md transition hover:from-amber-300 hover:to-amber-400 cursor-pointer"
              >
                <Crown className="h-4 w-4" />
                <span>Upgrade to Paid Membership</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Message Thread Area */}
            <div
              ref={messagesContainerRef}
              className="flex-1 min-h-0 space-y-3 overflow-y-auto overflow-x-hidden bg-slate-50/50 p-3.5 sm:p-5"
            >
              {initializing ? (
                <div className="flex h-full flex-col items-center justify-center py-12 text-xs text-slate-500">
                  <Loader2 className="mb-2 h-6 w-6 animate-spin text-blue-600" />
                  <span className="font-semibold">Opening direct buyer channel with {companyTitle}...</span>
                </div>
              ) : initError ? (
                <div className="mx-auto max-w-md rounded-xl border border-rose-200 bg-rose-50 p-4 text-center">
                  <p className="text-xs font-bold text-rose-800">{initError}</p>
                  <button
                    type="button"
                    onClick={() => {
                      setInitError(null);
                      if (conversation?.id) void loadThreadMessages(conversation.id);
                    }}
                    className="mt-2.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-700 cursor-pointer"
                  >
                    Retry
                  </button>
                </div>
              ) : messages.length === 0 ? (
                <div className="mx-auto max-w-xl py-4">
                  <div className="rounded-2xl border border-slate-200 bg-white p-4 text-center shadow-2xs">
                    <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                      <FileText className="h-5 w-5" />
                    </div>
                    <p className="text-sm font-extrabold text-slate-900">
                      Start your direct trade conversation with {buyerTitle}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Introduce your factory, share FOB/CIF pricing, or attach PDF, Word, Excel, product photos &amp; videos below.
                    </p>
                  </div>

                  {/* Quick 1-click B2B starter messages */}
                  {!isMessageLimitReached && (
                    <div className="mt-4 space-y-2">
                      <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 px-1">
                        Quick Introduction Templates (Click to Send)
                      </p>
                      {quickTemplates.map((tpl, idx) => (
                        <button
                          key={idx}
                          type="button"
                          disabled={sending}
                          onClick={() => void handleQuickStarter(tpl)}
                          className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-left text-xs text-slate-700 transition hover:border-blue-400 hover:bg-blue-50/50 hover:text-slate-900 disabled:opacity-50 cursor-pointer"
                        >
                          {tpl}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                messages.map(msg => {
                  const isOwn = msg.senderRole === 'supplier';
                  return (
                    <div
                      key={msg.id}
                      data-chat-message-id={msg.id}
                      className={`flex min-w-0 ${isOwn ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`min-w-0 max-w-[88%] rounded-2xl px-3.5 py-2.5 shadow-xs sm:max-w-[78%] overflow-hidden ${
                          isOwn
                            ? 'rounded-br-sm bg-blue-600 text-white'
                            : 'rounded-bl-sm border border-slate-200 bg-white text-slate-900'
                        }`}
                      >
                        <div
                          className={`mb-1 flex items-center gap-1.5 text-[10px] font-bold ${
                            isOwn ? 'text-blue-100' : 'text-slate-500'
                          }`}
                        >
                          <span>
                            {isOwn
                              ? currentUser?.companyName || currentUser?.name || 'You'
                              : buyerTitle}
                          </span>
                          <span>•</span>
                          <span>{formatChatTime(msg.createdAt)}</span>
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
                            recipientLabel="buyer"
                          />
                        ) : (
                          <div className="mt-1 flex items-center justify-end gap-1 text-[10px] text-slate-400">
                            <span>{msg.isRead ? 'Seen' : 'Delivered'}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Free-tier One-Time Buyer Chat Banner */}
            {isFreeMember && (
              <div
                className={`shrink-0 border-t px-4 py-2.5 text-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 ${
                  isMessageLimitReached
                    ? 'border-rose-200 bg-rose-50 text-rose-900'
                    : 'border-amber-200 bg-amber-50 text-amber-950'
                }`}
              >
                <div className="flex items-start sm:items-center gap-2 min-w-0">
                  {isMessageLimitReached ? (
                    <Lock className="h-4 w-4 shrink-0 text-rose-600 mt-0.5 sm:mt-0" />
                  ) : (
                    <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5 sm:mt-0" />
                  )}
                  <span className="font-semibold">
                    {isMessageLimitReached
                      ? 'One-time free buyer chat used (1/1). Upgrade to a Paid Membership to continue chatting with buyers.'
                      : 'One-Time Free Trial: 1 free buyer message available (with 1 attachment). Paid Members get unlimited buyer chats.'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={openUpgradeModal}
                  className="inline-flex items-center justify-center gap-1.5 self-start sm:self-auto shrink-0 rounded-lg bg-amber-400 hover:bg-amber-300 px-3 py-1.5 text-[11px] font-black text-slate-950 shadow-2xs cursor-pointer"
                >
                  <Crown className="h-3.5 w-3.5" />
                  <span>Upgrade to Paid Plan</span>
                </button>
              </div>
            )}

            {/* Rich Document & Media Composer */}
            <ChatMediaComposer
              disabled={initializing || !conversation || sending || isMessageLimitReached}
              sending={sending}
              maxAttachments={isFreeMember ? 1 : 10}
              placeholder={
                isMessageLimitReached
                  ? 'One-time free buyer chat used. Upgrade to a Paid Membership for unlimited direct buyer messaging.'
                  : `Message ${buyerTitle} or attach Quotation PDF, Word, Excel, Photos or Video...`
              }
              onSend={handleSendPayload}
            />
          </>
        )}
      </div>
    </div>
  );
};
