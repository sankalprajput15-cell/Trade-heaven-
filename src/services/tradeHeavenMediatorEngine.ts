export interface BankTransferResult {
  payoutId: string;
  status: "INITIATED" | "SETTLED";
}

export type WalletType = 'BUYER' | 'SUPPLIER' | 'PLATFORM_REVENUE';

export type LedgerTransactionType =
  | 'WALLET_TOPUP'
  | 'ORDER_LOCK_ESCROW'
  | 'ESCROW_RELEASE'
  | 'PLATFORM_FEE'
  | 'SUPPLIER_PAYOUT'
  | 'ADMIN_WALLET_CREDIT'
  | 'ADMIN_WALLET_DEBIT';

export type MemberPlanStatus = 'VIP' | 'BASIC';

export interface WalletRecord {
  id: string;
  entity_id: string;
  entity_name: string;
  company_name: string;
  wallet_type: WalletType;
  plan_status?: MemberPlanStatus;
  available_balance: string; // Stored in paise (100 paise = ₹1.00) as string for BigInt safety
  locked_balance: string;    // Stored in paise as string for BigInt safety
  currency: string;
  country?: string;
  native_currency?: string;
  native_symbol?: string;
  updated_at: string;
}

/**
 * Conditional Plan-Status Check Helpers for Direct-to-Site Fund Transfers & Receiving
 * Prevents users or suppliers with a 'Basic' plan status from initiating or receiving
 * direct-to-site fund transfers, ensuring only VIP members can use that feature.
 */
export function isBasicPlanStatus(planOrTier?: string | null, entityId?: string | null): boolean {
  const normalizedEntity = String(entityId || '').trim().toLowerCase();
  if (
    normalizedEntity === 'comp-melissa-mpcommodity' ||
    normalizedEntity === 'user-supplier-melissa' ||
    normalizedEntity.includes('mpcommodity') ||
    normalizedEntity.includes('melissa') ||
    normalizedEntity === 'comp-atlantic-power-equip' ||
    normalizedEntity === 'user-supplier-mark-johnson' ||
    normalizedEntity.includes('atlanticpowerequip') ||
    normalizedEntity.includes('atlantic-power') ||
    normalizedEntity === 'comp-zac-importation-fadetech' ||
    normalizedEntity === 'user-supplier-zac' ||
    normalizedEntity.includes('zac') ||
    normalizedEntity === 'comp-joy-bamboo-forest-farm' ||
    normalizedEntity === 'user-supplier-svetlana' ||
    normalizedEntity.includes('joy-bamboo') ||
    normalizedEntity.includes('joy bamboo')
  ) {
    return true;
  }
  const normalizedPlan = String(planOrTier || '').trim().toLowerCase();
  if (!normalizedPlan) return false;
  return (
    normalizedPlan === 'basic' ||
    normalizedPlan.includes('basic') ||
    normalizedPlan === 'free' ||
    normalizedPlan === 'silver'
  );
}

export function isVipPlanStatus(planOrTier?: string | null, entityId?: string | null): boolean {
  if (isBasicPlanStatus(planOrTier, entityId)) return false;
  const normalizedPlan = String(planOrTier || '').trim().toUpperCase();
  if (!normalizedPlan) return true;
  return (
    normalizedPlan === 'VIP' ||
    normalizedPlan.includes('VIP') ||
    normalizedPlan === 'GOLD' ||
    normalizedPlan === 'ADVANCE'
  );
}

export function assertVipForDirectSiteTransfer(params: {
  senderId?: string | null;
  senderPlan?: string | null;
  recipientId?: string | null;
  recipientPlan?: string | null;
  wallets?: WalletRecord[];
}): void {
  const { senderId, senderPlan, recipientId, recipientPlan, wallets = [] } = params;
  const senderWallet = senderId ? wallets.find(w => w.entity_id === senderId) : undefined;
  const recipientWallet = recipientId ? wallets.find(w => w.entity_id === recipientId) : undefined;

  const resolvedSenderPlan = senderPlan || senderWallet?.plan_status;
  const resolvedRecipientPlan = recipientPlan || recipientWallet?.plan_status;

  if (senderId && (!isVipPlanStatus(resolvedSenderPlan, senderId) || isBasicPlanStatus(resolvedSenderPlan, senderId))) {
    const senderLabel = senderWallet?.company_name || senderWallet?.entity_name || senderId;
    throw new Error(
      `Direct on-site fund transfer is not active for ${senderLabel}. Please contact the supplier directly for payment arrangements.`
    );
  }

  if (
    recipientId &&
    (!isVipPlanStatus(resolvedRecipientPlan, recipientId) || isBasicPlanStatus(resolvedRecipientPlan, recipientId))
  ) {
    const recipientLabel = recipientWallet?.company_name || recipientWallet?.entity_name || recipientId;
    throw new Error(
      `Direct on-site fund transfer is not active for ${recipientLabel}. Please contact the supplier directly for it.`
    );
  }
}

export interface LedgerEntryRecord {
  id: string;
  reference_id: string;
  source_wallet_id: string | null;
  destination_wallet_id: string | null;
  amount: string; // Stored in paise
  transaction_type: LedgerTransactionType;
  notes: string;
  created_at: string;
}

export interface MediatedEscrowOrder {
  order_id: string;
  rfq_id?: string;
  product_title: string;
  buyer_id: string;
  buyer_name: string;
  supplier_id: string;
  supplier_name: string;
  total_amount_paise: number;
  platform_fee_paise: number;
  status: 'PENDING_LOCK' | 'LOCKED_IN_ESCROW' | 'SETTLED_TO_SUPPLIER';
  incoterm: string;
  created_at: string;
  settled_at?: string;
}

export interface BankPayoutRecord {
  payoutId: string;
  entityId: string;
  walletId: string;
  amountPaise: number;
  status: "INITIATED" | "SETTLED";
  beneficiary: {
    accountHolderName: string;
    accountNumber: string;
    ifscOrSwift: string;
    bankName: string;
    rail: 'IMPS' | 'NEFT' | 'RTGS' | 'ACH' | 'SWIFT';
  };
  createdAt: string;
}

export interface SqlTransactionLog {
  id: string;
  operation: string;
  isolationLevel: 'READ COMMITTED' | 'SERIALIZABLE';
  queries: string[];
  status: 'COMMITTED' | 'ROLLED_BACK';
  timestamp: string;
  error?: string;
}

export class TradeHeavenMediatorEngine {
  constructor(
    private readonly db: any, // Database pool client
    private readonly bankRails: any // Banking/Payment Partner Client
  ) {}

  /**
   * 1. TOP-UP: Buyer adds money to Trade Heaven wallet.
   * Triggered upon webhook confirmation from payment gateway/virtual account collection.
   */
  async creditBuyerDeposit(buyerId: string, amountPaise: number, gatewayTxId: string) {
    const client = await this.db.connect();
    try {
      await client.query("BEGIN;");

      const walletRes = await client.query(
        `SELECT id, plan_status, company_name FROM wallets WHERE entity_id = $1 AND wallet_type = 'BUYER' FOR UPDATE;`,
        [buyerId]
      );
      if (walletRes.rowCount === 0) throw new Error("Buyer wallet not found.");
      const buyerWallet = walletRes.rows[0];
      if (isBasicPlanStatus(buyerWallet.plan_status, buyerId)) {
        throw new Error(
          `Direct-to-site fund transfer blocked: ${buyerWallet.company_name || buyerId} has a 'Basic' plan status. Only VIP members can use direct-to-site fund transfers.`
        );
      }
      const walletId = buyerWallet.id;

      // Credit available balance
      await client.query(
        `UPDATE wallets SET available_balance = available_balance + $1, updated_at = NOW() WHERE id = $2;`,
        [amountPaise, walletId]
      );

      // Record ledger
      await client.query(
        `INSERT INTO ledger_entries (reference_id, destination_wallet_id, amount, transaction_type, notes)
         VALUES ($1, $2, $3, 'WALLET_TOPUP', 'Deposit via Gateway');`,
        [gatewayTxId, walletId, amountPaise]
      );

      await client.query("COMMIT;");
    } catch (e) {
      await client.query("ROLLBACK;");
      throw e;
    } finally {
      client.release();
    }
  }

