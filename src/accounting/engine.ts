import { getChartOfAccountsForBusiness } from './coa.ts';
import type {
  AccountLedger,
  AccountingDataset,
  BalanceSheet,
  BusinessProfile,
  CashFlowStatement,
  ChartAccount,
  DebtRecord,
  EquityChangeStatement,
  FinancialHealthMetrics,
  FinancialPeriod,
  FixedAsset,
  HealthInsight,
  IncomeStatement,
  InventoryMovement,
  JournalEntry,
  JournalLine,
  OpeningBalanceInput,
  PaymentAccountCode,
  Product,
  StoredTransaction,
  TransactionInput,
  TrialBalanceRow,
} from './types.ts';

export class AccountingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AccountingError';
  }
}

export function assertValidRupiah(amount: number, label = 'Nominal'): number {
  if (typeof amount !== 'number' || Number.isNaN(amount) || !Number.isFinite(amount)) {
    throw new AccountingError(`${label} harus berupa angka yang valid.`);
  }
  const rounded = Math.round(amount);
  if (Math.abs(amount - rounded) > 0.0001) {
    throw new AccountingError(`${label} harus berupa bilangan bulat Rupiah tanpa desimal.`);
  }
  if (!Number.isSafeInteger(rounded) || rounded < 0) {
    throw new AccountingError(`${label} tidak boleh negatif.`);
  }
  return rounded;
}

export function formatRupiah(amount: number): string {
  const rounded = Math.round(amount);
  const abs = Math.abs(rounded);
  const formatted = new Intl.NumberFormat('id-ID').format(abs);
  return rounded < 0 ? `-Rp${formatted}` : `Rp${formatted}`;
}

export function getPeriodKey(dateStr: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    throw new AccountingError('Format tanggal harus YYYY-MM-DD.');
  }
  return dateStr.slice(0, 7);
}

export function getPreviousMonthKey(periodKey: string): string {
  const [y, m] = periodKey.split('-').map(Number);
  if (m === 1) return `${y - 1}-12`;
  return `${y}-${String(m - 1).padStart(2, '0')}`;
}

export function createInitialDataset(
  business: BusinessProfile,
  openingBalance?: OpeningBalanceInput
): AccountingDataset {
  const accounts = getChartOfAccountsForBusiness(business.businessType);
  const defaultOpening: OpeningBalanceInput = openingBalance ?? {
    cash: 0,
    bank: 0,
    ewallet: 0,
    inventory: 0,
    receivables: 0,
    payables: 0,
    fixedAssets: 0,
    accumulatedDepreciation: 0,
    equity: 0,
    skipped: false,
    verified: false,
  };

  const dataset: AccountingDataset = {
    business,
    accounts,
    transactions: [],
    journalEntries: [],
    products: [],
    inventoryMovements: [],
    contacts: [],
    debts: [],
    fixedAssets: [],
    periods: [
      {
        periodKey: getPeriodKey(business.startDate),
        status: 'open',
      },
    ],
    openingBalance: defaultOpening,
  };

  if (!defaultOpening.skipped && hasNonZeroOpening(defaultOpening)) {
    return applyOpeningBalance(dataset, defaultOpening, business.startDate);
  }

  return dataset;
}

function hasNonZeroOpening(ob: OpeningBalanceInput): boolean {
  return (
    ob.cash > 0 ||
    ob.bank > 0 ||
    ob.ewallet > 0 ||
    ob.inventory > 0 ||
    ob.receivables > 0 ||
    ob.payables > 0 ||
    ob.fixedAssets > 0 ||
    ob.accumulatedDepreciation > 0 ||
    ob.equity > 0
  );
}

export function applyOpeningBalance(
  dataset: AccountingDataset,
  ob: OpeningBalanceInput,
  date: string
): AccountingDataset {
  const cash = assertValidRupiah(ob.cash, 'Uang tunai');
  const bank = assertValidRupiah(ob.bank, 'Rekening bank');
  const ewallet = assertValidRupiah(ob.ewallet, 'Dompet digital');
  const inventory = assertValidRupiah(ob.inventory, 'Persediaan barang');
  const receivables = assertValidRupiah(ob.receivables, 'Piutang pelanggan');
  const payables = assertValidRupiah(ob.payables, 'Utang usaha');
  const fixedAssets = assertValidRupiah(ob.fixedAssets, 'Aset tetap');
  const accumDep = assertValidRupiah(ob.accumulatedDepreciation, 'Akumulasi penyusutan');

  const totalAssets = cash + bank + ewallet + inventory + receivables + fixedAssets - accumDep;
  const computedEquity = totalAssets - payables;
  if (computedEquity < 0) {
    throw new AccountingError('Total aset bersih harus minimal sama dengan utang awal atau periksa kembali saldo awal.');
  }

  const linesSpec: Array<{ code: string; debit: number; credit: number; desc: string }> = [];
  if (cash > 0) linesSpec.push({ code: '1101', debit: cash, credit: 0, desc: 'Saldo awal kas tunai' });
  if (bank > 0) linesSpec.push({ code: '1102', debit: bank, credit: 0, desc: 'Saldo awal rekening bank' });
  if (ewallet > 0) linesSpec.push({ code: '1103', debit: ewallet, credit: 0, desc: 'Saldo awal dompet digital' });
  if (inventory > 0) linesSpec.push({ code: '1301', debit: inventory, credit: 0, desc: 'Saldo awal persediaan' });
  if (receivables > 0) linesSpec.push({ code: '1201', debit: receivables, credit: 0, desc: 'Saldo awal piutang' });
  if (fixedAssets > 0) linesSpec.push({ code: '1501', debit: fixedAssets, credit: 0, desc: 'Saldo awal aset tetap' });
  if (accumDep > 0) linesSpec.push({ code: '1591', debit: 0, credit: accumDep, desc: 'Saldo awal akumulasi penyusutan' });
  if (payables > 0) linesSpec.push({ code: '2101', debit: 0, credit: payables, desc: 'Saldo awal utang usaha' });
  if (computedEquity > 0) linesSpec.push({ code: '3101', debit: 0, credit: computedEquity, desc: 'Modal awal usaha' });

  const periodKey = getPeriodKey(date);
  const existingPeriod = dataset.periods.find((p) => p.periodKey === periodKey);
  if (existingPeriod?.status === 'closed') {
    throw new AccountingError(`Periode ${periodKey} sudah ditutup dan terkunci.`);
  }

  // Remove any previous opening balance journal entry if updating before transactions
  const filteredTransactions = dataset.transactions.filter((t) => t.category !== 'saldo_awal');
  const filteredJournals = dataset.journalEntries.filter((j) => j.entryType !== 'opening');

  const txId = `tx_ob_${Date.now()}`;
  const jeId = `je_ob_${Date.now()}`;
  const now = new Date().toISOString();

  const lines = buildJournalLines(dataset.accounts, jeId, linesSpec);
  validateJournalBalanced(lines);

  const openingTx: StoredTransaction = {
    id: txId,
    businessId: dataset.business.id,
    referenceNo: 'SA-0001',
    date,
    category: 'saldo_awal',
    amount: totalAssets,
    paymentStatus: 'lunas',
    notes: 'Saldo awal pembukuan usaha',
    createdAt: now,
    status: 'posted',
    periodKey,
  };

  const openingJe: JournalEntry = {
    id: jeId,
    businessId: dataset.business.id,
    transactionId: txId,
    date,
    periodKey,
    referenceNo: 'SA-0001',
    description: 'Pencatatan Saldo Awal Pembukuan',
    entryType: 'opening',
    lines,
    totalDebit: sumLines(lines, 'debit'),
    totalCredit: sumLines(lines, 'credit'),
    createdAt: now,
  };

  const nextPeriods = ensurePeriodExists(dataset.periods, periodKey);

  // Sync opening fixed asset or debt if specified
  const nextDebts = [...dataset.debts.filter((d) => !d.id.startsWith('ob_'))];
  if (receivables > 0) {
    nextDebts.push({
      id: 'ob_ar',
      businessId: dataset.business.id,
      kind: 'receivable',
      transactionId: txId,
      referenceNo: 'SA-PIUTANG',
      contactName: 'Piutang Saldo Awal',
      date,
      totalAmount: receivables,
      paidAmount: 0,
      remainingAmount: receivables,
      status: 'belum_lunas',
      payments: [],
    });
  }
  if (payables > 0) {
    nextDebts.push({
      id: 'ob_ap',
      businessId: dataset.business.id,
      kind: 'payable',
      transactionId: txId,
      referenceNo: 'SA-UTANG',
      contactName: 'Utang Saldo Awal',
      date,
      totalAmount: payables,
      paidAmount: 0,
      remainingAmount: payables,
      status: 'belum_lunas',
      payments: [],
    });
  }

  return {
    ...dataset,
    business: {
      ...dataset.business,
      openingBalanceVerified: ob.verified,
      openingBalanceSkipped: false,
    },
    openingBalance: {
      ...ob,
      equity: computedEquity,
      skipped: false,
    },
    transactions: [openingTx, ...filteredTransactions],
    journalEntries: [openingJe, ...filteredJournals],
    debts: nextDebts,
    periods: nextPeriods,
  };
}

