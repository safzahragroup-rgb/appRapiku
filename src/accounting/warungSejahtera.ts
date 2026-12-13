import { createInitialDataset, postTransaction, runMonthlyDepreciation } from './engine.ts';
import type { AccountingDataset, Product, TransactionInput } from './types.ts';

export interface EducationPracticeTask {
  prompt: string;
  expectedCategory: TransactionInput['category'];
  expectedAmount: number;
  hint: string;
  explanation: string;
}

export interface EducationQuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  feedbackCorrect: string;
  feedbackIncorrect: string;
}

export interface EducationModule {
  id: string;
  number: number;
  title: string;
  objective: string;
  explanation: string;
  simpleExample: string;
  practiceTask: EducationPracticeTask;
  quiz: EducationQuizQuestion;
  conclusion: string;
}

export const WARUNG_SEJAHTERA_STEPS: Array<{
  stepNumber: number;
  title: string;
  explanation: string;
  impactSummary: string;
  tx: Omit<TransactionInput, 'businessId'>;
}> = [
  {
    stepNumber: 1,
    title: 'Setoran Modal Awal',
    explanation: 'Pemilik menyetor uang pribadi sebesar Rp5.000.000 ke kas usaha untuk memulai Warung Sejahtera.',
    impactSummary: 'Kas bertambah Rp5.000.000 (Debit) dan Modal Pemilik bertambah Rp5.000.000 (Kredit). Bukan pendapatan penjualan.',
    tx: {
      id: 'ws_tx_01',
      referenceNo: 'WS-001',
      date: '2026-12-01',
      category: 'tambahan_modal',
      amount: 5000000,
      paymentAccountCode: '1101',
      paymentStatus: 'lunas',
      notes: 'Setoran modal awal Warung Sejahtera',
    },
  },
  {
    stepNumber: 2,
    title: 'Pembelian Peralatan Toko',
    explanation: 'Membeli rak dan etalase toko senilai Rp1.000.000 secara tunai dengan perkiraan umur manfaat 20 bulan.',
    impactSummary: 'Aset Tetap bertambah Rp1.000.000 (Debit) dan Kas berkurang Rp1.000.000 (Kredit). Bukan beban operasional langsung.',
    tx: {
      id: 'ws_tx_02',
      referenceNo: 'WS-002',
      date: '2026-12-02',
      category: 'pembelian_aset',
      amount: 1000000,
      paymentAccountCode: '1101',
      paymentStatus: 'lunas',
      assetId: 'ws_asset_01',
      assetName: 'Rak & Etalase Warung',
      assetUsefulLifeMonths: 20,
      notes: 'Pembelian peralatan warung (umur manfaat 20 bulan)',
    },
  },
  {
    stepNumber: 3,
    title: 'Pembelian 30 Unit Barang Dagangan',
    explanation: 'Membeli 30 paket sembako seharga Rp100.000/unit (total Rp3.000.000) secara tunai untuk dijual kembali.',
    impactSummary: 'Persediaan Barang bertambah Rp3.000.000 (Debit) dan Kas berkurang Rp3.000.000 (Kredit). Laba belum berubah saat membeli stok.',
    tx: {
      id: 'ws_tx_03',
      referenceNo: 'WS-003',
      date: '2026-12-03',
      category: 'pembelian_barang_dagangan',
      amount: 3000000,
      paymentAccountCode: '1101',
      paymentStatus: 'lunas',
      items: [
        {
          productId: 'ws_prod_01',
          productName: 'Paket Sembako Hemat',
          quantity: 30,
          unitPrice: 100000,
          subtotal: 3000000,
        },
      ],
      notes: 'Pembelian 30 unit Paket Sembako @ Rp100.000',
    },
  },
  {
    stepNumber: 4,
    title: 'Penjualan Tunai 10 Unit Barang',
    explanation: 'Menjual 10 unit Paket Sembako secara tunai dengan harga jual Rp200.000/unit (total Rp2.000.000).',
    impactSummary: 'Kas & Penjualan bertambah Rp2.000.000, sekaligus HPP Rp1.000.000 dicatat dan Persediaan berkurang Rp1.000.000.',
    tx: {
      id: 'ws_tx_04',
      referenceNo: 'WS-004',
      date: '2026-12-05',
      category: 'penjualan_tunai',
      amount: 2000000,
      paymentAccountCode: '1101',
      paymentStatus: 'lunas',
      items: [
        {
          productId: 'ws_prod_01',
          productName: 'Paket Sembako Hemat',
          quantity: 10,
          unitPrice: 200000,
          subtotal: 2000000,
        },
      ],
      notes: 'Penjualan tunai 10 unit Paket Sembako',
    },
  },
  {
    stepNumber: 5,
    title: 'Penjualan Tunai 15 Unit Barang',
    explanation: 'Menjual lagi 15 unit Paket Sembako secara tunai senilai Rp3.000.000.',
    impactSummary: 'Kas & Penjualan bertambah Rp3.000.000; HPP bertambah Rp1.500.000; sisa stok 5 unit senilai Rp500.000.',
    tx: {
      id: 'ws_tx_05',
      referenceNo: 'WS-005',
      date: '2026-12-08',
      category: 'penjualan_tunai',
      amount: 3000000,
      paymentAccountCode: '1101',
      paymentStatus: 'lunas',
      items: [
        {
          productId: 'ws_prod_01',
          productName: 'Paket Sembako Hemat',
          quantity: 15,
          unitPrice: 200000,
          subtotal: 3000000,
        },
      ],
      notes: 'Penjualan tunai 15 unit Paket Sembako',
    },
  },
  {
    stepNumber: 6,
    title: 'Pembayaran Listrik Warung',
    explanation: 'Membayar tagihan listrik warung bulan ini sebesar Rp150.000.',
    impactSummary: 'Beban Listrik bertambah Rp150.000 (Debit) dan Kas berkurang Rp150.000 (Kredit).',
    tx: {
      id: 'ws_tx_06',
      referenceNo: 'WS-006',
      date: '2026-12-10',
      category: 'biaya_operasional',
      amount: 150000,
      paymentAccountCode: '1101',
      expenseAccountCode: '6102',
      paymentStatus: 'lunas',
      notes: 'Pembayaran listrik warung bulan Desember',
    },
  },
  {
    stepNumber: 7,
    title: 'Biaya Transportasi Belanja',
    explanation: 'Membayar ongkos angkut dan bensin pengantaran barang sebesar Rp100.000.',
    impactSummary: 'Beban Transportasi bertambah Rp100.000 (Debit) dan Kas berkurang Rp100.000 (Kredit).',
    tx: {
      id: 'ws_tx_07',
      referenceNo: 'WS-007',
      date: '2026-12-12',
      category: 'biaya_operasional',
      amount: 100000,
      paymentAccountCode: '1101',
      expenseAccountCode: '6103',
      paymentStatus: 'lunas',
      notes: 'Biaya transportasi & pengantaran',
    },
  },
  {
    stepNumber: 8,
    title: 'Pembayaran Sewa Kios',
    explanation: 'Membayar sewa kios bulan berjalan sebesar Rp500.000 secara tunai.',
    impactSummary: 'Beban Sewa bertambah Rp500.000 (Debit) dan Kas berkurang Rp500.000 (Kredit).',
    tx: {
      id: 'ws_tx_08',
      referenceNo: 'WS-008',
      date: '2026-12-15',
      category: 'biaya_operasional',
      amount: 500000,
      paymentAccountCode: '1101',
      expenseAccountCode: '6104',
      paymentStatus: 'lunas',
      notes: 'Sewa tempat kios bulan Desember',
    },
  },
  {
    stepNumber: 9,
    title: 'Pengambilan Pribadi Pemilik (Prive)',
    explanation: 'Pemilik mengambil uang kas usaha sebesar Rp250.000 untuk keperluan keluarga.',
    impactSummary: 'Prive (pengurang Modal) bertambah Rp250.000 (Debit) dan Kas berkurang Rp250.000 (Kredit). Tidak mengurangi laba usaha!',
    tx: {
      id: 'ws_tx_09',
      referenceNo: 'WS-009',
      date: '2026-12-20',
      category: 'pengambilan_pribadi',
      amount: 250000,
      paymentAccountCode: '1101',
      paymentStatus: 'lunas',
      notes: 'Pengambilan pribadi pemilik untuk kebutuhan rumah tangga',
    },
  },
];