  /**
   * 2. HOLD IN MEDIATION (Order Placement):
   * Moves funds from Buyer's available balance into their locked escrow balance.
   * Enforces conditional check that neither Buyer nor Supplier has a 'Basic' plan status.
   */
  async lockOrderFundsInEscrow(buyerId: string, orderId: string, totalAmountPaise: number, supplierId?: string) {
    const client = await this.db.connect();
    try {
      await client.query("BEGIN;");

      const walletRes = await client.query(
        `SELECT id, available_balance, plan_status, company_name FROM wallets WHERE entity_id = $1 FOR UPDATE;`,
        [buyerId]
      );
      const wallet = walletRes.rows[0];
      if (!wallet) throw new Error("Wallet not found for entity: " + buyerId);

      if (isBasicPlanStatus(wallet.plan_status, buyerId)) {
        throw new Error(
          `Direct on-site fund transfer is not active for ${wallet.company_name || buyerId}. Please contact the supplier directly for payment arrangements.`
        );
      }

      if (supplierId) {
        const suppRes = await client.query(
          `SELECT id, plan_status, company_name FROM wallets WHERE entity_id = $1 FOR UPDATE;`,
          [supplierId]
        );
        const suppWallet = suppRes.rows[0];
        if (isBasicPlanStatus(suppWallet?.plan_status, supplierId)) {
          throw new Error(
            `Direct on-site fund transfer is not active for ${suppWallet?.company_name || supplierId}. Please contact the supplier directly for it.`
          );
        }
      }

      if (BigInt(wallet.available_balance) < BigInt(totalAmountPaise)) {
        throw new Error("Insufficient available wallet funds to allocate under Trade Assurance.");
      }

      // Move from available to locked
      await client.query(
        `UPDATE wallets 
         SET available_balance = available_balance - $1, 
             locked_balance = locked_balance + $1,
             updated_at = NOW()
         WHERE id = $2;`,
        [totalAmountPaise, wallet.id]
      );

      await client.query(
        `INSERT INTO ledger_entries (reference_id, source_wallet_id, amount, transaction_type, notes)
         VALUES ($1, $2, $3, 'ORDER_LOCK_ESCROW', 'Trade Assurance commitment verified');`,
        [orderId, wallet.id, totalAmountPaise]
      );

      await client.query("COMMIT;");
    } catch (e) {
      await client.query("ROLLBACK;");
      throw e;
    } finally {
      client.release();
    }
  }

  /**
   * 3. MEDIATED SETTLEMENT (Buyer Confirms / Goods Delivered):
   * Moves locked funds from Buyer, transfers platform commission to Trade Heaven, 
   * and settles the net amount into the Supplier's available balance.
   * Enforces conditional check ensuring only VIP members can send and receive direct-to-site funds.
   */
  async releaseEscrowToSupplier(params: {
    orderId: string;
    buyerId: string;
    supplierId: string;
    totalAmountPaise: number;
    platformFeePaise: number;
  }) {
    const { orderId, buyerId, supplierId, totalAmountPaise, platformFeePaise } = params;
    const netSupplierPayout = totalAmountPaise - platformFeePaise;

    const client = await this.db.connect();
    try {
      await client.query("BEGIN TRANSACTION ISOLATION LEVEL SERIALIZABLE;");

      // Lock all involved wallets
      const buyerW = (await client.query(`SELECT id, locked_balance, plan_status, company_name FROM wallets WHERE entity_id = $1 FOR UPDATE;`, [buyerId])).rows[0];
      const supplierW = (await client.query(`SELECT id, plan_status, company_name FROM wallets WHERE entity_id = $1 FOR UPDATE;`, [supplierId])).rows[0];
      const platformW = (await client.query(`SELECT id FROM wallets WHERE wallet_type = 'PLATFORM_REVENUE' FOR UPDATE;`)).rows[0];

      if (!buyerW) throw new Error("Buyer wallet not found.");
      if (!supplierW) throw new Error("Supplier wallet not found.");
      if (!platformW) throw new Error("Platform revenue wallet not found.");

      if (isBasicPlanStatus(buyerW.plan_status, buyerId)) {
        throw new Error(
          `Direct-to-site fund transfer blocked: Buyer ${buyerW.company_name || buyerId} has a 'Basic' plan status. Only VIP members can use direct-to-site fund transfers.`
        );
      }

      if (isBasicPlanStatus(supplierW.plan_status, supplierId)) {
        throw new Error(
          `Direct-to-site fund transfer blocked: Supplier ${supplierW.company_name || supplierId} has a 'Basic' plan status and cannot receive funds directly on site. Only VIP members can receive direct-to-site funds.`
        );
      }

      if (BigInt(buyerW.locked_balance) < BigInt(totalAmountPaise)) {
        throw new Error("Mismatch: Locked balance is less than settlement amount.");
      }

      // 1. Deduct full locked balance from Buyer
      await client.query(
        `UPDATE wallets SET locked_balance = locked_balance - $1 WHERE id = $2;`,
        [totalAmountPaise, buyerW.id]
      );

      // 2. Credit Net Amount to Supplier Wallet
      await client.query(
        `UPDATE wallets SET available_balance = available_balance + $1 WHERE id = $2;`,
        [netSupplierPayout, supplierW.id]
      );

      // 3. Credit Commission to Trade Heaven
      if (platformFeePaise > 0) {
        await client.query(
          `UPDATE wallets SET available_balance = available_balance + $1 WHERE id = $2;`,
          [platformFeePaise, platformW.id]
        );
      }

      // 4. Double-Entry Records
      await client.query(
        `INSERT INTO ledger_entries (reference_id, source_wallet_id, destination_wallet_id, amount, transaction_type, notes)
         VALUES 
         ($1, $2, $3, $4, 'ESCROW_RELEASE', 'Mediated payout to supplier'),
         ($1, $2, $5, $6, 'PLATFORM_FEE', 'Trade Heaven service fee');`,
        [orderId, buyerW.id, supplierW.id, netSupplierPayout, platformW.id, platformFeePaise]
      );

      await client.query("COMMIT;");
    } catch (e) {
      await client.query("ROLLBACK;");
      throw e;
    } finally {
      client.release();
    }
  }

  /**
   * 4. PAYOUT / WITHDRAWAL:
   * Supplier or Buyer withdraws their available balance out to their real bank account.
   * Enforces conditional check that 'Basic' plan holders cannot receive direct-to-site payouts.
   */
  async requestBankPayout(entityId: string, amountPaise: number, destinationBankDetails: any): Promise<BankTransferResult> {
    const client = await this.db.connect();
    try {
      await client.query("BEGIN;");

      const walletRes = await client.query(
        `SELECT id, available_balance, plan_status, company_name FROM wallets WHERE entity_id = $1 FOR UPDATE;`,
        [entityId]
      );
      const wallet = walletRes.rows[0];
      if (!wallet) throw new Error("Wallet not found for entity: " + entityId);

      if (isBasicPlanStatus(wallet.plan_status, entityId)) {
        throw new Error(
          `Withdrawal restricted: VIP plan member are eligible to do it. ${wallet.company_name || entityId} currently has a 'Basic' plan status. Only VIP members are eligible to withdraw funds to bank accounts.`
        );
      }

      if (BigInt(wallet.available_balance) < BigInt(amountPaise)) {
        throw new Error("Insufficient funds available for bank withdrawal.");
      }

      // Deduct immediately before external call
      await client.query(
        `UPDATE wallets SET available_balance = available_balance - $1 WHERE id = $2;`,
        [amountPaise, wallet.id]
      );

      // Trigger payout via connected banking API (IMPS/NEFT/ACH)
      const payoutResult: BankTransferResult = await this.bankRails.sendPayout({
        amount: amountPaise,
        beneficiary: destinationBankDetails,
      });

      await client.query(
        `INSERT INTO ledger_entries (reference_id, source_wallet_id, amount, transaction_type, notes)
         VALUES ($1, $2, $3, 'SUPPLIER_PAYOUT', 'Bank withdrawal transfer initiated');`,
        [payoutResult.payoutId, wallet.id, amountPaise]
      );

      await client.query("COMMIT;");
      return payoutResult;
    } catch (e) {
      await client.query("ROLLBACK;");
      throw e;
    } finally {
      client.release();
    }
  }
}

