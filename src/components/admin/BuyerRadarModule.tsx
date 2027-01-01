import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  MapPin,
  Radar,
  Search,
  Globe,
  BookmarkCheck,
  BrainCircuit,
  Loader2,
  CheckCircle2,
  ThumbsDown,
  FileSpreadsheet,
  Mail,
  CalendarClock,
  ExternalLink,
  Trash2,
  Plus,
  LogOut,
  AlertTriangle,
  History,
  BadgeCheck,
  Filter,
  MessageSquare,
  Gift,
  Factory,
  ShoppingBag,
  RefreshCw
} from 'lucide-react';
import type { AuthUser } from '../../types';
import { useNotifications } from '../../context/NotificationContext';
import {
  buyerRadarService,
  REJECT_REASON_TAGS,
  type BuyerRadarLead,
  type BuyerRadarLearningRules,
  type BuyerRadarScope,
  type BuyerRadarSearchSession,
  type BuyerRadarStats,
  type BuyerRadarTargetRole
} from '../../services/buyerRadarService';
import {
  activatePortalCrmSession,
  initWorkspaceAuth,
  signInWithGoogleWorkspace,
  signOutGoogleWorkspace,
  WorkspaceAuthRequiredError,
  WorkspaceUnauthorizedDomainError,
  type WorkspaceAuthState
} from '../../services/googleWorkspaceAuth';
import {
  exportLeadsToGoogleSheet,
  scheduleCalendarFollowUp,
  sendGmailBuyerPitch
} from '../../services/googleWorkspaceCrmService';
import { BuyerRadarMapPane, type TransientMapBuyer } from './BuyerRadarMapPane';
import {
  CalendarFollowUpConfirmModal,
  GmailPitchConfirmModal,
  PublishSeoConfirmModal,
  SheetExportConfirmModal
} from './BuyerRadarWorkspaceModals';
import { ChristmasGiftEmailTab } from './ChristmasGiftEmailTab';

interface BuyerRadarModuleProps {
  currentUser?: AuthUser | null;
  scope?: BuyerRadarScope;
  defaultTargetRole?: BuyerRadarTargetRole;
}

type RadarModeTab = 'MAPS' | 'TENDERS' | 'PIPELINE' | 'LEARNING' | 'CHRISTMAS_EMAIL';

const MARKET_PRESETS: Array<{
  label: string;
  market: string;
  region: string;
  center: { lat: number; lng: number };
}> = [
  { label: 'USA', market: 'United States', region: 'us', center: { lat: 39.8283, lng: -98.5795 } },
  { label: 'UK', market: 'United Kingdom', region: 'gb', center: { lat: 52.3555, lng: -1.1743 } },
  { label: 'EU (Rotterdam)', market: 'Rotterdam, Netherlands', region: 'nl', center: { lat: 51.9244, lng: 4.4777 } },
  { label: 'UAE / GCC', market: 'Dubai, United Arab Emirates', region: 'ae', center: { lat: 25.2048, lng: 55.2708 } },
  { label: 'Singapore', market: 'Singapore', region: 'sg', center: { lat: 1.3521, lng: 103.8198 } }
];

const BUYER_TYPES = [
  'Importer / Wholesaler',
  'Distributor',
  'Bulk Buyer / Trading Co.',
  'Retail Chain Procurement',
  'Trade / Tender Buyer'
];

const SUPPLIER_TYPES = [
  'Manufacturer / Factory',
  'Verified Exporter',
  'Wholesale Supplier',
  'OEM / Private Label Producer',
  'Raw Material Producer'
];

const EMPTY_RULES: BuyerRadarLearningRules = { suppressions: [], boosts: [] };
const EMPTY_STATS: BuyerRadarStats = {
  totalSearches: 0,
  totalLeads: 0,
  newLeads: 0,
  approvedLeads: 0,
  contactedLeads: 0,
  repliedLeads: 0,
  rejectedLeads: 0,
  publishedSeoLeads: 0,
  suppressionRulesCount: 0,
  boostRulesCount: 0,
  totalSuppressedHits: 0
};

