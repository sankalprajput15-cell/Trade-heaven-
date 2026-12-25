import { workspaceFetch } from './googleWorkspaceAuth';
import type { BuyerRadarLead } from './buyerRadarService';

const SHEET_HEADERS = [
  'Lead ID',
  'Source',
  'Company Name',
  'Requirement / Title',
  'Product',
  'Country',
  'Status',
  'Website',
  'Google Maps Place ID',
  'Source Link',
  'Notes',
  'Synced At'
];

export interface SheetExportResult {
  spreadsheetId: string;
  spreadsheetUrl: string;
  sheetTitle: string;
  appendedCount: number;
  skippedDuplicates: number;
}

function escapeA1SheetName(title: string): string {
  return `'${title.replace(/'/g, "''")}'`;
}

export function extractSpreadsheetIdFromInput(input: string): string {
  const trimmed = String(input || '').trim();
  if (!trimmed) return '';
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match && match[1]) return match[1];
  return trimmed;
}

export async function createTradeHeavenBuyerSpreadsheet(title?: string): Promise<{
  spreadsheetId: string;
  spreadsheetUrl: string;
  sheetTitle: string;
}> {
  const cleanTitle = title?.trim() || `Trade Heaven Buyer Leads CRM (${new Date().toISOString().slice(0, 10)})`;
  const created = await workspaceFetch<any>('https://sheets.googleapis.com/v4/spreadsheets', {
    method: 'POST',
    body: JSON.stringify({
      properties: { title: cleanTitle },
      sheets: [
        {
          properties: {
            title: 'Buyer Leads',
            gridProperties: { frozenRowCount: 1 }
          }
        }
      ]
    })
  });

  const spreadsheetId = String(created.spreadsheetId);
  const spreadsheetUrl = String(created.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`);
  const sheetTitle = String(created.sheets?.[0]?.properties?.title || 'Buyer Leads');

  await workspaceFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(`${escapeA1SheetName(sheetTitle)}!A1:L1`)}?valueInputOption=RAW`,
    {
      method: 'PUT',
      body: JSON.stringify({ values: [SHEET_HEADERS] })
    }
  );

  return { spreadsheetId, spreadsheetUrl, sheetTitle };
}

export async function fetchFirstSheetTabMeta(spreadsheetId: string): Promise<{
  spreadsheetId: string;
  title: string;
  firstSheetTitle: string;
  spreadsheetUrl: string;
}> {
  const meta = await workspaceFetch<any>(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}?fields=spreadsheetId,spreadsheetUrl,properties.title,sheets.properties.title`
  );
  const firstSheetTitle = String(meta?.sheets?.[0]?.properties?.title || '');
  if (!firstSheetTitle) {
    throw new Error('Could not find any sheet tab inside the selected Google Spreadsheet.');
  }
  return {
    spreadsheetId: String(meta.spreadsheetId || spreadsheetId),
    title: String(meta.properties?.title || 'Buyer Leads'),
    firstSheetTitle,
    spreadsheetUrl: String(meta.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`)
  };
}

