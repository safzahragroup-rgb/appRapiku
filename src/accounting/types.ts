export type AppMode = 'belajar' | 'usaha';

export type BusinessType = 'dagang' | 'jasa' | 'produksi';

export type UserRole =
  | 'business_owner'
  | 'business_staff'
  | 'trainer'
  | 'training_participant'
  | 'system_admin';

export type AccountType = 'asset' | 'liability' | 'equity' | 'revenue' | 'cogs' | 'expense';
export type NormalBalance = 'debit' | 'credit';

export interface ChartAccount {
  code: string;
  name: string;
  type: AccountType;
  normalBalance: NormalBalance;
  isCashAccount?: boolean;
  isContraAsset?: boolean;
  isContraEquity?: boolean;
  isContraRevenue?: boolean;
  systemLocked?: boolean;
}

export type PaymentAccountCode = '1101' | '1102' | '1103'; // Tunai, Bank, Dompet Digital
export type PaymentStatus = 'lunas' | 'belum_lunas' | 'sebagian';

export type TransactionCategory =
  | 'penjualan_tunai'
  | 'penjualan_kredit'
  | 'pembelian_barang_dagangan'
  | 'pembelian_bahan_baku'
  | 'biaya_operasional'
  | 'pembayaran_utang'
  | 'penerimaan_piutang'
  | 'penerimaan_pinjaman'
  | 'pembayaran_pokok_pinjaman'
  | 'pembayaran_bunga'
  | 'tambahan_modal'
  | 'pengambilan_pribadi'
  | 'pembelian_aset'
  | 'penjualan_aset'
  | 'transfer_antar_rekening'
  | 'retur_penjualan'
  | 'retur_pembelian'
  | 'pendapatan_lain'
  | 'pajak_penghasilan'
  | 'transaksi_penyesuaian'
  | 'saldo_awal'
  | 'penyusutan_aset'
  | 'koreksi_stok';

export interface TransactionLineItem {
  productId?: string;
  productName: string;
  quantity: number;
  unitPrice: number; // integer Rupiah
  subtotal: number; // integer Rupiah
}

export interface TransactionInput {
  id: string;
  businessId: string;
  referenceNo: string;
  date: string; // YYYY-MM-DD
  category: TransactionCategory;
  amount: number; // integer Rupiah > 0 (or >=0 for stock adjustment)
  paymentAccountCode?: PaymentAccountCode;
  targetAccountCode?: PaymentAccountCode; // for transfer_antar_rekening
  paymentStatus: PaymentStatus;
  expenseAccountCode?: string; // e.g., 6101..6107 or production cost 5103..5104
  contactId?: string;
  contactName?: string;
  dueDate?: string; // YYYY-MM-DD
  relatedDebtId?: string; // links payment to receivable/payable
  assetId?: string;
  assetName?: string;
  assetUsefulLifeMonths?: number;
  items?: TransactionLineItem[];
  adjustmentDebitCode?: string;
  adjustmentCreditCode?: string;
  notes: string;
  attachmentName?: string;
  attachmentUrl?: string;
  isReversalOf?: string;
  createdBy?: string;
}

export interface StoredTransaction extends TransactionInput {
  createdAt: string;
  status: 'posted' | 'reversed';
  periodKey: string; // YYYY-MM
}

export interface JournalLine {
  id: string;
  journalEntryId: string;
  accountCode: string;
  accountName: string;
  debit: number; // integer Rupiah
  credit: number; // integer Rupiah
  description: string;
}

export interface JournalEntry {
  id: string;
  businessId: string;
  transactionId: string;
  date: string;
  periodKey: string;
  referenceNo: string;
  description: string;
  entryType: 'automatic' | 'opening' | 'adjusting' | 'closing' | 'reversal';
  lines: JournalLine[];
  totalDebit: number;
  totalCredit: number;
  createdAt: string;
}

export interface Product {
  id: string;
  businessId: string;
  sku: string;
  name: string;
  unit: string;
  kind: 'barang_dagang' | 'bahan_baku' | 'barang_jadi';
  stockQty: number;
  averageCost: number; // integer Rupiah per unit (or rounded accurately with totalValue)
  totalValue: number; // integer Rupiah exact inventory value for moving weighted average
  sellingPrice: number; // integer Rupiah
  minStock: number;
}

export interface InventoryMovement {
  id: string;
  businessId: string;
  productId: string;
  productName: string;
  transactionId: string;
  date: string;
  type: 'opening' | 'in' | 'out' | 'return_in' | 'return_out' | 'opname';
  qtyDelta: number;
  unitCost: number;
  totalCost: number;
  balanceQty: number;
  balanceValue: number;
  notes: string;
}

export interface Contact {
  id: string;
  businessId: string;
  type: 'customer' | 'supplier';
  name: string;
  phone?: string;
  address?: string;
}

export interface DebtRecord {
  id: string;
  businessId: string;
  kind: 'receivable' | 'payable';
  transactionId: string;
  referenceNo: string;
  contactId?: string;
  contactName: string;
  date: string;
  dueDate?: string;
  totalAmount: number;
  paidAmount: number;
  remainingAmount: number;
  status: 'belum_lunas' | 'sebagian' | 'lunas';
  payments: Array<{
    id: string;
    date: string;
    amount: number;
    transactionId: string;
    accountCode: PaymentAccountCode;
  }>;
}

