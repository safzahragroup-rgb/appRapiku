import React, { useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  GraduationCap,
  Play,
  RefreshCw,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import {
  formatRupiah,
  generateBalanceSheet,
  generateCashFlowStatement,
  generateIncomeStatement,
} from '../accounting/engine.ts';
import { EDUCATION_MODULES, WARUNG_SEJAHTERA_STEPS } from '../accounting/warungSejahtera.ts';
import { useRapiKu } from '../context/RapiKuContext.tsx';

const EXPECTED_BENCHMARKS = [
  { label: 'Penjualan', expected: 5000000 },
  { label: 'Harga Pokok Penjualan (HPP)', expected: 2500000 },
  { label: 'Persediaan Akhir', expected: 500000 },
  { label: 'Laba Kotor', expected: 2500000 },
  { label: 'Total Beban (termasuk penyusutan Rp50.000)', expected: 800000 },
  { label: 'Laba Bersih', expected: 1700000 },
  { label: 'Saldo Kas', expected: 5000000 },
  { label: 'Nilai Buku Aset Tetap', expected: 950000 },
  { label: 'Total Aset', expected: 6450000 },
  { label: 'Total Liabilitas', expected: 0 },
  { label: 'Total Ekuitas', expected: 6450000 },
  { label: 'Arus Kas Operasional', expected: 1250000 },
  { label: 'Arus Kas Investasi', expected: -1000000 },
  { label: 'Arus Kas Pendanaan', expected: 4750000 },
];

export const EducationCenterPage: React.FC = () => {
  const {
    mode,
    dataset,
    trainingProgress,
    trainerCases,
    enterBelajarMode,
    resetBelajarDataset,
    submitTransaction,
    runDepreciation,
    updateTrainingProgress,
    addTrainerCase,
    showToast,
  } = useRapiKu();

  const [tab, setTab] = useState<'modul' | 'studi_kasus' | 'laporan_latihan' | 'trainer'>('modul');
  const [activeModId, setActiveModId] = useState(EDUCATION_MODULES[0].id);
  const [selectedQuizOpt, setSelectedQuizOpt] = useState<number | null>(null);
  const [quizSubmitted, setQuizSubmitted] = useState(false);

  // Practice mini-form inside module
  const [practiceAmount, setPracticeAmount] = useState('');
  const [practiceCat, setPracticeCat] = useState('');

  // Trainer new case form
  const [caseTitle, setCaseTitle] = useState('');
  const [caseDesc, setCaseDesc] = useState('');
  const [caseTargetSales, setCaseTargetSales] = useState('5000000');
  const [caseTargetProfit, setCaseTargetProfit] = useState('1700000');

  const activeModule = useMemo(
    () => EDUCATION_MODULES.find((m) => m.id === activeModId) ?? EDUCATION_MODULES[0],
    [activeModId]
  );

  const warungActuals = useMemo(() => {
    if (!dataset || mode !== 'belajar') return null;
    const inc = generateIncomeStatement(dataset, '2026-12-01', '2026-12-31');
    const bs = generateBalanceSheet(dataset, '2026-12-31');
    const cf = generateCashFlowStatement(dataset, '2026-12-01', '2026-12-31');
    return [
      inc.netSales,
      inc.cogs,
      bs.assets.inventory,
      inc.grossProfit,
      inc.totalExpenses,
      inc.netProfit,
      bs.assets.cashAndBank,
      bs.assets.fixedAssetsNet,
      bs.assets.totalAssets,
      bs.liabilities.totalLiabilities,
      bs.equity.totalEquity,
      cf.operatingNet,
      cf.investingNet,
      cf.financingNet,
    ];
  }, [dataset, mode]);

  const handleAnswerQuiz = async (idx: number) => {
    setSelectedQuizOpt(idx);
    setQuizSubmitted(true);
    const isCorrect = idx === activeModule.quiz.correctIndex;
    await updateTrainingProgress((prev) => ({
      ...prev,
      quizScores: { ...prev.quizScores, [activeModule.id]: isCorrect ? 100 : 0 },
      completedModuleIds: isCorrect
        ? Array.from(new Set([...prev.completedModuleIds, activeModule.id]))
        : prev.completedModuleIds,
    }));
  };

  const handlePracticeCheck = async () => {
    const amt = parseInt(practiceAmount.replace(/[^0-9]/g, ''), 10) || 0;
    const catOk = practiceCat === activeModule.practiceTask.expectedCategory;
    const amtOk = amt === activeModule.practiceTask.expectedAmount;
    if (catOk && amtOk) {
      await updateTrainingProgress((prev) => ({
        ...prev,
        practicedModuleIds: Array.from(new Set([...prev.practicedModuleIds, activeModule.id])),
      }));
      showToast('success', `Praktik tepat! ${activeModule.practiceTask.explanation}`);
    } else {
      showToast('error', `Belum sesuai. Petunjuk: ${activeModule.practiceTask.hint}`);
    }
  };

  const stepDone = trainingProgress?.warungStepCompleted ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#20352C]">Pusat Belajar Keuangan UMKM</h1>
          <p className="text-sm text-slate-600 mt-1">
            Pelajari pencatatan keuangan SAK EMKM langkah demi langkah melalui praktik langsung dan studi kasus.
          </p>
        </div>

        {mode !== 'belajar' && (
          <button
            type="button"
            onClick={() => void enterBelajarMode()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#176B4B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#12563C]"
          >
            <GraduationCap className="h-4 w-4" />
            <span>Buka Mode Belajar untuk Praktik</span>
          </button>
        )}
      </div>

      {/* Sub-tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'modul' as const, label: '10 Modul Pembelajaran' },
          { id: 'studi_kasus' as const, label: 'Studi Kasus: Warung Sejahtera' },
          { id: 'laporan_latihan' as const, label: 'Laporan Hasil Latihan' },
          { id: 'trainer' as const, label: 'Mode Trainer' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`min-h-[42px] rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
              tab === t.id
                ? 'bg-[#176B4B] text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'modul' && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Module Selector */}
          <div className="rounded-2xl border border-slate-200 bg-white p-3 lg:col-span-4 space-y-1 h-fit">
            {EDUCATION_MODULES.map((m) => {
              const active = m.id === activeModule.id;
              const done = trainingProgress?.completedModuleIds.includes(m.id);
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setActiveModId(m.id);
                    setSelectedQuizOpt(null);
                    setQuizSubmitted(false);
                    setPracticeAmount('');
                    setPracticeCat('');
                  }}
                  className={`flex min-h-[48px] w-full items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-left text-xs font-semibold transition-colors ${
                    active ? 'bg-[#176B4B] text-white' : 'text-[#20352C] hover:bg-[#F5F7F5]'
                  }`}
                >
                  <span className="truncate">
                    Modul {m.number}. {m.title}
                  </span>
                  {done && (
                    <CheckCircle2
                      className={`h-4 w-4 shrink-0 ${active ? 'text-[#C4EEA3]' : 'text-[#176B4B]'}`}
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Module Detail */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7 lg:col-span-8 space-y-6">
            <div>
              <div className="text-xs font-semibold text-[#176B4B]">Modul {activeModule.number} dari 10</div>
              <h2 className="mt-1 text-xl font-bold text-[#20352C]">{activeModule.title}</h2>
            </div>

            <div className="space-y-4 text-sm leading-relaxed text-slate-700">
              <div className="rounded-xl bg-[#F5F7F5] p-4">
                <div className="text-xs font-bold text-[#20352C]">Tujuan Pembelajaran</div>
                <p className="mt-1">{activeModule.objective}</p>
              </div>

              <div>
                <h3 className="font-bold text-[#20352C]">Penjelasan Singkat</h3>
                <p className="mt-1">{activeModule.explanation}</p>
              </div>

              <div className="rounded-xl border border-slate-200 p-4">
                <div className="text-xs font-bold text-[#176B4B]">Contoh Sederhana</div>
                <p className="mt-1">{activeModule.simpleExample}</p>
              </div>
            </div>

            {/* Practice Transaction */}
            <div className="rounded-xl border border-slate-200 bg-[#F5F7F5] p-4 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-[#20352C]">
                <BookOpen className="h-4 w-4 text-[#176B4B]" />
                <span>Praktik Transaksi</span>
              </div>
              <p className="text-sm text-slate-700">{activeModule.practiceTask.prompt}</p>
              <div className="grid gap-2 sm:grid-cols-2">
                <select
                  value={practiceCat}
                  onChange={(e) => setPracticeCat(e.target.value)}
                  className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 text-xs"
                >
                  <option value="">-- Pilih Jenis Transaksi --</option>
                  <option value="tambahan_modal">Tambahan Modal</option>
                  <option value="penjualan_tunai">Penjualan Tunai</option>
                  <option value="pembelian_barang_dagangan">Pembelian Barang Dagangan</option>
                  <option value="biaya_operasional">Biaya Operasional</option>
                  <option value="pengambilan_pribadi">Pengambilan Uang Pribadi (Prive)</option>
                  <option value="penerimaan_piutang">Penerimaan Piutang</option>
                  <option value="pembayaran_utang">Pembayaran Utang</option>
                  <option value="pembelian_aset">Pembelian Aset</option>
                  <option value="transfer_antar_rekening">Transfer Antar Rekening</option>
                </select>
                <input
                  type="number"
                  min={0}
                  value={practiceAmount}
                  onChange={(e) => setPracticeAmount(e.target.value)}
                  placeholder="Nominal (Rp)"
                  className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 font-mono text-xs"
                />
              </div>
              <button
                type="button"
                onClick={() => void handlePracticeCheck()}
                className="min-h-[42px] rounded-xl bg-[#176B4B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#12563C]"
              >
                Periksa Jawaban Praktik
              </button>
            </div>

            {/* Quiz */}
            <div className="rounded-xl border border-slate-200 p-4 space-y-3">
              <div className="text-sm font-bold text-[#20352C]">Kuis Evaluasi Pemahaman</div>
              <p className="text-sm text-slate-700">{activeModule.quiz.question}</p>
              <div className="space-y-2">
                {activeModule.quiz.options.map((opt, idx) => {
                  const chosen = selectedQuizOpt === idx;
                  const isCorrect = idx === activeModule.quiz.correctIndex;
                  let style = 'border-slate-200 bg-white hover:bg-slate-50';
                  if (quizSubmitted && chosen) {
                    style = isCorrect
                      ? 'border-[#176B4B] bg-[#DCFCE7] text-[#14532D]'
                      : 'border-[#C24141] bg-[#FEE2E2] text-[#991B1B]';
                  }
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => void handleAnswerQuiz(idx)}
                      className={`min-h-[44px] w-full rounded-xl border px-4 py-2.5 text-left text-xs font-medium transition-colors ${style}`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>

              {quizSubmitted && (
                <div className="rounded-xl bg-[#F5F7F5] p-3 text-xs font-medium text-[#20352C]">
                  {selectedQuizOpt === activeModule.quiz.correctIndex
                    ? activeModule.quiz.feedbackCorrect
                    : activeModule.quiz.feedbackIncorrect}
                </div>
              )}
            </div>

            <div className="border-t border-slate-100 pt-4 text-sm text-slate-700">
              <strong>Kesimpulan:</strong> {activeModule.conclusion}
            </div>
          </div>
        </div>
      )}

      {tab === 'studi_kasus' && (
        <div className="space-y-6">
          {mode !== 'belajar' ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center space-y-3">
              <p className="text-sm text-slate-600">
                Studi kasus interaktif Warung Sejahtera dijalankan di dalam <strong>Mode Belajar</strong> agar tidak
                mencampuri pembukuan usaha nyata Anda.
              </p>
              <button
                type="button"
                onClick={() => void enterBelajarMode()}
                className="min-h-[44px] rounded-xl bg-[#176B4B] px-5 py-2 text-sm font-semibold text-white"
              >
                Aktifkan Mode Belajar Sekarang
              </button>
            </div>
          ) : (
            <>
              <div className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-base font-bold text-[#20352C]">Simulasi Langkah demi Langkah: Warung Sejahtera</h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Kosongkan latihan lalu jalankan satu per satu untuk melihat bagaimana setiap transaksi memengaruhi
                    jurnal dan laporan keuangan.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void resetBelajarDataset('blank')}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Mulai Ulang dari Nol</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void resetBelajarDataset('seeded')}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#176B4B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#12563C]"
                  >
                    <span>Muat Semua Selesai</span>
                  </button>
                </div>
              </div>

              <div className="grid gap-6 lg:grid-cols-12">
                {/* Step-by-step Transactions */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-6 space-y-3">
                  <h3 className="text-sm font-bold text-[#20352C]">Daftar Transaksi Studi Kasus</h3>
                  <div className="divide-y divide-slate-100">
                    {WARUNG_SEJAHTERA_STEPS.map((s) => {
                      const alreadyRecorded = dataset?.transactions.some((t) => t.id === s.tx.id);
                      const isNext = !alreadyRecorded && s.stepNumber === stepDone + 1;
                      return (
                        <div key={s.stepNumber} className="py-3 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-[#20352C]">
                              {s.stepNumber}. {s.title}
                            </span>
                            {alreadyRecorded ? (
                              <span className="text-xs font-semibold text-[#176B4B] inline-flex items-center gap-1">
                                <CheckCircle2 className="h-3.5 w-3.5" /> Tercatat
                              </span>
                            ) : (
                              <button
                                type="button"
                                disabled={!isNext && stepDone > 0 && s.stepNumber > stepDone + 1}
                                onClick={async () => {
                                  await submitTransaction(s.tx);
                                  await updateTrainingProgress((p) => ({
                                    ...p,
                                    warungStepCompleted: Math.max(p.warungStepCompleted, s.stepNumber),
                                  }));
                                }}
                                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-[#176B4B] px-3 py-1 text-xs font-semibold text-white disabled:opacity-40"
                              >
                                <Play className="h-3 w-3" /> Catat
                              </button>
                            )}
                          </div>
                          <p className="text-xs text-slate-600">{s.explanation}</p>
                          <p className="text-xs text-[#176B4B] font-medium">Dampak: {s.impactSummary}</p>
                        </div>
                      );
                    })}

                    {/* Step 10: Depreciation */}
                    <div className="py-3 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-[#20352C]">
                          10. Penyusutan Peralatan Akhir Bulan (Rp50.000)
                        </span>
                        {dataset?.fixedAssets.some((a) => a.lastDepreciatedPeriod === '2026-12') ? (
                          <span className="text-xs font-semibold text-[#176B4B] inline-flex items-center gap-1">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Tercatat
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void runDepreciation('2026-12', '2026-12-31')}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-[#176B4B] px-3 py-1 text-xs font-semibold text-white"
                          >
                            <Play className="h-3 w-3" /> Hitung Penyusutan
                          </button>
                        )}
                      </div>
                      <p className="text-xs text-slate-600">
                        Peralatan Rp1.000.000 disusutkan garis lurus 20 bulan = Rp50.000/bulan.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Comparison with Expected Accounting Results */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-6 space-y-3 h-fit">
                  <h3 className="text-sm font-bold text-[#20352C]">Perbandingan Hasil Hitungan vs Kunci Jawaban</h3>
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-2 text-left">Indikator Laporan</th>
                        <th className="py-2 text-right">Hasil Anda</th>
                        <th className="py-2 text-right">Kunci Benar</th>
                        <th className="py-2 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {EXPECTED_BENCHMARKS.map((b, idx) => {
                        const actual = warungActuals ? warungActuals[idx] : 0;
                        const match = actual === b.expected;
                        return (
                          <tr key={b.label}>
                            <td className="py-2">{b.label}</td>
                            <td className="py-2 text-right font-mono tabular-nums">{formatRupiah(actual)}</td>
                            <td className="py-2 text-right font-mono tabular-nums text-slate-500">
                              {formatRupiah(b.expected)}
                            </td>
                            <td className="py-2 text-right font-semibold">
                              {match ? (
                                <span className="text-[#176B4B]">Sesuai</span>
                              ) : (
                                <span className="text-[#A16207]">Belum</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {tab === 'laporan_latihan' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
          <div className="flex items-center gap-3">
            <Award className="h-7 w-7 text-[#176B4B]" />
            <div>
              <h2 className="text-lg font-bold text-[#20352C]">Laporan Hasil Latihan Peserta</h2>
              <p className="text-xs text-slate-600">
                Rekap modul, praktik transaksi, dan kuis pemahaman dalam Mode Belajar.
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl bg-[#F5F7F5] p-4">
              <div className="text-xs text-slate-500">Modul Diselesaikan</div>
              <div className="mt-1 font-mono text-2xl font-bold text-[#176B4B]">
                {trainingProgress?.completedModuleIds.length ?? 0} / 10
              </div>
            </div>
            <div className="rounded-xl bg-[#F5F7F5] p-4">
              <div className="text-xs text-slate-500">Praktik Transaksi Lulus</div>
              <div className="mt-1 font-mono text-2xl font-bold text-[#20352C]">
                {trainingProgress?.practicedModuleIds.length ?? 0} / 10
              </div>
            </div>
            <div className="rounded-xl bg-[#F5F7F5] p-4">
              <div className="text-xs text-slate-500">Rata-rata Skor Kuis</div>
              <div className="mt-1 font-mono text-2xl font-bold text-[#20352C]">
                {(() => {
                  const scores = Object.values(trainingProgress?.quizScores ?? {});
                  if (scores.length === 0) return '0%';
                  return `${Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)}%`;
                })()}
              </div>
            </div>
          </div>

          <label className="flex items-start gap-3 rounded-xl border border-slate-200 p-4 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={trainingProgress?.shareWithTrainer ?? false}
              onChange={(e) =>
                void updateTrainingProgress((prev) => ({ ...prev, shareWithTrainer: e.target.checked }))
              }
              className="mt-1 h-4 w-4 accent-[#176B4B]"
            />
            <div>
              <div className="font-semibold text-[#20352C]">Izinkan Trainer melihat hasil latihan saya</div>
              <p className="text-xs text-slate-500 mt-0.5">
                Persetujuan ini hanya berlaku untuk data latihan di Mode Belajar. Trainer tidak pernah diberi akses ke
                data usaha nyata di Mode Usaha.
              </p>
            </div>
          </label>
        </div>
      )}

      {tab === 'trainer' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!caseTitle.trim()) return;
              await addTrainerCase({
                title: caseTitle.trim(),
                description: caseDesc.trim(),
                targetSales: parseInt(caseTargetSales || '0', 10) || 0,
                targetNetProfit: parseInt(caseTargetProfit || '0', 10) || 0,
              });
              setCaseTitle('');
              setCaseDesc('');
            }}
            className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-5 space-y-4 h-fit"
          >
            <h2 className="text-base font-bold text-[#20352C]">Mode Trainer: Tambah Studi Kasus Latihan</h2>
            <div>
              <label className="block text-xs font-semibold mb-1">Judul Studi Kasus</label>
              <input
                type="text"
                required
                value={caseTitle}
                onChange={(e) => setCaseTitle(e.target.value)}
                placeholder="Contoh: Toko Pulsa & Sembako Mandiri"
                className="min-h-[42px] w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Deskripsi Tugas Peserta</label>
              <textarea
                rows={3}
                value={caseDesc}
                onChange={(e) => setCaseDesc(e.target.value)}
                placeholder="Jelaskan transaksi yang harus dicatat peserta..."
                className="w-full rounded-xl border border-slate-300 p-3 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Target Penjualan (Rp)</label>
                <input
                  type="number"
                  value={caseTargetSales}
                  onChange={(e) => setCaseTargetSales(e.target.value)}
                  className="min-h-[40px] w-full rounded-xl border border-slate-300 px-3 font-mono text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Target Laba Bersih (Rp)</label>
                <input
                  type="number"
                  value={caseTargetProfit}
                  onChange={(e) => setCaseTargetProfit(e.target.value)}
                  className="min-h-[40px] w-full rounded-xl border border-slate-300 px-3 font-mono text-sm"
                />
              </div>
            </div>
            <button
              type="submit"
              className="min-h-[44px] w-full rounded-xl bg-[#176B4B] px-4 py-2 text-sm font-semibold text-white"
            >
              Simpan Studi Kasus
            </button>
          </form>

          <div className="lg:col-span-7 space-y-5">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
              <h3 className="text-base font-bold text-[#20352C]">Daftar Studi Kasus Tersedia</h3>
              <div className="divide-y divide-slate-100">
                {trainerCases.map((tc) => (
                  <div key={tc.id} className="py-3">
                    <div className="font-semibold text-sm text-[#20352C]">{tc.title}</div>
                    <p className="text-xs text-slate-600 mt-0.5">{tc.description}</p>
                    <div className="mt-1 text-xs font-mono text-[#176B4B]">
                      Target Penjualan: {formatRupiah(tc.targetSales)} · Target Laba: {formatRupiah(tc.targetNetProfit)}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
              <h3 className="text-base font-bold text-[#20352C]">Pemantauan Hasil Peserta (Berbasis Izin)</h3>
              {trainingProgress?.shareWithTrainer ? (
                <div className="flex items-start gap-3 rounded-xl bg-[#DCFCE7] p-4 text-xs text-[#14532D]">
                  <UserCheck className="h-5 w-5 shrink-0" />
                  <div>
                    <div className="font-bold">Peserta mengizinkan akses hasil latihan</div>
                    <div className="mt-1">
                      Modul selesai: {trainingProgress.completedModuleIds.length}/10 · Praktik lulus:{' '}
                      {trainingProgress.practicedModuleIds.length}/10
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex items-start gap-3 rounded-xl bg-[#F5F7F5] p-4 text-xs text-slate-600">
                  <ShieldAlert className="h-5 w-5 shrink-0 text-[#A16207]" />
                  <div>
                    Peserta belum mengaktifkan izin berbagi hasil latihan (di tab Laporan Hasil Latihan). Data usaha
                    nyata Mode Usaha tetap terlindungi dan tidak dapat diakses Trainer.
                  </div>
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
};