export async function exportLeadsToGoogleSheet(
  leads: BuyerRadarLead[],
  existingSpreadsheetInput?: string
): Promise<SheetExportResult> {
  if (!leads || leads.length === 0) {
    throw new Error('Select at least one buyer lead to export.');
  }

  let spreadsheetId = extractSpreadsheetIdFromInput(existingSpreadsheetInput || '');
  let spreadsheetUrl = '';
  let sheetTitle = '';

  if (spreadsheetId) {
    // Always fetch actual tab title — never hardcode "Sheet1"
    const meta = await fetchFirstSheetTabMeta(spreadsheetId);
    spreadsheetId = meta.spreadsheetId;
    spreadsheetUrl = meta.spreadsheetUrl;
    sheetTitle = meta.firstSheetTitle;
  } else {
    const created = await createTradeHeavenBuyerSpreadsheet();
    spreadsheetId = created.spreadsheetId;
    spreadsheetUrl = created.spreadsheetUrl;
    sheetTitle = created.sheetTitle;
  }

  // Check existing Lead IDs in column A for duplicate prevention
  const existingData = await workspaceFetch<any>(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(`${escapeA1SheetName(sheetTitle)}!A:A`)}`
  );
  const existingIds = new Set<string>(
    (Array.isArray(existingData?.values) ? existingData.values : [])
      .map((row: any[]) => String(row?.[0] || '').trim())
      .filter(Boolean)
  );

  // If sheet is completely empty, write header row first
  if (existingIds.size === 0) {
    await workspaceFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(`${escapeA1SheetName(sheetTitle)}!A1:L1`)}?valueInputOption=RAW`,
      {
        method: 'PUT',
        body: JSON.stringify({ values: [SHEET_HEADERS] })
      }
    );
  }

  const nowIso = new Date().toISOString();
  const rowsToAppend: string[][] = [];
  let skippedDuplicates = 0;

  for (const lead of leads) {
    if (existingIds.has(lead.id)) {
      skippedDuplicates += 1;
      continue;
    }
    rowsToAppend.push([
      lead.id,
      lead.sourceMode === 'MAPS_REF' ? 'Google Maps Ref' : 'Trade Heaven Web Tender',
      lead.companyName || '',
      lead.title || '',
      lead.productQuery || '',
      lead.country || '',
      lead.status || '',
      lead.website || '',
      lead.placeId || '',
      lead.sourceCitations?.[0]?.url || lead.googleMapsUri || '',
      lead.notes || '',
      nowIso
    ]);
  }

  if (rowsToAppend.length > 0) {
    await workspaceFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(`${escapeA1SheetName(sheetTitle)}!A:L`)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
      {
        method: 'POST',
        body: JSON.stringify({ values: rowsToAppend })
      }
    );
  }

  return {
    spreadsheetId,
    spreadsheetUrl,
    sheetTitle,
    appendedCount: rowsToAppend.length,
    skippedDuplicates
  };
}

function encodeBase64UrlUtf8(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function encodeMimeHeader(value: string): string {
  if (/^[\x20-\x7E]*$/.test(value)) return value;
  return `=?UTF-8?B?${btoa(unescape(encodeURIComponent(value)))}?=`;
}

export async function sendGmailBuyerPitch(input: {
  to: string;
  subject: string;
  bodyText: string;
}): Promise<{ id: string; threadId?: string }> {
  const to = input.to.trim();
  if (!to || !to.includes('@')) {
    throw new Error('Please enter a valid recipient email address.');
  }
  const safeSubject = input.subject.trim() || 'Wholesale Partnership Inquiry — Trade Heaven';
  const rfcMessage = [
    `To: ${to}`,
    `Subject: ${encodeMimeHeader(safeSubject)}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: 8bit',
    '',
    input.bodyText
  ].join('\r\n');

  const raw = encodeBase64UrlUtf8(rfcMessage);
  const sent = await workspaceFetch<any>('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    body: JSON.stringify({ raw })
  });
  return {
    id: String(sent?.id || ''),
    threadId: sent?.threadId ? String(sent.threadId) : undefined
  };
}

export async function scheduleCalendarFollowUp(input: {
  summary: string;
  description: string;
  dateTimeLocal: string;
  durationMinutes?: number;
  attendeeEmail?: string;
}): Promise<{ id: string; htmlLink: string }> {
  const startDate = new Date(input.dateTimeLocal);
  if (Number.isNaN(startDate.getTime())) {
    throw new Error('Please choose a valid follow-up date and time.');
  }
  const endDate = new Date(startDate.getTime() + (input.durationMinutes || 30) * 60_000);
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

  const eventPayload: any = {
    summary: input.summary.trim() || 'Trade Heaven Buyer Follow-Up',
    description: input.description.trim(),
    start: { dateTime: startDate.toISOString(), timeZone },
    end: { dateTime: endDate.toISOString(), timeZone },
    reminders: {
      useDefault: false,
      overrides: [
        { method: 'popup', minutes: 15 }
      ]
    }
  };
  if (input.attendeeEmail && input.attendeeEmail.includes('@')) {
    eventPayload.attendees = [{ email: input.attendeeEmail.trim() }];
  }

  const created = await workspaceFetch<any>(
    'https://www.googleapis.com/calendar/v3/calendars/primary/events',
    {
      method: 'POST',
      body: JSON.stringify(eventPayload)
    }
  );
  return {
    id: String(created?.id || ''),
    htmlLink: String(created?.htmlLink || '')
  };
}
