import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  RefreshCw,
  ShieldAlert,
  ShieldBan,
  Copy,
  CheckCircle2,
  Lock,
  Unlock,
  FolderOpen,
  Sparkles,
  ImageIcon,
  Search,
  Loader2,
  AlertTriangle,
  HardDrive,
} from 'lucide-react';
import {
  MediaAuditRow,
  MediaCatalogSnapshot,
  MediaDuplicateCluster,
  MediaHealthAuditResponse,
  fetchMediaCatalogSnapshot,
  fetchMediaHealthAudit,
  deduplicateCluster,
  autoAssignVaultPhotos,
  quarantineMediaAsset,
  subscribeMediaSync,
} from '../../services/mediaEngineService';
import { VisualPhotoPickerModal, VisualPhotoPickerTarget } from './VisualPhotoPickerModal';
import { SmartTradeImage } from '../common/SmartTradeImage';
import { ReverseImageCheckLinks } from '../common/ReverseImageCheckLinks';

type StudioFilter = 'all' | 'needs_fix' | 'verified' | 'changed_live' | 'duplicates';

interface MediaEngineStudioPanelProps {
  onMediaChanged?: () => void;
}

const HEALTH_BADGE: Record<string, { label: string; cls: string }> = {
  healthy: { label: 'Verified', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  missing_file: { label: 'Missing / 404', cls: 'bg-red-50 text-red-800 border-red-200' },
  broken_remote: { label: 'Broken Remote', cls: 'bg-red-50 text-red-800 border-red-200' },
  tiny_low_res: { label: 'Low-Res', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  blank_solid: { label: 'Blank/Solid', cls: 'bg-rose-50 text-rose-800 border-rose-300' },
  logo_text: { label: 'Logo/Text', cls: 'bg-orange-50 text-orange-800 border-orange-300' },
  suspicious_graphic: { label: 'Logo/Text', cls: 'bg-orange-50 text-orange-800 border-orange-200' },
  exact_duplicate: { label: 'Duplicate', cls: 'bg-purple-50 text-purple-800 border-purple-200' },
  near_duplicate_dhash: { label: 'Duplicate (dHash)', cls: 'bg-indigo-50 text-indigo-800 border-indigo-200' },
  quarantined: { label: 'Quarantined', cls: 'bg-rose-100 text-rose-900 border-rose-300' },
};

export const MediaEngineStudioPanel: React.FC<MediaEngineStudioPanelProps> = ({ onMediaChanged }) => {
  const [snapshot, setSnapshot] = useState<MediaCatalogSnapshot | null>(null);
  const [audit, setAudit] = useState<MediaHealthAuditResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [filter, setFilter] = useState<StudioFilter>('all');
  const [search, setSearch] = useState<string>('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pickerTarget, setPickerTarget] = useState<VisualPhotoPickerTarget | null>(null);
  const [versionTick, setVersionTick] = useState<number>(() => Date.now());

  const loadLiveAudit = useCallback(async (checkRemote = false) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [snapRes, auditRes] = await Promise.all([
        fetchMediaCatalogSnapshot(),
        fetchMediaHealthAudit(checkRemote),
      ]);
      setSnapshot(snapRes);
      setAudit(auditRes);
      setVersionTick(Date.now());
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not load live MySQL media audit. Verify Admin session and server deployment.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadLiveAudit(false);
    const unsubscribe = subscribeMediaSync(() => {
      void loadLiveAudit(false);
      onMediaChanged?.();
    });
    return unsubscribe;
  }, [loadLiveAudit, onMediaChanged]);

  const rows = audit?.rows || [];
  const clusters: MediaDuplicateCluster[] = audit?.duplicateClusters || [];

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter(r => {
      if (filter === 'needs_fix' && r.health === 'healthy') return false;
      if (filter === 'verified' && r.health !== 'healthy') return false;
      if (filter === 'changed_live' && !r.imageUpdatedAt) return false;
      if (filter === 'duplicates' && r.health !== 'exact_duplicate' && r.health !== 'near_duplicate_dhash') {
        return false;
      }
      if (q) {
        const hay = `${r.title} ${r.category} ${r.commodityTag} ${r.id} ${r.imageUrl}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [rows, filter, search]);

  const handleDeduplicateCluster = async (cluster: MediaDuplicateCluster) => {
    if (busyId) return;
    setBusyId(`cl_${cluster.clusterId}`);
    setActionMsg(null);
    try {
      const res = await deduplicateCluster(cluster.items, false);
      setActionMsg(res.message);
      await loadLiveAudit(false);
      onMediaChanged?.();
    } catch (err: any) {
      setErrorMsg(err?.message || 'De-duplication failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleQuarantineRow = async (row: MediaAuditRow) => {
    if (busyId) return;
    setBusyId(`q_${row.entityType}_${row.id}`);
    setActionMsg(null);
    try {
      const res = await quarantineMediaAsset({
        assetId: row.imageAssetId || undefined,
        url: row.imageUrl,
        sha256: row.sha256 || undefined,
        dhash: row.dhash || undefined,
        reason: `Flagged from Media Studio (${row.entityType} #${row.id})`,
      });
      setActionMsg(
        `Quarantined asset (${res.replacedWithVault} unlocked card(s) replaced from Vault, ${res.clearedToFallback} switched to branded fallback).`
      );
      await loadLiveAudit(false);
      onMediaChanged?.();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Quarantine failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleAutoAssignVault = async () => {
    if (busyId) return;
    setBusyId('auto_vault');
    setActionMsg(null);
    try {
      const res = await autoAssignVaultPhotos('');
      setActionMsg(res.message);
      await loadLiveAudit(false);
      onMediaChanged?.();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Vault auto-assign failed.');
    } finally {
      setBusyId(null);
    }
  };

  const counts = audit?.counts;

  return (
    <section className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden mb-5">
      {/* Header Bar */}
      <div className="px-4 sm:px-5 py-3.5 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <ImageIcon className="w-4 h-4 text-blue-300" />
            <h2 className="text-sm sm:text-base font-bold tracking-tight">
              Live MySQL Media Engine &amp; Duplicate Scanner
            </h2>
            <span className="px-2 py-0.5 rounded bg-blue-900/70 border border-blue-700/60 text-[10px] font-semibold uppercase tracking-wider text-blue-200">
              Single Source of Truth
            </span>
          </div>
          <p className="text-[11px] text-slate-300 mt-0.5">
            Live counts from MySQL (excludes deleted/archived rows). Content-addressed WebP storage in <code>/uploads/media/</code> with perceptual dHash duplicate detection.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={loading || Boolean(busyId)}
            onClick={() => void handleAutoAssignVault()}
            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {busyId === 'auto_vault' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            Auto-Assign Distinct Vault Photos
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadLiveAudit(true)}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Run Full Health Audit
          </button>
        </div>
      </div>

      {/* Authoritative MySQL KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 p-4 bg-slate-50 border-b border-slate-200">
        <div className="bg-white border border-slate-200 rounded-lg px-3 py-2">
          <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Products</div>
          <div className="text-lg font-extrabold text-slate-900 tabular-nums">
            {snapshot ? snapshot.productCount : '—'}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg px-3 py-2">
          <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Buy Leads / RFQs</div>
          <div className="text-lg font-extrabold text-slate-900 tabular-nums">
            {snapshot ? snapshot.rfqCount : '—'}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg px-3 py-2">
          <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Categories</div>
          <div className="text-lg font-extrabold text-slate-900 tabular-nums">
            {snapshot ? snapshot.categoryCount : '—'}
          </div>
        </div>
        <div className="bg-white border border-amber-200 rounded-lg px-3 py-2">
          <div className="text-[10px] font-semibold uppercase tracking-wide text-amber-700">Needs Fix</div>
          <div className="text-lg font-extrabold text-amber-700 tabular-nums">
            {counts ? counts.needsFix : '—'}
          </div>
        </div>
        <div className="bg-white border border-purple-200 rounded-lg px-3 py-2">
          <div className="text-[10px] font-semibold uppercase tracking-wide text-purple-700">Duplicates (dHash)</div>
          <div className="text-lg font-extrabold text-purple-700 tabular-nums">
            {counts ? counts.duplicateRows : '—'}
          </div>
        </div>
        <div className="bg-white border border-emerald-200 rounded-lg px-3 py-2">
          <div className="text-[10px] font-semibold uppercase tracking-wide text-emerald-700">Vault Approved</div>
          <div className="text-lg font-extrabold text-emerald-700 tabular-nums">
            {snapshot ? snapshot.vaultCount : '—'}
          </div>
        </div>
        <div
          className="bg-white border border-slate-200 rounded-lg px-3 py-2"
          title="Media files present inside /uploads/media/ not currently assigned to any active product or RFQ"
        >
          <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 flex items-center gap-1">
            <HardDrive className="w-3 h-3" /> Orphaned Disk Files
          </div>
          <div className="text-lg font-extrabold text-slate-700 tabular-nums">
            {snapshot ? snapshot.orphanedDiskFiles : '—'}
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="px-4 py-2.5 bg-red-50 border-b border-red-200 text-red-900 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span className="flex-1">{errorMsg}</span>
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadLiveAudit(false)}
            className="px-2.5 py-1 rounded border border-red-300 bg-white hover:bg-red-100 text-red-800 text-[11px] font-semibold cursor-pointer disabled:opacity-50"
          >
            Retry
          </button>
        </div>
      )}
      {actionMsg && (
        <div className="px-4 py-2.5 bg-emerald-50 border-b border-emerald-200 text-emerald-900 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span className="flex-1">{actionMsg}</span>
          <button type="button" onClick={() => setActionMsg(null)} className="text-[11px] font-bold opacity-75 hover:opacity-100">
            Dismiss
          </button>
        </div>
      )}

      {/* Filter Tabs + Search */}
      <div className="px-4 py-3 border-b border-slate-200 bg-white flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'all' as StudioFilter, label: `All (${audit?.totalRows ?? 0})` },
            { id: 'needs_fix' as StudioFilter, label: `Needs Fix (${counts?.needsFix ?? 0})` },
            { id: 'verified' as StudioFilter, label: `Verified (${counts?.healthy ?? 0})` },
            { id: 'changed_live' as StudioFilter, label: `Changed Live (${counts?.changedLive ?? 0})` },
            { id: 'duplicates' as StudioFilter, label: `Duplicates (${counts?.duplicateRows ?? 0})` },
          ].map(t => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilter(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                filter === t.id
                  ? 'bg-slate-900 border-slate-900 text-white'
                  : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Filter title, ID, category..."
            className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:border-blue-600 focus:outline-none"
          />
        </div>
      </div>

      {/* Duplicate Clusters View */}
      {filter === 'duplicates' ? (
        <div className="p-4 bg-slate-50 space-y-3 max-h-[540px] overflow-y-auto">
          {loading ? (
            <div className="py-10 text-center text-xs text-slate-500">
              <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2" /> Scanning SHA-256 &amp; 64-bit dHash clusters...
            </div>
          ) : clusters.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl py-10 px-6 text-center space-y-1">
              <CheckCircle2 className="w-7 h-7 text-emerald-600 mx-auto" />
              <p className="text-sm font-bold text-slate-800">Zero Duplicate Image Clusters Found</p>
              <p className="text-xs text-slate-500">All active products and RFQs use unique imagery by path, SHA-256, and perceptual dHash.</p>
            </div>
          ) : (
            clusters.map(cl => (
              <div key={cl.clusterId} className="bg-white border border-purple-200 rounded-xl p-3.5 flex flex-col md:flex-row gap-4 items-start">
                <div className="w-28 shrink-0 rounded-lg overflow-hidden border border-slate-200">
                  <SmartTradeImage
                    src={cl.thumbnailUrl}
                    title={`Duplicate cluster ${cl.clusterId}`}
                    cacheBustToken={versionTick}
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-purple-100 text-purple-900 text-[10px] font-bold">
                      <Copy className="w-3 h-3" />
                      {cl.matchType === 'exact_duplicate' ? 'Exact Duplicate' : 'Near Duplicate (dHash <= 6)'} · {cl.count} Cards
                    </span>
                    {cl.sha256 && (
                      <span className="text-[10px] font-mono text-slate-500">sha256:{cl.sha256.slice(0, 10)}</span>
                    )}
                    <ReverseImageCheckLinks url={cl.thumbnailUrl} compact />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 mt-2">
                    {cl.items.slice(0, 8).map(it => (
                      <div key={`${it.entityType}-${it.id}`} className="text-[11px] bg-slate-50 border border-slate-200 rounded px-2 py-1 flex items-center gap-1.5 min-w-0">
                        <span className="uppercase text-[9px] font-bold text-slate-500 shrink-0">{it.entityType}</span>
                        <span className="truncate font-medium text-slate-800">{it.title}</span>
                        {it.imageLocked && <Lock className="w-3 h-3 text-amber-600 shrink-0" />}
                      </div>
                    ))}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={Boolean(busyId)}
                  onClick={() => void handleDeduplicateCluster(cl)}
                  className="shrink-0 px-3 py-2 rounded-lg bg-purple-700 hover:bg-purple-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {busyId === `cl_${cl.clusterId}` ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  De-Duplicate Cluster
                </button>
              </div>
            ))
          )}
        </div>
      ) : (
        /* Live MySQL Row Table */
        <div className="overflow-x-auto max-h-[540px] overflow-y-auto">
          {loading ? (
            <div className="py-12 text-center text-xs text-slate-500">
              <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2" /> Auditing live MySQL catalog imagery...
            </div>
          ) : errorMsg && rows.length === 0 ? (
            <div className="py-10 px-6 text-center text-xs text-red-700 space-y-2">
              <p className="font-semibold">Unable to load live MySQL catalog imagery.</p>
              <p className="text-slate-600">{errorMsg}</p>
            </div>
          ) : filteredRows.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500">
              No records match this filter.
            </div>
          ) : (
            <table className="w-full text-left text-xs border-collapse">
              <thead className="sticky top-0 bg-slate-100 border-b border-slate-200 text-slate-600 text-[11px] uppercase tracking-wider z-10">
                <tr>
                  <th className="py-2.5 px-3 w-20">Preview</th>
                  <th className="py-2.5 px-3">Entity</th>
                  <th className="py-2.5 px-3">Health</th>
                  <th className="py-2.5 px-3">Lock</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredRows.slice(0, 120).map(row => {
                  const badge = HEALTH_BADGE[row.health] || HEALTH_BADGE.missing_file;
                  return (
                    <tr key={`${row.entityType}-${row.id}`} className="hover:bg-slate-50/80">
                      <td className="py-2 px-3">
                        <div className="w-16 rounded overflow-hidden border border-slate-200">
                          <SmartTradeImage
                            src={row.imageUrl}
                            title={row.title}
                            category={row.category}
                            cacheBustToken={versionTick}
                          />
                        </div>
                      </td>
                      <td className="py-2 px-3 max-w-xs">
                        <div className="flex items-center gap-1.5">
                          <span className="px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 text-[9px] font-bold uppercase">
                            {row.entityType}
                          </span>
                          <span className="text-[10px] font-mono text-slate-500">#{row.id}</span>
                          <span className="text-[10px] text-slate-500 truncate">{row.commodityTag}</span>
                        </div>
                        <div className="font-semibold text-slate-900 line-clamp-1 mt-0.5">{row.title}</div>
                        {row.reason && (
                          <div className="text-[10px] text-slate-500 flex items-center gap-1 mt-0.5">
                            <ShieldAlert className="w-3 h-3 text-amber-600 shrink-0" />
                            <span className="truncate">{row.reason}</span>
                          </div>
                        )}
                        {row.imageUrl && (
                          <div className="mt-1">
                            <ReverseImageCheckLinks url={row.imageUrl} compact />
                          </div>
                        )}
                      </td>
                      <td className="py-2 px-3 whitespace-nowrap">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded border text-[10px] font-semibold ${badge.cls}`}>
                          {badge.label}
                        </span>
                        {row.width > 0 && (
                          <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                            {row.width}×{row.height}
                          </div>
                        )}
                      </td>
                      <td className="py-2 px-3 whitespace-nowrap">
                        {row.imageLocked ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-800">
                            <Lock className="w-3 h-3" /> Locked
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] text-slate-400">
                            <Unlock className="w-3 h-3" /> Open
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setPickerTarget({
                                id: `${row.entityType === 'rfq' ? 'rfq' : 'prod'}-${row.id}`,
                                type: row.entityType === 'rfq' ? 'RFQ' : 'PRODUCT',
                                title: row.title,
                                category: row.category,
                                currentUrl: row.imageUrl,
                                imageLocked: row.imageLocked,
                                table: row.table,
                              })
                            }
                            className="px-2.5 py-1 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <FolderOpen className="w-3 h-3" />
                            {row.imageLocked ? 'Unlock & Replace' : 'Pick Photo'}
                          </button>
                          {row.imageUrl && (
                            <button
                              type="button"
                              disabled={Boolean(busyId)}
                              onClick={() => void handleQuarantineRow(row)}
                              title="Quarantine & Replace from Vault"
                              className="px-2 py-1 rounded-md border border-red-200 bg-red-50/70 text-red-700 hover:bg-red-100 text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                            >
                              <ShieldBan className="w-3 h-3 shrink-0" />
                              <span className="hidden xl:inline">Quarantine &amp; Replace from Vault</span>
                              <span className="xl:hidden">Quarantine</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
          {filteredRows.length > 120 && (
            <div className="px-4 py-2 bg-slate-50 border-t border-slate-200 text-[11px] text-slate-500 text-center">
              Showing first 120 of {filteredRows.length} rows. Narrow with search or filter tabs above.
            </div>
          )}
        </div>
      )}

      {pickerTarget && (
        <VisualPhotoPickerModal
          target={pickerTarget}
          onClose={() => setPickerTarget(null)}
          onApplied={() => {
            void loadLiveAudit(false);
            onMediaChanged?.();
          }}
        />
      )}
    </section>
  );
};
