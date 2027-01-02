import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import DOMPurify from 'dompurify';
import * as XLSX from 'xlsx';
import Papa from 'papaparse';
import {
  Upload,
  FileSpreadsheet,
  FileText,
  Globe,
  Link2,
  Layers,
  ExternalLink,
  Search,
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Loader2,
  Download,
  Image as ImageIcon,
  History,
  Send,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  Trash2,
  Save,
  ShieldCheck,
  CheckSquare,
  StopCircle,
  HelpCircle,
} from 'lucide-react';
import { GoogleVerifyButtonsBar } from '../../utils/googleVerify';
import { ReverseImageCheckLinks } from '../common/ReverseImageCheckLinks';
import { RealPdfBuyLeadsImporterModal } from './RealPdfBuyLeadsImporterModal';
import { VisualPhotoPickerModal } from './VisualPhotoPickerModal';
import {
  fetchVisualProductImages,
  type VisualProductImageCandidate,
} from '../../services/visualProductImageService';
import {
  TRADE_HEAVEN_SECTORS,
  MAX_IMPORT_ROWS,
  type ImportStagingRow,
  type ImportEntityType,
  type ContactVisibility,
  type ImportImageCandidate,
  parseUploadedFile,
  extractSheetRows,
  matrixToStagingRows,
  cleanupStagingRow,
  markStagingDuplicates,
  isBlockedDirectoryHostOrUrl,
  isStagingNoiseRow,
  scrubThirdPartyDirectoryText,
  runOfflineOcrFallback,
  downloadStarterTemplate,
  exportStagingRowsCsv,
} from '../../utils/importParsers';

const STAGING_DRAFT_STORAGE_KEY = 'th_smart_importer_draft_v1';

interface UsageSummary {
  periodKey: string;
  googleChecksUsedToday: number;
  dailyCap: number;
  remainingToday: number;
  model: string;
  geminiConfigured: boolean;
}

interface BatchRecord {
  id: number;
  admin_id: string;
  source_type: string;
  source_label: string;
  total_rows: number;
  approved_rows: number;
  skipped_rows: number;
  google_checks_run: number;
  created_at: string;
}

interface SavedStagingRow {
  id: number;
  batch_id: number;
  entity_type: string;
  payload_json: string;
  contact_visibility: string;
  verification_status: string;
  google_check_status: string;
  compliance_flag: string;
  status: string;
  published_entity_id: string;
  selected_image_url: string;
}

export interface SmartImporterAdminModuleProps {
  authToken: string;
  onPublishedSuccess?: (count: number) => void;
}

type InputMode = 'file' | 'paste' | 'url' | 'websites';
type FilterMode = 'all' | 'supplier' | 'buyer' | 'product' | 'rfq' | 'warnings' | 'sanctions' | 'published';

const DEFAULT_USAGE: UsageSummary = {
  periodKey: new Date().toISOString().slice(0, 10),
  googleChecksUsedToday: 0,
  dailyCap: 100,
  remainingToday: 100,
  model: 'gemini-3.5-flash-lite',
  geminiConfigured: false,
};

function chunkTextForAi(text: string, maxChars = 14000): string[] {
  const clean = text.trim();
  if (!clean) return [];
  const chunks: string[] = [];
  let offset = 0;
  while (offset < clean.length && chunks.length < 8) {
    let end = Math.min(clean.length, offset + maxChars);
    if (end < clean.length) {
      const nl = clean.lastIndexOf('\n', end);
      if (nl > offset + maxChars * 0.5) end = nl;
    }
    chunks.push(clean.slice(offset, end));
    offset = end;
  }
  return chunks;
}

