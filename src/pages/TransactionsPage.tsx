import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  BookOpenCheck,
  Paperclip,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import { EXPENSE_CATEGORY_OPTIONS, PAYMENT_ACCOUNT_OPTIONS } from '../accounting/coa.ts';
import { formatRupiah } from '../accounting/engine.ts';
import type { PaymentAccountCode, PaymentStatus, TransactionCategory } from '../accounting/types.ts';
import { useRapiKu } from '../context/RapiKuContext.tsx';
import { uploadAttachmentApi } from '../storage/businessApiAdapter.ts';

interface CategoryOption {
  value: TransactionCategory;
  label: string;
  group: 'masuk' | 'keluar' | 'lain';
  help: string;
}

const TRANSACTION_CATEGORIES: CategoryOption[] = [
  { value: 'penjualan_tunai', label: 'Penjualan Tunai / QRIS', group: 'masuk', help: 'Uang langsung diterima saat barang/jasa terjual.' },
  { value: 'penjualan_kredit', label: 'Penjualan Kredit (Piutang)', group: 'masuk', help: 'Barang/jasa sudah diserahkan, pelanggan bayar nanti.' },
  { value: 'penerimaan_piutang', label: 'Penerimaan Piutang', group: 'masuk', help: 'Pelanggan membayar tagihan penjualan sebelumnya.' },
  { value: 'tambahan_modal', label: 'Tambahan Modal Pemilik', group: 'masuk', help: 'Pemilik menyetor uang pribadi ke kas usaha.' },
  { value: 'penerimaan_pinjaman', label: 'Penerimaan Pinjaman', group: 'masuk', help: 'Dana pinjaman masuk ke kas/bank usaha (dicatat sebagai utang).' },
  { value: 'pendapatan_lain', label: 'Pendapatan Lain-Lain', group: 'masuk', help: 'Penghasilan tambahan di luar penjualan utama.' },
  { value: 'pembelian_barang_dagangan', label: 'Pembelian Barang Dagangan', group: 'keluar', help: 'Kulakan stok barang untuk dijual kembali.' },
  { value: 'pembelian_bahan_baku', label: 'Pembelian Bahan Baku', group: 'keluar', help: 'Pembelian bahan untuk diolah menjadi produk.' },
  { value: 'biaya_operasional', label: 'Biaya Operasional Usaha', group: 'keluar', help: 'Listrik, sewa, ongkos kirim, gaji, kemasan, dll.' },
  { value: 'pembayaran_utang', label: 'Pembayaran Utang Usaha', group: 'keluar', help: 'Melunasi atau mencicil utang ke pemasok.' },
  { value: 'pembayaran_pokok_pinjaman', label: 'Pembayaran Pokok Pinjaman', group: 'keluar', help: 'Cicilan pokok utang bank/koperasi (bukan beban).' },
  { value: 'pembayaran_bunga', label: 'Pembayaran Bunga Pinjaman', group: 'keluar', help: 'Bunga pinjaman yang menjadi beban usaha.' },
  { value: 'pengambilan_pribadi', label: 'Pengambilan Uang Pribadi (Prive)', group: 'keluar', help: 'Pemilik mengambil uang usaha untuk keperluan pribadi.' },
  { value: 'pembelian_aset', label: 'Pembelian Aset / Peralatan', group: 'keluar', help: 'Beli rak, etalase, mesin, atau alat kerja jangka panjang.' },
  { value: 'pajak_penghasilan', label: 'Pajak Penghasilan UMKM', group: 'keluar', help: 'Pembayaran atau pencatatan PPh Final UMKM.' },
  { value: 'penjualan_aset', label: 'Penjualan / Pelepasan Aset', group: 'lain', help: 'Menjual peralatan usaha yang sudah tidak dipakai.' },
  { value: 'transfer_antar_rekening', label: 'Transfer Antar Rekening', group: 'lain', help: 'Pindah dana antara Kas Tunai, Bank, atau Dompet Digital.' },
  { value: 'retur_penjualan', label: 'Retur Penjualan', group: 'lain', help: 'Pelanggan mengembalikan barang yang sudah dibeli.' },
  { value: 'retur_pembelian', label: 'Retur Pembelian', group: 'lain', help: 'Mengembalikan barang rusak/salah ke pemasok.' },
  { value: 'transaksi_penyesuaian', label: 'Transaksi Penyesuaian Akhir Periode', group: 'lain', help: 'Penyesuaian akrual (beban YMH dibayar, dibayar di muka, dll.).' },
];

