import crypto from 'node:crypto';
import { getChartOfAccountsForBusiness } from '../accounting/coa.ts';
import type {
  AccountingDataset,
  BusinessProfile,
  BusinessType,
  ChartAccount,
  Contact,
  DebtRecord,
  FinancialPeriod,
  FixedAsset,
  InventoryMovement,
  JournalEntry,
  JournalLine,
  OpeningBalanceInput,
  PaymentAccountCode,
  Product,
  StoredTransaction,
  TransactionLineItem,
} from '../accounting/types.ts';
import type { SqlExecutor } from './db.ts';

export async function initializeBusinessTables(
  db: SqlExecutor,
  business: BusinessProfile,
  userId: string
): Promise<void> {
  const now = new Date().toISOString();
  const coa = getChartOfAccountsForBusiness(business.businessType);

  await db.run(
    `INSERT INTO businesses (id, name, owner_name, business_type, start_date, address, phone, opening_balance_verified, opening_balance_skipped, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      business.id,
      business.name,
      business.ownerName,
      business.businessType,
      business.startDate,
      business.address ?? '',
      business.phone ?? '',
      business.openingBalanceVerified ? 1 : 0,
      business.openingBalanceSkipped ? 1 : 0,
      now,
    ]
  );

  await db.run(
    `INSERT INTO business_members (id, business_id, user_id, role, created_at) VALUES (?, ?, ?, ?, ?)`,
    [`bm_${crypto.randomUUID()}`, business.id, userId, 'business_owner', now]
  );

  await db.run(
    `INSERT INTO accounting_policies (id, business_id, basis, inventory_method, depreciation_method, currency, timezone, updated_at)
     VALUES (?, ?, 'accrual', 'moving_weighted_average', 'straight_line_no_residual', 'IDR', 'Asia/Jakarta', ?)`,
    [`pol_${business.id}`, business.id, now]
  );

  for (const acc of coa) {
    await db.run(
      `INSERT INTO chart_of_accounts (id, business_id, code, name, type, normal_balance, is_cash_account, is_contra_asset, is_contra_equity, is_contra_revenue, system_locked)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        `coa_${business.id}_${acc.code}`,
        business.id,
        acc.code,
        acc.name,
        acc.type,
        acc.normalBalance,
        acc.isCashAccount ? 1 : 0,
        acc.isContraAsset ? 1 : 0,
        acc.isContraEquity ? 1 : 0,
        acc.isContraRevenue ? 1 : 0,
        acc.systemLocked ? 1 : 0,
      ]
    );
  }

  for (const [code, label] of [
    ['1101', 'Kas Tunai'],
    ['1102', 'Rekening Bank Usaha'],
    ['1103', 'Dompet Digital Usaha'],
  ]) {
    await db.run(
      `INSERT INTO financial_accounts (id, business_id, account_code, label) VALUES (?, ?, ?, ?)`,
      [`fa_${business.id}_${code}`, business.id, code, label]
    );
  }

  await db.run(
    `INSERT INTO opening_balances (id, business_id, skipped, verified, updated_at) VALUES (?, ?, ?, ?, ?)`,
    [
      `ob_${business.id}`,
      business.id,
      business.openingBalanceSkipped ? 1 : 0,
      business.openingBalanceVerified ? 1 : 0,
      now,
    ]
  );

  await db.run(
    `INSERT INTO financial_periods (id, business_id, period_key, status) VALUES (?, ?, ?, 'open')`,
    [`fp_${business.id}_${business.startDate.slice(0, 7)}`, business.id, business.startDate.slice(0, 7)]
  );
}

