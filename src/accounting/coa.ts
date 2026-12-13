import type { BusinessType, ChartAccount } from './types.ts';

export const STANDARD_SAK_EMKM_COA: ChartAccount[] = [
  // Aset Lancar
  { code: '1101', name: 'Kas Tunai', type: 'asset', normalBalance: 'debit', isCashAccount: true, systemLocked: true },
  { code: '1102', name: 'Rekening Bank Usaha', type: 'asset', normalBalance: 'debit', isCashAccount: true, systemLocked: true },
  { code: '1103', name: 'Dompet Digital Usaha', type: 'asset', normalBalance: 'debit', isCashAccount: true, systemLocked: true },
  { code: '1201', name: 'Piutang Usaha', type: 'asset', normalBalance: 'debit', systemLocked: true },
  { code: '1202', name: 'Biaya Dibayar di Muka', type: 'asset', normalBalance: 'debit', systemLocked: true },
  { code: '1203', name: 'Pendapatan Masih Harus Diterima', type: 'asset', normalBalance: 'debit', systemLocked: true },
  { code: '1301', name: 'Persediaan Barang Dagangan', type: 'asset', normalBalance: 'debit', systemLocked: true },
  { code: '1302', name: 'Persediaan Bahan Baku', type: 'asset', normalBalance: 'debit', systemLocked: true },
  { code: '1303', name: 'Persediaan Barang Dalam Proses', type: 'asset', normalBalance: 'debit', systemLocked: true },
  { code: '1304', name: 'Persediaan Barang Jadi', type: 'asset', normalBalance: 'debit', systemLocked: true },

  // Aset Tetap
  { code: '1501', name: 'Aset Tetap (Peralatan & Mesin)', type: 'asset', normalBalance: 'debit', systemLocked: true },
  { code: '1591', name: 'Akumulasi Penyusutan Aset Tetap', type: 'asset', normalBalance: 'credit', isContraAsset: true, systemLocked: true },

  // Liabilitas
  { code: '2101', name: 'Utang Usaha', type: 'liability', normalBalance: 'credit', systemLocked: true },
  { code: '2102', name: 'Beban Masih Harus Dibayar', type: 'liability', normalBalance: 'credit', systemLocked: true },
  { code: '2103', name: 'Utang Pajak Penghasilan', type: 'liability', normalBalance: 'credit', systemLocked: true },
  { code: '2201', name: 'Utang Pinjaman Usaha', type: 'liability', normalBalance: 'credit', systemLocked: true },

  // Ekuitas
  { code: '3101', name: 'Modal Pemilik', type: 'equity', normalBalance: 'credit', systemLocked: true },
  { code: '3102', name: 'Saldo Laba Ditahan', type: 'equity', normalBalance: 'credit', systemLocked: true },
  { code: '3201', name: 'Prive / Pengambilan Pribadi', type: 'equity', normalBalance: 'debit', isContraEquity: true, systemLocked: true },

  // Pendapatan
  { code: '4101', name: 'Penjualan / Pendapatan Usaha', type: 'revenue', normalBalance: 'credit', systemLocked: true },
  { code: '4102', name: 'Retur Penjualan', type: 'revenue', normalBalance: 'debit', isContraRevenue: true, systemLocked: true },
  { code: '4201', name: 'Pendapatan Lain-Lain', type: 'revenue', normalBalance: 'credit', systemLocked: true },

  // Harga Pokok Penjualan & Produksi
  { code: '5101', name: 'Harga Pokok Penjualan', type: 'cogs', normalBalance: 'debit', systemLocked: true },
  { code: '5102', name: 'Biaya Tenaga Kerja Produksi', type: 'cogs', normalBalance: 'debit', systemLocked: true },
  { code: '5103', name: 'Biaya Produksi Tidak Langsung', type: 'cogs', normalBalance: 'debit', systemLocked: true },

  // Beban Operasional & Non-Operasional
  { code: '6101', name: 'Beban Gaji & Upah', type: 'expense', normalBalance: 'debit', systemLocked: true },
  { code: '6102', name: 'Beban Listrik, Air & Internet', type: 'expense', normalBalance: 'debit', systemLocked: true },
  { code: '6103', name: 'Beban Transportasi & Pengiriman', type: 'expense', normalBalance: 'debit', systemLocked: true },
  { code: '6104', name: 'Beban Sewa Tempat', type: 'expense', normalBalance: 'debit', systemLocked: true },
  { code: '6105', name: 'Beban Perlengkapan & Kemasan', type: 'expense', normalBalance: 'debit', systemLocked: true },
  { code: '6106', name: 'Beban Promosi & Pemasaran', type: 'expense', normalBalance: 'debit', systemLocked: true },
  { code: '6107', name: 'Beban Operasional Lainnya', type: 'expense', normalBalance: 'debit', systemLocked: true },
  { code: '6108', name: 'Beban Penyusutan Aset Tetap', type: 'expense', normalBalance: 'debit', systemLocked: true },
  { code: '6201', name: 'Beban Bunga Pinjaman', type: 'expense', normalBalance: 'debit', systemLocked: true },
  { code: '6301', name: 'Beban Pajak Penghasilan', type: 'expense', normalBalance: 'debit', systemLocked: true },
];

export function getChartOfAccountsForBusiness(type: BusinessType): ChartAccount[] {
  return STANDARD_SAK_EMKM_COA.map((acc) => {
    if (acc.code === '4101') {
      return {
        ...acc,
        name: type === 'jasa' ? 'Pendapatan Jasa' : 'Penjualan Usaha',
      };
    }
    return { ...acc };
  });
}

export const EXPENSE_CATEGORY_OPTIONS = [
  { code: '6102', label: 'Listrik, Air & Internet' },
  { code: '6103', label: 'Transportasi & Ongkir' },
  { code: '6104', label: 'Sewa Tempat Usaha' },
  { code: '6101', label: 'Gaji & Upah Karyawan' },
  { code: '6105', label: 'Perlengkapan & Kemasan' },
  { code: '6106', label: 'Promosi & Iklan' },
  { code: '6107', label: 'Biaya Operasional Lainnya' },
];

export const PAYMENT_ACCOUNT_OPTIONS: Array<{ code: '1101' | '1102' | '1103'; label: string }> = [
  { code: '1101', label: 'Uang Tunai (Kas)' },
  { code: '1102', label: 'Rekening Bank Usaha' },
  { code: '1103', label: 'Dompet Digital (QRIS/E-Wallet)' },
];
