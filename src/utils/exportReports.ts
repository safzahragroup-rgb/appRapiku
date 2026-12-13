import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import {
  formatRupiah,
  generateBalanceSheet,
  generateCashFlowStatement,
  generateEquityChangeStatement,
  generateIncomeStatement,
  generateTrialBalance,
} from '../accounting/engine.ts';
import type { AccountingDataset } from '../accounting/types.ts';

export function exportFinancialReportPdf(
  dataset: AccountingDataset,
  startDate: string,
  endDate: string,
  periodLabel: string,
  isFinal: boolean
) {
  const income = generateIncomeStatement(dataset, startDate, endDate, periodLabel);
  const bs = generateBalanceSheet(dataset, endDate);
  const cf = generateCashFlowStatement(dataset, startDate, endDate, periodLabel);
  const eq = generateEquityChangeStatement(dataset, startDate, endDate, periodLabel);
  const tb = generateTrialBalance(dataset, endDate);

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  doc.setFontSize(15);
  doc.text(dataset.business.name, 14, 16);
  doc.setFontSize(10);
  doc.text(`Laporan Keuangan SAK EMKM — Periode: ${periodLabel}`, 14, 22);
  doc.text(
    `Status: ${isFinal ? 'Laporan Final (Tutup Buku)' : 'Laporan Sementara'} | Mata Uang: IDR`,
    14,
    27
  );

  // 1. Laba Rugi
  doc.setFontSize(12);
  doc.text('1. Laporan Laba Rugi', 14, 36);
  autoTable(doc, {
    startY: 39,
    head: [['Pos Laporan', 'Jumlah (IDR)']],
    body: [
      ['Penjualan / Pendapatan Usaha', formatRupiah(income.revenue)],
      ['Retur Penjualan', formatRupiah(-income.salesReturns)],
      ['Penjualan Bersih', formatRupiah(income.netSales)],
      ['Harga Pokok Penjualan (HPP)', formatRupiah(income.cogs)],
      ['Laba Kotor', formatRupiah(income.grossProfit)],
      ['Pendapatan Lain-Lain', formatRupiah(income.otherIncome)],
      ...income.operatingExpenses.map((e) => [e.name, formatRupiah(e.amount)]),
      ['Beban Bunga & Pajak', formatRupiah(income.interestExpense + income.taxExpense)],
      ['Total Beban', formatRupiah(income.totalExpenses)],
      ['Laba / (Rugi) Bersih', formatRupiah(income.netProfit)],
    ],
    theme: 'grid',
    headStyles: { fillColor: [23, 107, 75] },
  });

  // 2. Posisi Keuangan
  const afterIncomeY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;
  doc.setFontSize(12);
  doc.text(`2. Laporan Posisi Keuangan (Per ${bs.asOfDate})`, 14, afterIncomeY);
  autoTable(doc, {
    startY: afterIncomeY + 3,
    head: [['Akun Neraca', 'Saldo (IDR)']],
    body: [
      ['Kas, Bank & Dompet Digital', formatRupiah(bs.assets.cashAndBank)],
      ['Piutang Usaha', formatRupiah(bs.assets.receivables)],
      ['Persediaan Barang', formatRupiah(bs.assets.inventory)],
      ['Aset Tetap (Harga Perolehan)', formatRupiah(bs.assets.fixedAssetsCost)],
      ['Akumulasi Penyusutan', formatRupiah(-bs.assets.accumulatedDepreciation)],
      ['Nilai Buku Aset Tetap', formatRupiah(bs.assets.fixedAssetsNet)],
      ['TOTAL ASET', formatRupiah(bs.assets.totalAssets)],
      ['Utang Usaha & Beban YMH Dibayar', formatRupiah(bs.liabilities.accountsPayable + bs.liabilities.accruedAndTaxPayable)],
      ['Utang Pinjaman', formatRupiah(bs.liabilities.loansPayable)],
      ['TOTAL LIABILITAS', formatRupiah(bs.liabilities.totalLiabilities)],
      ['Modal Pemilik & Saldo Laba', formatRupiah(bs.equity.ownerCapital + bs.equity.retainedEarnings)],
      ['Laba Periode Berjalan', formatRupiah(bs.equity.currentNetProfit)],
      ['Pengambilan Pribadi (Prive)', formatRupiah(-bs.equity.drawings)],
      ['TOTAL EKUITAS', formatRupiah(bs.equity.totalEquity)],
      ['TOTAL LIABILITAS + EKUITAS', formatRupiah(bs.totalLiabilitiesAndEquity)],
    ],
    theme: 'grid',
    headStyles: { fillColor: [23, 107, 75] },
  });

  // Page 2: Arus Kas, Perubahan Modal & Neraca Saldo
  doc.addPage();
  doc.setFontSize(12);
  doc.text('3. Laporan Arus Kas & Perubahan Modal', 14, 16);
  autoTable(doc, {
    startY: 20,
    head: [['Aktivitas Arus Kas / Ekuitas', 'Jumlah (IDR)']],
    body: [
      ['Arus Kas Bersih Aktivitas Operasional', formatRupiah(cf.operatingNet)],
      ['Arus Kas Bersih Aktivitas Investasi', formatRupiah(cf.investingNet)],
      ['Arus Kas Bersih Aktivitas Pendanaan', formatRupiah(cf.financingNet)],
      ['Kenaikan / (Penurunan) Kas Bersih', formatRupiah(cf.netCashChange)],
      ['Saldo Kas Akhir', formatRupiah(cf.endingCash)],
      ['Ekuitas Awal', formatRupiah(eq.beginningEquity)],
      ['Ekuitas Akhir', formatRupiah(eq.endingEquity)],
    ],
    theme: 'grid',
    headStyles: { fillColor: [23, 107, 75] },
  });

  const afterCfY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;
  doc.setFontSize(12);
  doc.text('4. Neraca Saldo', 14, afterCfY);
  autoTable(doc, {
    startY: afterCfY + 3,
    head: [['Kode', 'Nama Akun', 'Debit', 'Kredit']],
    body: [
      ...tb.rows.map((r) => [r.code, r.name, formatRupiah(r.debit), formatRupiah(r.credit)]),
      ['', 'TOTAL', formatRupiah(tb.totalDebit), formatRupiah(tb.totalCredit)],
    ],
    theme: 'grid',
    headStyles: { fillColor: [23, 107, 75] },
  });

  const safeBiz = dataset.business.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  doc.save(`rapiku-laporan-${safeBiz}-${periodLabel.replace(/\s+/g, '-')}.pdf`);
}

