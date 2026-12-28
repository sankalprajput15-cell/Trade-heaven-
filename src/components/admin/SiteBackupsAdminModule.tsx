import React, { useCallback, useEffect, useState } from 'react';
import { Database, Download, HardDrive, Loader2, Plus, RefreshCw, ShieldCheck, Trash2, AlertTriangle } from 'lucide-react';

interface BackupArchive {
  file: string;
  type: 'database' | 'files';
  bytes: number;
  created_at: string;
}

interface SiteBackupsAdminModuleProps {
  authToken: string;
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const idx = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  return `${(bytes / Math.pow(1024, idx)).toFixed(idx === 0 ? 0 : 2)} ${units[idx]}`;
}

export const SiteBackupsAdminModule: React.FC<SiteBackupsAdminModuleProps> = ({ authToken }) => {
  const [archives, setArchives] = useState<BackupArchive[]>([]);
  const [retentionDays, setRetentionDays] = useState<number>(14);
  const [configured, setConfigured] = useState<boolean>(true);
  const [csrfToken, setCsrfToken] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [running, setRunning] = useState<boolean>(false);
  const [busyFile, setBusyFile] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [notice, setNotice] = useState<string>('');

  const loadBackups = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/admin-backups.php?action=list', {
        method: 'GET',
        credentials: 'same-origin',
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        setError(data?.error || 'Could not load backup archives. Verify private server config and admin login.');
        setArchives([]);
        return;
      }
      setArchives(Array.isArray(data.archives) ? data.archives : []);
      setRetentionDays(Number(data.retention_days) || 14);
      setConfigured(Boolean(data.configured));
      if (data.csrf_token) setCsrfToken(String(data.csrf_token));
    } catch {
      setError('Backup service unreachable. Upload admin-backups.php and private_config.php on BigRock.');
    } finally {
      setLoading(false);
    }
  }, [authToken]);

  useEffect(() => {
    loadBackups();
  }, [loadBackups]);

  const handleCreate = async () => {
    setRunning(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch('/admin-backups.php?action=create', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
          'X-CSRF-Token': csrfToken,
        },
      });
      const data = await res.json();
      if (data?.csrf_token) setCsrfToken(String(data.csrf_token));
      if (!res.ok || !data?.success) {
        setError(data?.error || 'Backup run failed.');
        return;
      }
      setNotice(`Backup created in ${data.duration_sec ?? '?'}s. Email status: ${data.email_note ?? 'skipped'}.`);
      await loadBackups();
    } catch {
      setError('Backup request failed or timed out.');
    } finally {
      setRunning(false);
    }
  };

  const handleDownload = async (file: string) => {
    setBusyFile(file);
    setError('');
    try {
      const res = await fetch(`/admin-backups.php?action=download&file=${encodeURIComponent(file)}`, {
        method: 'GET',
        credentials: 'same-origin',
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
      });
      if (!res.ok) {
        setError('Download denied or archive no longer exists.');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = file;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      setError('Failed to download archive.');
    } finally {
      setBusyFile('');
    }
  };

  const handleDelete = async (file: string) => {
    setBusyFile(file);
    setError('');
    setNotice('');
    try {
      const res = await fetch('/admin-backups.php?action=delete', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
          'X-CSRF-Token': csrfToken,
        },
        body: JSON.stringify({ file }),
      });
      const data = await res.json();
      if (data?.csrf_token) setCsrfToken(String(data.csrf_token));
      if (!res.ok || !data?.success) {
        setError(data?.error || 'Could not delete archive.');
        return;
      }
      setNotice(`Removed archive ${file}.`);
      await loadBackups();
    } catch {
      setError('Delete request failed.');
    } finally {
      setBusyFile('');
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-600" />
            <h2 className="text-lg font-black text-slate-900">Site Backups &amp; Recovery</h2>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Private MySQL (<code>.sql.gz</code>) and <code>public_html</code> (<code>.zip</code>) archives stored outside web root &middot; {retentionDays}-day rotation.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadBackups}
            disabled={loading}
            className="px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={handleCreate}
            disabled={running}
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            {running ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
            <span>{running ? 'Running Backup…' : 'Create Backup Now'}</span>
          </button>
        </div>
      </div>

      {!configured && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            Upload <code>private_config.php</code> and <code>scripts/run_backup.php</code> outside <code>public_html</code> on BigRock to activate backups.
          </span>
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
          {error}
        </div>
      )}
      {notice && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
          {notice}
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <span className="text-xs font-black uppercase tracking-wider text-slate-600">Stored Archives</span>
          <span className="text-xs text-slate-500">{archives.length} file(s)</span>
        </div>

        {loading ? (
          <div className="p-10 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Loading archives…</span>
          </div>
        ) : archives.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            No backups stored yet. Click <strong>Create Backup Now</strong> or configure the daily cPanel cron job.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                <tr>
                  <th className="px-5 py-3">Archive File</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Size</th>
                  <th className="px-4 py-3">Created (UTC)</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {archives.map((arc) => (
                  <tr key={arc.file} className="hover:bg-slate-50">
                    <td className="px-5 py-3 font-mono font-semibold text-slate-900">{arc.file}</td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                        {arc.type === 'database' ? (
                          <Database className="w-3.5 h-3.5 text-blue-600" />
                        ) : (
                          <HardDrive className="w-3.5 h-3.5 text-emerald-600" />
                        )}
                        {arc.type === 'database' ? 'MySQL Dump' : 'Site Files ZIP'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{formatBytes(arc.bytes)}</td>
                    <td className="px-4 py-3 text-slate-600">{new Date(arc.created_at).toLocaleString()}</td>
                    <td className="px-5 py-3">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => handleDownload(arc.file)}
                          disabled={busyFile === arc.file}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Download</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(arc.file)}
                          disabled={busyFile === arc.file}
                          className="px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
