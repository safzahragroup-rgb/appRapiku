import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Printer,
  X,
} from 'lucide-react';
import {
  formatRupiah,
  generateBalanceSheet,
  generateCashFlowStatement,
  generateEquityChangeStatement,
  generateGeneralLedger,
  generateIncomeStatement,
  generateTrialBalance,
  getPreviousMonthKey,
} from '../accounting/engine.ts';
import type { StoredTransaction } from '../accounting/types.ts';
import { useRapiKu } from '../context/RapiKuContext.tsx';
import { exportFinancialReportExcel, exportFinancialReportPdf } from '../utils/exportReports.ts';

type ReportTab =
  | 'laba_rugi'
  | 'posisi_keuangan'
  | 'calk'
  | 'arus_kas'
  | 'perubahan_modal'
  | 'buku_kas'
  | 'jurnal_umum'
  | 'buku_besar'
  | 'neraca_saldo'
  | 'persediaan'
  | 'utang_piutang'
  | 'aset_tetap';

export const ReportsPage: React.FC = () => {
  const { dataset } = useRapiKu();
  const [tab, setTab] = useState<ReportTab>('laba_rugi');
  const [periodMode, setPeriodMode] = useState<'bulanan' | 'tahunan'>('bulanan');
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const firstTxDate = dataset?.transactions.find((t) => t.category !== 'saldo_awal')?.date;
    return firstTxDate ? firstTxDate.slice(0, 7) : new Date().toISOString().slice(0, 7);
  });
  const [selectedYear, setSelectedYear] = useState(() => selectedMonth.slice(0, 4));
  const [drillTx, setDrillTx] = useState<StoredTransaction | null>(null);

  const range = useMemo(() => {
    if (periodMode === 'bulanan') {
      const prevMonth = getPreviousMonthKey(selectedMonth);
      return {
        start: `${selectedMonth}-01`,
        end: `${selectedMonth}-31`,
        label: `Bulan ${selectedMonth}`,
        periodKey: selectedMonth,
        compStart: `${prevMonth}-01`,
        compEnd: `${prevMonth}-31`,
        compLabel: `Bulan ${prevMonth}`,
      };
    }
    const prevYear = String(Number(selectedYear) - 1);
    return {
      start: `${selectedYear}-01-01`,
      end: `${selectedYear}-12-31`,
      label: `Tahun ${selectedYear}`,
      periodKey: selectedYear,
      compStart: `${prevYear}-01-01`,
      compEnd: `${prevYear}-12-31`,
      compLabel: `Tahun ${prevYear}`,
    };
  }, [periodMode, selectedMonth, selectedYear]);

  const reportData = useMemo(() => {
    if (!dataset) return null;
    const periodRecord = dataset.periods.find((p) => p.periodKey === range.periodKey);
    const isFinal =
      dataset.business.openingBalanceVerified &&
      (periodMode === 'bulanan' ? periodRecord?.status === 'closed' : false);

    const income = generateIncomeStatement(dataset, range.start, range.end, range.label, {
      startDate: range.compStart,
      endDate: range.compEnd,
      label: range.compLabel,
    });
    const bs = generateBalanceSheet(dataset, range.end, range.compEnd);
    const cf = generateCashFlowStatement(dataset, range.start, range.end, range.label);
    const eq = generateEquityChangeStatement(dataset, range.start, range.end, range.label);
    const ledger = generateGeneralLedger(dataset, range.start, range.end);
    const tb = generateTrialBalance(dataset, range.end);

    return { income, bs, cf, eq, ledger, tb, isFinal, periodRecord };
  }, [dataset, range, periodMode]);

  if (!dataset || !reportData) return null;
  const { income, bs, cf, eq, ledger, tb, isFinal } = reportData;

  const tabs: Array<{ id: ReportTab; label: string }> = [
    { id: 'laba_rugi', label: 'Laba Rugi' },
    { id: 'posisi_keuangan', label: 'Posisi Keuangan (Neraca)' },
    { id: 'calk', label: 'CaLK' },
    { id: 'arus_kas', label: 'Arus Kas' },
    { id: 'perubahan_modal', label: 'Perubahan Modal' },
    { id: 'buku_kas', label: 'Buku Kas' },
    { id: 'jurnal_umum', label: 'Jurnal Umum' },
    { id: 'buku_besar', label: 'Buku Besar' },
    { id: 'neraca_saldo', label: 'Neraca Saldo' },
    ...(dataset.business.businessType !== 'jasa' ? [{ id: 'persediaan' as const, label: 'Persediaan' }] : []),
    { id: 'utang_piutang', label: 'Utang & Piutang' },
    { id: 'aset_tetap', label: 'Aset Tetap' },
  ];

  const openDrillDown = (transactionId: string) => {
    const found = dataset.transactions.find((t) => t.id === transactionId);
    if (found) setDrillTx(found);
  };

  return (
    <div className="space-y-6">
      {/* Header + Export Controls */}
      <div className="no-print flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#20352C]">Laporan Keuangan</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Disusun otomatis dari Buku Besar berstandar SAK EMKM · Mata Uang: Rupiah (IDR)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#20352C] hover:bg-slate-50"
          >
            <Printer className="h-4 w-4" />
            <span>Cetak</span>
          </button>
          <button
            type="button"
            onClick={() =>
              exportFinancialReportPdf(dataset, range.start, range.end, range.label, isFinal)
            }
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#20352C] hover:bg-slate-50"
          >
            <Download className="h-4 w-4 text-[#C24141]" />
            <span>Ekspor PDF</span>
          </button>
          <button
            type="button"
            onClick={() =>
              exportFinancialReportExcel(dataset, range.start, range.end, range.label)
            }
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#176B4B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#12563C]"
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>Ekspor Excel</span>
          </button>
        </div>
      </div>

      {/* Period Picker + Status */}
      <div className="no-print flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 rounded-xl bg-[#F5F7F5] p-1">
            <button
              type="button"
              onClick={() => setPeriodMode('bulanan')}
              className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold ${
                periodMode === 'bulanan' ? 'bg-white text-[#20352C] shadow-sm' : 'text-slate-600'
              }`}
            >
              Bulanan
            </button>
            <button
              type="button"
              onClick={() => setPeriodMode('tahunan')}
              className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold ${
                periodMode === 'tahunan' ? 'bg-white text-[#20352C] shadow-sm' : 'text-slate-600'
              }`}
            >
              Tahunan
            </button>
          </div>

          {periodMode === 'bulanan' ? (
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="min-h-[40px] rounded-xl border border-slate-300 px-3 text-sm"
            />
          ) : (
            <input
              type="number"
              min={2020}
              max={2099}
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="min-h-[40px] w-28 rounded-xl border border-slate-300 px-3 font-mono text-sm"
            />
          )}
        </div>

        <div className="flex items-center gap-2 text-xs font-semibold">
          {isFinal ? (
            <span className="inline-flex items-center gap-1.5 text-[#176B4B]">
              <CheckCircle2 className="h-4 w-4" /> Status: Laporan Final (Sudah Tutup Buku)
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-[#A16207]">
              <AlertTriangle className="h-4 w-4" /> Status: Laporan Sementara
            </span>
          )}
        </div>
      </div>

      {/* Report Tabs */}
      <div className="no-print flex gap-1.5 overflow-x-auto pb-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`min-h-[40px] shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === t.id
                ? 'bg-[#176B4B] text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Report Body */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-8 space-y-6">
        {/* Official Report Kop */}
        <div className="border-b border-slate-200 pb-4">
          <div className="text-lg font-bold text-[#20352C]">{dataset.business.name}</div>
          <div className="text-sm font-semibold text-[#176B4B]">
            {tabs.find((t) => t.id === tab)?.label}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Periode: {range.label} · Disajikan dalam Rupiah (IDR) ·{' '}
            {isFinal ? 'Laporan Final' : 'Laporan Sementara'}
          </div>
        </div>

        {tab === 'laba_rugi' && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                  <th className="py-2">Keterangan Pos</th>
                  <th className="py-2 text-right">{range.label}</th>
                  <th className="py-2 text-right">{income.comparative?.periodLabel}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="py-2.5 font-medium">Penjualan / Pendapatan Usaha</td>
                  <td className="py-2.5 text-right font-mono tabular-nums">{formatRupiah(income.revenue)}</td>
                  <td className="py-2.5 text-right font-mono tabular-nums text-slate-500">
                    {income.comparative?.available ? formatRupiah(income.comparative.netSales ?? 0) : 'Belum tersedia'}
                  </td>
                </tr>
                {income.salesReturns > 0 && (
                  <tr>
                    <td className="py-2.5 pl-4 text-slate-600">Retur Penjualan</td>
                    <td className="py-2.5 text-right font-mono tabular-nums text-[#C24141]">
                      ({formatRupiah(income.salesReturns)})
                    </td>
                    <td className="py-2.5 text-right text-slate-400">-</td>
                  </tr>
                )}
                <tr>
                  <td className="py-2.5">Harga Pokok Penjualan (HPP)</td>
                  <td className="py-2.5 text-right font-mono tabular-nums text-[#C24141]">
                    ({formatRupiah(income.cogs)})
                  </td>
                  <td className="py-2.5 text-right font-mono tabular-nums text-slate-500">
                    {income.comparative?.available ? formatRupiah(income.comparative.cogs ?? 0) : 'Belum tersedia'}
                  </td>
                </tr>
                <tr className="bg-[#F5F7F5] font-semibold">
                  <td className="py-2.5 px-2">Laba Kotor</td>
                  <td className="py-2.5 px-2 text-right font-mono tabular-nums">{formatRupiah(income.grossProfit)}</td>
                  <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-600">
                    {income.comparative?.available ? formatRupiah(income.comparative.grossProfit ?? 0) : 'Belum tersedia'}
                  </td>
                </tr>
                {income.otherIncome > 0 && (
                  <tr>
                    <td className="py-2.5">Pendapatan Lain-Lain</td>
                    <td className="py-2.5 text-right font-mono tabular-nums">{formatRupiah(income.otherIncome)}</td>
                    <td className="py-2.5 text-right text-slate-400">-</td>
                  </tr>
                )}
                {income.operatingExpenses.map((e) => (
                  <tr key={e.code}>
                    <td className="py-2 pl-4 text-slate-700">{e.name}</td>
                    <td className="py-2 text-right font-mono tabular-nums text-[#C24141]">
                      ({formatRupiah(e.amount)})
                    </td>
                    <td className="py-2 text-right text-slate-400">-</td>
                  </tr>
                ))}
                {income.interestExpense > 0 && (
                  <tr>
                    <td className="py-2 pl-4 text-slate-700">Beban Bunga Pinjaman</td>
                    <td className="py-2 text-right font-mono tabular-nums text-[#C24141]">
                      ({formatRupiah(income.interestExpense)})
                    </td>
                    <td className="py-2 text-right text-slate-400">-</td>
                  </tr>
                )}
                {income.taxExpense > 0 && (
                  <tr>
                    <td className="py-2 pl-4 text-slate-700">Beban Pajak Penghasilan</td>
                    <td className="py-2 text-right font-mono tabular-nums text-[#C24141]">
                      ({formatRupiah(income.taxExpense)})
                    </td>
                    <td className="py-2 text-right text-slate-400">-</td>
                  </tr>
                )}
                <tr className="font-semibold">
                  <td className="py-2.5">Total Beban Usaha</td>
                  <td className="py-2.5 text-right font-mono tabular-nums text-[#C24141]">
                    ({formatRupiah(income.totalExpenses)})
                  </td>
                  <td className="py-2.5 text-right font-mono tabular-nums text-slate-500">
                    {income.comparative?.available ? formatRupiah(income.comparative.totalExpenses ?? 0) : 'Belum tersedia'}
                  </td>
                </tr>
                <tr className="bg-[#C4EEA3]/35 text-base font-bold">
                  <td className="py-3 px-2">Laba / (Rugi) Bersih</td>
                  <td
                    className={`py-3 px-2 text-right font-mono tabular-nums ${
                      income.netProfit >= 0 ? 'text-[#176B4B]' : 'text-[#C24141]'
                    }`}
                  >
                    {formatRupiah(income.netProfit)}
                  </td>
                  <td className="py-3 px-2 text-right font-mono tabular-nums text-slate-700">
                    {income.comparative?.available ? formatRupiah(income.comparative.netProfit ?? 0) : 'Belum tersedia'}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )}

        {tab === 'posisi_keuangan' && (
          <div className="space-y-6">
            <div className="flex items-center gap-2 text-xs font-semibold">
              {bs.isBalanced ? (
                <span className="inline-flex items-center gap-1.5 text-[#176B4B]">
                  <CheckCircle2 className="h-4 w-4" /> Neraca Seimbang (Total Aset = Liabilitas + Ekuitas)
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-[#C24141]">
                  <AlertTriangle className="h-4 w-4" /> Neraca Tidak Seimbang!
                </span>
              )}
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              {/* ASET */}
              <div>
                <h3 className="text-sm font-bold text-[#20352C] mb-2">ASET</h3>
                <table className="w-full text-sm">
                  <tbody className="divide-y divide-slate-100">
                    {bs.assets.cashBreakdown.map((c) => (
                      <tr key={c.code}>
                        <td className="py-2 text-slate-700">{c.name}</td>
                        <td className="py-2 text-right font-mono tabular-nums">{formatRupiah(c.amount)}</td>
                      </tr>
                    ))}
                    <tr>
                      <td className="py-2 text-slate-700">Piutang Usaha</td>
                      <td className="py-2 text-right font-mono tabular-nums">{formatRupiah(bs.assets.receivables)}</td>
                    </tr>
                    <tr>
                      <td className="py-2 text-slate-700">Persediaan Barang</td>
                      <td className="py-2 text-right font-mono tabular-nums">{formatRupiah(bs.assets.inventory)}</td>
                    </tr>
                    {bs.assets.otherCurrentAssets > 0 && (
                      <tr>
                        <td className="py-2 text-slate-700">Aset Lancar Lainnya</td>
                        <td className="py-2 text-right font-mono tabular-nums">
                          {formatRupiah(bs.assets.otherCurrentAssets)}
                        </td>
                      </tr>
                    )}
                    <tr className="bg-[#F5F7F5] font-semibold">
                      <td className="py-2 px-2">Total Aset Lancar</td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums">
                        {formatRupiah(bs.assets.totalCurrentAssets)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2 text-slate-700">Aset Tetap (Harga Perolehan)</td>
                      <td className="py-2 text-right font-mono tabular-nums">
                        {formatRupiah(bs.assets.fixedAssetsCost)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2 text-slate-700">Akumulasi Penyusutan</td>
                      <td className="py-2 text-right font-mono tabular-nums text-[#C24141]">
                        ({formatRupiah(bs.assets.accumulatedDepreciation)})
                      </td>
                    </tr>
                    <tr className="bg-[#C4EEA3]/35 font-bold text-base">
                      <td className="py-2.5 px-2">TOTAL ASET</td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-[#176B4B]">
                        {formatRupiah(bs.assets.totalAssets)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* LIABILITAS & EKUITAS */}
              <div>
                <h3 className="text-sm font-bold text-[#20352C] mb-2">LIABILITAS & EKUITAS</h3>
                <table className="w-full text-sm">
                  <tbody className="divide-y divide-slate-100">
                    <tr>
                      <td className="py-2 text-slate-700">Utang Usaha</td>
                      <td className="py-2 text-right font-mono tabular-nums">
                        {formatRupiah(bs.liabilities.accountsPayable)}
                      </td>
                    </tr>
                    {bs.liabilities.accruedAndTaxPayable > 0 && (
                      <tr>
                        <td className="py-2 text-slate-700">Utang Beban & Pajak</td>
                        <td className="py-2 text-right font-mono tabular-nums">
                          {formatRupiah(bs.liabilities.accruedAndTaxPayable)}
                        </td>
                      </tr>
                    )}
                    <tr>
                      <td className="py-2 text-slate-700">Utang Pinjaman Usaha</td>
                      <td className="py-2 text-right font-mono tabular-nums">
                        {formatRupiah(bs.liabilities.loansPayable)}
                      </td>
                    </tr>
                    <tr className="bg-[#F5F7F5] font-semibold">
                      <td className="py-2 px-2">Total Liabilitas</td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums">
                        {formatRupiah(bs.liabilities.totalLiabilities)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2 text-slate-700">Modal Pemilik</td>
                      <td className="py-2 text-right font-mono tabular-nums">{formatRupiah(bs.equity.ownerCapital)}</td>
                    </tr>
                    {bs.equity.retainedEarnings !== 0 && (
                      <tr>
                        <td className="py-2 text-slate-700">Saldo Laba Ditahan</td>
                        <td className="py-2 text-right font-mono tabular-nums">
                          {formatRupiah(bs.equity.retainedEarnings)}
                        </td>
                      </tr>
                    )}
                    <tr>
                      <td className="py-2 text-slate-700">Laba / (Rugi) Periode Berjalan</td>
                      <td className="py-2 text-right font-mono tabular-nums">
                        {formatRupiah(bs.equity.currentNetProfit)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2 text-slate-700">Pengambilan Pribadi (Prive)</td>
                      <td className="py-2 text-right font-mono tabular-nums text-[#C24141]">
                        ({formatRupiah(bs.equity.drawings)})
                      </td>
                    </tr>
                    <tr className="bg-[#F5F7F5] font-semibold">
                      <td className="py-2 px-2">Total Ekuitas</td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums">
                        {formatRupiah(bs.equity.totalEquity)}
                      </td>
                    </tr>
                    <tr className="bg-[#C4EEA3]/35 font-bold text-base">
                      <td className="py-2.5 px-2">TOTAL LIABILITAS + EKUITAS</td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-[#176B4B]">
                        {formatRupiah(bs.totalLiabilitiesAndEquity)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-xl bg-[#F5F7F5] p-3.5 text-xs text-slate-600">
              Periode Pembanding ({bs.comparative?.asOfDate}):{' '}
              {bs.comparative?.available
                ? `Total Aset ${formatRupiah(bs.comparative.totalAssets ?? 0)} · Total Ekuitas ${formatRupiah(bs.comparative.totalEquity ?? 0)}`
                : 'Belum tersedia (belum ada pencatatan transaksi pada periode sebelumnya).'}
            </div>
          </div>
        )}

        {tab === 'calk' && (
          <div className="space-y-5 text-sm leading-relaxed text-slate-700">
            <div>
              <h3 className="font-bold text-[#20352C]">1. Informasi Umum Entitas</h3>
              <p className="mt-1">
                <strong>{dataset.business.name}</strong> adalah usaha mikro yang bergerak di bidang{' '}
                <span className="capitalize">{dataset.business.businessType}</span>, dimiliki/dikelola oleh{' '}
                <strong>{dataset.business.ownerName}</strong>. Pembukuan dimulai sejak tanggal{' '}
                {dataset.business.startDate}.
              </p>
            </div>

            <div>
              <h3 className="font-bold text-[#20352C]">2. Dasar Penyusunan Laporan Keuangan</h3>
              <p className="mt-1">
                Laporan keuangan disusun mengacu pada Standar Akuntansi Keuangan Entitas Mikro, Kecil, dan Menengah
                (SAK EMKM) dengan dasar akrual, konsep entitas bisnis (pemisahan kekayaan pribadi pemilik), asumsi
                kelangsungan usaha, dan pengukuran biaya historis dalam mata uang Rupiah (IDR).
              </p>
              <p className="mt-2 rounded-xl border border-slate-200 bg-[#F5F7F5] p-3 text-xs">
                <strong>Status Verifikasi Kepatuhan SAK EMKM:</strong>{' '}
                {isFinal
                  ? 'Saldo awal telah diverifikasi dan periode telah melalui pemeriksaan tutup buku bulanan.'
                  : 'Laporan masih berstatus sementara karena saldo awal belum diverifikasi penuh atau periode berjalan belum dilakukan tutup buku final.'}
              </p>
            </div>

            <div>
              <h3 className="font-bold text-[#20352C]">3. Kebijakan Akuntansi yang Signifikan</h3>
              <ul className="mt-1 list-disc pl-5 space-y-1">
                <li>Pengakuan pendapatan dan beban dicatat menggunakan basis akrual saat transaksi terjadi.</li>
                <li>Persediaan dinilai menggunakan metode rata-rata tertimbang bergerak (moving weighted average).</li>
                <li>Aset tetap dicatat berdasarkan biaya perolehan dan disusutkan menggunakan metode garis lurus tanpa nilai residu.</li>
              </ul>
            </div>

            <div>
              <h3 className="font-bold text-[#20352C]">4. Penjelasan dan Rincian Akun Material</h3>
              <div className="mt-2 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 p-3">
                  <div className="text-xs font-semibold text-slate-500">Kas, Bank & Dompet Digital</div>
                  <div className="mt-1 font-mono font-bold tabular-nums">{formatRupiah(bs.assets.cashAndBank)}</div>
                </div>
                <div className="rounded-xl border border-slate-200 p-3">
                  <div className="text-xs font-semibold text-slate-500">Persediaan Akhir</div>
                  <div className="mt-1 font-mono font-bold tabular-nums">{formatRupiah(bs.assets.inventory)}</div>
                </div>
                <div className="rounded-xl border border-slate-200 p-3">
                  <div className="text-xs font-semibold text-slate-500">Nilai Buku Aset Tetap</div>
                  <div className="mt-1 font-mono font-bold tabular-nums">{formatRupiah(bs.assets.fixedAssetsNet)}</div>
                </div>
                <div className="rounded-xl border border-slate-200 p-3">
                  <div className="text-xs font-semibold text-slate-500">Total Beban Periode Ini</div>
                  <div className="mt-1 font-mono font-bold tabular-nums">{formatRupiah(income.totalExpenses)}</div>
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === 'arus_kas' && (
          <table className="w-full text-sm">
            <tbody className="divide-y divide-slate-100">
              <tr className="font-semibold bg-[#F5F7F5]">
                <td className="py-2.5 px-2" colSpan={2}>Aktivitas Operasional</td>
              </tr>
              <tr>
                <td className="py-2 pl-4">Penerimaan Kas Operasional</td>
                <td className="py-2 text-right font-mono tabular-nums">{formatRupiah(cf.operatingInflows)}</td>
              </tr>
              <tr>
                <td className="py-2 pl-4">Pengeluaran Kas Operasional</td>
                <td className="py-2 text-right font-mono tabular-nums text-[#C24141]">
                  ({formatRupiah(cf.operatingOutflows)})
                </td>
              </tr>
              <tr className="font-semibold">
                <td className="py-2">Arus Kas Bersih Operasional</td>
                <td className="py-2 text-right font-mono tabular-nums">{formatRupiah(cf.operatingNet)}</td>
              </tr>
              <tr className="font-semibold bg-[#F5F7F5]">
                <td className="py-2.5 px-2" colSpan={2}>Aktivitas Investasi</td>
              </tr>
              <tr>
                <td className="py-2 pl-4">Penerimaan Pelepasan Aset</td>
                <td className="py-2 text-right font-mono tabular-nums">{formatRupiah(cf.investingInflows)}</td>
              </tr>
              <tr>
                <td className="py-2 pl-4">Pembelian Aset Tetap</td>
                <td className="py-2 text-right font-mono tabular-nums text-[#C24141]">
                  ({formatRupiah(cf.investingOutflows)})
                </td>
              </tr>
              <tr className="font-semibold">
                <td className="py-2">Arus Kas Bersih Investasi</td>
                <td className="py-2 text-right font-mono tabular-nums">{formatRupiah(cf.investingNet)}</td>
              </tr>
              <tr className="font-semibold bg-[#F5F7F5]">
                <td className="py-2.5 px-2" colSpan={2}>Aktivitas Pendanaan</td>
              </tr>
              <tr>
                <td className="py-2 pl-4">Setoran Modal & Pinjaman Masuk</td>
                <td className="py-2 text-right font-mono tabular-nums">{formatRupiah(cf.financingInflows)}</td>
              </tr>
              <tr>
                <td className="py-2 pl-4">Prive & Pembayaran Pokok Pinjaman</td>
                <td className="py-2 text-right font-mono tabular-nums text-[#C24141]">
                  ({formatRupiah(cf.financingOutflows)})
                </td>
              </tr>
              <tr className="font-semibold">
                <td className="py-2">Arus Kas Bersih Pendanaan</td>
                <td className="py-2 text-right font-mono tabular-nums">{formatRupiah(cf.financingNet)}</td>
              </tr>
              <tr className="bg-[#C4EEA3]/35 font-bold text-base">
                <td className="py-3 px-2">Saldo Kas Akhir Periode</td>
                <td className="py-3 px-2 text-right font-mono tabular-nums text-[#176B4B]">
                  {formatRupiah(cf.endingCash)}
                </td>
              </tr>
            </tbody>
          </table>
        )}

        {tab === 'perubahan_modal' && (
          <table className="w-full text-sm">
            <tbody className="divide-y divide-slate-100">
              <tr>
                <td className="py-2.5">Ekuitas Awal Periode</td>
                <td className="py-2.5 text-right font-mono tabular-nums">{formatRupiah(eq.beginningEquity)}</td>
              </tr>
              <tr>
                <td className="py-2.5">Tambahan Setoran Modal</td>
                <td className="py-2.5 text-right font-mono tabular-nums text-[#176B4B]">
                  +{formatRupiah(eq.capitalInjections)}
                </td>
              </tr>
              <tr>
                <td className="py-2.5">Laba / (Rugi) Bersih Periode Berjalan</td>
                <td className="py-2.5 text-right font-mono tabular-nums">{formatRupiah(eq.netProfit)}</td>
              </tr>
              <tr>
                <td className="py-2.5">Pengambilan Pribadi (Prive)</td>
                <td className="py-2.5 text-right font-mono tabular-nums text-[#C24141]">
                  ({formatRupiah(eq.drawings)})
                </td>
              </tr>
              <tr className="bg-[#C4EEA3]/35 font-bold text-base">
                <td className="py-3 px-2">Ekuitas Akhir Periode</td>
                <td className="py-3 px-2 text-right font-mono tabular-nums text-[#176B4B]">
                  {formatRupiah(eq.endingEquity)}
                </td>
              </tr>
            </tbody>
          </table>
        )}

        {tab === 'buku_kas' && (
          <div className="space-y-6">
            {ledger
              .filter((l) => l.account.isCashAccount)
              .map((l) => (
                <div key={l.account.code} className="space-y-2">
                  <div className="flex items-center justify-between font-bold text-sm">
                    <span>
                      {l.account.code} · {l.account.name}
                    </span>
                    <span className="font-mono tabular-nums text-[#176B4B]">
                      Saldo Akhir: {formatRupiah(l.endingBalance)}
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500">
                          <th className="py-1.5 text-left">Tanggal</th>
                          <th className="py-1.5 text-left">Ref</th>
                          <th className="py-1.5 text-left">Keterangan</th>
                          <th className="py-1.5 text-right">Masuk (Debit)</th>
                          <th className="py-1.5 text-right">Keluar (Kredit)</th>
                          <th className="py-1.5 text-right">Saldo</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {l.rows.map((r, i) => (
                          <tr
                            key={`${r.referenceNo}_${i}`}
                            onClick={() => openDrillDown(r.transactionId)}
                            className="cursor-pointer hover:bg-[#F5F7F5]"
                          >
                            <td className="py-2">{r.date}</td>
                            <td className="py-2 font-mono text-[#176B4B] underline">{r.referenceNo}</td>
                            <td className="py-2">{r.description}</td>
                            <td className="py-2 text-right font-mono tabular-nums">
                              {r.debit > 0 ? formatRupiah(r.debit) : '-'}
                            </td>
                            <td className="py-2 text-right font-mono tabular-nums text-[#C24141]">
                              {r.credit > 0 ? formatRupiah(r.credit) : '-'}
                            </td>
                            <td className="py-2 text-right font-mono font-semibold tabular-nums">
                              {formatRupiah(r.runningBalance)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
          </div>
        )}

        {tab === 'jurnal_umum' && (
          <div className="space-y-4">
            {dataset.journalEntries
              .filter((je) => je.date >= range.start && je.date <= range.end)
              .map((je) => (
                <div key={je.id} className="rounded-xl border border-slate-200 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => openDrillDown(je.transactionId)}
                      className="text-[#176B4B] hover:underline font-mono"
                    >
                      {je.date} · {je.referenceNo}
                    </button>
                    <span className="text-slate-600">{je.description}</span>
                  </div>
                  <table className="mt-2 w-full text-xs">
                    <tbody className="divide-y divide-slate-100">
                      {je.lines.map((l) => (
                        <tr key={l.id}>
                          <td className="py-1.5 font-mono text-slate-500 w-14">{l.accountCode}</td>
                          <td className="py-1.5">{l.accountName}</td>
                          <td className="py-1.5 text-right font-mono tabular-nums w-28">
                            {l.debit > 0 ? formatRupiah(l.debit) : '-'}
                          </td>
                          <td className="py-1.5 text-right font-mono tabular-nums w-28">
                            {l.credit > 0 ? formatRupiah(l.credit) : '-'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))}
          </div>
        )}

        {tab === 'buku_besar' && (
          <div className="space-y-6">
            {ledger.map((l) => (
              <div key={l.account.code} className="rounded-xl border border-slate-200 p-4 space-y-2">
                <div className="flex items-center justify-between text-sm font-bold">
                  <span>
                    {l.account.code} — {l.account.name}
                  </span>
                  <span className="font-mono tabular-nums text-[#176B4B]">
                    Saldo: {formatRupiah(l.endingBalance)}
                  </span>
                </div>
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-1 text-left">Tanggal</th>
                      <th className="py-1 text-left">Ref</th>
                      <th className="py-1 text-left">Uraian</th>
                      <th className="py-1 text-right">Debit</th>
                      <th className="py-1 text-right">Kredit</th>
                      <th className="py-1 text-right">Saldo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {l.rows.map((r, idx) => (
                      <tr
                        key={`${r.referenceNo}_${idx}`}
                        onClick={() => openDrillDown(r.transactionId)}
                        className="cursor-pointer hover:bg-[#F5F7F5]"
                      >
                        <td className="py-1.5">{r.date}</td>
                        <td className="py-1.5 font-mono text-[#176B4B] underline">{r.referenceNo}</td>
                        <td className="py-1.5">{r.description}</td>
                        <td className="py-1.5 text-right font-mono tabular-nums">
                          {r.debit > 0 ? formatRupiah(r.debit) : '-'}
                        </td>
                        <td className="py-1.5 text-right font-mono tabular-nums">
                          {r.credit > 0 ? formatRupiah(r.credit) : '-'}
                        </td>
                        <td className="py-1.5 text-right font-mono font-semibold tabular-nums">
                          {formatRupiah(r.runningBalance)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
          </div>
        )}

        {tab === 'neraca_saldo' && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                  <th className="py-2">Kode</th>
                  <th className="py-2">Nama Akun</th>
                  <th className="py-2 text-right">Debit</th>
                  <th className="py-2 text-right">Kredit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tb.rows.map((r) => (
                  <tr key={r.code}>
                    <td className="py-2 font-mono text-slate-500">{r.code}</td>
                    <td className="py-2">{r.name}</td>
                    <td className="py-2 text-right font-mono tabular-nums">
                      {r.debit > 0 ? formatRupiah(r.debit) : '-'}
                    </td>
                    <td className="py-2 text-right font-mono tabular-nums">
                      {r.credit > 0 ? formatRupiah(r.credit) : '-'}
                    </td>
                  </tr>
                ))}
                <tr className="bg-[#C4EEA3]/35 font-bold">
                  <td className="py-2.5 px-2" colSpan={2}>
                    TOTAL NERACA SALDO ({tb.isBalanced ? 'SEIMBANG' : 'TIDAK SEIMBANG'})
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono tabular-nums">{formatRupiah(tb.totalDebit)}</td>
                  <td className="py-2.5 px-2 text-right font-mono tabular-nums">{formatRupiah(tb.totalCredit)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        )}

        {tab === 'persediaan' && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                  <th className="py-2">SKU</th>
                  <th className="py-2">Nama Barang</th>
                  <th className="py-2 text-right">Stok</th>
                  <th className="py-2 text-right">Harga Rata-Rata</th>
                  <th className="py-2 text-right">Nilai Persediaan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dataset.products.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2 font-mono text-xs">{p.sku}</td>
                    <td className="py-2 font-medium">{p.name}</td>
                    <td className="py-2 text-right font-mono tabular-nums">
                      {p.stockQty} {p.unit}
                    </td>
                    <td className="py-2 text-right font-mono tabular-nums">{formatRupiah(p.averageCost)}</td>
                    <td className="py-2 text-right font-mono font-bold tabular-nums">{formatRupiah(p.totalValue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'utang_piutang' && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                  <th className="py-2">Jenis</th>
                  <th className="py-2">Ref</th>
                  <th className="py-2">Pihak Terkait</th>
                  <th className="py-2 text-right">Total</th>
                  <th className="py-2 text-right">Sisa Tagihan</th>
                  <th className="py-2 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dataset.debts.map((d) => (
                  <tr key={d.id}>
                    <td className="py-2">{d.kind === 'receivable' ? 'Piutang' : 'Utang'}</td>
                    <td className="py-2 font-mono text-xs">{d.referenceNo}</td>
                    <td className="py-2">{d.contactName}</td>
                    <td className="py-2 text-right font-mono tabular-nums">{formatRupiah(d.totalAmount)}</td>
                    <td className="py-2 text-right font-mono font-semibold tabular-nums">
                      {formatRupiah(d.remainingAmount)}
                    </td>
                    <td className="py-2 text-right text-xs font-semibold capitalize">{d.status.replace('_', ' ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'aset_tetap' && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                  <th className="py-2">Nama Aset</th>
                  <th className="py-2">Tanggal</th>
                  <th className="py-2 text-right">Harga Perolehan</th>
                  <th className="py-2 text-right">Akum. Penyusutan</th>
                  <th className="py-2 text-right">Nilai Buku</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dataset.fixedAssets.map((a) => (
                  <tr key={a.id}>
                    <td className="py-2 font-medium">{a.name}</td>
                    <td className="py-2 text-xs">{a.acquisitionDate}</td>
                    <td className="py-2 text-right font-mono tabular-nums">{formatRupiah(a.acquisitionCost)}</td>
                    <td className="py-2 text-right font-mono tabular-nums text-[#C24141]">
                      {formatRupiah(a.accumulatedDepreciation)}
                    </td>
                    <td className="py-2 text-right font-mono font-bold tabular-nums text-[#176B4B]">
                      {formatRupiah(a.bookValue)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Drill-down Transaction Modal */}
      {drillTx && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#20352C]">Rincian Transaksi {drillTx.referenceNo}</h3>
              <button
                type="button"
                onClick={() => setDrillTx(null)}
                className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Tanggal</span>
                <span className="font-semibold">{drillTx.date}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Kategori</span>
                <span className="font-semibold capitalize">{drillTx.category.replace(/_/g, ' ')}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Nominal</span>
                <span className="font-mono font-bold text-[#176B4B]">{formatRupiah(drillTx.amount)}</span>
              </div>
              <div className="pt-2 border-t border-slate-100">
                <div className="text-xs text-slate-500">Catatan</div>
                <div className="mt-0.5 text-[#20352C]">{drillTx.notes}</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