export const SmartImporterAdminModule: React.FC<SmartImporterAdminModuleProps> = ({
  authToken,
  onPublishedSuccess,
}) => {
  const [inputMode, setInputMode] = useState<InputMode>('file');
  const [usage, setUsage] = useState<UsageSummary>(DEFAULT_USAGE);
  const [capInput, setCapInput] = useState<string>('100');
  const [savingCap, setSavingCap] = useState(false);

  const [sourceLabel, setSourceLabel] = useState<string>('Smart Import');
  const [sourceType, setSourceType] = useState<string>('file');
  const [defaultEntityHint, setDefaultEntityHint] = useState<'auto' | ImportEntityType>('auto');

  const [pasteText, setPasteText] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [websitesInput, setWebsitesInput] = useState('');

  const [excelWorkbook, setExcelWorkbook] = useState<XLSX.WorkBook | null>(null);
  const [sheetNames, setSheetNames] = useState<string[]>([]);
  const [selectedSheet, setSelectedSheet] = useState<string>('');
  const [batchImagePool, setBatchImagePool] = useState<ImportImageCandidate[]>([]);

  const [rows, setRows] = useState<ImportStagingRow[]>([]);
  const [selectedRowIds, setSelectedRowIds] = useState<Set<string>>(() => new Set());
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [expandedRowId, setExpandedRowId] = useState<string | null>(null);
  const [expandedMode, setExpandedMode] = useState<'verify' | 'images' | 'diff' | null>(null);

  const [busyMessage, setBusyMessage] = useState<string>('');
  const [statusBanner, setStatusBanner] = useState<{ kind: 'info' | 'success' | 'error'; text: string } | null>(null);
  const [verifyingRowId, setVerifyingRowId] = useState<string | null>(null);
  const [uploadingImageRowId, setUploadingImageRowId] = useState<string | null>(null);
  const [publishingProgress, setPublishingProgress] = useState<{ done: number; total: number } | null>(null);
  const [savingDraft, setSavingDraft] = useState(false);
  const [bulkVerifyProgress, setBulkVerifyProgress] = useState<{
    done: number;
    total: number;
    verified: number;
    filled: number;
    flagged: number;
  } | null>(null);
  const [bulkSummary, setBulkSummary] = useState<{
    checked: number;
    verified: number;
    autoFilled: number;
    diffRows: number;
    duplicates: number;
    sanctions: number;
    capReached: number;
  } | null>(null);

  const [batches, setBatches] = useState<BatchRecord[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [showPdfImagePool, setShowPdfImagePool] = useState(false);
  const [showGoogleGuide, setShowGoogleGuide] = useState(false);
  const [inspectedBatchId, setInspectedBatchId] = useState<number | null>(null);
  const [inspectedBatchRows, setInspectedBatchRows] = useState<SavedStagingRow[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [showRealPdfModal, setShowRealPdfModal] = useState(false);
  const [liveImageQueryByRow, setLiveImageQueryByRow] = useState<Record<string, string>>({});
  const [liveImageResultsByRow, setLiveImageResultsByRow] = useState<Record<string, VisualProductImageCandidate[]>>({});
  const [fetchingLiveImagesRowId, setFetchingLiveImagesRowId] = useState<string | null>(null);
  const [bulkImageProgress, setBulkImageProgress] = useState<{
    done: number;
    total: number;
    fetched: number;
  } | null>(null);
  const [pickerTargetRow, setPickerTargetRow] = useState<ImportStagingRow | null>(null);
  const [publishedSummary, setPublishedSummary] = useState<{
    suppliers: number;
    buyers: number;
    products: number;
    rfqs: number;
    total: number;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const lastUploadedFileRef = useRef<File | null>(null);
  const bulkCancelRef = useRef<boolean>(false);
  const bulkImageCancelRef = useRef<boolean>(false);
  const importAttemptRef = useRef<number>(0);
  const activeAbortRef = useRef<AbortController | null>(null);
  const directGoogleRouteUnavailableRef = useRef<boolean>(false);
  const draftRestoredRef = useRef<boolean>(false);

  const handleCancelImport = useCallback(() => {
    importAttemptRef.current += 1;
    try {
      activeAbortRef.current?.abort();
    } catch {
      // ignore abort errors
    }
    activeAbortRef.current = null;
    setBusyMessage('');
    setStatusBanner({ kind: 'info', text: 'File import cancelled.' });
  }, []);

  const apiCall = useCallback(
    async (
      action: string,
      payload?: Record<string, unknown>,
      method: 'GET' | 'POST' = 'POST',
      queryParams?: Record<string, string | number>,
      timeoutMs = 25000,
      externalSignal?: AbortSignal
    ) => {
      const headers: Record<string, string> = {};
      if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
      const qs = new URLSearchParams({ action });
      if (queryParams) {
        for (const [k, v] of Object.entries(queryParams)) {
          qs.set(k, String(v));
        }
      }
      const url = `/api.php?${qs.toString()}`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const onExternalAbort = () => controller.abort();
      if (externalSignal) {
        if (externalSignal.aborted) controller.abort();
        else externalSignal.addEventListener('abort', onExternalAbort, { once: true });
      }
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (method === 'POST') {
          headers['Content-Type'] = 'application/json';
          init.body = JSON.stringify(payload || {});
        }
        const res = await fetch(url, init);
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data?.message || `Request failed (HTTP ${res.status})`);
        }
        return data;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          throw new Error('Request timed out or was cancelled.');
        }
        throw err;
      } finally {
        clearTimeout(timer);
        if (externalSignal) {
          externalSignal.removeEventListener('abort', onExternalAbort);
        }
      }
    },
    [authToken]
  );

  const loadUsageAndBatches = useCallback(async () => {
    try {
      const data = await apiCall('import_batch_list', undefined, 'GET');
      if (data?.usage) {
        setUsage(data.usage);
        setCapInput(String(data.usage.dailyCap ?? 100));
      }
      if (Array.isArray(data?.batches)) {
        setBatches(data.batches);
      }
    } catch {
      // Quietly ignore when previewing without live PHP backend
    }
  }, [apiCall]);

  useEffect(() => {
    void loadUsageAndBatches();
  }, [loadUsageAndBatches]);

  useEffect(() => {
    if (draftRestoredRef.current) return;
    draftRestoredRef.current = true;
    try {
      const raw = localStorage.getItem(STAGING_DRAFT_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.rows) && parsed.rows.length > 0) {
        const cleanRestored = parsed.rows
          .slice(0, MAX_IMPORT_ROWS)
          .map((r: Partial<ImportStagingRow>) => cleanupStagingRow(r))
          .filter((r: ImportStagingRow) => !isStagingNoiseRow(r));
        if (cleanRestored.length > 0) {
          setRows(cleanRestored);
          if (parsed.sourceLabel) setSourceLabel(String(parsed.sourceLabel));
          if (parsed.sourceType) setSourceType(String(parsed.sourceType));
          setStatusBanner({
            kind: 'info',
            text: `Restored ${cleanRestored.length} saved staging row(s) from previous draft.`,
          });
        }
      }
    } catch {
      // Ignore corrupt local draft
    }
  }, []);

  useEffect(() => {
    if (!draftRestoredRef.current) return;
    try {
      if (rows.length === 0) {
        localStorage.removeItem(STAGING_DRAFT_STORAGE_KEY);
        return;
      }
      const slimRows = rows.map((r) => ({
        ...r,
        selectedImageUrl:
          r.selectedImageUrl && r.selectedImageUrl.startsWith('data:') && r.selectedImageUrl.length > 28000
            ? ''
            : r.selectedImageUrl,
        imageCandidates: (r.imageCandidates || []).slice(0, 2).map((ic) => ({
          ...ic,
          dataUrl: ic.dataUrl.startsWith('data:') && ic.dataUrl.length > 18000 ? '' : ic.dataUrl,
        })),
      }));
      localStorage.setItem(
        STAGING_DRAFT_STORAGE_KEY,
        JSON.stringify({
          sourceLabel,
          sourceType,
          savedAt: new Date().toISOString(),
          rows: slimRows,
        })
      );
    } catch {
      // Fallback: save text fields only if quota exceeded with thumbnails
      try {
        const textOnlyRows = rows.map((r) => ({
          ...r,
          selectedImageUrl: r.selectedImageUrl?.startsWith('data:') ? '' : r.selectedImageUrl,
          imageCandidates: [],
        }));
        localStorage.setItem(
          STAGING_DRAFT_STORAGE_KEY,
          JSON.stringify({ sourceLabel, sourceType, savedAt: new Date().toISOString(), rows: textOnlyRows })
        );
      } catch {
        // Ignore storage quota issues
      }
    }
  }, [rows, sourceLabel, sourceType]);

  const handleSaveCap = async () => {
    const parsed = parseInt(capInput, 10);
    if (!Number.isFinite(parsed) || parsed < 1) {
      setStatusBanner({ kind: 'error', text: 'Enter a valid daily soft cap (1–5000).' });
      return;
    }
    setSavingCap(true);
    try {
      const data = await apiCall('import_set_daily_cap', { dailyCap: parsed });
      if (data?.usage) {
        setUsage(data.usage);
        setCapInput(String(data.usage.dailyCap));
      }
      setStatusBanner({ kind: 'success', text: `Updated daily Google Grounding soft cap to ${parsed}/day.` });
    } catch (err) {
      setStatusBanner({ kind: 'error', text: err instanceof Error ? err.message : 'Failed to save cap.' });
    } finally {
      setSavingCap(false);
    }
  };

  const runAiExtraction = useCallback(
    async (
      text: string,
      label: string,
      type: string,
      imageDataUrl?: string,
      extraImages: ImportImageCandidate[] = [],
      attemptId?: number
    ) => {
      const isCancelled = () =>
        typeof attemptId === 'number' && importAttemptRef.current !== attemptId;
      const textChunks = text.trim() ? chunkTextForAi(text) : [''];
      const collected: ImportStagingRow[] = [];
      let usedFallback = false;
      let fallbackErrorMsg = '';

      for (let i = 0; i < textChunks.length; i++) {
        if (isCancelled()) return;
        setBusyMessage(
          textChunks.length > 1
            ? `Extracting structured B2B records with ${usage.model} (chunk ${i + 1}/${textChunks.length})...`
            : `Extracting structured B2B records with ${usage.model}...`
        );
        try {
          const data = await apiCall(
            'import_extract_ai',
            {
              text: textChunks[i],
              imageDataUrl: i === 0 ? imageDataUrl || '' : '',
              sourceLabel: label,
              defaultEntityType: defaultEntityHint,
            },
            'POST',
            undefined,
            25000,
            activeAbortRef.current?.signal
          );
          if (isCancelled()) return;
          if (data?.usage) setUsage(data.usage);
          if (data?.usedFallback) usedFallback = true;
          if (Array.isArray(data?.rows)) {
            for (const raw of data.rows) {
              const cleaned = cleanupStagingRow({
                ...raw,
                imageCandidates: extraImages.slice(0, 6),
                status: 'pending',
              });
              if (!isStagingNoiseRow(cleaned)) {
                collected.push(cleaned);
              }
            }
          }
        } catch {
          if (isCancelled()) return;
          // Automatic fallback to Node/Express Gemini extractor (/api/v1/admin/rfqs/extract-pdf)
          usedFallback = true;
          setBusyMessage('Switching to direct server PDF/text extraction...');
          const fbController = new AbortController();
          const fbTimer = setTimeout(() => fbController.abort(), 20000);
          const onOuterAbort = () => fbController.abort();
          activeAbortRef.current?.signal.addEventListener('abort', onOuterAbort, { once: true });
          try {
            const fd = new FormData();
            if (i === 0 && lastUploadedFileRef.current && /\.(pdf|csv|txt)$/i.test(lastUploadedFileRef.current.name)) {
              fd.append('file', lastUploadedFileRef.current);
            } else {
              const blob = new Blob([textChunks[i] || ''], { type: 'text/plain' });
              fd.append('file', blob, `${label.replace(/[^a-z0-9._-]+/gi, '_') || 'import'}.txt`);
            }
            const adminTok = typeof window !== 'undefined' ? String(window.localStorage.getItem('th_session_jwt_token') || '').trim() : '';
            const fbRes = await fetch('/api/v1/admin/rfqs/extract-pdf', {
              method: 'POST',
              headers: adminTok ? { Authorization: `Bearer ${adminTok}` } : undefined,
              body: fd,
              signal: fbController.signal,
            });
            const fbData = await fbRes.json().catch(() => null);
            if (fbRes.ok && fbData?.success && Array.isArray(fbData.leads)) {
              for (const lead of fbData.leads) {
                const cleaned = cleanupStagingRow({
                  entityType: defaultEntityHint === 'auto' ? 'rfq' : defaultEntityHint,
                  companyName: String(lead.buyerCompany || ''),
                  title: String(lead.productName || ''),
                  contactName: String(lead.buyerName || ''),
                  email: String(lead.buyerEmail || ''),
                  phone: String(lead.buyerPhone || ''),
                  country: String(lead.buyerCountry || ''),
                  city: String(lead.destinationPort || ''),
                  address: String(lead.buyerAddress || ''),
                  description: String(lead.detailedRequirements || ''),
                  price: lead.targetPriceUsd ? String(lead.targetPriceUsd) : '',
                  moq: lead.targetQuantity ? String(lead.targetQuantity) : '',
                  unit: String(lead.quantityUnit || 'MT'),
                  imageCandidates: extraImages.slice(0, 6),
                  status: 'pending',
                });
                collected.push(cleaned);
              }
            } else if (!fbRes.ok || fbData?.message) {
              fallbackErrorMsg = String(fbData?.message || `Server extractor returned HTTP ${fbRes.status}`);
            }
          } catch (fbErr: any) {
            fallbackErrorMsg = String(fbErr?.message || 'Server PDF/text extraction failed.');
          } finally {
            clearTimeout(fbTimer);
            activeAbortRef.current?.signal.removeEventListener('abort', onOuterAbort);
          }
          if (i === 0 && lastUploadedFileRef.current && /\.(pdf|csv|txt)$/i.test(lastUploadedFileRef.current.name)) {
            break;
          }
        }
      }

      if (isCancelled()) return;

      if (collected.length === 0) {
        setStatusBanner({
          kind: fallbackErrorMsg ? 'error' : 'info',
          text: fallbackErrorMsg || 'No structured supplier/buyer/product/RFQ rows were detected in that source.',
        });
        return;
      }

      setRows((prev) => markStagingDuplicates([...prev, ...collected]).slice(0, MAX_IMPORT_ROWS));
      setSourceLabel(label);
      setSourceType(type);
      setStatusBanner({
        kind: 'success',
        text: usedFallback
          ? `Extracted ${collected.length} row(s) via direct server extractor. Review details and click Publish Approved.`
          : `Extracted ${collected.length} row(s) via ${usage.model}. All contacts default to Admin Only.`,
      });
    },
    [apiCall, defaultEntityHint, usage.model]
  );

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    lastUploadedFileRef.current = file;
    setStatusBanner(null);
    setPublishedSummary(null);

    const attemptId = ++importAttemptRef.current;
    try {
      activeAbortRef.current?.abort();
    } catch {
      // ignore
    }
    const attemptController = new AbortController();
    activeAbortRef.current = attemptController;

    const isCancelled = () => importAttemptRef.current !== attemptId;
    const isPdfFile = /\.pdf$/i.test(file.name) || file.type === 'application/pdf';

    try {
      if (isPdfFile) {
        setBusyMessage(`Extracting companies, contacts, descriptions & real images from ${file.name}...`);
        let localParsed: Awaited<ReturnType<typeof parseUploadedFile>> | null = null;
        let localErrorMsg = '';
        let parseTimer: ReturnType<typeof setTimeout> | null = null;
        try {
          localParsed = await Promise.race([
            parseUploadedFile(file, (msg) => {
              if (!isCancelled()) setBusyMessage(msg);
            }),
            new Promise<never>((_, reject) => {
              parseTimer = setTimeout(() => {
                reject(new Error('Browser PDF extraction timed out after 30s. Trying server fallback...'));
              }, 30000);
            }),
          ]);
        } catch (err) {
          localParsed = null;
          localErrorMsg = err instanceof Error ? err.message : '';
        } finally {
          if (parseTimer) clearTimeout(parseTimer);
        }

        if (isCancelled()) return;

        // If client-side layout-aware parser extracted full B2B directory cards with contact details & images, load immediately!
        if (localParsed && localParsed.kind === 'rows' && localParsed.rows.length > 0) {
          const cleanLocal = markStagingDuplicates(
            localParsed.rows.filter((r) => !isStagingNoiseRow(r))
          ).slice(0, MAX_IMPORT_ROWS);
          setExcelWorkbook(null);
          setSheetNames([]);
          setSelectedSheet('');
          setSourceLabel(file.name);
          setSourceType('pdf_directory');
          setBatchImagePool(localParsed.imageCandidates);
          setFilterMode('all');
          setSelectedRowIds(new Set());
          setBulkSummary(null);
          setRows(cleanLocal);
          const supC = cleanLocal.filter((r) => r.entityType === 'supplier').length;
          const buyC = cleanLocal.filter((r) => r.entityType === 'buyer').length;
          const imgC = cleanLocal.filter((r) => Boolean(r.selectedImageUrl)).length;
          const contactC = cleanLocal.filter((r) => Boolean(r.contactName)).length;
          setStatusBanner({
            kind: 'success',
            text: `Extracted ${cleanLocal.length} real record(s) from ${file.name}: ${supC} Supplier(s), ${buyC} Buyer(s), ${contactC} with contact person, ${imgC} with real PDF image(s). Use Select All + Google Fetch to add missing official websites & emails.`,
          });
          return;
        }

        // Try Express server-side PDF directory extractor with strict 12s timeout if client parser returned plain text or failed
        setBusyMessage(`Checking server PDF extractor for ${file.name}...`);
        const dirController = new AbortController();
        const dirTimer = setTimeout(() => dirController.abort(), 12000);
        const onOuterAbort = () => dirController.abort();
        attemptController.signal.addEventListener('abort', onOuterAbort, { once: true });
        try {
          const fd = new FormData();
          fd.append('file', file);
          const dirRes = await fetch('/api/v1/admin/pdf-directory/extract', {
            method: 'POST',
            body: fd,
            signal: dirController.signal,
          });
          const ct = (dirRes.headers.get('content-type') || '').toLowerCase();
          const dirData = ct.includes('application/json') ? await dirRes.json().catch(() => null) : null;
          if (isCancelled()) return;
          if (dirRes.ok && dirData?.success && Array.isArray(dirData.rows) && dirData.rows.length > 0) {
            const mergedRows: ImportStagingRow[] = [];
            for (const orig of dirData.rows) {
              const nr = cleanupStagingRow({
                ...orig,
                imageCandidates: Array.isArray(orig?.imageCandidates) ? orig.imageCandidates : [],
                selectedImageUrl: String(orig?.selectedImageUrl || ''),
                warnings: Array.isArray(orig?.warnings) ? orig.warnings : [],
                status: 'pending',
              });
              if (isStagingNoiseRow(nr)) continue;
              mergedRows.push({
                ...nr,
                localId: String(orig?.localId || nr.localId),
                selectedImageUrl: String(orig?.selectedImageUrl || nr.selectedImageUrl || ''),
                imageCandidates: Array.isArray(orig?.imageCandidates) ? orig.imageCandidates : nr.imageCandidates,
                warnings: Array.from(
                  new Set([
                    ...(Array.isArray(orig?.warnings) ? orig.warnings.map((w: unknown) => scrubThirdPartyDirectoryText(String(w || ''))).filter(Boolean) : []),
                    ...nr.warnings,
                  ])
                ),
                rawExcerpt: scrubThirdPartyDirectoryText(String(orig?.rawExcerpt || nr.rawExcerpt || '')),
                complianceFlag: orig?.complianceFlag === 'review_sanctions' ? 'review_sanctions' : nr.complianceFlag,
              });
            }
            const finalRows = markStagingDuplicates(mergedRows).slice(0, MAX_IMPORT_ROWS);
            setExcelWorkbook(null);
            setSheetNames([]);
            setSelectedSheet('');
            setSourceLabel(file.name);
            setSourceType('pdf_directory');
            setFilterMode('all');
            setSelectedRowIds(new Set());
            setBulkSummary(null);
            setRows(finalRows);
            const supC = finalRows.filter((r) => r.entityType === 'supplier').length;
            const buyC = finalRows.filter((r) => r.entityType === 'buyer').length;
            const prodC = finalRows.filter((r) => r.entityType === 'product').length;
            const rfqC = finalRows.filter((r) => r.entityType === 'rfq').length;
            setStatusBanner({
              kind: 'success',
              text: `Extracted ${supC} Supplier(s), ${buyC} Buyer(s), ${prodC} Product(s), and ${rfqC} RFQ(s) from ${file.name} with real matching images.${dirData.rejectedPhoneCount ? ` (${dirData.rejectedPhoneCount} raw phone note(s) flagged for review.)` : ''} Use Select All + Bulk Google Fetch to cross-check & upload.`,
            });
            return;
          }
        } catch {
          // Fall through to localParsed text extraction below
        } finally {
          clearTimeout(dirTimer);
          attemptController.signal.removeEventListener('abort', onOuterAbort);
        }

        if (isCancelled()) return;

        if (localParsed && (localParsed.text.trim() || localParsed.imageDataUrl)) {
          setSourceLabel(localParsed.fileName);
          setSourceType(localParsed.sourceType);
          setBatchImagePool(localParsed.imageCandidates);
          await runAiExtraction(
            localParsed.text,
            localParsed.fileName,
            localParsed.sourceType,
            localParsed.imageDataUrl,
            localParsed.imageCandidates,
            attemptId
          );
          return;
        }

        setStatusBanner({
          kind: 'error',
          text:
            localErrorMsg ||
            'Could not extract records from this PDF. Please hard-refresh (Ctrl+Shift+R) and try again, or upload a screenshot (PNG/JPG) or CSV/XLSX.',
        });
        return;
      }

      setBusyMessage(`Parsing ${file.name}...`);
      const parsed = await parseUploadedFile(file, (msg) => {
        if (!isCancelled()) setBusyMessage(msg);
      });
      if (isCancelled()) return;

      setSourceLabel(parsed.fileName);
      setSourceType(parsed.sourceType);
      setBatchImagePool(parsed.imageCandidates);

      if (parsed.kind === 'sheets' && parsed.rawWorkbook) {
        setExcelWorkbook(parsed.rawWorkbook);
        setSheetNames(parsed.sheetNames || []);
        setSelectedSheet(parsed.selectedSheet || '');
        setRows(parsed.rows);
        setSelectedRowIds(new Set());
        setBulkSummary(null);
        setStatusBanner({
          kind: 'success',
          text: `Loaded ${parsed.rows.length} row(s) from "${parsed.selectedSheet}" (${parsed.sheetNames?.length || 1} sheet(s)).`,
        });
        return;
      }

      setExcelWorkbook(null);
      setSheetNames([]);
      setSelectedSheet('');

      if (parsed.kind === 'rows' && parsed.rows.length > 0) {
        const cleanParsed = parsed.rows.filter((r) => !isStagingNoiseRow(r));
        setRows((prev) => markStagingDuplicates([...prev, ...cleanParsed]).slice(0, MAX_IMPORT_ROWS));
        setSelectedRowIds(new Set());
        setStatusBanner({
          kind: 'success',
          text: `Parsed ${cleanParsed.length} row(s) from ${parsed.fileName}. Contacts default to Admin Only.`,
        });
        return;
      }

      if (parsed.kind === 'image' && parsed.imageDataUrl) {
        try {
          await runAiExtraction('', parsed.fileName, 'image', parsed.imageDataUrl, parsed.imageCandidates, attemptId);
        } catch {
          if (isCancelled()) return;
          setBusyMessage('Server extraction unavailable — running offline OCR fallback...');
          const ocrText = await runOfflineOcrFallback(parsed.imageDataUrl);
          if (isCancelled()) return;
          if (ocrText) {
            await runAiExtraction(ocrText, parsed.fileName, 'image_ocr', undefined, parsed.imageCandidates, attemptId);
          } else {
            setStatusBanner({ kind: 'error', text: 'Could not extract text from image.' });
          }
        }
        return;
      }

      await runAiExtraction(
        parsed.text,
        parsed.fileName,
        parsed.sourceType,
        parsed.imageDataUrl,
        parsed.imageCandidates,
        attemptId
      );
    } catch (err) {
      if (!isCancelled()) {
        setStatusBanner({
          kind: 'error',
          text: err instanceof Error ? err.message : 'Failed to parse file.',
        });
      }
    } finally {
      if (importAttemptRef.current === attemptId) {
        setBusyMessage('');
        if (activeAbortRef.current === attemptController) {
          activeAbortRef.current = null;
        }
      }
    }
  };

  const handleSheetChange = (nextSheet: string) => {
    setSelectedSheet(nextSheet);
    if (!excelWorkbook) return;
    const nextRows = extractSheetRows(excelWorkbook, nextSheet, batchImagePool);
    setRows(nextRows);
    setStatusBanner({
      kind: 'success',
      text: `Switched to sheet "${nextSheet}" (${nextRows.length} row(s)).`,
    });
  };

  const handlePasteExtract = async () => {
    if (!pasteText.trim()) return;
    lastUploadedFileRef.current = null;
    setStatusBanner(null);
    try {
      await runAiExtraction(pasteText, 'Universal Paste', 'paste');
    } catch (err) {
      setStatusBanner({ kind: 'error', text: err instanceof Error ? err.message : 'Extraction failed.' });
    } finally {
      setBusyMessage('');
    }
  };

  const handleUrlImport = async () => {
    const u = urlInput.trim();
    if (!u) return;
    setStatusBanner(null);
    setBusyMessage('Fetching URL safely via server proxy...');
    try {
      const data = await apiCall('import_fetch_url', { url: u });
      const fetchedText = String(data?.text || '');
      if (!fetchedText) {
        setStatusBanner({ kind: 'error', text: 'No readable content returned from URL.' });
        return;
      }
      if (data?.isCsv) {
        const parsed = Papa.parse<string[]>(fetchedText, { skipEmptyLines: true });
        const csvRows = matrixToStagingRows(parsed.data || []);
        setRows((prev) => markStagingDuplicates([...prev, ...csvRows]).slice(0, MAX_IMPORT_ROWS));
        setSourceLabel(u);
        setSourceType('google_sheets');
        setStatusBanner({ kind: 'success', text: `Loaded ${csvRows.length} row(s) from Google Sheet / CSV URL.` });
      } else {
        await runAiExtraction(fetchedText, u, 'url_proxy');
      }
    } catch (err) {
      setStatusBanner({ kind: 'error', text: err instanceof Error ? err.message : 'URL import failed.' });
    } finally {
      setBusyMessage('');
    }
  };

  const handleBulkWebsiteEnrich = async () => {
    const urls = websitesInput
      .split(/[\r\n,;]+/)
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 10);
    if (urls.length === 0) return;

    setStatusBanner(null);
    setBusyMessage(`Enriching ${urls.length} website(s) cleanly...`);
    try {
      const data = await apiCall('import_enrich_websites', { urls });
      const results = Array.isArray(data?.results) ? data.results : [];
      const newRows: ImportStagingRow[] = [];
      let okCount = 0;
      for (const r of results) {
        if (r?.ok && r?.row) {
          okCount++;
          newRows.push(
            cleanupStagingRow({
              ...r.row,
              selectedImageUrl: r.imageUrl || '',
            })
          );
        }
      }
      if (newRows.length > 0) {
        setRows((prev) => markStagingDuplicates([...prev, ...newRows]).slice(0, MAX_IMPORT_ROWS));
        setSourceLabel('Bulk Website Enrich');
        setSourceType('websites');
      }
      setStatusBanner({
        kind: okCount > 0 ? 'success' : 'error',
        text: `Enriched ${okCount}/${urls.length} website(s) into staging.`,
      });
    } catch (err) {
      setStatusBanner({ kind: 'error', text: err instanceof Error ? err.message : 'Bulk enrich failed.' });
    } finally {
      setBusyMessage('');
    }
  };

  const updateRow = (localId: string, patch: Partial<ImportStagingRow>) => {
    setRows((prev) => prev.map((r) => (r.localId === localId ? { ...r, ...patch } : r)));
  };

  const fetchGoogleVerifyPayload = useCallback(
    async (row: ImportStagingRow, overrideCap = false): Promise<{ data: any; usedDirectGoogle: boolean }> => {
      if (!directGoogleRouteUnavailableRef.current) {
        const directController = new AbortController();
        const directTimer = setTimeout(() => directController.abort(), 22000);
        try {
          const directRes = await fetch('/api/v1/admin/google-contact-fetch', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: directController.signal,
            body: JSON.stringify({
              companyName: row.companyName,
              title: row.title,
              country: row.country,
              city: row.city,
              address: row.address,
              website: isBlockedDirectoryHostOrUrl(row.website) ? '' : row.website,
              email: row.email,
              phone: row.phone,
              contactName: row.contactName,
              description: row.description,
              entityType: row.entityType,
            }),
          });
          if (directRes.status === 404) {
            directGoogleRouteUnavailableRef.current = true;
          } else {
            const directJson = await directRes.json().catch(() => null);
            if (directRes.ok && directJson?.success) {
              return { data: directJson, usedDirectGoogle: true };
            }
          }
        } catch {
          // Fall through to PHP apiCall
        } finally {
          clearTimeout(directTimer);
        }
      }

      const phpData = await apiCall('import_google_verify', {
        row: {
          ...row,
          website: isBlockedDirectoryHostOrUrl(row.website) ? '' : row.website,
        },
        overrideCap,
        allRows: rows.slice(0, 200).map((r) => ({
          localId: r.localId,
          companyName: r.companyName,
          email: r.email,
          entityType: r.entityType,
        })),
      });
      return { data: phpData, usedDirectGoogle: false };
    },
    [apiCall, rows]
  );

  const buildGooglePatchForRow = useCallback(
    (
      row: ImportStagingRow,
      data: any,
      usedDirectGoogle: boolean
    ): {
      patch: Partial<ImportStagingRow>;
      autoFilledLabels: string[];
      duplicateFound: boolean;
      sanctionsFound: boolean;
    } => {
      const found = data?.foundFields && typeof data.foundFields === 'object' ? data.foundFields : {};
      const autoFilledLabels: string[] = [];

      const rawCitations: Array<{ title: string; url: string; snippet?: string }> = Array.isArray(data?.citations)
        ? data.citations
        : [];
      const cleanCitations = rawCitations
        .filter((c) => c && c.url && !isBlockedDirectoryHostOrUrl(c.url))
        .map((c) => ({
          ...c,
          title: scrubThirdPartyDirectoryText(c.title || c.url) || 'Official Source',
        }));

      const rawDiff =
        data?.proposedDiff && typeof data.proposedDiff === 'object'
          ? { ...(data.proposedDiff as Record<string, { current: string; suggested: string }>) }
          : {};
      if (rawDiff.website && isBlockedDirectoryHostOrUrl(rawDiff.website.suggested)) {
        delete rawDiff.website;
      }
      if (rawDiff.description?.suggested) {
        rawDiff.description = {
          ...rawDiff.description,
          suggested: scrubThirdPartyDirectoryText(rawDiff.description.suggested),
        };
        if (!rawDiff.description.suggested) delete rawDiff.description;
      }

      const nextPatch: Partial<ImportStagingRow> = {
        googleCheckStatus: data?.verifyStatus || 'needs_manual_google',
        googleCheckedAt: data?.checkedAt || new Date().toISOString(),
        googleCitations: cleanCitations,
        googleProposedDiff: rawDiff,
        googleRiskNote: scrubThirdPartyDirectoryText(data?.riskNote || ''),
        searchSuggestionsHtml: data?.searchSuggestionsHtml || '',
        verificationStatus:
          data?.verifyStatus === 'google_grounded' ? 'google_grounded' : row.verificationStatus,
      };

      // Clear any blocked third-party directory URL currently sitting in row.website
      const currentCleanWebsite = isBlockedDirectoryHostOrUrl(row.website) ? '' : String(row.website || '').trim();
      if (isBlockedDirectoryHostOrUrl(row.website)) {
        nextPatch.website = '';
      }

      const safeFoundWebsite = isBlockedDirectoryHostOrUrl(String(found.website || ''))
        ? ''
        : String(found.website || '').trim();

      const maybeAutoFill = (
        field: keyof ImportStagingRow,
        label: string,
        foundValue: unknown,
        treatInternationalEmpty = false
      ) => {
        const cleanFound =
          field === 'description'
            ? scrubThirdPartyDirectoryText(String(foundValue || ''))
            : String(foundValue || '').trim();
        if (!cleanFound) return;
        const currentVal = field === 'website' ? currentCleanWebsite : String(row[field] || '').trim();
        const isEmpty =
          !currentVal || (treatInternationalEmpty && /^international$/i.test(currentVal));
        if (isEmpty) {
          (nextPatch as Record<string, unknown>)[field] = cleanFound;
          autoFilledLabels.push(label);
          if (nextPatch.googleProposedDiff && field in nextPatch.googleProposedDiff) {
            delete nextPatch.googleProposedDiff[field];
          }
        }
      };

      if (usedDirectGoogle || data?.autoFillEnabled !== false) {
        maybeAutoFill('website', 'Website', safeFoundWebsite);
        maybeAutoFill('email', 'Email', found.email);
        maybeAutoFill('phone', 'Phone', found.phone);
        maybeAutoFill('contactName', 'Contact', found.contactName);
        maybeAutoFill('city', 'City', found.city);
        maybeAutoFill('country', 'Country', found.country, true);
        maybeAutoFill('address', 'Address', found.address);
        maybeAutoFill('description', 'Description', found.description);
        const foundImg = String(found.imageUrl || '').trim();
        if (foundImg && /^https?:\/\//i.test(foundImg) && !isBlockedDirectoryHostOrUrl(foundImg)) {
          const existingCands = Array.isArray(row.imageCandidates) ? row.imageCandidates : [];
          if (!existingCands.some((c) => c.dataUrl === foundImg)) {
            nextPatch.imageCandidates = [
              {
                id: `webimg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                label: 'Official website image',
                dataUrl: foundImg,
                source: safeFoundWebsite || foundImg,
              },
              ...existingCands,
            ].slice(0, 10);
          }
          if (!row.selectedImageUrl) {
            nextPatch.selectedImageUrl = foundImg;
            autoFilledLabels.push('Image');
          }
        }
      }

      let nextWarnings = (Array.isArray(row.warnings) ? row.warnings : [])
        .map((w) => scrubThirdPartyDirectoryText(w))
        .filter(Boolean);
      if (nextPatch.email) {
        nextWarnings = nextWarnings.filter((w) => !/No email (?:printed )?in PDF/i.test(w));
      }
      if (found.rawPhoneNote && !nextPatch.phone && !row.phone) {
        const note = `Google phone needs review: ${found.rawPhoneNote}`;
        if (!nextWarnings.includes(note)) nextWarnings.push(note);
      }

      let duplicateFound = Boolean(row.duplicateOfId);
      let sanctionsFound = row.complianceFlag === 'review_sanctions';
      const cc = data?.crossCheck;
      if (cc && typeof cc === 'object') {
        if (cc.duplicateOfId && !row.duplicateOfId) {
          nextPatch.duplicateOfType = String(cc.duplicateOfType || 'database_match');
          nextPatch.duplicateOfId = String(cc.duplicateOfId);
          duplicateFound = true;
          const dupNote = `Cross-check match: already exists (${nextPatch.duplicateOfType} #${nextPatch.duplicateOfId})`;
          if (!nextWarnings.includes(dupNote)) nextWarnings.push(dupNote);
        }
        if (cc.sanctionsFlag) {
          nextPatch.complianceFlag = 'review_sanctions';
          sanctionsFound = true;
          if (!nextWarnings.some((w) => /sanction/i.test(w))) {
            nextWarnings.push('Flagged for sanctions/compliance review by cross-check.');
          }
        }
      }

      nextPatch.warnings = Array.from(new Set(nextWarnings));
      return { patch: nextPatch, autoFilledLabels, duplicateFound, sanctionsFound };
    },
    []
  );

  const handleGoogleVerifyRow = async (row: ImportStagingRow, overrideCap = false) => {
    setVerifyingRowId(row.localId);
    setStatusBanner(null);
    try {
      const { data, usedDirectGoogle } = await fetchGoogleVerifyPayload(row, overrideCap);
      if (data?.usage) setUsage(data.usage);

      const { patch, autoFilledLabels } = buildGooglePatchForRow(row, data, usedDirectGoogle);
      updateRow(row.localId, patch);

      setExpandedRowId(row.localId);
      setExpandedMode(
        data?.verifyStatus === 'needs_manual_google' || data?.verifyStatus === 'cap_reached'
          ? 'verify'
          : 'diff'
      );

      if (autoFilledLabels.length > 0) {
        setStatusBanner({
          kind: 'success',
          text: `Google auto-filled ${autoFilledLabels.join(', ')} for ${row.companyName || row.title}.`,
        });
      } else if (data?.message) {
        setStatusBanner({
          kind: data.verifyStatus === 'cap_reached' ? 'error' : 'info',
          text: scrubThirdPartyDirectoryText(String(data.message)),
        });
      }
    } catch (err) {
      setStatusBanner({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Google contact lookup failed.',
      });
    } finally {
      setVerifyingRowId(null);
    }
  };

  const handleBulkGoogleVerifyAndCrossCheck = async (
    targetList?: ImportStagingRow[],
    overrideCap = false
  ) => {
    const selectedTargets =
      targetList ||
      (selectedRowIds.size > 0
        ? rows.filter((r) => selectedRowIds.has(r.localId) && r.status !== 'rejected')
        : filteredRows.filter((r) => r.status !== 'rejected'));

    if (selectedTargets.length === 0) {
      setStatusBanner({
        kind: 'info',
        text: 'Select one or more rows (or click Select All PDF Rows) before running Bulk Google Fetch.',
      });
      return;
    }

    bulkCancelRef.current = false;
    setStatusBanner(null);
    setBulkSummary(null);
    setBulkVerifyProgress({
      done: 0,
      total: selectedTargets.length,
      verified: 0,
      filled: 0,
      flagged: 0,
    });

    const patchById = new Map<string, Partial<ImportStagingRow>>();
    let done = 0;
    let verified = 0;
    let autoFilledRows = 0;
    let diffRows = 0;
    let duplicates = 0;
    let sanctions = 0;
    let capReached = 0;
    let cursor = 0;
    const workerCount = Math.min(3, selectedTargets.length);

    const worker = async () => {
      while (cursor < selectedTargets.length && !bulkCancelRef.current) {
        const current = selectedTargets[cursor++];
        if (!current) break;
        try {
          const { data, usedDirectGoogle } = await fetchGoogleVerifyPayload(current, overrideCap);
          if (data?.usage) setUsage(data.usage);
          const { patch, autoFilledLabels, duplicateFound, sanctionsFound } = buildGooglePatchForRow(
            current,
            data,
            usedDirectGoogle
          );
          patchById.set(current.localId, patch);
          updateRow(current.localId, patch);

          if (patch.googleCheckStatus === 'google_grounded') verified++;
          if (patch.googleCheckStatus === 'cap_reached') capReached++;
          if (autoFilledLabels.length > 0) autoFilledRows++;
          if (Object.keys(patch.googleProposedDiff || {}).length > 0) diffRows++;
          if (duplicateFound) duplicates++;
          if (sanctionsFound || patch.googleCheckStatus === 'risk_flagged') sanctions++;
        } catch {
          // Continue remaining queue items
        } finally {
          done++;
          setBulkVerifyProgress({
            done,
            total: selectedTargets.length,
            verified,
            filled: autoFilledRows,
            flagged: duplicates + sanctions,
          });
        }
      }
    };

    await Promise.all(Array.from({ length: workerCount }, () => worker()));

    // Final duplicate/cross-check pass across updated batch
    setRows((prev) =>
      markStagingDuplicates(
        prev.map((r) => {
          const p = patchById.get(r.localId);
          return p ? { ...r, ...p } : r;
        })
      )
    );

    setBulkVerifyProgress(null);
    setBulkSummary({
      checked: done,
      verified,
      autoFilled: autoFilledRows,
      diffRows,
      duplicates,
      sanctions,
      capReached,
    });
    setStatusBanner({
      kind: verified > 0 || autoFilledRows > 0 ? 'success' : 'info',
      text: bulkCancelRef.current
        ? `Stopped bulk Google fetch at ${done}/${selectedTargets.length} rows (${autoFilledRows} auto-filled).`
        : `Google live check complete for ${done} row(s): ${verified} matched, ${autoFilledRows} auto-filled, ${diffRows} diff(s), ${duplicates} duplicate(s).`,
    });
  };

  const handleApplyBulkDiffs = () => {
    const scopeIds =
      selectedRowIds.size > 0
        ? selectedRowIds
        : new Set(rows.map((r) => r.localId));
    let appliedCount = 0;
    setRows((prev) =>
      prev.map((row) => {
        if (!scopeIds.has(row.localId)) return row;
        const diff = row.googleProposedDiff || {};
        if (Object.keys(diff).length === 0) return row;
        appliedCount++;
        const next: Partial<ImportStagingRow> = { googleProposedDiff: {} };
        if (diff.website?.suggested && !isBlockedDirectoryHostOrUrl(diff.website.suggested)) {
          next.website = diff.website.suggested;
        }
        if (diff.email?.suggested) next.email = diff.email.suggested;
        if (diff.phone?.suggested) next.phone = diff.phone.suggested;
        if (diff.contactName?.suggested) next.contactName = diff.contactName.suggested;
        if (diff.address?.suggested) next.address = diff.address.suggested;
        if (diff.country?.suggested) next.country = diff.country.suggested;
        if (diff.city?.suggested) next.city = diff.city.suggested;
        if (diff.description?.suggested) {
          next.description = scrubThirdPartyDirectoryText(diff.description.suggested);
        }
        return { ...row, ...next };
      })
    );
    setStatusBanner({
      kind: appliedCount > 0 ? 'success' : 'info',
      text:
        appliedCount > 0
          ? `Applied live Google-fetched diffs across ${appliedCount} row(s).`
          : 'No pending Google proposed diffs to apply.',
    });
  };

  const handleSaveStagingDraft = async () => {
    if (rows.length === 0) return;
    setSavingDraft(true);
    setStatusBanner(null);
    try {
      try {
        const res = await apiCall('import_save_draft', {
          sourceType,
          sourceLabel,
          rows,
        });
        if (res?.success) {
          void loadUsageAndBatches();
          setStatusBanner({
            kind: 'success',
            text: `Saved staging draft (#${res.batchId || 'local'}) with ${rows.length} row(s) — contacts stored as Admin Only.`,
          });
          return;
        }
      } catch {
        // Fallback to localStorage draft already synced
      }
      setStatusBanner({
        kind: 'success',
        text: `Saved ${rows.length} staging row(s) in browser draft storage for resume & publishing.`,
      });
    } finally {
      setSavingDraft(false);
    }
  };

  const handleApplyDiffField = (row: ImportStagingRow, field: string, value: string) => {
    if (field === 'website' && isBlockedDirectoryHostOrUrl(value)) return;
    const patch: Partial<ImportStagingRow> = {};
    if (field === 'website') patch.website = value;
    else if (field === 'email') patch.email = value;
    else if (field === 'phone') patch.phone = value;
    else if (field === 'contactName') patch.contactName = value;
    else if (field === 'address') patch.address = value;
    else if (field === 'country') patch.country = value;
    else if (field === 'city') patch.city = value;
    else if (field === 'description') patch.description = scrubThirdPartyDirectoryText(value);
    const nextDiff = { ...(row.googleProposedDiff || {}) };
    delete nextDiff[field];
    patch.googleProposedDiff = nextDiff;
    updateRow(row.localId, patch);
  };

  const handleApplyAllDiffs = (row: ImportStagingRow) => {
    const diff = row.googleProposedDiff || {};
    const patch: Partial<ImportStagingRow> = { googleProposedDiff: {} };
    if (diff.website?.suggested && !isBlockedDirectoryHostOrUrl(diff.website.suggested)) {
      patch.website = diff.website.suggested;
    }
    if (diff.email?.suggested) patch.email = diff.email.suggested;
    if (diff.phone?.suggested) patch.phone = diff.phone.suggested;
    if (diff.contactName?.suggested) patch.contactName = diff.contactName.suggested;
    if (diff.address?.suggested) patch.address = diff.address.suggested;
    if (diff.country?.suggested) patch.country = diff.country.suggested;
    if (diff.city?.suggested) patch.city = diff.city.suggested;
    if (diff.description?.suggested) {
      patch.description = scrubThirdPartyDirectoryText(diff.description.suggested);
    }
    updateRow(row.localId, patch);
    setStatusBanner({ kind: 'success', text: 'Applied all Google-fetched contact fields.' });
  };

  const handleApplyManualWebsite = async (row: ImportStagingRow, verifiedUrl: string) => {
    updateRow(row.localId, { website: verifiedUrl });
    setBusyMessage(`Enriching ${verifiedUrl}...`);
    try {
      const data = await apiCall('import_enrich_websites', { urls: [verifiedUrl] });
      const enriched = data?.results?.[0];
      if (enriched?.ok && enriched?.row) {
        updateRow(row.localId, {
          website: enriched.row.website || verifiedUrl,
          description: row.description || enriched.row.description || '',
          selectedImageUrl: row.selectedImageUrl || enriched.imageUrl || '',
          verificationStatus: 'manual_google_checked',
        });
        setStatusBanner({ kind: 'success', text: `Enriched ${row.companyName || verifiedUrl} from verified website.` });
      }
    } catch (err) {
      setStatusBanner({ kind: 'error', text: err instanceof Error ? err.message : 'Website enrich failed.' });
    } finally {
      setBusyMessage('');
    }
  };

  const handleUploadImageFile = async (rowId: string, file: File) => {
    setUploadingImageRowId(rowId);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read selected image file.'));
        reader.readAsDataURL(file);
      });
      const data = await apiCall('import_upload_image', { dataUrl });
      if (!data?.url) {
        throw new Error(data?.message || 'Image upload failed.');
      }
      updateRow(rowId, { selectedImageUrl: data.url });
      setStatusBanner({ kind: 'success', text: 'Uploaded & sanitized image safely.' });
    } catch (err) {
      setStatusBanner({ kind: 'error', text: err instanceof Error ? err.message : 'Image upload failed.' });
    } finally {
      setUploadingImageRowId(null);
    }
  };

  const handleUploadCandidateDataUrl = async (rowId: string, dataUrl: string) => {
    if (dataUrl.startsWith('/assets/') || /^https?:\/\//i.test(dataUrl)) {
      updateRow(rowId, { selectedImageUrl: dataUrl });
      setStatusBanner({ kind: 'success', text: 'Selected real matched image for this listing.' });
      return;
    }
    setUploadingImageRowId(rowId);
    try {
      const data = await apiCall('import_upload_image', { dataUrl });
      if (data?.url) {
        updateRow(rowId, { selectedImageUrl: data.url });
        setStatusBanner({ kind: 'success', text: 'Saved sanitized image to /uploads/imported/.' });
        return;
      }
      updateRow(rowId, { selectedImageUrl: dataUrl });
      setStatusBanner({ kind: 'success', text: 'Selected extracted PDF image for this listing.' });
    } catch {
      updateRow(rowId, { selectedImageUrl: dataUrl });
      setStatusBanner({ kind: 'info', text: 'Selected extracted PDF image (will be saved on Publish).' });
    } finally {
      setUploadingImageRowId(null);
    }
  };

  const buildDefaultLiveImageQuery = (row: ImportStagingRow): string => {
    const cleanTitle = String(row.title || '')
      .split(/[,;|]/)[0]
      .trim()
      .slice(0, 60);
    if (cleanTitle && cleanTitle.length >= 3) {
      return cleanTitle;
    }
    if (row.companyName) {
      return `${row.companyName} ${row.sector || ''}`.trim().slice(0, 60);
    }
    return String(row.sector || 'industrial B2B supply').trim();
  };

  const handleFetchLiveImagesForRow = async (row: ImportStagingRow, overrideQuery?: string) => {
    const query = String(overrideQuery ?? liveImageQueryByRow[row.localId] ?? buildDefaultLiveImageQuery(row)).trim();
    if (query.length < 2) {
      setStatusBanner({ kind: 'info', text: 'Enter a keyword (product or company name) to search live images.' });
      return;
    }
    setLiveImageQueryByRow((prev) => ({ ...prev, [row.localId]: query }));
    setFetchingLiveImagesRowId(row.localId);
    setStatusBanner(null);
    try {
      const usedUrls = rows
        .filter((r) => r.localId !== row.localId && r.selectedImageUrl && /^https?:\/\//i.test(r.selectedImageUrl))
        .map((r) => r.selectedImageUrl);
      const res = await fetchVisualProductImages({
        productName: query,
        category: row.sector,
        specifications: row.description.slice(0, 180),
        sourceFilter: 'google',
        count: 24,
        excludeUrls: usedUrls,
      });
      const list = (res.images && res.images.length > 0 ? res.images : res.pool || []).filter(
        (img) => img?.url && !isBlockedDirectoryHostOrUrl(img.url)
      );
      setLiveImageResultsByRow((prev) => ({ ...prev, [row.localId]: list.slice(0, 16) }));
      if (list.length === 0) {
        setStatusBanner({
          kind: 'info',
          text: `No live Google/web images matched "${query}". Try a broader product keyword or click "Open Full Photo Picker".`,
        });
      } else {
        setStatusBanner({
          kind: 'success',
          text: `Found ${list.length} live image(s) for "${query}" using Trade Heaven's unified image engine. Click any image to assign.`,
        });
      }
    } catch (err) {
      setStatusBanner({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Live image search failed.',
      });
    } finally {
      setFetchingLiveImagesRowId(null);
    }
  };

  const handleBulkFetchLiveImages = async (onlyMissing = true) => {
    const baseList =
      selectedRowIds.size > 0
        ? rows.filter((r) => selectedRowIds.has(r.localId) && r.status !== 'rejected')
        : filteredRows.filter((r) => r.status !== 'rejected');
    const targets = onlyMissing
      ? baseList.filter((r) => !r.selectedImageUrl)
      : baseList;

    if (targets.length === 0) {
      setStatusBanner({
        kind: 'info',
        text: onlyMissing
          ? 'All selected/visible rows already have images! Select rows to replace or open any row thumbnail.'
          : 'No rows selected to fetch live images for.',
      });
      return;
    }

    bulkImageCancelRef.current = false;
    setStatusBanner(null);
    setBulkImageProgress({ done: 0, total: targets.length, fetched: 0 });

    const claimedUrls = new Set<string>(
      rows
        .map((r) => String(r.selectedImageUrl || '').trim())
        .filter((u) => /^https?:\/\//i.test(u))
    );
    let done = 0;
    let fetched = 0;
    let cursor = 0;
    const workerCount = Math.min(2, targets.length);

    const worker = async () => {
      while (cursor < targets.length && !bulkImageCancelRef.current) {
        const current = targets[cursor++];
        if (!current) break;
        const query = buildDefaultLiveImageQuery(current);
        try {
          const res = await fetchVisualProductImages({
            productName: query,
            category: current.sector,
            specifications: current.description.slice(0, 140),
            sourceFilter: 'google',
            count: 20,
            excludeUrls: Array.from(claimedUrls),
          });
          const list = (res.images && res.images.length > 0 ? res.images : res.pool || []).filter(
            (img) => img?.url && /^https?:\/\//i.test(img.url) && !isBlockedDirectoryHostOrUrl(img.url)
          );
          const picked = list.find((img) => !claimedUrls.has(img.url)) || list[0];
          if (picked?.url) {
            claimedUrls.add(picked.url);
            fetched++;
            const nextCands: ImportImageCandidate[] = [
              ...list.slice(0, 6).map((img, idx) => ({
                id: `live_${current.localId}_${idx}_${Date.now()}`,
                label: String(img.title || `Live match ${idx + 1}`).slice(0, 40),
                dataUrl: img.url,
                source: String(img.sourceDomain || 'Google / Web Live'),
              })),
              ...(current.imageCandidates || []),
            ].slice(0, 10);
            setLiveImageResultsByRow((prev) => ({ ...prev, [current.localId]: list.slice(0, 16) }));
            updateRow(current.localId, {
              selectedImageUrl: picked.url,
              imageCandidates: nextCands,
            });
          }
        } catch {
          // Continue remaining rows
        } finally {
          done++;
          setBulkImageProgress({ done, total: targets.length, fetched });
        }
      }
    };

    await Promise.all(Array.from({ length: workerCount }, () => worker()));
    setBulkImageProgress(null);
    setStatusBanner({
      kind: fetched > 0 ? 'success' : 'info',
      text: bulkImageCancelRef.current
        ? `Stopped live image fetch at ${done}/${targets.length} (${fetched} image(s) assigned).`
        : `Live image fetch complete: assigned unique live images to ${fetched}/${targets.length} row(s).`,
    });
  };

  const handlePublishApproved = async (onlySelected = false) => {
    const rawQueue = rows.filter((r) => {
      if (r.status !== 'pending' && r.status !== 'approved') return false;
      if (onlySelected && !selectedRowIds.has(r.localId)) return false;
      return !isStagingNoiseRow(cleanupStagingRow(r));
    });
    const queue = rawQueue.map((r) => ({
      ...r,
      website: isBlockedDirectoryHostOrUrl(r.website) ? '' : r.website,
      description: scrubThirdPartyDirectoryText(r.description),
      // Keep selectedImageUrl (saved server-side) and drop extra heavy data URLs from upload payload
      imageCandidates: (r.imageCandidates || []).slice(0, 2).map((ic) => ({
        ...ic,
        dataUrl: ic.dataUrl.startsWith('data:') ? '' : ic.dataUrl,
      })),
    }));
    if (queue.length === 0) {
      setStatusBanner({
        kind: 'info',
        text: onlySelected
          ? 'No selected pending/approved rows to upload.'
          : 'No pending or approved rows to publish.',
      });
      return;
    }

    setStatusBanner(null);
    setPublishedSummary(null);
    setPublishingProgress({ done: 0, total: queue.length });

    try {
      const dirPubRes = await fetch('/api/v1/admin/pdf-directory/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sourceLabel,
          rows: queue,
        }),
      });
      const dirPubData = await dirPubRes.json().catch(() => null);
      if (dirPubRes.ok && dirPubData?.success && dirPubData?.counts) {
        const resMap = new Map<string, { status: string; entityId: string; url?: string }>();
        for (const item of Array.isArray(dirPubData.results) ? dirPubData.results : []) {
          if (item?.localId) {
            resMap.set(String(item.localId), item);
          }
        }
        setRows((prev) =>
          prev.map((row) => {
            const matched = resMap.get(row.localId);
            if (!matched) return row;
            return {
              ...row,
              status: matched.status === 'published' ? 'published' : row.status,
              publishedEntityId: matched.entityId || row.publishedEntityId,
              website:
                row.website && !isBlockedDirectoryHostOrUrl(row.website)
                  ? row.website
                  : matched.url?.startsWith('/company/')
                    ? matched.url
                    : '',
            };
          })
        );
        const c = dirPubData.counts;
        setPublishedSummary({
          suppliers: Number(c.suppliers || 0),
          buyers: Number(c.buyers || 0),
          products: Number(c.products || 0),
          rfqs: Number(c.rfqs || 0),
          total: Number(c.total || 0),
        });
        setPublishingProgress(null);
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('tradeheaven_rfq_created'));
          window.dispatchEvent(new CustomEvent('tradeheaven_catalog_updated'));
        }
        setStatusBanner({
          kind: 'success',
          text: `Uploaded & published across Trade Heaven: ${c.suppliers || 0} Supplier(s), ${c.buyers || 0} Buyer(s), ${c.products || 0} Product(s), and ${c.rfqs || 0} RFQ(s) with real matching images.`,
        });
        if (Number(c.total || 0) > 0 && onPublishedSuccess) {
          onPublishedSuccess(Number(c.total || 0));
        }
        return;
      }
    } catch {
      // Fall through to PHP /api.php path below
    }

    let batchId = 0;
    try {
      const created = await apiCall('import_batch_create', {
        sourceType,
        sourceLabel,
        totalRows: queue.length,
      });
      batchId = Number(created?.batchId || 0);
    } catch {
      batchId = 0;
    }

    let totalPublished = 0;
    let totalSkipped = 0;
    const sectionCounts = { suppliers: 0, buyers: 0, products: 0, rfqs: 0 };
    const chunkSize = 10;

    for (let i = 0; i < queue.length; i += chunkSize) {
      const chunk = queue.slice(i, i + chunkSize);
      try {
        const res = await apiCall('import_publish_batch', {
          batchId,
          sourceLabel,
          sourceType,
          rows: chunk,
        });
        totalPublished += Number(res?.published || 0);
        totalSkipped += Number(res?.skipped || 0);
        const results = Array.isArray(res?.results) ? res.results : [];
        for (const rItem of results) {
          if (rItem?.status === 'published') {
            const matchedRow = chunk[Number(rItem.index)];
            if (matchedRow?.entityType === 'supplier') sectionCounts.suppliers++;
            else if (matchedRow?.entityType === 'buyer') sectionCounts.buyers++;
            else if (matchedRow?.entityType === 'product') sectionCounts.products++;
            else if (matchedRow?.entityType === 'rfq') sectionCounts.rfqs++;
          }
        }
        setRows((prev) =>
          prev.map((row) => {
            const cIdx = chunk.findIndex((c) => c.localId === row.localId);
            if (cIdx === -1) return row;
            const rItem = results.find((x: { index: number }) => x.index === cIdx);
            if (!rItem) return row;
            return {
              ...row,
              status: rItem.status === 'published' ? 'published' : rItem.status === 'rejected' ? 'rejected' : 'error',
              publishedEntityId: rItem.entityId || row.publishedEntityId,
              errorMessage: rItem.error || undefined,
            };
          })
        );
      } catch (err) {
        totalSkipped += chunk.length;
        setStatusBanner({ kind: 'error', text: err instanceof Error ? err.message : 'Batch chunk failed.' });
      }
      setPublishingProgress({ done: Math.min(queue.length, i + chunk.length), total: queue.length });
    }

    setPublishingProgress(null);
    if (totalPublished > 0) {
      setPublishedSummary({
        ...sectionCounts,
        total: totalPublished,
      });
    }
    void loadUsageAndBatches();
    setStatusBanner({
      kind: totalPublished > 0 ? 'success' : 'error',
      text:
        totalPublished > 0
          ? `Uploaded & published ${totalPublished} record(s) across sections (${sectionCounts.suppliers} Sup, ${sectionCounts.buyers} Buy, ${sectionCounts.products} Prod, ${sectionCounts.rfqs} RFQ)${totalSkipped > 0 ? `, skipped ${totalSkipped}` : ''}.`
          : `Published 0 record(s)${totalSkipped > 0 ? `, skipped ${totalSkipped}` : ''}. Verify admin login and server connection.`,
    });
    if (totalPublished > 0 && onPublishedSuccess) {
      onPublishedSuccess(totalPublished);
    }
  };

  const handleInspectBatch = async (batchId: number) => {
    setInspectedBatchId(batchId);
    setLoadingHistory(true);
    try {
      const data = await apiCall('import_batch_rows', undefined, 'GET', { batchId });
      setInspectedBatchRows(Array.isArray(data?.rows) ? data.rows : []);
    } catch {
      setInspectedBatchRows([]);
    } finally {
      setLoadingHistory(false);
    }
  };

  const filteredRows = useMemo(() => {
    return rows.filter((r) => {
      if (filterMode === 'all') return true;
      if (filterMode === 'warnings') return r.warnings.length > 0 || Boolean(r.duplicateOfId);
      if (filterMode === 'sanctions') return r.complianceFlag === 'review_sanctions';
      if (filterMode === 'published') return r.status === 'published';
      return r.entityType === filterMode;
    });
  }, [rows, filterMode]);

  const counts = useMemo(() => {
    return {
      total: rows.length,
      suppliers: rows.filter((r) => r.entityType === 'supplier').length,
      buyers: rows.filter((r) => r.entityType === 'buyer').length,
      products: rows.filter((r) => r.entityType === 'product').length,
      rfqs: rows.filter((r) => r.entityType === 'rfq').length,
      ready: rows.filter((r) => r.status === 'pending' || r.status === 'approved').length,
      selectedReady: rows.filter(
        (r) => selectedRowIds.has(r.localId) && (r.status === 'pending' || r.status === 'approved')
      ).length,
      missingContacts: rows.filter((r) => r.status !== 'rejected' && (!r.email || !r.phone || !r.website)).length,
      withContacts: rows.filter((r) => r.status !== 'rejected' && Boolean(r.contactName || r.email || r.phone)).length,
      withImages: rows.filter((r) => r.status !== 'rejected' && Boolean(r.selectedImageUrl)).length,
      missingImages: rows.filter((r) => r.status !== 'rejected' && !r.selectedImageUrl).length,
      uncheckedGoogle: rows.filter((r) => r.status !== 'rejected' && r.googleCheckStatus === 'unchecked').length,
      warnings: rows.filter((r) => r.warnings.length > 0 || Boolean(r.duplicateOfId)).length,
      sanctions: rows.filter((r) => r.complianceFlag === 'review_sanctions').length,
      published: rows.filter((r) => r.status === 'published').length,
    };
  }, [rows, selectedRowIds]);

  const allVisibleSelected =
    filteredRows.length > 0 && filteredRows.every((r) => selectedRowIds.has(r.localId));

  const toggleSelectRow = (localId: string) => {
    setSelectedRowIds((prev) => {
      const next = new Set(prev);
      if (next.has(localId)) next.delete(localId);
      else next.add(localId);
      return next;
    });
  };

  const selectAllVisible = () => {
    setSelectedRowIds((prev) => {
      const next = new Set(prev);
      if (allVisibleSelected) {
        filteredRows.forEach((r) => next.delete(r.localId));
      } else {
        filteredRows.forEach((r) => next.add(r.localId));
      }
      return next;
    });
  };

  const selectAllPdfRows = () => {
    setSelectedRowIds(new Set(rows.filter((r) => r.status !== 'rejected').map((r) => r.localId)));
  };

  const deselectAllRows = () => {
    setSelectedRowIds(new Set());
  };

  const selectMissingContactRows = () => {
    setSelectedRowIds(
      new Set(
        rows
          .filter((r) => r.status !== 'rejected' && (!r.email || !r.phone || !r.website))
          .map((r) => r.localId)
      )
    );
  };

  const selectUncheckedRows = () => {
    setSelectedRowIds(
      new Set(
        rows
          .filter((r) => r.status !== 'rejected' && r.googleCheckStatus === 'unchecked')
          .map((r) => r.localId)
      )
    );
  };

  const usagePercent = Math.min(100, Math.round((usage.googleChecksUsedToday / Math.max(1, usage.dailyCap)) * 100));

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <Layers className="w-5 h-5 text-blue-600" />
              <span>Multi-Section PDF &amp; Sheet Smart Importer</span>
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Upload B2B trade PDFs or spreadsheets to extract
              <strong> Suppliers, Buyers, Products &amp; RFQs</strong> with <strong>real matching product images</strong>, run bulk Google official-site &amp; contact cross-checks, save drafts, or publish directly to Trade Heaven sections. Only company official sites or Trade Heaven Help Desk are referenced (third-party portals removed).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowRealPdfModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-xs font-semibold text-white cursor-pointer"
              title="Open dedicated Real Buy Leads PDF / CSV extractor"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Real Buy Leads (PDF / CSV)</span>
            </button>
            <button
              type="button"
              onClick={() => downloadStarterTemplate('xlsx')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>.xlsx Template</span>
            </button>
            <button
              type="button"
              onClick={() => downloadStarterTemplate('csv')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>.csv Template</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowHistory((v) => !v);
                void loadUsageAndBatches();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-slate-50 text-xs font-semibold text-slate-800 hover:bg-slate-100"
            >
              <History className="w-3.5 h-3.5" />
              <span>Batch History ({batches.length})</span>
            </button>
          </div>
        </div>

        <div className="mt-4 pt-4 border-t border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="font-semibold text-slate-700">
                Daily Google Grounding Checks ({usage.periodKey})
              </span>
              <span className="text-slate-600">
                <strong>{usage.googleChecksUsedToday}</strong> / {usage.dailyCap} used ({usage.remainingToday} remaining)
              </span>
            </div>
            <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  usagePercent >= 90 ? 'bg-amber-500' : 'bg-blue-600'
                }`}
                style={{ width: `${usagePercent}%` }}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 mt-1">
              <p className="text-[11px] text-slate-500">
                {usage.geminiConfigured
                  ? 'Live Google Search Grounding + official website crawler enabled.'
                  : 'Official website live crawler + unified Google/Web live image fetcher are active.'}
              </p>
              <button
                type="button"
                onClick={() => setShowGoogleGuide((v) => !v)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:underline cursor-pointer"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                <span>{showGoogleGuide ? 'Hide Setup Guide' : 'How Bulk Google Verification Works'}</span>
              </button>
            </div>
            {showGoogleGuide && (
              <div className="mt-2.5 p-3 rounded-lg bg-blue-50/70 border border-blue-200 text-[11px] text-slate-700 space-y-1">
                <p className="font-bold text-slate-900">How Bulk Google Verification &amp; Live Images Work:</p>
                <ol className="list-decimal list-inside space-y-0.5">
                  <li><strong>Upload PDF / Sheet:</strong> Extracts company names, contacts, descriptions &amp; embedded PDF logos/photos immediately inside Chrome.</li>
                  <li><strong>Click &ldquo;Select All PDF Rows&rdquo; → &ldquo;Google Fetch &amp; Cross-Check&rdquo;:</strong> Checks each company in parallel for official corporate website, email, phone, address &amp; official website image (auto-fills missing blanks, never lists EC21 or third-party portals).</li>
                  <li><strong>Click &ldquo;Fetch Live Images&rdquo;:</strong> Uses the exact same live Google/web image engine as the rest of Trade Heaven to fill any row missing a PDF photo — or click any row thumbnail to search/pick one manually.</li>
                  <li><strong>Full External Search Grounding on BigRock Hosting:</strong> Add your server discovery API key inside <code>/home/&lt;cpanel_user&gt;/tradeheaven_private/private_config.php</code> (server-side only). Without it, Trade Heaven still runs live official website verification &amp; live web image fetching automatically.</li>
                </ol>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <label htmlFor="smart-importer-soft-cap" className="text-xs font-medium text-slate-600">
              Soft Cap:
            </label>
            <input
              id="smart-importer-soft-cap"
              name="softCap"
              type="number"
              min={1}
              max={5000}
              value={capInput}
              onChange={(e) => setCapInput(e.target.value)}
              className="w-20 px-2.5 py-1 rounded-md border border-slate-300 text-xs text-slate-900"
            />
            <button
              type="button"
              onClick={() => void handleSaveCap()}
              disabled={savingCap}
              className="px-3 py-1 rounded-md bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-50"
            >
              {savingCap ? 'Saving...' : 'Save'}
            </button>
          </div>
        </div>
      </div>

      {busyMessage && (
        <div className="flex items-center justify-between gap-2 px-4 py-3 rounded-lg bg-blue-50 border border-blue-200 text-sm text-blue-800">
          <div className="flex items-center gap-2 min-w-0">
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            <span className="truncate">{busyMessage}</span>
          </div>
          <button
            type="button"
            onClick={handleCancelImport}
            className="text-xs font-semibold px-2.5 py-1 rounded border border-blue-300 bg-white text-blue-800 hover:bg-blue-100 shrink-0"
          >
            Cancel
          </button>
        </div>
      )}
      {statusBanner && (
        <div
          className={`flex items-center justify-between gap-2 px-4 py-3 rounded-lg border text-sm ${
            statusBanner.kind === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : statusBanner.kind === 'error'
                ? 'bg-red-50 border-red-200 text-red-800'
                : 'bg-slate-50 border-slate-200 text-slate-700'
          }`}
        >
          <span>{statusBanner.text}</span>
          <button type="button" onClick={() => setStatusBanner(null)} className="text-xs underline shrink-0">
            Dismiss
          </button>
        </div>
      )}
      {publishedSummary && publishedSummary.total > 0 && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-emerald-900">
            <strong className="font-bold">Live Marketplace Updated:</strong>{' '}
            {publishedSummary.suppliers} Supplier(s) • {publishedSummary.buyers} Buyer(s) • {publishedSummary.products} Product(s) • {publishedSummary.rfqs} RFQ(s)
          </div>
          <div className="flex flex-wrap gap-2 text-xs font-semibold">
            {publishedSummary.suppliers > 0 && (
              <a href="/suppliers" className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white border border-emerald-300 text-emerald-800 hover:bg-emerald-100">
                <span>Suppliers</span><ExternalLink className="w-3 h-3" />
              </a>
            )}
            {publishedSummary.buyers > 0 && (
              <a href="/buyers" className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white border border-emerald-300 text-emerald-800 hover:bg-emerald-100">
                <span>Buyers</span><ExternalLink className="w-3 h-3" />
              </a>
            )}
            {publishedSummary.products > 0 && (
              <a href="/shop" className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white border border-emerald-300 text-emerald-800 hover:bg-emerald-100">
                <span>Products</span><ExternalLink className="w-3 h-3" />
              </a>
            )}
            {publishedSummary.rfqs > 0 && (
              <a href="/buy-leads" className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white border border-emerald-300 text-emerald-800 hover:bg-emerald-100">
                <span>RFQs / Buy Leads</span><ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="flex flex-wrap border-b border-slate-200 bg-slate-50 px-3 pt-2 gap-1">
          {[
            { id: 'file' as InputMode, label: 'File Upload', icon: <Upload className="w-3.5 h-3.5" /> },
            { id: 'paste' as InputMode, label: 'Universal Paste Box', icon: <FileText className="w-3.5 h-3.5" /> },
            { id: 'url' as InputMode, label: 'Google Sheets / URL', icon: <Link2 className="w-3.5 h-3.5" /> },
            { id: 'websites' as InputMode, label: 'Bulk Website Enrich (≤10)', icon: <Globe className="w-3.5 h-3.5" /> },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setInputMode(tab.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-t-lg border border-b-0 transition-colors ${
                inputMode === tab.id
                  ? 'bg-white text-blue-700 border-slate-200'
                  : 'bg-transparent text-slate-600 border-transparent hover:text-slate-900'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}

          <div className="ml-auto flex items-center gap-2 pb-2 pr-1">
            <label htmlFor="smart-importer-type-hint" className="text-[11px] font-medium text-slate-500">
              Type Hint:
            </label>
            <select
              id="smart-importer-type-hint"
              name="defaultEntityHint"
              value={defaultEntityHint}
              onChange={(e) => setDefaultEntityHint(e.target.value as 'auto' | ImportEntityType)}
              className="px-2 py-1 text-xs rounded-md border border-slate-300 bg-white text-slate-800"
            >
              <option value="auto">Auto-detect</option>
              <option value="supplier">Suppliers</option>
              <option value="buyer">Buyers</option>
              <option value="product">Products</option>
              <option value="rfq">RFQs</option>
            </select>
          </div>
        </div>

        <div className="p-5">
          {inputMode === 'file' && (
            <div className="space-y-3">
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-slate-300 hover:border-blue-500 rounded-xl p-8 text-center cursor-pointer bg-slate-50/60 hover:bg-blue-50/30 transition-colors"
              >
                <FileSpreadsheet className="w-8 h-8 text-blue-600 mx-auto mb-2" />
                <p className="text-sm font-semibold text-slate-900">
                  Click to upload a file (max 15 MB / 500 rows)
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Supports .pdf, .xlsx, .xls, .xlsb, .ods, .csv, .tsv, .docx, .txt, .md, .rtf, .html, .json, .xml, .vcf, .eml, .png, .jpg, .webp
                </p>
                <input
                  ref={fileInputRef}
                  id="smart-importer-file-upload"
                  name="importFile"
                  aria-label="Upload import file"
                  type="file"
                  accept=".pdf,.xlsx,.xls,.xlsb,.ods,.csv,.tsv,.docx,.txt,.md,.rtf,.html,.htm,.json,.xml,.vcf,.eml,.png,.jpg,.jpeg,.webp"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </div>

              {sheetNames.length > 1 && (
                <div className="flex items-center gap-2 text-xs">
                  <label htmlFor="smart-importer-excel-sheet" className="font-semibold text-slate-700">
                    Excel Sheet:
                  </label>
                  <select
                    id="smart-importer-excel-sheet"
                    name="selectedSheet"
                    value={selectedSheet}
                    onChange={(e) => handleSheetChange(e.target.value)}
                    className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-slate-800"
                  >
                    {sheetNames.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          {inputMode === 'paste' && (
            <div className="space-y-3">
              <label htmlFor="smart-importer-paste-textarea" className="sr-only">
                Paste supplier directories, buyer emails, RFQ inquiries, or tables
              </label>
              <textarea
                id="smart-importer-paste-textarea"
                name="pasteText"
                rows={7}
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder="Paste supplier directories, buyer emails, RFQ inquiries, product spec blocks, or messy tables here..."
                className="w-full p-3 text-xs font-mono rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button
                type="button"
                onClick={() => void handlePasteExtract()}
                disabled={!pasteText.trim() || Boolean(busyMessage)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-40"
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Extract &amp; Stage Records</span>
              </button>
            </div>
          )}

          {inputMode === 'url' && (
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row gap-2">
                <label htmlFor="smart-importer-url-input" className="sr-only">
                  Google Sheets or public directory URL
                </label>
                <input
                  id="smart-importer-url-input"
                  name="importUrl"
                  type="url"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="https://docs.google.com/spreadsheets/d/... or public directory page URL"
                  className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <button
                  type="button"
                  onClick={() => void handleUrlImport()}
                  disabled={!urlInput.trim() || Boolean(busyMessage)}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-40"
                >
                  <Link2 className="w-3.5 h-3.5" />
                  <span>Fetch &amp; Parse</span>
                </button>
              </div>
              <p className="text-[11px] text-slate-500">
                Google Sheets links are automatically fetched via CSV export. Share the sheet as &ldquo;Anyone with the link can view&rdquo;.
              </p>
            </div>
          )}

          {inputMode === 'websites' && (
            <div className="space-y-3">
              <label htmlFor="smart-importer-websites-textarea" className="sr-only">
                Public company website URLs for bulk enrichment
              </label>
              <textarea
                id="smart-importer-websites-textarea"
                name="websitesInput"
                rows={5}
                value={websitesInput}
                onChange={(e) => setWebsitesInput(e.target.value)}
                placeholder={'https://example-supplier-1.com\nhttps://example-supplier-2.com\n(Up to 10 public company websites per batch)'}
                className="w-full p-3 text-xs font-mono rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button
                type="button"
                onClick={() => void handleBulkWebsiteEnrich()}
                disabled={!websitesInput.trim() || Boolean(busyMessage)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-40"
              >
                <Globe className="w-3.5 h-3.5" />
                <span>Enrich Websites Into Staging</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {rows.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-slate-50">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ['all', `All (${counts.total})`],
                  ['supplier', `Suppliers (${counts.suppliers})`],
                  ['buyer', `Buyers (${counts.buyers})`],
                  ['product', `Products (${counts.products})`],
                  ['rfq', `RFQs (${counts.rfqs})`],
                  ['warnings', `Warnings (${counts.warnings})`],
                  ['sanctions', `Sanctions (${counts.sanctions})`],
                  ['published', `Published (${counts.published})`],
                ] as Array<[FilterMode, string]>
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilterMode(key)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                    filterMode === key
                      ? 'bg-slate-900 text-white'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleSaveStagingDraft()}
                disabled={savingDraft || rows.length === 0}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                title="Save staged PDF & contact edits to draft storage"
              >
                {savingDraft ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                <span>{savingDraft ? 'Saving...' : 'Save Draft'}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleBulkFetchLiveImages(true)}
                disabled={Boolean(bulkImageProgress) || rows.length === 0}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 disabled:opacity-40 cursor-pointer"
                title="Fetch unique live Google/web images for rows missing images using Trade Heaven's unified image engine"
              >
                {bulkImageProgress ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <ImageIcon className="w-3.5 h-3.5" />
                )}
                <span>
                  {bulkImageProgress
                    ? `Images ${bulkImageProgress.done}/${bulkImageProgress.total}...`
                    : `Fetch Live Images (${counts.missingImages} missing)`}
                </span>
              </button>
              <button
                type="button"
                onClick={() => void handleBulkGoogleVerifyAndCrossCheck()}
                disabled={Boolean(bulkVerifyProgress) || rows.length === 0}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-40 cursor-pointer"
                title="Fetch live Google official websites & contact details and cross-check all selected/visible rows"
              >
                {bulkVerifyProgress ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <ShieldCheck className="w-3.5 h-3.5" />
                )}
                <span>
                  {bulkVerifyProgress
                    ? `Checking ${bulkVerifyProgress.done}/${bulkVerifyProgress.total}...`
                    : selectedRowIds.size > 0
                      ? `Google Fetch & Cross-Check (${selectedRowIds.size})`
                      : `Google Fetch & Cross-Check (${filteredRows.length})`}
                </span>
              </button>
              <button
                type="button"
                onClick={() => exportStagingRowsCsv(rows)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setRows([]);
                  setSelectedRowIds(new Set());
                  setBulkSummary(null);
                  try { localStorage.removeItem(STAGING_DRAFT_STORAGE_KEY); } catch {}
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-xs font-semibold text-slate-600 hover:text-red-700"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear</span>
              </button>
              {counts.selectedReady > 0 && (
                <button
                  type="button"
                  onClick={() => void handlePublishApproved(true)}
                  disabled={Boolean(publishingProgress)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Upload Selected ({counts.selectedReady})</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => void handlePublishApproved(false)}
                disabled={counts.ready === 0 || Boolean(publishingProgress)}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-40 cursor-pointer"
              >
                {publishingProgress ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>
                      Publishing {publishingProgress.done}/{publishingProgress.total}...
                    </span>
                  </>
                ) : (
                  <>
                    <Send className="w-3.5 h-3.5" />
                    <span>Publish Approved ({counts.ready})</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="px-4 py-2.5 bg-slate-100/80 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 font-semibold text-slate-700 mr-1">
                <CheckSquare className="w-3.5 h-3.5 text-blue-600" />
                <span>{selectedRowIds.size} selected:</span>
              </span>
              <button
                type="button"
                onClick={selectAllVisible}
                className="px-2 py-0.5 rounded bg-white border border-slate-300 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                {allVisibleSelected ? 'Deselect Visible' : `Select All (${filteredRows.length})`}
              </button>
              <button
                type="button"
                onClick={selectAllPdfRows}
                className="px-2 py-0.5 rounded bg-white border border-slate-300 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Select All PDF Rows ({counts.total})
              </button>
              {counts.missingContacts > 0 && (
                <button
                  type="button"
                  onClick={selectMissingContactRows}
                  className="px-2 py-0.5 rounded bg-white border border-slate-300 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Select Missing Contacts ({counts.missingContacts})
                </button>
              )}
              {counts.uncheckedGoogle > 0 && (
                <button
                  type="button"
                  onClick={selectUncheckedRows}
                  className="px-2 py-0.5 rounded bg-white border border-slate-300 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Select Unchecked ({counts.uncheckedGoogle})
                </button>
              )}
              {selectedRowIds.size > 0 && (
                <button
                  type="button"
                  onClick={deselectAllRows}
                  className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[11px] text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Deselect All
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
              <span>
                <strong>{counts.withImages}/{counts.total}</strong> with image •{' '}
                <strong>{counts.withContacts}/{counts.total}</strong> with contact
              </span>
              {batchImagePool.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowPdfImagePool((v) => !v)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-blue-300 text-blue-700 font-semibold hover:bg-blue-50 cursor-pointer"
                >
                  <ImageIcon className="w-3 h-3" />
                  <span>{showPdfImagePool ? 'Hide' : 'View'} Extracted PDF Images ({batchImagePool.length})</span>
                </button>
              )}
              <a href="/contact" className="text-blue-700 underline font-medium">
                Trade Heaven Help Desk
              </a>
            </div>
          </div>

          {showPdfImagePool && batchImagePool.length > 0 && (
            <div className="px-4 py-3 bg-white border-b border-slate-200 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-800">
                  All Images Extracted From PDF ({batchImagePool.length})
                </span>
                <button
                  type="button"
                  onClick={() => setShowPdfImagePool(false)}
                  className="text-[11px] text-slate-500 underline cursor-pointer"
                >
                  Close
                </button>
              </div>
              <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-10 gap-2 max-h-44 overflow-y-auto">
                {batchImagePool.map((img) => (
                  <div
                    key={img.id}
                    className="p-1 rounded border border-slate-200 bg-slate-50 text-center"
                    title={img.label}
                  >
                    <img
                      src={img.dataUrl}
                      alt={img.label}
                      className="w-full h-12 object-contain bg-white rounded"
                    />
                    <div className="text-[9px] text-slate-600 truncate mt-0.5">{img.label}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {bulkImageProgress && (
            <div className="px-4 py-2.5 bg-indigo-50 border-b border-indigo-200 flex flex-wrap items-center justify-between gap-3 text-xs text-indigo-900">
              <div className="flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
                <span>
                  Fetching live Google/web images: <strong>{bulkImageProgress.done}/{bulkImageProgress.total}</strong> •{' '}
                  {bulkImageProgress.fetched} assigned
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  bulkImageCancelRef.current = true;
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white border border-indigo-300 text-indigo-800 font-semibold hover:bg-indigo-100 cursor-pointer"
              >
                <StopCircle className="w-3.5 h-3.5" />
                <span>Stop</span>
              </button>
            </div>
          )}

          {bulkVerifyProgress && (
            <div className="px-4 py-2.5 bg-blue-50 border-b border-blue-200 flex flex-wrap items-center justify-between gap-3 text-xs text-blue-900">
              <div className="flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                <span>
                  Live Google fetch &amp; cross-check: <strong>{bulkVerifyProgress.done}/{bulkVerifyProgress.total}</strong> •{' '}
                  {bulkVerifyProgress.verified} matched • {bulkVerifyProgress.filled} auto-filled •{' '}
                  {bulkVerifyProgress.flagged} flagged
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  bulkCancelRef.current = true;
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white border border-blue-300 text-blue-800 font-semibold hover:bg-blue-100 cursor-pointer"
              >
                <StopCircle className="w-3.5 h-3.5" />
                <span>Stop</span>
              </button>
            </div>
          )}

          {bulkSummary && !bulkVerifyProgress && (
            <div className="px-4 py-2.5 bg-emerald-50/70 border-b border-emerald-200 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-950">
              <div>
                <strong>Cross-Check Summary:</strong> {bulkSummary.checked} checked •{' '}
                {bulkSummary.verified} grounded • {bulkSummary.autoFilled} auto-filled •{' '}
                {bulkSummary.diffRows} pending diff(s) • {bulkSummary.duplicates} duplicate(s) •{' '}
                {bulkSummary.sanctions} risk flag(s)
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {bulkSummary.diffRows > 0 && (
                  <button
                    type="button"
                    onClick={handleApplyBulkDiffs}
                    className="px-2.5 py-1 rounded bg-blue-600 text-white text-[11px] font-semibold hover:bg-blue-700 cursor-pointer"
                  >
                    Apply All Suggested Diffs
                  </button>
                )}
                {bulkSummary.capReached > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      void handleBulkGoogleVerifyAndCrossCheck(
                        rows.filter((r) => r.googleCheckStatus === 'cap_reached'),
                        true
                      )
                    }
                    className="px-2.5 py-1 rounded bg-amber-600 text-white text-[11px] font-semibold hover:bg-amber-700 cursor-pointer"
                  >
                    Resume {bulkSummary.capReached} (Bypass Cap)
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-white text-[11px] font-bold uppercase text-slate-500">
                  <th className="py-2.5 px-2 w-8 text-center">
                    <input
                      type="checkbox"
                      aria-label="Select all visible rows"
                      checked={allVisibleSelected}
                      onChange={selectAllVisible}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                    />
                  </th>
                  <th className="py-2.5 px-2">Type</th>
                  <th className="py-2.5 px-2 min-w-[170px]">Company / Listing</th>
                  <th className="py-2.5 px-2 min-w-[155px]">Contact (Visibility)</th>
                  <th className="py-2.5 px-2 min-w-[150px]">Sector &amp; Location</th>
                  <th className="py-2.5 px-2 min-w-[130px]">Flags / Google</th>
                  <th className="py-2.5 px-2 text-right min-w-[185px]">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {filteredRows.map((row) => {
                  const isExpanded = expandedRowId === row.localId;
                  const diffKeys = Object.keys(row.googleProposedDiff || {});
                  const isSelected = selectedRowIds.has(row.localId);
                  return (
                    <React.Fragment key={row.localId}>
                      <tr
                        className={
                          row.status === 'rejected'
                            ? 'bg-slate-50/70 opacity-60'
                            : isSelected
                              ? 'bg-blue-50/40'
                              : 'hover:bg-slate-50/50'
                        }
                      >
                        <td className="py-2.5 px-2 align-top text-center">
                          <input
                            type="checkbox"
                            aria-label={`Select ${row.companyName || row.title || row.localId}`}
                            checked={isSelected}
                            onChange={() => toggleSelectRow(row.localId)}
                            className="mt-1 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                          />
                        </td>
                        <td className="py-2.5 px-2 align-top">
                          <select
                            id={`row-${row.localId}-entity-type`}
                            name={`entityType-${row.localId}`}
                            aria-label="Entity type"
                            value={row.entityType}
                            onChange={(e) => updateRow(row.localId, { entityType: e.target.value as ImportEntityType })}
                            className="px-1.5 py-1 rounded border border-slate-200 bg-white text-[11px] font-semibold text-slate-800"
                          >
                            <option value="supplier">Supplier</option>
                            <option value="buyer">Buyer</option>
                            <option value="product">Product</option>
                            <option value="rfq">RFQ</option>
                          </select>
                          <div className="mt-1">
                            {row.status === 'published' && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700">
                                <CheckCircle2 className="w-3 h-3" /> Published #{row.publishedEntityId}
                              </span>
                            )}
                            {row.status === 'rejected' && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-500">
                                <XCircle className="w-3 h-3" /> Skipped
                              </span>
                            )}
                            {row.status === 'error' && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-red-600" title={row.errorMessage}>
                                Error
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="py-2.5 px-2 align-top space-y-1">
                          <div className="flex items-start gap-2">
                            {row.selectedImageUrl ? (
                              <button
                                type="button"
                                onClick={() => {
                                  if (isExpanded && expandedMode === 'images') {
                                    setExpandedRowId(null);
                                    setExpandedMode(null);
                                  } else {
                                    setExpandedRowId(row.localId);
                                    setExpandedMode('images');
                                  }
                                }}
                                title={
                                  row.imageCandidates.length > 1
                                    ? `${row.imageCandidates.length} image(s) available — click to switch or fetch live`
                                    : 'Click to change image or fetch live from Google'
                                }
                                className="relative w-12 h-12 rounded-md border border-slate-300 overflow-hidden shrink-0 bg-white hover:border-blue-500 cursor-pointer"
                              >
                                <img
                                  src={row.selectedImageUrl}
                                  alt={row.title || row.companyName}
                                  onError={() => updateRow(row.localId, { selectedImageUrl: '' })}
                                  className="w-full h-full object-contain"
                                />
                                {row.imageCandidates.length > 1 && (
                                  <span className="absolute bottom-0 right-0 bg-slate-900/80 text-white text-[9px] font-bold px-1 rounded-tl">
                                    +{row.imageCandidates.length - 1}
                                  </span>
                                )}
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  if (isExpanded && expandedMode === 'images') {
                                    setExpandedRowId(null);
                                    setExpandedMode(null);
                                  } else {
                                    setExpandedRowId(row.localId);
                                    setExpandedMode('images');
                                  }
                                }}
                                title="No image yet — click to fetch live Google image, pick from PDF pool, or upload"
                                className="w-12 h-12 rounded-md border border-dashed border-blue-300 shrink-0 bg-blue-50/40 flex flex-col items-center justify-center text-blue-600 hover:border-blue-500 hover:bg-blue-50 cursor-pointer"
                              >
                                <ImageIcon className="w-3.5 h-3.5" />
                                <span className="text-[8px] font-bold leading-tight mt-0.5">Fetch</span>
                              </button>
                            )}
                            <div className="min-w-0 flex-1 space-y-1">
                              <input
                                id={`row-${row.localId}-company-name`}
                                name={`companyName-${row.localId}`}
                                aria-label="Company name"
                                type="text"
                                value={row.companyName}
                                onChange={(e) => updateRow(row.localId, { companyName: e.target.value })}
                                placeholder="Company name"
                                className="w-full px-2 py-1 rounded border border-slate-200 font-semibold text-slate-900"
                              />
                              <input
                                id={`row-${row.localId}-title`}
                                name={`title-${row.localId}`}
                                aria-label="Product or RFQ title"
                                type="text"
                                value={row.title}
                                onChange={(e) => updateRow(row.localId, { title: e.target.value })}
                                placeholder="Products / RFQ title"
                                className="w-full px-2 py-0.5 rounded border border-slate-200 text-[11px] text-slate-700"
                              />
                            </div>
                          </div>
                          <div className="flex gap-1">
                            <input
                              id={`row-${row.localId}-established`}
                              name={`establishedYear-${row.localId}`}
                              aria-label="Established year"
                              type="text"
                              value={row.establishedYear || ''}
                              onChange={(e) => updateRow(row.localId, { establishedYear: e.target.value })}
                              placeholder="Est. year"
                              className="w-20 px-1.5 py-0.5 rounded border border-slate-100 text-[10px] text-slate-600 bg-slate-50"
                            />
                            <input
                              id={`row-${row.localId}-employees`}
                              name={`employees-${row.localId}`}
                              aria-label="Employees total"
                              type="text"
                              value={row.employees || ''}
                              onChange={(e) => updateRow(row.localId, { employees: e.target.value })}
                              placeholder="Employees"
                              className="w-24 px-1.5 py-0.5 rounded border border-slate-100 text-[10px] text-slate-600 bg-slate-50"
                            />
                            <input
                              id={`row-${row.localId}-website`}
                              name={`website-${row.localId}`}
                              aria-label="Company website URL"
                              type="text"
                              value={row.website}
                              onChange={(e) => updateRow(row.localId, { website: e.target.value })}
                              placeholder="Official website (blank if none)"
                              className="flex-1 min-w-0 px-2 py-0.5 rounded border border-slate-100 text-[11px] text-blue-700"
                            />
                          </div>
                          <textarea
                            id={`row-${row.localId}-description`}
                            name={`description-${row.localId}`}
                            aria-label="Company or listing description"
                            rows={2}
                            value={row.description}
                            onChange={(e) => updateRow(row.localId, { description: e.target.value })}
                            placeholder="Company / product description"
                            className="w-full px-2 py-1 rounded border border-slate-100 text-[10px] leading-snug text-slate-600 resize-y"
                          />
                        </td>

                        <td className="py-2.5 px-2 align-top space-y-1">
                          <input
                            id={`row-${row.localId}-contact-name`}
                            name={`contactName-${row.localId}`}
                            aria-label="Contact person name"
                            type="text"
                            value={row.contactName}
                            onChange={(e) => updateRow(row.localId, { contactName: e.target.value })}
                            placeholder="Contact person"
                            className="w-full px-2 py-1 rounded border border-slate-200 font-medium text-slate-900"
                          />
                          <input
                            id={`row-${row.localId}-email`}
                            name={`email-${row.localId}`}
                            aria-label="Contact email"
                            type="text"
                            value={row.email}
                            onChange={(e) => updateRow(row.localId, { email: e.target.value })}
                            placeholder="Email"
                            className="w-full px-2 py-1 rounded border border-slate-200 text-slate-800"
                          />
                          <input
                            id={`row-${row.localId}-phone`}
                            name={`phone-${row.localId}`}
                            aria-label="Contact phone"
                            type="text"
                            value={row.phone}
                            onChange={(e) => updateRow(row.localId, { phone: e.target.value })}
                            placeholder="Phone"
                            className="w-full px-2 py-1 rounded border border-slate-200 text-slate-800"
                          />
                          <select
                            id={`row-${row.localId}-contact-visibility`}
                            name={`contactVisibility-${row.localId}`}
                            aria-label="Contact visibility"
                            value={row.contactVisibility}
                            onChange={(e) =>
                              updateRow(row.localId, { contactVisibility: e.target.value as ContactVisibility })
                            }
                            className="w-full px-1.5 py-0.5 rounded border border-slate-200 bg-slate-50 text-[10px] font-semibold text-slate-700"
                          >
                            <option value="admin_only">Contact: Admin Only</option>
                            <option value="registered_members">Contact: Members Only</option>
                            <option value="public">Contact: Public</option>
                          </select>
                        </td>

                        <td className="py-2.5 px-2 align-top space-y-1">
                          <select
                            id={`row-${row.localId}-sector`}
                            name={`sector-${row.localId}`}
                            aria-label="Industry sector"
                            value={row.sector}
                            onChange={(e) =>
                              updateRow(row.localId, {
                                sector: e.target.value as ImportStagingRow['sector'],
                              })
                            }
                            className="w-full px-1.5 py-1 rounded border border-slate-200 bg-white text-[11px] text-slate-800"
                          >
                            {TRADE_HEAVEN_SECTORS.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                          <div className="flex gap-1">
                            <input
                              id={`row-${row.localId}-city`}
                              name={`city-${row.localId}`}
                              aria-label="City"
                              type="text"
                              value={row.city}
                              onChange={(e) => updateRow(row.localId, { city: e.target.value })}
                              placeholder="City"
                              className="w-1/2 px-2 py-1 rounded border border-slate-200 text-[11px]"
                            />
                            <input
                              id={`row-${row.localId}-country`}
                              name={`country-${row.localId}`}
                              aria-label="Country"
                              type="text"
                              value={row.country}
                              onChange={(e) => updateRow(row.localId, { country: e.target.value })}
                              placeholder="Country"
                              className="w-1/2 px-2 py-1 rounded border border-slate-200 text-[11px]"
                            />
                          </div>
                        </td>

                        <td className="py-2.5 px-2 align-top space-y-1">
                          {row.complianceFlag === 'review_sanctions' && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-red-100 text-red-800 text-[10px] font-bold">
                              <ShieldAlert className="w-3 h-3" /> review_sanctions
                            </span>
                          )}
                          {row.duplicateOfId && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-semibold">
                              Dup: {row.duplicateOfType}
                            </span>
                          )}
                          {row.warnings.length > 0 && (
                            <div className="text-[10px] text-amber-700 flex items-start gap-1">
                              <AlertTriangle className="w-3 h-3 shrink-0 mt-0.5" />
                              <span>{row.warnings[0]}{row.warnings.length > 1 ? ` (+${row.warnings.length - 1})` : ''}</span>
                            </div>
                          )}
                          <div className="text-[10px] font-semibold text-slate-600">
                            Google: <span className="uppercase">{row.googleCheckStatus.replace(/_/g, ' ')}</span>
                          </div>
                          {diffKeys.length > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                setExpandedRowId(row.localId);
                                setExpandedMode('diff');
                              }}
                              className="text-[10px] font-bold text-blue-700 underline"
                            >
                              Review {diffKeys.length} proposed diff(s)
                            </button>
                          )}
                        </td>

                        <td className="py-2.5 px-2 align-top text-right space-y-1.5">
                          <div className="flex flex-wrap justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                if (isExpanded && expandedMode === 'verify') {
                                  setExpandedRowId(null);
                                  setExpandedMode(null);
                                } else {
                                  setExpandedRowId(row.localId);
                                  setExpandedMode('verify');
                                }
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-300 bg-white text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              <Search className="w-3 h-3" />
                              <span>Manual</span>
                              {isExpanded && expandedMode === 'verify' ? (
                                <ChevronUp className="w-3 h-3" />
                              ) : (
                                <ChevronDown className="w-3 h-3" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleGoogleVerifyRow(row)}
                              disabled={verifyingRowId === row.localId}
                              title="Search Google live for official website, email, phone & address and auto-fill missing fields"
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-blue-600 text-white text-[11px] font-semibold hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
                            >
                              {verifyingRowId === row.localId ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <Globe className="w-3 h-3" />
                              )}
                              <span>{verifyingRowId === row.localId ? 'Fetching...' : 'Google Auto-Fill'}</span>
                            </button>
                          </div>

                          <div className="flex flex-wrap justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                if (isExpanded && expandedMode === 'images') {
                                  setExpandedRowId(null);
                                  setExpandedMode(null);
                                } else {
                                  setExpandedRowId(row.localId);
                                  setExpandedMode('images');
                                }
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 bg-slate-50 text-[11px] text-slate-700 hover:bg-slate-100"
                            >
                              <ImageIcon className="w-3 h-3" />
                              <span>{row.selectedImageUrl ? 'Image ✓' : 'Image'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updateRow(row.localId, {
                                  status: row.status === 'rejected' ? 'pending' : 'rejected',
                                })
                              }
                              className="px-2 py-1 rounded border border-slate-200 text-[11px] text-slate-600 hover:bg-slate-100"
                            >
                              {row.status === 'rejected' ? 'Restore' : 'Skip'}
                            </button>
                          </div>
                        </td>
                      </tr>

                      {isExpanded && expandedMode === 'verify' && (
                        <tr>
                          <td colSpan={7} className="p-3 bg-slate-50 border-b border-slate-200">
                            <GoogleVerifyButtonsBar
                              companyName={row.companyName || row.title}
                              country={row.country}
                              email={row.email}
                              phone={row.phone}
                              website={row.website}
                              onApplyWebsite={(url) => void handleApplyManualWebsite(row, url)}
                            />
                            {!row.website && (
                              <div className="mt-2 text-[11px] text-slate-600">
                                Official website unavailable — leave blank or contact{' '}
                                <a href="/contact" className="text-blue-700 underline font-semibold">
                                  Trade Heaven Help Desk
                                </a>
                                .
                              </div>
                            )}
                            {row.googleCheckStatus === 'cap_reached' && (
                              <div className="mt-2 flex items-center gap-2 text-xs text-amber-800">
                                <span>Daily soft cap hit.</span>
                                <button
                                  type="button"
                                  onClick={() => void handleGoogleVerifyRow(row, true)}
                                  className="underline font-semibold"
                                >
                                  Run this check anyway
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      )}

                      {isExpanded && expandedMode === 'diff' && (
                        <tr>
                          <td colSpan={7} className="p-4 bg-blue-50/40 border-b border-slate-200 space-y-3">
                            <div className="flex items-center justify-between">
                              <h4 className="text-xs font-bold text-slate-900">
                                Google Grounding Results &amp; Proposed Public Field Diffs
                              </h4>
                              {diffKeys.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => handleApplyAllDiffs(row)}
                                  className="px-2.5 py-1 rounded bg-blue-600 text-white text-[11px] font-semibold hover:bg-blue-700"
                                >
                                  Apply All Suggested Public Fields
                                </button>
                              )}
                            </div>

                            {row.googleRiskNote && (
                              <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                                <strong>Risk Note:</strong> {row.googleRiskNote}
                              </div>
                            )}

                            {diffKeys.length > 0 ? (
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                {diffKeys.map((field) => {
                                  const d = row.googleProposedDiff?.[field];
                                  if (!d) return null;
                                  return (
                                    <div
                                      key={field}
                                      className="p-2.5 rounded-lg border border-slate-200 bg-white flex flex-col gap-1"
                                    >
                                      <div className="flex items-center justify-between">
                                        <span className="text-[10px] font-bold uppercase text-slate-500">{field}</span>
                                        {['website', 'email', 'phone', 'contactName', 'address', 'country', 'city', 'description'].includes(field) && (
                                          <button
                                            type="button"
                                            onClick={() => handleApplyDiffField(row, field, d.suggested)}
                                            className="text-[10px] font-bold text-blue-700 hover:underline"
                                          >
                                            Apply
                                          </button>
                                        )}
                                      </div>
                                      <div className="text-[11px] text-slate-500 line-through truncate">
                                        {d.current || '(empty)'}
                                      </div>
                                      <div className="text-[11px] font-semibold text-emerald-800 break-all">
                                        {d.suggested}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            ) : (
                              <p className="text-xs text-slate-600">No differing public fields suggested.</p>
                            )}

                            {row.googleCitations && row.googleCitations.length > 0 && (
                              <div className="space-y-1">
                                <span className="text-[10px] font-bold uppercase text-slate-500">Official Sources:</span>
                                <div className="flex flex-wrap gap-2">
                                  {row.googleCitations.map((cit) => (
                                    <a
                                      key={cit.url}
                                      href={cit.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="text-[11px] text-blue-700 underline bg-white px-2 py-0.5 rounded border border-slate-200"
                                    >
                                      {cit.title || cit.url}
                                    </a>
                                  ))}
                                </div>
                              </div>
                            )}

                            {row.searchSuggestionsHtml && (
                              <div
                                className="pt-2 border-t border-slate-200 text-xs"
                                dangerouslySetInnerHTML={{
                                  __html: DOMPurify.sanitize(row.searchSuggestionsHtml),
                                }}
                              />
                            )}
                          </td>
                        </tr>
                      )}

                      {isExpanded && expandedMode === 'images' && (
                        <tr>
                          <td colSpan={7} className="p-4 bg-slate-50 border-b border-slate-200 space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-xs font-bold text-slate-800">
                                Unified Image Studio (PDF Extracted • Live Google / Web • Full Picker • Upload)
                              </span>
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setPickerTargetRow(row)}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-300 bg-white text-slate-800 text-xs font-semibold hover:bg-slate-100 cursor-pointer"
                                >
                                  <Search className="w-3.5 h-3.5" />
                                  <span>Open Full Photo Picker</span>
                                </button>
                                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-900 text-white text-xs font-semibold cursor-pointer hover:bg-slate-800">
                                  {uploadingImageRowId === row.localId ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  ) : (
                                    <Upload className="w-3.5 h-3.5" />
                                  )}
                                  <span>Upload File</span>
                                  <input
                                    id={`row-${row.localId}-image-upload`}
                                    name={`imageUpload-${row.localId}`}
                                    aria-label="Upload custom listing image"
                                    type="file"
                                    accept="image/jpeg,image/png,image/webp"
                                    className="hidden"
                                    onChange={(e) => {
                                      const f = e.target.files?.[0];
                                      if (f) void handleUploadImageFile(row.localId, f);
                                      e.target.value = '';
                                    }}
                                  />
                                </label>
                              </div>
                            </div>

                            <div className="flex flex-col sm:flex-row gap-2">
                              <input
                                type="text"
                                value={liveImageQueryByRow[row.localId] ?? buildDefaultLiveImageQuery(row)}
                                onChange={(e) =>
                                  setLiveImageQueryByRow((prev) => ({
                                    ...prev,
                                    [row.localId]: e.target.value,
                                  }))
                                }
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    void handleFetchLiveImagesForRow(row);
                                  }
                                }}
                                placeholder="Search live product or company images (Google / Web)..."
                                className="flex-1 px-3 py-1.5 text-xs rounded-md border border-slate-300 bg-white text-slate-900"
                              />
                              <button
                                type="button"
                                onClick={() => void handleFetchLiveImagesForRow(row)}
                                disabled={fetchingLiveImagesRowId === row.localId}
                                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-md bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 disabled:opacity-50 cursor-pointer shrink-0"
                              >
                                {fetchingLiveImagesRowId === row.localId ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Globe className="w-3.5 h-3.5" />
                                )}
                                <span>
                                  {fetchingLiveImagesRowId === row.localId ? 'Searching Live...' : 'Fetch Live Images'}
                                </span>
                              </button>
                            </div>

                            {row.selectedImageUrl && (
                              <div className="flex items-center gap-3 p-2 rounded-lg bg-white border border-emerald-200">
                                <img
                                  src={row.selectedImageUrl}
                                  alt="Selected"
                                  className="w-16 h-16 object-contain rounded border border-slate-200 bg-white"
                                />
                                <div className="text-xs min-w-0 flex-1 space-y-1">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-semibold text-emerald-700">Selected Image</span>
                                    <button
                                      type="button"
                                      onClick={() => updateRow(row.localId, { selectedImageUrl: '' })}
                                      className="text-[11px] text-red-600 hover:underline cursor-pointer"
                                    >
                                      Remove
                                    </button>
                                  </div>
                                  <div className="text-slate-500 truncate">{row.selectedImageUrl}</div>
                                  <ReverseImageCheckLinks url={row.selectedImageUrl} compact />
                                </div>
                              </div>
                            )}

                            {(liveImageResultsByRow[row.localId] || []).length > 0 && (
                              <div className="space-y-1.5">
                                <div className="text-[11px] font-bold text-indigo-800">
                                  Live Google / Web Matches ({liveImageResultsByRow[row.localId].length}) — click to pick:
                                </div>
                                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-8 gap-2">
                                  {liveImageResultsByRow[row.localId].map((img, idx) => (
                                    <button
                                      key={`${img.url}_${idx}`}
                                      type="button"
                                      onClick={() => void handleUploadCandidateDataUrl(row.localId, img.url)}
                                      className={`p-1 rounded-lg border bg-white hover:border-indigo-500 text-left cursor-pointer ${
                                        row.selectedImageUrl === img.url ? 'border-emerald-500 ring-2 ring-emerald-200' : 'border-slate-200'
                                      }`}
                                    >
                                      <img
                                        src={img.thumbnailUrl || img.url}
                                        alt={img.title || 'Live result'}
                                        className="w-full h-16 object-cover rounded bg-slate-100"
                                      />
                                      <div className="text-[9px] text-slate-600 truncate mt-0.5">
                                        {img.sourceDomain || 'Web'}
                                      </div>
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}

                            {row.imageCandidates.length > 0 && (
                              <div className="space-y-1.5">
                                <div className="text-[11px] font-bold text-slate-700">
                                  Extracted / Matched For This Row ({row.imageCandidates.length}):
                                </div>
                                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2">
                                  {row.imageCandidates.map((img) => (
                                    <button
                                      key={img.id}
                                      type="button"
                                      onClick={() => void handleUploadCandidateDataUrl(row.localId, img.dataUrl)}
                                      className={`p-1.5 rounded-lg border bg-white hover:border-blue-500 text-left cursor-pointer ${
                                        row.selectedImageUrl === img.dataUrl ? 'border-emerald-500 ring-2 ring-emerald-200' : 'border-slate-200'
                                      }`}
                                    >
                                      <img
                                        src={img.dataUrl}
                                        alt={img.label}
                                        className="w-full h-16 object-contain rounded bg-white"
                                      />
                                      <div className="text-[10px] text-slate-600 truncate mt-1">{img.label}</div>
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}

                            {batchImagePool.length > 0 && (
                              <div className="space-y-1.5 pt-2 border-t border-slate-200">
                                <div className="text-[11px] font-bold text-slate-600">
                                  All Extracted PDF Images ({batchImagePool.length}) — click to assign:
                                </div>
                                <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-10 gap-1.5 max-h-36 overflow-y-auto">
                                  {batchImagePool.map((img) => (
                                    <button
                                      key={`pool_${img.id}`}
                                      type="button"
                                      onClick={() => void handleUploadCandidateDataUrl(row.localId, img.dataUrl)}
                                      className="p-1 rounded border border-slate-200 bg-white hover:border-blue-500 cursor-pointer"
                                      title={img.label}
                                    >
                                      <img
                                        src={img.dataUrl}
                                        alt={img.label}
                                        className="w-full h-10 object-contain rounded"
                                      />
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showHistory && (
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <History className="w-4 h-4 text-slate-600" />
              <span>Import Batch Audit History</span>
            </h3>
            <button
              type="button"
              onClick={() => void loadUsageAndBatches()}
              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
          </div>
          {batches.length === 0 ? (
            <p className="p-5 text-xs text-slate-500">No import batches recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                    <th className="py-2 px-3">ID</th>
                    <th className="py-2 px-3">Source</th>
                    <th className="py-2 px-3">Admin</th>
                    <th className="py-2 px-3">Rows (Pub / Skip)</th>
                    <th className="py-2 px-3">Google Checks</th>
                    <th className="py-2 px-3">Date</th>
                    <th className="py-2 px-3 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {batches.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50">
                      <td className="py-2 px-3 font-mono text-slate-600">#{b.id}</td>
                      <td className="py-2 px-3 font-semibold text-slate-800">
                        {b.source_label} <span className="text-[10px] font-normal text-slate-500">({b.source_type})</span>
                      </td>
                      <td className="py-2 px-3 text-slate-600">{b.admin_id}</td>
                      <td className="py-2 px-3">
                        {b.total_rows} (<span className="text-emerald-700 font-semibold">{b.approved_rows}</span> / {b.skipped_rows})
                      </td>
                      <td className="py-2 px-3">{b.google_checks_run}</td>
                      <td className="py-2 px-3 text-slate-500">{b.created_at}</td>
                      <td className="py-2 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => void handleInspectBatch(b.id)}
                          className="text-blue-700 font-semibold hover:underline"
                        >
                          Inspect
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {inspectedBatchId !== null && (
            <div className="p-4 border-t border-slate-200 bg-slate-50">
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-xs font-bold text-slate-800">Batch #{inspectedBatchId} Saved Rows</h4>
                <button
                  type="button"
                  onClick={() => setInspectedBatchId(null)}
                  className="text-[11px] text-slate-600 underline"
                >
                  Close
                </button>
              </div>
              {loadingHistory ? (
                <p className="text-xs text-slate-500">Loading saved staging rows...</p>
              ) : inspectedBatchRows.length === 0 ? (
                <p className="text-xs text-slate-500">No staging rows stored for this batch.</p>
              ) : (
                <div className="space-y-1.5 max-h-60 overflow-y-auto">
                  {inspectedBatchRows.map((sr) => {
                    let label = `#${sr.id}`;
                    try {
                      const p = JSON.parse(sr.payload_json || '{}');
                      label = p.companyName || p.title || label;
                    } catch {
                      // Keep fallback label
                    }
                    return (
                      <div
                        key={sr.id}
                        className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded bg-white border border-slate-200 text-[11px]"
                      >
                        <span className="font-semibold text-slate-800">
                          {label} <span className="font-normal text-slate-500">({sr.entity_type})</span>
                        </span>
                        <span className="text-slate-600">
                          {sr.contact_visibility} • {sr.status}
                          {sr.published_entity_id ? ` → #${sr.published_entity_id}` : ''}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <RealPdfBuyLeadsImporterModal
        isOpen={showRealPdfModal}
        onClose={() => setShowRealPdfModal(false)}
        onImported={(savedRfqs) => {
          if (savedRfqs.length > 0 && onPublishedSuccess) {
            onPublishedSuccess(savedRfqs.length);
          }
          setStatusBanner({
            kind: 'success',
            text: `Imported ${savedRfqs.length} real buy lead(s) from PDF / CSV to live Buy Leads.`,
          });
        }}
      />

      {pickerTargetRow && (
        <VisualPhotoPickerModal
          target={{
            id: pickerTargetRow.localId,
            type:
              pickerTargetRow.entityType === 'rfq'
                ? 'RFQ'
                : pickerTargetRow.entityType === 'product'
                  ? 'PRODUCT'
                  : 'SITE_ASSET',
            title: buildDefaultLiveImageQuery(pickerTargetRow),
            category: pickerTargetRow.sector,
            currentUrl: pickerTargetRow.selectedImageUrl || undefined,
            siteLocationLabel: `Smart Importer • ${pickerTargetRow.companyName || pickerTargetRow.title}`,
          }}
          onClose={() => setPickerTargetRow(null)}
          onApplied={(result) => {
            if (result?.newUrl) {
              updateRow(pickerTargetRow.localId, {
                selectedImageUrl: result.newUrl,
                imageCandidates: [
                  {
                    id: `picked_${Date.now()}`,
                    label: 'Picked photo',
                    dataUrl: result.newUrl,
                    source: 'Visual Photo Picker',
                  },
                  ...(pickerTargetRow.imageCandidates || []),
                ].slice(0, 10),
              });
              setStatusBanner({
                kind: 'success',
                text: `Assigned selected image to ${pickerTargetRow.companyName || pickerTargetRow.title}.`,
              });
            }
            setPickerTargetRow(null);
          }}
        />
      )}
    </div>
  );
};