function getAccountName(accounts: ChartAccount[], code: string): string {
  const acc = accounts.find((a) => a.code === code);
  if (!acc) {
    throw new AccountingError(`Akun dengan kode ${code} tidak ditemukan dalam Bagan Akun.`);
  }
  return acc.name;
}

function buildJournalLines(
  accounts: ChartAccount[],
  journalEntryId: string,
  specs: Array<{ code: string; debit: number; credit: number; desc: string }>
): JournalLine[] {
  return specs
    .filter((s) => s.debit > 0 || s.credit > 0)
    .map((s, idx) => ({
      id: `${journalEntryId}_l${idx + 1}`,
      journalEntryId,
      accountCode: s.code,
      accountName: getAccountName(accounts, s.code),
      debit: assertValidRupiah(s.debit, `Debit ${s.code}`),
      credit: assertValidRupiah(s.credit, `Kredit ${s.code}`),
      description: s.desc,
    }));
}

function sumLines(lines: JournalLine[], side: 'debit' | 'credit'): number {
  return lines.reduce((acc, l) => acc + l[side], 0);
}

export function validateJournalBalanced(lines: JournalLine[]): void {
  if (lines.length < 2) {
    throw new AccountingError('Jurnal akuntansi wajib memiliki minimal 2 baris (debit dan kredit).');
  }
  const debit = sumLines(lines, 'debit');
  const credit = sumLines(lines, 'credit');
  if (debit <= 0 || credit <= 0) {
    throw new AccountingError('Total debit dan kredit jurnal harus lebih besar dari nol.');
  }
  if (debit !== credit) {
    throw new AccountingError(
      `Jurnal tidak seimbang: Total Debit (${formatRupiah(debit)}) != Total Kredit (${formatRupiah(credit)}).`
    );
  }
}

function ensurePeriodExists(periods: FinancialPeriod[], periodKey: string): FinancialPeriod[] {
  if (periods.some((p) => p.periodKey === periodKey)) {
    return periods;
  }
  return [...periods, { periodKey, status: 'open' as const }].sort((a, b) => a.periodKey.localeCompare(b.periodKey));
}

export function assertPeriodOpen(periods: FinancialPeriod[], periodKey: string): void {
  const found = periods.find((p) => p.periodKey === periodKey);
  if (found && found.status === 'closed') {
    throw new AccountingError(
      `Periode ${periodKey} sudah ditutup (Tutup Buku). Buka kembali periode melalui menu Tutup Buku oleh pengguna berwenang jika ingin melakukan koreksi.`
    );
  }
}

