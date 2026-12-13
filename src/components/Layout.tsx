import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeftRight,
  BookOpen,
  CheckCircle2,
  FileBarChart2,
  GraduationCap,
  Home,
  LogOut,
  MoreHorizontal,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useRapiKu } from '../context/RapiKuContext.tsx';
import { OfflineBanner, PWAInstallButton } from './PWAInstallButton.tsx';

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { mode, dataset, toast, clearToast, logoutToWelcome } = useRapiKu();
  const navigate = useNavigate();

  const navItems = [
    { to: '/', label: 'Beranda', icon: Home, end: true },
    { to: '/transaksi', label: 'Transaksi', icon: ArrowLeftRight, end: false },
    { to: '/laporan', label: 'Laporan', icon: FileBarChart2, end: false },
    { to: '/lainnya', label: 'Lainnya', icon: MoreHorizontal, end: false },
  ];

  const handleExit = async () => {
    await logoutToWelcome();
    navigate('/');
  };

  return (
    <div className="min-h-screen bg-[#F5F7F5] text-[#20352C] md:flex">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden md:flex md:w-64 md:flex-col md:border-r md:border-slate-200 md:bg-white md:shrink-0">
        <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#176B4B] text-white font-bold text-lg">
            R
          </div>
          <div className="min-w-0">
            <div className="text-lg font-bold tracking-tight text-[#20352C] whitespace-nowrap">RapiKu</div>
            <div className="text-xs text-slate-500 truncate">Catat Mudah, Usaha Rapi</div>
          </div>
        </div>

        {/* Mode Banner inside Sidebar */}
        <div className="mx-4 mt-4 rounded-xl border border-slate-200 bg-[#F5F7F5] p-3.5">
          <div className="flex items-center gap-2 text-xs font-bold tracking-wide text-[#176B4B]">
            {mode === 'belajar' ? (
              <>
                <GraduationCap className="h-4 w-4 shrink-0" />
                <span>MODE BELAJAR</span>
              </>
            ) : (
              <>
                <ShieldCheck className="h-4 w-4 shrink-0" />
                <span>MODE USAHA</span>
              </>
            )}
          </div>
          <div className="mt-1 text-sm font-semibold text-[#20352C] truncate">
            {dataset?.business.name}
          </div>
          <div className="mt-0.5 text-xs text-slate-600 capitalize">
            Usaha {dataset?.business.businessType}
          </div>
        </div>

        <nav className="mt-5 flex-1 space-y-1 px-3" aria-label="Menu Utama">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex min-h-[48px] items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors ${
                    isActive
                      ? 'bg-[#176B4B] text-white'
                      : 'text-[#20352C] hover:bg-[#F5F7F5]'
                  }`
                }
              >
                <Icon className="h-5 w-5 shrink-0" />
                <span className="whitespace-nowrap">{item.label}</span>
              </NavLink>
            );
          })}

          <div className="pt-4 mt-4 border-t border-slate-100">
            <NavLink
              to="/pusat-belajar"
              className={({ isActive }) =>
                `flex min-h-[48px] items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors ${
                  isActive
                    ? 'bg-[#C4EEA3] text-[#20352C]'
                    : 'text-[#176B4B] hover:bg-[#F5F7F5]'
                }`
              }
            >
              <BookOpen className="h-5 w-5 shrink-0" />
              <span className="whitespace-nowrap">Pusat Belajar</span>
            </NavLink>
          </div>
        </nav>

        <div className="border-t border-slate-100 p-4 space-y-2.5">
          <PWAInstallButton />
          <button
            type="button"
            onClick={() => void handleExit()}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
          >
            <LogOut className="h-4 w-4" />
            <span>{mode === 'belajar' ? 'Ganti Mode' : 'Keluar'}</span>
          </button>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Compact Top Bar */}
        <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-md md:px-8">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="text-base font-bold text-[#20352C] whitespace-nowrap md:hidden">RapiKu</span>
            <span className="text-slate-300 md:hidden" aria-hidden="true">·</span>
            <span className="truncate text-sm font-semibold text-[#20352C] md:text-base">
              {dataset?.business.name}
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {mode === 'belajar' ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#176B4B] whitespace-nowrap">
                <GraduationCap className="h-4 w-4" />
                <span>MODE BELAJAR</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 whitespace-nowrap">
                <ShieldCheck className="h-4 w-4 text-[#176B4B]" />
                <span className="hidden sm:inline">Mode Usaha</span>
              </span>
            )}
            <div className="md:hidden">
              <PWAInstallButton />
            </div>
          </div>
        </header>

        {/* Opening Balance Warning Notice (Non-Modal) */}
        {dataset && !dataset.business.openingBalanceVerified && (
          <div className="no-print mx-4 mt-4 flex flex-col gap-2 rounded-2xl border border-[#EAB308]/50 bg-[#FEF9C3] px-4 py-3 text-sm text-[#20352C] sm:flex-row sm:items-center sm:justify-between md:mx-8">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#A16207]" />
              <div>
                <span className="font-semibold">Saldo awal belum diverifikasi.</span> Laporan keuangan saat ini masih
                berstatus sementara hingga saldo awal usaha dilengkapi.
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate('/pengaturan')}
              className="min-h-[44px] shrink-0 rounded-xl bg-[#20352C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#176B4B] whitespace-nowrap"
            >
              Lengkapi Saldo Awal
            </button>
          </div>
        )}

        {/* Toast Notification */}
        {toast && (
          <div
            role="alert"
            className={`no-print mx-4 mt-4 flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm font-medium md:mx-8 ${
              toast.type === 'error'
                ? 'border-[#C24141]/30 bg-[#FEE2E2] text-[#991B1B]'
                : toast.type === 'success'
                  ? 'border-[#176B4B]/30 bg-[#DCFCE7] text-[#14532D]'
                  : 'border-slate-300 bg-white text-[#20352C]'
            }`}
          >
            <div className="flex items-center gap-2.5">
              {toast.type === 'error' ? (
                <AlertCircle className="h-5 w-5 shrink-0 text-[#C24141]" />
              ) : (
                <CheckCircle2 className="h-5 w-5 shrink-0 text-[#176B4B]" />
              )}
              <span>{toast.message}</span>
            </div>
            <button
              type="button"
              onClick={clearToast}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg hover:bg-black/5"
              aria-label="Tutup pemberitahuan"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-24 pt-5 md:px-8 md:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation (<= 15% viewport height) */}
      <nav
        aria-label="Navigasi Mobile"
        className="no-print fixed bottom-0 left-0 right-0 z-40 grid h-16 grid-cols-4 border-t border-slate-200 bg-white/95 backdrop-blur-md md:hidden"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
                  isActive ? 'text-[#176B4B]' : 'text-slate-500 hover:text-[#20352C]'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <div
                    className={`flex h-7 w-11 items-center justify-center rounded-xl ${
                      isActive ? 'bg-[#C4EEA3]/60 text-[#176B4B]' : ''
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="whitespace-nowrap">{item.label}</span>
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      <OfflineBanner />
    </div>
  );
};