export function createWarungSejahteraBlankDataset(): AccountingDataset {
  const businessId = 'belajar_warung_sejahtera';
  const dataset = createInitialDataset({
    id: businessId,
    name: 'Warung Sejahtera (Latihan)',
    ownerName: 'Peserta Pelatihan',
    businessType: 'dagang',
    startDate: '2026-12-01',
    address: 'Jl. Melati No. 12, Surakarta',
    mode: 'belajar',
    openingBalanceVerified: true,
    openingBalanceSkipped: false,
    inventoryMethod: 'moving_weighted_average',
    depreciationMethod: 'straight_line_no_residual',
    basis: 'accrual',
  });

  const initialProduct: Product = {
    id: 'ws_prod_01',
    businessId,
    sku: 'SMB-001',
    name: 'Paket Sembako Hemat',
    unit: 'unit',
    kind: 'barang_dagang',
    stockQty: 0,
    averageCost: 0,
    totalValue: 0,
    sellingPrice: 200000,
    minStock: 5,
  };

  return {
    ...dataset,
    products: [initialProduct],
  };
}

export function createWarungSejahteraSeededDataset(): AccountingDataset {
  let dataset = createWarungSejahteraBlankDataset();
  for (const step of WARUNG_SEJAHTERA_STEPS) {
    dataset = postTransaction(dataset, {
      ...step.tx,
      businessId: dataset.business.id,
    });
  }
  const depResult = runMonthlyDepreciation(dataset, '2026-12', '2026-12-31');
  return depResult.dataset;
}

