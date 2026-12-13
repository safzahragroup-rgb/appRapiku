import React, { useState } from 'react';
import { AlertTriangle, ClipboardCheck, Plus } from 'lucide-react';
import { formatRupiah } from '../accounting/engine.ts';
import type { Product } from '../accounting/types.ts';
import { useRapiKu } from '../context/RapiKuContext.tsx';

export const InventoryPage: React.FC = () => {
  const { dataset, saveProduct, submitTransaction, showToast } = useRapiKu();
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [unit, setUnit] = useState('pcs');
  const [kind, setKind] = useState<Product['kind']>('barang_dagang');
  const [sellingPrice, setSellingPrice] = useState('');
  const [minStock, setMinStock] = useState('5');

  const [opnameProductId, setOpnameProductId] = useState('');
  const [opnameQty, setOpnameQty] = useState('');
  const [opnameNote, setOpnameNote] = useState('Stok opname fisik');

  // Production Cost Calculator for Produksi business
  const [materialCost, setMaterialCost] = useState('0');
  const [laborCost, setLaborCost] = useState('0');
  const [overheadCost, setOverheadCost] = useState('0');
  const [producedUnits, setProducedUnits] = useState('1');

  if (!dataset) return null;

  const isProduction = dataset.business.businessType === 'produksi';
  const totalProdCost =
    (parseInt(materialCost || '0', 10) || 0) +
    (parseInt(laborCost || '0', 10) || 0) +
    (parseInt(overheadCost || '0', 10) || 0);
  const unitProdCost = Math.round(totalProdCost / Math.max(1, parseInt(producedUnits || '1', 10) || 1));

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    try {
      await saveProduct({
        id: `prod_${Date.now()}`,
        sku: sku.trim() || `BRG-${String(dataset.products.length + 1).padStart(3, '0')}`,
        name: name.trim(),
        unit: unit.trim() || 'pcs',
        kind,
        stockQty: 0,
        averageCost: 0,
        totalValue: 0,
        sellingPrice: parseInt(sellingPrice || '0', 10) || 0,
        minStock: parseInt(minStock || '5', 10) || 0,
      });
      setName('');
      setSku('');
      setSellingPrice('');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Gagal menambah barang.');
    }
  };

  const handleOpname = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!opnameProductId) return;
    const prod = dataset.products.find((p) => p.id === opnameProductId);
    if (!prod) return;
    const physicalQty = Math.max(0, parseInt(opnameQty || '0', 10) || 0);
    const today = new Date().toISOString().slice(0, 10);

    try {
      await submitTransaction({
        id: `tx_opn_${Date.now()}`,
        referenceNo: `OPN-${Date.now().toString().slice(-6)}`,
        date: today,
        category: 'koreksi_stok',
        amount: Math.abs(physicalQty - prod.stockQty) * (prod.averageCost || prod.sellingPrice || 0),
        paymentStatus: 'lunas',
        items: [
          {
            productId: prod.id,
            productName: prod.name,
            quantity: physicalQty,
            unitPrice: prod.averageCost || 0,
            subtotal: 0,
          },
        ],
        notes: opnameNote,
      });
      setOpnameProductId('');
      setOpnameQty('');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Gagal menyimpan stok opname.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#20352C]">
          {isProduction ? 'Bahan Baku, Produksi & Stok Barang' : 'Stok Barang & Harga Pokok (HPP)'}
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Metode penilaian persediaan: Rata-rata tertimbang bergerak. Pembelian barang dicatat di Menu Transaksi agar
          jurnal otomatis terbentuk.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Add Product Master */}
        <form onSubmit={handleCreateProduct} className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 lg:col-span-4 h-fit">
          <h2 className="text-base font-bold text-[#20352C] flex items-center gap-2">
            <Plus className="h-4 w-4 text-[#176B4B]" />
            <span>Tambah Master Barang</span>
          </h2>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Barang</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Beras Premium 5kg / Pulsa 10rb"
              className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Kode / SKU</label>
              <input
                type="text"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                placeholder="Otomatis"
                className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 font-mono text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Satuan</label>
              <input
                type="text"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="pcs / kg / pack"
                className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
          </div>

          {isProduction && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Kelompok Persediaan</label>
              <select
                value={kind}
                onChange={(e) => setKind(e.target.value as Product['kind'])}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="bahan_baku">Bahan Baku</option>
                <option value="barang_jadi">Barang Jadi</option>
                <option value="barang_dagang">Barang Dagang</option>
              </select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Harga Jual (Rp)</label>
              <input
                type="number"
                min={0}
                value={sellingPrice}
                onChange={(e) => setSellingPrice(e.target.value)}
                placeholder="0"
                className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Stok Minimum</label>
              <input
                type="number"
                min={0}
                value={minStock}
                onChange={(e) => setMinStock(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 font-mono text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            className="min-h-[48px] w-full rounded-xl bg-[#176B4B] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#12563C]"
          >
            Simpan Master Barang
          </button>
        </form>

        {/* Product List & Opname */}
        <div className="lg:col-span-8 space-y-6">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
            <h2 className="text-base font-bold text-[#20352C]">Daftar Persediaan Barang ({dataset.products.length})</h2>
            {dataset.products.length === 0 ? (
              <div className="py-8 text-center text-sm text-slate-500">
                Belum ada barang terdaftar. Tambahkan master barang di sebelah kiri.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                      <th className="py-2">Barang</th>
                      <th className="py-2 text-right">Stok</th>
                      <th className="py-2 text-right">Harga Beli Rata-rata</th>
                      <th className="py-2 text-right">Harga Jual</th>
                      <th className="py-2 text-right">Nilai Stok</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {dataset.products.map((p) => {
                      const isLow = p.stockQty <= p.minStock;
                      return (
                        <tr key={p.id}>
                          <td className="py-2.5">
                            <div className="font-semibold text-[#20352C]">{p.name}</div>
                            <div className="text-xs text-slate-500 flex items-center gap-2">
                              <span className="font-mono">{p.sku}</span>
                              {isLow && (
                                <span className="inline-flex items-center gap-1 font-semibold text-[#A16207]">
                                  <AlertTriangle className="h-3 w-3" /> Stok rendah
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-2.5 text-right font-mono font-semibold tabular-nums">
                            {p.stockQty} {p.unit}
                          </td>
                          <td className="py-2.5 text-right font-mono tabular-nums">{formatRupiah(p.averageCost)}</td>
                          <td className="py-2.5 text-right font-mono tabular-nums">{formatRupiah(p.sellingPrice)}</td>
                          <td className="py-2.5 text-right font-mono font-bold tabular-nums text-[#176B4B]">
                            {formatRupiah(p.totalValue)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Stok Opname */}
          {dataset.products.length > 0 && (
            <form onSubmit={handleOpname} className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
              <h2 className="text-base font-bold text-[#20352C] flex items-center gap-2">
                <ClipboardCheck className="h-4 w-4 text-[#176B4B]" />
                <span>Stok Opname (Penyesuaian Jumlah Fisik)</span>
              </h2>
              <div className="grid gap-3 sm:grid-cols-3">
                <select
                  value={opnameProductId}
                  onChange={(e) => {
                    setOpnameProductId(e.target.value);
                    const p = dataset.products.find((x) => x.id === e.target.value);
                    if (p) setOpnameQty(String(p.stockQty));
                  }}
                  required
                  className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
                >
                  <option value="">-- Pilih barang --</option>
                  {dataset.products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} (Sistem: {p.stockQty})
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={0}
                  required
                  value={opnameQty}
                  onChange={(e) => setOpnameQty(e.target.value)}
                  placeholder="Jumlah fisik nyata"
                  className="min-h-[44px] rounded-xl border border-slate-300 px-3 font-mono text-sm"
                />
                <input
                  type="text"
                  value={opnameNote}
                  onChange={(e) => setOpnameNote(e.target.value)}
                  placeholder="Catatan opname"
                  className="min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
                />
              </div>
              <button
                type="submit"
                className="min-h-[44px] rounded-xl border border-[#176B4B] px-4 py-2 text-xs font-semibold text-[#176B4B] hover:bg-[#F5F7F5]"
              >
                Sesuaikan Stok & Catat Jurnal Selisih
              </button>
            </form>
          )}

          {/* Production COGM Calculator for Produksi */}
          {isProduction && (
            <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
              <h2 className="text-base font-bold text-[#20352C]">Kalkulator Harga Pokok Produksi (HPP Produksi)</h2>
              <div className="grid gap-3 sm:grid-cols-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Bahan Baku (Rp)</label>
                  <input type="number" min={0} value={materialCost} onChange={(e) => setMaterialCost(e.target.value)} className="min-h-[40px] w-full rounded-xl border border-slate-300 px-3 font-mono text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Tenaga Kerja (Rp)</label>
                  <input type="number" min={0} value={laborCost} onChange={(e) => setLaborCost(e.target.value)} className="min-h-[40px] w-full rounded-xl border border-slate-300 px-3 font-mono text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Biaya Tidak Langsung</label>
                  <input type="number" min={0} value={overheadCost} onChange={(e) => setOverheadCost(e.target.value)} className="min-h-[40px] w-full rounded-xl border border-slate-300 px-3 font-mono text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Jumlah Hasil (Unit)</label>
                  <input type="number" min={1} value={producedUnits} onChange={(e) => setProducedUnits(e.target.value)} className="min-h-[40px] w-full rounded-xl border border-slate-300 px-3 font-mono text-sm" />
                </div>
              </div>
              <div className="rounded-xl bg-[#F5F7F5] p-3.5 text-sm flex flex-wrap justify-between gap-2">
                <span>Total Biaya Produksi: <strong className="font-mono">{formatRupiah(totalProdCost)}</strong></span>
                <span>HPP per Unit Produk Jadi: <strong className="font-mono text-[#176B4B]">{formatRupiah(unitProdCost)}</strong></span>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
