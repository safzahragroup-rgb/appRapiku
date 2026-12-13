import React, { useEffect, useState } from 'react';
import { Download, RefreshCw, Save, Trash2, Upload } from 'lucide-react';
import { formatRupiah } from '../accounting/engine.ts';
import type { AccountingDataset, BusinessType } from '../accounting/types.ts';
import { useRapiKu } from '../context/RapiKuContext.tsx';
import {
  exportBusinessBackupApi,
  fetchAuditLogsApi,
  restoreBusinessBackupApi,
} from '../storage/businessApiAdapter.ts';

export const SettingsPage: React.FC = () => {
  const {
    dataset,
    mode,
    authToken,
    updateBusinessProfile,
    saveOpeningBalance,
    resetBelajarDataset,
    deleteAccount,
    replaceUsahaDataset,
    showToast,
  } = useRapiKu();

  const [name, setName] = useState(dataset?.business.name ?? '');
  const [ownerName, setOwnerName] = useState(dataset?.business.ownerName ?? '');
  const [businessType, setBusinessType] = useState<BusinessType>(dataset?.business.businessType ?? 'dagang');
  const [address, setAddress] = useState(dataset?.business.address ?? '');
  const [phone, setPhone] = useState(dataset?.business.phone ?? '');

  const [cash, setCash] = useState(String(dataset?.openingBalance.cash ?? 0));
  const [bank, setBank] = useState(String(dataset?.openingBalance.bank ?? 0));
  const [ewallet, setEwallet] = useState(String(dataset?.openingBalance.ewallet ?? 0));
  const [inventory, setInventory] = useState(String(dataset?.openingBalance.inventory ?? 0));
  const [receivables, setReceivables] = useState(String(dataset?.openingBalance.receivables ?? 0));
  const [payables, setPayables] = useState(String(dataset?.openingBalance.payables ?? 0));
  const [fixedAssets, setFixedAssets] = useState(String(dataset?.openingBalance.fixedAssets ?? 0));
  const [accumDep, setAccumDep] = useState(String(dataset?.openingBalance.accumulatedDepreciation ?? 0));

  const [auditLogs, setAuditLogs] = useState<Array<Record<string, unknown>>>([]);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (mode === 'usaha' && authToken) {
      fetchAuditLogsApi(authToken).then(setAuditLogs).catch(() => {});
    }
  }, [mode, authToken]);

  if (!dataset) return null;

  const toInt = (s: string) => parseInt(s.replace(/[^0-9]/g, ''), 10) || 0;
  const computedEquity =
    toInt(cash) +
    toInt(bank) +
    toInt(ewallet) +
    toInt(inventory) +
    toInt(receivables) +
    toInt(fixedAssets) -
    toInt(accumDep) -
    toInt(payables);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateBusinessProfile({ name, ownerName, businessType, address, phone });
  };

  const handleSaveOpening = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await saveOpeningBalance({
        cash: toInt(cash),
        bank: toInt(bank),
        ewallet: toInt(ewallet),
        inventory: toInt(inventory),
        receivables: toInt(receivables),
        payables: toInt(payables),
        fixedAssets: toInt(fixedAssets),
        accumulatedDepreciation: toInt(accumDep),
        equity: Math.max(0, computedEquity),
        skipped: false,
        verified: true,
      });
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Gagal menyimpan saldo awal.');
    }
  };

  const handleExportJson = async () => {
    const payload =
      mode === 'usaha' && authToken
        ? await exportBusinessBackupApi(authToken)
        : { exportedAt: new Date().toISOString(), dataset };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rapiku-cadangan-${dataset.business.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRestoreJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !authToken) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}')) as { dataset?: AccountingDataset };
        if (!parsed.dataset) throw new Error('Berkas cadangan tidak valid.');
        const restored = await restoreBusinessBackupApi(authToken, parsed.dataset);
        replaceUsahaDataset(restored);
        showToast('success', 'Cadangan data berhasil dipulihkan.');
      } catch (err) {
        showToast('error', err instanceof Error ? err.message : 'Gagal memulihkan cadangan.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#20352C]">Pengaturan & Keamanan Data</h1>
        <p className="text-sm text-slate-600 mt-1">
          Kelola profil usaha, verifikasi saldo awal, ekspor cadangan data, dan kontrol privasi.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={handleSaveProfile} className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
          <h2 className="text-base font-bold text-[#20352C]">Profil Usaha</h2>
          <div>
            <label className="block text-xs font-semibold mb-1">Nama Usaha</label>
            <input type="text" required value={name} onChange={(e) => setName(e.target.value)} className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Nama Pemilik</label>
            <input type="text" required value={ownerName} onChange={(e) => setOwnerName(e.target.value)} className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Jenis Usaha</label>
            <select value={businessType} onChange={(e) => setBusinessType(e.target.value as BusinessType)} className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm">
              <option value="dagang">Dagang</option>
              <option value="jasa">Jasa</option>
              <option value="produksi">Produksi</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Alamat</label>
              <input type="text" value={address} onChange={(e) => setAddress(e.target.value)} className="min-h-[40px] w-full rounded-xl border border-slate-300 px-3 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Telepon / WA</label>
              <input type="text" value={phone} onChange={(e) => setPhone(e.target.value)} className="min-h-[40px] w-full rounded-xl border border-slate-300 px-3 text-sm" />
            </div>
          </div>
          <button type="submit" className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#176B4B] px-5 py-2 text-sm font-semibold text-white">
            <Save className="h-4 w-4" />
            <span>Simpan Profil</span>
          </button>
        </form>

        <form onSubmit={handleSaveOpening} className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
          <h2 className="text-base font-bold text-[#20352C]">Saldo Awal Pembukuan ({dataset.business.startDate})</h2>
          <div className="grid grid-cols-2 gap-3">
            {[
              { label: 'Tunai', val: cash, set: setCash },
              { label: 'Bank', val: bank, set: setBank },
              { label: 'Dompet Digital', val: ewallet, set: setEwallet },
              { label: 'Persediaan', val: inventory, set: setInventory },
              { label: 'Piutang Awal', val: receivables, set: setReceivables },
              { label: 'Utang Awal', val: payables, set: setPayables },
              { label: 'Aset Tetap', val: fixedAssets, set: setFixedAssets },
              { label: 'Akum. Penyusutan', val: accumDep, set: setAccumDep },
            ].map((f) => (
              <div key={f.label}>
                <label className="block text-xs font-semibold text-slate-600 mb-1">{f.label}</label>
                <input type="number" min={0} value={f.val} onChange={(e) => f.set(e.target.value)} className="min-h-[40px] w-full rounded-xl border border-slate-300 px-3 font-mono text-sm" />
              </div>
            ))}
          </div>
          <div className="rounded-xl bg-[#F5F7F5] p-3 text-xs flex justify-between">
            <span>Modal Awal Terhitung:</span>
            <strong className="font-mono text-[#176B4B]">{formatRupiah(computedEquity)}</strong>
          </div>
          <button type="submit" className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#176B4B] px-5 py-2 text-sm font-semibold text-white">
            <Save className="h-4 w-4" />
            <span>Verifikasi & Simpan Saldo Awal</span>
          </button>
        </form>
      </div>

      {/* Backup / Restore / Mode Reset */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
        <h2 className="text-base font-bold text-[#20352C]">Cadangan Data & Privasi</h2>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => void handleExportJson()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-[#20352C] hover:bg-slate-50"
          >
            <Download className="h-4 w-4 text-[#176B4B]" />
            <span>Ekspor Cadangan Data (JSON)</span>
          </button>

          {mode === 'usaha' && (
            <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-[#20352C] hover:bg-slate-50">
              <Upload className="h-4 w-4 text-[#176B4B]" />
              <span>Pulihkan dari Cadangan JSON</span>
              <input type="file" accept="application/json" onChange={handleRestoreJson} className="hidden" />
            </label>
          )}

          {mode === 'belajar' && (
            <>
              <button
                type="button"
                onClick={() => void resetBelajarDataset('seeded')}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#176B4B] px-4 py-2 text-xs font-semibold text-[#176B4B] hover:bg-[#F5F7F5]"
              >
                <RefreshCw className="h-4 w-4" />
                <span>Muat Ulang Simulasi Warung Sejahtera</span>
              </button>
              <button
                type="button"
                onClick={() => void resetBelajarDataset('blank')}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <span>Mulai Latihan Kosong dari Nol</span>
              </button>
            </>
          )}

          {mode === 'usaha' && (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#C24141] px-4 py-2 text-xs font-semibold text-[#C24141] hover:bg-[#FEE2E2]/40"
            >
              <Trash2 className="h-4 w-4" />
              <span>Hapus Akun & Data Usaha</span>
            </button>
          )}
        </div>
      </section>

      {mode === 'usaha' && auditLogs.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
          <h2 className="text-base font-bold text-[#20352C]">Catatan Audit Aktivitas</h2>
          <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 text-xs">
            {auditLogs.map((log, i) => (
              <div key={String(log.id || i)} className="py-2 flex justify-between gap-2">
                <span className="font-semibold text-[#20352C]">{String(log.action)}</span>
                <span className="font-mono text-slate-500">{String(log.created_at).slice(0, 19).replace('T', ' ')}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <h3 className="text-lg font-bold text-[#C24141]">Hapus Akun & Seluruh Data Usaha?</h3>
            <p className="text-sm text-slate-600">
              Tindakan ini permanen dan akan menghapus seluruh transaksi, jurnal, produk, dan laporan usaha Anda dari
              server. Pastikan Anda sudah mengekspor cadangan data jika diperlukan.
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setConfirmDelete(false)} className="min-h-[44px] rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold">
                Batal
              </button>
              <button
                type="button"
                onClick={() => void deleteAccount()}
                className="min-h-[44px] rounded-xl bg-[#C24141] px-4 py-2 text-sm font-semibold text-white"
              >
                Ya, Hapus Permanen
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