export function postTransaction(
  dataset: AccountingDataset,
  input: TransactionInput
): AccountingDataset {
  if (dataset.transactions.some((t) => t.id === input.id)) {
    throw new AccountingError('Transaksi ganda terdeteksi. ID transaksi sudah tercatat.');
  }
  const duplicateRef = dataset.transactions.find(
    (t) => t.referenceNo === input.referenceNo && t.status === 'posted' && !input.isReversalOf
  );
  if (duplicateRef) {
    throw new AccountingError(`Nomor transaksi ${input.referenceNo} sudah pernah dicatat.`);
  }

  const periodKey = getPeriodKey(input.date);
  assertPeriodOpen(dataset.periods, periodKey);

  const amount = assertValidRupiah(input.amount, 'Nominal transaksi');
  if (amount <= 0 && input.category !== 'koreksi_stok') {
    throw new AccountingError('Nominal transaksi harus lebih dari Rp0.');
  }

  const payAcc: PaymentAccountCode = input.paymentAccountCode ?? '1101';
  const now = new Date().toISOString();
  const jeId = `je_${input.id}`;

  let nextProducts = dataset.products.map((p) => ({ ...p }));
  let nextMovements = [...dataset.inventoryMovements];
  let nextDebts = dataset.debts.map((d) => ({ ...d, payments: [...d.payments] }));
  let nextAssets = dataset.fixedAssets.map((a) => ({ ...a }));

  const specs: Array<{ code: string; debit: number; credit: number; desc: string }> = [];
  let entryType: JournalEntry['entryType'] = 'automatic';
  let jeDescription = input.notes || input.category;

  switch (input.category) {
    case 'penjualan_tunai': {
      specs.push({ code: payAcc, debit: amount, credit: 0, desc: `Penerimaan ${input.notes || 'penjualan tunai'}` });
      specs.push({ code: '4101', debit: 0, credit: amount, desc: `Penjualan tunai ${input.referenceNo}` });

      if (input.items && input.items.length > 0) {
        let totalCogs = 0;
        for (const item of input.items) {
          if (item.productId) {
            const prod = nextProducts.find((p) => p.id === item.productId);
            if (!prod) throw new AccountingError(`Produk ${item.productName} tidak ditemukan.`);
            if (item.quantity <= 0) throw new AccountingError('Jumlah barang terjual harus > 0.');
            if (prod.stockQty < item.quantity) {
              throw new AccountingError(
                `Stok ${prod.name} tidak mencukupi (tersedia: ${prod.stockQty} ${prod.unit}, diminta: ${item.quantity}). Lakukan koreksi stok atau pembelian terlebih dahulu.`
              );
            }
            const cogs =
              item.quantity === prod.stockQty
                ? prod.totalValue
                : Math.round((prod.totalValue * item.quantity) / prod.stockQty);
            prod.stockQty -= item.quantity;
            prod.totalValue -= cogs;
            prod.averageCost = prod.stockQty > 0 ? Math.round(prod.totalValue / prod.stockQty) : prod.averageCost;
            totalCogs += cogs;

            nextMovements.push({
              id: `inv_${input.id}_${prod.id}`,
              businessId: dataset.business.id,
              productId: prod.id,
              productName: prod.name,
              transactionId: input.id,
              date: input.date,
              type: 'out',
              qtyDelta: -item.quantity,
              unitCost: item.quantity > 0 ? Math.round(cogs / item.quantity) : 0,
              totalCost: cogs,
              balanceQty: prod.stockQty,
              balanceValue: prod.totalValue,
              notes: `Penjualan ${input.referenceNo}`,
            });
          }
        }
        if (totalCogs > 0) {
          specs.push({ code: '5101', debit: totalCogs, credit: 0, desc: `HPP penjualan ${input.referenceNo}` });
          specs.push({ code: '1301', debit: 0, credit: totalCogs, desc: `Pengurangan persediaan ${input.referenceNo}` });
        }
      }
      break;
    }

    case 'penjualan_kredit': {
      const contactName = input.contactName?.trim() || 'Pelanggan';
      specs.push({ code: '1201', debit: amount, credit: 0, desc: `Piutang usaha - ${contactName}` });
      specs.push({ code: '4101', debit: 0, credit: amount, desc: `Penjualan kredit ${input.referenceNo}` });

      if (input.items && input.items.length > 0) {
        let totalCogs = 0;
        for (const item of input.items) {
          if (item.productId) {
            const prod = nextProducts.find((p) => p.id === item.productId);
            if (!prod) throw new AccountingError(`Produk ${item.productName} tidak ditemukan.`);
            if (item.quantity <= 0) throw new AccountingError('Jumlah barang terjual harus > 0.');
            if (prod.stockQty < item.quantity) {
              throw new AccountingError(
                `Stok ${prod.name} tidak mencukupi (tersedia: ${prod.stockQty} ${prod.unit}).`
              );
            }
            const cogs =
              item.quantity === prod.stockQty
                ? prod.totalValue
                : Math.round((prod.totalValue * item.quantity) / prod.stockQty);
            prod.stockQty -= item.quantity;
            prod.totalValue -= cogs;
            prod.averageCost = prod.stockQty > 0 ? Math.round(prod.totalValue / prod.stockQty) : prod.averageCost;
            totalCogs += cogs;

            nextMovements.push({
              id: `inv_${input.id}_${prod.id}`,
              businessId: dataset.business.id,
              productId: prod.id,
              productName: prod.name,
              transactionId: input.id,
              date: input.date,
              type: 'out',
              qtyDelta: -item.quantity,
              unitCost: item.quantity > 0 ? Math.round(cogs / item.quantity) : 0,
              totalCost: cogs,
              balanceQty: prod.stockQty,
              balanceValue: prod.totalValue,
              notes: `Penjualan kredit ${input.referenceNo}`,
            });
          }
        }
        if (totalCogs > 0) {
          specs.push({ code: '5101', debit: totalCogs, credit: 0, desc: `HPP penjualan kredit ${input.referenceNo}` });
          specs.push({ code: '1301', debit: 0, credit: totalCogs, desc: `Pengurangan persediaan ${input.referenceNo}` });
        }
      }

      nextDebts.push({
        id: `debt_ar_${input.id}`,
        businessId: dataset.business.id,
        kind: 'receivable',
        transactionId: input.id,
        referenceNo: input.referenceNo,
        contactId: input.contactId,
        contactName,
        date: input.date,
        dueDate: input.dueDate,
        totalAmount: amount,
        paidAmount: 0,
        remainingAmount: amount,
        status: 'belum_lunas',
        payments: [],
      });
      break;
    }

    case 'pembelian_barang_dagangan':
    case 'pembelian_bahan_baku': {
      const invAccount = input.category === 'pembelian_bahan_baku' ? '1302' : '1301';
      const creditAccount = input.paymentStatus === 'belum_lunas' ? '2101' : payAcc;
      specs.push({ code: invAccount, debit: amount, credit: 0, desc: `Pembelian persediaan ${input.referenceNo}` });
      specs.push({
        code: creditAccount,
        debit: 0,
        credit: amount,
        desc: input.paymentStatus === 'belum_lunas' ? `Utang pembelian ${input.contactName || ''}` : `Pembayaran pembelian ${input.referenceNo}`,
      });

      if (input.items && input.items.length > 0) {
        for (const item of input.items) {
          if (item.productId) {
            const prod = nextProducts.find((p) => p.id === item.productId);
            if (!prod) throw new AccountingError(`Produk ${item.productName} tidak ditemukan.`);
            if (item.quantity <= 0) throw new AccountingError('Jumlah pembelian harus > 0.');
            const lineCost = assertValidRupiah(item.subtotal, 'Subtotal pembelian');
            prod.stockQty += item.quantity;
            prod.totalValue += lineCost;
            prod.averageCost = Math.round(prod.totalValue / prod.stockQty);

            nextMovements.push({
              id: `inv_${input.id}_${prod.id}`,
              businessId: dataset.business.id,
              productId: prod.id,
              productName: prod.name,
              transactionId: input.id,
              date: input.date,
              type: 'in',
              qtyDelta: item.quantity,
              unitCost: Math.round(lineCost / item.quantity),
              totalCost: lineCost,
              balanceQty: prod.stockQty,
              balanceValue: prod.totalValue,
              notes: `Pembelian ${input.referenceNo}`,
            });
          }
        }
      }

      if (input.paymentStatus === 'belum_lunas') {
        nextDebts.push({
          id: `debt_ap_${input.id}`,
          businessId: dataset.business.id,
          kind: 'payable',
          transactionId: input.id,
          referenceNo: input.referenceNo,
          contactId: input.contactId,
          contactName: input.contactName?.trim() || 'Pemasok',
          date: input.date,
          dueDate: input.dueDate,
          totalAmount: amount,
          paidAmount: 0,
          remainingAmount: amount,
          status: 'belum_lunas',
          payments: [],
        });
      }
      break;
    }

    case 'biaya_operasional': {
      const expCode = input.expenseAccountCode || '6107';
      const creditAcc = input.paymentStatus === 'belum_lunas' ? '2102' : payAcc;
      specs.push({ code: expCode, debit: amount, credit: 0, desc: input.notes || 'Biaya operasional usaha' });
      specs.push({
        code: creditAcc,
        debit: 0,
        credit: amount,
        desc: input.paymentStatus === 'belum_lunas' ? 'Beban masih harus dibayar' : 'Pembayaran biaya operasional',
      });
      if (input.paymentStatus === 'belum_lunas') {
        nextDebts.push({
          id: `debt_ap_${input.id}`,
          businessId: dataset.business.id,
          kind: 'payable',
          transactionId: input.id,
          referenceNo: input.referenceNo,
          contactName: input.contactName?.trim() || 'Tagihan Biaya Usaha',
          date: input.date,
          dueDate: input.dueDate,
          totalAmount: amount,
          paidAmount: 0,
          remainingAmount: amount,
          status: 'belum_lunas',
          payments: [],
        });
      }
      break;
    }

    case 'penerimaan_piutang': {
      if (input.relatedDebtId) {
        const debt = nextDebts.find((d) => d.id === input.relatedDebtId && d.kind === 'receivable');
        if (!debt) throw new AccountingError('Data piutang tidak ditemukan.');
        if (amount > debt.remainingAmount) {
          throw new AccountingError(
            `Pembayaran (${formatRupiah(amount)}) melebihi sisa piutang (${formatRupiah(debt.remainingAmount)}).`
          );
        }
        debt.paidAmount += amount;
        debt.remainingAmount -= amount;
        debt.status = debt.remainingAmount === 0 ? 'lunas' : 'sebagian';
        debt.payments.push({
          id: `pay_${input.id}`,
          date: input.date,
          amount,
          transactionId: input.id,
          accountCode: payAcc,
        });
      }
      specs.push({ code: payAcc, debit: amount, credit: 0, desc: `Penerimaan pelunasan piutang ${input.contactName || ''}` });
      specs.push({ code: '1201', debit: 0, credit: amount, desc: 'Pengurangan piutang usaha' });
      break;
    }

    case 'pembayaran_utang': {
      let liabilityCode = '2101';
      if (input.relatedDebtId) {
        const debt = nextDebts.find((d) => d.id === input.relatedDebtId && d.kind === 'payable');
        if (!debt) throw new AccountingError('Data utang tidak ditemukan.');
        if (amount > debt.remainingAmount) {
          throw new AccountingError(
            `Pembayaran (${formatRupiah(amount)}) melebihi sisa utang (${formatRupiah(debt.remainingAmount)}).`
          );
        }
        const origTx = dataset.transactions.find((t) => t.id === debt.transactionId);
        if (origTx?.category === 'biaya_operasional') {
          liabilityCode = '2102';
        }
        debt.paidAmount += amount;
        debt.remainingAmount -= amount;
        debt.status = debt.remainingAmount === 0 ? 'lunas' : 'sebagian';
        debt.payments.push({
          id: `pay_${input.id}`,
          date: input.date,
          amount,
          transactionId: input.id,
          accountCode: payAcc,
        });
      }
      specs.push({ code: liabilityCode, debit: amount, credit: 0, desc: `Pembayaran utang ${input.contactName || ''}` });
      specs.push({ code: payAcc, debit: 0, credit: amount, desc: 'Pengeluaran pelunasan utang' });
      break;
    }

    case 'penerimaan_pinjaman': {
      specs.push({ code: payAcc, debit: amount, credit: 0, desc: 'Penerimaan dana pinjaman usaha' });
      specs.push({ code: '2201', debit: 0, credit: amount, desc: 'Utang pinjaman usaha' });
      break;
    }

    case 'pembayaran_pokok_pinjaman': {
      specs.push({ code: '2201', debit: amount, credit: 0, desc: 'Pembayaran pokok pinjaman' });
      specs.push({ code: payAcc, debit: 0, credit: amount, desc: 'Pengeluaran pokok pinjaman' });
      break;
    }

    case 'pembayaran_bunga': {
      specs.push({ code: '6201', debit: amount, credit: 0, desc: 'Beban bunga pinjaman' });
      specs.push({ code: payAcc, debit: 0, credit: amount, desc: 'Pembayaran bunga pinjaman' });
      break;
    }

    case 'tambahan_modal': {
      specs.push({ code: payAcc, debit: amount, credit: 0, desc: 'Setoran modal pemilik' });
      specs.push({ code: '3101', debit: 0, credit: amount, desc: 'Tambahan modal pemilik' });
      break;
    }

    case 'pengambilan_pribadi': {
      specs.push({ code: '3201', debit: amount, credit: 0, desc: 'Pengambilan uang pribadi (Prive)' });
      specs.push({ code: payAcc, debit: 0, credit: amount, desc: 'Pengeluaran prive pemilik' });
      break;
    }

    case 'pembelian_aset': {
      const creditAcc = input.paymentStatus === 'belum_lunas' ? '2101' : payAcc;
      const assetName = input.assetName?.trim() || input.notes || 'Peralatan Usaha';
      const usefulLife = Math.max(1, Math.round(input.assetUsefulLifeMonths || 24));
      specs.push({ code: '1501', debit: amount, credit: 0, desc: `Pembelian aset tetap: ${assetName}` });
      specs.push({ code: creditAcc, debit: 0, credit: amount, desc: `Pembayaran pembelian aset ${assetName}` });

      nextAssets.push({
        id: input.assetId || `asset_${input.id}`,
        businessId: dataset.business.id,
        name: assetName,
        acquisitionDate: input.date,
        readyDate: input.date,
        acquisitionCost: amount,
        usefulLifeMonths: usefulLife,
        depreciationMethod: 'straight_line_no_residual',
        accumulatedDepreciation: 0,
        bookValue: amount,
        status: 'active',
      });

      if (input.paymentStatus === 'belum_lunas') {
        nextDebts.push({
          id: `debt_ap_${input.id}`,
          businessId: dataset.business.id,
          kind: 'payable',
          transactionId: input.id,
          referenceNo: input.referenceNo,
          contactName: input.contactName?.trim() || 'Penjual Aset',
          date: input.date,
          dueDate: input.dueDate,
          totalAmount: amount,
          paidAmount: 0,
          remainingAmount: amount,
          status: 'belum_lunas',
          payments: [],
        });
      }
      break;
    }

    case 'penjualan_aset': {
      const asset = nextAssets.find((a) => a.id === input.assetId && a.status === 'active');
      if (!asset) throw new AccountingError('Aset tetap aktif yang akan dijual tidak ditemukan.');
      const salePrice = amount;
      const accum = asset.accumulatedDepreciation;
      const origCost = asset.acquisitionCost;
      const bookVal = origCost - accum;
      const gainOrLoss = salePrice - bookVal;

      specs.push({ code: payAcc, debit: salePrice, credit: 0, desc: `Hasil pelepasan aset ${asset.name}` });
      if (accum > 0) {
        specs.push({ code: '1591', debit: accum, credit: 0, desc: `Hapus akumulasi penyusutan ${asset.name}` });
      }
      specs.push({ code: '1501', debit: 0, credit: origCost, desc: `Hapus harga perolehan ${asset.name}` });
      if (gainOrLoss > 0) {
        specs.push({ code: '4201', debit: 0, credit: gainOrLoss, desc: `Keuntungan pelepasan aset ${asset.name}` });
      } else if (gainOrLoss < 0) {
        specs.push({ code: '6107', debit: Math.abs(gainOrLoss), credit: 0, desc: `Kerugian pelepasan aset ${asset.name}` });
      }

      asset.status = 'disposed';
      asset.disposedDate = input.date;
      asset.bookValue = 0;
      break;
    }

    case 'transfer_antar_rekening': {
      const target = input.targetAccountCode || '1102';
      if (target === payAcc) {
        throw new AccountingError('Rekening asal dan rekening tujuan transfer tidak boleh sama.');
      }
      specs.push({ code: target, debit: amount, credit: 0, desc: `Transfer masuk dari ${getAccountName(dataset.accounts, payAcc)}` });
      specs.push({ code: payAcc, debit: 0, credit: amount, desc: `Transfer keluar ke ${getAccountName(dataset.accounts, target)}` });
      break;
    }

    case 'retur_penjualan': {
      const creditAcc = input.paymentStatus === 'belum_lunas' ? '1201' : payAcc;
      specs.push({ code: '4102', debit: amount, credit: 0, desc: `Retur penjualan ${input.referenceNo}` });
      specs.push({ code: creditAcc, debit: 0, credit: amount, desc: 'Pengembalian dana / pengurangan piutang retur' });

      if (input.items && input.items.length > 0) {
        let returnedCost = 0;
        for (const item of input.items) {
          if (item.productId) {
            const prod = nextProducts.find((p) => p.id === item.productId);
            if (prod && item.quantity > 0) {
              const costPerUnit = prod.averageCost > 0 ? prod.averageCost : item.unitPrice;
              const costVal = costPerUnit * item.quantity;
              prod.stockQty += item.quantity;
              prod.totalValue += costVal;
              prod.averageCost = prod.stockQty > 0 ? Math.round(prod.totalValue / prod.stockQty) : costPerUnit;
              returnedCost += costVal;

              nextMovements.push({
                id: `inv_${input.id}_${prod.id}`,
                businessId: dataset.business.id,
                productId: prod.id,
                productName: prod.name,
                transactionId: input.id,
                date: input.date,
                type: 'return_in',
                qtyDelta: item.quantity,
                unitCost: costPerUnit,
                totalCost: costVal,
                balanceQty: prod.stockQty,
                balanceValue: prod.totalValue,
                notes: `Retur penjualan ${input.referenceNo}`,
              });
            }
          }
        }
        if (returnedCost > 0) {
          specs.push({ code: '1301', debit: returnedCost, credit: 0, desc: 'Barang retur kembali ke stok' });
          specs.push({ code: '5101', debit: 0, credit: returnedCost, desc: 'Pembalikan HPP atas retur penjualan' });
        }
      }
      break;
    }

    case 'retur_pembelian': {
      const debitAcc = input.paymentStatus === 'belum_lunas' ? '2101' : payAcc;
      specs.push({ code: debitAcc, debit: amount, credit: 0, desc: `Retur pembelian ${input.referenceNo}` });
      specs.push({ code: '1301', debit: 0, credit: amount, desc: 'Pengurangan persediaan retur pembelian' });
      if (input.items && input.items.length > 0) {
        for (const item of input.items) {
          if (item.productId) {
            const prod = nextProducts.find((p) => p.id === item.productId);
            if (prod && item.quantity > 0) {
              if (prod.stockQty < item.quantity) {
                throw new AccountingError(`Stok ${prod.name} tidak mencukupi untuk retur pembelian.`);
              }
              const deductVal = Math.min(prod.totalValue, item.subtotal);
              prod.stockQty -= item.quantity;
              prod.totalValue -= deductVal;
              prod.averageCost = prod.stockQty > 0 ? Math.round(prod.totalValue / prod.stockQty) : prod.averageCost;

              nextMovements.push({
                id: `inv_${input.id}_${prod.id}`,
                businessId: dataset.business.id,
                productId: prod.id,
                productName: prod.name,
                transactionId: input.id,
                date: input.date,
                type: 'return_out',
                qtyDelta: -item.quantity,
                unitCost: Math.round(deductVal / item.quantity),
                totalCost: deductVal,
                balanceQty: prod.stockQty,
                balanceValue: prod.totalValue,
                notes: `Retur pembelian ${input.referenceNo}`,
              });
            }
          }
        }
      }
      break;
    }

    case 'pendapatan_lain': {
      specs.push({ code: payAcc, debit: amount, credit: 0, desc: input.notes || 'Penerimaan pendapatan lain' });
      specs.push({ code: '4201', debit: 0, credit: amount, desc: input.notes || 'Pendapatan lain-lain' });
      break;
    }

    case 'pajak_penghasilan': {
      const creditAcc = input.paymentStatus === 'belum_lunas' ? '2103' : payAcc;
      specs.push({ code: '6301', debit: amount, credit: 0, desc: 'Beban pajak penghasilan usaha' });
      specs.push({ code: creditAcc, debit: 0, credit: amount, desc: input.paymentStatus === 'belum_lunas' ? 'Utang pajak penghasilan' : 'Pembayaran pajak penghasilan' });
      break;
    }

    case 'transaksi_penyesuaian': {
      entryType = 'adjusting';
      if (!input.adjustmentDebitCode || !input.adjustmentCreditCode) {
        throw new AccountingError('Akun debit dan kredit penyesuaian wajib dipilih.');
      }
      if (input.adjustmentDebitCode === input.adjustmentCreditCode) {
        throw new AccountingError('Akun debit dan kredit penyesuaian tidak boleh sama.');
      }
      specs.push({ code: input.adjustmentDebitCode, debit: amount, credit: 0, desc: input.notes || 'Jurnal penyesuaian' });
      specs.push({ code: input.adjustmentCreditCode, debit: 0, credit: amount, desc: input.notes || 'Jurnal penyesuaian' });
      break;
    }

    case 'penyusutan_aset': {
      entryType = 'adjusting';
      if (input.assetId) {
        const asset = nextAssets.find((a) => a.id === input.assetId && a.status === 'active');
        if (!asset) throw new AccountingError('Aset tetap aktif tidak ditemukan.');
        if (asset.lastDepreciatedPeriod === periodKey) {
          throw new AccountingError(`Penyusutan aset "${asset.name}" untuk periode ${periodKey} sudah dicatat. Duplikasi dicegah.`);
        }
        const remainingBook = asset.acquisitionCost - asset.accumulatedDepreciation;
        if (remainingBook <= 0) {
          throw new AccountingError(`Aset "${asset.name}" sudah habis disusutkan.`);
        }
        const actualDep = Math.min(amount, remainingBook);
        asset.accumulatedDepreciation += actualDep;
        asset.bookValue = asset.acquisitionCost - asset.accumulatedDepreciation;
        asset.lastDepreciatedPeriod = periodKey;

        specs.push({ code: '6108', debit: actualDep, credit: 0, desc: `Beban penyusutan ${asset.name} (${periodKey})` });
        specs.push({ code: '1591', debit: 0, credit: actualDep, desc: `Akumulasi penyusutan ${asset.name}` });
        jeDescription = `Penyusutan ${asset.name} periode ${periodKey}`;
      } else {
        specs.push({ code: '6108', debit: amount, credit: 0, desc: input.notes || `Beban penyusutan (${periodKey})` });
        specs.push({ code: '1591', debit: 0, credit: amount, desc: 'Akumulasi penyusutan aset tetap' });
      }
      break;
    }

    case 'koreksi_stok': {
      entryType = 'adjusting';
      if (!input.items || input.items.length === 0 || !input.items[0].productId) {
        throw new AccountingError('Pilih produk untuk koreksi stok.');
      }
      const item = input.items[0];
      const prod = nextProducts.find((p) => p.id === item.productId);
      if (!prod) throw new AccountingError('Produk tidak ditemukan.');
      const diffQty = item.quantity - prod.stockQty;
      if (diffQty === 0) {
        throw new AccountingError('Jumlah fisik sama dengan catatan sistem, tidak ada selisih.');
      }
      const unitCost = prod.averageCost > 0 ? prod.averageCost : item.unitPrice;
      const diffVal = Math.abs(diffQty) * unitCost;
      if (diffQty > 0) {
        prod.stockQty += diffQty;
        prod.totalValue += diffVal;
        specs.push({ code: '1301', debit: diffVal, credit: 0, desc: `Penyesuaian stok opname lebih: ${prod.name}` });
        specs.push({ code: '5101', debit: 0, credit: diffVal, desc: `Koreksi HPP stok lebih: ${prod.name}` });
      } else {
        const deduct = Math.min(prod.totalValue, diffVal);
        prod.stockQty += diffQty;
        prod.totalValue -= deduct;
        specs.push({ code: '5101', debit: deduct, credit: 0, desc: `Selisih stok opname kurang: ${prod.name}` });
        specs.push({ code: '1301', debit: 0, credit: deduct, desc: `Pengurangan persediaan opname: ${prod.name}` });
      }
      prod.averageCost = prod.stockQty > 0 ? Math.round(prod.totalValue / prod.stockQty) : unitCost;
      nextMovements.push({
        id: `inv_${input.id}_${prod.id}`,
        businessId: dataset.business.id,
        productId: prod.id,
        productName: prod.name,
        transactionId: input.id,
        date: input.date,
        type: 'opname',
        qtyDelta: diffQty,
        unitCost,
        totalCost: diffVal,
        balanceQty: prod.stockQty,
        balanceValue: prod.totalValue,
        notes: input.notes || 'Stok opname',
      });
      break;
    }

    default:
      throw new AccountingError(`Kategori transaksi tidak dikenali: ${input.category}`);
  }

  const lines = buildJournalLines(dataset.accounts, jeId, specs);
  validateJournalBalanced(lines);

  const storedTx: StoredTransaction = {
    ...input,
    amount,
    createdAt: now,
    status: 'posted',
    periodKey,
  };

  const journalEntry: JournalEntry = {
    id: jeId,
    businessId: dataset.business.id,
    transactionId: input.id,
    date: input.date,
    periodKey,
    referenceNo: input.referenceNo,
    description: jeDescription,
    entryType,
    lines,
    totalDebit: sumLines(lines, 'debit'),
    totalCredit: sumLines(lines, 'credit'),
    createdAt: now,
  };

  return {
    ...dataset,
    transactions: [...dataset.transactions, storedTx],
    journalEntries: [...dataset.journalEntries, journalEntry],
    products: nextProducts,
    inventoryMovements: nextMovements,
    debts: nextDebts,
    fixedAssets: nextAssets,
    periods: ensurePeriodExists(dataset.periods, periodKey),
  };
}

