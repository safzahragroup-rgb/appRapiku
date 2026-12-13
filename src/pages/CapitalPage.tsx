import React from 'react';
import { useNavigate } from 'react-router-dom';
import { formatRupiah, generateBalanceSheet, generateEquityChangeStatement } from '../accounting/engine.ts';
import { useRapiKu } from '../context/RapiKuContext.tsx';

export const CapitalPage: React.FC = () => {
  const { dataset } = useRapiKu();
  const navigate = useNavigate();

  if (!dataset) return null;

  const today = new Date().toISOString().slice(0, 10);
  const bs = generateBalanceSheet(dataset, today);
  const eq = generateEquityChangeStatement(dataset);

  const capitalTxs = dataset.transactions.filter(
    (t) => t.category === 'tambahan_modal' || t.category === 'pengambilan_pribadi'
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#20352C]">Modal Usaha & Pengambilan Pribadi</h1>
          <p className="text-sm text-slate-600 mt-1">
            Pengambilan pribadi (Prive) mengurangi modal pemilik di Neraca, bukan mengurangi laba usaha.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/transaksi')}
          className="min-h-[44px] rounded-xl bg-[#176B4B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#12563C]"
        >
          Catat Setoran / Prive
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-semibold text-slate-500">Modal Disetor Pemilik</div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#20352C]">
            {formatRupiah(bs.equity.ownerCapital)}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-semibold text-slate-500">Pengambilan Pribadi (Prive)</div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#C24141]">
            {formatRupiah(bs.equity.drawings)}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-semibold text-slate-500">Total Ekuitas Saat Ini</div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#176B4B]">
            {formatRupiah(eq.endingEquity)}
          </div>
        </div>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
        <h2 className="text-base font-bold text-[#20352C]">Riwayat Setoran Modal & Pengambilan Pribadi</h2>
        {capitalTxs.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">Belum ada transaksi modal atau prive.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {capitalTxs.map((t) => (
              <div key={t.id} className="flex items-center justify-between py-3 text-sm">
                <div>
                  <div className="font-semibold text-[#20352C]">{t.notes}</div>
                  <div className="text-xs text-slate-500">
                    {t.date} · {t.category === 'tambahan_modal' ? 'Setoran Modal' : 'Pengambilan Pribadi (Prive)'}
                  </div>
                </div>
                <div
                  className={`font-mono font-bold tabular-nums ${
                    t.category === 'tambahan_modal' ? 'text-[#176B4B]' : 'text-[#C24141]'
                  }`}
                >
                  {t.category === 'tambahan_modal' ? '+' : '-'}
                  {formatRupiah(t.amount)}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
