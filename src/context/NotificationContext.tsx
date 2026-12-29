import React, { createContext, useContext, useState, useEffect, useRef, useCallback, ReactNode } from 'react';
import { AppNotification, DeliveryQueueHealthStatus } from '../types';
import { Upload, Edit, Trash2, CheckCircle2, MessageSquare, X, ArrowRight } from 'lucide-react';
import { useAuth } from './AuthContext';
import type { ServerChatNotification } from '../services/multiIdentityChatService';

const DEFAULT_QUEUE_STATUS: DeliveryQueueHealthStatus = {
  minDelayMs: 2000,
  queueDepth: 0,
  isProcessing: false,
  totalProcessed: 0,
  consecutiveFailures: 0,
  failureThreshold: 5,
  isFlagged: false,
  lastFailureReason: null,
  lastFailureAlertId: null,
  lastFailureAlertTriggeredAt: null,
  lastDispatchedAt: null,
  recentDeliveries: []
};

interface NotificationContextProps {
  notifications: AppNotification[];
  unreadCount: number;
  deliveryQueueStatus: DeliveryQueueHealthStatus;
  isDeliveryQueueFlagged: boolean;
  addNotification: (notif: Omit<AppNotification, 'id' | 'timestamp' | 'isRead'>) => void;
  markAsRead: (id: string) => void;
  markAllAsRead: () => void;
  clearAll: () => void;
  openNotificationTarget: (notif: AppNotification) => void;
  refreshDeliveryQueueStatus: () => Promise<DeliveryQueueHealthStatus | null>;
  resetDeliveryQueueAlert: () => Promise<void>;
  simulateDeliveryQueueFailures: (count?: number) => Promise<void>;
}

const NotificationContext = createContext<NotificationContextProps | undefined>(undefined);

function getScopedNotificationStorageKey(user: { id?: string; email?: string; role?: string } | null): string {
  const idPart = String(user?.email || user?.id || 'guest')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._@-]+/g, '_');
  const rolePart = String(user?.role || 'guest').trim().toUpperCase();
  return `tradeheaven_notifications_${rolePart}_${idPart}`;
}

function filterLegacyNoiseNotifications(list: AppNotification[]): AppNotification[] {
  return list.filter(
    (n) =>
      n &&
      n.id &&
      !n.id.includes('notif-mark-johnson') &&
      !n.id.includes('notif-randy') &&
      !n.title?.toLowerCase().includes('message to mark johnson') &&
      !n.title?.toLowerCase().includes('message to mr. randy')
  );
}

function mapServerChatNotificationToApp(item: ServerChatNotification): AppNotification {
  return {
    id: item.id,
    type: 'MESSAGE',
    title: item.title,
    message: item.message,
    timestamp: item.timestamp || Date.parse(item.createdAt) || Date.now(),
    isRead: Boolean(item.isRead),
    linkView: item.linkView || 'SUPPLIER_MESSAGES',
    conversationId: item.conversationId,
    identityId: item.identityId,
    messageId: item.messageId,
    targetRole: item.targetRole,
    senderRole: item.senderRole
  };
}