export function reverseTransaction(
  dataset: AccountingDataset,
  transactionId: string,
  reason = 'Koreksi / Pembatalan transaksi'
): AccountingDataset {
  const tx = dataset.transactions.find((t) => t.id === transactionId);
  if (!tx) throw new AccountingError('Transaksi tidak ditemukan.');
  if (tx.status === 'reversed') throw new AccountingError('Transaksi sudah pernah dibatalkan/dibalik.');
  assertPeriodOpen(dataset.periods, tx.periodKey);

  const origJe = dataset.journalEntries.find((j) => j.transactionId === transactionId);
  if (!origJe) throw new AccountingError('Jurnal transaksi asal tidak ditemukan.');

  const now = new Date().toISOString();
  const revId = `rev_${tx.id}_${Date.now()}`;
  const revJeId = `je_${revId}`;

  const reversedLines: JournalLine[] = origJe.lines.map((l, idx) => ({
    id: `${revJeId}_l${idx + 1}`,
    journalEntryId: revJeId,
    accountCode: l.accountCode,
    accountName: l.accountName,
    debit: l.credit,
    credit: l.debit,
    description: `Pembalikan: ${l.description}`,
  }));
  validateJournalBalanced(reversedLines);

  const revTx: StoredTransaction = {
    ...tx,
    id: revId,
    referenceNo: `REV-${tx.referenceNo}`,
    notes: `${reason} (Ref: ${tx.referenceNo})`,
    isReversalOf: tx.id,
    createdAt: now,
    status: 'posted',
  };

  const revJe: JournalEntry = {
    id: revJeId,
    businessId: dataset.business.id,
    transactionId: revId,
    date: tx.date,
    periodKey: tx.periodKey,
    referenceNo: revTx.referenceNo,
    description: `Jurnal Pembalik — ${origJe.description}`,
    entryType: 'reversal',
    lines: reversedLines,
    totalDebit: sumLines(reversedLines, 'debit'),
    totalCredit: sumLines(reversedLines, 'credit'),
    createdAt: now,
  };

  // Also reverse inventory movements tied to this tx if any
  const nextProducts = dataset.products.map((p) => ({ ...p }));
  const nextMovements = [...dataset.inventoryMovements];
  const txMovements = dataset.inventoryMovements.filter((m) => m.transactionId === tx.id);
  for (const m of txMovements) {
    const prod = nextProducts.find((p) => p.id === m.productId);
    if (prod) {
      prod.stockQty = Math.max(0, prod.stockQty - m.qtyDelta);
      prod.totalValue = Math.max(0, prod.totalValue + (m.qtyDelta < 0 ? m.totalCost : -m.totalCost));
      prod.averageCost = prod.stockQty > 0 ? Math.round(prod.totalValue / prod.stockQty) : prod.averageCost;
      nextMovements.push({
        id: `inv_${revId}_${prod.id}`,
        businessId: dataset.business.id,
        productId: prod.id,
        productName: prod.name,
        transactionId: revId,
        date: tx.date,
        type: 'opname',
        qtyDelta: -m.qtyDelta,
        unitCost: m.unitCost,
        totalCost: m.totalCost,
        balanceQty: prod.stockQty,
        balanceValue: prod.totalValue,
        notes: `Pembalikan stok ${tx.referenceNo}`,
      });
    }
  }

  return {
    ...dataset,
    transactions: dataset.transactions
      .map((t) => (t.id === tx.id ? { ...t, status: 'reversed' as const } : t))
      .concat(revTx),
    journalEntries: [...dataset.journalEntries, revJe],
    products: nextProducts,
    inventoryMovements: nextMovements,
  };
}

