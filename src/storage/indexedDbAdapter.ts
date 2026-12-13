import type { AccountingDataset } from '../accounting/types.ts';
import { createWarungSejahteraSeededDataset } from '../accounting/warungSejahtera.ts';

const DB_NAME = 'rapiku_belajar_db';
const DB_VERSION = 1;
const STORE_NAME = 'kv_store';

export interface TrainingProgressState {
  completedModuleIds: string[];
  quizScores: Record<string, number>;
  practicedModuleIds: string[];
  warungStepCompleted: number; // 0..9
  shareWithTrainer: boolean;
  participantName: string;
}

export interface TrainerCustomCase {
  id: string;
  title: string;
  description: string;
  targetSales: number;
  targetNetProfit: number;
  createdAt: string;
}

function openBelajarDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGet<T>(key: string): Promise<T | null> {
  const db = await openBelajarDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.get(key);
    req.onsuccess = () => resolve((req.result as T | undefined) ?? null);
    req.onerror = () => reject(req.error);
  });
}

async function idbSet<T>(key: string, value: T): Promise<void> {
  const db = await openBelajarDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.put(value, key);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function loadBelajarDataset(): Promise<AccountingDataset> {
  const existing = await idbGet<AccountingDataset>('belajar_dataset');
  if (existing && existing.business?.mode === 'belajar') {
    return existing;
  }
  const seeded = createWarungSejahteraSeededDataset();
  await idbSet('belajar_dataset', seeded);
  return seeded;
}

export async function saveBelajarDataset(dataset: AccountingDataset): Promise<void> {
  await idbSet('belajar_dataset', {
    ...dataset,
    business: { ...dataset.business, mode: 'belajar' },
  });
}

export async function loadTrainingProgress(): Promise<TrainingProgressState> {
  const existing = await idbGet<TrainingProgressState>('training_progress');
  if (existing) return existing;
  const initial: TrainingProgressState = {
    completedModuleIds: [],
    quizScores: {},
    practicedModuleIds: [],
    warungStepCompleted: 9,
    shareWithTrainer: false,
    participantName: 'Peserta Pelatihan',
  };
  await idbSet('training_progress', initial);
  return initial;
}

export async function saveTrainingProgress(state: TrainingProgressState): Promise<void> {
  await idbSet('training_progress', state);
}

export async function loadTrainerCases(): Promise<TrainerCustomCase[]> {
  const existing = await idbGet<TrainerCustomCase[]>('trainer_cases');
  if (existing) return existing;
  const defaults: TrainerCustomCase[] = [
    {
      id: 'case_warung_sejahtera',
      title: 'Studi Kasus Utama: Warung Sejahtera',
      description: 'Praktik pembukuan lengkap usaha mikro dagang dari setoran modal hingga tutup buku dan penyusutan peralatan.',
      targetSales: 5000000,
      targetNetProfit: 1700000,
      createdAt: '2026-12-01T00:00:00Z',
    },
  ];
  await idbSet('trainer_cases', defaults);
  return defaults;
}

export async function saveTrainerCases(cases: TrainerCustomCase[]): Promise<void> {
  await idbSet('trainer_cases', cases);
}