export const BuyerRadarModule: React.FC<BuyerRadarModuleProps> = ({
  currentUser,
  scope = 'ADMIN',
  defaultTargetRole
}) => {
  const isAdmin = scope === 'ADMIN';
  const resolvedInitialRole: BuyerRadarTargetRole =
    defaultTargetRole || (String(currentUser?.role || '').toUpperCase() === 'BUYER' ? 'SUPPLIERS' : 'BUYERS');

  const { addNotification } = useNotifications();
  const triggerToast = useCallback(
    (type: 'success' | 'error' | 'info' | 'warning', message: string) => {
      try {
        addNotification({
          type: type === 'warning' || type === 'error' ? 'SECURITY' : 'SYSTEM',
          title: type === 'error' ? 'Notice' : 'Buyer Radar',
          message
        });
      } catch {}
    },
    [addNotification]
  );

  // Role & mode state
  const [targetRole, setTargetRole] = useState<BuyerRadarTargetRole>(resolvedInitialRole);
  const [activeTab, setActiveTab] = useState<RadarModeTab>('MAPS');
  const [productQuery, setProductQuery] = useState('copper powder');
  const [market, setMarket] = useState('Dubai, United Arab Emirates');
  const [regionCode, setRegionCode] = useState('ae');
  const [radiusKm, setRadiusKm] = useState(150);
  const [businessType, setBusinessType] = useState(
    resolvedInitialRole === 'SUPPLIERS' ? SUPPLIER_TYPES[0] : BUYER_TYPES[0]
  );
  const [mapCenter, setMapCenter] = useState<{ lat: number; lng: number }>({ lat: 25.2048, lng: 55.2708 });
  const [mapSearchTriggerId, setMapSearchTriggerId] = useState(0);

  // Update business type options when switching Find Buyers <-> Find Suppliers
  const handleSwitchTargetRole = (nextRole: BuyerRadarTargetRole) => {
    setTargetRole(nextRole);
    setBusinessType(nextRole === 'SUPPLIERS' ? SUPPLIER_TYPES[0] : BUYER_TYPES[0]);
    setLatestTenderLeads([]);
    setTenderWaveNumber(0);
  };

  // Server-persisted state
  const [loadingState, setLoadingState] = useState(true);
  const [stateError, setStateError] = useState<string | null>(null);
  const [searches, setSearches] = useState<BuyerRadarSearchSession[]>([]);
  const [leads, setLeads] = useState<BuyerRadarLead[]>([]);
  const [learningRules, setLearningRules] = useState<BuyerRadarLearningRules>(EMPTY_RULES);
  const [stats, setStats] = useState<BuyerRadarStats>(EMPTY_STATS);
  const [liveDiscoveredCount, setLiveDiscoveredCount] = useState(0);
  const [liveSessionSearches, setLiveSessionSearches] = useState(0);
  const [autoSaveSearches, setAutoSaveSearches] = useState<boolean>(() => {
    try { return localStorage.getItem('th_buyer_radar_autosave') !== 'off'; } catch { return true; }
  });
  const toggleAutoSaveSearches = (enabled: boolean) => {
    setAutoSaveSearches(enabled);
    try { localStorage.setItem('th_buyer_radar_autosave', enabled ? 'on' : 'off'); } catch {}
  };

  // Live Web Search state (supports multi-wave deep search!)
  const [searchingTenders, setSearchingTenders] = useState(false);
  const [tenderWaveNumber, setTenderWaveNumber] = useState(0);
  const [tenderError, setTenderError] = useState<string | null>(null);
  const [latestTenderLeads, setLatestTenderLeads] = useState<BuyerRadarLead[]>([]);
  const [latestTenderSummary, setLatestTenderSummary] = useState<string | null>(null);
  const [latestTenderCitations, setLatestTenderCitations] = useState<Array<{ url: string; title?: string }>>([]);

  // Pipeline filters & selection
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [roleFilter, setRoleFilter] = useState<'ALL' | 'BUYERS' | 'SUPPLIERS'>('ALL');
  const [selectedLeadIds, setSelectedLeadIds] = useState<Record<string, boolean>>({});
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [emailDraft, setEmailDraft] = useState('');
  const [rejectingLeadId, setRejectingLeadId] = useState<string | null>(null);
  const [rejectNegKeyword, setRejectNegKeyword] = useState('');

  // Learning rule manual creation
  const [newRuleKind, setNewRuleKind] = useState<'SUPPRESSION' | 'BOOST'>('SUPPRESSION');
  const [newRuleType, setNewRuleType] = useState<'KEYWORD' | 'DOMAIN' | 'PLACE_ID'>('KEYWORD');
  const [newRuleValue, setNewRuleValue] = useState('');
  const [newRuleReason, setNewRuleReason] = useState('Manual Filter');

  // Google Workspace / Portal CRM Auth state (in-memory token only)
  const [workspaceAuth, setWorkspaceAuth] = useState<WorkspaceAuthState>({
    user: null,
    hasToken: false,
    email: null,
    displayName: null
  });
  const [isConnectingWorkspace, setIsConnectingWorkspace] = useState(false);
  const [workspaceDomainWarning, setWorkspaceDomainWarning] = useState<string | null>(null);

  // Confirmation modals
  const [sheetModalLeads, setSheetModalLeads] = useState<BuyerRadarLead[] | null>(null);
  const [gmailModalLead, setGmailModalLead] = useState<BuyerRadarLead | null>(null);
  const [calendarModalLead, setCalendarModalLead] = useState<BuyerRadarLead | null>(null);
  const [publishModalLead, setPublishModalLead] = useState<BuyerRadarLead | null>(null);

  const loadState = useCallback(async () => {
    setLoadingState(true);
    setStateError(null);
    try {
      const data = await buyerRadarService.getState(currentUser, scope);
      setSearches(data.searches || []);
      setLeads(data.leads || []);
      setLearningRules(data.learningRules || EMPTY_RULES);
      setStats(data.stats || EMPTY_STATS);
    } catch (err: any) {
      setStateError(err?.message || 'Failed to load saved Radar history.');
    } finally {
      setLoadingState(false);
    }
  }, [currentUser, scope]);

  useEffect(() => {
    void loadState();
  }, [loadState]);

  useEffect(() => {
    const unsubscribe = initWorkspaceAuth((authState) => {
      setWorkspaceAuth((prev) => (prev.mode === 'PORTAL_CRM' && !authState.user ? prev : authState));
    });
    return () => unsubscribe();
  }, []);

  const handleActivatePortalCrm = () => {
    setWorkspaceDomainWarning(null);
    const crm = activatePortalCrmSession(currentUser?.email, currentUser?.name);
    setWorkspaceAuth(crm);
    triggerToast('info', 'Portal CRM Mode active (Excel .xlsx export, Portal Outreach Desk, Calendar .ics).');
  };

  const handleConnectWorkspace = async () => {
    setIsConnectingWorkspace(true);
    setWorkspaceDomainWarning(null);
    try {
      const state = await signInWithGoogleWorkspace();
      setWorkspaceAuth(state);
      triggerToast('success', `Connected Google Workspace as ${state.email || 'Google user'}.`);
    } catch (err: any) {
      if (err instanceof WorkspaceUnauthorizedDomainError) {
        const crm = activatePortalCrmSession(currentUser?.email, currentUser?.name);
        setWorkspaceAuth(crm);
        setWorkspaceDomainWarning(err.message);
        triggerToast('warning', err.message);
      } else {
        triggerToast('error', err?.message || 'Google Workspace sign-in cancelled or failed.');
      }
    } finally {
      setIsConnectingWorkspace(false);
    }
  };

  const handleDisconnectWorkspace = async () => {
    await signOutGoogleWorkspace();
    setWorkspaceAuth({ user: null, hasToken: false, email: null, displayName: null });
    triggerToast('info', 'Disconnected CRM / Workspace session.');
  };

  const ensureWorkspaceToken = (): boolean => {
    if (!workspaceAuth.hasToken) {
      const crm = activatePortalCrmSession(currentUser?.email, currentUser?.name);
      setWorkspaceAuth(crm);
    }
    return true;
  };

  const runLiveWebWave = async (nextWave: number) => {
    setSearchingTenders(true);
    setTenderError(null);
    try {
      const res = await buyerRadarService.searchLiveTenders(
        {
          productQuery: productQuery.trim(),
          market: market.trim() || 'Global',
          businessType,
          targetRole,
          waveNumber: nextWave,
          autoSave: autoSaveSearches
        },
        currentUser,
        scope
      );
      setTenderWaveNumber(nextWave);
      setLatestTenderLeads((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        const additions = (res.leads || []).filter((l) => !seen.has(l.id));
        return nextWave === 1 ? (res.leads || []) : [...prev, ...additions];
      });
      setLatestTenderSummary(res.session?.summaryMarkdown || null);
      setLatestTenderCitations((prev) => {
        const seen = new Set(prev.map((c) => c.url));
        const merged = [...prev];
        for (const c of res.citations || []) {
          if (!seen.has(c.url)) {
            seen.add(c.url);
            merged.push(c);
          }
        }
        return merged;
      });
      if (autoSaveSearches) { setSearches((prev) => [res.session, ...prev.filter((s) => s.id !== res.session.id)]); setStats(res.stats); setLearningRules(res.learningRules); await loadState(); }
      triggerToast(
        'success',
        `Wave ${nextWave} loaded ${res.leads.length} grounded ${targetRole === 'SUPPLIERS' ? 'supplier' : 'buyer tender'} result${res.leads.length === 1 ? '' : 's'} — ${autoSaveSearches ? 'auto-saved to your private CRM pipeline' : 'preview only, not saved'}.`
      );
    } catch (err: any) {
      setTenderError(err?.message || 'Live web search failed.');
    } finally {
      setSearchingTenders(false);
    }
  };

  const handleRunSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!productQuery.trim()) {
      triggerToast('warning', 'Enter a product or commodity keyword first.');
      return;
    }

    if (activeTab === 'TENDERS') {
      await runLiveWebWave(1);
      return;
    }

    if (activeTab !== 'MAPS') setActiveTab('MAPS');
    if (market.trim()) {
      try {
        const geo = await buyerRadarService.geocode(market.trim(), regionCode, currentUser, scope);
        if (geo.location) setMapCenter(geo.location);
      } catch (err: any) {
        if (err?.quotaExceeded && typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          triggerToast('warning', 'Geocoding quota reached — searching near current map viewport.');
        }
      }
    }
    setMapSearchTriggerId((id) => id + 1);
  };

  const handleMapPlacesDiscovered = useCallback(
    async (newUniquePlaces: TransientMapBuyer[], _suppressed: number, waveNumber: number) => {
      if (!productQuery.trim()) return;
      if (newUniquePlaces.length > 0) {
        setLiveDiscoveredCount((prev) => prev + newUniquePlaces.length);
        setLiveSessionSearches((prev) => Math.max(prev, waveNumber));
      }
      if (!autoSaveSearches) return; // Preview only: explicit Save on a place still works.
      try {
        const res = await buyerRadarService.saveMapSearch(
          {
            productQuery: productQuery.trim(),
            market: market.trim() || 'Global',
            radiusKm,
            businessType,
            targetRole,
            waveNumber,
            places: newUniquePlaces.map((p) => ({
              placeId: p.placeId,
              displayName: p.displayName,
              country: p.country,
              websiteURI: p.websiteURI,
              googleMapsURI: p.googleMapsURI
            }))
          },
          currentUser,
          scope
        );
        setSearches((prev) => [res.session, ...prev.filter((s) => s.id !== res.session.id)]);
        if (Array.isArray(res.savedLeads) && res.savedLeads.length > 0) {
          setLeads((prev) => {
            const byId = new Map(prev.map((l) => [l.id, l]));
            for (const sl of res.savedLeads) {
              if (sl?.id) byId.set(sl.id, sl);
            }
            return Array.from(byId.values());
          });
        }
        setStats(res.stats);
        setLearningRules(res.learningRules);
        setStateError(null);
      } catch (err: any) {
        const msg = err?.message || 'Could not persist map discovery session to server.';
        setStateError(msg);
      }
    },
    [productQuery, market, radiusKm, businessType, targetRole, currentUser, scope, autoSaveSearches]
  );

  const handleSaveMapPlaceLead = async (place: TransientMapBuyer, autoApprove: boolean) => {
    const res = await buyerRadarService.saveMapSearch(
      {
        productQuery: productQuery.trim(),
        market: market.trim() || 'Global',
        radiusKm,
        businessType,
        targetRole,
        waveNumber: place.waveNumber,
        places: [
          {
            placeId: place.placeId,
            displayName: place.displayName,
            country: place.country,
            websiteURI: place.websiteURI,
            googleMapsURI: place.googleMapsURI,
            autoApprove
          }
        ]
      },
      currentUser,
      scope
    );
    setStats(res.stats);
    setLearningRules(res.learningRules);
    await loadState();
    triggerToast('success', `Saved "${place.displayName}" to your Trade Heaven CRM pipeline.`);
  };

  const handleRejectMapPlaceLead = async (
    place: TransientMapBuyer,
    reasonTag: string,
    negativeKeyword?: string
  ) => {
    const existing = leads.find((l) => l.placeId && l.placeId === place.placeId);
    const res = await buyerRadarService.decideLead(
      existing ? existing.id : 'transient',
      {
        action: 'REJECT',
        reasonTag,
        negativeKeyword,
        transientPlace: existing ? undefined : place
      },
      currentUser,
      scope
    );
    setLearningRules(res.learningRules);
    setStats(res.stats);
    await loadState();
    triggerToast('info', `Hidden & learned (${reasonTag}) — future searches skip this match.`);
  };

  const handleLeadDecision = async (leadId: string, payload: Record<string, any>, toastMsg?: string) => {
    try {
      const res = await buyerRadarService.decideLead(leadId, payload, currentUser, scope);
      setLearningRules(res.learningRules);
      setStats(res.stats);
      if (res.deletedId) {
        setLeads((prev) => prev.filter((l) => l.id !== res.deletedId));
      } else if (res.lead) {
        setLeads((prev) => prev.map((l) => (l.id === res.lead!.id ? res.lead! : l)));
        setLatestTenderLeads((prev) => prev.map((l) => (l.id === res.lead!.id ? res.lead! : l)));
      }
      if (toastMsg) triggerToast('success', toastMsg);
    } catch (err: any) {
      triggerToast('error', err?.message || 'Could not update lead.');
    }
  };

  const filteredPipelineLeads = useMemo(() => {
    return leads.filter((l) => {
      if (statusFilter !== 'ALL' && l.status !== statusFilter) return false;
      if (roleFilter !== 'ALL' && (l.targetRole || 'BUYERS') !== roleFilter) return false;
      return true;
    });
  }, [leads, statusFilter, roleFilter]);

  const selectedLeadsList = useMemo(
    () => leads.filter((l) => selectedLeadIds[l.id]),
    [leads, selectedLeadIds]
  );

  const handleConfirmSheetExport = async (sheetInput: string) => {
    if (!sheetModalLeads) return;
    if (workspaceAuth.mode === 'PORTAL_CRM') {
      const XLSX = await import('xlsx');
      const rows = sheetModalLeads.map((l) => ({
        Lead_ID: l.id,
        Role: l.targetRole || 'BUYERS',
        Company: l.companyName,
        Title: l.title,
        Commodity: l.productQuery,
        Country: l.country,
        City: l.city || '',
        Email: l.contactEmail || '',
        Phone: l.contactPhone || '',
        Website: l.website || '',
        Status: l.status,
        Source_URL: l.sourceCitations?.[0]?.url || l.googleMapsUri || ''
      }));
      const ws = XLSX.utils.json_to_sheet(rows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Verified_Leads');
      XLSX.writeFile(wb, `tradeheaven-radar-leads-${Date.now()}.xlsx`);
      const nowIso = new Date().toISOString();
      await Promise.all(
        sheetModalLeads.map((l) =>
          buyerRadarService.decideLead(l.id, { action: 'WORKSPACE_META', sheetSyncedAt: nowIso }, currentUser, scope)
        )
      );
      await loadState();
      setSheetModalLeads(null);
      setSelectedLeadIds({});
      triggerToast('success', `Downloaded Excel workbook with ${sheetModalLeads.length} lead row(s).`);
      return;
    }
    try {
      const result = await exportLeadsToGoogleSheet(sheetModalLeads, sheetInput);
      const nowIso = new Date().toISOString();
      await Promise.all(
        sheetModalLeads.map((l) =>
          buyerRadarService.decideLead(
            l.id,
            { action: 'WORKSPACE_META', sheetSyncedAt: nowIso, sheetUrl: result.spreadsheetUrl },
            currentUser,
            scope
          )
        )
      );
      await loadState();
      setSheetModalLeads(null);
      setSelectedLeadIds({});
      triggerToast(
        'success',
        `Exported ${result.appendedCount} row${result.appendedCount === 1 ? '' : 's'} to Google Sheets (${result.skippedDuplicates} duplicates skipped).`
      );
    } catch (err: any) {
      if (err instanceof WorkspaceAuthRequiredError) {
        setWorkspaceAuth((prev) => ({ ...prev, hasToken: false }));
      }
      throw err;
    }
  };

  const handleConfirmGmailSend = async (payload: { to: string; subject: string; bodyText: string }) => {
    if (!gmailModalLead) return;
    if (workspaceAuth.mode === 'PORTAL_CRM') {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (currentUser?.email) headers['x-user-email'] = currentUser.email;
      headers['x-user-role'] = currentUser?.role || 'ADMIN';
      if ((currentUser as any)?.token) headers['Authorization'] = `Bearer ${(currentUser as any).token}`;
      const res = await fetch('/api/send_outreach_email.php', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          mode: 'send',
          confirmed: true,
          messages: [
            {
              to_email: payload.to,
              company_name: gmailModalLead.companyName,
              role: gmailModalLead.targetRole === 'SUPPLIERS' ? 'supplier' : 'buyer',
              country: gmailModalLead.country,
              subject: payload.subject,
              body: payload.bodyText
            }
          ]
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data?.success === false) {
        throw new Error(data?.error || 'Outreach dispatch failed.');
      }
      await handleLeadDecision(
        gmailModalLead.id,
        { action: 'CONTACTED', emailSubject: payload.subject, contactEmail: payload.to },
        `Outreach dispatched to ${payload.to} via Portal Outreach Desk.`
      );
      setGmailModalLead(null);
      return;
    }
    try {
      await sendGmailBuyerPitch(payload);
      await handleLeadDecision(
        gmailModalLead.id,
        { action: 'CONTACTED', emailSubject: payload.subject, contactEmail: payload.to },
        `Pitch sent to ${payload.to} via Gmail and logged in CRM.`
      );
      setGmailModalLead(null);
    } catch (err: any) {
      if (err instanceof WorkspaceAuthRequiredError) {
        setWorkspaceAuth((prev) => ({ ...prev, hasToken: false }));
      }
      throw err;
    }
  };

  const handleConfirmCalendarEvent = async (payload: {
    summary: string;
    description: string;
    dateTimeLocal: string;
    durationMinutes: number;
    attendeeEmail?: string;
  }) => {
    if (!calendarModalLead) return;
    if (workspaceAuth.mode === 'PORTAL_CRM') {
      const start = new Date(payload.dateTimeLocal);
      const end = new Date(start.getTime() + payload.durationMinutes * 60000);
      const fmt = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
      const ics = [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//Trade Heaven//Buyer Radar//EN',
        'BEGIN:VEVENT',
        `UID:${calendarModalLead.id}@tradeheaven.net`,
        `DTSTAMP:${fmt(new Date())}`,
        `DTSTART:${fmt(start)}`,
        `DTEND:${fmt(end)}`,
        `SUMMARY:${payload.summary.replace(/\n/g, ' ')}`,
        `DESCRIPTION:${payload.description.replace(/\n/g, '\\n')}`,
        'END:VEVENT',
        'END:VCALENDAR'
      ].join('\r\n');
      const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `followup-${calendarModalLead.id}.ics`;
      a.click();
      URL.revokeObjectURL(url);
      await handleLeadDecision(
        calendarModalLead.id,
        { action: 'WORKSPACE_META', calendarEventId: `ics-${Date.now()}` },
        'Downloaded Calendar .ics follow-up reminder.'
      );
      setCalendarModalLead(null);
      return;
    }
    try {
      const created = await scheduleCalendarFollowUp(payload);
      await handleLeadDecision(
        calendarModalLead.id,
        {
          action: 'WORKSPACE_META',
          calendarEventId: created.id,
          calendarEventLink: created.htmlLink
        },
        'Follow-up reminder added to your Google Calendar.'
      );
      setCalendarModalLead(null);
    } catch (err: any) {
      if (err instanceof WorkspaceAuthRequiredError) {
        setWorkspaceAuth((prev) => ({ ...prev, hasToken: false }));
      }
      throw err;
    }
  };

  const handleConfirmPublishSeo = async (payload: { title: string; summary: string }) => {
    if (!publishModalLead) return;
    const res = await buyerRadarService.publishTenderToSeo(publishModalLead.id, payload, currentUser);
    setStats(res.stats);
    setLeads((prev) => prev.map((l) => (l.id === res.lead.id ? res.lead : l)));
    setLatestTenderLeads((prev) => prev.map((l) => (l.id === res.lead.id ? res.lead : l)));
    setPublishModalLead(null);
    triggerToast('success', 'Published to Trade Heaven Public Buy Leads and sitemap refreshed.');
  };

  const statusBadgeClass = (status: string) => {
    switch (status) {
      case 'APPROVED':
        return 'bg-emerald-50 text-emerald-800 border-emerald-200';
      case 'CONTACTED':
        return 'bg-blue-50 text-blue-800 border-blue-200';
      case 'REPLIED':
        return 'bg-indigo-50 text-indigo-800 border-indigo-200';
      case 'PUBLISHED_SEO':
        return 'bg-orange-50 text-orange-800 border-orange-200';
      case 'REJECTED':
        return 'bg-red-50 text-red-700 border-red-200';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  const activeBusinessTypes = targetRole === 'SUPPLIERS' ? SUPPLIER_TYPES : BUYER_TYPES;

  const effectiveStats = useMemo<BuyerRadarStats>(() => {
    const activeLeads = leads || [];
    const activeSearches = searches || [];
    const rulesSup = learningRules?.suppressions?.length || 0;
    const rulesBoost = learningRules?.boosts?.length || 0;
    return {
      totalSearches: Math.max(stats.totalSearches || 0, activeSearches.length, liveSessionSearches),
      totalLeads: Math.max(stats.totalLeads || 0, activeLeads.length, liveDiscoveredCount),
      newLeads: Math.max(stats.newLeads || 0, activeLeads.filter((l) => l.status === 'NEW').length, Math.max(0, liveDiscoveredCount - activeLeads.length)),
      approvedLeads: Math.max(stats.approvedLeads || 0, activeLeads.filter((l) => l.status === 'APPROVED').length),
      contactedLeads: Math.max(stats.contactedLeads || 0, activeLeads.filter((l) => l.status === 'CONTACTED').length),
      repliedLeads: Math.max(stats.repliedLeads || 0, activeLeads.filter((l) => l.status === 'REPLIED').length),
      rejectedLeads: Math.max(stats.rejectedLeads || 0, activeLeads.filter((l) => l.status === 'REJECTED').length),
      publishedSeoLeads: Math.max(stats.publishedSeoLeads || 0, activeLeads.filter((l) => l.status === 'PUBLISHED_SEO').length),
      suppressionRulesCount: Math.max(stats.suppressionRulesCount || 0, rulesSup),
      boostRulesCount: Math.max(stats.boostRulesCount || 0, rulesBoost),
      totalSuppressedHits: stats.totalSuppressedHits || 0
    };
  }, [stats, searches, leads, learningRules, liveDiscoveredCount, liveSessionSearches]);

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-[#0F294D] to-[#163a6b] rounded-2xl p-5 text-white flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 text-orange-300 text-xs font-bold uppercase tracking-wider">
            <Radar className="w-4 h-4" />
            Trade Heaven Live Buyer &amp; Supplier Radar
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
            {targetRole === 'SUPPLIERS'
              ? 'Find Verified Global Suppliers & Factories'
              : 'Find Real-Time Global Buyers & Active Tenders'}
          </h2>
          <p className="text-xs sm:text-sm text-blue-100 max-w-2xl">
            Multi-wave continuous discovery for suppliers and buyers. Auto-save is {autoSaveSearches ? 'ON: searches and new leads save to your private CRM pipeline' : 'OFF: searches are preview-only and are not saved'}; it learns from your rejections, and approved leads can sync to Google Sheets, Gmail &amp; Calendar.
          </p>

          {/* Dual Role Switcher */}
          <div className="inline-flex items-center bg-white/10 p-1 rounded-xl border border-white/20 mt-1">
            <button
              type="button"
              onClick={() => handleSwitchTargetRole('BUYERS')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                targetRole === 'BUYERS' ? 'bg-[#EA580C] text-white' : 'text-blue-100 hover:text-white'
              }`}
            >
              <ShoppingBag className="w-3.5 h-3.5" /> Find Buyers
            </button>
            <button
              type="button"
              onClick={() => handleSwitchTargetRole('SUPPLIERS')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                targetRole === 'SUPPLIERS' ? 'bg-emerald-700 text-white' : 'text-blue-100 hover:text-white'
              }`}
            >
              <Factory className="w-3.5 h-3.5" /> Find Suppliers
            </button>
          </div>
        </div>

        {/* Google Workspace / Portal CRM Connect */}
        <div className="shrink-0 bg-white/10 backdrop-blur border border-white/20 rounded-2xl p-3 flex flex-wrap items-center gap-2.5 self-start lg:self-center">
          {workspaceAuth.hasToken ? (
            <>
              <div className="text-xs">
                <p className="font-bold text-emerald-300 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {workspaceAuth.mode === 'PORTAL_CRM' ? 'Portal CRM Desk Active' : 'Workspace Connected'}
                </p>
                <p className="text-white/90 max-w-[190px] truncate">{workspaceAuth.email}</p>
              </div>
              <button
                type="button"
                onClick={handleDisconnectWorkspace}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-semibold cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" /> Reset
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                disabled={isConnectingWorkspace}
                onClick={handleConnectWorkspace}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-900 font-bold text-xs shadow-sm transition-colors cursor-pointer disabled:opacity-70"
              >
                {isConnectingWorkspace ? (
                  <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                ) : (
                  <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                    <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
                    <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
                    <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
                    <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
                  </svg>
                )}
                Sign in with Google
              </button>
              <button
                type="button"
                onClick={handleActivatePortalCrm}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-sm transition-colors cursor-pointer"
              >
                Portal CRM Mode
              </button>
            </>
          )}
        </div>
      </div>

      {workspaceDomainWarning && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3.5 text-xs text-amber-900 flex items-start justify-between gap-3">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <span>{workspaceDomainWarning}</span>
          </div>
          <button
            type="button"
            onClick={() => setWorkspaceDomainWarning(null)}
            className="text-xs font-bold text-amber-800 hover:underline cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Saved Searches', value: effectiveStats.totalSearches, color: 'text-[#0F294D]' },
          { label: 'Pipeline Leads', value: effectiveStats.totalLeads, color: 'text-[#0F294D]' },
          { label: 'Approved', value: effectiveStats.approvedLeads, color: 'text-emerald-700' },
          { label: 'Contacted / Replied', value: effectiveStats.contactedLeads + effectiveStats.repliedLeads, color: 'text-blue-700' },
          { label: 'Published SEO', value: effectiveStats.publishedSeoLeads, color: 'text-[#EA580C]' },
          { label: 'Learned Rules', value: effectiveStats.suppressionRulesCount + effectiveStats.boostRulesCount, color: 'text-indigo-700' }
        ].map((kpi) => (
          <div key={kpi.label} className="bg-white border border-slate-200 rounded-2xl p-3">
            <p className="text-[11px] font-semibold text-slate-500">{kpi.label}</p>
            <p className={`text-xl font-extrabold mt-0.5 ${kpi.color}`}>{kpi.value}</p>
          </div>
        ))}
      </div>

      {/* Top Search Command Bar */}
      {activeTab !== 'CHRISTMAS_EMAIL' && (
        <form
          onSubmit={handleRunSearch}
          className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-12 gap-3">
            <div className="min-w-0 xl:col-span-3">
              <label className="text-[11px] font-bold text-[#0F294D] uppercase tracking-wide block mb-1">
                Product / Commodity
              </label>
              <input
                type="text"
                value={productQuery}
                onChange={(e) => setProductQuery(e.target.value)}
                placeholder="e.g., copper powder, basmati rice, solar panels"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#EA580C]/30 focus:border-[#EA580C]"
              />
            </div>

            <div className="min-w-0 xl:col-span-3">
              <label className="text-[11px] font-bold text-[#0F294D] uppercase tracking-wide block mb-1">
                Target City / Country
              </label>
              <input
                type="text"
                value={market}
                onChange={(e) => setMarket(e.target.value)}
                placeholder="e.g., Dubai, Rotterdam, London"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#EA580C]/30 focus:border-[#EA580C]"
              />
            </div>

            <div className="min-w-0 xl:col-span-2">
              <label className="text-[11px] font-bold text-[#0F294D] uppercase tracking-wide block mb-1">
                {targetRole === 'SUPPLIERS' ? 'Supplier Type' : 'Buyer Type'}
              </label>
              <select
                value={businessType}
                onChange={(e) => setBusinessType(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 bg-white"
              >
                {activeBusinessTypes.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>

            <div className="min-w-[110px] xl:col-span-2">
              <label className="text-[11px] font-bold text-[#0F294D] uppercase tracking-wide block mb-1">
                Radius
              </label>
              <select
                value={radiusKm}
                onChange={(e) => setRadiusKm(Number(e.target.value))}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 bg-white"
              >
                <option value={25}>25 km</option>
                <option value={50}>50 km</option>
                <option value={150}>150 km</option>
                <option value={500}>500 km</option>
              </select>
            </div>

            <div className="sm:col-span-2 xl:col-span-2 flex items-end">
              <button
                type="submit"
                disabled={searchingTenders}
                className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-white font-bold text-sm shadow-xs transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap ${
                  targetRole === 'SUPPLIERS' ? 'bg-emerald-700 hover:bg-emerald-800' : 'bg-[#EA580C] hover:bg-orange-700'
                }`}
              >
                {searchingTenders ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                {targetRole === 'SUPPLIERS' ? 'Find Suppliers' : 'Find Live Buyers'}
              </button>
            </div>
          </div>

          <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 cursor-pointer">
            <input type="checkbox" checked={autoSaveSearches} onChange={(e) => toggleAutoSaveSearches(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#EA580C]" />
            <span className="text-xs text-slate-700"><strong className="text-[#0F294D]">Auto-save searches &amp; leads</strong> — when ON, every Map/Live Web search and its new leads are saved to your private Trade Heaven CRM pipeline. Turn OFF for preview-only searching; explicitly saving a place still works.</span>
          </label>

          {/* Regional Presets */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-[11px] font-bold text-slate-500">Quick Regions:</span>
            {MARKET_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  setMarket(preset.market);
                  setRegionCode(preset.region);
                  setMapCenter(preset.center);
                }}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  market === preset.market
                    ? 'bg-[#0F294D] text-white border-[#0F294D]'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-300'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </form>
      )}

      {/* Mode Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        {(
          [
            {
              id: 'MAPS',
              label: targetRole === 'SUPPLIERS' ? 'Map Suppliers' : 'Map Buyers',
              icon: MapPin
            },
            {
              id: 'TENDERS',
              label: targetRole === 'SUPPLIERS' ? 'Live Web Suppliers' : 'Live Tenders',
              icon: Globe
            },
            { id: 'PIPELINE', label: `Saved Pipeline (${effectiveStats.totalLeads})`, icon: BookmarkCheck },
            { id: 'LEARNING', label: `Learning Rules (${effectiveStats.suppressionRulesCount + effectiveStats.boostRulesCount})`, icon: BrainCircuit },
            ...(isAdmin
              ? [{ id: 'CHRISTMAS_EMAIL' as const, label: 'Christmas Gift Email (Approval)', icon: Gift }]
              : [])
          ] as Array<{ id: RadarModeTab; label: string; icon: any }>
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                active
                  ? tab.id === 'CHRISTMAS_EMAIL'
                    ? 'bg-[#092420] text-[#f3d27a] border border-[#d4af37]'
                    : 'bg-[#0F294D] text-white shadow-xs'
                  : tab.id === 'CHRISTMAS_EMAIL'
                    ? 'bg-emerald-50 text-[#092420] border border-emerald-300 hover:bg-emerald-100'
                    : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {stateError && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-3.5 text-xs text-red-800 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{stateError}</span>
        </div>
      )}

      {/* TAB 1: MAP BUYERS / SUPPLIERS (Continuous Multi-Wave Deep Scan) */}
      {activeTab === 'MAPS' && (
        <BuyerRadarMapPane
          searchTriggerId={mapSearchTriggerId}
          productQuery={productQuery}
          market={market}
          radiusKm={radiusKm}
          businessType={businessType}
          targetRole={targetRole}
          center={mapCenter}
          learningRules={learningRules}
          pipelineLeads={leads}
          currentUser={currentUser}
          scope={scope}
          onPlacesDiscovered={handleMapPlacesDiscovered}
          onSavePlaceLead={handleSaveMapPlaceLead}
          onRejectPlaceLead={handleRejectMapPlaceLead}
          onSwitchToWebSearch={() => setActiveTab('TENDERS')}
          onResetSearch={() => setMapSearchTriggerId(0)}
        />
      )}

      {/* TAB 2: LIVE TENDERS / LIVE WEB SUPPLIERS */}
      {activeTab === 'TENDERS' && (
        <div className="space-y-4">
          <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="text-xs text-[#0F294D]">
              <p className="font-bold flex items-center gap-1.5">
                <BadgeCheck className="w-4 h-4 text-[#EA580C]" />
                {targetRole === 'SUPPLIERS'
                  ? 'Live Web Search — Verified Manufacturers & Suppliers'
                  : 'Live Web Search Grounded Active Buyer Tenders'}
              </p>
              <p className="text-slate-700 mt-0.5">
                Applies your learned boost &amp; suppression rules, skips duplicates, and lets you scan unlimited waves.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              <button
                type="button"
                disabled={searchingTenders}
                onClick={() => void runLiveWebWave(1)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0F294D] hover:bg-[#1a3d6d] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {searchingTenders ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                {tenderWaveNumber === 0 ? 'Scan Live Web' : 'Fresh Wave 1'}
              </button>
              {tenderWaveNumber > 0 && (
                <button
                  type="button"
                  disabled={searchingTenders}
                  onClick={() => void runLiveWebWave(tenderWaveNumber + 1)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#EA580C] hover:bg-orange-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${searchingTenders ? 'animate-spin' : ''}`} />
                  Keep Searching (Wave {tenderWaveNumber + 1})
                </button>
              )}
            </div>
          </div>

          {tenderError && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-3.5 text-xs text-red-800 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{tenderError}</span>
            </div>
          )}

          {latestTenderSummary && (
            <div className="bg-white border border-slate-200 rounded-2xl p-4 text-xs text-slate-700 leading-relaxed">
              <strong className="text-[#0F294D]">Market Snapshot (Wave {tenderWaveNumber}):</strong> {latestTenderSummary}
            </div>
          )}

          {latestTenderLeads.length === 0 && !searchingTenders ? (
            <div className="bg-slate-50 border border-dashed border-slate-300 rounded-2xl p-10 text-center">
              <Globe className="w-8 h-8 text-slate-400 mx-auto mb-2" />
              <p className="text-sm font-bold text-[#0F294D]">No live web scan run yet in this mode</p>
              <p className="text-xs text-slate-600 mt-1">
                Click <strong>Scan Live Web</strong> above to pull real grounded {targetRole === 'SUPPLIERS' ? 'manufacturers and exporters' : 'procurement tenders'} with clickable source links.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {latestTenderLeads.map((lead) => (
                <div key={lead.id} className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${statusBadgeClass(lead.status)}`}>
                        {lead.status}
                      </span>
                      <span className="text-[11px] font-semibold text-slate-500">{lead.country}</span>
                    </div>
                    <h4 className="text-sm font-extrabold text-[#0F294D] mt-2">{lead.title}</h4>
                    <p className="text-xs font-semibold text-slate-600">{lead.companyName}</p>
                    {lead.summary && <p className="text-xs text-slate-700 mt-2 leading-relaxed">{lead.summary}</p>}
                    {lead.sourceCitations.length > 0 && (
                      <div className="flex flex-wrap gap-2 mt-2.5">
                        {lead.sourceCitations.map((c, idx) => (
                          <a
                            key={`${c.url}-${idx}`}
                            href={c.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:underline"
                          >
                            <ExternalLink className="w-3 h-3" />
                            {c.title ? c.title.slice(0, 32) : 'View Source'}
                          </a>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => void handleLeadDecision(lead.id, { action: 'APPROVE' }, 'Approved & boosted similar matches.')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0F294D] text-white text-xs font-bold hover:bg-[#1a3d6d] cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                    </button>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => setPublishModalLead(lead)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#EA580C] text-white text-xs font-bold hover:bg-orange-700 cursor-pointer"
                      >
                        <Globe className="w-3.5 h-3.5" /> Publish to Trade Heaven
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('PIPELINE');
                        setRejectingLeadId(lead.id);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-red-50 hover:text-red-700 cursor-pointer"
                    >
                      <ThumbsDown className="w-3.5 h-3.5" /> Wrong Fit
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {latestTenderCitations.length > 0 && (
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4">
              <p className="text-xs font-bold text-[#0F294D] mb-2">Grounded Web Sources</p>
              <div className="flex flex-wrap gap-3">
                {latestTenderCitations.map((c, idx) => (
                  <a
                    key={`${c.url}-${idx}`}
                    href={c.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-blue-700 hover:underline"
                  >
                    <ExternalLink className="w-3 h-3" /> {c.title || c.url}
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: SAVED PIPELINE & GOOGLE WORKSPACE CRM */}
      {activeTab === 'PIPELINE' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-3 space-y-2.5">
            <div className="bg-white border border-slate-200 rounded-2xl p-3.5">
              <h3 className="text-xs font-extrabold text-[#0F294D] flex items-center gap-1.5 mb-2.5">
                <History className="w-4 h-4 text-[#EA580C]" />
                Auto-Saved Searches ({searches.length})
              </h3>
              {loadingState ? (
                <div className="py-6 flex justify-center">
                  <Loader2 className="w-5 h-5 animate-spin text-slate-400" />
                </div>
              ) : searches.length === 0 ? (
                <p className="text-xs text-slate-500">Every Map or Live Web search saves here automatically.</p>
              ) : (
                <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
                  {searches.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        setProductQuery(s.productQuery);
                        setMarket(s.market);
                        if (s.targetRole) handleSwitchTargetRole(s.targetRole);
                        if (s.businessType) setBusinessType(s.businessType);
                        setActiveTab(s.mode === 'MAPS' ? 'MAPS' : 'TENDERS');
                      }}
                      className="w-full text-left p-2.5 rounded-xl bg-slate-50 hover:bg-blue-50 border border-slate-200 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[10px] font-bold uppercase text-[#EA580C]">
                          {s.targetRole || 'BUYERS'} • {s.mode}
                        </span>
                        <span className="text-[10px] text-slate-500">
                          {new Date(s.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      <p className="text-xs font-bold text-[#0F294D] truncate mt-0.5">{s.productQuery}</p>
                      <p className="text-[11px] text-slate-600 truncate">{s.market}</p>
                      <p className="text-[10px] text-slate-500 mt-1">
                        +{s.savedNewLeadsCount} saved • {s.filteredSuppressedCount} filtered
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-9 space-y-3">
            <div className="bg-white border border-slate-200 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {(['ALL', 'BUYERS', 'SUPPLIERS'] as const).map((rf) => (
                  <button
                    key={rf}
                    type="button"
                    onClick={() => setRoleFilter(rf)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                      roleFilter === rf
                        ? 'bg-[#EA580C] text-white border-[#EA580C]'
                        : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    {rf === 'ALL' ? 'All Roles' : rf}
                  </button>
                ))}
                <span className="w-px h-4 bg-slate-200 mx-1" />
                {(['ALL', 'NEW', 'APPROVED', 'CONTACTED', 'REPLIED', 'PUBLISHED_SEO', 'REJECTED'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                      statusFilter === st
                        ? 'bg-[#0F294D] text-white border-[#0F294D]'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {st.replace('_', ' ')}
                  </button>
                ))}
              </div>

              <button
                type="button"
                disabled={selectedLeadsList.length === 0}
                onClick={() => {
                  if (!ensureWorkspaceToken()) return;
                  setSheetModalLeads(selectedLeadsList);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer disabled:opacity-40"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Export Selected ({selectedLeadsList.length})
              </button>
            </div>

            {filteredPipelineLeads.length === 0 ? (
              <div className="bg-slate-50 border border-dashed border-slate-300 rounded-2xl p-10 text-center">
                <BookmarkCheck className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                <p className="text-sm font-bold text-[#0F294D]">No leads in this filter yet</p>
                <p className="text-xs text-slate-600 mt-1">
                  Run a Map or Live Web search to save buyers or suppliers here automatically.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredPipelineLeads.map((lead) => {
                  const checked = Boolean(selectedLeadIds[lead.id]);
                  const isEditingNote = editingNoteId === lead.id;
                  const isRejecting = rejectingLeadId === lead.id;

                  return (
                    <div key={lead.id} className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              setSelectedLeadIds((prev) => ({ ...prev, [lead.id]: e.target.checked }))
                            }
                            className="mt-1 w-4 h-4 accent-[#0F294D] cursor-pointer"
                          />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${statusBadgeClass(lead.status)}`}>
                                {lead.status.replace('_', ' ')}
                              </span>
                              <span className="text-[10px] font-bold uppercase text-slate-500">
                                {lead.targetRole || 'BUYERS'} • {lead.sourceMode === 'MAPS_REF' ? 'Google Maps Ref' : 'Web Grounded'}
                              </span>
                              {lead.sheetSyncedAt && (
                                <a href={lead.sheetUrl || '#'} target="_blank" rel="noopener noreferrer" className="text-[10px] font-bold text-emerald-700 hover:underline">
                                  In Sheets
                                </a>
                              )}
                              {lead.calendarEventLink && (
                                <a href={lead.calendarEventLink} target="_blank" rel="noopener noreferrer" className="text-[10px] font-bold text-sky-700 hover:underline">
                                  Follow-Up Scheduled
                                </a>
                              )}
                              {lead.publishedUrl && (
                                <a href={lead.publishedUrl} target="_blank" rel="noopener noreferrer" className="text-[10px] font-bold text-[#EA580C] hover:underline">
                                  Live on Trade Heaven
                                </a>
                              )}
                            </div>

                            <h4 className="text-sm font-extrabold text-[#0F294D] mt-1">{lead.companyName}</h4>
                            <p className="text-xs text-slate-700">{lead.title}</p>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                              {lead.country} • Query: {lead.productQuery}
                              {lead.contactEmail ? ` • ${lead.contactEmail}` : ''}
                            </p>
                            {lead.notes && !isEditingNote && (
                              <p className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 mt-2 text-slate-700">
                                {lead.notes}
                              </p>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => void handleLeadDecision(lead.id, { action: 'DELETE' }, 'Lead removed.')}
                          title="Delete lead"
                          className="text-slate-400 hover:text-red-600 p-1 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      {isEditingNote && (
                        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
                          <input
                            type="email"
                            value={emailDraft}
                            onChange={(e) => setEmailDraft(e.target.value)}
                            placeholder="Contact email address (for Gmail outreach)"
                            className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                          />
                          <textarea
                            rows={2}
                            value={noteDraft}
                            onChange={(e) => setNoteDraft(e.target.value)}
                            placeholder="Private workflow notes..."
                            className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                          />
                          <div className="flex gap-2 justify-end">
                            <button type="button" onClick={() => setEditingNoteId(null)} className="px-3 py-1 rounded-lg border border-slate-300 text-xs font-semibold cursor-pointer">
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await handleLeadDecision(lead.id, { action: 'NOTE', notes: noteDraft, contactEmail: emailDraft }, 'Notes saved.');
                                setEditingNoteId(null);
                              }}
                              className="px-3 py-1 rounded-lg bg-[#0F294D] text-white text-xs font-bold cursor-pointer"
                            >
                              Save Notes
                            </button>
                          </div>
                        </div>
                      )}

                      {isRejecting && (
                        <div className="bg-red-50 border border-red-200 rounded-xl p-3 space-y-2">
                          <p className="text-[11px] font-bold text-red-900">
                            Mark as Wrong Fit (adds automatic suppression rules for future searches)
                          </p>
                          <input
                            type="text"
                            value={rejectNegKeyword}
                            onChange={(e) => setRejectNegKeyword(e.target.value)}
                            placeholder="Optional negative keyword to suppress"
                            className="w-full px-2.5 py-1.5 rounded-lg border border-red-200 bg-white text-xs"
                          />
                          <div className="flex flex-wrap gap-1.5">
                            {REJECT_REASON_TAGS.map((tag) => (
                              <button
                                key={tag}
                                type="button"
                                onClick={async () => {
                                  await handleLeadDecision(
                                    lead.id,
                                    { action: 'REJECT', reasonTag: tag, negativeKeyword: rejectNegKeyword.trim() || undefined },
                                    `Marked wrong fit (${tag}) & updated auto-learning rules.`
                                  );
                                  setRejectingLeadId(null);
                                  setRejectNegKeyword('');
                                }}
                                className="px-2.5 py-1 rounded-md bg-white border border-red-300 text-[11px] font-bold text-red-800 hover:bg-red-600 hover:text-white cursor-pointer"
                              >
                                {tag}
                              </button>
                            ))}
                            <button type="button" onClick={() => setRejectingLeadId(null)} className="px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:underline cursor-pointer">
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-2 pt-2.5 border-t border-slate-100">
                        {lead.status === 'NEW' && (
                          <button
                            type="button"
                            onClick={() => void handleLeadDecision(lead.id, { action: 'APPROVE' }, 'Lead approved.')}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0F294D] text-white text-xs font-bold hover:bg-[#1a3d6d] cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            if (!ensureWorkspaceToken()) return;
                            setGmailModalLead(lead);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#EA580C] text-white text-xs font-bold hover:bg-orange-700 cursor-pointer"
                        >
                          <Mail className="w-3.5 h-3.5" /> Pitch via Gmail
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (!ensureWorkspaceToken()) return;
                            setCalendarModalLead(lead);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-[#0F294D] hover:bg-slate-50 cursor-pointer"
                        >
                          <CalendarClock className="w-3.5 h-3.5" /> Follow-Up
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (!ensureWorkspaceToken()) return;
                            setSheetModalLeads([lead]);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-300 text-xs font-semibold text-emerald-800 hover:bg-emerald-50 cursor-pointer"
                        >
                          <FileSpreadsheet className="w-3.5 h-3.5" /> Sheet
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleLeadDecision(lead.id, { action: 'REPLIED' }, 'Marked replied — boosted keyword priority.')}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-indigo-200 text-xs font-semibold text-indigo-800 hover:bg-indigo-50 cursor-pointer"
                        >
                          <MessageSquare className="w-3.5 h-3.5" /> Replied
                        </button>
                        {isAdmin && lead.sourceMode !== 'MAPS_REF' && (
                          <button
                            type="button"
                            onClick={() => setPublishModalLead(lead)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-orange-300 text-xs font-semibold text-[#EA580C] hover:bg-orange-50 cursor-pointer"
                          >
                            <Globe className="w-3.5 h-3.5" /> Publish SEO
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setEditingNoteId(lead.id);
                            setNoteDraft(lead.notes || '');
                            setEmailDraft(lead.contactEmail || '');
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                        >
                          Notes / Email
                        </button>
                        <button
                          type="button"
                          onClick={() => setRejectingLeadId(isRejecting ? null : lead.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 text-xs font-semibold text-red-700 hover:bg-red-50 cursor-pointer ml-auto"
                        >
                          <ThumbsDown className="w-3.5 h-3.5" /> Wrong Fit
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: SELF-LEARNING RULES */}
      {activeTab === 'LEARNING' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-4">
            <h3 className="text-sm font-extrabold text-[#0F294D] flex items-center gap-2 mb-3">
              <BrainCircuit className="w-4 h-4 text-[#EA580C]" />
              Add Manual Auto-Learning Rule
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
              <select
                value={newRuleKind}
                onChange={(e) => setNewRuleKind(e.target.value as 'SUPPRESSION' | 'BOOST')}
                className="md:col-span-2 px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white font-semibold"
              >
                <option value="SUPPRESSION">Suppress (Hide)</option>
                <option value="BOOST">Boost (Prioritize)</option>
              </select>
              {newRuleKind === 'SUPPRESSION' && (
                <select
                  value={newRuleType}
                  onChange={(e) => setNewRuleType(e.target.value as 'KEYWORD' | 'DOMAIN' | 'PLACE_ID')}
                  className="md:col-span-2 px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white font-semibold"
                >
                  <option value="KEYWORD">Keyword</option>
                  <option value="DOMAIN">Domain</option>
                  <option value="PLACE_ID">Place ID</option>
                </select>
              )}
              <input
                type="text"
                value={newRuleValue}
                onChange={(e) => setNewRuleValue(e.target.value)}
                placeholder={newRuleKind === 'BOOST' ? 'e.g., OEM buyer, bulk container' : 'e.g., retail, boutique, spamdomain.com'}
                className={`${newRuleKind === 'SUPPRESSION' ? 'md:col-span-4' : 'md:col-span-6'} px-3 py-2 rounded-xl border border-slate-300 text-xs`}
              />
              <input
                type="text"
                value={newRuleReason}
                onChange={(e) => setNewRuleReason(e.target.value)}
                placeholder="Reason / Note"
                className="md:col-span-2 px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
              <button
                type="button"
                onClick={async () => {
                  if (!newRuleValue.trim()) return;
                  try {
                    const res = await buyerRadarService.addLearningRule(
                      { kind: newRuleKind, type: newRuleType, value: newRuleValue.trim(), reasonTag: newRuleReason.trim() || 'Manual Rule', market },
                      currentUser,
                      scope
                    );
                    setLearningRules(res.learningRules);
                    setStats(res.stats);
                    setNewRuleValue('');
                    triggerToast('success', 'Learning rule added.');
                  } catch (err: any) {
                    triggerToast('error', err?.message || 'Could not add rule.');
                  }
                }}
                className="md:col-span-2 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F294D] hover:bg-[#1a3d6d] text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Rule
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-extrabold text-[#0F294D] flex items-center gap-1.5">
                  <Filter className="w-4 h-4 text-red-600" />
                  Suppression Rules ({learningRules.suppressions.length})
                </h4>
                <span className="text-[11px] font-semibold text-slate-500">{stats.totalSuppressedHits} hits blocked</span>
              </div>
              {learningRules.suppressions.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center">
                  Mark any wrong-fit result to automatically teach Radar what to hide.
                </p>
              ) : (
                <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                  {learningRules.suppressions.map((r) => (
                    <div key={r.id} className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-red-50/50 border border-red-100">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#0F294D] truncate">{r.label}</p>
                        <p className="text-[10px] text-slate-600">{r.type} • {r.reasonTag} • Blocked {r.hits}×</p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await buyerRadarService.deleteLearningRule(r.id, currentUser, scope);
                          setLearningRules(res.learningRules);
                          setStats(res.stats);
                          triggerToast('info', 'Suppression rule removed.');
                        }}
                        className="text-xs font-bold text-red-700 hover:underline shrink-0 cursor-pointer"
                      >
                        Undo
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
              <h4 className="text-sm font-extrabold text-[#0F294D] flex items-center gap-1.5">
                <BadgeCheck className="w-4 h-4 text-emerald-600" />
                Positive Keyword Boosts ({learningRules.boosts.length})
              </h4>
              {learningRules.boosts.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center">
                  Approving leads or marking them Replied strengthens matching keywords automatically.
                </p>
              ) : (
                <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                  {learningRules.boosts.map((b) => (
                    <div key={b.id} className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-emerald-50/60 border border-emerald-100">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#0F294D]">{b.keyword}</p>
                        <p className="text-[10px] text-slate-600">
                          Weight +{b.weight} • {b.hits} signal{b.hits === 1 ? '' : 's'}
                          {b.market ? ` • ${b.market}` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await buyerRadarService.deleteLearningRule(b.id, currentUser, scope);
                          setLearningRules(res.learningRules);
                          setStats(res.stats);
                          triggerToast('info', 'Boost rule removed.');
                        }}
                        className="text-xs font-bold text-slate-600 hover:text-red-700 hover:underline shrink-0 cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: ADMIN-ONLY CHRISTMAS GIFT EMAIL CAMPAIGN APPROVAL */}
      {isAdmin && activeTab === 'CHRISTMAS_EMAIL' && (
        <ChristmasGiftEmailTab currentUser={currentUser} onToast={triggerToast} />
      )}

      {/* Explicit Confirmation Modals */}
      {sheetModalLeads && (
        <SheetExportConfirmModal
          leads={sheetModalLeads}
          crmMode={workspaceAuth.mode || 'GOOGLE_WORKSPACE'}
          onClose={() => setSheetModalLeads(null)}
          onConfirm={handleConfirmSheetExport}
        />
      )}
      {gmailModalLead && (
        <GmailPitchConfirmModal
          lead={gmailModalLead}
          crmMode={workspaceAuth.mode || 'GOOGLE_WORKSPACE'}
          onClose={() => setGmailModalLead(null)}
          onConfirm={handleConfirmGmailSend}
        />
      )}
      {calendarModalLead && (
        <CalendarFollowUpConfirmModal
          lead={calendarModalLead}
          crmMode={workspaceAuth.mode || 'GOOGLE_WORKSPACE'}
          onClose={() => setCalendarModalLead(null)}
          onConfirm={handleConfirmCalendarEvent}
        />
      )}
      {publishModalLead && (
        <PublishSeoConfirmModal
          lead={publishModalLead}
          onClose={() => setPublishModalLead(null)}
          onConfirm={handleConfirmPublishSeo}
        />
      )}
    </div>
  );
};