export function calculateMonthlyDepreciation(asset: FixedAsset): number {
  if (asset.status !== 'active') return 0;
  const remaining = asset.acquisitionCost - asset.accumulatedDepreciation;
  if (remaining <= 0) return 0;
  const monthly = Math.round(asset.acquisitionCost / Math.max(1, asset.usefulLifeMonths));
  return Math.min(monthly, remaining);
}

export function runMonthlyDepreciation(
  dataset: AccountingDataset,
  periodKey: string,
  date: string
): { dataset: AccountingDataset; processedCount: number } {
  assertPeriodOpen(dataset.periods, periodKey);
  let current = dataset;
  let processedCount = 0;

  for (const asset of current.fixedAssets) {
    if (asset.status !== 'active') continue;
    if (asset.lastDepreciatedPeriod === periodKey) continue;
    if (asset.readyDate.slice(0, 7) > periodKey) continue;

    const depAmount = calculateMonthlyDepreciation(asset);
    if (depAmount <= 0) continue;

    current = postTransaction(current, {
      id: `dep_${asset.id}_${periodKey}`,
      businessId: current.business.id,
      referenceNo: `DEP-${periodKey}-${asset.id.slice(-4).toUpperCase()}`,
      date,
      category: 'penyusutan_aset',
      amount: depAmount,
      paymentStatus: 'lunas',
      assetId: asset.id,
      notes: `Penyusutan otomatis ${asset.name} periode ${periodKey}`,
    });
    processedCount++;
  }

  return { dataset: current, processedCount };
}

