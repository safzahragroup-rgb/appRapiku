# RapiKu (APPLAPUKM v1.0)

**Catat Mudah, Usaha Rapi.** — Sahabat Keuangan Usaha Mikro.

RapiKu adalah aplikasi web progresif (PWA) pencatatan, pengelolaan, pelaporan keuangan berstandar **SAK Indonesia untuk EMKM**, dan edukasi keuangan bagi pelaku UMKM mikro, pendamping, serta trainer di Indonesia.

## Fitur Utama

- **Mode Belajar (IndexedDB terisolasi)**: Langsung praktik tanpa registrasi menggunakan studi kasus *Warung Sejahtera*, simulasi transaksi bertahap, perbandingan kunci jawaban, 10 modul edukasi, kuis, dan Mode Trainer.
- **Mode Usaha (API + SQLite/Cloudflare D1)**: Registrasi & login aman, saldo awal usaha, transaksi harian 20 kategori, stok rata-rata tertimbang bergerak, utang/piutang, aset tetap & penyusutan garis lurus, tutup buku bulanan, cadangan/pulihkan JSON, dan audit trail.
- **Accounting Engine Deterministik**: Double-entry integer Rupiah (tanpa floating point), jurnal otomatis, buku besar, neraca saldo, Laba Rugi, Neraca, Arus Kas, Perubahan Modal, dan CaLK.
- **Ekspor & Cetak**: Cetak laporan resmi, ekspor PDF (`jspdf`), dan ekspor Excel `.xlsx` (`xlsx`).

## Menjalankan Secara Lokal (Preview / Development)

```bash
npm install
npm run dev
```

Aplikasi berjalan pada `http://localhost:3000`.

## Menjalankan Pengujian & Build

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

## Deployment ke Cloudflare Workers + D1 + R2

1. Buat resource Cloudflare:
   ```bash
   npx wrangler d1 create rapiku-db
   npx wrangler r2 bucket create rapiku-attachments
   ```
2. Salin `database_id` hasil perintah di atas ke `wrangler.jsonc` pada bagian `d1_databases`.
3. Jalankan migrasi skema ke D1:
   ```bash
   npx wrangler d1 migrations apply rapiku-db --remote
   ```
4. Atur secret sesi produksi:
   ```bash
   npx wrangler secret put RAPIKU_SESSION_SECRET
   ```
5. Bangun frontend dan deploy Worker:
   ```bash
   npm run build
   npx wrangler deploy --env production
   ```
