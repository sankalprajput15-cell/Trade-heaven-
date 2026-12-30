import React, { useState } from 'react';
import {
  X,
  FileSpreadsheet,
  Mail,
  CalendarClock,
  Globe,
  Loader2,
  AlertTriangle,
  CheckCircle2
} from 'lucide-react';
import type { BuyerRadarLead } from '../../services/buyerRadarService';

interface SheetExportModalProps {
  leads: BuyerRadarLead[];
  crmMode?: 'GOOGLE_WORKSPACE' | 'PORTAL_CRM';
  onClose: () => void;
  onConfirm: (existingSheetUrlOrId: string) => Promise<void>;
}

export const SheetExportConfirmModal: React.FC<SheetExportModalProps> = ({
  leads,
  crmMode = 'GOOGLE_WORKSPACE',
  onClose,
  onConfirm
}) => {
  const [sheetInput, setSheetInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isPortal = crmMode === 'PORTAL_CRM';

  return (
    <div className="fixed inset-0 z-[1000] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg overflow-hidden">
        <div className="px-5 py-4 bg-[#0F294D] text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-emerald-300" />
            <h3 className="font-bold text-sm">
              {isPortal ? 'Export Buyer Leads to Excel (.xlsx)' : 'Confirm Export to Google Sheets CRM'}
            </h3>
          </div>
          <button type="button" onClick={onClose} className="text-white/80 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-700">
            {isPortal ? (
              <>
                Ready to download <strong>{leads.length}</strong> buyer lead{leads.length === 1 ? '' : 's'} as a clean duplicate-free Excel workbook (<code className="font-mono">.xlsx</code>).
              </>
            ) : (
              <>
                Ready to append <strong>{leads.length}</strong> buyer lead{leads.length === 1 ? '' : 's'} into your Google Sheet. Existing Lead IDs in Column A are skipped automatically to prevent duplicates.
              </>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#0F294D] block">
              Existing Spreadsheet URL or ID (optional)
            </label>
            <input
              type="text"
              value={sheetInput}
              onChange={(e) => setSheetInput(e.target.value)}
              placeholder="Leave blank to create a new Trade Heaven Buyer Leads sheet"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#EA580C]/30 focus:border-[#EA580C]"
            />
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-xs text-red-700 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={async () => {
                setSubmitting(true);
                setError(null);
                try {
                  await onConfirm(sheetInput.trim());
                } catch (err: any) {
                  setError(err?.message || 'Failed to export to Google Sheets.');
                } finally {
                  setSubmitting(false);
                }
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
            >
              {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
              Confirm & Export Rows
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface GmailPitchModalProps {
  lead: BuyerRadarLead;
  crmMode?: 'GOOGLE_WORKSPACE' | 'PORTAL_CRM';
  onClose: () => void;
  onConfirm: (payload: { to: string; subject: string; bodyText: string }) => Promise<void>;
}

export const GmailPitchConfirmModal: React.FC<GmailPitchModalProps> = ({
  lead,
  crmMode = 'GOOGLE_WORKSPACE',
  onClose,
  onConfirm
}) => {
  const isPortal = crmMode === 'PORTAL_CRM';
  const [to, setTo] = useState(lead.contactEmail || '');
  const [subject, setSubject] = useState(
    `Wholesale Supply Partnership: ${lead.productQuery} — Trade Heaven`
  );
  const [bodyText, setBodyText] = useState(
    [
      `Hello ${lead.companyName} Team,`,
      '',
      `We noticed your sourcing focus on ${lead.productQuery} (${lead.country}) and would like to connect you with verified manufacturers and wholesale exporters on Trade Heaven.`,
      '',
      `We support direct factory pricing, trade assurance verification, and flexible FOB/CIF shipping terms for bulk orders.`,
      '',
      `Explore verified suppliers on Trade Heaven: https://tradeheaven.net/`,
      '',
      `Best regards,`,
      `Trade Heaven Buyer Relations Desk`,
      `https://tradeheaven.net`
    ].join('\n')
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="fixed inset-0 z-[1000] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-xl overflow-hidden">
        <div className="px-5 py-4 bg-[#0F294D] text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Mail className="w-5 h-5 text-orange-300" />
            <h3 className="font-bold text-sm">
              {isPortal ? 'Send Buyer Pitch via Portal Outreach Desk' : 'Confirm & Send Buyer Pitch via Gmail'}
            </h3>
          </div>
          <button type="button" onClick={onClose} className="text-white/80 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3">
          <div className="text-xs text-slate-600 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
            {isPortal
              ? 'This message will be dispatched/queued through Trade Heaven Portal Outreach Desk and logged in your CRM.'
              : 'This email will be sent directly from your connected Google account to the recipient below.'}
          </div>

          <div>
            <label className="text-xs font-bold text-[#0F294D] block mb-1">Recipient Email *</label>
            <input
              type="email"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              placeholder="procurement@buyer-company.com"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-800"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-[#0F294D] block mb-1">Subject</label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-800"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-[#0F294D] block mb-1">Message Body</label>
            <textarea
              rows={8}
              value={bodyText}
              onChange={(e) => setBodyText(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-800 font-sans"
            />
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-xs text-red-700 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={async () => {
                setSubmitting(true);
                setError(null);
                try {
                  await onConfirm({ to, subject, bodyText });
                } catch (err: any) {
                  setError(err?.message || 'Failed to send email via Gmail.');
                } finally {
                  setSubmitting(false);
                }
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#EA580C] hover:bg-orange-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
            >
              {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Mail className="w-3.5 h-3.5" />}
              Confirm & Send Email
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface CalendarFollowUpModalProps {
  lead: BuyerRadarLead;
  crmMode?: 'GOOGLE_WORKSPACE' | 'PORTAL_CRM';
  onClose: () => void;
  onConfirm: (payload: {
    summary: string;
    description: string;
    dateTimeLocal: string;
    durationMinutes: number;
    attendeeEmail?: string;
  }) => Promise<void>;
}

function getDefaultFollowUpDateTime(): string {
  const d = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
  d.setHours(10, 0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const CalendarFollowUpConfirmModal: React.FC<CalendarFollowUpModalProps> = ({
  lead,
  crmMode = 'GOOGLE_WORKSPACE',
  onClose,
  onConfirm
}) => {
  const isPortal = crmMode === 'PORTAL_CRM';
  const [summary, setSummary] = useState(`Follow-Up: ${lead.companyName} (${lead.productQuery})`);
  const [dateTimeLocal, setDateTimeLocal] = useState(getDefaultFollowUpDateTime());
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [attendeeEmail, setAttendeeEmail] = useState(lead.contactEmail || '');
  const [description, setDescription] = useState(
    `Trade Heaven Buyer Radar follow-up for ${lead.companyName} (${lead.country}).\nProduct: ${lead.productQuery}\nNotes: ${lead.notes || 'Send verified quote options.'}`
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="fixed inset-0 z-[1000] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg overflow-hidden">
        <div className="px-5 py-4 bg-[#0F294D] text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CalendarClock className="w-5 h-5 text-sky-300" />
            <h3 className="font-bold text-sm">
              {isPortal ? 'Download Calendar Follow-Up (.ics)' : 'Confirm Google Calendar Follow-Up'}
            </h3>
          </div>
          <button type="button" onClick={onClose} className="text-white/80 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3">
          <div>
            <label className="text-xs font-bold text-[#0F294D] block mb-1">Event Title</label>
            <input
              type="text"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-800"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-[#0F294D] block mb-1">Date & Time</label>
              <input
                type="datetime-local"
                value={dateTimeLocal}
                onChange={(e) => setDateTimeLocal(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-800"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-[#0F294D] block mb-1">Duration (mins)</label>
              <select
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-800"
              >
                <option value={15}>15 minutes</option>
                <option value={30}>30 minutes</option>
                <option value={60}>60 minutes</option>
              </select>
            </div>
          </div>
          <div>
            <label className="text-xs font-bold text-[#0F294D] block mb-1">Buyer Email Invite (optional)</label>
            <input
              type="email"
              value={attendeeEmail}
              onChange={(e) => setAttendeeEmail(e.target.value)}
              placeholder="Leave blank for a private reminder"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-800"
            />
          </div>
          <div>
            <label className="text-xs font-bold text-[#0F294D] block mb-1">Notes</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-800"
            />
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-xs text-red-700 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={async () => {
                setSubmitting(true);
                setError(null);
                try {
                  await onConfirm({
                    summary,
                    description,
                    dateTimeLocal,
                    durationMinutes,
                    attendeeEmail: attendeeEmail.trim() || undefined
                  });
                } catch (err: any) {
                  setError(err?.message || 'Failed to schedule Calendar event.');
                } finally {
                  setSubmitting(false);
                }
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F294D] hover:bg-[#1a3d6d] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
            >
              {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CalendarClock className="w-3.5 h-3.5" />}
              Confirm & Add Event
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface PublishSeoModalProps {
  lead: BuyerRadarLead;
  onClose: () => void;
  onConfirm: (payload: { title: string; summary: string }) => Promise<void>;
}

export const PublishSeoConfirmModal: React.FC<PublishSeoModalProps> = ({
  lead,
  onClose,
  onConfirm
}) => {
  const [title, setTitle] = useState(lead.title);
  const [summary, setSummary] = useState(
    lead.summary || `Verified wholesale buying requirement for ${lead.productQuery} in ${lead.country}.`
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="fixed inset-0 z-[1000] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg overflow-hidden">
        <div className="px-5 py-4 bg-[#0F294D] text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Globe className="w-5 h-5 text-orange-300" />
            <h3 className="font-bold text-sm">Publish Verified Tender to Trade Heaven</h3>
          </div>
          <button type="button" onClick={onClose} className="text-white/80 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3">
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 text-xs text-[#0F294D]">
            Publishes this verified web sourcing requirement under <strong>tradeheaven.net</strong> Buy Leads and refreshes <strong>sitemap.xml</strong> automatically with source attribution.
          </div>

          <div>
            <label className="text-xs font-bold text-[#0F294D] block mb-1">Public Requirement Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-800"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-[#0F294D] block mb-1">Public Summary</label>
            <textarea
              rows={4}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-800"
            />
          </div>

          {lead.sourceCitations?.[0]?.url && (
            <p className="text-[11px] text-slate-600">
              Source attribution attached:{' '}
              <a
                href={lead.sourceCitations[0].url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-700 hover:underline break-all"
              >
                {lead.sourceCitations[0].url}
              </a>
            </p>
          )}

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-xs text-red-700 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={async () => {
                setSubmitting(true);
                setError(null);
                try {
                  await onConfirm({ title, summary });
                } catch (err: any) {
                  setError(err?.message || 'Failed to publish tender.');
                } finally {
                  setSubmitting(false);
                }
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#EA580C] hover:bg-orange-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
            >
              {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Globe className="w-3.5 h-3.5" />}
              Confirm & Publish Live
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