function doesServerNotifMatchCurrentUser(
  notif: ServerChatNotification,
  user: { id?: string; email?: string; role?: string; companyName?: string; isVerifiedAdmin?: boolean } | null
): boolean {
  if (!user || !notif) return false;
  const roleUpper = String(user.role || '').toUpperCase();
  const isAdmin = roleUpper === 'ADMIN' || user.isVerifiedAdmin === true;
  if (isAdmin) {
    return notif.targetRole === 'ADMIN';
  }

  const userEmail = String(user.email || '').trim().toLowerCase();
  const userId = String(user.id || '').trim();
  const userCompany = String(user.companyName || '').trim().toLowerCase();

  if (notif.targetRole === 'SUPPLIER') {
    const nEmail = String(notif.targetEmail || '').trim().toLowerCase();
    if (userEmail && nEmail && userEmail === nEmail) return true;
    if (userId && notif.targetUserId) {
      if (notif.targetUserId === userId) return true;
      const normA = notif.targetUserId.replace(/^(supp-|user-supplier-)/i, '');
      const normB = userId.replace(/^(supp-|user-supplier-)/i, '');
      if (normA && normB && normA === normB) return true;
    }
    return false;
  }

  if (notif.targetRole === 'BUYER') {
    const nEmail = String(notif.targetEmail || '').trim().toLowerCase();
    if (userEmail && nEmail && userEmail === nEmail) return true;
    const nComp = String(notif.targetCompany || notif.buyerCompany || '').trim().toLowerCase();
    if (userCompany.length >= 3 && nComp && nComp === userCompany) return true;
    if (userId && notif.targetUserId) {
      const cleanA = userId.replace(/^(buyer-|user-|usr-)/i, '').trim();
      const cleanB = notif.targetUserId.replace(/^(lead-buyer-|buyer-|idn-)/i, '').trim();
      if (notif.targetUserId === userId || (cleanA && cleanB && cleanA === cleanB)) return true;
    }
    return false;
  }

  return false;
}

