import React, { useState, useEffect } from 'react';
import { Shield, Key, Lock, CheckCircle2, AlertCircle, RefreshCw, Send, ExternalLink } from 'lucide-react';
import { apiClient } from '../../services/apiClient';

interface AdminWhatsappQueueModuleProps {}

export const AdminWhatsappQueueModule: React.FC<AdminWhatsappQueueModuleProps> = () => {
  const [statusInfo, setStatusInfo] = useState<any>(null);
  const [queueItems, setQueueItems] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [testMessage, setTestMessage] = useState('Trade Heaven WhatsApp Desk Test Inquiry — Please review bulk RFQ matching.');
  const [testRecipient, setTestRecipient] = useState('918532934479');
  const [isSending, setIsSending] = useState(false);
  const [successToast, setSuccessToast] = useState<string | null>(null);

  const fetchWhatsappData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('th_session_jwt_token') || '' : '';
      const [statusRes, queueRes] = await Promise.all([
        fetch('/api/v1/whatsapp/status', { headers: { 'Accept': 'application/json' } }),
        fetch('/api/v1/admin/whatsapp-queue', { headers: { 'Authorization': `Bearer ${token}`, 'Accept': 'application/json' } })
      ]);
      const statusJson = await statusRes.json();
      const queueJson = await queueRes.json();
      if (statusJson.success) setStatusInfo(statusJson);
      if (queueJson.success && Array.isArray(queueJson.items)) {
        setQueueItems(queueJson.items);
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to load WhatsApp queue telemetry.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void fetchWhatsappData();
  }, []);

  const handleQueueTestMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testMessage.trim()) return;
    setIsSending(true);
    setError(null);
    setSuccessToast(null);
    try {
      const res = await fetch('/api/v1/whatsapp/queue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({ message: testMessage.trim(), to: testRecipient.trim(), template: 'admin_test_dispatch' })
      });
      const json = await res.json();
      if (json.success) {
        setSuccessToast('Test message queued locally with wa.me fallback link successfully!');
        setTestMessage('');
        void fetchWhatsappData();
      } else {
        setError(json.message || 'Failed to queue test message.');
      }
    } catch (err: any) {
      setError(err?.message || 'Network error while queueing WhatsApp test message.');
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto font-sans" data-testid="admin-whatsapp-queue-module">
      <div className="bg-[#0F294D] rounded-2xl p-6 text-white space-y-3 shadow-lg border border-slate-800">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-400 bg-emerald-950/80 px-2.5 py-1 rounded-full border border-emerald-800">
              <Shield className="w-3.5 h-3.5" />
              <span>WhatsApp Cloud API &amp; Local Outbox Queue</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black tracking-tight">
              WhatsApp Desk Telemetry &amp; Fallback Outbox
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
              Trade Heaven provides secure outbound WhatsApp queueing with instant <code className="bg-slate-800 px-1.5 py-0.5 rounded text-emerald-300">wa.me</code> fallback links. When Cloud API credentials are unset, messages queue locally with zero fake delivery claims.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void fetchWhatsappData()}
            className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer self-start sm:self-center"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Refresh Telemetry</span>
          </button>
        </div>

        {statusInfo && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            <div className="p-3.5 rounded-xl bg-white/5 border border-white/10 space-y-1">
              <div className="text-[10px] font-bold text-slate-400 uppercase">API Configuration</div>
              <div className="text-sm font-black flex items-center gap-2">
                <span className={`w-2.5 h-2.5 rounded-full ${statusInfo.configured ? 'bg-emerald-400' : 'bg-amber-400'}`} />
                <span>{statusInfo.configured ? 'Configured (Ready)' : 'Unconfigured (Fallback Mode)'}</span>
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-white/5 border border-white/10 space-y-1">
              <div className="text-[10px] font-bold text-slate-400 uppercase">Operational Mode</div>
              <div className="text-xs font-mono font-bold text-amber-300 truncate">
                {statusInfo.mode}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-white/5 border border-white/10 space-y-1">
              <div className="text-[10px] font-bold text-slate-400 uppercase">Local Outbox Queue</div>
              <div className="text-sm font-black font-mono text-white">
                {queueItems.length} Messages Queued
              </div>
            </div>
          </div>
        )}
      </div>

      {successToast && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{successToast}</span>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs font-bold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-sm">
            <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
              <Send className="w-4 h-4 text-[#0F294D]" />
              <span>Queue Test WhatsApp Message</span>
            </h3>
            <form onSubmit={handleQueueTestMessage} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Recipient WhatsApp Number / ID</label>
                <input
                  type="text"
                  value={testRecipient}
                  onChange={e => setTestRecipient(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 font-mono focus:outline-none focus:border-blue-500"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Message Body</label>
                <textarea
                  rows={4}
                  value={testMessage}
                  onChange={e => setTestMessage(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-900 focus:outline-none focus:border-blue-500"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={isSending}
                className="w-full py-2.5 rounded-xl bg-[#0F294D] hover:bg-blue-900 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-2"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{isSending ? 'Queueing...' : 'Queue Test Message'}</span>
              </button>
            </form>
          </div>
        </div>

        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-sm font-black text-slate-900">
                Outbox Telemetry &amp; Fallback Links ({queueItems.length})
              </h3>
              <span className="text-[11px] font-bold text-slate-500 font-mono">Server Stored</span>
            </div>

            {queueItems.length === 0 ? (
              <div className="text-center py-12 text-slate-400 text-xs font-medium">
                No outbound WhatsApp messages currently queued in outbox.
              </div>
            ) : (
              <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
                {queueItems.map((item) => (
                  <div key={item.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="font-mono text-slate-900">{item.recipient}</span>
                      <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-mono">
                        {item.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 bg-white p-2.5 rounded-lg border border-slate-200 leading-relaxed">
                      {item.message}
                    </p>
                    <div className="flex items-center justify-between text-[11px] pt-1">
                      <span className="text-slate-400 font-mono">{new Date(item.createdAt).toLocaleString()}</span>
                      {item.fallbackUrl && (
                        <a
                          href={item.fallbackUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-bold text-blue-700 hover:text-blue-800 underline"
                        >
                          <span>Open wa.me Link</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
