import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowDownLeft,
  ArrowUpRight,
  BookOpen,
  Boxes,
  FileBarChart2,
  GraduationCap,
  HelpCircle,
  Package,
  ReceiptText,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import {
  formatRupiah,
  generateBalanceSheet,
  generateFinancialHealthMetrics,
  generateIncomeStatement,
} from '../accounting/engine.ts';
import { useRapiKu } from '../context/RapiKuContext.tsx';

type DatePreset = 'hari_ini' | 'minggu_ini' | 'bulan_ini' | 'tahun_ini' | 'khusus';

export const DashboardPage: React.FC = () => {
  const { dataset, mode } = useRapiKu();
  const navigate = useNavigate();

  const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const [preset, setPreset] = useState<DatePreset>('bulan_ini');
  const [customStart, setCustomStart] = useState(() => `${todayStr.slice(0, 7)}-01`);
  const [customEnd, setCustomEnd] = useState(todayStr);

  const dateRange = useMemo(() => {
    const now = new Date(`${todayStr}T00:00:00Z`);
    if (preset === 'hari_ini') {
      return { start: todayStr, end: todayStr, label: 'Hari Ini' };
    }
    if (preset === 'minggu_ini') {
      const start = new Date(now);
      const day = start.getUTCDay() || 7;
      start.setUTCDate(start.getUTCDate() - day + 1);
      return { start: start.toISOString().slice(0, 10), end: todayStr, label: 'Minggu Ini' };
    }
    if (preset === 'bulan_ini') {
      return { start: `${todayStr.slice(0, 7)}-01`, end: `${todayStr.slice(0, 7)}-31`, label: 'Bulan Ini' };
    }
    if (preset === 'tahun_ini') {
      return { start: `${todayStr.slice(0, 4)}-01-01`, end: `${todayStr.slice(0, 4)}-12-31`, label: 'Tahun Ini' };
    }
    return { start: customStart, end: customEnd, label: `${customStart} s.d. ${customEnd}` };
  }, [preset, customStart, customEnd, todayStr]);

  const metrics = useMemo(() => {
    if (!dataset) return null;
    const income = generateIncomeStatement(dataset, dateRange.start, dateRange.end, dateRange.label);
    const bs = generateBalanceSheet(dataset, dateRange.end);
    const health = generateFinancialHealthMetrics(dataset, todayStr);
    const recentTx = [...dataset.transactions]
      .filter((t) => t.category !== 'saldo_awal')
      .sort((a, b) => (a.date === b.date ? b.createdAt.localeCompare(a.createdAt) : b.date.localeCompare(a.date)))
      .slice(0, 6);

    // Chart data grouped by date from actual transactions in period
    const dayMap = new Map<string, { date: string; sales: number; expense: number }>();
    for (const je of dataset.journalEntries) {
      if (je.date < dateRange.start || je.date > dateRange.end) continue;
      const cur = dayMap.get(je.date) ?? { date: je.date, sales: 0, expense: 0 };
      for (const l of je.lines) {
        if (l.accountCode === '4101' || l.accountCode === '4201') {
          cur.sales += l.credit - l.debit;
        }
        if (l.accountCode.startsWith('5') || l.accountCode.startsWith('6')) {
          cur.expense += l.debit - l.credit;
        }
      }
      dayMap.set(je.date, cur);
    }
    const chartSeries = Array.from(dayMap.values()).sort((a, b) => a.date.localeCompare(b.date)).slice(-8);

    const lowStockCount = dataset.products.filter((p) => p.stockQty <= p.minStock).length;
    const totalUnits = dataset.products.reduce((acc, p) => acc + p.stockQty, 0);

    return { income, bs, health, recentTx, chartSeries, lowStockCount, totalUnits };
  }, [dataset, dateRange, todayStr]);

  if (!dataset || !metrics) return null;

  const { income, bs, health, recentTx, chartSeries, lowStockCount, totalUnits } = metrics;
  const maxChartVal = Math.max(
    1,
    ...chartSeries.flatMap((c) => [c.sales, c.expense])
  );

  return (
    <div className="space-y-6">
      {/* Mode Belajar Quick Context Banner */}
      {mode === 'belajar' && (
        <div className="flex flex-col gap-3 rounded-2xl border border-[#176B4B]/20 bg-[#C4EEA3]/35 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <GraduationCap className="mt-0.5 h-5 w-5 shrink-0 text-[#176B4B]" />
            <div>
              <div className="text-sm font-bold text-[#20352C]">
                MODE BELAJAR · Simulasi {dataset.business.name}
              </div>
              <p className="text-xs text-slate-700 mt-0.5">
                Semua angka di bawah dihitung otomatis dari transaksi latihan. Data terpisah aman dari Mode Usaha.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('/pusat-belajar')}
            className="min-h-[44px] shrink-0 rounded-xl bg-[#176B4B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#12563C] whitespace-nowrap"
          >
            Buka Pusat Belajar
          </button>
        </div>
      )}

      {/* Hero Balance + Primary Two Action Buttons */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2 text-sm font-medium text-slate-500">
              <Wallet className="h-4 w-4 text-[#176B4B]" />
              <span>Saldo Uang Usaha (Tunai + Bank + Dompet Digital)</span>
            </div>
            <div className="mt-2 font-mono text-3xl font-bold tracking-tight tabular-nums text-[#20352C] sm:text-4xl">
              {formatRupiah(bs.assets.cashAndBank)}
            </div>
            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-600">
              {bs.assets.cashBreakdown.map((acc) => (
                <span key={acc.code} className="tabular-nums">
                  {acc.name}: <strong className="text-[#20352C]">{formatRupiah(acc.amount)}</strong>
                </span>
              ))}
            </div>
          </div>

          {/* Primary CTAs */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:w-auto">
            <button
              type="button"
              onClick={() => navigate('/transaksi?mode=masuk')}
              className="inline-flex min-h-[52px] items-center justify-center gap-2.5 rounded-2xl bg-[#176B4B] px-6 py-3 text-base font-semibold text-white transition-colors hover:bg-[#12563C] whitespace-nowrap"
            >
              <ArrowDownLeft className="h-5 w-5" />
              <span>Catat Uang Masuk</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/transaksi?mode=keluar')}
              className="inline-flex min-h-[52px] items-center justify-center gap-2.5 rounded-2xl border border-[#C24141] bg-white px-6 py-3 text-base font-semibold text-[#C24141] transition-colors hover:bg-[#FEE2E2]/40 whitespace-nowrap"
            >
              <ArrowUpRight className="h-5 w-5" />
              <span>Catat Uang Keluar</span>
            </button>
          </div>
        </div>

        {/* Educational Reminder: Saldo Kas != Laba */}
        <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-slate-200 bg-[#F5F7F5] px-4 py-3 text-xs sm:text-sm text-slate-700">
          <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#176B4B]" />
          <span>
            <strong>Penting diingat:</strong> Saldo uang usaha tidak sama dengan laba usaha. Setoran modal, pinjaman,
            dan pembelian stok memengaruhi kas tetapi bukan merupakan keuntungan atau kerugian langsung.
          </span>
        </div>
      </section>

      {/* Period Filter Bar */}
      <section className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-white p-1">
          {[
            { id: 'hari_ini' as const, label: 'Hari Ini' },
            { id: 'minggu_ini' as const, label: 'Minggu Ini' },
            { id: 'bulan_ini' as const, label: 'Bulan Ini' },
            { id: 'tahun_ini' as const, label: 'Tahun Ini' },
            { id: 'khusus' as const, label: 'Periode Khusus' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setPreset(tab.id)}
              className={`min-h-[40px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                preset === tab.id
                  ? 'bg-[#176B4B] text-white'
                  : 'text-slate-600 hover:bg-[#F5F7F5] hover:text-[#20352C]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {preset === 'khusus' && (
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 text-xs"
            />
            <span className="text-xs text-slate-500">s.d.</span>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 text-xs"
            />
          </div>
        )}
      </section>

      {/* KPI Cards Grid */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-semibold text-slate-500">Penjualan ({dateRange.label})</div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#20352C]">
            {formatRupiah(income.netSales)}
          </div>
          <div className="mt-1 text-xs text-slate-600 tabular-nums">
            HPP: {formatRupiah(income.cogs)}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-semibold text-slate-500">Biaya Usaha</div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#C24141]">
            {formatRupiah(income.totalExpenses)}
          </div>
          <div className="mt-1 text-xs text-slate-600">
            Beban operasional, bunga & pajak
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-semibold text-slate-500">Laba / (Rugi) Bersih</div>
          <div
            className={`mt-2 font-mono text-2xl font-bold tabular-nums ${
              income.netProfit >= 0 ? 'text-[#176B4B]' : 'text-[#C24141]'
            }`}
          >
            {formatRupiah(income.netProfit)}
          </div>
          <div className="mt-1 text-xs text-slate-600">
            {income.netProfit >= 0 ? 'Status: Menghasilkan laba' : 'Status: Mengalami rugi'}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-semibold text-slate-500">Utang & Piutang Aktif</div>
          <div className="mt-2 space-y-1 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Piutang Pelanggan</span>
              <strong className="font-mono tabular-nums text-[#176B4B]">
                {formatRupiah(bs.assets.receivables)}
              </strong>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Utang Usaha</span>
              <strong className="font-mono tabular-nums text-[#C24141]">
                {formatRupiah(bs.liabilities.accountsPayable + bs.liabilities.accruedAndTaxPayable)}
              </strong>
            </div>
          </div>
        </div>
      </section>

      {/* Quick Access Strip */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <button
          type="button"
          onClick={() => navigate('/transaksi?preset=penjualan_kredit')}
          className="flex min-h-[56px] items-center gap-2.5 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-left text-xs font-semibold text-[#20352C] hover:border-[#176B4B]"
        >
          <ReceiptText className="h-4 w-4 shrink-0 text-[#176B4B]" />
          <span>Penjualan Belum Dibayar</span>
        </button>
        <button
          type="button"
          onClick={() => navigate('/transaksi?preset=pembelian_utang')}
          className="flex min-h-[56px] items-center gap-2.5 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-left text-xs font-semibold text-[#20352C] hover:border-[#176B4B]"
        >
          <Boxes className="h-4 w-4 shrink-0 text-[#C24141]" />
          <span>Pembelian Secara Utang</span>
        </button>
        {dataset.business.businessType !== 'jasa' && (
          <button
            type="button"
            onClick={() => navigate('/stok')}
            className="flex min-h-[56px] items-center gap-2.5 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-left text-xs font-semibold text-[#20352C] hover:border-[#176B4B]"
          >
            <Package className="h-4 w-4 shrink-0 text-[#176B4B]" />
            <span>Stok ({totalUnits} unit)</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => navigate('/utang-piutang')}
          className="flex min-h-[56px] items-center gap-2.5 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-left text-xs font-semibold text-[#20352C] hover:border-[#176B4B]"
        >
          <Users className="h-4 w-4 shrink-0 text-[#176B4B]" />
          <span>Utang & Piutang</span>
        </button>
        <button
          type="button"
          onClick={() => navigate('/laporan')}
          className="flex min-h-[56px] items-center gap-2.5 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-left text-xs font-semibold text-[#20352C] hover:border-[#176B4B]"
        >
          <FileBarChart2 className="h-4 w-4 shrink-0 text-[#176B4B]" />
          <span>Laporan Keuangan</span>
        </button>
      </section>

      {/* Chart + Inventory Summary / Financial Health */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Perkembangan Usaha Chart */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-7">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-[#20352C] flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-[#176B4B]" />
                <span>Grafik Perkembangan Usaha</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">Perbandingan Penjualan dan Beban/HPP harian</p>
            </div>
            <div className="flex items-center gap-4 text-xs">
              <span className="flex items-center gap-1.5 text-slate-600">
                <span className="inline-block h-2.5 w-2.5 rounded-sm bg-[#176B4B]" /> Penjualan
              </span>
              <span className="flex items-center gap-1.5 text-slate-600">
                <span className="inline-block h-2.5 w-2.5 rounded-sm bg-[#C24141]" /> Beban & HPP
              </span>
            </div>
          </div>

          {chartSeries.length === 0 ? (
            <div className="mt-6 flex h-44 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-[#F5F7F5] p-4 text-center">
              <p className="text-sm font-medium text-slate-600">Belum ada data penjualan/beban di periode ini.</p>
              <button
                type="button"
                onClick={() => navigate('/transaksi')}
                className="mt-3 min-h-[40px] rounded-xl bg-[#176B4B] px-4 py-2 text-xs font-semibold text-white"
              >
                Catat Transaksi Pertama
              </button>
            </div>
          ) : (
            <div className="mt-6 grid h-48 items-end gap-3" style={{ gridTemplateColumns: `repeat(${chartSeries.length}, minmax(0, 1fr))` }}>
              {chartSeries.map((pt) => {
                const salesH = Math.max(4, Math.round((pt.sales / maxChartVal) * 140));
                const expH = Math.max(4, Math.round((pt.expense / maxChartVal) * 140));
                return (
                  <div key={pt.date} className="flex flex-col items-center gap-2">
                    <div className="flex h-36 items-end gap-1">
                      <div
                        title={`Penjualan ${pt.date}: ${formatRupiah(pt.sales)}`}
                        className="w-3 sm:w-4 rounded-t-md bg-[#176B4B] transition-all"
                        style={{ height: `${salesH}px` }}
                      />
                      <div
                        title={`Beban/HPP ${pt.date}: ${formatRupiah(pt.expense)}`}
                        className="w-3 sm:w-4 rounded-t-md bg-[#C24141]/85 transition-all"
                        style={{ height: `${expH}px` }}
                      />
                    </div>
                    <span className="font-mono text-[10px] text-slate-500">{pt.date.slice(5)}</span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Financial Health & Inventory Summary */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#20352C]">Kesehatan Usaha & Persediaan</h2>
            {dataset.business.businessType !== 'jasa' && (
              <span className="text-xs font-semibold text-slate-500 tabular-nums">
                Stok: {formatRupiah(bs.assets.inventory)}
              </span>
            )}
          </div>

          {dataset.business.businessType !== 'jasa' && lowStockCount > 0 && (
            <div className="rounded-xl border border-[#EAB308]/50 bg-[#FEF9C3] px-3.5 py-2.5 text-xs font-medium text-[#20352C]">
              Peringatan stok: {lowStockCount} barang mencapai batas stok minimum.
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl bg-[#F5F7F5] p-3">
              <div className="text-slate-500">Margin Laba Kotor</div>
              <div className="mt-1 font-mono text-base font-bold tabular-nums text-[#20352C]">
                {health.grossMarginPct !== null ? `${health.grossMarginPct}%` : 'Belum ada penjualan'}
              </div>
            </div>
            <div className="rounded-xl bg-[#F5F7F5] p-3">
              <div className="text-slate-500">Margin Laba Bersih</div>
              <div className="mt-1 font-mono text-base font-bold tabular-nums text-[#176B4B]">
                {health.netMarginPct !== null ? `${health.netMarginPct}%` : 'Belum ada penjualan'}
              </div>
            </div>
          </div>

          <div className="space-y-2.5 pt-1">
            {health.insights.slice(0, 3).map((ins) => (
              <div
                key={ins.id}
                className="rounded-xl border border-slate-100 bg-[#F5F7F5]/60 p-3 text-xs leading-relaxed text-slate-700"
              >
                <div className="font-semibold text-[#20352C]">{ins.title}</div>
                <div className="mt-0.5">{ins.message}</div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Recent Transactions */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-[#20352C]">Transaksi Terakhir</h2>
          <button
            type="button"
            onClick={() => navigate('/transaksi')}
            className="text-xs font-semibold text-[#176B4B] hover:underline"
          >
            Lihat Semua
          </button>
        </div>

        {recentTx.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-500">
            Belum ada transaksi yang dicatat. Gunakan tombol <strong>Catat Uang Masuk</strong> atau{' '}
            <strong>Catat Uang Keluar</strong> di atas.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {recentTx.map((tx) => (
              <div
                key={tx.id}
                className="flex items-center justify-between gap-4 py-3 text-sm"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-[#20352C] truncate">{tx.notes || tx.category}</div>
                  <div className="mt-0.5 text-xs text-slate-500 flex items-center gap-2">
                    <span>{tx.date}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{tx.referenceNo}</span>
                    {tx.status === 'reversed' && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#C24141] font-semibold">Dibalik</span>
                      </>
                    )}
                  </div>
                </div>
                <div className="font-mono font-bold tabular-nums text-right shrink-0 text-[#20352C]">
                  {formatRupiah(tx.amount)}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