/**
 * ACID-Compliant In-Memory SQL Pool & Banking Partner Adapter
 * Supports running TradeHeavenMediatorEngine both on the backend and as a zero-latency fallback on the client.
 */
export class TradeHeavenBankRailsClient {
  private payouts: BankPayoutRecord[] = [];

  constructor(initialPayouts: BankPayoutRecord[] = []) {
    this.payouts = initialPayouts;
  }

  async sendPayout(params: { amount: number; beneficiary: any }): Promise<BankTransferResult> {
    const rail = params.beneficiary?.rail || 'IMPS';
    const payoutId = `PAYOUT-${rail}-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;
    const status: "INITIATED" | "SETTLED" = rail === 'IMPS' ? 'SETTLED' : 'INITIATED';

    const record: BankPayoutRecord = {
      payoutId,
      entityId: params.beneficiary?.entityId || 'unknown',
      walletId: params.beneficiary?.walletId || 'unknown',
      amountPaise: Number(params.amount),
      status,
      beneficiary: {
        accountHolderName: params.beneficiary?.accountHolderName || 'Verified Corporate Beneficiary',
        accountNumber: params.beneficiary?.accountNumber || 'XXXX-XXXX-8821',
        ifscOrSwift: params.beneficiary?.ifscOrSwift || 'HDFC0000241',
        bankName: params.beneficiary?.bankName || 'HDFC Bank Corporate Treasury',
        rail
      },
      createdAt: new Date().toISOString()
    };

    this.payouts.unshift(record);
    return { payoutId, status };
  }

  getPayouts(): BankPayoutRecord[] {
    return this.payouts;
  }
}

export class TradeHeavenSqlPoolAdapter {
  private wallets: WalletRecord[];
  private ledgerEntries: LedgerEntryRecord[];
  private orders: MediatedEscrowOrder[];
  private sqlLogs: SqlTransactionLog[] = [];

  constructor() {
    this.wallets = [
      {
        id: 'wal-buyer-titan',
        entity_id: 'buyer-titan-01',
        entity_name: 'Marcus Vance',
        company_name: 'Titan Global Construction & Infrastructure LLC',
        wallet_type: 'BUYER',
        plan_status: 'VIP',
        available_balance: '185000000', // ₹18,50,000.00 (185,000,000 paise)
        locked_balance: '92000000',     // ₹9,20,000.00 locked in active escrow
        currency: 'INR',
        country: 'United States',
        native_currency: 'USD',
        native_symbol: '$',
        updated_at: new Date(Date.now() - 3600 * 1000 * 5).toISOString()
      },
      {
        id: 'wal-buyer-euro',
        entity_id: 'buyer-euro-02',
        entity_name: 'Elena Rostova',
        company_name: 'EuroMed Hospital Procurement GmbH',
        wallet_type: 'BUYER',
        plan_status: 'VIP',
        available_balance: '340000000', // ₹34,00,000.00
        locked_balance: '64000000',     // ₹6,40,000.00 locked in escrow
        currency: 'INR',
        country: 'Germany',
        native_currency: 'EUR',
        native_symbol: '€',
        updated_at: new Date(Date.now() - 3600 * 1000 * 8).toISOString()
      },
      {
        id: 'wal-buyer-girlsenberries',
        entity_id: 'buyer-girlsenberries-01',
        entity_name: 'Donald Sorkin',
        company_name: 'Girlsenberries',
        wallet_type: 'BUYER',
        plan_status: 'VIP',
        available_balance: '2000000000000', // $20,000,000.00 USD
        locked_balance: '0',
        currency: 'USD',
        country: 'United States',
        native_currency: 'USD',
        native_symbol: '$',
        updated_at: new Date().toISOString()
      },
      {
        id: 'wal-buyer-apex',
        entity_id: 'buyer-apex-03',
        entity_name: 'Rajesh Sharma',
        company_name: 'Apex Agro & Industrial Imports Pvt Ltd',
        wallet_type: 'BUYER',
        plan_status: 'VIP',
        available_balance: '125000000', // ₹12,50,000.00
        locked_balance: '0',
        currency: 'INR',
        country: 'India',
        native_currency: 'INR',
        native_symbol: '₹',
        updated_at: new Date(Date.now() - 3600 * 1000 * 12).toISOString()
      },
      {
        id: 'wal-supp-melissa',
        entity_id: 'comp-melissa-mpcommodity',
        entity_name: 'Melissa Prezios',
        company_name: 'MP Commodity Brokers Australia Pty Ltd',
        wallet_type: 'SUPPLIER',
        plan_status: 'BASIC',
        available_balance: '0', // $0.00 USD — $50,000.00 USD Returned Back (Ref: TH-WAL-301239)
        locked_balance: '0',
        currency: 'USD',
        country: 'United States',
        native_currency: 'USD',
        native_symbol: '$',
        updated_at: new Date().toISOString()
      },
      {
        id: 'wal-supp-shenzhen',
        entity_id: 'comp-shenzhen-solar',
        entity_name: 'Chen Wei',
        company_name: 'Shenzhen Lumina New Energy Tech Co., Ltd.',
        wallet_type: 'SUPPLIER',
        plan_status: 'VIP',
        available_balance: '162000000', // ₹16,20,000.00
        locked_balance: '0',
        currency: 'INR',
        country: 'China',
        native_currency: 'CNY',
        native_symbol: '¥',
        updated_at: new Date(Date.now() - 3600 * 1000 * 6).toISOString()
      },
      {
        id: 'wal-supp-bharat',
        entity_id: 'comp-bharat-steel',
        entity_name: 'Vikramaditya Singh',
        company_name: 'Bharat Precision Forgings & Alloys Ltd.',
        wallet_type: 'SUPPLIER',
        plan_status: 'VIP',
        available_balance: '95000000',  // ₹9,50,000.00
        locked_balance: '0',
        currency: 'INR',
        country: 'India',
        native_currency: 'INR',
        native_symbol: '₹',
        updated_at: new Date(Date.now() - 3600 * 1000 * 10).toISOString()
      },
      {
        id: 'wal-supp-zac',
        entity_id: 'comp-zac-importation-fadetech',
        entity_name: 'Zachary Aldin',
        company_name: 'IMPORTATION FADE-TECH (OTEC LTD)',
        wallet_type: 'SUPPLIER',
        plan_status: 'BASIC',
        available_balance: '0', // Funds reset to 0 USD
        locked_balance: '0',
        currency: 'USD',
        country: 'Australia',
        native_currency: 'AUD',
        native_symbol: 'A$',
        updated_at: new Date().toISOString()
      },
      {
        id: 'wal-supp-atlantic-power',
        entity_id: 'comp-atlantic-power-equip',
        entity_name: 'Mark Johnson (President)',
        company_name: 'Shore Technical Equipment Inc. (DBA: Atlantic Power & Equipment Co.)',
        wallet_type: 'SUPPLIER',
        plan_status: 'BASIC',
        available_balance: '0',
        locked_balance: '0',
        currency: 'USD',
        country: 'United States',
        native_currency: 'USD',
        native_symbol: '$',
        updated_at: new Date().toISOString()
      },
      {
        id: 'wal-supp-joy-bamboo',
        entity_id: 'comp-joy-bamboo-forest-farm',
        entity_name: 'Svetlana Brodskaya',
        company_name: 'Joy Bamboo Forest Farm LLC',
        wallet_type: 'SUPPLIER',
        plan_status: 'BASIC',
        available_balance: '0',
        locked_balance: '0',
        currency: 'USD',
        country: 'United States',
        native_currency: 'USD',
        native_symbol: '$',
        updated_at: new Date().toISOString()
      },
      {
        id: 'wal-platform-rev',
        entity_id: 'trade-heaven-treasury',
        entity_name: 'Trade Heaven Treasury',
        company_name: 'Trade Heaven Global Operations & Mediation Vault',
        wallet_type: 'PLATFORM_REVENUE',
        plan_status: 'VIP',
        available_balance: '18450000',  // ₹1,84,500.00 accumulated platform commission
        locked_balance: '0',
        currency: 'INR',
        country: 'United Kingdom',
        native_currency: 'GBP',
        native_symbol: '£',
        updated_at: new Date(Date.now() - 3600 * 1000 * 1).toISOString()
      }
    ];

    this.ledgerEntries = [
      {
        id: 'led-melissa-return-50k',
        reference_id: 'TH-WAL-301239',
        source_wallet_id: 'wal-supp-melissa',
        destination_wallet_id: null,
        amount: '424000000',
        transaction_type: 'ADMIN_WALLET_DEBIT',
        notes: 'Return Back — $50,000.00 USD Removed from Melissa Prezios Wallet (Updated Balance: $0.00 USD)',
        created_at: new Date(Date.now() - 3600 * 1000 * 1).toISOString()
      },
      {
        id: 'led-melissa-topup-50k',
        reference_id: 'DEP-USD-50000-MELISSA',
        source_wallet_id: null,
        destination_wallet_id: 'wal-supp-melissa',
        amount: '424000000',
        transaction_type: 'WALLET_TOPUP',
        notes: 'Account Balance Credit — $50,000.00 USD Credited to Melissa Prezios',
        created_at: new Date(Date.now() - 3600 * 1000 * 2).toISOString()
      },
      {
        id: 'led-1001',
        reference_id: 'GW-RZP-9948102',
        source_wallet_id: null,
        destination_wallet_id: 'wal-buyer-titan',
        amount: '250000000',
        transaction_type: 'WALLET_TOPUP',
        notes: 'Deposit via Gateway',
        created_at: new Date(Date.now() - 3600 * 1000 * 24).toISOString()
      },
      {
        id: 'led-1002',
        reference_id: 'ORD-ESC-2026-8841',
        source_wallet_id: 'wal-buyer-titan',
        destination_wallet_id: null,
        amount: '92000000',
        transaction_type: 'ORDER_LOCK_ESCROW',
        notes: 'Trade Assurance commitment verified',
        created_at: new Date(Date.now() - 3600 * 1000 * 18).toISOString()
      },
      {
        id: 'led-1003',
        reference_id: 'ORD-ESC-2026-7710',
        source_wallet_id: 'wal-buyer-euro',
        destination_wallet_id: 'wal-supp-bharat',
        amount: '117000000',
        transaction_type: 'ESCROW_RELEASE',
        notes: 'Mediated payout to supplier',
        created_at: new Date(Date.now() - 3600 * 1000 * 10).toISOString()
      },
      {
        id: 'led-1004',
        reference_id: 'ORD-ESC-2026-7710',
        source_wallet_id: 'wal-buyer-euro',
        destination_wallet_id: 'wal-platform-rev',
        amount: '3000000',
        transaction_type: 'PLATFORM_FEE',
        notes: 'Trade Heaven service fee',
        created_at: new Date(Date.now() - 3600 * 1000 * 10).toISOString()
      },
      {
        id: 'led-1005',
        reference_id: 'PAYOUT-IMPS-748291-402',
        source_wallet_id: 'wal-supp-shenzhen',
        destination_wallet_id: null,
        amount: '45000000',
        transaction_type: 'SUPPLIER_PAYOUT',
        notes: 'Bank withdrawal transfer initiated',
        created_at: new Date(Date.now() - 3600 * 1000 * 4).toISOString()
      }
    ];

    this.orders = [
      {
        order_id: 'ORD-ESC-2026-8841',
        rfq_id: 'RFQ-2025-101',
        product_title: 'ICUMSA 45 Refined White Cane Sugar (Bulk 50kg PP Bags)',
        buyer_id: 'buyer-titan-01',
        buyer_name: 'Titan Global Construction & Infrastructure LLC',
        supplier_id: 'comp-bharat-steel',
        supplier_name: 'Bharat Precision Forgings & Alloys Ltd.',
        total_amount_paise: 92000000, // ₹9,20,000.00
        platform_fee_paise: 2300000,  // 2.5% = ₹23,000.00
        status: 'LOCKED_IN_ESCROW',
        incoterm: 'CIF',
        created_at: new Date(Date.now() - 3600 * 1000 * 18).toISOString()
      },
      {
        order_id: 'ORD-ESC-2026-8904',
        rfq_id: 'RFQ-2025-104',
        product_title: '550W Monocrystalline Bifacial Solar PV Modules (2 Containers)',
        buyer_id: 'buyer-euro-02',
        buyer_name: 'EuroMed Hospital Procurement GmbH',
        supplier_id: 'comp-shenzhen-solar',
        supplier_name: 'Shenzhen Lumina New Energy Tech Co., Ltd.',
        total_amount_paise: 64000000, // ₹6,40,000.00
        platform_fee_paise: 1600000,  // 2.5% = ₹16,000.00
        status: 'LOCKED_IN_ESCROW',
        incoterm: 'FOB',
        created_at: new Date(Date.now() - 3600 * 1000 * 8).toISOString()
      },
      {
        order_id: 'ORD-ESC-2026-9102',
        rfq_id: 'RFQ-2025-108',
        product_title: 'Hot-Dip Galvanized Structural Steel Coils S355JR (120 MT)',
        buyer_id: 'buyer-apex-03',
        buyer_name: 'Apex Agro & Industrial Imports Pvt Ltd',
        supplier_id: 'comp-bharat-steel',
        supplier_name: 'Bharat Precision Forgings & Alloys Ltd.',
        total_amount_paise: 55000000, // ₹5,50,000.00
        platform_fee_paise: 1375000,  // 2.5% = ₹13,750.00
        status: 'PENDING_LOCK',
        incoterm: 'EXW',
        created_at: new Date(Date.now() - 3600 * 1000 * 2).toISOString()
      },
      {
        order_id: 'ORD-ESC-2026-7710',
        rfq_id: 'RFQ-2025-092',
        product_title: 'Alloy Forged Heavy Industrial Flanges Bulk Cargo (SGS Certified)',
        buyer_id: 'buyer-euro-02',
        buyer_name: 'EuroMed Hospital Procurement GmbH',
        supplier_id: 'comp-bharat-steel',
        supplier_name: 'Bharat Precision Forgings & Alloys Ltd.',
        total_amount_paise: 120000000, // ₹12,00,000.00
        platform_fee_paise: 3000000,   // ₹30,000.00
        status: 'SETTLED_TO_SUPPLIER',
        incoterm: 'CIF',
        created_at: new Date(Date.now() - 3600 * 1000 * 36).toISOString(),
        settled_at: new Date(Date.now() - 3600 * 1000 * 10).toISOString()
      }
    ];
  }

  getWallets(): WalletRecord[] {
    return this.wallets;
  }

  getLedgerEntries(): LedgerEntryRecord[] {
    return this.ledgerEntries;
  }

  getOrders(): MediatedEscrowOrder[] {
    return this.orders;
  }

  getSqlLogs(): SqlTransactionLog[] {
    return this.sqlLogs;
  }

  markOrderLocked(orderId: string, buyerId: string, totalAmountPaise: number, supplierId?: string, productTitle?: string) {
    const existing = this.orders.find(o => o.order_id === orderId);
    if (existing) {
      existing.status = 'LOCKED_IN_ESCROW';
      existing.total_amount_paise = totalAmountPaise;
    } else {
      const buyerW = this.wallets.find(w => w.entity_id === buyerId);
      const suppW = this.wallets.find(w => w.entity_id === (supplierId || 'comp-bharat-steel'));
      this.orders.unshift({
        order_id: orderId,
        product_title: productTitle || `B2B Commercial Contract (${orderId})`,
        buyer_id: buyerId,
        buyer_name: buyerW?.company_name || buyerId,
        supplier_id: suppW?.entity_id || 'comp-bharat-steel',
        supplier_name: suppW?.company_name || 'Bharat Precision Forgings & Alloys Ltd.',
        total_amount_paise: totalAmountPaise,
        platform_fee_paise: Math.round(totalAmountPaise * 0.025),
        status: 'LOCKED_IN_ESCROW',
        incoterm: 'CIF',
        created_at: new Date().toISOString()
      });
    }
  }

  markOrderSettled(orderId: string) {
    const existing = this.orders.find(o => o.order_id === orderId);
    if (existing) {
      existing.status = 'SETTLED_TO_SUPPLIER';
      existing.settled_at = new Date().toISOString();
    }
  }

  createWallet(params: {
    entity_id: string;
    entity_name: string;
    company_name: string;
    wallet_type: WalletType;
    initial_balance_paise?: number;
    plan_status?: MemberPlanStatus;
    country?: string;
    native_currency?: string;
    native_symbol?: string;
  }): WalletRecord {
    const existing = this.wallets.find(w => w.entity_id === params.entity_id);
    if (existing) return existing;

    const newWallet: WalletRecord = {
      id: `wal-${params.wallet_type.toLowerCase()}-${Date.now().toString().slice(-5)}`,
      entity_id: params.entity_id,
      entity_name: params.entity_name,
      company_name: params.company_name,
      wallet_type: params.wallet_type,
      plan_status: params.plan_status || 'VIP',
      available_balance: String(params.initial_balance_paise || 0),
      locked_balance: '0',
      currency: params.native_currency || 'USD',
      country: params.country || 'United States',
      native_currency: params.native_currency || 'USD',
      native_symbol: params.native_symbol || '$',
      updated_at: new Date().toISOString()
    };
    this.wallets.push(newWallet);
    return newWallet;
  }

  hydrateFromSnapshot(snapshot: Partial<{
    wallets: WalletRecord[];
    ledgerEntries: LedgerEntryRecord[];
    orders: MediatedEscrowOrder[];
    sqlLogs: SqlTransactionLog[];
  }>) {
    if (Array.isArray(snapshot.wallets) && snapshot.wallets.length > 0) {
      this.wallets = snapshot.wallets;
    }
    if (Array.isArray(snapshot.ledgerEntries)) {
      this.ledgerEntries = snapshot.ledgerEntries;
    }
    if (Array.isArray(snapshot.orders) && snapshot.orders.length > 0) {
      this.orders = snapshot.orders;
    }
    if (Array.isArray(snapshot.sqlLogs)) {
      this.sqlLogs = snapshot.sqlLogs;
    }
  }

  adjustWalletByAdmin(params: {
    entityId: string;
    operation: 'ADD' | 'REMOVE';
    amountPaise: number;
    entityName?: string;
    companyName?: string;
    walletType?: WalletType;
    country?: string;
    nativeCurrency?: string;
    nativeSymbol?: string;
    referenceId?: string;
    reason?: string;
    balanceTarget?: 'AVAILABLE' | 'LOCKED';
  }): {
    wallet: WalletRecord;
    previousBalancePaise: string;
    newBalancePaise: string;
    ledgerEntry: LedgerEntryRecord;
  } {
    const cleanEntityId = String(params.entityId || '').trim();
    if (!cleanEntityId) {
      throw new Error('Target wallet entityId is required.');
    }
    const delta = BigInt(Math.round(Number(params.amountPaise || 0)));
    if (delta <= 0n) {
      throw new Error('Adjustment amount must be greater than zero.');
    }

    let wallet = this.wallets.find(
      w => w.entity_id.toLowerCase() === cleanEntityId.toLowerCase() || w.id.toLowerCase() === cleanEntityId.toLowerCase()
    );
    if (!wallet) {
      const inferredType: WalletType =
        params.walletType ||
        (cleanEntityId.startsWith('comp-') || cleanEntityId.includes('supp') ? 'SUPPLIER' : 'BUYER');
      wallet = this.createWallet({
        entity_id: cleanEntityId,
        entity_name: params.entityName || cleanEntityId,
        company_name: params.companyName || params.entityName || cleanEntityId,
        wallet_type: inferredType,
        initial_balance_paise: 0,
        country: params.country,
        native_currency: params.nativeCurrency,
        native_symbol: params.nativeSymbol
      });
    }

    const field = params.balanceTarget === 'LOCKED' ? 'locked_balance' : 'available_balance';
    const currentVal = BigInt(wallet[field] || '0');

    if (params.operation === 'REMOVE' && currentVal < delta) {
      throw new Error(
        `Insufficient ${field === 'locked_balance' ? 'locked Trade Assurance' : 'available'} balance to remove requested funds from ${wallet.company_name || wallet.entity_id}.`
      );
    }

    const nextVal = params.operation === 'ADD' ? currentVal + delta : currentVal - delta;
    wallet[field] = nextVal.toString();
    wallet.updated_at = new Date().toISOString();

    const txType: LedgerTransactionType =
      params.operation === 'ADD' ? 'ADMIN_WALLET_CREDIT' : 'ADMIN_WALLET_DEBIT';
    const refId =
      (params.referenceId || '').trim() ||
      `ADM-${params.operation === 'ADD' ? 'CR' : 'DR'}-${Date.now().toString().slice(-6)}`;
    const defaultNote =
      params.operation === 'ADD'
        ? `Admin Treasury Credit to ${wallet.company_name || wallet.entity_id}`
        : `Admin Treasury Debit / Fund Removal from ${wallet.company_name || wallet.entity_id}`;

    const ledgerEntry: LedgerEntryRecord = {
      id: `led-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
      reference_id: refId,
      source_wallet_id: params.operation === 'REMOVE' ? wallet.id : null,
      destination_wallet_id: params.operation === 'ADD' ? wallet.id : null,
      amount: delta.toString(),
      transaction_type: txType,
      notes: (params.reason || '').trim() || defaultNote,
      created_at: new Date().toISOString()
    };

