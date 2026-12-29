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
  Sparkles,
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
} from 'lucide-react';
import { GoogleVerifyButtonsBar } from '../../utils/googleVerify';
import { ReverseImageCheckLinks } from '../common/ReverseImageCheckLinks';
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
  runOfflineOcrFallback,
  downloadStarterTemplate,
  exportStagingRowsCsv,
} from '../../utils/importParsers';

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
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [expandedRowId, setExpandedRowId] = useState<string | null>(null);
  const [expandedMode, setExpandedMode] = useState<'verify' | 'images' | 'diff' | null>(null);

  const [busyMessage, setBusyMessage] = useState<string>('');
  const [statusBanner, setStatusBanner] = useState<{ kind: 'info' | 'success' | 'error'; text: string } | null>(null);
  const [verifyingRowId, setVerifyingRowId] = useState<string | null>(null);
  const [uploadingImageRowId, setUploadingImageRowId] = useState<string | null>(null);
  const [publishingProgress, setPublishingProgress] = useState<{ done: number; total: number } | null>(null);

  const [batches, setBatches] = useState<BatchRecord[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [inspectedBatchId, setInspectedBatchId] = useState<number | null>(null);
  const [inspectedBatchRows, setInspectedBatchRows] = useState<SavedStagingRow[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const apiCall = useCallback(
    async (
      action: string,
      payload?: Record<string, unknown>,
      method: 'GET' | 'POST' = 'POST',
      queryParams?: Record<string, string | number>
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
      const init: RequestInit = { method, headers };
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
      extraImages: ImportImageCandidate[] = []
    ) => {
      const textChunks = text.trim() ? chunkTextForAi(text) : [''];
      const collected: ImportStagingRow[] = [];
      let usedFallback = false;

      for (let i = 0; i < textChunks.length; i++) {
        setBusyMessage(
          textChunks.length > 1
            ? `Extracting structured B2B records with ${usage.model} (chunk ${i + 1}/${textChunks.length})...`
            : `Extracting structured B2B records with ${usage.model}...`
        );
        const data = await apiCall('import_extract_ai', {
          text: textChunks[i],
          imageDataUrl: i === 0 ? imageDataUrl || '' : '',
          sourceLabel: label,
          defaultEntityType: defaultEntityHint,
        });
        if (data?.usage) setUsage(data.usage);
        if (data?.usedFallback) usedFallback = true;
        if (Array.isArray(data?.rows)) {
          for (const raw of data.rows) {
            const cleaned = cleanupStagingRow({
              ...raw,
              imageCandidates: extraImages.slice(0, 6),
              status: 'pending',
            });
            collected.push(cleaned);
          }
        }
      }

      if (collected.length === 0) {
        setStatusBanner({
          kind: 'info',
          text: 'No structured supplier/buyer/product/RFQ rows were detected in that source.',
        });
        return;
      }

      setRows((prev) => markStagingDuplicates([...prev, ...collected]).slice(0, MAX_IMPORT_ROWS));
      setSourceLabel(label);
      setSourceType(type);
      setStatusBanner({
        kind: 'success',
        text: usedFallback
          ? `Extracted ${collected.length} row(s) using offline fallback parser. Review warnings before publishing.`
          : `Extracted ${collected.length} row(s) via ${usage.model}. All contacts default to Admin Only.`,
      });
    },
    [apiCall, defaultEntityHint, usage.model]
  );

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    setStatusBanner(null);
    setBusyMessage(`Parsing ${file.name}...`);

    try {
      const parsed = await parseUploadedFile(file);
      setSourceLabel(parsed.fileName);
      setSourceType(parsed.sourceType);
      setBatchImagePool(parsed.imageCandidates);

      if (parsed.kind === 'sheets' && parsed.rawWorkbook) {
        setExcelWorkbook(parsed.rawWorkbook);
        setSheetNames(parsed.sheetNames || []);
        setSelectedSheet(parsed.selectedSheet || '');
        setRows(parsed.rows);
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
        setRows((prev) => markStagingDuplicates([...prev, ...parsed.rows]).slice(0, MAX_IMPORT_ROWS));
        setStatusBanner({
          kind: 'success',
          text: `Parsed ${parsed.rows.length} row(s) from ${parsed.fileName}. Contacts default to Admin Only.`,
        });
        return;
      }

      if (parsed.kind === 'image' && parsed.imageDataUrl) {
        try {
          await runAiExtraction('', parsed.fileName, 'image', parsed.imageDataUrl, parsed.imageCandidates);
        } catch {
          setBusyMessage('Server extraction unavailable — running offline OCR fallback...');
          const ocrText = await runOfflineOcrFallback(parsed.imageDataUrl);
          if (ocrText) {
            await runAiExtraction(ocrText, parsed.fileName, 'image_ocr', undefined, parsed.imageCandidates);
          } else {
            setStatusBanner({ kind: 'error', text: 'Could not extract text from image.' });
          }
        }
        return;
      }

      await runAiExtraction(parsed.text, parsed.fileName, parsed.sourceType, parsed.imageDataUrl, parsed.imageCandidates);
    } catch (err) {
      setStatusBanner({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Failed to parse file.',
      });
    } finally {
      setBusyMessage('');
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

  const handleGoogleVerifyRow = async (row: ImportStagingRow, overrideCap = false) => {
    setVerifyingRowId(row.localId);
    setStatusBanner(null);
    try {
      const data = await apiCall('import_google_verify', { row, overrideCap });
      if (data?.usage) setUsage(data.usage);

      updateRow(row.localId, {
        googleCheckStatus: data?.verifyStatus || 'needs_manual_google',
        googleCheckedAt: data?.checkedAt || new Date().toISOString(),
        googleCitations: Array.isArray(data?.citations) ? data.citations : [],
        googleProposedDiff:
          data?.proposedDiff && typeof data.proposedDiff === 'object' ? data.proposedDiff : {},
        googleRiskNote: data?.riskNote || '',
        searchSuggestionsHtml: data?.searchSuggestionsHtml || '',
        verificationStatus:
          data?.verifyStatus === 'google_grounded' ? 'google_grounded' : row.verificationStatus,
      });

      setExpandedRowId(row.localId);
      setExpandedMode(
        data?.verifyStatus === 'needs_manual_google' || data?.verifyStatus === 'cap_reached'
          ? 'verify'
          : 'diff'
      );

      if (data?.message) {
        setStatusBanner({
          kind: data.verifyStatus === 'cap_reached' ? 'error' : 'info',
          text: String(data.message),
        });
      }
    } catch (err) {
      setStatusBanner({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Google verification request failed.',
      });
    } finally {
      setVerifyingRowId(null);
    }
  };

  const handleApplyDiffField = (row: ImportStagingRow, field: string, value: string) => {
    const patch: Partial<ImportStagingRow> = {};
    if (field === 'website') patch.website = value;
    else if (field === 'country') patch.country = value;
    else if (field === 'city') patch.city = value;
    else if (field === 'description') patch.description = value;
    const nextDiff = { ...(row.googleProposedDiff || {}) };
    delete nextDiff[field];
    patch.googleProposedDiff = nextDiff;
    updateRow(row.localId, patch);
  };

  const handleApplyAllDiffs = (row: ImportStagingRow) => {
    const diff = row.googleProposedDiff || {};
    const patch: Partial<ImportStagingRow> = { googleProposedDiff: {} };
    if (diff.website?.suggested) patch.website = diff.website.suggested;
    if (diff.country?.suggested) patch.country = diff.country.suggested;
    if (diff.city?.suggested) patch.city = diff.city.suggested;
    if (diff.description?.suggested) patch.description = diff.description.suggested;
    updateRow(row.localId, patch);
    setStatusBanner({ kind: 'success', text: 'Applied approved Google-verified public fields.' });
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
    setUploadingImageRowId(rowId);
    try {
      const data = await apiCall('import_upload_image', { dataUrl });
      if (data?.url) {
        updateRow(rowId, { selectedImageUrl: data.url });
        setStatusBanner({ kind: 'success', text: 'Saved sanitized image to /uploads/imported/.' });
      }
    } catch (err) {
      setStatusBanner({ kind: 'error', text: err instanceof Error ? err.message : 'Image save failed.' });
    } finally {
      setUploadingImageRowId(null);
    }
  };

  const handlePublishApproved = async () => {
    const queue = rows.filter((r) => r.status === 'pending' || r.status === 'approved');
    if (queue.length === 0) {
      setStatusBanner({ kind: 'info', text: 'No pending or approved rows to publish.' });
      return;
    }

    setStatusBanner(null);
    setPublishingProgress({ done: 0, total: queue.length });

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
    void loadUsageAndBatches();
    setStatusBanner({
      kind: totalPublished > 0 ? 'success' : 'error',
      text:
        totalPublished > 0
          ? `Published ${totalPublished} record(s)${totalSkipped > 0 ? `, skipped ${totalSkipped}` : ''}. Single IndexNow ping dispatched.`
          : `Published 0 record(s)${totalSkipped > 0 ? `, skipped ${totalSkipped}` : ''}. No IndexNow ping sent — verify admin login and server connection.`,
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
      ready: rows.filter((r) => r.status === 'pending' || r.status === 'approved').length,
      warnings: rows.filter((r) => r.warnings.length > 0 || Boolean(r.duplicateOfId)).length,
      sanctions: rows.filter((r) => r.complianceFlag === 'review_sanctions').length,
      published: rows.filter((r) => r.status === 'published').length,
    };
  }, [rows]);

  const usagePercent = Math.min(100, Math.round((usage.googleChecksUsedToday / Math.max(1, usage.dailyCap)) * 100));

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-blue-600" />
              <span>Smart Importer &amp; Direct Google Verification</span>
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Multi-format ingestion (PDF, Excel, CSV, DOCX, HTML, VCF, JSON, Images) with offline cleanup,
              1-click Google checks, and server-side <span className="font-mono text-xs">{usage.model}</span> grounding.
              All imported contacts default to <strong>Admin Only</strong>.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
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
            <p className="text-[11px] text-slate-500 mt-1">
              {usage.geminiConfigured
                ? 'Server GEMINI_API_KEY detected — direct Google grounding enabled.'
                : 'Manual 1-Click Google verification is always free and active; add GEMINI_API_KEY on server to enable automated extraction and grounding.'}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <label className="text-xs font-medium text-slate-600">Soft Cap:</label>
            <input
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
        <div className="flex items-center gap-2 px-4 py-3 rounded-lg bg-blue-50 border border-blue-200 text-sm text-blue-800">
          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
          <span>{busyMessage}</span>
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
          <button type="button" onClick={() => setStatusBanner(null)} className="text-xs underline">
            Dismiss
          </button>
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
            <span className="text-[11px] font-medium text-slate-500">Type Hint:</span>
            <select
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
                  type="file"
                  accept=".pdf,.xlsx,.xls,.xlsb,.ods,.csv,.tsv,.docx,.txt,.md,.rtf,.html,.htm,.json,.xml,.vcf,.eml,.png,.jpg,.jpeg,.webp"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </div>

              {sheetNames.length > 1 && (
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-semibold text-slate-700">Excel Sheet:</span>
                  <select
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
              <textarea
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
                <Sparkles className="w-3.5 h-3.5" />
                <span>Extract &amp; Stage Records</span>
              </button>
            </div>
          )}

          {inputMode === 'url' && (
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row gap-2">
                <input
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
              <textarea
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
                  ['supplier', 'Suppliers'],
                  ['buyer', 'Buyers'],
                  ['product', 'Products'],
                  ['rfq', 'RFQs'],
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
                onClick={() => exportStagingRowsCsv(rows)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
              <button
                type="button"
                onClick={() => setRows([])}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-xs font-semibold text-slate-600 hover:text-red-700"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear</span>
              </button>
              <button
                type="button"
                onClick={() => void handlePublishApproved()}
                disabled={counts.ready === 0 || Boolean(publishingProgress)}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-40"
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

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-white text-[11px] font-bold uppercase text-slate-500">
                  <th className="py-2.5 px-3">Type</th>
                  <th className="py-2.5 px-3 min-w-[210px]">Company / Listing</th>
                  <th className="py-2.5 px-3 min-w-[190px]">Contact (Visibility)</th>
                  <th className="py-2.5 px-3 min-w-[180px]">Sector &amp; Location</th>
                  <th className="py-2.5 px-3 min-w-[150px]">Flags / Google</th>
                  <th className="py-2.5 px-3 text-right min-w-[220px]">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {filteredRows.map((row) => {
                  const isExpanded = expandedRowId === row.localId;
                  const diffKeys = Object.keys(row.googleProposedDiff || {});
                  return (
                    <React.Fragment key={row.localId}>
                      <tr className={row.status === 'rejected' ? 'bg-slate-50/70 opacity-60' : 'hover:bg-slate-50/50'}>
                        <td className="py-2.5 px-3 align-top">
                          <select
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

                        <td className="py-2.5 px-3 align-top space-y-1">
                          <input
                            type="text"
                            value={row.companyName}
                            onChange={(e) => updateRow(row.localId, { companyName: e.target.value })}
                            placeholder="Company name"
                            className="w-full px-2 py-1 rounded border border-slate-200 font-semibold text-slate-900"
                          />
                          {(row.entityType === 'product' || row.entityType === 'rfq' || row.title) && (
                            <input
                              type="text"
                              value={row.title}
                              onChange={(e) => updateRow(row.localId, { title: e.target.value })}
                              placeholder="Product / RFQ title"
                              className="w-full px-2 py-1 rounded border border-slate-200 text-slate-700"
                            />
                          )}
                          <input
                            type="text"
                            value={row.website}
                            onChange={(e) => updateRow(row.localId, { website: e.target.value })}
                            placeholder="https://website.com"
                            className="w-full px-2 py-0.5 rounded border border-slate-100 text-[11px] text-blue-700"
                          />
                        </td>

                        <td className="py-2.5 px-3 align-top space-y-1">
                          <input
                            type="text"
                            value={row.email}
                            onChange={(e) => updateRow(row.localId, { email: e.target.value })}
                            placeholder="Email"
                            className="w-full px-2 py-1 rounded border border-slate-200 text-slate-800"
                          />
                          <input
                            type="text"
                            value={row.phone}
                            onChange={(e) => updateRow(row.localId, { phone: e.target.value })}
                            placeholder="Phone"
                            className="w-full px-2 py-1 rounded border border-slate-200 text-slate-800"
                          />
                          <select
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

                        <td className="py-2.5 px-3 align-top space-y-1">
                          <select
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
                              type="text"
                              value={row.city}
                              onChange={(e) => updateRow(row.localId, { city: e.target.value })}
                              placeholder="City"
                              className="w-1/2 px-2 py-1 rounded border border-slate-200 text-[11px]"
                            />
                            <input
                              type="text"
                              value={row.country}
                              onChange={(e) => updateRow(row.localId, { country: e.target.value })}
                              placeholder="Country"
                              className="w-1/2 px-2 py-1 rounded border border-slate-200 text-[11px]"
                            />
                          </div>
                        </td>

                        <td className="py-2.5 px-3 align-top space-y-1">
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

                        <td className="py-2.5 px-3 align-top text-right space-y-1.5">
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
                              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-blue-600 text-white text-[11px] font-semibold hover:bg-blue-700 disabled:opacity-50"
                            >
                              {verifyingRowId === row.localId ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <Sparkles className="w-3 h-3" />
                              )}
                              <span>Verify with Google</span>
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
                          <td colSpan={6} className="p-3 bg-slate-50 border-b border-slate-200">
                            <GoogleVerifyButtonsBar
                              companyName={row.companyName || row.title}
                              country={row.country}
                              email={row.email}
                              phone={row.phone}
                              website={row.website}
                              onApplyWebsite={(url) => void handleApplyManualWebsite(row, url)}
                            />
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
                          <td colSpan={6} className="p-4 bg-blue-50/40 border-b border-slate-200 space-y-3">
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
                                        {['website', 'country', 'city', 'description'].includes(field) && (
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
                                <span className="text-[10px] font-bold uppercase text-slate-500">Sources:</span>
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
                          <td colSpan={6} className="p-4 bg-slate-50 border-b border-slate-200 space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-xs font-bold text-slate-800">
                                Image Studio Picker (JPEG/PNG/WebP • EXIF stripped • ≤1600px)
                              </span>
                              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-900 text-white text-xs font-semibold cursor-pointer hover:bg-slate-800">
                                {uploadingImageRowId === row.localId ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Upload className="w-3.5 h-3.5" />
                                )}
                                <span>Upload File</span>
                                <input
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

                            {row.selectedImageUrl && (
                              <div className="flex items-center gap-3 p-2 rounded-lg bg-white border border-emerald-200">
                                <img
                                  src={row.selectedImageUrl}
                                  alt="Selected"
                                  className="w-16 h-16 object-cover rounded border border-slate-200"
                                />
                                <div className="text-xs min-w-0 flex-1 space-y-1">
                                  <div className="font-semibold text-emerald-700">Selected Image</div>
                                  <div className="text-slate-500 truncate">{row.selectedImageUrl}</div>
                                  <ReverseImageCheckLinks url={row.selectedImageUrl} compact />
                                </div>
                              </div>
                            )}

                            {row.imageCandidates.length > 0 && (
                              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2">
                                {row.imageCandidates.map((img) => (
                                  <button
                                    key={img.id}
                                    type="button"
                                    onClick={() => void handleUploadCandidateDataUrl(row.localId, img.dataUrl)}
                                    className="p-1.5 rounded-lg border border-slate-200 bg-white hover:border-blue-500 text-left"
                                  >
                                    <img
                                      src={img.dataUrl}
                                      alt={img.label}
                                      className="w-full h-16 object-cover rounded"
                                    />
                                    <div className="text-[10px] text-slate-600 truncate mt-1">{img.label}</div>
                                  </button>
                                ))}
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
    </div>
  );
};
