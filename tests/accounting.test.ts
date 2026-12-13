import { describe, expect, it } from 'vitest';
import {
  AccountingError,
  closePeriod,
  createInitialDataset,
  generateBalanceSheet,
  generateCashFlowStatement,
  generateGeneralLedger,
  generateIncomeStatement,
  generateTrialBalance,
  postTransaction,
  reopenPeriod,
  runMonthlyDepreciation,
} from '../src/accounting/engine.ts';
import { createWarungSejahteraSeededDataset } from '../src/accounting/warungSejahtera.ts';

describe('RapiKu SAK EMKM Accounting Engine — Warung Sejahtera Fixture (§18)', () => {
  it('computes exact expected financial statements from Warung Sejahtera transactions without hardcoding', () => {
    const ds = createWarungSejahteraSeededDataset();

    const income = generateIncomeStatement(ds, '2026-12-01', '2026-12-31', 'Desember 2026', {
      startDate: '2026-11-01',
      endDate: '2026-11-30',
      label: 'November 2026',
    });
    const bs = generateBalanceSheet(ds, '2026-12-31', '2026-11-30');
    const cf = generateCashFlowStatement(ds, '2026-12-01', '2026-12-31', 'Desember 2026');
    const tb = generateTrialBalance(ds, '2026-12-31');
    const ledger = generateGeneralLedger(ds, '2026-12-01', '2026-12-31');

    // Exact Warung Sejahtera expected numbers (§18)
    expect(income.netSales).toBe(5_000_000);
    expect(income.cogs).toBe(2_500_000);
    expect(bs.assets.inventory).toBe(500_000);
    expect(income.grossProfit).toBe(2_500_000);
    expect(income.totalExpenses).toBe(800_000);
    expect(income.netProfit).toBe(1_700_000);

    expect(bs.assets.cashAndBank).toBe(5_000_000);
    expect(bs.assets.fixedAssetsNet).toBe(950_000);
    expect(bs.assets.totalAssets).toBe(6_450_000);
    expect(bs.liabilities.totalLiabilities).toBe(0);
    expect(bs.equity.totalEquity).toBe(6_450_000);
    expect(bs.isBalanced).toBe(true);

    expect(cf.operatingNet).toBe(1_250_000);
    expect(cf.investingNet).toBe(-1_000_000);
    expect(cf.financingNet).toBe(4_750_000);
    expect(cf.endingCash).toBe(5_000_000);

    // Trial balance & General ledger reconciliation
    expect(tb.isBalanced).toBe(true);
    expect(tb.totalDebit).toBe(tb.totalCredit);
    const cashLedger = ledger.find((l) => l.account.code === '1101');
    expect(cashLedger?.endingBalance).toBe(bs.assets.cashAndBank);

    // Comparative period must explicitly report unavailable when no prior data exists
    expect(income.comparative?.available).toBe(false);
    expect(bs.comparative?.available).toBe(false);
  });
});