export function closePeriod(
  dataset: AccountingDataset,
  periodKey: string,
  closedBy: string,
  checklistCompleted: string[]
): AccountingDataset {
  const bs = generateBalanceSheet(dataset, `${periodKey}-31`);
  if (!bs.isBalanced) {
    throw new AccountingError('Neraca belum seimbang. Periksa jurnal sebelum menutup buku.');
  }

  const nextPeriods = ensurePeriodExists(dataset.periods, periodKey).map((p) =>
    p.periodKey === periodKey
      ? {
          ...p,
          status: 'closed' as const,
          closedAt: new Date().toISOString(),
          closedBy,
          checklistCompleted,
        }
      : p
  );

  return {
    ...dataset,
    periods: nextPeriods,
  };
}

export function reopenPeriod(
  dataset: AccountingDataset,
  periodKey: string,
  reason: string
): AccountingDataset {
  const nextPeriods = dataset.periods.map((p) =>
    p.periodKey === periodKey
      ? {
          ...p,
          status: 'reopened' as const,
          notes: `Dibuka kembali: ${reason} (${new Date().toISOString()})`,
        }
      : p
  );
  return {
    ...dataset,
    periods: nextPeriods,
  };
}

// ==========================================
// LEDGER, TRIAL BALANCE & REPORTING ENGINE
// ==========================================

export function filterJournalsByDateRange(
  journalEntries: JournalEntry[],
  startDate?: string,
  endDate?: string
): JournalEntry[] {
  return journalEntries.filter((je) => {
    if (startDate && je.date < startDate) return false;
    if (endDate && je.date > endDate) return false;
    return true;
  });
}

export function getAccountBalances(
  accounts: ChartAccount[],
  journalEntries: JournalEntry[],
  upToDate?: string
): Record<string, { debit: number; credit: number; balance: number }> {
  const result: Record<string, { debit: number; credit: number; balance: number }> = {};
  for (const acc of accounts) {
    result[acc.code] = { debit: 0, credit: 0, balance: 0 };
  }

  const entries = upToDate
    ? journalEntries.filter((je) => je.date <= upToDate)
    : journalEntries;

  for (const je of entries) {
    for (const line of je.lines) {
      if (!result[line.accountCode]) {
        result[line.accountCode] = { debit: 0, credit: 0, balance: 0 };
      }
      result[line.accountCode].debit += line.debit;
      result[line.accountCode].credit += line.credit;
    }
  }

  for (const acc of accounts) {
    const rec = result[acc.code];
    rec.balance = acc.normalBalance === 'debit' ? rec.debit - rec.credit : rec.credit - rec.debit;
  }

  return result;
}

export function generateGeneralLedger(
  dataset: AccountingDataset,
  startDate?: string,
  endDate?: string
): AccountLedger[] {
  const sorted = [...dataset.journalEntries].sort((a, b) =>
    a.date === b.date ? a.createdAt.localeCompare(b.createdAt) : a.date.localeCompare(b.date)
  );

  return dataset.accounts
    .map((account) => {
      let runningBalance = 0;
      let openingBalance = 0;
      let totalDebit = 0;
      let totalCredit = 0;
      const rows: AccountLedger['rows'] = [];

      for (const je of sorted) {
        for (const line of je.lines) {
          if (line.accountCode !== account.code) continue;
          const delta =
            account.normalBalance === 'debit' ? line.debit - line.credit : line.credit - line.debit;

          if (startDate && je.date < startDate) {
            openingBalance += delta;
            runningBalance += delta;
            continue;
          }
          if (endDate && je.date > endDate) {
            continue;
          }

          runningBalance += delta;
          totalDebit += line.debit;
          totalCredit += line.credit;
          rows.push({
            date: je.date,
            referenceNo: je.referenceNo,
            description: line.description || je.description,
            debit: line.debit,
            credit: line.credit,
            runningBalance,
            transactionId: je.transactionId,
          });
        }
      }

      return {
        account,
        openingBalance,
        totalDebit,
        totalCredit,
        endingBalance: runningBalance,
        rows,
      };
    })
    .filter((l) => l.rows.length > 0 || l.openingBalance !== 0);
}

