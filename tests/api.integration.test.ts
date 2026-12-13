import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { createRapiKuApi } from '../src/backend/api.ts';
import { createNodeSqliteExecutor } from '../src/backend/db.ts';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rapiku-test-'));
const dbPath = path.join(tmpDir, 'test.db');
const db = createNodeSqliteExecutor(dbPath);
const api = createRapiKuApi(() => db);

afterAll(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

async function req(method: string, urlPath: string, body?: unknown, token?: string) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await api.request(urlPath, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { status: res.status, json };
}

describe('RapiKu API Integration, Tenant Isolation & Auth (§22 & §23)', () => {
  let tokenA = '';
  let tokenB = '';

  it('registers two independent businesses with privacy consent and enforces strict tenant isolation', async () => {
    const regA = await req('POST', '/api/auth/register', {
      email: 'pemilik.a@warung.id',
      fullName: 'Pemilik A',
      password: 'PasswordKuat123',
      businessName: 'Toko A Sejahtera',
      businessType: 'dagang',
      startDate: '2026-12-01',
      privacyConsent: true,
    });
    expect(regA.status).toBe(200);
    tokenA = String(regA.json.token);

    const regB = await req('POST', '/api/auth/register', {
      email: 'pemilik.b@jasa.id',
      fullName: 'Pemilik B',
      password: 'PasswordKuat456',
      businessName: 'Laundry B Bersih',
      businessType: 'jasa',
      startDate: '2026-12-01',
      privacyConsent: true,
    });
    expect(regB.status).toBe(200);
    tokenB = String(regB.json.token);

    // Unauthenticated access rejected
    const unauth = await req('GET', '/api/business/dataset');
    expect(unauth.status).toBe(401);

    // Pemilik A posts a sale
    const postTx = await req(
      'POST',
      '/api/business/transactions',
      {
        id: 'tx_api_1',
        referenceNo: 'TRX-API-001',
        date: '2026-12-05',
        category: 'penjualan_tunai',
        amount: 250_000,
        paymentAccountCode: '1101',
        paymentStatus: 'lunas',
        notes: 'Penjualan harian Toko A',
      },
      tokenA
    );
    expect(postTx.status).toBe(200);

    // Pemilik B fetches their dataset -> must NOT see Pemilik A's transaction!
    const dsB = await req('GET', '/api/business/dataset', undefined, tokenB);
    expect(dsB.status).toBe(200);
    const datasetB = dsB.json.dataset as { business: { name: string }; transactions: unknown[] };
    expect(datasetB.business.name).toBe('Laundry B Bersih');
    expect(datasetB.transactions.length).toBe(0);

    // Pemilik A sees their transaction
    const dsA = await req('GET', '/api/business/dataset', undefined, tokenA);
    const datasetA = dsA.json.dataset as { transactions: Array<{ id: string }> };
    expect(datasetA.transactions.some((t) => t.id === 'tx_api_1')).toBe(true);
  });

  it('rejects wrong password on login and enforces period closing lock over API', async () => {
    const badLogin = await req('POST', '/api/auth/login', {
      email: 'pemilik.a@warung.id',
      password: 'SalahPassword',
    });
    expect(badLogin.status).toBe(401);

    const closeRes = await req(
      'POST',
      '/api/business/periods/2026-12/close',
      { checklist: ['cash', 'balance'] },
      tokenA
    );
    expect(closeRes.status).toBe(200);

    const blockedTx = await req(
      'POST',
      '/api/business/transactions',
      {
        id: 'tx_api_locked',
        referenceNo: 'TRX-LOCKED',
        date: '2026-12-10',
        category: 'penjualan_tunai',
        amount: 50_000,
        paymentAccountCode: '1101',
        paymentStatus: 'lunas',
        notes: 'Harus ditolak',
      },
      tokenA
    );
    expect(blockedTx.status).toBe(400);
  });
});
