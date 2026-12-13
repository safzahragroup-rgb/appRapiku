import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Building2,
  CheckCircle2,
  GraduationCap,
  HelpCircle,
  Lock,
  ShieldCheck,
  Store,
  Wrench,
  Factory,
} from 'lucide-react';
import { formatRupiah } from '../accounting/engine.ts';
import type { BusinessType, OpeningBalanceInput } from '../accounting/types.ts';
import { useRapiKu } from '../context/RapiKuContext.tsx';
import { PWAInstallButton } from './PWAInstallButton.tsx';

export const OnboardingWizard: React.FC = () => {
  const { enterBelajarMode, registerUsaha, loginUsaha, loading } = useRapiKu();

  const [step, setStep] = useState<'welcome' | 'auth_choice' | 'login' | 'wizard'>('welcome');
  const [wizardStep, setWizardStep] = useState(1); // 1: Identitas, 2: Jenis Usaha, 3: Tanggal, 4: Saldo Awal
  const [selectedMode, setSelectedMode] = useState<'belajar' | 'usaha'>('belajar');
  const [error, setError] = useState<string | null>(null);

  // Auth / Identity fields
  const [fullName, setFullName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [privacyConsent, setPrivacyConsent] = useState(false);

  // Business setup fields
  const [businessType, setBusinessType] = useState<BusinessType>('dagang');
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));

  // Opening balance fields
  const [cash, setCash] = useState('0');
  const [bank, setBank] = useState('0');
  const [ewallet, setEwallet] = useState('0');
  const [inventory, setInventory] = useState('0');
  const [receivables, setReceivables] = useState('0');
  const [payables, setPayables] = useState('0');
  const [fixedAssets, setFixedAssets] = useState('0');
  const [accumDep, setAccumDep] = useState('0');

  const toInt = (val: string) => {
    const cleaned = val.replace(/[^0-9]/g, '');
    return cleaned ? parseInt(cleaned, 10) : 0;
  };

  const computedTotalAssets =
    toInt(cash) +
    toInt(bank) +
    toInt(ewallet) +
    toInt(inventory) +
    toInt(receivables) +
    toInt(fixedAssets) -
    toInt(accumDep);
  const computedEquity = computedTotalAssets - toInt(payables);

  const handleQuickWarungBelajar = async () => {
    setError(null);
    await enterBelajarMode();
  };

  const handleStartCustomMode = (targetMode: 'belajar' | 'usaha') => {
    setError(null);
    setSelectedMode(targetMode);
    if (targetMode === 'usaha') {
      setStep('auth_choice');
    } else {
      setStep('wizard');
      setWizardStep(1);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await loginUsaha(email, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk.');
    }
  };

  const handleFinishWizard = async (skipOpeningBalance: boolean) => {
    setError(null);
    const openingBalance: OpeningBalanceInput = skipOpeningBalance
      ? {
          cash: 0,
          bank: 0,
          ewallet: 0,
          inventory: 0,
          receivables: 0,
          payables: 0,
          fixedAssets: 0,
          accumulatedDepreciation: 0,
          equity: 0,
          skipped: true,
          verified: false,
        }
      : {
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
        };

    if (!skipOpeningBalance && computedEquity < 0) {
      setError('Total aset awal lebih kecil dari utang awal. Periksa kembali angka saldo awal Anda.');
      return;
    }

    try {
      if (selectedMode === 'belajar') {
        await enterBelajarMode({
          name: businessName.trim() || 'Usaha Latihan Saya',
          ownerName: fullName.trim() || 'Peserta Pelatihan',
          businessType,
          startDate,
          openingBalanceVerified: !skipOpeningBalance,
          openingBalanceSkipped: skipOpeningBalance,
        });
      } else {
        await registerUsaha({
          email,
          fullName,
          password,
          businessName,
          businessType,
          startDate,
          privacyConsent,
          openingBalance,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan saat menyiapkan akun usaha.');
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F7F5] text-[#20352C]">
      {/* Simple Top Header */}
      <header className="border-b border-slate-200 bg-white px-4 py-3.5 md:px-8">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#176B4B] text-lg font-bold text-white">
              R
            </div>
            <span className="text-xl font-bold tracking-tight text-[#20352C]">RapiKu</span>
          </div>
          <div className="flex items-center gap-3">
            <PWAInstallButton />
            {step !== 'welcome' && (
              <button
                type="button"
                onClick={() => {
                  setStep('welcome');
                  setError(null);
                }}
                className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-[#20352C] hover:bg-slate-50"
              >
                Kembali ke Awal
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8 md:px-8 md:py-12">
        {step === 'welcome' && (
          <div className="space-y-8">
            <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-7 space-y-5">
                <p className="text-sm font-semibold text-[#176B4B]">
                  Sahabat Keuangan Usaha Mikro · Acuan SAK Indonesia untuk EMKM
                </p>
                <h1 className="text-3xl font-bold leading-tight text-[#20352C] sm:text-4xl text-balance">
                  Catat Mudah, Usaha Rapi. Laporan Keuangan Jadi Otomatis.
                </h1>
                <p className="text-base leading-relaxed text-slate-600 max-w-2xl">
                  RapiKu membantu pelaku usaha mikro mencatat uang masuk, keluar, stok, dan utang piutang tanpa harus
                  mengerti debit dan kredit. Setiap transaksi langsung tersusun menjadi Laba Rugi, Neraca, dan Arus Kas.
                </p>

                <div className="flex flex-col gap-3 pt-2 sm:flex-row">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => void handleQuickWarungBelajar()}
                    className="inline-flex min-h-[52px] items-center justify-center gap-2.5 rounded-2xl bg-[#176B4B] px-6 py-3 text-base font-semibold text-white transition-colors hover:bg-[#12563C]"
                  >
                    <GraduationCap className="h-5 w-5" />
                    <span>Coba Langsung Mode Belajar</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleStartCustomMode('usaha')}
                    className="inline-flex min-h-[52px] items-center justify-center gap-2.5 rounded-2xl border border-[#176B4B] bg-white px-6 py-3 text-base font-semibold text-[#176B4B] transition-colors hover:bg-[#F5F7F5]"
                  >
                    <Building2 className="h-5 w-5" />
                    <span>Masuk / Daftar Mode Usaha</span>
                  </button>
                </div>
              </div>

              {/* Clean Preview Summary Card */}
              <div className="lg:col-span-5">
                <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
                  <div>
                    <div className="text-xs font-semibold text-slate-500">Dua Mode Terpisah Aman</div>
                    <h2 className="mt-1 text-lg font-bold text-[#20352C]">Pilih sesuai kebutuhan Anda</h2>
                  </div>

                  <div className="space-y-4 border-t border-slate-100 pt-4">
                    <div className="flex items-start gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#C4EEA3]/60 text-[#176B4B]">
                        <BookOpen className="h-5 w-5" />
                      </div>
                      <div>
                        <div className="font-semibold text-[#20352C]">Mode Belajar (Peserta & Trainer)</div>
                        <p className="mt-0.5 text-sm text-slate-600">
                          Langsung praktik tanpa registrasi menggunakan studi kasus Warung Sejahtera dan 10 modul edukasi.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#176B4B]/10 text-[#176B4B]">
                        <ShieldCheck className="h-5 w-5" />
                      </div>
                      <div>
                        <div className="font-semibold text-[#20352C]">Mode Usaha (Pembukuan Nyata)</div>
                        <p className="mt-0.5 text-sm text-slate-600">
                          Data usaha tersimpan terpisah dan aman di server dengan profil usaha, stok, utang piutang, dan tutup buku.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {step === 'auth_choice' && (
          <div className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 space-y-6">
            <div>
              <h2 className="text-2xl font-bold text-[#20352C]">Mode Usaha Nyata</h2>
              <p className="mt-1 text-sm text-slate-600">
                Data pembukuan usaha nyata dipisahkan sepenuhnya dari dataset simulasi Mode Belajar.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => {
                  setStep('wizard');
                  setWizardStep(1);
                }}
                className="flex min-h-[120px] flex-col items-start justify-between rounded-2xl border border-[#176B4B] bg-[#176B4B]/5 p-5 text-left hover:bg-[#176B4B]/10"
              >
                <Building2 className="h-6 w-6 text-[#176B4B]" />
                <div>
                  <div className="font-bold text-[#20352C]">Buat Akun Usaha Baru</div>
                  <div className="text-xs text-slate-600 mt-1">Atur profil usaha & saldo awal</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setStep('login')}
                className="flex min-h-[120px] flex-col items-start justify-between rounded-2xl border border-slate-200 bg-white p-5 text-left hover:bg-slate-50"
              >
                <Lock className="h-6 w-6 text-[#20352C]" />
                <div>
                  <div className="font-bold text-[#20352C]">Sudah Punya Akun</div>
                  <div className="text-xs text-slate-600 mt-1">Masuk dengan email & kata sandi</div>
                </div>
              </button>
            </div>
          </div>
        )}

        {step === 'login' && (
          <form
            onSubmit={handleLoginSubmit}
            className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 space-y-5"
          >
            <div>
              <h2 className="text-2xl font-bold text-[#20352C]">Masuk ke Mode Usaha</h2>
              <p className="mt-1 text-sm text-slate-600">Masukkan email dan kata sandi akun usaha Anda.</p>
            </div>

            {error && (
              <div className="rounded-xl border border-[#C24141]/30 bg-[#FEE2E2] p-3 text-sm text-[#991B1B]">
                {error}
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-[#20352C] mb-1.5">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@usaha.id"
                  className="min-h-[48px] w-full rounded-xl border border-slate-300 px-4 text-base focus:border-[#176B4B] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-[#20352C] mb-1.5">Kata Sandi</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 8 karakter"
                  className="min-h-[48px] w-full rounded-xl border border-slate-300 px-4 text-base focus:border-[#176B4B] focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="min-h-[48px] w-full rounded-xl bg-[#176B4B] px-5 py-3 text-base font-semibold text-white hover:bg-[#12563C] disabled:opacity-60"
            >
              {loading ? 'Memproses...' : 'Masuk Sekarang'}
            </button>

            <div className="text-center text-sm text-slate-600">
              Belum punya akun?{' '}
              <button
                type="button"
                onClick={() => {
                  setStep('wizard');
                  setWizardStep(1);
                }}
                className="font-semibold text-[#176B4B] underline"
              >
                Daftar usaha baru
              </button>
            </div>
          </form>
        )}

        {step === 'wizard' && (
          <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 space-y-6">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>Langkah {wizardStep} dari 4</span>
              <span>{selectedMode === 'belajar' ? 'Mode Belajar' : 'Mode Usaha Baru'}</span>
            </div>

            {error && (
              <div className="rounded-xl border border-[#C24141]/30 bg-[#FEE2E2] p-3 text-sm text-[#991B1B]">
                {error}
              </div>
            )}

            {wizardStep === 1 && (
              <div className="space-y-4">
                <div>
                  <h2 className="text-2xl font-bold text-[#20352C]">Identitas Pemilik & Usaha</h2>
                  <p className="mt-1 text-sm text-slate-600">
                    Nama usaha akan tampil di setiap kop laporan keuangan resmi Anda.
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-sm font-semibold mb-1.5">Nama Lengkap Anda</label>
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Contoh: Ibu Siti Aminah"
                      className="min-h-[48px] w-full rounded-xl border border-slate-300 px-4 text-base focus:border-[#176B4B] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold mb-1.5">Nama Usaha</label>
                    <input
                      type="text"
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                      placeholder="Contoh: Toko Berkah Jaya"
                      className="min-h-[48px] w-full rounded-xl border border-slate-300 px-4 text-base focus:border-[#176B4B] focus:outline-none"
                    />
                  </div>
                </div>

                {selectedMode === 'usaha' && (
                  <div className="grid gap-4 sm:grid-cols-2 pt-2 border-t border-slate-100">
                    <div>
                      <label className="block text-sm font-semibold mb-1.5">Email Akun</label>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="email@usaha.id"
                        className="min-h-[48px] w-full rounded-xl border border-slate-300 px-4 text-base focus:border-[#176B4B] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold mb-1.5">Kata Sandi (min. 8 huruf/angka)</label>
                      <input
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Minimal 8 karakter"
                        className="min-h-[48px] w-full rounded-xl border border-slate-300 px-4 text-base focus:border-[#176B4B] focus:outline-none"
                      />
                    </div>
                    <label className="sm:col-span-2 flex items-start gap-2.5 text-sm text-slate-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={privacyConsent}
                        onChange={(e) => setPrivacyConsent(e.target.checked)}
                        className="mt-1 h-4 w-4 accent-[#176B4B]"
                      />
                      <span>
                        Saya menyetujui penyimpanan data pembukuan usaha saya secara terisolasi untuk keperluan
                        pencatatan dan pelaporan keuangan RapiKu.
                      </span>
                    </label>
                  </div>
                )}

                <div className="flex items-start gap-2.5 rounded-xl bg-[#F5F7F5] p-3.5 text-sm text-slate-700">
                  <HelpCircle className="h-5 w-5 shrink-0 text-[#176B4B]" />
                  <span>Bantuan: Gunakan nama usaha yang paling mudah dikenali oleh pelanggan Anda.</span>
                </div>
              </div>
            )}

            {wizardStep === 2 && (
              <div className="space-y-4">
                <div>
                  <h2 className="text-2xl font-bold text-[#20352C]">Pilih Jenis Usaha</h2>
                  <p className="mt-1 text-sm text-slate-600">
                    RapiKu akan menyesuaikan menu stok barang, bahan baku, atau jasa sesuai jenis usaha Anda.
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  {[
                    {
                      value: 'dagang' as const,
                      label: 'Usaha Dagang',
                      desc: 'Membeli lalu menjual kembali barang (warung, toko kelontong, konter pulsa, sembako).',
                      icon: Store,
                    },
                    {
                      value: 'jasa' as const,
                      label: 'Usaha Jasa',
                      desc: 'Menjual keahlian atau layanan (laundry, bengkel, potong rambut, jahit).',
                      icon: Wrench,
                    },
                    {
                      value: 'produksi' as const,
                      label: 'Usaha Produksi',
                      desc: 'Mengolah bahan baku menjadi barang jadi (katering, kue, konveksi).',
                      icon: Factory,
                    },
                  ].map((item) => {
                    const Icon = item.icon;
                    const active = businessType === item.value;
                    return (
                      <button
                        key={item.value}
                        type="button"
                        onClick={() => setBusinessType(item.value)}
                        className={`flex flex-col items-start rounded-2xl border p-4 text-left transition-colors ${
                          active
                            ? 'border-[#176B4B] bg-[#C4EEA3]/30'
                            : 'border-slate-200 bg-white hover:bg-slate-50'
                        }`}
                      >
                        <Icon className={`h-6 w-6 ${active ? 'text-[#176B4B]' : 'text-slate-600'}`} />
                        <div className="mt-3 font-bold text-[#20352C]">{item.label}</div>
                        <p className="mt-1 text-xs leading-relaxed text-slate-600">{item.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {wizardStep === 3 && (
              <div className="space-y-4">
                <div>
                  <h2 className="text-2xl font-bold text-[#20352C]">Tanggal Mulai Pembukuan</h2>
                  <p className="mt-1 text-sm text-slate-600">
                    Tentukan tanggal awal pencatatan saldo dan transaksi usaha Anda di RapiKu.
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-semibold mb-1.5">Tanggal Mulai</label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="min-h-[48px] w-full rounded-xl border border-slate-300 px-4 text-base focus:border-[#176B4B] focus:outline-none"
                  />
                </div>

                <div className="flex items-start gap-2.5 rounded-xl bg-[#F5F7F5] p-3.5 text-sm text-slate-700">
                  <HelpCircle className="h-5 w-5 shrink-0 text-[#176B4B]" />
                  <span>
                    Bantuan: Biasanya dipilih tanggal 1 bulan ini atau hari ini saat Anda mulai merapikan catatan usaha.
                  </span>
                </div>
              </div>
            )}

            {wizardStep === 4 && (
              <div className="space-y-4">
                <div>
                  <h2 className="text-2xl font-bold text-[#20352C]">Kondisi Awal Keuangan Usaha</h2>
                  <p className="mt-1 text-sm text-slate-600">
                    Isi nilai uang, stok, peralatan, dan utang yang sudah ada pada tanggal mulai pembukuan. Boleh diisi
                    0 jika baru memulai usaha hari ini.
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {[
                    { label: 'Uang Tunai di Laci (Rp)', val: cash, set: setCash },
                    { label: 'Saldo Rekening Bank Usaha (Rp)', val: bank, set: setBank },
                    { label: 'Saldo Dompet Digital / QRIS (Rp)', val: ewallet, set: setEwallet },
                    { label: 'Nilai Persediaan Barang Awal (Rp)', val: inventory, set: setInventory },
                    { label: 'Piutang Pelanggan Awal (Rp)', val: receivables, set: setReceivables },
                    { label: 'Utang Usaha Awal (Rp)', val: payables, set: setPayables },
                    { label: 'Nilai Peralatan / Aset Tetap (Rp)', val: fixedAssets, set: setFixedAssets },
                    { label: 'Akumulasi Penyusutan Awal (Rp)', val: accumDep, set: setAccumDep },
                  ].map((f) => (
                    <div key={f.label}>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">{f.label}</label>
                      <input
                        type="number"
                        min={0}
                        value={f.val}
                        onChange={(e) => f.set(e.target.value)}
                        className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3.5 font-mono text-sm tabular-nums focus:border-[#176B4B] focus:outline-none"
                      />
                    </div>
                  ))}
                </div>

                <div className="rounded-xl border border-slate-200 bg-[#F5F7F5] p-4 flex items-center justify-between">
                  <div>
                    <div className="text-xs font-semibold text-slate-600">Modal Awal Otomatis (Aset - Utang)</div>
                    <div className="text-lg font-bold font-mono tabular-nums text-[#176B4B]">
                      {formatRupiah(computedEquity)}
                    </div>
                  </div>
                  <CheckCircle2 className="h-6 w-6 text-[#176B4B]" />
                </div>
              </div>
            )}

            <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
              {wizardStep > 1 ? (
                <button
                  type="button"
                  onClick={() => setWizardStep((s) => s - 1)}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-[#20352C] hover:bg-slate-50"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Sebelumnya</span>
                </button>
              ) : (
                <div />
              )}

              {wizardStep < 4 ? (
                <button
                  type="button"
                  onClick={() => {
                    if (wizardStep === 1) {
                      if (!fullName.trim() || !businessName.trim()) {
                        setError('Nama Anda dan nama usaha wajib diisi.');
                        return;
                      }
                      if (selectedMode === 'usaha') {
                        if (!email.trim() || password.length < 8 || !privacyConsent) {
                          setError('Lengkapi email, kata sandi minimal 8 karakter, dan centang persetujuan privasi.');
                          return;
                        }
                      }
                    }
                    setError(null);
                    setWizardStep((s) => s + 1);
                  }}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#176B4B] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#12563C]"
                >
                  <span>Lanjut</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <div className="flex flex-col gap-2 sm:flex-row">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => void handleFinishWizard(true)}
                    className="min-h-[48px] rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Lewati Sementara
                  </button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => void handleFinishWizard(false)}
                    className="min-h-[48px] rounded-xl bg-[#176B4B] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#12563C]"
                  >
                    {loading ? 'Menyimpan...' : 'Simpan & Masuk Dashboard'}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