export function generateTrialBalance(
  dataset: AccountingDataset,
  upToDate?: string
): { rows: TrialBalanceRow[]; totalDebit: number; totalCredit: number; isBalanced: boolean } {
  const balances = getAccountBalances(dataset.accounts, dataset.journalEntries, upToDate);
  const rows: TrialBalanceRow[] = [];
  let totalDebit = 0;
  let totalCredit = 0;

  for (const acc of dataset.accounts) {
    const rec = balances[acc.code];
    if (!rec || (rec.debit === 0 && rec.credit === 0)) continue;
    const net = rec.debit - rec.credit;
    const debit = net > 0 ? net : 0;
    const credit = net < 0 ? Math.abs(net) : 0;
    totalDebit += debit;
    totalCredit += credit;
    rows.push({
      code: acc.code,
      name: acc.name,
      type: acc.type,
      debit,
      credit,
    });
  }

  return {
    rows,
    totalDebit,
    totalCredit,
    isBalanced: totalDebit === totalCredit,
  };
}

export function generateIncomeStatement(
  dataset: AccountingDataset,
  startDate?: string,
  endDate?: string,
  periodLabel = 'Periode Berjalan',
  comparativeRange?: { startDate: string; endDate: string; label: string }
): IncomeStatement {
  const filtered = filterJournalsByDateRange(dataset.journalEntries, startDate, endDate);
  const balances = getAccountBalances(dataset.accounts, filtered);

  const revenue = balances['4101']?.balance ?? 0;
  const salesReturns = balances['4102']?.balance ?? 0;
  const netSales = revenue - salesReturns;
  const otherIncome = balances['4201']?.balance ?? 0;

  const cogs =
    (balances['5101']?.balance ?? 0) +
    (balances['5102']?.balance ?? 0) +
    (balances['5103']?.balance ?? 0);

  const grossProfit = netSales - cogs;

  const operatingExpenses = dataset.accounts
    .filter((a) => a.type === 'expense' && a.code.startsWith('61'))
    .map((a) => ({
      code: a.code,
      name: a.name,
      amount: balances[a.code]?.balance ?? 0,
    }))
    .filter((e) => e.amount !== 0);

  const totalOperatingExpenses = operatingExpenses.reduce((acc, e) => acc + e.amount, 0);
  const interestExpense = balances['6201']?.balance ?? 0;
  const taxExpense = balances['6301']?.balance ?? 0;
  const totalExpenses = totalOperatingExpenses + interestExpense + taxExpense;
  const netProfit = grossProfit + otherIncome - totalExpenses;

  let comparative: IncomeStatement['comparative'];
  if (comparativeRange) {
    const compEntries = filterJournalsByDateRange(
      dataset.journalEntries,
      comparativeRange.startDate,
      comparativeRange.endDate
    );
    if (compEntries.length === 0) {
      comparative = { periodLabel: comparativeRange.label, available: false };
    } else {
      const compStmt = generateIncomeStatement(
        dataset,
        comparativeRange.startDate,
        comparativeRange.endDate,
        comparativeRange.label
      );
      comparative = {
        periodLabel: comparativeRange.label,
        available: true,
        netSales: compStmt.netSales,
        cogs: compStmt.cogs,
        grossProfit: compStmt.grossProfit,
        totalExpenses: compStmt.totalExpenses,
        netProfit: compStmt.netProfit,
      };
    }
  }

  return {
    periodLabel,
    revenue,
    salesReturns,
    netSales,
    otherIncome,
    cogs,
    grossProfit,
    operatingExpenses,
    totalOperatingExpenses,
    interestExpense,
    taxExpense,
    totalExpenses,
    netProfit,
    comparative,
  };
}

export function generateBalanceSheet(
  dataset: AccountingDataset,
  asOfDate: string,
  comparativeAsOfDate?: string
): BalanceSheet {
  const balances = getAccountBalances(dataset.accounts, dataset.journalEntries, asOfDate);

  const cashAccounts = ['1101', '1102', '1103'].map((code) => ({
    code,
    name: getAccountName(dataset.accounts, code),
    amount: balances[code]?.balance ?? 0,
  }));
  const cashAndBank = cashAccounts.reduce((acc, c) => acc + c.amount, 0);
  const receivables = balances['1201']?.balance ?? 0;
  const otherCurrentAssets = (balances['1202']?.balance ?? 0) + (balances['1203']?.balance ?? 0);
  const inventory =
    (balances['1301']?.balance ?? 0) +
    (balances['1302']?.balance ?? 0) +
    (balances['1303']?.balance ?? 0) +
    (balances['1304']?.balance ?? 0);

  const totalCurrentAssets = cashAndBank + receivables + otherCurrentAssets + inventory;

  const fixedAssetsCost = balances['1501']?.balance ?? 0;
  const accumulatedDepreciation = balances['1591']?.balance ?? 0;
  const fixedAssetsNet = fixedAssetsCost - accumulatedDepreciation;
  const totalAssets = totalCurrentAssets + fixedAssetsNet;

  const accountsPayable = balances['2101']?.balance ?? 0;
  const accruedAndTaxPayable = (balances['2102']?.balance ?? 0) + (balances['2103']?.balance ?? 0);
  const loansPayable = balances['2201']?.balance ?? 0;
  const totalLiabilities = accountsPayable + accruedAndTaxPayable + loansPayable;

  // Cumulative Net Profit up to asOfDate from nominal accounts
  const incomeUpToDate = generateIncomeStatement(dataset, undefined, asOfDate);
  const ownerCapital = balances['3101']?.balance ?? 0;
  const retainedEarnings = balances['3102']?.balance ?? 0;
  const drawings = balances['3201']?.balance ?? 0;
  const currentNetProfit = incomeUpToDate.netProfit;

  const totalEquity = ownerCapital + retainedEarnings + currentNetProfit - drawings;
  const totalLiabilitiesAndEquity = totalLiabilities + totalEquity;

  let comparative: BalanceSheet['comparative'];
  if (comparativeAsOfDate) {
    const hasPriorEntries = dataset.journalEntries.some((je) => je.date <= comparativeAsOfDate);
    if (!hasPriorEntries) {
      comparative = { asOfDate: comparativeAsOfDate, available: false };
    } else {
      const priorBs = generateBalanceSheet(dataset, comparativeAsOfDate);
      comparative = {
        asOfDate: comparativeAsOfDate,
        available: true,
        totalAssets: priorBs.assets.totalAssets,
        totalLiabilities: priorBs.liabilities.totalLiabilities,
        totalEquity: priorBs.equity.totalEquity,
      };
    }
  }

  return {
    asOfDate,
    assets: {
      cashAndBank,
      cashBreakdown: cashAccounts,
      receivables,
      otherCurrentAssets,
      inventory,
      totalCurrentAssets,
      fixedAssetsCost,
      accumulatedDepreciation,
      fixedAssetsNet,
      totalAssets,
    },
    liabilities: {
      accountsPayable,
      accruedAndTaxPayable,
      loansPayable,
      totalLiabilities,
    },
    equity: {
      ownerCapital,
      retainedEarnings,
      currentNetProfit,
      drawings,
      totalEquity,
    },
    totalLiabilitiesAndEquity,
    isBalanced: totalAssets === totalLiabilitiesAndEquity,
    comparative,
  };
}