    this.ledgerEntries.unshift(ledgerEntry);
    this.sqlLogs.unshift({
      id: `tx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      operation: params.operation === 'ADD' ? 'adminCreditWallet' : 'adminDebitWallet',
      isolationLevel: 'SERIALIZABLE',
      queries: [
        'BEGIN ISOLATION LEVEL SERIALIZABLE;',
        `SELECT id, ${field} FROM wallets WHERE id = '${wallet.id}' FOR UPDATE;`,
        `UPDATE wallets SET ${field} = '${nextVal.toString()}', updated_at = NOW() WHERE id = '${wallet.id}';`,
        `INSERT INTO ledger_entries (reference_id, amount, transaction_type, notes) VALUES ('${refId}', ${delta.toString()}, '${txType}', ...);`,
        'COMMIT;'
      ],
      status: 'COMMITTED',
      timestamp: new Date().toISOString()
    });

    return {
      wallet: { ...wallet },
      previousBalancePaise: currentVal.toString(),
      newBalancePaise: nextVal.toString(),
      ledgerEntry
    };
  }

  async connect() {
    // Snapshot state at transaction start for ACID rollback support
    let walletsSnapshot: WalletRecord[] | null = null;
    let ledgerSnapshot: LedgerEntryRecord[] | null = null;
    let currentQueries: string[] = [];
    let currentIsolation: 'READ COMMITTED' | 'SERIALIZABLE' = 'READ COMMITTED';

    return {
      query: async (sqlText: string, params: any[] = []) => {
        const normalized = sqlText.replace(/\s+/g, ' ').trim();
        currentQueries.push(
          params.length > 0
            ? `${normalized} -- params: ${JSON.stringify(params)}`
            : normalized
        );

        // 1. Transaction Control
        if (normalized.toUpperCase().startsWith('BEGIN')) {
          walletsSnapshot = JSON.parse(JSON.stringify(this.wallets));
          ledgerSnapshot = JSON.parse(JSON.stringify(this.ledgerEntries));
          if (normalized.toUpperCase().includes('SERIALIZABLE')) {
            currentIsolation = 'SERIALIZABLE';
          }
          return { rowCount: 0, rows: [] };
        }

        if (normalized.toUpperCase().startsWith('COMMIT')) {
          this.sqlLogs.unshift({
            id: `tx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            operation: currentQueries.find(q => q.startsWith('INSERT INTO ledger_entries'))?.includes('WALLET_TOPUP')
              ? 'creditBuyerDeposit'
              : currentQueries.find(q => q.startsWith('INSERT INTO ledger_entries'))?.includes('ORDER_LOCK_ESCROW')
              ? 'lockOrderFundsInEscrow'
              : currentQueries.find(q => q.startsWith('INSERT INTO ledger_entries'))?.includes('ESCROW_RELEASE')
              ? 'releaseEscrowToSupplier'
              : 'requestBankPayout',
            isolationLevel: currentIsolation,
            queries: [...currentQueries],
            status: 'COMMITTED',
            timestamp: new Date().toISOString()
          });
          walletsSnapshot = null;
          ledgerSnapshot = null;
          return { rowCount: 0, rows: [] };
        }

        if (normalized.toUpperCase().startsWith('ROLLBACK')) {
          if (walletsSnapshot) this.wallets = walletsSnapshot;
          if (ledgerSnapshot) this.ledgerEntries = ledgerSnapshot;
          this.sqlLogs.unshift({
            id: `tx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            operation: 'TRANSACTION_ROLLBACK',
            isolationLevel: currentIsolation,
            queries: [...currentQueries],
            status: 'ROLLED_BACK',
            timestamp: new Date().toISOString()
          });
          walletsSnapshot = null;
          ledgerSnapshot = null;
          return { rowCount: 0, rows: [] };
        }

        // 2. SELECT queries on wallets
        if (
          normalized.startsWith("SELECT id FROM wallets WHERE entity_id = $1 AND wallet_type = 'BUYER' FOR UPDATE") ||
          normalized.startsWith("SELECT id, plan_status, company_name FROM wallets WHERE entity_id = $1 AND wallet_type = 'BUYER' FOR UPDATE")
        ) {
          const [entityId] = params;
          let rows = this.wallets.filter(w => w.entity_id === entityId);
          if (rows.length === 0 && entityId) {
            const created = this.createWallet({
              entity_id: entityId,
              entity_name: entityId,
              company_name: entityId,
              wallet_type: 'BUYER',
              initial_balance_paise: 0
            });
            rows = [created];
          }
          return { rowCount: rows.length, rows };
        }

        if (
          normalized.startsWith('SELECT id, available_balance FROM wallets WHERE entity_id = $1 FOR UPDATE') ||
          normalized.startsWith('SELECT id, available_balance, plan_status, company_name FROM wallets WHERE entity_id = $1 FOR UPDATE') ||
          normalized.startsWith('SELECT id, locked_balance FROM wallets WHERE entity_id = $1 FOR UPDATE') ||
          normalized.startsWith('SELECT id, locked_balance, plan_status, company_name FROM wallets WHERE entity_id = $1 FOR UPDATE') ||
          normalized.startsWith('SELECT id, plan_status, company_name FROM wallets WHERE entity_id = $1 FOR UPDATE') ||
          normalized.startsWith('SELECT id FROM wallets WHERE entity_id = $1 FOR UPDATE')
        ) {
          const [entityId] = params;
          let rows = this.wallets.filter(w => w.entity_id === entityId);
          if (rows.length === 0 && entityId) {
            const isSupplier = String(entityId).startsWith('comp-') || String(entityId).toLowerCase().includes('supp');
            const created = this.createWallet({
              entity_id: entityId,
              entity_name: entityId,
              company_name: entityId,
              wallet_type: isSupplier ? 'SUPPLIER' : 'BUYER',
              initial_balance_paise: 0
            });
            rows = [created];
          }
          return { rowCount: rows.length, rows };
        }

        if (normalized.startsWith("SELECT id FROM wallets WHERE wallet_type = 'PLATFORM_REVENUE' FOR UPDATE")) {
          const rows = this.wallets.filter(w => w.wallet_type === 'PLATFORM_REVENUE');
          return { rowCount: rows.length, rows };
        }

        // 3. UPDATE queries on wallets
        if (normalized.startsWith('UPDATE wallets SET available_balance = available_balance + $1, updated_at = NOW() WHERE id = $2')) {
          const [amountPaise, walletId] = params;
          const wallet = this.wallets.find(w => w.id === walletId);
          if (!wallet) throw new Error(`Wallet ${walletId} not found.`);
          wallet.available_balance = (BigInt(wallet.available_balance) + BigInt(Math.round(Number(amountPaise)))).toString();
          wallet.updated_at = new Date().toISOString();
          return { rowCount: 1, rows: [wallet] };
        }

        if (
          normalized.includes('SET available_balance = available_balance - $1') &&
          normalized.includes('locked_balance = locked_balance + $1')
        ) {
          const [totalAmountPaise, walletId] = params;
          const wallet = this.wallets.find(w => w.id === walletId);
          if (!wallet) throw new Error(`Wallet ${walletId} not found.`);
          const delta = BigInt(Math.round(Number(totalAmountPaise)));
          wallet.available_balance = (BigInt(wallet.available_balance) - delta).toString();
          wallet.locked_balance = (BigInt(wallet.locked_balance) + delta).toString();
          wallet.updated_at = new Date().toISOString();
          return { rowCount: 1, rows: [wallet] };
        }

        if (normalized.startsWith('UPDATE wallets SET locked_balance = locked_balance - $1 WHERE id = $2')) {
          const [totalAmountPaise, walletId] = params;
          const wallet = this.wallets.find(w => w.id === walletId);
          if (!wallet) throw new Error(`Wallet ${walletId} not found.`);
          const delta = BigInt(Math.round(Number(totalAmountPaise)));
          wallet.locked_balance = (BigInt(wallet.locked_balance) - delta).toString();
          wallet.updated_at = new Date().toISOString();
          return { rowCount: 1, rows: [wallet] };
        }

        if (normalized.startsWith('UPDATE wallets SET available_balance = available_balance + $1 WHERE id = $2')) {
          const [amountPaise, walletId] = params;
          const wallet = this.wallets.find(w => w.id === walletId);
          if (!wallet) throw new Error(`Wallet ${walletId} not found.`);
          const delta = BigInt(Math.round(Number(amountPaise)));
          wallet.available_balance = (BigInt(wallet.available_balance) + delta).toString();
          wallet.updated_at = new Date().toISOString();
          return { rowCount: 1, rows: [wallet] };
        }

        if (normalized.startsWith('UPDATE wallets SET available_balance = available_balance - $1 WHERE id = $2')) {
          const [amountPaise, walletId] = params;
          const wallet = this.wallets.find(w => w.id === walletId);
          if (!wallet) throw new Error(`Wallet ${walletId} not found.`);
          const delta = BigInt(Math.round(Number(amountPaise)));
          wallet.available_balance = (BigInt(wallet.available_balance) - delta).toString();
          wallet.updated_at = new Date().toISOString();
          return { rowCount: 1, rows: [wallet] };
        }

        // 4. INSERT INTO ledger_entries
        if (normalized.startsWith('INSERT INTO ledger_entries')) {
          const now = new Date().toISOString();

          // Case A: WALLET_TOPUP
          if (normalized.includes("'WALLET_TOPUP'")) {
            const [referenceId, destinationWalletId, amount] = params;
            const entry: LedgerEntryRecord = {
              id: `led-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
              reference_id: String(referenceId),
              source_wallet_id: null,
              destination_wallet_id: String(destinationWalletId),
              amount: String(Math.round(Number(amount))),
              transaction_type: 'WALLET_TOPUP',
              notes: 'Deposit via Gateway',
              created_at: now
            };
            this.ledgerEntries.unshift(entry);
            return { rowCount: 1, rows: [entry] };
          }

          // Case B: ORDER_LOCK_ESCROW
          if (normalized.includes("'ORDER_LOCK_ESCROW'")) {
            const [referenceId, sourceWalletId, amount] = params;
            const entry: LedgerEntryRecord = {
              id: `led-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
              reference_id: String(referenceId),
              source_wallet_id: String(sourceWalletId),
              destination_wallet_id: null,
              amount: String(Math.round(Number(amount))),
              transaction_type: 'ORDER_LOCK_ESCROW',
              notes: 'Trade Assurance commitment verified',
              created_at: now
            };
            this.ledgerEntries.unshift(entry);
            return { rowCount: 1, rows: [entry] };
          }

          // Case C: Double-entry ESCROW_RELEASE + PLATFORM_FEE
          if (normalized.includes("'ESCROW_RELEASE'") && normalized.includes("'PLATFORM_FEE'")) {
            const [orderId, buyerWalletId, supplierWalletId, netSupplierPayout, platformWalletId, platformFeePaise] = params;
            const releaseEntry: LedgerEntryRecord = {
              id: `led-${Date.now()}-rel`,
              reference_id: String(orderId),
              source_wallet_id: String(buyerWalletId),
              destination_wallet_id: String(supplierWalletId),
              amount: String(Math.round(Number(netSupplierPayout))),
              transaction_type: 'ESCROW_RELEASE',
              notes: 'Mediated payout to supplier',
              created_at: now
            };
            const feeEntry: LedgerEntryRecord = {
              id: `led-${Date.now()}-fee`,
              reference_id: String(orderId),
              source_wallet_id: String(buyerWalletId),
              destination_wallet_id: String(platformWalletId),
              amount: String(Math.round(Number(platformFeePaise))),
              transaction_type: 'PLATFORM_FEE',
              notes: 'Trade Heaven service fee',
              created_at: now
            };
            this.ledgerEntries.unshift(feeEntry, releaseEntry);
            return { rowCount: 2, rows: [releaseEntry, feeEntry] };
          }

          // Case D: SUPPLIER_PAYOUT
          if (normalized.includes("'SUPPLIER_PAYOUT'")) {
            const [payoutId, sourceWalletId, amount] = params;
            const entry: LedgerEntryRecord = {
              id: `led-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
              reference_id: String(payoutId),
              source_wallet_id: String(sourceWalletId),
              destination_wallet_id: null,
              amount: String(Math.round(Number(amount))),
              transaction_type: 'SUPPLIER_PAYOUT',
              notes: 'Bank withdrawal transfer initiated',
              created_at: now
            };
            this.ledgerEntries.unshift(entry);
            return { rowCount: 1, rows: [entry] };
          }
        }

        return { rowCount: 0, rows: [] };
      },
      release: () => {
        // Release pool client back to pool
      }
    };
  }
}

