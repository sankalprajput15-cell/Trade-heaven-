import React, { useEffect, useState } from 'react';
import {
  Gift,
  Mail,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Send,
  ShieldCheck,
  Users,
  Video,
  Image as ImageIcon,
  X
} from 'lucide-react';
import type { AuthUser } from '../../types';
import {
  buyerRadarService,
  type ChristmasCampaignResponse
} from '../../services/buyerRadarService';

interface ChristmasGiftEmailTabProps {
  currentUser?: AuthUser | null;
  onToast: (type: 'success' | 'error' | 'info' | 'warning', message: string) => void;
}

export const ChristmasGiftEmailTab: React.FC<ChristmasGiftEmailTabProps> = ({
  currentUser,
  onToast
}) => {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<ChristmasCampaignResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [adminEmail, setAdminEmail] = useState(currentUser?.email || 'sankalprajput15@gmail.com');
  const [subject, setSubject] = useState('');
  const [headline, setHeadline] = useState('');
  const [introText, setIntroText] = useState('');
  const [offerCodeText, setOfferCodeText] = useState('');
  const [audience, setAudience] = useState<'ALL' | 'PAID' | 'FREE'>('ALL');

  const [sendingPreview, setSendingPreview] = useState(false);
  const [sendingBroadcast, setSendingBroadcast] = useState(false);
  const [showApproveModal, setShowApproveModal] = useState(false);
  const [confirmCheck, setConfirmCheck] = useState(false);

  const loadCampaign = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await buyerRadarService.getChristmasCampaign(currentUser);
      setData(res);
      setSubject(res.campaign.subject);
      setHeadline(res.campaign.headline);
      setIntroText(res.campaign.introText);
      setOfferCodeText(res.campaign.offerCodeText);
    } catch (err: any) {
      setError(err?.message || 'Failed to load Christmas Gift campaign.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadCampaign();
  }, [currentUser?.email]);

  const handleSendAdminPreview = async () => {
    if (!adminEmail.trim() || !adminEmail.includes('@')) {
      onToast('warning', 'Enter a valid Admin email address first.');
      return;
    }
    setSendingPreview(true);
    setError(null);
    try {
      const res = await buyerRadarService.sendChristmasPreviewToAdmin(
        { adminEmail: adminEmail.trim(), subject, headline, introText, offerCodeText },
        currentUser
      );
      setData((prev) =>
        prev ? { ...prev, campaign: res.campaign, previewHtml: res.previewHtml } : prev
      );
      onToast(res.success ? 'success' : 'error', res.message);
    } catch (err: any) {
      setError(err?.message || 'Failed to send preview email to Admin.');
      onToast('error', err?.message || 'Failed to send preview email.');
    } finally {
      setSendingPreview(false);
    }
  };

  const handleApproveAndBroadcast = async () => {
    if (!confirmCheck) {
      onToast('warning', 'Tick the approval box first to confirm client broadcast.');
      return;
    }
    setSendingBroadcast(true);
    setError(null);
    try {
      const res = await buyerRadarService.approveAndSendChristmasCampaign(
        {
          adminConfirmed: true,
          audience,
          subject,
          headline,
          introText,
          offerCodeText
        },
        currentUser
      );
      setData((prev) => (prev ? { ...prev, campaign: res.campaign } : prev));
      setShowApproveModal(false);
      setConfirmCheck(false);
      onToast('success', res.message);
    } catch (err: any) {
      setError(err?.message || 'Broadcast failed.');
      onToast('error', err?.message || 'Broadcast failed.');
    } finally {
      setSendingBroadcast(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-10 flex items-center justify-center gap-2 text-sm text-slate-600">
        <Loader2 className="w-5 h-5 animate-spin text-[#EA580C]" />
        Loading Christmas Gift Email campaign…
      </div>
    );
  }

  const counts = data?.audienceCounts || { paid: 0, free: 0, all: 0 };
  const targetCount = audience === 'PAID' ? counts.paid : audience === 'FREE' ? counts.free : counts.all;
  const previewSent = Boolean(data?.campaign?.previewSentAt);

  return (
    <div className="space-y-5">
      {/* Festive Header */}
      <div className="bg-gradient-to-r from-[#092420] via-[#0f3530] to-[#092420] border-2 border-[#d4af37]/70 rounded-2xl p-5 text-white flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-[#f3d27a] text-xs font-extrabold uppercase tracking-wider">
            <Gift className="w-4 h-4" />
            Admin Approval Required — Christmas Gift Broadcast
          </div>
          <h3 className="text-xl font-extrabold">
            Send New Radar Features &amp; 10% OFF Christmas Sale to Paid &amp; Free Clients
          </h3>
          <p className="text-xs sm:text-sm text-emerald-100 max-w-2xl">
            Step 1 sends the full festive HTML email (explaining Buyer/Supplier Radar + Deep Search + Workspace Sync + your uploaded Christmas Sale poster) to <strong>Admin first</strong>. No client receives an email until you explicitly approve Step 2.
          </p>
        </div>

        <div className="shrink-0 bg-white/10 border border-[#f3d27a]/40 rounded-xl px-4 py-3 text-xs space-y-1">
          <div className="font-bold text-[#f3d27a] flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4" /> Status: {data?.campaign.status.replace(/_/g, ' ')}
          </div>
          {previewSent ? (
            <p className="text-emerald-200">
              Preview sent to {data?.campaign.previewSentTo}
            </p>
          ) : (
            <p className="text-amber-200">Waiting for Admin preview email</p>
          )}
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-3.5 text-xs text-red-800 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Audience Counts */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[
          { key: 'ALL' as const, label: 'All Clients (Paid + Free)', count: counts.all, sub: 'Deduplicated valid emails' },
          { key: 'PAID' as const, label: 'Paid Clients Only', count: counts.paid, sub: 'VIP / Gold / Basic / Pro' },
          { key: 'FREE' as const, label: 'Free Clients Only', count: counts.free, sub: 'Free & listed partners' }
        ].map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setAudience(item.key)}
            className={`text-left rounded-2xl border p-4 transition-all cursor-pointer ${
              audience === item.key
                ? 'border-[#092420] bg-emerald-50/70 ring-2 ring-[#092420]/15'
                : 'border-slate-200 bg-white hover:border-slate-300'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#0F294D]">{item.label}</span>
              <Users className="w-4 h-4 text-[#092420]" />
            </div>
            <p className="text-2xl font-extrabold text-[#092420] mt-1">{item.count}</p>
            <p className="text-[11px] text-slate-500">{item.sub}</p>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left: Controls + Attached Poster & Video */}
        <div className="xl:col-span-5 space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
            <h4 className="text-sm font-extrabold text-[#0F294D]">Campaign Copy &amp; Approval Controls</h4>

            <div>
              <label className="text-xs font-bold text-[#0F294D] block mb-1">Admin Preview Email (Step 1)</label>
              <input
                type="email"
                value={adminEmail}
                onChange={(e) => setAdminEmail(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-[#0F294D] block mb-1">Email Subject</label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-[#0F294D] block mb-1">Headline</label>
              <input
                type="text"
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-[#0F294D] block mb-1">Christmas Sale Ribbon Text</label>
              <input
                type="text"
                value={offerCodeText}
                onChange={(e) => setOfferCodeText(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-[#0F294D] block mb-1">Intro Message</label>
              <textarea
                rows={4}
                value={introText}
                onChange={(e) => setIntroText(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
            </div>

            <div className="pt-2 space-y-2.5">
              <button
                type="button"
                disabled={sendingPreview}
                onClick={handleSendAdminPreview}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F294D] hover:bg-[#1a3d6d] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {sendingPreview ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />}
                1. Send Preview Email to Admin First
              </button>

              <button
                type="button"
                disabled={!previewSent || targetCount === 0 || sendingBroadcast}
                onClick={() => {
                  setConfirmCheck(false);
                  setShowApproveModal(true);
                }}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#EA580C] hover:bg-orange-700 text-white text-xs font-bold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <Send className="w-4 h-4" />
                2. Approve &amp; Send to {audience === 'ALL' ? 'All' : audience} Clients ({targetCount})
              </button>

              {!previewSent && (
                <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                  Client broadcast stays locked until Step 1 (Admin Preview) is delivered and reviewed.
                </p>
              )}
            </div>
          </div>

          {/* Attached Festive Media Preview */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
            <h4 className="text-xs font-extrabold text-[#0F294D] uppercase tracking-wide flex items-center gap-1.5">
              <ImageIcon className="w-4 h-4 text-[#EA580C]" /> Attached Christmas Poster &amp; Video
            </h4>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <img
                  src={data?.posterUrl || '/assets/campaigns/tradehaven-christmas-sale-2026.jpeg'}
                  alt="Trade Heaven Christmas Sale Poster"
                  className="w-full h-44 object-cover rounded-xl border border-slate-200"
                />
                <p className="text-[10px] text-slate-600 font-semibold text-center">Embedded Email Poster</p>
              </div>
              <div className="space-y-1">
                <video
                  src={data?.videoUrl || '/assets/campaigns/tradehaven-christmas-sale-2026.mp4'}
                  controls
                  muted
                  playsInline
                  className="w-full h-44 object-cover rounded-xl border border-slate-200 bg-black"
                />
                <p className="text-[10px] text-slate-600 font-semibold text-center flex items-center justify-center gap-1">
                  <Video className="w-3 h-3" /> Linked Festive Video
                </p>
              </div>
            </div>
          </div>

          {/* Send History */}
          {(data?.campaign.sendHistory?.length || 0) > 0 && (
            <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2">
              <h4 className="text-xs font-extrabold text-[#0F294D]">Dispatch History</h4>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {data!.campaign.sendHistory.map((h, i) => (
                  <div key={i} className="text-[11px] bg-slate-50 border border-slate-200 rounded-lg p-2">
                    <div className="flex justify-between font-bold text-[#0F294D]">
                      <span>{h.kind === 'ADMIN_PREVIEW' ? 'Admin Preview' : 'Client Broadcast'}</span>
                      <span>{h.successCount}/{h.totalAttempted} sent</span>
                    </div>
                    <p className="text-slate-600">{h.audience} • {new Date(h.sentAt).toLocaleString()}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right: Live HTML Email Preview */}
        <div className="xl:col-span-7 bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <span className="text-xs font-extrabold text-[#0F294D]">Live Email Preview (Exact Client Template)</span>
            <span className="text-[11px] font-semibold text-emerald-700 flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" /> Responsive HTML + Poster
            </span>
          </div>
          <iframe
            title="Christmas Gift Email Preview"
            sandbox=""
            srcDoc={(data?.previewHtml || '').replace(
              /https?:\/\/[^"'\s>]+\/assets\/campaigns\/tradehaven-christmas-sale-2026\.jpeg/gi,
              `${typeof window !== 'undefined' ? window.location.origin : ''}${
                data?.posterUrl || '/assets/campaigns/tradehaven-christmas-sale-2026.jpeg'
              }`
            )}
            className="w-full h-[680px] border-0 bg-[#071b18]"
          />
        </div>
      </div>

      {/* Explicit Broadcast Approval Modal */}
      {showApproveModal && (
        <div className="fixed inset-0 z-[1100] bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 bg-[#092420] text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Gift className="w-5 h-5 text-[#f3d27a]" />
                <h4 className="font-bold text-sm">Final Admin Approval to Email Clients</h4>
              </div>
              <button
                type="button"
                onClick={() => setShowApproveModal(false)}
                className="text-white/80 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs text-slate-700">
              <p>
                You are about to send the <strong>Christmas Gift + 10% OFF Christmas Sale</strong> email to{' '}
                <strong className="text-[#092420]">{targetCount}</strong> real{' '}
                <strong>{audience === 'ALL' ? 'Paid & Free' : audience}</strong> Trade Heaven client{targetCount === 1 ? '' : 's'}.
              </p>
              <label className="flex items-start gap-2.5 bg-amber-50 border border-amber-200 rounded-xl p-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={confirmCheck}
                  onChange={(e) => setConfirmCheck(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-[#EA580C]"
                />
                <span className="font-semibold text-amber-950">
                  I reviewed the Admin preview email and approve sending this festive announcement to the selected clients.
                </span>
              </label>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowApproveModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!confirmCheck || sendingBroadcast}
                  onClick={handleApproveAndBroadcast}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#EA580C] hover:bg-orange-700 text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  {sendingBroadcast ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                  Approve &amp; Send Now
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