export function generateCashFlowStatement(
  dataset: AccountingDataset,
  startDate?: string,
  endDate?: string,
  periodLabel = 'Periode Berjalan'
): CashFlowStatement {
  const cashCodes = new Set(['1101', '1102', '1103']);

  const beginningEntries = startDate
    ? dataset.journalEntries.filter((je) => je.date < startDate)
    : [];
  let beginningCash = 0;
  for (const je of beginningEntries) {
    for (const line of je.lines) {
      if (cashCodes.has(line.accountCode)) {
        beginningCash += line.debit - line.credit;
      }
    }
  }

  const periodEntries = filterJournalsByDateRange(dataset.journalEntries, startDate, endDate);

  let operatingInflows = 0;
  let operatingOutflows = 0;
  let investingInflows = 0;
  let investingOutflows = 0;
  let financingInflows = 0;
  let financingOutflows = 0;

  for (const je of periodEntries) {
    const cashLines = je.lines.filter((l) => cashCodes.has(l.accountCode));
    if (cashLines.length === 0) continue;

    const netCashForEntry = cashLines.reduce((acc, l) => acc + l.debit - l.credit, 0);
    if (netCashForEntry === 0) continue; // e.g., transfer antar rekening

    const nonCashCodes = je.lines
      .filter((l) => !cashCodes.has(l.accountCode))
      .map((l) => l.accountCode);

    // Classify deterministically by counter-account
    let activity: 'operating' | 'investing' | 'financing' = 'operating';
    if (nonCashCodes.some((c) => c === '1501')) {
      activity = 'investing';
    } else if (nonCashCodes.some((c) => c === '3101' || c === '3201' || c === '2201')) {
      activity = 'financing';
    }

    if (activity === 'operating') {
      if (netCashForEntry > 0) operatingInflows += netCashForEntry;
      else operatingOutflows += Math.abs(netCashForEntry);
    } else if (activity === 'investing') {
      if (netCashForEntry > 0) investingInflows += netCashForEntry;
      else investingOutflows += Math.abs(netCashForEntry);
    } else {
      if (netCashForEntry > 0) financingInflows += netCashForEntry;
      else financingOutflows += Math.abs(netCashForEntry);
    }
  }

  const operatingNet = operatingInflows - operatingOutflows;
  const investingNet = investingInflows - investingOutflows;
  const financingNet = financingInflows - financingOutflows;
  const netCashChange = operatingNet + investingNet + financingNet;
  const endingCash = beginningCash + netCashChange;

  return {
    periodLabel,
    operatingInflows,
    operatingOutflows,
    operatingNet,
    investingInflows,
    investingOutflows,
    investingNet,
    financingInflows,
    financingOutflows,
    financingNet,
    netCashChange,
    beginningCash,
    endingCash,
  };
}

export function generateEquityChangeStatement(
  dataset: AccountingDataset,
  startDate?: string,
  endDate?: string,
  periodLabel = 'Periode Berjalan'
): EquityChangeStatement {
  const beforeEntries = startDate
    ? dataset.journalEntries.filter((je) => je.date < startDate)
    : [];
  const beforeBal = getAccountBalances(dataset.accounts, beforeEntries);
  const beforeIncome = startDate
    ? generateIncomeStatement(dataset, undefined, getDayBefore(startDate)).netProfit
    : 0;
  const beginningEquity =
    (beforeBal['3101']?.balance ?? 0) +
    (beforeBal['3102']?.balance ?? 0) +
    beforeIncome -
    (beforeBal['3201']?.balance ?? 0);

  const periodEntries = filterJournalsByDateRange(dataset.journalEntries, startDate, endDate);
  const periodBal = getAccountBalances(dataset.accounts, periodEntries);
  const capitalInjections = periodBal['3101']?.balance ?? 0;
  const drawings = periodBal['3201']?.balance ?? 0;
  const netProfit = generateIncomeStatement(dataset, startDate, endDate).netProfit;
  const endingEquity = beginningEquity + capitalInjections + netProfit - drawings;

  return {
    periodLabel,
    beginningEquity,
    capitalInjections,
    netProfit,
    drawings,
    endingEquity,
  };
}

function getDayBefore(dateStr: string): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

export function generateFinancialHealthMetrics(
  dataset: AccountingDataset,
  todayStr: string
): FinancialHealthMetrics {
  const income = generateIncomeStatement(dataset);
  const bs = generateBalanceSheet(dataset, todayStr);

  const grossMarginPct =
    income.netSales > 0 ? Math.round((income.grossProfit / income.netSales) * 1000) / 10 : null;
  const netMarginPct =
    income.netSales > 0 ? Math.round((income.netProfit / income.netSales) * 1000) / 10 : null;

  const openReceivables = dataset.debts.filter((d) => d.kind === 'receivable' && d.remainingAmount > 0);
  const openPayables = dataset.debts.filter((d) => d.kind === 'payable' && d.remainingAmount > 0);

  const overdueReceivablesCount = openReceivables.filter((d) => d.dueDate && d.dueDate < todayStr).length;
  const overduePayablesCount = openPayables.filter((d) => d.dueDate && d.dueDate < todayStr).length;

  const insights: HealthInsight[] = [];

  if (income.netSales === 0 && dataset.transactions.length === 0) {
    insights.push({
      id: 'empty',
      title: 'Belum Ada Transaksi Penjualan',
      message: 'Mulai catat penjualan atau pembelian harian untuk melihat analisis kesehatan usaha secara menyeluruh.',
      severity: 'info',
    });
  }

  if (income.netProfit > 0 && bs.assets.receivables > 0) {
    insights.push({
      id: 'profit_vs_ar',
      title: 'Keuntungan Sebagian Masih Berupa Piutang',
      message:
        'Usaha Anda menghasilkan keuntungan, tetapi sebagian uang masih berbentuk piutang pelanggan. Pantau penagihan agar kas tetap lancar.',
      severity: 'info',
    });
  }

  if (bs.assets.inventory > 0 && bs.assets.cashAndBank < bs.assets.inventory) {
    insights.push({
      id: 'inventory_vs_cash',
      title: 'Pembelian Stok Mengikat Uang Tunai',
      message:
        'Pembelian stok tidak selalu berarti usaha mengalami kerugian. Saat ini nilai barang dagangan Anda cukup besar dan akan kembali menjadi kas saat terjual.',
      severity: 'info',
    });
  }

  if (bs.equity.drawings > 0) {
    insights.push({
      id: 'drawings_note',
      title: 'Catatan Pengambilan Pribadi',
      message:
        'Pengambilan uang pribadi mengurangi modal usaha, bukan keuntungan usaha. Pastikan besarannya seimbang dengan laba bersih.',
      severity: bs.equity.drawings > Math.max(0, income.netProfit) ? 'warning' : 'info',
    });
  }

  if (overdueReceivablesCount > 0 || overduePayablesCount > 0) {
    insights.push({
      id: 'overdue_alert',
      title: 'Periksa Tagihan Jatuh Tempo',
      message: `Terdapat ${overdueReceivablesCount} piutang dan ${overduePayablesCount} utang yang melewati tanggal jatuh tempo.`,
      severity: 'warning',
    });
  }

  if (income.netProfit > 0 && bs.assets.cashAndBank > 0 && overduePayablesCount === 0) {
    insights.push({
      id: 'healthy_profit_cash',
      title: 'Arus Kas & Profitabilitas Terjaga',
      message: `Laba bersih tercatat ${formatRupiah(income.netProfit)} dengan ketersediaan kas ${formatRupiah(bs.assets.cashAndBank)}. Terus pertahankan pemisahan uang usaha dan pribadi.`,
      severity: 'good',
    });
  }

  return {
    grossMarginPct,
    netMarginPct,
    cashBalance: bs.assets.cashAndBank,
    receivablesTotal: bs.assets.receivables,
    payablesTotal: bs.liabilities.accountsPayable + bs.liabilities.accruedAndTaxPayable,
    overdueReceivablesCount,
    overduePayablesCount,
    inventoryValue: bs.assets.inventory,
    drawingsTotal: bs.equity.drawings,
    insights,
  };
}