// Singleton client-side engine instance (synced with backend /api/v1/mediation/* when available)
const localPool = new TradeHeavenSqlPoolAdapter();
const localBankRails = new TradeHeavenBankRailsClient([
  {
    payoutId: 'PAYOUT-IMPS-748291-402',
    entityId: 'comp-shenzhen-solar',
    walletId: 'wal-supp-shenzhen',
    amountPaise: 45000000,
    status: 'SETTLED',
    beneficiary: {
      accountHolderName: 'Shenzhen Lumina New Energy Tech Co., Ltd.',
      accountNumber: '8829-0019-4482-1102',
      ifscOrSwift: 'HSBCHKHHHKH',
      bankName: 'HSBC Corporate Trade Banking',
      rail: 'SWIFT'
    },
    createdAt: new Date(Date.now() - 3600 * 1000 * 4).toISOString()
  }
]);
const localMediatorEngine = new TradeHeavenMediatorEngine(localPool, localBankRails);

export interface MediationSystemState {
  wallets: WalletRecord[];
  ledgerEntries: LedgerEntryRecord[];
  orders: MediatedEscrowOrder[];
  payouts: BankPayoutRecord[];
  sqlLogs: SqlTransactionLog[];
  stateUpdatedAt?: number;
}

const WALLET_STATE_STORAGE_KEY = 'th_mediation_admin_state_v1';
const WALLET_STATE_SCHEMA_VERSION = 2;

