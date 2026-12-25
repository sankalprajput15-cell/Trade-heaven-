export type EmailDispatchType = 'AUTOMATED' | 'MANUAL';

export type EmailHistoryCategory =
  | 'ONBOARDING'
  | 'BUYER_INQUIRY'
  | 'LOGIN_ALERT'
  | 'OTP_SECURITY'
  | 'CAMPAIGN'
  | 'CUSTOM_ADMIN'
  | 'SYSTEM_ALERT';

export type MailSuiteReadStatus =
  | 'QUEUED'
  | 'SENT'
  | 'DELIVERED'
  | 'OPENED'
  | 'CLICKED'
  | 'BOUNCED'
  | 'DEFERRED';

export interface SmtpWebhookEventLog {
  id: string;
  timestamp: string;
  eventType: 'DELIVERED' | 'OPENED' | 'CLICKED' | 'BOUNCED' | 'DEFERRED' | 'DROPPED';
  source: 'SMTP_WEBHOOK' | 'PIXEL_TRACKER' | 'CLICK_REDIRECT';
  trackingId: string;
  emailId?: string;
  messageId?: string;
  recipient: string;
  companyName?: string;
  subject?: string;
  smtpResponse?: string;
  ip?: string;
  userAgent?: string;
  targetUrl?: string;
}

export interface EmailTrackingOpenEvent {
  id: string;
  timestamp: string;
  ip: string;
  userAgent: string;
  clientDevice: string;
  locationHint?: string;
  isUnique: boolean;
}

export interface EmailTrackingClickEvent {
  id: string;
  timestamp: string;
  url: string;
  label: string;
  ip: string;
  userAgent: string;
  clientDevice: string;
}

export interface MailSuiteAnalyticsSummary {
  totalSent: number;
  totalDelivered: number;
  totalOpened: number;
  unopenedCount: number;
  openRatePercent: number;
  totalOpensCount: number;
  totalClicked: number;
  clickThroughRatePercent: number;
  clickToOpenRatePercent: number;
  totalClicksCount: number;
  recentEvents: Array<{
    id: string;
    trackingId: string;
    emailId: string;
    type: 'OPEN' | 'CLICK';
    recipient: string;
    recipientName: string;
    companyName: string;
    subject: string;
    timestamp: string;
    clientDevice: string;
    ip: string;
    label?: string;
    url?: string;
  }>;
}

export interface CompanyEmailHistoryEntry {
  id: string;
  trackingId?: string;
  recipient: string;
  recipientName: string;
  companyName: string;
  companyId?: string;
  subject: string;
  dispatchType: EmailDispatchType;
  category: EmailHistoryCategory;
  sender: string;
  success: boolean;
  messageId?: string;
  dispatchedAt: string;
  enforcedDelayMs: number;
  error?: string;
  summaryText: string;
  htmlPreview?: string;
  hasHtmlPreview?: boolean;
  mailSuiteStatus?: MailSuiteReadStatus;
  opened?: boolean;
  openCount?: number;
  uniqueOpens?: number;
  firstOpenedAt?: string;
  lastOpenedAt?: string;
  clicked?: boolean;
  clickCount?: number;
  uniqueClicks?: number;
  firstClickedAt?: string;
  lastClickedAt?: string;
  openEvents?: EmailTrackingOpenEvent[];
  clickEvents?: EmailTrackingClickEvent[];
  trackingPixelUrl?: string;
  trackedCtaUrl?: string;
}

export interface SerializedDeliveryReceipt {
  recipient: string;
  success: boolean;
  deliveryMode?: 'LIVE_SMTP' | 'QUEUED_NO_SMTP_CREDENTIALS' | 'PHP_MAIL_RELAY';
  messageId?: string;
  trackingId?: string;
  trackingPixelUrl?: string;
  dispatchedAt: string;
  enforcedDelayMs: number;
  error?: string;
}

export interface CustomAdminInquiryItem {
  id?: string;
  title: string;
  productName?: string;
  buyerCompany?: string;
  buyerCountry?: string;
  quantity?: string;
  estimatedValue?: string;
  incotermPort?: string;
  paymentTerms?: string;
  urgency?: 'URGENT' | 'HIGH' | 'STANDARD' | 'LONG_TERM_CONTRACT';
}

export interface SavedPdfAttachmentItem {
  id: string;
  title: string;
  fileName: string;
  fileSizeLabel: string;
  category?: string;
  description?: string;
}

export interface CustomAdminEmailPayload {
  recipientEmail: string;
  recipientName?: string;
  decisionMakerName?: string;
  companyName?: string;
  address?: string;
  paymentMethod?: string;
  contactPhone?: string;
  subject: string;
  badgeLabel?: string;
  headline?: string;
  subheadline?: string;
  introMessage?: string;
  loginEmail?: string;
  loginPassword?: string;
  portalUrl?: string;
  includeCredentialsBox?: boolean;
  includeLoginGuide?: boolean;
  includeEscrowBadge?: boolean;
  isMembershipRenewal?: boolean;
  renewalPlanId?: string;
  renewalAmountUsd?: number;
  inquiriesTitle?: string;
  inquiries?: CustomAdminInquiryItem[];
  attachedDocuments?: SavedPdfAttachmentItem[];
  customClosingNote?: string;
  ctaText?: string;
  ctaUrl?: string;
  rawHtmlOverride?: string;
  attachments?: Array<{
    filename: string;
    path?: string;
    content?: Buffer | string;
    cid?: string;
    contentType?: string;
    contentDisposition?: 'inline' | 'attachment';
  }>;
  dispatchType?: EmailDispatchType;
  category?: EmailHistoryCategory;
  companyId?: string;
  scheduledFor?: string;
  skipLegacyInquiryRelay?: boolean;
}

export interface DeliveryQueueStatus {
  minDelayMs: number;
  queueDepth: number;
  isProcessing: boolean;
  totalProcessed: number;
  consecutiveFailures: number;
  failureThreshold: number;
  isFlagged: boolean;
  lastFailureReason: string | null;
  lastFailureAlertId: string | null;
  lastFailureAlertTriggeredAt: string | null;
  lastDispatchedAt: string | null;
  recentDeliveries: SerializedDeliveryReceipt[];
}
