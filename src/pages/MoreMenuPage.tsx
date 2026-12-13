import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BookOpen,
  CalendarCheck,
  ChevronRight,
  HelpCircle,
  Landmark,
  Laptop,
  LogOut,
  Package,
  Settings,
  Users,
} from 'lucide-react';
import { useRapiKu } from '../context/RapiKuContext.tsx';

export const MoreMenuPage: React.FC = () => {
  const { dataset, mode, logoutToWelcome } = useRapiKu();
  const navigate = useNavigate();

  if (!dataset) return null;

  const isService = dataset.business.businessType === 'jasa';

  const items = [
    ...(!isService
      ? [
          {
            to: '/stok',
            title: dataset.business.businessType === 'produksi' ? 'Stok Bahan Baku & Produk' : 'Stok Barang',
            desc: 'Master barang, stok masuk/keluar, HPP rata-rata bergerak, dan stok opname.',
            icon: Package,
          },
        ]
      : []),
    {
      to: '/utang-piutang',
      title: 'Utang dan Piutang',
      desc: 'Kelola pelanggan, pemasok, tagihan jatuh tempo, cicilan, dan pelunasan.',
      icon: Users,
    },
    {
      to: '/aset',
      title: 'Aset Usaha',
      desc: 'Daftar peralatan & mesin, nilai buku, dan penyusutan garis lurus otomatis.',
      icon: Laptop,
    },
    {
      to: '/modal',
      title: 'Modal Usaha & Prive',
      desc: 'Pantau setoran modal pemilik, laba ditahan, dan catatan pengambilan pribadi.',
      icon: Landmark,
    },
    {
      to: '/tutup-buku',
      title: 'Tutup Buku (Periksa Keuangan Bulan Ini)',
      desc: 'Daftar periksa akhir bulan, validasi neraca, dan penguncian periode laporan final.',
      icon: CalendarCheck,
    },
    {
      to: '/pusat-belajar',
      title: 'Pusat Belajar Keuangan UMKM',
      desc: '10 modul interaktif, simulasi Warung Sejahtera, kuis, dan Mode Trainer.',
      icon: BookOpen,
    },
    {
      to: '/pengaturan',
      title: 'Pengaturan Usaha & Cadangan Data',
      desc: 'Profil usaha, saldo awal, ekspor/pulihkan JSON, audit log, dan hapus akun.',
      icon: Settings,
    },
    {
      to: '/bantuan',
      title: 'Bantuan & Panduan SAK EMKM',
      desc: 'Penjelasan istilah keuangan sederhana dan panduan penggunaan RapiKu.',
      icon: HelpCircle,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#20352C]">Menu Lainnya</h1>
        <p className="text-sm text-slate-600 mt-1">
          Fitur disesuaikan untuk jenis usaha <span className="font-semibold capitalize">{dataset.business.businessType}</span>.
        </p>
      </div>

      <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white overflow-hidden">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.to}
              type="button"
              onClick={() => navigate(item.to)}
              className="flex min-h-[72px] w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-[#F5F7F5]"
            >
              <div className="flex items-center gap-4 min-w-0">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#F5F7F5] text-[#176B4B]">
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div className="font-semibold text-[#20352C]">{item.title}</div>
                  <div className="mt-0.5 text-xs text-slate-500 line-clamp-2">{item.desc}</div>
                </div>
              </div>
              <ChevronRight className="h-5 w-5 shrink-0 text-slate-400" />
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={async () => {
          await logoutToWelcome();
          navigate('/');
        }}
        className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-[#C24141] hover:bg-[#FEE2E2]/30 md:hidden"
      >
        <LogOut className="h-4 w-4" />
        <span>{mode === 'belajar' ? 'Kembali ke Layar Pilih Mode' : 'Keluar dari Mode Usaha'}</span>
      </button>
    </div>
  );
};
