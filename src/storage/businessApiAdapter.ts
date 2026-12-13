import type {
  AccountingDataset,
  BusinessType,
  OpeningBalanceInput,
  Product,
  TransactionInput,
} from '../accounting/types.ts';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: string;
  businessId: string;
}

async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  const res = await fetch(path, { ...options, headers });
  const json = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(json.error || `Permintaan gagal (${res.status}).`);
  }
  return json;
}

export async function registerBusinessUser(payload: {
  email: string;
  fullName: string;
  password: string;
  businessName: string;
  businessType: BusinessType;
  startDate: string;
  privacyConsent: boolean;
}): Promise<{ token: string; user: AuthUser }> {
  return apiRequest('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function loginBusinessUser(payload: {
  email: string;
  password: string;
}): Promise<{ token: string; user: AuthUser }> {
  return apiRequest('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function logoutBusinessUser(token: string): Promise<void> {
  await apiRequest('/api/auth/logout', { method: 'POST' }, token);
}

export async function deleteBusinessAccount(token: string): Promise<void> {
  await apiRequest('/api/auth/account', { method: 'DELETE' }, token);
}

export async function fetchBusinessDataset(token: string): Promise<AccountingDataset> {
  const res = await apiRequest<{ dataset: AccountingDataset }>('/api/business/dataset', {}, token);
  return res.dataset;
}

export async function updateBusinessProfileApi(
  token: string,
  payload: { name: string; ownerName: string; businessType: BusinessType; address?: string; phone?: string }
): Promise<AccountingDataset> {
  const res = await apiRequest<{ dataset: AccountingDataset }>(
    '/api/business/profile',
    { method: 'PUT', body: JSON.stringify(payload) },
    token
  );
  return res.dataset;
}

export async function saveOpeningBalanceApi(
  token: string,
  ob: OpeningBalanceInput
): Promise<AccountingDataset> {
  const res = await apiRequest<{ dataset: AccountingDataset }>(
    '/api/business/opening-balance',
    { method: 'POST', body: JSON.stringify(ob) },
    token
  );
  return res.dataset;
}

export async function postTransactionApi(
  token: string,
  tx: Omit<TransactionInput, 'businessId'>
): Promise<AccountingDataset> {
  const res = await apiRequest<{ dataset: AccountingDataset }>(
    '/api/business/transactions',
    { method: 'POST', body: JSON.stringify(tx) },
    token
  );
  return res.dataset;
}

export async function reverseTransactionApi(
  token: string,
  txId: string,
  reason: string
): Promise<AccountingDataset> {
  const res = await apiRequest<{ dataset: AccountingDataset }>(
    `/api/business/transactions/${encodeURIComponent(txId)}/reverse`,
    { method: 'POST', body: JSON.stringify({ reason }) },
    token
  );
  return res.dataset;
}

export async function upsertProductApi(
  token: string,
  product: Omit<Product, 'businessId'>
): Promise<AccountingDataset> {
  const res = await apiRequest<{ dataset: AccountingDataset }>(
    '/api/business/products',
    { method: 'POST', body: JSON.stringify(product) },
    token
  );
  return res.dataset;
}

export async function createContactApi(
  token: string,
  contact: { type: 'customer' | 'supplier'; name: string; phone?: string; address?: string }
): Promise<AccountingDataset> {
  const res = await apiRequest<{ dataset: AccountingDataset }>(
    '/api/business/contacts',
    { method: 'POST', body: JSON.stringify(contact) },
    token
  );
  return res.dataset;
}

export async function runDepreciationApi(
  token: string,
  periodKey: string,
  date: string
): Promise<{ dataset: AccountingDataset; processedCount: number }> {
  return apiRequest(
    '/api/business/depreciation',
    { method: 'POST', body: JSON.stringify({ periodKey, date }) },
    token
  );
}

export async function closePeriodApi(
  token: string,
  periodKey: string,
  checklist: string[]
): Promise<AccountingDataset> {
  const res = await apiRequest<{ dataset: AccountingDataset }>(
    `/api/business/periods/${encodeURIComponent(periodKey)}/close`,
    { method: 'POST', body: JSON.stringify({ checklist }) },
    token
  );
  return res.dataset;
}

export async function reopenPeriodApi(
  token: string,
  periodKey: string,
  reason: string
): Promise<AccountingDataset> {
  const res = await apiRequest<{ dataset: AccountingDataset }>(
    `/api/business/periods/${encodeURIComponent(periodKey)}/reopen`,
    { method: 'POST', body: JSON.stringify({ reason }) },
    token
  );
  return res.dataset;
}

export async function exportBusinessBackupApi(token: string): Promise<unknown> {
  return apiRequest('/api/business/export', {}, token);
}

export async function restoreBusinessBackupApi(
  token: string,
  dataset: AccountingDataset
): Promise<AccountingDataset> {
  const res = await apiRequest<{ dataset: AccountingDataset }>(
    '/api/business/restore',
    { method: 'POST', body: JSON.stringify({ dataset }) },
    token
  );
  return res.dataset;
}

export async function uploadAttachmentApi(
  token: string,
  fileName: string,
  mimeType: string,
  base64: string
): Promise<{ id: string; fileName: string; url: string }> {
  return apiRequest(
    '/api/attachments',
    { method: 'POST', body: JSON.stringify({ fileName, mimeType, base64 }) },
    token
  );
}

export async function fetchAuditLogsApi(token: string): Promise<Array<Record<string, unknown>>> {
  const res = await apiRequest<{ logs: Array<Record<string, unknown>> }>('/api/business/audit-logs', {}, token);
  return res.logs;
}
