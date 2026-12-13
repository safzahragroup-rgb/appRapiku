import React, { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, UserPlus } from 'lucide-react';
import { PAYMENT_ACCOUNT_OPTIONS } from '../accounting/coa.ts';
import { formatRupiah } from '../accounting/engine.ts';
import type { DebtRecord, PaymentAccountCode } from '../accounting/types.ts';
import { useRapiKu } from '../context/RapiKuContext.tsx';

export const DebtsPage: React.FC = () => {
  const { dataset, submitTransaction, saveContact, showToast } = useRapiKu();
  const [tab, setTab] = useState<'receivable' | 'payable'>('receivable');
  const [payingDebt, setPayingDebt] = useState<DebtRecord | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payAccount, setPayAccount] = useState<PaymentAccountCode>('1101');
  const [payDate, setPayDate] = useState(() => new Date().toISOString().slice(0, 10));

  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactType, setContactType] = useState<'customer' | 'supplier'>('customer');

  const today = useMemo(() => new Date().toISOString().slice(0, 10), []);

  if (!dataset) return null;

  const filteredDebts = dataset.debts.filter((d) => d.kind === tab);

  const handlePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingDebt) return;
    const amt = parseInt(payAmount || '0', 10) || 0;
    try {
      await submitTransaction({
        id: `tx_pay_${Date.now()}`,
        referenceNo: `${payingDebt.kind === 'receivable' ? 'PIU' : 'UTG'}-${Date.now().toString().slice(-6)}`,
        date: payDate,
        category: payingDebt.kind === 'receivable' ? 'penerimaan_piutang' : 'pembayaran_utang',
        amount: amt,
        paymentAccountCode: payAccount,
        paymentStatus: 'lunas',
        relatedDebtId: payingDebt.id,
        contactName: payingDebt.contactName,
        notes: `${payingDebt.kind === 'receivable' ? 'Pembayaran piutang' : 'Pelunasan utang'} ${payingDebt.referenceNo} (${payingDebt.contactName})`,
      });
      setPayingDebt(null);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Gagal mencatat pembayaran.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#20352C]">Utang dan Piutang</h1>
        <p className="text-sm text-slate-600 mt-1">
          Pelunasan piutang hanya memindahkan Piutang ke Kas tanpa menggandakan angka penjualan.
        </p>
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setTab('receivable')}
          className={`min-h-[44px] rounded-xl px-4 py-2 text-sm font-semibold ${
            tab === 'receivable' ? 'bg-[#176B4B] text-white' : 'border border-slate-200 bg-white text-slate-700'
          }`}
        >
          Piutang Pelanggan ({dataset.debts.filter((d) => d.kind === 'receivable').length})
        </button>
        <button
          type="button"
          onClick={() => setTab('payable')}
          className={`min-h-[44px] rounded-xl px-4 py-2 text-sm font-semibold ${
            tab === 'payable' ? 'bg-[#176B4B] text-white' : 'border border-slate-200 bg-white text-slate-700'
          }`}
        >
          Utang ke Pemasok ({dataset.debts.filter((d) => d.kind === 'payable').length})
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-8 space-y-4">
          {filteredDebts.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              Belum ada catatan {tab === 'receivable' ? 'piutang pelanggan' : 'utang usaha'}.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {filteredDebts.map((d) => {
                const overdue = d.remainingAmount > 0 && d.dueDate && d.dueDate < today;
                return (
                  <div key={d.id} className="py-4 space-y-2">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="font-bold text-[#20352C]">{d.contactName}</div>
                        <div className="mt-0.5 text-xs text-slate-500 flex flex-wrap gap-2">
                          <span className="font-mono">{d.referenceNo}</span>
                          <span>·</span>
                          <span>Tanggal: {d.date}</span>
                          {d.dueDate && (
                            <>
                              <span>·</span>
                              <span className={overdue ? 'font-semibold text-[#C24141]' : ''}>
                                Jatuh tempo: {d.dueDate}
                              </span>
                            </>
                          )}
                        </div>
                        {overdue && (
                          <div className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-[#C24141]">
                            <AlertCircle className="h-3.5 w-3.5" /> Melewati jatuh tempo
                          </div>
                        )}
                      </div>

                      <div className="text-right">
                        <div className="text-xs text-slate-500">Sisa Tagihan</div>
                        <div className="font-mono text-base font-bold tabular-nums text-[#20352C]">
                          {formatRupiah(d.remainingAmount)}
                        </div>
                        <div className="text-xs text-slate-500 tabular-nums">
                          dari {formatRupiah(d.totalAmount)}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                        {d.status === 'lunas' ? (
                          <span className="text-[#176B4B] inline-flex items-center gap-1">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Lunas
                          </span>
                        ) : (
                          <span className="text-[#A16207] capitalize">{d.status.replace('_', ' ')}</span>
                        )}
                      </span>
                      {d.remainingAmount > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setPayingDebt(d);
                            setPayAmount(String(d.remainingAmount));
                          }}
                          className="min-h-[40px] rounded-xl bg-[#176B4B] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#12563C]"
                        >
                          {d.kind === 'receivable' ? 'Terima Pembayaran' : 'Bayar Tagihan'}
                        </button>
                      )}
                    </div>

                    {d.payments.length > 0 && (
                      <div className="rounded-xl bg-[#F5F7F5] p-2.5 text-xs text-slate-600 space-y-1">
                        <div className="font-semibold">Riwayat Pembayaran:</div>
                        {d.payments.map((p) => (
                          <div key={p.id} className="flex justify-between">
                            <span>{p.date}</span>
                            <span className="font-mono tabular-nums">{formatRupiah(p.amount)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Contacts Master */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-4 space-y-4 h-fit">
          <h2 className="text-base font-bold text-[#20352C] flex items-center gap-2">
            <UserPlus className="h-4 w-4 text-[#176B4B]" />
            <span>Data Pelanggan & Pemasok</span>
          </h2>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!contactName.trim()) return;
              await saveContact({ type: contactType, name: contactName.trim(), phone: contactPhone.trim() });
              setContactName('');
              setContactPhone('');
            }}
            className="space-y-3"
          >
            <select
              value={contactType}
              onChange={(e) => setContactType(e.target.value as 'customer' | 'supplier')}
              className="min-h-[40px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
            >
              <option value="customer">Pelanggan</option>
              <option value="supplier">Pemasok</option>
            </select>
            <input
              type="text"
              required
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              placeholder="Nama kontak"
              className="min-h-[40px] w-full rounded-xl border border-slate-300 px-3 text-sm"
            />
            <input
              type="text"
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              placeholder="Nomor WhatsApp / Telepon"
              className="min-h-[40px] w-full rounded-xl border border-slate-300 px-3 text-sm"
            />
            <button
              type="submit"
              className="min-h-[44px] w-full rounded-xl border border-[#176B4B] px-4 py-2 text-xs font-semibold text-[#176B4B] hover:bg-[#F5F7F5]"
            >
              Simpan Kontak
            </button>
          </form>

          {dataset.contacts.length > 0 && (
            <div className="divide-y divide-slate-100 pt-2">
              {dataset.contacts.map((c) => (
                <div key={c.id} className="py-2 text-xs flex justify-between">
                  <div>
                    <div className="font-semibold text-[#20352C]">{c.name}</div>
                    <div className="text-slate-500">{c.phone || '-'}</div>
                  </div>
                  <span className="text-slate-500 capitalize">{c.type === 'customer' ? 'Pelanggan' : 'Pemasok'}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Payment Modal */}
      {payingDebt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form onSubmit={handlePayment} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <h3 className="text-lg font-bold text-[#20352C]">
              {payingDebt.kind === 'receivable' ? 'Terima Pembayaran Piutang' : 'Bayar Utang Usaha'}
            </h3>
            <p className="text-xs text-slate-600">
              {payingDebt.referenceNo} · {payingDebt.contactName} (Sisa:{' '}
              <strong>{formatRupiah(payingDebt.remainingAmount)}</strong>)
            </p>
            <div>
              <label className="block text-xs font-semibold mb-1">Tanggal</label>
              <input
                type="date"
                required
                value={payDate}
                onChange={(e) => setPayDate(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Rekening Kas / Bank</label>
              <select
                value={payAccount}
                onChange={(e) => setPayAccount(e.target.value as PaymentAccountCode)}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
              >
                {PAYMENT_ACCOUNT_OPTIONS.map((o) => (
                  <option key={o.code} value={o.code}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Nominal Pembayaran (Maks {formatRupiah(payingDebt.remainingAmount)})</label>
              <input
                type="number"
                min={1}
                max={payingDebt.remainingAmount}
                required
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 font-mono text-base font-bold"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPayingDebt(null)}
                className="min-h-[44px] rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold"
              >
                Batal
              </button>
              <button
                type="submit"
                className="min-h-[44px] rounded-xl bg-[#176B4B] px-5 py-2 text-sm font-semibold text-white"
              >
                Simpan Pembayaran
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