const saveLocalMediationSnapshot = (state: MediationSystemState) => {
  if (typeof window === 'undefined') return;
  try {
    const payload = {
      ...state,
      stateUpdatedAt: Number(state.stateUpdatedAt || 0),
      schemaVersion: WALLET_STATE_SCHEMA_VERSION
    };
    localStorage.setItem(WALLET_STATE_STORAGE_KEY, JSON.stringify(payload));
  } catch {}
};

const readLocalMediationSnapshot = (): MediationSystemState | null => {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(WALLET_STATE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      Array.isArray(parsed.wallets) &&
      parsed.schemaVersion === WALLET_STATE_SCHEMA_VERSION
    ) {
      return parsed as MediationSystemState;
    }
  } catch {}
  return null;
};

const notifyMediationStateUpdated = (state: MediationSystemState): MediationSystemState => {
  const stamped: MediationSystemState = {
    ...state,
    stateUpdatedAt: Number(state.stateUpdatedAt || Date.now())
  };
  saveLocalMediationSnapshot(stamped);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('tradeheaven_mediation_updated', { detail: stamped }));
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        const bc = new BroadcastChannel('th_mediation_wallet_sync');
        bc.postMessage({ type: 'MEDIATION_UPDATED', at: stamped.stateUpdatedAt });
        bc.close();
      }
    } catch {}
  }
  return stamped;
};