export interface FixedAsset {
  id: string;
  businessId: string;
  name: string;
  acquisitionDate: string;
  readyDate: string;
  acquisitionCost: number;
  usefulLifeMonths: number;
  depreciationMethod: 'straight_line_no_residual';
  accumulatedDepreciation: number;
  bookValue: number;
  status: 'active' | 'disposed';
  disposedDate?: string;
  lastDepreciatedPeriod?: string; // YYYY-MM
}

export interface OpeningBalanceInput {
  cash: number;
  bank: number;
  ewallet: number;
  inventory: number;
  receivables: number;
  payables: number;
  fixedAssets: number;
  accumulatedDepreciation: number;
  equity: number;
  skipped?: boolean;
  verified: boolean;
}

export interface FinancialPeriod {
  periodKey: string; // YYYY-MM
  status: 'open' | 'closed' | 'reopened';
  closedAt?: string;
  closedBy?: string;
  checklistCompleted?: string[];
  notes?: string;
}

export interface BusinessProfile {
  id: string;
  name: string;
  ownerName: string;
  businessType: BusinessType;
  startDate: string; // YYYY-MM-DD
  address?: string;
  phone?: string;
  mode: AppMode;
  openingBalanceVerified: boolean;
  openingBalanceSkipped: boolean;
  inventoryMethod: 'moving_weighted_average';
  depreciationMethod: 'straight_line_no_residual';
  basis: 'accrual';
}

export interface LedgerRow {
  date: string;
  referenceNo: string;
  description: string;
  debit: number;
  credit: number;
  runningBalance: number;
  transactionId: string;
}

export interface AccountLedger {
  account: ChartAccount;
  openingBalance: number;
  totalDebit: number;
  totalCredit: number;
  endingBalance: number;
  rows: LedgerRow[];
}

export interface TrialBalanceRow {
  code: string;
  name: string;
  type: AccountType;
  debit: number;
  credit: number;
}

export interface IncomeStatement {
  periodLabel: string;
  revenue: number;
  salesReturns: number;
  netSales: number;
  otherIncome: number;
  cogs: number;
  grossProfit: number;
  operatingExpenses: Array<{ code: string; name: string; amount: number }>;
  totalOperatingExpenses: number;
  interestExpense: number;
  taxExpense: number;
  totalExpenses: number;
  netProfit: number;
  comparative?: {
    periodLabel: string;
    available: boolean;
    netSales?: number;
    cogs?: number;
    grossProfit?: number;
    totalExpenses?: number;
    netProfit?: number;
  };
}

export interface BalanceSheet {
  asOfDate: string;
  assets: {
    cashAndBank: number;
    cashBreakdown: Array<{ code: string; name: string; amount: number }>;
    receivables: number;
    otherCurrentAssets: number;
    inventory: number;
    totalCurrentAssets: number;
    fixedAssetsCost: number;
    accumulatedDepreciation: number;
    fixedAssetsNet: number;
    totalAssets: number;
  };
  liabilities: {
    accountsPayable: number;
    accruedAndTaxPayable: number;
    loansPayable: number;
    totalLiabilities: number;
  };
  equity: {
    ownerCapital: number;
    retainedEarnings: number;
    currentNetProfit: number;
    drawings: number;
    totalEquity: number;
  };
  totalLiabilitiesAndEquity: number;
  isBalanced: boolean;
  comparative?: {
    asOfDate: string;
    available: boolean;
    totalAssets?: number;
    totalLiabilities?: number;
    totalEquity?: number;
  };
}

export interface CashFlowStatement {
  periodLabel: string;
  operatingInflows: number;
  operatingOutflows: number;
  operatingNet: number;
  investingInflows: number;
  investingOutflows: number;
  investingNet: number;
  financingInflows: number;
  financingOutflows: number;
  financingNet: number;
  netCashChange: number;
  beginningCash: number;
  endingCash: number;
}

export interface EquityChangeStatement {
  periodLabel: string;
  beginningEquity: number;
  capitalInjections: number;
  netProfit: number;
  drawings: number;
  endingEquity: number;
}

export interface HealthInsight {
  id: string;
  title: string;
  message: string;
  severity: 'info' | 'good' | 'warning';
}

export interface FinancialHealthMetrics {
  grossMarginPct: number | null;
  netMarginPct: number | null;
  cashBalance: number;
  receivablesTotal: number;
  payablesTotal: number;
  overdueReceivablesCount: number;
  overduePayablesCount: number;
  inventoryValue: number;
  drawingsTotal: number;
  insights: HealthInsight[];
}

export interface AccountingDataset {
  business: BusinessProfile;
  accounts: ChartAccount[];
  transactions: StoredTransaction[];
  journalEntries: JournalEntry[];
  products: Product[];
  inventoryMovements: InventoryMovement[];
  contacts: Contact[];
  debts: DebtRecord[];
  fixedAssets: FixedAsset[];
  periods: FinancialPeriod[];
  openingBalance: OpeningBalanceInput;
}