export const NotificationProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { currentUser, isAuthenticated } = useAuth();
  const isUserAuthenticated = Boolean(currentUser && isAuthenticated);
  const isAdminUser = Boolean(
    isUserAuthenticated &&
      (String(currentUser?.role || '').toUpperCase() === 'ADMIN' || currentUser?.isVerifiedAdmin === true)
  );
  const storageKey = isUserAuthenticated ? getScopedNotificationStorageKey(currentUser) : '';

  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [deliveryQueueStatus, setDeliveryQueueStatus] = useState<DeliveryQueueHealthStatus>(DEFAULT_QUEUE_STATUS);
  const lastNotifiedAlertIdRef = useRef<string | null>(
    (() => {
      try {
        return typeof window !== 'undefined' ? localStorage.getItem('tradeheaven_last_queue_alert_id') : null;
      } catch {
        return null;
      }
    })()
  );

  // Load user-scoped notifications whenever the authenticated user changes
  useEffect(() => {
    if (!isUserAuthenticated || !storageKey) {
      setNotifications([]);
      return;
    }
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setNotifications(filterLegacyNoiseNotifications(parsed));
          return;
        }
      }
    } catch {
      // ignore
    }
    setNotifications([]);
  }, [isUserAuthenticated, storageKey]);

  // Persist user-scoped notifications locally
  useEffect(() => {
    if (!isUserAuthenticated || !storageKey) return;
    try {
      const cleaned = filterLegacyNoiseNotifications(notifications).slice(0, 200);
      localStorage.setItem(storageKey, JSON.stringify(cleaned));
    } catch {
      // ignore storage errors
    }
  }, [notifications, isUserAuthenticated, storageKey]);

  const [activeToast, setActiveToast] = useState<AppNotification | null>(null);
  const toastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastedIdsRef = useRef<Set<string>>(new Set());

  const showToastNotification = useCallback((notif: AppNotification) => {
    if (toastedIdsRef.current.has(notif.id)) return;
    toastedIdsRef.current.add(notif.id);
    if (toastedIdsRef.current.size > 200) {
      const first = toastedIdsRef.current.values().next().value;
      if (first) toastedIdsRef.current.delete(first);
    }
    setActiveToast(notif);
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    toastTimeoutRef.current = setTimeout(() => {
      setActiveToast(null);
    }, 5500);
  }, []);

  // Instantly clear and suppress any active toast if user is unauthenticated or in guest mode
  useEffect(() => {
    if (!isUserAuthenticated) {
      setActiveToast(null);
      if (toastTimeoutRef.current) {
        clearTimeout(toastTimeoutRef.current);
        toastTimeoutRef.current = null;
      }
    }
  }, [isUserAuthenticated]);

  const addNotification = useCallback((notif: Omit<AppNotification, 'id' | 'timestamp' | 'isRead'>) => {
    if (!currentUser || !isAuthenticated) {
      return;
    }

    const newNotif: AppNotification = {
      ...notif,
      id: Math.random().toString(36).substr(2, 9),
      timestamp: Date.now(),
      isRead: false,
    };
    setNotifications((prev) => [newNotif, ...prev].slice(0, 200));
    showToastNotification(newNotif);
  }, [currentUser, isAuthenticated, showToastNotification]);

  // Merge server-persisted chat notifications idempotently
  const mergeServerChatNotifications = useCallback(
    (items: ServerChatNotification[], showToastForNew = false) => {
      if (!items || items.length === 0) return;
      const mapped = items.map(mapServerChatNotificationToApp);
      let newestToToast: AppNotification | null = null;

      setNotifications((prev) => {
        const byId = new Map<string, AppNotification>();
        for (const existing of prev) {
          if (existing?.id) byId.set(existing.id, existing);
        }
        for (const incoming of mapped) {
          const existing = byId.get(incoming.id);
          if (!existing) {
            byId.set(incoming.id, incoming);
            if (showToastForNew && !incoming.isRead) {
              if (!newestToToast || incoming.timestamp > newestToToast.timestamp) {
                newestToToast = incoming;
              }
            }
          } else {
            byId.set(incoming.id, {
              ...existing,
              ...incoming,
              isRead: Boolean(existing.isRead || incoming.isRead)
            });
          }
        }
        return Array.from(byId.values())
          .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))
          .slice(0, 200);
      });

      if (newestToToast) {
        showToastNotification(newestToToast);
      }
    },
    [showToastNotification]
  );

  const currentUserRef = React.useRef(currentUser);
  currentUserRef.current = currentUser;
  const syncNotifInFlightRef = React.useRef(false);
  const lastSyncNotifAtRef = React.useRef(0);
  const chatSyncFailuresRef = React.useRef(0);

  // Sync persistent chat notifications from server for Buyers, Suppliers, AND Admin
  const syncPersistentChatNotifications = useCallback(
    async (showToastForFresh = false): Promise<boolean> => {
      const user = currentUserRef.current;
      if (!user || !isAuthenticated || syncNotifInFlightRef.current) return true;
      syncNotifInFlightRef.current = true;
      lastSyncNotifAtRef.current = Date.now();
      try {
        const { fetchPersistentChatNotifications } = await import('../services/multiIdentityChatService');
        const role = isAdminUser ? 'ADMIN' : String(user.role || 'SUPPLIER').toUpperCase();
        const list = await fetchPersistentChatNotifications({
          role,
          userId: user.id,
          email: user.email,
          companyName: user.companyName,
          authToken: user.token,
          limit: 100,
          throwOnError: true
        });
        chatSyncFailuresRef.current = 0;
        if (list.length > 0) {
          mergeServerChatNotifications(list, showToastForFresh);
        }
        return true;
      } catch {
        chatSyncFailuresRef.current += 1;
        return false;
      } finally {
        syncNotifInFlightRef.current = false;
      }
    },
    [isAuthenticated, isAdminUser, mergeServerChatNotifications]
  );

  const authUserKey = currentUser
    ? `${currentUser.id || ''}:${currentUser.email || ''}:${currentUser.role || ''}:${currentUser.token ? '1' : '0'}`
    : '';

  // Subscribe to BroadcastChannel cross-tab chat events + bounded HTTP sync for authenticated users
  useEffect(() => {
    const activeUser = currentUserRef.current;
    if (!isUserAuthenticated || !activeUser || !authUserKey) return;

    let cancelled = false;
    let unsub: (() => void) | null = null;
    let flushFn: ((token?: string) => Promise<any>) | null = null;
    let pollTimer: number | null = null;
    chatSyncFailuresRef.current = 0;

    // Initial pull from durable server store (no toast flood on initial mount) + flush any queued offline messages
    void syncPersistentChatNotifications(false);
    import('../services/multiIdentityChatService')
      .then((chatMod) => {
        if (cancelled) return;
        flushFn = chatMod.flushPendingChatOutbox;
        void chatMod.flushPendingChatOutbox(activeUser.token);
        unsub = chatMod.subscribeMultiIdentityChatEvents((evt) => {
          const user = currentUserRef.current;
          if (!user) return;
          if (evt.type === 'chat:connected') {
            void chatMod.flushPendingChatOutbox(user.token);
            if (Date.now() - lastSyncNotifAtRef.current > 4000 && chatSyncFailuresRef.current < 2) {
              void syncPersistentChatNotifications(false);
            }
          } else if (evt.type === 'chat:notifications_created') {
            const incomingList: ServerChatNotification[] = Array.isArray(evt.payload?.notifications)
              ? evt.payload.notifications
              : [];
            const matched = incomingList.filter((n) => doesServerNotifMatchCurrentUser(n, user));
            if (matched.length > 0) {
              mergeServerChatNotifications(matched, true);
            }
          } else if (evt.type === 'chat:new_message') {
            if (chatSyncFailuresRef.current < 2) {
              void syncPersistentChatNotifications(true);
            }
          } else if (evt.type === 'chat:messages_read') {
            const convId = String(evt.payload?.conversationId || '');
            const readerRole = String(evt.payload?.readerRole || '');
            if (!convId) return;
            const readByMe =
              (isAdminUser && readerRole === 'buyer_identity') ||
              (!isAdminUser && readerRole === 'supplier') ||
              (!isAdminUser && String(user.role || '').toUpperCase() === 'BUYER' && readerRole === 'buyer_identity');
            if (readByMe) {
              setNotifications((prev) =>
                prev.map((n) => (n.conversationId === convId && !n.isRead ? { ...n, isRead: true } : n))
              );
            }
          }
        });
      })
      .catch(() => {});

    const scheduleNextSync = () => {
      if (cancelled || chatSyncFailuresRef.current >= 2) return;
      if (pollTimer) window.clearTimeout(pollTimer);
      const delay = 25000 * Math.pow(2, chatSyncFailuresRef.current);
      pollTimer = window.setTimeout(async () => {
        if (cancelled || chatSyncFailuresRef.current >= 2) return;
        if (!document.hidden && document.visibilityState === 'visible') {
          await syncPersistentChatNotifications(true);
        }
        if (!cancelled && chatSyncFailuresRef.current < 2) {
          scheduleNextSync();
        }
      }, delay);
    };
    scheduleNextSync();

    const onOnlineOrFocus = () => {
      if (chatSyncFailuresRef.current >= 2) return;
      if (!document.hidden && document.visibilityState === 'visible') {
        const user = currentUserRef.current;
        if (!user || Date.now() - lastSyncNotifAtRef.current < 3000) return;
        if (flushFn) void flushFn(user.token);
        void syncPersistentChatNotifications(true);
      }
    };

    window.addEventListener('online', onOnlineOrFocus);
    window.addEventListener('focus', onOnlineOrFocus);
    document.addEventListener('visibilitychange', onOnlineOrFocus);

    return () => {
      cancelled = true;
      if (unsub) unsub();
      if (pollTimer) window.clearTimeout(pollTimer);
      window.removeEventListener('online', onOnlineOrFocus);
      window.removeEventListener('focus', onOnlineOrFocus);
      document.removeEventListener('visibilitychange', onOnlineOrFocus);
    };
  }, [isUserAuthenticated, authUserKey, isAdminUser, syncPersistentChatNotifications, mergeServerChatNotifications]);

  // Global listener for cross-app notifications (delete, edit, upload, system)
  useEffect(() => {
    const handleCustomNotify = (e: Event) => {
      if (!currentUser || !isAuthenticated) {
        return;
      }
      const customEvent = e as CustomEvent<Omit<AppNotification, 'id' | 'timestamp' | 'isRead'>>;
      if (customEvent.detail && customEvent.detail.title) {
        addNotification(customEvent.detail);
      }
    };
    window.addEventListener('tradeheaven_notify', handleCustomNotify);
    return () => window.removeEventListener('tradeheaven_notify', handleCustomNotify);
  }, [addNotification, currentUser, isAuthenticated]);

  const evaluateQueueHealthAndNotify = useCallback(
    (queue: DeliveryQueueHealthStatus) => {
      if (!currentUser || !isAuthenticated || currentUser.role !== 'ADMIN') {
        return;
      }

      setDeliveryQueueStatus((prev) => {
        if (
          prev.consecutiveFailures === queue.consecutiveFailures &&
          prev.isFlagged === queue.isFlagged &&
          prev.queueDepth === queue.queueDepth &&
          prev.totalProcessed === queue.totalProcessed &&
          prev.lastFailureAlertId === queue.lastFailureAlertId
        ) {
          return prev;
        }
        return queue;
      });

      const threshold = queue.failureThreshold || 5;
      const isFlagged = queue.isFlagged || queue.consecutiveFailures >= threshold;

      if (isFlagged) {
        const alertKey =
          queue.lastFailureAlertId ||
          `dq-streak-${queue.consecutiveFailures}-${queue.lastFailureAlertTriggeredAt || 'active'}`;

        if (lastNotifiedAlertIdRef.current !== alertKey) {
          lastNotifiedAlertIdRef.current = alertKey;
          try {
            localStorage.setItem('tradeheaven_last_queue_alert_id', alertKey);
          } catch {
            // ignore
          }

          addNotification({
            type: 'SYSTEM',
            title: `Delivery Queue Alert: ${queue.consecutiveFailures} Consecutive Failures`,
            message: `The serialized SMTP delivery queue experienced ${queue.consecutiveFailures} consecutive failures (Threshold: ${threshold}). Last error: ${
              queue.lastFailureReason || 'Upstream SMTP transport failure'
            }. Status flagged in Admin Console.`,
            linkView: 'CLIENT_ADMIN'
          });
        }
      } else if (queue.consecutiveFailures === 0 && lastNotifiedAlertIdRef.current) {
        lastNotifiedAlertIdRef.current = null;
        try {
          localStorage.removeItem('tradeheaven_last_queue_alert_id');
        } catch {
          // ignore
        }
      }
    },
    [addNotification, currentUser, isAuthenticated]
  );

  const refreshDeliveryQueueStatus = useCallback(async (): Promise<DeliveryQueueHealthStatus | null> => {
    if (!currentUser || !isAuthenticated || currentUser.role !== 'ADMIN') {
      return null;
    }

    try {
      const response = await fetch('/api/v1/auth/email-queue-status', {
        headers: { Accept: 'application/json' }
      });
      if (!response.ok) return null;
      const data = await response.json();
      if (data?.success && data?.queue) {
        evaluateQueueHealthAndNotify(data.queue);
        return data.queue as DeliveryQueueHealthStatus;
      }
    } catch {
      // ignore transient network errors during background polling
    }
    return null;
  }, [evaluateQueueHealthAndNotify, currentUser, isAuthenticated]);

  const resetDeliveryQueueAlert = useCallback(async () => {
    if (!currentUser || !isAuthenticated || currentUser.role !== 'ADMIN') return;
    try {
      const response = await fetch('/api/v1/auth/email-queue-reset-alert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' }
      });
      if (response.ok) {
        const data = await response.json();
        if (data?.queue) {
          evaluateQueueHealthAndNotify(data.queue);
        }
      }
    } catch {
      // ignore
    }
  }, [evaluateQueueHealthAndNotify, currentUser, isAuthenticated]);

  const simulateDeliveryQueueFailures = useCallback(
    async (count = 5) => {
      if (!currentUser || !isAuthenticated || currentUser.role !== 'ADMIN') return;
      try {
        const response = await fetch('/api/v1/auth/email-queue-simulate-failures', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({
            count,
            reason: 'SMTP relay timeout after 5 consecutive serialized dispatch attempts'
          })
        });
        if (response.ok) {
          const data = await response.json();
          if (data?.queue) {
            evaluateQueueHealthAndNotify(data.queue);
          }
        }
      } catch {
        // ignore
      }
    },
    [evaluateQueueHealthAndNotify, currentUser, isAuthenticated]
  );

  const lastSeenAuthEventIdRef = useRef<string | null>(
    (() => {
      try {
        return typeof window !== 'undefined' ? localStorage.getItem('tradeheaven_last_auth_event_id') : null;
      } catch {
        return null;
      }
    })()
  );

  const pollAdminAuthEvents = useCallback(async () => {
    if (!currentUser || !isAuthenticated || currentUser.role !== 'ADMIN') {
      return;
    }
    try {
      const response = await fetch('/api/v1/admin/auth-events', {
        headers: { Accept: 'application/json' },
        cache: 'no-cache'
      });
      if (!response.ok) return;
      const data = await response.json();
      const events: Array<{
        id: string;
        eventType: 'LOGIN' | 'LOGOUT';
        email: string;
        name: string;
        role: string;
        companyName?: string;
        currentView?: string;
        timestamp: string;
      }> = Array.isArray(data?.events) ? data.events : [];
      if (events.length === 0) return;

      const latestId = events[0].id;
      const lastSeenId = lastSeenAuthEventIdRef.current;

      if (!lastSeenId) {
        lastSeenAuthEventIdRef.current = latestId;
        try {
          localStorage.setItem('tradeheaven_last_auth_event_id', latestId);
        } catch {}
        return;
      }

      if (lastSeenId === latestId) return;

      const lastSeenIdx = events.findIndex((evt) => evt.id === lastSeenId);
      const unseenEvents = lastSeenIdx === -1 ? events.slice(0, 5) : events.slice(0, lastSeenIdx);

      lastSeenAuthEventIdRef.current = latestId;
      try {
        localStorage.setItem('tradeheaven_last_auth_event_id', latestId);
      } catch {}

      for (const evt of [...unseenEvents].reverse()) {
        const isLogin = evt.eventType === 'LOGIN';
        addNotification({
          type: 'SYSTEM',
          title: isLogin
            ? `User Logged In: ${evt.name || evt.email}`
            : `User Logged Out: ${evt.name || evt.email}`,
          message: `${evt.role} (${evt.email}${evt.companyName ? ` • ${evt.companyName}` : ''}) ${
            isLogin ? 'signed in to' : 'signed out from'
          } ${evt.currentView || 'HOMEPAGE'}.`,
          linkView: 'CLIENT_ADMIN'
        });
      }
    } catch {
      // ignore transient network errors
    }
  }, [addNotification, currentUser, isAuthenticated]);

  // Poll server-side delivery queue health (45s) and live login/logout events (25s) for authenticated Admins with 2-failure hard stop
  useEffect(() => {
    if (!currentUser || !isAuthenticated || currentUser.role !== 'ADMIN') {
      return;
    }
    let cancelled = false;
    let queueFailures = 0;
    let authFailures = 0;
    let queueTimer: number | null = null;
    let authTimer: number | null = null;

    const scheduleQueue = () => {
      if (cancelled || queueFailures >= 2) return;
      const delay = 45000 * Math.pow(2, queueFailures);
      queueTimer = window.setTimeout(async () => {
        if (cancelled || queueFailures >= 2) return;
        if (!document.hidden && document.visibilityState === 'visible') {
          const ok = await refreshDeliveryQueueStatus();
          queueFailures = ok !== null ? 0 : queueFailures + 1;
        }
        if (!cancelled && queueFailures < 2) scheduleQueue();
      }, delay);
    };

    const scheduleAuth = () => {
      if (cancelled || authFailures >= 2) return;
      const delay = 25000 * Math.pow(2, authFailures);
      authTimer = window.setTimeout(async () => {
        if (cancelled || authFailures >= 2) return;
        if (!document.hidden && document.visibilityState === 'visible') {
          try {
            await pollAdminAuthEvents();
            authFailures = 0;
          } catch {
            authFailures += 1;
          }
        }
        if (!cancelled && authFailures < 2) scheduleAuth();
      }, delay);
    };

    void refreshDeliveryQueueStatus().then((res) => {
      if (res === null) queueFailures = 1;
      scheduleQueue();
    });
    void pollAdminAuthEvents().then(
      () => scheduleAuth(),
      () => {
        authFailures = 1;
        scheduleAuth();
      }
    );

    return () => {
      cancelled = true;
      if (queueTimer) window.clearTimeout(queueTimer);
      if (authTimer) window.clearTimeout(authTimer);
    };
  }, [refreshDeliveryQueueStatus, pollAdminAuthEvents, currentUser, isAuthenticated]);

  const markAsRead = useCallback(
    (id: string) => {
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
      );
      if (currentUser && isAuthenticated && id.startsWith('chatnotif-')) {
        void import('../services/multiIdentityChatService')
          .then(({ markPersistentChatNotificationsRead }) =>
            markPersistentChatNotificationsRead({
              ids: [id],
              role: isAdminUser ? 'ADMIN' : String(currentUser.role || 'SUPPLIER').toUpperCase(),
              userId: currentUser.id,
              email: currentUser.email,
              companyName: currentUser.companyName,
              authToken: currentUser.token
            })
          )
          .catch(() => {});
      }
    },
    [currentUser, isAuthenticated, isAdminUser]
  );

  const markAllAsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    if (currentUser && isAuthenticated) {
      void import('../services/multiIdentityChatService')
        .then(({ markPersistentChatNotificationsRead }) =>
          markPersistentChatNotificationsRead({
            markAll: true,
            role: isAdminUser ? 'ADMIN' : String(currentUser.role || 'SUPPLIER').toUpperCase(),
            userId: currentUser.id,
            email: currentUser.email,
            companyName: currentUser.companyName,
            authToken: currentUser.token
          })
        )
        .catch(() => {});
    }
  }, [currentUser, isAuthenticated, isAdminUser]);

  const clearAll = useCallback(() => {
    setNotifications([]);
    if (currentUser && isAuthenticated) {
      void import('../services/multiIdentityChatService')
        .then(({ markPersistentChatNotificationsRead }) =>
          markPersistentChatNotificationsRead({
            markAll: true,
            role: isAdminUser ? 'ADMIN' : String(currentUser.role || 'SUPPLIER').toUpperCase(),
            userId: currentUser.id,
            email: currentUser.email,
            companyName: currentUser.companyName,
            authToken: currentUser.token
          })
        )
        .catch(() => {});
    }
  }, [currentUser, isAuthenticated, isAdminUser]);

  const openNotificationTarget = useCallback(
    (notif: AppNotification) => {
      markAsRead(notif.id);
      setActiveToast(null);
      if (notif.conversationId) {
        if (isAdminUser) {
          void import('../services/multiIdentityChatService')
            .then(({ setPendingAdminBuyerDeskFocus }) => {
              setPendingAdminBuyerDeskFocus({
                conversationId: notif.conversationId!,
                identityId: notif.identityId
              });
            })
            .catch(() => {});
          window.dispatchEvent(
            new CustomEvent('tradeheaven_open_admin_buyer_desk', {
              detail: {
                conversationId: notif.conversationId,
                identityId: notif.identityId
              }
            })
          );
          return;
        }
        void import('../services/multiIdentityChatService')
          .then(({ setPendingInboxConversationFocus }) => {
            setPendingInboxConversationFocus(notif.conversationId!);
          })
          .catch(() => {});
        window.dispatchEvent(
          new CustomEvent('tradeheaven_open_inbox_conversation', {
            detail: { conversationId: notif.conversationId }
          })
        );
        return;
      }
      if (notif.linkView) {
        window.dispatchEvent(new CustomEvent('tradeheaven_navigate', { detail: notif.linkView }));
      }
    },
    [isAdminUser, markAsRead]
  );

  const visibleNotifications = isUserAuthenticated ? notifications : [];
  const unreadCount = isUserAuthenticated ? notifications.filter((n) => !n.isRead).length : 0;
  const isDeliveryQueueFlagged =
    Boolean(isUserAuthenticated && currentUser?.role === 'ADMIN') &&
    (deliveryQueueStatus.isFlagged ||
      deliveryQueueStatus.consecutiveFailures >= (deliveryQueueStatus.failureThreshold || 5));

  return (
    <NotificationContext.Provider
      value={{
        notifications: visibleNotifications,
        unreadCount,
        deliveryQueueStatus,
        isDeliveryQueueFlagged,
        addNotification,
        markAsRead,
        markAllAsRead,
        clearAll,
        openNotificationTarget,
        refreshDeliveryQueueStatus,
        resetDeliveryQueueAlert,
        simulateDeliveryQueueFailures,
      }}
    >
      {children}

      {/* Floating On-Screen Toast Notification - Strictly verified for authenticated users only */}
      {isUserAuthenticated && activeToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-[9999] max-w-sm sm:max-w-md w-[calc(100vw-2rem)] bg-slate-900/98 text-white p-4 rounded-2xl shadow-2xl border border-slate-700/80 flex items-start gap-3.5 animate-in fade-in slide-in-from-bottom-5 duration-200"
        >
          <div
            className={`p-2 rounded-xl shrink-0 mt-0.5 ${
              activeToast.type === 'DELETE'
                ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                : activeToast.type === 'UPLOAD'
                  ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                  : activeToast.type === 'EDIT'
                    ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                    : activeToast.type === 'MESSAGE'
                      ? 'bg-sky-500/20 text-sky-300 border border-sky-500/30'
                      : 'bg-blue-500/20 text-blue-400 border border-blue-500/30'
            }`}
          >
            {activeToast.type === 'DELETE' ? (
              <Trash2 className="w-4 h-4" />
            ) : activeToast.type === 'UPLOAD' ? (
              <Upload className="w-4 h-4" />
            ) : activeToast.type === 'EDIT' ? (
              <Edit className="w-4 h-4" />
            ) : activeToast.type === 'MESSAGE' ? (
              <MessageSquare className="w-4 h-4" />
            ) : (
              <CheckCircle2 className="w-4 h-4" />
            )}
          </div>

          <div className="flex-1 min-w-0 pr-1">
            <div className="flex items-center gap-2">
              <span
                className={`text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded ${
                  activeToast.type === 'DELETE'
                    ? 'bg-rose-500 text-white'
                    : activeToast.type === 'UPLOAD'
                      ? 'bg-emerald-500 text-slate-950 font-black'
                      : activeToast.type === 'EDIT'
                        ? 'bg-amber-400 text-slate-950 font-black'
                        : activeToast.type === 'MESSAGE'
                          ? 'bg-sky-500 text-slate-950 font-black'
                          : 'bg-blue-500 text-white'
                }`}
              >
                {activeToast.type}
              </span>
              <span className="text-xs font-black truncate">{activeToast.title}</span>
            </div>
            <p className="text-[11px] text-slate-300 mt-1 line-clamp-2 leading-relaxed">
              {activeToast.message}
            </p>
            {(activeToast.conversationId || activeToast.linkView) && (
              <button
                type="button"
                onClick={() => openNotificationTarget(activeToast)}
                className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-bold text-blue-300 hover:text-blue-200 underline cursor-pointer"
              >
                <span>{activeToast.conversationId ? 'Open Message Thread' : 'View in App'}</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setActiveToast(null)}
            className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
            title="Dismiss notification"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </NotificationContext.Provider>
  );
};

export const useNotifications = () => {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotifications must be used within a NotificationProvider');
  }
  return context;
};