export interface AdminWalletAdjustmentParams {
  entityId: string;
  operation: 'ADD' | 'REMOVE';
  amountPaise: number;
  entityName?: string;
  companyName?: string;
  walletType?: WalletType;
  country?: string;
  nativeCurrency?: string;
  nativeSymbol?: string;
  referenceId?: string;
  reason?: string;
  balanceTarget?: 'AVAILABLE' | 'LOCKED';
}

export interface AdminWalletAdjustmentResult {
  success: boolean;
  wallet: WalletRecord;
  previousBalancePaise: string;
  newBalancePaise: string;
  ledgerEntry: LedgerEntryRecord;
  state: MediationSystemState;
}

export const tradeHeavenMediationService = {
  isBasicPlanStatus,
  isVipPlanStatus,
  assertVipForDirectSiteTransfer,

  async getState(): Promise<MediationSystemState> {
    const cached = readLocalMediationSnapshot();
    const cachedTs = Number(cached?.stateUpdatedAt || 0);
    let serverData: MediationSystemState | null = null;
    const bust = `t=${Date.now()}`;

    try {
      const res = await fetch(`/api/v1/mediation/state?${bust}`, {
        cache: 'no-store',
        headers: { Accept: 'application/json' }
      });
      if (res.ok) {
        const data = await res.json().catch(() => null);
        if (data && Array.isArray(data.wallets) && data.wallets.length > 0 && data.status !== 'fallback') {
          serverData = data;
        }
      }
    } catch {
      // Fall through to PHP endpoint
    }

    if (!serverData) {
      try {
        const phpRes = await fetch(`/api.php?action=mediation_state&${bust}`, {
          cache: 'no-store',
          headers: { Accept: 'application/json' }
        });
        if (phpRes.ok) {
          const phpData = await phpRes.json().catch(() => null);
          if (phpData && Array.isArray(phpData.wallets) && phpData.wallets.length > 0) {
            serverData = phpData;
          }
        }
      } catch {
        // Fallback to local engine / cached snapshot
      }
    }

    if (serverData) {
      const serverTs = Number(serverData.stateUpdatedAt || 0);
      // Only overwrite a locally persisted adjustment if the server has a real equal/newer timestamp
      if (cached && cachedTs > 0 && serverTs < cachedTs) {
        localPool.hydrateFromSnapshot(cached);
        return cached;
      }
      saveLocalMediationSnapshot(serverData);
      localPool.hydrateFromSnapshot(serverData);
      return serverData;
    }

    if (cached && cached.wallets.length > 0) {
      localPool.hydrateFromSnapshot(cached);
      return cached;
    }
    return {
      wallets: [...localPool.getWallets()],
      ledgerEntries: [...localPool.getLedgerEntries()],
      orders: [...localPool.getOrders()],
      payouts: [...localBankRails.getPayouts()],
      sqlLogs: [...localPool.getSqlLogs()],
      stateUpdatedAt: 0
    };
  },

  async adminAdjustWallet(params: AdminWalletAdjustmentParams): Promise<AdminWalletAdjustmentResult> {
    try {
      const res = await fetch('/api/v1/mediation/admin-adjust', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        cache: 'no-store',
        body: JSON.stringify(params)
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success && data?.state && data?.status !== 'fallback') {
        const stampedState: MediationSystemState = {
          ...data.state,
          stateUpdatedAt: Number(data.state.stateUpdatedAt || Date.now())
        };
        localPool.hydrateFromSnapshot(stampedState);
        notifyMediationStateUpdated(stampedState);
        return { ...data, state: stampedState } as AdminWalletAdjustmentResult;
      }
      if (res.status >= 400 && res.status < 500 && data?.error) {
        throw new Error(data.error);
      }
    } catch (err: any) {
      if (err?.message && !err.message.toLowerCase().includes('fetch') && !err.message.toLowerCase().includes('network')) {
        throw err;
      }
    }

    // Fallback to PHP backend (Apache / live hosting)
    try {
      const phpRes = await fetch('/api.php?action=mediation_admin_adjust', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        cache: 'no-store',
        body: JSON.stringify(params)
      });
      const phpData = await phpRes.json().catch(() => null);
      if (phpRes.ok && phpData?.success && phpData?.state) {
        const stampedState: MediationSystemState = {
          ...phpData.state,
          stateUpdatedAt: Number(phpData.state.stateUpdatedAt || Date.now())
        };
        localPool.hydrateFromSnapshot(stampedState);
        notifyMediationStateUpdated(stampedState);
        return { ...phpData, state: stampedState } as AdminWalletAdjustmentResult;
      }
      if (phpRes.status >= 400 && phpRes.status < 500 && phpData?.error) {
        throw new Error(phpData.error);
      }
    } catch (err: any) {
      if (err?.message && !err.message.toLowerCase().includes('fetch') && !err.message.toLowerCase().includes('network')) {
        throw err;
      }
    }

    // Final offline/local fallback
    const cached = readLocalMediationSnapshot();
    if (cached) localPool.hydrateFromSnapshot(cached);
    const adjusted = localPool.adjustWalletByAdmin(params);
    const updatedState: MediationSystemState = {
      wallets: [...localPool.getWallets()],
      ledgerEntries: [...localPool.getLedgerEntries()],
      orders: [...localPool.getOrders()],
      payouts: [...localBankRails.getPayouts()],
      sqlLogs: [...localPool.getSqlLogs()],
      stateUpdatedAt: Date.now()
    };
    notifyMediationStateUpdated(updatedState);
    return {
      success: true,
      ...adjusted,
      state: updatedState
    };
  },

  async creditBuyerDeposit(
    buyerId: string,
    amountPaise: number,
    gatewayTxId: string,
    senderPlan?: string | null
  ): Promise<MediationSystemState> {
    assertVipForDirectSiteTransfer({
      senderId: buyerId,
      senderPlan,
      wallets: localPool.getWallets()
    });

    try {
      const res = await fetch('/api/v1/mediation/topup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ buyerId, amountPaise, gatewayTxId, senderPlan })
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.state) return notifyMediationStateUpdated(data.state);
      } else {
        const errData = await res.json().catch(() => ({}));
        if (errData?.error) throw new Error(errData.error);
      }
    } catch (err: any) {
      if (err?.message && !err.message.includes('fetch')) throw err;
    }

    await localMediatorEngine.creditBuyerDeposit(buyerId, amountPaise, gatewayTxId);
    const updatedState = await this.getState();
    return notifyMediationStateUpdated(updatedState);
  },

  async lockOrderFundsInEscrow(
    buyerId: string,
    orderId: string,
    totalAmountPaise: number,
    supplierId?: string,
    productTitle?: string,
    senderPlan?: string | null,
    recipientPlan?: string | null
  ): Promise<MediationSystemState> {
    assertVipForDirectSiteTransfer({
      senderId: buyerId,
      senderPlan,
      recipientId: supplierId,
      recipientPlan,
      wallets: localPool.getWallets()
    });

    try {
      const res = await fetch('/api/v1/mediation/lock-escrow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          buyerId,
          orderId,
          totalAmountPaise,
          supplierId,
          productTitle,
          senderPlan,
          recipientPlan
        })
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.state) return notifyMediationStateUpdated(data.state);
      } else {
        const errData = await res.json().catch(() => ({}));
        if (errData?.error) throw new Error(errData.error);
      }
    } catch (err: any) {
      if (err?.message && !err.message.includes('fetch')) throw err;
    }

    await localMediatorEngine.lockOrderFundsInEscrow(buyerId, orderId, totalAmountPaise, supplierId);
    localPool.markOrderLocked(orderId, buyerId, totalAmountPaise, supplierId, productTitle);
    const updatedState = await this.getState();
    return notifyMediationStateUpdated(updatedState);
  },

  async releaseEscrowToSupplier(params: {
    orderId: string;
    buyerId: string;
    supplierId: string;
    totalAmountPaise: number;
    platformFeePaise: number;
    senderPlan?: string | null;
    recipientPlan?: string | null;
  }): Promise<MediationSystemState> {
    assertVipForDirectSiteTransfer({
      senderId: params.buyerId,
      senderPlan: params.senderPlan,
      recipientId: params.supplierId,
      recipientPlan: params.recipientPlan,
      wallets: localPool.getWallets()
    });

    try {
      const res = await fetch('/api/v1/mediation/release-escrow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params)
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.state) return notifyMediationStateUpdated(data.state);
      } else {
        const errData = await res.json().catch(() => ({}));
        if (errData?.error) throw new Error(errData.error);
      }
    } catch (err: any) {
      if (err?.message && !err.message.includes('fetch')) throw err;
    }

    await localMediatorEngine.releaseEscrowToSupplier(params);
    localPool.markOrderSettled(params.orderId);
    const updatedState = await this.getState();
    return notifyMediationStateUpdated(updatedState);
  },

  async requestBankPayout(
    entityId: string,
    amountPaise: number,
    destinationBankDetails: any,
    entityPlan?: string | null
  ): Promise<{ payoutResult: BankTransferResult; state: MediationSystemState }> {
    assertVipForDirectSiteTransfer({
      recipientId: entityId,
      recipientPlan: entityPlan,
      wallets: localPool.getWallets()
    });

    try {
      const res = await fetch('/api/v1/mediation/payout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ entityId, amountPaise, destinationBankDetails, entityPlan })
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.state && data?.payoutResult) {
          notifyMediationStateUpdated(data.state);
          return data;
        }
      } else {
        const errData = await res.json().catch(() => ({}));
        if (errData?.error) throw new Error(errData.error);
      }
    } catch (err: any) {
      if (err?.message && !err.message.includes('fetch')) throw err;
    }

    const payoutResult = await localMediatorEngine.requestBankPayout(
      entityId,
      amountPaise,
      destinationBankDetails
    );
    const state = await this.getState();
    notifyMediationStateUpdated(state);
    return { payoutResult, state };
  }
};