describe('SAK EMKM Acceptance Rules & Validation (§23)', () => {
  function baseDagang() {
    return createInitialDataset({
      id: 'biz_test',
      name: 'Toko Uji Coba',
      ownerName: 'Budi',
      businessType: 'dagang',
      startDate: '2026-12-01',
      mode: 'usaha',
      openingBalanceVerified: true,
      openingBalanceSkipped: false,
      inventoryMethod: 'moving_weighted_average',
      depreciationMethod: 'straight_line_no_residual',
      basis: 'accrual',
    });
  }

  it('prevents receivable payment from recording revenue twice and blocks overpayment', () => {
    let ds = baseDagang();
    ds = postTransaction(ds, {
      id: 't1',
      businessId: ds.business.id,
      referenceNo: 'INV-001',
      date: '2026-12-01',
      category: 'penjualan_kredit',
      amount: 1_000_000,
      paymentStatus: 'belum_lunas',
      contactName: 'Pelanggan A',
      notes: 'Jual kredit',
    });
    const ar = ds.debts[0];
    expect(ar.remainingAmount).toBe(1_000_000);

    // Overpayment blocked
    expect(() =>
      postTransaction(ds, {
        id: 't_over',
        businessId: ds.business.id,
        referenceNo: 'PAY-ERR',
        date: '2026-12-02',
        category: 'penerimaan_piutang',
        amount: 1_200_000,
        paymentAccountCode: '1101',
        paymentStatus: 'lunas',
        relatedDebtId: ar.id,
        notes: 'Lebih bayar',
      })
    ).toThrow(AccountingError);

    ds = postTransaction(ds, {
      id: 't2',
      businessId: ds.business.id,
      referenceNo: 'PAY-001',
      date: '2026-12-03',
      category: 'penerimaan_piutang',
      amount: 600_000,
      paymentAccountCode: '1101',
      paymentStatus: 'lunas',
      relatedDebtId: ar.id,
      notes: 'Cicilan piutang',
    });

    const inc = generateIncomeStatement(ds);
    const bs = generateBalanceSheet(ds, '2026-12-31');
    expect(inc.netSales).toBe(1_000_000); // NOT 1.600.000
    expect(bs.assets.receivables).toBe(400_000);
    expect(bs.assets.cashAndBank).toBe(600_000);
    expect(bs.isBalanced).toBe(true);
  });

  it('treats loan receipt as liability (not revenue), prive as equity reduction (not expense), and transfer as asset-neutral', () => {
    let ds = baseDagang();
    ds = postTransaction(ds, {
      id: 't_loan',
      businessId: ds.business.id,
      referenceNo: 'LN-001',
      date: '2026-12-01',
      category: 'penerimaan_pinjaman',
      amount: 3_000_000,
      paymentAccountCode: '1101',
      paymentStatus: 'lunas',
      notes: 'Pinjaman KUR',
    });
    ds = postTransaction(ds, {
      id: 't_trf',
      businessId: ds.business.id,
      referenceNo: 'TRF-001',
      date: '2026-12-02',
      category: 'transfer_antar_rekening',
      amount: 1_000_000,
      paymentAccountCode: '1101',
      targetAccountCode: '1102',
      paymentStatus: 'lunas',
      notes: 'Setor tunai ke bank',
    });
    ds = postTransaction(ds, {
      id: 't_prive',
      businessId: ds.business.id,
      referenceNo: 'PRV-001',
      date: '2026-12-03',
      category: 'pengambilan_pribadi',
      amount: 200_000,
      paymentAccountCode: '1101',
      paymentStatus: 'lunas',
      notes: 'Ambil pribadi',
    });

    const inc = generateIncomeStatement(ds);
    const bs = generateBalanceSheet(ds, '2026-12-31');

    expect(inc.netSales).toBe(0);
    expect(inc.totalExpenses).toBe(0);
    expect(inc.netProfit).toBe(0);
    expect(bs.liabilities.loansPayable).toBe(3_000_000);
    expect(bs.assets.cashAndBank).toBe(2_800_000);
    expect(bs.equity.drawings).toBe(200_000);
    expect(bs.isBalanced).toBe(true);
  });

  it('prevents duplicate depreciation, supports adjusting entries, and enforces period closing locks', () => {
    let ds = baseDagang();
    ds = postTransaction(ds, {
      id: 't_cap',
      businessId: ds.business.id,
      referenceNo: 'CAP-01',
      date: '2026-12-01',
      category: 'tambahan_modal',
      amount: 5_000_000,
      paymentAccountCode: '1101',
      paymentStatus: 'lunas',
      notes: 'Modal',
    });
    ds = postTransaction(ds, {
      id: 't_ast',
      businessId: ds.business.id,
      referenceNo: 'AST-01',
      date: '2026-12-01',
      category: 'pembelian_aset',
      amount: 1_200_000,
      paymentAccountCode: '1101',
      paymentStatus: 'lunas',
      assetId: 'ast_1',
      assetName: 'Mesin Kasir',
      assetUsefulLifeMonths: 12,
      notes: 'Beli mesin kasir',
    });

    const dep1 = runMonthlyDepreciation(ds, '2026-12', '2026-12-31');
    expect(dep1.processedCount).toBe(1);
    ds = dep1.dataset;

    // Second run for same period must process 0 (no double depreciation)
    const dep2 = runMonthlyDepreciation(ds, '2026-12', '2026-12-31');
    expect(dep2.processedCount).toBe(0);

    // Adjusting journal entry
    ds = postTransaction(ds, {
      id: 't_adj',
      businessId: ds.business.id,
      referenceNo: 'ADJ-01',
      date: '2026-12-31',
      category: 'transaksi_penyesuaian',
      amount: 150_000,
      paymentStatus: 'lunas',
      adjustmentDebitCode: '6102',
      adjustmentCreditCode: '2102',
      notes: 'Beban listrik Desember YMH dibayar',
    });

    const inc = generateIncomeStatement(ds);
    expect(inc.totalExpenses).toBe(250_000); // 100k dep + 150k accrued electric

    // Close period -> blocks new transactions in closed period
    ds = closePeriod(ds, '2026-12', 'Budi', ['cash', 'balance']);
    expect(() =>
      postTransaction(ds, {
        id: 't_locked',
        businessId: ds.business.id,
        referenceNo: 'LOCK-01',
        date: '2026-12-15',
        category: 'penjualan_tunai',
        amount: 100_000,
        paymentAccountCode: '1101',
        paymentStatus: 'lunas',
        notes: 'Coba transaksi di periode terkunci',
      })
    ).toThrow(AccountingError);

    // Reopen period -> allows posting again
    ds = reopenPeriod(ds, '2026-12', 'Koreksi nota ketinggalan');
    ds = postTransaction(ds, {
      id: 't_after_reopen',
      businessId: ds.business.id,
      referenceNo: 'REOPEN-01',
      date: '2026-12-15',
      category: 'penjualan_tunai',
      amount: 100_000,
      paymentAccountCode: '1101',
      paymentStatus: 'lunas',
      notes: 'Nota susulan',
    });
    expect(generateIncomeStatement(ds).netSales).toBe(100_000);
  });

  it('blocks negative stock on sale', () => {
    let ds = baseDagang();
    ds.products.push({
      id: 'p1',
      businessId: ds.business.id,
      sku: 'SKU-1',
      name: 'Gula 1kg',
      unit: 'kg',
      kind: 'barang_dagang',
      stockQty: 2,
      averageCost: 15_000,
      totalValue: 30_000,
      sellingPrice: 18_000,
      minStock: 1,
    });

    expect(() =>
      postTransaction(ds, {
        id: 't_neg',
        businessId: ds.business.id,
        referenceNo: 'SALE-NEG',
        date: '2026-12-05',
        category: 'penjualan_tunai',
        amount: 90_000,
        paymentAccountCode: '1101',
        paymentStatus: 'lunas',
        items: [{ productId: 'p1', productName: 'Gula 1kg', quantity: 5, unitPrice: 18_000, subtotal: 90_000 }],
        notes: 'Jual melebihi stok',
      })
    ).toThrow(AccountingError);
  });
});
