# TEST PLAN — RapiKu v1.0

## 1. Accounting Unit Tests (`tests/accounting.test.ts`)
- Validasi lengkap studi kasus **Warung Sejahtera**:
  - Penjualan Rp5.000.000, HPP Rp2.500.000, Persediaan Akhir Rp500.000, Laba Kotor Rp2.500.000, Total Beban Rp800.000, Laba Bersih Rp1.700.000.
  - Saldo Kas Rp5.000.000, Nilai Buku Aset Tetap Rp950.000, Total Aset Rp6.450.000, Liabilitas Rp0, Ekuitas Rp6.450.000.
  - Arus Kas Operasional Rp1.250.000, Investasi -Rp1.000.000, Pendanaan Rp4.750.000.
- Validasi keseimbangan Debit = Kredit dan Aset = Liabilitas + Ekuitas.
- Pencegahan penjualan ganda saat pelunasan piutang & penolakan lebih bayar.
- Pinjaman bukan pendapatan, Prive bukan beban, Transfer antar rekening tidak mengubah total aset.
- Pencegahan duplikasi penyusutan & pencegahan stok negatif.
- Penolakan transaksi pada periode yang sudah dikunci.

## 2. API & Security Integration Tests (`tests/api.integration.test.ts`)
- Registrasi akun usaha dengan persetujuan privasi & login password terenkripsi scrypt.
- Isolasi data antar tenant (`business_id` A tidak dapat melihat transaksi `business_id` B).
- Penolakan akses tanpa token sesi (`401`).
- Penegakan kunci periode tutup buku melalui endpoint REST API.
