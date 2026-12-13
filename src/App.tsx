import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout.tsx';
import { OnboardingWizard } from './components/OnboardingWizard.tsx';
import { RapiKuProvider, useRapiKu } from './context/RapiKuContext.tsx';
import { AssetsPage } from './pages/AssetsPage.tsx';
import { CapitalPage } from './pages/CapitalPage.tsx';
import { ClosingPage } from './pages/ClosingPage.tsx';
import { DashboardPage } from './pages/DashboardPage.tsx';
import { DebtsPage } from './pages/DebtsPage.tsx';
import { EducationCenterPage } from './pages/EducationCenterPage.tsx';
import { HelpPage } from './pages/HelpPage.tsx';
import { InventoryPage } from './pages/InventoryPage.tsx';
import { MoreMenuPage } from './pages/MoreMenuPage.tsx';
import { ReportsPage } from './pages/ReportsPage.tsx';
import { SettingsPage } from './pages/SettingsPage.tsx';
import { TransactionsPage } from './pages/TransactionsPage.tsx';

const RapiKuShell: React.FC = () => {
  const { mode, dataset } = useRapiKu();

  if (!mode || !dataset) {
    return <OnboardingWizard />;
  }

  return (
    <Layout>
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/transaksi" element={<TransactionsPage />} />
        <Route path="/laporan" element={<ReportsPage />} />
        <Route path="/lainnya" element={<MoreMenuPage />} />
        <Route path="/stok" element={<InventoryPage />} />
        <Route path="/utang-piutang" element={<DebtsPage />} />
        <Route path="/aset" element={<AssetsPage />} />
        <Route path="/modal" element={<CapitalPage />} />
        <Route path="/tutup-buku" element={<ClosingPage />} />
        <Route path="/pusat-belajar" element={<EducationCenterPage />} />
        <Route path="/pengaturan" element={<SettingsPage />} />
        <Route path="/bantuan" element={<HelpPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
};

export default function App() {
  return (
    <BrowserRouter>
      <RapiKuProvider>
        <RapiKuShell />
      </RapiKuProvider>
    </BrowserRouter>
  );
}
