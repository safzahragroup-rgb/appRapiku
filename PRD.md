# PRD — RapiKu v1.0 (APPLAPUKM)

## Ringkasan Produk
- **Nama Produk**: RapiKu
- **Tagline**: Catat Mudah, Usaha Rapi
- **Target Pengguna**: Pelaku usaha mikro (Dagang, Jasa, Produksi), peserta pelatihan, mentor, dan trainer UMKM.
- **Acuan Standar**: SAK Indonesia untuk Entitas Mikro, Kecil, dan Menengah (SAK EMKM).

## Ruang Lingkup Fungsional
1. **Onboarding & Dua Mode Terpisah**:
   - Mode Belajar (data simulasi lokal di IndexedDB, dataset Warung Sejahtera).
   - Mode Usaha (autentikasi email/sandi server-side, database SQL relasional terisolasi per `business_id`).
2. **Manajemen Transaksi & Otomatisasi Jurnal**:
   - 20 kategori transaksi usaha dengan formulir dinamis tanpa input debit/kredit manual.
   - Reversal transaksi dengan audit trail (jurnal pembalik).
3. **Modul Operasional**:
   - Persediaan (Dagang & Produksi) dengan metode rata-rata tertimbang bergerak + stok opname.
   - Utang & Piutang pelanggan/pemasok dengan pembayaran sebagian dan pengingat jatuh tempo.
   - Aset Tetap & penyusutan garis lurus tanpa nilai residu.
   - Tutup Buku bulanan (*Periksa Keuangan Bulan Ini*) dengan daftar periksa dan penguncian periode.
4. **Pelaporan Keuangan**:
   - 3 Laporan Utama: Laba Rugi, Posisi Keuangan (Neraca), CaLK.
   - 9 Laporan Pendukung: Arus Kas, Perubahan Modal, Buku Kas, Jurnal Umum, Buku Besar, Neraca Saldo, Persediaan, Utang & Piutang, Daftar Aset Tetap.
5. **Pusat Belajar**:
   - 10 modul literasi keuangan mikro, simulasi Warung Sejahtera, kuis, laporan hasil latihan, dan Mode Trainer berbasis izin peserta.
