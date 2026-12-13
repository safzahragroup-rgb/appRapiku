import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  applyOpeningBalance,
  closePeriod,
  createInitialDataset,
  postTransaction,
  reopenPeriod,
  reverseTransaction,
  runMonthlyDepreciation,
} from '../accounting/engine.ts';
import type {
  AccountingDataset,
  AppMode,
  BusinessProfile,
  BusinessType,
  Contact,
  OpeningBalanceInput,
  Product,
  TransactionInput,
} from '../accounting/types.ts';
import {
  createWarungSejahteraBlankDataset,
  createWarungSejahteraSeededDataset,
} from '../accounting/warungSejahtera.ts';
import {
  type AuthUser,
  closePeriodApi,
  createContactApi,
  deleteBusinessAccount,
  fetchBusinessDataset,
  loginBusinessUser,
  logoutBusinessUser,
  postTransactionApi,
  registerBusinessUser,
  reopenPeriodApi,
  reverseTransactionApi,
  runDepreciationApi,
  saveOpeningBalanceApi,
  updateBusinessProfileApi,
  upsertProductApi,
} from '../storage/businessApiAdapter.ts';
import {
  loadBelajarDataset,
  loadTrainerCases,
  loadTrainingProgress,
  saveBelajarDataset,
  saveTrainerCases,
  saveTrainingProgress,
  type TrainerCustomCase,
  type TrainingProgressState,
} from '../storage/indexedDbAdapter.ts';

interface RapiKuContextValue {
  mode: AppMode | null;
  loading: boolean;
  dataset: AccountingDataset | null;
  authUser: AuthUser | null;
  authToken: string | null;
  trainingProgress: TrainingProgressState | null;
  trainerCases: TrainerCustomCase[];
  toast: { type: 'success' | 'error' | 'info'; message: string } | null;
  showToast: (type: 'success' | 'error' | 'info', message: string) => void;
  clearToast: () => void;
  enterBelajarMode: (customProfile?: Partial<BusinessProfile>) => Promise<void>;
  resetBelajarDataset: (variant: 'seeded' | 'blank') => Promise<void>;
  registerUsaha: (payload: {
    email: string;
    fullName: string;
    password: string;
    businessName: string;
    businessType: BusinessType;
    startDate: string;
    privacyConsent: boolean;
    openingBalance?: OpeningBalanceInput;
  }) => Promise<void>;
  loginUsaha: (email: string, password: string) => Promise<void>;
  logoutToWelcome: () => Promise<void>;
  deleteAccount: () => Promise<void>;
  submitTransaction: (tx: Omit<TransactionInput, 'businessId'>) => Promise<void>;
  reverseTx: (txId: string, reason: string) => Promise<void>;
  saveOpeningBalance: (ob: OpeningBalanceInput) => Promise<void>;
  saveProduct: (product: Omit<Product, 'businessId'>) => Promise<void>;
  saveContact: (contact: Omit<Contact, 'id' | 'businessId'>) => Promise<void>;
  runDepreciation: (periodKey: string, date: string) => Promise<number>;
  closeFinancialPeriod: (periodKey: string, checklist: string[]) => Promise<void>;
  reopenFinancialPeriod: (periodKey: string, reason: string) => Promise<void>;
  updateBusinessProfile: (payload: {
    name: string;
    ownerName: string;
    businessType: BusinessType;
    address?: string;
    phone?: string;
  }) => Promise<void>;
  updateTrainingProgress: (updater: (prev: TrainingProgressState) => TrainingProgressState) => Promise<void>;
  addTrainerCase: (c: Omit<TrainerCustomCase, 'id' | 'createdAt'>) => Promise<void>;
  replaceUsahaDataset: (next: AccountingDataset) => void;
}

const RapiKuContext = createContext<RapiKuContextValue | null>(null);

