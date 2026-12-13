# ACCOUNTING RULES — RapiKu SAK EMKM

1. **Dasar Pencatatan**: Accrual Basis, Double-Entry, Historical Cost, Business Entity Concept, Going Concern.
2. **Aturan Jurnal Otomatis**:
   - Penjualan tunai: Debit Kas/Bank/Dompet Digital, Kredit Penjualan (+ jika ada barang: Debit HPP, Kredit Persediaan).
   - Penjualan kredit: Debit Piutang Usaha, Kredit Penjualan (+ HPP & Persediaan jika ada barang).
   - Penerimaan piutang: Debit Kas/Bank, Kredit Piutang Usaha (bukan penjualan kedua kali).
   - Pembelian persediaan: Debit Persediaan, Kredit Kas/Bank atau Utang Usaha (tidak langsung menjadi beban).
   - Biaya operasional: Debit Beban sesuai kategori, Kredit Kas/Bank atau Beban Masih Harus Dibayar.
   - Pembayaran utang: Debit Utang Usaha/Beban YMH Dibayar, Kredit Kas/Bank.
   - Penerimaan pinjaman: Debit Kas/Bank, Kredit Utang Pinjaman (bukan pendapatan).
   - Tambahan modal: Debit Kas/Bank, Kredit Modal Pemilik (bukan pendapatan).
   - Pengambilan pribadi (Prive): Debit Prive (pengurang ekuitas), Kredit Kas/Bank (bukan beban).
   - Pembelian aset tetap: Debit Aset Tetap, Kredit Kas/Bank atau Utang.
   - Penyusutan aset (garis lurus tanpa nilai residu): Debit Beban Penyusutan, Kredit Akumulasi Penyusutan (dicegah duplikasi per aset per periode).
   - Transfer antar rekening: Debit Rekening Tujuan, Kredit Rekening Asal (total aset tetap sama).
3. **Penguncian Periode**: Periode dengan status `closed` menolak posting atau pembalikan transaksi hingga dibuka kembali oleh pemilik berwenang.
