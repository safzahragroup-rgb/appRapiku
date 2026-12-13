# ARCHITECTURE — RapiKu v1.0

## Arsitektur Berlapis

1. **Accounting Core (`src/accounting/`)**
   - Murni TypeScript, terpisah dari React UI dan database.
   - Nilai moneter menggunakan integer Rupiah (`number` tervalidasi `Number.isSafeInteger`).
   - Memastikan setiap jurnal seimbang (`totalDebit === totalCredit`) sebelum transaksi tersimpan.

2. **Backend & Data Layer (`src/backend/`, `migrations/`, `worker.ts`, `server.ts`)**
   - API portabel dibangun dengan **Hono** (`src/backend/api.ts`).
   - Abstraksi SQL (`SqlExecutor`) mendukung **Cloudflare D1** di produksi (`worker.ts`) dan **Node SQLite** (`node:sqlite`) di preview lokal (`server.ts`).
   - Autentikasi menggunakan hashing `scrypt` per-pengguna dan token sesi HMAC-SHA256.
   - Seluruh query bisnis memfilter `business_id` secara ketat (tenant isolation).

3. **Frontend & PWA (`src/pages/`, `src/components/`, `src/storage/`)**
   - React + TypeScript + Vite + Tailwind CSS + React Router + `vite-plugin-pwa`.
   - **Mode Belajar** menyimpan data secara eksklusif di IndexedDB (`rapiku_belajar_db`).
   - **Mode Usaha** berkomunikasi melalui REST API `/api/*` dengan token sesi di memori React (tidak menyimpan data keuangan nyata di `localStorage`).