export const TransactionsPage: React.FC = () => {
  const { dataset, mode, authToken, submitTransaction, reverseTx, showToast } = useRapiKu();
  const [searchParams] = useSearchParams();

  const [category, setCategory] = useState<TransactionCategory>('penjualan_tunai');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [amountStr, setAmountStr] = useState('');
  const [paymentAccountCode, setPaymentAccountCode] = useState<PaymentAccountCode>('1101');
  const [targetAccountCode, setTargetAccountCode] = useState<PaymentAccountCode>('1102');
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('lunas');
  const [expenseAccountCode, setExpenseAccountCode] = useState('6102');
  const [contactName, setContactName] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [relatedDebtId, setRelatedDebtId] = useState('');
  const [selectedProductId, setSelectedProductId] = useState('');
  const [qtyStr, setQtyStr] = useState('1');
  const [unitPriceStr, setUnitPriceStr] = useState('');
  const [assetName, setAssetName] = useState('');
  const [assetUsefulLife, setAssetUsefulLife] = useState('24');
  const [selectedAssetId, setSelectedAssetId] = useState('');
  const [adjDebitCode, setAdjDebitCode] = useState('6104');
  const [adjCreditCode, setAdjCreditCode] = useState('2102');
  const [notes, setNotes] = useState('');
  const [attachmentFile, setAttachmentFile] = useState<{ name: string; mimeType: string; base64: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [filterCat, setFilterCat] = useState<string>('all');
  const [expandedTxId, setExpandedTxId] = useState<string | null>(null);
  const [confirmReverseId, setConfirmReverseId] = useState<string | null>(null);
  const [reverseReason, setReverseReason] = useState('Koreksi pencatatan');

  useEffect(() => {
    const m = searchParams.get('mode');
    const preset = searchParams.get('preset');
    if (preset === 'penjualan_kredit') {
      setCategory('penjualan_kredit');
      setPaymentStatus('belum_lunas');
    } else if (preset === 'pembelian_utang') {
      setCategory('pembelian_barang_dagangan');
      setPaymentStatus('belum_lunas');
    } else if (m === 'masuk') {
      setCategory('penjualan_tunai');
      setPaymentStatus('lunas');
    } else if (m === 'keluar') {
      setCategory('biaya_operasional');
      setPaymentStatus('lunas');
    }
  }, [searchParams]);

  useEffect(() => {
    if (category === 'penjualan_kredit') {
      setPaymentStatus('belum_lunas');
    } else if (category === 'penjualan_tunai' || category === 'tambahan_modal' || category === 'pengambilan_pribadi') {
      setPaymentStatus('lunas');
    }
  }, [category]);

  const activeCategoryMeta = useMemo(
    () => TRANSACTION_CATEGORIES.find((c) => c.value === category)!,
    [category]
  );

  const openReceivables = useMemo(
    () => (dataset?.debts ?? []).filter((d) => d.kind === 'receivable' && d.remainingAmount > 0),
    [dataset]
  );
  const openPayables = useMemo(
    () => (dataset?.debts ?? []).filter((d) => d.kind === 'payable' && d.remainingAmount > 0),
    [dataset]
  );
  const activeAssets = useMemo(
    () => (dataset?.fixedAssets ?? []).filter((a) => a.status === 'active'),
    [dataset]
  );

  const supportsProductItems =
    dataset?.business.businessType !== 'jasa' &&
    ['penjualan_tunai', 'penjualan_kredit', 'pembelian_barang_dagangan', 'pembelian_bahan_baku', 'retur_penjualan', 'retur_pembelian'].includes(category);

  const selectedProduct = useMemo(
    () => dataset?.products.find((p) => p.id === selectedProductId) ?? null,
    [dataset, selectedProductId]
  );

  useEffect(() => {
    if (selectedProduct && supportsProductItems) {
      const qty = Math.max(1, parseInt(qtyStr || '1', 10) || 1);
      const isSale = category === 'penjualan_tunai' || category === 'penjualan_kredit' || category === 'retur_penjualan';
      const defaultUnit = isSale ? selectedProduct.sellingPrice : selectedProduct.averageCost || 0;
      if (defaultUnit > 0) {
        setUnitPriceStr(String(defaultUnit));
        setAmountStr(String(qty * defaultUnit));
      }
    }
  }, [selectedProductId, category]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleQtyOrPriceChange = (nextQty: string, nextUnitPrice: string) => {
    setQtyStr(nextQty);
    setUnitPriceStr(nextUnitPrice);
    const q = parseInt(nextQty || '0', 10) || 0;
    const u = parseInt(nextUnitPrice || '0', 10) || 0;
    if (q > 0 && u > 0) {
      setAmountStr(String(q * u));
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      setAttachmentFile({ name: file.name, mimeType: file.type || 'application/octet-stream', base64 });
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dataset) return;
    const amount = parseInt(amountStr.replace(/[^0-9]/g, ''), 10) || 0;
    if (amount <= 0) {
      showToast('error', 'Nominal transaksi wajib lebih dari Rp0.');
      return;
    }

    setSubmitting(true);
    try {
      let attachmentUrl: string | undefined;
      let attachmentName: string | undefined;
      if (attachmentFile) {
        attachmentName = attachmentFile.name;
        if (mode === 'usaha' && authToken) {
          const uploaded = await uploadAttachmentApi(
            authToken,
            attachmentFile.name,
            attachmentFile.mimeType,
            attachmentFile.base64
          );
          attachmentUrl = uploaded.url;
        }
      }

      const qty = parseInt(qtyStr || '1', 10) || 1;
      const unitPrice = parseInt(unitPriceStr || '0', 10) || Math.round(amount / Math.max(1, qty));
      const items =
        supportsProductItems && selectedProduct
          ? [
              {
                productId: selectedProduct.id,
                productName: selectedProduct.name,
                quantity: qty,
                unitPrice,
                subtotal: amount,
              },
            ]
          : undefined;

      const refNo = `TRX-${date.replace(/-/g, '').slice(2)}-${String(dataset.transactions.length + 1).padStart(3, '0')}`;

      await submitTransaction({
        id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        referenceNo: refNo,
        date,
        category,
        amount,
        paymentAccountCode,
        targetAccountCode: category === 'transfer_antar_rekening' ? targetAccountCode : undefined,
        paymentStatus,
        expenseAccountCode: category === 'biaya_operasional' ? expenseAccountCode : undefined,
        contactName: contactName.trim() || undefined,
        dueDate: paymentStatus === 'belum_lunas' && dueDate ? dueDate : undefined,
        relatedDebtId:
          (category === 'penerimaan_piutang' || category === 'pembayaran_utang') && relatedDebtId
            ? relatedDebtId
            : undefined,
        assetId: category === 'penjualan_aset' ? selectedAssetId : undefined,
        assetName: category === 'pembelian_aset' ? assetName.trim() || notes.trim() || 'Peralatan Usaha' : undefined,
        assetUsefulLifeMonths: category === 'pembelian_aset' ? parseInt(assetUsefulLife || '24', 10) : undefined,
        adjustmentDebitCode: category === 'transaksi_penyesuaian' ? adjDebitCode : undefined,
        adjustmentCreditCode: category === 'transaksi_penyesuaian' ? adjCreditCode : undefined,
        items,
        notes: notes.trim() || activeCategoryMeta.label,
        attachmentName,
        attachmentUrl,
      });

      setAmountStr('');
      setNotes('');
      setContactName('');
      setRelatedDebtId('');
      setAttachmentFile(null);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Gagal menyimpan transaksi.');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredTransactions = useMemo(() => {
    if (!dataset) return [];
    return [...dataset.transactions]
      .filter((t) => t.category !== 'saldo_awal')
      .filter((t) => (filterCat === 'all' ? true : t.category === filterCat))
      .filter((t) => {
        if (!searchQuery.trim()) return true;
        const q = searchQuery.toLowerCase();
        return (
          t.notes.toLowerCase().includes(q) ||
          t.referenceNo.toLowerCase().includes(q) ||
          (t.contactName || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (a.date === b.date ? b.createdAt.localeCompare(a.createdAt) : b.date.localeCompare(a.date)));
  }, [dataset, filterCat, searchQuery]);

  if (!dataset) return null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#20352C]">Catat & Kelola Transaksi</h1>
        <p className="text-sm text-slate-600 mt-1">
          Pilih jenis transaksi yang sesuai; RapiKu otomatis membentuk jurnal debit & kredit di belakang layar.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Dynamic Form */}
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4 lg:col-span-5 h-fit"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#20352C] flex items-center gap-2">
              <Plus className="h-4 w-4 text-[#176B4B]" />
              <span>Transaksi Baru</span>
            </h2>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Jenis Transaksi</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as TransactionCategory)}
              className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-medium focus:border-[#176B4B] focus:outline-none"
            >
              <optgroup label="Uang Masuk & Penjualan">
                {TRANSACTION_CATEGORIES.filter((c) => c.group === 'masuk').map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Uang Keluar, Kulakan & Biaya">
                {TRANSACTION_CATEGORIES.filter((c) => c.group === 'keluar').map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Transfer, Retur & Penyesuaian">
                {TRANSACTION_CATEGORIES.filter((c) => c.group === 'lain').map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </optgroup>
            </select>
            <p className="mt-1.5 text-xs text-slate-500">{activeCategoryMeta.help}</p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Tanggal Transaksi</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm focus:border-[#176B4B] focus:outline-none"
              />
            </div>

            {category !== 'penjualan_kredit' && category !== 'transaksi_penyesuaian' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {category === 'transfer_antar_rekening' ? 'Dari Rekening' : 'Metode Pembayaran'}
                </label>
                <select
                  value={paymentAccountCode}
                  onChange={(e) => setPaymentAccountCode(e.target.value as PaymentAccountCode)}
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm focus:border-[#176B4B] focus:outline-none"
                >
                  {PAYMENT_ACCOUNT_OPTIONS.map((opt) => (
                    <option key={opt.code} value={opt.code}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {category === 'transfer_antar_rekening' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Ke Rekening Tujuan</label>
              <select
                value={targetAccountCode}
                onChange={(e) => setTargetAccountCode(e.target.value as PaymentAccountCode)}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm focus:border-[#176B4B] focus:outline-none"
              >
                {PAYMENT_ACCOUNT_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {category === 'biaya_operasional' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Kategori Biaya</label>
              <select
                value={expenseAccountCode}
                onChange={(e) => setExpenseAccountCode(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm focus:border-[#176B4B] focus:outline-none"
              >
                {EXPENSE_CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Product Selector for Goods/Inventory */}
          {supportsProductItems && dataset.products.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-[#F5F7F5] p-3.5 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Pilih Barang (Opsional — untuk hitung HPP & stok otomatis)
                </label>
                <select
                  value={selectedProductId}
                  onChange={(e) => setSelectedProductId(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                >
                  <option value="">-- Tanpa pilih barang spesifik --</option>
                  {dataset.products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} (Stok: {p.stockQty} {p.unit} · HPP rata-rata {formatRupiah(p.averageCost)})
                    </option>
                  ))}
                </select>
              </div>
              {selectedProduct && (
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Jumlah ({selectedProduct.unit})</label>
                    <input
                      type="number"
                      min={1}
                      value={qtyStr}
                      onChange={(e) => handleQtyOrPriceChange(e.target.value, unitPriceStr)}
                      className="min-h-[40px] w-full rounded-xl border border-slate-300 bg-white px-3 font-mono text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Harga Satuan (Rp)</label>
                    <input
                      type="number"
                      min={0}
                      value={unitPriceStr}
                      onChange={(e) => handleQtyOrPriceChange(qtyStr, e.target.value)}
                      className="min-h-[40px] w-full rounded-xl border border-slate-300 bg-white px-3 font-mono text-sm"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Debt Linking for AR / AP payment */}
          {category === 'penerimaan_piutang' && openReceivables.length > 0 && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Pilih Tagihan Piutang Pelanggan</label>
              <select
                value={relatedDebtId}
                onChange={(e) => {
                  const id = e.target.value;
                  setRelatedDebtId(id);
                  const found = openReceivables.find((d) => d.id === id);
                  if (found) {
                    setContactName(found.contactName);
                    setAmountStr(String(found.remainingAmount));
                  }
                }}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="">-- Pilih tagihan piutang --</option>
                {openReceivables.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.referenceNo} · {d.contactName} (Sisa {formatRupiah(d.remainingAmount)})
                  </option>
                ))}
              </select>
            </div>
          )}

          {category === 'pembayaran_utang' && openPayables.length > 0 && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Pilih Tagihan Utang Pemasok</label>
              <select
                value={relatedDebtId}
                onChange={(e) => {
                  const id = e.target.value;
                  setRelatedDebtId(id);
                  const found = openPayables.find((d) => d.id === id);
                  if (found) {
                    setContactName(found.contactName);
                    setAmountStr(String(found.remainingAmount));
                  }
                }}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="">-- Pilih tagihan utang --</option>
                {openPayables.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.referenceNo} · {d.contactName} (Sisa {formatRupiah(d.remainingAmount)})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Payment Status for purchases / expenses */}
          {['pembelian_barang_dagangan', 'pembelian_bahan_baku', 'biaya_operasional', 'pembelian_aset', 'pajak_penghasilan', 'retur_penjualan', 'retur_pembelian'].includes(category) && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Status Pembayaran</label>
                <select
                  value={paymentStatus}
                  onChange={(e) => setPaymentStatus(e.target.value as PaymentStatus)}
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                >
                  <option value="lunas">Lunas Sekarang</option>
                  <option value="belum_lunas">Belum Lunas (Utang/Piutang)</option>
                </select>
              </div>
              {paymentStatus === 'belum_lunas' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Jatuh Tempo</label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
                  />
                </div>
              )}
            </div>
          )}

          {(category === 'penjualan_kredit' || paymentStatus === 'belum_lunas') && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {category === 'penjualan_kredit' ? 'Nama Pelanggan' : 'Nama Pemasok / Pihak Terkait'}
                </label>
                <input
                  type="text"
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder="Contoh: Pak Budi / Toko Sumber"
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
                />
              </div>
              {category === 'penjualan_kredit' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Jatuh Tempo</label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
                  />
                </div>
              )}
            </div>
          )}

          {/* Fixed Asset Purchase / Sale */}
          {category === 'pembelian_aset' && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Aset / Peralatan</label>
                <input
                  type="text"
                  value={assetName}
                  onChange={(e) => setAssetName(e.target.value)}
                  placeholder="Contoh: Etalase Kaca / Mesin Jahit"
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Umur Manfaat (Bulan)</label>
                <input
                  type="number"
                  min={1}
                  value={assetUsefulLife}
                  onChange={(e) => setAssetUsefulLife(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 font-mono text-sm"
                />
              </div>
            </div>
          )}

          {category === 'penjualan_aset' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Pilih Aset yang Dijual</label>
              <select
                value={selectedAssetId}
                onChange={(e) => setSelectedAssetId(e.target.value)}
                required
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="">-- Pilih aset aktif --</option>
                {activeAssets.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} (Nilai Buku: {formatRupiah(a.bookValue)})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Adjusting Entry Accounts */}
          {category === 'transaksi_penyesuaian' && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Akun Debit Penyesuaian</label>
                <select
                  value={adjDebitCode}
                  onChange={(e) => setAdjDebitCode(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-xs"
                >
                  {dataset.accounts.map((a) => (
                    <option key={a.code} value={a.code}>
                      {a.code} - {a.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Akun Kredit Penyesuaian</label>
                <select
                  value={adjCreditCode}
                  onChange={(e) => setAdjCreditCode(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-xs"
                >
                  {dataset.accounts.map((a) => (
                    <option key={a.code} value={a.code}>
                      {a.code} - {a.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Nominal (Rupiah)</label>
            <input
              type="number"
              min={1}
              required
              value={amountStr}
              onChange={(e) => setAmountStr(e.target.value)}
              placeholder="Contoh: 150000"
              className="min-h-[48px] w-full rounded-xl border border-slate-300 px-4 font-mono text-lg font-bold tabular-nums focus:border-[#176B4B] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Catatan Transaksi</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Contoh: Pembayaran listrik warung bulan Desember"
              className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3.5 text-sm focus:border-[#176B4B] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Bukti Transaksi (Opsional · JPG/PNG/PDF maks 2MB)
            </label>
            <label className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-[#F5F7F5] px-3.5 text-xs text-slate-600 hover:border-[#176B4B]">
              <Paperclip className="h-4 w-4 text-[#176B4B]" />
              <span className="truncate">{attachmentFile ? attachmentFile.name : 'Pilih foto struk atau nota...'}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,application/pdf"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="min-h-[52px] w-full rounded-xl bg-[#176B4B] px-6 py-3 text-base font-semibold text-white transition-colors hover:bg-[#12563C] disabled:opacity-60"
          >
            {submitting ? 'Menyimpan & Menjurnal...' : 'Simpan Transaksi'}
          </button>
        </form>

        {/* Transaction List & Journal Drill-Down */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-7 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-base font-bold text-[#20352C]">Riwayat Transaksi ({filteredTransactions.length})</h2>
            <div className="flex flex-wrap gap-2">
              <div className="relative flex-1 sm:w-48">
                <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari catatan / nomor..."
                  className="min-h-[40px] w-full rounded-xl border border-slate-200 pl-9 pr-3 text-xs focus:border-[#176B4B] focus:outline-none"
                />
              </div>
              <select
                value={filterCat}
                onChange={(e) => setFilterCat(e.target.value)}
                className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 text-xs"
              >
                <option value="all">Semua Jenis</option>
                {TRANSACTION_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {filteredTransactions.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-[#F5F7F5] py-10 text-center text-sm text-slate-500">
              Belum ada transaksi yang sesuai filter.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {filteredTransactions.map((tx) => {
                const je = dataset.journalEntries.find((j) => j.transactionId === tx.id);
                const isExpanded = expandedTxId === tx.id;

                return (
                  <div key={tx.id} className="py-3.5 space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-[#20352C]">
                          <span className="truncate">{tx.notes}</span>
                          {tx.status === 'reversed' && (
                            <span className="text-xs font-semibold text-[#C24141]">· Dibatalkan</span>
                          )}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span>{tx.date}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">{tx.referenceNo}</span>
                          {tx.contactName && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{tx.contactName}</span>
                            </>
                          )}
                          {tx.attachmentName && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 text-[#176B4B]">
                                <Paperclip className="h-3 w-3" /> {tx.attachmentName}
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="font-mono text-sm font-bold tabular-nums text-[#20352C]">
                          {formatRupiah(tx.amount)}
                        </div>
                        <div className="mt-1 flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setExpandedTxId(isExpanded ? null : tx.id)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#176B4B] hover:underline"
                          >
                            <BookOpenCheck className="h-3.5 w-3.5" />
                            <span>{isExpanded ? 'Tutup Jurnal' : 'Lihat Jurnal'}</span>
                          </button>
                          {tx.status === 'posted' && !tx.isReversalOf && (
                            <button
                              type="button"
                              onClick={() => setConfirmReverseId(tx.id)}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#C24141] hover:underline"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              <span>Koreksi</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    {isExpanded && je && (
                      <div className="rounded-xl border border-slate-200 bg-[#F5F7F5] p-3 text-xs">
                        <div className="mb-2 font-semibold text-[#20352C]">
                          Jurnal Otomatis ({je.referenceNo})
                        </div>
                        <table className="w-full text-left">
                          <thead>
                            <tr className="border-b border-slate-200 text-slate-500">
                              <th className="py-1">Akun</th>
                              <th className="py-1 text-right">Debit</th>
                              <th className="py-1 text-right">Kredit</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200/70">
                            {je.lines.map((l) => (
                              <tr key={l.id}>
                                <td className="py-1.5">
                                  <span className="font-mono text-slate-500">{l.accountCode}</span> {l.accountName}
                                </td>
                                <td className="py-1.5 text-right font-mono tabular-nums">
                                  {l.debit > 0 ? formatRupiah(l.debit) : '-'}
                                </td>
                                <td className="py-1.5 text-right font-mono tabular-nums">
                                  {l.credit > 0 ? formatRupiah(l.credit) : '-'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Confirmation Dialog for Reversal */}
      {confirmReverseId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center gap-2 text-[#C24141]">
              <Trash2 className="h-5 w-5" />
              <h3 className="text-lg font-bold">Buat Jurnal Pembalik (Koreksi)?</h3>
            </div>
            <p className="text-sm text-slate-600">
              Sesuai prinsip akuntansi yang dapat diaudit, transaksi yang sudah diposting tidak dihapus diam-diam,
              melainkan dibalik dengan jurnal pembalik yang tercatat di riwayat.
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Alasan Koreksi</label>
              <input
                type="text"
                value={reverseReason}
                onChange={(e) => setReverseReason(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmReverseId(null)}
                className="min-h-[44px] rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await reverseTx(confirmReverseId, reverseReason);
                    setConfirmReverseId(null);
                  } catch (err) {
                    showToast('error', err instanceof Error ? err.message : 'Gagal membalik transaksi.');
                  }
                }}
                className="min-h-[44px] rounded-xl bg-[#C24141] px-4 py-2 text-sm font-semibold text-white hover:bg-[#991B1B]"
              >
                Ya, Buat Jurnal Pembalik
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
