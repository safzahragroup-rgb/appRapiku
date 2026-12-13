import React from 'react';
import { HelpCircle } from 'lucide-react';

export const HelpPage: React.FC = () => {
  const faqs = [
    {
      q: 'Mengapa Saldo Kas saya berbeda dengan Laba Bersih?',
      a: 'Laba bersih dihitung dari Penjualan dikurangi HPP dan Beban Usaha. Uang dari setoran modal, pinjaman, atau yang masih tertahan sebagai stok barang dan piutang memengaruhi Saldo Kas atau Aset, bukan langsung menjadi laba.',
    },
    {
      q: 'Apakah saya harus paham Debit dan Kredit untuk memakai RapiKu?',
      a: 'Tidak perlu. Anda cukup memilih jenis transaksi dalam bahasa sehari-hari (misal Penjualan Tunai, Beli Stok, Bayar Listrik). RapiKu otomatis membentuk jurnal berpasangan di belakang layar.',
    },
    {
      q: 'Apa bedanya Mode Belajar dan Mode Usaha?',
      a: 'Mode Belajar menggunakan data latihan (Warung Sejahtera) yang disimpan lokal di perangkat untuk pelatihan dan praktik. Mode Usaha menyimpan pembukuan nyata usaha Anda secara terpisah dan aman.',
    },
    {
      q: 'Kapan laporan keuangan berstatus Final?',
      a: 'Laporan berstatus Final setelah saldo awal usaha diverifikasi dan Anda menyelesaikan langkah Tutup Buku bulanan pada periode tersebut.',
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#20352C]">Bantuan & Tanya Jawab</h1>
        <p className="text-sm text-slate-600 mt-1">
          Panduan istilah keuangan sederhana sesuai standar SAK EMKM.
        </p>
      </div>

      <div className="space-y-3">
        {faqs.map((item) => (
          <div key={item.q} className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2">
            <div className="flex items-start gap-2.5 font-bold text-[#20352C]">
              <HelpCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#176B4B]" />
              <span>{item.q}</span>
            </div>
            <p className="text-sm leading-relaxed text-slate-600 pl-7">{item.a}</p>
          </div>
        ))}
      </div>
    </div>
  );
};