export const RapiKuProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [mode, setMode] = useState<AppMode | null>(null);
  const [loading, setLoading] = useState(false);
  const [dataset, setDataset] = useState<AccountingDataset | null>(null);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [trainingProgress, setTrainingProgress] = useState<TrainingProgressState | null>(null);
  const [trainerCases, setTrainerCases] = useState<TrainerCustomCase[]>([]);
  const [toast, setToast] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);

  const showToast = useCallback((type: 'success' | 'error' | 'info', message: string) => {
    setToast({ type, message });
  }, []);

  const clearToast = useCallback(() => setToast(null), []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(t);
  }, [toast]);

  const enterBelajarMode = useCallback(async (customProfile?: Partial<BusinessProfile>) => {
    setLoading(true);
    try {
      let ds = await loadBelajarDataset();
      if (customProfile && (customProfile.name || customProfile.ownerName || customProfile.businessType)) {
        ds = {
          ...ds,
          business: {
            ...ds.business,
            ...customProfile,
            mode: 'belajar',
          },
        };
        await saveBelajarDataset(ds);
      }
      const prog = await loadTrainingProgress();
      const cases = await loadTrainerCases();
      setAuthUser(null);
      setAuthToken(null);
      setDataset(ds);
      setTrainingProgress(prog);
      setTrainerCases(cases);
      setMode('belajar');
    } finally {
      setLoading(false);
    }
  }, []);

  const resetBelajarDataset = useCallback(
    async (variant: 'seeded' | 'blank') => {
      const next =
        variant === 'seeded' ? createWarungSejahteraSeededDataset() : createWarungSejahteraBlankDataset();
      await saveBelajarDataset(next);
      setDataset(next);
      if (trainingProgress) {
        const nextProg: TrainingProgressState = {
          ...trainingProgress,
          warungStepCompleted: variant === 'seeded' ? 9 : 0,
        };
        await saveTrainingProgress(nextProg);
        setTrainingProgress(nextProg);
      }
      showToast(
        'success',
        variant === 'seeded'
          ? 'Dataset simulasi Warung Sejahtera telah dimuat ulang.'
          : 'Dataset latihan dikosongkan untuk praktik mandiri dari nol.'
      );
    },
    [trainingProgress, showToast]
  );

  const registerUsaha = useCallback(
    async (payload: {
      email: string;
      fullName: string;
      password: string;
      businessName: string;
      businessType: BusinessType;
      startDate: string;
      privacyConsent: boolean;
      openingBalance?: OpeningBalanceInput;
    }) => {
      setLoading(true);
      try {
        const { token, user } = await registerBusinessUser(payload);
        let ds = await fetchBusinessDataset(token);
        if (payload.openingBalance && !payload.openingBalance.skipped) {
          ds = await saveOpeningBalanceApi(token, payload.openingBalance);
        }
        setAuthToken(token);
        setAuthUser(user);
        setDataset(ds);
        setMode('usaha');
        showToast('success', `Selamat datang, ${user.fullName}! Usaha ${ds.business.name} siap dicatat.`);
      } finally {
        setLoading(false);
      }
    },
    [showToast]
  );

  const loginUsaha = useCallback(
    async (email: string, password: string) => {
      setLoading(true);
      try {
        const { token, user } = await loginBusinessUser({ email, password });
        const ds = await fetchBusinessDataset(token);
        setAuthToken(token);
        setAuthUser(user);
        setDataset(ds);
        setMode('usaha');
        showToast('success', `Berhasil masuk ke ${ds.business.name}.`);
      } finally {
        setLoading(false);
      }
    },
    [showToast]
  );

  const logoutToWelcome = useCallback(async () => {
    if (authToken) {
      await logoutBusinessUser(authToken).catch(() => {});
    }
    setAuthToken(null);
    setAuthUser(null);
    setDataset(null);
    setMode(null);
  }, [authToken]);

  const deleteAccount = useCallback(async () => {
    if (!authToken) return;
    await deleteBusinessAccount(authToken);
    setAuthToken(null);
    setAuthUser(null);
    setDataset(null);
    setMode(null);
    showToast('info', 'Akun dan seluruh data usaha Anda telah dihapus secara permanen.');
  }, [authToken, showToast]);

  const submitTransaction = useCallback(
    async (tx: Omit<TransactionInput, 'businessId'>) => {
      if (!dataset || !mode) throw new Error('Belum ada usaha aktif.');
      if (mode === 'belajar') {
        const updated = postTransaction(dataset, { ...tx, businessId: dataset.business.id });
        await saveBelajarDataset(updated);
        setDataset(updated);
        showToast('success', 'Transaksi latihan berhasil dicatat dan jurnal otomatis terbentuk.');
      } else {
        if (!authToken) throw new Error('Sesi habis, silakan masuk kembali.');
        const updated = await postTransactionApi(authToken, tx);
        setDataset(updated);
        showToast('success', 'Transaksi berhasil disimpan ke buku usaha.');
      }
    },
    [dataset, mode, authToken, showToast]
  );

  const reverseTx = useCallback(
    async (txId: string, reason: string) => {
      if (!dataset || !mode) return;
      if (mode === 'belajar') {
        const updated = reverseTransaction(dataset, txId, reason);
        await saveBelajarDataset(updated);
        setDataset(updated);
        showToast('info', 'Transaksi dibalik dengan jurnal koreksi.');
      } else if (authToken) {
        const updated = await reverseTransactionApi(authToken, txId, reason);
        setDataset(updated);
        showToast('info', 'Transaksi dibalik dengan jurnal koreksi.');
      }
    },
    [dataset, mode, authToken, showToast]
  );

  const saveOpeningBalance = useCallback(
    async (ob: OpeningBalanceInput) => {
      if (!dataset || !mode) return;
      if (mode === 'belajar') {
        const updated = applyOpeningBalance(dataset, ob, dataset.business.startDate);
        await saveBelajarDataset(updated);
        setDataset(updated);
        showToast('success', 'Saldo awal latihan diperbarui.');
      } else if (authToken) {
        const updated = await saveOpeningBalanceApi(authToken, ob);
        setDataset(updated);
        showToast('success', 'Saldo awal usaha berhasil diverifikasi dan dijurnal.');
      }
    },
    [dataset, mode, authToken, showToast]
  );

  const saveProduct = useCallback(
    async (product: Omit<Product, 'businessId'>) => {
      if (!dataset || !mode) return;
      if (mode === 'belajar') {
        const full: Product = { ...product, businessId: dataset.business.id };
        const exists = dataset.products.some((p) => p.id === full.id);
        const updated: AccountingDataset = {
          ...dataset,
          products: exists
            ? dataset.products.map((p) => (p.id === full.id ? full : p))
            : [...dataset.products, full],
        };
        await saveBelajarDataset(updated);
        setDataset(updated);
        showToast('success', `Barang "${full.name}" disimpan.`);
      } else if (authToken) {
        const updated = await upsertProductApi(authToken, product);
        setDataset(updated);
        showToast('success', `Barang "${product.name}" disimpan.`);
      }
    },
    [dataset, mode, authToken, showToast]
  );

  const saveContact = useCallback(
    async (contact: Omit<Contact, 'id' | 'businessId'>) => {
      if (!dataset || !mode) return;
      if (mode === 'belajar') {
        const full: Contact = {
          ...contact,
          id: `cnt_${Date.now()}`,
          businessId: dataset.business.id,
        };
        const updated = { ...dataset, contacts: [...dataset.contacts, full] };
        await saveBelajarDataset(updated);
        setDataset(updated);
        showToast('success', `${contact.type === 'customer' ? 'Pelanggan' : 'Pemasok'} ditambahkan.`);
      } else if (authToken) {
        const updated = await createContactApi(authToken, contact);
        setDataset(updated);
        showToast('success', `${contact.type === 'customer' ? 'Pelanggan' : 'Pemasok'} ditambahkan.`);
      }
    },
    [dataset, mode, authToken, showToast]
  );

  const runDepreciation = useCallback(
    async (periodKey: string, date: string) => {
      if (!dataset || !mode) return 0;
      if (mode === 'belajar') {
        const res = runMonthlyDepreciation(dataset, periodKey, date);
        await saveBelajarDataset(res.dataset);
        setDataset(res.dataset);
        showToast('success', `${res.processedCount} aset disusutkan untuk periode ${periodKey}.`);
        return res.processedCount;
      } else if (authToken) {
        const res = await runDepreciationApi(authToken, periodKey, date);
        setDataset(res.dataset);
        showToast('success', `${res.processedCount} aset disusutkan untuk periode ${periodKey}.`);
        return res.processedCount;
      }
      return 0;
    },
    [dataset, mode, authToken, showToast]
  );

  const closeFinancialPeriod = useCallback(
    async (periodKey: string, checklist: string[]) => {
      if (!dataset || !mode) return;
      if (mode === 'belajar') {
        const updated = closePeriod(dataset, periodKey, dataset.business.ownerName, checklist);
        await saveBelajarDataset(updated);
        setDataset(updated);
        showToast('success', `Periode ${periodKey} berhasil ditutup dan dikunci.`);
      } else if (authToken) {
        const updated = await closePeriodApi(authToken, periodKey, checklist);
        setDataset(updated);
        showToast('success', `Periode ${periodKey} berhasil ditutup dan dikunci.`);
      }
    },
    [dataset, mode, authToken, showToast]
  );

  const reopenFinancialPeriod = useCallback(
    async (periodKey: string, reason: string) => {
      if (!dataset || !mode) return;
      if (mode === 'belajar') {
        const updated = reopenPeriod(dataset, periodKey, reason);
        await saveBelajarDataset(updated);
        setDataset(updated);
        showToast('info', `Periode ${periodKey} dibuka kembali.`);
      } else if (authToken) {
        const updated = await reopenPeriodApi(authToken, periodKey, reason);
        setDataset(updated);
        showToast('info', `Periode ${periodKey} dibuka kembali dan dicatat di audit trail.`);
      }
    },
    [dataset, mode, authToken, showToast]
  );

  const updateBusinessProfile = useCallback(
    async (payload: {
      name: string;
      ownerName: string;
      businessType: BusinessType;
      address?: string;
      phone?: string;
    }) => {
      if (!dataset || !mode) return;
      if (mode === 'belajar') {
        const nextBase = createInitialDataset({
          ...dataset.business,
          ...payload,
          mode: 'belajar',
        });
        const updated: AccountingDataset = {
          ...dataset,
          business: { ...dataset.business, ...payload, mode: 'belajar' },
          accounts: nextBase.accounts,
        };
        await saveBelajarDataset(updated);
        setDataset(updated);
        showToast('success', 'Profil latihan diperbarui.');
      } else if (authToken) {
        const updated = await updateBusinessProfileApi(authToken, payload);
        setDataset(updated);
        showToast('success', 'Profil usaha diperbarui.');
      }
    },
    [dataset, mode, authToken, showToast]
  );

  const updateTrainingProgress = useCallback(
    async (updater: (prev: TrainingProgressState) => TrainingProgressState) => {
      const current = trainingProgress ?? (await loadTrainingProgress());
      const next = updater(current);
      await saveTrainingProgress(next);
      setTrainingProgress(next);
    },
    [trainingProgress]
  );

  const addTrainerCase = useCallback(
    async (c: Omit<TrainerCustomCase, 'id' | 'createdAt'>) => {
      const next: TrainerCustomCase[] = [
        ...trainerCases,
        { ...c, id: `case_${Date.now()}`, createdAt: new Date().toISOString() },
      ];
      await saveTrainerCases(next);
      setTrainerCases(next);
      showToast('success', 'Studi kasus baru berhasil disimpan untuk peserta.');
    },
    [trainerCases, showToast]
  );

  const replaceUsahaDataset = useCallback((next: AccountingDataset) => {
    setDataset(next);
  }, []);

  return (
    <RapiKuContext.Provider
      value={{
        mode,
        loading,
        dataset,
        authUser,
        authToken,
        trainingProgress,
        trainerCases,
        toast,
        showToast,
        clearToast,
        enterBelajarMode,
        resetBelajarDataset,
        registerUsaha,
        loginUsaha,
        logoutToWelcome,
        deleteAccount,
        submitTransaction,
        reverseTx,
        saveOpeningBalance,
        saveProduct,
        saveContact,
        runDepreciation,
        closeFinancialPeriod,
        reopenFinancialPeriod,
        updateBusinessProfile,
        updateTrainingProgress,
        addTrainerCase,
        replaceUsahaDataset,
      }}
    >
      {children}
    </RapiKuContext.Provider>
  );
};

export function useRapiKu() {
  const ctx = useContext(RapiKuContext);
  if (!ctx) throw new Error('useRapiKu must be used inside RapiKuProvider');
  return ctx;
}