export const EDUCATION_MODULES: EducationModule[] = [
  {
    id: 'mod-01',
    number: 1,
    title: 'Memisahkan Uang Pribadi dan Uang Usaha',
    objective: 'Peserta memahami prinsip entitas bisnis dan mampu memisahkan kas warung dari dompet keluarga.',
    explanation:
      'Dalam SAK EMKM, usaha adalah entitas yang terpisah dari pemiliknya. Uang yang masuk ke laci kasir bukan otomatis milik pribadi untuk belanja dapur—semuanya harus dicatat sebagai uang usaha terlebih dahulu.',
    simpleExample:
      'Ibu Sari menaruh Rp5.000.000 ke laci warung sebagai modal awal. Uang di dompet pribadinya tetap terpisah agar modal warung tidak tercampur belanja harian keluarga.',
    practiceTask: {
      prompt: 'Catat setoran modal awal dari uang pribadi ke kas usaha sebesar Rp500.000.',
      expectedCategory: 'tambahan_modal',
      expectedAmount: 500000,
      hint: 'Pilih kategori "Tambahan Modal" dengan nominal Rp500.000.',
      explanation: 'Setoran pemilik menambah Kas Usaha (Debit) dan Modal Pemilik (Kredit), bukan penjualan.',
    },
    quiz: {
      question: 'Mengapa uang penjualan warung sebaiknya tidak langsung dipakai belanja dapur tanpa dicatat?',
      options: [
        'Agar pemilik tidak bingung mengetahui apakah usaha benar-benar untung atau rugi',
        'Karena uang penjualan wajib disetorkan semua ke bank setiap jam',
        'Agar jumlah pajak menjadi nol rupiah',
      ],
      correctIndex: 0,
      feedbackCorrect: 'Tepat sekali! Pemisahan kas membuat Anda tahu performa usaha yang sesungguhnya.',
      feedbackIncorrect: 'Kurang tepat. Alasan utamanya adalah agar keuntungan usaha bisa diukur secara akurat dan modal tidak tergerus tanpa sadar.',
    },
    conclusion: 'Pisahkan dompet usaha dan dompet pribadi sejak hari pertama berjualan.',
  },
  {
    id: 'mod-02',
    number: 2,
    title: 'Mencatat Uang Masuk dan Keluar',
    objective: 'Peserta mampu membedakan uang masuk dari penjualan dengan uang masuk non-penjualan.',
    explanation:
      'Setiap rupiah yang keluar maupun masuk harus dicatat lengkap dengan tanggal, nominal, metode pembayaran (tunai/bank/QRIS), dan keterangan agar saldo kas selalu cocok saat dihitung.',
    simpleExample:
      'Membayar listrik kios Rp150.000 dicatat sebagai Biaya Operasional, sedangkan menerima uang dari pembeli Rp200.000 dicatat sebagai Penjualan.',
    practiceTask: {
      prompt: 'Catat pembayaran listrik usaha bulan ini secara tunai sebesar Rp150.000.',
      expectedCategory: 'biaya_operasional',
      expectedAmount: 150000,
      hint: 'Pilih kategori "Biaya Operasional" dan akun beban Listrik.',
      explanation: 'Biaya listrik langsung menjadi beban periode berjalan dan mengurangi Kas.',
    },
    quiz: {
      question: 'Jika Anda menerima pinjaman bank Rp2.000.000 untuk tambahan modal kerja, apakah itu termasuk penjualan?',
      options: [
        'Ya, karena uang kas usaha bertambah Rp2.000.000',
        'Bukan, itu dicatat sebagai Utang Pinjaman, bukan Penjualan',
        'Ya, tapi dicatat sebagai pendapatan lain-lain',
      ],
      correctIndex: 1,
      feedbackCorrect: 'Benar! Pinjaman menambah kas sekaligus kewajiban (utang), bukan pendapatan usaha.',
      feedbackIncorrect: 'Hati-hati! Pinjaman bukan hasil jualan; pinjaman adalah utang yang harus dikembalikan.',
    },
    conclusion: 'Tidak semua uang masuk adalah penjualan, dan tidak semua uang keluar adalah beban.',
  },
  {
    id: 'mod-03',
    number: 3,
    title: 'Memahami Modal dan Pengambilan Pribadi',
    objective: 'Peserta memahami perbedaan antara biaya usaha dan pengambilan pribadi (Prive).',
    explanation:
      'Ketika pemilik mengambil uang dari laci usaha untuk kebutuhan rumah tangga, transaksi itu disebut Prive. Prive mengurangi modal pemilik di Neraca, tetapi TIDAK mengurangi laba bersih di Laporan Laba Rugi.',
    simpleExample:
      'Warung untung Rp1.700.000. Pemilik mengambil Rp250.000 untuk uang sekolah anak. Laba warung tetap Rp1.700.000, sementara ekuitas/modal berkurang Rp250.000.',
    practiceTask: {
      prompt: 'Catat pengambilan uang usaha oleh pemilik untuk keperluan pribadi sebesar Rp250.000.',
      expectedCategory: 'pengambilan_pribadi',
      expectedAmount: 250000,
      hint: 'Pilih kategori "Pengambilan Uang Pribadi (Prive)".',
      explanation: 'Prive dicatat di sisi ekuitas agar laporan laba rugi usaha tetap objektif.',
    },
    quiz: {
      question: 'Apa dampak pengambilan pribadi (Prive) Rp250.000 terhadap Laporan Laba Rugi?',
      options: [
        'Mengurangi laba bersih sebesar Rp250.000',
        'Menambah beban operasional sebesar Rp250.000',
        'Tidak mengurangi laba bersih, melainkan mengurangi modal di Neraca',
      ],
      correctIndex: 2,
      feedbackCorrect: 'Tepat! Prive adalah penarikan modal pemilik, bukan biaya operasional usaha.',
      feedbackIncorrect: 'Ingat aturan akuntansi: Prive bukan beban usaha, sehingga tidak mengurangi laba bersih.',
    },
    conclusion: 'Catat setiap pengambilan pribadi sebagai Prive agar laba usaha tidak terlihat kecil palsu.',
  },
  {
    id: 'mod-04',
    number: 4,
    title: 'Memahami Stok dan Harga Pokok Penjualan',
    objective: 'Peserta memahami bahwa pembelian stok adalah aset persediaan, bukan langsung rugi/beban.',
    explanation:
      'Saat membeli barang dagangan Rp3.000.000, kekayaan Anda hanya berpindah bentuk dari Uang Kas menjadi Barang Persediaan. Biaya barang tersebut (HPP) baru muncul ketika barang laku terjual.',
    simpleExample:
      'Beli 30 paket @Rp100.000 (stok Rp3.000.000). Saat laku 10 paket, barulah muncul HPP Rp1.000.000 dan sisa stok Rp2.000.000.',
    practiceTask: {
      prompt: 'Catat pembelian barang dagangan tunai senilai Rp1.000.000.',
      expectedCategory: 'pembelian_barang_dagangan',
      expectedAmount: 1000000,
      hint: 'Gunakan kategori "Pembelian Barang Dagangan".',
      explanation: 'Pembelian barang menambah akun Persediaan (Aset) dan mengurangi Kas.',
    },
    quiz: {
      question: 'Mengapa usaha yang baru kulakan stok banyak sering terlihat uang kasnya menipis?',
      options: [
        'Karena usaha pasti sedang mengalami kerugian besar',
        'Karena uang kas berubah bentuk menjadi aset Persediaan Barang di rak',
        'Karena harga pokok penjualan selalu lebih besar dari penjualan',
      ],
      correctIndex: 1,
      feedbackCorrect: 'Betul! Membeli stok hanya memindahkan uang tunai menjadi barang yang siap dijual.',
      feedbackIncorrect: 'Kurang tepat. Membeli stok bukanlah kerugian—uangnya masih ada dalam wujud barang dagangan.',
    },
    conclusion: 'Pembelian stok bukan beban langsung; HPP diakui seiring barang terjual.',
  },
  {
    id: 'mod-05',
    number: 5,
    title: 'Mengelola Utang dan Piutang',
    objective: 'Peserta mampu mencatat penjualan kredit dan pelunasannya tanpa menghitung penjualan dua kali.',
    explanation:
      'Penjualan yang belum dibayar pelanggan dicatat sebagai Piutang Usaha. Saat pelanggan membayar cicilan atau melunasi nanti, uang yang diterima mengurangi Piutang Usaha—bukan dicatat sebagai penjualan baru.',
    simpleExample:
      'Pelanggan beli barang Rp300.000 bayar minggu depan -> dicatat Penjualan Kredit. Minggu depan ia bayar Rp300.000 -> dicatat Penerimaan Piutang.',
    practiceTask: {
      prompt: 'Catat penerimaan pelunasan piutang dari pelanggan sebesar Rp300.000.',
      expectedCategory: 'penerimaan_piutang',
      expectedAmount: 300000,
      hint: 'Pilih kategori "Penerimaan Piutang".',
      explanation: 'Kas bertambah dan Piutang Usaha berkurang, sedangkan Penjualan tidak bertambah dua kali.',
    },
    quiz: {
      question: 'Jika pelanggan melunasi utangnya hari ini atas belanja minggu lalu, akun apa yang dikredit?',
      options: ['Penjualan Usaha', 'Piutang Usaha', 'Utang Usaha'],
      correctIndex: 1,
      feedbackCorrect: 'Tepat! Piutang Usaha berkurang (Kredit) karena tagihan sudah dibayar.',
      feedbackIncorrect: 'Hati-hati! Penjualan sudah dicatat minggu lalu; pelunasan hanya mengurangi Piutang Usaha.',
    },
    conclusion: 'Pelunasan piutang menambah Kas dan mengurangi Piutang tanpa menggandakan omzet.',
  },
  {
    id: 'mod-06',
    number: 6,
    title: 'Menghitung Keuntungan Usaha',
    objective: 'Peserta mampu membedakan Laba Kotor dan Laba Bersih.',
    explanation:
      'Penjualan dikurangi HPP menghasilkan Laba Kotor. Laba Kotor dikurangi seluruh biaya operasional (listrik, sewa, transportasi, gaji, penyusutan) menghasilkan Laba Bersih.',
    simpleExample:
      'Penjualan Rp5.000.000 - HPP Rp2.500.000 = Laba Kotor Rp2.500.000. Dikurangi beban Rp800.000 = Laba Bersih Rp1.700.000.',
    practiceTask: {
      prompt: 'Catat penjualan tunai hari ini sebesar Rp400.000.',
      expectedCategory: 'penjualan_tunai',
      expectedAmount: 400000,
      hint: 'Pilih kategori "Penjualan Tunai".',
      explanation: 'Penjualan menambah Kas dan Pendapatan Usaha.',
    },
    quiz: {
      question: 'Manakah rumus Laba Bersih yang benar menurut SAK EMKM?',
      options: [
        'Saldo Kas Akhir - Saldo Kas Awal',
        'Penjualan - HPP - Beban Usaha (+ Pendapatan Lain - Pajak)',
        'Penjualan - Pembelian Stok - Prive Pemilik',
      ],
      correctIndex: 1,
      feedbackCorrect: 'Sempurna! Laba bersih dihitung dari pendapatan dikurangi HPP dan seluruh beban.',
      feedbackIncorrect: 'Ingat: Saldo kas dan prive tidak menentukan besarnya laba bersih usaha.',
    },
    conclusion: 'Laba bersih menunjukkan kinerja usaha, bukan sekadar banyak-sedikitnya uang di laci.',
  },
  {
    id: 'mod-07',
    number: 7,
    title: 'Membaca Laporan Posisi Keuangan (Neraca)',
    objective: 'Peserta memahami keseimbangan Aset = Liabilitas + Ekuitas.',
    explanation:
      'Neraca memotret kekayaan usaha pada satu tanggal tertentu: apa yang dimiliki usaha (Aset: kas, piutang, stok, peralatan) harus selalu sama dengan sumber dananya (Utang/Liabilitas + Modal/Ekuitas).',
    simpleExample:
      'Warung Sejahtera memiliki total aset Rp6.450.000 (Kas 5 jt + Stok 500 rb + Peralatan 950 rb), Utang Rp0, dan Ekuitas Rp6.450.000.',
    practiceTask: {
      prompt: 'Catat pembelian peralatan toko tunai sebesar Rp1.000.000.',
      expectedCategory: 'pembelian_aset',
      expectedAmount: 1000000,
      hint: 'Pilih kategori "Pembelian Aset".',
      explanation: 'Pembelian peralatan memindahkan nilai dari Kas ke Aset Tetap sehingga Total Aset tetap seimbang.',
    },
    quiz: {
      question: 'Mengapa Aset Tetap seperti etalase Rp1.000.000 tidak langsung dibebankan habis di bulan pertama?',
      options: [
        'Karena peralatan dipakai lebih dari satu periode sehingga biayanya dibagi per bulan melalui penyusutan',
        'Karena peralatan tidak pernah rusak',
        'Agar laporan terlihat selalu untung',
      ],
      correctIndex: 0,
      feedbackCorrect: 'Benar! Penyusutan membagi biaya perolehan aset secara adil selama umur manfaatnya.',
      feedbackIncorrect: 'Aset tetap memberi manfaat jangka panjang, sehingga diakui bertahap lewat beban penyusutan.',
    },
    conclusion: 'Neraca yang seimbang membuktikan seluruh catatan transaksi Anda konsisten.',
  },
  {
    id: 'mod-08',
    number: 8,
    title: 'Memahami Arus Kas',
    objective: 'Peserta membedakan arus kas operasional, investasi, dan pendanaan.',
    explanation:
      'Laporan Arus Kas melacak ke mana uang tunai dan bank bergerak: Operasional (jualan, kulakan, biaya rutin), Investasi (beli/jual alat), dan Pendanaan (setor modal, pinjaman, prive).',
    simpleExample:
      'Meski Laba Bersih Rp1.700.000, Arus Kas Operasional Warung Sejahtera Rp1.250.000 karena sebagian uang masih tersimpan sebagai stok Rp500.000.',
    practiceTask: {
      prompt: 'Catat transfer uang tunai dari laci kas ke rekening bank usaha sebesar Rp500.000.',
      expectedCategory: 'transfer_antar_rekening',
      expectedAmount: 500000,
      hint: 'Pilih kategori "Transfer Antar Rekening".',
      explanation: 'Transfer hanya memindahkan tempat penyimpanan uang sehingga total kas dan aset tidak berubah.',
    },
    quiz: {
      question: 'Pembelian etalase atau mesin produksi termasuk dalam aktivitas arus kas apa?',
      options: ['Aktivitas Operasional', 'Aktivitas Investasi', 'Aktivitas Pendanaan'],
      correctIndex: 1,
      feedbackCorrect: 'Tepat! Pembelian atau penjualan aset tetap masuk dalam Arus Kas Investasi.',
      feedbackIncorrect: 'Pembelian aset jangka panjang dikelompokkan sebagai Aktivitas Investasi.',
    },
    conclusion: 'Usaha yang untung tetap bisa kekurangan kas jika uangnya tertahan di stok atau piutang.',
  },
  {
    id: 'mod-09',
    number: 9,
    title: 'Menyusun Laporan Keuangan Bulanan',
    objective: 'Peserta memahami langkah pemeriksaan dan tutup buku bulanan.',
    explanation:
      'Setiap akhir bulan, lakukan pemeriksaan: hitung fisik uang tunai, cek saldo bank, cocokkan stok, periksa utang/piutang, hitung penyusutan aset, lalu kunci periode agar angka laporan final tidak berubah.',
    simpleExample:
      'Di RapiKu, menu "Periksa Keuangan Bulan Ini" memandu langkah tutup buku dalam bahasa sehari-hari.',
    practiceTask: {
      prompt: 'Catat pembayaran biaya sewa kios bulanan sebesar Rp500.000.',
      expectedCategory: 'biaya_operasional',
      expectedAmount: 500000,
      hint: 'Pilih "Biaya Operasional" -> Sewa Tempat Usaha.',
      explanation: 'Pastikan seluruh biaya bulan berjalan sudah tercatat sebelum menutup buku.',
    },
    quiz: {
      question: 'Apa tujuan utama mengunci periode setelah tutup buku bulanan?',
      options: [
        'Menjaga integritas laporan final agar tidak terubah secara tidak sengaja',
        'Menghapus seluruh transaksi bulan sebelumnya',
        'Mengosongkan saldo kas menjadi nol',
      ],
      correctIndex: 0,
      feedbackCorrect: 'Benar! Penguncian periode melindungi keabsahan laporan keuangan bulanan.',
      feedbackIncorrect: 'Penguncian periode bertujuan mencegah perubahan tidak sah pada data periode yang sudah difinalisasi.',
    },
    conclusion: 'Tutup buku rutin setiap akhir bulan menjaga pembukuan tetap tertib dan siap dipercaya.',
  },
  {
    id: 'mod-10',
    number: 10,
    title: 'Menilai Kesehatan Usaha',
    objective: 'Peserta mampu membaca indikator margin laba, ketersediaan kas, piutang, dan prive.',
    explanation:
      'Menilai kesehatan usaha tidak boleh hanya dari satu angka. Perhatikan kombinasi antara margin laba kotor, margin bersih, kecukupan kas untuk bayar utang jatuh tempo, dan disiplin pengambilan prive.',
    simpleExample:
      'Jika laba bersih 34% namun kas tipis karena banyak piutang menunggak, fokus perbaikan adalah penagihan piutang, bukan menurunkan harga jual.',
    practiceTask: {
      prompt: 'Catat pembayaran utang kepada pemasok secara tunai sebesar Rp350.000.',
      expectedCategory: 'pembayaran_utang',
      expectedAmount: 350000,
      hint: 'Pilih kategori "Pembayaran Utang".',
      explanation: 'Melunasi utang tepat waktu menjaga kepercayaan pemasok dan menyehatkan neraca.',
    },
    quiz: {
      question: 'Jika laba bersih usaha bulan ini Rp1.500.000, mana tindakan yang paling sehat bagi kelangsungan usaha?',
      options: [
        'Mengambil seluruh Rp1.500.000 sebagai prive tanpa menyisakan dana cadangan',
        'Mengambil secukupnya sesuai kebutuhan wajar dan menyisakan sebagian laba untuk cadangan kas/stok',
        'Berhenti mencatat transaksi karena usaha sudah untung',
      ],
      correctIndex: 1,
      feedbackCorrect: 'Luar biasa! Menyisakan sebagian laba membuat usaha mikro tumbuh berkelanjutan.',
      feedbackIncorrect: 'Jika seluruh laba langsung diambil habis, modal usaha tidak akan pernah berkembang.',
    },
    conclusion: 'Pembukuan rapi adalah fondasi utama agar usaha mikro naik kelas dan mudah mengakses pembiayaan.',
  },
];
