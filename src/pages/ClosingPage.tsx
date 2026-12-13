import React, { useMemo, useState } from 'react';
import { CheckCircle2, Lock, Unlock } from 'lucide-react';
import { formatRupiah, generateBalanceSheet } from '../accounting/engine.ts';
import { useRapiKu } from '../context/RapiKuContext.tsx';

const CLOSING_CHECKLIST = [
  { id: 'cash', label: 'Periksa uang tunai di laci dan saldo rekening bank / dompet digital.' },
  { id: 'stock', label: 'Cocokkan catatan stok barang fisik (stok opname).' },
  { id: 'payables', label: 'Periksa seluruh utang usaha yang belum dibayar.' },
  { id: 'receivables', label: 'Periksa seluruh piutang pelanggan dan jatuh temponya.' },
  { id: 'accrued_exp', label: 'Catat biaya yang belum dibayar (misal listrik/air akhir bulan).' },
  { id: 'accrued_rev', label: 'Catat pendapatan yang masih harus diterima jika ada.' },
  { id: 'prepaid', label: 'Periksa pembayaran di muka (misal sewa tahunan).' },
  { id: 'depreciation', label: 'Hitung penyusutan aset tetap untuk bulan ini.' },
  { id: 'tax', label: 'Periksa pencatatan pajak penghasilan UMKM jika relevan.' },
  { id: 'balance', label: 'Pastikan Neraca seimbang (Total Aset = Liabilitas + Ekuitas).' },
  { id: 'finalize', label: 'Finalisasi laporan keuangan bulan ini.' },
];

export const ClosingPage: React.FC = () => {
  const { dataset, closeFinancialPeriod, reopenFinancialPeriod, runDepreciation, showToast } = useRapiKu();
  const [periodKey, setPeriodKey] = useState(() => {
    const firstDate = dataset?.transactions.find((t) => t.category !== 'saldo_awal')?.date;
    return firstDate ? firstDate.slice(0, 7) : new Date().toISOString().slice(0, 7);
  });
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [reopenReason, setReopenReason] = useState('');
  const [showConfirmClose, setShowConfirmClose] = useState(false);

  const periodRecord = useMemo(
    () => dataset?.periods.find((p) => p.periodKey === periodKey),
    [dataset, periodKey]
  );

  const balanceSheet = useMemo(
    () => (dataset ? generateBalanceSheet(dataset, `${periodKey}-31`) : null),
    [dataset, periodKey]
  );

  if (!dataset || !balanceSheet) return null;

  const isClosed = periodRecord?.status === 'closed';

  const toggleCheck = (id: string) => {
    setCheckedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#20352C]">Periksa Keuangan Bulan Ini (Tutup Buku)</h1>
          <p className="text-sm text-slate-600 mt-1">
            Pastikan catatan bulan berjalan rapi sebelum laporan dikunci sebagai laporan final.
          </p>
        </div>

        <input
          type="month"
          value={periodKey}
          onChange={(e) => setPeriodKey(e.target.value)}
          className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold"
        />
      </div>

      {/* Period Status Summary */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          {isClosed ? (
            <Lock className="h-6 w-6 text-[#176B4B]" />
          ) : (
            <Unlock className="h-6 w-6 text-[#EAB308]" />
          )}
          <div>
            <div className="font-bold text-[#20352C]">
              Periode {periodKey}: {isClosed ? 'Sudah Ditutup & Terkunci' : 'Masih Terbuka (Sementara)'}
            </div>
            <div className="text-xs text-slate-600">
              Validasi Neraca: Total Aset {formatRupiah(balanceSheet.assets.totalAssets)} = Liabilitas + Ekuitas{' '}
              {formatRupiah(balanceSheet.totalLiabilitiesAndEquity)} ({balanceSheet.isBalanced ? 'Seimbang' : 'Belum Seimbang'})
            </div>
          </div>
        </div>

        {!isClosed && (
          <button
            type="button"
            onClick={async () => {
              try {
                await runDepreciation(periodKey, `${periodKey}-28`);
              } catch (err) {
                showToast('error', err instanceof Error ? err.message : 'Gagal menjalankan penyusutan.');
              }
            }}
            className="min-h-[44px] rounded-xl border border-[#176B4B] px-4 py-2 text-xs font-semibold text-[#176B4B] hover:bg-[#F5F7F5]"
          >
            Jalankan Penyusutan Bulan Ini
          </button>
        )}
      </div>

      {/* Checklist */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
        <h2 className="text-base font-bold text-[#20352C]">Daftar Periksa Akhir Bulan</h2>
        <div className="divide-y divide-slate-100">
          {CLOSING_CHECKLIST.map((item) => {
            const checked = checkedIds.includes(item.id) || isClosed;
            return (
              <label
                key={item.id}
                className="flex min-h-[48px] cursor-pointer items-center gap-3 py-2.5 text-sm text-[#20352C]"
              >
                <input
                  type="checkbox"
                  disabled={isClosed}
                  checked={checked}
                  onChange={() => toggleCheck(item.id)}
                  className="h-5 w-5 rounded accent-[#176B4B]"
                />
                <span className={checked ? 'font-medium text-[#176B4B]' : ''}>{item.label}</span>
              </label>
            );
          })}
        </div>

        {!isClosed ? (
          <div className="pt-3 flex justify-end">
            <button
              type="button"
              onClick={() => setShowConfirmClose(true)}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#176B4B] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#12563C]"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>Kunci & Finalisasi Periode {periodKey}</span>
            </button>
          </div>
        ) : (
          <div className="mt-4 rounded-xl border border-slate-200 bg-[#F5F7F5] p-4 space-y-3">
            <div className="text-xs font-semibold text-[#20352C]">
              Pembukaan Kembali Periode (Khusus Pemilik Berwenang · Tercatat di Audit Trail)
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                value={reopenReason}
                onChange={(e) => setReopenReason(e.target.value)}
                placeholder="Alasan pembukaan kembali periode..."
                className="min-h-[44px] flex-1 rounded-xl border border-slate-300 bg-white px-3 text-sm"
              />
              <button
                type="button"
                onClick={async () => {
                  if (!reopenReason.trim()) {
                    showToast('error', 'Tuliskan alasan pembukaan periode.');
                    return;
                  }
                  await reopenFinancialPeriod(periodKey, reopenReason);
                  setReopenReason('');
                }}
                className="min-h-[44px] rounded-xl border border-[#C24141] px-4 py-2 text-xs font-semibold text-[#C24141] hover:bg-[#FEE2E2]/40"
              >
                Buka Kembali Periode
              </button>
            </div>
          </div>
        )}
      </section>

      {showConfirmClose && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <h3 className="text-lg font-bold text-[#20352C]">Kunci Periode {periodKey}?</h3>
            <p className="text-sm text-slate-600">
              Setelah dikunci, transaksi pada periode {periodKey} tidak dapat diubah atau ditambahkan agar laporan
              final tetap akurat dan terjaga.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowConfirmClose(false)}
                className="min-h-[44px] rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await closeFinancialPeriod(periodKey, checkedIds);
                    setShowConfirmClose(false);
                  } catch (err) {
                    showToast('error', err instanceof Error ? err.message : 'Gagal menutup buku.');
                  }
                }}
                className="min-h-[44px] rounded-xl bg-[#176B4B] px-5 py-2 text-sm font-semibold text-white"
              >
                Ya, Kunci Periode
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