export async function loadBusinessDataset(
  db: SqlExecutor,
  businessId: string
): Promise<AccountingDataset | null> {
  const bizRow = await db.first<Record<string, unknown>>(
    `SELECT * FROM businesses WHERE id = ?`,
    [businessId]
  );
  if (!bizRow) return null;

  const business: BusinessProfile = {
    id: String(bizRow.id),
    name: String(bizRow.name),
    ownerName: String(bizRow.owner_name),
    businessType: String(bizRow.business_type) as BusinessType,
    startDate: String(bizRow.start_date),
    address: String(bizRow.address ?? ''),
    phone: String(bizRow.phone ?? ''),
    mode: 'usaha',
    openingBalanceVerified: Number(bizRow.opening_balance_verified) === 1,
    openingBalanceSkipped: Number(bizRow.opening_balance_skipped) === 1,
    inventoryMethod: 'moving_weighted_average',
    depreciationMethod: 'straight_line_no_residual',
    basis: 'accrual',
  };

  const coaRows = await db.all<Record<string, unknown>>(
    `SELECT * FROM chart_of_accounts WHERE business_id = ? ORDER BY code ASC`,
    [businessId]
  );
  const accounts: ChartAccount[] = coaRows.map((r) => ({
    code: String(r.code),
    name: String(r.name),
    type: String(r.type) as ChartAccount['type'],
    normalBalance: String(r.normal_balance) as ChartAccount['normalBalance'],
    isCashAccount: Number(r.is_cash_account) === 1,
    isContraAsset: Number(r.is_contra_asset) === 1,
    isContraEquity: Number(r.is_contra_equity) === 1,
    isContraRevenue: Number(r.is_contra_revenue) === 1,
    systemLocked: Number(r.system_locked) === 1,
  }));

  const txRows = await db.all<Record<string, unknown>>(
    `SELECT * FROM transactions WHERE business_id = ? ORDER BY date ASC, created_at ASC`,
    [businessId]
  );
  const txLineRows = await db.all<Record<string, unknown>>(
    `SELECT * FROM transaction_lines WHERE business_id = ?`,
    [businessId]
  );
  const txLineMap = new Map<string, TransactionLineItem[]>();
  for (const r of txLineRows) {
    const tid = String(r.transaction_id);
    const list = txLineMap.get(tid) ?? [];
    list.push({
      productId: r.product_id ? String(r.product_id) : undefined,
      productName: String(r.product_name),
      quantity: Number(r.quantity),
      unitPrice: Number(r.unit_price),
      subtotal: Number(r.subtotal),
    });
    txLineMap.set(tid, list);
  }

  const transactions: StoredTransaction[] = txRows.map((r) => ({
    id: String(r.id),
    businessId: String(r.business_id),
    referenceNo: String(r.reference_no),
    date: String(r.date),
    periodKey: String(r.period_key),
    category: String(r.category) as StoredTransaction['category'],
    amount: Number(r.amount),
    paymentAccountCode: r.payment_account_code ? (String(r.payment_account_code) as PaymentAccountCode) : undefined,
    targetAccountCode: r.target_account_code ? (String(r.target_account_code) as PaymentAccountCode) : undefined,
    paymentStatus: String(r.payment_status) as StoredTransaction['paymentStatus'],
    expenseAccountCode: r.expense_account_code ? String(r.expense_account_code) : undefined,
    contactId: r.contact_id ? String(r.contact_id) : undefined,
    contactName: r.contact_name ? String(r.contact_name) : undefined,
    dueDate: r.due_date ? String(r.due_date) : undefined,
    relatedDebtId: r.related_debt_id ? String(r.related_debt_id) : undefined,
    assetId: r.asset_id ? String(r.asset_id) : undefined,
    assetName: r.asset_name ? String(r.asset_name) : undefined,
    assetUsefulLifeMonths: r.asset_useful_life_months ? Number(r.asset_useful_life_months) : undefined,
    adjustmentDebitCode: r.adjustment_debit_code ? String(r.adjustment_debit_code) : undefined,
    adjustmentCreditCode: r.adjustment_credit_code ? String(r.adjustment_credit_code) : undefined,
    notes: String(r.notes ?? ''),
    attachmentName: r.attachment_name ? String(r.attachment_name) : undefined,
    attachmentUrl: r.attachment_url ? String(r.attachment_url) : undefined,
    isReversalOf: r.is_reversal_of ? String(r.is_reversal_of) : undefined,
    status: String(r.status) as StoredTransaction['status'],
    createdBy: r.created_by ? String(r.created_by) : undefined,
    createdAt: String(r.created_at),
    items: txLineMap.get(String(r.id)),
  }));

  const jeRows = await db.all<Record<string, unknown>>(
    `SELECT * FROM journal_entries WHERE business_id = ? ORDER BY date ASC, created_at ASC`,
    [businessId]
  );
  const jlRows = await db.all<Record<string, unknown>>(
    `SELECT * FROM journal_lines WHERE business_id = ?`,
    [businessId]
  );
  const jlMap = new Map<string, JournalLine[]>();
  for (const r of jlRows) {
    const jeid = String(r.journal_entry_id);
    const list = jlMap.get(jeid) ?? [];
    list.push({
      id: String(r.id),
      journalEntryId: jeid,
      accountCode: String(r.account_code),
      accountName: String(r.account_name),
      debit: Number(r.debit),
      credit: Number(r.credit),
      description: String(r.description),
    });
    jlMap.set(jeid, list);
  }

  const journalEntries: JournalEntry[] = jeRows.map((r) => ({
    id: String(r.id),
    businessId: String(r.business_id),
    transactionId: String(r.transaction_id),
    date: String(r.date),
    periodKey: String(r.period_key),
    referenceNo: String(r.reference_no),
    description: String(r.description),
    entryType: String(r.entry_type) as JournalEntry['entryType'],
    lines: jlMap.get(String(r.id)) ?? [],
    totalDebit: Number(r.total_debit),
    totalCredit: Number(r.total_credit),
    createdAt: String(r.created_at),
  }));

  const prodRows = await db.all<Record<string, unknown>>(
    `SELECT * FROM products WHERE business_id = ? ORDER BY name ASC`,
    [businessId]
  );
  const products: Product[] = prodRows.map((r) => ({
    id: String(r.id),
    businessId: String(r.business_id),
    sku: String(r.sku),
    name: String(r.name),
    unit: String(r.unit),
    kind: String(r.kind) as Product['kind'],
    stockQty: Number(r.stock_qty),
    averageCost: Number(r.average_cost),
    totalValue: Number(r.total_value),
    sellingPrice: Number(r.selling_price),
    minStock: Number(r.min_stock),
  }));

  const movRows = await db.all<Record<string, unknown>>(
    `SELECT * FROM inventory_movements WHERE business_id = ? ORDER BY date ASC`,
    [businessId]
  );
  const inventoryMovements: InventoryMovement[] = movRows.map((r) => ({
    id: String(r.id),
    businessId: String(r.business_id),
    productId: String(r.product_id),
    productName: String(r.product_name),
    transactionId: String(r.transaction_id),
    date: String(r.date),
    type: String(r.type) as InventoryMovement['type'],
    qtyDelta: Number(r.qty_delta),
    unitCost: Number(r.unit_cost),
    totalCost: Number(r.total_cost),
    balanceQty: Number(r.balance_qty),
    balanceValue: Number(r.balance_value),
    notes: String(r.notes ?? ''),
  }));

  const contactRows = await db.all<Record<string, unknown>>(
    `SELECT * FROM contacts WHERE business_id = ? ORDER BY name ASC`,
    [businessId]
  );
  const contacts: Contact[] = contactRows.map((r) => ({
    id: String(r.id),
    businessId: String(r.business_id),
    type: String(r.type) as Contact['type'],
    name: String(r.name),
    phone: r.phone ? String(r.phone) : undefined,
    address: r.address ? String(r.address) : undefined,
  }));

  const paymentRows = await db.all<Record<string, unknown>>(
    `SELECT * FROM payments WHERE business_id = ? ORDER BY date ASC`,
    [businessId]
  );
  const payMap = new Map<string, DebtRecord['payments']>();
  for (const r of paymentRows) {
    const did = String(r.debt_id);
    const list = payMap.get(did) ?? [];
    list.push({
      id: String(r.id),
      date: String(r.date),
      amount: Number(r.amount),
      transactionId: String(r.transaction_id),
      accountCode: String(r.account_code) as PaymentAccountCode,
    });
    payMap.set(did, list);
  }

  const arRows = await db.all<Record<string, unknown>>(
    `SELECT * FROM receivables WHERE business_id = ? ORDER BY date ASC`,
    [businessId]
  );
  const apRows = await db.all<Record<string, unknown>>(
    `SELECT * FROM payables WHERE business_id = ? ORDER BY date ASC`,
    [businessId]
  );
  const debts: DebtRecord[] = [
    ...arRows.map((r) => ({
      id: String(r.id),
      businessId: String(r.business_id),
      kind: 'receivable' as const,
      transactionId: String(r.transaction_id),
      referenceNo: String(r.reference_no),
      contactId: r.contact_id ? String(r.contact_id) : undefined,
      contactName: String(r.contact_name),
      date: String(r.date),
      dueDate: r.due_date ? String(r.due_date) : undefined,
      totalAmount: Number(r.total_amount),
      paidAmount: Number(r.paid_amount),
      remainingAmount: Number(r.remaining_amount),
      status: String(r.status) as DebtRecord['status'],
      payments: payMap.get(String(r.id)) ?? [],
    })),
    ...apRows.map((r) => ({
      id: String(r.id),
      businessId: String(r.business_id),
      kind: 'payable' as const,
      transactionId: String(r.transaction_id),
      referenceNo: String(r.reference_no),
      contactId: r.contact_id ? String(r.contact_id) : undefined,
      contactName: String(r.contact_name),
      date: String(r.date),
      dueDate: r.due_date ? String(r.due_date) : undefined,
      totalAmount: Number(r.total_amount),
      paidAmount: Number(r.paid_amount),
      remainingAmount: Number(r.remaining_amount),
      status: String(r.status) as DebtRecord['status'],
      payments: payMap.get(String(r.id)) ?? [],
    })),
  ];

  const assetRows = await db.all<Record<string, unknown>>(
    `SELECT * FROM fixed_assets WHERE business_id = ? ORDER BY acquisition_date ASC`,
    [businessId]
  );
  const fixedAssets: FixedAsset[] = assetRows.map((r) => ({
    id: String(r.id),
    businessId: String(r.business_id),
    name: String(r.name),
    acquisitionDate: String(r.acquisition_date),
    readyDate: String(r.ready_date),
    acquisitionCost: Number(r.acquisition_cost),
    usefulLifeMonths: Number(r.useful_life_months),
    depreciationMethod: 'straight_line_no_residual',
    accumulatedDepreciation: Number(r.accumulated_depreciation),
    bookValue: Number(r.book_value),
    status: String(r.status) as FixedAsset['status'],
    disposedDate: r.disposed_date ? String(r.disposed_date) : undefined,
    lastDepreciatedPeriod: r.last_depreciated_period ? String(r.last_depreciated_period) : undefined,
  }));

  const periodRows = await db.all<Record<string, unknown>>(
    `SELECT * FROM financial_periods WHERE business_id = ? ORDER BY period_key ASC`,
    [businessId]
  );
  const periods: FinancialPeriod[] = periodRows.map((r) => ({
    periodKey: String(r.period_key),
    status: String(r.status) as FinancialPeriod['status'],
    closedAt: r.closed_at ? String(r.closed_at) : undefined,
    closedBy: r.closed_by ? String(r.closed_by) : undefined,
    notes: r.notes ? String(r.notes) : undefined,
  }));

  const obRow = await db.first<Record<string, unknown>>(
    `SELECT * FROM opening_balances WHERE business_id = ?`,
    [businessId]
  );
  const openingBalance: OpeningBalanceInput = obRow
    ? {
        cash: Number(obRow.cash),
        bank: Number(obRow.bank),
        ewallet: Number(obRow.ewallet),
        inventory: Number(obRow.inventory),
        receivables: Number(obRow.receivables),
        payables: Number(obRow.payables),
        fixedAssets: Number(obRow.fixed_assets),
        accumulatedDepreciation: Number(obRow.accumulated_depreciation),
        equity: Number(obRow.equity),
        skipped: Number(obRow.skipped) === 1,
        verified: Number(obRow.verified) === 1,
      }
    : {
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

  return {
    business,
    accounts,
    transactions,
    journalEntries,
    products,
    inventoryMovements,
    contacts,
    debts,
    fixedAssets,
    periods,
    openingBalance,
  };
}

export async function persistDatasetSnapshot(
  db: SqlExecutor,
  dataset: AccountingDataset
): Promise<void> {
  const businessId = dataset.business.id;
  const now = new Date().toISOString();

  await db.transaction(async () => {
    await db.run(
      `UPDATE businesses SET name = ?, owner_name = ?, business_type = ?, start_date = ?, address = ?, phone = ?, opening_balance_verified = ?, opening_balance_skipped = ? WHERE id = ?`,
      [
        dataset.business.name,
        dataset.business.ownerName,
        dataset.business.businessType,
        dataset.business.startDate,
        dataset.business.address ?? '',
        dataset.business.phone ?? '',
        dataset.business.openingBalanceVerified ? 1 : 0,
        dataset.business.openingBalanceSkipped ? 1 : 0,
        businessId,
      ]
    );

    const ob = dataset.openingBalance;
    await db.run(
      `INSERT INTO opening_balances (id, business_id, cash, bank, ewallet, inventory, receivables, payables, fixed_assets, accumulated_depreciation, equity, skipped, verified, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(business_id) DO UPDATE SET
         cash=excluded.cash, bank=excluded.bank, ewallet=excluded.ewallet, inventory=excluded.inventory,
         receivables=excluded.receivables, payables=excluded.payables, fixed_assets=excluded.fixed_assets,
         accumulated_depreciation=excluded.accumulated_depreciation, equity=excluded.equity,
         skipped=excluded.skipped, verified=excluded.verified, updated_at=excluded.updated_at`,
      [
        `ob_${businessId}`,
        businessId,
        ob.cash,
        ob.bank,
        ob.ewallet,
        ob.inventory,
        ob.receivables,
        ob.payables,
        ob.fixedAssets,
        ob.accumulatedDepreciation,
        ob.equity,
        ob.skipped ? 1 : 0,
        ob.verified ? 1 : 0,
        now,
      ]
    );

    // Sync child tables cleanly inside atomic transaction
    await db.run(`DELETE FROM journal_lines WHERE business_id = ?`, [businessId]);
    await db.run(`DELETE FROM journal_entries WHERE business_id = ?`, [businessId]);
    await db.run(`DELETE FROM transaction_lines WHERE business_id = ?`, [businessId]);
    await db.run(`DELETE FROM transactions WHERE business_id = ?`, [businessId]);
    await db.run(`DELETE FROM inventory_movements WHERE business_id = ?`, [businessId]);
    await db.run(`DELETE FROM products WHERE business_id = ?`, [businessId]);
    await db.run(`DELETE FROM payments WHERE business_id = ?`, [businessId]);
    await db.run(`DELETE FROM receivables WHERE business_id = ?`, [businessId]);
    await db.run(`DELETE FROM payables WHERE business_id = ?`, [businessId]);
    await db.run(`DELETE FROM fixed_assets WHERE business_id = ?`, [businessId]);
    await db.run(`DELETE FROM financial_periods WHERE business_id = ?`, [businessId]);

    for (const p of dataset.periods) {
      await db.run(
        `INSERT INTO financial_periods (id, business_id, period_key, status, closed_at, closed_by, notes) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          `fp_${businessId}_${p.periodKey}`,
          businessId,
          p.periodKey,
          p.status,
          p.closedAt ?? null,
          p.closedBy ?? null,
          p.notes ?? null,
        ]
      );
    }

    for (const prod of dataset.products) {
      await db.run(
        `INSERT INTO products (id, business_id, sku, name, unit, kind, stock_qty, average_cost, total_value, selling_price, min_stock)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          prod.id,
          businessId,
          prod.sku,
          prod.name,
          prod.unit,
          prod.kind,
          prod.stockQty,
          prod.averageCost,
          prod.totalValue,
          prod.sellingPrice,
          prod.minStock,
        ]
      );
    }

    for (const tx of dataset.transactions) {
      await db.run(
        `INSERT INTO transactions (id, business_id, reference_no, date, period_key, category, amount, payment_account_code, target_account_code, payment_status, expense_account_code, contact_id, contact_name, due_date, related_debt_id, asset_id, asset_name, asset_useful_life_months, adjustment_debit_code, adjustment_credit_code, notes, attachment_name, attachment_url, is_reversal_of, status, created_by, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          tx.id,
          businessId,
          tx.referenceNo,
          tx.date,
          tx.periodKey,
          tx.category,
          tx.amount,
          tx.paymentAccountCode ?? null,
          tx.targetAccountCode ?? null,
          tx.paymentStatus,
          tx.expenseAccountCode ?? null,
          tx.contactId ?? null,
          tx.contactName ?? null,
          tx.dueDate ?? null,
          tx.relatedDebtId ?? null,
          tx.assetId ?? null,
          tx.assetName ?? null,
          tx.assetUsefulLifeMonths ?? null,
          tx.adjustmentDebitCode ?? null,
          tx.adjustmentCreditCode ?? null,
          tx.notes,
          tx.attachmentName ?? null,
          tx.attachmentUrl ?? null,
          tx.isReversalOf ?? null,
          tx.status,
          tx.createdBy ?? null,
          tx.createdAt,
        ]
      );

      if (tx.items) {
        for (let idx = 0; idx < tx.items.length; idx++) {
          const item = tx.items[idx];
          await db.run(
            `INSERT INTO transaction_lines (id, business_id, transaction_id, product_id, product_name, quantity, unit_price, subtotal)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              `${tx.id}_tl_${idx + 1}`,
              businessId,
              tx.id,
              item.productId ?? null,
              item.productName,
              item.quantity,
              item.unitPrice,
              item.subtotal,
            ]
          );
        }
      }
    }

    for (const je of dataset.journalEntries) {
      await db.run(
        `INSERT INTO journal_entries (id, business_id, transaction_id, date, period_key, reference_no, description, entry_type, total_debit, total_credit, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          je.id,
          businessId,
          je.transactionId,
          je.date,
          je.periodKey,
          je.referenceNo,
          je.description,
          je.entryType,
          je.totalDebit,
          je.totalCredit,
          je.createdAt,
        ]
      );
      for (const line of je.lines) {
        await db.run(
          `INSERT INTO journal_lines (id, business_id, journal_entry_id, account_code, account_name, debit, credit, description)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            line.id,
            businessId,
            je.id,
            line.accountCode,
            line.accountName,
            line.debit,
            line.credit,
            line.description,
          ]
        );
      }
    }

    for (const m of dataset.inventoryMovements) {
      await db.run(
        `INSERT INTO inventory_movements (id, business_id, product_id, product_name, transaction_id, date, type, qty_delta, unit_cost, total_cost, balance_qty, balance_value, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          m.id,
          businessId,
          m.productId,
          m.productName,
          m.transactionId,
          m.date,
          m.type,
          m.qtyDelta,
          m.unitCost,
          m.totalCost,
          m.balanceQty,
          m.balanceValue,
          m.notes,
        ]
      );
    }

    for (const d of dataset.debts) {
      const table = d.kind === 'receivable' ? 'receivables' : 'payables';
      await db.run(
        `INSERT INTO ${table} (id, business_id, transaction_id, reference_no, contact_id, contact_name, date, due_date, total_amount, paid_amount, remaining_amount, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          d.id,
          businessId,
          d.transactionId,
          d.referenceNo,
          d.contactId ?? null,
          d.contactName,
          d.date,
          d.dueDate ?? null,
          d.totalAmount,
          d.paidAmount,
          d.remainingAmount,
          d.status,
        ]
      );
      for (const p of d.payments) {
        await db.run(
          `INSERT INTO payments (id, business_id, debt_id, kind, transaction_id, date, amount, account_code)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [p.id, businessId, d.id, d.kind, p.transactionId, p.date, p.amount, p.accountCode]
        );
      }
    }

    for (const a of dataset.fixedAssets) {
      await db.run(
        `INSERT INTO fixed_assets (id, business_id, name, acquisition_date, ready_date, acquisition_cost, useful_life_months, depreciation_method, accumulated_depreciation, book_value, status, disposed_date, last_depreciated_period)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          a.id,
          businessId,
          a.name,
          a.acquisitionDate,
          a.readyDate,
          a.acquisitionCost,
          a.usefulLifeMonths,
          a.depreciationMethod,
          a.accumulatedDepreciation,
          a.bookValue,
          a.status,
          a.disposedDate ?? null,
          a.lastDepreciatedPeriod ?? null,
        ]
      );
    }
  });
}

export async function writeAuditLog(
  db: SqlExecutor,
  businessId: string,
  userId: string,
  action: string,
  entityType: string,
  entityId: string,
  details: Record<string, unknown>
): Promise<void> {
  await db.run(
    `INSERT INTO audit_logs (id, business_id, user_id, action, entity_type, entity_id, details_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      `aud_${crypto.randomUUID()}`,
      businessId,
      userId,
      action,
      entityType,
      entityId,
      JSON.stringify(details),
      new Date().toISOString(),
    ]
  );
}
