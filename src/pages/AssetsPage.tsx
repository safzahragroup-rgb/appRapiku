import React, { useState } from 'react';
import { Calculator, Laptop } from 'lucide-react';
import { calculateMonthlyDepreciation, formatRupiah } from '../accounting/engine.ts';
import { useRapiKu } from '../context/RapiKuContext.tsx';

export const AssetsPage: React.FC = () => {
  const { dataset, runDepreciation, showToast } = useRapiKu();
  const [periodKey, setPeriodKey] = useState(() => new Date().toISOString().slice(0, 7));

  if (!dataset) return null;

  const handleDepreciate = async () => {
    try {
      const count = await runDepreciation(periodKey, `${periodKey}-28`);
      if (count === 0) {
        showToast('info', `Tidak ada aset baru yang perlu disusutkan untuk periode ${periodKey}.`);
      }
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Gagal menjalankan penyusutan.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#20352C]">Aset Usaha & Penyusutan</h1>
          <p className="text-sm text-slate-600 mt-1">
            Metode penyusutan: Garis lurus tanpa nilai residu. Pembelian atau pelepasan aset dicatat lewat menu Transaksi.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="month"
            value={periodKey}
            onChange={(e) => setPeriodKey(e.target.value)}
            className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
          />
          <button
            type="button"
            onClick={() => void handleDepreciate()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#176B4B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#12563C] whitespace-nowrap"
          >
            <Calculator className="h-4 w-4" />
            <span>Hitung Penyusutan Periode</span>
          </button>
        </div>
      </div>

      {dataset.fixedAssets.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          <Laptop className="mx-auto h-8 w-8 text-slate-400 mb-2" />
          Belum ada aset tetap tercatat. Gunakan jenis transaksi <strong>Pembelian Aset / Peralatan</strong> untuk
          menambahkan aset usaha.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {dataset.fixedAssets.map((a) => (
            <div key={a.id} className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-bold text-[#20352C]">{a.name}</h2>
                  <div className="text-xs text-slate-500 mt-0.5">
                    Perolehan: {a.acquisitionDate} · Umur manfaat: {a.usefulLifeMonths} bulan
                  </div>
                </div>
                <span className="text-xs font-semibold text-[#176B4B] capitalize">
                  {a.status === 'active' ? 'Aktif' : 'Dilepas'}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#F5F7F5] p-3 text-xs">
                <div>
                  <div className="text-slate-500">Harga Beli</div>
                  <div className="font-mono font-semibold tabular-nums mt-0.5">{formatRupiah(a.acquisitionCost)}</div>
                </div>
                <div>
                  <div className="text-slate-500">Akumulasi</div>
                  <div className="font-mono font-semibold tabular-nums text-[#C24141] mt-0.5">
                    {formatRupiah(a.accumulatedDepreciation)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Nilai Buku</div>
                  <div className="font-mono font-bold tabular-nums text-[#176B4B] mt-0.5">
                    {formatRupiah(a.bookValue)}
                  </div>
                </div>
              </div>

              <div className="text-xs text-slate-600 flex justify-between">
                <span>Penyusutan / bulan: {formatRupiah(calculateMonthlyDepreciation(a))}</span>
                <span>Terakhir susut: {a.lastDepreciatedPeriod || 'Belum pernah'}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