export function exportFinancialReportExcel(
  dataset: AccountingDataset,
  startDate: string,
  endDate: string,
  periodLabel: string
) {
  const income = generateIncomeStatement(dataset, startDate, endDate, periodLabel);
  const bs = generateBalanceSheet(dataset, endDate);
  const cf = generateCashFlowStatement(dataset, startDate, endDate, periodLabel);
  const tb = generateTrialBalance(dataset, endDate);

  const wb = XLSX.utils.book_new();

  const lrRows = [
    ['Usaha', dataset.business.name],
    ['Periode', periodLabel],
    ['Mata Uang', 'IDR'],
    [],
    ['Pos Laporan Laba Rugi', 'Nominal (IDR)'],
    ['Penjualan Usaha', income.revenue],
    ['Retur Penjualan', -income.salesReturns],
    ['Penjualan Bersih', income.netSales],
    ['Harga Pokok Penjualan (HPP)', income.cogs],
    ['Laba Kotor', income.grossProfit],
    ['Pendapatan Lain-Lain', income.otherIncome],
    ...income.operatingExpenses.map((e) => [e.name, e.amount]),
    ['Beban Bunga', income.interestExpense],
    ['Beban Pajak', income.taxExpense],
    ['Total Beban', income.totalExpenses],
    ['Laba / (Rugi) Bersih', income.netProfit],
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(lrRows), 'Laba Rugi');

  const neracaRows = [
    ['Laporan Posisi Keuangan (Neraca)', bs.asOfDate],
    [],
    ['Akun', 'Nominal (IDR)'],
    ['Kas, Bank & Dompet Digital', bs.assets.cashAndBank],
    ['Piutang Usaha', bs.assets.receivables],
    ['Persediaan', bs.assets.inventory],
    ['Aset Tetap (Perolehan)', bs.assets.fixedAssetsCost],
    ['Akumulasi Penyusutan', -bs.assets.accumulatedDepreciation],
    ['Nilai Buku Aset Tetap', bs.assets.fixedAssetsNet],
    ['Total Aset', bs.assets.totalAssets],
    [],
    ['Utang Usaha & Beban Terutang', bs.liabilities.accountsPayable + bs.liabilities.accruedAndTaxPayable],
    ['Utang Pinjaman', bs.liabilities.loansPayable],
    ['Total Liabilitas', bs.liabilities.totalLiabilities],
    ['Modal Pemilik & Laba Ditahan', bs.equity.ownerCapital + bs.equity.retainedEarnings],
    ['Laba Periode Berjalan', bs.equity.currentNetProfit],
    ['Prive Pemilik', -bs.equity.drawings],
    ['Total Ekuitas', bs.equity.totalEquity],
    ['Total Liabilitas + Ekuitas', bs.totalLiabilitiesAndEquity],
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(neracaRows), 'Neraca');

  const cfRows = [
    ['Laporan Arus Kas', periodLabel],
    [],
    ['Aktivitas', 'Nominal (IDR)'],
    ['Arus Kas Operasional Masuk', cf.operatingInflows],
    ['Arus Kas Operasional Keluar', -cf.operatingOutflows],
    ['Arus Kas Operasional Bersih', cf.operatingNet],
    ['Arus Kas Investasi Bersih', cf.investingNet],
    ['Arus Kas Pendanaan Bersih', cf.financingNet],
    ['Perubahan Kas Bersih', cf.netCashChange],
    ['Saldo Kas Akhir', cf.endingCash],
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(cfRows), 'Arus Kas');

  const jurnalRows = [
    ['Tanggal', 'No Referensi', 'Keterangan', 'Kode Akun', 'Nama Akun', 'Debit', 'Kredit'],
    ...dataset.journalEntries.flatMap((je) =>
      je.lines.map((l) => [je.date, je.referenceNo, je.description, l.accountCode, l.accountName, l.debit, l.credit])
    ),
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(jurnalRows), 'Jurnal Umum');

  const tbRows = [
    ['Kode', 'Akun', 'Debit', 'Kredit'],
    ...tb.rows.map((r) => [r.code, r.name, r.debit, r.credit]),
    ['', 'TOTAL', tb.totalDebit, tb.totalCredit],
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(tbRows), 'Neraca Saldo');

  const safeBiz = dataset.business.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  XLSX.writeFile(wb, `rapiku-laporan-${safeBiz}.xlsx`);
}
